/**
 * T-W2-12：同步友好落盘汇聚层（小驴打卡）
 *
 * CheckinPlugin 的非 L0 `loadData` / `saveData` 统一经此按 storageName 复用
 * `lvSyncSafePersist`：
 * - 通过 eventBus 适配器监听 `sync-start` / `sync-end`（事件总线仅订阅一次，
 *   同步开始后新建的 key 也会立即进入同步暂存态）；
 * - 同步期间只暂存最新值不写盘，`sync-end` 后默认 2500ms 合并为一次写入；
 * - 写前按稳定摘要短路：与已落盘内容相同 0 写盘；
 * - `loadData` 读到值即登记已落盘基线；`dispose()` 清理监听/定时器并拒绝后续写盘。
 */

import {
    lvSyncSafePersist,
    type LvSyncSafePersist,
    type LvSyncSafePersistResult,
} from "../render/core/lv-sync-safe-persist";

export interface SyncSafeEventBusLike {
    on?: (type: string, listener: (event: unknown) => void) => void;
    off?: (type: string, listener: (event: unknown) => void) => void;
}

export type SyncSafeWriter = (key: string, value: unknown) => Promise<unknown> | unknown;

function disposedResult(): LvSyncSafePersistResult {
    return {
        wrote: false,
        skippedSameHash: false,
        deferredBySync: false,
        coalesced: false,
        hash: "",
        reason: "disposed",
    };
}

export class SyncSafeStorageHub {
    private readonly writer: SyncSafeWriter;
    private readonly bus: SyncSafeEventBusLike | null;
    private readonly stores = new Map<string, LvSyncSafePersist<unknown>>();
    private readonly onSyncStart = (): void => {
        if (this.disposed) return;
        this.syncing = true;
        for (const store of this.stores.values()) store.handleSyncStart();
    };
    private readonly onSyncEnd = (): void => {
        if (this.disposed) return;
        this.syncing = false;
        for (const store of this.stores.values()) store.handleSyncEnd();
    };
    private attached = false;
    private syncing = false;
    private disposed = false;

    constructor(writer: SyncSafeWriter, eventBus?: SyncSafeEventBusLike | null) {
        this.writer = writer;
        this.bus = eventBus && typeof eventBus.on === "function" ? eventBus : null;
        if (this.bus) {
            try {
                this.bus.on?.("sync-start", this.onSyncStart);
                this.bus.on?.("sync-end", this.onSyncEnd);
                this.attached = true;
            } catch {
                this.attached = false;
            }
        }
    }

    private getStore(key: string): LvSyncSafePersist<unknown> {
        let store = this.stores.get(key);
        if (!store) {
            store = lvSyncSafePersist<unknown>({
                write: async (value) => { await this.writer(key, value); },
                eventTarget: null,
            });
            this.stores.set(key, store);
            if (this.syncing) store.handleSyncStart();
        }
        return store;
    }

    /** 暂存或立即落盘；同步中返回 deferredBySync，不调用 writer。 */
    save(key: string, value: unknown): Promise<LvSyncSafePersistResult> {
        if (this.disposed) return Promise.resolve(disposedResult());
        return this.getStore(key).save(value);
    }

    /** 登记已从磁盘读到的基线（同内容后续保存 0 写盘）。 */
    markPersisted(key: string, value: unknown): void {
        if (this.disposed) return;
        this.getStore(key).markPersisted(value);
    }

    /** 主动冲刷指定 key（或全部 key）；同步中只返回 deferred。 */
    async flush(key?: string): Promise<void> {
        const targets = key !== undefined
            ? (this.stores.has(key) ? [this.stores.get(key)!] : [])
            : [...this.stores.values()];
        await Promise.all(targets.map((store) => store.flush().catch(() => undefined)));
    }

    /** 移除 key 并解绑其监听/定时器（用于 removeData 后避免 pending 复活）。 */
    forget(key: string): void {
        const store = this.stores.get(key);
        if (!store) return;
        store.dispose();
        this.stores.delete(key);
    }

    isSyncing(): boolean {
        return this.syncing;
    }

    hasPending(): boolean {
        for (const store of this.stores.values()) {
            if (store.hasPending()) return true;
        }
        return false;
    }

    dispose(): void {
        if (this.disposed) return;
        this.disposed = true;
        this.syncing = false;
        if (this.attached && this.bus) {
            try {
                this.bus.off?.("sync-start", this.onSyncStart);
                this.bus.off?.("sync-end", this.onSyncEnd);
            } catch {
                /* ignore */
            }
        }
        this.attached = false;
        for (const store of this.stores.values()) store.dispose();
        this.stores.clear();
    }
}
