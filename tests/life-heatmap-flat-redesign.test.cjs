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
const srcI18n = require("./i18n-dictionary-source.cjs")();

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
    /--lc-checkin-heat-step-1:\s*#E4E8FD;/,
    /--lc-checkin-heat-step-2:\s*#C7D0FA;/,
    /--lc-checkin-heat-step-3:\s*#B5BFF6;/,
    /--lc-checkin-heat-step-4:\s*#7A82DD;/,
    /--lc-checkin-heat-text-1:\s*#535A9E;/,
    /--lc-checkin-heat-text-2:\s*#3F468E;/,
    /--lc-checkin-heat-text-3:\s*#2A3070;/,
    /--lc-checkin-heat-text-4:\s*#121530;/,
    /--lc-checkin-heat-empty:\s*#212531;/,
    /--lc-checkin-heat-empty-border:\s*rgba\(255,\s*255,\s*255,\s*0\.06\);/,
    /--lc-checkin-heat-step-1:\s*#262B47;/,
    /--lc-checkin-heat-step-2:\s*#343B68;/,
    /--lc-checkin-heat-step-3:\s*#4C5494;/,
    /--lc-checkin-heat-step-4:\s*#8A91E6;/,
    /--lc-checkin-heat-text-1:\s*#C4CAF7;/,
    /--lc-checkin-heat-text-2:\s*#DCE0FD;/,
    /--lc-checkin-heat-text-3:\s*#F2F4FF;/,
    /--lc-checkin-heat-text-4:\s*#10121E;/,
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
assert.match(srcWorkspaceScss, /\.lc-checkin__month-cell[\s\S]*&\.is-level-4\s*\{\s*background:\s*var\(--lc-checkin-heat-step-4\);\s*color:\s*var\(--lc-checkin-heat-text-4\);/, "按月 L4 格必须严格引用 var(--lc-checkin-heat-text-4) 且不得硬编码 #FFFFFF");
assert.match(srcWorkspaceScss, /\.lc-checkin__month-cell\.is-level-4 \.lc-checkin__month-today-pill\s*\{[\s\S]*?color:\s*var\(--lc-checkin-heat-text-4\);/, "按月 L4 今日胶囊必须引用 var(--lc-checkin-heat-text-4) 且不得硬编码 #FFFFFF");
assert.match(srcWorkspaceScss, /\.lc-checkin__month-cell\.is-level-4 \.lc-checkin__month-badge:is\(\.is-count,\s*\.is-quant\)\s*\{[\s\S]*?color:\s*var\(--lc-checkin-heat-text-4\);/, "按月 L4 次数/百分比徽章必须使用透亮衬底配 var(--lc-checkin-heat-text-4)");
assert.match(srcWorkspaceScss, /\.lc-checkin__week-day-pill[\s\S]*&\.is-level-4\s*\{\s*background:\s*var\(--lc-checkin-heat-step-4\);\s*color:\s*var\(--lc-checkin-heat-text-4\);\s*\}/, "按周 L4 格必须严格引用 var(--lc-checkin-heat-text-4) 且不得硬编码 #FFFFFF");
assert.match(srcWorkspaceScss, /\.lc-checkin__week-day-pill\.is-level-4 \.lc-checkin__week-day-name\s*\{[\s\S]*?opacity:\s*1;[\s\S]*?color:\s*var\(--lc-checkin-heat-text-4\);/, "按周 L4 星期小字必须取消半透弱化以确保 >=4.5:1");
assert.match(srcWorkspaceScss, /\.lc-yearheatmap[\s\S]*&\.is-selected[\s\S]*filter:\s*none/, "年度热力图选中态应保持克制细边无外发光");

/* 3.5 WCAG 2.1 相对亮度与全色板 L1~L4 对比度自动化断言（>= 4.5:1，默认 L4 >= 5.0:1） */
function extractCssVarsForSelector(scssText, selectorRegex) {
    const match = scssText.match(selectorRegex);
    assert.ok(match, `未在 tokens.scss 中找到目标选择器块: ${selectorRegex}`);
    const body = match[1];
    const vars = {};
    for (const m of body.matchAll(/(--lc-checkin-[a-z0-9-]+)\s*:\s*([^;]+);/g)) {
        vars[m[1]] = m[2].trim();
    }
    return vars;
}

function parseColorValue(rawExpr, vars, depth = 0) {
    assert.ok(depth < 12, `CSS 变量解析嵌套过深: ${rawExpr}`);
    const expr = rawExpr.trim();
    if (/^#[0-9a-fA-F]{6}$/.test(expr)) {
        return [
            parseInt(expr.slice(1, 3), 16),
            parseInt(expr.slice(3, 5), 16),
            parseInt(expr.slice(5, 7), 16),
        ];
    }
    const varMatch = expr.match(/^var\(\s*(--lc-checkin-[a-z0-9-]+)\s*(?:,\s*([^)]+))?\)$/);
    if (varMatch) {
        const target = vars[varMatch[1]];
        if (target !== undefined) return parseColorValue(target, vars, depth + 1);
        if (varMatch[2] !== undefined) return parseColorValue(varMatch[2], vars, depth + 1);
        throw new Error(`未定义的 CSS 变量: ${varMatch[1]}`);
    }
    if (expr.startsWith("color-mix(") && expr.endsWith(")")) {
        const inner = expr.slice("color-mix(".length, -1).trim();
        const parts = [];
        let paren = 0;
        let start = 0;
        for (let i = 0; i < inner.length; i++) {
            if (inner[i] === "(") paren++;
            else if (inner[i] === ")") paren--;
            else if (inner[i] === "," && paren === 0) {
                parts.push(inner.slice(start, i).trim());
                start = i + 1;
            }
        }
        parts.push(inner.slice(start).trim());
        assert.equal(parts.length, 3, `无法解析 color-mix 参数: ${expr}`);
        assert.equal(parts[0], "in srgb", `color-mix 须使用 in srgb: ${expr}`);
        const pctMatch = parts[1].match(/^(.+?)\s+(\d+(?:\.\d+)?)%$/);
        assert.ok(pctMatch, `color-mix 缺少百分比: ${parts[1]}`);
        const p1 = Number(pctMatch[2]) / 100;
        const c1 = parseColorValue(pctMatch[1], vars, depth + 1);
        const c2 = parseColorValue(parts[2], vars, depth + 1);
        return [
            c1[0] * p1 + c2[0] * (1 - p1),
            c1[1] * p1 + c2[1] * (1 - p1),
            c1[2] * p1 + c2[2] * (1 - p1),
        ];
    }
    throw new Error(`不支持的颜色表达式: ${expr}`);
}

function relativeLuminance([r, g, b]) {
    const [rl, gl, bl] = [r, g, b].map((v) => {
        const c = v / 255;
        return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * rl + 0.7152 * gl + 0.0722 * bl;
}

function contrastRatio(rgbA, rgbB) {
    const lA = relativeLuminance(rgbA);
    const lB = relativeLuminance(rgbB);
    return (Math.max(lA, lB) + 0.05) / (Math.min(lA, lB) + 0.05);
}

const baseLightVars = extractCssVarsForSelector(
    srcTokens,
    /\.lc-checkin\s*\{([\s\S]*?)color-scheme:\s*light;/,
);
const baseDarkVars = extractCssVarsForSelector(
    srcTokens,
    /\.lc-checkin\[data-appearance="dark"\]\s*\{([\s\S]*?)color-scheme:\s*dark;/,
);

const themeMatrix = [
    {label: "default/light", vars: baseLightVars, minL4: 5.0},
    {label: "default/dark", vars: baseDarkVars, minL4: 5.0},
];
for (const palette of ["ocean", "forest", "sunset"]) {
    const pLightVars = extractCssVarsForSelector(
        srcTokens,
        new RegExp(`\\.lc-checkin\\[data-palette="${palette}"\\]\\s*\\{([\\s\\S]*?)\\}`),
    );
    const pDarkVars = extractCssVarsForSelector(
        srcTokens,
        new RegExp(`\\.lc-checkin\\[data-appearance="dark"\\]\\[data-palette="${palette}"\\]\\s*\\{([\\s\\S]*?)\\}`),
    );
    themeMatrix.push({label: `${palette}/light`, vars: {...baseLightVars, ...pLightVars}, minL4: 4.5});
    themeMatrix.push({label: `${palette}/dark`, vars: {...baseDarkVars, ...pDarkVars}, minL4: 4.5});
}

for (const entry of themeMatrix) {
    for (const level of [1, 2, 3, 4]) {
        const bgExpr = entry.vars[`--lc-checkin-heat-step-${level}`];
        const fgExpr = entry.vars[`--lc-checkin-heat-text-${level}`];
        const bgRgb = parseColorValue(bgExpr, entry.vars);
        const fgRgb = parseColorValue(fgExpr, entry.vars);
        const ratio = contrastRatio(fgRgb, bgRgb);
        const threshold = level === 4 ? entry.minL4 : 4.5;
        assert.ok(
            ratio >= threshold,
            `[${entry.label}] L${level} 文字(${fgExpr}) 与底色(${bgExpr}) WCAG 对比度 ${ratio.toFixed(2)}:1 低于门槛 ${threshold}:1`,
        );
    }
}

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
    }).outputText.replace(/^require\("[^"]+\.scss"\);\s*$/gm, "");
    const target = path.join(outDir, path.relative(sourceRoot, filename).replace(/\.ts$/, ".js"));
    fs.mkdirSync(path.dirname(target), {recursive: true});
    fs.writeFileSync(target, output);
    for (const [, request] of output.matchAll(/require\("(\.[^"]+)"\)/g)) {
        if (request.endsWith(".scss")) continue;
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
