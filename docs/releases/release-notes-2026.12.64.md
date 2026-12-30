# 小驴打卡 v2026.12.64 发布说明

- 版本：`v2026.12.64`
- 日期：2026-12-30
- 承接小驴生态 CalVer（2026.12.x）；上一已发布版本为 `v2026.12.62`
- 变更说明：[docs/v2026.12.64-change-log.md](../v2026.12.64-change-log.md)

## 本版说明

`v2026.12.64` 为小驴打卡统一发版：移动端提醒预设胶囊/次级芯片视觉收 30px 并以透明 `::after` 保留 44px 触控热区；同步根仓 `30d1624d`（lv-kit 44px）的罗盘/胶囊/触钮与 `lv-ui` 托管资产（`.lv-kit.lock.json generated=42`），并将旧测试对压缩变量名的硬匹配改为语义断言。`release.yml` 保持 `browser-mode: playwright` + `install-cjk-fonts: true`；不改用户 Markdown、预算 JSON、本地存储格式与 tracked `package.zip.sha256`。

## 产物

- `package.zip`（dist 根目录）与 `package.zip.sha256` sidecar；大小与 SHA-256 以 GitHub Release 实际资产 / `package.zip.sha256` 为准（发布说明不写死 Windows 构建散列）。

## 验证

- 版本文字门禁：`package.json`、`plugin.json`、`src/version.ts`、中英文 README、CHANGELOG 顶部条目与发布材料统一 `2026.12.64`。
- 构建与检查：`pnpm check`、`pnpm build`、`pnpm run check:bundle`、`pnpm run check:release`、完整 `pnpm test`、`pnpm test:mobile`、`node scripts/check-redlines.mjs`、`suite.mjs check-kit checkin`、集市离线预检与 devkit `bazaar-check` 通过；PR CI 全绿后另行申请 `v2026.12.64` 打标授权。
