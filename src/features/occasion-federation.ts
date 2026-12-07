/* 只读跨插件联邦聚合（小驴人脉生日 + 小驴管家近期到期）。
   原则：
   1. 零静态拷贝：不把人脉或管家数据写进 checkin-occasions；
   2. 统一透传农历与闰月（isLunar / lunarLeap）；
   3. 完成生日祝贺时自动向小驴人脉发送幂等已问候回执并广播防重事件，绝不重复弹窗轰炸。 */

import {daysBetweenHalfOpen} from "../date-keys";
import type {ContactsBridgeApi, ContactsPerson, HomeBridgeApi} from "../ecosystem-bridge-kit";
import {getOccurrenceDate, isOccasionCompleted, type Occasion} from "../occasions";

export interface FederatedContactPerson extends ContactsPerson {
    birthday?: string;
    isLunar?: boolean;
    lunarLeap?: boolean;
}

export interface FederatedHomeReminder {
    id: string;
    title: string;
    dueDate: string;
    daysLeft: number;
    level: string;
    moduleId: string;
    kind?: string;
    lunar?: boolean;
    memberId?: string;
}

export interface FederatedContactAnniversary {
    id: string;
    personDocId: string;
    personName: string;
    title: string;
    category?: string;
    nextDateKey: string;
    daysUntil: number;
    isLunar?: boolean;
    lunarLeap?: boolean;
    remindOffsets?: number[];
    muted?: boolean;
}

export interface FederatedHomeBridge extends HomeBridgeApi {
    getReminders?(): readonly FederatedHomeReminder[];
    openModule?(moduleId: string): boolean;
}

export interface FederatedOccasionEntry {
    id: string;
    source: "contacts" | "home" | "contacts-anniversary";
    name: string;
    icon: string;
    occurrenceDate: string;
    daysUntil: number;
    isLunar?: boolean;
    lunarLeap?: boolean;
    personDocId?: string;
    homeReminderId?: string;
    homeModuleId?: string;
    greeted?: boolean;
    externalRef?: string;
    remindOffsets?: number[];
    kind?: string;
    memberId?: string;
}

export interface CollectFederationOptions {
    todayKey: string;
    windowDays?: number;
    localOccasions?: readonly Occasion[];
    greetedKeys?: ReadonlySet<string>;
    contactsPeople?: readonly FederatedContactPerson[];
    contactAnniversaries?: readonly FederatedContactAnniversary[];
    homeReminders?: readonly FederatedHomeReminder[];
    homeSummary?: {overdue: number; soon: number; today: number};
}

export function federatedBirthdayGreetKey(personDocId: string, occurrenceDate: string): string {
    return `contacts:${personDocId}:${occurrenceDate}`;
}

function normalizeAnchorBirthday(raw: unknown): string | undefined {
    if (typeof raw !== "string") return undefined;
    const trimmed = raw.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
    if (/^\d{2}-\d{2}$/.test(trimmed)) return `2000-${trimmed}`;
    return undefined;
}

export function buildFederatedEntries(options: CollectFederationOptions): FederatedOccasionEntry[] {
    const windowDays = Math.max(0, Math.min(30, options.windowDays ?? 3));
    const localOccasions = options.localOccasions || [];
    const greetedKeys = options.greetedKeys || new Set<string>();
    const entries: FederatedOccasionEntry[] = [];

    const localContactIds = new Set<string>();
    const localBirthdaySignatures = new Set<string>();
    for (const occ of localOccasions) {
        if (occ.contextBlockId) localContactIds.add(occ.contextBlockId);
        if (occ.kind === "birthday") {
            const next = getOccurrenceDate(occ, options.todayKey);
            if (next) localBirthdaySignatures.add(`${occ.name.replace(/的生日$/, "")}::${next}`);
        }
    }

    for (const person of options.contactsPeople || []) {
        if (!person?.docId || !person?.name) continue;
        if (localContactIds.has(person.docId)) continue;
        const anchorDate = normalizeAnchorBirthday(person.birthday);
        if (!anchorDate) continue;
        const virtualOccasion: Occasion = {
            id: `fed-contact-${person.docId}`,
            name: `${person.name}的生日`,
            kind: "birthday",
            category: "birthday",
            date: anchorDate,
            recurrence: "annual",
            calendar: person.isLunar ? "lunar" : "solar",
            lunarLeap: Boolean(person.isLunar && person.lunarLeap),
            remindBeforeDays: windowDays,
            note: "",
            enabled: true,
            completedDates: [],
            contextBlockId: person.docId,
            createdAt: "",
            updatedAt: "",
        };
        const occurrenceDate = getOccurrenceDate(virtualOccasion, options.todayKey);
        if (!occurrenceDate) continue;
        const daysUntil = daysBetweenHalfOpen(options.todayKey, occurrenceDate);
        if (daysUntil === undefined || daysUntil < 0 || daysUntil > windowDays) continue;
        if (localBirthdaySignatures.has(`${person.name}::${occurrenceDate}`)) continue;
        const greetKey = federatedBirthdayGreetKey(person.docId, occurrenceDate);
        const greeted = greetedKeys.has(greetKey) || isOccasionCompleted(virtualOccasion, occurrenceDate);
        entries.push({
            id: `contacts:${person.docId}`,
            source: "contacts",
            name: `${person.name}的生日`,
            icon: "🎂",
            occurrenceDate,
            daysUntil,
            isLunar: Boolean(person.isLunar),
            lunarLeap: Boolean(person.isLunar && person.lunarLeap),
            personDocId: person.docId,
            greeted,
        });
    }

    for (const anniversary of options.contactAnniversaries || []) {
        if (!anniversary || anniversary.muted === true) continue;
        if (!anniversary.id || !anniversary.nextDateKey || !anniversary.title) continue;
        const daysUntil = Number.isFinite(Number(anniversary.daysUntil))
            ? Math.trunc(Number(anniversary.daysUntil))
            : daysBetweenHalfOpen(options.todayKey, anniversary.nextDateKey);
        if (daysUntil === undefined || daysUntil < 0 || daysUntil > windowDays) continue;
        entries.push({
            id: `contacts-anniversary:${anniversary.id}`,
            source: "contacts-anniversary",
            name: anniversary.title,
            icon: "💍",
            occurrenceDate: anniversary.nextDateKey,
            daysUntil,
            isLunar: anniversary.isLunar === true,
            lunarLeap: anniversary.lunarLeap === true,
            personDocId: anniversary.personDocId,
            ...(anniversary.remindOffsets?.length ? {remindOffsets: [...anniversary.remindOffsets]} : {}),
            externalRef: anniversary.id,
        });
    }

    const reminders = options.homeReminders || [];
    if (reminders.length > 0) {
        for (const rem of reminders) {
            if (!rem || typeof rem.daysLeft !== "number" || rem.daysLeft > windowDays || rem.daysLeft < 0) continue;
            entries.push({
                id: `home:${rem.id || rem.title}`,
                source: "home",
                name: rem.title,
                icon: "🏠",
                occurrenceDate: rem.dueDate || options.todayKey,
                daysUntil: rem.daysLeft,
                homeReminderId: rem.id,
                homeModuleId: rem.moduleId,
                ...(rem.lunar ? {isLunar: true} : {}),
                ...(rem.kind ? {kind: rem.kind} : {}),
                ...(rem.memberId ? {memberId: rem.memberId} : {}),
            });
        }
    } else if (options.homeSummary && options.homeSummary.today > 0) {
        entries.push({
            id: `home:summary:${options.todayKey}`,
            source: "home",
            name: `小驴管家今日到期 ${options.homeSummary.today} 项`,
            icon: "🏠",
            occurrenceDate: options.todayKey,
            daysUntil: 0,
        });
    }

    return entries.sort((a, b) => a.daysUntil - b.daysUntil || a.name.localeCompare(b.name, "zh-CN"));
}

export async function fetchContactsForFederation(contacts?: ContactsBridgeApi): Promise<FederatedContactPerson[]> {
    if (!contacts || typeof contacts.searchPeople !== "function") return [];
    try {
        const people = await contacts.searchPeople("");
        if (!Array.isArray(people) || !people.length) return [];
        const enriched: FederatedContactPerson[] = [];
        for (const person of people.slice(0, 120)) {
            const raw = person as FederatedContactPerson;
            if (raw.birthday) {
                enriched.push(raw);
                continue;
            }
            if (typeof contacts.getPerson === "function") {
                try {
                    const full = await contacts.getPerson(person.docId);
                    if (full) {
                        enriched.push(full as FederatedContactPerson);
                        continue;
                    }
                } catch {
                    // 单条读取失败降级
                }
            }
            enriched.push(raw);
        }
        return enriched;
    } catch {
        return [];
    }
}

export async function fetchContactsAnniversariesForFederation(
    contacts?: ContactsBridgeApi,
    days = 30,
): Promise<FederatedContactAnniversary[]> {
    if (!contacts || typeof contacts.getUpcomingAnniversaries !== "function") return [];
    try {
        const list = await contacts.getUpcomingAnniversaries(Math.max(1, Math.min(90, Math.trunc(days))));
        if (!Array.isArray(list)) return [];
        return list
            .filter((item): item is FederatedContactAnniversary => Boolean(item && item.id && item.title && item.nextDateKey))
            .slice(0, 200)
            .map((item) => ({
                ...item,
                ...(Array.isArray(item.remindOffsets)
                    ? {remindOffsets: [...item.remindOffsets].map((value) => Math.trunc(Number(value))).filter((value) => Number.isFinite(value) && value >= 0 && value <= 365)}
                    : {}),
            }));
    } catch {
        return [];
    }
}

export function readHomeRemindersForFederation(home?: FederatedHomeBridge): {
    reminders: FederatedHomeReminder[];
    summary?: {overdue: number; soon: number; today: number};
} {
    if (!home) return {reminders: []};
    try {
        if (typeof home.getReminders === "function") {
            const list = home.getReminders();
            if (Array.isArray(list) && list.length > 0) {
                return {reminders: list};
            }
        }
        if (typeof home.summary === "function") {
            const summary = home.summary();
            if (summary && typeof summary.today === "number") {
                return {reminders: [], summary};
            }
        }
    } catch {
        // 降级
    }
    return {reminders: []};
}

export async function sendContactsBirthdayGreetedReceipt(
    contacts: ContactsBridgeApi | undefined,
    personDocId: string,
    personName: string,
    occurrenceDate: string,
    emitEvent?: (detail: {source: "siyuan-checkin"; personDocId: string; personName: string; occurrenceDate: string; at: string}) => void,
): Promise<boolean> {
    if (!personDocId || !occurrenceDate) return false;
    let sent = false;
    if (contacts && typeof contacts.recordInteraction === "function") {
        try {
            const ref = `checkin-birthday-greeted:${personDocId}:${occurrenceDate}`;
            const res = await contacts.recordInteraction([personDocId], {
                ref,
                date: occurrenceDate,
                note: `[小驴打卡] 已发送生日祝贺：${personName}`,
            });
            sent = Boolean(res && (res.recorded > 0 || res.applied > 0 || res.skipped > 0));
        } catch {
            // 降级
        }
    }
    try {
        emitEvent?.({
            source: "siyuan-checkin",
            personDocId,
            personName,
            occurrenceDate,
            at: new Date().toISOString(),
        });
    } catch {
        // ignore
    }
    return sent;
}
