/* v2026.12.57 T-W1-09 回归守门：
   1) package.json test 脚本使用 run-tests.cjs 动态清单，不再存在 196 个 && 短路；
   2) 动态清单纳回 37 个历史孤儿测试（含 event-shard-conflict-heal）与 ecosystem-reliability；
   3) index.ts 的 localStorage 访问走安全存储封装；
   4) 高危空 catch 已补齐显式告警日志（无害探测/取消 catch 保留）。 */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
const runner = require(path.join(root, "scripts", "run-tests.cjs"));
const primary = runner.discoverPrimaryTests();
const primarySet = new Set(primary);

assert.equal(pkg.scripts.test, "node scripts/run-tests.cjs", "pnpm test 必须由 run-tests.cjs 动态清单驱动");
assert.equal(pkg.scripts.test.includes("&&"), false, "pnpm test 不再使用 && 短路链");

assert.equal(new Set(primary).size, primary.length, "动态清单不得包含重复测试文件");
for (const file of primary) {
    assert.ok(fs.existsSync(path.join(root, file)), `动态清单条目必须存在: ${file}`);
}

const orphanTests = [
    "batch1-ux-fixes.test.cjs",
    "ci-b-02-features-i18n.test.cjs",
    "deps-siyuan-130-navigation.test.cjs",
    "dock-tomato-focus-repair.test.cjs",
    "docktomato-tier2-inbox-merge.test.cjs",
    "event-shard-conflict-heal.test.cjs",
    "event-shard-incremental-hydrate.test.cjs",
    "event-shard-read-failure.test.cjs",
    "focus-durability-and-rebind.test.cjs",
    "habit-resilience-freeze.test.cjs",
    "journal-failure-reason-i18n.test.cjs",
    "kernel-api-unified.test.cjs",
    "life-heatmap-flat-redesign.test.cjs",
    "micro-reflection-daily-note.test.cjs",
    "occasion-mirror-diagnostics.test.cjs",
    "occasion-mirror-recovery.test.cjs",
    "p0-p1-hemostasis-regressions.test.cjs",
    "p1-anchor-batch.test.cjs",
    "p1-minute-unit.test.cjs",
    "p1-style-scope.test.cjs",
    "today-first-screen-layers.test.cjs",
    "today-overview-labels.test.cjs",
    "today-progress-parity.test.cjs",
    "topic177-1240-checkin-p1.test.cjs",
    "topic66-preparation-bridge.test.cjs",
    "topic67-card-menu-topbar.test.cjs",
    "topic67-editor-filter-hit.test.cjs",
    "topic67-init-guard.test.cjs",
    "topic75-mobile-scale.test.cjs",
    "topic83-mobile-density.test.cjs",
    "track-a-startup-optimization.test.cjs",
    "ux1238-checkin-u.test.cjs",
    "ux1238-checkin-ux.test.cjs",
    "v4-slim-checkin.test.cjs",
    "walkthrough-p0-p1-fixes.test.cjs",
    "wave2-checkin-bugfixes.test.cjs",
    "wave2-checkin-doc68.test.cjs",
];
assert.equal(orphanTests.length, 37);
for (const name of orphanTests) {
    assert.ok(primarySet.has(`tests/${name}`), `动态清单必须纳回孤儿测试: ${name}`);
}
for (const required of ["tests/ecosystem-reliability.test.cjs", "tests/css-hygiene.test.cjs", "tests/toolchain-contract.test.cjs"]) {
    assert.ok(primarySet.has(required), `动态清单必须保留核心测试: ${required}`);
}
assert.equal(primarySet.has("tests/accessibility-audit.test.cjs"), false, "浏览器专项测试保留在 UI Regression，不混入主清单");

const indexSource = fs.readFileSync(path.join(root, "src", "index.ts"), "utf8");
const resolveDeviceBlock = indexSource.slice(
    indexSource.indexOf("private readSafeClientStorage"),
    indexSource.indexOf("private async ensureEventShardManager"),
);
assert.match(resolveDeviceBlock, /window\.localStorage\.getItem\(key\)/, "安全存储封装内部必须在 try/catch 中访问 localStorage");
assert.match(resolveDeviceBlock, /window\.localStorage\.setItem\(key, value\)/, "安全写入封装内部必须在 try/catch 中访问 localStorage");
assert.match(resolveDeviceBlock, /getClientStorageItem: \(key\) => this\.readSafeClientStorage\(key\)/, "分片设备 ID 读取必须走安全存储封装");
assert.match(resolveDeviceBlock, /setClientStorageItem: \(key, value\) => \{\s*this\.writeSafeClientStorage\(key, value\);\s*\}/, "分片设备 ID 写入必须走安全存储封装");
assert.doesNotMatch(resolveDeviceBlock, /getClientStorageItem: \(key\) => \(typeof window/, "分片设备 ID 不得再直接裸访问 window.localStorage");
assert.doesNotMatch(resolveDeviceBlock, /window\.localStorage\.setItem\(key, value\);\s*\}\s*\},/, "分片设备 ID 写入不得再裸落 localStorage");

for (const marker of [
    "rollback persist failed",
    "rollback occasions persist failed",
    "rollback templates persist failed",
    "rollback custom icons persist failed",
    "launchpad registration failed",
    "keeper todo notification failed",
    "binding health block lookup failed",
    "binding health notebook lookup failed",
    "yeguif notebook listing failed",
    "diary doc creation failed; trying read-only recovery",
    "journal precheck query failed",
    "journal doc create failed",
    "source sync scan failed",
]) {
    assert.ok(indexSource.includes(marker), `高危错误路径必须保留可观测告警日志: ${marker}`);
}
for (const silent of [
    "catch { /* rollback best effort */ }",
    "catch { /* fall through to read-only recovery check */ }",
    "catch { /* 预检尽力而为，失败按未填写处理 */ }",
    "catch { /* 容错降级 */ }",
    "catch { return false; }",
    "catch { found = null; }",
    "catch { validNotebooks = null; }",
    "catch { /* fall through to read-only check */ }",
]) {
    assert.equal(indexSource.includes(silent), false, `高危空 catch 不得静默吞错: ${silent}`);
}
assert.match(indexSource, /try \{ ctrl\?\.abort\(\); \} catch \{ \/\* ignore \*\/ \}/, "无害取消 catch 保留");
assert.match(indexSource, /try \{ performance\.mark\("siyuan-checkin-onload-start"\); \} catch \{ \/\* ignore \*\/ \}/, "无害性能埋点探测 catch 保留");

console.log(`T-W1-09 回归守门通过：动态主清单 ${primary.length} 项（37 孤儿 + ecosystem-reliability），安全存储与高危 catch 收口完成。`);
