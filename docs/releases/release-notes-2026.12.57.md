# 小驴打卡 v2026.12.57 发布说明

- 版本：`v2026.12.57`
- 日期：2026-12-29
- 承接小驴生态 CalVer（2026.12.x）
- 变更说明：[docs/v2026.12.57-change-log.md](../v2026.12.57-change-log.md)

## 本版说明

2026.12.57 统一发版之打卡仓：主测试切换为动态清单并纳回孤儿测试；清除 `model.ts` / `occasions.ts` 的 `eval` / `new Function` 动态代码，收口安全存储与高危空 catch，同步 lv-kit 2026.12.57 与 `check-redlines` 门禁。不改用户 Markdown、预算 JSON 与本地存储格式。

## 产物

- `package.zip`（dist 根目录）
- 大小：以 GitHub Release 实际资产为准
- SHA-256：以 GitHub Release 实际资产及其 `package.zip.sha256` 侧车为准（本文件不写死 Windows 构建散列，发版后按 `v2026.12.57` tag CI Release 实际资产回写）

## 验证

- 版本文字门禁：`package.json`、`plugin.json`、`src/version.ts`、中英文 README、CHANGELOG 顶部条目与发布材料统一 `2026.12.57`。
- 构建与检查：`tsc --noEmit`（等价 check）、`pnpm build`、`pnpm run check:bundle`、`CI=true pnpm run check:release`、完整测试、`pnpm run test:mobile`、`ecosystem-reliability`、`node scripts/check-redlines.mjs` 与集市离线预检结果见发版记录。
