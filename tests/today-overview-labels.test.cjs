/* 打卡-04 回归：概览卡标签单行与桌面同组行数一致。
   静态：i18n 短标签双语在位、渲染使用短标签 + 完整 aria/title、CSS nowrap+ellipsis 守门；
   真实 Chrome（恢复浏览器测试后跑）：390×844 标签不换行、1440×900 三卡标签行数一致、320 窄容器不溢出。 */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

const root = path.join(__dirname, "..");
const srcRoot = path.join(root, "src");
const compilerOptions = {target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS};
const productionModules = new Map();
function loadProduction(relative) {
    const filename = path.resolve(srcRoot, relative);
    if (productionModules.has(filename)) return productionModules.get(filename).exports;
    const module = {exports: {}};
    productionModules.set(filename, module);
    const code = ts.transpileModule(fs.readFileSync(filename, "utf8"), {compilerOptions}).outputText;
    const localRequire = name => {
        assert.ok(name.startsWith("."), `fixture only loads local production dependencies: ${name}`);
        const next = path.resolve(path.dirname(filename), `${name}.ts`);
        return loadProduction(path.relative(srcRoot, next));
    };
    new Function("require", "exports", "module", code)(localRequire, module.exports, module);
    return module.exports;
}

/* —— 1. 静态守门 —— */
{
    const i18nSource = fs.readFileSync(path.join(srcRoot, "i18n.ts"), "utf8");
    for (const key of ["today.progressLabel", "today.progressAria", "today.bestStreakTitle", "today.focusMoment"]) {
        assert.equal(i18nSource.split(`"${key}"`).length - 1, 2, `${key} must exist in zh-CN and en-US`);
    }
    const i18n = loadProduction("i18n.ts");
    i18n.setPluginLanguage("zh-CN");
    assert.equal(i18n.t("today.progressLabel"), "今日进度", "zh visible progress label is short");
    assert.equal(i18n.t("today.progressAria"), "今日进度（已完成 / 应做）", "zh aria label keeps full wording");
    i18n.setPluginLanguage("en-US");
    assert.equal(i18n.t("today.progressLabel"), "Today's progress", "en visible progress label is short");
    assert.equal(i18n.t("today.progressAria"), "Today's progress (done / due)", "en aria label keeps full wording");
    i18n.setPluginLanguage("zh-CN");

    const fragments = fs.readFileSync(path.join(srcRoot, "render", "fragments.ts"), "utf8");
    assert.match(fragments, /<span class="lc-checkin__overview-label" title="\$\{t\("today\.progressAria"\)\}">\$\{t\("today\.progressLabel"\)\}<\/span><span class="lc-checkin__count" role="status" aria-label="\$\{t\("today\.progressAria"\)\}"/,
        "overview progress card uses the short visible label while preserving the full accessible name/title");
    assert.doesNotMatch(fragments, /<span class="lc-checkin__overview-label">\$\{t\("today\.progressAria"\)\}/, "long aria sentence is no longer printed as the visible label");

    const polish = fs.readFileSync(path.join(srcRoot, "ui", "polish.scss"), "utf8");
    assert.match(polish, /\.lc-checkin--today \.lc-checkin__overview-label\s*\{[^}]*max-width:\s*100%;[^}]*min-width:\s*0;[^}]*overflow:\s*hidden;[^}]*text-overflow:\s*ellipsis;[^}]*white-space:\s*nowrap;[^}]*overflow-wrap:\s*normal;/,
        "overview labels are single-line with ellipsis fallback instead of arbitrary wrapping");
}

/* —— 2. 生产渲染：完整数据带连续卡与专注卡 —— */
const now = new Date();
const model = loadProduction("model.ts");
const shared = loadProduction("shared.ts");
shared.currentCalendarDate = () => now;
const {renderTodayView} = loadProduction("render/fragments.ts");
const makeItem = (id, extra = {}) => ({
    id, name: id, icon: "✓", kind: "binary", target: 1, unit: "次", direction: "atLeast",
    schedule: {type: "daily"}, createdAt: "2026-01-01T00:00:00.000Z", createdDate: "2026-01-01", sortOrder: 1, ...extra,
});
const items = [
    makeItem("read", {name: "晨间阅读", icon: "📖", sortOrder: 1}),
    makeItem("focus", {name: "深度阅读", kind: "duration", target: 30, unit: "分钟", sortOrder: 2}),
];
const store = model.normalizeStore({version: 3, items, events: []});
const renderToday = (collapsed = false) => renderTodayView({
    store, occasionStore: {version: 1, occasions: []}, currentStreaks: new Map(), streakRepairs: [],
    bulkMode: false, bulkSelected: new Set(), todaySortMode: "manual", todayGroupMode: "none",
    collapsedTodayGroups: collapsed ? new Set(["none:__all__"]) : new Set(), completedCollapsed: false, pendingOnly: false, todayQuery: "",
    weekStripVisible: false, saveState: "idle", supportsCustomTab: false, appearance: "light",
    reducedMotion: true, bestStreakValue: 5, bestStreakItem: items[0], quickEntryNlp: false, focusAvailable: true,
});
{
    const html = renderToday(true);
    assert.match(html, /<span class="lc-checkin__overview-label" title="今日进度（已完成 \/ 应做）">今日进度<\/span>/, "rendered progress card shows short label with full title");
    assert.equal((html.match(/class="lc-checkin__overview-label"/g) || []).length, 3, "progress + streak + focus cards all present (focus shown when its task card is collapsed)");
    assert.match(html, /aria-label="今日进度（已完成 \/ 应做）"/, "accessible name retains full wording");
}

/* —— 3. 真实 Chrome（待浏览器测试恢复后复跑） —— */
function systemChrome() {
    return [
        process.env.CHROME_PATH,
        "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
        "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
        process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, "Google", "Chrome", "Application", "chrome.exe") : "",
        "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
        "/usr/bin/google-chrome",
        "/usr/bin/google-chrome-stable",
    ].filter(Boolean).find(candidate => fs.existsSync(candidate));
}
function compiledUiCss() {
    const sass = require("sass");
    const dir = path.join(srcRoot, "ui");
    const order = [
        "tokens", "components", "workbench", "content-responsive", "maintenance-responsive",
        "interaction-states", "review-detail", "review-workspace", "reminder-delivery",
        "reminder-density", "polish",
    ];
    return order.filter(file => fs.existsSync(path.join(dir, `${file}.scss`))).map(file =>
        sass.compile(path.join(dir, `${file}.scss`), {
            style: "expanded",
            loadPaths: [dir, path.join(dir, "components")],
            quietDeps: true,
        }).css,
    ).join("\n");
}
function layoutFixture(html, width, mobile) {
    const opening = /^<div([^>]*)>/.exec(html);
    assert.ok(opening, "rendered today view starts with surface div");
    const body = html.slice(opening[0].length, html.lastIndexOf("</div>"));
    const topbar = mobile
        ? `<div class="lc-checkin__mobile-topbar" data-appearance="light" data-palette="default" data-page="today"><div class="lc-checkin__topbar-leading"></div><strong class="lc-checkin__topbar-title">今日</strong><div class="lc-checkin__topbar-trailing"><span class="lc-checkin__topbar-meta" role="status">已完成 0 / 应做 2</span></div></div>`
        : "";
    return `<div class="lc-checkin-dialog-host${mobile ? " lc-checkin-dialog-host--mobile lc-mobile lc-checkin-host--mobile lc-checkin-has-mobile-topbar" : ""}" data-appearance="light" style="width:${width}px;height:${mobile ? 844 : 900}px;display:flex;flex-direction:column;overflow:hidden">${topbar}${opening[0]}<div class="lc-checkin__layout">${body}</div></div></div>`;
}

const test = require("node:test");
test("打卡-04 真实计算：390 概览标签不换行、1440 三卡标签行数一致、320 不横向溢出", {timeout: 90000}, async t => {
    const chrome = systemChrome();
    if (!chrome) {
        t.skip("本机未安装系统 Chrome，跳过真实计算回归");
        return;
    }
    const {chromium} = require("playwright");
    const css = compiledUiCss();
    const browser = await chromium.launch({headless: true, executablePath: chrome});
    try {
        for (const entry of [
            {label: "mobile-390", width: 390, mobile: true},
            {label: "desktop-1440", width: 1440, mobile: false},
            {label: "narrow-320", width: 320, mobile: true},
        ]) {
            const context = await browser.newContext(entry.mobile
                ? {viewport: {width: entry.width, height: 844}, isMobile: true, hasTouch: true, deviceScaleFactor: 3}
                : {viewport: {width: entry.width, height: 900}, deviceScaleFactor: 1});
            const page = await context.newPage();
            const html = renderToday(entry.label === "desktop-1440");
            await page.setContent(`<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>${css}</style><style>html,body{margin:0;height:100%}body{padding:0;background:#f6f7fb}</style></head><body>${layoutFixture(html, entry.width, entry.mobile)}</body></html>`, {waitUntil: "load"});
            await page.waitForTimeout(100);
            const metrics = await page.evaluate(() => {
                const labels = [...document.querySelectorAll(".lc-checkin__overview-label")].filter(el => el.getClientRects().length > 0 && el.offsetParent !== null);
                const surface = document.querySelector(".lc-checkin");
                return {
                    labels: labels.map(el => {
                        const style = getComputedStyle(el);
                        const rect = el.getBoundingClientRect();
                        const lineHeight = parseFloat(style.lineHeight) || parseFloat(style.fontSize) * 1.45;
                        return {
                            text: el.textContent.trim(),
                            whiteSpace: style.whiteSpace,
                            height: rect.height,
                            lineHeight,
                            lines: Math.max(1, Math.round(rect.height / lineHeight)),
                            clipped: el.scrollWidth > el.clientWidth + 1,
                            fontSize: parseFloat(style.fontSize),
                        };
                    }),
                    overflowX: document.documentElement.scrollWidth > window.innerWidth + 1 || surface.scrollWidth > surface.clientWidth + 1,
                };
            });
            assert.ok(metrics.labels.length >= 2, `${entry.label}: 概览卡标签应存在`);
            for (const label of metrics.labels) {
                assert.equal(label.whiteSpace, "nowrap", `${entry.label}: "${label.text}" 标签必须 nowrap`);
                assert.equal(label.lines, 1, `${entry.label}: "${label.text}" 标签必须单行（实测高 ${label.height} / 行高 ${label.lineHeight}）`);
                assert.ok(label.fontSize >= 12, `${entry.label}: "${label.text}" 字号保持 >=12px，实际 ${label.fontSize}`);
                assert.equal(label.clipped, false, `${entry.label}: "${label.text}" 短标签不应被省略截断`);
            }
            if (entry.label === "desktop-1440") {
                assert.equal(metrics.labels.length, 3, "1440 桌面同组应有进度/连续/专注三张卡");
                assert.deepEqual(metrics.labels.map(label => label.lines), [1, 1, 1], "1440 桌面三卡标签行数一致（均单行）");
            }
            if (entry.label === "mobile-390") {
                assert.ok(metrics.labels.some(label => label.text === "今日进度"), "390 移动端显示短标签「今日进度」且单行");
            }
            assert.equal(metrics.overflowX, false, `${entry.label}: 不得横向溢出`);
            await context.close();
        }
    } finally {
        await browser.close();
    }
});

console.log("today-overview-labels static checks passed: 短标签/完整 aria/nowrap+ellipsis 守门");
