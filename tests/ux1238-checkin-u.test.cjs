require("./helpers/shared-lunar-resolver.cjs");
"use strict";
// 2026.12.38 打卡体验首包 U 项（CI-UX-06 / CI-UX-08）行为回归。
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const ts = require("typescript");
const Module = require("node:module");

const root = path.join(__dirname, "..");

function systemChrome() {
    return [
        process.env.CHROME_PATH,
        "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
        "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
        process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, "Google", "Chrome", "Application", "chrome.exe") : "",
        "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
        "/usr/bin/google-chrome",
        "/usr/bin/google-chrome-stable",
    ].filter(Boolean).find((candidate) => fs.existsSync(candidate));
}

function resolveEsbuild() {
    const base = path.join(root, "node_modules", ".pnpm");
    for (const dir of fs.readdirSync(base).filter((name) => name.startsWith("esbuild@"))) {
        const candidate = path.join(base, dir, "node_modules", "esbuild");
        if (fs.existsSync(candidate)) return require(candidate);
    }
    return require("esbuild");
}

async function pluginBatchUndoChecks() {
    const outRoot = fs.mkdtempSync(path.join(os.tmpdir(), "siyuan-ux1238-u-"));
    for (const file of ["date-keys.ts", "record-step.ts", "quota.ts", "rules.ts", "model.ts"]) {
        const dest = path.join(outRoot, file.replace(/\.ts$/, ".js"));
        fs.mkdirSync(path.dirname(dest), {recursive: true});
        fs.writeFileSync(dest, ts.transpileModule(fs.readFileSync(path.join(root, "src", file), "utf8"), {
            compilerOptions: {target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS},
        }).outputText, "utf8");
    }
    const model = require(path.join(outRoot, "model.js"));
    if (!global.window) global.window = global;
    if (!global.document) {
        const mockEl = () => ({
            style: {}, dataset: {}, children: [], hidden: false,
            classList: {add() {}, remove() {}, toggle() {}, contains() { return false; }},
            set innerHTML(_) {}, get innerHTML() { return ""; }, set textContent(_) {}, get textContent() { return ""; },
            setAttribute() {}, getAttribute() { return null; }, removeAttribute() {},
            appendChild(child) { this.children.push(child); return child; }, insertAdjacentHTML() {}, remove() {},
            addEventListener() {}, removeEventListener() {}, querySelector: () => null, querySelectorAll: () => [],
            closest: () => null, contains: () => false, focus: () => {},
        });
        global.document = {
            hidden: false, visibilityState: "visible", body: mockEl(), documentElement: mockEl(), head: mockEl(),
            querySelector: () => null, querySelectorAll: () => [], getElementById: () => null,
            addEventListener() {}, removeEventListener() {}, createElement: mockEl,
        };
    }
    global.window.addEventListener ||= () => {};
    global.window.removeEventListener ||= () => {};
    global.window.setTimeout = setTimeout;
    global.window.clearTimeout = clearTimeout;
    global.window.setInterval = setInterval;
    global.window.clearInterval = clearInterval;
    global.window.requestAnimationFrame = (cb) => setTimeout(cb, 0);
    global.window.cancelAnimationFrame = (id) => clearTimeout(id);
    global.MutationObserver ||= class {observe() {} disconnect() {}};
    global.matchMedia ||= () => ({matches: false, addEventListener() {}, removeEventListener() {}});
    const origRequire = Module.prototype.require;
    Module.prototype.require = function (id) {
        if (id === "siyuan") {
            return {
                Plugin: class {
                    constructor() { this.name = "siyuan-checkin"; this.data = {}; this.eventBus = {on() {}, off() {}}; }
                    addTopBar() { return {addEventListener() {}}; }
                    addTab() {} addDock() {} addCommand() {} addIcons() {} addStatusBar() {} registerSlashCommand() {}
                    async loadData() { return null; } async saveData() {}
                },
                Dialog: class { constructor() { this.element = {querySelector: () => null, querySelectorAll: () => [], addEventListener() {}}; } destroy() {} },
                showMessage() {}, getFrontend: () => "desktop", fetchSyncPost: async () => ({code: 0, data: []}),
                openTab: async () => {}, openMobileFileById: async () => {},
            };
        }
        return origRequire.apply(this, arguments);
    };
    let CheckinPlugin;
    try {
        const mod = require(path.join(root, "dist", "index.js"));
        CheckinPlugin = mod.default || mod;
    } finally {
        Module.prototype.require = origRequire;
    }
    const today = model.dateKey(new Date());
    const mkItem = (id, name) => model.normalizeItem({
        id, name, icon: "", kind: "binary", target: 1, unit: "次", schedule: {type: "daily"},
        createdAt: `${today}T00:00:00.000Z`, updatedAt: `${today}T00:00:00.000Z`, createdDate: today,
    });
    const store = model.normalizeStore({
        version: 3, profile: {name: "UX", avatar: "", bio: ""},
        items: [mkItem("a", "阅读"), mkItem("b", "跑步"), mkItem("c", "早睡")],
        events: [], eventTombstones: [], itemTombstones: [],
    });
    const plugin = new CheckinPlugin();
    plugin.initializationState = "idle";
    plugin.storageReady = true;
    plugin.acceptingOperations = true;
    plugin.disposed = false;
    plugin.disposing = false;
    plugin.store = store;
    plugin.lastPersistedStore = model.normalizeStore(JSON.parse(JSON.stringify(store)));
    let persistCount = 0;
    plugin.persist = async () => { persistCount += 1; };
    plugin.invalidateSummary = () => {};
    plugin.renderBackgroundUpdate = () => {};
    plugin.render = () => {};
    plugin.broadcast = () => {};
    plugin.syncRecentRecordToast = () => {};
    plugin.scheduleAuditPersist = () => {};
    plugin.writebackNoteAnchor = async () => {};
    plugin.reconcileLifelogOnEventsRemoved = async () => {};
    plugin.lifelogJournal = {enabled: false};
    plugin.setRecentRecord = function (record) { this.recentRecord = record; };
    plugin.pendingLifelogEvents ||= new Map();
    plugin.undoneLifelogEventIds ||= new Set();

    const completed = await plugin.completeItems(["a", "b", "c"]);
    assert.equal(completed, true, "批量完成应成功");
    assert.equal(plugin.store.events.length, 3, "批量完成应一次写入 3 条事件");
    assert.equal(persistCount, 1, "批量完成只落盘一次");
    const receipt = plugin.recentRecord;
    assert.ok(receipt && Array.isArray(receipt.eventIds) && receipt.eventIds.length === 3, "批量回执必须携带整批 3 个 eventId");
    assert.equal(receipt.message, "已完成 3 个项目", "批量回执文案明确整批 3 项");
    assert.equal(await plugin.undoRecentRecord(), true, "整批撤销应成功");
    assert.equal(plugin.store.events.length, 0, "整批撤销必须一次恢复 3 条");
    assert.equal(persistCount, 2, "整批撤销只落盘一次");

    const single = await plugin.completeItems(["a"]);
    assert.equal(single, true);
    assert.equal(plugin.recentRecord.eventIds.length, 1, "单条完成回执保持单事件语义");
    assert.match(plugin.recentRecord.message, /阅读/, "单条完成回执文案保持不变");
    assert.equal(await plugin.undoRecentRecord(), true);
    assert.equal(plugin.store.events.length, 0, "单条撤销语义不变");
    console.log("ok - CI-UX-08: 批量完成回执含整批 eventIds，撤销整批一次恢复 3 条且单条语义不变");
}

async function browserUChecks() {
    const chrome = systemChrome();
    if (!chrome) {
        console.log("UX1238 browser checks skipped: 本机未安装系统 Chrome");
        return;
    }
    const esbuild = resolveEsbuild();
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "siyuan-ux1238-u-browser-"));
    const stub = path.join(tmp, "siyuan-stub.js");
    fs.writeFileSync(stub, `
export class Dialog {
    constructor(o) {
        this._o = o;
        this.element = document.createElement("div");
        this.element.className = "b3-dialog";
        this.element.innerHTML = '<div class="b3-dialog__container"><div class="b3-dialog__header">' + (o.title || "") + '</div><div class="b3-dialog__body">' + (o.content || "") + '</div></div>';
        document.body.appendChild(this.element);
    }
    destroy() { this.element.remove(); this._o && this._o.destroyCallback && this._o.destroyCallback(); }
}
export function showMessage() {}
export function openTab() {}
export function getFrontend() { return "desktop"; }
export async function fetchSyncPost() { return {code: 0, data: []}; }
export async function fetchPost() { return {code: 0, data: null}; }
export async function saveExportFile() { return ""; }
export async function openMobileFileById() {}
export class Plugin {}
`, "utf8");
    const outfile = path.join(tmp, "bundle.js");
    esbuild.buildSync({
        stdin: {
            contents: 'import {bindBulkModeFor, bindItemContextMenuFor} from "../src/render/today-bindings"; import {bindSwipeTipFor, runBackfillFlow} from "../src/render/bind-today"; import * as model from "../src/model"; import * as shared from "../src/shared"; import {renderRecentRecordView} from "../src/render/fragments"; window.__x = {bindBulkModeFor, bindItemContextMenuFor, bindSwipeTipFor, runBackfillFlow, model, shared, renderRecentRecordView};',
            resolveDir: path.join(root, "tests"),
            sourcefile: "ux1238-u-entry.ts",
            loader: "ts",
        },
        outfile,
        bundle: true,
        format: "iife",
        platform: "browser",
        target: "chrome120",
        alias: {siyuan: stub},
        logLevel: "error",
    });
    const {chromium} = require("playwright");
    const browser = await chromium.launch({headless: true, executablePath: chrome});
    try {
        const page = await browser.newPage({viewport: {width: 1280, height: 800}});
        await page.route("http://ux.test/", (route) => route.fulfill({contentType: "text/html", body: '<!doctype html><html><body><div id="root" class="lc-checkin lc-checkin--today" style="position:relative;width:360px;height:700px"></div><div id="root2"></div><div id="root3"></div></body></html>'}));
        await page.goto("http://ux.test/");
        await page.evaluate(dicts => { globalThis.__LV_CHECKIN_I18N__ = dicts; }, require("./i18n-browser-bootstrap.cjs")());
        await page.addScriptTag({content: fs.readFileSync(outfile, "utf8")});
        const result = await page.evaluate(async () => {
            const X = window.__x;
            const wait = (ms = 60) => new Promise((resolve) => setTimeout(resolve, ms));
            const root = document.getElementById("root");
            const store = X.model.createDefaultStore();
            const mk = (id, name, direction) => X.model.normalizeItem({
                id, name, icon: "", kind: "binary", target: 1, unit: "次", schedule: {type: "daily"},
                createdAt: "2026-12-01T00:00:00.000Z", updatedAt: "2026-12-01T00:00:00.000Z", createdDate: "2026-12-01",
                ...(direction ? {direction} : {}),
            });
            store.items = [mk("read", "阅读"), mk("quit", "戒酒", "atMost")];
            store.events = [];
            root.innerHTML = '<div class="lc-checkin__item" data-item-id="read" style="height:60px"><button type="button" data-card-menu-trigger>⋯</button></div><div class="lc-checkin__item" data-item-id="quit" style="height:60px"><button type="button" data-card-menu-trigger>⋯</button></div>';
            const recorded = [];
            let renders = 0;
            const host = {
                store, currentPage: "today", itemFingerprint: () => "ip", revisionFingerprint: () => "rp",
                recordEvent: async (item, value, moment, fp) => { recorded.push({itemId: item.id, value, moment}); return {id: "ev1"}; },
                enqueueMutation: async (op) => op(), render: () => { renders += 1; },
                showEditor() {}, showInsights() {}, openMicroReflection() {}, openStreakFreezeDialog() {}, freezeTodayDirect() {},
                backfillItem(item, card, root) { void X.runBackfillFlow(host, item, card, root); },
                skipItemToday: async () => true, unskipItemToday: async () => true, archiveItems: async () => true,
                setItemArchived: async () => true, deleteItemWithRecords: async () => true, deleteItemsWithRecords: async () => true,
                reorderItems: async () => true, bulkMode: false, bulkSelected: new Set(), todaySortMode: "manual",
            };
            X.bindItemContextMenuFor(host, root);
            root.querySelector('[data-item-id="read"] [data-card-menu-trigger]').click();
            await wait();
            const menu = root.querySelector(".lc-checkin__item-context-menu");
            const backfillBtn = menu?.querySelector('[data-menu-action="backfill"]');
            const menuHadBackfill = Boolean(backfillBtn);
            const menuLabel = backfillBtn ? backfillBtn.textContent.trim() : "";
            backfillBtn?.click();
            await wait(80);
            const prompt = document.querySelector("[data-prompt-input]");
            const promptDefault = prompt ? prompt.value : "";
            const d = X.shared.currentCalendarDate();
            const y = new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1);
            const pad = (n) => String(n).padStart(2, "0");
            const yesterday = `${y.getFullYear()}-${pad(y.getMonth() + 1)}-${pad(y.getDate())}`;
            if (prompt) {
                prompt.value = yesterday;
                document.querySelector("[data-prompt-confirm]")?.click();
            }
            await wait(120);
            const recordedAfterMenu = recorded.slice();
            root.querySelector('[data-item-id="quit"] [data-card-menu-trigger]').click();
            await wait();
            const quitMenu = root.querySelector(".lc-checkin__item-context-menu");
            const quitHasBackfill = Boolean(quitMenu?.querySelector('[data-menu-action="backfill"]'));
            quitMenu?.remove();

            // 首次可关闭手势提示
            const root2 = document.getElementById("root2");
            localStorage.removeItem("xlc-sp-tip");
            root2.innerHTML = '<div class="lc-checkin__swipe-tip" data-swipe-tip hidden><span>左滑补卡</span><button type="button" data-swipe-tip-close>关闭</button></div>';
            X.bindSwipeTipFor(root2);
            const tip = root2.querySelector("[data-swipe-tip]");
            const tipVisibleFirst = tip.hidden === false;
            tip.querySelector("[data-swipe-tip-close]").click();
            const tipHiddenAfterClose = tip.hidden === true;
            const tipStored = localStorage.getItem("xlc-sp-tip");
            root2.innerHTML = '<div class="lc-checkin__swipe-tip" data-swipe-tip hidden><span>左滑补卡</span><button type="button" data-swipe-tip-close>关闭</button></div>';
            X.bindSwipeTipFor(root2);
            const tipHiddenSecond = root2.querySelector("[data-swipe-tip]").hidden === true;

            // 批量操作轻确认
            const root3 = document.getElementById("root3");
            root3.innerHTML = '<span data-bulk-check="a"></span><span data-bulk-check="b"></span><button type="button" data-action="bulk-complete">完成</button><button type="button" data-action="bulk-skip">跳过</button><button type="button" data-action="bulk-archive">归档</button>';
            const calls = {complete: 0, skip: 0, archive: 0, completeIds: []};
            const host3 = {
                store: {items: [{id: "a", name: "阅读"}, {id: "b", name: "跑步"}], events: []},
                bulkMode: true, bulkSelected: new Set(["a", "b"]),
                completeItems: async (ids) => { calls.complete += 1; calls.completeIds = ids; return true; },
                skipItems: async () => { calls.skip += 1; return true; },
                archiveItems: async () => { calls.archive += 1; return true; },
                deleteItemsWithRecords: async () => true, render() {},
            };
            X.bindBulkModeFor(host3, root3);
            const clickBulk = async (action, confirmIt) => {
                host3.bulkMode = true;
                host3.bulkSelected.clear();
                host3.bulkSelected.add("a");
                host3.bulkSelected.add("b");
                const btn = root3.querySelector(`[data-action="${action}"]`);
                btn.click();
                await wait(50);
                const dialog = document.querySelector(".b3-dialog");
                const message = dialog?.querySelector(".b3-dialog__body")?.textContent || "";
                const hasDialog = Boolean(dialog);
                (dialog?.querySelector(confirmIt ? "[data-confirm-ok]" : "[data-confirm-cancel]"))?.click();
                await wait(80);
                return {hasDialog, message};
            };
            const cancelComplete = await clickBulk("bulk-complete", false);
            const afterCancelComplete = calls.complete;
            await wait(300);
            const okComplete = await clickBulk("bulk-complete", true);
            const afterConfirmComplete = {complete: calls.complete, completeIds: calls.completeIds.slice(), bulkMode: host3.bulkMode};
            await wait(300);
            const cancelSkip = await clickBulk("bulk-skip", false);
            const afterCancelSkip = calls.skip;
            await wait(300);
            const okSkip = await clickBulk("bulk-skip", true);
            await wait(300);
            await clickBulk("bulk-archive", true);
            const receipt = X.renderRecentRecordView({eventId: "e3", eventIds: ["e1", "e2", "e3"], itemId: "a", message: "已完成 3 个项目", progress: 1, target: 1, unit: "次"}, undefined, true);
            const singleReceipt = X.renderRecentRecordView({eventId: "e1", itemId: "a", message: "已记录 阅读 +1 次", progress: 1, target: 1, unit: "次"}, undefined, true);
            return {
                menuHadBackfill, menuLabel, promptDefault, yesterday, recordedAfterMenu, renders, quitHasBackfill,
                tipVisibleFirst, tipHiddenAfterClose, tipStored, tipHiddenSecond,
                cancelComplete, afterCancelComplete, okComplete, afterConfirmComplete,
                cancelSkip, afterCancelSkip, okSkip, calls,
                receipt, singleReceipt,
            };
        });
        assert.equal(result.menuHadBackfill, true, "卡片 ⋯ 菜单必须提供补卡入口（无需手势）");
        assert.match(result.menuLabel, /补卡/);
        assert.equal(result.promptDefault, result.yesterday, "菜单补卡复用选日期弹窗且默认昨天");
        assert.equal(result.recordedAfterMenu.length, 1, "菜单补卡确认后写入一条记录");
        assert.equal(result.recordedAfterMenu[0].moment.localDate, result.yesterday);
        assert.ok(result.renders >= 1, "补卡成功后应触发重绘");
        assert.equal(result.quitHasBackfill, false, "戒除(atMost)项不显示补卡入口");
        assert.equal(result.tipVisibleFirst, true, "首次进入 Today 显示手势提示");
        assert.equal(result.tipHiddenAfterClose, true, "手势提示可关闭");
        assert.equal(result.tipStored, "1");
        assert.equal(result.tipHiddenSecond, true, "提示只显示一次");
        assert.equal(result.cancelComplete.hasDialog, true, "批量完成前必须出现确认框");
        assert.match(result.cancelComplete.message, /2/);
        assert.match(result.cancelComplete.message, /阅读/);
        assert.equal(result.afterCancelComplete, 0, "取消批量完成不得写入");
        assert.equal(result.okComplete.hasDialog, true);
        assert.equal(result.afterConfirmComplete.complete, 1, "确认后批量完成执行一次");
        assert.deepEqual(result.afterConfirmComplete.completeIds, ["a", "b"]);
        assert.equal(result.afterConfirmComplete.bulkMode, false);
        assert.equal(result.cancelSkip.hasDialog, true, "批量跳过前出现确认");
        assert.equal(result.afterCancelSkip, 0, "取消批量跳过不得写入");
        assert.equal(result.okSkip.hasDialog, true);
        assert.equal(result.calls.skip, 1);
        assert.equal(result.calls.archive, 1, "批量归档同样先确认后执行");
        assert.match(result.receipt, /已完成 3 个项目/);
        assert.match(result.receipt, /×3/, "批量回执撤销按钮应标明整批 3 项");
        assert.match(result.receipt, /data-action="undo-record"/);
        assert.doesNotMatch(result.singleReceipt, /×/, "单条回执撤销按钮保持原语义");
        console.log("ok - CI-UX-06: 卡片 ⋯ 菜单补卡复用选日期写入流程；首次手势提示可关闭且只显示一次");
        console.log("ok - CI-UX-08: 批量完成/跳过/归档先确认可取消；批量回执标明整批撤销");
    } finally {
        await browser.close();
    }
}

(async () => {
    await pluginBatchUndoChecks();
    await browserUChecks();
})().catch((error) => {
    console.error(error);
    process.exit(1);
});
