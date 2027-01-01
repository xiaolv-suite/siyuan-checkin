require("./helpers/shared-lunar-resolver.cjs");
/* DK1（doc#168 v5）行为回放：撤销保存失败时，待写 LifeLog 必须随打卡记录一起恢复。
   红灯路径：打卡日志写入被人为延迟 → 撤销持久化失败 → 旧代码先取消待写、失败后只还原
   store/撤销 token，日志队列不恢复；重启后打卡在、日记缺行。修复后：失败回滚时重新挂回
   待写队列，重启 replay 仍能补写；第二次撤销成功只移除目标事件行，同日其它条与手写段不变。 */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const Module = require("node:module");
const os = require("node:os");
const path = require("node:path");
const ts = require("typescript");

const root = path.join(__dirname, "..");
const outputRoot = fs.mkdtempSync(path.join(os.tmpdir(), "siyuan-dk1-lifelog-"));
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

const today = model.dateKey(new Date());
const item = model.normalizeItem({
    id: "dk1-item", name: "阅读", icon: "", kind: "binary", target: 1, unit: "次",
    schedule: {type: "daily"}, createdAt: `${today}T00:00:00.000Z`, updatedAt: `${today}T00:00:00.000Z`,
    createdDate: today,
});
const otherItem = model.normalizeItem({
    id: "dk1-other", name: "晨跑", icon: "", kind: "binary", target: 1, unit: "次",
    schedule: {type: "daily"}, createdAt: `${today}T00:00:00.000Z`, updatedAt: `${today}T00:00:00.000Z`,
    createdDate: today,
});
const makeEvent = (id, itemId, time) => ({
    id, itemId, occurredAt: new Date(`${today}T${time}:00`).toISOString(), localDate: today,
    value: 1, unit: "次", kind: "checkin", source: "manual",
});
const makeStore = (events) => model.normalizeStore({
    version: 3, profile: {name: "DK1", avatar: "", bio: ""},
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
    const messages = [];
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
                showMessage: (message) => messages.push(String(message)),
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
        return {CheckinPlugin: mod.default || mod, messages};
    } finally {
        Module.prototype.require = origRequire;
    }
}

function makeJournal(docId = "doc-diary") {
    const blocks = new Map();
    const sqlStatements = [];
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
        sqlStatements,
        gate: undefined,
        create(content, attrs = {}) {
            const id = `block-${++seq}`;
            blocks.set(id, {id, rootId: docId, content, attrs: {...attrs}, updated: Date.now()});
            return id;
        },
        async kernelPost(url, payload = {}) {
            if (url === "/api/query/sql") {
                const stmt = String(payload.stmt || "");
                sqlStatements.push(stmt);
                return {code: 0, data: sql(stmt)};
            }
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
    const persisted = {};
    plugin.loadData = async (key) => key === "checkin-store" ? persisted["checkin-store"] : undefined;
    plugin.saveData = async (key, value) => { persisted[key] = JSON.parse(JSON.stringify(value)); };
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
    return {plugin, persisted};
}

const waitFor = async (predicate, label) => {
    for (let i = 0; i < 200; i += 1) {
        if (predicate()) return;
        await new Promise((resolve) => setTimeout(resolve, 1));
    }
    throw new Error(`timeout waiting for ${label}`);
};

(async () => {
    const {CheckinPlugin} = loadPluginClass();
    const event = makeEvent("evt-dk1-a", item.id, "08:00");
    const token = {eventId: event.id, itemId: item.id, message: "已打卡", progress: 1, target: 1, unit: "次"};

    /* —— 1. 延迟写入 + 撤销保存失败：待写日志必须恢复；重启 replay 后仍能补写。 —— */
    const journal = makeJournal();
    const {plugin, persisted} = makePlugin(CheckinPlugin, journal, makeStore([event]));
    const gate = makeGate();
    journal.gate = gate;
    plugin.recentRecord = token;
    await plugin.appendLifelogToJournal(item, event);
    await gate.startedPromise;
    let failOnce = true;
    plugin.persist = async () => {
        if (failOnce) { failOnce = false; throw new Error("simulated checkin save failure"); }
        await plugin.saveData("checkin-store", plugin.store);
    };

    const undone = await plugin.undoRecentRecord();
    assert.equal(undone, false, "failed undo returns false");
    assert.ok(plugin.store.events.some((entry) => entry.id === event.id), "failed undo restores the check-in event");
    assert.equal(plugin.recentRecord?.eventId, event.id, "failed undo restores the undo token");
    assert.ok(plugin.pendingLifelogEvents.has(event.id), "failed undo restores the pending LifeLog write");
    assert.ok(!plugin.undoneLifelogEventIds.has(event.id), "failed undo clears the undone marker");

    await new Promise((resolve) => setImmediate(resolve));
    const saved = persisted["checkin-bypass-pending"];
    assert.ok(saved && Array.isArray(saved.pendingLifelogEvents), "failed undo persists pending LifeLog state for restart");
    assert.ok(saved.pendingLifelogEvents.some((row) => row.event?.id === event.id), "restart pending state contains the event");

    gate.release();
    await plugin.lifelogQueue;
    await new Promise((resolve) => setImmediate(resolve));
    await plugin.lifelogQueue;
    assert.equal(journal.blocks.size, 1, "exactly one LifeLog block is written after the failed undo");
    assert.equal(journal.blocks.get([...journal.blocks.keys()][0]).attrs["custom-lv-event-id"], event.id, "the block belongs to the still-checked-in event");

    const restartJournal = makeJournal();
    const restart = makePlugin(CheckinPlugin, restartJournal, makeStore([event]));
    restart.plugin.recentRecord = token;
    restart.plugin.restoreBypassPendingState(saved);
    await restart.plugin.replayBypassPendingWrites();
    assert.equal(restartJournal.blocks.size, 1, "restart replay writes the restored pending LifeLog entry");
    assert.equal(restartJournal.blocks.get([...restartJournal.blocks.keys()][0]).attrs["custom-lv-event-id"], event.id, "restart replay keeps the event mapping");

    /* —— 2. 撤销成功：待写日志仍必须取消，不能因修复而补写。 —— */
    const successJournal = makeJournal();
    const successEvent = makeEvent("evt-dk1-success", item.id, "09:00");
    const success = makePlugin(CheckinPlugin, successJournal, makeStore([successEvent]));
    const successGate = makeGate();
    successJournal.gate = successGate;
    success.plugin.recentRecord = {eventId: successEvent.id, itemId: item.id, message: "已打卡", progress: 1, target: 1, unit: "次"};
    await success.plugin.appendLifelogToJournal(item, successEvent);
    await successGate.startedPromise;
    assert.equal(await success.plugin.undoRecentRecord(), true, "successful undo returns true");
    assert.ok(!success.plugin.store.events.some((entry) => entry.id === successEvent.id), "successful undo removes the event");
    successGate.release();
    await success.plugin.lifelogQueue;
    await new Promise((resolve) => setImmediate(resolve));
    await success.plugin.lifelogQueue;
    assert.equal(successJournal.blocks.size, 0, "successful undo leaves no LifeLog block behind");
    assert.ok(!success.plugin.pendingLifelogEvents.has(successEvent.id), "successful undo clears the pending LifeLog entry");

    /* —— 3. 第二次撤销成功：只移除目标项，同日其它条与手写段不变。 —— */
    const journal2 = makeJournal();
    const first = makeEvent("evt-dk1-first", item.id, "08:00");
    const second = makeEvent("evt-dk1-second", item.id, "20:00");
    const foldedId = journal2.create(
        "20:00 阅读：1次（今日累计 2 次）\n",
        {
            "custom-lv-event-id": second.id,
            "custom-lv-checkin-item-id": item.id,
            "custom-lv-checkin-date": today,
            "custom-lv-checkin-val": "2",
            "custom-lv-checkin-folded": "true",
        },
    );
    const handId = journal2.create("- 手写段：今天状态不错\n");
    const {plugin: plugin2, persisted: persisted2} = makePlugin(CheckinPlugin, journal2, makeStore([first, second]));
    plugin2.lifelogPolicy.foldSameItemDaily = true;
    plugin2.recentRecord = {eventId: second.id, itemId: item.id, message: "已打卡", progress: 2, target: 1, unit: "次"};
    let failCount = 0;
    plugin2.persist = async () => {
        failCount += 1;
        if (failCount === 1) throw new Error("simulated first undo save failure");
        await plugin2.saveData("checkin-store", plugin2.store);
    };

    assert.equal(await plugin2.undoRecentRecord(), false, "first undo fails once");
    assert.ok(plugin2.store.events.some((entry) => entry.id === second.id), "first failed undo keeps the target event");
    await plugin2.lifelogQueue;
    await new Promise((resolve) => setImmediate(resolve));
    await plugin2.lifelogQueue;

    assert.equal(await plugin2.undoRecentRecord(), true, "second undo succeeds");
    await plugin2.lifelogQueue;
    await new Promise((resolve) => setImmediate(resolve));
    await plugin2.lifelogQueue;

    assert.ok(!plugin2.store.events.some((entry) => entry.id === second.id), "second undo removes only the target event");
    assert.ok(plugin2.store.events.some((entry) => entry.id === first.id), "same-day other event stays in the store");
    const folded = journal2.blocks.get(foldedId);
    assert.ok(folded, "folded LifeLog block is kept while another event remains");
    assert.match(folded.content, /08:00 阅读：完成/, "folded block is recomputed from the remaining event");
    assert.ok(!folded.content.includes("20:00"), "removed event's line is gone");
    assert.equal(folded.attrs["custom-lv-event-id"], first.id, "folded block points at the remaining event");
    assert.equal(folded.attrs["custom-lv-checkin-val"], "1", "folded aggregate is recomputed");
    assert.ok(
        journal2.sqlStatements.some((stmt) => /SELECT name, value FROM attributes[\s\S]*LIMIT\s+256\b/.test(stmt)),
        "reconcile readBlock attribute query must carry explicit LIMIT 256",
    );
    assert.equal(journal2.blocks.get(handId).content, "- 手写段：今天状态不错\n", "handwritten block is untouched");
    assert.deepEqual(journal2.blocks.get(handId).attrs, {}, "handwritten block has no plugin attributes");
    assert.ok(persisted2["checkin-store"].events.length === 1, "persisted store has exactly one event after the second undo succeeds");

    console.log("DK1 undo/LifeLog behavior passed: failed undo restores pending write, restart replay writes it, second undo removes only its own event and keeps handwriting.");
    fs.rmSync(outputRoot, {recursive: true, force: true});
})().catch((error) => {
    console.error(error);
    fs.rmSync(outputRoot, {recursive: true, force: true});
    process.exitCode = 1;
});
