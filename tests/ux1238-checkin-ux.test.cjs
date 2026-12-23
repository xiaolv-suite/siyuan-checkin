"use strict";
// 2026.12.38 打卡体验首包：CI-UX-03（P0 复现红→绿）与 U 项 CI-UX-06 / CI-UX-08 回归。
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const ts = require("typescript");
const vm = require("node:vm");

const root = path.join(__dirname, "..");
const srcDir = path.join(root, "src");
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "siyuan-ux1238-checkin-"));
const compilerOptions = {target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS};

const transpiled = new Set();
function transpileTree(relPath) {
    const key = relPath.replace(/\\/g, "/");
    if (transpiled.has(key)) return;
    transpiled.add(key);
    const full = path.join(srcDir, key);
    if (!fs.existsSync(full)) return;
    const raw = fs.readFileSync(full, "utf8");
    const outPath = path.join(tmpDir, key.replace(/\.ts$/, ".js"));
    fs.mkdirSync(path.dirname(outPath), {recursive: true});
    const depth = key.split("/").length - 1;
    const stubPrefix = depth ? "../".repeat(depth) : "./";
    const rewritten = raw
        .replace(/from "siyuan"/g, `from ${JSON.stringify(stubPrefix + "siyuan-stub.js")}`)
        .replace(/import\s+"\.[^"]+\.scss";?/g, "")
        .replace(/from "\.\/lv-notice-kit"/g, `from ${JSON.stringify(stubPrefix + "lv-kit-stub.js")}`)
        .replace(/from "\.\.\/render\/lv-notice-kit"/g, `from ${JSON.stringify(stubPrefix + "lv-kit-stub.js")}`);
    fs.writeFileSync(outPath, ts.transpileModule(rewritten, {compilerOptions}).outputText);
    const imports = raw.match(/from "(\.[^"]+)"/g) || [];
    for (const m of imports) {
        const spec = m.slice(6, -1);
        if (spec.endsWith(".scss") || spec.includes("lv-notice-kit")) continue;
        const base = path.posix.join(path.posix.dirname(key), spec);
        for (const cand of [`${base}.ts`, path.posix.join(base, "index.ts")]) {
            if (fs.existsSync(path.join(srcDir, cand))) transpileTree(cand);
        }
    }
}
fs.writeFileSync(path.join(tmpDir, "siyuan-stub.js"), "module.exports = {showMessage: () => {}, openTab: async () => {}};\n");
fs.writeFileSync(path.join(tmpDir, "lv-kit-stub.js"), "module.exports = {lvNotify: {inline() {}, capsule() {}, card() { return ''; }, silent() {}}, lvSurfaceStack: {push() { return () => {}; }, top() { return undefined; }}, bindVisualViewportInset() { return () => {}; }};\n");
for (const entry of ["model.ts", "rules.ts", "render/review.ts", "charts.ts"]) transpileTree(entry);
const model = require(path.join(tmpDir, "model.js"));
const reviewRender = require(path.join(tmpDir, "render", "review.js"));

function makeReviewFixture() {
    const store = model.createDefaultStore();
    store.items = [model.normalizeItem({
        id: "read", name: "阅读", icon: "📖", kind: "binary", target: 1, unit: "次",
        schedule: {type: "daily"}, createdAt: "2026-12-01T00:00:00.000Z", updatedAt: "2026-12-01T00:00:00.000Z", createdDate: "2026-12-01",
    })];
    store.events = [{
        id: "note-event", itemId: "read", occurredAt: "2026-12-20T09:00:00.000Z", localDate: "2026-12-20",
        value: 1, unit: "次", source: "manual", note: "原始备注",
    }];
    const snap = require(path.join(tmpDir, "charts.js")).buildAnalyticsSnapshot(store, new Date(2026, 11, 20, 12));
    return {
        store, occasionStore: {version: 1, occasions: []}, analyticsSnapshot: snap,
        summaryRange: "week", reviewWorkspace: "records", reviewProjectPage: 0, reviewProjectOrder: "attention",
        reviewTrend: "weekly", reviewStrengthItemId: "", reviewAssistantGoal: "summary", heatmapYearOffset: 0,
        historyMonth: new Date(2026, 11, 1, 12), selectedHistoryDate: "2026-12-20", historyScope: "day",
        historyQuery: "", historySource: "all", historyOrder: "newest", historyItemId: "", historyPage: 0,
        historyBatchSelected: new Set(), reviewFoldSections: new Set(), reviewFoldTouched: false,
        reportSections: {events: true, completion: true, items: true, baseline: true, highlights: true, deviations: true},
        reportSource: "manual", appearance: "light", streakFreezePeriods: [],
    };
}

(async () => {
    // 1) 渲染层：重新打开编辑器必须回填 historyNoteDrafts 中的草稿（旧代码忽略草稿只回填已保存 note）。
    const ctx = makeReviewFixture();
    const html = reviewRender.renderReviewView({
        ...ctx,
        editingHistoryNoteId: "note-event",
        historyNoteDrafts: {"note-event": "未保存草稿一\n第二行"},
    });
    assert.ok(html.includes(">未保存草稿一\n第二行</textarea>") || html.includes(">未保存草稿一\n第二行</TEXTAREA>"),
        "重新打开备注编辑器必须回填未保存草稿");

    // 2) 绑定层：输入即写草稿（不落盘）；切换筛选后草稿仍在；保存成功清除草稿并仅落盘一次。
    const ts2 = (file, globals = {}, imports = {}) => {
        const exports = {};
        const code = ts.transpileModule(fs.readFileSync(file, "utf8"), {compilerOptions}).outputText;
        vm.runInNewContext(code, {exports, require: (name) => imports[name] || {}, ...globals}, {filename: file});
        return exports;
    };
    const reviewAssistantStub = {buildAiReviewPrompt: () => "", buildReviewPrompt: () => ""};
    const timers = new Map();
    const animationFrames = [];
    let nextTimer = 1;
    let focused;
    class Element {
        constructor(dataset = {}, tagName = "BUTTON") {
            this.dataset = dataset;
            this.tagName = tagName;
            this.isConnected = true;
            this.handlers = new Map();
            this.value = "";
            this.scrollTop = 0;
        }
        addEventListener(name, callback) { this.handlers.set(name, callback); }
        fire(name) { this.handlers.get(name)?.({currentTarget: this, preventDefault() {}, stopPropagation() {}}); }
        focus() { focused = this; }
        select() { this.selected = true; }
        setAttribute(name, value) { (this.attributes ||= {})[name] = value; }
        removeAttribute(name) { delete this.attributes?.[name]; }
        scrollIntoView() {}
        setSelectionRange(start, end) { this.selection = [start, end]; }
        getBoundingClientRect() { return {top: 100, height: 44}; }
    }
    class Details extends Element {
        constructor(id, open, lazy) {
            super({reviewFold: id, reviewLazy: String(lazy)}, "DETAILS");
            this.open = open;
            this.summary = new Element({}, "SUMMARY");
        }
    }
    const messages = [];
    const imports = {
        "../ui/responsive-charts": {bindResponsiveCharts() {}},
        "../i18n": {t: (key) => key},
        "../model": {
            dateKey: () => "2026-12-20",
            getActiveItemById: (store, id) => store.items.find((entry) => entry.id === id),
            getEventById: (store, id) => store.events.find((entry) => entry.id === id),
            getItemById: (store, id) => store.items.find((entry) => entry.id === id),
            isScheduledToday: () => true,
            updateEventNote: (store, id, note) => store.events.find((entry) => entry.id === id)?.note === note ? store
                : {...store, events: store.events.map((entry) => entry.id === id ? {...entry, note} : entry)},
            removeEvents: (store, removed) => ({...store, events: store.events.filter((entry) => !removed.some((event) => event.id === entry.id))}),
        },
        "../shared": {isValidLocalDateInput: (value) => /^\d{4}-\d{2}-\d{2}$/.test(value), captureActionMoment: () => ({occurredAt: "2026-12-20T08:00:00.000Z"}), currentCalendarDate: () => new Date(2026, 11, 20), escapeHtml: (value) => String(value)},
        "../analytics": {buildCustomSummaryContext: (store, range) => ({startDate: range.startDate, endDate: range.endDate}), buildSummaryContext: () => ({startDate: "2026-12-14", endDate: "2026-12-20"})},
        "../features/review-assistant": reviewAssistantStub,
        "../features/report": {buildWeeklyReportMarkdown: () => ""},
        "../features/review-comparison": {buildReviewComparison: () => ({}), getPreviousReviewRange: () => ({})},
        "../features/suggestion-workflow": {createSuggestionWorkflow: () => ({})},
        "../view-preferences": {REPORT_SOURCE_VALUES: []},
        "../date-keys": {daysBetweenHalfOpen: () => 0},
        "../agent-suggestions": {buildSuggestionChange: () => ({}), createSuggestionEnvelope: () => ({})},
        "../features/a11y-focus-announcer": {evaluateModalKeydown: () => undefined},
        "./page-shell": {readSurfaceContext: () => ({page: "review"})},
        "./lv-notice-kit": {lvNotify: {inline: () => {}, capsule: () => {}, card: () => "", silent: () => {}}, lvSurfaceStack: {push: () => () => {}, top: () => undefined}, bindVisualViewportInset: () => () => {}},
        "./notice": {showMessage: (m) => messages.push(m), openPromptDialog: async () => ({}), openConfirmDialog: async () => true},
        "siyuan": {showMessage: (m) => messages.push(m), Dialog: class {}},
    };
    const {bindPageNavigationHandlers} = ts2(path.join(srcDir, "render", "bind-page-navigation.ts"), {
        navigator: {clipboard: {writeText: async () => {}}},
        window: {
            requestAnimationFrame(callback) { animationFrames.push(callback); return animationFrames.length; },
            setTimeout(callback) { const id = nextTimer++; timers.set(id, callback); return id; },
            clearTimeout(id) { timers.delete(id); },
        },
        CSS: {escape: (value) => value},
        HTMLDetailsElement: Details,
        FormData: class { constructor(form) { this.form = form; } get(key) { return this.form[key]; } },
    }, imports);

    let nodes = [];
    let surface;
    let rhythm;
    let folds;
    const rootEl = {
        isConnected: true,
        ownerDocument: {get activeElement() { return focused; }},
        querySelectorAll(selector) {
            if (selector === "details[data-review-fold]") return folds || [];
            const attr = selector.match(/^\[data-([a-z-]+)(?:=["']([^"']*)["'])?\]$/);
            if (!attr) return [];
            const key = attr[1].replace(/-([a-z])/g, (_, c) => c.toUpperCase());
            return nodes.filter((node) => key in node.dataset && (attr[2] === undefined || node.dataset[key] === attr[2]));
        },
        querySelector(selector) {
            if (selector === ".lc-checkin--review") return surface;
            if (selector === ".review-rhythm-days") return rhythm;
            if (selector.includes("data-review-fold") && selector.endsWith(" > summary")) {
                const id = selector.match(/data-review-fold="([^"]+)"/)?.[1];
                return folds?.find((fold) => fold.dataset.reviewFold === id)?.summary || null;
            }
            const attr = selector.match(/^(?:select)?\[data-([a-z-]+)(?:=["']([^"']*)["'])?\](?::not\(\[disabled\]\))?$/);
            if (!attr) return null;
            const key = attr[1].replace(/-([a-z])/g, (_, c) => c.toUpperCase());
            return nodes.find((node) => key in node.dataset && (attr[2] === undefined || node.dataset[key] === attr[2])) || null;
        },
    };
    const persisted = [];
    let pendingMutation;
    const host = {
        currentPage: "review", reviewWorkspace: "overview", reviewFoldSections: new Set(), reviewFoldTouched: false,
        historyScope: "period", historyItemId: "", historyPage: 0, historyQuery: "", historySource: "all", historyOrder: "newest",
        reviewProjectPage: 0, reviewProjectOrder: "attention", reviewTrend: "weekly", reviewStrengthItemId: "", reviewAssistantGoal: "summary",
        summaryRange: "week", summaryRequestId: 0, reportSections: {}, heatmapYearOffset: 0,
        store: {items: [{id: "read", name: "阅读"}], events: [{id: "note-event", itemId: "read", note: "原始备注", occurredAt: "2026-12-20T09:00:00.000Z"}]},
        editingHistoryNoteId: undefined,
        bindDialogClose() {}, bindMobileNav() {}, renderCount: 0,
        persistViewPreferences() { return Promise.resolve(); },
        applyPreference(mutate) { mutate(); }, applyPreferenceMutation(mutate) { mutate(); },
        persist: async () => { persisted.push(host.store.events.find((e) => e.id === "note-event")?.note); },
        invalidateSummary() {}, broadcast() {}, renderBackgroundUpdate() {},
        enqueueMutation(op) { pendingMutation = op(); return pendingMutation; },
        changeHistoryMonth() {}, showArchived() {}, showOccasions() {}, showMore() {}, showToday() {}, showReview() {},
        showInsights() {}, showEditor() {}, jumpToHistoryDate() {}, exportInsightRecordsCsv() {},
        render() {
            this.renderCount++;
            surface = new Element({}, "DIV");
            rhythm = new Element({}, "DIV");
            Object.assign(rhythm, {clientWidth: 280, scrollWidth: 700, scrollLeft: 0});
            folds = ["compare", "report"].map((id) => new Details(id, false, true));
            nodes = [
                new Element({historySource: "all"}, "SELECT"),
                new Element({historyOrder: "newest"}, "SELECT"),
                new Element({historyScope: "day"}),
                new Element({reviewWorkspace: "records"}),
                new Element({editHistoryEventId: "note-event"}),
                new Element({historyEventId: "note-event"}),
                new Element({historyNoteInput: "note-event"}, "TEXTAREA"),
                new Element({saveHistoryNoteId: "note-event"}),
            ];
            bindPageNavigationHandlers(rootEl, host);
        },
    };
    const control = (key, value) => nodes.find((node) => key in node.dataset && (value === undefined || node.dataset[key] === value));
    host.render();

    // 打开备注编辑（输入框为 render 出的 textarea）
    control("editHistoryEventId").fire("click");
    assert.equal(host.editingHistoryNoteId, "note-event", "点击编辑应打开备注编辑器");
    const noteInput = control("historyNoteInput");
    assert.ok(noteInput, "编辑器应渲染备注输入框");
    noteInput.value = "未保存草稿一\n第二行";
    noteInput.fire("input");
    assert.equal(host.historyNoteDrafts?.["note-event"], "未保存草稿一\n第二行", "输入时应按 eventId 记录会话草稿");
    assert.equal(persisted.length, 0, "记录草稿不得触发持久化写入");

    // 切换筛选（source）→ 旧代码此处重绘后草稿丢失
    const sourceSelect = control("historySource");
    sourceSelect.value = "api";
    sourceSelect.fire("change");
    assert.equal(host.historySource, "api");
    assert.equal(host.historyNoteDrafts?.["note-event"], "未保存草稿一\n第二行", "切换筛选不得丢弃未保存备注草稿");
    assert.equal(persisted.length, 0);

    // 切回全部并重新打开编辑，草稿仍在
    const sourceSelect2 = control("historySource");
    sourceSelect2.value = "all";
    sourceSelect2.fire("change");
    control("editHistoryEventId").fire("click");
    assert.equal(host.historyNoteDrafts?.["note-event"], "未保存草稿一\n第二行");
    const noteInput2 = control("historyNoteInput");
    noteInput2.value = "已保存备注";
    noteInput2.fire("input");
    // 保存成功：写盘一次、清除草稿、关闭编辑
    control("saveHistoryNoteId").fire("click");
    await pendingMutation;
    assert.equal(host.store.events[0].note, "已保存备注", "保存应更新事件备注");
    assert.deepEqual(persisted, ["已保存备注"], "保存仅落盘一次");
    assert.equal(host.historyNoteDrafts?.["note-event"], undefined, "保存成功后必须清除该 eventId 草稿");
    assert.equal(host.editingHistoryNoteId, undefined, "保存成功后关闭编辑器");
    console.log("ok - CI-UX-03 P0: 回顾备注草稿按 eventId 会话态保留，保存成功清草稿且不额外落盘");
})().catch((error) => { console.error(error); process.exit(1); });
