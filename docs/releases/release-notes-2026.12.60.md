# 小驴打卡 v2026.12.60 发布说明

- 版本：`v2026.12.60`
- 日期：2026-12-29
- 承接小驴生态 CalVer（2026.12.x）；上一已发布版本为 `v2026.12.59`
- 变更说明：[docs/v2026.12.60-change-log.md](../v2026.12.60-change-log.md)

## 本版说明

`v2026.12.60` 为小驴打卡 Wave 2 统一发版：将约 450 KB 中英文 i18n 词库迁出主包为运行时按语种加载的 `i18n/zh_CN.json` / `i18n/en_US.json`，主包 gzip 由 656,109 B 降至 524,336 B；空 Today 页新增 3 个一键示例习惯（仅显式点击创建，失败回滚，已存在不重复创建）；卸载路径补对称 `onunload()`；同步 lv-kit 2026.12.60 共享底座 36 项、6 个 core 原语与 `check-redlines` 门禁；`src/lunar.ts` 与 `src/kernel-lunar.ts` 两份农历表改复用共享 `core/lv-lunar.ts`。`release.yml` 保持 `browser-mode: playwright` + `install-cjk-fonts: true`，不改用户 Markdown、预算 JSON 与本地存储格式。

## 产物

- `package.zip`（dist 根目录）
- 大小：以 GitHub Release 实际资产为准
- SHA-256：以 GitHub Release 实际资产及其 `package.zip.sha256` 侧车为准（本文件不写死 Windows 构建散列，发版后按 `v2026.12.60` tag CI Release 实际资产回写）

## 验证

- 版本文字门禁：`package.json`、`plugin.json`、`src/version.ts`、中英文 README、CHANGELOG 顶部条目与发布材料统一 `2026.12.60`。
- 构建与检查：`pnpm check`、`pnpm build`、`pnpm run check:bundle`、`pnpm run check:release`、完整 `pnpm test`、`node scripts/check-redlines.mjs`、集市离线预检与 devkit `bazaar-check`；PR CI 全绿后另行申请 `v2026.12.60` 打标授权。
