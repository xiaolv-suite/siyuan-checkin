# 小驴打卡 v2026.12.71 发布说明

- 版本：`v2026.12.71`
- 日期：2026-12-31
- 承接小驴生态 CalVer（2026.12.x）；上一已发布版本为 `v2026.12.70`
- 变更说明：[docs/v2026.12.71-change-log.md](../v2026.12.71-change-log.md)

## 本版说明

`v2026.12.71` 为小驴打卡统一发版：同步 W5-B3 P3-2a–2g 将 55 个旧全局键迁入 canonical sharedSlots（P3-0 死清理已含于 12.70）；基于根仓冻结 master `4dd62d07` 执行 Stage B `sync-kit --emit-lock`（PR #101），`.lv-kit.lock.json`（generated=45）同步 `lv-notice-kit.ts` / `core/lv-doctor.ts` / `core/lv-shared-slots.ts` 与 6 个重建 chunk（ai-hub/ba-store/compass/compass-settings/daily/dock），无新增 public 文件名、`plugin.json` 未改（`publish.resources` 保持 23 项）；3 个 VM 夹具补 transpile `core/lv-shared-slots.ts` / `core/lv-runtime-v2.ts`（提交 `01c73ba6`）。不改用户 Markdown、预算 JSON 与本地存储格式；发布后 `package.zip.sha256` 已按 Release 实际资产回写。

## 产物

- 大小：1957748 bytes（GitHub Release 实际资产，release id 505426250，published 2026-12-31T13:57:47Z）
- SHA-256: `49bb92900dbeaaf1627da00d2e68f619c260af69ae2669e3d903186bb47cd017`（`package.zip.sha256` 与本文件均已按 Release 实际资产回填）

> 口径说明：以上为 GitHub Release 实际资产实测值；`package.zip.sha256` 78 B asset digest `1a5380e187eb1435b17b193fb4bf07b4bdd0d7e6c64b737e8e40eb3cf9fb4540`；Release 另附 `release-provenance.json` 10221 B / SHA-256 `4cf3c5b909246bf86ec94aedcf8ce891d8694642ca3e08a36e268715110db10d`。

## 验证

- 版本文字门禁：`package.json`、`plugin.json`、`src/version.ts`、中英文 README、CHANGELOG 顶部条目与发布材料统一 `2026.12.71`。
- 构建与检查：`pnpm check`、`pnpm build`、`pnpm check:bundle`、全量 `pnpm test`、`pnpm test:mobile`、`CI=true pnpm run check:release`、`pnpm test:ecosystem:reliability`、`node tests/accessibility-audit.test.cjs`、`node tests/visual-qa.cjs`、`node tests/mobile-touch-main-action.cjs`、`node scripts/check-redlines.mjs` 由 PR CI 复核；`v2026.12.71` 已由 tag CI 发布 GitHub Release（release id 505426250，published 2026-12-31T13:57:47Z）。
