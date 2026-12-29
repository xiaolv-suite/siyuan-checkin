require("./helpers/shared-lunar-resolver.cjs");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const ts = require("typescript");

console.log("=== 1. Domain/Habits 共享 StoreIndex 复杂度与零全表扫描防回归测试 ===");

const root = path.join(__dirname, "..");
const srcDir = path.join(root, "src");
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "siyuan-store-index-"));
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

const {
    getStoreIndex,
    invalidateStoreIndex,
    getProgress,
    computeEventStreaks,
} = domainHabits;

// 1. 构造 30,000 条真实事件规模的大数据集
const NUM_ITEMS = 50;
const NUM_EVENTS = 30000;
const store = model.createDefaultStore();

for (let i = 1; i <= NUM_ITEMS; i++) {
    store.items.push({
        id: `item-${i}`,
        name: `习惯 ${i}`,
        icon: "⚡",
        kind: "count",
        target: 10,
        unit: "次",
        schedule: {type: "daily"},
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
        createdDate: "2026-01-01",
        revisions: [],
        archivePeriods: [],
    });
}

const baseTime = Date.parse("2026-01-01T00:00:00.000Z");
for (let e = 1; e <= NUM_EVENTS; e++) {
    const itemIndex = (e % NUM_ITEMS) + 1;
    const dayOffset = Math.floor(e / 100);
    const dateObj = new Date(baseTime + dayOffset * 86400000);
    const dateStr = dateObj.toISOString().slice(0, 10);
    store.events.push({
        id: `ev-${e}`,
        itemId: `item-${itemIndex}`,
        occurredAt: dateObj.toISOString(),
        localDate: dateStr,
        value: 1,
        unit: "次",
        source: "manual",
    });
}

// 2. 监测 events.filter 拦截器（严防 753 万次全表扫描回退）
let filterCallCount = 0;
const originalFilter = store.events.filter;
store.events.filter = function (...args) {
    filterCallCount += 1;
    return originalFilter.apply(this, args);
};

// 预热建索引
const indexWarmStart = Date.now();
const index = getStoreIndex(store);
const indexWarmTime = Date.now() - indexWarmStart;
assert.ok(index.byItem.size > 0);
assert.ok(indexWarmTime < 200, `3万条事件首次建索引耗时必须 < 200ms (实测: ${indexWarmTime}ms)`);

const filterBeforeQueries = filterCallCount;

// 3. 执行 250 次高频热查询 (模拟 Today 与 Review 面板刷新热段)
const targetItem = store.items[0];
const testDate = new Date("2026-05-01T12:00:00.000Z");

const queryStart = Date.now();
for (let q = 0; q < 250; q++) {
    const prog = getProgress(store, targetItem, testDate);
    assert.equal(typeof prog, "number");
}
const queryTime = Date.now() - queryStart;

const filterAfterQueries = filterCallCount;
const queryFilterCalls = filterAfterQueries - filterBeforeQueries;

console.log(`✓ 30,000 条事件 250 次 getProgress 查询耗时: ${queryTime}ms，全表 filter 触发次数: ${queryFilterCalls}`);
assert.equal(queryFilterCalls, 0, "热路径 query 必须走 StoreIndex O(1) 索引映射，全表 filter 触发次数必须严格为 0！");
assert.ok(queryTime < 50, `250 次 indexed 进度查询耗时必须 < 50ms (实测: ${queryTime}ms)`);

// 4. 连击计算复杂度核验
const streakStart = Date.now();
const streaks = computeEventStreaks(store, testDate);
const streakTime = Date.now() - streakStart;
assert.ok(streaks.size >= NUM_ITEMS);
assert.ok(streakTime < 200, `50 项 3 万事件全量连击推导耗时必须 < 200ms (实测: ${streakTime}ms)`);

// 5. 失效与重预热
invalidateStoreIndex(store);
assert.equal(getStoreIndex(store).byItem.get(targetItem.id)?.length, index.byItem.get(targetItem.id)?.length);

// 恢复原始方法
store.events.filter = originalFilter;

try {
    fs.rmSync(tempDir, {recursive: true, force: true});
} catch { /* ignore */ }

console.log("✓ StoreIndex 索引缓存、O(1) 查找与失效刷新机制 100% 验证通过！");
console.log("🎉 Domain/Habits 共享 StoreIndex 复杂度与零全表扫描防回归测试全绿！");
