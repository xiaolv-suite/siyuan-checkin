/* CI-B-02 回归：features 层用户可见文案改返回 i18n 键，由 render 层 t() 解析。
   覆盖：成就 24 条名称/描述、韧性 5 级标签/指导语、错误摘要标题/默认错误、渲染块缺项与阶梯徽标；
   补齐中英 keys 且英文无 CJK，render 接线断言。 */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

const root = path.resolve(__dirname, "..");
const srcRoot = path.join(root, "src");
const read = (relative) => fs.readFileSync(path.join(srcRoot, relative), "utf8");
const stripComments = (source) => source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/[^\n]*/g, "");
const CJK = /[\u4e00-\u9fff]/;

const i18nSource = read("i18n.ts");
const i18nCode = ts.transpileModule(i18nSource, {
    compilerOptions: {target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS},
}).outputText;
const i18nModule = {exports: {}};
new Function("require", "module", "exports", i18nCode)(() => ({}), i18nModule, i18nModule.exports);
const {translateInLanguage} = i18nModule.exports;

const achievements = read("features/achievements.ts");
const achievementKeys = [...achievements.matchAll(/(?:nameKey|descriptionKey):\s*"([^"]+)"/g)].map((match) => match[1]);
assert.equal(achievementKeys.length, 48, "24 achievements must each expose nameKey + descriptionKey");
for (const key of achievementKeys) {
    const zh = translateInLanguage(key, "zh-CN");
    const en = translateInLanguage(key, "en-US");
    assert.notEqual(zh, key, `zh-CN missing achievement key: ${key}`);
    assert.notEqual(en, key, `en-US missing achievement key: ${key}`);
    assert.equal(CJK.test(en), false, `en-US achievement copy must not contain CJK: ${key}`);
}
assert.doesNotMatch(stripComments(achievements), CJK, "achievements feature must not hardcode Chinese");

const resilience = read("features/habit-resilience.ts");
const resilienceKeys = [...resilience.matchAll(/(?:labelKey|hintKey):\s*"([^"]+)"/g)].map((match) => match[1]);
for (const grade of ["S", "A", "B", "C", "D"]) {
    for (const suffix of ["label", "hint"]) {
        const key = `resilience.${grade}.${suffix}`;
        assert.ok(resilienceKeys.includes(key), `habit-resilience must return key ${key}`);
        const zh = translateInLanguage(key, "zh-CN");
        const en = translateInLanguage(key, "en-US");
        assert.notEqual(zh, key);
        assert.notEqual(en, key);
        assert.equal(CJK.test(en), false, `en-US resilience copy must not contain CJK: ${key}`);
    }
}
assert.doesNotMatch(stripComments(resilience), /(?:label|hint)\s*:\s*["'][^"']*[\u4e00-\u9fff]/, "resilience labels/hints must not hardcode Chinese");

const a11y = read("features/a11y-focus-announcer.ts");
assert.doesNotMatch(stripComments(a11y), CJK, "a11y-focus-announcer must not hardcode Chinese defaults");
for (const key of ["editor.errorSummaryTitle", "block.missingNames", "block.listSeparator", "block.tieredHeroic", "block.tieredTarget", "block.tieredBase"]) {
    const zh = translateInLanguage(key, "zh-CN");
    const en = translateInLanguage(key, "en-US");
    assert.notEqual(zh, key, `missing zh key ${key}`);
    assert.notEqual(en, key, `missing en key ${key}`);
    assert.equal(CJK.test(en), false, `en copy must not contain CJK: ${key}`);
}
const blockSource = read("features/checkin-block.ts");
assert.doesNotMatch(stripComments(blockSource), CJK, "checkin-block must not hardcode Chinese");
assert.match(blockSource, /t\("block\.missingNames",\s*\{names:\s*cell\.incompleteNames\.join\(t\("block\.listSeparator"\)\)\}\)/);
assert.match(blockSource, /t\("block\.tieredHeroic"\)/);
assert.match(blockSource, /t\("block\.tieredTarget"\)/);
assert.match(blockSource, /t\("block\.tieredBase"\)/);

assert.match(read("render/review.ts"), /t\(entry\.descriptionKey\)[\s\S]*?t\(entry\.nameKey\)/, "review must translate achievement keys");
assert.match(read("render/fragments.ts"), /t\(resilience\.labelKey\)[\s\S]*?t\(resilience\.hintKey\)/, "today badge must translate resilience keys");
assert.match(read("render/micro-reflection-dialog.ts"), /t\(deps\.resilience\.hintKey\)[\s\S]*?t\(deps\.resilience\.labelKey\)/, "micro reflection must translate resilience keys");
assert.match(read("render/bind-editor.ts"), /applyEditorValidationFeedback\(form, validation\.errors, false, undefined, \{title: t\("editor\.errorSummaryTitle"\)\}\)/);
assert.match(read("render/bind-editor.ts"), /applyEditorValidationFeedback\(form, validation\.errors, anchorInvalid, t\("editor\.anchorInvalid"\), \{title: t\("editor\.errorSummaryTitle"\)\}\)/);
assert.match(read("render/save-form.ts"), /applyEditorValidationFeedback\(form, validation\.errors, false, undefined, \{title: t\("editor\.errorSummaryTitle"\)\}\)/);
assert.match(read("render/bind-occasions.ts"), /applyOccasionValidationFeedback\(form, \{[^}]*\}, \{title: t\("editor\.errorSummaryTitle"\)\}\)/);

console.log("ci-b-02 features i18n regression passed: achievement/resilience/error-summary/checkin-block keys localized in zh/en and wired in render.");
