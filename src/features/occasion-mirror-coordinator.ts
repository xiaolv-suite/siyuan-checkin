import type {Occasion} from "../occasions";
import {syncOccasionToSiyuanBlock} from "./occasion-siyuan-sync";
import type {KernelPost} from "./note-anchor";

export const MIRROR_JOURNAL_NAME = "occasion-mirror-identities-v1.json";
export interface MirrorIdentity {itemId: string; phase: "reserved" | "bound"; blockId?: string; bookDocId?: string}
export interface MirrorJournal {v: 1; entries: MirrorIdentity[]}
export function readMirrorJournal(raw: unknown): MirrorJournal {
    if (raw == null) return {v: 1, entries: []};
    const value = raw as MirrorJournal;
    if (value.v !== 1 || !Array.isArray(value.entries) || value.entries.length > 10000) throw Error("mirror-journal-invalid");
    const ids = new Set<string>();
    for (const entry of value.entries) {
        if (!entry || typeof entry.itemId !== "string" || !entry.itemId || ids.has(entry.itemId) || !["reserved", "bound"].includes(entry.phase) || entry.phase === "bound" && !entry.blockId) throw Error("mirror-journal-invalid");
        ids.add(entry.itemId);
    }
    return structuredClone(value);
}
/** Restoring older local data must never erase an already-sent creation identity. */
export function assertMirrorRestore(current: MirrorJournal, incoming: MirrorJournal): void {
    for (const old of current.entries) {
        const next = incoming.entries.find((entry) => entry.itemId === old.itemId);
        if (!next || old.blockId && next.blockId !== old.blockId || old.bookDocId && next.bookDocId !== old.bookDocId) throw Error("mirror-restore-would-lose-identity");
    }
}
let fallback = Promise.resolve();
const MIRROR_LEASE_STORAGE_KEY = "siyuan-checkin-occasion-mirror-lease-v1";
const MIRROR_LEASE_CHANNEL_NAME = "siyuan-checkin-occasion-mirror-v1";
const MIRROR_LEASE_TTL_MS = 10000;
const MIRROR_LEASE_WAIT_MS = 4000;

function runInLocalQueue<T>(task: () => Promise<T>): Promise<T> {
    const next = fallback.then(task, task);
    fallback = next.then(() => undefined, () => undefined);
    return next;
}

async function runWithStorageLeaseLock<T>(task: () => Promise<T>): Promise<T> {
    let storage: Storage | undefined;
    try {
        storage = typeof localStorage !== "undefined" ? localStorage : undefined;
    } catch {
        storage = undefined;
    }
    if (!storage) return task();
    const owner = `mirror_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
    const bc = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel(MIRROR_LEASE_CHANNEL_NAME) : undefined;
    const deadline = Date.now() + MIRROR_LEASE_WAIT_MS;
    let acquired = false;
    while (Date.now() <= deadline) {
        const now = Date.now();
        try {
            const raw = storage.getItem(MIRROR_LEASE_STORAGE_KEY);
            let existing: {owner?: string; expiresAt?: number} | undefined;
            if (raw) {
                try { existing = JSON.parse(raw) as {owner?: string; expiresAt?: number}; } catch { existing = undefined; }
            }
            if (!existing || typeof existing.expiresAt !== "number" || existing.expiresAt <= now || existing.owner === owner) {
                const candidate = JSON.stringify({owner, expiresAt: now + MIRROR_LEASE_TTL_MS});
                storage.setItem(MIRROR_LEASE_STORAGE_KEY, candidate);
                const confirmed = storage.getItem(MIRROR_LEASE_STORAGE_KEY);
                if (confirmed === candidate) {
                    acquired = true;
                    break;
                }
            }
        } catch {
            // localStorage 不可写时直接退化为本地串行队列（非安全上下文不硬拒绝）
            bc?.close();
            return task();
        }
        await new Promise<void>((resolve) => {
            const timer = setTimeout(() => {
                bc?.removeEventListener("message", onRelease);
                resolve();
            }, 40);
            const onRelease = () => {
                clearTimeout(timer);
                bc?.removeEventListener("message", onRelease);
                resolve();
            };
            bc?.addEventListener("message", onRelease);
        });
    }
    try {
        // 租约竞争超时后仍降级串行执行而不是硬拒绝（非安全上下文 HTTP 局域网可用性优先）
        return await task();
    } finally {
        if (acquired) {
            try {
                const current = storage.getItem(MIRROR_LEASE_STORAGE_KEY);
                if (current && current.includes(owner)) storage.removeItem(MIRROR_LEASE_STORAGE_KEY);
            } catch { /* ignore */ }
            try { bc?.postMessage({type: "released", owner}); } catch { /* ignore */ }
        }
        try { bc?.close(); } catch { /* ignore */ }
    }
}

export function withOccasionMirrorLock<T>(task: () => Promise<T>): Promise<T> {
    if (typeof navigator !== "undefined" && navigator.locks && typeof navigator.locks.request === "function") {
        let invoked = false;
        try {
            return (navigator.locks.request("siyuan-checkin-occasion-mirror-v1", () => {
                invoked = true;
                return task();
            }) as Promise<T>).catch((err) => {
                if (invoked) throw err;
                return runInLocalQueue(() => runWithStorageLeaseLock(task));
            });
        } catch {
            if (!invoked) return runInLocalQueue(() => runWithStorageLeaseLock(task));
        }
    }
    return runInLocalQueue(() => runWithStorageLeaseLock(task));
}
export interface MirrorCoordinatorDeps {
    post: KernelPost;
    lock<T>(task: () => Promise<T>): Promise<T>;
    freshItem(itemId: string): Promise<Occasion | undefined>;
    readJournal(): Promise<unknown>;
    saveJournal(journal: MirrorJournal): Promise<void>;
    bind(itemId: string, blockId: string): Promise<void>;
}
export function createOccasionMirrorCoordinator(deps: MirrorCoordinatorDeps) {
    return (itemId: string, options: {notebookId: string; todayKey: string; nowMs: number; bookDocId?: string}) => deps.lock(async () => {
        const item = await deps.freshItem(itemId);
        if (!item) return {ok: false, reason: "occasion-deleted"};
        const journal = readMirrorJournal(await deps.readJournal());
        let entry = journal.entries.find((row) => row.itemId === itemId);
        const blockId = entry?.blockId || item.blockId;
        const result = await syncOccasionToSiyuanBlock(deps.post, {...item, ...(blockId ? {blockId} : {})}, {
            ...options, bookDocId: entry?.bookDocId || options.bookDocId,
            // A durable reservation without a receipt is an unknown creation,
            // never permission to replay append. Attribute lookup may reconcile it.
            allowAppend: !entry,
            beforeAppend: async () => {
                if (!entry) { entry = {itemId, phase: "reserved"}; journal.entries.push(entry); }
                await deps.saveJournal(journal);
            },
            onAppended: async (createdId, bookDocId) => {
                entry!.blockId = createdId; entry!.bookDocId = bookDocId; entry!.phase = "bound";
                await deps.saveJournal(journal);
            },
        });
        if (result.blockId) {
            if (!entry) {entry = {itemId, phase: "bound"}; journal.entries.push(entry);}
            entry.blockId = result.blockId; entry.phase = "bound";
            if (result.bookDocId) entry.bookDocId = result.bookDocId;
            await deps.saveJournal(journal);
            try { await deps.bind(itemId, result.blockId); }
            catch { return {...result, ok: false, reason: "binding-persist-not-confirmed"}; }
        }
        return result;
    });
}

export type OccasionMirrorFailureCategory = "missing-store" | "kernel-read" | "kernel-write" | "lock" | "journal" | "unknown";

/** 将事项镜像底层异常分类为有限、脱敏的错误类别，严禁携带用户路径/文档内容/凭据。 */
export function classifyOccasionMirrorFailure(error: unknown): OccasionMirrorFailureCategory {
    const raw = error instanceof Error ? error.message : typeof error === "string" ? error : "";
    const msg = raw.toLowerCase();
    if (msg.includes("occasion-store-not-confirmed") || msg.includes("missing") || msg.includes("404")) {
        return "missing-store";
    }
    if (msg.includes("file-write") || msg.includes("write-rejected") || msg.includes("readback-mismatch") || msg.includes("binding-persist") || msg.includes("write-failed")) {
        return "kernel-write";
    }
    if (msg.includes("file-read-") || msg.includes("file-json-") || msg.includes("kernel-read") || msg.includes("read-failed") || msg.includes("http-5") || msg.includes("http-4") || msg.includes("read-unavailable")) {
        return "kernel-read";
    }
    if (msg.includes("lock") || msg.includes("mirror-cross-window")) {
        return "lock";
    }
    if (msg.includes("journal") || msg.includes("identity")) {
        return "journal";
    }
    return "unknown";
}

/** 格式化事项镜像诊断明细，保留既有前缀兼容性并附带脱敏枚举类别。 */
export function formatOccasionMirrorDiagnosticDetail(error: unknown): string {
    const category = classifyOccasionMirrorFailure(error);
    return `occasion-mirror-recovery-pending:${category}`;
}
