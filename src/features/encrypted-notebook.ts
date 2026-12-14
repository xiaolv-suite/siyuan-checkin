/**
 * 小驴打卡 · SiYuan 3.9 加密笔记本准入薄适配（doc#139 v2 · 契约 A）。
 *
 * 唯一事实源：`src/render/lv-encrypted-notebook.ts`（WO-01 由 lv-kit 同步，打卡落 render/）。
 * 本文件只做三件事，避免日记 / 锚点 / 事项同步各自再写一套：
 * 1) 绑定内核 IO：`lsNotebooks` 提供访问标记，`blocks.box` 提供块 → 笔记本归属；
 * 2) 提供 fail-closed 卫兵：命中加密本时返回可直接展示的中文原因，调用方据此中止写入；
 * 3) 让纯 DI 模块（note-anchor / occasion-siyuan-sync / bind-editor）经
 *    `bindCheckinEncryptedNotebookGuard` 复用同一份 30s 缓存，避免每次写入都拉清单。
 *
 * 3.8 兼容：旧内核不返回 `encrypted` / `unlocked` / `state`，gate 判定为非加密本，
 * 全部入口放行（fail-open）；只有拿到明确加密标记时才拦截。
 */

import {
    annotateNotebookOptions,
    createBlockNotebookLookup,
    createEncryptedNotebookGate,
    EncryptedNotebookError,
    formatEncryptedNotebookBlocked,
    getWorkspaceWriteBanner,
    isEncryptedNotebookBlocked,
    isEncryptedNotebookError,
    type AnnotatedNotebookOption,
    type EncryptedCheckResult,
    type EncryptedNotebookGate,
    type NotebookAccessLike,
    type WorkspaceWriteBanner,
    type WorkspaceWriteBannerInput,
} from "../render/lv-encrypted-notebook";
import {registerDoctorChecks, type LvDoctorCheckResult, type LvDoctorSnapshot} from "../render/lv-en-wire";

export {EncryptedNotebookError, isEncryptedNotebookError, annotateNotebookOptions, getWorkspaceWriteBanner};
export type {AnnotatedNotebookOption, WorkspaceWriteBanner};

/* ---------- GH6：3.8 宿主能力受限提示 ---------- */

/**
 * GH6：3.8 内核的 `lsNotebooks` 不带 `encrypted` / `unlocked` / `state`，
 * 写入口按契约 A fail-open 放行，加密本识别与只读判断都不可用。
 * 只读宿主版本，不发起任何内核调用；3.9 及以上返回 false。
 */
export function isKernel38Host(): boolean {
    const version = (globalThis as unknown as {siyuan?: {config?: {system?: {kernelVersion?: unknown}}}})
        .siyuan?.config?.system?.kernelVersion;
    return typeof version === "string" && /^3\.8(?:\.|$)/.test(version.trim());
}

/**
 * GH6：工作区写入横幅 + 3.8 降级提示。
 * `degradedText` 由调用方从 i18n 取；只在「降级」是唯一原因时替换共享实现的中文兜底文案，
 * 其余原因（加密本 / 只读 / 发布态）原样返回，3.9 及以上不显示。
 */
export function kernel38WriteBanner(
    input: Omit<WorkspaceWriteBannerInput, "degraded38">,
    degradedText: string,
): WorkspaceWriteBanner {
    const banner = getWorkspaceWriteBanner({...input, degraded38: isKernel38Host()});
    return banner.reasons.length === 1 && banner.reasons[0] === "degraded_3_8" ? {...banner, text: degradedText} : banner;
}
export type {EncryptedCheckResult};

/** 打卡写入口的统一动作描述（用于可读中文提示）。 */
export const CHECKIN_ENCRYPTED_ACTION = "日记、事项与锚点写入";

/** 与 index.ts `kernelPost` 对齐的最小传输签名（纯 DI，不直接触碰宿主）。 */
export interface CheckinKernelPostResult {
    code?: number;
    msg?: string;
    data?: unknown;
}

export type CheckinKernelPost = (url: string, payload: unknown) => Promise<CheckinKernelPostResult>;

/** fail-closed 卫兵结果：ok=false 时 reason 为可直接展示的中文原因。 */
export interface EncryptedWriteCheck {
    ok: boolean;
    reason?: string;
    notebookIDs?: string[];
    notebookNames?: string[];
}

export interface CheckinEncryptedNotebookGuard {
    /** 丢弃缓存（切换工作空间 / 用户解锁或锁定加密本后由宿主调用）。 */
    invalidate(): void;
    checkNotebook(notebookID: string): Promise<EncryptedCheckResult>;
    checkBlocks(blockIDs: readonly string[]): Promise<EncryptedCheckResult>;
    /** 笔记本级卫兵：命中加密本返回 {ok:false, reason}。 */
    guardNotebook(notebookID: string, action?: string): Promise<EncryptedWriteCheck>;
    /** 块 / 文档级卫兵：命中加密本返回 {ok:false, reason}。 */
    guardBlocks(blockIDs: readonly string[], action?: string): Promise<EncryptedWriteCheck>;
}

function readNotebooks(data: unknown): NotebookAccessLike[] {
    const list = (data as {notebooks?: unknown})?.notebooks;
    return Array.isArray(list) ? list as NotebookAccessLike[] : [];
}

/**
 * 构造打卡专用 guard：所有 IO 经 `post` 注入。
 * - 列表 / 归属读取失败一律放行（交给内核兜底），且共享 gate 不缓存坏结果；
 * - SQL 只读 `SELECT id, box FROM blocks`，与共享 lookup 的分片 / 缓存上限一致。
 */
export function createCheckinEncryptedNotebookGuard(post: CheckinKernelPost): CheckinEncryptedNotebookGuard {
    const lookup = createBlockNotebookLookup(async (stmt: string) => {
        const response = await post("/api/query/sql", {stmt});
        if (!response || (typeof response.code === "number" && response.code !== 0)) {
            throw new Error(response?.msg || "encrypted-notebook-sql-failed");
        }
        return Array.isArray(response.data) ? response.data as Array<{id?: string; box?: string}> : [];
    });
    const gate: EncryptedNotebookGate = createEncryptedNotebookGate({
        listNotebooks: async () => {
            const response = await post("/api/notebook/lsNotebooks", {});
            if (!response || (typeof response.code === "number" && response.code !== 0)) {
                throw new Error(response?.msg || "encrypted-notebook-list-failed");
            }
            return readNotebooks(response.data);
        },
        blockNotebooks: (blockIDs) => lookup.lookup(blockIDs),
        ttlMs: 30_000,
    });

    const toCheck = (hit: EncryptedCheckResult, action?: string): EncryptedWriteCheck => {
        if (hit.ok) return {ok: true};
        return {
            ok: false,
            reason: formatEncryptedNotebookBlocked(hit.names[0] || hit.notebookIDs[0], {
                action,
                extraCount: Math.max(0, hit.notebookIDs.length - 1),
            }),
            notebookIDs: [...hit.notebookIDs],
            notebookNames: [...hit.names],
        };
    };

    return {
        invalidate: () => gate.invalidate(),
        checkNotebook: (notebookID) => gate.checkNotebook(notebookID),
        checkBlocks: (blockIDs) => gate.checkBlocks(blockIDs),
        async guardNotebook(notebookID, action) {
            return toCheck(await gate.checkNotebook(notebookID), action);
        },
        async guardBlocks(blockIDs, action) {
            return toCheck(await gate.checkBlocks(blockIDs), action);
        },
    };
}

/* ---------- 组合根绑定（纯 DI 模块共用同一份缓存） ---------- */

let boundGuard: CheckinEncryptedNotebookGuard | null = null;

/** 由 index.ts 在 onload 绑定、onunload 解绑；未绑定时所有卫兵放行（测试 / 极早期）。 */
export function bindCheckinEncryptedNotebookGuard(guard: CheckinEncryptedNotebookGuard | null): void {
    boundGuard = guard;
}

export function checkinEncryptedNotebookGuard(): CheckinEncryptedNotebookGuard | null {
    return boundGuard;
}

/**
 * 目标解析失败时的原因回填（P2-4）：
 * 锁定的加密本在 `lsNotebooks` 里是 `closed=true`，会被日记目标解析的「打开本」列表过滤掉，
 * 于是 `resolveJournalTarget` 先返回 `notebook-not-found` / `no-notebook`，永远走不到写前卫兵。
 * 这里在**失败路径**上补一次显式配置笔记本的加密判定：命中加密本时把笼统原因替换成可读中文，
 * 普通本 / 3.8 无加密标记 / 未绑定卫兵 / 判定异常一律保留原 fallback，绝不改变 0 写语义。
 */
export async function encryptedNotebookTargetFailureReason(
    guard: CheckinEncryptedNotebookGuard | null | undefined,
    notebookID: string | undefined,
    fallback: string,
    action?: string,
): Promise<string> {
    const id = String(notebookID ?? "").trim();
    if (!guard || !id) return fallback;
    try {
        const admission = await guard.guardNotebook(id, action);
        return admission.ok ? fallback : (admission.reason || fallback);
    } catch {
        return fallback;
    }
}

/** 统一中文提示文案识别：只对「加密笔记本」可读提示弹 toast，避免把英文内核原因直接抛给用户。 */
export function isEncryptedNotebookBlockedText(text: unknown): boolean {
    return String(text ?? "").includes("加密笔记本");
}

/* ---------- Wave 1b · EN-wire 仓级只读 Doctor 探针 ---------- */

const ENWIRE_CHECK_ID = "checkin.journal-notebook";
const ENWIRE_CHECK_TITLE = "打卡 · 日记写入目标";

/** 注册日记写入目标的只读探针；只读设置台采集的 `snapshot.notebooks`，零写入。 */
export function registerCheckinEnwire(getJournalNotebookId: () => string): void {
    registerDoctorChecks([
        {
            id: ENWIRE_CHECK_ID,
            title: ENWIRE_CHECK_TITLE,
            run(snapshot: LvDoctorSnapshot): LvDoctorCheckResult {
                const targetId = String(getJournalNotebookId() || "").trim();
                if (!snapshot?.notebooks) {
                    return { id: ENWIRE_CHECK_ID, title: ENWIRE_CHECK_TITLE, status: "skipped", summary: "未采集笔记本清单", safeForExport: true };
                }
                if (!targetId) {
                    return { id: ENWIRE_CHECK_ID, title: ENWIRE_CHECK_TITLE, status: "ok", summary: "日记目标为自动选择（未固定笔记本）", safeForExport: true };
                }
                const target = (snapshot.notebooks.list || []).find((nb) => String(nb?.id || "") === targetId);
                if (!target) {
                    return { id: ENWIRE_CHECK_ID, title: ENWIRE_CHECK_TITLE, status: "warn", summary: `日记目标笔记本 ${targetId} 不在当前工作区`, safeForExport: true };
                }
                const name = String(target.name || targetId);
                if (isEncryptedNotebookBlocked({ ...target, id: targetId })) {
                    return { id: ENWIRE_CHECK_ID, title: ENWIRE_CHECK_TITLE, status: "warn", summary: `日记目标「${name}」是加密本，写入会被拒`, safeForExport: true };
                }
                return { id: ENWIRE_CHECK_ID, title: ENWIRE_CHECK_TITLE, status: "ok", summary: `日记目标「${name}」为普通本`, safeForExport: true };
            },
        },
    ]);
}
