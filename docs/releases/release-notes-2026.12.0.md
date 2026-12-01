# 小驴打卡 v2026.12.0

本版本为全生态 `2026.12.0` 统一日历版本（安全止血与底座一致性升级）：

- **同步边界与安全止血固化**：巩固 `occasion-siyuan-sync.ts`、`index.ts` 与 `bind-editor.ts` 的 P0/P1 安全止血守卫，补齐回归测试与 `/api/notebook/lsNotebooks` 严密测试桩；
- **全生态 `lv-kit` 底座同步**：同步 `lv-kit-compass.js`（`listOpenNotebooksStrict` 严格 Fail-Closed 闭库拦截）、`lv-kit-reconcile.js`、`lv-notice-kit.ts` 与 `lv-ai-router.ts`，保持 `disabledInPublish: false` 与 0 `:has(`。

存储向前兼容，最低思源版本为 3.8.4。

**SHA-256**：`1301c61479719952b673c71961c30b9f09f357cba55d1af103dee275112f1d43`
