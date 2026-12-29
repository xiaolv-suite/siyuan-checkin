# 小驴打卡 v2026.12.59 发布说明

- 版本：`v2026.12.59`
- 日期：2026-12-29
- 承接小驴生态 CalVer（2026.12.x）；`v2026.12.57` / `v2026.12.58` tag 保持不动，本版为 Release 工作流热修补发覆盖
- 变更说明：[docs/v2026.12.59-change-log.md](../v2026.12.59-change-log.md)

## 本版说明

`v2026.12.58` 已修齐全部 10 处 `chromium.launch` 漏传 `executablePath`，但 `release.yml` 仍为 `browser-mode: none`，模板跳过 `Install Noto CJK fonts (GH5 browser font parity)`，`tests/topic83-mobile-density.test.cjs` 实测中文卡片高度 61px（要求 64–88px）导致 Release 失败。本版将 `.github/workflows/release.yml` 的 `browser-mode: none` 改为 `browser-mode: playwright` 并补 `install-cjk-fonts: true` 对齐 `ci.yml`/模板，启用 Playwright Chromium 与 Noto CJK 字体安装；不改业务源码、用户 Markdown、预算 JSON 与本地存储格式。

## 产物

- `package.zip`（dist 根目录）
- 大小：1769871 bytes（GitHub Release 实际资产，release id 502254546 / `RE_kwDOVo4uJ84d78vS`，2026-12-29 发布）
- SHA-256: `2a4901df6bfb9a30d46ac4ad16ad2c14660354fd7c188122e11e49a395166abb`（`package.zip.sha256` 与本文件均已按 Release 实际资产回填）

> 口径说明：以上为 GitHub Release 实际资产实测值；本地 Windows 构建快照为 1769871 B / SHA-256 `2ffe85d7cd97dffcafdeed10a1b127a0557f381c8cb9cb13ae2c9bb26ddfcfaa`（字节数相同、哈希因平台差异不同、内容等价，见 `tests/release-assets.test.cjs`），`package.zip.sha256` 78 B asset digest `0a55fb4c24cac3afcc5c1e5b8dbe9ad191a6597c54bf4661da85e60304b75c76`；Release 另附 `dist/index.js` 2132490 B / asset digest `995baab2fa7152cbb2f433983f164a670727f9835b623e0e520a9c8cd3f9266a`、`dist/index.css` 837739 B / asset digest `01df3048e3448741c15c86c69008a26793fba7478996368666078b421d8e28c1`、`plugin.json` 1967 B / asset digest `ee0f034ac160c390aaa0a3e3dceaeb3c98646ae3cadadad489f041aea97f96e2` 与 `release-provenance.json` 8320 B / asset digest `bed30563527134933716aa65aa3bf1baffa215289a408dbfbf34a7ca5aea4694e`。

## 验证

- 版本文字门禁：`package.json`、`plugin.json`、`src/version.ts`、中英文 README、CHANGELOG 顶部条目与发布材料统一 `2026.12.59`。
- 构建与检查：`tsc --noEmit`（等价 check）、`pnpm build`、`pnpm run check:bundle`、`pnpm run check:release`、完整测试、`node scripts/check-redlines.mjs`、集市离线预检；PR CI 与 `release.yml` `workflow_dispatch` dry-run 均须 `success`，dry-run 须确认 `Install Noto CJK fonts` 执行且 `topic83-mobile-density` 通过。
