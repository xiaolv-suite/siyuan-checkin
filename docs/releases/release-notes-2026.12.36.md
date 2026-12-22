# 小驴打卡 v2026.12.36 发布说明

- 版本：`v2026.12.36`
- 日期：2026-12-22
- 承接小驴生态统一 CalVer（2026.12.x）
- 变更说明：[docs/v2026.12.36-change-log.md](../v2026.12.36-change-log.md)

## 本版说明

共享底座批次 0 安全热修与危险确认初始焦点（小驴打卡）：危险确认弹窗初始焦点改为取消按钮（`src/render/notice.ts`），普通确认保持确认按钮；同步共享底座 vault/reconcile/块助手/罗盘/AI/通知中心与发布门禁；不改预算 JSON、CSS 硬上限（840 KiB）、本地存储格式与思源原文 Markdown。

## 产物

- `package.zip`（dist 根目录）
- 大小：1746844 bytes（GitHub Actions Linux 实测，与本地 Windows 快照同字节数；Release id 493095347）
- SHA-256: `b0ab03832d21f037f8396657812a7585bee5f9618cf82c911a49bde6642c661e`（Release 实际资产，`package.zip.sha256` 与本文件均按此回填）

- Release 实际构建（GitHub Actions Linux，v2026.12.36 tag CI，Release id 493095347）：package.zip 1746844 B / SHA-256 `b0ab03832d21f037f8396657812a7585bee5f9618cf82c911a49bde6642c661e`；`package.zip.sha256` 已按 Release 实际资产回填，发行校验以 GitHub Release 实际资产为准（上表为本地 Windows 快照，字节数相同、哈希不同、内容等价）。

> 口径说明：以上为 v2026.12.36 tag CI（Linux）Release 实际资产实测值，已回填 `package.zip.sha256` 与本文件；本地 Windows 构建（2026-12-22，SHA-256 `75331d4d5b9b6fd86b8a1d94c3dfdd06aeea3e417c37995cb3f9d03b16b7e1ea`）字节数相同、哈希不同、内容等价；Linux CI/Release 资产字节因平台差异哈希不同，正式发布后以 GitHub Release 实际资产回填 `package.zip.sha256` 与本文件（CI 上只校验 dist 版本并跳过摘要比对，见 `tests/release-assets.test.cjs`）。

## 验证

- 版本文字门禁：`package.json`、`plugin.json`、`src/version.ts`、中英文 README、CHANGELOG 顶部条目与变更说明统一 `2026.12.36`。
- 构建与检查：`pnpm check`、`pnpm build`、`pnpm run check:bundle`、`pnpm run check:release`、`pnpm test` 与 `tests/mobile-dialog.test.cjs` 结果见发版记录。
