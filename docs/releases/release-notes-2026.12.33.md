# 小驴打卡 v2026.12.33 发布说明

- 版本：`v2026.12.33`
- 日期：2026-12-20
- 承接小驴生态统一 CalVer（2026.12.x）
- 变更说明：[docs/v2026.12.33-change-log.md](../v2026.12.33-change-log.md)

## 本版说明

移动端空间与密度规范 v1 第二批（小驴打卡）：按 doc#200 §3.2/§3.4 收紧今日页移动端——390 首屏完整可见打卡项 4→5、概览/连续卡 58.1→48px、补卡/免死金牌横幅 112.3→58.1px 单行化、分组/条目间距收紧、首卡 121.6→88.2px；44px 真实热区与 9 点命中矩阵（390 浅/深、320×568、字体 130% 全过），桌面 1440×900 零回归；CSS 硬上限经孙堃批准由 820→840 KiB（860,160 B，实测 851,855 B 余 8,305 B），未改共享 kit、JS/gzip 预算与本地存储格式。不改思源原文 Markdown。

## 产物

- `package.zip`（dist 根目录）
- 大小：1748612 bytes（GitHub Actions Linux 实测，与本地 Windows 快照同字节数；Release id 490177588）
- SHA-256: `ae538b43400d5d329ea0487725e3517bc1209117cef6393fbfc9e41d5db1accf`（Release 实际资产，`package.zip.sha256` 与本文件均按此回填）

- Release 实际构建（GitHub Actions Linux，v2026.12.33 tag CI，Release id 490177588）：package.zip 1748612 B / SHA-256 `ae538b43400d5d329ea0487725e3517bc1209117cef6393fbfc9e41d5db1accf`；`package.zip.sha256` 已按 Release 实际资产回填，发行校验以 GitHub Release 实际资产为准（上表为本地 Windows 快照，字节数相同、哈希不同、内容等价）。

> 口径说明：以上为 v2026.12.33 tag CI（Linux）Release 实际资产实测值，已回填 `package.zip.sha256` 与本文件；本地 Windows 构建（2026-12-20，SHA-256 `839aa9c4586a1dedc777a66c9f4961e7701ed45c57c343471155700a2bf98be3`）字节数相同、哈希不同、内容等价；Linux CI/Release 资产字节因平台差异哈希不同，正式发布后以 GitHub Release 实际资产回填 `package.zip.sha256` 与本文件（CI 上只校验 dist 版本并跳过摘要比对，见 `tests/release-assets.test.cjs`）。

## 验证

- 版本文字门禁：`package.json`、`plugin.json`、`src/version.ts`、中英文 README、CHANGELOG 顶部条目与变更说明统一 `2026.12.33`。
- 构建与检查：`pnpm check`、`pnpm build`、`pnpm run check:bundle`、`pnpm run check:release`、`pnpm test`、`pnpm run test:mobile` 与 CSS 硬预算门禁结果见发版记录。
