# 小驴打卡 v2026.12.40 发布说明

- 版本：`v2026.12.40`
- 日期：2026-12-24
- 承接小驴生态统一 CalVer（2026.12.x）
- 变更说明：[docs/v2026.12.40-change-log.md](../v2026.12.40-change-log.md)

## 本版说明

全插件 UI 细节优化专项之打卡 P0/P1：窄屏编辑器页不再挂载内嵌提醒摘要，避免遮挡题型单选；年度/月/周热力图改单停靠点 roving 键盘（365→1 个 Tab 停靠点，方向键/Home/End，Enter/Space 钻取）；Dock 窄态今日搜索框最小宽 112px；移动年度/定量热力保留完整横滚并加左右渐隐与滑动提示；免死金牌弹窗移动端控件 ≥44px/输入 16px 并移除内联尺寸样式；热力年份导航 44×44；内嵌摘要改 role=status + aria-live 播报；不改预算 JSON、本地存储格式与思源原文 Markdown。

## 产物

- `package.zip`（dist 根目录）
- 大小：1748162 bytes（GitHub Release 实际资产，release id 496085429，2026-12-24 发布）
- SHA-256: `bc3c9b733c2fb1d87afabcd3f9786263528eb8c3264f657c43b227f9482f83e8`（`package.zip.sha256` 与本文件均已按 Release 实际资产回填）

> 口径说明：以上为 GitHub Release 实际资产实测值；本地 Windows 构建快照为 1748162 B / SHA-256 `1fc46c35dc6226f02df5cc6dd13c02ec8a146559ab4b9cb829a3f8afc2562414`（本地 Windows 字节数一致、哈希因平台差异不同、内容等价，见 `tests/release-assets.test.cjs`），发行校验以 GitHub Release 实际资产与 tracked `package.zip.sha256` 为准。

## 验证

- 版本文字门禁：`package.json`、`plugin.json`、`src/version.ts`、中英文 README、CHANGELOG 顶部条目与变更说明统一 `2026.12.40`。
- 构建与检查：`tsc --noEmit`（等价 check）、`pnpm build`、`pnpm run check:bundle`、`pnpm run check:release`、全量测试结果见发版记录。
