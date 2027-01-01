/* T-2026-11-27 微信读书 API Key 安全槽位管理：
   - 严禁将 wereadIntegration.apiKey 明文落盘到 checkin-view-preferences 或随多桶备份导出；
   - 密钥统一通过思源官方 /api/setting/setSecrets 存入冻结槽位 lv_checkin_weread_api_key；
   - 运行时优先使用显式/内存传入，其次读取 plugin.getSecret / window.siyuan.config.secrets.items。 */

import { getLvSecretHostService, type LvSecretHostSession } from "../render/lv-secret-host";

export const WEREAD_SECRET_SLOT = "lv_checkin_weread_api_key";
export const DEFAULT_WEREAD_SECRET_TIMEOUT_MS = 10000;

let wereadSecretHostSession: LvSecretHostSession | null = null;

function getWereadSecretHostSession(): LvSecretHostSession {
    const svc = getLvSecretHostService();
    if (!wereadSecretHostSession || !wereadSecretHostSession.slots.includes(WEREAD_SECRET_SLOT)) {
        wereadSecretHostSession = svc.installSession("siyuan-checkin", [WEREAD_SECRET_SLOT]);
    }
    return wereadSecretHostSession;
}

export interface WereadSecretPluginReader {
    getSecret?: (name: string) => unknown;
}

function globalHost(): Record<string, any> | null {
    if (typeof window !== "undefined") return window as unknown as Record<string, any>;
    if (typeof globalThis !== "undefined") return globalThis as unknown as Record<string, any>;
    return null;
}

export function resolveWereadApiKey(explicitKey?: string, plugin?: WereadSecretPluginReader): string {
    const direct = typeof explicitKey === "string" ? explicitKey.trim() : "";
    if (direct) return direct;
    try {
        if (plugin && typeof plugin.getSecret === "function") {
            const val = String(plugin.getSecret(WEREAD_SECRET_SLOT) || "").trim();
            if (val) return val;
        }
        const w = globalHost();
        const pluginReader = w?.__LV_SECRET_PLUGIN__ || w?.__LV_HOST_API__?.plugin;
        if (pluginReader && typeof pluginReader.getSecret === "function") {
            const val = String(pluginReader.getSecret(WEREAD_SECRET_SLOT) || "").trim();
            if (val) return val;
        }
        const items = w?.siyuan?.config?.secrets?.items;
        if (Array.isArray(items)) {
            const hit = items.find((it: any) => it && (it.name === WEREAD_SECRET_SLOT || it.key === WEREAD_SECRET_SLOT));
            if (hit && typeof hit.value === "string" && hit.value.trim()) {
                return hit.value.trim();
            }
        }
    } catch { /* ignore */ }
    return "";
}

export async function saveWereadSecretToHost(
    value: string,
    fetchFunc?: typeof fetch,
    options: { timeoutMs?: number } = {},
): Promise<{ok: boolean; reason?: string; readOnlyFallback?: boolean}> {
    const trimmed = typeof value === "string" ? value.trim() : "";
    const w = globalHost();
    const isReadOnly =
        w?.siyuan?.isReadOnly === true
        || w?.isReadOnly === true
        || w?.isAdmin === false;
    if (isReadOnly) {
        return {ok: false, readOnlyFallback: true, reason: "readonly_or_non_admin"};
    }
    const fetchImpl = typeof fetchFunc === "function"
        ? fetchFunc
        : (typeof fetch === "function" ? fetch : undefined);
    if (!fetchImpl) {
        return {ok: false, readOnlyFallback: true, reason: "fetch_unavailable"};
    }
    try {
        const hostSession = getWereadSecretHostSession();
        const result = await hostSession.saveSlots(
            {[WEREAD_SECRET_SLOT]: trimmed},
            {
                fetch: fetchImpl,
                source: "siyuan-checkin",
                reason: trimmed ? "save-weread-api-key" : "clear-weread-api-key",
                timeoutMs: options.timeoutMs ?? DEFAULT_WEREAD_SECRET_TIMEOUT_MS,
            },
        );
        if (result?.ok) return {ok: true};
        return {
            ok: false,
            reason: result?.reason || "setSecrets_error",
            ...(result?.readOnlyFallback ? {readOnlyFallback: true} : {}),
        };
    } catch (err: any) {
        return {ok: false, reason: err?.message || "setSecrets_error"};
    }
}

export function stripWereadSecretFromPreferences<T>(preferences: T): T {
    if (!preferences || typeof preferences !== "object") return preferences;
    const source = preferences as Record<string, unknown>;
    const weread = source.wereadIntegration;
    if (!weread || typeof weread !== "object") return preferences;
    const wi = weread as Record<string, unknown>;
    const hasApiKey = Boolean((typeof wi.apiKey === "string" && wi.apiKey.trim()) || wi.hasApiKey === true);
    const {apiKey: _stripped, ...restWi} = wi;
    return {
        ...source,
        wereadIntegration: {
            ...restWi,
            apiKey: "",
            hasApiKey,
        },
    } as unknown as T;
}
