# 小驴打卡 v2026.12.37 发布说明

- 版本：`v2026.12.37`
- 日期：2026-12-23
- 承接小驴生态统一 CalVer（2026.12.x）
- 变更说明：[docs/v2026.12.37-change-log.md](../v2026.12.37-change-log.md)

## 本版说明

共享 AI 安全修复、WP-11 legacy 清零与发布工作流同构（小驴打卡）：AI 安全修复 4 条（P2-4/5/6/7）、8 个 legacy 分包全清零（compass 主包 B-02/C-08 修复）、B-01 capture 安全修复、focus-trap parentNode 判重与 release.yml reusable-plugin-release 迁移；不改预算 JSON、CSS 硬上限（840 KiB）、本地存储格式与思源原文 Markdown。

## 产物

- `package.zip`（dist 根目录）
- 大小：1746816 bytes（本地 Windows 构建 2026-12-23 实测）
- SHA-256: `73ef2951421de1cef10cadb29dcc55f8890330884a46643149ef87f70ed7114e`（`package.zip.sha256` 与本文件均按本地构建回填）

> 口径说明：以上为本地 Windows 构建实测值；正式发布后以 GitHub Release 实际资产回填 `package.zip.sha256` 与本文件（Linux CI 资产因平台差异哈希可能不同，见 `tests/release-assets.test.cjs`）。

## 验证

- 版本文字门禁：`package.json`、`plugin.json`、`src/version.ts`、中英文 README、CHANGELOG 顶部条目与变更说明统一 `2026.12.37`。
- 构建与检查：`pnpm check`、`pnpm build`、`pnpm run check:bundle`、`pnpm run check:release`、`pnpm test` 结果见发版记录。
