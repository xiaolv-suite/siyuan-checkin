# 兼容读历史快照 fixtures（T-W3-13 第二批 / 2027.1.1 收尾）

本目录保存小驴打卡主持久化边界的**真实历史版本快照**，供兼容读门禁与加载器回归使用。
只覆盖仓库 git 历史中实际存在过的 schema 形态，不凭空构造版本号。

| 文件 | 边界 | 版本 | 来源与说明 |
|---|---|---|---|
| `checkin-store.v2.json` | 主档 `checkin-store` | v2（历史） | 仓内首个提交 `4029cd10`（v0.1.0）起至 D-216（`4874ecf2`，2026-09-19）前的主档版本；事件无 `kind` 字段。 |
| `checkin-store.v3.json` | 主档 `checkin-store` | v3（当前 `STORE_VERSION`） | D-216（`4874ecf2`，T-1220）起引入跳过事件 `kind: "skip"` 的当前形态。 |
| `dock-tomato-completion.v1.json` | 番茄完成诊断 `checkin-focus-diagnostics` | schemaVersion 1 | 番茄完成诊断档案 v1 历史形态（仅 `issues`，无 `resolvedIdentities`/`clearedAt`）；v2 改造见 `1f78d5fa`。 |
| `dock-tomato-completion.v2.json` | 番茄完成诊断 `checkin-focus-diagnostics` | schemaVersion 2（当前） | 当前 `DockTomatoCompletionIssueArchive` 形态，含 `resolvedIdentities` / `clearedAt`。 |

兼容读口径：
- 主档 v2（N-1）经 `parseStoredCheckinStore` 的 `compatVersions:[1,2]` + 串行 `migrate` 升级到 v3；
  v1/缺 `version` 为既有 `normalizeStore` 长期容忍的旧形态，归入兼容链；未知/未来版本（如 v4、`"3"`）
  fail-closed，原文隔离到 `checkin-store.quarantine.json`，不覆盖原主档。
- 番茄完成诊断档案 v1（N-1）经 `parsePersistedDockTomatoCompletionIssues` 的 `compatVersions:[1]` +
  `migrate`（复用既有 `normalizeCompletionIssueArchive`）迁移到 v2；未知/未来 `schemaVersion`（如 3、`"2"`）
  fail-closed，原文隔离到 `checkin-focus-diagnostics.quarantine.json`，且会话内不再覆盖该文件。
- 仓内 `BroadcastChannel` 唯一业务用途是 `src/features/occasion-mirror-coordinator.ts` 的跨窗口租约锁
  （lease lock），不是失效广播，故不迁 `lv-window-bus`。
