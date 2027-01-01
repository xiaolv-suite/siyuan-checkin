require("./helpers/shared-lunar-resolver.cjs");
/* DK1（阶段2 实操 A 缺陷1/2）：toast 后极快撤销不得给已墓碑事件留下孤儿日记行。
   红灯路径（修复前）：
   1. 记录后 LifeLog 块已创建，但块属性仍是旁路 fire-and-forget 写入；此时立刻撤销，
      对账按 `custom-lv-event-id` / 项目+日期查询还看不到新块，块失去映射后永久残留。
   2. 撤销失败恢复 pending LifeLog 后，写入成功只清内存队列，`checkin-bypass-pending`
      磁盘仍保存旧事件，重启后反复 replay。
   修复后：写入与块属性/删除串行且幂等；撤销成功必然删除新块，pending 成功即从磁盘清理。 */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const Module = require("node:module");
const os = require("node:os");
const path = require("node:path");
const ts = require("typescript");

const root = path.join(__dirname, "..");
const outputRoot = fs.mkdtempSync(path.join(os.tmpdir(), "siyuan-dk1-fast-undo-"));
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
    id: "dk1-fast-item", name: "早睡", icon: "", kind: "binary", target: 1, unit: "次",
    schedule: {type: "daily"}, createdAt: `${today}T00:00:00.000Z`, updatedAt: `${today}T00:00:00.000Z`,
    createdDate: today,
});
const makeEvent = (id, time) => ({
    id, itemId: item.id, occurredAt: new Date(`${today}T${time}:00`).toISOString(), localDate: today,
    value: 1, unit: "次", kind: "checkin", source: "manual",
});
const makeStore = (events) => model.normalizeStore({
    version: 3, profile: {name: "DK1", avatar: "", bio: ""},
    items: [item], events, eventTombstones: [], itemTombstones: [],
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
    const journal = {
        docId,
        blocks,
        gate: undefined,
        attrGate: undefined,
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
                if (journal.attrGate) {
                    const gate = journal.attrGate;
                    journal.attrGate = undefined;
                    gate.markStarted();
                    await gate.promise;
                }
                const block = blocks.get(payload.id);
                if (!block) return {code: -1};
                Object.assign(block.attrs, payload.attrs);
                block.updated = Date.now();
                return {code: 0};
            }
            return {code: 0, data: {}};
        },
    };
    return journal;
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

const drainQueue = async (plugin) => {
    await plugin.lifelogQueue;
    await new Promise((resolve) => setImmediate(resolve));
    await plugin.lifelogQueue;
    await new Promise((resolve) => setImmediate(resolve));
};

const tokenFor = (event) => ({eventId: event.id, itemId: item.id, message: "已打卡", progress: 1, target: 1, unit: "次"});

(async () => {
    const {CheckinPlugin} = loadPluginClass();

    /* —— 1. 快捷撤销：块已创建、属性写入仍在途；撤销成功后不得留下孤儿行。 —— */
    {
        const event = makeEvent("evt-fast-undo", "08:00");
        const journal = makeJournal();
        const attrGate = makeGate();
        journal.attrGate = attrGate;
        const {plugin, persisted} = makePlugin(CheckinPlugin, journal, makeStore([event]));
        plugin.recentRecord = tokenFor(event);
        await plugin.appendLifelogToJournal(item, event);
        await attrGate.startedPromise;
        assert.equal(journal.blocks.size, 1, "the LifeLog row is created before the undo");
        assert.equal(await plugin.undoRecentRecord(), true, "fast undo succeeds");
        attrGate.release();
        await drainQueue(plugin);
        assert.equal(journal.blocks.size, 0, "fast undo must not leave an orphan LifeLog row");
        assert.ok(!plugin.pendingLifelogEvents.has(event.id), "fast undo clears the pending LifeLog entry");
        // WO-8 同步 churn 修复：空 pending 不再写盘（此前从未持久化非空 pending 时磁盘可保持无该文件）。
        const saved = persisted["checkin-bypass-pending"];
        assert.ok(!saved || (saved.pendingLifelogEvents || []).length === 0, "empty bypass pending must not persist stale pending Lifelog entries");
        assert.deepEqual(saved?.pendingLifelogEvents || [], [], "successful undo clears the on-disk pending LifeLog entry");
    }

    /* —— 2. 撤销失败恢复 pending 后立刻第二次撤销：写入不得复活，磁盘 pending 必须清干净。 —— */
    {
        const event = makeEvent("evt-fast-second", "09:00");
        const journal = makeJournal();
        const appendGate = makeGate();
        const attrGate = makeGate();
        journal.gate = appendGate;
        const {plugin, persisted} = makePlugin(CheckinPlugin, journal, makeStore([event]));
        plugin.recentRecord = tokenFor(event);
        await plugin.appendLifelogToJournal(item, event);
        await appendGate.startedPromise;
        let failOnce = true;
        plugin.persist = async () => {
            if (failOnce) {
                failOnce = false;
                throw new Error("simulated checkin save failure");
            }
            await plugin.saveData("checkin-store", plugin.store);
        };

        assert.equal(await plugin.undoRecentRecord(), false, "the first undo fails once");
        assert.ok(plugin.pendingLifelogEvents.has(event.id), "failed undo restores the pending LifeLog write");
        assert.ok(persisted["checkin-bypass-pending"].pendingLifelogEvents.some((row) => row.event?.id === event.id), "failed undo persists the restored pending write");

        /* 释放写入，等块创建后把属性写入挂起：正是真机上“块已在、属性还没落库”的窗口。 */
        journal.attrGate = attrGate;
        appendGate.release();
        await attrGate.startedPromise;
        assert.equal(await plugin.undoRecentRecord(), true, "the quick second undo succeeds");
        attrGate.release();
        await drainQueue(plugin);

        assert.equal(journal.blocks.size, 0, "the restored write must not survive the quick second undo");
        assert.ok(!plugin.pendingLifelogEvents.has(event.id), "the restored pending entry is cleared after the second undo");
        assert.deepEqual(persisted["checkin-bypass-pending"].pendingLifelogEvents || [], [], "on-disk pending is cleared after the restored write settles");
    }

    /* —— 3. 同一回执被连点两次：第二次不得再写/再删，tombstone 只一份。 —— */
    {
        const event = makeEvent("evt-fast-double-click", "10:00");
        const journal = makeJournal();
        const {plugin} = makePlugin(CheckinPlugin, journal, makeStore([event]));
        plugin.recentRecord = tokenFor(event);
        const first = plugin.undoRecentRecord();
        const second = plugin.undoRecentRecord();
        assert.equal(await second, false, "the duplicate undo call is a no-op");
        assert.equal(await first, true, "the first undo still succeeds");
        await drainQueue(plugin);
        assert.equal(journal.blocks.size, 0, "double-click undo leaves no LifeLog row");
        assert.equal(plugin.store.eventTombstones.filter((row) => row.eventId === event.id).length, 1, "double-click undo records exactly one tombstone");
    }

    console.log("DK1 fast undo behavior passed: orphan-free fast undo, restored pending cleanup, double-click idempotency.");
    fs.rmSync(outputRoot, {recursive: true, force: true});
})().catch((error) => {
    console.error(error);
    fs.rmSync(outputRoot, {recursive: true, force: true});
    process.exitCode = 1;
});
