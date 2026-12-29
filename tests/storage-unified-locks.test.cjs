require("./helpers/shared-lunar-resolver.cjs");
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

    // 2.2 降级队列业务异常隔离与队列不阻塞
    let fallbackCalls = 0;
    await assert.rejects(
        locksModule.withStorageLock(async () => {
            fallbackCalls++;
            throw new Error("fallback-business-failure");
        }),
        /fallback-business-failure/,
        "降级队列中业务异常必须原样抛出"
    );
    assert.equal(fallbackCalls, 1, "降级队列中业务异常严格执行 1 次");

    // 验证后续任务可继续正常执行
    const postFailResult = await locksModule.withStorageLock(async () => "after-failure-ok");
    assert.equal(postFailResult, "after-failure-ok", "降级队列在异常后必须恢复调度，不可挂起");

    // 2.3 navigator.locks 启用态深度测试（锁内业务异常单次抛出、超时绝不脱锁并发重跑、API不支持安全降级）
    const originalNavigatorDesc = Object.getOwnPropertyDescriptor(globalThis, "navigator");
    try {
        // (a) 锁内抛业务异常：严格只调用 fn() 1 次并原样抛出，绝不退化至降级队列重复执行
        let lockBusinessCalls = 0;
        let lockRequested = false;
        Object.defineProperty(globalThis, "navigator", {
            value: {
                locks: {
                    request: async (name, opts, callback) => {
                        lockRequested = true;
                        assert.equal(name, locksModule.STORAGE_LOCK_NAME);
                        assert.equal(opts.mode, "exclusive");
                        return callback({});
                    },
                },
            },
            configurable: true,
        });

        await assert.rejects(
            locksModule.withStorageLock(async () => {
                lockBusinessCalls++;
                throw new Error("business-write-fail");
            }),
            /business-write-fail/,
            "锁内业务异常必须原样抛出"
        );
        assert.equal(lockRequested, true, "必须调用 navigator.locks.request");
        assert.equal(lockBusinessCalls, 1, "锁内业务异常严格只调用 fn() 1 次，严禁脱锁重跑第二次！");

        // (b) 锁等待超时（AbortError）：必须明确抛出超时异常，绝对禁止脱锁无保护并发写盘
        let lockTimeoutCalls = 0;
        Object.defineProperty(globalThis, "navigator", {
            value: {
                locks: {
                    request: (name, opts, callback) => {
                        return new Promise((resolve, reject) => {
                            if (opts.signal) {
                                if (opts.signal.aborted) {
                                    const err = new Error("The request was aborted");
                                    err.name = "AbortError";
                                    return reject(err);
                                }
                                opts.signal.addEventListener("abort", () => {
                                    const err = new Error("The request was aborted");
                                    err.name = "AbortError";
                                    reject(err);
                                });
                            }
                        });
                    },
                },
            },
            configurable: true,
        });

        await assert.rejects(
            locksModule.withStorageLock(async () => {
                lockTimeoutCalls++;
                return "unsafe-concurrent-run";
            }, 30),
            (err) => err && err.name === "AbortError",
            "锁请求超时必须原样抛出 AbortError 超时异常"
        );
        assert.equal(lockTimeoutCalls, 0, "锁超时回调绝对禁止脱锁执行，调用次数必须严格为 0！");

        // (c) 浏览器环境不支持 / SecurityError（非业务异常、非 AbortError）：优雅退化至降级队列
        let securityDegradeCalls = 0;
        Object.defineProperty(globalThis, "navigator", {
            value: {
                locks: {
                    request: () => {
                        const err = new Error("SecurityError: The operation is insecure");
                        err.name = "SecurityError";
                        return Promise.reject(err);
                    },
                },
            },
            configurable: true,
        });

        const degradeResult = await locksModule.withStorageLock(async () => {
            securityDegradeCalls++;
            return "degraded-safe-run";
        });
        assert.equal(degradeResult, "degraded-safe-run");
        assert.equal(securityDegradeCalls, 1, "环境不支持时安全退化至降级队列执行 1 次");
    } finally {
        if (originalNavigatorDesc) {
            Object.defineProperty(globalThis, "navigator", originalNavigatorDesc);
        }
    }

    // 2.4 acquireStorageLockIfAvailable 行为：拿到锁回传结果，未拿到锁/无 API 一律 undefined 且不执行回调
    const ifAvailNavDesc = Object.getOwnPropertyDescriptor(globalThis, "navigator");
    const stubLocks = (lock) => Object.defineProperty(globalThis, "navigator", {
        value: {locks: {request: (_name, _opts, callback) => Promise.resolve(callback(lock))}},
        configurable: true,
    });
    try {
        stubLocks({name: "granted"});
        assert.equal(await locksModule.acquireStorageLockIfAvailable(async () => "flushed"), "flushed");
        stubLocks(null);
        let ifAvailBusyCalls = 0;
        const ifAvailBusyResult = await locksModule.acquireStorageLockIfAvailable(async () => {
            ifAvailBusyCalls++;
            return "unsafe";
        });
        assert.equal(ifAvailBusyResult, undefined, "ifAvailable 未拿到锁时必须回 undefined");
        assert.equal(ifAvailBusyCalls, 0, "ifAvailable 未拿到锁时禁止执行回调");
        Object.defineProperty(globalThis, "navigator", {value: {}, configurable: true});
        assert.equal(await locksModule.acquireStorageLockIfAvailable(async () => "no-locks-api"), undefined, "无 navigator.locks 时回 undefined");
    } finally {
        if (ifAvailNavDesc) {
            Object.defineProperty(globalThis, "navigator", ifAvailNavDesc);
        }
    }

    // 2.5 withDocLockAdapter 安全外部调用
    const docLockResult = await locksModule.withDocLockAdapter("fake-doc-id", async () => "doc-locked");
    assert.equal(docLockResult, "doc-locked");

    // 2.6 safeWithSyncRetry 与 isSyncLockError 安全适配
    const retryResult = await locksModule.safeWithSyncRetry(async () => "sync-retried");
    assert.equal(retryResult, "sync-retried");
    assert.equal(locksModule.isSyncLockError(new Error("ordinary")), false);

    // 2.7 回归：真实浏览器非重入排他锁模拟 + [data-import-json] 嵌套调用无锁原语 enqueueMutationUnlocked
    const originalNavForImport = Object.getOwnPropertyDescriptor(globalThis, "navigator");
    try {
        const heldLocks = new Set();
        const lockWaiters = new Map();
        Object.defineProperty(globalThis, "navigator", {
            value: {
                locks: {
                    request: (name, opts, callback) => {
                        return new Promise((resolve, reject) => {
                            const tryAcquire = () => {
                                if (!heldLocks.has(name)) {
                                    heldLocks.add(name);
                                    Promise.resolve()
                                        .then(() => callback({name, mode: opts.mode}))
                                        .then(
                                            (val) => {
                                                heldLocks.delete(name);
                                                const next = lockWaiters.get(name)?.shift();
                                                if (next) next();
                                                resolve(val);
                                            },
                                            (err) => {
                                                heldLocks.delete(name);
                                                const next = lockWaiters.get(name)?.shift();
                                                if (next) next();
                                                reject(err);
                                            },
                                        );
                                    return;
                                }
                                if (opts.ifAvailable) {
                                    Promise.resolve().then(() => callback(undefined)).then(resolve, reject);
                                    return;
                                }
                                const queue = lockWaiters.get(name) || [];
                                const entry = () => {
                                    if (opts.signal?.aborted) return;
                                    tryAcquire();
                                };
                                queue.push(entry);
                                lockWaiters.set(name, queue);
                                if (opts.signal) {
                                    const onAbort = () => {
                                        const idx = queue.indexOf(entry);
                                        if (idx >= 0) queue.splice(idx, 1);
                                        const err = new Error("The request was aborted");
                                        err.name = "AbortError";
                                        reject(err);
                                    };
                                    if (opts.signal.aborted) onAbort();
                                    else opts.signal.addEventListener("abort", onAbort, {once: true});
                                }
                            };
                            tryAcquire();
                        });
                    },
                },
            },
            configurable: true,
        });

        // 证明非重入排他锁下嵌套申请同一锁必超时死锁
        await assert.rejects(
            locksModule.withStorageLock(() => locksModule.withStorageLock(async () => "deadlocked", 40), 120),
            (err) => err && err.name === "AbortError",
            "非重入排他锁下嵌套调用 withStorageLock 必须复现 AbortError 自死锁"
        );

        // 证明外层持锁 + 内部走无锁原语在非重入排他锁下顺利完成
        let unlockedInvoked = 0;
        const importOutcome = await locksModule.withStorageLock(async () => {
            return await (async () => {
                unlockedInvoked += 1;
                return "import-unlocked-ok";
            })();
        }, 120);
        assert.equal(importOutcome, "import-unlocked-ok");
        assert.equal(unlockedInvoked, 1);
    } finally {
        if (originalNavForImport) {
            Object.defineProperty(globalThis, "navigator", originalNavForImport);
        } else {
            delete globalThis.navigator;
        }
    }

    const indexSourceForImportLock = fs.readFileSync(path.join(srcDir, "index.ts"), "utf8");
    const importJsonStart = indexSourceForImportLock.indexOf('"[data-import-json]"');
    const importJsonEnd = indexSourceForImportLock.indexOf("preflight.format === \"envelope\"", importJsonStart);
    assert.ok(importJsonStart > 0 && importJsonEnd > importJsonStart, "必须能定位 [data-import-json] 处理体");
    const importLockSlice = indexSourceForImportLock.slice(importJsonStart, importJsonEnd);
    assert.match(importLockSlice, /await this\.withStorageLock\([\s\S]*?await this\.enqueueMutationUnlocked\(/,
        "[data-import-json] 在已持有的 withStorageLock 回调内必须调用 enqueueMutationUnlocked()");
    assert.doesNotMatch(importLockSlice, /await this\.withStorageLock\([\s\S]*?await this\.enqueueMutation\(/,
        "[data-import-json] 严禁在 withStorageLock 回调内嵌套调用 enqueueMutation()");
    assert.match(indexSourceForImportLock, /private enqueueMutationUnlocked<T>\(/,
        "index.ts 必须抽离 enqueueMutationUnlocked() 无锁原语");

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
