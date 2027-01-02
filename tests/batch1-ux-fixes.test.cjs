require("./helpers/shared-lunar-resolver.cjs");
/* Batch 1 UX & Bug Fixes Regression Suite (6/6 items)
 * 1. [P0] 移动端打卡卡片手势误触「跳过今日」根治 (touchActive + touchcancel + atMost 左滑排除)
 * 2. [P1] 微反思弹窗暗黑模式作用域透传、evaluateModalKeydown Tab 焦点闭环与回写失败反馈
 * 3. [P1] 390x844 移动端今日数值型卡片防挤压 (两行网格 + >=44px 触控 + 0 横向溢出)
 * 4. [P1] 回顾页「批量补记预览」数值 input 实时就地联动提交态 (零 DOM 重建吞点击)
 * 5. [P1] 备份与 CSV 导出校验 saveGeneratedFile 返回值 (failed 中止成功提示)
 * 6. [P2] 人生热力图首次点击「今天」色块展开透视卡而非直接跳走 (二击穿透 + 窄屏滚入视口)
 */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const vm = require("node:vm");
const ts = require("typescript");
const {chromium} = require("playwright");

const root = path.join(__dirname, "..");
const read = (...segments) => fs.readFileSync(path.join(root, ...segments), "utf8");
const compilerOptions = {target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS};

function transpileFile(relPath) {
    return ts.transpileModule(read(relPath), {compilerOptions, fileName: relPath}).outputText;
}

function loadKitVmModule(relPath, extra = {}) {
    const mod = {exports: {}};
    const ctx = vm.createContext({
        module: mod, exports: mod.exports, console, setTimeout, clearTimeout, setInterval, clearInterval, ...extra,
    });
    vm.runInContext(transpileFile(relPath), ctx, {filename: relPath});
    return mod;
}

const runtimeV2Mod = loadKitVmModule("src/render/core/lv-runtime-v2.ts");
const sharedSlotsMod = loadKitVmModule("src/render/core/lv-shared-slots.ts", {
    require: (spec) => {
        if (spec === "./lv-runtime-v2") return runtimeV2Mod.exports;
        { const __ime = typeof specifier !== "undefined" ? specifier : typeof spec !== "undefined" ? spec : typeof request !== "undefined" ? request : ""; if (/core\/lv-ime$/.test(String(__ime))) return { isImeComposing: (ev) => Boolean(ev && (ev.isComposing === true || ev.keyCode === 229 || ev.which === 229 || ev.key === "Process")) }; }
        throw new Error(`unexpected require: ${spec}`);
    },
});

function resolveBrowserExecutable() {
    const candidates = [
        process.env.CHECKIN_BROWSER,
        "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
        "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
        process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, "Google\\Chrome\\Application\\chrome.exe") : "",
    ];
    return candidates.find((p) => p && fs.existsSync(p));
}

function loadFlatBundle(files) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "siyuan-batch1-"));
    for (const rel of files) {
        const flat = rel.replace(/^src[\\/]/, "").replace(/[\\/]/g, "_").replace(/\.ts$/, ".js");
        let code = read(rel);
        code = code.replace(/from "\.\.\/([a-z-]+)"/g, (_m, n) => `from "./${n}.js"`);
        code = code.replace(/from "\.\/([a-z-]+)"/g, (_m, n) => `from "./${n}.js"`);
        fs.writeFileSync(path.join(dir, flat), ts.transpileModule(code, {compilerOptions}).outputText);
    }
    return dir;
}

function makeFakeElement(tag = "DIV", opts = {}) {
    const listeners = new Map();
    const classes = new Set(opts.classes || []);
    const attrs = new Map(Object.entries(opts.attrs || {}));
    const el = {
        tagName: tag,
        dataset: {...(opts.dataset || {})},
        style: {},
        disabled: Boolean(opts.disabled),
        hidden: Boolean(opts.hidden),
        value: opts.value ?? "",
        textContent: opts.textContent ?? "",
        clientWidth: opts.clientWidth ?? 0,
        children: [],
        isConnected: true,
        classList: {
            add: (...xs) => xs.forEach((x) => classes.add(x)),
            remove: (...xs) => xs.forEach((x) => classes.delete(x)),
            contains: (x) => classes.has(x),
            toggle: (x, force) => {
                if (force === undefined ? !classes.has(x) : force) classes.add(x);
                else classes.delete(x);
            },
        },
        setAttribute: (k, v) => attrs.set(k, String(v)),
        getAttribute: (k) => (attrs.has(k) ? attrs.get(k) : null),
        removeAttribute: (k) => attrs.delete(k),
        hasAttribute: (k) => attrs.has(k),
        addEventListener: (type, fn) => {
            if (!listeners.has(type)) listeners.set(type, []);
            listeners.get(type).push(fn);
        },
        dispatch: async (type, eventObj = {}) => {
            const evt = {
                preventDefault() {},
                stopPropagation() {},
                currentTarget: el,
                target: el,
                ...eventObj,
            };
            for (const fn of listeners.get(type) || []) {
                await fn(evt);
            }
        },
        closest: opts.closest || (() => null),
        querySelector: opts.querySelector || (() => null),
        querySelectorAll: opts.querySelectorAll || (() => []),
        contains: opts.contains || ((node) => node === el),
        focus: opts.focus || (() => {}),
        scrollIntoView: opts.scrollIntoView || (() => {}),
    };
    return el;
}

(async () => {
    /* ============================================================
     * 1. [P0] 移动端打卡卡片手势误触「跳过今日」根治
     * ============================================================ */
    {
        const sharedDir = loadFlatBundle(["src/types.ts", "src/date-keys.ts", "src/record-step.ts", "src/quota.ts", "src/rules.ts", "src/model.ts"]);
        const model = require(path.join(sharedDir, "model.js"));
        const dateKeys = require(path.join(sharedDir, "date-keys.js"));
        const shared = {
            currentCalendarDate: () => new Date(2026, 10, 26, 12),
            captureActionMoment: () => ({localDate: "2026-11-26", occurredAt: "2026-11-26T12:00:00.000Z"}),
            calendarDateFromKey: (k) => new Date(`${k}T12:00:00`),
            getRecordStep: () => 1,
        };
        const items = [
            model.normalizeItem({
                id: "h-positive", name: "晨跑", kind: "binary", target: 1, unit: "次",
                direction: "atLeast", schedule: {type: "daily"},
                createdAt: "2026-11-01T00:00:00Z", updatedAt: "2026-11-01T00:00:00Z", createdDate: "2026-11-01",
            }),
            model.normalizeItem({
                id: "h-avoid", name: "戒糖", kind: "binary", target: 1, unit: "次",
                direction: "atMost", schedule: {type: "daily"},
                createdAt: "2026-11-01T00:00:00Z", updatedAt: "2026-11-01T00:00:00Z", createdDate: "2026-11-01",
            }),
        ];
        const store = model.normalizeStore({version: 3, items, events: []});

        const makeCard = (itemId) => makeFakeElement("ARTICLE", {dataset: {itemId}});
        const cardPos = makeCard("h-positive");
        const cardAvoid = makeCard("h-avoid");
        const rootEl = makeFakeElement("DIV", {
            querySelectorAll: (sel) => sel === "[data-item-id]" ? [cardPos, cardAvoid] : [],
        });

        let skipCalls = [];
        let promptCalls = 0;
        let recordedCalls = 0;
        const messages = [];
        const host = {
            store,
            occasionStore: {occasions: []},
            insightsReturnPage: "today",
            todayQuery: "",
            quickEntryNlp: false,
            quickEntryCancelled: new Set(),
            pendingOnly: false,
            todayGroupMode: "none",
            todaySortMode: "default",
            completedCollapsed: false,
            priorityReminderExpanded: false,
            focusTimerProvider: "builtin",
            expandedExactEntries: [],
            todayStateForRoot: () => ({bulkMode: false, bulkSelected: new Set(), expandedExactEntries: [], pendingAttachments: new Map(), quickEntryCancelled: new Set(), priorityReminderExpanded: false}),
            bindDialogClose() {},
            bindMobileNav() {},
            bindItemDrag() {},
            bindQuickKeyboard() {},
            bindBulkMode() {},
            bindFocusTimerPanel() {},
            revisionFingerprint: () => "fp",
            enqueueMutation: async (fn) => fn(),
            recordEvent: async () => { recordedCalls += 1; return {id: "e1"}; },
            skipItemToday: async (id) => { skipCalls.push(id); return true; },
            unskipItemToday: async () => true,
            render() {},
        };

        const mod = {exports: {}};
        vm.runInContext(transpileFile("src/render/bind-today.ts"), vm.createContext({
            module: mod, exports: mod.exports,
            require: (spec) => {
                if (spec === "../i18n") return {t: (k) => k};
                if (spec === "../model") return model;
                if (spec === "../date-keys") return dateKeys;
                if (spec === "../shared") return shared;
                if (spec === "../occasions") return {isOccasionCompleted: () => false};
                if (spec === "./action-busy") return {runExclusiveAction: (_b, fn) => fn()};
                if (spec === "./lv-notice-kit") return {lvNotify: {capsule: () => {}, inline: () => {}}, lvLaunchpad: {haptic: () => {}}};
                if (spec === "./notice") return {showMessage: (m) => messages.push(m), openPromptDialog: async () => { promptCalls += 1; return "2026-11-25"; }};
                if (spec === "../integrations") return {DOCK_TOMATO_ADAPTER_ID: "docktomato"};
                if (spec === "../dock-tomato") return {inspectDockTomatoProvider: () => ({state: "missing"})};
                if (spec === "../features/quick-entry-nlp") return {applyQuickEntryCancellations: () => [], parseQuickEntryText: () => null, resolveQuickEntryRecordTarget: () => null};
                if (spec === "./daily-note-entry") return {bindDailyNoteEntry: () => {}};
                if (spec === "../api/kernel") return {getBlockInfo: async () => null};
                { const __ime = typeof specifier !== "undefined" ? specifier : typeof spec !== "undefined" ? spec : typeof request !== "undefined" ? request : ""; if (/core\/lv-ime$/.test(String(__ime))) return { isImeComposing: (ev) => Boolean(ev && (ev.isComposing === true || ev.keyCode === 229 || ev.which === 229 || ev.key === "Process")) }; }
                throw new Error(`unexpected require in bind-today: ${spec}`);
            },
            window: {prompt: () => { promptCalls += 1; return "2026-11-25"; }},
            document: {activeElement: null},
            CSS: {escape: (v) => v},
            console, Promise, Set, Map,
        }));

        mod.exports.bindTodayHandlers(rootEl, host);

        // 1a: 先在按钮区域 touchstart (即使随后产生大幅水平滑动)，绝不可触发 skipItemToday
        const btnTarget = {closest: (sel) => sel.includes("button") ? {} : null};
        await cardPos.dispatch("touchstart", {touches: [{clientX: 300, clientY: 100}], target: btnTarget});
        await cardPos.dispatch("touchmove", {touches: [{clientX: 420, clientY: 102}]});
        await cardPos.dispatch("touchend", {changedTouches: [{clientX: 420, clientY: 102}]});
        assert.equal(skipCalls.length, 0, "点击按钮后微滑/滑动绝不能误触跳过今日");
        assert.equal(cardPos.style.transform || "", "", "命中按钮时卡片不得产生位移");

        // 1b: 卡片非按钮区域 touchstart -> touchmove -> touchcancel -> touchend 不得触发跳过
        await cardPos.dispatch("touchstart", {touches: [{clientX: 100, clientY: 100}], target: {closest: () => null}});
        await cardPos.dispatch("touchmove", {touches: [{clientX: 170, clientY: 102}]});
        assert.match(cardPos.style.transform, /translateX/, "合法滑动中应跟手偏移");
        await cardPos.dispatch("touchcancel", {});
        assert.equal(cardPos.style.transform, "", "touchcancel 必须复位位移");
        await cardPos.dispatch("touchend", {changedTouches: [{clientX: 170, clientY: 102}]});
        assert.equal(skipCalls.length, 0, "touchcancel 后 touchend 绝不能跳过");

        // 1c: 前一次卡片非按钮 touchstart 之后，新一次 touchstart 命中按钮（多指/残留坐标）也不得误触
        await cardPos.dispatch("touchstart", {touches: [{clientX: 40, clientY: 100}], target: {closest: () => null}});
        await cardPos.dispatch("touchstart", {touches: [{clientX: 310, clientY: 100}], target: btnTarget});
        await cardPos.dispatch("touchmove", {touches: [{clientX: 360, clientY: 100}]});
        await cardPos.dispatch("touchend", {changedTouches: [{clientX: 360, clientY: 100}]});
        assert.equal(skipCalls.length, 0, "命中按钮必须立即复位 touchActive");

        // 1d: 戒除项 (atMost) 左滑不得弹出补卡或记破戒
        await cardAvoid.dispatch("touchstart", {touches: [{clientX: 200, clientY: 100}], target: {closest: () => null}});
        await cardAvoid.dispatch("touchmove", {touches: [{clientX: 120, clientY: 100}]});
        await cardAvoid.dispatch("touchend", {changedTouches: [{clientX: 120, clientY: 100}]});
        assert.equal(promptCalls, 0, "atMost 戒除项左滑禁止触发补卡弹窗");
        assert.equal(recordedCalls, 0, "atMost 戒除项左滑禁止写入事件");

        // 1e: 正向项在非按钮区域合法右滑 >=48px 正常触发 skipItemToday
        await cardPos.dispatch("touchstart", {touches: [{clientX: 80, clientY: 100}], target: {closest: () => null}});
        await cardPos.dispatch("touchmove", {touches: [{clientX: 150, clientY: 102}]});
        await cardPos.dispatch("touchend", {changedTouches: [{clientX: 150, clientY: 102}]});
        assert.deepEqual(skipCalls, ["h-positive"], "非按钮区域合法右滑仍可触发跳过今日");
    }
    console.log("✔ Item 1 passed: P0 mobile touchActive/touchcancel + atMost left-swipe guard");

    /* ============================================================
     * 2. [P1] 微反思弹窗暗黑模式、Tab 焦点闭环与回写失败反馈
     * ============================================================ */
    {
        const a11yMod = {exports: {}};
        vm.runInContext(transpileFile("src/features/a11y-focus-announcer.ts"), vm.createContext({
            module: a11yMod, exports: a11yMod.exports, matchMedia: () => ({matches: false}),
            require: (spec) => {
                if (spec === "../render/core/lv-ime") return { isImeComposing: (ev) => Boolean(ev && (ev.isComposing === true || ev.keyCode === 229 || ev.which === 229 || ev.key === "Process")) };
                throw new Error(`unexpected require in a11y: ${spec}`);
            },
        }));
        const focusTrapMod = {exports: {}};
        vm.runInContext(transpileFile("src/render/lv-focus-trap.ts"), vm.createContext({
            module: focusTrapMod, exports: focusTrapMod.exports, document: {activeElement: null}, setTimeout,
            require: (spec) => {
                if (spec === "./core/lv-shared-slots.ts" || spec === "./core/lv-shared-slots") return sharedSlotsMod.exports;
                { const __ime = typeof specifier !== "undefined" ? specifier : typeof spec !== "undefined" ? spec : typeof request !== "undefined" ? request : ""; if (/core\/lv-ime$/.test(String(__ime))) return { isImeComposing: (ev) => Boolean(ev && (ev.isComposing === true || ev.keyCode === 229 || ev.which === 229 || ev.key === "Process")) }; }
                throw new Error(`unexpected require: ${spec}`);
            },
        }));

        const firstBtn = makeFakeElement("BUTTON", {textContent: "⚡1"});
        const textarea = makeFakeElement("TEXTAREA");
        const lastBtn = makeFakeElement("BUTTON", {textContent: "submit"});
        const focusableList = [firstBtn, textarea, lastBtn];
        const dialogContainer = makeFakeElement("DIV", {classes: ["b3-dialog__container"]});
        let destroyed = 0;
        let capturedOpts = null;
        let dialogEl = null;
        const focusLog = [];
        firstBtn.focus = () => { focusLog.push("first"); docMock.activeElement = firstBtn; };
        textarea.focus = () => { focusLog.push("textarea"); docMock.activeElement = textarea; };
        lastBtn.focus = () => { focusLog.push("last"); docMock.activeElement = lastBtn; };
        const docMock = {
            activeElement: lastBtn,
            querySelector: () => null,
            documentElement: {getAttribute: () => "light"},
        };

        class MockDialog {
            constructor(opts) {
                capturedOpts = opts;
                dialogEl = makeFakeElement("DIV", {
                    querySelector: (sel) => {
                        if (sel === ".b3-dialog__container") return dialogContainer;
                        if (sel === ".lc-reflection-textarea") return textarea;
                        if (sel === "[data-action='submit']") return lastBtn;
                        return null;
                    },
                    querySelectorAll: (sel) => sel.includes("button") ? focusableList : [],
                    contains: (node) => node === dialogEl || focusableList.includes(node),
                });
                this.element = dialogEl;
            }
            destroy() { destroyed += 1; }
        }

        const windowListeners = new Map();
        const surfaceStackEntries = [];
        const mockWindow = {
            innerWidth: 390,
            addEventListener(ev, fn, cap) {
                const list = windowListeners.get(ev) || [];
                list.push({fn, cap: Boolean(cap)});
                windowListeners.set(ev, list);
            },
            removeEventListener(ev, fn, cap) {
                const list = windowListeners.get(ev) || [];
                windowListeners.set(ev, list.filter((e) => !(e.fn === fn && e.cap === Boolean(cap))));
            },
            async dispatchCaptureKeydown(evObj) {
                const list = [...(windowListeners.get("keydown") || [])].filter((e) => e.cap);
                for (const entry of list) {
                    await entry.fn(evObj);
                }
            },
        };
        const mockLvSurfaceStack = {
            push(handle) {
                surfaceStackEntries.push(handle);
                return () => {
                    const idx = surfaceStackEntries.findIndex((h) => h.id === handle.id);
                    if (idx >= 0) surfaceStackEntries.splice(idx, 1);
                };
            },
            pop(id) {
                const idx = surfaceStackEntries.findIndex((h) => h.id === id);
                if (idx >= 0) surfaceStackEntries.splice(idx, 1);
            },
            top() { return surfaceStackEntries[surfaceStackEntries.length - 1]; },
        };

        const microMod = {exports: {}};
        vm.runInContext(transpileFile("src/render/micro-reflection-dialog.ts"), vm.createContext({
            module: microMod, exports: microMod.exports,
            require: (spec) => {
                if (spec === "siyuan") return {Dialog: MockDialog};
                if (spec === "../i18n") return {t: (k) => k};
                if (spec === "../shared") return {escapeHtml: (s) => String(s), isSafeIconImage: () => false, renderIconMarkup: (s) => s};
                if (spec === "../features/a11y-focus-announcer") return a11yMod.exports;
                if (spec === "../features/lifelog-append") return {formatTimeOnly: () => "21:00"};
                if (spec === "./lv-focus-trap") return focusTrapMod.exports;
                if (spec === "./lv-notice-kit") return {lvSurfaceStack: mockLvSurfaceStack};
                if (spec === "./notice") return {showMessage: () => {}};
                { const __ime = typeof specifier !== "undefined" ? specifier : typeof spec !== "undefined" ? spec : typeof request !== "undefined" ? request : ""; if (/core\/lv-ime$/.test(String(__ime))) return { isImeComposing: (ev) => Boolean(ev && (ev.isComposing === true || ev.keyCode === 229 || ev.which === 229 || ev.key === "Process")) }; }
                throw new Error(`unexpected require: ${spec}`);
            },
            document: docMock,
            window: mockWindow,
            setTimeout: () => 0,
            console,
        }));

        const openMicroOpts = {
            item: {id: "m1", name: "冥想", icon: "🧘", unit: "分钟"},
            date: new Date(2026, 10, 26),
            isMobileFrontend: true,
            currentStreak: 5,
            resilience: {score: 88, grade: "S", labelKey: "resilience.S.label", hintKey: "resilience.S.hint", inResilienceBuffer: false},
            appearance: "dark",
            palette: "ocean",
            onSave: async () => true,
        };
        microMod.exports.openMicroReflectionDialog(openMicroOpts);

        assert.match(capturedOpts.content, /class="lc-checkin lc-reflection-dialog-host is-mobile"/, "弹窗内容根必须携带 .lc-checkin 与 .lc-reflection-dialog-host");
        assert.match(capturedOpts.content, /data-appearance="dark"/, "弹窗内容根必须透传 data-appearance='dark'");
        assert.match(capturedOpts.content, /data-palette="ocean"/, "弹窗内容根必须透传 data-palette");
        assert.equal(dialogEl.classList.contains("lc-checkin-dialog-root"), true);
        assert.equal(dialogEl.classList.contains("lc-checkin-subdialog-root"), true);
        assert.equal(dialogContainer.classList.contains("lc-checkin-dialog"), true);
        assert.equal(dialogContainer.classList.contains("lc-checkin-dialog--dark"), true, "暗黑模式下 dialog 容器必须携带 lc-checkin-dialog--dark");
        assert.equal(surfaceStackEntries.length, 1, "微反思弹窗打开后必须注册至 lvSurfaceStack");
        assert.equal((windowListeners.get("keydown") || []).filter((e) => e.cap).length, 1, "微反思弹窗必须绑定 window 捕获级 keydown");

        // Tab 焦点闭环测试
        docMock.activeElement = lastBtn;
        await dialogEl.dispatch("keydown", {key: "Tab", shiftKey: false, isComposing: false, keyCode: 9});
        assert.equal(docMock.activeElement, firstBtn, "末元素按 Tab 必须闭环回首个可聚焦控件");

        await dialogEl.dispatch("keydown", {key: "Tab", shiftKey: true, isComposing: false, keyCode: 9});
        assert.equal(docMock.activeElement, lastBtn, "首元素按 Shift+Tab 必须闭环至末尾可聚焦控件");

        // IME 组合期按 Esc 不得关闭
        await dialogEl.dispatch("keydown", {key: "Escape", isComposing: true, keyCode: 229});
        await mockWindow.dispatchCaptureKeydown({key: "Escape", isComposing: true, keyCode: 229, preventDefault() {}, stopPropagation() {}});
        assert.equal(destroyed, 0, "IME 合成期 Esc 绝不能关闭微反思弹窗");

        // 非 IME 在 window 捕获阶段按 Esc 关闭，并 clean unbind
        await mockWindow.dispatchCaptureKeydown({key: "Escape", isComposing: false, keyCode: 27, preventDefault() {}, stopPropagation() {}});
        assert.equal(destroyed, 1, "window 捕获阶段 Esc 应稳定关闭微反思弹窗");
        assert.equal((windowListeners.get("keydown") || []).length, 0, "关闭后必须 clean unbind window 捕获监听器");
        assert.equal(surfaceStackEntries.length, 0, "关闭后必须从 lvSurfaceStack 弹出");

        // 再次打开测试 element 级 Esc 兜底同样能关闭并 clean unbind
        microMod.exports.openMicroReflectionDialog(openMicroOpts);
        await dialogEl.dispatch("keydown", {key: "Escape", isComposing: false, keyCode: 27});
        assert.equal(destroyed, 2, "element Esc 兜底应正常关闭弹窗");
        assert.equal((windowListeners.get("keydown") || []).length, 0, "兜底关闭后同样必须 clean unbind");

        // 异步提交期间弹窗销毁守卫（destroyed guard）与移动端 max-height 类检查
        let resolveSlowSave;
        let showMsgCount = 0;
        const slowFormEl = makeFakeElement("FORM");
        let slowDialogEl = null;
        class SlowMockDialog {
            constructor(opts) {
                capturedOpts = opts;
                this.destroyCallback = opts.destroyCallback;
                slowDialogEl = makeFakeElement("DIV", {
                    querySelector: (sel) => {
                        if (sel === ".b3-dialog__container") return dialogContainer;
                        if (sel === ".lc-reflection-form") return slowFormEl;
                        if (sel === ".lc-reflection-textarea") return textarea;
                        if (sel === "[data-action='submit']") return lastBtn;
                        return null;
                    },
                    querySelectorAll: (sel) => sel.includes("button:not([disabled])") ? focusableList : [],
                    contains: (node) => node === slowDialogEl || focusableList.includes(node),
                });
                this.element = slowDialogEl;
            }
            destroy() {
                destroyed += 1;
                this.destroyCallback?.();
            }
        }
        const slowMicroMod = {exports: {}};
        vm.runInContext(transpileFile("src/render/micro-reflection-dialog.ts"), vm.createContext({
            module: slowMicroMod, exports: slowMicroMod.exports,
            require: (spec) => {
                if (spec === "siyuan") return {Dialog: SlowMockDialog};
                if (spec === "../i18n") return {t: (k) => k};
                if (spec === "../shared") return {escapeHtml: (s) => String(s), isSafeIconImage: () => false, renderIconMarkup: (s) => s};
                if (spec === "../features/a11y-focus-announcer") return a11yMod.exports;
                if (spec === "../features/lifelog-append") return {formatTimeOnly: () => "21:00"};
                if (spec === "./lv-focus-trap") return focusTrapMod.exports;
                if (spec === "./lv-notice-kit") return {lvSurfaceStack: mockLvSurfaceStack};
                if (spec === "./notice") return {showMessage: () => { showMsgCount += 1; }};
                { const __ime = typeof specifier !== "undefined" ? specifier : typeof spec !== "undefined" ? spec : typeof request !== "undefined" ? request : ""; if (/core\/lv-ime$/.test(String(__ime))) return { isImeComposing: (ev) => Boolean(ev && (ev.isComposing === true || ev.keyCode === 229 || ev.which === 229 || ev.key === "Process")) }; }
                throw new Error(`unexpected require: ${spec}`);
            },
            document: docMock, window: mockWindow, setTimeout: () => 0, console,
        }));
        const slowDlg = slowMicroMod.exports.openMicroReflectionDialog({
            ...openMicroOpts,
            onSave: () => new Promise((r) => { resolveSlowSave = r; }),
        });
        assert.equal(dialogContainer.classList.contains("lc-checkin-modal-container--mobile"), true, "移动端微反思弹窗容器必须绑定 lc-checkin-modal-container--mobile");
        const baseScssForMobile = read("src/ui/components/_base.scss");
        assert.match(baseScssForMobile, /\.lc-reflection-dialog-host[\s\S]*?&\.is-mobile\s*\{[\s\S]*?max-height:\s*min\(88dvh,\s*680px\)/, "移动端 .lc-reflection-dialog-host.is-mobile 必须设置 max-height 约束");
        const submitPromise = slowFormEl.dispatch("submit", {preventDefault() {}});
        slowDlg.destroy();
        resolveSlowSave(false);
        await submitPromise;
        assert.equal(showMsgCount, 0, "异步保存落地前若弹窗已销毁，destroyed 守卫必须阻止错误提示或重复销毁");

        // 验证 _base.scss AI 教练/今日总结 border-left 不被后置 border 简写覆盖
        const baseScss = read("src/ui/components/_base.scss");
        const coachBlock = baseScss.slice(baseScss.indexOf(".lc-checkin__ai-coach-result"), baseScss.indexOf(".lc-checkin__ai-coach-guide"));
        assert.ok(coachBlock.indexOf("border: 1px solid var(--lc-checkin-border)") < coachBlock.indexOf("border-left: 3px solid #f59e0b"),
            "AI 教练 border-left: 3px solid 必须在 border: 1px solid 简写之后");
        assert.ok(coachBlock.indexOf("border: 1px solid var(--lc-checkin-border)", coachBlock.indexOf(".lc-checkin__today-ai-summary")) < coachBlock.indexOf("border-left: 3px solid var(--lc-checkin-accent)"),
            "今日总结 border-left: 3px solid 必须在 border: 1px solid 简写之后");

        // 验证 tokens.scss 暗黑规则与 index.ts 返回值校验
        const tokensScss = read("src/ui/tokens.scss");
        assert.match(tokensScss, /\.lc-reflection-dialog-host\[data-appearance="dark"\]/, "tokens.scss 必须覆盖 .lc-reflection-dialog-host 暗黑令牌");
        const indexSrc = require("./helpers/plugin-source.cjs")();
        assert.match(indexSrc, /const synced = await this\.writeMicroReflectionToDailyNote\(item, recorded\);\s*if \(synced\) \{\s*showMessage\(t\("today\.checkinMicroReflectionSaved"\)\);\s*\} else \{\s*showMessage\(t\("today\.checkinMicroReflectionWriteFailed"\), 5000\);/, "index.ts 必须校验 writeMicroReflectionToDailyNote 返回值，失败时绝不误报成功");
    }
    console.log("✔ Item 2 passed: dark mode scope, evaluateModalKeydown Tab focus trap, writeMicroReflectionToDailyNote failure guard");

    /* ============================================================
     * 3. [P1] 390×844 移动端今日数值型卡片防挤压
     * ============================================================ */
    {
        const sharedDir = loadFlatBundle(["src/types.ts", "src/date-keys.ts", "src/record-step.ts", "src/quota.ts", "src/rules.ts", "src/model.ts"]);
        const model = require(path.join(sharedDir, "model.js"));
        const dateKeys = require(path.join(sharedDir, "date-keys.js"));
        const recordStep = require(path.join(sharedDir, "record-step.js"));
        const shared = {
            escapeHtml: (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"),
            formatNumber: (n) => String(n),
            currentCalendarDate: () => new Date(2026, 10, 26, 12),
            getRecordStep: (_k, _u, step) => step || 5,
            renderIconMarkup: (s) => s || "💧",
            renderRecordNote: (s) => s || "",
            safeAttachmentUrl: () => "",
            formatScheduleLabel: () => "每天",
        };
        const fragMod = {exports: {}};
        vm.runInContext(transpileFile("src/render/fragments.ts"), vm.createContext({
            module: fragMod, exports: fragMod.exports,
            require: (spec) => {
                if (spec === "../i18n") return {t: (k, p) => p ? `${k}:${JSON.stringify(p)}` : k, getPluginLocale: () => "zh-CN"};
                if (spec === "../model") return model;
                if (spec === "../date-keys") return dateKeys;
                if (spec === "../record-step") return recordStep;
                if (spec === "../shared") return shared;
                if (spec === "../occasions") return {describeOccasionMilestone: () => "", getOccurrenceDate: () => undefined, getVisibleOccasions: () => [], isOccasionCompleted: () => false, nextOccasionMilestones: () => []};
                if (spec === "../features/today-fact") return {buildTodayItemFact: () => "0/2000 ml"};
                if (spec === "../features/habit-resilience") return {computeHabitResilience: () => ({score: 0, grade: "C", labelKey: "", hintKey: "", inResilienceBuffer: false}), getMonthlyStreakFreezeCount: () => 0, MONTHLY_STREAK_FREEZE_LIMIT: 2};
                if (spec === "../ui/icons") return {uiIcon: (k) => `[${k}]`};
                if (spec === "../ui/labels") return {KIND_LABELS: {}, PRIORITY_LABELS: {}, SORT_LABELS: {}, TIME_SLOT_LABELS: {any: "any", morning: "morning", afternoon: "afternoon", evening: "evening"}};
                if (spec === "../integrations") return {DOCK_TOMATO_ADAPTER_ID: "docktomato"};
                if (spec === "./lv-notice-kit") return {lvActivity: {}};
                return new Proxy({}, {get: (_t, prop) => () => (prop === "evaluateTieredMilestone" ? {isEffective: false} : [])});
            },
            Map, Set, console,
        }));

        const numericItem = model.normalizeItem({
            id: "num-1", name: "高效喝水记录", kind: "quantity", target: 2000, unit: "ml",
            recordStep: 250, quickSteps: [250, 500, 750],
            schedule: {type: "daily"},
            createdAt: "2026-11-01T00:00:00Z", updatedAt: "2026-11-01T00:00:00Z", createdDate: "2026-11-01",
        });
        const store = model.normalizeStore({version: 3, items: [numericItem], events: []});
        const cardHtml = fragMod.exports.renderItemView(numericItem, new Date(2026, 10, 26, 12), {
            store,
            bulkMode: false,
            bulkSelected: new Set(),
            currentStreaks: new Map(),
            expandedExactEntries: [],
            todaySortMode: "default",
            focusTimerProvider: "builtin",
            streakFreezePeriods: [],
        });

        assert.match(cardHtml, /lc-checkin__item--multi-action/, "数值型多动作卡片必须带 lc-checkin__item--multi-action");
        assert.match(cardHtml, /lc-checkin__item-action--has-chips/, "含 quickSteps 卡片动作区必须带 lc-checkin__item-action--has-chips");
        assert.match(cardHtml, /\+500/, "应渲染快捷步进芯片 +500");
        assert.match(cardHtml, /\+750/, "应渲染快捷步进芯片 +750");

        // 真实浏览器 390x844 几何验证（使用 Chrome executablePath）
        const executablePath = resolveBrowserExecutable();
        if (executablePath) {
            const browser = await chromium.launch({headless: true, executablePath});
            try {
                const page = await browser.newPage({viewport: {width: 390, height: 844}});
                await page.setContent(`
                    <style>body{margin:0}</style>
                    <div class="lc-checkin-dialog-host lc-checkin-dialog-host--mobile lc-mobile" style="width:390px">
                        <div class="lc-checkin lc-checkin--today" data-density="comfortable" data-appearance="light">
                            <div class="lc-checkin__layout">
                                <div class="lc-checkin__group-items">${cardHtml}</div>
                            </div>
                        </div>
                    </div>
                `);
                await require("./helpers/dist-styles.cjs").addDistStyles(page, root);
                await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
                const metrics = await page.evaluate(() => {
                    const container = document.querySelector(".lc-checkin");
                    const card = document.querySelector(".lc-checkin__item");
                    const body = document.querySelector(".lc-checkin__item-body");
                    const action = document.querySelector(".lc-checkin__item-action");
                    const quick = document.querySelector(".lc-checkin__quick-button");
                    const chips = [...document.querySelectorAll(".lc-checkin__chip-button")];
                    return {
                        overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
                        containerOverflow: container.scrollWidth - container.clientWidth,
                        bodyRect: body.getBoundingClientRect().toJSON(),
                        actionRect: action.getBoundingClientRect().toJSON(),
                        quickRect: quick.getBoundingClientRect().toJSON(),
                        chipRects: chips.map((c) => c.getBoundingClientRect().toJSON()),
                        cardRight: card.getBoundingClientRect().right,
                    };
                });
                assert.ok(metrics.overflowX <= 0, `390px 视口不得产生横向溢出, actual=${metrics.overflowX}`);
                assert.ok(metrics.containerOverflow <= 0, `容器不得横向溢出, actual=${metrics.containerOverflow}`);
                assert.ok(metrics.actionRect.top >= metrics.bodyRect.bottom - 2, "操作区应独占第二行位于 body 下方，不得左右互相挤压");
                assert.ok(metrics.actionRect.width >= 300, `操作区应获得充裕宽度 (>=300px), actual=${metrics.actionRect.width}`);
                assert.ok(metrics.quickRect.height >= 44, `主快捷按钮高度应 >=44px, actual=${metrics.quickRect.height}`);
                assert.ok(metrics.quickRect.width >= 60, `主快捷按钮宽度不应被挤窄, actual=${metrics.quickRect.width}`);
                for (const cr of metrics.chipRects) {
                    assert.ok(cr.height >= 44, `快捷步进芯片高度应 >=44px, actual=${cr.height}`);
                    assert.ok(cr.width >= 44, `快捷步进芯片宽度应 >=44px, actual=${cr.width}`);
                    assert.ok(cr.right <= 390, `芯片不得超出 390px 右边界, actual=${cr.right}`);
                }

                // 真实浏览器验证微反思暗黑模式实际背景色与前景色（非刺眼白底）
                await page.setContent(`
                    <div class="b3-dialog--open b3-dialog lc-checkin-dialog-root lc-checkin-subdialog-root" data-appearance="dark">
                        <div class="b3-dialog__container lc-checkin-dialog lc-checkin-dialog--dark" data-appearance="dark">
                            <div class="b3-dialog__body"><div class="b3-dialog__content">
                                <div class="lc-checkin lc-reflection-dialog-host is-mobile" data-appearance="dark">
                                    <h3 class="lc-reflection-name">冥想</h3>
                                    <textarea class="lc-reflection-textarea"></textarea>
                                </div>
                            </div></div>
                        </div>
                    </div>
                `);
                await require("./helpers/dist-styles.cjs").addDistStyles(page, root);
                await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
                const darkStyles = await page.evaluate(() => {
                    const hostEl = document.querySelector(".lc-reflection-dialog-host");
                    const containerEl = document.querySelector(".lc-checkin-dialog");
                    const titleEl = document.querySelector(".lc-reflection-name");
                    return {
                        hostBg: getComputedStyle(hostEl).backgroundColor,
                        hostColor: getComputedStyle(hostEl).color,
                        containerBg: getComputedStyle(containerEl).backgroundColor,
                        titleColor: getComputedStyle(titleEl).color,
                    };
                });
                const parseRgb = (rgb) => (rgb.match(/\d+/g) || []).slice(0, 3).map(Number);
                const lum = ([r, g, b]) => (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
                assert.ok(lum(parseRgb(darkStyles.hostBg)) < 0.25, `微反思暗黑模式底色必须为深色, actual=${darkStyles.hostBg}`);
                assert.ok(lum(parseRgb(darkStyles.containerBg)) < 0.25, `微反思暗黑模式弹窗容器必须为深色, actual=${darkStyles.containerBg}`);
                assert.ok(lum(parseRgb(darkStyles.titleColor)) > 0.7, `微反思暗黑模式文字必须高对比度浅色, actual=${darkStyles.titleColor}`);
            } finally {
                await browser.close();
            }
        }
    }
    console.log("✔ Item 3 passed: 390x844 mobile numeric multi-action card two-row grid & geometry");

    /* ============================================================
     * 4. [P1] 回顾页「批量补记预览」数值 input 实时联动提交态
     * ============================================================ */
    {
        const sharedDir = loadFlatBundle(["src/types.ts", "src/date-keys.ts", "src/record-step.ts", "src/quota.ts", "src/rules.ts", "src/model.ts", "src/features/batch-backfill.ts"]);
        const model = require(path.join(sharedDir, "model.js"));
        const dateKeys = require(path.join(sharedDir, "date-keys.js"));
        const backfill = require(path.join(sharedDir, "features_batch-backfill.js"));
        const reviewSrc = read("src/render/review.ts");
        assert.match(reviewSrc, /data-batch-preview-hint/, "review.ts 预览提示必须标注 data-batch-preview-hint");
        assert.match(reviewSrc, /data-batch-entry-state/, "review.ts 数值行必须标注 data-batch-entry-state");
        assert.match(reviewSrc, /data-batch-entry-fixed/, "review.ts 二值行必须标注 data-batch-entry-fixed");

        // 模拟绑定层就地联动（不调用 host.render）
        const hintEl = makeFakeElement("P", {textContent: "review.batchPreviewHint:0"});
        const stateEl = makeFakeElement("SPAN", {classes: ["review-batch-state", "is-error"], textContent: "review.batchValueMissing"});
        const submitBtn = makeFakeElement("BUTTON", {disabled: true, dataset: {readyCount: "0"}, textContent: "review.batchSubmit:0"});
        const valueInput = makeFakeElement("INPUT", {dataset: {batchValue: "water"}, value: ""});
        const entryRow = makeFakeElement("DIV", {
            dataset: {batchEntry: "water"},
            querySelector: (sel) => sel === "[data-batch-entry-state]" ? stateEl : null,
        });
        valueInput.closest = (sel) => sel === "[data-batch-entry]" ? entryRow : null;

        const previewBox = makeFakeElement("DIV", {
            querySelector: (sel) => {
                if (sel === "[data-batch-preview-hint]") return hintEl;
                if (sel === "[data-batch-submit]") return submitBtn;
                return null;
            },
            querySelectorAll: (sel) => sel === "[data-batch-value]" ? [valueInput] : [],
        });
        const rootEl = makeFakeElement("DIV", {
            querySelector: (sel) => {
                if (sel === "[data-batch-preview]") return previewBox;
                if (sel === "[data-batch-submit]") return submitBtn;
                return null;
            },
            querySelectorAll: (sel) => sel === "[data-batch-value]" ? [valueInput] : [],
        });

        let renderCalls = 0;
        let submitCalls = 0;
        const host = {
            currentPage: "review",
            reviewWorkspace: "records",
            historyBatchSelected: new Set(["water"]),
            historyBatchValues: {},
            selectedHistoryDate: "2026-11-26",
            store: {items: [], events: []},
            bindDialogClose() {},
            bindMobileNav() {},
            recordHistoryBatch: async () => 0,
            recordHistoryBatchEntries: async () => { submitCalls += 1; return 1; },
            render() { renderCalls += 1; },
        };
        submitBtn.addEventListener("click", async () => {
            if (!submitBtn.disabled) await host.recordHistoryBatchEntries();
        });

        const navMod = {exports: {}};
        vm.runInContext(transpileFile("src/render/bind-page-navigation.ts"), vm.createContext({
            module: navMod, exports: navMod.exports,
            require: (spec) => {
                if (spec === "../i18n") return {t: (k, p) => p && "n" in p ? `${k}:${p.n}` : k};
                if (spec === "../model") return model;
                if (spec === "../date-keys") return dateKeys;
                if (spec === "../shared") return {isValidLocalDateInput: () => true, captureActionMoment: () => ({}), currentCalendarDate: () => new Date(2026, 10, 26)};
                if (spec === "../analytics") return {buildCustomSummaryContext: () => ({}), buildSummaryContext: () => ({})};
                if (spec === "../features/review-assistant") return {buildReviewAssistantPrompt: () => ""};
                if (spec === "../features/batch-backfill") return backfill;
                if (spec === "../ui/responsive-charts") return {bindResponsiveCharts: () => {}};
                if (spec === "./lv-notice-kit") return {lvNotify: {inline: () => {}, capsule: () => {}}, lvTicker: {subscribe: () => () => {}}, withDocLock: (_d, fn) => fn()};
                if (spec === "./notice") return {showMessage: () => {}};
                if (spec === "siyuan") return {showMessage: () => {}};
                return {};
            },
            window: {confirm: () => true, requestAnimationFrame: (cb) => cb(), setTimeout, clearTimeout, innerWidth: 1024},
            document: {activeElement: null},
            CSS: {escape: (v) => v},
            navigator: {},
            FormData: class {},
            HTMLDetailsElement: class {},
            Set, Map, console,
        }));

        navMod.exports.bindPageNavigationHandlers(rootEl, host);

        // 输入合法数字 -> input 事件即时解锁提交按钮且 0 重渲染
        valueInput.value = "300";
        await valueInput.dispatch("input");
        assert.equal(renderCalls, 0, "input 事件严禁触发整页重建");
        assert.equal(submitBtn.disabled, false, "input 后提交按钮应即时可用");
        assert.equal(submitBtn.dataset.readyCount, "1");
        assert.equal(submitBtn.textContent, "review.batchSubmit:1");
        assert.equal(hintEl.textContent, "review.batchPreviewHint:1");
        assert.equal(stateEl.hidden, true, "合法数值应即时清除缺省错误提示");

        // 失焦 change 事件也不得重建 DOM 吞掉首击提交
        await valueInput.dispatch("change");
        assert.equal(renderCalls, 0, "change 事件严禁整块重建 DOM 吞掉首击");

        // 清空数值 -> input 实时禁用提交按钮并恢复缺值提示
        valueInput.value = "";
        await valueInput.dispatch("input");
        assert.equal(submitBtn.disabled, true);
        assert.equal(submitBtn.dataset.readyCount, "0");
        assert.equal(stateEl.hidden, false);
        assert.equal(stateEl.textContent, "review.batchValueMissing");
    }
    console.log("✔ Item 4 passed: review batch backfill preview in-place input sync");

    /* ============================================================
     * 5. [P1] 备份与 CSV 导出校验 saveGeneratedFile 返回值
     * ============================================================ */
    {
        const diagCode = transpileFile("src/features/diagnostics.ts");
        const diagMod = {exports: {}};
        vm.runInContext(diagCode, vm.createContext({module: diagMod, exports: diagMod.exports}));

        const dlCode = transpileFile("src/download.ts");
        const dlMod = {exports: {}};
        const dlMessages = [];
        vm.runInContext(dlCode, vm.createContext({
            module: dlMod, exports: dlMod.exports,
            require: (spec) => {
                if (spec === "siyuan") return {fetchPost: (_u, _d, cb) => queueMicrotask(() => cb({code: 0})), saveExportFile: undefined};
                if (spec === "./i18n") return {t: (k) => k};
                if (spec === "./features/diagnostics") return diagMod.exports;
                throw new Error(spec);
            },
            // 模拟 Android WebView 存在标志但 saveExportFile 在运行时缺失/抛错导致同步桥失败
            window: {JSAndroid: {saveExportFile: () => { throw new Error("bridge crashed"); }}},
            document: {},
            URL, Blob, File, FormData,
            location: {origin: "http://127.0.0.1:6806"},
            setTimeout, queueMicrotask, Promise, console,
        }));
        dlMod.exports.setDownloadNotifier((msg, _dur, level) => dlMessages.push({msg, level}));
        const outcome = await dlMod.exports.saveGeneratedFile({fileName: "test.csv", content: "a,b", mime: "text/csv"}, 123);
        assert.equal(outcome, "failed", "原生桥调用抛错时必须返回 failed");
        assert.equal(dlMessages.some((m) => m.msg === "msg.exportSaved"), false, "failed 时绝不能发送 exportSaved 成功提示");
        assert.equal(dlMessages.some((m) => m.level === "error"), true, "failed 时必须给出错误提示");

        const indexSrc = require("./helpers/plugin-source.cjs")();
        assert.match(indexSrc, /const outcome = await downloadBackupEnvelopeFor\(envelope\);\s*if \(outcome === "failed"\)/, "export-envelope 必须校验 outcome === 'failed'");
        assert.match(indexSrc, /export-ecosystem-full[\s\S]*?await lvBackup\.openExportDialog\(\);[\s\S]*?catch \(err\) \{[\s\S]*?showMessage\(t\("msg\.ecosystemBackupOpenFail"\)\);/, "export-ecosystem-full 失败时必须弹出错误反馈并中止绿色成功提示");
        assert.match(indexSrc, /download-csv-template[\s\S]*?const outcome = await saveGeneratedFile\([\s\S]*?if \(outcome === "failed"\)[\s\S]*?return;/, "download-csv-template 失败时必须中止 csvTemplateDownloaded 成功提示");
    }
    console.log("✔ Item 5 passed: saveGeneratedFile outcome validation on backup and CSV exports");

    /* ============================================================
     * 6. [P2] 人生热力图首次点击「今天」色块展开透视卡而非直接跳走
     * ============================================================ */
    {
        const sharedDir = loadFlatBundle(["src/types.ts", "src/date-keys.ts", "src/record-step.ts", "src/quota.ts", "src/rules.ts", "src/model.ts"]);
        const model = require(path.join(sharedDir, "model.js"));
        const dateKeys = require(path.join(sharedDir, "date-keys.js"));
        const today = "2026-11-26";

        // 验证 review.ts 在 heatmapInsightDate 为空时不提前展开透视卡
        const reviewSrc = read("src/render/review.ts");
        assert.match(reviewSrc, /const selectedDate = ctx\.heatmapInsightDate \|\| "";/, "lifeHeatmap 透视卡必须以 heatmapInsightDate 控制展开态");

        let insightCardVisible = false;
        let scrolledIntoView = 0;
        const todayCell = makeFakeElement("RECT", {attrs: {"data-heatmap-date": today}});
        const insightCard = makeFakeElement("DIV", {
            classes: ["lc-checkin__day-insight-card"],
            attrs: {"data-selected-date": today},
            scrollIntoView: () => { scrolledIntoView += 1; },
        });
        const closeBtn = makeFakeElement("BUTTON");
        const rootEl = makeFakeElement("DIV", {
            clientWidth: 390,
            querySelector: (sel) => {
                if (sel.includes("lc-checkin__day-insight-card") && insightCardVisible) return insightCard;
                if (sel === "[data-action='close-day-insight']") return insightCardVisible ? closeBtn : null;
                return null;
            },
            querySelectorAll: (sel) => sel === "[data-heatmap-date]" ? [todayCell] : [],
        });

        const host = {
            currentPage: "review",
            reviewWorkspace: "lifeHeatmap",
            selectedHistoryDate: today, // 初始默认值即为今天！
            heatmapInsightDate: "",     // 初始未展开透视卡
            historyScope: "period",
            historyPage: 0,
            historyMonth: new Date(2026, 10, 1),
            store: {items: [], events: []},
            bindDialogClose() {},
            bindMobileNav() {},
            render() {
                // 当 heatmapInsightDate 设值后渲染出透视卡
                insightCardVisible = Boolean(host.heatmapInsightDate);
            },
        };

        const navMod = {exports: {}};
        vm.runInContext(transpileFile("src/render/bind-page-navigation.ts"), vm.createContext({
            module: navMod, exports: navMod.exports,
            require: (spec) => {
                if (spec === "../i18n") return {t: (k) => k};
                if (spec === "../model") return model;
                if (spec === "../date-keys") return dateKeys;
                if (spec === "../shared") return {isValidLocalDateInput: () => true, captureActionMoment: () => ({}), currentCalendarDate: () => new Date(2026, 10, 26)};
                if (spec === "../analytics") return {buildCustomSummaryContext: () => ({}), buildSummaryContext: () => ({})};
                if (spec === "../features/review-assistant") return {buildReviewAssistantPrompt: () => ""};
                if (spec === "../ui/responsive-charts") return {bindResponsiveCharts: () => {}};
                if (spec === "./lv-notice-kit") return {lvNotify: {inline: () => {}, capsule: () => {}}, lvTicker: {subscribe: () => () => {}}, withDocLock: (_d, fn) => fn()};
                if (spec === "./notice") return {showMessage: () => {}};
                if (spec === "siyuan") return {showMessage: () => {}};
                return {};
            },
            window: {requestAnimationFrame: (cb) => cb(), setTimeout, clearTimeout, innerWidth: 390, matchMedia: () => ({matches: false})},
            document: {activeElement: null},
            CSS: {escape: (v) => v},
            navigator: {},
            FormData: class {},
            HTMLDetailsElement: class {},
            Set, Map, console,
        }));

        navMod.exports.bindPageNavigationHandlers(rootEl, host);

        // 首次点击「今天」色块：必须停留 lifeHeatmap 展开透视卡，绝不直接跳走
        await todayCell.dispatch("click");
        assert.equal(host.reviewWorkspace, "lifeHeatmap", "首次点击今天色块绝不能直接跳离 lifeHeatmap");
        assert.equal(host.heatmapInsightDate, today, "首次点击今天色块应记录 heatmapInsightDate");
        assert.equal(insightCardVisible, true, "首次点击后应展开当日透视卡");
        assert.equal(scrolledIntoView, 1, "窄屏打开透视卡时应温和滚入视口");

        // 再次点击「今天」色块（透视卡已展开）：此时才允许穿透跳转至 records
        await todayCell.dispatch("click");
        assert.equal(host.reviewWorkspace, "records", "透视卡已展开后二次点击同一天色块应穿透至 records");
        assert.equal(host.historyScope, "day");

        // 关闭透视卡应清 heatmapInsightDate 而不破坏 selectedHistoryDate
        host.reviewWorkspace = "lifeHeatmap";
        host.heatmapInsightDate = today;
        insightCardVisible = true;
        navMod.exports.bindPageNavigationHandlers(rootEl, host);
        await closeBtn.dispatch("click");
        assert.equal(host.heatmapInsightDate, "", "关闭透视卡应清空 heatmapInsightDate");
        assert.equal(host.selectedHistoryDate, today, "关闭透视卡应保留有效 selectedHistoryDate");
    }
    console.log("✔ Item 6 passed: lifeHeatmap first-click opens insight card on today + narrow scrollIntoView + second-click drilldown");

    /* ============================================================
     * 7. 构建产物红线扫描 (dist/index.css)
     * ============================================================ */
    {
        const css = read("dist/index.css");
        assert.equal(css.includes(":has("), false, "dist/index.css 严禁包含 :has(");
        const blurMatches = [...css.matchAll(/blur\(\s*(\d+(?:\.\d+)?)px\s*\)/g)].map((m) => Number(m[1]));
        const badBlurs = blurMatches.filter((v) => v >= 15);
        assert.deepEqual(badBlurs, [], `dist/index.css 严禁包含 blur(>=15px), found: ${badBlurs.join(",")}`);
        assert.equal(/:root\s*\{[^}]*--lc-checkin-bg/.test(css), false, "dist/index.css 严禁 :root 主题变量泄露");
    }
    console.log("✔ Redline checks passed: 0 :has(, 0 blur(>=15px), 0 :root leaks in dist/index.css");
    console.log("\n🎉 Batch 1 UX & Bug Fixes regression suite: ALL 6 ITEMS + REDLINE CHECKS PASSED!");
})();
