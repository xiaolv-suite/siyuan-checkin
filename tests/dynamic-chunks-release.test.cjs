const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const cp = require("node:child_process");
const Module = require("node:module");

console.log("=== 1. S8 动态分包与构建产物全链路闭环测试 (P1b S8) ===");

const root = path.join(__dirname, "..");
const distDir = path.join(root, "dist");
const zipPath = path.join(root, "package.zip");

// 1.1 产物文件存在性断言
assert.ok(fs.existsSync(distDir), "dist 目录必须存在");
assert.ok(fs.existsSync(zipPath), "package.zip 必须存在");

const expectedChunks = [
    "weread-adapter.chunk.js",
    "yeguif-adapter.chunk.js",
    "archived-view.chunk.js",
    "editor-view.chunk.js",
    "occasions-view.chunk.js",
    "review-view.chunk.js",
    "settings-view.chunk.js",
    "source-sandbox.chunk.js",
    "page-nav.chunk.js",
];

for (const chunk of expectedChunks) {
    const chunkPath = path.join(distDir, chunk);
    assert.ok(fs.existsSync(chunkPath), `dist/ 必须包含动态分包: ${chunk}`);
    const stat = fs.statSync(chunkPath);
    assert.ok(stat.size > 1000, `分包 ${chunk} 必须包含有效编译产物，当前尺寸: ${stat.size} 字节`);
}

// 1.2 主包瘦身断言 (doc#12: 主包有效压降；同步 lv-kit Upgrade 1+2 / AI Hub / 零:has() 性能基座后上调至 3.85 MiB)
const indexJsStat = fs.statSync(path.join(distDir, "index.js"));
console.log(`主包 dist/index.js 当前体积: ${(indexJsStat.size / (1024 * 1024)).toFixed(2)} MiB`);
assert.ok(indexJsStat.size < 3.85 * 1024 * 1024, `主包体积必须成功压降至 3.85 MiB 以下，当前: ${indexJsStat.size} 字节`);

// 1.3 package.zip 根相对路径与全量 chunk 收拢断言
/* 不用外部 tar：GNU tar 读不了 ZIP（Windows bsdtar 会“顺手”读成功，CI Linux 必红）。
   这里直接读 ZIP 中央目录，跨平台、无额外依赖。 */
function listZipEntries(file) {
    const buf = fs.readFileSync(file);
    const eocd = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
    assert.ok(eocd >= 0, "package.zip 必须是 ZIP 归档（缺少 EOCD 签名）");
    const total = buf.readUInt16LE(eocd + 10);
    let offset = buf.readUInt32LE(eocd + 16);
    const names = [];
    for (let i = 0; i < total; i++) {
        assert.equal(buf.readUInt32LE(offset), 0x02014b50, "package.zip 中央目录损坏");
        const nameLength = buf.readUInt16LE(offset + 28);
        names.push(buf.toString("utf8", offset + 46, offset + 46 + nameLength));
        offset += 46 + nameLength + buf.readUInt16LE(offset + 30) + buf.readUInt16LE(offset + 32);
    }
    return names;
}
const zipListing = listZipEntries(zipPath).join("\n");
for (const chunk of expectedChunks) {
    assert.ok(zipListing.includes(chunk), `package.zip 必须根相对包含分包: ${chunk}`);
}
assert.ok(zipListing.includes("index.js"), "package.zip 必须包含 index.js");
assert.ok(zipListing.includes("index.css"), "package.zip 必须包含 index.css");
assert.ok(zipListing.includes("kernel.js"), "package.zip 必须包含 kernel.js");
assert.ok(zipListing.includes("plugin.json"), "package.zip 必须包含 plugin.json");
assert.ok(fs.existsSync(path.join(distDir, "kernel.js")), "dist/ 必须包含 kernel.js");

console.log("✓ dist/ 与 package.zip 全量动态 chunk、根相对路径与主包压降断言 100% 通过！");

console.log("=== 2. 真实生产类动态 import 与缺块离线容错测试 ===");

global.window = {
    addEventListener: () => {},
    removeEventListener: () => {},
    setTimeout: (fn) => setTimeout(fn, 1000),
    clearTimeout: (id) => clearTimeout(id),
    setInterval: (fn) => setInterval(fn, 1000),
    clearInterval: (id) => clearInterval(id),
    cancelAnimationFrame: () => {},
};

global.document = {
    addEventListener() {},
    removeEventListener() {},
    getElementById() { return null; },
    querySelector() { return null; },
    querySelectorAll() { return []; },
    getElementsByTagName() { return []; },
    createElement(tag) {
        if (tag === "script") {
            return {
                setAttribute() {},
                getAttribute() { return null; },
                src: "",
                onload: null,
                onerror: null,
            };
        }
        return { style: {} };
    },
    head: {
        appendChild(script) {
            if (script && script.src) {
                assert.ok(script.src.startsWith("./"), `script.src 必须是严格根相对路径: ${script.src}`);
                assert.doesNotMatch(script.src, /dist\//, `script.src 严禁包含 dist/ 目录前缀: ${script.src}`);
                const relativePath = script.src.replace(/^\.\//, "");
                assert.ok(zipListing.includes(relativePath), `script.src 对应的 chunk 相对路径 (${relativePath}) 必须存在于 package.zip 条目中`);
                const chunkFile = path.resolve(distDir, relativePath);
                assert.ok(fs.existsSync(chunkFile), `script.src 解析物理文件 (${chunkFile}) 必须存在于 dist 根目录`);
                scriptLoadCounts[relativePath] = (scriptLoadCounts[relativePath] || 0) + 1;
                if (failNextPageNavScript && relativePath === "page-nav.chunk.js") {
                    failNextPageNavScript = false;
                    setTimeout(() => { if (script.onerror) script.onerror(new Error("simulated page-nav chunk load failure")); }, 0);
                    return;
                }
                try {
                    require(chunkFile);
                    if (script.onload) setTimeout(script.onload, 0);
                } catch (err) {
                    if (script.onerror) setTimeout(() => script.onerror(err), 0);
                }
            }
        },
    },
    body: { classList: { contains: () => false }, querySelector: () => null },
    documentElement: { classList: { contains: () => false }, dataset: {}, style: { setProperty() {}, removeProperty() {} } },
};

const scriptLoadCounts = {};
let failNextPageNavScript = false;
const originalRequire = Module.prototype.require;
Module.prototype.require = function (id) {
    if (id === "siyuan") {
        return {
            Plugin: class MockPluginBase {
                constructor() { this.data = {}; this.eventBus = { on() {}, off() {} }; }
                addTopBar() { return { addEventListener() {} }; }
                addDock() {}
                addTab() {}
                addCommand() {}
                addIcons() {}
                loadData(k) { return Promise.resolve(this.data[k]); }
                saveData(k, v) { this.data[k] = v; return Promise.resolve(); }
            },
            Dialog: class MockDialog { constructor() { this.element = {}; } destroy() {} },
            getFrontend: () => "desktop",
            fetchSyncPost: async () => ({code: 0}),
            openTab: async () => {},
            openMobileFileById: async () => {},
        };
    }
    return originalRequire.apply(this, arguments);
};

const PluginModule = require(path.join(distDir, "index.js"));

(async () => {
    // 2.1 动态加载函数导出与成功加载断言
    assert.equal(typeof PluginModule.loadWereadAdapter, "function", "必须导出 loadWereadAdapter 动态加载函数");
    assert.equal(typeof PluginModule.loadYeguifAdapter, "function", "必须导出 loadYeguifAdapter 动态加载函数");
    assert.equal(typeof PluginModule.loadArchivedModule, "function", "必须导出 loadArchivedModule 动态加载函数");
    assert.equal(typeof PluginModule.loadReviewModule, "function", "必须导出 loadReviewModule 动态加载函数");

    const wereadMod = await PluginModule.loadWereadAdapter();
    assert.ok(wereadMod && typeof wereadMod.buildWereadReadDetailRequest === "function", "weread-adapter 动态 chunk 必须成功载入并提供 API");

    const yeguifMod = await PluginModule.loadYeguifAdapter();
    assert.ok(yeguifMod && typeof yeguifMod.settleYeguifEntries === "function", "yeguif-adapter 动态 chunk 必须成功载入并提供 API");

    const archivedMod = await PluginModule.loadArchivedModule();
    assert.ok(archivedMod && typeof archivedMod.renderArchivedView === "function", "archived-view 动态 chunk 必须成功载入并提供 API");

    const reviewMod = await PluginModule.loadReviewModule();
    assert.ok(reviewMod && typeof reviewMod.renderReviewView === "function", "review-view 动态 chunk 必须成功载入并提供 API");

    // 2.1b page-nav 分包：首次失败提示/状态 + 重试成功 + 并发去重 + 缓存后不再请求
    assert.equal(typeof PluginModule.loadPageNavModule, "function", "必须导出 loadPageNavModule 动态加载函数");
    assert.equal(typeof PluginModule.getPageNavModuleState, "function", "必须导出 getPageNavModuleState 状态读取");
    assert.equal(PluginModule.getPageNavModuleState(), "idle", "page-nav 初始状态必须为 idle");
    failNextPageNavScript = true;
    const failedResults = await Promise.all([PluginModule.loadPageNavModule(), PluginModule.loadPageNavModule()]);
    assert.deepEqual(failedResults, [null, null], "page-nav 加载失败必须返回 null 且不抛错");
    assert.equal(PluginModule.getPageNavModuleState(), "error", "page-nav 失败后状态必须为 error");
    assert.equal(scriptLoadCounts["page-nav.chunk.js"], 1, "并发重复调用只发起一次 page-nav chunk 请求");
    const retried = await Promise.all([PluginModule.loadPageNavModule(), PluginModule.loadPageNavModule()]);
    assert.ok(retried[0] && typeof retried[0].bindPageNavigationHandlers === "function", "page-nav 重试成功必须提供绑定 API");
    assert.strictEqual(retried[0], retried[1], "并发重试必须复用同一模块");
    assert.equal(PluginModule.getPageNavModuleState(), "ready", "page-nav 重试成功后状态必须为 ready");
    assert.equal(scriptLoadCounts["page-nav.chunk.js"], 2, "失败一次后重试仅新增一次 page-nav chunk 请求");
    await PluginModule.loadPageNavModule();
    assert.equal(scriptLoadCounts["page-nav.chunk.js"], 2, "page-nav 已缓存后重复调用不得再次加载脚本");

    // 2.1c page-nav 失败时有清晰错误提示+重试按钮（复用既有 fallback/retry-chunk 模式），且错误不会自动无限重试
    const indexSrc = fs.readFileSync(path.join(root, "src", "index.ts"), "utf8");
    assert.match(indexSrc, /kind === "page-nav" \? "lc-checkin lc-checkin--review"/, "page-nav fallback 必须映射可渲染根类");
    assert.match(indexSrc, /pageNavFailed \? renderChunkFallbackView\("page-nav", "error"\)/, "page-nav 失败时 render 必须展示错误 fallback 而非静默缺绑定");
    assert.match(indexSrc, /chunk === "page-nav"[\s\S]*?void loadPageNavModule\(\)\.then\(\(\) => \{[\s\S]*?this\.render\(root\);[\s\S]*?\}\);\s*\n\s*if \(root\.isConnected && this\.pageOfRoot\(root\) === retryPage\) this\.render\(root\);/, "retry-chunk 点击必须清错误态发起重试并重渲染，成功后绑定页导航");

    // 2.1c-2 更多页不依赖 page-nav 分包：离线/chunk 失败/延迟时仍直接渲染 More 菜单，appearance/archived 可点并进入设置/归档
    assert.match(indexSrc, /const needsPageNav = page !== "editor" && page !== "occasions" && page !== "today" && page !== "settings" && page !== "more";/, "更多页不得触发 page-nav 分包加载，避免 chunk 失败 fallback 覆盖更多菜单");
    assert.match(indexSrc, /else if \(page === "more"\) \{[\s\S]*?bindMoreNavigationFor\(this as unknown as MoreNavigationHost, root\);[\s\S]*?\} else \{[\s\S]*?this\.bindPageNavigation\(root\);/, "更多页必须直接绑定 render/more 的静态导航，而不是依赖 page-nav 绑定");
    {
        const ts = require("typescript");
        const transpile = (file) => ts.transpileModule(fs.readFileSync(file, "utf8"), {
            compilerOptions: {target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS},
        }).outputText;
        const moreFile = path.join(root, "src", "render", "more.ts");
        const moreLoaded = {exports: {}};
        const loadMoreDep = (name) => {
            if (!name.startsWith(".")) return require(name);
            const depPath = path.resolve(path.dirname(moreFile), name.endsWith(".ts") ? name : `${name}.ts`);
            if (path.relative(root, depPath) === path.join("src", "i18n.ts")) {
                const dep = {exports: {}};
                new Function("require", "module", "exports", transpile(depPath))(require, dep, dep.exports);
                return dep.exports;
            }
            throw new Error(`Unexpected more.ts import: ${name}`);
        };
        new Function("require", "module", "exports", transpile(moreFile))(loadMoreDep, moreLoaded, moreLoaded.exports);
        const {renderMoreView, bindMoreNavigationFor} = moreLoaded.exports;
        const moreHtml = renderMoreView();
        assert.match(moreHtml, /data-more-action="appearance"/, "更多页必须包含 appearance 入口（page-nav 不可用时仍可见）");
        assert.match(moreHtml, /data-more-action="archived"/, "更多页必须包含 archived 入口（page-nav 不可用时仍可见）");
        const makeButton = (action) => ({
            dataset: {moreAction: action},
            addEventListener(type, listener) { if (type === "click") this.clickListener = listener; },
            click() { this.clickListener?.(); },
        });
        const appearanceButton = makeButton("appearance");
        const archivedButton = makeButton("archived");
        const moreRoot = {
            querySelectorAll(selector) { return selector === "[data-more-action]" ? [appearanceButton, archivedButton] : []; },
        };
        const hostCalls = [];
        bindMoreNavigationFor({
            showToday() {},
            showArchived() { hostCalls.push("archived"); },
            showSettings() { hostCalls.push("settings"); },
            showEditor() {},
        }, moreRoot);
        appearanceButton.click();
        archivedButton.click();
        assert.deepEqual(hostCalls, ["settings", "archived"], "更多页 appearance/archived 按钮必须可点击并分别进入设置与归档");
    }

    // 2.1d 加载成功后的真实绑定路径：用最小 fake root 走 bindPageNavigation，确认已加载模块被调用且不抛错
    const CheckinPluginForBind = PluginModule.default || PluginModule;
    const bindPlugin = new CheckinPluginForBind();
    bindPlugin.currentPage = "insights";
    bindPlugin.store = {version: 3, items: [], events: []};
    bindPlugin.insightsReturnPage = "today";
    bindPlugin.insightsItemId = "";
    bindPlugin.historyQuery = "";
    bindPlugin.historySource = "all";
    bindPlugin.historyOrder = "newest";
    bindPlugin.historyScope = "day";
    bindPlugin.historyItemId = "";
    bindPlugin.historyPage = 0;
    bindPlugin.reviewWorkspace = "overview";
    bindPlugin.reviewProjectPage = 0;
    bindPlugin.reviewProjectOrder = "attention";
    bindPlugin.reviewTrend = "weekly";
    bindPlugin.reviewStrengthItemId = "";
    bindPlugin.reviewAssistantGoal = "overview";
    bindPlugin.heatmapYearOffset = 0;
    bindPlugin.selectedHistoryDate = "";
    bindPlugin.historyBatchSelected = new Set();
    bindPlugin.archivedQuery = "";
    bindPlugin.summaryRange = "week";
    bindPlugin.summaryRefreshing = false;
    bindPlugin.analysisHistory = [];
    bindPlugin.summaryRequestId = 0;
    bindPlugin.pageOfRoot = () => "insights";
    bindPlugin.bindDialogClose = () => {};
    bindPlugin.bindMobileNav = () => {};
    bindPlugin.resolvedAppearance = () => "light";
    const fakeRoot = {
        isConnected: true,
        innerHTML: "",
        addEventListener() {},
        removeEventListener() {},
        querySelector() { return null; },
        querySelectorAll() { return []; },
        closest() { return null; },
    };
    assert.doesNotThrow(() => bindPlugin.bindPageNavigation(fakeRoot), "page-nav 加载成功后 bindPageNavigation 必须安全绑定且不抛错");

    // 2.2 缺块离线容错断言：在 chunk 尚未加载或加载失败时，视图安全返回骨架屏，绝不抛出未捕获崩溃
    const CheckinPlugin = PluginModule.default || PluginModule;
    const plugin = new CheckinPlugin();

    // 实例化一个测试 root 元素
    const mockRoot = { isConnected: true, nodeType: 1, dataset: {}, innerHTML: "" };
    plugin.ensureRootContext(mockRoot);

    // 针对 review 视图渲染
    const reviewHtml = plugin.renderReview(mockRoot);
    assert.ok(typeof reviewHtml === "string" && reviewHtml.length > 0, "review 渲染必须返回有效 HTML 字符串");

    // 针对 archived 视图渲染
    const archivedHtml = plugin.renderArchived(mockRoot);
    assert.ok(typeof archivedHtml === "string" && archivedHtml.length > 0, "archived 渲染必须返回有效 HTML 字符串");

    console.log("✓ 生产动态 chunk 真实加载与离线骨架容错验证 100% 通过！");

    // 2.3 release manifest 导出与一致性断言
    const manifestScript = path.join(root, "scripts", "export-release-manifest.cjs");
    cp.execSync(`node "${manifestScript}"`, {cwd: root, stdio: "pipe"});
    const manifestPath = path.join(root, ".artifacts", "release-manifest.json");
    assert.ok(fs.existsSync(manifestPath), "release-manifest.json 必须成功生成");
    const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
    const manifestAssetPaths = manifest.assets.map((a) => a.path);
    for (const chunk of expectedChunks) {
        assert.ok(manifestAssetPaths.includes(chunk), `release-manifest.json 必须收录分包: ${chunk}`);
    }

    console.log("✓ release-manifest.json 自动收归全部动态 chunk 验证 100% 通过！");
    console.log("🎉 P1b S8 动态分包全链路闭环测试全部通过！");
    process.exit(0);
})();
