require("./helpers/shared-lunar-resolver.cjs");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const ts = require("typescript");

const root = path.join(__dirname, "..");
const srcDir = path.join(root, "src");
const domainDir = path.join(srcDir, "domain");

console.log("=== 1. 领域模型纯净性与依赖守卫测试 (S1 Domain Purity) ===");

function collectTsFiles(dir) {
    const results = [];
    if (!fs.existsSync(dir)) return results;
    const entries = fs.readdirSync(dir, {withFileTypes: true});
    for (const entry of entries) {
        const fullPath = path.join(dir, entry.name);
        if (entry.isDirectory()) {
            results.push(...collectTsFiles(fullPath));
        } else if (entry.isFile() && entry.name.endsWith(".ts")) {
            results.push(fullPath);
        }
    }
    return results;
}

const domainFiles = collectTsFiles(domainDir);
assert.ok(domainFiles.length >= 6, `Domain must contain at least 6 TS modules, found: ${domainFiles.length}`);

const FORBIDDEN_IMPORT_PATTERNS = [
    {regex: /from\s+["']siyuan["']/, desc: "严禁导入 siyuan 宿主包"},
    {regex: /from\s+["'].*render.*["']/, desc: "严禁导入 render/ 渲染层"},
    {regex: /from\s+["'](?:\.\.\/)+(?:src\/)?index(?:["']|\.ts)/, desc: "严禁反向导入 index.ts 巨石插件类"},
    {regex: /\bwindow\b/, desc: "严禁直接访问 window DOM 全局对象"},
    {regex: /\bdocument\b/, desc: "严禁直接访问 document DOM 全局对象"},
    {regex: /\bHTMLElement\b/, desc: "严禁引用 HTMLElement 宿主 DOM 类型"},
];

for (const file of domainFiles) {
    const relative = path.relative(srcDir, file).replace(/\\/g, "/");
    const content = fs.readFileSync(file, "utf8");
    for (const rule of FORBIDDEN_IMPORT_PATTERNS) {
        assert.doesNotMatch(
            content,
            rule.regex,
            `[Domain Purity Violation] ${relative} 违反纯净规范: ${rule.desc}`
        );
    }
}
console.log(`✓ 领域模块纯净度校验通过：${domainFiles.length} 个领域文件 0 违规导入 (零 siyuan / 零 render / 零 index)`);

console.log("=== 2. 领域习惯算法纯函数数学与行为断言 ===");

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "siyuan-domain-purity-"));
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

// Transpile dependencies
transpileFile("types.ts");
transpileFile("lunar.ts");
transpileFile("i18n.ts");
transpileFile("date-keys.ts");
transpileFile("rules.ts");
transpileFile("domain/habits/types.ts");
transpileFile("domain/habits/store-index.ts");
transpileFile("domain/habits/saturation.ts");
transpileFile("domain/habits/streaks.ts");
transpileFile("domain/habits/completion.ts");
transpileFile("domain/habits/index.ts");
transpileFile("domain/occasions/types.ts");
transpileFile("domain/occasions/rules.ts");
transpileFile("domain/occasions/store.ts");
transpileFile("domain/occasions/index.ts");

const saturation = require(path.join(tempDir, "domain/habits/saturation.js"));
const streaks = require(path.join(tempDir, "domain/habits/streaks.js"));
const completion = require(path.join(tempDir, "domain/habits/completion.js"));
const occasionRules = require(path.join(tempDir, "domain/occasions/rules.js"));
const occasionStore = require(path.join(tempDir, "domain/occasions/store.js"));

// 2.1 饱和度曲线
const zeroSat = saturation.computeHabitSaturation(0, 66);
assert.equal(zeroSat.saturationScore, 0, "0天得分必须为0");
assert.equal(zeroSat.stage, "seed", "0天阶段必须为seed");

const halfSat = saturation.computeHabitSaturation(33, 66);
assert.ok(halfSat.saturationScore >= 48 && halfSat.saturationScore <= 52, `33天得分必须在拐点 50 左右 (实测: ${halfSat.saturationScore})`);
assert.equal(halfSat.stage, "climb", "33天阶段必须为climb");

const fullSat = saturation.computeHabitSaturation(66, 66);
assert.equal(fullSat.saturationScore, 100, "66天饱和得分必须为100");
assert.equal(fullSat.stage, "root", "66天阶段必须为root");

// 2.2 频率与半衰期
const freqDaily = saturation.scheduleFrequency({type: "daily"});
assert.equal(freqDaily.numerator, 1);
assert.equal(freqDaily.denominator, 1);
const multDaily = saturation.scoreMultiplier(freqDaily);
assert.ok(Math.abs(multDaily - Math.pow(0.5, 1 / 13)) < 1e-12, "每日半衰期乘数对齐 0.5^(1/13)");

// 2.3 完成判定唯一公式
assert.equal(completion.evaluateDayCompletion({kind: "binary", progress: 1, target: 1, skipped: false}), true);
assert.equal(completion.evaluateDayCompletion({kind: "binary", progress: 0, target: 1, skipped: false}), false);
assert.equal(completion.evaluateDayCompletion({direction: "atMost", kind: "binary", progress: 0, target: 1, skipped: false}), true);
assert.equal(completion.evaluateDayCompletion({direction: "atMost", kind: "binary", progress: 1, target: 1, skipped: false}), false);
assert.equal(completion.evaluateDayCompletion({direction: "atMost", kind: "binary", progress: 0, target: 1, skipped: true}), false);

console.log("✓ 领域算法数学断言与阶段判定 100% 通过");

console.log("=== 3. 事项领域规则与存储模型断言 ===");

const defaultStore = occasionStore.createDefaultOccasionStore();
assert.equal(defaultStore.version, 1);
assert.deepEqual(defaultStore.occasions, []);

const mockOccasion = {
    id: "occ_test_1",
    name: "测试纪念日",
    kind: "anniversary",
    date: "2024-05-20",
    recurrence: "annual",
    calendar: "solar",
    remindBeforeDays: 7,
    note: "重要日子",
    enabled: true,
    completedDates: [],
    createdAt: "2024-05-20T00:00:00.000Z",
    updatedAt: "2024-05-20T00:00:00.000Z",
};

const updatedStore = occasionStore.upsertOccasion(defaultStore, mockOccasion);
assert.equal(updatedStore.occasions.length, 1);

const occDate = occasionRules.getOccurrenceDate(mockOccasion, "2026-05-01");
assert.equal(occDate, "2026-05-20", "2026年年度公历纪念日计算准确");

const milestones = occasionRules.nextOccasionMilestones(mockOccasion, "2026-05-01", 3);
assert.ok(milestones.length > 0, "里程碑列表应正确派生");
assert.ok(milestones[0].daysUntil >= 0, "里程碑天数必须非负");

const completedStore = occasionStore.markOccasionCompleted(updatedStore, "occ_test_1", "2026-05-20", true);
assert.ok(completedStore.occasions[0].completedDates.includes("2026-05-20"), "完成记录必须准确登记");

console.log("✓ 事项领域模型与规则演算断言 100% 通过");

console.log("=== 4. src/model.ts 100% 兼容导出守门 ===");

const modelSource = fs.readFileSync(path.join(srcDir, "model.ts"), "utf8");
const REQUIRED_MODEL_EXPORTS = [
    "computeEventStreaks",
    "computeLongestStreaks",
    "isDateInFreezePeriods",
    "evaluateDayCompletion",
    "isComplete",
    "getProgress",
    "countCompletedDays",
    "StreakFreezePeriod",
    "DayCompletionInput",
];

for (const exp of REQUIRED_MODEL_EXPORTS) {
    assert.match(
        modelSource,
        new RegExp(`\\bexport\\s+(?:(?:type|interface|const|function)\\s+)?${exp}\\b`),
        `src/model.ts 必须保留 100% 兼容导出: ${exp}`
    );
}

console.log("✓ src/model.ts 100% 兼容导出验证全部通过！");

// Cleanup temp directory
try {
    fs.rmSync(tempDir, {recursive: true, force: true});
} catch { /* ignore */ }

console.log("🎉 S1 领域模型纯净下沉与架构守卫测试 100% 全绿！");
