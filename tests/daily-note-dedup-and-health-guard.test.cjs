const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const ts = require("typescript");

const root = path.resolve(__dirname, "..");
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "lc-daily-dedup-"));
globalThis.require = globalThis.require || require;
globalThis.__LV_KIT_CHUNKS__ = globalThis.__LV_KIT_CHUNKS__ || {};
fs.mkdirSync(path.join(tmpDir, "public"), { recursive: true });
globalThis.window = globalThis;
for (const chunkName of ["lv-kit-compass", "lv-kit-compass-daily"]) {
    fs.copyFileSync(path.join(root, `public/${chunkName}.js`), path.join(tmpDir, `public/${chunkName}.js`));
    const chunkMod = require(path.join(root, `public/${chunkName}.js`));
    if (chunkMod) globalThis.__LV_KIT_CHUNKS__[chunkName] = chunkMod;
}
const kitSrc = fs.readFileSync(path.join(root, "src/render/lv-notice-kit.ts"), "utf8");
const kitJsPath = path.join(tmpDir, "lv-notice-kit.js");
fs.writeFileSync(
    kitJsPath,
    ts.transpileModule(kitSrc, {
        compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    }).outputText,
);
// W5-B3：lv-notice-kit 静态 import ./core/lv-shared-slots；临时转译目录补齐兼容层模块。
for (const rel of ["src/render/core/lv-runtime-v2.ts", "src/render/core/lv-shared-slots.ts"]) {
    const dest = path.join(tmpDir, "core", path.basename(rel).replace(/\.ts$/, ".js"));
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, ts.transpileModule(fs.readFileSync(path.join(root, rel), "utf8"), {
        compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    }).outputText);
}
// LP4：lv-notice-kit 起 import "./lv-safe-mode"；临时转译目录只服务本用例，按测试约定 stub 为空模块。
fs.writeFileSync(path.join(tmpDir, "lv-safe-mode.js"), "module.exports = {};\n");
// KIT-07/08 阶段1：lv-notice-kit 静态 import "./lv-secret-host"；测试临时目录同样 stub 为空服务。
fs.writeFileSync(path.join(tmpDir, "lv-secret-host.js"), "module.exports = { getLvSecretHostService: () => null };\n");
const { findTodayDailyNoteProbe, findOrCreateTodayDailyNoteDocId, resolveOrCreateTodayDailyNoteResult } = require(kitJsPath);

const indexPath = path.join(root, "src/index.ts");
const sourceText = fs.readFileSync(indexPath, "utf8");
const sf = ts.createSourceFile(indexPath, sourceText, ts.ScriptTarget.ES2022, true);

function extractMethodSource(name) {
    let found = "";
    const visit = (node) => {
        if (found) return;
        if (ts.isMethodDeclaration(node) && node.name && node.name.text === name) {
            found = sourceText.slice(node.getStart(sf), node.end);
            return;
        }
        ts.forEachChild(node, visit);
    };
    visit(sf);
    assert.ok(found, `Method ${name} not found in src/index.ts`);
    return found;
}

const resolveSrc = extractMethodSource("resolveJournalTarget");
const ingestSrc = extractMethodSource("ingestHealthInbox");

const compiledHostCode = ts.transpileModule(
    `
    class JournalAndHealthHost {
        journalIntegrationPref: any = { mode: "daily", docId: "", notebookId: "" };
        journalTargetCache: any = null;
        healthInbox: any = { enabled: false, docId: "", metricBindings: [{ metric: "steps", itemId: "h1" }] };
        disposed = false;
        disposing = false;
        acceptingOperations = true;
        storageReady = true;
        healthInFlight: any = null;
        healthGeneration = 0;
        sourceIngestReports: any = {};
        sourceStates: any = {};
        sourceConfigs: any = {};
        healthScanFingerprint = "";
        healthScanCursor = "";
        kernelPost: any = async () => ({ code: 0, data: [] });
        listNotebooksForJournal: any = async () => [{ id: "nb-main", name: "DailyNote" }];
        ${resolveSrc}
        ${ingestSrc}
    }
    return JournalAndHealthHost;
    `,
    { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } },
).outputText;

let activeDay = "2026-11-26";
const HostCls = new Function(
    "dateKey",
    "currentCalendarDate",
    "t",
    "evaluateSourceTrigger",
    "recordSourceAttempt",
    "createSourceIngestReport",
    "getHealthInboxFingerprint",
    "scanBoundedPages",
    "blockIdCursorClause",
    "parseHealthInboxLine",
    "findTodayDailyNoteProbe",
    "findOrCreateTodayDailyNoteDocId",
    "resolveOrCreateTodayDailyNoteResult",
    compiledHostCode,
)(
    (d) => {
        const dt = d instanceof Date ? d : new Date(`${activeDay}T12:00:00`);
        const y = String(dt.getFullYear());
        const m = String(dt.getMonth() + 1).padStart(2, "0");
        const day = String(dt.getDate()).padStart(2, "0");
        return `${y}-${m}-${day}`;
    },
    () => new Date(`${activeDay}T12:00:00`),
    (k) => k,
    () => ({ allowed: true }),
    (s) => s,
    (mode) => ({ mode, outcome: "ok", scanned: 0 }),
    () => "fp-1",
    async () => ({ rows: [], cursor: "", advanced: false }),
    () => "",
    () => null,
    findTodayDailyNoteProbe,
    findOrCreateTodayDailyNoteDocId,
    resolveOrCreateTodayDailyNoteResult,
);

(async () => {
    // 1. 源码守卫：resolveJournalTarget 严禁无参 createDailyNote({}) 危险回退
    assert.equal(/createDailyNote["']?\s*,\s*\{\s*\}/.test(resolveSrc), false, "禁止残留无参 createDailyNote({}) 回退");

    // 2. healthInbox.enabled = false 时：ingestHealthInbox 0 次 resolveJournalTarget、0 次 createDailyNote
    {
        const host = new HostCls();
        host.healthInbox = { enabled: false, docId: "", metricBindings: [{ metric: "steps", itemId: "h1" }] };
        let resolveCalls = 0;
        let createCalls = 0;
        host.resolveJournalTarget = async () => {
            resolveCalls += 1;
            return { docId: "doc-1", docName: "2026-11-26" };
        };
        host.kernelPost = async (url) => {
            if (url.includes("createDailyNote")) createCalls += 1;
            return { code: 0, data: [] };
        };
        await host.ingestHealthInbox(false, "interval");
        assert.equal(resolveCalls, 0, "healthInbox.enabled=false 时不得调用 resolveJournalTarget");
        assert.equal(createCalls, 0, "healthInbox.enabled=false 时不得创建日记");
    }

    // 3. healthInbox.enabled = true 或 preview=true 且未绑定 docId 时：只读查找 (create=false)，0 次 createDailyNote
    {
        for (const isPreview of [false, true]) {
            const host = new HostCls();
            host.healthInbox = { enabled: !isPreview, docId: "", metricBindings: [{ metric: "steps", itemId: "h1" }] };
            let createCalls = 0;
            const createArgs = [];
            const origResolve = host.resolveJournalTarget.bind(host);
            host.resolveJournalTarget = (integration, create) => {
                createArgs.push(create);
                return origResolve(integration, create);
            };
            host.kernelPost = async (url) => {
                if (url.includes("getNotebookConf")) return { code: 0, data: { conf: { dailyNoteSavePath: "/daily note/2026-11-26" } } };
                if (url.includes("renderSprig")) return { code: 0, data: "/daily note/2026-11-26" };
                if (url.includes("sql")) return { code: 0, data: [] };
                if (url.includes("getIDsByHPath")) return { code: 0, data: [] };
                if (url.includes("createDailyNote")) createCalls += 1;
                return { code: 0, data: [] };
            };
            await host.ingestHealthInbox(isPreview, "interval");
            assert.deepEqual(createArgs, [false], `后台/预览(${isPreview})必须传 create=false`);
            assert.equal(createCalls, 0, `后台/预览(${isPreview})严禁调用 createDailyNote`);
        }
    }

    // 4. SQL 返回空但 /api/filetree/getIDsByHPath 命中已有日记时：直接复用命中 ID，0 次 createDailyNote
    {
        const host = new HostCls();
        let createCalls = 0;
        host.listNotebooksForJournal = async () => [
            { id: "nb-other", name: "工作" },
            { id: "nb-local", name: "日常" },
        ];
        global.window.siyuan = { storage: { "local-dailynoteid": "nb-local" } };
        const usedNotebooks = [];
        host.kernelPost = async (url, payload) => {
            if (url.includes("lsNotebooks")) {
                return {
                    code: 0,
                    data: {
                        notebooks: [
                            { id: "nb-other", name: "工作", closed: false },
                            { id: "nb-local", name: "日常", closed: false },
                        ],
                    },
                };
            }
            if (url.includes("getNotebookConf")) {
                usedNotebooks.push(payload.notebook);
                return { code: 0, data: { conf: { dailyNoteSavePath: "/2026/11/2026-11-26" } } };
            }
            if (url.includes("renderSprig")) return { code: 0, data: "/2026/11/2026-11-26" };
            if (url.includes("sql")) return { code: 0, data: [] };
            if (url.includes("getIDsByHPath")) return { code: 0, data: ["20261126000216-existing"] };
            if (url.includes("createDailyNote")) createCalls += 1;
            return { code: 0, data: [] };
        };
        const res = await host.resolveJournalTarget(host.journalIntegrationPref, true);
        assert.equal(usedNotebooks[0], "nb-local", "应优先对齐 local-dailynoteid 指定的日记本");
        assert.equal(res.docId, "20261126000216-existing", "SQL 未命中但文件树命中时必须复用已有文档 ID");
        assert.equal(createCalls, 0, "文件树命中时必须 0 次 createDailyNote");
    }

    // 5. 三态 fail-closed 负例：getNotebookConf 失败 / renderSprig 失败 / getIDsByHPath 非零或抛错 -> unknown 状态拒绝盲建，0 次 createDailyNote
    {
        const failCases = [
            {
                name: "getNotebookConf code=-1",
                handler: async (url) => url.includes("getNotebookConf") ? { code: -1, msg: "err" } : { code: 0, data: [] },
            },
            {
                name: "renderSprig invalid path",
                handler: async (url) => {
                    if (url.includes("getNotebookConf")) return { code: 0, data: { conf: { dailyNoteSavePath: "/daily" } } };
                    if (url.includes("renderSprig")) return { code: -1, data: "" };
                    return { code: 0, data: [] };
                },
            },
            {
                name: "getIDsByHPath code=-1",
                handler: async (url) => {
                    if (url.includes("getNotebookConf")) return { code: 0, data: { conf: { dailyNoteSavePath: "/daily/2026-11-26" } } };
                    if (url.includes("renderSprig")) return { code: 0, data: "/daily/2026-11-26" };
                    if (url.includes("sql")) return { code: 0, data: [] };
                    if (url.includes("getIDsByHPath")) return { code: -1, msg: "index busy" };
                    return { code: 0, data: [] };
                },
            },
            {
                name: "getIDsByHPath throws",
                handler: async (url) => {
                    if (url.includes("getNotebookConf")) return { code: 0, data: { conf: { dailyNoteSavePath: "/daily/2026-11-26" } } };
                    if (url.includes("renderSprig")) return { code: 0, data: "/daily/2026-11-26" };
                    if (url.includes("sql")) return { code: 0, data: [] };
                    if (url.includes("getIDsByHPath")) throw new Error("network error");
                    return { code: 0, data: [] };
                },
            },
        ];

        for (const fc of failCases) {
            const host = new HostCls();
            let createCalls = 0;
            host.kernelPost = async (url, payload) => {
                if (url.includes("createDailyNote")) {
                    createCalls += 1;
                    return { code: 0, data: { id: "should-not-create" } };
                }
                return fc.handler(url, payload);
            };
            const res = await host.resolveJournalTarget(host.journalIntegrationPref, true);
            assert.equal(res.docId, "", `${fc.name}: unknown 状态不得返回新建 docId`);
            assert.equal(createCalls, 0, `${fc.name}: unknown 状态必须 fail-closed（0 次 createDailyNote）`);
        }
    }

    // 6. 并发单飞互斥锁：SQL 与文件树均 confirmed-missing 时并发调用 resolveJournalTarget 仅触发 1 次 createDailyNote({notebook})
    {
        const host = new HostCls();
        let createCalls = 0;
        const createPayloads = [];
        host.kernelPost = async (url, payload) => {
            if (url.includes("lsNotebooks")) return { code: 0, data: { notebooks: [{ id: "nb-main", name: "DailyNote", closed: false }] } };
            if (url.includes("getNotebookConf")) return { code: 0, data: { conf: { dailyNoteSavePath: "/daily/2026-11-26" } } };
            if (url.includes("renderSprig")) return { code: 0, data: "/daily/2026-11-26" };
            if (url.includes("sql")) return { code: 0, data: [] };
            if (url.includes("getIDsByHPath")) {
                await new Promise((r) => setTimeout(r, 20));
                return { code: 0, data: [] };
            }
            if (url.includes("createDailyNote")) {
                createCalls += 1;
                createPayloads.push(payload);
                await new Promise((r) => setTimeout(r, 20));
                return { code: 0, data: { id: "20261126090000-created1" } };
            }
            return { code: 0, data: [] };
        };
        const [r1, r2, r3] = await Promise.all([
            host.resolveJournalTarget(host.journalIntegrationPref, true),
            host.resolveJournalTarget(host.journalIntegrationPref, true),
            host.resolveJournalTarget(host.journalIntegrationPref, true),
        ]);
        assert.equal(createCalls, 1, "并发调用 resolveJournalTarget 必须通过单飞互斥锁合并为 1 次 createDailyNote");
        assert.equal(createPayloads[0]?.notebook, "nb-main");
        assert.equal(r1.docId, "20261126090000-created1");
        assert.equal(r2.docId, "20261126090000-created1");
        assert.equal(r3.docId, "20261126090000-created1");
    }

    // 7. 畸形文件树数组负例：getIDsByHPath 返回 { code: 0, data: [null] } 严格判 unknown，0 次 createDailyNote
    {
        activeDay = "2026-11-26";
        const host = new HostCls();
        let createCalls = 0;
        host.kernelPost = async (url) => {
            if (url.endsWith("/lsNotebooks")) return { code: 0, data: { notebooks: [{ id: "nb-main", name: "DailyNote", closed: false }] } };
            if (url.endsWith("/getNotebookConf")) return { code: 0, data: { conf: { dailyNoteSavePath: "/Daily/{{now | date \"2006-01-02\"}}" } } };
            if (url.endsWith("/renderSprig")) return { code: 0, data: "/Daily/2026-11-26" };
            if (url.endsWith("/sql")) return { code: 0, data: [] };
            if (url.endsWith("/getIDsByHPath")) return { code: 0, data: [null] };
            if (url.endsWith("/createDailyNote")) {
                createCalls += 1;
                return { code: 0, data: { id: "20261126090001-should-not-create" } };
            }
            return { code: 0, data: [] };
        };
        const res = await host.resolveJournalTarget({ mode: "daily", notebookId: "nb-main", docId: "" }, true);
        assert.equal(res.docId, "", "getIDsByHPath 返回 [null] 时必须判 unknown 返回空 docId");
        assert.equal(createCalls, 0, "getIDsByHPath 返回 [null] 时严禁调用 createDailyNote");
        assert.equal(host.journalTargetCache, null, "unknown 状态不得写入 journalTargetCache");
    }

    // 8. 未展开模板负例：renderSprig 返回 /Daily/{{.unsupported}} 时严格判 unknown，0 次 getIDsByHPath、0 次 createDailyNote
    {
        activeDay = "2026-11-26";
        const host = new HostCls();
        let treeCalls = 0;
        let createCalls = 0;
        host.kernelPost = async (url) => {
            if (url.endsWith("/lsNotebooks")) return { code: 0, data: { notebooks: [{ id: "nb-main", name: "DailyNote", closed: false }] } };
            if (url.endsWith("/getNotebookConf")) return { code: 0, data: { conf: { dailyNoteSavePath: "/Daily/{{.unsupported}}" } } };
            if (url.endsWith("/renderSprig")) return { code: 0, data: "/Daily/{{.unsupported}}" };
            if (url.endsWith("/sql")) return { code: 0, data: [] };
            if (url.endsWith("/getIDsByHPath")) {
                treeCalls += 1;
                return { code: 0, data: [] };
            }
            if (url.endsWith("/createDailyNote")) {
                createCalls += 1;
                return { code: 0, data: { id: "20261126090002-should-not-create" } };
            }
            return { code: 0, data: [] };
        };
        const res = await host.resolveJournalTarget({ mode: "daily", notebookId: "nb-main", docId: "" }, true);
        assert.equal(res.docId, "", "未展开模板 /Daily/{{.unsupported}} 必须判 unknown 返回空 docId");
        assert.equal(treeCalls, 0, "未展开模板不得拿错误路径去查询 getIDsByHPath");
        assert.equal(createCalls, 0, "未展开模板严禁调用 createDailyNote");
        assert.equal(host.journalTargetCache, null, "未展开模板不得写入 journalTargetCache");
    }

    // 9. 跨午夜竞态负例：26 日确认缺失后在建档前跨午夜至 27 日，必须中止 0 次 createDailyNote 且绝不将 27 日 ID 写入 26 日缓存
    {
        activeDay = "2026-11-26";
        const host = new HostCls();
        let createCalls = 0;
        const checkedPaths = [];
        host.kernelPost = async (url, payload) => {
            if (url.endsWith("/lsNotebooks")) return { code: 0, data: { notebooks: [{ id: "nb-main", name: "DailyNote", closed: false }] } };
            if (url.endsWith("/getNotebookConf")) return { code: 0, data: { conf: { dailyNoteSavePath: "/Daily/{{now | date \"2006-01-02\"}}" } } };
            if (url.endsWith("/renderSprig")) return { code: 0, data: `/Daily/${activeDay}` };
            if (url.endsWith("/sql")) return { code: 0, data: [] };
            if (url.endsWith("/getIDsByHPath")) {
                checkedPaths.push(payload.path);
                activeDay = "2026-11-27";
                return { code: 0, data: [] };
            }
            if (url.endsWith("/createDailyNote")) {
                createCalls += 1;
                return { code: 0, data: { id: `${activeDay.replace(/-/g, "")}000000-fixture` } };
            }
            return { code: 0, data: [] };
        };
        const res = await host.resolveJournalTarget({ mode: "daily", notebookId: "nb-main", docId: "" }, true);
        assert.equal(checkedPaths[0], "/Daily/2026-11-26");
        assert.equal(res.docId, "", "跨午夜后必须中止并返回空 docId，绝不返回 27 日 ID");
        assert.equal(createCalls, 0, "26 日查空后跨至 27 日严禁调用 createDailyNote");
        assert.equal(host.journalTargetCache, null, "严禁将跨午夜结果写入 26 日缓存");
        activeDay = "2026-11-26";
    }

    // 10. 委托架构守卫：resolveJournalTarget 必须直接委托给 lv-notice-kit.ts 单一事实源（findTodayDailyNoteProbe / findOrCreateTodayDailyNoteDocId）
    assert.match(resolveSrc, /\bfindTodayDailyNoteProbe\b/, "resolveJournalTarget 必须委托 lv-notice-kit 的 findTodayDailyNoteProbe");
    assert.match(resolveSrc, /\bfindOrCreateTodayDailyNoteDocId\b|\bresolveOrCreateTodayDailyNoteResult\b/, "resolveJournalTarget 必须委托 lv-notice-kit 的 findOrCreateTodayDailyNoteDocId / resolveOrCreateTodayDailyNoteResult");

    // 11. 多笔记本并发 A -> B -> A：单飞锁按 (ymd, notebookId) 键控，A/B 互不覆盖、各建 1 档、同本复用同一 ID
    {
        activeDay = "2026-11-26";
        const host = new HostCls();
        host.listNotebooksForJournal = async () => [
            { id: "nb-A", name: "日记A" },
            { id: "nb-B", name: "日记B" },
        ];
        const createdByNb = [];
        let releaseA1;
        const gateA1 = new Promise((r) => { releaseA1 = r; });
        let countA = 0;
        host.kernelPost = async (url, payload) => {
            if (url.endsWith("/lsNotebooks")) {
                return {
                    code: 0,
                    data: {
                        notebooks: [
                            { id: "nb-A", name: "日记A", closed: false },
                            { id: "nb-B", name: "日记B", closed: false },
                        ],
                    },
                };
            }
            if (url.endsWith("/getNotebookConf")) return { code: 0, data: { conf: { dailyNoteSavePath: `/Daily/${payload.notebook}/2026-11-26` } } };
            if (url.endsWith("/renderSprig")) return { code: 0, data: payload.template };
            if (url.endsWith("/sql")) return { code: 0, data: [] };
            if (url.endsWith("/getIDsByHPath")) return { code: 0, data: [] };
            if (url.endsWith("/createDailyNote")) {
                createdByNb.push(payload.notebook);
                if (payload.notebook === "nb-A") {
                    countA += 1;
                    if (countA === 1) await gateA1;
                    return { code: 0, data: { id: "20261126091000-docA" } };
                }
                return { code: 0, data: { id: "20261126091001-docB" } };
            }
            return { code: 0, data: [] };
        };
        const pA1 = host.resolveJournalTarget({ mode: "daily", notebookId: "nb-A", docId: "" }, true);
        await new Promise((r) => setTimeout(r, 20));
        const pB = host.resolveJournalTarget({ mode: "daily", notebookId: "nb-B", docId: "" }, true);
        const rB = await pB;
        assert.equal(rB.docId, "20261126091001-docB", "B 不得被在途 A 阻塞");
        const pA2 = host.resolveJournalTarget({ mode: "daily", notebookId: "nb-A", docId: "" }, true);
        releaseA1();
        const [rA1, rA2] = await Promise.all([pA1, pA2]);
        assert.equal(rA1.docId, "20261126091000-docA");
        assert.equal(rA2.docId, "20261126091000-docA", "A2 必须命中 A1 的单飞锁或缓存");
        assert.deepEqual(createdByNb, ["nb-A", "nb-B"], "A->B->A 必须恰好各触发 1 次 createDailyNote");
    }

    console.log("小驴打卡防重复建日记与健康收件箱只读守卫测试全部通过 (11/11)。");
})().catch((err) => {
    console.error(err);
    process.exitCode = 1;
}).finally(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
});
