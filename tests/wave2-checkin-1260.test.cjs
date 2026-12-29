"use strict";
// Wave 2 T-W2-09 / T-W2-15 residual 回归：i18n 运行时不入主包、3 个一键示例习惯、uninstall 对称调用 onunload。
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const ts = require("typescript");

const root = path.resolve(__dirname, "..");
const read = (rel) => fs.readFileSync(path.join(root, rel), "utf8");

test("T-W2-09: i18n.ts 为轻量运行时加载器，完整双语词库位于 i18n/*.json", () => {
    const loader = read("src/i18n.ts");
    assert.ok(Buffer.byteLength(loader) < 16 * 1024, "src/i18n.ts 必须保持轻量加载器（不得再内联 450KB 词库）");
    assert.equal(/const\s+zhCN\s*:\s*Dict\s*=\s*\{/.test(loader), false, "词典对象字面量不得留在主包源码");
    const zh = JSON.parse(read("i18n/zh_CN.json"));
    const en = JSON.parse(read("i18n/en_US.json"));
    assert.ok(Object.keys(zh).length > 3300, "zh_CN.json 必须包含完整运行词库");
    assert.equal(Object.keys(zh).length, Object.keys(en).length);
    for (const key of ["dock.title", "entry.topBar", "openCheckin", "openCheckinTab", "blockPresetSummary", "blockPresetMonth", "blockPresetHeatmap", "blockPresetGroups"]) {
        assert.ok(key in zh && key in en, `宿主清单键必须保留：${key}`);
    }
    assert.match(loader, /fetch\(url/, "浏览器端按语种运行时 fetch JSON 词库");
    assert.match(loader, /__LV_CHECKIN_I18N__/, "支持测试预载词库注入");
    assert.match(loader, /resolveLocaleAssetUrl/, "提供浏览器按语种词库资源地址解析");
});

test("T-W2-09: 运行时加载器在 Node/transpile 测试环境保持同步 t() 语义（中英双语）", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "siyuan-checkin-i18n-loader-"));
    const source = read("src/i18n.ts");
    fs.writeFileSync(path.join(dir, "i18n.js"), ts.transpileModule(source, {compilerOptions: {target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS}}).outputText, "utf8");
    const mod = require(path.join(dir, "i18n.js"));
    mod.setPluginLanguage("zh-CN");
    assert.match(mod.t("today.sampleHabitsTitle"), /一键示例习惯/);
    assert.equal(mod.resolveLocaleAssetUrl("en-US"), "./i18n/en_US.json");
    mod.setPluginLanguage("en-US");
    assert.match(mod.t("today.sampleHabitsTitle"), /One-click sample habits/);
    assert.equal(mod.translateInLanguage("msg.recordedToast", "zh-CN", {name: "阅读", value: "1", unit: "次"}), "已记录 阅读 +1 次");
    mod.registerPluginDictionary("en-US", {"custom.key": "Injected"});
    assert.equal(mod.translateInLanguage("custom.key", "en-US"), "Injected");
    fs.rmSync(dir, {recursive: true, force: true});
});

test("T-W2-09: 空页提供 3 个一键示例习惯（现有模板目录可解析、双语齐备）", () => {
    const sampleCode = ts.transpileModule(read("src/features/sample-habits.ts"), {compilerOptions: {target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS}}).outputText;
    const sampleModule = {exports: {}};
    new Function("exports", "module", sampleCode)(sampleModule.exports, sampleModule);
    const sample = sampleModule.exports;
    assert.equal(sample.SAMPLE_HABITS.length, 3, "必须提供 3 个一键示例习惯");
    assert.deepEqual(sample.SAMPLE_HABITS.map((h) => h.name), ["喝水", "阅读", "拉伸"]);
    assert.ok(sample.SAMPLE_HABIT_HISTORY_OFFSETS.length >= 8, "示例记录应覆盖近两周用于热力图体验");
    const fragments = read("src/render/fragments.ts");
    assert.match(fragments, /data-action="sample-habit"/);
    assert.match(fragments, /SAMPLE_HABITS\.map/);
    const bindToday = read("src/render/bind-today.ts");
    assert.match(bindToday, /\[data-action='sample-habit'\]/);
    assert.match(bindToday, /applySampleHabit!\(name\)/);
    const index = read("src/index.ts");
    assert.match(index, /async applySampleHabit\(name: string\): Promise<number>/);
    assert.match(index, /appendEvents\(\{\.\.\.this\.store, items: \[\.\.\.this\.store\.items, item\]\}, events\)/);
    const zh = JSON.parse(read("i18n/zh_CN.json"));
    const en = JSON.parse(read("i18n/en_US.json"));
    for (const key of ["today.sampleHabitsTitle", "today.sampleHabitRecordNote", "msg.sampleHabitAdded", "msg.sampleHabitExists"]) {
        assert.ok(zh[key] && en[key], `示例习惯双语文案缺失：${key}`);
        assert.equal((zh[key].match(/\{\w+\}/g) || []).length, (en[key].match(/\{\w+\}/g) || []).length, `占位符不一致：${key}`);
    }
});

test("T-W2-15 residual: uninstall() 必须对称调用 onunload()，保留用户数据", () => {
    const index = read("src/index.ts");
    const start = index.indexOf("async uninstall()");
    const end = index.indexOf("async onunload()", start);
    assert.ok(start > 0 && end > start);
    const body = index.slice(start, end);
    assert.match(body, /await this\.onunload\(\);/, "uninstall 必须调用 onunload 释放监听/定时器");
    assert.equal(/removeData\s*\(/.test(body), false, "uninstall 不得删除 config/state 侧车");
});

test("T-W2-09: release.yml 保持 Playwright 浏览器模式与 CJK 字体安装", () => {
    const release = read(".github/workflows/release.yml");
    assert.match(release, /browser-mode:\s*playwright/);
    assert.match(release, /install-cjk-fonts:\s*true/);
});

test("T-W2-09: plugin.json 简介与中英关键词扩展已补齐", () => {
    const plugin = JSON.parse(read("plugin.json"));
    assert.ok(plugin.description.zh_CN.length > 24, "中文简介应扩充");
    assert.ok(plugin.keywords.length >= 16, "关键词应扩充");
    for (const kw of ["habit tracker", "heatmap", "streak", "习惯养成", "热力图"]) {
        assert.ok(plugin.keywords.includes(kw), `缺少关键词：${kw}`);
    }
});
