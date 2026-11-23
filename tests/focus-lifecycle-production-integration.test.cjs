const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

console.log("=== 1. Focus 专注状态机生产路径接线静态与集成回归测试 (S3 Integration) ===");

const indexSrc = fs.readFileSync(path.join(__dirname, "../src/index.ts"), "utf8");
const dockTomatoSrc = fs.readFileSync(path.join(__dirname, "../src/dock-tomato.ts"), "utf8");
const focusTimerSrc = fs.readFileSync(path.join(__dirname, "../src/render/focus-timer.ts"), "utf8");

// 1.1 静态接线断言
assert.match(indexSrc, /import\s*\{[\s\S]*?FocusSessionStateMachine[\s\S]*?\}\s*from\s*["']\.\/features\/focus["']/, "index.ts 必须真实导入 FocusSessionStateMachine");
assert.match(indexSrc, /public readonly focusStateMachine = new FocusSessionStateMachine\(\);/, "index.ts 必须实例化并持有 focusStateMachine");
assert.match(indexSrc, /FocusSessionStateMachine\.resolveConnectedSurface\(/, "index.ts 必须在 render 调度中使用 resolveConnectedSurface 进行表面自愈");

assert.match(dockTomatoSrc, /import\s*\{[\s\S]*?FocusSessionStateMachine[\s\S]*?\}\s*from\s*["']\.\/features\/focus["']/, "dock-tomato.ts 必须真实导入 FocusSessionStateMachine");
assert.match(dockTomatoSrc, /const focusStateMachine = new FocusSessionStateMachine\(\);/, "installDockTomatoBridge 必须实例化 focusStateMachine");
assert.match(dockTomatoSrc, /focusStateMachine\.recordCompletionOnce\(identity\)/, "dock-tomato.ts 必须在完成记账前经过状态机幂等守卫");

assert.match(focusTimerSrc, /import\s*\{[\s\S]*?FocusSessionStateMachine[\s\S]*?\}\s*from\s*["']\.\.\/features\/focus["']/, "focus-timer.ts 必须真实导入 FocusSessionStateMachine");
assert.match(focusTimerSrc, /FocusSessionStateMachine\.resolveConnectedSurface\(host\.focusTimerRoot/, "focus-timer.ts 必须在 focusRootsFor 中调用 resolveConnectedSurface");

console.log("✓ index.ts / dock-tomato.ts / focus-timer.ts 全部真实接入 FocusSessionStateMachine！");

// 1.2 动态真实桥接与状态机闭环测试
const ts = require("typescript");

class FakeWindow {
    constructor() { this.listeners = new Map(); }
    addEventListener(type, listener) {
        const set = this.listeners.get(type) || new Set();
        set.add(listener);
        this.listeners.set(type, set);
    }
    removeEventListener(type, listener) {
        this.listeners.get(type)?.delete(listener);
    }
    dispatch(type, detail) {
        for (const listener of [...(this.listeners.get(type) || [])]) {
            listener({type, detail});
        }
    }
}

const fakeWindow = new FakeWindow();
global.window = fakeWindow;

function loadModule(filePath, deps = {}) {
    const source = fs.readFileSync(filePath, "utf8");
    const compiled = ts.transpileModule(source, {
        compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020},
    }).outputText;
    const mod = {exports: {}};
    new Function("require", "module", "exports", compiled)((id) => {
        if (deps[id]) return deps[id];
        throw new Error(`Unexpected dependency: ${id}`);
    }, mod, mod.exports);
    return mod.exports;
}

const focusTypes = loadModule("src/features/focus/types.ts");
const focusStateMachineMod = loadModule("src/features/focus/state-machine.ts", {
    "./types": focusTypes,
});
const focusMod = loadModule("src/features/focus/index.ts", {
    "./types": focusTypes,
    "./state-machine": focusStateMachineMod,
});

const dockTomatoMod = loadModule("src/dock-tomato.ts", {
    "./integrations": {DOCK_TOMATO_ADAPTER_ID: "siyuan-plugin-docktomato"},
    "./types": {},
    "./features/docktomato-inbox": {
        completionClock: () => ({occurredAt: new Date().toISOString(), localDate: "2026-11-23"}),
    },
    "./features/focus": focusMod,
});

const {installDockTomatoBridge} = dockTomatoMod;

(async () => {
    let adapter;
    const api = {
        registerFocusAdapter: (ad) => {
            adapter = ad;
            return () => { adapter = undefined; };
        },
        getItems: () => [{id: "item-1", name: "读书", kind: "duration", target: 25, unit: "分钟"}],
        getEvents: () => [],
    };

    let attempts = 0;
    const host = {
        processDockTomatoCompletion: async () => {
            attempts += 1;
            if (attempts === 1) {
                return {kind: "retry"}; // 首次落库失败，进入重试分支
            }
            return {kind: "recorded"}; // 二次重播顺利落库
        },
    };

    let facadeSession = "dt-sess-1";
    let facadeActive = false;
    fakeWindow.__dockTomato = {
        focus: {
            version: 1,
            capabilities: ["status", "start", "pause", "completion-event"],
            getStatus: () => ({ready: true, active: facadeActive, running: facadeActive, sessionId: facadeSession}),
            start: async () => {
                facadeActive = true;
                return {active: true, sessionId: facadeSession};
            },
            pause: async () => {
                facadeActive = false;
                return {active: false};
            },
        },
    };

    const disposeBridge = installDockTomatoBridge(api, () => {}, host);
    fakeWindow.dispatch("tomato:focus-api-availability-changed", {available: true});

    assert.ok(adapter, "适配器必须成功注册");
    await adapter.start({id: "item-1", name: "读书", kind: "duration", target: 25, unit: "分钟"});

    // 1. 首次完成派发：模拟外部落库返回 retry，状态机不得过早锁定为 completed
    fakeWindow.dispatch("tomato:focus-session-completed", {
        apiVersion: 1,
        sessionId: "dt-sess-1",
        context: {consumer: "siyuan-checkin", itemId: "item-1", itemUnit: "分钟", tomatoMode: "minutes"},
        durationMinutes: 25,
        completedAt: new Date().toISOString(),
    });
    await new Promise((r) => setTimeout(r, 20));
    assert.equal(attempts, 1, "首次派发调用了落库尝试");

    // 2. 失败后重播同一事件：状态机必须允许重试，进入第二次落库并成功
    fakeWindow.dispatch("tomato:focus-session-completed", {
        apiVersion: 1,
        sessionId: "dt-sess-1",
        context: {consumer: "siyuan-checkin", itemId: "item-1", itemUnit: "分钟", tomatoMode: "minutes"},
        durationMinutes: 25,
        completedAt: new Date().toISOString(),
    });
    await new Promise((r) => setTimeout(r, 20));
    assert.equal(attempts, 2, "失败后重播同一事件必须允许重试落库");

    // 3. 成功后再重播同一事件：状态机与去重池必须坚决拦截，attempts 恒为 2（幂等不重复入账）
    fakeWindow.dispatch("tomato:focus-session-completed", {
        apiVersion: 1,
        sessionId: "dt-sess-1",
        context: {consumer: "siyuan-checkin", itemId: "item-1", itemUnit: "分钟", tomatoMode: "minutes"},
        durationMinutes: 25,
        completedAt: new Date().toISOString(),
    });
    await new Promise((r) => setTimeout(r, 20));
    assert.equal(attempts, 2, "成功后再重播必须被幂等拦截，零重复入账！");

    disposeBridge();
    console.log("✓ 生产路径 DockTomato 桥接与 FocusSessionStateMachine 真实集成测试通过！");
    console.log("🎉 S3 番茄钟生命周期闭环生产集成测试全部全绿！");
})();
