/* 内核只读 MCP 专用农历换算（1900–2100）。
   唯一事实源：src/render/core/lv-lunar.ts（由根仓 packages/lv-kit/core/lv-lunar.ts 经 sync-kit 投射）。
   本文件仅提供内核入口所需的 KernelLunar* 兼容命名，不再维护重复农历表。 */

import {
    lunarToSolar,
    lunarToSolarWithShortMonthFallback,
    solarToLunar,
    type LunarDate,
} from "./render/core/lv-lunar";

export type KernelLunarDate = LunarDate;

/** 公历 → 农历（1900-01-31 前 / 2100 年底后返回 undefined）。 */
export function kernelSolarToLunar(date: Date): KernelLunarDate | undefined {
    return solarToLunar(date);
}

/** 农历 → 公历；无效组合返回 undefined。 */
export function kernelLunarToSolar(year: number, month: number, day: number, leap = false): Date | undefined {
    return lunarToSolar(year, month, day, leap);
}

/** 农历 → 公历（小月廿九/三十顺延兜底）。 */
export function kernelLunarToSolarWithShortMonthFallback(year: number, month: number, day: number, leap = false): Date | undefined {
    return lunarToSolarWithShortMonthFallback(year, month, day, leap);
}
