require("./helpers/shared-lunar-resolver.cjs");
/* 宿主只读（isHostReadOnly）写入守门回归：
   1. 统一判定覆盖顶层 / siyuan / config 多种只读信号；
   2. 写入入口（insertCheckinBlockPreset / writeJournalEntry / createDocWithMd 文档创建）
      在只读宿主下不发出内核写请求并给出可见反馈；
   3. 结构化源守门锁死 bind-editor / settings-bind 的 guard 顺序，避免后续重构绕过。 */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");
const {isHostReadOnly} = require("../src/render/core/lv-host-readonly.ts");

const root = path.join(__dirname, "..");
const readSrc = (rel) => fs.readFileSync(path.join(root, "src", rel), "utf8");

/* —— 1. isHostReadOnly 统一信号矩阵 —— */
for (const [label, source] of [
    ["top-level isReadOnly", {isReadOnly: true}],
    ["siyuan.isReadOnly", {siyuan: {isReadOnly: true}}],
    ["siyuan.isPublish", {siyuan: {isPublish: true}}],
    ["siyuan.isAdmin=false", {siyuan: {isAdmin: false}}],
    ["top-level isAdmin=false", {isAdmin: false}],
    ["siyuan.config.readonly", {siyuan: {config: {readonly: true}}}],
    ["siyuan.config.readOnly", {siyuan: {config: {readOnly: true}}}],
    ["siyuan.config.isReadOnly", {siyuan: {config: {isReadOnly: true}}}],
    ["siyuan.config.isAdmin=false", {siyuan: {config: {isAdmin: false}}}],
]) {
    assert.equal(isHostReadOnly(source), true, `${label} must be detected as read-only`);
}
assert.equal(isHostReadOnly({}), false, "ordinary window is writable");
assert.equal(isHostReadOnly({siyuan: {isAdmin: true, config: {isAdmin: true}}}), false, "explicit admin is writable");
assert.equal(isHostReadOnly({isAdmin: false}), true, "suite instance-level admin=false must be read-only");

/* —— 2. 源码提取工具 —— */
const indexSource = readSrc("index.ts");
const indexFile = ts.createSourceFile("index.ts", indexSource, ts.ScriptTarget.ES2022, true);
const pluginClass = indexFile.statements.find((node) => ts.isClassDeclaration(node));
assert.ok(pluginClass, "index.ts must declare the plugin class");
function extractMethod(name) {
    const member = pluginClass.members.find((node) => node.name?.getText(indexFile) === name);
    assert.ok(member, `method ${name} must exist`);
    return member.getText(indexFile);
}
const compilerOptions = {target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS};

(async () => {
/* —— 3. insertCheckinBlockPreset：只读时 0 插入 + 提示；正常时走 insertBlock —— */
{
    const compiled = ts.transpileModule(`class PresetHost { ${extractMethod("insertCheckinBlockPreset")} }`, {compilerOptions}).outputText;
    const makeHost = (readOnly) => {
        const inserts = [];
        const messages = [];
        const Host = new Function(
            "getBlockPreset",
            "blockPresetMarkdown",
            "insertBlock",
            "t",
            "showMessage",
            "isHostReadOnly",
            "CHECKIN_ENCRYPTED_ACTION",
            `${compiled}\nreturn PresetHost;`,
        )(
            (id) => id === "summary" ? {id} : undefined,
            () => "```checkin\n{\"view\":\"summary\"}\n```",
            async (payload) => { inserts.push(payload); return {code: 0}; },
            (key) => key,
            (message) => messages.push(message),
            () => readOnly,
            "encrypted-write",
        );
        const host = new Host();
        host.app = {getCurrentEditor: () => ({editor: {protyle: {block: {rootID: "root-doc-1"}}}})};
        host.encryptedNotebookGuard = null;
        return {host, inserts, messages};
    };

    const readOnly = makeHost(true);
    await readOnly.host.insertCheckinBlockPreset("summary");
    assert.equal(readOnly.inserts.length, 0, "read-only host must never call insertBlock");
    assert.deepEqual(readOnly.messages, ["hostReadOnlyBlocked"], "read-only insert must surface the i18n notice");

    const writable = makeHost(false);
    await writable.host.insertCheckinBlockPreset("summary");
    assert.equal(writable.inserts.length, 1, "writable host keeps the existing insertBlock flow");
    assert.equal(writable.inserts[0].parentID, "root-doc-1");
    assert.equal(writable.inserts[0].dataType, "markdown");
}

/* —— 4. writeJournalEntry：只读时在解析目标前短路，不发起任何写请求 —— */
{
    const compiled = ts.transpileModule(`class JournalHost { ${extractMethod("writeJournalEntry")} }`, {compilerOptions}).outputText;
    const messages = [];
    let resolved = 0;
    const Host = new Function(
        "isHostReadOnly",
        "t",
        "showMessage",
        `${compiled}\nreturn JournalHost;`,
    )(
        () => true,
        (key) => key,
        (message) => messages.push(message),
    );
    const host = new Host();
    host.journalIntegrationPref = {mode: "daily", notebookId: "nb-1", docId: ""};
    host.resolveJournalTarget = async () => { resolved += 1; return {docId: "doc-1", docName: "日记"}; };
    const result = await host.writeJournalEntry({id: "tpl-1", name: "模板"}, "2026-12-01", "- 内容");
    assert.equal(result.ok, false, "read-only journal write must fail");
    assert.equal(result.reason, "host-readonly");
    assert.equal(resolved, 0, "read-only guard must short-circuit before resolving/writing target");
    assert.deepEqual(messages, ["hostReadOnlyBlocked"]);
}

/* —— 5. createDocWithMd 入口（锚点文档 & 设置页新建日记）guard 必须在写入之前 —— */
{
    const bindEditor = readSrc("render/bind-editor.ts");
    const guardAt = bindEditor.indexOf('if (isHostReadOnly()) { showMessage(t("hostReadOnlyBlocked")); return; }');
    const createAt = bindEditor.indexOf("createDocWithMd({notebook, path");
    assert.ok(guardAt > 0, "bind-editor anchor creation must check isHostReadOnly");
    assert.ok(createAt > guardAt, "bind-editor read-only guard must precede createDocWithMd");

    const settingsBind = readSrc("render/settings-bind.ts");
    const handlerStart = settingsBind.indexOf('data-action=\'create-diary-doc\'');
    assert.ok(handlerStart > 0, "settings bind must register create-diary-doc");
    const settingsGuard = settingsBind.indexOf("if (isHostReadOnly())", handlerStart);
    const settingsCreate = settingsBind.indexOf("createDocWithMd({notebook, path: targetPath", handlerStart);
    assert.ok(settingsGuard > handlerStart, "settings diary creation must check isHostReadOnly");
    assert.ok(settingsCreate > settingsGuard, "settings read-only guard must precede createDocWithMd");
}

/* —— 6. i18n 双语键齐备（中英文都提供只读提示） —— */
for (const lang of ["zh_CN", "en_US"]) {
    const dict = JSON.parse(fs.readFileSync(path.join(root, "i18n", `${lang}.json`), "utf8"));
    assert.equal(typeof dict.hostReadOnlyBlocked, "string");
    assert.ok(dict.hostReadOnlyBlocked.length > 0, `${lang} must translate hostReadOnlyBlocked`);
}

console.log("host-readonly write guards passed: shared detector, preset/journal/editor/settings guards and i18n keys.");

})().catch((error) => {
    console.error(error);
    process.exit(1);
});
