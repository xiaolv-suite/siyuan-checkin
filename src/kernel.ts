// 小驴打卡 · 内核插件：只读 MCP capability lv_checkin（复用共享 lv-kernel-mcp 运行时）
// 数据来源：checkin-store / checkin-events-manifest + events/*.json 分片 / checkin-occasions。
// 全部只读：不写任何数据、不修改用户 Markdown、不回传附件、不读取凭据。
import type * as kernel from "siyuan/kernel";
import {
    McpToolError,
    registerKernelMcpCapability,
    unregisterKernelMcpCapability,
    type KernelMcpSiyuanLike,
    type McpCapabilityDefinition,
    type McpSchema,
    redactSensitiveText,
} from "./render/lv-kernel-mcp";
import {
    createKernelReadonlyTransport,
    type KernelReadonlyApiLike,
    type KernelReadonlyNotebook,
} from "./api/kernel-readonly";
import {
    kernelLunarToSolarWithShortMonthFallback,
    kernelSolarToLunar,
} from "./kernel-lunar";

const api: kernel.ISiyuan = siyuan;
const transport = createKernelReadonlyTransport(api as unknown as KernelReadonlyApiLike);

const CAPABILITY_NAME = "lv_checkin";
const MAX_LIMIT = 50;
const DEFAULT_LIMIT = 20;
const MAX_OFFSET = 100000;
const MAX_CURSOR_LEN = 24;
const MAX_ID_LEN = 80;
const MAX_GROUP_LEN = 32;
const MAX_UNIT_LEN = 16;
const BLOCK_ID_RE = /^[A-Za-z0-9_-]{10,64}$/;
const DEFAULT_DAYS_STATS = 30;
const DEFAULT_DAYS_HISTORY = 30;
const DEFAULT_DAYS_OCCASIONS = 30;
const MAX_DAYS_STATS = 90;
const MAX_DAYS_OCCASIONS = 90;
const MAX_DAYS_HISTORY = 180;
const MAX_SHARD_FILES = 240;
const MAX_EVENTS_SCAN = 50000;
const MAX_NOTE_LEN = 200;
const MAX_NAME_LEN = 120;
const MAX_BLOCK_IDS = 500;
const MAX_BLOCK_CHUNK = 100;
const STORE_KEY = "checkin-store";
const OCCASIONS_KEY = "checkin-occasions";
const MANIFEST_KEY = "checkin-events-manifest";
const EVENT_SOURCES = ["manual", "tomato", "import", "api", "sireader", "siplayer", "weread", "yeguif"];
const ITEM_KINDS = ["binary", "count", "duration", "quantity", "custom"];
const OCCASION_KINDS = ["birthday", "anniversary", "scheduled"];
const OCCASION_RECURRENCES = ["once", "annual", "monthly", "weekly", "quarterly", "halfyearly", "interval"];

interface ScheduleLite {
    type: "daily" | "weekly" | "workdays" | "custom" | "interval" | "quota";
    weekdays?: number[];
    intervalDays?: number;
    anchorDate?: string;
    quota?: { period: "week" | "month"; amount: number; countMode: "dates" | "value" };
}

interface RevisionLite {
    effectiveDate: string;
    kind: string;
    target: number;
    unit: string;
    direction: "atLeast" | "atMost";
    schedule: ScheduleLite;
}

interface ItemLite {
    id: string;
    name: string;
    icon: string;
    kind: string;
    target: number;
    unit: string;
    recordStep?: number;
    group: string;
    priority: string;
    archived: boolean;
    sortOrder: number;
    createdDate: string;
    updatedAt: string;
    schedule: ScheduleLite;
    revisions: RevisionLite[];
    archivePeriods: Array<{ startDate: string; endDate?: string }>;
    noteAnchor?: { blockId: string; appendNotes: boolean };
    dueDate?: string;
    direction: "atLeast" | "atMost";
}

interface EventLite {
    id: string;
    itemId: string;
    localDate: string;
    occurredAt: string;
    value: number;
    unit: string;
    source: string;
    note?: string;
    kind: "checkin" | "skip";
    energy?: number;
    repair?: boolean;
    externalRef?: string;
}

interface EventTombstoneLite {
    eventId: string;
    itemId?: string;
    source?: string;
    externalRef?: string;
}

interface ItemTombstoneLite {
    itemId: string;
    deletedAt: string;
}

interface RawStoreData {
    items: ItemLite[];
    inlineEvents: EventLite[];
    eventTombstones: EventTombstoneLite[];
    shardedHint: boolean;
}

interface LoadedEvents {
    events: EventLite[];
    sharded: boolean;
    dataPartial: boolean;
}

interface EventLookup {
    byItemDate: Map<string, EventLite[]>;
}

interface OccasionLite {
    id: string;
    name: string;
    kind: string;
    date: string;
    recurrence: string;
    calendar: "solar" | "lunar";
    lunarLeap: boolean;
    annualSubtype: "byday" | "nthweek";
    month: number;
    nthWeek: number;
    weekday: number;
    monthlySubtype: "byday" | "nthweek" | "lastday";
    intervalUnit: "day" | "month" | "year";
    intervalCount: number;
    enabled: boolean;
    completedDates: string[];
    overrides: Record<string, { date: string }>;
    blockId?: string;
    contextBlockId?: string;
    category?: string;
    time?: string;
    priority?: string;
    remindBeforeDays: number;
    updatedAt: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asText(value: unknown, fallback = ""): string {
    return typeof value === "string" ? value : (typeof value === "number" && Number.isFinite(value) ? String(value) : fallback);
}

function asNumber(value: unknown): number | null {
    if (typeof value === "number" && Number.isFinite(value)) return value;
    if (typeof value === "string" && value.trim() && Number.isFinite(Number(value))) return Number(value);
    return null;
}

function clampInt(value: number, min: number, max: number, fallback: number): number {
    if (!Number.isFinite(value)) return fallback;
    return Math.min(max, Math.max(min, Math.round(value)));
}

function compareText(left: string, right: string): number {
    return left < right ? -1 : left > right ? 1 : 0;
}

function stripTrailingLoneHighSurrogate(text: string): string {
    return text.replace(/[\uD800-\uDBFF]$/, "");
}

function truncateText(text: string, max: number): string {
    const s = String(text ?? "");
    if (s.length <= max) return s;
    return `${stripTrailingLoneHighSurrogate(s.slice(0, Math.max(0, max - 1)))}…`;
}

/** 有界切片（不加省略号）；切点落在代理对中间时剔除末尾孤立高代理。 */
function sliceText(text: string, max: number): string {
    const s = String(text ?? "");
    if (s.length <= max) return s;
    return stripTrailingLoneHighSurrogate(s.slice(0, max));
}

function snippet(text: unknown, max: number): string {
    return truncateText(asText(text).replace(/\s+/g, " ").trim(), max);
}

export function sqlQuote(value: string): string {
    const raw = String(value ?? "");
    if (raw.includes("\0")) throw new Error("SQL 值包含非法 NUL 字符");
    return `'${raw.replace(/'/g, "''")}'`;
}

/** 时间戳按 ISO 归一化，供墓碑新旧比较；非法值返回空串。 */
function normalizeIsoTime(value: unknown): string {
    if (typeof value !== "string" || !value.trim()) return "";
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? "" : parsed.toISOString();
}

function pad2(value: number): string {
    return String(value).padStart(2, "0");
}

function localDateKey(date: Date): string {
    return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

function todayKey(): string {
    return localDateKey(new Date());
}

function isValidDateKey(value: unknown): value is string {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const parts = value.split("-").map(Number);
    const year = parts[0];
    const month = parts[1];
    const day = parts[2];
    if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return false;
    if (month < 1 || month > 12 || day < 1) return false;
    const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
    return day <= daysInMonth;
}

function isValidMonth(value: string): boolean {
    return /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
}

function monthOfKey(key: string): string | null {
    if (!isValidDateKey(key)) return null;
    return key.slice(0, 7);
}

function addMonthsToMonthKey(month: string, delta: number): string {
    const parts = month.split("-").map(Number);
    const index = parts[0] * 12 + (parts[1] - 1) + delta;
    return `${Math.floor(index / 12)}-${pad2((index % 12) + 1)}`;
}

function dayNumber(key: string): number | null {
    if (!isValidDateKey(key)) return null;
    const parts = key.split("-").map(Number);
    return Math.floor(Date.UTC(parts[0], parts[1] - 1, parts[2]) / 86400000);
}

function addDaysKey(key: string, delta: number): string | null {
    const base = dayNumber(key);
    if (base === null) return null;
    const date = new Date((base + delta) * 86400000);
    return `${date.getUTCFullYear()}-${pad2(date.getUTCMonth() + 1)}-${pad2(date.getUTCDate())}`;
}

function diffDays(fromKey: string, toKey: string): number {
    const from = dayNumber(fromKey);
    const to = dayNumber(toKey);
    if (from === null || to === null) return 0;
    return to - from;
}

function dateFromKey(key: string): Date {
    const parts = key.split("-").map(Number);
    return new Date(parts[0], parts[1] - 1, parts[2], 12);
}

function weekStartKey(key: string): string {
    const date = dateFromKey(key);
    const offset = (date.getDay() + 6) % 7;
    date.setDate(date.getDate() - offset);
    return localDateKey(date);
}

function monthEndKey(key: string): string {
    const parts = key.split("-").map(Number);
    const end = new Date(parts[0], parts[1], 0);
    return localDateKey(end);
}

function readOptionalString(input: Record<string, unknown>, key: string, maxLen: number): string | null {
    const raw = input[key];
    if (raw === undefined || raw === null || raw === "") return null;
    if (typeof raw !== "string") throw new McpToolError("INVALID_ARGUMENT", `参数 ${key} 必须是字符串`);
    const value = raw.trim();
    if (!value) return null;
    if (value.length > maxLen) throw new McpToolError("INVALID_ARGUMENT", `参数 ${key} 超过长度上限 ${maxLen}`);
    return value;
}

function readInt(input: Record<string, unknown>, key: string, fallback: number, min: number, max: number): number {
    const raw = input[key];
    if (raw === undefined || raw === null) return fallback;
    if (typeof raw !== "number" || !Number.isInteger(raw)) throw new McpToolError("INVALID_ARGUMENT", `参数 ${key} 必须是整数`);
    if (raw < min || raw > max) throw new McpToolError("INVALID_ARGUMENT", `参数 ${key} 超出范围 ${min}..${max}`);
    return raw;
}

function readBoolean(input: Record<string, unknown>, key: string, fallback: boolean): boolean {
    const raw = input[key];
    if (raw === undefined || raw === null) return fallback;
    if (typeof raw !== "boolean") throw new McpToolError("INVALID_ARGUMENT", `参数 ${key} 必须是布尔值`);
    return raw;
}

function readPaging(input: Record<string, unknown>): { limit: number; offset: number } {
    const limit = readInt(input, "limit", DEFAULT_LIMIT, 1, MAX_LIMIT);
    const cursor = readOptionalString(input, "cursor", MAX_CURSOR_LEN);
    let offset: number;
    if (cursor !== null) {
        if (!/^\d{1,12}$/.test(cursor)) throw new McpToolError("INVALID_ARGUMENT", "参数 cursor 必须是上一页返回的 nextCursor");
        const parsed = Number(cursor);
        if (!Number.isSafeInteger(parsed) || parsed < 0 || parsed > MAX_OFFSET) {
            throw new McpToolError("INVALID_ARGUMENT", `参数 cursor 超出范围 0..${MAX_OFFSET}`);
        }
        offset = parsed;
    } else {
        offset = readInt(input, "offset", 0, 0, MAX_OFFSET);
    }
    return { limit, offset };
}

/* ============================ 存储读取 ============================ */

type JsonLoad =
    | { state: "ok"; value: unknown; key: string }
    | { state: "missing" }
    | { state: "error"; key: string };

/** 无扩展名主键优先，缺失时兼容 `.json` 旧键；非缺失读取错误不静默降级。 */
async function readJsonKey(baseKey: string): Promise<JsonLoad> {
    for (const key of [baseKey, `${baseKey}.json`]) {
        const result = await transport.readStorage(key);
        if (result.status === "missing") continue;
        if (result.status === "error") return { state: "error", key };
        if (!result.text.trim()) return { state: "error", key };
        try {
            return { state: "ok", value: JSON.parse(result.text), key };
        } catch {
            return { state: "error", key };
        }
    }
    return { state: "missing" };
}

function normalizeSchedule(raw: unknown): ScheduleLite {
    const source = isRecord(raw) ? raw : {};
    const typeRaw = asText(source.type).trim();
    const type = typeRaw === "weekly" || typeRaw === "workdays" || typeRaw === "custom" || typeRaw === "interval" || typeRaw === "quota"
        ? typeRaw
        : "daily";
    const weekdayList = Array.isArray(source.weekdays)
        ? [...new Set(source.weekdays.map(Number).filter((day) => Number.isInteger(day) && day >= 0 && day <= 6))].sort((a, b) => a - b)
        : [];
    if (type === "interval") {
        const interval = asNumber(source.intervalDays ?? source.everyDays ?? source.interval);
        const anchorDate = typeof source.anchorDate === "string" && isValidDateKey(source.anchorDate) ? source.anchorDate : undefined;
        return {
            type,
            intervalDays: interval === null ? 1 : clampInt(interval, 1, 3650, 1),
            ...(anchorDate ? { anchorDate } : {}),
        };
    }
    if (type === "quota") {
        const quota = isRecord(source.quota) ? source.quota : null;
        if (quota) {
            const amount = asNumber(quota.amount);
            const period = quota.period === "week" || quota.period === "month" ? quota.period : null;
            const countMode = quota.countMode === "dates" || quota.countMode === "value" ? quota.countMode : null;
            if (period && countMode && amount !== null && amount > 0) {
                const roundedAmount = Math.round(amount * 100) / 100;
                if (Number.isFinite(roundedAmount) && roundedAmount > 0) {
                    return { type, quota: { period, amount: roundedAmount, countMode } };
                }
            }
        }
        return { type: "daily" };
    }
    if (type === "weekly" || type === "custom") {
        return { type, weekdays: weekdayList.length ? weekdayList : [1, 2, 3, 4, 5] };
    }
    return { type };
}

function normalizeItemPriority(value: unknown): string {
    if (typeof value === "number" && Number.isFinite(value)) {
        if (value >= 2) return "high";
        if (value >= 1) return "medium";
        return "low";
    }
    if (typeof value !== "string") return "medium";
    const normalized = value.trim().toLowerCase();
    if (["high", "urgent", "critical", "最高", "高", "2", "3"].includes(normalized)) return "high";
    if (["low", "minor", "最低", "低", "0"].includes(normalized)) return "low";
    if (["medium", "normal", "default", "中", "1"].includes(normalized)) return "medium";
    return "medium";
}

function normalizeRecordStepValue(kind: string, raw: unknown): number | undefined {
    if (kind === "binary") return undefined;
    const numeric = asNumber(raw);
    if (numeric === null || numeric <= 0) return undefined;
    const rounded = Math.min(1000000000, Math.round(numeric * 100) / 100);
    return Number.isFinite(rounded) && rounded > 0 ? rounded : undefined;
}

function normalizeOccasionTime(value: unknown): string | undefined {
    if (typeof value !== "string") return undefined;
    const match = value.trim().match(/^(\d{1,2}):([0-5]\d)$/);
    if (!match) return undefined;
    const hours = Number(match[1]);
    if (!Number.isInteger(hours) || hours < 0 || hours > 23) return undefined;
    return `${pad2(hours)}:${match[2]}`;
}

function normalizeRevision(raw: unknown, item: ItemLite): RevisionLite | null {
    if (!isRecord(raw) || !isValidDateKey(raw.effectiveDate)) return null;
    const rawKind = asText(raw.kind);
    const kind = ITEM_KINDS.includes(rawKind) ? rawKind : item.kind;
    const targetRaw = asNumber(raw.target);
    const target = kind === "binary" ? 1 : targetRaw !== null && targetRaw > 0 ? targetRaw : 1;
    const unit = sliceText(asText(raw.unit).trim(), MAX_UNIT_LEN) || item.unit;
    const direction = raw.direction === "atMost" ? "atMost" : raw.direction === "atLeast" ? "atLeast" : item.direction;
    return {
        effectiveDate: raw.effectiveDate,
        kind,
        target,
        unit,
        direction,
        schedule: normalizeSchedule(raw.schedule),
    };
}

function normalizeItem(raw: unknown): ItemLite | null {
    if (!isRecord(raw)) return null;
    const id = asText(raw.id).trim();
    if (!id) return null;
    const name = asText(raw.name).trim();
    if (!name) return null;
    const createdAt = asText(raw.createdAt).trim();
    const createdDate = isValidDateKey(raw.createdDate)
        ? raw.createdDate
        : (createdAt && !Number.isNaN(new Date(createdAt).getTime()) ? localDateKey(new Date(createdAt)) : todayKey());
    const rawKind = asText(raw.kind);
    const kind = ITEM_KINDS.includes(rawKind) ? rawKind : "binary";
    const targetRaw = asNumber(raw.target);
    const target = kind === "binary" ? 1 : targetRaw !== null && targetRaw > 0 ? targetRaw : 1;
    const unit = sliceText(asText(raw.unit).trim(), MAX_UNIT_LEN) || "次";
    const schedule = normalizeSchedule(raw.schedule);
    const direction = raw.direction === "atMost" && schedule.type === "daily" ? "atMost" : "atLeast";
    const recordStep = normalizeRecordStepValue(kind, raw.recordStep);
    const group = sliceText(asText(raw.group).trim(), MAX_GROUP_LEN);
    const priority = normalizeItemPriority(raw.priority);
    const item: ItemLite = {
        id,
        name: truncateText(name, MAX_NAME_LEN),
        icon: sliceText(asText(raw.icon).trim(), 16),
        kind,
        target,
        unit,
        ...(recordStep !== undefined ? { recordStep } : {}),
        group,
        priority,
        archived: raw.archived === true,
        sortOrder: clampInt(asNumber(raw.sortOrder) ?? 0, -1000000000, 1000000000, 0),
        createdDate,
        updatedAt: asText(raw.updatedAt).trim(),
        schedule,
        revisions: [],
        archivePeriods: [],
        direction,
    };
    if (Array.isArray(raw.revisions)) {
        const revisions: RevisionLite[] = [];
        for (const candidate of raw.revisions) {
            const revision = normalizeRevision(candidate, item);
            if (revision) revisions.push(revision);
        }
        revisions.sort((a, b) => compareText(a.effectiveDate, b.effectiveDate));
        const deduped: RevisionLite[] = [];
        for (const revision of revisions) {
            if (deduped.length && deduped[deduped.length - 1].effectiveDate === revision.effectiveDate) deduped[deduped.length - 1] = revision;
            else deduped.push(revision);
        }
        item.revisions = deduped;
    }
    if (Array.isArray(raw.archivePeriods)) {
        for (const candidate of raw.archivePeriods) {
            if (!isRecord(candidate) || !isValidDateKey(candidate.startDate)) continue;
            if (candidate.endDate !== undefined) {
                if (!isValidDateKey(candidate.endDate) || candidate.endDate <= candidate.startDate) continue;
                item.archivePeriods.push({ startDate: candidate.startDate, endDate: candidate.endDate });
            } else {
                item.archivePeriods.push({ startDate: candidate.startDate });
            }
        }
    }
    if (isRecord(raw.noteAnchor)) {
        const blockId = asText(raw.noteAnchor.blockId).trim();
        if (BLOCK_ID_RE.test(blockId)) {
            item.noteAnchor = { blockId, appendNotes: raw.noteAnchor.appendNotes === true };
        }
    }
    if (isValidDateKey(raw.dueDate)) item.dueDate = raw.dueDate;
    return item;
}

function normalizeEvent(raw: unknown): EventLite | null {
    if (!isRecord(raw)) return null;
    const id = asText(raw.id).trim();
    const itemId = asText(raw.itemId).trim();
    if (!id || !itemId) return null;
    const value = asNumber(raw.value);
    if (value === null || value < 0) return null;
    const occurredAt = asText(raw.occurredAt).trim();
    let localDate = asText(raw.localDate).trim();
    if (!isValidDateKey(localDate)) {
        const parsed = occurredAt ? new Date(occurredAt) : null;
        localDate = parsed && !Number.isNaN(parsed.getTime()) ? localDateKey(parsed) : "";
    }
    if (!localDate) return null;
    const source = EVENT_SOURCES.includes(asText(raw.source)) ? asText(raw.source) : "manual";
    const rawNote = typeof raw.note === "string" ? sliceText(raw.note, 4000) : undefined;
    const energyRaw = Number(raw.energy);
    const energy = Number.isInteger(energyRaw) && energyRaw >= 1 && energyRaw <= 5 ? energyRaw : undefined;
    const externalRef = typeof raw.externalRef === "string" ? raw.externalRef : undefined;
    // 刻意不读取 raw.attachment：打卡照片 base64 数据绝不进入内核响应。
    return {
        id,
        itemId,
        localDate,
        occurredAt,
        value,
        unit: sliceText(asText(raw.unit).trim(), MAX_UNIT_LEN) || "次",
        source,
        ...(rawNote !== undefined ? { note: rawNote } : {}),
        kind: raw.kind === "skip" ? "skip" : "checkin",
        ...(energy !== undefined ? { energy } : {}),
        ...(raw.repair === true ? { repair: true } : {}),
        ...(externalRef ? { externalRef } : {}),
    };
}

function normalizeEventTombstone(raw: unknown): EventTombstoneLite | null {
    if (!isRecord(raw)) return null;
    const eventId = asText(raw.eventId).trim();
    if (!eventId) return null;
    const itemId = asText(raw.itemId).trim();
    const source = asText(raw.source).trim();
    const externalRef = asText(raw.externalRef).trim();
    return {
        eventId,
        ...(itemId ? { itemId } : {}),
        ...(source ? { source } : {}),
        ...(externalRef ? { externalRef } : {}),
    };
}

function normalizeItemTombstone(raw: unknown): ItemTombstoneLite | null {
    if (!isRecord(raw)) return null;
    const itemId = asText(raw.itemId).trim();
    const deletedAt = normalizeIsoTime(raw.deletedAt);
    if (!itemId || !deletedAt) return null;
    return { itemId, deletedAt };
}

function applyItemTombstones(items: Map<string, ItemLite>, tombstones: ItemTombstoneLite[]): ItemLite[] {
    const byItemId = new Map<string, ItemTombstoneLite>();
    for (const tombstone of tombstones) {
        const existing = byItemId.get(tombstone.itemId);
        if (!existing || compareText(normalizeIsoTime(tombstone.deletedAt), normalizeIsoTime(existing.deletedAt)) > 0) {
            byItemId.set(tombstone.itemId, tombstone);
        }
    }
    const surviving: ItemLite[] = [];
    for (const item of items.values()) {
        const tombstone = byItemId.get(item.id);
        const updatedIso = normalizeIsoTime(item.updatedAt);
        // 与 normalizeStore 一致：updatedAt 晚于 deletedAt 的项目（删除后的真实编辑/导入）胜出；比较前统一按 ISO 归一化。
        if (tombstone && !(updatedIso && compareText(updatedIso, normalizeIsoTime(tombstone.deletedAt)) > 0)) continue;
        surviving.push(item);
    }
    return surviving;
}

async function loadRawStore(): Promise<RawStoreData> {
    const loaded = await readJsonKey(STORE_KEY);
    if (loaded.state === "error") throw new Error("checkin-store 读取失败");
    if (loaded.state === "missing") {
        return { items: [], inlineEvents: [], eventTombstones: [], shardedHint: false };
    }
    if (!isRecord(loaded.value)) throw new Error("checkin-store 数据格式异常");
    const raw = loaded.value;
    const byId = new Map<string, ItemLite>();
    if (Array.isArray(raw.items)) {
        for (const candidate of raw.items) {
            const item = normalizeItem(candidate);
            if (!item) continue;
            const existing = byId.get(item.id);
            if (!existing || compareText(item.updatedAt, existing.updatedAt) >= 0) byId.set(item.id, item);
        }
    }
    const itemTombstones = Array.isArray(raw.itemTombstones)
        ? raw.itemTombstones.map(normalizeItemTombstone).filter((t): t is ItemTombstoneLite => Boolean(t))
        : [];
    const items = applyItemTombstones(byId, itemTombstones);
    const inlineEvents = Array.isArray(raw.events)
        ? raw.events.map(normalizeEvent).filter((ev): ev is EventLite => Boolean(ev))
        : [];
    const eventTombstones = Array.isArray(raw.eventTombstones)
        ? raw.eventTombstones.map(normalizeEventTombstone).filter((t): t is EventTombstoneLite => Boolean(t))
        : [];
    return { items, inlineEvents, eventTombstones, shardedHint: raw.shardedEvents === true };
}

function parseShardKeyMonth(key: string): string | null {
    /* 分片键必须是规范相对 posix 路径：拒绝反斜杠与冲突副本（冲突副本由前端自愈归拢，内核不双读）。 */
    if (key.includes("\\")) return null;
    if (!key.startsWith("events/")) return null;
    const base = key.slice("events/".length);
    if (!base || base.includes("/") || base.includes("..")) return null;
    if (/\((?:冲突|Conflicted|conflict)[^)]*\)|（冲突[^）]*）/i.test(base)) return null;
    const cleaned = base.replace(/\.json$/i, "");
    const match = /^((?:enc__[0-9a-f]+)|[A-Za-z0-9_-]+)-(\d{4}-\d{2})$/.exec(cleaned);
    if (!match) return null;
    return isValidMonth(match[2]) ? match[2] : null;
}

function isShardJsonShape(raw: unknown): raw is Record<string, unknown> {
    if (!isRecord(raw)) return false;
    return raw.format === "siyuan-checkin-event-shard" || Array.isArray(raw.events) || Array.isArray(raw.eventTombstones);
}

function buildEventLookup(events: EventLite[]): EventLookup {
    const byItemDate = new Map<string, EventLite[]>();
    for (const event of events) {
        const key = `${event.itemId}:${event.localDate}`;
        const bucket = byItemDate.get(key);
        if (bucket) bucket.push(event);
        else byItemDate.set(key, [event]);
    }
    return { byItemDate };
}

function eventsForDay(lookup: EventLookup, itemId: string, key: string): EventLite[] {
    return lookup.byItemDate.get(`${itemId}:${key}`) || [];
}

function stableSerialize(value: unknown): string {
    if (Array.isArray(value)) return `[${value.map(stableSerialize).join(",")}]`;
    if (isRecord(value)) {
        return `{${Object.keys(value).filter((key) => value[key] !== undefined).sort().map((key) => `${JSON.stringify(key)}:${stableSerialize(value[key])}`).join(",")}}`;
    }
    return JSON.stringify(value) ?? "undefined";
}

/** 与 model.deduplicateExternalRefs 同口径：同一 [itemId, source, externalRef] 只保留规范事件。 */
function deduplicateExternalRefs(events: EventLite[]): EventLite[] {
    const withoutExternalRef: EventLite[] = [];
    const byExternalRef = new Map<string, EventLite>();
    for (const event of events) {
        if (!event.externalRef) {
            withoutExternalRef.push(event);
            continue;
        }
        const identity = JSON.stringify([event.itemId, event.source, event.externalRef]);
        const existing = byExternalRef.get(identity);
        if (!existing) {
            byExternalRef.set(identity, event);
        } else {
            const serializedExisting = stableSerialize(existing);
            const serializedCandidate = stableSerialize(event);
            byExternalRef.set(identity, compareText(serializedExisting, serializedCandidate) >= 0 ? existing : event);
        }
    }
    return [...withoutExternalRef, ...byExternalRef.values()];
}

async function loadEventsInWindow(rawStore: RawStoreData, fromKey: string, toKey: string, filterItemId?: string): Promise<LoadedEvents> {
    const fromMonth = monthOfKey(fromKey);
    const toMonth = monthOfKey(toKey);
    if (!fromMonth || !toMonth) throw new Error("日期窗口无效");
    /* 事件分片写月按 occurredAt/recordedAt 的 ISO(UTC) 前缀取月；负 UTC 偏移月末本地日落在次月分片，
       读取窗口向后多覆盖一个月，事件本身仍按 localDate 窗口过滤。 */
    const toShardMonth = addMonthsToMonthKey(toMonth, 1);
    let sharded = rawStore.shardedHint;
    let dataPartial = false;
    const rawEvents: EventLite[] = rawStore.inlineEvents.slice();
    const tombstones: EventTombstoneLite[] = rawStore.eventTombstones.slice();

    const manifestLoad = await readJsonKey(MANIFEST_KEY);
    let manifest: Record<string, unknown> | null = null;
    if (manifestLoad.state === "ok") {
        if (isRecord(manifestLoad.value) && typeof manifestLoad.value.sharded === "boolean" && Array.isArray(manifestLoad.value.shardKeys)) {
            manifest = manifestLoad.value;
            if (manifest.sharded === true) sharded = true;
            else if (rawStore.shardedHint) dataPartial = true;
        } else {
            dataPartial = true;
        }
    } else if (manifestLoad.state === "missing") {
        if (rawStore.shardedHint) {
            sharded = true;
            dataPartial = true;
        }
    } else {
        dataPartial = true;
    }

    if (manifest && manifest.sharded === true) {
        const relevant: string[] = [];
        for (const rawKey of manifest.shardKeys as unknown[]) {
            if (typeof rawKey !== "string") {
                dataPartial = true;
                continue;
            }
            const month = parseShardKeyMonth(rawKey);
            if (!month) {
                dataPartial = true;
                continue;
            }
            if (month < fromMonth || month > toShardMonth) continue;
            relevant.push(rawKey);
        }
        relevant.sort(compareText);
        if (relevant.length > MAX_SHARD_FILES) dataPartial = true;
        let scanned = rawEvents.length;
        for (const shardKey of relevant.slice(0, MAX_SHARD_FILES)) {
            if (scanned >= MAX_EVENTS_SCAN) {
                dataPartial = true;
                break;
            }
            const shardLoad = await transport.readStorage(shardKey);
            if (shardLoad.status !== "ok") {
                dataPartial = true;
                continue;
            }
            if (!shardLoad.text.trim()) {
                dataPartial = true;
                continue;
            }
            let parsed: unknown;
            try {
                parsed = JSON.parse(shardLoad.text);
            } catch {
                dataPartial = true;
                continue;
            }
            if (!isShardJsonShape(parsed)) {
                dataPartial = true;
                continue;
            }
            if (Array.isArray(parsed.events)) {
                for (const rawEvent of parsed.events) {
                    if (scanned >= MAX_EVENTS_SCAN) {
                        dataPartial = true;
                        break;
                    }
                    const event = normalizeEvent(rawEvent);
                    if (event) {
                        rawEvents.push(event);
                        scanned += 1;
                    }
                }
            }
            if (Array.isArray(parsed.eventTombstones)) {
                for (const candidate of parsed.eventTombstones) {
                    const tombstone = normalizeEventTombstone(candidate);
                    if (tombstone) tombstones.push(tombstone);
                }
            }
        }
    }

    const itemIds = new Set(rawStore.items.map((item) => item.id));
    const tombstoneIds = new Set<string>();
    const tombstoneIdentities = new Set<string>();
    for (const tombstone of tombstones) {
        tombstoneIds.add(tombstone.eventId);
        if (tombstone.itemId && tombstone.source && tombstone.externalRef) {
            tombstoneIdentities.add(JSON.stringify([tombstone.itemId, tombstone.source, tombstone.externalRef]));
        }
    }
    const byId = new Map<string, EventLite>();
    for (const event of rawEvents) {
        if (filterItemId && event.itemId !== filterItemId) continue;
        if (event.localDate < fromKey || event.localDate > toKey) continue;
        if (!itemIds.has(event.itemId)) continue;
        if (tombstoneIds.has(event.id)) continue;
        if (event.externalRef && tombstoneIdentities.has(JSON.stringify([event.itemId, event.source, event.externalRef]))) continue;
        const existing = byId.get(event.id);
        if (!existing || event.occurredAt > existing.occurredAt) byId.set(event.id, event);
    }
    const events = deduplicateExternalRefs(Array.from(byId.values())).sort((a, b) =>
        compareText(a.localDate, b.localDate) || compareText(a.occurredAt, b.occurredAt) || compareText(a.id, b.id),
    );
    return { events, sharded, dataPartial };
}

function normalizeOccasion(raw: unknown): OccasionLite | null {
    if (!isRecord(raw)) return null;
    const id = asText(raw.id).trim();
    const name = asText(raw.name).trim();
    const date = asText(raw.date).trim();
    if (!id || !name || !isValidDateKey(date)) return null;
    const kindRaw = asText(raw.kind).trim();
    const recurrenceRaw = asText(raw.recurrence).trim();
    const completedDates: string[] = [];
    if (Array.isArray(raw.completedDates)) {
        for (const candidate of raw.completedDates) {
            if (isValidDateKey(candidate) && !completedDates.includes(candidate)) completedDates.push(candidate);
            if (completedDates.length >= 200) break;
        }
    }
    const overrides: Record<string, { date: string }> = {};
    if (isRecord(raw.overrides)) {
        for (const [key, value] of Object.entries(raw.overrides)) {
            if (!isValidDateKey(key) || !isRecord(value) || !isValidDateKey(value.date) || value.date === key) continue;
            overrides[key] = { date: value.date };
            if (Object.keys(overrides).length >= 60) break;
        }
    }
    const blockId = asText(raw.blockId).trim();
    const contextBlockId = asText(raw.contextBlockId).trim();
    const time = normalizeOccasionTime(raw.time);
    const priorityRaw = asText(raw.priority).trim().toLowerCase();
    const priority = priorityRaw === "high" || priorityRaw === "medium" || priorityRaw === "low" ? priorityRaw : undefined;
    return {
        id,
        name: truncateText(name, MAX_NAME_LEN),
        kind: OCCASION_KINDS.includes(kindRaw) ? kindRaw : "scheduled",
        date,
        recurrence: OCCASION_RECURRENCES.includes(recurrenceRaw) ? recurrenceRaw : "once",
        calendar: raw.calendar === "lunar" ? "lunar" : "solar",
        lunarLeap: raw.lunarLeap === true,
        annualSubtype: raw.annualSubtype === "nthweek" ? "nthweek" : "byday",
        month: clampInt(asNumber(raw.month) ?? Number(date.slice(5, 7)), 1, 12, 1),
        nthWeek: clampInt(asNumber(raw.nthWeek) ?? 1, 1, 5, 1),
        weekday: clampInt(asNumber(raw.weekday) ?? 0, 0, 6, 0),
        monthlySubtype: raw.monthlySubtype === "nthweek" || raw.monthlySubtype === "lastday" ? raw.monthlySubtype : "byday",
        intervalUnit: raw.intervalUnit === "day" || raw.intervalUnit === "year" ? raw.intervalUnit : "month",
        intervalCount: clampInt(asNumber(raw.intervalCount) ?? 1, 1, 365, 1),
        enabled: raw.enabled !== false,
        completedDates,
        overrides,
        ...(BLOCK_ID_RE.test(blockId) ? { blockId } : {}),
        ...(BLOCK_ID_RE.test(contextBlockId) ? { contextBlockId } : {}),
        ...(typeof raw.category === "string" && raw.category.trim() ? { category: sliceText(raw.category.trim(), 24) } : {}),
        ...(time ? { time } : {}),
        ...(priority ? { priority } : {}),
        remindBeforeDays: clampInt(asNumber(raw.remindBeforeDays) ?? 0, 0, 365, 0),
        updatedAt: asText(raw.updatedAt).trim(),
    };
}

function normalizeOccasionsStore(raw: unknown): OccasionLite[] {
    if (!isRecord(raw)) return [];
    const tombstoned = new Set<string>();
    if (Array.isArray(raw.tombstones)) {
        for (const tombstone of raw.tombstones) {
            if (isRecord(tombstone) && typeof tombstone.occasionId === "string" && tombstone.occasionId.trim()) {
                tombstoned.add(tombstone.occasionId.trim());
            }
        }
    }
    const byId = new Map<string, OccasionLite>();
    if (Array.isArray(raw.occasions)) {
        for (const candidate of raw.occasions) {
            const occasion = normalizeOccasion(candidate);
            if (!occasion) continue;
            const existing = byId.get(occasion.id);
            if (!existing || compareText(occasion.updatedAt, existing.updatedAt) >= 0) byId.set(occasion.id, occasion);
        }
    }
    return Array.from(byId.values()).filter((occasion) => !tombstoned.has(occasion.id));
}

/* ============================ 笔记本与块守卫 ============================ */

function isBlockedNotebook(notebook: KernelReadonlyNotebook | undefined): boolean {
    if (!notebook) return true;
    if (notebook.closed === true || notebook.encrypted === true || notebook.unlocked === true) return true;
    const state = asText(notebook.state).trim().toLowerCase();
    return state === "locked" || state === "unlocked" || state === "locking" || state === "unlocking";
}

/** lsNotebooks + 实时 blocks.box 双校验；任何失败/未知一律 false（fail-closed）。 */
async function resolveAccessibleBlocks(ids: string[]): Promise<Map<string, boolean>> {
    const unique: string[] = [];
    const seen = new Set<string>();
    for (const raw of ids) {
        const id = asText(raw).trim();
        if (!id || seen.has(id)) continue;
        seen.add(id);
        if (unique.length < MAX_BLOCK_IDS) unique.push(id);
    }
    const out = new Map<string, boolean>();
    for (const id of unique) out.set(id, false);
    if (unique.length === 0) return out;
    let access: Map<string, KernelReadonlyNotebook>;
    try {
        access = await transport.notebookAccess();
    } catch {
        return out;
    }
    const allowed = new Set<string>();
    for (const [id, notebook] of access) {
        if (!isBlockedNotebook(notebook)) allowed.add(id);
    }
    if (allowed.size === 0) return out;
    for (let offset = 0; offset < unique.length; offset += MAX_BLOCK_CHUNK) {
        const chunk = unique.slice(offset, offset + MAX_BLOCK_CHUNK);
        try {
            const rows = await transport.sqlRows(
                `SELECT id, box FROM blocks WHERE id IN (${chunk.map(sqlQuote).join(",")}) LIMIT ${chunk.length}`,
            );
            for (const row of rows) {
                const id = asText(row.id).trim();
                const box = asText(row.box).trim();
                if (!id || !box) continue;
                if (allowed.has(box)) out.set(id, true);
            }
        } catch {
            /* fail-closed：保持 false */
        }
    }
    return out;
}

/* ============================ 打卡项完成度 ============================ */

function getRevisionForDate(item: ItemLite, key: string): RevisionLite {
    let chosen: RevisionLite | undefined;
    for (const revision of item.revisions) {
        if (revision.effectiveDate <= key && (!chosen || revision.effectiveDate >= chosen.effectiveDate)) chosen = revision;
    }
    if (chosen) return chosen;
    return {
        effectiveDate: item.createdDate,
        kind: item.kind,
        target: item.target,
        unit: item.unit,
        direction: item.direction,
        schedule: item.schedule,
    };
}

function isItemAvailableOnDate(item: ItemLite, key: string): boolean {
    if (item.createdDate > key) return false;
    for (const period of item.archivePeriods) {
        if (period.startDate <= key && (!period.endDate || key < period.endDate)) return false;
    }
    return true;
}

function isScheduledOn(item: ItemLite, key: string): boolean {
    const revision = getRevisionForDate(item, key);
    const schedule = revision.schedule;
    if (schedule.type === "daily") return true;
    const date = dateFromKey(key);
    if (schedule.type === "workdays") {
        const day = date.getDay();
        return day >= 1 && day <= 5;
    }
    if (schedule.type === "weekly" || schedule.type === "custom") {
        return (schedule.weekdays || []).includes(date.getDay());
    }
    if (schedule.type === "interval") {
        const anchorDate = schedule.anchorDate || revision.effectiveDate || item.createdDate;
        const current = dayNumber(key);
        const start = dayNumber(anchorDate);
        if (current === null || start === null) return false;
        const difference = current - start;
        return difference >= 0 && difference % (schedule.intervalDays || 1) === 0;
    }
    if (schedule.type === "quota") return Boolean(schedule.quota);
    return (schedule.weekdays || []).includes(date.getDay());
}

function quotaProgress(schedule: ScheduleLite, events: EventLite[], itemId: string, key: string, unitFilter?: string): number {
    const quota = schedule.quota;
    if (!quota) return 0;
    const startDate = quota.period === "week" ? weekStartKey(key) : `${key.slice(0, 7)}-01`;
    const endDate = quota.period === "week" ? (addDaysKey(startDate, 6) || key) : monthEndKey(key);
    const dates = new Set<string>();
    let total = 0;
    for (const event of events) {
        if (event.itemId !== itemId || event.kind === "skip") continue;
        if (unitFilter && event.unit !== unitFilter) continue;
        if (event.localDate < startDate || event.localDate > endDate) continue;
        if (quota.countMode === "dates") dates.add(event.localDate);
        else total += event.value;
    }
    return quota.countMode === "dates" ? dates.size : total;
}

function progressFor(item: ItemLite, key: string, lookup: EventLookup, allEvents: EventLite[]): { progress: number; target: number; revision: RevisionLite } {
    const revision = getRevisionForDate(item, key);
    if (revision.schedule.type === "quota" && revision.schedule.quota) {
        const unitFilter = revision.schedule.quota.countMode === "value" ? revision.unit : undefined;
        return {
            progress: quotaProgress(revision.schedule, allEvents, item.id, key, unitFilter),
            target: revision.schedule.quota.amount,
            revision,
        };
    }
    let progress = 0;
    for (const event of eventsForDay(lookup, item.id, key)) {
        if (event.unit !== revision.unit || event.kind === "skip") continue;
        progress += event.value;
    }
    return { progress, target: revision.target, revision };
}

function isCompleteOn(item: ItemLite, key: string, lookup: EventLookup, allEvents: EventLite[]): boolean {
    const { progress, target, revision } = progressFor(item, key, lookup, allEvents);
    if (!(target > 0)) return false;
    if (revision.direction === "atMost") {
        if (eventsForDay(lookup, item.id, key).some((event) => event.kind === "skip")) return false;
        return revision.kind === "binary" ? progress === 0 : progress <= target;
    }
    const tolerance = Number.EPSILON * Math.max(Math.abs(progress), Math.abs(target)) * 8;
    return progress >= target || target - progress <= tolerance;
}

function isHoldingOn(item: ItemLite, key: string, lookup: EventLookup, allEvents: EventLite[]): boolean {
    if (getRevisionForDate(item, key).direction !== "atMost") return false;
    if (!isCompleteOn(item, key, lookup, allEvents)) return false;
    return !eventsForDay(lookup, item.id, key).some((event) => event.kind !== "skip");
}

/* ============================ 输出投影 ============================ */

function scheduleForOutput(schedule: ScheduleLite): Record<string, unknown> {
    const out: Record<string, unknown> = { type: schedule.type };
    if (schedule.weekdays && schedule.weekdays.length) out.weekdays = schedule.weekdays.slice();
    if (schedule.type === "interval") out.intervalDays = schedule.intervalDays ?? 1;
    if (schedule.anchorDate) out.anchorDate = schedule.anchorDate;
    if (schedule.quota) out.quota = { period: schedule.quota.period, amount: schedule.quota.amount, countMode: schedule.quota.countMode };
    return out;
}

function itemSummary(item: ItemLite, noteAnchorAccessible?: boolean): Record<string, unknown> {
    const out: Record<string, unknown> = {
        id: item.id,
        name: item.name,
        icon: item.icon,
        kind: item.kind,
        target: item.target,
        unit: item.unit,
        group: item.group,
        priority: item.priority,
        archived: item.archived,
        schedule: scheduleForOutput(item.schedule),
        createdDate: item.createdDate,
        updatedAt: item.updatedAt,
    };
    if (item.recordStep !== undefined) out.recordStep = item.recordStep;
    if (item.dueDate) out.dueDate = item.dueDate;
    if (item.noteAnchor) {
        const accessible = noteAnchorAccessible === true;
        out.noteAnchorAccessible = accessible;
        if (accessible) out.noteAnchor = { blockId: item.noteAnchor.blockId, appendNotes: item.noteAnchor.appendNotes === true };
    }
    return out;
}

function historyEvent(event: EventLite): Record<string, unknown> {
    const out: Record<string, unknown> = {
        id: event.id,
        itemId: event.itemId,
        localDate: event.localDate,
        occurredAt: event.occurredAt,
        value: event.value,
        unit: event.unit,
        source: event.source,
        kind: event.kind,
    };
    if (event.energy !== undefined) out.energy = event.energy;
    if (event.repair === true) out.repair = true;
    if (event.note && event.note.trim()) {
        const cleaned = truncateText(redactSensitiveText(event.note, 400), MAX_NOTE_LEN);
        if (cleaned) out.note = cleaned;
    }
    return out;
}

/* ============================ 重要日子（农历/公历） ============================ */

function parseLocalDateKey(value: string): Date {
    const parts = value.split("-").map(Number);
    return new Date(parts[0], parts[1] - 1, parts[2]);
}

function monthDateString(year: number, month: number, day: number): string {
    const maxDays = new Date(year, month, 0).getDate();
    const clamped = Math.min(day, maxDays);
    return `${year}-${pad2(month)}-${pad2(clamped)}`;
}

function nextMonthPair(year: number, month: number, step: number): [number, number] {
    const index = year * 12 + (month - 1) + step;
    return [Math.floor(index / 12), (index % 12) + 1];
}

function getNthWeekdayOfMonth(year: number, month: number, nth: number, weekday: number): string | undefined {
    const firstDay = new Date(year, month - 1, 1);
    const offset = (weekday - firstDay.getDay() + 7) % 7;
    const targetDay = 1 + offset + (nth - 1) * 7;
    const maxDays = new Date(year, month, 0).getDate();
    if (targetDay > maxDays) return undefined;
    return monthDateString(year, month, targetDay);
}

function resolveOccurrenceFloor(occasion: OccasionLite, localDate: string): string {
    return localDate < occasion.date ? occasion.date : localDate;
}

function annualSolarOccurrence(occasion: OccasionLite, localDate: string): string | undefined {
    const monthDay = occasion.date.slice(5);
    const allowPreAnchorLeapBirthday = monthDay === "02-29" && occasion.kind === "birthday";
    const floor = allowPreAnchorLeapBirthday ? localDate : resolveOccurrenceFloor(occasion, localDate);
    const year = Number(floor.slice(0, 4));
    const resolveAnnualDay = (targetYear: number): string | undefined => {
        const exact = `${targetYear}-${monthDay}`;
        if (isValidDateKey(exact)) return exact;
        if (monthDay === "02-29" && isValidDateKey(`${targetYear}-02-28`)) return `${targetYear}-02-28`;
        return undefined;
    };
    const current = resolveAnnualDay(year);
    if (current && current >= floor) return current;
    return resolveAnnualDay(year + 1);
}

function annualLunarOccurrence(occasion: OccasionLite, localDate: string): string | undefined {
    const anchor = kernelSolarToLunar(parseLocalDateKey(occasion.date));
    if (!anchor) return undefined;
    const leapFlag = occasion.lunarLeap === true;
    const floor = resolveOccurrenceFloor(occasion, localDate);
    const year = Number(floor.slice(0, 4));
    const leapCandidates = leapFlag ? [true, false] : [false];
    for (const candidateYear of [year - 1, year, year + 1, year + 2]) {
        for (const candidateLeap of leapCandidates) {
            const solar = kernelLunarToSolarWithShortMonthFallback(candidateYear, anchor.month, anchor.day, candidateLeap);
            if (!solar) continue;
            const key = localDateKey(solar);
            if (key >= floor && key >= occasion.date) return key;
        }
    }
    return undefined;
}

function annualNthWeekOccurrence(occasion: OccasionLite, localDate: string): string | undefined {
    const floor = resolveOccurrenceFloor(occasion, localDate);
    const targetYear = parseLocalDateKey(floor).getFullYear();
    for (let year = targetYear; year <= targetYear + 2; year += 1) {
        const candidate = getNthWeekdayOfMonth(year, occasion.month, occasion.nthWeek, occasion.weekday);
        if (candidate && candidate >= floor && candidate >= occasion.date) return candidate;
    }
    return undefined;
}

function annualOccurrence(occasion: OccasionLite, localDate: string): string | undefined {
    if (occasion.annualSubtype === "nthweek") return annualNthWeekOccurrence(occasion, localDate);
    return occasion.calendar === "lunar" ? annualLunarOccurrence(occasion, localDate) : annualSolarOccurrence(occasion, localDate);
}

function monthlyByDayOccurrence(occasion: OccasionLite, localDate: string): string | undefined {
    const floor = resolveOccurrenceFloor(occasion, localDate);
    const anchorDay = parseLocalDateKey(occasion.date).getDate();
    const target = parseLocalDateKey(floor);
    for (let shift = 0; shift <= 24; shift += 1) {
        const year = target.getFullYear() + Math.floor((target.getMonth() + shift) / 12);
        const month = ((target.getMonth() + shift) % 12) + 1;
        const candidate = monthDateString(year, month, anchorDay);
        if (candidate >= floor && candidate >= occasion.date) return candidate;
    }
    return undefined;
}

function monthlyLastDayOccurrence(occasion: OccasionLite, localDate: string): string | undefined {
    const floor = resolveOccurrenceFloor(occasion, localDate);
    const target = parseLocalDateKey(floor);
    for (let shift = 0; shift <= 24; shift += 1) {
        const year = target.getFullYear() + Math.floor((target.getMonth() + shift) / 12);
        const month = ((target.getMonth() + shift) % 12) + 1;
        const lastDay = new Date(year, month, 0).getDate();
        const candidate = monthDateString(year, month, lastDay);
        if (candidate >= floor && candidate >= occasion.date) return candidate;
    }
    return undefined;
}

function monthlyNthWeekOccurrence(occasion: OccasionLite, localDate: string): string | undefined {
    const floor = resolveOccurrenceFloor(occasion, localDate);
    const target = parseLocalDateKey(floor);
    for (let shift = 0; shift <= 24; shift += 1) {
        const year = target.getFullYear() + Math.floor((target.getMonth() + shift) / 12);
        const month = ((target.getMonth() + shift) % 12) + 1;
        const candidate = getNthWeekdayOfMonth(year, month, occasion.nthWeek, occasion.weekday);
        if (candidate && candidate >= floor && candidate >= occasion.date) return candidate;
    }
    return undefined;
}

function monthlyOccurrence(occasion: OccasionLite, localDate: string): string | undefined {
    if (occasion.monthlySubtype === "nthweek") return monthlyNthWeekOccurrence(occasion, localDate);
    if (occasion.monthlySubtype === "lastday") return monthlyLastDayOccurrence(occasion, localDate);
    return monthlyByDayOccurrence(occasion, localDate);
}

function weeklyOccurrence(occasion: OccasionLite, localDate: string): string | undefined {
    const floor = resolveOccurrenceFloor(occasion, localDate);
    const target = parseLocalDateKey(floor);
    const offset = (occasion.weekday - target.getDay() + 7) % 7;
    const candidate = localDateKey(new Date(target.getFullYear(), target.getMonth(), target.getDate() + offset));
    return candidate >= floor && candidate >= occasion.date ? candidate : undefined;
}

function stepMonthlyOccurrence(occasion: OccasionLite, localDate: string, step: number): string | undefined {
    const seed = parseLocalDateKey(occasion.date);
    const seedMonth = seed.getMonth() + 1;
    const seedDay = seed.getDate();
    const floor = localDate < occasion.date ? occasion.date : localDate;
    let parts = floor.split("-").slice(0, 2).map(Number);
    let year = parts[0];
    let month = parts[1];
    for (let guard = 0; guard < 36; guard += 1) {
        const offset = ((month - seedMonth) % step + step) % step;
        if (offset !== 0) {
            month += step - offset;
            while (month > 12) {
                month -= 12;
                year += 1;
            }
        }
        const candidate = monthDateString(year, month, seedDay);
        if (candidate >= floor) return candidate;
        [year, month] = nextMonthPair(year, month, step);
    }
    return undefined;
}

function intervalOccurrence(occasion: OccasionLite, localDate: string): string | undefined {
    if (occasion.date > localDate) return occasion.date >= localDate ? occasion.date : undefined;
    const count = occasion.intervalCount;
    if (occasion.intervalUnit === "day") {
        const diff = diffDays(occasion.date, localDate);
        const steps = Math.ceil(diff / count);
        const parsed = parseLocalDateKey(occasion.date);
        return localDateKey(new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate() + steps * count));
    }
    const anchor = parseLocalDateKey(occasion.date);
    const target = parseLocalDateKey(localDate);
    const months = (target.getFullYear() - anchor.getFullYear()) * 12 + (target.getMonth() - anchor.getMonth());
    const stepMonths = occasion.intervalUnit === "year" ? count * 12 : count;
    const candidateAt = (steps: number): string => {
        const total = steps * stepMonths;
        return monthDateString(
            anchor.getFullYear() + Math.floor((anchor.getMonth() + total) / 12),
            ((anchor.getMonth() + total) % 12) + 1,
            anchor.getDate(),
        );
    };
    let steps = Math.max(0, Math.floor(months / stepMonths));
    let candidate = candidateAt(steps);
    let guard = 0;
    while (candidate < localDate && guard < 400) {
        steps += 1;
        candidate = candidateAt(steps);
        guard += 1;
    }
    return candidate;
}

function baseOccurrenceDate(occasion: OccasionLite, localDate: string): string | undefined {
    switch (occasion.recurrence) {
        case "once":
            return occasion.date >= localDate ? occasion.date : undefined;
        case "annual":
            return annualOccurrence(occasion, localDate);
        case "monthly":
            return monthlyOccurrence(occasion, localDate);
        case "weekly":
            return weeklyOccurrence(occasion, localDate);
        case "quarterly":
            return stepMonthlyOccurrence(occasion, localDate, 3);
        case "halfyearly":
            return stepMonthlyOccurrence(occasion, localDate, 6);
        case "interval":
            return intervalOccurrence(occasion, localDate);
        default:
            return undefined;
    }
}

/** 与 src/domain/occasions/rules.ts getOccurrenceDate 同口径：覆盖改期 + 最早未来一次。 */
function computeOccurrenceDate(occasion: OccasionLite, localDate: string): string | undefined {
    if (!isValidDateKey(localDate)) return undefined;
    let earliest: string | undefined;
    for (const moved of Object.values(occasion.overrides)) {
        if (!moved || !isValidDateKey(moved.date) || moved.date < localDate) continue;
        if (!earliest || moved.date < earliest) earliest = moved.date;
    }
    let candidate = baseOccurrenceDate(occasion, localDate);
    let guard = 0;
    while (candidate && occasion.overrides[candidate] && guard < 12) {
        guard += 1;
        const nextLocal = addDaysKey(candidate, 1);
        if (!nextLocal) break;
        candidate = baseOccurrenceDate(occasion, nextLocal);
    }
    if (!candidate && !earliest) return undefined;
    if (!candidate) return earliest;
    if (!earliest) return candidate;
    return candidate <= earliest ? candidate : earliest;
}

/* ============================ 四个只读 action ============================ */

async function actionStats(input: Record<string, unknown>): Promise<Record<string, unknown>> {
    const days = readInt(input, "days", DEFAULT_DAYS_STATS, 7, MAX_DAYS_STATS);
    const rawStore = await loadRawStore();
    const today = todayKey();
    const windowFrom = addDaysKey(today, -(days - 1));
    if (!windowFrom) throw new Error("日期窗口计算失败");
    // 配额项按当前周期聚合事件；把加载下界扩到最早配额周期起点。
    let loadFrom = windowFrom;
    for (const item of rawStore.items) {
        if (item.archived) continue;
        const revision = getRevisionForDate(item, today);
        if (revision.schedule.type === "quota" && revision.schedule.quota) {
            const periodStart = revision.schedule.quota.period === "week" ? weekStartKey(today) : `${today.slice(0, 7)}-01`;
            if (periodStart < loadFrom) loadFrom = periodStart;
        }
    }
    const loaded = await loadEventsInWindow(rawStore, loadFrom, today);
    const lookup = buildEventLookup(loaded.events);
    let activeItemCount = 0;
    let archivedItemCount = 0;
    let dueTodayCount = 0;
    let completedTodayCount = 0;
    for (const item of rawStore.items) {
        if (item.archived) {
            archivedItemCount += 1;
            continue;
        }
        activeItemCount += 1;
        if (!isItemAvailableOnDate(item, today) || !isScheduledOn(item, today)) continue;
        const complete = isCompleteOn(item, today, lookup, loaded.events);
        if (isHoldingOn(item, today, lookup, loaded.events)) continue;
        dueTodayCount += 1;
        if (complete) completedTodayCount += 1;
    }
    let eventCountWindow = 0;
    for (const event of loaded.events) {
        if (event.localDate >= windowFrom && event.localDate <= today) eventCountWindow += 1;
    }
    let occasionCount = 0;
    let occasionsPartial = false;
    const occasionsLoad = await readJsonKey(OCCASIONS_KEY);
    if (occasionsLoad.state === "ok") {
        if (isRecord(occasionsLoad.value)) occasionCount = normalizeOccasionsStore(occasionsLoad.value).length;
        else occasionsPartial = true;
    } else if (occasionsLoad.state === "error") {
        occasionsPartial = true;
    }
    return {
        activeItemCount,
        archivedItemCount,
        completedTodayCount,
        dueTodayCount,
        eventCountWindow,
        occasionCount,
        sharded: loaded.sharded,
        ...(loaded.dataPartial || occasionsPartial ? { dataPartial: true } : {}),
    };
}

function compareItemsForList(left: ItemLite, right: ItemLite): number {
    if (left.archived !== right.archived) return left.archived ? 1 : -1;
    return compareText(left.group, right.group)
        || (left.sortOrder - right.sortOrder)
        || compareText(left.name, right.name)
        || compareText(left.id, right.id);
}

async function actionListItems(input: Record<string, unknown>): Promise<Record<string, unknown>> {
    const includeArchived = readBoolean(input, "includeArchived", false);
    let groupFilter: string | null = null;
    if (Object.prototype.hasOwnProperty.call(input, "group") && input.group !== undefined && input.group !== null) {
        if (typeof input.group !== "string") throw new McpToolError("INVALID_ARGUMENT", "参数 group 必须是字符串");
        if (input.group.length > MAX_GROUP_LEN) throw new McpToolError("INVALID_ARGUMENT", `参数 group 超过长度上限 ${MAX_GROUP_LEN}`);
        groupFilter = input.group.trim();
    }
    const { limit, offset } = readPaging(input);
    const rawStore = await loadRawStore();
    const filtered = rawStore.items.filter((item) => {
        if (!includeArchived && item.archived) return false;
        if (groupFilter !== null && item.group !== groupFilter) return false;
        return true;
    }).sort(compareItemsForList);
    const page = filtered.slice(offset, offset + limit);
    const blockIds: string[] = [];
    for (const item of page) if (item.noteAnchor) blockIds.push(item.noteAnchor.blockId);
    const accessible = blockIds.length ? await resolveAccessibleBlocks(blockIds) : new Map<string, boolean>();
    const items = page.map((item) => itemSummary(item, item.noteAnchor ? accessible.get(item.noteAnchor.blockId) === true : undefined));
    const next = offset + page.length;
    return {
        total: filtered.length,
        limit,
        offset,
        nextCursor: next < filtered.length ? String(next) : null,
        items,
    };
}

async function actionGetItemHistory(input: Record<string, unknown>): Promise<Record<string, unknown>> {
    const id = readOptionalString(input, "itemId", MAX_ID_LEN) ?? readOptionalString(input, "id", MAX_ID_LEN);
    if (!id) throw new McpToolError("MISSING_ARGUMENT", "get_item_history 需要提供 itemId（或 id）");
    const days = readInt(input, "days", DEFAULT_DAYS_HISTORY, 1, MAX_DAYS_HISTORY);
    const limit = readInt(input, "limit", DEFAULT_LIMIT, 1, MAX_LIMIT);
    const rawStore = await loadRawStore();
    const item = rawStore.items.find((candidate) => candidate.id === id);
    if (!item) throw new McpToolError("ITEM_NOT_FOUND", "未找到该打卡项或它已被删除");
    const today = todayKey();
    const from = addDaysKey(today, -(days - 1));
    if (!from) throw new Error("日期窗口计算失败");
    const loaded = await loadEventsInWindow(rawStore, from, today, item.id);
    const matched = loaded.events
        .filter((event) => event.itemId === item.id)
        .sort((a, b) =>
            compareText(b.localDate, a.localDate) || compareText(b.occurredAt, a.occurredAt) || compareText(a.id, b.id),
        );
    let noteAnchorAccessible: boolean | undefined;
    if (item.noteAnchor) {
        try {
            const accessible = await resolveAccessibleBlocks([item.noteAnchor.blockId]);
            noteAnchorAccessible = accessible.get(item.noteAnchor.blockId) === true;
        } catch {
            noteAnchorAccessible = false;
        }
    }
    const events = matched.slice(0, limit).map(historyEvent);
    return {
        item: itemSummary(item, noteAnchorAccessible),
        days,
        from,
        to: today,
        total: matched.length,
        events,
        ...(loaded.dataPartial ? { dataPartial: true } : {}),
    };
}

async function actionListOccasions(input: Record<string, unknown>): Promise<Record<string, unknown>> {
    const days = readInt(input, "days", DEFAULT_DAYS_OCCASIONS, 1, MAX_DAYS_OCCASIONS);
    const includeDisabled = readBoolean(input, "includeDisabled", false);
    const limit = readInt(input, "limit", DEFAULT_LIMIT, 1, MAX_LIMIT);
    const loaded = await readJsonKey(OCCASIONS_KEY);
    if (loaded.state === "error") throw new Error("checkin-occasions 读取失败");
    let all: OccasionLite[] = [];
    if (loaded.state === "ok") {
        if (!isRecord(loaded.value)) throw new Error("checkin-occasions 数据格式异常");
        all = normalizeOccasionsStore(loaded.value);
    }
    const today = todayKey();
    const candidates: Array<{ occasion: OccasionLite; nextDate: string; daysUntil: number }> = [];
    for (const occasion of all) {
        if (!includeDisabled && !occasion.enabled) continue;
        const nextDate = computeOccurrenceDate(occasion, today);
        if (!nextDate) continue;
        const daysUntil = diffDays(today, nextDate);
        if (daysUntil < 0 || daysUntil > days) continue;
        candidates.push({ occasion, nextDate, daysUntil });
    }
    candidates.sort((a, b) =>
        (a.daysUntil - b.daysUntil) || compareText(a.occasion.name, b.occasion.name) || compareText(a.occasion.id, b.occasion.id),
    );
    const pageCandidates = candidates.slice(0, limit);
    const blockIds: string[] = [];
    for (const { occasion } of pageCandidates) {
        if (occasion.blockId) blockIds.push(occasion.blockId);
        if (occasion.contextBlockId) blockIds.push(occasion.contextBlockId);
    }
    const accessible = blockIds.length ? await resolveAccessibleBlocks(blockIds) : new Map<string, boolean>();
    const page = pageCandidates.map(({ occasion, nextDate, daysUntil }) => {
        const hasContextBlock = Boolean(occasion.contextBlockId) && accessible.get(occasion.contextBlockId as string) === true;
        const out: Record<string, unknown> = {
            id: occasion.id,
            name: occasion.name,
            kind: occasion.kind,
            recurrence: occasion.recurrence,
            date: occasion.date,
            nextDate,
            daysUntil,
            enabled: occasion.enabled,
            completed: occasion.completedDates.includes(nextDate),
            hasContextBlock,
        };
        if (occasion.recurrence === "annual") out.calendar = occasion.calendar;
        if (occasion.category) out.category = occasion.category;
        if (occasion.time) out.time = occasion.time;
        if (occasion.priority) out.priority = occasion.priority;
        if (occasion.blockId) out.blockAccessible = accessible.get(occasion.blockId) === true;
        return out;
    });
    const to = addDaysKey(today, days) || today;
    return { days, from: today, to, total: candidates.length, occasions: page };
}

/* ============================ MCP 能力定义与生命周期 ============================ */

const BUSINESS_PROPERTIES: Record<string, McpSchema> = {
    days: {
        type: "integer",
        minimum: 1,
        maximum: MAX_DAYS_HISTORY,
        description: "时间窗口（天）：stats 默认 30（7..90）；get_item_history 默认 30（1..180）；list_occasions 默认 30（看未来 1..90 天，含今天）。",
    },
    limit: {
        type: "integer",
        minimum: 1,
        maximum: MAX_LIMIT,
        description: "返回条数上限（默认 20，最大 50）。",
    },
    offset: {
        type: "integer",
        minimum: 0,
        maximum: MAX_OFFSET,
        description: "list_items 的分页偏移（默认 0；也可用 cursor）。",
    },
    cursor: {
        type: "string",
        minLength: 1,
        maxLength: MAX_CURSOR_LEN,
        description: "list_items 上一页返回的 nextCursor（十进制偏移字符串）。",
    },
    includeArchived: {
        type: "boolean",
        description: "list_items 是否包含已归档打卡项（默认 false）。",
    },
    includeDisabled: {
        type: "boolean",
        description: "list_occasions 是否包含已停用事项（默认 false）。",
    },
    group: {
        type: "string",
        maxLength: MAX_GROUP_LEN,
        description: "list_items 的分组精确过滤（空字符串表示未分组）。",
    },
    itemId: {
        type: "string",
        minLength: 1,
        maxLength: MAX_ID_LEN,
        description: "get_item_history 的打卡项 ID。",
    },
    id: {
        type: "string",
        minLength: 1,
        maxLength: MAX_ID_LEN,
        description: "itemId 的别名。",
    },
};

const DESCRIPTION = [
    "[read] 小驴打卡（Lv Check-in）只读查询工具：仅读取插件自身的本地数据（checkin-store、分片事件清单 checkin-events-manifest 与 events/*.json、checkin-occasions），用于 MCP 客户端查看统计、打卡项列表、单项历史与近期重要日子。",
    "全部 action 均为只读，不改写任何数据、不修改用户 Markdown；统一返回 {ok, action, data} 或 {ok:false, action, error:{code,message}}。",
    "安全约束：不返回打卡照片附件；事件备注截断至 200 字并脱敏；尊重事件/项目/事项墓碑；对打卡项 noteAnchor.blockId 与事项 blockId/contextBlockId 执行 lsNotebooks + 实时 blocks.box 校验，加密/关闭/锁定或不可读笔记本一律按不可访问处理（fail-closed）。",
].join(" ");

const CAPABILITY_DEFINITION: McpCapabilityDefinition = {
    name: CAPABILITY_NAME,
    title: "小驴打卡 · 只读查询",
    description: DESCRIPTION,
    properties: BUSINESS_PROPERTIES,
    actions: {
        stats: {
            description: "汇总统计（[read]）：activeItemCount/archivedItemCount（墓碑过滤后的活跃/归档项目数）、dueTodayCount（今日应做：未归档且今日排期，不含 atMost 守住顺延项）、completedTodayCount（其中今日已完成数）、eventCountWindow（最近 days 天含今天的事件数）、occasionCount（去墓碑事项总数）、sharded（是否事件分片存储）、dataPartial（manifest/分片读取失败时为 true，不把未知当 0）",
            effects: { localRead: true },
            run: (input) => actionStats(input),
        },
        list_items: {
            description: "列出打卡项元信息（支持 includeArchived/group/limit/cursor/offset；不返回事件附件；[read]）",
            effects: { localRead: true },
            run: (input) => actionListItems(input),
        },
        get_item_history: {
            description: "按 itemId 返回打卡项与最近 days 天历史事件（备注 ≤200 字并脱敏；有界扫描分片；[read]）",
            effects: { localRead: true },
            run: (input) => actionGetItemHistory(input),
        },
        list_occasions: {
            description: "列出未来 days 天内（含今天）的生日/纪念日/日程，附 hasContextBlock 访问校验（[read]）",
            effects: { localRead: true },
            run: (input) => actionListOccasions(input),
        },
    },
};

let registeredName = "";

api.plugin.lifecycle.onload = async () => {
    await api.logger.info(`[${api.plugin.name}] kernel MCP loading (read-only ${CAPABILITY_NAME})`);
    const reg = await registerKernelMcpCapability(api as unknown as KernelMcpSiyuanLike, CAPABILITY_DEFINITION);
    registeredName = reg.registered.name || CAPABILITY_NAME;
    await api.logger.info(`[${api.plugin.name}] registered capability ${CAPABILITY_NAME} as ${registeredName} (read-only)`);
};

api.plugin.lifecycle.onunload = async () => {
    if (!registeredName) return;
    try {
        await unregisterKernelMcpCapability(api as unknown as KernelMcpSiyuanLike, CAPABILITY_NAME);
        await api.logger.info(`[${api.plugin.name}] unregistered capability ${CAPABILITY_NAME}`);
    } catch (error: unknown) {
        await api.logger.warn(
            `[${api.plugin.name}] unregisterCapability failed: ${redactSensitiveText(snippet(error instanceof Error ? error.message : error, 200), 200)}`,
        );
    }
    registeredName = "";
};
