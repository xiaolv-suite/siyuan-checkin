# 小驴打卡 v2026.12.39 发布说明

- 版本：`v2026.12.39`
- 日期：2026-12-24
- 承接小驴生态统一 CalVer（2026.12.x）
- 变更说明：[docs/v2026.12.39-change-log.md](../v2026.12.39-change-log.md)

## 本版说明

体验二包（小驴打卡）：窄屏每日提醒摘要改为页内卡片，不再压住今日概览与编辑器，逾期提醒不常驻；默认关闭提示改为可关闭的内嵌条；移动顶栏显示日期与星期；打卡/撤销/AI 等待/教练等运行反馈补齐中英 i18n；两处既有静态契约测试对齐真实守卫；不改预算 JSON、本地存储格式与思源原文 Markdown。

## 产物

- `package.zip`（dist 根目录）
- 大小：1746334 bytes（GitHub Release 实际资产，release id 495803946，2026-12-24 发布）
- SHA-256: `f3f181494d20e00da8a65d0b1ff154001525f77a690e73d938cd0565af485137`（`package.zip.sha256` 与本文件均已按 Release 实际资产回填）

> 口径说明：以上为 GitHub Release 实际资产实测值；本地 Windows 构建快照为 1746334 B / SHA-256 `12bd882961dd8622d2cbb3922b8ede60631856b209e187af45a744eae25d9fb5`（本地 Windows 字节数一致、哈希因平台差异不同、内容等价，见 `tests/release-assets.test.cjs`），发行校验以 GitHub Release 实际资产与 tracked `package.zip.sha256` 为准。

## 验证

- 版本文字门禁：`package.json`、`plugin.json`、`src/version.ts`、中英文 README、CHANGELOG 顶部条目与变更说明统一 `2026.12.39`。
- 构建与检查：`tsc --noEmit`（等价 check）、`pnpm build`、`pnpm run check:bundle`、`pnpm run check:release`、全量测试结果见发版记录。
