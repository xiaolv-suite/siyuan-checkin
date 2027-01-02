# 小驴打卡 v2027.1.1 发布说明

- 版本：`v2027.1.1`
- 日期：2027-01-02
- 承接小驴生态 CalVer；上一已发布版本为 `v2027.1.0`
- 变更说明：[docs/v2027.1.1-change-log.md](../v2027.1.1-change-log.md)

## 本版说明

`v2027.1.1` 为小驴打卡收尾发版（PR #124–#128）：

- **T-W4-07 PR4 共享内核端点契约**（#125）：39 端点 / 4 nonKernel 共享契约封条（`subsetSha256`）+ 4.0 schema 字段级 diff 测试。
- **四原语第二批兼容读门禁**（#127）：`src/storage/compat-read-boundary.ts` 接入 `lv-boundary-schema`（`compatVersions` + 串行 `migrate`）：主档 `checkin-store` v2→v3、番茄诊断档案 `checkin-focus-diagnostics` v1→v2；真实历史快照 fixtures（4 份）+ 加载器回归测试；未知/未来版本 fail-closed 并隔离原文到 `checkin-store.quarantine.json` / `checkin-focus-diagnostics.quarantine.json`，未知诊断档案本会话不覆盖原文件。
- **kit PR2 投影同步**（#128）：同步根仓 #109 的 `lv-notice-kit`（host-readonly 收口）、`lv-kernel-mcp` / `lv-secret-host` / `ecosystem-bridge-kit`（日志环迁 `trimBoundedLogEntries`）、`tests/ecosystem-reliability/_helpers.cjs`、`.lv-kit.lock.json`（每仓 +28/-11）；根仓 `check-kit --lock` 8/8 全绿。
- **依赖与测试修复**（#124/#126）：`@playwright/test`/`playwright` 1.66.1、`postcss` 8.5.35、`webpack` 5.114.2；`postcss` 测试按声明依赖解析并补 devDependency；#62 由 #126 接替关闭。

不改用户 Markdown 与预算 JSON；发布后 `package.zip.sha256` 已按 Release 实际资产回写。

## 产物

- 大小：1,830,135 bytes（GitHub Release 实际资产，release id `507096106`，published `2027-01-02T01:07:53Z`）
- SHA-256：`d4a80ab05050e084b691cdd21de0f58acbf0f304b0160f9b56c7dc0cea7fbdfc`（`package.zip.sha256` 已按 Release 实际资产回写）
- `package.zip.sha256`：78 B / asset digest `4412d16a89faa0a9fae2e8c2cdde127d4ed0e097dd716869725bb51408c6af28`
- `release-provenance.json`：9,709 B / SHA-256 `1dbacb028ded4873ae656da6c86773a1d37ee9b27edb90016209b0bc5ec4aa1d`

## 验证

- 版本一致：`package.json`、`plugin.json`、`src/version.ts`、双语 README、`CHANGELOG.md`、`docs/CURRENT-STATUS.md` 与发布说明统一 `2027.1.1`。
- 门禁：`pnpm check`、`pnpm build`、`pnpm check:bundle`、全量 `pnpm test`、`pnpm test:mobile`、`CI=true pnpm run check:release`、`pnpm test:ecosystem:reliability`、`node scripts/check-redlines.mjs`、`bazaar-release-preflight`、`bazaar-check` 与 PR CI 复核。
