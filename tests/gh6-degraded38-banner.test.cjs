/* GH6：3.8 宿主降级提示守门。
   覆盖：
   1. 3.8.x → 写入横幅显示 `degraded_3_8`，文案走调用方 i18n（不在适配层写死中文）；
   2. 3.9.0 → 横幅不显示，行为与旧版本一致（无加密本时不产生任何提示）；
   3. 非 3.8 的相邻版本（3.80 / 4.0）不误命中。 */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const ts = require("typescript");

const root = path.join(__dirname, "..");
const sourceRoot = path.join(root, "src");
const outputRoot = fs.mkdtempSync(path.join(os.tmpdir(), "siyuan-gh6-degraded38-"));

function transpileTo(relative, destinationRelative) {
    const source = fs.readFileSync(path.join(sourceRoot, relative), "utf8");
    const output = ts.transpileModule(source, {
        compilerOptions: {target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS},
    }).outputText;
    const destination = path.join(outputRoot, destinationRelative);
    fs.mkdirSync(path.dirname(destination), {recursive: true});
    fs.writeFileSync(destination, output, "utf8");
}

transpileTo("render/lv-encrypted-notebook.ts", "render/lv-encrypted-notebook.js");
transpileTo("render/lv-en-wire.ts", "render/lv-en-wire.js");
transpileTo("render/core/lv-doctor.ts", "render/core/lv-doctor.js");
transpileTo("render/core/lv-shared-slots.ts", "render/core/lv-shared-slots.js");
transpileTo("render/core/lv-runtime-v2.ts", "render/core/lv-runtime-v2.js");
transpileTo("render/core/lv-migration-dr.ts", "render/core/lv-migration-dr.js");
transpileTo("features/encrypted-notebook.ts", "features/encrypted-notebook.js");
const adapter = require(path.join(outputRoot, "features", "encrypted-notebook.js"));

const LOCALIZED = "本仓 i18n 的 3.8 提示文案";

function stubKernel(version) {
    globalThis.siyuan = {config: {system: {kernelVersion: version}}};
}

try {
    /* —— 1. 3.8 宿主：显示限制提示，文案由调用方注入 —— */
    stubKernel("3.8.5");
    assert.equal(adapter.isKernel38Host(), true, "3.8.5 必须判定为 3.8 宿主");
    const shown = adapter.kernel38WriteBanner({action: "日记写入"}, LOCALIZED);
    assert.equal(shown.show, true, "3.8 宿主必须显示写入横幅");
    assert.deepEqual(shown.reasons, ["degraded_3_8"], "3.8 宿主横幅原因必须是 degraded_3_8");
    assert.equal(shown.text, LOCALIZED, "3.8 提示文案必须取调用方传入的 i18n 文案");

    /* —— 2. 3.9 宿主：不显示，行为不变 —— */
    stubKernel("3.9.0");
    assert.equal(adapter.isKernel38Host(), false, "3.9.0 不得判定为 3.8 宿主");
    const hidden = adapter.kernel38WriteBanner({action: "日记写入"}, LOCALIZED);
    assert.equal(hidden.show, false, "3.9 宿主不得显示 3.8 降级横幅");
    assert.equal(hidden.text, "", "3.9 宿主横幅文案必须保持空串");
    assert.deepEqual(hidden.reasons, [], "3.9 宿主横幅不得带任何原因");

    /* —— 3. 相邻版本不误命中 —— */
    stubKernel("3.80.1");
    assert.equal(adapter.isKernel38Host(), false, "3.80.x 不是 3.8 宿主");
    stubKernel("4.0.0");
    assert.equal(adapter.isKernel38Host(), false, "4.0.0 不是 3.8 宿主");
    stubKernel("");
    assert.equal(adapter.isKernel38Host(), false, "空版本号按非 3.8 处理");
} finally {
    delete globalThis.siyuan;
    fs.rmSync(outputRoot, {recursive: true, force: true});
}

console.log("gh6 degraded38 banner: 3.8 显示 / 3.9 不显示 均通过");
