export interface CardPatchData {
    itemId: string;
    complete: boolean;
    progress: number;
    target: number;
    unit: string;
    percent: number;
    currentStreak: number;
    remainingValue?: number;
    isSkip?: boolean;
}

export interface PatchResult {
    patched: boolean;
    cardFound: boolean;
    rootsUpdated: number;
}

export interface TodayPatchData {
    card: CardPatchData;
    overviewRingPercent?: number;
    /** 按统一口径的主动完成数（已排除 isHoldingToday）。 */
    completedCount?: number;
    /** 按统一口径的应做数（已排除 isHoldingToday）。 */
    scheduledCount?: number;
    /** 今日守住/顺延项数量；>0 时保持/写入口径说明。 */
    holdingCount?: number;
}
