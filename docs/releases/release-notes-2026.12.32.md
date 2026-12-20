# 小驴打卡 v2026.12.32 发布说明

- 版本：`v2026.12.32`
- 日期：2026-12-20
- 承接小驴生态统一 CalVer（2026.12.x）
- 变更说明：[docs/v2026.12.32-change-log.md](../v2026.12.32-change-log.md)

## 本版说明

共享 kit 生命周期与 CI 收口：KIT-01 顶栏收敛精确 8 插件白名单与关闭/最后 owner 恢复；KIT-13 bridge 循环/重入防护与 caller-proof 懒重试；KIT-06 AI 路由策略拒绝降级不中断与 source 感知 `isConfigured`；KIT-07/08 统一 secret-host 单写入口、gate 默认拒绝与 AI 去向预检 source 补齐；KIT-09/10/11/04/05 流式 reader 释放、router/gate/ui-prefs/notice 显式 install 生命周期与旧全局可恢复、notice 监听随 owner 启停、snackbar 先投递后隐藏、外部弹窗收拢默认关闭/压缩块只隐藏不代点与可恢复；本仓 CI-A-04 内核调用统一入口、CI-B-02 features 文案 i18n 键化、CI-A-03 分片增量水合并补齐 CI 红修复与 visual-qa 回归。不改思源原文 Markdown 与本地存储格式。

## 产物

- `package.zip`（dist 根目录）
- 大小：1747110 bytes（GitHub Actions Linux 实测，与本地 Windows 快照同字节数）
- SHA-256: `1360c046e6a7802014fa1580ecbbd09dfc923320c348231e3f8cad4028ff4e4e`（Release 实际资产，`package.zip.sha256` 与本文件均按此回填）

- Release 实际构建（GitHub Actions Linux，v2026.12.32 tag CI）：package.zip 1747110 B / SHA-256 `1360c046e6a7802014fa1580ecbbd09dfc923320c348231e3f8cad4028ff4e4e`；`package.zip.sha256` 已按 Release 实际资产回填，发行校验以 GitHub Release 实际资产为准（上表为本地 Windows 快照，字节数相同、哈希不同、内容等价）。

> 口径说明：以上为 v2026.12.32 tag CI（Linux）Release 实际资产实测值，已回填 `package.zip.sha256` 与本文件；本地 Windows 构建（2026-12-20，SHA-256 `ea2907a5dbc4d65ce073f5cc94e918a2454756fca1e5aa69b6cec5be6ff71031`）字节数相同、哈希不同、内容等价；Linux CI/Release 资产字节因平台差异哈希不同，正式发布后以 GitHub Release 实际资产回填 `package.zip.sha256` 与本文件（CI 上只校验 dist 版本并跳过摘要比对，见 `tests/release-assets.test.cjs`）。

## 验证

- 版本文字门禁：`package.json`、`plugin.json`、`src/version.ts`、中英文 README、CHANGELOG 顶部条目与变更说明统一 `2026.12.32`。
- 构建与检查：`pnpm check`、`pnpm build`、`pnpm run check:bundle`、`pnpm run check:release` 与测试结果见发版记录。
