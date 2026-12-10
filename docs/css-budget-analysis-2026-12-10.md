# 小驴打卡 CSS 预算分析（2026-12-10）

基线：`0dde6dbe`（2026.12.10），产物 `dist/index.css`。

## 实测

| 指标 | 数值 |
|---|---:|
| `dist/index.css` 原始字节 | **788,625 B**（770.3 KiB） |
| `tests/css-hygiene.test.cjs:8` 硬上限 | 655,360 B（640 KiB） |
| 超出 | **133,265 B（20.3%）** |
| gzip level 9 | 101,233 B |
| brotli | 73,769 B |
| `cssAudit().duplicateRuleBytes` | 3,213 B |
| 死类 | 3 个：`lc-checkin--loading`、`lv-ai-thinking__cancel`、`protyle-content` |

## 结构

- `webpack.config.js:60-62` 只配置 `MiniCssExtractPlugin({filename: "index.css"})`，没有 CSS 分包；所有 SCSS 都进同一文件，增长不是某个 chunk 造成。
- dist 内规则归属（同一规则可命中多个前缀）：`.lc-checkin` 基础/通用约 300.6 KB、`.lc-checkin--review` 约 148.3 KB、`--today` 约 124.0 KB、`--occasions` 约 54.6 KB、`--settings` 约 51.8 KB、`--editor` 约 49.6 KB；顶层 `@container` 合计 178.6 KB、`@media` 36.3 KB。
- 源 SCSS 最大文件：`_base.scss` 268.5 KB、`polish.scss` 103.2 KB、`_today.scss` 86.5 KB、`review-workspace.scss` 85.0 KB、`workbench.scss` 49.7 KB、`_editor.scss` 47.3 KB、`_review.scss` 45.3 KB。

## 可回收量（估算）

| 项 | 估算 | 说明 |
|---|---:|---|
| 3 个死类规则 | 1,345 B | `lc-checkin--loading` 99 B、`lv-ai-thinking__cancel` 1,100 B、`protyle-content` 146 B |
| 重复声明体 | 理论 42.8 KB | 448 组同 body；跨选择器合并会改变层叠/特异性，实际安全回收预计 10–20 KB |
| 重复 `@container`/`@media` 头 | 48 组，头文本合计 185.5 KB | 合并同头块主要省头文本，预计 5–10 KB |
| 合计（保守） | **15–30 KB** | 仍距 640 KiB 约 100 KB |

## 方案

**A. 重定预算（建议先拍板）**：`HARD_BUDGET_BYTES` 调到 **820 KiB（839,680 B）**，保留只降不升棘轮，当前留 51 KB 余量。依据：`tests/release-assets.test.cjs:73-76` 已按 D-246 明确暂缓 CSS 体积限制、只报告不拦截；`css-hygiene` 仍硬断言 640 KiB，两条门禁矛盾。12.5–12.10 新增多表面与 390 响应式规则，640 KiB 是旧资产基线；gzip/brotli 仅 101/74 KB。

**B. 按表面拆 CSS（能真正回 640 KiB，工作量大）**：把 settings/review/occasions/editor/insights/archived 的 SCSS 移入对应动态 chunk，配置 `MiniCssExtractPlugin.chunkFilename: "[name].css"`，确认 SiYuan 动态 chunk 能加载 CSS；同步 `plugin.json publish.resources` 与 `check:release` 资产清单。预估移出约 305 KB，`index.css` 可降到约 480 KB；风险是首屏 FOUC 与 chunk 样式顺序。

**C. 安全清理（可立即做，但不够单独达标）**：删死类（-1.3 KB）+ 合并重复声明体（保守 -10–20 KB）+ 合并同头 at-rule（-5–10 KB）≈ -15–30 KB，仍超约 100 KB。

## 结论

超标是**单文件 CSS + 多表面/多断点规则**的结构性增长，不是单个分包或单段重复。仅清死类/去重无法回到 640 KiB；负责人已于 2026-12-10 拍板 **A 案：重定 820 KiB（839,680 B）**，并保留只降不升棘轮；12.10.1 后另立 B 案按表面拆 CSS（预计可移出约 305 KB）。本轮已把 `tests/css-hygiene.test.cjs:8` 与 `scripts/audit-cross-surface-consistency.cjs` 的体积口径统一到 820 KiB，未放松死类/重复规则/at-rule 检查。
