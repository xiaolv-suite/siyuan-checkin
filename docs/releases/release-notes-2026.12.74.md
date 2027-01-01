# 小驴打卡 v2026.12.74 发布说明

- 版本：`v2026.12.74`
- 日期：2027-01-01
- 承接小驴生态 CalVer（2026.12.x）；上一已发布版本为 `v2026.12.72`
- 变更说明：[docs/v2026.12.74-change-log.md](../v2026.12.74-change-log.md)

## 本版说明

`v2026.12.74` 为小驴打卡 WP2 共享 kit 收口统一发版（同步根仓 PR #90 / 本仓 PR #113）：
- 浅色 `--lvx-text-muted` 由 `#26262ea3` 加深至 `#26262eb0`（同步 `src/render/ui/lv-ui.{css,ts}` 与本地副本 `src/render/lv-ui-lite.ts:6`；canvas 4.48→5.23、surface 4.63→5.44、sunken 4.30→4.99；暗色不变）。
- `src/render/lv-notice-kit.ts` 7 处 `<12px` 字号统一抬至 `12px`。
- 根仓 `wp2-whitelist.json`（PR #91）已从 8 条清至仅剩 4 条已批准例外；8/8 仓 `wp2-gates` 0/0，打卡真浏览器 findings 36→18（0 回归）。

不改业务功能、用户 Markdown 与预算 JSON；发布后 `package.zip.sha256` 已按 Release 实际资产回写。

## 产物

- 大小：1,826,826 bytes（GitHub Release 实际资产，release id `506139216`，published `2027-01-01T04:53:21Z`）
- SHA-256：`091e3aa02fe40226d02514a2b1ea5a14f484c85903649b0f0e61889fff3a9832`（`package.zip.sha256` 已按 Release 实际资产回写）
- `package.zip.sha256`：78 B / asset digest `fe21c84c5c30340143206c2fab939b89061900cc77a5ab4e2ffa29f63e46831a`
- `release-provenance.json`：9,713 B / SHA-256 `7ae88802159685b05badb2fff18aac80e65e898260ecc30fa3698cd4856a7ca3`

## 验证

- 版本一致：`package.json`、`plugin.json`、`src/version.ts`、双语 README、`CHANGELOG.md`、`docs/CURRENT-STATUS.md` 与发布说明统一 `2026.12.74`。
- 门禁：`pnpm check`、`pnpm build`、`pnpm check:bundle`、全量 `pnpm test`、`pnpm test:mobile`、`CI=true pnpm run check:release`、`pnpm test:ecosystem:reliability`、`node scripts/check-redlines.mjs`、`bazaar-release-preflight`、`bazaar-check` 与 PR CI 复核。
