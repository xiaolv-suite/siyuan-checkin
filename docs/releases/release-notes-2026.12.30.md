# 小驴打卡 v2026.12.30 发布说明

- 版本：`v2026.12.30`
- 日期：2026-12-20
- 承接小驴生态统一 CalVer（2026.12.x）
- 变更说明：[docs/v2026.12.30-change-log.md](../v2026.12.30-change-log.md)

## 本版说明

八插件整体 UI 走查修复：今日进度口径统一（打卡-01）、今日首屏收敛为概览+重点两层（打卡-02）、全仓字号地板 ≥12px（打卡-03）、概览卡标签单行短文案（打卡-04）、390 重点层重要日子条压成单行、今日页三处折叠 summary 补齐 44px 触控（空态保留原生 list-item 指示器）、移除罗盘快捷浮层全局颜色覆盖；共享 lv-kit B 方案浮层按钮/控件重做与移动/粗指针 44px 热区补齐。不改思源原文 Markdown 与本地存储格式。

## 产物

- `package.zip`（dist 根目录）
- 大小：1728407 bytes（GitHub Actions Linux 实测，与本地 Windows 快照同字节数）
- SHA-256: `493f35e253dbfca4e00ce7099bb9ee2bc67dd8242d2019f59ea84e98e6066a75`（Release 实际资产，`package.zip.sha256` 与本文件均按此回填）

- Release 实际构建（GitHub Actions Linux，v2026.12.30 tag CI）：package.zip 1728407 B / SHA-256 `493f35e253dbfca4e00ce7099bb9ee2bc67dd8242d2019f59ea84e98e6066a75`；`package.zip.sha256` 已按 Release 实际资产回填，发行校验以 GitHub Release 实际资产为准（上表为本地 Windows 快照，字节数相同、哈希不同、内容等价）。

> 口径说明：以上为 v2026.12.30 tag CI（Linux）Release 实际资产实测值，已回填 `package.zip.sha256` 与本文件；本地 Windows 构建（2026-12-20，SHA-256 `371797fd6b880547418c079a5b6eb0d69ad5e4c1a72e9909e4296ca28fdf8d57`）字节数相同、哈希不同、内容等价；Linux CI/Release 资产字节因平台差异哈希不同，正式发布后以 GitHub Release 实际资产回填 `package.zip.sha256` 与本文件（CI 上只校验 dist 版本并跳过摘要比对，见 `tests/release-assets.test.cjs`）。

## 验证

- 版本文字门禁：`package.json`、`plugin.json`、`src/version.ts`、中英文 README、CHANGELOG 顶部条目与变更说明统一 `2026.12.30`。
- 构建与检查：`pnpm check`、`pnpm build`、`pnpm run check:bundle`、`pnpm run check:release` 与测试结果见发版记录。
