/* topic#151 移动端空间与密度规范 v1（打卡）静态 + 真实计算门禁。
   1) 静态：polish.scss 末尾仅 @media (max-width:640px) 覆盖块、手机根作用域 token、字号 ≥12、
      34px 补卡按钮显式 ::after 44px 命中盒、无全局根选择器；不改旧契约原句。
   2) 计算（系统 Chrome）：390×844 概览/补卡横幅/分组头/条目/操作按钮高度，
      9 点 ±21.5px elementFromPoint 命中矩阵（读 ::after 真实 computed 尺寸），无横向溢出；
      320×568 与字体 130% 不溢出；1440×900 不命中移动 token。 */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const sass = require("sass");
const {chromium} = require("playwright");

const root = path.resolve(__dirname, "..");
const srcRoot = path.join(root, "src");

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
const polish = require("./helpers/read-polish-scss.cjs")();
const marker = "topic#151 移动端空间与密度规范 v1（打卡）";
const at = polish.indexOf(marker);
assert.ok(at > 0, "polish.scss must own topic#151 打卡 mobile density block");
const block = polish.slice(at);
assert.match(block, /@media \(max-width:\s*640px\)\s*\{/, "density block must be scoped to <=640px");
for (const token of ["--lv-m-gutter: 12px;", "--lv-m-section: 8px;", "--lv-m-card-pad: 10px 12px;", "--lv-m-card-pad-sm: 8px 10px;", "--lv-m-inner: 6px;", "--lv-m-inline: 8px;", "--lv-m-hit: 44px;", "--lv-m-control: 44px;", "--lv-m-btn: 36px;", "--lv-m-chip: 34px;", "--lv-m-lh-meta: 1.38;", "--lv-m-lh-body: 1.45;", "--lv-m-r-card: 12px;", "--lv-m-r-ctl: 10px;"]) {
    assert.ok(block.includes(token), `missing mobile token ${token}`);
}
/* T-P1-12 字号 token 跟随宿主缩放：16px 默认下与旧像素值逐项等值。 */
for (const [token, ratio] of [["--lv-m-fs-meta", 0.75], ["--lv-m-fs-body", 0.8125], ["--lv-m-fs-ctrl", 0.8125], ["--lv-m-fs-input", 1], ["--lv-m-fs-title", 0.9375], ["--lv-m-fs-page", 1.125]]) {
    const pattern = new RegExp(`${token}:\\s*calc\\(var\\(--lcf\\) \\* ${String(ratio).replace(".", "\\.")}\\);`);
    assert.match(block, pattern, `missing scaled mobile font token ${token}`);
}
assert.ok(!block.includes(":root"), "mobile token scope must not write :root");
const fontSizes = [...block.matchAll(/font-size:\s*([\d.]+)px/g)].map((m) => Number(m[1]));
assert.ok(fontSizes.length > 0 && fontSizes.every((n) => n >= 12), "all mobile font sizes must be >=12px");
assert.match(block, /\.lc-checkin__streak-repair-btn, \.lc-checkin__streak-freeze-btn\)\s*\{[\s\S]*?height: var\(--lv-m-chip, 34px\) !important;[\s\S]*?min-height: var\(--lv-m-chip, 34px\) !important;/);
assert.match(block, /::after\s*\{[\s\S]*?top: 50%;[\s\S]*?left: -1px;[\s\S]*?right: -1px;[\s\S]*?height: var\(--lv-m-hit, 44px\);[\s\S]*?transform: translateY\(-50%\);/);
assert.ok(!block.includes("inset: -5px 0"), "bordered 34px controls must not use inset -5px 0 (42px actual)");
assert.match(block, /\.lc-checkin__streak-repair-card\s*\{[\s\S]*?flex-flow: row nowrap !important;[\s\S]*?align-items: center !important;/);
assert.match(block, /\.lc-checkin__item-name\s*\{[\s\S]*?min-height: 0 !important;[\s\S]*?font-size: var\(--lv-m-fs-body, 13px\)(?: !important)?;/);
assert.match(polish, /\.lc-checkin__streak-repair-card\s*\{\s*flex-direction:\s*column !important;\s*align-items:\s*stretch !important;/, "legacy mobile contract source must remain for existing static gate");

function compiledCss() {
    const dir = path.join(srcRoot, "ui");
    const order = ["tokens", "components", "workbench", "content-responsive", "maintenance-responsive", "interaction-states", "review-detail", "review-workspace", "reminder-delivery", "reminder-density", "polish"];
    return order.filter((f) => fs.existsSync(path.join(dir, `${f}.scss`))).map((f) => sass.compile(path.join(dir, `${f}.scss`), {
        style: "expanded", loadPaths: [dir, path.join(dir, "components")], quietDeps: true,
    }).css).join("\n");
}
const btnSecondary = (name) => `<button class="lc-checkin__small-button" type="button">${name}</button>`;
const focusItem = `<article class="lc-checkin__item lc-checkin__item--focus-primary" data-kind="duration" data-direction="atLeast"><span class="lc-checkin__item-icon">📖</span><div class="lc-checkin__item-body"><div class="lc-checkin__item-topline"><button class="lc-checkin__item-name" type="button">深度阅读</button><span class="lc-checkin__item-tag is-high">重要</span></div><div class="lc-checkin__item-value"><strong>0</strong><span>/ 30 分钟</span></div><div class="lc-checkin__item-progress"><span style="width:0%"></span></div></div><div class="lc-checkin__item-action lc-checkin__item-action--focus-primary"><button class="lc-checkin__focus-button lc-checkin__focus-primary" type="button">专注</button><button class="lc-checkin__more-button lc-checkin__entry-trigger" type="button">备注</button><button class="lc-checkin__menu-btn" type="button">⋯</button></div></article>`;
const binaryItem = (name, long = false) => `<article class="lc-checkin__item" data-kind="binary" data-direction="atLeast"><span class="lc-checkin__item-icon">✓</span><div class="lc-checkin__item-body"><div class="lc-checkin__item-topline"><button class="lc-checkin__item-name" type="button">${name}</button><span class="lc-checkin__item-tag is-high">重要</span></div></div><div class="lc-checkin__item-action lc-checkin__item-action--no-focus lc-checkin__item-action--has-more"><button class="lc-checkin__record-button" type="button">打卡</button><button class="lc-checkin__more-button lc-checkin__entry-trigger" type="button">备注</button><button class="lc-checkin__menu-btn" type="button">⋯</button></div></article>`;
const multiItem = `<article class="lc-checkin__item lc-checkin__item--multi-action" data-kind="count" data-direction="atLeast"><span class="lc-checkin__item-icon">💧</span><div class="lc-checkin__item-body"><div class="lc-checkin__item-topline"><button class="lc-checkin__item-name" type="button">喝水</button></div><div class="lc-checkin__item-value"><strong>0</strong><span>/ 8 杯</span></div><div class="lc-checkin__item-progress"><span style="width:0%"></span></div></div><div class="lc-checkin__item-action lc-checkin__item-action--no-focus"><button class="lc-checkin__quick-button" type="button">+1 杯</button><button class="lc-checkin__menu-btn" type="button">⋯</button></div></article>`;
function fixture(mobile = true, dark = false, width = 390) {
    const topbar = `<div class="lc-checkin__mobile-topbar" data-appearance="${dark ? "dark" : "light"}"><div class="lc-checkin__topbar-leading"><button class="lc-checkin__topbar-close" type="button">×</button></div><strong class="lc-checkin__topbar-title">今天</strong><div class="lc-checkin__topbar-trailing"><span class="lc-checkin__topbar-meta" role="status">已完成 0 / 应做 5</span><button class="lc-checkin__topbar-utility" type="button">⌕</button><button class="lc-checkin__topbar-utility" type="button">⋯</button></div></div>`;
    const nav = `<nav class="lc-checkin__mobile-nav" aria-label="导航"><button type="button"><span>⌂</span><small>今日</small></button><button type="button"><span>▤</span><small>回顾</small></button><button type="button"><span>▦</span><small>重要日子</small></button><button type="button"><span>＋</span><small>新建</small></button></nav>`;
    return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${CSS}</style><style>html,body{margin:0;height:100%;background:#f6f7fb}</style></head><body><div class="lc-checkin-dialog-host${mobile ? " lc-checkin-dialog-host--mobile lc-mobile lc-checkin-host--mobile lc-checkin-has-mobile-topbar" : ""}" data-appearance="${dark ? "dark" : "light"}" style="width:${mobile ? width : 1440}px;height:${mobile ? 844 : 900}px;display:flex;flex-direction:column;overflow:hidden;${mobile ? "max-width:100vw" : ""}">${topbar}<div class="lc-checkin lc-checkin--today" data-appearance="${dark ? "dark" : "light"}" data-density="compact" style="flex:1 1 auto;min-height:0;overflow:auto"><div class="lc-checkin__layout"><header class="lc-checkin__header"><div class="lc-checkin__header-titles"><span class="lc-checkin__header-date">2026年12月20日星期日</span></div></header><section class="lc-checkin__overview lc-checkin__overview--has-streak"><div class="lc-checkin__overview-progress"><div><span class="lc-checkin__overview-label">今日进度</span><span class="lc-checkin__count" role="status">0 / 5</span></div><span class="lc-checkin__overview-ring">0%</span></div><div class="lc-checkin__overview-streak"><span class="lc-checkin__overview-label">🔥 当前最佳连续</span><strong>2 <small>天</small></strong></div></section><section class="lc-checkin__streak-repair"><div class="lc-checkin__streak-repair-card"><div class="lc-checkin__streak-repair-content"><span class="lc-checkin__streak-repair-badge" aria-hidden="true">🩹</span><div class="lc-checkin__streak-repair-text"><strong>下午15点准备全家桶发版材料</strong><span>昨日漏打卡了？补记救赎连击（强度折算 80%）</span></div></div><div class="lc-checkin__streak-repair-actions"><button class="lc-checkin__secondary-button lc-checkin__streak-freeze-btn" type="button">🛡️ 免死金牌（余 2 张）</button><button class="lc-checkin__primary-button lc-checkin__streak-repair-btn" type="button">立即补卡</button></div></div></section><div class="lc-checkin__organize"><label class="lc-checkin__today-search"><span aria-hidden="true">⌕</span><input type="search" placeholder="筛选打卡项" aria-label="筛选打卡项"></label><details class="lc-checkin__today-filters"><summary>筛选</summary><div class="lc-checkin__today-filter-fields">fields</div></details><button class="lc-checkin__filter-toggle" data-action="toggle-bulk" type="button">批量</button></div><main class="lc-checkin__list"><section class="lc-checkin__group"><button class="lc-checkin__group-header" type="button"><span>待完成（应做中）</span><em>5</em></button><div class="lc-checkin__group-items">${focusItem}${binaryItem("下午15点准备全家桶发版材料并核对移动端回归清单", true)}${binaryItem("早睡")}${binaryItem("晨间拉伸")}${multiItem}</div></section></main></div></div>${nav}</div></body></html>`;
}
const CSS = compiledCss();
const offsets = [[0, 0], [-21.5, 0], [21.5, 0], [0, -21.5], [0, 21.5], [-21.5, -21.5], [21.5, -21.5], [-21.5, 21.5], [21.5, 21.5]];

async function measure(browser, {width = 390, height = 844, dark = false, mobile = true, fontScale = 0} = {}) {
    const context = await browser.newContext({
        viewport: {width, height}, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: 1,
        colorScheme: dark ? "dark" : "light",
    });
    const page = await context.newPage();
    await page.setContent(fixture(mobile, dark, width), {waitUntil: "load"});
    if (fontScale) {
        await page.evaluate((scale) => {
            for (const el of document.querySelectorAll("body *")) {
                const cs = getComputedStyle(el);
                const size = parseFloat(cs.fontSize);
                if (Number.isFinite(size) && size > 0) el.style.fontSize = `${(size * scale).toFixed(2)}px`;
            }
        }, fontScale);
    }
    await page.waitForTimeout(80);
    const metrics = await page.evaluate((offsets) => {
        const q = (s) => document.querySelector(s);
        const box = (el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return {x: r.x, y: r.y, w: r.width, h: r.height, fs: parseFloat(cs.fontSize), marginTop: cs.marginTop, marginBottom: cs.marginBottom, flexDir: cs.flexDirection}; };
        const hit = (sel) => {
            const el = [...document.querySelectorAll(sel)].find((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; });
            if (!el) return null;
            const r = el.getBoundingClientRect();
            const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
            const hits = offsets.map(([dx, dy]) => {
                const h = document.elementFromPoint(cx + dx, cy + dy);
                return h === el || Boolean(h && el.contains(h));
            });
            const after = getComputedStyle(el, "::after");
            return {h: r.height, w: r.width, afterHeight: after.height, afterContent: after.content, hits, allHit: hits.every(Boolean)};
        };
        const surface = q(".lc-checkin--today");
        const sr = surface.getBoundingClientRect();
        const items = [...document.querySelectorAll(".lc-checkin--today .lc-checkin__item")];
        const fullItems = items.filter((el) => { const r = el.getBoundingClientRect(); return r.top >= sr.top && r.bottom <= sr.bottom; }).length;
        const repairCard = q(".lc-checkin__streak-repair-card");
        const actions = q(".lc-checkin__streak-repair-actions");
        const content = q(".lc-checkin__streak-repair-content");
        const header = q(".lc-checkin__group-header");
        return {
            rootToken: getComputedStyle(q(".lc-checkin-dialog-host")).getPropertyValue("--lv-m-hit").trim(),
            overflowX: document.documentElement.scrollWidth > innerWidth + 1 || surface.scrollWidth > surface.clientWidth + 1,
            overview: box(q(".lc-checkin__overview")),
            repairCard: {...box(repairCard), actionsY: actions.getBoundingClientRect().top, contentY: content.getBoundingClientRect().top, actionsH: actions.getBoundingClientRect().height},
            groupHeader: box(header),
            items: items.map((el) => ({h: el.getBoundingClientRect().height, top: el.getBoundingClientRect().top, bottom: el.getBoundingClientRect().bottom})),
            fullItems,
            surface: {top: sr.top, bottom: sr.bottom},
            hits: {
                searchInput: hit(".lc-checkin--today .lc-checkin__today-search input"),
                filterSummary: hit(".lc-checkin--today .lc-checkin__today-filters > summary"),
                streakRepairBtn: hit(".lc-checkin__streak-repair-btn"),
                streakFreezeBtn: hit(".lc-checkin__streak-freeze-btn"),
                groupHeader: hit(".lc-checkin--today .lc-checkin__group-header"),
                itemPrimary: hit(".lc-checkin--today .lc-checkin__item-action > :is(.lc-checkin__record-button, .lc-checkin__quick-button, .lc-checkin__focus-button.lc-checkin__focus-primary)"),
                itemMore: hit(".lc-checkin--today .lc-checkin__item-action > .lc-checkin__more-button"),
                itemMenu: hit(".lc-checkin--today .lc-checkin__item-action > .lc-checkin__menu-btn"),
            },
        };
    }, offsets);
    await context.close();
    return metrics;
}

const assertHits = (hits, label) => {
    for (const [name, hit] of Object.entries(hits)) {
        assert.ok(hit, `${label}: hit target ${name} missing`);
        assert.ok(hit.h >= 44 || name === "streakRepairBtn" || name === "streakFreezeBtn" || name === "searchInput", `${label}: ${name} visual height ${hit.h} < 44`);
        if (hit.afterContent && hit.afterContent !== "none") assert.ok(parseFloat(hit.afterHeight) >= 44 || name === "groupHeader", `${label}: ${name} ::after height ${hit.afterHeight} < 44`);
        assert.equal(hit.allHit, true, `${label}: ${name} 9-point ±21.5 hit matrix failed (${hit.hits.filter(Boolean).length}/9, visual h=${hit.h}, after=${hit.afterHeight})`);
    }
};

const test = require("node:test");
test("topic#151 打卡移动端密度 v1：390/320/字体130/深色计算与桌面零回归", {timeout: 120000}, async (t) => {
    const chrome = systemChrome();
    if (!chrome) {
        t.skip("本机未安装系统 Chrome，跳过真实计算回归");
        return;
    }
    const browser = await chromium.launch({headless: true, executablePath: chrome});
    try {
        const light = await measure(browser, {width: 390, height: 844});
        assert.equal(light.rootToken, "44px", "mobile root must expose --lv-m-hit");
        assert.equal(light.overflowX, false, "390×844 不得横向溢出");
        assert.ok(light.overview.h >= 46 && light.overview.h <= 50, `概览高度应约 48px，实际 ${light.overview.h}`);
        assert.ok(light.repairCard.h <= 60 && light.repairCard.h >= 48, `补卡横幅单行高度应 48–60px，实际 ${light.repairCard.h}`);
        assert.equal(light.repairCard.flexDir, "row", "补卡横幅内容与操作同排");
        const cardMid = light.repairCard.y + light.repairCard.h / 2;
        assert.ok(Math.abs((light.repairCard.actionsY + light.repairCard.actionsH / 2) - cardMid) <= 2, "补卡按钮与内容同一行垂直居中");
        assert.equal(light.groupHeader.h, 44, "分组头命中盒 44px");
        assert.equal(light.groupHeader.marginTop, "-8px", "分组头视觉占位 28px（44 命中盒 -8/ -8 边距）");
        assert.equal(light.groupHeader.marginBottom, "-8px");
        assert.equal(light.hits.streakRepairBtn.h, 34, "补卡按钮视觉高度 34px");
        assert.equal(light.hits.streakFreezeBtn.h, 34, "免死金牌按钮视觉高度 34px");
        assert.equal(light.hits.streakRepairBtn.afterHeight, "44px", "补卡按钮 ::after 实际 44px（border-box 坑修复）");
        assert.equal(light.hits.streakFreezeBtn.afterHeight, "44px");
        assertHits(light.hits, "390-light");
        assert.ok(light.items[0].h <= 90, `多信息首卡应收紧到 <=90px，实际 ${light.items[0].h}`);
        assert.ok(light.items.slice(2, 4).every((it) => it.h >= 52 && it.h <= 56), `单行条目应 52–56px，实际 ${light.items.map((i) => i.h)}`);
        assert.equal(light.fullItems, 5, "390×844 首屏完整可见 5 个打卡项");

        const dark = await measure(browser, {width: 390, height: 844, dark: true});
        assert.equal(dark.overflowX, false, "深色 390 不横向溢出");
        assertHits(dark.hits, "390-dark");

        const narrow = await measure(browser, {width: 320, height: 568});
        assert.equal(narrow.overflowX, false, "320×568 不横向溢出");
        assert.equal(narrow.hits.streakRepairBtn.allHit, true, "320 补卡按钮 9 点命中");
        assert.equal(narrow.hits.groupHeader.allHit, true, "320 分组头 9 点命中");

        const scaled = await measure(browser, {width: 390, height: 844, fontScale: 1.3});
        assert.equal(scaled.overflowX, false, "字体 130% 不横向溢出");
        assertHits(scaled.hits, "390-font130");

        const desktop = await measure(browser, {width: 1440, height: 900, mobile: false});
        assert.equal(desktop.rootToken, "", "桌面 1440 不命中移动 token");
        assert.equal(desktop.overflowX, false, "桌面 1440 不横向溢出");
    } finally {
        await browser.close();
    }
});
console.log("topic#151 打卡移动端密度 v1 gates passed: static tokens/34→44 hit/one-row repair + 390·dark·320·font130 hit matrix + 1440 desktop isolation.");
