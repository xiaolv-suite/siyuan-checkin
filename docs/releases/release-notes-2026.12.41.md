# 小驴打卡 v2026.12.41 发布说明

- 版本：`v2026.12.41`
- 日期：2026-12-25
- 承接小驴生态统一 CalVer（2026.12.x）
- 变更说明：[docs/v2026.12.41-change-log.md](../v2026.12.41-change-log.md)

## 本版说明

2026.12.41 Wave1 预算瘦身之打卡仓：将仅非今日页使用的页面导航绑定拆为 `page-nav.chunk.js` 动态分包，首次进入 review/insights/archived/more 时按需加载并重渲染绑定；主入口 gzip 678,698→663,110 B（raw 2,277,180→2,210,776 B，ratchet 679,057 余 15,947 B）；为分包加载失败补齐错误 fallback 提示与点击重试恢复；不改预算 JSON、测试门禁、本地存储格式与思源原文 Markdown。

## 产物

- `package.zip`（dist 根目录）
- 大小：1749815 bytes（GitHub Release 实际资产，release id 496459173，2026-12-24 发布）
- SHA-256: `e934aab70833046a4d48644de615bb12a09c035d9778c918afd9fc137952e2bd`（`package.zip.sha256` 与本文件均已按 Release 实际资产回填）

> 口径说明：以上为 GitHub Release 实际资产实测值；本地 Windows 构建快照为 1749815 B / SHA-256 `db2994ea17a71a43bc2507af269301d659902a588543a1765a5873f76c7c98a3`（本地 Windows 字节数一致、哈希因平台差异不同、内容等价，见 `tests/release-assets.test.cjs`），`package.zip.sha256` 78 B asset digest `ade3d195f0497cadaf1651f38fa653c22272bb6b9bc9a0437ef6c41e3c3d6b88`；发行校验以 GitHub Release 实际资产与 tracked `package.zip.sha256` 为准。

## 验证

- 版本文字门禁：`package.json`、`plugin.json`、`src/version.ts`、中英文 README、CHANGELOG 顶部条目与变更说明统一 `2026.12.41`。
- 构建与检查：`tsc --noEmit`（等价 check）、`pnpm build`、`pnpm run check:bundle`、`pnpm run check:release`、全量测试结果见发版记录。
