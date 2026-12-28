# 小驴打卡 v2026.12.51 发布说明

- 版本：`v2026.12.51`
- 日期：2026-12-28
- 承接小驴生态 CalVer（2026.12.x）
- 变更说明：[docs/v2026.12.51-change-log.md](../v2026.12.51-change-log.md)

## 本版说明

2026.12.51 统一发版之打卡仓：修复移动端走查发现的单行回执、标签/顶部瘦身与回执撤销热区问题；新增只读内核 MCP `lv_checkin`（`stats` / `list_items` / `get_item_history` / `list_occasions`）并加固只读 SQL 守卫与 goja 内核包；同步 lv-kit 2026.12.51 共享底座加固；不改用户 Markdown、预算 JSON 与本地存储格式。

## 产物

- `package.zip`（dist 根目录）
- 大小：1777709 bytes（GitHub Release 实际资产，release id 500172651，2026-12-28 发布）
- SHA-256: `aa810c13898532d36cf31073a7f57d5e0001d467193b86d0f53b40f6c9a6e2ff`（`package.zip.sha256` 与本文件均已按 Release 实际资产回填）

> 口径说明：以上为 GitHub Release 实际资产实测值；本地 Windows 构建快照为 1777741 B / SHA-256 `50c8153dda56dc0ef419be2df6b39c80f94009079ea2ed5ace0eed6fd5bbeba7`（本地 Windows 字节数不同、哈希因平台差异不同、内容等价，见 `tests/release-assets.test.cjs`），`package.zip.sha256` 78 B asset digest `e12455e8e37e17661d886f8710d20b4928e96ecc2ae7bd235fa5afd2aa64734f`；Release 另附 `dist/index.js` 2216793 B、`dist/index.css` 860023 B、`plugin.json` 1967 B 与 `release-provenance.json` 8320 B / asset digest `04861cbdd9b6311b511e2ea6ee1649bc715804cc60f0dd4544ef85d65dbc397c`。

## 验证

- 版本文字门禁：`package.json`、`plugin.json`、`src/version.ts`、中英文 README、CHANGELOG 顶部条目与变更说明统一 `2026.12.51`。
- 构建与检查：`tsc --noEmit`（等价 check）、`pnpm build`、`pnpm run check:bundle`、`CI=true pnpm run check:release`、完整测试与 `ecosystem-reliability` 结果见发版记录。
