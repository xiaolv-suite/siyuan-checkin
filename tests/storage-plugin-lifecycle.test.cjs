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
assert.match(indexSource, /private withStorageLock<T>\(operation: \(\) => Promise<T>, timeoutMs\?: number\): Promise<T> \{[\s\S]*?return runWithStorageLock\(operation, timeoutMs\);/, "withStorageLock 必须直接委托至 storage/store 统一锁模块（支持首启迁移 20s 超时）");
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

    // 1.4 测试 ifAvailable 锁争用防护：当锁已被占用时必须返回 undefined，绝对禁止越锁执行！
    const originalDescriptor = Object.getOwnPropertyDescriptor(globalThis, "navigator");
    try {
        let opExecutedWhenLocked = false;
        Object.defineProperty(globalThis, "navigator", {
            value: {
                locks: {
                    request: async (name, opts, callback) => {
                        if (opts.ifAvailable) {
                            // 模拟已被其他窗口占用的锁，WebLocks 标准回调传 null
                            return callback(null);
                        }
                        return callback({});
                    },
                },
            },
            configurable: true,
        });
        const lockedResult = await locksModule.acquireStorageLockIfAvailable(async () => {
            opExecutedWhenLocked = true;
            return "written";
        });
        assert.equal(lockedResult, undefined, "当锁已被占用时 acquireStorageLockIfAvailable 必须返回 undefined");
        assert.equal(opExecutedWhenLocked, false, "当未拿到锁时绝对禁止越锁执行写入回调！");

        let opExecutedWhenAvailable = false;
        Object.defineProperty(globalThis, "navigator", {
            value: {
                locks: {
                    request: async (name, opts, callback) => {
                        return callback({name}); // 锁空闲，成功拿到 lock
                    },
                },
            },
            configurable: true,
        });
        const availResult = await locksModule.acquireStorageLockIfAvailable(async () => {
            opExecutedWhenAvailable = true;
            return "flushed-ok";
        });
        assert.equal(availResult, "flushed-ok");
        assert.equal(opExecutedWhenAvailable, true);
    } finally {
        if (originalDescriptor) {
            Object.defineProperty(globalThis, "navigator", originalDescriptor);
        }
    }

    console.log("✓ ifAvailable 锁争用防护与防越锁写断言全部通过！");
    console.log("✓ storage/locks 适配器桥接与异常判定动态回归全部通过！");
    console.log("🎉 S2 生产路径存储与锁委托集成回归测试全绿！");
})();
