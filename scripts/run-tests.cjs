#!/usr/bin/env node
/**
 * 小驴打卡测试运行器（动态清单）：
 * - 无参数时自动发现主测试清单：tests/ 下所有未被其他专项脚本（test:ui / test:mobile /
 *   test:extended / test:ecosystem / test:v18 / test:perf 等）认领的 *.test.cjs，
 *   加上明确保留在主链的跨切面核心测试与 ecosystem-reliability / toolchain-contract；
 * - 先执行 `tsc --noEmit` 类型检查，再逐个执行测试脚本；
 * - 仍支持显式传入文件列表（兼容旧 test:runner 用法）与 `--list` 输出动态清单。
 */
const fs = require("node:fs");
const path = require("node:path");
const {spawnSync} = require("node:child_process");

const root = path.resolve(__dirname, "..");

/* 这些脚本是运行器本身/钩子，不用于判定“专项脚本认领”。 */
const RUNNER_SCRIPTS = new Set(["test", "test:runner", "pretest", "posttest"]);

/* 同时存在于旧主链与专项脚本的核心跨切面测试：保持在 pnpm test 主清单中。 */
const CORE_PRIMARY_TESTS = new Set([
    "tests/source-inflight.test.cjs",
    "tests/bounded-timeout.test.cjs",
    "tests/reminder-delivery.test.cjs",
    "tests/reminder-actions.test.cjs",
    "tests/backup.test.cjs",
    "tests/conflict.test.cjs",
    "tests/mobile-dialog.test.cjs",
    "tests/responsive-layout.test.cjs",
    "tests/ui-theme.test.cjs",
    "tests/occasions.test.cjs",
    "tests/archived-search.test.cjs",
    "tests/agent-suggestions.test.cjs",
    "tests/analysis-history.test.cjs",
    "tests/local-summary.test.cjs",
    "tests/priority-reminder.test.cjs",
    "tests/insight-a11y.test.cjs",
    "tests/css-hygiene.test.cjs",
    "tests/ecosystem-reliability.test.cjs",
    "tests/toolchain-contract.test.cjs",
]);

function discoverPrimaryTests() {
    const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
    const testsDir = path.join(root, "tests");
    const allTests = fs.readdirSync(testsDir)
        .filter((name) => name.endsWith(".test.cjs"))
        .map((name) => `tests/${name}`)
        .sort();
    const assignedElsewhere = new Set();
    for (const [scriptName, command] of Object.entries(pkg.scripts || {})) {
        if (RUNNER_SCRIPTS.has(scriptName)) continue;
        for (const match of String(command).matchAll(/tests\/([\w.-]+\.test\.cjs)/g)) {
            assignedElsewhere.add(`tests/${match[1]}`);
        }
    }
    return allTests.filter((file) => !assignedElsewhere.has(file) || CORE_PRIMARY_TESTS.has(file));
}

function runNode(args, label) {
    const result = spawnSync(process.execPath, args, {
        cwd: root,
        stdio: "inherit",
        env: process.env,
    });
    if (result.status !== 0) {
        console.error(`\n❌ ${label} 失败 (退出码 ${result.status ?? 1})`);
        process.exit(result.status || 1);
    }
}

function main() {
    const args = process.argv.slice(2);
    if (args.includes("--list")) {
        console.log(discoverPrimaryTests().join("\n"));
        return;
    }
    const explicitFiles = args.filter((arg) => !arg.startsWith("--"));
    const start = Date.now();
    if (!explicitFiles.length) {
        const tscBin = path.join(root, "node_modules", "typescript", "bin", "tsc");
        runNode([tscBin, "--noEmit"], "类型检查 (tsc --noEmit)");
        const files = discoverPrimaryTests();
        console.log(`[run-tests] 动态主清单：${files.length} 个测试文件`);
        for (const file of files) {
            runNode([path.join(root, file)], file);
        }
        const elapsed = ((Date.now() - start) / 1000).toFixed(2);
        console.log(`\n✅ 测试套件执行完毕：${files.length} 个测试文件全部通过（${elapsed}s）`);
        return;
    }
    let passed = 0;
    for (const file of explicitFiles) {
        runNode([path.join(root, file)], file);
        passed++;
    }
    const elapsed = ((Date.now() - start) / 1000).toFixed(2);
    console.log(`\n✅ 测试套件执行完毕: ${passed} 项测试全部通过 (${elapsed}s)`);
}

module.exports = {discoverPrimaryTests, CORE_PRIMARY_TESTS};

if (require.main === module) {
    main();
}
