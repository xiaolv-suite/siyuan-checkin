const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const ts = require("typescript");

process.env.TZ = "Asia/Shanghai";

const root = path.join(__dirname, "..");
const read = (...segments) => fs.readFileSync(path.join(root, ...segments), "utf8");

const srcReview = read("src", "render", "review.ts");
const srcBindNav = read("src", "render", "bind-page-navigation.ts");
const srcCharts = read("src", "charts.ts");
const srcTokens = read("src", "ui", "tokens.scss");
const srcWorkspaceScss = read("src", "ui", "review-workspace.scss");
const srcBaseScss = read("src", "ui", "components", "_base.scss");
const srcI18n = read("src", "i18n.ts");

/* 1. 无多色板下拉与秋日暖阳覆盖 */
assert.doesNotMatch(srcReview, /data-action="change-heatmap-theme"/, "review.ts 不得再输出热力图多色板切换下拉框");
assert.doesNotMatch(srcReview, /data-heatmap-theme=/, "review.ts 不得再挂载 data-heatmap-theme");
assert.doesNotMatch(srcBindNav, /change-heatmap-theme/, "bind-page-navigation.ts 不得再绑定废弃色板切换事件");
assert.doesNotMatch(srcCharts, /data-heatmap-theme=/, "charts.ts SVG 不得再输出 data-heatmap-theme");
assert.doesNotMatch(srcTokens, /data-heatmap-theme/, "tokens.scss 必须彻底删除 classic-green / autumn-warm / monochrome 覆盖块");

/* 2. 扁平轻盈单一品牌色谱令牌（浅色 + 深色 + 全局色板跟随） */
for (const tokenPattern of [
    /--lc-checkin-heat-empty:\s*#F5F6FA;/,
    /--lc-checkin-heat-empty-border:\s*rgba\(100,\s*116,\s*139,\s*0\.10\);/,
    /--lc-checkin-heat-step-1:\s*#EEF0FE;/,
    /--lc-checkin-heat-step-2:\s*#DAE0FC;/,
    /--lc-checkin-heat-step-3:\s*#B5BFF6;/,
    /--lc-checkin-heat-step-4:\s*#7A82DD;/,
    /--lc-checkin-heat-text-1:\s*#535A9E;/,
    /--lc-checkin-heat-text-2:\s*#3F468E;/,
    /--lc-checkin-heat-text-3:\s*#2A3070;/,
    /--lc-checkin-heat-text-4:\s*#FFFFFF;/,
    /--lc-checkin-heat-empty:\s*#212531;/,
    /--lc-checkin-heat-empty-border:\s*rgba\(255,\s*255,\s*255,\s*0\.06\);/,
    /--lc-checkin-heat-step-1:\s*#262B47;/,
    /--lc-checkin-heat-step-2:\s*#343B68;/,
    /--lc-checkin-heat-step-3:\s*#4C5494;/,
    /--lc-checkin-heat-step-4:\s*#767FD4;/,
    /--lc-checkin-heat-text-1:\s*#C4CAF7;/,
    /--lc-checkin-heat-text-2:\s*#DCE0FD;/,
    /--lc-checkin-heat-text-3:\s*#F2F4FF;/,
]) {
    assert.match(srcTokens, tokenPattern, `tokens.scss 必须包含轻盈色谱令牌: ${tokenPattern}`);
}
assert.match(srcTokens, /color-mix\(in srgb, var\(--lc-checkin-accent\) 10%, var\(--lc-checkin-surface\)\)/, "全局色板浅色 L1 需使用 10% color-mix");
assert.match(srcTokens, /color-mix\(in srgb, var\(--lc-checkin-accent\) 76%, var\(--lc-checkin-surface\)\)/, "全局色板浅色 L4 需使用 76% color-mix");
assert.match(srcTokens, /color-mix\(in srgb, var\(--lc-checkin-accent\) 48%, var\(--lc-checkin-surface\)\)/, "全局色板深色 L3 需使用 48% color-mix");
assert.match(srcTokens, /color-mix\(in srgb, var\(--lc-checkin-accent\) 78%, var\(--lc-checkin-surface\)\)/, "全局色板深色 L4 需使用 78% color-mix");

/* 3. 按月无杂点、按周无紫黄渐变且支持峰值柱类、无玩具 Emoji */
assert.doesNotMatch(srcReview, /lc-checkin__month-dot/, "按月空白日不得渲染底部小黑点 lc-checkin__month-dot");
assert.doesNotMatch(srcWorkspaceScss, /lc-checkin__month-dot/, "review-workspace.scss 不得残留死类 lc-checkin__month-dot");
assert.doesNotMatch(srcWorkspaceScss, /lc-checkin__heatmap-theme-select/, "review-workspace.scss 不得残留死类 lc-checkin__heatmap-theme-select");
assert.doesNotMatch(srcBaseScss, /lc-checkin__heatmap-theme-select/, "_base.scss 不得残留死类 lc-checkin__heatmap-theme-select");
assert.doesNotMatch(srcWorkspaceScss, /linear-gradient\(180deg,\s*var\(--lc-checkin-accent\),\s*var\(--lc-checkin-heat-step-2\)\)/, "按周节奏柱图必须消灭紫黄渐变");
assert.match(srcWorkspaceScss, /\.lc-checkin__week-profile-fill\s*\{[\s\S]*background:\s*var\(--lc-checkin-heat-step-2\);[\s\S]*&\.is-peak\s*\{[\s\S]*background:\s*var\(--lc-checkin-heat-step-4\);/, "按周节奏柱图常规用 step-2、峰值用 step-4");
assert.match(srcWorkspaceScss, /\.lc-checkin__week-cards-grid\s*\{[\s\S]*max-height:\s*(?:5[4-9]\d|[6-9]\d\d)px;[\s\S]*padding:\s*[^;]*12px/, "周卡片网格需放宽视口并含 12px 底部留白防裁切");
assert.match(srcWorkspaceScss, /\.lc-checkin__week-day-pill[\s\S]*&\.is-level-3\s*\{\s*background:\s*var\(--lc-checkin-heat-step-3\);\s*color:\s*var\(--lc-checkin-heat-text-3/, "周卡片 L3 必须使用深字可读变量而非纯白");
assert.match(srcWorkspaceScss, /\.lc-yearheatmap[\s\S]*&\.is-selected[\s\S]*filter:\s*none/, "年度热力图选中态应保持克制细边无外发光");

for (const key of ["heat.byYear", "heat.byMonth", "heat.byWeek", "heat.intensityAll", "heat.monthHeader", "heat.weekProfileTitle"]) {
    const matches = [...srcI18n.matchAll(new RegExp(`"${key.replace(".", "\\.")}":\\s*"([^"]*)"`, "g"))];
    assert.equal(matches.length, 2, `${key} 应在双语字典中均存在`);
    for (const m of matches) {
        assert.doesNotMatch(m[1], /[📅🗓️📊⚡🎯🔥⏭️📈🎨]/u, `${key} 不得包含粗糙 Emoji: ${m[1]}`);
    }
}

/* 4. 运行时渲染验证 + 老偏好兼容 */
const outDir = fs.mkdtempSync(path.join(os.tmpdir(), "siyuan-heatmap-flat-"));
const compiled = new Set();
const sourceRoot = path.join(root, "src");
function compile(relative) {
    const filename = path.resolve(sourceRoot, relative);
    if (compiled.has(filename)) return;
    compiled.add(filename);
    const output = ts.transpileModule(fs.readFileSync(filename, "utf8"), {
        compilerOptions: {target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS},
    }).outputText;
    const target = path.join(outDir, path.relative(sourceRoot, filename).replace(/\.ts$/, ".js"));
    fs.mkdirSync(path.dirname(target), {recursive: true});
    fs.writeFileSync(target, output);
    for (const [, request] of output.matchAll(/require\("(\.[^"]+)"\)/g)) {
        compile(path.relative(sourceRoot, path.resolve(path.dirname(filename), `${request}.ts`)));
    }
}

compile("render/review.ts");
compile("view-preferences.ts");

const {renderReviewView} = require(path.join(outDir, "render/review.js"));
const {normalizeViewPreferences} = require(path.join(outDir, "view-preferences.js"));
const model = require(path.join(outDir, "model.js"));
const charts = require(path.join(outDir, "charts.js"));
const {setPluginLanguage} = require(path.join(outDir, "i18n.js"));
setPluginLanguage("zh-CN");

// 老配置反序列化兼容性
const legacyPrefs = normalizeViewPreferences({heatmapTheme: "autumn-warm"});
assert.equal(legacyPrefs.heatmapTheme, "autumn-warm", "旧用户持久化配置仍可无错反序列化");

const store = model.createDefaultStore();
store.items = [
    model.normalizeItem({
        id: "h1", name: "晨读", kind: "binary", target: 1, unit: "次",
        schedule: {type: "daily"}, createdAt: "2026-01-01T00:00:00Z", updatedAt: "2026-01-01T00:00:00Z", createdDate: "2026-01-01",
    }),
];
store.events = [
    {id: "e1", itemId: "h1", value: 1, unit: "次", source: "manual", localDate: "2026-11-26"},
    {id: "e2", itemId: "h1", value: 1, unit: "次", source: "manual", localDate: "2026-11-26"},
    {id: "e3", itemId: "h1", value: 1, unit: "次", source: "manual", localDate: "2026-11-25"},
];
const asOf = new Date(2026, 10, 26, 12);
const baseCtx = {
    store, occasionStore: {version: 1, occasions: []}, appearance: "light",
    historyMonth: new Date(2026, 10, 1), selectedHistoryDate: "2026-11-26",
    historyQuery: "", historySource: "all", historyOrder: "newest", heatmapYearOffset: 0,
    heatmapTheme: "autumn-warm", // 模拟旧偏好传入，仍应零多色板输出
    reviewWorkspace: "lifeHeatmap", heatmapSelectedMonth: 11,
    reviewFoldSections: new Set(), reviewFoldTouched: false,
    summaryRange: "week", reportSections: {events: true, completion: true, items: true, baseline: true, highlights: true},
    summaryRefreshing: false, summaryProvidersCount: 0, reminderFilter: "all", reminderUserActions: [],
    analyticsSnapshot: charts.buildAnalyticsSnapshot(store, asOf),
};

const yearHtml = renderReviewView({...baseCtx, heatmapGranularity: "year"});
assert.doesNotMatch(yearHtml, /change-heatmap-theme|data-heatmap-theme=/, "即使传入历史 heatmapTheme，渲染层也统一使用轻盈单色板");
assert.match(yearHtml, /rx="3\.5"/, "按年热力图方格圆角应为 rx=3.5");

const monthHtml = renderReviewView({...baseCtx, heatmapGranularity: "month"});
assert.doesNotMatch(monthHtml, /lc-checkin__month-dot/, "按月空白日期无杂点渲染");
assert.doesNotMatch(monthHtml, /📅/, "按月摘要条无 Emoji");

const weekHtml = renderReviewView({...baseCtx, heatmapGranularity: "week"});
assert.match(weekHtml, /lc-checkin__week-profile-fill is-peak/, "按周节奏柱图必须标出最高峰星期柱 is-peak");
assert.doesNotMatch(weekHtml, /📈/, "按周节奏标题无 Emoji");

console.log("✔ life-heatmap-flat-redesign checks passed");
