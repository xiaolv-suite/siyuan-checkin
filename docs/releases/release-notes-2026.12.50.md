# 小驴打卡 v2026.12.50 发布说明

- 版本：`v2026.12.50`
- 日期：2026-12-27
- 承接小驴生态 CalVer（2026.12.x）
- 变更说明：[docs/v2026.12.50-change-log.md](../v2026.12.50-change-log.md)

## 本版说明

2026.12.50 第 2 档发版之打卡仓：清零剩余 22 处裸中文并补齐双语词条；在隔离 SiYuan 3.9.1 真核完成「非首卡主 CTA」5 卡夹具 4 条件走查并关闭 12.22 验证债（同步复核 C-01..C-04）；修复 390×844 移动端底部撤销提示条被底栏导航遮挡；不改功能逻辑、用户 Markdown、预算 JSON 或本地存储格式。

## 产物

- `package.zip`（dist 根目录）
- 大小：1757382 bytes（GitHub Release 实际资产，release id 499498378，2026-12-27 发布）
- SHA-256: `743570111fe2be825df08e9ecb55756c501dacd50c78aaf0d14097ac88164fac`（`package.zip.sha256` 与本文件均已按 Release 实际资产回填）

> 口径说明：以上为 GitHub Release 实际资产实测值；本地 Windows 构建快照为 1757420 B / SHA-256 `d43b05e0551324952edcf87cb10cddcd68132189c47989cadcc77a4510189f12`（本地 Windows 字节数不同、哈希因平台差异不同、内容等价，见 `tests/release-assets.test.cjs`），`package.zip.sha256` 78 B asset digest `f64f5cdf827c8999d5c91530ad6c8925ae128ee22e19c847c41c749a3ce174bf`；Release 另附 `dist/index.js` 2213528 B、`dist/index.css` 857435 B、`plugin.json` 1906 B 与 `release-provenance.json` 8077 B / asset digest `c3b0d5fbaf381874f268ef05a066230e5588fe9830b99227ade765042f4ec43b`。

## 验证

- 版本文字门禁：`package.json`、`plugin.json`、`src/version.ts`、中英文 README、CHANGELOG 顶部条目与变更说明统一 `2026.12.50`。
- 构建与检查：`tsc --noEmit`（等价 check）、`pnpm build`、`pnpm run check:bundle`、`CI=true pnpm run check:release`、全量测试结果见发版记录。
