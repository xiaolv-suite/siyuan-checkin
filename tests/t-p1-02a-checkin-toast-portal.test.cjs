/* T-P1-02a regression gate:
 * 1. Clipboard calls use safeCopyText; business portals use resolvePortalRoot.
 * 2. Redundant success Toasts stay denoised while errors/async completion stay intact.
 * 3. Async thinking/binding-hydration containers expose in-place aria-busy / role=status.
 * 4. Mobile close buttons keep flex: none and >=44x44 min hit dimensions.
 */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

const root = path.join(__dirname, "..");
const read = (...parts) => fs.readFileSync(path.join(root, ...parts), "utf8");

function walk(dir, out = []) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
            if (["node_modules", "dist", "build", "release"].includes(entry.name)) continue;
            walk(full, out);
        } else if (/\.(ts|tsx|js|mjs|cjs|svelte)$/.test(entry.name)) {
            out.push(full);
        }
    }
    return out;
}

const lockJson = JSON.parse(read(".lv-kit.lock.json"));
const lockedFiles = new Set(Object.keys(lockJson.files || {}).map((p) => p.replace(/\\/g, "/")));

// 1. Static zero-regression checks for clipboard & portal primitives (excluding projected lv-kit files)
const bareClipboard = [];
const bareBodyAppend = [];
for (const file of walk(path.join(root, "src"))) {
    const rel = path.relative(root, file).replace(/\\/g, "/");
    if (rel.startsWith("src/render/core/") || rel.startsWith("src/render/ui/") || lockedFiles.has(rel)) continue;
    const src = fs.readFileSync(file, "utf8");
    if (/clipboard\.writeText\s*\(/.test(src)) bareClipboard.push(rel);
    if (/document\.body\.append(Child)?\s*\(/.test(src)) bareBodyAppend.push(rel);
}
assert.deepEqual(bareClipboard, [], `unexpected bare clipboard.writeText: ${bareClipboard.join(", ")}`);
assert.deepEqual(bareBodyAppend, [], `unexpected business document.body.append*: ${bareBodyAppend.join(", ")}`);

// 2. Runtime behavior of projected safeCopyText & resolvePortalRoot
const busSrc = read("src", "render", "core", "lv-window-bus.ts");
const busJs = ts.transpileModule(busSrc, {
    compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS },
}).outputText;
const busMod = { exports: {} };
const mainBody = { tagName: "BODY", id: "main-body" };
new Function("exports", "require", "module", "document", "navigator", busJs)(
    busMod.exports,
    () => ({}),
    busMod,
    { body: mainBody },
    {},
);
const { safeCopyText, resolvePortalRoot } = busMod.exports;

const secondaryBody = {
    tagName: "BODY",
    id: "secondary-body",
    children: [],
    appendChild(el) {
        this.children.push(el);
        el.parentNode = this;
    },
    removeChild(el) {
        this.children = this.children.filter((x) => x !== el);
        el.parentNode = null;
    },
};
const secondaryDoc = {
    defaultView: { navigator: {} }, // non-HTTPS / no navigator.clipboard
    body: secondaryBody,
    createElement(tag) {
        return {
            tagName: tag.toUpperCase(),
            value: "",
            style: {},
            attrs: {},
            setAttribute(k, v) { this.attrs[k] = v; },
            focus() {},
            select() {},
            setSelectionRange() {},
            parentNode: null,
        };
    },
    execCommand(cmd) {
        return cmd === "copy";
    },
};

(async () => {
    const copied = await safeCopyText("hello-nas", secondaryDoc);
    assert.equal(copied, true, "safeCopyText must fall back to execCommand on non-HTTPS contexts");
    assert.equal(secondaryBody.children.length, 0, "safeCopyText must remove temp textarea after copy");

    const secureDoc = {
        defaultView: { navigator: { clipboard: { writeText: async () => {} } } },
        body: secondaryBody,
    };
    assert.equal(await safeCopyText("secure", secureDoc), true, "safeCopyText prefers ownerDocument clipboard");

    assert.equal(resolvePortalRoot({ ownerDocument: { body: secondaryBody } }), secondaryBody);
    assert.equal(resolvePortalRoot(null), mainBody);

    // 3. Business portal callers use resolvePortalRoot
    const reminderSrc = read("src", "render", "reminder-delivery.ts");
    assert.match(reminderSrc, /resolvePortalRoot\(root \?\? host\.dockElement/);
    assert.doesNotMatch(reminderSrc, /document\.body\.appendChild\(runtime\.announcer\)/);

    // 4. Toast denoising & in-place loading feedback
    const indexSrc = read("src", "index.ts");
    assert.doesNotMatch(indexSrc, /showMessage\(t\("msg\.itemsCompleted"/);
    assert.doesNotMatch(indexSrc, /showMessage\(t\("msg\.skipDone"/);
    assert.doesNotMatch(indexSrc, /showMessage\(t\("msg\.unskipDone"/);
    assert.match(indexSrc, /this\.setRecentRecord\(/, "recent-record undo bar remains intact");
    assert.match(indexSrc, /safeCopyText\(payload, this\.activeRoot\?\.ownerDocument \?\? document\)/);

    const editorBind = read("src", "render", "bind-editor.ts");
    assert.match(editorBind, /safeCopyText\(prompt, copyBtn\.ownerDocument\)/);
    assert.doesNotMatch(editorBind, /const fallbackCopy/);
    assert.match(editorBind, /showMessage\(t\("editor\.aiDraftPromptCopyFailed"\)\)/);

    const occasionsBind = read("src", "render", "bind-occasions.ts");
    assert.match(occasionsBind, /safeCopyText\(markdown, button\.ownerDocument\)/);
    assert.doesNotMatch(occasionsBind, /showMessage\(copied \? t\("occ\.copyMarkdownSuccess"/);
    assert.doesNotMatch(occasionsBind, /showMessage\(t\("occ\.copyMarkdownSuccess"/);
    assert.match(occasionsBind, /showMessage\(t\("occ\.copyMarkdownFailed"\)\)/);
    assert.doesNotMatch(occasionsBind, /document\.body\.append\(ta\)/);

    const pageNav = read("src", "render", "bind-page-navigation.ts");
    assert.match(pageNav, /safeCopyText\(prompt, copyBtn\.ownerDocument\)/);
    assert.match(pageNav, /safeCopyText\(markdown, button\.ownerDocument\)/);
    assert.match(pageNav, /safeCopyText\(prompt, button\.ownerDocument\)/);
    assert.doesNotMatch(pageNav, /showMessage\(t\("msg\.reportCopied"\)\)/);
    assert.doesNotMatch(pageNav, /showMessage\(t\("review\.copyDayLifelogSuccess"/);
    assert.doesNotMatch(pageNav, /showMessage\(t\("review\.assistantPromptCopied"\)\)/);
    assert.doesNotMatch(pageNav, /document\.body\.append\(ta\)/);
    assert.match(pageNav, /showMessage\(t\(opened \? "review\.assistantOpened" : "review\.assistantOpenUnavailable"\)\)/);

    const settingsBind = read("src", "render", "settings-bind.ts");
    assert.doesNotMatch(settingsBind, /settingsFeedback\(t\(success\)\); showMessage\(t\(success\)\)/);
    assert.doesNotMatch(settingsBind, /settingsFeedback\(t\("set\.targetCleared"\)\); showMessage\(t\("set\.targetCleared"\)\)/);
    assert.match(settingsBind, /settingsFeedback\(t\("msg\.reminderPresetApplied"\)\)/);
    assert.doesNotMatch(settingsBind, /showMessage\(t\("msg\.reminderPresetApplied"\)\)/);
    assert.match(settingsBind, /safeCopyText\(serializeDiagnostics\(host\.diagnostics\), copyBtn\?\.ownerDocument\)/);
    assert.match(settingsBind, /node\.setAttribute\("aria-busy", "true"\)/);
    assert.match(settingsBind, /node\.removeAttribute\("aria-busy"\)/);

    const todayBindings = read("src", "render", "today-bindings.ts");
    assert.match(todayBindings, /lvNotify\?\.undo === "function"/);
    assert.match(todayBindings, /lvNotify\?\.capsule === "function"/);
    assert.match(todayBindings, /lvNotify\.undo\(\{[\s\S]*?message: t\("msg\.skipDone"/);
    assert.match(todayBindings, /message: t\("msg\.unskipDone"/);

    const fragmentsSrc = read("src", "render", "fragments.ts");
    assert.match(fragmentsSrc, /data-today-ai-thinking-host role="status" aria-busy="true"/);
    const reviewSrc = read("src", "render", "review.ts");
    assert.match(reviewSrc, /data-review-summary-thinking-host role="status" aria-busy="true"/);
    assert.match(reviewSrc, /data-ai-coach-thinking-host role="status" aria-busy="true"/);

    // 5. Mobile close buttons keep flex: none and >=44x44 min bounds
    const baseScss = read("src", "ui", "components", "_base.scss");
    assert.match(baseScss, /\.lc-checkin__topbar-close[\s\S]{0,200}flex:\s*none;[\s\S]{0,200}min-width:\s*44px;[\s\S]{0,80}min-height:\s*44px;/);
    assert.match(baseScss, /\.lc-checkin__avatar-close-btn\s*\{\s*flex:\s*none;/);
    const occScss = read("src", "ui", "components", "_occasions.scss");
    assert.match(occScss, /\.lc-checkin__occ-tools-close\s*\{\s*flex:\s*none;[\s\S]{0,120}min-width:\s*44px;[\s\S]{0,80}min-height:\s*44px;/);

    console.log("T-P1-02a checkin toast/portal/close-target checks passed.");
})().catch((err) => {
    console.error(err);
    process.exit(1);
});
