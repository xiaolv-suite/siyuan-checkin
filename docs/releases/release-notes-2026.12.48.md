# 小驴打卡 v2026.12.48 发布说明

- 版本：`v2026.12.48`
- 日期：2026-12-27
- 承接小驴生态统一 CalVer（2026.12.x）
- 变更说明：[docs/v2026.12.48-change-log.md](../v2026.12.48-change-log.md)

## 本版说明

2026.12.48 统一发版之打卡仓：完成 UI 现代化缩范围试点（弹窗动效 0.18s/末态 transform:none 去 forwards、等价重复规则清理、暗色/异色回退与错名 destructive 语义令牌收口、清理冗余 blur(2px)）与移动端实拍小修（新建打卡项底栏排版、浅色专注按钮对比度），并同步 lv-kit T0（document 实时 getDoc 瘦身与内核 MCP 封装）；不改用户 Markdown、预算 JSON、门禁测试与本地存储格式。

## 产物

- `package.zip`（dist 根目录）
- 大小：1755904 bytes（本地 Windows 构建 2026-12-27 实测）
- SHA-256: `4b3b356d82e08e84271d138f44a398cd66d1965ff51af060312dd9c0a2f3b311`（`package.zip.sha256` 与本文件均按本地构建回填）

> 口径说明：以上为本地 Windows 构建实测值；正式发布后以 GitHub Release 实际资产回填 `package.zip.sha256` 与本文件（Linux CI 资产因平台差异哈希可能不同，见 `tests/release-assets.test.cjs`）。

## 验证

- 版本文字门禁：`package.json`、`plugin.json`、`src/version.ts`、中英文 README、CHANGELOG 顶部条目与变更说明统一 `2026.12.48`。
- 构建与检查：`tsc --noEmit`（等价 check）、`pnpm build`、`pnpm run check:bundle`、`pnpm run check:release`、全量测试结果见发版记录。
