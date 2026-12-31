# 小驴打卡 v2026.12.69 发布说明

- 版本：`v2026.12.69`
- 日期：2026-12-31
- 承接小驴生态 CalVer（2026.12.x）；上一已发布版本为 `v2026.12.68`
- 变更说明：[docs/v2026.12.69-change-log.md](../v2026.12.69-change-log.md)

## 本版说明

`v2026.12.69` 为小驴打卡统一发版：同步根仓 `d993d1eb`（W5-B3 P1 canonical `sharedSlots` 注册表与旧 `__LV_*__` 双写兼容层；P2 三波旧全局迁移到 sharedSlots；#61 补投 `core/lv-runtime-v2.ts` 并重写跨目录相对 import）；Stage B 同步 `.lv-kit.lock.json`（generated=44）、`public/lv-kit-ai-hub.js`、7 个共享库与新增 `render/core/lv-runtime-v2.ts` / `render/core/lv-shared-slots.ts` 投影（PR #95）。不改用户 Markdown、预算 JSON 与本地存储格式；发布后 `package.zip.sha256` 已按 Release 实际资产回写。

## 产物

- 大小：1939565 bytes（GitHub Release 实际资产，release id 504798159，published 2026-12-31T02:13:05Z）
- SHA-256: `0c51349810721717bc6e124b221681ee07ff7132b6b0666a6efdfc214ea90ec6`（`package.zip.sha256` 与本文件均已按 Release 实际资产回填）

> 口径说明：以上为 GitHub Release 实际资产实测值；`package.zip.sha256` 78 B asset digest `edfa0515cc3eedc4245b708c6d767ad9fb8ddbf12b8bfb19a883ffd5ab6492b0`；Release 另附 `release-provenance.json` 9948 B / SHA-256 `17748ff154f0ff6cdfffe9256caeb1928b9ac46ea56ff6e480eb6fcfa788de81`。

## 验证

- 版本文字门禁：`package.json`、`plugin.json`、`src/version.ts`、中英文 README、CHANGELOG 顶部条目与发布材料统一 `2026.12.69`。
- 构建与检查：`pnpm check`、`pnpm build`、`pnpm check:bundle`、全量 `pnpm test`、`pnpm test:mobile`、`CI=true pnpm run check:release`、`node scripts/check-redlines.mjs` 由 PR CI 复核；`v2026.12.69` 已由 tag CI 发布 GitHub Release（release id 504798159，published 2026-12-31T02:13:05Z）。
