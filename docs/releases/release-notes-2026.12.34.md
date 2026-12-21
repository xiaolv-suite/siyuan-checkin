# 小驴打卡 v2026.12.34 发布说明

- 版本：`v2026.12.34`
- 日期：2026-12-21
- 承接小驴生态统一 CalVer（2026.12.x）
- 变更说明：[docs/v2026.12.34-change-log.md](../v2026.12.34-change-log.md)

## 本版说明

可访问性与字号对比度收口（小驴打卡）：周负荷空态说明与回顾月历冻结标记字号抬升至 12px；普通文本切换 `--lc-checkin-accent-text` / `--lc-checkin-success-text` / `--lc-checkin-danger-text` 对比度文本变体；`tests/ui-theme.test.cjs` 显式解析四套皮肤级联并锁定矩阵断言 2/2 通过。不改共享 kit、JS/gzip 预算、CSS 硬上限（840 KiB）与本地存储格式，不改思源原文 Markdown。

## 产物

- `package.zip`（dist 根目录）
- 大小：1748609 bytes（本地 Windows 构建 2026-12-21 实测）
- SHA-256: `cad9b08cd8686fd875528d475cd18c3f322c73ae015897ef8803c4a63c745d64`（`package.zip.sha256` 与本文件均按本地构建回填）

> 口径说明：以上为本地 Windows 构建实测值；正式发布后以 GitHub Release 实际资产回填 `package.zip.sha256` 与本文件（Linux CI 资产因平台差异哈希可能不同，见 `tests/release-assets.test.cjs`）。

## 验证

- 版本文字门禁：`package.json`、`plugin.json`、`src/version.ts`、中英文 README、CHANGELOG 顶部条目与变更说明统一 `2026.12.34`。
- 构建与检查：`pnpm check`、`pnpm build`、`pnpm run check:bundle`、`pnpm run check:release`、`pnpm test`、`tests/ui-theme.test.cjs` 与 CSS 硬预算门禁结果见发版记录。
