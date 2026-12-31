/* 思源内核调用的统一入口（CI-A-04）：
   - 端点签名与路径常量集中在此；
   - kernelPost 统一提供 10s 客户端有界超时、卸载阻断、只读 SQL 守卫与同步锁重试；
   - rawKernelFetch 供文件 API / forwardProxy 等必须自定义 RequestInit 的调用复用同一超时与卸载语义。 */
import {fetchSyncPost} from "siyuan";
import {isSyncLockError, safeWithSyncRetry} from "../storage/store";

export const DEFAULT_KERNEL_POST_TIMEOUT_MS = 10000;

export const KERNEL_ENDPOINTS = {
    querySql: "/api/query/sql",
    getBlockInfo: "/api/block/getBlockInfo",
    setBlockAttrs: "/api/attr/setBlockAttrs",
    insertBlock: "/api/block/insertBlock",
    lsNotebooks: "/api/notebook/lsNotebooks",
    createDocWithMd: "/api/filetree/createDocWithMd",
    getIDsByHPath: "/api/filetree/getIDsByHPath",
    readDir: "/api/file/readDir",
    getFile: "/api/file/getFile",
    putFile: "/api/file/putFile",
    removeFile: "/api/file/removeFile",
    forwardProxy: "/api/network/forwardProxy",
} as const;

export type KernelEndpoint = typeof KERNEL_ENDPOINTS[keyof typeof KERNEL_ENDPOINTS];

export interface KernelNotebook {
    id?: string;
    name?: string;
    closed?: boolean;
    [key: string]: unknown;
}

export interface KernelNotebookListResponse {
    code?: number;
    msg?: string;
    data?: {notebooks?: KernelNotebook[]};
}

export interface KernelPostResponse<T = unknown> {
    code?: number;
    msg?: string;
    data?: T;
}

type KernelTransport = (url: string, payload: unknown) => Promise<unknown>;

export interface KernelPostRequestOptions {
    timeoutMs?: number;
    isDisposed?: () => boolean;
    post?: KernelTransport;
}

/** 统一内核 POST：超时竞态、卸载阻断、只读 SQL 守卫与同步锁重试。 */
export async function kernelPost<T = KernelPostResponse>(url: string, payload: unknown, options: KernelPostRequestOptions = {}): Promise<T> {
    const isDisposed = (): boolean => Boolean(options.isDisposed?.());
    if (isDisposed()) {
        return Promise.reject(new Error("plugin-disposed"));
    }
    if (url === KERNEL_ENDPOINTS.querySql) {
        const stmt = typeof (payload as {stmt?: unknown})?.stmt === "string" ? ((payload as {stmt: string}).stmt).trim() : "";
        if (!stmt || !/^SELECT\b/i.test(stmt)) {
            console.warn("[小驴打卡] 拦截非只读或空 SQL 请求:", stmt);
            return Promise.resolve({code: -1, msg: "empty-or-invalid-sql", data: []} as unknown as T);
        }
    }
    const timeoutMs = options.timeoutMs ?? DEFAULT_KERNEL_POST_TIMEOUT_MS;
    const post = options.post ?? (fetchSyncPost as unknown as KernelTransport);
    const runOnce = (): Promise<T> => {
        let timer: ReturnType<typeof setTimeout> | undefined;
        const timeoutPromise = new Promise<never>((_, reject) => {
            timer = setTimeout(() => reject(new Error("kernel-post-timeout")), timeoutMs);
        });
        return Promise.race([
            post(url, payload) as Promise<T>,
            timeoutPromise,
        ]).finally(() => {
            if (timer) clearTimeout(timer);
        });
    };
    let lastSyncLockResponse: T | undefined;
    try {
        return await safeWithSyncRetry(async () => {
            if (isDisposed()) throw new Error("plugin-disposed");
            const res = await runOnce();
            if (res && typeof res === "object" && (res as {code?: unknown}).code === -1 && isSyncLockError(res)) {
                lastSyncLockResponse = res;
                throw res;
            }
            return res;
        });
    } catch (err) {
        if (lastSyncLockResponse !== undefined && err === lastSyncLockResponse) {
            return lastSyncLockResponse;
        }
        throw err;
    }
}

export function lsNotebooks(options?: KernelPostRequestOptions): Promise<KernelNotebookListResponse> {
    return kernelPost<KernelNotebookListResponse>(KERNEL_ENDPOINTS.lsNotebooks, {}, options);
}

export function createDocWithMd(payload: {notebook: string; path: string; markdown: string}, options?: KernelPostRequestOptions): Promise<KernelPostResponse> {
    return kernelPost<KernelPostResponse>(KERNEL_ENDPOINTS.createDocWithMd, payload, options);
}

export function getIDsByHPath(payload: {notebook: string; path: string}, options?: KernelPostRequestOptions): Promise<KernelPostResponse> {
    return kernelPost<KernelPostResponse>(KERNEL_ENDPOINTS.getIDsByHPath, payload, options);
}

export function insertBlock(payload: {data: string; dataType: string; parentID: string}, options?: KernelPostRequestOptions): Promise<KernelPostResponse> {
    return kernelPost<KernelPostResponse>(KERNEL_ENDPOINTS.insertBlock, payload, options);
}

export function setBlockAttrs(payload: {id: string; attrs: Record<string, unknown>}, options?: KernelPostRequestOptions): Promise<KernelPostResponse> {
    return kernelPost<KernelPostResponse>(KERNEL_ENDPOINTS.setBlockAttrs, payload, options);
}

export function getBlockInfo(payload: {id: string}, options?: KernelPostRequestOptions): Promise<KernelPostResponse<{content?: string; rootID?: string; box?: string; id?: string}>> {
    return kernelPost<KernelPostResponse<{content?: string; rootID?: string; box?: string; id?: string}>>(KERNEL_ENDPOINTS.getBlockInfo, payload, options);
}

export interface KernelRawFetchOptions {
    timeoutMs?: number;
    isDisposed?: () => boolean;
    fetchImpl?: typeof fetch;
}

/** 保留自定义 RequestInit（FormData/AbortSignal）的原始内核请求：统一超时与卸载阻断。 */
export async function rawKernelFetch(url: string, init: RequestInit = {}, options: KernelRawFetchOptions = {}): Promise<Response> {
    if (options.isDisposed?.()) throw new Error("plugin-disposed");
    const fetchImpl = options.fetchImpl ?? (typeof fetch === "function" ? fetch : undefined);
    if (!fetchImpl) throw new Error("fetch-unavailable");
    const timeoutMs = options.timeoutMs ?? DEFAULT_KERNEL_POST_TIMEOUT_MS;
    const controller = typeof AbortController === "function" ? new AbortController() : null;
    const externalSignal = init.signal;
    const onExternalAbort = () => controller?.abort();
    if (controller && externalSignal) {
        if (externalSignal.aborted) controller.abort();
        else externalSignal.addEventListener("abort", onExternalAbort, {once: true});
    }
    let timedOut = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeoutPromise = new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
            timedOut = true;
            controller?.abort();
            reject(new Error("kernel-post-timeout"));
        }, timeoutMs);
    });
    const requestInit: RequestInit = controller ? {...init, signal: controller.signal} : init;
    try {
        return await Promise.race([
            Promise.resolve().then(() => fetchImpl(url, requestInit)),
            timeoutPromise,
        ]);
    } catch (err) {
        if (timedOut) throw new Error("kernel-post-timeout");
        throw err;
    } finally {
        if (timer) clearTimeout(timer);
        if (externalSignal) externalSignal.removeEventListener?.("abort", onExternalAbort);
    }
}
