/* Focus durability and re-bind lifecycle test:
   1. DockTomato provider availability changes (momentary available:false -> available:true reload)
      must NOT suicide the active session.
   2. When re-binding, if the runtime is still active with the same session, re-attach seamlessly
      without wiping activeFocusAdapter or activeFocusItemId.
   3. Built-in focus timer mount condition robustness: if focusTimerRoot is lost or unassigned,
      it recovers to the active surface and does not silently unload into thin air. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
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
        completionClock: () => ({occurredAt: new Date().toISOString(), localDate: "2026-11-22"}),
    },
    "./features/focus": focusMod,
});

const {installDockTomatoBridge, inspectDockTomatoProvider} = dockTomatoMod;

function makeFacade(name, initialStatus = {}) {
    const facade = {
        version: 1,
        capabilities: ["status", "start", "pause", "completion-event"],
        status: {
            ready: true,
            active: false,
            running: false,
            paused: false,
            sessionId: undefined,
            mode: "countdown",
            ...initialStatus,
        },
        starts: [],
        pauses: [],
        getStatus() { return facade.status; },
        async start(input) {
            facade.starts.push(input);
            facade.status = {
                ready: true,
                active: true,
                running: true,
                paused: false,
                sessionId: `${name}-sess-1`,
                mode: "countdown",
                context: input.context,
            };
            return facade.status;
        },
        async pause(opts) {
            facade.pauses.push(opts);
            facade.status = {...facade.status, active: false, running: false, paused: true};
            return facade.status;
        },
    };
    return facade;
}

(async () => {
    console.log("=== 1. DockTomato 重载/可用性抖动时活跃会话保持测试 ===");
    const facadeA = makeFacade("facade-A");
    fakeWindow.__dockTomato = {focus: facadeA};

    const registeredAdapters = [];
    const host = {
        activeFocusAdapter: undefined,
        activeFocusItemId: undefined,
        focusAdapters: new Map(),
        releasedAdapters: [],
        releaseFocusAdapter(adapter) {
            this.releasedAdapters.push(adapter);
            if (this.activeFocusAdapter === adapter) {
                this.activeFocusAdapter = undefined;
                this.activeFocusItemId = undefined;
            }
        },
    };

    const api = {
        getItems: () => [{id: "task-1", name: "思播精听", kind: "duration", target: 30, unit: "分钟", archived: false}],
        getArchivedItems: () => [],
        getEvents: () => [],
        registerFocusAdapter(adapter) {
            registeredAdapters.push(adapter);
            host.focusAdapters.set(adapter.id, adapter);
            if (host.activeFocusAdapter && host.activeFocusAdapter.id === adapter.id && host.activeFocusAdapter !== adapter) {
                host.activeFocusAdapter = adapter;
            }
            return (options) => {
                if (host.focusAdapters.get(adapter.id) === adapter) host.focusAdapters.delete(adapter.id);
                if (options?.stopActive !== false && host.activeFocusAdapter === adapter) {
                    host.activeFocusAdapter = undefined;
                    host.activeFocusItemId = undefined;
                }
            };
        },
    };

    const disposeBridge = installDockTomatoBridge(api, () => {}, host);
    assert.equal(registeredAdapters.length, 1);
    const adapter1 = registeredAdapters[0];

    // 启动专注
    await adapter1.start({id: "task-1", unit: "分钟", kind: "duration"});
    host.activeFocusAdapter = adapter1;
    host.activeFocusItemId = "task-1";
    assert.equal(facadeA.status.active, true);
    assert.equal(facadeA.status.sessionId, "facade-A-sess-1");

    // 模拟插件更新/重载时的 availability 抖动：先发出 available: false
    fakeWindow.dispatch("tomato:focus-api-availability-changed", {available: false});
    await new Promise((r) => setImmediate(r));

    // 关键断言：available: false 瞬态不得将正在运行的专注误判为已结束并误杀活跃态
    assert.equal(facadeA.pauses.length, 0, "available: false 不得错误暂停正在运行的番茄钟");
    assert.equal(host.releasedAdapters.length, 0, "available: false 不得主动释放活跃适配器");

    // 模拟 50ms 后新实例初始化完毕（新对象 facadeB，但通过持久化恢复了同一正在运行的计时器状态）
    const facadeB = makeFacade("facade-B", {
        ready: true,
        active: true,
        running: true,
        sessionId: "facade-A-sess-1", // 继承了同一 sessionId
        context: {consumer: "siyuan-checkin", itemId: "task-1"},
    });
    fakeWindow.__dockTomato = {focus: facadeB};
    fakeWindow.dispatch("tomato:focus-api-availability-changed", {available: true});
    await new Promise((r) => setImmediate(r));

    // 关键断言：新 facade 注册后，适配器自动升级并接管同一会话
    assert.equal(registeredAdapters.length, 2, "新 facade 重新注册新适配器");
    const adapter2 = registeredAdapters[1];
    assert.equal(host.activeFocusAdapter, adapter2, "activeFocusAdapter 无缝平移至新适配器对象");
    assert.equal(host.activeFocusItemId, "task-1", "activeFocusItemId 完好保留，UI 不会闪烁回退");

    // 用户在小驴打卡中点击「停止专注」
    await adapter2.stop();
    assert.equal(facadeB.pauses.length, 1, "调用停止时成功暂停新 facade 的会话");
    assert.equal(facadeA.pauses.length, 0, "旧 facade 不被越权暂停");

    disposeBridge();
    console.log("✓ DockTomato 会话保持与无感重连测试通过！");

    console.log("=== 2. 自带专注面板在多 Surface 及 Root 重绘下的挂载持续性测试 ===");
    const indexSource = fs.readFileSync("src/index.ts", "utf8");
    assert.match(indexSource, /const isFocusRoot = this\.focusTimerRoot === root[\s\S]*?!this\.focusTimerRoot/, "index.ts 中包含丢根自愈挂载判定");
    
    const bindTodaySource = fs.readFileSync("src/render/bind-today.ts", "utf8");
    assert.doesNotMatch(bindTodaySource, /host\.focusTimerRoot = root\.parentElement/, "bind-today 不得错误将 root.parentElement 赋给 focusTimerRoot");

    console.log("✓ 自带专注面板挂载持续性与自愈规则校验通过！");
})();
