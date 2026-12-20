# 当前状态与开放待办指针

更新：2026-12-20（已发布 `v2026.12.31`；Release 实际资产已回写 sidecar，本机 live 待同步）。
- 本地候选构建（2026-12-20，v2026.12.31 本地 Windows 构建）：`dist/index.js` 2218432 B（gzip 660614 B）、`dist/index.css` 838054 B、`package.zip` 1729367 B / SHA-256 `3431e006c43a728dcea2425d0216bd050557ad3787ead830312a027e767847f8`（本地快照留档）。
- Release 实际构建（2026-12-20，v2026.12.31 tag CI Linux）：`package.zip` 1729367 B / SHA-256 `3be9a180078c03dea446a1faf8859fbfe3afdce879f672b87f5179311a5ac484`；`package.zip.sha256` 已按 Release 实际资产回写，发行校验以 GitHub Release 实际资产为准（本地 Windows 快照字节数相同、哈希不同、内容等价）。

> **发布状态口径（2026-12-20）**：已发布的是 `v2026.12.31`（GitHub Release）。本地提交与 tag `v2026.12.31` 对齐，`package.zip.sha256` 已按 Release 实际资产回写；本机 live 同步由后续发布流程执行，公开 Release 与已安装版本须分别实查。

## v2026.12.31 发布记录（已发布，live 待同步）

- tag `v2026.12.30` 之后的本地提交：数据安全与代码审查吸收——CI-A-01 分片读三态化/manifest 非法结构隔离阻断、CI-A-02 冲突副本墓碑归并/跨副本隔离、CI-A-09 Tier2 收件箱加载合并、CI-A-08 锚点归属分批批量 SQL（受内核 64 行上限约束，≤50/批+LIMIT 50）、CI-B-01 样式限域 `.lc-checkin`、CI-B-03 统一分钟单位判定；KIT-02 快照/DR 脱敏无损化。
- 以上为 v2026.12.31 已发布内容记录；本机 live 同步与发布后复核由后续发布流程执行。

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
