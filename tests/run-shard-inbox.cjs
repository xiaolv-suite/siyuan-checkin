/* Windows 命令行长度守门：把 P1 分片/收件箱回归合并为一个入口，避免 package.json test 链超过 cmd 8191 字符上限。 */
const {spawnSync} = require("node:child_process");
const path = require("node:path");

const files = [
    "event-shard-read-failure.test.cjs",
    "event-shard-conflict-heal.test.cjs",
    "event-shard-incremental-hydrate.test.cjs",
    "docktomato-tier2-inbox-merge.test.cjs",
    "p1-minute-unit.test.cjs",
    "p1-style-scope.test.cjs",
    "p1-anchor-batch.test.cjs",
    "kernel-api-unified.test.cjs",
    "ci-b-02-features-i18n.test.cjs",
];
for (const file of files) {
    const result = spawnSync(process.execPath, [path.join(__dirname, file)], {stdio: "inherit"});
    if (result.status !== 0) process.exit(result.status ?? 1);
}
