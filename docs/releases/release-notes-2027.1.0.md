# 小驴打卡 v2027.1.0 发布说明

- 版本：`v2027.1.0`
- 日期：2027-01-01
- 承接小驴生态 CalVer；上一已发布版本为 `v2026.12.75`
- 变更说明：[docs/v2027.1.0-change-log.md](../v2027.1.0-change-log.md)

## 本版说明

`v2027.1.0` 为小驴打卡 2027.1.0 统一发版（PR #119–#121 + 根仓 PR #98–#103）：
- **SQL 无 LIMIT 清零 + O6 strict**：`occasion-siyuan-sync.ts` 子块查询 `LIMIT 1`、`index.ts` reconcile 属性查询 `LIMIT 256`，根仓 O6 门禁切默认 strict 后打卡仓 0 命中。
- **四原语加固与首批接入**：同步 `lv-host-readonly` / `lv-window-bus` / `lv-bounded-log` / `lv-boundary-schema` 投影（`generated=54`）；微信读书密钥、AI 路由/密钥宿主与各文档写入口统一 `isHostReadOnly()`（新增 `hostReadOnlyBlocked` 提示）；AI 草稿历史与审计接入 `trimBoundedLogEntries`。
- **B8 桥接**：`ecosystem-bridge-kit` 写调用 `unknown` 不重复执行并默认串行。
- **红线基线**：`!important` / `position:fixed` 同步 6,697/138。

不改用户 Markdown 与预算 JSON；发布后 `package.zip.sha256` 已按 Release 实际资产回写。

## 产物

- 大小：1,827,726 bytes（GitHub Release 实际资产，release id `506660135`，published `2027-01-01T16:24:58Z`）
- SHA-256：`1812ce330ce4b2a1f964dff1458d843be646e4a3ad6eb7e96e410bc73f9f1dc3`（`package.zip.sha256` 已按 Release 实际资产回写）
- `package.zip.sha256`：78 B / asset digest `ecbf8d885e8b5400c9f42a1bd313a866486481cfc1002fcb5fd8d565a413029a`
- `release-provenance.json`：9,709 B / SHA-256 `16d3f3a69b8f484aafc16e3e4b96fabc5aa4162b9bc7549e9759c9de6acff7ef`

## 验证

- 版本一致：`package.json`、`plugin.json`、`src/version.ts`、双语 README、`CHANGELOG.md`、`docs/CURRENT-STATUS.md` 与发布说明统一 `2027.1.0`。
- 门禁：`pnpm check`、`pnpm build`、`pnpm check:bundle`、全量 `pnpm test`、`pnpm test:mobile`、`CI=true pnpm run check:release`、`pnpm test:ecosystem:reliability`、`node scripts/check-redlines.mjs`、`bazaar-release-preflight`、`bazaar-check` 与 PR CI 复核。
