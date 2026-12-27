# 小驴打卡 v2026.12.51 发布说明

- 版本：`v2026.12.51`
- 日期：2026-12-28
- 承接小驴生态 CalVer（2026.12.x）
- 变更说明：[docs/v2026.12.51-change-log.md](../v2026.12.51-change-log.md)

## 本版说明

2026.12.51 统一发版之打卡仓：修复移动端走查发现的单行回执、标签/顶部瘦身与回执撤销热区问题；新增只读内核 MCP `lv_checkin`（`stats` / `list_items` / `get_item_history` / `list_occasions`）并加固只读 SQL 守卫与 goja 内核包；同步 lv-kit 2026.12.51 共享底座加固；不改用户 Markdown、预算 JSON 与本地存储格式。

## 产物

- `package.zip`（dist 根目录）
- 大小：1777741 bytes（本地 Windows 构建快照；最终以 `v2026.12.51` tag CI Linux Release 实际资产为准）
- SHA-256: `50c8153dda56dc0ef419be2df6b39c80f94009079ea2ed5ace0eed6fd5bbeba7`（本地 Windows 构建实测，与本地 `package.zip` 一致；`package.zip.sha256` 保留 v2026.12.50 Release 实际值，待 v2026.12.51 tag CI 发布后回写）

> 口径说明：本地 Windows 构建与 Linux CI 构建字节数/哈希因平台差异不同但内容等价（见 `tests/release-assets.test.cjs`）；发版后由发版负责人将本文件与 `package.zip.sha256` 回写为 `v2026.12.51` tag CI Release 的实际 Linux 资产值。

## 验证

- 版本文字门禁：`package.json`、`plugin.json`、`src/version.ts`、中英文 README、CHANGELOG 顶部条目与变更说明统一 `2026.12.51`。
- 构建与检查：`tsc --noEmit`（等价 check）、`pnpm build`、`pnpm run check:bundle`、`CI=true pnpm run check:release`、完整测试与 `ecosystem-reliability` 结果见发版记录。
