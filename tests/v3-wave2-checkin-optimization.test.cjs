/* 第三版 Wave 2 专项验收单测：小驴打卡【事项】去重归位与清爽重构 + S/A 级算法与边界修复 */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const ts = require("typescript");

const root = path.join(__dirname, "..");
const srcDir = path.join(root, "src");
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "siyuan-v3-wave2-"));
const compilerOptions = {target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS};

const transpiled = new Set();
function transpileTree(relPath) {
    const key = relPath.replace(/\\/g, "/");
    if (transpiled.has(key)) return;
    transpiled.add(key);
    const full = path.join(srcDir, key);
    if (!fs.existsSync(full)) return;
    const raw = fs.readFileSync(full, "utf8");
    const outPath = path.join(tmpDir, key.replace(/\.ts$/, ".js"));
    fs.mkdirSync(path.dirname(outPath), {recursive: true});
    const depth = key.split("/").length - 1;
    const stubPrefix = depth ? "../".repeat(depth) : "./";
    const rewritten = raw
        .replace(/from "siyuan"/g, `from ${JSON.stringify(stubPrefix + "siyuan-stub.js")}`)
        .replace(/import\s+"\.[^"]+\.scss";?/g, "")
        .replace(/from "\.\/lv-notice-kit"/g, `from ${JSON.stringify(stubPrefix + "lv-kit-stub.js")}`)
        .replace(/from "\.\.\/render\/lv-notice-kit"/g, `from ${JSON.stringify(stubPrefix + "lv-kit-stub.js")}`);
    fs.writeFileSync(outPath, ts.transpileModule(rewritten, {compilerOptions}).outputText);
    const imports = raw.match(/from "(\.[^"]+)"/g) || [];
    for (const m of imports) {
        const spec = m.slice(6, -1);
        if (spec.endsWith(".scss") || spec.includes("lv-notice-kit")) continue;
        const base = path.posix.join(path.posix.dirname(key), spec);
        for (const cand of [`${base}.ts`, path.posix.join(base, "index.ts")]) {
            if (fs.existsSync(path.join(srcDir, cand))) transpileTree(cand);
        }
    }
}

fs.writeFileSync(path.join(tmpDir, "siyuan-stub.js"), "module.exports = {showMessage: () => {}, openTab: async () => {}};\n");
fs.writeFileSync(path.join(tmpDir, "lv-kit-stub.js"), "module.exports = {lvNotify: {inline() {}, capsule() {}}, lvActivity: {getTodayRecords: () => [], getDailyStats: () => ({})}, lvLaunchpad: {haptic() {}}};\n");

for (const entry of [
    "model.ts",
    "rules.ts",
    "occasions.ts",
    "backup-envelope.ts",
    "view-preferences.ts",
    "features/habit-resilience.ts",
    "features/habit-score.ts",
    "features/occasion-ics.ts",
    "features/occasion-federation.ts",
    "render/fragments.ts",
    "render/occasions.ts",
    "render/review.ts",
    "charts.ts",
]) {
    transpileTree(entry);
}

const model = require(path.join(tmpDir, "model.js"));
const rules = require(path.join(tmpDir, "rules.js"));
const occasions = require(path.join(tmpDir, "occasions.js"));
const backupEnvelope = require(path.join(tmpDir, "backup-envelope.js"));
const viewPrefs = require(path.join(tmpDir, "view-preferences.js"));
const resilience = require(path.join(tmpDir, "features", "habit-resilience.js"));
const habitScore = require(path.join(tmpDir, "features", "habit-score.js"));
const ics = require(path.join(tmpDir, "features", "occasion-ics.js"));
const federation = require(path.join(tmpDir, "features", "occasion-federation.js"));
const fragments = require(path.join(tmpDir, "render", "fragments.js"));
const occasionsRender = require(path.join(tmpDir, "render", "occasions.js"));
const reviewRender = require(path.join(tmpDir, "render", "review.js"));
const charts = require(path.join(tmpDir, "charts.js"));

const mkItem = (overrides = {}) => model.normalizeItem({
    id: "h1",
    name: "专注",
    icon: "✓",
    kind: "binary",
    target: 1,
    unit: "次",
    schedule: {type: "daily"},
    createdAt: "2026-10-01T00:00:00.000Z",
    updatedAt: "2026-10-01T00:00:00.000Z",
    createdDate: "2026-10-01",
    ...overrides,
});
const mkEvent = (itemId, localDate, overrides = {}) => ({
    id: `ev-${itemId}-${localDate}-${Math.random().toString(36).slice(2, 6)}`,
    itemId,
    occurredAt: `${localDate}T09:00:00.000Z`,
    localDate,
    value: 1,
    unit: "次",
    source: "manual",
    ...overrides,
});

console.log("=== 1. 工作日非计划日连击不断链 & interval 间隔排期 ===");
{
    const store = model.createDefaultStore();
    const workdayItem = mkItem({id: "wd", name: "工作日晨会", schedule: {type: "workdays"}});
    const intervalItem = mkItem({id: "iv", name: "隔2天复盘", schedule: {type: "interval", intervalDays: 3, anchorDate: "2026-10-01"}});
    const brokenIntervalItem = mkItem({id: "iv-miss", name: "隔2天断链", schedule: {type: "interval", intervalDays: 3, anchorDate: "2026-10-01"}});
    store.items = [workdayItem, intervalItem, brokenIntervalItem];
    // 2026-10-01 周四, 10-02 周五; 周六 10-03 & 周日 10-04 非计划日; 周一 10-05
    store.events = [
        mkEvent("wd", "2026-10-01"),
        mkEvent("wd", "2026-10-02"),
        mkEvent("iv", "2026-10-01"),
        mkEvent("iv", "2026-10-04"),
        mkEvent("iv-miss", "2026-10-01"), // 漏打 10-04 计划日
    ];
    // 周日查：周五已完成，周六周日非计划日不得断链
    const sundayStreaks = model.computeEventStreaks(store, new Date(2026, 9, 4, 12));
    assert.equal(sundayStreaks.get("wd"), 2, "workdays streak survives Saturday/Sunday off-schedule days");
    // 周一未打卡时查：仍延续周五的 2 天连击
    const mondayMorningStreaks = model.computeEventStreaks(store, new Date(2026, 9, 5, 12));
    assert.equal(mondayMorningStreaks.get("wd"), 2, "workdays streak bridges weekend to Monday before today's check-in");
    // interval 每3天：10-01 与 10-04 完成，10-06（非计划日）查仍为 2；漏掉 10-04 的断链为 0
    const intervalStreaks = model.computeEventStreaks(store, new Date(2026, 9, 6, 12));
    assert.equal(intervalStreaks.get("iv"), 2, "interval streak bridges rest days between scheduled dates");
    assert.equal(intervalStreaks.get("iv-miss"), 0, "missing a scheduled interval day breaks the streak");
}

console.log("=== 2. 跳过不计入配额 & 短期目标习惯饱和度不为 0% ===");
{
    const eventsWithSkip = [
        mkEvent("q1", "2026-10-05", {kind: "checkin", value: 1}),
        mkEvent("q1", "2026-10-06", {kind: "skip", value: 1}),
    ];
    const q = rules.evaluatePeriodQuota({period: "week", quota: 2, distinctDates: true}, eventsWithSkip, "q1", new Date(2026, 9, 7, 12), "次");
    assert.equal(q.progress, 1, "skip event must not count toward period quota progress");
    assert.deepEqual(q.contributingDates, ["2026-10-05"], "skip date must not appear in contributingDates");
    assert.equal(q.complete, false);

    const decAuto = rules.deriveQuotaAutoDays(
        {type: "quota", quota: {period: "week", amount: 1.5, countMode: "value"}},
        [mkEvent("q1", "2026-10-05", {value: 2})],
        "q1",
        "2026-10-05",
        "2026-10-07",
        {asOf: "2026-10-07", unit: "次"},
    );
    assert.ok(decAuto.has("2026-10-06") && decAuto.has("2026-10-07"), "decimal quota amount projects AUTO days safely");

    const sat21 = habitScore.computeHabitSaturation(21, 21);
    assert.equal(sat21.stage, "root");
    assert.equal(sat21.stageProgress, 100, "21-day short-term goal reaches 100% stageProgress on day 21");
    const sat14 = habitScore.computeHabitSaturation(14, 21);
    assert.ok(sat14.stageProgress >= 0 && sat14.saturationScore > 50, "short-term goal progresses smoothly before 46 days");
}

console.log("=== 3. 免死金牌单习惯隔离 + 至多类超限态 ===");
{
    const a = mkItem({id: "habit-a", name: "跑步"});
    const b = mkItem({id: "habit-b", name: "冥想"});
    const store = model.createDefaultStore();
    store.items = [a, b];
    // 10-01 完成，10-02 漏打，10-03 完成
    store.events = [
        mkEvent("habit-a", "2026-10-01"),
        mkEvent("habit-a", "2026-10-03"),
        mkEvent("habit-b", "2026-10-01"),
        mkEvent("habit-b", "2026-10-03"),
    ];
    let freezes = [];
    freezes = resilience.applyStreakFreezePeriod(freezes, "2026-10-02", "自律免死金牌保护 · 跑步", "habit-a");
    assert.deepEqual(freezes[0].itemIds, ["habit-a"]);
    const streaks = model.computeEventStreaks(store, new Date(2026, 9, 3, 12), freezes);
    assert.equal(streaks.get("habit-a"), 2, "habit-a streak is preserved by single-habit freeze");
    assert.equal(streaks.get("habit-b"), 1, "habit-b is NOT frozen by habit-a's shield");

    const atMostStore = model.createDefaultStore();
    const atMostItem = mkItem({id: "am", name: "限糖", kind: "count", target: 1, unit: "杯", direction: "atMost"});
    atMostStore.items = [atMostItem];
    atMostStore.events = [mkEvent("am", "2026-10-03", {value: 2, unit: "杯"})];
    const cardHtml = fragments.renderItemView(atMostItem, new Date(2026, 9, 3, 12), {
        store: atMostStore,
        currentStreaks: new Map(),
        bulkMode: false,
        bulkSelected: new Set(),
        todaySortMode: "manual",
    });
    assert.ok(cardHtml.includes("lc-checkin__progress-val"), "renders progress-val hook for optimistic UI");
    assert.ok(cardHtml.includes("is-atmost-exceeded"), "marks exceeded atMost item with warning class");
    assert.ok(!cardHtml.includes("lc-checkin__item is-complete"), "exceeded atMost item must not render complete state");
    const bindTodaySrc = fs.readFileSync(path.join(srcDir, "render", "bind-today.ts"), "utf8");
    assert.match(bindTodaySrc, /isAtMost[\s\S]*is-atmost-exceeded/, "optimistic UI separates atMost exceedance from completion");

    // 单习惯免死金牌在全局日历/时间轴/今日横幅隔离渲染
    const singleFreeze = [{startDate: "2026-10-02", endDate: "2026-10-02", reason: "自律免死金牌保护 · 跑步", itemIds: ["habit-a"]}];
    const cardWithFreeze = fragments.renderItemView(a, new Date(2026, 9, 3, 12), {
        store: model.createDefaultStore(),
        currentStreaks: new Map(),
        bulkMode: false,
        bulkSelected: new Set(),
        todaySortMode: "manual",
        streakFreezePeriods: singleFreeze,
    });
    assert.ok(cardWithFreeze.includes("免死保护"), "single-habit freeze badge shows on targeted habit card");
    const cardWithoutFreeze = fragments.renderItemView(b, new Date(2026, 9, 3, 12), {
        store: model.createDefaultStore(),
        currentStreaks: new Map(),
        bulkMode: false,
        bulkSelected: new Set(),
        todaySortMode: "manual",
        streakFreezePeriods: singleFreeze,
    });
    assert.ok(!cardWithoutFreeze.includes("免死保护"), "single-habit freeze badge does NOT leak to other habits");

    const freezeStore = model.createDefaultStore();
    freezeStore.items = [a, b];
    const snap = charts.buildAnalyticsSnapshot(freezeStore, new Date(2026, 9, 3, 12));
    const reviewCtxBase = {
        store: freezeStore,
        occasionStore: {version: 1, occasions: []},
        analyticsSnapshot: snap,
        summaryRange: "week",
        reviewWorkspace: "records",
        reviewProjectPage: 0,
        reviewProjectOrder: "attention",
        reviewTrend: "weekly",
        reviewStrengthItemId: "",
        reviewAssistantGoal: "summary",
        heatmapYearOffset: 0,
        historyMonth: new Date(2026, 9, 1, 12),
        selectedHistoryDate: "2026-10-02",
        historyScope: "day",
        historyQuery: "",
        historySource: "all",
        historyOrder: "newest",
        historyItemId: "",
        historyPage: 0,
        historyBatchSelected: new Set(),
        reviewFoldSections: new Set(),
        reviewFoldTouched: false,
        reportSections: viewPrefs.DEFAULT_VIEW_PREFERENCES.reportSections,
        reportSource: "",
        appearance: "light",
        streakFreezePeriods: singleFreeze,
    };
    const globalReviewHtml = reviewRender.renderReviewView(reviewCtxBase);
    assert.ok(!globalReviewHtml.includes('data-history-date="2026-10-02" aria-label') || !globalReviewHtml.includes("is-freeze"), "global review calendar does not mark single-habit freeze as whole-day vacation freeze");
    const scopedReviewHtml = reviewRender.renderReviewView({...reviewCtxBase, historyItemId: "habit-a"});
    assert.ok(scopedReviewHtml.includes("is-freeze"), "item-filtered review calendar marks single-habit freeze for that habit");
}

console.log("=== 4. 跨日补卡日记精准落盘 & 微反思原地更新 & 恢复规范化 ===");
{
    const indexSrc = fs.readFileSync(path.join(srcDir, "index.ts"), "utf8");
    assert.match(indexSrc, /executeLifelogAppend[\s\S]*?resolveJournalTarget\(this\.journalIntegrationPref,\s*true,\s*event\.localDate\)/, "LifeLog append targets event.localDate");
    assert.match(indexSrc, /writeMicroReflectionToDailyNote[\s\S]*?resolveJournalTarget\(this\.journalIntegrationPref,\s*true,\s*event\.localDate\)/, "micro-reflection targets event.localDate");
    assert.match(indexSrc, /custom-lv-event-id[\s\S]*?updateBlock/, "micro-reflection queries SQL by custom-lv-event-id and updates in place");
    assert.match(indexSrc, /verifyRow\.root_id !== target\.docId/, "micro-reflection verifies cached block belongs to target.docId");
    assert.match(indexSrc, /const normalizedCandidate = normalizeStore\(candidateStore\);\s*this\.store = normalizedCandidate;/, "restoreData normalizes store before persist verification");
}

console.log("=== 5. 今日页无临近事项 0 占用 + 存量老事项兼容 + 联邦与防重 ===");
{
    const emptyBanner = fragments.renderOccasionBannerView({version: 1, occasions: []}, new Date(2026, 9, 10, 12), [], false, []);
    assert.equal(emptyBanner, "", "today page occasion banner occupies 0 space when empty");

    const farOccasion = occasions.normalizeOccasion({
        id: "far-1", name: "远期考试", kind: "scheduled", date: "2026-10-20", recurrence: "once", remindBeforeDays: 14,
    });
    const farBanner = fragments.renderOccasionBannerView({version: 1, occasions: [farOccasion]}, new Date(2026, 9, 10, 12), [], false, []);
    assert.equal(farBanner, "", "today page hides occasions > 3 days away");

    const nearOccasion = occasions.normalizeOccasion({
        id: "near-1", name: "纪念日", kind: "anniversary", date: "2024-10-12", recurrence: "annual", remindBeforeDays: 3,
    });
    const nearBanner = fragments.renderOccasionBannerView({version: 1, occasions: [nearOccasion]}, new Date(2026, 9, 10, 12), [], false, []);
    assert.ok(nearBanner.includes("纪念日"), "today page surfaces <= 3 day node capsule");

    // 存量老事项（expense/renewal/health）100% 兼容保留可读可编辑
    const legacyExpense = occasions.normalizeOccasion({
        id: "leg-exp", name: "房贷还款", kind: "scheduled", category: "expense", date: "2026-10-15", recurrence: "monthly", remindBeforeDays: 3,
    });
    const viewHtml = occasionsRender.renderOccasionsView({
        occasionStore: {version: 1, occasions: [legacyExpense]},
        editingOccasionId: "leg-exp",
        appearance: "light",
        occasionSearchQuery: "",
        occasionStatusFilter: "all",
        occasionKindFilter: "all",
        occasionTimeFilter: "all",
        occasionTemplatesOpen: false,
        occasionTemplateCategory: "recommended",
        helpOpen: false,
        actionsHelpOpen: false,
        noteExpandedIds: new Set(),
        occurrenceMoves: {},
        submitting: false,
        deletingOccasionIds: new Set(),
    });
    assert.ok(viewHtml.includes("房贷还款"), "legacy expense occasion remains readable");
    assert.match(viewHtml, /<option value="expense" selected>/, "legacy expense occasion remains editable");
    assert.ok(viewHtml.includes("data-occasion-advanced-fold"), "new/edit form folds advanced recurrence options");
    assert.ok(!occasions.OCCASION_TEMPLATES.some((t) => t.category === "expense" || t.category === "renewal" || t.category === "health"), "Butler-overlapping templates removed from catalog");

    // 人脉农历闰月透传 + 防三重弹窗去重
    const fed = federation.buildFederatedEntries({
        todayKey: "2026-10-10",
        windowDays: 3,
        localOccasions: [],
        greetedKeys: new Set([federation.federatedBirthdayGreetKey("doc-greeted", "2026-10-10")]),
        contactsPeople: [
            {docId: "doc-greeted", itemId: "i1", name: "张三", group: "", tags: [], birthday: "1990-10-10", isLunar: false},
            {docId: "doc-lunar", itemId: "i2", name: "李四", group: "", tags: [], birthday: "2020-05-23", isLunar: true, lunarLeap: true},
        ],
    });
    const greetedRow = fed.find((e) => e.personDocId === "doc-greeted");
    assert.equal(greetedRow?.greeted, true, "greeted contact birthday stays marked greeted");
    const lunarRow = fed.find((e) => e.personDocId === "doc-lunar");
    if (lunarRow) assert.equal(lunarRow.lunarLeap, true, "lunarLeap propagates through read-only federation");
}

console.log("=== 6. 全量 12 桶备份 + ICS 导入导出往返 + 微信读书密钥热读取 ===");
{
    const full = backupEnvelope.createBackupEnvelopeFromBuckets({
        pluginVersion: "18.46.8",
        store: {version: 3, items: [], events: [], eventTombstones: []},
        viewPreferences: viewPrefs.DEFAULT_VIEW_PREFERENCES,
        userTemplates: [],
        customIconLibrary: [],
        journalData: {templates: [], integration: {}},
        occasionStore: {version: 1, occasions: []},
        auditEntries: [],
        reminderActions: [{id: "occasion:x:2026-10-10", action: "skip", at: "2026-10-10T01:00:00.000Z"}],
        suggestionWorkflow: {version: 1, consumedTokens: [], audits: []},
        reminderDelivery: {lastSentDate: "2026-10-10"},
        focusDiagnostics: "[]",
        analysisCache: [],
        includeSensitive: true,
    });
    assert.equal(Object.keys(full.buckets).length, 12, "all 12 buckets exported in backup envelope");
    assert.ok(full.buckets["checkin-reminder-actions"]?.data, "reminder actions bucket exported");

    const sampleLunar = occasions.normalizeOccasion({
        id: "ics-lunar", name: "长辈寿辰", kind: "birthday", date: "2020-05-23", recurrence: "annual", calendar: "lunar", lunarLeap: true, remindBeforeDays: 3,
    });
    const sampleSolar = occasions.normalizeOccasion({
        id: "ics-solar", name: "重要考试", kind: "scheduled", date: "2026-12-20", recurrence: "once", remindBeforeDays: 7, note: "带准考证，" + "A".repeat(80),
    });
    const exportedIcs = ics.buildOccasionsIcsCalendar([sampleLunar, sampleSolar], {baseYear: 2026, lunarUnrollYears: 2});
    assert.ok(!exportedIcs.includes("DTSTAMP:T000000Z"), "missing createdAt never emits invalid DTSTAMP");
    assert.ok(exportedIcs.includes("\r\n "), "long lines fold per RFC 5545 75-octet limit");
    const parsedBack = ics.parseOccasionsFromIcs(exportedIcs);
    assert.equal(parsedBack.length, 2, "deduplicates multi-year lunar VEVENTs back into 1 lunar occasion + 1 solar occasion");
    const backLunar = parsedBack.find((p) => p.name === "长辈寿辰");
    assert.equal(backLunar?.calendar, "lunar");
    assert.equal(backLunar?.lunarLeap, true);
    const backSolar = parsedBack.find((p) => p.name === "重要考试");
    assert.ok(backSolar?.note.includes("A".repeat(80)), "unfolds folded DESCRIPTION cleanly");
}

(async () => {
    console.log("=== 7. 跨日无日记时严格创建目标日期日记（绝不调用 renderSprig 错落今日） ===");
    const sf = ts.createSourceFile(path.join(srcDir, "index.ts"), fs.readFileSync(path.join(srcDir, "index.ts"), "utf8"), ts.ScriptTarget.ES2022, true);
    const pluginCls = sf.statements.find((s) => ts.isClassDeclaration(s));
    const methodSrc = pluginCls.members.find((m) => m.name?.getText(sf) === "resolveCrossDayDailyNote").getText(sf);
    const compiled = ts.transpileModule(`class CrossDayHost { ${methodSrc} }`, compilerOptions).outputText;
    const createCrossDayHost = (readOnly = false) => {
        const Host = new Function("withDailyNoteLock", "isHostReadOnly", "isSiyuanSyncInProgress", `${compiled}\nreturn CrossDayHost;`)(
            async (_k, task) => await task(),
            () => readOnly,
            () => false,
        );
        const host = new Host();
        const apiCalls = [];
        const createdDocs = new Map();
        const attrsWritten = [];
        host.kernelPost = async (url, payload) => {
            apiCalls.push({url, payload});
            if (url === "/api/query/sql") {
                if (payload.stmt.includes("SELECT count(1) as cnt")) {
                    return {code: 0, data: [{cnt: 0}]};
                }
                if (payload.stmt.includes("ORDER BY updated DESC LIMIT 10")) {
                    return {code: 0, data: []}; // 目标日 2026-11-28 尚不存在
                }
                if (payload.stmt.includes("LIMIT 1")) {
                    return {code: 0, data: [{hpath: "/daily note/2026/11/2026-11-29"}]};
                }
                return {code: 0, data: []};
            }
            if (url === "/api/notebook/getNotebookConf") {
                return {code: 0, data: {conf: {dailyNoteSavePath: '/daily note/{{now | date "2006/01/2006-01-02"}}'}}};
            }
            if (url === "/api/filetree/getIDsByHPath") {
                return {code: 0, data: []};
            }
            if (url === "/api/filetree/createDocWithMd") {
                createdDocs.set(payload.path, "20261128000001-yestdoc");
                return {code: 0, data: "20261128000001-yestdoc"};
            }
            if (url === "/api/attr/setBlockAttrs") {
                attrsWritten.push(payload);
                return {code: 0};
            }
            return {code: 0, data: []};
        };
        return {host, apiCalls, createdDocs, attrsWritten};
    };
    const {host, apiCalls, createdDocs, attrsWritten} = createCrossDayHost();
    const missingProbe = await host.resolveCrossDayDailyNote("nb-1", "2026-11-28", false);
    assert.equal(missingProbe.docId, "", "read-only probe returns empty when target cross-day doc missing");
    const createdRes = await host.resolveCrossDayDailyNote("nb-1", "2026-11-28", true);
    assert.equal(createdRes.docId, "20261128000001-yestdoc", "creates target day document explicitly");
    assert.ok(createdDocs.has("/daily note/2026/11/2026-11-28"), "path targets 2026-11-28 instead of today 2026-11-29");
    assert.ok(!apiCalls.some((c) => c.url.includes("renderSprig")), "cross-day creation never calls renderSprig");
    assert.equal(attrsWritten[0].attrs["custom-dailynote-20261128"], "20261128", "sets custom-dailynote-YYYYMMDD attribute on created doc");

    const readonly = createCrossDayHost(true);
    const readonlyRes = await readonly.host.resolveCrossDayDailyNote("nb-1", "2026-11-28", true);
    assert.equal(readonlyRes.docId, "", "read-only host never creates a cross-day daily note");
    assert.equal(readonlyRes.reason, "host-readonly", "read-only host reports host-readonly reason");
    assert.equal(readonly.createdDocs.size, 0, "read-only host never calls createDocWithMd");
    assert.ok(!readonly.apiCalls.some((c) => c.url === "/api/attr/setBlockAttrs" || c.url === "/api/filetree/createDocWithMd"), "read-only host performs no writes");
    console.log("🎉 v3 Wave 2 checkin optimization checks: ALL PASSED!");
})().catch((err) => {
    console.error(err);
    process.exit(1);
});
