# 小驴打卡 v2026.12.29 发布说明

- 版本：`v2026.12.29`
- 日期：2026-12-19
- 承接小驴生态统一 CalVer（2026.12.x）
- 变更说明：[docs/v2026.12.29-change-log.md](../v2026.12.29-change-log.md)

## 本版说明

Q 波体验修复：阶段 1 S 级 C-01~C-04（日记块缓存自愈、清键 `null` 卫兵、自定义图标 fetch 超时兜底、粗指针触控 40→44px）、K-03 日记失败原因 i18n 映射与真实原因透传（Wave1 kit 同步）、Q-01 skip-link 层级令牌收敛、Q-02 清残 12px 字号与 44px 触控底座、罗盘快捷打卡浮层 ticker 对比度抬到 WCAG AA（浅/深双色）；esbuild 最小化输出改 UTF-8 字面量；新增只读 Linux zip preflight 工作流。不改思源原文 Markdown 与本地存储格式。

## 产物

- `package.zip`（dist 根目录）
- 大小：1723861 bytes（GitHub Actions Linux 实测，与本地 Windows 快照同字节数）
- SHA-256: `fbbb815cc2425b7002afb8699e398b683c83bd8b7df31007505676dab4f2226b`（Release 实际资产，`package.zip.sha256` 与本文件均按此回填）

- Release 实际构建（GitHub Actions Linux，v2026.12.29 tag CI）：package.zip 1723861 B / SHA-256 `fbbb815cc2425b7002afb8699e398b683c83bd8b7df31007505676dab4f2226b`；`package.zip.sha256` 已按 Release 实际资产回填，发行校验以 GitHub Release 实际资产为准（上表为本地 Windows 快照，字节不同但内容等价）。

> 口径说明：以上为 v2026.12.29 tag CI（Linux）Release 实际资产实测值，已回填 `package.zip.sha256` 与本文件；本地 Windows 构建（2026-12-19 16:16，SHA-256 `d7d74c57f713ed7bb1b9df123e5ba196d51b4b66e23aacbf19b488091c75b154`）字节不同、内容等价；Linux CI/Release 资产字节因平台差异哈希不同，正式发布后以 GitHub Release 实际资产回填 `package.zip.sha256` 与本文件（CI 上只校验 dist 版本并跳过摘要比对，见 `tests/release-assets.test.cjs`）。

## 验证

- 版本文字门禁：`package.json`、`plugin.json`、`src/version.ts`、中英文 README、CHANGELOG 顶部条目与变更说明统一 `2026.12.29`。
- 构建与检查：`pnpm check`、`pnpm build`、`pnpm run check:bundle`、`pnpm run check:release` 与测试结果见发版记录。
