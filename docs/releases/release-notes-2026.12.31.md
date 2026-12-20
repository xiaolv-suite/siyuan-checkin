# 小驴打卡 v2026.12.31 发布说明

- 版本：`v2026.12.31`
- 日期：2026-12-20
- 承接小驴生态统一 CalVer（2026.12.x）
- 变更说明：[docs/v2026.12.31-change-log.md](../v2026.12.31-change-log.md)

## 本版说明

代码审查清单吸收：CI-A-01 分片读取三态化、读失败保留 pending、损坏分片隔离与 manifest 非法结构阻断；KIT-02 快照/DR 脱敏无损化；CI-A-02 冲突副本墓碑归并与副本隔离；CI-A-09 Tier2 收件箱加载合并；CI-A-08 锚点归属单次批量 SQL；CI-B-01 样式限域 `.lc-checkin`；CI-B-03 统一分钟单位判定。不改思源原文 Markdown 与本地存储格式。

## 产物

- `package.zip`（dist 根目录）
- 大小：1729367 bytes（GitHub Actions Linux 实测，与本地 Windows 快照同字节数）
- SHA-256: `3be9a180078c03dea446a1faf8859fbfe3afdce879f672b87f5179311a5ac484`（Release 实际资产，`package.zip.sha256` 与本文件均按此回填）

- Release 实际构建（GitHub Actions Linux，v2026.12.31 tag CI）：package.zip 1729367 B / SHA-256 `3be9a180078c03dea446a1faf8859fbfe3afdce879f672b87f5179311a5ac484`；`package.zip.sha256` 已按 Release 实际资产回填，发行校验以 GitHub Release 实际资产为准（上表为本地 Windows 快照，字节数相同、哈希不同、内容等价）。

> 口径说明：以上为 v2026.12.31 tag CI（Linux）Release 实际资产实测值，已回填 `package.zip.sha256` 与本文件；本地 Windows 构建（2026-12-20，SHA-256 `3431e006c43a728dcea2425d0216bd050557ad3787ead830312a027e767847f8`）字节数相同、哈希不同、内容等价；Linux CI/Release 资产字节因平台差异哈希不同，正式发布后以 GitHub Release 实际资产回填 `package.zip.sha256` 与本文件（CI 上只校验 dist 版本并跳过摘要比对，见 `tests/release-assets.test.cjs`）。

## 验证

- 版本文字门禁：`package.json`、`plugin.json`、`src/version.ts`、中英文 README、CHANGELOG 顶部条目与变更说明统一 `2026.12.31`。
- 构建与检查：`pnpm check`、`pnpm build`、`pnpm run check:bundle`、`pnpm run check:release` 与测试结果见发版记录。
