# 小驴打卡 v2026.12.61 发布说明

- 版本：`v2026.12.61`
- 日期：2026-12-30
- 承接小驴生态 CalVer（2026.12.x）；上一已发布版本为 `v2026.12.60`
- 变更说明：[docs/v2026.12.61-change-log.md](../v2026.12.61-change-log.md)

## 本版说明

`v2026.12.61` 为小驴打卡 Wave 3 统一发版：`dist/index.css` 由 837,739 B 压降至 701,460 B（<740 KB 预算帽），表面样式进入懒加载 chunk 并彻底退役 `--lqNN` 别名；`bindSettings` 2.4K 行迁入 `settings-view.chunk.js`（主包 gzip 507,780 B）；`reminders.ts` 补 `timeZone` 语义（跨午夜/DST 与 snooze 当日语义）；同步 Wave 3 Stage B lv-kit 42 项 lock、`check-redlines.mjs` 与 `important-baseline.json`（`!important 1177/1177`）。`release.yml` 保持 `browser-mode: playwright` + `install-cjk-fonts: true`，不改用户 Markdown、预算 JSON 与本地存储格式；发布后 `package.zip.sha256` 已按 Release 实际资产回写。

## 产物

- 大小：1913708 bytes（GitHub Release 实际资产，release id 503126546，published 2026-12-29T22:41:12Z）
- SHA-256: `df7904505081689faa96a3de559fedd796a4324cda2b4319e4e3205ec9a84b5a`（`package.zip.sha256` 与本文件均已按 Release 实际资产回填）

> 口径说明：以上为 GitHub Release 实际资产实测值；本地 Windows 构建快照为 1913708 B / SHA-256 `cfece6a3cc6ccf304aa361250dd17c6a2a15f65bb7b77a2f124512a963a7a7e6`（字节数相同，以 Release 为准），`package.zip.sha256` 78 B asset digest `1af6dfa5d662e7755aa9cf35ca5435446327087baca8c6ccbea285da24d6ec4d`；Release 另附 `release-provenance.json` 9689 B / asset digest `9553861d64e33cdeb16c5ebed554a9ccff25360bd6770ff4d4d50f1f80923be8`。

## 验证

- 版本文字门禁：`package.json`、`plugin.json`、`src/version.ts`、中英文 README、CHANGELOG 顶部条目与发布材料统一 `2026.12.61`。
- 构建与检查：`pnpm check`、`pnpm build`、`pnpm run check:bundle`、`pnpm run check:release`、完整 `pnpm test`、`node scripts/check-redlines.mjs`、`suite.mjs check-kit checkin`、集市离线预检与 devkit `bazaar-check` 通过；`v2026.12.61` 已由 tag CI 发布 GitHub Release（release id 503126546，published 2026-12-29T22:41:12Z）。
