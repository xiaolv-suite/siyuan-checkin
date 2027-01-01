/* 12.75 追加（B5 同 PR）：叶归待重试块回查按 ≤50 分批并显式 LIMIT 50，防御内核 /api/query/sql 默认 64 行截断。
   覆盖：90 条 pending 分 2 批全量回查、每批 ≤50 且 LIMIT 50、全部仍在 blocks 表则不得误删；分块失败时保持 fail-closed 不清空。 */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

const root = path.join(__dirname, "..");
const read = (...parts) => fs.readFileSync(path.join(root, ...parts), "utf8");

function loadTs(relPath, extraDeps = {}) {
    const cache = new Map();
    const compile = (absPath) => {
        if (cache.has(absPath)) return cache.get(absPath).exports;
        const mod = {exports: {}};
        cache.set(absPath, mod);
        const src = fs.readFileSync(absPath, "utf8");
        const out = ts.transpileModule(src, {
            compilerOptions: {target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS},
        }).outputText;
        const localReq = (id) => {
            if (extraDeps[id]) return extraDeps[id];
            if (id.startsWith(".")) {
                const base = path.resolve(path.dirname(absPath), id);
                const candidate = fs.existsSync(`${base}.ts`) ? `${base}.ts` : base;
                return compile(candidate);
            }
            return require(id);
        };
        new Function("require", "module", "exports", out)(localReq, mod, mod.exports);
        return mod.exports;
    };
    return compile(path.join(root, relPath));
}

const model = loadTs("src/model.ts");
const yeguifAdapter = loadTs("src/features/yeguif-adapter.ts");
const scanCursor = loadTs("src/features/scan-cursor.ts");
const ingestReport = loadTs("src/features/source-ingest-report.ts");
const shared = loadTs("src/shared.ts");
const sourceFile = ts.createSourceFile("index.ts", read("src", "index.ts"), ts.ScriptTarget.Latest, true);
const pluginClassNode = sourceFile.statements.find((s) => ts.isClassDeclaration(s));
const ingestMethodText = pluginClassNode.members.find((m) => m.name?.getText(sourceFile) === "ingestYeguif").getText(sourceFile);
const compiledIngest = ts.transpileModule(`class YeguifIngestHarness {${ingestMethodText}}\nmodule.exports = YeguifIngestHarness;`, {
    compilerOptions: {target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS},
}).outputText;
const ingestMod = {exports: {}};
const ingestDeps = {
    ...model,
    ...yeguifAdapter,
    ...scanCursor,
    ...ingestReport,
    ...shared,
    YEGUIF_MAX_BLOCKS: yeguifAdapter.YEGUIF_MAX_BLOCKS,
    SOURCE_SCAN_MAX_PAGES: scanCursor.SOURCE_SCAN_MAX_PAGES,
    loadYeguifAdapter: async () => yeguifAdapter,
    evaluateSourceTrigger: undefined,
    recordSourceAttempt: undefined,
    recordSourceSuccess: undefined,
    recordSourceFailure: undefined,
};
new Function("module", ...Object.keys(ingestDeps), compiledIngest)(ingestMod, ...Object.values(ingestDeps));
const YeguifHarness = ingestMod.exports;

function createHost({pendingIds, kernelPost}) {
    const host = new YeguifHarness();
    const todayKey = model.dateKey(shared.currentCalendarDate());
    const todayStamp = todayKey.replace(/-/g, "");
    const runItem = model.normalizeItem({
        id: "run", name: "跑步", kind: "duration", target: 30, unit: "分钟",
        schedule: {type: "daily"}, createdAt: "2026-10-01T00:00:00.000Z", updatedAt: "2026-10-01T00:00:00.000Z", createdDate: "2026-10-01",
    });
    const governance = {enabled: true, notebookId: "nb-1", itemId: "", mappings: []};
    Object.assign(host, {
        yeguifIntegration: governance,
        storageReady: true,
        acceptingOperations: true,
        disposed: false,
        disposing: false,
        yeguifGeneration: 0,
        sourceIngestReports: {},
        yeguifScanCursor: "",
        yeguifScanFingerprint: yeguifAdapter.getYeguifFingerprint(governance),
        yeguifPendingBlockIds: [...pendingIds],
        store: model.normalizeStore({version: 3, items: [runItem], events: []}),
        hasMinuteTargetOnDate: () => true,
        revisionFingerprint: (item) => item.id,
        enqueueMutation: async (op) => op(),
        invalidateSummary: () => {},
        renderBackgroundUpdate: () => {},
        persistViewPreferences: async () => {},
        recordExternalEvent: async (input, moment) => {
            const ev = {id: `ev-${host.store.events.length + 1}`, ...input, ...moment, unit: "分钟"};
            host.store = model.normalizeStore({...host.store, events: [...host.store.events, ev]});
            return ev;
        },
        kernelPost,
    });
    return {host, todayStamp};
}

function pendingRowsFor(stmt) {
    const limitMatch = stmt.match(/\bLIMIT\s+(\d+)\s*$/i);
    const limit = limitMatch ? Number(limitMatch[1]) : 64;
    const ids = [...stmt.matchAll(/'(\d{14}-[0-9a-z]+)'/g)].map((match) => match[1]);
    return ids.slice(0, limit);
}

(async () => {
    /* 1) 90 条 pending（>64）→ 2 批（50+40），每批显式 LIMIT 50；模拟内核 64 行上限仍全量回查，pending 不得被误删。 */
    {
        const yesterday = new Date();
        yesterday.setDate(yesterday.getDate() - 1);
        const yestStamp = model.dateKey(yesterday).replace(/-/g, "");
        const pendingIds = Array.from({length: 90}, (_, i) => `${yestStamp}100000-pend${String(i).padStart(3, "0")}`);
        const pendingSet = new Set(pendingIds);
        const calls = [];
        const {host} = createHost({
            pendingIds,
            kernelPost: async (_url, body) => {
                const stmt = String(body?.stmt || "");
                calls.push(stmt);
                if (stmt.includes("SELECT id, root_id FROM blocks WHERE box =")) {
                    assert.match(stmt, /LIMIT 50$/, "pending lookup SQL must carry an explicit LIMIT 50");
                    const requested = pendingRowsFor(stmt);
                    assert.ok(requested.length > 0 && requested.length <= 50, `each pending batch must request <=50 ids, got ${requested.length}`);
                    assert.ok(requested.every((id) => pendingSet.has(id)), "pending batch must only request valid pending ids");
                    const cap = stmt.match(/\bLIMIT\s+(\d+)\s*$/i) ? Number(stmt.match(/\bLIMIT\s+(\d+)\s*$/i)[1]) : 64;
                    return {
                        code: 0,
                        data: requested.slice(0, cap).map((id) => ({id, root_id: `${yestStamp}090000-doc${id.slice(-3)}`})),
                    };
                }
                if (stmt.includes("root_id IN (")) return {code: 0, data: []};
                return {code: 0, data: []};
            },
        });
        await host.ingestYeguif(false);
        const pendingCalls = calls.filter((stmt) => stmt.includes("SELECT id, root_id FROM blocks WHERE box ="));
        assert.equal(pendingCalls.length, 2, "90 pending ids must split into 2 batches (50+40)");
        assert.equal(host.yeguifPendingBlockIds.length, 90, ">64 条存在块表中的待重试块不得因 SQL 截断被误判已删清空");
        assert.deepEqual(host.yeguifPendingBlockIds, pendingIds);
    }

    /* 2) 任一分块失败时 fail-closed：pendingLookupOk=false，不按缺失删除任何 pending。 */
    {
        const yesterday = new Date();
        yesterday.setDate(yesterday.getDate() - 1);
        const yestStamp = model.dateKey(yesterday).replace(/-/g, "");
        const pendingIds = Array.from({length: 90}, (_, i) => `${yestStamp}100000-pend${String(i).padStart(3, "0")}`);
        let lookupCalls = 0;
        const {host} = createHost({
            pendingIds,
            kernelPost: async (_url, body) => {
                const stmt = String(body?.stmt || "");
                if (stmt.includes("SELECT id, root_id FROM blocks WHERE box =")) {
                    lookupCalls += 1;
                    if (lookupCalls === 2) return {code: -1, msg: "sql failed"};
                    return {
                        code: 0,
                        data: pendingRowsFor(stmt).map((id) => ({id, root_id: `${yestStamp}090000-doc${id.slice(-3)}`})),
                    };
                }
                return {code: 0, data: []};
            },
        });
        await host.ingestYeguif(false);
        assert.equal(lookupCalls, 2, "second batch failure must stop further lookup");
        assert.deepEqual(host.yeguifPendingBlockIds, pendingIds, "failed chunk lookup must keep all pending ids (fail-closed)");
    }

    console.log("B5 pending lookup batch regression passed: <=50 chunks with LIMIT 50, >64 pending retained, chunk failure fail-closed.");
})().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
