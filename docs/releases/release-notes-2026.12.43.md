# 小驴打卡 v2026.12.43 发布说明

- 版本：`v2026.12.43`
- 日期：2026-12-25
- 承接小驴生态统一 CalVer（2026.12.x）
- 变更说明：[docs/v2026.12.43-change-log.md](../v2026.12.43-change-log.md)

## 本版说明

2026.12.43 第一波核心流程打磨之打卡仓：打卡成功回执撤销窗口由 2.6 秒延至 6 秒并支持悬停/聚焦暂停；补签改昨天/前天快捷按钮与原生日期选择器；更多→设置去掉 3 秒轮询改为渲染后一次定位；自定义页签接入思源 3.9.1 原生前进/后退恢复页面与滚动位置；不改用户 Markdown、预算 JSON、门禁测试与本地存储格式。

## 产物

- `package.zip`（dist 根目录）
- 大小：1756068 bytes（本地 Windows 构建 2026-12-25 实测）
- SHA-256: `4c73757b7b3819981329716ecef0f7d289497779251b033ae8bba9109cedc256`（`package.zip.sha256` 与本文件均按本地构建回填）

> 口径说明：以上为本地 Windows 构建实测值；正式发布后以 GitHub Release 实际资产回填 `package.zip.sha256` 与本文件（Linux CI 资产因平台差异哈希可能不同，见 `tests/release-assets.test.cjs`）。

## 验证

- 版本文字门禁：`package.json`、`plugin.json`、`src/version.ts`、中英文 README、CHANGELOG 顶部条目与变更说明统一 `2026.12.43`。
- 构建与检查：`tsc --noEmit`（等价 check）、`pnpm build`、`pnpm run check:bundle`、`pnpm run check:release`、全量测试结果见发版记录。
