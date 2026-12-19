/* T-1420 · R-A2 今日行动台测试：空态/待处理/完成/SKIP/quota/at-most/提醒计数/专注降级/
   排序确定性/截断，外加 render 接线与 i18n 结构守门。投影的事实输入由测试桩直接给定
   （事实判断归 model.ts，已有各自测试覆盖），本文件验证编排层语义本身。 */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const ts = require("typescript");

const root = path.join(__dirname, "..");
const compilerOptions = {target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS};
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "siyuan-today-dashboard-"));
fs.writeFileSync(path.join(dir, "today-dashboard.js"), ts.transpileModule(fs.readFileSync(path.join(root, "src", "features", "today-dashboard.ts"), "utf8"), {compilerOptions}).outputText);
const {buildTodayDashboard} = require(path.join(dir, "today-dashboard.js"));

const fact = (overrides = {}) => ({
    itemId: "item-1", name: "晨间阅读", icon: "book", completed: false, skippedToday: false,
    progress: 0, target: 1, unit: "次", ...overrides,
});

/* —— 1. 空态：无日程时无推荐动作、完成率 0 —— */
{
    const dashboard = buildTodayDashboard({today: "2026-09-24", items: [], attention: [], focus: {available: false}});
    assert.equal(dashboard.totals.scheduled, 0);
    assert.equal(dashboard.totals.completionRate, 0);
    assert.equal(dashboard.nextAction, undefined, "空日程不产生推荐动作");
    assert.equal(dashboard.sections.find((s) => s.id === "now").total, 0);
    assert.equal(dashboard.truncated, false);
}

/* —— 2. 待处理：due-today，nextAction 指向它 —— */
{
    const dashboard = buildTodayDashboard({today: "2026-09-24", items: [fact()], attention: [], focus: {available: true}});
    assert.equal(dashboard.totals.pending, 1);
    assert.equal(dashboard.nextAction.type, "record");
    assert.equal(dashboard.nextAction.itemId, "item-1");
    assert.equal(dashboard.nextAction.reasonCode, "due-today");
    const now = dashboard.sections.find((s) => s.id === "now");
    assert.equal(now.items[0].reasonCode, "due-today");
}

/* —— 3. 已完成：done 段 + completed-today；全部完成时 nextAction 转向回顾 —— */
{
    const dashboard = buildTodayDashboard({today: "2026-09-24", items: [fact({completed: true})], attention: [], focus: {available: true}});
    assert.equal(dashboard.totals.done, 1);
    assert.equal(dashboard.totals.completionRate, 100);
    const done = dashboard.sections.find((s) => s.id === "done");
    assert.equal(done.items[0].reasonCode, "completed-today");
    assert.equal(dashboard.nextAction.type, "review");
    assert.equal(dashboard.nextAction.reasonCode, "completed-today");
}

/* —— 4. SKIP：跳过是中性 deferred，不算完成也不算待办 —— */
{
    const dashboard = buildTodayDashboard({today: "2026-09-24", items: [fact({skippedToday: true})], attention: [], focus: {available: true}});
    assert.equal(dashboard.totals.skipped, 1);
    assert.equal(dashboard.totals.done, 0);
    assert.equal(dashboard.totals.pending, 0);
    const deferred = dashboard.sections.find((s) => s.id === "deferred");
    assert.equal(deferred.items[0].reasonCode, "skipped-today");
    assert.equal(dashboard.nextAction.type, "review", "只剩跳过项时不推荐再记录");
}

/* —— 5. quota：达标 quota-met，落后 quota-behind —— */
{
    const met = buildTodayDashboard({today: "2026-09-24", items: [fact({completed: true, quota: {contributed: 3, amount: 3}})], attention: [], focus: {available: true}});
    assert.equal(met.sections.find((s) => s.id === "done").items[0].reasonCode, "quota-met");
    const behind = buildTodayDashboard({today: "2026-09-24", items: [fact({completed: false, quota: {contributed: 1, amount: 3}})], attention: [], focus: {available: true}});
    assert.equal(behind.sections.find((s) => s.id === "now").items[0].reasonCode, "quota-behind");
    assert.equal(behind.nextAction.reasonCode, "quota-behind");
}

/* —— 6. at-most：干净日 actionable(at-most-clean)，破戒日置顶 breach —— */
{
    const clean = buildTodayDashboard({today: "2026-09-24", items: [fact({atMost: {breached: false}})], attention: [], focus: {available: true}});
    assert.equal(clean.totals.pending, 1);
    assert.equal(clean.sections.find((s) => s.id === "now").items[0].reasonCode, "at-most-clean");
    const breached = buildTodayDashboard({
        today: "2026-09-24",
        items: [fact({itemId: "a", name: "晨间阅读"}), fact({itemId: "b", name: "不刷手机", atMost: {breached: true}})],
        attention: [], focus: {available: true},
    });
    assert.equal(breached.totals.breached, 1);
    const now = breached.sections.find((s) => s.id === "now");
    assert.equal(now.items[0].state, "breach", "破戒项在 now 段置顶");
    assert.equal(now.items[0].reasonCode, "at-most-breach");
    assert.equal(breached.nextAction.itemId, "b", "破戒项优先成为推荐动作");
}

/* —— 7. 提醒计数：只计数，条目呈现留给 priority reminder 单一路径 —— */
{
    const dashboard = buildTodayDashboard({
        today: "2026-09-24", items: [fact()], attention: [
            {id: "overdue-1", title: "生日提醒", severity: "overdue", daysUntil: -2},
            {id: "today-1", title: "周报", severity: "today", daysUntil: 0},
        ], focus: {available: true},
    });
    assert.equal(dashboard.attentionCount, 2);
}

/* —— 8. 专注降级：提供方缺失 → focus-unavailable 且不抛错 —— */
{
    const missing = buildTodayDashboard({today: "2026-09-24", items: [], attention: [], focus: {available: false}});
    assert.equal(missing.focus.reasonCode, "focus-unavailable");
    assert.equal(missing.focus.available, false);
    const idle = buildTodayDashboard({today: "2026-09-24", items: [], attention: [], focus: {available: true, active: false}});
    assert.equal(idle.focus.reasonCode, "focus-idle");
    const active = buildTodayDashboard({today: "2026-09-24", items: [], attention: [], focus: {available: true, active: true}});
    assert.equal(active.focus.reasonCode, "focus-active");
}

/* —— 9. 排序确定性：同输入两次构建深度相等；状态序 breach<actionable<skipped<done，平局按名称 zh-CN → itemId —— */
{
    const input = {
        today: "2026-09-24",
        items: [
            fact({itemId: "x3", name: "散步", completed: true}),
            fact({itemId: "x1", name: "不刷手机", atMost: {breached: false}}),
            fact({itemId: "x2", name: "晨间阅读", skippedToday: true}),
            fact({itemId: "x0", name: "冥想", completed: true, quota: {contributed: 2, amount: 2}}),
        ],
        attention: [], focus: {available: true},
    };
    const first = buildTodayDashboard(input);
    const second = buildTodayDashboard(input);
    assert.deepEqual(first, second, "同一输入两次构建深度相等");
    assert.equal(first.sections.find((s) => s.id === "done").items[0].fact.itemId, "x0", "done 段名称 zh-CN 平局排序");
}

/* —— 10. 截断：超限截断并置 truncated，total 保留截断前数量 —— */
{
    const items = Array.from({length: 7}, (_, i) => fact({itemId: `item-${i}`, name: `项目${i}`}));
    const dashboard = buildTodayDashboard({today: "2026-09-24", items, attention: [], focus: {available: true}, limits: {maxPerSection: 3}});
    const now = dashboard.sections.find((s) => s.id === "now");
    assert.equal(now.items.length, 3);
    assert.equal(now.total, 7);
    assert.equal(now.truncated, true);
    assert.equal(dashboard.truncated, true);
    assert.equal(dashboard.totals.pending, 7, "totals 反映截断前真实数量");
}

/* —— 11. 最近漏卡：missedDate 随条目透出 —— */
{
    const dashboard = buildTodayDashboard({today: "2026-09-24", items: [fact({missedDate: "2026-09-21"})], attention: [], focus: {available: true}});
    assert.equal(dashboard.sections.find((s) => s.id === "now").items[0].missedDate, "2026-09-21");
}

/* —— 12. 接线守门：fragments 消费投影、摘要条 DOM、i18n 双语键 —— */
const fragmentsSource = fs.readFileSync(path.join(root, "src", "render", "fragments.ts"), "utf8");
/* T-1577 行动台收束：进度唯一归 overview，行动条只留下一步/跳过/专注；环视觉件退役零残留。 */
assert.ok(!fragmentsSource.includes("renderCompletionRing"), "行动台环视觉件已退役（进度唯一归 overview）");
assert.ok(!fragmentsSource.includes("today.consoleTotals") && !fragmentsSource.includes("today.consoleRingAria"), "重复进度文案键退役零残留");
assert.match(fragmentsSource, /lc-checkin__overview-ring/, "overview 大环为唯一进度展示");
assert.match(fragmentsSource, /buildTodayDashboard/, "今日视图必须消费 today-dashboard 投影");
assert.match(fragmentsSource, /data-today-dashboard/, "今日视图必须渲染行动台摘要条容器");
assert.match(fragmentsSource, /renderTodayDashboardStrip/, "摘要条渲染函数必须存在");
for (const key of ["today.consoleNextAria", "today.consoleNext", "today.consoleAllDone", "today.consoleSkipped", "today.consoleFocusMissing"]) {
    assert.match(fragmentsSource, new RegExp(key.replace(/\./, "\\.")), `fragments 使用 ${key}`);
}
const i18nSource = fs.readFileSync(path.join(root, "src", "i18n.ts"), "utf8");
for (const key of ["today.consoleNextAria", "today.consoleNext", "today.consoleAllDone", "today.consoleSkipped", "today.consoleFocusMissing"]) {
    const occurrences = i18nSource.split(`"${key}"`).length - 1;
    assert.ok(occurrences >= 2, `${key} 必须中英双语齐备（当前 ${occurrences} 处）`);
}
/* 纯度：投影模块不得依赖任何其它模块（零 import），不读取时钟。 */
const moduleSource = fs.readFileSync(path.join(root, "src", "features", "today-dashboard.ts"), "utf8");
assert.doesNotMatch(moduleSource, /^import /m, "投影模块保持零依赖");
assert.doesNotMatch(moduleSource.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/[^\n]*/g, ""), /Date\.now\(|new Date\(\)/, "禁止隐式时钟");

/* —— 13. P2-1 回归守门：移动端 Today 概览区无连击卡时单卡满宽、仅 has-streak 时双列 —— */
const polishSource = fs.readFileSync(path.join(root, "src", "ui", "polish.scss"), "utf8");
assert.match(
    polishSource,
    /@container lc5 \(min-width: 381px\) and \(max-width: 719px\)\s*\{[\s\S]*?\.lc-checkin\.lc-checkin--today \.lc-checkin__overview\.lc-checkin__overview--has-streak\s*\{\s*grid-template-columns:\s*minmax\(0,\s*1\.15fr\)\s+minmax\(0,\s*\.85fr\)\s*!important;/,
    "381px-719px 移动端概览双列比例必须限定在 .lc-checkin__overview--has-streak",
);
assert.match(
    polishSource,
    /@container lc5 \(max-width: 380px\)\s*\{[\s\S]*?\.lc-checkin\.lc-checkin--today \.lc-checkin__overview\.lc-checkin__overview--has-streak\s*\{\s*grid-template-columns:\s*minmax\(0,\s*1\.15fr\)\s+minmax\(0,\s*\.85fr\)\s*!important;/,
    "<=380px 移动端概览双列比例必须限定在 .lc-checkin__overview--has-streak",
);
assert.doesNotMatch(
    polishSource,
    /\.lc-checkin\.lc-checkin--today \.lc-checkin__overview\s*\{\s*grid-template-columns:/,
    "polish.scss 不得无条件覆盖 .lc-checkin__overview 网格列数（否则无连击卡时单卡无法满宽）",
);

/* —— 14. A-CK-01 / 打卡-02：hero「下一步」去重升级——
   下一步任务已作为首屏卡片可见时，不再渲染重复 hero（同一任务只出现一次）；
   首卡被折叠/隐藏时仍保留 hero CTA。渲染走真实生产 fragments/model/i18n。 —— */
const productionModules = new Map();
function loadProduction(relative) {
    const filename = path.resolve(root, "src", relative);
    if (productionModules.has(filename)) return productionModules.get(filename).exports;
    const module = {exports: {}};
    productionModules.set(filename, module);
    const code = ts.transpileModule(fs.readFileSync(filename, "utf8"), {compilerOptions}).outputText;
    const localRequire = name => {
        assert.ok(name.startsWith("."), `render fixture only loads local production dependencies: ${name}`);
        const next = path.resolve(path.dirname(filename), `${name}.ts`);
        return loadProduction(path.relative(path.join(root, "src"), next));
    };
    new Function("require", "exports", "module", code)(localRequire, module.exports, module);
    return module.exports;
}
const productionModel = loadProduction("model.ts");
const productionShared = loadProduction("shared.ts");
productionShared.currentCalendarDate = () => new Date(2026, 9, 6, 12);
const {renderTodayView} = loadProduction("render/fragments.ts");
const makeTodayItem = (id, sortOrder, extra = {}) => ({
    id, name: extra.name || id, icon: "✓", kind: "binary", target: 1, unit: "次", schedule: {type: "daily"},
    createdAt: "2026-10-01T00:00:00.000Z", createdDate: "2026-10-01", sortOrder, ...extra,
});
function renderTodayFixture(items, options = {}) {
    const store = productionModel.normalizeStore({version: 3, items, events: options.events || []});
    const html = renderTodayView({
        store, occasionStore: {version: 1, occasions: []}, currentStreaks: new Map(),
        bulkMode: false, bulkSelected: new Set(), todaySortMode: "manual", todayGroupMode: "none",
        collapsedTodayGroups: new Set(), completedCollapsed: false, pendingOnly: false, todayQuery: "",
        weekStripVisible: false, saveState: "idle", supportsCustomTab: false, appearance: "light",
        reducedMotion: true, bestStreakValue: 0, quickEntryNlp: false, ...options,
    });
    const match = html.match(/<section[^>]*data-today-dashboard[\s\S]*?<\/section>/);
    return {html, hero: match?.[0] || ""};
}
{
    const {html, hero} = renderTodayFixture([
        makeTodayItem("first", 1, {name: "First Task"}),
        makeTodayItem("second", 2, {name: "Second Task"}),
    ], {bestStreakValue: 5, bestStreakItem: makeTodayItem("first", 1, {name: "First Task"})});
    assert.equal(hero, "", "task visible in the list no longer renders a duplicate next-hero");
    assert.doesNotMatch(html, /lc-checkin__next-hero-title/, "no duplicated next-action task title");
    assert.doesNotMatch(html, /data-hero-record|data-hero-scroll/, "no duplicated hero CTA for a visible task");
    assert.match(html, /data-item-id="first"[\s\S]*?data-action="record"/, "the first card keeps its own record CTA");
    assert.doesNotMatch(html, /lc-checkin__overview-streak-name/, "overview streak no longer repeats a task name");
    assert.doesNotMatch(html, /data-priority-reminder/, "pending tasks already in the list are not repeated as priority reminders");
    const mobile = renderTodayFixture([makeTodayItem("first", 1), makeTodayItem("second", 2)], {isMobile: true});
    assert.equal(mobile.hero, "", "mobile also omits the duplicate next-hero");
    assert.doesNotMatch(mobile.html, /data-hero-record|data-hero-scroll/);
}
{
    const priorityFirst = renderTodayFixture([
        makeTodayItem("b-high", 1, {name: "B", priority: "high"}),
        makeTodayItem("a-low", 2, {name: "A", priority: "low"}),
    ], {todaySortMode: "priority"});
    assert.equal(priorityFirst.hero, "", "next action visible anywhere in the list also omits the duplicate hero");
    assert.doesNotMatch(priorityFirst.html, /data-hero-record="a-low"/);
}
{
    const collapsed = renderTodayFixture([makeTodayItem("first", 1)], {collapsedTodayGroups: new Set(["none:__all__"])});
    assert.match(collapsed.hero, /data-hero-record="first"/, "collapsed list leaves the hero CTA available");
    assert.match(collapsed.hero, /lc-checkin__next-hero-title/, "hidden task keeps its next-action title in the hero");
}
{
    const groupedAhead = renderTodayFixture([
        makeTodayItem("manual-first", 1, {group: "Zeta"}),
        makeTodayItem("group-first", 2, {group: "Alpha"}),
    ], {todayGroupMode: "group"});
    assert.equal(groupedAhead.hero, "", "group ordering still suppresses hero when the next task card is visible");
    const sameGroup = renderTodayFixture([
        makeTodayItem("manual-first", 1, {group: "Alpha"}),
        makeTodayItem("second", 2, {group: "Alpha"}),
    ], {todayGroupMode: "group"});
    assert.equal(sameGroup.hero, "", "visible grouped cards do not duplicate the next task in a hero");
}
assert.doesNotMatch(fragmentsSource, /nextItemOnFirstCard/, "legacy hero scroll-anchor duplication path removed");
assert.ok((i18nSource.split('"today.heroLocate"').length - 1) >= 2, "today.heroLocate must exist in zh-CN and en-US");

/* —— 15. A-CK-02：今日页次级说明字号统一 >=12px（桌面与移动同一来源） —— */
const UI = path.join(root, "src", "ui");
const readUi = (relative) => fs.readFileSync(path.join(UI, relative), "utf8");
const workbenchScss = readUi("workbench.scss");
for (const selector of ["lc-checkin__overview-label", "lc-checkin__overview-caption", "lc-checkin__next-hero-eyebrow"]) {
    const rule = new RegExp(`\\.${selector}\\s*\\{[^}]*font-size:\\s*([0-9.]+)px;`).exec(workbenchScss);
    assert.ok(rule, `${selector} rule present`);
    assert.ok(Number(rule[1]) >= 12, `${selector} must be >=12px, got ${rule[1]}px`);
}
assert.match(readUi("components/_editor.scss"), /\.lc-checkin__week-load summary small[^{]*\{[^}]*font-size:\s*12px;/, "today.weekLoadHint must be >=12px");
const baseScss = fs.readFileSync(path.join(UI, "components/_base.scss"), "utf8");
assert.match(baseScss, /\.lc-checkin__week-load-head span\s*\{[^}]*font-size:\s*12px;/, "week-load weekday labels must be >=12px");
assert.match(baseScss, /\.lc-checkin__week-load-row \.lc-checkin__text-button\s*\{[^}]*font-size:\s*12px;/, "week-load row names must be >=12px");
assert.match(baseScss, /\.lc-checkin__week-load-quota-title\s*\{[^}]*font-size:\s*12px;/, "week-load quota title must be >=12px");
const todayScssAll = readUi("components/_today.scss");
assert.match(todayScssAll, /\.lc-checkin--today \.lc-checkin__section-toggle \.lc-checkin__chevron\s*\{[^}]*font-size:\s*12px;/, "section chevron must be >=12px");
assert.match(todayScssAll, /\.lc-checkin--today \.lc-checkin__day-chip small\s*\{[^}]*font-size:\s*12px;/, "day-chip caption must be >=12px");
assert.match(todayScssAll, /\.lc-checkin--today \.lc-checkin__group-header em\s*\{[^}]*font-size:\s*12px;/, "group count must be >=12px");
assert.match(todayScssAll, /\.lc-checkin--today \.lc-checkin__section-count\s*\{[^}]*font-size:\s*12px;/, "section count must be >=12px");
assert.match(todayScssAll, /\.lc-checkin--today \.lc-checkin__all-done\s*\{[^}]*font-size:\s*12px;/, "all-done caption must be >=12px");

console.log("today-dashboard tests passed: 空态/待处理/完成/SKIP/quota/at-most/提醒/专注降级/确定性/截断/接线守门/hero去重/12px基线 全部通过");
