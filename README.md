<div align="center">

<img src="icon.png" width="88" alt="小驴打卡图标" />

# 小驴打卡 · Lv Check-in

**专为思源笔记打造的本地优先习惯打卡、日程事项提醒与数据复盘工作台**

解决外部打卡软件锁死个人数据、笔记手写表格又无法自动统计连击与周期提醒的割裂痛点——在思源笔记内一键记录日常行动、管理农历/公历重要日期，所有数据 100% 保存在本地并可随时核对、复盘与导出。

**当前版本：v2026.12.69** ｜ [📖 官网文档](https://docs.68298100.xyz/20-打卡/20.1-打卡-介绍篇) ｜ [English Documentation](README_en.md) ｜ [更新日志](CHANGELOG.md)

**MCP 接入**：[小驴生态 7 仓 MCP 统一规范与双语接入指南](https://github.com/xiaolv-suite/xiaolv-ecosystem-workspace/blob/master/docs/MCP-GUIDE.md)

[![最新 Release](https://img.shields.io/github/v/release/xiaolv-suite/siyuan-checkin?display_name=tag&sort=semver)](https://github.com/xiaolv-suite/siyuan-checkin/releases/latest)
[![CI](https://github.com/xiaolv-suite/siyuan-checkin/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/xiaolv-suite/siyuan-checkin/actions/workflows/ci.yml)
[![思源笔记](https://img.shields.io/badge/思源笔记-%3E%3D%203.8.4-brightgreen.svg)](https://b3log.org/siyuan)
[![Docs](https://img.shields.io/badge/官网文档-docs.68298100.xyz-5e59cb)](https://docs.68298100.xyz/20-打卡/20.1-打卡-介绍篇)
[![License: MIT](https://img.shields.io/github/license/xiaolv-suite/siyuan-checkin)](LICENSE)

[📖 官网文档](https://docs.68298100.xyz/20-打卡/20.1-打卡-介绍篇) · [⬇️ 下载安装](#-安装方式) · [🚀 快速上手](#-三步快速上手) · [🖥️ 面板指南](#-各面板用途与导航结构) · [⚙️ 设置参考](#-设置项说明默认值与影响) · [⌨️ 快捷键](#-快捷键一览) · [🔒 隐私承诺](#-数据存放与隐私说明)

<br/>

<img src="preview.png" alt="小驴打卡实机界面预览" width="880" />

</div>

---

## 🚀 本次更新要点（v2026.12.69 · W5-B3 sharedSlots 迁移与 Stage B sync-kit）

> 本版为 2026.12.69 统一发版：打卡仓同步根仓 `d993d1eb`（W5-B3 P1 canonical `sharedSlots` 注册表与旧 `__LV_*__` 双写兼容层 + P2 三波旧全局迁移 + #61 投影修复）；Stage B 同步 `.lv-kit.lock.json`（generated=44）、`public/lv-kit-ai-hub.js`、7 个共享库与新增 `core/lv-runtime-v2.ts` / `core/lv-shared-slots.ts` 投影（PR #95）。不改用户 Markdown、预算 JSON、本地存储格式与 tracked `package.zip.sha256`。

- **Stage B sync-kit（PR #95，根仓 `d993d1eb`）**：`.lv-kit.lock.json`（generated=44）新增 `lv-runtime-v2.ts` 与 `lv-shared-slots.ts` 投影（checkin 落点 `src/render/core/`）；更新 `public/lv-kit-ai-hub.js`（98,118 B，SHA-256 `1a28c65c…`）及 `lv-notice-kit.ts` / `lv-ai-gate.ts` / `lv-ai-router.ts` / `lv-theme.ts` / `lv-ui-prefs.ts` / `lv-secret-host.ts` / `ecosystem-bridge-kit.ts` 7 个共享库；`tests/ecosystem-reliability.test.cjs` 更新（81 项）；根仓 `check-kit --lock` 4/4 通过。
- **W5-B3 P1 canonical sharedSlots（root #57）**：在 `Symbol.for("xiaolv.runtime.v2")` canonical 状态树挂载 sharedSlots 命名注册表（`runtime.*` / `ecosystem.*` / `plugin.<id>.*` 命名校验、shared/light-shell 共享、owner 引用计数与幂等释放、版本/冲突策略、诊断计数）；`lv-shared-slots.ts` 提供 get/peek/write/readLegacyOrSlot/delete 与 registerSharedSlotOwner，旧 `__LV_*__` 仍可读写并通过 legacyKey mirror 默认双写；runtime/shim 诊断新增 `sharedSlotCount` / `legacyMirrorWrites` / `legacyFallbackReads`。
- **W5-B3 P2 三波旧全局迁移（root #58/#59/#60）**：`__LV_BACKUP_HUB__` 停写并收敛到 canonical `runtime.backup.hub`；`__LV_KIT_LEADER_EPOCH__` / `__LV_LAUNCHPAD_LEADER_PROXY__` / `__LV_AI_CONFIG_EPOCH__`（→ `runtime.ai.config-revision`）、`__LV_THEME_SINGLETON_V1__` / `__LV_UI_PREFS_CACHE_V1__` / 3 个 bridge 全局、`__LV_SECRET_HOST_DIAGNOSTICS__` / `__LV_SECRET_HOST_WRITE_QUEUE__` / `__LV_AI_ROUTER_PROTOCOL_CONFLICT__` / `__LV_AI_PUBLIC_FREE_EXPECTED_ORIGIN__` 迁移到 sharedSlots（默认 legacy mirror 双写，旧插件读写 `__LV_*__` 仍兼容）。
- **投影修复（root #61）**：补投 `core/lv-runtime-v2.ts`；跨目录相对 import 按落点重写；投影统一输出无扩展名 TS import 并通过严格类型检查（`parts[0]!`）。
- **附带测试夹具适配**：`tests/architecture-boundaries.test.cjs` 允许 sync-kit 投影的 `src/ecosystem-bridge-kit.ts` 引用投影落点 `src/render/core/lv-shared-slots.ts`；`tests/helpers/shared-lunar-resolver.cjs` 将临时转译中的 shared-slots/runtime-v2 解析回仓内投影；`gh3-raikiri-retired-surface` 引入该 resolver；`v41-checkin-p1-fixes` 的 mock require 补齐 shared-slots 解析。
- **本地构建（2026-12-31，Windows，v2026.12.69 发版准备）**：`dist/index.js` 1693783 B（gzip 520766 B，ratchet 679057 B 余 158291 B，hard 700000 B 余 179234 B）、`dist/index.css` 702336 B、`dist/kernel.js` 53676 B、`dist/plugin.json` 2596 B（version 2026.12.69）、`package.zip` 1938391 B（本地 Windows 快照；tracked `package.zip.sha256` 保持 v2026.12.68 官方 sidecar 等 Linux Release 回写）。
- **验证口径**：`pnpm check`、`pnpm build`、`pnpm check:bundle`、全量 `pnpm test`、`pnpm test:mobile`、`CI=true pnpm run check:release`、`node scripts/check-redlines.mjs` 由 PR CI 复核；制品与散列以 `v2026.12.69` tag CI Release 实际资产为准（本轮不改预算 JSON、基线或 sidecar，不预写未发布散列）。

<details>
<summary>📜 历史版本更新日志摘要（点击展开 / 收起）</summary>

- **v2026.12.69**：W5-B3 sharedSlots 迁移（P1 canonical 注册表 + P2 三波旧全局）与 Stage B sync-kit（PR #95）。
- **v2026.12.67**：微核版本注入与 runtime 去重、设置台 a11y 与 W5-A3 日期属性回归（PR #88/#89）。
- **v2026.12.66**：微核 shim 金丝雀接入、Stage B 罗盘设置 Doctor 反馈闭环与 axe 门禁承接（PR #84/#85）。
- **v2026.12.65**：axe-core 无障碍门禁（35 表面）、README MCP 互链与 Stage B compass 动作坞顺序修复（PR #79/#80/#81）。
- **v2026.12.64**：移动端 44px 预设胶囊/次级芯片视觉收 30px + 透明热区、Stage B lv-kit 44px 同步与旧测试语义正则修正（PR #75/#76）。
- **v2026.12.62**：Wave 4——专注诊断/AI 分析缓存迁移 L0 本机层、CalVer 单调 zip mtime、移动触摸主操作防跳、TypeScript 6.0.3 与 Stage A0/B 42 项 lv-kit；不改用户 Markdown、预算与存储格式。
- **v2026.12.61**：Wave 3——`dist/index.css` 837,739 → 701,460 B（<740 KB 预算帽）、表面样式懒加载与 `--lqNN` 别名退役；`bindSettings` 2.4K 行迁入 `settings-view.chunk.js`；`reminders.ts` 补 IANA `timeZone`；同步 Stage B 42 项 lv-kit 与 `check-redlines`/`important-baseline`。
- **v2026.12.60**：Wave 2 运行时 i18n JSON 词库迁出主包（gzip 524,336 B）、3 个一键示例习惯与卸载 `onunload()`；Stage B 共享底座 36 项/6 个 core 原语与 `check-redlines`；`lunar.ts` / `kernel-lunar.ts` 复用共享 `core/lv-lunar.ts` 并修复 1933/2060 漂移。
- **v2026.12.59（2026-12-29）**：Release 工作流对齐——`release.yml` 的 `browser-mode: none` → `browser-mode: playwright` 并补 `install-cjk-fonts: true` 启用 Playwright Chromium 与 Noto CJK 字体，修复 `topic83-mobile-density` 61px vs 64–88px 失败；不改业务源码、预算 JSON 与本地存储格式。
- **v2026.12.58（2026-12-29）**：修齐 `tests/` 10 处 `chromium.launch` 漏传 `executablePath` 并补无系统 Chrome 安全跳过（`today-first-screen-layers` / `q02-mobile-floor` / `today-overview-labels` / `today-progress-parity` / `topic67-editor-filter-hit` / `topic75-mobile-scale` / `topic83-mobile-density` / `special-id-selector` / `topic151-mobile-density` / `ux1238-checkin-u`）；不改业务源码、预算 JSON 与本地存储格式。
- **v2026.12.57（2026-12-29）**：Wave 1 安全/数据加固——动态主测试清单纳回孤儿测试与安全存储封装/空 catch 日志（PR #50）、移除 `model.ts` / `occasions.ts` 的 `eval` / `new Function` 并收紧 CI（PR #51）、同步 lv-kit 2026.12.57 与 `check-redlines` 门禁（PR #52）；不改用户 Markdown、预算 JSON 与本地存储格式。
- **v2026.12.56（2026-12-29）**：构建期 CSS 产物等价瘦身（`dist/index.css` 859,932 → 837,591 B，-22,341 B，20 组桌面/移动浅深计算样式 0 差异）；F5 农历表 1933/2060 修正（两段共 60 个公历日转农历错一天）；移动无障碍与对比度收口（AXE-CHECKIN-01 快速弹层补本地化 `aria-label`、AXE-CHECKIN-02 浅色移动顶栏日期对比度 >5.6:1）；预算 JSON、lv-kit 与本地存储格式未改。
- **v2026.12.54（2026-12-28）**：日历选中日旁补卡直达（回顾日历选中日旁 44×44「补卡」按钮预选当日可补项目并展开既有批量补记预览，复用补卡/批量补卡/矩阵/撤销链路）与 siyuan 1.3.0 适配（FormData 与 openTab 可空返回类型）。
- **v2026.12.51（2026-12-28）**：移动端走查修复（390×844 单行回执、标签/顶部瘦身、回执撤销 44×44 热区与移动审计项清零）、只读内核 MCP `lv_checkin`（stats/list_items/get_item_history/list_occasions，只读 SQL 守卫与 goja 内核包加固）、同步 lv-kit 2026.12.51 加固（PR #10）。
- **v2026.12.50（2026-12-27）**：第 2 档发版之打卡仓——裸中文 22→0、非首卡主 CTA 真核验证与 390×844 移动端底部撤销提示条遮挡修复。
- **v2026.12.48（2026-12-27）**：第 0 档收尾小包之打卡仓——UI 现代化试点、移动端 390 抛光、共享 lv-kit T0 同步（`getDoc()` 与 `lv-kernel-mcp.ts`）与文档验证。
- **v2026.12.43（2026-12-25）**：第一波核心流程打磨之打卡仓——打卡成功回执撤销窗口延至 6 秒并支持悬停/聚焦暂停、补签昨天/前天预设与原生日期选择器、更多→设置去掉轮询、自定义页签接入原生前进/后退历史；预算 JSON 与本地存储格式未改。
- **v2026.12.42（2026-12-25）**：维护补丁（8 仓统一）：修复 page-nav 按需分包失败/离线时覆盖更多页的问题；More 页不依赖 page-nav 分包，入口仍可用。
- **v2026.12.41（2026-12-25）**：Wave1 预算瘦身：page-nav 按需分包与加载失败重试（主入口 gzip 678,698→663,110 B）；补齐 page-nav 失败 fallback 与点击重试恢复。
- **v2026.12.40（2026-12-24）**：全插件 UI 细节优化专项·打卡 P0/P1：窄屏编辑器不挂内嵌提醒摘要、年度/月/周热力格 roving 键盘、Dock 窄态今日搜索框 112px、移动年度热力渐隐与滑动提示、免死金牌弹窗 44px/16px 类化、内嵌摘要 role=status + aria-live；`src/version.ts` 与发布材料同步，预算 JSON 与本地存储格式未改。
- **v2026.12.39（2026-12-24）**：体验二包：窄屏每日提醒摘要改页内卡片、默认关闭提示改可关闭内嵌条、移动顶栏日期与星期、运行反馈中英 i18n 补齐与两处静态契约对齐；`src/version.ts` 与发布材料同步，预算 JSON 与本地存储格式未改。
- **v2026.12.38（2026-12-24）**：体验首包：回顾备注按 eventId 保存会话草稿、卡片「⋯」菜单补卡与首次手势提示、批量完成/跳过/归档轻确认与整批撤销；同步 `src/version.ts` 与发布材料，预算 JSON 与本地存储格式未改。
- **v2026.12.37（2026-12-23）**：共享 AI 安全修复与 WP-11 legacy 清零：AI 安全修复 4 条、8 个 legacy 分包由 TS 确定性重建、B-01 capture 安全修复与 focus-trap 修复、`release.yml` 切到组织 reusable-plugin-release 模板。
- **v2026.12.36（2026-12-22）**：共享底座批次 0 安全热修与危险确认初始焦点：危险确认框聚焦取消按钮；同步 vault/reconcile/块助手/罗盘/AI/通知中心与发布门禁；不改用户 Markdown、预算 JSON 与本地存储格式。

- **v2026.12.34（2026-12-21）**：可访问性与对比度收口：周负荷空态说明与回顾月历冻结标记字号抬升至 12px，普通文本改用对比度文本变体，并锁定四套皮肤级联矩阵（2/2）。
- **v2026.12.28（2026-12-18）**：同步共享 K-01/K-02：通知套件零行为瘦身、罗盘拆出 `lv-kit-capture.js` 懒分包、备份/恢复族并入 `lv-kit-vault.js`，更新 `publish.resources` 与 K-01 类型谓词。
- **v2026.12.22（2026-12-17）**：今日页 A-CK-01 hero/首卡 CTA 去重、A-CK-02 次级说明 ≥12px、A-CK-05 空摘要提醒槽位落盘；gzip 663,308 B（净减 113 B）。
- **v2026.12.21（2026-12-17）**：共享确认框键盘安全（P0）、完成全部今日待办诚实口径、通知中心、AI/块助手与治理门禁；打卡同步 churn 修复与手机首页 UI 修复。
- **v2026.12.19（2026-12-16）**：重要日子移动端紧凑化 2.0、存储锁超时竞态（M-10）、异步入口页签（M-19）、ICS/模板/连续天数、今日首屏与口径统一、罗盘 D4。
- **v2026.12.18（2026-12-15）**：DK1 撤销与 LifeLog 一致性、DK2 对账补记、DK3 LifeLog 队列拆分、GH7 偏好合并试点、GH6 3.8 提示与发布/测试门禁。
- **v2026.12.17（2026-12-14）**：EN-wire 接入、移动 `dvh` 与 44px（OPT-11a）、i18n 别名与语言键（OPT-11b）、OPT-02 数据一致性收口、上下文菜单 Esc 修复。
- **v2026.12.14（2026-12-11）**：上限类习惯区分暂时守住/已结算、v5 撤销桥、3.9 加密本写入 fail-closed 准入、共享加密本适配与共享 AI 路由回退。
- **v2026.12.13（2026-12-11）**：八仓统一版本号，本仓无功能改动，功能承接上一版并同步文档与发布材料。
- **v2026.12.4（2026-12-02）**：生态 Wave 2 升级、UI 专项 P0 修复（隐私提示/按钮/微反思弹窗）与 `lv-kit` AV 主键分流/诊断分离。
- **v2026.12.3（2026-12-02）**：跨版本混载 `lv-kit` 样式隔离与罗盘自愈。
- **v2026.12.2（2026-12-02）**：Wave 1B 写月分片、`occasions` 单通道同步、`lifelogJournal` 治理与 `doc#59` 通知极简改造。
- **v2026.12.1（2026-12-02）**：Wave 1A 安全加固：不可伪造生态桥凭据、可重入跨窗互斥锁与空日记安全清理向导。
- **v2026.12.0（2026-12-01）**：安全止血与底座一致性，巩固事项同步/入口守卫与严格闭库拦截。
- **v2026.11.1（2026-11-30）**：v4.1 统一日历里程碑；任务块勾选并发锁、跳过标签语义国际化、冷冻上限封顶、单位换算与外链白名单。
- **v18.46.12（2026-11-30）**：v4.0.1 底座开关思源磁盘持久化、块助手「超级块制卡」与今日跳过/恢复按钮单行自适应。
- **v18.46.11（2026-11-30）**：v4.0 主包瘦身 -1.04 MB、清零同步 `window.confirm`、Fail-Closed 增量同步与底座升级。
- **v18.46.10（2026-11-30）**：v3.1 跨插件生日/连击校验、块助手方案 B 与真机/桌面窄屏缺陷修复。
- **v18.46.9（2026-11-29）**：事项提纯与 4-tab 导航、免死金牌隔离、跨日 LifeLog 幂等、底座 v210 与三轮 UI/块助手清零。
- **v18.46.8（2026-11-28）**：v200 底座瘦身、原生罗盘图标、跨机容灾与 AI 隐私闸门接入。
- **v18.46.7（2026-11-27）**：人生热力图轻盈扁平单色板（WCAG L4 ≥5:1）、多轮走查修复与零 Protyle DOM 残留治理。
- **v18.46.6（2026-11-26）**：全生态大重构里程碑：共享中枢、四级折叠日记区、AI 等待与防重复日记三态互斥、60fps 性能。
- **v18.46.5 ~ v18.46.2（2026-11-26 ~ 11-13）**：微反思与复盘矩阵、AI 等待卡生命周期、启动存储减负、设置页规范化、罗盘顶栏防横跳、通知折叠去重与移动端适配。

> 📌 完整历史记录见 [CHANGELOG.md](./CHANGELOG.md)。

</details>

![实机演示](assets/demo-siyuan-checkin.webp)

> 📺 查看完整交互教程与高清视频演示：[小驴打卡官网文档中心](https://docs.68298100.xyz/20-打卡/20.1-打卡-介绍篇) · [全生态联动指南](https://docs.68298100.xyz/40-插件联动指南)

---

## 🐴 小驴思源全家桶生态矩阵与交流

本插件为「小驴思源生态」8 大官方集市插件之一。所有插件共享小驴罗盘（顶栏常驻中枢）、全域穿透搜索与统一备份恢复：

| 插件名称 | 核心用途 | 官方集市 / 仓库 |
| :--- | :--- | :--- |
| **小驴打卡** | 本地优先习惯打卡、日程提醒与多维人生热力图工作台 | [`siyuan-checkin`](https://github.com/xiaolv-suite/siyuan-checkin) |
| **小驴管家** | 一物一档家庭档案、证照保单到期预警与 LifeLog 流水协同 | [`siyuan-home`](https://github.com/xiaolv-suite/siyuan-home) |
| **小驴人脉** | 一人一文档人际管理、离线人脉地图与会前破冰速览 | [`siyuan-contacts`](https://github.com/xiaolv-suite/siyuan-contacts) |
| **小驴拾遗** | 剪藏文章深度消化、读库正文有据问答与 4 大学术著录 | [`siyuan-glean`](https://github.com/xiaolv-suite/siyuan-glean) |
| **小驴闪卡** | 原生 FSRS 算法调度、SiYuan 3.9 V2 双轨兼容与全场景极速制卡 | [`siyuan-lv-cards`](https://github.com/xiaolv-suite/siyuan-lv-cards) |
| **小驴考试** | 全真模拟考场环境、错题靶向归因复训与 A4 双栏印卷 | [`siyuan-exam`](https://github.com/xiaolv-suite/siyuan-exam) |
| **小驴常用** | 思源原生块级常用语、动态变量模板、片段嵌套与安全剪贴板历史 | [`xiaolv-common`](https://github.com/xiaolv-suite/xiaolv-common) |
| **小驴雷切** | 极速页签切换、连续切片暂存栈、片段实验室与智能悬浮球 | [`siyuan-speed-switch`](https://github.com/xiaolv-suite/siyuan-speed-switch) |

💬 **官方交流与需求反馈 QQ 群**：**871707735**（开发者实时在线，欢迎反馈问题、交流使用体验与提交新功能构想）。

---

## 🎯 为什么需要小驴打卡？它解决什么问题？

在个人知识管理与成长管理中，习惯打卡与日程提醒往往与笔记环境割裂，陷入“要么被外部软件绑架，要么手写表格太累”的两难境地：

| 痛点场景 | 传统外部工具 / 手写笔记局限 | 小驴打卡解决方案 |
| :--- | :--- | :--- |
| **数据主权与隐私** | 外部打卡 App 随时面临停服、改版收费、甚至个人生活习惯隐私外泄 | **100% 本地优先**：数据完全保存在思源工作空间，无外部云端，不依赖网络，随时可整体导出与备份 |
| **连击统计与视觉激励** | 笔记手写打卡表格枯燥繁琐，无法自动推算连续天数、容易断卡弃坑 | **自动化统计与正向反馈**：NextHero 英雄单卡、38px 醒目连击计数、多维年度热力图与周趋势折线图 |
| **习惯与日程事项割裂** | 习惯在打卡软件、纪念日与到期事务在日历软件，两头切换极易遗忘 | **事项与习惯同源管理**：公历/农历自动换算、倒数日、定期支出提醒，支持就地完成并一键转为长期习惯 |
| **多源自动化记录** | 微信读书、跑步运动等外部活动需要手动二次抄录入笔记 | **全生态自动化集成**：支持微信读书、iOS 健康步数/体重、思阅、思播、LifeLog 自动同步沉淀入日记 |

---

## 🌟 核心功能全景

- **🎯 五大打卡类型**：二值打卡（做/没做）、时长打卡（累计分钟/番茄钟）、计次打卡（喝水/深蹲）、数值打卡（体重/开销）、戒除与上限打卡（控糖/少玩手机）。
- **🤖 AI 自然语言智能起草（本地优先）**：在新建框输入“每天喝水 2000 毫升”、“每周读英语 3 次”，系统秒级推断打卡类型、频次与目标数值，零隐私泄露。
- **☀️ 现代化今日行动台（Today）**：NextHero 英雄单卡引领节奏、双色功能视觉分工、浅色托底+白卡漂浮微表面、早中晚时段分组，告别列表拥挤。
- **📊 深度周复盘与数据分析（Review）**：全景年度热力图、横向趋势比较、周复盘反思向导，支持一键导出结构化 Markdown 至思源日记。
- **📅 日期事项与倒数日（Occasions 2.0）**：农历公历双轨换算、生辰与纪念日倒数、单次事务就地改期，与 Task Horizon v3.3.6 大月历同源对账。
- **🐴 小驴全家桶共享底座与生态联动**：接入**小驴罗盘与快捷动作坞**（20 项动作 / 3 套场景 / 短别名直触发 / 自定义工坊）、极简统一通知中心、`Alt+B` 块助手、不可伪造生态桥跨插件 IFTTT 自动打卡对账（闪卡复习/拾遗阅读/考试刷题/管家家务联动）、`lvAiGate` 隐私闸门与今日生态活动流。

---

## 🖥️ 各面板用途与导航结构

| 面板名称 | 导航图标 | 唤起方式 | 核心定位与业务场景 |
| :--- | :---: | :---: | :--- |
| **今日 (Today)** | ☀️ | 默认主页 / `Alt+Shift+C` | 核心行动控制台：NextHero 英雄卡、进度环、待打卡清单、已完成折叠列表、专注悬浮条与今日事项横幅。 |
| **回顾 (Review)** | 📊 | 从顶栏回顾入口进入 | 数据反思与统计枢纽：概览（趋势/周复盘/分母明细）、记录（历史流水筛选、补记与撤销）与分析（横向比较/热力图/LifeLog 时间轴）。 |
| **洞察 (Insights)** | 🔍 | 单卡点击 / 导航 | 单项习惯深度体检：84 天状态日历格、每周趋势变化、习惯成熟度参考刻度与量身定制的教练建议。 |
| **事项 (Occasions)**| 📅 | 顶栏导航切换 | 日期与倒数日管理：管理年度纪念日、农历生辰与单次截止事务，支持就地完成、单次改期与一键转为长期习惯。 |
| **归档 (Archived)** | 📦 | 更多菜单 | 停用与归档项目库：查验已归档项目的历史规则、恢复排期预览、安全彻底删除或一键恢复。 |
| **设置 (Settings)** | ⚙️ | 顶栏右侧齿轮 | 系统偏好与联动中枢：外观模式、提醒时刻、外部来源绑定、思源文档输出与多桶数据备份隔离。 |

---

## 🚀 三步快速上手

1. **第一步：创建第一个打卡习惯**：点击顶栏图标或按 `Alt + Shift + C` 打开，点击「+ 新建项目」，输入 `每天喝水 2000 毫升`，点击「智能推断」后点击「保存项目」；
2. **第二步：今日行动台一键打卡**：在「今日」面板点击卡片上的快捷增量 `+250ml` 或主打卡按钮，即刻点亮进度条；
3. **第三步：在回顾页查看连击与热力图**：切换到「回顾」面板，在「概览」核对连续打卡天数，在「分析」查看年度热力图方格。

---

## 📦 安装方式

### 方式一：思源笔记官方集市安装（推荐）
1. 打开思源笔记，进入「设置」 -> 「集市」 -> 「插件」；
2. 搜索框中输入 **小驴打卡**（或 `siyuan-checkin`）；
3. 点击「下载」并「启用」，顶栏即可看到小驴打卡图标。

### 方式二：手动离线安装
1. 前往 [Releases](https://github.com/xiaolv-suite/siyuan-checkin/releases) 页面下载最新版 `package.zip`；
2. 将压缩包解压至思源工作空间的 `data/plugins/siyuan-checkin` 目录；
3. 重启思源笔记，在「设置」 -> 「插件」中启用即可。

---

## ⚙️ 设置项说明（默认值与影响）

小驴打卡提供精细的系统偏好设置，所有配置均实时保存在本地配置文件中：

| 设置分区 | 配置项名称 | 配置键 / 选项 | 默认值 | 推荐与影响说明 |
| :--- | :--- | :--- | :---: | :--- |
| **外观与操作** | 主题风格选择 | 跟随思源/浅色/深色 | `跟随思源` | 深度融入思源主题生态；暗黑模式全面对齐夜间柔和度 |
| **外观与操作** | 弹窗展示形态 | 弹窗尺寸 / 独立页签 | `快速弹窗` | 可调整弹窗尺寸或以思源独立页签形式常驻，调色板风格可选紫罗兰/海洋/森林/晚霞 |
| **动效与性能** | 动效降级开关 | 减少动效 | `关闭` | 低配设备或墨水屏可开启减少动效，消除卡片翻折与流体缩放过渡 |
| **偏好治理** | 界面状态重置 | 显示偏好重置 | `点击重置` | 误操作导致界面列宽或折叠异常时，一键恢复默认显示偏好重置 |
| **提醒调度** | 每日打卡提醒 | `dailyReminderEnabled` | `开启` | 启动时检查今日待办与事项，提醒时刻槽支持安静时段（默认 22:00~07:00 不打扰） |
| **外部自动化** | 微信读书联动 | `weread.enabled` | `关闭` | 开启后自动将每日微信读书阅读时长（默认 30 分钟阈值）计入对应打卡项 |
| **外部自动化** | 健康数据收件箱 | 无插件内配置项 | — | 由 iOS 快捷指令或 Quartz/Quicker 动作把步数与体重写入指定收件箱文档；插件不直接访问 HealthKit，也不存在 `healthKit.enabled` 配置键 |
| **文档联动** | 日记报告写回 | `diaryReport.enabled` | `关闭` | 睡前将今日完成打卡流水与心情感悟自动写入思源每日日记块 |
| **灾备与安全** | 多桶版本备份 | `dataBackupEnvelope` | `手动/自动` | 支持生成标准 JSON 主档备份与包含全量配置的 Envelope 恢复包 |

---

## ⌨️ 快捷键一览

| 快捷键 | 功能描述 | 适用上下文 |
| :--- | :--- | :--- |
| `Alt + Shift + C` | 打开 / 收起快速打卡弹窗（桌面可设为独立页签） | 全局任意界面 |
| `Alt + B` | 打开选中块的小驴块助手（需先在罗盘/块助手设置启用） | 思源正文选中块（桌面） |
| `Alt + 1` ~ `Alt + 9` | 快速触发今日列表第 1 到第 9 项打卡（时长/番茄项开启专注） | 今日视图通用（桌面） |
| `J` / `K`（或 `↓` / `↑`） | 在今日打卡卡片列表中向下 / 向上移动焦点 | 今日视图（桌面） |
| `E` | 打开当前聚焦卡片对应项目的编辑页 | 今日视图（桌面） |
| `Alt + ↑` / `↓` | 在手动排序模式下调整聚焦项目顺序 | 今日视图（桌面） |
| `Enter` | 今日搜索框内触发智能起草或聚焦唯一匹配卡片；精确录入/备注框内直接提交（中文输入选词 IME 期间自动拦截） | 搜索框 / 精确录入框 |
| `Esc` | 退出搜索框、收起下拉候选或关闭当前浮层弹窗 | 所有弹窗与输入框 |

---

## 🔒 数据存放与隐私说明

- **本地存储位置**：`data/storage/petal/siyuan-checkin/`
  - `store.json`：核心打卡项目库、配置与 `events[]` 写月分片索引（`event-shards.ts`）；
  - `occasions.json`：重要日期与倒数日事项簿；
  - `view-preferences.json`：面板列宽、排序与视图显示偏好；
  - `reminders.json`：提醒调度时间槽与安静时段规则；
  - `ai-draft-history.json`：本地 AI 智能起草规则历史。
- **跨机容灾与 AI 隐私闸门**：
  - 跨机容灾快照（`lvSnapshotVault`）以设备独占分片写入 `/data/storage/petal/xiaolv-suite/vault/devices/<deviceId>/`（`manifest.json` + `siyuan-checkin.lvsnap.gz`），自动剥离任何凭据并保证空库不覆盖已有快照；
  - `lvAiGate` 隐私闸门支持在小驴罗盘一键开启「仅允许思源本体 AI」，严防未授权外发。
- **零遥测承诺**：100% 开源，不含任何统计 SDK 或外部遥测追踪。除用户显式配置的公开同步接口外，绝不主动发起网络连接。
- **数据导出与搬迁**：标准格式随时可查，请参阅 [导入导出格式规范](docs/export-formats.md) 与 [数据身份与合并契约](docs/identity-and-merge.md)。

---

## ❓ 常见问题与故障排查 (FAQ)

- **Q1：打卡记录不小心点错了，可以撤销吗？**  
  **答：可以，随时可撤销。** 打卡后卡片立即显示「撤销」按钮；在回顾页记录列表点击删除图标即可物理注销并写入墓碑，连击与报表即时回退。
- **Q2：更换新电脑或重装系统后，如何恢复数据？**  
  **答：通过备份文件一键恢复。** 数据存放在 `data/storage/petal/siyuan-checkin/`。主数据通过「JSON 主档备份」迁移；全量模板与设置通过「多桶版本化备份 (Envelope)」还原。
- **Q3：外部联动（微信读书/健康/叶归）为什么没有记录？**  
  **答：请排查三项：** 1) 检查项目单位是否匹配（阅读时长需分钟，步数需步，体重需千克）；2) 确认来源开关已启用且凭据有效；3) 点击「立即拉取」或「立即读取」查看具体错误原因码。
- **Q4：AI 智能起草会把我的个人笔记或私有数据发送到云端吗？**  
  **答：绝对不会！** 默认采用本地确定性规则秒级推断，零网络请求、零费用；点击「复制提示词」也仅打包当前输入框文本，绝不外发笔记正文、历史打卡或 API Key。

---

## 🔌 兼容版本与开发测试

- **最低思源笔记版本**：`思源 v3.8.4`（全面兼容桌面端、移动端与侧栏 Dock）。
- **自动化测试链**：本地运行 `pnpm test`、`pnpm run test:ui`、`pnpm run test:v18` 与全量测试套件。
- **详细文档与官网指南**：使用教程与视频演示请访问 [小驴打卡官网文档中心](https://docs.68298100.xyz/20-打卡/20.1-打卡-介绍篇)，版本演进见 [完整更新日志](CHANGELOG.md)；格式与迁移契约见 [导入导出格式](docs/export-formats.md)、[数据身份与合并](docs/identity-and-merge.md) 与 [v2.0 迁移说明](docs/v2.0-migration-notes.md)（历史路线留档见 [v2.0 变更记录](docs/v2.0-change-log.md) / [UI 路线归档](docs/archive/ui-redesign-roadmap.md)）。

---

## 📄 开源协议 (License)

[MIT License](LICENSE) · 自由使用与分享，数据永远 100% 属于你。
