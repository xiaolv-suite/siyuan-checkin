/* topic#132 mobile home UI fixes for 小驴打卡 (triage ui-mobile-home-triage-a.md):
   1. Topbar progress meta stays on one line: 3-column grid auto/minmax(0,1fr)/auto + nowrap meta.
   2. Streak repair card keeps the mobile column layout (no same-specificity row !important override).
   3. Bottom nav keeps a 16px safe-area floor; FABs sit at 70px so the taller nav does not cover them.
   Pure CSS/SCSS contracts, no JS bundle changes. */
const assert = require("node:assert/strict");
const { readComponentsScss } = require("./helpers/read-components-scss.cjs");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const polish = fs.readFileSync(path.join(root, "src", "ui", "polish.scss"), "utf8");
const components = readComponentsScss();
const baseScss = fs.readFileSync(path.join(root, "src", "ui", "components", "_base.scss"), "utf8");
const todayScss = fs.readFileSync(path.join(root, "src", "ui", "components", "_today.scss"), "utf8");

/* 1. Topbar meta: mobile-A block must keep title left-aligned and meta single-line. */
const mobileAStart = polish.indexOf("Mobile-A 走查修复");
const mobileABlockStart = polish.indexOf("#{$lc-mobile-a} {", mobileAStart);
assert.ok(mobileAStart > 0 && mobileABlockStart > mobileAStart, "mobile-A walkthrough layer must exist in polish.scss");
const mobileAWindow = polish.slice(mobileABlockStart, mobileABlockStart + 6000);
assert.match(mobileAWindow,
    /\.lc-checkin__mobile-topbar\s*\{\s*grid-template-columns:\s*auto minmax\(0,\s*1fr\) auto;\s*gap:\s*6px;\s*\}/,
    "mobile topbar must use an auto/minmax/auto three-column grid so trailing progress meta fits");
assert.match(mobileAWindow,
    /\.lc-checkin__mobile-topbar\s+\.lc-checkin__topbar-title\s*\{\s*justify-self:\s*start;\s*text-align:\s*left;\s*\}/,
    "mobile topbar title must left-align next to the leading control");
assert.match(mobileAWindow,
    /\.lc-checkin__mobile-topbar\s+\.lc-checkin__topbar-meta\s*\{\s*display:\s*none;\s*\}/,
    "today mobile topbar duplicate progress meta must be hidden");
assert.doesNotMatch(mobileAWindow,
    /\.lc-checkin__mobile-topbar\s+\.lc-checkin__topbar-meta\s*\{\s*white-space:\s*nowrap;\s*flex-shrink:\s*0;\s*\}/,
    "dead topbar meta nowrap rule must be removed");
// The original 12px rule formatting is locked by mobile-a-walkthrough-fixes.test.cjs; make sure it is still present.
assert.match(mobileAWindow,
    /\.lc-checkin__mobile-topbar \.lc-checkin__topbar-meta,\s*\n\s*\.lc-checkin__mobile-nav \.lc-checkin__mobile-nav-badge\s*\{\s*font-size:\s*12px !important;\s*\}/,
    "the 12px floor rule must remain intact after adding the nowrap/topbar fixes");
// Base mobile topbar rule must still exist and no longer be the final word on columns for mobile hosts.
assert.match(baseScss,
    /\.lc-checkin-dialog-host--mobile > \.lc-checkin__mobile-topbar,\s*\n\.lc-checkin-tab-host > \.lc-checkin__mobile-topbar\s*\{[\s\S]*?grid-template-columns:\s*minmax\(0,\s*1fr\) auto minmax\(0,\s*1fr\);/,
    "base mobile topbar rule remains for non-mobile-a hosts");

/* 2. Streak repair card: no mobile row !important override that squeezes the title into vertical glyphs. */
assert.doesNotMatch(polish,
    /\.lc-checkin__streak-repair-card\s*\{[^}]*flex-direction:\s*row\s*!important/s,
    "mobile polish layer must not force the streak repair card back to a row");
assert.doesNotMatch(polish,
    /\.lc-checkin__streak-repair-text\s+span\s*\{\s*display:\s*none;\s*\}/,
    "mobile polish layer must not hide the streak repair hint copy");
assert.doesNotMatch(polish,
    /\.lc-checkin__streak-repair-actions\s*\{[^}]*width:\s*auto\s*!important/s,
    "mobile polish layer must not shrink the streak repair action row back to auto width");
// The dedicated mobile column rule in the .lc-mobile & block must still own the card layout.
assert.match(polish,
    /\.lc-mobile\s+&[\s\S]{0,6000}\.lc-checkin__streak-repair-card\s*\{\s*flex-direction:\s*column !important;\s*align-items:\s*stretch !important;/s,
    "the mobile streak repair column layout must remain in polish.scss");
// Desktop and 44px button rules in the compact overview block must remain.
assert.match(polish,
    /\.lc-checkin__streak-repair-btn,\s*\n\s*\.lc-checkin__streak-freeze-btn\s*\{\s*min-height:\s*44px !important;\s*\}/,
    "streak repair buttons must keep their 44px mobile touch target");

/* 3. Bottom nav safe-area floor (16px) and raised FABs. */
assert.match(baseScss,
    /:is\(\.lc-checkin-host--mobile, \.lc-checkin-dialog-host--mobile, \.lc-checkin-tab-host\.lc-checkin-has-mobile-topbar\) \.lc-checkin__mobile-nav,\s*\n\.lc-mobile \.lc-checkin__mobile-nav\s*\{\s*min-height:\s*calc\(44px \+ max\(16px, env\(safe-area-inset-bottom, 0px\)\)\);\s*height:\s*auto;\s*max-height:\s*none;\s*padding:\s*4px 5px max\(16px, env\(safe-area-inset-bottom, 0px\)\) !important;\s*\}/,
    "the final base layer must give the mobile bottom nav a 16px safe-area floor without the 56px cap");
const navRuleIndex = baseScss.lastIndexOf("padding: 4px 5px max(16px, env(safe-area-inset-bottom, 0px)) !important");
const legacyCapIndex = baseScss.indexOf("max-height: 56px;");
const legacyImportantPaddingIndex = baseScss.indexOf("padding-bottom: calc(2px + env(safe-area-inset-bottom)) !important;");
const legacyMobileBlockIndex = baseScss.indexOf(".lc-mobile .lc-checkin__mobile-nav {");
assert.ok(navRuleIndex > legacyCapIndex && navRuleIndex > legacyImportantPaddingIndex && navRuleIndex > legacyMobileBlockIndex,
    "the 16px safe-area rule must be emitted last so it wins the legacy !important/nav cascade");
assert.ok(baseScss.indexOf("env(safe-area-inset-bottom)") >= 0, "existing env(safe-area-inset-bottom) safe-area contracts must stay present");

assert.match(polish,
    /\.lc-checkin__occasion-fab\s*\{\s*right:\s*12px;\s*bottom:\s*calc\(70px \+ env\(safe-area-inset-bottom,\s*0px\)\);\s*width:\s*44px;\s*height:\s*44px;\s*\}/,
    "occasion FAB must sit at 70px above the raised bottom nav");
const todayAdd70 = (todayScss.match(/bottom:\s*calc\(70px \+ env\(safe-area-inset-bottom\)\);/g) || []).length;
assert.ok(todayAdd70 >= 2, `today add FAB variants must be raised to 70px (found ${todayAdd70})`);
assert.doesNotMatch(todayScss, /bottom:\s*calc\(58px \+ env\(safe-area-inset-bottom\)\)/, "legacy 58px today FAB offset must be gone");
assert.doesNotMatch(todayScss, /bottom:\s*calc\(60px \+ env\(safe-area-inset-bottom\)\)/, "legacy 60px landscape today FAB offset must be gone");
assert.match(todayScss,
    /\.lc-checkin--today \[data-action="add"\]\s*\{\s*position:\s*fixed;\s*right:\s*16px;\s*bottom:\s*calc\(74px \+ env\(safe-area-inset-bottom\)\);[\s\S]*?width:\s*48px;\s*height:\s*48px;/,
    "container-tier today FAB keeps its 74px offset and 48px size");

/* 44px touch targets must not be reduced by the nav safe-area change. */
assert.match(baseScss, /\.lc-mobile \.lc-checkin__mobile-nav button\s*\{\s*min-height:\s*var\(--lv-m-control\);\s*height:\s*var\(--lv-m-control\);\s*padding:\s*2px;\s*\}/,
    "mobile nav buttons keep their 44px control height");
assert.match(components, /env\(safe-area-inset-bottom\)/, "component bundle still carries safe-area-inset-bottom handling");

console.log("mobile home layout contracts passed: topbar nowrap grid, streak-repair column restored, 16px nav safe-area floor and 70px FAB clearance.");
