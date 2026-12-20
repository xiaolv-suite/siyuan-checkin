/* 7.0 成就徽章：纯函数引擎，全部从事件与项目配置推导，可重放、可测试。 */

import {dateKey, getSkipDatesForItem, isComplete, isItemAvailableOnDate, isScheduledToday} from "../model";
import type {CheckinStore} from "../types";

export interface Achievement {
    id: string;
    /** i18n key：由 render 层 t() 解析。 */
    nameKey: string;
    descriptionKey: string;
    icon: string;
    achieved: boolean;
    progress: number;
    target: number;
    category: "milestone" | "consistency" | "quality" | "reflection" | "rhythm";
}

interface AchievementsContext {
    totalEvents: number;
    activeDays: number;
    perfectDays: number;
    bestPerfectStreak: number;
    overachievedDays: number;
    morningCompletions: number;
    eveningCompletions: number;
    notedEvents: number;
    photoEvents: number;
    tomatoEvents: number;
    usedItems: number;
    usedSources: number;
}

function buildContext(store: CheckinStore, asOf: Date): AchievementsContext {
    const activeDays = new Set<string>();
    const usedItems = new Set<string>();
    const usedSources = new Set<string>();
    const itemsById = new Map(store.items.map((item) => [item.id, item]));
    let morningCompletions = 0;
    let eveningCompletions = 0;
    let notedEvents = 0;
    let photoEvents = 0;
    let tomatoEvents = 0;
    /* T-1240：超额日（数值型项目单日 ≥ 目标 150%）计数。 */
    const dayTotals = new Map<string, number>();
    for (const event of store.events) {
        activeDays.add(event.localDate);
        usedItems.add(event.itemId);
        usedSources.add(event.source);
        const item = itemsById.get(event.itemId);
        if (item?.timeSlot === "morning") morningCompletions += 1;
        if (item?.timeSlot === "evening") eveningCompletions += 1;
        if (event.note?.trim()) notedEvents += 1;
        if (event.attachment) photoEvents += 1;
        if (event.source === "tomato") tomatoEvents += 1;
        if (item && item.kind !== "binary" && item.direction !== "atMost" && item.target > 0) {
            const dayKey = `${event.itemId}\u0000${event.localDate}`;
            dayTotals.set(dayKey, (dayTotals.get(dayKey) || 0) + event.value);
        }
    }
    let overachievedDays = 0;
    for (const [dayKey, total] of dayTotals) {
        const itemId = dayKey.split("\u0000")[0];
        const item = itemsById.get(itemId);
        if (item && total >= item.target * 1.5) overachievedDays += 1;
    }

    const today = new Date(asOf.getFullYear(), asOf.getMonth(), asOf.getDate(), 12);
    const earliest = store.items.reduce((minimum, item) => {
        const created = Date.parse(item.createdAt);
        return Number.isNaN(created) ? minimum : Math.min(minimum, created);
    }, today.getTime());
    const start = new Date(new Date(earliest).getFullYear(), new Date(earliest).getMonth(), new Date(earliest).getDate());
    let perfectDays = 0;
    let bestStreak = 0;
    let streak = 0;
    for (let date = new Date(start); dateKey(date) <= dateKey(today); date = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1)) {
        let scheduled = 0;
        let completed = 0;
        for (const item of store.items) {
            if (item.archived || !isItemAvailableOnDate(item, date) || !isScheduledToday(item, date)) continue;
            if (!isComplete(store, item, date) && getSkipDatesForItem(store, item.id).has(dateKey(date))) {
                /* T-1226：跳过（未完成）的项目不进入完美日分母——跳过不算失败。 */
                continue;
            }
            scheduled += 1;
            if (isComplete(store, item, date)) completed += 1;
        }
        if (scheduled === 0) continue;
        if (completed >= scheduled) {
            perfectDays += 1;
            streak += 1;
            bestStreak = Math.max(bestStreak, streak);
        } else {
            streak = 0;
        }
    }

    return {
        totalEvents: store.events.length,
        activeDays: activeDays.size,
        perfectDays,
        bestPerfectStreak: bestStreak,
        overachievedDays,
        morningCompletions,
        eveningCompletions,
        notedEvents,
        photoEvents,
        tomatoEvents,
        usedItems: usedItems.size,
        usedSources: usedSources.size,
    };
}

export function buildAchievements(store: CheckinStore, asOf = new Date()): Achievement[] {
    const context = buildContext(store, asOf);
    const definition: Array<Omit<Achievement, "achieved">> = [
        {id: "first", nameKey: "review.achievement.first.name", descriptionKey: "review.achievement.first.description", icon: "🎯", progress: context.totalEvents, target: 1, category: "milestone"},
        {id: "events-10", nameKey: "review.achievement.events10.name", descriptionKey: "review.achievement.events10.description", icon: "🌱", progress: context.totalEvents, target: 10, category: "milestone"},
        {id: "events-50", nameKey: "review.achievement.events50.name", descriptionKey: "review.achievement.events50.description", icon: "🧱", progress: context.totalEvents, target: 50, category: "milestone"},
        {id: "events-200", nameKey: "review.achievement.events200.name", descriptionKey: "review.achievement.events200.description", icon: "🏗️", progress: context.totalEvents, target: 200, category: "milestone"},
        {id: "events-500", nameKey: "review.achievement.events500.name", descriptionKey: "review.achievement.events500.description", icon: "🏛️", progress: context.totalEvents, target: 500, category: "milestone"},
        {id: "days-7", nameKey: "review.achievement.days7.name", descriptionKey: "review.achievement.days7.description", icon: "📅", progress: context.activeDays, target: 7, category: "consistency"},
        {id: "days-30", nameKey: "review.achievement.days30.name", descriptionKey: "review.achievement.days30.description", icon: "🌙", progress: context.activeDays, target: 30, category: "consistency"},
        {id: "days-100", nameKey: "review.achievement.days100.name", descriptionKey: "review.achievement.days100.description", icon: "🗓️", progress: context.activeDays, target: 100, category: "consistency"},
        {id: "perfect-1", nameKey: "review.achievement.perfect1.name", descriptionKey: "review.achievement.perfect1.description", icon: "✨", progress: context.perfectDays, target: 1, category: "quality"},
        {id: "perfect-10", nameKey: "review.achievement.perfect10.name", descriptionKey: "review.achievement.perfect10.description", icon: "🏅", progress: context.perfectDays, target: 10, category: "quality"},
        {id: "perfect-30", nameKey: "review.achievement.perfect30.name", descriptionKey: "review.achievement.perfect30.description", icon: "💎", progress: context.perfectDays, target: 30, category: "quality"},
        {id: "streak-3", nameKey: "review.achievement.streak3.name", descriptionKey: "review.achievement.streak3.description", icon: "⚡", progress: context.bestPerfectStreak, target: 3, category: "quality"},
        {id: "streak-7", nameKey: "review.achievement.streak7.name", descriptionKey: "review.achievement.streak7.description", icon: "🔥", progress: context.bestPerfectStreak, target: 7, category: "quality"},
        {id: "streak-14", nameKey: "review.achievement.streak14.name", descriptionKey: "review.achievement.streak14.description", icon: "🏆", progress: context.bestPerfectStreak, target: 14, category: "quality"},
        {id: "overachieve-1", nameKey: "review.achievement.overachieve1.name", descriptionKey: "review.achievement.overachieve1.description", icon: "🚀", progress: Math.min(context.overachievedDays, 1), target: 1, category: "quality"},
        {id: "overachieve-10", nameKey: "review.achievement.overachieve10.name", descriptionKey: "review.achievement.overachieve10.description", icon: "🛸", progress: context.overachievedDays, target: 10, category: "quality"},
        {id: "notes-5", nameKey: "review.achievement.notes5.name", descriptionKey: "review.achievement.notes5.description", icon: "✍️", progress: context.notedEvents, target: 5, category: "reflection"},
        {id: "notes-30", nameKey: "review.achievement.notes30.name", descriptionKey: "review.achievement.notes30.description", icon: "📓", progress: context.notedEvents, target: 30, category: "reflection"},
        {id: "photos-5", nameKey: "review.achievement.photos5.name", descriptionKey: "review.achievement.photos5.description", icon: "📷", progress: context.photoEvents, target: 5, category: "reflection"},
        {id: "items-3", nameKey: "review.achievement.items3.name", descriptionKey: "review.achievement.items3.description", icon: "🧩", progress: context.usedItems, target: 3, category: "reflection"},
        {id: "sources-2", nameKey: "review.achievement.sources2.name", descriptionKey: "review.achievement.sources2.description", icon: "🔗", progress: context.usedSources, target: 2, category: "reflection"},
        {id: "early-bird", nameKey: "review.achievement.earlyBird.name", descriptionKey: "review.achievement.earlyBird.description", icon: "🌅", progress: context.morningCompletions, target: 20, category: "rhythm"},
        {id: "night-owl", nameKey: "review.achievement.nightOwl.name", descriptionKey: "review.achievement.nightOwl.description", icon: "🌃", progress: context.eveningCompletions, target: 20, category: "rhythm"},
        {id: "tomato-10", nameKey: "review.achievement.tomato10.name", descriptionKey: "review.achievement.tomato10.description", icon: "🍅", progress: context.tomatoEvents, target: 10, category: "rhythm"},
    ];
    return definition.map((entry) => ({...entry, achieved: entry.progress >= entry.target}));
}
