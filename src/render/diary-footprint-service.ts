/**
 * T-P1-10 跨仓日记聚合：启动时把今日日记已有全生态 LifeLog 条目汇总进唯一折叠原生 Callout，
 * 不创建日记文档、不改模板头，手改托管行由共享原语 fail-closed 保护。
 */
import { KERNEL_ENDPOINTS, kernelPost } from "../api/kernel";
import { findTodayDailyNoteProbe } from "./lv-notice-kit";
import { createLvDiaryCalloutPostTransport, upsertDiaryFootprint, type LvFootprintEntry } from "./core/lv-diary-callout";

export function buildCheckinFootprintEntries(
    rows: ReadonlyArray<Record<string, unknown>>,
    date: string,
): LvFootprintEntry[] {
    const entries: LvFootprintEntry[] = [];
    for (const row of rows || []) {
        const id = String(row.id || "").trim();
        if (!id) continue;
        const rawText = (String(row.markdown || "").replace(/\{:[^}]*\}\s*$/g, "").trim() || String(row.content || "").replace(/\u200b/g, " ").trim()).replace(/^[-*+]\s+/, "").trim();
        if (!rawText) continue;
        const time = rawText.match(/^(\d{2}:\d{2})\b/)?.[1] || "";
        const body = rawText.replace(/^\d{2}:\d{2}\s*/, "").trim() || rawText;
        entries.push({ eventId: id, date, time, source: "小驴", text: body });
    }
    return entries;
}

export async function aggregateTodayDiaryFootprint(): Promise<void> {
    try {
        const postFn = async (endpoint: string, payload: Record<string, unknown>) => {
            try {
                const res: any = await kernelPost(endpoint, payload);
                return { code: typeof res?.code === "number" ? res.code : res ? 0 : -1, msg: res?.msg, data: res?.data };
            } catch (err) {
                return { code: -1, msg: String(err) };
            }
        };
        const now = new Date();
        const date = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
        const probe = await findTodayDailyNoteProbe(undefined, { postFn });
        if (probe.status !== "found" || !probe.docId) return;
        const docId = probe.docId;
        const stmt = `SELECT id, content, markdown, ial FROM blocks WHERE root_id = '${docId.replace(/'/g, "''")}' ` +
            `AND (ial LIKE '%custom-lv-lifelog="1"%' OR ial LIKE '%custom-lifelog-type="%') ORDER BY created ASC, id ASC LIMIT 300`;
        const res = await postFn(KERNEL_ENDPOINTS.querySql, { stmt });
        const entries = buildCheckinFootprintEntries(Array.isArray(res.data) ? (res.data as Array<Record<string, unknown>>) : [], date);
        if (entries.length === 0) return;
        const transport = createLvDiaryCalloutPostTransport(postFn);
        await upsertDiaryFootprint(transport, { docId, date, entries, folded: true });
    } catch { /* best-effort on startup */ }
}
