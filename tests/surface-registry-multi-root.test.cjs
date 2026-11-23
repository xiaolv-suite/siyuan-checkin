const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const ts = require("typescript");

console.log("=== 1. SurfaceRegistry 与 SurfaceContext 独立多 Root 表面解耦测试 (S5 Surface-Root) ===");

const root = path.join(__dirname, "..");
const srcDir = path.join(root, "src");
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "siyuan-surface-test-"));
const compilerOptions = {target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS};

function transpileFile(srcRel) {
    const srcPath = path.join(srcDir, srcRel);
    const destPath = path.join(tempDir, srcRel.replace(/\.ts$/, ".js"));
    fs.mkdirSync(path.dirname(destPath), {recursive: true});
    const code = fs.readFileSync(srcPath, "utf8");
    const transpiled = ts.transpileModule(code, {compilerOptions}).outputText;
    fs.writeFileSync(destPath, transpiled);
    return destPath;
}

transpileFile("types.ts");
transpileFile("render/occasion-session.ts");
transpileFile("render/page-shell.ts");
transpileFile("lifecycle/disposer.ts");
transpileFile("features/focus/types.ts");
transpileFile("features/focus/state-machine.ts");
transpileFile("features/focus/index.ts");
transpileFile("surface/types.ts");
transpileFile("surface/surface-context.ts");
transpileFile("surface/index.ts");

const {SurfaceContext, SurfaceRegistry} = require(path.join(tempDir, "surface/index.js"));
const {CompositeDisposer} = require(path.join(tempDir, "lifecycle/disposer.js"));

// 1.1 独立上下文与状态解耦
const parentDisposer = new CompositeDisposer();
const registry = new SurfaceRegistry();

const mockDockRoot = {isConnected: true, id: "dock-el"};
const mockTabRoot = {isConnected: true, id: "tab-el"};
const mockDialogRoot = {isConnected: true, id: "dialog-el"};

const dockInitialContext = {page: "today", scrollTops: {today: 100}, review: {}};
const tabInitialContext = {page: "review", scrollTops: {review: 350}, review: {}};
const dialogInitialContext = {page: "editor", scrollTops: {editor: 0}, review: {}};

const dockSurface = registry.register(mockDockRoot, "dock", dockInitialContext, parentDisposer);
const tabSurface = registry.register(mockTabRoot, "tab", tabInitialContext, parentDisposer);
const dialogSurface = registry.register(mockDialogRoot, "dialog", dialogInitialContext, parentDisposer);

assert.equal(registry.size, 3);
assert.equal(dockSurface.kind, "dock");
assert.equal(tabSurface.kind, "tab");
assert.equal(dialogSurface.kind, "dialog");

// 1.2 独立滚动记忆与路由状态
dockSurface.rememberScroll("today", 150);
tabSurface.rememberScroll("review", 420);
assert.equal(dockSurface.getSavedScroll("today"), 150);
assert.equal(tabSurface.getSavedScroll("review"), 420);
assert.equal(dialogSurface.getSavedScroll("today"), 0, "弹窗表面的滚动状态完全独立隔离");

// 1.3 级联 Disposer 测试：表面释放时本地资源自动注销
let dialogLocalCleaned = false;
dialogSurface.disposer.add(() => { dialogLocalCleaned = true; });
registry.release(mockDialogRoot);

assert.equal(registry.has(mockDialogRoot), false);
assert.equal(registry.size, 2);
assert.equal(dialogLocalCleaned, true, "表面 release 时其私有 Disposer 必须级联注销");

// 1.4 多 Root 断链表面自愈测试
mockDialogRoot.isConnected = false;
const fallback = registry.resolveFallbackRoot(mockDialogRoot, [mockTabRoot, mockDockRoot]);
assert.equal(fallback, mockTabRoot, "当弹窗断链关闭时，自动回退至首个处于连接状态的主 Tab 表面");

// 1.5 顶层清理测试
registry.clear();
assert.equal(registry.size, 0);

console.log("✓ SurfaceRegistry 多表面解耦、独立滚动记忆与自愈回退 100% 验证通过！");

console.log("=== 2. CheckinPlugin 生产路径 surfaceRegistry 接线断言 ===");

const indexSrc = fs.readFileSync(path.join(srcDir, "index.ts"), "utf8");

assert.match(indexSrc, /import\s*\{[\s\S]*?SurfaceRegistry[\s\S]*?\}\s*from\s*["']\.\/surface["']/, "index.ts 必须真实导入 SurfaceRegistry");
assert.match(indexSrc, /public readonly surfaceRegistry = new SurfaceRegistry\(\);/, "CheckinPlugin 必须持有 public surfaceRegistry 实例");
assert.match(indexSrc, /this\.surfaceRegistry\.register\(root,\s*kind,\s*context,\s*this\.disposer\);/, "ensureRootContext 必须在 surfaceRegistry 登记表面并挂载子注销器");
assert.match(indexSrc, /this\.surfaceRegistry\.release\(root\);/, "releaseRootContext 必须调用 surfaceRegistry.release");
assert.match(indexSrc, /this\.surfaceRegistry\.resolveFallbackRoot/, "forgetSurfaceRoot 与 releaseRootContext 必须通过 surfaceRegistry.resolveFallbackRoot 自愈回退");

console.log("=== 3. CheckinPlugin 生产类真实路由、滚动与专注回退测试 ===");

const Module = require("module");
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

const distPath = path.join(root, "dist", "index.js");
const PluginModule = require(distPath);
const CheckinPlugin = PluginModule.default || PluginModule;

const plugin = new CheckinPlugin();
const mockDock = { isConnected: true, nodeType: 1, dataset: {} };
const mockTab = { isConnected: true, nodeType: 1, dataset: {} };

plugin.dockElement = mockDock;
plugin.tabElement = mockTab;

// 3.1 表面注册与路由绑定
plugin.ensureRootContext(mockDock);
plugin.ensureRootContext(mockTab);

assert.equal(plugin.surfaceRegistry.size, 2);
assert.equal(plugin.pageOfRoot(mockDock), "today");
assert.equal(plugin.pageForRoot(mockTab), "today");

// 3.2 独立路由设置
plugin.setPageForRoot("review", mockDock);
plugin.setPageForRoot("settings", mockTab);
assert.equal(plugin.pageOfRoot(mockDock), "review");
assert.equal(plugin.surfaceRegistry.get(mockDock).page, "review");
assert.equal(plugin.pageOfRoot(mockTab), "settings");
assert.equal(plugin.surfaceRegistry.get(mockTab).page, "settings");

// 3.3 专注回退自愈 (focusTimerRoot)
plugin.focusTimerRoot = mockDock;
// 当 Dock 表面断链/关闭时
plugin.forgetSurfaceRoot(mockDock);
assert.equal(plugin.surfaceRegistry.has(mockDock), false, "forgetSurfaceRoot 必须释放 surfaceRegistry");
assert.equal(plugin.focusTimerRoot, mockTab, "focusTimerRoot 必须由 resolveFallbackRoot 自愈回退至活跃 Tab 表面");

console.log("✓ CheckinPlugin 生产类真实路由更新与专注回退验证全部通过！");

try {
    fs.rmSync(tempDir, {recursive: true, force: true});
} catch { /* ignore */ }

console.log("🎉 S5 表面上下文与路由解耦测试全部全绿！");
