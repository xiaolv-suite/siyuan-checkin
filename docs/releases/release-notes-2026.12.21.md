# 小驴打卡 v2026.12.21 发布说明

- 版本：`v2026.12.21`
- 日期：2026-12-17
- 归属：小驴生态统一 CalVer（2026.12.x）
- 变更说明：[docs/v2026.12.21-change-log.md](../v2026.12.21-change-log.md)

## 发布说明

本版以共享 lv-kit 底座同步为主：修复 `lvConfirm` 键盘安全（危险确认初始焦点在取消，取消/关闭/弹窗外 Enter 不确认，Esc 取消）；「完成全部今日待办」改用诚实口径与真实回执；补齐通知来源筛选与清空已读、搜索接力与查询词恢复、速记入口改名分流、设置 9 分区与移动端去重、恢复校验/导出失败清单/恢复结果面板、AI 诚实文案与清除 Key、块助手多候选/冲突处理与 Alt+B 改绑；落地治理门禁与全产物基线。不新增打卡业务功能，不改思源原文 Markdown 与本地存储格式；8 仓业务 UX 留下一版。

## 产物

- `package.zip`（dist 打包）
- 大小：1725041 bytes
- SHA-256: `a041823445d595a04711f203a459ce36ec93754361d71ec3d47df7e491928e1a`

> 口径说明：以上摘要来自本次本地生产构建产物；本地 zip 因文件 mtime/工具链差异哈希与 Linux CI 重建产物可能不同，按仓内既有口径 CI 上只校验 dist 版本并跳过摘要比对（见 `tests/release-assets.test.cjs`）。

## 验证

- 版本文字门禁：`package.json`、`plugin.json`、`src/version.ts`、中英文 README、CHANGELOG 顶部条目与变更说明统一 `2026.12.21`。
- 构建与检查：`pnpm check`、`pnpm build`、`pnpm run check:bundle`、`pnpm run check:release` 与测试结果见发版记录（本地非 CI 口径已回填 package.zip SHA-256）。
- 发布资产：正式 tag CI Release 的 `package.zip` 实测字节数与 SHA-256 以 Release 资产为准并回写 `package.zip.sha256`；本地生产构建 zip 与 Linux Release 产物字节可能不同，按既有口径 CI 上跳过摘要比对。
