# 小驴打卡 v2026.12.70 发布说明

- 版本：`v2026.12.70`
- 日期：2026-12-31
- 承接小驴生态 CalVer（2026.12.x）；上一已发布版本为 `v2026.12.69`
- 变更说明：[docs/v2026.12.70-change-log.md](../v2026.12.70-change-log.md)

## 本版说明

`v2026.12.70` 为小驴打卡统一发版：基于根仓冻结 master `7bee932a` 执行 Stage B `sync-kit --emit-lock`（PR #98），`.lv-kit.lock.json`（generated=45）新增 `public/lv-kit-compass-daily.js` 共享分包（47,518 B raw / 17,056 B gzip）；同步 notice-kit #67 host bridge `extractAppendIds` 修复、P2 第四波 6 键迁入 sharedSlots 与 P3-0 死清理；测试夹具适配 daily 分包与 render/core shared-slots 模块。不改用户 Markdown、预算 JSON 与本地存储格式；tracked `package.zip.sha256` 保持 v2026.12.69 官方 sidecar 等 Linux Release 回写。

## 产物

- 大小：以 `v2026.12.70` 标签触发的 tag CI `GitHub Release` 实际资产为准（本地 Windows 快照：`dist/index.js` 1,691,784 B raw / 519,976 B gzip、`dist/index.css` 702,336 B、`dist/kernel.js` 53,676 B、`dist/plugin.json` 2,629 B、`package.zip` 1,946,089 B）。
- SHA-256：以 `GitHub Release` 实际资产为准，发布后由后续回执 PR 回写 `package.zip.sha256`；本轮不改预算 JSON、基线或 sidecar，不预写未发布散列。

## 验证

- 版本文字门禁：`package.json`、`plugin.json`、`src/version.ts`、中英文 README、CHANGELOG 顶部条目与发布材料统一 `2026.12.70`。
- 构建与检查：`pnpm check`、`pnpm build`、`pnpm check:bundle`、全量 `pnpm test`（242 文件）、`pnpm test:mobile`、`CI=true pnpm run check:release`、`pnpm test:ecosystem:reliability`（81/81）、`node tests/accessibility-audit.test.cjs`、`node tests/visual-qa.cjs`、`node tests/mobile-touch-main-action.cjs`、`node scripts/check-redlines.mjs` 由 PR CI 复核。
