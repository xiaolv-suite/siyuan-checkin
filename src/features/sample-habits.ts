/* T-W2-09：空页一键示例习惯内容资产与历史示例排布（纯函数面）。
   用户显式点击才创建项目与示例记录；不静默写入任何数据。 */

export type SampleHabitName = "喝水" | "阅读" | "拉伸";

export interface SampleHabitDescriptor {
    name: SampleHabitName;
    icon: string;
}

export const SAMPLE_HABITS: readonly SampleHabitDescriptor[] = [
    {name: "喝水", icon: "💧"},
    {name: "阅读", icon: "📖"},
    {name: "拉伸", icon: "🧘"},
];

/** 近 14 天内的示例打卡日偏移（不含今天，便于用户再亲自打卡今日）。 */
export const SAMPLE_HABIT_HISTORY_OFFSETS: readonly number[] = [1, 2, 3, 5, 6, 8, 9, 10, 12, 13];

export function isSampleHabitName(value: unknown): value is SampleHabitName {
    return value === "喝水" || value === "阅读" || value === "拉伸";
}
