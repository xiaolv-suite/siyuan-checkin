import {t} from "../i18n";
import {resolvePortalRoot} from "./core/lv-window-bus";
import {dateKey} from "../model";
import {projectReminderCenter, type ReminderUserAction} from "../reminders";
import type {CheckinStore} from "../types";
import type {OccasionStore} from "../occasions";
import {buildReminderDigest, isBannerCoveredReminder} from "../features/reminder-digest";
import {isWithinQuietHours, type DailyReminderPreference, type ReminderQuietHours} from "../features/reminder-preferences";
import {deserializeReminderDeliveryState, dueReminderDeliverySlots, markReminderDelivered, muteReminderDeliveryToday, unmuteReminderDeliveryToday, emptyReminderDeliveryState, buildReminderPlanPreview, type ReminderDeliveryState, type ReminderPlanPreview} from "../features/reminder-delivery";
import { showMessage } from "./notice";
import {lvNotify, type CardNoticeOptions} from "./lv-notice-kit";

export const REMINDER_DELIVERY_STORAGE_NAME = "checkin-reminder-delivery";

export interface ReminderDeliveryHost {
    disposed: boolean;
    disposing: boolean;
    storageReady: boolean;
    store: CheckinStore;
    occasionStore: OccasionStore;
    reminderUserActions: ReminderUserAction[];
    occasionRemindOnce: boolean;
    dailyReminder: DailyReminderPreference;
    reminderQuietHours: ReminderQuietHours;
    palette: string;
    reducedMotion: boolean;
    dockElement?: HTMLElement;
    tabElement?: HTMLElement;
    quickDialogElement?: HTMLElement;
    /** 当前交互表面；仅用于在移动端选择提醒的挂载位置。 */
    activeRoot?: HTMLElement;
    /** T-W4-06：可选 IANA 时区；缺省或非法时 fail-closed 回落宿主本地日期与挂钟分钟。 */
    timeZone?: string;
    withStorageLock<T>(operation: () => Promise<T>): Promise<T>;
    loadData(name: string): Promise<unknown>;
    saveData(name: string, value: unknown): Promise<unknown>;
    resolvedAppearance(): "light" | "dark";
    openQuickDialog(): void;
    showSummary(root?: HTMLElement): void;
    showReminderCenter?(root: HTMLElement): void;
    render(): void;
}

interface ReminderRuntime {
    state?: ReminderDeliveryState;
    retryAt: number;
    failureDate?: string;
    failures: number;
    announcer?: HTMLElement;
    priorityDigest?: string;
    noticeCardId?: string;
    noticeCardDate?: string;
    inlineDigest?: {date: string; title: string; body: string; overdue: boolean};
    inlineDigestElement?: HTMLElement;
}

const runtimes = new WeakMap<object, ReminderRuntime>();

function resolveReminderLocalClock(now: Date, rawTimeZone?: string): {today: string; minutesOfDay: number} {
    const fallback = () => ({today: dateKey(now), minutesOfDay: now.getHours() * 60 + now.getMinutes()});
    const timeZone = typeof rawTimeZone === "string" ? rawTimeZone.trim() : "";
    if (!timeZone) return fallback();
    try {
        const parts = new Intl.DateTimeFormat("en-CA", {
            timeZone,
            year: "numeric",
            month: "2-digit",
            day: "2-digit",
            hour: "2-digit",
            minute: "2-digit",
            hourCycle: "h23",
        }).formatToParts(now);
        const lookup = (type: string): number => {
            const found = parts.find((part) => part.type === type);
            return found ? Number(found.value) : Number.NaN;
        };
        const year = lookup("year");
        const month = lookup("month");
        const day = lookup("day");
        const rawHour = lookup("hour");
        const hour = rawHour === 24 ? 0 : rawHour;
        const minute = lookup("minute");
        if (!Number.isInteger(year) || year <= 0
            || !Number.isInteger(month) || month < 1 || month > 12
            || !Number.isInteger(day) || day < 1 || day > 31
            || !Number.isInteger(hour) || hour < 0 || hour > 23
            || !Number.isInteger(minute) || minute < 0 || minute > 59) {
            return fallback();
        }
        const today = `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
        return {today, minutesOfDay: hour * 60 + minute};
    } catch {
        /* 非法时区 fail-closed 回落到宿主本地日期与挂钟分钟，不抛异常打断提醒调度。 */
        return fallback();
    }
}

function runtimeFor(host: object): ReminderRuntime {
    let runtime = runtimes.get(host);
    if (!runtime) {
        runtime = {retryAt: 0, failures: 0};
        runtimes.set(host, runtime);
    }
    return runtime;
}

function clearInlineDigest(host: object): void {
    const runtime = runtimeFor(host);
    runtime.inlineDigest = undefined;
    runtime.inlineDigestElement?.remove();
    runtime.inlineDigestElement = undefined;
}

function closeReminderNotice(host: object): void {
    const runtime = runtimeFor(host);
    clearInlineDigest(host);
    const id = runtime.noticeCardId;
    runtime.noticeCardId = undefined;
    runtime.noticeCardDate = undefined;
    if (id) lvNotify.dismiss(id);
}

export function stopReminderDeliveryFor(host: object): void {
    closeReminderNotice(host);
    const runtime = runtimeFor(host);
    runtime.announcer?.remove();
    runtimes.delete(host);
}

function isNarrowReminderViewport(): boolean {
    if (typeof window === "undefined") return false;
    try {
        if (typeof window.matchMedia === "function" && window.matchMedia("(max-width: 640px)").matches) return true;
    } catch { /* ignore */ }
    return Number(window.innerWidth) > 0 && Number(window.innerWidth) <= 640;
}

/** 编辑器页有独立滚动表单与绝对定位底栏；摘要改在今日页内嵌，避免挤占窄屏编辑区把题型 radio 推到操作栏下。 */
function isEditorSurfaceForInlineDigest(target: HTMLElement, layout: HTMLElement): boolean {
    const hasEditorClass = (node: unknown): boolean => {
        if (!node || typeof node !== "object") return false;
        const element = node as {className?: unknown; classList?: {contains?: (name: string) => boolean}; closest?: (selector: string) => unknown};
        try {
            if (typeof element.closest === "function" && element.closest(".lc-checkin--editor")) return true;
        } catch { /* ignore non-DOM */ }
        if (typeof element.classList?.contains === "function" && element.classList.contains("lc-checkin--editor")) return true;
        return /(?:^|\s)lc-checkin--editor(?:\s|$)/.test(String(element.className ?? ""));
    };
    if (hasEditorClass(layout) || hasEditorClass(target)) return true;
    try {
        if (typeof target.querySelector === "function" && target.querySelector(".lc-checkin--editor")) return true;
    } catch { /* ignore */ }
    const parent = (layout as unknown as {parentElement?: unknown; parent?: unknown}).parentElement
        ?? (layout as unknown as {parent?: unknown}).parent;
    return hasEditorClass(parent);
}

/** 窄屏会话内嵌摘要：置于当前页面布局流顶部，不压住顶栏/概览/编辑器输入。 */
export function syncInlineDailyDigestFor(host: ReminderDeliveryHost, root?: HTMLElement | null, now = new Date()): void {
    const runtime = runtimeFor(host);
    const target = root || host.activeRoot;
    if (!target || target.isConnected === false) return;
    const container = (typeof target.querySelector === "function" ? target.querySelector<HTMLElement>(".lc-checkin__layout") : null) || target;
    const existing = typeof container.querySelector === "function" ? container.querySelector<HTMLElement>("[data-daily-digest-inline]") : null;
    const digest = runtime.inlineDigest;
    if (isEditorSurfaceForInlineDigest(target, container)) {
        existing?.remove();
        runtime.inlineDigestElement?.remove?.();
        runtime.inlineDigestElement = undefined;
        return;
    }
    if (!digest) {
        existing?.remove();
        runtime.inlineDigestElement = undefined;
        return;
    }
    if (digest.date !== resolveReminderLocalClock(now, host.timeZone).today) {
        clearInlineDigest(host);
        existing?.remove();
        return;
    }
    existing?.remove();
    const previousDigestElement = runtime.inlineDigestElement;
    if (previousDigestElement && previousDigestElement !== existing) previousDigestElement.remove?.();
    runtime.inlineDigestElement = undefined;
    if (typeof document === "undefined" || !document.createElement) return;
    const section = document.createElement("section");
    section.className = `lc-checkin__digest-inline${digest.overdue ? " is-overdue" : ""}`;
    section.dataset.dailyDigestInline = "1";
    section.setAttribute("role", "status");
    section.setAttribute("aria-live", "polite");
    section.setAttribute("aria-atomic", "true");
    section.setAttribute("aria-label", t("today.priorityTitle"));
    const head = document.createElement("div");
    head.className = "lc-checkin__digest-inline-head";
    const title = document.createElement("strong");
    title.className = "lc-checkin__digest-inline-title";
    title.textContent = digest.title;
    const close = document.createElement("button");
    close.type = "button";
    close.className = "lc-checkin__digest-inline-close";
    close.dataset.digestDismiss = "1";
    close.setAttribute("aria-label", t("common.close"));
    close.textContent = "×";
    close.addEventListener("click", () => clearInlineDigest(host));
    head.append(title, close);
    const body = document.createElement("p");
    body.className = "lc-checkin__digest-inline-body";
    body.textContent = digest.body;
    const actions = document.createElement("div");
    actions.className = "lc-checkin__digest-inline-actions";
    const open = document.createElement("button");
    open.type = "button";
    open.className = "lc-checkin__digest-inline-open";
    open.dataset.digestOpen = "1";
    open.textContent = t("today.priorityViewAll");
    open.addEventListener("click", () => openReminderCenterFor(host, target));
    actions.appendChild(open);
    section.append(head, body, actions);
    if (typeof container.insertBefore === "function") container.insertBefore(section, container.firstChild);
    else container.appendChild(section);
    runtime.inlineDigestElement = section;
}

export function syncPriorityReminderAnnouncementFor(host: ReminderDeliveryHost, root?: HTMLElement, now = new Date()): void {
    if (host.disposed || host.disposing) return;
    const runtime = runtimeFor(host);
    if (!runtime.announcer) {
        const portalRoot = resolvePortalRoot(root ?? host.dockElement ?? host.tabElement ?? host.quickDialogElement);
        const ownerDoc = portalRoot.ownerDocument ?? document;
        runtime.announcer = ownerDoc.createElement("div");
        runtime.announcer.className = "lc-checkin__reminder-announcer";
        runtime.announcer.setAttribute("role", "status");
        runtime.announcer.setAttribute("aria-live", "polite");
        runtime.announcer.setAttribute("aria-atomic", "true");
        portalRoot.appendChild(runtime.announcer);
    }
    const {today, minutesOfDay} = resolveReminderLocalClock(now, host.timeZone);
    if (!host.dailyReminder.enabled || runtime.state?.mutedDates.includes(today)
        || isWithinQuietHours(minutesOfDay, host.reminderQuietHours)) closeReminderNotice(host);
    const surfaces = root ? [root] : [host.dockElement, host.tabElement, host.quickDialogElement];
    const card = surfaces.filter((surface) => surface?.isConnected).map((surface) => surface?.querySelector<HTMLElement>("[data-priority-reminder]")).find(Boolean);
    if (!runtime.state || !card) return;
    const digest = card.dataset.priorityDigest;
    if (!digest || runtime.priorityDigest === digest) return;
    runtime.priorityDigest = digest;
    if (runtime.noticeCardId || !shouldAnnouncePriorityRemindersFor(host, now)) return;
    runtime.announcer.textContent = card.dataset.priorityAnnouncement ?? "";
}

export function shouldAnnouncePriorityRemindersFor(host: Pick<ReminderDeliveryHost, "dailyReminder" | "reminderQuietHours" | "timeZone">, now = new Date()): boolean {
    const runtime = runtimeFor(host);
    const {today, minutesOfDay} = resolveReminderLocalClock(now, host.timeZone);
    return Boolean(runtime.state && host.dailyReminder.enabled && !runtime.state.mutedDates.includes(today)
        && !isWithinQuietHours(minutesOfDay, host.reminderQuietHours));
}

async function readReminderDeliveryState(host: ReminderDeliveryHost, now: Date): Promise<ReminderDeliveryState> {
    const {today} = resolveReminderLocalClock(now, host.timeZone);
    const state = deserializeReminderDeliveryState(await host.loadData(REMINDER_DELIVERY_STORAGE_NAME), today);
    if (!state) throw new Error("Invalid reminder delivery state");
    runtimeFor(host).state = state;
    return state;
}

export async function refreshReminderDeliveryStateFor(host: ReminderDeliveryHost, now = new Date()): Promise<void> {
    if (host.disposed || host.disposing || !host.storageReady) return;
    try {
        const previous = shouldAnnouncePriorityRemindersFor(host, now);
        const state = await readReminderDeliveryState(host, now);
        /* 读取可能跨过切页/卸载；迟到状态不能复活 runtime、关闭新提示或触发 detached render。 */
        if (host.disposed || host.disposing || !host.storageReady) return;
        const {today} = resolveReminderLocalClock(now, host.timeZone);
        if (state.mutedDates.includes(today) || !host.dailyReminder.enabled) closeReminderNotice(host);
        if (previous !== shouldAnnouncePriorityRemindersFor(host, now) && !host.disposed && !host.disposing) host.render();
        syncPriorityReminderAnnouncementFor(host, undefined, now);
    } catch {
        runtimeFor(host).state = undefined;
    }
}

function recordDeliveryFailure(host: ReminderDeliveryHost, now: Date): void {
    const runtime = runtimeFor(host);
    const {today} = resolveReminderLocalClock(now, host.timeZone);
    if (runtime.failureDate !== today) runtime.failures = 0;
    runtime.failureDate = today;
    runtime.failures += 1;
    runtime.retryAt = now.getTime() + [60000, 300000, 900000][Math.min(runtime.failures - 1, 2)];
    if (runtime.failures === 1 && !host.disposed && !host.disposing) showMessage(t("reminder.deliveryFailed"));
}

export function openReminderCenterFor(host: Pick<ReminderDeliveryHost, "openQuickDialog" | "showSummary" | "showReminderCenter" | "dockElement" | "tabElement" | "quickDialogElement">, root?: HTMLElement): void {
    /* A reminder action can outlive the surface that rendered it (for example,
       a quick dialog is closed while the notice remains mounted).  Do not send
       navigation into that detached tree; prefer a currently connected surface
       so the center is visible after the action completes. */
    let target = (root?.isConnected ? root : undefined)
        ?? [host.quickDialogElement, host.tabElement, host.dockElement].find((surface) => surface?.isConnected);
    if (!target) {
        host.openQuickDialog();
        target = host.quickDialogElement;
    }
    if (target && host.showReminderCenter) host.showReminderCenter(target);
    else host.showSummary(target);
    const center = target?.querySelector<HTMLElement>(".lc-checkin__reminder-center");
    const title = center?.querySelector<HTMLElement>("h2");
    center?.scrollIntoView({block: "start"});
    title?.setAttribute("tabindex", "-1");
    title?.focus({preventScroll: true});
}

export async function muteDailyReminderTodayFor(host: ReminderDeliveryHost, now = new Date()): Promise<boolean> {
    if (host.disposed || host.disposing || !host.storageReady) return false;
    try {
        await host.withStorageLock(async () => {
            if (host.disposed || host.disposing) throw new Error("Reminder host closed");
            const state = await readReminderDeliveryState(host, now);
            const next = muteReminderDeliveryToday(state, resolveReminderLocalClock(now, host.timeZone).today);
            await host.saveData(REMINDER_DELIVERY_STORAGE_NAME, JSON.stringify(next));
            runtimeFor(host).state = next;
        });
        closeReminderNotice(host);
        lvNotify.muteToday("daily-reminder");
        if (!host.disposed && !host.disposing) {
            host.render();
            showMessage(t("reminder.mutedToday"));
        }
        return true;
    } catch { return false; }
}

/** T-1662：恢复今日提醒调度（移除今日静音标记，使未投递槽位与启动提醒恢复可用）。 */
export async function unmuteDailyReminderTodayFor(host: ReminderDeliveryHost, now = new Date()): Promise<boolean> {
    if (host.disposed || host.disposing || !host.storageReady) return false;
    try {
        await host.withStorageLock(async () => {
            if (host.disposed || host.disposing) throw new Error("Reminder host closed");
            const state = await readReminderDeliveryState(host, now);
            const next = unmuteReminderDeliveryToday(state, resolveReminderLocalClock(now, host.timeZone).today);
            await host.saveData(REMINDER_DELIVERY_STORAGE_NAME, JSON.stringify(next));
            runtimeFor(host).state = next;
        });
        lvNotify.clearCategoryMute?.("daily-reminder");
        if (!host.disposed && !host.disposing) {
            host.render();
            showMessage(t("reminder.unmutedToday"));
        }
        return true;
    } catch { return false; }
}

/** T-1662：查询今日是否处于静音状态（供设置页展示与恢复交互）。 */
export function isDailyReminderMutedTodayFor(host: ReminderDeliveryHost, now = new Date()): boolean {
    const runtime = runtimeFor(host);
    const storeMuted = Boolean(runtime.state?.mutedDates.includes(resolveReminderLocalClock(now, host.timeZone).today));
    const lvMuted = lvNotify.isMutedToday("daily-reminder");
    return storeMuted || lvMuted;
}

/** T-1662：计算每日提醒计划预览（包含各槽位到期/投递/静音/安静时段状态与下一次触发预计）。 */
export function getDailyReminderPlanPreviewFor(host: ReminderDeliveryHost, now = new Date()): ReminderPlanPreview {
    const runtime = runtimeFor(host);
    const state = runtime.state ?? emptyReminderDeliveryState();
    const {today, minutesOfDay} = resolveReminderLocalClock(now, host.timeZone);
    return buildReminderPlanPreview(
        state,
        today,
        minutesOfDay,
        host.dailyReminder,
        host.reminderQuietHours,
    );
}

export async function maybeSendDailyReminderFor(host: ReminderDeliveryHost, trigger: "launch" | "slot" = "launch", now = new Date()): Promise<void> {
    if (host.disposed || host.disposing || !host.storageReady) return;
    const {today, minutesOfDay: nowMinutes} = resolveReminderLocalClock(now, host.timeZone);
    if (!host.dailyReminder.enabled || isWithinQuietHours(nowMinutes, host.reminderQuietHours)) {
        closeReminderNotice(host);
        return;
    }
    if (lvNotify.isMutedToday("daily-reminder") || lvNotify.isCategoryMuted?.("daily-reminder") || lvNotify.isCategorySnoozed?.("daily-reminder")) {
        closeReminderNotice(host);
        return;
    }
    const runtime = runtimeFor(host);
    if (runtime.failureDate !== today) runtime.retryAt = 0;
    if (runtime.noticeCardDate && runtime.noticeCardDate !== today) closeReminderNotice(host);
    if (now.getTime() < runtime.retryAt) return;
    /* A-CK-05：已知今日所有到期槽位均已投递（含空摘要）时不再每分钟进锁读盘。 */
    if (runtime.state && !dueReminderDeliverySlots(runtime.state, today, nowMinutes, host.dailyReminder).length) return;
    try {
        await host.withStorageLock(async () => {
            if (host.disposed || host.disposing || !host.dailyReminder.enabled) return;
            const state = await readReminderDeliveryState(host, now);
            if (host.disposed || host.disposing || !host.storageReady) return;
            if (state.mutedDates.includes(today) || lvNotify.isMutedToday("daily-reminder") || lvNotify.isCategoryMuted?.("daily-reminder") || lvNotify.isCategorySnoozed?.("daily-reminder")) {
                closeReminderNotice(host);
                return;
            }
            const slots = dueReminderDeliverySlots(state, today, nowMinutes, host.dailyReminder);
            if (!slots.length) return;
            const entries = projectReminderCenter(host.store, host.occasionStore, now, host.reminderUserActions, {advanceOnce: host.occasionRemindOnce, timeZone: host.timeZone});
            const actionable = entries.filter((entry) => entry.status === "overdue" || (entry.status === "today" && !isBannerCoveredReminder(entry, today)));
            const digest = buildReminderDigest(actionable, {today});
            const next = markReminderDelivered(state, today, slots);
            await host.saveData(REMINDER_DELIVERY_STORAGE_NAME, JSON.stringify(next));
            runtime.state = next;
            runtime.failures = 0;
            runtime.retryAt = 0;
            if (!digest.total) return;
            const formatNames = (segment: {names: string[]; overflow: number}) => {
                const names = segment.names.join(t("msg.reminderDigestNameJoin"));
                const summaryText = segment.overflow
                    ? `${t("msg.reminderDigestIncluding")}${names}${t("msg.reminderDigestOverflow")}`
                    : names;
                return t("msg.reminderDigestNames", {names: summaryText});
            };
            const body = [
                digest.today ? t("msg.reminderDigestToday", {count: digest.today.count, names: formatNames(digest.today)}) : "",
                digest.overdue ? t("msg.reminderDigestOverdue", {count: digest.overdue.count, names: formatNames(digest.overdue)}) : "",
            ].filter(Boolean).join(t("msg.reminderDigestJoin"));
            try {
                if (host.disposed || host.disposing) throw new Error("Reminder host closed");
                closeReminderNotice(host);
                const isOverdue = Boolean(digest.overdue && digest.overdue.count > 0);
                const titleText = isOverdue ? t("today.overdueReminderTitle") : t("today.priorityTitle");
                const messageText = t("msg.dailyReminder", {body});
                if (isNarrowReminderViewport()) {
                    runtime.inlineDigest = {date: today, title: titleText, body: messageText, overdue: isOverdue};
                    runtime.noticeCardId = undefined;
                    runtime.noticeCardDate = today;
                    syncInlineDailyDigestFor(host, undefined, now);
                    return;
                }
                const cardOptions: CardNoticeOptions & {allowMute?: boolean; startupDigest?: boolean} = {
                    source: t("dock.title"),
                    category: "daily-reminder",
                    title: titleText,
                    message: messageText,
                    level: isOverdue ? "warn" : "info",
                    duration: isOverdue ? 15000 : 10000,
                    firstRun: true,
                    allowMute: true,
                    startupDigest: true,
                    actions: [
                        {
                            label: t("today.priorityViewAll"),
                            primary: true,
                            onClick: () => {
                                closeReminderNotice(host);
                                openReminderCenterFor(host);
                            },
                        },
                    ],
                    onDismiss: () => {
                        runtime.noticeCardId = undefined;
                        runtime.noticeCardDate = undefined;
                    },
                };
                const cardId = lvNotify.card(cardOptions);
                if (!cardId) throw new Error("Reminder card mount rejected");
                runtime.noticeCardId = cardId;
                runtime.noticeCardDate = today;
            } catch (error) {
                /* 身份已先写入；挂载失败时必须回滚，否则下一次启动会误以为提醒已经展示。即使宿主刚卸载，也保留这次持久化修复。 */
                if (!host.storageReady) return;
                await host.saveData(REMINDER_DELIVERY_STORAGE_NAME, JSON.stringify(state));
                runtime.state = state;
                throw error;
            }
        });
        syncPriorityReminderAnnouncementFor(host, undefined, now);
    } catch { recordDeliveryFailure(host, now); }
}
