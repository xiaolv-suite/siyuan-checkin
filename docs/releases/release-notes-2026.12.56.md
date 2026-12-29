# 小驴打卡 v2026.12.56 发布说明

- 版本：`v2026.12.56`
- 日期：2026-12-29
- 承接小驴生态 CalVer（2026.12.x）
- 变更说明：[docs/v2026.12.56-change-log.md](../v2026.12.56-change-log.md)

## 本版说明

2026.12.56 统一发版之打卡仓：构建期 CSS 产物等价瘦身（`dist/index.css` 859,932 → 837,591 B，-22,341 B；20 组桌面/移动浅深计算样式 0 差异）；F5 农历表 1933/2060 修正（两段共 60 个公历日转农历错一天）；移动快速弹层补本地化 `aria-label` 与浅色移动顶栏日期对比度提升至 >5.6:1。不改用户 Markdown、预算 JSON、lv-kit 与本地存储格式。

## 产物

- `package.zip`（dist 根目录）
- 大小：1777878 bytes（本地 Windows 构建 2026-12-29 实测；最终以 `v2026.12.56` tag CI Linux Release 实际资产为准）
- SHA-256: `bc9f0cbf347fddf10e2a554de76875629b08fac8cd45f0869428b1ae8be79dc0`（本地 Windows 构建实测，与本地 `package.zip` 一致；`package.zip.sha256` 已按本地构建回填，正式发布后按 `v2026.12.56` tag CI Release 实际资产回写）

> 口径说明：以上为本地 Windows 构建实测值；正式发布后以 GitHub Release 实际资产回填 `package.zip.sha256` 与本文件（Linux CI 资产因平台差异哈希可能不同，见 `tests/release-assets.test.cjs`）。

## 验证

- 版本文字门禁：`package.json`、`plugin.json`、`src/version.ts`、中英文 README、CHANGELOG 顶部条目与发布材料统一 `2026.12.56`。
- 构建与检查：`tsc --noEmit`（等价 check）、`pnpm build`、`pnpm run check:bundle`、`CI=true pnpm run check:release`、完整测试、`pnpm run test:mobile` 与 `ecosystem-reliability` 结果见发版记录。
