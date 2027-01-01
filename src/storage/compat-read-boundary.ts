import {normalizeStore, STORE_VERSION} from "../model";
import type {CheckinStore} from "../types";
import {normalizeCompletionIssueArchive, type DockTomatoCompletionIssueArchive} from "../dock-tomato";
import {parseLvBoundaryJson, type LvSchemaIssue, type LvSchema} from "../render/core/lv-boundary-schema";

/** 未知/未来版本主档的原文隔离文件名（不覆盖 checkin-store 原文件）。 */
export const STORE_QUARANTINE_NAME = "checkin-store.quarantine.json";

/**
 * 主档兼容读版本链（T-W3-13 第二批）：
 * - v3 当前（STORE_VERSION，D-216 跳过事件）；
 * - v2 仓内真实历史版本（v0.1.0 至 D-216 前；`4874ecf2` 起升 v3），由 normalizeStore 兼容升级；
 * - v1 为 normalizeStore 长期容忍的旧形态（现网/测试夹具仍存在，缺省 version 也按 v1 处理）。
 * 其它未知/未来版本一律 fail-closed 并隔离原文，不经 normalizeStore 静默改写。
 */
export const STORE_COMPAT_VERSIONS = [1, 2] as const;

const STORE_BOUNDARY_SCHEMA: LvSchema = {
    type: "object",
    required: ["version"],
    properties: {
        version: {type: "literal", value: STORE_VERSION},
    },
    additionalProperties: true,
};

export interface StoredCheckinStoreBoundaryResult {
    ok: boolean;
    empty: boolean;
    code: string;
    error: string;
    issues: readonly LvSchemaIssue[];
    store?: CheckinStore;
    quarantinedRaw?: string;
}

export interface StoredCheckinStoreBoundaryOptions {
    /** 测试/调用方隔离回调；失败时传入原始 JSON 文本与失败码。 */
    quarantine?: (input: {raw: string; code: string; reason: string}) => void;
}

export function parseStoredCheckinStore(
    raw: unknown,
    options: StoredCheckinStoreBoundaryOptions = {},
): StoredCheckinStoreBoundaryResult {
    if (raw === null || raw === undefined || (typeof raw === "string" && raw.trim() === "")) {
        return {ok: true, empty: true, code: "empty", error: "", issues: []};
    }
    let gateInput: unknown = raw;
    if (raw && typeof raw === "object" && !Array.isArray(raw) && (raw as {version?: unknown}).version === undefined) {
        // 缺 version 的历史/最小主档沿用既有 normalizeStore 容错：按 v1 进入兼容链。
        gateInput = {...(raw as Record<string, unknown>), version: 1};
    }
    const rawText = typeof gateInput === "string"
        ? gateInput
        : (() => {
            try { return JSON.stringify(gateInput); } catch { return undefined; }
        })();
    if (rawText === undefined) {
        return {ok: false, empty: false, code: "invalid-json", error: "store 主档不可序列化", issues: []};
    }
    let quarantinedRaw: string | undefined;
    const gate = parseLvBoundaryJson<Record<string, unknown>>(rawText, {
        boundary: "storage-load",
        schema: STORE_BOUNDARY_SCHEMA,
        source: "checkin-store",
        expectedSchemaVersion: STORE_VERSION,
        schemaVersionField: "version",
        compatVersions: [...STORE_COMPAT_VERSIONS],
        migrate: (fromVersion, value) => ({
            ...((value && typeof value === "object" && !Array.isArray(value)) ? value as Record<string, unknown> : {}),
            version: fromVersion + 1,
        }),
        quarantine: (input) => {
            quarantinedRaw = input.raw;
            options.quarantine?.({raw: input.raw, code: input.code, reason: input.reason});
            return STORE_QUARANTINE_NAME;
        },
    });
    if (!gate.ok) {
        return {
            ok: false, empty: false, code: gate.code, error: gate.error, issues: gate.issues,
            ...(quarantinedRaw !== undefined ? {quarantinedRaw} : {}),
        };
    }
    try {
        return {ok: true, empty: false, code: "ok", error: "", issues: [], store: normalizeStore(gate.value)};
    } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        return {
            ok: false, empty: false, code: "schema-mismatch", error: message, issues: [],
            ...(quarantinedRaw !== undefined ? {quarantinedRaw} : {}),
        };
    }
}

export const DOCK_TOMATO_ARCHIVE_QUARANTINE_NAME = "checkin-focus-diagnostics.quarantine.json";
const DOCK_TOMATO_ARCHIVE_BOUNDARY_SCHEMA: LvSchema = {
    type: "object",
    required: ["schemaVersion", "issues"],
    properties: {
        schemaVersion: {type: "literal", value: 2},
        issues: {type: "array"},
        resolvedIdentities: {type: "array", items: {type: "string"}, optional: true},
        clearedAt: {type: "string", optional: true},
    },
    additionalProperties: true,
};

export interface DockTomatoArchiveBoundaryResult {
    ok: boolean;
    empty: boolean;
    code: string;
    error: string;
    issues: readonly LvSchemaIssue[];
    archive?: DockTomatoCompletionIssueArchive;
    quarantinedRaw?: string;
}

/**
 * 番茄完成诊断档案（checkin-focus-diagnostics）兼容读门禁：
 * 当前 schemaVersion=2；真实历史 v1（无 resolvedIdentities/clearedAt）经既有 normalizeCompletionIssueArchive
 * 串行迁移到 v2；更早的无版本数组旧形态按兼容 v0 归一。未知/未来版本 fail-closed 并隔离原文。
 */
export function parsePersistedDockTomatoCompletionIssues(
    raw: unknown,
    options: {quarantine?: (input: {raw: string; code: string; reason: string}) => void} = {},
): DockTomatoArchiveBoundaryResult {
    if (raw === null || raw === undefined || (typeof raw === "string" && raw.trim() === "")) {
        return {ok: true, empty: true, code: "empty", error: "", issues: []};
    }
    if (Array.isArray(raw)) {
        return {ok: true, empty: false, code: "ok", error: "", issues: [], archive: normalizeCompletionIssueArchive(raw)};
    }
    let gateInput: unknown = raw;
    if (raw && typeof raw === "object" && !Array.isArray(raw) && (raw as {schemaVersion?: unknown}).schemaVersion === undefined) {
        return {ok: true, empty: true, code: "empty", error: "", issues: []};
    }
    const rawText = typeof gateInput === "string"
        ? gateInput
        : (() => {
            try { return JSON.stringify(gateInput); } catch { return undefined; }
        })();
    if (rawText === undefined) {
        return {ok: false, empty: false, code: "invalid-json", error: "番茄完成诊断档案不可序列化", issues: []};
    }
    let quarantinedRaw: string | undefined;
    const gate = parseLvBoundaryJson<Record<string, unknown>>(rawText, {
        boundary: "storage-load",
        schema: DOCK_TOMATO_ARCHIVE_BOUNDARY_SCHEMA,
        source: "checkin-focus-diagnostics",
        expectedSchemaVersion: 2,
        schemaVersionField: "schemaVersion",
        compatVersions: [1],
        migrate: (_fromVersion, value) => normalizeCompletionIssueArchive(value) as unknown as Record<string, unknown>,
        quarantine: (input) => {
            quarantinedRaw = input.raw;
            options.quarantine?.({raw: input.raw, code: input.code, reason: input.reason});
            return DOCK_TOMATO_ARCHIVE_QUARANTINE_NAME;
        },
    });
    if (!gate.ok) {
        return {
            ok: false, empty: false, code: gate.code, error: gate.error, issues: gate.issues,
            ...(quarantinedRaw !== undefined ? {quarantinedRaw} : {}),
        };
    }
    return {ok: true, empty: false, code: "ok", error: "", issues: [], archive: normalizeCompletionIssueArchive(gate.value)};
}
