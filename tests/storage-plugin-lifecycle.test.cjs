const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

console.log("=== 1. CheckinPlugin 生产路径存储与锁委托集成回归测试 (S2 Integration) ===");

const indexSource = fs.readFileSync(path.join(__dirname, "../src/index.ts"), "utf8");

// 1.1 静态断言：index.ts 删除了重复锁与桶常量定义，改为从 storage/store 导入
assert.match(indexSource, /import\s*\{[\s\S]*?STORAGE_NAME[\s\S]*?STORAGE_LOCK_NAME[\s\S]*?runWithStorageLock[\s\S]*?\}\s*from\s*["']\.\/storage\/store["']/, "index.ts 必须从 storage/store 导入统一存储与锁常数");
assert.doesNotMatch(indexSource, /\nconst STORAGE_NAME = "checkin-store";/, "index.ts 不得保留重复的 STORAGE_NAME 常量定义");
assert.doesNotMatch(indexSource, /\nconst STORAGE_LOCK_NAME = "siyuan-checkin-store-write";/, "index.ts 不得保留重复的 STORAGE_LOCK_NAME 常量定义");
assert.doesNotMatch(indexSource, /\nlet fallbackStorageQueue: Promise<void>/, "index.ts 不得保留重复的 fallbackStorageQueue");

// 1.2 生产类方法委托断言
assert.match(indexSource, /private withStorageLock<T>\(operation: \(\) => Promise<T>\): Promise<T> \{[\s\S]*?return runWithStorageLock\(operation\);/, "withStorageLock 必须直接委托至 storage/store 统一锁模块");
assert.match(indexSource, /registerLockAdapters\(\{[\s\S]*?docLock:\s*withDocLock[\s\S]*?syncRetry:\s*lvWithSyncRetry[\s\S]*?isSyncLockError:\s*isLvSyncLockError[\s\S]*?\}\)/, "onload 必须向 storage/locks 登记 lv-kit 外部适配器");
assert.match(indexSource, /acquireStorageLockIfAvailable[\s\S]*?await write\(\);[\s\S]*?return "teardown-flushed"/, "teardownFinalFlush 必须使用 acquireStorageLockIfAvailable");

console.log("✓ index.ts 生产路径锁与持久化全面接入 storage/store 且零代码重复！");

// 1.3 锁适配与争用行为动态测试
const locksModule = require("../src/storage/locks.ts");

let docLockCalled = false;
let syncRetryCalled = false;
locksModule.registerLockAdapters({
    docLock: async (docId, op) => {
        docLockCalled = true;
        return op();
    },
    syncRetry: async (op) => {
        syncRetryCalled = true;
        return op();
    },
    isSyncLockError: (err) => err && err.message === "sync-locked",
});

(async () => {
    await locksModule.withDocLockAdapter("doc_1", async () => "ok");
    assert.equal(docLockCalled, true, "withDocLockAdapter 必须成功调用已注册适配器");

    await locksModule.safeWithSyncRetry(async () => "ok");
    assert.equal(syncRetryCalled, true, "safeWithSyncRetry 必须成功调用已注册适配器");

    assert.equal(locksModule.isSyncLockError({message: "sync-locked"}), true);
    assert.equal(locksModule.isSyncLockError({message: "other"}), false);

    console.log("✓ storage/locks 适配器桥接与异常判定动态回归全部通过！");
    console.log("🎉 S2 生产路径存储与锁委托集成回归测试全绿！");
})();
