# 小驴打卡 v2026.12.75 发布说明

- 版本：`v2026.12.75`
- 日期：2027-01-01
- 承接小驴生态 CalVer（2026.12.x）；上一已发布版本为 `v2026.12.74`
- 变更说明：[docs/v2026.12.75-change-log.md](../v2026.12.75-change-log.md)

## 本版说明

`v2026.12.75` 为小驴打卡数据安全与边界修复统一发版（PR #116 + 根仓 PR #94/#95）：
- **B1**：共享 `lv-sync-safe-persist.ts` 增加卸载前冲刷与 60s `maxSyncingMs` 看门狗；打卡 `sync-safe-hub.ts` 新增 `disposeAsync()`，并在 `onunload` 拆除预算内等待冲刷。
- **B4**：`src/features/weread-secret.ts` 迁入 `lv-secret-host` 共享锁写入入口（锁内回读合并，保留只读/非管理员/超时/`readOnlyFallback` 语义）。
- **B5**：`readBindingBlocks` 与全量复扫新发现的 `ingestYeguif` pending 回查改为每批 `<=50` 并显式 `LIMIT 50`（任一分片失败 fail-closed 不清 pending）。
- **同波次生态修复**：`lv-http` 错误体超时（B9）、`lv-batch-write` 去硬编码/告警/摘要去重（B10）、`lv-diary-envelope` patch 保护（B11），以及根仓 O6 SQL 无 LIMIT 静态门禁（默认 warn + strict 开关）与 O2 废弃文档清理。

不改用户 Markdown 与预算 JSON；tracked `package.zip.sha256` 保持 `v2026.12.74` 官方 sidecar，发布后按 Release 实际资产回写。

## 产物

- 正式发行资产大小与 SHA-256 以 `v2026.12.75` tag CI GitHub Release 及其 `package.zip.sha256` 为准。

## 验证

- 版本一致：`package.json`、`plugin.json`、`src/version.ts`、双语 README、`CHANGELOG.md`、`docs/CURRENT-STATUS.md` 与发布说明统一 `2026.12.75`。
- 门禁：`pnpm check`、`pnpm build`、`pnpm check:bundle`、全量 `pnpm test`、`pnpm test:mobile`、`CI=true pnpm run check:release`、`pnpm test:ecosystem:reliability`、`node scripts/check-redlines.mjs`、`bazaar-release-preflight`、`bazaar-check` 与 PR CI 复核。
