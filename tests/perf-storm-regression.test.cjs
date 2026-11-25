/* 全生态性能风暴根治回归测试 (msg#4047):
   1. dist/index.css 与仓内所有 .scss 文件中 :has( 必须严格 === 0；
   2. observeCheckinBlocks 通过 WeakSet<Element> 去重：同一 protyleElement 重复调用 5 次仅建 1 个 MutationObserver，断开后可重新挂载；
   3. CheckinPlugin.onload() 通过单一调度路径订阅 lvTicker（杜绝与 pollerRegistry 重复订阅导致的双重回调）；
   4. bindItemDragFor 在 pointerdown 时一次性缓存兄弟节点几何坐标，pointermove 经 rAF 合流且 0 次调用 getBoundingClientRect；
   5. scheduleTier2Load 在冷启动期（无挂载可见 root）推迟 Tier 2 13 路 loadData，直到打开 UI 或冷启动窗口期后；
   6. Ruling 1 (msg#4009)：移除单插件设置页重复的 createLvUiPrefsSection 挂载与 data-lv-uipref-slot 占位。 */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("module");
const ts = require("typescript");

const root = path.join(__dirname, "..");

function loadTsModule(relPath, stubs = {}) {
    const fullPath = path.join(root, relPath);
    const source = fs.readFileSync(fullPath, "utf8");
    const transpiled = ts.transpileModule(source, {
        compilerOptions: {target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS},
    }).outputText;
    const mod = {exports: {}};
    const fn = new Function("exports", "require", "module", "__filename", "__dirname", transpiled);
    const localRequire = (id) => {
        if (Object.prototype.hasOwnProperty.call(stubs, id)) return stubs[id];
        if (id.startsWith(".")) {
            const resolved = path.resolve(path.dirname(fullPath), id);
            if (fs.existsSync(resolved + ".ts")) return loadTsModule(path.relative(root, resolved + ".ts"), stubs);
        }
        return require(id);
    };
    fn(mod.exports, localRequire, mod, fullPath, path.dirname(fullPath));
    return mod.exports;
}

// ---------------------------------------------------------------------------
// 1. CSS :has() 彻底清零验证
// ---------------------------------------------------------------------------
console.log("=== 1. 验证 dist/index.css 与 src/**/*.scss 中 :has( 数量 === 0 ===");
{
    const distCssPath = path.join(root, "dist", "index.css");
    assert.ok(fs.existsSync(distCssPath), "dist/index.css 必须已构建");
    const distCss = fs.readFileSync(distCssPath, "utf8");
    const distMatches = distCss.match(/:has\(/g) || [];
    assert.equal(distMatches.length, 0, `dist/index.css 不得包含任何 :has( 选择器，当前发现 ${distMatches.length} 条`);

    const scssFiles = [];
    (function walk(dir) {
        for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
            const full = path.join(dir, entry.name);
            if (entry.isDirectory()) walk(full);
            else if (entry.name.endsWith(".scss")) scssFiles.push(full);
        }
    })(path.join(root, "src"));
    assert.ok(scssFiles.length > 0, "必须扫描到 src/**/*.scss");
    for (const file of scssFiles) {
        const content = fs.readFileSync(file, "utf8");
        const count = (content.match(/:has\(/g) || []).length;
        assert.equal(count, 0, `${path.relative(root, file)} 仍含 ${count} 条 :has( 选择器`);
    }
    console.log(`✓ dist/index.css (:has( === 0) 与 ${scssFiles.length} 个 .scss 文件全部清零`);
}

// ---------------------------------------------------------------------------
// 2. Ruling 1 验证：单插件设置页不重复挂载【外观与动效】
// ---------------------------------------------------------------------------
console.log("=== 2. 验证 Ruling 1：设置页移除重复 createLvUiPrefsSection 与 [data-lv-uipref-slot] ===");
{
    const indexSrc = fs.readFileSync(path.join(root, "src", "index.ts"), "utf8");
    const settingsSrc = fs.readFileSync(path.join(root, "src", "render", "settings.ts"), "utf8");
    assert.doesNotMatch(indexSrc, /createLvUiPrefsSection/, "src/index.ts 不得再导入或调用 createLvUiPrefsSection");
    assert.doesNotMatch(settingsSrc, /data-lv-uipref-slot/, "src/render/settings.ts 不得再保留 data-lv-uipref-slot 占位");
    console.log("✓ Ruling 1 验证通过");
}

// ---------------------------------------------------------------------------
// 3. observeCheckinBlocks WeakSet<Element> 去重验证
// ---------------------------------------------------------------------------
console.log("=== 3. 验证 observeCheckinBlocks 重复调用同一节点仅建 1 个 MutationObserver ===");
{
    let moConstructCount = 0;
    let moDisconnectCount = 0;
    const savedMO = global.MutationObserver;
    const savedWindow = global.window;
    const savedDocument = global.document;
    global.MutationObserver = class MockMutationObserver {
        constructor(cb) {
            this.cb = cb;
            moConstructCount += 1;
        }
        observe() {}
        disconnect() { moDisconnectCount += 1; }
    };
    global.window = global;
    global.window.setTimeout = setTimeout;
    global.window.clearTimeout = clearTimeout;
    global.document = { querySelectorAll: () => [] };

    try {
        const {observeCheckinBlocks} = loadTsModule("src/render/block-renderer.ts", {
            "../i18n": {t: (k) => k},
            "../model": {currentCalendarDate: () => new Date(), dateKey: () => "2026-11-25"},
            "../shared": {escapeHtml: (s) => String(s ?? "")},
            "../features/checkin-block": {
                buildCheckinBlockErrorView: () => ({}),
                buildCheckinBlockView: () => ({}),
                parseCheckinBlockConfig: () => ({}),
                resolveCheckinBlockItems: () => [],
            },
            "../features/a11y-focus-announcer": {},
            "./icons": {uiIcon: () => ""},
            "siyuan": {},
        });

        const protyleEl = {
            isConnected: true,
            querySelectorAll: () => [],
        };
        const deps = {
            getStore: () => ({items: [], events: []}),
            getAppearance: () => "light",
            isActive: () => true,
        };

        const d1 = observeCheckinBlocks(protyleEl, deps);
        const d2 = observeCheckinBlocks(protyleEl, deps);
        const d3 = observeCheckinBlocks(protyleEl, deps);
        const d4 = observeCheckinBlocks(protyleEl, deps);
        const d5 = observeCheckinBlocks(protyleEl, deps);
        assert.equal(moConstructCount, 1, "同一 protyleElement 连续调用 5 次 observeCheckinBlocks 必须仅建 1 个 MO");

        d5();
        assert.equal(moDisconnectCount, 1, "调用返回句柄必须正确断开唯一的 MO");

        const d6 = observeCheckinBlocks(protyleEl, deps);
        assert.equal(moConstructCount, 2, "断开释放清理 WeakSet 后再次挂载应允许重建新 MO");
        d6();
        assert.equal(moDisconnectCount, 2);
        console.log("✓ observeCheckinBlocks WeakSet 去重与清理验证通过 (5 calls -> 1 MO)");
    } finally {
        global.MutationObserver = savedMO;
        global.window = savedWindow;
        global.document = savedDocument;
    }
}

// ---------------------------------------------------------------------------
// 4. 拖拽 pointermove rAF 合流 + pointerdown 几何坐标缓存验证
// ---------------------------------------------------------------------------
console.log("=== 4. 验证拖拽 pointermove rAF 合流与 pointerdown 坐标缓存（0 次热路径重排） ===");
{
    const savedWindow = global.window;
    const savedDocument = global.document;
    const rafQueue = [];
    global.window = {
        addEventListener(type, fn) { (this._listeners ??= {})[type] = (this._listeners[type] || []).concat(fn); },
        removeEventListener(type, fn) { if (this._listeners?.[type]) this._listeners[type] = this._listeners[type].filter((f) => f !== fn); },
        dispatch(type, evt) { for (const fn of (this._listeners?.[type] || [])) fn(evt); },
        requestAnimationFrame(cb) { rafQueue.push(cb); return rafQueue.length; },
        cancelAnimationFrame(id) { if (id > 0 && id <= rafQueue.length) rafQueue[id - 1] = null; },
    };
    global.document = {};

    try {
        const {bindItemDragFor} = loadTsModule("src/render/today-bindings.ts", {
            "../i18n": {t: (k) => k},
            "../model": {
                getItemRevisionForDate: () => ({}),
                getEventsForDay: () => [],
                getSkipDatesForItem: () => [],
                isComplete: () => false,
                isItemAvailableOnDate: () => true,
                isScheduledToday: () => true,
                isSkipEvent: () => false,
                dateKey: () => "2026-11-25",
                getActiveItemById: () => null,
                getItemById: () => null,
            },
            "../plugin-ops": {getQuickTodayItems: () => []},
            "../shared": {
                calendarDateFromKey: () => new Date(),
                captureActionMoment: () => ({}),
                currentCalendarDate: () => new Date(),
                escapeHtml: (s) => String(s ?? ""),
                getRecordStep: () => 1,
                isModalOrDialogOpen: () => false,
            },
            "../types": {},
            "./action-busy": {runExclusiveAction: () => {}},
            "./notice": {showMessage: () => {}},
            "siyuan": {},
        });

        let rectCallCount = 0;
        const makeItem = (id, top) => {
            const node = {
                dataset: {itemId: id},
                classList: {add() {}, remove() {}},
                parentElement: null,
                nextElementSibling: null,
                previousElementSibling: null,
                closest: (sel) => (sel === ".lc-checkin__item" ? node : null),
                getBoundingClientRect() {
                    rectCallCount += 1;
                    return {top, height: 50, bottom: top + 50};
                },
            };
            return node;
        };

        const itemA = makeItem("a", 0);
        const itemB = makeItem("b", 60);
        const itemC = makeItem("c", 120);
        const children = [itemA, itemB, itemC];
        const syncLinks = () => {
            children.forEach((el, idx) => {
                el.previousElementSibling = idx > 0 ? children[idx - 1] : null;
                el.nextElementSibling = idx + 1 < children.length ? children[idx + 1] : null;
                el.parentElement = container;
            });
        };
        const container = {
            querySelectorAll: () => [...children],
            insertBefore(node, ref) {
                const from = children.indexOf(node);
                if (from >= 0) children.splice(from, 1);
                const to = children.indexOf(ref);
                children.splice(to >= 0 ? to : children.length, 0, node);
                syncLinks();
            },
            appendChild(node) {
                const from = children.indexOf(node);
                if (from >= 0) children.splice(from, 1);
                children.push(node);
                syncLinks();
            },
        };
        syncLinks();

        const handleListeners = {};
        const handleA = {
            closest: (sel) => (sel === ".lc-checkin__item" ? itemA : null),
            setPointerCapture() {},
            hasPointerCapture: () => false,
            releasePointerCapture() {},
            addEventListener(type, fn) { (handleListeners[type] ??= []).push(fn); },
            removeEventListener() {},
        };

        const root = {
            dataset: {},
            querySelectorAll: (sel) => (sel === "[data-drag-handle]" ? [handleA] : []),
            addEventListener() {},
        };
        let reorderedIds = [];
        const host = {
            todaySortMode: "manual",
            enqueueMutation: async (fn) => { await fn(); },
            reorderItems: async (ids) => { reorderedIds = ids; },
        };

        bindItemDragFor(host, root);
        // 触发 pointerdown
        handleListeners.pointerdown[0]({pointerId: 1, clientY: 20, preventDefault() {}});
        assert.equal(rectCallCount, 2, "pointerdown 时应一次性缓存 2 个兄弟节点的 getBoundingClientRect");

        // 连续触发 10 次 pointermove（同一帧内）
        for (let i = 0; i < 10; i++) {
            global.window.dispatch("pointermove", {pointerId: 1, clientY: 95 + i});
        }
        assert.equal(rectCallCount, 2, "pointermove 期间严禁再调用 getBoundingClientRect（保持 2 次缓存）");
        const activeRafs = rafQueue.filter(Boolean);
        assert.equal(activeRafs.length, 1, "同帧 10 次 pointermove 必须合并为 1 次 requestAnimationFrame");

        // 执行 rAF 回调
        activeRafs[0]();
        assert.equal(rectCallCount, 2, "rAF 回调内部也不得触发 getBoundingClientRect 重排");
        assert.deepEqual(children.map((c) => c.dataset.itemId), ["b", "a", "c"], "拖拽到 y=104 应将 a 移到 b 与 c 之间");

        // 触发 pointerup
        global.window.dispatch("pointerup", {pointerId: 1});
        assert.deepEqual(reorderedIds, ["b", "a", "c"], "pointerup 后应提交正确顺序");
        console.log("✓ 拖拽 pointermove rAF 合流与零热路径重排验证通过");
    } finally {
        global.window = savedWindow;
        global.document = savedDocument;
    }
}

// ---------------------------------------------------------------------------
// 5 & 6. 真实 CheckinPlugin: lvTicker 单次触发 & 冷启动 Tier 2 推迟验证
// ---------------------------------------------------------------------------
(async () => {
    console.log("=== 5. 验证 CheckinPlugin 单一 lvTicker 订阅（无双重回调）与冷启动 Tier 2 推迟 ===");
    const savedWindow = global.window;
    const savedDocument = global.document;
    const savedPerformance = global.performance;
    const originalRequire = Module.prototype.require;

    const tickerSubs = [];
    const dateCrossSubs = [];
    const idleCallbacks = [];
    const scheduledTimeouts = [];

    const nativeSetTimeout = global.setTimeout;
    const nativeClearTimeout = global.clearTimeout;
    const nativeSetInterval = global.setInterval;
    const nativeClearInterval = global.clearInterval;

    global.window = global;
    global.window.addEventListener = () => {};
    global.window.removeEventListener = () => {};
    global.window.matchMedia = () => ({matches: false, addEventListener() {}, removeEventListener() {}});
    global.window.setTimeout = (fn, ms) => {
        const handle = nativeSetTimeout(fn, Math.min(ms || 0, 5000));
        handle.unref?.();
        scheduledTimeouts.push({ms, handle});
        return handle;
    };
    global.window.clearTimeout = (id) => nativeClearTimeout(id);
    global.window.setInterval = (fn, ms) => { const h = nativeSetInterval(fn, ms); h.unref?.(); return h; };
    global.window.clearInterval = (id) => nativeClearInterval(id);
    global.window.requestIdleCallback = (cb, opts) => {
        idleCallbacks.push({cb, opts});
        return idleCallbacks.length;
    };
    global.window.cancelIdleCallback = () => {};
    global.window.__LV_TICKER__ = {
        version: 999,
        subscribe(pluginName, intervalMs, cb) {
            const entry = {pluginName, intervalMs, cb, active: true};
            tickerSubs.push(entry);
            return () => { entry.active = false; };
        },
        onDateCross(pluginName, cb) {
            const entry = {pluginName, cb, active: true};
            dateCrossSubs.push(entry);
            return () => { entry.active = false; };
        },
    };
    global.document = {
        hidden: false,
        addEventListener() {},
        removeEventListener() {},
        getElementById() { return null; },
        querySelector() { return null; },
        querySelectorAll() { return []; },
        body: {classList: {add() {}, remove() {}, toggle() {}, contains: () => false}, querySelector: () => null},
        documentElement: {classList: {add() {}, remove() {}, toggle() {}, contains: () => false}, dataset: {}, style: {setProperty() {}, removeProperty() {}}},
    };

    Module.prototype.require = function (id) {
        if (id === "siyuan") {
            return {
                Plugin: class MockPluginBase {
                    constructor() {
                        this.data = {};
                        this.eventBus = {on() {}, off() {}};
                    }
                    addTopBar() { return {addEventListener() {}}; }
                    addDock() {}
                    addTab() {}
                    addCommand() {}
                    addIcons() {}
                    loadData(k) { return Promise.resolve(this.data[k]); }
                    saveData(k, v) { this.data[k] = v; return Promise.resolve(); }
                },
                Dialog: class MockDialog {
                    constructor() {
                        this.element = {
                            querySelector() { return null; },
                            querySelectorAll() { return []; },
                            classList: {add() {}, remove() {}, contains: () => false},
                            setAttribute() {},
                            style: {},
                        };
                    }
                    destroy() {}
                },
                getFrontend: () => "desktop",
                fetchSyncPost: async () => ({code: 0}),
                openTab: async () => {},
                openMobileFileById: async () => {},
            };
        }
        return originalRequire.apply(this, arguments);
    };

    try {
        const distPath = path.join(root, "dist", "index.js");
        delete require.cache[require.resolve(distPath)];
        const PluginModule = require(distPath);
        const CheckinPlugin = PluginModule.default || PluginModule;

        const plugin = new CheckinPlugin();
        let healthCount = 0;
        let noteQueryCount = 0;
        let wereadCount = 0;
        let yeguifCount = 0;
        let siplayerCount = 0;
        let reminderCount = 0;
        plugin.ingestHealthInbox = async () => { healthCount += 1; };
        plugin.ingestNoteQuery = async () => { noteQueryCount += 1; };
        plugin.ingestWeread = async () => { wereadCount += 1; };
        plugin.ingestYeguif = async () => { yeguifCount += 1; };
        plugin.tickSiplayerSampler = () => { siplayerCount += 1; };
        plugin.maybeSendDailyReminder = async () => { reminderCount += 1; };

        await plugin.onload();

        // 应仅有 6 个周期订阅（5 间隔 + 1 分钟）+ 1 个 dateCross（绝不出现 12+2 双倍订阅）
        assert.equal(tickerSubs.length, 6, `lvTicker.subscribe 应恰好注册 6 次，实际 ${tickerSubs.length}`);
        assert.equal(dateCrossSubs.length, 1, `lvTicker.onDateCross 应恰好注册 1 次，实际 ${dateCrossSubs.length}`);

        const now = new Date();
        for (const sub of tickerSubs) sub.cb(now);
        assert.equal(healthCount, 1, "healthInbox 每次 ticker 触发必须仅执行 1 次");
        assert.equal(noteQueryCount, 1, "noteQuery 每次 ticker 触发必须仅执行 1 次");
        assert.equal(wereadCount, 1, "weread 每次 ticker 触发必须仅执行 1 次");
        assert.equal(yeguifCount, 1, "yeguif 每次 ticker 触发必须仅执行 1 次");
        assert.equal(siplayerCount, 1, "siplayer 每次 ticker 触发必须仅执行 1 次");
        assert.equal(reminderCount, 1, "dailyReminder 每次 ticker 触发必须仅执行 1 次");

        // 冷启动 Tier 2 推迟验证：即使 requestIdleCallback 立即触发，10s 冷启动窗口内不提前并发读取 13 路 Tier 2
        const loadedKeys = [];
        plugin.loadData = async (key) => {
            loadedKeys.push(key);
            if (key === "checkin-store") return {version: 3, items: [], events: [], eventTombstones: [], itemTombstones: []};
            if (key === "checkin-view-preferences") return {};
            return undefined;
        };
        await plugin.onLayoutReady();
        assert.deepEqual(loadedKeys, ["checkin-store", "checkin-view-preferences"], "onLayoutReady 仅读取 2 个 Tier 1 核心槽");

        const idleBefore = idleCallbacks.length;
        assert.ok(idleBefore >= 1, "scheduleTier2Load 应登记 requestIdleCallback");
        scheduledTimeouts.length = 0;
        idleCallbacks[idleCallbacks.length - 1].cb();
        assert.equal(loadedKeys.length, 2, "冷启动首屏窗口内 idleCallback 立即执行时不得爆发 13 路 Tier 2 loadData");
        assert.ok(scheduledTimeouts.some((t) => t.ms >= 10_000), "无可见 root 时 Tier 2 必须推迟到冷启动 10s 窗口外（>= 10s）");

        await plugin.onunload();
        console.log("✓ lvTicker 单一订阅单次触发 & 冷启动 Tier 2 推迟验证通过");
    } finally {
        Module.prototype.require = originalRequire;
        global.window = savedWindow;
        global.document = savedDocument;
        global.performance = savedPerformance;
    }

    console.log("🎉 性能风暴根治专项回归测试全部通过！");
    process.exit(0);
})().catch((err) => {
    console.error("性能风暴回归测试失败:", err);
    process.exit(1);
});
