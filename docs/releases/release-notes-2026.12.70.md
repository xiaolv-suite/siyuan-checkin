# 小驴打卡 v2026.12.70 发布说明

- 版本：`v2026.12.70`
- 日期：2026-12-31
- 承接小驴生态 CalVer（2026.12.x）；上一已发布版本为 `v2026.12.69`
- 变更说明：[docs/v2026.12.70-change-log.md](../v2026.12.70-change-log.md)

## 本版说明

`v2026.12.70` 为小驴打卡统一发版：基于根仓冻结 master `7bee932a` 执行 Stage B `sync-kit --emit-lock`（PR #98），`.lv-kit.lock.json`（generated=45）新增 `public/lv-kit-compass-daily.js` 共享分包（47,518 B raw / 17,056 B gzip）；同步 notice-kit #67 host bridge `extractAppendIds` 修复、P2 第四波 6 键迁入 sharedSlots 与 P3-0 死清理；测试夹具适配 daily 分包与 render/core shared-slots 模块。不改用户 Markdown、预算 JSON 与本地存储格式；发布后 `package.zip.sha256` 已按 Release 实际资产回写。

## 产物

- 大小：1946089 bytes（GitHub Release 实际资产，release id 505193575，published 2026-12-31T10:05:32Z）
- SHA-256: `27c244330b72330053fea10ad7ea65337016eef2070c9badd9e4cfaa041a7132`（`package.zip.sha256` 与本文件均已按 Release 实际资产回填）

> 口径说明：以上为 GitHub Release 实际资产实测值；`package.zip.sha256` 78 B asset digest `ef8d641c64f9994446a033f077d5a87ec0e61f0939506da11227bfa6a22a49b7`；Release 另附 `release-provenance.json` 10219 B / SHA-256 `8ddab9d4a414e3ef1d877c5e4415ffe3501fefa6193716c11838180226137b59`。

## 验证

- 版本文字门禁：`package.json`、`plugin.json`、`src/version.ts`、中英文 README、CHANGELOG 顶部条目与发布材料统一 `2026.12.70`。
- 构建与检查：`pnpm check`、`pnpm build`、`pnpm check:bundle`、全量 `pnpm test`（242 文件）、`pnpm test:mobile`、`CI=true pnpm run check:release`、`pnpm test:ecosystem:reliability`（81/81）、`node tests/accessibility-audit.test.cjs`、`node tests/visual-qa.cjs`、`node tests/mobile-touch-main-action.cjs`、`node scripts/check-redlines.mjs` 由 PR CI 复核；`v2026.12.70` 已由 tag CI 发布 GitHub Release（release id 505193575，published 2026-12-31T10:05:32Z）。
