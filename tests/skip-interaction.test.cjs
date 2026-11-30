const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const ts = require("typescript");

const root = path.join(__dirname, "..");
const sourceRoot = path.join(root, "src");
const read = (...parts) => fs.readFileSync(path.join(sourceRoot, ...parts), "utf8");
const bindingsSource = read("render", "today-bindings.ts");
const fragmentsSource = read("render", "fragments.ts");
const indexSource = read("index.ts");

/* 结构守门：菜单项、原因输入、批量按钮与宿主边界齐全。 */
const todayScss = read("ui", "components", "_today.scss");
const workbenchScss = read("ui", "workbench.scss");
assert.doesNotMatch(todayScss, /:has\(/, "_today.scss must stay free of :has(");
assert.doesNotMatch(workbenchScss, /:has\(/, "workbench.scss must stay free of :has(");
assert.match(todayScss, /\.lc-checkin--today\s+\.lc-checkin__item-action\s+\.lc-checkin__skip-action\s*\{[^}]*width:\s*auto;[^}]*min-width:\s*44px;[^}]*padding:\s*0 10px;[^}]*font-size:\s*12px;[^}]*white-space:\s*nowrap;[^}]*flex-shrink:\s*0;/s, "_today.scss must keep skip-action single-line and auto-width");
assert.match(workbenchScss, /\.lc-checkin__item-action\s*>\s*\.lc-checkin__skip-action\s*\{[^}]*width:\s*auto;[^}]*min-width:\s*44px;[^}]*padding:\s*0 10px;[^}]*font-size:\s*12px;[^}]*white-space:\s*nowrap;[^}]*flex-shrink:\s*0;/s, "workbench.scss must keep skip-action single-line and auto-width");
const distCssPath = path.join(root, "dist", "index.css");
if (fs.existsSync(distCssPath)) {
    const distCss = fs.readFileSync(distCssPath, "utf8");
    assert.doesNotMatch(distCss, /:has\(/, "dist/index.css must stay free of :has(");
    assert.match(distCss, /\.lc-checkin__skip-action\{[^}]*white-space:nowrap/, "compiled dist/index.css must preserve white-space:nowrap on skip-action");
}

assert.match(bindingsSource, /data-menu-action="skip"/, "card menu offers skip for scheduled unfinished items");
assert.match(bindingsSource, /data-menu-action="unskip"/, "card menu offers undo skip for skipped items");
assert.match(bindingsSource, /openPromptDialog\([\s\S]*?t\("today\.skipPrompt"\)/, "skip asks for an optional reason via non-blocking dialog");
assert.match(bindingsSource, /if \(action === "skip" && skipReason === null\) return;/, "cancelling the reason prompt aborts without side effects");
assert.match(bindingsSource, /data-action='bulk-skip'/, "bulk toolbar exposes skip");
assert.match(bindingsSource, /host\.skipItems\(ids\)/, "bulk skip goes through the host boundary");
assert.match(fragmentsSource, /data-action="bulk-skip"/, "bulk toolbar renders the skip button");
assert.match(bindingsSource, /scheduledToday && !completeToday/, "skip only applies to scheduled unfinished items");
assert.match(fragmentsSource, /lc-checkin__item-tag is-skip-tag/, "skipped cards render a neutral badge");
assert.match(fragmentsSource, /getSkipDatesForItem\(ctx\.store, item\.id\)/, "card skip state comes from the store index");
assert.match(indexSource, /private async skipItemToday\(/, "index implements single-item skip");
assert.match(indexSource, /private async unskipItemToday\(/, "index implements undo skip");
assert.match(indexSource, /private async skipItems\(/, "index implements batch skip");
assert.match(indexSource, /\{\.\.\.this\.makeEvent\(current, 0, "manual", revision\.unit, note\?\.trim\(\) \|\| undefined, undefined, moment\), kind: "skip"\}/, "skip events carry kind and zero value");
assert.match(indexSource, /removeEvents\(this\.store, skipEvents, moment\.occurredAt\)/, "undo skip tombstones through the shared removal path");

const outputRoot = fs.mkdtempSync(path.join(os.tmpdir(), "siyuan-skip-interaction-"));
for (const filename of ["i18n.ts"]) {
    fs.writeFileSync(path.join(outputRoot, `${filename.replace(/\.ts$/, ".js")}`), ts.transpileModule(read(filename), {
        compilerOptions: {target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS},
    }).outputText);
}
const {t, setPluginLanguage} = require(path.join(outputRoot, "i18n.js"));

/* 键齐全：中英字典都提供跳过交互文案。 */
for (const key of ["today.skipToday", "today.unskipToday", "today.skipBadge", "today.skipPrompt", "today.bulkSkip", "msg.skipDone", "msg.unskipDone", "msg.skipBatchDone"]) {
    const zh = (() => { setPluginLanguage("zh-CN"); return t(key); })();
    const en = (() => { setPluginLanguage("en-US"); return t(key); })();
    setPluginLanguage("zh-CN");
    assert.ok(zh && zh !== key, `zh dictionary covers ${key}`);
    assert.ok(en && en !== key && en !== zh, `en dictionary covers ${key} with a real translation`);
}

console.log("Skip interaction checks passed: menu items, optional reason, batch boundary, card badge and i18n coverage.");
