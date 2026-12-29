require("./helpers/shared-lunar-resolver.cjs");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const ts = require("typescript");

console.log("=== 1. model.ts 生产门面与 Domain 唯一核心等价性回归测试 ===");

const root = path.join(__dirname, "..");
const srcDir = path.join(root, "src");
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "siyuan-model-facade-"));
const compilerOptions = {target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS};

function transpileFile(srcRel) {
    const srcPath = path.join(srcDir, srcRel);
    const destPath = path.join(tempDir, srcRel.replace(/\.ts$/, ".js"));
    fs.mkdirSync(path.dirname(destPath), {recursive: true});
    const code = fs.readFileSync(srcPath, "utf8");
    const transpiled = ts.transpileModule(code, {compilerOptions}).outputText;
    fs.writeFileSync(destPath, transpiled);
    return destPath;
}

transpileFile("types.ts");
transpileFile("date-keys.ts");
transpileFile("lunar.ts");
transpileFile("i18n.ts");
transpileFile("record-step.ts");
transpileFile("quota.ts");
transpileFile("rules.ts");
transpileFile("domain/habits/types.ts");
transpileFile("domain/habits/store-index.ts");
transpileFile("domain/habits/streaks.ts");
transpileFile("domain/habits/saturation.ts");
transpileFile("domain/habits/completion.ts");
transpileFile("domain/habits/index.ts");
transpileFile("model.ts");

const model = require(path.join(tempDir, "model.js"));
const streaks = require(path.join(tempDir, "domain/habits/streaks.js"));
const completion = require(path.join(tempDir, "domain/habits/completion.js"));

// 1.1 引用等价性验证（model.ts 必须真实绑定至 domain/ 唯一实现）
assert.equal(model.computeEventStreaks, streaks.computeEventStreaks, "computeEventStreaks 必须为 domain 唯一实现的直接绑定");
assert.equal(model.computeLongestStreaks, streaks.computeLongestStreaks, "computeLongestStreaks 必须为 domain 唯一实现的直接绑定");
assert.equal(model.isDateInFreezePeriods, streaks.isDateInFreezePeriods, "isDateInFreezePeriods 必须为 domain 唯一实现的直接绑定");
assert.equal(model.streakToleranceFor, streaks.streakToleranceFor, "streakToleranceFor 必须为 domain 唯一实现的直接绑定");

assert.equal(model.evaluateDayCompletion, completion.evaluateDayCompletion, "evaluateDayCompletion 必须为 domain 唯一实现的直接绑定");
assert.equal(model.getProgress, completion.getProgress, "getProgress 必须为 domain 唯一实现的直接绑定");
assert.equal(model.isComplete, completion.isComplete, "isComplete 必须为 domain 唯一实现的直接绑定");
assert.equal(model.countCompletedDays, completion.countCompletedDays, "countCompletedDays 必须为 domain 唯一实现的直接绑定");

console.log("✓ model.ts 全部领域导出 100% 绑定至 domain/habits 唯一核心实现，零重复代码副本！");

// 1.2 生产路径数据结构运算等价性核验
const testItem = {
    id: "habit-run",
    name: "晨跑",
    kind: "count",
    target: 5,
    unit: "公里",
    schedule: {type: "daily"},
    createdAt: "2026-10-01T00:00:00.000Z",
    updatedAt: "2026-10-01T00:00:00.000Z",
    createdDate: "2026-10-01",
    revisions: [],
    archivePeriods: [],
    direction: "atLeast",
};

const store = model.createDefaultStore();
store.items = [testItem];
store.events = [
    {id: "e1", itemId: "habit-run", occurredAt: "2026-10-10T08:00:00.000Z", localDate: "2026-10-10", value: 3, unit: "公里", source: "manual"},
    {id: "e2", itemId: "habit-run", occurredAt: "2026-10-10T18:00:00.000Z", localDate: "2026-10-10", value: 2, unit: "公里", source: "manual"},
    {id: "e3", itemId: "habit-run", occurredAt: "2026-10-11T08:00:00.000Z", localDate: "2026-10-11", value: 5, unit: "公里", source: "manual"},
];

const asOf = new Date(2026, 9, 11, 12);

// 通过门面调用与通过领域调用比对
const facadeProgress = model.getProgress(store, testItem, asOf);
const domainProgress = completion.getProgress(store, testItem, asOf);
assert.equal(facadeProgress, 5);
assert.equal(facadeProgress, domainProgress);

const facadeComplete = model.isComplete(store, testItem, asOf);
const domainComplete = completion.isComplete(store, testItem, asOf);
assert.equal(facadeComplete, true);
assert.equal(facadeComplete, domainComplete);

const facadeStreaks = model.computeEventStreaks(store, asOf);
const domainStreaks = streaks.computeEventStreaks(store, asOf);
assert.equal(facadeStreaks.get("habit-run"), 2);
assert.equal(facadeStreaks.get("habit-run"), domainStreaks.get("habit-run"));

console.log("✓ 真实打卡模型数据流通过 model.ts 生产门面与 domain/ 核心运算行为 100% 一致！");

try {
    fs.rmSync(tempDir, {recursive: true, force: true});
} catch { /* ignore */ }

console.log("🎉 model.ts 生产门面委托与 Domain 唯一核心等价性回归测试全部通过！");
