const assert = require("node:assert/strict");
const path = require("node:path");
const fs = require("node:fs");
const Module = require("module");

console.log("=== 1. CompositeDisposer 组合注销器纯函数与拓扑测试 (S4 Lifecycle) ===");

const {CompositeDisposer} = require("../src/lifecycle/disposer.ts");

// 1.1 LIFO 逆序释放断言
const executionLog = [];
const disposer = new CompositeDisposer();

disposer.add(() => executionLog.push(1));
disposer.add(() => executionLog.push(2));
disposer.add(() => executionLog.push(3));

assert.equal(disposer.size, 3);
disposer.dispose();
assert.equal(disposer.isDisposed, true);
assert.deepEqual(executionLog, [3, 2, 1], "必须严格按照 LIFO 逆序释放");

// 1.2 幂等性断言（多次 dispose 只执行一次）
disposer.dispose();
disposer.dispose();
assert.deepEqual(executionLog, [3, 2, 1], "多次调用 dispose 必须幂等，零二次执行");

// 1.3 异常隔离断言
const isolatedLog = [];
const errDisposer = new CompositeDisposer();
errDisposer.add(() => isolatedLog.push("a"));
errDisposer.add(() => { throw new Error("simulated dispose error"); });
errDisposer.add(() => isolatedLog.push("b"));

errDisposer.dispose();
assert.deepEqual(isolatedLog, ["b", "a"], "单项抛错绝对不得打断链路上其他注销项");

// 1.4 树形级联断言 (Child Disposer)
const childLog = [];
const parent = new CompositeDisposer();
const child1 = parent.createChild();
const child2 = parent.createChild();

parent.add(() => childLog.push("parent"));
child1.add(() => childLog.push("child1"));
child2.add(() => childLog.push("child2"));

parent.dispose();
assert.ok(childLog.includes("child1"));
assert.ok(childLog.includes("child2"));
assert.ok(childLog.includes("parent"));
assert.equal(child1.isDisposed, true);
assert.equal(child2.isDisposed, true);

// 1.5 释放后注册立即执行
let lateCalled = false;
parent.add(() => { lateCalled = true; });
assert.equal(lateCalled, true, "已释放的 Disposer 注册新项目必须立即执行清理");

// 1.6 子注销器主动释放自动从父级摘除引用（内存零泄漏）
const parentMemTest = new CompositeDisposer();
assert.equal(parentMemTest.size, 0);
const children = [];
for (let i = 0; i < 10; i++) {
    children.push(parentMemTest.createChild());
}
assert.equal(parentMemTest.size, 10, "打开 10 个子作用域后 parent.size 应为 10");
for (const child of children) {
    child.dispose();
}
assert.equal(parentMemTest.size, 0, "10 个子作用域释放后必须自动从 parent 摘除引用，parent.size 回归 0");

console.log("✓ CompositeDisposer 6项核心契约（LIFO/幂等/隔离/级联/晚注销/子解耦防泄漏）100% 验证通过！");

console.log("=== 2. CheckinPlugin 生产链路真实实例化与生命周期测试 ===");

const root = path.join(__dirname, "..");
let focusAddCount = 0;
let focusRemoveCount = 0;

global.window = {
    addEventListener: (type) => {
        if (type === "focus") focusAddCount++;
    },
    removeEventListener: (type) => {
        if (type === "focus") focusRemoveCount++;
    },
    setTimeout: (fn) => setTimeout(fn, 1000),
    clearTimeout: (id) => clearTimeout(id),
    setInterval: (fn) => setInterval(fn, 1000),
    clearInterval: (id) => clearInterval(id),
    cancelAnimationFrame: () => {},
};

global.document = {
    addEventListener() {},
    removeEventListener() {},
    getElementById() { return null; },
    querySelector() { return null; },
    querySelectorAll() { return []; },
    body: { classList: { contains: () => false }, querySelector: () => null },
    documentElement: { classList: { contains: () => false }, dataset: {}, style: { setProperty() {}, removeProperty() {} } },
};

const originalRequire = Module.prototype.require;
Module.prototype.require = function (id) {
    if (id === "siyuan") {
        return {
            Plugin: class MockPluginBase {
                constructor() {
                    this.data = {};
                    this.eventBus = { on() {}, off() {} };
                }
                addTopBar() { return { addEventListener() {} }; }
                addDock() {}
                addTab() {}
                addCommand() {}
                addIcons() {}
                loadData(k) { return Promise.resolve(this.data[k]); }
                saveData(k, v) { this.data[k] = v; return Promise.resolve(); }
            },
            Dialog: class MockDialog { constructor() { this.element = {}; } destroy() {} },
            getFrontend: () => "desktop",
            fetchSyncPost: async () => ({code: 0}),
            openTab: async () => {},
            openMobileFileById: async () => {},
        };
    }
    return originalRequire.apply(this, arguments);
};

const PluginModule = require(path.join(root, "dist", "index.js"));
const CheckinPlugin = PluginModule.default || PluginModule;

(async () => {
    const plugin = new CheckinPlugin();

    // 2.1 验证真实 CheckinPlugin 打开/释放 10 个根表面时子 Disposer 不泄漏
    assert.equal(plugin.disposer.size, 0, "初始 Disposer size 应为 0");
    const roots = [];
    for (let i = 0; i < 10; i++) {
        const mockEl = { isConnected: true, nodeType: 1, dataset: {} };
        plugin.ensureRootContext(mockEl);
        roots.push(mockEl);
    }
    assert.equal(plugin.surfaceRegistry.size, 10, "10 个根表面已在 surfaceRegistry 登记");
    assert.equal(plugin.disposer.size, 10, "10 个子 Disposer 挂载在 plugin.disposer 上");

    for (const r of roots) {
        plugin.releaseRootContext(r);
    }
    assert.equal(plugin.surfaceRegistry.size, 0, "所有根表面释放后 surfaceRegistry 回归 0");
    assert.equal(plugin.disposer.size, 0, "所有根表面释放后 plugin.disposer.size 严格回归 0，无任何子作用域泄漏");

    // 2.2 真实 CheckinPlugin onload 与 onunload 生命周期
    focusAddCount = 0;
    focusRemoveCount = 0;
    await plugin.onload();

    assert.equal(focusAddCount, 1, "onload 必须且仅能将 window focus 注册恰好 1 次（杜绝双轨重复注册）");
    assert.ok(plugin.disposer.size > 0, "onload 后全局 Disposer 必须已纳管各类清理器");

    await plugin.onunload();
    assert.equal(focusRemoveCount, 1, "onunload 必须且仅能通过 Disposer 将 window focus 移除恰好 1 次（杜绝双轨手动移除）");
    assert.equal(plugin.disposer.isDisposed, true, "onunload 后全局 Disposer 必须已处于 disposed 状态");

    // 2.3 验证 onunload 幂等性（再次执行零二次清理）
    await plugin.onunload();
    assert.equal(focusRemoveCount, 1, "再次 onunload 必须 100% 幂等，不得二次重复调用清理");

    console.log("✓ CheckinPlugin 生产路径单一 Disposer 全面接管生命周期且 10 根开合零泄漏！");
    console.log("🎉 S4 统一注销树与心跳归口测试全部全绿！");
})();
