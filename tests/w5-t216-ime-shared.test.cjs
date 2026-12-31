/* W5 / T-W2-16 第一批：checkin 键盘 Enter 守卫统一改用共享 isImeComposing（src/render/core/lv-ime.ts）。
   覆盖：
   1. 共享 helper 语义（isComposing / keyCode 229 / which 229 / key === Process / 正常事件放行）；
   2. 实际 bind-today 搜索框 keydown 行为：合成期 Enter 不触发快速记录，非合成期 Enter 正常触发；
   3. 源码接线契约：关键 Enter/Esc 输入框守卫均引用共享 helper，不再内联 isComposing || keyCode === 229。 */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const ts = require("typescript");

const root = path.join(__dirname, "..");
const read = (rel) => fs.readFileSync(path.join(root, rel), "utf8");
const transpile = (code) => ts.transpileModule(code, {
    compilerOptions: {target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS},
}).outputText;

// 1. 共享 helper 语义
const imeExports = {};
vm.runInNewContext(transpile(read("src/render/core/lv-ime.ts")), {
    exports: imeExports,
    module: {exports: imeExports},
    require: () => ({}),
});
const {isImeComposing} = imeExports;
assert.equal(typeof isImeComposing, "function", "shared lv-ime exports isImeComposing");
assert.equal(isImeComposing(null), false);
assert.equal(isImeComposing({key: "Enter", keyCode: 13, which: 13, isComposing: false}), false);
assert.equal(isImeComposing({key: "Enter", isComposing: true}), true);
assert.equal(isImeComposing({key: "Enter", keyCode: 229}), true);
assert.equal(isImeComposing({key: "Enter", which: 229}), true);
assert.equal(isImeComposing({key: "Process", keyCode: 13}), true);

// 2. bind-today 搜索框真实 keydown 行为（非合成 Enter 触发快速记录；合成期不触发）
const todayExports = {};
const timers = new Map();
let nextTimer = 0;
vm.runInNewContext(transpile(read("src/render/bind-today.ts")), {
    exports: todayExports,
    module: {exports: todayExports},
    require: (id) => (id === "./core/lv-ime" ? imeExports : new Proxy(function () { return {}; }, { get: (_t, p) => (p === "__esModule" ? false : () => ({})) })),
    window: {
        setTimeout(fn) { const id = ++nextTimer; timers.set(id, fn); return id; },
        clearTimeout(id) { timers.delete(id); },
    },
});
function makeButton() {
    return {hidden: false, disabled: false, clicks: 0, click() { this.clicks++; }, addEventListener() {}, setAttribute() {}, removeAttribute() {}, focus() {}};
}
function makeSearch() {
    const handlers = new Map();
    return {
        isConnected: true,
        value: "",
        addEventListener: (name, fn) => handlers.set(name, fn),
        fire(name, details = {}) {
            const event = {preventDefault() { this.defaultPrevented = true; }, stopPropagation() {}, ...details};
            handlers.get(name)?.(event);
            return event;
        },
    };
}
function fixture() {
    const search = makeSearch();
    const quickRecordBtn = makeButton();
    const rootEl = {
        isConnected: true,
        search,
        querySelector: (selector) => (selector === "[data-today-search]" ? search : selector === "[data-action='quick-entry-record']" ? quickRecordBtn : null),
        querySelectorAll: () => [],
    };
    const host = {
        todayQuery: "",
        quickEntryCancelled: new Set(),
        currentPage: "today",
        pageForRoot() { return this.currentPage; },
        setTodayQueryForRoot() {},
        render() {},
        focusTodaySearch() {},
    };
    for (const name of ["bindDialogClose", "bindItemDrag", "bindQuickKeyboard", "bindBulkMode", "bindFocusTimerPanel", "bindMobileNav"]) host[name] = () => {};
    todayExports.bindTodayHandlers(rootEl, host);
    return {search, quickRecordBtn};
}
for (const [label, event] of [
    ["isComposing", {key: "Enter", isComposing: true, keyCode: 13}],
    ["keyCode 229", {key: "Enter", isComposing: false, keyCode: 229}],
    ["which 229", {key: "Enter", isComposing: false, which: 229}],
    ["Process", {key: "Process", isComposing: false, keyCode: 13}],
]) {
    const f = fixture();
    const fired = f.search.fire("keydown", event);
    assert.equal(f.quickRecordBtn.clicks, 0, `composing Enter (${label}) must not trigger quick record`);
    assert.notEqual(fired.defaultPrevented, true, `composing Enter (${label}) must not preventDefault`);
}
{
    const f = fixture();
    const fired = f.search.fire("keydown", {key: "Enter", isComposing: false, keyCode: 13});
    assert.equal(f.quickRecordBtn.clicks, 1, "non-composing Enter triggers quick record once");
    assert.equal(fired.defaultPrevented, true, "non-composing Enter preventDefault");
}

// 3. 源码接线契约：关键输入框 keydown 守卫统一使用共享 helper
const keyFiles = [
    "src/render/bind-today.ts",
    "src/render/bind-occasions.ts",
    "src/render/bind-editor.ts",
    "src/render/bind-page-navigation.ts",
    "src/render/settings-bind.ts",
    "src/render/quick-dialog.ts",
    "src/render/journal-dialog.ts",
    "src/render/notice.ts",
    "src/render/micro-reflection-dialog.ts",
    "src/render/avatar-editor.ts",
    "src/plugin-ops.ts",
    "src/index.ts",
];
for (const rel of keyFiles) {
    const src = read(rel);
    assert.match(src, /import \{ isImeComposing \} from "(?:\.\.?\/)*(?:render\/)?core\/lv-ime";/, `${rel} imports shared isImeComposing`);
    assert.doesNotMatch(src, /(?:e|event|evt)\.isComposing \|\| (?:e|event|evt)\.keyCode === 229/, `${rel} no longer inlines keydown IME guard`);
}
assert.match(read("src/features/a11y-focus-announcer.ts"), /isImeComposing\(event\)/, "evaluateModalKeydown uses shared isImeComposing");

console.log("w5-t216-ime-shared: checkin shared isImeComposing contract and bind-today behavior passed.");
