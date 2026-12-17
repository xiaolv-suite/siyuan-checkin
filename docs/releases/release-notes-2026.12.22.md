# 小驴打卡 v2026.12.22 发布说明

- 版本：`v2026.12.22`
- 日期：2026-12-17
- 承接小驴生态统一 CalVer（2026.12.x）
- 变更说明：[docs/v2026.12.22-change-log.md](../v2026.12.22-change-log.md)

## 本版说明

本版聚焦今日页体验收口与提醒稳定性（A-CK-01/02/05）：hero 指向首屏首卡时保留卡片自身「打卡」，hero 主按钮改为「定位到任务」滚动锚点；今日页次级说明字号统一 ≥12px；空摘要提醒槽位记录当日投递标记并在内存态命中后跳过每分钟存储锁/读盘；清理 3 条历史零引用 i18n 键抵消 JS 增量；不改思源原文 Markdown 与本地存储格式。

## 产物

- `package.zip`（dist 根目录）
- 大小：1727181 bytes
- SHA-256: `3cadffc82a239565634f962dd7ac77e79cab350af10da464858570fad19cf57a`

> 口径说明：以上为 `v2026.12.22` tag CI（Linux）Release 实际资产实测值，已回填 `package.zip.sha256` 与 `docs/v2026.12.22-change-log.md`；本地 Windows 构建 zip 字节因平台差异哈希不同，CI 上只校验 dist 版本并跳过摘要比对（见 `tests/release-assets.test.cjs`）。

## 验证

- 版本文字门禁：`package.json`、`plugin.json`、`src/version.ts`、中英文 README、CHANGELOG 顶部条目与变更说明统一 `2026.12.22`。
- 构建与检查：`pnpm check`、`pnpm build`、`pnpm run check:bundle`、`pnpm run check:release` 与测试结果见发版记录；`dist/index.js` 2370122 B（gzip 663308 B ≤ 棘轮 669,061 B，超 warn 660,000 B 口径不变）。
