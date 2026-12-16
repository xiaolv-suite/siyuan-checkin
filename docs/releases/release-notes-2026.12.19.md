# 小驴打卡 v2026.12.19 发布说明

- 版本：`v2026.12.19`
- 日期：2026-12-16
- 归属：小驴生态统一 CalVer（2026.12.x）
- 变更说明：[docs/v2026.12.19-change-log.md](../v2026.12.19-change-log.md)

## 发布说明

本版聚焦高频体验与稳定性：重要日子移动端紧凑卡片 2.0（卡片 266→164px、悬浮操作按钮不遮表单）与关闭态全局类残留清理；修复存储锁授予后超时竞态（M-10）、异步入口页签落页（M-19）、ICS 反转义/去重键、模板校验与替换保留、连续天数修复计数索引；今日首屏压缩与「已完成 / 应做」口径文案，移动端标签与环进度字号提升至 12px；同步共享 lv-kit 罗盘 D4（快捷栏更名/二次确认、通知条数/清空确认、搜索范围与截断说明）。不改思源原文 Markdown 与本地存储格式。LP5（罗盘）按 ruling 记为 blocked，不在本版。

## 产物

- `package.zip`（dist 打包）
- 大小：1,708,231 bytes
- SHA-256: `ab47c3e323bc93b0ebe0bdae23e682cadeb1d18ebaace6698a1294d0ef1c6a42`

> 口径说明：以上摘要来自本地生产构建产物；Linux CI 全新检出重建的 zip 因文件 mtime/工具链差异哈希可能不同，按仓内既有口径 CI 上只校验 dist 版本并跳过摘要比对（见 `tests/release-assets.test.cjs`）。正式 Release 以 tag CI 实际产物为准，发布后按既有流程回写 sidecar 与摘要。

## 验证

- 版本文字门禁：`package.json`、`plugin.json`、`src/version.ts`、中英文 README、CHANGELOG 顶部条目与变更说明统一 `2026.12.19`。
- 构建与检查：`pnpm check` 0 error；`pnpm build` 产出 `package.zip`；`pnpm run check:bundle` WARN（本地 gzip 662,752 B > warn 660,000 B，仍低于 ratchet 669,061 B，按既有裁决接受）。
- 发布资产：`pnpm run check:release` 通过（本地非 CI 口径已核对 package.zip SHA-256 与本文件一致；CI 上按既有口径跳过摘要比对）。
- 本版未做 6807 真机点击验证；发布前仍按真机清单复核。
