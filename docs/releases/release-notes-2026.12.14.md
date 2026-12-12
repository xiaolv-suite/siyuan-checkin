# 小驴打卡 v2026.12.14 发布说明

- 版本：`v2026.12.14`
- 日期：2026-12-11
- 渠道：小驴生态统一 CalVer，8 款插件同步
- 变更说明：[docs/v2026.12.14-change-log.md](../v2026.12.14-change-log.md)

## 本版说明

本版为 Wave 1 功能版：上限类习惯区分「暂时守住 / 已结算」、新增 v5 撤销桥、3.9 加密本准入覆盖全部写入入口，并复用生态共享 AI 路由。未修改用户 Markdown 与本地存储格式。

## 产物

- `package.zip`（dist 打包）
- 大小：1,649,419 bytes
- SHA-256: `6883f6ab687f0f7ae115f6e1ae56f2f7d6e7c040cc80e847f4b1fd8a322a99ec`

## 验证

- 版本文字门禁：`package.json`、`plugin.json`、`src/version.ts`、中英文 README、CHANGELOG 顶部条目与变更说明已统一 `2026.12.14`。
- 构建后已补：`pnpm check` 0 error；`pnpm test` 全绿；`pnpm build` 产出 `package.zip`；`pnpm run check:release` 通过且 SHA-256 与本文件一致。
- 本版已在 6807 评审环境完成功能/边界/回归走查与四项定向复验（人脉撤销桥、考试 V2 背诵回写、加密本今日日记、闪卡回执定时器），结果全绿。
