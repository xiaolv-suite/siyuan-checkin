/* topic#67 P0 守门：初始化读取挂起（宿主 /api/file/getFile 永不返回）必须离开骨架屏。
 *
 * 1. 静态接线：初始化读取不占写锁、每次读取 8s 有界超时、10s 看门狗转 failed、
 *    stage trace 进 copyInitDiagnostics、catch 绝不回落空 store、重试清看门狗；
 * 2. 行为单测：直接加载 src/storage/init-guard.ts（node 原生类型擦除），
 *    断言永不 resolve 的读取在超时后 reject、看门狗只触发一次、clear 后不触发、
 *    trace 有界且快照不可回写。
 *
 * 说明：真实 390 端「8s 离开骨架 + 点重试 ready + 未空写」由
 * Deepseek 的 checkin-timeout-recovery.mjs 对 dist 复验；本文件负责源码级
 * failing-first（缺少 guard 接线即失败）与纯逻辑行为。
 */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const {pathToFileURL} = require("node:url");

const root = path.join(__dirname, "..");
const indexSource = fs.readFileSync(path.join(root, "src", "index.ts"), "utf8");

/* ---------- 1. 静态接线 ---------- */
assert.match(
    indexSource,
    /const stored = await withInitReadTimeout\(\s*safeWithSyncRetry\(\(\) => this\.loadData\(STORAGE_NAME\)\),\s*"load-store",\s*INIT_READ_TIMEOUT_MS,\s*\);/,
    "init: checkin-store 读取必须有 8s 有界超时（stage=load-store）",
);
assert.match(
    indexSource,
    /const rawPreferences = await withInitReadTimeout\(\s*safeWithSyncRetry\(\(\) => this\.loadData\(VIEW_PREFERENCES_NAME\)\),\s*"load-preferences",\s*INIT_READ_TIMEOUT_MS,\s*\);/,
    "init: view-preferences 读取必须有 8s 有界超时（stage=load-preferences）",
);
assert.doesNotMatch(
    indexSource,
    /await this\.withStorageLock\(async \(\) => \{\s*const \[/,
    "init: 读取阶段不得占用写锁",
);
assert.match(
    indexSource,
    /await withInitPersistRetry\(\s*\(attempt\) => this\.withStorageLock\(\(\) => this\.persist\(\), INIT_PERSIST_LOCK_TIMEOUT_MS\),/,
    "init: 迁移落盘必须用 20s 锁超时并允许 AbortError 重试",
);
assert.match(
    indexSource,
    /INIT_PERSIST_ATTEMPT_TIMEOUT_MS,\s*2,/,
    "init: persist 外层上限 21s、最多 2 次尝试",
);
assert.match(
    indexSource,
    /this\.initWatchdog\?\.clear\(\);[\s\S]{0,400}?withInitPersistRetry\(/,
    "init: persist 期间必须暂停 10s 看门狗，避免先于 20s 锁超时误杀",
);
assert.match(
    indexSource,
    /this\.traceInitStage\("persist-retry", \{error: isInitPersistRetryable\(error\) \? `attempt-\$\{attempt\}` : "non-retryable"\}\);/,
    "init: persist 重试必须写入 stage trace",
);
assert.match(
    indexSource,
    /createInitWatchdog\(\(\) => this\.handleInitWatchdogTimeout\(attemptId\), INIT_WATCHDOG_MS\)/,
    "init: 整个初始化必须挂看门狗",
);
assert.match(
    indexSource,
    /this\.lastInitError = `init-watchdog-timeout:\$\{stage\}`/,
    "init: 看门狗超时必须记录卡住的 stage",
);
assert.match(
    indexSource,
    /this\.initializationState = "failed";[\s\S]{0,240}?this\.recordDiagnostic\("load-failed", `init-watchdog:\$\{stage\}`\);/,
    "init: 看门狗超时必须进入 failed 并记录诊断",
);
assert.match(
    indexSource,
    /stages: this\.initStageTrace\.snapshot\(\)/,
    "init: copyInitDiagnostics 必须导出 stage trace",
);
assert.match(
    indexSource,
    /this\.initAttemptSeq \+= 1;[\s\S]{0,120}?this\.clearInitWatchdog\(\);[\s\S]{0,120}?this\.notifyApiStateChanged\("unavailable"\);/,
    "init: 卸载必须失效 attempt 并清看门狗",
);
assert.match(
    indexSource,
    /this\.clearInitWatchdog\(\);\s*this\.initTimedOutAttempt = 0;\s*this\.initializationState = "loading";/,
    "init: 重试入口必须清看门狗与超时标记",
);

/* catch 分支绝不把失败读回写成空 store。 */
const catchStart = indexSource.indexOf("} catch (error) {\n            this.clearInitWatchdog();");
assert.ok(catchStart > 0, "init: catch 分支存在");
const catchBlock = indexSource.slice(catchStart, indexSource.indexOf("if (this.disposed || this.disposing) return;", catchStart + 200));
assert.ok(catchBlock.length > 0, "init: catch 分支有边界");
assert.doesNotMatch(catchBlock, /normalizeStore\(/, "init: 读取失败绝不允许回落空 store 覆盖磁盘");

/* ---------- 2. 行为单测（原生类型擦除直接跑 .ts） ---------- */
(async () => {
    const guard = await import(pathToFileURL(path.join(root, "src", "storage", "init-guard.ts")).href);
    assert.equal(guard.INIT_READ_TIMEOUT_MS, 8000, "读取超时必须是 8s");
    assert.ok(guard.INIT_WATCHDOG_MS >= 8000 && guard.INIT_WATCHDOG_MS <= 12000, "看门狗必须在 8–12s 区间");

    /* 正常读取原样透传 */
    assert.equal(await guard.withInitReadTimeout(Promise.resolve("ok"), "unit", 100), "ok");
    /* 永不 resolve 的读取：超时 reject 且带 stage */
    const started = Date.now();
    await assert.rejects(
        guard.withInitReadTimeout(new Promise(() => {}), "load-preferences", 40),
        /init-timeout:load-preferences/,
    );
    const elapsed = Date.now() - started;
    assert.ok(elapsed >= 30 && elapsed < 1000, `超时应约在 40ms 触发，实际 ${elapsed}ms`);

    /* 看门狗：到点只触发一次，clear 后不再触发 */
    let fired = 0;
    const watchdog = guard.createInitWatchdog(() => { fired += 1; }, 30);
    watchdog.arm();
    assert.equal(watchdog.armed(), true);
    await new Promise((resolve) => setTimeout(resolve, 70));
    assert.equal(fired, 1, "看门狗只触发一次");
    assert.equal(watchdog.armed(), false, "触发后自动解除");

    const cleared = guard.createInitWatchdog(() => { fired += 10; }, 30);
    cleared.arm();
    cleared.clear();
    await new Promise((resolve) => setTimeout(resolve, 60));
    assert.equal(fired, 1, "clear 后不得再触发");

    /* stage trace：有界、current 正确、snapshot 为副本 */
    const trace = guard.createInitStageTrace(3);
    trace.record("a");
    trace.record("b", {ok: true});
    trace.record("c");
    trace.record("d", {error: "x"});
    assert.deepEqual(trace.snapshot().map((entry) => entry.stage), ["b", "c", "d"], "trace 只保留最近 3 条");
    assert.equal(trace.current(), "d");
    const snapshot = trace.snapshot();
    snapshot[0].stage = "mutated";
    assert.equal(trace.snapshot()[0].stage, "b", "snapshot 必须是副本");
    trace.reset();
    assert.deepEqual(trace.snapshot(), [], "reset 清空 trace");

    /* 首启 persist：20s 锁 / 21s 尝试 / AbortError 自动重试 1 次 */
    assert.equal(guard.INIT_PERSIST_LOCK_TIMEOUT_MS, 20000, "迁移落盘锁超时必须放宽到 20s");
    assert.equal(guard.INIT_PERSIST_ATTEMPT_TIMEOUT_MS, 21000, "单次 persist 上限必须略大于锁超时");
    assert.equal(guard.isInitPersistRetryable({name: "AbortError"}), true, "AbortError 必须可重试");
    assert.equal(guard.isInitPersistRetryable(new Error("AbortError occurred")), false, "普通 Error 即使文案含 AbortError 也不按名称重试");
    assert.equal(guard.isInitPersistRetryable(new Error("init-timeout:persist")), true, "persist 外层超时必须可重试");
    assert.equal(guard.isInitPersistRetryable(new Error("DISK_FULL")), false, "磁盘错误不得重试");

    /* 慢于旧 4s 限制、但在 20s 内的落盘必须成功（用 150ms/300ms 等比例模拟） */
    let slowAttempts = 0;
    const slowResult = await guard.withInitPersistRetry(async () => {
        slowAttempts += 1;
        await new Promise((resolve) => setTimeout(resolve, 150));
        return "persisted";
    }, 300);
    assert.equal(slowResult, "persisted", "慢落盘在放宽后的上限内必须成功");
    assert.equal(slowAttempts, 1, "慢但成功的落盘不应重试");

    /* AbortError 一次后成功：自动重试 1 次 */
    let abortAttempts = 0;
    const retried = await guard.withInitPersistRetry(async () => {
        abortAttempts += 1;
        if (abortAttempts === 1) {
            const error = new Error("signal is aborted without reason");
            error.name = "AbortError";
            throw error;
        }
        return "ok-after-retry";
    }, 200);
    assert.equal(retried, "ok-after-retry", "AbortError 后自动重试必须成功");
    assert.equal(abortAttempts, 2, "AbortError 只重试 1 次");

    /* 持续 abort：2 次后失败；非可重试错误只尝试 1 次 */
    let alwaysAbort = 0;
    await assert.rejects(guard.withInitPersistRetry(async () => {
        alwaysAbort += 1;
        const error = new Error("signal is aborted without reason");
        error.name = "AbortError";
        throw error;
    }, 40), /signal is aborted/, "持续 abort 必须最终抛出");
    assert.equal(alwaysAbort, 2, "持续 abort 最多尝试 2 次");

    let diskAttempts = 0;
    await assert.rejects(guard.withInitPersistRetry(async () => {
        diskAttempts += 1;
        throw new Error("DISK_FULL");
    }, 100), /DISK_FULL/, "磁盘错误必须透传");
    assert.equal(diskAttempts, 1, "非可重试错误不得重试");

    console.log("topic67-init-guard: static wiring + timeout/watchdog/trace/persist-retry behavior passed");
})().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
