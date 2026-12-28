/* 生成文件的保存通道（T-1255）。
   思源 Android/iOS/鸿蒙客户端里没有「网页下载」这回事：blob: URL 会被 WebView 当成一次导航，
   结果不是保存文件，而是宿主自己重启。这些容器必须走宿主的原生保存通道——
   先把内容写进 /assets，再把该 URL 交给宿主的 saveExportFile。
   桌面端与普通浏览器仍用临时 Blob 下载，行为不变。 */
import { fetchPost, saveExportFile } from "siyuan";
import type { APIFormData, PutFileRequestInput } from "siyuan";
import {t} from "./i18n";
import {sanitizeDiagnosticDetail} from "./features/diagnostics";

/* 通知经依赖注入接入（组合根 index.ts 注入 render/notice 的 showMessage），
   本模块保持组合根之外的架构契约：不直接依赖 render/ui。 */
export type DownloadNotifier = (message: string, duration: number, level?: "info" | "error") => void;
let downloadNotifier: DownloadNotifier | undefined;
export function setDownloadNotifier(fn: DownloadNotifier): void { downloadNotifier = fn; }
function notify(message: string, duration: number, level?: "info" | "error"): void {
    try { downloadNotifier?.(message, duration, level); } catch { /* 通知失败不影响保存主流程 */ }
}

export interface GeneratedFile {
    fileName: string;
    content: string | Uint8Array;
    mime: string;
}

function toBlobPart(content: string | Uint8Array): BlobPart {
    return content instanceof Uint8Array ? new Uint8Array(content) : content;
}

export type SaveOutcome = "native" | "browser" | "failed";

type NativeBridge = {JSAndroid?: {saveExportFile?: unknown}; webkit?: {messageHandlers?: {saveExportFile?: unknown}}; JSHarmony?: {saveExportFile?: unknown}};

function safeExportErrorDetail(error: unknown): string {
    const raw = error instanceof Error ? error.message : typeof error === "string" ? error : "";
    return sanitizeDiagnosticDetail(raw) || t("common.unknownError");
}

/** 只认宿主的原生保存桥，不按 getFrontend() 名字猜：browser-mobile 是真浏览器，Blob 下载没问题。 */
export function nativeExportBridge(): "android" | "ios" | "harmony" | undefined {
    const host = window as unknown as NativeBridge;
    if (host.JSAndroid?.saveExportFile) return "android";
    if (host.webkit?.messageHandlers?.saveExportFile) return "ios";
    if (host.JSHarmony?.saveExportFile) return "harmony";
    return undefined;
}

/** 资源文件名：扩展名按原名取，主干只留 ASCII 安全字符并带时间戳，避免同名覆盖与目录穿越。 */
export function assetPathFor(fileName: string, stamp: number): string {
    const leaf = fileName.trim().replace(/\\/g, "/");
    const base = leaf.slice(leaf.lastIndexOf("/") + 1);
    const dot = base.lastIndexOf(".");
    const ext = dot > 0 ? base.slice(dot).toLowerCase() : "";
    const stem = (dot > 0 ? base.slice(0, dot) : base).replace(/[^A-Za-z0-9._-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 64) || "export";
    return `/assets/${stem}-${stamp}${ext}`;
}

function putAsset(path: string, content: string | Uint8Array, mime: string): Promise<void> {
    return new Promise((resolve, reject) => {
        // siyuan 1.3.0 的 FetchPost multipart 参数带 APIFormData 品牌字段（仅类型层），
        // 运行时仍上传原生 FormData；在 API 边界声明品牌类型，不改请求体字段与行为。
        const form = new FormData() as APIFormData<PutFileRequestInput>;
        form.set("path", path);
        form.set("isDir", "false");
        form.set("file", new File([toBlobPart(content)], path.slice(path.lastIndexOf("/") + 1), {type: mime}));
        fetchPost("/api/file/putFile", form, (response) => {
            if (!response || response.code === 0) resolve();
            else reject(new Error(String(response.msg || `code ${response.code}`)));
        }, undefined, (response) => reject(new Error(String(response?.msg || "putFile failed"))));
    });
}

function callContainerBridge(container: "android" | "ios" | "harmony", uri: string): boolean {
    const host = window as unknown as NativeBridge & {JSAndroid?: {saveExportFile?: (uri: string) => void}; webkit?: {messageHandlers?: {saveExportFile?: {postMessage: (uri: string) => void}}}; JSHarmony?: {saveExportFile?: (uri: string) => void}};
    try {
        if (container === "android") { if (!host.JSAndroid?.saveExportFile) return false; host.JSAndroid.saveExportFile(uri); return true; }
        if (container === "ios") { const handler = host.webkit?.messageHandlers?.saveExportFile; if (!handler) return false; handler.postMessage(uri); return true; }
        if (!host.JSHarmony?.saveExportFile) return false;
        host.JSHarmony.saveExportFile(uri);
        return true;
    } catch {
        return false;
    }
}

function requestNativeSave(container: "android" | "ios" | "harmony", uri: string): boolean {
    if (typeof saveExportFile === "function") {
        void Promise.resolve(saveExportFile(uri)).then((result: unknown) => {
            /* 宿主的保存通道会按前端能力直接拒绝（返回 status:"error"），
               这时必须退回容器原生桥，否则文件写进了 /assets 却没有任何保存动作。 */
            const status = (result as {status?: string} | undefined)?.status;
            if (status && status !== "success" && !callContainerBridge(container, uri)) {
                notify(t("msg.exportSaveFail", {error: safeExportErrorDetail(status)}), 7000, "error");
            }
        }).catch((error) => { if (!callContainerBridge(container, uri)) notify(t("msg.exportSaveFail", {error: safeExportErrorDetail(error)}), 7000, "error"); });
        return true;
    }
    /* 宿主未导出该 API 时直接用原生桥（V1 形态，不占用宿主的完成回调全局函数）。 */
    if (!callContainerBridge(container, uri)) {
        notify(t("msg.exportSaveFail", {error: `${container} bridge unavailable`}), 7000, "error");
        return false;
    }
    return true;
}

function browserDownload(file: GeneratedFile): void {
    const url = URL.createObjectURL(new Blob([toBlobPart(file.content)], {type: file.mime}));
    const link = document.createElement("a");
    link.href = url;
    link.download = file.fileName;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 0);
}

/** 保存一份插件生成的文件；原生容器下绝不产生 blob 导航。 */
export async function saveGeneratedFile(file: GeneratedFile, stamp: number = Date.now()): Promise<SaveOutcome> {
    const container = nativeExportBridge();
    if (!container) {
        try {
            browserDownload(file);
            return "browser";
        } catch (error) {
            notify(t("msg.exportSaveFail", {error: safeExportErrorDetail(error)}), 7000, "error");
            return "failed";
        }
    }
    try {
        const path = assetPathFor(file.fileName, stamp);
        await putAsset(path, file.content, file.mime);
        if (!requestNativeSave(container, `${location.origin}${path}`)) {
            return "failed";
        }
        notify(t("msg.exportSaved", {path}), 6200);
        return "native";
    } catch (error) {
        notify(t("msg.exportSaveFail", {error: safeExportErrorDetail(error)}), 7000, "error");
        return "failed";
    }
}
