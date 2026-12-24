# 小驴打卡 v2026.12.41 发布说明

- 版本：`v2026.12.41`
- 日期：2026-12-25
- 承接小驴生态统一 CalVer（2026.12.x）
- 变更说明：[docs/v2026.12.41-change-log.md](../v2026.12.41-change-log.md)

## 本版说明

2026.12.41 Wave1 预算瘦身之打卡仓：将仅非今日页使用的页面导航绑定拆为 `page-nav.chunk.js` 动态分包，首次进入 review/insights/archived/more 时按需加载并重渲染绑定；主入口 gzip 678,698→663,110 B（raw 2,277,180→2,210,776 B，ratchet 679,057 余 15,947 B）；为分包加载失败补齐错误 fallback 提示与点击重试恢复；不改预算 JSON、测试门禁、本地存储格式与思源原文 Markdown。

## 产物

- `package.zip`（dist 根目录）
- 大小：1749815 bytes（本地 Windows 构建 2026-12-25 实测）
- SHA-256: `db2994ea17a71a43bc2507af269301d659902a588543a1765a5873f76c7c98a3`（`package.zip.sha256` 与本文件均按本地构建回填）

> 口径说明：以上为本地 Windows 构建实测值；正式发布后以 GitHub Release 实际资产回填 `package.zip.sha256` 与本文件（Linux CI 资产因平台差异哈希可能不同，见 `tests/release-assets.test.cjs`）。

## 验证

- 版本文字门禁：`package.json`、`plugin.json`、`src/version.ts`、中英文 README、CHANGELOG 顶部条目与变更说明统一 `2026.12.41`。
- 构建与检查：`tsc --noEmit`（等价 check）、`pnpm build`、`pnpm run check:bundle`、`pnpm run check:release`、全量测试结果见发版记录。
