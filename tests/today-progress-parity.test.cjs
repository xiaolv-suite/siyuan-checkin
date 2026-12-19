/* 打卡-01 回归：移动顶栏进度、今日概览计数与局部刷新补丁共用同一口径——
   isHoldingToday 顺延/守住项不计入「已完成」与「应做」，仅单独显示口径说明；
   移动端（.lc-mobile / compact / 窄容器）仍能看到该说明。 */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const ts = require("typescript");

const root = path.join(__dirname, "..");
const srcRoot = path.join(root, "src");
const compilerOptions = {target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS};

/* —— 生产模块加载（与 today-dashboard.test.cjs 同风格，只替换时钟） —— */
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

const now = new Date();
const model = loadProduction("model.ts");
const shared = loadProduction("shared.ts");
shared.currentCalendarDate = () => now;
const {summarizeTodayProgress} = loadProduction("features/today-progress.ts");
const {renderTodayView} = loadProduction("render/fragments.ts");

const todayKey = model.dateKey(now);
const makeItem = (id, extra = {}) => ({
    id, name: id, icon: "✓", kind: "binary", target: 1, unit: "次", direction: "atLeast",
    schedule: {type: "daily"}, createdAt: "2026-01-01T00:00:00.000Z", createdDate: "2026-01-01", sortOrder: 1, ...extra,
});
const doneEvent = (itemId, value = 1) => ({
    id: `ev-${itemId}`, itemId, occurredAt: now.toISOString(), localDate: todayKey, value, unit: "次", kind: "checkin", source: "manual",
});
const makeStore = (items, events = []) => model.normalizeStore({version: 3, items, events});
const atLeastOpen = makeItem("open-task", {name: "晨间阅读"});
const atLeastDone = makeItem("done-task", {name: "喝水", sortOrder: 2});
const holdingItem = makeItem("holding-task", {name: "不熬夜", direction: "atMost", sortOrder: 3});
const lapsedItem = makeItem("lapsed-task", {name: "少喝奶茶", direction: "atMost", sortOrder: 4});
const archivedItem = makeItem("archived-task", {name: "已归档", sortOrder: 5, archived: true});

/* —— 1. 唯一事实源：排除守住项，应做与完成同口径 —— */
{
    const storeWithHolding = makeStore(
        [atLeastOpen, atLeastDone, holdingItem, archivedItem],
        [doneEvent("done-task")],
    );
    const summary = summarizeTodayProgress(storeWithHolding, now);
    assert.deepEqual(summary, {total: 3, holding: 1, due: 2, done: 1, percent: 50},
        "1 项主动完成 + 1 项未完成 + 1 项守住：应做 2、完成 1、50%");

    const storeNoHolding = makeStore([atLeastOpen, atLeastDone, archivedItem], [doneEvent("done-task")]);
    assert.deepEqual(summarizeTodayProgress(storeNoHolding, now), {total: 2, holding: 0, due: 2, done: 1, percent: 50},
        "无顺延任务时口径不变");

    const storeHoldingOnly = makeStore([holdingItem, archivedItem]);
    assert.deepEqual(summarizeTodayProgress(storeHoldingOnly, now), {total: 1, holding: 1, due: 0, done: 0, percent: 0},
        "全部守住时无应做项，不产生 NaN");

    const storeLapsed = makeStore([atLeastOpen, holdingItem, lapsedItem], [doneEvent("lapsed-task")]);
    const lapsedSummary = summarizeTodayProgress(storeLapsed, now);
    assert.equal(lapsedSummary.holding, 1, "已破戒的 atMost 项不算守住");
    assert.equal(lapsedSummary.due, 2, "已破戒的 atMost 项仍计入应做");
}

/* —— 2. 顶栏 todayProgressLabel 与概览共用同口径 —— */
function loadTodayProgressHost() {
    const indexSource = fs.readFileSync(path.join(srcRoot, "index.ts"), "utf8");
    const ast = ts.createSourceFile("index.ts", indexSource, ts.ScriptTarget.Latest, true);
    const pluginClass = ast.statements.find(node => ts.isClassDeclaration(node));
    assert.ok(pluginClass, "plugin class must exist");
    const member = pluginClass.members.find(node => node.name?.getText(ast) === "todayProgressLabel");
    assert.ok(member, "Plugin.todayProgressLabel must exist");
    const hostJs = ts.transpileModule(`class ProgressHost {\n${member.getText(ast)}\n}`, {compilerOptions}).outputText;
    const ProgressHost = new Function(
        "t", "summarizeTodayProgress", "currentCalendarDate",
        `${hostJs}; return ProgressHost;`,
    )(
        (key, params = {}) => {
            if (key === "today.progressShort") return `已完成 ${params.done} / 应做 ${params.total}`;
            return key;
        },
        summarizeTodayProgress,
        () => now,
    );
    return new ProgressHost();
}

const progressHost = loadTodayProgressHost();
const renderOverview = store => renderTodayView({
    store, occasionStore: {version: 1, occasions: []}, currentStreaks: new Map(),
    bulkMode: false, bulkSelected: new Set(), todaySortMode: "manual", todayGroupMode: "none",
    collapsedTodayGroups: new Set(), completedCollapsed: false, pendingOnly: false, todayQuery: "",
    weekStripVisible: false, saveState: "idle", supportsCustomTab: false, appearance: "light",
    reducedMotion: true, bestStreakValue: 0, quickEntryNlp: false,
    isMobile: true,
});
const overviewCount = html => {
    const match = /<span class="lc-checkin__count"[^>]*>([\s\S]*?)<\/span>\s*<span class="lc-checkin__overview-caption"/.exec(html);
    assert.ok(match, "today view renders the overview count");
    return match[1].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
};

{
    const store = makeStore([atLeastOpen, atLeastDone, holdingItem], [doneEvent("done-task")]);
    progressHost.store = store;
    const topbar = progressHost.todayProgressLabel();
    assert.equal(topbar, "已完成 1 / 应做 2", "移动顶栏排除守住项：应做 2、完成 1");
    const html = renderOverview(store);
    assert.equal(overviewCount(html), "已完成 1 / 应做 2", "概览计数与顶栏完全一致");
    assert.match(html, /class="lc-checkin__overview-caption lc-checkin__overview-holding"[^>]*>另 1 项守住中，不计入应做</,
        "概览给出守住项口径说明并说明不计入应做");
    assert.match(html, /--overview-progress: 50%/, "进度环按应做口径 1/2=50%");
}
{
    const store = makeStore([atLeastOpen, atLeastDone], [doneEvent("done-task")]);
    progressHost.store = store;
    assert.equal(progressHost.todayProgressLabel(), "已完成 1 / 应做 2", "无顺延任务时顶栏保持原口径");
    const html = renderOverview(store);
    assert.equal(overviewCount(html), "已完成 1 / 应做 2", "无顺延任务时概览保持原口径");
    assert.doesNotMatch(html, /lc-checkin__overview-holding/, "无守住项时不渲染口径说明");
}
{
    const store = makeStore([holdingItem]);
    progressHost.store = store;
    assert.equal(progressHost.todayProgressLabel(), "已完成 0 / 应做 0", "全部守住时顶栏显示 0 / 0");
    const html = renderOverview(store);
    assert.equal(overviewCount(html), "已完成 0 / 应做 0", "全部守住时概览与顶栏一致");
    assert.match(html, /lc-checkin__overview-holding[^>]*>另 1 项守住中，不计入应做</, "全部守住时仍露出说明");
}
{
    progressHost.store = makeStore([]);
    assert.equal(progressHost.todayProgressLabel(), "", "今日无排期任务时顶栏不显示进度");
}

/* —— 3. 接线守门：两处生产渲染都委托 summarizeTodayProgress，不再各自计算 —— */
{
    const indexSource = fs.readFileSync(path.join(srcRoot, "index.ts"), "utf8");
    const fragmentsSource = fs.readFileSync(path.join(srcRoot, "render", "fragments.ts"), "utf8");
    const labelBody = indexSource.slice(indexSource.indexOf("private todayProgressLabel()"), indexSource.indexOf("private upcomingOccasionBadgeCount()"));
    assert.match(labelBody, /summarizeTodayProgress\(this\.store, currentCalendarDate\(\)\)/, "todayProgressLabel 委托单一口径");
    assert.doesNotMatch(labelBody, /isComplete\(/, "todayProgressLabel 不再自行数完成");
    const patchBlock = indexSource.slice(indexSource.indexOf("for (const surface of new Set(cards.map"), indexSource.indexOf("this.syncRecentRecordToast();", indexSource.indexOf("for (const surface of new Set(cards.map")));
    assert.match(patchBlock, /summarizeTodayProgress\(this\.store, date\)/, "局部刷新补丁也走同一口径");
    assert.doesNotMatch(patchBlock, /scheduledItems\.length/, "局部刷新补丁不再把守住项算入应做");
    assert.match(fragmentsSource, /const todayProgress = summarizeTodayProgress\(ctx\.store, now\)/, "概览渲染走同一口径");
    assert.match(fragmentsSource, /\$\{dueCount\}<\/span>/, "概览应做计数使用统一投影的 due");
    assert.match(fragmentsSource, /today\.progressNotCounted/, "概览保留口径说明");
}

/* —— 4. CSS：移动/紧凑/窄容器隐藏辅助说明时不得隐藏守住口径说明 —— */
{
    const workbench = fs.readFileSync(path.join(srcRoot, "ui", "workbench.scss"), "utf8");
    const preludeBlocks = workbench.matchAll(/([^{}]+)\{([^{}]*)\}/g);
    const offending = [];
    for (const match of preludeBlocks) {
        const selector = match[1].trim();
        const body = match[2];
        if (!/display:\s*none\s*;?/.test(body)) continue;
        const bare = /(^|[\s,])\.lc-checkin__overview-caption(?!:not\(\.lc-checkin__overview-holding\))/.exec(selector);
        if (bare) offending.push(selector.replace(/\s+/g, " "));
    }
    assert.deepEqual(offending, [], `隐藏说明的选择器必须豁免 .lc-checkin__overview-holding: ${offending.join(" | ")}`);
    const exempt = workbench.match(/\.lc-checkin__overview-caption:not\(\.lc-checkin__overview-holding\)/g) || [];
    assert.ok(exempt.length >= 3, `mobile / compact / 窄容器三处隐藏规则都应豁免守住说明（当前 ${exempt.length}）`);
}

/* —— 5. 真实 Chrome 390×844：移动端守住口径说明可见、>=12px、不横向溢出 —— */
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

function compileUiCss() {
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

const test = require("node:test");
test("打卡-01 真实计算：390×844 移动端守住口径说明可见且 >=12px", {timeout: 60000}, async t => {
    const chrome = systemChrome();
    if (!chrome) {
        t.skip("本机未安装系统 Chrome，跳过真实计算回归");
        return;
    }
    const css = compileUiCss();
    const html = renderOverview(makeStore([atLeastOpen, atLeastDone, holdingItem], [doneEvent("done-task")]));
    const overviewMatch = html.match(/<section class="[^"]*lc-checkin__overview[^"]*"[\s\S]*?<\/section>/);
    assert.ok(overviewMatch, "rendered today view contains overview section");
    const fixture = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>${css}</style><style>html,body{margin:0;height:100%}body{padding:0;background:#f6f7fb}</style></head>
<body><div class="lc-checkin-dialog-host lc-checkin-dialog-host--mobile lc-mobile lc-checkin-host--mobile lc-checkin-has-mobile-topbar" data-appearance="light" style="width:390px;height:844px;display:flex;flex-direction:column;overflow:hidden">
  <div class="lc-checkin__mobile-topbar" data-appearance="light" data-palette="default" data-page="today"><div class="lc-checkin__topbar-leading"></div><strong class="lc-checkin__topbar-title">今日</strong><div class="lc-checkin__topbar-trailing"><span class="lc-checkin__topbar-meta" role="status" aria-label="今日进度（已完成 / 应做）">已完成 1 / 应做 2</span></div></div>
  <div class="lc-checkin lc-checkin--today" data-appearance="light" data-density="comfortable" style="flex:1 1 auto;min-height:0;overflow:auto">
    <div class="lc-checkin__layout">${overviewMatch[0]}</div>
  </div>
</div></body></html>`;

    const {chromium} = require("playwright");
    const browser = await chromium.launch({channel: "chrome", headless: true});
    try {
        const context = await browser.newContext({viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true, deviceScaleFactor: 3});
        const page = await context.newPage();
        await page.setContent(fixture, {waitUntil: "load"});
        await page.waitForTimeout(120);
        const metrics = await page.evaluate(() => {
            const holding = document.querySelector(".lc-checkin__overview-holding");
            const pace = document.querySelector(".lc-checkin__overview-caption:not(.lc-checkin__overview-holding)");
            const meta = document.querySelector(".lc-checkin__topbar-meta");
            const rect = holding ? holding.getBoundingClientRect() : null;
            return {
                holdingDisplay: holding ? getComputedStyle(holding).display : null,
                holdingFont: holding ? parseFloat(getComputedStyle(holding).fontSize) : 0,
                holdingText: holding ? holding.textContent.trim() : "",
                holdingBox: rect ? {w: Math.round(rect.width), h: Math.round(rect.height)} : null,
                paceDisplay: pace ? getComputedStyle(pace).display : null,
                metaText: meta ? meta.textContent.trim() : "",
                metaWhiteSpace: meta ? getComputedStyle(meta).whiteSpace : "",
                overflowX: document.documentElement.scrollWidth > window.innerWidth,
            };
        });
        assert.notEqual(metrics.holdingDisplay, "none", "390×844 移动端守住口径说明必须可见");
        assert.equal(metrics.holdingText, "另 1 项守住中，不计入应做");
        assert.ok(metrics.holdingFont >= 12, `口径说明字号应 ≥12px，实际 ${metrics.holdingFont}px`);
        assert.ok(metrics.holdingBox && metrics.holdingBox.h > 0 && metrics.holdingBox.w > 0, "口径说明有实际占位");
        assert.equal(metrics.paceDisplay, "none", "移动端仍隐藏普通 atYourPace 辅助说明以省高度");
        assert.equal(metrics.metaText, "已完成 1 / 应做 2", "移动顶栏与概览同口径");
        assert.equal(metrics.metaWhiteSpace, "nowrap", "顶栏进度保持单行");
        assert.equal(metrics.overflowX, false, "390 宽不出现横向溢出");
    } finally {
        await browser.close();
    }
});

console.log("today-progress-parity tests passed: 顶栏/概览/局部刷新同口径 + 移动端口径说明可见");
