/* 习惯韧性指数与自律免死金牌 (Habit Resilience & Streak Freeze) 单元测试
   断言要求：
   1. calculateHabitStrength 科学 EWMA 衰减：漏打 1 天不断崖归零，轻微回撤；连续补卡快速恢复巅峰
   2. getHabitResilienceMeta 等级分阶（S/A/B/C/D）与自律呵护指导语正确映射
   3. 免死金牌每月上限 2 次拦截，跨月独立统计，防重复抵扣
   4. computeEventStreaks 结合免死金牌冷冻期（StreakFreezePeriod）：漏卡日被金牌覆盖后连击完全无损接续
*/

const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const ts = require("typescript");

const sourceRoot = path.join(__dirname, "..", "src");
const outputRoot = fs.mkdtempSync(path.join(os.tmpdir(), "siyuan-resilience-"));

const filesToCompile = [
    "types.ts",
    "record-step.ts",
    "quota.ts",
    "rules.ts",
    "date-keys.ts",
    "model.ts",
    path.join("features", "habit-resilience.ts"),
    path.join("features", "habit-score.ts"),
];

fs.mkdirSync(path.join(outputRoot, "features"), {recursive: true});

for (const relPath of filesToCompile) {
    const source = fs.readFileSync(path.join(sourceRoot, relPath), "utf8");
    fs.writeFileSync(
        path.join(outputRoot, relPath.replace(/\.ts$/, ".js")),
        ts.transpileModule(source, {
            compilerOptions: {target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS},
        }).outputText,
    );
}

const model = require(path.join(outputRoot, "model.js"));
const habitResilience = require(path.join(outputRoot, "features", "habit-resilience.js"));

const {
    calculateHabitStrength,
    getHabitResilienceMeta,
    computeHabitResilience,
    getMonthlyStreakFreezeCount,
    canApplyStreakFreeze,
    applyStreakFreezePeriod,
    MONTHLY_STREAK_FREEZE_LIMIT,
} = habitResilience;

const {
    computeEventStreaks,
    dateKey,
    createEmptyStore,
} = model;

// --- 测试 1: EWMA 习惯强度与抗挫衰减 ---
console.log("▶ [Test 1] calculateHabitStrength EWMA 科学平滑曲线");
{
    // 空记录返回 0
    assert.equal(calculateHabitStrength([]), 0);

    // 连续 30 天打卡接近 100
    const perfect30 = Array(30).fill(true);
    const score30 = calculateHabitStrength(perfect30, 7);
    assert.ok(score30 >= 95, `30天全勤应达到95分以上，实际得分: ${score30}`);

    // 对标规约：halfLifeDays=14 时，前面积累高分(95)，断打 1 天只微跌至 ~91%
    const scoreHigh = 95;
    const drop1Day = calculateHabitStrength([false], 14, scoreHigh);
    assert.ok(drop1Day >= 90 && drop1Day <= 92, `95分断打1天应微跌至90~92分，实际得分: ${drop1Day}`);

    // 断打 1 天后连续补打 2 天，稳步恢复心流
    const recover2Days = calculateHabitStrength([false, true, true], 14, scoreHigh);
    assert.ok(recover2Days >= 91, `补打2天后应稳步恢复心流，实际得分: ${recover2Days}`);

    // 严苛 halfLifeDays=7 模式下，漏打 1 天也是温和回退到 86% 左右，绝不暴跌归零
    const dropStrict = calculateHabitStrength([false], 7, scoreHigh);
    assert.ok(dropStrict >= 85 && dropStrict <= 88, `halfLife=7 断打1天应在85~88分，实际得分: ${dropStrict}`);
    console.log("  ✓ EWMA 衰减曲线与快速恢复验证通过");
}

// --- 测试 2: 等级分阶与心理指导语映射 ---
console.log("▶ [Test 2] getHabitResilienceMeta 等级分阶");
{
    assert.equal(getHabitResilienceMeta(95).grade, "S");
    assert.equal(getHabitResilienceMeta(95).label, "扎根期");
    assert.equal(getHabitResilienceMeta(80).grade, "A");
    assert.equal(getHabitResilienceMeta(80).label, "稳固期");
    assert.equal(getHabitResilienceMeta(65).grade, "B");
    assert.equal(getHabitResilienceMeta(65).label, "爬坡期");
    assert.equal(getHabitResilienceMeta(45).grade, "C");
    assert.equal(getHabitResilienceMeta(45).label, "萌芽期");
    assert.equal(getHabitResilienceMeta(20).grade, "D");
    assert.equal(getHabitResilienceMeta(20).label, "起步期");
    console.log("  ✓ 等级与指导语映射通过");
}

// --- 测试 3: 免死金牌额度与防重机制 ---
console.log("▶ [Test 3] 免死金牌上限与应用");
{
    let freezePeriods = [];
    const targetDate = "2026-11-17";

    // 初始状态下可以应用
    assert.ok(canApplyStreakFreeze(freezePeriods, targetDate));

    // 使用第 1 张免死金牌
    freezePeriods = applyStreakFreezePeriod(freezePeriods, targetDate, "自律免死金牌保护");
    assert.equal(freezePeriods.length, 1);
    assert.equal(freezePeriods[0].startDate, targetDate);
    assert.equal(freezePeriods[0].endDate, targetDate);
    assert.equal(getMonthlyStreakFreezeCount(freezePeriods, "2026-11"), 1);

    // 同一天不可重复应用免死金牌
    assert.equal(canApplyStreakFreeze(freezePeriods, targetDate), false);

    // 使用第 2 张免死金牌
    const secondDate = "2026-11-10";
    assert.ok(canApplyStreakFreeze(freezePeriods, secondDate));
    freezePeriods = applyStreakFreezePeriod(freezePeriods, secondDate, "自律免死金牌");
    assert.equal(getMonthlyStreakFreezeCount(freezePeriods, "2026-11"), 2);

    // 当月已达到上限 2 张，第 3 次拦截
    const thirdDate = "2026-11-05";
    assert.equal(canApplyStreakFreeze(freezePeriods, thirdDate), false);

    // 跨月独立统计：下个月不受影响
    assert.ok(canApplyStreakFreeze(freezePeriods, "2026-12-01"));
    console.log("  ✓ 免死金牌每月上限 2 次与跨月统计验证通过");
}

// --- 测试 4: 免死金牌接入 computeEventStreaks 保住连击 ---
console.log("▶ [Test 4] computeEventStreaks 结合免死金牌连击无损接续");
{
    const today = new Date(2026, 10, 18, 12); // 2026-11-18
    const item = {
        id: "habit-run",
        name: "晨跑",
        kind: "binary",
        target: 1,
        unit: "次",
        createdDate: "2026-11-01",
        createdAt: "2026-11-01T00:00:00.000Z",
        updatedAt: "2026-11-01T00:00:00.000Z",
        schedule: {type: "daily"},
        revisions: [],
        archivePeriods: [],
    };

    // 构造历史：11-01 至 11-16 打卡，11-17 漏打，11-18 今日已打卡
    const events = [];
    for (let day = 1; day <= 16; day++) {
        const dStr = `2026-11-${String(day).padStart(2, "0")}`;
        events.push({
            id: `ev-${dStr}`,
            itemId: item.id,
            localDate: dStr,
            occurredAt: `${dStr}T08:00:00.000Z`,
            value: 1,
            unit: "次",
            source: "manual",
        });
    }
    // 11-18 今日打卡
    events.push({
        id: "ev-today",
        itemId: item.id,
        localDate: "2026-11-18",
        occurredAt: "2026-11-18T08:00:00.000Z",
        value: 1,
        unit: "次",
        source: "manual",
    });

    const store = {
        version: 3,
        items: [item],
        events,
        eventTombstones: [],
    };

    // 未使用免死金牌时：因 11-17 漏打，连击从 11-18 重置为 1
    const streaksWithoutFreeze = computeEventStreaks(store, today);
    assert.equal(streaksWithoutFreeze.get(item.id), 1, "未启用免死金牌时，11-17断签使连击重置为1");

    // 启用免死金牌保护 11-17
    const freezePeriods = [
        {startDate: "2026-11-17", endDate: "2026-11-17", reason: "自律免死金牌保护"},
    ];
    const streaksWithFreeze = computeEventStreaks(store, today, freezePeriods);
    // 11-01 到 11-16 (16天) + 11-17(免死金牌桥接不断) + 11-18(1天) = 17天已完成打卡
    assert.ok(
        streaksWithFreeze.get(item.id) >= 17,
        `启用免死金牌后连击无缝接续，应为 17 或以上，实际: ${streaksWithFreeze.get(item.id)}`
    );
    console.log("  ✓ 免死金牌成功桥接断签，连击完美保住！");
}

console.log("\n🎉 全部习惯韧性指数与自律免死金牌测试通过！");
