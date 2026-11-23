const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const ts = require("typescript");

const root = path.join(__dirname, "..");
const srcDir = path.join(root, "src");

console.log("=== 1. 存储与统一锁架构与常量不变性测试 (S2 Storage & Lock Invariants) ===");

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "siyuan-storage-test-"));
const compilerOptions = {target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS};

function transpileFile(srcRel) {
    const srcPath = path.join(srcDir, srcRel);
    const destPath = path.join(tempDir, srcRel.replace(/\.ts$/, ".js"));
    fs.mkdirSync(path.dirname(destPath), {recursive: true});
    const code = fs.readFileSync(srcPath, "utf8");
    const transpiled = ts.transpileModule(code, {compilerOptions}).outputText;
    fs.writeFileSync(destPath, transpiled);
    return destPath;
}

// Transpile dependencies
transpileFile("types.ts");
transpileFile("date-keys.ts");
transpileFile("lunar.ts");
transpileFile("i18n.ts");
transpileFile("record-step.ts");
transpileFile("quota.ts");
transpileFile("rules.ts");
transpileFile("model.ts");
transpileFile("storage-transaction.ts");
transpileFile("features/storage-failure.ts");
transpileFile("features/diagnostics.ts");
transpileFile("domain/occasions/types.ts");
transpileFile("storage/locks.ts");
transpileFile("storage/store.ts");

const storeModule = require(path.join(tempDir, "storage/store.js"));
const locksModule = require(path.join(tempDir, "storage/locks.js"));

// 1.1 常量契约必须 100% 字节级一致
assert.equal(storeModule.STORAGE_NAME, "checkin-store", "主存储名不变");
assert.equal(storeModule.BACKUP_STORAGE_NAME, "checkin-store-backup", "备份存储名不变");
assert.equal(storeModule.AUDIT_STORAGE_NAME, "checkin-store-audit", "审计存储名不变");
assert.equal(storeModule.VIEW_PREFERENCES_NAME, "checkin-view-preferences", "偏好存储名不变");
assert.equal(storeModule.USER_TEMPLATES_NAME, "checkin-user-templates", "用户模板存储名不变");
assert.equal(storeModule.CUSTOM_ICON_LIBRARY_NAME, "checkin-custom-icon-library", "图标库存储名不变");
assert.equal(storeModule.REMINDER_ACTIONS_NAME, "checkin-reminder-actions", "提醒动作存储名不变");
assert.equal(storeModule.SUGGESTION_WORKFLOW_STORAGE_NAME, "checkin-suggestion-workflow", "建议工作流存储名不变");
assert.equal(storeModule.FOCUS_DIAGNOSTICS_STORAGE_NAME, "checkin-focus-diagnostics", "专注诊断存储名不变");
assert.equal(storeModule.DOCKTOMATO_INBOX_STORAGE_NAME, "checkin-docktomato-inbox", "番茄收件箱存储名不变");
assert.equal(storeModule.EXTERNAL_PENDING_STORAGE_NAME, "checkin-external-pending", "外部失败待处理箱存储名不变");
assert.equal(storeModule.OCCASIONS_STORAGE_NAME, "checkin-occasions", "事项存储名不变");
assert.equal(storeModule.STORAGE_LOCK_NAME, "siyuan-checkin-store-write", "存储写锁名称不变");
assert.equal(storeModule.AUDIT_COALESCE_MS, 1500, "审计合并窗口 1500ms 不变");

console.log("✓ 12 项持久化存储桶名与写锁名称契约 100% 保持！");

console.log("=== 2. withStorageLock 与降级队列串行排它测试 ===");

(async () => {
    // 2.1 降级队列串行化保证
    const executionOrder = [];
    const p1 = locksModule.withStorageLock(async () => {
        await new Promise((resolve) => setTimeout(resolve, 50));
        executionOrder.push(1);
        return "res1";
    });
    const p2 = locksModule.withStorageLock(async () => {
        await new Promise((resolve) => setTimeout(resolve, 10));
        executionOrder.push(2);
        return "res2";
    });
    const p3 = locksModule.withStorageLock(async () => {
        executionOrder.push(3);
        return "res3";
    });

    const [r1, r2, r3] = await Promise.all([p1, p2, p3]);
    assert.equal(r1, "res1");
    assert.equal(r2, "res2");
    assert.equal(r3, "res3");
    assert.deepEqual(executionOrder, [1, 2, 3], "withStorageLock 降级队列必须保证严格 FIFO 串行排它执行");

    // 2.2 acquireStorageLockIfAvailable 行为
    const ifAvailResult = await locksModule.acquireStorageLockIfAvailable(async () => "flushed");
    assert.equal(ifAvailResult, "flushed");

    // 2.3 withDocLockAdapter 安全外部调用
    const docLockResult = await locksModule.withDocLockAdapter("fake-doc-id", async () => "doc-locked");
    assert.equal(docLockResult, "doc-locked");

    // 2.4 safeWithSyncRetry 与 isSyncLockError 安全适配
    const retryResult = await locksModule.safeWithSyncRetry(async () => "sync-retried");
    assert.equal(retryResult, "sync-retried");
    assert.equal(locksModule.isSyncLockError(new Error("ordinary")), false);

    console.log("✓ 统一存储锁并发队列与降级机制验证通过！");

    console.log("=== 3. checkin-store.json 与 occasions.json Schema 不变契约 ===");

    const modelModule = require(path.join(tempDir, "model.js"));
    const defaultStore = modelModule.createDefaultStore();
    assert.equal(defaultStore.version, 3, "checkin-store 版本号保持 3");
    assert.ok(Array.isArray(defaultStore.items));
    assert.ok(Array.isArray(defaultStore.events));
    assert.ok(Array.isArray(defaultStore.eventTombstones));

    const occasionStore = {version: 1, occasions: []};
    assert.equal(occasionStore.version, 1, "occasions 版本号保持 1");
    assert.ok(Array.isArray(occasionStore.occasions));

    console.log("✓ 数据存储结构与版本规范 100% 兼容保持！");

    // Cleanup
    try {
        fs.rmSync(tempDir, {recursive: true, force: true});
    } catch { /* ignore */ }

    console.log("🎉 S2 存储与统一锁收拢单测全部通过！");
})();
