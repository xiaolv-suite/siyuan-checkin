const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const ts = require("typescript");

const root = path.join(__dirname, "..");
const outputRoot = fs.mkdtempSync(path.join(os.tmpdir(), "siyuan-healer-test-"));
const files = [
    "date-keys.ts",
    "types.ts",
    "record-step.ts",
    "quota.ts",
    "rules.ts",
    "model.ts",
    "features/daily-task-healer.ts",
    "features/habits-doc-sync.ts",
];

for (const filename of files) {
    const target = path.join(outputRoot, filename.replace(/\.ts$/, ".js"));
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(
        target,
        ts.transpileModule(fs.readFileSync(path.join(root, "src", filename), "utf8"), {
            compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS },
        }).outputText,
    );
}

const healer = require(path.join(outputRoot, "features", "daily-task-healer.js"));
const docSync = require(path.join(outputRoot, "features", "habits-doc-sync.js"));

// 1. 任务核心词提取测试
assert.equal(healer.extractTaskCoreTitle("- [x] **晨跑** 5km #运动"), "晨跑 5km");
assert.equal(healer.extractTaskCoreTitle("- [X] `阅读` 30分钟 {: custom-id=\"1\" }"), "阅读 30分钟");
assert.equal(healer.extractTaskCoreTitle("- [x] 08:30 喝水 1000ml"), "喝水 1000ml");
assert.equal(healer.extractTaskCoreTitle("- [ ] 未完成任务"), "未完成任务");

// 2. 习惯名称模糊匹配测试
const items = [
    { id: "item-1", name: "晨跑", target: 1, unit: "次" },
    { id: "item-2", name: "健康喝水", target: 2000, unit: "ml" },
    { id: "item-3", name: "早睡早起", target: 1, unit: "次" },
];
assert.equal(healer.matchItemByTaskText("晨跑", items)?.id, "item-1");
assert.equal(healer.matchItemByTaskText("今日公园晨跑5公里", items)?.id, "item-1");
assert.equal(healer.matchItemByTaskText("健康喝水1000ml", items)?.id, "item-2");
assert.equal(healer.matchItemByTaskText("看电影", items), undefined);

// 3. 习惯总览正文 Markdown 构建测试
const store = {
    version: 3,
    items: [
        {
            id: "i-run",
            name: "晨跑",
            icon: "🏃",
            group: "运动",
            target: 5,
            unit: "km",
            schedule: { type: "daily" },
            createdDate: "2026-01-01",
            revisions: [],
            archivePeriods: [],
        },
        {
            id: "i-read",
            name: "深度阅读",
            icon: "📚",
            group: "成长",
            target: 30,
            unit: "分钟",
            schedule: { type: "workdays" },
            createdDate: "2026-02-01",
            revisions: [],
            archivePeriods: [],
        },
        {
            id: "i-sugar",
            name: "戒糖",
            icon: "🚫",
            group: "饮食",
            target: 1,
            unit: "天",
            schedule: { type: "daily" },
            archived: true,
            createdDate: "2025-10-01",
            revisions: [],
            archivePeriods: [],
        },
    ],
    events: [],
    eventTombstones: [],
};

const md = docSync.buildHabitsOverviewMarkdown({ store });
assert.ok(md.includes(`# ${docSync.HABITS_DOC_TITLE}`), "必须包含文档标题");
assert.ok(md.includes("```checkin"), "必须包含原生 checkin 代码块");
assert.ok(md.includes('"view": "summary"'), "必须包含 summary 视图配置");
assert.ok(md.includes('"view": "heatmap"'), "必须包含 heatmap 视图配置");
assert.ok(md.includes("| 🏃 | **晨跑** | 运动 | 5 km | 每天 |"), "表格必须包含活跃习惯参数");
assert.ok(md.includes("| 📚 | **深度阅读** | 成长 | 30 分钟 | 工作日 |"), "表格必须包含工作日习惯");
assert.ok(md.includes("已归档习惯"), "必须单独列出已归档习惯");
assert.ok(md.includes("~~戒糖~~"), "归档习惯名称应打删除线");

console.log("✓ daily-task-healer-and-doc-sync.test.cjs 全部断言通过！");
