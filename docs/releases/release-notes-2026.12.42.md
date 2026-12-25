# 小驴打卡 v2026.12.42 发布说明

- 版本：`v2026.12.42`
- 日期：2026-12-25
- 承接小驴生态统一 CalVer（2026.12.x）
- 变更说明：[docs/v2026.12.42-change-log.md](../v2026.12.42-change-log.md)

## 本版说明

2026.12.42 维护补丁（8 仓统一）之打卡仓：修复 page-nav 按需分包失败/离线时覆盖更多页的问题（More 页不再依赖 page-nav 分包，菜单/入口在分包不可用时仍可用；保留其它页失败提示与重试）；不改用户 Markdown、预算 JSON、测试门禁、本地存储格式与思源原文 Markdown。

## 产物

- `package.zip`（dist 根目录）
- 大小：1749557 bytes（本地 Windows 构建 2026-12-25 实测）
- SHA-256: `fc30a3ffe885f3f3b5144426b491988f27c5fa7af7af1cba9fbe97516097073d`（`package.zip.sha256` 与本文件均按本地构建回填）

> 口径说明：以上为本地 Windows 构建实测值；正式发布后以 GitHub Release 实际资产回填 `package.zip.sha256` 与本文件（Linux CI 资产因平台差异哈希可能不同，见 `tests/release-assets.test.cjs`）。

## 验证

- 版本文字门禁：`package.json`、`plugin.json`、`src/version.ts`、中英文 README、CHANGELOG 顶部条目与变更说明统一 `2026.12.42`。
- 构建与检查：`tsc --noEmit`（等价 check）、`pnpm build`、`pnpm run check:bundle`、`pnpm run check:release`、全量测试结果见发版记录。
