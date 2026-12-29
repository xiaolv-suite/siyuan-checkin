# 小驴打卡 v2026.12.59 发布说明

- 版本：`v2026.12.59`
- 日期：2026-12-29
- 承接小驴生态 CalVer（2026.12.x）；`v2026.12.57` / `v2026.12.58` tag 保持不动，本版为 Release 工作流热修补发覆盖
- 变更说明：[docs/v2026.12.59-change-log.md](../v2026.12.59-change-log.md)

## 本版说明

`v2026.12.58` 已修齐全部 10 处 `chromium.launch` 漏传 `executablePath`，但 `release.yml` 仍为 `browser-mode: none`，模板跳过 `Install Noto CJK fonts (GH5 browser font parity)`，`tests/topic83-mobile-density.test.cjs` 实测中文卡片高度 61px（要求 64–88px）导致 Release 失败。本版将 `.github/workflows/release.yml` 的 `browser-mode: none` 改为 `browser-mode: playwright` 并补 `install-cjk-fonts: true` 对齐 `ci.yml`/模板，启用 Playwright Chromium 与 Noto CJK 字体安装；不改业务源码、用户 Markdown、预算 JSON 与本地存储格式。

## 产物

- `package.zip`（dist 根目录）
- 大小：以 GitHub Release 实际资产为准
- SHA-256：以 GitHub Release 实际资产及其 `package.zip.sha256` 侧车为准（本文件不写死 Windows 构建散列，发版后按 `v2026.12.59` tag CI Release 实际资产回写）

## 验证

- 版本文字门禁：`package.json`、`plugin.json`、`src/version.ts`、中英文 README、CHANGELOG 顶部条目与发布材料统一 `2026.12.59`。
- 构建与检查：`tsc --noEmit`（等价 check）、`pnpm build`、`pnpm run check:bundle`、`pnpm run check:release`、完整测试、`node scripts/check-redlines.mjs`、集市离线预检；PR CI 与 `release.yml` `workflow_dispatch` dry-run 均须 `success`，dry-run 须确认 `Install Noto CJK fonts` 执行且 `topic83-mobile-density` 通过。
