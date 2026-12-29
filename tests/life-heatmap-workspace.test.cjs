const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const vm = require("node:vm");
const ts = require("typescript");

process.env.TZ = "Asia/Shanghai";

// 1. 源码静态结构与类型声明契约
const analyticsSrc = fs.readFileSync(path.join(__dirname, "..", "src", "analytics.ts"), "utf8");
assert.match(analyticsSrc, /export interface MultiYearCalendarAggregate/, "analytics.ts must export MultiYearCalendarAggregate");
assert.match(analyticsSrc, /export function buildMultiYearCalendarAggregate/, "analytics.ts must export buildMultiYearCalendarAggregate");

const reviewSrc = fs.readFileSync(path.join(__dirname, "..", "src", "render", "review.ts"), "utf8");
assert.match(reviewSrc, /"lifeHeatmap"/, "review.ts ReviewViewContext must accept lifeHeatmap");
assert.match(reviewSrc, /renderLifeHeatmapWorkspace/, "review.ts must define renderLifeHeatmapWorkspace");
assert.match(reviewSrc, /lc-checkin__life-heatmap-container/, "review.ts must render life-heatmap container");
assert.match(reviewSrc, /lc-checkin__life-stats/, "review.ts must render life-stats KPI dashboard");

const navSrc = fs.readFileSync(path.join(__dirname, "..", "src", "render", "bind-page-navigation.ts"), "utf8");
assert.match(navSrc, /workspace === "lifeHeatmap"/, "bind-page-navigation.ts must whitelist lifeHeatmap in review-workspace click dispatcher");

const i18nSrc = require("./i18n-dictionary-source.cjs")();
assert.match(i18nSrc, /"review\.workspace\.lifeHeatmap": "人生热力图"/, "i18n.ts must define zh-CN label for lifeHeatmap");
assert.match(i18nSrc, /"review\.workspace\.lifeHeatmap": "Life Heatmap"/, "i18n.ts must define en-US label for lifeHeatmap");

// 2. 真实渲染与交互回归验证（分组/单项目 KPI 对齐、周视图定量/i18n tooltip、药丸 asOf 口径、当日透视超 8 条截断提示）
const sourceRoot = path.join(__dirname, "..", "src");
const outputRoot = fs.mkdtempSync(path.join(os.tmpdir(), "siyuan-life-heatmap-"));
const compiled = new Set();

function compile(relative) {
    const filename = path.resolve(sourceRoot, relative);
    if (compiled.has(filename)) return;
    compiled.add(filename);
    const output = ts.transpileModule(fs.readFileSync(filename, "utf8"), {
        compilerOptions: {target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS},
    }).outputText.replace(/^require\("[^"]+\.scss"\);\s*$/gm, "");
    const target = path.join(outputRoot, path.relative(sourceRoot, filename).replace(/\.ts$/, ".js"));
    fs.mkdirSync(path.dirname(target), {recursive: true});
    fs.writeFileSync(target, output);
    for (const [, request] of output.matchAll(/require\("(\.[^"]+)"\)/g)) {
        if (request.endsWith(".scss")) continue;
        compile(path.relative(sourceRoot, path.resolve(path.dirname(filename), `${request}.ts`)));
    }
}

compile("render/review.ts");
const {renderReviewView} = require(path.join(outputRoot, "render/review.js"));
const model = require(path.join(outputRoot, "model.js"));
const charts = require(path.join(outputRoot, "charts.js"));
const {t, setPluginLanguage} = require(path.join(outputRoot, "i18n.js"));
const {formatNumber} = require(path.join(outputRoot, "shared.js"));

setPluginLanguage("zh-CN");

const mkItem = (overrides) => model.normalizeItem({
    id: "item-default",
    name: "默认习惯",
    icon: "✓",
    kind: "count",
    target: 1,
    unit: "次",
    schedule: {type: "daily"},
    createdAt: "2025-01-01T00:00:00.000Z",
    updatedAt: "2025-01-01T00:00:00.000Z",
    createdDate: "2025-01-01",
    ...overrides,
});

const itemRun = mkItem({id: "item-run", name: "晨跑", group: "健康", kind: "binary", target: 1, unit: "次"});
const itemWater = mkItem({id: "item-water", name: "喝水", group: "健康", kind: "quantity", target: 2000, unit: "ml"});
const itemRead = mkItem({id: "item-read", name: "阅读", group: "学习", kind: "count", target: 1, unit: "次"});

const store = model.createDefaultStore();
store.items = [itemRun, itemWater, itemRead];
store.events = [
    // 健康组：2026 共 5 条非跳过 + 1 条跳过；2025 有 1 条
    {id: "run-2025", itemId: "item-run", localDate: "2025-11-01", occurredAt: "2025-11-01T08:00:00.000Z", value: 1, unit: "次", source: "manual"},
    {id: "run-1", itemId: "item-run", localDate: "2026-09-18", occurredAt: "2026-09-18T08:00:00.000Z", value: 1, unit: "次", source: "manual"},
    {id: "run-2", itemId: "item-run", localDate: "2026-09-19", occurredAt: "2026-09-19T08:00:00.000Z", value: 1, unit: "次", source: "manual"},
    {id: "run-3", itemId: "item-run", localDate: "2026-09-20", occurredAt: "2026-09-20T08:00:00.000Z", value: 1, unit: "次", source: "manual"},
    {id: "water-1", itemId: "item-water", localDate: "2026-09-18", occurredAt: "2026-09-18T09:00:00.000Z", value: 500, unit: "ml", source: "manual"},
    {id: "water-2", itemId: "item-water", localDate: "2026-09-18", occurredAt: "2026-09-18T14:00:00.000Z", value: 1000, unit: "ml", source: "manual", note: "补水"},
    {id: "water-skip", itemId: "item-water", localDate: "2026-09-19", occurredAt: "2026-09-19T09:00:00.000Z", value: 0, unit: "ml", kind: "skip", source: "manual"},
    // 学习组：2026 共 38 条（让周均统计显式拉高，与健康组形成明显差异）
    ...Array.from({length: 38}, (_, idx) => {
        const day = String(1 + (idx % 20)).padStart(2, "0");
        return {
            id: `read-${idx}`,
            itemId: "item-read",
            localDate: `2026-09-${day}`,
            occurredAt: `2026-09-${day}T10:${String(idx % 60).padStart(2, "0")}:00.000Z`,
            value: 1,
            unit: "次",
            source: "manual",
        };
    }),
];

const asOf = new Date(2026, 8, 20, 12);
const snapshot = charts.buildAnalyticsSnapshot(store, asOf);
const baseCtx = {
    store,
    occasionStore: {version: 1, occasions: []},
    appearance: "light",
    historyMonth: new Date(2026, 8, 1),
    selectedHistoryDate: "2026-09-20",
    historyQuery: "",
    historySource: "all",
    historyOrder: "newest",
    heatmapYearOffset: 0,
    reviewWorkspace: "lifeHeatmap",
    reviewFoldSections: new Set(),
    reviewFoldTouched: false,
    summaryRange: "week",
    reportSections: {events: true, completion: true, items: true, baseline: true, highlights: true},
    reportSource: "",
    projectDrafts: [],
    summaryRefreshing: false,
    summaryProvidersCount: 0,
    reminderFilter: "all",
    reminderUserActions: [],
    analyticsSnapshot: snapshot,
};

const extractKpiValues = (html) =>
    [...html.matchAll(/<span class="lc-checkin__bento-val">([\s\S]*?)<\/span>/g)].map((m) =>
        m[1].replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim()
    );

// 2.1 未过滤 vs 分组过滤 vs 单项目过滤：年/周 KPI 卡严格对齐过滤口径
const globalYearKpis = extractKpiValues(renderReviewView({...baseCtx, heatmapGranularity: "year"}));
assert.deepEqual(globalYearKpis, ["44", "21 天", "20 天", "43"], "未过滤按年 KPI 应统计全局 44 条总打卡与 21 个活跃天与 2026 年 43 条");

const groupYearKpis = extractKpiValues(renderReviewView({...baseCtx, heatmapGranularity: "year", analysisFilterGroupId: "健康"}));
assert.deepEqual(groupYearKpis, ["6", "4 天", "3 天", "5"], "分组过滤按年 KPI 必须仅统计「健康」组（6 条总计，2026 年 5 条）");

const groupWeekKpis = extractKpiValues(renderReviewView({...baseCtx, heatmapGranularity: "week", analysisFilterGroupId: "健康"}));
const globalWeekKpis = extractKpiValues(renderReviewView({...baseCtx, heatmapGranularity: "week"}));
assert.equal(globalWeekKpis[3], "1 条/周", "全局 43/38 周均约为 1 条/周");
assert.equal(groupWeekKpis[3], "0 条/周", "分组过滤 5/38 周均应为 0 条/周而非全局值");

const singleWaterYearKpis = extractKpiValues(renderReviewView({...baseCtx, heatmapGranularity: "year", analysisFilterItemId: "item-water"}));
assert.deepEqual(singleWaterYearKpis, ["2", "1 天", "1 天", "2"], "单项目过滤按年 KPI 必须仅统计喝水 2 条/1 天");

const singleWaterWeekKpis = extractKpiValues(renderReviewView({...baseCtx, heatmapGranularity: "week", analysisFilterItemId: "item-water"}));
assert.equal(singleWaterWeekKpis[3], "0 条/周", "单项目过滤按周 KPI 必须基于当前项目事件计算");

// 2.2 renderWeekGrid 日格 title 国际化 + 定量单项目展示真实 value/target
setPluginLanguage("zh-CN");
const quantWeekZh = renderReviewView({...baseCtx, heatmapGranularity: "week", analysisFilterItemId: "item-water"});
const expectedQuantZhTitle = `${t("review.quantHeatmapDay", {date: "2026-09-18", value: formatNumber(1500), target: formatNumber(2000), unit: "ml", pct: 75})} · 补水`;
assert.match(quantWeekZh, new RegExp(`data-heatmap-date="2026-09-18"[^>]*title="${expectedQuantZhTitle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}"`),
    "定量单项目周视图 tooltip 应展示真实 value/target (1500/2000 ml)");
assert.match(quantWeekZh, /data-heatmap-date="2026-09-19"[^>]*title="2026-09-19：跳过"/,
    "周视图跳过日格应使用 i18n heat.dayTitleSkip 文案");

setPluginLanguage("en-US");
const allWeekEn = renderReviewView({...baseCtx, heatmapGranularity: "week", analysisFilterGroupId: "健康"});
assert.match(allWeekEn, /data-heatmap-date="2026-09-18"[^>]*title="2026-09-18: 3 records"/,
    "英文界面周视图日格 title 应使用 en-US i18n 文案而非硬编码中文");
assert.match(allWeekEn, /data-heatmap-date="2026-09-19"[^>]*title="2026-09-19: 1 records"/,
    "英文界面周视图同日有完成也有跳过时仍按完成记录数展示 i18n 文案");
const quantWeekEn = renderReviewView({...baseCtx, heatmapGranularity: "week", analysisFilterItemId: "item-water"});
const expectedQuantEnTitle = `${t("review.quantHeatmapDay", {date: "2026-09-18", value: formatNumber(1500), target: formatNumber(2000), unit: "ml", pct: 75})} · 补水`;
assert.ok(quantWeekEn.includes(`title="${expectedQuantEnTitle}"`), "英文界面定量周视图 tooltip 应使用 review.quantHeatmapDay");
assert.match(quantWeekEn, /data-heatmap-date="2026-09-19"[^>]*title="2026-09-19: skipped"/,
    "英文界面周视图纯跳过日格 title 应使用 en-US i18n 文案");
setPluginLanguage("zh-CN");

// 2.2b 年度/月/周热力图 roving tabindex：整网格仅 1 个 Tab 停靠点，其余 -1
const rovingStats = (html) => {
    const cells = [...html.matchAll(/<[^>]*data-heatmap-date="[^"]+"[^>]*>/g)].map((m) => m[0]);
    return {
        cells: cells.length,
        tab0: cells.filter((tag) => /tabindex="0"/.test(tag)).length,
        neg1: cells.filter((tag) => /tabindex="-1"/.test(tag)).length,
    };
};
const yearRoving = rovingStats(renderReviewView({...baseCtx, heatmapGranularity: "year"}));
assert.ok(yearRoving.cells > 300, "year grid should render full year cells");
assert.equal(yearRoving.tab0, 1, "year grid should expose exactly one Tab stop");
assert.equal(yearRoving.neg1, yearRoving.cells - 1, "year grid remaining cells use tabindex=-1");
const monthRoving = rovingStats(renderReviewView({...baseCtx, heatmapGranularity: "month"}));
assert.ok(monthRoving.cells >= 28, "month grid should render month cells");
assert.equal(monthRoving.tab0, 1, "month grid should expose exactly one Tab stop");
assert.equal(monthRoving.neg1, monthRoving.cells - 1, "month grid remaining cells use tabindex=-1");
const weekRoving = rovingStats(renderReviewView({...baseCtx, heatmapGranularity: "week"}));
assert.ok(weekRoving.cells > 300, "week grid should render the year of week pills");
assert.equal(weekRoving.tab0, 1, "week grid should expose exactly one Tab stop");
assert.equal(weekRoving.neg1, weekRoving.cells - 1, "week grid remaining pills use tabindex=-1");
assert.match(renderReviewView({...baseCtx, heatmapGranularity: "year"}), /lc-checkin__yearheatmap-mobile-hint/, "analysis heatmap keeps its mobile scroll hint");
assert.match(renderReviewView({...baseCtx, heatmapGranularity: "year"}), /role="group" aria-label="[^"]+"/, "interactive year SVG exposes group role instead of role=img");

// 2.3 年份药丸点击基准年严格对齐 asOf 口径（而非系统当前年）
const asOf2024 = new Date(2024, 5, 15, 12);
const snapshot2024 = charts.buildAnalyticsSnapshot(store, asOf2024);
const html2024 = renderReviewView({...baseCtx, analyticsSnapshot: snapshot2024});
assert.match(html2024, /data-analytics-as-of="2024-06-15"/, "人生热力图容器应透出 asOf 日期");
assert.match(html2024, /data-heatmap-base-year="2024"/, "人生热力图容器应透出 asOf 基准年");

const navCode = ts.transpileModule(navSrc, {
    compilerOptions: {target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS},
}).outputText;
const yearPill2023Listeners = {};
const fakeYearPill2023 = {
    dataset: {heatmapYearSet: "2023"},
    addEventListener(type, fn) { yearPill2023Listeners[type] = fn; },
};
const navRoot = {
    isConnected: true,
    dataset: {},
    classList: {contains: () => false},
    querySelector: (sel) => {
        if (sel === "[data-heatmap-base-year]") return {dataset: {heatmapBaseYear: "2024"}};
        if (sel === "[data-analytics-as-of]") return {dataset: {analyticsAsOf: "2024-06-15"}};
        return null;
    },
    querySelectorAll: (sel) => sel === "[data-heatmap-year-set]" ? [fakeYearPill2023] : [],
    addEventListener() {},
};
const navHost = {
    currentPage: "review",
    reviewWorkspace: "lifeHeatmap",
    heatmapYearOffset: 0,
    disposed: false,
    disposing: false,
    isMobileFrontend: false,
    store,
    reviewFoldSections: new Set(),
    reviewFoldTouched: false,
    reviewStateForRoot: () => navHost,
    setReviewStateForRoot: (_r, patch) => Object.assign(navHost, patch),
    bindDialogClose() {},
    bindMobileNav() {},
    render() {},
};
const navMod = {exports: {}};
vm.runInContext(navCode, vm.createContext({
    module: navMod,
    exports: navMod.exports,
    require: (spec) => {
        if (spec === "../i18n") return {t: (k) => k};
        if (spec === "../model") return model;
        if (spec === "../shared") return {
            isValidLocalDateInput: () => true,
            captureActionMoment: () => ({}),
            // 故意让系统当前年为 2026，验证药丸仍以 asOf=2024 为基准计算 offset
            currentCalendarDate: () => new Date(2026, 10, 27),
        };
        if (spec === "../analytics") return {buildCustomSummaryContext: () => ({}), buildSummaryContext: () => ({})};
        if (spec === "../ui/responsive-charts") return {bindResponsiveCharts: () => {}};
        if (spec === "./lv-notice-kit") return {lvNotify: {inline: () => {}, capsule: () => {}}};
        if (spec === "./notice") return {showMessage: () => {}};
        if (spec === "./page-shell") return {readSurfaceContext: () => ({page: "review"})};
        return {};
    },
    window: {requestAnimationFrame: (cb) => cb(), setTimeout, clearTimeout},
    document: {activeElement: null},
    CSS: {escape: (v) => v},
    navigator: {},
    FormData: class {},
    HTMLDetailsElement: class {},
    Set, Map, console,
}));
navMod.exports.bindPageNavigationHandlers(navRoot, navHost);
yearPill2023Listeners.click({stopPropagation() {}});
assert.equal(navHost.heatmapYearOffset, -1, "点击 2023 年药丸在 asOf=2024 时 offset 必须为 -1（不得用系统年 2026 算成 -3）");

// 2.4 当日透视卡超过 8 条时追加「还有 N 条」截断提示，不超过 8 条时不渲染
const manyDayStore = {
    ...store,
    events: Array.from({length: 11}, (_, idx) => ({
        id: `many-${idx}`,
        itemId: "item-read",
        localDate: "2026-09-20",
        occurredAt: `2026-09-20T09:${String(idx).padStart(2, "0")}:00.000Z`,
        value: 1,
        unit: "次",
        source: "manual",
    })),
};
setPluginLanguage("zh-CN");
const insightOver8Zh = renderReviewView({...baseCtx, store: manyDayStore, heatmapInsightDate: "2026-09-20"});
assert.equal((insightOver8Zh.match(/class="lc-checkin__day-insight-item /g) || []).length, 8, "当日透视卡最多渲染 8 条明细");
assert.match(insightOver8Zh, /data-day-insight-more="3"[^>]*>还有 3 条<\/li>/, "超过 8 条时必须追加「还有 3 条」截断提示");

setPluginLanguage("en-US");
const insightOver8En = renderReviewView({...baseCtx, store: manyDayStore, heatmapInsightDate: "2026-09-20"});
assert.match(insightOver8En, /data-day-insight-more="3"[^>]*>3 more<\/li>/, "英文界面超过 8 条时应追加「3 more」截断提示");
setPluginLanguage("zh-CN");

const exact8Store = {...store, events: manyDayStore.events.slice(0, 8)};
const insightExact8 = renderReviewView({...baseCtx, store: exact8Store, heatmapInsightDate: "2026-09-20"});
assert.equal((insightExact8.match(/class="lc-checkin__day-insight-item /g) || []).length, 8);
assert.doesNotMatch(insightExact8, /lc-checkin__day-insight-more/, "恰好 8 条时不得显示多余的截断提示");

console.log("✔ life-heatmap-workspace static & runtime regression checks passed");
