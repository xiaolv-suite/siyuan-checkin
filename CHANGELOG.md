# 更新日志 (CHANGELOG)

本文档记录小驴打卡（`siyuan-checkin`）的版本更新演进。

---

## [Unreleased]

---

## [v2026.12.4] - 2026-12-02

### 生态 Wave 2（2026.12.4）数据全落文档、UI 专项 P0 修复与 `lv-kit` 底座升级
> 承接 `v2026.12.3` 统一日历版本序列，全生态 8 款插件同步晋级 `2026.12.4`（AV 主键分流/同加密边界/孤儿清理、诊断分离、3.9 原生闪卡图标避让与 `ui-checker` 全生态 30 项 P0 UI 修复）。

- **UI 专项 P0 修复**：修复窄屏下隐私提示竖排挤压、3 按钮下沉错位与微反思弹窗适配，保持 `disabledInPublish: false` 与 0 `:has(`；
- **全生态 `lv-kit` Wave 2 底座升级**：同步 `lv-notice-kit.ts` 与 `lv-kit-*` 底座升级（AV `isDetached` 主键分流与 `batchReplaceAttributeViewBlocks`、诊断报告分离业务提醒与程序报错、3.9 原生闪卡图标避让、桌面块助手 60-110ms 去延迟、思源升级换端口开关防复位及 390px 对账卡片防溢出）。

---

## [v2026.12.3] - 2026-12-02

### 生态 2026.12.3 紧急热修 · 跨版本混载 `lv-kit` 样式隔离与罗盘自愈
> 承接 `v2026.12.2` 统一日历版本序列，全生态 8 款插件同步晋级 `2026.12.3`（根治跨版本 `4.1`/`4.2` 混载覆写 `#lv-notice-styles` 抹除罗盘 CSS 故障、集市 `publish.resources` 合规与管家空台账闪烁根治）。

- **全生态 `lv-kit` 样式隔离与单调版本自愈**：同步 `lv-notice-kit.ts` 与 `lv-kit-compass.js` 热修——引入独立 `<style id="lv-chunk-style-...">` 标签、严格 SemVer 单调版本比较防降级、`data-lv-chunks` 升级迁移与桌面/移动打开入口自愈重注，保持 `disabledInPublish: false` 与 0 `:has(`。

---

## [v2026.12.2] - 2026-12-02

### 生态 Wave 1B（2026.12.2）写月分片、occasions 单通道、lifelogJournal 治理与 `doc#59` 通知收口
> 承接 `v2026.12.1` 统一日历版本序列，全生态 8 款插件同步晋级 `2026.12.2`（通用写月分片账本、对账卡片、`doc#59` 通知极简改造、7 项罗盘失效修复与日记「🐴 小驴记录」默认展开开关）。

- **写月分片、单通道同步与体验打磨**：落地 `events[]` 写月分片（`src/storage/event-shards.ts`）、`occasions` 单通道与 ICS 导出修正、`lifelogJournal` 治理与 3 项高 ROI 修补；
- **全生态 `lv-kit` Wave 1B 底座同步**：同步 `doc#59` 通知极简改造（单卡 1 行、禁用默认 `autoSnooze`）、7 项手机/桌面罗盘失效修复与日记「🐴 小驴记录」默认展开开关（保持 `disabledInPublish: false` 与 0 `:has(`）。

---

## [v2026.12.1] - 2026-12-02

### 生态 Wave 1A（2026.12.1）安全加固与底座全链路收口 · 不可伪造生态桥、可重入锁与目录唯一源
> 承接 `v2026.12.0` 统一日历版本序列，全生态 8 款插件同步晋级 `2026.12.1`（覆盖 8 P0 + 75 P1 修复、闪卡 v3.8.12 对齐、可重入跨窗锁与局域网 HTTP 降级、不可伪造生态桥凭据、目录唯一源与 12-01 空日记安全清理向导）。

- **不可伪造生态桥凭据与生命周期接线**：接入 `packages/lv-kit` 私有 `WeakMap` `callerProof` 与宿主注册表双重核验（`bindTrustedBridgeCaller` / `unbindTrustedBridgeCaller`），全写入调用显式传参、卸载自动解绑；
- **全生态 `lv-kit` Wave 1A 底座同步**：同步可重入跨窗互斥锁与局域网 HTTP 降级策略、目录唯一源与 `12-01` 空日记安全清理向导入口、以及 `lv-kit-compass.js` / `lv-kit-reconcile.js` / `lv-notice-kit.ts` / `lv-ai-router.ts`（保持 `disabledInPublish: false` 与 0 `:has(`）。

---

## [v2026.12.0] - 2026-12-01

### 生态 2026.12.0 安全止血与底座一致性升级 · `lv-kit` 严格闭库拦截与对账同步加固
> 承接 `v2026.11.1` 统一日历版本序列，全生态 8 款插件同步晋级 `2026.12.0`。

- **同步边界与安全止血回归固化**：巩固 `occasion-siyuan-sync.ts`、`index.ts` 与 `bind-editor.ts` 的 P0/P1 安全止血守卫，补齐 `p0-p1-hemostasis-regressions.test.cjs` 与 `/api/notebook/lsNotebooks` 严密测试桩；
- **全生态 `lv-kit` 底座同步**：同步 `lv-kit-compass.js`（`listOpenNotebooksStrict` 严格 Fail-Closed 闭库拦截）、`lv-kit-reconcile.js`、`lv-notice-kit.ts` 与 `lv-ai-router.ts`，保持 `disabledInPublish: false` 与 0 `:has(`。

---

## [v2026.11.1] - 2026-11-30

### 生态 v4.1 统一日历版本里程碑 · 打卡存储锁、跳过标签国际化、冷冻上限封顶、单位换算与外链安全加固
> 全生态 8 款插件自本版起统一启用 `YYYY.M.N` 日历版本号（如 `2026.11.1`），严格单调递增兼容思源集市。

- **并发锁与习惯规则严谨性加固**：`handleProtyleTaskCheckboxClick` 勾选任务块接入 `enqueueMutation` 互斥写锁，防止并发覆盖打卡存储；冷冻上限口径统一与封顶生效，番茄专注时长换算兼容中英文与枚举 `unit`；
- **快捷跳过标签语义化键与国际化展示**：跳过快捷标签统一写入 `#skip/time` / `#skip/health` / `#skip/rest` 语义键，统计摩擦归类与展示函数双向兼容中文历史标签与中英双语显示；
- **全生态 `lv-kit` v4.1 底座与外链安全白名单**：同步最新 `lv-kit`（`openExternalUrl` 严格限制 `http/https` 协议并移除 `window.openExternalUrl` 全局挂载、AI 路由 `/api/ai/` 相对路径校验、块助手/罗盘/迁移闸门防重入加固），保持 `disabledInPublish: false` 与 0 `:has(`。

---

## [v18.46.12] - 2026-11-30

### v4.0.1 底座开关思源磁盘持久化与块助手资产库「超级块制卡」上架
- **底座开关思源磁盘持久化（防动态端口重启复位）**：同步最新 `lv-kit`，块助手与生态开关持久化落盘至 `/data/storage/petal/lv-kit-prefs.json`（配 `explicitWriteEpoch` 竞态防线与离线静默降级），彻底防止动态端口重启清空 `localStorage` 后开关复位；
- **块助手资产库上架「超级块制卡」**：同步 `make-superblock-card` 动作目录（含默认启用与 `exam` 预设、只读拦截与批量支持），保持 `disabledInPublish: false` 与 0 `:has(`；
- **今日视图「跳过 / 恢复」按钮单行自适应修复**：放开 `.lc-checkin__skip-action` 宽度限制（`width: auto; min-width: 44px; padding: 0 10px; white-space: nowrap; flex-shrink: 0; font-size: 12px`），修复被 `.lc-checkin__small-button` 28px 挤压导致的“跳/过”竖排折行，桌面宽/窄容器、390×844 移动端及深浅双色主题均单行居中对齐且保持 0 `:has(`。

---

## [v18.46.11] - 2026-11-30

### 第四版（v4.0）主包大瘦身 -1.04 MB、清零同步 confirm、Task Horizon 兼容与底座安全升级
- **主包净瘦身 > 1.0 MB 与全确定性分包**：引入 `lv-ui-lite`（移至 `src/render/lv-ui-lite.ts` 与 `sync-kit` 隔离）并拆出 `editor-view`/`occasions-view`/`settings-view` 等 8 个 `0 require` 确定性动态 chunk，主包 `dist/index.js` 净减 **1.04 MB**（`3.15 MiB -> 2.14 MiB`），缺失 chunk 显式展示错误与一键重试；
- **体验与写入安全升级**：彻底清零全仓 17 处同步 `window.confirm`（统一迁入异步非阻塞 `openConfirmDialog`）；`occasion-siyuan-sync.ts` 已有任务块增量同步强制 Fail-Closed，严防覆写 Task Horizon 优先级/备注/子块；
- **v4.0 全生态底座同步**：同步最新 `lv-kit`（`lv-notice-kit` 压缩至 `172.73 KiB`、`ui/lv-ui.ts` 瘦身至 `14.65 KB`、Task Horizon 3 项兼容修复、块助手右槽 `8px` 悬停安全走廊与 BA 延迟卸载竞态防护）；保持 `disabledInPublish: false` 与 0 `:has(`。

---

## [v18.46.10] - 2026-11-30

### v3.1 止血与体验闭环：跨插件生日/连击校验、底座块助手方案 B 与真机/桌面窄屏全量清零
- **跨插件桥接闭环与合规升级**：严格验证 `CheckinBridgeApi.getStreaks` 数组与遗留格式双轨协议，加固人脉生日/纪念日推送幂等接收器（防重复建档）；完成集市图标压缩（`icon.png <= 20KB`）并修正 README 生态矩阵；
- **全生态 `lv-kit` 块助手方案 B 与底座安全升级**：同步最新 `lv-kit` v210（桌面端仅 `pointermove` 悬停触发 `26×26px` 弱化单标与净空退隐、移动端全面取消块级悬浮胶囊并融回原生 `#keyboardToolbar`/面包屑/块标菜单、根治安卓只读误判、`lvKernelPost` 同步锁退避重试与 `sanitizeLvUserError` 报错脱敏）；
- **安卓真机与桌面窄分栏同类 Bug 全量清零**：将底栏/吸顶顶栏/`.lc-checkin__topnav` 升级为 100% 不透明实体背景彻底消除透字，全表面绑定 `visualViewport`/高度基线监听（`INPUT`/`TEXTAREA`/`SELECT`/`[contenteditable]` 聚焦或键盘弹起即隐底栏），修复事项页单主 CTA 去重、`@container lc5 (max-width: 719px)` 与 `.lc-checkin-dock-host` 同步隐藏今日页头重复 `+` 按钮，补齐 `kernelPost` 同步锁指数退避重试；保持 `disabledInPublish: false` 与 0 `:has(`。

---

## [v18.46.9] - 2026-11-29

### 第三版核心升级：事项提纯、习惯规则/免死金牌/跨日日记闭环与全生态三轮 UI/块助手深度清零
- **第三版核心功能升级**：提纯「事项」定位与 4-tab 统一导航，修复间隔/非计划日连击、配额跳过口径与饱和度计算；实现免死金牌单习惯隔离、`atMost` 乐观 UI 修正、跨日 `localDate` LifeLog 幂等写入、全量 12 桶备份及 ICS 导入导出；
- **全生态 `lv-kit` v210 与三轮 UI/块助手深扫清零**：同步最新 `lv-kit`（主入口瘦身至 203.45 KiB、三层 Esc 焦栈仲裁、完整原生 `block_skill` 语义与块助手 3 项 P0 根治——外部留白槽零遮挡与 `¶` 同款静息弱化、锚定触发按钮、仅认 `.protyle-wysiwyg` 彻底排除侧栏/文件树/大纲/预览）；修复全弹窗遮罩 `pointerdown` 起落点防拖选误关、renderblock 作用域与 `WeakMap` 隔离、3 处 Esc IME 守卫、移动端 `>=36px` 热区、原生 `confirm` 迁移与显式错误提示；
- **生态联动与发布校验**：兼容人脉全要素多维检索及全国 3237 区县联邦生日联动；升级版本号至 `18.46.9`，同步中英文 README、变更日志与 `package.zip.sha256` 校验锁。

---

## [v18.46.8] - 2026-11-28

### 第二版统一底座瘦身、跨机容灾与 AI 隐私闸门、恢复原版思源线性罗盘图标
- **全生态统一底座 v200 瘦身与罗盘图标修复**：同步 5 件根平铺确定性分包按需加载、唯一块助手收编（默认关闭与原生菜单融合）与 6 大生态总开关；恢复小驴罗盘原版思源 3.8+ `litheness` 24×24 线性四宫格+菱形图标并全量加固 `lv-kit` 内联线性 SVG 防染黑；
- **跨机容灾与 AI 隐私闸门**：接入 `lvSnapshotVault` 联合快照备份与微信读书凭据脱敏保护（Fail-Closed 指针校验 + 可取消空闲预热），强制经由 `lvAiGate` 隐私闸门放行并完成 Wave 2 UI/交互打磨；
- **发布门禁与校验同步**：升级版本号至 `18.46.8`，同步中英文 README、变更日志与 `package.zip.sha256` 校验锁。

---

## [v18.46.7] - 2026-11-27

### 人生热力图扁平化重塑、多轮走查与 UI 专项清零、公共底座零 Protyle 残留合龙
- **人生热力图与 WCAG AA 对比度重塑**：升级轻盈扁平单色板人生热力图，移除失效主题切换器，强制 L4 强完成格深墨文字 `>=5:1` 对比度；
- **全场景走查盲区与 UI 专项清零**：修复弹窗焦点陷阱、异步确认防重连击、Esc 关闭守卫、`editor-columns` 纵向 flexStretch 防预览重叠及 `390×844` 移动端手势/深色微反思与数值卡体验；
- **全生态 `lv-kit` 底座合龙**：同步最新 `lv-notice-kit` 零 Protyle DOM 残留治理、Batch 1 A1–A4 与跨仓桥接清理，并完成 8 仓一致性预检。

---

## [v18.46.6] - 2026-11-26

### 全生态大重构正式里程碑发布 (Milestone Release)
- **正式版本号晋级与集市升级对齐**：版本号晋级至 `v18.46.6`，同步更新中英文 `README`、`docs/v18.46.6-change-log.md` 与 `docs/releases/release-notes-18.46.6.md`（SHA-256 锁定），确保思源官方集市全网用户平稳收到更新推送；
- **三大共享中枢与全生态联动**：接入小驴罗盘统一导航、全生态 AI 路由、块助手 1–8 原生底座与自定义双击、`#### 🐴 小驴记录` 四级折叠日记区（严禁根文档回退）、联合灾备恢复及统一通知中枢；
- **块助手零 DOM 侵入与删块瞬时隐身**：同步最新公共底座，块助手胶囊与菜单严格挂载于编辑器外部独立悬浮层（Zero-Touch 零篡改编辑器 DOM），删块、退格与合并瞬间立即隐身并防正文 HTML 污染；
- **统一 AI 等待与取消体验 (`.lv-ai-thinking`)**：今日日记 AI 润色、AI 习惯韧性教练与回顾扩展总结统一支持阶段提示、实时计时与 `AbortSignal` 随时取消，Dock/Tab 销毁自动中止清理；
- **双端重复日记 P0 根治**：`ingestHealthInbox` 严守开启开关与 `create=false` 只读探查，`resolveJournalTarget` 对齐 `local-dailynoteid` + 三态 fail-closed 复核 + 单飞互斥锁；
- **极速渲染性能**：全面清零 `:has(` 选择器与高模糊（`>=15px`）开销，实现桌面端浅/深主题与 `390×844` 移动端 60fps 流畅打字与滚动。

---

## [v18.46.5] - 2026-11-26

### 微反思与复盘矩阵、统一 AI 等待体验、双端防重复日记根治与发版前全面体检
- **双端防重复日记 P0 根治（`ingestHealthInbox` + `resolveJournalTarget`）**：
  - 将 `healthInbox.enabled` 与前置状态守卫提至 `ingestHealthInbox` 最顶部，彻底消除未开启健康收件箱时后台定时器/启动 60s/窗口回焦静默新建空日记的根因；后台扫描与预览强制传 `create=false`；
  - `resolveJournalTarget` 优先读取 `window.siyuan.storage['local-dailynoteid']` 对齐思源主日记本，增加跨调用单飞互斥锁，删除危险的无参 `createDailyNote({})` 回退，并建立 SQL + `getNotebookConf` + `renderSprig` + `/api/filetree/getIDsByHPath` **三态（found / confirmed-missing / unknown）fail-closed** 复核防线（`unknown` 状态坚决拒绝盲建）；
- **微反思与复盘矩阵闭环**：回执条「💭 记微反思」一键弹窗写入感受与精力值并同步日记；回顾页支持复盘矩阵点选补卡与一键清空草稿；
- **全场景统一 AI 等待体验与生命周期治理**：今日日记 AI 润色、AI 习惯韧性教练与回顾扩展总结全面接入 `.lv-ai-thinking` + `AbortSignal` 取消；同宿主同请求复用等待卡不重置计时器，Dock/Tab 销毁及 `releaseRootContext` 前严格中止请求并清理卡片与映射；
- **四级折叠日记区与三大中枢融合**：统一安全写入 `#### 🐴 小驴记录` 折叠区（严禁根文档回退、含提示块包裹与 LifeLog 原子属性门禁），接入全生态活动流、联合灾备与统一通知中枢；
- **零 `:has()` 极速性能与发版体检**：彻底清除 CSS `:has()` 样式风暴与重复监听，修复设置页用户提示术语，启动存储槽位分级减负（15 项收敛至 2 项核心槽位）。

---

## [v18.46.4] - 2026-11-17

### 性能调优、日记防冲突硬化与设置页体验 (Performance, Sync Hardening & Settings UX)
- **设置页直达与入口修复**：覆盖思源官方设置面板插件齿轮按钮（`openSetting`），点击齿轮图标 100% 稳定直达小驴打卡设置子页，杜绝加载延迟导致停留在首页的问题；
- **日记防冲突与多级探测加固**：日记探针全面兼容思源自定义日记路径（含中文年月日），并与 `content` 及 `hpath` 冲突副本双重过滤联动，彻底杜绝多设备同步产生冲突日记副本；
- **设置页表单规范化升级**：对齐 `$ui-checker` 47 项规范，表单控件高度统一为 38px/42px，强化 focus-visible 焦点环与触控热区；
- **基础设施定时器与待机能耗优化**：全生态公共保活定时器轻量化，大幅降低打字与后台运行时的无谓唤醒。

---

## [v18.46.3] - 2026-11-15

### 人生热力图与生态罗盘中枢升级 (Heatmap & Launchpad Convergence)
- **人生热力图工作区多维时间粒度**：支持按年、按月、按周维度展示与交互，自适应页面尺寸缩放，充分利用屏幕空间且保证日历完整性；
- **热力图多级强度筛选与主题色板**：支持「全部/活跃/高强度/跳过」四级强度动态过滤，内置经典绿、极光紫、秋日暖阳与极简水墨 4 套主题色板并实时持久化；
- **日格无障碍与当日事实下钻**：每个日格支持键盘无障碍聚焦（Enter/空格键快速透视），点击呼出当日打卡事实卡片并支持一键穿透至流水记录；
- **全生态罗盘顶栏防横跳与单插件直达**：彻底根治小驴罗盘在顶栏反复横跳拉锯问题；单插件环境下依然稳定常驻罗盘中枢，直接进入全功能弹射坞（含 LifeLog 随手记等）；
- **通知去重与长效免打扰固化**：修复重启思源后免打扰失效问题，「未来3天/未来一周不提醒」与首启卡片「我知道了」跨会话跨重启 100% 严格静默。

---

## [v18.46.2] - 2026-11-13

### 全生态基础设施与交互打磨 (Ecosystem & Quality)
- **罗盘启动防抖与顶栏对齐**：桌面罗盘与思源 3.8.x 顶栏 #barMore 严格对齐，重定位添加 600ms 速率保护与 250ms 被动重构节流，根除宿主与插件顶栏回流拉锯闪烁；
- **LifeLog 照片流与原子多块撤销**：LifeLog 记事支持粘贴或上传图片，Canvas 自动压缩（最长边 1600px，JPEG 0.85）并安全存入 /assets/ 目录；支持文本行与图片块一键原子回滚；
- **全生态双向灾备闭环**：新增全生态联合恢复弹窗（openEcosystemRestoreDialog），支持导入历史备份 JSON 预览多插件数据项并安全覆盖恢复；
- **单例全局通知总线**：8 仓 MutationObserver 汇聚为全局单例总线，DOM 监听开销降低 8 倍；
- **移动端全面去电脑化**：剔除桌面端快捷键指示，换用触控手势语义（点按、长按屏幕粘贴、点「保存」入库）。

---

## [v18.46.1] - 2026-11-12

### 新增与优化 (Added & Enhanced)
- **思源 3.8.10+ 原生特性适配**：
  - **文档渲染块原生文档树菜单（Issue #21219）**：打卡文档内嵌渲染块中的锚点行与习惯行支持右键唤出思源原生文档树上下文菜单，自动缓存并按需解析笔记本归属（`showDocTreeNativeMenu`）。

### 修复 (Fixed)
- **渲染块锚点重试按钮键盘可达**：解析超时/失败后的「点击重试」按钮补齐 Enter/Space 键盘激活，与点击路径对等（键盘用户不再卡死）。

### 无障碍与输入体验 (A11y & Input)
- **罗盘键盘导航输入法守卫**：罗盘弹窗键盘导航在拼音/五笔等输入法合成期整体让路，ArrowUp/Down 候选导航与 Enter 确认选字不再被劫持（全生态罗盘统一，ECO-015 契约固化）；
- **桌面端悬停反馈**：回顾页折叠行、能量选项等增加 hover 高亮（包于 `@media (hover: hover)`，触屏不残留悬停态）；
- **滚动监听降负**：视口同步与触摸坐标监听全面改用 passive 监听，长页面滚动更顺滑；
- **移动端导航标签截断**：底部五格导航的小字标签三件套截断（block+overflow+max-width），不再溢出挤压；
- **全生态回归契约加固**：固化 `zhCN/enUS` i18n 双字典 parity、平滑滚动 `reduced-motion` 降级与剪贴板写入失败防御覆盖契约测试。

---

## [v18.46.0] - 2026-11-01

### 新增 (Added)
- **【事项 2.0 / 2.1】生态重塑与打卡化紧凑设计**：
  - 单卡高度压缩 60% 至 126px，正面呈现可点击标题 + 醒目倒数胶囊 + 一行核心日期周期元数据，次要详情按需折叠；
  - 建立 7 大语义分类体系（🎂 生日、💍 纪念日、💳 定期支出、🔄 会员续费、🏥 健康与车辆、🏮 节日、📌 计划事项），顶栏提供一键分类芯片筛选；
  - 自动维护思源文档《📅 小驴事项簿》，向下穿透维护真实原生复选框块（`- [ ]`，`type='i', subtype='t'`）并原子写入 Task Horizon v3.3.6 标准块属性；
  - 事项页顶栏直通 Task Horizon 日历排程与看板视图，双向勾销对账回流；
- **小驴生态（人脉/管家/雷切/快门）深度联动**：
  - **小驴人脉（siyuan-contacts）**：一键从人脉通讯录同步带生日的联系人至事项簿，卡片直通人脉档案，生日勾销自动回流交往互动足迹；
  - **小驴管家（siyuan-home）**：支出/续费/健康事项直达管家到期提醒，勾销广播标准生态信封；
  - **小驴雷切（siyuan-speed-switch）**：扩充富语义分类与倒数，全面适配雷切全新 Bento 3.0 近期事项便当盒卡片；
  - **小驴快门（siyuan-quickgate）**：暴露 `parseQuickOccasion` 与 `addOccasionQuick` 接口支持全局一句话秒级创建事项。

### 修复 (Fixed)
- **彻底根治事项列表无法继续下滑的滚动阻断**：移除 `occasion-list-panel` 历史残留的固定高度与 `overflow: hidden; contain: layout paint`，事项页由最外层 `.lc-checkin` 承载顺滑原生滚动；
- **彻底修复编辑事项时右侧表单未回填的根因**：消除表单草稿与正在编辑事项 ID 之间的串台竞争，点击标题或编辑按钮 100% 完整回填表单全部字段；
- **优化顶部定位文案样式**：定位说明精简为 17px 弱对比单行副标，桌面端闭合状态抽屉横条静默隐藏。

---

## [v18.45.1] - 2026-11-01

### 新增 (Added)
- **智能生态联动 Hub 与一键全开启**：设置页新增生态速览 Hub 卡片，动态感知思阅、思播、底栏番茄钟、今日日记 LifeLog、微信读书 5 颗插件状态胶囊，提供「✨ 一键开启全部可用联动」按钮，自动完成打卡项创建与双向绑定；
- **零配置日记输出与自动回退**：日记报告、常驻摘要、健康指标收件箱及叶归 LifeLog 留空时自动回退写入今日日记，思阅/思播首次事件到达自动创建同名打卡项；
- **LifeLog 时间轴提升为回顾页第 4 个一级页签**：独立平铺呈现全天事件流，支持按项目与分组多维筛选下钻；打卡/跳过默认自动以 LifeLog 格式追加至今日日记并支持撤销清理。

### 变更 (Changed)
- **宽屏与单独弹窗全面流体自适应**：根除主标签页与单独弹出窗口锁死 960px / 700px 的历史硬限制，引入流体响应式容器阶梯（今日页平滑扩展至 1800px，弹窗扩展至 1780px），卡片自动多列排布，消除两侧死白空白；
- **高密度单卡独立分散化**：拆除连续单板包裹，恢复 `gap: 12px` 与独立边框圆角，操作行下沉独占单行，彻底消除卡片拥挤与多档打卡芯片挤压正文竖排；
- **事项页三板块重组与心智收敛**：事项页重构为「新建」「已有事项（常驻搜索、分类与排序）」「其他（ICS导出与指引）」三板块，「转打卡」移入编辑表单高级区；
- **导航与信息架构梳理**：顶部导航更名为更准确的「新建打卡」，「更多」页重组为快捷操作、项目与数据、偏好与帮助三大功能分组；
- **设置页字体层级规整**：规整分类标题为 14px、行标签为 13px、提示文字为 11.5px，消除字体过大突兀感。

### 修复 (Fixed)
- **修复完成打卡弹出回执小窗时的整页闪烁**：移除 `.lc-checkin` 的全局平滑滚动，全量重绘时即时锁定与恢复滚动位置；
- **修复浅色模式下专注番茄钟白底白字**：专注计时器与预设时长卡片全面迁移至现代化主题感知变量，实测对比度提升至 16.33:1；
- **修复智能体建议工作流语义比较冲突与 Flaky**：在 `suggestionValuesEqual` 中对 `priority`、`tomatoMode`、`timeSlot`、`group` 等可缺省字段与默认值进行语义归一化，彻底消除工作流采纳冲突；
- **修复微信读书分步配置渲染顺序**：将必需的时长项目移至折叠面板首行，可选完读与笔记指标收进高级折叠区，符合严格契约分步指引；
- **修复真实 E2E 走查中的 Toast 悬浮遮挡**：在自动化交互走查中增强思源内核全局 Snackbar 提示条遮挡点击的容错处理。

---

## [v18.45.0] - 2026-10-31

### 新增 (Added)
- **洞察页记录 CSV 导出与事项页 ICS 日历导出（BP-005）**：洞察页支持按所选时间范围导出当前项目记录 CSV，事项页支持一键导出标准 `.ics` 日历文件；
- **习惯韧性指数条与薄弱星期观察上屏（BP-003）**：在单项目洞察页与回顾「习惯强度」面板接通 EMA 习惯韧性进度条与薄弱星期节奏观察；
- **自然语言草案历史持久化与事项消歧（BP-004）**：落盘 `ai-draft-history.json`（20 条上限、7 天 TTL、跨窗口墓碑防复活），支持最近草案复用/删除与一键转为日期事项新建。

### 变更 (Changed)
- **控件统一令牌化、首屏紧凑度与 CSS 瘦身（BP-001 / BP-005）**：消除新建起草区 17 处内联 `style` 硬编码，对齐跨面板下拉框与输入框高度，优化今日页首屏纵向间距，合并冗余容器查询并保持 0 死类；
- **README 优化与截图重拍**：首屏直讲核心痛点与解决方案，更新日志仅展开最新版并折叠全部历史版本，刷新当前版本界面截图。

### 修复 (Fixed)
- **修复定量热力图空数据崩溃与戒除口径（BP-002）**：消除空 `days` 数组下标越界异常，修正 `atMost` 项目超标日不计入达标天数；
- **修复回顾分析多维聚焦筛选联动（BP-002）**：按项目聚焦切换 4 阶定量热力图，按分组聚焦同步过滤热力图、分组均衡与 LifeLog 时间轴。

---

## [v18.44.0] - 2026-10-30

### 新增 (Added)
- **AI 自然语言智能建项全闭环（T-1685 ~ T-1694）**：在新建项目页支持输入一句话描述，纯本地确定性规则提取项目名称、类型、目标数值、单位、排期与建议时段；无模型或离线时支持一键复制包含完整 Schema 样例的自足提示词；
- **6 态状态机与防抖防护（T-1692 / T-1693）**：落地 `idle` → `inferring` → `needs-review` / `failed` 状态机，推断中挂载 `aria-busy` 与 `data-action-busy`；
- **中文 IME 拼写防误触（T-1693）**：中文打字选词期间（`isComposing || keyCode === 229`）按下回车键严格拦截，绝不提前发起推断；
- **预置 4 个经典习惯快捷 Chips 与动态一键清空（T-1693）**：晨跑、阅读、喝水、冥想一键填入并即刻推断，配备动态一键清空按钮；
- **已有项目自然语言微调与历史事实不可变（T-1696）**：在 `evaluateExistingItemAiAdjustment` 纯函数中提取目标数值、单位、排期变更（如工作日）与戒除方向切换，生成结构化差异；新规则绑定生效日 `effectiveDate`，过去已结算的打卡事实与完成率按当时生效的历史规则计算，绝不改写历史分母；
- **循证模板变体自然语言定制与身份传承（T-1697）**：纯函数 `findBestMatchingTemplate` 与 `generateTemplateVariantDraft` 智能解析变体指令，保留基准模板 `templateAnchor` 身份溯源，透明追踪被覆写字段列表 `overriddenFields`；
- **多候选追问评估与习惯/事项判定边界决策（T-1698）**：基于 120 样本评测严格禁止多轮会话追问（`followUpDisallowed: true`），默认一次性合理草案；两可文本生成两个互斥候选（习惯打卡 vs 单次事项）并提供消歧选项卡，绝不自动替用户建项或建事项；
- **结构化草案历史数据治理（T-1699）**：零长文本 Prompt 原文存储，单桶硬上限 20 条，7 天 TTL 自动物理清除；绝对严禁复用事实桶无脑并集合并规则，通过全局清空截断点 `clearedBefore` 与墓碑 `tombstones` 阻止已删除草案跨窗口复活；
- **新建页问 AI 八大维度全景验收门禁矩阵（T-1700）**：双语、抗逆、双降级、生命周期、事实安全、意图边界、多 Root 隔离、无障碍 IME 100% 覆盖。

### 变更 (Changed)
- **视觉感知层全面现代化重塑**：全局底色由主题色相自适应推导极浅同族色（`#F6F7FD` 等），内容卡片采用纯白与 20px 大圆角，依靠三档复合微扩散阴影（Float Shadows）表达层级，彻底消除粗重灰色边框；
- **严格两色功能语义解耦**：操作语义色（`--lc-checkin-accent`）负责按钮、选中态与导航；色轮偏移 +30° 的数据语义色（暖阳金色）专门负责连击、完成率与成就徽章，两色不混用不互换；
- **排版标尺与等宽数字对齐**：主指标数字采用 38px / 44px 等宽数字（tabular-nums）与 11.5px 辅助标签形成 3.8 倍清晰落差，正文行高锁定 1.65；
- **深色重音块与节奏聚焦**：专注工具与今日节奏引入带主题色相的近黑冷炭底（`#161722`），配高反差白字与主题色胶囊按钮。

### 修复 (Fixed)
- **CSS 卫生死类彻底清零（D-690）**：清理 `polish.scss` 中无消费方的 12 个历史死类，弹窗收敛至宿主 `.b3-dialog__container`，农历提示收敛至属性选择器，达成 0 死类且 0 重复规则；
- **全景无障碍对比度 100% 达标（D-690）**：深色重音卡内副标题文字对比度由 3.03:1 跃升至 11.2:1；1417 对颜色组合达成 0 缺失、0 正向 tabindex、0 键盘不可达、0 对比度违规；
- **UI 待办收尾闭环**：设置恢复指南列表项行距放宽至 1.65（UI-01）；Review 矩阵补卡单元格注入 120ms 弹性过渡与点击微按压手感（UI-02）；事项农历推算提示设置 6px 安全边距以消除窄屏贴合（UI-03）；Focus 迷你悬浮条暂停态引入高对比金黄字（UI-04）。

### 移除 (Removed)
- **清理 12 项历史样式死类**：`lc-checkin__button`、`lc-checkin__card`、`lc-checkin__danger-button`、`lc-checkin__drawer`、`lc-checkin__help`、`lc-checkin__modal`、`lc-checkin__primary-action`、`lc-checkin__skeleton`、`lc-checkin__success-button`、`lc-checkin__toast`、`lc-checkin__lunar-hint`、`modal-backdrop`。

---

## [v18.43.0] - 2026-10-28

### 新增 (Added)
- **外部来源请求代际守门全覆盖（T-1684）**：为微信读书、叶归 LifeLog、健康收件箱、笔记推导、思播、思阅六大外部来源建立全面的请求与会话代际守门，偏好重载与插件卸载时自增代际全链路阻断在飞请求；
- **写前动态复核机制（T-1684）**：在 `enqueueMutation` 锁内写事实前，动态复核来源启用状态（`enabled`）、目标项目绑定（`itemId`, `finishItemId`, `notesItemId`, `metricBindings`）、笔记本/文档有效性以及配置指纹（`fingerprint`），并在叶归中动态复核分类映射解析，迟到响应可诊断丢弃，坚决不写旧目标；
	- **API v5 契约全面核销（T-1670）**：在批量写与范围读全面落地 `signal?: AbortSignal` 取消支持与快速失败，统一参数异常前缀，强化 `getStreaks` 200 项输入消毒截断，严格守住写入端 `source: "api"` 防伪造纪律与诊断敏感信息脱敏；
		- **提醒排期计划预览与恢复提醒闭环（T-1662）**：落地 `unmuteReminderDeliveryToday` 与 `buildReminderPlanPreview`，全面覆盖槽位状态矩阵；设置页直观呈现今日静音提示与计划预览，并提供“恢复今日提醒”（`unmuteDailyReminderTodayFor`）操作；
		- **提醒方案推荐草案与实际触发预演（T-1752）**：落地四大典型提醒预设方案（`REMINDER_PRESET_SCHEMES`）与触发预演纯函数（`simulateReminderTimeline`），区分启动提醒与定时槽位提醒，展示当天与次日未来触发本地时刻序列，直观解释安静时段 22:00–07:00 与事项提前提醒仅一次选项的真实影响，严格由用户确认生效；
		- **外部来源统一调度、退避与省电策略矩阵（T-1659）**：收拢微信读书、叶归 LifeLog、健康收件箱、笔记推导、思播、思阅六大外部来源生命周期，落地失败指数退避与自动清零自愈，回前台实施防抖节流（60s/30s）保障“回前台只补一次”，并暴露可解释性状态查询矩阵；
		- **外部来源新鲜度与源时刻凭据闭环（T-1661）**：规范化记录源发生时刻、摄取时刻、结算业务日与时间窗口，针对微信读书历史日汇总落地 `resolveSourceActionMoment` 锚定业务日，严禁用摄取时刻冒充源事件时刻，核验叶归段落时间与思阅/思播跨午夜切分；
		- **跨表面异步生命周期与销毁清理审计（T-1664）**：建立 `AsyncLifecycleManager` 统一管理 timer/raf/listener/observer 与代际编号，实现分级精准靶向释放与慢回执代际阻断，并在卸载时执行全量释放与零泄漏审计；
		- **卡片、内层表面与 elevation 层级全量收官（T-1816）**：复盘对比容器、图表、统计格、折叠组、工作台概览与控制台全面切到 v3 card 与内层表面 token（card-border / card-bg / card-shadow / radius / radius-sm），消除各表面之间的观感断层与圆角跳变；
		- **大规模映射体验与失效保留闭环（T-1660）**：建立 `filterAndPaginateTargets` 与 `validateMappingsBatch`，针对 >200 项目标实现模糊过滤与有界分页，目标归档或单位变更时保留旧身份与换绑建议，严禁静默删除；
	- **焦点恢复、键盘模态与读屏防噪闭环（T-1665）**：建立 `AriaLiveDeduplicator` 冷却降噪模型避免重复播报，落地 `evaluateModalKeydown` 拦截 IME 拼音输入期间 Esc 误触关闭保护编辑草稿，实现 `findFirstRepairableControl` 失败时自动对焦首个可修复控件；
		- **跨表面 SurfaceContext 全量恢复与多 root 隔离收官（T-1621 & T-1663）**：在 `features/surface-context.ts` 与 `src/render/page-shell.ts` 建立纯逻辑模型，全量打通 Today、Review、Archived、Insights、Editor、Occasions、Settings 七大页面的参数提取（`readSurfaceContext`）、原子应用（`applySurfaceContext`）与双向恢复矩阵；补齐设置与事项页返回路径记录（`returnPageForRoot`）；实现 `getScrollTopKey` 滚动复合键（按 `page:itemId`），彻底消除同在 Editor 或 Insights 页面切换不同项目时滚动互相污染；实现 `auditMultiRootIsolation` 自动化隔离审计；
		- **大数据集冷启动、索引和增量渲染基线（T-1667）**：建立 1k/10k/100k 项目与事件冷启动、多桶加载、四页扫描、增量变异与内存占用基准，实测 1k 冷启动 6.8ms，10k 29.1ms，100k 237.5ms，Today 今日扫描 0.001ms，Review 范围扫描 7.7ms，单次 ID 查找 0.005ms，新增 `tests/cold-start-baseline.test.cjs` 守门测试并纳入 `test:v18`，新增 `scripts/cold-start-benchmark.cjs` CLI 工具与基准工件；
			- **思源版本与 5 大前端兼容降级矩阵（T-1669）**：在 `docs/siyuan-compatibility.md` 建立 `desktop`、`desktop-window`、`browser-desktop`、`mobile` 与 `browser-mobile` 五大前端形态能力与降级矩阵，收敛下载桥（原生 saveExportFile vs 浏览器 Blob）、文档搜索（searchDocs vs 手填 ID）、渲染块识别（data-subtype/class/label）、键盘与触控心流（快捷键/IME vs 触觉手势）及发布服务只读 403 友好回退，新增 `tests/frontend-compatibility-matrix.test.cjs` 守门测试并纳入 `test:v18`；
				- **视觉 CSS 分层单一来源治理（T-1813）**：清理 `src/ui/components.scss` 与 `src/ui/workbench.scss` 跨文件规则覆盖与重叠声明，彻底消除 `.lc-checkin__compare > header` 遗留死结构与重复声明，合并顶栏标签页规则，`cssAudit` 审计实现重复规则 0 字节（0 条重复），产物体积下降至 695,742 字节（净释放 510 字节），距 680 KiB 硬预算安全缓冲扩充至 578 字节，855 个 class tokens 保持 0 死类；
					- **Dock Tomato 会话所有权与多窗口演练（T-1672）**：建立 9 态状态机、启动/暂停/停止/完成/终止全生命周期演练，验证 `onunload` 桥注销 100% 防泄漏，严格遵守不读取私有存储红线，验证重复回写幂等、人工干预（重试与丢弃）与双窗口锁内合并（`mergeInboxStores`）防复活，新增 `tests/dock-tomato-lifecycle-drills.test.cjs` 守门测试并纳入 `test:v18`；
						- **视觉无障碍扩展、强制颜色与 200/400% 缩放（T-1666）**：适配系统强制颜色（`forced-colors: active`）与关键词映射（Canvas/CanvasText/Highlight），高对比度模式（`prefers-contrast: more`）为核心按钮提供 2px 实体轮廓与非颜色冗余指示，减弱动效（`prefers-reduced-motion: reduce`）双闸压制，落实 200% 与 400% 缩放防横向溢出（`overflow-wrap: anywhere`），新增 `tests/a11y-visual-extended.test.cjs` 守门测试并纳入 `test:v18`；
							- **测试编排覆盖清单与视觉脚本发现性（T-1674）**：升级 `tests/test-suite-coverage.test.cjs` 实现 338 项自动化测试与 26 项辅助/浏览器脚本全纳管审计，杜绝孤儿脚本，在 `package.json` 显式暴露 `test:visual`、`test:walkthrough` 与 `test:browser:extended`，编写并持久化 `docs/test-matrix-orchestration.md` 五级测试架构文档；
								- **每 root 增量失效决策与渲染预算（T-1668）**：在 `features/render-invalidation.ts` 建立纯逻辑决策器，规范打卡、撤销、来源摄取、事项与偏好变更在各表面的最小失效域，确立编辑器草稿绝对保护（`skip-editor-draft`）与活动输入焦点挂起失焦自愈（`deferred-input`），落地帧预算（16.6ms）与长任务（50ms）量化评估，新增 `tests/incremental-invalidation.test.cjs` 守门测试并纳入 `test:v18`；
									- **Task Horizon 事实源与过期 Fallback 研究（T-1671）**：在 `features/taskhorizon-cooperation.ts` 建立纯逻辑模型，确立单项目单一 Canonical Source 互斥原则杜绝双写冲突，建立连接四态机（waiting / ready / fallback / incompatible），确立 5 分钟安全 TTL 与断开连接严禁复活旧日历图层，输出 `docs/taskhorizon-canonical-source-and-fallback-study.md` 规范报告，新增 `tests/taskhorizon-canonical-fallback.test.cjs` 守门测试并纳入 `test:v18`；
									- **循证模板目录治理与身份研究（T-1679）**：在 `features/template-catalog-governance.ts` 建立纯逻辑治理模型，确立稳定 Slug 派生与跨语言解耦，落地中英计量单位同义归一化，确立同义目标判重算法与防重复创建准则，梳理循证行为科学溯源矩阵，实测全量 79 项内置模板 0 重复、0 Slug 冲突（上限 120 项），输出 `docs/template-catalog-governance-study.md` 规范报告，新增 `tests/template-catalog-governance.test.cjs` 守门测试并纳入 `test:v18`。

### 优化 (Optimized)
- **API v5 宿主未就绪快速失败（T-1670）**：在 `src/api.ts` 的 `recordEventsBatch` 中，统一在宿主未就绪、卸载中或已释放时快速失败（返回 Promise.reject），杜绝进入队列挂起；
	- **事件墓碑生命周期治理全量收官（T-1799）**：在 `features/tombstone-lifecycle.ts` 与 `src/model.ts` 规范化落地 `pruneEventTombstones` 纯函数，带有 externalRef 的外部身份墓碑享有绝对优先保活权，设定 10,000 条硬容量上限，超额时最旧纯 ID 墓碑安全出局，实测 25k 墓碑修剪仅耗时 2.1ms；
	- **本地版本升级**：版本号提升至 18.43.0，本地安装包构建与签名完成。

### 修复 (Fixed)
- **物理防抖单测对齐**：修复 `tests/recording-history-structure.test.cjs` 在单测环境下连续点击未等待 250ms 物理防抖导致的假失败，并为 mock host 补齐 `appendLifelogToJournal` 与 `lifelogJournal` 桩；
- **设计令牌规范引用**：修复 `tests/share-card.test.cjs` 里对 `.is-milestone[data-reduced-motion="true"]` 设计令牌 `var(--lc-checkin-gold-text)` 的规范引用；
- **桌面弹窗与事务环境对齐**：修复 `tests/desktop-dialog.test.cjs` 单行规则匹配与 `tests/storage-transaction.test.cjs` VM 环境缺少 `clearAnchorResolveCache` 导致的中断。

---

## [v18.42.0] - 2026-10-27

### 新增 (Added)
- **品牌图标体系固化（T-1640）**：32×32 单色矢量图标与 256×256 长春花紫高清头像权威固化；
- **CI/CD 全自动化守门（T-1652）**：GitHub Actions 权限最小化与并发取消自动化工作流完备；
- **样式可维护性提升（T-1653）**：SCSS 冗余规则削减 94%，产物体积稳居 680 KiB 预算之内，0 死类。

### 优化 (Optimized)
- **本地版本升级**：版本号提升至 18.42.0，本地构建与安装包就绪。

### 修复 (Fixed)
- **贡献指南与版本源同步**：`CONTRIBUTING.md` 更新至当前基线 v18.42.0，重申以 `main` 分支为单一主干。

---

## [v18.41.0] - 2026-10-27

### 新增 (Added)
- **独立英文 README 上线（T-1645）**：根目录新增 `README_en.md`，并在 `plugin.json` 映射 `"en_US": "README_en.md"`，英文环境直接呈现英文指南；
- **用户数据隐私与卸载指南核销（T-1643）**：逐桶明确存储、同步边界与卸载清理方式。

### 优化 (Optimized)
- **本地版本升级**：版本号提升至 18.41.0，本地构建与安装包就绪；
- **工具链文档基线同步**：`docs/toolchain-compatibility.md` 同步最新版本。

### 修复 (Fixed)
- **贡献指南与版本源同步**：`CONTRIBUTING.md` 更新至当前基线 v18.41.0，重申以 `main` 分支为单一主干。

---

## [v18.40.0] - 2026-10-27

### 新增 (Added)
- **多格式导出序列可等待（T-1655）**：JSON/CSV/Markdown/Loop/Obsidian 导出透传 Promise，多文件导出顺序执行并报告部分失败；
- **无障碍可访问树语义健全（T-1649）**：洞察日格、月历与热力图网格容器语义健全，1372 组无障碍审计完全通过。

### 优化 (Optimized)
- **本地版本升级**：版本号提升至 18.40.0，本地构建与安装包就绪。

### 修复 (Fixed)
- **贡献指南与版本源同步**：`CONTRIBUTING.md` 更新至当前基线 v18.40.0，重申以 `main` 分支为单一主干。

---

## [v18.39.0] - 2026-10-27

### 新增 (Added)
- **备份恢复全链路审计对齐（T-1647）**：对齐单主档与多桶 BackupEnvelope 导入校验、拒绝原因、持久化失败与本地快照恢复的全流程审计断言，`test:backup` 100% 恢复全绿；
- **错误分类与脱敏自愈闭环（T-1648）**：底层存储错误分类器与脱敏诊断通过全套测试验证。

### 优化 (Optimized)
- **集市版本平滑升级**：版本号提升至 18.39.0，满足思源社区集市（Bazaar）自动抓取与单调递增合规要求。

### 修复 (Fixed)
- **贡献指南与版本源同步**：`CONTRIBUTING.md` 更新至当前基线 v18.39.0，重申以 `main` 分支为单一主干。

---

## [v18.38.0] - 2026-10-27

### 新增 (Added)
- **长按触觉震动反馈（T-1942）**：移动端长按打卡卡片触发菜单时产生 20ms 轻微触觉震动（`navigator.vibrate`），触屏体验更细腻；
- **直达精确录入与补卡（T-1942）**：长按菜单首位增加“✍️ 精确记录与补记”，点击直接就地展开卡片精确数值面板并聚焦。

### 优化 (Optimized)
- **集市版本平滑升级**：版本号提升至 18.38.0，满足思源社区集市（Bazaar）自动抓取与单调递增合规要求。

### 修复 (Fixed)
- **贡献指南与版本源同步**：`CONTRIBUTING.md` 更新至当前基线 v18.38.0，重申以 `main` 分支为单一主干。

---

## [v18.37.0] - 2026-10-27

### 新增 (Added)
- **复盘 Bento Grid 三色便当盒数据看板**：Review 概览顶部数据统计卡片重构为 Bento Grid 现代三色便当盒布局，长春花紫、翡翠绿与阳光暖橙三色分层呈现，视觉冲击力显著提升。

### 优化 (Optimized)
- **CSS 深度瘦身**：清理多处跨块重复规则，产物体积稳固维持在 680 KiB 预算之内（696,148 bytes），0 死类；
- **集市版本平滑升级**：版本号提升至 18.37.0，满足思源社区集市（Bazaar）自动抓取与单调递增合规要求。

### 修复 (Fixed)
- **贡献指南与版本源同步**：`CONTRIBUTING.md` 更新至当前基线 v18.37.0，重申以 `main` 分支为单一主干。

---

## [v18.36.0] - 2026-10-27

### 新增 (Added)
- **暖橙同心水波纹底纹（T-1940，对齐 Issue #39 建议）**：Today 连续打卡看板大卡片融入三层同心水波纹底纹与火焰标志，大幅强化连续打卡的仪式感。

### 优化 (Optimized)
- **内嵌发丝边框立体层级（推进 T-1816）**：全插件卡片 elevation 注入 0.8px 半透明发丝边框，防止极简白底与纯黑 OLED 主题溶图；
- **集市版本平滑升级**：版本号提升至 18.36.0，满足思源社区集市（Bazaar）自动抓取与单调递增合规要求。

### 修复 (Fixed)
- **贡献指南与版本源同步**：`CONTRIBUTING.md` 更新至当前基线 v18.36.0，重申以 `main` 分支为单一主干。

---

## [v18.35.0] - 2026-10-27

### 新增 (Added)
- **思源多维数据库自动收集属性注入（Issue #39）**：打卡实时追加与批量同步日记 LifeLog 块时，自动注入 `custom-lv-checkin-item`、`custom-lv-checkin-val`、`custom-lv-checkin-date`、`custom-lv-checkin-unit` 与 `custom-lv-checkin-kind` 块属性，无缝对接思源 3.8.8+ 多维数据库自动收集。

### 优化 (Optimized)
- **集市版本平滑升级**：版本号提升至 18.35.0，满足思源社区集市（Bazaar）自动抓取与单调递增合规要求。

### 修复 (Fixed)
- **贡献指南与版本源同步**：`CONTRIBUTING.md` 更新至当前基线 v18.35.0，重申以 `main` 分支为单一主干。

---

## [v18.34.0] - 2026-10-27

### 新增 (Added)
- **组合包部分应用与冲突差异预览闭环（T-1632）**：支持在任意库中勾选组合包内特定项目、同名不同规则差异预览（`lc-checkin__pack-diff`）与直接编辑跳转，锁内原子提交失败整批回滚。

### 优化 (Optimized)
- **研发规范与帮助台账对账（T-1639, T-1642, T-1644）**：工具链兼容性、任务型用户指南与 FAQ、单主干贡献指引全面核销；
- **集市版本平滑升级**：版本号提升至 18.34.0，满足思源社区集市（Bazaar）自动抓取与单调递增合规要求。

### 修复 (Fixed)
- **贡献指南与版本源同步**：`CONTRIBUTING.md` 更新至当前基线 v18.34.0，重申以 `main` 分支为单一主干。

---

## [v18.33.0] - 2026-10-27

### 新增 (Added)
- **LifeLog 时间轴测试沙箱依赖补齐**：在 `tests/lifelog-timeline.test.cjs` 补齐 `../shared` 依赖注入，彻底根治沙箱加载失败。

### 优化 (Optimized)
- **报告来源偏好测试契约同步**：在 `tests/report-deviations.test.cjs` 同步最新 `REPORT_SOURCE_VALUES` 生产常量，保持断言与实现同源一致。

### 修复 (Fixed)
- **今日上下文菜单 mock 事件方法补齐**：在 `tests/today-context-menu.test.cjs` 补齐 `stopPropagation()`，保障键盘 Escape 防击穿测试安全运行；
- **贡献指南与版本源同步**：`CONTRIBUTING.md` 更新至当前基线 v18.33.0，重申以 `main` 分支为单一主干。

---

## [v18.32.0] - 2026-10-27

### 新增 (Added)
- **test:runner 脚本登记**：在 `package.json` 正式挂载 `test:runner` 命令，支持以 `pnpm run test:runner <files>` 进行子进程池化测试调度。

### 优化 (Optimized)
- **小驴全生态统领指令 100% 达成（Issue #38）**：包括获客关键词补齐、独立设置大窗、四别名安全挂载与注销、全生态 externalRef 命名空间收录、雷切小组件协同、32×32 单色矢量图标、custom-lv-checkin 块属性安全防线与 Bento 美学 8 项必修任务 100% 达成并通过验证，官方工单正式闭环；
- **集市版本平滑升级**：版本号提升至 18.32.0，满足思源社区集市（Bazaar）自动抓取与单调递增合规要求。

### 修复 (Fixed)
- **贡献指南与版本源同步**：`CONTRIBUTING.md` 更新至当前基线 v18.32.0，重申以 `main` 分支为单一主干。

---

## [v18.31.0] - 2026-10-27

### 新增 (Added)
- **技术文档全景索引中心上线（T-1935）**：上线 `docs/README.md`，全面梳理核心规范、生态契约、运维保障与历史归档四维矩阵；
- **测试批处理调度执行器（T-1934）**：落地 `scripts/run-tests.cjs`，提供子进程池化执行与轻量进度耗时统计。

### 优化 (Optimized)
- **弹窗标题栏统一包裹（Issue #38）**：在 `renderPageShellHead` 统一注入 `.lv-dialog-title-wrap` 弹性盒结构，深度对齐小驴全生态统领指令。

### 修复 (Fixed)
- **贡献指南与版本源同步**：`CONTRIBUTING.md` 更新至当前基线 v18.31.0，重申以 `main` 分支为单一主干。

---

## [v18.30.0] - 2026-10-27

### 新增 (Added)
- **打卡完成反馈弹窗 Bento 质感重构（T-1932，闭环 Issue #36 & #37）**：长春花紫（`#6366F1`）高光边框结合磨砂拟态（`backdrop-filter: blur(6px)`），圆角收敛至 12px，阴影呈现细腻悬浮微光（`0 8px 22px -4px rgba(99, 102, 241, 0.22)`）；左侧嵌入翡翠绿饱满对勾徽章（`#10B981`），中间以微胶囊呈现行动事实与当日进度，右侧提供柔和的“查看”与“撤销”按钮；严格保障 260ms 微弹跳动效与 reduced-motion 0ms 纯平切降级。

### 优化 (Optimized)
- **Dependabot 依赖安全审查与升级（T-1931）**：平滑升级 `serialize-javascript` 至 7.1.4 与 `source-map-js` 至 1.2.2，彻底修复 CVE-2026-93749 安全隐患，lockfile 重新校验通过；
- **CSS 结构化深度瘦身与预算防御（T-1933，推进 T-1813 第八切片）**：清理 `components.scss` 与 `maintenance-responsive.scss` 中跨段完全重复的单行规则，重复规则体积削减近 90%（从 664 字节降至 86 字节），产物体积严格维持在 680 KiB 硬预算以内（696,104 bytes），0 死类；
- **贡献指南规范同步（T-1930）**：`CONTRIBUTING.md` 更新至当前基线 v18.30.0，移除已淘汰的双机开发分支指引，统一明确以 `main` 分支为单一主干。

### 修复 (Fixed)
- **review-assistant 单测沙箱补齐 charts 依赖注入（T-1928，D-586）**：在 `tests/review-assistant.test.cjs` 的 VM 上下文中注入 `charts.ts` 导出的 `buildAnalyticsSnapshot`，彻底解决 T-1922 回顾安全降级引起的测试执行崩溃，`review-assistant.test.cjs` 恢复绿灯；
- **README 与 ui-docs 守门契约对齐（T-1929，D-587）**：在 `README.md` 的版本更新区块规范补齐新增、优化、修复完整分类链，满足 `tests/ui-docs.test.cjs` 断言要求。

---

## [v18.29.0] - 2026-10-26

### 优化 (Optimized)
- **集市自动索引版本号升级**：按集市更新规则单调递增至 18.29.0，彻底消除已上架版本被覆盖造成的索引失败；
- **顶栏品牌门面净化**：常规主顶栏移除紫色版本号徽标，恢复简洁开阔的 `[图标] 小驴打卡` 布局；
- **连续打卡卡片蜂蜜暖金重构**：清除泛白渐变冲突与模糊白色斑块，统一收敛为温润蜂蜜黄底色与深焦糖高对比度文字（符合 WCAG AAA）。

---

## [v18.28.0] - 2026-10-25

### 优化 (Optimized)
- **跨窗口快进合并伪冲突排雷**：吸收远端同步新事实时，仅在本地存在未落盘修改时才记录冲突审计，杜绝纯快进同步阶段的写放大；
- **回顾渲染分析快照安全降级**：根治 `renderReview` 在快照为空时错误强转 HTMLElement 导致的 `asOf.split` 运行时异常，建议采纳与后台刷新 100% 稳定；
- **全功能 E2E 走查与 Chrome 环境锁定**：使用独立隔离端口在真实思源内核 + Google Chrome 下完成全功能全链路端到端验收，全面禁用 Edge。

---

## [v18.27.0] - 2026-10-24

### 优化 (Optimized)
- **报告导出全来源筛选回显支持**：`buildWeeklyReportMarkdown` 扩展 `REPORT_SOURCES` 支持思阅/思播/微信读书/叶归等全部外部来源筛选；
- **趋势比对事件哈希预索引性能提升**：重构 `buildItemTrendSeries` 算法，消除内循环全量遍历，时间复杂度降至 O(N)。

---

## [v18.26.0] - 2026-10-24

### 优化 (Optimized)
- **习惯成熟度饱和曲线除零排雷**：修复 `computeHabitSaturation` 在非有限输入与 46 天目标基准时的除以零隐患，确保阶段进度绝对有界；
- **笔记推导一键绑定与五大外部集成闭环**：设置页全量达成开箱即用 0 阻力创建；
- **跨午夜生命周期纯净治理**：跨日自动清空残留回执与 LifeLog 块映射。

---

## [v18.25.0] - 2026-10-24

### 新增 (Added)
- **笔记推导一键创建绑定**：设置页笔记推导行提供“快速创建并绑定”按钮，自动生成标准二值笔记打卡项并完成绑定，实现五大外部集成 100% 极简闭环。

### 优化 (Optimized)
- **跨午夜残留清理与生命周期排雷**：跨日自动清空 `recentLifelogBlocks`、`recentRecord` 与 `pendingLocalItem*` 变量，消除内存累积与误撤销隔夜日记风险。

---

## [v18.24.0] - 2026-10-24

### 新增 (Added)
- **健康收件箱一键创建并绑定**：设置页健康收件箱行增设“快速创建并绑定”按钮，自动生成步数与体重打卡项并完成双向映射。

### 优化 (Optimized)
- **精力心流与跳过阻力范围越界排雷**：修复回顾分析看板在多维筛选下钻时越界读取全历史事件缺陷，严格守卫当前复盘时间范围；
- **Today 环形进度条硬件加速**：为 `.lc-checkin__overview-ring` 注入独立合成层与平滑贝塞尔微动效。

---

## [v18.23.0] - 2026-10-24

### 新增 (Added)
- **回顾页 Today Anchor 月份快速穿梭**：月份导航栏非当前月时动态显示 `[今天]` 快捷按钮，点击一键回到当月与今日；
- **微信读书三维一键创建绑定**：设置页微信读书行提供“快速创建并绑定”按钮，自动生成阅读时长（分钟）、完本书籍（本）与划线笔记（条）并完成绑定。

### 优化 (Optimized)
- **卡片打卡动作 250ms 物理连击防抖**：`runExclusiveAction` 核心调度引入时间戳防抖记忆，彻底杜绝手抖快速双击导致的重复提交。

---

## [v18.22.0] - 2026-10-23

### 新增 (Added)
- **7 款全生态开箱即用模板**：新增思阅精读、思播精听、闪卡复习、考证刷题、拾遗精读、人脉关怀、管家事务；
- **【小驴生态联动】专属组合包**：在场景组合包中增设 `ecosystem` 联动预设，中英文双语覆盖；
- **思播 Issue #180 官方播放事件即时结算**：监听 `siplayer:play/pause/ended`，暂停/结束时毫秒级结算，消灭 15s 定时器轮询等待；
- **设置页一键快速创建并绑定**：思阅和思播项目行提供“快速创建并绑定”按钮，0 摩擦自动创建分钟打卡项并启用绑定。

---

## [v18.21.0] - 2026-10-23

### 新增 (Added)
- **生态联邦统一事件信封广播**：`emitIntegrationEvent` 全面支持 Epoch 6 统一信封格式（`ECOSYSTEM_EVENTS`），打卡与撤销事实实时派发，支持小驴雷切等组件即时刷新；
- **LifeLog 轨迹零记录引导**：Today 页面无打卡时依然保留轻量抽屉与空态指引，提供直达日记跳转通道。

### 优化 (Optimized)
- **LifeLog 多行换行压平与冒号清洗**：备注换行符转为空格，项目名冒号转义为 `-`，杜绝破坏日记单块结构与 Marker 解析截断；
- **CSS 结构化深度瘦身**：合并容器查询，清理跨段完全重复规则，重复规则体积削减近 40%，为 680 KiB 维护硬上限释放出 1.2 KiB 缓冲区；
- **Today 搜索框极速打卡流**：Enter 键直达 NLP 推荐或聚焦单一匹配卡片，Escape 键一键清空搜索词，严格拦截中文输入法组字态。

---

## [v18.20.0] - 2026-10-23

### 新增 (Added)
- **跨插件联邦桥接**：全面接入 Epoch 6 跨插件联邦 SDK（`src/ecosystem-bridge-kit.ts`），实现 `siyuanCheckin`, `LvCheckin`, `lvCheckin`, `xiaolvCheckin` 四别名挂载与安全核验注销；
- **小驴雷切小组件**：向小驴雷切工作台安全注册 `checkin-daily-streaks` 连续坚持小组件，无强依赖优雅降级；
- **全生态 externalRef 命名空间收录**：正式收录 `exam:`, `cards:`, `glean:`, `contacts:`, `home:` 兄弟插件前缀，支持原子批量幂等入账；
- **思阅 SiReader v2.5.6 深度联动**：支持移动端生命周期 `reader:mobile-open/close`，提取书名自动标注打卡备注；
- **思播 SiMedia v2.0.9 事件驱动**：监听 `mediaChanged` 与 `playerDestroy`，自动提取视频音频标题入账，消灭后台空转轮询；
- **日记 LifeLog 双向闭环**：打卡/跳过事实实时追加至思源当日日记，支持分节标题、照片附件图文并茂展示、撤销打卡联动删除日记段落、一键批量同步与即时预览；
- **单色高灵动矢量图标**：顶栏与侧栏升级为 32×32 单色 `iconLvCheckin` 矢量图标；
- **思源桌面紧凑模式自适应**：无缝响应 `:root[data-ui-density="compact"]`，分屏 Tab 与弹窗自动降维为 30px 紧凑高度。

### 优化 (Optimized)
- **Bento 软性美学注入**：经典长春花紫（`#6366F1`）结合阳光蜜桃橙（`#FB8C00`）连续打卡卡片水波纹底纹；
- **LifeLog 语法兼容性**：项目名与冒号格式纯净化，保证 100% 兼容叶归等外部 Marker 解析器；
- **全量时间轴融合**：Review 回顾页 LifeLog 时间轴按日期自动卡片化分桶，与月历及热力图快速下钻联动；
- **输入法组字态安全拦截**：输入框键盘事件严格守卫 `isComposing`。

---

## [v18.19.0] - 2026-10-20

### 新增
- **多桶版本化备份与原子回滚**：支持多桶版本化 `BackupEnvelope`（v1）协议，逐桶分类处理策略（覆盖/合并/跳过）与原子事务回滚；
- **心流与精力轻量自评**：展开面板提供可选 1~5 档主观精力记录，并在复盘中呈现精力分布与平均分看板；
- **Sigmoid 饱和成长曲线**：逻辑斯蒂饱和函数计算 0~100 习惯稳固度与三阶段成熟模型（萌芽/爬坡/扎根）；
- **4 档色阶年度热力图**：支持紫罗兰、经典绿、暖阳、水墨 4 档色板，日格无障碍键盘/点击快速钻取事实明细；
- **历史排期日历矩阵补卡**：月历矩阵三态循环点选，单次原子 mutation 批量持久化。

### 优化与修复
- **顶栏图标稳定性与重绘防御**：消除横向溢出导致的纵向滚动，后台轮询增加活动输入守卫，修复窄屏 Tab/弹窗规则；
- **全表面视觉系统收口**：五级动作按钮语义体系、长表单分节、导航溢出渐变指引与宿主容器三档密度。

---

## [v18.18.0] - 2026-10-19

### 核心交付
- **Task Horizon 合作提供端协议就绪**：完成 C-01 变更广播、C-02 生命周期、C-03 日历投影增量字段与 W-03 严格时间校验；
- **日期与时区正确性**：公历有效性校验、DST 算术消除物理毫秒漂移、数值戒除与修订单位同源；
- **多表面交互隔离**：多 Root 搜索/焦点隔离与后台刷新草稿保护。
