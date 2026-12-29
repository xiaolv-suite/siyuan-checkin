/* Track A Startup Optimization Tests (生产类真实执行版):
   1. 存储分级：Tier 1（checkin-store 与 view-preferences 2 槽）留启动关键路径；Tier 2（13 槽）延迟/空闲加载并带并发 Promise 守卫零竞态；
   2. 惰性首屏渲染：无挂载可见 root 且无活跃专注时跳过全量 DOM 拼接，面板打开/挂载时按需渲染，绝不破坏番茄钟/多 Root 生命周期；
   3. 后台轮询推迟与 performance.mark/measure 启动耗时埋点；
   4. 生产 Blocker 回归验证：
      - Blocker 1: loadTier2Storage 在 external-pending 到期清理时不发生自递归死锁；
      - Blocker 2: scheduleTier2Load 注册的 requestIdleCallback 能够被 ensureTier2Loaded 与 onunload 准确取消；
      - Blocker 3: 真实加载生产 CheckinPlugin 类进行全流程断言，不使用假 MockCheckinHost。 */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("module");

const root = path.join(__dirname, "..");
const indexSource = fs.readFileSync(path.join(root, "src", "index.ts"), "utf8");

console.log("=== 1. 轨道 A 启动减负静态与架构守门测试 ===");

// 1. 静态代码锚点与模式断言
assert.match(
    indexSource,
    /const stored = await withInitReadTimeout\(\s*safeWithSyncRetry\(\(\) => this\.loadData\(STORAGE_NAME\)\),\s*"load-store",\s*INIT_READ_TIMEOUT_MS,\s*\);/,
    "onLayoutReady 关键路径必须只读取 Tier 1 核心槽（STORAGE_NAME），且有界超时"
);
assert.match(
    indexSource,
    /const rawPreferences = await withInitReadTimeout\(\s*safeWithSyncRetry\(\(\) => this\.loadData\(VIEW_PREFERENCES_NAME\)\),\s*"load-preferences",\s*INIT_READ_TIMEOUT_MS,\s*\);/,
    "onLayoutReady 关键路径必须只读取 Tier 1 核心槽（VIEW_PREFERENCES_NAME），且有界超时"
);
assert.doesNotMatch(
    indexSource,
    /await this\.withStorageLock\(async \(\) => \{\s*const \[/,
    "初始化读取不得占用写锁（写锁只包迁移落盘）"
);

assert.match(
    indexSource,
    /this\.scheduleTier2Load\(\);/,
    "onLayoutReady 完成 Tier 1 载入后必须调用 scheduleTier2Load 调度延迟加载"
);

assert.match(
    indexSource,
    /public (async )?ensureTier2Loaded\(\): Promise<void> \{/,
    "宿主必须导出 ensureTier2Loaded Promise 守卫方法"
);

assert.match(
    indexSource,
    /if \(this\.hasMountedVisibleRoot\(\) \|\| this\.hasActiveFocusSession\(\)\) \{\s*this\.render\(\);\s*\}/,
    "onLayoutReady 必须具备惰性首屏门禁：无挂载可见 root 且无活跃专注时跳过全量 render()"
);

assert.match(
    indexSource,
    /performance\.mark\("siyuan-checkin-onload-start"\)/,
    "onload 起点必须埋点 performance.mark(siyuan-checkin-onload-start)"
);

assert.match(
    indexSource,
    /performance\.measure\("siyuan-checkin-onload", "siyuan-checkin-onload-start", "siyuan-checkin-onload-end"\)/,
    "onload 终点必须记录 performance.measure(siyuan-checkin-onload)"
);

assert.match(
    indexSource,
    /performance\.measure\("siyuan-checkin-tier1-load", "siyuan-checkin-layoutready-start", "siyuan-checkin-tier1-ready"\)/,
    "onLayoutReady Tier 1 载入后必须记录 performance.measure(siyuan-checkin-tier1-load)"
);

assert.match(
    indexSource,
    /performance\.measure\("siyuan-checkin-tier2-load", "siyuan-checkin-tier2-start", "siyuan-checkin-tier2-end"\)/,
    "Tier 2 载入后必须记录 performance.measure(siyuan-checkin-tier2-load)"
);

assert.match(
    indexSource,
    /performance\.measure\("siyuan-checkin-layoutready", "siyuan-checkin-layoutready-start", "siyuan-checkin-layoutready-end"\)/,
    "onLayoutReady 终点必须记录 performance.measure(siyuan-checkin-layoutready)"
);

// 2. 检查非紧急后台轮询推迟断言
assert.match(
    indexSource,
    /this\.healthInboxStartupTimers\.push\(window\.setTimeout\(\(\) => void this\.ingestHealthInbox\(\), 60_000\)\);/,
    "健康箱初始摄取必须推迟至 60 秒后"
);

assert.match(
    indexSource,
    /this\.healthInboxStartupTimers\.push\(window\.setTimeout\(\(\) => void this\.ingestNoteQuery\(\), 64_000\)\);/,
    "笔记查询初始摄取必须推迟至 64 秒后"
);

assert.match(
    indexSource,
    /this\.wereadStartupTimer = window\.setTimeout\(\(\) => \{[\s\S]*?\}, 60_000\);/,
    "微信读书初始拉取必须推迟至 60 秒后"
);

// 3. 检查 Tier 2 读写操作前的 ensureTier2Loaded 守卫覆盖
const requiredGuardSites = [
    {site: "dumpData", pattern: /async dumpData\(\): Promise<Record<string, unknown>> \{\s*await this\.ensureTier2Loaded\(\);/},
    {site: "restoreData", pattern: /async restoreData\(data: Record<string, unknown>\): Promise<boolean> \{\s*await this\.ensureTier2Loaded\(\);/},
    {site: "persistOccasions", pattern: /private async persistOccasions\([\s\S]*?\): Promise<void> \{\s*await this\.ensureTier2Loaded\(\);/},
    {site: "saveJournalData", pattern: /private async saveJournalData\(\): Promise<void> \{\s*await this\.ensureTier2Loaded\(\);/},
    {site: "openJournalEntry", pattern: /private async openJournalEntry\(itemId: string\): Promise<void> \{\s*if \(this\.disposed \|\| this\.disposing \|\| !this\.acceptingOperations\) return;\s*(?:if \(typeof this\.ensureTier2Loaded === "function"\) )?await this\.ensureTier2Loaded\(\);/},
    {site: "persistUserTemplates", pattern: /private async persistUserTemplates\(next: UserTemplate\[\]\): Promise<void> \{\s*await this\.ensureTier2Loaded\(\);/},
    {site: "persistCustomIconLibrary", pattern: /private async persistCustomIconLibrary\(next: string\[\]\): Promise<void> \{\s*await this\.ensureTier2Loaded\(\);/},
    {site: "persistExternalPendingBox", pattern: /private async persistExternalPendingBox\([\s\S]*?\): Promise<boolean> \{\s*if \(!options\?\.internalTier2\) await this\.ensureTier2Loaded\(\);/},
    {site: "persistAuditBestEffort", pattern: /private async persistAuditBestEffort\([\s\S]*?\): Promise<void> \{\s*if \(this\.disposed && !this\.disposing\) return;\s*if \(!options\?\.internalTier2\) await this\.ensureTier2Loaded\(\);/},
    {site: "persistFocusDiagnosticsBestEffort", pattern: /private async persistFocusDiagnosticsBestEffort\([\s\S]*?\): Promise<void> \{\s*if \(this\.disposed \|\| !this\.storageReady\) return;\s*await this\.ensureTier2Loaded\(\);/},
    {site: "persistAiDraftHistory", pattern: /private async persistAiDraftHistory\(nextBucket: AiDraftHistoryBucket\): Promise<void> \{\s*await this\.ensureTier2Loaded\(\);/},
    {site: "persistSuggestionWorkflow", pattern: /private persistSuggestionWorkflow\(\): Promise<void> \{[\s\S]*?await this\.ensureTier2Loaded\(\);[\s\S]*?withStorageLock/},
    {site: "discardExternalPendingEntry", pattern: /private async discardExternalPendingEntry\(id: string\): Promise<boolean> \{\s*await this\.ensureTier2Loaded\(\);[\s\S]*?withStorageLock/},
    {site: "retryExternalPendingEntry", pattern: /private async retryExternalPendingEntry\(id: string\): Promise<boolean> \{[\s\S]*?await this\.ensureTier2Loaded\(\);[\s\S]*?enqueueMutation/},
    {site: "recoverExternalPendingBox", pattern: /private async recoverExternalPendingBox\(\): Promise<void> \{[\s\S]*?await this\.ensureTier2Loaded\(\);[\s\S]*?enqueueMutation/},
    {site: "reminderUserAction", pattern: /async reminderUserAction\([\s\S]*?\): Promise<void> \{\s*if \(!id \|\| this\.disposed \|\| this\.disposing\) return;\s*await this\.ensureTier2Loaded\(\);/},
    {site: "maybeSendDailyReminder", pattern: /private async maybeSendDailyReminder\([\s\S]*?\)\s*\{\s*await this\.ensureTier2Loaded\(\);/},
    {site: "onDataChanged", pattern: /async onDataChanged\(\) \{\s*const _data = arguments\[0\];\s*const _reason = arguments\[1\];\s*await this\.ensureTier2Loaded\(\);/},
];

for (const {site, pattern} of requiredGuardSites) {
    assert.match(indexSource, pattern, `${site} 必须在执行前 await this.ensureTier2Loaded() 进行并发守卫`);
}

// 4. UI 打开入口 catch 异常捕获断言
const uiEntryCatchSites = [
    {site: "openOccasionsEntry", pattern: /openOccasionsEntry\(\): void \{\s*void this\.ensureTier2Loaded\(\)\.catch\(/},
    {site: "openReviewEntry", pattern: /openReviewEntry\([^)]*\): void \{\s*void this\.ensureTier2Loaded\(\)\.catch\(/},
    {site: "showOccasions", pattern: /showOccasions\(root\?: HTMLElement\) \{\s*void this\.ensureTier2Loaded\(\)\.catch\(/},
    {site: "showSettings", pattern: /showSettings\(root\?: HTMLElement\) \{\s*void this\.ensureTier2Loaded\(\)\.catch\(/},
    {site: "openSetting", pattern: /public openSetting\(\): void \{\s*void this\.ensureTier2Loaded\(\)\.catch\(/},
];

for (const {site, pattern} of uiEntryCatchSites) {
    assert.match(indexSource, pattern, `${site} 必须在触发 ensureTier2Loaded 时添加 .catch(...) 异常兜底`);
}

// 5. Blocker 1 & 2 静态特征断言
assert.match(
    indexSource,
    /await this\.persistExternalPendingBox\(\{internalTier2: true\}\);/,
    "loadTier2Storage 在执行过期清理时必须传入 internalTier2: true 避免自递归死锁"
);
assert.match(
    indexSource,
    /private cancelTier2Schedule\(\): void \{[\s\S]*?cancelIdleCallback\(this\.tier2IdleId\)/,
    "必须实现 cancelTier2Schedule 方法并调用 cancelIdleCallback 清理 tier2IdleId"
);

console.log("✓ 静态断言与架构守门全部通过！");

console.log("=== 2. 真实生产类 CheckinPlugin 行为与 Blocker 回归测试 ===");

// 构造安全宿主环境并加载生产产物
const cancelledIdleIds = [];
let nextIdleHandle = 1000;
const idleCallbacks = new Map();

global.window = global;
global.window.addEventListener = (type, listener) => {};
global.window.removeEventListener = (type, listener) => {};
global.window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
global.window.setTimeout = setTimeout;
global.window.clearTimeout = clearTimeout;
global.window.setInterval = setInterval;
global.window.clearInterval = clearInterval;
global.window.requestIdleCallback = (cb, opts) => {
    const handle = nextIdleHandle++;
    idleCallbacks.set(handle, cb);
    return handle;
};
global.window.cancelIdleCallback = (handle) => {
    cancelledIdleIds.push(handle);
    idleCallbacks.delete(handle);
};

// 确保 performance API 在位
if (typeof global.performance === "undefined") {
    const marks = new Map();
    const measures = [];
    global.performance = {
        now: () => Date.now(),
        mark: (name) => marks.set(name, Date.now()),
        measure: (name, start, end) => {
            const duration = (marks.get(end) || Date.now()) - (marks.get(start) || Date.now());
            measures.push({name, duration: Math.max(0, duration)});
        },
        getEntriesByName: (name) => measures.filter((m) => m.name === name),
    };
}

global.document = {
    addEventListener() {},
    removeEventListener() {},
    getElementById() { return null; },
    getElementsByTagName() { return []; },
    querySelector() { return null; },
    querySelectorAll() { return []; },
    createElement() {
        const element = {
            charset: "",
            src: "",
            className: "",
            innerHTML: "",
            dataset: {},
            style: { setProperty() {}, removeProperty() {} },
            classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
            parentNode: null,
            setAttribute() {},
            getAttribute() { return null; },
            appendChild() {},
            removeChild() {},
            remove() {},
            addEventListener() {},
            removeEventListener() {},
            querySelector() { return null; },
            querySelectorAll() { return []; },
            focus() {},
        };
        return element;
    },
    head: {
        appendChild(element) {
            setTimeout(() => {
                if (typeof element.onerror === "function") element.onerror({ type: "error", target: element });
            }, 0);
        },
    },
    body: {
        classList: { contains: () => false, add() {}, remove() {}, toggle() {} },
        querySelector: () => null,
        querySelectorAll: () => [],
        appendChild() {},
        removeChild() {},
        insertBefore() {},
        contains: () => false,
        children: [],
    },
    documentElement: { classList: { contains: () => false }, dataset: {}, style: { setProperty() {}, removeProperty() {} } },
};

// 拦截 siyuan 依赖提供基础 stub
const originalRequire = Module.prototype.require;
Module.prototype.require = function (id) {
    if (id === "siyuan") {
        return {
            Plugin: class MockPluginBase {
                constructor() {
                    this.data = {};
                    this.eventBus = { on() {}, off() {} };
                }
                addTopBar() { return { addEventListener() {} }; }
                addDock() {}
                addTab() {}
                addCommand() {}
                addIcons() {}
                loadData(key) { return Promise.resolve(this.data[key]); }
                saveData(key, val) { this.data[key] = val; return Promise.resolve(); }
            },
            Dialog: class MockDialog {
                constructor(opts) {
                    this.element = {
                        querySelector() { return null; },
                        querySelectorAll() { return []; },
                        classList: { add() {}, remove() {}, contains: () => false },
                        setAttribute() {},
                        style: {},
                        appendChild() {},
                    };
                    opts?.init?.();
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

// 隔离 Node 环境无浏览器相对 URL 能力：用 404 kernel 文件响应替代真实 fetch，模拟首启无分片文件。
global.fetch = async () => ({
    ok: false,
    status: 404,
    json: async () => ({code: 404, msg: "not found"}),
    text: async () => "",
    arrayBuffer: async () => new ArrayBuffer(0),
});

// 加载真实的生产类
const distPath = path.join(root, "dist", "index.js");
const PluginModule = require(distPath);
const CheckinPlugin = PluginModule.default || PluginModule;

(async () => {
    // -------------------------------------------------------------------------
    // 回归验证 1 (Blocker 1)：过期 pending 清理不会发生自递归死锁
    // -------------------------------------------------------------------------
    console.log("测试 2.1: 真实 CheckinPlugin 在 external-pending 过期清理时不发生自递归死锁...");
    {
        const plugin = new CheckinPlugin();
        plugin.onload();

        // 构造包含过期 pending 记录的数据环境
        const expiredDate = "2020-01-01";
        const expiredBox = {
            version: 1,
            items: [
                {
                    id: "pend-expired-1",
                    itemId: "item-1",
                    source: "weread",
                    value: 30,
                    unit: "分钟",
                    localDate: expiredDate,
                    externalRef: "weread:expired-1",
                    enqueuedAt: `${expiredDate}T10:00:00.000Z`,
                    occurredAt: `${expiredDate}T10:00:00.000Z`,
                    retryCount: 0,
                },
            ],
            tombstones: [],
        };
        plugin.data["checkin-external-pending"] = expiredBox;
        plugin.data["checkin-store"] = {version: 1, items: [{id: "item-1", name: "读书", archived: false}], events: []};
        plugin.data["view-preferences"] = {};

        // 启动一个带超时的 Promise.race，若死锁则会在 1000ms 超时抛出错误
        const timeoutGuard = new Promise((_, reject) =>
            setTimeout(() => reject(new Error("DEADLOCK DETECTED: ensureTier2Loaded timed out waiting for self!")), 1500)
        );

        const loadPromise = plugin.ensureTier2Loaded();
        await Promise.race([loadPromise, timeoutGuard]);

        assert.equal(plugin.tier2Ready, true, "Tier 2 必须顺利加载并置位 tier2Ready = true");
        const persistedPending = plugin.data["checkin-external-pending"];
        assert.ok(persistedPending, "已调用 saveData 保存 external-pending");
        assert.equal(persistedPending.items.length, 0, "过期 pending 记录必须已被自动剪除落盘");
        console.log("  ✓ Blocker 1 回归验证通过：过期 pending 清理与 Tier2 异步加载零死锁！");
        plugin.onunload();
    }

    // -------------------------------------------------------------------------
    // 回归验证 2 (Blocker 2)：tier2IdleId 句柄生命周期管理与取消
    // -------------------------------------------------------------------------
    console.log("测试 2.2: 真实 CheckinPlugin 对 requestIdleCallback (tier2IdleId) 的准确保存与取消...");
    {
        const plugin = new CheckinPlugin();
        plugin.onload();

        cancelledIdleIds.length = 0;
        plugin.scheduleTier2Load();
        assert.ok(plugin.tier2IdleId !== undefined, "scheduleTier2Load 必须准确记录 requestIdleCallback ID");
        const currentHandle = plugin.tier2IdleId;

        // 主动调用 ensureTier2Loaded 必须立即取消排队的 idle callback
        await plugin.ensureTier2Loaded();
        assert.ok(cancelledIdleIds.includes(currentHandle), "主动调用 ensureTier2Loaded 必须触发 cancelIdleCallback");
        assert.equal(plugin.tier2IdleId, undefined, "清理后 tier2IdleId 必须被置为 undefined");

        // 再次调度并在 unload 时核验取消
        const plugin2 = new CheckinPlugin();
        plugin2.onload();
        plugin2.scheduleTier2Load();
        const handle2 = plugin2.tier2IdleId;
        assert.ok(handle2 !== undefined);
        plugin2.onunload();
        await new Promise((resolve) => setImmediate(resolve));
        assert.ok(cancelledIdleIds.includes(handle2), "插件 onunload 必须触发 cancelIdleCallback 避免 idle 泄漏");
        assert.equal(plugin2.tier2IdleId, undefined);
        console.log("  ✓ Blocker 2 回归验证通过：tier2IdleId 句柄登记、主动唤醒取消与 onunload 清理 100% 可靠！");
    }

    // -------------------------------------------------------------------------
    // 回归验证 3 (Blocker 3)：onLayoutReady Tier 1 最小化读取与惰性首屏渲染
    // -------------------------------------------------------------------------
    console.log("测试 2.3: 真实 CheckinPlugin 在 onLayoutReady 中的 Tier 1 最小槽位与惰性渲染分支...");
    {
        // Case 3.1: 正常冷启动（无已挂载可见 root，无活跃专注）
        const plugin = new CheckinPlugin();
        plugin.onload();

        const loadedKeys = [];
        const originalLoadData = plugin.loadData.bind(plugin);
        const defaultStore = {version: 3, items: [], events: [], eventTombstones: [], itemTombstones: []};
        plugin.loadData = async (key) => {
            loadedKeys.push(key);
            if (key === "checkin-store") return defaultStore;
            if (key === "checkin-view-preferences") return {};
            return originalLoadData(key);
        };

        let renderCalled = false;
        plugin.render = () => {
            renderCalled = true;
        };

        await plugin.onLayoutReady();

        assert.equal(renderCalled, false, "无挂载可见 root 且无专注时，真实生产 onLayoutReady 必须跳过 render()");
        assert.deepEqual(loadedKeys, ["checkin-store", "checkin-view-preferences"], "关键路径必须仅读取 2 个 Tier 1 核心槽");
        assert.equal(plugin.storageReady, true, "Tier 1 完成后 storageReady 必须置真");
        assert.equal(plugin.initializationState, "ready");
        assert.equal(plugin.tier2Ready, false, "此时 Tier 2 尚未执行完成（延迟中）");

        // 并发 5 个读取操作同时等待 ensureTier2Loaded
        const p1 = plugin.ensureTier2Loaded();
        const p2 = plugin.ensureTier2Loaded();
        const p3 = plugin.ensureTier2Loaded();
        assert.strictEqual(p1, p2, "并发调用 ensureTier2Loaded 必须复用同一 Promise");
        assert.strictEqual(p2, p3);

        await p1;
        assert.equal(plugin.tier2Ready, true, "Tier 2 加载完成后 tier2Ready 置真");
        const tier1Keys = loadedKeys.slice(0, 2);
        const tier2Keys = loadedKeys.slice(2, 15);
        assert.deepEqual(tier1Keys, ["checkin-store", "checkin-view-preferences"], "Tier 1 必须仅读取 2 个核心槽位");
        assert.equal(tier2Keys.length, 13, "Tier 2 延迟加载必须读取 13 个业务与审计槽位");
        plugin.onunload();

        // Case 3.2: 存在活跃专注时，首屏即刻渲染
        const pluginFocus = new CheckinPlugin();
        pluginFocus.onload();
        pluginFocus.focusTimerState = {itemId: "task-focus", totalSec: 1500, remainingSec: 1200, running: true};
        let focusRenderCalled = false;
        pluginFocus.render = () => { focusRenderCalled = true; };
        await pluginFocus.onLayoutReady();
        assert.equal(focusRenderCalled, true, "存在活跃番茄钟时首屏必须即刻调用 render() 保证专注生命周期");
        pluginFocus.onunload();

        // Case 3.3: 存在已挂载可见 root 时，首屏正常渲染
        const pluginVisible = new CheckinPlugin();
        pluginVisible.onload();
        const dummyRoot = {
            isConnected: true,
            style: {display: "block", visibility: "visible"},
            classList: {contains: () => false},
            closest: () => null,
        };
        pluginVisible.roots = () => [dummyRoot];
        let visibleRenderCalled = false;
        pluginVisible.render = () => { visibleRenderCalled = true; };
        await pluginVisible.onLayoutReady();
        assert.equal(visibleRenderCalled, true, "存在已挂载且可见 root 时首屏必须正常执行 render()");
        pluginVisible.onunload();

        console.log("  ✓ Blocker 3 回归验证通过：真实生产类 CheckinPlugin Tier 1/2 最小化与惰性渲染分支 100% 验证通过！");
    }

    // -------------------------------------------------------------------------
    // 回归验证 4 (数据安全)：Tier 2 读取失败时拒绝置 ready，中断写操作保护磁盘数据，允许重试
    // -------------------------------------------------------------------------
    console.log("测试 2.4: 真实 CheckinPlugin 在 Tier 2 读取失败时不置 ready、中断空数据写入并允许重试...");
    {
        const plugin = new CheckinPlugin();
        plugin.onload();

        let shouldFailTier2 = true;
        const savedKeys = [];
        plugin.saveData = async (key, val) => {
            savedKeys.push(key);
            return Promise.resolve();
        };

        const originalLoadData = plugin.loadData.bind(plugin);
        plugin.loadData = async (key) => {
            if (key === "checkin-store") return {version: 3, items: [], events: [], eventTombstones: [], itemTombstones: []};
            if (key === "checkin-view-preferences") return {};
            if (key === "checkin-occasions" && shouldFailTier2) {
                throw new Error("DISK_READ_ERROR: Simulated failure on occasions");
            }
            return originalLoadData(key);
        };

        await plugin.onLayoutReady();
        assert.equal(plugin.storageReady, true, "Tier 1 仍然就绪");
        assert.equal(plugin.tier2Ready, false, "Tier 2 初始未就绪");

        // 1. 调用 ensureTier2Loaded 应当 reject
        let ensureFailed = false;
        try {
            await plugin.ensureTier2Loaded();
        } catch (err) {
            ensureFailed = true;
        }
        assert.equal(ensureFailed, true, "Tier 2 loadData 失败时 ensureTier2Loaded 必须 reject");
        assert.equal(plugin.tier2Ready, false, "失败后 tier2Ready 必须保持 false，严禁误置为 true");
        assert.equal(plugin.tier2LoadingPromise, undefined, "失败后 tier2LoadingPromise 必须被清空以允许下次重试");

        // 2. 模拟后续写入操作（例如用户或外部触发 persistUserTemplates）
        let writeAborted = false;
        try {
            await plugin.persistUserTemplates([{id: "tpl-1", name: "模板1", items: []}]);
        } catch (err) {
            writeAborted = true;
        }
        assert.equal(writeAborted, true, "Tier 2 未就绪时写入操作必须被中止，严禁覆盖用户数据");
        assert.ok(!savedKeys.includes("checkin-user-templates"), "严禁向磁盘写入任何基于未加载状态的空默认数据");

        // 3. 故障恢复后重新调用 ensureTier2Loaded，必须成功重试
        shouldFailTier2 = false;
        await plugin.ensureTier2Loaded();
        assert.equal(plugin.tier2Ready, true, "恢复后再次调用 ensureTier2Loaded 必须成功置 ready=true");

        plugin.onunload();
        console.log("  ✓ 数据安全与失败重试回归通过：Tier 2 失败严禁误置 ready，空写被坚决拦截，故障恢复后可顺利重试！");
    }

    // -------------------------------------------------------------------------
    // 回归验证 5 (UI 异常兜底)：UI fire-and-forget 入口在 Tier 2 失败时不抛 unhandledRejection
    // -------------------------------------------------------------------------
    console.log("测试 2.5: 真实 CheckinPlugin 在 Tier 2 失败时调用 UI 打开入口不产生未捕获异常...");
    {
        const plugin = new CheckinPlugin();
        plugin.onload();

        plugin.loadData = async (key) => {
            if (key === "checkin-store") return {version: 3, items: [], events: [], eventTombstones: [], itemTombstones: []};
            if (key === "checkin-view-preferences") return {};
            throw new Error("UI_LOAD_FAIL: Simulated failure for UI entry tests");
        };

        await plugin.onLayoutReady();
        assert.equal(plugin.tier2Ready, false);

        // 调用全部 5 个 UI 打开入口，断言同步不抛错，且其异步 catch 兜底正常拦截
        assert.doesNotThrow(() => {
            plugin.openOccasionsEntry();
            plugin.openReviewEntry();
            plugin.showOccasions();
            plugin.showSettings();
            plugin.openSetting();
        }, "UI 打开入口在 Tier 2 异常时绝不得抛出同步或未捕获错误");

        // 等待微任务队列排空，确认没有未捕获的 rejection
        await new Promise((resolve) => setTimeout(resolve, 50));
        assert.equal(plugin.tier2Ready, false, "失败后 tier2Ready 依然为 false，允许后续重试");

        plugin.onunload();
        console.log("  ✓ UI 打开入口异常兜底回归通过：UI 触发失败被完全捕获，无 unhandledRejection！");
    }

    // -------------------------------------------------------------------------
    // 回归验证 6 (锁顺序安全)：冷启动未预热时调用 discardExternalPendingEntry 与 persistSuggestionWorkflow 绝不死锁
    // -------------------------------------------------------------------------
    console.log("测试 2.6: 真实 CheckinPlugin 在冷启动未预热时调用 discardExternalPendingEntry / persistSuggestionWorkflow 锁顺序安全零死锁...");
    {
        const plugin = new CheckinPlugin();
        plugin.onload();

        const savedKeys = [];
        plugin.saveData = async (key, val) => {
            savedKeys.push(key);
            return Promise.resolve();
        };

        let failLoads = false;
        plugin.loadData = async (key) => {
            if (key === "checkin-store") return {version: 3, items: [], events: [], eventTombstones: [], itemTombstones: []};
            if (key === "checkin-view-preferences") return {};
            if (failLoads) throw new Error("TIER2_LOCK_FAIL: Simulated failure");
            if (key === "checkin-external-pending") {
                return {
                    version: 1,
                    items: [{id: "pend-active-1", itemId: "item-1", source: "weread", value: 10, unit: "分钟", localDate: "2026-11-22", externalRef: "weread:1", enqueuedAt: "2026-11-22T08:00:00Z", occurredAt: "2026-11-22T08:00:00Z", retryCount: 0}],
                    tombstones: [],
                };
            }
            if (key === "checkin-suggestion-workflow") return "";
            return undefined;
        };

        await plugin.onLayoutReady();
        assert.equal(plugin.tier2Ready, false, "冷启动尚未完成 Tier 2 加载");

        // 1. 验证有界时间内正常完成 discardExternalPendingEntry 与 persistSuggestionWorkflow，无锁死
        const deadlockTimeout = new Promise((_, reject) =>
            setTimeout(() => reject(new Error("DEADLOCK DETECTED in discardExternalPendingEntry or persistSuggestionWorkflow")), 2000)
        );

        const operations = Promise.all([
            plugin.discardExternalPendingEntry("pend-active-1"),
            plugin.persistSuggestionWorkflow(),
        ]);

        await Promise.race([operations, deadlockTimeout]);
        assert.equal(plugin.tier2Ready, true, "锁外前置完成 ensureTier2Loaded 且顺利置 ready");
        assert.ok(savedKeys.includes("checkin-external-pending"), "discard 成功保存 external-pending");

        // 2. 验证当 Tier 2 失败时，锁外前置等待被中断，不会空写
        const pluginFail = new CheckinPlugin();
        pluginFail.onload();
        failLoads = true;
        const failSavedKeys = [];
        pluginFail.saveData = async (key, val) => {
            failSavedKeys.push(key);
            return Promise.resolve();
        };
        pluginFail.loadData = async (key) => {
            if (key === "checkin-store") return {version: 3, items: [], events: [], eventTombstones: [], itemTombstones: []};
            if (key === "checkin-view-preferences") return {};
            throw new Error("TIER2_FAILURE: Storage unavailable");
        };

        await pluginFail.onLayoutReady();

        let discardFailed = false;
        try {
            await pluginFail.discardExternalPendingEntry("pend-active-1");
        } catch {
            discardFailed = true;
        }
        assert.equal(discardFailed, true, "Tier 2 读取失败时 discard 操作必须中止");

        let workflowFailed = false;
        try {
            await pluginFail.persistSuggestionWorkflow();
        } catch {
            workflowFailed = true;
        }
        assert.equal(workflowFailed, true, "Tier 2 读取失败时 persistSuggestionWorkflow 必须中止");
        assert.equal(failSavedKeys.length, 0, "读取失败时绝对不得向任何存储槽写入数据");

        plugin.onunload();
        pluginFail.onunload();
        console.log("  ✓ 锁顺序安全零死锁验证通过：外层前置等待彻底消除串行锁环路，失败时 100% 拦截空写！");
    }

    console.log("🎉 全部 3 项 Blocker 修复与真实生产类回归单测 100% 全绿！");
    process.exit(0);
})().catch((err) => {
    console.error("测试执行异常:", err);
    process.exit(1);
});
