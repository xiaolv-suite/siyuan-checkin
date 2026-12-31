# 小驴打卡 v2026.12.72 发布说明

- 版本：`v2026.12.72`
- 日期：2027-01-01
- 承接小驴生态 CalVer（2026.12.x）；上一已发布版本为 `v2026.12.71`
- 变更说明：[docs/v2026.12.72-change-log.md](../v2026.12.72-change-log.md)

## 本版说明

`v2026.12.72` 为小驴打卡统一发版：PR #104 移除 2 份冗余 i18n 别名副本并下调 `index.js` 棘轮至 525,000 B；PR #105/#107/#109 统一 `isImeComposing`、fetch 超时 abort、外链 `noopener` 与共享 `lv-ial`/`lv-http`；PR #106 同步 `ecosystem-reliability` 5 分片 + 薄 shim（lock generated=54）；PR #108 新增 `src/storage/sync-safe-hub.ts` 将非 L0 读写接入 `lvSyncSafePersist`；PR #110 收敛 `kernel-readonly` 与 `isKernel38Host` 薄壳。不改用户 Markdown 与本地存储格式；tracked `package.zip.sha256` 保持 v2026.12.71 官方 sidecar，待 Release 后回写。

## 产物

- 大小：1827295 bytes（本地 Windows TZ=UTC 候选构建；正式发行资产以 GitHub Release 为准）
- SHA-256: `8e20d9348fc4a8981de7bfdc9a488e8a3555f11f74e64de3389b776cb0960878`

> 口径说明：上述为本地候选快照，Release 发布后按 GitHub Release 实际资产与 `package.zip.sha256` 回写。

## 验证

- 版本文字门禁：`package.json`、`plugin.json`、`src/version.ts`、中英文 README、CHANGELOG 顶部条目与发布材料统一 `2026.12.72`。
- 构建与检查：`pnpm check`、`pnpm build`、`pnpm check:bundle`、全量 `pnpm test`、`pnpm test:mobile`、`CI=true pnpm run check:release`、`pnpm test:ecosystem:reliability`、`node scripts/check-redlines.mjs`、`bazaar-release-preflight`、`bazaar-check` 与 PR CI 复核。
