import {lunarToSolar, solarToLunar} from "../../lunar";
import {t} from "../../i18n";
import {addDays, daysBetweenHalfOpen} from "../../date-keys";
import type {
    ElapsedSpan,
    IntervalUnit,
    Occasion,
    OccasionCategory,
    OccasionKind,
    OccasionMilestone,
    OccasionPriority,
    OccasionRecurrence,
    OccasionStore,
    OccasionTemplate,
    QuickOccasionDraft,
    VisibleOccasion,
} from "./types";
import {OCCASION_MILESTONE_LADDER} from "./types";

export function clampInteger(value: unknown, min: number, max: number, fallback: number): number {
    const num = Number(value);
    if (!Number.isFinite(num)) return fallback;
    return Math.max(min, Math.min(max, Math.floor(num)));
}

export function isValidLocalDate(value: string): boolean {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const [year, month, day] = value.split("-").map(Number);
    const date = new Date(year, month - 1, day);
    return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
}

export function isValidOccasionDate(value: string): boolean {
    return isValidLocalDate(value);
}

export function toLocalDateKey(date: Date): string {
    return date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0") + "-" + String(date.getDate()).padStart(2, "0");
}

export function weekdayName(index: number): string {
    return t(`occ.wd${clampInteger(index, 0, 6, 0)}`);
}

export function occasionTemplateName(template: OccasionTemplate): string {
    return t(template.nameKey) || template.name;
}

export function applyOccasionTemplate(template: OccasionTemplate, anchorDate: string): Partial<Occasion> {
    return {
        name: occasionTemplateName(template),
        kind: template.kind,
        recurrence: template.recurrence,
        calendar: template.calendar,
        lunarLeap: template.lunarLeap,
        annualSubtype: template.annualSubtype,
        month: template.month,
        nthWeek: template.nthWeek,
        weekday: template.weekday,
        monthlySubtype: template.monthlySubtype,
        intervalUnit: template.intervalUnit,
        intervalCount: template.intervalCount,
        remindBeforeDays: template.remindBeforeDays,
        date: template.date || anchorDate,
        note: template.note || "",
    };
}

export function differenceInDays(from: string, to: string): number {
    return daysBetweenHalfOpen(from, to) ?? 0;
}

export function parseLocalDate(value: string): Date {
    const [year, month, day] = value.split("-").map(Number);
    return new Date(year, month - 1, day);
}

export function monthDate(year: number, month: number, day: number): string {
    const maxDays = new Date(year, month, 0).getDate();
    const clampedDay = Math.min(day, maxDays);
    return year + "-" + String(month).padStart(2, "0") + "-" + String(clampedDay).padStart(2, "0");
}

export function getVisibleOccasions(store: OccasionStore, date: Date): VisibleOccasion[] {
    const localDate = toLocalDateKey(date);
    return store.occasions.filter((item) => item.enabled)
        .map((item) => toVisibleOccasion(item, localDate))
        .filter((item): item is VisibleOccasion => Boolean(item))
        .sort((left, right) => left.daysUntil - right.daysUntil || left.name.localeCompare(right.name, "zh-CN"));
}

export function toVisibleOccasion(item: Occasion, localDate: string): VisibleOccasion | undefined {
    const occurrenceDate = getOccurrenceDate(item, localDate);
    if (!occurrenceDate) return undefined;
    const daysUntil = differenceInDays(localDate, occurrenceDate);
    if (daysUntil < 0 || daysUntil > item.remindBeforeDays) return undefined;
    return {...item, occurrenceDate, status: daysUntil === 0 ? "today" : "upcoming", daysUntil, completionKey: item.id + ":" + occurrenceDate};
}

export function getOccurrenceDate(item: Occasion, localDate: string): string | undefined {
    if (!isValidLocalDate(localDate)) return undefined;
    const overrides = item.overrides || {};
    let earliest: string | undefined;
    for (const moved of Object.values(overrides)) {
        if (!moved || !isValidLocalDate(moved.date) || moved.date < localDate) continue;
        if (!earliest || moved.date < earliest) earliest = moved.date;
    }

    let candidate = calculateBaseOccurrenceDate(item, localDate);
    let guard = 0;
    while (candidate && overrides[candidate] && guard < 12) {
        guard += 1;
        const nextLocal = addDays(candidate, 1);
        if (!nextLocal) break;
        candidate = calculateBaseOccurrenceDate(item, nextLocal);
    }

    if (!candidate && !earliest) return undefined;
    if (!candidate) return earliest;
    if (!earliest) return candidate;
    return candidate <= earliest ? candidate : earliest;
}

function calculateBaseOccurrenceDate(item: Occasion, localDate: string): string | undefined {
    switch (item.recurrence) {
        case "once": return item.date >= localDate ? item.date : undefined;
        case "annual": return annualOccurrence(item, localDate);
        case "monthly": return monthlyOccurrence(item, localDate);
        case "weekly": return weeklyOccurrence(item, localDate);
        case "quarterly": return quarterlyOccurrence(item, localDate);
        case "halfyearly": return halfyearlyOccurrence(item, localDate);
        case "interval": return intervalOccurrence(item, localDate);
        default: return undefined;
    }
}

function annualOccurrence(item: Occasion, localDate: string): string | undefined {
    if (item.annualSubtype === "nthweek") return annualNthWeekOccurrence(item, localDate);
    return item.calendar === "lunar" ? annualLunarOccurrence(item, localDate) : annualSolarOccurrence(item, localDate);
}

function annualSolarOccurrence(item: Occasion, localDate: string): string | undefined {
    const [anchorYear, anchorMonth, anchorDay] = item.date.split("-").map(Number);
    const targetYear = parseLocalDate(localDate).getFullYear();
    for (let year = targetYear; year <= targetYear + 2; year += 1) {
        const candidate = monthDate(year, anchorMonth, anchorDay);
        if (candidate >= localDate && (year > anchorYear || (year === anchorYear && candidate >= item.date))) {
            return candidate;
        }
    }
    return undefined;
}

function annualLunarOccurrence(item: Occasion, localDate: string): string | undefined {
    const lunar = solarToLunar(parseLocalDate(item.date));
    if (!lunar) return undefined;
    const year = Number(localDate.slice(0, 4));
    const isLeap = item.lunarLeap === true;
    const leapCandidates = isLeap ? [true, false] as const : [false] as const;
    for (const candidateYear of [year - 1, year, year + 1, year + 2]) {
        for (const leapFlag of leapCandidates) {
            const solar = lunarToSolar(candidateYear, lunar.month, lunar.day, leapFlag);
            if (!solar) continue;
            const key = toLocalDateKey(solar);
            if (key >= localDate && key >= item.date) return key;
        }
    }
    return undefined;
}

function annualNthWeekOccurrence(item: Occasion, localDate: string): string | undefined {
    const targetYear = parseLocalDate(localDate).getFullYear();
    const month = clampInteger(item.month, 1, 12, 1);
    const nth = clampInteger(item.nthWeek, 1, 5, 1);
    const weekday = clampInteger(item.weekday, 0, 6, 0);
    for (let year = targetYear; year <= targetYear + 2; year += 1) {
        const candidate = getNthWeekdayOfMonth(year, month, nth, weekday);
        if (candidate && candidate >= localDate && candidate >= item.date) return candidate;
    }
    return undefined;
}

function monthlyOccurrence(item: Occasion, localDate: string): string | undefined {
    if (item.monthlySubtype === "nthweek") return monthlyNthWeekOccurrence(item, localDate);
    if (item.monthlySubtype === "lastday") return monthlyLastDayOccurrence(item, localDate);
    return monthlyByDayOccurrence(item, localDate);
}

function monthlyByDayOccurrence(item: Occasion, localDate: string): string | undefined {
    const anchorDay = parseLocalDate(item.date).getDate();
    const target = parseLocalDate(localDate);
    for (let shift = 0; shift <= 24; shift += 1) {
        const year = target.getFullYear() + Math.floor((target.getMonth() + shift) / 12);
        const month = ((target.getMonth() + shift) % 12) + 1;
        const candidate = monthDate(year, month, anchorDay);
        if (candidate >= localDate && candidate >= item.date) return candidate;
    }
    return undefined;
}

function monthlyLastDayOccurrence(item: Occasion, localDate: string): string | undefined {
    const target = parseLocalDate(localDate);
    for (let shift = 0; shift <= 24; shift += 1) {
        const year = target.getFullYear() + Math.floor((target.getMonth() + shift) / 12);
        const month = ((target.getMonth() + shift) % 12) + 1;
        const lastDay = new Date(year, month, 0).getDate();
        const candidate = monthDate(year, month, lastDay);
        if (candidate >= localDate && candidate >= item.date) return candidate;
    }
    return undefined;
}

function monthlyNthWeekOccurrence(item: Occasion, localDate: string): string | undefined {
    const target = parseLocalDate(localDate);
    const nth = clampInteger(item.nthWeek, 1, 5, 1);
    const weekday = clampInteger(item.weekday, 0, 6, 0);
    for (let shift = 0; shift <= 24; shift += 1) {
        const year = target.getFullYear() + Math.floor((target.getMonth() + shift) / 12);
        const month = ((target.getMonth() + shift) % 12) + 1;
        const candidate = getNthWeekdayOfMonth(year, month, nth, weekday);
        if (candidate && candidate >= localDate && candidate >= item.date) return candidate;
    }
    return undefined;
}

function getNthWeekdayOfMonth(year: number, month: number, nth: number, weekday: number): string | undefined {
    const firstDay = new Date(year, month - 1, 1);
    const firstWeekday = firstDay.getDay();
    const offset = (weekday - firstWeekday + 7) % 7;
    const targetDay = 1 + offset + (nth - 1) * 7;
    const maxDays = new Date(year, month, 0).getDate();
    if (targetDay > maxDays) return undefined;
    return monthDate(year, month, targetDay);
}

function weeklyOccurrence(item: Occasion, localDate: string): string | undefined {
    const target = parseLocalDate(localDate);
    const targetWeekday = target.getDay();
    const wantedWeekday = clampInteger(item.weekday, 0, 6, 0);
    const offset = (wantedWeekday - targetWeekday + 7) % 7;
    const candidate = toLocalDateKey(new Date(target.getFullYear(), target.getMonth(), target.getDate() + offset));
    return candidate >= item.date ? candidate : undefined;
}

function quarterlyOccurrence(item: Occasion, localDate: string): string | undefined {
    return intervalMonthsOccurrence(item, localDate, 3);
}

function halfyearlyOccurrence(item: Occasion, localDate: string): string | undefined {
    return intervalMonthsOccurrence(item, localDate, 6);
}

function intervalMonthsOccurrence(item: Occasion, localDate: string, stepMonths: number): string | undefined {
    const anchor = parseLocalDate(item.date);
    const anchorDay = anchor.getDate();
    const target = parseLocalDate(localDate);
    const diffMonths = (target.getFullYear() - anchor.getFullYear()) * 12 + (target.getMonth() - anchor.getMonth());
    let step = Math.max(0, Math.floor(diffMonths / stepMonths));
    while (step < 1200) {
        const total = step * stepMonths;
        const candidate = monthDate(
            anchor.getFullYear() + Math.floor((anchor.getMonth() + total) / 12),
            ((anchor.getMonth() + total) % 12) + 1,
            anchorDay
        );
        if (candidate >= localDate && candidate >= item.date) return candidate;
        step += 1;
    }
    return undefined;
}

function intervalOccurrence(item: Occasion, localDate: string): string | undefined {
    if (!isValidLocalDate(item.date) || item.date > localDate) return isValidLocalDate(item.date) && item.date >= localDate ? item.date : undefined;
    const count = clampInteger(item.intervalCount, 1, 365, 1);
    const unit = item.intervalUnit || "month";
    if (unit === "day") {
        const diff = differenceInDays(item.date, localDate);
        const steps = Math.ceil(diff / count);
        const parsed = parseLocalDate(item.date);
        return toLocalDateKey(new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate() + steps * count));
    }
    const anchor = parseLocalDate(item.date);
    const target = parseLocalDate(localDate);
    const months = (target.getFullYear() - anchor.getFullYear()) * 12 + (target.getMonth() - anchor.getMonth());
    const stepMonths = unit === "year" ? count * 12 : count;
    const candidateAt = (steps: number): string => {
        const total = steps * stepMonths;
        return monthDate(anchor.getFullYear() + Math.floor((anchor.getMonth() + total) / 12), ((anchor.getMonth() + total) % 12) + 1, anchor.getDate());
    };
    let steps = Math.max(0, Math.floor(months / stepMonths));
    let candidate = candidateAt(steps);
    while (candidate < localDate) {
        steps += 1;
        candidate = candidateAt(steps);
    }
    return candidate;
}

export function isOccasionCompleted(item: Occasion, occurrenceDate: string): boolean {
    return item.completedDates.includes(occurrenceDate);
}

export function getMissedOccurrence(item: Occasion, localDate: string): string | undefined {
    if (!item.enabled) return undefined;
    if (item.recurrence === "once" || item.calendar === "lunar") return undefined;
    if (item.recurrence === "annual" && item.annualSubtype === "nthweek") return undefined;
    if (item.recurrence === "monthly" && item.monthlySubtype && item.monthlySubtype !== "byday") return undefined;
    const end = getOccurrenceDate(item, localDate);
    if (!end) return undefined;
    const anchorDay = parseLocalDate(item.date).getDate();
    const shift = (months: number): string | undefined => {
        const [endYear, endMonth] = end.split("-").map(Number);
        const index = endYear * 12 + (endMonth - 1) + months;
        return monthDate(Math.floor(index / 12), (index % 12) + 1, anchorDay);
    };
    let previous: string | undefined;
    switch (item.recurrence) {
        case "weekly": previous = addDays(end, -7) ?? undefined; break;
        case "monthly": previous = shift(-1); break;
        case "quarterly": previous = shift(-3); break;
        case "halfyearly": previous = shift(-6); break;
        case "annual": previous = shift(-12); break;
        case "interval": {
            const count = clampInteger(item.intervalCount, 1, 365, 1);
            previous = item.intervalUnit === "day" ? addDays(end, -count) ?? undefined : shift(item.intervalUnit === "year" ? -count * 12 : -count);
            break;
        }
        default: return undefined;
    }
    if (!previous || previous >= localDate) return undefined;
    const target = resolveOverrideTarget(item, previous);
    if (!target || target >= localDate) return undefined;
    return item.completedDates.includes(target) ? undefined : target;
}

export function resolveOverrideTarget(item: Occasion, date: string): string {
    let current = date;
    for (let guard = 0; guard < 8; guard += 1) {
        const override = item.overrides?.[current];
        if (!override || !isValidLocalDate(override.date) || override.date === current) break;
        current = override.date;
    }
    return current;
}

export function describeRecurrence(item: Occasion): string {
    const nth = (n: number): string => t(`occ.nth${clampInteger(n, 1, 5, 1)}`);
    const wd = (index: number): string => weekdayName(index);
    const unit = (u: IntervalUnit): string => u === "day" ? t("occ.unitDay") : u === "year" ? t("occ.unitYear") : t("occ.unitMonth");
    switch (item.recurrence) {
        case "once": return t("occ.once");
        case "annual": {
            if (item.annualSubtype === "nthweek") {
                return t("occ.annualNthweek", {month: item.month ?? 1, week: nth(item.nthWeek ?? 1), weekday: wd(item.weekday ?? 0)});
            }
            return item.calendar === "lunar"
                ? t("occ.annualLunar", {leap: item.lunarLeap === true ? t("occ.lunarLeap") : "", month: item.date.slice(5, 7).replace(/^0/, ""), day: Number(item.date.slice(8))})
                : t("occ.annual");
        }
        case "monthly": {
            if (item.monthlySubtype === "lastday") return t("occ.monthlyLast");
            if (item.monthlySubtype === "nthweek") return t("occ.monthlyNth", {n: item.nthWeek ?? 1, weekday: wd(item.weekday ?? 0)});
            return t("occ.monthly");
        }
        case "weekly": return t("occ.weeklyWd", {weekday: wd(item.weekday ?? 0)});
        case "quarterly": return t("occ.quarterly");
        case "halfyearly": return t("occ.halfyearly");
        case "interval": return t("occ.intervalDesc", {n: item.intervalCount ?? 1, unit: unit(item.intervalUnit || "month")});
        default: return "";
    }
}

export function occasionMilestoneEligible(item: Occasion): boolean {
    return (item.kind === "anniversary" || item.kind === "birthday") && isValidLocalDate(item.date);
}

export function nextOccasionMilestones(item: Occasion, localDate: string, limit = 3): OccasionMilestone[] {
    if (!occasionMilestoneEligible(item) || !isValidLocalDate(localDate)) return [];
    const cappedLimit = Math.max(1, Math.min(24, Math.round(limit) || 3));
    const candidates: OccasionMilestone[] = [];
    const anchor = item.date;
    for (const count of OCCASION_MILESTONE_LADDER) {
        const date = addDays(anchor, count);
        if (!date || date < localDate) continue;
        candidates.push({kind: "days", count, date, daysUntil: differenceInDays(localDate, date)});
    }
    if (item.calendar !== "lunar") {
        const base = parseLocalDate(anchor);
        const anchorMonths = base.getFullYear() * 12 + base.getMonth();
        for (let step = 1; step <= 1200; step += 1) {
            const total = anchorMonths + step;
            const date = monthDate(Math.floor(total / 12), (total % 12) + 1, base.getDate());
            if (date < localDate) continue;
            candidates.push({kind: "monthly", count: step, date, daysUntil: differenceInDays(localDate, date)});
            break;
        }
        const startYear = base.getFullYear();
        for (let step = 1; step <= 200; step += 1) {
            const date = monthDate(startYear + step, base.getMonth() + 1, base.getDate());
            if (date < localDate) continue;
            candidates.push({kind: "yearly", count: step, date, daysUntil: differenceInDays(localDate, date)});
            break;
        }
    }
    candidates.sort((left, right) => left.date.localeCompare(right.date) || left.kind.localeCompare(right.kind));
    return candidates.slice(0, cappedLimit);
}

export function describeOccasionMilestone(item: Occasion, milestone: OccasionMilestone): string {
    const core = milestone.kind === "days"
        ? t("occ.milestoneDays", {n: milestone.count})
        : milestone.kind === "monthly"
            ? t("occ.milestoneMonthly", {n: milestone.count})
            : item.kind === "birthday" ? t("occ.milestoneAge", {n: milestone.count}) : t("occ.milestoneYearly", {n: milestone.count});
    return milestone.daysUntil === 0 ? t("occ.milestoneToday", {text: core}) : t("occ.milestoneUpcoming", {text: core, d: milestone.daysUntil});
}

export function elapsedSpanSince(anchor: string, localDate: string): ElapsedSpan | undefined {
    if (!isValidLocalDate(anchor) || !isValidLocalDate(localDate) || localDate < anchor) return undefined;
    const base = parseLocalDate(anchor);
    const today = parseLocalDate(localDate);
    let months = (today.getFullYear() - base.getFullYear()) * 12 + (today.getMonth() - base.getMonth());
    if (localDate < monthDate(today.getFullYear(), today.getMonth() + 1, base.getDate())) months -= 1;
    if (months < 0) months = 0;
    const anchorPlusMonths = monthDate(base.getFullYear() + Math.floor((base.getMonth() + months) / 12), (base.getMonth() + months) % 12 + 1, base.getDate());
    return {years: Math.floor(months / 12), months: months % 12, days: differenceInDays(anchorPlusMonths, localDate), totalDays: differenceInDays(anchor, localDate)};
}

export function describeElapsedSpan(span: ElapsedSpan): string {
    const parts: string[] = [];
    if (span.years > 0) parts.push(t("occ.spanYear", {n: span.years}));
    if (span.months > 0) parts.push(t("occ.spanMonth", {n: span.months}));
    if (span.days > 0 || !parts.length) parts.push(t("occ.spanDay", {n: span.days}));
    return parts.join(" ");
}

export function occasionCycleProgress(item: Occasion, localDate: string): {progress: number; percent: number} | undefined {
    if (!isValidLocalDate(localDate) || !isValidLocalDate(item.date)) return undefined;
    if (item.calendar === "lunar" || item.recurrence === "once") return undefined;
    if (item.recurrence === "monthly" && item.monthlySubtype && item.monthlySubtype !== "byday") return undefined;
    if (item.recurrence === "annual" && item.annualSubtype === "nthweek") return undefined;
    const end = getOccurrenceDate(item, localDate);
    if (!end || end < localDate) return undefined;
    const anchorDay = parseLocalDate(item.date).getDate();
    const shiftMonths = (months: number): string => {
        const [endYear, endMonth] = end.split("-").map(Number);
        const index = endYear * 12 + (endMonth - 1) + months;
        return monthDate(Math.floor(index / 12), (index % 12) + 1, anchorDay);
    };
    let prev: string | undefined;
    switch (item.recurrence) {
        case "weekly": prev = addDays(end, -7) ?? undefined; break;
        case "monthly": prev = shiftMonths(-1); break;
        case "quarterly": prev = shiftMonths(-3); break;
        case "halfyearly": prev = shiftMonths(-6); break;
        case "annual": prev = shiftMonths(-12); break;
        case "interval": {
            const count = clampInteger(item.intervalCount, 1, 365, 1);
            prev = item.intervalUnit === "day" ? addDays(end, -count) ?? undefined : shiftMonths(item.intervalUnit === "year" ? -count * 12 : -count);
            break;
        }
        default: return undefined;
    }
    if (!prev || prev >= localDate) return undefined;
    const total = differenceInDays(prev, end);
    if (total < 14) return undefined;
    const progress = Math.min(1, Math.max(0, differenceInDays(prev, localDate) / total));
    return {progress, percent: Math.round(progress * 100)};
}

export function normalizeOccasionTime(raw: unknown): string | undefined {
    if (typeof raw !== "string") return undefined;
    const match = raw.trim().match(/^(\d{1,2}):([0-5]\d)$/);
    if (!match) return undefined;
    const hours = Number(match[1]);
    if (!Number.isInteger(hours) || hours < 0 || hours > 23) return undefined;
    return `${String(hours).padStart(2, "0")}:${match[2]}`;
}

export function normalizeOccasionPriority(raw: unknown): OccasionPriority | undefined {
    if (typeof raw !== "string") return undefined;
    const value = raw.trim().toLowerCase();
    return value === "high" || value === "medium" || value === "low" ? value : undefined;
}

const VALID_OCCASION_CATEGORIES = new Set<OccasionCategory>([
    "birthday", "anniversary", "expense", "renewal", "health", "festival", "scheduled",
]);

export function normalizeOccasionCategory(raw: unknown): OccasionCategory | undefined {
    if (typeof raw !== "string") return undefined;
    const value = raw.trim().toLowerCase() as OccasionCategory;
    return VALID_OCCASION_CATEGORIES.has(value) ? value : undefined;
}

export function inferOccasionCategory(name: string, note = "", kind: OccasionKind = "scheduled"): OccasionCategory {
    if (kind === "birthday") return "birthday";
    if (kind === "anniversary") return "anniversary";
    const text = `${name || ""} ${note || ""}`;
    if (/(?:生日|生辰|寿辰|诞辰)/.test(text)) return "birthday";
    if (/(?:纪念日|周年|相识|结婚|恋爱|入职)/.test(text)) return "anniversary";
    if (/(?:房贷|车贷|房租|租金|信用卡|花呗|白条|还款|水电|燃气|电费|水费|物业|话费|宽带|保费|社保|医保|账单|交费|缴费|报税|个税|定投|支出)/.test(text)) return "expense";
    if (/(?:续费|会员|订阅|到期|域名|服务器|云盘|iCloud|VIP|Plus|Pro|换证|护照|身份证|驾照|执照)/i.test(text)) return "renewal";
    if (/(?:体检|洗牙|牙医|疫苗|复查|复诊|医院|挂号|买药|驱虫|保养|年检|车检)/.test(text)) return "health";
    if (/(?:春节|元宵|清明|端午|七夕|中秋|重阳|除夕|腊八|母亲节|父亲节|情人节|圣诞|元旦|儿童节|教师节)/.test(text)) return "festival";
    return "scheduled";
}

export function resolveOccasionCategory(item: Pick<Occasion, "name" | "note" | "kind" | "category">): OccasionCategory {
    if (item.category && VALID_OCCASION_CATEGORIES.has(item.category)) return item.category;
    return inferOccasionCategory(item.name, item.note, item.kind);
}

export function occasionCategoryIcon(category: OccasionCategory): string {
    switch (category) {
        case "birthday": return "🎂";
        case "anniversary": return "💍";
        case "expense": return "💳";
        case "renewal": return "🔄";
        case "health": return "🏥";
        case "festival": return "🏮";
        default: return "📌";
    }
}

export function occasionCategoryLabelKey(category: OccasionCategory): string {
    switch (category) {
        case "birthday": return "occ.tplCategoryBirthday";
        case "anniversary": return "occ.tplCategoryAnniversary";
        case "expense": return "occ.tplCategoryExpense";
        case "renewal": return "occ.tplCategoryRenewal";
        case "health": return "occ.tplCategoryHealth";
        case "festival": return "occ.tplCategoryFestival";
        default: return "occ.kindScheduled";
    }
}

export function cleanOccasionBlockRef(raw: unknown): string {
    if (typeof raw !== "string") return "";
    const str = raw.trim();
    const refMatch = str.match(/^\(\(\s*([A-Za-z0-9_-]{10,64})(?:\s+['"].*?['"])?\s*\)\)$/);
    if (refMatch) return refMatch[1];
    const urlMatch = str.match(/siyuan:\/\/blocks\/([A-Za-z0-9_-]{10,64})/);
    if (urlMatch) return urlMatch[1];
    return str;
}

export function validateOccasionBlockRef(raw: unknown): string | undefined {
    const cleaned = cleanOccasionBlockRef(raw);
    return /^[A-Za-z0-9_-]{10,64}$/.test(cleaned) ? cleaned : undefined;
}
