# 更新日志 (CHANGELOG)

本文档记录小驴打卡（`siyuan-checkin`）的版本更新演进。

---

## [v2027.1.1] - 2027-01-02

### 2027.1.1 · 全线收尾版：T-W4-07 共享契约 + 四原语第二批兼容读门禁 + kit PR2 投影（打卡）
> 承接 `v2027.1.0`。本版为 `v2027.1.1` 收尾发版之打卡仓（PR #124–#128）：接入 T-W4-07 PR4 共享内核端点契约与 4.0 schema 字段级 diff；四原语第二批兼容读门禁（主档 `checkin-store` v2→v3、`checkin-focus-diagnostics` v1→v2，真实历史快照 + 未知/未来版本 fail-closed 并隔离原文）；同步根仓 #109 kit 内部四原语（notice-kit/ai-hub host-readonly 收口 + lv-kernel-mcp/lv-secret-host/ecosystem-bridge-kit 日志环迁 bounded-log）投影与 lock；依赖升级与 `postcss` 测试修复。不改用户 Markdown 与预算 JSON；`package.zip.sha256` 与发布说明已按 Release 实际资产回写。

- **T-W4-07 PR4 共享内核端点契约（PR #125）**：新增 `tests/kernel-endpoint-contract.test.cjs` 与契约 fixture（共享 39 端点 / 4 nonKernel，`subsetSha256` 封条 + 4.0 schema 字段级 diff），保留既有契约测试。
- **四原语第二批兼容读门禁（PR #127）**：新增 `src/storage/compat-read-boundary.ts` 并接入 `lv-boundary-schema`（`compatVersions` + 串行 `migrate`）：主档 `checkin-store` v2→v3（缺 `version`/v1 沿用 `normalizeStore` 容错入链），番茄完成诊断档案 `checkin-focus-diagnostics` v1→v2（复用 `normalizeCompletionIssueArchive`）；未知/未来版本 fail-closed 并隔离原文到 `checkin-store.quarantine.json` / `checkin-focus-diagnostics.quarantine.json`，未知诊断档案本会话不写回覆盖；新增 4 份真实历史快照 fixtures + `tests/checkin-schema-history-compat.test.cjs`。
- **kit PR2 投影同步（PR #128）**：同步根仓 #109 的 6 个投影/lock 文件（`lv-notice-kit` 2 处 `isHostReadOnly` 收口，`lv-kernel-mcp` / `lv-secret-host` / `ecosystem-bridge-kit` 三处日志环迁 `trimBoundedLogEntries`，`tests/ecosystem-reliability/_helpers.cjs`、`.lv-kit.lock.json`；每仓 +28/-11）；根仓 `check-kit --lock` 8/8 全绿。
- **依赖与测试修复（PR #124/#126）**：`@playwright/test`/`playwright` 1.66.0→1.66.1、`postcss` 8.5.28→8.5.35、`webpack` 5.113.0→5.114.2；`postcss` 测试改按声明依赖解析并补 devDependency；Dependabot PR #62 由等价 PR #126 接替并关闭。
- **Release 实际资产（2027-01-02，v2027.1.1 tag CI Linux，release id `507096106`，published `2027-01-02T01:07:53Z`）**：`package.zip` 1,830,135 B / SHA-256 `d4a80ab05050e084b691cdd21de0f58acbf0f304b0160f9b56c7dc0cea7fbdfc`；`package.zip.sha256` 已按 Release 实际资产回写（78 B asset digest `4412d16a89faa0a9fae2e8c2cdde127d4ed0e097dd716869725bb51408c6af28`）；Release 另含 `release-provenance.json` 9,709 B / SHA-256 `1dbacb028ded4873ae656da6c86773a1d37ee9b27edb90016209b0bc5ec4aa1d`。
- **验证口径**：`pnpm check`、`pnpm build`、`pnpm check:bundle`、全量 `pnpm test`（250 个测试文件全部通过）、`pnpm test:mobile`、`CI=true pnpm run check:release`、`pnpm test:ecosystem:reliability`、`node scripts/check-redlines.mjs`、`bazaar-release-preflight`、`bazaar-check` 与 PR CI 复核；`v2027.1.1` 已发布 GitHub Release（release id `507096106`，published `2027-01-02T01:07:53Z`）。

## [v2027.1.0] - 2027-01-01

### 2027.1.0 · SQL 无 LIMIT 清零 + O6 strict、四原语加固与首批接入（打卡）
> 承接 `v2026.12.75`。本版为 `v2027.1.0` 统一发版之打卡仓（PR #119–#121）：同步根仓 2027.1.0 lv-kit 投影（`lv-host-readonly` / `lv-window-bus` / `lv-bounded-log` / `lv-boundary-schema` 四原语加固 + `ecosystem-bridge-kit` B8 写调用 `unknown` fail-closed 与默认串行）；清零剩余 SQL 无 LIMIT 查询并纳入 O6 默认 strict 门禁；首批接入宿主只读守卫（文档写入口/密钥写入统一 `isHostReadOnly()`）与有界日志（AI 草稿历史、审计存储接入 `trimBoundedLogEntries`）；同步 `!important` 基线 6,697/138。不改用户 Markdown 与预算 JSON；`package.zip.sha256` 与发布说明已按 Release 实际资产回写。

- **SQL 无 LIMIT 清零 + O6 默认 strict（PR #120）**：`src/features/occasion-siyuan-sync.ts` 任务子块查询追加 `LIMIT 1`；`src/index.ts` reconcile 属性查询追加显式 `LIMIT 256`；根仓 `check-redlines` O6 门禁切默认 `strict`（保留应急 warn 降级），打卡仓 hits=0。
- **四原语加固与 kit 投影（PR #120）**：`src/render/core/{lv-host-readonly,lv-window-bus,lv-bounded-log,lv-boundary-schema}.ts` 与 `src/ecosystem-bridge-kit.ts` 同步至 2027.1.0 投影（`.lv-kit.lock.json` `generated=54`；host-readonly 统一信号含 `isPublish`/`config.readOnly`，window-bus dispose 真解绑，bounded-log 排序/上限统一，boundary-schema 兼容读；B8 桥接写调用 `unknown` 不重复执行）。
- **宿主只读首批接入（PR #121）**：`weread-secret.ts`、`lv-ai-router.ts`、`lv-secret-host.ts` 切换 `isHostReadOnly()` 统一口径（保留 `readOnlyFallback`/只读提示语义）；`lifelog-reconcile.ts`、`bind-editor.ts`、`settings-bind.ts` 与 `index.ts` 文档写入口统一只读拦截并给出可见提示（新增 `i18n` key `hostReadOnlyBlocked`）；不拦插件本地状态持久化。
- **有界日志首批接入（PR #121）**：`src/features/ai-draft-governance.ts` 草稿历史（20 条上限 + 7 天 TTL）与 `src/model.ts` 审计存储（50 条上限）接入共享 `trimBoundedLogEntries`，保留原顺序与 `droppedCount` 语义；新增 `tests/ai-draft-history-governance.test.cjs` 等回归。
- **红线基线（PR #119）**：同步根仓 `!important`/`position:fixed` 基线至 6,697/138。
- **Release 实际资产（2027-01-01，v2027.1.0 tag CI Linux，release id `506660135`，published `2027-01-01T16:24:58Z`）**：`package.zip` 1,827,726 B / SHA-256 `1812ce330ce4b2a1f964dff1458d843be646e4a3ad6eb7e96e410bc73f9f1dc3`；`package.zip.sha256` 已按 Release 实际资产回写（78 B asset digest `ecbf8d885e8b5400c9f42a1bd313a866486481cfc1002fcb5fd8d565a413029a`）；Release 另含 `release-provenance.json` 9,709 B / SHA-256 `16d3f3a69b8f484aafc16e3e4b96fabc5aa4162b9bc7549e9759c9de6acff7ef`。
- **验证口径**：`pnpm check`、`pnpm build`、`pnpm check:bundle`、全量 `pnpm test`、`pnpm test:mobile`、`CI=true pnpm run check:release`、`pnpm test:ecosystem:reliability`、`node scripts/check-redlines.mjs`、`bazaar-release-preflight`、`bazaar-check` 与 PR CI 复核；`v2027.1.0` 已发布 GitHub Release（release id `506660135`，published `2027-01-01T16:24:58Z`）。

## [v2026.12.75] - 2027-01-01

### 2026.12.75 · 数据安全与边界修复：B1 卸载冲刷/B4 共享密钥锁/B5 分批 LIMIT 防截断与底座同步（打卡）
> 承接 `v2026.12.74`。本版为 `v2026.12.75` 统一发版之打卡仓（PR #116 + 根仓 PR #94/#95）：同步共享底座 `lv-sync-safe-persist`（卸载冲刷 + 60s `maxSyncingMs` 看门狗）、`lv-http`（错误体超时竞争）、`lv-batch-write`（去硬编码中文/默认告警/摘要去重）；打卡 `onunload` 接入 `disposeAsync()` 卸载前冲刷；微信读书密钥写入迁入 `lv-secret-host` 共享锁单入口；`readBindingBlocks` 与 `ingestYeguif` pending 回查改为每批 `<=50` + 显式 `LIMIT 50`（杜绝内核 64 行截断漏查与误删 pending）。不改用户 Markdown 与预算 JSON；`package.zip.sha256` 与发布说明已按 Release 实际资产回写。

- **B1 卸载前冲刷与看门狗（PR #116 / 根仓 PR #94）**：`src/storage/sync-safe-hub.ts` 新增 `disposeAsync()`/`dispose({flush:true})`（先解绑 sync 监听并清 `syncing` 再冲刷暂存）；`src/index.ts` `onunload` 在拆除预算 `waitWithinDeadline` 内等待冲刷；新增卸载回归测试。
- **B4 密钥写入迁共享锁（PR #116）**：`src/features/weread-secret.ts` `saveWereadSecretToHost` 改走 `lv-secret-host`（会话 `siyuan-checkin` / 槽位 `lv_checkin_weread_api_key`），保留只读/非管理员/超时/`readOnlyFallback` 语义并补并发回归。
- **B5 分批 LIMIT 防 64 行截断（PR #116）**：`readBindingBlocks` 与全量复扫新发现的 `ingestYeguif` pending 回查均改为每片 `<=50` 并显式 `LIMIT 50`（任一分片失败 fail-closed 不清 pending）；新增 130 绑定与 90 pending 回归测试。
- **底座同步与生态项（根仓 PR #94/#95）**：同步 `lv-sync-safe-persist.ts`、`lv-http.ts`、`lv-batch-write.ts`（`.lv-kit.lock.json` `generated=54`）；根仓新增 O6 SQL 无 LIMIT 静态门禁（默认 warn + strict 开关）并清理废弃 `release-main` 文档（O2）。
- **Release 实际资产（2027-01-01，v2026.12.75 tag CI Linux，release id `506320206`，published `2027-01-01T09:36:09Z`）**：`package.zip` 1,825,766 B / SHA-256 `f170e498620c76704454ede93cb40dc0a2716fe34c533fa20f09d0182bc48857`；`package.zip.sha256` 已按 Release 实际资产回写（78 B asset digest `500ec60d1c9df80563ce99f8690f0e76e20b54e1dfdfb06b1110792bd0127f80`）；Release 另含 `release-provenance.json` 9,713 B / SHA-256 `91f7248c05309fb6aed76c5e339edaa8f4d52f93f7130cc9a9a9ac9e0a156fba`。
- **验证口径**：`pnpm check`、`pnpm build`、`pnpm check:bundle`、全量 `pnpm test`、`pnpm test:mobile`、`CI=true pnpm run check:release`、`pnpm test:ecosystem:reliability`、`node scripts/check-redlines.mjs`、`bazaar-release-preflight`、`bazaar-check` 与 PR CI 复核；`v2026.12.75` 已发布 GitHub Release（release id `506320206`，published `2027-01-01T09:36:09Z`）。

## [v2026.12.74] - 2027-01-01

### 2026.12.74 · WP2 共享 kit 浅色对比度加深与 `notice-kit` 字号下限 12px（打卡）
> 承接 `v2026.12.72`。本版为 `v2026.12.74` 统一发版之打卡仓：同步根仓 PR #90（Stage B PR #113），将共享 `lv-ui` 浅色 `--lvx-text-muted` 由 `#26262ea3` 加深至 `#26262eb0`（canvas 4.48→5.23、surface 4.63→5.44、sunken 4.30→4.99；暗色 `#ececf3a8` 不变），同步更新打卡独有的本地副本 `src/render/lv-ui-lite.ts:6` 同值；`lv-notice-kit.ts` 7 处 `<12px` 字号统一抬至 `12px`。根仓 `wp2-whitelist.json` 已从 8 条清至仅剩 4 条已批准例外（PR #91）。不改业务功能、用户 Markdown 与预算 JSON；`package.zip.sha256` 与发布说明已按 Release 实际资产回写。

- **共享 `lv-ui` muted 对比度加深（PR #113 / 根仓 PR #90）**：`src/render/ui/lv-ui.css`、`src/render/ui/lv-ui.ts` 与本仓本地副本 `src/render/lv-ui-lite.ts:6` 同步将浅色 `--lvx-text-muted` 由 `#26262ea3` 调至 `#26262eb0`，清零 3 条 `checkin-lvui-*` 边界白名单；暗色 `#ececf3a8` 保持不变。
- **共享 `lv-notice-kit.ts` 字号下限 12px（PR #113 / 根仓 PR #90）**：`.lv-notice-more` / `.lv-notice-source-badge` / `.lv-notice-repeat` / `.lv-notice-btn` / `.lv-notice-btn--mute` / `.lv-notice-capsule-action` / `.lv-entry-moon` 7 处 `<12px` 统一抬至 `12px`，清零 `checkin-render-notice-kit-copy` 白名单。
- **WP2 验证与收口（根仓 PR #91）**：8/8 仓 `wp2-gates` 0 失败 / 0 失效（打卡 10→0，白名单 8→4）；打卡真浏览器 findings 36→18（目标项清零、0 回归）、8 仓夹具 30→10（0 回归）。
- **Release 实际资产（2027-01-01，v2026.12.74 tag CI Linux，release id `506139216`，published `2027-01-01T04:53:21Z`）**：`package.zip` 1,826,826 B / SHA-256 `091e3aa02fe40226d02514a2b1ea5a14f484c85903649b0f0e61889fff3a9832`；`package.zip.sha256` 已按 Release 实际资产回写（78 B asset digest `fe21c84c5c30340143206c2fab939b89061900cc77a5ab4e2ffa29f63e46831a`）；Release 另含 `release-provenance.json` 9,713 B / SHA-256 `7ae88802159685b05badb2fff18aac80e65e898260ecc30fa3698cd4856a7ca3`。
- **验证口径**：`pnpm check`、`pnpm build`、`pnpm check:bundle`、全量 `pnpm test`、`pnpm test:mobile`、`CI=true pnpm run check:release`、`pnpm test:ecosystem:reliability`、`node scripts/check-redlines.mjs`、`bazaar-release-preflight`、`bazaar-check` 与 PR CI 复核；`v2026.12.74` 已发布 GitHub Release（release id `506139216`，published `2027-01-01T04:53:21Z`）。

## [v2026.12.72] - 2027-01-01

### 2026.12.72 · i18n 别名收尾、共享原语（IME/HTTP/IAL/sync-safe/只读/3.8）与测试分片（打卡）
> 承接 `v2026.12.71`。本版为 2026.12.72 统一发版之打卡仓：移除 2 份冗余 i18n 别名副本并下调 `index.js` 棘轮至 525,000 B；统一 keydown IME 守卫、补齐 fetch 超时 abort 与外链 `noopener`；`ecosystem-reliability` 拆分为 5 分片 + 薄 shim（lock generated=54）；非 L0 `loadData/saveData` 汇聚接入 `lvSyncSafePersist`；接入共享 `lv-ial` / `lv-http`；收敛 `kernel-readonly` 与 `isKernel38Host` 薄壳。不改用户 Markdown 与本地存储格式；`package.zip.sha256` 与发布说明已按 Release 实际资产回写。

- **i18n 冗余别名清理与棘轮下调（PR #104 / T-W2-09 收尾）**：移除 2 份冗余 i18n 别名副本，`index.js` ratchet 由 665,743 B 下调至 525,000 B。
- **IME / fetch 超时 / 外链安全 / 共享 HTTP/IAL（PR #105 / #107 / #109 / T-W2-16）**：keydown IME 守卫统一接入共享 `isImeComposing`；`rawKernelFetch` / `setSecrets` / i18n fetch 改为真正超时 abort，外链补 `noopener`；`lifelog-append.ts` 与 `occasion-siyuan-sync.ts` 接入 `formatIalLine` / `appendIalLine`，`weread-secret.ts` 接入 `fetchWithTimeout`。
- **可靠性测试分片同步（PR #106 / T-W4-02 Stage B）**：同步 `tests/ecosystem-reliability.test.cjs` 薄 shim + 6 分片文件（81/81）。
- **sync-safe 持久化汇聚（PR #108 / T-W2-12）**：新增 `src/storage/sync-safe-hub.ts`，非 L0 `loadData/saveData` 接入 `lvSyncSafePersist`（同步中暂存、sync-end 2500ms 合并一次、内容摘要短路、卸载 dispose），L0 分支保持不变。
- **只读与 3.8 适配器归位（PR #110 / T-W2-17）**：`kernel-readonly` 与 `isKernel38Host` 收敛为共享 lv-kit 薄壳，lock generated=54。
- **Release 实际资产（2027-01-01，v2026.12.72 tag CI Linux，release id 505961717，published 2027-01-01T00:12:19Z）**：`dist/index.js` 1,707,093 B（gzip 525,976 B，ratchet 535,500 B / hard 700,000 B）、`dist/index.css` 702,336 B、`dist/kernel.js` 57,751 B、`dist/plugin.json` 2,629 B（version `2026.12.72`）、`package.zip` 1,827,295 B / SHA-256 `8e20d9348fc4a8981de7bfdc9a488e8a3555f11f74e64de3389b776cb0960878`；`package.zip.sha256` 已按 Release 实际资产回写（78 B asset digest `11af13fb2d5248c5f7ca0d499956a97fff8430e31738975921cbc4e7d8f17bd0`）；Release 另含 `release-provenance.json` 9,713 B / SHA-256 `8349049cd6496a4ea493aa2e6e17ca23e9c8d3e97681d823d8e189ff1ff630a6`。
- **验证口径**：`pnpm check`、`pnpm build`、`pnpm check:bundle`、全量 `pnpm test`、`pnpm test:mobile`、`CI=true pnpm run check:release`、`pnpm test:ecosystem:reliability`、`node scripts/check-redlines.mjs` 与 PR CI 复核；`v2026.12.72` 已发布 GitHub Release（release id `505961717`，published `2027-01-01T00:12:19Z`）。

## [v2026.12.71] - 2026-12-31

### 2026.12.71 · W5-B3 P3-2a–2g sharedSlots 迁移与 12.71 Stage B sync-kit（打卡）
> 承接 `v2026.12.70`。本版为 2026.12.71 统一发版之打卡仓：同步 W5-B3 P3-2a–2g 将 55 个旧全局键迁入 canonical sharedSlots（P3-0 死清理已含于 12.70）；基于根仓冻结 master `4dd62d07` 执行 Stage B `sync-kit --emit-lock`（PR #101），`.lv-kit.lock.json`（generated=45）同步 `lv-notice-kit.ts` / `core/lv-doctor.ts` / `core/lv-shared-slots.ts` 与 6 个重建 chunk（ai-hub/ba-store/compass/compass-settings/daily/dock），无新增 public 文件名，`plugin.json` 未改（`publish.resources` 保持 23 项）。不改用户 Markdown、预算 JSON、本地存储格式；`package.zip.sha256` 与发布说明已按 Release 实际资产回写。

- **W5-B3 P3-2a–2g sharedSlots 迁移（根仓 PR #69/#70/#71/#72/#74/#75）**：notice-kit / lv-doctor / ai-hub / ba-store / compass / compass-dock / compass-daily / compass-settings 累计 55 键迁入 canonical sharedSlots（legacy mirror 保留，旧插件读写 `__LV_*__` 兼容）；P3-0 死清理已含于 12.70。
- **Stage B sync-kit（PR #101，根仓 `4dd62d07`）**：`.lv-kit.lock.json` generated=45（sourceCommit `2397956b`）；更新 `public/lv-kit-ai-hub.js` / `lv-kit-ba-store.js` / `lv-kit-compass.js` / `lv-kit-compass-daily.js` / `lv-kit-compass-dock.js` / `lv-kit-compass-settings.js` 与 `src/render/lv-notice-kit.ts` / `src/render/core/lv-doctor.ts` / `src/render/core/lv-shared-slots.ts`；无新增 public 文件名，`plugin.json` 未改；capture / reconcile / vault 分包字节 0 变化。
- **测试夹具适配（提交 `01c73ba6`）**：`tests/gh6-degraded38-banner.test.cjs`、`tests/journal-target-encrypted-notebook.test.cjs`、`tests/wo05-wave1-contract.test.cjs` 在临时目录 transpile lv-doctor 时一并 transpile `core/lv-shared-slots.ts` 与 `core/lv-runtime-v2.ts`（各 +2 行）。
- **12.71 公共底座**：kit 分包实测（raw / gzip）：`lv-kit-ai-hub.js` 98,589→100,939（+2,350/+652）、`lv-kit-ba-store.js` 213,288→221,067（+7,779/+2,680）、`lv-kit-compass.js` 270,666→272,596（+1,930/+565）、`lv-kit-compass-daily.js` 47,518→54,891（+7,373/+2,584）、`lv-kit-compass-dock.js` 132,075→139,478（+7,403/+2,686）、`lv-kit-compass-settings.js` 136,529→138,593（+2,064/+571）；未改预算阈值。
- **本地构建（2026-12-31，Windows，v2026.12.71 发版准备）**：`dist/index.js` 1,695,046 B（gzip 521,129 B，ratchet 679,057 B / hard 700,000 B）、`dist/index.css` 702,336 B、`dist/kernel.js` 53,676 B、`dist/plugin.json` 2,629 B（version 2026.12.71）、`package.zip` 1,957,751 B / SHA-256 `3e90a5eb9fa040fd0a9e32cd3c59169126a7dcd010ca025ec29c8e3d06c99e45`（本地 Windows 快照；已按 Release 实际资产回写）。
- **版本与文档**：`package.json` / `plugin.json` / `src/version.ts`、中英文 README、`CHANGELOG.md`、`docs/CURRENT-STATUS.md` 与新增 `docs/v2026.12.71-change-log.md` / `docs/releases/release-notes-2026.12.71.md` 同步 `2026.12.71`；README 仅最新 `v2026.12.71` 直显，旧版保留在折叠区。

- **发布回执**：v2026.12.71 已由 tag CI 发布 GitHub Release（release id 505426250，published 2026-12-31T13:57:47Z）；Linux CI 构建 `package.zip` 1,957,748 B / SHA-256 `49bb92900dbeaaf1627da00d2e68f619c260af69ae2669e3d903186bb47cd017`；`package.zip.sha256` 已按 Release 实际资产回写（78 B，asset digest `1a5380e187eb1435b17b193fb4bf07b4bdd0d7e6c64b737e8e40eb3cf9fb4540`）；Release 另含 `release-provenance.json` 10221 B / SHA-256 `4cf3c5b909246bf86ec94aedcf8ce891d8694642ca3e08a36e268715110db10d`。
- **验证口径**：`pnpm check`、`pnpm build`、`pnpm check:bundle`、全量 `pnpm test`、`pnpm test:mobile`、`CI=true pnpm run check:release`、`pnpm test:ecosystem:reliability`、`node tests/accessibility-audit.test.cjs`、`node tests/visual-qa.cjs`、`node tests/mobile-touch-main-action.cjs`、`node scripts/check-redlines.mjs` 由 PR CI 复核；发布资产以 `v2026.12.71` tag CI Release 实际资产为准。

## [v2026.12.70] - 2026-12-31

### 2026.12.70 · compass-daily 分包与 12.70 Stage B sync-kit（打卡）
> 承接 `v2026.12.69`。本版为 2026.12.70 统一发版之打卡仓：基于根仓冻结 master `7bee932a` 执行 Stage B `sync-kit --emit-lock`（PR #98），`.lv-kit.lock.json`（generated=45）新增 `public/lv-kit-compass-daily.js` 分包；同步 notice-kit #67 host bridge `extractAppendIds` 修复、P2 第四波 6 键迁入 sharedSlots 与 P3-0 死清理。不改用户 Markdown、预算 JSON、本地存储格式；`package.zip.sha256` 与发布说明已按 Release 实际资产回写。

- **Stage B sync-kit（PR #98，根仓 `7bee932a`）**：`.lv-kit.lock.json` generated=45（新增 `public/lv-kit-compass-daily.js` 47,518 B raw / 17,056 B gzip）；同步 `public/lv-kit-ai-hub.js` / `lv-kit-compass.js` / `lv-kit-compass-settings.js` 与 `src/render/core/lv-shared-slots.ts` / `lv-focus-trap.ts` / `lv-notice-kit.ts` / `lv-safe-mode.ts`；`plugin.json` `publish.resources` 收录 daily。
- **测试夹具适配**：`tests/v4-slim-checkin.test.cjs` required kitName 补 `lv-kit-compass-daily.js`；`tests/batch1-ux-fixes.test.cjs`、`tests/walkthrough-p0-p1-fixes.test.cjs` 的 focus-trap VM 补 `core/lv-shared-slots` require；`tests/diary-zone-bypass.test.cjs` 补 `window=globalThis`；`tests/daily-note-dedup-and-health-guard.test.cjs` 预注册 daily 与 `render/core` 模块、导出 `resolveOrCreateTodayDailyNoteResult` 并放宽静态断言；`tests/journal-templates.test.cjs` 静态源纳入 daily。
- **12.70 公共底座**：随锁同步 P2 第四波 6 键（`__LV_SAFE_MODE__` / `__LV_SAFE_MODE_RECOVER__` / `__LV_FOCUS_TRAP_STACK__` / `__LV_PORTAL_CLOSERS__` / `__LV_ECOSYSTEM_TOGGLES_CACHE_V1__` / `__LV_MUTE_SYNC_BAG__`）迁入 sharedSlots、P3-0 死清理与 #67 `buildChunkHostBridge` 修复；未改预算阈值。
- **本地构建（2026-12-31，Windows，v2026.12.70 发版准备）**：`dist/index.js` 1,691,784 B（gzip 519,976 B，ratchet 679,057 B 余 159,081 B，hard 700,000 B 余 180,024 B）、`dist/index.css` 702,336 B、`dist/kernel.js` 53,676 B、`dist/plugin.json` 2,629 B（version 2026.12.70）、`package.zip` 1,946,089 B（本地 Windows 快照；已按 Release 实际资产回写）。
- **版本与文档**：`package.json` / `plugin.json` / `src/version.ts`、中英文 README、`CHANGELOG.md`、`docs/CURRENT-STATUS.md` 与新增 `docs/v2026.12.70-change-log.md` / `docs/releases/release-notes-2026.12.70.md` 同步 `2026.12.70`；README 仅最新 `v2026.12.70` 直显，旧版保留在折叠区。

- **发布回执**：v2026.12.70 已由 tag CI 发布 GitHub Release（release id 505193575，published 2026-12-31T10:05:32Z）；Linux CI 构建 `package.zip` 1,946,089 B / SHA-256 `27c244330b72330053fea10ad7ea65337016eef2070c9badd9e4cfaa041a7132`；`package.zip.sha256` 已按 Release 实际资产回写（78 B，asset digest `ef8d641c64f9994446a033f077d5a87ec0e61f0939506da11227bfa6a22a49b7`）；Release 另含 `release-provenance.json` 10219 B / SHA-256 `8ddab9d4a414e3ef1d877c5e4415ffe3501fefa6193716c11838180226137b59`。
- **验证口径**：`pnpm check`、`pnpm build`、`pnpm check:bundle`、全量 `pnpm test`（242 文件）、`pnpm test:mobile`、`CI=true pnpm run check:release`、`pnpm test:ecosystem:reliability`（81/81）、`node tests/accessibility-audit.test.cjs`、`node tests/visual-qa.cjs`、`node tests/mobile-touch-main-action.cjs`、`node scripts/check-redlines.mjs` 由 PR CI 复核；发布资产以 `v2026.12.70` tag CI Release 实际资产为准。

## [v2026.12.69] - 2026-12-31

### 2026.12.69 · W5-B3 sharedSlots 迁移与 Stage B sync-kit（打卡）
> 承接 `v2026.12.68`。本版为 v2026.12.69 统一发版之打卡仓：同步根仓 `d993d1eb`（W5-B3 P1 canonical `sharedSlots` 注册表与旧 `__LV_*__` 双写兼容层 + P2 三波旧全局迁移 + #61 投影修复）；Stage B 同步 `.lv-kit.lock.json`（generated=44）、`public/lv-kit-ai-hub.js`、7 个共享库与新增 `render/core/lv-runtime-v2.ts` / `render/core/lv-shared-slots.ts` 投影（PR #95）。不改用户 Markdown、预算 JSON、本地存储格式与 tracked `package.zip.sha256`。

- **Stage B sync-kit（PR #95，根仓 `d993d1eb`）**：`.lv-kit.lock.json`（generated=44）新增 `src/render/core/lv-runtime-v2.ts` 与 `src/render/core/lv-shared-slots.ts` 投影；更新 `public/lv-kit-ai-hub.js`（98,118 B，SHA-256 `1a28c65c…`）及 `src/render/lv-notice-kit.ts` / `lv-ai-gate.ts` / `lv-ai-router.ts` / `lv-theme.ts` / `lv-ui-prefs.ts` / `lv-secret-host.ts` 与 `src/ecosystem-bridge-kit.ts`（bridge import 重写为 `./render/core/lv-shared-slots`）；`tests/ecosystem-reliability.test.cjs` 更新（81 项）；根仓 `check-kit --lock` 4/4 通过。
- **W5-B3 P1 canonical sharedSlots（root #57）**：在 `Symbol.for("xiaolv.runtime.v2")` canonical 状态树挂载 sharedSlots 命名注册表（`runtime.*` / `ecosystem.*` / `plugin.<id>.*` 命名校验、shared/light-shell 共享、owner 引用计数与幂等释放、版本/冲突策略、诊断计数）；`lv-shared-slots.ts` 提供 get/peek/write/readLegacyOrSlot/delete 与 registerSharedSlotOwner，旧 `__LV_*__` 仍可读写并通过 legacyKey mirror 默认双写；runtime/shim 诊断新增 `sharedSlotCount` / `legacyMirrorWrites` / `legacyFallbackReads`。
- **W5-B3 P2 三波旧全局迁移（root #58/#59/#60）**：`__LV_BACKUP_HUB__` 停写并收敛到 canonical `runtime.backup.hub`；`__LV_KIT_LEADER_EPOCH__` / `__LV_LAUNCHPAD_LEADER_PROXY__` / `__LV_AI_CONFIG_EPOCH__`（→ `runtime.ai.config-revision`）、`__LV_THEME_SINGLETON_V1__` / `__LV_UI_PREFS_CACHE_V1__` / 3 个 bridge 全局、`__LV_SECRET_HOST_DIAGNOSTICS__` / `__LV_SECRET_HOST_WRITE_QUEUE__` / `__LV_AI_ROUTER_PROTOCOL_CONFLICT__` / `__LV_AI_PUBLIC_FREE_EXPECTED_ORIGIN__` 迁移到 sharedSlots（默认 legacy mirror 双写，旧插件读写 `__LV_*__` 仍兼容）。
- **投影修复（root #61）**：补投 `core/lv-runtime-v2.ts`；跨目录相对 import 按落点重写；投影统一输出无扩展名 TS import 并通过严格类型检查（`parts[0]!`）。
- **附带测试夹具适配**：`tests/architecture-boundaries.test.cjs` 允许 sync-kit 投影的 `src/ecosystem-bridge-kit.ts` 引用投影落点 `src/render/core/lv-shared-slots.ts`；`tests/helpers/shared-lunar-resolver.cjs` 将临时转译中的 shared-slots/runtime-v2 解析回仓内投影；`gh3-raikiri-retired-surface` 引入该 resolver；`v41-checkin-p1-fixes` 的 mock require 补齐 shared-slots 解析。
- **版本与文档**：`package.json` / `plugin.json` / `src/version.ts`、中英文 README、`CHANGELOG.md`、`docs/CURRENT-STATUS.md` 与新增 `docs/v2026.12.69-change-log.md` / `docs/releases/release-notes-2026.12.69.md` 同步 `2026.12.69`；README 仅最新 `v2026.12.69` 直显，`v2026.12.68` 及历史并入唯一折叠区。
- **本地构建（2026-12-31，Windows，v2026.12.69 发版准备）**：`dist/index.js` 1693783 B（gzip 520766 B，ratchet 679057 B 余 158291 B，hard 700000 B 余 179234 B）、`dist/index.css` 702336 B、`dist/kernel.js` 53676 B、`dist/plugin.json` 2596 B（version 2026.12.69）、`package.zip` 1938391 B（本地 Windows 快照；已按 Release 实际资产回写）。

- **发布回执**：v2026.12.69 已由 tag CI 发布 GitHub Release（release id 504798159，published 2026-12-31T02:13:05Z）；Linux CI 构建 `package.zip` 1939565 B / SHA-256 `0c51349810721717bc6e124b221681ee07ff7132b6b0666a6efdfc214ea90ec6`；`package.zip.sha256` 已按 Release 实际资产回写（78 B，asset digest `edfa0515cc3eedc4245b708c6d767ad9fb8ddbf12b8bfb19a883ffd5ab6492b0`）；Release 另含 `release-provenance.json` 9948 B / SHA-256 `17748ff154f0ff6cdfffe9256caeb1928b9ac46ea56ff6e480eb6fcfa788de81`。
- **验证口径**：`pnpm check`、`pnpm build`、`pnpm check:bundle`、全量 `pnpm test`、`pnpm test:mobile`、`CI=true pnpm run check:release`、`node scripts/check-redlines.mjs` 由 PR CI 复核；发布资产以 `v2026.12.69` tag CI Release 实际资产为准。

## [v2026.12.68] - 2026-12-31

### 2026.12.68 · 分包导出全局泄漏修复、Doctor 结果卡片对比度与 Stage B sync-kit（打卡）
> 承接 `v2026.12.67`（微核版本注入与 runtime 去重、设置台 a11y 与 W5-A3 日期属性回归）。本版为 v2026.12.68 统一发版之打卡仓：同步根仓 `526bf5dc`（W5-B3 P0 8 个 `public/lv-kit-*.js` 外层 IIFE 去 `__LV_KIT_CHUNK_EXPORT__` 全局泄漏；#53 Doctor 结果卡片对比度；`lv-notice-kit.ts` 顶栏哨兵改名）；Stage B 同步 `.lv-kit.lock.json`、8 个分包与 notice-kit 投影（PR #92）。不改用户 Markdown、预算 JSON、本地存储格式与 tracked `package.zip.sha256`。

- **Stage B sync-kit（PR #92，根仓 `526bf5dc`）**：`.lv-kit.lock.json`（generated=42）同步 8 个分包：compass 301,535 B / 85,944 B gzip、compass-settings 130,956 / 40,411（含 #53 Doctor 对比度 token）、dock 132,075 / 38,016、capture 57,461 / 16,425、vault 84,628 / 30,857、ai-hub 92,237 / 29,619、ba-store 213,288 / 60,655、reconcile 157,105 / 40,161；同步 `src/render/lv-notice-kit.ts` 投影；根仓 `check-kit --lock` 4/4 通过。
- **分包导出去全局泄漏（W5-B3 P0 / root #54）**：`build-chunks.mjs` 改为外层 `;(function(){ ... })();` IIFE 包裹 + 局部 `lvKitChunkExport`，footer 在函数作用域内回填 `window.__LV_KIT_CHUNKS__[name]` 与 Node `module.exports`，产物不再出现全局 `var __LV_KIT_CHUNK_EXPORT__`；保留分包加载器与 Node `require` 契约并补 root 契约测试。
- **Doctor 结果卡片对比度（root #53）**：浅色 `--lv-lp-text-sub` #64748b→#475569、`--lv-lp-warn` #b45309→#92400e；Doctor 状态胶囊、摘要/详情/结论行与体检失败提示改走语义 token（随 `lv-kit-compass.js` / `lv-kit-compass-settings.js` 同步）。
- **非全局噪音清理（root #54）**：顶栏瞬态哨兵 `__LV_NONE__`→`lv-topbar-display-none`、`__LV_ABSENT__`→`lv-topbar-pinned-absent`（仅 DOM 属性内部值，非全局键）；运行时共享键本轮未改。
- **版本与文档**：`package.json` / `plugin.json` / `src/version.ts`、中英文 README、`CHANGELOG.md`、`docs/CURRENT-STATUS.md` 与新增 `docs/v2026.12.68-change-log.md` / `docs/releases/release-notes-2026.12.68.md` 同步 `2026.12.68`；README 仅最新 `v2026.12.68` 直显，`v2026.12.67` 及历史并入唯一折叠区。

- **发布回执**：v2026.12.68 已由 tag CI 发布 GitHub Release（release id 504534650，published 2026-12-30T21:22:21Z）；Linux CI 构建 `package.zip` 1930051 B / SHA-256 `5a86e252bc852448c469d047afa606db60cda241e28a2e212089e099fdd3940c`；`package.zip.sha256` 已按 Release 实际资产回写（78 B，asset digest `18db8d738b0e342da460772c75869a6ee0bbd02481f8b05174a023d6e206faf3`）；Release 另含 `release-provenance.json` 9948 B / SHA-256 `467398a93bc8958bf6f6095e6c59cde64e2e663a3b9ead2ea7101787d749dc40`。
- **验证口径**：`pnpm check`、`pnpm build`、`pnpm check:bundle`、全量 `pnpm test`、`pnpm test:mobile`、`CI=true pnpm run check:release`、`node scripts/check-redlines.mjs` 由 PR CI 复核；发布资产以 `v2026.12.68` tag CI Release 实际资产为准。

## [v2026.12.67] - 2026-12-31

### 2026.12.67 · 微核版本注入与 runtime 去重、设置台 a11y 与 W5-A3 日期属性回归（打卡）
> 承接 `v2026.12.66`（微核 shim 金丝雀接入与 Stage B 罗盘设置 Doctor 反馈闭环）。本版为 v2026.12.67 统一发版之打卡仓：同步根仓 `794fb398`（12.67-A 真实版本注入 Doctor/关于页 + 微核 runtime 注入去重；12.67-B 设置台与 Doctor 区 a11y 修复；experience-gate 44px 伪元素热区静态门禁修复）；Stage B 同步 `public/lv-kit-compass-settings.js`、`public/lv-kit-compass.js`、`.lv-kit.lock.json` 与 vendored 微核 shim/runtime；新增 `fast-check@^4.11.1` 日期/时区属性回归。不改用户 Markdown、预算 JSON、本地存储格式与 tracked `package.zip.sha256`。

- **Stage B sync-kit（PR #89，根仓 `794fb398`）**：`.lv-kit.lock.json`（generated=42）同步 `public/lv-kit-compass-settings.js`（130,844 B raw / 40,400 B gzip，SHA-256 `de9a25c7683bc06607ab595986280ab8ffdfbedff546396cb7f229bf82b7d28d`，含 12.67-A 版本解析与 12.67-B 设置台/Doctor a11y）与 `public/lv-kit-compass.js`（301,547 B，SHA-256 `de6f3fdcfc1d16c49ad57dce82a85e8abffe2880a3e1cb0d99568c8d7586ba01`），并同步 `tests/ecosystem-reliability.test.cjs`。
- **微核版本注入与注入去重（12.67-A / root #50）**：更新 vendored `src/libs/lv-kit-shim.ts`（`Symbol.for("xiaolv.kit.version")` 真实版本发布、轻壳可读）与 `src/libs/wave4-canary-shim.ts`（DOM `script#lv-kit-runtime-script` + 宿主 Symbol Promise 单例去重，8 并发仅 1 script）；更新 `public/lv-kit-runtime.js`（11,839 B raw / 3,823 B gzip，SHA-256 `2f1c60c652b220b58bbb096376e09d95926b234968cd523862c787dbc272d7d4`）；`tests/wave4-canary-shim.test.cjs` runtime SHA/bytes 常量同步实测。
- **设置台 a11y 与门禁（root #48/#49/#51）**：设置台与 Doctor 区补齐 ARIA label 与 WCAG AA 语义颜色 token（随 `lv-kit-compass-settings.js` 同步）；根仓 experience-gate 修复 44px 伪元素热区静态误报并接入 root-governance CI（不改插件运行时代码）。
- **W5-A3 属性回归（PR #88）**：`package.json` 增 `devDependencies.fast-check: ^4.11.1`（`pnpm-lock.yaml` 同步），新增 `tests/w5-a3-fast-check.test.cjs`（135 行，固定 seed `20261231`，覆盖日期/时区属性不变量）。
- **版本与文档**：`package.json` / `plugin.json` / `src/version.ts`、中英文 README、`CHANGELOG.md`、`docs/CURRENT-STATUS.md` 与新增 `docs/v2026.12.67-change-log.md` / `docs/releases/release-notes-2026.12.67.md` 同步 `2026.12.67`；README 仅最新 `v2026.12.67` 直显，`v2026.12.66` 及历史并入唯一折叠区。

- **发布回执**：v2026.12.67 已由 tag CI 发布 GitHub Release（release id 504363001，published 2026-12-30T18:37:42Z）；Linux CI 构建 `package.zip` 1930018 B / SHA-256 `6558934172b6e894e49fbc4f24f8f6521080903dde790e626c07d571849fb6f1`；`package.zip.sha256` 已按 Release 实际资产回写（78 B，asset digest `2f3f3695dddb1bdd012f7f959404665d9f6acd3a30a78a3892111885e74a19b5`）；Release 另含 `release-provenance.json` 9948 B / SHA-256 `6039a24c934483579248f025d53ec408f29e31d766c9eb467018d2af8aa39071`。
- **验证口径**：`pnpm check`、`pnpm build`、`pnpm check:bundle`、全量 `pnpm test`、`pnpm test:mobile`、`CI=true pnpm run check:release`、`node scripts/check-redlines.mjs` 由 PR CI 复核；发布资产以 `v2026.12.67` tag CI Release 实际资产为准。

## [v2026.12.66] - 2026-12-30

### 2026.12.66 · 微核 shim 金丝雀接入与 Stage B 罗盘设置 Doctor 反馈闭环（打卡）
> 承接 `v2026.12.65`（axe-core 无障碍门禁 35 表面与 `data-expanded` 修复）。本版为 v2026.12.66 统一发版之打卡仓：接入共享微核 shim 金丝雀（`lv-kit-shim.ts` / `wave4-canary-shim.ts` + 外置 `public/lv-kit-runtime.js`），在 onload 接入 `initWave4CanaryShim`、卸载接入 `disposeWave4CanaryShim` 并加 6 项金丝雀测试；同步根仓 `88387c20`（PR #45 / T-W4-08）Stage B 的 `public/lv-kit-compass-settings.js`（8 仓 SLA 反馈闭环、390×844 移动适配与对比度修复）。不改用户 Markdown、预算 JSON、本地存储格式与 tracked `package.zip.sha256`。

- **微核 shim 金丝雀接入（PR #84 / W5-B1）**：新增 `src/libs/lv-kit-shim.ts`（471 行）、`src/libs/wave4-canary-shim.ts`（210 行）与 `public/lv-kit-runtime.js`（11,618 B raw / 3,766 B gzip，`plugin.json` publish.resources 登记）；`src/index.ts` 在 onload 接入 `initWave4CanaryShim`、卸载接入 `disposeWave4CanaryShim`；`tests/architecture-boundaries.test.cjs` 允许新 shim 路径；新增 `tests/wave4-canary-shim.test.cjs` 6 tests（共享接入/轻壳降级/卸载退任/legacy 只读桥）。
- **Stage B sync-kit（PR #85，根仓 `88387c20`）**：`.lv-kit.lock.json`（generated=42）与 `public/lv-kit-compass-settings.js` 同步 T-W4-08 新 chunk（129,884 B raw / 40,170 B gzip，SHA-256 `1e2f4ff6f63d303b6d23d59dd1e4b7fad57e3c8a2b3248b0a0d421bc6dfe25dc`）：8 仓 SLA 映射与 4 类 Bug 模板直达、URL 控长 ≤3800、白名单 Fail-Closed、0-Key/0-正文脱敏、390×844 反馈行纵向铺满与 axe 对比度修复；其余 41 项 lock 不变。
- **版本与文档**：`package.json` / `plugin.json` / `src/version.ts`、中英文 README、`CHANGELOG.md`、`docs/CURRENT-STATUS.md` 与新增 `docs/v2026.12.66-change-log.md` / `docs/releases/release-notes-2026.12.66.md` 同步 `2026.12.66`；README 仅最新 `v2026.12.66` 直显，`v2026.12.65` 及历史并入唯一折叠区。

- **发布回执**：v2026.12.66 已由 tag CI 发布 GitHub Release（release id 504113172，published 2026-12-30T15:17:08Z）；Linux CI 构建 `package.zip` 1928444 B / SHA-256 `0dc0939152a0955e2746eb38a5ad0452cbcab0fa700a61f919719778aeee2473`；`package.zip.sha256` 已按 Release 实际资产回写（78 B，asset digest `59a390b582304666b480c7e56bce8bdf87804a5f2033ad81542d4863b0684e57`）；Release 另含 `release-provenance.json` 9948 B / SHA-256 `ec0c97ffcd990b3287bf7c65bcb651fd984ef7de532493cb950bcdaca870f899`。
- **验证口径**：`pnpm check`、`pnpm build`、`pnpm check:bundle`、全量 `pnpm test`、`pnpm test:mobile`、`CI=true pnpm run check:release`、`node scripts/check-redlines.mjs` 由 PR CI 复核；发布资产以 `v2026.12.66` tag CI Release 实际资产为准。

## [v2026.12.65] - 2026-12-30

### 2026.12.65 · axe-core 无障碍门禁、README MCP 互链与 Stage B 动作坞顺序修复（打卡）
> 承接 `v2026.12.64`（移动端 44px 预设胶囊/次级芯片收紧）。本版为 v2026.12.65 统一发版之打卡仓：在既有 production dist + Playwright 无障碍审计中接入 `axe-core@^4.14.1`，覆盖 35 个渲染表面（桌面浅/深/空 + 移动 320/390 浅/深），critical/serious 必须为 0；`.lc-checkin__completed-section` 非交互区块的 `aria-expanded` 迁移为 `data-expanded`（内部切换按钮保留合法 aria-expanded/aria-controls）；中英文 README 顶部互链根仓 MCP 指南；同步根仓 `11d555b8`（PR #43）Stage B 的 `public/lv-kit-compass.js`（罗盘快捷动作坞恢复到磁贴上方）。不改用户 Markdown、预算 JSON、本地存储格式与 tracked `package.zip.sha256`。

- **axe-core 无障碍门禁（PR #80 / W5-A2 示范）**：`package.json` 增 `devDependencies.axe-core: ^4.14.1`（锁文件同步）；`tests/accessibility-audit.test.cjs` 加载 axe-core 审视桌面 light/dark/empty 与移动 320/390 light/dark 共 35 个表面，critical/serious 违规即非零退出（实测 0 critical/serious、76 non-blocking）；`src/render/fragments.ts` / `bind-today.ts` / `src/ui/components/_editor.scss` 将 `.lc-checkin__completed-section` 的 `aria-expanded` 改为 `data-expanded`（修复 `aria-allowed-attr`，视觉与 CSS 体积不变）；新增 `tests/w5-checkin-axe-contract.test.cjs` 守卫依赖/阈值/CI 接线，并同步 `tests/checkin-toast.test.cjs` 静态断言。
- **README MCP 互链（PR #79 / T-W4-04）**：`README.md` / `README_en.md` 顶部版本行下方新增根仓 `docs/MCP-GUIDE.md` 指南链接，中英文对齐。
- **Stage B sync-kit（PR #81，根仓 `11d555b8`）**：`.lv-kit.lock.json`（generated=42）与 `public/lv-kit-compass.js` 同步新 compass chunk（SHA-256 `513df13b23f3f502b76d5ce5a630e8ed7fd50369e344737098e70f6820fc528e`，raw 301239 B）：桌面 popover 动作坞恢复到磁贴上方、移动 sheet 动作坞恢复到 grid 上方；其余 41 项 lock 不变。
- **文档与验证**：`package.json` / `plugin.json` / `src/version.ts`、中英文 README、`CHANGELOG.md`、`docs/CURRENT-STATUS.md` 与新增 `docs/v2026.12.65-change-log.md` / `docs/releases/release-notes-2026.12.65.md` 同步 2026.12.65；README 仅最新 `v2026.12.65` 直显，`v2026.12.64` 及历史并入唯一折叠区。
- **本地构建（2026-12-30）**：`dist/index.js` 1665827 B（gzip 511872 B，ratchet 679057 B 余 167185 B，hard 700000 B 余 188128 B）、`dist/index.css` 702336 B、`dist/kernel.js` 53676 B、`dist/plugin.json` 2569 B（version 2026.12.65）、`package.zip` 1919393 B / SHA-256 `a74979432a3114f4a8d14414d2fc6526dd1ce2e1c280f8cfe71fe374e559635f`（本地 Windows 快照留档；`package.zip.sha256` 已按 Release 实际资产回写）；`pnpm check` PASS、`pnpm build` PASS、`pnpm run check:bundle` PASS（511872 ≤ 679057）、`node tests/accessibility-audit.test.cjs` PASS（0 critical/serious，35 表面）、`node tests/w5-checkin-axe-contract.test.cjs` PASS、`node scripts/check-redlines.mjs` 0 违规（!important 1177/1177、position:fixed 10/10）。

- **发布回执**：v2026.12.65 已由 tag CI 发布 GitHub Release（release id 503823327，published 2026-12-30T11:22:21Z）；Linux CI 构建 `package.zip` 1920147 B / SHA-256 `f264b5ccfaee3a153f65281c3223ccd3a89913b70a1fd7f0f250aeb6f1bbec5b`（本地 Windows 快照 1919393 B / SHA-256 `a74979432a3114f4a8d14414d2fc6526dd1ce2e1c280f8cfe71fe374e559635f`，字节数差 754 B，以 Release 为准）；`package.zip.sha256` 已按 Release 实际资产回写（78 B，asset digest `ebfee4fa5dad2910a38d9fa773033fc90c02f1ed6d6182af3807e54d3966c0ed`）；Release 另含 `release-provenance.json` 9689 B / SHA-256 `a09fc07a9938a6fa1781bf509a1a719dc398a537ebc9cd218f83070e9565f1d7`。

## [v2026.12.64] - 2026-12-30

### 2026.12.64 · 移动端 44px 预设胶囊收紧与 Stage B 共享底座 44px（打卡）
> 承接 `v2026.12.62`。本版为 v2026.12.64 统一发版之打卡仓：移动端提醒预设胶囊/次级芯片视觉收 30px + 透明 44px 热区；同步根仓 `30d1624d`（lv-kit 44px）的罗盘/胶囊/触钮与 `lv-ui` 托管资产（`.lv-kit.lock.json generated=42`）；`release.yml` 保持 `browser-mode: playwright` + `install-cjk-fonts: true`；不改用户 Markdown、预算 JSON、本地存储格式与 tracked `package.zip.sha256`。

- **移动端 44px 调优（PR #75）**：移动预设/次级胶囊视觉收 30px，透明 `::after` 保留 44px 热区；主按钮/输入保持 ≥44px。
- **Stage B sync-kit（PR #76，根仓 30d1624d）**：`.lv-kit.lock.json`（generated=42）与 `public/lv-kit-compass{-dock,-settings}.js`、`src/render/ui/lv-ui.{css,ts}` 同步 lv-kit 44px；旧测试对压缩变量名 `passive/mask/inp` 的硬匹配改为语义正则（仍断言移动端 focus container + preventScroll）。
- **文档与验证**：`package.json` / `plugin.json` / `src/version.ts`、中英文 README、`CHANGELOG.md`、`docs/CURRENT-STATUS.md` 与新增 `docs/v2026.12.64-change-log.md` / `docs/releases/release-notes-2026.12.64.md` 同步 2026.12.64；README 仅最新 `v2026.12.64` 直显，`v2026.12.62` 及历史并入唯一折叠区。
- **本地构建（2026-12-30）**：`dist/index.js` 1665827 B（gzip 511866 B，ratchet 679057 B 余 167191 B，hard 700000 B 余 188134 B）、`dist/index.css` 702336 B、`dist/kernel.js` 53676 B、`dist/plugin.json` 2569 B（version 2026.12.64）、`package.zip` 1920441 B / SHA-256 `1ca3571bdf01251b95e50c2f78832d5a53732fb8889ea4cf5fca9b632a59b2a0`（本地 Windows 快照留档；`package.zip.sha256` 已按 Release 实际资产回写）；`pnpm check` PASS、`pnpm build` PASS、`pnpm run check:bundle` PASS（511866 ≤ 679057）、`CI=true pnpm run check:release` PASS、`node scripts/check-redlines.mjs` 0 违规、`bazaar-release-preflight --tag v2026.12.64` 与 devkit `bazaar-check --version 2026.12.64` 见 `docs/CURRENT-STATUS.md`。

- **发布回执**：v2026.12.64 已由 tag CI 发布 GitHub Release（release id 503616952，published 2026-12-30T08:12:49Z）；Linux CI 构建 `package.zip` 1919240 B / SHA-256 `e6334b42263642703fc3b2706892577492b534028fcc64184a7f698639d4288f`（本地 Windows 快照 1920441 B / SHA-256 `1ca3571bdf01251b95e50c2f78832d5a53732fb8889ea4cf5fca9b632a59b2a0`，以 Release 为准）；`package.zip.sha256` 已按 Release 实际资产回写（78 B，asset digest `d8d3efc66c3925ff6c878e9756f19bc0a8c1f063c524e67dc7c2f69789f069d2`）；Release 另含 `release-provenance.json` 9689 B / SHA-256 `0244c203b722694bbe4bf609bf2dd62279d19ee630b4aa7857e8783f1d81b834`。

## [v2026.12.62] - 2026-12-30

### 2026.12.62 · Wave 4：L0 本机层迁移、确定性打包、移动主操作防跳与 Stage B 基线（打卡）
> 承接 `v2026.12.61`。本版为 2026.12.62 统一发版之打卡仓（Wave 4）：专注诊断与 AI 分析缓存迁移至 `lv-storage-layers` L0b 本机层（IndexedDB/memory 优先、旧 petal 回退与一次性迁移，备份导出/恢复显式读写 L0）；`webpack.config.js` CalVer mtime 改为标准单调公式；修复移动端触摸主操作偶发跳入「跳过」；升级 TypeScript 6.0.3；同步 Wave 4 Stage A0/B 共享 `lv-kit`（42 项 lock：罗盘主区默认都显示/可分标签、记事页紧凑胶囊与 × 修复、移动磁贴 CSS 回归修复、通知配置 `compassMainLayout`）。`release.yml` 保持 `browser-mode: playwright` + `install-cjk-fonts: true`；不改用户 Markdown、预算 JSON、本地存储格式与 tracked `package.zip.sha256`。

- **L0 本机层与确定性 mtime（PR #67）**：新增 `src/storage/l0-local.ts`（`lv-storage-layers` L0b，pluginId `siyuan-checkin`，20MB，IndexedDB/memory 降级）；`FOCUS_DIAGNOSTICS_STORAGE_NAME` / `AGENT_ANALYSIS_CACHE_KEY` 本地优先 + 旧 petal 回退/一次性迁移；`settings-bind` 备份导出/恢复/回滚显式读写 L0 并兼容旧备份键；`webpack.config.js` 改为 `lastDay + (patch-lastDay)*2s` 单调 CalVer mtime；新增 `tests/wave4-l0-local-and-mtime.test.cjs` 并登记架构边界。
- **移动端触摸主操作防跳（PR #70）**：`src/ui/components/_polish-main.scss` 修正触摸按下时主操作与「跳过」的几何/命中隔离；新增 `tests/mobile-touch-main-action.cjs` 390×844 触控回归并接入 CI 覆盖。
- **工具链升级（PR #69）**：TypeScript 6.0.3（单变量），同步 `pnpm-lock.yaml`、`tsconfig.json` 与相关类型/测试适配。
- **Stage A0/B 共享底座（PR #68 / #71）**：`sync-kit --emit-lock` 42 项生成资产与 lock；`lv-storage-layers` / `lv-sync-safe-persist` / `lv-notice-kit`（`compassMainLayout` 默认 `both`）与 `public/lv-kit-compass.js`（300,102 B）、`public/lv-kit-compass-settings.js`（121,535 B）、`public/lv-kit-capture.js`（57,473 B）更新。
- **文档与验证**：`package.json` / `plugin.json` / `src/version.ts`、中英文 README、`CHANGELOG.md`、`docs/CURRENT-STATUS.md` 与新增 `docs/v2026.12.62-change-log.md` / `docs/releases/release-notes-2026.12.62.md` 同步 2026.12.62；README 仅最新 `v2026.12.62` 直显，`v2026.12.61` 及历史并入唯一折叠区；本地 Windows 构建摘要与验证结果见 `docs/CURRENT-STATUS.md` 与 `docs/v2026.12.62-change-log.md`。

- **本地构建（2026-12-30）**：`dist/index.js` 1664297 B（gzip 510954 B，ratchet 679057 B 余 168103 B，hard 700000 B 余 189046 B）、`dist/index.css` 701415 B、`dist/kernel.js` 53676 B、`dist/plugin.json` 2569 B（version 2026.12.62）、`package.zip` 1918186 B / SHA-256 `c3682da60676f6308cc2a34a12d78ce057c4dfe4eca5996e02e2ec2a7db72f44`（本地 Windows 快照留档；`package.zip.sha256` 已按 Release 实际资产回写）；`pnpm check` PASS、`pnpm build` PASS、`pnpm run check:bundle` PASS（510954 ≤ 679057）、`CI=true pnpm run check:release` PASS（release manifest 37 assets / rollback 4 steps 36 assets，css 701415 bytes）、`node scripts/check-redlines.mjs` 全绿 0 新增违规、`bazaar-release-preflight --tag v2026.12.62`（BAZAAR_PREFLIGHT_OK 1918186 B）与 devkit `bazaar-check --version 2026.12.62`（BAZAAR_GATE_OK，issues=0，entries=37）通过

- **发布回执**：v2026.12.62 已由 tag CI 发布 GitHub Release（release id 503386775，published 2026-12-30T03:44:01Z）；Linux CI 构建 `package.zip` 1918848 B / SHA-256 `35b5dc3d09367f7aa7ab2dab47fb5ee761d284bcbe06401e89ff4b97ebef2baf`（本地 Windows 快照 1918186 B / SHA-256 `c3682da60676f6308cc2a34a12d78ce057c4dfe4eca5996e02e2ec2a7db72f44`，字节数差 662 B，以 Release 为准）；`package.zip.sha256` 已按 Release 实际资产回写（78 B，asset digest `1aae071d00400e854060bcec4650db86082877797911e2dc009d297fd97fa184`）；Release 另含 `dist/index.js` 1664297 B、`dist/index.css` 701415 B、`plugin.json` 2569 B 与 `release-provenance.json` 9689 B / SHA-256 `17b328c458276f261095a650ebfb0756866f0c674f90d6210826d63831d3a3a2`。

## [v2026.12.61] - 2026-12-30

### 2026.12.61 · Wave 3：CSS 拆层 701 KB、--lqNN 退役、bindSettings 入分包、提醒 timeZone 与 Stage B 基线（打卡）
> 承接 `v2026.12.60`。本版为 2026.12.61 统一发版之打卡仓：`dist/index.css` 837,739 → 701,460 B（<740 KB 预算帽），表面样式进入懒加载 CSS chunk 并彻底退役 `--lqNN` 别名；`bindSettings` 2.4K 行迁入 `settings-view.chunk.js`（主包 gzip 507,780 B）；`reminders.ts` 补 `timeZone` 语义与跨时区测试；同步 Wave 3 Stage B lv-kit 42 项 lock、`check-redlines.mjs` 与 `important-baseline.json`（`!important` 1177/1177 ≤ 基线）。`release.yml` 保持 `browser-mode: playwright` + `install-cjk-fonts: true`；不改用户 Markdown、预算 JSON、本地存储格式与 tracked `package.zip.sha256`。

- **CSS 拆层与预算帽（PR #63 / T-W3-01）**：`dist/index.css` 837,739 → 701,460 B（−136,279 B）；`polish.scss` 拆回 components 源头，review/settings/occasions/editor/archived 表面专属样式进入各懒加载 chunk CSS；`scripts/css-slim.cjs` 删除 `--lqNN` 别名生成与 var 改写，`src/index.ts` 删除宿主别名复制；CSS 预算帽锁死 740 KB（`tests/css-hygiene` 740*1000、`audit-cross-surface` 740000）。
- **bindSettings 外迁（PR #63）**：`bindSettings` 2.4K 行从 `src/index.ts` 迁到 `src/render/settings-bind.ts` 并经 `settings-chunk.ts` 进入 `settings-view.chunk.js`；主包 gzip 507,780 B（check:bundle PASS）。
- **reminders timeZone（PR #63）**：`ReminderCenterOptions.timeZone` 与独立投影函数支持显式 IANA 时区，按目标时区确定“今日”、事项/检查项完成与 snooze 当日语义；新增 `tests/reminder-timezone.test.cjs`（UTC / Asia/Shanghai / America/New_York 跨午夜）。
- **Stage B 基线（PR #64）**：根仓 b42e9a1b 执行 `sync-kit --emit-lock checkin` 42 项，原样同步 `scripts/check-redlines.mjs` 与 `scripts/important-baseline.json`（SHA-256 一致），`check-redlines` 0 违规、`!important 1177/1177`、position:fixed 10/10。
- **文档与验证**：`package.json` / `plugin.json` / `src/version.ts`、中英文 README、`CHANGELOG.md`、`docs/CURRENT-STATUS.md` 与新增 `docs/v2026.12.61-change-log.md` / `docs/releases/release-notes-2026.12.61.md` 同步 2026.12.61；README 仅最新 `v2026.12.61` 直显，`v2026.12.60` 及历史并入唯一折叠区；发布说明与 sidecar 已按 Release 实际资产回写；本地 Windows 构建快照见下节留档。

- **本地构建（2026-12-30）**：`dist/index.js` 1654553 B（gzip 507,780 B，ratchet 上限 679,057 B、余 171,277 B，hard 700000 B 余 192,220 B，warn 660000 B 余 152,220 B）、`dist/index.css` 701460 B（<740 KB 预算帽，余 38,540 B）、`dist/kernel.js` 53676 B、`dist/plugin.json` 2569 B、`package.zip` 1913708 B（本地 Windows 快照留档；`package.zip.sha256` 已按 Release 实际资产回写）；`check:bundle` PASS（507,780 ≤ 679,057）。
- **本地验证（2026-12-30）**：`pnpm check` PASS；`pnpm build` PASS；`check:bundle` PASS（507,780 B ≤ 有效上限 679,057 B，余 171,277 B）；`node scripts/check-redlines.mjs` 0 违规（`!important 1177/1177`）；`pnpm run check:release` PASS（`Release assets: v2026.12.61 checks passed`，css 701460 B）；完整 `pnpm test` PASS（237 个测试文件全部通过，362.99s）；`bazaar-release-preflight --tag v2026.12.61` `BAZAAR_PREFLIGHT_OK`（listed=2026.12.60，zip=1913708B）；devkit `bazaar-check` `BAZAAR_GATE_OK`（issues 0）；`release.yml` 保持 `browser-mode: playwright` + `install-cjk-fonts: true` 未改。
- **发布回执**：v2026.12.61 已由 tag CI 发布 GitHub Release（release id 503126546，published 2026-12-29T22:41:12Z）；Linux CI 构建 `package.zip` 1913708 B / SHA-256 `df7904505081689faa96a3de559fedd796a4324cda2b4319e4e3205ec9a84b5a`（本地 Windows 快照 1913708 B / SHA-256 `cfece6a3cc6ccf304aa361250dd17c6a2a15f65bb7b77a2f124512a963a7a7e6`，字节数相同，以 Release 为准）；`package.zip.sha256` 已按 Release 实际资产回写（78 B，asset digest `1af6dfa5d662e7755aa9cf35ca5435446327087baca8c6ccbea285da24d6ec4d`）；Release 另含 `dist/index.js` 1654553 B、`dist/index.css` 701460 B、`plugin.json` 2569 B 与 `release-provenance.json` 9689 B / SHA-256 `9553861d64e33cdeb16c5ebed554a9ccff25360bd6770ff4d4d50f1f80923be8`。
- **发布口径**：`v2026.12.57` / `v2026.12.58` tag 保持不动；最终发行资产以 `v2026.12.61` tag CI Release 及其 `package.zip.sha256` 为准；已回写 `docs/releases/release-notes-2026.12.61.md`、`docs/v2026.12.61-change-log.md`、`docs/CURRENT-STATUS.md` 与 sidecar。

## [v2026.12.60] - 2026-12-29

### 2026.12.60 · Wave 2：运行时词库 JSON 减包、示例习惯、共享底座与农历唯一事实源（打卡）
> 承接 `v2026.12.59`。本版将中英文 i18n 词库（约 450 KB）迁出主包为运行时按语种加载的 `i18n/zh_CN.json` / `i18n/en_US.json`，空页新增 3 个一键示例习惯（仅点击创建、失败回滚），卸载路径补对称 `onunload()`；同步 lv-kit 2026.12.60 共享底座 36 项（6 个 core 原语）并接入 `check-redlines`；`src/lunar.ts` / `src/kernel-lunar.ts` 两份农历表改复用共享 `core/lv-lunar.ts`；保持 `release.yml` 的 `browser-mode: playwright` + `install-cjk-fonts: true`；不改用户 Markdown、预算 JSON 与本地存储格式。

- **运行时 i18n 词库减包（PR #57 / T-W2-09）**：`src/i18n.ts` 将中英内联词典迁出至 `i18n/zh_CN.json` / `i18n/en_US.json`，浏览器按当前语种运行时 fetch 并缓存、Node/测试同步回退；主包 raw 2132490 → 1731682 B、gzip 656109 → 524336 B（低于 660 KB 告警线）。
- **示例习惯与卸载收口（PR #57）**：空 Today 页新增 3 个一键示例习惯（喝水 / 阅读 / 拉伸，含近两周示例记录；仅用户显式点击写入，失败回滚 store、已存在不重复创建）；`src/index.ts` 卸载路径补调用 `await this.onunload()`；`plugin.json` 补强中英描述与长尾关键词。
- **共享底座与红线门禁（PR #58 / Stage B）**：`sync-kit` 36 项，新增 `src/render/core/lv-sync-safe-persist.ts`、`lv-concurrency.ts`、`lv-storage-layers.ts`、`lv-ime.ts`、`lv-lunar.ts`、`lv-kernel-readonly.ts`；同步 `lv-encrypted-notebook` / `lv-notice-kit` 共享资产；4 个 GitHub Action 固定 SHA 并统一 `linux-zip-preflight.yml` Node 24 预检；接入 `scripts/check-redlines.mjs`。
- **农历表唯一事实源（PR #59）**：`src/lunar.ts`（15 行）与 `src/kernel-lunar.ts`（27 行兼容壳）改复用 `src/render/core/lv-lunar.ts`，删除两份重复表并修复 kernel-lunar 残留 1933/2060 漂移；保留 1933/2060 共 60+4 天权威断言，新增 `tests/helpers/shared-lunar-resolver.cjs` 适配 57 个历史测试，236 测试文件全绿。
- **文档与验证**：`package.json` / `plugin.json` / `src/version.ts`、中英文 README、`CHANGELOG.md`、`docs/CURRENT-STATUS.md` 与新增 `docs/v2026.12.60-change-log.md` / `docs/releases/release-notes-2026.12.60.md` 同步 2026.12.60；README 仅最新版本直显，历史版本并入唯一折叠区；发布说明不写死 Windows 构建散列，以 GitHub Release 实际资产 / `package.zip.sha256` 为准。
- **本地构建（2026-12-29）**：`dist/index.js` 1731682 B（gzip 524336 B，ratchet 上限 679057 B、余 154721 B，hard 700000 B 余 175664 B，warn 660000 B 余 135664 B）、`dist/index.css` 837739 B、`dist/kernel.js` 53676 B、`dist/plugin.json` 2465 B、`package.zip` 1904719 B（本地 Windows 快照留档；`package.zip.sha256` 已按 Release 实际资产回写）；`check:bundle` PASS（524336 ≤ 679057）。
- **本地验证（2026-12-29）**：`pnpm check` PASS；`pnpm build` PASS；`check:bundle` PASS（524336 B ≤ 有效上限 679057 B，余 154721 B）；`node scripts/check-redlines.mjs` 0 违规；`pnpm run check:release` PASS（release manifest 32 assets / rollback rehearsal 31 assets / `Release assets: v2026.12.60 checks passed`）；完整 `pnpm test` PASS（236 个测试文件，280.68s）；`bazaar-release-preflight --tag v2026.12.60` `BAZAAR_PREFLIGHT_OK`（listed=2026.12.59，zip=1904719B）；devkit `bazaar-check` `BAZAAR_GATE_OK`（issues 0，entries 31）；`package.zip.sha256` 已按 Release 实际资产回写；`release.yml` 保持 `browser-mode: playwright` + `install-cjk-fonts: true` 未改。
- **发布回执**：v2026.12.60 已由 tag CI 发布 GitHub Release（release id 502708270 / `RE_kwDOVo4uJ84d9rgu`，published 2026-12-29T16:49:52Z）；Linux CI 构建 `package.zip` 1904719 B / SHA-256 `5b5c4d376e5355a584d0ad74a53098b4ceeb81c369f9c5a78642d01ac03856e2`（本地 Windows 快照 1904719 B，字节数相同，以 Release 为准）；`package.zip.sha256` 已按 Release 实际资产回写（78 B，asset digest `bf217108dee7095f29e0018beeb45f13f5bd9548349954370ff54627198f5c4d`）；Release 另含 `index.js` 1731682 B / asset digest `798cd4c1a35a4a6653ce718501c23bb16bb353cb37a898a0eaa10ee6034d7c4d`、`index.css` 837739 B / asset digest `01df3048e3448741c15c86c69008a26793fba7478996368666078b421d8e28c1`、`plugin.json` 2465 B / asset digest `b6eaa9d556bb232a4a7da0f7eaa93db2c567163df31e5770177cfde5f58e597b`、`release-provenance.json` 8344 B / asset digest `ca6d8b80be4e1ba19731f1a18f63e9e336d2d520ec8ce4e49d2e6839f4290b6e`。
- **发布口径**：`v2026.12.57` / `v2026.12.58` tag 保持不动；最终发行资产以 `v2026.12.60` tag CI Release 及其 `package.zip.sha256` 为准；已回写 `docs/releases/release-notes-2026.12.60.md`、`docs/v2026.12.60-change-log.md`、`docs/CURRENT-STATUS.md` 与 sidecar。

## [v2026.12.59] - 2026-12-29

### 2026.12.59 · Release 工作流对齐 `browser-mode: playwright` + `install-cjk-fonts: true` 启用 Noto CJK 字体（打卡）
> 承接 v2026.12.56（`v2026.12.57` / `v2026.12.58` tag 均已推送但 Release 阶段失败；按集市铁律不回滚已推 tag，以 2026.12.59 补发覆盖）。`v2026.12.58` 已修齐 `tests/` 10 处 `chromium.launch` 漏传 `executablePath`；但 `release.yml` 仍写 `browser-mode: none`，模板跳过 `Install Noto CJK fonts (GH5 browser font parity)`，导致 `tests/topic83-mobile-density.test.cjs` 实测中文卡片高度 61px（要求 64–88px）。本版改 `release.yml` 的 `browser-mode: none` → `browser-mode: playwright` 并补 `install-cjk-fonts: true` 对齐 `ci.yml`/模板，启用 Playwright Chromium 与 Noto CJK 字体安装；不改业务源码、用户 Markdown、预算 JSON 与本地存储格式。

- **Release 工作流对齐**：`.github/workflows/release.yml` 的 `browser-mode: none` → `browser-mode: playwright` 并补 `install-cjk-fonts: true`（与 `ci.yml`/模板一致）；模板 `Install Noto CJK fonts (GH5 browser font parity)` 实际执行、Playwright Chromium 可用，修复 `tests/topic83-mobile-density.test.cjs` 缺 Noto CJK 字体导致中文卡片 61px vs 64–88px 失败。
- **dry-run 实证**：推送分支后实跑 `gh workflow run release.yml --ref chore/release-2026.12.59 -f dry-run=true`，等待 dry-run 与 PR CI 双双 `success`；dry-run 日志确认 `Install Noto CJK fonts` 实际执行（非 skipped）且 `topic83-mobile-density` 通过；合入后另向孙总申请 `v2026.12.59` 打标授权，不再以 tag 试错。
- **文档与验证**：`package.json` / `plugin.json` / `src/version.ts`、中英文 README、`CHANGELOG.md`、`docs/CURRENT-STATUS.md` 与新增 `docs/v2026.12.59-change-log.md` / `docs/releases/release-notes-2026.12.59.md` 同步 2026.12.59；README 仅最新版本直显、`v2026.12.58` 及历史并入唯一折叠区；发布说明不写死 Windows 构建散列，以 GitHub Release 资产 / `package.zip.sha256` 为准。
- **本地构建（2026-12-29）**：`dist/index.js` 2132490 B（gzip 656109 B，ratchet 上限 679,057 B、余 22948 B，hard 700000 B 余 43891 B，warn 660000 B 余 3891 B）、`dist/index.css` 837739 B（840 KiB/860160 B 上限内，余 22421 B）、`dist/kernel.js` 53441 B、`package.zip` 1769871 B / SHA-256 `2ffe85d7cd97dffcafdeed10a1b127a0557f381c8cb9cb13ae2c9bb26ddfcfaa`（本地 Windows 快照留档；`package.zip.sha256` 已按 Release 实际资产回写）；`check:bundle` WARN（656109 B ≤ 有效上限 679,057 B）。
- **本地验证（2026-12-29）**：`pnpm check` PASS；`pnpm build` PASS；`check:bundle` WARN（656109 B ≤ 有效上限 679,057 B）；`node scripts/check-redlines.mjs` 0 违规；`pnpm run check:release` PASS（release manifest 32 assets / rollback rehearsal 31 assets / `Release assets: v2026.12.59 checks passed`）；`bazaar-release-preflight --tag v2026.12.59` `BAZAAR_PREFLIGHT_OK`（listed=2026.12.56，zip=1769871B）；devkit `bazaar-check` `BAZAAR_GATE_OK`（issues 0，entries 31）；完整测试与 `release.yml` dry-run 在 PR 分支上实跑验证（见 PR/CI 记录）。
- **发布回执**：v2026.12.59 已由 tag CI 发布 GitHub Release（release id 502254546 / `RE_kwDOVo4uJ84d78vS`，published 2026-12-29T10:59:51Z）；Linux CI 构建 `package.zip` 1769871 B / SHA-256 `2a4901df6bfb9a30d46ac4ad16ad2c14660354fd7c188122e11e49a395166abb`（本地 Windows 快照 1769871 B / SHA-256 `2ffe85d7cd97dffcafdeed10a1b127a0557f381c8cb9cb13ae2c9bb26ddfcfaa`，字节数相同、散列不同，以 Release 为准）；`package.zip.sha256` 已按 Release 实际资产回写（78 B，asset digest `0a55fb4c24cac3afcc5c1e5b8dbe9ad191a6597c54bf4661da85e60304b75c76`）。
- **发布口径**：`v2026.12.57` / `v2026.12.58` tag 保持不动；最终发行资产以 `v2026.12.59` tag CI Release 为准；已回写 `docs/releases/release-notes-2026.12.59.md`、`docs/v2026.12.59-change-log.md`、`docs/CURRENT-STATUS.md` 与 sidecar。

## [v2026.12.58] - 2026-12-29

### 2026.12.58 · Release CI browser-mode:none 热修：Playwright 启动统一使用系统 Chrome（打卡）
> 承接 v2026.12.56（`v2026.12.57` tag 因 Release 阶段 `browser-mode: none` 环境未安装 Playwright 自带 Chromium 失败，按集市铁律不回滚已有 tag，以 2026.12.58 补发覆盖）。本版仅修测试浏览器启动方式：`tests/` 中所有 `chromium.launch(...)` 统一传系统 Chrome `executablePath` 并在无系统 Chrome 时安全跳过/返回；不改业务源码、用户 Markdown、预算 JSON 与本地存储格式。

- **Release 根因修复**：`tests/today-first-screen-layers.test.cjs` 的 `chromium.launch({headless: true})` 补 `executablePath: chrome`，消除 `release.yml`（`browser-mode: none`）运行完整 `pnpm test` 时尝试启动 Playwright 自带 Chromium 失败；本地以隔离/空 `PLAYWRIGHT_BROWSERS_PATH` 实测该测试通过（仅依赖系统 Chrome）。
- **全仓同类排查**：`tests/q02-mobile-floor.test.cjs`、`today-overview-labels.test.cjs`、`today-progress-parity.test.cjs`（2 处）、`topic67-editor-filter-hit.test.cjs`、`topic75-mobile-scale.test.cjs`、`topic83-mobile-density.test.cjs` 补 `executablePath: chrome`；`special-id-selector.test.cjs`、`topic151-mobile-density.test.cjs`、`ux1238-checkin-u.test.cjs` 补 `systemChrome()` 解析与无系统 Chrome 时安全跳过；`tests/` 全部 `chromium.launch(` 已无漏传。
- **文档与验证**：`package.json` / `plugin.json` / `src/version.ts`、中英文 README、`CHANGELOG.md`、`docs/CURRENT-STATUS.md` 与新增 `docs/v2026.12.58-change-log.md` / `docs/releases/release-notes-2026.12.58.md` 同步 2026.12.58；README 仅最新版本直显、`v2026.12.57` 及历史并入唯一折叠区；发布说明不写死 Windows 构建散列，以 GitHub Release 资产 / `package.zip.sha256` 为准。
- **本地构建（2026-12-29）**：`dist/index.js` 2132490 B（gzip 656108 B，ratchet 上限 679,057 B、余 22949 B，hard 700000 B 余 43892 B，warn 660000 B 余 3892 B）、`dist/index.css` 837739 B（840 KiB/860160 B 上限内，余 22421 B）、`dist/kernel.js` 53441 B、`package.zip` 1769476 B / SHA-256 `77cf23365c6cf81b16dd80d02304554af766704aa98a885de3a8f4b252ff6761`（本地 Windows 快照留档；`package.zip.sha256` 保留 v2026.12.56 官方侧车不动）；`check:bundle` WARN（656108 B ≤ 有效上限 679,057 B）。
- **本地验证（2026-12-29）**：`pnpm check` PASS；完整 `pnpm test` PASS（235 个测试文件全部通过，315.74s；以空 `PLAYWRIGHT_BROWSERS_PATH` 隔离复验，仅使用系统 Chrome、零 Playwright 自带浏览器依赖）；`pnpm build` PASS；`check:bundle` WARN（656108 B ≤ 有效上限 679,057 B）；`pnpm run test:mobile` PASS（含 `q02-mobile-floor` / `topic151-mobile-density` 在隔离环境下通过）；`test:ecosystem:reliability` 81/81；`node scripts/check-redlines.mjs` 0 违规；`pnpm run check:release` PASS（release manifest 32 assets / rollback rehearsal 31 assets / `Release assets: v2026.12.58 checks passed`）；`bazaar-release-preflight --tag v2026.12.58` `BAZAAR_PREFLIGHT_OK`（listed=2026.12.56，zip=1769476B）；devkit `bazaar-check` `BAZAAR_GATE_OK`（issues 0，entries 31）。
- **发布口径**：`v2026.12.57` tag 保持不动；最终发行资产以 `v2026.12.58` tag CI Release 及其 `package.zip.sha256` 为准；发布后回写 `docs/releases/release-notes-2026.12.58.md`、`docs/v2026.12.58-change-log.md`、`docs/CURRENT-STATUS.md` 与 sidecar。

## [v2026.12.57] - 2026-12-29

### 2026.12.57 · Wave 1 安全/数据加固、动态测试清单与 lv-kit/红线门禁（打卡）
> 承接 v2026.12.56。本版为 2026.12.57 统一发版之打卡仓：主测试切换为动态清单并纳回孤儿测试；清除 `model.ts` / `occasions.ts` 的 `eval` / `new Function` 动态代码，收口安全存储与高危空 catch，同步 lv-kit 2026.12.57 与 `check-redlines` 门禁；不改用户 Markdown、预算 JSON 与本地存储格式。

- **动态测试运行器与孤儿测试纳回（PR #50）**：`package.json` 的 `test` 改走 `scripts/run-tests.cjs`；无参数时自动发现 `tests/` 下未被专项脚本认领的主测试文件并保留 `CORE_PRIMARY_TESTS` 跨切面核心测试，先执行 `tsc --noEmit` 再逐文件运行；新增 `tests/w1-1257-runner-and-storage-hardening.test.cjs`。
- **安全存储与高危空 catch 收口（PR #50）**：`src/index.ts` 新增 `readSafeClientStorage` / `writeSafeClientStorage` 统一客户端读写；恢复、日记、数据源、启动台与绑定健康等高危空 catch 补 `console.warn` 诊断日志，保持行为语义与本地存储格式不变。
- **清除动态代码并收紧 CI（PR #51）**：`src/model.ts` / `src/occasions.ts` 改为静态 require 领域模块并使用安全 `Module._compile` 测试兜底，移除 `eval` / `new Function`；新增 `tests/w1-1257-no-eval-guard.test.cjs` 扫描全部 `src/**/*.ts`；`ci.yml` 显式运行 `test:ecosystem:reliability`，`linux-zip-preflight.yml` Node 版本改为 `"24"`。
- **lv-kit 同步与 check-redlines（PR #52）**：同步 `.lv-kit.lock.json`、`public/lv-kit-vault.js`、`src/render/lv-encrypted-notebook.ts`（共享 `sqlAll` / `sqlChunked` 显式 LIMIT ≤64 分页，存在加密本时块归属查询失败 fail-closed 为 `unverified_block`）、`src/render/ui/lv-ui.ts` / `lv-ui.css` 并接入 `scripts/check-redlines.mjs`；预算 JSON 与本地存储格式未改。
- **文档与验证**：`src/version.ts`、中英文 README、`CHANGELOG.md`、`docs/CURRENT-STATUS.md` 与新增 `docs/v2026.12.57-change-log.md` / `docs/releases/release-notes-2026.12.57.md` 同步 2026.12.57；README 仅最新版本直显、`v2026.12.56` 及历史并入唯一折叠区；发布说明不写死 Windows 构建散列，以 GitHub Release 资产 / `package.zip.sha256` 为准。
- **本地构建（2026-12-29）**：`dist/index.js` 2132490 B（gzip 656109 B，ratchet 上限 679,057 B、余 22948 B，hard 700000 B 余 43891 B，warn 660000 B 余 3891 B）、`dist/index.css` 837739 B（840 KiB/860160 B 上限内，余 22421 B）、`dist/kernel.js` 53441 B、`package.zip` 1769567 B / SHA-256 `01c072296e10a9f996616d49e66d2f26a722c2fe762a7bd11f56728f5031faa4`（本地 Windows 快照留档；`package.zip.sha256` 保留 v2026.12.56 官方侧车不动）；`check:bundle` WARN（656109 B ≤ 有效上限 679,057 B）。
- **本地验证（2026-12-29）**：`pnpm check` PASS；完整 `pnpm test` PASS（235 个测试文件全部通过，478.56s）；`pnpm build` PASS；`check:bundle` WARN（656109 B ≤ 有效上限 679,057 B）；`pnpm run test:mobile` PASS；`test:ecosystem:reliability` 81/81；`node scripts/check-redlines.mjs` 0 违规；`pnpm run check:release` PASS（release manifest 32 assets / rollback rehearsal 31 assets / `Release assets: v2026.12.57 checks passed`）；`bazaar-release-preflight --tag v2026.12.57` `BAZAAR_PREFLIGHT_OK`（listed=2026.12.56，zip=1769567B）；devkit `bazaar-check` `BAZAAR_GATE_OK`（issues 0，entries 31）。
- **发布口径**：最终发行资产以 `v2026.12.57` tag CI Release 及其 `package.zip.sha256` 为准；发布后回写 `docs/releases/release-notes-2026.12.57.md`、`docs/v2026.12.57-change-log.md`、`docs/CURRENT-STATUS.md` 与 sidecar。

## [v2026.12.56] - 2026-12-29

### 2026.12.56 · CSS 等价瘦身、农历 1933/2060 表修正与移动无障碍/对比度收口（打卡）
> 承接 v2026.12.54（v2026.12.55 未发打卡仓）。本版为 2026.12.56 统一发版之打卡仓：构建期 CSS 产物等价瘦身（`dist/index.css` 859,932 → 837,591 B，-22,341 B；20 组桌面/移动浅深计算样式 0 差异）、F5 农历表 1933/2060 修正（两段共 60 个公历日转农历错一天）、AXE-CHECKIN-01 移动快速弹层可访问名称与 AXE-CHECKIN-02 浅色移动顶栏日期对比度 >5.6:1；不改用户 Markdown、预算 JSON、lv-kit 与本地存储格式。

- **CSS 产物等价瘦身（PR #46）**：新增 `scripts/css-slim.cjs` 与 webpack `CssSlimPlugin`，production 构建期对 `dist/index.css` 做等价后处理（61 个高频 `--lc-checkin-*` 短别名 `--lqNN` 并同步复制到宿主层、同选择器覆盖声明与重复属性清理、相邻同声明体规则/同条件 at-rule 合并、自定义属性值等价压缩），同步更新 `package.zip`；`dist/index.css` 859,932 → 837,591 B（-22,341 B），840 KiB 硬顶余量 2,569 B；新增 devDependency `postcss@8.5.28`；20 组页面全量计算样式 0 差异，未改预算 JSON、CSS 卫生 cap 与测试阈值。
- **F5 农历表修正（PR #47）**：`src/lunar.ts` 1933 `0x06e95 → 0x16a95`、2060 `0x0a2e0 → 0x092e0`，修复 1933-07-22..08-20 与 2060-04-30..05-29 共 60 个公历日转农历错一天；新增 `tests/lunar-authoritative-1256.test.cjs` 权威表 60 天 + 4 边界日双向回归并注册进 `pnpm test`。
- **无障碍与对比度（PR #47）**：AXE-CHECKIN-01 移动快速弹层 `.b3-dialog__container` 补本地化 `aria-label`（`app.quickDialogAria`）；AXE-CHECKIN-02 浅色移动顶栏日期颜色改为 `color-mix(in srgb, var(--lc-checkin-text) 72%, var(--lc-checkin-bg))`，对比度 >5.6:1（原 4.46:1）；回归断言补入 `tests/mobile-dialog.test.cjs`。
- **文档与验证**：`src/version.ts`、中英文 README、`CHANGELOG.md`、`docs/CURRENT-STATUS.md` 与新增 `docs/v2026.12.56-change-log.md` / `docs/releases/release-notes-2026.12.56.md` 同步 2026.12.56；README 仅最新版本直显、`v2026.12.54` 及历史并入唯一折叠区；预算 JSON、测试门禁与本地存储格式未改。
- **本地构建（2026-12-29）**：`dist/index.js` 2217215 B（gzip 665557 B，ratchet 上限 679,057 B、余 13500 B，hard 700000 B 余 34443 B）、`dist/index.css` 837739 B（840 KiB/860160 B 上限内，余 22421 B）、`dist/kernel.js` 53441 B、`package.zip` 1777878 B / SHA-256 `bc9f0cbf347fddf10e2a554de76875629b08fac8cd45f0869428b1ae8be79dc0`（本地 Windows 构建快照留档；`package.zip.sha256` 已按 Release 实际资产回写；`check:bundle` 位于 WARN：index.js gzip 665557 B 高于 660,000 B 告警线，低于有效上限 679,057 B）。
- **发布回执**：v2026.12.56 已由 tag CI 发布 GitHub Release（release id 501755269，published 2026-12-29T02:17:35Z）；Linux CI 构建 `package.zip` 1777878 B / SHA-256 `24c47fbfd8ac15d05f694bd1c78027931325ad11abf09001326192af891418cd`（本地 Windows 快照 1777878 B / SHA-256 `bc9f0cbf347fddf10e2a554de76875629b08fac8cd45f0869428b1ae8be79dc0`，字节数相同、散列不同，以 Release 为准）；`package.zip.sha256` 已按 Release 实际资产回写（78 B，asset digest `96224220f992a7e021cfc9239b1441693e03a5d9001027c46323cadb59bfe6e8`）。
- **发布口径**：最终发行资产以 `v2026.12.56` tag CI Release 为准；已回写 `docs/releases/release-notes-2026.12.56.md`、`docs/v2026.12.56-change-log.md`、`docs/CURRENT-STATUS.md` 与 sidecar。

## [v2026.12.54] - 2026-12-28

### 2026.12.54 · 日历选中日旁补卡直达与 siyuan 1.3.0 适配（打卡）
> 承接 v2026.12.51（v2026.12.52、v2026.12.53 未发打卡仓）。本版为 2026.12.54 统一发版之打卡仓：回顾日历选中日期旁新增 44×44「补卡」直达按钮，点击预选当日可补项目并展开既有批量补记预览，复用补卡/批量补卡/矩阵/撤销链路，单击日期仍只选中日期；适配 siyuan 1.3.0 的 FormData 类型与 openTab 可空返回；不改用户 Markdown、预算 JSON 与本地存储格式。

- **日历选中日旁补卡直达（快赢 ② / PR #43）**：回顾日历选中日摘要旁新增 44×44「补卡」按钮（无当日可补项目时禁用并说明）；点击后预选当日可补项目并展开既有批量补记预览，复用现有单日/批量补卡、矩阵补卡与撤销逻辑；单击日期本身仍只做选日、不自动进入补卡。
- **siyuan 1.3.0 适配（PR #42）**：适配 `FormData` 类型与 `openTab` 可空返回类型，`pnpm check` 通过且无行为回归。
- **文档与验证**：`src/version.ts`、中英文 README、`CHANGELOG.md`、`docs/CURRENT-STATUS.md` 与新增 `docs/v2026.12.54-change-log.md` / `docs/releases/release-notes-2026.12.54.md` 同步 2026.12.54；README 仅最新版本直显、`v2026.12.51` 及历史并入唯一折叠区；`pnpm check`、`pnpm build`、`pnpm check:bundle`、`CI=true pnpm run check:release`、完整 `pnpm test`、`pnpm run test:mobile`、`ecosystem-reliability` 与集市 `bazaar-release-preflight --tag v2026.12.54`（`BAZAAR_PREFLIGHT_OK`）结果见 `docs/CURRENT-STATUS.md`。
- **本地构建（2026-12-28）**：`dist/index.js` 2216933 B（gzip 665466 B，ratchet 上限 679,057 B、余 13591 B，hard 700000 B 余 34534 B）、`dist/index.css` 859932 B（840 KiB/860160 B 上限内）、`dist/kernel.js` 53441 B、`package.zip` 1778362 B / SHA-256 `e48d9b6225ed09e549931f364b326d026fc3742bb1204af6d18d9e91ad3e62a9`（本地 Windows 构建快照留档；`package.zip.sha256` 已按 Release 实际资产回写；`check:bundle` 位于 WARN：index.js gzip 665466 B 高于 660,000 B 告警线，低于有效上限 679,057 B）。
- **发布回执**：v2026.12.54 已由 tag CI 发布 GitHub Release（release id 501168674，published 2026-12-28T16:44:21Z）；Linux CI 构建 `package.zip` 1778362 B / SHA-256 `af500bb7e6f3552f1e2941e1459379c3c6563922410c190184d0f40e955028c1`（本地 Windows 快照 1778362 B / SHA-256 `e48d9b6225ed09e549931f364b326d026fc3742bb1204af6d18d9e91ad3e62a9`，字节数相同、散列不同，以 Release 为准）；`package.zip.sha256` 已按 Release 实际资产回写（78 B，asset digest `90637e6fdf7f770d813a163c4367e7f85b338d6ddc643b28c8a54816d65fe678`）。
- **发布口径**：最终发行资产以 `v2026.12.54` tag CI Release 为准；已回写 `docs/releases/release-notes-2026.12.54.md`、`docs/v2026.12.54-change-log.md`、`docs/CURRENT-STATUS.md` 与 sidecar。

## [v2026.12.51] - 2026-12-28

### 2026.12.51 · 移动端走查修复、只读内核 MCP lv_checkin 与 lv-kit 加固（打卡）
> 承接 v2026.12.50。本版为 2026.12.51 统一发版之打卡仓：修复移动端走查发现的单行回执、标签/顶部瘦身与回执撤销热区问题；新增只读内核 MCP `lv_checkin` 并加固只读 SQL 守卫与 goja 内核包；同步 lv-kit 2026.12.51 共享底座加固；不改用户 Markdown、预算 JSON 与本地存储格式。

- **移动端走查修复**：390×844 回执收敛为单行并精简标签/顶部占用；补全移动回执撤销热区（44×44 触控）并清零移动审计项（冻结弹窗初始焦点回退、可见标签判定、修复横幅折叠键按日+项隔离、窄屏文案与展开热区）；适配上游 lv-ui 自动聚焦守卫契约。
- **只读内核 MCP `lv_checkin`**：新增 `stats` / `list_items` / `get_item_history` / `list_occasions` 只读查询能力；加固只读 SQL 守卫（分片读取、参数校验、错误脱敏）与 goja 内核包（ES2015 静态安全扫描、自包含 IIFE）。
- **共享底座同步**：同步 lv-kit 2026.12.51 加固（PR #10 548af397），包含 `lv-kernel-mcp` / `lv-ui` 自动聚焦与交互修复、内核 MCP `schema.type` 联合校验。
- **文档与验证**：`src/version.ts`、中英文 README、`CHANGELOG.md`、`docs/CURRENT-STATUS.md` 与新增 `docs/v2026.12.51-change-log.md` / `docs/releases/release-notes-2026.12.51.md` 同步 2026.12.51；README 仅最新版本直显、历史并入唯一折叠区；`pnpm build` ✅、`pnpm check`（tsc）✅、`pnpm check:bundle` ⚠️ WARN 665463 B ≤ 679057 B、`CI=true pnpm run check:release` ✅、完整 `pnpm test` ✅、`ecosystem-reliability` ✅ 81/81、devkit `bazaar-check` ✅ `BAZAAR_GATE_OK`（issues 0）。
- **本地构建（2026-12-28）**：`dist/index.js` 2216811 B（gzip 665463 B，ratchet 上限 679,057 B、余 13,594 B）、`dist/index.css` 860023 B、`dist/kernel.js` 53462 B、`package.zip` 1777741 B / SHA-256 `50c8153dda56dc0ef419be2df6b39c80f94009079ea2ed5ace0eed6fd5bbeba7`（本地 Windows 构建快照留档；`package.zip.sha256` 已按 Release 实际资产回写）。
- **发布回执**：v2026.12.51 已由 tag CI 发布 GitHub Release（release id 500172651，published 2026-12-28T00:36:14Z）；Linux CI 构建 `package.zip` 1777709 B / SHA-256 `aa810c13898532d36cf31073a7f57d5e0001d467193b86d0f53b40f6c9a6e2ff`（本地 Windows 快照 1777741 B / SHA-256 `50c8153dda56dc0ef419be2df6b39c80f94009079ea2ed5ace0eed6fd5bbeba7`，字节数差 32 B、散列不同）；`package.zip.sha256` 已按 Release 实际资产回写（78 B，asset digest `e12455e8e37e17661d886f8710d20b4928e96ecc2ae7bd235fa5afd2aa64734f`）。

## [v2026.12.50] - 2026-12-27

### 2026.12.50 · 裸中文清零 22→0、关闭非首卡主 CTA 真核验证债与移动端撤销条遮挡修复（打卡）
> 承接 v2026.12.48。本版为 v2026.12.50 第 2 档发版之打卡仓：清零剩余 22 处裸中文并补齐双语词条；在隔离 SiYuan 3.9.1 真核完成「非首卡主 CTA」5 卡夹具 4 条件走查并关闭 12.22 验证债（同步复核 C-01..C-04）；修复 390×844 移动端底部撤销提示条被底栏导航遮挡；不改功能逻辑、用户 Markdown、预算 JSON 或本地存储格式。

- **裸中文清零 22→0**：`src/index.ts`（17 处，含 `msg.undoFail` 去裸中文兜底、同步锁暂存、免死金牌上限、全生态/睡前日记、罗盘 AI 设置、今日无记录、诊断复制失败独立键）、`src/render/bind-editor.ts`（3 处）、`src/render/save-form.ts`（2 处）全部迁至 `t()`；`src/i18n.ts` zhCN/enUS 同步新增 12 键（3,365→3,377，键集/占位符对齐、en 零残留中文）；根仓 canonical 裸中文 22→0（仅共享 kit 豁免 1 处未触碰）。
- **关闭 12.22「非首卡主 CTA」验证债 + C-01..C-04 复核**：隔离 SiYuan 3.9.1 真核 5 卡夹具 4 条件真实点击非首卡「打卡」主 CTA，事件 0→1 且其他卡不变、按钮桌面 100×44 / 移动 44×44、hitAll=true、0 溢出/0 错误、`hostUnchanged=true`；C-01 `showJournalTargetFailure` 原因映射、C-02 日记块缓存自愈、C-03 清锚点 `null` + 自定义图标 fetch 超时、C-04 `src/ui/polish.scss:1535-1541` 粗指针/窄屏 44px 均在 main 生效；`docs/CURRENT-STATUS.md` 12.22 NOT_TESTED 条目关闭。
- **移动端底部撤销提示条遮挡修复**：`src/ui/components/_today.scss` 将移动宿主内 `.lc-checkin__recent-record` 抬升到底栏导航上方（`bottom: calc(max(var(--lc-checkin-nav-height, 58px), 65px) + env(safe-area-inset-bottom, 0px) + 10px)`）；390×844 实测 `toastRect.bottom=769 ≤ navRect.top=779`（overlap=0，10px 间隙），「撤销」按钮 48×44 五点命中全过并真实点击回退（事件 1→0），桌面位置不变。
- **文档与验证**：`src/version.ts`、中英文 README、`CHANGELOG.md`、`docs/CURRENT-STATUS.md` 与新增 `docs/v2026.12.50-change-log.md` / `docs/releases/release-notes-2026.12.50.md` 同步 2026.12.50；README 仅最新版本直显、`2026.12.48` 及历史并入唯一折叠区；`pnpm check`、`pnpm build`、`pnpm check:bundle`、`CI=true pnpm run check:release`、`pnpm run test:i18n`、完整 `pnpm test`（193 文件）与 `pnpm run test:ecosystem:reliability`（81/81）结果见发版记录。
- **本地构建（2026-12-27）**：`dist/index.js` 2213546 B（gzip 664731 B，ratchet 上限 679,057 B、余 14326 B）、`dist/index.css` 857435 B、`package.zip` 1757420 B / SHA-256 `d43b05e0551324952edcf87cb10cddcd68132189c47989cadcc77a4510189f12`（本地 Windows 构建快照留档；`package.zip.sha256` 与 release notes 已按本地构建回填，正式发布后按 Linux CI 实际资产回写；`check:bundle` 位于 WARN：index.js gzip 664,731 B 高于 660,000 B 告警线，低于有效上限 679,057 B）。
- **发布回执**：v2026.12.50 已由 tag CI 发布 GitHub Release（release id 499498378，published 2026-12-27T11:54:58Z）；Linux CI 构建 `package.zip` 1757382 B / SHA-256 `743570111fe2be825df08e9ecb55756c501dacd50c78aaf0d14097ac88164fac`（本地 Windows 快照 1757420 B / SHA-256 `d43b05e0551324952edcf87cb10cddcd68132189c47989cadcc77a4510189f12`，字节数差 38 B、散列不同）；`package.zip.sha256` 已按 Release 实际资产回写（78 B，asset digest `f64f5cdf827c8999d5c91530ad6c8925ae128ee22e19c847c41c749a3ce174bf`）。

## [v2026.12.48] - 2026-12-27

### 2026.12.48 · UI 现代化试点、移动端 390 抛光与共享 lv-kit T0 同步（打卡）
> 承接 v2026.12.43。本版为 v2026.12.48 统一发版之打卡仓：完成 UI 现代化缩范围试点（弹窗动效 0.18s/末态 transform:none 去 forwards、等价重复规则清理、暗色/异色回退与错名 destructive 语义令牌收口、清理冗余 blur(2px)）与移动端实拍小修（新建打卡项底栏排版、浅色专注按钮对比度），并同步 lv-kit T0（document 实时 getDoc 瘦身与内核 MCP 封装）；不改用户 Markdown、预算 JSON、门禁测试与本地存储格式。

- **UI 现代化 P0/P1**：弹窗动效收敛为 0.18s 且末态 `transform:none` 去掉 `forwards`；清理等价重复规则；暗色/异色表面回退与错名 destructive 收口语义令牌；清理冗余 `blur(2px)`。
- **移动端 390 实拍修复**：新建打卡项底栏排版不再挤压错位，浅色 `.is-focusing` 专注按钮对比度达标（5.54:1，暗色 7.47:1）。
- **共享 lv-kit T0**：同步 `lv-notice-kit.ts` 实时 `getDoc()` 瘦身投影与新增 `lv-kernel-mcp.ts` 封装（lock 30 项，sourceCommit 保持 `2397956b…`）。
- **文档与验证**：`src/version.ts`、中英文 README、`CHANGELOG.md`、`docs/CURRENT-STATUS.md` 与新增 `docs/v2026.12.48-change-log.md` / `docs/releases/release-notes-2026.12.48.md` 同步 2026.12.48；README 仅最新版本直显、旧版摘要并入唯一历史折叠区，中英对齐；预算 JSON、测试门禁与本地存储格式未改。
- **本地构建（2026-12-27）**：`dist/index.js` 2211767 B（gzip 664280 B，ratchet 上限 679,057 B、余 14777 B）、`dist/index.css` 857126 B、`package.zip` 1755904 B / SHA-256 `4b3b356d82e08e84271d138f44a398cd66d1965ff51af060312dd9c0a2f3b311`（本地 Windows 构建快照留档；`package.zip.sha256` 已按本机实测回填，GitHub Release 产出后按 Linux CI 实际资产回写）。
- **发布回执**：v2026.12.48 已由 tag CI 发布 GitHub Release（release id 499221019，published 2026-12-27T05:43:04Z）；Linux CI 构建 `package.zip` 1755869 B / SHA-256 `fb73ccb51672e1d4992b979dce8a1a7c4f8b0bdcd9e7ec7ab808036f4121a0e7`（本地 Windows 快照 1755904 B / SHA-256 `4b3b356d82e08e84271d138f44a398cd66d1965ff51af060312dd9c0a2f3b311` 字节数不同、哈希不同，以 Release 实际资产为准）；`package.zip.sha256` 78 B asset digest `af96bd73491a83a209db6313f1d690894bb7dc1ee25b9d068bbebb997dfbd56d`，Release 另附 `dist/index.js` 2211749 B、`dist/index.css` 857126 B、`plugin.json` 1906 B 与 `release-provenance.json` 8077 B / asset digest `f183638a85d20bb08552088ae43656f0f36a8a5929b165043a634a9be929e017`。
## [v2026.12.43] - 2026-12-25

### 2026.12.43 · 第一波核心流程打磨（打卡）：撤销窗口与补签体验、更多设置去轮询、原生页签前进/后退
> 承接 v2026.12.42。本版为 2026.12.43 第一波核心流程打磨之打卡仓：打卡成功回执撤销窗口 2.6 秒延至 6 秒并支持悬停/聚焦暂停；补签改昨天/前天快捷按钮与原生日期选择器；更多→设置去掉 3 秒轮询改为渲染后一次定位；自定义页签接入思源 3.9.1 原生前进/后退恢复页面与滚动位置；不改用户 Markdown、预算 JSON、门禁测试与本地存储格式。

- **撤销与补签**：`src/features/undo-window.ts` / `src/index.ts` 回执撤销窗口 6000ms，悬停/聚焦暂停并保留剩余时间；`bind-today.ts` / `notice.ts` 补签支持昨天/前天预设与日期选择器，点击预设只填入不提交，中英 i18n 补齐。
- **更多页设置与导航**：`more.ts` / `index.ts` 删除更多→设置 3 秒（60×50ms）轮询，宿主记录待定位分组并在设置绑定后一次切 nav + 聚焦标题；接入 #22202 原生 pushNavigationHistory / onHistoryRestore，恢复页面与滚动位置；打开绑定文档保留打卡页签。
- **回归与边界**：新增 `tests/w1-1243-checkin-core-ux.test.cjs`，更新撤销窗口断言；核查浮动 dock 无仓库侧移出/失焦收起逻辑（#22071 宿主效果待真机复核）。
- **文档与验证**：`src/version.ts`、中英文 README、`CHANGELOG.md` 与发布材料同步 2026.12.43；README 仅最新版本直显、旧版摘要并入唯一历史折叠区，中英对齐；预算 JSON、测试门禁与本地存储格式未改。
- **发布回执**：v2026.12.43 已由 tag CI 发布 GitHub Release（release id 496885678，published 2026-12-25T03:25:36Z）；Linux CI 构建 `package.zip` 1756068 B / SHA-256 `91a69cafea490d426db7d839cd150b4e8810fad48620072cd7dc5566c69f5643`（本地 Windows 快照 1756068 B / SHA-256 `4c73757b7b3819981329716ecef0f7d289497779251b033ae8bba9109cedc256` 字节数相同、哈希不同，以 Release 实际资产为准）；`package.zip.sha256` 78 B asset digest `ca73184d6dff557aec7289c179a29aba9c18a1ff2ba49a9275be8b8e495089d9`，Release 另附 `release-provenance.json` 8077 B / asset digest `487ab714db71f58790b8ea747ed5e3f82229d4cdc67e77f98fa2e31b113f120c`。

## [v2026.12.42] - 2026-12-25

### 2026.12.42 · 维护补丁（8 仓统一）：修复 page-nav 按需分包失败/离线时覆盖更多页的问题（打卡）
> 承接 v2026.12.41。本版为 2026.12.42 维护补丁（8 仓统一）之打卡仓：修复 page-nav 按需分包失败/离线时覆盖更多页的问题（More 页不再依赖 page-nav 分包，菜单/入口在分包不可用时仍可用；保留其它页失败提示与重试）；不改用户 Markdown、预算 JSON、测试门禁与本地存储格式。

- **更多页韧性修复**：`src/index.ts` 将 `more` 从 `needsPageNav` 排除，并在 `page === "more"` 分支直接绑定 `bindMoreNavigationFor`；page-nav 分包不可用/加载失败时不再用错误 fallback 覆盖 `renderMoreView()`，appearance/archived 等入口仍可用，其它页保留失败提示与 `retry-chunk` 重试。
- **回归测试**：`tests/dynamic-chunks-release.test.cjs` 覆盖 More 页独立于 page-nav 分包、appearance/archived 可点击并进入设置/归档。
- **文档与验证**：`src/version.ts`、中英文 README、`CHANGELOG.md` 与发布材料同步 2026.12.42；README 仅最新 v2026.12.42 直显、v2026.12.41 移入唯一历史折叠区，中英对齐；预算 JSON、测试门禁与本地存储格式未改。
- **发布回执**：v2026.12.42 已由 tag CI 发布 GitHub Release（release id 496754125，published 2026-12-25T00:19:33Z）；Linux CI 构建 `package.zip` 1749557 B / SHA-256 `ecb394da9003a06971e613698f6d38a831ecb3de09883a24d7d388cf85a13a5b`（本地 Windows 快照 1749557 B / SHA-256 `fc30a3ffe885f3f3b5144426b491988f27c5fa7af7af1cba9fbe97516097073d` 字节数相同、哈希不同，以 Release 实际资产为准）；`package.zip.sha256` 78 B asset digest `54be34d6ca14883bcecde12e8fda93eb781efb5be157c3207a4c5d178ef874a3`，Release 另附 `release-provenance.json` 8077 B / asset digest `68f7d1f58af26d301fe8313edf0dcbcd86f9486658a9664db4e0a6461155b528`。

## [v2026.12.41] - 2026-12-25

### 2026.12.41 · Wave1 预算瘦身：page-nav 按需分包与加载失败重试（打卡）
> 承接 v2026.12.40。本版为 2026.12.41 Wave1 预算瘦身之打卡仓：将仅非今日页使用的页面导航绑定 `render/bind-page-navigation.ts` 拆为 `page-nav.chunk.js` 动态分包，首次进入 review/insights/archived/more 时按需加载并重渲染绑定；主入口 gzip 678,698→663,110 B（raw 2,277,180→2,210,776 B，ratchet 679,057 余 15,947 B）；为分包加载失败补齐错误 fallback 提示与点击重试恢复；不改行为逻辑、预算 JSON、测试门禁与本地存储格式。

- **主入口瘦身**：`src/index.ts` 改 `import type {BindPageNavigationHost}` + 新增 `loadPageNavModule()` 动态 import（`webpackChunkName:"page-nav"`），沿用既有 archived/review/editor/occasions/settings loader 状态、并发单飞与缓存；`render()` 对非 today/editor/occasions/settings 页面首次加载后自动重渲染绑定；`plugin.json.publish.resources` 登记 `page-nav.chunk.js`。
- **失败提示与重试**：`renderChunkFallbackView` 增加 `page-nav` kind（复用 `chunk.failed/failedHint/init.retry` 文案与 `data-action="retry-chunk"` 按钮）；page-nav error 时 render 展示 fallback，点击重试重新加载并重渲染绑定；错误态不自动无限重试，loading 期间并发只发起一次 chunk 请求。
- **测试补齐**：扩展 `tests/dynamic-chunks-release.test.cjs` 覆盖 page-nav 首次失败→error→重试成功→ready、并发去重、缓存复用、fallback/重试接线与 fake-root 安全绑定。
- **文档与验证**：`src/version.ts`、中英文 README、`CHANGELOG.md` 与发布材料同步 2026.12.41；README 仅最新 v2026.12.41 直显、v2026.12.40 移入唯一历史折叠区，中英对齐；预算 JSON、测试门禁与本地存储格式未改。
- **发布回执**：v2026.12.41 已由 tag CI 发布 GitHub Release（release id 496459173，published 2026-12-24T18:11:58Z）；Linux CI 构建 `package.zip` 1749815 B / SHA-256 `e934aab70833046a4d48644de615bb12a09c035d9778c918afd9fc137952e2bd`（本地 Windows 快照 1749815 B / SHA-256 `db2994ea…` 字节数相同、哈希不同，以 Release 实际资产为准）；`package.zip.sha256` 78 B asset digest `ade3d195…`。

## [v2026.12.40] - 2026-12-24

### 2026.12.40 · 全插件 UI 细节优化专项：打卡 P0/P1（窄屏编辑器防遮挡、热力格 roving、Dock 搜索、免死金牌触控、摘要播报）
> 承接上一版。本版为 2026.12.40 UI 细节优化专项之打卡仓 P0/P1：窄屏编辑器页不再挂载内嵌提醒摘要，避免遮挡题型单选；年度/月/周热力图改单停靠点 roving 键盘（365→1 个 Tab 停靠点），保留方向键/Home/End 与 Enter/Space；Dock 窄态今日搜索框提升至最小宽 112px；移动年度热力保留完整横滚并加边缘渐隐与滑动提示；免死金牌弹窗移动端控件 ≥44px/输入 16px 并移除内联样式；内嵌摘要改 role=status + aria-live 播报；不改用户 Markdown、预算 JSON、测试门禁与本地存储格式。

- **窄屏编辑器防遮挡**：`src/render/reminder-delivery.ts` 识别编辑表面（自身/closest/后代/父级）并跳过内嵌摘要挂载、清理旧节点与 runtime 引用；今日页仍可按原逻辑恢复展示。
- **热力格键盘模型**：年度/定量 SVG 改 `role=group` 且全网格仅 1 个 `tabindex=0`，月/周网格同样唯一停靠点；方向键（年度 SVG 左右 ±7 天/上下 ±1 天，月/周左右 ±1 天/上下 ±7 天）、Home/End 移动并同步 roving，Enter/Space 保留钻取；折叠态仍只渲染摘要。
- **Dock 窄态搜索**：窄 Dock 中 `.lc-checkin__today-search` 最小宽提升至 112px 并弹性伸展，输入框填满可用宽度替代 64px 限制。
- **移动年度热力**：年度/定量视图均挂载移动端横滚提示；移动/粗指针下滚动容器加左右 14px 渐隐 mask 并显示 hint pill，保留 680/768/700 完整横滚。
- **免死金牌弹窗**：`src/index.ts` 移除 28-32px/12-13px 内联样式并改为类布局；移动端 `.lc-checkin-modal-host--mobile` 日期/文本输入 44px/16px，删除/预设/添加/列表项 ≥44px；热力年份导航按钮提升至 44×44。
- **内嵌摘要读屏**：内嵌摘要 section 增加 `role=status`、`aria-live=polite`、`aria-atomic=true`，不额外挂 announcer 避免双播报。
- **文档与验证**：`src/version.ts`、中英文 README、`CHANGELOG.md` 与发布材料同步 2026.12.40；README 仅最新 v2026.12.40 直显、v2026.12.39 移入唯一历史折叠区，中英对齐；预算 JSON、测试门禁与本地存储格式未改。

## [v2026.12.39] - 2026-12-24

### 2026.12.39 · 体验二包：窄屏内嵌提醒、移动顶栏日期与运行反馈 i18n（打卡）
> 承接上一版。本版为 2026.12.39 体验二包：窄屏每日提醒摘要改为页内卡片（不再压住今日概览与编辑器），逾期提醒不常驻；默认关闭提示改为可关闭的内嵌条；移动顶栏显示日期与星期；打卡、撤销、AI 等待与教练等运行反馈补齐中英 i18n；两处既有静态契约测试对齐真实守卫；不改用户 Markdown、预算 JSON 与本地存储格式。

- **窄屏内嵌提醒摘要**：窄屏每日提醒摘要改为页内卡片，不再遮挡今日概览与编辑器；逾期提醒不常驻；摘要传入根节点并清理跨日/静音残留。
- **内嵌提示与移动顶栏**：默认关闭提示改为可关闭的内嵌条；移动顶栏显示日期与星期。
- **运行反馈 i18n 补齐**：打卡、撤销、AI 等待、教练等运行反馈补齐中英 i18n 文案，中英键对齐。
- **文档与验证**：`src/version.ts`、中英文 README、`CHANGELOG.md` 与发布材料同步 2026.12.39；README 仅最新 v2026.12.39 直显、v2026.12.38 移入唯一历史折叠区，中英对齐；预算 JSON 与本地存储格式未改。
- **验证**：`tsc --noEmit`（等价 check）、`pnpm build`、`check:bundle`、`check:release`、定向与全量测试结果见 `docs/CURRENT-STATUS.md`、`docs/v2026.12.39-change-log.md` 与 `docs/releases/release-notes-2026.12.39.md`。

## [v2026.12.38] - 2026-12-24

### 2026.12.38 · 体验首包：回顾备注防丢稿、卡片菜单补卡与批量轻确认/整批撤销（打卡）
> 承接上一版。本版为 2026.12.38 体验首包，无共享底座代码变更：回顾行内备注按 eventId 保存会话草稿，切筛选/日期/工作区不丢未保存内容；今日卡片「⋯」菜单新增「补卡（选日期）」并复用左滑补卡路径，首次进入 Today 给可关闭手势提示；批量完成/跳过/归档前轻确认，批量完成回执支持整批撤销；不改用户 Markdown、预算 JSON 与本地存储格式。

- **回顾备注防丢稿**：回顾记录行内备注输入即按 eventId 记入会话草稿（`historyNoteDrafts`，不落盘），切换搜索/渠道/日期/工作区后重新打开编辑器仍保留；保存成功、无变更保存或删除记录时清草稿；输入草稿不触发持久化写入。
- **卡片菜单补卡与手势提示**：卡片「⋯」菜单新增「📅 补卡（选日期）」（仅非归档且非 atMost），与左滑补卡共用 `runBackfillFlow` 选日期校验、revisionFingerprint 与写入路径；首次进入 Today 展示一次性可关闭提示条（关闭后 localStorage 记住）。
- **批量操作防误触与整批撤销**：批量完成/跳过/归档前统一轻确认（`review.batchConfirm` + 数量/动作/前 3 项名称，取消不写入）；批量完成回执携带整批 `eventIds`，文案为「已完成 N 个项目」且撤销按钮显示「撤销 ×N」，一次 `removeEvents` 整批恢复；单条完成/撤销语义不变。
- **文档与验证**：`src/version.ts`、中英文 README、`CHANGELOG.md` 与发布材料同步 2026.12.38；README 仅最新版本直显、旧版摘要并入唯一历史折叠区；预算 JSON 与本地存储格式未改。
- **验证**：`tsc --noEmit`（等价 check）、`pnpm build`、`check:bundle`、`check:release`、定向与全量测试结果见 `docs/CURRENT-STATUS.md`、`docs/v2026.12.38-change-log.md` 与 `docs/releases/release-notes-2026.12.38.md`。
- 不改思源原文 Markdown 与本地存储格式。

## [v2026.12.37] - 2026-12-23

### 2026.12.37 · 共享 AI 安全修复、WP-11 legacy 清零与发布工作流同构（打卡）
> 承接上一版。八仓统一 CalVer `2026.12.37` 发版：同步 AI 安全修复 4 条、WP-11 legacy 分包全清零（ai-hub / compass-settings / compass-dock / compass 主包由 TS 确定性重建）、B-01 capture 安全修复与 focus-trap 修复，并将 `release.yml` 切到组织 reusable-plugin-release 模板；不改用户 Markdown、预算 JSON 与本地存储格式。

- **AI 安全修复（4 条）**：P2-4 所有显式/共享 API Key 一律必须通过已授权 source 白名单（移除私有 Key 绕过）；P2-5 模型原始响应不进错误文案，错误脱敏 Bearer/sk-/手机号/邮箱/身份证/URL query；P2-6 AI 等待浮层每实例唯一 id、只清自身栈层，并发不互拆；P2-7 浮层焦点记录→初始焦点→Tab 焦点陷阱→关闭恢复（`lv-kit-ai-hub` 重建）。
- **WP-11 legacy 全清零**：8 个 legacy 分包全部由 TS 重建；本仓同步 `public/lv-kit-*.js` 与 `.lv-kit.lock.json`（`legacyPatches: []`）；compass 主包对齐 B-02 toast 只隐藏不代点并修复 C-08 的 51 处多余右括号，恢复边框/背景/阴影声明。
- **capture / focus-trap**：B-01 `lv-kit-capture` 的 title/data-doc-id HTML 转义与上传扩展名白名单清洗；`mountPortalOverlay` 用 `parentNode` 判重，避免无 parentElement DOM 重复挂载，ai-hub 同步重建。
- **发布工程与文档**：`release.yml` 迁移到 reusable-plugin-release 模板，Linux preflight 与 caller Node 24 对齐；README 仅最新 v2026.12.37 直显、v2026.12.36 移入唯一 `<details>`，中英对齐；`src/version.ts` 与发布材料同步 2026.12.37；预算 JSON 未改。
- **验证**：`pnpm check`、全量 `pnpm test`、`pnpm build`、`pnpm check:bundle`、`pnpm check:release` 结果见 `docs/CURRENT-STATUS.md`、`docs/v2026.12.37-change-log.md` 与 `docs/releases/release-notes-2026.12.37.md`。
- **发版资产**：v2026.12.37 tag CI Linux Release（Release id 494518866）`package.zip` 1746816 B / SHA-256 `4dd0a7fb9219ee4a0790036941e8f2f7fe48f104b54b564a048182d579ffa8b1`；本地 Windows 快照同字节数（SHA-256 `73ef2951421de1cef10cadb29dcc55f8890330884a46643149ef87f70ed7114e`），`package.zip.sha256` 已按 Release 实际资产回写。
- 不改思源原文 Markdown 与本地存储格式。

## [v2026.12.36] - 2026-12-22

### 2026.12.36 · 共享底座批次 0 安全热修、通知中心收口与危险确认初始焦点（打卡）
> 承接 `v2026.12.34`。八仓统一 CalVer `2026.12.36` 发版：同步共享底座批次 0 安全热修（vault / reconcile / 块助手 / 罗盘 / AI / 通知中心与发布门禁），并落地打卡 H-04 危险确认框初始焦点改取消按钮；不改用户 Markdown、预算 JSON 与本地存储格式。

- **危险确认框键盘安全（H-04）**：`src/render/notice.ts` 中危险确认弹窗初始焦点改为 `[data-confirm-cancel]`（普通确认仍为 `[data-confirm-ok]`），焦点在取消时按 Enter 不再误确认；`tests/mobile-dialog.test.cjs` 新增危险/普通确认初始焦点分派断言。
- **共享底座批次 0 安全热修**：同步 vault（2026↔2027 跨年联合备份、分片读错 fail-closed 不清空整月、坏行 quarantine、备份/恢复文案诚实与确认框 fail-closed）、reconcile（去 300 篇截断、≤250 分批核验、删除前逐篇严格空壳复验、SQL 异常 fail-closed）、块助手（3.9 加密本写入 fail-closed/只读/保留属性/排版回滚）、罗盘（确认/输入框 z-index fallback 1350、Enter 仅输入/确认提交）与 AI（官方 ID 精确白名单、缓存源隔离、secret 写入 fail-closed、Tier2 Key allowedHosts 绑定、URL/私网/重定向/路径穿越校验、ai-hub 外链仅 http(s)、公共池 `expectedOrigin` 外发绑定）。
- **通知中心**：思源官方/第三方 `#message` 右上角 snackbar 保留原样显示，小驴通知中心静默归档（不隐藏原生、不替代胶囊）；error/升级未读，思源筛选纳入官方/升级/错误；第三方提醒弹窗仅在回执可见时收拢。
- **门禁与验证**：根仓 CI 夹具修复 + 负向反证；`release-gate` 常用预算口径修复；i18n 基线纯向下刷新；共享 kit 全量回归 629 pass / 0 fail / 1 skip（既有 skip）；本仓同步 `lv-kit-*` 与 `src/render/lv-*` 后重建，预算 JSON 未改；README 更新日志只显最新、历史合并单 details。
- **验证**：`pnpm check`、全量 `pnpm test`、`pnpm build`、`pnpm check:bundle`、`pnpm check:release` 与 `tests/mobile-dialog.test.cjs` 结果见 `docs/CURRENT-STATUS.md`、`docs/v2026.12.36-change-log.md` 与 `docs/releases/release-notes-2026.12.36.md`。
- **发版资产**：v2026.12.36 tag CI Linux Release（Release id 493095347）`package.zip` 1746844 B / SHA-256 `b0ab03832d21f037f8396657812a7585bee5f9618cf82c911a49bde6642c661e`；本地 Windows 快照同字节数（SHA-256 `75331d4d5b9b6fd86b8a1d94c3dfdd06aeea3e417c37995cb3f9d03b16b7e1ea`），`package.zip.sha256` 已按 Release 实际资产回写。
- 不改思源原文 Markdown 与本地存储格式。

## [v2026.12.34] - 2026-12-21

### 2026.12.34 · 可访问性与字号对比度收口（打卡）
- **小字号抬升**：周负荷空态说明 `lc-checkin__week-load-empty-skeleton` 11→12px（`src/render/fragments.ts`）、回顾月历冻结标记 `is-freeze-mark` 9→12px（`src/render/review.ts`），消除残余 12px 以下文字；`tests/a11y-keyboard-focus.test.cjs` 同步更新断言。
- **普通文本改用对比度文本变体**：`--lc-checkin-accent` / `--lc-checkin-success` / `--lc-checkin-danger` 直接作文本色的多处（`src/ui/components/_archived.scss`、`_base.scss`、`_review.scss`、`_today.scss`、`src/ui/polish.scss`）切换到 `--lc-checkin-accent-text` / `--lc-checkin-success-text` / `--lc-checkin-danger-text`；背景/边框等非文本用途不变。
- **四皮肤级联/矩阵断言**：`tests/ui-theme.test.cjs` 显式解析四套主题皮肤级联并锁定 palette 块 4 皮肤互异矩阵（2/2 通过，防退化）；不改共享 kit、JS/gzip 预算、CSS 上限（840 KiB / 860,160 B 未改）与本地存储格式（`bundle-budget.json`/`chunk-budget.json` 未改）。
- **验证**：`pnpm check`、全量 `pnpm test`、`pnpm build`、`pnpm check:bundle`（主包 gzip 679,024 B ≤ 679,057 B，余 33 B，warning 阈值提示）、`tests/ui-theme.test.cjs`、`tests/release-assets.test.cjs`（`pnpm run check:release`）结果见 `docs/CURRENT-STATUS.md`、`docs/v2026.12.34-change-log.md` 与 `docs/releases/release-notes-2026.12.34.md`。
- **发版资产**：v2026.12.34 tag CI Linux Release（Release id 491277143）`package.zip` 1748609 B / SHA-256 `04c9ea617fb1f62c4f2c384ba8db6c1ee1704dfdd0530db849897523e665ed4c`；本地 Windows 快照同字节数（SHA-256 `cad9b08cd8686fd875528d475cd18c3f322c73ae015897ef8803c4a63c745d64`），`package.zip.sha256` 已按 Release 实际资产回写。
- 不改思源原文 Markdown。

## [v2026.12.33] - 2026-12-20

### 2026.12.33 · 移动端空间与密度规范 v1 第二批（打卡）
- **移动端密度 v1 第二批**：按 doc#200 §3.2/§3.4 收紧今日页：概览/连续卡 58.1→48px、补卡/免死金牌横幅 112.3→58.1px 单行（说明2行截断、按钮视觉34/热区44显式 `::after` 44px）、分组头视觉占位28px+44px命中、条目 padding 4 8 / min-height 52（首卡 121.6→88.2、长名称卡 103.6→67.6、单行卡 63→53、数值卡 93.8→64）、搜索/筛选保持44px、操作按钮真实≥44px；390 首屏完整可见打卡项 4→5。
- **移动 token / 命中门禁**：仅 `@media (max-width:640px)` 手机根 `.lc-mobile` 作用域追加 `--lv-m-*` token 与覆盖块，不写全局根、不改共享 kit；新增 `tests/topic151-mobile-density.test.cjs` 静态 + Playwright 计算门禁并挂入 `test:mobile`；390 浅/深、320×568、字体130% 命中矩阵 9/9，1440×900 桌面截图像素一致。
- **CSS 硬预算经批准上调**：孙堃 2026-12-20 批准 CI-B-20 CSS 硬上限 820→840 KiB（860,160 B，+20 KiB）；同步 `tests/css-hygiene.test.cjs`、`tests/wo05-wave1-contract.test.cjs`、`scripts/audit-cross-surface-consistency.cjs`，实测 CSS 851,855 B（余 8,305 B），未改 JS/gzip 预算。
- **发版资产**：v2026.12.33 tag CI Linux Release（Release id 490177588）`package.zip` 1748612 B / SHA-256 `ae538b43400d5d329ea0487725e3517bc1209117cef6393fbfc9e41d5db1accf`；本地 Windows 快照同字节数（SHA-256 `839aa9c4586a1dedc777a66c9f4961e7701ed45c57c343471155700a2bf98be3`），`package.zip.sha256` 已按 Release 实际资产回写。
- 不改思源原文 Markdown 与本地存储格式。

## [v2026.12.32] - 2026-12-20

### 2026.12.32 · 共享 kit 生命周期与 CI 收口（KIT P1 + KIT-09/10/11/04/05 + CI-A-04/02/03）
- **共享 kit P1 批次**：KIT-01 顶栏收敛精确 8 插件白名单与关闭/最后 owner 恢复；KIT-13 bridge 循环/重入防护、结构化打卡 outcome 与 caller-proof 懒重试；KIT-06 AI 路由策略拒绝降级不中断与 source 感知 `isConfigured`；KIT-07/08 统一 secret-host 单写入口与 gate 默认拒绝并接入 router/notice；全仓残余小于 12px 字号对齐 12px。
- **KIT-09 流式 reader 释放**：`lv-ai-router.ts` 流式 reader `try/finally` 释放、仅 404/405 回退与移除死 User-Agent。
- **KIT-10/11 显式生命周期**：router/gate/ui-prefs 以显式 install 与首/最后 owner 启停管理并恢复旧全局；notice 监听与导入期副作用随 owner 生命周期启停、可重载，最后 owner 清理监听/hub/shell。
- **KIT-04/05 通知与弹窗**：原生 snackbar 先投递后隐藏（post receipt）并收窄升级文案；外部弹窗收拢默认关闭、压缩块只隐藏不代点且可恢复。
- **CI-A-04 内核调用收敛**：新增 `src/api/kernel.ts` 统一 endpoint、超时、只读 SQL 守卫、同步锁重试与 disposed 守卫；index 与 render 直接内核调用迁移并新增防散布回归。
- **CI-B-02 features 文案 i18n**：24 条成就、韧性 5 级、错误摘要标题/默认校验文案、渲染块缺项与阶梯徽标改为返回 i18n 键并由 render 层 `t()` 翻译，补齐 zh/en keys 与回归。
- **CI-A-03 分片增量水合**：manifest 携带 `updatedAt/seq` 修订号并严格校验；水合按清单缓存与脏检查仅回读变化月份；旧/缺失修订号强制回读、混版回写不漏读；并发 flush 保存前重读合并修订号；启动与 30s 低频孤儿分片兜底扫描；原始 getFile 区分缺失与空/空白损坏并隔离备份。
- **CI 红修复**：verify job 安装 Playwright Chromium/headless shell 以跑移动结构测试；visual-qa 空字符串 `loadData` 按缺失分片/清单处理；`lv-secret-host` 静态导入与测试 mock 收口。
- **发版资产**：v2026.12.32 tag CI Linux Release `package.zip` 1747110 B / SHA-256 `1360c046e6a7802014fa1580ecbbd09dfc923320c348231e3f8cad4028ff4e4e`；本地 Windows 快照同字节数（SHA-256 `ea2907a5dbc4d65ce073f5cc94e918a2454756fca1e5aa69b6cec5be6ff71031`），`package.zip.sha256` 已按 Release 实际资产回写。
- 不改思源原文 Markdown 与本地存储格式。

## [v2026.12.31] - 2026-12-20

### 2026.12.31 · 数据安全与 P1 快修（CI-A-01/02/08/09 + CI-B-01/03 + KIT-02）
- **CI-A-01 分片读取安全**：`readRawFile`/`readShard` 三态化（ok/missing/error），读失败保留 pending 并中止刷盘；损坏 JSON 隔离 `.corrupt.bak`；manifest 非法结构/未来版本隔离阻断，不再当空清单覆盖。
- **KIT-02 无损快照/DR**：共享快照/DR 脱敏不再误伤普通文本与字段，私有适配层保持显式边界。
- **CI-A-02 冲突副本自愈**：墓碑按 eventId 归并到对应月份，修复有事件时丢墓碑与跨副本累积；写入改用数组替换遵守事件写路径门禁。
- **CI-A-09 Tier2 收件箱**：加载时合并内存缓冲与磁盘旧快照，不再覆盖未就绪期间收到的番茄完成通知。
- **CI-A-08 锚点归属**：最多 200 个锚点改为单次 SQL 批量查询，结果按原请求顺序映射，缺失语义不变。
- **CI-B-01 样式限域**：DockTomato 呼吸/编辑器聚焦规则限定在 `.lc-checkin` 作用域。
- **CI-B-03 单位判定**：叶归适配器改用统一 `isMinuteDurationUnit`（min/minutes/分等）。
- 不改思源原文 Markdown 与本地存储格式。

## [v2026.12.30] - 2026-12-20

### 2026.12.30 · UI 走查修复（打卡-01~04 + 移动 44px 触控 + 共享 lv-kit B 方案）
- **打卡-01 今日进度口径统一**：移动顶栏、概览与卡片局部更新统一排除守住项、按同一口径计算（含返工修复）。
- **打卡-02 首屏收口**：今日首屏收敛为概览 + 重点两层，同一任务只出现一次。
- **打卡-03 字号地板**：全仓 <12px 字号清零到 12px，并扩展 Q-02 全量扫描门禁。
- **打卡-04 概览卡标签**：统一单行与短文案，覆盖 390/1440/320 回归守门。
- **移动端体验**：390 重点层重要日子条压成单行（banner 114→49px）；今日页三处折叠 summary 补齐 44px 触控热区（空态保留原生 list-item 指示器）；移除罗盘快捷浮层全局颜色覆盖并加泄漏回归守门。
- **共享 lv-kit（B 方案）**：浮层按钮与控件按 B 现代卡片重做；移动/粗指针附件与文档选择器、sheet 历史/最近 chip 补齐 44px；设置静音分类展示名。
- **测试基建**：Playwright 统一默认 headless shell，修正深色夹具并加浅深颜色断言。
- 不改思源原文 Markdown 与本地存储格式。

## [v2026.12.29] - 2026-12-19

### 2026.12.29 · Q 波体验修复（C 系列 S 级 + Q-01/Q-02 + ticker 对比度）
- **阶段 1 S 级 C-01~C-04**：日记块缓存自愈、清键 `null` 卫兵、自定义图标 fetch 超时兜底、粗指针触控目标 40→44px。
- **K-03 共享底座同步**：日记失败原因 i18n 映射与真实原因透传（Wave1 lv-kit 投影同步）。
- **Q-01 层级令牌收敛**：skip-link 层并入本地令牌梯子，移除高值硬编码 z-index。
- **Q-02 移动端可用性**：清残 12px 以下字号，44px 触控底座补齐。
- **对比度**：罗盘快捷打卡浮层 ticker 药丸/数值/未读徽标抬到 WCAG AA（浅/深双色）。
- **构建与 CI**：esbuild 最小化输出改 UTF-8 字面量（index.js gzip 回落至 657,418 B）；新增只读 Linux zip preflight 工作流。
- 不改思源原文 Markdown 与本地存储格式。

## [v2026.12.28] - 2026-12-18

### 2026.12.28 · 共享底座 K-01/K-02 分包同步（无行为变化）
- **共享底座同步（K-01/K-02）**：同步 `packages/lv-kit` 投影——`lv-notice-kit` 零行为瘦身（minified 184,122→178,050 B）；罗盘拆出 `lv-kit-capture.js` 懒分包，备份/恢复族并入 `lv-kit-vault.js`；`plugin.json publish.resources` 已登记 `lv-kit-capture.js`，K-01 类型谓词同步。
- **本版范围**：不新增功能，不改思源原文 Markdown、本地存储格式与预算基线；阶段 1 项按 cut line 顺延。
- **验证**：`pnpm check`、`pnpm test`、`pnpm build`、`pnpm run check:bundle`、`pnpm run check:release` 结果见发版记录。

---

## [v2026.12.22] - 2026-12-17

### 2026.12.22 · 今日页体验收口（A-CK-01/02/05）
- **A-CK-01 hero/首卡去重**：hero「下一步」指向首屏列表首张可见卡片（尊重分组排序与折叠状态）时，去掉重复主「打卡」CTA，改为次级「定位到任务」滚动锚点（`data-hero-scroll`）；首卡自身「打卡」保留；指向不同任务、首卡折叠或移动端仍按原路径可操作；新增双语 `today.heroLocate`。
- **A-CK-02 次级说明 ≥12px**：今日页 eyebrow、总览标签/说明/连击名、周负荷提示与表头/行、优先级提醒说明/更多/查看全部、日格星期、分组/已完成计数与箭头、最近记录、空态引导说明、移动筛选摘要/输入/过滤、LifeLog 行次级文字等由 10.5–11.5px 统一抬到 12px。
- **A-CK-05 空摘要提醒槽位**：`digest.total === 0` 时也按槽位记录当日空投递标记并落盘一次，内存态表明当日无到期未投递槽位后每分钟轮询不再进存储锁/读盘；后续槽位、有摘要投递与跨日重置语义保持不变；相应更新提醒投递单测。
- **预算置换**：清理 3 条源码/测试均未引用的历史 i18n 键（`review.energyFlowSubtitle`、`set.ecosystemStatusHint`、`set.extSourcesSetupHint` 的中英条目）抵消本次 JS 增量，未改预算基线文件。
- **验证**：`pnpm check`、定向测试、`pnpm test`、`pnpm build`、`pnpm run check:bundle`（gzip 663,308 B，较开工基线 663,421 B 净减少 113 B；棘轮 669,061 B 余 5,753 B，仍超 warn 660,000 B）。

---

## [v2026.12.21] - 2026-12-17

### 2026.12.21 · 共享底座同步：确认框键盘安全、完成全部今日待办诚实口径与治理门禁
> 承接 `v2026.12.19`。本版含共享 lv-kit 底座同步（P0 确认框键盘安全与「完成全部今日待办」诚实口径/回执；通知/搜索/速记/设置 9 分区/恢复校验与结果面板/AI 诚实文案与清除 Key；块助手多候选与冲突处理/Alt+B 改绑；治理门禁与全产物基线），同时包含打卡同步 churn 修复（checkin-store-backup 同内容跳过、10 分钟节流并只保留最近 1 份 restore point，破坏性操作强制保留；checkin-bypass-pending 空载荷不写盘）与手机首页 UI 修复（顶栏进度胶囊布局、救赎补卡卡、移动底栏 16px 安全区与 FAB 垫高）；不改思源原文 Markdown 与本地存储格式。

- **确认框键盘安全（P0）**：危险确认初始焦点落在「取消」，焦点在取消/关闭/弹窗外按 Enter 不确认，Esc 仍取消；「完成全部今日待办」「清空通知历史」「新建今日日记」等确认受此保护。
- **「完成全部今日待办」诚实口径/回执**：不再以含补卡机会的徽标数冒充将完成数，0 待办不提供继续执行；成功回执带真实「打开打卡」入口，失败给错误回执，不承诺批量撤销。
- **通知中心补齐**：动态来源筛选、清空已读（保留未读含免打扰分类）、动作按钮字号/触控面积达标、来源名纠正、报错过滤去内部占位文案。
- **搜索与速记**：搜索接力可点现「去雷切搜全库」并支持返回恢复查询词；速记四入口改名分流并保留旧名搜索别名。
- **设置与恢复**：设置中心 9 分区（新增「数据与恢复」「关于与支持」）、移动端去重入口、旧分区 id 别名兼容；恢复校验 M-23 fail-open 修复；导出失败可核清单入口；恢复结果面板。
- **AI 与隐私文案**：如实说明自配 Key 存思源密钥库/旧版可能残留 localStorage、提供「清除已存 Key」；公开池仅掩码四类 PII 不含人名；自配通道无统一脱敏；AI 关闭也能用静态表。
- **块助手与治理**：联系人互动多候选/冲突状态分派与异常不回退菜单；AI 伴读去拾遗与只读文案；Alt+B 改绑让位原生反链；release-gate 真话修复、真实 dist-chunk 冒烟、全产物基线与 artifact-meta 校验。
- **验证**：`pnpm check`、`pnpm test`、`pnpm build`、`pnpm run check:bundle`、`pnpm run check:release` 结果见 `docs/v2026.12.21-change-log.md`。

- **打卡同步 churn 修复**：`checkin-store-backup` 同内容跳过、普通变更 10 分钟节流（破坏性删除/导入/恢复强制保留回退点），历史只保留最近 1 份（旧 3 份在下次真实变更写入时收敛为约 66 KB）；`checkin-bypass-pending` 空载荷与重复载荷跳过 `saveData`，有 pending 才落盘。
- **打卡手机首页 UI 修复**：移动顶栏进度胶囊 grid 三列布局不溢出；救赎补卡卡恢复移动纵向布局与提示可见；底栏 16px 安全区下限且保留 44px 按钮，FAB 垫高至 70px 避免遮挡。

## [v2026.12.19] - 2026-12-16

### 2026.12.19 · 体验与稳定性：重要日子手机端紧凑化、锁/页签竞态、今日首屏与罗盘同步
> 承接 `v2026.12.18`。本版聚焦高频体验与稳定性：重要日子移动端紧凑卡片 2.0 与关闭态残留清理、存储锁授予后超时竞态（M-10）、异步入口页签落页（M-19）、ICS/模板/连续天数修复（CK-06/08/09）、今日首屏压缩与「已完成 / 应做」口径文案，并同步共享 lv-kit 罗盘 D4（快捷栏确认、通知条数/清空确认、搜索范围说明）；不改思源原文 Markdown 与本地存储格式。LP5（罗盘）按 ruling 记为 blocked，不在本版。

- **重要日子移动端紧凑化 2.0**：重要日子卡片高度由 266px 收紧到 164px，悬浮操作按钮不再遮挡表单；关闭重要日子后清理残留全局类，避免外溢影响其它页面。
- **存储锁超时竞态（M-10/CK-03）**：`withStorageLock` 的 4s 超时只约束等锁阶段，回调拿到锁后立即清除计时器并标记已调用，长操作超过 4s 不再被 abort 提前释锁或拒绝导致并发写；等锁超时仍抛 `AbortError`，不支持锁环境仍退化到降级队列。
- **入口异步页签（M-19/CK-01/CK-02）**：重要日子、快速记录与设置入口统一等待 `tabOpenPromise` 后再切换页签与设置页并覆盖全部 root，移除设置页 5×60ms 轮询，慢开页签时不再落错页。
- **ICS 与模板（CK-06/CK-08）**：ICS 文本按 RFC 5545 单趟反转义，修复 `\\n` 与 Windows 路径被破坏；导入去重键纳入时间/月度子类型/第几周/星期/日历/备注，不再静默丢弃同日起点不同提醒；用户模板校验补齐 schedule 白名单与长度上限，替换导入保留原 note/createdAt。
- **连续天数与统计口径（CK-09/CK-O1/CK-O2）**：`getMonthlyStreakRepairCount` 改用项目事件索引；今日首屏统计卡/补卡条/提醒区间压缩，移动端补卡条单行且按钮保持 44px 触控；统计口径统一为「已完成 X / 应做 Y」，列表头「待完成（应做中）」、守住/跳过不计入应做；移动端「应做」标签与环进度字号提升到 12px。
- **共享底座（罗盘 D4）**：同步 lv-kit 罗盘快捷栏：「快速打卡」更名「完成全部今日待办」并加二次确认（写明不提供批量撤销），「记人脉互动」走稳定 action `openQuickRecordDialog`，通知中心显示「最近 40 条 / 共 N 条」与清空确认，搜索范围/截断如实说明（思源文档与命令请用雷切）。
- **验证**：`pnpm check`、`pnpm test`、`pnpm build`、`pnpm run check:bundle`、`pnpm run check:release` 全过；主包 gzip 662,739 B（CI 实测；本地生产构建 662,752 B）/ 棘轮 669,061 B（余 6,322 B，超过 warn 660,000 B 按既有裁决接受）。

## [v2026.12.18] - 2026-12-15

### 2026.12.18 · 稳定性修复：撤销与 LifeLog 一致性、对账补记、偏好合并与 3.8 提示
> 承接 `v2026.12.17`。本版不新增功能：修复撤销保存失败与快速二次撤销的 LifeLog 一致性（DK1）、对账补记跨午夜与人脉联动幂等（DK2）、LifeLog 写入队列拆分（DK3）、偏好合并试点（GH7）、3.8 `degraded38` 提示（GH6）并同步共享 lv-kit；不改思源原文 Markdown 与本地存储格式。LP5（罗盘）按 ruling 记为 blocked，不在本版。

- **DK1 撤销与 LifeLog 一致性**：撤销保存失败时回滚记录与撤销 token，清除 undone 标记、把待写日志重新挂回 pending 并持久化，供重启 replay 补写一次；正向撤销成功保持取消语义。快速二次撤销时撤销按内存块映射兜底、写入与属性/删除串行，不再留下孤儿 LifeLog 行；队列成功写完同步清理 `checkin-bypass-pending` 磁盘残留。
- **DK2 对账补记**：`onDataChanged` 改为合并 `mergeOccasionCompletions` 与 `mergeReminderUserActions`，不再用远端旧快照覆盖本地完成/问候 skip；跨午夜补记维持正午锚点与拒绝未来日期；人脉联动写入显式 `ref: checkin-occasion:<id>:<date>`，同联系人同日多纪念日、重复触发/撤销/重启保持幂等；两端离线并集合并、重复同步幂等。
- **DK3 LifeLog 队列拆分**：将 `queuePendingLifelogWrite` 串行闸门原样提取到 `src/features/lifelog-queue.ts`，行为不变（轮到执行时判定取消/撤销/卸载，失败隔离，FIFO）；DK1 恢复与 replay 复用同一入口；新增单元与真实插件回放测试覆盖记录/统计/日记快照确定性与重载只补写一次。
- **GH7 偏好合并试点**：三路合并集合字段改为删除感知（离线删除不被另一端旧值复活，本端未改跟远端、本端改过保本端）；设备布局字段不参与跨端合并；远端 `wereadIntegration.apiKey/hasApiKey` 凭据不进入合并结果；另一版本写入的未知非敏感偏好键透传保留。
- **GH6 测试与 3.8 提示**：两条加密本回归接入默认 test 链并修复 EN-wire 依赖转译；3.8 宿主复用 `getWorkspaceWriteBanner` 的 `degraded38` 分支显示「加密本写入拦截/只读判断不可用」（3.9 不显示、行为不变），文案走 i18n（`set.degraded38Notice`）。
- **发布与门禁**：GH2 发布产物溯源校验（标签/版本/提交/构建记录/包 SHA-256）；GH4 修复 T-1650 浏览器基准夹具（分片迁移 fetch 桩/主存储键，10000 事件基准通过，不改产品代码）；GH3 雷切退役表面先协商能力避免重复注册；共享 lv-kit 同步（含 `./lv-safe-mode` 测试 stub 与 LP3 修复）。
- **验证**：`pnpm check`、`pnpm test`、`pnpm build`、`pnpm run check:bundle`、`check:release` 全过（实测数字见发版 PR）。

## [v2026.12.17] - 2026-12-14

### 生态 2026.12.17 · 稳定性与兼容收口
> 承接 `v2026.12.14`。本版不新增功能：补 EN-wire 接入、移动端/i18n 兼容与 OPT-02 数据一致性收口，并修上下文菜单 Esc 与 CI 校验口径。统一版本 `2026.12.17`。

- **EN-wire 接入**：日记写入目标加 Doctor 探针；导入前生成快照；加密本选库显示横幅；只读桥补 `getMockScores` 白名单。均为只读/探针，不新增写路径。
- **移动端（OPT-11a）**：弹层/抽屉补 `dvh` 回退与 ≥44px 主触控目标；表单 16px 字号显式作用域，移动端聚焦不再缩放。
- **i18n（OPT-11b）**：构建别名 + `plugin.json` 语言键，SiYuan locale 直接命中；中英文键位对齐。
- **数据一致性（OPT-02）**：L0 残留收口——本地 deviceId、分片月份、JSON 守卫、事项卸载清理；LifeLog 对账、holding 拆分、日记默认关闭与撤销窗口统一口径；CSS 预算基线 3,250。
- **修复**：上下文菜单登记 `lvSurfaceStack`，错误胶囊不再吞 Esc（a11y T-1606）。
- **门禁**：CI 改为进程内读取 `package.zip` 条目，测试隔离与陈旧门禁对齐；`check:bundle`、`check:release`（CI=true 口径）与发布资产测试全绿。

## [v2026.12.14] - 2026-12-11

### 生态 2026.12.14 · 连胜 holding/settled、撤销桥与加密本准入
> 承接 `v2026.12.13` 统一 CalVer 序列，全生态 8 款插件同步晋级 `2026.12.14`；本版为 Wave 1 功能版。

- **上限类习惯区分「暂时守住 / 已结算」（T-1774 ②/③）**：atMost 习惯今天未破戒时，连胜照常按当天计入（`isComplete` 语义不变）；`getStreaks` 增加 `holding`，每日投影增加 `direction` / `state`（holding / settled / breached / open），复盘日历与当日统计用「暂时守住」标记区分今日与历史已结算日。
- **v5 撤销桥**：新增 `deleteEventsByExternalRef` API 与 `events.delete.externalRef` 能力，按 `externalRef`（可附 `itemId`）撤销本插件写入的事件，复用 `removeEvents` 墓碑防复活与同一 `enqueueMutation` 队列；未就绪、非法引用或宿主未实现时返回稳定结果，不抛错。
- **3.9 加密本 fail-closed 准入**：日记、事项镜像、锚点属性、块预设与 LifeLog 回流等写入入口统一在落盘前校验目标笔记本/块；命中加密（未解锁）笔记本时给出可读中文原因并停止写入，同一原因每会话只提示一次。
- **共享加密本实现**：`src/features/encrypted-notebook.ts` 适配层绑定 WO-01 落地的 `src/libs/lv-encrypted-notebook.ts`，不再保留第二套加密本判定。
- **AI 共享路由**：AI 助手优先复用 `window.getSharedAiRouter` 的共享路由实例，未挂载时回退本地实例。
- **契约与文档**：`docs/api-v5.md`、`docs/contracts/checkin-api-v5.json` 补充撤销桥能力与结果结构；新增 `docs/v2026.12.14-change-log.md` 与 `docs/releases/release-notes-2026.12.14.md`，产物摘要以最终构建为准。
- **验证口径**：本版未做 6807 真机点击验证；发布前仍需按 `pnpm check` / `pnpm test` / `pnpm build` 与 `tests/release-assets.test.cjs` 串行复核。

## [v2026.12.13] - 2026-12-11

### 生态 2026.12.13 · 统一版本号与生态同步
> 全生态 8 款插件同步晋级 `2026.12.13`；本版仅统一版本号与版本事实源，本仓无功能改动。

- **统一版本号**：`package.json`、`plugin.json`、`src/version.ts` 与中英文 README、CHANGELOG 顶部条目统一为 `2026.12.13`。
- **功能承接**：本仓功能与 `2026.12.12` 一致，未修改业务行为、用户 Markdown 或数据结构。
- **发布材料**：新增 `docs/v2026.12.13-change-log.md` 与 `docs/releases/release-notes-2026.12.13.md`，产物摘要以最终构建为准。

## [v2026.12.12] - 2026-12-11

### 生态 2026.12.12 · 事项页工具面板、Esc 层叠与离线草稿
> 承接 `v2026.12.11` 统一日历版本序列，全生态 8 款插件同步晋级 `2026.12.12`。

- **事项页「工具」面板（T-2040）**：事项页页头新增「工具」入口，桌面为锚定浮层、≤640 宽自动变为底部抽屉（焦点陷阱 + 遮罩 + 滚动锁），面板的关闭按钮与 Esc 都能逐层退出；零散按钮说明收纳为列表底部的可折叠小节，页头不再拥挤。
- **Esc 只关一层**：全插件统一为单一 Esc 通道并按层级关闭，浮层打开时 Esc 只关浮层，弹窗里的 Esc 不再连同整个弹窗一起关掉。
- **「保存并继续」后方向复位（T-1488）**：续建下一条时方向恢复默认，不再继承上一条的方向限制。
- **AI 去向如实**：AI 结果按真实首个通道标注「本机 / 局域网 / 第三方 + 是否离开本机」，不再由界面自行猜测。
- **离线草稿不冒充 AI**：没有可用 AI 时给本地规则草稿，并标注「离线草稿·非 AI 生成」；草稿只留在界面上，不写入笔记与打卡记录。
- **AI 配置即时生效**：修改 AI 通道或密钥后无需重启思源，下一次调用即使用新配置。
- **生态底座（lv-kit）**：AI 路由升级为协议 v2，同页多个插件复用同一路由实例；等待总时长改为真正的硬中断，不再出现远超预期的空白等待；新增只读去向预检，各插件统一显示真实首个通道与是否离开本机；第 5 级固定为「离线规则草稿」并如实标注；五级通道文案去掉过度承诺（T4 标注约 45 秒/次与每日 100 次上限）。

## [v2026.12.11] - 2026-12-10

### 生态 2026.12.11 · 数据安全与底座修复
> 承接 `v2026.12.10` 统一日历版本序列，全生态 8 款插件同步晋级 `2026.12.11`。

- **日记块引用修复**：今日活动汇编与睡前回顾写入日记改用思源原生 `((blockId "锚文本"))`，日记里不再出现 `(([链接](siyuan://blocks/…)))` 乱码原文。
- **活动流按日持久化**：今日活动落盘（只保留当天），重启后不再活动清零，22:30 睡前回顾可以正常汇编。
- **备份空库不再误覆盖**：本机无数据或空库护栏拦截时不再 force 覆盖容灾中心快照，提示改为「已跳过备份」而不是「备份失败」。
- **恢复向导文案如实**：明确按所选快照整份覆盖、恢复前自动备份本机，可从「上一版」回退，快照不含密钥。
- **全库搜索冷启动**：provider 超时由 1s 放宽到 2.5s 并单独计数，冷启动时不再静默丢掉结果。
- **生态底座（lv-kit）**：今日活动汇编写入日记改用思源原生块引用 `((blockId "锚文本"))`，不再显示 Markdown 链接原文；活动流按日持久化，重启后今日活动不清零；全库搜索 provider 超时放宽到 2.5s 并把超时单独计数；恢复向导如实说明「按所选快照整份覆盖、恢复前自动备份本机」。

## [v2026.12.10] - 2026-12-09

### 生态 2026.12.10 · 罗盘附件失败保留、已读跨日合并与移动备份
> 承接 `v2026.12.9` 统一日历版本序列，全生态 8 款插件同步晋级 `2026.12.10`。

- **附件上传失败保留（罗盘 P1-20）**：失败的附件保留在待传队列并记录失败数，回执按成功数显示并提示可重试，只有全部成功才清空。
- **全部已读跨日不回弹（罗盘 P1-21）**：历史装载按 id 去重并合并 `read` 状态，重启后不再把已读通知恢复成未读。
- **移动端备份可取回（罗盘 P1-22）**：移动端联合备份改写资源库 `/data/assets`，并提供复制备份 JSON 的出口，不再只落在 `/temp`。

## [v2026.12.9] - 2026-12-08

### 生态 2026.12.9 · 390 卡片密度与手机端操作区回归
> 承接 `v2026.12.8` 统一日历版本序列，全生态 8 款插件同步晋级 `2026.12.9`。

- **390 窄屏卡片密度收口（topic#90）**：390×844 下卡片高度收敛至 70–81px，列表信息密度、操作区与触控热区同步回归，桌面布局不受影响。

## [v2026.12.8] - 2026-12-07

### 生态 2026.12.8 · 手机端尺度统一、启动落盘加固与卡片操作修复
> 承接 `v2026.12.7` 统一日历版本序列，全生态 8 款插件同步晋级 `2026.12.8`。

- **启动迁移落盘加固（topic#67）**：初始化迁移的存储锁超时由 4s 提升到 20s（尝试上限 21s），遇到 `AbortError` 自动重试一次，移除过早看门狗中止；保存慢/挂起时优先给出可重试错误页，**不再空写**；
- **卡片「更多」菜单左键失效修复（topic#67）**：修正菜单触发与事件绑定，桌面左键与移动端点按均可正常展开；
- **顶栏信息露出优化（topic#67）**：窄屏下顶栏关键信息不再被压缩截断；
- **全生态手机端字号与控件尺寸统一（topic#75）**：390×844 下正文/按钮/触控热区按统一尺度收敛，触控目标 ≥44px，桌面布局不受影响。

## [v2026.12.7] - 2026-12-05

### 生态 2026.12.7 · 移动端卡片操作区与 lv-kit 通知避让
> 承接 `v2026.12.6` 统一日历版本序列，全生态 8 款插件同步晋级 `2026.12.7`。

- **移动端卡片操作区布局修复（topic#51）**：卡片操作区改为两列整行布局，修复移动端底部溢出、dock 遮挡与旧三列对话框冲突，390/320 宽度与深浅主题下保持稳定；
- **全生态 `lv-kit` 通知卡片移动端避让同步（topic#50）**：窄屏下清理桌面端 inline right/bottom 偏移与避让标记，桌面分支仍保留避让。

## [v2026.12.6] - 2026-12-03

### 生态 2026.12.6 里程碑 · 罗盘 Phase 3 组合宏/精选预设包、`doc#68` 缺陷清零与全列表竖排防挤压
> 承接 `v2026.12.5` 统一日历版本序列，全生态 8 款插件同步晋级 `2026.12.6`。

- **全生态 `doc#68` 缺陷清零与底座罗盘 Phase 3**：修复热力图/周期统计与交互细节，同步共享底座罗盘 Phase 3 轻量组合宏、精选预设包及 `doc#68` 底座 7 项清零（保持 `disabledInPublish: false` 与 0 `:has(`）。

---

## [v2026.12.5] - 2026-12-03

### 生态 2026.12.5 里程碑 · 罗盘快捷动作坞 Phase 1/2、实机宣传焕新与全生态集成加固
> 承接 `v2026.12.4` 统一日历版本序列，全生态 8 款插件同步晋级 `2026.12.5`（全生态 `lv-kit-compass-dock` 20 动作/3 场景/无代码工坊、人脉排序记忆与直达档案、闪卡 SiYuan 3.9.0-beta.2 V2 映射修复、8 仓纯浅色实机封面/轻动图与中英文 README 全面焕新）。

- **全生态小驴罗盘快捷动作坞（Phase 1 & Phase 2）**：同步 `lv-kit-compass-dock.js`（20 项内置动作 / 日常·写作·复盘 3 套场景 / 短别名直触发 / 无代码自定义动作工坊 / 跨端配置持久化与安全导入净化）；
- **实机视觉与文档闭环**：替换纯浅色多核心子页 `preview.png`，新增轻量 `assets/demo-siyuan-checkin.webp` 实机操作动图，中英文 README 全面焕新并直达 `https://docs.68298100.xyz/20-打卡/20.1-打卡-介绍篇`。

---

## [v2026.12.4] - 2026-12-02

### 生态 Wave 2（2026.12.4）数据全落文档、UI 专项 P0 修复与 `lv-kit` 底座升级
> 承接 `v2026.12.3` 统一日历版本序列，全生态 8 款插件同步晋级 `2026.12.4`（AV 主键分流/同加密边界/孤儿清理、诊断分离、3.9 原生闪卡图标避让与 `ui-checker` 全生态 30 项 P0 UI 修复）。

- **UI 专项 P0 修复**：修复窄屏下隐私提示竖排挤压、3 按钮下沉错位与微反思弹窗适配，保持 `disabledInPublish: false` 与 0 `:has(`；
- **全生态 `lv-kit` Wave 2 底座升级**：同步 `lv-notice-kit.ts` 与 `lv-kit-*` 底座升级（AV `isDetached` 主键分流与 `batchReplaceAttributeViewBlocks`、诊断报告分离业务提醒与程序报错、3.9 原生闪卡图标避让、桌面块助手 60-110ms 去延迟、思源升级换端口开关防复位及 390px 对账卡片防溢出）。

---

## [v2026.12.3] - 2026-12-02

### 生态 2026.12.3 紧急热修 · 跨版本混载 `lv-kit` 样式隔离与罗盘自愈
> 承接 `v2026.12.2` 统一日历版本序列，全生态 8 款插件同步晋级 `2026.12.3`（根治跨版本 `4.1`/`4.2` 混载覆写 `#lv-notice-styles` 抹除罗盘 CSS 故障、集市 `publish.resources` 合规与管家空台账闪烁根治）。

- **全生态 `lv-kit` 样式隔离与单调版本自愈**：同步 `lv-notice-kit.ts` 与 `lv-kit-compass.js` 热修——引入独立 `<style id="lv-chunk-style-...">` 标签、严格 SemVer 单调版本比较防降级、`data-lv-chunks` 升级迁移与桌面/移动打开入口自愈重注，保持 `disabledInPublish: false` 与 0 `:has(`。

---

## [v2026.12.2] - 2026-12-02

### 生态 Wave 1B（2026.12.2）写月分片、occasions 单通道、lifelogJournal 治理与 `doc#59` 通知收口
> 承接 `v2026.12.1` 统一日历版本序列，全生态 8 款插件同步晋级 `2026.12.2`（通用写月分片账本、对账卡片、`doc#59` 通知极简改造、7 项罗盘失效修复与日记「🐴 小驴记录」默认展开开关）。

- **写月分片、单通道同步与体验打磨**：落地 `events[]` 写月分片（`src/storage/event-shards.ts`）、`occasions` 单通道与 ICS 导出修正、`lifelogJournal` 治理与 3 项高 ROI 修补；
- **全生态 `lv-kit` Wave 1B 底座同步**：同步 `doc#59` 通知极简改造（单卡 1 行、禁用默认 `autoSnooze`）、7 项手机/桌面罗盘失效修复与日记「🐴 小驴记录」默认展开开关（保持 `disabledInPublish: false` 与 0 `:has(`）。

---

## [v2026.12.1] - 2026-12-02

### 生态 Wave 1A（2026.12.1）安全加固与底座全链路收口 · 不可伪造生态桥、可重入锁与目录唯一源
> 承接 `v2026.12.0` 统一日历版本序列，全生态 8 款插件同步晋级 `2026.12.1`（覆盖 8 P0 + 75 P1 修复、闪卡 v3.8.12 对齐、可重入跨窗锁与局域网 HTTP 降级、不可伪造生态桥凭据、目录唯一源与 12-01 空日记安全清理向导）。

- **不可伪造生态桥凭据与生命周期接线**：接入 `packages/lv-kit` 私有 `WeakMap` `callerProof` 与宿主注册表双重核验（`bindTrustedBridgeCaller` / `unbindTrustedBridgeCaller`），全写入调用显式传参、卸载自动解绑；
- **全生态 `lv-kit` Wave 1A 底座同步**：同步可重入跨窗互斥锁与局域网 HTTP 降级策略、目录唯一源与 `12-01` 空日记安全清理向导入口、以及 `lv-kit-compass.js` / `lv-kit-reconcile.js` / `lv-notice-kit.ts` / `lv-ai-router.ts`（保持 `disabledInPublish: false` 与 0 `:has(`）。

---

## [v2026.12.0] - 2026-12-01

### 生态 2026.12.0 安全止血与底座一致性升级 · `lv-kit` 严格闭库拦截与对账同步加固
> 承接 `v2026.11.1` 统一日历版本序列，全生态 8 款插件同步晋级 `2026.12.0`。

- **同步边界与安全止血回归固化**：巩固 `occasion-siyuan-sync.ts`、`index.ts` 与 `bind-editor.ts` 的 P0/P1 安全止血守卫，补齐 `p0-p1-hemostasis-regressions.test.cjs` 与 `/api/notebook/lsNotebooks` 严密测试桩；
- **全生态 `lv-kit` 底座同步**：同步 `lv-kit-compass.js`（`listOpenNotebooksStrict` 严格 Fail-Closed 闭库拦截）、`lv-kit-reconcile.js`、`lv-notice-kit.ts` 与 `lv-ai-router.ts`，保持 `disabledInPublish: false` 与 0 `:has(`。

---

## [v2026.11.1] - 2026-11-30

### 生态 v4.1 统一日历版本里程碑 · 打卡存储锁、跳过标签国际化、冷冻上限封顶、单位换算与外链安全加固
> 全生态 8 款插件自本版起统一启用 `YYYY.M.N` 日历版本号（如 `2026.11.1`），严格单调递增兼容思源集市。

- **并发锁与习惯规则严谨性加固**：`handleProtyleTaskCheckboxClick` 勾选任务块接入 `enqueueMutation` 互斥写锁，防止并发覆盖打卡存储；冷冻上限口径统一与封顶生效，番茄专注时长换算兼容中英文与枚举 `unit`；
- **快捷跳过标签语义化键与国际化展示**：跳过快捷标签统一写入 `#skip/time` / `#skip/health` / `#skip/rest` 语义键，统计摩擦归类与展示函数双向兼容中文历史标签与中英双语显示；
- **全生态 `lv-kit` v4.1 底座与外链安全白名单**：同步最新 `lv-kit`（`openExternalUrl` 严格限制 `http/https` 协议并移除 `window.openExternalUrl` 全局挂载、AI 路由 `/api/ai/` 相对路径校验、块助手/罗盘/迁移闸门防重入加固），保持 `disabledInPublish: false` 与 0 `:has(`。

---

## [v18.46.12] - 2026-11-30

### v4.0.1 底座开关思源磁盘持久化与块助手资产库「超级块制卡」上架
- **底座开关思源磁盘持久化（防动态端口重启复位）**：同步最新 `lv-kit`，块助手与生态开关持久化落盘至 `/data/storage/petal/lv-kit-prefs.json`（配 `explicitWriteEpoch` 竞态防线与离线静默降级），彻底防止动态端口重启清空 `localStorage` 后开关复位；
- **块助手资产库上架「超级块制卡」**：同步 `make-superblock-card` 动作目录（含默认启用与 `exam` 预设、只读拦截与批量支持），保持 `disabledInPublish: false` 与 0 `:has(`；
- **今日视图「跳过 / 恢复」按钮单行自适应修复**：放开 `.lc-checkin__skip-action` 宽度限制（`width: auto; min-width: 44px; padding: 0 10px; white-space: nowrap; flex-shrink: 0; font-size: 12px`），修复被 `.lc-checkin__small-button` 28px 挤压导致的“跳/过”竖排折行，桌面宽/窄容器、390×844 移动端及深浅双色主题均单行居中对齐且保持 0 `:has(`。

---

## [v18.46.11] - 2026-11-30

### 第四版（v4.0）主包大瘦身 -1.04 MB、清零同步 confirm、Task Horizon 兼容与底座安全升级
- **主包净瘦身 > 1.0 MB 与全确定性分包**：引入 `lv-ui-lite`（移至 `src/render/lv-ui-lite.ts` 与 `sync-kit` 隔离）并拆出 `editor-view`/`occasions-view`/`settings-view` 等 8 个 `0 require` 确定性动态 chunk，主包 `dist/index.js` 净减 **1.04 MB**（`3.15 MiB -> 2.14 MiB`），缺失 chunk 显式展示错误与一键重试；
- **体验与写入安全升级**：彻底清零全仓 17 处同步 `window.confirm`（统一迁入异步非阻塞 `openConfirmDialog`）；`occasion-siyuan-sync.ts` 已有任务块增量同步强制 Fail-Closed，严防覆写 Task Horizon 优先级/备注/子块；
- **v4.0 全生态底座同步**：同步最新 `lv-kit`（`lv-notice-kit` 压缩至 `172.73 KiB`、`ui/lv-ui.ts` 瘦身至 `14.65 KB`、Task Horizon 3 项兼容修复、块助手右槽 `8px` 悬停安全走廊与 BA 延迟卸载竞态防护）；保持 `disabledInPublish: false` 与 0 `:has(`。

---

## [v18.46.10] - 2026-11-30

### v3.1 止血与体验闭环：跨插件生日/连击校验、底座块助手方案 B 与真机/桌面窄屏全量清零
- **跨插件桥接闭环与合规升级**：严格验证 `CheckinBridgeApi.getStreaks` 数组与遗留格式双轨协议，加固人脉生日/纪念日推送幂等接收器（防重复建档）；完成集市图标压缩（`icon.png <= 20KB`）并修正 README 生态矩阵；
- **全生态 `lv-kit` 块助手方案 B 与底座安全升级**：同步最新 `lv-kit` v210（桌面端仅 `pointermove` 悬停触发 `26×26px` 弱化单标与净空退隐、移动端全面取消块级悬浮胶囊并融回原生 `#keyboardToolbar`/面包屑/块标菜单、根治安卓只读误判、`lvKernelPost` 同步锁退避重试与 `sanitizeLvUserError` 报错脱敏）；
- **安卓真机与桌面窄分栏同类 Bug 全量清零**：将底栏/吸顶顶栏/`.lc-checkin__topnav` 升级为 100% 不透明实体背景彻底消除透字，全表面绑定 `visualViewport`/高度基线监听（`INPUT`/`TEXTAREA`/`SELECT`/`[contenteditable]` 聚焦或键盘弹起即隐底栏），修复事项页单主 CTA 去重、`@container lc5 (max-width: 719px)` 与 `.lc-checkin-dock-host` 同步隐藏今日页头重复 `+` 按钮，补齐 `kernelPost` 同步锁指数退避重试；保持 `disabledInPublish: false` 与 0 `:has(`。

---

## [v18.46.9] - 2026-11-29

### 第三版核心升级：事项提纯、习惯规则/免死金牌/跨日日记闭环与全生态三轮 UI/块助手深度清零
- **第三版核心功能升级**：提纯「事项」定位与 4-tab 统一导航，修复间隔/非计划日连击、配额跳过口径与饱和度计算；实现免死金牌单习惯隔离、`atMost` 乐观 UI 修正、跨日 `localDate` LifeLog 幂等写入、全量 12 桶备份及 ICS 导入导出；
- **全生态 `lv-kit` v210 与三轮 UI/块助手深扫清零**：同步最新 `lv-kit`（主入口瘦身至 203.45 KiB、三层 Esc 焦栈仲裁、完整原生 `block_skill` 语义与块助手 3 项 P0 根治——外部留白槽零遮挡与 `¶` 同款静息弱化、锚定触发按钮、仅认 `.protyle-wysiwyg` 彻底排除侧栏/文件树/大纲/预览）；修复全弹窗遮罩 `pointerdown` 起落点防拖选误关、renderblock 作用域与 `WeakMap` 隔离、3 处 Esc IME 守卫、移动端 `>=36px` 热区、原生 `confirm` 迁移与显式错误提示；
- **生态联动与发布校验**：兼容人脉全要素多维检索及全国 3237 区县联邦生日联动；升级版本号至 `18.46.9`，同步中英文 README、变更日志与 `package.zip.sha256` 校验锁。

---

## [v18.46.8] - 2026-11-28

### 第二版统一底座瘦身、跨机容灾与 AI 隐私闸门、恢复原版思源线性罗盘图标
- **全生态统一底座 v200 瘦身与罗盘图标修复**：同步 5 件根平铺确定性分包按需加载、唯一块助手收编（默认关闭与原生菜单融合）与 6 大生态总开关；恢复小驴罗盘原版思源 3.8+ `litheness` 24×24 线性四宫格+菱形图标并全量加固 `lv-kit` 内联线性 SVG 防染黑；
- **跨机容灾与 AI 隐私闸门**：接入 `lvSnapshotVault` 联合快照备份与微信读书凭据脱敏保护（Fail-Closed 指针校验 + 可取消空闲预热），强制经由 `lvAiGate` 隐私闸门放行并完成 Wave 2 UI/交互打磨；
- **发布门禁与校验同步**：升级版本号至 `18.46.8`，同步中英文 README、变更日志与 `package.zip.sha256` 校验锁。

---

## [v18.46.7] - 2026-11-27

### 人生热力图扁平化重塑、多轮走查与 UI 专项清零、公共底座零 Protyle 残留合龙
- **人生热力图与 WCAG AA 对比度重塑**：升级轻盈扁平单色板人生热力图，移除失效主题切换器，强制 L4 强完成格深墨文字 `>=5:1` 对比度；
- **全场景走查盲区与 UI 专项清零**：修复弹窗焦点陷阱、异步确认防重连击、Esc 关闭守卫、`editor-columns` 纵向 flexStretch 防预览重叠及 `390×844` 移动端手势/深色微反思与数值卡体验；
- **全生态 `lv-kit` 底座合龙**：同步最新 `lv-notice-kit` 零 Protyle DOM 残留治理、Batch 1 A1–A4 与跨仓桥接清理，并完成 8 仓一致性预检。

---

## [v18.46.6] - 2026-11-26

### 全生态大重构正式里程碑发布 (Milestone Release)
- **正式版本号晋级与集市升级对齐**：版本号晋级至 `v18.46.6`，同步更新中英文 `README`、`docs/v18.46.6-change-log.md` 与 `docs/releases/release-notes-18.46.6.md`（SHA-256 锁定），确保思源官方集市全网用户平稳收到更新推送；
- **三大共享中枢与全生态联动**：接入小驴罗盘统一导航、全生态 AI 路由、块助手 1–8 原生底座与自定义双击、`#### 🐴 小驴记录` 四级折叠日记区（严禁根文档回退）、联合灾备恢复及统一通知中枢；
- **块助手零 DOM 侵入与删块瞬时隐身**：同步最新公共底座，块助手胶囊与菜单严格挂载于编辑器外部独立悬浮层（Zero-Touch 零篡改编辑器 DOM），删块、退格与合并瞬间立即隐身并防正文 HTML 污染；
- **统一 AI 等待与取消体验 (`.lv-ai-thinking`)**：今日日记 AI 润色、AI 习惯韧性教练与回顾扩展总结统一支持阶段提示、实时计时与 `AbortSignal` 随时取消，Dock/Tab 销毁自动中止清理；
- **双端重复日记 P0 根治**：`ingestHealthInbox` 严守开启开关与 `create=false` 只读探查，`resolveJournalTarget` 对齐 `local-dailynoteid` + 三态 fail-closed 复核 + 单飞互斥锁；
- **极速渲染性能**：全面清零 `:has(` 选择器与高模糊（`>=15px`）开销，实现桌面端浅/深主题与 `390×844` 移动端 60fps 流畅打字与滚动。

---

## [v18.46.5] - 2026-11-26

### 微反思与复盘矩阵、统一 AI 等待体验、双端防重复日记根治与发版前全面体检
- **双端防重复日记 P0 根治（`ingestHealthInbox` + `resolveJournalTarget`）**：
  - 将 `healthInbox.enabled` 与前置状态守卫提至 `ingestHealthInbox` 最顶部，彻底消除未开启健康收件箱时后台定时器/启动 60s/窗口回焦静默新建空日记的根因；后台扫描与预览强制传 `create=false`；
  - `resolveJournalTarget` 优先读取 `window.siyuan.storage['local-dailynoteid']` 对齐思源主日记本，增加跨调用单飞互斥锁，删除危险的无参 `createDailyNote({})` 回退，并建立 SQL + `getNotebookConf` + `renderSprig` + `/api/filetree/getIDsByHPath` **三态（found / confirmed-missing / unknown）fail-closed** 复核防线（`unknown` 状态坚决拒绝盲建）；
- **微反思与复盘矩阵闭环**：回执条「💭 记微反思」一键弹窗写入感受与精力值并同步日记；回顾页支持复盘矩阵点选补卡与一键清空草稿；
- **全场景统一 AI 等待体验与生命周期治理**：今日日记 AI 润色、AI 习惯韧性教练与回顾扩展总结全面接入 `.lv-ai-thinking` + `AbortSignal` 取消；同宿主同请求复用等待卡不重置计时器，Dock/Tab 销毁及 `releaseRootContext` 前严格中止请求并清理卡片与映射；
- **四级折叠日记区与三大中枢融合**：统一安全写入 `#### 🐴 小驴记录` 折叠区（严禁根文档回退、含提示块包裹与 LifeLog 原子属性门禁），接入全生态活动流、联合灾备与统一通知中枢；
- **零 `:has()` 极速性能与发版体检**：彻底清除 CSS `:has()` 样式风暴与重复监听，修复设置页用户提示术语，启动存储槽位分级减负（15 项收敛至 2 项核心槽位）。

---

## [v18.46.4] - 2026-11-17

### 性能调优、日记防冲突硬化与设置页体验 (Performance, Sync Hardening & Settings UX)
- **设置页直达与入口修复**：覆盖思源官方设置面板插件齿轮按钮（`openSetting`），点击齿轮图标 100% 稳定直达小驴打卡设置子页，杜绝加载延迟导致停留在首页的问题；
- **日记防冲突与多级探测加固**：日记探针全面兼容思源自定义日记路径（含中文年月日），并与 `content` 及 `hpath` 冲突副本双重过滤联动，彻底杜绝多设备同步产生冲突日记副本；
- **设置页表单规范化升级**：对齐 `$ui-checker` 47 项规范，表单控件高度统一为 38px/42px，强化 focus-visible 焦点环与触控热区；
- **基础设施定时器与待机能耗优化**：全生态公共保活定时器轻量化，大幅降低打字与后台运行时的无谓唤醒。

---

## [v18.46.3] - 2026-11-15

### 人生热力图与生态罗盘中枢升级 (Heatmap & Launchpad Convergence)
- **人生热力图工作区多维时间粒度**：支持按年、按月、按周维度展示与交互，自适应页面尺寸缩放，充分利用屏幕空间且保证日历完整性；
- **热力图多级强度筛选与主题色板**：支持「全部/活跃/高强度/跳过」四级强度动态过滤，内置经典绿、极光紫、秋日暖阳与极简水墨 4 套主题色板并实时持久化；
- **日格无障碍与当日事实下钻**：每个日格支持键盘无障碍聚焦（Enter/空格键快速透视），点击呼出当日打卡事实卡片并支持一键穿透至流水记录；
- **全生态罗盘顶栏防横跳与单插件直达**：彻底根治小驴罗盘在顶栏反复横跳拉锯问题；单插件环境下依然稳定常驻罗盘中枢，直接进入全功能弹射坞（含 LifeLog 随手记等）；
- **通知去重与长效免打扰固化**：修复重启思源后免打扰失效问题，「未来3天/未来一周不提醒」与首启卡片「我知道了」跨会话跨重启 100% 严格静默。

---

## [v18.46.2] - 2026-11-13

### 全生态基础设施与交互打磨 (Ecosystem & Quality)
- **罗盘启动防抖与顶栏对齐**：桌面罗盘与思源 3.8.x 顶栏 #barMore 严格对齐，重定位添加 600ms 速率保护与 250ms 被动重构节流，根除宿主与插件顶栏回流拉锯闪烁；
- **LifeLog 照片流与原子多块撤销**：LifeLog 记事支持粘贴或上传图片，Canvas 自动压缩（最长边 1600px，JPEG 0.85）并安全存入 /assets/ 目录；支持文本行与图片块一键原子回滚；
- **全生态双向灾备闭环**：新增全生态联合恢复弹窗（openEcosystemRestoreDialog），支持导入历史备份 JSON 预览多插件数据项并安全覆盖恢复；
- **单例全局通知总线**：8 仓 MutationObserver 汇聚为全局单例总线，DOM 监听开销降低 8 倍；
- **移动端全面去电脑化**：剔除桌面端快捷键指示，换用触控手势语义（点按、长按屏幕粘贴、点「保存」入库）。

---

## [v18.46.1] - 2026-11-12

### 新增与优化 (Added & Enhanced)
- **思源 3.8.10+ 原生特性适配**：
  - **文档渲染块原生文档树菜单（Issue #21219）**：打卡文档内嵌渲染块中的锚点行与习惯行支持右键唤出思源原生文档树上下文菜单，自动缓存并按需解析笔记本归属（`showDocTreeNativeMenu`）。

### 修复 (Fixed)
- **渲染块锚点重试按钮键盘可达**：解析超时/失败后的「点击重试」按钮补齐 Enter/Space 键盘激活，与点击路径对等（键盘用户不再卡死）。

### 无障碍与输入体验 (A11y & Input)
- **罗盘键盘导航输入法守卫**：罗盘弹窗键盘导航在拼音/五笔等输入法合成期整体让路，ArrowUp/Down 候选导航与 Enter 确认选字不再被劫持（全生态罗盘统一，ECO-015 契约固化）；
- **桌面端悬停反馈**：回顾页折叠行、能量选项等增加 hover 高亮（包于 `@media (hover: hover)`，触屏不残留悬停态）；
- **滚动监听降负**：视口同步与触摸坐标监听全面改用 passive 监听，长页面滚动更顺滑；
- **移动端导航标签截断**：底部五格导航的小字标签三件套截断（block+overflow+max-width），不再溢出挤压；
- **全生态回归契约加固**：固化 `zhCN/enUS` i18n 双字典 parity、平滑滚动 `reduced-motion` 降级与剪贴板写入失败防御覆盖契约测试。

---

## [v18.46.0] - 2026-11-01

### 新增 (Added)
- **【事项 2.0 / 2.1】生态重塑与打卡化紧凑设计**：
  - 单卡高度压缩 60% 至 126px，正面呈现可点击标题 + 醒目倒数胶囊 + 一行核心日期周期元数据，次要详情按需折叠；
  - 建立 7 大语义分类体系（🎂 生日、💍 纪念日、💳 定期支出、🔄 会员续费、🏥 健康与车辆、🏮 节日、📌 计划事项），顶栏提供一键分类芯片筛选；
  - 自动维护思源文档《📅 小驴事项簿》，向下穿透维护真实原生复选框块（`- [ ]`，`type='i', subtype='t'`）并原子写入 Task Horizon v3.3.6 标准块属性；
  - 事项页顶栏直通 Task Horizon 日历排程与看板视图，双向勾销对账回流；
- **小驴生态（人脉/管家/雷切/快门）深度联动**：
  - **小驴人脉（siyuan-contacts）**：一键从人脉通讯录同步带生日的联系人至事项簿，卡片直通人脉档案，生日勾销自动回流交往互动足迹；
  - **小驴管家（siyuan-home）**：支出/续费/健康事项直达管家到期提醒，勾销广播标准生态信封；
  - **小驴雷切（siyuan-speed-switch）**：扩充富语义分类与倒数，全面适配雷切全新 Bento 3.0 近期事项便当盒卡片；
  - **小驴快门（siyuan-quickgate）**：暴露 `parseQuickOccasion` 与 `addOccasionQuick` 接口支持全局一句话秒级创建事项。

### 修复 (Fixed)
- **彻底根治事项列表无法继续下滑的滚动阻断**：移除 `occasion-list-panel` 历史残留的固定高度与 `overflow: hidden; contain: layout paint`，事项页由最外层 `.lc-checkin` 承载顺滑原生滚动；
- **彻底修复编辑事项时右侧表单未回填的根因**：消除表单草稿与正在编辑事项 ID 之间的串台竞争，点击标题或编辑按钮 100% 完整回填表单全部字段；
- **优化顶部定位文案样式**：定位说明精简为 17px 弱对比单行副标，桌面端闭合状态抽屉横条静默隐藏。

---

## [v18.45.1] - 2026-11-01

### 新增 (Added)
- **智能生态联动 Hub 与一键全开启**：设置页新增生态速览 Hub 卡片，动态感知思阅、思播、底栏番茄钟、今日日记 LifeLog、微信读书 5 颗插件状态胶囊，提供「✨ 一键开启全部可用联动」按钮，自动完成打卡项创建与双向绑定；
- **零配置日记输出与自动回退**：日记报告、常驻摘要、健康指标收件箱及叶归 LifeLog 留空时自动回退写入今日日记，思阅/思播首次事件到达自动创建同名打卡项；
- **LifeLog 时间轴提升为回顾页第 4 个一级页签**：独立平铺呈现全天事件流，支持按项目与分组多维筛选下钻；打卡/跳过默认自动以 LifeLog 格式追加至今日日记并支持撤销清理。

### 变更 (Changed)
- **宽屏与单独弹窗全面流体自适应**：根除主标签页与单独弹出窗口锁死 960px / 700px 的历史硬限制，引入流体响应式容器阶梯（今日页平滑扩展至 1800px，弹窗扩展至 1780px），卡片自动多列排布，消除两侧死白空白；
- **高密度单卡独立分散化**：拆除连续单板包裹，恢复 `gap: 12px` 与独立边框圆角，操作行下沉独占单行，彻底消除卡片拥挤与多档打卡芯片挤压正文竖排；
- **事项页三板块重组与心智收敛**：事项页重构为「新建」「已有事项（常驻搜索、分类与排序）」「其他（ICS导出与指引）」三板块，「转打卡」移入编辑表单高级区；
- **导航与信息架构梳理**：顶部导航更名为更准确的「新建打卡」，「更多」页重组为快捷操作、项目与数据、偏好与帮助三大功能分组；
- **设置页字体层级规整**：规整分类标题为 14px、行标签为 13px、提示文字为 11.5px，消除字体过大突兀感。

### 修复 (Fixed)
- **修复完成打卡弹出回执小窗时的整页闪烁**：移除 `.lc-checkin` 的全局平滑滚动，全量重绘时即时锁定与恢复滚动位置；
- **修复浅色模式下专注番茄钟白底白字**：专注计时器与预设时长卡片全面迁移至现代化主题感知变量，实测对比度提升至 16.33:1；
- **修复智能体建议工作流语义比较冲突与 Flaky**：在 `suggestionValuesEqual` 中对 `priority`、`tomatoMode`、`timeSlot`、`group` 等可缺省字段与默认值进行语义归一化，彻底消除工作流采纳冲突；
- **修复微信读书分步配置渲染顺序**：将必需的时长项目移至折叠面板首行，可选完读与笔记指标收进高级折叠区，符合严格契约分步指引；
- **修复真实 E2E 走查中的 Toast 悬浮遮挡**：在自动化交互走查中增强思源内核全局 Snackbar 提示条遮挡点击的容错处理。

---

## [v18.45.0] - 2026-10-31

### 新增 (Added)
- **洞察页记录 CSV 导出与事项页 ICS 日历导出（BP-005）**：洞察页支持按所选时间范围导出当前项目记录 CSV，事项页支持一键导出标准 `.ics` 日历文件；
- **习惯韧性指数条与薄弱星期观察上屏（BP-003）**：在单项目洞察页与回顾「习惯强度」面板接通 EMA 习惯韧性进度条与薄弱星期节奏观察；
- **自然语言草案历史持久化与事项消歧（BP-004）**：落盘 `ai-draft-history.json`（20 条上限、7 天 TTL、跨窗口墓碑防复活），支持最近草案复用/删除与一键转为日期事项新建。

### 变更 (Changed)
- **控件统一令牌化、首屏紧凑度与 CSS 瘦身（BP-001 / BP-005）**：消除新建起草区 17 处内联 `style` 硬编码，对齐跨面板下拉框与输入框高度，优化今日页首屏纵向间距，合并冗余容器查询并保持 0 死类；
- **README 优化与截图重拍**：首屏直讲核心痛点与解决方案，更新日志仅展开最新版并折叠全部历史版本，刷新当前版本界面截图。

### 修复 (Fixed)
- **修复定量热力图空数据崩溃与戒除口径（BP-002）**：消除空 `days` 数组下标越界异常，修正 `atMost` 项目超标日不计入达标天数；
- **修复回顾分析多维聚焦筛选联动（BP-002）**：按项目聚焦切换 4 阶定量热力图，按分组聚焦同步过滤热力图、分组均衡与 LifeLog 时间轴。

---

## [v18.44.0] - 2026-10-30

### 新增 (Added)
- **AI 自然语言智能建项全闭环（T-1685 ~ T-1694）**：在新建项目页支持输入一句话描述，纯本地确定性规则提取项目名称、类型、目标数值、单位、排期与建议时段；无模型或离线时支持一键复制包含完整 Schema 样例的自足提示词；
- **6 态状态机与防抖防护（T-1692 / T-1693）**：落地 `idle` → `inferring` → `needs-review` / `failed` 状态机，推断中挂载 `aria-busy` 与 `data-action-busy`；
- **中文 IME 拼写防误触（T-1693）**：中文打字选词期间（`isComposing || keyCode === 229`）按下回车键严格拦截，绝不提前发起推断；
- **预置 4 个经典习惯快捷 Chips 与动态一键清空（T-1693）**：晨跑、阅读、喝水、冥想一键填入并即刻推断，配备动态一键清空按钮；
- **已有项目自然语言微调与历史事实不可变（T-1696）**：在 `evaluateExistingItemAiAdjustment` 纯函数中提取目标数值、单位、排期变更（如工作日）与戒除方向切换，生成结构化差异；新规则绑定生效日 `effectiveDate`，过去已结算的打卡事实与完成率按当时生效的历史规则计算，绝不改写历史分母；
- **循证模板变体自然语言定制与身份传承（T-1697）**：纯函数 `findBestMatchingTemplate` 与 `generateTemplateVariantDraft` 智能解析变体指令，保留基准模板 `templateAnchor` 身份溯源，透明追踪被覆写字段列表 `overriddenFields`；
- **多候选追问评估与习惯/事项判定边界决策（T-1698）**：基于 120 样本评测严格禁止多轮会话追问（`followUpDisallowed: true`），默认一次性合理草案；两可文本生成两个互斥候选（习惯打卡 vs 单次事项）并提供消歧选项卡，绝不自动替用户建项或建事项；
- **结构化草案历史数据治理（T-1699）**：零长文本 Prompt 原文存储，单桶硬上限 20 条，7 天 TTL 自动物理清除；绝对严禁复用事实桶无脑并集合并规则，通过全局清空截断点 `clearedBefore` 与墓碑 `tombstones` 阻止已删除草案跨窗口复活；
- **新建页问 AI 八大维度全景验收门禁矩阵（T-1700）**：双语、抗逆、双降级、生命周期、事实安全、意图边界、多 Root 隔离、无障碍 IME 100% 覆盖。

### 变更 (Changed)
- **视觉感知层全面现代化重塑**：全局底色由主题色相自适应推导极浅同族色（`#F6F7FD` 等），内容卡片采用纯白与 20px 大圆角，依靠三档复合微扩散阴影（Float Shadows）表达层级，彻底消除粗重灰色边框；
- **严格两色功能语义解耦**：操作语义色（`--lc-checkin-accent`）负责按钮、选中态与导航；色轮偏移 +30° 的数据语义色（暖阳金色）专门负责连击、完成率与成就徽章，两色不混用不互换；
- **排版标尺与等宽数字对齐**：主指标数字采用 38px / 44px 等宽数字（tabular-nums）与 11.5px 辅助标签形成 3.8 倍清晰落差，正文行高锁定 1.65；
- **深色重音块与节奏聚焦**：专注工具与今日节奏引入带主题色相的近黑冷炭底（`#161722`），配高反差白字与主题色胶囊按钮。

### 修复 (Fixed)
- **CSS 卫生死类彻底清零（D-690）**：清理 `polish.scss` 中无消费方的 12 个历史死类，弹窗收敛至宿主 `.b3-dialog__container`，农历提示收敛至属性选择器，达成 0 死类且 0 重复规则；
- **全景无障碍对比度 100% 达标（D-690）**：深色重音卡内副标题文字对比度由 3.03:1 跃升至 11.2:1；1417 对颜色组合达成 0 缺失、0 正向 tabindex、0 键盘不可达、0 对比度违规；
- **UI 待办收尾闭环**：设置恢复指南列表项行距放宽至 1.65（UI-01）；Review 矩阵补卡单元格注入 120ms 弹性过渡与点击微按压手感（UI-02）；事项农历推算提示设置 6px 安全边距以消除窄屏贴合（UI-03）；Focus 迷你悬浮条暂停态引入高对比金黄字（UI-04）。

### 移除 (Removed)
- **清理 12 项历史样式死类**：`lc-checkin__button`、`lc-checkin__card`、`lc-checkin__danger-button`、`lc-checkin__drawer`、`lc-checkin__help`、`lc-checkin__modal`、`lc-checkin__primary-action`、`lc-checkin__skeleton`、`lc-checkin__success-button`、`lc-checkin__toast`、`lc-checkin__lunar-hint`、`modal-backdrop`。

---

## [v18.43.0] - 2026-10-28

### 新增 (Added)
- **外部来源请求代际守门全覆盖（T-1684）**：为微信读书、叶归 LifeLog、健康收件箱、笔记推导、思播、思阅六大外部来源建立全面的请求与会话代际守门，偏好重载与插件卸载时自增代际全链路阻断在飞请求；
- **写前动态复核机制（T-1684）**：在 `enqueueMutation` 锁内写事实前，动态复核来源启用状态（`enabled`）、目标项目绑定（`itemId`, `finishItemId`, `notesItemId`, `metricBindings`）、笔记本/文档有效性以及配置指纹（`fingerprint`），并在叶归中动态复核分类映射解析，迟到响应可诊断丢弃，坚决不写旧目标；
	- **API v5 契约全面核销（T-1670）**：在批量写与范围读全面落地 `signal?: AbortSignal` 取消支持与快速失败，统一参数异常前缀，强化 `getStreaks` 200 项输入消毒截断，严格守住写入端 `source: "api"` 防伪造纪律与诊断敏感信息脱敏；
		- **提醒排期计划预览与恢复提醒闭环（T-1662）**：落地 `unmuteReminderDeliveryToday` 与 `buildReminderPlanPreview`，全面覆盖槽位状态矩阵；设置页直观呈现今日静音提示与计划预览，并提供“恢复今日提醒”（`unmuteDailyReminderTodayFor`）操作；
		- **提醒方案推荐草案与实际触发预演（T-1752）**：落地四大典型提醒预设方案（`REMINDER_PRESET_SCHEMES`）与触发预演纯函数（`simulateReminderTimeline`），区分启动提醒与定时槽位提醒，展示当天与次日未来触发本地时刻序列，直观解释安静时段 22:00–07:00 与事项提前提醒仅一次选项的真实影响，严格由用户确认生效；
		- **外部来源统一调度、退避与省电策略矩阵（T-1659）**：收拢微信读书、叶归 LifeLog、健康收件箱、笔记推导、思播、思阅六大外部来源生命周期，落地失败指数退避与自动清零自愈，回前台实施防抖节流（60s/30s）保障“回前台只补一次”，并暴露可解释性状态查询矩阵；
		- **外部来源新鲜度与源时刻凭据闭环（T-1661）**：规范化记录源发生时刻、摄取时刻、结算业务日与时间窗口，针对微信读书历史日汇总落地 `resolveSourceActionMoment` 锚定业务日，严禁用摄取时刻冒充源事件时刻，核验叶归段落时间与思阅/思播跨午夜切分；
		- **跨表面异步生命周期与销毁清理审计（T-1664）**：建立 `AsyncLifecycleManager` 统一管理 timer/raf/listener/observer 与代际编号，实现分级精准靶向释放与慢回执代际阻断，并在卸载时执行全量释放与零泄漏审计；
		- **卡片、内层表面与 elevation 层级全量收官（T-1816）**：复盘对比容器、图表、统计格、折叠组、工作台概览与控制台全面切到 v3 card 与内层表面 token（card-border / card-bg / card-shadow / radius / radius-sm），消除各表面之间的观感断层与圆角跳变；
		- **大规模映射体验与失效保留闭环（T-1660）**：建立 `filterAndPaginateTargets` 与 `validateMappingsBatch`，针对 >200 项目标实现模糊过滤与有界分页，目标归档或单位变更时保留旧身份与换绑建议，严禁静默删除；
	- **焦点恢复、键盘模态与读屏防噪闭环（T-1665）**：建立 `AriaLiveDeduplicator` 冷却降噪模型避免重复播报，落地 `evaluateModalKeydown` 拦截 IME 拼音输入期间 Esc 误触关闭保护编辑草稿，实现 `findFirstRepairableControl` 失败时自动对焦首个可修复控件；
		- **跨表面 SurfaceContext 全量恢复与多 root 隔离收官（T-1621 & T-1663）**：在 `features/surface-context.ts` 与 `src/render/page-shell.ts` 建立纯逻辑模型，全量打通 Today、Review、Archived、Insights、Editor、Occasions、Settings 七大页面的参数提取（`readSurfaceContext`）、原子应用（`applySurfaceContext`）与双向恢复矩阵；补齐设置与事项页返回路径记录（`returnPageForRoot`）；实现 `getScrollTopKey` 滚动复合键（按 `page:itemId`），彻底消除同在 Editor 或 Insights 页面切换不同项目时滚动互相污染；实现 `auditMultiRootIsolation` 自动化隔离审计；
		- **大数据集冷启动、索引和增量渲染基线（T-1667）**：建立 1k/10k/100k 项目与事件冷启动、多桶加载、四页扫描、增量变异与内存占用基准，实测 1k 冷启动 6.8ms，10k 29.1ms，100k 237.5ms，Today 今日扫描 0.001ms，Review 范围扫描 7.7ms，单次 ID 查找 0.005ms，新增 `tests/cold-start-baseline.test.cjs` 守门测试并纳入 `test:v18`，新增 `scripts/cold-start-benchmark.cjs` CLI 工具与基准工件；
			- **思源版本与 5 大前端兼容降级矩阵（T-1669）**：在 `docs/siyuan-compatibility.md` 建立 `desktop`、`desktop-window`、`browser-desktop`、`mobile` 与 `browser-mobile` 五大前端形态能力与降级矩阵，收敛下载桥（原生 saveExportFile vs 浏览器 Blob）、文档搜索（searchDocs vs 手填 ID）、渲染块识别（data-subtype/class/label）、键盘与触控心流（快捷键/IME vs 触觉手势）及发布服务只读 403 友好回退，新增 `tests/frontend-compatibility-matrix.test.cjs` 守门测试并纳入 `test:v18`；
				- **视觉 CSS 分层单一来源治理（T-1813）**：清理 `src/ui/components.scss` 与 `src/ui/workbench.scss` 跨文件规则覆盖与重叠声明，彻底消除 `.lc-checkin__compare > header` 遗留死结构与重复声明，合并顶栏标签页规则，`cssAudit` 审计实现重复规则 0 字节（0 条重复），产物体积下降至 695,742 字节（净释放 510 字节），距 680 KiB 硬预算安全缓冲扩充至 578 字节，855 个 class tokens 保持 0 死类；
					- **Dock Tomato 会话所有权与多窗口演练（T-1672）**：建立 9 态状态机、启动/暂停/停止/完成/终止全生命周期演练，验证 `onunload` 桥注销 100% 防泄漏，严格遵守不读取私有存储红线，验证重复回写幂等、人工干预（重试与丢弃）与双窗口锁内合并（`mergeInboxStores`）防复活，新增 `tests/dock-tomato-lifecycle-drills.test.cjs` 守门测试并纳入 `test:v18`；
						- **视觉无障碍扩展、强制颜色与 200/400% 缩放（T-1666）**：适配系统强制颜色（`forced-colors: active`）与关键词映射（Canvas/CanvasText/Highlight），高对比度模式（`prefers-contrast: more`）为核心按钮提供 2px 实体轮廓与非颜色冗余指示，减弱动效（`prefers-reduced-motion: reduce`）双闸压制，落实 200% 与 400% 缩放防横向溢出（`overflow-wrap: anywhere`），新增 `tests/a11y-visual-extended.test.cjs` 守门测试并纳入 `test:v18`；
							- **测试编排覆盖清单与视觉脚本发现性（T-1674）**：升级 `tests/test-suite-coverage.test.cjs` 实现 338 项自动化测试与 26 项辅助/浏览器脚本全纳管审计，杜绝孤儿脚本，在 `package.json` 显式暴露 `test:visual`、`test:walkthrough` 与 `test:browser:extended`，编写并持久化 `docs/test-matrix-orchestration.md` 五级测试架构文档；
								- **每 root 增量失效决策与渲染预算（T-1668）**：在 `features/render-invalidation.ts` 建立纯逻辑决策器，规范打卡、撤销、来源摄取、事项与偏好变更在各表面的最小失效域，确立编辑器草稿绝对保护（`skip-editor-draft`）与活动输入焦点挂起失焦自愈（`deferred-input`），落地帧预算（16.6ms）与长任务（50ms）量化评估，新增 `tests/incremental-invalidation.test.cjs` 守门测试并纳入 `test:v18`；
									- **Task Horizon 事实源与过期 Fallback 研究（T-1671）**：在 `features/taskhorizon-cooperation.ts` 建立纯逻辑模型，确立单项目单一 Canonical Source 互斥原则杜绝双写冲突，建立连接四态机（waiting / ready / fallback / incompatible），确立 5 分钟安全 TTL 与断开连接严禁复活旧日历图层，输出 `docs/taskhorizon-canonical-source-and-fallback-study.md` 规范报告，新增 `tests/taskhorizon-canonical-fallback.test.cjs` 守门测试并纳入 `test:v18`；
									- **循证模板目录治理与身份研究（T-1679）**：在 `features/template-catalog-governance.ts` 建立纯逻辑治理模型，确立稳定 Slug 派生与跨语言解耦，落地中英计量单位同义归一化，确立同义目标判重算法与防重复创建准则，梳理循证行为科学溯源矩阵，实测全量 79 项内置模板 0 重复、0 Slug 冲突（上限 120 项），输出 `docs/template-catalog-governance-study.md` 规范报告，新增 `tests/template-catalog-governance.test.cjs` 守门测试并纳入 `test:v18`。

### 优化 (Optimized)
- **API v5 宿主未就绪快速失败（T-1670）**：在 `src/api.ts` 的 `recordEventsBatch` 中，统一在宿主未就绪、卸载中或已释放时快速失败（返回 Promise.reject），杜绝进入队列挂起；
	- **事件墓碑生命周期治理全量收官（T-1799）**：在 `features/tombstone-lifecycle.ts` 与 `src/model.ts` 规范化落地 `pruneEventTombstones` 纯函数，带有 externalRef 的外部身份墓碑享有绝对优先保活权，设定 10,000 条硬容量上限，超额时最旧纯 ID 墓碑安全出局，实测 25k 墓碑修剪仅耗时 2.1ms；
	- **本地版本升级**：版本号提升至 18.43.0，本地安装包构建与签名完成。

### 修复 (Fixed)
- **物理防抖单测对齐**：修复 `tests/recording-history-structure.test.cjs` 在单测环境下连续点击未等待 250ms 物理防抖导致的假失败，并为 mock host 补齐 `appendLifelogToJournal` 与 `lifelogJournal` 桩；
- **设计令牌规范引用**：修复 `tests/share-card.test.cjs` 里对 `.is-milestone[data-reduced-motion="true"]` 设计令牌 `var(--lc-checkin-gold-text)` 的规范引用；
- **桌面弹窗与事务环境对齐**：修复 `tests/desktop-dialog.test.cjs` 单行规则匹配与 `tests/storage-transaction.test.cjs` VM 环境缺少 `clearAnchorResolveCache` 导致的中断。

---

## [v18.42.0] - 2026-10-27

### 新增 (Added)
- **品牌图标体系固化（T-1640）**：32×32 单色矢量图标与 256×256 长春花紫高清头像权威固化；
- **CI/CD 全自动化守门（T-1652）**：GitHub Actions 权限最小化与并发取消自动化工作流完备；
- **样式可维护性提升（T-1653）**：SCSS 冗余规则削减 94%，产物体积稳居 680 KiB 预算之内，0 死类。

### 优化 (Optimized)
- **本地版本升级**：版本号提升至 18.42.0，本地构建与安装包就绪。

### 修复 (Fixed)
- **贡献指南与版本源同步**：`CONTRIBUTING.md` 更新至当前基线 v18.42.0，重申以 `main` 分支为单一主干。

---

## [v18.41.0] - 2026-10-27

### 新增 (Added)
- **独立英文 README 上线（T-1645）**：根目录新增 `README_en.md`，并在 `plugin.json` 映射 `"en_US": "README_en.md"`，英文环境直接呈现英文指南；
- **用户数据隐私与卸载指南核销（T-1643）**：逐桶明确存储、同步边界与卸载清理方式。

### 优化 (Optimized)
- **本地版本升级**：版本号提升至 18.41.0，本地构建与安装包就绪；
- **工具链文档基线同步**：`docs/toolchain-compatibility.md` 同步最新版本。

### 修复 (Fixed)
- **贡献指南与版本源同步**：`CONTRIBUTING.md` 更新至当前基线 v18.41.0，重申以 `main` 分支为单一主干。

---

## [v18.40.0] - 2026-10-27

### 新增 (Added)
- **多格式导出序列可等待（T-1655）**：JSON/CSV/Markdown/Loop/Obsidian 导出透传 Promise，多文件导出顺序执行并报告部分失败；
- **无障碍可访问树语义健全（T-1649）**：洞察日格、月历与热力图网格容器语义健全，1372 组无障碍审计完全通过。

### 优化 (Optimized)
- **本地版本升级**：版本号提升至 18.40.0，本地构建与安装包就绪。

### 修复 (Fixed)
- **贡献指南与版本源同步**：`CONTRIBUTING.md` 更新至当前基线 v18.40.0，重申以 `main` 分支为单一主干。

---

## [v18.39.0] - 2026-10-27

### 新增 (Added)
- **备份恢复全链路审计对齐（T-1647）**：对齐单主档与多桶 BackupEnvelope 导入校验、拒绝原因、持久化失败与本地快照恢复的全流程审计断言，`test:backup` 100% 恢复全绿；
- **错误分类与脱敏自愈闭环（T-1648）**：底层存储错误分类器与脱敏诊断通过全套测试验证。

### 优化 (Optimized)
- **集市版本平滑升级**：版本号提升至 18.39.0，满足思源社区集市（Bazaar）自动抓取与单调递增合规要求。

### 修复 (Fixed)
- **贡献指南与版本源同步**：`CONTRIBUTING.md` 更新至当前基线 v18.39.0，重申以 `main` 分支为单一主干。

---

## [v18.38.0] - 2026-10-27

### 新增 (Added)
- **长按触觉震动反馈（T-1942）**：移动端长按打卡卡片触发菜单时产生 20ms 轻微触觉震动（`navigator.vibrate`），触屏体验更细腻；
- **直达精确录入与补卡（T-1942）**：长按菜单首位增加“✍️ 精确记录与补记”，点击直接就地展开卡片精确数值面板并聚焦。

### 优化 (Optimized)
- **集市版本平滑升级**：版本号提升至 18.38.0，满足思源社区集市（Bazaar）自动抓取与单调递增合规要求。

### 修复 (Fixed)
- **贡献指南与版本源同步**：`CONTRIBUTING.md` 更新至当前基线 v18.38.0，重申以 `main` 分支为单一主干。

---

## [v18.37.0] - 2026-10-27

### 新增 (Added)
- **复盘 Bento Grid 三色便当盒数据看板**：Review 概览顶部数据统计卡片重构为 Bento Grid 现代三色便当盒布局，长春花紫、翡翠绿与阳光暖橙三色分层呈现，视觉冲击力显著提升。

### 优化 (Optimized)
- **CSS 深度瘦身**：清理多处跨块重复规则，产物体积稳固维持在 680 KiB 预算之内（696,148 bytes），0 死类；
- **集市版本平滑升级**：版本号提升至 18.37.0，满足思源社区集市（Bazaar）自动抓取与单调递增合规要求。

### 修复 (Fixed)
- **贡献指南与版本源同步**：`CONTRIBUTING.md` 更新至当前基线 v18.37.0，重申以 `main` 分支为单一主干。

---

## [v18.36.0] - 2026-10-27

### 新增 (Added)
- **暖橙同心水波纹底纹（T-1940，对齐 Issue #39 建议）**：Today 连续打卡看板大卡片融入三层同心水波纹底纹与火焰标志，大幅强化连续打卡的仪式感。

### 优化 (Optimized)
- **内嵌发丝边框立体层级（推进 T-1816）**：全插件卡片 elevation 注入 0.8px 半透明发丝边框，防止极简白底与纯黑 OLED 主题溶图；
- **集市版本平滑升级**：版本号提升至 18.36.0，满足思源社区集市（Bazaar）自动抓取与单调递增合规要求。

### 修复 (Fixed)
- **贡献指南与版本源同步**：`CONTRIBUTING.md` 更新至当前基线 v18.36.0，重申以 `main` 分支为单一主干。

---

## [v18.35.0] - 2026-10-27

### 新增 (Added)
- **思源多维数据库自动收集属性注入（Issue #39）**：打卡实时追加与批量同步日记 LifeLog 块时，自动注入 `custom-lv-checkin-item`、`custom-lv-checkin-val`、`custom-lv-checkin-date`、`custom-lv-checkin-unit` 与 `custom-lv-checkin-kind` 块属性，无缝对接思源 3.8.8+ 多维数据库自动收集。

### 优化 (Optimized)
- **集市版本平滑升级**：版本号提升至 18.35.0，满足思源社区集市（Bazaar）自动抓取与单调递增合规要求。

### 修复 (Fixed)
- **贡献指南与版本源同步**：`CONTRIBUTING.md` 更新至当前基线 v18.35.0，重申以 `main` 分支为单一主干。

---

## [v18.34.0] - 2026-10-27

### 新增 (Added)
- **组合包部分应用与冲突差异预览闭环（T-1632）**：支持在任意库中勾选组合包内特定项目、同名不同规则差异预览（`lc-checkin__pack-diff`）与直接编辑跳转，锁内原子提交失败整批回滚。

### 优化 (Optimized)
- **研发规范与帮助台账对账（T-1639, T-1642, T-1644）**：工具链兼容性、任务型用户指南与 FAQ、单主干贡献指引全面核销；
- **集市版本平滑升级**：版本号提升至 18.34.0，满足思源社区集市（Bazaar）自动抓取与单调递增合规要求。

### 修复 (Fixed)
- **贡献指南与版本源同步**：`CONTRIBUTING.md` 更新至当前基线 v18.34.0，重申以 `main` 分支为单一主干。

---

## [v18.33.0] - 2026-10-27

### 新增 (Added)
- **LifeLog 时间轴测试沙箱依赖补齐**：在 `tests/lifelog-timeline.test.cjs` 补齐 `../shared` 依赖注入，彻底根治沙箱加载失败。

### 优化 (Optimized)
- **报告来源偏好测试契约同步**：在 `tests/report-deviations.test.cjs` 同步最新 `REPORT_SOURCE_VALUES` 生产常量，保持断言与实现同源一致。

### 修复 (Fixed)
- **今日上下文菜单 mock 事件方法补齐**：在 `tests/today-context-menu.test.cjs` 补齐 `stopPropagation()`，保障键盘 Escape 防击穿测试安全运行；
- **贡献指南与版本源同步**：`CONTRIBUTING.md` 更新至当前基线 v18.33.0，重申以 `main` 分支为单一主干。

---

## [v18.32.0] - 2026-10-27

### 新增 (Added)
- **test:runner 脚本登记**：在 `package.json` 正式挂载 `test:runner` 命令，支持以 `pnpm run test:runner <files>` 进行子进程池化测试调度。

### 优化 (Optimized)
- **小驴全生态统领指令 100% 达成（Issue #38）**：包括获客关键词补齐、独立设置大窗、四别名安全挂载与注销、全生态 externalRef 命名空间收录、雷切小组件协同、32×32 单色矢量图标、custom-lv-checkin 块属性安全防线与 Bento 美学 8 项必修任务 100% 达成并通过验证，官方工单正式闭环；
- **集市版本平滑升级**：版本号提升至 18.32.0，满足思源社区集市（Bazaar）自动抓取与单调递增合规要求。

### 修复 (Fixed)
- **贡献指南与版本源同步**：`CONTRIBUTING.md` 更新至当前基线 v18.32.0，重申以 `main` 分支为单一主干。

---

## [v18.31.0] - 2026-10-27

### 新增 (Added)
- **技术文档全景索引中心上线（T-1935）**：上线 `docs/README.md`，全面梳理核心规范、生态契约、运维保障与历史归档四维矩阵；
- **测试批处理调度执行器（T-1934）**：落地 `scripts/run-tests.cjs`，提供子进程池化执行与轻量进度耗时统计。

### 优化 (Optimized)
- **弹窗标题栏统一包裹（Issue #38）**：在 `renderPageShellHead` 统一注入 `.lv-dialog-title-wrap` 弹性盒结构，深度对齐小驴全生态统领指令。

### 修复 (Fixed)
- **贡献指南与版本源同步**：`CONTRIBUTING.md` 更新至当前基线 v18.31.0，重申以 `main` 分支为单一主干。

---

## [v18.30.0] - 2026-10-27

### 新增 (Added)
- **打卡完成反馈弹窗 Bento 质感重构（T-1932，闭环 Issue #36 & #37）**：长春花紫（`#6366F1`）高光边框结合磨砂拟态（`backdrop-filter: blur(6px)`），圆角收敛至 12px，阴影呈现细腻悬浮微光（`0 8px 22px -4px rgba(99, 102, 241, 0.22)`）；左侧嵌入翡翠绿饱满对勾徽章（`#10B981`），中间以微胶囊呈现行动事实与当日进度，右侧提供柔和的“查看”与“撤销”按钮；严格保障 260ms 微弹跳动效与 reduced-motion 0ms 纯平切降级。

### 优化 (Optimized)
- **Dependabot 依赖安全审查与升级（T-1931）**：平滑升级 `serialize-javascript` 至 7.1.4 与 `source-map-js` 至 1.2.2，彻底修复 CVE-2026-93749 安全隐患，lockfile 重新校验通过；
- **CSS 结构化深度瘦身与预算防御（T-1933，推进 T-1813 第八切片）**：清理 `components.scss` 与 `maintenance-responsive.scss` 中跨段完全重复的单行规则，重复规则体积削减近 90%（从 664 字节降至 86 字节），产物体积严格维持在 680 KiB 硬预算以内（696,104 bytes），0 死类；
- **贡献指南规范同步（T-1930）**：`CONTRIBUTING.md` 更新至当前基线 v18.30.0，移除已淘汰的双机开发分支指引，统一明确以 `main` 分支为单一主干。

### 修复 (Fixed)
- **review-assistant 单测沙箱补齐 charts 依赖注入（T-1928，D-586）**：在 `tests/review-assistant.test.cjs` 的 VM 上下文中注入 `charts.ts` 导出的 `buildAnalyticsSnapshot`，彻底解决 T-1922 回顾安全降级引起的测试执行崩溃，`review-assistant.test.cjs` 恢复绿灯；
- **README 与 ui-docs 守门契约对齐（T-1929，D-587）**：在 `README.md` 的版本更新区块规范补齐新增、优化、修复完整分类链，满足 `tests/ui-docs.test.cjs` 断言要求。

---

## [v18.29.0] - 2026-10-26

### 优化 (Optimized)
- **集市自动索引版本号升级**：按集市更新规则单调递增至 18.29.0，彻底消除已上架版本被覆盖造成的索引失败；
- **顶栏品牌门面净化**：常规主顶栏移除紫色版本号徽标，恢复简洁开阔的 `[图标] 小驴打卡` 布局；
- **连续打卡卡片蜂蜜暖金重构**：清除泛白渐变冲突与模糊白色斑块，统一收敛为温润蜂蜜黄底色与深焦糖高对比度文字（符合 WCAG AAA）。

---

## [v18.28.0] - 2026-10-25

### 优化 (Optimized)
- **跨窗口快进合并伪冲突排雷**：吸收远端同步新事实时，仅在本地存在未落盘修改时才记录冲突审计，杜绝纯快进同步阶段的写放大；
- **回顾渲染分析快照安全降级**：根治 `renderReview` 在快照为空时错误强转 HTMLElement 导致的 `asOf.split` 运行时异常，建议采纳与后台刷新 100% 稳定；
- **全功能 E2E 走查与 Chrome 环境锁定**：使用独立隔离端口在真实思源内核 + Google Chrome 下完成全功能全链路端到端验收，全面禁用 Edge。

---

## [v18.27.0] - 2026-10-24

### 优化 (Optimized)
- **报告导出全来源筛选回显支持**：`buildWeeklyReportMarkdown` 扩展 `REPORT_SOURCES` 支持思阅/思播/微信读书/叶归等全部外部来源筛选；
- **趋势比对事件哈希预索引性能提升**：重构 `buildItemTrendSeries` 算法，消除内循环全量遍历，时间复杂度降至 O(N)。

---

## [v18.26.0] - 2026-10-24

### 优化 (Optimized)
- **习惯成熟度饱和曲线除零排雷**：修复 `computeHabitSaturation` 在非有限输入与 46 天目标基准时的除以零隐患，确保阶段进度绝对有界；
- **笔记推导一键绑定与五大外部集成闭环**：设置页全量达成开箱即用 0 阻力创建；
- **跨午夜生命周期纯净治理**：跨日自动清空残留回执与 LifeLog 块映射。

---

## [v18.25.0] - 2026-10-24

### 新增 (Added)
- **笔记推导一键创建绑定**：设置页笔记推导行提供“快速创建并绑定”按钮，自动生成标准二值笔记打卡项并完成绑定，实现五大外部集成 100% 极简闭环。

### 优化 (Optimized)
- **跨午夜残留清理与生命周期排雷**：跨日自动清空 `recentLifelogBlocks`、`recentRecord` 与 `pendingLocalItem*` 变量，消除内存累积与误撤销隔夜日记风险。

---

## [v18.24.0] - 2026-10-24

### 新增 (Added)
- **健康收件箱一键创建并绑定**：设置页健康收件箱行增设“快速创建并绑定”按钮，自动生成步数与体重打卡项并完成双向映射。

### 优化 (Optimized)
- **精力心流与跳过阻力范围越界排雷**：修复回顾分析看板在多维筛选下钻时越界读取全历史事件缺陷，严格守卫当前复盘时间范围；
- **Today 环形进度条硬件加速**：为 `.lc-checkin__overview-ring` 注入独立合成层与平滑贝塞尔微动效。

---

## [v18.23.0] - 2026-10-24

### 新增 (Added)
- **回顾页 Today Anchor 月份快速穿梭**：月份导航栏非当前月时动态显示 `[今天]` 快捷按钮，点击一键回到当月与今日；
- **微信读书三维一键创建绑定**：设置页微信读书行提供“快速创建并绑定”按钮，自动生成阅读时长（分钟）、完本书籍（本）与划线笔记（条）并完成绑定。

### 优化 (Optimized)
- **卡片打卡动作 250ms 物理连击防抖**：`runExclusiveAction` 核心调度引入时间戳防抖记忆，彻底杜绝手抖快速双击导致的重复提交。

---

## [v18.22.0] - 2026-10-23

### 新增 (Added)
- **7 款全生态开箱即用模板**：新增思阅精读、思播精听、闪卡复习、考证刷题、拾遗精读、人脉关怀、管家事务；
- **【小驴生态联动】专属组合包**：在场景组合包中增设 `ecosystem` 联动预设，中英文双语覆盖；
- **思播 Issue #180 官方播放事件即时结算**：监听 `siplayer:play/pause/ended`，暂停/结束时毫秒级结算，消灭 15s 定时器轮询等待；
- **设置页一键快速创建并绑定**：思阅和思播项目行提供“快速创建并绑定”按钮，0 摩擦自动创建分钟打卡项并启用绑定。

---

## [v18.21.0] - 2026-10-23

### 新增 (Added)
- **生态联邦统一事件信封广播**：`emitIntegrationEvent` 全面支持 Epoch 6 统一信封格式（`ECOSYSTEM_EVENTS`），打卡与撤销事实实时派发，支持小驴雷切等组件即时刷新；
- **LifeLog 轨迹零记录引导**：Today 页面无打卡时依然保留轻量抽屉与空态指引，提供直达日记跳转通道。

### 优化 (Optimized)
- **LifeLog 多行换行压平与冒号清洗**：备注换行符转为空格，项目名冒号转义为 `-`，杜绝破坏日记单块结构与 Marker 解析截断；
- **CSS 结构化深度瘦身**：合并容器查询，清理跨段完全重复规则，重复规则体积削减近 40%，为 680 KiB 维护硬上限释放出 1.2 KiB 缓冲区；
- **Today 搜索框极速打卡流**：Enter 键直达 NLP 推荐或聚焦单一匹配卡片，Escape 键一键清空搜索词，严格拦截中文输入法组字态。

---

## [v18.20.0] - 2026-10-23

### 新增 (Added)
- **跨插件联邦桥接**：全面接入 Epoch 6 跨插件联邦 SDK（`src/ecosystem-bridge-kit.ts`），实现 `siyuanCheckin`, `LvCheckin`, `lvCheckin`, `xiaolvCheckin` 四别名挂载与安全核验注销；
- **小驴雷切小组件**：向小驴雷切工作台安全注册 `checkin-daily-streaks` 连续坚持小组件，无强依赖优雅降级；
- **全生态 externalRef 命名空间收录**：正式收录 `exam:`, `cards:`, `glean:`, `contacts:`, `home:` 兄弟插件前缀，支持原子批量幂等入账；
- **思阅 SiReader v2.5.6 深度联动**：支持移动端生命周期 `reader:mobile-open/close`，提取书名自动标注打卡备注；
- **思播 SiMedia v2.0.9 事件驱动**：监听 `mediaChanged` 与 `playerDestroy`，自动提取视频音频标题入账，消灭后台空转轮询；
- **日记 LifeLog 双向闭环**：打卡/跳过事实实时追加至思源当日日记，支持分节标题、照片附件图文并茂展示、撤销打卡联动删除日记段落、一键批量同步与即时预览；
- **单色高灵动矢量图标**：顶栏与侧栏升级为 32×32 单色 `iconLvCheckin` 矢量图标；
- **思源桌面紧凑模式自适应**：无缝响应 `:root[data-ui-density="compact"]`，分屏 Tab 与弹窗自动降维为 30px 紧凑高度。

### 优化 (Optimized)
- **Bento 软性美学注入**：经典长春花紫（`#6366F1`）结合阳光蜜桃橙（`#FB8C00`）连续打卡卡片水波纹底纹；
- **LifeLog 语法兼容性**：项目名与冒号格式纯净化，保证 100% 兼容叶归等外部 Marker 解析器；
- **全量时间轴融合**：Review 回顾页 LifeLog 时间轴按日期自动卡片化分桶，与月历及热力图快速下钻联动；
- **输入法组字态安全拦截**：输入框键盘事件严格守卫 `isComposing`。

---

## [v18.19.0] - 2026-10-20

### 新增
- **多桶版本化备份与原子回滚**：支持多桶版本化 `BackupEnvelope`（v1）协议，逐桶分类处理策略（覆盖/合并/跳过）与原子事务回滚；
- **心流与精力轻量自评**：展开面板提供可选 1~5 档主观精力记录，并在复盘中呈现精力分布与平均分看板；
- **Sigmoid 饱和成长曲线**：逻辑斯蒂饱和函数计算 0~100 习惯稳固度与三阶段成熟模型（萌芽/爬坡/扎根）；
- **4 档色阶年度热力图**：支持紫罗兰、经典绿、暖阳、水墨 4 档色板，日格无障碍键盘/点击快速钻取事实明细；
- **历史排期日历矩阵补卡**：月历矩阵三态循环点选，单次原子 mutation 批量持久化。

### 优化与修复
- **顶栏图标稳定性与重绘防御**：消除横向溢出导致的纵向滚动，后台轮询增加活动输入守卫，修复窄屏 Tab/弹窗规则；
- **全表面视觉系统收口**：五级动作按钮语义体系、长表单分节、导航溢出渐变指引与宿主容器三档密度。

---

## [v18.18.0] - 2026-10-19

### 核心交付
- **Task Horizon 合作提供端协议就绪**：完成 C-01 变更广播、C-02 生命周期、C-03 日历投影增量字段与 W-03 严格时间校验；
- **日期与时区正确性**：公历有效性校验、DST 算术消除物理毫秒漂移、数值戒除与修订单位同源；
- **多表面交互隔离**：多 Root 搜索/焦点隔离与后台刷新草稿保护。
