"use strict";

/* T-W2-16 第二批：词库 fetch 超时 abort + 记录链接 rel 收紧回归。 */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const ts = require("typescript");

const root = path.resolve(__dirname, "..");
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "siyuan-checkin-w5-t216-"));

function transpile(relative) {
    const source = fs.readFileSync(path.join(root, relative), "utf8");
    const out = ts.transpileModule(source, {
        compilerOptions: {target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS},
        fileName: relative,
    }).outputText;
    const dest = path.join(tempDir, relative.replace(/\.ts$/, ".js"));
    fs.mkdirSync(path.dirname(dest), {recursive: true});
    fs.writeFileSync(dest, out);
    return dest;
}

(async () => {
    // 1) loadPluginLanguage：fetch 挂起时按 timeoutMs 超时并 abort 传入 fetch 的 signal
    transpile("src/i18n.ts");
    const i18n = require(path.join(tempDir, "src/i18n.js"));
    assert.equal(typeof i18n.DEFAULT_I18N_FETCH_TIMEOUT_MS, "number");
    assert.ok(i18n.DEFAULT_I18N_FETCH_TIMEOUT_MS > 0);

    const prevCwd = process.cwd();
    const emptyDir = path.join(tempDir, "empty-cwd");
    fs.mkdirSync(emptyDir, {recursive: true});
    process.chdir(emptyDir);
    try {
        let aborted = false;
        let capturedSignal = null;
        const hangingFetch = (url, init) => {
            assert.match(String(url), /i18n\/en_US\.json$/);
            capturedSignal = init.signal;
            return new Promise((_, reject) => {
                init.signal.addEventListener("abort", () => {
                    aborted = true;
                    reject(Object.assign(new Error("aborted"), {name: "AbortError"}));
                });
            });
        };
        const started = Date.now();
        await assert.rejects(
            () => i18n.loadPluginLanguage("en-US", {fetchImpl: hangingFetch, timeoutMs: 20}),
            /abort/i,
        );
        assert.equal(aborted, true, "词库 fetch 超时必须 abort 底层请求");
        assert.ok(capturedSignal instanceof AbortSignal, "词库 fetch 必须携带 AbortSignal");
        assert.ok(Date.now() - started < 1000, "词库加载超时应有界返回");

        // 正常注入 fetch 可加载词库
        const okFetch = async () => ({ok: true, status: 200, json: async () => ({hello: "你好"})});
        await i18n.loadPluginLanguage("en-US", {fetchImpl: okFetch, timeoutMs: 1000});
        assert.equal(i18n.translateInLanguage("hello", "en-US"), "你好");
    } finally {
        process.chdir(prevCwd);
    }

    // 2) renderRecordNote 输出 rel="noopener noreferrer"
    const sharedSource = fs.readFileSync(path.join(root, "src/shared.ts"), "utf8");
    assert.match(
        sharedSource,
        /target="_blank" rel="noopener noreferrer"/,
        "shared.ts 记录内思源块链接必须带 noopener noreferrer",
    );

    fs.rmSync(tempDir, {recursive: true, force: true});
    console.log("T-W2-16 checkin fetch timeout + rel tests passed.");
})().catch((error) => {
    console.error(error);
    try { fs.rmSync(tempDir, {recursive: true, force: true}); } catch {}
    process.exitCode = 1;
});
