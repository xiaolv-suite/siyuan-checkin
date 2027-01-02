require("./helpers/shared-lunar-resolver.cjs");
/* Wave 1A 回归测试（小驴打卡：7 P1 + 7 P2 + R5 全部状态机/降级/路径/代际合并） */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const ts = require("typescript");

const root = path.join(__dirname, "..");
const srcDir = path.join(root, "src");
const outDir = fs.mkdtempSync(path.join(os.tmpdir(), "siyuan-checkin-wave1a-"));

function transpile(rel) {
    const src = fs.readFileSync(path.join(srcDir, rel), "utf8");
    const dest = path.join(outDir, rel.replace(/\.ts$/, ".js"));
    fs.mkdirSync(path.dirname(dest), {recursive: true});
    fs.writeFileSync(
        dest,
        ts.transpileModule(src, {
            compilerOptions: {target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS},
        }).outputText,
    );
    return dest;
}

(async () => {
try {
    [
        "types.ts",
        "import-sanitize.ts",
        "date-keys.ts",
        "lunar.ts",
        "i18n.ts",
        "record-step.ts",
        "quota.ts",
        "rules.ts",
        "domain/habits/types.ts",
        "domain/habits/store-index.ts",
        "domain/habits/completion.ts",
        "domain/habits/streaks.ts",
        "domain/habits/saturation.ts",
        "domain/habits/index.ts",
        "model.ts",
        "charts.ts",
        "shared.ts",
        "api-contract.ts",
        "integrations.ts",
        "features/docktomato-inbox.ts",
        "features/focus/types.ts",
        "features/focus/state-machine.ts",
        "features/focus/index.ts",
        "domain/occasions/types.ts",
        "domain/occasions/rules.ts",
        "domain/occasions/templates.ts",
        "domain/occasions/store.ts",
        "domain/occasions/index.ts",
        "occasions.ts",
        "features/occasion-ics.ts",
        "features/habit-resilience.ts",
        "features/habit-score.ts",
        "features/obsidian-habits.ts",
        "features/note-anchor.ts",
        "features/first-success.ts",
        "features/view-scope.ts",
        "features/weekly-review.ts",
        "features/summary-resident.ts",
        "features/health-inbox.ts",
        "features/adapter-constants.ts",
        "features/reminder-preferences.ts",
        "features/note-query.ts",
        "view-preferences.ts",
        "export.ts",
        "dock-tomato.ts",
        "render/core/lv-ial.ts",
        "features/occasion-siyuan-sync.ts",
        "features/occasion-mirror-coordinator.ts",
    ].forEach(transpile);

    const model = require(path.join(outDir, "model.js"));
    const streaks = require(path.join(outDir, "domain/habits/streaks.js"));
    const charts = require(path.join(outDir, "charts.js"));
    const occasionRules = require(path.join(outDir, "domain/occasions/rules.js"));
    const occasionIcs = require(path.join(outDir, "features/occasion-ics.js"));
    const habitScore = require(path.join(outDir, "features/habit-score.js"));
    const obsidianHabits = require(path.join(outDir, "features/obsidian-habits.js"));
    const viewPrefs = require(path.join(outDir, "view-preferences.js"));
    const exportMod = require(path.join(outDir, "export.js"));
    const dockTomato = require(path.join(outDir, "dock-tomato.js"));
    const syncMod = require(path.join(outDir, "features/occasion-siyuan-sync.js"));
    const coordMod = require(path.join(outDir, "features/occasion-mirror-coordinator.js"));

    // 1. [P1] atMost 定量合规记录不破戒 + 跳过 archivePeriods 归档期
    {
        const item = model.normalizeItem({
            id: "coffee-atmost",
            name: "控咖啡",
            icon: "☕",
            kind: "count",
            target: 2,
            unit: "杯",
            direction: "atMost",
            schedule: {type: "daily"},
            createdDate: "2026-10-01",
            createdAt: "2026-10-01T00:00:00.000Z",
            updatedAt: "2026-10-01T00:00:00.000Z",
            revisions: [],
            archivePeriods: [{startDate: "2026-10-03", endDate: "2026-10-05"}], // 10-03, 10-04 archived
        });
        const store = model.normalizeStore({
            version: 3,
            items: [item],
            events: [
                // 10-01: 0杯 (合规)
                // 10-02: 1杯 <= 2 (合规定量记录，不断链)
                {id: "e1", itemId: item.id, localDate: "2026-10-02", occurredAt: "2026-10-02T10:00:00.000Z", value: 1, unit: "杯", source: "manual"},
                // 10-03, 10-04 处于归档期，不应累加连击
                // 10-05: 2杯 <= 2 (合规)
                {id: "e2", itemId: item.id, localDate: "2026-10-05", occurredAt: "2026-10-05T10:00:00.000Z", value: 2, unit: "杯", source: "manual"},
                // 10-06: 0杯 (合规)
            ],
            eventTombstones: [],
        });
        const asOf = new Date(2026, 9, 6, 12);
        // 活跃天：10-01, 10-02, 10-05, 10-06 = 4 天（跳过 10-03, 10-04 归档期）
        assert.equal(streaks.computeEventStreaks(store, asOf).get(item.id), 4, "atMost compliant logs must keep streak and skip archivePeriods");
        assert.equal(streaks.computeLongestStreaks(store, asOf).get(item.id), 4, "longest streak must skip archivePeriods and keep compliant atMost days");

        // 破戒测试：10-06 喝 3 杯 (>2) -> 断链归 0
        const breachedStore = {
            ...store,
            events: [
                ...store.events,
                {id: "e3", itemId: item.id, localDate: "2026-10-06", occurredAt: "2026-10-06T12:00:00.000Z", value: 3, unit: "杯", source: "manual"},
            ],
        };
        assert.equal(streaks.computeEventStreaks(breachedStore, asOf).get(item.id), 0, "atMost breach (>target) must break streak");
    }

    // 2. [P1 + P2] 定量热力图 isAtMost 零破戒满分、二值破戒 level=1 + 年热力图 total 排除 skip & DST Math.round
    {
        const binaryAtMost = charts.buildQuantitativeHeatmap(
            [{id: "b1", itemId: "smoke", localDate: "2026-05-02", occurredAt: "2026-05-02T09:00:00.000Z", value: 1, unit: "次", source: "manual"}],
            1,
            2026,
            {
                itemId: "smoke",
                direction: "atMost",
                kind: "binary",
                createdDate: "2026-05-01",
                asOf: "2026-05-03",
            },
        );
        const day1 = binaryAtMost.days.find((d) => d.date === "2026-05-01");
        const day2 = binaryAtMost.days.find((d) => d.date === "2026-05-02");
        const day3 = binaryAtMost.days.find((d) => d.date === "2026-05-03");
        assert.equal(day1.level, 4, "zero-breach day must be level 4");
        assert.equal(day2.level, 1, "binary atMost logged day must be breach level 1");
        assert.equal(day3.level, 4, "zero-breach day3 must be level 4");
        assert.equal(binaryAtMost.completedDays, 2, "only 2 zero-breach days completed");

        const yearHm = charts.buildYearHeatmap({
            version: 3,
            items: [],
            events: [
                {id: "y1", itemId: "i1", localDate: "2026-06-01", occurredAt: "2026-06-01T08:00:00.000Z", value: 1, unit: "次", source: "manual"},
                {id: "y2", itemId: "i1", localDate: "2026-06-02", occurredAt: "2026-06-02T08:00:00.000Z", value: 0, unit: "次", source: "manual", kind: "skip"},
            ],
            eventTombstones: [],
        }, 2026);
        assert.equal(yearHm.total, 1, "year heatmap total must exclude skip events");

        const chartsSrc = fs.readFileSync(path.join(srcDir, "charts.ts"), "utf8");
        assert.match(chartsSrc, /Math\.round\(\(first\.getTime\(\) - firstDay\.getTime\(\)\) \/ 86400000\)/, "heatmap month column must use Math.round for DST safety");
    }

    // 3. [P1 + P2] 农历 describeRecurrence、起始下界、bind-occasions *Weekday/lunarLeap、ICS offset=-1
    {
        const springFestival = {
            id: "occ-sf",
            name: "春节",
            kind: "scheduled",
            date: "2026-02-17", // 农历正月初一
            recurrence: "annual",
            calendar: "lunar",
            lunarLeap: false,
            remindBeforeDays: 7,
            note: "",
            enabled: true,
            completedDates: [],
        };
        const desc = occasionRules.describeRecurrence(springFestival);
        assert.ok(desc.includes("1") && !desc.includes("2月17"), `lunar describeRecurrence must convert solar anchor via solarToLunar, got: ${desc}`);

        const futureAnnual = {
            id: "occ-future-annual",
            name: "未来周年",
            kind: "scheduled",
            date: "2027-12-20",
            recurrence: "annual",
            calendar: "solar",
            remindBeforeDays: 3,
            note: "",
            enabled: true,
            completedDates: [],
        };
        assert.equal(occasionRules.getOccurrenceDate(futureAnnual, "2026-12-01"), "2027-12-20", "annualSolarOccurrence must respect >= item.date");
        assert.equal(occasionRules.getMissedOccurrence(futureAnnual, "2026-12-01"), undefined, "getMissedOccurrence must not fabricate missed date before item.date");

        const futureQuarterly = {
            id: "occ-future-q",
            name: "未来季度",
            kind: "scheduled",
            date: "2027-03-15",
            recurrence: "quarterly",
            calendar: "solar",
            remindBeforeDays: 3,
            note: "",
            enabled: true,
            completedDates: [],
        };
        assert.equal(occasionRules.getOccurrenceDate(futureQuarterly, "2026-12-01"), "2027-03-15", "stepMonthlyOccurrence must respect >= item.date");

        // 跨年农历 ICS：2026-01-20 为农历 2025年腊月初二
        const ics = occasionIcs.buildOccasionsIcsCalendar([{
            id: "occ-laba",
            name: "腊月纪念",
            kind: "birthday",
            date: "2026-01-20",
            recurrence: "annual",
            calendar: "lunar",
            lunarLeap: false,
            remindBeforeDays: 3,
            note: "",
            enabled: true,
            completedDates: [],
        }], {baseYear: 2026, lunarUnrollYears: 2});
        assert.ok(ics.includes("DTSTART;VALUE=DATE:20260120"), "lunar ICS must unroll offset=-1 to capture Jan/Feb cross-year lunar dates");

        const bindOccSrc = fs.readFileSync(path.join(srcDir, "render", "bind-occasions.ts"), "utf8");
        assert.match(bindOccSrc, /monthlyWeekday[\s\S]*?weeklyWeekday[\s\S]*?annualWeekday/, "updateOccurrencePreview must read recurrence-specific weekday field");
        assert.match(bindOccSrc, /lunarLeap:\s*recurrenceValue === "annual"/, "updateOccurrencePreview must forward lunarLeap");
    }

    // 4. [P1 + P2] 专注计时器跨页绑定、药丸高权重豁免、暗色完成按钮对比度、bindMobileNavFor 去重
    {
        const indexSrc = fs.readFileSync(path.join(srcDir, "index.ts"), "utf8");
        assert.match(indexSrc, /layout\.insertAdjacentHTML\("beforeend", this\.renderFocusTimerPanel\(\)\);\s*this\.bindFocusTimerPanel\(root\);/, "renderInto must bind focus timer panel across all pages");

        const interSrc = fs.readFileSync(path.join(srcDir, "ui", "interaction-states.scss"), "utf8");
        assert.match(interSrc, /\.lc-checkin__focus-timer:not\(\.lc-checkin__focus-timer--pill\)/, "interaction-states must exclude pill modifier");
        assert.match(interSrc, /\[data-action="focus-finish"\][^}]*--lc-checkin-accent-contrast/, "focus-finish button must use accent-contrast token");

        const polishSrc = require("./helpers/read-polish-scss.cjs")();
        assert.match(polishSrc, /\.lc-checkin__focus-timer:not\(\.lc-checkin__focus-timer--pill\)/, "polish.scss must exclude pill modifier");

        const opsSrc = fs.readFileSync(path.join(srcDir, "plugin-ops.ts"), "utf8");
        assert.match(opsSrc, /button\.dataset\.navBound === "true"/, "bindMobileNavFor must deduplicate listeners via dataset.navBound");
    }

    // 5. [P2] dock-tomato recordId 回退与自愈、quota 强度中性桥接、YAML 转义、CSV 单位
    {
        const inboxWrites = [];
        const events = [];
        const items = [];
        let completedListener;
        const origWindow = globalThis.window;
        const origCustomEvent = globalThis.CustomEvent;
        globalThis.CustomEvent = class { constructor(t, init) { this.type = t; this.detail = init?.detail; } };
        globalThis.window = {
            addEventListener(name, fn) { if (name === "tomato:focus-session-completed") completedListener = fn; },
            removeEventListener() {},
            dispatchEvent() {},
            setTimeout: () => 1,
            clearTimeout: () => {},
        };
        try {
            const dispose = dockTomato.installDockTomatoBridge(
                {
                    getItems: () => items,
                    getEvents: () => events,
                    registerFocusAdapter: () => () => {},
                },
                () => {},
                {
                    processDockTomatoCompletion: async (entry) => {
                        inboxWrites.push(entry);
                        return {kind: "recorded"};
                    },
                },
            );
            completedListener({
                detail: {
                    apiVersion: 1,
                    recordId: "rec-only-123",
                    durationMinutes: 25,
                    completedAt: "2026-12-01T10:00:00.000Z",
                    context: {consumer: "siyuan-checkin", itemId: "missing-h", itemUnit: "分钟", tomatoMode: "minutes"},
                },
            });
            await new Promise((r) => setTimeout(r, 15));
            assert.equal(inboxWrites.length, 1);
            assert.equal(inboxWrites[0].identity, "rec-only-123", "missing-item inbox entry must reuse decision.identity (recordId fallback)");
            assert.ok(dockTomato.getDockTomatoCompletionIssues().some((i) => i.reason === "missing-item" && i.identity === "rec-only-123"));
            dockTomato.resolveDockTomatoCompletionWriteIssue("rec-only-123");
            assert.equal(dockTomato.getDockTomatoCompletionIssues().some((i) => i.reason === "missing-item" && i.identity === "rec-only-123"), false, "resolveDockTomatoCompletionWriteIssue must clean missing-item");
            dispose();
        } finally {
            globalThis.window = origWindow;
            globalThis.CustomEvent = origCustomEvent;
        }

        // quota 已达标周期未打卡日中性桥接
        const quotaItem = model.normalizeItem({
            id: "q1",
            name: "每周阅读3次",
            icon: "📚",
            kind: "binary",
            target: 1,
            unit: "次",
            schedule: {type: "quota", quota: {period: "week", amount: 3, countMode: "dates"}},
            createdDate: "2026-11-02",
            createdAt: "2026-11-02T00:00:00.000Z",
            updatedAt: "2026-11-02T00:00:00.000Z",
            revisions: [],
            archivePeriods: [],
        });
        const quotaStore = model.normalizeStore({
            version: 3,
            items: [quotaItem],
            events: [
                {id: "qe1", itemId: "q1", localDate: "2026-11-02", occurredAt: "2026-11-02T08:00:00.000Z", value: 1, unit: "次", source: "manual"},
                {id: "qe2", itemId: "q1", localDate: "2026-11-03", occurredAt: "2026-11-03T08:00:00.000Z", value: 1, unit: "次", source: "manual"},
                {id: "qe3", itemId: "q1", localDate: "2026-11-04", occurredAt: "2026-11-04T08:00:00.000Z", value: 1, unit: "次", source: "manual"},
            ],
            eventTombstones: [],
        });
        const qDays = habitScore.collectHabitScoreDays(quotaStore, quotaItem, "2026-11-02", "2026-11-09");
        assert.equal(qDays.find((d) => d.date === "2026-11-05").scheduled, false, "satisfied quota rest days must bridge neutrally (scheduled=false)");

        // Obsidian YAML 转义 & CSV 单位
        const obsOut = obsidianHabits.buildObsidianExportFiles({
            version: 3,
            items: [model.normalizeItem({
                id: "obs1", name: '读"好"书', icon: "📖", kind: "binary", target: 1, unit: "次",
                schedule: {type: "daily"}, createdDate: "2026-11-01",
                createdAt: "2026-11-01T00:00:00.000Z", updatedAt: "2026-11-01T00:00:00.000Z",
                revisions: [], archivePeriods: [],
            })],
            events: [{id: "oe1", itemId: "obs1", localDate: "2026-11-01", occurredAt: "2026-11-01T08:00:00.000Z", value: 1, unit: "次", source: "manual"}],
            eventTombstones: [],
        });
        assert.ok(obsOut.files[0].content.includes('title: "读\\"好\\"书"'), "YAML double quotes must be escaped");

        const csvParsed = exportMod.parseCheckinCsv("日期,名称,数值,单位\n2026-11-01,冥想,1,小时\n2026-11-01,拉伸,1,次\n");
        assert.equal(csvParsed.rows[0].binary, false, "value=1 with unit=小时 must NOT be forced to binary");
        assert.equal(csvParsed.rows[1].binary, true, "value=1 with unit=次 stays binary");
    }

    // 6. [R5] 非安全上下文锁降级 + 偏好代际三路合并 + 冷冻单源 + 旁路/onDataChanged/01-小驴打卡
    {
        // 非安全上下文 (window defined, navigator.locks undefined)
        const prevWin = globalThis.window;
        const prevNav = Object.getOwnPropertyDescriptor(globalThis, "navigator");
        globalThis.window = {};
        Object.defineProperty(globalThis, "navigator", {value: {}, configurable: true});
        try {
            const lockedVal = await coordMod.withOccasionMirrorLock(async () => "lan-http-ok");
            assert.equal(lockedVal, "lan-http-ok", "withOccasionMirrorLock must degrade gracefully under non-secure HTTP (!navigator.locks)");
        } finally {
            globalThis.window = prevWin;
            if (prevNav) Object.defineProperty(globalThis, "navigator", prevNav);
        }

        // 偏好代际三路合并
        const base = viewPrefs.normalizeViewPreferences({appearance: "light", palette: "lavender", streakFreezePeriods: [{startDate: "2026-11-01", endDate: "2026-11-01"}]});
        const local = viewPrefs.normalizeViewPreferences({...base, palette: "ocean", streakFreezePeriods: [{startDate: "2026-11-01", endDate: "2026-11-01"}, {startDate: "2026-11-02", endDate: "2026-11-02", itemIds: ["a"]}]});
        const remote = viewPrefs.normalizeViewPreferences({...base, appearance: "dark", streakFreezePeriods: [{startDate: "2026-11-01", endDate: "2026-11-01"}, {startDate: "2026-11-03", endDate: "2026-11-03"}]});
        const merged = viewPrefs.mergeViewPreferencesThreeWay(base, local, remote);
        assert.equal(merged.palette, "ocean", "local palette change must survive");
        assert.equal(merged.appearance, "dark", "remote appearance change must be preserved");
        assert.equal(merged.streakFreezePeriods.length, 3, "both freeze periods must union cleanly");

        // 冷冻单源：findActiveGlobalFreezePeriod 忽略单项目冷冻
        assert.equal(model.findActiveGlobalFreezePeriod([{startDate: "2026-11-02", endDate: "2026-11-02", itemIds: ["a"]}], "2026-11-02"), undefined);
        assert.ok(model.findActiveGlobalFreezePeriod([{startDate: "2026-11-02", endDate: "2026-11-02"}], "2026-11-02"));

        // 目录对齐 /01-小驴打卡 + 兼容旧路径
        const createdPaths = [];
        const mockPost = async (url, payload) => {
            if (url === "/api/query/sql") {
                if (String(payload.stmt).includes("hpath = '/01-小驴打卡'")) return {code: 0, data: [{id: "branch-1", hpath: "/01-小驴打卡"}]};
                return {code: 0, data: []};
            }
            if (url === "/api/filetree/getIDsByHPath") return {code: 0, data: []};
            if (url === "/api/filetree/createDocWithMd") { createdPaths.push(payload.path); return {code: 0, data: "20261202000001-bookabc"}; }
            if (url === "/api/attr/setBlockAttrs") return {code: 0, data: null};
            return {code: 0, data: []};
        };
        const bookRes = await syncMod.ensureOccasionBookDoc(mockPost, "nb-hub", "📅 小驴事项簿-Wave1A");
        assert.equal(bookRes.ok, true);
        assert.equal(createdPaths[0], "/01-小驴打卡/📅 小驴事项簿-Wave1A");

        const indexSrc = fs.readFileSync(path.join(srcDir, "index.ts"), "utf8");
        assert.match(indexSrc, /async onDataChanged\(\)[\s\S]*?_reason = arguments\[1\]/, "CheckinPlugin must override onDataChanged(reason)");
        assert.match(indexSrc, /BYPASS_PENDING_STORAGE_NAME/, "index.ts must persist bypass pending state");
    }

    console.log("🎉 wave1a-regressions.test.cjs: 全部 P1/P2/R5 回归断言通过！");
} finally {
    try { fs.rmSync(outDir, {recursive: true, force: true}); } catch { /* ignore */ }
}
})().catch((err) => {
    console.error(err);
    process.exit(1);
});
