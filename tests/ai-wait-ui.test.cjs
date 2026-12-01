const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

global.window = global.window || {};

const compiledCache = new Map();
function loadTs(filename) {
    const fullPath = path.resolve(filename);
    if (compiledCache.has(fullPath)) return compiledCache.get(fullPath).exports;
    const loaded = {exports: {}};
    compiledCache.set(fullPath, loaded);
    const compiled = ts.transpileModule(fs.readFileSync(fullPath, "utf8"), {
        compilerOptions: {target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS}
    }).outputText;
    const localRequire = (name) => {
        if (name.startsWith(".")) {
            const resolvedTs = path.resolve(path.dirname(fullPath), name.endsWith(".ts") ? name : `${name}.ts`);
            return loadTs(resolvedTs);
        }
        return require(name);
    };
    new Function("require", "module", "exports", compiled)(localRequire, loaded, loaded.exports);
    return loaded.exports;
}

function createFakeDom() {
    class FakeEl {
        constructor(tag = "div") {
            this.tagName = tag.toUpperCase();
            this.id = "";
            this.className = "";
            this.type = "";
            this.attrs = new Map();
            this.children = [];
            this.parentNode = null;
            this.listeners = new Map();
            this._text = "";
            this._html = "";
        }
        get textContent() { return this._text; }
        set textContent(v) { this._text = String(v ?? ""); }
        get innerHTML() { return this._html; }
        set innerHTML(v) {
            this._html = String(v ?? "");
            if (v === "") this.children = [];
        }
        setAttribute(k, v) { this.attrs.set(k, String(v)); if (k === "id") this.id = String(v); }
        getAttribute(k) { return this.attrs.get(k) ?? null; }
        appendChild(c) { c.parentNode = this; this.children.push(c); return c; }
        remove() {
            if (this.parentNode) {
                this.parentNode.children = this.parentNode.children.filter((x) => x !== this);
                this.parentNode = null;
            }
        }
        addEventListener(ev, fn) {
            if (!this.listeners.has(ev)) this.listeners.set(ev, new Set());
            this.listeners.get(ev).add(fn);
        }
        click() {
            for (const fn of this.listeners.get("click") || []) fn({stopPropagation() {}, preventDefault() {}});
        }
        querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
        querySelectorAll(sel) {
            const out = [];
            const walk = (n) => {
                for (const c of n.children) {
                    const matched = sel.startsWith("#")
                        ? c.id === sel.slice(1)
                        : sel.startsWith(".")
                            ? sel.slice(1).split(".").every((cls) => c.className.split(/\s+/).includes(cls))
                            : (sel.startsWith("[") && sel.endsWith("]"))
                                ? c.attrs.has(sel.slice(1, -1))
                                : c.tagName.toLowerCase() === sel.toLowerCase();
                    if (matched) out.push(c);
                    walk(c);
                }
            };
            walk(this);
            return out;
        }
    }
    const head = new FakeEl("head");
    const body = new FakeEl("body");
    return {
        FakeEl,
        doc: {
            head,
            body,
            createElement: (t) => new FakeEl(t),
            getElementById: (id) => head.querySelector(`#${id}`) || body.querySelector(`#${id}`),
        },
    };
}

(async () => {
    globalThis.require = globalThis.require || require;
    globalThis.__LV_KIT_CHUNKS__ = globalThis.__LV_KIT_CHUNKS__ || {};
    const aiHubChunk = require(path.join(__dirname, "..", "public", "lv-kit-ai-hub.js"));
    if (aiHubChunk) globalThis.__LV_KIT_CHUNKS__["lv-kit-ai-hub"] = aiHubChunk;
    const noticeKit = loadTs(path.join(__dirname, "..", "src", "render", "lv-notice-kit.ts"));
    const aiAssistant = loadTs(path.join(__dirname, "..", "src", "render", "ai-assistant.ts"));
    const fragments = loadTs(path.join(__dirname, "..", "src", "render", "fragments.ts"));
    const reviewModule = loadTs(path.join(__dirname, "..", "src", "render", "review.ts"));

    // 1. invokeUnifiedAiChat: 预中止 AbortSignal 直接返回 aborted: true，绝不触发任何 AI 通道
    let hubChatCalls = 0;
    globalThis.__LV_AI_HUB__ = {
        chat: async () => {
            hubChatCalls += 1;
            return { ok: true, content: "should not reach" };
        },
    };
    const preAborted = new AbortController();
    preAborted.abort();
    const preRes = await aiAssistant.invokeUnifiedAiChat({
        promptId: "test-pre-abort",
        messages: [{ role: "user", content: "hi" }],
        signal: preAborted.signal,
    });
    assert.equal(preRes.ok, false);
    assert.equal(preRes.aborted, true);
    assert.equal(hubChatCalls, 0);

    // 2. invokeUnifiedAiChat: 运行中中止 signal 透传到底层且中止瀑布降级
    let receivedSignal;
    let runTaskCalls = 0;
    const midCtrl = new AbortController();
    globalThis.__LV_AI_HUB__ = {
        chat: async (opts) => {
            receivedSignal = opts.signal;
            midCtrl.abort();
            throw new Error("aborted");
        },
        runTask: async () => {
            runTaskCalls += 1;
            return { state: "done", blocks: [] };
        },
    };
    const midRes = await aiAssistant.invokeUnifiedAiChat({
        promptId: "test-mid-abort",
        messages: [{ role: "user", content: "hi" }],
        signal: midCtrl.signal,
    });
    assert.equal(receivedSignal, midCtrl.signal);
    assert.equal(midRes.ok, false);
    assert.equal(midRes.aborted, true);
    assert.equal(runTaskCalls, 0, "中止后不得继续降级到 runTask 或下一级通道");
    delete globalThis.__LV_AI_HUB__;

    // 3. 今日页 renderTodayEcosystemActivityView 在 loading 态输出 data-today-ai-thinking-host 且保持折叠展开
    const loadingTodayHtml = fragments.renderTodayEcosystemActivityView(false, undefined, { loading: true });
    assert.match(loadingTodayHtml, /data-today-ai-thinking-host/);
    assert.match(loadingTodayHtml, /data-today-activity-fold\s+open/);
    const idleTodayHtml = fragments.renderTodayEcosystemActivityView(false, "已润色内容", { loading: false });
    assert.doesNotMatch(idleTodayHtml, /data-today-ai-thinking-host/);

    // 4. 回顾页 renderReviewView 在 aiCoachLoading 与 summaryRefreshing 态输出标准宿主容器
    const fakeStore = {
        version: 3,
        items: [{ id: "run", name: "晨跑", icon: "🏃", kind: "numeric", target: 3, unit: "公里", schedule: { type: "daily" } }],
        events: [{ id: "e1", itemId: "run", value: 3, unit: "公里", occurredAt: "2026-11-03T08:00:00.000Z", localDate: "2026-11-03" }],
        eventTombstones: [],
        itemTombstones: [],
        templates: [],
    };
    const baseCtx = {
        store: fakeStore,
        occasionStore: { occasions: [] },
        appearance: "light",
        historyMonth: new Date(2026, 10, 1),
        selectedHistoryDate: "2026-11-03",
        historyQuery: "",
        historySource: "all",
        historyOrder: "newest",
        historyScope: "day",
        historyItemId: "",
        historyPage: 0,
        reviewWorkspace: "overview",
        reviewProjectPage: 0,
        reviewProjectOrder: "attention",
        reviewTrend: "weekly",
        reviewStrengthItemId: "",
        reviewAssistantGoal: "summary",
        heatmapYearOffset: 0,
        reviewFoldSections: new Set(["report"]),
        reviewFoldTouched: true,
        summaryRange: "month",
        summaryRefreshing: true,
        aiCoachLoading: true,
        summaryProvidersCount: 1,
        reportSections: { events: true, completion: true, items: true, baseline: true, deviations: true, highlights: true },
        reportSource: "",
        savedViews: [],
        activeSavedViewId: "",
        analysisHistoryCount: 0,
        recordDetailsExpanded: false,
        reminderFilter: "all",
        projectDrafts: [],
        reminderUserActions: [],
        analyticsSnapshot: loadTs(path.join(__dirname, "..", "src", "charts.ts")).buildAnalyticsSnapshot(fakeStore, new Date(2026, 10, 3)),
    };
    const loadingReviewHtml = reviewModule.renderReviewView(baseCtx);
    assert.match(loadingReviewHtml, /data-ai-coach-thinking-host/);
    assert.match(loadingReviewHtml, /data-review-summary-thinking-host/);

    const idleReviewHtml = reviewModule.renderReviewView({
        ...baseCtx,
        summaryRefreshing: false,
        aiCoachLoading: false,
    });
    assert.doesNotMatch(idleReviewHtml, /data-ai-coach-thinking-host/);
    assert.doesNotMatch(idleReviewHtml, /data-review-summary-thinking-host/);

    // 5. mountLvAiThinkingCard 实测挂载与取消回调触发
    const origDocument = global.document;
    const { FakeEl, doc } = createFakeDom();
    global.document = doc;
    try {
        const host = new FakeEl("div");
        let cancelled = false;
        const handle = noticeKit.mountLvAiThinkingCard(host, {
            scenario: "transform",
            title: "AI 润色今日打卡日记",
            compact: true,
            cancelLabel: "⏹ 取消润色",
            onCancel: () => { cancelled = true; },
        });
        assert.ok(host.querySelector(".lv-ai-thinking"), "必须渲染 .lv-ai-thinking 思考卡");
        const cancelBtn = host.querySelector(".lv-ai-thinking__cancel");
        assert.ok(cancelBtn, "必须渲染取消按钮");
        cancelBtn.click();
        assert.equal(cancelled, true);
        assert.equal(handle.aborted, true);
        handle.done();
        assert.equal(host.querySelector(".lv-ai-thinking"), null);
    } finally {
        if (origDocument !== undefined) global.document = origDocument;
        else delete global.document;
    }

    // 6. index.ts 源码契约检查：3 处入口均已接入 syncActiveAiThinkingCards 与 AbortController 取消
    const indexSrc = fs.readFileSync(path.join(__dirname, "..", "src", "index.ts"), "utf8");
    assert.match(indexSrc, /syncActiveAiThinkingCards\(root\)/);
    assert.match(indexSrc, /scenario:\s*"transform"/);
    assert.match(indexSrc, /scenario:\s*"general"/);
    assert.match(indexSrc, /scenario:\s*"doc-judge"/);
    assert.match(indexSrc, /cancelTodayAiPolish\(/);
    assert.match(indexSrc, /cancelAiCoachAdvice\(/);
    assert.match(indexSrc, /promptId:\s*"checkin-today-polish"[\s\S]*signal:\s*ctrl\?\.signal/);
    assert.match(indexSrc, /promptId:\s*"checkin-habit-coach"[\s\S]*signal:\s*ctrl\?\.signal/);

    // 7. 真实方法体生命周期顺序回归：同请求同宿主 2 次同步不重建计时器；Dock/Tab destroy 先 releaseRootContext 再 forgetSurfaceRoot 后 abort===1、等待卡全销毁、映射 0 残留
    {
        const origDoc = global.document;
        const { FakeEl: LifecycleEl, doc: lifecycleDoc } = createFakeDom();
        global.document = lifecycleDoc;
        try {
            const syntax = ts.createSourceFile("index.ts", indexSrc, ts.ScriptTarget.Latest, true);
            const pluginClass = syntax.statements.find((s) => ts.isClassDeclaration(s));
            assert.ok(pluginClass, "必须找到 CheckinPlugin 类");
            const targetMethods = new Set([
                "syncActiveAiThinkingCards",
                "destroyRootAiThinkingCards",
                "releaseRootContext",
                "forgetSurfaceRoot",
                "cancelReviewSummary",
            ]);
            const methodBodies = pluginClass.members
                .filter((m) => m.name && targetMethods.has(m.name.getText(syntax)))
                .map((m) => m.getText(syntax))
                .join("\n");

            let mountCount = 0;
            let destroyCount = 0;
            const trackedMount = (container, options) => {
                mountCount += 1;
                const realHandle = noticeKit.mountLvAiThinkingCard(container, options);
                const origDestroy = realHandle.destroy.bind(realHandle);
                return {
                    update: realHandle.update,
                    done: realHandle.done,
                    cancel: realHandle.cancel,
                    get signal() { return realHandle.signal; },
                    get aborted() { return realHandle.aborted; },
                    get element() { return realHandle.element; },
                    tracker: realHandle.tracker,
                    destroy: () => {
                        destroyCount += 1;
                        origDestroy();
                    },
                };
            };

            const harnessCode = ts.transpileModule(
                `class LifecycleHarness {${methodBodies}}\nmodule.exports = LifecycleHarness;`,
                { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } },
            ).outputText;
            const harnessMod = { exports: {} };
            new Function("module", "mountLvAiThinkingCard", harnessCode)(harnessMod, trackedMount);
            const LifecycleHarness = harnessMod.exports;

            const createHostState = () => {
                const host = new LifecycleHarness();
                Object.assign(host, {
                    rootAiThinkingHandles: new WeakMap(),
                    rootAiThinkingMeta: new WeakMap(),
                    rootContexts: new Map(),
                    pendingFocusByRoot: new Map(),
                    hostThemeSignatures: new WeakMap(),
                    settingsNavigationCleanups: new WeakMap(),
                    rootPages: { release() {}, lastActiveRoot() { return null; }, setActiveRoot() {} },
                    surfaceRegistry: { release() {}, resolveFallbackRoot() { return undefined; } },
                    todayAiPolishLoading: false,
                    todayAiPolishRequestId: 0,
                    aiCoachLoading: false,
                    aiCoachRequestId: 0,
                    summaryRefreshing: false,
                    summaryRequestId: 0,
                    dockElement: undefined,
                    tabElement: undefined,
                    activeRoot: undefined,
                    currentPage: "today",
                    reviewStateForRoot: (root) => host.rootContexts.get(root).review,
                    ensureRootContext: (root) => host.rootContexts.get(root),
                    syncReviewCompatibilityForRoot() {},
                    syncInsightsCompatibilityForRoot() {},
                    syncEditorCompatibilityForRoot() {},
                    syncSettingsCompatibilityForRoot() {},
                    syncTodayCompatibilityForRoot() {},
                    syncOccasionsCompatibilityForRoot() {},
                });
                return host;
            };

            // 7a. 同请求同宿主连续同步 2 次：复用等待卡，mountCount===1 且 destroyCount===0；切换请求或宿主才销毁重建
            const plugin = createHostState();
            const dockRoot = new LifecycleEl("div");
            const summaryHost = new LifecycleEl("div");
            summaryHost.setAttribute("data-review-summary-thinking-host", "");
            dockRoot.appendChild(summaryHost);

            const ctrl = new AbortController();
            let abortCalls = 0;
            const origAbort = ctrl.abort.bind(ctrl);
            ctrl.abort = (...args) => {
                abortCalls += 1;
                return origAbort(...args);
            };

            plugin.dockElement = dockRoot;
            plugin.activeRoot = dockRoot;
            plugin.rootContexts.set(dockRoot, {
                page: "review",
                review: {
                    summarySession: {
                        requestId: 1,
                        refreshing: true,
                        abortController: ctrl,
                    },
                },
            });

            plugin.syncActiveAiThinkingCards(dockRoot);
            const firstCardEl = summaryHost.querySelector(".lv-ai-thinking");
            assert.ok(firstCardEl, "第一次同步必须挂载等待卡");
            assert.equal(mountCount, 1);
            assert.equal(destroyCount, 0);

            plugin.syncActiveAiThinkingCards(dockRoot);
            assert.equal(mountCount, 1, "同请求同宿主第二次同步不得重建等待卡与计时器");
            assert.equal(destroyCount, 0, "同请求同宿主第二次同步不得销毁原等待卡");
            assert.equal(summaryHost.querySelector(".lv-ai-thinking"), firstCardEl, "必须复用同一张 DOM 等待卡");

            // 7b. Dock destroy 真实顺序：releaseRootContext(root) -> dockElement=undefined -> forgetSurfaceRoot(root)
            plugin.releaseRootContext(dockRoot);
            plugin.dockElement = undefined;
            plugin.forgetSurfaceRoot(dockRoot);

            assert.equal(abortCalls, 1, "Dock 销毁后必须严格中止 1 次在途总结请求");
            assert.equal(ctrl.signal.aborted, true, "summary abortController 必须处于 aborted 状态");
            assert.equal(destroyCount, mountCount, "所有等待卡必须全部销毁（含停止定时器）");
            assert.equal(summaryHost.querySelector(".lv-ai-thinking"), null, "DOM 内不得残留等待卡");
            assert.equal(plugin.rootAiThinkingHandles.has(dockRoot), false, "rootAiThinkingHandles 必须 0 残留");
            assert.equal(plugin.rootAiThinkingMeta.has(dockRoot), false, "rootAiThinkingMeta 必须 0 残留");
            assert.equal(plugin.rootContexts.has(dockRoot), false, "rootContexts 必须已移除");

            // 7c. Tab destroy 真实顺序：更换宿主/请求重测 + releaseRootContext -> forgetSurfaceRoot
            mountCount = 0;
            destroyCount = 0;
            const tabRoot = new LifecycleEl("div");
            const tabSummaryHost1 = new LifecycleEl("div");
            tabSummaryHost1.setAttribute("data-review-summary-thinking-host", "");
            tabRoot.appendChild(tabSummaryHost1);

            const tabCtrl1 = new AbortController();
            let tabAbort1 = 0;
            const origTabAbort1 = tabCtrl1.abort.bind(tabCtrl1);
            tabCtrl1.abort = (...args) => {
                tabAbort1 += 1;
                return origTabAbort1(...args);
            };
            plugin.tabElement = tabRoot;
            plugin.rootContexts.set(tabRoot, {
                page: "review",
                review: {
                    summarySession: { requestId: 10, refreshing: true, abortController: tabCtrl1 },
                },
            });
            plugin.syncActiveAiThinkingCards(tabRoot);
            assert.equal(mountCount, 1);

            // 若宿主节点被替换（例如全量重绘）或请求变更，则销毁旧卡并重新挂载
            tabSummaryHost1.remove();
            const tabSummaryHost2 = new LifecycleEl("div");
            tabSummaryHost2.setAttribute("data-review-summary-thinking-host", "");
            tabRoot.appendChild(tabSummaryHost2);
            plugin.syncActiveAiThinkingCards(tabRoot);
            assert.equal(destroyCount, 1, "宿主变更时必须先销毁旧卡");
            assert.equal(mountCount, 2, "宿主变更时应挂载新卡");

            plugin.releaseRootContext(tabRoot);
            plugin.tabElement = undefined;
            plugin.forgetSurfaceRoot(tabRoot);
            assert.equal(tabAbort1, 1, "Tab 销毁后必须中止在途总结请求 1 次");
            assert.equal(destroyCount, 2, "Tab 销毁后等待卡必须全销毁");
            assert.equal(plugin.rootAiThinkingHandles.has(tabRoot), false, "Tab 销毁后映射必须 0 残留");
            assert.equal(plugin.rootAiThinkingMeta.has(tabRoot), false, "Tab 销毁后元信息映射必须 0 残留");
        } finally {
            if (origDoc !== undefined) global.document = origDoc;
            else delete global.document;
        }
    }

    console.log("小驴打卡 AI 等待页统一与 AbortSignal 取消回归测试全部通过。");
})().catch((err) => {
    console.error(err);
    process.exitCode = 1;
});
