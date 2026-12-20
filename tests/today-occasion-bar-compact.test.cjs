"use strict";
/* 打卡 P3（doc#194 遗留）：390×844 重点层「重要日子」条单行压缩回归。
   1) 静态契约：≤480px 容器内 banner 单行（图标+标题+横向滑动胶囊+管理），胶囊/管理入口维持 44px 触控，
      胶囊横向滚动可达；不改桌面规则、不改重点层 DOM 结构。
   2) 真实计算（生产 renderTodayView + 编译后真实 SCSS，Playwright 自带 headless shell）：
      390 rich/many 浅/深：banner 高度 <=58、首卡 y 上移、首屏横幅层数仍 <=2、
      胶囊/管理 44px、多胶囊横向可滚动且可滚到末尾、概览标签单行、无横向溢出、无 <12px 字号；
      1440 rich 浅/深桌面回归：banner 高度与首卡 y 不变差。 */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");
const sass = require("sass");

const root = path.resolve(__dirname, "..");
const srcRoot = path.join(root, "src");
const polish = fs.readFileSync(path.join(srcRoot, "ui", "polish.scss"), "utf8");

/* ── 1. 静态契约 ─────────────────────────────────────────────── */
const marker = "打卡 P3（doc#194 遗留）";
const blockStart = polish.indexOf(marker);
assert.ok(blockStart > 0, "polish.scss must own the P3 occasion bar compact block");
const block = polish.slice(blockStart);
assert.match(block, /@container lc5 \(max-width:\s*480px\)\s*\{[\s\S]*?\.lc-mobile \.lc-checkin\.lc-checkin--today \.lc-checkin__occasion-banner:not\(\.is-empty\)\s*\{[\s\S]*?flex-wrap:\s*nowrap !important;[\s\S]*?gap:\s*6px !important;[\s\S]*?padding:\s*4px 0 0 !important;[\s\S]*?margin:\s*0 !important;/s,
    "narrow mobile containers put the occasion banner on one nowrap row with compact padding");
assert.match(block, /\.lc-checkin__occasion-banner-body\s*\{[\s\S]*?> strong\s*\{[^}]*flex:\s*0 0 auto !important;[^}]*min-width:\s*0 !important;/s,
    "occasion title stays visible inline (not hidden) and does not shrink");
assert.match(block, /> \.lc-checkin__occasion-chips\s*\{[^}]*order:\s*2;[^}]*flex:\s*1 1 auto !important;[^}]*width:\s*auto !important;[^}]*max-width:\s*100% !important;[^}]*min-width:\s*0 !important;[^}]*display:\s*flex !important;[^}]*flex-wrap:\s*nowrap !important;[^}]*overflow-x:\s*auto !important;[^}]*overflow-y:\s*hidden !important;[^}]*padding:\s*0 !important;/s,
    "occasion chips share the row, flex to fill and remain horizontally scrollable");
// 44px 触控来自既有移动规则：胶囊 44px + 管理文字按钮 44px，不得在本单被删掉。
assert.match(polish, /\.lc-checkin__today-focus\.lc-checkin__today-focus \.lc-checkin__occasion-chip\s*\{[^}]*min-height:\s*44px !important;/,
    "existing 44px occasion chip rule must remain");
assert.match(polish, /\.lc-checkin__streak-repair-btn, \.lc-checkin__occ?asion-chip,[\s\S]*?min-height:\s*44px !important;/);
assert.doesNotMatch(block, /#lv-desktop-launchpad-popover|#lv-launchpad-sheet-mask|\.lv-qw-mask/, "compact rule must stay scoped under .lc-checkin (no global kit leak)");

/* ── 2. 生产渲染 + 真实浏览器计算 ─────────────────────────────── */
const compilerOptions = { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS };
const productionModules = new Map();
function loadProduction(relative) {
    const filename = path.resolve(srcRoot, relative);
    if (productionModules.has(filename)) return productionModules.get(filename).exports;
    const module = { exports: {} };
    productionModules.set(filename, module);
    const code = ts.transpileModule(fs.readFileSync(filename, "utf8"), { compilerOptions }).outputText;
    const localRequire = (name) => {
        assert.ok(name.startsWith("."), `fixture only loads local production dependencies: ${name}`);
        const next = path.resolve(path.dirname(filename), `${name}.ts`);
        return loadProduction(path.relative(srcRoot, next));
    };
    new Function("require", "exports", "module", code)(localRequire, module.exports, module);
    return module.exports;
}
const now = new Date();
const model = loadProduction("model.ts");
loadProduction("shared.ts").currentCalendarDate = () => now;
const { renderTodayView } = loadProduction("render/fragments.ts");
const todayKey = model.dateKey(now);
const dayKey = (offset) => { const d = new Date(now); d.setDate(now.getDate() + offset); return model.dateKey(d); };
const makeItem = (id, extra = {}) => ({
    id, name: id, icon: "✓", kind: "binary", target: 1, unit: "次", direction: "atLeast",
    schedule: { type: "daily" }, createdAt: "2026-01-01T00:00:00.000Z", createdDate: "2026-01-01", sortOrder: 1, ...extra,
});
const makeOccasion = (id, name, extra = {}) => ({
    id, name, kind: "birthday", date: dayKey(1), recurrence: "annual", remindBeforeDays: 3, note: "",
    enabled: true, completedDates: [], createdAt: now.toISOString(), updatedAt: now.toISOString(), ...extra,
});
const items = [
    makeItem("read", { name: "晨间阅读", icon: "📖", sortOrder: 1, priority: "high" }),
    makeItem("water", { name: "喝水", icon: "💧", sortOrder: 2 }),
    makeItem("run", { name: "晨跑 30 分钟", icon: "🏃", sortOrder: 3 }),
    makeItem("meditate", { name: "冥想 10 分钟", icon: "🧘", sortOrder: 4 }),
    makeItem("sleep", { name: "早睡", icon: "🌙", direction: "atMost", sortOrder: 5 }),
];
const store = model.normalizeStore({ version: 3, items, events: [] });
const richOccasions = { version: 1, occasions: [
    makeOccasion("o-upcoming", "家人生日", { date: dayKey(1) }),
    makeOccasion("o-overdue", "补交年度体检预约", { kind: "scheduled", recurrence: "once", date: dayKey(-2), remindBeforeDays: 3 }),
] };
const manyOccasions = { version: 1, occasions: [
    makeOccasion("m1", "妈妈生日", { kind: "birthday", date: dayKey(0) }),
    makeOccasion("m2", "家人生日", { kind: "birthday", date: dayKey(1) }),
    makeOccasion("m3", "结婚纪念日", { kind: "anniversary", date: dayKey(1), recurrence: "annual" }),
    makeOccasion("m4", "年度体检预约", { kind: "scheduled", date: dayKey(0), recurrence: "once" }),
] };
function render(scenario, mobile, theme = "light") {
    const base = {
        currentStreaks: new Map(), streakRepairs: [], bulkMode: false, bulkSelected: new Set(),
        todaySortMode: "manual", todayGroupMode: "none", collapsedTodayGroups: new Set(),
        completedCollapsed: false, pendingOnly: false, todayQuery: "", weekStripVisible: true,
        saveState: "idle", supportsCustomTab: false, appearance: theme === "dark" ? "dark" : "light", reducedMotion: true,
        bestStreakValue: 5, bestStreakItem: items[0], quickEntryNlp: false, focusAvailable: true, isMobile: mobile,
    };
    return renderTodayView({ ...base, store, occasionStore: scenario === "many" ? manyOccasions : richOccasions, isMobile: mobile });
}
function compiledUiCss() {
    const dir = path.join(srcRoot, "ui");
    const order = ["tokens", "components", "workbench", "content-responsive", "maintenance-responsive", "interaction-states", "review-detail", "review-workspace", "reminder-delivery", "reminder-density", "polish"];
    return order.filter((file) => fs.existsSync(path.join(dir, `${file}.scss`))).map((file) =>
        sass.compile(path.join(dir, `${file}.scss`), { style: "expanded", loadPaths: [dir, path.join(dir, "components")], quietDeps: true }).css,
    ).join("\n");
}
function systemChrome() {
    return [
        process.env.CHROME_PATH,
        "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
        "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
        process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, "Google", "Chrome", "Application", "chrome.exe") : "",
        "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
        "/usr/bin/google-chrome",
        "/usr/bin/google-chrome-stable",
    ].filter(Boolean).find((candidate) => fs.existsSync(candidate));
}
function layoutFixture(html, mobile, theme = "light") {
    const opening = /^<div([^>]*)>/.exec(html);
    const surfaceOpen = opening[0];
    const body = html.slice(surfaceOpen.length, html.lastIndexOf("</div>"));
    const topbar = mobile
        ? `<div class="lc-checkin__mobile-topbar" data-appearance="${theme}" data-palette="default" data-page="today"><div class="lc-checkin__topbar-leading"><button class="lc-checkin__topbar-close" type="button" data-action="close-dialog">×</button></div><strong class="lc-checkin__topbar-title">今日</strong><div class="lc-checkin__topbar-trailing"><span class="lc-checkin__topbar-meta" role="status">已完成 1 / 应做 2</span><button class="lc-checkin__topbar-utility">⌕</button><button class="lc-checkin__topbar-utility">⋯</button></div></div>`
        : "";
    const nav = mobile
        ? `<nav class="lc-checkin__mobile-nav" aria-label="导航"><button type="button"><span>⌂</span><small>今日</small></button><button type="button"><span>▤</span><small>回顾</small></button><button type="button"><span>▦</span><small>重要日子</small></button><button type="button" class="lc-checkin__mobile-nav-add"><span>＋</span><small>新建</small></button></nav>`
        : "";
    return `<div class="lc-checkin-dialog-host${mobile ? " lc-checkin-dialog-host--mobile lc-mobile lc-checkin-host--mobile lc-checkin-has-mobile-topbar" : ""}" data-appearance="${theme}" style="width:${mobile ? 390 : 1440}px;height:${mobile ? 844 : 900}px;display:flex;flex-direction:column;overflow:hidden">${topbar}${surfaceOpen}<div class="lc-checkin__layout">${body}</div></div>${nav}</div>`;
}

const test = require("node:test");
test("打卡 P3 真实计算：390 重要日子条单行压缩（banner ≤58px、首卡上移）、44px 胶囊/管理可横向滑动；1440 回归", { timeout: 120000 }, async () => {
    const css = compiledUiCss();
    const { chromium } = require("playwright");
    const chrome = systemChrome();
    let browser;
    try {
        browser = await chromium.launch({ headless: true, ...(chrome ? { executablePath: chrome } : {}) });
    } catch (error) {
        if (!chrome && /Executable doesn't exist|browserType\.launch/.test(String(error && error.message))) return;
        throw error;
    }
    try {
        const mobileCases = [
            { scenario: "rich", theme: "light", maxCardTop: 420, maxBannerH: 58 },
            { scenario: "rich", theme: "dark", maxCardTop: 420, maxBannerH: 58 },
            { scenario: "many", theme: "light", maxCardTop: 360, maxBannerH: 58 },
            { scenario: "many", theme: "dark", maxCardTop: 360, maxBannerH: 58 },
        ];
        const themeSamples = {};
        for (const entry of mobileCases) {
            const html = render(entry.scenario, true, entry.theme);
            const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3 });
            const page = await context.newPage();
            const fixture = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>${css}</style><style>html,body{margin:0;height:100%}body{padding:0;background:#f6f7fb}</style></head><body data-theme-mode="${entry.theme}">${layoutFixture(html, true, entry.theme)}</body></html>`;
            await page.setContent(fixture, { waitUntil: "load" });
            await page.waitForTimeout(100);
            const m = await page.evaluate(() => {
                const surface = document.querySelector(".lc-checkin");
                const surfaceTop = surface.getBoundingClientRect().top;
                const R = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { top: Math.round(b.top - surfaceTop), bottom: Math.round(b.bottom - surfaceTop), h: Math.round(b.height), w: Math.round(b.width), left: Math.round(b.left) }; };
                const banner = document.querySelector(".lc-checkin__occasion-banner");
                const title = banner && banner.querySelector(".lc-checkin__occasion-banner-body > strong");
                const chips = banner && banner.querySelector(".lc-checkin__occasion-chips");
                const chipEls = [...(banner ? banner.querySelectorAll(".lc-checkin__occasion-chip") : [])];
                const manage = banner ? [...banner.querySelectorAll(":scope > .lc-checkin__text-button")].find((b) => (b.textContent || "").includes("管理")) : null;
                const firstCard = document.querySelector(".lc-checkin__item");
                const direct = [...surface.children];
                const bannerSelector = [".lc-checkin__overview", ".lc-checkin__week-strip", ".lc-checkin__today-focus", ".lc-checkin__next-hero", ".lc-checkin__priority-reminder", ".lc-checkin__occasion-banner"];
                const layerCount = direct.filter((el) => bannerSelector.some((sel) => el.matches(sel)) && getComputedStyle(el).display !== "none" && el.getBoundingClientRect().height > 0).length;
                let scrollReached = 0;
                if (chips) { chips.scrollLeft = 9999; scrollReached = chips.scrollLeft; }
                const labels = [...document.querySelectorAll(".lc-checkin__overview-label")].map((l) => ({ h: Math.round(l.getBoundingClientRect().height), ws: getComputedStyle(l).whiteSpace, to: getComputedStyle(l).textOverflow }));
                const smallFonts = [];
                for (const el of document.querySelectorAll(".lc-checkin--today *")) {
                    const fs = parseFloat(getComputedStyle(el).fontSize);
                    if (fs > 0 && fs < 12) { smallFonts.push(`${String(el.className).slice(0, 24)}:${fs}`); if (smallFonts.length >= 5) break; }
                }
                const surfaceStyle = getComputedStyle(surface);
                return {
                    appearance: surface.getAttribute("data-appearance"),
                    themeColors: {
                        surfaceBg: surfaceStyle.backgroundColor,
                        surfaceColor: surfaceStyle.color,
                        cardBg: firstCard ? getComputedStyle(firstCard).backgroundColor : null,
                        cardColor: firstCard ? getComputedStyle(firstCard).color : null,
                    },
                    bannerH: banner ? Math.round(banner.getBoundingClientRect().height) : null,
                    bannerWrap: banner ? getComputedStyle(banner).flexWrap : null,
                    bannerDisplay: banner ? getComputedStyle(banner).display : null,
                    titleRect: R(title), titleText: title ? title.textContent.trim() : "",
                    chipsRect: R(chips), chipsOverflowX: chips ? getComputedStyle(chips).overflowX : null,
                    chipCount: chipEls.length, chipHeights: chipEls.map((c) => Math.round(c.getBoundingClientRect().height)),
                    manageRect: R(manage), manageText: manage ? manage.textContent.trim() : "",
                    card1Top: firstCard ? Math.round(firstCard.getBoundingClientRect().top - surfaceTop) : null,
                    layerCount,
                    weekStripInsideOverview: Boolean(document.querySelector(".lc-checkin__overview .lc-checkin__week-strip")),
                    chipsScroll: chips ? { scrollW: chips.scrollWidth, clientW: chips.clientWidth, scrollLeft: scrollReached } : null,
                    labels,
                    surfaceOverflowX: surface.scrollWidth > surface.clientWidth + 1,
                    docOverflowX: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
                    smallFonts,
                };
            });
            const label = `${entry.scenario}-390-${entry.theme}`;
            themeSamples[label] = m.themeColors;
            assert.equal(m.appearance, entry.theme, `${label}: 表面 data-appearance 必须跟随主题`);
            assert.ok(m.bannerH !== null && m.bannerH <= entry.maxBannerH, `${label}: 重要日子条高度应 <= ${entry.maxBannerH}px，实际 ${m.bannerH}`);
            assert.equal(m.bannerWrap, "nowrap", `${label}: 重要日子条应单行不换行`);
            assert.ok(m.titleRect && m.titleRect.w > 20 && m.titleText.length > 0, `${label}: 标题仍可见（不可隐藏重要日子信息）`);
            assert.equal(m.chipsOverflowX, "auto", `${label}: 胶囊容器保持横向滑动`);
            assert.ok(m.chipCount >= 1, `${label}: 至少渲染一个胶囊`);
            assert.ok(m.chipHeights.every((h) => h >= 44), `${label}: 胶囊触控高度应 >=44px，实际 ${JSON.stringify(m.chipHeights)}`);
            assert.ok(m.manageRect && m.manageRect.h >= 44 && m.manageRect.w >= 44 && m.manageText === "管理", `${label}: 管理入口应可见且 >=44px，实际 ${JSON.stringify(m.manageRect)}`);
            assert.ok(m.card1Top !== null && m.card1Top <= entry.maxCardTop, `${label}: 首卡 y 应 <= ${entry.maxCardTop}，实际 ${m.card1Top}`);
            assert.ok(m.layerCount <= 2, `${label}: 首卡上方横幅层数仍应 <=2，实际 ${m.layerCount}`);
            assert.equal(m.weekStripInsideOverview, true, `${label}: 七日条仍内嵌概览层`);
            assert.ok(m.labels.every((l) => l.h <= 20 && l.ws === "nowrap" && l.to === "ellipsis"), `${label}: 打卡-04 概览标签单行不回归`);
            assert.equal(m.surfaceOverflowX, false, `${label}: 表面不应横向溢出`);
            assert.equal(m.docOverflowX, false, `${label}: 文档不应横向溢出`);
            assert.deepEqual(m.smallFonts, [], `${label}: 今日页不应出现 <12px 计算字号`);
            if (entry.scenario === "many") {
                assert.ok(m.chipsScroll && m.chipsScroll.scrollW > m.chipsScroll.clientW, `${label}: 多胶囊时应产生横向滚动（scrollW ${m.chipsScroll && m.chipsScroll.scrollW} > clientW ${m.chipsScroll && m.chipsScroll.clientW}）`);
                assert.ok(m.chipsScroll.scrollLeft > 0, `${label}: 胶囊条必须能横向滚动到后段（scrollLeft=${m.chipsScroll && m.chipsScroll.scrollLeft}）`);
            }
            await context.close();
        }
        // 真实主题校验：light/dark 两轮的有效计算背景色/前景色必须不同（不再只比 data 属性或 class）。
        for (const scenario of ["rich", "many"]) {
            const light = themeSamples[`${scenario}-390-light`];
            const dark = themeSamples[`${scenario}-390-dark`];
            assert.ok(light && dark, `${scenario}-390: 缺少浅/深主题采样`);
            assert.notEqual(light.surfaceBg, dark.surfaceBg, `${scenario}-390: 浅/深表面有效背景色应不同（light=${light.surfaceBg} dark=${dark.surfaceBg}）`);
            assert.notEqual(light.surfaceColor, dark.surfaceColor, `${scenario}-390: 浅/深表面有效前景色应不同（light=${light.surfaceColor} dark=${dark.surfaceColor}）`);
        }
        for (const theme of ["light", "dark"]) {
            const html = render("rich", false, theme);
            const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
            const page = await context.newPage();
            const fixture = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><style>${css}</style><style>html,body{margin:0;height:100%}body{padding:0;background:#f6f7fb}</style></head><body data-theme-mode="${theme}">${layoutFixture(html, false, theme)}</body></html>`;
            await page.setContent(fixture, { waitUntil: "load" });
            await page.waitForTimeout(100);
            const m = await page.evaluate(() => {
                const surface = document.querySelector(".lc-checkin");
                const surfaceTop = surface.getBoundingClientRect().top;
                const banner = document.querySelector(".lc-checkin__occasion-banner");
                const chips = banner && banner.querySelector(".lc-checkin__occasion-chips");
                const chip = banner && banner.querySelector(".lc-checkin__occasion-chip");
                const firstCard = document.querySelector(".lc-checkin__item");
                const surfaceStyle = getComputedStyle(surface);
                return {
                    appearance: surface.getAttribute("data-appearance"),
                    themeColors: {
                        surfaceBg: surfaceStyle.backgroundColor,
                        surfaceColor: surfaceStyle.color,
                    },
                    bannerH: banner ? Math.round(banner.getBoundingClientRect().height) : null,
                    bannerWrap: banner ? getComputedStyle(banner).flexWrap : null,
                    chipsOverflowX: chips ? getComputedStyle(chips).overflowX : null,
                    chipH: chip ? Math.round(chip.getBoundingClientRect().height) : null,
                    card1Top: firstCard ? Math.round(firstCard.getBoundingClientRect().top - surfaceTop) : null,
                };
            });
            const label = `rich-1440-${theme}`;
            themeSamples[label] = m.themeColors;
            assert.equal(m.appearance, theme, `${label}: 表面 data-appearance 必须跟随主题`);
            assert.ok(m.bannerH !== null && m.bannerH <= 45, `${label}: 桌面 banner 高度不应变差（期望 <=45px），实际 ${m.bannerH}`);
            assert.equal(m.chipsOverflowX, "visible", `${label}: 桌面胶囊保持原流式布局（不套用窄屏横向滚动）`);
            assert.ok(m.chipH !== null && m.chipH <= 36, `${label}: 桌面胶囊尺寸不应被移动 44px 规则撑大`);
            assert.ok(m.card1Top !== null && m.card1Top <= 470, `${label}: 桌面首卡 y 不变差（期望 <=470），实际 ${m.card1Top}`);
            await context.close();
        }
        const deskLight = themeSamples["rich-1440-light"];
        const deskDark = themeSamples["rich-1440-dark"];
        assert.notEqual(deskLight.surfaceBg, deskDark.surfaceBg, `rich-1440: 浅/深表面有效背景色应不同（light=${deskLight.surfaceBg} dark=${deskDark.surfaceBg}）`);
        assert.notEqual(deskLight.surfaceColor, deskDark.surfaceColor, `rich-1440: 浅/深表面有效前景色应不同（light=${deskLight.surfaceColor} dark=${deskDark.surfaceColor}）`);
    } finally {
        await browser.close();
    }
});
