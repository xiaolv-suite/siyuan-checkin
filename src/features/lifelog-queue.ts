/**
 * DK3（doc#168 v5）：LifeLog 写入队列的串行闸门。
 *
 * 从 `index.ts::queuePendingLifelogWrite` 原样提取，行为保持不变：
 * - 入队时不做判定，轮到执行时才检查取消、撤销与卸载状态；
 * - 取消/撤销命中时同时清理 pending 与 undone 标记；
 * - 单次写入失败被吞掉，不阻断队列后续写入。
 * 串行链由调用方持有（`lifelogQueue`），本模块不引入时钟、DOM 或存储依赖。
 */
export interface PendingLifelogWriteEntry {
    cancelled: boolean;
}

export interface LifelogQueueState<TEntry extends PendingLifelogWriteEntry> {
    pending: Map<string, TEntry>;
    undone: Set<string>;
}

export function enqueuePendingLifelogWrite<TEntry extends PendingLifelogWriteEntry>(
    tail: Promise<void>,
    state: LifelogQueueState<TEntry>,
    eventId: string,
    entry: TEntry,
    isStopped: () => boolean,
    write: () => Promise<void>,
): Promise<void> {
    return tail.then(async () => {
        if (entry.cancelled || state.undone.has(eventId) || isStopped()) {
            state.pending.delete(eventId);
            state.undone.delete(eventId);
            return;
        }
        await write().catch(() => undefined);
        state.pending.delete(eventId);
    }).catch(() => undefined);
}
