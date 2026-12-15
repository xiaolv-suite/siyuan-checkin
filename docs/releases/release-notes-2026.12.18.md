# 小驴打卡 v2026.12.18 发布说明

- 版本：`v2026.12.18`
- 日期：2026-12-15
- 归属：小驴生态统一 CalVer（2026.12.x）
- 变更说明：[docs/v2026.12.18-change-log.md](../v2026.12.18-change-log.md)

## 发布说明

本版为稳定性修复版：修复撤销保存失败与快速二次撤销的 LifeLog 一致性（DK1）；对账补记跨午夜与人脉联动幂等（DK2）；拆分 LifeLog 写入队列（DK3）；偏好合并试点（GH7）；补 3.8 宿主 `degraded38` 加密本限制提示与两条加密本测试（GH6）；同步共享 lv-kit 并补发布溯源、T-1650 基准夹具与雷切退役表面能力协商。没有新增用户功能，未修改用户 Markdown 与本机存储格式。LP5（罗盘）按 ruling 记为 blocked，不在本版。

## 产物

- `package.zip`（dist 打包）
- 大小：1,699,115 bytes
- SHA-256: `365a1b50852f37b2e4c0fd6d259101c4c664e58298b2e4ebe436e29630d8ae8f`

> 口径说明：以上摘要来自本地生产构建产物；Linux CI 全新检出重建的 zip 因文件 mtime/工具链差异哈希可能不同，按仓内既有口径 CI 上只校验 dist 版本并跳过摘要比对（见 `tests/release-assets.test.cjs`）。

## 验证

- 版本文字门禁：`package.json`、`plugin.json`、`src/version.ts`、中英文 README、CHANGELOG 顶部条目与变更说明统一 `2026.12.18`。
- 构建与检查：`pnpm check` 0 error；`pnpm build` 产出 `package.zip`；`pnpm run check:bundle` WARN（gzip 661,219 B > warn 660,000 B，仍低于 ratchet 669,061 B，按既有裁决接受）。
- 发布资产：`pnpm run check:release` 通过（本地非 CI 口径已核对 package.zip SHA-256 与本文件一致；CI 上按既有口径跳过摘要比对）。
- 本版未做 6807 真机点击验证；发布前仍按真机清单复核。
