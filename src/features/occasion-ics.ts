/* T-1726：事项多桶备份迁移与 ICS 导出/导入纯模型（D-634）。
   定义事项至 RFC 5545 iCalendar (ICS) 的纯函数双向转换、农历损耗降级、
   75 字节折行与展开，以及多桶备份 envelope 的分类决断与回滚防护。
   纯函数，无隐式时钟，受 CLOCK_FREE_MODULES 保护。 */

import {resolveLunarAnchor, type Occasion, type OccasionKind, type OccasionRecurrence} from "../occasions";
import {lunarToSolarWithShortMonthFallback} from "../lunar";

/** T-1726：转义 ICS 文本字段（RFC 5545 §3.3.11）。 */
export function escapeIcsText(text: string): string {
    if (!text || typeof text !== "string") return "";
    return text
        .replace(/\\/g, "\\\\")
        .replace(/;/g, "\\;")
        .replace(/,/g, "\\,")
        .replace(/\r?\n/g, "\\n");
}

export function unescapeIcsText(text: string): string {
    if (!text || typeof text !== "string") return "";
    /* RFC 5545 §3.3.11 单趟反转义：避免先替换 \n 损坏已转义的路径（如 C:\\new）。 */
    let result = "";
    for (let index = 0; index < text.length; index += 1) {
        const ch = text[index];
        if (ch !== "\\" || index === text.length - 1) {
            result += ch;
            continue;
        }
        const next = text[index + 1];
        if (next === "n") { result += "\n"; index += 1; }
        else if (next === "," || next === ";") { result += next; index += 1; }
        else if (next === "\\") { result += "\\"; index += 1; }
        else { result += ch; }
    }
    return result;
}

/** CK-06：ICS 导入去重键——覆盖时间/月规则/备注/历法，避免同日起点不同提醒被静默丢弃。 */
export function occasionIcsDedupeKey(entry: {
    name?: string;
    date?: string;
    recurrence?: string;
    time?: string;
    monthlySubtype?: string;
    nthWeek?: number;
    weekday?: number;
    note?: string;
    calendar?: string;
}): string {
    return [
        entry.name ?? "",
        entry.date ?? "",
        entry.recurrence ?? "",
        entry.time ?? "",
        entry.monthlySubtype ?? "",
        entry.nthWeek === undefined ? "" : String(entry.nthWeek),
        entry.weekday === undefined ? "" : String(entry.weekday),
        entry.calendar ?? "",
        entry.note ?? "",
    ].join("::");
}

/** RFC 5545 §3.1 75 字节（UTF-8 octet）折行：超长行按字符边界折叠并以 CRLF + 空格续行。 */
export function foldIcsLine(line: string): string {
    if (!line) return "";
    const encoder = typeof TextEncoder !== "undefined" ? new TextEncoder() : undefined;
    const byteLen = (s: string): number => {
        if (encoder) return encoder.encode(s).length;
        let bytes = 0;
        for (let i = 0; i < s.length; i += 1) {
            const c = s.charCodeAt(i);
            if (c < 0x80) bytes += 1;
            else if (c < 0x800) bytes += 2;
            else if (c >= 0xD800 && c <= 0xDBFF) { bytes += 4; i += 1; }
            else bytes += 3;
        }
        return bytes;
    };
    if (byteLen(line) <= 75) return line;
    const chunks: string[] = [];
    let current = "";
    let limit = 75;
    for (const ch of line) {
        if (byteLen(current + ch) > limit && current.length > 0) {
            chunks.push(current);
            current = ch;
            limit = 74; // 后续行前导空格占 1 字节
        } else {
            current += ch;
        }
    }
    if (current) chunks.push(current);
    return chunks.join("\r\n ");
}

/** T-1726：格式化日历日为 ICS 全天事件日期格式 YYYYMMDD。 */
export function formatIcsDate(localDate: string): string {
    return localDate.replace(/-/g, "");
}

function formatIcsDtstamp(createdAt: unknown, fallbackDate: unknown): string {
    if (typeof createdAt === "string") {
        const isoDate = createdAt.slice(0, 10);
        if (/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) {
            const timeMatch = createdAt.match(/T(\d{2}):(\d{2}):(\d{2})/);
            if (timeMatch) return `${formatIcsDate(isoDate)}T${timeMatch[1]}${timeMatch[2]}${timeMatch[3]}Z`;
            return `${formatIcsDate(isoDate)}T000000Z`;
        }
    }
    if (typeof fallbackDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(fallbackDate)) {
        return `${formatIcsDate(fallbackDate)}T000000Z`;
    }
    return "20260101T000000Z";
}

export interface IcsExportOptions {
    /** 农历事项在 ICS 中展开的未来年数（默认 3 年，因为 RFC 5545 不支持农历循环）。 */
    lunarUnrollYears?: number;
    /** 基准参考年份（未传入时对早年锚点如 1995 自动抬升至 >= 2026）。 */
    baseYear?: number;
}

/** T-1726：单条事项转换为 VEVENT 字符串块。 */
export function generateOccasionIcsEvent(item: Occasion, options: IcsExportOptions = {}): string {
    const uid = `occasion-${item.id}@siyuan-checkin`;
    const summary = escapeIcsText(item.name);
    const description = escapeIcsText(item.note || "");
    const dtstamp = formatIcsDtstamp(item.createdAt, item.date);

    // 农历事项特殊处理：RFC 5545 无农历支持，展开未来 N 年公历对应日
    if (item.recurrence === "annual" && item.calendar === "lunar") {
        const unrollYears = options.lunarUnrollYears ?? 3;
        const anchorYear = Number(item.date.slice(0, 4)) || 2026;
        const baseYear = options.baseYear ?? Math.max(anchorYear, 2026);
        const parsedLunar = typeof resolveLunarAnchor === "function" ? resolveLunarAnchor(item) : undefined;
        const lunarMonth = parsedLunar?.month ?? Number(item.date.slice(5, 7));
        const lunarDay = parsedLunar?.day ?? Number(item.date.slice(8, 10));
        const isLeap = parsedLunar?.leap ?? item.lunarLeap === true;

        const leapCandidates = isLeap ? ([true, false] as const) : ([false] as const);
        const unrolledEvents: string[] = [];
        const baseFloorDate = `${baseYear}-01-01`;
        const anchorFloor = item.date > baseFloorDate ? item.date : baseFloorDate;
        for (let offset = -1; offset < unrollYears; offset += 1) {
            const targetYear = baseYear + offset;
            let solarDate: Date | undefined;
            for (const leapFlag of leapCandidates) {
                solarDate = lunarToSolarWithShortMonthFallback(targetYear, lunarMonth, lunarDay, leapFlag);
                if (solarDate) break;
            }
            if (!solarDate) continue;

            const solarLocalDate = solarDate.getFullYear() + "-" + String(solarDate.getMonth() + 1).padStart(2, "0") + "-" + String(solarDate.getDate()).padStart(2, "0");
            if (solarLocalDate < anchorFloor) continue;

            const subLines: string[] = [
                "BEGIN:VEVENT",
                `UID:${uid}-${targetYear}`,
                `DTSTAMP:${dtstamp}`,
                `DTSTART;VALUE=DATE:${formatIcsDate(solarLocalDate)}`,
                `SUMMARY:${summary} (农历)`,
                `X-LUNAR-ORIGIN:${item.date}`,
            ];
            if (isLeap) subLines.push("X-LUNAR-LEAP:1");
            if (description) {
                subLines.push(`DESCRIPTION:${description}`);
            }
            subLines.push("END:VEVENT");
            unrolledEvents.push(subLines.map(foldIcsLine).join("\r\n"));
        }
        return unrolledEvents.join("\r\n");
    }

    const lines: string[] = [];
    lines.push("BEGIN:VEVENT");
    lines.push(`UID:${uid}`);
    lines.push(`DTSTAMP:${dtstamp}`);
    lines.push(`DTSTART;VALUE=DATE:${formatIcsDate(item.date)}`);
    lines.push(`SUMMARY:${summary}`);
    if (description) {
        lines.push(`DESCRIPTION:${description}`);
    }

    // RRULE 规则映射
    switch (item.recurrence) {
        case "annual":
            if (item.annualSubtype === "nthweek" && typeof item.month === "number" && typeof item.nthWeek === "number" && typeof item.weekday === "number") {
                const days = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];
                lines.push(`RRULE:FREQ=YEARLY;BYMONTH=${item.month};BYDAY=${item.nthWeek}${days[item.weekday]}`);
            } else {
                lines.push("RRULE:FREQ=YEARLY");
            }
            break;
        case "monthly":
            if (item.monthlySubtype === "nthweek" && typeof item.nthWeek === "number" && typeof item.weekday === "number") {
                const days = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];
                lines.push(`RRULE:FREQ=MONTHLY;BYDAY=${item.nthWeek}${days[item.weekday]}`);
            } else if (item.monthlySubtype === "lastday") {
                lines.push("RRULE:FREQ=MONTHLY;BYMONTHDAY=-1");
            } else {
                lines.push("RRULE:FREQ=MONTHLY");
            }
            break;
        case "weekly":
            if (typeof item.weekday === "number") {
                const days = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];
                lines.push(`RRULE:FREQ=WEEKLY;BYDAY=${days[item.weekday]}`);
            } else {
                lines.push("RRULE:FREQ=WEEKLY");
            }
            break;
        case "quarterly":
            lines.push("RRULE:FREQ=MONTHLY;INTERVAL=3");
            break;
        case "halfyearly":
            lines.push("RRULE:FREQ=MONTHLY;INTERVAL=6");
            break;
        case "interval": {
            const count = Math.max(1, item.intervalCount ?? 1);
            if (item.intervalUnit === "day") {
                lines.push(`RRULE:FREQ=DAILY;INTERVAL=${count}`);
            } else if (item.intervalUnit === "year") {
                lines.push(`RRULE:FREQ=YEARLY;INTERVAL=${count}`);
            } else {
                lines.push(`RRULE:FREQ=MONTHLY;INTERVAL=${count}`);
            }
            break;
        }
        case "once":
        default:
            // 单次事项不带 RRULE
            break;
    }

    lines.push("END:VEVENT");
    return lines.map(foldIcsLine).join("\r\n");
}

/** T-1726：构建完整 VCALENDAR 文档。 */
export function buildOccasionsIcsCalendar(
    items: readonly Occasion[],
    options: IcsExportOptions = {}
): string {
    const header = [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "PRODID:-//SiYuan//Checkin Occasions v18//CN",
        "CALSCALE:GREGORIAN",
        "METHOD:PUBLISH",
        "X-WR-CALNAME:小驴打卡·重要日子",
    ].map(foldIcsLine);

    const body = items
        .filter((item) => item.enabled)
        .map((item) => generateOccasionIcsEvent(item, options))
        .filter(Boolean)
        .join("\r\n");

    const footer = "END:VCALENDAR";

    return `${header.join("\r\n")}\r\n${body}\r\n${footer}\r\n`;
}

export interface ParsedIcsOccasion {
    name: string;
    kind: OccasionKind;
    date: string;
    recurrence: OccasionRecurrence;
    calendar?: "solar" | "lunar";
    lunarLeap?: boolean;
    annualSubtype?: "byday" | "nthweek";
    monthlySubtype?: "byday" | "nthweek" | "lastday";
    month?: number;
    nthWeek?: number;
    weekday?: number;
    intervalUnit?: "day" | "month" | "year";
    intervalCount?: number;
    time?: string;
    remindBeforeDays: number;
    note: string;
}

const ICS_DAY_TO_WEEKDAY: Record<string, number> = {
    SU: 0, MO: 1, TU: 2, WE: 3, TH: 4, FR: 5, SA: 6,
};

/** 解析标准 RFC 5545 `.ics` 文件中的 VEVENT 为重要日子草案（支持折行展开、RRULE 与农历回读去重）。 */
export function parseOccasionsFromIcs(icsText: string, defaultRemindBeforeDays = 3): ParsedIcsOccasion[] {
    if (!icsText || typeof icsText !== "string") return [];
    const unfolded = icsText.replace(/\r?\n[ \t]/g, "");
    const rawLines = unfolded.split(/\r?\n/);
    const results: ParsedIcsOccasion[] = [];
    const seenLunarKeys = new Set<string>();
    let inEvent = false;
    let props = new Map<string, string>();

    const flushEvent = () => {
        const rawSummary = props.get("SUMMARY") || "";
        let name = unescapeIcsText(rawSummary).trim();
        if (!name) return;
        const xLunarOrigin = props.get("X-LUNAR-ORIGIN") || "";
        const xLunarLeap = props.get("X-LUNAR-LEAP") === "1";
        const dtStartRaw = props.get("DTSTART") || "";
        const dateMatch = dtStartRaw.match(/^(\d{4})-?(\d{2})-?(\d{2})/);
        if (!dateMatch && !/^\d{4}-\d{2}-\d{2}$/.test(xLunarOrigin)) return;
        const parsedDate = xLunarOrigin && /^\d{4}-\d{2}-\d{2}$/.test(xLunarOrigin)
            ? xLunarOrigin
            : `${dateMatch![1]}-${dateMatch![2]}-${dateMatch![3]}`;
        const timeMatch = dtStartRaw.match(/T(\d{2})(\d{2})/);
        const time = timeMatch ? `${timeMatch[1]}:${timeMatch[2]}` : undefined;
        const note = unescapeIcsText(props.get("DESCRIPTION") || "").trim();

        let calendar: "solar" | "lunar" | undefined;
        let lunarLeap: boolean | undefined;
        let recurrence: OccasionRecurrence = "once";
        let annualSubtype: "byday" | "nthweek" | undefined;
        let monthlySubtype: "byday" | "nthweek" | "lastday" | undefined;
        let month: number | undefined;
        let nthWeek: number | undefined;
        let weekday: number | undefined;
        let intervalUnit: "day" | "month" | "year" | undefined;
        let intervalCount: number | undefined;

        if (xLunarOrigin && /^\d{4}-\d{2}-\d{2}$/.test(xLunarOrigin)) {
            calendar = "lunar";
            lunarLeap = xLunarLeap || undefined;
            recurrence = "annual";
            name = name.replace(/\s*\(农历\)\s*$/, "").trim();
            const lunarDedupeKey = `${name}::${xLunarOrigin}::${Boolean(lunarLeap)}`;
            if (seenLunarKeys.has(lunarDedupeKey)) return;
            seenLunarKeys.add(lunarDedupeKey);
        } else {
            const rruleRaw = props.get("RRULE") || "";
            if (rruleRaw) {
                const rParts = new Map<string, string>();
                for (const seg of rruleRaw.split(";")) {
                    const eq = seg.indexOf("=");
                    if (eq > 0) rParts.set(seg.slice(0, eq).toUpperCase(), seg.slice(eq + 1).toUpperCase());
                }
                const freq = rParts.get("FREQ");
                const interval = Math.max(1, Number(rParts.get("INTERVAL")) || 1);
                if (freq === "YEARLY") {
                    if (interval > 1) {
                        recurrence = "interval";
                        intervalUnit = "year";
                        intervalCount = interval;
                    } else {
                        recurrence = "annual";
                        calendar = "solar";
                        const byMonth = Number(rParts.get("BYMONTH"));
                        const byDay = rParts.get("BYDAY") || "";
                        const nthMatch = byDay.match(/^([1-5])(SU|MO|TU|WE|TH|FR|SA)$/);
                        if (byMonth >= 1 && byMonth <= 12 && nthMatch) {
                            annualSubtype = "nthweek";
                            month = byMonth;
                            nthWeek = Number(nthMatch[1]);
                            weekday = ICS_DAY_TO_WEEKDAY[nthMatch[2]];
                        }
                    }
                } else if (freq === "MONTHLY") {
                    if (interval === 3) recurrence = "quarterly";
                    else if (interval === 6) recurrence = "halfyearly";
                    else if (interval > 1) {
                        recurrence = "interval";
                        intervalUnit = "month";
                        intervalCount = interval;
                    } else {
                        recurrence = "monthly";
                        const byMonthDay = rParts.get("BYMONTHDAY");
                        const byDay = rParts.get("BYDAY") || "";
                        const nthMatch = byDay.match(/^([1-5])(SU|MO|TU|WE|TH|FR|SA)$/);
                        if (byMonthDay === "-1") {
                            monthlySubtype = "lastday";
                        } else if (nthMatch) {
                            monthlySubtype = "nthweek";
                            nthWeek = Number(nthMatch[1]);
                            weekday = ICS_DAY_TO_WEEKDAY[nthMatch[2]];
                        } else {
                            monthlySubtype = "byday";
                        }
                    }
                } else if (freq === "WEEKLY") {
                    recurrence = "weekly";
                    const byDay = rParts.get("BYDAY") || "";
                    const dayCode = byDay.slice(-2);
                    if (dayCode in ICS_DAY_TO_WEEKDAY) weekday = ICS_DAY_TO_WEEKDAY[dayCode];
                } else if (freq === "DAILY") {
                    recurrence = "interval";
                    intervalUnit = "day";
                    intervalCount = interval;
                }
            }
        }

        const kind: OccasionKind = /(?:生日|birthday)/i.test(`${name} ${note}`)
            ? "birthday"
            : /(?:纪念日|周年|anniversary)/i.test(`${name} ${note}`)
                ? "anniversary"
                : "scheduled";

        results.push({
            name: name.slice(0, 120),
            kind,
            date: parsedDate,
            recurrence,
            ...(calendar ? {calendar} : {}),
            ...(lunarLeap ? {lunarLeap} : {}),
            ...(annualSubtype ? {annualSubtype} : {}),
            ...(monthlySubtype ? {monthlySubtype} : {}),
            ...(month ? {month} : {}),
            ...(nthWeek ? {nthWeek} : {}),
            ...(weekday !== undefined ? {weekday} : {}),
            ...(intervalUnit ? {intervalUnit} : {}),
            ...(intervalCount ? {intervalCount} : {}),
            ...(time ? {time} : {}),
            remindBeforeDays: Math.max(0, Math.min(365, Math.round(defaultRemindBeforeDays))),
            note: note.slice(0, 500),
        });
    };

    for (const rawLine of rawLines) {
        const line = rawLine.trim();
        if (!line) continue;
        if (line === "BEGIN:VEVENT") {
            inEvent = true;
            props = new Map<string, string>();
            continue;
        }
        if (line === "END:VEVENT") {
            if (inEvent) flushEvent();
            inEvent = false;
            props = new Map<string, string>();
            continue;
        }
        if (!inEvent) continue;
        const colonIdx = line.indexOf(":");
        if (colonIdx <= 0) continue;
        const rawKey = line.slice(0, colonIdx);
        const baseKey = rawKey.split(";")[0].toUpperCase();
        const val = line.slice(colonIdx + 1);
        if (!props.has(baseKey)) props.set(baseKey, val);
    }

    return results;
}

/** T-1726：多桶备份 envelope 中事项与提醒动作两桶的决断模型。 */
export interface OccasionEnvelopeResolution {
    bucketKey: string;
    category: "mutation" | "overwrite";
    defaultResolution: "overwrite" | "merge";
    sensitive: boolean;
    supportsRollbackSnapshot: true;
    explanationKey: string;
}

export function evaluateOccasionEnvelopeResolution(bucketKey: string): OccasionEnvelopeResolution {
    if (bucketKey === "checkin-reminder-actions") {
        return {
            bucketKey,
            category: "overwrite",
            defaultResolution: "merge",
            sensitive: true,
            supportsRollbackSnapshot: true,
            explanationKey: "envelope.reminderActions.mergeAudit",
        };
    }
    // checkin-occasion-store
    return {
        bucketKey: "checkin-occasion-store",
        category: "mutation",
        defaultResolution: "overwrite",
        sensitive: false,
        supportsRollbackSnapshot: true,
        explanationKey: "envelope.occasionStore.winnerMerge",
    };
}
