const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const ts = require("typescript");

const ROOT = path.join(__dirname, "..");
const FIXTURES = path.join(__dirname, "fixtures", "schema-history");
const readFixture = (name) => JSON.parse(fs.readFileSync(path.join(FIXTURES, name), "utf8"));

function loadTsModule(relPath) {
    const abs = path.join(ROOT, relPath);
    const originalLoad = require.extensions[".ts"];
    const originalResolve = Module._resolveFilename;
    require.extensions[".ts"] = (mod, file) => {
        const compiled = ts.transpileModule(fs.readFileSync(file, "utf8"), {
            compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022},
        }).outputText;
        mod._compile(compiled, file);
    };
    Module._resolveFilename = function (spec, parent, ...rest) {
        try {
            return originalResolve.call(this, spec, parent, ...rest);
        } catch (err) {
            if (err && err.code === "MODULE_NOT_FOUND" && spec.startsWith(".") && parent && parent.filename) {
                const candidate = path.resolve(path.dirname(parent.filename), `${spec}.ts`);
                if (fs.existsSync(candidate)) return candidate;
            }
            throw err;
        }
    };
    try {
        return require(abs);
    } finally {
        if (originalLoad) require.extensions[".ts"] = originalLoad;
        else delete require.extensions[".ts"];
        Module._resolveFilename = originalResolve;
    }
}

function loadTsWithStubs(relPath, resolveStub) {
    const file = path.join(ROOT, relPath);
    const compiled = ts.transpileModule(fs.readFileSync(file, "utf8"), {
        compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020},
    }).outputText;
    const module = {exports: {}};
    new Function("require", "module", "exports", compiled)((id) => {
        const stub = resolveStub(id);
        if (stub !== undefined) return stub;
        throw new Error(`Unexpected dependency: ${id}`);
    }, module, module.exports);
    return module.exports;
}

const boundarySchema = loadTsModule("src/render/core/lv-boundary-schema.ts");
const storeBoundary = loadTsModule("src/storage/compat-read-boundary.ts");
const dockTomato = storeBoundary;

// ── 主档 checkin-store：v2→v3 兼容迁移 + 严格版本 gate ──
const v2 = readFixture("checkin-store.v2.json");
const v3 = readFixture("checkin-store.v3.json");

const parsedV2 = storeBoundary.parseStoredCheckinStore(v2);
assert.equal(parsedV2.ok, true, `v2 主档必须可读：${parsedV2.error}`);
assert.equal(parsedV2.store.version, 3, "v2 主档读取后必须归一为当前 v3");
assert.equal(parsedV2.store.items.length, 2);
assert.equal(parsedV2.store.events.length, 2);
assert.equal(parsedV2.store.events.some((e) => e.id === "evt-v2-1"), true, "v2 历史事件必须保留");
assert.equal(parsedV2.quarantinedRaw, undefined, "兼容 v2 读取不得产生隔离副本");

const parsedV3 = storeBoundary.parseStoredCheckinStore(v3);
assert.equal(parsedV3.ok, true, `v3 主档必须可读：${parsedV3.error}`);
assert.equal(parsedV3.store.version, 3);
assert.equal(parsedV3.store.events.find((e) => e.id === "evt-v3-skip")?.kind, "skip", "v3 skip 事件必须保留");

// 缺 version 的历史最小主档按 v1 兼容链读取（沿用既有 normalizeStore 容错）
const parsedUnversioned = storeBoundary.parseStoredCheckinStore({items: [], events: []});
assert.equal(parsedUnversioned.ok, true);
assert.equal(parsedUnversioned.store.version, 3);

const parsedEmpty = storeBoundary.parseStoredCheckinStore(null);
assert.equal(parsedEmpty.ok, true);
assert.equal(parsedEmpty.empty, true);

// 未知/未来版本放宽为一个都不允许：fail-closed + 原文隔离 + 原对象不变
for (const bad of [
    {...v3, version: 4},
    {...v3, version: 0},
    {...v3, version: "3"},
    {...v2, version: 99},
]) {
    const before = JSON.stringify(bad);
    let quarantined = null;
    const result = storeBoundary.parseStoredCheckinStore(bad, {
        quarantine: (input) => { quarantined = input; },
    });
    assert.equal(result.ok, false, `未知版本必须 fail-closed: ${before.slice(0, 60)}`);
    assert.equal(result.code, "schema-version-mismatch");
    assert.equal(typeof result.quarantinedRaw, "string");
    assert.equal(result.quarantinedRaw, before, "隔离原文必须与输入逐字节一致");
    assert.equal(quarantined.code, "schema-version-mismatch");
    assert.equal(JSON.stringify(bad), before, "隔离不得修改内存原文");
}

// 非法 JSON / 非对象载荷 fail-closed
const parsedBroken = storeBoundary.parseStoredCheckinStore("{not-json");
assert.equal(parsedBroken.ok, false);
assert.equal(parsedBroken.code, "invalid-json");
assert.equal(typeof parsedBroken.quarantinedRaw, "string");

// ── 番茄完成诊断档案：v1→v2 迁移 + 严格版本 gate ──
const dockV1 = readFixture("dock-tomato-completion.v1.json");
const dockV2 = readFixture("dock-tomato-completion.v2.json");

const parsedDockV1 = dockTomato.parsePersistedDockTomatoCompletionIssues(dockV1);
assert.equal(parsedDockV1.ok, true, `v1 诊断档案必须可读：${parsedDockV1.error}`);
assert.equal(parsedDockV1.archive.schemaVersion, 2, "v1 档案迁移后必须为 v2");
assert.equal(parsedDockV1.archive.issues.length, 2);
assert.equal(parsedDockV1.archive.issues.find((issue) => issue.identity === "tomato-completion-session-1")?.count, 2, "v1 历史诊断条目与计数必须保留");
assert.deepEqual(parsedDockV1.archive.resolvedIdentities, []);

const parsedDockV2 = dockTomato.parsePersistedDockTomatoCompletionIssues(dockV2);
assert.equal(parsedDockV2.ok, true, `v2 诊断档案必须可读：${parsedDockV2.error}`);
assert.deepEqual(parsedDockV2.archive.resolvedIdentities, ["tomato-completion-session-1"]);
assert.equal(parsedDockV2.archive.clearedAt, "2026-09-17T12:00:00.000Z");
assert.equal(parsedDockV2.archive.issues.length, 2);

// 无版本数组旧形态仍可兼容归一
const parsedLegacyArray = dockTomato.parsePersistedDockTomatoCompletionIssues(dockV1.issues);
assert.equal(parsedLegacyArray.ok, true);
assert.equal(parsedLegacyArray.archive.schemaVersion, 2);
assert.equal(parsedLegacyArray.archive.issues.length, 2);

// 未知/未来 schemaVersion fail-closed + 原文隔离
for (const bad of [
    {...dockV2, schemaVersion: 3},
    {...dockV1, schemaVersion: 0},
    {...dockV2, schemaVersion: "2"},
]) {
    const before = JSON.stringify(bad);
    let quarantined = null;
    const result = dockTomato.parsePersistedDockTomatoCompletionIssues(bad, {
        quarantine: (input) => { quarantined = input; },
    });
    assert.equal(result.ok, false, "未知诊断档案版本必须 fail-closed");
    assert.equal(result.code, "schema-version-mismatch");
    assert.equal(result.quarantinedRaw, before);
    assert.equal(quarantined.raw, before);
    assert.equal(JSON.stringify(bad), before);
}

// ── 接线审计：主档/诊断加载路径接入门禁；B8 无遗留写调用；BroadcastChannel 仅租约锁 ──
const indexSource = fs.readFileSync(path.join(ROOT, "src", "index.ts"), "utf8");
assert.match(indexSource, /parseStoredCheckinStore\(stored\)/, "主档加载必须走 parseStoredCheckinStore 门禁");
assert.match(indexSource, /STORE_QUARANTINE_NAME/, "主档未知版本必须隔离原文");
assert.match(indexSource, /parsePersistedFocusDiagnostics\(/, "诊断档案加载必须走兼容读门禁");
assert.match(indexSource, /DOCK_TOMATO_ARCHIVE_QUARANTINE_NAME/, "诊断档案未知版本必须隔离原文");
assert.match(indexSource, /focusDiagnosticsQuarantineBlocked/, "诊断档案未知版本时不得覆盖原文件");

const walkSrc = (dir, out = []) => {
    for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walkSrc(full, out);
        else if (/\.(ts|js|svelte)$/.test(entry.name)) out.push(full);
    }
    return out;
};
const callBridgeHits = walkSrc(path.join(ROOT, "src"))
    .filter((file) => !/src[\\/]libs[\\/]/.test(file) && !/ecosystem-bridge-kit\.ts$/.test(file))
    .filter((file) => /\bcallBridge\s*\(/.test(fs.readFileSync(file, "utf8")));
assert.deepEqual(callBridgeHits, [], "src/ 业务代码不得残留 legacy callBridge 写调用");

const broadcastHits = walkSrc(path.join(ROOT, "src"))
    .filter((file) => /\bBroadcastChannel\b/.test(fs.readFileSync(file, "utf8")))
    .map((file) => path.relative(ROOT, file).replace(/\\/g, "/"))
    .filter((rel) => !rel.startsWith("src/libs/") && !rel.startsWith("src/render/core/") && rel !== "src/render/lv-notice-kit.ts" && !rel.startsWith("src/ecosystem-bridge-kit"));
assert.deepEqual(broadcastHits, ["src/features/occasion-mirror-coordinator.ts"], "BroadcastChannel 仅用于跨窗口租约锁（不迁 lv-window-bus）");

console.log("checkin schema-history compat gate checks passed.");
