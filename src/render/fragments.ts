/* 回顾页碎片渲染：近期事项 / 打卡日志。
   从 index.ts 类方法外置；依赖以显式参数传入，无插件实例状态。 */
import {t, getPluginLocale} from "../i18n";
import {templateName} from "../catalog";
import {SAMPLE_HABITS} from "../features/sample-habits";
import {daysBetweenHalfOpen, formatDateKey} from "../date-keys";
import {buildTodayDashboard, type TodayDashboard} from "../features/today-dashboard";
import {buildTodayItemFact} from "../features/today-fact";
import {summarizeTodayProgress} from "../features/today-progress";
import {abstinenceMilestones} from "../features/pace-projection";
import {dateKey, evaluateItemRule, findActiveGlobalFreezePeriod, getEventById, getEventDateKey, getEventsForDay, getItemDirectionForDate, getItemRevisionForDate, getProgress, getSkipDatesForItem, isComplete, isDateInFreezePeriods, isItemAvailableOnDate, isScheduledToday, isSkipEvent, sortCheckinItems} from "../model";
import {currentCalendarDate, escapeHtml, formatHistoryDate, formatNumber, formatSkipNoteDisplay, parseLocalDateKey, renderIconMarkup, getRecordStep, formatScheduleLabel, safeAttachmentUrl} from "../shared";
import {describeOccasionMilestone, getOccurrenceDate, getVisibleOccasions, isOccasionCompleted, nextOccasionMilestones} from "../occasions";
import {buildThisDayHistory} from "../features/this-day-history";
import {buildWeekLoadPreview} from "../features/week-load";
import {collectOffScheduleItems, type OffScheduleEntry} from "../features/off-schedule";
import {buildRecordDetails} from "../features/record-details";
import {computeHabitResilience, getMonthlyStreakFreezeCount, MONTHLY_STREAK_FREEZE_LIMIT} from "../features/habit-resilience";
import {uiIcon} from "../ui/icons";
import {getRecordStepInputStep} from "../record-step";
import {KIND_LABELS, PRIORITY_LABELS, SORT_LABELS, TIME_SLOT_LABELS} from "../ui/labels";
import {selectPriorityReminders} from "../features/priority-reminder";
import {isBannerCoveredReminder} from "../features/reminder-digest";
import {buildRecordTrust} from "../features/record-trust";
import {buildCheckinLogHierarchy, type CheckinLogDay} from "../features/checkin-log-hierarchy";
import {projectReminderCenter, type ReminderUserAction} from "../reminders";
import {applyQuickEntryCancellations, parseQuickEntryText, resolveQuickEntryRecordTarget, type QuickEntryParseResult} from "../features/quick-entry-nlp";
import {buildLifelogTimeline, renderLifelogTextWithTags} from "../features/lifelog-timeline";
import type {TodayGroupMode} from "../view-preferences";
import type {CheckinEvent, CheckinItem, CheckinItemSortMode, CheckinPriority, CheckinStore, CheckinTimeSlot} from "../types";
import type {OccasionStore} from "../occasions";
import type {FederatedOccasionEntry} from "../features/occasion-federation";
import {evaluateTieredMilestone} from "../analytics";
import {lvActivity, type LvActivityRecord} from "./lv-notice-kit";
import {DOCK_TOMATO_ADAPTER_ID} from "../integrations";
import {renderDailyNoteEntry} from "./daily-note-entry";

export interface TodayItemContext {
    store: CheckinStore;
    currentStreaks: Map<string, number>;
    bulkMode: boolean;
    bulkSelected: Set<string>;
    todaySortMode: CheckinItemSortMode;
    focusTimerItemId?: string;
    activeFocusItemId?: string;
    activeFocusAdapterId?: string;
    /** T-1455：展开中的精确录入面板（itemId 列表；会话态，随重渲染保持）。 */
    expandedExactEntries?: readonly string[];
    pendingAttachments?: ReadonlyMap<string, string>;
    /** 休假防断签冷冻期（Streak Freeze Periods）列表 */
    streakFreezePeriods?: ReadonlyArray<import("../model").StreakFreezePeriod>;
}

export interface TodayViewContext extends TodayItemContext {
    occasionStore: OccasionStore;
    todayGroupMode: TodayGroupMode;
    collapsedTodayGroups: Set<string>;
    completedCollapsed: boolean;
    pendingOnly: boolean;
    todayQuery: string;
    weekStripVisible: boolean;
    lastExportAt?: string;
    saveState: SaveState;
    /** T-1776：回执携带事件身份与来源——"查看此记录"按 eventId 行内展开事实详情。 */
    recentRecord?: RecentRecordView;
    celebration?: {message: string; itemName: string};
    supportsCustomTab: boolean;
    appearance: "light" | "dark";
    reducedMotion: boolean;
    /** 移动端视口标记：移动端隐藏 next-hero，禁用 foldPriorityIntoHero 确保优先提醒完整可见。 */
    isMobile?: boolean;
    bestStreakItem?: CheckinItem;
    bestStreakValue: number;
    reminderUserActions?: ReminderUserAction[];
    priorityReminderExpanded?: boolean;
    /** 专注提供方可用性（T-1420 行动台降级提示用）。 */
    focusAvailable?: boolean;
    /** T-1421 安静时段生效中：优先提醒条降级为页内安静呈现。 */
    reminderQuiet?: boolean;
    /** T-W4-06：可选 IANA 时区，透传给提醒中心投影与横幅覆盖判定。 */
    timeZone?: string;
    /** T-1424 用户已跳过新手引导：空态不再显示三步引导。 */
    firstSuccessSkipped?: boolean;
    /** T-1496：快速录入提示开关与当前会话内取消的解析片段。 */
    quickEntryNlp?: boolean;
    quickEntryCancelled?: readonly string[];
    todayLifelogFoldOpen?: boolean;
    ecosystemActivityOpen?: boolean;
    todayAiPolishedSummary?: string;
    /** 第 5 级本地规则离线草稿（仅展示，绝不写回数据） */
    todayAiPolishDraft?: string;
    todayAiPolishLoading?: boolean;
    todayAiPolishGuide?: string;
    aiDestinationLabel?: string;
    /** 连击救赎候选习惯项 (Streak Repair Flow) */
    streakRepairs?: import("../features/streak-repair").StreakRepairOpportunity[];
    /** T-2022：Task Horizon 今日待办同屏速览条目（已在宿主侧或渲染侧与镜像事项去重）。 */
    taskHorizonTodayTasks?: ReadonlyArray<{id: string; blockId: string; title: string; priority?: string; completionTime?: string; done?: boolean}>;
    taskHorizonAvailable?: boolean;
    /** 默认关闭 Task Horizon 今日页混排，仅用户显式开启时才在顶部混排。 */
    taskHorizonTodayMixed?: boolean;
    /** 只读跨插件联邦节点（人脉生日 / 管家到期），仅在 ≤3 天内轻量浮现。 */
    federatedOccasions?: ReadonlyArray<FederatedOccasionEntry>;
}

export type SaveState = "idle" | "saving" | "error";

export interface RecentRecordView {
    message: string;
    progress: number;
    target: number;
    unit: string;
    itemId?: string;
    /** R-18.5（D-263 收尾）：连击命中里程碑 → 庆祝升级（金标 + 加重弹跳，静态降级仍可辨）。 */
    milestone?: number;
    /** T-1776（D-345）：回执直达所写事实——事件 id 驱动"查看此记录"行内展开；
        来源非 manual 时标注徽章；撤销/详情都只作用于本回执对应事件。 */
    eventId?: string;
    /** CI-UX-08：批量回执包含的全部事件 id；一次撤销整批。 */
    eventIds?: string[];
    source?: CheckinEvent["source"];
    localDate?: string;
    lifelogSynced?: boolean;
}

export function renderRecentRecordView(record: RecentRecordView | undefined, event: CheckinEvent | undefined, reducedMotion: boolean): string {
    if (!record) return "";
    const sourceLabel = record.source && record.source !== "manual" ? `<em class="lc-checkin__milestone-tag">${escapeHtml(t(`source.${record.source}`) || record.source)}</em>` : "";
    const lifelogLabel = record.lifelogSynced ? `<em class="lc-checkin__milestone-tag">📓 ${escapeHtml(t("today.lifelogSyncedBadge"))}</em>` : "";
    let detailsPanel = "";
    let detailsToggle = "";
    if (record.eventId && event) {
        const details = buildRecordDetails(event, {});
        const detailRows = details.rows.map((row) => {
            const valueText = row.isKey ? escapeHtml(t(row.text, row.params)) : row.labelKey === "review.detailsRow.time" ? escapeHtml(new Date(row.text).toLocaleString(getPluginLocale(), {year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit"})) : escapeHtml(row.text);
            return `<div class="lc-checkin__record-details-row"><span>${escapeHtml(t(row.labelKey))}</span><span${row.unknown ? ' class="is-unknown"' : ""}>${valueText}</span></div>`;
        });
        if (record.lifelogSynced) {
            detailRows.push(`<div class="lc-checkin__record-details-row"><span>${escapeHtml(t("today.lifelogSyncStatusLabel"))}</span><span>${escapeHtml(t("today.lifelogSynced"))}</span></div>`);
        }
        detailsPanel = `<div class="lc-checkin__record-details" id="lc-record-details-${escapeHtml(record.eventId)}" data-record-details-panel="${escapeHtml(record.eventId)}" hidden role="group" aria-label="${escapeHtml(t("review.detailsPanelAria"))}">${detailRows.join("")}</div>`;
        detailsToggle = `<button type="button" class="lc-checkin__text-button" data-action="toggle-record-details" data-record-details-toggle="${escapeHtml(record.eventId)}" aria-expanded="false" aria-controls="lc-record-details-${escapeHtml(record.eventId)}">${t("today.viewRecord")}</button>`;
    }
    const targetItemId = record.itemId || event?.itemId || "";
    const undoLabel = (record.eventIds?.length ?? 0) > 1 ? `${t("today.undoRecord")} ×${record.eventIds!.length}` : t("today.undoRecord");
    const reflectionBtn = record.eventId
        ? `<button type="button" class="lc-checkin__text-button lc-checkin__reflection-btn" data-action="open-micro-reflection" data-event-id="${escapeHtml(record.eventId)}" data-reflection-item-id="${escapeHtml(targetItemId)}" title="${escapeHtml(t("today.microReflectionTitle"))}">💭 ${t("today.microReflectionBtn")}</button>`
        : "";
    return `<div class="lc-checkin__recent-record${record.milestone ? " is-milestone" : ""}" data-reduced-motion="${reducedMotion}" role="status" aria-live="polite" aria-atomic="true">
            <span><i>✓</i><strong>${escapeHtml(record.message)}</strong>${record.milestone ? `<em class="lc-checkin__milestone-tag">🎉 ${t("today.streakMilestone", {n: record.milestone})}</em>` : ""}${sourceLabel}${lifelogLabel}<small>${t("today.progressNow", {value: escapeHtml(formatNumber(record.progress)), target: escapeHtml(formatNumber(record.target)), unit: escapeHtml(record.unit)})}</small></span>
            <span class="lc-checkin__recent-record-actions">${detailsToggle}${reflectionBtn}<button type="button" data-action="undo-record">${undoLabel}</button></span>
            ${detailsPanel}
        </div>`;
}

export function renderOccasionBannerView(
    occasionStore: OccasionStore,
    date: Date,
    taskHorizonTasks: ReadonlyArray<{id: string; blockId: string; title: string; priority?: string; completionTime?: string; done?: boolean}> = [],
    taskHorizonAvailable = false,
    federatedOccasions: ReadonlyArray<FederatedOccasionEntry> = [],
): string {
    /* 仅当今日或未来 ≤3 天存在重要日子/倒数节点时轻量浮现；无临近节点时彻底 0 空间占用。 */
    const items = getVisibleOccasions(occasionStore, date)
        .filter((item) => item.daysUntil >= 0 && item.daysUntil <= 3)
        .slice(0, 3);
    const localContactIds = new Set(items.map((item) => item.contextBlockId).filter((id): id is string => Boolean(id)));
    const fedItems = federatedOccasions
        .filter((entry) => entry.daysUntil >= 0 && entry.daysUntil <= 3 && !entry.greeted && (!entry.personDocId || !localContactIds.has(entry.personDocId)))
        .slice(0, 3);
    const mirroredBlockIds = new Set(occasionStore.occasions.map((item) => item.blockId).filter((id): id is string => Boolean(id)));
    const thItems = taskHorizonTasks.filter((task) => !task.done && !mirroredBlockIds.has(task.blockId || task.id)).slice(0, 5);
    const hasAny = items.length > 0 || fedItems.length > 0 || thItems.length > 0;
    if (!hasAny) return "";
    const todayKey = dateKey(date);
    const occasionChips = items.map((item) => {
        const icon = item.kind === "birthday" ? "🎂" : item.kind === "anniversary" ? "💍" : "⏳";
        const timing = item.status === "today" ? t("review.today") : t("review.daysLater", {n: item.daysUntil});
        const completed = isOccasionCompleted(item, item.occurrenceDate);
        const action = item.status === "today" ? (completed ? t("today.occasionUndo") : t("today.occasionComplete")) : timing;
        /* T-1491：里程碑当天（满 N 天/个月/周年/生日岁数）用里程碑文案替换动作词——
           点击行为不变（仍走完成/撤销），文案只负责呈现情感节点。 */
        const milestone = item.enabled ? nextOccasionMilestones(item, todayKey, 1)[0] : undefined;
        const label = milestone && milestone.daysUntil === 0 ? describeOccasionMilestone(item, milestone) : action;
        const timeText = item.time ? ` ${item.time}` : "";
        return `<button type="button" class="lc-checkin__occasion-chip ${completed ? "is-complete" : ""}${milestone && milestone.daysUntil === 0 ? " is-milestone" : ""}" data-action="${item.status === "today" ? "toggle-occasion" : "occasions"}" data-occasion-id="${escapeHtml(item.id)}" data-occasion-date="${escapeHtml(item.occurrenceDate)}" aria-pressed="${completed}" title="${escapeHtml(item.name)}${escapeHtml(timeText)} · ${label}"><span aria-hidden="true">${icon}</span><strong>${escapeHtml(item.name)}</strong><small>${escapeHtml(label)}</small></button>`;
    });
    const fedChips = fedItems.map((entry) => {
        const timing = entry.daysUntil === 0 ? t("review.today") : t("review.daysLater", {n: entry.daysUntil});
        if (entry.source === "contacts" && entry.personDocId) {
            const action = entry.daysUntil === 0 ? "greet-federated-contact" : "occasions";
            const label = entry.daysUntil === 0 ? t("occ.greetContact") : timing;
            return `<button type="button" class="lc-checkin__occasion-chip is-federated" data-action="${action}" data-person-doc-id="${escapeHtml(entry.personDocId)}" data-person-name="${escapeHtml(entry.name.replace(/的生日$/, ""))}" data-occasion-date="${escapeHtml(entry.occurrenceDate)}" title="${escapeHtml(entry.name)} · ${escapeHtml(timing)}"><span aria-hidden="true">${entry.icon}</span><strong>${escapeHtml(entry.name)}</strong><small>${escapeHtml(label)}</small></button>`;
        }
        return `<button type="button" class="lc-checkin__occasion-chip is-federated" data-action="open-butler-reminders" title="${escapeHtml(entry.name)} · ${escapeHtml(timing)}"><span aria-hidden="true">${entry.icon}</span><strong>${escapeHtml(entry.name)}</strong><small>${escapeHtml(timing)}</small></button>`;
    });
    const thChips = thItems.map((task) => {
        const blockId = task.blockId || task.id;
        return `<span class="lc-checkin__occasion-chip is-th-task" data-th-task-id="${escapeHtml(blockId)}"><button type="button" class="lc-checkin__th-task-check" data-action="toggle-th-task" data-th-block-id="${escapeHtml(blockId)}" data-th-title="${escapeHtml(task.title)}" aria-label="${escapeHtml(t("today.thMarkDoneAria", {title: task.title}))}" title="${escapeHtml(t("today.thMarkDoneAria", {title: task.title}))}">☐</button><button type="button" class="lc-checkin__th-task-open" data-action="open-th-task" data-th-block-id="${escapeHtml(blockId)}" title="${escapeHtml(task.title)}"><strong>${escapeHtml(task.title)}</strong></button></span>`;
    });
    const chips = [...occasionChips, ...fedChips, ...thChips].join("");
    const thCountBadge = thItems.length ? ` · ${escapeHtml(t("today.thTasksBadge", {n: thItems.length}))}` : "";
    return `<section class="lc-checkin__occasion-banner" aria-label="${t("today.occasionTitle")}">
            <span class="lc-checkin__occasion-banner-icon" aria-hidden="true">${uiIcon("calendar")}</span>
            <div class="lc-checkin__occasion-banner-body">
                <strong>${t("today.occasionTitle")}${thCountBadge}</strong>
                <div class="lc-checkin__occasion-chips">${chips}</div>
            </div>
            ${taskHorizonAvailable ? `<button class="lc-checkin__text-button" type="button" data-action="open-th-calendar" aria-label="${escapeHtml(t("today.thOpenCalendarAria"))}">${t("today.thOpenCalendar")}</button>` : ""}
            <button class="lc-checkin__text-button" type="button" data-action="occasions">${t("common.manage")}</button>
        </section>`;
}

/* T-1493「X 年前的今天」：往年同月的打卡与事项锚点回顾卡（无历史不渲染，低干扰）。
   条目按钮按宿主 custom-dailynote ial 只读定位往年日记，找不到则提示（绝不创建文档）。 */
export function renderThisDayHistoryView(store: CheckinStore, occasionStore: OccasionStore, date: Date): string {
    const todayKey = dateKey(date);
    const history = buildThisDayHistory(
        store.events.map((event) => ({itemId: event.itemId, localDate: event.localDate, value: event.value})),
        store.items.map((item) => ({id: item.id, name: item.name})),
        occasionStore.occasions.map((occasion) => ({name: occasion.name, date: occasion.date, enabled: occasion.enabled})),
        todayKey,
    );
    if (!history.entries.length) return "";
    const rows = history.entries.map((entry) => {
        const pastDate = `${entry.year}-${history.monthDay}`;
        let text: string;
        if (entry.kind === "checkin") {
            const names = entry.itemNames.map((name) => escapeHtml(name)).join("、");
            const overflow = entry.overflow ? t("today.thisDayOverflow", {n: entry.overflow}) : "";
            text = `${escapeHtml(t("today.thisDayCheckin", {year: entry.year, n: entry.completedCount}))}${names ? `：${names}` : ""}${overflow}`;
        } else {
            text = escapeHtml(t("today.thisDayOccasion", {year: entry.year, name: entry.occasionName || ""}));
        }
        return `<div class="lc-checkin__this-day-row"><span>${text}</span><button class="lc-checkin__text-button" type="button" data-action="this-day-jump" data-thisday-date="${pastDate}" aria-label="${escapeHtml(t("today.thisDayJumpAria", {date: pastDate}))}">${escapeHtml(t("today.thisDayJump"))}</button></div>`;
    }).join("");
    /* T-1608：同日回顾属于辅助证据，不应和今日任务一起占用首屏。
       使用原生 disclosure 保留跳转能力，同时默认收起，符合 Today 主路径的
       “完成/下一步 → 任务列表 → 辅助信息”层级。rows 仍保持原有 data-action，
       不改变绑定与只读查询逻辑。 */
    return `<details class="lc-checkin__this-day lc-checkin__review-fold" data-this-day-history aria-label="${t("today.thisDayTitle")}"><summary><strong>${t("today.thisDayTitle")}</strong><span class="lc-checkin__fold-chevron" aria-hidden="true">⌄</span></summary>${rows}</details>`;
}

/* T-1515 未来七天负荷预览：按需展开的只读投影（零事件写入）。
   每行保留自身单位，不做任何单位换算；配额单列为灵活周期任务不摊派到每天；
   项目名可点击跳回编辑器。 */
export function renderWeekLoadView(store: CheckinStore, now: Date): string {
    const preview = buildWeekLoadPreview(store.items, dateKey(now));
    if (!preview.items.length && !preview.quotaItems.length) return "";
    const head = preview.dates.map((date) => `<span>${escapeHtml(date.slice(5).replace("-", "/"))}</span>`).join("");
    const rows = preview.items.map((item) => `<div class="lc-checkin__week-load-row"><button class="lc-checkin__text-button" type="button" data-week-load-edit="${escapeHtml(item.itemId)}" aria-label="${escapeHtml(t("item.editAria", {name: item.name}))}">${escapeHtml(item.name)}</button>${item.days.map((day) => `<span class="${day.scheduled ? "is-on" : "is-off"}"${day.scheduled ? ` title="${escapeHtml(formatNumber(item.target))}${escapeHtml(item.unit)}"` : ""}>${day.scheduled ? "●" : "·"}</span>`).join("")}</div>`).join("");
    const quotaRows = preview.quotaItems.map((item) => `<div class="lc-checkin__week-load-row is-quota"><button class="lc-checkin__text-button" type="button" data-week-load-edit="${escapeHtml(item.itemId)}" aria-label="${escapeHtml(t("item.editAria", {name: item.name}))}">${escapeHtml(item.name)}</button><span>${escapeHtml(t("today.weekLoadQuota", {amount: formatNumber(item.quota?.amount ?? 0), period: t((item.quota?.period ?? "week") === "week" ? "today.weekLoadWeek" : "today.weekLoadMonth")}))}</span></div>`).join("");
    const emptySkeleton = !rows && quotaRows ? `<div class="lc-checkin__week-load-empty-skeleton" style="padding:8px 0;text-align:center;color:var(--lc-checkin-muted);font-size:12px;">${escapeHtml(t("today.weekLoadNoDaily"))}</div>` : "";
    return `<details class="lc-checkin__week-load" data-week-load><summary><span>${t("today.weekLoadTitle")}</span><small>${t("today.weekLoadHint")}</small></summary><div class="lc-checkin__week-load-body"><div class="lc-checkin__week-load-head"><span></span>${head}</div>${rows || emptySkeleton}${quotaRows ? `<div class="lc-checkin__week-load-quota-title">${escapeHtml(t("today.weekLoadQuotaTitle"))}</div>${quotaRows}` : ""}</div></details>`;
}

function safeReminderDateKey(date: Date, timeZone?: string): string {
    const trimmed = typeof timeZone === "string" ? timeZone.trim() : "";
    if (!trimmed) return dateKey(date);
    try {
        return formatDateKey(date, trimmed);
    } catch {
        return dateKey(date);
    }
}

/* T-1495 降噪：今日页事项横幅已聚合的当日事项，不在优先卡与行动台计数中重复弹出
   （与每日推送摘要共用 isBannerCoveredReminder 判定，口径一致）。 */
function selectTodayPriorityEntries(store: CheckinStore, occasionStore: OccasionStore, date: Date, userActions: readonly ReminderUserAction[] = [], timeZone?: string) {
    const trimmed = typeof timeZone === "string" ? timeZone.trim() : "";
    const todayKey = safeReminderDateKey(date, trimmed || undefined);
    return selectPriorityReminders(projectReminderCenter(store, occasionStore, date, userActions, trimmed ? {timeZone: trimmed} : undefined))
        .filter((entry) => !isBannerCoveredReminder(entry, todayKey));
}

export function renderPriorityReminderView(store: CheckinStore, occasionStore: OccasionStore, date: Date, userActions: readonly ReminderUserAction[] = [], expanded = false, quiet = false, precomputedEntries?: ReturnType<typeof selectTodayPriorityEntries>, timeZone?: string): string {
    const entries = precomputedEntries ?? selectTodayPriorityEntries(store, occasionStore, date, userActions, timeZone);
    const entry = entries[0];
    if (!entry) return "";
    const overdue = entry.status === "overdue";
    const row = (item: typeof entry, primary = false) => {
        const itemOverdue = item.status === "overdue";
        const itemSource = item.source === "checkin" ? t("review.remindersCheckin") : t("review.remindersOccasion");
        /* T-1421 安静时段：降级为页内安静呈现——条目仍可见，紧迫标签换成安静说明。 */
        const itemTiming = quiet ? t("today.reminderQuiet") : itemOverdue ? t("today.priorityOverdue") : t("today.priorityToday");
        const itemAction = item.source === "checkin" ? t("today.priorityOpen") : t("today.priorityOccasion");
        const ariaLabel = primary ? t("today.priorityActionAria", {name: item.title}) : t("today.priorityItemAria", {name: item.title});
        const itemButton = `<button type="button" class="lc-checkin__text-button" data-priority-reminder-action data-priority-source="${item.source}" data-priority-id="${escapeHtml(item.sourceId)}" aria-label="${escapeHtml(ariaLabel)}">${escapeHtml(itemAction)}</button>`;
        const tools = primary ? `<span class="lc-checkin__priority-reminder-tools" role="group" aria-label="${escapeHtml(t("today.priorityTitle"))}">${itemButton}<button class="lc-checkin__text-button lc-checkin__reminder-view-all" type="button" data-action="summary" data-reminder-center-link aria-label="${escapeHtml(t("today.priorityViewAll"))}" title="${escapeHtml(t("today.priorityViewAll"))}">${uiIcon("forward")}<span class="lc-checkin__reminder-view-all-label">${t("today.priorityViewAll")}</span></button></span>` : itemButton;
        return `<div class="lc-checkin__priority-reminder-row${primary ? " is-primary" : ""}"><span class="lc-checkin__priority-reminder-row-mark" aria-hidden="true">${itemOverdue && !quiet ? "!" : "→"}</span><span class="lc-checkin__priority-reminder-row-text"><strong>${escapeHtml(item.title)}</strong><small>${escapeHtml(itemSource)} · ${escapeHtml(itemTiming)} · ${escapeHtml(formatHistoryDate(item.dueDate))}</small></span>${tools}</div>`;
    };
    const remaining = entries.slice(1, 6);
    const more = remaining.length ? `<details class="lc-checkin__priority-reminder-more"${expanded ? " open" : ""}><summary aria-label="${escapeHtml(t("today.priorityMoreAria", {n: remaining.length}))}"><span class="lc-checkin__reminder-more-label">${t("today.priorityMore", {n: remaining.length})}</span><span class="lc-checkin__reminder-more-count" aria-hidden="true">+${remaining.length}</span></summary><div>${remaining.map((item) => row(item)).join("")}</div></details>` : "";
    /* T-1585：查看全部入口——跳回顾概览（提醒中心所在），不复制第二个提醒列表。 */
    const digest = JSON.stringify(entries.map((item) => [item.id, item.title, item.status, item.dueDate]));
    const announcement = t("today.priorityAnnouncement", {n: entries.length, name: entry.title, state: overdue ? t("today.priorityOverdue") : t("today.priorityToday")});
    return `<section class="lc-checkin__priority-reminder is-${entry.status}${quiet ? " is-quiet" : ""}${expanded ? " is-more-open" : ""}" data-priority-reminder data-priority-count="${entries.length}" data-priority-digest="${escapeHtml(digest)}" data-priority-announcement="${escapeHtml(announcement)}" role="region" aria-label="${escapeHtml(t("today.priorityTitle"))}">${row(entry, true)}${more}</section>`;
}

export function renderSaveStatusView(state: SaveState): string {
    /* T-1422 台账登记：saving 刻意保持静默（checkin-toast 守门：异步保存期插入状态块
       会引起布局跳动）；反馈由 recentRecord 成功 toast 与 error alert+重试承担。 */
    return state === "error"
            ? `<div class="lc-checkin__save-status is-error" role="alert"><span>${t("msg.saveFailedShort")}</span><button type="button" data-action="retry-save">${t("msg.retrySave")}</button></div>`
            : "";
}

export function renderItemView(item: CheckinItem, date: Date, ctx: TodayItemContext): string {
    const revision = getItemRevisionForDate(item, date);
    const progress = getProgress(ctx.store, item, date);
    const complete = isComplete(ctx.store, item, date);
    /* T-1455：精确录入面板的展开状态跟插件会话态走，重渲染不再收起。 */
    const exactExpanded = ctx.expandedExactEntries?.includes(item.id) ?? false;
    const displayTarget = revision.schedule.type === "quota" ? revision.schedule.quota?.amount || revision.target : revision.target;
    const percent = Math.min(100, Math.round((progress / displayTarget) * 100));
    const isBinary = revision.kind === "binary" && revision.schedule.type !== "quota";
    const atMost = item.direction === "atMost";
    const canFocus = (revision.kind === "duration" || item.completionSource === "tomato" && revision.kind !== "binary") && !atMost;
    const recordStep = getRecordStep(revision.kind, revision.unit, revision.recordStep);
    const remainingValue = !isBinary && !atMost ? evaluateItemRule(ctx.store, item, date).remaining : undefined;
    const inputStep = Math.min(getRecordStepInputStep(revision.kind, revision.unit), Number.isInteger(recordStep) ? 1 : 0.01);
    const scheduleMeta = revision.schedule.type === "interval" || revision.schedule.type === "quota" ? ` · ${formatScheduleLabel(revision.schedule)}` : "";
    const meta = [item.group, t(KIND_LABELS[revision.kind])].filter(Boolean).join(" · ") + scheduleMeta;
    const progressUnit = revision.schedule.type === "quota" && revision.schedule.quota?.countMode === "dates" ? t("common.days") : revision.unit || t("today.unitDefault");
    const priority = item.priority || "medium";
    const timeSlot = item.timeSlot || "any";
    const completionSource = item.completionSource || "manual";
    const unit = revision.unit || t("today.unitDefault");
    /* T-1222：当日已跳过（未完成）的卡片显示中性徽章；仍可打卡，完成优先于跳过。 */
    const skipToday = getSkipDatesForItem(ctx.store, item.id).has(dateKey(date)) && !complete;
    /* T-1239：at-most 戒除卡——破戒状态决定按钮语义；无破戒即完成（进已完成区）。 */
    const dayEvents = getEventsForDay(ctx.store, item.id, date);
    const lapseExists = atMost ? dayEvents.some((ev) => !isSkipEvent(ev)) : false;
    const reflectionEvent = [...dayEvents].reverse().find((ev) => !isSkipEvent(ev));
    /* T-1415 戒断里程碑：at-most 卡展示当前戒断天数与最近达成级（口径=现有连续无破戒）。 */
    const abstinence = atMost ? abstinenceMilestones(ctx.currentStreaks.get(item.id) || 0) : undefined;
    const tieredSpec = revision.tieredSpec || item.tieredSpec;
    const tieredEval = !isBinary && tieredSpec && (tieredSpec.base || tieredSpec.heroic)
        ? evaluateTieredMilestone(progress, {
            base: tieredSpec.base || displayTarget,
            target: displayTarget,
            heroic: tieredSpec.heroic,
        }, progressUnit)
        : undefined;
    const tieredTag = tieredEval && tieredEval.isEffective
        ? `<span class="lc-checkin__item-tag is-${tieredEval.tier}-tier" title="${escapeHtml(tieredEval.description)}">${tieredEval.tier === "heroic" ? "🔥" : tieredEval.tier === "target" ? "🟢" : "⚪"} ${tieredEval.badge}</span>`
        : "";
    const baseVal = tieredSpec?.base;
    const basePercent = !isBinary && baseVal && displayTarget > 0 ? Math.min(100, Math.round((baseVal / displayTarget) * 100)) : 0;
    const tickHtml = basePercent > 0 && basePercent < 100
        ? `<i class="lc-checkin__progress-tick" style="left: ${basePercent}%" title="${escapeHtml(t("today.baseTickHint", {value: formatNumber(baseVal!), unit: progressUnit}))}"></i>`
        : "";
    const canRecordDetails = !isBinary || (atMost ? !lapseExists : !complete);
    const hasPhoto = Boolean(ctx.pendingAttachments?.has(item.id));
    const recordLabel = atMost
        ? (lapseExists ? t("item.cancelLapse") : t("item.recordLapse"))
        : complete ? t("item.cancel") : t("item.checkin");
    const isDockTomatoFocusing = ctx.activeFocusItemId === item.id && (ctx.activeFocusAdapterId === DOCK_TOMATO_ADAPTER_ID || completionSource === "tomato");
    const hasTimer = (ctx.focusTimerItemId === item.id && completionSource !== "tomato") || isDockTomatoFocusing;
    const focusLabel = isDockTomatoFocusing
        ? t("item.focusingTapEnd")
        : t(hasTimer ? "item.focusView" : "item.focus");
    const focusShortLabel = isDockTomatoFocusing
        ? t("item.focusingShort")
        : t(hasTimer ? "item.focusViewShort" : "item.focusShort");
    const manualLabelKey = revision.kind === "duration" ? "item.manualDuration" : "item.manualEntry";
    const exactLabel = t(canFocus ? manualLabelKey : isBinary ? "item.noteEntry" : "item.exact");
    const stepText = formatNumber(recordStep);
    const resilience = computeHabitResilience(ctx.store, item, date, ctx.streakFreezePeriods);
    const todayKeyStr = dateKey(date);
    const yesterdayDate = new Date(date.getFullYear(), date.getMonth(), date.getDate() - 1, 12);
    const yesterdayStr = dateKey(yesterdayDate);
    const singleItemPeriods = (ctx.streakFreezePeriods || []).filter((p) => Array.isArray(p.itemIds) && p.itemIds.includes(item.id));
    const singleItemFrozen = isDateInFreezePeriods(todayKeyStr, singleItemPeriods, item.id) || isDateInFreezePeriods(yesterdayStr, singleItemPeriods, item.id);
    const singleFreezeBadge = singleItemFrozen
        ? `<span class="lc-checkin__item-tag is-freeze" title="${escapeHtml(t("today.singleFreezeHint"))}">🛡️ ${escapeHtml(t("today.singleFreezeTag"))}</span>`
        : "";
    const resilienceBadge = resilience.score > 0
        ? `<span class="lc-checkin__resilience-badge is-${resilience.grade.toLowerCase()}" title="${escapeHtml(t("today.resilienceAria", {score: resilience.score, label: `${t(resilience.labelKey)} (${resilience.score}%)`, hint: t(resilience.hintKey)}))}">🛡️ ${resilience.score}%</span>`
        : "";
    const resilienceReason = resilience.score > 0
        ? `<span data-resilience-reason="${resilience.trend}"> · ${escapeHtml(t(resilience.attributionKey || "resilience.reason.stable", resilience.attributionParams))}</span>`
        : "";
    const longStep = stepText.length > 4 || [...unit].length > 4;
    const icon = isBinary && !ctx.bulkMode
        ? `<button class="lc-checkin__item-icon" type="button" data-action="toggle" aria-label="${atMost ? escapeHtml(recordLabel + " · " + item.name) : escapeHtml(complete ? t("item.undoAria", {name: item.name}) : t("item.completeAria", {name: item.name}))}">${renderIconMarkup(item.icon)}</button>`
        : `<span class="lc-checkin__item-icon" aria-hidden="true">${renderIconMarkup(item.icon)}</span>`;
    const quickStepChips = !ctx.bulkMode && !isBinary && !canFocus
        ? (item.quickSteps ?? []).filter((value) => Math.abs(value - recordStep) > 1e-9)
        : [];
    const hasQuickChips = quickStepChips.length > 0;
    const hasMultiActionNumeric = !ctx.bulkMode && !isBinary && !canFocus && (hasQuickChips || canRecordDetails);
    const hasDragHandle = ctx.todaySortMode === "manual" && !complete && !ctx.bulkMode;
    const atMostExceeded = atMost && (revision.kind === "binary" ? lapseExists : progress > displayTarget);
    const hasToplineBadges = Boolean(resilienceBadge || skipToday || (atMost && !lapseExists)
        || priority === "high" || completionSource === "tomato");
    const itemClasses = [
        "lc-checkin__item",
        complete ? "is-complete" : "",
        atMostExceeded ? "is-atmost-exceeded" : "",
        skipToday ? "is-skip" : "",
        canFocus ? "lc-checkin__item--focus-primary" : "",
        hasMultiActionNumeric ? "lc-checkin__item--multi-action" : "",
        hasQuickChips ? "lc-checkin__item--has-quick-chips" : "",
        hasDragHandle ? "lc-checkin__item--draggable" : "",
        hasToplineBadges ? "lc-checkin__item--tagged" : "",
    ].filter(Boolean).join(" ");
    const actionClasses = [
        "lc-checkin__item-action",
        canFocus ? "lc-checkin__item-action--focus-primary" : (!ctx.bulkMode ? "lc-checkin__item-action--no-focus" : ""),
        !ctx.bulkMode && canRecordDetails ? "lc-checkin__item-action--has-more" : "",
        hasQuickChips ? "lc-checkin__item-action--has-chips" : "",
    ].filter(Boolean).join(" ");
    return `<article class="${itemClasses}" data-item-id="${escapeHtml(item.id)}" data-kind="${revision.kind}" data-direction="${atMost ? "atMost" : "atLeast"}" style="--item-progress: ${percent}%">
            ${icon}
            <div class="lc-checkin__item-body">
                <div class="lc-checkin__item-topline">
                    ${ctx.bulkMode ? `<span class="lc-checkin__item-name">${escapeHtml(item.name)}</span>` : `<button class="lc-checkin__item-name" type="button" data-edit-name aria-label="${escapeHtml(t("item.editAria", {name: item.name}))}" title="${escapeHtml(t("item.editAria", {name: item.name}))}">${escapeHtml(item.name)}</button>`}
                    ${(ctx.currentStreaks.get(item.id) || 0) > 1 ? ctx.bulkMode
                        ? `<span class="lc-checkin__streak-badge">🔥 ${ctx.currentStreaks.get(item.id)}</span>`
                        : `<button class="lc-checkin__streak-badge" type="button" data-streak-insights="${item.id}" title="${t("item.insightsTitle")}">🔥 ${ctx.currentStreaks.get(item.id)}</button>` : ""}
                    ${resilienceBadge}
                    ${singleFreezeBadge}
                    ${skipToday ? `<span class="lc-checkin__item-tag is-skip-tag" title="${escapeHtml(t("today.skipBadge"))}">${t("today.skipBadge")}</span>` : ""}
                    ${atMost && !lapseExists ? `<span class="lc-checkin__item-tag is-avoided" title="${escapeHtml(t("today.avoided"))}">${t("today.avoided")}</span>` : ""}
                    ${abstinence && abstinence.cleanDays >= 1 ? `<span class="lc-checkin__item-tag is-milestone" title="${escapeHtml(abstinence.achieved > 0 ? t("item.milestoneTitle", {achieved: abstinence.achieved, next: abstinence.next ?? 0}) : t("today.abstinenceNext", {n: abstinence.next ?? 0}))}">${t("today.abstinenceDay", {n: abstinence.cleanDays})}${abstinence.next ? ` · ${t("today.abstinenceNext", {n: abstinence.next})}` : ""}</span>` : ""}
                    ${tieredTag}
                    ${priority === "high" ? `<span class="lc-checkin__item-tag is-high" title="${escapeHtml(t("priority.high"))}">${t("priority.high")}</span>` : ""}
                    ${timeSlot !== "any" ? `<span class="lc-checkin__item-tag" title="${escapeHtml(t(TIME_SLOT_LABELS[timeSlot]))}">${t(TIME_SLOT_LABELS[timeSlot])}</span>` : ""}
                    ${completionSource === "tomato" ? `<span class="lc-checkin__item-tag is-tomato" title="${escapeHtml(item.tomatoMode === "sessions" ? t("item.tomatoSessions") : t("item.tomatoMinutes"))}">${item.tomatoMode === "sessions" ? t("item.tomatoSessions") : t("item.tomatoMinutes")}</span>` : ""}
                    ${item.noteAnchor?.blockId ? `<button type="button" class="lc-checkin__item-tag is-anchor" data-anchor-peek="${escapeHtml(item.noteAnchor.blockId)}" aria-label="${escapeHtml(t("today.anchorPeekTitle", {id: item.noteAnchor.blockId}))}" title="${escapeHtml(t("today.anchorPeekTitle", {id: item.noteAnchor.blockId}))}">🔗</button>` : ""}
                </div>
                <div class="lc-checkin__item-meta"${scheduleMeta ? " data-has-schedule" : ""}>${escapeHtml(meta)}${resilienceReason}</div>
                ${isBinary ? "" : `<div class="lc-checkin__item-value"><strong class="lc-checkin__progress-val">${escapeHtml(formatNumber(progress))}</strong><span>${atMost ? escapeHtml(t("item.limitValue", {value: formatNumber(displayTarget), unit: progressUnit})) : `/ ${escapeHtml(formatNumber(displayTarget))} ${escapeHtml(progressUnit)}`}</span>${remainingValue ? `<small>${escapeHtml(t("today.remainingValue", {value: formatNumber(remainingValue), unit: progressUnit}))}</small>` : ""}</div>`}
                ${!isBinary && !canFocus && (longStep || revision.schedule.type === "quota" && revision.schedule.quota?.countMode === "dates") ? `<div class="lc-checkin__item-step">${escapeHtml(t("item.quickCustom", {value: stepText, unit}))}</div>` : ""}
                ${isBinary ? "" : `<div class="lc-checkin__item-progress"><span style="width: ${percent}%"></span>${tickHtml}</div>`}
            </div>
            <div class="${actionClasses}">
                ${ctx.bulkMode ? `<button class="lc-checkin__bulk-check${ctx.bulkSelected.has(item.id) ? " is-selected" : ""}" type="button" data-bulk-check="${escapeHtml(item.id)}" aria-pressed="${ctx.bulkSelected.has(item.id)}" aria-label="${escapeHtml(t("item.select", {name: item.name}))}">${ctx.bulkSelected.has(item.id) ? "✓" : ""}</button>` : `
                <button class="lc-checkin__small-button lc-checkin__item-secondary-action" type="button" data-action="insights" aria-label="${escapeHtml(t("item.insightsAria", {name: item.name}))}" title="${t("item.insightsTitle")}">${uiIcon("insight")}</button>
                <button class="lc-checkin__small-button lc-checkin__reflection-action" type="button" data-action="micro-reflection" data-reflection-item-id="${escapeHtml(item.id)}"${reflectionEvent ? ` data-event-id="${escapeHtml(reflectionEvent.id)}"` : ""} aria-label="${escapeHtml(t("today.microReflectionTitle"))}" title="${escapeHtml(t("today.microReflectionTitle"))}">💭</button>
                ${!complete && !atMost ? `<button class="lc-checkin__small-button lc-checkin__skip-action" type="button" data-action="skip-today" data-skip-state="${skipToday ? "true" : "false"}" aria-pressed="${skipToday}" aria-label="${escapeHtml(t("today.skipButtonAria", {name: item.name}))}" title="${escapeHtml(skipToday ? t("today.unskipShort") : t("today.skipShort"))}">${skipToday ? t("today.unskipShort") : t("today.skipShort")}</button>` : ""}
                ${item.journal?.templateId ? `<button class="lc-checkin__small-button lc-checkin__item-secondary-action" type="button" data-action="journal" data-journal-template="${escapeHtml(item.journal.templateId)}" aria-label="${t("journal.recordLabel")} · ${escapeHtml(item.name)}" title="${t("journal.recordLabel")}">${uiIcon("edit")}</button>` : ""}
                <button class="lc-checkin__small-button lc-checkin__item-secondary-action" type="button" data-action="edit" aria-label="${escapeHtml(t("item.editAria", {name: item.name}))}" title="${escapeHtml(t("item.editAria", {name: item.name}))}">${uiIcon("edit")}</button>
                ${canFocus
                    ? `<button class="lc-checkin__focus-button lc-checkin__focus-primary${isDockTomatoFocusing ? " is-focusing" : ""}" type="button" data-action="focus" data-focusing="${isDockTomatoFocusing ? "true" : "false"}" aria-label="${escapeHtml(focusLabel + " · " + item.name)}" title="${escapeHtml(focusLabel + " · " + item.name)}">${isDockTomatoFocusing ? "" : uiIcon("timer")}<span class="lc-checkin__focus-label">${focusLabel}</span><span class="lc-checkin__focus-label-short" aria-hidden="true">${focusShortLabel}</span></button>`
                    : isBinary
                    ? (item.journal?.templateId && !atMost
                        ? `<button class="lc-checkin__record-button" type="button" data-action="journal" data-journal-template="${escapeHtml(item.journal.templateId)}" aria-label="${t(complete ? "journal.refillLabel" : "journal.recordLabel")} · ${escapeHtml(item.name)}" title="${t(complete ? "journal.refillLabel" : "journal.recordLabel")}">${t(complete ? "journal.refillLabel" : "journal.recordLabel")}</button>`
                        : `<button class="lc-checkin__record-button" type="button" data-action="record">${atMost ? recordLabel : complete ? t("item.cancel") : t("item.checkin")}</button>`)
                    : `<button class="lc-checkin__quick-button" type="button" data-action="quick-record" data-amount="${stepText}" aria-label="${t("item.recordStep", {value: stepText, unit})}" title="${escapeHtml(t("item.recordStep", {value: stepText, unit}))}">${longStep ? t("item.record") : `+${stepText} <span>${escapeHtml(unit)}</span>`}</button>
                    ${quickStepChips.map((value) => `<button class="lc-checkin__chip-button" type="button" data-action="quick-record" data-amount="${formatNumber(value)}" aria-label="${t("item.recordStep", {value: formatNumber(value), unit})}" title="${escapeHtml(t("item.recordStep", {value: formatNumber(value), unit}))}">+${escapeHtml(formatNumber(value))}</button>`).join("")}`}
                ${canRecordDetails ? `<button class="lc-checkin__more-button lc-checkin__entry-trigger" type="button" data-action="toggle-exact" aria-label="${exactLabel}" title="${exactLabel}" aria-expanded="${exactExpanded}" aria-controls="lc-exact-entry-${escapeHtml(item.id)}">${t(canFocus ? "item.manualShort" : isBinary ? "item.noteShort" : "item.exactShort")}</button>` : ""}
                <button class="lc-checkin__menu-btn" type="button" data-card-menu-trigger aria-haspopup="menu" aria-expanded="false" aria-label="${escapeHtml(t("item.moreAria", {name: item.name}))}" title="${escapeHtml(t("item.moreAria", {name: item.name}))}">${uiIcon("more")}</button>
                ${ctx.todaySortMode === "manual" && !complete ? `<button class="lc-checkin__drag-handle" type="button" data-drag-handle aria-label="${escapeHtml(t("item.dragSort", {name: item.name}))}" title="${escapeHtml(t("item.dragSort", {name: item.name}))}">${uiIcon("sort")}</button>` : ""}
                `}
            </div>
            ${ctx.bulkMode || !canRecordDetails ? "" : `<div class="lc-checkin__exact-entry" id="lc-exact-entry-${escapeHtml(item.id)}" data-exact-entry${exactExpanded ? "" : " hidden"}>
                ${isBinary ? "" : `<label><span>${t(canFocus ? manualLabelKey : "item.thisRecord")}</span><input class="lc-checkin__amount" type="number" inputmode="decimal" enterkeyhint="done" min="${inputStep}" step="${inputStep}" value="${formatNumber(recordStep)}" aria-label="${t("item.exactThis", {unit})}" /></label>
                <span>${escapeHtml(unit)}</span>`}
                <div class="lc-checkin__quick-note-chips" role="group" aria-label="${escapeHtml(t("item.quickNotesAria"))}">
                    <button class="lc-checkin__quick-note-chip" type="button" data-quick-note="morning" data-quick-text="#${escapeHtml(t("item.quickTagMorning"))}" title="${escapeHtml(t("item.quickTagMorning"))}" aria-label="${escapeHtml(t("item.quickTagMorning"))}"><span>🌅</span><small>${escapeHtml(t("item.quickTagMorning"))}</small></button>
                    <button class="lc-checkin__quick-note-chip" type="button" data-quick-note="focus" data-quick-text="#${escapeHtml(t("item.quickTagFocus"))}" title="${escapeHtml(t("item.quickTagFocus"))}" aria-label="${escapeHtml(t("item.quickTagFocus"))}"><span>🎯</span><small>${escapeHtml(t("item.quickTagFocus"))}</small></button>
                    <button class="lc-checkin__quick-note-chip" type="button" data-quick-note="workout" data-quick-text="#${escapeHtml(t("item.quickTagWorkout"))}" title="${escapeHtml(t("item.quickTagWorkout"))}" aria-label="${escapeHtml(t("item.quickTagWorkout"))}"><span>🏃</span><small>${escapeHtml(t("item.quickTagWorkout"))}</small></button>
                    <button class="lc-checkin__quick-note-chip" type="button" data-quick-note="breakthrough" data-quick-text="#${escapeHtml(t("item.quickTagBreakthrough"))}" title="${escapeHtml(t("item.quickTagBreakthrough"))}" aria-label="${escapeHtml(t("item.quickTagBreakthrough"))}"><span>💪</span><small>${escapeHtml(t("item.quickTagBreakthrough"))}</small></button>
                    <button class="lc-checkin__quick-note-chip" type="button" data-quick-note="peaceful" data-quick-text="#${escapeHtml(t("item.quickTagPeaceful"))}" title="${escapeHtml(t("item.quickTagPeaceful"))}" aria-label="${escapeHtml(t("item.quickTagPeaceful"))}"><span>☕</span><small>${escapeHtml(t("item.quickTagPeaceful"))}</small></button>
                </div>
                <input class="lc-checkin__record-note" type="text" maxlength="2000" enterkeyhint="done" placeholder="${t("item.notePlaceholder")}" aria-label="${t("item.noteAria")}" />
                <div class="lc-checkin__energy-selector" role="radiogroup" aria-label="${t("item.energyLabel")}" title="${t("item.energyHint")}">
                    <span class="lc-checkin__energy-title">${t("item.energyLabel")}</span>
                    <div class="lc-checkin__energy-options">${([1, 2, 3, 4, 5] as const).map((lvl) => `<label class="lc-checkin__energy-option"><input type="radio" name="energy-${escapeHtml(item.id)}" value="${lvl}" data-energy="${lvl}" /><span title="${t(`item.energy${lvl}`)}">${lvl === 1 ? "😴" : lvl === 2 ? "🥱" : lvl === 3 ? "😐" : lvl === 4 ? "😊" : "🚀"}<small>${lvl}</small></span></label>`).join("")}</div>
                </div>
                <label class="lc-checkin__attach-button${hasPhoto ? " has-photo" : ""}" data-attach-button${hasPhoto ? ' data-photo="1"' : ""} title="${t("item.photo")}"><input type="file" data-attach-file aria-label="${t("item.photo")}" accept="image/png,image/jpeg,image/webp,image/gif" />${uiIcon("camera")}</label>
                <button class="lc-checkin__record-button" type="button" data-action="record">${isBinary ? t(atMost ? "item.recordLapse" : "item.checkin") : t("item.record")}</button>
            </div>`}
        </article>`;
}

export function renderSyncNoticeView(active: boolean): string {
    return active
        ? `<div class="lc-checkin__sync-notice" role="status" aria-live="polite">${t("msg.syncedElsewhere")}</div>`
        : "";
}

export function renderUpcomingOccasionsView(occasionStore: OccasionStore): string {
    const today = dateKey(currentCalendarDate());
    const horizonDate = new Date(currentCalendarDate().getFullYear(), currentCalendarDate().getMonth(), currentCalendarDate().getDate() + 60);
    const horizon = dateKey(horizonDate);
    const items = occasionStore.occasions.filter((item) => item.enabled)
        .map((item) => ({item, next: getOccurrenceDate(item, today)}))
        .filter((entry): entry is {item: OccasionStore["occasions"][number]; next: string} => typeof entry.next === "string" && entry.next <= horizon)
        .sort((left, right) => left.next.localeCompare(right.next))
        .slice(0, 6);
    if (!items.length) return "";
    const rows = items.map(({item, next}) => {
        const icon = item.kind === "birthday" ? "🎂" : item.kind === "anniversary" ? "💍" : "◷";
        const days = Math.max(0, daysBetweenHalfOpen(today, next) ?? 0);
        return `<div class="lc-checkin__upcoming-row"><span aria-hidden="true">${icon}</span><strong>${escapeHtml(item.name)}</strong><span>${next}</span><em>${days === 0 ? t("review.today") : t("review.daysLater", {n: days})}</em></div>`;
    }).join("");
    return rows;
}

export function renderCheckinLogView(events: readonly CheckinEvent[], items: readonly CheckinItem[]): string {
    const rowBatchSize = 6;
    const dayBatchSize = 4;
    const itemNames = new Map(items.map((item) => [item.id, item]));
    const byDay = new Map<string, CheckinEvent[]>();
    for (const event of events) {
        const day = getEventDateKey(event);
        const list = byDay.get(day);
        if (list) list.push(event);
        else byDay.set(day, [event]);
    }
    const days = [...byDay.keys()].filter((day) => day <= dateKey(currentCalendarDate())).sort((left, right) => right.localeCompare(left)).slice(0, 14);
    if (!days.length) return "";
    const hierarchy = buildCheckinLogHierarchy<CheckinEvent>(days.map((day): CheckinLogDay<CheckinEvent> => ({date: day, events: byDay.get(day) || []})));

    const renderRowBatches = (rows: string[], labelKey: string, offset = 0): string => {
        const end = Math.min(offset + rowBatchSize, rows.length);
        const visible = rows.slice(offset, end).join("");
        if (end >= rows.length) return visible;
        const remaining = rows.length - end;
        const nextCount = Math.min(rowBatchSize, remaining);
        return `${visible}<details class="lc-checkin__log-more"><summary><span>${t(labelKey, {n: nextCount, remaining})}</span><i aria-hidden="true">⌄</i></summary><div class="lc-checkin__log-more-body">${renderRowBatches(rows, labelKey, end)}</div></details>`;
    };

    const renderDay = (day: string, dayEvents: readonly CheckinEvent[], open: boolean): string => {
        const eventsForDay = dayEvents.slice().sort((left, right) => left.occurredAt.localeCompare(right.occurredAt));
        const grouped = new Map<string, CheckinEvent[]>();
        for (const event of eventsForDay) {
            const key = `${event.itemId}\u0000${event.unit}`;
            const events = grouped.get(key);
            if (events) events.push(event); else grouped.set(key, [event]);
        }
        const rows = [...grouped.values()].map((events) => {
            const first = events[0];
            const item = itemNames.get(first.itemId);
            const icon = item?.icon || "✓";
            const name = item?.name || t("review.deletedItem");
            const total = events.reduce((sum, event) => sum + event.value, 0);
            const time = (event: CheckinEvent) => new Date(event.occurredAt).toLocaleTimeString(getPluginLocale(), {hour: "2-digit", minute: "2-digit"});
            if (events.length === 1) {
                const event = first;
                /* T-1625：附件 URL 经安全门（协议白名单+转义），不通过则不渲染缩略图。 */
                const thumb = safeAttachmentUrl(event.attachment) ? `<img class="lc-checkin__log-thumb" src="${safeAttachmentUrl(event.attachment)}" alt="${t("review.logPhotoAlt")}" width="46" height="46" loading="lazy" decoding="async" />` : "";
                /* T-1490 信任层：自动完成在日志行呈现来源徽标（原因与撤销在回顾页历史行）。 */
                const trust = buildRecordTrust(event);
                const badge = trust.auto ? ` · <span class="lc-checkin__source-badge">${escapeHtml(t(trust.sourceKey))}</span>` : "";
                const displayNote = event.note ? (typeof formatSkipNoteDisplay === "function" ? formatSkipNoteDisplay(event.note) : event.note) : "";
                return `<div class="lc-checkin__log-row${event.attachment ? " has-thumb" : ""}">${thumb}<span class="lc-checkin__log-icon" aria-hidden="true">${renderIconMarkup(icon)}</span><div class="lc-checkin__log-main"><strong>${escapeHtml(name)}</strong><small>${time(event)}${badge}${displayNote ? " · " + escapeHtml(displayNote) : ""}</small></div><span class="lc-checkin__log-value">${escapeHtml(formatNumber(total))}${escapeHtml(first.unit)}</span></div>`;
            }
            const eventRows = events.map((event) => {
                const displayNote = event.note ? (typeof formatSkipNoteDisplay === "function" ? formatSkipNoteDisplay(event.note) : event.note) : "";
                return `<div class="lc-checkin__log-subrow${event.attachment ? " has-thumb" : ""}">${safeAttachmentUrl(event.attachment) ? `<img class="lc-checkin__log-thumb" src="${safeAttachmentUrl(event.attachment)}" alt="${t("review.logPhotoAlt")}" width="28" height="28" loading="lazy" decoding="async" />` : ""}<time>${time(event)}</time><span>${displayNote ? escapeHtml(displayNote) : t("review.logNoNote")}</span><strong>${escapeHtml(formatNumber(event.value))}${escapeHtml(event.unit)}</strong></div>`;
            });
            return `<details class="lc-checkin__log-group"><summary><span class="lc-checkin__log-icon" aria-hidden="true">${renderIconMarkup(icon)}</span><span class="lc-checkin__log-main"><strong>${escapeHtml(name)}</strong><small>${t("review.logEntries", {n: events.length})} · ${time(events[0])}–${time(events[events.length - 1])}</small></span><span class="lc-checkin__log-value">${escapeHtml(formatNumber(total))}${escapeHtml(first.unit)}</span><i aria-hidden="true">⌄</i></summary><div class="lc-checkin__log-group-events">${renderRowBatches(eventRows, "review.logMoreEntries")}</div></details>`;
        });
        return `<details class="lc-checkin__log-day is-folded"${open ? " open" : ""}><summary><h3>${escapeHtml(formatHistoryDate(day))}<span class="lc-checkin__log-day-count">${t("review.logDayCount", {n: eventsForDay.length})}</span></h3><i class="lc-checkin__fold-chevron" aria-hidden="true">⌄</i></summary><div class="lc-checkin__log-day-body">${renderRowBatches(rows, "review.logMoreItems")}</div></details>`;
    };

    const renderDayBatches = (weekDays: CheckinLogDay<CheckinEvent>[], offset = 0): string => {
        const end = Math.min(offset + dayBatchSize, weekDays.length);
        const visible = weekDays.slice(offset, end).map((day, index) => renderDay(day.date, day.events, offset + index === 0)).join("");
        if (end >= weekDays.length) return visible;
        const remaining = weekDays.length - end;
        const nextCount = Math.min(dayBatchSize, remaining);
        return `${visible}<details class="lc-checkin__log-more is-days"><summary><span>${t("review.logMoreDays", {n: nextCount, remaining})}</span><i aria-hidden="true">⌄</i></summary><div class="lc-checkin__log-more-body">${renderDayBatches(weekDays, end)}</div></details>`;
    };

    const compactDate = (value: string) => parseLocalDateKey(value).toLocaleDateString(getPluginLocale(), {month: "numeric", day: "numeric"});
    return `<div class="lc-checkin__log-tree">${hierarchy.map((month, monthIndex) => `<details class="lc-checkin__log-month"${monthIndex === 0 ? " open" : ""}>
        <summary><strong>${t("date.monthYear", {year: month.year, month: month.month})}</strong><span>${t("review.logPeriodCount", {days: month.dayCount, events: month.eventCount})}</span><i class="lc-checkin__fold-chevron" aria-hidden="true">⌄</i></summary>
        <div class="lc-checkin__log-month-body">${month.weeks.map((week, weekIndex) => `<details class="lc-checkin__log-week"${weekIndex === 0 ? " open" : ""}>
            <summary><strong>${t("review.logWeekTitle")} · ${escapeHtml(compactDate(week.startDate))}—${escapeHtml(compactDate(week.endDate))}</strong><span>${t("review.logPeriodCount", {days: week.days.length, events: week.eventCount})}</span><i class="lc-checkin__fold-chevron" aria-hidden="true">⌄</i></summary>
            <div class="lc-checkin__log-week-body">${renderDayBatches(week.days)}</div>
        </details>`).join("")}</div>
    </details>`).join("")}</div>`;
}

function todayGroupKeyOf(groupMode: TodayGroupMode, item: CheckinItem): string {
    if (groupMode === "none") return "__all__";
    if (groupMode === "priority") return item.priority || "medium";
    if (groupMode === "time") return item.timeSlot || "any";
    return item.group?.trim() || t("review.ungrouped");
}

function todayGroupLabelOf(groupMode: TodayGroupMode, key: string): string {
    if (groupMode === "none") return t("today.pendingItems");
    if (groupMode === "priority") return t(PRIORITY_LABELS[key as CheckinPriority] || PRIORITY_LABELS.medium);
    if (groupMode === "time") return t(TIME_SLOT_LABELS[key as CheckinTimeSlot] || TIME_SLOT_LABELS.any);
    return key;
}

function todayGroupEntries(items: CheckinItem[], ctx: TodayViewContext): [string, CheckinItem[]][] {
    const groups = new Map<string, CheckinItem[]>();
    items.forEach((item) => {
        const key = todayGroupKeyOf(ctx.todayGroupMode, item);
        const group = groups.get(key);
        if (group) group.push(item);
        else groups.set(key, [item]);
    });
    const order = ctx.todayGroupMode === "priority"
        ? ["high", "medium", "low"]
        : ctx.todayGroupMode === "time" ? ["morning", "afternoon", "evening", "any"] : [];
    return [...groups.entries()].sort(([left], [right]) => {
        if (order.length) return order.indexOf(left) - order.indexOf(right);
        if (left === t("review.ungrouped")) return 1;
        if (right === t("review.ungrouped")) return -1;
        return left.localeCompare(right, "zh-CN");
    });
}

/** 首屏列表中实际可见的待完成卡片 id（尊重分组排序与折叠状态）。 */
function visiblePendingCardIds(items: CheckinItem[], ctx: TodayViewContext): Set<string> {
    const ids = new Set<string>();
    for (const [key, groupItems] of todayGroupEntries(items, ctx)) {
        if (ctx.collapsedTodayGroups.has(`${ctx.todayGroupMode}:${key}`)) continue;
        for (const item of groupItems) ids.add(item.id);
    }
    return ids;
}

export function renderTodayGroupsView(items: CheckinItem[], date: Date, ctx: TodayViewContext): string {
    return todayGroupEntries(items, ctx).map(([key, groupItems]) => {
        const stateKey = `${ctx.todayGroupMode}:${key}`;
        const collapsed = ctx.collapsedTodayGroups.has(stateKey);
        return `<section class="lc-checkin__group">
                <button class="lc-checkin__group-header" type="button" data-group-toggle="${escapeHtml(stateKey)}" aria-expanded="${!collapsed}">
                    <span>${escapeHtml(todayGroupLabelOf(ctx.todayGroupMode, key))}</span><em>${groupItems.length}</em><i aria-hidden="true">${uiIcon("forward")}</i>
                </button>
                <div class="lc-checkin__group-items${groupItems.length === 1 ? " lc-checkin__group-items--single" : groupItems.length === 2 ? " lc-checkin__group-items--pair" : ""}" ${collapsed ? "hidden" : ""}>${groupItems.map((item) => renderItemView(item, date, ctx)).join("")}</div>
            </section>`;
    }).join("");
}

/** T-1420 今日行动台摘要条：只读 console——呈现完成进度、跳过数、下一步与专注降级提示；
    记录仍走原卡片路径（撤销/失败回滚不变），条目呈现不复制优先提醒卡（只计数）。 */
function renderTodayDashboardStrip(
    dashboard: TodayDashboard,
    nextItemOrName: CheckinItem | string | undefined,
    focusCandidate?: CheckinItem,
    foldedPriorityEntries?: ReturnType<typeof selectTodayPriorityEntries>,
    holdingOnly = false,
    nextItemVisibleInList = false,
): string {
    if (!dashboard.totals.scheduled) return "";
    /* 打卡-02：下一步任务已在首屏卡片列表中展示时不再重复渲染 hero，保证同一任务只出现一次。 */
    if (nextItemVisibleInList && dashboard.nextAction?.type === "record") return "";
    /* T-1577：行动台收束为「下一步」行动条——进度展示唯一归 overview 大环
       （原环+总数重复已并入 overview 计数）；跳过计数与专注警告为行动台独有信息保留；
       记录仍走原卡片路径（撤销/失败回滚不变）。 */
    const nextItem = typeof nextItemOrName === "object" ? nextItemOrName : undefined;
    const nextItemName = typeof nextItemOrName === "string" ? nextItemOrName : nextItem?.name;
    const nextLine = dashboard.nextAction?.type === "record" && nextItemName
        ? `<span class="lc-checkin__console-next">${t("today.consoleNext", {name: escapeHtml(nextItemName)})}</span>`
        : dashboard.nextAction?.type === "review"
            ? `<span class="lc-checkin__console-next">${t(holdingOnly ? "today.consoleHoldingOnly" : "today.consoleAllDone")}</span>`
            : "";
    if (!nextLine && !dashboard.totals.skipped && dashboard.focus.available) return "";

    const auxiliary = (dashboard.totals.skipped || !dashboard.focus.available) ? `
        <div class="lc-checkin__console-aux">
            ${dashboard.totals.skipped ? `<span class="lc-checkin__console-skipped">${t("today.consoleSkipped", {count: dashboard.totals.skipped})}</span>` : ""}
            ${!dashboard.focus.available ? `<span class="lc-checkin__console-focus-warning">${t("today.consoleFocusMissing")}</span>` : ""}
        </div>` : "";

    if (dashboard.nextAction?.type === "record" && nextItem) {
        const isFocusable = focusCandidate?.id === nextItem.id;
        const firstPriority = foldedPriorityEntries?.[0];
        const priorityAttrs = firstPriority && foldedPriorityEntries
            ? ` data-priority-reminder data-priority-count="${foldedPriorityEntries.length}" data-priority-digest="${escapeHtml(JSON.stringify(foldedPriorityEntries.map((item) => [item.id, item.title, item.status, item.dueDate])))}" data-priority-announcement="${escapeHtml(t("today.priorityAnnouncement", {n: foldedPriorityEntries.length, name: firstPriority.title, state: firstPriority.status === "overdue" ? t("today.priorityOverdue") : t("today.priorityToday")}))}"`
            : "";
        const reminderLink = firstPriority && foldedPriorityEntries
            ? `<button class="lc-checkin__text-button lc-checkin__reminder-view-all" type="button" data-action="summary" data-reminder-center-link aria-label="${escapeHtml(t("today.priorityViewAll"))}" title="${escapeHtml(t("today.priorityViewAll"))}">${uiIcon("forward")}<span class="lc-checkin__reminder-view-all-label">${t("today.priorityViewAll")}</span></button>`
            : "";
        const scrollLabel = t("today.atMostHeroView");
        return `<section class="lc-checkin__console lc-checkin__next-hero" data-today-dashboard${priorityAttrs} aria-label="${t("today.consoleNextAria")}">
            <div class="lc-checkin__next-hero-main">
                <span class="lc-checkin__next-hero-icon" aria-hidden="true">${escapeHtml(nextItem.icon || "🎯")}</span>
                <div class="lc-checkin__next-hero-info">
                    <span class="lc-checkin__next-hero-eyebrow">${t("today.consoleNextAria")}</span>
                    <strong class="lc-checkin__next-hero-title">${escapeHtml(nextItem.name)}</strong>
                </div>
            </div>
            <div class="lc-checkin__next-hero-actions">
                ${nextItem.direction === "atMost"
                    ? `<button type="button" class="lc-checkin__hero-btn-secondary" data-hero-scroll="${escapeHtml(nextItem.id)}" aria-label="${escapeHtml(scrollLabel + " · " + nextItem.name)}">
                        <span>⚠️ ${escapeHtml(scrollLabel)}</span>
                    </button>`
                    : `<button type="button" class="lc-checkin__hero-btn-primary" data-hero-record="${escapeHtml(nextItem.id)}" aria-label="${escapeHtml(t("item.checkin") + " · " + nextItem.name)}">
                        ${uiIcon("check")}<span>${t("item.checkin")}</span>
                    </button>`}
                ${isFocusable ? `<button type="button" class="lc-checkin__hero-btn-secondary" data-overview-focus="${escapeHtml(nextItem.id)}" aria-label="${escapeHtml(t("item.focus") + " · " + nextItem.name)}">
                    ${uiIcon("timer")}<span>${t("item.focus")}</span>
                </button>` : ""}
                ${reminderLink}
            </div>
            ${auxiliary}
        </section>`;
    }

    if (dashboard.nextAction?.type === "review") {
        return `<section class="lc-checkin__console lc-checkin__next-hero is-all-done" data-today-dashboard aria-label="${t("today.consoleNextAria")}">
            <div class="lc-checkin__next-hero-main">
                <span class="lc-checkin__next-hero-icon" aria-hidden="true">${holdingOnly ? "🛡️" : "🎉"}</span>
                <div class="lc-checkin__next-hero-info">
                    <strong class="lc-checkin__next-hero-title">${t(holdingOnly ? "today.atMostHoldingTitle" : "today.allDone")}</strong>
                    <span class="lc-checkin__console-next">${t(holdingOnly ? "today.consoleHoldingOnly" : "today.consoleAllDone")}</span>
                </div>
            </div>
            ${auxiliary}
        </section>`;
    }

    return `<section class="lc-checkin__console" data-today-dashboard aria-label="${t("today.consoleNextAria")}">${nextLine}${dashboard.totals.skipped ? `<span class="lc-checkin__console-skipped">${t("today.consoleSkipped", {count: dashboard.totals.skipped})}</span>` : ""}${!dashboard.focus.available ? `<span class="lc-checkin__console-focus-warning">${t("today.consoleFocusMissing")}</span>` : ""}</section>`;
}

export function renderTodayView(ctx: TodayViewContext): string {
    const now = currentCalendarDate();
    const activeItems = ctx.store.items.filter((item) => !item.archived);
    const scheduledItems = ctx.store.items.filter((item) => !item.archived && isItemAvailableOnDate(item, now) && isScheduledToday(item, now));
    const quickEntry = ctx.quickEntryNlp === false || !ctx.todayQuery.trim() ? undefined : applyQuickEntryCancellations(parseQuickEntryText(ctx.todayQuery, dateKey(now)), ctx.quickEntryCancelled || []);
    const query = (quickEntry?.tokens.length ? quickEntry.remainder : ctx.todayQuery).trim().toLocaleLowerCase();
    const visibleItems = query
        ? scheduledItems.filter((item) => `${item.name} ${item.group || ""}`.toLocaleLowerCase().includes(query))
        : scheduledItems;
    const filteredItems = ctx.pendingOnly ? visibleItems.filter((item) => !isComplete(ctx.store, item, now)) : visibleItems;
    const pendingItems = sortCheckinItems(filteredItems.filter((item) => !isComplete(ctx.store, item, now)), ctx.todaySortMode);
    const completedItems = sortCheckinItems(filteredItems.filter((item) => isComplete(ctx.store, item, now)), ctx.todaySortMode);
    const holdingCount = completedItems.filter((item) => getItemDirectionForDate(item, now) === "atMost").length;
    const doneCount = completedItems.length - holdingCount;
    const completedSectionTitle = holdingCount > 0 && doneCount === 0
        ? t("today.atMostHoldingTitle")
        : t("today.completed");
    const completedSectionCount = holdingCount > 0 && doneCount > 0
        ? t("today.completedHolding", {done: doneCount, holding: holdingCount})
        : holdingCount > 0 && doneCount === 0
            ? t("today.holdingCount", {n: holdingCount})
            : `${completedItems.length}`;
    const quickEntryTargetId = quickEntry && resolveQuickEntryRecordTarget(quickEntry, dateKey(now), scheduledItems.map((item) => {
        const revision = getItemRevisionForDate(item, now);
        return {id: item.id, name: item.name, kind: revision.kind, unit: revision.unit, direction: item.direction};
    }));
    const quickEntryTarget = pendingItems.find((item) => item.id === quickEntryTargetId);
    /* OPT-02 / 打卡-01：今日进度只计主动完成；atMost「守住」单独显示，不再把 0 条记录算成完成。
       顺延/守住项也不计入「应做」，与移动顶栏 todayProgressLabel 共用同一投影。 */
    const todayProgress = summarizeTodayProgress(ctx.store, now);
    const holdingProgressCount = todayProgress.holding;
    const holdingOnlyAllDone = todayProgress.total > 0 && holdingProgressCount === todayProgress.total;
    const completed = todayProgress.done;
    const dueCount = todayProgress.due;
    const completionRate = todayProgress.percent;
    /* T-1420 今日行动台投影：事实经 model 单一实现计算，编排排序委托投影层。
       T-1610：单项目切片经 today-fact 取当日生效修订的目标/单位/类型，不再混用 item 级现值。 */
    const priorityEntries = /* contract anchor: attention: selectTodayPriorityEntries */ selectTodayPriorityEntries(ctx.store, ctx.occasionStore, now, ctx.reminderUserActions || [], ctx.timeZone);
    const dashboard = buildTodayDashboard({
        today: dateKey(now),
        items: scheduledItems.map((item) => buildTodayItemFact({item, date: now, store: ctx.store, streak: ctx.currentStreaks.get(item.id)})),
        attention: priorityEntries.map((entry) => ({
            id: entry.id,
            title: entry.title,
            severity: entry.status === "overdue" ? "overdue" as const : "today" as const,
            daysUntil: entry.daysUntil,
        })),
        focus: {available: ctx.focusAvailable === true},
    });
    const nextActionItem = dashboard.nextAction?.type === "record" && ctx.todaySortMode === "manual" && pendingItems.length > 0
        ? (pendingItems.find((item) => getItemDirectionForDate(item, now) !== "atMost") || pendingItems[0])
        : (dashboard.nextAction?.itemId ? scheduledItems.find((item) => item.id === dashboard.nextAction?.itemId) : undefined);
    const visiblePendingIds = visiblePendingCardIds(pendingItems, ctx);
    const nextActionVisibleInList = Boolean(nextActionItem && visiblePendingIds.has(nextActionItem.id));
    const heroTaskItem = !nextActionVisibleInList && dashboard.nextAction?.type === "record" ? nextActionItem : undefined;
    /* 打卡-02：同一任务在首屏只展示一次——规划在卡片列表中的下一步不再重复 hero；
       打卡类优先提醒若指向已可见卡片或已展示的 hero 任务，则不再重复标题。 */
    const displayPriorityEntries = priorityEntries.filter((entry) => {
        if (entry.source !== "checkin") return true;
        if (visiblePendingIds.has(entry.sourceId)) return false;
        if (heroTaskItem && entry.sourceId === heroTaskItem.id) return false;
        return true;
    });
    const focusCandidate = pendingItems.find((item) => {
        const kind = getItemRevisionForDate(item, now).kind;
        return item.direction !== "atMost" && (kind === "duration" || item.completionSource === "tomato" && kind !== "binary");
    });
    /* 概览专注卡也只在候选任务未以卡片形式出现时展示，避免任务名重复。 */
    const overviewFocusItem = focusCandidate && !visiblePendingIds.has(focusCandidate.id) ? focusCandidate : undefined;
    const foldPriorityIntoHero = Boolean(
        !ctx.isMobile
        && heroTaskItem
        && !displayPriorityEntries.some((entry) => entry.source === "occasion"),
    );
    const dashboardStrip = renderTodayDashboardStrip(
        dashboard,
        nextActionItem || (dashboard.nextAction?.itemId ? scheduledItems.find((item) => item.id === dashboard.nextAction?.itemId)?.name : undefined),
        focusCandidate,
        foldPriorityIntoHero ? displayPriorityEntries : undefined,
        holdingOnlyAllDone,
        nextActionVisibleInList,
    );
    const weekStrip = Array.from({length: 7}, (_, index) => {
        const day = new Date(now);
        day.setDate(now.getDate() - (6 - index));
        const dayItems = ctx.store.items.filter((item) => !item.archived && isItemAvailableOnDate(item, day) && isScheduledToday(item, day));
        const done = dayItems.filter((item) => isComplete(ctx.store, item, day)).length;
        const status = !dayItems.length ? "empty" : done === dayItems.length ? "complete" : done ? "partial" : "pending";
        const isToday = dateKey(day) === dateKey(now);
        /* T-1775：有内容的日格是可达日期入口——点击进回顾按日筛选该日记录与日级分母，
           返回保留今日筛选与滚动；空日格保持不可交互。文字状态对齐审计口径：
           无排期日/待记录/部分达成/全部完成 + 戒除破戒后缀。 */
        const statusKey = `today.chipStatus.${status}`;
        const hasLapse = status !== "empty" && dayItems.some((item) => getItemDirectionForDate(item, day) === "atMost"
            && getEventsForDay(ctx.store, item.id, day).some((event) => !isSkipEvent(event)));
        const stateText = `${t(statusKey)}${hasLapse ? ` · ${t("today.chipLapse")}` : ""}`;
        const chipTitle = `${escapeHtml(t("date.chipTitle", {date: day.toLocaleDateString(getPluginLocale(), {month: "long", day: "numeric"}), done, total: dayItems.length}))} · ${escapeHtml(stateText)}`;
        const chipBody = `<small>${day.toLocaleDateString(getPluginLocale(), {weekday: "short"})}</small><strong>${day.getDate()}</strong><i aria-hidden="true"></i>`;
        if (!dayItems.length) {
            return `<span class="lc-checkin__day-chip is-${status} ${isToday ? "is-today" : ""}" title="${chipTitle}">${chipBody}</span>`;
        }
        return `<button class="lc-checkin__day-chip is-${status} ${isToday ? "is-today" : ""}" type="button" data-week-strip-date="${escapeHtml(dateKey(day))}" title="${chipTitle}" aria-label="${chipTitle}">${chipBody}</button>`;
    }).join("");
    const emptyProgressTitle = ctx.pendingOnly
        ? t("today.pendingEmpty")
        : query ? t("today.queryCompleted") : holdingOnlyAllDone ? t("today.atMostHoldingTitle") : t("today.allDone");
    const date = now.toLocaleDateString(getPluginLocale(), {month: "long", day: "numeric", weekday: "long"});
    const onboardingSkipped = ctx.firstSuccessSkipped === true;
    const list = !activeItems.length && ctx.store.items.length ? `
            <div class="lc-checkin__empty">
                <div class="lc-checkin__empty-mark">${uiIcon("archive")}</div>
                <div class="lc-checkin__empty-title">${t("today.emptyActiveTitle")}</div>
                <div class="lc-checkin__empty-description">${t("today.emptyActiveDesc")}</div>
                <div class="lc-checkin__empty-actions"><button class="lc-checkin__text-button" type="button" data-action="archived">${t("today.viewArchived")}</button><button class="lc-checkin__text-button" type="button" data-action="add">${t("nav.add")}</button></div>
            </div>` : !activeItems.length ? `
            <div class="lc-checkin__empty${onboardingSkipped ? "" : " lc-checkin__empty--onboard"}">
                <div class="lc-checkin__empty-mark">${uiIcon("insight")}</div>
                <div class="lc-checkin__empty-title">${t("today.emptyOnboardTitle")}</div>
                <div class="lc-checkin__empty-description">${t(onboardingSkipped ? "today.emptyNewDesc" : "today.emptyOnboardDesc")}</div>
                ${onboardingSkipped ? "" : `<ol class="lc-checkin__onboard-steps">
                    <li><span class="lc-checkin__onboard-num" aria-hidden="true">1</span><div><strong>${t("today.step1Title")}</strong><small>${t("today.step1Desc")}</small></div></li>
                    <li><span class="lc-checkin__onboard-num" aria-hidden="true">2</span><div><strong>${t("today.step2Title")}</strong><small>${t("today.step2Desc")}</small></div></li>
                    <li><span class="lc-checkin__onboard-num" aria-hidden="true">3</span><div><strong>${t("today.step3Title")}</strong><small>${t("today.step3Desc", {checkin: t("item.checkin"), entry: t("item.exactShort"), duration: t("item.manualShort")})}</small></div></li>
                </ol>`}
                ${onboardingSkipped ? "" : `<details class="lc-checkin__onboard-features">
                    <summary>${t("today.featureOverviewTitle")}</summary>
                    <ul>
                        <li><strong>${t("nav.today")}</strong><span>${t("today.featureToday")}</span></li>
                        <li><strong>${t("nav.review")}</strong><span>${t("today.featureReview")}</span></li>
                        <li><strong>${t("nav.occasions")}</strong><span>${t("today.featureOccasions")}</span></li>
                        <li><strong>${t("nav.more")}</strong><span>${t("today.featureMore")}</span></li>
                    </ul>
                </details>`}
                <button class="lc-checkin__primary-button lc-checkin__onboard-start" type="button" data-action="add">${t("today.addFirst")}</button>
                <div class="lc-checkin__empty-actions lc-checkin__sample-habits" data-sample-habits>
                    <span class="lc-checkin__sample-habits-label">${t("today.sampleHabitsTitle")}</span>
                    ${SAMPLE_HABITS.map((habit) => `<button class="lc-checkin__text-button lc-checkin__sample-habit" type="button" data-action="sample-habit" data-sample-habit="${escapeHtml(habit.name)}">${habit.icon} ${escapeHtml(templateName({name: habit.name}))}</button>`).join("")}
                </div>
                ${onboardingSkipped ? "" : `<button class="lc-checkin__text-button lc-checkin__onboard-skip" type="button" data-action="skip-onboard">${t("today.onboardSkip")}</button>`}
            </div>` : !scheduledItems.length ? `
            <div class="lc-checkin__empty">
                <div class="lc-checkin__empty-mark">${uiIcon("timer")}</div>
                <div class="lc-checkin__empty-title">${t("today.emptyScheduledTitle")}</div>
                <div class="lc-checkin__empty-description">${t("today.emptyScheduledDesc")}</div>
                <div class="lc-checkin__empty-actions"><button class="lc-checkin__text-button" type="button" data-action="history">${t("today.viewHistory")}</button><button class="lc-checkin__text-button" type="button" data-action="add">${t("nav.add")}</button></div>
            </div>` : !visibleItems.length ? `
            <div class="lc-checkin__today-search-empty">
                <span>${uiIcon("search")}</span><strong>${t("today.searchEmpty")}</strong><small>${t("today.searchEmptyHint")}</small>
                <button class="lc-checkin__text-button" type="button" data-action="clear-search">${t("today.clearFilter")}</button>
            </div>` : `${pendingItems.length
            ? renderTodayGroupsView(pendingItems, now, ctx)
            : `<div class="lc-checkin__all-done"><span>${uiIcon("check")}</span><strong>${emptyProgressTitle}</strong></div>`}
            ${completedItems.length ? `<section class="lc-checkin__completed-section" data-expanded="${!ctx.completedCollapsed}">
                <button class="lc-checkin__section-toggle" type="button" data-action="toggle-completed" aria-expanded="${!ctx.completedCollapsed}" aria-controls="lc-completed-items-section">
                    <span class="lc-checkin__section-title"><i>${uiIcon("check")}</i> ${completedSectionTitle}</span>
                    <span class="lc-checkin__section-count">${completedSectionCount}</span>
                    <span class="lc-checkin__chevron">${ctx.completedCollapsed ? "⌄" : "⌃"}</span>
                </button>
                <div class="lc-checkin__group-items${completedItems.length === 1 ? " lc-checkin__group-items--single" : completedItems.length === 2 ? " lc-checkin__group-items--pair" : ""}" id="lc-completed-items-section" ${ctx.completedCollapsed ? "hidden" : ""}>${completedItems.map((item) => renderItemView(item, now, ctx)).join("")}</div>
            </section>` : ""}`;
    const recentRecord = renderRecentRecordView(ctx.recentRecord, ctx.recentRecord?.eventId ? getEventById(ctx.store, ctx.recentRecord.eventId) : undefined, ctx.reducedMotion);
    const saveStatus = renderSaveStatusView(ctx.saveState);
    const thTasksForToday = ctx.taskHorizonTodayMixed ? (ctx.taskHorizonTodayTasks || []) : [];
    const occasionBanner = renderOccasionBannerView(ctx.occasionStore, now, thTasksForToday, Boolean(ctx.taskHorizonTodayMixed && ctx.taskHorizonAvailable), ctx.federatedOccasions);
    const priorityReminder = foldPriorityIntoHero
        ? ""
        : renderPriorityReminderView(ctx.store, ctx.occasionStore, now, ctx.reminderUserActions || [], ctx.priorityReminderExpanded === true, ctx.reminderQuiet === true, displayPriorityEntries, ctx.timeZone);
    /* 打卡-02：首屏只保留「概览」与「今日重点」两层。下一步 hero（需要时）、
       优先提醒与重要日子横幅统一收进同一重点层；移动端 hero 由 CSS 隐藏，不再生成空层。 */
    const heroStripVisible = Boolean(dashboardStrip) && !(ctx.isMobile && dashboardStrip.includes("lc-checkin__next-hero"));
    const focusParts = [heroStripVisible ? dashboardStrip : "", priorityReminder, occasionBanner].filter(Boolean);
    const todayFocus = focusParts.length ? `<div class="lc-checkin__today-focus" data-today-focus>${focusParts.join("")}</div>` : "";
    const streakRepairCards = ctx.streakRepairs && ctx.streakRepairs.length
        ? `<section class="lc-checkin__streak-repair" aria-label="${t("today.streakRepairSectionAria")}">${ctx.streakRepairs.slice(0, 1).map((rep) => {
            const freezesUsed = getMonthlyStreakFreezeCount(ctx.streakFreezePeriods, rep.yesterdayKey.slice(0, 7));
            const freezesRemaining = Math.max(0, MONTHLY_STREAK_FREEZE_LIMIT - freezesUsed);
            const freezeBtn = freezesRemaining > 0
                ? `<button type="button" class="lc-checkin__secondary-button lc-checkin__streak-freeze-btn" data-action="apply-streak-freeze" data-item-id="${escapeHtml(rep.item.id)}" data-target-date="${escapeHtml(rep.yesterdayKey)}" title="${escapeHtml(t("today.streakFreezeHint", {remaining: freezesRemaining}))}">🛡️ ${t("today.streakFreezeBtn", {remaining: freezesRemaining})}</button>`
                : "";
            const repairDate = rep.yesterdayKey.slice(5);
            const repairPrompt = rep.exhausted
                ? t("today.streakRepairExhausted", {date: repairDate})
                : t("today.streakRepairPrompt", {date: repairDate});
            return `
            <div class="lc-checkin__streak-repair-card${rep.exhausted ? " is-exhausted" : ""}" data-streak-repair-card data-repair-item-id="${escapeHtml(rep.item.id)}" data-repair-date="${escapeHtml(rep.yesterdayKey)}">
                <div class="lc-checkin__streak-repair-content">
                    <span class="lc-checkin__streak-repair-badge" aria-hidden="true">${rep.exhausted ? "🌱" : "🩹"}</span>
                    <div class="lc-checkin__streak-repair-text">
                        <strong>${escapeHtml(rep.item.name)}</strong>
                        <span>${escapeHtml(repairPrompt)}</span>
                    </div>
                </div>
                <div class="lc-checkin__streak-repair-actions">
                    ${freezeBtn}
                    ${rep.exhausted
                        ? `<button type="button" class="lc-checkin__text-button lc-checkin__streak-repair-btn" disabled>${t("today.streakRepairExhaustedBtn")}</button>`
                        : `<button type="button" class="lc-checkin__primary-button lc-checkin__streak-repair-btn" data-action="streak-repair" data-item-id="${escapeHtml(rep.item.id)}">${t("today.streakRepairBtn")}</button>`
                    }
                </div>
                <button type="button" class="lc-checkin__text-button lc-checkin__streak-repair-toggle" data-action="toggle-streak-repair" aria-expanded="true" aria-label="${escapeHtml(t("today.streakRepairCollapse"))}" title="${escapeHtml(t("today.streakRepairCollapse"))}">
                    <span class="lc-checkin__streak-repair-toggle-expanded" aria-hidden="true">⌃</span>
                    <span class="lc-checkin__streak-repair-toggle-collapsed">${escapeHtml(t("today.streakRepairCollapsedLabel", {date: repairDate}))} · ${escapeHtml(t("today.streakRepairExpand"))}</span>
                </button>
            </div>`;
        }).join("")}</section>`
        : "";
    const todayStr = dateKey(now);
    const activeFreeze = findActiveGlobalFreezePeriod(ctx.streakFreezePeriods, todayStr);
    const freezeBanner = activeFreeze
        ? `<div class="lc-checkin__freeze-banner" role="status"><span class="lc-checkin__freeze-icon" aria-hidden="true">🧊</span><div class="lc-checkin__freeze-text"><strong>${t("today.freezeBannerTitle")}</strong><span>${t("today.freezeBannerDesc", {start: activeFreeze.startDate, end: activeFreeze.endDate, reason: activeFreeze.reason ? ` · ${escapeHtml(activeFreeze.reason)}` : ""})}</span></div></div>`
        : "";
    const swipeTip = `<div class="lc-checkin__swipe-tip" data-swipe-tip hidden><span>${t("today.swipeBackfillHint")} · ${t("today.swipeSkipHint")} · ⋯ ${t("today.menuBackfill")}</span><button type="button" class="lc-checkin__text-button" data-swipe-tip-close aria-label="${t("common.close")}">${t("common.close")}</button></div>`;
    const hasOverviewStreak = ctx.bestStreakValue > 1 && Boolean(ctx.bestStreakItem);
    const hasOverviewFocus = Boolean(overviewFocusItem);
    const overviewClasses = [
        "lc-checkin__overview",
        hasOverviewStreak ? "lc-checkin__overview--has-streak" : "",
        hasOverviewFocus ? "lc-checkin__overview--has-focus" : "",
    ].filter(Boolean).join(" ");
    const hasAllDoneCard = activeItems.length > 0 && scheduledItems.length > 0 && visibleItems.length > 0 && pendingItems.length === 0;
    const todayClasses = [
        "lc-checkin",
        "lc-checkin--today",
        "tomato-keep-opaque",
        hasAllDoneCard ? "lc-checkin--all-done" : "",
        ctx.pendingOnly ? "is-filters-open" : "",
    ].filter(Boolean).join(" ");
    const thisDayHtml = renderThisDayHistoryView(ctx.store, ctx.occasionStore, now);
    const weekLoadHtml = renderWeekLoadView(ctx.store, now);
    const listClasses = [
        "lc-checkin__list",
        thisDayHtml ? "lc-checkin__list--has-this-day" : "",
        weekLoadHtml ? "lc-checkin__list--has-week-load" : "",
    ].filter(Boolean).join(" ");
    return `<div class="${todayClasses}" data-density="${scheduledItems.length > 12 ? "compact" : "comfortable"}" data-bulk="${ctx.bulkMode}" data-appearance="${ctx.appearance}" data-reduced-motion="${ctx.reducedMotion}">
            <header class="lc-checkin__header">
                <div class="lc-checkin__header-titles">
                    <h1 class="lc-checkin__title">${t("today.title")}</h1>
                    <span class="lc-checkin__header-date">${escapeHtml(date)}</span>
                </div>
                <div class="lc-checkin__header-actions">
                    ${renderDailyNoteEntry({text: t("today.openDailyNoteShort"), ariaLabel: t("today.openDailyNote")})}
                    ${ctx.supportsCustomTab ? `<button class="lc-checkin__small-button" type="button" data-action="open-tab" aria-label="${t("today.openTab")}" title="${t("today.openTab")}">${uiIcon("external")}</button>` : ""}
                    <button class="lc-checkin__icon-button" type="button" data-action="add" aria-label="${t("editor.create")}" title="${t("editor.create")}">${uiIcon("add")}<span>${t("editor.create")}</span></button>
                </div>
            </header>
            <section class="${overviewClasses}" aria-label="${t("today.progressAria")}">
                <div class="lc-checkin__overview-progress"><div><span class="lc-checkin__overview-label" title="${t("today.progressAria")}">${t("today.progressLabel")}</span><span class="lc-checkin__count" role="status" aria-label="${t("today.progressAria")}"><small class="lc-checkin__count-label">${t("today.doneLabel")}</small>${completed}<span class="lc-checkin__count-sep">/</span><small class="lc-checkin__count-label">${t("today.dueLabel")}</small>${dueCount}</span><span class="lc-checkin__overview-caption">${t("today.atYourPace")}</span>${holdingProgressCount ? `<span class="lc-checkin__overview-caption lc-checkin__overview-holding">${t("today.progressNotCounted", {n: holdingProgressCount})}</span>` : ""}</div><span class="lc-checkin__overview-ring" aria-hidden="true" style="--overview-progress: ${completionRate}%">${completionRate}%</span><div class="lc-checkin__progress" aria-hidden="true"><span style="width: ${completionRate}%"></span></div></div>
                ${ctx.bestStreakValue > 1 && ctx.bestStreakItem ? `<div class="lc-checkin__overview-streak"><span class="lc-checkin__overview-label">${t("today.bestStreakTitle")}</span><strong>${ctx.bestStreakValue} <small>${t("common.days")}</small></strong></div>` : ""}
                ${overviewFocusItem ? `<div class="lc-checkin__overview-focus"><span class="lc-checkin__overview-label">${t("today.focusMoment")}</span><strong>${escapeHtml(overviewFocusItem.name)}</strong><button type="button" class="lc-checkin__text-button" data-overview-focus="${escapeHtml(overviewFocusItem.id)}">${uiIcon("timer")}${t("item.focus")}</button></div>` : ""}
                ${ctx.weekStripVisible ? `<section class="lc-checkin__week-strip" aria-label="${t("today.weekStripAria")}">${weekStrip}</section>` : ""}
            </section>
            ${streakRepairCards}
            ${freezeBanner}
            ${swipeTip}
            ${todayFocus}
            ${saveStatus}
            ${scheduledItems.length ? `<div class="lc-checkin__organize${!ctx.todayQuery ? " is-query-empty" : ""}">
                <label class="lc-checkin__today-search${ctx.todayQuery ? " lc-checkin__today-search--has-clear" : ""}"><span aria-hidden="true">${uiIcon("search")}</span><input data-today-search type="search" value="${escapeHtml(ctx.todayQuery)}" placeholder="${t("today.filterPlaceholder")}" aria-label="${t("today.filterPlaceholder")}" enterkeyhint="search" autocapitalize="off" autocorrect="off" spellcheck="false" />${ctx.todayQuery ? `<button type="button" data-action="clear-search" aria-label="${t("today.clearFilter")}" title="${t("today.clearFilter")}">${uiIcon("close")}</button>` : ""}</label>
                ${renderQuickEntryPreview(quickEntry, quickEntryTarget)}
                <details class="lc-checkin__today-filters" data-today-filters ${ctx.pendingOnly ? "open" : ""}><summary>${ctx.pendingOnly ? t("today.filterActive") : t("today.filter")}</summary><div class="lc-checkin__today-filter-fields"><label><span>${t("today.group")}</span><select data-group-mode aria-label="${t("today.groupMode")}">
                    <option value="none" ${ctx.todayGroupMode === "none" ? "selected" : ""}>${t("set.groupNone")}</option>
                    <option value="group" ${ctx.todayGroupMode === "group" ? "selected" : ""}>${t("today.groupCustom")}</option>
                    <option value="time" ${ctx.todayGroupMode === "time" ? "selected" : ""}>${t("today.groupTime")}</option>
                    <option value="priority" ${ctx.todayGroupMode === "priority" ? "selected" : ""}>${t("today.groupPriority")}</option>
                </select></label><label><span>${t("today.sortLabel")}</span><select data-sort-mode aria-label="${t("today.sortAria")}">${Object.entries(SORT_LABELS).map(([value, label]) => `<option value="${value}" ${ctx.todaySortMode === value ? "selected" : ""}>${t(label)}</option>`).join("")}</select></label><button class="lc-checkin__filter-toggle ${ctx.pendingOnly ? "is-active" : ""}" type="button" data-action="toggle-pending-only" aria-pressed="${ctx.pendingOnly}">${t("today.pendingOnly")}</button></div></details>
                <button class="lc-checkin__filter-toggle ${ctx.bulkMode ? "is-active" : ""}" type="button" data-action="toggle-bulk" aria-pressed="${ctx.bulkMode}">${t("today.bulk")}</button>
            </div>` : ""}
            ${ctx.bulkMode ? `<div class="lc-checkin__bulk-bar" data-bulk-toolbar role="toolbar" aria-label="${t("today.bulkAria")}">
                <strong data-bulk-selected-count role="status" aria-live="polite" aria-atomic="true">${t("today.bulkSelectedCount", {n: ctx.bulkSelected.size})}</strong>
                <button class="lc-checkin__text-button" type="button" data-action="bulk-all">${t("today.bulkAll")}</button>
                <button class="lc-checkin__text-button" type="button" data-action="bulk-complete" data-bulk-selection-action ${ctx.bulkSelected.size ? "" : "disabled"}>${t("today.bulkComplete")}</button>
                <button class="lc-checkin__text-button" type="button" data-action="bulk-skip" data-bulk-selection-action ${ctx.bulkSelected.size ? "" : "disabled"}>${t("today.bulkSkip")}</button>
                <button class="lc-checkin__text-button" type="button" data-action="bulk-archive" data-bulk-selection-action ${ctx.bulkSelected.size ? "" : "disabled"}>${t("today.bulkArchive")}</button>
                <button class="lc-checkin__text-button" type="button" data-action="bulk-delete" data-bulk-selection-action ${ctx.bulkSelected.size ? "" : "disabled"}>${t("today.bulkDelete")}</button>
                <button class="lc-checkin__text-button" type="button" data-action="bulk-exit">${t("today.bulkExit")}</button>
            </div>` : ""}
            ${ctx.celebration ? `<div class="lc-checkin__celebration" role="status"><span class="lc-checkin__celebration-icon" aria-hidden="true">🎉</span><span>${escapeHtml(t("today.focusCelebration", {message: ctx.celebration.message, name: ctx.celebration.itemName}))}</span></div>` : ""}
            <main class="${listClasses}">${list}${renderOffScheduleSection(collectOffScheduleItems(ctx.store, now))}${renderTodayLifelogTimelineView(ctx.store, now, ctx.todayLifelogFoldOpen)}${renderTodayEcosystemActivityView(ctx.ecosystemActivityOpen, ctx.todayAiPolishedSummary, {loading: ctx.todayAiPolishLoading, guide: ctx.todayAiPolishGuide, destinationLabel: ctx.aiDestinationLabel, draft: ctx.todayAiPolishDraft})}${thisDayHtml}${weekLoadHtml}</main>
	            ${recentRecord}
	        </div>`;
}

/** T-2060：Today 首页“全家桶生态活动流 (lvActivity)”折叠时间轴与一键日记编纂 */
export function renderTodayEcosystemActivityView(
    open = false,
    todayAiPolishedSummary?: string,
    options?: { loading?: boolean; guide?: string; destinationLabel?: string; draft?: string },
): string {
    let records: LvActivityRecord[] = [];
    let stats: Record<string, number> = {};
    try {
        records = lvActivity.getTodayRecords();
        stats = lvActivity.getDailyStats();
    } catch {
        records = [];
        stats = {};
    }
    const categoryIcons: Record<string, string> = {
        habit: "✅",
        clip: "🔖",
        exam: "📝",
        card: "🎴",
        task: "📌",
        contact: "👥",
        note: "💡",
    };
    const rows = records.map((entry) => {
        const icon = categoryIcons[entry.category] || "🔹";
        const link = entry.linkBlockId ? `<a class="lc-checkin__activity-link" data-link-block-id="${escapeHtml(entry.linkBlockId)}" title="${escapeHtml(t("today.viewSiyuanBlock"))}">🔗</a>` : "";
        const detail = entry.detail ? `<span class="lc-checkin__lifelog-detail">${escapeHtml(entry.detail)}</span>` : "";
        return `<li class="lc-checkin__lifelog-row"><time>${escapeHtml(entry.timeStr)}</time><div><span class="lc-checkin__activity-badge">[${escapeHtml(entry.source)}]</span> <strong>${icon} ${escapeHtml(entry.title)}</strong>${detail}</div>${link}</li>`;
    }).join("");
    const bodyContent = records.length
        ? `<ol class="lc-checkin__lifelog-timeline" role="list">${rows}</ol>`
        : `<p class="lc-checkin__lifelog-empty-hint">${t("today.ecosystemActivityEmpty")}</p>`;

    const statsBar = (records.length > 0 || (stats.total || 0) > 0) ? `
        <div class="lc-checkin__today-lifelog-stats" data-ecosystem-daily-stats>
            <span class="lc-checkin__activity-badge">${t("today.ecoStatsTotal", {n: stats.total ?? records.length})}</span>
            ${stats.habit ? `<span class="lc-checkin__activity-badge">${t("today.ecoStatsHabit", {n: stats.habit})}</span>` : ""}
            ${stats.clip ? `<span class="lc-checkin__activity-badge">${t("today.ecoStatsClip", {n: stats.clip})}</span>` : ""}
            ${stats.task ? `<span class="lc-checkin__activity-badge">${t("today.ecoStatsTask", {n: stats.task})}</span>` : ""}
            ${stats.card ? `<span class="lc-checkin__activity-badge">${t("today.ecoStatsCard", {n: stats.card})}</span>` : ""}
            ${stats.exam ? `<span class="lc-checkin__activity-badge">${t("today.ecoStatsExam", {n: stats.exam})}</span>` : ""}
        </div>` : "";

    const aiSummaryHtml = todayAiPolishedSummary ? `
        <div class="lc-checkin__today-ai-summary" data-today-ai-summary>
            <strong>${t("today.aiSummaryHeading")}</strong>
            <p>${escapeHtml(todayAiPolishedSummary)}</p>
        </div>` : "";

    /* 第 5 级离线草稿：真实 AI 不可用时也要让用户看见本地初稿，但必须显式标注来源，
       并且不进入日记/成就卡写回通道（写回只读 todayAiPolishedSummary）。 */
    const aiDraftHtml = !todayAiPolishedSummary && options?.draft ? `
        <div class="lc-checkin__today-ai-summary is-offline-draft" data-today-ai-draft>
            <strong><span class="lc-checkin__ai-draft-chip" data-ai-offline-draft-tag>${t("ai.offlineDraftTag")}</span> ${t("today.aiSummaryHeading")}</strong>
            <p>${escapeHtml(options.draft)}</p>
            <small class="lc-checkin__ai-privacy-note">${t("ai.offlineDraftHint")}</small>
        </div>` : "";

    const polishLoading = Boolean(options?.loading);
    const polishThinkingHostHtml = polishLoading
        ? `<div class="lc-checkin__ai-thinking-host" data-today-ai-thinking-host role="status" aria-busy="true" aria-label="${escapeHtml(t("today.aiPolishing"))}"></div>`
        : "";
    const polishGuideHtml = options?.guide ? `
        <div class="lc-checkin__ai-coach-guide" data-today-ai-guide role="status">
            <span>${escapeHtml(options.guide)}</span>
            <button type="button" class="lc-checkin__text-button" data-action="open-ai-settings">${t("today.openAiSettings")}</button>
        </div>` : "";

    return `<details class="lc-checkin__today-lifelog-fold lc-checkin__today-activity-fold" data-today-activity-fold${open || polishLoading ? " open" : ""}>
        <summary><span>🐴 ${t("today.ecosystemActivityTitle")} (${records.length})</span><span class="lc-checkin__fold-chevron" aria-hidden="true">⌄</span></summary>
        <div class="lc-checkin__today-lifelog-content">
            ${statsBar}
            ${polishThinkingHostHtml}
            ${aiSummaryHtml}
            ${aiDraftHtml}
            ${polishGuideHtml}
            ${bodyContent}
            <div class="lc-checkin__today-lifelog-actions">
                <button type="button" class="lc-checkin__primary-button" data-action="append-daily-achievement-card">🌅 ${t("today.appendAchievementCard")}</button>
                <button type="button" class="lc-checkin__primary-button" data-action="append-bedtime-ecosystem-diary">🌙 ${t("today.appendBedtimeEcosystemDiary")}</button>
                <button type="button" class="lc-checkin__text-button" data-action="ai-polish-today-journal" ${polishLoading ? 'disabled aria-busy="true"' : ""}>${polishLoading ? t("today.aiPolishing") : `✨ ${t("today.aiPolishTodayJournal")}`}</button>
                <button type="button" class="lc-checkin__text-button" data-action="append-ecosystem-activities-to-daily-note">📝 ${t("today.appendEcosystemActivities")}</button>
                <button type="button" class="lc-checkin__text-button" data-action="open-daily-note">${t("today.openDailyNote")}</button>
            </div>
            <p class="lc-checkin__ai-privacy-note" data-today-ai-privacy>${options?.destinationLabel ? escapeHtml(t("today.aiPrivacyNoteWithDest", {dest: options.destinationLabel})) : t("today.aiPrivacyNote")}</p>
        </div>
    </details>`;
}

/** T-1890 / T-1906：Today 首页“今日行动轨迹 (LifeLog)”折叠时间轴 */
export function renderTodayLifelogTimelineView(store: CheckinStore, now: Date, open = false): string {
    const todayKey = dateKey(now);
    const itemNames = new Map(store.items.map((i) => [i.id, i.name]));
    const todayEvents = store.events.filter((e) => e.localDate === todayKey);
    const timeline = buildLifelogTimeline(todayEvents, itemNames);
    const rows = timeline.map((entry) => {
        const badgeText = entry.durationLabel || t("review.lifelogMinutes", {n: entry.minutes});
        return `<li class="lc-checkin__lifelog-row" data-lifelog-color="${entry.colorIndex}"><time>${escapeHtml(entry.time)}</time><div><strong>${escapeHtml(entry.type || entry.itemName)}</strong>${entry.text ? `<span>${renderLifelogTextWithTags(entry.text)}</span>` : ""}</div><span class="lc-checkin__lifelog-duration">${escapeHtml(badgeText)}</span></li>`;
    }).join("");
    const bodyContent = timeline.length
        ? `<ol class="lc-checkin__lifelog-timeline" role="list">${rows}</ol>`
        : `<p class="lc-checkin__lifelog-empty-hint">${t("today.lifelogTimelineEmpty")}</p>`;
    return `<details class="lc-checkin__today-lifelog-fold" data-today-lifelog-fold${open ? " open" : ""}>
        <summary><span>📅 ${t("today.lifelogTimelineTitle", {n: timeline.length})}</span><span class="lc-checkin__fold-chevron" aria-hidden="true">⌄</span></summary>
        <div class="lc-checkin__today-lifelog-content">
            ${bodyContent}
            <div class="lc-checkin__today-lifelog-actions"><button type="button" class="lc-checkin__text-button" data-action="open-daily-note">${t("today.openDailyNote")}</button></div>
        </div>
    </details>`;
}

/** T-1772（D-343）：今日页"其他活跃项目"管理分节——只列不在今日排期内的活跃项目，
    附原因（未到开始日/暂停中/今日不排期）、下次排期与编辑/归档动作；不改变今日列表、
    进度分母或筛选语义。列表为空、搜索无结果与空排期态下同样可见（正是项目"消失"
    后唯一可发现的入口）。 */
function renderOffScheduleSection(entries: OffScheduleEntry[]): string {
    if (!entries.length) return "";
    const rows = entries.map(({item, reason, nextDate}) => {
        const reasonKey = reason === "not-started"
            ? "today.manageReasonNotStarted"
            : reason === "paused" ? "today.manageReasonPaused" : "today.manageReasonOffSchedule";
        return `<div class="lc-checkin__manage-row" data-manage-item="${escapeHtml(item.id)}">
                <span class="lc-checkin__manage-icon" aria-hidden="true">${escapeHtml(item.icon)}</span>
                <span class="lc-checkin__manage-info"><strong>${escapeHtml(item.name)}</strong><small>${t(reasonKey)}${nextDate ? ` · ${escapeHtml(t("today.manageNext", {date: nextDate}))}` : ""}</small></span>
                <button class="lc-checkin__small-button" type="button" data-manage-edit="${escapeHtml(item.id)}">${t("today.manageEdit")}</button>
                <button class="lc-checkin__small-button" type="button" data-manage-archive="${escapeHtml(item.id)}">${t("today.manageArchive")}</button>
            </div>`;
    }).join("");
    return `<details class="lc-checkin__manage"><summary><span>${t("today.manageTitle", {count: entries.length})}</span><span class="lc-checkin__chevron" aria-hidden="true">⌄</span></summary><div class="lc-checkin__manage-list">${rows}</div></details>`;
}

function renderQuickEntryPreview(result: QuickEntryParseResult | undefined, target?: CheckinItem): string {
    if (!result || !result.tokens.length) return "";
    const tokenButtons = result.tokens.map((token) => `<button type="button" class="lc-checkin__quick-entry-token is-${token.kind}" data-action="cancel-quick-entry" data-quick-entry-token="${escapeHtml(token.id)}" title="${escapeHtml(t("today.quickEntryCancel"))}">${escapeHtml(token.text)} ×</button>`).join("");
    const summary = result.value !== undefined
        ? t("today.quickEntryValue", {value: formatNumber(result.value), unit: result.unit || ""})
        : result.date
            ? t("today.quickEntryDate", {date: result.date})
            : result.recurrence
                ? t("today.quickEntryRecurrence", {days: result.recurrence.weekdays.join("、")})
                : "";
    return `<div class="lc-checkin__quick-entry-preview" data-quick-entry-preview role="status" aria-live="polite"><span class="lc-checkin__quick-entry-label">${escapeHtml(t("today.quickEntryDetected"))}</span><span class="lc-checkin__quick-entry-tokens">${tokenButtons}</span><small>${escapeHtml(summary)}</small>${target ? `<button type="button" class="lc-checkin__text-button" data-action="quick-entry-record" data-item-id="${escapeHtml(target.id)}">${escapeHtml(t("today.quickEntryUse", {name: target.name}))}</button>` : ""}</div>`;
}
