import {
    deduplicateExternalRefs,
    normalizeEvent,
    normalizeEventTombstones,
    normalizeStore,
} from "../model";
import type {CheckinEvent, CheckinEventTombstone, CheckinStore} from "../types";

export const SHARD_COALESCE_MS = 2000;
export const SHARD_COALESCE_MAX_ITEMS = 10;
export const SHARD_BACKUP_RETENTION_DAYS = 30;
/* CI-A-03：manifest 分片清单之外的目录兜底扫描间隔；启动后首次水合必扫一次，其余低频扫描。 */
export const HYDRATE_FALLBACK_SCAN_INTERVAL_MS = 30000;
export const SHARD_MANIFEST_STORAGE_NAME = "checkin-events-manifest";
export const SHARD_DEVICE_ID_STORAGE_NAME = "checkin-shard-device-id";
export const SHARD_MIGRATION_BAK_STORAGE_NAME = "checkin-store-pre-shard.bak.json";
export const OCCASIONS_MIGRATION_BAK_STORAGE_NAME = "checkin-occasions-pre-converge.bak.json";

const SHA256_K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

function utf8Bytes(str: string): Uint8Array {
    if (typeof TextEncoder !== "undefined") {
        return new TextEncoder().encode(str);
    }
    const bytes: number[] = [];
    for (let i = 0; i < str.length; i += 1) {
        const c = str.charCodeAt(i);
        if (c < 0x80) {
            bytes.push(c);
        } else if (c < 0x800) {
            bytes.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f));
        } else if (c >= 0xd800 && c <= 0xdbff && i + 1 < str.length) {
            const c2 = str.charCodeAt(++i);
            const cp = 0x10000 + (((c & 0x3ff) << 10) | (c2 & 0x3ff));
            bytes.push(0xf0 | (cp >> 18), 0x80 | ((cp >> 12) & 0x3f), 0x80 | ((cp >> 6) & 0x3f), 0x80 | (cp & 0x3f));
        } else {
            bytes.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
        }
    }
    return new Uint8Array(bytes);
}

/** Pure TypeScript FIPS 180-4 SHA-256 (zero node:crypto dependency). */
export function sha256Hex(input: string): string {
    const msg = utf8Bytes(input);
    const bitLen = msg.length * 8;
    const padLen = ((msg.length + 8) >> 6) + 1;
    const padded = new Uint8Array(padLen * 64);
    padded.set(msg);
    padded[msg.length] = 0x80;
    const view = new DataView(padded.buffer);
    view.setUint32(padded.length - 8, Math.floor(bitLen / 0x100000000), false);
    view.setUint32(padded.length - 4, bitLen >>> 0, false);

    let h0 = 0x6a09e667;
    let h1 = 0xbb67ae85;
    let h2 = 0x3c6ef372;
    let h3 = 0xa54ff53a;
    let h4 = 0x510e527f;
    let h5 = 0x9b05688c;
    let h6 = 0x1f83d9ab;
    let h7 = 0x5be0cd19;

    const w = new Uint32Array(64);
    for (let offset = 0; offset < padded.length; offset += 64) {
        for (let i = 0; i < 16; i += 1) {
            w[i] = view.getUint32(offset + i * 4, false);
        }
        for (let i = 16; i < 64; i += 1) {
            const s0 = ((w[i - 15] >>> 7) | (w[i - 15] << 25)) ^ ((w[i - 15] >>> 18) | (w[i - 15] << 14)) ^ (w[i - 15] >>> 3);
            const s1 = ((w[i - 2] >>> 17) | (w[i - 2] << 15)) ^ ((w[i - 2] >>> 19) | (w[i - 2] << 13)) ^ (w[i - 2] >>> 10);
            w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
        }
        let a = h0;
        let b = h1;
        let c = h2;
        let d = h3;
        let e = h4;
        let f = h5;
        let g = h6;
        let h = h7;
        for (let i = 0; i < 64; i += 1) {
            const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
            const ch = (e & f) ^ (~e & g);
            const temp1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
            const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
            const maj = (a & b) ^ (a & c) ^ (b & c);
            const temp2 = (S0 + maj) >>> 0;
            h = g;
            g = f;
            f = e;
            e = (d + temp1) >>> 0;
            d = c;
            c = b;
            b = a;
            a = (temp1 + temp2) >>> 0;
        }
        h0 = (h0 + a) >>> 0;
        h1 = (h1 + b) >>> 0;
        h2 = (h2 + c) >>> 0;
        h3 = (h3 + d) >>> 0;
        h4 = (h4 + e) >>> 0;
        h5 = (h5 + f) >>> 0;
        h6 = (h6 + g) >>> 0;
        h7 = (h7 + h) >>> 0;
    }
    return [h0, h1, h2, h3, h4, h5, h6, h7].map((n) => n.toString(16).padStart(8, "0")).join("");
}

export interface CheckinEventShardFile {
    format: "siyuan-checkin-event-shard";
    version: 1;
    deviceId: string;
    shardMonth: string;
    updatedAt: string;
    seq: number;
    events: CheckinEvent[];
    eventTombstones: CheckinEventTombstone[];
}

export interface ShardMigrationReconciliationSummary {
    legacyEventCount: number;
    shardTotalEventCount: number;
    dedupedCount: number;
    conflictCopiesConsumed: number;
    healedConflictEvents: number;
    shardCount: number;
    deviceId: string;
    rollbackAnchor: {
        storageKey: string;
        sha256: string;
        capturedAt: string;
        expiresAt: string;
    };
}

export interface CheckinShardRevision {
    updatedAt: string;
    seq: number;
}

export interface CheckinShardManifest {
    format: "siyuan-checkin-shard-manifest";
    version: 1;
    sharded: boolean;
    migratedAt?: string;
    deviceIds: string[];
    shardKeys: string[];
    /* CI-A-03：分片修订号随 manifest 下发，用于水合缓存脏检查，避免每次写入全量读分片。 */
    shardRevisions?: Record<string, CheckinShardRevision>;
    lastSummary?: ShardMigrationReconciliationSummary;
}

export interface ShardMigrationBackupEnvelope {
    format: "siyuan-checkin-shard-migration-bak";
    version: 1;
    kind: "store" | "occasions";
    capturedAt: string;
    expiresAt: string;
    retentionDays: number;
    sha256: string;
    payload: unknown;
    reconciliation?: ShardMigrationReconciliationSummary;
}

export type ShardFlushReason = "normal" | "coalesce" | "delete" | "remove" | "reset" | "restore" | "import" | "unload";

/** CI-A-01：原始文件读取必须是三态，不能把读失败伪装成 404/不存在。 */
export type ShardRawFileRead =
    | {status: "ok"; text: string}
    | {status: "missing"}
    | {status: "error"; reason?: string};

export type ShardReadResult =
    | {status: "ok"; shard: CheckinEventShardFile; rawText?: string}
    | {status: "missing"}
    | {status: "error"; reason: string}
    | {status: "corrupt"; reason: string; rawText?: string; backupKey?: string};

export interface EventShardTransport {
    loadJson: (key: string) => Promise<unknown>;
    saveJson: (key: string, value: unknown) => Promise<unknown>;
    removeJson?: (key: string) => Promise<unknown>;
    listDirFiles?: (relDir: string) => Promise<string[]>;
    /* 兼容旧测试桩（string=存在、null=不存在）；生产 transport 必须返回显式三态。 */
    readRawFile?: (relPath: string) => Promise<ShardRawFileRead | string | null | undefined>;
    writeRawFile?: (relPath: string, content: string) => Promise<void>;
    removeRawFile?: (relPath: string) => Promise<void>;
    setTimer?: (fn: () => void, ms: number) => unknown;
    clearTimer?: (handle: unknown) => void;
    nowMs?: () => number;
}

export function classifyRawFileResponse(status: number, text: string): ShardRawFileRead {
    if (status === 404) return {status: "missing"};
    if (!Number.isFinite(status) || status < 200 || status >= 300) {
        return {status: "error", reason: `http-${status}`};
    }
    const rawText = typeof text === "string" ? text : "";
    if (/^\s*\{\s*"code"\s*:\s*404\b/.test(rawText)) return {status: "missing"};
    if (/^\s*\{\s*"code"\s*:\s*-?\d+\b/.test(rawText)) {
        try {
            const parsed = JSON.parse(rawText) as {code?: unknown; events?: unknown; format?: unknown};
            if (parsed && typeof parsed === "object" && typeof parsed.code === "number"
                && parsed.code !== 0 && parsed.events === undefined && parsed.format === undefined) {
                return {status: "error", reason: `kernel-code-${parsed.code}`};
            }
        } catch {
            /* 不是合法内核信封，交给上层按损坏 JSON 隔离 */
        }
    }
    return {status: "ok", text: rawText};
}

function normalizeRawFileRead(raw: ShardRawFileRead | string | null | undefined): ShardRawFileRead {
    if (typeof raw === "string") return {status: "ok", text: raw};
    if (raw === null || raw === undefined) return {status: "missing"};
    if (raw.status === "ok") {
        return typeof raw.text === "string"
            ? {status: "ok", text: raw.text}
            : {status: "error", reason: "raw-ok-without-text"};
    }
    if (raw.status === "missing") return {status: "missing"};
    return {status: "error", reason: typeof raw.reason === "string" && raw.reason ? raw.reason : "raw-read-failed"};
}

function isShardJsonShape(raw: unknown): boolean {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return false;
    const rec = raw as {format?: unknown; events?: unknown; eventTombstones?: unknown};
    if (typeof rec.format === "string" && rec.format !== "siyuan-checkin-event-shard") return false;
    return rec.format === "siyuan-checkin-event-shard" || Array.isArray(rec.events) || Array.isArray(rec.eventTombstones);
}

export function generateUniqueShardDeviceId(): string {
    const cryptoObj = typeof globalThis !== "undefined"
        ? (globalThis as unknown as {crypto?: {randomUUID?: () => string; getRandomValues?: (arr: Uint8Array) => Uint8Array}})["crypto"]
        : undefined;
    if (cryptoObj && typeof cryptoObj.randomUUID === "function") {
        try {
            return `dev-${cryptoObj.randomUUID().replace(/-/g, "").slice(0, 16)}`;
        } catch {
            // fallback
        }
    }
    if (cryptoObj && typeof cryptoObj.getRandomValues === "function") {
        try {
            const buf = new Uint8Array(12);
            cryptoObj.getRandomValues(buf);
            return `dev-${[...buf].map((b) => b.toString(16).padStart(2, "0")).join("")}`;
        } catch {
            // fallback
        }
    }
    const randA = Math.random().toString(36).slice(2, 10);
    const randB = Math.random().toString(36).slice(2, 10);
    return `dev-${Date.now().toString(36)}-${randA}${randB}`;
}

/**
 * 不相交 enc__ 设备 ID 编码：
 * 把任意原始 deviceId 的 UTF-8 字节编码为 `enc__<hex>`（纯小写十六进制，无路径字符、永不与原名或他端碰撞）。
 */
export function encodeShardDeviceId(raw: string): string {
    const text = String(raw || "").trim();
    if (!text) {
        throw new Error("[SHARD-DEVICE-ID-EMPTY] deviceId must be non-empty");
    }
    const bytes = utf8Bytes(text);
    const hex = [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
    return `enc__${hex}`;
}

export function decodeShardDeviceId(encoded: string): string | null {
    const raw = String(encoded || "").trim();
    if (!raw.startsWith("enc__")) return raw || null;
    const hex = raw.slice(5);
    if (!hex || hex.length % 2 !== 0 || !/^[0-9a-f]+$/.test(hex)) return null;
    const bytes = new Uint8Array(hex.length / 2);
    for (let i = 0; i < bytes.length; i += 1) {
        bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
    }
    if (typeof TextDecoder !== "undefined") {
        return new TextDecoder().decode(bytes);
    }
    let out = "";
    for (let i = 0; i < bytes.length; i += 1) out += String.fromCharCode(bytes[i]);
    return out;
}

/**
 * OPT-02：本机 deviceId 只存浏览器本地存储，不再写入会随思源同步的插件 data。
 * 旧版同步文件只做一次性迁移：读到后复制到本地并删除，防止新设备继承同一身份继续撞分片。
 * 没有本地存储能力的宿主（旧测试桩/受限 WebView）保留原有同步文件兜底，避免每次启动换 ID。
 */
export async function resolvePersistentShardDeviceId(adapters: {
    loadJson: (key: string) => Promise<unknown>;
    saveJson: (key: string, value: unknown) => Promise<unknown>;
    removeJson?: (key: string) => Promise<unknown>;
    getClientStorageItem?: (key: string) => string | null;
    setClientStorageItem?: (key: string, value: string) => void;
}): Promise<string> {
    const lsKey = "siyuan-checkin-device-id-v1";
    const isValidRaw = (v: unknown): v is string =>
        typeof v === "string" && v.trim().length >= 4 && v.trim().length <= 64 && v.trim() !== "dev-default";
    const hasClientStorage = typeof adapters.getClientStorageItem === "function"
        && typeof adapters.setClientStorageItem === "function";

    if (hasClientStorage) {
        let fromClient: string | null = null;
        try {
            fromClient = adapters.getClientStorageItem!(lsKey);
        } catch {
            fromClient = null;
        }
        if (isValidRaw(fromClient)) return fromClient.trim();

        /* 旧版把 deviceId 写在同步 data 里：只迁移一次，成功后删掉同步文件。 */
        try {
            const stored = await adapters.loadJson(SHARD_DEVICE_ID_STORAGE_NAME);
            const candidate = typeof stored === "string"
                ? stored
                : (stored && typeof stored === "object" ? (stored as {deviceId?: unknown}).deviceId : undefined);
            if (isValidRaw(candidate)) {
                const clean = candidate.trim();
                try {
                    adapters.setClientStorageItem!(lsKey, clean);
                    await adapters.removeJson?.(SHARD_DEVICE_ID_STORAGE_NAME).catch(() => undefined);
                } catch {
                    /* 本地写失败时保留旧文件与旧身份，不能生成新 ID 造成漂移。 */
                }
                return clean;
            }
        } catch {
            // 旧同步文件读失败不阻塞新身份生成
        }

        const generated = generateUniqueShardDeviceId();
        try {
            adapters.setClientStorageItem!(lsKey, generated);
            return generated;
        } catch {
            /* 本地存储写失败：退回同步文件兜底，宁可旧行为也不能每次启动换 ID。 */
            await adapters.saveJson(SHARD_DEVICE_ID_STORAGE_NAME, {deviceId: generated}).catch(() => undefined);
            return generated;
        }
    }

    try {
        const stored = await adapters.loadJson(SHARD_DEVICE_ID_STORAGE_NAME);
        const candidate = typeof stored === "string"
            ? stored
            : (stored && typeof stored === "object" ? (stored as {deviceId?: unknown}).deviceId : undefined);
        if (isValidRaw(candidate)) return candidate.trim();
    } catch {
        // fallback to fresh generation
    }

    const generated = generateUniqueShardDeviceId();
    await adapters.saveJson(SHARD_DEVICE_ID_STORAGE_NAME, {deviceId: generated}).catch(() => undefined);
    return generated;
}

/** OPT-02：分片写月按本机日历取年月，不能用 UTC ISO 月份。 */
export function localShardMonth(date = new Date()): string {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

/** OPT-02：无 FormData 宿主的写盘兜底。坏 JSON 必须抛受控错误并保留 pending，
    不能把整页打断，也不能静默吞掉同批其它分片。 */
export function parseShardWritePayload(content: string): unknown {
    try {
        return JSON.parse(content);
    } catch {
        throw new Error("[SHARD-WRITE-JSON-INVALID] refusing to persist malformed shard payload");
    }
}

export function sanitizeDeviceId(raw: string): string {
    const clean = String(raw || "").trim();
    if (!clean) {
        throw new Error("[SHARD-DEVICE-ID-EMPTY] deviceId must be non-empty");
    }
    return clean.slice(0, 64);
}

export function getWriteShardMonth(event: Pick<CheckinEvent, "occurredAt" | "localDate"> & {recordedAt?: string}): string {
    const raw = String(event.recordedAt || event.occurredAt || event.localDate || "").trim();
    const m = raw.match(/^(\d{4}-\d{2})-/);
    if (m) return m[1];
    const dateMatch = String(event.localDate || "").trim().match(/^(\d{4}-\d{2})-/);
    if (dateMatch) return dateMatch[1];
    return "1970-01";
}

export function shardKeyFor(deviceId: string, shardMonth: string): string {
    return `events/${encodeShardDeviceId(deviceId)}-${shardMonth}.json`;
}

export function parseShardFileKey(fileKey: string): {deviceId: string; shardMonth: string; isConflictCopy: boolean} | null {
    const normalized = String(fileKey || "").replace(/\\/g, "/");
    const base = normalized.split("/").pop() || "";
    const isConflictCopy = /\((?:冲突|Conflicted|conflict)[^)]*\)|（冲突[^）]*）/i.test(base);
    const cleaned = base
        .replace(/\s*\((?:冲突|Conflicted|conflict)[^)]*\)/gi, "")
        .replace(/\s*（冲突[^）]*）/g, "")
        .replace(/\.json$/i, "");
    const match = /^((?:enc__[0-9a-f]+)|[a-zA-Z0-9_-]+)-(\d{4}-\d{2})$/.exec(cleaned);
    if (!match) return null;
    const rawDevSegment = match[1];
    const decodedDeviceId = rawDevSegment.startsWith("enc__")
        ? decodeShardDeviceId(rawDevSegment)
        : rawDevSegment;
    if (!decodedDeviceId) return null;
    return {
        deviceId: decodedDeviceId,
        shardMonth: match[2],
        isConflictCopy,
    };
}

export function isConflictCopyFileName(fileName: string): boolean {
    const base = String(fileName || "").replace(/\\/g, "/").split("/").pop() || "";
    return /\((?:冲突|Conflicted|conflict)[^)]*\)|（冲突[^）]*）/i.test(base);
}

export function createShardMigrationBackup(
    kind: "store" | "occasions",
    payload: unknown,
    nowMs: number,
    reconciliation?: ShardMigrationReconciliationSummary,
): ShardMigrationBackupEnvelope {
    const serialized = JSON.stringify(payload);
    const capturedAt = new Date(nowMs).toISOString();
    const expiresAt = new Date(nowMs + SHARD_BACKUP_RETENTION_DAYS * 86400_000).toISOString();
    return {
        format: "siyuan-checkin-shard-migration-bak",
        version: 1,
        kind,
        capturedAt,
        expiresAt,
        retentionDays: SHARD_BACKUP_RETENTION_DAYS,
        sha256: sha256Hex(serialized),
        payload: JSON.parse(serialized),
        ...(reconciliation ? {reconciliation} : {}),
    };
}

export function verifyShardMigrationBackup(raw: unknown): ShardMigrationBackupEnvelope | null {
    if (!raw || typeof raw !== "object") return null;
    const candidate = raw as Partial<ShardMigrationBackupEnvelope>;
    if (candidate.format !== "siyuan-checkin-shard-migration-bak" || candidate.version !== 1) return null;
    if (typeof candidate.sha256 !== "string" || !candidate.sha256 || candidate.payload === undefined) return null;
    const computed = sha256Hex(JSON.stringify(candidate.payload));
    if (computed !== candidate.sha256) return null;
    return candidate as ShardMigrationBackupEnvelope;
}

export function isShardMigrationBackupExpired(bak: ShardMigrationBackupEnvelope, nowMs: number): boolean {
    const exp = Date.parse(bak.expiresAt);
    return Number.isFinite(exp) && nowMs >= exp;
}

function emptyManifest(): CheckinShardManifest {
    return {
        format: "siyuan-checkin-shard-manifest",
        version: 1,
        sharded: false,
        deviceIds: [],
        shardKeys: [],
    };
}

function normalizeManifest(raw: unknown): {manifest: CheckinShardManifest} | {error: string} {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {error: "manifest-not-object"};
    const rec = raw as Record<string, unknown>;
    if (rec.format !== "siyuan-checkin-shard-manifest") return {error: "invalid-format"};
    if (rec.version !== 1) return {error: typeof rec.version === "number" ? `unsupported-version-${rec.version}` : "invalid-version"};
    if (typeof rec.sharded !== "boolean") return {error: "invalid-sharded"};
    const isStringList = (value: unknown): value is string[] =>
        Array.isArray(value) && value.every((entry) => typeof entry === "string" && entry.length > 0);
    if (!isStringList(rec.deviceIds) || !isStringList(rec.shardKeys)) return {error: "invalid-key-lists"};
    if (rec.migratedAt !== undefined && typeof rec.migratedAt !== "string") return {error: "invalid-migrated-at"};
    if (rec.lastSummary !== undefined && (!rec.lastSummary || typeof rec.lastSummary !== "object" || Array.isArray(rec.lastSummary))) {
        return {error: "invalid-last-summary"};
    }
    let shardRevisions: Record<string, CheckinShardRevision> | undefined;
    if (rec.shardRevisions !== undefined) {
        if (!rec.shardRevisions || typeof rec.shardRevisions !== "object" || Array.isArray(rec.shardRevisions)) {
            return {error: "invalid-shard-revisions"};
        }
        const normalizedRevisions: Record<string, CheckinShardRevision> = {};
        for (const [key, value] of Object.entries(rec.shardRevisions as Record<string, unknown>)) {
            if (!key || !value || typeof value !== "object" || Array.isArray(value)) {
                return {error: "invalid-shard-revisions"};
            }
            const revision = value as Partial<CheckinShardRevision>;
            if (typeof revision.updatedAt !== "string" || typeof revision.seq !== "number" || !Number.isFinite(revision.seq)) {
                return {error: "invalid-shard-revisions"};
            }
            normalizedRevisions[key] = {updatedAt: revision.updatedAt, seq: revision.seq};
        }
        if (Object.keys(normalizedRevisions).length > 0) shardRevisions = normalizedRevisions;
    }
    return {
        manifest: {
            format: "siyuan-checkin-shard-manifest",
            version: 1,
            sharded: rec.sharded,
            ...(typeof rec.migratedAt === "string" ? {migratedAt: rec.migratedAt} : {}),
            deviceIds: [...new Set(rec.deviceIds)],
            shardKeys: [...new Set(rec.shardKeys)],
            ...(shardRevisions ? {shardRevisions} : {}),
            ...(rec.lastSummary ? {lastSummary: rec.lastSummary as ShardMigrationReconciliationSummary} : {}),
        },
    };
}

function normalizeShardFile(raw: unknown, fallbackDeviceId: string, fallbackMonth: string): CheckinEventShardFile | null {
    if (!raw || typeof raw !== "object") return null;
    const rec = raw as Partial<CheckinEventShardFile> & {events?: unknown; eventTombstones?: unknown};
    const rawEvents = Array.isArray(rec.events) ? rec.events : [];
    const rawTombstones = Array.isArray(rec.eventTombstones) ? rec.eventTombstones : [];
    const events: CheckinEvent[] = [];
    for (const ev of rawEvents) {
        const normalized = normalizeEvent(ev);
        if (normalized) events.push(normalized);
    }
    const eventTombstones = normalizeEventTombstones(rawTombstones);
    return {
        format: "siyuan-checkin-event-shard",
        version: 1,
        deviceId: typeof rec.deviceId === "string" && rec.deviceId ? sanitizeDeviceId(rec.deviceId) : sanitizeDeviceId(fallbackDeviceId),
        shardMonth: typeof rec.shardMonth === "string" && /^\d{4}-\d{2}$/.test(rec.shardMonth) ? rec.shardMonth : fallbackMonth,
        updatedAt: typeof rec.updatedAt === "string" ? rec.updatedAt : "",
        seq: typeof rec.seq === "number" && Number.isFinite(rec.seq) ? rec.seq : 0,
        events,
        eventTombstones,
    };
}

function sortEventsDeterministic(events: readonly CheckinEvent[]): CheckinEvent[] {
    return [...events].sort((a, b) =>
        a.localDate.localeCompare(b.localDate)
        || a.occurredAt.localeCompare(b.occurredAt)
        || a.id.localeCompare(b.id));
}

function mergeEventsMap(list: readonly CheckinEvent[]): CheckinEvent[] {
    const byId = new Map<string, CheckinEvent>();
    for (const ev of list) {
        const existing = byId.get(ev.id);
        if (!existing) {
            byId.set(ev.id, ev);
        } else {
            const existingTime = existing.occurredAt || "";
            const nextTime = ev.occurredAt || "";
            byId.set(ev.id, nextTime >= existingTime ? ev : existing);
        }
    }
    return deduplicateExternalRefs([...byId.values()]);
}

function mergeTombstonesList(list: readonly CheckinEventTombstone[]): CheckinEventTombstone[] {
    const byId = new Map<string, CheckinEventTombstone>();
    for (const t of list) {
        const existing = byId.get(t.eventId);
        if (!existing || (t.deletedAt || "") >= (existing.deletedAt || "")) {
            byId.set(t.eventId, t);
        }
    }
    return [...byId.values()].sort((a, b) => (a.deletedAt || "").localeCompare(b.deletedAt || "") || a.eventId.localeCompare(b.eventId));
}

export function stripEventsForPrimaryStore(store: CheckinStore, summary?: ShardMigrationReconciliationSummary): CheckinStore & {shardedEvents: true; shardSummary?: ShardMigrationReconciliationSummary} {
    return {
        ...store,
        events: [],
        shardedEvents: true,
        ...(summary ? {shardSummary: summary} : {}),
    };
}

export class CheckinEventShardManager {
    readonly deviceId: string;
    private readonly transport: EventShardTransport;
    private pendingEvents = new Map<string, CheckinEvent>();
    private pendingTombstones = new Map<string, CheckinEventTombstone>();
    private pendingDeletedEventIds = new Set<string>();
    private coalesceTimer: unknown = undefined;
    private flushQueue: Promise<void> = Promise.resolve();
    private manifestCache: CheckinShardManifest | null = null;
    private shardDataCache = new Map<string, CheckinEventShardFile>();
    private shardRevisionCache = new Map<string, CheckinShardRevision>();
    /* 仅记录本实例待写入 manifest 的写分片修订号，避免用早先读缓存覆盖他端/跨窗口的新修订号。 */
    private pendingShardRevisions = new Map<string, CheckinShardRevision>();
    private orphanNormalShardKeys = new Set<string>();
    private lastDirectoryScanAt: number | null = null;
    private lastKnownEventMonths = new Map<string, string>();
    private lastSyncedEventIds = new Set<string>();
    private lastSyncedTombstoneIds = new Set<string>();

    constructor(deviceId: string, transport: EventShardTransport) {
        this.deviceId = sanitizeDeviceId(deviceId);
        this.transport = transport;
    }

    private now(): number {
        return this.transport.nowMs ? this.transport.nowMs() : Date.now();
    }

    private clearCoalesceTimer(): void {
        if (this.coalesceTimer !== undefined) {
            this.transport.clearTimer?.(this.coalesceTimer);
            this.coalesceTimer = undefined;
        }
    }

    private async quarantineCorruptManifest(raw: unknown, rawText?: string): Promise<string | undefined> {
        const backupKey = `${SHARD_MANIFEST_STORAGE_NAME}.corrupt.bak`;
        let wroteBackup = false;
        if (rawText !== undefined && this.transport.writeRawFile) {
            try {
                await this.transport.writeRawFile(backupKey, rawText);
                wroteBackup = true;
            } catch {
                /* 原始备份失败时仍尝试 JSON 存储通道。 */
            }
        }
        try {
            await this.transport.saveJson(backupKey, rawText !== undefined ? rawText : raw);
            wroteBackup = true;
        } catch {
            /* 见上：尽力保留损坏证据。 */
        }
        return wroteBackup ? backupKey : undefined;
    }

    private async readManifestViaLoadJson(): Promise<unknown> {
        try {
            return await this.transport.loadJson(SHARD_MANIFEST_STORAGE_NAME);
        } catch (error) {
            /* 读失败≠没有 manifest：否则随后写回会用只含本机 key 的空 manifest 覆盖全局清单。 */
            throw new Error(`[SHARD-MANIFEST-READ-FAILED] ${error instanceof Error ? error.message : String(error)}`);
        }
    }

    private missingManifest(): CheckinShardManifest {
        const manifest = emptyManifest();
        this.manifestCache = manifest;
        return manifest;
    }

    private async readManifest(): Promise<CheckinShardManifest> {
        let raw: unknown;
        let rawTextForBackup: string | undefined;
        if (this.transport.readRawFile) {
            let rawState: ShardRawFileRead;
            try {
                rawState = normalizeRawFileRead(await this.transport.readRawFile(SHARD_MANIFEST_STORAGE_NAME));
            } catch (error) {
                throw new Error(`[SHARD-MANIFEST-READ-FAILED] ${error instanceof Error ? error.message : String(error)}`);
            }
            if (rawState.status === "error") {
                throw new Error(`[SHARD-MANIFEST-READ-FAILED] ${rawState.reason || "raw-manifest-read-failed"}`);
            }
            if (rawState.status === "ok") {
                rawTextForBackup = rawState.text;
                /* 原始通道 HTTP 200 空体/空白文件按损坏隔离，绝不当作缺失覆盖全局清单。 */
                if (rawState.text.trim() === "") {
                    const backupKey = await this.quarantineCorruptManifest(rawState.text, rawState.text);
                    throw new Error(`[SHARD-MANIFEST-CORRUPT] empty-manifest${backupKey ? ` backup=${backupKey}` : ""}`);
                }
                try {
                    raw = JSON.parse(rawState.text);
                } catch {
                    const backupKey = await this.quarantineCorruptManifest(rawState.text, rawState.text);
                    throw new Error(`[SHARD-MANIFEST-CORRUPT] invalid-json${backupKey ? ` backup=${backupKey}` : ""}`);
                }
            } else {
                /* 原始 404 才是真缺失；兼容旧测试桩（原始通道未镜像 manifest，仅 loadJson 可见）。 */
                const loaded = await this.readManifestViaLoadJson();
                if (loaded === null || loaded === undefined || (typeof loaded === "string" && loaded.trim() === "")) {
                    return this.missingManifest();
                }
                if (typeof loaded === "string") {
                    try {
                        raw = JSON.parse(loaded);
                    } catch {
                        const backupKey = await this.quarantineCorruptManifest(loaded);
                        throw new Error(`[SHARD-MANIFEST-CORRUPT] invalid-json${backupKey ? ` backup=${backupKey}` : ""}`);
                    }
                } else {
                    raw = loaded;
                }
            }
        } else {
            /* 无原始通道的旧测试桩：宿主流缺失时返回 ""，保留缺失兼容。 */
            const loaded = await this.readManifestViaLoadJson();
            if (loaded === null || loaded === undefined || (typeof loaded === "string" && loaded.trim() === "")) {
                return this.missingManifest();
            }
            if (typeof loaded === "string") {
                try {
                    raw = JSON.parse(loaded);
                } catch {
                    const backupKey = await this.quarantineCorruptManifest(loaded);
                    throw new Error(`[SHARD-MANIFEST-CORRUPT] invalid-json${backupKey ? ` backup=${backupKey}` : ""}`);
                }
            } else {
                raw = loaded;
            }
        }
        const normalized = normalizeManifest(raw);
        if ("error" in normalized) {
            const backupKey = await this.quarantineCorruptManifest(raw, rawTextForBackup);
            throw new Error(`[SHARD-MANIFEST-CORRUPT] ${normalized.error}${backupKey ? ` backup=${backupKey}` : ""}`);
        }
        this.manifestCache = normalized.manifest;
        return normalized.manifest;
    }

    private rememberShard(shardKey: string, shard: CheckinEventShardFile): void {
        this.shardDataCache.set(shardKey, {
            ...shard,
            events: shard.events.slice(),
            eventTombstones: shard.eventTombstones.slice(),
        });
        this.shardRevisionCache.set(shardKey, {updatedAt: shard.updatedAt, seq: shard.seq});
    }

    private forgetShard(shardKey: string): void {
        this.shardDataCache.delete(shardKey);
        this.shardRevisionCache.delete(shardKey);
        this.pendingShardRevisions.delete(shardKey);
    }

    private async writeManifest(manifest: CheckinShardManifest, options?: {removeKeys?: readonly string[]}): Promise<void> {
        /* 保存前重新读取最新 manifest，只合并本实例刚写分片的 pending 修订号；其余 key 采用最新修订号，
           防止双窗口/他端交错 flush 时早先快照把已写入的新修订号回退。 */
        const latest = await this.readManifest();
        const removeKeys = new Set(options?.removeKeys || []);
        const mergedKeys = new Set<string>([...latest.shardKeys, ...manifest.shardKeys]);
        for (const key of removeKeys) mergedKeys.delete(key);
        const latestRevisions = latest.shardRevisions || {};
        const revisions: Record<string, CheckinShardRevision> = {};
        for (const key of mergedKeys) {
            const pending = this.pendingShardRevisions.get(key);
            if (pending) revisions[key] = {...pending};
            else if (latestRevisions[key]) revisions[key] = {...latestRevisions[key]};
        }
        const migratedAt = latest.migratedAt || manifest.migratedAt;
        const lastSummary = manifest.lastSummary || latest.lastSummary;
        const nextManifest: CheckinShardManifest = {
            format: "siyuan-checkin-shard-manifest",
            version: 1,
            sharded: Boolean(latest.sharded || manifest.sharded),
            ...(migratedAt ? {migratedAt} : {}),
            deviceIds: [...new Set([...latest.deviceIds, ...manifest.deviceIds])],
            shardKeys: [...mergedKeys].sort(),
            ...(Object.keys(revisions).length > 0 ? {shardRevisions: revisions} : {}),
            ...(lastSummary ? {lastSummary} : {}),
        };
        this.manifestCache = nextManifest;
        await this.transport.saveJson(SHARD_MANIFEST_STORAGE_NAME, nextManifest);
        this.pendingShardRevisions.clear();
    }

    private async quarantineCorruptShard(shardKey: string, rawText: string | undefined): Promise<string | undefined> {
        if (typeof rawText !== "string" || !this.transport.writeRawFile) return undefined;
        const backupKey = `${shardKey.replace(/\.json$/i, "")}.corrupt.bak`;
        try {
            if (this.transport.readRawFile) {
                const existing = normalizeRawFileRead(await this.transport.readRawFile(backupKey));
                if (existing.status === "ok") return backupKey;
                if (existing.status === "error") return undefined;
            }
            await this.transport.writeRawFile(backupKey, rawText);
            return backupKey;
        } catch {
            return undefined;
        }
    }

    private async corruptShard(shardKey: string, reason: string, rawText?: string): Promise<ShardReadResult> {
        const backupKey = await this.quarantineCorruptShard(shardKey, rawText);
        return {status: "corrupt", reason, ...(rawText !== undefined ? {rawText} : {}), ...(backupKey ? {backupKey} : {})};
    }

    private async readShardFromJson(shardKey: string, fallbackDev: string, fallbackMonth: string): Promise<ShardReadResult> {
        try {
            const rawObj = await this.transport.loadJson(shardKey);
            if (rawObj === null || rawObj === undefined || (typeof rawObj === "string" && rawObj.trim() === "")) return {status: "missing"};
            if (!isShardJsonShape(rawObj)) return {status: "corrupt", reason: "invalid-shard-shape"};
            const shard = normalizeShardFile(rawObj, fallbackDev, fallbackMonth);
            if (!shard) return {status: "corrupt", reason: "invalid-shard-shape"};
            return {status: "ok", shard};
        } catch (error) {
            return {status: "error", reason: `json-read-failed: ${error instanceof Error ? error.message : String(error)}`};
        }
    }

    private async readShard(shardKey: string): Promise<ShardReadResult> {
        const result = await this.readShardUncached(shardKey);
        if (result.status === "ok") this.rememberShard(shardKey, result.shard);
        else this.forgetShard(shardKey);
        return result;
    }

    private async readShardUncached(shardKey: string): Promise<ShardReadResult> {
        const parsedKey = parseShardFileKey(shardKey);
        const fallbackDev = parsedKey?.deviceId || this.deviceId;
        const fallbackMonth = parsedKey?.shardMonth || "1970-01";
        let rawState: ShardRawFileRead | undefined;
        if (this.transport.readRawFile) {
            try {
                rawState = normalizeRawFileRead(await this.transport.readRawFile(shardKey));
            } catch (error) {
                rawState = {status: "error", reason: `raw-read-threw: ${error instanceof Error ? error.message : String(error)}`};
            }
            if (rawState.status === "ok") {
                let parsed: unknown;
                try {
                    parsed = JSON.parse(rawState.text);
                } catch {
                    return await this.corruptShard(shardKey, "invalid-json", rawState.text);
                }
                if (!isShardJsonShape(parsed)) {
                    return await this.corruptShard(shardKey, "invalid-shard-shape", rawState.text);
                }
                const shard = normalizeShardFile(parsed, fallbackDev, fallbackMonth);
                if (!shard) return await this.corruptShard(shardKey, "invalid-shard-shape", rawState.text);
                return {status: "ok", shard, rawText: rawState.text};
            }
            if (rawState.status === "error") {
                /* 读失败时不要把它当“不存在”；仅当旧 JSON 通道能给出完整有效分片时才兜底。 */
                const jsonFallback = await this.readShardFromJson(shardKey, fallbackDev, fallbackMonth);
                if (jsonFallback.status === "ok") return jsonFallback;
                return {status: "error", reason: rawState.reason || "raw-read-failed"};
            }
        }
        return await this.readShardFromJson(shardKey, fallbackDev, fallbackMonth);
    }

    private requireReadableShard(result: ShardReadResult, shardKey: string): CheckinEventShardFile | null {
        if (result.status === "ok") return result.shard;
        if (result.status === "missing") return null;
        const code = result.status === "corrupt" ? "SHARD-CORRUPT" : "SHARD-READ-FAILED";
        const backup = result.status === "corrupt" && result.backupKey ? ` backup=${result.backupKey}` : "";
        throw new Error(`[${code}] ${shardKey}: ${result.reason}${backup}`);
    }

    private async writeShard(shardKey: string, shard: CheckinEventShardFile): Promise<void> {
        if (this.transport.writeRawFile) {
            await this.transport.writeRawFile(shardKey, JSON.stringify(shard));
        } else {
            await this.transport.saveJson(shardKey, shard);
        }
        this.rememberShard(shardKey, shard);
        this.pendingShardRevisions.set(shardKey, {updatedAt: shard.updatedAt, seq: shard.seq});
    }

    private async removeShard(shardKey: string): Promise<void> {
        if (this.transport.removeRawFile) {
            await this.transport.removeRawFile(shardKey).catch(() => undefined);
        }
        if (this.transport.removeJson) {
            await this.transport.removeJson(shardKey).catch(() => undefined);
        }
        this.forgetShard(shardKey);
    }

    private async discoverAllShardKeys(manifest: CheckinShardManifest): Promise<{normalKeys: string[]; conflictKeys: string[]}> {
        const normalSet = new Set<string>();
        const conflictSet = new Set<string>();
        for (const key of manifest.shardKeys) {
            if (isConflictCopyFileName(key)) conflictSet.add(key);
            else if (parseShardFileKey(key)) normalSet.add(key);
        }
        if (this.transport.listDirFiles) {
            const eventsFiles = await this.transport.listDirFiles("events").catch(() => []);
            for (const name of eventsFiles) {
                const fullRel = name.startsWith("events/") ? name : `events/${name}`;
                if (isConflictCopyFileName(fullRel)) {
                    conflictSet.add(fullRel);
                } else if (parseShardFileKey(fullRel)) {
                    normalSet.add(fullRel);
                }
            }
            const rootFiles = await this.transport.listDirFiles("").catch(() => []);
            for (const name of rootFiles) {
                if (isConflictCopyFileName(name) && /(?:events|checkin-store)/i.test(name)) {
                    conflictSet.add(name);
                }
            }
        }
        return {
            normalKeys: [...normalSet].sort(),
            conflictKeys: [...conflictSet].sort(),
        };
    }

    /** 扫描并幂等重放冲突副本，消费后清理残留冲突文件。 */
    async scanAndHealConflictCopies(manifest?: CheckinShardManifest): Promise<{
        conflictCopiesConsumed: number;
        healedConflictEvents: number;
        healedEvents: CheckinEvent[];
        healedTombstones: CheckinEventTombstone[];
    }> {
        const activeManifest = manifest || await this.readManifest();
        let manifestState = activeManifest;
        const {conflictKeys} = await this.discoverAllShardKeys(activeManifest);
        const healedEvents: CheckinEvent[] = [];
        const healedTombstones: CheckinEventTombstone[] = [];
        let conflictCopiesConsumed = 0;

        for (const conflictKey of conflictKeys) {
            /* 冲突副本同样三态读取：失败或损坏都保持原文件不动，不消费、不删除。 */
            const conflictRead = await this.readShard(conflictKey);
            if (conflictRead.status !== "ok") continue;
            /* 每个副本独立归并，禁止把上一副本的事件/墓碑带进本副本的月份桶。 */
            const copyEvents = conflictRead.shard.events;
            const copyTombstones = conflictRead.shard.eventTombstones;
            healedEvents.push(...copyEvents);
            healedTombstones.push(...copyTombstones);

            // 将冲突副本里的事件/墓碑幂等归拢到本设备对应写月分片后再删除冲突副本
            const byMonth = new Map<string, {events: CheckinEvent[]; tombstones: CheckinEventTombstone[]}>();
            const ensureBucket = (month: string) => {
                let bucket = byMonth.get(month);
                if (!bucket) {
                    bucket = {events: [], tombstones: []};
                    byMonth.set(month, bucket);
                }
                return bucket;
            };
            const monthsByEventId = new Map<string, Set<string>>();
            for (const ev of copyEvents) {
                const month = getWriteShardMonth(ev);
                const bucket = ensureBucket(month);
                bucket.events = [...bucket.events, ev];
                let months = monthsByEventId.get(ev.id);
                if (!months) {
                    months = new Set<string>();
                    monthsByEventId.set(ev.id, months);
                }
                months.add(month);
            }
            /* 墓碑按 eventId 落到同副本中对应事件所在的全部月份；无对应事件时落到本机当前月。 */
            const unassignedTombstones: CheckinEventTombstone[] = [];
            for (const ts of copyTombstones) {
                const months = monthsByEventId.get(ts.eventId);
                if (months && months.size > 0) {
                    for (const month of months) {
                        const bucket = ensureBucket(month);
                        bucket.tombstones = [...bucket.tombstones, ts];
                    }
                } else {
                    unassignedTombstones.push(ts);
                }
            }
            if (unassignedTombstones.length > 0) {
                const fallbackMonth = localShardMonth(new Date(this.now()));
                const bucket = ensureBucket(fallbackMonth);
                bucket.tombstones = [...bucket.tombstones, ...unassignedTombstones];
            }
            const addedKeys: string[] = [];
            /* 先确认所有目标月分片可读，任一读失败/损坏就中止自愈，避免用 healed 项覆盖旧分片。 */
            const targetPlans: Array<{month: string; targetKey: string; existing: CheckinEventShardFile | null; bucket: {events: CheckinEvent[]; tombstones: CheckinEventTombstone[]}}> = [];
            for (const [month, bucket] of byMonth) {
                const targetKey = shardKeyFor(this.deviceId, month);
                const existing = this.requireReadableShard(await this.readShard(targetKey), targetKey);
                targetPlans.push({month, targetKey, existing, bucket});
            }
            for (const {month, targetKey, existing, bucket} of targetPlans) {
                const mergedEvents = mergeEventsMap([...(existing?.events || []), ...bucket.events]);
                const mergedTombstones = mergeTombstonesList([...(existing?.eventTombstones || []), ...bucket.tombstones]);
                const nextShard: CheckinEventShardFile = {
                    format: "siyuan-checkin-event-shard",
                    version: 1,
                    deviceId: this.deviceId,
                    shardMonth: month,
                    updatedAt: new Date(this.now()).toISOString(),
                    seq: (existing?.seq || 0) + 1,
                    events: sortEventsDeterministic(mergedEvents),
                    eventTombstones: mergedTombstones,
                };
                await this.writeShard(targetKey, nextShard);
                addedKeys.push(targetKey);
            }
            if (addedKeys.length > 0) {
                manifestState = {
                    ...manifestState,
                    sharded: true,
                    deviceIds: [...new Set([...manifestState.deviceIds, this.deviceId])],
                    shardKeys: [...new Set([...manifestState.shardKeys, ...addedKeys])],
                };
                await this.writeManifest(manifestState);
            }
            await this.removeShard(conflictKey);
            conflictCopiesConsumed += 1;
        }

        return {
            conflictCopiesConsumed,
            healedConflictEvents: healedEvents.length,
            healedEvents,
            healedTombstones,
        };
    }

    /** 双读旧 checkin-store 与全部分片（含冲突副本自愈），不丢任何历史记录，并生成迁移对账单。 */
    async dualReadAndMigrate(rawLegacyStore: unknown): Promise<{
        mergedStore: CheckinStore;
        needsLegacyStrip: boolean;
        summary?: ShardMigrationReconciliationSummary;
    }> {
        const nowMs = this.now();
        const legacyNormalized = normalizeStore(rawLegacyStore);
        const legacyRawObj = rawLegacyStore && typeof rawLegacyStore === "object"
            ? (rawLegacyStore as {events?: unknown; shardedEvents?: unknown})
            : {};
        const legacyRawEvents = Array.isArray(legacyRawObj.events) ? legacyRawObj.events : [];
        const legacyEventCount = legacyNormalized.events.length;

        // 清理已过 30 天保留期的备份
        try {
            const existingBak = verifyShardMigrationBackup(await this.transport.loadJson(SHARD_MIGRATION_BAK_STORAGE_NAME).catch(() => null));
            if (existingBak && isShardMigrationBackupExpired(existingBak, nowMs)) {
                await this.transport.removeJson?.(SHARD_MIGRATION_BAK_STORAGE_NAME);
            }
        } catch {
            // ignore
        }

        const manifest = await this.readManifest();
        const conflictHeal = await this.scanAndHealConflictCopies(manifest);
        const latestManifest = await this.readManifest();
        const {normalKeys} = await this.discoverAllShardKeys(latestManifest);

        const shardEvents: CheckinEvent[] = [];
        const shardTombstones: CheckinEventTombstone[] = [];
        let rawShardTotalEvents = 0;
        for (const key of normalKeys) {
            const shard = this.requireReadableShard(await this.readShard(key), key);
            if (!shard) continue;
            rawShardTotalEvents += shard.events.length;
            for (const ev of shard.events) shardEvents.push(ev);
            for (const ts of shard.eventTombstones) shardTombstones.push(ts);
        }

        const mergedStore = normalizeStore({
            ...legacyNormalized,
            events: [...legacyNormalized.events, ...shardEvents, ...conflictHeal.healedEvents],
            eventTombstones: [...legacyNormalized.eventTombstones, ...shardTombstones, ...conflictHeal.healedTombstones],
        });

        this.recordSyncBaseline(mergedStore);

        const shouldMigrateLegacy = legacyRawEvents.length > 0 || !latestManifest.sharded;
        let summary: ShardMigrationReconciliationSummary | undefined;
        let needsLegacyStrip = false;

        if (shouldMigrateLegacy && (legacyEventCount > 0 || mergedStore.events.length > 0 || !latestManifest.sharded)) {
            let bakEnvelope = verifyShardMigrationBackup(await this.transport.loadJson(SHARD_MIGRATION_BAK_STORAGE_NAME).catch(() => null));
            if (!bakEnvelope || legacyEventCount > 0) {
                bakEnvelope = createShardMigrationBackup("store", rawLegacyStore ?? legacyNormalized, nowMs);
                await this.transport.saveJson(SHARD_MIGRATION_BAK_STORAGE_NAME, bakEnvelope);
            }

            // 将需要落盘到分片的事件按 (this.deviceId, YYYY-MM) 写入（仅写入尚未被其他分片覆盖或旧 store 携带的事件）
            const existingShardIds = new Set(shardEvents.map((e) => e.id));
            const eventsToShard = mergedStore.events.filter((e) => !existingShardIds.has(e.id));
            const shardGroups = new Map<string, CheckinEvent[]>();
            for (const ev of eventsToShard) {
                const month = getWriteShardMonth(ev);
                const arr = shardGroups.get(month) || [];
                arr.push(ev);
                shardGroups.set(month, arr);
            }

            const writtenKeys: string[] = [];
            for (const [month, evs] of shardGroups) {
                const key = shardKeyFor(this.deviceId, month);
                const prev = this.requireReadableShard(await this.readShard(key), key);
                const combinedEvents = mergeEventsMap([...(prev?.events || []), ...evs]);
                const combinedTombstones = mergeTombstonesList([...(prev?.eventTombstones || []), ...mergedStore.eventTombstones]);
                const nextShard: CheckinEventShardFile = {
                    format: "siyuan-checkin-event-shard",
                    version: 1,
                    deviceId: this.deviceId,
                    shardMonth: month,
                    updatedAt: new Date(nowMs).toISOString(),
                    seq: (prev?.seq || 0) + 1,
                    events: sortEventsDeterministic(combinedEvents),
                    eventTombstones: combinedTombstones,
                };
                await this.writeShard(key, nextShard);
                writtenKeys.push(key);
            }

            // 二次读回对账全部有效分片
            const allKeys = [...new Set([...normalKeys, ...writtenKeys])].sort();
            const verifiedIds = new Set<string>();
            let verifiedRawCount = 0;
            for (const key of allKeys) {
                const s = this.requireReadableShard(await this.readShard(key), key);
                if (!s) continue;
                verifiedRawCount += s.events.length;
                for (const ev of s.events) verifiedIds.add(ev.id);
            }

            const totalInputEvents = legacyEventCount + rawShardTotalEvents + conflictHeal.healedConflictEvents;
            const dedupedCount = Math.max(0, totalInputEvents - mergedStore.events.length);
            summary = {
                legacyEventCount,
                shardTotalEventCount: verifiedIds.size,
                dedupedCount,
                conflictCopiesConsumed: conflictHeal.conflictCopiesConsumed,
                healedConflictEvents: conflictHeal.healedConflictEvents,
                shardCount: allKeys.length,
                deviceId: this.deviceId,
                rollbackAnchor: {
                    storageKey: SHARD_MIGRATION_BAK_STORAGE_NAME,
                    sha256: bakEnvelope.sha256,
                    capturedAt: bakEnvelope.capturedAt,
                    expiresAt: bakEnvelope.expiresAt,
                },
            };

            const nextManifest: CheckinShardManifest = {
                format: "siyuan-checkin-shard-manifest",
                version: 1,
                sharded: true,
                migratedAt: latestManifest.migratedAt || new Date(nowMs).toISOString(),
                deviceIds: [...new Set([...latestManifest.deviceIds, this.deviceId])],
                shardKeys: allKeys,
                lastSummary: summary,
            };
            await this.writeManifest(nextManifest);

            // 更新备份中的对账单摘要（保留原始 payload SHA-256 不变）
            if (legacyRawEvents.length > 0 && verifiedRawCount >= legacyEventCount - dedupedCount) {
                needsLegacyStrip = true;
            }
        }

        return {mergedStore, needsLegacyStrip, summary};
    }

    /** 将远端主 store 与全部分片双读水合为完整 CheckinStore。 */
    async hydrateRemoteStore(rawRemoteStore: unknown): Promise<CheckinStore> {
        const remoteNormalized = normalizeStore(rawRemoteStore);
        /* 每次重新读取 manifest（单次原始 getFile）以感知跨窗口/他端新增或变更；分片清单直接取 manifest，
           启动后首次与低频兜底扫描仍合并目录中的孤儿分片，避免 manifest 写失败时漏水合。 */
        const manifest = await this.readManifest();
        const manifestNormalKeys = [...new Set(manifest.shardKeys.filter((key) => !isConflictCopyFileName(key) && parseShardFileKey(key)))].sort();
        let normalKeys = manifestNormalKeys;
        if (manifestNormalKeys.length === 0) {
            /* 旧清单为空/缺失：保持旧行为每次目录发现。 */
            const discovered = await this.discoverAllShardKeys(manifest);
            this.lastDirectoryScanAt = this.now();
            normalKeys = discovered.normalKeys;
        } else {
            const nowMs = this.now();
            const scanDue = this.lastDirectoryScanAt === null
                || nowMs < this.lastDirectoryScanAt
                || nowMs - this.lastDirectoryScanAt >= HYDRATE_FALLBACK_SCAN_INTERVAL_MS;
            if (scanDue) {
                const discovered = await this.discoverAllShardKeys(manifest);
                this.lastDirectoryScanAt = nowMs;
                const manifestKeySet = new Set(manifestNormalKeys);
                this.orphanNormalShardKeys = new Set(discovered.normalKeys.filter((key) => !manifestKeySet.has(key)));
            }
            const manifestKeySet = new Set(manifestNormalKeys);
            for (const orphanKey of [...this.orphanNormalShardKeys]) {
                if (manifestKeySet.has(orphanKey)) this.orphanNormalShardKeys.delete(orphanKey);
            }
            normalKeys = [...new Set([...manifestNormalKeys, ...this.orphanNormalShardKeys])].sort();
        }
        const normalKeySet = new Set(normalKeys);
        for (const cachedKey of [...this.shardDataCache.keys()]) {
            if (!normalKeySet.has(cachedKey)) this.forgetShard(cachedKey);
        }
        const shardEvents: CheckinEvent[] = [];
        const shardTombstones: CheckinEventTombstone[] = [];
        for (const key of normalKeys) {
            const manifestRevision = manifest.shardRevisions?.[key];
            const cachedShard = this.shardDataCache.get(key);
            const cachedRevision = this.shardRevisionCache.get(key);
            /* 只有 manifest 明确给出 updatedAt/seq 且与缓存一致才复用；旧 manifest 无修订号强制回读，
               防止旧版本插件回写丢失 shardRevisions 后继续命中旧缓存漏掉他端新事件。 */
            const cacheFresh = cachedShard !== undefined && cachedRevision !== undefined
                && manifestRevision !== undefined
                && manifestRevision.updatedAt === cachedRevision.updatedAt
                && manifestRevision.seq === cachedRevision.seq;
            const shard = cacheFresh
                ? cachedShard
                : this.requireReadableShard(await this.readShard(key), key);
            if (!shard) continue;
            for (const ev of shard.events) shardEvents.push(ev);
            for (const ts of shard.eventTombstones) shardTombstones.push(ts);
        }
        return normalizeStore({
            ...remoteNormalized,
            events: [...remoteNormalized.events, ...shardEvents, ...this.pendingEvents.values()],
            eventTombstones: [...remoteNormalized.eventTombstones, ...shardTombstones, ...this.pendingTombstones.values()],
        });
    }

    private recordSyncBaseline(store: CheckinStore): void {
        this.lastKnownEventMonths.clear();
        this.lastSyncedEventIds.clear();
        this.lastSyncedTombstoneIds.clear();
        for (const ev of store.events) {
            this.lastKnownEventMonths.set(ev.id, getWriteShardMonth(ev));
            this.lastSyncedEventIds.add(ev.id);
        }
        for (const ts of store.eventTombstones) {
            this.lastSyncedTombstoneIds.add(ts.eventId);
        }
    }

    /**
     * 将本次变更的事件与墓碑写入本设备写月分片：
     * - 普通打卡走 2s / 10条 合并刷盘；
     * - 高危动作（delete / remove / reset / restore / import / unload）立即刷盘。
     */
    async syncStoreEvents(
        store: CheckinStore,
        options: {immediate?: boolean; reason?: ShardFlushReason} = {},
    ): Promise<{flushed: boolean; bufferedCount: number}> {
        const reason = options.reason || "normal";
        const isHighRisk = options.immediate === true
            || reason === "delete"
            || reason === "remove"
            || reason === "reset"
            || reason === "restore"
            || reason === "import"
            || reason === "unload";

        const currentIds = new Set(store.events.map((e) => e.id));
        for (const ev of store.events) {
            if (!this.lastSyncedEventIds.has(ev.id) || isHighRisk) {
                this.pendingEvents.set(ev.id, {...ev});
                this.pendingDeletedEventIds.delete(ev.id);
            }
        }
        for (const oldId of this.lastSyncedEventIds) {
            if (!currentIds.has(oldId)) {
                this.pendingEvents.delete(oldId);
                this.pendingDeletedEventIds.add(oldId);
            }
        }
        for (const ts of store.eventTombstones) {
            if (!this.lastSyncedTombstoneIds.has(ts.eventId) || isHighRisk) {
                this.pendingTombstones.set(ts.eventId, {...ts});
            }
        }

        const bufferedCount = this.pendingEvents.size + this.pendingDeletedEventIds.size + this.pendingTombstones.size;
        if (bufferedCount === 0) {
            return {flushed: false, bufferedCount: 0};
        }

        if (isHighRisk || bufferedCount >= SHARD_COALESCE_MAX_ITEMS) {
            this.clearCoalesceTimer();
            await this.flushPendingShards(store, reason);
            return {flushed: true, bufferedCount};
        }

        if (this.coalesceTimer === undefined && this.transport.setTimer) {
            this.coalesceTimer = this.transport.setTimer(() => {
                this.coalesceTimer = undefined;
                void this.flushPendingShards(store, "coalesce");
            }, SHARD_COALESCE_MS);
        }
        return {flushed: false, bufferedCount};
    }

    async flushPendingShards(storeSnapshot?: CheckinStore, _reason: ShardFlushReason = "normal"): Promise<void> {
        const run = this.flushQueue.catch(() => undefined).then(async () => {
            this.clearCoalesceTimer();
            const pendingEvs = [...this.pendingEvents.values()];
            const pendingDeletes = new Set(this.pendingDeletedEventIds);
            const pendingTs = [...this.pendingTombstones.values()];
            if (pendingEvs.length === 0 && pendingDeletes.size === 0 && pendingTs.length === 0) return;

            const touchedMonths = new Set<string>();
            const eventsByMonth = new Map<string, CheckinEvent[]>();
            for (const ev of pendingEvs) {
                const month = getWriteShardMonth(ev);
                touchedMonths.add(month);
                const arr = eventsByMonth.get(month) || [];
                arr.push(ev);
                eventsByMonth.set(month, arr);
            }
            for (const delId of pendingDeletes) {
                const prevMonth = this.lastKnownEventMonths.get(delId);
                if (prevMonth) touchedMonths.add(prevMonth);
            }
            if (touchedMonths.size === 0 && pendingTs.length > 0) {
                touchedMonths.add(localShardMonth(new Date(this.now())));
            }

            const manifest = await this.readManifest();
            const nextShardKeys = new Set(manifest.shardKeys);
            const tsLookup = new Set(pendingTs.map((t) => t.eventId));
            for (const delId of pendingDeletes) tsLookup.add(delId);

            /* 先按三态读取全部待写月份：任一读失败/损坏即中止本次刷盘，pending 原样保留，不产生覆盖写。 */
            const flushPlans: Array<{month: string; key: string; existing: CheckinEventShardFile | null}> = [];
            for (const month of touchedMonths) {
                const key = shardKeyFor(this.deviceId, month);
                const existing = this.requireReadableShard(await this.readShard(key), key);
                flushPlans.push({month, key, existing});
            }
            for (const {month, key, existing} of flushPlans) {
                const remainingExisting = (existing?.events || []).filter((e) => !tsLookup.has(e.id));
                const nextEvents = mergeEventsMap([...remainingExisting, ...(eventsByMonth.get(month) || [])]);
                const nextTombstones = mergeTombstonesList([...(existing?.eventTombstones || []), ...pendingTs]);
                const nextShard: CheckinEventShardFile = {
                    format: "siyuan-checkin-event-shard",
                    version: 1,
                    deviceId: this.deviceId,
                    shardMonth: month,
                    updatedAt: new Date(this.now()).toISOString(),
                    seq: (existing?.seq || 0) + 1,
                    events: sortEventsDeterministic(nextEvents),
                    eventTombstones: nextTombstones,
                };
                await this.writeShard(key, nextShard);
                nextShardKeys.add(key);
            }

            await this.writeManifest({
                ...manifest,
                sharded: true,
                deviceIds: [...new Set([...manifest.deviceIds, this.deviceId])],
                shardKeys: [...nextShardKeys].sort(),
            });

            this.pendingEvents.clear();
            this.pendingDeletedEventIds.clear();
            this.pendingTombstones.clear();
            if (storeSnapshot) {
                this.recordSyncBaseline(storeSnapshot);
            } else {
                for (const ev of pendingEvs) {
                    this.lastSyncedEventIds.add(ev.id);
                    this.lastKnownEventMonths.set(ev.id, getWriteShardMonth(ev));
                }
                for (const delId of pendingDeletes) {
                    this.lastSyncedEventIds.delete(delId);
                }
                for (const ts of pendingTs) {
                    this.lastSyncedTombstoneIds.add(ts.eventId);
                }
            }
        });
        this.flushQueue = run.catch(() => undefined);
        return run;
    }

    /** 仅压缩当前设备自身分片（严禁修改或重写其他设备的分片文件）。 */
    async compactOwnShards(store: CheckinStore): Promise<{compactedKeys: string[]; skippedForeignKeys: string[]; removedEmptyKeys: string[]}> {
        await this.flushPendingShards(store, "normal");
        const manifest = await this.readManifest();
        const {normalKeys} = await this.discoverAllShardKeys(manifest);
        const tombstoneEventIds = new Set(store.eventTombstones.map((t) => t.eventId));
        const activeItemIds = new Set(store.items.map((i) => i.id));
        const compactedKeys: string[] = [];
        const skippedForeignKeys: string[] = [];
        const removedEmptyKeys: string[] = [];
        const remainingKeys = new Set(manifest.shardKeys);

        for (const key of normalKeys) {
            const parsed = parseShardFileKey(key);
            if (!parsed || parsed.deviceId !== this.deviceId) {
                skippedForeignKeys.push(key);
                continue;
            }
            const shard = this.requireReadableShard(await this.readShard(key), key);
            if (!shard) continue;
            const liveEvents = mergeEventsMap(
                shard.events.filter((ev) => activeItemIds.has(ev.itemId) && !tombstoneEventIds.has(ev.id)),
            );
            if (liveEvents.length === 0 && shard.eventTombstones.length === 0) {
                await this.removeShard(key);
                remainingKeys.delete(key);
                removedEmptyKeys.push(key);
                continue;
            }
            await this.writeShard(key, {
                ...shard,
                updatedAt: new Date(this.now()).toISOString(),
                seq: shard.seq + 1,
                events: sortEventsDeterministic(liveEvents),
            });
            compactedKeys.push(key);
        }

        await this.writeManifest({
            ...manifest,
            shardKeys: [...remainingKeys].sort(),
        }, {removeKeys: removedEmptyKeys});

        return {compactedKeys, skippedForeignKeys, removedEmptyKeys};
    }

    /** 从 30 天 SHA-256 校验备份回滚（校验失败 Fail-Closed）。 */
    async loadVerifiedMigrationBackup(): Promise<CheckinStore> {
        const raw = await this.transport.loadJson(SHARD_MIGRATION_BAK_STORAGE_NAME);
        const verified = verifyShardMigrationBackup(raw);
        if (!verified) {
            throw new Error("[SHARD-ROLLBACK-FAIL-CLOSED] Backup snapshot missing or SHA-256 corrupted");
        }
        return normalizeStore(verified.payload);
    }

    getLastMigrationSummary(): ShardMigrationReconciliationSummary | undefined {
        return this.manifestCache?.lastSummary;
    }

    stripPrimaryStore(store: CheckinStore): CheckinStore & {shardedEvents: true; shardSummary?: ShardMigrationReconciliationSummary} {
        return stripEventsForPrimaryStore(store, this.getLastMigrationSummary());
    }

    dispose(): void {
        this.clearCoalesceTimer();
    }
}
