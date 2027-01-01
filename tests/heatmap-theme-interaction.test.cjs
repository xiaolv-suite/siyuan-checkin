require("./helpers/shared-lunar-resolver.cjs");
const assert = require("node:assert/strict");
const { readComponentsScss } = require("./helpers/read-components-scss.cjs");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const ts = require("typescript");

/* T-1874 -> 2026-11-27 扁平轻盈单一配色收口守门测试：
   1. 偏好向后兼容：HEATMAP_THEMES 与 normalizeViewPreferences 保留旧配置反序列化兼容；
   2. 纯渲染层：renderYearHeatmap 不再输出失效的 data-heatmap-theme 属性，统一走轻盈品牌色谱；
   3. 无障碍与钻取：每个有效日格生成 data-heatmap-date、role="button"、tabindex="0" 与完整 aria-label 属性；
   4. 交互绑定：bind-page-navigation.ts 包含 data-heatmap-date 的 click 与 keydown(Enter/Space) 钻取至 records 事实面板；
   5. 样式体系：tokens.scss 清理旧多色板覆盖并启用轻盈 5 阶变量，components.scss 保留日格 :focus-visible 轮廓。 */

const root = path.join(__dirname, "..");
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "siyuan-heatmap-interaction-"));
const compilerOptions = {target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS};

for (const filename of ["types.ts", "date-keys.ts", "record-step.ts", "quota.ts", "rules.ts", "model.ts", "charts.ts"]) {
    fs.writeFileSync(
        path.join(dir, filename.replace(/\.ts$/, ".js")),
        ts.transpileModule(fs.readFileSync(path.join(root, "src", filename), "utf8"), {compilerOptions}).outputText
    );
}

const charts = require(path.join(dir, "charts.js"));
const model = require(path.join(dir, "model.js"));

/* ---------------------------------------------------------
   一、静态代码与架构规范断言
   --------------------------------------------------------- */

const srcViewPrefs = fs.readFileSync(path.join(root, "src", "view-preferences.ts"), "utf8");
const srcCharts = fs.readFileSync(path.join(root, "src", "charts.ts"), "utf8");
const srcReview = fs.readFileSync(path.join(root, "src", "render", "review.ts"), "utf8");
const srcBindNav = fs.readFileSync(path.join(root, "src", "render", "bind-page-navigation.ts"), "utf8");
const srcTokens = fs.readFileSync(path.join(root, "src", "ui", "tokens.scss"), "utf8");
const srcComponents = readComponentsScss();

// 1. view-preferences 兼容反序列化
assert.match(srcViewPrefs, /export const HEATMAP_THEMES = new Set<HeatmapTheme>\(\["violet-glow", "classic-green", "autumn-warm", "monochrome"\]\);/, "保留旧热力图偏好枚举以兼容历史配置反序列化");
assert.match(srcViewPrefs, /heatmapTheme = HEATMAP_THEMES\.has\(source\.heatmapTheme as HeatmapTheme\)/, "normalizeViewPreferences 必须严格校验并回退 heatmapTheme");

// 2. charts.ts 支持交互属性并移除失效的 data-heatmap-theme
assert.match(srcCharts, /data-heatmap-date="\$\{escapeChartText\(day\.date\)\}"/, "每个日格必须携带 data-heatmap-date 属性");
assert.match(srcCharts, /role="button"\s+tabindex="\$\{day\.date === rovingDate \? "0" : "-1"\}"/, "每个日格必须具备无障碍按钮与 roving tabindex 语义");
assert.doesNotMatch(srcCharts, /data-heatmap-theme=/, "SVG 根节点不再输出失效的 data-heatmap-theme 属性");

// 3. review.ts 已移除多色板切换器
assert.doesNotMatch(srcReview, /data-action="change-heatmap-theme"/, "回顾页不得再渲染多色板切换下拉框");
assert.doesNotMatch(srcReview, /data-heatmap-theme=/, "回顾页不再输出失效的 data-heatmap-theme 容器属性");

// 4. bind-page-navigation.ts 键盘与点击快速钻取
assert.match(srcBindNav, /root\.querySelectorAll<SVGElement>\("\[data-heatmap-date\]"\)/, "必须监听所有 data-heatmap-date 日格");
assert.match(srcBindNav, /writeReviewValue\("reviewWorkspace", "records"\);/, "点击热力图日格必须钻取切换到 records 记录面板");
assert.match(srcBindNav, /ke\.key === "Enter" \|\| ke\.key === " "/, "热力图日格必须支持 Enter 与空格键键盘可达激活");
assert.match(srcBindNav, /ArrowLeft.*ArrowRight.*ArrowUp.*ArrowDown|\["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"\]/, "热力图日格必须支持方向键与 Home/End roving 导航");
assert.match(srcBindNav, /setHeatmapTabStop/, "热力图必须维护整网格单一 roving 停靠点");
assert.doesNotMatch(srcBindNav, /change-heatmap-theme/, "不再绑定已废弃的热力图主题下拉事件");

// 5. tokens.scss 已清理割裂覆盖块且 components.scss 保留焦点轮廓
assert.doesNotMatch(srcTokens, /\[data-heatmap-theme="classic-green"\]/, "tokens.scss 不得残留 classic-green 覆盖块");
assert.doesNotMatch(srcTokens, /\[data-heatmap-theme="autumn-warm"\]/, "tokens.scss 不得残留 autumn-warm 覆盖块");
assert.doesNotMatch(srcTokens, /\[data-heatmap-theme="monochrome"\]/, "tokens.scss 不得残留 monochrome 覆盖块");
assert.match(srcTokens, /--lc-checkin-heat-step-1:\s*#E4E8FD;/, "tokens.scss 定义轻盈品牌 L1 色阶");
assert.match(srcComponents, /\.lc-yearheatmap rect\[data-heatmap-date\]:focus-visible/, "components.scss 包含日格 :focus-visible 高可见度轮廓");

/* ---------------------------------------------------------
   二、动态运行生成验证
   --------------------------------------------------------- */

const testStore = model.createDefaultStore();
testStore.items = [
    model.normalizeItem({
        id: "item-1",
        name: "晨读",
        kind: "count",
        target: 1,
        unit: "次",
        schedule: {type: "daily"},
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
        createdDate: "2026-01-01",
    }),
];

testStore.events = [
    {id: "e1", itemId: "item-1", value: 1, unit: "次", source: "manual", localDate: "2026-05-20"},
    {id: "e2", itemId: "item-1", value: 3, unit: "次", source: "manual", localDate: "2026-05-21"},
];

const yearHeatmap = charts.buildYearHeatmap(testStore, 2026);
assert.equal(yearHeatmap.year, 2026);
assert.ok(yearHeatmap.days.length >= 365);

// 渲染默认主题
const defaultSvg = charts.renderYearHeatmap(yearHeatmap);
assert.match(defaultSvg, /class="lc-yearheatmap"/);
assert.match(defaultSvg, /data-heatmap-date="2026-05-20"/);
assert.match(defaultSvg, /role="button"/);
assert.match(defaultSvg, /role="group"/);
assert.equal((defaultSvg.match(/tabindex="0"/g) || []).length, 1, "整年热力图只保留一个 Tab 停靠点");
assert.equal((defaultSvg.match(/tabindex="-1"/g) || []).length, (defaultSvg.match(/data-heatmap-date=/g) || []).length - 1, "其余日格走 roving tabindex=-1");
assert.match(defaultSvg, /aria-label="2026-05-20：1 条记录"/);
const selectedSvg = charts.renderYearHeatmap(yearHeatmap, {selectedDate: "2026-05-20"});
assert.match(selectedSvg, /data-heatmap-date="2026-05-20" role="button" tabindex="0"/, "选中日期成为网格唯一停靠点");

// 即使传入历史 theme 选项，仍统一输出扁平轻盈单一色阶 SVG（不附带 data-heatmap-theme）
const unifiedSvg = charts.renderYearHeatmap(yearHeatmap, {theme: "classic-green"});
assert.doesNotMatch(unifiedSvg, /data-heatmap-theme=/, "SVG 根节点不再输出失效的 data-heatmap-theme");
assert.match(unifiedSvg, /rx="3\.5"/, "热力图方格使用扁平圆角 rx=3.5");

console.log("heatmap-theme-interaction: all assertions passed successfully.");
