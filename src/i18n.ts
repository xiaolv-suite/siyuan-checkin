/* 8.0 P3 i18n 基础设施：运行时词库加载器（T-W2-09）。
   词库已迁出主包，按语种存放于 i18n/zh_CN.json 与 i18n/en_US.json：
   - 浏览器运行时按当前语种按需 fetch（首次切换语言时载入并缓存）；
   - Node/测试环境（如 transpile 后单测）从仓库 i18n/ 目录同步读取，保持 t() 同步语义；
   - 可通过 globalThis.__LV_CHECKIN_I18N__ 注入预载词库（浏览器单测用）。
   默认 zh-CN；en-US 按需加载。语言来源：设置项 pluginLanguage（zh-CN 默认 / en-US / follow 思源）。 */

export type PluginLanguage = "zh-CN" | "en-US";

type Dict = Record<string, string>;

declare let __webpack_public_path__: string;

const LOCALE_FILES: Record<PluginLanguage, string> = {
    "zh-CN": "zh_CN.json",
    "en-US": "en_US.json",
};

const DICTS: Partial<Record<PluginLanguage, Dict>> = {};
const PENDING_LOADS: Partial<Record<PluginLanguage, Promise<void>>> = {};
let current: PluginLanguage = "zh-CN";

function normalizeLanguage(language: unknown): PluginLanguage {
    return language === "en-US" ? "en-US" : "zh-CN";
}

function getNodeRuntime(): {fs: any; path: any; cwd: string} | null {
    const proc = (globalThis as any)?.process;
    if (!proc || typeof proc.getBuiltinModule !== "function") return null;
    try {
        const fs = proc.getBuiltinModule("fs");
        const path = proc.getBuiltinModule("path");
        const cwd = typeof proc.cwd === "function" ? String(proc.cwd() || "") : "";
        if (fs && path && cwd) return {fs, path, cwd};
    } catch {
        // 浏览器或受限环境
    }
    return null;
}

function tryRegisterDictionary(language: PluginLanguage, parsed: unknown): boolean {
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return false;
    DICTS[language] = parsed as Dict;
    return true;
}

/** 同步加载词库（仅 Node/测试或已注入全局预载词库时可用）；返回是否就绪。 */
function loadDictionarySync(language: PluginLanguage): boolean {
    if (DICTS[language]) return true;
    const bootstrap = (globalThis as any).__LV_CHECKIN_I18N__;
    if (bootstrap && typeof bootstrap === "object" && tryRegisterDictionary(language, bootstrap[language])) {
        return true;
    }
    const runtime = getNodeRuntime();
    if (!runtime) return false;
    const {fs, path, cwd} = runtime;
    const filename = LOCALE_FILES[language];
    const candidates: string[] = [];
    let dir = cwd;
    for (let depth = 0; dir && depth < 6; depth += 1) {
        candidates.push(path.join(dir, "i18n", filename));
        candidates.push(path.join(dir, "dist", "i18n", filename));
        const parent = path.dirname(dir);
        if (!parent || parent === dir) break;
        dir = parent;
    }
    for (const candidate of candidates) {
        try {
            const parsed = JSON.parse(String(fs.readFileSync(candidate, "utf8")));
            if (tryRegisterDictionary(language, parsed)) return true;
        } catch {
            // 尝试下一个候选路径
        }
    }
    return false;
}

/** 解析浏览器运行时词库资源地址（webpack publicPath 在 onload 时已指向 /plugins/{name}/）。 */
export function resolveLocaleAssetUrl(language: PluginLanguage): string {
    const file = LOCALE_FILES[normalizeLanguage(language)];
    let base = "./";
    try {
        if (typeof __webpack_public_path__ === "string" && __webpack_public_path__) base = __webpack_public_path__;
    } catch {
        // 测试环境无 webpack publicPath
    }
    if (!base.endsWith("/")) base += "/";
    return `${base}i18n/${file}`;
}

/** 显式注册某语种词库（测试/预载用）。 */
export function registerPluginDictionary(language: PluginLanguage, dictionary: Dict): void {
    tryRegisterDictionary(normalizeLanguage(language), dictionary);
}

/** 判断某语种词库是否已加载（含 Node 源同步可读与预载注入）。 */
export function isPluginDictionaryLoaded(language: PluginLanguage): boolean {
    return loadDictionarySync(normalizeLanguage(language));
}

export const DEFAULT_I18N_FETCH_TIMEOUT_MS = 15000;

/** 按需加载某语种词库（浏览器 fetch JSON；Node 测试同步源可用时直接返回）。 */
export function loadPluginLanguage(
    language: PluginLanguage,
    options: { timeoutMs?: number; fetchImpl?: typeof fetch } = {},
): Promise<void> {
    const lang = normalizeLanguage(language);
    current = lang;
    if (loadDictionarySync(lang)) return Promise.resolve();
    const pending = PENDING_LOADS[lang];
    if (pending) return pending;
    const task = (async () => {
        if (!options.fetchImpl && typeof fetch !== "function") {
            throw new Error(`i18n dictionary is unavailable for locale: ${lang}`);
        }
        const url = resolveLocaleAssetUrl(lang);
        const controller = typeof AbortController === "function" ? new AbortController() : null;
        let timer: ReturnType<typeof setTimeout> | undefined;
        try {
            if (controller) {
                timer = setTimeout(() => controller.abort(), options.timeoutMs ?? DEFAULT_I18N_FETCH_TIMEOUT_MS);
            }
            const init: RequestInit = {
                cache: "no-cache",
                ...(controller ? {signal: controller.signal} : {}),
            };
            const response = options.fetchImpl ? await options.fetchImpl(url, init) : await fetch(url, init);
            if (!response.ok) {
                throw new Error(`Failed to load i18n dictionary (${response.status}): ${url}`);
            }
            const parsed = await response.json();
            if (!tryRegisterDictionary(lang, parsed)) {
                throw new Error(`Invalid i18n dictionary payload: ${url}`);
            }
        } finally {
            if (timer) clearTimeout(timer);
        }
    })();
    PENDING_LOADS[lang] = task;
    task.then(() => { delete PENDING_LOADS[lang]; }, () => { delete PENDING_LOADS[lang]; });
    return task;
}

export function setPluginLanguage(language: PluginLanguage): void {
    const lang = normalizeLanguage(language);
    current = lang;
    loadDictionarySync(lang);
}

/** Resolve a dictionary entry without changing the active plugin language. */
export function translateInLanguage(key: string, language: PluginLanguage, params?: Record<string, string | number>): string {
    const lang = normalizeLanguage(language);
    if (!DICTS[lang]) loadDictionarySync(lang);
    const dict = DICTS[lang] || DICTS["zh-CN"] || {};
    const fallback = DICTS["zh-CN"] || {};
    let text = dict[key] ?? fallback[key] ?? key;
    if (params) for (const [name, value] of Object.entries(params)) text = text.split(`{${name}}`).join(String(value));
    return text;
}

/** 当前插件语言的 BCP-47 标签，供日期/时间格式化使用。 */
export function getPluginLocale(): string {
    return current;
}

export function t(key: string, params?: Record<string, string | number>): string {
    return translateInLanguage(key, current, params);
}
