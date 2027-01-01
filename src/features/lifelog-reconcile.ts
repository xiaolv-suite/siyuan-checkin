import {formatFoldedDailyLifelogBlock, formatFoldedDailyLifelogEntry, formatTimeOnly} from "./lifelog-append";
import {getEventDateKey, getEventsForDay, isSkipEvent} from "../model";
import {isHostReadOnly} from "../render/core/lv-host-readonly";
import type {CheckinEvent, CheckinStore} from "../types";

function calendarDateFromKey(value: string): Date | undefined {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
    const [year, month, day] = value.split("-").map(Number);
    const date = new Date(year, month - 1, day);
    return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day ? date : undefined;
}

/**
 * OPT-02（topic#111 / doc#161 v3）LifeLog 撤销对账：
 * 删事件后按 `custom-lv-event-id` 或 `custom-lv-checkin-item-id + date` 找回
 * 已写入日记的块；折叠块只重算剩余记录，归零才删块。冷启动没有内存映射时
 * 仍能从块属性恢复，避免「回顾撤销 / 外部撤销」留下孤儿行。
 */
export interface LifelogReconcileBlockSnapshot {
    attrs: Record<string, string>;
    content: string;
}

export interface LifelogReconcileAdapter {
    listBlocksByEventId(docId: string, eventId: string): Promise<string[]>;
    listBlocksByItemDate(docId: string, itemId: string, date: string): Promise<string[]>;
    readBlock(blockId: string): Promise<LifelogReconcileBlockSnapshot | undefined>;
    deleteBlock(blockId: string): Promise<boolean>;
    updateBlock(blockId: string, markdown: string): Promise<boolean>;
    setBlockAttrs(blockId: string, attrs: Record<string, string>): Promise<boolean>;
}

export interface LifelogReconcileOptions {
    store: CheckinStore;
    /** 只读解析目标的日期文档；不要在这里创建日记。 */
    resolveDocId(localDate: string): Promise<string | undefined>;
    adapter: LifelogReconcileAdapter;
}

export interface LifelogReconcileResult {
    deletedBlockIds: string[];
    updatedBlockIds: string[];
    failed: number;
}

interface MutableResult extends LifelogReconcileResult {
    seenBlockIds: Set<string>;
}

function uniqueEvents(events: readonly CheckinEvent[]): CheckinEvent[] {
    const seen = new Set<string>();
    const unique: CheckinEvent[] = [];
    for (const event of events) {
        if (!event || typeof event.id !== "string" || seen.has(event.id)) continue;
        seen.add(event.id);
        unique.push(event);
    }
    return unique;
}

function blockValue(attrs: Record<string, string>, key: string): string {
    return typeof attrs[key] === "string" ? attrs[key].trim() : "";
}

function eventTotal(events: readonly CheckinEvent[]): number {
    const total = events.reduce((sum, event) => sum + (Number.isFinite(event.value) ? event.value : 0), 0);
    return Number.isFinite(total) && total > 0 ? total : events[events.length - 1]?.value || 0;
}

async function reconcileBlock(
    blockId: string,
    removedIds: ReadonlySet<string>,
    options: LifelogReconcileOptions,
    result: MutableResult,
): Promise<void> {
    if (result.seenBlockIds.has(blockId)) return;
    result.seenBlockIds.add(blockId);
    const block = await options.adapter.readBlock(blockId).catch(() => undefined);
    if (!block) return;
    const attrs = block.attrs || {};
    const itemId = blockValue(attrs, "custom-lv-checkin-item-id");
    /* 跳过块永远只代表一条跳过事实，不参与折叠重算。 */
    if (blockValue(attrs, "custom-lv-checkin-kind") === "skip") {
        if (await options.adapter.deleteBlock(blockId).catch(() => false)) result.deletedBlockIds.push(blockId);
        else result.failed += 1;
        return;
    }
    const dateKeyValue = blockValue(attrs, "custom-lv-checkin-date");
    if (!itemId || !/^\d{4}-\d{2}-\d{2}$/.test(dateKeyValue)) {
        /* 没有项目/日期属性的单行块只可能属于被删事件。 */
        if (await options.adapter.deleteBlock(blockId).catch(() => false)) result.deletedBlockIds.push(blockId);
        else result.failed += 1;
        return;
    }
    const day = calendarDateFromKey(dateKeyValue);
    if (!day) return;
    const remaining = getEventsForDay(options.store, itemId, day)
        .filter((event) => !isSkipEvent(event))
        .sort((left, right) => left.occurredAt.localeCompare(right.occurredAt));
    if (!remaining.length) {
        if (await options.adapter.deleteBlock(blockId).catch(() => false)) result.deletedBlockIds.push(blockId);
        else result.failed += 1;
        return;
    }
    const folded = blockValue(attrs, "custom-lv-checkin-folded") === "true" || block.content.includes("今日累计");
    const ownsRemoved = removedIds.has(blockValue(attrs, "custom-lv-event-id"));
    if (!folded && !ownsRemoved) return;
    /* 非折叠块是一条事件行；撤掉这条事件就删这一块，不能把它改写成别的记录。 */
    if (!folded) {
        if (await options.adapter.deleteBlock(blockId).catch(() => false)) result.deletedBlockIds.push(blockId);
        else result.failed += 1;
        return;
    }
    const latest = remaining[remaining.length - 1];
    const itemName = options.store.items.find((item) => item.id === itemId)?.name
        || blockValue(attrs, "custom-lv-checkin-item")
        || "习惯";
    const totalValue = eventTotal(remaining);
    const formatInput = {
        timeStr: formatTimeOnly(latest.occurredAt),
        itemName,
        value: latest.value,
        totalValue,
        checkCount: remaining.length,
        unit: latest.unit,
        kind: latest.kind,
        note: latest.note,
        energy: latest.energy,
        attachment: latest.attachment,
    };
    const markdown = formatFoldedDailyLifelogBlock(formatInput);
    if (!await options.adapter.updateBlock(blockId, markdown).catch(() => false)) {
        result.failed += 1;
        return;
    }
    await options.adapter.setBlockAttrs(blockId, {
        "custom-lv-event-id": latest.id,
        "custom-lv-checkin-val": String(totalValue),
        "custom-lv-time": formatInput.timeStr,
        "custom-lv-body": formatFoldedDailyLifelogEntry(formatInput),
        "custom-lv-checkin-folded": "true",
    }).catch(() => false);
    result.updatedBlockIds.push(blockId);
}

export async function reconcileLifelogOnEventsRemoved(
    events: readonly CheckinEvent[],
    options: LifelogReconcileOptions,
): Promise<LifelogReconcileResult> {
    const result: MutableResult = {deletedBlockIds: [], updatedBlockIds: [], failed: 0, seenBlockIds: new Set()};
    if (isHostReadOnly()) return result;
    const unique = uniqueEvents(events);
    if (!unique.length) return result;
    const removedIds = new Set(unique.map((event) => event.id));
    const byDate = new Map<string, CheckinEvent[]>();
    for (const event of unique) {
        const localDate = getEventDateKey(event);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(localDate)) continue;
        const bucket = byDate.get(localDate);
        if (bucket) bucket.push(event);
        else byDate.set(localDate, [event]);
    }
    for (const [localDate, dateEvents] of byDate) {
        const docId = await options.resolveDocId(localDate).catch(() => undefined);
        if (!docId) continue;
        const blockIds = new Set<string>();
        for (const event of dateEvents) {
            for (const blockId of await options.adapter.listBlocksByEventId(docId, event.id).catch(() => [])) blockIds.add(blockId);
            for (const blockId of await options.adapter.listBlocksByItemDate(docId, event.itemId, localDate).catch(() => [])) blockIds.add(blockId);
        }
        for (const blockId of blockIds) await reconcileBlock(blockId, removedIds, options, result);
    }
    return result;
}
