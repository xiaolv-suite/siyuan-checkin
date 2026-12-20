const assert = require("node:assert/strict");
const fs = require("node:fs");
const Module = require("node:module");
const os = require("node:os");
const path = require("node:path");
const ts = require("typescript");

const root = path.join(__dirname, "..");
const read = (...parts) => fs.readFileSync(path.join(root, ...parts), "utf8");

function loadTs(relPath, extraDeps = {}) {
    const cache = new Map();
    const compile = (absPath) => {
        if (cache.has(absPath)) return cache.get(absPath).exports;
        const mod = { exports: {} };
        cache.set(absPath, mod);
        const src = fs.readFileSync(absPath, "utf8");
        const out = ts.transpileModule(src, {
            compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
        }).outputText;
        const localReq = (id) => {
            if (extraDeps[id]) return extraDeps[id];
            if (id.startsWith(".")) {
                const base = path.resolve(path.dirname(absPath), id);
                const candidate = fs.existsSync(`${base}.ts`) ? `${base}.ts` : base;
                return compile(candidate);
            }
            return require(id);
        };
        new Function("require", "module", "exports", out)(localReq, mod, mod.exports);
        return mod.exports;
    };
    return compile(path.join(root, relPath));
}

function setupPluginGlobals() {
    if (!global.window) global.window = global;
    if (!global.document) {
        const capturedDomText = [];
        global.__capturedDomText = capturedDomText;
        const makeMockEl = () => {
            let _inner = "";
            let _text = "";
            const el = {
                style: {},
                dataset: {},
                children: [],
                classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
                set innerHTML(v) { _inner = String(v); capturedDomText.push(_inner); },
                get innerHTML() { return _inner; },
                set textContent(v) { _text = String(v); capturedDomText.push(_text); },
                get textContent() { return _text; },
                setAttribute() {},
                getAttribute() { return null; },
                removeAttribute() {},
                appendChild(child) { this.children.push(child); return child; },
                insertAdjacentHTML(_p, html) { capturedDomText.push(String(html)); },
                remove() {},
                addEventListener() {},
                removeEventListener() {},
                querySelector: () => null,
                querySelectorAll: () => [],
                closest: () => null,
                contains: () => false,
                focus: () => {},
            };
            return el;
        };
        global.document = {
            hidden: false,
            visibilityState: "visible",
            body: makeMockEl(),
            documentElement: makeMockEl(),
            head: makeMockEl(),
            querySelector: () => null,
            querySelectorAll: () => [],
            getElementById: () => null,
            addEventListener: () => {},
            removeEventListener: () => {},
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
    if (!global.MutationObserver) {
        global.MutationObserver = class {
            observe() {}
            disconnect() {}
        };
    }
    if (!global.matchMedia) {
        global.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
    }
}

function loadCheckinPluginClass() {
    setupPluginGlobals();
    const dialogsOpened = [];
    const messages = [];
    const origRequire = Module.prototype.require;
    Module.prototype.require = function (id) {
        if (id === "siyuan") {
            class MockDialog {
                constructor(opts) {
                    this.opts = opts;
                    dialogsOpened.push(opts);
                    this.element = {
                        querySelector: () => null,
                        querySelectorAll: () => [],
                        addEventListener: () => {},
                    };
                }
                destroy() {}
            }
            return {
                Plugin: class {
                    constructor() {
                        this.name = "siyuan-checkin";
                        this.data = {};
                        this.eventBus = { on() {}, off() {} };
                    }
                    addTopBar() { return { addEventListener() {} }; }
                    addTab() {}
                    addDock() {}
                    addCommand() {}
                    addIcons() {}
                    addStatusBar() {}
                    registerSlashCommand() {}
                    async loadData() { return null; }
                    async saveData() {}
                },
                Dialog: MockDialog,
                Menu: class { addItem() {} open() {} },
                showMessage: (msg) => { messages.push(String(msg)); },
                getFrontend: () => "desktop",
                fetchPost: (_url, _body, cb) => cb?.({ code: 0, data: [] }),
                fetchSyncPost: async () => ({ code: 0, data: [] }),
                openTab: async () => {},
                openMobileFileById: async () => {},
                saveExportFile: async () => ({ status: "success" }),
            };
        }
        return origRequire.apply(this, arguments);
    };
    try {
        const mod = require(path.join(root, "dist", "index.js"));
        return { CheckinPlugin: mod.default || mod, dialogsOpened, messages };
    } finally {
        Module.prototype.require = origRequire;
    }
}

(async () => {
    const model = loadTs("src/model.ts");
    const batch = loadTs("src/features/batch-backfill.ts");
    const scanCursor = loadTs("src/features/scan-cursor.ts");
    const streakRepair = loadTs("src/features/streak-repair.ts");
    const report = loadTs("src/features/report.ts");
    const shared = loadTs("src/shared.ts");
    const { CheckinPlugin, dialogsOpened, messages } = loadCheckinPluginClass();

    const makeReadyPlugin = () => {
        const plugin = new CheckinPlugin();
        plugin.initializationState = "ready";
        plugin.storageReady = true;
        plugin.acceptingOperations = true;
        plugin.disposed = false;
        plugin.disposing = false;
        const persisted = {};
        plugin.loadData = async (name) => persisted[name] ?? null;
        plugin.saveData = async (name, val) => { persisted[name] = JSON.parse(JSON.stringify(val)); };
        plugin.persist = async () => { await plugin.saveData("checkin-store", plugin.store); };
        plugin.persistOccasions = async (val) => { await plugin.saveData("checkin-occasions", val); };
        plugin.invalidateSummary = () => {};
        plugin.renderBackgroundUpdate = () => {};
        plugin.render = () => {};
        plugin.broadcast = () => {};
        plugin.refreshLaunchpadBadge = () => {};
        plugin.writebackNoteAnchor = async () => {};
        plugin.writeSummaryResidentForDate = async () => {};
        plugin.lastPersistedStore = plugin.cloneStore(plugin.store);
        return { plugin, persisted };
    };

    // =========================================================================
    // 1. P1-R9-CHECKIN-1a: 矩阵补卡（纯清空落盘+墓碑、数值按 target、排除 atMost、归档拦截、无死锁）
    // =========================================================================
    {
        const numericItem = model.normalizeItem({
            id: "num-1",
            name: "阅读",
            kind: "duration",
            target: 30,
            unit: "分钟",
            recordStep: 10,
            schedule: { type: "daily" },
            createdAt: "2026-10-01T00:00:00.000Z",
            updatedAt: "2026-10-01T00:00:00.000Z",
            createdDate: "2026-10-01",
        });
        const atMostItem = model.normalizeItem({
            id: "limit-1",
            name: "戒奶茶",
            kind: "binary",
            target: 1,
            unit: "次",
            direction: "atMost",
            schedule: { type: "daily" },
            createdAt: "2026-10-01T00:00:00.000Z",
            updatedAt: "2026-10-01T00:00:00.000Z",
            createdDate: "2026-10-01",
        });
        const archivedItem = model.normalizeItem({
            id: "arch-1",
            name: "已归档",
            kind: "binary",
            target: 1,
            unit: "次",
            archived: true,
            schedule: { type: "daily" },
            createdAt: "2026-10-01T00:00:00.000Z",
            updatedAt: "2026-10-01T00:00:00.000Z",
            createdDate: "2026-10-01",
        });
        let store = model.createDefaultStore();
        store.items = [numericItem, atMostItem, archivedItem];
        store.events = [{
            id: "ev-clear-1",
            itemId: "num-1",
            occurredAt: "2026-11-10T12:00:00.000Z",
            localDate: "2026-11-10",
            value: 30,
            unit: "分钟",
            source: "manual",
        }];

        // 纯函数：数值按 target=30 记完成
        const numDays = batch.buildMatrixMonthCalendar(store, numericItem, 2026, 10, new Map([["2026-11-11", "done"]]), "2026-11-25");
        const numPlan = batch.planMatrixBatchCommit(store, numericItem, numDays);
        assert.equal(numPlan.toAddCheckins[0].value, 30, "数值习惯矩阵补卡应按 target=30 记完成");

        // 纯函数：atMost 排除
        const limitDays = batch.buildMatrixMonthCalendar(store, atMostItem, 2026, 10, new Map([["2026-11-11", "done"]]), "2026-11-25");
        assert.equal(limitDays[0].atMost, true);
        assert.equal(limitDays[0].scheduled, false);
        assert.equal(batch.planMatrixBatchCommit(store, atMostItem, limitDays).changedCount, 0, "atMost 习惯不得进入矩阵补卡");

        // 宿主行为：纯清空必须落盘并写墓碑；数值补卡达成 complete；归档拦截提示
        const { plugin, persisted } = makeReadyPlugin();
        plugin.store = store;
        plugin.lastPersistedStore = plugin.cloneStore(store);
        await plugin.saveData("checkin-store", plugin.store);

        const removedCount = await plugin.recordMatrixBackfill("num-1", new Map([["2026-11-10", "empty"]]));
        assert.equal(removedCount, 1, "纯清空应返回变更天数 1");
        assert.equal(plugin.store.events.length, 0, "纯清空必须从 store 移除事件");
        assert.equal(persisted["checkin-store"].events.length, 0, "纯清空必须真正落盘");
        assert.ok(plugin.store.eventTombstones.some((tb) => tb.eventId === "ev-clear-1"), "纯清空必须走 removeEvents() 写入墓碑");

        const doneCount = await plugin.recordMatrixBackfill("num-1", new Map([["2026-11-12", "done"]]));
        assert.equal(doneCount, 1);
        assert.equal(model.isComplete(plugin.store, numericItem, new Date(2026, 10, 12, 12)), true, "数值矩阵补卡后必须达成 complete");

        global.__capturedDomText.length = 0;
        const archCount = await plugin.recordMatrixBackfill("arch-1", new Map([["2026-11-12", "done"]]));
        assert.equal(archCount, 0, "已归档项必须拦截");
        assert.ok(global.__capturedDomText.some((m) => /归档/.test(m)), `已归档项拦截必须给用户明确提示, got: ${JSON.stringify(global.__capturedDomText)}`);

        // bind-page-navigation 不再双重 enqueueMutation 死锁
        const bindNavSrc = read("src", "render", "bind-page-navigation.ts");
        assert.doesNotMatch(bindNavSrc, /recordMatrixBackfill[\s\S]{0,400}host\.enqueueMutation\(runner\)/, "矩阵提交不得外层再套 host.enqueueMutation 造成死锁");
    }

    // =========================================================================
    // 2. P1-R9-CHECKIN-1b: 今日卡片微反思 data-event-id + 二值直写 + 日记双写竞态
    // =========================================================================
    {
        const fragments = loadTs("src/render/fragments.ts", {
            "../ui/icons": { uiIcon: () => "<svg/>" },
            "./lv-notice-kit": { lvActivity: { subscribe: () => () => {} } },
        });
        const binItem = model.normalizeItem({
            id: "bin-1",
            name: "早起",
            kind: "binary",
            target: 1,
            unit: "次",
            schedule: { type: "daily" },
            createdAt: "2026-10-01T00:00:00.000Z",
            updatedAt: "2026-10-01T00:00:00.000Z",
            createdDate: "2026-10-01",
        });
        const today = new Date();
        const todayKey = model.dateKey(today);
        let store = model.createDefaultStore();
        store.items = [binItem];
        store.events = [{
            id: "ev-today-bin",
            itemId: "bin-1",
            occurredAt: `${todayKey}T07:30:00.000Z`,
            localDate: todayKey,
            value: 1,
            unit: "次",
            source: "manual",
        }];
        const cardHtml = fragments.renderItemView(binItem, today, {
            store,
            bulkMode: false,
            bulkSelected: new Set(),
            currentStreaks: new Map([["bin-1", 1]]),
            streakFreezePeriods: [],
            expandedExactEntries: [],
            todaySortMode: "manual",
            pendingAttachments: new Map(),
        });
        assert.match(cardHtml, /data-action="micro-reflection"[^>]*data-event-id="ev-today-bin"/, "今日卡片已完成项目💭按钮必须携带 data-event-id");

        // openMicroReflection 即使未传 eventId，对已完成二值习惯也必须走 updateEventReflection 不撞去重丢稿
        const { plugin } = makeReadyPlugin();
        plugin.store = store;
        plugin.lastPersistedStore = plugin.cloneStore(store);
        dialogsOpened.length = 0;
        let updatedEventArgs = null;
        plugin.updateEventReflection = async (...args) => { updatedEventArgs = args; return true; };
        plugin.openMicroReflection("bin-1", undefined);
        assert.equal(dialogsOpened.length, 1, "openMicroReflection 应打开对话框");
        // Verify index.ts wires binary fallback + skipLifelogAppend + lifelogQueue serialization
        const indexSrc = read("src", "index.ts");
        assert.match(indexSrc, /if \(!event && revision\.kind === "binary"\)[\s\S]*?event = getEventsForDay/, "openMicroReflection 缺省 eventId 时必须兜底解析今日二值事件");
        assert.match(indexSrc, /\{skipLifelogAppend:\s*writebackToDailyNote\}/, "未打卡微反思回写必须跳过重复 appendLifelogToJournal 消除双写竞态");
        assert.match(indexSrc, /writeMicroReflectionToDailyNote[\s\S]*?this\.lifelogQueue\.then\(executeWriteback/, "writeMicroReflectionToDailyNote 必须串行入 lifelogQueue");
        assert.equal(updatedEventArgs, null);
    }

    // =========================================================================
    // 3. P1-R9-CHECKIN-1c: PNG 导出逐字节 Uint8Array 无损（不走 UTF-8 重编码）
    // =========================================================================
    {
        const capturedBlobs = [];
        const capturedFiles = [];
        const OrigBlob = global.Blob;
        const OrigFile = global.File;
        const OrigFormData = global.FormData;
        const origCreateObjectURL = global.URL.createObjectURL;
        const origRevokeObjectURL = global.URL.revokeObjectURL;
        global.Blob = class MockBlob {
            constructor(parts, opts) { this.parts = parts; this.type = opts?.type; capturedBlobs.push(this); }
        };
        global.File = class MockFile {
            constructor(parts, name, opts) { this.parts = parts; this.name = name; this.type = opts?.type; capturedFiles.push(this); }
        };
        global.FormData = class MockFormData {
            constructor() { this.map = new Map(); }
            set(k, v) { this.map.set(k, v); }
        };
        global.URL.createObjectURL = () => "blob:mock-png";
        global.URL.revokeObjectURL = () => {};
        const origCreateEl = global.document.createElement;
        global.document.createElement = (tag) => {
            if (tag === "a") return { click() {}, href: "", download: "" };
            return origCreateEl(tag);
        };
        try {
            const downloadMod = loadTs("src/download.ts", {
                siyuan: { fetchPost: (_u, _f, cb) => cb({ code: 0 }), saveExportFile: async () => ({ status: "success" }) },
            });
            const pngBytes = new Uint8Array([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0xFF, 0x80]);
            await downloadMod.saveGeneratedFile({ fileName: "share.png", content: pngBytes, mime: "image/png" });
            assert.equal(capturedBlobs.length, 1);
            assert.ok(capturedBlobs[0].parts[0] instanceof Uint8Array, "PNG Blob part 必须保持为 Uint8Array");
            assert.deepEqual([...capturedBlobs[0].parts[0]], [...pngBytes], "PNG 头 0x89 0x50 0x4E 0x47 及高字节不得被 UTF-8 破坏");
        } finally {
            global.Blob = OrigBlob;
            global.File = OrigFile;
            global.FormData = OrigFormData;
            global.URL.createObjectURL = origCreateObjectURL;
            global.URL.revokeObjectURL = origRevokeObjectURL;
            global.document.createElement = origCreateEl;
        }
        const indexSrc = read("src", "index.ts");
        assert.match(indexSrc, /const bytes = new Uint8Array\(binary\.length\);[\s\S]*?bytes\[i\] = binary\.charCodeAt\(i\);[\s\S]*?content: bytes/, "downloadShareCard 必须逐字节转换 Uint8Array");
    }

    // =========================================================================
    // 4. P1-R9-CHECKIN-2a: 跨月 1 日救赎配额一致 + 数值达标 + currentCalendarDate()
    // =========================================================================
    {
        const { plugin, persisted } = makeReadyPlugin();
        const numItem = model.normalizeItem({
            id: "repair-num",
            name: "深蹲",
            kind: "count",
            target: 30,
            unit: "个",
            recordStep: 10,
            schedule: { type: "daily" },
            createdAt: "2026-10-01T00:00:00.000Z",
            updatedAt: "2026-10-01T00:00:00.000Z",
            createdDate: "2026-10-01",
        });
        const now = shared.currentCalendarDate();
        const todayKey = model.dateKey(now);
        const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 12);
        const yesterdayKey = model.dateKey(yesterday);
        const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 15, 12);
        const lastMonthPrefix = model.dateKey(lastMonth).slice(0, 7);
        plugin.store = model.normalizeStore({
            version: 3,
            items: [numItem],
            events: [
                { id: "prev-r1", itemId: "repair-num", localDate: `${lastMonthPrefix}-05`, occurredAt: `${lastMonthPrefix}-05T12:00:00.000Z`, value: 30, unit: "个", source: "manual", repair: true },
                { id: "prev-r2", itemId: "repair-num", localDate: `${lastMonthPrefix}-10`, occurredAt: `${lastMonthPrefix}-10T12:00:00.000Z`, value: 30, unit: "个", source: "manual", repair: true },
            ],
        });
        plugin.lastPersistedStore = plugin.cloneStore(plugin.store);
        await plugin.saveData("checkin-store", plugin.store);

        const ok = await plugin.repairStreak("repair-num", "补记昨日", yesterdayKey);
        assert.equal(ok, true, "跨月补卡（即使上月已满 2 次）不得误查上月配额导致失败");
        assert.equal(model.isComplete(plugin.store, numItem, yesterday), true, "数值习惯救赎补卡必须补足 target=30 达成 complete");
        assert.equal(persisted["checkin-store"].events.find((e) => e.localDate === yesterdayKey)?.value, 30);

        const indexSrc = read("src", "index.ts");
        assert.match(indexSrc, /repairStreak[\s\S]*?const monthPrefix = dateKey\(now\)\.slice\(0, 7\)/, "repairStreak 必须以当月口径校验配额");
        assert.match(indexSrc, /openStreakRepairConfirm[\s\S]*?const now = currentCalendarDate\(\)/, "openStreakRepairConfirm 必须使用 currentCalendarDate()");
    }

    // =========================================================================
    // 5. P1-R9-CHECKIN-2b: 移动端左滑防未来日/假成功
    // =========================================================================
    {
        const { plugin } = makeReadyPlugin();
        const binItem = model.normalizeItem({
            id: "future-guard",
            name: "早睡",
            kind: "binary",
            target: 1,
            unit: "次",
            schedule: { type: "daily" },
            createdAt: "2026-10-01T00:00:00.000Z",
            updatedAt: "2026-10-01T00:00:00.000Z",
            createdDate: "2026-10-01",
        });
        plugin.store = model.normalizeStore({ version: 3, items: [binItem], events: [] });
        plugin.lastPersistedStore = plugin.cloneStore(plugin.store);
        const now = shared.currentCalendarDate();
        const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 12);
        const tomorrowKey = model.dateKey(tomorrow);
        const res = await plugin.recordEvent(
            binItem,
            1,
            { localDate: tomorrowKey, occurredAt: `${tomorrowKey}T12:00:00.000Z` },
            plugin.revisionFingerprint(binItem, tomorrow),
        );
        assert.equal(res, undefined, "recordEvent 必须拒绝未来日期");

        const bindTodaySrc = read("src", "render", "bind-today.ts");
        assert.match(bindTodaySrc, /if \(cleanDate > todayKey\) \{[\s\S]*?return;\s*\}/, "移动端左滑必须拦截未来日期");
        assert.match(bindTodaySrc, /const recorded = await host\.enqueueMutation\([\s\S]*?if \(!recorded\) return;/, "移动端左滑仅在 recordEvent 真实成功时才弹绿色成功胶囊");
    }

    // =========================================================================
    // 6. P1-R9-CHECKIN-2c: 叶归游标跨日健壮性
    // =========================================================================
    {
        // 6.1 commitContinuousCursorPrefix: 跨日旧块失败不在 rows 中时，短页仍应复位 ""
        const resetCursor = scanCursor.commitContinuousCursorPrefix({
            rows: [
                { id: "20261125-blk0001", root_id: "doc-today" },
                { id: "20261125-blk0002", root_id: "doc-today" },
            ],
            previousCursor: "20261125-blk0000",
            scanCursor: "",
            rowId: (r) => r.id,
            rowGroupId: (r) => r.root_id,
            failedRowIds: new Set(["20261124-old0001"]),
        });
        assert.equal(resetCursor, "", "跨日旧块失败不在当前扫描窗口时，今日短页必须复位游标为空串");

        // 6.2 真实 ingestYeguif 测试：跨日旧块失败不阻断今日游标复位 + >40 文档不被误删 + 多文档交错续读不漏记
        const yeguifAdapter = loadTs("src/features/yeguif-adapter.ts");
        const ingestReport = loadTs("src/features/source-ingest-report.ts");
        const sourceFile = ts.createSourceFile("index.ts", read("src", "index.ts"), ts.ScriptTarget.Latest, true);
        const pluginClassNode = sourceFile.statements.find((s) => ts.isClassDeclaration(s));
        const ingestMethodText = pluginClassNode.members.find((m) => m.name?.getText(sourceFile) === "ingestYeguif").getText(sourceFile);
        const compiledIngest = ts.transpileModule(`class YeguifIngestHarness {${ingestMethodText}}\nmodule.exports = YeguifIngestHarness;`, {
            compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
        }).outputText;
        const ingestMod = { exports: {} };
        const ingestDeps = {
            ...model,
            ...yeguifAdapter,
            ...scanCursor,
            ...ingestReport,
            ...shared,
            YEGUIF_MAX_BLOCKS: yeguifAdapter.YEGUIF_MAX_BLOCKS,
            SOURCE_SCAN_MAX_PAGES: scanCursor.SOURCE_SCAN_MAX_PAGES,
            loadYeguifAdapter: async () => yeguifAdapter,
            evaluateSourceTrigger: undefined,
            recordSourceAttempt: undefined,
            recordSourceSuccess: undefined,
            recordSourceFailure: undefined,
        };
        new Function("module", ...Object.keys(ingestDeps), compiledIngest)(ingestMod, ...Object.values(ingestDeps));
        const YeguifHarness = ingestMod.exports;
        const host = new YeguifHarness();
        const todayKey = model.dateKey(shared.currentCalendarDate());
        const todayStamp = todayKey.replace(/-/g, "");
        const yesterday = new Date();
        yesterday.setDate(yesterday.getDate() - 1);
        const yestStamp = model.dateKey(yesterday).replace(/-/g, "");
        const runItem = model.normalizeItem({
            id: "run", name: "跑步", kind: "duration", target: 30, unit: "分钟",
            schedule: { type: "daily" }, createdAt: "2026-10-01T00:00:00.000Z", updatedAt: "2026-10-01T00:00:00.000Z", createdDate: "2026-10-01",
        });
        const pendingIds = Array.from({ length: 45 }, (_, i) => `${yestStamp}100000-pend${String(i).padStart(3, "0")}`);
        Object.assign(host, {
            yeguifIntegration: { enabled: true, notebookId: "nb-1", itemId: "", mappings: [] },
            storageReady: true,
            acceptingOperations: true,
            disposed: false,
            disposing: false,
            yeguifGeneration: 0,
            sourceIngestReports: {},
            yeguifScanCursor: `${todayStamp}080000-prev0001`,
            yeguifScanFingerprint: yeguifAdapter.getYeguifFingerprint({ enabled: true, notebookId: "nb-1", itemId: "", mappings: [] }),
            yeguifPendingBlockIds: [...pendingIds],
            store: model.normalizeStore({ version: 3, items: [runItem], events: [] }),
            hasMinuteTargetOnDate: (itemId, localDate) => {
                const it = model.getActiveItemById(host.store, itemId);
                return Boolean(it && model.getItemRevisionForDate(it, shared.calendarDateFromKey(localDate)).unit === "分钟");
            },
            revisionFingerprint: (item) => item.id,
            enqueueMutation: async (op) => op(),
            invalidateSummary: () => {},
            renderBackgroundUpdate: () => {},
            persistViewPreferences: async () => {},
            recordExternalEvent: async (input, moment, _fp, outcome) => {
                if (input.externalRef.includes("-pend")) {
                    if (outcome) outcome.reason = "storage-failed";
                    return undefined;
                }
                const ev = { id: `ev-${host.store.events.length + 1}`, ...input, ...moment, unit: "分钟" };
                host.store = model.normalizeStore({ ...host.store, events: [...host.store.events, ev] });
                return ev;
            },
            kernelPost: async (_url, body) => {
                const stmt = String(body?.stmt || "");
                if (stmt.includes("SELECT id, root_id FROM blocks")) {
                    return {
                        code: 0,
                        data: pendingIds.map((id, idx) => ({ id, root_id: `${yestStamp}090000-doc${String(idx).padStart(4, "0")}` })),
                    };
                }
                if (stmt.includes(`id <= '${todayStamp}080000-prev0001'`)) {
                    return {
                        code: 0,
                        data: [{ id: `${todayStamp}080000-prev0001`, root_id: `${todayStamp}080000-docToday1`, content: "09:00 工作" }],
                    };
                }
                if (stmt.includes("root_id IN (")) {
                    // Return pending markers for yesterday's docs so pendingIds fail write and stay in yeguifPendingBlockIds
                    const matchIds = [...stmt.matchAll(new RegExp(`${yestStamp}090000-doc\\d{4}`, "g"))].map((m) => m[0]);
                    return {
                        code: 0,
                        data: matchIds.flatMap((rootId, idx) => [
                            { id: `${yestStamp}090000-base${String(idx).padStart(3, "0")}`, root_id: rootId, content: "08:00 准备", created: `${yestStamp}080000` },
                            { id: `${yestStamp}100000-pend${String(pendingIds.findIndex((p) => rootId.endsWith(String(p).slice(-3))) >= 0 ? pendingIds.findIndex((p) => rootId.endsWith(String(p).slice(-3))) : idx).padStart(3, "0")}`, root_id: rootId, content: "08:30 跑步", created: `${yestStamp}083000` },
                        ]),
                    };
                }
                return {
                    code: 0,
                    data: [{ id: `${todayStamp}093000-curr0002`, root_id: `${todayStamp}080000-docToday1`, content: "09:30 跑步" }],
                };
            },
        });
        await host.ingestYeguif(false);
        assert.equal(host.yeguifScanCursor, "", "跨日待重试块不得阻断今日游标复位");
        assert.equal(host.yeguifPendingBlockIds.length, 45, "超过 40 个文档时存在于 blocks 表的待重试块不得被误判已删清空");
        assert.equal(host.store.events.filter((e) => e.itemId === "run" && e.value === 30).length, 1, "游标续读时必须补齐前置 Marker 并正确结算时长 30 分钟");
    }

    // =========================================================================
    // 7. P1-R9-CHECKIN-3a..3e: 重载 disposer + block-renderer 缓存 + restoreData 对称 + IME + AI + @media print
    // =========================================================================
    {
        // 3a.1: CheckinPlugin unload -> onload 重建 disposer
        const { plugin } = makeReadyPlugin();
        await plugin.onload();
        assert.equal(plugin.disposer.isDisposed, false);
        await plugin.onunload();
        assert.equal(plugin.disposer.isDisposed, true);
        await plugin.onload();
        assert.equal(plugin.disposer.isDisposed, false, "停用后重新启用 onload() 必须重建 disposer");
        await plugin.onunload();

        // 3a.2: clearAnchorResolveCache 重置 lastRenderedConfig（真实调用验证不再跳过重渲染）
        const blockRendererSrc = read("src", "render", "block-renderer.ts");
        assert.match(blockRendererSrc, /export function clearAnchorResolveCache\(\): void \{\s*anchorResolveRequested\.clear\(\);\s*lastRenderedConfig = new WeakMap<HTMLElement, string>\(\);/, "clearAnchorResolveCache 必须清空 lastRenderedConfig");
        const blockRenderer = loadTs("src/render/block-renderer.ts");
        let createdPreviews = 0;
        const fakeCodeBlock = {
            dataset: { subtype: "checkin" },
            querySelector: (sel) => sel === "pre" ? { textContent: "view: today" } : null,
            nextElementSibling: null,
            insertAdjacentElement: (_pos, el) => { fakeCodeBlock.nextElementSibling = el; createdPreviews += 1; },
        };
        const fakeProtyle = {
            isConnected: true,
            querySelectorAll: () => [fakeCodeBlock],
        };
        const origCreateForBlock = global.document.createElement;
        global.document.createElement = () => {
            const attrs = new Map();
            let _ih = "";
            return {
                className: "",
                setAttribute: (k, v) => attrs.set(k, String(v)),
                getAttribute: (k) => attrs.get(k) ?? null,
                set innerHTML(v) { _ih = v; },
                get innerHTML() { return _ih; },
                addEventListener() {},
                remove() { fakeCodeBlock.nextElementSibling = null; },
            };
        };
        try {
            const deps = { getStore: () => model.createDefaultStore(), getNow: () => new Date(), isActive: () => true };
            blockRenderer.renderCheckinBlocksIn(fakeProtyle, deps);
            assert.equal(createdPreviews, 1);
            blockRenderer.renderCheckinBlocksIn(fakeProtyle, deps);
            assert.equal(createdPreviews, 1, "同配置同生命周期应跳过重复渲染");
            blockRenderer.clearAnchorResolveCache();
            blockRenderer.renderCheckinBlocksIn(fakeProtyle, deps);
            assert.equal(createdPreviews, 2, "clearAnchorResolveCache 清空缓存后重启用必须重新渲染并绑定新闭包");
        } finally {
            global.document.createElement = origCreateForBlock;
        }

        // 3b: restoreData 先校验 store 再写 mirrorJournal，且对称还原 userTemplates & customIconLibrary
        const { plugin: rp, persisted } = makeReadyPlugin();
        let mirrorWrites = 0;
        let mirrorData = null;
        rp.mirrorJsonIO = {
            read: async () => ({ kind: "missing", value: null }),
            write: async (_p, v) => { mirrorWrites += 1; mirrorData = v; },
        };
        const badResult = await rp.restoreData({ store: { bad: true }, mirrorJournal: { schemaVersion: 1, entries: [] } });
        assert.equal(badResult, false, "无效 store 必须拒绝还原");
        assert.equal(mirrorWrites, 0, "store 校验失败时绝对不能提前写入 mirrorJournal");

        const validStore = model.createDefaultStore();
        const goodResult = await rp.restoreData({
            store: validStore,
            userTemplates: [{ id: "tpl-1", name: "自定义模板", icon: "✨", kind: "binary", target: 1, unit: "次", schedule: { type: "daily" }, group: "默认", note: "" }],
            customIconLibrary: ["🔥", "https://example.com/icon.png"],
        });
        assert.equal(goodResult, true, "合法联合还原必须成功");
        assert.equal(rp.userTemplates.length, 1, "restoreData 必须对称还原 userTemplates");
        assert.equal(rp.customIconLibrary.length, 2, "restoreData 必须对称还原 customIconLibrary");
        assert.ok(Array.isArray(persisted["checkin-user-templates"]) && persisted["checkin-user-templates"].length === 1);
        assert.ok(Array.isArray(persisted["checkin-custom-icon-library"]) && persisted["checkin-custom-icon-library"].length === 2);

        // 3c: bind-editor 自定义图标输入框 IME 防护
        const bindEditorSrc = read("src", "render", "bind-editor.ts");
        assert.match(bindEditorSrc, /\[data-custom-icon-input\][\s\S]{0,120}if \(event\.isComposing \|\| event\.keyCode === 229\) return;/, "自定义图标输入框必须具备 IME 合成拦截");

        // 3d: ai-assistant 不再判已剥离 apiKey，支持 hasSecret
        let legacyChatCalled = false;
        const aiAssistant = loadTs("src/render/ai-assistant.ts", {
            "./lv-notice-kit": {
                lvAi: {
                    getConfig: () => ({ hasSecret: true, model: "gpt-4o" }),
                    chat: async () => { legacyChatCalled = true; return { content: "来自密钥槽的回复" }; },
                },
            },
            "./lv-ai-router": {
                loadAiRouterConfig: () => ({ enableSiyuan: false, enableRuleFallback: false, publicFree: { enabled: false }, ollama: { enabled: false } }),
                sanitizeMessages: (msgs) => msgs,
                LvAiRouter: class { async chat() { return { ok: false, content: "", provider: "rule_fallback" }; } },
            },
        });
        const aiRes = await aiAssistant.invokeUnifiedAiChat({ promptId: "r9-test", messages: [{ role: "user", content: "hi" }] });
        assert.equal(legacyChatCalled, true, "lvAi.getConfig() 仅有 hasSecret 时仍必须触发 lvAi.chat");
        assert.equal(aiRes.ok, true);

        // 3e: @media print 覆盖编辑器底栏与弹窗浮层
        const distCss = read("dist", "index.css");
        const printBlocks = [...distCss.matchAll(/@media print\s*\{([^}]*\{[^}]*\}[^}]*)\}/g)].map((m) => m[0]).join("\n");
        for (const sel of [".lc-checkin__editor-actions", ".lc-checkin-dialog", ".lc-checkin-dialog-host", ".lc-reflection-dialog-host", ".lc-checkin__recent-record", ".lc-checkin__focus-timer"]) {
            assert.ok(printBlocks.includes(sel) && printBlocks.includes("display:none!important"), `@media print 必须隐藏 ${sel}`);
        }
    }

    // =========================================================================
    // 8. P2-R9-CHECKIN: 3 项 P2 收口
    // =========================================================================
    {
        // P2-4a: micro-reflection-dialog XSS 转义 + 安全图片图标不泄 URL
        const { Dialog } = (() => {
            let captured = null;
            return {
                Dialog: class {
                    constructor(opts) {
                        captured = opts;
                        this.element = { querySelector: () => null, querySelectorAll: () => [], addEventListener: () => {} };
                    }
                    static get last() { return captured; }
                },
            };
        })();
        const microDialogMod = loadTs("src/render/micro-reflection-dialog.ts", {
            siyuan: { Dialog },
            "../features/a11y-focus-announcer": { evaluateModalKeydown: () => ({ action: "none" }) },
        });
        const prevActive = global.document.activeElement;
        global.document.activeElement = null;
        microDialogMod.openMicroReflectionDialog({
            item: { id: "x1", name: "<img src=x onerror=1>", icon: "https://cdn.example.com/a.png", unit: "<b>次</b>" },
            event: { id: "e1", itemId: "x1", value: 1, unit: "<b>次</b>", occurredAt: "2026-11-25T10:00:00.000Z", localDate: "2026-11-25", source: "manual" },
            date: new Date(),
            isMobileFrontend: false,
            currentStreak: 3,
            resilience: { score: 80, grade: "A", labelKey: "resilience.A.label", hintKey: "resilience.A.hint", inResilienceBuffer: false },
            onSave: async () => true,
        });
        global.document.activeElement = prevActive;
        const opened = Dialog.last;
        assert.ok(!opened.title.includes("https://cdn.example.com/a.png"), "对话框标题不得泄露图片图标 URL");
        assert.ok(opened.title.includes("&lt;img src=x onerror=1&gt;"), "对话框标题必须转义 item.name");
        assert.ok(opened.content.includes("&lt;b&gt;次&lt;/b&gt;"), "微反思状态行必须转义 unit");
        assert.match(opened.content, /<img src="https:\/\/cdn\.example\.com\/a\.png"/, "微反思图标应通过 renderIconMarkup 安全渲染图片");

        const indexSrc = read("src", "index.ts");
        assert.match(indexSrc, /title:\s*escapeHtml\(t\("today\.streakRepairTitle"/, "streakRepairTitle 必须经 escapeHtml");
        assert.match(indexSrc, /\$\{escapeHtml\(t\("today\.streakRepairDesc"/, "streakRepairDesc 必须经 escapeHtml");

        // P2-4b: 热力图钻取同步 historyMonth 与透视筛选
        const bindNavSrc = read("src", "render", "bind-page-navigation.ts");
        const reviewSrc = read("src", "render", "review.ts");
        assert.match(bindNavSrc, /syncDrilldownState[\s\S]*?writeReviewValue\("historyMonth"[\s\S]*?writeReviewValue\("historyItemId"/, "热力图钻取必须同步 historyMonth 与筛选项目");
        assert.match(reviewSrc, /const scopedEvents = focusedItem[\s\S]*?: scopedStore\.events;[\s\S]*?const dayEvents = scopedEvents\.filter/, "热力图当日透视卡必须联动透视筛选");

        // P2-4c: 同日 skip+打卡最长连击 + 周报 Markdown 表格转义 |
        const streakItem = model.normalizeItem({
            id: "s1", name: "跑步", kind: "binary", target: 1, unit: "次",
            schedule: { type: "daily" }, createdAt: "2026-11-01T00:00:00.000Z", updatedAt: "2026-11-01T00:00:00.000Z", createdDate: "2026-11-01",
        });
        const streakStore = model.normalizeStore({
            version: 3,
            items: [streakItem],
            events: [
                { id: "e-d1", itemId: "s1", localDate: "2026-11-01", occurredAt: "2026-11-01T12:00:00.000Z", value: 1, unit: "次", source: "manual" },
                { id: "e-d2-skip", itemId: "s1", localDate: "2026-11-02", occurredAt: "2026-11-02T09:00:00.000Z", value: 0, unit: "次", source: "manual", kind: "skip" },
                { id: "e-d2-real", itemId: "s1", localDate: "2026-11-02", occurredAt: "2026-11-02T20:00:00.000Z", value: 1, unit: "次", source: "manual" },
                { id: "e-d3", itemId: "s1", localDate: "2026-11-03", occurredAt: "2026-11-03T12:00:00.000Z", value: 1, unit: "次", source: "manual" },
            ],
        });
        const asOf = new Date(2026, 10, 3, 12);
        const curStreak = model.computeEventStreaks(streakStore, asOf).get("s1");
        const maxStreak = model.computeLongestStreaks(streakStore, asOf).get("s1");
        assert.equal(curStreak, 3);
        assert.equal(maxStreak, 3, "同日存在 skip 与真实打卡时，最长连击必须与当前连击同口径计为 3");

        const md = report.buildWeeklyReportMarkdown({
            startDate: "2026-11-01",
            endDate: "2026-11-07",
            totalEvents: 2,
            completedItems: 1,
            scheduledItems: 1,
            items: [{ itemId: "pipe-1", name: "读|写|练", completedDays: 5, scheduledDays: 7, completionRate: 71 }],
        }, "测试周报");
        assert.match(md, /\| 读\\\|写\\\|练 \| 5\/7 /, "周报 Markdown 表格必须转义名称中的 |");
    }

    console.log("All R9 checkin fixes regression tests passed 100%!");
    process.exit(0);
})().catch((err) => {
    console.error(err);
    process.exit(1);
});
