# 小驴打卡 v2026.12.69 发布说明

- 版本：`v2026.12.69`
- 日期：2026-12-31
- 承接小驴生态 CalVer（2026.12.x）；上一已发布版本为 `v2026.12.68`
- 变更说明：[docs/v2026.12.69-change-log.md](../v2026.12.69-change-log.md)

## 本版说明

`v2026.12.69` 为小驴打卡统一发版：同步根仓 `d993d1eb`（W5-B3 P1 canonical `sharedSlots` 注册表与旧 `__LV_*__` 双写兼容层；P2 三波旧全局迁移到 sharedSlots；#61 补投 `core/lv-runtime-v2.ts` 并重写跨目录相对 import）；Stage B 同步 `.lv-kit.lock.json`（generated=44）、`public/lv-kit-ai-hub.js`、7 个共享库与新增 `render/core/lv-runtime-v2.ts` / `render/core/lv-shared-slots.ts` 投影（PR #95）。不改用户 Markdown、预算 JSON 与本地存储格式；tracked `package.zip.sha256` 保持 v2026.12.68 官方 sidecar 等 Linux Release 回写。

## 产物

- 大小：以 `v2026.12.69` 标签触发的 tag CI `GitHub Release` 实际资产为准。
- SHA-256：以 `GitHub Release` 实际资产为准，发布后由后续回执 PR 回写 `package.zip.sha256`；本轮不改预算 JSON、基线或 sidecar，不预写未发布散列。

## 验证

- 版本文字门禁：`package.json`、`plugin.json`、`src/version.ts`、中英文 README、CHANGELOG 顶部条目与发布材料统一 `2026.12.69`。
- 构建与检查：`pnpm check`、`pnpm build`、`pnpm check:bundle`、全量 `pnpm test`、`pnpm test:mobile`、`CI=true pnpm run check:release`、`node scripts/check-redlines.mjs` 由 PR CI 复核。
