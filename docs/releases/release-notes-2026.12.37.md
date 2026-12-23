# 小驴打卡 v2026.12.37 发布说明

- 版本：`v2026.12.37`
- 日期：2026-12-23
- 承接小驴生态统一 CalVer（2026.12.x）
- 变更说明：[docs/v2026.12.37-change-log.md](../v2026.12.37-change-log.md)

## 本版说明

共享 AI 安全修复、WP-11 legacy 清零与发布工作流同构（小驴打卡）：AI 安全修复 4 条（P2-4/5/6/7）、8 个 legacy 分包全清零（compass 主包 B-02/C-08 修复）、B-01 capture 安全修复、focus-trap parentNode 判重与 release.yml reusable-plugin-release 迁移；不改预算 JSON、CSS 硬上限（840 KiB）、本地存储格式与思源原文 Markdown。

## 产物

- `package.zip`（dist 根目录）
- 大小：1746816 bytes（GitHub Actions Linux 实测，与本地 Windows 快照同字节数；Release id 494518866）
- SHA-256: `4dd0a7fb9219ee4a0790036941e8f2f7fe48f104b54b564a048182d579ffa8b1`（Release 实际资产，`package.zip.sha256` 与本文件均按此回填）

- Release 实际构建（GitHub Actions Linux，v2026.12.37 tag CI，Release id 494518866）：package.zip 1746816 B / SHA-256 `4dd0a7fb9219ee4a0790036941e8f2f7fe48f104b54b564a048182d579ffa8b1`；`package.zip.sha256` 已按 Release 实际资产回填，发行校验以 GitHub Release 实际资产为准（上表为本地 Windows 快照，字节数相同、哈希不同，内容等价）。

> 口径说明：以上为 v2026.12.37 tag CI（Linux）Release 实际资产实测值，已回填 `package.zip.sha256` 与本文件；本地 Windows 构建（2026-12-23，SHA-256 `73ef2951421de1cef10cadb29dcc55f8890330884a46643149ef87f70ed7114e`）字节数相同、哈希不同、内容等价；Linux CI/Release 资产字节因平台差异哈希不同，正式发布后以 GitHub Release 实际资产回填 `package.zip.sha256` 与本文件（CI 上只校验 dist 版本并跳过摘要比对，见 `tests/release-assets.test.cjs`）。

## 验证

- 版本文字门禁：`package.json`、`plugin.json`、`src/version.ts`、中英文 README、CHANGELOG 顶部条目与变更说明统一 `2026.12.37`。
- 构建与检查：`pnpm check`、`pnpm build`、`pnpm run check:bundle`、`pnpm run check:release`、`pnpm test` 结果见发版记录。
