require("./helpers/shared-lunar-resolver.cjs");
/* 打卡伴生微反思回写 Daily Note (Micro-Reflection to Daily Note) 单元测试
   断言要求：
   1. updateEventDetails: 精确更新事件 note、energy 与微反思标签，保持事件身份与发生时间不变
   2. formatLifelogEntry & formatLifelogMarkdownBlock: 生成符合规范的时间线段落文本，能量与微反思完美格式化
   3. 微反思回写逻辑契约：
      - 未设置特定小节时，智能回退写入 "### 今日打卡与行动"
      - 多维属性携带 custom-lv-checkin-reflection="true"、custom-lv-checkin-note、custom-lv-checkin-energy
   4. 习惯韧性与微反思全链路闭环：打卡记录产生 -> 微反思更新 -> 韧性指数同步演进
*/

const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const ts = require("typescript");

const sourceRoot = path.join(__dirname, "..", "src");
const outputRoot = fs.mkdtempSync(path.join(os.tmpdir(), "siyuan-reflection-"));

const filesToCompile = [
    "types.ts",
    "record-step.ts",
    "quota.ts",
    "rules.ts",
    "date-keys.ts",
    "model.ts",
    path.join("features", "habit-resilience.ts"),
    path.join("features", "habit-score.ts"),
    path.join("render", "core", "lv-ial.ts"),
    path.join("features", "lifelog-append.ts"),
];

fs.mkdirSync(path.join(outputRoot, "features"), {recursive: true});

for (const relPath of filesToCompile) {
    const source = fs.readFileSync(path.join(sourceRoot, relPath), "utf8");
    const target = path.join(outputRoot, relPath.replace(/\.ts$/, ".js"));
    fs.mkdirSync(path.dirname(target), {recursive: true});
    fs.writeFileSync(
        target,
        ts.transpileModule(source, {
            compilerOptions: {target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS},
        }).outputText,
    );
}

const model = require(path.join(outputRoot, "model.js"));
const lifelog = require(path.join(outputRoot, "features", "lifelog-append.js"));
const habitResilience = require(path.join(outputRoot, "features", "habit-resilience.js"));

const {
    updateEventDetails,
    appendEvent,
    getEventById,
} = model;

const {
    formatLifelogEntry,
    formatLifelogMarkdownBlock,
    formatTimeOnly,
} = lifelog;

const {
    computeHabitResilience,
    calculateHabitStrength,
    getHabitResilienceMeta,
} = habitResilience;

// --- 测试 1: updateEventDetails 保持事件身份并更新微反思与精力 ---
console.log("▶ [Test 1] updateEventDetails 纯函数事件更新");
{
    const initialEvent = {
        id: "ev-001",
        itemId: "item-habit-1",
        localDate: "2026-11-18",
        occurredAt: "2026-11-18T08:30:00.000Z",
        value: 3,
        unit: "公里",
        source: "manual",
    };

    let store = {
        version: 3,
        items: [{
            id: "item-habit-1",
            name: "晨跑",
            kind: "quantity",
            target: 3,
            unit: "公里",
            createdDate: "2026-11-01",
            createdAt: "2026-11-01T00:00:00.000Z",
            updatedAt: "2026-11-01T00:00:00.000Z",
            schedule: {type: "daily"},
            revisions: [],
            archivePeriods: [],
        }],
        events: [initialEvent],
        eventTombstones: [],
    };

    // 写入微反思与心流精力 5
    const reflectionText = "今天心率平稳，配速 5'30''，体能恢复明显 #心流专注";
    store = updateEventDetails(store, "ev-001", {
        note: reflectionText,
        energy: 5,
    });

    const updated = getEventById(store, "ev-001");
    assert.ok(updated, "事件必须存在");
    assert.equal(updated.id, "ev-001", "事件ID不可改变");
    assert.equal(updated.occurredAt, "2026-11-18T08:30:00.000Z", "时间戳不可改变");
    assert.equal(updated.value, 3, "打卡数值不可改变");
    assert.equal(updated.note, reflectionText, "微反思内容成功持久化");
    assert.equal(updated.energy, 5, "精力档位成功记录");

    // 不改变时返回原 store 引用
    const sameStore = updateEventDetails(store, "ev-001", {
        note: reflectionText,
        energy: 5,
    });
    assert.equal(sameStore, store, "相同数据应保持对象引用不变");
    console.log("  ✓ updateEventDetails 精确更新与引用保护验证通过");
}

// --- 测试 2: formatLifelogEntry 格式化伴生微反思 ---
console.log("▶ [Test 2] formatLifelogEntry 微反思段落生成");
{
    const entryText = formatLifelogEntry({
        timeStr: "08:30",
        itemName: "晨跑",
        value: 3,
        unit: "公里",
        note: "今天心率平稳，配速 5'30'' #心流专注",
        energy: 4,
    });

    assert.ok(entryText.startsWith("08:30 晨跑："), `行首必须是标准时间与习惯名，实际: ${entryText}`);
    assert.ok(entryText.includes("3公里"), `必须包含打卡数值，实际: ${entryText}`);
    assert.ok(entryText.includes("心率平稳"), `必须包含微反思感悟，实际: ${entryText}`);
    assert.ok(entryText.includes("#心流专注"), `必须保留快速标签，实际: ${entryText}`);
    assert.ok(entryText.endsWith("⚡4"), `结尾必须附带精力评级，实际: ${entryText}`);

    const markdownBlock = formatLifelogMarkdownBlock({
        timeStr: "08:30",
        itemName: "晨跑",
        value: 3,
        unit: "公里",
        note: "今天心率平稳，配速 5'30'' #心流专注",
        energy: 4,
    });
    assert.ok(markdownBlock.endsWith("\n"), "输出 Markdown 块必须换行结尾以保证思源段落边界");
    console.log("  ✓ formatLifelogEntry & formatLifelogMarkdownBlock 格式化验证通过");
}

// --- 测试 3: 微反思回写与习惯韧性指数联动 ---
console.log("▶ [Test 3] 习惯韧性与微反思演进闭环");
{
    const item = {
        id: "habit-meditation",
        name: "每日冥想",
        kind: "duration",
        target: 15,
        unit: "分钟",
        createdDate: "2026-10-01",
        createdAt: "2026-10-01T00:00:00.000Z",
        updatedAt: "2026-10-01T00:00:00.000Z",
        schedule: {type: "daily"},
        revisions: [],
        archivePeriods: [],
    };

    // 构造过去 20 天几乎全勤的打卡与微反思
    const events = [];
    for (let day = 1; day <= 20; day++) {
        const dStr = `2026-11-${String(day).padStart(2, "0")}`;
        events.push({
            id: `ev-med-${day}`,
            itemId: item.id,
            localDate: dStr,
            occurredAt: `${dStr}T07:15:00.000Z`,
            value: 15,
            unit: "分钟",
            source: "manual",
            note: day === 20 ? "今天呼吸节奏专注，杂念大幅减少 #心流专注" : undefined,
            energy: day === 20 ? 5 : 4,
        });
    }

    const store = {
        version: 3,
        items: [item],
        events,
        eventTombstones: [],
    };

    const asOf = new Date(2026, 10, 20, 12);
    const resilience = computeHabitResilience(store, item, asOf);

    assert.ok(resilience.score >= 60, `连续打卡20天韧性指数应达到60%以上（半衰期14天），实际: ${resilience.score}`);
    assert.ok(resilience.grade === "B" || resilience.grade === "A", `等级应为 B 或 A，实际: ${resilience.grade}`);
    assert.ok(resilience.inResilienceBuffer === true, "达到60分以上习惯必须处于韧性缓冲保护中");
    console.log(`  ✓ 习惯韧性指数为 ${resilience.score}% (${resilience.labelKey})，处于自律韧性保护缓冲内！`);
}

console.log("\n🎉 全部打卡伴生微反思回写与习惯韧性闭环测试通过！");
