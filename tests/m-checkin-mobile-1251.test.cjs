/* M-Checkin (v2026.12.51) contracts: mobile single-line receipt, tagged card layout,
   dated + same-day collapsible repair banner, compact swipe tip and mobile autofocus guards. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const read = (...parts) => fs.readFileSync(path.join(root, ...parts), "utf8");
const polish = require("./helpers/read-polish-scss.cjs")();
const todayScss = read("src", "ui", "components", "_today.scss");
const fragments = read("src", "render", "fragments.ts");
const bindToday = read("src", "render", "bind-today.ts");
const index = read("src", "index.ts");
const notice = read("src", "render", "notice.ts");
const micro = read("src", "render", "micro-reflection-dialog.ts");
const bindEditor = read("src", "render", "bind-editor.ts");
const i18n = require("./i18n-dictionary-source.cjs")();
const lvUi = read("src", "render", "ui", "lv-ui.ts");
const packageJson = JSON.parse(read("package.json"));

/* 1. Toast: compact single-line mobile rule; desktop markup/actions remain intact. */
const mobileAStart = polish.indexOf("Mobile-A 走查修复");
const mobileA = polish.slice(mobileAStart, polish.indexOf("M-Checkin（v2026.12.51）移动端真机修复", mobileAStart));
assert.ok(mobileA.length > 0, "mobile-A layer must remain in polish.scss");
assert.match(mobileA, /\.lc-checkin__recent-record\s*\{[\s\S]*?flex-wrap:\s*nowrap;[\s\S]*?width:\s*calc\(100% - 20px\);[\s\S]*?max-width:\s*420px;[\s\S]*?padding:\s*6px 10px;/, "mobile toast must be compact single-line with bounded width/padding");
assert.match(mobileA, /> \.lc-checkin__recent-record-actions\s*\{\s*overflow:\s*visible;/, "receipt actions wrapper must not clip the 44px hit area");
assert.match(mobileA, /\.lc-checkin__recent-record-actions > :not\(\[data-action="undo-record"\]\)\s*\{\s*display:\s*none !important;/, "narrow bottom toast must keep only the undo action");
assert.match(mobileA, /button\s*\{\s*position:\s*relative;\s*min-width:\s*44px;\s*height:\s*34px;[\s\S]*?button::after\s*\{[\s\S]*?width:\s*44px;\s*height:\s*44px;/, "undo must stay 34px visual with 44px hit area and min width");
assert.doesNotMatch(mobileA, /\.lc-checkin__mobile-topbar \.lc-checkin__topbar-meta\s*\{\s*white-space:\s*nowrap;\s*flex-shrink:\s*0;\s*\}/, "dead topbar meta nowrap rule must stay removed");
assert.match(fragments, /data-action="undo-record"/, "toast keeps undo action");
assert.match(fragments, /data-action="toggle-record-details"/, "toast keeps details action for desktop");
assert.match(fragments, /lc-checkin__reflection-btn" data-action="open-micro-reflection"/, "toast keeps micro-reflection action for desktop");
assert.match(todayScss, /\.lc-checkin__recent-record \{[\s\S]*?bottom: 18px;[\s\S]*?width: min\(360px, calc\(100% - 24px\)\);/, "desktop receipt geometry remains available");

/* 2. Item tags/badges: tagged cards get an action row below so title/labels stay horizontal. */
assert.match(fragments, /const hasToplineBadges = Boolean\(resilienceBadge \|\| skipToday \|\| \(atMost && !lapseExists\)\s*\|\| priority === "high" \|\| completionSource === "tomato"\);/, "renderItemView must flag only cards with visible Today topline badges");
assert.doesNotMatch(fragments, /const hasToplineBadges = Boolean\([^;]*timeSlot !== "any"/s, "hidden time-slot tags must not trigger tagged card layout");
assert.match(fragments, /hasToplineBadges \? "lc-checkin__item--tagged" : ""/, "tagged cards must carry the layout hook class");
assert.match(polish, /\.lc-checkin__item--tagged\s*\{\s*grid-template-columns:\s*44px minmax\(0, 1fr\) !important;\s*grid-template-areas:\s*"icon body" "action action" "exact exact" !important;/, "tagged card actions must occupy their own row on mobile");
assert.match(polish, /\.lc-checkin__item-tag, \.lc-checkin__resilience-badge\s*\{\s*flex:\s*0 0 auto !important;\s*white-space:\s*nowrap !important;/, "item tags and resilience badge must not wrap or shrink");
assert.match(polish, /\.lc-checkin__item-tag\s*\{\s*max-width:\s*none !important;\s*\}/, "item tags must not be truncated by the old 72px cap");
assert.doesNotMatch(polish, /\.lc-checkin__item-tag\s*\{\s*max-width:\s*72px !important;/, "old 72px item tag cap must stay removed");
assert.match(polish, /\.lc-checkin__streak-repair-toggle\s*\{[^}]*min-width:\s*44px;/, "repair collapse toggle must have a >=44px width");
assert.match(todayScss, /\.lc-checkin__swipe-tip\s*\{[\s\S]*?gap:\s*6px;[\s\S]*?span\s*\{[^}]*overflow:\s*hidden;[^}]*text-overflow:\s*ellipsis;[^}]*white-space:\s*nowrap;/, "swipe tip must be compact single-line with ellipsis");

/* 3. Top-space: duplicate mobile topbar progress hidden; overview remains single source. */
assert.match(mobileA, /\.lc-checkin__mobile-topbar \.lc-checkin__topbar-meta\s*\{\s*display:\s*none;/, "today mobile topbar duplicate progress meta must be hidden");
assert.match(fragments, /lc-checkin__overview-progress[\s\S]*?lc-checkin__overview-ring[\s\S]*?completionRate/, "overview progress remains the single source");

/* 4. Repair banner: explicit yesterday MM-DD, same-day collapse keyed by date, eligibility untouched. */
assert.match(i18n, /"today\.streakRepairPrompt":\s*"昨日 \{date\} 漏打卡/, "zh repair prompt must include yesterday date placeholder");
assert.match(i18n, /"today\.streakRepairPrompt":\s*"Missed \{date\} check-in/, "en repair prompt must include yesterday date placeholder");
for (const key of ["today.streakRepairCollapse", "today.streakRepairExpand", "today.streakRepairCollapsedLabel"]) {
    assert.equal((i18n.match(new RegExp(`"${key}":`, "g")) || []).length, 2, `${key} must exist in both dictionaries`);
}
assert.match(fragments, /const repairDate = rep\.yesterdayKey\.slice\(5\)/, "repair date must render as MM-DD");
assert.match(fragments, /data-streak-repair-card data-repair-item-id=.*data-repair-date="\$\{escapeHtml\(rep\.yesterdayKey\)\}"/, "repair card must carry its yesterday date key");
assert.match(fragments, /t\("today\.streakRepairPrompt", \{date: repairDate\}\)/, "repair prompt must pass the rendered date");
assert.match(bindToday, /export const STREAK_REPAIR_COLLAPSED_KEY = "xlc-streak-repair-collapsed";/, "collapse storage key must be stable");
assert.match(bindToday, /return repairDate && repairItemId \? `\$\{repairDate\}:\$\{repairItemId\}` : "";/, "collapse token must combine yesterday date and item id");
assert.match(bindToday, /collapsedToken && collapsedToken !== repairToken[\s\S]*?localStorage\.removeItem\(STREAK_REPAIR_COLLAPSED_KEY\)/, "collapse state from another day or item must be cleared");
assert.match(bindToday, /setStreakRepairCardCollapsed\(card, Boolean\(repairToken && collapsedToken === repairToken\)\)/, "collapse must apply only to the same yesterday date and item");
assert.match(bindToday, /localStorage\.setItem\(STREAK_REPAIR_COLLAPSED_KEY, repairToken\)/, "collapse must persist only the displayed yesterday date and item");
assert.doesNotMatch(bindToday, /scanStreakRepairOpportunities|streakRepair.*=/, "presentation collapse must not rewrite repair eligibility");
assert.match(read("src", "features", "streak-repair.ts"), /export function scanStreakRepairOpportunities\(/, "D-1 repair scan must remain intact");

/* 5. Mobile dialog autofocus guards: opening dialogs must not focus input/textarea on touch/narrow hosts. */
assert.match(micro, /if \(!isMobile\) setTimeout\(\(\) => textarea\?\.focus\(\), 80\);/, "micro-reflection must not autofocus textarea on mobile");
assert.match(notice, /initialFocus:\s*isMobile \? "\[data-prompt-cancel\]" : "\[data-prompt-input\]"/, "prompt dialog must focus cancel instead of input on mobile");
assert.match(index, /initialFocus:\s*avoidRepairInputFocus \? "\[data-repair-cancel\]" : "\[data-repair-note\]"/, "repair dialog must focus cancel instead of note input on mobile");
assert.match(index, /initialFocus:\s*avoidFreezeInputFocus \? \(this\.isMobileFrontend \? "\[data-freeze-close\]" : "\[data-freeze-preset='today'\]"\) : "\[data-freeze-start\]"/, "freeze dialog must focus close on mobile and a preset fallback on narrow desktop");
assert.match(bindEditor, /const suppressInitialInputFocus = Boolean\(host\.isMobileFrontend\)/, "editor pending-draft autofocus must be guarded on mobile");
assert.match(lvUi, /window\.matchMedia[\s\S]*?\(pointer: coarse\)[\s\S]*?\(max-width: 680px\)/, "lv-ui prompt dialog must guard autofocus on coarse pointer / narrow 680 viewport");
assert.match(lvUi, /const target:\s*HTMLElement\s*=\s*[A-Za-z_$][\w$]*\s*\?\s*[A-Za-z_$][\w$]*\s*:\s*[A-Za-z_$][\w$]*\s*;\s*target\.focus\(\{\s*preventScroll:\s*true\s*\}\)/, "lv-ui prompt dialog must focus container on mobile with preventScroll");
    for (const [name, source] of [["index", index], ["bindEditor", bindEditor], ["notice", notice], ["micro", micro]]) {
    assert.match(source, /window\.innerWidth <= 680/, `${name} must use the unified 680 autofocus threshold`);
    assert.doesNotMatch(source, /window\.innerWidth <= 660/, `${name} must not keep the old 660 threshold`);
}

/* 6. New contract runs with existing mobile suite. */
assert.match(packageJson.scripts["test:mobile"], /mobile-a-walkthrough-fixes\.test\.cjs/, "existing mobile suite must remain wired");
console.log("M-Checkin mobile contract checks passed.");
