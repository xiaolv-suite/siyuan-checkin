/* T-W3-01 · reminders.ts timeZone 语义：显式 IANA 时区跨午夜/DST 边界的“今日”投影。
   同一绝对时刻在 UTC / Asia/Shanghai / America/New_York 必须得到不同的本地日历日，
   并让事项逾期、检查项今日、完成状态、跳过与 snooze 当日语义一致。 */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const ts = require("typescript");
require("./helpers/shared-lunar-resolver.cjs");

const root = path.join(__dirname, "..");
process.chdir(root);
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "siyuan-reminder-timezone-"));
const compilerOptions = {target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS};
for (const filename of ["date-keys.ts", "occasions.ts", "model.ts", "record-step.ts", "quota.ts", "rules.ts", "types.ts", "lunar.ts", "i18n.ts", "reminders.ts"]) {
    fs.writeFileSync(path.join(dir, filename.replace(/\.ts$/, ".js")), ts.transpileModule(fs.readFileSync(path.join("src", filename), "utf8"), {compilerOptions}).outputText);
}
const reminders = require(path.join(dir, "reminders.js"));

/* 2026-12-31T16:30Z：UTC/纽约仍是 12-31，上海已跨入 2027-01-01。 */
const instant = new Date("2026-12-31T16:30:00.000Z");
const occasionStore = {version: 1, occasions: [
    {id: "nye", name: "跨年夜", kind: "scheduled", date: "2026-12-31", recurrence: "once", completedDates: [], enabled: true, note: "", remindBeforeDays: 7},
    {id: "newday", name: "元旦", kind: "scheduled", date: "2027-01-01", recurrence: "once", completedDates: [], enabled: true, note: "", remindBeforeDays: 7},
]};
const item = {id: "daily", name: "喝水", icon: "✓", kind: "binary", target: 1, unit: "次", schedule: {type: "daily"}, createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z", createdDate: "2026-01-01", revisions: [], archivePeriods: []};
const emptyCheckinStore = {version: 3, items: [item], events: [], eventTombstones: []};

const entriesOf = (entries) => new Map(entries.map((entry) => [entry.id, entry]));

/* 1. UTC：两种跨年事项同日边界保持原语义，检查项落在 2026-12-31。 */
{
    const center = entriesOf(reminders.projectReminderCenter(emptyCheckinStore, occasionStore, instant, [], {timeZone: "UTC"}));
    assert.equal(center.get("occasion:nye:2026-12-31")?.status, "today");
    assert.equal(center.get("occasion:nye:2026-12-31")?.daysUntil, 0);
    assert.equal(center.get("occasion:newday:2027-01-01")?.status, "upcoming");
    assert.equal(center.get("occasion:newday:2027-01-01")?.daysUntil, 1);
    assert.equal(center.get("checkin:daily:2026-12-31")?.status, "today");
    assert.equal(center.get("checkin:daily:2026-12-31")?.dueDate, "2026-12-31");
}

/* 2. Asia/Shanghai：同一时刻已是 2027-01-01，跨年夜变逾期、元旦变今日。 */
{
    const center = entriesOf(reminders.projectReminderCenter(emptyCheckinStore, occasionStore, instant, [], {timeZone: "Asia/Shanghai"}));
    const nye = center.get("occasion:nye:2026-12-31");
    assert.equal(nye?.status, "overdue");
    assert.equal(nye?.daysUntil, -1);
    assert.equal(center.get("occasion:newday:2027-01-01")?.status, "today");
    assert.equal(center.get("occasion:newday:2027-01-01")?.daysUntil, 0);
    assert.equal(center.get("checkin:daily:2027-01-01")?.status, "today");
    assert.equal(center.get("checkin:daily:2027-01-01")?.dueDate, "2027-01-01");
    assert.equal(center.has("checkin:daily:2026-12-31"), false, "stale local-date reminder id must not leak into the new day");
}

/* 3. America/New_York：同一时刻仍是 2026-12-31（EST），行为与 UTC 日期一致。 */
{
    const center = entriesOf(reminders.projectReminderCenter(emptyCheckinStore, occasionStore, instant, [], {timeZone: "America/New_York"}));
    assert.equal(center.get("occasion:nye:2026-12-31")?.status, "today");
    assert.equal(center.get("checkin:daily:2026-12-31")?.dueDate, "2026-12-31");
}

/* 4. 独立投影函数同样支持 timeZone（字符串或选项对象）。 */
{
    const utcVisible = reminders.projectOccasionReminders(occasionStore, instant, {timeZone: "UTC"});
    assert.deepEqual(utcVisible.map((entry) => entry.id), ["occasion:nye:2026-12-31", "occasion:newday:2027-01-01"]);
    const shVisible = reminders.projectOccasionReminders(occasionStore, instant, "Asia/Shanghai");
    assert.deepEqual(shVisible.map((entry) => entry.id), ["occasion:newday:2027-01-01"]);
    assert.equal(shVisible[0].status, "today");
    const utcOverdue = reminders.projectOverdueOccasionReminders(occasionStore, instant, "UTC");
    assert.deepEqual(utcOverdue, []);
    const shOverdue = reminders.projectOverdueOccasionReminders(occasionStore, instant, "Asia/Shanghai");
    assert.deepEqual(shOverdue.map((entry) => entry.id), ["occasion:nye:2026-12-31"]);
    assert.equal(shOverdue[0].daysUntil, -1);
}

/* 5. 完成/跳过判定跟随目标时区的本地日期；前一日记录不会误判新日为已完成。 */
{
    const done = {
        ...emptyCheckinStore,
        events: [{id: "e1", itemId: "daily", occurredAt: "2026-12-31T03:00:00.000Z", localDate: "2026-12-31", value: 1, unit: "次", source: "manual"}],
    };
    const utc = entriesOf(reminders.projectCheckinReminders(done, instant, "UTC"));
    assert.equal(utc.get("checkin:daily:2026-12-31")?.status, "completed");
    const sh = entriesOf(reminders.projectCheckinReminders(done, instant, "Asia/Shanghai"));
    assert.equal(sh.get("checkin:daily:2027-01-01")?.status, "today", "completed on 12-31 is not complete on the Shanghai 01-01 day");
    const shNewDayDone = {
        ...emptyCheckinStore,
        events: [{id: "e2", itemId: "daily", occurredAt: "2027-01-01T03:00:00.000Z", localDate: "2027-01-01", value: 1, unit: "次", source: "manual"}],
    };
    assert.equal(entriesOf(reminders.projectCheckinReminders(shNewDayDone, instant, "Asia/Shanghai")).get("checkin:daily:2027-01-01")?.status, "completed");
}

/* 6. snooze 的“当日语义”使用目标时区 today，而不是动作 at 的 UTC 日期。 */
{
    const actionAtShanghaiNewDay = {id: "occasion:newday:2027-01-01", action: "snooze", at: "2027-01-01T01:00:00.000Z"};
    const sh = entriesOf(reminders.projectReminderCenter(emptyCheckinStore, occasionStore, instant, [actionAtShanghaiNewDay], {timeZone: "Asia/Shanghai"}));
    assert.equal(sh.get("occasion:newday:2027-01-01")?.status, "snoozed", "snooze recorded on the Shanghai day applies there");
    const utc = entriesOf(reminders.projectReminderCenter(emptyCheckinStore, occasionStore, instant, [actionAtShanghaiNewDay], {timeZone: "UTC"}));
    assert.equal(utc.get("occasion:newday:2027-01-01")?.status, "upcoming", "snooze dated 01-01 does not apply on the UTC 12-31 day");
}

/* 7. 非法时区 fail-closed 回落到宿主本地日期，不抛异常。 */
{
    const localCenter = entriesOf(reminders.projectReminderCenter(emptyCheckinStore, occasionStore, instant, [], {}));
    const invalidCenter = entriesOf(reminders.projectReminderCenter(emptyCheckinStore, occasionStore, instant, [], {timeZone: "Not/AZone"}));
    assert.deepEqual([...invalidCenter.keys()].sort(), [...localCenter.keys()].sort());
}

/* 8. 历史逾期投影的“今日”也按时区切分。 */
{
    const history = reminders.projectOverdueOccurrenceHistory(occasionStore, instant, "Asia/Shanghai");
    assert.ok(history.some((entry) => entry.occasionId === "nye" && entry.occurrenceDate === "2026-12-31"), "Shanghai 01-01 treats 12-31 as past");
    assert.equal(reminders.projectOverdueOccurrenceHistory(occasionStore, instant, "UTC").length, 0, "UTC 12-31 has no past occurrence yet");
}

/* 9. T-W4-06：applyReminderActions 跨午夜/DST snooze 按目标时区本地日比对，不用 action.at.slice(0, 10) UTC 日期。 */
{
    const shSnoozeEntry = [{id: "occasion:nye:2026-12-31", source: "occasion", sourceId: "nye", title: "跨年夜", dueDate: "2026-12-31", daysUntil: -1, status: "overdue", note: ""}];
    /* 2026-12-29T16:30:00Z = Asia/Shanghai 2026-12-30 00:30+08:00（UTC 仍为 2026-12-29）。 */
    const shMidnightSnooze = [{id: "occasion:nye:2026-12-31", action: "snooze", at: "2026-12-29T16:30:00.000Z"}];
    assert.equal(reminders.applyReminderActions(shSnoozeEntry, shMidnightSnooze, "2026-12-30", "", "Asia/Shanghai")[0].status, "snoozed", "Shanghai 00:30 snooze must apply to 2026-12-30");
    assert.equal(reminders.applyReminderActions(shSnoozeEntry, shMidnightSnooze, "2026-12-29", "", "Asia/Shanghai")[0].status, "overdue", "Shanghai 00:30 snooze must not leak onto 2026-12-29");
    assert.equal(reminders.applyReminderActions(shSnoozeEntry, shMidnightSnooze, "2026-12-30", "", "UTC")[0].status, "overdue", "UTC 2026-12-29 snooze must not apply on UTC 2026-12-30");

    /* 2026-03-08T04:30:00Z = America/New_York 2026-03-07 23:30 EST（UTC 已是夏令时跳变日 2026-03-08）。 */
    const nyEntry = [{id: "checkin:daily:2026-03-07", source: "checkin", sourceId: "daily", title: "喝水", dueDate: "2026-03-07", daysUntil: 0, status: "today", note: ""}];
    const nyBeforeDstSnooze = [{id: "checkin:daily:2026-03-07", action: "snooze", at: "2026-03-08T04:30:00.000Z"}];
    assert.equal(reminders.applyReminderActions(nyEntry, nyBeforeDstSnooze, "2026-03-07", "", "America/New_York")[0].status, "snoozed", "NY 23:30 EST snooze must apply to 2026-03-07");
    assert.equal(reminders.applyReminderActions(nyEntry, nyBeforeDstSnooze, "2026-03-08", "", "America/New_York")[0].status, "today", "NY 23:30 EST snooze must not bleed into spring-forward day 2026-03-08");

    /* 端到端 projectReminderCenter：2026-12-31T16:05Z = Shanghai 2027-01-01 00:05+08:00（UTC 2026-12-31 16:05Z）。 */
    const shCrossMidnightAction = {id: "occasion:newday:2027-01-01", action: "snooze", at: "2026-12-31T16:05:00.000Z"};
    const shEndToEnd = entriesOf(reminders.projectReminderCenter(emptyCheckinStore, occasionStore, instant, [shCrossMidnightAction], {timeZone: "Asia/Shanghai", advanceOnce: true}));
    assert.equal(shEndToEnd.get("occasion:newday:2027-01-01")?.status, "snoozed", "projectReminderCenter must honor Shanghai local snooze date across UTC midnight");
    /* 次日 UTC 01:00（Shanghai 2027-01-01 09:00）：Shanghai 仍为 snoozed，UTC 已跨日过期回到 today。 */
    const nextUtcMorning = new Date("2027-01-01T01:00:00.000Z");
    const shStillToday = entriesOf(reminders.projectReminderCenter(emptyCheckinStore, occasionStore, nextUtcMorning, [shCrossMidnightAction], {timeZone: "Asia/Shanghai"}));
    assert.equal(shStillToday.get("occasion:newday:2027-01-01")?.status, "snoozed", "at 2027-01-01T01:00Z Shanghai is still on 2027-01-01 so snooze persists");
    const utcExpired = entriesOf(reminders.projectReminderCenter(emptyCheckinStore, occasionStore, nextUtcMorning, [shCrossMidnightAction], {timeZone: "UTC"}));
    assert.equal(utcExpired.get("occasion:newday:2027-01-01")?.status, "today", "at 2027-01-01T01:00Z UTC crossed midnight so the 2026-12-31 snooze expired");
    const utcAdvanceOnce = entriesOf(reminders.projectReminderCenter(emptyCheckinStore, occasionStore, instant, [shCrossMidnightAction], {timeZone: "UTC", advanceOnce: true}));
    assert.equal(utcAdvanceOnce.has("occasion:newday:2027-01-01"), false, "advanceOnce hides mid-window upcoming entry in UTC while Shanghai sees daysUntil === 0");

    /* 非法时区与不可解析时间 fail-closed，不抛异常。 */
    assert.equal(reminders.applyReminderActions(shSnoozeEntry, [{id: "occasion:nye:2026-12-31", action: "snooze", at: "not-a-date"}], "2026-12-30", "", "Asia/Shanghai")[0].status, "overdue");
    assert.doesNotThrow(() => reminders.applyReminderActions(shSnoozeEntry, shMidnightSnooze, "2026-12-30", "", "Not/AZone"));
}

/* 10. T-W4-06：渲染与宿主透传守门（保持缺省行为向后兼容）。 */
{
    const fragmentsSrc = fs.readFileSync(path.join(root, "src", "render", "fragments.ts"), "utf8");
    const reviewSrc = fs.readFileSync(path.join(root, "src", "render", "review.ts"), "utf8");
    const deliverySrc = fs.readFileSync(path.join(root, "src", "render", "reminder-delivery.ts"), "utf8");
    const indexSrc = fs.readFileSync(path.join(root, "src", "index.ts"), "utf8");
    assert.match(fragmentsSrc, /safeReminderDateKey\(date, trimmed \|\| undefined\)/, "fragments priority banner coverage must use resolved timeZone date key");
    assert.match(fragmentsSrc, /selectTodayPriorityEntries\(ctx\.store, ctx\.occasionStore, now, ctx\.reminderUserActions \|\| \[\], ctx\.timeZone\)/);
    assert.match(reviewSrc, /projectReminderCenter\(ctx\.store, ctx\.occasionStore, asOf, ctx\.reminderUserActions, \{advanceOnce: ctx\.reminderAdvanceOnce === true, timeZone: ctx\.timeZone\}\)/);
    assert.match(reviewSrc, /projectOverdueOccurrenceHistory\(ctx\.occasionStore, asOf, ctx\.timeZone\)/);
    assert.match(deliverySrc, /projectReminderCenter\(host\.store, host\.occasionStore, now, host\.reminderUserActions, \{advanceOnce: host\.occasionRemindOnce, timeZone: host\.timeZone\}\)/);
    assert.match(indexSrc, /private get timeZone\(\): string \| undefined/);
    assert.match(indexSrc, /projectReminderCenter\(this\.store, this\.occasionStore, new Date\(\), this\.reminderUserActions, \{advanceOnce: this\.occasionRemindOnce, timeZone: this\.timeZone\}\)/);
}

console.log("reminder timezone semantics passed: UTC / Asia/Shanghai / America/New_York cross-midnight projections + DST snooze and delivery pass-through");
