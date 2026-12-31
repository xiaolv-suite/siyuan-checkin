/* CI-A-04 回归：内核调用统一入口 src/api/kernel.ts。
   - kernelPost 有界超时 / 卸载阻断 / 只读 SQL 守卫 / 同步锁重试；
   - 端点签名 helper 全部落到 KERNEL_ENDPOINTS；
   - rawKernelFetch 保留 RequestInit 且具备超时/卸载阻断；
   - 静态防散落：api/kernel.ts 与共享 lv-notice-kit 之外不得再直接 fetchSyncPost(/fetch("/api/...)。 */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

const root = path.resolve(__dirname, "..");
const srcRoot = path.join(root, "src");
const kernelPath = path.join(srcRoot, "api", "kernel.ts");
const kernelSource = fs.readFileSync(kernelPath, "utf8");
const compiled = ts.transpileModule(kernelSource, {
    compilerOptions: {target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS},
}).outputText;

function loadKernel(stubs = {}) {
    const module = {exports: {}};
    const safeWithSyncRetry = stubs.safeWithSyncRetry || (async (fn) => fn());
    const isSyncLockError = stubs.isSyncLockError || (() => false);
    new Function("require", "module", "exports", compiled)((id) => {
        if (id === "siyuan") return {fetchSyncPost: stubs.post || (async () => ({code: 0}))};
        if (id === "../storage/store") return {safeWithSyncRetry, isSyncLockError};
        throw new Error(`Unexpected dependency: ${id}`);
    }, module, module.exports);
    return module.exports;
}

(async () => {
    /* 1) 端点签名 helper → 统一 URL + payload。 */
    {
        const calls = [];
        const kernel = loadKernel({post: async (url, payload) => { calls.push({url, payload}); return {code: 0, data: {notebooks: []}}; }});
        const expected = [
            [() => kernel.lsNotebooks(), "/api/notebook/lsNotebooks", {}],
            [() => kernel.createDocWithMd({notebook: "nb", path: "/p", markdown: ""}), "/api/filetree/createDocWithMd", {notebook: "nb", path: "/p", markdown: ""}],
            [() => kernel.getIDsByHPath({notebook: "nb", path: "/p"}), "/api/filetree/getIDsByHPath", {notebook: "nb", path: "/p"}],
            [() => kernel.insertBlock({data: "x", dataType: "markdown", parentID: "p"}), "/api/block/insertBlock", {data: "x", dataType: "markdown", parentID: "p"}],
            [() => kernel.setBlockAttrs({id: "b", attrs: {k: null}}), "/api/attr/setBlockAttrs", {id: "b", attrs: {k: null}}],
            [() => kernel.getBlockInfo({id: "b"}), "/api/block/getBlockInfo", {id: "b"}],
        ];
        for (const [invoke, url, payload] of expected) {
            const response = await invoke();
            assert.equal(response.code, 0);
            const last = calls.at(-1);
            assert.equal(last.url, url);
            assert.deepEqual(last.payload, payload);
        }
        assert.equal(calls.length, expected.length);
    }

    /* 2) 只读 SQL 守卫：非 SELECT 不触发传输。 */
    {
        let called = 0;
        const kernel = loadKernel({post: async () => { called += 1; return {code: 0}; }});
        const blocked = await kernel.kernelPost(kernel.KERNEL_ENDPOINTS.querySql, {stmt: "DELETE FROM blocks"});
        assert.equal(blocked.code, -1);
        assert.equal(blocked.msg, "empty-or-invalid-sql");
        assert.equal(called, 0, "non-SELECT SQL must be blocked before transport");
        const empty = await kernel.kernelPost(kernel.KERNEL_ENDPOINTS.querySql, {stmt: "   "});
        assert.equal(empty.code, -1);
        assert.equal(called, 0);
        const ok = await kernel.kernelPost(kernel.KERNEL_ENDPOINTS.querySql, {stmt: " SELECT id FROM blocks"});
        assert.equal(ok.code, 0);
        assert.equal(called, 1, "SELECT SQL must reach transport");
    }

    /* 3) 卸载阻断在调用前与重试前均生效。 */
    {
        let called = 0;
        let disposed = true;
        const kernel = loadKernel({post: async () => { called += 1; return {code: 0}; }});
        await assert.rejects(() => kernel.kernelPost("/api/x", {}, {isDisposed: () => disposed}), /plugin-disposed/);
        assert.equal(called, 0);
        disposed = false;
        let checks = 0;
        const kernel2 = loadKernel({
            post: async () => { called += 1; return {code: 0}; },
            safeWithSyncRetry: async (fn) => {
                checks += 1;
                if (checks === 1) { disposed = true; }
                return fn();
            },
        });
        await assert.rejects(() => kernel2.kernelPost("/api/x", {}, {isDisposed: () => disposed}), /plugin-disposed/);
        assert.equal(called, 0, "disposed during sync retry must reject before transport");
    }

    /* 4) 有界超时：传输永不 resolve 时按 timeoutMs 拒绝。 */
    {
        const kernel = loadKernel({post: () => new Promise(() => {})});
        const started = Date.now();
        await assert.rejects(() => kernel.kernelPost("/api/x", {}, {timeoutMs: 25}), /kernel-post-timeout/);
        assert.ok(Date.now() - started >= 15);
    }

    /* 5) 同步锁 code=-1：按 safeWithSyncRetry 重试，成功返回。 */
    {
        let calls = 0;
        const kernel = loadKernel({
            post: async () => {
                calls += 1;
                return calls === 1 ? {code: -1, msg: "sync lock"} : {code: 0, data: {ok: true}};
            },
            isSyncLockError: (res) => res && res.code === -1,
            safeWithSyncRetry: async (fn) => {
                try { return await fn(); } catch { return await fn(); }
            },
        });
        const result = await kernel.kernelPost("/api/block/appendBlock", {data: "x"});
        assert.equal(calls, 2, "sync lock code=-1 must trigger retry");
        assert.deepEqual(result, {code: 0, data: {ok: true}});
    }

    /* 6) rawKernelFetch：透传 RequestInit、超时即 abort 底层 fetch、卸载阻断。 */
    {
        const seen = [];
        const kernel = loadKernel();
        const fakeFetch = async (url, init) => { seen.push({url, init}); return {ok: true, status: 200}; };
        const init = {method: "POST", body: "payload", signal: undefined};
        const res = await kernel.rawKernelFetch(kernel.KERNEL_ENDPOINTS.putFile, init, {fetchImpl: fakeFetch});
        assert.equal(res.ok, true);
        assert.equal(seen[0].url, "/api/file/putFile");
        assert.equal(seen[0].init.method, "POST");
        assert.equal(seen[0].init.body, "payload");
        assert.ok(seen[0].init.signal instanceof AbortSignal, "rawKernelFetch 必须向 fetch 注入 AbortSignal");
        assert.equal(seen[0].init.signal.aborted, false);
        assert.equal(init.signal, undefined, "不得改写调用方传入的 init 对象");

        let aborted = false;
        let timerCaptured = null;
        const hangingFetch = (url, requestInit) => {
            requestInit.signal.addEventListener("abort", () => { aborted = true; });
            return new Promise((_, reject) => {
                requestInit.signal.addEventListener("abort", () => reject(new Error("aborted")));
            });
        };
        const started = Date.now();
        await assert.rejects(
            () => kernel.rawKernelFetch("/api/x", {}, {fetchImpl: hangingFetch, timeoutMs: 20}),
            /kernel-post-timeout/,
        );
        assert.equal(aborted, true, "超时后必须 abort 底层 fetch 的 AbortSignal");
        assert.ok(Date.now() - started < 1000, "超时后应立即以 kernel-post-timeout 结束");
        await assert.rejects(() => kernel.rawKernelFetch("/api/x", {}, {fetchImpl: fakeFetch, isDisposed: () => true}), /plugin-disposed/);
        assert.equal(kernel.DEFAULT_KERNEL_POST_TIMEOUT_MS, 10000);
        assert.equal(kernel.KERNEL_ENDPOINTS.querySql, "/api/query/sql");
        assert.equal(kernel.KERNEL_ENDPOINTS.forwardProxy, "/api/network/forwardProxy");
    }

    /* 7) 静态防散落：除 api/kernel.ts 与共享 lv-notice-kit 外不得直接调用内核传输。 */
    {
        const files = [];
        const walk = (dir) => {
            for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
                const full = path.join(dir, entry.name);
                if (entry.isDirectory()) walk(full);
                else if (entry.name.endsWith(".ts")) files.push(path.relative(root, full).replace(/\\/g, "/"));
            }
        };
        walk(srcRoot);
        /* kernel-readonly.ts 是 src/kernel.ts 独立内核入口的唯一只读传输层（api.client.fetch），
           与 app 侧的 src/api/kernel.ts 互不混用；此处显式登记为允许项。 */
        const allowed = new Set(["src/api/kernel.ts", "src/api/kernel-readonly.ts", "src/render/lv-notice-kit.ts"]);
        const calls = [];
        for (const file of files) {
            if (allowed.has(file)) continue;
            const source = fs.readFileSync(path.join(root, file), "utf8")
                .replace(/\/\*[\s\S]*?\*\//g, "")
                .replace(/\/\/[^\n]*/g, "");
            if (/\bfetchSyncPost\s*\(/.test(source)) calls.push(`${file}: fetchSyncPost(`);
            if (/\bfetch\s*\(\s*["'`]\/api\//.test(source)) calls.push(`${file}: fetch("/api/...")`);
        }
        assert.deepEqual(calls, [], `kernel calls must go through src/api/kernel.ts:\n${calls.join("\n")}`);
        assert.ok(!/from\s+["']siyuan["']/.test(fs.readFileSync(path.join(srcRoot, "render", "bind-editor.ts"), "utf8")),
            "bind-editor must not import siyuan transport directly");
        assert.match(kernelSource, /export const KERNEL_ENDPOINTS = \{[\s\S]*?forwardProxy: "\/api\/network\/forwardProxy"/, "endpoint constants centralized");
    }

    console.log("kernel-api-unified regression passed: unified endpoint helpers, timeout/disposal/SQL guard/sync retry, raw fetch, no direct kernel calls outside api/kernel.");
})().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
