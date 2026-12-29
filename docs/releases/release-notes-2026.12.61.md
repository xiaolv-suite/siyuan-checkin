# 小驴打卡 v2026.12.61 发布说明

- 版本：`v2026.12.61`
- 日期：2026-12-30
- 承接小驴生态 CalVer（2026.12.x）；上一已发布版本为 `v2026.12.60`
- 变更说明：[docs/v2026.12.61-change-log.md](../v2026.12.61-change-log.md)

## 本版说明

`v2026.12.61` 为小驴打卡 Wave 3 统一发版：`dist/index.css` 由 837,739 B 压降至 701,460 B（<740 KB 预算帽），表面样式进入懒加载 chunk 并彻底退役 `--lqNN` 别名；`bindSettings` 2.4K 行迁入 `settings-view.chunk.js`（主包 gzip 507,780 B）；`reminders.ts` 补 `timeZone` 语义（跨午夜/DST 与 snooze 当日语义）；同步 Wave 3 Stage B lv-kit 42 项 lock、`check-redlines.mjs` 与 `important-baseline.json`（`!important 1177/1177`）。`release.yml` 保持 `browser-mode: playwright` + `install-cjk-fonts: true`，不改用户 Markdown、预算 JSON、本地存储格式与 tracked `package.zip.sha256`。

## 产物

- `package.zip`（dist 根目录）与 `package.zip.sha256` sidecar；大小与 SHA-256 以 GitHub Release 实际资产 / `package.zip.sha256` 为准（发布说明不写死 Windows 构建散列）。

## 验证

- 版本文字门禁：`package.json`、`plugin.json`、`src/version.ts`、中英文 README、CHANGELOG 顶部条目与发布材料统一 `2026.12.61`。
- 构建与检查：`pnpm check`、`pnpm build`、`pnpm run check:bundle`、`pnpm run check:release`、完整 `pnpm test`、`node scripts/check-redlines.mjs`、`suite.mjs check-kit checkin`、集市离线预检与 devkit `bazaar-check` 通过；PR CI 全绿后另行申请 `v2026.12.61` 打标授权。
