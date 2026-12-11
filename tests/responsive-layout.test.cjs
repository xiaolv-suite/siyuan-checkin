const assert = require("node:assert/strict");
const { readComponentsScss } = require("./helpers/read-components-scss.cjs");
const fs = require("node:fs");
const path = require("node:path");
const {assertEffectiveStyle} = require("./helpers/css-cascade.cjs");

const tokens = fs.readFileSync(path.join(__dirname, "..", "src", "ui", "tokens.scss"), "utf8");
const components = readComponentsScss();
const source = fs.readFileSync(path.join(__dirname, "..", "src", "index.ts"), "utf8");
const reviewSource = fs.readFileSync(path.join(__dirname, "..", "src", "render", "review.ts"), "utf8");
const occasionsSource = fs.readFileSync(path.join(__dirname, "..", "src", "render", "occasions.ts"), "utf8");
assert.match(source, /size: \{width: 420, height: 0\}/, "dock opens at the recommended readable width");
assert.match(components, /@container lc-dock \(max-width: 480px\)[\s\S]*?\.lc-checkin-dock-host \.lc-checkin--today \.lc-checkin__item-action \{ grid-column: 2;/, "narrow dock actions move below item content");
assert.match(components, /@container lc-dock \(max-width: 340px\)[\s\S]*?grid-column: 1 \/ -1;/, "extremely narrow dock actions use the full card width");

/* Style system wiring: the retired legacy floor is absent; tokens load before
   components and the v4 patch layers remain gone. */
assert.ok(!source.includes('import "./index.scss";'), "retired legacy stylesheet must stay out of production");
assert.ok(source.includes('import "./ui/tokens.scss";'), "token layer must remain imported");
assert.ok(source.indexOf('import "./ui/components.scss";') > source.indexOf('import "./ui/tokens.scss";'),
    "component layer must load after tokens");
for (const name of ["today", "history", "summary", "settings", "occasions", "insights", "archived", "modern"]) {
    assert.ok(!source.includes(`import "./${name}-v4.scss";`), `the ${name}-v4 patch layer must be retired`);
}

/* Container-driven layout: the surface declares one inline-size container and
   every layout decision keys off it, never the viewport. */
assert.match(tokens, /container:\s*lc5\s*\/\s*inline-size;/,
    "each check-in surface must expose a single inline-size container named lc5");
assert.ok(!/ @container lc-checkin /.test(components), "component queries must target the lc5 container");
assertEffectiveStyle(".lc-checkin__rail", {display: "none"},
    "shortcut form must hide the desktop rail");
assertEffectiveStyle(".lc-checkin__layout", {padding: /0 24px 40px|0/},
    "desktop layout is a single full-width column (navigation lives in the top bar, T-032)", "lc5 (min-width: 720px)");
assert.match(components, /@container\s+lc5\s*\(min-width:\s*900px\)[\s\S]*\.lc-checkin--today \.lc-checkin__group-items\s*\{[^}]*grid-template-columns:\s*repeat\(auto-fill,\s*minmax\(390px,\s*1fr\)\)/,
    "desktop today shelf auto-fills with cards wide enough for name plus actions");
assert.match(components, /@container\s+lc5\s*\(min-width:\s*720px\)[\s\S]*?\.lc-checkin--today \.lc-checkin__group-items\s*> \.lc-checkin__item:last-child:nth-child\(odd\):not\(:only-child\)\s*\{\s*grid-column:\s*1 \/ -1;/,
    "desktop today shelves give an odd final card the full row");

/* Header discipline: compact, never sticky. */
assert.match(components, /\.lc-checkin__header,[\r\n]+\.lc-checkin__editor-header \{[^}]*position:\s*static;/,
    "page headers must not go sticky over scrolling content");
assert.match(components, /\.lc-checkin__header-date/,
    "today header must show the date inline with the title");

/* Rows are the primary checklist unit. */
assertEffectiveStyle(".lc-checkin--today .lc-checkin__item", {"grid-template-areas": /"icon body action"|icon/},
    "today items must render as one-action rows");
assertEffectiveStyle(".lc-checkin--today .lc-checkin__item::before", {display: "none"},
    "rows must not carry the legacy accent stripe");
assert.match(components, /\.lc-checkin--today \.lc-checkin__section-toggle/,
    "completed items must collapse behind one toggle row");

/* Navigation: four unified destinations, shared by top nav, rail, and bottom bar across desktop & mobile. */
const navEntries = /\["today", t\("nav\.today"\), "home"\][\s\S]*?\["review", t\("nav\.review"\), "summary"\][\s\S]*?\["occasions", t\("nav\.occasions"\), "calendar"\][\s\S]*?\["record", t\("nav\.record"\), "add"\]/.test(source);
assert.ok(navEntries, "navigation must expose today/review/occasions/record in that order");
assert.match(source, /private renderTopNav\(root: HTMLElement, page: CheckinPageId, moreActive = false\): string/, "desktop surfaces need host-aware labelled top navigation (T-1621 per-root highlight)");
assert.match(components, /\.lc-checkin__mobile-nav--compact \{[^}]*grid-template-columns:\s*repeat\(4,\s*minmax\(0,\s*1fr\)\)/,
    "phone bottom navigation keeps four equal cells for the primary destinations");
assert.match(components, /\.lc-checkin-dock-host > \.lc-checkin__mobile-nav \{[^}]*grid-template-columns:\s*repeat\(5,\s*minmax\(0,\s*1fr\)\)/,
    "narrow desktop keeps a fifth cell for more");
assert.match(components, /\.lc-checkin__mobile-nav-add \{/,
    "the add action lives inside the bottom bar instead of floating over the list");
assert.ok(!source.includes("lc-checkin__mobile-fab"),
    "the legacy floating add button markup is gone (the add action lives in the bottom bar)");
assert.match(components, /\.lc-checkin__mobile-nav button\.is-selected span \{[^}]*background:\s*var\(--lc-checkin-accent-fill\);/,
    "the selected destination uses the solid accent disc");

/* Review fusion: one surface for calendar, day details, stats and projects. */
assert.match(source, /private renderReview\(root: HTMLElement, analyticsSnapshot\?: AnalyticsSnapshot\): string/, "review page must consume the shared analytics projection per surface root");
assert.ok(!source.includes("private renderHistory(): string") && !source.includes("private renderSummary(): string"),
    "history and summary pages must be retired into review");
assert.match(reviewSource, /lc-checkin__review-projects/, "review must include the project summary table");
assert.match(reviewSource, /data-review-insights-id/, "project rows must drill into the item insights view");
assertEffectiveStyle(".lc-checkin__review-layout", {"grid-template-columns": /minmax\(520px, 1\.05fr\) minmax\(360px, \.95fr\)/},
    "review calendar and day details form two columns on desktop", "lc5 (min-width: 880px)");

/* Occasion banner: a slim strip, never a box that fights the checklist. */
assert.match(components, /\.lc-checkin__occasion-banner\s*\{[^}]*min-height:\s*50px;/,
    "the date reminder banner stays a slim strip");

/* Density is gone. */
assert.ok(!source.includes("cycleDensity") && !source.includes("data-density-choice"),
    "the density cycler must be removed");
assert.ok(!/density-options/.test(components), "density options styling must be removed");

/* Dialog sizing preference. */
assert.match(source, /private quickDialogSize\(\): \{width: string; height: string\}/,
    "quick dialog sizing must follow the stored preference");
const quickDialogSource = fs.readFileSync(path.join(__dirname, "..", "src", "render", "quick-dialog.ts"), "utf8");
assert.match(quickDialogSource, /dialogSizeMode === "fullscreen"/, "fullscreen dialog mode must be supported");

/* Standalone dual themes: fixed palette, no runtime dependency on host --b3-* values. */
assert.match(tokens, /--lc-checkin-accent:\s*#6A6EE0;/, "light palette keeps the DL2 soft violet accent");
assert.match(tokens, /\[data-appearance="dark"\]\s*\{[^}]*--lc-checkin-accent:\s*#9B9EF0;/,
    "dark palette has its own accent");
const aliasOnly = tokens.replace(/--b3-[a-z-]+:\s*var\(--lc-checkin-[a-z-]+\);?/g, "");
assert.ok(!aliasOnly.includes("var(--b3-"), "tokens must not derive colors from host --b3-* variables");
assert.match(tokens, /--b3-theme-background:\s*var\(--lc-checkin-bg\);/,
    "legacy floor inherits the standalone palette via scoped aliases");
assert.ok(!components.includes("--b3-"), "component layer must not reference host variables");

/* Kept behaviours from the 4.0 line. */
const i18nSource = fs.readFileSync(path.join(__dirname, "..", "src", "i18n.ts"), "utf8");
assert.match(i18nSource, /"today\.pendingEmpty": "没有待处理的匹配项"/, "pending-only empty state must explain when nothing matches");
assert.match(i18nSource, /"today\.queryCompleted": "匹配的项目都已完成"/, "search state must distinguish completed matches");
assertEffectiveStyle(".lc-checkin__item-tag", {"max-width": /32%|42%|100%/},
    "component layer guards metadata tag width");

/* Review's jump rail is inside the scrolling surface; host chrome is a
   sibling, so a legacy 58px offset would leave the rail floating over the
   calendar/detail content.  The final component layer must reset it to the
   scrollport edge and use an opaque surface. */
assert.match(components, /Review jump rail:[\s\S]*\.lc-checkin--review \.lc-checkin__review-subnav\s*\{[\s\S]*top:\s*0\s*!important;[\s\S]*background:\s*var\(--lc-checkin-bg\);/,
    "review jump rail must dock to the scrollport edge with an opaque background");

/* Native details elements expose their descendants in static DOM snapshots.
   Keep explicit closed-state guards so menus and help panels cannot consume
   layout space before the user opens them. */
assertEffectiveStyle(".lc-checkin--review .lc-checkin__review-more:not([open]) > .lc-checkin__review-more-menu", {display: "none"},
    "the review more-tools menu must stay hidden while its details element is closed");
/* T-2040（方案 B）：低频工具收进页头「工具」浮层/底部抽屉，按钮说明独立为列表底部小折叠。 */
assert.match(occasionsSource, /lc-checkin__occ-tools-panel[\s\S]*toolsSyncRows[\s\S]*toolsViewRows[\s\S]*toolsDataRows/,
    "tools panel renders sync / views / data groups in order");
assert.match(occasionsSource, /toolsDataRows[\s\S]*"export-occasion-ics"/,
    "occasion low-frequency tools must live in the header tools panel");
assert.match(occasionsSource, /lc-checkin__occasion-help[\s\S]*data-occasion-help[\s\S]*lc-checkin__occasion-more-help/,
    "the button guide is a separate fold at the list bottom");
assertEffectiveStyle(".lc-checkin__occ-tools-panel", {display: "none"},
    "the closed tools panel must stay out of layout");
assertEffectiveStyle(".lc-checkin__occ-tools[data-open=\"true\"] .lc-checkin__occ-tools-panel", {display: "block"},
    "the tools panel shows only when opened");
assertEffectiveStyle(".lc-checkin__occ-tools-panel", {position: "fixed"},
    "narrow containers dock the tools panel as a bottom sheet", "lc5 (max-width: 640px)");
assertEffectiveStyle("details:not([open]) > :not(summary)", {display: /none/},
    "all closed details bodies must stay out of layout in embedded WebViews");
assert.match(source, /replaceOccasionIcon[\s\S]*data-occasion-edit/, "icon normalization must preserve occasion action labels");
assert.match(source, /data-occasion-toggle.*classList\.contains\("is-on"\)/, "occasion toggle icon state must come from its stable state class");

/* Compact editors use the surface as the only page scroll owner.  The icon
   catalogue is a bounded in-flow panel, so expanding templates or icons does
   not create a nested full-page scroller or clip the save controls. */
assert.match(components, /@container\s+lc-dock\s*\(max-width:\s*719px\)[\s\S]*\.lc-checkin-dock-host \.lc-checkin--editor \.lc-checkin__form-scroll\s*\{[^}]*max-height:\s*none;[^}]*overflow:\s*visible;/,
    "narrow dock editors must delegate page scrolling to their outer surface");
assert.match(components, /@container\s+lc5\s*\(max-width:\s*719px\)[\s\S]*\.lc-checkin__icon-popup\[open\] \.lc-checkin__popup-body\s*\{[^}]*position:\s*static;[^}]*max-height:\s*min\(52dvh,\s*420px\);[^}]*overflow:\s*auto;/,
    "compact icon catalogues must open in flow with their own bounded scrolling area");
assert.match(components, /@container\s+lc5\s*\(max-width:\s*340px\)[\s\S]*\.lc-checkin--today \.lc-checkin__header-actions\s*\{[^}]*flex-wrap:\s*nowrap;[^}]*overflow:\s*hidden;/,
    "the 320px Today header must keep streak and progress badges on one compact row");

/* Dock navigation geometry: reference sidebars use equal tracks and let
   labels shrink before they can push the host wider.  Keep this contract in
   the final cascade so later visual layers cannot reintroduce intrinsic-width
   overflow or an off-centre add action. */
assertEffectiveStyle(".lc-checkin-dock-host > .lc-checkin__mobile-nav", {"grid-template-columns": /repeat\(4, minmax\(0, 1fr\)\)/},
    "narrow dock navigation must keep four equal, shrinkable tracks");
assertEffectiveStyle(".lc-checkin-dock-host > .lc-checkin__mobile-nav > button", {"justify-items": "center", "min-width": "0"},
    "narrow dock buttons must centre icon/label content without intrinsic overflow");
assertEffectiveStyle(".lc-checkin-dock-host > .lc-checkin__rail > button", {flex: /1 1 0/, "min-width": "72px"},
    "wide dock rail buttons must distribute evenly while retaining a usable minimum");

/* 2026-12-05 P1-1（msg#8891）：桌面 390px 窄窗补卡卡片文字容器塌缩为 0。
   基础卡片是横向 flex 且右侧按钮不收缩，窄容器下文字列被压到 0 宽，中文
   逐字竖排并压住「免死金牌 / 立即补卡」。修复必须在 lc5 <=480 容器内改为
   纵向分组：卡片换列、文案列可增长且有可读宽度、按钮换行到文字下方。 */
const baseScss = fs.readFileSync(path.join(__dirname, "..", "src", "ui", "components", "_base.scss"), "utf8");
const narrowRuleStart = baseScss.indexOf("@container lc5 (max-width: 480px) {");
assert.ok(narrowRuleStart >= 0, "390 窄窗补卡卡片缺少 lc5 <=480 容器修正规则");
const narrowRule = baseScss.slice(narrowRuleStart, narrowRuleStart + 1400);
assert.match(narrowRule, /\.lc-checkin__streak-repair-card\s*\{[^}]*flex-direction:\s*column;[^}]*align-items:\s*stretch;/s,
    "390 窄窗补卡卡片必须改为纵向分组，按钮换到文字下方");
assert.match(narrowRule, /\.lc-checkin__streak-repair-content\s*\{[^}]*flex:\s*1 1 auto;[^}]*flex-wrap:\s*wrap;/s,
    "补卡文案容器必须在窄容器占满可用宽度并允许换行");
assert.match(narrowRule, /\.lc-checkin__streak-repair-text\s*\{[^}]*flex:\s*1 1 auto;[^}]*min-width:\s*0;/s,
    "补卡文案列必须有可读宽度，不得塌缩为 0 导致逐字竖排");
assert.match(narrowRule, /\.lc-checkin__streak-repair-actions\s*\{[^}]*flex-wrap:\s*wrap;[^}]*justify-content:\s*flex-end;/s,
    "补卡按钮组在窄容器必须换行并右对齐，不挤压文案");
assert.ok(narrowRuleStart > baseScss.indexOf(".lc-checkin__streak-repair-card { display: flex; align-items: center;"),
    "窄容器修正必须位于基础横向卡片声明之后，才能覆盖基础层");

console.log("Responsive surface layout checks passed.");
