import {t} from "../i18n";
import type {SummaryContext, ItemSummary} from "../analytics";

export type LocalSummaryTone = "empty" | "high" | "steady" | "starting";

export interface LocalSummaryModel {
    tone: LocalSummaryTone;
    rate: number;
    totalEvents: number;
    completedItems: number;
    scheduledItems: number;
    holdingItems: number;
    startDate: string;
    endDate: string;
    topItem?: Pick<ItemSummary, "itemId" | "name" | "completionRate" | "eventCount">;
    focusItem?: Pick<ItemSummary, "itemId" | "name" | "completionRate" | "eventCount">;
    holdingItem?: Pick<ItemSummary, "itemId" | "name" | "completionRate" | "eventCount">;
}

function isHoldingOnly(item: ItemSummary): boolean {
    return (item.holdingDays ?? 0) > 0 && (item.activeCompletedDays ?? item.completedDays) === 0;
}

function activeRate(item: ItemSummary): number {
    return item.activeCompletionRate ?? item.completionRate;
}

function itemScore(item: ItemSummary): [number, number, string] {
    return [activeRate(item), item.eventCount, item.name];
}

function compareBest(left: ItemSummary, right: ItemSummary): number {
    const [leftRate, leftEvents, leftName] = itemScore(left);
    const [rightRate, rightEvents, rightName] = itemScore(right);
    return rightRate - leftRate || rightEvents - leftEvents || leftName.localeCompare(rightName, "zh-CN");
}

function compareFocus(left: ItemSummary, right: ItemSummary): number {
    const [leftRate, leftEvents, leftName] = itemScore(left);
    const [rightRate, rightEvents, rightName] = itemScore(right);
    return leftRate - rightRate || leftEvents - rightEvents || leftName.localeCompare(rightName, "zh-CN");
}

function snapshotItem(item: ItemSummary): LocalSummaryModel["topItem"] {
    return {itemId: item.itemId, name: item.name, completionRate: activeRate(item), eventCount: item.eventCount};
}

export function buildLocalSummaryModel(summary: SummaryContext): LocalSummaryModel {
    const rate = summary.scheduledItems ? Math.round(summary.completedItems / summary.scheduledItems * 100) : 0;
    /* OPT-02：守住中的项目不参与「最稳定/可关注」排名，单独给一行，
       避免再出现「完成率 100% · 0 条记录」的自相矛盾。 */
    const completed = summary.items.filter((item) => !isHoldingOnly(item));
    const holding = summary.items.filter(isHoldingOnly).sort((left, right) => right.eventCount - left.eventCount || left.name.localeCompare(right.name, "zh-CN"));
    const scheduledItems = completed.filter((item) => item.scheduledDays > 0 || Boolean(item.quota?.elapsedPeriods));
    const best = [...completed].sort(compareBest)[0];
    const focus = [...scheduledItems].sort(compareFocus)[0];
    const holdingItems = summary.holdingItems ?? holding.length;
    const tone: LocalSummaryTone = !summary.totalEvents && !summary.completedItems ? "empty" : rate >= 80 ? "high" : rate >= 50 ? "steady" : "starting";
    return {
        tone,
        rate,
        totalEvents: summary.totalEvents,
        completedItems: summary.completedItems,
        scheduledItems: summary.scheduledItems,
        holdingItems,
        startDate: summary.startDate,
        endDate: summary.endDate,
        ...(best ? {topItem: snapshotItem(best)} : {}),
        ...(focus ? {focusItem: snapshotItem(focus)} : {}),
        ...(holding[0] ? {holdingItem: snapshotItem(holding[0])} : {}),
    };
}

export function buildLocalSummaryText(summary: SummaryContext): string {
    const model = buildLocalSummaryModel(summary);
    const lines = [t(`review.localHeadline${model.tone === "high" ? "High" : model.tone === "steady" ? "Steady" : model.tone === "starting" ? "Starting" : "Empty"}`)];
    if (model.tone === "empty") {
        if (model.holdingItems > 0) {
            lines.push(t("review.localHoldingOnly", {n: model.holdingItems, start: model.startDate, end: model.endDate}));
            return lines.join("\n");
        }
        lines.push(t("review.localEmptyBody", {start: model.startDate, end: model.endDate}));
        return lines.join("\n");
    }
    if (model.holdingItems > 0) {
        lines.push(t("review.localBodyHolding", {done: model.completedItems, scheduled: model.scheduledItems, rate: model.rate, events: model.totalEvents, holding: model.holdingItems}));
    } else {
        lines.push(t("review.localBody", {done: model.completedItems, scheduled: model.scheduledItems, rate: model.rate, events: model.totalEvents}));
    }
    lines.push(t("review.localRange", {start: model.startDate, end: model.endDate}));
    if (model.topItem) {
        lines.push(t("review.localTop", {name: model.topItem.name, rate: model.topItem.completionRate, events: model.topItem.eventCount}));
        if (model.holdingItems > 0) lines.push(t("review.localHoldingExtra", {n: model.holdingItems}));
    } else if (model.holdingItem) {
        lines.push(t("review.localTopHolding", {name: model.holdingItem.name}));
    }
    if (model.focusItem && model.focusItem.itemId !== model.topItem?.itemId) lines.push(t("review.localFocus", {name: model.focusItem.name, rate: model.focusItem.completionRate}));
    return lines.join("\n");
}
