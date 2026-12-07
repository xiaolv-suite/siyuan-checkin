/* topic#67：初始化挂起防护（无 DOM / 无宿主依赖，可在浏览器与 node 单测中直接复用）。
 *
 * 背景：手机端宿主偶发对 `/api/file/getFile` 永不返回时，onLayoutReady 的
 * `Promise.all([loadData(...)])` 会永久 pending，初始化骨架屏停留不消失。
 * 本模块只提供三件纯工具：
 *   1. 单次读取的有界超时（超时抛明确 stage 错误，绝不返回空值回落）；
 *   2. 整个初始化流程的看门狗（到点回调，由宿主切换到 failed/重试界面）；
 *   3. 初始化 stage trace（lock / load / shard / persist / watchdog），供诊断复制。
 */

export const INIT_READ_TIMEOUT_MS = 8000;
export const INIT_WATCHDOG_MS = 10000;
/** 首启迁移落盘：手机同步/慢盘下普通 4s 写锁太短，单独放宽到 20s。 */
export const INIT_PERSIST_LOCK_TIMEOUT_MS = 20000;
/** 单次 persist 尝试的外层上限，略大于锁超时，让锁先抛出可重试的 AbortError。 */
export const INIT_PERSIST_ATTEMPT_TIMEOUT_MS = 21000;
export const INIT_STAGE_TRACE_LIMIT = 24;

export interface InitStageRecord {
    stage: string;
    at: number;
    ok?: boolean;
    error?: string;
}

export interface InitStageTrace {
    record(stage: string, detail?: {ok?: boolean; error?: string}): void;
    current(): string | undefined;
    snapshot(): InitStageRecord[];
    reset(): void;
}

export function createInitStageTrace(limit: number = INIT_STAGE_TRACE_LIMIT): InitStageTrace {
    const entries: InitStageRecord[] = [];
    const bounded = Math.max(1, Math.floor(limit));
    return {
        record(stage: string, detail?: {ok?: boolean; error?: string}): void {
            entries.push({stage, at: Date.now(), ...(detail || {})});
            if (entries.length > bounded) entries.splice(0, entries.length - bounded);
        },
        current(): string | undefined {
            return entries.length ? entries[entries.length - 1].stage : undefined;
        },
        snapshot(): InitStageRecord[] {
            return entries.map((entry) => ({...entry}));
        },
        reset(): void {
            entries.length = 0;
        },
    };
}

/**
 * 给初始化读取加有界超时。超时只拒绝一个带 stage 的错误，不解析出默认值：
 * 调用方必须走 failed/重试，绝不能用空 store 覆盖磁盘。
 */
export function withInitReadTimeout<T>(promise: Promise<T>, stage: string, timeoutMs: number = INIT_READ_TIMEOUT_MS): Promise<T> {
    return new Promise<T>((resolve, reject) => {
        let settled = false;
        const timer = setTimeout(() => {
            if (settled) return;
            settled = true;
            reject(new Error(`init-timeout:${stage}`));
        }, timeoutMs);
        promise.then((value) => {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            resolve(value);
        }, (error) => {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            reject(error);
        });
    });
}

export interface InitWatchdog {
    arm(): void;
    clear(): void;
    armed(): boolean;
}
/**
 * 初始化看门狗：到点调用一次 onTimeout；clear() 之后不再触发。
 * 必须与 stage trace 一起用，超时诊断才能指出卡在哪一步。
 */
export function createInitWatchdog(onTimeout: () => void, timeoutMs: number = INIT_WATCHDOG_MS): InitWatchdog {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const clear = (): void => {
        if (timer !== undefined) {
            clearTimeout(timer);
            timer = undefined;
        }
    };
    return {
        arm(): void {
            clear();
            timer = setTimeout(() => {
                timer = undefined;
                onTimeout();
            }, timeoutMs);
        },
        clear,
        armed(): boolean {
            return timer !== undefined;
        },
    };
}

/** 迁移落盘被 4s 普通写锁 abort 后允许重试；其余错误（磁盘满、校验失败）直接透传。 */
export function isInitPersistRetryable(error: unknown): boolean {
    const name = (error as {name?: string} | null)?.name;
    const message = String((error as {message?: string} | null)?.message ?? error ?? "");
    return name === "AbortError" || /signal is aborted|init-timeout:persist/i.test(message);
}

/**
 * 初始化迁移落盘：每次尝试独立 20s 锁 + 21s 外层上限，AbortError/超时自动重试 1 次。
 * 第二次仍失败才抛给调用方进入 failed 界面；重试期间由 onRetry 记录 stage trace。
 */
export async function withInitPersistRetry<T>(
    operation: (attempt: number) => Promise<T>,
    attemptTimeoutMs: number = INIT_PERSIST_ATTEMPT_TIMEOUT_MS,
    maxAttempts = 2,
    onRetry?: (attempt: number, error: unknown) => void,
): Promise<T> {
    let lastError: unknown;
    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
        try {
            return await withInitReadTimeout(Promise.resolve().then(() => operation(attempt)), "persist", attemptTimeoutMs);
        } catch (error) {
            lastError = error;
            if (attempt >= maxAttempts || !isInitPersistRetryable(error)) throw error;
            onRetry?.(attempt + 1, error);
        }
    }
    throw lastError;
}

