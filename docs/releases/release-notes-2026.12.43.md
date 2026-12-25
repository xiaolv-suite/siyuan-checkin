# 小驴打卡 v2026.12.43 发布说明

- 版本：`v2026.12.43`
- 日期：2026-12-25
- 承接小驴生态统一 CalVer（2026.12.x）
- 变更说明：[docs/v2026.12.43-change-log.md](../v2026.12.43-change-log.md)

## 本版说明

2026.12.43 第一波核心流程打磨之打卡仓：打卡成功回执撤销窗口由 2.6 秒延至 6 秒并支持悬停/聚焦暂停；补签改昨天/前天快捷按钮与原生日期选择器；更多→设置去掉 3 秒轮询改为渲染后一次定位；自定义页签接入思源 3.9.1 原生前进/后退恢复页面与滚动位置；不改用户 Markdown、预算 JSON、门禁测试与本地存储格式。

## 产物

- `package.zip`（dist 根目录）
- 大小：1756068 bytes（GitHub Release 实际资产，release id 496885678，2026-12-25 发布）
- SHA-256: `91a69cafea490d426db7d839cd150b4e8810fad48620072cd7dc5566c69f5643`（`package.zip.sha256` 与本文件均已按 Release 实际资产回填）

> 口径说明：以上为 GitHub Release 实际资产实测值；本地 Windows 构建快照为 1756068 B / SHA-256 `4c73757b7b3819981329716ecef0f7d289497779251b033ae8bba9109cedc256`（本地 Windows 字节数一致、哈希因平台差异不同、内容等价，见 `tests/release-assets.test.cjs`），`package.zip.sha256` 78 B asset digest `ca73184d6dff557aec7289c179a29aba9c18a1ff2ba49a9275be8b8e495089d9`，Release 另附 `release-provenance.json` 8077 B / asset digest `487ab714db71f58790b8ea747ed5e3f82229d4cdc67e77f98fa2e31b113f120c`；发行校验以 GitHub Release 实际资产与 tracked `package.zip.sha256` 为准。

## 验证

- 版本文字门禁：`package.json`、`plugin.json`、`src/version.ts`、中英文 README、CHANGELOG 顶部条目与变更说明统一 `2026.12.43`。
- 构建与检查：`tsc --noEmit`（等价 check）、`pnpm build`、`pnpm run check:bundle`、`pnpm run check:release`、全量测试结果见发版记录。
