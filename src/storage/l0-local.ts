/*
 * Wave 4 / 遗留 1：专注诊断与 AI 分析历史迁出同步盘 petal/，落到 lv-storage-layers L0b 本地层。
 *
 * 两桶可能超过 L0a 50KB 默认上限（专注诊断归档上限 512KB 字符，AI 分析快照可达 MB 级），
 * 因此统一使用 IndexedDB 的 L0b（≤20MB，LRU；IndexedDB 不可用时自动内存降级），并按
 * pluginId "siyuan-checkin" 作用域隔离。
 *
 * 读取顺序：L0b 本地值优先；本地缺失时回退旧同步盘 petal/ 兼容读（旧版本/旧备份数据），
 * 回退成功则一次性迁入 L0b；新写入只写 L0b，不再默认写同步目录。
 */
import {createL0bStorage, type L0bStorageLayer} from "../render/core/lv-storage-layers";
import {FOCUS_DIAGNOSTICS_STORAGE_NAME} from "./store";
import {AGENT_ANALYSIS_CACHE_KEY} from "../agent-suggestions";

export const CHECKIN_L0_PLUGIN_ID = "siyuan-checkin";
export const CHECKIN_L0_KEY_FOCUS_DIAGNOSTICS = FOCUS_DIAGNOSTICS_STORAGE_NAME;
export const CHECKIN_L0_KEY_AGENT_ANALYSIS = AGENT_ANALYSIS_CACHE_KEY;

export type CheckinL0Key =
    | typeof CHECKIN_L0_KEY_FOCUS_DIAGNOSTICS
    | typeof CHECKIN_L0_KEY_AGENT_ANALYSIS;

export const CHECKIN_L0_KEYS: readonly CheckinL0Key[] = [
    CHECKIN_L0_KEY_FOCUS_DIAGNOSTICS,
    CHECKIN_L0_KEY_AGENT_ANALYSIS,
];

export function isCheckinL0Key(key: string): key is CheckinL0Key {
    return key === CHECKIN_L0_KEY_FOCUS_DIAGNOSTICS || key === CHECKIN_L0_KEY_AGENT_ANALYSIS;
}

export interface CheckinL0LayerOptions {
    indexedDB?: IDBFactory | null;
    maxBytes?: number;
    now?: () => number;
}

export function createCheckinL0Layer(options: CheckinL0LayerOptions = {}): L0bStorageLayer {
    return createL0bStorage({
        pluginId: CHECKIN_L0_PLUGIN_ID,
        indexedDB: options.indexedDB,
        maxBytes: options.maxBytes,
        now: options.now,
    });
}

let defaultLayer: L0bStorageLayer | undefined;

export function getCheckinL0Layer(): L0bStorageLayer {
    if (!defaultLayer) defaultLayer = createCheckinL0Layer();
    return defaultLayer;
}

/** 仅测试使用：替换/重置模块默认 L0b 实例，避免跨测试共享内存降级数据。 */
export function setCheckinL0LayerForTests(layer?: L0bStorageLayer): void {
    if (defaultLayer && defaultLayer !== layer) {
        try { defaultLayer.close(); } catch { /* ignore */ }
    }
    defaultLayer = layer;
}

function isMissingLegacyValue(value: unknown): boolean {
    return value === undefined || value === null || value === "";
}

/**
 * 读取本地 L0 值；本地缺失时可兼容读取旧同步盘（legacyLoad），并把旧值迁入 L0。
 * 非迁移键直接委托 legacyLoad（若提供），保持既有语义。
 */
export async function loadCheckinLocalValue(
    key: string,
    legacyLoad?: () => Promise<unknown> | unknown,
    layer: L0bStorageLayer = getCheckinL0Layer(),
): Promise<any> {
    if (!isCheckinL0Key(key)) {
        return typeof legacyLoad === "function" ? legacyLoad() : undefined;
    }
    const local = await layer.get<unknown>(key);
    if (local !== null && local !== undefined) return local;
    if (typeof legacyLoad !== "function") return undefined;
    let legacy: unknown;
    try {
        legacy = await legacyLoad();
    } catch {
        return undefined;
    }
    if (isMissingLegacyValue(legacy)) return undefined;
    try {
        await layer.set(key, legacy);
    } catch {
        /* 迁移到本地层失败仍返回旧值，旧同步盘文件保留兼容读。 */
    }
    return legacy;
}

/** 写入本地 L0；失败必须抛错，让调用方沿用既有失败回滚/提示语义。 */
export async function saveCheckinLocalValue(
    key: CheckinL0Key,
    value: unknown,
    layer: L0bStorageLayer = getCheckinL0Layer(),
): Promise<void> {
    const result = await layer.set(key, value);
    if (!result.ok) {
        throw new Error(`CHECKIN_L0_WRITE_FAILED:${result.reason || "error"}`);
    }
}

export async function removeCheckinLocalValue(
    key: CheckinL0Key,
    layer: L0bStorageLayer = getCheckinL0Layer(),
): Promise<void> {
    await layer.remove(key);
}
