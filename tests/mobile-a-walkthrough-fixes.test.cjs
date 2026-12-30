const assert = require("node:assert/strict");
const { readComponentsScss } = require("./helpers/read-components-scss.cjs");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const quickDialogSource = fs.readFileSync(path.join(root, "src", "render", "quick-dialog.ts"), "utf8");
const components = readComponentsScss();
const polish = require("./helpers/read-polish-scss.cjs")();
const packageJson = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));

// CK-1：软键盘弹起后必须把聚焦控件滚入可见滚动区，并避让底部操作栏。
assert.match(quickDialogSource, /export function revealFocusedControl\(container: HTMLElement \| null \| undefined\): void/,
    "quick-dialog must expose a focused-control reveal helper for the visual viewport");
assert.match(quickDialogSource, /\.lc-checkin--editor \.lc-checkin__editor-actions/,
    "keyboard reveal must measure the editor action bar overlay");
assert.match(quickDialogSource, /scroller\.scrollTop \+= delta/,
    "reveal must scroll the nearest scrollable ancestor instead of moving the layout viewport");
assert.match(quickDialogSource, /if \(keyboardOpen && !keyboardWasOpen\) queueReveal\(\[0, 90, 260\]\)/,
    "keyboard open transition must schedule reveal with layout-settle retries");
assert.match(quickDialogSource, /container\.addEventListener\("focusin", onFocusIn, true\)/,
    "switching inputs while the keyboard is already open must reveal the new field");
assert.match(quickDialogSource, /container\.removeEventListener\("focusin", onFocusIn, true\)/,
    "focusin listener must be removed with the viewport cleanup");
assert.match(quickDialogSource, /revealFocusedControl\(container\)/,
    "reveal helper must be wired into the quick dialog viewport sync");

// CK-2：键盘弹起时宿主已收缩到 --lc-vv-h，保存栏保持绝对/贴底，不能退回随内容滚走的 static。
assert.match(components, /&\[data-keyboard-open="true"\] \.lc-checkin--editor \.lc-checkin__editor-actions\s*\{[^}]*position:\s*absolute[^}]*bottom:\s*0/,
    "keyboard-open editor action bar must stay pinned to the shrunken host bottom");
assert.match(components, /@media \(max-height:\s*500px\) and \(orientation:\s*landscape\)\s*\{\s*\.lc-checkin--editor \.lc-checkin__editor-actions\s*\{\s*position:\s*static/,
    "static fallback must be limited to landscape short viewports, not portrait soft keyboards");

// CK-3：移动壳内长标题与「💭/跳过」辅助动作换行到第二行，不能溢出压住标题。
const mobileA = polish.slice(polish.indexOf("Mobile-A 走查修复"));
assert.ok(mobileA.length > 0, "polish.scss must own the mobile-A walkthrough fix layer");
assert.match(mobileA, /\.lc-checkin__item-action\s*\{[^}]*flex-wrap:\s*wrap !important/,
    "mobile item action rail must wrap instead of overflowing left");
assert.match(mobileA, /\.lc-checkin__item-action > :is\(\.lc-checkin__reflection-action, \.lc-checkin__skip-action\)\s*\{[^}]*order:\s*4 !important;[^}]*display:\s*none !important/s,
    "reflection/skip should occupy the wrapped second row only when revealed");
assert.doesNotMatch(mobileA, /\.lc-checkin__item:hover \.lc-checkin__item-action > :is\(\.lc-checkin__reflection-action, \.lc-checkin__skip-action\)/,
    "mobile hover must not reveal hidden reflection/skip actions");
assert.match(mobileA, /\.lc-checkin__item\.is-skip \.lc-checkin__item-action > \.lc-checkin__skip-action\s*\{\s*display:\s*inline-flex !important;\s*\}/,
    "skipped card must always show 恢复 without relying on hover/focus");
assert.match(mobileA, /\.lc-checkin__item-action > :is\(\.lc-checkin__quick-button, \.lc-checkin__record-button\)\s*\{\s*order:\s*10;/,
    "primary record/quick action must keep the highest order at the right edge");
assert.match(mobileA, /\.lc-checkin__item-action > \.lc-checkin__focus-button\.lc-checkin__focus-primary\s*\{\s*order:\s*10;\s*\}/,
    "focus primary action must keep the highest order at the right edge");
assert.match(mobileA, /\.lc-checkin__item-name\s*\{\s*min-width:\s*0;\s*min-height:\s*44px !important;/,
    "mobile item title button must expose a 44px touch height");

// CK-4：移动端字号下限 12px（含设置徽章/状态 chip/快捷备注/精力/回顾/重要日子）。
assert.match(mobileA, /\.lc-checkin__topbar-meta,\s*\.lc-checkin__mobile-nav \.lc-checkin__mobile-nav-badge\s*\{\s*font-size:\s*12px !important;/,
    "topbar meta and nav badge must be at least 12px");
assert.match(mobileA, /\.lc-checkin__resilience-badge,\s*\.lc-checkin__streak-badge[\s\S]*font-size:\s*12px !important/,
    "today/note labels and badges must be at least 12px");
assert.match(mobileA, /\.lc-checkin__quick-note-chip,\s*\n\s*\.lc-checkin__energy-title, \.lc-checkin__energy-option span/,
    "quick note chips and energy labels must be covered by the 12px floor");
assert.match(mobileA, /\.lc-checkin__quick-note-chip span, \.lc-checkin__quick-note-chip small,\s*\n\s*\.lc-checkin__energy-option small/,
    "quick note chip copy and energy option numbers must be at least 12px");
assert.match(mobileA, /\.lc-checkin__ecosystem-chip strong,\s*\.lc-checkin__ecosystem-chip small/,
    "settings ecosystem chips (previously 9.58px) must be at least 12px");
assert.match(mobileA, /\.lc-checkin__source-badge,\s*\.lc-checkin__settings-label small/,
    "settings about source badges must be at least 12px");
assert.match(mobileA, /\.lc-checkin__source-panel small,\s*\.lc-checkin__source-panel-head small/,
    "settings about source panel help text must be at least 12px");

// CK-5：关键操作触控 ≥44px（撤销、补卡、免死金牌、分类/事项动作、保存/取消、开关等）。
assert.match(mobileA, /\.lc-checkin__recent-record\s*\{[\s\S]*button\s*\{[\s\S]*min-height:\s*44px !important;[\s\S]*min-width:\s*44px/s,
    "undo/record receipt buttons must be at least 44px");
assert.match(mobileA, /\.lc-checkin__streak-freeze-btn,\s*\.lc-checkin__streak-repair-btn,\s*\.lc-checkin__occasion-chip/,
    "streak repair and occasion chip buttons must be covered by the 44px target rule");
assert.match(mobileA, /\.lc-checkin--occasions\s*\{[\s\S]*\.lc-checkin__occasion-row-actions :is\(\.lc-checkin__small-button, button\)\s*\{[^}]*width:\s*44px !important;[^}]*height:\s*44px !important;/s,
    "occasion row actions must keep 44px targets on mobile");
assert.match(mobileA, /\.lc-checkin--editor \.lc-checkin__editor-actions button\s*\{\s*min-height:\s*44px !important;/,
    "editor save/cancel actions must be at least 44px high");
assert.match(mobileA, /\.lc-checkin__settings-row > input\[type="checkbox"\]:not\(\.lc-checkin__switch\)\s*\{[^}]*width:\s*44px;[^}]*height:\s*44px;/s,
    "settings row checkboxes must expand to a 44px touch target");
assert.match(mobileA, /body\.lc-checkin-has-mobile-dialog \.b3-dialog__container\.lc-checkin-dialog \.lc-checkin\.lc-checkin-dialog-host/,
    "secondary mobile subdialogs (makeup/reflection) must also receive 44px actions");

// Mobile-only scoping: the layer is wrapped in the mobile shell selector list.
assert.match(mobileA, /\$lc-mobile-a:\s*":is\(\.lc-checkin-host--mobile, \.lc-checkin-dialog-host--mobile, \.lc-checkin-tab-host\.lc-checkin-has-mobile-topbar\)";/,
    "walkthrough fixes must be scoped to the mobile hosts");
assert.match(mobileA, /#\{\$lc-mobile-a\}\s*\{/,
    "walkthrough fix rules must be emitted under the mobile shell selector");
assert.match(mobileA, /body\.lc-checkin-has-mobile-dialog .*lc-checkin\.lc-checkin-dialog-host/,
    "secondary mobile subdialogs must be explicitly scoped to mobile dialog body");
assert.match(packageJson.scripts["test:mobile"], /mobile-a-walkthrough-fixes\.test\.cjs/,
    "mobile-A contract test must be part of test:mobile");

console.log("Mobile-A walkthrough fix contracts passed (CK-1 keyboard reveal, CK-2 pinned save bar, CK-3 wrap actions, CK-4 12px floor, CK-5 44px targets).");
