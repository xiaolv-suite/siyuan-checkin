const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");

const root = path.join(__dirname, "..");
const distDir = path.join(root, "dist");
const distIndexPath = path.join(distDir, "index.js");

function clearDistRequireCache() {
    for (const key of Object.keys(require.cache)) {
        if (key.startsWith(distDir)) {
            delete require.cache[key];
        }
    }
    if (globalThis.webpackChunksiyuan_checkin) {
        delete globalThis.webpackChunksiyuan_checkin;
    }
}

function createMockElement(tag) {
    const listeners = new Map();
    const attrs = new Map();
    const children = [];
    const el = {
        tagName: String(tag || "div").toUpperCase(),
        nodeType: 1,
        isConnected: true,
        dataset: {},
        style: { setProperty() {}, removeProperty() {} },
        classList: {
            add() {},
            remove() {},
            toggle() {},
            contains() { return false; },
        },
        innerHTML: "",
        src: "",
        onload: null,
        onerror: null,
        setAttribute(k, v) { attrs.set(k, String(v)); },
        getAttribute(k) { return attrs.get(k) ?? null; },
        hasAttribute(k) { return attrs.has(k); },
        addEventListener(type, fn) {
            if (!listeners.has(type)) listeners.set(type, []);
            listeners.get(type).push(fn);
        },
        removeEventListener() {},
        dispatchEvent(ev) {
            const list = listeners.get(ev.type) || [];
            for (const fn of list) fn(ev);
            return true;
        },
        click() {
            this.dispatchEvent({ type: "click", currentTarget: this, target: this, preventDefault() {}, stopPropagation() {} });
        },
        appendChild(child) { children.push(child); return child; },
        insertAdjacentHTML() {},
        querySelector() { return null; },
        querySelectorAll() { return []; },
        closest() { return null; },
        focus() {},
        scrollIntoView() {},
    };
    return el;
}

function installSiyuanMock() {
    const originalRequire = Module.prototype.require;
    Module.prototype.require = function (id) {
        if (id === "siyuan") {
            return {
                Plugin: class MockPluginBase {
                    constructor() {
                        this.name = "siyuan-checkin";
                        this.data = {};
                        this.eventBus = { on() {}, off() {} };
                    }
                    addTopBar() { return createMockElement("button"); }
                    addDock() {}
                    addTab() {}
                    addCommand() {}
                    addIcons() {}
                    loadData(k) { return Promise.resolve(this.data[k]); }
                    saveData(k, v) { this.data[k] = v; return Promise.resolve(); }
                },
                Dialog: class MockDialog { constructor() { this.element = createMockElement("div"); } destroy() {} },
                getFrontend: () => "desktop",
                fetchSyncPost: async () => ({ code: 0 }),
                openTab: async () => {},
                openMobileFileById: async () => {},
            };
        }
        return originalRequire.apply(this, arguments);
    };
    return () => {
        Module.prototype.require = originalRequire;
    };
}

function setupMockDom({ location, onScriptAppend }) {
    const appendedScripts = [];
    global.window = {
        location,
        addEventListener: () => {},
        removeEventListener: () => {},
        setTimeout: (fn, ms) => setTimeout(fn, ms),
        clearTimeout: (id) => clearTimeout(id),
        setInterval: (fn, ms) => setInterval(fn, ms),
        clearInterval: (id) => clearInterval(id),
        cancelAnimationFrame: () => {},
        requestAnimationFrame: (fn) => setTimeout(fn, 0),
        matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
    };
    global.document = {
        addEventListener() {},
        removeEventListener() {},
        getElementById() { return null; },
        querySelector() { return null; },
        querySelectorAll() { return []; },
        getElementsByTagName() { return []; },
        createElement(tag) { return createMockElement(tag); },
        head: {
            appendChild(script) {
                if (script && script.href) {
                    /* T-W3-01: lazy surface chunks now also load their .chunk.css via <link>. */
                    setTimeout(() => script.onload && script.onload({type: "load", target: script}), 0);
                    return;
                }
                if (script && script.src) {
                    appendedScripts.push(script.src);
                    onScriptAppend(script);
                }
            },
        },
        body: createMockElement("body"),
        documentElement: createMockElement("html"),
    };
    return appendedScripts;
}

(async () => {
    const restoreRequire = installSiyuanMock();
    try {
        console.log("=== 1. 验证真实思源 HTTP 环境下 dynamic chunk publicPath 指向 /plugins/siyuan-checkin/ ===");
        clearDistRequireCache();
        const scripts1 = setupMockDom({
            location: { protocol: "http:", pathname: "/stage/build/desktop/", origin: "http://127.0.0.1:6806" },
            onScriptAppend(script) {
                const base = path.basename(script.src);
                if (base.startsWith("lv-kit-")) {
                    assert.ok(script.src.startsWith("/plugins/siyuan-checkin/"), `HTTP 桌面端加载 lv-kit 必须指向 /plugins/siyuan-checkin/，实际为: ${script.src}`);
                    require(path.join(distDir, base));
                    if (script.onload) setTimeout(script.onload, 0);
                    return;
                }
                assert.equal(
                    script.src,
                    "/plugins/siyuan-checkin/review-view.chunk.js",
                    `HTTP 桌面端加载 review-view 必须指向 /plugins/siyuan-checkin/，实际为: ${script.src}`,
                );
                require(path.join(distDir, "review-view.chunk.js"));
                if (script.onload) setTimeout(script.onload, 0);
            },
        });
        const mod1 = require(distIndexPath);
        assert.equal(
            mod1.resolvePluginChunkPublicPath("siyuan-checkin"),
            "/plugins/siyuan-checkin/",
            "默认思源桌面路径应解析为 /plugins/siyuan-checkin/",
        );
        global.window.location = { protocol: "https:", pathname: "/notes/stage/build/mobile/", origin: "https://example.com" };
        assert.equal(
            mod1.resolvePluginChunkPublicPath("siyuan-checkin"),
            "/notes/plugins/siyuan-checkin/",
            "反代子路径下的思源应保留 /notes 前缀",
        );
        global.window.location = { protocol: "http:", pathname: "/stage/build/desktop/", origin: "http://127.0.0.1:6806" };
        const CheckinPlugin1 = mod1.default || mod1;
        const p1 = new CheckinPlugin1();
        p1.onload();
        const loaded1 = await mod1.loadReviewModule();
        assert.ok(loaded1 && typeof loaded1.renderReviewView === "function", "HTTP 模式下应成功加载 review-view.chunk.js");
        assert.ok(scripts1.includes("/plugins/siyuan-checkin/review-view.chunk.js"));
        console.log("✓ 1. HTTP/HTTPS 宿主 publicPath 与 subpath 解析验证通过");

        console.log("=== 2. 验证 chunk 加载失败后退出加载占位、展示错误重试态且可重试恢复 ===");
        clearDistRequireCache();
        let shouldFail = true;
        const scripts2 = setupMockDom({
            location: { protocol: "http:", pathname: "/stage/build/desktop/", origin: "http://127.0.0.1:6806" },
            onScriptAppend(script) {
                const fileName = path.basename(script.src);
                if (fileName.startsWith("lv-kit-")) {
                    require(path.join(distDir, fileName));
                    if (script.onload) setTimeout(script.onload, 0);
                    return;
                }
                if (shouldFail) {
                    setTimeout(() => script.onerror && script.onerror({ type: "error", target: script }), 0);
                    return;
                }
                require(path.join(distDir, fileName));
                if (script.onload) setTimeout(script.onload, 0);
            },
        });

        const mod2 = require(distIndexPath);
        const CheckinPlugin2 = mod2.default || mod2;
        const p2 = new CheckinPlugin2();
        p2.onload();
        await p2.onLayoutReady();
        const mockRoot = createMockElement("div");
        p2.ensureRootContext(mockRoot);

        // 首次触发 review 分包加载失败
        const failedReview = await mod2.loadReviewModule();
        assert.equal(failedReview, null, "分包加载失败时 loadReviewModule 必须安全返回 null");
        assert.equal(mod2.getReviewModuleState(), "error", "分包失败后状态必须转为 error");

        const errorReviewHtml = p2.renderReview(mockRoot);
        assert.ok(!errorReviewHtml.includes("正在加载打卡数据"), "分包失败后必须彻底退出“正在加载打卡数据”占位");
        assert.ok(errorReviewHtml.includes('data-chunk-state="error"'), "失败视图必须标出 data-chunk-state=error");
        assert.ok(errorReviewHtml.includes('role="alert"'), "失败视图必须具备 role=alert 无障碍语义");
        assert.ok(errorReviewHtml.includes('data-action="retry-chunk"') && errorReviewHtml.includes('data-chunk="review"'), "失败视图必须提供可执行重试按钮");

        // 同样验证 archived 分包加载失败后退出加载占位并可重试
        const failedArchived = await mod2.loadArchivedModule();
        assert.equal(failedArchived, null, "分包加载失败时 loadArchivedModule 必须安全返回 null");
        assert.equal(mod2.getArchivedModuleState(), "error", "归档分包失败后状态必须转为 error");
        const errorArchivedHtml = p2.renderArchived(mockRoot);
        assert.ok(!errorArchivedHtml.includes("正在加载打卡数据"), "归档分包失败后必须退出加载占位");
        assert.ok(errorArchivedHtml.includes('data-chunk-state="error"') && errorArchivedHtml.includes('data-chunk="archived"'), "归档失败视图必须提供重试按钮");

        // 恢复网络/文件并重试加载
        shouldFail = false;
        const retriedReview = await mod2.loadReviewModule();
        assert.ok(retriedReview && typeof retriedReview.renderReviewView === "function", "重试加载 review-view.chunk.js 必须恢复成功");
        assert.equal(mod2.getReviewModuleState(), "ready", "重试成功后状态必须转为 ready");
        const okReviewHtml = p2.renderReview(mockRoot);
        assert.ok(okReviewHtml.includes("lc-checkin--review") && !okReviewHtml.includes('data-chunk-state="error"') && !okReviewHtml.includes("正在加载打卡数据"), "重试成功后必须真实渲染回顾页内容");

        const retriedArchived = await mod2.loadArchivedModule();
        assert.ok(retriedArchived && typeof retriedArchived.renderArchivedView === "function", "重试加载 archived-view.chunk.js 必须恢复成功");
        assert.equal(mod2.getArchivedModuleState(), "ready");
        const okArchivedHtml = p2.renderArchived(mockRoot);
        assert.ok(okArchivedHtml.includes("lc-checkin--archived") && !okArchivedHtml.includes('data-chunk-state="error"') && !okArchivedHtml.includes("正在加载打卡数据"), "重试成功后必须真实渲染归档页内容");
        assert.ok(scripts2.length >= 4);
        console.log("✓ 2. chunk 加载失败退出占位 + 错误重试恢复闭环验证通过");

        console.log("=== 3. 验证正式设置页彻底摘除 dl2-showcase 展厅且保留真实外观设置 ===");
        const settingsSrc = fs.readFileSync(path.join(root, "src", "render", "settings.ts"), "utf8");
        const indexSrc = fs.readFileSync(path.join(root, "src", "index.ts"), "utf8");
        const distJs = fs.readFileSync(distIndexPath, "utf8");

        assert.ok(!fs.existsSync(path.join(root, "src/render/dl2-showcase.ts")), "dl2-showcase.ts 退役样板文件必须已删除");
        assert.ok(!settingsSrc.includes("data-lvx-showcase-slot"), "settings.ts 不得再保留 data-lvx-showcase-slot 挂载槽");
        assert.ok(!indexSrc.includes("mountDl2Showcase"), "index.ts 不得再导入或挂载 mountDl2Showcase");
        for (const forbidden of ["DL2 样板", "lvx-input 演示", "演示：数据加载失败", "保存打卡（默认居中）", "导航演示", "打卡周期圆满达成", "lc-dl2-showcase"]) {
            assert.ok(!distJs.includes(forbidden), `生产构建 dist/index.js 严禁包含样板间泄露文本: ${forbidden}`);
        }

        const loadedSettings = await p2.loadSettingsModule();
        assert.ok(loadedSettings && typeof loadedSettings.renderSettingsView === "function", "settings-view.chunk.js 必须成功载入");
        const renderedSettings = p2.renderSettings(mockRoot);
        for (const realControl of ["data-setting-appearance", "data-setting-language", "data-setting-motion", "data-setting-haptic", "data-setting-palette"]) {
            assert.ok(renderedSettings.includes(realControl), `设置页「外观与操作」必须保留真实设置项: ${realControl}`);
        }
        assert.ok(!renderedSettings.includes("data-lv-uipref-slot"), "单插件设置页不得重复挂载 data-lv-uipref-slot（已收归小驴罗盘生态设置）");
        assert.ok(!renderedSettings.includes("data-lvx-showcase-slot"), "渲染的设置页 HTML 不得包含展厅占位符");
        console.log("✓ 3. 设置页无 dl2-showcase 展厅泄露且保留真实设置项验证通过");
    } finally {
        restoreRequire();
    }
    process.exit(0);
})();
