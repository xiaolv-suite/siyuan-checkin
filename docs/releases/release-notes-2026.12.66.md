# 小驴打卡 v2026.12.66 发布说明

- 版本：`v2026.12.66`
- 日期：2026-12-30
- 承接小驴生态 CalVer（2026.12.x）；上一已发布版本为 `v2026.12.65`
- 变更说明：[docs/v2026.12.66-change-log.md](../v2026.12.66-change-log.md)

## 本版说明

`v2026.12.66` 为小驴打卡统一发版：接入共享微核 shim 金丝雀（`lv-kit-shim.ts` / `wave4-canary-shim.ts` + 外置 `public/lv-kit-runtime.js`），onload 接入 `initWave4CanaryShim`、卸载接入 `disposeWave4CanaryShim` 并加 6 项金丝雀测试；同步根仓 `88387c20`（PR #45 / T-W4-08）Stage B 的 `public/lv-kit-compass-settings.js`（8 仓 SLA 反馈闭环、4 类 Bug 模板直达、0-Key/0-正文脱敏、390×844 移动适配与对比度修复）。不改用户 Markdown、预算 JSON 与本地存储格式；发布后 `package.zip.sha256` 已按 Release 实际资产回写。

## 产物

- 大小：1928444 bytes（GitHub Release 实际资产，release id 504113172，published 2026-12-30T15:17:08Z）
- SHA-256: `0dc0939152a0955e2746eb38a5ad0452cbcab0fa700a61f919719778aeee2473`（`package.zip.sha256` 与本文件均已按 Release 实际资产回填）

> 口径说明：以上为 GitHub Release 实际资产实测值；`package.zip.sha256` 78 B asset digest `59a390b582304666b480c7e56bce8bdf87804a5f2033ad81542d4863b0684e57`；Release 另附 `release-provenance.json` 9948 B / SHA-256 `ec0c97ffcd990b3287bf7c65bcb651fd984ef7de532493cb950bcdaca870f899`。

## 验证

- 版本文字门禁：`package.json`、`plugin.json`、`src/version.ts`、中英文 README、CHANGELOG 顶部条目与发布材料统一 `2026.12.66`。
- 构建与检查：`pnpm check`、`pnpm build`、`pnpm check:bundle`、全量 `pnpm test`、`pnpm test:mobile`、`CI=true pnpm run check:release`、`node scripts/check-redlines.mjs` 由 PR CI 复核；`v2026.12.66` 已由 tag CI 发布 GitHub Release（release id 504113172，published 2026-12-30T15:17:08Z）。
