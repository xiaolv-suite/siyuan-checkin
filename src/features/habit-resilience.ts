/**
 * 习惯韧性指数与自律免死金牌 (Habit Resilience & Streak Freeze)
 * 
 * 核心哲学：破除“断卡1天全清零易挫败弃坑”机制，以总纲 v4 唯一半衰期 EMA 口径
 * m = 0.5^(sqrt(freq)/13) 稳固长期自律心流，并提供每月自律免死金牌抵扣缓冲。
 */

import {dateKey, getItemRevisionForDate, isComplete, type StreakFreezePeriod} from "../model";
import {MONTHLY_STREAK_FREEZE_LIMIT} from "../rules";
import type {CheckinItem, CheckinStore} from "../types";
import {buildHabitScoreSeries, collectHabitScoreDays, scheduleFrequency, scoreMultiplier, type HabitScoreDayInput, type HabitScoreFrequency} from "./habit-score";

export type HabitResilienceGrade = "S" | "A" | "B" | "C" | "D";

export interface HabitResilienceResult {
    /** 韧性强度得分 0 ~ 100 */
    score: number;
    /** 稳固度等级：S (90-100) / A (75-89) / B (60-74) / C (40-59) / D (<40) */
    grade: HabitResilienceGrade;
    /** 趋势：up (上升) / down (轻微回撤) / stable (平稳) */
    trend: "up" | "down" | "stable";
    /** 阶段标签 i18n 键（render 层 t() 解析；显示时附百分比） */
    labelKey: string;
    /** 心理呵护指导语 i18n 键 */
    hintKey: string;
    /** 昨日断卡是否处于韧性保护缓冲期（score >= 60 即心流未散） */
    inResilienceBuffer: boolean;
    /** 趋势一句话归因 i18n 键（连续完成/免死金牌/漏打回撤等）。 */
    attributionKey: string;
    attributionParams?: Record<string, string | number>;
}

export {MONTHLY_STREAK_FREEZE_LIMIT};

export interface HabitStrengthInputEntry {
    date?: string;
    completion?: number;
    value?: number;
    skipped?: boolean;
    frozen?: boolean;
    repair?: boolean;
}

/**
 * 总纲 v4 唯一习惯强度算法：
 * freq = numerator / denominator, m = 0.5^(sqrt(freq)/13)
 * 非计划日 / 跳过日 / 冻结期：S_t = S_{t-1}
 * 正常日：S_t = clamp(0, 100, S_{t-1}·m + done_eff·(1-m)·100)
 * D-1 救赎补卡：done_eff = min(1, completion) * 0.8
 */
export function calculateHabitStrength(
    history: readonly (boolean | number | HabitStrengthInputEntry)[],
    targetFrequency: number | HabitScoreFrequency = 1,
    initialScore = 0
): number {
    if (!history || history.length === 0) {
        return Math.min(100, Math.max(0, Math.round(initialScore)));
    }
    const frequency: HabitScoreFrequency = typeof targetFrequency === "number"
        ? {numerator: Math.max(0.01, Number.isFinite(targetFrequency) && targetFrequency > 0 ? targetFrequency : 1), denominator: 1}
        : {numerator: Math.max(0.01, targetFrequency.numerator), denominator: Math.max(1, targetFrequency.denominator)};
    const days: HabitScoreDayInput[] = history.map((entry, idx) => {
        const fallbackDate = `2026-01-${String((idx % 28) + 1).padStart(2, "0")}`;
        if (typeof entry === "boolean") {
            return {date: fallbackDate, scheduled: true, skipped: false, completion: entry ? 1 : 0};
        }
        if (typeof entry === "number") {
            const val = Number.isFinite(entry) ? Math.min(1, Math.max(0, entry)) : 0;
            return {date: fallbackDate, scheduled: true, skipped: false, completion: val};
        }
        const raw = entry?.completion !== undefined ? entry.completion : (entry?.value !== undefined ? entry.value : 0);
        const completion = Number.isFinite(raw) ? Math.min(1, Math.max(0, raw)) : 0;
        return {
            date: entry?.date || fallbackDate,
            scheduled: true,
            skipped: Boolean(entry?.skipped),
            frozen: Boolean(entry?.frozen),
            repair: Boolean(entry?.repair),
            completion,
        };
    });
    const series = buildHabitScoreSeries(days, frequency, {initial: initialScore});
    const last = series[series.length - 1];
    return Math.min(100, Math.max(0, Math.round(last ? last.score : initialScore)));
}

/** 获取韧性分级元数据（i18n 键由 render 层 t() 解析） */
export function getHabitResilienceMeta(score: number): { grade: HabitResilienceGrade; labelKey: string; hintKey: string } {
    const s = Math.min(100, Math.max(0, Math.round(score)));
    if (s >= 90) return {grade: "S", labelKey: "resilience.S.label", hintKey: "resilience.S.hint"};
    if (s >= 75) return {grade: "A", labelKey: "resilience.A.label", hintKey: "resilience.A.hint"};
    if (s >= 60) return {grade: "B", labelKey: "resilience.B.label", hintKey: "resilience.B.hint"};
    if (s >= 40) return {grade: "C", labelKey: "resilience.C.label", hintKey: "resilience.C.hint"};
    return {grade: "D", labelKey: "resilience.D.label", hintKey: "resilience.D.hint"};
}

const resilienceStoreCache = new WeakMap<CheckinStore, Map<string, HabitResilienceResult>>();

/**
 * 投影指定习惯在指定时间点的习惯韧性指数
 * 与 Review/Insights 共用总纲 v4 唯一 EMA 模型 (collectHabitScoreDays + buildHabitScoreSeries)
 */
export function computeHabitResilience(
    store: CheckinStore,
    item: CheckinItem,
    asOf: Date = new Date(),
    freezePeriods?: readonly StreakFreezePeriod[]
): HabitResilienceResult {
    if (!store || !item) {
        const meta = getHabitResilienceMeta(0);
        return {score: 0, grade: meta.grade, trend: "stable", labelKey: meta.labelKey, hintKey: meta.hintKey, inResilienceBuffer: false, attributionKey: "resilience.reason.unscheduled"};
    }

    const todayDate = new Date(asOf.getFullYear(), asOf.getMonth(), asOf.getDate(), 12);
    const asOfKey = dateKey(todayDate);
    const freezeSig = (freezePeriods || [])
        .filter((p) => !p.itemIds || !p.itemIds.length || p.itemIds.includes(item.id))
        .map((p) => `${p.startDate}~${p.endDate}`)
        .join(",");
    const cacheKey = `${item.id}|${asOfKey}|${freezeSig}`;
    let storeMap = resilienceStoreCache.get(store);
    if (!storeMap) {
        storeMap = new Map<string, HabitResilienceResult>();
        resilienceStoreCache.set(store, storeMap);
    }
    const cached = storeMap.get(cacheKey);
    if (cached) return cached;

    const startDate = new Date(todayDate.getFullYear(), todayDate.getMonth(), todayDate.getDate() - 60, 12);
    const todayComplete = isComplete(store, item, todayDate);
    const endExclusiveDate = new Date(todayDate.getFullYear(), todayDate.getMonth(), todayDate.getDate() + (todayComplete ? 1 : 0), 12);
    const scoreDays = collectHabitScoreDays(store, item, dateKey(startDate), dateKey(endExclusiveDate), freezePeriods);
    const freq = scheduleFrequency(getItemRevisionForDate(item, todayDate).schedule);
    const series = buildHabitScoreSeries(scoreDays, freq);
    const currentScore = series.length ? Math.round(series[series.length - 1].score) : 0;
    const prevScore = series.length >= 2 ? Math.round(series[series.length - 2].score) : currentScore;

    let trend: "up" | "down" | "stable" = "stable";
    if (currentScore > prevScore + 1) trend = "up";
    else if (currentScore < prevScore - 1) trend = "down";

    const meta = getHabitResilienceMeta(currentScore);
    const inResilienceBuffer = currentScore >= 60;
    /* 趋势一句话归因：只读最近 14 天 scoreDays（与 EMA 同一事实源）。 */
    const recentScheduled = scoreDays.slice(-14).filter((day) => day.scheduled && !day.skipped);
    const frozenDays = recentScheduled.filter((day) => day.frozen).length;
    const repairDays = recentScheduled.filter((day) => !day.frozen && day.repair).length;
    const completedDays = recentScheduled.filter((day) => !day.frozen && day.completion >= 0.999).length;
    const missedDays = recentScheduled.filter((day) => !day.frozen && !day.repair && day.completion <= 0).length;
    let completedStreak = 0;
    for (let index = recentScheduled.length - 1; index >= 0; index -= 1) {
        const day = recentScheduled[index];
        if (day.frozen) continue;
        if (day.completion >= 0.999) completedStreak += 1;
        else break;
    }
    let attributionKey = "resilience.reason.stable";
    let attributionParams: Record<string, string | number> | undefined;
    if (frozenDays > 0) { attributionKey = "resilience.reason.freeze"; attributionParams = {n: frozenDays}; }
    else if (repairDays > 0) { attributionKey = "resilience.reason.repair"; attributionParams = {n: repairDays}; }
    else if (missedDays > 0) { attributionKey = "resilience.reason.misses"; attributionParams = {n: missedDays}; }
    else if (completedStreak > 0) { attributionKey = "resilience.reason.streak"; attributionParams = {n: completedStreak}; }
    else if (completedDays === 0 && recentScheduled.length === 0) { attributionKey = "resilience.reason.unscheduled"; }

    const result: HabitResilienceResult = {
        score: currentScore,
        grade: meta.grade,
        trend,
        labelKey: meta.labelKey,
        hintKey: meta.hintKey,
        inResilienceBuffer,
        attributionKey,
        ...(attributionParams ? {attributionParams} : {}),
    };
    if (storeMap.size < 500) storeMap.set(cacheKey, result);
    return result;
}

/**
 * 统计某月份已使用的自律免死金牌数量
 * 检查 freezePeriods 中在 monthPrefix 内且注明为免死金牌的冷冻期天数
 */
export function getMonthlyStreakFreezeCount(
    freezePeriods: readonly StreakFreezePeriod[] | undefined,
    monthPrefix: string
): number {
    if (!freezePeriods || !Array.isArray(freezePeriods) || !monthPrefix) return 0;
    let count = 0;
    for (const p of freezePeriods) {
        if (!p.startDate || !p.endDate) continue;
        const isFreezeToken = /免死|金牌|token|shield/i.test(p.reason || "");
        if (!isFreezeToken) continue;
        if (p.startDate.startsWith(monthPrefix) || p.endDate.startsWith(monthPrefix) || (p.startDate < monthPrefix && p.endDate > monthPrefix)) {
            // 跨月精确切分：只计算落在当前目标月份内的实际天数，杜绝双重扣减额度
            let cur = new Date(`${p.startDate}T12:00:00`);
            const end = new Date(`${p.endDate}T12:00:00`);
            let daysInMonth = 0;
            while (cur <= end) {
                const y = cur.getFullYear();
                const m = String(cur.getMonth() + 1).padStart(2, "0");
                if (`${y}-${m}` === monthPrefix) {
                    daysInMonth += 1;
                }
                cur.setDate(cur.getDate() + 1);
            }
            count += daysInMonth;
        }
    }
    return count;
}

/**
 * 检查某日期是否可以应用免死金牌
 */
export function canApplyStreakFreeze(
    freezePeriods: readonly StreakFreezePeriod[] | undefined,
    targetDate: string,
    maxPerMonth = MONTHLY_STREAK_FREEZE_LIMIT,
    itemId?: string,
): boolean {
    if (!targetDate || !/^\d{4}-\d{2}-\d{2}$/.test(targetDate)) return false;
    const monthPrefix = targetDate.slice(0, 7);
    const used = getMonthlyStreakFreezeCount(freezePeriods, monthPrefix);
    if (used >= maxPerMonth) return false;

    // 检查是否已经在冷冻期内（若指定 itemId，仅在该习惯已受该日保护时拦截，不阻断其他习惯单独使用免死金牌）
    if (freezePeriods && freezePeriods.length > 0) {
        for (const p of freezePeriods) {
            if (p.startDate && p.endDate && targetDate >= p.startDate && targetDate <= p.endDate) {
                const appliesToItem = !p.itemIds || p.itemIds.length === 0 || !itemId || p.itemIds.includes(itemId);
                if (appliesToItem) return false;
            }
        }
    }
    return true;
}

/**
 * 创建并追加 1 天免死金牌冷冻保护期（若传 itemId 则仅隔离保护该习惯）
 */
export function applyStreakFreezePeriod(
    freezePeriods: readonly StreakFreezePeriod[] | undefined,
    targetDate: string,
    reason = "自律免死金牌保护",
    itemId?: string,
): StreakFreezePeriod[] {
    const existing = Array.isArray(freezePeriods) ? [...freezePeriods] : [];
    if (!canApplyStreakFreeze(existing, targetDate, MONTHLY_STREAK_FREEZE_LIMIT, itemId)) return existing;
    const newPeriod: StreakFreezePeriod = {
        startDate: targetDate,
        endDate: targetDate,
        reason,
        ...(itemId ? {itemIds: [itemId]} : {}),
    };
    return [...existing, newPeriod];
}
