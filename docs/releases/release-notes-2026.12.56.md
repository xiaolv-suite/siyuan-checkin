# 小驴打卡 v2026.12.56 发布说明

- 版本：`v2026.12.56`
- 日期：2026-12-29
- 承接小驴生态 CalVer（2026.12.x）
- 变更说明：[docs/v2026.12.56-change-log.md](../v2026.12.56-change-log.md)

## 本版说明

2026.12.56 统一发版之打卡仓：构建期 CSS 产物等价瘦身（`dist/index.css` 859,932 → 837,591 B，-22,341 B；20 组桌面/移动浅深计算样式 0 差异）；F5 农历表 1933/2060 修正（两段共 60 个公历日转农历错一天）；移动快速弹层补本地化 `aria-label` 与浅色移动顶栏日期对比度提升至 >5.6:1。不改用户 Markdown、预算 JSON、lv-kit 与本地存储格式。

## 产物

- `package.zip`（dist 根目录）
- 大小：1777878 bytes（GitHub Release 实际资产，release id 501755269，2026-12-29 发布）
- SHA-256: `24c47fbfd8ac15d05f694bd1c78027931325ad11abf09001326192af891418cd`（`package.zip.sha256` 与本文件均已按 Release 实际资产回填）

> 口径说明：以上为 GitHub Release 实际资产实测值；本地 Windows 构建快照为 1777878 B / SHA-256 `bc9f0cbf347fddf10e2a554de76875629b08fac8cd45f0869428b1ae8be79dc0`（字节数相同、哈希因平台差异不同、内容等价，见 `tests/release-assets.test.cjs`），`package.zip.sha256` 78 B asset digest `96224220f992a7e021cfc9239b1441693e03a5d9001027c46323cadb59bfe6e8`；Release 另附 `dist/index.js` 2217215 B / asset digest `42be690874989a0a972efc424a97a447f79cab16e31a576efa89050230a92618`、`dist/index.css` 837739 B / asset digest `01df3048e3448741c15c86c69008a26793fba7478996368666078b421d8e28c1`、`plugin.json` 1967 B / asset digest `1c63d931b07f09d694bf9c196538245e456985e74204343f2520cf3d334e6ce5` 与 `release-provenance.json` 8320 B / asset digest `123c8a5d4c64012cf89dd47baf6b5aba87da30ce15967cbfdfa3949555053e3a`。

## 验证

- 版本文字门禁：`package.json`、`plugin.json`、`src/version.ts`、中英文 README、CHANGELOG 顶部条目与发布材料统一 `2026.12.56`。
- 构建与检查：`tsc --noEmit`（等价 check）、`pnpm build`、`pnpm run check:bundle`、`CI=true pnpm run check:release`、完整测试、`pnpm run test:mobile` 与 `ecosystem-reliability` 结果见发版记录。
