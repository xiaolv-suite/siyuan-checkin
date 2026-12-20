"use strict";
/* 移动 390 今日页折叠条触控回归（P2）：三处可点 <summary> 命中高度 ≥44px 且可折叠点击，桌面 1440 保持原紧凑高度。
   覆盖：今日行动轨迹 / 小驴全家桶·今日活动流（rich 今日页）与 先了解这几个入口（空态 onboard 今日页）。
   生产 renderTodayView + 真实编译 UI SCSS + 系统 Chrome（无则回退 Playwright 默认浏览器）headless 实测。 */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");
const sass = require("sass");

const root = path.resolve(__dirname, "..");
const srcRoot = path.join(root, "src");
const polish = fs.readFileSync(path.join(srcRoot, "ui", "polish.scss"), "utf8");

/* ── 1. 静态契约 ─────────────────────────────────────────────── */
const blockStart = polish.lastIndexOf("@media (max-width: 560px)");
assert.ok(blockStart > 0, "polish.scss must own the mobile summary touch block");
const block = polish.slice(blockStart);
assert.match(block, /\.lc-checkin--today \.lc-checkin__today-lifelog-fold > summary\s*\{[^}]*min-height:\s*44px;[^}]*box-sizing:\s*border-box;/s,
    "≤560 mobile must give lifelog-fold summaries a 44px hit box without overriding their flex/chevron layout");
assert.match(block, /\.lc-checkin--today \.lc-checkin__onboard-features > summary\s*\{[^}]*display:\s*list-item;[^}]*min-height:\s*44px;[^}]*box-sizing:\s*border-box;[^}]*line-height:\s*44px;/s,
    "≤560 mobile must keep onboard-features summary as list-item (native disclosure marker) while reaching 44px");
const baseScss = fs.readFileSync(path.join(srcRoot, "ui", "components", "_base.scss"), "utf8");
assert.match(baseScss, /\.lc-checkin__today-lifelog-fold\s*\{[\s\S]*?padding:\s*8px 12px;/, "details outer padding must stay unchanged");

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
const makeItem = (id, extra = {}) => ({
    id, name: id, icon: "✓", kind: "binary", target: 1, unit: "次", direction: "atLeast",
    schedule: { type: "daily" }, createdAt: "2026-01-01T00:00:00.000Z", createdDate: "2026-01-01", sortOrder: 1, ...extra,
});
const items = [makeItem("read", { name: "晨间阅读", icon: "📖", sortOrder: 1 }), makeItem("water", { name: "喝水", icon: "💧", sortOrder: 2 })];
const richStore = model.normalizeStore({ version: 3, items, events: [] });
const emptyStore = model.normalizeStore({ version: 3, items: [], events: [] });
function render(scenario, mobile) {
    const base = {
        currentStreaks: new Map(), streakRepairs: [], bulkMode: false, bulkSelected: new Set(),
        todaySortMode: "manual", todayGroupMode: "none", collapsedTodayGroups: new Set(),
        completedCollapsed: false, pendingOnly: false, todayQuery: "", weekStripVisible: true,
        saveState: "idle", supportsCustomTab: false, appearance: "light", reducedMotion: false,
        bestStreakValue: 0, bestStreakItem: undefined, quickEntryNlp: false, focusAvailable: true, isMobile: mobile,
    };
    return renderTodayView({
        ...base,
        store: scenario === "empty" ? emptyStore : richStore,
        occasionStore: { version: 1, occasions: [] },
    });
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
function layoutFixture(html, mobile) {
    const opening = /^<div([^>]*)>/.exec(html);
    const surfaceOpen = opening[0];
    const body = html.slice(surfaceOpen.length, html.lastIndexOf("</div>"));
    const topbar = mobile
        ? `<div class="lc-checkin__mobile-topbar" data-appearance="light" data-palette="default" data-page="today"><div class="lc-checkin__topbar-leading"><button class="lc-checkin__topbar-close" type="button">×</button></div><strong class="lc-checkin__topbar-title">今日</strong><div class="lc-checkin__topbar-trailing"><span class="lc-checkin__topbar-meta" role="status">已完成 0 / 应做 2</span></div></div>`
        : "";
    const nav = mobile
        ? `<nav class="lc-checkin__mobile-nav" aria-label="导航"><button type="button"><span>⌂</span><small>今日</small></button><button type="button"><span>▤</span><small>回顾</small></button><button type="button"><span>▦</span><small>重要日子</small></button><button type="button" class="lc-checkin__mobile-nav-add"><span>＋</span><small>新建</small></button></nav>`
        : "";
    return `<div class="lc-checkin-dialog-host${mobile ? " lc-checkin-dialog-host--mobile lc-mobile lc-checkin-host--mobile lc-checkin-has-mobile-topbar" : ""}" data-appearance="light" style="width:${mobile ? 390 : 1440}px;height:${mobile ? 844 : 900}px;display:flex;flex-direction:column;overflow:hidden">${topbar}${surfaceOpen}<div class="lc-checkin__layout">${body}</div></div>${nav}</div>`;
}

const test = require("node:test");
test("移动 390 今日页 3 处折叠 summary 命中高度 ≥44px 且可折叠，1440 保持紧凑（P2）", { timeout: 120000 }, async () => {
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
        const contexts = [
            { scenario: "rich", mobile: true, expectTexts: ["今日行动轨迹", "小驴全家桶"], expectCount: 2, minH: 44 },
            { scenario: "empty", mobile: true, expectTexts: ["先了解这几个入口", "今日行动轨迹", "小驴全家桶"], expectCount: 3, minH: 44 },
            { scenario: "rich", mobile: false, expectTexts: ["今日行动轨迹", "小驴全家桶"], expectCount: 2, maxH: 30 },
            { scenario: "empty", mobile: false, expectTexts: ["先了解这几个入口", "今日行动轨迹", "小驴全家桶"], expectCount: 3, maxH: 30 },
        ];
        for (const entry of contexts) {
            const html = render(entry.scenario, entry.mobile);
            const context = await browser.newContext(entry.mobile
                ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3 }
                : { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
            const page = await context.newPage();
            const fixture = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>${css}</style><style>html,body{margin:0;height:100%}body{padding:0;background:#f6f7fb}</style></head><body>${layoutFixture(html, entry.mobile)}</body></html>`;
            await page.setContent(fixture, { waitUntil: "load" });
            await page.waitForTimeout(100);
            const m = await page.evaluate(() => {
                const sels = ".lc-checkin--today .lc-checkin__today-lifelog-fold > summary, .lc-checkin--today .lc-checkin__onboard-features > summary";
                const sums = [...document.querySelectorAll(sels)];
                const surface = document.querySelector(".lc-checkin");
                const firstCard = document.querySelector(".lc-checkin__item");
                const toggle = [];
                for (const s of sums) {
                    const details = s.parentElement;
                    const before = details.open;
                    s.click();
                    const opened = details.open;
                    s.click();
                    const closed = details.open;
                    toggle.push({ before, opened, closed });
                }
                return {
                    summaries: sums.map((s) => { const b = s.getBoundingClientRect(); const cs = getComputedStyle(s); return { text: (s.textContent || "").trim().slice(0, 24), w: Math.round(b.width), h: Math.round(b.height), display: cs.display, hasMarker: cs.display === "list-item" || !!(s.querySelector("svg, .lc-checkin__chevron, [class*='chevron']")) }; }),
                    toggle,
                    overflowX: surface.scrollWidth > surface.clientWidth + 1 || document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
                    firstCardTop: firstCard ? Math.round(firstCard.getBoundingClientRect().top - surface.getBoundingClientRect().top) : null,
                };
            });
            const label = `${entry.scenario}-${entry.mobile ? "390" : "1440"}`;
            assert.equal(m.summaries.length, entry.expectCount, `${label}: 应渲染 ${entry.expectCount} 个今日折叠 summary，实际 ${JSON.stringify(m.summaries)}`);
            for (const expectText of entry.expectTexts) {
                assert.ok(m.summaries.some((s) => s.text.includes(expectText)), `${label}: 缺少折叠条 ${expectText}`);
            }
            for (const s of m.summaries) {
                assert.equal(s.hasMarker, true, `${label}: summary「${s.text}」必须保留可展开指示器（display=${s.display}）`);
                if (entry.mobile) {
                    assert.ok(s.h >= 44 && s.w >= 44, `${label}: summary「${s.text}」命中区应 ≥44×44，实际 ${s.w}×${s.h}`);
                    if (s.text.includes("先了解这几个入口")) assert.equal(s.display, "list-item", `${label}: 空态引导 summary 必须保留原生 list-item 指示器，实际 ${s.display}`);
                    else assert.equal(s.display, "flex", `${label}: lifelog summary 应保持 flex + 自定义 chevron，实际 ${s.display}`);
                } else {
                    assert.ok(s.h > 0 && s.h <= entry.maxH, `${label}: 桌面 summary「${s.text}」应保持紧凑原高度（≤${entry.maxH}），实际 ${s.h}`);
                }
            }
            for (const t of m.toggle) assert.deepEqual(t, { before: false, opened: true, closed: false }, `${label}: summary 点击应能折叠/展开 details`);
            assert.equal(m.overflowX, false, `${label}: 不得出现横向溢出`);
            if (entry.scenario === "rich" && entry.mobile) assert.ok(m.firstCardTop <= 430, `${label}: 首卡 y 不应受底部 summary 改动影响（实际 ${m.firstCardTop}）`);
            await context.close();
        }
    } finally {
        await browser.close();
    }
});
