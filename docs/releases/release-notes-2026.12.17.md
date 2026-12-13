# 小驴打卡 v2026.12.17 发布说明

- 版本：`v2026.12.17`
- 日期：2026-12-14
- 归属：小驴生态统一 CalVer（8 仓同版）
- 变更说明：[docs/v2026.12.17-change-log.md](../v2026.12.17-change-log.md)

## 发布说明

本版为稳定性与兼容收口版：EN-wire 接入、移动端/i18n 兼容、OPT-02 数据一致性收口；修复上下文菜单 Esc。没有新增用户功能，未修改用户 Markdown 与本机存储格式。

## 产物

- `package.zip`（dist 打包）
- 大小：1,686,748 bytes
- SHA-256: `5718ea97294e591cafe30111165d915652f26894ce22622f67752128b87b4cee`

## 验证

- 版本文字门禁：`package.json`、`plugin.json`、`src/version.ts`、中英文 README、CHANGELOG 顶部条目与变更说明统一 `2026.12.17`。
- 构建与检查：`pnpm check` 0 error；`pnpm build` 产出 `package.zip`；`pnpm run check:bundle` PASS（gzip 658,528 / warn 660,000 / hard 700,000）。
- 发布资产：`pnpm run check:release`（CI=true 口径）通过，SHA-256 与本文件一致。
- 本版未做 6807 真机点击验证；发布前仍按真机清单复核。
