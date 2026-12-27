# 小驴打卡 v2026.12.48 发布说明

- 版本：`v2026.12.48`
- 日期：2026-12-27
- 承接小驴生态统一 CalVer（2026.12.x）
- 变更说明：[docs/v2026.12.48-change-log.md](../v2026.12.48-change-log.md)

## 本版说明

2026.12.48 统一发版之打卡仓：完成 UI 现代化缩范围试点（弹窗动效 0.18s/末态 transform:none 去 forwards、等价重复规则清理、暗色/异色回退与错名 destructive 语义令牌收口、清理冗余 blur(2px)）与移动端实拍小修（新建打卡项底栏排版、浅色专注按钮对比度），并同步 lv-kit T0（document 实时 getDoc 瘦身与内核 MCP 封装）；不改用户 Markdown、预算 JSON、门禁测试与本地存储格式。

## 产物

- `package.zip`（dist 根目录）
- 大小：1755869 bytes（GitHub Release 实际资产，release id 499221019，2026-12-27 发布）
- SHA-256: `fb73ccb51672e1d4992b979dce8a1a7c4f8b0bdcd9e7ec7ab808036f4121a0e7`（`package.zip.sha256` 与本文件均已按 Release 实际资产回填）

> 口径说明：以上为 GitHub Release 实际资产实测值；本地 Windows 构建快照为 1755904 B / SHA-256 `4b3b356d82e08e84271d138f44a398cd66d1965ff51af060312dd9c0a2f3b311`（本地 Windows 字节数不同、哈希因平台差异不同、内容等价，见 `tests/release-assets.test.cjs`），`package.zip.sha256` 78 B asset digest `af96bd73491a83a209db6313f1d690894bb7dc1ee25b9d068bbebb997dfbd56d`；Release 另附 `dist/index.js` 2211749 B、`dist/index.css` 857126 B、`plugin.json` 1906 B 与 `release-provenance.json` 8077 B / asset digest `f183638a85d20bb08552088ae43656f0f36a8a5929b165043a634a9be929e017`。

## 验证

- 版本文字门禁：`package.json`、`plugin.json`、`src/version.ts`、中英文 README、CHANGELOG 顶部条目与变更说明统一 `2026.12.48`。
- 构建与检查：`tsc --noEmit`（等价 check）、`pnpm build`、`pnpm run check:bundle`、`pnpm run check:release`、全量测试结果见发版记录。
