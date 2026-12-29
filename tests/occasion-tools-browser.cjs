/* T-2040（方案 B）交互验收：不构建 dist，直接把 render/occasions.ts + bind-occasions.ts
   及其依赖转译后在真实 Chromium DOM 里挂载，套用当前源码 SCSS。
   覆盖：桌面浮层 / 390 底部抽屉、深浅、Esc、点外关闭、焦点回位、滚动锁、帮助折叠、同步忙碌态。
   用法：node tests/occasion-tools-browser.cjs（CHECKIN_BROWSER 可指定 Chrome 路径） */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");
const sass = require("sass");
const {chromium} = require(process.env.CHECKIN_PLAYWRIGHT_MODULE || "playwright");

const projectRoot = path.join(__dirname, "..");
const sourceRoot = path.join(projectRoot, "src");
const artifactRoot = process.env.CHECKIN_OCCASION_TOOLS_ARTIFACT_DIR || path.join(projectRoot, ".artifacts", "occasion-tools");
const browserPath = process.env.CHECKIN_BROWSER
    || [process.env.ProgramFiles && path.join(process.env.ProgramFiles, "Google", "Chrome", "Application", "chrome.exe"),
        process.env["ProgramFiles(x86)"] && path.join(process.env["ProgramFiles(x86)"], "Google", "Chrome", "Application", "chrome.exe"),
        process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, "Google", "Chrome", "Application", "chrome.exe")]
        .filter(Boolean).find((candidate) => fs.existsSync(candidate));

function sourceModules(entries) {
    const modules = {};
    const visit = (filename) => {
        if (modules[filename]) return;
        const source = fs.readFileSync(path.join(sourceRoot, filename), "utf8");
        modules[filename] = ts.transpileModule(source, {
            compilerOptions: {target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS},
        }).outputText;
        for (const {fileName: name} of ts.preProcessFile(source).importedFiles) {
            if (!name.startsWith(".") || name.endsWith(".scss")) continue;
            const base = path.posix.normalize(path.posix.join(path.posix.dirname(filename), name));
            for (const candidate of [`${base}.ts`, `${base}/index.ts`]) {
                if (fs.existsSync(path.join(sourceRoot, candidate))) { visit(candidate); break; }
            }
        }
    };
    entries.forEach(visit);
    return modules;
}

function compiledCss() {
    const order = ["tokens", "components", "components/_review-scoped", "components/_settings-scoped", "components/_occasions-scoped", "components/_editor-scoped", "components/_archived-scoped", "workbench", "content-responsive", "maintenance-responsive", "interaction-states", "review-detail", "review-workspace", "polish"];
    return order.map((name) => sass.compile(path.join(sourceRoot, "ui", `${name}.scss`), {loadPaths: [path.join(sourceRoot, "ui"), path.join(sourceRoot, "ui", "components")]}).css).join("\n");
}

(async () => {
    assert.ok(browserPath, "BLOCKED: Chrome/Chromium not found; set CHECKIN_BROWSER");
    fs.mkdirSync(artifactRoot, {recursive: true});
    const modules = sourceModules(["render/occasions.ts", "render/bind-occasions.ts"]);
    const css = compiledCss();
    const browser = await chromium.launch({headless: true, executablePath: browserPath});
    const results = {};
    try {
        const page = await browser.newPage({viewport: {width: 1240, height: 900}, deviceScaleFactor: 1});
        const errors = [];
        page.on("pageerror", (error) => errors.push(error.message));
        await page.route("**/*", (route) => route.abort());
        await page.setContent(`<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><style>
            :root{--b3-theme-on-background:#202124;--b3-theme-on-surface-light:#6f7378;--b3-theme-background:#fff;--b3-theme-surface:#f7f7f6;--b3-theme-surface-lighter:#eeeeec;--b3-border-color:#dededb;--b3-font-family:"Segoe UI","Microsoft YaHei",Arial,sans-serif}
            body{margin:0;background:#F6F7FA;font-family:var(--b3-font-family)}
            #stage{display:grid;gap:20px;padding:16px;justify-content:start}
            .frame{position:relative;overflow:hidden;border:1px solid #d9dbe8;border-radius:16px;background:#F6F7FA}
            .frame--desktop{width:1180px;height:760px}
            .frame--mobile{width:390px;height:844px;border-radius:24px}
            .frame > .surface, .b3-dialog__content > .surface{width:100%;height:100%;overflow:auto}
            .frame .b3-dialog{position:absolute;inset:0}
            .frame .b3-dialog__scrim{position:absolute;inset:0;background:rgba(16,18,30,.32)}
            .frame .b3-dialog__container{position:absolute;inset:0;display:flex;flex-direction:column}
            .frame .b3-dialog__body{flex:1;min-height:0;overflow:hidden;display:flex;flex-direction:column}
            .frame .b3-dialog__content{flex:1;min-height:0;overflow:hidden}
        </style></head><body><div id="stage"></div></body></html>`);
        await page.addStyleTag({content: css});
        await page.evaluate(dicts => { globalThis.__LV_CHECKIN_I18N__ = dicts; }, require("./i18n-browser-bootstrap.cjs")());
    await page.evaluate(({modules}) => {
            const cache = new Map();
            const resolve = (from, name) => {
                const parts = from.split("/").slice(0, -1);
                for (const part of name.split("/")) {
                    if (part === "..") parts.pop();
                    else if (part !== ".") parts.push(part);
                }
                return `${parts.join("/")}.ts`;
            };
            const load = (filename) => {
                if (cache.has(filename)) return cache.get(filename).exports;
                if (!modules[filename]) throw new Error(`Missing source module: ${filename}`);
                const module = {exports: {}};
                cache.set(filename, module);
                const localRequire = (name) => {
                    if (!name.startsWith(".")) {
                        if (name === "siyuan") return {
                            Dialog: class {}, getFrontend: () => "desktop", showMessage() {}, fetchSyncPost() { return Promise.resolve({code: 0, data: {}}); },
                        };
                        return {};
                    }
                    return load(resolve(filename, name));
                };
                new Function("require", "module", "exports", modules[filename])(localRequire, module, module.exports);
                return module.exports;
            };
            window.__load = load;
        }, {modules});
        const rendered = await page.evaluate(() => {
            const i18n = window.__load("i18n.ts");
            i18n.setPluginLanguage("zh-CN");
            const render = window.__load("render/occasions.ts");
            /* 真机顺序复刻：lv-kit 表面栈的 window 捕获 Esc 往往先于插件模块注册
               （通知卡 / 快速弹窗先入栈），且它 dismiss 后会 stopImmediatePropagation——
               真机 6807 上就是这样把快速弹窗关掉、面板还开着的。先把栈建起来，
               让“更早的捕获者”是真实的 lv-kit，而不是测试自己造的假监听。 */
            const lvKit = window.__load("render/lv-notice-kit.ts");
            if (!lvKit?.lvSurfaceStack?.push) throw new Error("lv-kit surface stack is unavailable");
            lvKit.lvSurfaceStack.push({id: "test-bootstrap", type: "dialog", dismiss: () => true});
            lvKit.lvSurfaceStack.pop("test-bootstrap");
            /* 再加载绑定模块 = 模拟插件 onload：模块级 Esc 通道在表面栈之后注册，
               只有表面栈没接管时才有机会跑（兜底路径）。 */
            const bind = window.__load("render/bind-occasions.ts");
            const now = new Date();
            const iso = (date) => date.toISOString();
            const dateKey = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
            const inDays = (days) => dateKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() + days));
            const annual = (month, day) => `${now.getFullYear()}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
            const base = (extra) => ({recurrence: "annual", calendar: "solar", remindBeforeDays: 3, note: "", enabled: true, completedDates: [], createdAt: iso(now), updatedAt: iso(now), ...extra});
            const occasionStore = {version: 1, occasions: [
                base({id: "occ-wedding", name: "结婚纪念日", kind: "anniversary", category: "anniversary", date: annual(6, 18), remindBeforeDays: 7}),
                base({id: "occ-mom", name: "妈妈生日", kind: "birthday", category: "birthday", date: annual(11, 2), calendar: "lunar", remindBeforeDays: 3}),
                base({id: "occ-rent", name: "房租到期", kind: "scheduled", category: "renewal", date: inDays(12), recurrence: "monthly", monthlySubtype: "byday", remindBeforeDays: 3, priority: "high"}),
                base({id: "occ-trip", name: "京都旅行", kind: "scheduled", category: "scheduled", date: inDays(26), recurrence: "once", remindBeforeDays: 7, note: "提前订岚山小火车"}),
            ]};
            const ctx = {
                occasionStore, appearance: "light", taskHorizonAvailable: true, occasionBookMirror: true, federatedEntries: [],
                occasionSearchQuery: "", occasionStatusFilter: "all", occasionKindFilter: "all", occasionTimeFilter: "all",
                occasionSortMode: "next", occasionTemplatesOpen: false, occasionTemplateCategory: "recommended",
                noteExpandedIds: new Set(), occurrenceMoves: {}, submitting: false, deletingOccasionIds: new Set(),
                occasionActionBusyIds: new Set(), occToolsOpen: false, helpOpen: false, quickDraftText: "",
            };
            const state = {...ctx};
            window.__state = state;
            window.__renderCtx = ctx;
            const mount = (frameId, width, appearance, options = {}) => {
                const stage = document.querySelector("#stage");
                const frame = document.createElement("div");
                frame.className = `frame frame--${width <= 640 ? "mobile" : "desktop"}`;
                frame.dataset.appearance = appearance;
                const surface = document.createElement("div");
                surface.id = `surface-${frameId}`;
                surface.className = "surface";
                let mountParent = frame;
                let dialogEl = null;
                if (options.dialog) {
                    /* 快速弹窗壳：scrim + container + body + content；Esc 关闭走三个位置的监听，
                       和真机一致（弹窗 shell 捕获 / root 冒泡 / 表面栈 window 冒泡）。 */
                    frame.innerHTML = `<div class="b3-dialog lc-checkin-dialog-root"><div class="b3-dialog__scrim"></div><div class="b3-dialog__container lc-checkin-dialog"><div class="b3-dialog__body"><div class="b3-dialog__content lc-checkin-dialog-host"></div></div></div></div>`;
                    const content = frame.querySelector(".b3-dialog__content");
                    content.appendChild(surface);
                    dialogEl = frame.querySelector(".b3-dialog");
                    window.__dialogLog = window.__dialogLog || [];
                    /* 同时只让"最上面那个弹窗"响应 Esc（真机也只有一个前台弹窗）。 */
                    window.__activeDialog = dialogEl;
                    const isActive = () => window.__activeDialog === dialogEl && dialogEl.isConnected;
                    if (options.hostileCapture) {
                        /* 快速弹窗在真机上就是 lv-kit 表面栈的一层（默认 200 档），
                           Esc 由 lv-kit 的 window 捕获先执行、dismiss 后 stopImmediatePropagation。
                           这里用同一张真实的栈注册，复现抢占顺序。 */
                        const quickSurfaceId = `test-quick-dialog-${frameId}`;
                        window.__quickSurfaceIds = window.__quickSurfaceIds || {};
                        window.__quickSurfaceIds[frameId] = quickSurfaceId;
                        window.__load("render/lv-notice-kit.ts").lvSurfaceStack.push({
                            id: quickSurfaceId,
                            type: "dialog",
                            dismiss: () => {
                                if (!isActive()) return false;
                                window.__dialogLog.push("surface:quick-dialog");
                                dialogEl.remove();
                                return true;
                            },
                        });
                    }
                    dialogEl.addEventListener("keydown", (event) => {
                        if (event.key !== "Escape" || !isActive()) return;
                        window.__dialogLog.push("dialog-element-capture");
                        event.preventDefault();
                        event.stopPropagation();
                        dialogEl.remove();
                    }, true);
                    window.__dialogEl = dialogEl;
                    window.__dialogSurface = surface;
                } else {
                    mountParent.appendChild(surface);
                }
                stage.appendChild(frame);
                const root = document.createElement("div");
                root.innerHTML = render.renderOccasionsView({...ctx, appearance}, undefined);
                const element = root.firstElementChild;
                element.dataset.appearance = appearance;
                /* 真机上 lc-mobile 挂在宿主 surface 上（index.ts：root.classList.toggle("lc-mobile")），
                   .lc-checkin 在它内部；这里保持一致。 */
                surface.classList.toggle("lc-mobile", Boolean(options.mobileFrontend));
                surface.appendChild(element);
                if (options.dialog) {
                    /* root 冒泡 Esc（plugin-ops.bindDialogCloseFor 的同位监听）。 */
                    element.addEventListener("keydown", (event) => {
                        if (event.key !== "Escape" || event.defaultPrevented) return;
                        if (window.__activeDialog !== dialogEl || !dialogEl?.isConnected) return;
                        window.__dialogLog.push("root-bubble");
                        event.preventDefault();
                        dialogEl.remove();
                    });
                }
                const hostState = {...state, ...ctx};
                const host = {
                    occasionStore, occasionSearchQuery: "", occasionStatusFilter: "all", occasionKindFilter: "all", occasionTimeFilter: "all",
                    occasionTemplatesOpen: false, occasionTemplateCategory: "recommended",
                    occasionStateForRoot: () => hostState,
                    setOccasionStateForRoot: (_root, patch) => Object.assign(hostState, patch),
                    pageForRoot: () => "occasions",
                    isSurfaceRoot: () => true,
                    bindDialogClose() {}, bindMobileNav() {},
                    showToday() {}, showReview() {}, showInsights() {}, showMore() {},
                    render() {}, renderOccasionSurfaces() {},
                    enqueueMutation: (operation) => Promise.resolve(operation()),
                    syncOccasionLunarHint() {},
                    persistOccasions: async () => {},
                    updateOccasion: async () => ({}),
                    saveOccasionForm: async () => ({}),
                    createOccasionLinkedItem: async () => ({}),
                    exportOccasionsIcs: async () => { window.__exportClicks = (window.__exportClicks || 0) + 1; },
                    syncAllOccasionsToBook: () => new Promise((resolve) => { window.__resolveSync = () => resolve({synced: 4, docId: "doc"}); }),
                    syncBirthdaysFromContacts: async () => ({ok: true, count: 0}),
                    openOccasionBookDoc: async () => {},
                    openOccasionTaskHorizonView: async () => {},
                    importOccasionsIcs: async () => {},
                };
                bind.bindOccasionsHandlers(element, host);
                return {element, host, hostState, dialogEl};
            };
            window.__mount = mount;
            window.__renderOccasions = render;
            window.__bindOccasions = bind;
            window.__frames = {
                desktop: mount("desktop", 1180, "light"),
                mobile: mount("mobile", 390, "light"),
                desktopDark: mount("desktop-dark", 1180, "dark"),
                mobileDark: mount("mobile-dark", 390, "dark"),
            };
            return {mounted: Object.keys(window.__frames)};
        });
        assert.deepEqual(rendered.mounted.sort(), ["desktop", "desktopDark", "mobile", "mobileDark"]);

        const interact = async (frameKey, action) => page.evaluate(async ({frameKey, action}) => {
            const frame = window.__frames[frameKey];
            const root = frame.element;
            const toggle = root.querySelector("[data-occ-tools-toggle]");
            const panel = root.querySelector(".lc-checkin__occ-tools-panel");
            const isOpen = () => root.querySelector("[data-occ-tools]").dataset.open;
            const scroller = root.parentElement;
            const active = () => document.activeElement === panel ? "panel" : document.activeElement === toggle ? "toggle" : (document.activeElement?.tagName || "other");
            if (action === "open") { toggle.click(); return {open: isOpen(), expanded: toggle.getAttribute("aria-expanded"), display: getComputedStyle(panel).display, active: active()}; }
            if (action === "escape") { window.dispatchEvent(new KeyboardEvent("keydown", {key: "Escape", bubbles: true, cancelable: true})); return {open: isOpen(), expanded: toggle.getAttribute("aria-expanded"), active: active(), overflow: scroller.style.overflowY}; }
            if (action === "outside") {
                if (isOpen() !== "true") toggle.click();
                document.body.dispatchEvent(new PointerEvent("pointerdown", {bubbles: true}));
                return {open: isOpen()};
            }
            if (action === "sheet") {
                if (isOpen() !== "true") {
                    scroller.scrollIntoView({block: "center"});
                    toggle.click();
                }
                await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
                return {
                    open: isOpen(),
                    sheet: root.classList.contains("lc-checkin--occ-tools-sheet"),
                    position: getComputedStyle(panel).position,
                    overflow: scroller.style.overflowY,
                    panelWidth: Math.round(panel.getBoundingClientRect().width),
                    rootWidth: Math.round(root.clientWidth),
                    surfaceWidth: Math.round(scroller.getBoundingClientRect().width),
                    panelBottom: Math.round(panel.getBoundingClientRect().bottom),
                    frameBottom: Math.round(scroller.getBoundingClientRect().bottom),
                    panelHeight: Math.round(panel.getBoundingClientRect().height),
                    panelScrollHeight: panel.scrollHeight,
                    panelMaxHeight: getComputedStyle(panel).maxHeight,
                    panelBottomCss: getComputedStyle(panel).bottom,
                    surfaceHeight: Math.round(scroller.getBoundingClientRect().height),
                    innerHeight: window.innerHeight,
                };
            }
            if (action === "help") {
                const help = root.querySelector("[data-occasion-help]");
                help.querySelector("summary").click();
                await new Promise((resolve) => setTimeout(resolve, 60));
                return {open: help.open, visible: Boolean(help.querySelector(".lc-checkin__occasion-more-help")?.getClientRects().length), state: frame.hostState.helpOpen};
            }
            if (action === "narrow") {
                const frameRoot = root;
                frameRoot.style.width = "320px";
                await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
                const title = frameRoot.querySelector(".lc-checkin__title").getBoundingClientRect();
                const tools = frameRoot.querySelector("[data-occ-tools-toggle]").getBoundingClientRect();
                const header = frameRoot.querySelector(".lc-checkin__editor-header").getBoundingClientRect();
                const result = {title: {x: Math.round(title.x), w: Math.round(title.width), y: Math.round(title.y)}, tools: {x: Math.round(tools.x), y: Math.round(tools.y)}, header: {y: Math.round(header.y), h: Math.round(header.height)}, overlap: title.right > tools.left, headerSW: frameRoot.querySelector(".lc-checkin__editor-header").scrollWidth};
                frameRoot.style.width = "";
                await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
                return result;
            }
            if (action === "groups") return [...root.querySelectorAll(".lc-checkin__occ-tools-label")].map((el) => el.textContent.trim());
            if (action === "oldfold") return Boolean(root.querySelector(".lc-checkin__occasion-more-fold"));
            if (action === "syncbusy") {
                const button = root.querySelector("[data-action='sync-occasions-book']");
                button.click();
                const busy = {disabled: button.disabled, ariaBusy: button.getAttribute("aria-busy")};
                window.__resolveSync?.();
                return busy;
            }
            if (action === "export") {
                const button = root.querySelector("[data-action='export-occasion-ics']");
                button.click();
                return {clicks: window.__exportClicks || 0, open: isOpen()};
            }
            return null;
        }, {frameKey, action});

        results.groups = await interact("desktop", "groups");
        results.header = await page.evaluate(() => {
            const root = window.__frames.mobile.element;
            const header = root.querySelector(".lc-checkin__editor-header");
            const toggle = root.querySelector("[data-occ-tools-toggle]");
            const plus = root.querySelector("[data-action='new-occasion']");
            const pos = root.querySelector(".lc-checkin__occasion-positioning");
            const rect = (el) => { const r = el.getBoundingClientRect(); return {y: Math.round(r.y), h: Math.round(r.height)}; };
            return {header: rect(header), toggle: rect(toggle), plus: rect(plus), positioning: rect(pos)};
        });
        assert.ok(results.header.header.h <= 56, "390 header keeps one compact row");
        assert.ok(results.header.toggle.y >= results.header.header.y - 4 && results.header.toggle.y < results.header.header.y + results.header.header.h,
            "tools trigger stays inside the header");
        assert.ok(results.header.plus.y >= results.header.header.y - 4 && results.header.plus.y < results.header.header.y + results.header.header.h,
            "new-occasion button stays inside the header");
        assert.ok(results.header.positioning.y >= results.header.header.y + results.header.header.h,
            "header does not overlap the positioning line");
        results.narrow = await interact("mobile", "narrow");
        assert.equal(results.narrow.overlap, false, "320 header keeps title and tools from colliding");
        assert.ok(results.narrow.headerSW <= 320, "320 header does not overflow sideways");
        assert.deepEqual(results.groups, ["同步与联动", "视图", "数据"], "panel groups follow the decided order");
        assert.equal(await interact("desktop", "oldfold"), false, "the old low-frequency fold is gone");

        results.open = await interact("desktop", "open");
        assert.equal(results.open.open, "true");
        assert.equal(results.open.expanded, "true");
        assert.equal(results.open.display, "block");
        assert.equal(results.open.active, "panel", "opening moves focus into the panel");

        results.escape = await interact("desktop", "escape");
        assert.equal(results.escape.open, "false");
        assert.equal(results.escape.expanded, "false");
        assert.equal(results.escape.active, "toggle", "Escape returns focus to the trigger");

        results.outside = await interact("desktop", "outside");
        assert.equal(results.outside.open, "false", "a pointerdown outside closes the panel");

        results.desktopPanel = await page.evaluate(() => {
            const root = window.__frames.desktop.element;
            const toggle = root.querySelector("[data-occ-tools-toggle]");
            toggle.click();
            const panel = root.querySelector(".lc-checkin__occ-tools-panel");
            const rect = panel.getBoundingClientRect();
            const rootRect = root.getBoundingClientRect();
            return {position: getComputedStyle(panel).position, right: Math.round(rootRect.right - rect.right), width: Math.round(rect.width), inViewport: rect.right <= window.innerWidth};
        });
        assert.equal(results.desktopPanel.position, "absolute", "desktop panel is an anchored popover");
        assert.ok(results.desktopPanel.width >= 320, "desktop panel keeps a readable width");

        await page.evaluate(() => {
            const root = window.__frames.mobile.element;
            root.parentElement.scrollIntoView({block: "center"});
        });
        results.mobileSheet = await interact("mobile", "sheet");
        assert.equal(results.mobileSheet.sheet, true, "390 uses the bottom sheet");
        assert.equal(results.mobileSheet.position, "fixed");
        assert.equal(results.mobileSheet.overflow, "hidden", "the sheet locks page scrolling");
        assert.ok(results.mobileSheet.panelWidth <= results.mobileSheet.surfaceWidth, "sheet fits the surface");
        assert.ok(Math.abs(results.mobileSheet.panelBottom - results.mobileSheet.frameBottom) <= 1, "sheet sits on the visible bottom edge");

        results.mobileEscape = await interact("mobile", "escape");
        assert.equal(results.mobileEscape.open, "false");
        assert.equal(results.mobileEscape.overflow, "", "closing restores page scrolling");

        results.help = await interact("desktop", "help");
        assert.equal(results.help.open, true);
        assert.equal(results.help.visible, true, "the button guide expands in place");
        assert.equal(results.help.state, true, "the guide open state is persisted for re-renders");

        results.sync = await interact("desktop", "syncbusy");
        assert.equal(results.sync.disabled, true, "sync button is disabled while running");
        assert.equal(results.sync.ariaBusy, "true");
        results.export = await interact("desktop", "export");
        assert.equal(results.export.clicks, 1);

        /* ---- P1-1 回归：快速弹窗里的 Esc 只关工具面板 ----
           环境按真机搭：lv-kit 表面栈（真实模块、先注册）+ 快速弹窗那一层（200 档）
           + 弹窗 shell 捕获 Esc + root 冒泡 Esc 都在。只要面板打开，只许面板关闭，
           弹窗与其余表面一层都不许开火；焦点必须回到「工具」。 */
        results.dialogSetup = await page.evaluate(() => {
            window.__frames.dialog = window.__mount("dialog", 1180, "light", {dialog: true, hostileCapture: true});
            const toggle = window.__frames.dialog.element.querySelector("[data-occ-tools-toggle]");
            const rect = toggle.getBoundingClientRect();
            return {toggle: [Math.round(rect.width), Math.round(rect.height)]};
        });
        assert.ok(results.dialogSetup.toggle[0] > 0, "quick window renders the tools trigger");

        /* 对照组：面板关闭时同样的 Esc 必须真的能关掉弹窗——证明 lv-kit 表面栈这条
           “更早的捕获者”确实在场并且会关窗，上面"弹窗保留"的断言不是环境里根本没有关闭者。 */
        results.dialogControl = await page.evaluate(() => {
            /* 先关掉所有已开面板，否则 Esc 会被面板（正确）吃掉，对照组就失去意义。 */
            Object.values(window.__frames).forEach((frame) => {
                const wrap = frame?.element?.querySelector?.("[data-occ-tools]");
                const toggle = frame?.element?.querySelector?.("[data-occ-tools-toggle]");
                if (wrap?.dataset.open === "true" && toggle) toggle.click();
            });
            window.__dialogLog.length = 0;
            window.__frames.dialogControl = window.__mount("dialog-control", 1180, "light", {dialog: true, hostileCapture: true});
            window.__controlDialog = window.__frames.dialogControl.dialogEl;
            window.__activeDialog = window.__controlDialog;
            return {alive: Boolean(window.__controlDialog?.isConnected)};
        });
        await page.keyboard.press("Escape");
        results.dialogControlAfter = await page.evaluate(() => ({
            alive: Boolean(window.__controlDialog?.isConnected),
            closedBy: window.__dialogLog || [],
        }));
        assert.equal(results.dialogControl.alive, true);
        assert.equal(results.dialogControlAfter.alive, false, "with the panel closed the quick window does close on Escape (hostile harness works)");
        assert.ok(results.dialogControlAfter.closedBy.length > 0, "lv-kit's surface stack is the earlier window-capture Escape handler in the harness");

        results.dialogBeforeEsc = await page.evaluate(() => {
            const frame = window.__frames.dialog;
            window.__dialogLog.length = 0;
            window.__activeDialog = frame.dialogEl;
            const toggle = frame.element.querySelector("[data-occ-tools-toggle]");
            toggle.click();
            return {
                open: frame.element.querySelector("[data-occ-tools]").dataset.open,
                active: `${document.activeElement?.tagName}.${document.activeElement?.className}`.slice(0, 70),
                sameRoot: Boolean(window.__dbgRoot === frame.element),
                surfaceIds: (window.__LV_SURFACE_STACK__ || []).map((item) => `${item.id}|${item.priority ?? ""}`),
            };
        });
        assert.equal(results.dialogBeforeEsc.open, "true", "the tools panel is open before Escape");
        /* 面板必须真的进了 lv-kit 表面栈，并且排在快速弹窗（200 档）之上——否则 Esc 会先被弹窗吃掉。 */
        assert.ok(results.dialogBeforeEsc.surfaceIds.some((id) => /^lv-checkin-occ-tools-\d+\|300$/.test(id)),
            "the open panel registers a 300-priority layer in lv-kit's surface stack: " + JSON.stringify(results.dialogBeforeEsc.surfaceIds));
        assert.ok(results.dialogBeforeEsc.surfaceIds.findIndex((id) => id.startsWith("lv-checkin-occ-tools-"))
            > results.dialogBeforeEsc.surfaceIds.findIndex((id) => id.startsWith("test-quick-dialog-")),
            "the panel layer sits above the quick-window layer: " + JSON.stringify(results.dialogBeforeEsc.surfaceIds));
        await page.keyboard.press("Escape");
        results.dialogEscape = await page.evaluate(() => {
            const frame = window.__frames.dialog;
            const toggle = frame.element.querySelector("[data-occ-tools-toggle]");
            return {
                dialogAlive: Boolean(frame.dialogEl?.isConnected),
                closedBy: window.__dialogLog || [],
                open: frame.element.querySelector("[data-occ-tools]").dataset.open,
                expanded: toggle.getAttribute("aria-expanded"),
                activeIsToggle: document.activeElement === toggle,
                surfaceIds: (window.__LV_SURFACE_STACK__ || []).map((item) => item.id),
            };
        });
        assert.equal(results.dialogEscape.dialogAlive, true, "Escape only closes the panel; the quick window stays");
        assert.deepEqual(results.dialogEscape.closedBy, [], "no dialog-level Escape closer ran while the panel was open");
        assert.equal(results.dialogEscape.open, "false");
        assert.equal(results.dialogEscape.expanded, "false");
        assert.equal(results.dialogEscape.activeIsToggle, true, "Escape returns focus to the tools trigger");
        assert.equal(results.dialogEscape.surfaceIds.some((id) => id.startsWith("lv-checkin-occ-tools-")), false,
            "the closed panel leaves no ghost layer in the surface stack");
        assert.ok(results.dialogEscape.surfaceIds.includes("test-quick-dialog-dialog"),
            "the quick window is still registered on the surface stack after the panel closed");

        results.dialogOutside = await page.evaluate(async () => {
            const frame = window.__frames.dialog;
            const toggle = frame.element.querySelector("[data-occ-tools-toggle]");
            toggle.click();
            document.body.dispatchEvent(new PointerEvent("pointerdown", {bubbles: true}));
            /* 回焦发生在 pointerdown 默认聚焦之后的一轮任务里（真机语义），等一拍再读。 */
            await new Promise((resolve) => setTimeout(resolve, 0));
            return {
                open: frame.element.querySelector("[data-occ-tools]").dataset.open,
                dialogAlive: Boolean(frame.dialogEl?.isConnected),
                activeIsToggle: document.activeElement === toggle,
                closedBy: window.__dialogLog || [],
            };
        });
        assert.equal(results.dialogOutside.open, "false", "a pointerdown outside closes the panel");
        assert.equal(results.dialogOutside.dialogAlive, true, "closing by outside click keeps the quick window");
        assert.equal(results.dialogOutside.activeIsToggle, true, "outside close returns focus to the tools trigger");

        /* 真鼠标点外：合成 PointerEvent 不会触发浏览器的默认聚焦，真机 6807 的失败
           （焦点落在 .lc-checkin 容器）只有真实点击才复现。这里用 page.mouse 点空白处。 */
        results.dialogOutsideReal = await page.evaluate(() => {
            const frame = window.__frames.dialog;
            const root = frame.element;
            const toggle = root.querySelector("[data-occ-tools-toggle]");
            const wrap = root.querySelector("[data-occ-tools]");
            if (wrap.dataset.open !== "true") toggle.click();
            root.closest(".frame")?.scrollIntoView({block: "center"});
            /* 找一个“空白”命中点：命中元素不是按钮/输入，也不在工具面板里。 */
            const rect = root.getBoundingClientRect();
            let point = null;
            for (let row = 6; row <= 94 && !point; row += 4) {
                for (let col = 4; col <= 96 && !point; col += 4) {
                    const x = Math.round(rect.left + (rect.width * col) / 100);
                    const y = Math.round(rect.top + (rect.height * row) / 100);
                    if (x < 2 || y < 2 || x > window.innerWidth - 2 || y > window.innerHeight - 2) continue;
                    const hit = document.elementFromPoint(x, y);
                    if (!hit || !root.contains(hit) || wrap.contains(hit)) continue;
                    if (hit.closest("button, a[href], input, select, textarea, [role='button'], [contenteditable='true']")) continue;
                    point = [x, y];
                }
            }
            return {point, open: wrap.dataset.open, dialogAlive: Boolean(frame.dialogEl?.isConnected)};
        });
        assert.ok(results.dialogOutsideReal.point, "found a blank point inside the quick window to click");
        assert.equal(results.dialogOutsideReal.open, "true");
        await page.mouse.click(results.dialogOutsideReal.point[0], results.dialogOutsideReal.point[1]);
        await page.waitForTimeout(50);
        results.dialogOutsideRealAfter = await page.evaluate(() => {
            const frame = window.__frames.dialog;
            const root = frame.element;
            const toggle = root.querySelector("[data-occ-tools-toggle]");
            return {
                open: root.querySelector("[data-occ-tools]").dataset.open,
                dialogAlive: Boolean(frame.dialogEl?.isConnected),
                activeIsToggle: document.activeElement === toggle,
                active: `${document.activeElement?.tagName}.${document.activeElement?.className}`.slice(0, 70),
                closedBy: window.__dialogLog || [],
            };
        });
        assert.equal(results.dialogOutsideRealAfter.open, "false", "a real mouse click outside closes the panel");
        assert.equal(results.dialogOutsideRealAfter.dialogAlive, true, "a real outside click keeps the quick window");
        assert.equal(results.dialogOutsideRealAfter.activeIsToggle, true,
            "after a real outside click focus is back on the tools trigger (was stuck on .lc-checkin)");

        /* 重绘后（面板由 state 渲染成打开、绑定重新挂过）Esc 仍只关面板：不依赖内部"最后打开"标记。 */
        results.dialogRerender = await page.evaluate(() => {
            const frame = window.__frames.dialog;
            const surface = frame.element.parentElement;
            frame.hostState.occToolsOpen = true;
            const holder = document.createElement("div");
            holder.innerHTML = window.__renderOccasions.renderOccasionsView({...window.__renderCtx, occToolsOpen: true}, undefined);
            const fresh = holder.firstElementChild;
            surface.replaceChild(fresh, frame.element);
            frame.element = fresh;
            window.__bindOccasions.bindOccasionsHandlers(fresh, frame.host);
            return {open: fresh.querySelector("[data-occ-tools]").dataset.open};
        });
        assert.equal(results.dialogRerender.open, "true", "state-restored panel renders open after a re-render");
        await page.keyboard.press("Escape");
        results.dialogRerenderAfter = await page.evaluate(() => {
            const frame = window.__frames.dialog;
            const toggle = frame.element.querySelector("[data-occ-tools-toggle]");
            return {
                open: frame.element.querySelector("[data-occ-tools]").dataset.open,
                dialogAlive: Boolean(frame.dialogEl?.isConnected),
                activeIsToggle: document.activeElement === toggle,
            };
        });
        assert.equal(results.dialogRerenderAfter.open, "false", "Escape closes a state-restored panel");
        assert.equal(results.dialogRerenderAfter.dialogAlive, true, "re-render does not hand Escape back to the quick window");
        assert.equal(results.dialogRerenderAfter.activeIsToggle, true);

        /* ---- P1-2 回归：390 移动前端必须看得见「工具」入口 ----
           .lc-mobile 曾把 occasions 页内 header 整块隐藏 → 触发按钮 0×0、无任何入口。 */
        results.mobileFrontend = await page.evaluate(() => {
            window.__frames.mobileFrontend = window.__mount("mobile-frontend", 390, "light", {mobileFrontend: true});
            window.__frames.mobileFrontendDark = window.__mount("mobile-frontend-dark", 390, "dark", {mobileFrontend: true});
            /* 真机主路径是「快速弹窗里的重要日子页」：同一个 390 抽屉必须装得进弹窗视口。 */
            window.__frames.mobileDialog = window.__mount("mobile-dialog", 390, "light", {dialog: true, mobileFrontend: true});
            const frame = window.__frames.mobileFrontend;
            const toggle = frame.element.querySelector("[data-occ-tools-toggle]");
            const rect = toggle.getBoundingClientRect();
            const header = frame.element.querySelector(".lc-checkin__editor-header");
            return {
                size: [Math.round(rect.width), Math.round(rect.height)],
                label: toggle.textContent.trim(),
                icon: Boolean(toggle.querySelector(".lc-checkin__glyph")),
                headerVisible: getComputedStyle(header).display !== "none",
                titleHidden: (() => {
                    const title = frame.element.querySelector(".lc-checkin__title");
                    return !title || getComputedStyle(title.parentElement).display === "none";
                })(),
                headerOverflow: (() => {
                    const el = frame.element.querySelector(".lc-checkin__editor-header");
                    return el.scrollWidth - el.clientWidth;
                })(),
            };
        });
        assert.ok(results.mobileFrontend.size[0] >= 40 && results.mobileFrontend.size[1] >= 36,
            "390 mobile frontend shows a real tools trigger (was 0×0)");
        assert.ok(results.mobileFrontend.label.length > 0, "the trigger keeps its text label");
        assert.equal(results.mobileFrontend.icon, true, "the trigger keeps its icon");
        assert.equal(results.mobileFrontend.headerVisible, true);
        assert.equal(results.mobileFrontend.titleHidden, true, "the in-page title stays hidden (topbar already shows it)");
        assert.ok(results.mobileFrontend.headerOverflow <= 1, "the mobile action row does not overflow sideways");

        results.mobileFrontendSheet = await page.evaluate(async () => {
            const frame = window.__frames.mobileFrontend;
            const root = frame.element;
            root.parentElement.scrollIntoView({block: "center"});
            const toggle = root.querySelector("[data-occ-tools-toggle]");
            toggle.click();
            await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
            const panel = root.querySelector(".lc-checkin__occ-tools-panel");
            const rect = panel.getBoundingClientRect();
            const surfaceRect = root.parentElement.getBoundingClientRect();
            return {
                open: root.querySelector("[data-occ-tools]").dataset.open,
                sheet: root.classList.contains("lc-checkin--occ-tools-sheet"),
                position: getComputedStyle(panel).position,
                ariaModal: panel.getAttribute("aria-modal"),
                width: Math.round(rect.width),
                surfaceWidth: Math.round(surfaceRect.width),
                bottomGap: Math.round(Math.abs(rect.bottom - surfaceRect.bottom)),
                overflow: root.parentElement.style.overflowY,
            };
        });
        assert.equal(results.mobileFrontendSheet.open, "true");
        assert.equal(results.mobileFrontendSheet.sheet, true, "390 opens the bottom sheet from the mobile entry");
        assert.equal(results.mobileFrontendSheet.position, "fixed");
        assert.equal(results.mobileFrontendSheet.ariaModal, "true");
        assert.equal(results.mobileFrontendSheet.overflow, "hidden", "the sheet locks the page scroller");
        assert.ok(results.mobileFrontendSheet.width <= results.mobileFrontendSheet.surfaceWidth);
        assert.ok(results.mobileFrontendSheet.bottomGap <= 1, "the sheet sits on the visible bottom edge");

        await page.keyboard.press("Escape");
        results.mobileFrontendEscape = await page.evaluate(() => {
            const frame = window.__frames.mobileFrontend;
            const root = frame.element;
            const toggle = root.querySelector("[data-occ-tools-toggle]");
            return {
                open: root.querySelector("[data-occ-tools]").dataset.open,
                overflow: root.parentElement.style.overflowY,
                activeIsToggle: document.activeElement === toggle,
            };
        });
        assert.equal(results.mobileFrontendEscape.open, "false");
        assert.equal(results.mobileFrontendEscape.overflow, "", "closing restores page scrolling");
        assert.equal(results.mobileFrontendEscape.activeIsToggle, true, "focus returns to the trigger");

        /* 快速弹窗里的 390 抽屉：必须整体留在视口内（root 比视口高的宿主是最容易挤出去的一种）。 */
        results.mobileDialog = await page.evaluate(async () => {
            const frame = window.__frames.mobileDialog;
            const root = frame.element;
            /* 抽屉是 position:fixed，先把这个弹窗滚进视口，才是真机"前台弹窗"的位置。 */
            root.closest(".frame")?.scrollIntoView({block: "center"});
            await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
            const toggle = root.querySelector("[data-occ-tools-toggle]");
            const toggleRect = toggle.getBoundingClientRect();
            toggle.click();
            await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
            const panel = root.querySelector(".lc-checkin__occ-tools-panel");
            const rect = panel.getBoundingClientRect();
            return {
                toggle: [Math.round(toggleRect.width), Math.round(toggleRect.height)],
                open: root.querySelector("[data-occ-tools]").dataset.open,
                sheet: root.classList.contains("lc-checkin--occ-tools-sheet"),
                top: Math.round(rect.top),
                bottom: Math.round(rect.bottom),
                height: Math.round(rect.height),
                innerHeight: window.innerHeight,
                dialogAlive: Boolean(frame.dialogEl?.isConnected),
            };
        });
        assert.ok(results.mobileDialog.toggle[0] >= 40, "quick window at 390 also exposes the tools trigger");
        assert.equal(results.mobileDialog.sheet, true);
        assert.ok(results.mobileDialog.top >= 0, "the mobile sheet stays inside the quick window viewport (top)");
        assert.ok(results.mobileDialog.bottom <= results.mobileDialog.innerHeight, "the mobile sheet stays inside the quick window viewport (bottom) " + JSON.stringify(results.mobileDialog));
        assert.ok(results.mobileDialog.height <= Math.round(results.mobileDialog.innerHeight * 0.84),
            "the mobile sheet is capped to the visible viewport");
        await page.keyboard.press("Escape");
        results.mobileDialogAfter = await page.evaluate(() => {
            const frame = window.__frames.mobileDialog;
            const root = frame.element;
            return {
                open: root.querySelector("[data-occ-tools]").dataset.open,
                dialogAlive: Boolean(frame.dialogEl?.isConnected),
            };
        });
        assert.equal(results.mobileDialogAfter.open, "false");
        assert.equal(results.mobileDialogAfter.dialogAlive, true, "the 390 drawer also keeps the quick window on Escape");

        /* 客户端截图：桌面/390 × 浅/深（面板打开态）。每个表面先滚进视口再一次开合，
           让底部抽屉按可见滚动区重新定位。 */
        const shotSurface = async (key, name, width, height, order = 0) => {
            await page.setViewportSize({width, height});
            await page.evaluate(async ({frameKey, order}) => {
                const root = window.__frames[frameKey].element;                const surface = root.parentElement;
                const target = surface.parentElement;
                document.querySelectorAll(".frame").forEach((frame) => { if (frame !== target) frame.style.display = "none"; });
                target.style.display = "";
                target.style.order = String(order);
                window.scrollTo(0, 0);
                await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
                const toggle = root.querySelector("[data-occ-tools-toggle]");
                const wrap = root.querySelector("[data-occ-tools]");
                if (wrap.dataset.open === "true") toggle.click();
                toggle.click();
                await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
            }, {frameKey: key, order});
            await page.screenshot({path: path.join(artifactRoot, name)});
        };
        await page.evaluate(() => { document.querySelector("#stage").style.padding = "0"; });
        await shotSurface("desktop", "desktop-light-tools.png", 1200, 790, 0);
        await shotSurface("mobile", "mobile-light-sheet.png", 410, 900, -2);
        await shotSurface("desktopDark", "desktop-dark-tools.png", 1200, 790, 0);
        await shotSurface("mobileDark", "mobile-dark-sheet.png", 410, 900, -2);

        /* 移动前端入口证据：390 页头动作行（工具 + 新建）与打开的底部抽屉，浅/深各一张。 */
        const shotMobileFrontend = async (frameKey, name, open) => {
            await page.setViewportSize({width: 390, height: 844});
            await page.evaluate(async ({frameKey, open}) => {
                const element = window.__frames[frameKey].element;
                const frame = element.closest(".frame");
                document.querySelectorAll(".frame").forEach((el) => { el.style.display = el === frame ? "" : "none"; });
                frame.style.display = "";
                frame.scrollIntoView({block: "start"});
                const wrap = element.querySelector("[data-occ-tools]");
                const toggle = element.querySelector("[data-occ-tools-toggle]");
                if ((wrap.dataset.open === "true") !== open) toggle.click();
                window.scrollTo(0, 0);
                element.parentElement.scrollTop = 0;
                await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
            }, {frameKey, open});
            await page.screenshot({path: path.join(artifactRoot, name)});
        };
        await shotMobileFrontend("mobileFrontend", "mobile-frontend-entry.png", false);
        await shotMobileFrontend("mobileFrontend", "mobile-frontend-sheet.png", true);
        await shotMobileFrontend("mobileFrontendDark", "mobile-frontend-dark-sheet.png", true);
        await shotMobileFrontend("mobileDialog", "mobile-dialog-sheet.png", true);

        assert.deepEqual(errors, [], "no page errors");
        console.log(JSON.stringify({results, errors, artifacts: artifactRoot}, null, 2));
        console.log("occasions tools interaction checks passed");
    } finally {
        await browser.close();
    }
})().catch((error) => {
    console.error(error);
    process.exit(1);
});
