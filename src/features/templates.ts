import type {CheckinTemplate,} from "../catalog";
import type {CheckinKind, CheckinPriority, CheckinSchedule, CheckinTimeSlot, UserTemplate} from "../types";
import {normalizeRecordStep} from "../record-step";
import {RECENT_TEMPLATES_LIMIT} from "../view-preferences";

/** T-1349：记录一次模板套用；存量与新增都修剪、去重置顶并保留最近 N 条，纯函数不落盘。 */
export function recordRecentTemplate(recents: readonly string[], name: string): string[] {
    const trimmed = name.trim();
    if (!trimmed) return recents.map((entry) => entry.trim()).filter(Boolean);
    return [trimmed, ...recents.map((entry) => entry.trim()).filter((entry) => entry && entry !== trimmed)].slice(0, RECENT_TEMPLATES_LIMIT);
}

const TEMPLATE_SCHEDULE_TYPES = new Set(["daily", "weekly", "workdays", "custom", "interval", "quota"]);
const TEMPLATE_TIME_SLOTS: ReadonlySet<string> = new Set(["any", "morning", "afternoon", "evening"]);
const TEMPLATE_LIMITS = {id: 128, name: 64, icon: 16, unit: 16, group: 32, note: 2000} as const;

function boundedTemplateText(value: unknown, max: number): string {
    return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function normalizeTemplateSchedule(rawSchedule: unknown): CheckinSchedule {
    const source = rawSchedule && typeof rawSchedule === "object" ? rawSchedule as Record<string, unknown> : undefined;
    if (!source) return {type: "daily"};
    const type = typeof source.type === "string" && TEMPLATE_SCHEDULE_TYPES.has(source.type) ? source.type as CheckinSchedule["type"] : "daily";
    const schedule: CheckinSchedule = {type};
    if (Array.isArray(source.weekdays)) {
        const weekdays = [...new Set(source.weekdays.map(Number).filter((day) => Number.isInteger(day) && day >= 0 && day <= 6))].sort((left, right) => left - right);
        if (weekdays.length) schedule.weekdays = weekdays;
    }
    if (Number.isFinite(Number(source.intervalDays))) {
        const intervalDays = Math.round(Number(source.intervalDays));
        if (intervalDays >= 1) schedule.intervalDays = Math.min(3650, intervalDays);
    }
    if (typeof source.anchorDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(source.anchorDate)) schedule.anchorDate = source.anchorDate;
    const rawQuota = source.quota;
    if (rawQuota && typeof rawQuota === "object") {
        const quota = rawQuota as Record<string, unknown>;
        if ((quota.period === "week" || quota.period === "month") && (quota.countMode === "dates" || quota.countMode === "value") && Number.isFinite(Number(quota.amount)) && Number(quota.amount) > 0) {
            schedule.quota = {period: quota.period, amount: Number(quota.amount), countMode: quota.countMode, ...(quota.weekStartsOn === 1 ? {weekStartsOn: 1 as const} : {})};
        }
    }
    return schedule;
}

export function normalizeUserTemplate(value: unknown, now = new Date().toISOString()): UserTemplate | undefined {
    if (!value || typeof value !== "object") return undefined;
    const raw = value as Partial<UserTemplate>;
    const kind: CheckinKind = ["binary", "count", "duration", "quantity", "custom"].includes(raw.kind as string) ? raw.kind as CheckinKind : "binary";
    const priority: CheckinPriority = ["low", "medium", "high"].includes(raw.priority as string) ? raw.priority as CheckinPriority : "medium";
    const schedule = normalizeTemplateSchedule(raw.schedule);
    const id = boundedTemplateText(raw.id, TEMPLATE_LIMITS.id);
    const name = boundedTemplateText(raw.name, TEMPLATE_LIMITS.name);
    if (!id || !name) return undefined;
    const completionSource = raw.completionSource === "tomato" ? "tomato" as const : "manual" as const;
    const tomatoMode = raw.tomatoMode === "sessions" ? "sessions" as const : "minutes" as const;
    const recordStep = normalizeRecordStep(kind, raw.recordStep);
    const timeSlot = typeof raw.timeSlot === "string" && TEMPLATE_TIME_SLOTS.has(raw.timeSlot) ? raw.timeSlot as CheckinTimeSlot : undefined;
    return {id, name, icon: boundedTemplateText(raw.icon, TEMPLATE_LIMITS.icon) || "✓", kind, target: Number.isFinite(raw.target) ? Math.max(0, Number(raw.target)) : 1, unit: boundedTemplateText(raw.unit, TEMPLATE_LIMITS.unit) || "次", ...(recordStep ? {recordStep} : {}), schedule, group: boundedTemplateText(raw.group, TEMPLATE_LIMITS.group), priority, ...(timeSlot ? {timeSlot} : {}), completionSource, tomatoMode, note: boundedTemplateText(raw.note, TEMPLATE_LIMITS.note), createdAt: String(raw.createdAt || now), updatedAt: String(raw.updatedAt || now)};
}

/** CK-08：模板分享导入单条应用——replace 保留既有备注与创建时间，新条目时间戳用当前时间，
    分享包声明的字段经 normalizeUserTemplate 统一校验/限长。 */
export function applyImportedUserTemplate(
    previous: readonly UserTemplate[],
    input: {entry: unknown; disposition: "import" | "skip" | "replace" | "saveAs"; id: string; matchedId?: string; name?: string; now?: string},
): UserTemplate[] {
    if (input.disposition === "skip") return previous.map((entry) => ({...entry}));
    const now = input.now || new Date().toISOString();
    const source = input.entry && typeof input.entry === "object" ? input.entry as Record<string, unknown> : {};
    const existing = input.disposition === "replace" && input.matchedId ? previous.find((entry) => entry.id === input.matchedId) : undefined;
    const raw = {
        ...source,
        id: existing ? input.matchedId : input.id,
        ...(input.name ? {name: input.name} : {}),
        note: existing ? existing.note : "",
        createdAt: existing ? existing.createdAt : now,
        updatedAt: now,
    };
    return upsertUserTemplate(previous, raw);
}

export function mergeTemplates(builtins: readonly CheckinTemplate[], users: readonly unknown[] = []): Array<CheckinTemplate | UserTemplate> {
    const result: Array<CheckinTemplate | UserTemplate> = [...builtins];
    for (const value of users) { const template = normalizeUserTemplate(value); if (template && !result.some((candidate) => "id" in candidate && candidate.id === template.id)) result.push(template); }
    return result;
}

export function upsertUserTemplate(users: readonly UserTemplate[], value: unknown): UserTemplate[] {
    const template = normalizeUserTemplate(value); if (!template) return users.map((entry) => ({...entry}));
    const index = users.findIndex((entry) => entry.id === template.id); const next = users.map((entry) => ({...entry}));
    if (index < 0) next.push(template); else next[index] = template; return next;
}

/** 跨窗口模板合并：按 ID 并集，同 ID 取较新的 updatedAt；删除语义沿用无墓碑边界。 */
export function mergeUserTemplates(local: readonly UserTemplate[], remote: readonly unknown[]): UserTemplate[] {
    const next = local.map((entry) => ({...entry}));
    for (const value of remote) {
        const template = normalizeUserTemplate(value);
        if (!template) continue;
        const index = next.findIndex((entry) => entry.id === template.id);
        if (index < 0) {
            next.push(template);
            continue;
        }
        const localUpdatedAt = Date.parse(next[index].updatedAt || "");
        const remoteUpdatedAt = Date.parse(template.updatedAt || "");
        if (remoteUpdatedAt > localUpdatedAt) next[index] = template;
    }
    return next;
}

export function deleteUserTemplate(users: readonly UserTemplate[], id: string): UserTemplate[] { return users.filter((entry) => entry.id !== id).map((entry) => ({...entry})); }
