# 小驴打卡 v2026.12.64 发布说明

- 版本：`v2026.12.64`
- 日期：2026-12-30
- 承接小驴生态 CalVer（2026.12.x）；上一已发布版本为 `v2026.12.62`
- 变更说明：[docs/v2026.12.64-change-log.md](../v2026.12.64-change-log.md)

## 本版说明

`v2026.12.64` 为小驴打卡统一发版：移动端提醒预设胶囊/次级芯片视觉收 30px 并以透明 `::after` 保留 44px 触控热区；同步根仓 `30d1624d`（lv-kit 44px）的罗盘/胶囊/触钮与 `lv-ui` 托管资产（`.lv-kit.lock.json generated=42`），并将旧测试对压缩变量名的硬匹配改为语义断言。`release.yml` 保持 `browser-mode: playwright` + `install-cjk-fonts: true`；不改用户 Markdown、预算 JSON 与本地存储格式；发布后 `package.zip.sha256` 已按 Release 实际资产回写。

## 产物

- 大小：1919240 bytes（GitHub Release 实际资产，release id 503616952，published 2026-12-30T08:12:49Z）
- SHA-256: `e6334b42263642703fc3b2706892577492b534028fcc64184a7f698639d4288f`（`package.zip.sha256` 与本文件均已按 Release 实际资产回填）

> 口径说明：以上为 GitHub Release 实际资产实测值；本地 Windows 构建快照为 1920441 B / SHA-256 `1ca3571bdf01251b95e50c2f78832d5a53732fb8889ea4cf5fca9b632a59b2a0`（字节数差 1201 B，以 Release 为准），`package.zip.sha256` 78 B asset digest `d8d3efc66c3925ff6c878e9756f19bc0a8c1f063c524e67dc7c2f69789f069d2`；Release 另附 `release-provenance.json` 9689 B / SHA-256 `0244c203b722694bbe4bf609bf2dd62279d19ee630b4aa7857e8783f1d81b834`。

## 验证

- 版本文字门禁：`package.json`、`plugin.json`、`src/version.ts`、中英文 README、CHANGELOG 顶部条目与发布材料统一 `2026.12.64`。
- 构建与检查：`pnpm check`、`pnpm build`、`pnpm run check:bundle`、`pnpm run check:release`、完整 `pnpm test`、`pnpm test:mobile`、`node scripts/check-redlines.mjs`、`suite.mjs check-kit checkin`、集市离线预检与 devkit `bazaar-check` 通过；`v2026.12.64` 已由 tag CI 发布 GitHub Release（release id 503616952，published 2026-12-30T08:12:49Z）。
