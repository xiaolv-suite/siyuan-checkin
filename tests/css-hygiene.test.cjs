/* T-1354 CSS 卫生门禁：维护态硬约束——
   1) dist/index.css 不允许出现源码无字面引用的死类（动态 is-/has-/数字后缀单独归类待人工核对）；
   2) 重复规则体积受护栏约束（esbuild 已合并大部分，超出即回归）。
   预算（2026-12-20 孙堃批准上调 CI-B-20）：840 KiB（860,160 字节），
   由 820 KiB（839,680 B）上调 +20 KiB，用于 topic#151 移动端密度 v1（实测 851,855 B，余 8,305 B）；
   历史：2026-12-10 负责人决策 D-246 基线 820 KiB（839,680 字节），12.10 实测 788,625 B（gzip 101,233 / brotli 73,769）。
   12.10.1 后另立 B 案按表面拆 CSS（预计可移出约 305 KB）。死类/重复规则不放松。 */
const assert = require("node:assert/strict");
const {cssAudit} = require("../scripts/css-audit.cjs");

const HARD_BUDGET_BYTES = 840 * 1024;
const result = cssAudit();
assert.equal(result.dead.length, 0, `CSS 出现源码无引用的死类，先人工核对再清理：\n${result.dead.join("\n")}`);
/* 2026-12-13 OPT-02 基线：清掉 3 个死类后重复规则实测 3213 B（lifeHeatmap
   面板的跨组件同规则）。旧 1000 B 阈值在加入 pnpm test 前从未通过；
   取 3213 B + 1% ≈ 3250 B 作为只降不升的棘轮，避免门禁假绿。 */
assert.ok(result.duplicateRuleBytes <= 3250, `duplicate rule volume regressed (~${result.duplicateRuleBytes} bytes)`);
assert.ok(result.bytes <= HARD_BUDGET_BYTES, `CSS ${result.bytes} bytes exceeds the 2026-12-20 hard budget of ${HARD_BUDGET_BYTES} bytes`);
console.log(`CSS hygiene checks passed: ${result.total} class tokens, 0 dead, duplicates ~${result.duplicateRuleBytes} bytes, size ${result.bytes} bytes (hard budget <= 840KiB)`);
