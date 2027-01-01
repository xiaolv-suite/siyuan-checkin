require("./helpers/shared-lunar-resolver.cjs");
const assert = require("node:assert/strict");
const { readComponentsScss } = require("./helpers/read-components-scss.cjs");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const ts = require("typescript");

const reviewSource = fs.readFileSync(path.join(__dirname, "..", "src", "render", "review.ts"), "utf8");
const i18nSource = require("./i18n-dictionary-source.cjs")();
const stylesSource = readComponentsScss();
assert.match(reviewSource, /buildLocalSummaryText/);
assert.match(reviewSource, /data-summary-source="local"/);
assert.match(reviewSource, /data-summary-source="agent"/);
assert.match(reviewSource, /Boolean\(ctx\.summaryText\) && ctx\.summaryCacheState !== "stale"/,
    "stale generated text must fall back to the current local summary");
assert.match(i18nSource, /"review\.localMeta"/);
assert.match(i18nSource, /"review\.localHeadlineHigh"/);
assert.match(i18nSource, /"review\.localHeadlineEmpty"/);
assert.match(stylesSource, /\.lc-checkin__summary-text\.is-local/);

const sourceRoot = path.join(__dirname, "..", "src");
const outputRoot = fs.mkdtempSync(path.join(os.tmpdir(), "siyuan-checkin-local-summary-"));
for (const filename of ["i18n.ts", "features/local-summary.ts"]) {
    const source = fs.readFileSync(path.join(sourceRoot, filename), "utf8");
    const output = ts.transpileModule(source, {compilerOptions: {target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS}}).outputText;
    const destination = path.join(outputRoot, filename.replace(/\.ts$/, ".js"));
    fs.mkdirSync(path.dirname(destination), {recursive: true});
    fs.writeFileSync(destination, output, "utf8");
}
const localSummary = require(path.join(outputRoot, "features", "local-summary.js"));
const summary = (overrides = {}) => ({range: "week", startDate: "2026-09-07", endDate: "2026-09-13", totalEvents: 8, completedItems: 2, scheduledItems: 3, items: [
    {itemId: "a", name: "阅读", eventCount: 5, totalsByUnit: [], scheduledDays: 3, completedDays: 3, completionRate: 100},
    {itemId: "b", name: "运动", eventCount: 2, totalsByUnit: [], scheduledDays: 3, completedDays: 1, completionRate: 33},
    {itemId: "c", name: "喝水", eventCount: 1, totalsByUnit: [], scheduledDays: 2, completedDays: 1, completionRate: 50},
], ...overrides});

const high = localSummary.buildLocalSummaryModel(summary({completedItems: 3, scheduledItems: 3}));
assert.equal(high.tone, "high");
assert.equal(high.rate, 100);
assert.equal(high.topItem.name, "阅读");
assert.equal(high.focusItem.name, "运动");
assert.match(localSummary.buildLocalSummaryText(summary({completedItems: 3, scheduledItems: 3})), /阅读/);

const steady = localSummary.buildLocalSummaryModel(summary({completedItems: 2, scheduledItems: 3}));
assert.equal(steady.tone, "steady");
assert.equal(steady.rate, 67);

const starting = localSummary.buildLocalSummaryModel(summary({completedItems: 1, scheduledItems: 3}));
assert.equal(starting.tone, "starting");
assert.equal(starting.focusItem.name, "运动");

const empty = localSummary.buildLocalSummaryModel({range: "day", startDate: "2026-09-14", endDate: "2026-09-14", totalEvents: 0, completedItems: 0, scheduledItems: 0, items: []});
assert.equal(empty.tone, "empty");
assert.equal(empty.topItem, undefined);
assert.equal(empty.focusItem, undefined);
assert.match(localSummary.buildLocalSummaryText({range: "day", startDate: "2026-09-14", endDate: "2026-09-14", totalEvents: 0, completedItems: 0, scheduledItems: 0, items: []}), /暂无打卡记录/);

const tie = localSummary.buildLocalSummaryModel(summary({items: [
    {itemId: "z", name: "乙", eventCount: 1, totalsByUnit: [], scheduledDays: 1, completedDays: 1, completionRate: 100},
    {itemId: "a", name: "甲", eventCount: 1, totalsByUnit: [], scheduledDays: 1, completedDays: 1, completionRate: 100},
]}));
assert.equal(tie.topItem.name, "甲");
assert.equal(tie.focusItem.name, "甲");
assert.equal(tie.topItem.itemId, tie.focusItem.itemId);

const rendered = localSummary.buildLocalSummaryText(summary({items: [{itemId: "x", name: "<script>", eventCount: 1, totalsByUnit: [], scheduledDays: 1, completedDays: 0, completionRate: 0}]}));
assert.match(rendered, /<script>/);

/* OPT-02：atMost 今日守住不计入「主动完成」，也不允许再出现「完成率 100% · 0 条记录」。 */
const holdingOnly = localSummary.buildLocalSummaryModel(summary({
    range: "day", totalEvents: 0, completedItems: 0, scheduledItems: 5,
    items: [{itemId: "quit", name: "戒烟", eventCount: 0, totalsByUnit: [], scheduledDays: 1, completedDays: 1, completionRate: 100, holdingDays: 1, activeCompletedDays: 0, activeCompletionRate: 0}],
}));
assert.equal(holdingOnly.holdingItems, 1, "holding-only items are counted separately");
assert.equal(holdingOnly.topItem, undefined, "a holding-only item is not the 'most stable' record holder");
assert.equal(holdingOnly.holdingItem.name, "戒烟");
const holdingText = localSummary.buildLocalSummaryText(summary({
    range: "day", totalEvents: 0, completedItems: 0, scheduledItems: 5,
    items: [{itemId: "quit", name: "戒烟", eventCount: 0, totalsByUnit: [], scheduledDays: 1, completedDays: 1, completionRate: 100, holdingDays: 1, activeCompletedDays: 0, activeCompletionRate: 0}],
}));
assert.match(holdingText, /守住/, "holding-only copy names the holding state");
assert.ok(!/完成率 100% · 0 条记录/.test(holdingText), "holding must not be reported as 100% with zero records");

for (const filename of ["date-keys.ts", "record-step.ts", "quota.ts", "rules.ts", "model.ts", "analytics.ts"]) {
    const source = fs.readFileSync(path.join(sourceRoot, filename), "utf8");
    const output = ts.transpileModule(source, {compilerOptions: {target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS}}).outputText;
    const destination = path.join(outputRoot, filename.replace(/\.ts$/, ".js"));
    fs.mkdirSync(path.dirname(destination), {recursive: true});
    fs.writeFileSync(destination, output, "utf8");
}
const model = require(path.join(outputRoot, "model.js"));
const analytics = require(path.join(outputRoot, "analytics.js"));
const quitItem = {
    id: "quit-opt02", name: "戒烟", icon: "", kind: "binary", target: 1, unit: "次", direction: "atMost",
    schedule: {type: "daily"}, createdAt: new Date(2026, 0, 1).toISOString(), updatedAt: new Date(2026, 0, 1).toISOString(),
    createdDate: "2026-01-01", revisions: [], archivePeriods: [],
};
const store = {version: 3, profile: {name: "T", avatar: "", bio: ""}, items: [quitItem], events: [], eventTombstones: []};
const todaySummary = analytics.buildSummaryContext(store, "day", new Date());
assert.equal(todaySummary.items[0].holdingDays, 1, "today's atMost non-lapse day is a holding day");
assert.equal(todaySummary.items[0].activeCompletedDays, 0, "holding days are not active completions");
assert.equal(todaySummary.completedItems, 0, "a holding-only day has zero achieved items");
assert.equal(todaySummary.holdingItems, 1, "the summary exposes the holding count");
const todayModel = localSummary.buildLocalSummaryModel(todaySummary);
assert.equal(todayModel.rate, 0, "the active completion rate of a holding-only day is 0%, not 100%");
assert.equal(todayModel.topItem, undefined);
assert.ok(!/100%/.test(localSummary.buildLocalSummaryText(todaySummary)), "today's local summary never claims 100% without records");

const yesterday = new Date(); yesterday.setDate(yesterday.getDate() - 1);
const historical = analytics.buildSummaryContext(store, "day", yesterday);
assert.equal(historical.items[0].holdingDays, 0, "a closed atMost day is settled, not holding");
assert.equal(historical.items[0].activeCompletedDays, 1, "a settled atMost day remains a completed day");

console.log("Local summary model checks passed: empty/high/steady/starting, ranking, tie-break, deterministic copy and OPT-02 holding split.");
fs.rmSync(outputRoot, {recursive: true, force: true});
