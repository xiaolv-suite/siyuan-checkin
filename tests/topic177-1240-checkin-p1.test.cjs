const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.join(__dirname, "..");
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8");

test("T-1240-P1: Dock 窄态今日搜索框可用宽度不再被 64px 限制", () => {
    const css = read("src/ui/components/_base.scss");
    assert.doesNotMatch(css, /\.lc-checkin-dock-host \.lc-checkin__today-search input \{ width: 64px; \}/, "narrow dock search input must not stay 64px");
    assert.match(css, /\.lc-checkin-dock-host \.lc-checkin__today-search \{ min-width: 112px; flex: 1 1 112px; \}/, "narrow dock search box min width is 112px");
    assert.match(css, /\.lc-checkin-dock-host \.lc-checkin__today-search input \{ width: 100%; min-width: 0; \}/, "narrow dock input fills available search box width");
});

test("T-1240-P1: 热力年份导航触控 ≥44px，移动端年度热力保留完整横滚并带渐隐+提示", () => {
    const base = read("src/ui/components/_base.scss");
    const navBlock = /\.lc-checkin__heatmap-nav button\s*\{([\s\S]*?)\n\}/.exec(base);
    assert.ok(navBlock, "heatmap nav button block must exist");
    assert.match(navBlock[1], /width:\s*44px;/, "heatmap nav button width >=44px");
    assert.match(navBlock[1], /height:\s*44px;/, "heatmap nav button height >=44px");
    const detail = read("src/ui/review-detail.scss");
    assert.match(detail, /mask-image:\s*linear-gradient\(to right, transparent 0, #000 14px/, "mobile year heatmap scroll has edge fade");
    assert.match(detail, /\.lc-checkin__yearheatmap-mobile-hint\s*\{[\s\S]*?display:\s*flex;/, "mobile year heatmap exposes scroll hint");
    const review = read("src/render/review.ts");
    assert.match(review, /lc-checkin__yearheatmap-mobile-hint[\s\S]*?heat\.mobileSwipeHint/, "analysis fold year heatmap includes the mobile swipe hint");
});

test("T-1240-P1: 免死金牌弹窗移除外联内联尺寸样式并保证移动端 ≥44px/16px", () => {
    const index = read("src/index.ts");
    assert.match(index, /lc-checkin__freeze-body/, "freeze host uses class-based layout");
    assert.doesNotMatch(index, /data-freeze-start style="[^"]*font-size:13px/, "freeze date input inline style removed");
    assert.doesNotMatch(index, /data-freeze-reason[^>]*style="[^"]*font-size:13px/, "freeze reason input inline style removed");
    const css = read("src/ui/components/_base.scss");
    assert.match(css, /\.lc-checkin__freeze-row\s*\{[\s\S]*?flex-wrap:\s*wrap;/, "freeze row wraps on narrow screens");
    assert.match(css, /\[data-freeze-preset\]\s*\{\s*min-height:\s*44px !important;/, "mobile freeze preset min-height 44px");
    assert.match(css, /\.lc-checkin-modal-host--mobile input\[type="date"\],[\s\S]*?min-height:\s*44px !important;[\s\S]*?font-size:\s*16px !important;/, "mobile freeze inputs are 44px/16px");
});

test("T-1240-P1: 内嵌提醒摘要具备状态播报语义", () => {
    const src = read("src/render/reminder-delivery.ts");
    assert.match(src, /section\.setAttribute\("role", "status"\);/, "inline digest uses role=status");
    assert.match(src, /section\.setAttribute\("aria-live", "polite"\);/, "inline digest uses aria-live=polite");
    assert.match(src, /section\.setAttribute\("aria-atomic", "true"\);/, "inline digest is atomic");
});
