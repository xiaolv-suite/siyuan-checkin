# 小驴打卡 v2026.12.65 发布说明

- 版本：`v2026.12.65`
- 日期：2026-12-30
- 承接小驴生态 CalVer（2026.12.x）；上一已发布版本为 `v2026.12.64`
- 变更说明：[docs/v2026.12.65-change-log.md](../v2026.12.65-change-log.md)

## 本版说明

`v2026.12.65` 为小驴打卡统一发版：承接 v2026.12.64 移动端 44px 预设胶囊/次级芯片调优，在现有 production dist + Playwright 无障碍审计中接入 `axe-core@^4.14.1`（桌面浅/深/空 + 移动 320/390 浅/深共 35 个表面，critical/serious 必须为 0）；修复 `.lc-checkin__completed-section` 非交互 `aria-expanded` 违规（改 `data-expanded`，真实切换按钮保留合法 `aria-expanded`/`aria-controls`）；中英文 README 顶部互链根仓 MCP 指南；同步根仓 `11d555b8`（PR #43）Stage B 的 `public/lv-kit-compass.js`（罗盘快捷动作坞恢复到插件磁贴上方）。不改用户 Markdown、预算 JSON 与本地存储格式；发布后 `package.zip.sha256` 已按 Release 实际资产回写。

## 产物

- 大小：1920147 bytes（GitHub Release 实际资产，release id 503823327，published 2026-12-30T11:22:21Z）
- SHA-256: `f264b5ccfaee3a153f65281c3223ccd3a89913b70a1fd7f0f250aeb6f1bbec5b`（`package.zip.sha256` 与本文件均已按 Release 实际资产回填）

> 口径说明：以上为 GitHub Release 实际资产实测值；本地 Windows 构建快照为 1919393 B / SHA-256 `a74979432a3114f4a8d14414d2fc6526dd1ce2e1c280f8cfe71fe374e559635f`（字节数差 754 B，以 Release 为准），`package.zip.sha256` 78 B asset digest `ebfee4fa5dad2910a38d9fa773033fc90c02f1ed6d6182af3807e54d3966c0ed`；Release 另附 `release-provenance.json` 9689 B / SHA-256 `a09fc07a9938a6fa1781bf509a1a719dc398a537ebc9cd218f83070e9565f1d7`。

## 验证

- 版本文字门禁：`package.json`、`plugin.json`、`src/version.ts`、中英文 README、CHANGELOG 顶部条目与发布材料统一 `2026.12.65`。
- 构建与检查：`pnpm check`、`pnpm build`、`pnpm run check:bundle`（511872 ≤ 679057）、`node tests/accessibility-audit.test.cjs`（0 critical/serious，35 表面）、`node tests/w5-checkin-axe-contract.test.cjs`、`node scripts/check-redlines.mjs`（0 违规）、`CI=true pnpm run check:release`（37 assets / 36 rollback assets）、`pnpm test:ecosystem:reliability` 81/81 通过；`v2026.12.65` 已由 tag CI 发布 GitHub Release（release id 503823327，published 2026-12-30T11:22:21Z）。
