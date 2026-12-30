# 小驴打卡 v2026.12.62 发布说明

- 版本：`v2026.12.62`
- 日期：2026-12-30
- 承接小驴生态 CalVer（2026.12.x）；上一已发布版本为 `v2026.12.61`
- 变更说明：[docs/v2026.12.62-change-log.md](../v2026.12.62-change-log.md)

## 本版说明

`v2026.12.62` 为小驴打卡 Wave 4 统一发版：专注诊断与 AI 分析缓存迁移至 L0 本机层（IndexedDB/memory 优先、旧 petal 回退与一次性迁移，备份显式读写 L0）；`webpack.config.js` CalVer mtime 改为标准单调公式；修复移动端触摸主操作跳入「跳过」；升级 TypeScript 6.0.3；同步 Wave 4 Stage A0/B lv-kit 42 项 lock（罗盘主区默认都显示/可分标签、记事页紧凑胶囊与 × 修复、移动磁贴 CSS 回归修复、通知配置 `compassMainLayout`）。`release.yml` 保持 `browser-mode: playwright` + `install-cjk-fonts: true`；不改用户 Markdown、预算 JSON 与本地存储格式；发布后 `package.zip.sha256` 已按 Release 实际资产回写。

## 产物

- 大小：1918848 bytes（GitHub Release 实际资产，release id 503386775，published 2026-12-30T03:44:01Z）
- SHA-256: `35b5dc3d09367f7aa7ab2dab47fb5ee761d284bcbe06401e89ff4b97ebef2baf`（`package.zip.sha256` 与本文件均已按 Release 实际资产回填）

> 口径说明：以上为 GitHub Release 实际资产实测值；本地 Windows 构建快照为 1918186 B / SHA-256 `c3682da60676f6308cc2a34a12d78ce057c4dfe4eca5996e02e2ec2a7db72f44`（字节数差 662 B，以 Release 为准），`package.zip.sha256` 78 B asset digest `1aae071d00400e854060bcec4650db86082877797911e2dc009d297fd97fa184`；Release 另附 `release-provenance.json` 9689 B / asset digest `17b328c458276f261095a650ebfb0756866f0c674f90d6210826d63831d3a3a2`。

## 验证

- 版本文字门禁：`package.json`、`plugin.json`、`src/version.ts`、中英文 README、CHANGELOG 顶部条目与发布材料统一 `2026.12.62`。
- 构建与检查：`pnpm check`、`pnpm build`、`pnpm run check:bundle`、`pnpm run check:release`、完整 `pnpm test`、`node scripts/check-redlines.mjs`、`suite.mjs check-kit checkin`、集市离线预检与 devkit `bazaar-check` 通过；`v2026.12.62` 已由 tag CI 发布 GitHub Release（release id 503386775，published 2026-12-30T03:44:01Z）。
