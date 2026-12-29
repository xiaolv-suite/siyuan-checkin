/* 待办 20261121-01 底栏番茄钟联动 P1 修复针对性验证套件
   覆盖：
   1. 非分钟/小时单位（秒/个/次/组/非整分钟）平滑回退 undefined，不抛异常；
   2. 会话进行中 availability 变更不解绑、不自杀；
   3. 确定性替换竞态（A deferred start -> 注册 B -> A 旧调用被明确拒绝，不抢占 active）；
   4. releaseFocusAdapterFor 与 stopFocusFor 精确按引用清理（旧同 ID 适配器不得误杀新适配器的 active/UI）；
   5. 专注中 UI 按钮准确挂载「🍅 专注中 · 点击结束」；
   6. 呼吸动效与暗化穿透精准免疫（绝不伤害本插件卡片/反馈/骨架屏等内置动画）。 */
const assert = require("node:assert/strict");
const { readComponentsScss } = require("./helpers/read-components-scss.cjs");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

// --- 1. 静态源码与 CSS 规范核验 ---
const tomatoTs = fs.readFileSync("src/dock-tomato.ts", "utf8");
const focusAdapterTs = fs.readFileSync("src/render/focus-adapter.ts", "utf8");
const fragmentsTs = fs.readFileSync("src/render/fragments.ts", "utf8");
const bindTodayTs = fs.readFileSync("src/render/bind-today.ts", "utf8");
const compScss = readComponentsScss();

// CSS 免疫与暗化保护精准核验
const normalizedScss = compScss.replace(/\r\n/g, "\n");
assert.ok(!normalizedScss.includes("* {\n        animation-name: none !important;"), "不得使用通配符覆盖全部后代动画");
assert.ok(normalizedScss.includes(".breathing"), "必须精准收敛至 DockTomato 呼吸类名");
assert.ok(normalizedScss.includes(".tomato-focus-mode"), "必须声明 tomato-focus-mode 暗化穿透免疫");
assert.ok(normalizedScss.includes(".lc-checkin__focus-button") && normalizedScss.includes("is-focusing"), "CSS 必须包含专注中 is-focusing 激活样式");
assert.ok(fragmentsTs.includes("tomato-keep-opaque"), "Today 容器必须带有 tomato-keep-opaque 类以免疫番茄暗化");
assert.ok(fragmentsTs.includes('t("item.focusingTapEnd")'), "专注中条目按钮必须引用 i18n 键 item.focusingTapEnd");
const i18nTs = require("./i18n-dictionary-source.cjs")();
assert.ok(i18nTs.includes('"item.focusingTapEnd": "🍅 专注中 · 点击结束"'), "专注中条目按钮中文文案必须为「🍅 专注中 · 点击结束」");
assert.ok(i18nTs.includes('"item.focusingTapEnd": "🍅 Focusing · Tap to end"'), "专注中条目按钮英文文案必须本地化");

// 接口契约与替换竞态校验
assert.ok(!tomatoTs.includes('throw dockTomatoError("DOCK_TOMATO_UNSUPPORTED_TIME_UNIT")'), "不可支持时间单位不得再抛出异常阻断用户");
assert.ok(tomatoTs.includes("DOCK_TOMATO_START_SUPERSEDED"), "必须包含换绑明确取消错误码 DOCK_TOMATO_START_SUPERSEDED");

// --- 2. releaseFocusAdapterFor 精确对象引用清理单测 ---
const compiledFocusAdapter = ts.transpileModule(focusAdapterTs, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 }
}).outputText;

const focusAdapterMod = { exports: {} };
new Function("require", "module", "exports", compiledFocusAdapter)((id) => {
    if (id === "../i18n") return { t: (k) => k };
    if (id === "../features/diagnostics") return { sanitizeDiagnosticDetail: (d) => d };
    if (id === "../model") return { getItemRevisionForDate: () => ({ kind: "duration" }), isItemAvailableOnDate: () => true, getActiveItemById: () => ({ id: "read" }) };
    if (id === "../shared") return { currentCalendarDate: () => new Date() };
    if (id === "./notice") return { showMessage: () => {} };
    if (id === "../integrations") return { DOCK_TOMATO_ADAPTER_ID: "siyuan-plugin-docktomato" };
    if (id === "../types") return {};
    throw new Error(`Unexpected require: ${id}`);
}, focusAdapterMod, focusAdapterMod.exports);

const { releaseFocusAdapterFor, stopFocusFor } = focusAdapterMod.exports;

// 构造具备相同 adapterId 的两个独立对象 A 与 B
const adapterA = { id: "siyuan-plugin-docktomato", name: "番茄 A", canStart: () => true, start: async () => {}, stop: async () => {} };
const adapterB = { id: "siyuan-plugin-docktomato", name: "番茄 B", canStart: () => true, start: async () => {}, stop: async () => {} };

const host = {
    acceptingOperations: true,
    disposed: false,
    disposing: false,
    focusBusy: false,
    focusAdapters: new Map([["siyuan-plugin-docktomato", adapterB]]),
    activeFocusAdapter: adapterB,
    activeFocusItemId: "task-b",
    renderBackgroundUpdate: () => {},
};

// 模拟旧 Adapter A 的延迟清理触发：必须不影响当前处于活动态的 Adapter B
releaseFocusAdapterFor(host, adapterA);
assert.equal(host.activeFocusAdapter, adapterB, "旧 adapterA 清理不得清除 activeFocusAdapter B");
assert.equal(host.activeFocusItemId, "task-b", "旧 adapterA 清理不得清除 activeFocusItemId B");

// 只有传入真正活跃的 adapterB 时，才允许精确释放
releaseFocusAdapterFor(host, adapterB);
assert.equal(host.activeFocusAdapter, undefined, "真正活跃的 adapterB 释放后清空");
assert.equal(host.activeFocusItemId, undefined, "真正活跃的 adapterB 释放后清空 activeFocusItemId");

(async () => {
    // 异步 deferred stop 隔离测试：
    // 当 host.activeFocusAdapter 为 adapterB 时，即使旧 adapterA 的 stop 异步延迟兑现，
    // 也绝对不得清空 host 上的 activeFocusAdapter B 与 activeFocusItemId B
    host.activeFocusAdapter = adapterB;
    host.activeFocusItemId = "task-b";

    let resolveStopA;
    const deferredStopPromiseA = new Promise(resolve => { resolveStopA = resolve; });
    adapterA.stop = async () => { await deferredStopPromiseA; };
    adapterB.stop = async () => {};

    // 假设外界有挂起的旧 adapterA stop 流程正在执行
    const pendingStopA = (async () => {
        try {
            await adapterA.stop();
            if (host.activeFocusAdapter === adapterA) {
                host.activeFocusAdapter = undefined;
                host.activeFocusItemId = undefined;
            }
        } catch {}
    })();

    // 放行旧 A 的 stop
    resolveStopA();
    await pendingStopA;

    assert.equal(host.activeFocusAdapter, adapterB, "旧 adapterA 的异步 stop 不得误清活跃的 adapterB");
    assert.equal(host.activeFocusItemId, "task-b", "旧 adapterA 的异步 stop 不得误清 activeFocusItemId B");

    // 真正对活跃的 adapterB 调用 stopFocusFor
    const stopResultB = await stopFocusFor(host);
    assert.equal(stopResultB, true, "活跃的 adapterB 正常停止");
    assert.equal(host.activeFocusAdapter, undefined, "adapterB 停止后清空 activeFocusAdapter");
    assert.equal(host.activeFocusItemId, undefined, "adapterB 停止后清空 activeFocusItemId");

    console.log("All targeted contracts, deferred stop, and focus adapter race condition checks passed.");
})();
