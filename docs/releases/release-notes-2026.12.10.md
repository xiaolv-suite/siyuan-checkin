# 小驴打卡 v2026.12.10 Release Notes

- **插件**：`siyuan-checkin`（小驴打卡）
- **版本**：`2026.12.10`
- **发布日期**：2026-12-09
- **基线提交**：`0dde6dbe`（`chore(release): refresh 2026.12.10 package checksum`）
- **最低思源版本**：`3.8.4`
- **发布包**：`package.zip`（1,631,170 bytes）
- **SHA-256**：`fdb09e326125c527505dc539f1dccd6855549755f4932eafac694d0da6193e5f`

## 本版要点

1. **附件上传失败保留**：失败附件留在待传队列并记录失败数，回执按成功数统计，只有全部成功才清空。
2. **全部已读跨日不回弹**：历史装载按 id 去重并合并 `read` 状态，重启后已读通知不再恢复为未读。
3. **移动端备份可取回**：联合备份写入资源库 `/data/assets`，并提供复制备份 JSON 的出口，不再只落 `/temp`。

## 发布资产

- `index.js` / `index.css` / `plugin.json`
- 动态分包：`archived-view.chunk.js`、`editor-view.chunk.js`、`occasions-view.chunk.js`、`review-view.chunk.js`、`settings-view.chunk.js`、`source-sandbox.chunk.js`、`weread-adapter.chunk.js`、`yeguif-adapter.chunk.js`
- 共享底座：`lv-kit-ai-hub.js`、`lv-kit-ba-store.js`、`lv-kit-compass.js`、`lv-kit-compass-dock.js`、`lv-kit-reconcile.js`、`lv-kit-vault.js`
- 文档与图标：`README.md`、`README_en.md`、`LICENSE.txt`、`icon.png`、`preview.png`、`lv-sponsor-card.png`

## 校验与回滚

- 发布前运行 `node scripts/export-release-manifest.cjs` 生成 `.artifacts/release-manifest.json`，再由 `node tests/release-assets.test.cjs` 核对 `dist/` 与 `package.zip` 的字节数、SHA-256 与版本一致性。
- 回滚：以本文件 SHA-256 校验上一版 `package.zip`，按 `docs/release-rollback.md` 执行；回滚前先用 `.artifacts/release-manifest.json` 确认目标资产。
- 逐版变更（含 12.5–12.9 补录）见 `docs/v2026.12.10-change-log.md`。
