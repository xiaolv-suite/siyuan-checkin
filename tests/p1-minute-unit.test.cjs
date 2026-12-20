/* CI-B-03 回归：叶归适配器分钟单位统一判定。
   min/minutes/分/MIN/空白大小写等均识别为分钟目标，小时/h/次/空 保持 non-minute-target；
   共享判定函数与番茄钟收件箱保持同一实现。 */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

const sourceRoot = path.join(__dirname, "..", "src");
const compilerOptions = {target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS};
const modules = new Map();
function loadSource(relative) {
    const filename = path.join(sourceRoot, relative);
    if (modules.has(filename)) return modules.get(filename).exports;
    const loaded = {exports: {}};
    modules.set(filename, loaded);
    const compiled = ts.transpileModule(fs.readFileSync(filename, "utf8"), {compilerOptions}).outputText;
    new Function("require", "module", "exports", compiled)(name => name.startsWith(".")
        ? loadSource(path.relative(sourceRoot, path.resolve(path.dirname(filename), `${name}.ts`))) : require(name), loaded, loaded.exports);
    return loaded.exports;
}

const adapter = loadSource("features/yeguif-adapter.ts");
const dateKeys = loadSource("date-keys.ts");
for (const unit of ["分钟", "分", "min", "mins", "minute", "minutes", "MIN", " Minutes "]) {
    assert.equal(dateKeys.isMinuteDurationUnit(unit), true, `date-keys isMinuteDurationUnit must accept「${unit}」`);
}
for (const unit of ["小时", "h", "hour", "次", ""]) {
    assert.equal(dateKeys.isMinuteDurationUnit(unit), false, `date-keys isMinuteDurationUnit must reject「${unit}」`);
}

const reportStub = () => ({
    mode: "preview", outcome: "ok", scanned: 1, matched: 1, unmatched: 0, planned: 1, written: 0,
    duplicate: 0, tombstoned: 0, manualConflict: 0, invalid: 0, blocked: 0, storageRetryable: 0, windowFull: false,
});
const entry = {blockId: "b-ci-b-03", localDate: "2026-09-25", startMinutes: 540, endMinutes: 570, minutes: 30, type: "跑步", text: ""};
for (const unit of ["分钟", "分", "min", "mins", "minute", "minutes", "MIN", " Minutes "]) {
    const auto = adapter.buildYeguifProjectReadReport({
        report: reportStub(), entries: [entry], mappings: [], targets: [{id: "t-run", name: "跑步", unit}],
    });
    assert.equal(auto.totals.byStatus.writable?.records || 0, 1, `unit「${unit}」must be recognized as minute target (auto-match)`);
    const mapped = adapter.buildYeguifProjectReadReport({
        report: reportStub(), entries: [entry], mappings: [{project: "跑步", itemId: "t-run"}], targets: [{id: "t-run", name: "跑步", unit}],
    });
    assert.equal(mapped.totals.byStatus.writable?.records || 0, 1, `unit「${unit}」must be recognized as minute target (explicit mapping)`);
}
for (const unit of ["小时", "h", "hour", "次", ""]) {
    const result = adapter.buildYeguifProjectReadReport({
        report: reportStub(), entries: [entry], mappings: [{project: "跑步", itemId: "t-run"}], targets: [{id: "t-run", name: "跑步", unit}],
    });
    assert.equal(result.totals.byStatus["non-minute-target"]?.records || 0, 1, `unit「${unit}」must stay non-minute-target`);
    assert.equal(result.totals.byStatus.writable, undefined, `unit「${unit}」must not become writable`);
}

/* siplayer/sireader/health 适配器核对：均无「分钟」字面量单位判断（改用共享判定后 yeguif 亦无）。 */
for (const file of ["features/yeguif-adapter.ts", "features/siplayer-adapter.ts", "features/sireader-adapter.ts", "features/health-inbox.ts", "features/health-candidates.ts"]) {
    const source = fs.readFileSync(path.join(sourceRoot, file), "utf8");
    assert.doesNotMatch(source, /(?:unit\s*[!=]==?\s*["']分钟["'])|(?:["']分钟["']\s*[!=]==?\s*[^;]*\.unit)/,
        `${file} must not compare unit to the literal "分钟"`);
}
console.log("p1 minute unit regression passed: min/minutes/分 recognized, non-minute targets preserved, shared helper used without literal unit comparisons.");
