# 小驴打卡 v2026.12.38 发布说明

- 版本：`v2026.12.38`
- 日期：2026-12-24
- 承接小驴生态统一 CalVer（2026.12.x）
- 变更说明：[docs/v2026.12.38-change-log.md](../v2026.12.38-change-log.md)

## 本版说明

体验首包（小驴打卡）：回顾行内备注按 eventId 保存会话草稿，切筛选/日期/工作区不丢未保存内容；卡片「⋯」菜单新增「补卡（选日期）」并复用左滑补卡路径，首次进入 Today 给一次性可关闭提示；批量完成/跳过/归档前轻确认，批量完成回执可整批撤销；不改预算 JSON、CSS 硬上限（840 KiB）、本地存储格式与思源原文 Markdown。

## 产物

- `package.zip`（dist 根目录）
- 大小：1746707 bytes（GitHub Release 实际资产，release id 495469046，2026-12-24 发布）
- SHA-256: `3555a3b1ee9416b23b32ea6b11da9b6f24899a5e955dcffa7bd8c632bf4cc75c`（`package.zip.sha256` 与本文件均已按 Release 实际资产回填）

> 口径说明：以上为 GitHub Release 实际资产实测值；本地 Windows 构建快照为 1746707 B / SHA-256 `0ff79821b15e456041458837ba19a20f9723501b3454adb85f224b454de0e70a`（命令行字节数一致、哈希因平台差异不同、内容等价，见 `tests/release-assets.test.cjs`），发行校验以 GitHub Release 实际资产与 tracked `package.zip.sha256` 为准。

## 验证

- 版本文字门禁：`package.json`、`plugin.json`、`src/version.ts`、中英文 README、CHANGELOG 顶部条目与变更说明统一 `2026.12.38`。
- 构建与检查：`tsc --noEmit`（等价 check）、`pnpm build`、`pnpm run check:bundle`、`pnpm run check:release`、全量测试结果见发版记录。
