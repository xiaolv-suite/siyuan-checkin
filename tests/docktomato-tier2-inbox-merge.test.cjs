/* CI-A-09 回归：Tier 2 未就绪时缓冲的番茄完成通知不能被加载的磁盘旧快照整体覆盖。
   - 执行生产 loadTier2Storage + persistDockTomatoInbox（AST 抽取真实类方法，stubs 仅提供宿主 IO）；
   - 缓冲一条 → 加载磁盘旧快照 → 内存与落盘均保留两条（合并语义）；
   - 重复加载幂等，不重复、不丢。 */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

const root = path.resolve(__dirname, "..");

/* 生产 inbox 纯函数（只依赖 model.dateKey，用 stub 提供 dateKey）。 */
const inboxSource = fs.readFileSync(path.join(root, "src", "features", "docktomato-inbox.ts"), "utf8");
const inboxCode = ts.transpileModule(inboxSource, {
    compilerOptions: {target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS},
}).outputText;
const inboxModule = {exports: {}};
new Function("require", "module", "exports", inboxCode)(
    (id) => {
        if (id === "../model") return {dateKey: (date) => date.toISOString().slice(0, 10)};
        if (id === "../date-keys") {
            const norm = (unit) => String(unit || "").trim().toLowerCase();
            return {
                isHourDurationUnit: (unit) => ["小时", "时", "h", "hr", "hrs", "hour", "hours"].includes(norm(unit)),
                isMinuteDurationUnit: (unit) => ["分钟", "分", "min", "mins", "minute", "minutes"].includes(norm(unit)),
            };
        }
        return {};
    },
    inboxModule,
    inboxModule.exports,
);
const inbox = inboxModule.exports;

/* 抽取生产 loadTier2Storage / persistDockTomatoInbox 方法执行。 */
const indexSource = fs.readFileSync(path.join(root, "src", "index.ts"), "utf8");
assert.match(indexSource, /this\.dockTomatoInbox = mergeInboxStores\(this\.dockTomatoInbox, normalizeInboxStore\(storedDockTomatoInbox\)\)/,
    "loadTier2Storage must merge buffered inbox with stored snapshot");
assert.ok(!indexSource.includes("this.dockTomatoInbox = normalizeInboxStore(storedDockTomatoInbox);"),
    "loadTier2Storage must not replace buffered inbox with stored snapshot");
const indexAst = ts.createSourceFile("index.ts", indexSource, ts.ScriptTarget.Latest, true);
const pluginClass = indexAst.statements.find((node) => ts.isClassDeclaration(node));
assert.ok(pluginClass, "checkin plugin class must exist");
const methodNames = ["loadTier2Storage", "persistDockTomatoInbox", "parsePersistedFocusDiagnostics"];
const methodsText = methodNames.map((name) => {
    const member = pluginClass.members.find((node) => node.name && node.name.getText(indexAst) === name);
    assert.ok(member, `production method ${name} must exist`);
    return member.getText(indexAst);
}).join("\n");
const hostCompiled = ts.transpileModule(`class Tier2InboxHost {${methodsText}}`, {
    compilerOptions: {target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS},
}).outputText;

const constants = {
    OCCASIONS_STORAGE_NAME: "checkin-occasions",
    USER_TEMPLATES_NAME: "checkin-user-templates",
    CUSTOM_ICON_LIBRARY_NAME: "checkin-custom-icons",
    REMINDER_ACTIONS_NAME: "checkin-reminder-actions",
    JOURNAL_DATA_NAME: "checkin-journal-data",
    SUGGESTION_WORKFLOW_STORAGE_NAME: "checkin-suggestion-workflow",
    FOCUS_DIAGNOSTICS_STORAGE_NAME: "checkin-focus-diagnostics",
    BACKUP_STORAGE_NAME: "checkin-store-snapshots",
    DOCKTOMATO_INBOX_STORAGE_NAME: "checkin-docktomato-inbox",
    EXTERNAL_PENDING_STORAGE_NAME: "checkin-external-pending",
    AUDIT_STORAGE_NAME: "checkin-audit",
    AGENT_ANALYSIS_CACHE_KEY: "checkin-agent-analysis",
    AI_DRAFT_HISTORY_STORAGE_NAME: "checkin-ai-draft-history",
    BYPASS_PENDING_STORAGE_NAME: "checkin-bypass-pending",
    LIFELOG_DAILY_QUOTA_STORAGE_NAME: "checkin-lifelog-daily-quota",
    OCCASIONS_MIGRATION_BAK_STORAGE_NAME: "checkin-occasions-pre-converge.bak.json",
};
const env = {
    ...constants,
    safeWithSyncRetry: (fn) => fn(),
    loadAnalysisSnapshots: async () => [],
    dateKey: (date) => date.toISOString().slice(0, 10),
    currentCalendarDate: () => new Date("2026-12-02T12:00:00.000Z"),
    normalizeLifelogDailyQuotaState: (_raw, key) => ({date: key, count: 0}),
    normalizeOccasionStore: () => ({version: 1, occasions: []}),
    verifyShardMigrationBackup: () => null,
    isShardMigrationBackupExpired: () => false,
    createShardMigrationBackup: () => ({format: "", sha256: ""}),
    mergeOccasionCompletions: (local) => local,
    deserializeReminderUserActions: () => [],
    normalizeCustomJournalTemplates: () => [],
    normalizeJournalIntegration: () => ({}),
    deserializeSuggestionWorkflow: () => undefined,
    shouldRestoreSuggestionWorkflow: () => false,
    normalizeStoreAudit: () => [],
    inspectStoreSnapshotHistory: () => ({entries: [], recognized: false, invalidCount: 0}),
    normalizeUserTemplate: (value) => value,
    normalizeCustomIconLibrary: () => ({}),
    restoreDockTomatoCompletionIssues: () => undefined,
    parsePersistedDockTomatoCompletionIssues: (raw) => ({ok: true, empty: raw == null, code: "ok", error: "", issues: [], archive: raw ?? undefined}),
    DOCK_TOMATO_ARCHIVE_QUARANTINE_NAME: "checkin-focus-diagnostics.quarantine.json",
    mergeDockTomatoCompletionIssueArchives: (left) => left,
    serializeDockTomatoCompletionIssues: () => ({}),
    mergeInboxStores: inbox.mergeInboxStores,
    normalizeInboxStore: inbox.normalizeInboxStore,
    serializeInboxStore: inbox.serializeInboxStore,
    normalizeExternalPendingBox: () => ({items: []}),
    normalizeAiDraftHistoryBucket: () => ({}),
    pruneExternalPending: (box) => ({box, expired: 0}),
    showMessage: () => undefined,
    t: (key) => key,
    console,
};
const Tier2InboxHost = new Function(...Object.keys(env), `${hostCompiled}; return Tier2InboxHost;`)(...Object.values(env));

const makeEntry = (identity, at) => ({
    identity,
    itemId: "item-water",
    itemUnit: "分钟",
    tomatoMode: "minutes",
    durationMinutes: 25,
    occurredAt: at,
    localDate: "2026-12-02",
    state: "pending",
    attempts: 0,
    receivedAt: at,
    updatedAt: at,
});

(async () => {
    const oldSnapshot = inbox.normalizeInboxStore({
        schemaVersion: 1,
        items: [makeEntry("from-disk-old", "2026-12-02T07:00:00.000Z")],
    });
    const bufferedEntry = makeEntry("buffered-before-tier2", "2026-12-02T08:05:00.000Z");
    const saved = new Map();
    const host = new Tier2InboxHost();
    host.disposed = false;
    host.disposing = false;
    host.pendingTier2ShardSync = false;
    host.tier2Ready = false;
    host.store = {items: [], events: []};
    host.lifelogDailyWriteCount = {date: "", count: 0};
    host.lifelogDailyQuotaLoaded = false;
    host.dockTomatoInbox = inbox.upsertInboxEntry(inbox.normalizeInboxStore(null), bufferedEntry, "2026-12-02T08:05:00.000Z").store;
    host.withStorageLock = async (callback) => callback();
    host.loadData = async (key) => key === constants.DOCKTOMATO_INBOX_STORAGE_NAME ? oldSnapshot : null;
    host.saveData = async (key, value) => { saved.set(key, value); };
    host.removeData = async () => undefined;
    host.mirrorJsonIO = {read: async () => ({kind: "missing"})};
    host.rememberSuggestionWorkflowBaseline = () => undefined;
    host.restoreBypassPendingState = () => undefined;
    host.persistExternalPendingBox = async () => true;
    host.recordDiagnostic = () => undefined;
    host.persistAuditBestEffort = () => Promise.resolve();
    host.reconcileDockTomatoInbox = async () => undefined;
    host.recoverExternalPendingBox = async () => undefined;
    host.replayBypassPendingWrites = async () => undefined;
    host.maybeSendDailyReminder = async () => undefined;
    host.hasMountedVisibleRoot = () => false;
    host.renderBackgroundUpdate = () => undefined;

    await host.loadTier2Storage();
    const afterLoad = host.dockTomatoInbox.items.map((item) => item.identity).sort();
    assert.deepEqual(afterLoad, ["buffered-before-tier2", "from-disk-old"], "Tier2 load must merge buffered notification with disk snapshot");
    assert.equal(host.tier2Ready, true);

    assert.equal(await host.persistDockTomatoInbox(), true);
    const persisted = inbox.normalizeInboxStore(saved.get(constants.DOCKTOMATO_INBOX_STORAGE_NAME));
    assert.deepEqual(persisted.items.map((item) => item.identity).sort(), ["buffered-before-tier2", "from-disk-old"],
        "persisted inbox must keep both the buffered and disk entries");

    /* 重复加载幂等：再次加载同一磁盘旧快照不得丢缓冲项、也不得出现重复项。 */
    host.tier2Ready = false;
    await host.loadTier2Storage();
    const afterReload = host.dockTomatoInbox.items.map((item) => item.identity).sort();
    assert.deepEqual(afterReload, ["buffered-before-tier2", "from-disk-old"], "repeated Tier2 load must be idempotent");
    assert.equal(host.dockTomatoInbox.items.length, 2);

    console.log("docktomato Tier2 inbox merge regression passed: buffered notification survives disk snapshot load and persists via merge, reload idempotent.");
})().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
