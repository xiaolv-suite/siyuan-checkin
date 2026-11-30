# 小驴打卡 v18.46.11

本版本为小驴全生态 `v4.0` 主包大瘦身与底座合龙正式版：

- **主包净瘦身 > 1.04 MB 与确定性分包**：独立 `lv-ui-lite` 并拆出 8 路 `0 require` 动态 chunk（缺失显式报错+重试）；
- **清零同步 `window.confirm` 与 Fail-Closed 增量同步**：17 处确认迁入异步弹窗，任务块增量同步严格保护 Task Horizon 优先级/备注/子块；
- **v4.0 底座同步**：`lv-notice-kit` 瘦身至 `172.73 KiB`、`ui/lv-ui.ts` 瘦身至 `14.65 KB`、Task Horizon 3 项兼容及块助手右槽 `8px` 安全走廊，保持 `disabledInPublish: false` 与 0 `:has(`。

存储向前兼容，最低思源版本为 3.8.4。

**SHA-256**：`b9eea08288b39339419f437f66f6e91874e285f528a8c96e814709254c9e1e43`
