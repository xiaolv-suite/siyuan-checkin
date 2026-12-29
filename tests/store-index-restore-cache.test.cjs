require("./helpers/shared-lunar-resolver.cjs");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const ts = require("typescript");

console.log("=== 1. 唯一共享 StoreIndex 真实 restoreData 缓存失效与进度/完成态全更新回归测试 ===");

const root = path.join(__dirname, "..");
const srcDir = path.join(root, "src");
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "siyuan-store-cache-"));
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
const domainHabits = require(path.join(tempDir, "domain/habits/index.js"));

// 1. 初始化基础习惯与 Store
const item = {
    id: "habit-water",
    name: "喝水",
    icon: "💧",
    kind: "count",
    target: 2,
    unit: "杯",
    schedule: {type: "daily"},
    createdAt: "2026-11-01T00:00:00.000Z",
    updatedAt: "2026-11-01T00:00:00.000Z",
    createdDate: "2026-11-01",
    revisions: [],
    archivePeriods: [],
};

const store = model.createDefaultStore();
store.items = [item];
store.events = [
    {
        id: "ev-1",
        itemId: "habit-water",
        occurredAt: "2026-11-23T08:00:00.000Z",
        localDate: "2026-11-23",
        value: 1,
        unit: "杯",
        source: "manual",
    },
];

const asOf = new Date("2026-11-23T12:00:00.000Z");

// 2. 预热共享索引：读取事件、进度与完成态
const preEvents = model.getEventsForDay(store, item.id, asOf);
assert.equal(preEvents.length, 1);
const preProgress = model.getProgress(store, item, asOf);
assert.equal(preProgress, 1, "预热期进度应为 1");
const preComplete = model.isComplete(store, item, asOf);
assert.equal(preComplete, false, "目标为2，进度为1，完成态应为 false");

// 验证 domainHabits 内部亦共享完全相同的索引缓存
assert.equal(domainHabits.getProgress(store, item, asOf), 1);
assert.equal(domainHabits.isComplete(store, item, asOf), false);

// 3. 模拟生产 restoreData 流程：原地替换 store 中的 events 为达成目标的完整数据
store.events = [
    {
        id: "ev-1",
        itemId: "habit-water",
        occurredAt: "2026-11-23T08:00:00.000Z",
        localDate: "2026-11-23",
        value: 1,
        unit: "杯",
        source: "manual",
    },
    {
        id: "ev-2",
        itemId: "habit-water",
        occurredAt: "2026-11-23T10:00:00.000Z",
        localDate: "2026-11-23",
        value: 1,
        unit: "杯",
        source: "manual",
    },
];

// 4. 调用生产 restoreData 中执行的 invalidateStoreIndex
model.invalidateStoreIndex(store);

// 5. 核心断言：必须消除双 WeakMap 漂移阻断！
// 调用失效后，事件、进度、完成态必须全量穿透更新，严禁读到 pre-restore 旧值！
const postEvents = model.getEventsForDay(store, item.id, asOf);
assert.equal(postEvents.length, 2, "恢复后新事件列表必须为 2");

const postProgressModel = model.getProgress(store, item, asOf);
const postProgressDomain = domainHabits.getProgress(store, item, asOf);
assert.equal(postProgressModel, 2, "model 生产门面 getProgress 必须更新为 2（严禁残留旧索引返回 1）");
assert.equal(postProgressDomain, 2, "domain 核心 getProgress 必须更新为 2");

const postCompleteModel = model.isComplete(store, item, asOf);
const postCompleteDomain = domainHabits.isComplete(store, item, asOf);
assert.equal(postCompleteModel, true, "model 生产门面 isComplete 必须更新为 true（严禁残留旧完成态 false）");
assert.equal(postCompleteDomain, true, "domain 核心 isComplete 必须更新为 true");

const streaks = model.computeEventStreaks(store, asOf);
assert.equal(streaks.get("habit-water"), 1, "连击计算必须准确反映最新达成态");

try {
    fs.rmSync(tempDir, {recursive: true, force: true});
} catch { /* ignore */ }

console.log("✓ 预热 ➔ 恢复替换 ➔ invalidateStoreIndex ➔ 事件/进度/完成态全量实时更新断言 100% 通过！");
console.log("✓ model 生产门面与 domain 核心唯一共享 WeakMap 单例验证成功，双缓存漂移彻底杜绝！");
console.log("🎉 唯一共享 StoreIndex 真实 restoreData 缓存失效回归测试全部全绿！");
