# 当前状态与开放待办指针

## v2027.1.1 发布记录（已发布 GitHub Release id `507096106`）

- 源码版本：`2027.1.1`（已发布 GitHub Release id `507096106`，published `2027-01-02T01:07:53Z`）。
- 变更范围：收尾版（PR #124–#128）：T-W4-07 PR4 共享内核端点契约（#125）；四原语第二批兼容读门禁（#127：主档 v2→v3 / 番茄诊断 v1→v2，历史真快照 + 未知/未来版本 fail-closed 隔离）；根仓 #109 kit PR2 投影同步（#128，6 文件 +28/-11，lock 同步）；依赖升级与 postcss 测试修复（#124/#126）。不改用户 Markdown、预算 JSON、pins/tag；`package.zip.sha256` 已按 Release 实际资产回写（78 B，asset digest `4412d16a89faa0a9fae2e8c2cdde127d4ed0e097dd716869725bb51408c6af28`）。
- Release 实际资产（2027-01-02，v2027.1.1 tag CI Linux，release id `507096106`，published `2027-01-02T01:07:53Z`）：`package.zip` 1,830,135 B / SHA-256 `d4a80ab05050e084b691cdd21de0f58acbf0f304b0160f9b56c7dc0cea7fbdfc`；`package.zip.sha256` 已按 Release 实际资产回写（78 B asset digest `4412d16a89faa0a9fae2e8c2cdde127d4ed0e097dd716869725bb51408c6af28`）；Release 另含 `release-provenance.json` 9,709 B / SHA-256 `1dbacb028ded4873ae656da6c86773a1d37ee9b27edb90016209b0bc5ec4aa1d`。
- 验证口径：`pnpm check`、`pnpm build`、`pnpm check:bundle`、全量 `pnpm test`（250 个测试文件）、`pnpm test:mobile`、`CI=true pnpm run check:release`、`pnpm test:ecosystem:reliability`、`node scripts/check-redlines.mjs`、`bazaar-release-preflight`、`bazaar-check` 与 PR CI 复核；制品与散列以 `v2027.1.1` tag CI Release 实际资产为准。

## v2027.1.0 发布记录（已发布 GitHub Release id `506660135`）

- 源码版本：`2027.1.0`（已发布 GitHub Release id `506660135`，published `2027-01-01T16:24:58Z`）。
- 变更范围：PR #119–#121（根仓 PR #98–#103）：同步 2027.1.0 lv-kit 投影（`lv-host-readonly` / `lv-window-bus` / `lv-bounded-log` / `lv-boundary-schema` 四原语加固 + `ecosystem-bridge-kit` B8 写调用 `unknown` fail-closed 与默认串行），`.lv-kit.lock.json` `generated=54`；`occasion-siyuan-sync.ts` 子块查询 `LIMIT 1`、`index.ts` reconcile 属性查询 `LIMIT 256`（O6 默认 strict 0 命中）；`weread-secret` / `lv-ai-router` / `lv-secret-host` / `lifelog-reconcile` / `bind-editor` / `settings-bind` / `index.ts` 文档写入口统一 `isHostReadOnly()`；`ai-draft-governance.ts` 与 `model.ts` 接入 `trimBoundedLogEntries`；`!important` 基线 6,697/138。不改用户 Markdown 与预算 JSON；`package.zip.sha256` 已按 Release 实际资产回写（78 B，asset digest `ecbf8d885e8b5400c9f42a1bd313a866486481cfc1002fcb5fd8d565a413029a`）。
- Release 实际资产（2027-01-01，v2027.1.0 tag CI Linux，release id `506660135`，published `2027-01-01T16:24:58Z`）：`package.zip` 1,827,726 B / SHA-256 `1812ce330ce4b2a1f964dff1458d843be646e4a3ad6eb7e96e410bc73f9f1dc3`；`package.zip.sha256` 已按 Release 实际资产回写（78 B asset digest `ecbf8d885e8b5400c9f42a1bd313a866486481cfc1002fcb5fd8d565a413029a`）；Release 另含 `release-provenance.json` 9,709 B / SHA-256 `16d3f3a69b8f484aafc16e3e4b96fabc5aa4162b9bc7549e9759c9de6acff7ef`。
- 验证口径：`pnpm check`、`pnpm build`、`pnpm check:bundle`、全量 `pnpm test`、`pnpm test:mobile`、`CI=true pnpm run check:release`、`pnpm test:ecosystem:reliability`、`node scripts/check-redlines.mjs`、`bazaar-release-preflight`、`bazaar-check` 与 PR CI 复核；制品与散列以 `v2027.1.0` tag CI Release 实际资产为准。

## v2026.12.75 发布记录（已发布 GitHub Release id `506320206`）

- 源码版本：`2026.12.75`（已发布 GitHub Release id `506320206`，published `2027-01-01T09:36:09Z`）。
- 变更范围：PR #116（根仓 PR #94/#95）：同步 `lv-sync-safe-persist.ts`（B1 `disposeAsync` + 60s 看门狗）、`lv-http.ts`（B9 错误体超时）、`lv-batch-write.ts`（B10 文案/告警/摘要去重），`.lv-kit.lock.json` `generated=54`；打卡 `sync-safe-hub.ts` 与 `onunload` 接入卸载前冲刷（B1）；`weread-secret.ts` 迁入 `lv-secret-host` 共享锁（B4）；`readBindingBlocks` 与 `ingestYeguif` pending 回查改 `<=50` 分片 + 显式 `LIMIT 50`（B5）。不改用户 Markdown 与预算 JSON；`package.zip.sha256` 已按 Release 实际资产回写（78 B，asset digest `500ec60d1c9df80563ce99f8690f0e76e20b54e1dfdfb06b1110792bd0127f80`）。
- Release 实际资产（2027-01-01，v2026.12.75 tag CI Linux，release id `506320206`，published `2027-01-01T09:36:09Z`）：`package.zip` 1,825,766 B / SHA-256 `f170e498620c76704454ede93cb40dc0a2716fe34c533fa20f09d0182bc48857`；`package.zip.sha256` 已按 Release 实际资产回写（78 B asset digest `500ec60d1c9df80563ce99f8690f0e76e20b54e1dfdfb06b1110792bd0127f80`）；Release 另含 `release-provenance.json` 9,713 B / SHA-256 `91f7248c05309fb6aed76c5e339edaa8f4d52f93f7130cc9a9a9ac9e0a156fba`。
- 验证口径：`pnpm check`、`pnpm build`、`pnpm check:bundle`、全量 `pnpm test`、`pnpm test:mobile`、`CI=true pnpm run check:release`、`pnpm test:ecosystem:reliability`、`check-redlines`、`bazaar-release-preflight`、`bazaar-check` 与 PR CI 复核；制品与散列以 `v2026.12.75` tag CI Release 实际资产为准。

## v2026.12.74 发布记录（已发布 GitHub Release id `506139216`）

- 源码版本：`2026.12.74`（已发布 GitHub Release id `506139216`，published `2027-01-01T04:53:21Z`）。
- 变更范围：PR #113（WP2 Stage B sync-kit，根仓 PR #90）：共享 `lv-ui` 浅色 `--lvx-text-muted` `#26262ea3`→`#26262eb0`（并同步本地 `src/render/lv-ui-lite.ts:6`，暗色 `#ececf3a8` 不变）；`src/render/lv-notice-kit.ts` 7 处 `<12px`→`12px`；根仓 PR #91 将 `wp2-whitelist.json` 从 8 条清至 4 条已批准例外（打卡 10→0，真浏览器 36→18、0 回归）。不改业务功能、用户 Markdown 与预算 JSON；`package.zip.sha256` 已按 Release 实际资产回写（78 B，asset digest `fe21c84c5c30340143206c2fab939b89061900cc77a5ab4e2ffa29f63e46831a`）。
- Release 实际资产（2027-01-01，v2026.12.74 tag CI Linux，release id `506139216`，published `2027-01-01T04:53:21Z`）：`package.zip` 1,826,826 B / SHA-256 `091e3aa02fe40226d02514a2b1ea5a14f484c85903649b0f0e61889fff3a9832`；`package.zip.sha256` 已按 Release 实际资产回写（78 B asset digest `fe21c84c5c30340143206c2fab939b89061900cc77a5ab4e2ffa29f63e46831a`）；Release 另含 `release-provenance.json` 9,713 B / SHA-256 `7ae88802159685b05badb2fff18aac80e65e898260ecc30fa3698cd4856a7ca3`。
- 验证口径：`pnpm check`、`pnpm build`、`pnpm check:bundle`、全量 `pnpm test`、`pnpm test:mobile`、`CI=true pnpm run check:release`、`pnpm test:ecosystem:reliability`、`check-redlines`、`bazaar-release-preflight`、`bazaar-check` 与 PR CI 复核；制品与散列以 `v2026.12.74` tag CI Release 实际资产为准。

## v2026.12.72 发布记录（已发布 GitHub Release id `505961717`）

- 源码版本：`2026.12.72`（已发布 GitHub Release id `505961717`，published `2027-01-01T00:12:19Z`）。
- 变更范围：PR #104（T-W2-09 移除 2 份冗余 i18n 别名副本并下调 `index.js` ratchet 至 525,000 B）、PR #105/#107/#109（T-W2-16 `isImeComposing`、fetch 超时 abort、外链 `noopener` 及共享 `lv-ial`/`lv-http`）、PR #106（T-W4-02 Stage B `ecosystem-reliability` 5 分片 + 薄 shim）、PR #108（T-W2-12 `src/storage/sync-safe-hub.ts` 非 L0 汇聚接入 `lvSyncSafePersist`）、PR #110（T-W2-17 `kernel-readonly` 与 `isKernel38Host` 薄壳）；lock generated=54；不改用户 Markdown 与本地存储格式；`package.zip.sha256` 已按 Release 实际资产回写（78 B，asset digest `11af13fb2d5248c5f7ca0d499956a97fff8430e31738975921cbc4e7d8f17bd0`）。
- Release 实际资产（2027-01-01，v2026.12.72 tag CI Linux，release id 505961717，published 2027-01-01T00:12:19Z）：`package.zip` 1,827,295 B / SHA-256 `8e20d9348fc4a8981de7bfdc9a488e8a3555f11f74e64de3389b776cb0960878`；`package.zip.sha256` 已按 Release 实际资产回写（78 B asset digest `11af13fb2d5248c5f7ca0d499956a97fff8430e31738975921cbc4e7d8f17bd0`）；Release 另含 `release-provenance.json` 9,713 B / SHA-256 `8349049cd6496a4ea493aa2e6e17ca23e9c8d3e97681d823d8e189ff1ff630a6`。
- 本地构建（2027-01-01，Windows TZ=UTC，v2026.12.72 发版准备）：`dist/index.js` 1,707,093 B（gzip 525,976 B，ratchet 535,500 B / hard 700,000 B）、`dist/index.css` 702,336 B、`dist/kernel.js` 57,751 B、`dist/plugin.json` 2,629 B（version 2026.12.72）、`package.zip` 1,827,295 B / SHA-256 `8e20d9348fc4a8981de7bfdc9a488e8a3555f11f74e64de3389b776cb0960878`。
- 验证口径：`pnpm check`、`pnpm build`、`pnpm check:bundle`、全量 `pnpm test`、`pnpm test:mobile`、`CI=true pnpm run check:release`、`pnpm test:ecosystem:reliability`、`check-redlines` 与 PR CI 复核；制品与散列以 `v2026.12.72` tag CI Release 实际资产为准。

## v2026.12.71 发布记录（已发布 GitHub Release id `505426250`）

- 源码版本：`2026.12.71`（已发布 GitHub Release id `505426250`，published `2026-12-31T13:57:47Z`）。
- 变更范围：PR #101（Stage B sync-kit：根仓 `4dd62d07`，`.lv-kit.lock.json` generated=45 / sourceCommit `2397956b`，同步 `lv-notice-kit.ts` / `core/lv-doctor.ts` / `core/lv-shared-slots.ts` 与 6 个重建 chunk ai-hub/ba-store/compass/compass-settings/daily/dock；无新增 public 文件名，`plugin.json` 未改；3 个 VM 夹具补 transpile `core/lv-shared-slots.ts` / `core/lv-runtime-v2.ts`，提交 `01c73ba6`）；含 12.71 公共底座（W5-B3 P3-2a–2g 累计 55 键迁入 sharedSlots，P3-0 死清理已含于 12.70）；不改用户 Markdown、预算 JSON、本地存储格式；`package.zip.sha256` 已按 Release 实际资产回写（78 B，asset digest `1a5380e187eb1435b17b193fb4bf07b4bdd0d7e6c64b737e8e40eb3cf9fb4540`）。
- Release 实际资产（2026-12-31，v2026.12.71 tag CI Linux，release id 505426250，published 2026-12-31T13:57:47Z）：`package.zip` 1,957,748 B / SHA-256 `49bb92900dbeaaf1627da00d2e68f619c260af69ae2669e3d903186bb47cd017`；`package.zip.sha256` 已按 Release 实际资产回写（78 B asset digest `1a5380e187eb1435b17b193fb4bf07b4bdd0d7e6c64b737e8e40eb3cf9fb4540`）；Release 另含 `release-provenance.json` 10,221 B / SHA-256 `4cf3c5b909246bf86ec94aedcf8ce891d8694642ca3e08a36e268715110db10d`。
- 本地构建（2026-12-31，Windows，v2026.12.71 发版准备）：`dist/index.js` 1,695,046 B（gzip 521,129 B，ratchet 679,057 B / hard 700,000 B）、`dist/index.css` 702,336 B、`dist/kernel.js` 53,676 B、`dist/plugin.json` 2,629 B（version 2026.12.71）、`package.zip` 1,957,751 B / SHA-256 `3e90a5eb9fa040fd0a9e32cd3c59169126a7dcd010ca025ec29c8e3d06c99e45`（本地 Windows 快照）。
- 验证口径：`pnpm check`、`pnpm build`、`pnpm check:bundle`、全量 `pnpm test`、`pnpm test:mobile`、`CI=true pnpm run check:release`、`pnpm test:ecosystem:reliability`、无障碍/视觉/移动触控回归与 `node scripts/check-redlines.mjs` 由 PR CI 复核；制品与散列以 `v2026.12.71` tag CI Release 实际资产为准。

## v2026.12.70 发布记录（已发布 GitHub Release id `505193575`）

- 源码版本：`2026.12.70`（已发布 GitHub Release id `505193575`，published `2026-12-31T10:05:32Z`）。
- 变更范围：PR #98（Stage B sync-kit：根仓 `7bee932a`，`.lv-kit.lock.json` generated=45 新增 `public/lv-kit-compass-daily.js`，同步 kit 源与 notice-kit #67 host bridge 修复，测试夹具适配 daily）；含 12.70 公共底座（daily 分包、P2 第四波 6 键迁入 sharedSlots、P3-0 死清理）；不改用户 Markdown、预算 JSON、本地存储格式；`package.zip.sha256` 已按 Release 实际资产回写（78 B，asset digest `ef8d641c64f9994446a033f077d5a87ec0e61f0939506da11227bfa6a22a49b7`）。
- 本地构建（2026-12-31，Windows，v2026.12.70 发版准备）：`dist/index.js` 1,691,784 B（gzip 519,976 B，ratchet 679,057 B / hard 700,000 B）、`dist/index.css` 702,336 B、`dist/kernel.js` 53,676 B、`dist/plugin.json` 2,629 B（version 2026.12.70）、`package.zip` 1,946,089 B（本地 Windows 快照）。
- Release 实际资产（2026-12-31，v2026.12.70 tag CI Linux，release id 505193575，published 2026-12-31T10:05:32Z）：`package.zip` 1,946,089 B / SHA-256 `27c244330b72330053fea10ad7ea65337016eef2070c9badd9e4cfaa041a7132`；`package.zip.sha256` 已按 Release 实际资产回写（78 B asset digest `ef8d641c64f9994446a033f077d5a87ec0e61f0939506da11227bfa6a22a49b7`）；Release 另含 `release-provenance.json` 10,219 B / SHA-256 `8ddab9d4a414e3ef1d877c5e4415ffe3501fefa6193716c11838180226137b59`。
- 版本与验证：`package.json` / `plugin.json` / `src/version.ts` 同步 `2026.12.70`；`pnpm check`、`pnpm build`、`pnpm check:bundle`、全量 `pnpm test`（242 文件）、`pnpm test:mobile`、`CI=true pnpm run check:release`、`pnpm test:ecosystem:reliability`（81/81）、无障碍/视觉/移动触控回归与 `node scripts/check-redlines.mjs` 由 PR CI 复核；发布资产以 `v2026.12.70` tag CI Release 实际资产为准。

## v2026.12.69 发布记录（已发布 GitHub Release id `504798159`）

- 源码版本：`2026.12.69`（已发布 GitHub Release id `504798159`，published `2026-12-31T02:13:05Z`）。
- 变更范围：PR #95（Stage B sync-kit：根仓 `d993d1eb`，同步 `.lv-kit.lock.json`（generated=44）/ `public/lv-kit-ai-hub.js` / 7 个共享库与新增 `render/core/lv-runtime-v2.ts`、`render/core/lv-shared-slots.ts` 投影）；含 W5-B3 P1 canonical sharedSlots 注册表与 P2 三波旧全局迁移、#61 投影修复；附带 `architecture-boundaries` / `shared-lunar-resolver` / `gh3` / `v41` 测试夹具适配；不改用户 Markdown、预算 JSON、本地存储格式；`package.zip.sha256` 已按 Release 实际资产回写（78 B，asset digest `edfa0515cc3eedc4245b708c6d767ad9fb8ddbf12b8bfb19a883ffd5ab6492b0`）。
- Release 实际资产（2026-12-31，v2026.12.69 tag CI Linux，release id 504798159，published 2026-12-31T02:13:05Z）：`package.zip` 1939565 B / SHA-256 `0c51349810721717bc6e124b221681ee07ff7132b6b0666a6efdfc214ea90ec6`；`package.zip.sha256` 已按 Release 实际资产回写（78 B asset digest `edfa0515cc3eedc4245b708c6d767ad9fb8ddbf12b8bfb19a883ffd5ab6492b0`）；Release 另含 `release-provenance.json` 9948 B / SHA-256 `17748ff154f0ff6cdfffe9256caeb1928b9ac46ea56ff6e480eb6fcfa788de81`。
- 版本与验证：`package.json` / `plugin.json` / `src/version.ts` 同步 `2026.12.69`；`pnpm check`、`pnpm build`、`pnpm check:bundle`、全量 `pnpm test`、`pnpm test:mobile`、`CI=true pnpm run check:release`、`node scripts/check-redlines.mjs` 由 PR CI 复核；发布资产以 `v2026.12.69` tag CI Release 实际资产为准。


## v2026.12.68 发布记录（已发布 GitHub Release id `504534650`）

- 源码版本：`2026.12.68`（已发布 GitHub Release id `504534650`，published `2026-12-30T21:22:21Z`）。
- 变更范围：PR #92（Stage B sync-kit：根仓 `526bf5dc`，同步 `.lv-kit.lock.json` / 8 个 `public/lv-kit-*.js` / `src/render/lv-notice-kit.ts` 投影）；含 W5-B3 P0 分包导出去全局泄漏、#53 Doctor 结果卡片对比度、lv-notice-kit 顶栏哨兵改名；不改用户 Markdown、预算 JSON、本地存储格式；`package.zip.sha256` 已按 Release 实际资产回写（78 B，asset digest `18db8d738b0e342da460772c75869a6ee0bbd02481f8b05174a023d6e206faf3`）。
- Release 实际资产（2026-12-31，v2026.12.68 tag CI Linux，release id 504534650，published 2026-12-30T21:22:21Z）：`package.zip` 1930051 B / SHA-256 `5a86e252bc852448c469d047afa606db60cda241e28a2e212089e099fdd3940c`；`package.zip.sha256` 已按 Release 实际资产回写（78 B asset digest `18db8d738b0e342da460772c75869a6ee0bbd02481f8b05174a023d6e206faf3`）；Release 另含 `release-provenance.json` 9948 B / SHA-256 `467398a93bc8958bf6f6095e6c59cde64e2e663a3b9ead2ea7101787d749dc40`。
- 版本与验证：`package.json` / `plugin.json` / `src/version.ts` 同步 `2026.12.68`；`pnpm check`、`pnpm build`、`pnpm check:bundle`、全量 `pnpm test`、`pnpm test:mobile`、`CI=true pnpm run check:release`、`node scripts/check-redlines.mjs` 由 PR CI 复核；发布资产以 `v2026.12.68` tag CI Release 实际资产为准。


## v2026.12.67 发布记录（已发布 GitHub Release id `504363001`）

- 源码版本：`2026.12.67`（已发布 GitHub Release id `504363001`，published `2026-12-30T18:37:42Z`）。
- 变更范围：PR #88（W5-A3 属性回归：`fast-check@^4.11.1` + `tests/w5-a3-fast-check.test.cjs`，固定 seed `20261231`，覆盖日期/时区属性不变量）、PR #89（Stage B sync-kit：根仓 `794fb398`，同步 `.lv-kit.lock.json` / `public/lv-kit-compass-settings.js` / `public/lv-kit-compass.js` / `tests/ecosystem-reliability.test.cjs`，并更新 vendored `lv-kit-shim.ts` / `wave4-canary-shim.ts` / `public/lv-kit-runtime.js` 11,839 B 与金丝雀测试常量）；含 12.67-A 版本注入 + 微核 runtime 去重、12.67-B 设置台/Doctor a11y、experience-gate 44px 伪元素热区门禁修复；不改用户 Markdown、预算 JSON、本地存储格式；`package.zip.sha256` 已按 Release 实际资产回写（78 B，asset digest `2f3f3695dddb1bdd012f7f959404665d9f6acd3a30a78a3892111885e74a19b5`）。
- Release 实际资产（2026-12-31，v2026.12.67 tag CI Linux，release id 504363001，published 2026-12-30T18:37:42Z）：`package.zip` 1930018 B / SHA-256 `6558934172b6e894e49fbc4f24f8f6521080903dde790e626c07d571849fb6f1`；`package.zip.sha256` 已按 Release 实际资产回写（78 B asset digest `2f3f3695dddb1bdd012f7f959404665d9f6acd3a30a78a3892111885e74a19b5`）；Release 另含 `release-provenance.json` 9948 B / SHA-256 `6039a24c934483579248f025d53ec408f29e31d766c9eb467018d2af8aa39071`。
- 版本与验证：`package.json` / `plugin.json` / `src/version.ts` 同步 `2026.12.67`；`pnpm check`、`pnpm build`、`pnpm check:bundle`、全量 `pnpm test`、`pnpm test:mobile`、`CI=true pnpm run check:release`、`node scripts/check-redlines.mjs` 由 PR CI 复核；发布资产以 `v2026.12.67` tag CI Release 实际资产为准。


## v2026.12.66 发布记录（已发布 GitHub Release id `504113172`）

- 源码版本：`2026.12.66`（已发布 GitHub Release id `504113172`，published `2026-12-30T15:17:08Z`）。
- 变更范围：PR #84（W5-B1 微核 shim 金丝雀接入：`lv-kit-shim.ts` / `wave4-canary-shim.ts` + 外置 `public/lv-kit-runtime.js`，onload `initWave4CanaryShim` / 卸载 `disposeWave4CanaryShim`，6 项金丝雀测试）、PR #85（Stage B sync-kit：根仓 88387c20，T-W4-08 `public/lv-kit-compass-settings.js` 与 lock 同步）；不改用户 Markdown、预算 JSON、本地存储格式；`package.zip.sha256` 已按 Release 实际资产回写（78 B，asset digest `59a390b582304666b480c7e56bce8bdf87804a5f2033ad81542d4863b0684e57`）。
- Release 实际资产（2026-12-30，v2026.12.66 tag CI Linux，release id 504113172，published 2026-12-30T15:17:08Z）：`package.zip` 1928444 B / SHA-256 `0dc0939152a0955e2746eb38a5ad0452cbcab0fa700a61f919719778aeee2473`；`package.zip.sha256` 已按 Release 实际资产回写（78 B asset digest `59a390b582304666b480c7e56bce8bdf87804a5f2033ad81542d4863b0684e57`）；Release 另含 `release-provenance.json` 9948 B / SHA-256 `ec0c97ffcd990b3287bf7c65bcb651fd984ef7de532493cb950bcdaca870f899`。
- 版本与验证：`package.json` / `plugin.json` / `src/version.ts` 同步 `2026.12.66`；`pnpm check`、`pnpm build`、`pnpm check:bundle`、全量 `pnpm test`、`CI=true pnpm run check:release`、`node scripts/check-redlines.mjs` 由 PR CI 复核；发布资产以 `v2026.12.66` tag CI Release 实际资产为准。


## v2026.12.65 发布记录（已发布 GitHub Release id `503823327`）

- 源码版本：`2026.12.65`（已发布 GitHub Release id `503823327`，published `2026-12-30T11:22:21Z`）。
- 变更范围：PR #80（axe-core@^4.14.1 接入 production dist + Playwright 无障碍审计，35 个表面 critical/serious=0；.lc-checkin__completed-section 改 data-expanded 修复 aria-allowed-attr；新增 w5-checkin-axe-contract）、PR #79（README MCP 互链）、PR #81（Stage B sync-kit：根仓 11d555b8，public/lv-kit-compass.js 与 lock 同步，动作坞恢复到磁贴上方）；承接 v2026.12.64 移动端 44px 预设胶囊/次级芯片调优；不改用户 Markdown、预算 JSON、本地存储格式；`package.zip.sha256` 已按 Release 实际资产回写（78 B，asset digest `ebfee4fa5dad2910a38d9fa773033fc90c02f1ed6d6182af3807e54d3966c0ed`）。
- Release 实际资产（2026-12-30，v2026.12.65 tag CI Linux，release id 503823327，published 2026-12-30T11:22:21Z）：`package.zip` 1920147 B / SHA-256 `f264b5ccfaee3a153f65281c3223ccd3a89913b70a1fd7f0f250aeb6f1bbec5b`；`package.zip.sha256` 已按 Release 实际资产回写（78 B asset digest `ebfee4fa5dad2910a38d9fa773033fc90c02f1ed6d6182af3807e54d3966c0ed`）；Release 另含 `release-provenance.json` 9689 B / SHA-256 `a09fc07a9938a6fa1781bf509a1a719dc398a537ebc9cd218f83070e9565f1d7`；本地 Windows 快照 1919393 B / SHA-256 `a74979432a3114f4a8d14414d2fc6526dd1ce2e1c280f8cfe71fe374e559635f`（字节数差 754 B，以 Release 为准）。
- 候选构建期本地验证（2026-12-30）：`pnpm check` PASS、`pnpm build` PASS、`pnpm run check:bundle` PASS（511872 ≤ 679057）、`node tests/accessibility-audit.test.cjs` PASS（0 critical/serious、76 non-blocking、35 表面）、`node tests/w5-checkin-axe-contract.test.cjs` PASS、`node scripts/check-redlines.mjs` 0 违规（!important 1177/1177、position:fixed 10/10）、`CI=true pnpm run check:release` PASS（37 assets / 36 rollback assets）、`pnpm test:ecosystem:reliability` 81/81；`dist/index.js` 1665827 B（gzip 511872 B）、`dist/index.css` 702336 B、`dist/kernel.js` 53676 B、`dist/plugin.json` 2569 B（version 2026.12.65）、`package.zip` 1919393 B / SHA-256 `a74979432a3114f4a8d14414d2fc6526dd1ce2e1c280f8cfe71fe374e559635f`（本地 Windows 快照留档）。


## v2026.12.64 发布记录（已发布 GitHub Release id `503616952`）

- 源码版本：`2026.12.64`（已发布 GitHub Release id `503616952`，published `2026-12-30T08:12:49Z`）。
- 变更范围：PR #75（移动端 44px 预设胶囊视觉收 30px + 透明热区）、PR #76（Stage B sync-kit：根仓 30d1624d，lv-kit 44px 罗盘/胶囊/触钮与 lv-ui，lock generated=42，并修正旧测试压缩变量名硬匹配）；不改用户 Markdown、预算 JSON、本地存储格式；`package.zip.sha256` 已按 Release 实际资产回写（78 B，asset digest `d8d3efc66c3925ff6c878e9756f19bc0a8c1f063c524e67dc7c2f69789f069d2`）。
- Release 实际资产（2026-12-30，v2026.12.64 tag CI Linux，release id 503616952，published 2026-12-30T08:12:49Z）：`package.zip` 1919240 B / SHA-256 `e6334b42263642703fc3b2706892577492b534028fcc64184a7f698639d4288f`；`package.zip.sha256` 已按 Release 实际资产回写（78 B asset digest `d8d3efc66c3925ff6c878e9756f19bc0a8c1f063c524e67dc7c2f69789f069d2`）；Release 另含 `release-provenance.json` 9689 B / SHA-256 `0244c203b722694bbe4bf609bf2dd62279d19ee630b4aa7857e8783f1d81b834`；本地 Windows 快照 1920441 B / SHA-256 `1ca3571bdf01251b95e50c2f78832d5a53732fb8889ea4cf5fca9b632a59b2a0`（字节数差 1201 B，以 Release 为准）。
- 候选构建期本地验证（2026-12-30）：`pnpm check` PASS、`pnpm build` PASS、`pnpm run check:bundle` PASS（511866 ≤ 679057）、`CI=true pnpm run check:release` PASS、完整 `pnpm test`、`pnpm test:mobile`、`pnpm test:ecosystem:reliability` 81/81、`node scripts/check-redlines.mjs` 0 违规、`bazaar-release-preflight --tag v2026.12.64` 与 devkit `bazaar-check --version 2026.12.64` 见实际结果；`dist/index.js` 1665827 B（gzip 511866 B）、`dist/index.css` 702336 B、`dist/kernel.js` 53676 B、`dist/plugin.json` 2569 B（version 2026.12.64）、`package.zip` 1920441 B / SHA-256 `1ca3571bdf01251b95e50c2f78832d5a53732fb8889ea4cf5fca9b632a59b2a0`（本地 Windows 快照留档）。

## v2026.12.62 发布记录（已发布 GitHub Release id `503386775`）

- 源码版本：`2026.12.62`（已发布 GitHub Release id `503386775`，published `2026-12-30T03:44:01Z`）。
- 变更范围：PR #67（L0 本机层迁移 + 确定性 CalVer mtime）、PR #68（Stage A0 sync-kit）、PR #69（TypeScript 6.0.3）、PR #70（移动触摸主操作防跳）、PR #71（Stage B sync-kit 42 项 + 罗盘显示方式/记事紧凑/移动磁贴修复）已合入；`release.yml` 保持 `browser-mode: playwright` + `install-cjk-fonts: true`；不改用户 Markdown、预算 JSON 与本地存储格式；`package.zip.sha256` 已按 Release 实际资产回写（78 B，asset digest `1aae071d00400e854060bcec4650db86082877797911e2dc009d297fd97fa184`）。
- Release 实际资产（2026-12-30，v2026.12.62 tag CI Linux，release id 503386775，published 2026-12-30T03:44:01Z）：`package.zip` 1918848 B / SHA-256 `35b5dc3d09367f7aa7ab2dab47fb5ee761d284bcbe06401e89ff4b97ebef2baf`；`package.zip.sha256` 已按 Release 实际资产回写（78 B asset digest `1aae071d00400e854060bcec4650db86082877797911e2dc009d297fd97fa184`）；Release 另含 `release-provenance.json` 9689 B / asset digest `17b328c458276f261095a650ebfb0756866f0c674f90d6210826d63831d3a3a2`；本地 Windows 快照 1918186 B / SHA-256 `c3682da60676f6308cc2a34a12d78ce057c4dfe4eca5996e02e2ec2a7db72f44`（字节数差 662 B，以 Release 为准）。
- 候选构建期本地验证（2026-12-30）：`pnpm check`、`pnpm build`、`pnpm run check:bundle`（PASS 510954 ≤ 679057）、`CI=true pnpm run check:release`（PASS，37 assets / 36 rollback assets）、`node scripts/check-redlines.mjs`（全绿 0 新增违规）、`bazaar-release-preflight --tag v2026.12.62`（BAZAAR_PREFLIGHT_OK 1918186 B）、devkit `bazaar-check --version 2026.12.62`（BAZAAR_GATE_OK issues=0 entries=37）；全量 `pnpm test` 238 个测试文件全部通过（299.68s）、`pnpm test:mobile` PASS（15 个移动契约文件）、`pnpm test:ecosystem:reliability` 81/81 PASS。

## v2026.12.61 发布记录（已发布，live 待同步）

- 源码版本：`2026.12.61`（已发布；live 待同步）。
- 变更范围：PR #63（T-W3-01 CSS 拆层 701,460 B / `--lqNN` 退役 / CSS 预算帽 740 KB / bindSettings 入 settings chunk / reminders timeZone 与跨时区测试）、PR #64（Stage B sync-kit 42 项 + `check-redlines.mjs`/`important-baseline.json` 逐字节同步，`!important 1177/1177`）已合入；`release.yml` 保持 `browser-mode: playwright` + `install-cjk-fonts: true`；不改用户 Markdown、预算 JSON 与本地存储格式；`package.zip.sha256` 与发布说明已按 Release 实际资产回写。
- Release 实际构建（2026-12-30，v2026.12.61 tag CI Linux，Release id 503126546，published 2026-12-29T22:41:12Z）：`package.zip` 1913708 B / SHA-256 `df7904505081689faa96a3de559fedd796a4324cda2b4319e4e3205ec9a84b5a`；`package.zip.sha256` 已按 Release 实际资产回写（78 B / asset digest `1af6dfa5d662e7755aa9cf35ca5435446327087baca8c6ccbea285da24d6ec4d`），发行校验以 GitHub Release 实际资产为准（`dist/index.js` 1654553 B、`dist/index.css` 701460 B、`plugin.json` 2569 B、`release-provenance.json` 9689 B / asset digest `9553861d64e33cdeb16c5ebed554a9ccff25360bd6770ff4d4d50f1f80923be8`；本地 Windows 快照 1913708 B / SHA-256 `cfece6a3cc6ccf304aa361250dd17c6a2a15f65bb7b77a2f124512a963a7a7e6`，字节数相同，以 Release 为准）。
- 候选构建期本地验证（2026-12-30）：`pnpm check` PASS、`pnpm build` PASS、`check:bundle` PASS（507,780 B ≤ 679,057 B）、`pnpm test` 237/237 PASS（含 `reminder-timezone.test.cjs`）、`test:mobile` PASS、`test:ecosystem:reliability` 81/81 PASS、`CI=true pnpm run check:release` PASS、`node scripts/check-redlines.mjs` 0 违规（`!important 1177/1177`、position:fixed 10/10）、`node scripts/suite.mjs check-kit checkin` 全绿、`bazaar-release-preflight --tag v2026.12.61` `BAZAAR_PREFLIGHT_OK` 与 devkit `bazaar-check --version 2026.12.61` `BAZAAR_GATE_OK`。

更新：2026-12-31（已发布 `v2026.12.71`（Release id 505426250，published 2026-12-31T13:57:47Z，Linux CI 实测资产与 sidecar 已回写）；已发布 `v2026.12.70`（Release id 505193575，published 2026-12-31T10:05:32Z，Linux CI 实测资产与 sidecar 已回写）；已发布 `v2026.12.69`（Release id 504798159，published 2026-12-31T02:13:05Z，Linux CI 实测资产与 sidecar 已回写）；已发布 `v2026.12.68`（Release id 504534650，published 2026-12-30T21:22:21Z，Linux CI 实测资产与 sidecar 已回写）；已发布 `v2026.12.67`（Release id 504363001，published 2026-12-30T18:37:42Z，Linux CI 实测资产与 sidecar 已回写）；已发布 `v2026.12.66`（Release id 504113172，published 2026-12-30T15:17:08Z，Linux CI 实测资产与 sidecar 已回写）；已发布 `v2026.12.65`（Release id 503823327，published 2026-12-30T11:22:21Z，Linux CI 实测资产与 sidecar 已回写）；已发布 `v2026.12.64`（Release id 503616952，published 2026-12-30T08:12:49Z，Linux CI 实测资产与 sidecar 已回写）；已发布 `v2026.12.62`（Release id 503386775，published 2026-12-30T03:44:01Z，Linux CI 实测资产与 sidecar 已回写）、`v2026.12.61`（Release id 503126546，Linux CI 实测资产与 sidecar 已回写）、`v2026.12.43`、`v2026.12.48`、`v2026.12.50`、`v2026.12.51`、`v2026.12.54`、`v2026.12.56`、`v2026.12.59`、`v2026.12.60`；`v2026.12.60` Release id 502708270，Linux CI 实测资产与 sidecar 已回写；`v2026.12.59` Release id 502254546，Linux CI 实测资产与 sidecar 已回写；`v2026.12.56` Release id 501755269；`v2026.12.54` Release id 501168674；`v2026.12.51` Release id 500172651；`v2026.12.50` Release id 499498378；`v2026.12.48` Release id 499221019）。

> **发布状态口径（2026-12-31）**：最新已发布的是 `v2026.12.71`（GitHub Release，Release id 505426250，published 2026-12-31T13:57:47Z；本机 live 已同步）。`v2026.12.57` / `v2026.12.58` tag Release 失败（`browser-mode: none` 分别导致系统 Chrome 漏传 `executablePath` 与跳过 Noto CJK 字体安装），两枚旧 tag 保持不动，按集市铁律以 `v2026.12.59` 补发覆盖。`release.yml` 保持 `browser-mode: playwright` + `install-cjk-fonts: true`；`package.json` / `plugin.json` / `src/version.ts` 与 README/CHANGELOG 均为 `2026.12.71`；`package.zip.sha256` 已按 Release 实际资产回写。

## v2026.12.60 发布记录（已发布，live 待同步）

- 源码版本：`2026.12.60`（已发布；live 待同步）。
- Release 实际构建（2026-12-29，v2026.12.60 tag CI Linux，Release id 502708270 / `RE_kwDOVo4uJ84d9rgu`，published 2026-12-29T16:49:52Z）：`package.zip` 1904719 B / SHA-256 `5b5c4d376e5355a584d0ad74a53098b4ceeb81c369f9c5a78642d01ac03856e2`；`package.zip.sha256` 已按 Release 实际资产回写（78 B / asset digest `bf217108dee7095f29e0018beeb45f13f5bd9548349954370ff54627198f5c4d`），发行校验以 GitHub Release 实际资产为准（`dist/index.js` 1731682 B / digest `798cd4c1a35a4a6653ce718501c23bb16bb353cb37a898a0eaa10ee6034d7c4d`、`dist/index.css` 837739 B / digest `01df3048e3448741c15c86c69008a26793fba7478996368666078b421d8e28c1`、`plugin.json` 2465 B / digest `b6eaa9d556bb232a4a7da0f7eaa93db2c567163df31e5770177cfde5f58e597b`、`release-provenance.json` 8344 B / digest `ca6d8b80be4e1ba19731f1a18f63e9e336d2d520ec8ce4e49d2e6839f4290b6e`；本地 Windows 快照 1904719 B，字节数相同，以 Release 为准）。
- 变更范围：PR #57（T-W2-09 运行时 i18n JSON 词库迁出主包、3 个一键示例习惯、卸载路径补 `onunload()`、发布元数据补强）、PR #58（Stage B `sync-kit` 36 项 / 6 个 core 原语、`check-redlines`、Action SHA 固定与 Node 24 预检对齐）、PR #59（`lunar.ts` / `kernel-lunar.ts` 改复用共享 `core/lv-lunar.ts`，修复 1933/2060 残留漂移）已合入；`release.yml` 保持 `browser-mode: playwright` + `install-cjk-fonts: true` 不变；不改用户 Markdown、预算 JSON 与本地存储格式。
- 本地候选构建（2026-12-29，v2026.12.60 本地 Windows 构建）：`dist/index.js` 1731682 B（gzip 524336 B，ratchet 上限 679057 B、余 154721 B，hard 700000 B 余 175664 B，warn 660000 B 余 135664 B）、`dist/index.css` 837739 B、`dist/kernel.js` 53676 B、`dist/plugin.json` 2465 B、`package.zip` 1904719 B（本地 Windows 快照留档；Release 实际资产已回写见上行）；`check:bundle` PASS（524336 ≤ 679057）。
- 候选构建期本地验证（2026-12-29）：`pnpm check` PASS；`pnpm build` PASS；`check:bundle` PASS（524336 B ≤ 有效上限 679057 B，余 154721 B）；`node scripts/check-redlines.mjs` 0 违规；`pnpm run check:release` PASS（release manifest 32 assets / rollback rehearsal 31 assets / `Release assets: v2026.12.60 checks passed`）；完整 `pnpm test` PASS（236 个测试文件，280.68s）；`bazaar-release-preflight --tag v2026.12.60` `BAZAAR_PREFLIGHT_OK`（listed=2026.12.59，zip=1904719B）；devkit `bazaar-check` `BAZAAR_GATE_OK`（issues 0，entries 31）；`package.zip.sha256` 保留 v2026.12.59 官方侧车不动；`release.yml` 保持 `browser-mode: playwright` + `install-cjk-fonts: true` 未改。
- 以上为发布记录与本地验证记录；本机 live 同步由后续发布流程执行，公开 Release 与已安装版本须分别实查。

## v2026.12.59 发布记录（已发布，live 待同步）

- 源码版本：`2026.12.59`（已发布；live 待同步）。
- Release 实际构建（2026-12-29，v2026.12.59 tag CI Linux，Release id 502254546，published 2026-12-29T10:59:51Z）：`package.zip` 1769871 B / SHA-256 `2a4901df6bfb9a30d46ac4ad16ad2c14660354fd7c188122e11e49a395166abb`；`package.zip.sha256` 已按 Release 实际资产回写（78 B / asset digest `0a55fb4c24cac3afcc5c1e5b8dbe9ad191a6597c54bf4661da85e60304b75c76`），发行校验以 GitHub Release 实际资产为准（`dist/index.js` 2132490 B / digest `995baab2fa7152cbb2f433983f164a670727f9835b623e0e520a9c8cd3f9266a`、`dist/index.css` 837739 B / digest `01df3048e3448741c15c86c69008a26793fba7478996368666078b421d8e28c1`、`plugin.json` 1967 B / digest `ee0f034ac160c390aaa0a3e3dceaeb3c98646ae3cadadad489f041aea97f96e2`、`release-provenance.json` 8320 B / digest `bed30563527134933716aa65aa3bf1baffa215289a408dbfbf34a7ca5aea4694e`；本地 Windows 快照 1769871 B / SHA-256 `2ffe85d7cd97dffcafdeed10a1b127a0557f381c8cb9cb13ae2c9bb26ddfcfaa`（gzip 656109 B / dist/index.js 2132490 B），字节数相同、散列不同，内容等价）。
- 变更范围：`release.yml` 的 `browser-mode: none` → `browser-mode: playwright` 并补 `install-cjk-fonts: true` 对齐 `ci.yml`/模板，模板启用 Playwright Chromium 与 `Install Noto CJK fonts (GH5 browser font parity)`，修复 `v2026.12.58` Release 中 `tests/topic83-mobile-density.test.cjs` 缺字体导致的 61px（要求 64–88px）失败；`v2026.12.57` / `v2026.12.58` tag 保持不动；不改业务源码、预算 JSON 与本地存储格式。
- 本地候选构建（2026-12-29，v2026.12.59 本地 Windows 构建）：`dist/index.js` 2132490 B（gzip 656109 B，ratchet 上限 679,057 B、余 22948 B，hard 700000 B 余 43891 B，warn 660000 B 余 3891 B）、`dist/index.css` 837739 B（840 KiB/860160 B 上限内，余 22421 B）、`dist/kernel.js` 53441 B、`package.zip` 1769871 B / SHA-256 `2ffe85d7cd97dffcafdeed10a1b127a0557f381c8cb9cb13ae2c9bb26ddfcfaa`（本地 Windows 快照留档；Release 实际资产已回写见上行）；`check:bundle` WARN（656109 B ≤ 有效上限 679,057 B）。
- 候选构建期本地验证（2026-12-29）：`pnpm check` PASS；`pnpm build` PASS；`check:bundle` WARN（656109 B ≤ 有效上限 679,057 B）；`node scripts/check-redlines.mjs` 0 违规；`pnpm run check:release` PASS（release manifest 32 assets / rollback rehearsal 31 assets / `Release assets: v2026.12.59 checks passed`）；`bazaar-release-preflight --tag v2026.12.59` `BAZAAR_PREFLIGHT_OK`（listed=2026.12.56，zip=1769871B）；devkit `bazaar-check` `BAZAAR_GATE_OK`（issues 0，entries 31）；并在 PR 分支实跑 `release.yml` `workflow_dispatch` dry-run 与 PR CI 双 `success`（dry-run 确认 `Install Noto CJK fonts` 实际执行、非 skipped，且 `topic83-mobile-density` 通过）。
- 以上为发布记录与本地验证记录；本机 live 同步由后续发布流程执行，公开 Release 与已安装版本须分别实查。

## v2026.12.58 候选记录（发版准备中，未发布）

- 源码版本：`2026.12.58`（本地候选；未打 tag、未发布；`package.zip.sha256` 保留 v2026.12.56 官方侧车，正式发布后按 Release 实际资产回写）。
- 变更范围：修复 `tests/today-first-screen-layers.test.cjs:202` 漏传 `executablePath`；全仓 `tests/` 排查 `chromium.launch(` 并修齐同款漏传（`q02-mobile-floor` / `today-overview-labels` / `today-progress-parity` ×2 / `topic67-editor-filter-hit` / `topic75-mobile-scale` / `topic83-mobile-density` 补 `executablePath: chrome`；`special-id-selector` / `topic151-mobile-density` / `ux1238-checkin-u` 增加 `systemChrome()` 与无系统 Chrome 安全跳过）；`v2026.12.57` tag 保持不动。
- 本地候选构建（2026-12-29，v2026.12.58 本地 Windows 构建）：`dist/index.js` 2132490 B（gzip 656108 B，ratchet 上限 679,057 B、余 22949 B，hard 700000 B 余 43892 B，warn 660000 B 余 3892 B）、`dist/index.css` 837739 B（840 KiB/860160 B 上限内，余 22421 B）、`dist/kernel.js` 53441 B、`package.zip` 1769476 B / SHA-256 `77cf23365c6cf81b16dd80d02304554af766704aa98a885de3a8f4b252ff6761`（本地 Windows 快照留档；`package.zip.sha256` 保留 v2026.12.56 官方侧车不动）；`check:bundle` WARN（656108 B ≤ 有效上限 679,057 B）。
- 候选构建期本地验证（2026-12-29）：`pnpm check` PASS；完整 `pnpm test` PASS（235 个测试文件全部通过，315.74s；以空 `PLAYWRIGHT_BROWSERS_PATH` 隔离复验，仅使用系统 Chrome、零 Playwright 自带浏览器依赖）；`pnpm build` PASS；`check:bundle` WARN（656108 B ≤ 有效上限 679,057 B）；`pnpm run test:mobile` PASS（含 `q02-mobile-floor` / `topic151-mobile-density` 在隔离环境下通过）；`test:ecosystem:reliability` 81/81；`node scripts/check-redlines.mjs` 0 违规；`pnpm run check:release` PASS（release manifest 32 assets / rollback rehearsal 31 assets / `Release assets: v2026.12.58 checks passed`）；`bazaar-release-preflight --tag v2026.12.58` `BAZAAR_PREFLIGHT_OK`（listed=2026.12.56，zip=1769476B）；devkit `bazaar-check` `BAZAAR_GATE_OK`（issues 0，entries 31）。
- 以上为候选记录，不代表已发布或已同步 live。

## v2026.12.57 候选记录（发版准备中，未发布）

- 源码版本：`2026.12.57`（本地候选；未打 tag、未发布；`package.zip.sha256` 保留 v2026.12.56 官方侧车，正式发布后按 Release 实际资产回写）。
- 本地候选构建（2026-12-29，v2026.12.57 本地 Windows 构建）：`dist/index.js` 2132490 B（gzip 656109 B，ratchet 上限 679,057 B、余 22948 B，hard 700000 B 余 43891 B，warn 660000 B 余 3891 B）、`dist/index.css` 837739 B（840 KiB/860160 B 上限内，余 22421 B）、`dist/kernel.js` 53441 B、`package.zip` 1769567 B / SHA-256 `01c072296e10a9f996616d49e66d2f26a722c2fe762a7bd11f56728f5031faa4`（本地 Windows 快照留档；`package.zip.sha256` 保留 v2026.12.56 官方侧车不动）；`check:bundle` WARN（656109 B ≤ 有效上限 679,057 B）。
- 变更范围：PR #50 动态测试运行器与孤儿测试纳回、安全存储封装与高危空 catch 日志；PR #51 移除 `model.ts` / `occasions.ts` 的 `eval` / `new Function`、新增 no-eval 静态守门、CI 显式运行 ecosystem-reliability 与 Node 24；PR #52 同步 lv-kit 2026.12.57（`lv-encrypted-notebook` 共享 SQL 分页助手与 fail-closed、`lv-ui` 清理、`lv-kit-vault.js`）并接入 `scripts/check-redlines.mjs`。
- 候选构建期本地验证（2026-12-29）：`pnpm check` PASS；完整 `pnpm test` PASS（235 个测试文件全部通过，478.56s）；`pnpm build` PASS；`check:bundle` WARN（656109 B ≤ 有效上限 679,057 B）；`pnpm run test:mobile` PASS；`test:ecosystem:reliability` 81/81；`node scripts/check-redlines.mjs` 0 违规；`pnpm run check:release` PASS（release manifest 32 assets / rollback rehearsal 31 assets / `Release assets: v2026.12.57 checks passed`）；`bazaar-release-preflight --tag v2026.12.57` `BAZAAR_PREFLIGHT_OK`（listed=2026.12.56，zip=1769567B）；devkit `bazaar-check` `BAZAAR_GATE_OK`（issues 0，entries 31）。
- 以上为候选记录，不代表已发布或已同步 live。

## v2026.12.56 发布记录（已发布，live 待同步）

- 源码版本：`2026.12.56`（已发布；live 待同步）。
- Release 实际构建（2026-12-29，v2026.12.56 tag CI Linux，Release id 501755269，published 2026-12-29T02:17:35Z）：`package.zip` 1777878 B / SHA-256 `24c47fbfd8ac15d05f694bd1c78027931325ad11abf09001326192af891418cd`；`package.zip.sha256` 已按 Release 实际资产回写（asset 78 B / digest `96224220f992a7e021cfc9239b1441693e03a5d9001027c46323cadb59bfe6e8`），发行校验以 GitHub Release 实际资产为准（`dist/index.js` 2217215 B / digest `42be690874989a0a972efc424a97a447f79cab16e31a576efa89050230a92618`、`dist/index.css` 837739 B / digest `01df3048e3448741c15c86c69008a26793fba7478996368666078b421d8e28c1`、`plugin.json` 1967 B / digest `1c63d931b07f09d694bf9c196538245e456985e74204343f2520cf3d334e6ce5`、`release-provenance.json` 8320 B / digest `123c8a5d4c64012cf89dd47baf6b5aba87da30ce15967cbfdfa3949555053e3a`；本地 Windows 快照 1777878 B / SHA-256 `bc9f0cbf347fddf10e2a554de76875629b08fac8cd45f0869428b1ae8be79dc0`（gzip 665557 B / dist/index.js 2217215 B），字节数相同、散列不同，内容等价）。
- 本地候选构建（2026-12-29，v2026.12.56 本地 Windows 构建）：`dist/index.js` 2217215 B（gzip 665557 B，ratchet 上限 679,057 B、余 13500 B、hard 700000 B 余 34443 B）、`dist/index.css` 837739 B（840 KiB 上限内，余 22421 B）、`dist/kernel.js` 53441 B、`package.zip` 1777878 B / SHA-256 `bc9f0cbf347fddf10e2a554de76875629b08fac8cd45f0869428b1ae8be79dc0`（本地快照留档；Release 实际资产已回写见上行）。
- CSS 产物等价瘦身（PR #46：`dist/index.css` 859,932 → 837,591 B，-22,341 B，20 组桌面/移动浅深计算样式 0 差异，840 KiB 硬顶余量 2,569 B）、F5 农历表 1933/2060 修正（PR #47：60 个公历日转农历错一天修复）、AXE-CHECKIN-01 移动快速弹层可访问名称与 AXE-CHECKIN-02 浅色移动顶栏日期对比度 >5.6:1。
- 候选构建期本地验证（2026-12-29，本地 Windows 快照）：`pnpm check`（`tsc --noEmit`）✅；`pnpm run build` ✅；`pnpm run check:bundle` ⚠️ WARN 665557 B（≤ 有效上限 679057 B，hard 700000 B 余 34443 B，ratchet 余 13500 B；未改预算 JSON）；`pnpm run check:release`（本地与 `CI=true`）✅（release manifest 32 assets / rollback rehearsal 31 assets / `Release assets: v2026.12.56 checks passed`）；完整 `pnpm test` ✅；`pnpm run test:mobile` ✅；`ecosystem-reliability` ✅ 81/81；devkit `bazaar-check` ✅ **`BAZAAR_GATE_OK`**（issues 0，listed=2026.12.54，package.zip 31 entries / 1777878 B）。
- 以上为发布记录与本地验证记录；本机 live 同步由后续发布流程执行，公开 Release 与已安装版本须分别实查。

## v2026.12.54 发布记录（已发布，live 待同步）

- 源码版本：`2026.12.54`（已发布；live 待同步）。
- Release 实际构建（2026-12-28，v2026.12.54 tag CI Linux，Release id 501168674，published 2026-12-28T16:44:21Z）：`package.zip` 1778362 B / SHA-256 `af500bb7e6f3552f1e2941e1459379c3c6563922410c190184d0f40e955028c1`；`package.zip.sha256` 已按 Release 实际资产回写（asset 78 B / digest `90637e6fdf7f770d813a163c4367e7f85b338d6ddc643b28c8a54816d65fe678`），发行校验以 GitHub Release 实际资产为准（`dist/index.js` 2216933 B、`dist/index.css` 859932 B、`plugin.json` 1967 B、`release-provenance.json` 8320 B；本地 Windows 快照 1778362 B / SHA-256 `e48d9b6225ed09e549931f364b326d026fc3742bb1204af6d18d9e91ad3e62a9`（gzip 665466 B / dist/index.js 2216933 B），字节数相同、散列不同，内容等价）。
- 本地候选构建（2026-12-28，v2026.12.54 本地 Windows 构建）：`dist/index.js` 2216933 B（gzip 665466 B，ratchet 上限 679,057 B、余 13591 B、hard 700000 B 余 34534 B）、`dist/index.css` 859932 B、`dist/kernel.js` 53441 B、`package.zip` 1778362 B / SHA-256 `e48d9b6225ed09e549931f364b326d026fc3742bb1204af6d18d9e91ad3e62a9`（本地快照留档；Release 实际资产已回写见上行）。
- 日历选中日旁补卡直达（快赢 ② / PR #43：44×44「补卡」按钮预选当日可补项目并展开既有批量补记预览，复用补卡/批量补卡/矩阵/撤销；单击日期仍只选日期）与 siyuan 1.3.0 适配（PR #42：FormData 与 openTab 可空返回类型）。
- 候选构建期本地验证（2026-12-28，本地 Windows 快照）：`pnpm check`（`tsc --noEmit`）✅；`pnpm run build` ✅；`pnpm run check:bundle` ⚠️ WARN 665466 B（≤ 有效上限 679057 B，hard 700000 B 余 34534 B，ratchet 余 13591 B；未改预算 JSON）；`pnpm run check:release`（本地与 `CI=true`）✅（release manifest 32 assets / rollback rehearsal 31 assets / `Release assets: v2026.12.54 checks passed`）；完整 `pnpm test` ✅；`pnpm run test:mobile` ✅；`ecosystem-reliability` ✅ 81/81；集市 `bazaar-release-preflight --tag v2026.12.54` ✅ **`BAZAAR_PREFLIGHT_OK`**（listed=2026.12.51，zip=1778362B）。
- 以上为发布记录与本地验证记录；本机 live 同步由后续发布流程执行，公开 Release 与已安装版本须分别实查。

## v2026.12.51 发布记录（已发布，live 待同步）

- 源码版本：`2026.12.51`（已发布；live 待同步）。

- Release 实际构建（2026-12-28，v2026.12.51 tag CI Linux，Release id 500172651，published 2026-12-28T00:36:14Z）：`package.zip` 1777709 B / SHA-256 `aa810c13898532d36cf31073a7f57d5e0001d467193b86d0f53b40f6c9a6e2ff`；`package.zip.sha256` 已按 Release 实际资产回写（asset 78 B / digest `e12455e8e37e17661d886f8710d20b4928e96ecc2ae7bd235fa5afd2aa64734f`），发行校验以 GitHub Release 实际资产为准（`dist/index.js` 2216793 B、`dist/index.css` 860023 B、`plugin.json` 1967 B、`release-provenance.json` 8320 B；本地 Windows 快照 1777741 B / SHA-256 `50c8153dda56dc0ef419be2df6b39c80f94009079ea2ed5ace0eed6fd5bbeba7`（gzip 665463 B / dist/index.js 2216811 B），字节数不同、散列不同，内容等价）。
- 本地候选构建（2026-12-28，v2026.12.51 本地 Windows 构建）：`dist/index.js` 2216811 B（gzip 665463 B，ratchet 上限 679,057 B、余 13594 B）、`dist/index.css` 860023 B、`dist/kernel.js` 53462 B、`package.zip` 1777741 B / SHA-256 `50c8153dda56dc0ef419be2df6b39c80f94009079ea2ed5ace0eed6fd5bbeba7`（本地快照留档；Release 实际资产已回写见上行）。
- 移动端走查修复（390×844 单行回执、标签/顶部瘦身、回执撤销 44×44 热区与移动审计项清零）、只读内核 MCP `lv_checkin`（stats/list_items/get_item_history/list_occasions，只读 SQL 守卫与 goja 内核包加固）、同步 lv-kit 2026.12.51 加固（PR #10）。
- 候选构建期本地验证（2026-12-28，本地 Windows 快照）：`pnpm build` ✅ EXIT=0；`pnpm check`（`tsc --noEmit`）✅；`pnpm check:bundle` ⚠️ WARN 665463 B（≤ 有效上限 679057 B，hard 700000 B 余 34537 B，ratchet 余 13594 B；未改预算 JSON）；`CI=true pnpm run check:release` ✅（release manifest 32 assets / rollback rehearsal 31 assets / `Release assets: v2026.12.51 checks passed`）；`node tests/release-assets.test.cjs`（候选期非 CI 校验本地 zip 摘要一致）✅；完整 `pnpm test` ✅ EXIT=0（首跑遇 `record-receipt` 临时目录 ENOENT 抖动，单独复跑与全量复跑均通过）；`ecosystem-reliability` ✅ 81/81；devkit `bazaar-check` ✅ **`BAZAAR_GATE_OK`**（issues 0，package.zip 31 entries）。
- 以上为发布记录与本地验证记录；本机 live 同步由后续发布流程执行，公开 Release 与已安装版本须分别实查。

## v2026.12.50 发布记录（已发布，live 待同步）

- 源码版本：`2026.12.50`（已发布；live 待同步）。

- Release 实际构建（2026-12-27，v2026.12.50 tag CI Linux，Release id 499498378，published 2026-12-27T11:54:58Z）：`package.zip` 1757382 B / SHA-256 `743570111fe2be825df08e9ecb55756c501dacd50c78aaf0d14097ac88164fac`；`package.zip.sha256` 已按 Release 实际资产回写（asset 78 B / digest `f64f5cdf827c8999d5c91530ad6c8925ae128ee22e19c847c41c749a3ce174bf`），发行校验以 GitHub Release 实际资产为准（`dist/index.js` 2213528 B、`dist/index.css` 857435 B、`plugin.json` 1906 B；本地 Windows 快照 1757420 B / SHA-256 `d43b05e0551324952edcf87cb10cddcd68132189c47989cadcc77a4510189f12`（gzip 664731 B / dist/index.js 2213546 B），字节数不同、散列不同，内容等价）。
- 本地候选构建（2026-12-27，v2026.12.50 本地 Windows 构建）：`dist/index.js` 2213546 B（gzip 664731 B，ratchet 上限 679,057 B、余 14326 B）、`dist/index.css` 857435 B、`package.zip` 1757420 B / SHA-256 `d43b05e0551324952edcf87cb10cddcd68132189c47989cadcc77a4510189f12`（本地快照留档；Release 实际资产已回写见上行）。
- 裸中文清零 22→0、关闭 12.22「非首卡主 CTA」验证债（隔离 SiYuan 3.9.1 真核 5 卡夹具 4 条件实拍）与 390×844 移动端底部撤销提示条被底栏遮挡修复（toastRect.bottom=769 ≤ navRect.top=779，撤销实测通过）。
- 以上为发布记录与本地验证记录；本机 live 同步由后续发布流程执行，公开 Release 与已安装版本须分别实查。
## v2026.12.48 发布记录（已发布，live 待同步）

- 源码版本：`2026.12.48`（已发布；live 待同步）。

- Release 实际构建（2026-12-27，v2026.12.48 tag CI Linux，Release id 499221019，published 2026-12-27T05:43:04Z）：`package.zip` 1755869 B / SHA-256 `fb73ccb51672e1d4992b979dce8a1a7c4f8b0bdcd9e7ec7ab808036f4121a0e7`；`package.zip.sha256` 已按 Release 实际资产回写（asset 78 B / digest `af96bd73491a83a209db6313f1d690894bb7dc1ee25b9d068bbebb997dfbd56d`），Release 另附 `dist/index.js` 2211749 B、`dist/index.css` 857126 B、`plugin.json` 1906 B 与 `release-provenance.json` 8077 B / asset digest `f183638a85d20bb08552088ae43656f0f36a8a5929b165043a634a9be929e017`，发行校验以 GitHub Release 实际资产为准（本地 Windows 快照 1755904 B / SHA-256 `4b3b356d82e08e84271d138f44a398cd66d1965ff51af060312dd9c0a2f3b311` 字节数不同、哈希不同、内容等价）。
- 本地候选构建（2026-12-27，v2026.12.48 本地 Windows 构建）：`dist/index.js` 2211767 B（gzip 664280 B，ratchet 上限 679,057 B、余 14777 B）、`dist/index.css` 857126 B、`package.zip` 1755904 B / SHA-256 `4b3b356d82e08e84271d138f44a398cd66d1965ff51af060312dd9c0a2f3b311`（本地快照留档；Release 实际资产产出后按 Linux CI 回写）。
- UI 现代化试点（弹窗动效 0.18s/末态 transform:none 去 forwards、等价重复规则清理、暗色/异色回退与错名 destructive 语义令牌收口、清理冗余 blur(2px)）、移动端实拍小修（新建打卡项底栏排版、浅色专注按钮对比度）与共享 lv-kit T0 同步（lock 30 项）。
- 以上为发布记录与本地验证记录；本机 live 同步由后续发布流程执行，公开 Release 与已安装版本须分别实查。
## v2026.12.43 发布记录（已发布，live 待同步）

- Release 实际构建（2026-12-25，v2026.12.43 tag CI Linux，Release id 496885678，published 2026-12-25T03:25:36Z）：`package.zip` 1756068 B / SHA-256 `91a69cafea490d426db7d839cd150b4e8810fad48620072cd7dc5566c69f5643`；`package.zip.sha256` 已按 Release 实际资产回写（asset 78 B / digest `ca73184d6dff557aec7289c179a29aba9c18a1ff2ba49a9275be8b8e495089d9`），Release 另附 `release-provenance.json` 8077 B / asset digest `487ab714db71f58790b8ea747ed5e3f82229d4cdc67e77f98fa2e31b113f120c`，发行校验以 GitHub Release 实际资产为准（本地 Windows 快照 1756068 B / SHA-256 `4c73757b7b3819981329716ecef0f7d289497779251b033ae8bba9109cedc256` 字节数相同、哈希不同、内容等价）。
- 本地候选构建（2026-12-25，v2026.12.43 本地 Windows 构建）：`dist/index.js` 2214754 B（gzip 664442 B，ratchet 上限 679,057 B、余 14615 B）、`dist/index.css` 857096 B、`package.zip` 1756068 B / SHA-256 `4c73757b7b3819981329716ecef0f7d289497779251b033ae8bba9109cedc256`（本地快照留档；Release 实际资产见上行，字节数相同、哈希不同、内容等价）。
- 撤销与补签、更多设置去轮询、自定义页签原生前进/后退与滚动恢复；回归测试见 `tests/w1-1243-checkin-core-ux.test.cjs`。
- 以上均为本地提交与本地验证记录，不代表已发布或已同步 live；发版仍需门禁、构建与验收复核。

## v2026.12.42 发布记录（已发布，live 待同步）

- Release 实际构建（2026-12-25，v2026.12.42 tag CI Linux，Release id 496754125，published 2026-12-25T00:19:33Z）：`package.zip` 1749557 B / SHA-256 `ecb394da9003a06971e613698f6d38a831ecb3de09883a24d7d388cf85a13a5b`；`package.zip.sha256` 已按 Release 实际资产回写（asset 78 B / digest `54be34d6ca14883bcecde12e8fda93eb781efb5be157c3207a4c5d178ef874a3`），Release 另附 `release-provenance.json` 8077 B / asset digest `68f7d1f58af26d301fe8313edf0dcbcd86f9486658a9664db4e0a6461155b528`，发行校验以 GitHub Release 实际资产为准（本地 Windows 快照 1749557 B / SHA-256 `fc30a3ffe885f3f3b5144426b491988f27c5fa7af7af1cba9fbe97516097073d` 字节数相同、哈希不同、内容等价）。
- 本地候选构建（2026-12-25，v2026.12.42 本地 Windows 构建）：`dist/index.js` 2210785 B（gzip 663112 B，ratchet 上限 679,057 B、余 15,945 B）、`dist/index.css` 857096 B、`package.zip` 1749557 B / SHA-256 `fc30a3ffe885f3f3b5144426b491988f27c5fa7af7af1cba9fbe97516097073d`（本地快照留档；Release 实际资产见上行，字节数相同、哈希不同、内容等价）。
- 更多页韧性修复：`more` 不依赖 `page-nav` 分包，分包失败/离线时仍显示 appearance/archived 等入口并可进入设置/归档；其它页保留失败提示与 `retry-chunk` 重试。
- 以上均为本地提交与本地验证记录，不代表已发布或已同步 live；发版仍需门禁、构建与验收复核。

## v2026.12.41 发布记录（已发布，live 待同步）

- Release 实际构建（2026-12-24，v2026.12.41 tag CI Linux，Release id 496459173，published 2026-12-24T18:11:58Z）：`package.zip` 1749815 B / SHA-256 `e934aab70833046a4d48644de615bb12a09c035d9778c918afd9fc137952e2bd`；`package.zip.sha256` 已按 Release 实际资产回写（asset 78 B / digest `ade3d195f0497cadaf1651f38fa653c22272bb6b9bc9a0437ef6c41e3c3d6b88`），Release 另附 `release-provenance.json` asset digest `d3c29996ae668c0c3e7b598a0a9a58aa7b0d43ef92c9eb38e8615332d03aefa4`，发行校验以 GitHub Release 实际资产为准（本地 Windows 快照 1749815 B / SHA-256 `db2994ea17a71a43bc2507af269301d659902a588543a1765a5873f76c7c98a3` 字节数相同、哈希不同、内容等价）。
- 本地候选构建（2026-12-25，v2026.12.41 本地 Windows 构建）：`dist/index.js` 2210776 B（gzip 663110 B，ratchet 上限 679,057 B、余 15,947 B）、`dist/index.css` 857096 B、`package.zip` 1749815 B / SHA-256 `db2994ea17a71a43bc2507af269301d659902a588543a1765a5873f76c7c98a3`（本地快照留档；Release 实际资产见上行，字节数相同、哈希不同、内容等价）。
- 主入口按需分包：非今日页使用的页面导航绑定拆为 `page-nav.chunk.js`（webpackChunkName:"page-nav"），首次进入 review/insights/archived/more 时加载并重渲染绑定；gzip 663,110 B（raw 2,210,776 B，ratchet 679,057 余 15,947 B）。
- 加载失败 fallback + 重试：复用 `chunk.failed/failedHint/init.retry` 与 `data-action="retry-chunk"`；错误态不自动重试，点击重试重新加载并恢复绑定。
- 以上均为本地提交与本地验证记录，不代表已发布或已同步 live；发版仍需门禁、构建与验收复核。

## v2026.12.40 发布记录（已发布，live 待同步）

- Release 实际构建（2026-12-24，v2026.12.40 tag CI Linux，Release id 496085429，published 2026-12-24T12:27:59Z）：`package.zip` 1748162 B / SHA-256 `bc3c9b733c2fb1d87afabcd3f9786263528eb8c3264f657c43b227f9482f83e8`；`package.zip.sha256` 已按 Release 实际资产回写（asset 78 B / digest `ad819b2991a51cfef8b973bd751ed5103238f9d7b78ce5d54760bfa094bd7c68`），Release 另附 `release-provenance.json` 7818 B / digest `4c85586513018cdc49348e6ebb2f145bc12b81b005b08673bec69f72d56b9233`，发行校验以 GitHub Release 实际资产为准（本地 Windows 快照 1748162 B / SHA-256 `1fc46c35dc6226f02df5cc6dd13c02ec8a146559ab4b9cb829a3f8afc2562414` 字节数相同、哈希不同、内容等价）。
- 本地候选构建（2026-12-24，v2026.12.40 本地 Windows 构建）：`dist/index.js` 2277180 B（gzip 678698 B，ratchet 上限 679,057 B、余 359 B）、`dist/index.css` 857096 B、`package.zip` 1748162 B / SHA-256 `1fc46c35dc6226f02df5cc6dd13c02ec8a146559ab4b9cb829a3f8afc2562414`（本地快照留档；Release 实际资产见上行，字节数相同、哈希不同、内容等价）。
- 窄屏编辑器页不再挂载内嵌提醒摘要（避免遮挡题型单选），今日页仍保留原有摘要展示与清理逻辑。
- 年度/月/周热力格改整网格单停靠点 roving tabindex（方向键/Home/End，Enter/Space 保留钻取；365→1 个 Tab 停靠点），年度 SVG 根改 role=group。
- Dock 窄态今日搜索框最小宽 112px；移动年度/定量热力均带横滚提示与左右渐隐 mask（保留完整横滚）；免死金牌弹窗移动端控件 ≥44px/输入 16px 并移除外联内联尺寸样式；热力年份导航按钮 44×44。
- 内嵌提醒摘要 section 增加 role=status / aria-live=polite / aria-atomic=true，读屏可播报。
- 以上均为本地提交与本地验证记录，不代表已发布或已同步 live；发版仍需门禁、构建与验收复核。

## v2026.12.39 发布记录（已发布，live 待同步）

- Release 实际构建（2026-12-24，v2026.12.39 tag CI Linux，Release id 495803946）：`package.zip` 1746334 B / SHA-256 `f3f181494d20e00da8a65d0b1ff154001525f77a690e73d938cd0565af485137`；`package.zip.sha256` 已按 Release 实际资产回写，发行校验以 GitHub Release 实际资产为准（本地 Windows 快照字节数相同、哈希不同、内容等价）。
- 本地候选构建（2026-12-24，v2026.12.39 本地 Windows 构建）：`dist/index.js` 2276709 B（gzip 678157 B，ratchet 上限 679,057 B、余 900 B）、`dist/index.css` 854367 B、`package.zip` 1746334 B / SHA-256 `12bd882961dd8622d2cbb3922b8ede60631856b209e187af45a744eae25d9fb5`（本地快照留档）。

- 窄屏每日提醒摘要改为页内卡片（不再压住今日概览与编辑器），逾期提醒不常驻；摘要传入根节点并清跨日/静音残留。
- 默认关闭提示改可关闭的内嵌条；移动顶栏显示日期与星期；打卡/撤销/AI 等待/教练等运行反馈中英 i18n 补齐；两处既有静态契约测试对齐真实守卫。
- 以上均为本地提交与本地验证记录，不代表已发布或已同步 live；发版仍需门禁、构建与验收复核。

## v2026.12.38 发布记录（已发布，live 待同步）

- Release 实际构建（2026-12-24，v2026.12.38 tag CI Linux，Release id 495469046）：`package.zip` 1746707 B / SHA-256 `3555a3b1ee9416b23b32ea6b11da9b6f24899a5e955dcffa7bd8c632bf4cc75c`；`package.zip.sha256` 已按 Release 实际资产回写，发行校验以 GitHub Release 实际资产为准（本地 Windows 快照字节数相同、哈希不同、内容等价）。
- 本地候选构建（2026-12-24，v2026.12.38 本地 Windows 构建）：`dist/index.js` 2277159 B（gzip 678816 B，ratchet 上限 679,057 B、余 241 B）、`dist/index.css` 852242 B、`package.zip` 1746707 B / SHA-256 `0ff79821b15e456041458837ba19a20f9723501b3454adb85f224b454de0e70a`（本地快照留档）。

- 回顾行内备注按 eventId 保存会话草稿（`historyNoteDrafts`，不落盘），切筛选/日期/工作区不丢未保存内容，保存/删除后清草稿；输入不触发持久化写入。
- 卡片「⋯」菜单新增「补卡（选日期）」并复用左滑补卡 `runBackfillFlow` 路径，首次进入 Today 展示一次性可关闭手势/菜单提示条；批量完成/跳过/归档前统一轻确认（取消不写入），批量完成回执携带整批 `eventIds` 并支持「撤销 ×N」一次恢复整批事件（单条撤销语义不变）。
- 体积置换：移除 14 个已退役未引用的中英文文案键对（`review.hero*` 7 个 + `occ.*Hint/*Aria` 7 个），新增 `today.menuBackfill` 等 U 项文案后主包 gzip 仍低于主仓 12.37 基线；不改预算 JSON 与本地存储格式。
- 以上均为本地提交与本地验证记录，不代表已发布或已同步 live；发版仍需门禁、构建与验收复核。

## v2026.12.37 发布记录（已发布，live 待同步）

- 同步共享 AI 安全修复 4 条（P2-4/5/6/7）：显式/共享 API Key 授权 source 白名单、模型原始响应不入错误文案与错误脱敏、AI 等待浮层唯一 id 与栈自清理、焦点记录/Tab 陷阱/关闭恢复；WP-11 legacy 全清零（8 分包由 TS 重建、compass 主包 B-02/C-08 修复、`legacyPatches: []`）；B-01 capture XSS/扩展名清洗与 focus-trap parentNode 判重。
- `release.yml` 切到 reusable-plugin-release 模板、Linux preflight 与 caller Node 24 对齐；不改用户 Markdown、预算 JSON 与本地存储格式。
- 本地候选构建（2026-12-23，v2026.12.37 本地 Windows 构建）：`dist/index.js` 2276551 B（gzip 678817 B，ratchet 上限 679,057 B、余 240 B）、`dist/index.css` 851860 B、`package.zip` 1746816 B / SHA-256 `73ef2951421de1cef10cadb29dcc55f8890330884a46643149ef87f70ed7114e`（本地快照留档）。
- Release 实际构建（2026-12-23，v2026.12.37 tag CI Linux，Release id 494518866）：`package.zip` 1746816 B / SHA-256 `4dd0a7fb9219ee4a0790036941e8f2f7fe48f104b54b564a048182d579ffa8b1`；`package.zip.sha256` 已按 Release 实际资产回写，发行校验以 GitHub Release 实际资产为准（本地 Windows 快照字节数相同、哈希不同、内容等价）。
- 以上为 v2026.12.37 已发布内容记录；本机 live 同步与发布后复核由后续发布流程执行。

## v2026.12.36 发布记录（已发布，live 待同步）

- 本地候选构建（2026-12-22，v2026.12.36 本地 Windows 构建）：`dist/index.js` 2277899 B（gzip 678921 B）、`dist/index.css` 851860 B、`package.zip` 1746844 B / SHA-256 `75331d4d5b9b6fd86b8a1d94c3dfdd06aeea3e417c37995cb3f9d03b16b7e1ea`（本地快照留档）。
- Release 实际构建（2026-12-22，v2026.12.36 tag CI Linux，Release id 493095347）：`package.zip` 1746844 B / SHA-256 `b0ab03832d21f037f8396657812a7585bee5f9618cf82c911a49bde6642c661e`；`package.zip.sha256` 已按 Release 实际资产回写，发行校验以 GitHub Release 实际资产为准（本地 Windows 快照字节数相同、哈希不同、内容等价）。
- 危险确认弹窗初始焦点改到「取消」按钮（`src/render/notice.ts`），`tests/mobile-dialog.test.cjs` 新增危险/普通确认焦点分派测试；普通确认保持确认按钮。
- 同步共享底座批次 0：vault 跨年联合备份/分片 fail-closed/quarantine、reconcile 去 300 篇截断/≤250 分批核验/SQL fail-closed、块助手 3.9 加密本 fail-closed、罗盘 z-index fallback 1350/Enter 收敛、AI 白名单/缓存隔离/secret 写入 fail-closed/Tier2 allowedHosts/`expectedOrigin` 绑定、通知中心保留原生 snackbar 静默归档；不改用户 Markdown、预算 JSON 与本地存储格式。
- 以上为 v2026.12.36 已发布内容记录；本机 live 同步与发布后复核由后续发布流程执行。

## v2026.12.34 发布记录（已发布，live 待同步）

- 本地候选构建（2026-12-21，v2026.12.34 本地 Windows 构建）：`dist/index.js` 2280051 B（gzip 679024 B）、`dist/index.css` 851860 B、`package.zip` 1748609 B / SHA-256 `cad9b08cd8686fd875528d475cd18c3f322c73ae015897ef8803c4a63c745d64`（本地快照留档）。
- Release 实际构建（2026-12-21，v2026.12.34 tag CI Linux，Release id 491277143）：`package.zip` 1748609 B / SHA-256 `04c9ea617fb1f62c4f2c384ba8db6c1ee1704dfdd0530db849897523e665ed4c`；`package.zip.sha256` 已按 Release 实际资产回写，发行校验以 GitHub Release 实际资产为准（本地 Windows 快照字节数相同、哈希不同、内容等价）。

- tag `v2026.12.33` 之后的本地提交：周负荷空态说明与回顾月历冻结标记字号 11px/9px→12px（`src/render/fragments.ts`、`src/render/review.ts`）；普通文本改用 `--lc-checkin-accent-text` / `--lc-checkin-success-text` / `--lc-checkin-danger-text` 对比度文本变体（`src/ui/components/_archived.scss`、`_base.scss`、`_review.scss`、`_today.scss`、`src/ui/polish.scss`）；`tests/ui-theme.test.cjs` 显式解析四套皮肤级联并锁定 4 皮肤互异矩阵断言（2/2）；不改共享 kit、预算 JSON、CSS 上限与本地存储格式。
- 以上为 v2026.12.34 已发布内容记录；本机 live 同步与发布后复核由后续发布流程执行。

## v2026.12.33 发布记录（已发布，live 待同步）

- 本地候选构建（2026-12-20，v2026.12.33 本地 Windows 构建）：`dist/index.js` 2280051 B（gzip 679025 B）、`dist/index.css` 851871 B、`package.zip` 1748612 B / SHA-256 `839aa9c4586a1dedc777a66c9f4961e7701ed45c57c343471155700a2bf98be3`（本地快照留档）。
- Release 实际构建（2026-12-21，v2026.12.33 tag CI Linux，Release id 490177588）：`package.zip` 1748612 B / SHA-256 `ae538b43400d5d329ea0487725e3517bc1209117cef6393fbfc9e41d5db1accf`；`package.zip.sha256` 已按 Release 实际资产回写，发行校验以 GitHub Release 实际资产为准（本地 Windows 快照字节数相同、哈希不同、内容等价）。
- tag `v2026.12.32` 之后的本地提交：移动端空间与密度规范 v1 第二批（按 doc#200：390 首屏完整可见打卡项 4→5；概览/连续卡 58.1→48px；补卡/免死金牌横幅 112.3→58.1px 单行化；分组/条目间距收紧；首卡 121.6→88.2px；44px 真实热区与 9 点命中矩阵；桌面 1440×900 零回归；深色/320×568/字体 130% 回归）；CSS 硬上限经孙堃批准 820→840 KiB（860,160 B，实测 851,855 B 余 8,305 B）。
- 以上为 v2026.12.33 已发布内容记录；本机 live 同步与发布后复核由后续发布流程执行。

## v2026.12.32 发布记录（已发布，live 待同步）

- 本地候选构建（2026-12-20，v2026.12.32 本地 Windows 构建）：`dist/index.js` 2280051 B（gzip 679025 B）、`dist/index.css` 838054 B、`package.zip` 1747110 B / SHA-256 `ea2907a5dbc4d65ce073f5cc94e918a2454756fca1e5aa69b6cec5be6ff71031`（本地快照留档）。
- Release 实际构建（2026-12-20，v2026.12.32 tag CI Linux）：`package.zip` 1747110 B / SHA-256 `1360c046e6a7802014fa1580ecbbd09dfc923320c348231e3f8cad4028ff4e4e`；`package.zip.sha256` 已按 Release 实际资产回写，发行校验以 GitHub Release 实际资产为准（本地 Windows 快照字节数相同、哈希不同、内容等价）。

- tag `v2026.12.31` 之后的本地提交：共享 kit P1 批次（KIT-01 顶栏收敛精确 8 插件白名单与关闭/最后 owner 恢复；KIT-13 bridge 循环/重入防护与 caller-proof 懒重试；KIT-06 AI 路由策略拒绝降级不中断与 source 感知 `isConfigured`；KIT-07/08 统一 secret-host 单写入口、gate 默认拒绝、router/notice 接入与 12px 对齐；KIT-09 流式 reader try/finally 释放与仅 404/405 回退；KIT-10/11 router/gate/ui-prefs/notice 显式 install 生命周期、最后 owner 清理与全局别名可恢复；KIT-04 原生 snackbar 先投递后隐藏与升级文案收窄；KIT-05 外部弹窗收拢默认关闭、压缩块只隐藏不代点与可恢复）；本仓 CI 收口与补充小批（CI-A-04 内核调用统一入口、CI-B-02 features 文案 i18n 键化、CI-A-03 分片水合 manifest 修订缓存/旧清单强制回读/并发合并/孤儿兜底/空 manifest 隔离、visual-qa 空字符串缺失修复、verify 安装 Playwright Chromium、`lv-secret-host` 静态导入收口）。
- 以上为 v2026.12.32 已发布内容记录；本机 live 同步与发布后复核由后续发布流程执行。

## v2026.12.31 发布记录（已发布，live 待同步）

- 本地候选构建（2026-12-20，v2026.12.31 本地 Windows 构建）：`dist/index.js` 2218432 B（gzip 660614 B）、`dist/index.css` 838054 B、`package.zip` 1729367 B / SHA-256 `3431e006c43a728dcea2425d0216bd050557ad3787ead830312a027e767847f8`（本地快照留档）。
- Release 实际构建（2026-12-20，v2026.12.31 tag CI Linux）：`package.zip` 1729367 B / SHA-256 `3be9a180078c03dea446a1faf8859fbfe3afdce879f672b87f5179311a5ac484`；`package.zip.sha256` 已按 Release 实际资产回写，发行校验以 GitHub Release 实际资产为准（本地 Windows 快照字节数相同、哈希不同、内容等价）。

- tag `v2026.12.30` 之后的本地提交：数据安全与代码审查吸收——CI-A-01 分片读三态化/manifest 非法结构隔离阻断、CI-A-02 冲突副本墓碑归并/跨副本隔离、CI-A-09 Tier2 收件箱加载合并、CI-A-08 锚点归属分批批量 SQL（受内核 64 行上限约束，≤50/批+LIMIT 50）、CI-B-01 样式限域 `.lc-checkin`、CI-B-03 统一分钟单位判定；KIT-02 快照/DR 脱敏无损化。
- 以上为 v2026.12.31 已发布内容记录；本机 live 同步与发布后复核由后续发布流程执行。

## 遗留编号速查（本仓相关）

- 已发布 `v2026.12.28`：`K-01` 通知套件零行为瘦身、`K-02` 罗盘拆 `lv-kit-capture.js` 懒分包（备份/恢复归 `lv-kit-vault.js`）。
- 本地候选（未发布）：`C-01` 日记失败原因 i18n 映射并保留 `showJournalTargetFailure` 真实原因；`C-02` 日记块缓存自愈（updateBlock 非 0 清缓存并回退 appendBlock 一次）；`C-03` 清锚点改 `null` + 自定义图标 fetch 超时；`C-04` `polish.scss` 粗指针 40→44px；`K-03` 日记建档失败原因对外透传；`Q-01` 层级令牌统一。
- 后移/属其他仓（不在本仓本版）：`P-08`（人脉）、`F-07`（闪卡今日决策面板）、`X-04`（常用行内简码×变量表单）、`E-06`（考试跨天阶梯/顽固错题）；完整清单见根仓方案 §六《12.22 遗留与验证债（逐项验收清单）》。

## 12.22 NOT_TESTED 与已知验证边界

以下均为验证债，**不得写成 PASS**：
- ~~12.22 桌面走查：打卡「非首卡主 CTA」仅单测，未做真实走查（NOT_TESTED）。~~ 已关闭（2026-12-27 隔离 SiYuan 3.9.1 真核走查）：5 张打卡卡夹具下在桌面 1440×900 浅/深与移动 390×844 浅/深 4 条件真实点击非首卡「打卡」主 CTA——目标卡事件 0→1 且其他卡事件不变、卡片进入完成态并可撤销；按钮桌面 100×44 / 移动 44×44、命中测试全过、0 横向/内部溢出、0 页面/控制台/HTTP 错误、`hostUnchanged=true`；移动端底部撤销条实测浮于底栏导航之上（`toastRect.bottom=769 ≤ navRect.top=779`，零重叠）且「撤销」按钮 44px 命中全过并真实点击确认事件回退（撤销实测通过）（四条件实拍与 `report.json` 归档本轮 scratch，不入仓）。同步复核 `C-01..C-04` 已在 `main` 生效：C-01 `showJournalTargetFailure` 原因映射（`journal-failure-reason-i18n` 通过）；C-02 `writeJournalEntry` 的 `updateBlock` 非 0 清坏缓存并回退 `appendBlock` 一次；C-03 `clearAnchorAttr` 传 `null` + 自定义图标 `fetch` `AbortController` 超时；C-04 `src/ui/polish.scss:1535-1541` 粗指针/窄屏 `min-height:44px`（`wo05-wave1-contract` 通过）。
- 真机/Android 模拟器：软键盘、返回键、旋转/安全区、`(hover:none)`、真实触摸惯性未验收（AVD `coolapk` 可用，Chrome 访问评审内核待试）。
- 真实服务与多端：真实 AI provider/额度、跨设备同步冲突、双物理设备验证未验收；12.22 本轮未运行真机走查，不改用户 Markdown。
- 12.22 走查 NOT_TESTED 中的闪卡移动复习空态、管家引导横滑、闪卡导入冲突确认框动态态为其他仓夹具项，不在本仓验收范围。

## 开放待办与历史归档

- 当前开放待办只在本文件维护。
- 历史 TODO/ROADMAP/backlog 池已移至 [docs/archive/README.md](archive/README.md)，原路径（除特殊说明外）保留短指针。
- 归档注记：已落地代表项：`correlation-insights` 相关能力已在代码/测试中落地，旧池中仍显示 open 的条目不再重复排期（以当前实现与测试为准）。原 `TODO.md` 顶部已注明开放待办曾迁至 `docs/BACKLOG-SINGLE-SOURCE.md`，现统一收口到 `docs/CURRENT-STATUS.md`。
- 版本与发布状态以 README/CHANGELOG 与 docs/releases/ 为准：已发布 `v2026.12.28`（GitHub Release）为共享底座 K-01/K-02 分包同步与契约夹具更新，无行为变化；本地候选见文首。
