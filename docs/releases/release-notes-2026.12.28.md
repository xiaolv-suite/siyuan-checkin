# 小驴打卡 v2026.12.28 发布说明

- 版本：`v2026.12.28`
- 日期：2026-12-18
- 承接小驴生态统一 CalVer（2026.12.x）
- 变更说明：[docs/v2026.12.28-change-log.md](../v2026.12.28-change-log.md)

## 本版说明

本版不新增功能：同步共享 lv-kit 本轮 K-01（通知套件零行为瘦身）与 K-02（罗盘拆出 `lv-kit-capture.js` 懒分包，备份/恢复族并入 `lv-kit-vault.js`）；`plugin.json publish.resources` 已登记 `lv-kit-capture.js`；不改思源原文 Markdown 与本地存储格式，阶段 1 项按 cut line 顺延。

## 产物

- `package.zip`（dist 根目录）
- 大小：1732286 bytes
- SHA-256: `fdd7825f52305c593f94fd44a5ad11c89fe3c8a291d07a13936555c7108a214c`

> 口径说明：以上为本轮 `v2026.12.28` 本地 Windows 构建实测值，已回填 `package.zip.sha256` 与 `docs/v2026.12.28-change-log.md`；Linux CI/Release 构建 zip 字节因平台差异哈希可能不同，Release 后以 Release 实际资产为准，CI 上只校验 dist 版本并跳过摘要比对（见 `tests/release-assets.test.cjs`）。

## 验证

- 版本文字门禁：`package.json`、`plugin.json`、`src/version.ts`、中英文 README、CHANGELOG 顶部条目与变更说明统一 `2026.12.28`。
- 构建与检查：`pnpm check`、`pnpm build`、`pnpm run check:bundle`、`pnpm run check:release` 与测试结果见发版记录。
