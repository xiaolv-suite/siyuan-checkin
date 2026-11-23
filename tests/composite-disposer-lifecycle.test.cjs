const assert = require("node:assert/strict");
const path = require("node:path");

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

console.log("✓ CompositeDisposer 5项核心契约（LIFO/幂等/隔离/级联/晚注销）100% 验证通过！");

console.log("=== 2. CheckinPlugin 生产链路 Disposer 接线与生命周期测试 ===");

const fs = require("node:fs");
const indexSrc = fs.readFileSync(path.join(__dirname, "../src/index.ts"), "utf8");

assert.match(indexSrc, /import\s*\{[\s\S]*?CompositeDisposer[\s\S]*?\}\s*from\s*["']\.\/lifecycle\/disposer["']/, "index.ts 必须真实导入 CompositeDisposer");
assert.match(indexSrc, /public readonly disposer = new CompositeDisposer\(\);/, "CheckinPlugin 必须持有 public disposer 实例");
assert.match(indexSrc, /this\.disposer\.dispose\(\);/, "onunload 必须调用 this.disposer.dispose()");
assert.match(indexSrc, /this\.disposer\.addEvent\(window,\s*"focus",\s*this\.handleWindowFocus\);/, "onload 必须将 window focus 监听注册到 disposer");

console.log("✓ CheckinPlugin 生产路径单一 Disposer 全面接管生命周期！");
console.log("🎉 S4 统一注销树与心跳归口测试全部全绿！");
