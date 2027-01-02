// GENERATED — do not edit. Projected from packages/lv-kit/core/lv-diary-callout.ts by sync-kit --emit-lock.
/**
 * 小驴全生态 · T-P1-10 跨仓日记聚合原生 Callout 原语 (lv-diary-callout.ts)
 *
 * 纯 TS、无 Node/框架依赖、无顶层 DOM 副作用，面向 8 仓共用：
 * 1. 同日跨仓聚合到同一个原生 Callout（`> [!info] 🐴 今日小驴足迹`，0 裸 HTML），
 *    折叠态走思源原生块属性 `fold="1"`（不使用非原生 HTML/注释标记）；
 * 2. 托管/自由双区防覆写：托管行由插件生成，块属性只存内容指纹索引；
 *    用户手改托管行（指纹不匹配）或历史块缺指纹时 fail-closed，绝不覆盖手改内容，
 *    自由区（`> ✎ 自由区…` 之后）原样保留；
 * 3. 兼容思源 3.9.2 模板日记（#22314）：调用方经原生 `createDailyNote`/模板建日记后传入
 *    docId（或 `ensureDiaryDoc` 回调），本原语只在文末精准定位/追加足迹 Callout，
 *    绝不 update/覆写日记文档头与用户模板正文；
 * 4. 文档顶栏单粒克制胶囊：DOM 只挂文档非编辑区（拒绝 `.protyle-attr` / `.protyle-wysiwyg`），
 *    同一 docId 幂等单例，0 `.protyle-attr` 污染、0 全局 CSS 注入；
 * 5. 追评/助记/微反思/备注从 `custom-*` 属性物化到正文：纯 Markdown、幂等、无裸 HTML。
 */

export const LV_FOOTPRINT_ATTR = "custom-lv-footprint";
export const LV_FOOTPRINT_DATE_ATTR = "custom-lv-footprint-date";
export const LV_FOOTPRINT_HASH_ATTR = "custom-lv-footprint-managed-hash";
export const LV_FOOTPRINT_TITLE = "🐴 今日小驴足迹";
export const LV_FOOTPRINT_CALLOUT_HEADER = `> [!info] ${LV_FOOTPRINT_TITLE}`;
export const LV_FOOTPRINT_FREE_MARKER = "> ✎ 自由区（以下手写内容自动更新永不覆盖）";

export interface LvFootprintEntry {
    eventId?: string;
    date?: string;
    time?: string;
    source: string;
    sourceLabel?: string;
    icon?: string;
    text: string;
    refDocId?: string;
    refTitle?: string;
}

export interface NormalizedFootprintEntry {
    eventId: string;
    date: string;
    time: string;
    source: string;
    icon: string;
    text: string;
    line: string;
    key: string;
}

export interface ParsedFootprintCallout {
    ok: boolean;
    headerLine: string;
    managedLines: string[];
    freeLines: string[];
    freeMarkerPresent: boolean;
}

export interface RenderFootprintCalloutResult {
    markdown: string;
    changed: boolean;
    skippedUserEdited: boolean;
    conflictReason?: "user-edited" | "missing-hash";
    managedHash: string;
    managedLines: string[];
    addedLines: string[];
}

export interface LvFootprintChildBlock {
    id: string;
    type?: string;
    subtype?: string;
    markdown?: string;
    content?: string;
    ial?: string | Record<string, string>;
}

export interface LvDiaryCalloutTransport {
    getChildBlocks?: (parentId: string) => Promise<LvFootprintChildBlock[]>;
    getBlockAttrs?: (id: string) => Promise<Record<string, string> | null>;
    setBlockAttrs?: (id: string, attrs: Record<string, string | null>) => Promise<unknown>;
    getBlockKramdown?: (id: string) => Promise<string | null>;
    appendBlock?: (parentID: string, data: string, dataType: "markdown" | "dom") => Promise<unknown>;
    updateBlock?: (id: string, data: string, dataType: "markdown" | "dom") => Promise<unknown>;
}

export type LvFootprintPostFn = (
    endpoint: string,
    payload: Record<string, unknown>
) => Promise<{ code: number; msg?: string; data?: unknown }>;

export interface FootprintCalloutLookup {
    calloutBlockId: string | null;
    attrs: Record<string, string>;
    markdown: string | null;
    duplicateCount: number;
}

export interface UpsertDiaryFootprintParams {
    docId?: string;
    date: string;
    entries: readonly LvFootprintEntry[];
    notebookId?: string;
    ensureDiaryDoc?: (date: string, notebookId?: string) => Promise<string | null | undefined>;
    folded?: boolean;
}

export interface UpsertDiaryFootprintResult {
    ok: boolean;
    docId: string;
    calloutBlockId?: string;
    created: boolean;
    updated: boolean;
    skippedUserEdited: boolean;
    conflictReason?: "user-edited" | "missing-hash";
    managedHash?: string;
    managedLines?: string[];
    addedLines?: string[];
    duplicateCount: number;
    msg?: string;
}

function pad2(n: number): string {
    return String(n).padStart(2, "0");
}

export function normalizeFootprintDate(raw?: string | Date | null): string | null {
    if (raw instanceof Date && !Number.isNaN(raw.getTime())) {
        return `${raw.getFullYear()}-${pad2(raw.getMonth() + 1)}-${pad2(raw.getDate())}`;
    }
    const digits = String(raw ?? "").replace(/\D/g, "").slice(0, 8);
    if (digits.length !== 8) return null;
    const y = Number(digits.slice(0, 4));
    const m = Number(digits.slice(4, 6));
    const d = Number(digits.slice(6, 8));
    if (!y || m < 1 || m > 12 || d < 1 || d > 31) return null;
    return `${digits.slice(0, 4)}-${digits.slice(4, 6)}-${digits.slice(6, 8)}`;
}

function normalizeFootprintTime(raw?: string | null): string {
    const m = String(raw ?? "").trim().match(/^(\d{1,2}):(\d{2})/);
    if (!m) return "";
    const h = Math.max(0, Math.min(23, Number(m[1])));
    const min = Math.max(0, Math.min(59, Number(m[2])));
    return `${pad2(h)}:${pad2(min)}`;
}

/** 转义为纯文本：剥离标签/脚本、折叠换行、实体化 `<`/`>`，保证聚合输出 0 裸 HTML。 */
export function sanitizeFootprintText(raw: unknown, maxLen = 240): string {
    let s = String(raw ?? "");
    s = s.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, " ");
    s = s.replace(/<\/?[a-zA-Z][^>]*>/g, " ");
    s = s
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
    s = s.replace(/[\r\n\t]+/g, " ").replace(/\s+/g, " ").trim();
    const limit = Math.max(16, Math.floor(maxLen));
    if (s.length > limit) s = `${s.slice(0, limit - 1)}…`;
    return s;
}

export function normalizeFootprintEntry(
    entry: LvFootprintEntry | null | undefined,
    fallbackDate?: string | null
): NormalizedFootprintEntry | null {
    if (!entry || typeof entry !== "object") return null;
    const date = normalizeFootprintDate(entry.date) || normalizeFootprintDate(fallbackDate);
    if (!date) return null;
    const text = sanitizeFootprintText(entry.text);
    if (!text) return null;
    const source = String(entry.source || "lv").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 32) || "lv";
    const icon = sanitizeFootprintText(entry.icon || "", 8).replace(/&quot;/g, "").trim();
    const label = sanitizeFootprintText(entry.sourceLabel || source, 32);
    const time = normalizeFootprintTime(entry.time);
    const refId = String(entry.refDocId || "").replace(/[^a-zA-Z0-9-]/g, "").slice(0, 40);
    const refTitle = entry.refTitle ? sanitizeFootprintText(entry.refTitle, 64).replace(/"/g, "'") : "";
    const refPart = refId ? ` ((${refId}${refTitle ? ` "${refTitle}"` : ""}))` : "";
    const badge = `${icon ? `${icon} ` : ""}${label}`.trim();
    const prefix = time ? `${time} · ${badge}` : badge;
    const line = `> - ${prefix}：${text}${refPart}`;
    const eventId = String(entry.eventId || "").replace(/[^a-zA-Z0-9_.:-]/g, "").slice(0, 64);
    const key = eventId ? `id:${eventId}` : `txt:${date}|${time}|${source}|${text}`;
    return { eventId, date, time, source, icon, text, line, key };
}

function normalizeManagedLine(raw: string): string {
    const trimmed = String(raw ?? "").replace(/\r/g, "").replace(/\s+$/g, "").trim();
    if (!trimmed) return "";
    if (trimmed.startsWith(">")) return trimmed;
    return `> ${trimmed}`;
}

function managedLineTime(line: string): string {
    const m = line.match(/^>\s*-\s*(\d{2}:\d{2})\b/);
    return m ? m[1] : "99:99";
}

function mergeManagedLines(existing: readonly string[], incoming: readonly string[]): { lines: string[]; added: string[] } {
    const seen = new Set<string>();
    const merged: string[] = [];
    const existingSet = new Set<string>();
    for (const raw of existing) {
        const line = normalizeManagedLine(raw);
        if (!line || seen.has(line)) continue;
        seen.add(line);
        existingSet.add(line);
        merged.push(line);
    }
    const added: string[] = [];
    for (const raw of incoming) {
        const line = normalizeManagedLine(raw);
        if (!line || seen.has(line)) continue;
        seen.add(line);
        added.push(line);
        merged.push(line);
    }
    merged.sort((a, b) => {
        const ta = managedLineTime(a);
        const tb = managedLineTime(b);
        if (ta !== tb) return ta < tb ? -1 : 1;
        return a.localeCompare(b);
    });
    added.sort((a, b) => {
        const ta = managedLineTime(a);
        const tb = managedLineTime(b);
        if (ta !== tb) return ta < tb ? -1 : 1;
        return a.localeCompare(b);
    });
    return { lines: merged, added: added.filter((l) => !existingSet.has(l)) };
}

/** 托管区内容指纹（只存索引，不存正文）：FNV-1a 双 32 位拼 16 位 hex，稳定跨端。 */
export function hashFootprintManagedLines(lines: readonly string[]): string {
    const payload = lines.map((l) => normalizeManagedLine(l)).join("\n");
    let h1 = 0xdeadbeef ^ payload.length;
    let h2 = 0x41c6ce57 ^ payload.length;
    for (let i = 0; i < payload.length; i++) {
        const ch = payload.charCodeAt(i);
        h1 = Math.imul(h1 ^ ch, 2654435761);
        h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = (h1 ^ (h1 >>> 16)) >>> 0;
    h2 = (h2 ^ (h2 >>> 16)) >>> 0;
    return `${h1.toString(16).padStart(8, "0")}${h2.toString(16).padStart(8, "0")}`;
}

function stripTrailingIalLines(lines: string[]): string[] {
    const out = [...lines];
    while (out.length > 0 && /^\s*\{:[^}]*\}\s*$/.test(out[out.length - 1])) out.pop();
    while (out.length > 0 && !out[out.length - 1].trim()) out.pop();
    return out;
}

function freeMarkerContent(): string {
    return LV_FOOTPRINT_FREE_MARKER.replace(/^>\s?/, "").trim();
}

export function isFootprintCalloutHeader(line: string): boolean {
    return /^>\s*\[!info\][+-]?\s*🐴\s*今日小驴足迹/.test(String(line || "").trim());
}

export function parseFootprintCalloutMarkdown(markdown: string): ParsedFootprintCallout {
    const lines = stripTrailingIalLines(String(markdown ?? "").replace(/\r\n/g, "\n").split("\n"));
    const headerIdx = lines.findIndex((l) => isFootprintCalloutHeader(l));
    if (headerIdx < 0) {
        return { ok: false, headerLine: "", managedLines: [], freeLines: [], freeMarkerPresent: false };
    }
    const bodyLines: string[] = [];
    for (let i = headerIdx + 1; i < lines.length; i++) {
        const line = lines[i];
        if (!/^\s*>/.test(line)) break;
        bodyLines.push(line.replace(/\s+$/g, ""));
    }
    const marker = freeMarkerContent();
    let markerIdx = -1;
    for (let i = 0; i < bodyLines.length; i++) {
        const content = bodyLines[i].replace(/^\s*>\s?/, "").trim();
        if (content === marker || content.startsWith("✎ 自由区")) {
            markerIdx = i;
            break;
        }
    }
    const managedRaw = markerIdx >= 0 ? bodyLines.slice(0, markerIdx) : bodyLines;
    const managedLines = managedRaw.map((l) => l.trim()).filter(Boolean);
    const freeLines = markerIdx >= 0 ? bodyLines.slice(markerIdx + 1) : [];
    return {
        ok: true,
        headerLine: lines[headerIdx].trim(),
        managedLines,
        freeLines,
        freeMarkerPresent: markerIdx >= 0,
    };
}

function normalizeFreeLines(lines: readonly string[] | undefined): string[] {
    const out: string[] = [];
    for (const raw of lines || []) {
        const s = String(raw ?? "").replace(/\r/g, "").replace(/\s+$/g, "");
        if (!s.trim()) continue;
        out.push(/^\s*>/.test(s) ? s : `> ${s}`);
    }
    return out;
}

export function buildFootprintCalloutMarkdown(
    entries: readonly LvFootprintEntry[],
    options?: {
        date?: string;
        managedLines?: readonly string[];
        freeLines?: readonly string[];
    }
): string {
    const fallbackDate = normalizeFootprintDate(options?.date);
    const incoming: string[] = [];
    if (options?.managedLines?.length) {
        for (const line of options.managedLines) incoming.push(normalizeManagedLine(line));
    } else {
        for (const entry of entries || []) {
            const n = normalizeFootprintEntry(entry, fallbackDate);
            if (!n) continue;
            if (fallbackDate && n.date !== fallbackDate) continue;
            incoming.push(n.line);
        }
    }
    const merged = mergeManagedLines([], incoming).lines;
    const out = [LV_FOOTPRINT_CALLOUT_HEADER, ...merged, LV_FOOTPRINT_FREE_MARKER, ...normalizeFreeLines(options?.freeLines)];
    return out.join("\n");
}

export function renderMergedFootprintCallout(params: {
    existingMarkdown?: string | null;
    storedManagedHash?: string | null;
    entries: readonly LvFootprintEntry[];
    date?: string;
}): RenderFootprintCalloutResult {
    const existingRaw = String(params.existingMarkdown || "").replace(/\r\n/g, "\n").trimEnd();
    const parsed = parseFootprintCalloutMarkdown(existingRaw);
    const fallbackDate = normalizeFootprintDate(params.date);
    const incomingLines: string[] = [];
    for (const entry of params.entries || []) {
        const n = normalizeFootprintEntry(entry, fallbackDate);
        if (!n) continue;
        if (fallbackDate && n.date !== fallbackDate) continue;
        incomingLines.push(n.line);
    }
    if (!parsed.ok) {
        const markdown = buildFootprintCalloutMarkdown(params.entries, { date: params.date || undefined });
        const built = parseFootprintCalloutMarkdown(markdown);
        return {
            markdown,
            changed: true,
            skippedUserEdited: false,
            managedHash: hashFootprintManagedLines(built.managedLines),
            managedLines: built.managedLines,
            addedLines: built.managedLines,
        };
    }
    const currentHash = hashFootprintManagedLines(parsed.managedLines);
    const stored = String(params.storedManagedHash || "").trim();
    if (parsed.managedLines.length > 0) {
        if (!stored) {
            return {
                markdown: existingRaw,
                changed: false,
                skippedUserEdited: false,
                conflictReason: "missing-hash",
                managedHash: currentHash,
                managedLines: parsed.managedLines,
                addedLines: [],
            };
        }
        if (stored !== currentHash) {
            return {
                markdown: existingRaw,
                changed: false,
                skippedUserEdited: true,
                conflictReason: "user-edited",
                managedHash: currentHash,
                managedLines: parsed.managedLines,
                addedLines: [],
            };
        }
    }
    const merged = mergeManagedLines(parsed.managedLines, incomingLines);
    const markdown = buildFootprintCalloutMarkdown([], {
        managedLines: merged.lines,
        freeLines: parsed.freeLines,
    });
    const changed = markdown !== existingRaw;
    return {
        markdown: changed ? markdown : existingRaw,
        changed,
        skippedUserEdited: false,
        managedHash: hashFootprintManagedLines(merged.lines),
        managedLines: merged.lines,
        addedLines: merged.added,
    };
}

function parseIalAttrs(raw: unknown): Record<string, string> {
    if (!raw) return {};
    if (typeof raw === "object" && !Array.isArray(raw)) {
        const out: Record<string, string> = {};
        for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
            if (v !== undefined && v !== null) out[k] = String(v);
        }
        return out;
    }
    const out: Record<string, string> = {};
    for (const m of String(raw).matchAll(/([a-zA-Z0-9-]+)="([^"]*)"/g)) {
        out[m[1]] = m[2]
            .replace(/&quot;/g, '"')
            .replace(/&lt;/g, "<")
            .replace(/&gt;/g, ">")
            .replace(/&amp;/g, "&");
    }
    return out;
}

function extractBlockId(tx: unknown): string | null {
    if (!tx) return null;
    if (typeof tx === "string") return tx.trim() || null;
    if (Array.isArray(tx)) {
        for (const item of tx) {
            const id = extractBlockId(item);
            if (id) return id;
        }
        return null;
    }
    if (typeof tx !== "object") return null;
    const obj = tx as Record<string, unknown>;
    const dataObj = obj.data && typeof obj.data === "object" ? (obj.data as Record<string, unknown>) : null;
    if (typeof dataObj?.id === "string" && (dataObj.id as string).trim()) return (dataObj.id as string).trim();
    if (typeof obj.id === "string" && obj.id.trim()) return obj.id.trim();
    const ops = Array.isArray(obj.doOperations) ? (obj.doOperations as Array<Record<string, unknown>>) : [];
    for (const op of ops) {
        if (typeof op.id === "string" && op.id.trim()) return op.id.trim();
        const data = typeof op.data === "string" ? op.data : "";
        const m = data.match(/data-node-id="([^"]+)"/i);
        if (m && m[1]) return m[1];
    }
    if (typeof obj.data === "string") {
        const m = obj.data.match(/data-node-id="([^"]+)"/i);
        if (m && m[1]) return m[1];
    }
    return null;
}

/** 通用 postFn → 思源内核 API 适配器（只读写 Callout 块与属性，不提供整篇文档 update）。 */
export function createLvDiaryCalloutPostTransport(postFn: LvFootprintPostFn): LvDiaryCalloutTransport {
    if (typeof postFn !== "function") throw new Error("[FOOTPRINT-TRANSPORT] postFn is required");
    const call = async (endpoint: string, payload: Record<string, unknown>): Promise<unknown> => {
        const res = await postFn(endpoint, payload);
        if (!res || res.code !== 0) {
            throw new Error(`[FOOTPRINT-API] ${endpoint} failed: ${res?.msg || res?.code || "unknown"}`);
        }
        return res.data;
    };
    return {
        getChildBlocks: async (parentId) => {
            const data = await call("/api/block/getChildBlocks", { id: parentId });
            return Array.isArray(data) ? (data as LvFootprintChildBlock[]).filter((b) => b && typeof b.id === "string") : [];
        },
        getBlockAttrs: async (id) => {
            const data = await call("/api/attr/getBlockAttrs", { id });
            return data && typeof data === "object" ? (data as Record<string, string>) : {};
        },
        setBlockAttrs: async (id, attrs) => {
            await call("/api/attr/setBlockAttrs", { id, attrs });
        },
        getBlockKramdown: async (id) => {
            const data = await call("/api/block/getBlockKramdown", { id });
            if (typeof data === "string") return data;
            if (data && typeof data === "object" && typeof (data as Record<string, unknown>).kramdown === "string") {
                return (data as Record<string, string>).kramdown;
            }
            return null;
        },
        appendBlock: async (parentID, data, dataType) => call("/api/block/appendBlock", { parentID, data, dataType }),
        updateBlock: async (id, data, dataType) => call("/api/block/updateBlock", { id, data, dataType }),
    };
}

export async function findFootprintCallout(
    transport: LvDiaryCalloutTransport,
    docId: string,
    date: string
): Promise<FootprintCalloutLookup> {
    const targetDate = normalizeFootprintDate(date);
    if (!targetDate) return { calloutBlockId: null, attrs: {}, markdown: null, duplicateCount: 0 };
    const children = transport.getChildBlocks ? await transport.getChildBlocks(docId) : [];
    const matches: Array<{ id: string; attrs: Record<string, string>; markdown: string | null }> = [];
    for (const child of children || []) {
        if (!child || typeof child.id !== "string" || !child.id.trim()) continue;
        const inlineAttrs = parseIalAttrs(child.ial);
        let attrs: Record<string, string> = { ...inlineAttrs };
        const inlineMarkdown = typeof child.markdown === "string" ? child.markdown : "";
        const headerHit = parseFootprintCalloutMarkdown(inlineMarkdown).ok;
        const attrHit = attrs[LV_FOOTPRINT_ATTR] === "1" || Boolean(attrs[LV_FOOTPRINT_DATE_ATTR]);
        if (!headerHit && !attrHit) continue;
        if (transport.getBlockAttrs) {
            try {
                const live = await transport.getBlockAttrs(child.id);
                if (live && typeof live === "object") attrs = { ...attrs, ...live };
            } catch { /* soft */ }
        }
        const rowDate = normalizeFootprintDate(attrs[LV_FOOTPRINT_DATE_ATTR]);
        if (rowDate && rowDate !== targetDate) continue;
        let markdown = inlineMarkdown;
        if (!parseFootprintCalloutMarkdown(markdown).ok && transport.getBlockKramdown) {
            try {
                markdown = (await transport.getBlockKramdown(child.id)) || "";
            } catch {
                markdown = "";
            }
        }
        const parsed = parseFootprintCalloutMarkdown(markdown);
        if (!parsed.ok && attrs[LV_FOOTPRINT_ATTR] !== "1") continue;
        if (!rowDate && !headerHit && !parsed.ok) continue;
        matches.push({ id: child.id.trim(), attrs, markdown: markdown || null });
    }
    if (matches.length === 0) return { calloutBlockId: null, attrs: {}, markdown: null, duplicateCount: 0 };
    const first = matches[0];
    return {
        calloutBlockId: first.id,
        attrs: first.attrs,
        markdown: first.markdown,
        duplicateCount: Math.max(0, matches.length - 1),
    };
}

const footprintMutexMap = new Map<string, Promise<unknown>>();

async function runWithFootprintLock<T>(key: string, fn: () => Promise<T>): Promise<T> {
    const prev = footprintMutexMap.get(key) || Promise.resolve();
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
        release = resolve;
    });
    const chained = prev.catch(() => {}).then(() => gate);
    footprintMutexMap.set(key, chained);
    await prev.catch(() => {});
    try {
        return await fn();
    } finally {
        release();
        if (footprintMutexMap.get(key) === chained) footprintMutexMap.delete(key);
    }
}

function normalizedEntriesForDate(entries: readonly LvFootprintEntry[], date: string): NormalizedFootprintEntry[] {
    const out: NormalizedFootprintEntry[] = [];
    const seen = new Set<string>();
    for (const entry of entries || []) {
        const n = normalizeFootprintEntry(entry, date);
        if (!n || n.date !== date || seen.has(n.key)) continue;
        seen.add(n.key);
        out.push(n);
    }
    return out;
}

/**
 * 同日跨仓足迹聚合写入：同一天只保留 1 个原生 Callout；已有块时按托管/自由双区合并；
 * 手改托管行或缺指纹的历史块 fail-closed 跳过（不覆盖手改内容）。
 * 仅操作 Callout 块自身，绝不改写文档头、模板正文或用户自由区。
 */
export async function upsertDiaryFootprint(
    transport: LvDiaryCalloutTransport,
    params: UpsertDiaryFootprintParams
): Promise<UpsertDiaryFootprintResult> {
    const date = normalizeFootprintDate(params.date);
    if (!date) return { ok: false, docId: "", created: false, updated: false, skippedUserEdited: false, duplicateCount: 0, msg: "invalid-date" };
    const entries = normalizedEntriesForDate(params.entries, date);
    if (entries.length === 0) {
        return { ok: false, docId: String(params.docId || ""), created: false, updated: false, skippedUserEdited: false, duplicateCount: 0, msg: "no-entries" };
    }
    let docId = String(params.docId || "").trim();
    if (!docId && params.ensureDiaryDoc) {
        docId = String((await params.ensureDiaryDoc(date, params.notebookId)) || "").trim();
    }
    if (!docId) {
        return { ok: false, docId: "", created: false, updated: false, skippedUserEdited: false, duplicateCount: 0, msg: "missing-doc" };
    }
    return runWithFootprintLock(`${docId}::${date}`, async () => {
        const lookup = await findFootprintCallout(transport, docId, date);
        if (lookup.calloutBlockId) {
            let existingMarkdown = lookup.markdown;
            if (!parseFootprintCalloutMarkdown(existingMarkdown || "").ok && transport.getBlockKramdown) {
                existingMarkdown = (await transport.getBlockKramdown(lookup.calloutBlockId)) || "";
            }
            if (!existingMarkdown) {
                return { ok: false, docId, calloutBlockId: lookup.calloutBlockId, created: false, updated: false, skippedUserEdited: false, duplicateCount: lookup.duplicateCount, msg: "cannot-read-callout" };
            }
            const rendered = renderMergedFootprintCallout({
                existingMarkdown,
                storedManagedHash: lookup.attrs[LV_FOOTPRINT_HASH_ATTR] || null,
                entries,
                date,
            });
            if (rendered.conflictReason) {
                return {
                    ok: true,
                    docId,
                    calloutBlockId: lookup.calloutBlockId,
                    created: false,
                    updated: false,
                    skippedUserEdited: rendered.skippedUserEdited,
                    conflictReason: rendered.conflictReason,
                    managedHash: rendered.managedHash,
                    managedLines: rendered.managedLines,
                    addedLines: [] as string[],
                    duplicateCount: lookup.duplicateCount,
                };
            }
            let updated = false;
            if (rendered.changed) {
                if (!transport.updateBlock) {
                    return { ok: false, docId, calloutBlockId: lookup.calloutBlockId, created: false, updated: false, skippedUserEdited: false, duplicateCount: lookup.duplicateCount, msg: "missing-updateBlock" };
                }
                await transport.updateBlock(lookup.calloutBlockId, rendered.markdown, "markdown");
                updated = true;
            }
            const wantFold = params.folded !== false;
            const attrsChanged = lookup.attrs[LV_FOOTPRINT_ATTR] !== "1"
                || lookup.attrs[LV_FOOTPRINT_DATE_ATTR] !== date
                || lookup.attrs[LV_FOOTPRINT_HASH_ATTR] !== rendered.managedHash
                || (wantFold && lookup.attrs.fold !== "1");
            if (attrsChanged && transport.setBlockAttrs) {
                const attrs: Record<string, string> = {
                    [LV_FOOTPRINT_ATTR]: "1",
                    [LV_FOOTPRINT_DATE_ATTR]: date,
                    [LV_FOOTPRINT_HASH_ATTR]: rendered.managedHash,
                };
                if (wantFold) attrs.fold = "1";
                await transport.setBlockAttrs(lookup.calloutBlockId, attrs);
            }
            return {
                ok: true,
                docId,
                calloutBlockId: lookup.calloutBlockId,
                created: false,
                updated,
                skippedUserEdited: false,
                managedHash: rendered.managedHash,
                managedLines: rendered.managedLines,
                addedLines: rendered.addedLines,
                duplicateCount: lookup.duplicateCount,
            };
        }

        if (!transport.appendBlock) {
            return { ok: false, docId, created: false, updated: false, skippedUserEdited: false, duplicateCount: 0, msg: "missing-appendBlock" };
        }
        const markdown = buildFootprintCalloutMarkdown(entries, { date });
        const parsed = parseFootprintCalloutMarkdown(markdown);
        const managedHash = hashFootprintManagedLines(parsed.managedLines);
        const tx = await transport.appendBlock(docId, markdown, "markdown");
        let blockId = extractBlockId(tx);
        if (!blockId) {
            const after = await findFootprintCallout(transport, docId, date);
            blockId = after.calloutBlockId;
        }
        if (!blockId) {
            return { ok: false, docId, created: false, updated: false, skippedUserEdited: false, duplicateCount: 0, msg: "append-no-block-id" };
        }
        if (transport.setBlockAttrs) {
            const attrs: Record<string, string> = {
                [LV_FOOTPRINT_ATTR]: "1",
                [LV_FOOTPRINT_DATE_ATTR]: date,
                [LV_FOOTPRINT_HASH_ATTR]: managedHash,
            };
            if (params.folded !== false) attrs.fold = "1";
            await transport.setBlockAttrs(blockId, attrs);
        }
        return {
            ok: true,
            docId,
            calloutBlockId: blockId,
            created: true,
            updated: false,
            skippedUserEdited: false,
            managedHash,
            managedLines: parsed.managedLines,
            addedLines: parsed.managedLines,
            duplicateCount: 0,
        };
    });
}
