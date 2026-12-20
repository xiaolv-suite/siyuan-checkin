# 小驴打卡 v2026.12.31 发布说明

- 版本：`v2026.12.31`
- 日期：2026-12-20
- 承接小驴生态统一 CalVer（2026.12.x）
- 变更说明：[docs/v2026.12.31-change-log.md](../v2026.12.31-change-log.md)

## 本版说明

代码审查清单吸收：CI-A-01 分片读取三态化、读失败保留 pending、损坏分片隔离与 manifest 非法结构阻断；KIT-02 快照/DR 脱敏无损化；CI-A-02 冲突副本墓碑归并与副本隔离；CI-A-09 Tier2 收件箱加载合并；CI-A-08 锚点归属单次批量 SQL；CI-B-01 样式限域 `.lc-checkin`；CI-B-03 统一分钟单位判定。不改思源原文 Markdown 与本地存储格式。

## 产物

- `package.zip`（dist 根目录）
- 大小：1729367 bytes（本地 Windows 构建 2026-12-20 实测）
- SHA-256: `3431e006c43a728dcea2425d0216bd050557ad3787ead830312a027e767847f8`（`package.zip.sha256` 与本文件均按本地构建回填）

> 口径说明：以上为本地 Windows 构建实测值；正式发布后以 GitHub Release 实际资产回填 `package.zip.sha256` 与本文件（Linux CI 资产因平台差异哈希可能不同，见 `tests/release-assets.test.cjs`）。

## 验证

- 版本文字门禁：`package.json`、`plugin.json`、`src/version.ts`、中英文 README、CHANGELOG 顶部条目与变更说明统一 `2026.12.31`。
- 构建与检查：`pnpm check`、`pnpm build`、`pnpm run check:bundle`、`pnpm run check:release` 与测试结果见发版记录。
