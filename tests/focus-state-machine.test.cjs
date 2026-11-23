const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const ts = require("typescript");

const root = path.join(__dirname, "..");
const srcDir = path.join(root, "src");

console.log("=== 1. 番茄钟专注状态机生命周期与 Topic#7 防闪退单测 (S3 Focus Durability) ===");

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "siyuan-focus-state-"));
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

transpileFile("features/focus/types.ts");
transpileFile("features/focus/state-machine.ts");
transpileFile("features/focus/index.ts");

const {FocusSessionStateMachine} = require(path.join(tempDir, "features/focus/index.js"));

// 1.1 初始态与启动
const sm = new FocusSessionStateMachine();
assert.equal(sm.isActive(), false);
assert.equal(sm.isRunning(), false);

const mockOwner = {
    provider: {name: "facade-1"},
    sessionId: "sess-100",
    itemId: "habit-math",
};

sm.startSession(mockOwner, {mode: "countdown", targetMinutes: 25});
assert.equal(sm.isActive(), true);
assert.equal(sm.isRunning(), true);
assert.equal(sm.getOwner().sessionId, "sess-100");
assert.equal(sm.getOwner().itemId, "habit-math");
assert.equal(sm.getState().targetDurationMinutes, 25);

// 1.2 暂停与继续
sm.pause();
assert.equal(sm.isActive(), true);
assert.equal(sm.isRunning(), false);
assert.equal(sm.getState().paused, true);

sm.resume();
assert.equal(sm.isRunning(), true);
assert.equal(sm.getState().paused, false);

console.log("✓ 基础会话启动、暂停、继续状态流转验证通过");

console.log("=== 2. Topic#7 防闪退：抖动保护与跨 Facade 无感热重连测试 ===");

// 2.1 可用性抖动时 unbind({ preserveOwnedFocus: true }) 严禁自杀清空
assert.equal(sm.canRetainSession(true, "sess-100"), true);
sm.unbind({preserveOwnedFocus: true});
assert.equal(sm.isActive(), true, "声明 preserveOwnedFocus 时不得自杀清空会话");
assert.equal(sm.getOwner()?.sessionId, "sess-100");

// 2.2 跨 Facade 热重连
const newFacade = {name: "facade-2-reloaded"};
sm.rebind(newFacade, "sess-100");
assert.equal(sm.isActive(), true);
assert.equal(sm.getOwner()?.provider, newFacade);
assert.equal(sm.getOwner()?.sessionId, "sess-100");

// 2.3 外部显式解绑
sm.unbind({preserveOwnedFocus: false});
assert.equal(sm.isActive(), false, "显式解绑正常清理");
assert.equal(sm.getOwner(), undefined);

console.log("✓ Topic#7 抖动不自杀与无感热重连测试 100% 通过");

console.log("=== 3. 记账幂等性守卫测试 (1 次且仅 1 次记账) ===");

assert.equal(sm.hasCompleted("sess-100"), false);
const firstRecord = sm.recordCompletionOnce("sess-100");
assert.equal(firstRecord, true, "首次完成必须成功记录");
assert.equal(sm.hasCompleted("sess-100"), true);

const duplicateRecord = sm.recordCompletionOnce("sess-100");
assert.equal(duplicateRecord, false, "重复会话完成必须被幂等拦截，防止多次入账");

console.log("✓ 会话单次入账幂等守卫测试通过");

console.log("=== 4. 多 Root 表面自愈解析器测试 ===");

const disconnectedSurface = {id: "dialog-closed", isConnected: false};
const connectedSurfaceTab = {id: "tab-main", isConnected: true};
const connectedSurfaceDock = {id: "dock-side", isConnected: true};

// 4.1 当前 root 断链时自动转移到首个已连接表面
const healed = FocusSessionStateMachine.resolveConnectedSurface(
    disconnectedSurface,
    [connectedSurfaceTab, connectedSurfaceDock]
);
assert.equal(healed, connectedSurfaceTab, "断链表面必须平滑转移至主 Tab 表面");

// 4.2 当前 root 正常连接时保持原样
const stable = FocusSessionStateMachine.resolveConnectedSurface(
    connectedSurfaceDock,
    [connectedSurfaceTab]
);
assert.equal(stable, connectedSurfaceDock, "已连接表面保持原位不无谓抖动");

console.log("✓ 多 Root 表面断链自愈与转移机制验证通过");

// Cleanup
try {
    fs.rmSync(tempDir, {recursive: true, force: true});
} catch { /* ignore */ }

console.log("🎉 S3 番茄钟生命周期闭环单测全部通过！");
