// GH3：打卡向小驴雷切注册工作台小组件时，先按能力协商，再决定是否注册。
// 覆盖三种组合（新雷切已退役 / 支持旧接口的雷切 / 未安装雷切）各重载 5 次。
// 负向：新雷切不得被调用 registerHomeModule，也不得再抛出 HOME_SURFACE_RETIRED。
// 正向：旧雷切每次加载只注册一次，重复调用幂等；无能力元数据的旧桥仍按函数注册。
"use strict";
require("./helpers/shared-lunar-resolver.cjs");

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const ts = require("typescript");
const vm = require("node:vm");

const KIT_FILE = path.join(__dirname, "..", "src", "ecosystem-bridge-kit.ts");
const RETIRED_CODE = "HOME_SURFACE_RETIRED";
const RETIRED_CAPABILITY = "homeModule.retired";
const HOME_MODULE_CAPABILITY = "registerHomeModule";

/** 每次调用都重新求值一份 SDK，等价于一次页面重载后的全新模块状态。 */
function loadFreshKit(windowLike, reload) {
    const source = fs.readFileSync(KIT_FILE, "utf8");
    const code = ts.transpileModule(source, {
        compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    }).outputText;
    const moduleObject = { exports: {} };
    const context = {
        module: moduleObject,
        exports: moduleObject.exports,
        require,
        console: { warn() {}, error() {}, log() {} },
        window: windowLike,
        localStorage: { getItem: () => null, setItem: () => {} },
        setTimeout,
        clearTimeout,
    };
    vm.createContext(context);
    vm.runInContext(code, context, { filename: `${KIT_FILE}?gh3-reload=${reload}` });
    return moduleObject.exports;
}

function retiredRaikiri() {
    const counters = { calls: 0, throws: 0 };
    const capabilities = ["whenReady", "openSwitcher", RETIRED_CAPABILITY];
    return {
        counters,
        bridge: {
            protocol: 1,
            capabilities,
            hasCapability: (name) => capabilities.includes(name),
            registerHomeModule: () => {
                counters.calls += 1;
                counters.throws += 1;
                const error = new Error(`小驴雷切工作台表面已下线（${RETIRED_CODE}）`);
                error.code = RETIRED_CODE;
                throw error;
            },
        },
    };
}

function legacyRaikiri(withCapabilities = true) {
    const counters = { calls: 0 };
    const capabilities = ["whenReady", "openSwitcher", HOME_MODULE_CAPABILITY];
    const bridge = {
        protocol: 1,
        registerHomeModule: () => {
            counters.calls += 1;
            return () => {};
        },
    };
    if (withCapabilities) {
        bridge.capabilities = capabilities;
        bridge.hasCapability = (name) => capabilities.includes(name);
    }
    return { counters, bridge };
}

function options() {
    return {
        moduleId: "checkin-daily-streaks",
        title: "小驴打卡 · 连续坚持",
        read: async () => ({ items: [] }),
    };
}

test("GH3 新雷切（已退役接口）：5 次重载都不调用 registerHomeModule，也不抛异常", () => {
    for (let round = 0; round < 5; round += 1) {
        const { bridge, counters } = retiredRaikiri();
        const kit = loadFreshKit({ siyuanSpeedSwitch: bridge }, round);
        const dispose = kit.registerRaikiriModuleSafely(options());
        assert.equal(typeof dispose, "function", `第 ${round + 1} 次重载必须返回可注销句柄`);
        assert.equal(counters.calls, 0, `第 ${round + 1} 次重载不得调用已退役的 registerHomeModule`);
        assert.equal(counters.throws, 0, `第 ${round + 1} 次重载不得触发 HOME_SURFACE_RETIRED`);
    }
});

test("GH3 旧雷切（支持旧接口）：5 次重载每次只注册一次，重复调用幂等", () => {
    for (let round = 0; round < 5; round += 1) {
        const { bridge, counters } = legacyRaikiri(true);
        const kit = loadFreshKit({ xiaolvRaikiri: bridge }, 100 + round);
        const first = kit.registerRaikiriModuleSafely(options());
        const second = kit.registerRaikiriModuleSafely(options());
        assert.equal(counters.calls, 1, `第 ${round + 1} 次重载重复调用只应注册一次`);
        first();
        second();
    }
});

test("GH3 旧雷切（无能力元数据）：仍按 registerHomeModule 函数注册一次", () => {
    const { bridge, counters } = legacyRaikiri(false);
    const kit = loadFreshKit({ lvRaikiri: bridge }, 300);
    const dispose = kit.registerRaikiriModuleSafely(options());
    assert.equal(counters.calls, 1);
    assert.equal(typeof dispose, "function");
    dispose();
});

test("GH3 未安装雷切：5 次重载安静降级，打卡自身注册入口仍返回句柄", () => {
    for (let round = 0; round < 5; round += 1) {
        const kit = loadFreshKit({}, 200 + round);
        assert.doesNotThrow(() => {
            const dispose = kit.registerRaikiriModuleSafely(options());
            assert.equal(typeof dispose, "function", `第 ${round + 1} 次重载缺席时应返回空注销函数`);
            dispose();
        });
    }
});
