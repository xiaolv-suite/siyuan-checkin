# 小驴打卡 v2026.12.34 发布说明

- 版本：`v2026.12.34`
- 日期：2026-12-21
- 承接小驴生态统一 CalVer（2026.12.x）
- 变更说明：[docs/v2026.12.34-change-log.md](../v2026.12.34-change-log.md)

## 本版说明

可访问性与字号对比度收口（小驴打卡）：周负荷空态说明与回顾月历冻结标记字号抬升至 12px；普通文本切换 `--lc-checkin-accent-text` / `--lc-checkin-success-text` / `--lc-checkin-danger-text` 对比度文本变体；`tests/ui-theme.test.cjs` 显式解析四套皮肤级联并锁定矩阵断言 2/2 通过。不改共享 kit、JS/gzip 预算、CSS 硬上限（840 KiB）与本地存储格式，不改思源原文 Markdown。

## 产物

- `package.zip`（dist 根目录）
- 大小：1748609 bytes（GitHub Actions Linux 实测，与本地 Windows 快照同字节数；Release id 491277143）
- SHA-256: `04c9ea617fb1f62c4f2c384ba8db6c1ee1704dfdd0530db849897523e665ed4c`（Release 实际资产，`package.zip.sha256` 与本文件均按此回填）

- Release 实际构建（GitHub Actions Linux，v2026.12.34 tag CI，Release id 491277143）：package.zip 1748609 B / SHA-256 `04c9ea617fb1f62c4f2c384ba8db6c1ee1704dfdd0530db849897523e665ed4c`；`package.zip.sha256` 已按 Release 实际资产回填，发行校验以 GitHub Release 实际资产为准（上表为本地 Windows 快照，字节数相同、哈希不同、内容等价）。

> 口径说明：以上为 v2026.12.34 tag CI（Linux）Release 实际资产实测值，已回填 `package.zip.sha256` 与本文件；本地 Windows 构建（2026-12-21，SHA-256 `cad9b08cd8686fd875528d475cd18c3f322c73ae015897ef8803c4a63c745d64`）字节数相同、哈希不同、内容等价；Linux CI/Release 资产字节因平台差异哈希不同，正式发布后以 GitHub Release 实际资产回填 `package.zip.sha256` 与本文件（CI 上只校验 dist 版本并跳过摘要比对，见 `tests/release-assets.test.cjs`）。

## 验证

- 版本文字门禁：`package.json`、`plugin.json`、`src/version.ts`、中英文 README、CHANGELOG 顶部条目与变更说明统一 `2026.12.34`。
- 构建与检查：`pnpm check`、`pnpm build`、`pnpm run check:bundle`、`pnpm run check:release`、`pnpm test`、`tests/ui-theme.test.cjs` 与 CSS 硬预算门禁结果见发版记录。
