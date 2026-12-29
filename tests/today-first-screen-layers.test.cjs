/* 打卡-02 回归：今日首屏信息层级收口。
   验收：
   1) 首卡上方横幅层数 <=2（概览层含内嵌七日条；下一步/优先提醒/重要日子统一收进唯一重点层）；
   2) 同一任务在首屏只出现一次（card / hero / 优先提醒 / 概览连续 / 专注候选不重复）；
   3) 列表首卡在 1440×900 与 390×844 下不再被推到 y≈653；
   4) 空态 / 普通有任务 / 守住顺延 三类数据回归；关键提醒（逾期、重要日子）仍可达。 */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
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

const now = new Date();
const model = loadProduction("model.ts");
const shared = loadProduction("shared.ts");
shared.currentCalendarDate = () => now;
const {renderTodayView} = loadProduction("render/fragments.ts");

const todayKey = model.dateKey(now);
const dayKey = offset => {
    const day = new Date(now);
    day.setDate(now.getDate() + offset);
    return model.dateKey(day);
};
const makeItem = (id, extra = {}) => ({
    id, name: id, icon: "✓", kind: "binary", target: 1, unit: "次", direction: "atLeast",
    schedule: {type: "daily"}, createdAt: "2026-01-01T00:00:00.000Z", createdDate: "2026-01-01", sortOrder: 1, ...extra,
});
const doneEvent = (itemId, value = 1) => ({
    id: `ev-${itemId}`, itemId, occurredAt: now.toISOString(), localDate: todayKey, value, unit: "次", kind: "checkin", source: "manual",
});
const makeOccasion = (id, name, extra = {}) => ({
    id, name, kind: "birthday", date: dayKey(1), recurrence: "annual", remindBeforeDays: 3, note: "",
    enabled: true, completedDates: [], createdAt: now.toISOString(), updatedAt: now.toISOString(), ...extra,
});

const items = [
    makeItem("read", {name: "晨间阅读", icon: "📖", sortOrder: 1, priority: "high"}),
    makeItem("water", {name: "喝水", icon: "💧", sortOrder: 2}),
    makeItem("run", {name: "晨跑 30 分钟", icon: "🏃", sortOrder: 3}),
    makeItem("meditate", {name: "冥想 10 分钟", icon: "🧘", sortOrder: 4}),
    makeItem("sleep", {name: "早睡", icon: "🌙", direction: "atMost", sortOrder: 5}),
];
const richStore = model.normalizeStore({version: 3, items, events: []});
const richOccasions = {version: 1, occasions: [
    makeOccasion("o-upcoming", "家人生日", {date: dayKey(1)}),
    makeOccasion("o-overdue", "补交年度体检预约", {kind: "scheduled", recurrence: "once", date: dayKey(-2), remindBeforeDays: 3}),
]};
const holdingItems = [
    makeItem("open", {name: "开放任务", sortOrder: 1}),
    makeItem("done", {name: "已完成任务", sortOrder: 2}),
    makeItem("hold", {name: "不熬夜", direction: "atMost", sortOrder: 3}),
];
const holdingStore = model.normalizeStore({version: 3, items: holdingItems, events: [doneEvent("done")]});
const emptyStore = model.normalizeStore({version: 3, items: [], events: []});

function render(scenario) {
    const base = {
        currentStreaks: new Map(), streakRepairs: [], bulkMode: false, bulkSelected: new Set(),
        todaySortMode: "manual", todayGroupMode: "none", collapsedTodayGroups: new Set(),
        completedCollapsed: false, pendingOnly: false, todayQuery: "", weekStripVisible: true,
        saveState: "idle", supportsCustomTab: false, appearance: "light", reducedMotion: true,
        bestStreakValue: 5, bestStreakItem: items[0], quickEntryNlp: false, focusAvailable: true,
    };
    if (scenario === "rich" || scenario === "rich-mobile") {
        return renderTodayView({...base, store: richStore, occasionStore: richOccasions, isMobile: scenario === "rich-mobile"});
    }
    if (scenario === "holding") {
        return renderTodayView({...base, store: holdingStore, occasionStore: {version: 1, occasions: []}, bestStreakValue: 3, bestStreakItem: holdingItems[1]});
    }
    if (scenario === "simple") {
        const store = model.normalizeStore({version: 3, items: [makeItem("solo", {name: "唯一任务"})], events: []});
        return renderTodayView({...base, store, occasionStore: {version: 1, occasions: []}, bestStreakValue: 0, bestStreakItem: undefined});
    }
    return renderTodayView({...base, store: emptyStore, occasionStore: {version: 1, occasions: []}, bestStreakValue: 0, bestStreakItem: undefined});
}

/* —— 1. 结构守门：两层结构与去重规则 —— */
{
    const fragmentsSource = fs.readFileSync(path.join(srcRoot, "render", "fragments.ts"), "utf8");
    assert.match(fragmentsSource, /data-today-focus/, "today view renders the single consolidated focus layer");
    assert.doesNotMatch(fragmentsSource, /firstVisiblePendingCardId/, "legacy hero duplication helper removed");
    assert.match(fragmentsSource, /const visiblePendingIds = visiblePendingCardIds\(pendingItems, ctx\)/, "visibility set drives dedupe");
    assert.match(fragmentsSource, /const displayPriorityEntries = priorityEntries\.filter/, "duplicate priority reminder titles are filtered out");
    assert.match(fragmentsSource, /entry\.source !== "checkin"\) return true;[\s\S]{0,200}visiblePendingIds\.has\(entry\.sourceId\)\) return false;/, "checkin reminders already shown as cards are not repeated");
    assert.match(fragmentsSource, /overviewFocusItem = focusCandidate && !visiblePendingIds\.has\(focusCandidate\.id\)/, "overview focus card is not repeated for visible tasks");
    assert.doesNotMatch(fragmentsSource, /overview-streak-name" title=/, "overview streak no longer repeats the task name");
    // 周条与重点层在概览/同一包裹之内，不再作为首卡上方的独立横幅兄弟
    const overviewStart = fragmentsSource.indexOf('<section class="${overviewClasses}"');
    const overviewEnd = fragmentsSource.indexOf("</section>", overviewStart);
    const overviewBlock = fragmentsSource.slice(overviewStart, overviewEnd);
    assert.match(overviewBlock, /lc-checkin__week-strip/, "week strip is embedded inside the overview layer");
    assert.ok(fragmentsSource.indexOf("${todayFocus}") > overviewEnd, "consolidated focus layer follows the overview layer");
    assert.doesNotMatch(fragmentsSource, /\$\{dashboardStrip\}\s*\$\{saveStatus\}\s*\$\{priorityReminder\}\s*\$\{occasionBanner\}/, "hero/reminder/occasion are no longer standalone sibling banners");
}

/* —— 2. 生产渲染结构：rich / holding / simple / empty —— */
{
    const rich = render("rich");
    assert.match(rich, /class="lc-checkin__today-focus" data-today-focus/, "rich scenario renders one focus layer");
    assert.match(rich, /data-priority-reminder/, "overdue reminder remains reachable inside focus layer");
    assert.match(rich, /lc-checkin__occasion-banner/, "upcoming occasion remains reachable inside focus layer");
    assert.doesNotMatch(rich, /lc-checkin__next-hero-title/, "hero task title is not repeated when next task is already first card");
    assert.doesNotMatch(rich, /lc-checkin__overview-streak-name/, "streak card no longer repeats task name");
    assert.equal((rich.match(/class="lc-checkin__overview(?:\s|")/g) || []).length, 1);
    const holding = render("holding");
    assert.match(holding, /lc-checkin__overview-holding/, "holding note stays visible in overview");
    assert.doesNotMatch(holding, /lc-checkin__next-hero-title"[^>]*>已完成任务/, "no repeated task hero");
    const simple = render("simple");
    assert.match(simple, /class="lc-checkin__overview(?:\s|")/, "simple pending task still renders overview");
    assert.doesNotMatch(simple, /data-priority-reminder/, "simple pending task name is not repeated as a checkin reminder");
    assert.doesNotMatch(simple, /lc-checkin__next-hero-title/, "simple pending task is not repeated in a hero");
    assert.match(simple, /data-item-id="solo"/, "task card remains");
    const empty = render("empty");
    assert.match(empty, /lc-checkin__empty/, "empty scenario still renders empty state");
    assert.doesNotMatch(empty, /data-today-focus/, "empty scenario has no focus layer");
}

/* —— 3. CSS 守门：概览内嵌周条 & 重点层间距 —— */
{
    const polish = fs.readFileSync(path.join(srcRoot, "ui", "polish.scss"), "utf8");
    assert.match(polish, /\.lc-checkin--today \.lc-checkin__overview > \.lc-checkin__week-strip\s*\{[^}]*grid-column:\s*1 \/ -1;[^}]*margin:\s*0 !important;/,
        "embedded week strip spans the overview grid without extra margin");
    assert.match(polish, /\.lc-checkin--today \.lc-checkin__today-focus\s*\{[^}]*display:\s*flex;[^}]*flex-direction:\s*column;[^}]*gap:\s*4px;[^}]*border:\s*1px solid var\(--lc-checkin-border\);[^}]*background:\s*var\(--lc-checkin-surface\);/,
        "consolidated focus layer renders as one compact surface card");
    assert.match(polish, /\.lc-checkin--today \.lc-checkin__today-focus > \*\s*\{[^}]*margin:\s*0 !important;[^}]*padding:\s*0 !important;[^}]*border:\s*0 !important;[^}]*background:\s*transparent !important;/,
        "focus layer parts drop their independent card chrome");
    assert.match(polish, /\.lc-checkin__today-focus\.lc-checkin__today-focus \.lc-checkin__occasion-chips\s*\{[^}]*display:\s*flex !important;[^}]*flex-wrap:\s*nowrap !important;[^}]*overflow-x:\s*auto !important;/,
        "narrow focus layer keeps occasion chips on a single horizontal scroll row");
}

/* —— 4. 真实 Chrome：1440×900 / 390×844 实算层数、可见任务次数与首卡 y —— */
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
function layoutFixture(html, mobile) {
    const opening = /^<div([^>]*)>/.exec(html);
    assert.ok(opening, "rendered today view starts with surface div");
    const surfaceOpen = opening[0];
    const body = html.slice(surfaceOpen.length, html.lastIndexOf("</div>"));
    const topbar = mobile
        ? `<div class="lc-checkin__mobile-topbar" data-appearance="light" data-palette="default" data-page="today"><div class="lc-checkin__topbar-leading"><button class="lc-checkin__topbar-close" type="button" data-action="close-dialog">×</button></div><strong class="lc-checkin__topbar-title">今日</strong><div class="lc-checkin__topbar-trailing"><span class="lc-checkin__topbar-meta" role="status">已完成 1 / 应做 2</span><button class="lc-checkin__topbar-utility">⌕</button><button class="lc-checkin__topbar-utility">⋯</button></div></div>`
        : "";
    const nav = mobile
        ? `<nav class="lc-checkin__mobile-nav" aria-label="导航"><button type="button"><span>⌂</span><small>今日</small></button><button type="button"><span>▤</span><small>回顾</small></button><button type="button"><span>▦</span><small>重要日子</small></button><button type="button" class="lc-checkin__mobile-nav-add"><span>＋</span><small>新建</small></button></nav>`
        : "";
    return `<div class="lc-checkin-dialog-host${mobile ? " lc-checkin-dialog-host--mobile lc-mobile lc-checkin-host--mobile lc-checkin-has-mobile-topbar" : ""}" data-appearance="light" style="width:${mobile ? 390 : 1440}px;height:${mobile ? 844 : 900}px;display:flex;flex-direction:column;overflow:hidden">${topbar}${surfaceOpen}<div class="lc-checkin__layout">${body}</div></div>${nav}</div>`;
}

const test = require("node:test");
test("打卡-02 真实计算：首屏横幅 <=2 层、任务名仅出现一次、首卡 y 不再被推到 ~653（1440/390 + 空态/守住回归）", {timeout: 90000}, async t => {
    const chrome = systemChrome();
    if (!chrome) {
        t.skip("本机未安装系统 Chrome，跳过真实计算回归");
        return;
    }
    const css = compiledUiCss();
    const {chromium} = require("playwright");
    const browser = await chromium.launch({headless: true, executablePath: chrome});
    try {
        const cases = [
            {scenario: "rich", mobile: false, task: "晨间阅读", maxCardTop: 500, minLayers: 2},
            {scenario: "rich-mobile", mobile: true, task: "晨间阅读", maxCardTop: 500},
            {scenario: "holding", mobile: false, task: "开放任务", maxCardTop: 500},
            {scenario: "holding", mobile: true, task: "开放任务", maxCardTop: 520},
            {scenario: "empty", mobile: false, expectCard: false},
            {scenario: "empty", mobile: true, expectCard: false},
            {scenario: "simple", mobile: false, task: "唯一任务", maxCardTop: 450},
            {scenario: "simple", mobile: true, task: "唯一任务", maxCardTop: 450},
        ];
        for (const entry of cases) {
            const html = render(entry.scenario);
            const context = await browser.newContext(entry.mobile
                ? {viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true, deviceScaleFactor: 3}
                : {viewport: {width: 1440, height: 900}, deviceScaleFactor: 1});
            const page = await context.newPage();
            const fixture = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>${css}</style><style>html,body{margin:0;height:100%}body{padding:0;background:#f6f7fb}</style></head><body>${layoutFixture(html, entry.mobile)}</body></html>`;
            await page.setContent(fixture, {waitUntil: "load"});
            await page.waitForTimeout(100);
            const label = `${entry.scenario}${entry.mobile ? "-mobile" : "-desktop"}`;
            const metrics = await page.evaluate(({taskName, expectCard}) => {
                const surface = document.querySelector(".lc-checkin");
                const surfaceTop = surface.getBoundingClientRect().top;
                const direct = [...surface.children];
                const bannerSelector = [".lc-checkin__overview", ".lc-checkin__week-strip", ".lc-checkin__today-focus", ".lc-checkin__next-hero", ".lc-checkin__priority-reminder", ".lc-checkin__occasion-banner"];
                const layerEls = direct.filter(el => bannerSelector.some(sel => el.matches(sel)) && getComputedStyle(el).display !== "none" && el.getBoundingClientRect().height > 0);
                const layerClasses = layerEls.map(el => el.className.split(" ")[0]);
                const visibleLeafText = [...document.querySelectorAll(".lc-checkin--today *")].filter(el => {
                    if (el.children.length > 0) return false;
                    if (el.offsetParent === null) return false;
                    const style = getComputedStyle(el);
                    if (style.display === "none" || style.visibility === "hidden") return false;
                    const rect = el.getBoundingClientRect();
                    return rect.width > 0 && rect.height > 0;
                });
                const occurrences = taskName
                    ? visibleLeafText.filter(el => (el.textContent || "").trim().includes(taskName)).map(el => `${el.tagName.toLowerCase()}.${String(el.className).split(" ")[0]}`)
                    : [];
                const firstCard = document.querySelector(".lc-checkin__item");
                const firstCardTop = firstCard ? Math.round(firstCard.getBoundingClientRect().top - surfaceTop) : null;
                const hero = document.querySelector(".lc-checkin__next-hero");
                const priority = document.querySelector(".lc-checkin__priority-reminder");
                const occasion = document.querySelector(".lc-checkin__occasion-banner");
                return {
                    layers: layerClasses,
                    layerCount: layerEls.length,
                    occurrences,
                    firstCardTop,
                    hasCard: Boolean(firstCard),
                    heroVisible: Boolean(hero && hero.getBoundingClientRect().height > 0 && getComputedStyle(hero).display !== "none"),
                    priorityText: priority?.textContent?.trim().slice(0, 80) || "",
                    occasionText: occasion?.textContent?.trim().slice(0, 80) || "",
                    overflowX: surface.scrollWidth > surface.clientWidth + 1,
                    weekStripInsideOverview: Boolean(document.querySelector(".lc-checkin__overview .lc-checkin__week-strip")),
                };
            }, {taskName: entry.task || "", expectCard: entry.expectCard !== false});
            assert.ok(metrics.layerCount <= 2, `${label}: 首卡上方横幅层数应 <=2，实际 ${metrics.layerCount}（${metrics.layers.join(", ")}）`);
            assert.equal(metrics.overflowX, false, `${label}: 不应横向溢出`);
            if (entry.expectCard === false) {
                assert.equal(metrics.hasCard, false, `${label}: 空态不应有任务卡`);
                assert.ok(metrics.layerCount <= 2, `${label}: 空态首屏横幅仍应 <=2 层，实际 ${metrics.layerCount}`);
            } else {
                assert.ok(metrics.firstCardTop !== null && metrics.firstCardTop <= entry.maxCardTop,
                    `${label}: 首卡 y 应 <= ${entry.maxCardTop}（不再 ~653），实际 ${metrics.firstCardTop}`);
                assert.equal(metrics.occurrences.length, 1, `${label}: 同一任务名在可见首屏应只出现 1 次，实际 ${JSON.stringify(metrics.occurrences)}`);
            }
            if (entry.scenario === "rich" || entry.scenario === "rich-mobile") {
                assert.equal(metrics.heroVisible, false, `${label}: 下一步任务已在首卡时 hero 不重复显示`);
                assert.ok(metrics.priorityText.includes("补交年度体检预约"), `${label}: 逾期提醒仍保留在重点层`);
                assert.ok(metrics.occasionText.includes("家人生日"), `${label}: 重要日子仍保留在重点层`);
                assert.equal(metrics.weekStripInsideOverview, true, `${label}: 七日条内嵌概览层`);
            }
            if (entry.scenario === "holding") {
                assert.ok(metrics.occurrences.includes("button.lc-checkin__item-name"), `${label}: 守住/普通任务卡仍展示`);
            }
            await context.close();
        }
    } finally {
        await browser.close();
    }
});

console.log("today-first-screen-layers tests passed: 首屏 <=2 层、任务名唯一、首卡 y 受控");
