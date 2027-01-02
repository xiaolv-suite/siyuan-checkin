require("./helpers/shared-lunar-resolver.cjs");
/* 总纲 v4 唯一 EMA 口径与跨模块一致性回归测试：
   1. analytics.calculateHabitStrength、habit-resilience.calculateHabitStrength、
      habit-score.buildHabitScoreSeries、domain/habits/saturation.buildHabitScoreSeries
      四处 100% 遵循唯一公式：m = 0.5^(sqrt(freq)/13)，S_t = clamp(0, 100, S_{t-1}*m + done_eff*(1-m)*100)
   2. 非计划日、atLeast 跳过日、冻结期 (freezePeriods) 严格保持 S_t = S_{t-1}
   3. D-1 救赎补卡 done_eff = min(1, progress/target) * 0.8
   4. computeHabitResilience 与 buildHabitScoreSeries 口径完全一致
   5. 66 天三阶 seed -> climb -> root 饱和曲线验证 */

const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const ts = require("typescript");

const sourceRoot = path.join(__dirname, "..", "src");
const outputRoot = fs.mkdtempSync(path.join(os.tmpdir(), "siyuan-ema-v4-"));

const files = [
    "types.ts",
    "i18n.ts",
    "ui/labels.ts",
    "shared.ts",
    "lunar.ts",
    "record-step.ts",
    "quota.ts",
    "rules.ts",
    "date-keys.ts",
    "domain/habits/types.ts",
    "domain/habits/saturation.ts",
    "model.ts",
    "analytics.ts",
    "features/habit-score.ts",
    "features/habit-resilience.ts",
    "features/insights.ts",
];

for (const rel of files) {
    const outPath = path.join(outputRoot, rel.replace(/\.ts$/, ".js"));
    fs.mkdirSync(path.dirname(outPath), {recursive: true});
    const srcText = fs.readFileSync(path.join(sourceRoot, rel), "utf8");
    fs.writeFileSync(
        outPath,
        ts.transpileModule(srcText, {
            compilerOptions: {target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS},
        }).outputText,
    );
}

const analytics = require(path.join(outputRoot, "analytics.js"));
const domainSat = require(path.join(outputRoot, "domain", "habits", "saturation.js"));
const habitScore = require(path.join(outputRoot, "features", "habit-score.js"));
const habitResilience = require(path.join(outputRoot, "features", "habit-resilience.js"));
const insights = require(path.join(outputRoot, "features", "insights.js"));

// 1. 静态守卫：绝无残留的 0.5^(1/halfLifeDays) 冲突公式
const resilienceSrc = fs.readFileSync(path.join(sourceRoot, "features", "habit-resilience.ts"), "utf8");
assert.doesNotMatch(resilienceSrc, /Math\.pow\(\s*0\.5\s*,\s*1\s*\//, "habit-resilience.ts 不得再保留冲突的 0.5^(1/halfLife) EMA 公式");

// 2. 四处核心计算函数数值 100% 一致
const sampleFreq = {numerator: 5, denominator: 7};
const sampleDays = [
    {date: "2026-11-01", scheduled: true, skipped: false, completion: 1},
    {date: "2026-11-02", scheduled: true, skipped: false, completion: 0.5},
    {date: "2026-11-03", scheduled: true, skipped: true, completion: 0},
    {date: "2026-11-04", scheduled: false, skipped: false, completion: 0},
    {date: "2026-11-05", scheduled: true, skipped: false, frozen: true, completion: 0},
    {date: "2026-11-06", scheduled: true, skipped: false, repair: true, completion: 1},
    {date: "2026-11-07", scheduled: true, skipped: false, completion: 0},
];

const domainSeries = domainSat.buildHabitScoreSeries(sampleDays, sampleFreq);
const scoreSeries = habitScore.buildHabitScoreSeries(sampleDays, sampleFreq);
assert.deepEqual(domainSeries, scoreSeries, "domain/habits/saturation 与 features/habit-score 序列必须完全一致");

// 验证跳过日、非计划日、冻结日严格保持 S_t = S_{t-1}
assert.equal(scoreSeries[2].score, scoreSeries[1].score, "跳过日必须冻结 S_t = S_{t-1}");
assert.equal(scoreSeries[3].score, scoreSeries[2].score, "非计划日必须冻结 S_t = S_{t-1}");
assert.equal(scoreSeries[4].score, scoreSeries[3].score, "冻结期必须冻结 S_t = S_{t-1}");

// 验证救赎日 (0.8) 低于满分 1.0 增益
const fullDay06 = habitScore.buildHabitScoreSeries(
    sampleDays.map((d, i) => (i === 5 ? {...d, repair: false} : d)),
    sampleFreq,
);
assert.ok(scoreSeries[5].score < fullDay06[5].score, "D-1 救赎补卡按 0.8 折算应严格小于正常完成");

// 与 analytics.calculateHabitStrength 对齐（对已排期历史序列）
const analyticsRes = analytics.calculateHabitStrength(
    sampleDays.map((d) => (!d.scheduled ? {skipped: true} : {completion: d.completion, skipped: d.skipped, frozen: d.frozen, repair: d.repair})),
    sampleFreq,
);
assert.equal(analyticsRes.strength, scoreSeries[scoreSeries.length - 1].score, "analytics.calculateHabitStrength 与 buildHabitScoreSeries 终值必须完全一致");

const resilienceVal = habitResilience.calculateHabitStrength(
    sampleDays.map((d) => (!d.scheduled ? {skipped: true} : {completion: d.completion, skipped: d.skipped, frozen: d.frozen, repair: d.repair})),
    sampleFreq,
);
assert.equal(resilienceVal, Math.round(scoreSeries[scoreSeries.length - 1].score), "habit-resilience.calculateHabitStrength 与唯一 EMA 公式四舍五入一致");

// 3. computeHabitResilience 与 insights 与 collectHabitScoreDays + freezePeriods 一致
const item = {
    id: "ema-item",
    name: "每日阅读",
    icon: "📖",
    kind: "quantity",
    target: 30,
    unit: "分钟",
    createdDate: "2026-10-01",
    createdAt: "2026-10-01T00:00:00.000Z",
    updatedAt: "2026-10-01T00:00:00.000Z",
    schedule: {type: "daily"},
    revisions: [],
    archivePeriods: [],
};

const events = [];
for (let d = 1; d <= 18; d++) {
    const key = `2026-11-${String(d).padStart(2, "0")}`;
    if (d === 10) continue; // 11-10 冻结日
    if (d === 15) {
        // 11-15 D-1 救赎补卡（完成 30/30 -> 0.8）
        events.push({
            id: `ev-${d}`,
            itemId: item.id,
            localDate: key,
            occurredAt: `${key}T08:00:00.000Z`,
            value: 30,
            unit: "分钟",
            source: "manual",
            repair: true,
        });
        continue;
    }
    events.push({
        id: `ev-${d}`,
        itemId: item.id,
        localDate: key,
        occurredAt: `${key}T08:00:00.000Z`,
        value: 30,
        unit: "分钟",
        source: "manual",
    });
}

const store = {version: 3, items: [item], events, eventTombstones: []};
const freezePeriods = [{startDate: "2026-11-10", endDate: "2026-11-10", reason: "自律免死金牌保护"}];
const asOf = new Date(2026, 10, 18, 12);

const resWithFreeze = habitResilience.computeHabitResilience(store, item, asOf, freezePeriods);
const resWithoutFreeze = habitResilience.computeHabitResilience(store, item, asOf, []);
assert.ok(resWithFreeze.score > resWithoutFreeze.score, `冻结日保分 (${resWithFreeze.score}) 应高于未冻结衰减 (${resWithoutFreeze.score})`);
assert.equal(resWithFreeze.attributionKey, "resilience.reason.freeze", "近期使用免死金牌时趋势归因指向 freeze 并带天数");
assert.equal(resWithFreeze.attributionParams && resWithFreeze.attributionParams.n, 1);
assert.equal(resWithoutFreeze.attributionKey, "resilience.reason.repair", "近期救赎补卡时趋势归因指向 repair");
assert.equal(resWithoutFreeze.attributionParams && resWithoutFreeze.attributionParams.n, 1);

const insightReport = insights.buildHabitInsights(store, item.id, {days: 30, asOf, freezePeriods});
const insightNoFreeze = insights.buildHabitInsights(store, item.id, {days: 30, asOf, freezePeriods: []});
assert.ok(insightReport.strengthScore > insightNoFreeze.strengthScore, "insights.strengthScore 必须感知 freezePeriods");

// 4. 66 天三阶饱和曲线 seed -> climb -> root
assert.equal(habitScore.computeHabitSaturation(5, 66).stage, "seed");
assert.equal(habitScore.computeHabitSaturation(25, 66).stage, "climb");
assert.equal(habitScore.computeHabitSaturation(50, 66).stage, "root");

console.log("✓ 总纲 v4 唯一 EMA 口径与跨模块一致性回归测试全部通过！");
