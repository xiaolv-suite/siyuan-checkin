---
name: lv-checkin
description: 小驴打卡（siyuan-checkin）只读 MCP 能力 lv_checkin：查询打卡统计、项目、单项历史与近期重要日子；全部只读，不修改打卡事实。
---

# 小驴打卡 · lv_checkin 只读 MCP Skill

## 何时使用
- 用户询问今天/最近应做与已完成的打卡项、连续记录、单项历史或即将到来的生日/纪念日/日程时。
- 需要只读读取插件自身 petal 存储（`checkin-store`、`checkin-events-manifest`、`events/*.json`、`checkin-occasions`）时。
- 不要用本能力写入打卡；本能力不提供写 action。

## MCP 能力
- 内核插件入口：`kernel.js`（`src/kernel.ts`）
- Capability：`lv_checkin`
- 工具名由思源内核拼装：`plugin__siyuan_checkin__lv_checkin__<hash>`
- 统一信封：成功 `{"ok":true,"action":"...","data":{...}}`；失败 `{"ok":false,"action":"...","error":{"code":"...","message":"..."}}`

### Actions（全部 `[read]`）
| action | 用途 | 主要参数 |
|---|---|---|
| `stats` | 活跃/归档项目数、今日应做/完成、窗口事件数、事项总数、是否分片、`dataPartial` | `days`（默认 30，7–90） |
| `list_items` | 打卡项元信息（不返回事件附件） | `includeArchived`、`group`、`limit`、`offset`/`cursor` |
| `get_item_history` | 单项详情与最近 `days` 天历史事件（备注 ≤200 字脱敏） | `itemId`（别名 `id`）、`days`（默认 30，1–180） |
| `list_occasions` | 未来 `days` 天生日/纪念日/日程，含 `hasContextBlock` 访问校验 | `days`（默认 30，1–90）、`includeDisabled`、`limit`、`offset`/`cursor` |

分页上限：`limit` 1–50（默认 20）；`offset` 0–100000，或使用上一页 `nextCursor`。

### 示例
```json
{"action":"stats","days":30}
{"action":"list_items","includeArchived":false,"limit":20}
{"action":"get_item_history","itemId":"<item-id>","days":30}
{"action":"list_occasions","days":30}
```

## 安全与数据边界
- 全部 action 只读：不写任何数据、不改用户 Markdown、不返回打卡照片附件。
- 事件备注截断 ≤200 字并脱敏；尊重项目/事件/事项墓碑（删除后不复活、不返回）。
- 对 `noteAnchor.blockId`、事项 `blockId`/`contextBlockId` 执行 `lsNotebooks` + 实时 `blocks.box` 校验；加密/关闭/锁定或不可读笔记本 fail-closed 视为不可访问。
- manifest/分片读取失败返回 `dataPartial:true`，不把未知当 0。

## 参考
- 内核定义：`src/kernel.ts`（`lv_checkin`）
- 共享 MCP 封装：`src/render/lv-kernel-mcp.ts`
- 身份与打卡约定：`docs/identity-and-merge.md`、`docs/api-v5.md`
