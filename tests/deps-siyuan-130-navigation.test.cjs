/* siyuan 1.3.0 适配回归：openTab 可能同步/异步返回 undefined（移动端/未创建页签），
   openTabPageFor 必须走既有失败提示 + quick dialog 回退，不能抛未捕获异常或留下幽灵 tabInstance。 */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

const root = path.join(__dirname, "..");

function loadTs(relPath, extraDeps = {}) {
    const cache = new Map();
    const compile = (absPath) => {
        if (cache.has(absPath)) return cache.get(absPath).exports;
        const mod = { exports: {} };
        cache.set(absPath, mod);
        const out = ts.transpileModule(fs.readFileSync(absPath, "utf8"), {
            compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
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

async function runOpenTabCase(openTabResult) {
    const calls = { messages: [], quick: 0, close: [] };
    const nav = loadTs("src/navigation.ts", { siyuan: { openTab: () => openTabResult } });
    nav.setNavigationNotifier((message) => calls.messages.push(message));
    const host = {
        supportsCustomTab: true,
        disposed: false,
        disposing: false,
        app: {},
        currentPage: "today",
        getTabId: () => "lv-checkin-tab",
        openQuickDialog: () => { calls.quick += 1; },
        closeQuickDialog: (value) => calls.close.push(value),
    };
    nav.openTabPageFor(host);
    assert.ok(host.tabOpenPromise, "openTabPageFor 应记录 tabOpenPromise");
    await host.tabOpenPromise;
    return { calls, host };
}

(async () => {
    const missing = await runOpenTabCase(undefined);
    assert.equal(missing.host.tabInstance, undefined, "openTab 返回 undefined 时不得写入 tabInstance");
    assert.equal(missing.calls.messages.length, 1, "openTab 返回 undefined 时必须走诚实失败提示");
    assert.equal(missing.calls.quick, 1, "openTab 返回 undefined 时必须走 quick dialog 回退");
    assert.deepEqual(missing.calls.close, [], "失败回退不应关闭 quick dialog 标记成功");

    const asyncMissing = await runOpenTabCase(Promise.resolve(undefined));
    assert.equal(asyncMissing.host.tabInstance, undefined, "Promise<undefined> 同样应稳定回退");
    assert.equal(asyncMissing.calls.messages.length, 1, "Promise<undefined> 必须走失败提示");
    assert.equal(asyncMissing.calls.quick, 1, "Promise<undefined> 必须走 quick dialog 回退");

    const closed = [];
    const okay = await runOpenTabCase(Promise.resolve({ close: () => closed.push("closed") }));
    assert.ok(okay.host.tabInstance, "openTab 返回 tab 时应写入 tabInstance");
    assert.deepEqual(okay.calls.close, [true], "成功打开后应关闭 quick dialog");
    assert.deepEqual(okay.calls.messages, [], "成功打开不应有失败提示");
    assert.deepEqual(closed, [], "成功打开不应关闭 tab");

    console.log("siyuan 1.3.0 navigation adaptation: all assertions passed");
})().catch((error) => {
    console.error(error);
    process.exit(1);
});
