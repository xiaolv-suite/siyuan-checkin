# 小驴打卡 v18.46.12

本版本为小驴全生态 `v4.0.1` 专项合龙正式版：

- **底座开关思源磁盘持久化（防动态端口重启复位）**：块助手与生态开关落盘至 `/data/storage/petal/lv-kit-prefs.json`（配 `explicitWriteEpoch` 竞态防线），动态端口重启清空 `localStorage` 后不再复位；
- **块助手资产库上架「超级块制卡」**：同步 `make-superblock-card` 动作目录（支持只读拦截与批量），保持 `disabledInPublish: false` 与 0 `:has(`。

存储向前兼容，最低思源版本为 3.8.4。

**SHA-256**：`168216d9d16f173030ec370727e93acfe600841c91093b81fb1fcc7928fb4840`
