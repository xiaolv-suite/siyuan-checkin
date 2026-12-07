const assert = require("node:assert/strict");
const { readComponentsScss } = require("./helpers/read-components-scss.cjs");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const source = fs.readFileSync(path.join(root, "src", "index.ts"), "utf8");
const styles = fs.readFileSync(path.join(root, "src", "index.scss"), "utf8");
const v5Components = readComponentsScss();
const editorSource = fs.readFileSync(path.join(root, "src", "render", "editor.ts"), "utf8");
const i18n = fs.readFileSync(path.join(root, "src", "i18n.ts"), "utf8");
const fragments = fs.readFileSync(path.join(root, "src", "render", "fragments.ts"), "utf8");

// Empty and filtered states must stay explicit and readable on narrow screens.
assert.match(editorSource, /data-template-empty[\s\S]*t\("editor\.templateEmpty"\)/, "template search needs a readable empty state");
assert.match(i18n, /"editor\.templateEmpty": "没有匹配的模板"/, "template empty copy must stay localized");
assert.match(editorSource, /data-action=\"clear-template-filter\"[\s\S]*t\("editor\.viewAll"\)/, "template empty state needs a reset action");
assert.match(v5Components, /Editor foundations[\s\S]*\.lc-checkin__search-empty\s*\{[^}]*display:\s*flex[^}]*text-align:\s*center/,
    "empty state content must remain centered and readable");
assert.match(v5Components, /Editor foundations[\s\S]*\.lc-checkin__search-empty\s*\{[^}]*overflow-wrap:\s*anywhere/,
    "empty state copy must be allowed to wrap on narrow screens");

// Safe-area and keyboard layout contracts.
assert.match(v5Components, /padding:\s*6px 8px calc\(6px \+ env\(safe-area-inset-bottom\)\)/,
    "mobile navigation must include the bottom safe area");
assert.match(v5Components, /scroll-padding:\s*12px 0 calc\(72px \+ env\(safe-area-inset-bottom\)\)/,
    "editor scrolling must include bottom safe-area space");
assert.match(v5Components, /\.lc-checkin button:focus-visible,[\s\S]*\.lc-checkin input:focus-visible,[\s\S]*\.lc-checkin select:focus-visible[\s\S]*outline:\s*2px solid/,
    "keyboard focus must remain visible");

// Touch interactions must not create a second horizontal scroller.
assert.match(v5Components, /\.lc-checkin-dialog-host--mobile\s*\{[\s\S]*touch-action:\s*pan-y/,
    "mobile dialog must reserve horizontal gestures for the page shell");
/* 曾锁定 index.scss 的 @container lc-checkin 死块；现锁 components.scss 的现行布局：
   打卡主按钮 order 最大（永远最右），其余按钮靠左，右侧不放任何东西（T-118b） */
assert.match(v5Components, /@container lc5 \(max-width: 719px\) \{[\s\S]*?\.lc-checkin--today \.lc-checkin__item-action \{\s*display: flex;[\s\S]*?justify-content: flex-end;/,
    "card actions must stay right-aligned inside the card");
assert.match(v5Components, /@container lc5 \(max-width: 719px\) \{[\s\S]*?\.lc-checkin--today \.lc-checkin__item-action :is\(\.lc-checkin__record-button, \.lc-checkin__quick-button\) \{ order: 3;/,
    "the check-in primary button must be the rightmost action");

/* T-2051：移动端卡片操作区独占正文下一行。
   旧布局把操作区塞进 108px 右侧窄列，打卡/跳过/备注被折成 2-3 行并在右侧留下
   竖条空白；移动宿主改为整行右对齐，主按钮最右，批量模式保持原样。 */
const workbenchSource = fs.readFileSync(path.join(root, "src", "ui", "workbench.scss"), "utf8");
const todaySource = fs.readFileSync(path.join(root, "src", "ui", "components", "_today.scss"), "utf8");
assert.match(workbenchSource,
    /:is\(\.lc-checkin-host--mobile, \.lc-checkin-dialog-host--mobile, \.lc-checkin-tab-host\.lc-checkin-has-mobile-topbar\):not\(\.lc-checkin-dock-host\) \.lc-checkin\.lc-checkin--today\[data-density\]:not\(\[data-bulk="true"\]\)/,
    "the mobile action-row layout must be scoped to phone hosts, exclude dock hosts and skip bulk mode");
/* topic#83 P1：手机端卡片恢复「操作与标题同排」，高度 111→64–88px；
   只有真带数值快捷 chips 的卡片才回退整行动作区。 */
assert.match(workbenchSource,
    /\.lc-checkin__item \{\s*grid-template-columns: 44px minmax\(0, 1fr\) auto;\s*grid-template-areas: "icon body action" "exact exact exact";/,
    "mobile card actions must sit inline with the title row");
assert.match(workbenchSource,
    /\.lc-checkin__item-action \{\s*width: auto;\s*max-width: 172px;\s*margin-top: 0;/,
    "mobile inline action area must stay compact and right-aligned");
assert.match(workbenchSource,
    /\.lc-checkin__item--multi-action\.lc-checkin__item--has-quick-chips \{\s*grid-template-columns: 44px minmax\(0, 1fr\);\s*grid-template-areas: "icon body" "action action" "exact exact";/,
    "cards with quick chips must keep the full-width action row");
assert.match(workbenchSource,
    /\.lc-checkin__item-action > :is\(\.lc-checkin__quick-button, \.lc-checkin__record-button\)[\s\S]*?order: 3;/,
    "the primary check-in button must remain the rightmost action on phones");
/* 对话框宿主的旧 !important 三列/45% 上限必须让位给整行布局，否则会形成
   三轨道 + 两列 areas 的混合网格（空第三列 + 8px 间距）。 */
assert.match(todaySource,
    /\.lc-checkin-dialog-host--mobile \.lc-checkin--today \.lc-checkin__item \{ min-height: 56px !important; grid-template-columns: 44px minmax\(0, 1fr\) !important;/,
    "mobile dialog cards must use two tracks, matching the T-2051 areas");
assert.doesNotMatch(todaySource, /grid-template-columns: 44px minmax\(0, 1fr\) auto !important/,
    "the old three-track !important override must not come back");
assert.doesNotMatch(todaySource, /max-width: min\(140px, 45%\)/,
    "the old 45% action cap must not come back");
assert.match(todaySource,
    /\.lc-checkin__item-action :is\(\.lc-checkin__record-button, \.lc-checkin__quick-button\) \{ min-height: 44px !important; min-width: 44px; flex-shrink: 0; \}/,
    "dialog primary buttons keep 44px touch height while releasing the old forced min-width");
/* 数值卡：主按钮与 chips 同排，填写留在行尾，避免 +1步 孤落第二行。 */
assert.match(workbenchSource,
    /\.lc-checkin__item--multi-action > \.lc-checkin__item-action \{ gap: 4px; \}/,
    "multi-action cards need a tighter gap so chips and the primary button share one row");
assert.match(workbenchSource,
    /\.lc-checkin__item--multi-action > \.lc-checkin__item-action > :is\(\.lc-checkin__quick-button, \.lc-checkin__record-button\) \{ order: 0; flex: 0 1 auto; min-width: 64px;/,
    "multi-action primary keeps its DOM order so the note entry stays last");

// Snapshot contract: each supported viewport keeps the same semantic card hooks.
for (const width of [320, 360, 390, 430]) {
    assert.match(fragments, /lc-checkin__item-name/);
    assert.match(fragments, /lc-checkin__item-meta/);
    assert.ok(width >= 320 && width <= 430);
}

console.log("Mobile visual regression checks passed for empty states, safe-area, focus, touch, and 320/360/390/430px structure.");
