require("./helpers/shared-lunar-resolver.cjs");
/* DK3（doc#168 v5）固定事件回放：LifeLog 写入队列（取消 / 撤销 / 卸载 / 失败 / 重载）。
   拆分前后运行同一个脚本，逐项比对记录、统计、日记快照与重载补写次数：
   - 记录：store.events 逐条不变；
   - 统计：getProgress / isComplete 与事件计数不变；
   - 日记：写入顺序、块内容、事件属性不变；
   - 重载：pending replay 只补写一次，第二次 replay 不重复写。
   该脚本不引用拆分后的模块，因此可直接在基线 dist 与拆分后 dist 上回放。 */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const Module = require("node:module");
const os = require("node:os");
const path = require("node:path");
const ts = require("typescript");

const root = path.join(__dirname, "..");
const outputRoot = fs.mkdtempSync(path.join(os.tmpdir(), "siyuan-dk3-queue-"));
const transpile = (relative) => {
    const source = fs.readFileSync(path.join(root, "src", relative), "utf8");
    const destination = path.join(outputRoot, relative.replace(/\.ts$/, ".js"));
    fs.mkdirSync(path.dirname(destination), {recursive: true});
    fs.writeFileSync(destination, ts.transpileModule(source, {
        compilerOptions: {target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS},
    }).outputText, "utf8");
};
for (const filename of [
    "date-keys.ts", "record-step.ts", "quota.ts", "rules.ts", "model.ts",
    "domain/habits/types.ts", "domain/habits/store-index.ts", "domain/habits/completion.ts",
    "domain/habits/streaks.ts", "domain/habits/saturation.ts",
]) transpile(filename);
const model = require(path.join(outputRoot, "model.js"));

const now = new Date();
const today = model.dateKey(now);
const day = new Date(now.getFullYear(), now.getMonth(), now.getDate());
const item = model.normalizeItem({
    id: "dk3-item-a", name: "阅读", icon: "", kind: "binary", target: 1, unit: "次",
    schedule: {type: "daily"}, createdAt: `${today}T00:00:00.000Z`, updatedAt: `${today}T00:00:00.000Z`,
    createdDate: today,
});
const otherItem = model.normalizeItem({
    id: "dk3-item-b", name: "晨跑", icon: "", kind: "count", target: 2, unit: "次",
    schedule: {type: "daily"}, createdAt: `${today}T00:00:00.000Z`, updatedAt: `${today}T00:00:00.000Z`,
    createdDate: today,
});
const makeEvent = (id, itemId, time, value) => ({
    id, itemId, occurredAt: new Date(`${today}T${time}:00`).toISOString(), localDate: today,
    value, unit: "次", kind: "checkin", source: "manual",
});
const e1 = makeEvent("dk3-e1", item.id, "08:00", 1);
const e2 = makeEvent("dk3-e2", item.id, "08:30", 1);
const e3 = makeEvent("dk3-e3", item.id, "09:00", 1);
const e4 = makeEvent("dk3-e4", item.id, "09:30", 1);
const e6 = makeEvent("dk3-e6", otherItem.id, "10:30", 1);
const e7 = makeEvent("dk3-e7", otherItem.id, "11:00", 1);
const e8 = makeEvent("dk3-e8", item.id, "12:00", 1);
const e9 = makeEvent("dk3-e9", item.id, "12:30", 1);
const e10 = makeEvent("dk3-e10", item.id, "13:00", 1);
const makeStore = (events) => model.normalizeStore({
    version: 3, profile: {name: "DK3", avatar: "", bio: ""},
    items: [item, otherItem], events, eventTombstones: [], itemTombstones: [],
});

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
                contains: () => false, focus: () => {},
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

function makeJournal(docId = "doc-diary") {
    const blocks = new Map();
    let seq = 0;
    const esc = (value) => String(value).replace(/'/g, "''");
    const unesc = (value) => String(value).replace(/''/g, "'");
    const sql = (stmt) => {
        if (/SELECT name, value FROM attributes/.test(stmt)) {
            const id = unesc((stmt.match(/block_id = '([^']*)'/) || [])[1] || "");
            const block = blocks.get(id);
            return block ? Object.entries(block.attrs).map(([name, value]) => ({name, value})) : [];
        }
        if (/SELECT content FROM blocks/.test(stmt)) {
            const id = unesc((stmt.match(/WHERE id = '([^']*)'/) || [])[1] || "");
            const block = blocks.get(id);
            return block ? [{content: block.content}] : [];
        }
        if (/SELECT id FROM blocks WHERE id =/.test(stmt)) {
            const id = unesc((stmt.match(/WHERE id = '([^']*)'/) || [])[1] || "");
            return blocks.has(id) ? [{id}] : [];
        }
        if (stmt.includes("a.name = 'custom-lv-event-id'")) {
            const eventId = unesc((stmt.match(/a\.value = '([^']*)'/) || [])[1] || "");
            return [...blocks.values()].filter((block) => block.attrs["custom-lv-event-id"] === eventId).map((block) => ({id: block.id}));
        }
        if (stmt.includes("custom-lv-checkin-item-id")) {
            const itemId = unesc((stmt.match(/a1\.value = '([^']*)'/) || [])[1] || "");
            const date = unesc((stmt.match(/a2\.value = '([^']*)'/) || [])[1] || "");
            return [...blocks.values()]
                .filter((block) => block.attrs["custom-lv-checkin-item-id"] === itemId && block.attrs["custom-lv-checkin-date"] === date)
                .sort((left, right) => right.updated - left.updated)
                .map((block) => ({id: block.id}));
        }
        return [];
    };
    return {
        docId,
        blocks,
        gate: undefined,
        create(content, attrs = {}) {
            const id = `block-${++seq}`;
            blocks.set(id, {id, rootId: docId, content, attrs: {...attrs}, updated: Date.now()});
            return id;
        },
        async kernelPost(url, payload = {}) {
            if (url === "/api/query/sql") return {code: 0, data: sql(String(payload.stmt || ""))};
            if (url === "/api/block/updateBlock") {
                const block = blocks.get(payload.id);
                if (!block) return {code: -1};
                block.content = payload.data;
                block.updated = Date.now();
                return {code: 0};
            }
            if (url === "/api/block/deleteBlock") {
                blocks.delete(payload.id);
                return {code: 0};
            }
            if (url === "/api/attr/setBlockAttrs") {
                const block = blocks.get(payload.id);
                if (!block) return {code: -1};
                Object.assign(block.attrs, payload.attrs);
                block.updated = Date.now();
                return {code: 0};
            }
            return {code: 0, data: {}};
        },
    };
}

function makeGate() {
    let release;
    let started;
    const promise = new Promise((resolve) => { release = resolve; });
    const startedPromise = new Promise((resolve) => { started = resolve; });
    return {promise, startedPromise, markStarted: started, release};
}

function makePlugin(CheckinPlugin, journal, store) {
    const plugin = new CheckinPlugin();
    plugin.initializationState = "idle";
    plugin.storageReady = true;
    plugin.acceptingOperations = true;
    plugin.disposed = false;
    plugin.disposing = false;
    plugin.store = store;
    plugin.lastPersistedStore = model.normalizeStore(JSON.parse(JSON.stringify(store)));
    plugin.loadData = async () => undefined;
    plugin.saveData = async () => {};
    plugin.persist = async () => { await plugin.saveData("checkin-store", plugin.store); };
    plugin.invalidateSummary = () => {};
    plugin.renderBackgroundUpdate = () => {};
    plugin.render = () => {};
    plugin.broadcast = () => {};
    plugin.syncRecentRecordToast = () => {};
    plugin.setRecentRecord = function (record) { this.recentRecord = record; };
    plugin.scheduleAuditPersist = () => {};
    plugin.resolveJournalTarget = async () => ({docId: journal.docId, docName: "日记"});
    plugin.lifelogJournal = {enabled: true, includeSkip: true, sectionHeader: "今日打卡"};
    plugin.lifelogPolicy = {mode: "realtime", foldSameItemDaily: false, coalesceMs: 0, maxDailyEntries: 100};
    plugin.recentLifelogBlocks = new Map();
    plugin.recentItemLifelogBlocks = new Map();
    plugin.lifelogDailyWriteCount = {date: today, count: 0};
    plugin.lifelogDailyQuotaLoaded = true;
    plugin.kernelPost = journal.kernelPost;
    plugin.appendUnderMarkdownSection = async (docId, _header, markdown) => {
        if (journal.gate) {
            const gate = journal.gate;
            journal.gate = undefined;
            gate.markStarted();
            await gate.promise;
        }
        return {parentID: docId, createdBlockId: journal.create(markdown), ok: true};
    };
    return {plugin};
}

const drainQueue = async (plugin) => {
    await plugin.lifelogQueue;
    await new Promise((resolve) => setImmediate(resolve));
    await plugin.lifelogQueue;
};

const journalSnapshot = (journal) => [...journal.blocks.values()].map((block) => ({
    content: block.content,
    eventId: block.attrs["custom-lv-event-id"] || "",
    itemId: block.attrs["custom-lv-checkin-item-id"] || "",
    date: block.attrs["custom-lv-checkin-date"] || "",
}));

(async () => {
    const CheckinPlugin = loadPluginClass();
    const journal = makeJournal();
    const {plugin} = makePlugin(CheckinPlugin, journal, makeStore([e1, e2, e3, e4, e6, e7]));

    /* 1. 首条写入被人为挂起，后续事件依次入队：取消 / 撤销 / 失败分支都在队列内验证。 */
    const gate = makeGate();
    journal.gate = gate;
    await plugin.appendLifelogToJournal(item, e1);
    await gate.startedPromise;
    await plugin.appendLifelogToJournal(item, e2);
    await plugin.appendLifelogToJournal(item, e3);
    await plugin.appendLifelogToJournal(item, e4);
    await plugin.appendLifelogToJournal(otherItem, e6);
    await plugin.appendLifelogToJournal(otherItem, e7);
    plugin.pendingLifelogEvents.get(e3.id).cancelled = true;
    plugin.undoneLifelogEventIds.add(e4.id);
    const execute = plugin.executeLifelogAppend.bind(plugin);
    plugin.executeLifelogAppend = async (targetItem, event) => {
        if (event.id === e6.id) throw new Error("simulated lifelog write failure");
        return execute(targetItem, event);
    };
    gate.release();
    await drainQueue(plugin);

    const afterQueue = {
        records: plugin.store.events.map((event) => ({id: event.id, itemId: event.itemId, localDate: event.localDate, value: event.value})),
        stats: {
            progressA: model.getProgress(plugin.store, item, day),
            progressB: model.getProgress(plugin.store, otherItem, day),
            completeA: model.isComplete(plugin.store, item, day),
            completeB: model.isComplete(plugin.store, otherItem, day),
            countA: model.getEventsForDay(plugin.store, item.id, day).length,
            countB: model.getEventsForDay(plugin.store, otherItem.id, day).length,
        },
        journal: journalSnapshot(journal),
        pending: [...plugin.pendingLifelogEvents.keys()].sort(),
        undone: [...plugin.undoneLifelogEventIds].sort(),
    };

    assert.deepEqual(afterQueue.records.map((event) => event.id), [e1.id, e2.id, e3.id, e4.id, e6.id, e7.id], "records stay unchanged by the write queue");
    assert.deepEqual(afterQueue.stats, {progressA: 4, progressB: 2, completeA: true, completeB: true, countA: 4, countB: 2}, "stats snapshot is deterministic");
    assert.deepEqual(afterQueue.journal.map((block) => block.eventId), [e1.id, e2.id, e7.id], "queue keeps order and skips cancelled/undone/failed writes");
    assert.deepEqual(afterQueue.pending, [], "queue clears every pending entry");
    assert.deepEqual(afterQueue.undone, [], "queue clears the undone marker it consumes");
    assert.equal(afterQueue.journal.find((block) => block.eventId === e7.id).itemId, otherItem.id, "kept block maps to its item");

    /* 2. 卸载闸门：先入队、轮到执行前进入 disposed，队列不得再写。 */
    const stopJournal = makeJournal();
    const {plugin: stopping} = makePlugin(CheckinPlugin, stopJournal, makeStore([e8]));
    const stopGate = makeGate();
    stopJournal.gate = stopGate;
    await stopping.appendLifelogToJournal(item, e8);
    await stopGate.startedPromise;
    await stopping.appendLifelogToJournal(item, e9);
    stopping.disposed = true;
    stopGate.release();
    await drainQueue(stopping);
    stopping.disposed = false;
    assert.deepEqual(journalSnapshot(stopJournal).map((block) => block.eventId), [e8.id], "disposed plugin skips queued writes");
    assert.deepEqual([...stopping.pendingLifelogEvents.keys()], [], "disposed queue clears pending state");

    /* 3. 重载 replay：同一 pending 只补写一次，第二次 replay 不重复写。 */
    const restartJournal = makeJournal();
    const {plugin: restart} = makePlugin(CheckinPlugin, restartJournal, makeStore([e10]));
    restart.restoreBypassPendingState({diaryZonePending: [], pendingLifelogEvents: [{item, event: e10}]});
    await restart.replayBypassPendingWrites();
    await drainQueue(restart);
    const afterFirstReplay = journalSnapshot(restartJournal);
    await restart.replayBypassPendingWrites();
    await drainQueue(restart);
    const afterSecondReplay = journalSnapshot(restartJournal);
    assert.deepEqual(afterFirstReplay.map((block) => block.eventId), [e10.id], "restart replay writes the pending entry once");
    assert.deepEqual(afterSecondReplay, afterFirstReplay, "second restart replay does not duplicate the diary entry");
    assert.deepEqual([...restart.pendingLifelogEvents.keys()], [], "restart replay clears pending state");

    const snapshot = {afterQueue, stop: journalSnapshot(stopJournal), restart: afterFirstReplay};
    console.log(`DK3 replay snapshot ${JSON.stringify(snapshot)}`);
    console.log("DK3 LifeLog queue replay passed: order/cancel/undo/dispose/failure/restart are identical and deterministic.");
    fs.rmSync(outputRoot, {recursive: true, force: true});
})().catch((error) => {
    console.error(error);
    fs.rmSync(outputRoot, {recursive: true, force: true});
    process.exitCode = 1;
});
