# 小驴打卡 v2026.12.68 发布说明

- 版本：`v2026.12.68`
- 日期：2026-12-31
- 承接小驴生态 CalVer（2026.12.x）；上一已发布版本为 `v2026.12.67`
- 变更说明：[docs/v2026.12.68-change-log.md](../v2026.12.68-change-log.md)

## 本版说明

`v2026.12.68` 为小驴打卡统一发版：同步根仓 `526bf5dc`（W5-B3 P0 8 个 `public/lv-kit-*.js` 改外层 IIFE 去 `__LV_KIT_CHUNK_EXPORT__` 全局泄漏；#53 Doctor 结果卡片浅深主题对比度修复；`lv-notice-kit.ts` 顶栏哨兵 `__LV_NONE__` / `__LV_ABSENT__` 改名）；Stage B 同步 `.lv-kit.lock.json`、8 个分包与 notice-kit 投影（PR #92）。不改用户 Markdown、预算 JSON 与本地存储格式；发布后 `package.zip.sha256` 已按 Release 实际资产回写。

## 产物

- 大小：1930051 bytes（GitHub Release 实际资产，release id 504534650，published 2026-12-30T21:22:21Z）
- SHA-256: `5a86e252bc852448c469d047afa606db60cda241e28a2e212089e099fdd3940c`（`package.zip.sha256` 与本文件均已按 Release 实际资产回填）

> 口径说明：以上为 GitHub Release 实际资产实测值；`package.zip.sha256` 78 B asset digest `18db8d738b0e342da460772c75869a6ee0bbd02481f8b05174a023d6e206faf3`；Release 另附 `release-provenance.json` 9948 B / SHA-256 `467398a93bc8958bf6f6095e6c59cde64e2e663a3b9ead2ea7101787d749dc40`。

## 验证

- 版本文字门禁：`package.json`、`plugin.json`、`src/version.ts`、中英文 README、CHANGELOG 顶部条目与发布材料统一 `2026.12.68`。
- 构建与检查：`pnpm check`、`pnpm build`、`pnpm check:bundle`、全量 `pnpm test`、`pnpm test:mobile`、`CI=true pnpm run check:release`、`node scripts/check-redlines.mjs` 由 PR CI 复核；`v2026.12.68` 已由 tag CI 发布 GitHub Release（release id 504534650，published 2026-12-30T21:22:21Z）。
