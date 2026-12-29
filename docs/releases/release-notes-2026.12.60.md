# 小驴打卡 v2026.12.60 发布说明

- 版本：`v2026.12.60`
- 日期：2026-12-29
- 承接小驴生态 CalVer（2026.12.x）；上一已发布版本为 `v2026.12.59`
- 变更说明：[docs/v2026.12.60-change-log.md](../v2026.12.60-change-log.md)

## 本版说明

`v2026.12.60` 为小驴打卡 Wave 2 统一发版：将约 450 KB 中英文 i18n 词库迁出主包为运行时按语种加载的 `i18n/zh_CN.json` / `i18n/en_US.json`，主包 gzip 由 656,109 B 降至 524,336 B；空 Today 页新增 3 个一键示例习惯（仅显式点击创建，失败回滚，已存在不重复创建）；卸载路径补对称 `onunload()`；同步 lv-kit 2026.12.60 共享底座 36 项、6 个 core 原语与 `check-redlines` 门禁；`src/lunar.ts` 与 `src/kernel-lunar.ts` 两份农历表改复用共享 `core/lv-lunar.ts`。`release.yml` 保持 `browser-mode: playwright` + `install-cjk-fonts: true`，不改用户 Markdown、预算 JSON 与本地存储格式。

## 产物

- `package.zip`（dist 根目录）
- 大小：1904719 bytes（GitHub Release 实际资产，release id 502708270 / `RE_kwDOVo4uJ84d9rgu`，2026-12-29 发布）
- SHA-256: `5b5c4d376e5355a584d0ad74a53098b4ceeb81c369f9c5a78642d01ac03856e2`（`package.zip.sha256` 与本文件均已按 Release 实际资产回填）

> 口径说明：以上为 GitHub Release 实际资产实测值；本地 Windows 构建快照为 1904719 B（字节数相同，以 Release 为准），`package.zip.sha256` 78 B asset digest `bf217108dee7095f29e0018beeb45f13f5bd9548349954370ff54627198f5c4d`；Release 另附 `dist/index.js` 1731682 B / asset digest `798cd4c1a35a4a6653ce718501c23bb16bb353cb37a898a0eaa10ee6034d7c4d`、`dist/index.css` 837739 B / asset digest `01df3048e3448741c15c86c69008a26793fba7478996368666078b421d8e28c1`、`plugin.json` 2465 B / asset digest `b6eaa9d556bb232a4a7da0f7eaa93db2c567163df31e5770177cfde5f58e597b` 与 `release-provenance.json` 8344 B / asset digest `ca6d8b80be4e1ba19731f1a18f63e9e336d2d520ec8ce4e49d2e6839f4290b6e`。

## 验证

- 版本文字门禁：`package.json`、`plugin.json`、`src/version.ts`、中英文 README、CHANGELOG 顶部条目与发布材料统一 `2026.12.60`。
- 构建与检查：`pnpm check`、`pnpm build`、`pnpm run check:bundle`、`pnpm run check:release`、完整 `pnpm test`、`node scripts/check-redlines.mjs`、集市离线预检与 devkit `bazaar-check`；PR CI 全绿后另行申请 `v2026.12.60` 打标授权。
