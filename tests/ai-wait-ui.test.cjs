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

    console.log("小驴打卡 AI 等待页统一与 AbortSignal 取消回归测试全部通过。");
})().catch((err) => {
    console.error(err);
    process.exitCode = 1;
});
