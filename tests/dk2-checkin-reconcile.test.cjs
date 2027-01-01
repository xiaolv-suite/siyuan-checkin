require("./helpers/shared-lunar-resolver.cjs");
/* DK2（doc#168 v5）行为回放：对账补记 / 跨午夜 / 两端离线合并 / 人脉联动。
   旧行为红灯（修复前实跑）：
   1. 跨午夜 00:05 批量补记昨日：事件日期正确，但外部变更 onDataChanged 用远端旧快照
      整体覆盖本地事项与提醒动作，23:59 刚做完的纪念日与生日问候 skip 会被抹掉，
      重启后人脉联动再次触发（重复/冲突记录）。
   2. 两端离线各记一次：事件并集与逐日计数、连续天数、日期必须一一对应；同事件重复
      同步只保留一份；对端撤销墓碑必须收敛。
   3. 人脉联动：同一联系人同日两个不同纪念日，旧实现不带 ref，被人脉桥默认幂等键
      `bridge:<date>:<person>` 视为同一笔（note 不同 → idempotency_conflict，第二条丢失）；
      修复后按事项身份 `checkin-occasion:<id>:<date>` 各记一笔；同日重复触发/撤销重启
      仍只有一笔。
   4. 日记默认关：批量补记与实时写入都零日记写入，待写队列不残留。 */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const Module = require("node:module");
const os = require("node:os");
const path = require("node:path");
const ts = require("typescript");

const root = path.join(__dirname, "..");
const outputRoot = fs.mkdtempSync(path.join(os.tmpdir(), "siyuan-dk2-reconcile-"));
const transpile = (relative) => {
    const source = fs.readFileSync(path.join(root, "src", relative), "utf8");
    const destination = path.join(outputRoot, relative.replace(/\.ts$/, ".js"));
    fs.mkdirSync(path.dirname(destination), {recursive: true});
    fs.writeFileSync(destination, ts.transpileModule(source, {
        compilerOptions: {target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS},
    }).outputText, "utf8");
};
for (const filename of ["date-keys.ts", "record-step.ts", "quota.ts", "rules.ts", "model.ts"]) transpile(filename);
const model = require(path.join(outputRoot, "model.js"));

/* 固定本地时钟在 2026-12-14 00:05，锁死「跨午夜补昨日」。 */
const RealDate = Date;
const FAKE_NOW = new RealDate(2026, 11, 14, 0, 5, 0);
class FakeDate extends RealDate {
    constructor(...args) {
        if (args.length === 0) super(FAKE_NOW.getTime());
        else super(...args);
    }
    static now() { return FAKE_NOW.getTime(); }
}
global.Date = FakeDate;
const TODAY = "2026-12-14";
const YESTERDAY = "2026-12-13";
const TOMORROW = "2026-12-15";

function setupPluginGlobals() {
    if (!global.window) global.window = global;
    if (!global.document) {
        const makeMockEl = () => {
            const el = {
                style: {}, dataset: {}, children: [],
                classList: {add() {}, remove() {}, toggle() {}, contains() { return false; }},
                set innerHTML(_) {}, get innerHTML() { return ""; },
                set textContent(_) {}, get textContent() { return ""; },
                setAttribute() {}, getAttribute() { return null; }, removeAttribute() {},
                appendChild(child) { this.children.push(child); return child; },
                insertAdjacentHTML() {}, remove() {},
                addEventListener() {}, removeEventListener() {},
                querySelector: () => null, querySelectorAll: () => [], closest: () => null,
                contains: () => false,
            };
            return el;
        };
        global.document = {
            hidden: false, visibilityState: "visible",
            body: makeMockEl(), documentElement: makeMockEl(), head: makeMockEl(),
            querySelector: () => null, querySelectorAll: () => [], getElementById: () => null,
            addEventListener: () => {}, removeEventListener: () => {},
            createElement: makeMockEl,
        };
    }
    global.window.addEventListener = global.window.addEventListener || (() => {});
    global.window.removeEventListener = global.window.removeEventListener || (() => {});
    global.window.setTimeout = setTimeout;
    global.window.clearTimeout = clearTimeout;
    global.window.setInterval = setInterval;
    global.window.clearInterval = clearInterval;
    global.window.requestAnimationFrame = (cb) => setTimeout(cb, 0);
    global.window.cancelAnimationFrame = (id) => clearTimeout(id);
    global.window.dispatchEvent = () => true;
    if (!global.MutationObserver) global.MutationObserver = class { observe() {} disconnect() {} };
    if (!global.matchMedia) global.matchMedia = () => ({matches: false, addEventListener() {}, removeEventListener() {}});
}

function loadPluginClass() {
    setupPluginGlobals();
    const origRequire = Module.prototype.require;
    Module.prototype.require = function (id) {
        if (id === "siyuan") {
            return {
                Plugin: class {
                    constructor() {
                        this.name = "siyuan-checkin";
                        this.data = {};
                        this.eventBus = {on() {}, off() {}};
                    }
                    addTopBar() { return {addEventListener() {}}; }
                    addTab() {} addDock() {} addCommand() {} addIcons() {} addStatusBar() {}
                    registerSlashCommand() {}
                    async loadData() { return null; }
                    async saveData() {}
                },
                Dialog: class { constructor() { this.element = {querySelector: () => null, querySelectorAll: () => [], addEventListener() {}}; } destroy() {} },
                showMessage: () => {},
                getFrontend: () => "desktop",
                fetchSyncPost: async () => ({code: 0, data: []}),
                openTab: async () => {},
                openMobileFileById: async () => {},
            };
        }
        return origRequire.apply(this, arguments);
    };
    try {
        const mod = require(path.join(root, "dist", "index.js"));
        return mod.default || mod;
    } finally {
        Module.prototype.require = origRequire;
    }
}

const itemRead = model.normalizeItem({
    id: "dk2-read", name: "阅读", icon: "", kind: "binary", target: 1, unit: "次",
    schedule: {type: "daily"}, createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z", createdDate: "2026-01-01",
});
const itemWater = model.normalizeItem({
    id: "dk2-water", name: "喝水", icon: "", kind: "count", target: 8, unit: "杯",
    schedule: {type: "daily"}, createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z", createdDate: "2026-01-01",
});
const makeStore = (events = [], eventTombstones = []) => model.normalizeStore({
    version: 3, items: [itemRead, itemWater], events, eventTombstones, itemTombstones: [],
});
const makeEvent = (id, itemId, localDate, value, time) => ({
    id, itemId, occurredAt: new Date(`${localDate}T${time}:00`).toISOString(), localDate,
    value, unit: itemId === itemWater.id ? "杯" : "次", kind: "checkin", source: "manual",
});
const makeOccasion = (id, name, completedDates = []) => ({
    id, name, date: TODAY, kind: "anniversary", recurrence: "annual",
    remindBeforeDays: 1, note: "", enabled: true, completedDates,
    contextBlockId: "person-doc-1", createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z",
});

function makePlugin(CheckinPlugin, store, persisted = {}) {
    const plugin = new CheckinPlugin();
    plugin.initializationState = "idle";
    plugin.storageReady = true;
    plugin.acceptingOperations = true;
    plugin.disposed = false;
    plugin.disposing = false;
    plugin.store = store;
    plugin.lastPersistedStore = model.normalizeStore(JSON.parse(JSON.stringify(store)));
    plugin.loadData = async (key) => (persisted[key] === undefined ? undefined : JSON.parse(JSON.stringify(persisted[key])));
    plugin.saveData = async (key, value) => { persisted[key] = JSON.parse(JSON.stringify(value)); };
    plugin.persist = async () => { await plugin.saveData("checkin-store", plugin.store); };
    plugin.invalidateSummary = () => {};
    plugin.renderBackgroundUpdate = () => {};
    plugin.render = () => {};
    plugin.broadcast = () => {};
    plugin.syncRecentRecordToast = () => {};
    plugin.setRecentRecord = function (record) { this.recentRecord = record; };
    plugin.scheduleAuditPersist = () => {};
    plugin.recordDiagnostic = () => {};
    plugin.showSyncNotice = () => {};
    plugin.scheduleVaultBackup = () => {};
    plugin.saveQueue = Promise.resolve();
    plugin.mutationQueue = Promise.resolve();
    plugin.lifelogQueue = Promise.resolve();
    plugin.occasionStore = {version: 1, occasions: []};
    plugin.reminderUserActions = [];
    plugin.persistOccasions = async (storeOrRoot) => {
        if (storeOrRoot && Array.isArray(storeOrRoot.occasions)) plugin.occasionStore = storeOrRoot;
    };
    plugin.lifelogJournal = {enabled: false, includeSkip: false, sectionHeader: "今日打卡"};
    plugin.lifelogPolicy = {mode: "realtime", foldSameItemDaily: false, coalesceMs: 0, maxDailyEntries: 100};
    plugin.pendingLifelogEvents = new Map();
    plugin.undoneLifelogEventIds = new Set();
    plugin.recentLifelogBlocks = new Map();
    plugin.recentItemLifelogBlocks = new Map();
    plugin.lifelogDailyWriteCount = {date: TODAY, count: 0};
    plugin.lifelogDailyQuotaLoaded = true;
    plugin.bypassPendingLoaded = false;
    plugin.historyBatchSelected = new Set();
    plugin.historyBatchValues = {};
    return {plugin, persisted};
}

const flush = async () => { await new Promise((resolve) => setImmediate(resolve)); await new Promise((resolve) => setTimeout(resolve, 5)); };

function makeContactsBridge() {
    /* 复刻人脉 recordInteraction 的幂等语义：同 ref 且 date/note 相同 → skipped；
       同 ref 不同 note/date → idempotency_conflict；无 ref → 默认 bridge:<date>:<ids>。 */
    const entries = new Map();
    const calls = [];
    return {
        protocol: 2,
        entries,
        calls,
        async recordInteraction(ids, meta = {}) {
            const date = meta.date || TODAY;
            const note = meta.note || "";
            const ref = meta.ref || `bridge:${date}:${[...ids].sort().join(",")}`;
            calls.push({ids: [...ids], ref, date, note});
            const existing = entries.get(ref);
            if (existing) {
                if (existing.date !== date || existing.note !== note) throw new Error("idempotency_conflict");
                return {recorded: 0, applied: 0, skipped: 1, failed: 0, unknown: 0};
            }
            entries.set(ref, {date, note});
            return {recorded: 1, applied: 1, skipped: 0, failed: 0, unknown: 0};
        },
    };
}

(async () => {
    const CheckinPlugin = loadPluginClass();
    const reports = [];

    /* —— 1. 跨午夜 00:05 批量补记昨日：目标日期、正午锚点、计数/连续/今日零写入。 —— */
    {
        const {plugin, persisted} = makePlugin(CheckinPlugin, makeStore());
        let journalWrites = 0;
        plugin.appendUnderMarkdownSection = async () => { journalWrites += 1; return {ok: true}; };
        plugin.kernelPost = async () => { journalWrites += 1; return {code: 0, data: []}; };
        plugin.historyBatchSelected = new Set([itemWater.id]);
        plugin.historyBatchValues = {[itemWater.id]: "3"};
        const written = await plugin.recordHistoryBatchEntries(YESTERDAY, [{itemId: itemWater.id, value: 3}]);
        assert.equal(written, 1, "backfill after midnight writes exactly one event");
        const backfilled = plugin.store.events[0];
        assert.equal(backfilled.localDate, YESTERDAY, "backfill keeps the explicitly selected yesterday");
        assert.equal(backfilled.occurredAt, new Date(2026, 11, 13, 12).toISOString(), "backfill anchors at local noon of the target day");
        const yesterdayRule = model.evaluateItemRule(plugin.store, itemWater, new Date(2026, 11, 13, 12));
        const todayRule = model.evaluateItemRule(plugin.store, itemWater, new Date(2026, 11, 14, 12));
        assert.equal(yesterdayRule.progress, 3, "yesterday carries the backfilled amount");
        assert.equal(todayRule.progress, 0, "today is untouched by the backfill");
        assert.equal(model.computeEventStreaks(plugin.store, new Date()).get(itemWater.id), 1, "streak counts the backfilled day once");
        assert.equal(await plugin.recordHistoryBatchEntries(TOMORROW, [{itemId: itemWater.id, value: 1}]), 0, "future backfill is rejected");
        assert.equal(plugin.store.events.length, 1, "rejected future backfill writes nothing");
        assert.equal(journalWrites, 0, "diary default-off backfill writes nothing to any journal");
        assert.equal(plugin.pendingLifelogEvents.size, 0, "no pending diary queue is left behind");

        /* 重启：逐条核对计数、连续天数和日期不漂移。 */
        await plugin.persist();
        const restart = makePlugin(CheckinPlugin, model.normalizeStore(JSON.parse(JSON.stringify(persisted["checkin-store"]))), persisted);
        assert.equal(restart.plugin.store.events.length, 1, "restart keeps exactly one backfilled event");
        assert.equal(restart.plugin.store.events[0].localDate, YESTERDAY, "restart keeps the backfilled date");
        assert.equal(model.evaluateItemRule(restart.plugin.store, itemWater, new Date(2026, 11, 13, 12)).progress, 3, "restart keeps yesterday count");
        assert.equal(model.computeEventStreaks(restart.plugin.store, new Date()).get(itemWater.id), 1, "restart keeps the streak");
        reports.push("cross-midnight backfill: date/count/streak stable, diary-off zero writes");
    }

    /* —— 2. 两端离线各记一次：并集不丢、同事件只一份、墓碑收敛。 —— */
    {
        const evtA = makeEvent("evt-end-a", itemRead.id, YESTERDAY, 1, "08:00");
        const evtB = makeEvent("evt-end-b", itemWater.id, TODAY, 2, "09:00");
        const endA = makeStore([evtA]);
        const endB = makeStore([evtB]);
        const merged = model.mergeStores(endA, endB);
        assert.equal(merged.events.length, 2, "both offline records survive the merge exactly once");
        assert.equal(model.getEventsForDay(merged, itemRead.id, new Date(2026, 11, 13, 12)).length, 1, "end A event stays on its own day");
        assert.equal(model.getEventsForDay(merged, itemWater.id, new Date(2026, 11, 14, 12)).length, 1, "end B event stays on its own day");
        assert.equal(model.mergeStores(merged, endA).events.length, 2, "replaying one end does not duplicate the other");
        assert.equal(model.computeEventStreaks(merged, new Date()).get(itemRead.id), 1, "streak for end A");
        assert.equal(model.computeEventStreaks(merged, new Date()).get(itemWater.id), 1, "streak for end B");

        /* 对端撤销：墓碑收敛后该事件消失，另一条保留。 */
        const undoOnB = model.removeEvents(endB, [evtB], `${TODAY}T10:00:00.000Z`);
        const converged = model.mergeStores(merged, undoOnB);
        assert.equal(converged.events.some((event) => event.id === evtB.id), false, "remote undo converges away");
        assert.equal(converged.events.some((event) => event.id === evtA.id), true, "the other end's event is untouched");
        reports.push("two-end offline merge: union once, replay idempotent, tombstone converges");
    }

    /* —— 3. 人脉联动：同联系人同日两个纪念日各一笔；重复触发/撤销重启不多记。 —— */
    {
        const bridge = makeContactsBridge();
        global.window.LvContacts = bridge;
        const occA = makeOccasion("occ-a", "结婚纪念日");
        const occB = makeOccasion("occ-b", "相识纪念日");
        const {plugin} = makePlugin(CheckinPlugin, makeStore());
        plugin.occasionStore = {version: 1, occasions: [occA, occB]};
        plugin.ensureTier2Loaded = async () => {};
        plugin.syncOccasionCompletionToLifelog = async () => {};
        plugin.mirrorSingleOccasionToBook = async () => {};

        assert.equal(await plugin.setOccasionCompleted(occA.id, TODAY, true), true, "complete occasion A");
        await flush();
        assert.equal(bridge.entries.size, 1, "one trigger records one contact interaction");
        assert.match(bridge.calls[0].ref, /^checkin-occasion:occ-a:2026-12-14$/, "interaction carries the occasion identity ref");

        assert.equal(await plugin.setOccasionCompleted(occA.id, TODAY, true), true, "re-completing an already completed occasion is a no-op");
        await flush();
        assert.equal(bridge.calls.length, 1, "no second contact call for an already completed occasion");

        assert.equal(await plugin.setOccasionCompleted(occA.id, TODAY, false), true, "undo occasion A");
        await flush();
        assert.equal(bridge.calls.length, 1, "undo must not add contact interactions");

        /* 重启后再次完成（旧代码在此仍走同一 ref，但同日第二个纪念日会冲突丢失）。 */
        const restart = makePlugin(CheckinPlugin, makeStore());
        restart.plugin.occasionStore = {version: 1, occasions: [makeOccasion("occ-a", "结婚纪念日")]};
        restart.plugin.ensureTier2Loaded = async () => {};
        restart.plugin.syncOccasionCompletionToLifelog = async () => {};
        restart.plugin.mirrorSingleOccasionToBook = async () => {};
        assert.equal(await restart.plugin.setOccasionCompleted("occ-a", TODAY, true), true, "re-complete after restart");
        await flush();
        assert.equal(bridge.entries.size, 1, "restart + re-trigger leaves no extra contact record (skipped by ref)");

        assert.equal(await restart.plugin.setOccasionCompleted(occB.id, TODAY, true), true, "unknown occasion is a no-op on the restarted store");
        assert.equal(bridge.calls.length, 2, "unknown occasion does not reach contacts");
        await flush();
        assert.equal(await plugin.setOccasionCompleted(occB.id, TODAY, true), true, "complete a second occasion for the same person and day");
        await flush();
        assert.equal(bridge.entries.size, 2, "two distinct occasions on the same day keep two records (old default ref collided)");
        assert.ok([...bridge.entries.keys()].includes("checkin-occasion:occ-b:2026-12-14"), "second occasion has its own identity ref");
        delete global.window.LvContacts;
        reports.push("contact linkage: one per occasion/date, repeat+undo+restart idempotent");
    }

    /* —— 4. 外部变更（重连/另一窗口）不得用远端旧快照抹掉本地完成与问候 skip。 —— */
    {
        const localOcc = makeOccasion("occ-local", "结婚纪念日", [TODAY]);
        const remoteOnlyOcc = makeOccasion("occ-remote", "相识纪念日", []);
        const localAction = {id: "occasion:contacts:person-doc-1:2026-12-14", action: "skip", at: `${TODAY}T00:00:00.000Z`};
        const remoteAction = {id: "reminder-remote", action: "snooze", at: `${TODAY}T00:00:30.000Z`, expiresAt: `${TODAY}T02:00:30.000Z`};
        const {plugin, persisted} = makePlugin(CheckinPlugin, makeStore());
        plugin.initializationState = "ready";
        plugin.occasionStore = {version: 1, occasions: [localOcc]};
        plugin.reminderUserActions = [localAction];
        plugin.ensureTier2Loaded = async () => {};
        plugin.reconcileStore = async () => {};
        plugin.withStorageLock = (fn) => fn();
        plugin.collectViewPreferences = () => ({});
        plugin.applyViewPreferences = () => {};
        plugin.persistSuggestionWorkflow = async () => {};
        plugin.viewPreferences = {};
        plugin.lastPersistedPreferences = {};
        plugin.journalCustomTemplates = [];
        plugin.lastPersistedJournalTemplates = [];
        plugin.journalIntegrationPref = {};
        plugin.lastPersistedJournalIntegration = {};
        plugin.analysisHistory = [];
        plugin.auditEntries = [];
        plugin.aiDraftHistory = undefined;
        plugin.wereadIntegration = {};
        persisted["checkin-occasions"] = {version: 1, occasions: [remoteOnlyOcc]};
        persisted["checkin-reminder-actions"] = JSON.stringify({version: 1, actions: [remoteAction]});
        await plugin.onDataChanged();
        const occasionIds = plugin.occasionStore.occasions.map((item) => item.id);
        assert.ok(occasionIds.includes("occ-local"), "onDataChanged keeps the local occasion");
        assert.deepEqual(plugin.occasionStore.occasions.find((item) => item.id === "occ-local").completedDates, [TODAY], "local completion survives a stale remote snapshot");
        assert.ok(occasionIds.includes("occ-remote"), "onDataChanged adopts the remote-only occasion");
        assert.ok(plugin.reminderUserActions.some((action) => action.id === localAction.id), "local greeting skip survives the reload");
        assert.ok(plugin.reminderUserActions.some((action) => action.id === remoteAction.id), "remote reminder action is merged in");
        reports.push("onDataChanged merge: completion + greeting skip survive, remote-only adopted");
    }

    /* —— 5. 日记默认关：实时写入与重启 replay 都零写入。 —— */
    {
        const {plugin} = makePlugin(CheckinPlugin, makeStore());
        let writes = 0;
        plugin.appendUnderMarkdownSection = async () => { writes += 1; return {ok: true}; };
        plugin.kernelPost = async () => { writes += 1; return {code: 0, data: []}; };
        const event = makeEvent("evt-off", itemRead.id, TODAY, 1, "08:00");
        plugin.store = makeStore([event]);
        await plugin.appendLifelogToJournal(itemRead, event);
        await flush();
        assert.equal(writes, 0, "diary default-off realtime hook writes nothing");
        plugin.bypassPendingLoaded = true;
        plugin.restoreBypassPendingState({pendingLifelogEvents: [{item: itemRead, event}]});
        await plugin.replayBypassPendingWrites();
        await flush();
        assert.equal(writes, 0, "restart replay writes nothing while the diary is off");
        assert.equal(plugin.pendingLifelogEvents.size, 0, "disabled replay drains without leaving a pending write");
        reports.push("diary default-off: realtime + restart replay both zero writes");
    }

    global.Date = RealDate;
    console.log(`DK2 check-in reconcile/linkage behavior passed:\n- ${reports.join("\n- ")}`);
    fs.rmSync(outputRoot, {recursive: true, force: true});
})().catch((error) => {
    global.Date = RealDate;
    console.error(error);
    fs.rmSync(outputRoot, {recursive: true, force: true});
    process.exitCode = 1;
});
