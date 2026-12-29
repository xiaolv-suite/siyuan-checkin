# 小驴打卡 v2026.12.58 发布说明

- 版本：`v2026.12.58`
- 日期：2026-12-29
- 承接小驴生态 CalVer（2026.12.x）；`v2026.12.57` tag 保持不动，本版为 Release CI 热修补发覆盖
- 变更说明：[docs/v2026.12.58-change-log.md](../v2026.12.58-change-log.md)

## 本版说明

`v2026.12.57` 在 Release 阶段（`browser-mode: none`）运行完整测试时，`tests/today-first-screen-layers.test.cjs` 探测到系统 Chrome 但 `chromium.launch()` 漏传 `executablePath`，尝试启动 Playwright 自带 Chromium 失败。本版仅修测试浏览器启动方式：该测试及全仓 `tests/` 同类 `chromium.launch(` 统一传系统 Chrome `executablePath`，无系统 Chrome 时安全跳过/返回；不改业务源码、用户 Markdown、预算 JSON 与本地存储格式。

## 产物

- `package.zip`（dist 根目录）
- 大小：以 GitHub Release 实际资产为准
- SHA-256：以 GitHub Release 实际资产及其 `package.zip.sha256` 侧车为准（本文件不写死 Windows 构建散列，发版后按 `v2026.12.58` tag CI Release 实际资产回写）

## 验证

- 版本文字门禁：`package.json`、`plugin.json`、`src/version.ts`、中英文 README、CHANGELOG 顶部条目与发布材料统一 `2026.12.58`。
- 构建与检查：`tsc --noEmit`（等价 check）、`pnpm build`、`pnpm run check:bundle`、`pnpm run check:release`、完整测试（隔离 `PLAYWRIGHT_BROWSERS_PATH` 验证仅使用系统 Chrome）、`pnpm run test:mobile`、`ecosystem-reliability`、`node scripts/check-redlines.mjs` 与集市离线预检结果见发版记录。
