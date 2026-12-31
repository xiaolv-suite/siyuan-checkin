# 小驴打卡 v2026.12.71 发布说明

- 版本：`v2026.12.71`
- 日期：2026-12-31
- 承接小驴生态 CalVer（2026.12.x）；上一已发布版本为 `v2026.12.70`
- 变更说明：[docs/v2026.12.71-change-log.md](../v2026.12.71-change-log.md)

## 本版说明

`v2026.12.71` 为小驴打卡统一发版：同步 W5-B3 P3-2a–2g 将 55 个旧全局键迁入 canonical sharedSlots（P3-0 死清理已含于 12.70）；基于根仓冻结 master `4dd62d07` 执行 Stage B `sync-kit --emit-lock`（PR #101），`.lv-kit.lock.json`（generated=45）同步 `lv-notice-kit.ts` / `core/lv-doctor.ts` / `core/lv-shared-slots.ts` 与 6 个重建 chunk（ai-hub/ba-store/compass/compass-settings/daily/dock），无新增 public 文件名、`plugin.json` 未改（`publish.resources` 保持 23 项）；3 个 VM 夹具补 transpile `core/lv-shared-slots.ts` / `core/lv-runtime-v2.ts`（提交 `01c73ba6`）。不改用户 Markdown、预算 JSON 与本地存储格式；tracked `package.zip.sha256` 保持 v2026.12.70 官方 sidecar 等 Linux Release 回写。

## 产物

- 大小：以 `v2026.12.71` 标签触发的 tag CI `GitHub Release` 实际资产为准（本地 Windows 快照：`dist/index.js` 1,695,046 B raw / 521,129 B gzip、`dist/index.css` 702,336 B、`dist/kernel.js` 53,676 B、`dist/plugin.json` 2,629 B、`package.zip` 1,957,751 B / SHA-256 `3e90a5eb9fa040fd0a9e32cd3c59169126a7dcd010ca025ec29c8e3d06c99e45`）。
- SHA-256：以 `GitHub Release` 实际资产为准，发布后由后续回执 PR 回写 `package.zip.sha256`；本轮不改预算 JSON、基线或 sidecar，不预写未发布散列。

## 验证

- 版本文字门禁：`package.json`、`plugin.json`、`src/version.ts`、中英文 README、CHANGELOG 顶部条目与发布材料统一 `2026.12.71`。
- 构建与检查：`pnpm check`、`pnpm build`、`pnpm check:bundle`、全量 `pnpm test`、`pnpm test:mobile`、`CI=true pnpm run check:release`、`pnpm test:ecosystem:reliability`、`node tests/accessibility-audit.test.cjs`、`node tests/visual-qa.cjs`、`node tests/mobile-touch-main-action.cjs`、`node scripts/check-redlines.mjs` 由 PR CI 复核。
