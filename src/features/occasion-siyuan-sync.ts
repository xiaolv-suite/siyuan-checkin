/* T-2021：事项 2.0 思源原生任务块双向映射引擎。
   设计契约：
   1. 纯依赖注入（KernelPost + 显式 todayKey / nowMs），零宿主全局访问，符合 R-A1 架构边界；
   2. 严格对齐 Task Horizon v3.3.6 kernel.js 原生任务块协议（type='i' AND subtype='t'）：
      - 自动解析 appendBlock 返回的外层列表（type='l'）至真实任务子项（type='i', subtype='t'）；
      - 在 updateBlock 后原子覆写 custom-completion-time / custom-start-date / custom-time /
        custom-priority / custom-status / custom-milestone-event / custom-remark / custom-lv-occasion-id；
   3. 仅删除明确带有 custom-lv-occasion-id 归属印记的镜像块，绝不误删用户自有正文块。 */

import {
    describeElapsedSpan,
    describeOccasionMilestone,
    describeRecurrence,
    elapsedSpanSince,
    getOccurrenceDate,
    isOccasionCompleted,
    nextOccasionMilestones,
    occasionCategoryIcon,
    occasionCategoryLabelKey,
    occasionMilestoneEligible,
    resolveOccasionCategory,
    type Occasion,
} from "../occasions";
import {t} from "../i18n";
import { appendIalLine } from "../render/core/lv-ial";
import type {KernelPost, KernelPostResult} from "./note-anchor";
import { assertSafeSqlText, sanitizeImportedText } from "../import-sanitize";

export const OCCASION_BOOK_DOC_ATTR = "custom-lv-occasion-book";
export const OCCASION_TASK_ID_ATTR = "custom-lv-occasion-id";
export const OCCASION_CATEGORY_ATTR = "custom-lv-occasion-category";
export const OCCASION_BOOK_DEFAULT_TITLE = "📅 小驴事项簿";

export class OccasionTaskBlockReadError extends Error {}
export class OccasionTaskBlockMissingError extends Error {}
export class OccasionTaskBlockStructureError extends Error {}

/* 3.9 加密本写入口卫兵（doc#139 v2 · 契约 A）：由组合根绑定；未绑定时放行（单测 / 极早期）。 */
export interface OccasionWriteGuard {
    assertNotebookWritable(notebookId: string): Promise<{ok: boolean; reason?: string}>;
    assertBlocksWritable(blockIds: readonly string[]): Promise<{ok: boolean; reason?: string}>;
}

let occasionWriteGuard: OccasionWriteGuard | null = null;

export function bindOccasionWriteGuard(guard: OccasionWriteGuard | null): void {
    occasionWriteGuard = guard;
}

async function guardOccasionNotebook(notebookId: string): Promise<{ok: boolean; reason?: string}> {
    if (!occasionWriteGuard || !notebookId) return {ok: true};
    try {
        return await occasionWriteGuard.assertNotebookWritable(notebookId);
    } catch (error) {
        return {ok: false, reason: error instanceof Error ? error.message : String(error)};
    }
}

async function guardOccasionBlocks(blockIds: readonly string[]): Promise<{ok: boolean; reason?: string}> {
    const ids = (blockIds ?? []).filter(Boolean);
    if (!occasionWriteGuard || !ids.length) return {ok: true};
    try {
        return await occasionWriteGuard.assertBlocksWritable(ids);
    } catch (error) {
        return {ok: false, reason: error instanceof Error ? error.message : String(error)};
    }
}

export interface OccasionTaskSyncPayload {
    effectiveDate: string;
    done: boolean;
    markdown: string;
    attrs: Record<string, string>;
}

function escapeSql(raw: string): string {
    return assertSafeSqlText(raw, "occasion sql", 1024);
}

async function safePost(post: KernelPost, url: string, payload: unknown): Promise<KernelPostResult & {data?: unknown}> {
    try {
        return (await post(url, payload)) as KernelPostResult & {data?: unknown};
    } catch (error) {
        return {code: -1, msg: error instanceof Error ? error.message : String(error)};
    }
}

/**
 * 纯函数：生成单条事项对应的思源原生复选框 Markdown 与 Task Horizon 标准属性表。
 */
export function buildOccasionTaskSyncPayload(
    item: Occasion,
    todayKey: string,
    nowMs: number,
    taskBlockId = "",
): OccasionTaskSyncPayload {
    const nextDate = getOccurrenceDate(item, todayKey);
    const effectiveDate = nextDate || item.date;
    const done = isOccasionCompleted(item, effectiveDate);
    const marker = !item.enabled ? "-" : done ? "x" : " ";
    const category = resolveOccasionCategory(item);
    const icon = occasionCategoryIcon(category);
    const safeName = sanitizeImportedText(item.name.replace(/[\r\n]+/g, " ").trim()) || item.name.replace(/[\r\n]+/g, " ").trim();
    const timePrefix = item.time ? `${item.time} ` : "";
    const contextSuffix = item.contextBlockId ? ` ((${item.contextBlockId} '📎笔记'))` : "";
    const markdown = `- [${marker}] ${icon} ${timePrefix}${safeName}${contextSuffix}`;

    const remarkParts: string[] = [t(occasionCategoryLabelKey(category))];
    const recText = describeRecurrence(item);
    if (recText) remarkParts.push(recText);
    if (item.enabled && occasionMilestoneEligible(item)) {
        const span = elapsedSpanSince(item.date, todayKey);
        const spanText = span ? describeElapsedSpan(span) : "";
        if (spanText) remarkParts.push(spanText);
        const milestone = nextOccasionMilestones(item, todayKey, 1)[0];
        if (milestone) remarkParts.push(describeOccasionMilestone(item, milestone));
    }
    if (item.note) {
        const cleanNote = sanitizeImportedText(item.note.replace(/[\r\n]+/g, " ").trim());
        if (cleanNote) remarkParts.push(cleanNote);
    }

    const statusId = !item.enabled ? "cancelled" : done ? "done" : "todo";
    const isMilestone = item.kind === "birthday" || item.kind === "anniversary";

    const attrs: Record<string, string> = {
        [OCCASION_TASK_ID_ATTR]: item.id,
        [OCCASION_CATEGORY_ATTR]: category,
        "custom-completion-time": effectiveDate,
        "custom-start-date": effectiveDate,
        "custom-time": item.time || "",
        "custom-priority": item.priority || "",
        "custom-status": statusId,
        "custom-milestone-event": isMilestone ? "1" : "",
        "custom-remark": remarkParts.join(" · ").slice(0, 400),
        "custom-task-complete-at": done ? new Date(nowMs).toISOString() : "",
        ...(taskBlockId ? {"custom-task-horizon-attr-host-owner": taskBlockId} : {}),
        "custom-task-horizon-attr-host-updated-at": String(nowMs),
    };

    return {effectiveDate, done, markdown, attrs};
}

function extractInsertedBlockId(data: unknown): string {
    if (!Array.isArray(data) || !data.length) return "";
    const first = data[0] as {doOperations?: Array<{id?: unknown}>} | undefined;
    const opId = first?.doOperations?.[0]?.id;
    return typeof opId === "string" ? opId.trim() : "";
}

async function resolveRealTaskItemBlockId(post: KernelPost, candidateBlockId: string): Promise<string> {
    if (!candidateBlockId) return "";
    const stmt = `
        WITH RECURSIVE tree(id, depth) AS (
            SELECT '${escapeSql(candidateBlockId)}', 0
            UNION ALL
            SELECT b.id, tree.depth + 1 FROM blocks b JOIN tree ON b.parent_id = tree.id WHERE tree.depth < 4
        )
        SELECT b.id FROM blocks b JOIN tree ON tree.id = b.id
        WHERE b.type = 'i' AND b.subtype = 't'
        ORDER BY tree.depth ASC, b.sort ASC, b.created ASC LIMIT 1
    `;
    const res = await safePost(post, "/api/query/sql", {stmt});
    const rows = res.code === 0 && Array.isArray(res.data) ? (res.data as Array<{id?: string}>) : [];
    if (rows.length && rows[0]?.id) return String(rows[0].id).trim();
    // 回退：直接检查子块列表（新建块尚未刷入 SQLite 索引的瞬态窗口）
    const childrenRes = await safePost(post, "/api/block/getChildBlocks", {id: candidateBlockId});
    const children = childrenRes.code === 0 && Array.isArray(childrenRes.data)
        ? (childrenRes.data as Array<{id?: string; type?: string; subType?: string; subtype?: string}>)
        : [];
    const directItem = children.find((c) => {
        const tp = String(c.type || "").toLowerCase();
        const sub = String(c.subType || c.subtype || "").toLowerCase();
        return (tp === "i" || tp === "nodelistitem") && sub === "t";
    });
    if (directItem?.id) return String(directItem.id).trim();
    return candidateBlockId;
}

function extractCreatedDocId(data: unknown): string {
    if (typeof data === "string") return data.replace(/^"|"$/g, "").trim();
    if (data && typeof data === "object") {
        const obj = data as Record<string, unknown>;
        const raw = obj.id ?? obj.rootID ?? obj.rootId ?? obj.docId ?? obj.docID ?? obj.data;
        if (typeof raw === "string") return raw.replace(/^"|"$/g, "").trim();
    }
    return "";
}

const occasionBookInFlight = new Map<string, Promise<{ok: boolean; docId: string; reason?: string}>>();

/**
 * 零配置定位或幂等创建《📅 小驴事项簿》文档（single-flight 并发防重 + 返回值归一化 + 未知结果同本只读回查）。
 */
export async function ensureOccasionBookDoc(
    post: KernelPost,
    notebookId: string,
    docTitle = OCCASION_BOOK_DEFAULT_TITLE,
): Promise<{ok: boolean; docId: string; reason?: string}> {
    const safeTitle = docTitle.replace(/[\\/]/g, "／").trim() || OCCASION_BOOK_DEFAULT_TITLE;
    const flightKey = `${notebookId || "*"}::${safeTitle}`;
    const existingFlight = occasionBookInFlight.get(flightKey);
    if (existingFlight) {
        return existingFlight;
    }

    const run = async (): Promise<{ok: boolean; docId: string; reason?: string}> => {
        const notebookGuard = await guardOccasionNotebook(notebookId);
        if (!notebookGuard.ok) return {ok: false, docId: "", reason: notebookGuard.reason || "encrypted-notebook"};
        const byAttr = await safePost(post, "/api/query/sql", {
            stmt: `SELECT b.id FROM blocks b JOIN attributes a ON a.block_id=b.id AND a.name='${OCCASION_BOOK_DOC_ATTR}' AND a.value='1' WHERE b.type='d' ORDER BY b.id ASC LIMIT 1`,
        });
        if (byAttr.code !== 0 || !Array.isArray(byAttr.data)) return {ok: false, docId: "", reason: "book-query-unavailable"};
        if (byAttr.data.length) {
            const hit = (byAttr.data[0] as {id?: string})?.id;
            if (hit) return {ok: true, docId: String(hit)};
        }

        if (!notebookId) return {ok: false, docId: "", reason: "no-notebook"};
        const hubBranchPath = `/01-小驴打卡/${safeTitle}`;
        const legacyHubBranchPath = `/02-小驴打卡/${safeTitle}`;
        const legacyNamedBranchPath = `/小驴打卡/${safeTitle}`;
        const legacyHPath = `/${safeTitle}`;
        const findByPath = async (): Promise<{ok: boolean; docId: string; reason?: string}> => {
            const byPath = await safePost(post, "/api/query/sql", {
                stmt: `SELECT id FROM blocks WHERE type = 'd' AND box = '${escapeSql(notebookId)}' AND (hpath = '${escapeSql(hubBranchPath)}' OR hpath = '${escapeSql(legacyHubBranchPath)}' OR hpath = '${escapeSql(legacyNamedBranchPath)}' OR hpath = '${escapeSql(legacyHPath)}' OR hpath = '${escapeSql(safeTitle)}') ORDER BY id ASC LIMIT 1`,
            });
            if (byPath.code !== 0 || !Array.isArray(byPath.data)) return {ok: false, docId: "", reason: "book-query-unavailable"};
            if (byPath.data.length) {
                const docId = String((byPath.data[0] as {id?: string})?.id || "").trim();
                if (docId) return {ok: true, docId};
            }
            return {ok: true, docId: ""};
        };

        const pathHit = await findByPath();
        if (!pathHit.ok) return pathHit;
        if (pathHit.docId) {
            const marked = await safePost(post, "/api/attr/setBlockAttrs", {id: pathHit.docId, attrs: {[OCCASION_BOOK_DOC_ATTR]: "1"}});
            return {ok: marked.code === 0, docId: pathHit.docId, ...(marked.code === 0 ? {} : {reason: marked.msg || "book-attributes-failed"})};
        }

        const branchCheck = await safePost(post, "/api/query/sql", {
            stmt: `SELECT id, hpath FROM blocks WHERE type = 'd' AND box = '${escapeSql(notebookId)}' AND (hpath = '/01-小驴打卡' OR hpath = '/02-小驴打卡' OR hpath = '/小驴打卡') ORDER BY CASE hpath WHEN '/01-小驴打卡' THEN 0 WHEN '/02-小驴打卡' THEN 1 ELSE 2 END ASC LIMIT 1`,
        });
        if (branchCheck.code !== 0 || !Array.isArray(branchCheck.data)) return {ok: false, docId: "", reason: "book-query-unavailable"};
        const branchRow = branchCheck.data[0] as {id?: string; hpath?: string} | undefined;
        const hasHubBranch = Boolean(branchRow);
        const hpath = hasHubBranch
            ? `${String(branchRow?.hpath || "/01-小驴打卡")}/${safeTitle}`
            : legacyHPath;

        const existingByHPath = await safePost(post, "/api/filetree/getIDsByHPath", {notebook: notebookId, path: hpath});
        if (existingByHPath.code === 0 && Array.isArray(existingByHPath.data)) {
            const matchedId = existingByHPath.data.find((id): id is string => typeof id === "string" && id.trim().length > 0)?.trim() || "";
            if (matchedId) {
                const marked = await safePost(post, "/api/attr/setBlockAttrs", {id: matchedId, attrs: {[OCCASION_BOOK_DOC_ATTR]: "1"}});
                return {ok: marked.code === 0, docId: matchedId, ...(marked.code === 0 ? {} : {reason: marked.msg || "book-attributes-failed"})};
            }
        }

        const intro = `> 本页面由「小驴打卡 · 事项 2.0」自动维护，所有事项均以思源原生任务块呈现，可在 **Task Horizon** 的日历、看板、时间轴与四象限视图中直接查看与勾选。\n`;
        const created = await safePost(post, "/api/filetree/createDocWithMd", {
            notebook: notebookId,
            path: hpath,
            markdown: intro,
        });
        let docId = created.code === 0 ? extractCreatedDocId(created.data) : "";
        if (!docId) {
            const recoveredPath = await findByPath();
            if (recoveredPath.ok && recoveredPath.docId) {
                docId = recoveredPath.docId;
            } else {
                const recoveredTree = await safePost(post, "/api/filetree/getIDsByHPath", {notebook: notebookId, path: hpath});
                if (recoveredTree.code === 0 && Array.isArray(recoveredTree.data)) {
                    const matchedId = recoveredTree.data.find((id): id is string => typeof id === "string" && id.trim().length > 0)?.trim() || "";
                    if (matchedId) docId = matchedId;
                }
            }
        }
        if (!docId) return {ok: false, docId: "", reason: created.msg || "create-doc-failed"};
        const marked = await safePost(post, "/api/attr/setBlockAttrs", {id: docId, attrs: {[OCCASION_BOOK_DOC_ATTR]: "1"}});
        return {ok: marked.code === 0, docId, ...(marked.code === 0 ? {} : {reason: marked.msg || "book-attributes-failed"})};
    };

    const promise = run().finally(() => {
        if (occasionBookInFlight.get(flightKey) === promise) {
            occasionBookInFlight.delete(flightKey);
        }
    });
    occasionBookInFlight.set(flightKey, promise);
    return promise;
}

const inMemoryOccasionBlockIds = new Map<string, string>();
const occasionSyncChains = new Map<string, Promise<unknown>>();

/**
 * 将单条事项幂等同步为思源文档中的原生任务块，并写入 Task Horizon 全套属性。
 */
export async function syncOccasionToSiyuanBlock(
    post: KernelPost,
    item: Occasion,
    options: {notebookId: string; todayKey: string; nowMs: number; bookDocId?: string; allowAppend?: boolean; beforeAppend?: () => Promise<void>; onAppended?: (blockId: string, bookDocId: string) => Promise<void>},
): Promise<{ok: boolean; blockId?: string; bookDocId?: string; reason?: string}> {
    const queue = occasionSyncChains.get(item.id) || Promise.resolve();
    let releaseLock!: () => void;
    const taskGate = new Promise<void>((resolve) => { releaseLock = resolve; });
    occasionSyncChains.set(item.id, queue.then(() => taskGate, () => taskGate));
    try {
        await queue;
        const effectiveBlockId = item.blockId || (options.allowAppend === false ? undefined : inMemoryOccasionBlockIds.get(item.id));
        const effectiveItem = effectiveBlockId ? {...item, blockId: effectiveBlockId} : item;
        const result = await doSyncOccasionToSiyuanBlock(post, effectiveItem, options);
        if (result.ok && result.blockId) {
            inMemoryOccasionBlockIds.set(item.id, result.blockId);
        }
        return result;
    } finally {
        releaseLock();
        if (occasionSyncChains.get(item.id) === taskGate) {
            occasionSyncChains.delete(item.id);
        }
    }
}

interface ExistingTaskBlockRow {
    id?: string;
    type?: string;
    subtype?: string;
    markdown?: string;
}

/**
 * 增量更新已有事项任务块（严格 Fail-Closed）：
 * 1. 读取块主行与（当正文变化时）首段落子块，任何 SQL 读取故障、空结果、多行或非任务结构一律抛错且 0 写请求；
 * 2. 仅完成态变化时只调用 updateTaskListItemMarker，绝不整块 updateBlock 覆写用户在 Task Horizon 添加的子块；
 * 3. 正文变化时只更新首行 NodeParagraph 子块，且 setBlockAttrs 仅写入本插件自有的标识与状态属性，绝不覆写 custom-priority/custom-remark 等 Task Horizon 属性。
 */
export async function incrementalUpdateExistingOccasionTaskBlock(
    post: KernelPost,
    existingTaskBlockId: string,
    item: Occasion,
    options: {todayKey: string; nowMs: number; bookDocId?: string},
    preloadedRow?: ExistingTaskBlockRow,
): Promise<{ok: boolean; blockId: string; bookDocId?: string; reason?: string}> {
    const bookDocId = options.bookDocId || "";
    const blockGuard = await guardOccasionBlocks([existingTaskBlockId, bookDocId]);
    if (!blockGuard.ok) {
        return {ok: false, blockId: existingTaskBlockId, ...(bookDocId ? {bookDocId} : {}), reason: blockGuard.reason || "encrypted-notebook"};
    }
    let row = preloadedRow;
    if (!row || typeof row.markdown !== "string") {
        const res = await safePost(post, "/api/query/sql", {
            stmt: `SELECT id, type, subtype, markdown FROM blocks WHERE id = '${escapeSql(existingTaskBlockId)}' AND type = 'i' AND subtype = 't' LIMIT 1`,
        });
        if (res.code !== 0 || !Array.isArray(res.data)) {
            throw new OccasionTaskBlockReadError(res.msg || `读取已有事项任务块 ${existingTaskBlockId} 失败，已取消增量同步`);
        }
        if (res.data.length === 0) {
            throw new OccasionTaskBlockMissingError(`事项任务块 ${existingTaskBlockId} 不存在或非任务列表项，已取消增量同步`);
        }
        if (res.data.length !== 1) {
            throw new OccasionTaskBlockReadError(`事项任务块 ${existingTaskBlockId} 查询返回多行，身份不唯一，已取消增量同步`);
        }
        row = res.data[0] as ExistingTaskBlockRow;
    }

    if (!row || row.id !== existingTaskBlockId || row.type !== "i" || row.subtype !== "t" || typeof row.markdown !== "string") {
        throw new OccasionTaskBlockStructureError(`事项任务块 ${existingTaskBlockId} 返回异常结构，已取消增量同步`);
    }

    const firstLine = row.markdown.split(/\r?\n/)[0] ?? "";
    const taskMatch = firstLine.match(/^[-*]\s+\[([ xX-])\]\s*(.*)$/);
    if (!taskMatch) {
        throw new OccasionTaskBlockStructureError(`事项任务块 ${existingTaskBlockId} 首行非合法任务列表项结构，已取消增量同步`);
    }

    const existingMarkerRaw = taskMatch[1];
    const existingMarker = existingMarkerRaw === "X" ? "x" : existingMarkerRaw;
    const existingBody = taskMatch[2].trim();

    const initialPayload = buildOccasionTaskSyncPayload(item, options.todayKey, options.nowMs, existingTaskBlockId);
    const expectedMatch = initialPayload.markdown.match(/^[-*]\s+\[([ xX-])\]\s*(.*)$/);
    const expectedMarker = expectedMatch ? expectedMatch[1] : (!item.enabled ? "-" : initialPayload.done ? "x" : " ");
    const expectedBody = (expectedMatch ? expectedMatch[2] : initialPayload.markdown).trim();

    const bodyChanged = existingBody !== expectedBody;
    const markerChanged = existingMarker !== expectedMarker;

    let firstChildParaId = "";
    if (bodyChanged) {
        const childRes = await safePost(post, "/api/query/sql", {
            stmt: `SELECT id, type FROM blocks WHERE parent_id = '${escapeSql(existingTaskBlockId)}' ORDER BY sort, id LIMIT 1`,
        });
        if (childRes.code !== 0 || !Array.isArray(childRes.data)) {
            throw new OccasionTaskBlockReadError(childRes.msg || `读取事项任务块 ${existingTaskBlockId} 子块失败，已取消增量同步`);
        }
        if (childRes.data.length === 0) {
            throw new OccasionTaskBlockStructureError(`事项任务块 ${existingTaskBlockId} 缺失首段落子块，已取消增量同步`);
        }
        const firstChild = childRes.data[0] as {id?: unknown; type?: unknown} | undefined;
        if (!firstChild || firstChild.type !== "p" || typeof firstChild.id !== "string" || !firstChild.id.trim() || firstChild.id === existingTaskBlockId) {
            throw new OccasionTaskBlockStructureError(`事项任务块 ${existingTaskBlockId} 首子块非有效段落结构，已取消增量同步`);
        }
        firstChildParaId = firstChild.id.trim();
    }

    if (bodyChanged && firstChildParaId) {
        const updated = await safePost(post, "/api/block/updateBlock", {
            id: firstChildParaId,
            data: expectedBody,
            dataType: "markdown",
        });
        if (updated.code !== 0) {
            return {ok: false, blockId: existingTaskBlockId, ...(bookDocId ? {bookDocId} : {}), reason: updated.msg || "update-result-unknown"};
        }
    }

    if (markerChanged) {
        const markerRes = await safePost(post, "/api/block/updateTaskListItemMarker", {
            id: existingTaskBlockId,
            marker: expectedMarker,
        });
        if (markerRes.code !== 0) {
            return {ok: false, blockId: existingTaskBlockId, ...(bookDocId ? {bookDocId} : {}), reason: markerRes.msg || "marker-update-failed"};
        }
    }

    const ownedAttrs: Record<string, string> = {
        [OCCASION_TASK_ID_ATTR]: item.id,
        [OCCASION_CATEGORY_ATTR]: resolveOccasionCategory(item),
        "custom-status": initialPayload.attrs["custom-status"],
    };
    const attrsResult = await safePost(post, "/api/attr/setBlockAttrs", {
        id: existingTaskBlockId,
        attrs: ownedAttrs,
    });
    return {
        ok: attrsResult.code === 0,
        blockId: existingTaskBlockId,
        ...(bookDocId ? {bookDocId} : {}),
        ...(attrsResult.code !== 0 ? {reason: attrsResult.msg || "task-attributes-failed"} : {}),
    };
}

async function doSyncOccasionToSiyuanBlock(
    post: KernelPost,
    item: Occasion,
    options: {notebookId: string; todayKey: string; nowMs: number; bookDocId?: string; allowAppend?: boolean; beforeAppend?: () => Promise<void>; onAppended?: (blockId: string, bookDocId: string) => Promise<void>},
): Promise<{ok: boolean; blockId?: string; bookDocId?: string; reason?: string}> {
    const entryGuard = await guardOccasionNotebook(options.notebookId);
    if (!entryGuard.ok) return {ok: false, ...(options.bookDocId ? {bookDocId: options.bookDocId} : {}), reason: entryGuard.reason || "encrypted-notebook"};
    let existingTaskBlockId = "";
    let preloadedRow: ExistingTaskBlockRow | undefined;

    // 1. 优先检验已绑定的 blockId 是否仍在库中
    if (item.blockId) {
        const check = await safePost(post, "/api/query/sql", {
            stmt: `SELECT id, type, subtype, markdown FROM blocks WHERE id = '${escapeSql(item.blockId)}' LIMIT 1`,
        });
        if (check.code !== 0 || !Array.isArray(check.data)) return {ok: false, blockId: item.blockId, reason: "task-query-unavailable"};
        const rows = check.data as ExistingTaskBlockRow[];
        if (rows.length && rows[0]?.id) {
            if (rows[0].type === "i" && rows[0].subtype === "t") {
                existingTaskBlockId = String(rows[0].id);
                preloadedRow = rows[0];
            } else {
                existingTaskBlockId = await resolveRealTaskItemBlockId(post, String(rows[0].id));
            }
        }
    }

    // 2. 若未命中，按 custom-lv-occasion-id 属性反查防重复建块
    if (!existingTaskBlockId) {
        const byAttr = await safePost(post, "/api/query/sql", {
            stmt: `SELECT b.id, b.type, b.subtype, b.markdown FROM blocks b JOIN attributes a ON a.block_id = b.id WHERE a.name = '${OCCASION_TASK_ID_ATTR}' AND a.value = '${escapeSql(item.id)}' AND b.type = 'i' AND b.subtype = 't' ORDER BY b.updated DESC LIMIT 1`,
        });
        if (byAttr.code !== 0 || !Array.isArray(byAttr.data)) return {ok: false, reason: "task-query-unavailable"};
        const rows = byAttr.data as ExistingTaskBlockRow[];
        if (rows.length && rows[0]?.id) {
            existingTaskBlockId = String(rows[0].id);
            preloadedRow = rows[0];
        }
    }

    // 3. 已有块严格走增量同步（fail-closed 抛错 0 写请求；绝不覆写 Task Horizon 优先级/备注/子块）
    const bookDocId = options.bookDocId || "";
    if (existingTaskBlockId) {
        return await incrementalUpdateExistingOccasionTaskBlock(
            post,
            existingTaskBlockId,
            item,
            {todayKey: options.todayKey, nowMs: options.nowMs, bookDocId},
            preloadedRow,
        );
    }

    // 4. 新建任务块追加至《📅 小驴事项簿》并写入初始 Task Horizon 标准属性
    const initialPayload = buildOccasionTaskSyncPayload(item, options.todayKey, options.nowMs, "");
    let finalBookDocId = bookDocId;
    if (options.allowAppend === false) return {ok: false, ...(finalBookDocId ? {bookDocId: finalBookDocId} : {}), reason: "creation-result-unknown"};
    if (!finalBookDocId) {
        const book = await ensureOccasionBookDoc(post, options.notebookId);
        if (!book.ok || !book.docId) return {ok: false, reason: book.reason || "book-unavailable"};
        finalBookDocId = book.docId;
    }
    const bookGuard = await guardOccasionBlocks([finalBookDocId]);
    if (!bookGuard.ok) return {ok: false, ...(finalBookDocId ? {bookDocId: finalBookDocId} : {}), reason: bookGuard.reason || "encrypted-notebook"};
    await options.beforeAppend?.();
    const appended = await safePost(post, "/api/block/appendBlock", {
        parentID: finalBookDocId,
        data: appendIalLine(initialPayload.markdown, { [OCCASION_TASK_ID_ATTR]: item.id }),
        dataType: "markdown",
    });
    if (appended.code !== 0) return {ok: false, bookDocId: finalBookDocId, reason: appended.msg || "append-failed"};
    const outerId = extractInsertedBlockId(appended.data);
    if (!outerId) return {ok: false, bookDocId: finalBookDocId, reason: "missing-inserted-id"};
    const finalTaskBlockId = await resolveRealTaskItemBlockId(post, outerId);
    await options.onAppended?.(finalTaskBlockId, finalBookDocId);

    const finalPayload = buildOccasionTaskSyncPayload(item, options.todayKey, options.nowMs, finalTaskBlockId);
    const attrsResult = await safePost(post, "/api/attr/setBlockAttrs", {
        id: finalTaskBlockId,
        attrs: finalPayload.attrs,
    });

    return {ok: attrsResult.code === 0, blockId: finalTaskBlockId, ...(finalBookDocId ? {bookDocId: finalBookDocId} : {}), ...(attrsResult.code !== 0 ? {reason: attrsResult.msg || "task-attributes-failed"} : {})};
}

/**
 * 删除事项时安全清理本插件创建的镜像任务块（仅清理带有匹配 custom-lv-occasion-id 印记的块）。
 */
export async function removeOccasionMirroredBlock(
    post: KernelPost,
    occasionId: string,
    blockId?: string,
): Promise<{ok: boolean; deleted: boolean}> {
    let targetId = blockId || "";
    if (targetId) {
        const attrsRes = await safePost(post, "/api/attr/getBlockAttrs", {id: targetId});
        const attrs = attrsRes.code === 0 && attrsRes.data && typeof attrsRes.data === "object"
            ? (attrsRes.data as Record<string, string>)
            : {};
        if (attrs[OCCASION_TASK_ID_ATTR] !== occasionId) {
            targetId = "";
        }
    }
    if (!targetId) {
        const byAttr = await safePost(post, "/api/query/sql", {
            stmt: `SELECT block_id FROM attributes WHERE name = '${OCCASION_TASK_ID_ATTR}' AND value = '${escapeSql(occasionId)}' LIMIT 1`,
        });
        const rows = byAttr.code === 0 && Array.isArray(byAttr.data) ? (byAttr.data as Array<{block_id?: string}>) : [];
        if (rows.length && rows[0]?.block_id) targetId = String(rows[0].block_id);
    }
    if (!targetId) return {ok: true, deleted: false};
    const deleteGuard = await guardOccasionBlocks([targetId]);
    if (!deleteGuard.ok) return {ok: false, deleted: false};

    // 检查父列表容器是否仅有这一个子项，避免留下空列表壳
    let deleteId = targetId;
    const infoRes = await safePost(post, "/api/query/sql", {
        stmt: `SELECT parent_id FROM blocks WHERE id = '${escapeSql(targetId)}' LIMIT 1`,
    });
    const parentId = infoRes.code === 0 && Array.isArray(infoRes.data) && infoRes.data.length
        ? String((infoRes.data[0] as {parent_id?: string})?.parent_id || "")
        : "";
    if (parentId) {
        const parentCheck = await safePost(post, "/api/query/sql", {
            stmt: `SELECT b.type, (SELECT COUNT(1) FROM blocks c WHERE c.parent_id = b.id) AS cnt FROM blocks b WHERE b.id = '${escapeSql(parentId)}' LIMIT 1`,
        });
        const pRow = parentCheck.code === 0 && Array.isArray(parentCheck.data) && parentCheck.data.length
            ? (parentCheck.data[0] as {type?: string; cnt?: number | string})
            : undefined;
        if (pRow?.type === "l" && Number(pRow.cnt) <= 1) {
            deleteId = parentId;
        }
    }
    const del = await safePost(post, "/api/block/deleteBlock", {id: deleteId});
    return {ok: del.code === 0, deleted: del.code === 0};
}

/**
 * 反向对账：扫描思源文档中已被用户或 Task Horizon 勾选为 [x]/[X] 的镜像块，回流未记录的本期完成状态。
 */
export async function reconcileOccasionsFromSiyuanBlocks(
    post: KernelPost,
    occasions: readonly Occasion[],
    todayKey: string,
): Promise<{completedPairs: Array<{id: string; occurrenceDate: string}>; staleCycleItems: Occasion[]; missingBlockOccasionIds: string[]}> {
    const bound = occasions.filter((item) => item.enabled && Boolean(item.blockId));
    if (!bound.length) return {completedPairs: [], staleCycleItems: [], missingBlockOccasionIds: []};

    const byBlockId = new Map<string, {id?: string; markdown?: string; dueDate?: string}>();
    let allChunksOk = true;
    const CHUNK_SIZE = 100;
    for (let offset = 0; offset < bound.length; offset += CHUNK_SIZE) {
        const chunk = bound.slice(offset, offset + CHUNK_SIZE);
        const idList = chunk.map((item) => `'${escapeSql(item.blockId!)}'`).join(",");
        const res = await safePost(post, "/api/query/sql", {
            stmt: `SELECT b.id, b.markdown, a.value AS dueDate FROM blocks b LEFT JOIN attributes a ON a.block_id = b.id AND a.name = 'custom-completion-time' WHERE b.id IN (${idList}) LIMIT ${chunk.length + 10}`,
        });
        if (res.code !== 0 || !Array.isArray(res.data)) {
            allChunksOk = false;
            continue;
        }
        const rows = res.data as Array<{id?: string; markdown?: string; dueDate?: string}>;
        for (const r of rows) {
            if (r.id) byBlockId.set(String(r.id), r);
        }
    }

    const completedPairs: Array<{id: string; occurrenceDate: string}> = [];
    const staleCycleItems: Occasion[] = [];
    const missingBlockOccasionIds: string[] = [];

    for (const item of bound) {
        const row = byBlockId.get(item.blockId!);
        if (!row) {
            if (allChunksOk) {
                inMemoryOccasionBlockIds.delete(item.id);
                missingBlockOccasionIds.push(item.id);
            }
            continue;
        }
        const nextDate = getOccurrenceDate(item, todayKey) || item.date;
        const checkedInDoc = /^[\s>*+-]*\[[xX]\]/m.test(String(row.markdown || ""));
        const blockDueDate = String(row.dueDate || "").trim();

        if (checkedInDoc) {
            const targetDate = /^\d{4}-\d{2}-\d{2}$/.test(blockDueDate) ? blockDueDate : nextDate;
            if (!isOccasionCompleted(item, targetDate)) {
                completedPairs.push({id: item.id, occurrenceDate: targetDate});
            } else if (item.recurrence !== "once" && nextDate > targetDate && !isOccasionCompleted(item, nextDate)) {
                // 周期事项已跨过上一轮完成日进入新一轮，但思源块仍停留在旧日期且打勾：加入待推进刷新队列
                staleCycleItems.push(item);
            }
        } else if (blockDueDate && blockDueDate !== nextDate) {
            staleCycleItems.push(item);
        }
    }

    return {completedPairs, staleCycleItems, missingBlockOccasionIds};
}
