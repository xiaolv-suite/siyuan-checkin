"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const Module = require("node:module");
const ts = require("typescript");

const ROOT = path.resolve(__dirname, "..");

function transpileSrcTree() {
    const outDir = fs.mkdtempSync(path.join(os.tmpdir(), "siyuan-v31-sibling-"));
    const walk = (relDir = "") => {
        const absDir = path.join(ROOT, "src", relDir);
        for (const ent of fs.readdirSync(absDir, {withFileTypes: true})) {
            const rel = relDir ? path.join(relDir, ent.name) : ent.name;
            if (ent.isDirectory()) {
                walk(rel);
            } else if (ent.name.endsWith(".ts")) {
                const target = path.join(outDir, rel.replace(/\.ts$/, ".js"));
                fs.mkdirSync(path.dirname(target), {recursive: true});
                fs.writeFileSync(
                    target,
                    ts.transpileModule(fs.readFileSync(path.join(ROOT, "src", rel), "utf8"), {
                        compilerOptions: {target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS, esModuleInterop: true},
                    }).outputText,
                );
            }
        }
    };
    walk();
    return outDir;
}

const outDir = transpileSrcTree();
const origLoad = Module._load;
function withSiyuanStub(stubs, fn) {
    Module._load = function (request, parent, isMain) {
        if (request === "siyuan") return stubs;
        return origLoad.apply(this, arguments);
    };
    try {
        return fn();
    } finally {
        Module._load = origLoad;
    }
}

test("V31-CHECKIN-01: 底栏/顶栏/sync-notice 改为 100% 不透明背景，键盘态 display:none，且 0 :has(", () => {
    const baseScss = fs.readFileSync(path.join(ROOT, "src", "ui", "components", "_base.scss"), "utf8");
    const editorScss = fs.readFileSync(path.join(ROOT, "src", "ui", "components", "_editor.scss"), "utf8");
    const polishScss = fs.readFileSync(path.join(ROOT, "src", "ui", "polish.scss"), "utf8");

    assert.equal(/\.lc-checkin__mobile-nav\s*\{[^}]*background:\s*[^;]*transparent/.test(baseScss), false, "_base.scss 的 .lc-checkin__mobile-nav 禁止使用 transparent 背景");
    assert.equal(/\.lc-checkin__sync-notice\s*\{[^}]*background:\s*[^;]*transparent/.test(baseScss), false, ".lc-checkin__sync-notice 禁止使用 transparent 背景");
    assert.equal(/\.lc-checkin__editor-header\s*\{[^}]*background:\s*[^;]*transparent/.test(editorScss), false, "_editor.scss 吸顶页头禁止使用 transparent 背景");
    assert.equal(/> \.lc-checkin__topnav\s*\{[^}]*background:\s*[^;]*transparent/.test(polishScss), false, "polish.scss 桌面顶栏禁止使用 transparent 背景");

    assert.ok(polishScss.includes("display: none !important;"), "键盘弹起隐藏底栏必须使用 display: none !important");
    assert.equal(/\.lc-checkin-input-focused[^}]*visibility:\s*hidden/.test(polishScss), false, "禁止仅用 visibility: hidden 隐藏底栏");
    assert.ok(baseScss.includes('.lc-checkin--today .lc-checkin__header-actions [data-action="add"] { display: none; }'));

    const stripComments = (txt) => txt.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
    const walk = (dir) => {
        for (const ent of fs.readdirSync(dir, {withFileTypes: true})) {
            const p = path.join(dir, ent.name);
            if (ent.isDirectory()) walk(p);
            else if (/\.(ts|tsx|scss|css)$/i.test(ent.name)) {
                assert.equal(stripComments(fs.readFileSync(p, "utf8")).includes(":has("), false, `${p} 不得包含 :has(`);
            }
        }
    };
    walk(path.join(ROOT, "src"));
});

test("V31-CHECKIN-02: occasions.ts 抽屉展开降级顶部按钮并在空态消重，任意状态仅 1 个 lc-checkin__primary-button", () => {
    const {renderOccasionsView} = withSiyuanStub({Dialog: function () {}, getFrontend: () => "desktop"}, () => require(path.join(outDir, "render", "occasions.js")));
    const baseCtx = {
        appearance: "light",
        occasionStore: {version: 1, occasions: []},
        items: [],
        occasionTemplateCategory: "recommended",
        occasionTemplatesOpen: false,
        occasionKindFilter: "all",
        occasionStatusFilter: "all",
        occasionTimeFilter: "all",
        occasionSearchQuery: "",
        occasionSortMode: "next",
        occasionBookMirror: false,
        taskHorizonAvailable: false,
        helpOpen: false,
        filtersOpen: false,
        submitting: false,
        renderId: "test-1",
    };

    const htmlClosedEmpty = renderOccasionsView({...baseCtx, formOpen: false});
    const closedDrawerOpenAttr = /<details class="lc-checkin__occasion-form-drawer"[^>]*\bopen\b/.test(htmlClosedEmpty);
    assert.equal(closedDrawerOpenAttr, false, "抽屉收起时 details 不应带 open 属性");
    const closedWithoutDrawer = htmlClosedEmpty.replace(/<details class="lc-checkin__occasion-form-drawer"[\s\S]*?<\/section>\s*<\/details>/, "");
    assert.equal((closedWithoutDrawer.match(/class="lc-checkin__primary-button"/g) || []).length, 1, "抽屉收起且空态时可见 primary 按钮只能有 1 个");
    assert.ok(htmlClosedEmpty.includes('class="lc-checkin__primary-button" type="button" data-action="occasion-quick-submit"'));

    const htmlOpenEmpty = renderOccasionsView({...baseCtx, formOpen: true});
    const openPrimaryCount = (htmlOpenEmpty.match(/class="lc-checkin__primary-button"/g) || []).length;
    assert.equal(openPrimaryCount, 1, "抽屉展开时全页只能有 1 个 primary 按钮");
    assert.ok(htmlOpenEmpty.includes('class="lc-checkin__secondary-button" type="button" data-action="occasion-quick-submit"'));
    assert.ok(htmlOpenEmpty.includes('<button class="lc-checkin__primary-button" type="submit"'));
});

test("V31-CHECKIN-03: index.ts 焦点检测覆盖 input/textarea/select/[contenteditable]、Tab/Dock 绑定视口、移除今日顶栏重复 +、接入 safeWithSyncRetry", () => {
    const indexSrc = fs.readFileSync(path.join(ROOT, "src", "index.ts"), "utf8");

    assert.ok(indexSrc.includes('tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT"'));
    assert.ok(indexSrc.includes('getAttribute?.("contenteditable") === "true"'));
    assert.ok(indexSrc.includes("bindSurfaceViewportFor(plugin.dockElement)"));
    assert.ok(indexSrc.includes("bindSurfaceViewportFor(element)"));
    assert.ok(indexSrc.includes("this.surfaceViewportCleanups.get(root)?.()"));

    const topbarFn = indexSrc.match(/private renderMobileTopbar\(page: CheckinPageId\): string \{[\s\S]*?\n    \}/)?.[0] || "";
    assert.ok(topbarFn.length > 0);
    assert.equal(topbarFn.includes('data-action="add"'), false, "手机今日页顶栏不得渲染与底栏重复的 + 按钮");

    assert.ok(indexSrc.includes("safeWithSyncRetry(() => this.loadData(STORAGE_NAME))"));
    assert.ok(indexSrc.includes("safeWithSyncRetry(() => this.loadData(OCCASIONS_STORAGE_NAME))"));
    assert.ok(indexSrc.includes("safeWithSyncRetry(() => this.saveData(OCCASIONS_STORAGE_NAME, snapshot))"));
    const kpFn = indexSrc.match(/private async kernelPost[\s\S]*?\n    \}/)?.[0] || "";
    assert.ok(kpFn.includes("safeWithSyncRetry") && kpFn.includes("isLvSyncLockError"), "kernelPost 必须接入 safeWithSyncRetry 与 isLvSyncLockError");
});

test("V31-CHECKIN-04: bindSurfaceViewportFor 在 Android adjustResize 同步缩水下标记 data-keyboard-open 与 --lc-vv-h/--lv-vv-h，收起复位", (t) => {
    const prevWin = global.window;
    const vvListeners = new Map();
    const vv = {
        height: 844,
        offsetTop: 0,
        addEventListener(ev, fn) { vvListeners.set(ev, fn); },
        removeEventListener(ev) { vvListeners.delete(ev); },
    };
    global.window = {
        innerWidth: 390,
        innerHeight: 844,
        visualViewport: vv,
        addEventListener() {},
        removeEventListener() {},
    };
    t.after(() => { global.window = prevWin; });

    const {bindSurfaceViewportFor} = withSiyuanStub({Dialog: function () {}, getFrontend: () => "mobile"}, () => require(path.join(outDir, "render", "quick-dialog.js")));
    const attrs = new Map();
    const styleProps = new Map();
    const root = {
        style: {setProperty: (k, v) => styleProps.set(k, v)},
        setAttribute: (k, v) => attrs.set(k, String(v)),
        removeAttribute: (k) => attrs.delete(k),
    };

    const unbind = bindSurfaceViewportFor(root);
    assert.equal(attrs.has("data-keyboard-open"), false);

    global.window.innerHeight = 460;
    vv.height = 460;
    vvListeners.get("resize")();
    assert.equal(attrs.get("data-keyboard-open"), "true", "adjustResize 缩水必须标记 data-keyboard-open=true");
    assert.equal(styleProps.get("--lv-vv-h"), "460px");

    global.window.innerHeight = 844;
    vv.height = 844;
    vvListeners.get("resize")();
    assert.equal(attrs.has("data-keyboard-open"), false, "键盘收起后必须清除 data-keyboard-open");
    unbind();
});

test("V31-CHECKIN-05: safeWithSyncRetry 对同步锁 code=-1 自动重试并恢复，对普通错误不重试", async () => {
    const {registerLockAdapters, safeWithSyncRetry} = require(path.join(outDir, "storage", "locks.js"));
    const {isLvSyncLockError, lvWithSyncRetry} = require(path.join(outDir, "render", "lv-notice-kit.js"));
    registerLockAdapters({
        syncRetry: (op) => lvWithSyncRetry(op, {maxRetries: 2, baseDelayMs: 5}),
        isSyncLockError: isLvSyncLockError,
    });

    let lockAttempts = 0;
    const okRes = await safeWithSyncRetry(async () => {
        lockAttempts += 1;
        if (lockAttempts < 3) throw {code: -1, msg: "正在应用同步改动，请稍后重试"};
        return {code: 0, data: "ok"};
    });
    assert.deepEqual(okRes, {code: 0, data: "ok"});
    assert.equal(lockAttempts, 3);

    let bizAttempts = 0;
    await assert.rejects(
        () => safeWithSyncRetry(async () => {
            bizAttempts += 1;
            throw new Error("validation failed: missing name");
        }),
        /validation failed/,
    );
    assert.equal(bizAttempts, 1);
});

test.after(() => {
    fs.rmSync(outDir, {recursive: true, force: true});
});
