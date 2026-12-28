# 小驴打卡 v2026.12.54 发布说明

- 版本：`v2026.12.54`
- 日期：2026-12-28
- 承接小驴生态 CalVer（2026.12.x）
- 变更说明：[docs/v2026.12.54-change-log.md](../v2026.12.54-change-log.md)

## 本版说明

2026.12.54 统一发版之打卡仓：回顾日历选中日期旁新增 44×44「补卡」直达按钮，点击预选当日可补项目并展开既有批量补记预览，复用补卡/批量补卡/矩阵/撤销链路，单击日期仍只选中日期；适配 siyuan 1.3.0 的 FormData 类型与 openTab 可空返回类型。不改用户 Markdown、预算 JSON 与本地存储格式。

## 产物

- `package.zip`（dist 根目录）
- 大小：待本地构建回填
- SHA-256: 待本地构建回填（`package.zip.sha256` 与本文件将在本地构建后回填；正式发布后按 `v2026.12.54` tag CI Release 实际资产回写）

## 验证

- 版本文字门禁：`package.json`、`plugin.json`、`src/version.ts`、中英文 README、CHANGELOG 顶部条目与发布材料统一 `2026.12.54`。
- 构建与检查：`tsc --noEmit`（等价 check）、`pnpm build`、`pnpm run check:bundle`、`CI=true pnpm run check:release`、完整测试、`pnpm run test:mobile` 与 `ecosystem-reliability` 结果见发版记录。
