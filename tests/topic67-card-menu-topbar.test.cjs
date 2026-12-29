"use strict";

// topic#67：卡片菜单按钮与手动排序把手拆分、桌面顶栏露出重要日子/搜索、更多页精简。

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

const root = path.resolve(__dirname, "..");
const read = (...segments) => fs.readFileSync(path.join(root, ...segments), "utf8");
const compiledCache = new Map();
function loadTs(filename) {
    const fullPath = path.resolve(filename);
    if (compiledCache.has(fullPath)) return compiledCache.get(fullPath).exports;
    const loaded = {exports: {}};
    compiledCache.set(fullPath, loaded);
    const compiled = ts.transpileModule(fs.readFileSync(fullPath, "utf8"), {
        compilerOptions: {target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS},
    }).outputText;
    const localRequire = (name) => {
        if (name.startsWith(".")) {
            return loadTs(path.resolve(path.dirname(fullPath), name.endsWith(".ts") ? name : `${name}.ts`));
        }
        return require(name);
    };
    new Function("require", "module", "exports", compiled)(localRequire, loaded, loaded.exports);
    return loaded.exports;
}

const fragments = read("src", "render", "fragments.ts");
const bindings = read("src", "render", "today-bindings.ts");
const source = read("src", "index.ts");
const more = read("src", "render", "more.ts");
const ops = read("src", "plugin-ops.ts");
const baseCss = read("src", "ui", "components", "_base.scss");
const todayCss = read("src", "ui", "components", "_today.scss");
const workbenchCss = read("src", "ui", "workbench.scss");
const i18n = require("./i18n-dictionary-source.cjs")();

/* 1. 卡片菜单按钮始终渲染，拖拽把手只在手动排序出现且图标不再复用 more。 */
assert.match(fragments, /class="lc-checkin__menu-btn" type="button" data-card-menu-trigger aria-haspopup="menu" aria-expanded="false"/,
    "every card must render a menu trigger with aria-haspopup/expanded");
assert.match(fragments, /<button class="lc-checkin__menu-btn" type="button" data-card-menu-trigger/, 
    "the menu trigger is a native button, so Enter and Space activate the same click handler as a left click");
assert.match(fragments, /data-card-menu-trigger[\s\S]{0,260}uiIcon\("more"\)/,
    "the menu trigger keeps the three-dot icon");
assert.match(fragments, /ctx\.todaySortMode === "manual" && !complete[\s\S]{0,260}data-drag-handle[\s\S]{0,260}uiIcon\("sort"\)/,
    "the drag handle exists only in manual sort mode and uses the sort/grip icon");
assert.doesNotMatch(fragments, /data-drag-handle[^>]*>\$\{uiIcon\("more"\)\}/,
    "the drag handle must never borrow the more icon again");
assert.match(fragments, /const hasDragHandle = ctx\.todaySortMode === "manual" && !complete && !ctx\.bulkMode;/, "bulk mode never reserves a drag-handle track");

/* 2. 左键/键盘（button click）打开菜单，右键与 520ms 长按保留，aria-expanded 同步。 */
assert.match(bindings, /closest<HTMLElement>\("\[data-card-menu-trigger\]"\)/,
    "the card menu trigger listens for a left click");
assert.match(bindings, /openMenu\(card, x, y\)/, "the trigger opens the same card menu");
assert.match(bindings, /setAttribute\("aria-expanded", "true"\)/, "opening updates aria-expanded");
assert.match(bindings, /hasAttribute\?\.\("data-card-menu-trigger"\)[\s\S]{0,80}setAttribute\("aria-expanded", "false"\)/,
    "closing resets aria-expanded");
assert.match(bindings, /addEventListener\("contextmenu"/, "right-click still opens the menu");
assert.match(bindings, /\}, 520\);/, "touch long-press still opens the menu after 520ms");
assert.match(bindings, /event\.key === "Escape"[\s\S]{0,120}closeMenus\(true\)/, "the card menu closes on Escape from inside the menu");
assert.match(bindings, /addEventListener\("keydown", onWindowEscape, true\)[\s\S]{0,200}addEventListener\("keyup", onWindowEscape, true\)[\s\S]{0,300}removeEventListener\("keydown", onWindowEscape, true\)[\s\S]{0,120}removeEventListener\("keyup", onWindowEscape, true\)/, "window-capture Escape listeners cover keydown and keyup and are both cleaned up");
assert.match(bindings, /target\.closest\("\[data-card-menu-trigger\]"\)\) return;/, "the trigger click must not immediately close the menu");

/* 3. 桌面顶栏释放重要日子（带 7 天角标）、搜索与更多；手机底栏带角标。 */
assert.match(source, /\["occasions", t\("nav\.occasions"\), "calendar"\]/, "desktop top nav exposes important days");
assert.match(source, /upcomingOccasionBadgeCount\(\)/, "the top nav computes a due badge");
assert.match(source, /days >= 0 && days <= 7/, "the badge counts items due within seven days");
assert.match(source, /lc-checkin__topnav-badge/, "the top nav renders the due badge");
assert.match(source, /data-topnav-search aria-label="\$\{t\("more\.searchTitle"\)\}"/, "desktop top nav releases the search entry");
assert.match(source, /class="lc-checkin__topnav-more[\s\S]{0,220}data-mobile-nav="more"/, "more stays as a compact utility, not a duplicate tab");
assert.match(source, /data-topbar-more/, "the phone top bar keeps a more utility");
assert.match(source, /lc-checkin__mobile-nav-badge/, "the phone bottom bar renders the due badge");

/* 4. 更多页只保留五项低频入口，不再重复搜索/新建/重要日子。 */
assert.doesNotMatch(more, /\["new-project"/, "more no longer duplicates the new-check-in action");
assert.doesNotMatch(more, /\["search"/, "more no longer duplicates the search action");
assert.doesNotMatch(more, /\["occasions"/, "more no longer duplicates important days");
for (const action of ["archived", "data", "appearance", "external", "about"]) {
    assert.match(more, new RegExp(`\\["${action}"`), `more keeps the ${action} destination`);
}
const moreView = loadTs(path.join(root, "src", "render", "more.ts")).renderMoreView();
const moreActions = [...moreView.matchAll(/data-more-action="([^"]+)"/g)].map((match) => match[1]);
assert.deepEqual(moreActions, ["daily-note", "archived", "data", "appearance", "external", "about"],
    "the rendered more page exposes the daily-note quick action plus the five low-frequency destinations");

/* 5. 搜索与手机顶部更多有真实行为绑定。 */
assert.match(ops, /data-topnav-search[\s\S]{0,500}\[data-today-search\][\s\S]{0,120}\.focus\(\)/,
    "top search navigates to today and focuses the search field");
assert.match(ops, /data-topbar-more[\s\S]{0,200}host\.showMore\(root\)/, "phone top-bar more opens the more page");

/* 6. 390/900 响应式与 44px 触控：手机四格、窄桌面五格、菜单/顶栏工具 ≥44。 */
assert.match(baseCss, /\.lc-checkin__mobile-nav--compact \{[^}]*grid-template-columns:\s*repeat\(4,/, "phone nav keeps four cells");
assert.match(baseCss, /\.lc-checkin-dock-host > \.lc-checkin__mobile-nav \{[^}]*grid-template-columns:\s*repeat\(5,/, "narrow desktop keeps five cells");
assert.match(baseCss, /\.lc-checkin__mobile-topbar :is\([^)]*lc-checkin__topbar-utility[^)]*\) \{[\s\S]{0,400}min-width:\s*44px;[\s\S]{0,240}min-height:\s*44px;/, "phone top-bar tools keep a 44px touch target");
assert.match(todayCss, /\.lc-checkin__menu-btn \{[\s\S]{0,320}min-width:\s*30px;[\s\S]{0,120}min-height:\s*30px;/, "the card menu button has a stable touch box");
assert.match(todayCss, /\.lc-checkin__item-action \.lc-checkin__menu-btn \{ grid-column: 4;/, "the menu button owns the fourth action track");
assert.match(todayCss, /\.lc-checkin__item-action \.lc-checkin__drag-handle \{ grid-column: 5;/, "the drag handle moves to its own fifth track");
assert.match(workbenchCss, /\.lc-checkin__menu-btn[^}]*flex: 0 0 44px[^}]*min-height: 44px;/, "narrow action bars give the menu button a 44px target");
assert.match(baseCss, /@container lc-tab \(max-width: 719px\) \{[\s\S]{0,900}lc-checkin__topnav-tabs-wrap \{\s*display: none !important;/, "narrow tab keeps only brand + utilities in the top bar");
assert.match(baseCss, /@container lc-tab \(max-width: 719px\) \{[\s\S]{0,1200}\[data-mobile-nav="more"\] \{\s*display: none !important;/, "narrow tab keeps four bottom cells because the compact top bar owns more");
assert.match(todayCss, /@container lc5 \(min-width: 900px\) and \(max-width: 1360px\) \{[\s\S]{0,500}\.lc-checkin__item--draggable \.lc-checkin__item-action \{\s*grid-template-columns: var\(--lc-action-slot\) minmax\(64px, var\(--lc-action-primary\)\) var\(--lc-action-slot\) var\(--lc-action-slot\);/, "the hidden-handle range drops the empty fifth track");

/* 7. 中英文文案齐备。 */
const moreAriaCount = i18n.split('"item.moreAria"').length - 1;
assert.ok(moreAriaCount >= 2, `item.moreAria must exist in zh-CN and en-US (found ${moreAriaCount})`);

/* 8. Behaviour: window keyup capture closes the menu and resets aria/focus. */
{
    const classMatch = (el, cls) => typeof el.className === "string" && el.className.split(/\s+/).includes(cls);
    class FakeEl {
        constructor(tag = "div") {
            this.tagName = tag.toUpperCase();
            this.className = "";
            this.attrs = new Map();
            this.listeners = new Map();
            this.children = [];
            this.dataset = {};
            this.style = {};
            this.parentNode = null;
            this.isConnected = true;
            this.offsetParent = null;
            this.rect = {left: 0, top: 0, right: 240, bottom: 320, width: 240, height: 320};
        }
        get classList() {
            const self = this;
            return {contains: (cls) => classMatch(self, cls), add: () => undefined, remove: () => undefined};
        }
        set innerHTML(value) {
            this._html = String(value ?? "");
            if (this._html.includes("data-menu-action")) {
                const actions = [new FakeEl("button"), new FakeEl("button")];
                actions.forEach((el, index) => {
                    el.className = "";
                    el.setAttribute("data-menu-action", index === 0 ? "edit" : "archive");
                    el.parentNode = this;
                });
                this.children = actions;
            }
        }
        get innerHTML() { return this._html || ""; }
        setAttribute(key, value) { this.attrs.set(key, String(value)); }
        getAttribute(key) { return this.attrs.has(key) ? this.attrs.get(key) : null; }
        hasAttribute(key) { return this.attrs.has(key); }
        addEventListener(type, fn) {
            if (!this.listeners.has(type)) this.listeners.set(type, []);
            this.listeners.get(type).push(fn);
        }
        removeEventListener(type, fn) {
            this.listeners.set(type, (this.listeners.get(type) || []).filter((entry) => entry !== fn));
        }
        appendChild(child) { child.parentNode = this; this.children.push(child); return child; }
        remove() {
            if (this.parentNode) this.parentNode.children = this.parentNode.children.filter((entry) => entry !== this);
            this.parentNode = null;
            this.isConnected = false;
        }
        querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
        querySelectorAll(selector) {
            const all = [];
            const walk = (node) => {
                for (const child of node.children) { all.push(child); walk(child); }
            };
            walk(this);
            if (selector.startsWith(".")) return all.filter((el) => classMatch(el, selector.slice(1)));
            if (selector === "[data-menu-action]") return all.filter((el) => el.hasAttribute("data-menu-action"));
            if (selector === "[data-card-menu-trigger]") return all.filter((el) => el.hasAttribute("data-card-menu-trigger"));
            return all.filter((el) => el.tagName === selector.toUpperCase());
        }
        getBoundingClientRect() { return this.rect; }
        focus() { fakeDocument.activeElement = this; }
        closest(selector) {
            let node = this;
            while (node) {
                if (selector.startsWith(".") ? classMatch(node, selector.slice(1)) : node.hasAttribute?.(selector.replace(/^\[|\]$/g, ""))) return node;
                node = node.parentNode;
            }
            return null;
        }
        contains(node) {
            let cursor = node;
            while (cursor) { if (cursor === this) return true; cursor = cursor.parentNode; }
            return false;
        }
    }
    const fakeDocument = {
        activeElement: null,
        listeners: new Map(),
        createElement: (tag) => new FakeEl(tag),
        addEventListener(type, fn) {
            if (!this.listeners.has(type)) this.listeners.set(type, []);
            this.listeners.get(type).push(fn);
        },
        removeEventListener(type, fn) {
            this.listeners.set(type, (this.listeners.get(type) || []).filter((entry) => entry !== fn));
        },
    };
    const fakeWindow = {
        innerWidth: 1000,
        innerHeight: 800,
        listeners: new Map(),
        addEventListener(type, fn) {
            if (!this.listeners.has(type)) this.listeners.set(type, []);
            this.listeners.get(type).push(fn);
        },
        removeEventListener(type, fn) {
            this.listeners.set(type, (this.listeners.get(type) || []).filter((entry) => entry !== fn));
        },
    };
    const originalWindow = globalThis.window;
    const originalDocument = globalThis.document;
    globalThis.window = fakeWindow;
    globalThis.document = fakeDocument;
    try {
        const item = {id: "item-e2e", name: "E2E", archived: false, kind: "binary", unit: "次", target: 1};
        const host = {
            store: {items: [item], events: []},
            todaySortMode: "manual",
            bulkMode: false,
        };
        const module = {exports: {}};
        const compiled = ts.transpileModule(fs.readFileSync(path.join(root, "src", "render", "today-bindings.ts"), "utf8"), {
            compilerOptions: {target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS},
        }).outputText;
        const localRequire = (name) => {
            if (name === "../i18n") return {t: (key) => key};
            if (name === "../model") return {
                getActiveItemById: () => item,
                isItemAvailableOnDate: () => true,
                isScheduledToday: () => true,
                isComplete: () => false,
                getEventsForDay: () => [],
                isSkipEvent: () => false,
                dateKey: () => "2026-12-06",
            };
            if (name === "../plugin-ops") return {getQuickTodayItems: () => []};
            if (name === "../shared") return {
                captureActionMoment: () => ({occurredAt: "", localDate: "2026-12-06"}),
                currentCalendarDate: () => new Date("2026-12-06T12:00:00+08:00"),
                escapeHtml: (value) => String(value ?? ""),
                getRecordStep: () => 1,
            };
            if (name === "../ui/icons") return {uiIcon: () => "<svg></svg>"};
            if (name === "./notice") return {showMessage: () => undefined, openPromptDialog: async () => null};
            if (name === "./action-busy") return {runExclusiveAction: (fn) => fn()};
            if (name === "./lv-notice-kit") return {lvSurfaceStack: {push: () => () => {}}};
            return {};
        };
        new Function("require", "module", "exports", compiled)(localRequire, module, module.exports);

        const rootEl = new FakeEl("div");
        rootEl.className = "lc-checkin";
        const card = new FakeEl("article");
        card.className = "lc-checkin__item";
        card.dataset.itemId = item.id;
        const trigger = new FakeEl("button");
        trigger.className = "lc-checkin__menu-btn";
        trigger.setAttribute("data-card-menu-trigger", "");
        trigger.setAttribute("aria-expanded", "false");
        trigger.setAttribute("aria-haspopup", "menu");
        card.appendChild(trigger);
        rootEl.appendChild(card);

        module.exports.bindItemContextMenuFor(host, rootEl);
        const clickEvent = {target: trigger, clientX: 24, clientY: 24, preventDefault: () => undefined, stopPropagation: () => undefined};
        for (const listener of rootEl.listeners.get("click") || []) listener(clickEvent);
        assert.ok(rootEl.querySelector(".lc-checkin__item-context-menu"), "left click must append the card menu");
        assert.equal(trigger.getAttribute("aria-expanded"), "true");

        const keyupListeners = fakeWindow.listeners.get("keyup") || [];
        assert.ok(keyupListeners.length >= 1, "a window keyup capture listener must be registered while the menu is open");
        const keyupEvent = {key: "Escape", preventDefault: () => undefined, stopPropagation: () => undefined};
        keyupListeners[0](keyupEvent);

        assert.equal(rootEl.querySelector(".lc-checkin__item-context-menu"), null, "Escape keyup must remove the menu");
        assert.equal(trigger.getAttribute("aria-expanded"), "false", "Escape keyup must reset aria-expanded");
        assert.equal(fakeDocument.activeElement, trigger, "Escape keyup must return focus to the trigger");
        assert.equal((fakeWindow.listeners.get("keyup") || []).length, 0, "the keyup listener must be removed after close");
    } finally {
        globalThis.window = originalWindow;
        globalThis.document = originalDocument;
    }
}

/* 9. Every desktop page keeps search + more on the right (incl. quick dialog chrome). */
{
    const indexSource = fs.readFileSync(path.join(root, "src", "index.ts"), "utf8");
    const ast = ts.createSourceFile("index.ts", indexSource, ts.ScriptTarget.Latest, true);
    const pluginClass = ast.statements.find((node) => ts.isClassDeclaration(node));
    assert.ok(pluginClass, "plugin class must exist");
    const wanted = ["renderTopNav", "upcomingOccasionBadgeCount"];
    const methods = wanted.map((name) => {
        const member = pluginClass.members.find((node) => node.name?.getText(ast) === name);
        assert.ok(member, `Plugin method ${name} must exist`);
        return member.getText(ast);
    });
    const hostJs = ts.transpileModule(`class TopNavHost {\n${methods.join("\n")}\n}`, {
        compilerOptions: {target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS},
    }).outputText;
    const TopNavHost = new Function(
        "t", "uiIcon", "escapeHtml", "getOccurrenceDate", "daysBetweenHalfOpen", "dateKey", "currentCalendarDate",
        `${hostJs}; return TopNavHost;`,
    )(
        (key) => key,
        () => "<svg></svg>",
        (value) => String(value ?? ""),
        () => undefined,
        () => undefined,
        () => "2026-12-06",
        () => new Date("2026-12-06T12:00:00+08:00"),
    );
    const host = new TopNavHost();
    host.occasionStore = {occasions: []};
    host.avatarImage = "";
    host.palette = "default";
    host.quickDialog = undefined;
    host.quickDialogElement = undefined;
    host.quickDialogFullscreen = false;
    host.isMobileFrontend = false;
    for (const page of ["today", "review", "occasions", "archived", "settings", "more"]) {
        const html = host.renderTopNav({}, page);
        assert.ok(html.includes('data-mobile-nav="more"'), `${page} top nav must keep the more entry`);
        assert.ok(html.includes('data-topnav-search'), `${page} top nav must keep the search entry`);
    }
    const quickRoot = {};
    host.quickDialog = {};
    host.quickDialogElement = quickRoot;
    const quickHtml = host.renderTopNav(quickRoot, "occasions");
    assert.ok(quickHtml.includes('data-mobile-nav="more"'), "quick-window occasions page must keep the more entry");
    assert.ok(quickHtml.includes('data-topnav-search'), "quick-window occasions page must keep the search entry");
    assert.ok(quickHtml.includes('data-action="close-dialog"'), "quick-window chrome must stay alongside search/more");
}

console.log("topic#67 card menu / top nav checks passed.");

/* 10. Mobile occasions topbar compacts to back + title + more + close (topic#72 follow-up). */
{
    const indexSource = fs.readFileSync(path.join(root, "src", "index.ts"), "utf8");
    const ast = ts.createSourceFile("index.ts", indexSource, ts.ScriptTarget.Latest, true);
    const pluginClass = ast.statements.find((node) => ts.isClassDeclaration(node));
    assert.ok(pluginClass, "plugin class must exist");
    const member = pluginClass.members.find((node) => node.name?.getText(ast) === "renderMobileTopbar");
    assert.ok(member, "Plugin.renderMobileTopbar must exist");
    const hostJs = ts.transpileModule(`class MobileTopbarHost {\n${member.getText(ast)}\n}`, {
        compilerOptions: {target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS},
    }).outputText;
    const MobileTopbarHost = new Function("t", "uiIcon", "escapeHtml", "currentCalendarDate", `${hostJs}; return MobileTopbarHost;`)(
        (key) => key,
        () => "<svg></svg>",
        (value) => String(value ?? ""),
        () => new Date("2026-12-29T12:00:00+08:00"),
    );
    const host = new MobileTopbarHost();
    host.palette = "default";
    host.getPageTitle = (page) => (page === "occasions" ? "重要日子" : page);
    host.resolvedAppearance = () => "light";
    host.todayProgressLabel = () => "";

    const occasions = host.renderMobileTopbar("occasions");
    assert.ok(occasions.includes('data-action="back"'), "occasions mobile topbar must keep back");
    assert.ok(occasions.includes("data-topbar-more"), "occasions mobile topbar must keep more");
    assert.ok(occasions.includes('data-action="close-dialog"'), "occasions mobile topbar must keep close");
    assert.ok(!occasions.includes("data-topnav-search"), "occasions search must move into the inline compact toolbar");
    assert.ok(!occasions.includes('data-action="new-occasion"'), "occasions new action must move to the bottom nav/FAB");
    assert.equal((occasions.match(/<button/g) || []).length, 3, "occasions topbar must render exactly back/more/close");

    const today = host.renderMobileTopbar("today");
    assert.ok(today.includes("data-topnav-search"), "other mobile pages must keep the search entry");
    assert.ok(today.includes("data-topbar-more"), "other mobile pages must keep the more entry");
}

/* 11. Occasions compact layout contracts (CSS + markup). */
{
    const occasionsSource = fs.readFileSync(path.join(root, "src", "render", "occasions.ts"), "utf8");
    const toolbarStart = occasionsSource.indexOf('<div class="lc-checkin__occasion-toolbar">');
    const toolbarEnd = occasionsSource.indexOf("</div>", toolbarStart);
    const toolbar = occasionsSource.slice(toolbarStart, toolbarEnd);
    assert.ok(toolbar.includes("data-occasion-search"), "compact toolbar must contain search");
    assert.ok(toolbar.includes("data-occasion-sort"), "compact toolbar must contain sort");
    assert.ok(toolbar.includes("lc-checkin__occasion-filter-fold"), "filter fold must live inside the compact toolbar");
    assert.ok(occasionsSource.includes("lc-checkin__occasion-fab"), "occasions page must expose a mobile FAB new entry");
    assert.match(occasionsSource, /class="lc-checkin__occasion-fab"[^>]*data-action="new-occasion"/s,
        "FAB must call the real new-occasion action");

    const css = fs.readFileSync(path.join(root, "src", "ui", "maintenance-responsive.scss"), "utf8");
    assert.match(css, /\.lc-checkin__occasion-cat-bar\s*\{[^}]*flex-wrap:\s*nowrap;[^}]*overflow-x:\s*auto;/s,
        "mobile category chips must scroll horizontally");
    assert.match(css, /\.lc-checkin__occasion-toolbar\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\)\s+auto\s+auto;/s,
        "mobile toolbar must fit search + sort + filter in one row");
    assert.match(css, /\.lc-checkin__occasion-quickbar-row input\s*\{[^}]*height:\s*40px;/s,
        "quick one-line input must be 40px tall");
    assert.match(css, /\.lc-checkin__occasion-manager-row[^}]*grid-template-columns:\s*30px minmax\(0,\s*1fr\) auto\s*!important;/s,
        "mobile row must put actions on the right in one row");
}

console.log("topic#67 card menu / top nav checks passed.");
