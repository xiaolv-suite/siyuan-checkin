# 小驴打卡 v2026.12.54 发布说明

- 版本：`v2026.12.54`
- 日期：2026-12-28
- 承接小驴生态 CalVer（2026.12.x）
- 变更说明：[docs/v2026.12.54-change-log.md](../v2026.12.54-change-log.md)

## 本版说明

2026.12.54 统一发版之打卡仓：回顾日历选中日期旁新增 44×44「补卡」直达按钮，点击预选当日可补项目并展开既有批量补记预览，复用补卡/批量补卡/矩阵/撤销链路，单击日期仍只选中日期；适配 siyuan 1.3.0 的 FormData 类型与 openTab 可空返回类型。不改用户 Markdown、预算 JSON 与本地存储格式。

## 产物

- `package.zip`（dist 根目录）
- 大小：1778362 bytes（GitHub Release 实际资产，release id 501168674，2026-12-28 发布）
- SHA-256: `af500bb7e6f3552f1e2941e1459379c3c6563922410c190184d0f40e955028c1`（`package.zip.sha256` 与本文件均已按 Release 实际资产回填）

> 口径说明：以上为 GitHub Release 实际资产实测值；本地 Windows 构建快照为 1778362 B / SHA-256 `e48d9b6225ed09e549931f364b326d026fc3742bb1204af6d18d9e91ad3e62a9`（字节数相同、哈希因平台差异不同、内容等价，见 `tests/release-assets.test.cjs`），`package.zip.sha256` 78 B asset digest `90637e6fdf7f770d813a163c4367e7f85b338d6ddc643b28c8a54816d65fe678`；Release 另附 `dist/index.js` 2216933 B / asset digest `e9ddd72f62c29c79f1cd4c6ba2920c9257aa4517bff66c0fc3dd65b366128eb2`、`dist/index.css` 859932 B / asset digest `9902e925015383538112eaf4b80a2483733b0a8ea771789e7d2fc07363e6d5cf`、`plugin.json` 1967 B / asset digest `e8d42aeabe300d1fe1024b040df2269e578958ff615a26501e646c2def937182` 与 `release-provenance.json` 8320 B / asset digest `c7eb76fd5ae992f0b4df8ea50a8ba513c02687d33a929f380a380c39886311c3`。

## 验证

- 版本文字门禁：`package.json`、`plugin.json`、`src/version.ts`、中英文 README、CHANGELOG 顶部条目与发布材料统一 `2026.12.54`。
- 构建与检查：`tsc --noEmit`（等价 check）、`pnpm build`、`pnpm run check:bundle`、`CI=true pnpm run check:release`、完整测试、`pnpm run test:mobile` 与 `ecosystem-reliability` 结果见发版记录。
