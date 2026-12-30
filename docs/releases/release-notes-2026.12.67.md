# 小驴打卡 v2026.12.67 发布说明

- 版本：`v2026.12.67`
- 日期：2026-12-31
- 承接小驴生态 CalVer（2026.12.x）；上一已发布版本为 `v2026.12.66`
- 变更说明：[docs/v2026.12.67-change-log.md](../v2026.12.67-change-log.md)

## 本版说明

`v2026.12.67` 为小驴打卡统一发版：同步根仓 `794fb398`（12.67-A 真实版本注入 Doctor/关于页 + 微核 runtime 注入去重；12.67-B 设置台与 Doctor 区 a11y 修复；experience-gate 44px 伪元素热区静态门禁修复）；Stage B 同步 `public/lv-kit-compass-settings.js`、`public/lv-kit-compass.js`、`.lv-kit.lock.json` 与 vendored 微核 shim/runtime（11,839 B）；新增 `fast-check@^4.11.1` 日期/时区属性回归（固定 seed `20261231`）。不改用户 Markdown、预算 JSON、本地存储格式与 tracked `package.zip.sha256`。

## 产物

- `package.zip`（dist 根目录）与 `package.zip.sha256` sidecar；SHA-256 与体积以 GitHub Release 实际资产 / `package.zip.sha256` sidecar 为准（发布后由 Linux Release 回写），发布说明不写死 Windows 构建散列。

## 验证

- 版本文字门禁：`package.json`、`plugin.json`、`src/version.ts`、中英文 README、CHANGELOG 顶部条目与发布材料统一 `2026.12.67`。
- 构建与检查：`pnpm check`、`pnpm build`、`pnpm check:bundle`、全量 `pnpm test`、`pnpm test:mobile`、`CI=true pnpm run check:release`、`node scripts/check-redlines.mjs` 由 PR CI 复核；PR CI 全绿后按发布流程另行打标。
