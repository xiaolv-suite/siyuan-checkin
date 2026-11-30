# 小驴打卡 v2026.11.1

本版本为小驴全生态 `v4.1` 统一日历版本里程碑正式版（全生态 8 款插件自本版起统一启用 `YYYY.M.N` 日历版本号）：

- **任务块勾选并发锁与规则封顶**：`handleProtyleTaskCheckboxClick` 接入 `enqueueMutation` 写锁防竞态；统一冷冻上限封顶口径，专注时长换算兼容中英文与枚举 `unit`；
- **跳过快捷标签语义键国际化**：写入 `#skip/time` / `#skip/health` / `#skip/rest` 语义键并双向兼容历史中文标签；
- **外链协议白名单与 v4.1 底座升级**：`openExternalUrl` 限制 `http/https` 协议并移除全局 `window` 挂载，同步 v4.1 `lv-kit` 底座加固，保持 `disabledInPublish: false` 与 0 `:has(`。

存储向前兼容，最低思源版本为 3.8.4。

**SHA-256**：`8dcdf5ff4d306342f7fbe4f017dd76a1731d4aa4502b0bfc9154fc5d779ffd52`
