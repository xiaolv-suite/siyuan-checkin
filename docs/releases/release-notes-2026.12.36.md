# 小驴打卡 v2026.12.36 发布说明

- 版本：`v2026.12.36`
- 日期：2026-12-22
- 承接小驴生态统一 CalVer（2026.12.x）
- 变更说明：[docs/v2026.12.36-change-log.md](../v2026.12.36-change-log.md)

## 本版说明

共享底座批次 0 安全热修与危险确认初始焦点（小驴打卡）：危险确认弹窗初始焦点改为取消按钮（`src/render/notice.ts`），普通确认保持确认按钮；同步共享底座 vault/reconcile/块助手/罗盘/AI/通知中心与发布门禁；不改预算 JSON、CSS 硬上限（840 KiB）、本地存储格式与思源原文 Markdown。

## 产物

- `package.zip`（dist 根目录）
- 大小：1746844 bytes（本地 Windows 构建 2026-12-22 实测）
- SHA-256: `75331d4d5b9b6fd86b8a1d94c3dfdd06aeea3e417c37995cb3f9d03b16b7e1ea`（`package.zip.sha256` 与本文件均按本地构建回填）

> 口径说明：以上为本地 Windows 构建实测值；正式发布后以 GitHub Release 实际资产回填 `package.zip.sha256` 与本文件（Linux CI 资产因平台差异哈希可能不同，见 `tests/release-assets.test.cjs`）。

## 验证

- 版本文字门禁：`package.json`、`plugin.json`、`src/version.ts`、中英文 README、CHANGELOG 顶部条目与变更说明统一 `2026.12.36`。
- 构建与检查：`pnpm check`、`pnpm build`、`pnpm run check:bundle`、`pnpm run check:release`、`pnpm test` 与 `tests/mobile-dialog.test.cjs` 结果见发版记录。
