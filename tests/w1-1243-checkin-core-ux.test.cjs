/* 2026.12.43 Wave 1 · 打卡核心体验回归：
   1) 撤销窗口 6s + 悬停/聚焦暂停；
   2) 补签支持昨天/前天/日期选择器；
   3) 更多→设置移除 3 秒轮询，改渲染后一次定位；
   4) 自定义页签接入思源 3.9.1 #22202 前进/后退导航历史。 */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const read = (...segments) => fs.readFileSync(path.join(root, ...segments), "utf8");
const indexSource = require("./helpers/plugin-source.cjs")();
const moreSource = read("src", "render", "more.ts");
const bindTodaySource = read("src", "render", "bind-today.ts");
const noticeSource = read("src", "render", "notice.ts");
const navigationSource = read("src", "navigation.ts");
const undoWindowSource = read("src", "features", "undo-window.ts");
const i18nSource = require("./i18n-dictionary-source.cjs")();

/* 1. 撤销窗口 6s + 悬停暂停 */
assert.match(undoWindowSource, /RECENT_RECORD_UNDO_MS\s*=\s*6000;/, "undo window must be 6000ms");
assert.match(indexSource, /scheduleRecentRecordDismiss\(RECENT_RECORD_UNDO_MS\)/, "receipt must schedule via shared undo window");
assert.match(indexSource, /private pauseRecentRecordDismiss\(\): void \{[\s\S]*?recentRecordPausedRemainingMs/, "hover/focus pause must keep remaining time");
assert.match(indexSource, /private resumeRecentRecordDismiss\(\): void \{[\s\S]*?scheduleRecentRecordDismiss\(remaining/, "resume must continue from remaining time");
assert.match(indexSource, /next\.addEventListener\("pointerenter", \(\) => this\.pauseRecentRecordDismiss\(\)\)/, "toast pointerenter pauses dismissal");
assert.match(indexSource, /next\.addEventListener\("pointerleave", \(\) => this\.resumeRecentRecordDismiss\(\)\)/, "toast pointerleave resumes dismissal");
assert.match(indexSource, /next\.addEventListener\("focusin", \(\) => this\.pauseRecentRecordDismiss\(\)\)/, "toast keyboard focus pauses dismissal");
assert.match(indexSource, /next\.addEventListener\("focusout"[\s\S]*?resumeRecentRecordDismiss\(\)/, "toast focusout resumes dismissal");
assert.doesNotMatch(indexSource, /\}, 2600\)/, "legacy 2600ms timer must be gone");

/* 2. 补签：昨天 / 前天 / 日期选择器 */
assert.match(bindTodaySource, /addDays\(todayKey, -2\)/, "backfill computes day-before-yesterday");
assert.match(bindTodaySource, /inputType: "date"/, "backfill uses native date picker");
assert.match(bindTodaySource, /presets:\s*\[[\s\S]*?today\.backfillYesterday[\s\S]*?today\.backfillDayBefore/, "backfill exposes yesterday/day-before quick presets");
assert.match(noticeSource, /data-prompt-preset="\$\{escapeHtml\(preset\.value\)\}"/, "prompt dialog renders preset buttons");
assert.match(noticeSource, /target\?\.closest\?\.\("\[data-prompt-preset\]"\)[\s\S]*?input\.value = preset/, "preset click fills the input without submitting");
for (const key of ["today.backfillPrompt", "today.backfillYesterday", "today.backfillDayBefore"]) {
    assert.equal((i18nSource.match(new RegExp(`"${key}":`, "g")) || []).length, 2, `${key} must exist in zh/en`);
}

/* 3. 更多 → 设置：无 3 秒轮询 */
assert.doesNotMatch(moreSource, /tries < 60|setTimeout\(\(\) => revealGroup|setTimeout\(revealGroup/, "more page must not poll settings for 3 seconds");
assert.match(moreSource, /host\.openSettingsGroup\(group, root\)/, "more page delegates settings group reveal to host");
assert.match(indexSource, /public openSettingsGroup\(group\?: string, root\?: HTMLElement\): void \{[\s\S]*?pendingSettingsGroup\.set\(target, group\)/, "host stores pending settings group");
assert.match(indexSource, /const pendingGroup = this\.pendingSettingsGroup\.get\(root\);[\s\S]*?data-settings-nav="\$\{pendingGroup\}"[\s\S]*?heading\.focus\(\{preventScroll: true\}\)/, "settings binding reveals pending group once rendered");

/* 4. SiYuan 3.9.1 #22202 自定义页签前进/后退 */
assert.match(indexSource, /onHistoryRestore: async function[\s\S]*?plugin\.restoringTabHistory = true;[\s\S]*?plugin\.setPageForRoot\(page as CheckinPageId, element\);[\s\S]*?plugin\.render\(element\);/, "custom tab restores page state on native history navigation");
assert.match(indexSource, /plugin\.tabHistoryId = this\.tab\?\.id;/, "addTab init records custom tab id");
assert.match(indexSource, /const push = \(this as any\)\.pushNavigationHistory;[\s\S]*?push\.call\(this, \{tabId: this\.tabHistoryId, state\}\)/, "internal navigation pushes native history with tabId");
assert.match(navigationSource, /host\.recordTabHistory\(page as CheckinPageId, root\)/, "page navigation notifies tab history recorder");
assert.match(navigationSource, /recordTabHistory\?\(page: CheckinPageId, root\?: HTMLElement\): void;/, "navigation host contract exposes recordTabHistory");
assert.match(indexSource, /removeCurrentTab: false/, "opening bound docs keeps the check-in tab alive");

/* 5. #22071 宿主浮动 dock 失焦收起：仓库侧不使用 pointerleave/mouseleave/blur 关闭 dock 或弹窗 */
const dockBlock = indexSource.slice(indexSource.indexOf("type: DOCK_TYPE"), indexSource.indexOf("type: DOCK_TYPE") + 2500);
assert.doesNotMatch(dockBlock, /pointerleave|mouseleave|window\.blur|addEventListener\("blur"/, "check-in dock must not collapse itself on mouse leave or window blur");
assert.doesNotMatch(indexSource, /addEventListener\("pointerleave"[\s\S]{0,200}(closeQuickDialog|disposeDock|dockElement = undefined)/, "pointerleave must not close the active check-in surface");

console.log("w1-1243 checkin core ux checks passed.");
