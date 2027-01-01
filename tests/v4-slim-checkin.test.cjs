const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const ts = require("typescript");

const root = path.join(__dirname, "..");
const distDir = path.join(root, "dist");

function loadTsModule(relPath) {
    const abs = path.join(root, relPath);
    const originalLoad = require.extensions[".ts"];
    const originalResolve = Module._resolveFilename;
    require.extensions[".ts"] = (mod, file) => {
        const compiled = ts.transpileModule(fs.readFileSync(file, "utf8"), {
            compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022},
        }).outputText;
        mod._compile(compiled, file);
    };
    Module._resolveFilename = function (spec, parent, ...rest) {
        try {
            return originalResolve.call(this, spec, parent, ...rest);
        } catch (err) {
            if (err.code === "MODULE_NOT_FOUND" && spec.startsWith(".") && parent?.filename) {
                const candidate = path.resolve(path.dirname(parent.filename), `${spec}.ts`);
                if (fs.existsSync(candidate)) return candidate;
            }
            throw err;
        }
    };
    try {
        return require(abs);
    } finally {
        if (originalLoad) require.extensions[".ts"] = originalLoad;
        else delete require.extensions[".ts"];
        Module._resolveFilename = originalResolve;
    }
}

(async () => {
    console.log("=== v4.0 小驴打卡瘦身、异步 Confirm、增量同步 Fail-Closed 与产物验收 ===");

    // 1. 主包体积瘦身与 0 :has( 校验
    const BASELINE_INDEX_JS_BYTES = 3225081;
    const indexJsPath = path.join(distDir, "index.js");
    const indexCssPath = path.join(distDir, "index.css");
    assert.ok(fs.existsSync(indexJsPath), "dist/index.js 必须存在（先执行 build）");
    assert.ok(fs.existsSync(indexCssPath), "dist/index.css 必须存在");
    const indexJsSize = fs.statSync(indexJsPath).size;
    const savedBytes = BASELINE_INDEX_JS_BYTES - indexJsSize;
    assert.ok(
        savedBytes >= 1000 * 1000,
        `dist/index.js 净瘦身必须 >= 1.0 MB，基线=${BASELINE_INDEX_JS_BYTES} B，当前=${indexJsSize} B，减少=${savedBytes} B`,
    );

    const indexJsText = fs.readFileSync(indexJsPath, "utf8");
    assert.equal(indexJsText.includes("lvx-orb__node"), false, "dist/index.js 不得再同步内联 1.07MB ./render/ui/lv-ui 展柜全套组件");
    assert.equal(indexJsText.includes("lvx-bento"), false, "dist/index.js 不得保留无关 lvx-bento 展柜代码");

    const indexCssText = fs.readFileSync(indexCssPath, "utf8");
    assert.equal(indexCssText.includes(":has("), false, "dist/index.css 必须保持 0 :has( 选择器");

    // 2. 分包 0 require() 与 plugin.json publish.resources 校验
    const expectedNewChunks = [
        "archived-view.chunk.js",
        "editor-view.chunk.js",
        "occasions-view.chunk.js",
        "review-view.chunk.js",
        "settings-view.chunk.js",
        "source-sandbox.chunk.js",
        "weread-adapter.chunk.js",
        "yeguif-adapter.chunk.js",
    ];
    const pluginJson = JSON.parse(fs.readFileSync(path.join(root, "plugin.json"), "utf8"));
    assert.ok(Array.isArray(pluginJson.publish?.resources), "plugin.json 必须声明 publish.resources");
    for (const chunkName of expectedNewChunks) {
        const chunkPath = path.join(distDir, chunkName);
        assert.ok(fs.existsSync(chunkPath), `缺失 chunk 产物: ${chunkName}`);
        const chunkCode = fs.readFileSync(chunkPath, "utf8");
        const requireMatches = chunkCode.match(/\brequire\(/g) || [];
        assert.equal(requireMatches.length, 0, `${chunkName} 必须为 0 require() 自包含分包，实际: ${requireMatches.length}`);
        assert.ok(pluginJson.publish.resources.includes(chunkName), `publish.resources 必须收录 ${chunkName}`);
    }
    for (const kitName of ["lv-kit-ai-hub.js", "lv-kit-ba-store.js", "lv-kit-compass.js", "lv-kit-compass-daily.js", "lv-kit-compass-dock.js", "lv-kit-reconcile.js", "lv-kit-vault.js", "lv-sponsor-card.png"]) {
        assert.ok(pluginJson.publish.resources.includes(kitName), `publish.resources 必须收录 ${kitName}`);
    }

    // 3. 清理残留同步 window.confirm 校验
    const srcDir = path.join(root, "src");
    const walkTs = (dir, out = []) => {
        for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
            const p = path.join(dir, entry.name);
            if (entry.isDirectory()) walkTs(p, out);
            else if (entry.name.endsWith(".ts")) out.push(p);
        }
        return out;
    };
    const confirmViolations = [];
    for (const file of walkTs(srcDir)) {
        const code = fs.readFileSync(file, "utf8");
        if (/\bwindow\.confirm\s*\(/.test(code)) {
            confirmViolations.push(path.relative(root, file));
        }
    }
    assert.deepEqual(confirmViolations, [], `src/ 不得再保留任何同步 window.confirm 调用: ${confirmViolations.join(", ")}`);

    // 4. 动态 chunk 缺失显式失败降级 + 重试恢复校验（editor / occasions / settings）
    const originalRequire = Module.prototype.require;
    for (const key of Object.keys(require.cache)) {
        if (key.startsWith(distDir)) delete require.cache[key];
    }
    delete globalThis.webpackChunksiyuan_checkin;

    let failChunkLoad = true;
    const createMockEl = (tag) => {
        const attrs = new Map();
        return {
            tagName: String(tag || "div").toUpperCase(),
            nodeType: 1,
            isConnected: true,
            dataset: {},
            style: {setProperty() {}, removeProperty() {}},
            classList: {add() {}, remove() {}, toggle() {}, contains: () => false},
            innerHTML: "",
            outerHTML: "<div></div>",
            src: "",
            onload: null,
            onerror: null,
            setAttribute(k, v) { attrs.set(k, String(v)); },
            getAttribute(k) { return attrs.get(k) ?? null; },
            hasAttribute(k) { return attrs.has(k); },
            addEventListener() {},
            removeEventListener() {},
            appendChild(c) { return c; },
            remove() {},
            insertAdjacentHTML() {},
            querySelector: () => null,
            querySelectorAll: () => [],
            closest: () => null,
            focus() {},
        };
    };
    const prevWindow = global.window;
    const prevDocument = global.document;
    global.window = {
        location: {protocol: "http:", pathname: "/stage/build/desktop/", origin: "http://127.0.0.1:6806"},
        addEventListener() {},
        removeEventListener() {},
        setTimeout,
        clearTimeout,
        setInterval,
        clearInterval,
        cancelAnimationFrame() {},
        requestAnimationFrame: (fn) => setTimeout(fn, 0),
        matchMedia: () => ({matches: false, addEventListener() {}, removeEventListener() {}}),
    };
    global.document = {
        addEventListener() {},
        removeEventListener() {},
        getElementById: () => null,
        querySelector: () => null,
        querySelectorAll: () => [],
        getElementsByTagName: () => [],
        createElement: createMockEl,
        head: {
            appendChild(script) {
                if (script?.href && !script.src) {
                    /* T-W3-01: lazy surface chunks also load .chunk.css via <link>. */
                    setTimeout(() => script.onload?.({type: "load", target: script}), 0);
                    return;
                }
                if (!script?.src) return;
                const fileName = path.basename(script.src);
                if (fileName.startsWith("lv-kit-")) {
                    require(path.join(distDir, fileName));
                    setTimeout(() => script.onload?.(), 0);
                    return;
                }
                if (failChunkLoad) {
                    setTimeout(() => script.onerror?.({type: "error", target: script}), 0);
                    return;
                }
                require(path.join(distDir, fileName));
                setTimeout(() => script.onload?.(), 0);
            },
        },
        body: createMockEl("body"),
        documentElement: createMockEl("html"),
    };
    Module.prototype.require = function (id) {
        if (id === "siyuan") {
            return {
                Plugin: class {
                    constructor() { this.name = "siyuan-checkin"; this.data = {}; this.eventBus = {on() {}, off() {}}; }
                    addTopBar() { return createMockEl("button"); }
                    addDock() {}
                    addTab() {}
                    addCommand() {}
                    addIcons() {}
                    loadData(k) { return Promise.resolve(this.data[k]); }
                    saveData(k, v) { this.data[k] = v; return Promise.resolve(); }
                },
                Dialog: class { constructor() { this.element = createMockEl("div"); } destroy() {} },
                getFrontend: () => "desktop",
                fetchSyncPost: async () => ({code: 0}),
                openTab: async () => {},
                openMobileFileById: async () => {},
            };
        }
        return originalRequire.apply(this, arguments);
    };
    try {
        const mod = require(indexJsPath);
        const PluginClass = mod.default || mod;
        const plugin = new PluginClass();
        plugin.onload();
        await plugin.onLayoutReady();
        const mockRoot = createMockEl("div");
        plugin.ensureRootContext(mockRoot);

        // 4a. 负向测试：editor / occasions / settings 缺失时返回 null 且呈现带重试按钮的错误态
        assert.equal(await mod.loadEditorModule(), null);
        assert.equal(mod.getEditorModuleState(), "error");
        const edErr = plugin.renderEditor(mockRoot);
        assert.ok(edErr.includes('data-chunk-state="error"') && edErr.includes('role="alert"') && edErr.includes('data-chunk="editor"'));

        assert.equal(await mod.loadOccasionsModule(), null);
        assert.equal(mod.getOccasionsModuleState(), "error");
        const occErr = plugin.renderOccasions(mockRoot);
        assert.ok(occErr.includes('data-chunk-state="error"') && occErr.includes('role="alert"') && occErr.includes('data-chunk="occasions"'));

        assert.equal(await mod.loadSettingsModule(), null);
        assert.equal(mod.getSettingsModuleState(), "error");
        const setErr = plugin.renderSettings(mockRoot);
        assert.ok(setErr.includes('data-chunk-state="error"') && setErr.includes('role="alert"') && setErr.includes('data-chunk="settings"'));

        // 4b. 正向恢复：允许重试后正常加载渲染
        failChunkLoad = false;
        assert.ok(typeof (await mod.loadEditorModule())?.renderEditorView === "function");
        assert.equal(mod.getEditorModuleState(), "ready");
        assert.ok(plugin.renderEditor(mockRoot).includes("lc-checkin--editor"));

        assert.ok(typeof (await mod.loadOccasionsModule())?.renderOccasionsView === "function");
        assert.equal(mod.getOccasionsModuleState(), "ready");
        assert.ok(plugin.renderOccasions(mockRoot).includes("lc-checkin--occasions"));

        assert.ok(typeof (await mod.loadSettingsModule())?.renderSettingsView === "function");
        assert.equal(mod.getSettingsModuleState(), "ready");
        assert.ok(plugin.renderSettings(mockRoot).includes("lc-checkin--settings"));
        plugin.onunload();
        await new Promise((resolve) => setTimeout(resolve, 60));
    } finally {
        Module.prototype.require = originalRequire;
        global.window = prevWindow;
        global.document = prevDocument;
    }

    // 5. occasion-siyuan-sync.ts 增量同步正向与严格 Fail-Closed 负向回归
    const {
        syncOccasionToSiyuanBlock,
        incrementalUpdateExistingOccasionTaskBlock,
        OccasionTaskBlockReadError,
        OccasionTaskBlockMissingError,
        OccasionTaskBlockStructureError,
    } = loadTsModule("src/features/occasion-siyuan-sync.ts");

    const baseOcc = {
        id: "occ-v4-1",
        name: "周年体检",
        kind: "scheduled",
        category: "scheduled",
        date: "2026-12-01",
        recurrence: "once",
        enabled: true,
        priority: "high",
        note: "空腹",
        completedDates: [],
        blockId: "20261130090000-occ0001",
    };
    const syncOpts = {notebookId: "nb-1", todayKey: "2026-11-30", nowMs: 1796000000000, bookDocId: "book-1"};

    // 5a. 正向：仅完成态变更 -> 0 次 updateBlock，仅更新 marker 与自有属性，绝不覆写 Task Horizon 属性/子块
    {
        const calls = [];
        const post = async (url, body) => {
            calls.push({url, body});
            if (url === "/api/query/sql") {
                return {
                    code: 0,
                    data: [{
                        id: baseOcc.blockId,
                        type: "i",
                        subtype: "t",
                        markdown: "- [ ] 📌 周年体检\n  - 用户手写子块：挂号科室外链",
                    }],
                };
            }
            return {code: 0, data: null};
        };
        const res = await syncOccasionToSiyuanBlock(post, {...baseOcc, completedDates: ["2026-12-01"]}, syncOpts);
        assert.equal(res.ok, true);
        assert.equal(calls.some((c) => c.url === "/api/block/updateBlock"), false, "仅完成态变化严禁整块 updateBlock 覆写子块");
        const markerCall = calls.find((c) => c.url === "/api/block/updateTaskListItemMarker");
        assert.deepEqual(markerCall?.body, {id: baseOcc.blockId, marker: "x"});
        const attrCall = calls.find((c) => c.url === "/api/attr/setBlockAttrs");
        assert.deepEqual(attrCall?.body?.attrs, {
            "custom-lv-occasion-id": baseOcc.id,
            "custom-lv-occasion-category": "scheduled",
            "custom-status": "done",
        });
        assert.equal("custom-priority" in (attrCall?.body?.attrs ?? {}), false, "不得覆写 Task Horizon custom-priority");
        assert.equal("custom-remark" in (attrCall?.body?.attrs ?? {}), false, "不得覆写 Task Horizon custom-remark");
        assert.equal("custom-completion-time" in (attrCall?.body?.attrs ?? {}), false, "不得覆写 Task Horizon custom-completion-time");
    }

    // 5b. 正向：标题变化 -> 仅更新首段落子块（NodeParagraph），不整块覆写 NodeListItem
    {
        const calls = [];
        const childParaId = "20261130090000-par0001";
        const post = async (url, body) => {
            calls.push({url, body});
            if (url === "/api/query/sql") {
                if (body.stmt.includes("WHERE id =")) {
                    return {code: 0, data: [{id: baseOcc.blockId, type: "i", subtype: "t", markdown: "- [ ] 📌 旧标题\n  - 用户手写子块"}]};
                }
                if (body.stmt.includes("WHERE parent_id =")) {
                    return {code: 0, data: [{id: childParaId, type: "p"}, {id: "20261130090000-sub0002", type: "l"}]};
                }
            }
            return {code: 0, data: null};
        };
        const res = await syncOccasionToSiyuanBlock(post, baseOcc, syncOpts);
        assert.equal(res.ok, true);
        const childQuery = calls.find((c) => c.url === "/api/query/sql" && c.body.stmt.includes("WHERE parent_id ="));
        assert.match(String(childQuery?.body?.stmt || ""), /LIMIT\s+1\b/, "子块查询必须显式 LIMIT 1，避免默认 64 行截断");
        const updates = calls.filter((c) => c.url === "/api/block/updateBlock");
        assert.equal(updates.length, 1);
        assert.deepEqual(updates[0].body, {
            id: childParaId,
            data: "📌 周年体检",
            dataType: "markdown",
        });
    }

    // 5c. 负向 1：主块 SQL 读取失败 -> fail-closed 抛 OccasionTaskBlockReadError 且 0 写请求
    {
        const calls = [];
        await assert.rejects(
            incrementalUpdateExistingOccasionTaskBlock(async (url, body) => {
                calls.push({url, body});
                if (url === "/api/query/sql") return {code: -1, msg: "simulated sql read error"};
                return {code: 0, data: null};
            }, baseOcc.blockId, baseOcc, syncOpts),
            OccasionTaskBlockReadError,
        );
        assert.deepEqual(calls.filter((c) => c.url !== "/api/query/sql"), [], "主块 SQL 失败必须 0 写请求");
    }

    // 5d. 负向 2：主块 SQL 返回空结果 -> fail-closed 抛 OccasionTaskBlockMissingError 且 0 写请求
    {
        const calls = [];
        await assert.rejects(
            incrementalUpdateExistingOccasionTaskBlock(async (url, body) => {
                calls.push({url, body});
                if (url === "/api/query/sql") return {code: 0, data: []};
                return {code: 0, data: null};
            }, baseOcc.blockId, baseOcc, syncOpts),
            OccasionTaskBlockMissingError,
        );
        assert.deepEqual(calls.filter((c) => c.url !== "/api/query/sql"), [], "主块空结果必须 0 写请求");
    }

    // 5e. 负向 3：主块首行非合法任务项 -> fail-closed 抛 OccasionTaskBlockStructureError 且 0 写请求
    {
        const calls = [];
        await assert.rejects(
            incrementalUpdateExistingOccasionTaskBlock(async (url, body) => {
                calls.push({url, body});
                if (url === "/api/query/sql") return {code: 0, data: [{id: baseOcc.blockId, type: "i", subtype: "t", markdown: "非任务结构"}]};
                return {code: 0, data: null};
            }, baseOcc.blockId, baseOcc, syncOpts),
            OccasionTaskBlockStructureError,
        );
        assert.deepEqual(calls.filter((c) => c.url !== "/api/query/sql"), [], "首行非任务结构必须 0 写请求");
    }

    // 5f. 负向 4：正文变更时子块 SQL 失败 -> fail-closed 抛 OccasionTaskBlockReadError 且 0 写请求（含 marker/attrs）
    {
        const calls = [];
        await assert.rejects(
            incrementalUpdateExistingOccasionTaskBlock(async (url, body) => {
                calls.push({url, body});
                if (url === "/api/query/sql") {
                    if (body.stmt.includes("WHERE id =")) {
                        return {code: 0, data: [{id: baseOcc.blockId, type: "i", subtype: "t", markdown: "- [ ] 📌 旧标题"}]};
                    }
                    return {code: -1, msg: "simulated child query failure"};
                }
                return {code: 0, data: null};
            }, baseOcc.blockId, {...baseOcc, completedDates: ["2026-12-01"]}, syncOpts),
            OccasionTaskBlockReadError,
        );
        assert.deepEqual(calls.filter((c) => c.url !== "/api/query/sql"), [], "子块 SQL 失败必须 0 写请求");
    }

    // 5g. 负向 5：正文变更时缺失首段落子块或首子块非 p -> fail-closed 抛 OccasionTaskBlockStructureError 且 0 写请求
    for (const childRows of [[], [{id: "20261130090000-lst0001", type: "l"}]]) {
        const calls = [];
        await assert.rejects(
            incrementalUpdateExistingOccasionTaskBlock(async (url, body) => {
                calls.push({url, body});
                if (url === "/api/query/sql") {
                    if (body.stmt.includes("WHERE id =")) {
                        return {code: 0, data: [{id: baseOcc.blockId, type: "i", subtype: "t", markdown: "- [ ] 📌 旧标题"}]};
                    }
                    return {code: 0, data: childRows};
                }
                return {code: 0, data: null};
            }, baseOcc.blockId, {...baseOcc, completedDates: ["2026-12-01"]}, syncOpts),
            OccasionTaskBlockStructureError,
        );
        assert.deepEqual(calls.filter((c) => c.url !== "/api/query/sql"), [], "异常子块结构必须 0 写请求");
    }

    console.log(`🎉 v4.0 小驴打卡验收全部通过（dist/index.js: ${(indexJsSize / 1024).toFixed(1)} KiB，净瘦身 ${(savedBytes / 1024).toFixed(1)} KiB）！`);
    process.exit(0);
})().catch((err) => {
    console.error(err);
    process.exit(1);
});
