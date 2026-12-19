# 当前状态与开放待办指针

更新：2026-12-19（已发布 `v2026.12.28`；本地候选已升版 `2026.12.29` 进入发版准备：构建、门禁与快照进行中，未 push、未打 tag）。

> **发布状态口径（2026-12-19）**：已发布的是 `v2026.12.28`（GitHub Release；本机 live 仍为 `v2026.12.28`）。当前本地 HEAD（本轮文档提交前为 `cafb41b6`）领先 `v2026.12.28` tag 的提交属于**下一版本本地候选**：未 push、未打新 tag、未同步 live；`package.json` / `plugin.json` / `src/version.ts` 已统一升版为 `2026.12.29`（发版准备中）。下文 12-18 记录描述的是已发布的 `v2026.12.28`，本地候选增量单列见下节。

## 下一版本候选（已升版 2026.12.29，发版准备中：未 push、未打 tag）

- tag `v2026.12.28` 之后的本地提交：Release sidecar 回写与 Linux zip preflight CI；esbuild UTF-8 字面量优化（commit 记录 `index.js` gzip 657,418 B）；Wave1 kit 同步（K-03 日记失败原因 i18n 映射/真实原因透传，含共享 kit）；阶段 1 C-01~C-04（日记块缓存自愈、清键 `null`、自定义图标 fetch 超时、粗指针 40→44px）；Q-01 skip-link 层级令牌收敛。
- 以上均为本地提交与本地验证记录，不代表已发布或已同步 live；发版仍需门禁、构建与验收复核。

## 遗留编号速查（本仓相关）

- 已发布 `v2026.12.28`：`K-01` 通知套件零行为瘦身、`K-02` 罗盘拆 `lv-kit-capture.js` 懒分包（备份/恢复归 `lv-kit-vault.js`）。
- 本地候选（未发布）：`C-01` 日记失败原因 i18n 映射并保留 `showJournalTargetFailure` 真实原因；`C-02` 日记块缓存自愈（updateBlock 非 0 清缓存并回退 appendBlock 一次）；`C-03` 清锚点改 `null` + 自定义图标 fetch 超时；`C-04` `polish.scss` 粗指针 40→44px；`K-03` 日记建档失败原因对外透传；`Q-01` 层级令牌统一。
- 后移/属其他仓（不在本仓本版）：`P-08`（人脉）、`F-07`（闪卡今日决策面板）、`X-04`（常用行内简码×变量表单）、`E-06`（考试跨天阶梯/顽固错题）；完整清单见根仓方案 §六《12.22 遗留与验证债（逐项验收清单）》。

## 12.22 NOT_TESTED 与已知验证边界

以下均为验证债，**不得写成 PASS**：
- 12.22 桌面走查：打卡「非首卡主 CTA」仅单测，未做真实走查（NOT_TESTED）。
- 真机/Android 模拟器：软键盘、返回键、旋转/安全区、`(hover:none)`、真实触摸惯性未验收（AVD `coolapk` 可用，Chrome 访问评审内核待试）。
- 真实服务与多端：真实 AI provider/额度、跨设备同步冲突、双物理设备验证未验收；12.22 本轮未运行真机走查，不改用户 Markdown。
- 12.22 走查 NOT_TESTED 中的闪卡移动复习空态、管家引导横滑、闪卡导入冲突确认框动态态为其他仓夹具项，不在本仓验收范围。

## 开放待办与历史归档

- 当前开放待办只在本文件维护。
- 历史 TODO/ROADMAP/backlog 池已移至 [docs/archive/README.md](archive/README.md)，原路径（除特殊说明外）保留短指针。
- 归档注记：已落地代表项：`correlation-insights` 相关能力已在代码/测试中落地，旧池中仍显示 open 的条目不再重复排期（以当前实现与测试为准）。原 `TODO.md` 顶部已注明开放待办曾迁至 `docs/BACKLOG-SINGLE-SOURCE.md`，现统一收口到 `docs/CURRENT-STATUS.md`。
- 版本与发布状态以 README/CHANGELOG 与 docs/releases/ 为准：已发布 `v2026.12.28`（GitHub Release）为共享底座 K-01/K-02 分包同步与契约夹具更新，无行为变化；本地候选见文首。
