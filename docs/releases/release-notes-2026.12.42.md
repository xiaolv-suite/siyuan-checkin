# 小驴打卡 v2026.12.42 发布说明

- 版本：`v2026.12.42`
- 日期：2026-12-25
- 承接小驴生态统一 CalVer（2026.12.x）
- 变更说明：[docs/v2026.12.42-change-log.md](../v2026.12.42-change-log.md)

## 本版说明

2026.12.42 维护补丁（8 仓统一）之打卡仓：修复 page-nav 按需分包失败/离线时覆盖更多页的问题（More 页不再依赖 page-nav 分包，菜单/入口在分包不可用时仍可用；保留其它页失败提示与重试）；不改用户 Markdown、预算 JSON、测试门禁、本地存储格式与思源原文 Markdown。

## 产物

- `package.zip`（dist 根目录）
- 大小：1749557 bytes（GitHub Release 实际资产，release id 496754125，2026-12-25 发布）
- SHA-256: `ecb394da9003a06971e613698f6d38a831ecb3de09883a24d7d388cf85a13a5b`（`package.zip.sha256` 与本文件均已按 Release 实际资产回填）

> 口径说明：以上为 GitHub Release 实际资产实测值；本地 Windows 构建快照为 1749557 B / SHA-256 `fc30a3ffe885f3f3b5144426b491988f27c5fa7af7af1cba9fbe97516097073d`（本地 Windows 字节数一致、哈希因平台差异不同、内容等价，见 `tests/release-assets.test.cjs`），`package.zip.sha256` 78 B asset digest `54be34d6ca14883bcecde12e8fda93eb781efb5be157c3207a4c5d178ef874a3`，Release 另附 `release-provenance.json` 8077 B / asset digest `68f7d1f58af26d301fe8313edf0dcbcd86f9486658a9664db4e0a6461155b528`；发行校验以 GitHub Release 实际资产与 tracked `package.zip.sha256` 为准。

## 验证

- 版本文字门禁：`package.json`、`plugin.json`、`src/version.ts`、中英文 README、CHANGELOG 顶部条目与变更说明统一 `2026.12.42`。
- 构建与检查：`tsc --noEmit`（等价 check）、`pnpm build`、`pnpm run check:bundle`、`pnpm run check:release`、全量测试结果见发版记录。
