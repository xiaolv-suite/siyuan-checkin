const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const ts = require("typescript");

/* 6807 P3-1：今日日记入口必须默认可见、可点击。
   过去它只存在于两个默认收起的 <details> 里（rect 0×0），只能 force click。
   现在页头常驻入口，折叠区入口保留；这里同时守门渲染和点击绑定。 */
const sourceRoot = path.join(__dirname, "..", "src");
const outputRoot = fs.mkdtempSync(path.join(os.tmpdir(), "siyuan-daily-note-entry-"));
const compiled = new Set();

function compile(relative) {
    const filename = path.resolve(sourceRoot, relative);
    if (compiled.has(filename)) return;
    compiled.add(filename);
    const output = ts.transpileModule(fs.readFileSync(filename, "utf8"), {
        compilerOptions: {target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS},
    }).outputText;
    const target = path.join(outputRoot, path.relative(sourceRoot, filename).replace(/\.ts$/, ".js"));
    fs.mkdirSync(path.dirname(target), {recursive: true});
    fs.writeFileSync(target, output);
    for (const [, request] of output.matchAll(/require\("(\.[^"]+)"\)/g)) {
        compile(path.relative(sourceRoot, path.resolve(path.dirname(filename), `${request}.ts`)));
    }
}

compile("render/daily-note-entry.ts");
const {DAILY_NOTE_ACTION, renderDailyNoteEntry, bindDailyNoteEntry} = require(path.join(outputRoot, "render/daily-note-entry.js"));

assert.equal(DAILY_NOTE_ACTION, "open-daily-note");
const markup = renderDailyNoteEntry({text: "今日日记", ariaLabel: "打开今日日记文档"});
assert.match(markup, /^<button type="button"/, "the entry is a real button");
assert.match(markup, /class="lc-checkin__small-button lc-checkin__daily-note-entry"/, "the entry uses the visible pill style");
assert.match(markup, /data-action="open-daily-note"/, "the entry reuses the existing action binding");
assert.match(markup, /aria-label="打开今日日记文档"/, "the short label keeps the full accessible name");
assert.match(markup, /title="打开今日日记文档"/, "the full name is available on hover/long-press");
assert.match(markup, />今日日记<\/button>$/, "the short label is visible");
assert.doesNotMatch(markup, /<details|hidden|disabled/, "the entry itself is not hidden or disabled");
const escaped = renderDailyNoteEntry({text: "<b>x</b>", ariaLabel: 'a"b<c'});
assert.doesNotMatch(escaped, /<b>x<\/b>/, "label text is escaped");
assert.match(escaped, /&lt;b&gt;x&lt;\/b&gt;/);
assert.match(escaped, /a&quot;b&lt;c/, "aria/title values are escaped");

function fakeButton() {
    const listeners = {};
    return {
        dataset: {action: "open-daily-note"},
        addEventListener(type, listener) { listeners[type] = listener; },
        click() { listeners.click?.({currentTarget: this}); },
    };
}

const buttons = [fakeButton(), fakeButton()];
let queriedSelector = "";
const root = {
    querySelectorAll(selector) {
        queriedSelector = selector;
        return buttons;
    },
};
const openedFor = [];
bindDailyNoteEntry(root, (target) => {
    openedFor.push(target);
    return Promise.reject(new Error("expected failures stay silent"));
});
assert.equal(queriedSelector, "[data-action='open-daily-note']", "binding covers every daily-note entry");
buttons[0].click();
buttons[1].click();
assert.deepEqual(openedFor, [root, root], "both the header and fold entries invoke the host opener with their surface root");

const silentButtons = [fakeButton()];
bindDailyNoteEntry({querySelectorAll: () => silentButtons});
silentButtons[0].click();

(async () => {
    await new Promise((resolve) => setImmediate(resolve));
    const entriesWithoutButtons = {querySelectorAll() { return []; }};
    assert.doesNotThrow(() => bindDailyNoteEntry(entriesWithoutButtons, () => Promise.resolve()), "missing entries are harmless");

    /* 真正渲染 Today 页头：入口必须在默认可见的 <header> 内，而不是折叠区。 */
    compile("render/fragments.ts");
    const {renderTodayView} = require(path.join(outputRoot, "render/fragments.js"));
    const model = require(path.join(outputRoot, "model.js"));
    const {t, setPluginLanguage} = require(path.join(outputRoot, "i18n.js"));
    setPluginLanguage("zh-CN");
    const store = model.createDefaultStore();
    store.items = [{
        id: "daily-entry-item", name: "示例项目", icon: "✓", kind: "binary", target: 1, unit: "次",
        schedule: {type: "daily"}, createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z", createdDate: "2026-01-01", revisions: [], archivePeriods: [],
    }];
    store.events = [];
    const todayHtml = renderTodayView({
        store,
        currentStreaks: new Map(),
        bulkMode: false,
        bulkSelected: new Set(),
        todaySortMode: "manual",
        occasionStore: {version: 1, occasions: []},
        todayGroupMode: "none",
        collapsedTodayGroups: new Set(),
        completedCollapsed: false,
        pendingOnly: false,
        todayQuery: "",
        weekStripVisible: false,
        saveState: "idle",
        supportsCustomTab: true,
        appearance: "light",
        reducedMotion: false,
        bestStreakValue: 0,
        focusTimerProvider: "none",
        activeFocusItemId: undefined,
        heatmapYearOffset: 0,
        expandedExactEntries: [],
        pendingAttachments: new Map(),
        quickEntryCancelled: new Set(),
    });
    const header = todayHtml.match(/<header class="lc-checkin__header">[\s\S]*?<\/header>/)?.[0] || "";
    assert.ok(header, "today view still renders its header");
    assert.match(header, /class="lc-checkin__small-button lc-checkin__daily-note-entry"/, "default view header carries the daily-note entry");
    assert.match(header, /data-action="open-daily-note"/, "header entry is wired to the existing action");
    assert.ok(header.includes(t("today.openDailyNoteShort")), "header entry uses the visible short label");
    assert.ok(header.includes(`aria-label="${t("today.openDailyNote")}"`), "header entry keeps the full accessible name");
    assert.doesNotMatch(header, /<details/, "the header entry is not nested in a collapsed container");
    assert.ok(todayHtml.indexOf("lc-checkin__daily-note-entry") < todayHtml.indexOf("<main"), "the entry appears before the main list, in the default viewport");
    assert.ok((todayHtml.match(/data-action="open-daily-note"/g) || []).length >= 3, "the existing fold entries remain available");

    const bindSource = fs.readFileSync(path.join(sourceRoot, "render", "bind-today.ts"), "utf8");
    assert.match(bindSource, /import \{bindDailyNoteEntry\} from "\.\/daily-note-entry"/, "Today bindings import the shared entry binder");
    assert.match(bindSource, /bindDailyNoteEntry\(root, \(target\) => host\.openDailyNote\?\.\(target\)\)/, "Today bindings delegate to the host opener with the correct this binding");

    /* 真实手机前端的今日页头动作被 CSS 隐藏；更多页必须保留明确入口。 */
    compile("render/more.ts");
    const {renderMoreView, bindMoreNavigationFor} = require(path.join(outputRoot, "render/more.js"));
    const moreHtml = renderMoreView();
    assert.match(moreHtml, /data-more-action="daily-note"/, "more page exposes a daily-note destination");
    assert.ok(moreHtml.includes(t("today.openDailyNote")), "more destination uses the full daily-note label");
    assert.ok(moreHtml.includes(t("more.dailyNoteHint")), "more destination explains what it does");
    const moreButton = {
        dataset: {moreAction: "daily-note"},
        addEventListener(type, listener) { this.clickListener = listener; },
        click() { this.clickListener?.(); },
    };
    const moreRoot = {
        querySelectorAll(selector) { return selector === "[data-more-action]" ? [moreButton] : []; },
    };
    let moreOpened = 0;
    bindMoreNavigationFor({
        showToday() {},
        showArchived() {},
        showSettings() {},
        showEditor() {},
        openDailyNote(target) {
            assert.equal(target, moreRoot, "more entry opens today's note for its own surface");
            moreOpened += 1;
        },
    }, moreRoot);
    moreButton.click();
    await Promise.resolve();
    assert.equal(moreOpened, 1, "clicking the more-page daily-note entry invokes the host opener");

    console.log("daily-note-entry: all assertions passed");
})().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
