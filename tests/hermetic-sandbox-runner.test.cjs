/* 沙箱安全守卫单元测试（Wave 0-B 共享 hermetic-sandbox-runner 负例回归）：
   1. 禁止外部实例附着（--base / --token / SIYUAN_BASE_URL / SIYUAN_TOKEN）
   2. 浏览器启动后 0 PID 登记（漏登记）必须 fail-closed 保留 runDir 与 .xiaolv-sandbox.json 且报错
   3. 关窗失败（ctx.close() 抛错并调用 markBrowserCloseError）绝不吞错且保留 runDir 与 .xiaolv-sandbox.json
   4. 信号中断路径（performEmergencyCleanup）在浏览器状态不确定时强制保留目录与 marker 供 doctor 回收 */

const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

(async () => {
    const runnerUrl = pathToFileURL(path.resolve(__dirname, "..", "scripts", "e2e", "hermetic-sandbox-runner.mjs")).href;
    const runner = await import(runnerUrl);

    // 1. 禁止外部实例附着
    assert.throws(
        () => runner.assertSelfStartedSandboxOnly({ argv: ["--base=http://127.0.0.1:6806"], env: {} }),
        /SANDBOX-ONLY/,
    );
    assert.throws(
        () => runner.assertSelfStartedSandboxOnly({ argv: [], env: { SIYUAN_TOKEN: "secret" } }),
        /SANDBOX-ONLY/,
    );
    runner.assertSelfStartedSandboxOnly({ argv: ["--headed"], env: {} });

    // 构造可离线桩的 shared 守卫（不启动真思源/Chrome，但真实落盘临时目录与 marker）
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "checkin-runner-test-"));
    const makeFakeShared = ({ deleteCalls, emergencyCalls, browserCleanupResults = [] }) => ({
        assertValidPort: (p) => { if (p < 32000 || p > 32999) throw new Error("bad port"); },
        captureHostConfigHashes: () => ({ workspaceJson: "h1", portJson: "h2" }),
        assertHostUnchanged: () => ({ ok: true }),
        createSandboxRun: ({ runId, port }) => {
            const runDir = path.join(tmpRoot, runId);
            const browserProfileDir = path.join(runDir, "browser-profile");
            fs.mkdirSync(browserProfileDir, { recursive: true });
            fs.writeFileSync(path.join(runDir, ".xiaolv-sandbox.json"), JSON.stringify({ marker: "xiaolv-wave0-sandbox", runId, port }));
            return { runId, port, runDir, browserProfileDir, wsDir: path.join(runDir, "ws"), homeDir: path.join(runDir, "home") };
        },
        startIsolatedKernel: async ({ run, onSpawn }) => {
            const info = { pid: 99999, port: run.port, expectedMarker: { kernelPid: 99999 } };
            onSpawn?.(info);
            return info;
        },
        cleanupVerifiedBrowserPids: async () => browserCleanupResults,
        stopIsolatedKernel: async () => ({ httpExitSent: true, probeError: null }),
        inspectProcessIdentity: (pid) => pid === 99999 ? null : { pid, name: "chrome.exe", executablePath: "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe", creationTimeMs: 1000, commandLine: "" },
        verifyBrowserProcessOwnership: () => ({ owned: true }),
        waitForPortFree: async () => true,
        safeDeleteSandboxRun: (run) => {
            deleteCalls.push(run.runDir);
            if (run.runDir && fs.existsSync(run.runDir)) fs.rmSync(run.runDir, { recursive: true, force: true });
            return true;
        },
        emergencyCleanupSandbox: (arg) => {
            emergencyCalls.push(arg);
            return { kernelAction: "killed", dirDeleted: Boolean(arg?.run?.runDir) };
        },
    });

    // 2. 漏登记浏览器 PID 负例：markBrowserLaunchStarted() 后未登记任何 PID -> fail-closed 保留目录且抛错
    {
        const deleteCalls = [];
        const emergencyCalls = [];
        const fakeShared = makeFakeShared({ deleteCalls, emergencyCalls });
        let capturedRunDir = "";
        await assert.rejects(
            () => runner.runInVerifiedHermeticSandbox(
                { port: 32555, runId: "neg-zero-pid", shared: fakeShared, registerSignals: false },
                async ({ run, markBrowserLaunchStarted }) => {
                    capturedRunDir = run.runDir;
                    markBrowserLaunchStarted();
                    // 故意不调用 registerBrowserPid
                },
            ),
            /SANDBOX-CLEANUP-UNVERIFIED|SANDBOX-CLEANUP-PRESERVED/,
        );
        assert.equal(deleteCalls.length, 0, "漏登记 PID 时绝不能删除沙箱目录");
        assert.ok(fs.existsSync(path.join(capturedRunDir, ".xiaolv-sandbox.json")), "必须保留 .xiaolv-sandbox.json 供 doctor 恢复");
    }

    // 3. 关窗失败负例：markBrowserCloseError() 触发 fail-closed 保留目录且绝不吞错
    {
        const deleteCalls = [];
        const emergencyCalls = [];
        const fakeShared = makeFakeShared({
            deleteCalls,
            emergencyCalls,
            browserCleanupResults: [{ pid: 88888, released: true }],
        });
        fakeShared.inspectProcessIdentity = (pid) => {
            if (pid === 99999) return null;
            return {
                pid,
                name: "chrome.exe",
                executablePath: "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
                creationTimeMs: 1000,
                commandLine: `--user-data-dir="${path.join(tmpRoot, "neg-close-err", "browser-profile")}"`,
            };
        };
        let capturedRunDir = "";
        await assert.rejects(
            () => runner.runInVerifiedHermeticSandbox(
                { port: 32556, runId: "neg-close-err", shared: fakeShared, registerSignals: false },
                async ({ run, markBrowserLaunchStarted, registerBrowserPid, markBrowserCloseError }) => {
                    capturedRunDir = run.runDir;
                    markBrowserLaunchStarted();
                    registerBrowserPid(88888);
                    markBrowserCloseError(new Error("simulated ctx.close() failure"));
                },
            ),
            /Browser context close failed: simulated ctx\.close\(\) failure/,
        );
        assert.equal(deleteCalls.length, 0, "关窗失败时绝不能删除沙箱目录");
        assert.ok(fs.existsSync(path.join(capturedRunDir, ".xiaolv-sandbox.json")), "关窗失败必须保留 .xiaolv-sandbox.json");
    }

    // 4. 信号中断路径（performEmergencyCleanup）：浏览器启动未核验时阻止删目录
    {
        const emergencyCalls = [];
        const fakeShared = makeFakeShared({ deleteCalls: [], emergencyCalls });
        const runDir = path.join(tmpRoot, "neg-signal");
        fs.mkdirSync(runDir, { recursive: true });
        fs.writeFileSync(path.join(runDir, ".xiaolv-sandbox.json"), JSON.stringify({ marker: "xiaolv-wave0-sandbox" }));
        const out = runner.performEmergencyCleanup({
            shared: fakeShared,
            run: { runDir, port: 32557, browserProfileDir: path.join(runDir, "bp") },
            spawned: { pid: 99999, expectedMarker: { kernelPid: 99999 } },
            browserEntries: [],
            browserLaunchStarted: true,
        });
        assert.equal(out.browsersCleared, false);
        assert.equal(out.dirDeleted, false);
        assert.equal(out.preservedForDoctor, true);
        assert.equal(emergencyCalls[0].run.runDir, "", "必须以空 runDir 传给共享 emergencyCleanupSandbox 阻止删目录");
        assert.ok(fs.existsSync(path.join(runDir, ".xiaolv-sandbox.json")), "信号中断时必须保留 marker 文件");
    }

    fs.rmSync(tmpRoot, { recursive: true, force: true });
    console.log("✓ hermetic-sandbox-runner 负例测试全部通过 (外部附着拦截/0-PID/关窗失败/信号中断 fail-closed)！");
})();
