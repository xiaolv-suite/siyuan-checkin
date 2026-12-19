/* 打卡-01：今日进度单一事实源。
   顶栏（移动端进度 meta）、今日概览卡与局部刷新补丁必须共用同一口径：
   顺延/守住（isHoldingToday）的 atMost 项不计入「应做」与「已完成」，仅单独计数说明。
   所有可用性/排期/完成/守住判断委托 model.ts 单一实现。 */
import {isComplete, isHoldingToday, isItemAvailableOnDate, isScheduledToday} from "../model";
import type {CheckinItem, CheckinStore} from "../types";

export interface TodayProgressSummary {
    /** 今日排期的全部未归档项目（含守住项）。 */
    total: number;
    /** 今日守住（atMost 且无记录未破戒）的顺延项数量。 */
    holding: number;
    /** 今日应做 = total - holding。 */
    due: number;
    /** 主动完成数（排除守住项）。 */
    done: number;
    /** 完成率 = done / due；无应做项时为 0。 */
    percent: number;
}

export function scheduledTodayItems(store: CheckinStore, date: Date): CheckinItem[] {
    return store.items.filter((item) => !item.archived && isItemAvailableOnDate(item, date) && isScheduledToday(item, date));
}

export function summarizeTodayProgress(store: CheckinStore, date: Date): TodayProgressSummary {
    const items = scheduledTodayItems(store, date);
    const holding = items.filter((item) => isHoldingToday(store, item, date)).length;
    const due = items.length - holding;
    const done = items.filter((item) => isComplete(store, item, date) && !isHoldingToday(store, item, date)).length;
    return {
        total: items.length,
        holding,
        due,
        done,
        percent: due ? Math.round((done / due) * 100) : 0,
    };
}
