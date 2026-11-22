/* T-2004 刷新链修复守门：数据确认后的 force 刷新不再无限等 focusout，
   同时保留普通后台刷新的防打断语义与未提交草稿保护。 */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

const opsSource = fs.readFileSync(path.join(__dirname, "..", "src", "plugin-ops.ts"), "utf8");

/* 静态钉：可选的 force 开关只由调用方在数据确认后开启 */
assert.match(
    opsSource,
    /export interface BackgroundRenderOptions \{\s*force\?: boolean;\s*\}/,
    "T-2004: BackgroundRenderOptions exposes an optional force flag",
);
assert.match(
    opsSource,
    /export function renderBackgroundUpdateFor\(host: PluginOpsHost, options\?: BackgroundRenderOptions\): void \{/,
    "T-2004: renderBackgroundUpdateFor accepts optional options",
);
assert.match(opsSource, /const force = options\?\.force === true;/, "T-2004: force is opt-in");
assert.match(opsSource, /if \(page === "editor"\) return;/, "T-2004: editor roots stay protected under force");
assert.match(opsSource, /focusedDraftDirty = !nonTextTypes\.includes/, "T-2004: dirty draft detection is part of force");
assert.match(opsSource, /__lvDeferredBackgroundRender/, "T-2004: a deferred render record is kept per root");
assert.match(opsSource, /deferred\?\.cancel\(\);/, "T-2004: force/manual render cancels a stale deferred render");

const fnMatch = opsSource.match(/export function renderBackgroundUpdateFor\(host: PluginOpsHost, options\?: BackgroundRenderOptions\): void \{[\s\S]*?\n\}\n/);
assert.ok(fnMatch, "T-2004: renderBackgroundUpdateFor is extractable for behavior tests");
const transpiled = ts.transpileModule(fnMatch[0], {compilerOptions: {target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS}}).outputText;
const renderBackgroundUpdateFor = new Function("exports", `${transpiled}; return renderBackgroundUpdateFor;`)({});

const GUARD_SELECTOR = "input, textarea, select, [contenteditable='true']";

function makeControl(overrides = {}) {
    const listeners = new Map();
    const control = {
        tagName: "INPUT",
        type: "text",
        value: "",
        defaultValue: "",
        dataset: {},
        isConnected: true,
        isContentEditable: false,
        selectionStart: 0,
        selectionEnd: 0,
        selectionDirection: "none",
        parentElement: null,
        closest: () => null,
        matches(selector) {
            if (selector === GUARD_SELECTOR) return control.tagName !== "BUTTON";
            if (selector === "[data-today-search]") return control.dataset.todaySearch === "1";
            return false;
        },
        addEventListener(name, handler) { listeners.set(name, handler); },
        removeEventListener(name, handler) {
            if (listeners.get(name) === handler) listeners.delete(name);
        },
        querySelector: () => null,
        focus() {},
        setSelectionRange() {},
        __listeners: listeners,
        ...overrides,
    };
    return control;
}

function makeRoot(control) {
    return {
        isConnected: true,
        contains: (element) => element === control,
        querySelector: () => null,
    };
}

function withDocument(activeElement, fn) {
    const previousDocument = global.document;
    global.document = {activeElement, body: {}};
    try {
        return fn();
    } finally {
        if (previousDocument === undefined) delete global.document;
        else global.document = previousDocument;
    }
}

/* 1) 默认路径保持防打断：聚焦输入框时只挂起，不重绘 */
{
    const control = makeControl({value: "", defaultValue: ""});
    const root = makeRoot(control);
    const renders = [];
    const host = {dockElement: root, pageOfRoot: () => "today", renderInto: (target) => renders.push(target), disposed: false, disposing: false, currentPage: "today"};
    withDocument(control, () => renderBackgroundUpdateFor(host));
    assert.equal(renders.length, 0, "default background render must defer while an input is focused");
    assert.equal(control.dataset.pendingRenderFlush, "true", "pending marker is kept");
    assert.equal(control.__listeners.has("focusout"), true, "focusout flush is registered");
    // 失焦后补渲染一次，且清理标记
    const flush = control.__listeners.get("focusout");
    control.isConnected = true;
    flush();
    assert.equal(renders.length, 1, "focusout flushes the deferred render");
    assert.equal(control.dataset.pendingRenderFlush, undefined, "pending marker cleared after flush");
}

/* 2) force 也必须保护未提交草稿：value !== defaultValue 时继续延后 */
{
    const control = makeControl({value: "5", defaultValue: "1"});
    const root = makeRoot(control);
    const renders = [];
    const host = {dockElement: root, pageOfRoot: () => "today", renderInto: (target) => renders.push(target), disposed: false, disposing: false, currentPage: "today"};
    withDocument(control, () => renderBackgroundUpdateFor(host, {force: true}));
    assert.equal(renders.length, 0, "force must not discard an in-progress draft");
    assert.equal(control.dataset.pendingRenderFlush, "true", "dirty draft keeps the deferred flush");
}

/* 3) force + 无未提交草稿：立即重绘并作废旧挂起，之后的 focusout 不再重复重绘 */
{
    const control = makeControl({value: "1", defaultValue: "1"});
    const root = makeRoot(control);
    const renders = [];
    const host = {dockElement: root, pageOfRoot: () => "today", renderInto: (target) => renders.push(target), disposed: false, disposing: false, currentPage: "today"};
    let staleFlush;
    withDocument(control, () => {
        renderBackgroundUpdateFor(host); // 先进入挂起状态
        staleFlush = control.__listeners.get("focusout");
        assert.ok(staleFlush, "deferred flush exists before force");
        renderBackgroundUpdateFor(host, {force: true});
        assert.equal(renders.length, 1, "force renders immediately");
        assert.equal(control.dataset.pendingRenderFlush, undefined, "force clears the pending marker");
        assert.equal(control.__listeners.has("focusout"), false, "force removes the focusout listener");
        staleFlush();
    });
    assert.equal(renders.length, 1, "a stale focusout must not render a second time");
}

/* 4) force + 无聚焦控件：直接重绘；编辑页仍跳过 */
{
    const dock = {isConnected: true, contains: () => false, querySelector: () => null};
    const editor = {isConnected: true, contains: () => false, querySelector: () => null};
    const renders = [];
    const host = {
        pageOfRoot: (root) => root === editor ? "editor" : "today",
        renderInto: (target) => renders.push(target),
        disposed: false,
        disposing: false,
        currentPage: "today",
    };
    withDocument(null, () => renderBackgroundUpdateFor(Object.assign(host, {dockElement: dock, tabElement: editor}), {force: true}));
    assert.deepEqual(renders, [dock], "force refreshes data surfaces and never the editor root");
}

/* 5) select / 非文本 input 不视为草稿：force 可以立即刷新 */
{
    const select = makeControl({tagName: "SELECT"});
    const root = makeRoot(select);
    const renders = [];
    const host = {dockElement: root, pageOfRoot: () => "today", renderInto: (target) => renders.push(target), disposed: false, disposing: false, currentPage: "today"};
    withDocument(select, () => renderBackgroundUpdateFor(host, {force: true}));
    assert.equal(renders.length, 1, "select focus does not block a confirmed refresh");

    const checkbox = makeControl({type: "checkbox", value: "on", defaultValue: "on"});
    const checkboxRoot = makeRoot(checkbox);
    const checkboxRenders = [];
    const checkboxHost = {dockElement: checkboxRoot, pageOfRoot: () => "today", renderInto: (target) => checkboxRenders.push(target), disposed: false, disposing: false, currentPage: "today"};
    withDocument(checkbox, () => renderBackgroundUpdateFor(checkboxHost, {force: true}));
    assert.equal(checkboxRenders.length, 1, "non-text input does not block a confirmed refresh");
}

/* 6) 旧回退分支：force 时不再因为 isTypingInTodayInputFor 而整体挂起；脏草稿仍被保护 */
{
    const dirty = makeControl({value: "草稿", defaultValue: ""});
    const dirtyRoot = makeRoot(dirty);
    const dirtyRenders = [];
    const dirtyHost = {
        roots: () => [dirtyRoot],
        pageOfRoot: () => "today",
        pageForRoot: () => "today",
        render: (target) => dirtyRenders.push(target),
        isTypingInTodayInputFor: () => true,
        currentPage: "today",
        disposed: false,
        disposing: false,
    };
    withDocument(dirty, () => renderBackgroundUpdateFor(dirtyHost, {force: true}));
    assert.equal(dirtyRenders.length, 0, "legacy path still protects a dirty draft");
    assert.equal(dirtyHost.pendingRenderAfterTyping, true, "legacy pending flag is preserved for dirty drafts");

    const clean = makeControl({value: "", defaultValue: ""});
    const cleanRoot = makeRoot(clean);
    const cleanRenders = [];
    const cleanHost = {
        roots: () => [cleanRoot],
        pageOfRoot: () => "today",
        pageForRoot: () => "today",
        render: (target) => cleanRenders.push(target),
        isTypingInTodayInputFor: () => true,
        currentPage: "today",
        disposed: false,
        disposing: false,
    };
    withDocument(clean, () => renderBackgroundUpdateFor(cleanHost, {force: true}));
    assert.deepEqual(cleanRenders, [cleanRoot], "legacy path renders the typing root under force when no draft is at risk");
}

console.log("background-render-force-flush: all assertions passed");
