# 小驴打卡 v2026.12.13 发布说明

- 版本：`v2026.12.13`
- 日期：2026-12-11
- 渠道：小驴生态统一 CalVer，8 款插件同步
- 变更说明：[docs/v2026.12.13-change-log.md](../v2026.12.13-change-log.md)

## 本版说明

本版为统一版本号与生态同步，本仓无功能改动；功能承接 `2026.12.12`。未修改业务行为、用户 Markdown 或数据结构。

## 产物

- `package.zip`（dist 打包）
- 大小：1,644,170 B
- SHA-256: `c3deb1bde16b40e7ecf0ebc2fa693cb8c28e2e0de999dc74d08550bacbddcd40`

## 验证

- `pnpm check` 0 error；`pnpm build` 2026.12.13 成功产出 `package.zip`。
- `pnpm test` 退出码 0，全链路测试 0 失败；`pnpm run check:release` 通过，release-assets 校验通过。
- 版本文档（中英文 README、`src/version.ts`、CHANGELOG 顶部条目、变更说明）已统一 `2026.12.13`。
