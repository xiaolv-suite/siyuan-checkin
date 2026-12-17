# 小驴打卡 v2026.12.21 发布说明

- 版本：`v2026.12.21`
- 日期：2026-12-17
- 归属：小驴生态统一 CalVer（2026.12.x）
- 变更说明：[docs/v2026.12.21-change-log.md](../v2026.12.21-change-log.md)

## 发布说明

本版含共享 lv-kit 底座同步（P0 确认框键盘安全与「完成全部今日待办」诚实口径/回执；通知/搜索/速记/设置 9 分区/恢复校验与结果面板/AI 诚实文案与清除 Key；块助手多候选与冲突处理/Alt+B 改绑；治理门禁与全产物基线）：修复 `lvConfirm` 键盘安全（危险确认初始焦点在取消，取消/关闭/弹窗外 Enter 不确认，Esc 取消）；「完成全部今日待办」改用诚实口径与真实回执；补齐通知来源筛选与清空已读、搜索接力与查询词恢复、速记入口改名分流、设置 9 分区与移动端去重、恢复校验/导出失败清单/恢复结果面板、AI 诚实文案与清除 Key、块助手多候选/冲突处理与 Alt+B 改绑；落地治理门禁与全产物基线。同时包含打卡同步 churn 修复（checkin-store-backup 同内容跳过、10 分钟节流并只保留最近 1 份 restore point，破坏性操作强制保留；checkin-bypass-pending 空载荷不写盘）与手机首页 UI 修复（顶栏进度胶囊布局、救赎补卡卡、移动底栏 16px 安全区与 FAB 垫高）；不改思源原文 Markdown 与本地存储格式。

## 产物

- `package.zip`（dist 打包）
- 大小：1726582 bytes
- SHA-256: `ee79ebde2d6c4606d550e62d89c2c3f2a53741a44aa73a4e8ac31c2a8919a48a`

> 口径说明：以上摘要来自 `v2026.12.21` tag CI（Linux）实际 Release 产物；本地生产构建 zip 因文件 mtime/工具链差异哈希不同，按仓内既有口径 CI 上只校验 dist 版本并跳过摘要比对（见 `tests/release-assets.test.cjs`）。

## 验证

- 版本文字门禁：`package.json`、`plugin.json`、`src/version.ts`、中英文 README、CHANGELOG 顶部条目与变更说明统一 `2026.12.21`。
- 构建与检查：`pnpm check`、`pnpm build`、`pnpm run check:bundle`、`pnpm run check:release` 与测试结果见发版记录（已按 `v2026.12.21` Release 实际资产回填 package.zip SHA-256）。
- 发布资产：`v2026.12.21` tag CI Release 的 `package.zip` 实测字节数与 SHA-256 与本文件一致，并已回写 `package.zip.sha256`；本地生产构建 zip 与 Release 产物字节不同，按既有口径 CI 上跳过摘要比对。
