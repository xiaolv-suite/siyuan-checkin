"use strict";
/* topic#116（msg#14610）回归：小驴打卡「重要日子」手机端紧凑化 + 关闭清理。
   1) 静态契约：mobile 紧凑层（页头动作与一句话录入同排、卡片两列、动作栏底行、无内嵌滚动、
      FAB 不压底栏/表单/键盘、倒计时徽标并入元信息行）+ 关闭时全局类清理守卫；
   2) 真实计算（有系统 Chrome 时）：编译真实 SCSS 在 390×844 移动壳下断言关键尺寸/位置。 */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const sass = require("sass");

const root = path.resolve(__dirname, "..");
const polish = fs.readFileSync(path.join(root, "src", "ui", "polish.scss"), "utf8");
const occasionsSource = fs.readFileSync(path.join(root, "src", "render", "occasions.ts"), "utf8");
const quickDialogSource = fs.readFileSync(path.join(root, "src", "render", "quick-dialog.ts"), "utf8");

/* ── 1. 静态契约 ─────────────────────────────────────────────── */
const layerStart = polish.indexOf("topic#116（msg#14610）：重要日子 · 手机端紧凑化 2.0");
assert.ok(layerStart > 0, "polish.scss must own the occasions mobile compact 2.0 final layer");
const layer = polish.slice(layerStart);
assert.ok(layerStart > polish.indexOf("Mobile-A 走查修复"), "compact 2.0 layer must load after the Mobile-A 44px layer");
assert.match(layer, /#\{\$lc-mobile-a\} \.lc-checkin\.lc-checkin--occasions\s*\{\s*>\s*\.lc-checkin__layout\s*\{[^}]*display:\s*grid;[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\)\s+auto;[^}]*padding:\s*4px 10px calc\(68px \+ env\(safe-area-inset-bottom,\s*0px\)\);/s,
    "mobile layout must merge header actions and quick-add into one row and reserve bottom clearance for the FAB");
assert.match(layer, /\.lc-checkin__editor-header\s*>\s*:not\(\.lc-checkin__occ-tools-actions\)\s*\{\s*display:\s*none;\s*\}/,
    "mobile occasions header must drop the duplicate title/back rail and keep only the compact action rail");
assert.match(layer, /\.lc-checkin__layout > \.lc-checkin__editor-header\s*\{[^}]*grid-column:\s*2;\s*grid-row:\s*1;/s,
    "header action rail must sit in the trailing grid cell of row 1");
assert.match(layer, /\.lc-checkin__occasion-quickbar\s*\{[^}]*grid-column:\s*1;\s*grid-row:\s*1;/s,
    "quick-add bar must sit in the leading grid cell of row 1");
assert.match(layer, /\.lc-checkin__occ-tools-trigger\s*>\s*span\s*\{\s*display:\s*none;\s*\}/,
    "tools trigger must collapse to a 44px icon button on mobile");
assert.match(layer, /@container lc5 \(max-width:\s*719px\)\s*\{[\s\S]*\.lc-checkin__occasion-row-body\s*\{\s*display:\s*contents;\s*\}/,
    "narrow containers must unwrap the row body so title/meta/note join the card grid");
assert.match(layer, /\.lc-checkin__occasion-manager-list\s*\{[^}]*max-height:\s*none;[^}]*overflow:\s*visible;/s,
    "mobile occasions list must use the page scroller instead of a nested 52dvh scroll box");
assert.match(layer, /\.lc-checkin__occasion-manager \.lc-checkin__occasion-manager-list \.lc-checkin__occasion-manager-row\s*\{\s*grid-template-columns:\s*30px minmax\(0,\s*1fr\) !important;\s*\}/,
    "mobile occasion rows must give the body full width (30px icon + 1fr body)");
assert.match(layer, /\.lc-checkin__occasion-manager \.lc-checkin__occasion-manager-list \.lc-checkin__occasion-row-actions\s*\{[^}]*grid-column:\s*2 !important;\s*grid-row:\s*4 !important;[^}]*justify-self:\s*end !important;/s,
    "mobile occasion actions must move to the bottom row aligned right, not squeeze the body column");
assert.match(layer, /\.lc-checkin__occasion-fab\s*\{[^}]*right:\s*12px;[^}]*bottom:\s*calc\(70px \+ env\(safe-area-inset-bottom,\s*0px\)\);[^}]*width:\s*44px;[^}]*height:\s*44px;/s,
    "FAB must sit above the 64px bottom nav with a 44px hit target");
assert.match(layer, /\.lc-checkin__occasion-manager\[data-form-open="true"\] \.lc-checkin__occasion-fab\s*\{\s*display:\s*none;\s*\}/,
    "FAB must hide while the new/edit occasion form is open so it cannot cover cancel/save");
assert.match(layer, /#\{\$lc-mobile-a\}\[data-keyboard-open="true"\] \.lc-checkin\.lc-checkin--occasions \.lc-checkin__occasion-fab\s*\{\s*display:\s*none !important;\s*\}/,
    "FAB must hide while the soft keyboard is open");

/* 倒计时徽标并入元信息行：标题行只留名称/状态/完成本次，390/360 下不再被徽标挤换行。 */
assert.match(occasionsSource, /const primaryMeta = \[\s*countdownBadge,\s*\n\s*next \?/,
    "countdown badge must lead the meta row");
const titleMarkup = occasionsSource.match(/<div class="lc-checkin__occasion-row-title">([\s\S]*?)<\/div><div class="lc-checkin__occasion-row-meta">/);
assert.ok(titleMarkup, "occasion row title/meta markup must exist");
assert.ok(!titleMarkup[1].includes("${countdownBadge}"), "title row must no longer own the countdown badge");
assert.ok(titleMarkup[1].includes("${doneMarkup}"), "title row keeps the done-this-time pill");

/* 关闭清理守卫：closeQuickDialogFor 同步调用清理时，宿主 Dialog 190ms 后才移除节点；
   判重必须排除正在销毁的 dialog 自身，否则 html/body 上的 lc-checkin-has-mobile-dialog 永不移除。 */
const cleanup = quickDialogSource.match(/export function handleQuickDialogDestroyedFor\(host: QuickDialogHost, dialog: Dialog\): void \{([\s\S]*?)\n\}/)?.[1] || "";
assert.ok(cleanup, "handleQuickDialogDestroyedFor must exist");
assert.match(cleanup, /const currentHost = dialog\?\.element \|\| null;/,
    "cleanup must capture the closing dialog element before checking surviving mobile hosts");
assert.match(cleanup, /querySelectorAll\("\.lc-checkin-dialog-host--mobile"\)\)\.some\(\(host\) => !currentHost \|\| !currentHost\.contains\(host\)\)/,
    "cleanup must ignore the closing dialog's own still-mounted host when deciding to drop global classes");

/* 顶栏退出路径：重要日子在移动顶栏保留 返回 + 更多 + 关闭，关闭按钮走共享关闭通道。 */
const indexSource = fs.readFileSync(path.join(root, "src", "index.ts"), "utf8");
assert.match(indexSource, /page === "insights" \|\| page === "archived" \|\| page === "occasions" \? "back" : ""/,
    "occasions is a nested mobile page and keeps the topbar back action");
assert.match(indexSource, /const trailingClose = contextBackAction\s*\?\s*`<button class="lc-checkin__topbar-close" type="button" data-action="close-dialog"/,
    "nested mobile pages keep an explicit close-dialog button alongside back");

/* ── 2. 真实计算（系统 Chrome；CI 无 Chrome 时自动跳过） ───────── */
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

function compileCss() {
    const files = ["tokens.scss", "components.scss", "workbench.scss", "content-responsive.scss", "maintenance-responsive.scss", "interaction-states.scss", "review-detail.scss", "review-workspace.scss", "reminder-delivery.scss", "polish.scss"];
    return files.map((file) => sass.compile(path.join(root, "src", "ui", file), {
        style: "expanded",
        loadPaths: [path.join(root, "src", "ui"), path.join(root, "src", "ui", "components")],
        quietDeps: true,
    }).css).join("\n");
}

function rowFixture({ name, note = "", context = false, id = "occ-1" }) {
    const link = (text) => `<button class="lc-checkin__text-button" type="button">${text}</button>`;
    return `<article class="lc-checkin__occasion-manager-row" data-occasion-cat="expense">
      <span class="lc-checkin__occasion-icon" aria-hidden="true">💳</span>
      <div class="lc-checkin__occasion-row-body">
        <div class="lc-checkin__occasion-row-title">
          <button type="button" class="lc-checkin__occasion-title-btn" data-occasion-edit-title="${id}"><strong>${name}</strong></button>
          <span class="lc-checkin__occasion-done"><button class="lc-checkin__text-button" type="button" data-occasion-complete="${id}" data-occasion-complete-date="2026-12-28">完成本次</button></span>
        </div>
        <div class="lc-checkin__occasion-row-meta">
          <span class="lc-checkin__occasion-countdown is-soon">近期 · 12天后</span>
          <time datetime="2026-12-28">2026-12-28</time>
          <span>定期支出</span><span>每月</span>
          ${context ? link("📎 准备笔记") + link("💬 引文") : ""}
        </div>
        ${note.length > 48 ? `<details class="lc-checkin__occasion-note-fold"><summary><span>备注</span><span>${note}</span></summary><small class="lc-checkin__occasion-row-note">${note}</small></details>` : note ? `<small class="lc-checkin__occasion-row-note">${note}</small>` : ""}
        <details class="lc-checkin__occasion-detail-fold"><summary>更多详情</summary><div class="lc-checkin__occasion-detail-body"><div class="lc-checkin__occasion-detail-meta"><span>提前 3 天提醒</span></div></div></details>
      </div>
      <div class="lc-checkin__occasion-row-actions">
        <button class="lc-checkin__small-button" type="button" data-occasion-edit="${id}" aria-label="编辑"><span class="lc-checkin__action-icon" aria-hidden="true">✎</span></button>
        <button class="lc-checkin__small-button is-on" type="button" data-occasion-toggle="${id}" aria-label="停用"><span class="lc-checkin__action-icon" aria-hidden="true">⏸</span></button>
        <button class="lc-checkin__small-button" type="button" data-occasion-delete="${id}" aria-label="删除"><span class="lc-checkin__action-icon" aria-hidden="true">🗑</span></button>
      </div>
    </article>`;
}

function fixture(css, { formOpen = false, keyboardOpen = false } = {}) {
    const tools = `<div class="lc-checkin__occ-tools" data-occ-tools data-open="false"><button class="lc-checkin__small-button lc-checkin__occ-tools-trigger" type="button" data-occ-tools-toggle aria-expanded="false"><svg class="lc-checkin__glyph" width="16" height="16"></svg><span>工具</span></button></div>`;
    return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>${css}</style>
<style>html,body{margin:0;height:100%}body{background:#111;padding:0}</style></head>
<body><div class="lc-checkin-dialog-host lc-checkin-dialog-host--mobile lc-mobile lc-checkin-host--mobile lc-checkin-has-mobile-topbar" data-appearance="dark"${keyboardOpen ? ' data-keyboard-open="true"' : ""} style="height:844px;width:390px;display:flex;flex-direction:column;overflow:hidden">
  <div class="lc-checkin__mobile-topbar" data-appearance="dark" data-page="occasions"><div class="lc-checkin__topbar-leading"><button class="lc-checkin__topbar-context" type="button" data-action="back" aria-label="返回">←</button></div><strong class="lc-checkin__topbar-title">重要日子</strong><div class="lc-checkin__topbar-trailing"><button class="lc-checkin__topbar-utility" type="button" data-topbar-more aria-label="更多">…</button><button class="lc-checkin__topbar-close" type="button" data-action="close-dialog" aria-label="关闭">×</button></div></div>
  <div class="lc-checkin lc-checkin--occasions" data-appearance="dark" style="flex:1 1 auto;min-height:0;overflow:auto">
    <div class="lc-checkin__layout">
      <header class="lc-checkin__editor-header"><button class="lc-checkin__back-button" type="button" data-action="back">‹</button><div class="lv-dialog-title-wrap"><h1 class="lc-checkin__title">重要日子</h1></div><div class="lc-checkin__header-actions lc-checkin__occ-tools-actions">${tools}<button class="lc-checkin__icon-button" type="button" data-action="new-occasion" aria-label="新建事项">+</button></div></header>
      <p class="lc-checkin__occasion-positioning">个人生日、纪念日、考试/目标倒数</p>
      <div class="lc-checkin__occasion-quickbar"><div class="lc-checkin__occasion-quickbar-row"><input type="text" data-occasion-quick-input placeholder="一句话录入（如：明天开会 / 每月还贷）" value="" /><button class="lc-checkin__primary-button" type="button" data-action="occasion-quick-submit">闪电添加</button></div><small class="lc-checkin__occasion-quick-preview" hidden>预览</small></div>
      <div class="lc-checkin__occasion-manager" data-form-open="${formOpen ? "true" : "false"}">
        <section class="lc-checkin__occasion-list-panel">
          <div class="lc-checkin__section-heading"><div><span class="lc-checkin__section-kicker">已有事项</span><strong>所有日期事项</strong></div><span class="lc-checkin__section-count">2/2</span></div>
          <div class="lc-checkin__occasion-cat-bar" role="group"><button type="button" class="lc-checkin__occasion-cat-chip is-active" data-occasion-cat-chip="all"><span>全部</span><em>2</em></button><button type="button" class="lc-checkin__occasion-cat-chip" data-occasion-cat-chip="birthday"><span>🎂 生日</span><em>0</em></button></div>
          <div class="lc-checkin__occasion-toolbar"><label class="lc-checkin__occasion-search"><input type="search" data-occasion-search placeholder="搜索事项名称" /></label><label class="lc-checkin__occasion-filter"><select data-occasion-sort aria-label="排序"><option>按下次日期</option></select></label><details class="lc-checkin__occasion-filter-fold"><summary><span>筛选</span><span class="lc-checkin__fold-chevron">⌄</span></summary></details></div>
          <div class="lc-checkin__source-category" data-agenda-section="upcoming">即将到来 · 2</div>
          <div class="lc-checkin__occasion-manager-list" data-occasion-agenda>
            <div class="lc-checkin__occasion-card-grid">
              ${rowFixture({ name: "银行房贷月供划扣日", note: "确保工行还款账户余额充盈", id: "occ-1" })}
            </div>
            <div class="lc-checkin__occasion-card-grid">
              ${rowFixture({ name: "晓敏 商业保险（保单1）", note: "这是一条较长的准备笔记备注，用来验证手机端卡片备注折叠为单行并在需要时可通过备注折叠展开阅读，不会把卡片撑成半屏高度。", context: true, id: "occ-2" })}
            </div>
          </div>
        </section>
        <details class="lc-checkin__occasion-form-drawer"${formOpen ? " open" : ""}><summary><span class="lc-checkin__section-kicker">新建事项</span><strong>按日期提醒</strong><span class="lc-checkin__fold-chevron">⌄</span></summary></details>
        <button class="lc-checkin__occasion-fab" type="button" data-action="new-occasion" aria-label="新建事项">＋</button>
      </div>
    </div>
  </div>
  <nav class="lc-checkin__mobile-nav" aria-label="导航"><button type="button" data-mobile-nav="today"><span>🏠</span><small>今日</small></button><button type="button" data-mobile-nav="review"><span>📊</span><small>回顾</small></button><button type="button" data-mobile-nav="occasions" class="is-selected"><span>📅</span><small>重要日子</small></button><button type="button" data-mobile-nav="record"><span>＋</span><small>新建打卡</small></button></nav>
</div></body></html>`;
}

(async () => {
    const chrome = systemChrome();
    if (!chrome) {
        console.log("occasions mobile compact contracts passed (static only; system Chrome unavailable, computed checks skipped).");
        return;
    }
    const { chromium } = require("playwright");
    const css = compileCss();
    const browser = await chromium.launch({ headless: true, executablePath: chrome });
    try {
        const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
        const page = await context.newPage();
        await page.setContent(fixture(css), { waitUntil: "load" });
        await page.waitForTimeout(150);
        const metrics = await page.evaluate(() => {
            const R = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), bottom: Math.round(r.bottom), right: Math.round(r.right) }; };
            const q = (sel) => document.querySelector(sel);
            const rows = [...document.querySelectorAll(".lc-checkin__occasion-manager-row")];
            const rowInfo = (row) => {
                const cs = getComputedStyle(row);
                const body = row.querySelector(".lc-checkin__occasion-row-body");
                const actions = row.querySelector(".lc-checkin__occasion-row-actions");
                const btns = [...actions.querySelectorAll("button")].map((b) => ({ r: R(b), bg: getComputedStyle(b).backgroundColor, border: getComputedStyle(b).borderTopWidth }));
                return {
                    rect: R(row), display: cs.display, cols: cs.gridTemplateColumns.split(" ").filter(Boolean).length, rawCols: cs.gridTemplateColumns,
                    bodyDisplay: getComputedStyle(body).display,
                    title: R(row.querySelector(".lc-checkin__occasion-row-title")),
                    meta: R(row.querySelector(".lc-checkin__occasion-row-meta")),
                    actions: R(actions), btns,
                    detail: R(row.querySelector(".lc-checkin__occasion-detail-fold > summary")),
                    smallText: [...row.querySelectorAll("*")].filter((el) => el.children.length === 0 && (el.textContent || "").trim() && getComputedStyle(el).display !== "none" && el.getBoundingClientRect().width > 0 && parseFloat(getComputedStyle(el).fontSize) < 12).length,
                };
            };
            const quickbar = R(q(".lc-checkin__occasion-quickbar"));
            const header = q(".lc-checkin__editor-header");
            const actionsRail = R(q(".lc-checkin__occ-tools-actions"));
            const tools = R(q("[data-occ-tools-toggle]"));
            const plus = R(q(".lc-checkin__editor-header [data-action='new-occasion']"));
            const fab = q(".lc-checkin__occasion-fab");
            const nav = R(q(".lc-checkin__mobile-nav"));
            const list = q(".lc-checkin__occasion-manager-list");
            const layout = getComputedStyle(q(".lc-checkin__layout"));
            return {
                viewport: [innerWidth, innerHeight],
                quickbar, header: R(header), headerDisplay: getComputedStyle(header).display, actionsRail, tools, plus,
                titleHidden: getComputedStyle(q(".lc-checkin__editor-header .lc-checkin__title")).display === "none" || q(".lc-checkin__editor-header .lv-dialog-title-wrap").getBoundingClientRect().width === 0,
                positioning: getComputedStyle(q(".lc-checkin__occasion-positioning")).display,
                list: { maxH: getComputedStyle(list).maxHeight, overflowY: getComputedStyle(list).overflowY },
                layoutPaddingBottom: layout.paddingBottom,
                rows: rows.map(rowInfo),
                fab: { r: R(fab), display: getComputedStyle(fab).display, bottom: getComputedStyle(fab).bottom },
                nav,
                docOverflowX: document.documentElement.scrollWidth > innerWidth,
            };
        });
        assert.ok(Math.abs(metrics.quickbar.y - metrics.actionsRail.y) <= 4, `quick-add row (y=${metrics.quickbar.y}) and header action rail (y=${metrics.actionsRail.y}) must share the same top row`);
        assert.ok(metrics.actionsRail.right <= metrics.viewport[0] && metrics.actionsRail.x > metrics.quickbar.x + metrics.quickbar.w - 1, "action rail sits to the right of quick-add without overlap");
        assert.ok(metrics.header.h <= 52, `compact header row must not grow beyond one control row (got ${metrics.header.h}px)`);
        assert.equal(metrics.headerDisplay, "flex");
        assert.equal(metrics.titleHidden, true, "mobile occasions header hides the duplicate inline title");
        assert.equal(metrics.positioning, "none", "positioning copy is hidden on mobile");
        for (const [label, box] of [["tools", metrics.tools], ["plus", metrics.plus]]) {
            assert.ok(box && box.w >= 44 && box.h >= 44, `${label} trigger must be at least 44×44 (got ${box && box.w}x${box && box.h})`);
            assert.ok(Math.abs(box.y - metrics.plus.y) <= 2, `${label} trigger must align with the new button on one horizontal row`);
        }
        assert.equal(metrics.list.maxH, "none", "mobile occasions list must not cap its height at 52dvh");
        assert.equal(metrics.list.overflowY, "visible", "mobile occasions list must not create a nested scroll container");
        assert.ok(parseFloat(metrics.layoutPaddingBottom) >= 60, "layout bottom padding clears the FAB");
        assert.equal(metrics.fab.display, "flex");
        assert.equal(metrics.fab.bottom, "70px", "FAB sits 6px above the 64px bottom nav");
        assert.ok(metrics.fab.r.bottom <= metrics.nav.y, `FAB (${metrics.fab.r.bottom}) must not overlap the bottom nav (${metrics.nav.y})`);
        assert.equal(metrics.docOverflowX, false, "390 mobile must not overflow horizontally");
        for (const [index, row] of metrics.rows.entries()) {
            assert.equal(row.display, "grid");
            assert.equal(row.cols, 2, `row ${index + 1} must be a 2-column grid (icon + full-width body), got ${row.rawCols}`);
            assert.equal(row.bodyDisplay, "contents", `row ${index + 1} body unwraps into the row grid`);
            assert.ok(row.title.w >= 250, `row ${index + 1} title must span the body width (got ${row.title.w})`);
            assert.equal(row.title.h, 44, `row ${index + 1} title must stay on one line (44px, got ${row.title.h})`);
            assert.ok(row.actions.y >= row.meta.y, `row ${index + 1} actions must sit below the meta line`);
            assert.ok(row.actions.x > row.detail.x + row.detail.w, `row ${index + 1} actions stay right of the detail fold`);
            assert.ok(row.actions.right <= metrics.viewport[0], `row ${index + 1} actions stay inside the card`);
            assert.equal(row.btns.length, 3);
            for (const b of row.btns) {
                assert.ok(b.r.w >= 44 && b.r.h >= 44, `row ${index + 1} action targets must stay ≥44px`);
                assert.equal(b.bg, "rgba(0, 0, 0, 0)", `row ${index + 1} action targets use ghost styling instead of heavy filled blocks`);
            }
            assert.ok(row.rect.h <= (index === 0 ? 180 : 260), `row ${index + 1} card height must be compact (got ${row.rect.h})`);
            assert.equal(row.smallText, 0, `row ${index + 1} must not render text below 12px`);
        }
        assert.ok(metrics.rows[0].rect.h <= 180, `plain card height must be compact at 390 (got ${metrics.rows[0].rect.h})`);

        /* 表单展开：FAB 隐藏，避免盖住「取消/保存」。 */
        await page.setContent(fixture(css, { formOpen: true }), { waitUntil: "load" });
        await page.waitForTimeout(80);
        assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector(".lc-checkin__occasion-fab")).display), "none", "FAB hides while the form is open");
        await page.setContent(fixture(css, { keyboardOpen: true }), { waitUntil: "load" });
        await page.waitForTimeout(80);
        assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector(".lc-checkin__occasion-fab")).display), "none", "FAB hides while the soft keyboard is open");
    } finally {
        await browser.close();
    }
    console.log("occasions mobile compact contracts passed (static + computed at 390×844).");
})().catch((error) => {
    console.error(error);
    process.exit(1);
});
