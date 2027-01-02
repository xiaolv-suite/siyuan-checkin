import "../ui/components/_review-scoped.scss";
import "../ui/review-detail.scss";
import "../ui/review-workspace.scss";
import "../ui/components/_polish-review.scss";
/* 回顾页视图：从 index.ts 外置；依赖以 ReviewViewContext 显式传入。 */
import {t, getPluginLocale} from "../i18n";
import {dateKey, getEventDateKey, getEventsInDateRange, getEventsForDate, getItemDirectionForDate, getItemRevisionForDate, getStoreIndex, isSkipEvent, getItemById, isComplete, isItemAvailableOnDate, isScheduledToday, isDateInFreezePeriods} from "../model";
import {calendarDateFromKey, currentCalendarDate, escapeHtml, formatHistoryDate, formatNumber, renderRecordNote, renderIconMarkup, safeAttachmentUrl} from "../shared";
import {filterHistoryRecords, type HistorySortOrder, type HistoryChannelFilter, type HistoryMeteringFilter} from "../features/history-filter";
import {buildCustomSummaryContext, buildMultiYearCalendarAggregate, buildSummaryContext, diagnoseWeakestDayOfWeek, summarizeEnergyFlow, summarizeSkipFriction, type SummaryRange, type ItemSummary, type SummaryContext} from "../analytics";
import {buildReviewComparison, getPreviousReviewRange} from "../features/review-comparison";
import {summarizeProjectDraft} from "../features/project-draft";
import {renderReviewCompareSection, renderReviewCompareItems} from "./review-compare";
import {buildQuantitativeHeatmap, buildYearHeatmap, renderBarChart, renderHabitStrengthBar, renderLineChart, renderQuantitativeHeatmap, renderWeeklyHeatmap, renderYearHeatmap, renderHeatmapDataTable, summarizeAnalyticsSnapshot, summarizeTrend, summarizeHeatmapMonths, type AnalyticsSnapshot, type HeatmapMonthSummary} from "../charts";

/** 热力图键盘可达的月度汇总数据表（复用 charts 纯函数；原生 details/table）。 */
function renderHeatmapA11yTable(year: number, rows: readonly HeatmapMonthSummary[], isValue: boolean): string {
    return renderHeatmapDataTable(rows, {
        title: t("review.heatmapTableTitle"),
        caption: t("review.heatmapTableCaption", {year}),
        monthHeader: t("review.heatmapTableMonth"),
        activeHeader: t("review.heatmapTableActiveDays"),
        recordsHeader: t(isValue ? "review.heatmapTableTotalValue" : "review.heatmapTableRecords"),
        totalLabel: t("review.heatmapTableTotal"),
        monthLabel: month => t("review.heatmapMonth", {n: month}),
        formatRecords: isValue ? value => formatNumber(value) : undefined,
    });
}
import {buildAchievements} from "../features/achievements";
import {buildRecordTrust} from "../features/record-trust";
import {buildRecordDetails} from "../features/record-details";
import {buildBatchBackfillPreview, buildMatrixMonthCalendar, classifyBatchBackfillItem, planMatrixBatchCommit, type BatchBackfillItemSnapshot, type MatrixTriState} from "../features/batch-backfill";
import {buildItemDenominatorDetail, buildRangeDayCounts} from "../features/stat-denominators";
import {buildItemTrendSeries, groupItemTrendsByUnit} from "../features/item-trend-compare";
import {weeklyReviewDraftFor, buildWeeklyReviewMarkdown, type WeeklyReviewDraft} from "../features/weekly-review";
import {renderLifelogTextWithTags} from "../features/lifelog-timeline";
import {renderUpcomingOccasionsView} from "./fragments";
import type {CheckinEvent, CheckinStore} from "../types";
import type {OccasionStore} from "../occasions";
import {filterReminderEntries, projectOverdueOccurrenceHistory, projectReminderCenter, type ReminderFilter, type ReminderUserAction} from "../reminders";
import {buildLocalSummaryText} from "../features/local-summary";
import {buildHabitScoreSeries, collectHabitScoreDays, scheduleFrequency, summarizeHabitScoreSeries} from "../features/habit-score";
import {renderSuggestionWorkflowPanel} from "./suggestion-workflow";
import {buildReviewRhythm, projectPresentation} from "../features/review-presentation";
import {buildReviewPrompt} from "../features/review-assistant";
import {uiIcon} from "../ui/icons";

const calendarWeekdays = (): string[] => [1, 2, 3, 4, 5, 6, 0].map((index) => t(`date.wd${index}`));

interface HeatmapRenderCacheEntry {
    eventsRef: readonly CheckinEvent[];
    eventsLen: number;
    multiYearByScope: Map<string, ReturnType<typeof buildMultiYearCalendarAggregate>>;
    yearHeatmapByScope: Map<string, ReturnType<typeof buildYearHeatmap>>;
    quantHeatmapByScope: Map<string, ReturnType<typeof buildQuantitativeHeatmap>>;
}

const heatmapRenderCache = new WeakMap<object, HeatmapRenderCacheEntry>();

function getHeatmapRenderCache(store: CheckinStore): HeatmapRenderCacheEntry {
    const keyObj: object = typeof getStoreIndex === "function" ? getStoreIndex(store) : store;
    let entry = heatmapRenderCache.get(keyObj);
    if (!entry || entry.eventsRef !== store.events || entry.eventsLen !== store.events.length) {
        entry = {
            eventsRef: store.events,
            eventsLen: store.events.length,
            multiYearByScope: new Map(),
            yearHeatmapByScope: new Map(),
            quantHeatmapByScope: new Map(),
        };
        heatmapRenderCache.set(keyObj, entry);
    }
    return entry;
}

/* T-1621：提醒中心标题 id 按渲染次序唯一化（settings settingsViewId 同法）——
   多 root（dock+页签+弹窗）同屏时 aria-labelledby 不再跨表面交叉命中。 */
let reminderCenterSequence = 0;

export interface ReviewViewContext {
    reviewWorkspace?: "overview" | "records" | "analysis" | "lifelog" | "lifeHeatmap";
    historyScope?: "day" | "period";
    historyItemId?: string;
    historyPage?: number;
    reviewProjectPage?: number;
    reviewProjectOrder?: "attention" | "name";
    reviewTrend?: "weekly" | "monthly" | "daily" | "yearly";
    reviewStrengthItemId?: string;
    reviewAssistantGoal?: "summary" | "patterns" | "plan";
    agentCapability?: {state: "pending" | "registered" | "unsupported" | "failed"; count: number; error?: string};
    summaryProviderNames?: string[];
    summaryError?: string;
    summaryCacheState?: "current" | "stale" | "none";
    store: CheckinStore;
    occasionStore: OccasionStore;
    appearance: "light" | "dark";
    historyMonth: Date;
    selectedHistoryDate: string;
    historyBatchSelected?: ReadonlySet<string>;
    historyQuery: string;
    historySource: HistoryChannelFilter;
    /** T-1512 计量方式筛选（可选：旧桩缺省按 all 处理）。 */
    historyMetering?: HistoryMeteringFilter;
    historyOrder: HistorySortOrder;
    heatmapYearOffset: number;
    /** T-1874：年度热力图色板主题 */
    heatmapTheme?: import("../view-preferences").HeatmapTheme;
    /** T-1988：人生热力图展示粒度：年 / 月 / 周 */
    heatmapGranularity?: "year" | "month" | "week";
    /** 按月展示时选中的月份（1-12） */
    heatmapSelectedMonth?: number;
    /** 热力图活跃度/强度筛选 */
    heatmapFilterIntensity?: "all" | "active" | "high" | "skip";
    /** 人生热力图当日透视卡已展开的日期（空表示未展开） */
    heatmapInsightDate?: string;
    reviewFoldSections: Set<string>;
    reviewFoldTouched: boolean;
    summaryRange: SummaryRange;
    summaryContext?: SummaryContext;
    summaryCustomRange?: {startDate: string; endDate: string};
    summaryText?: string;
    reportSections: import("../view-preferences").ReportSectionToggles;
    reportSource: string;
    /** T-1432 · R-A8 命名保存视图（可选：旧桩缺省按无视图处理）。 */
    savedViews?: Array<{id: string; name: string}>;
    activeSavedViewId?: string;
    projectDrafts: import("../features/project-draft").ProjectDraft[];
    suggestionWorkflow?: import("../features/suggestion-workflow").SuggestionWorkflowState;
    summaryRefreshing: boolean;
    summaryProvidersCount: number;
    analysisLastGeneratedAt?: string;
    analysisHistoryCount?: number;
    editingHistoryNoteId?: string;
    /** 回顾记录备注未保存草稿（按 eventId，会话态；可选：旧桩按无草稿处理）。 */
    historyNoteDrafts?: Readonly<Record<string, string>>;
    reminderFilter: ReminderFilter;
    reminderUserActions: ReminderUserAction[];
    /** T-1495 事项提前提醒「仅一次」（可选：旧桩缺省按关闭处理）。 */
    reminderAdvanceOnce?: boolean;
    /** T-W4-06：可选 IANA 时区，透传给提醒中心与逾期历史投影。 */
    timeZone?: string;
    /** T-1490 信任层：仍生效的时长结算绑定（当前偏好快照，缺省不派生阈值原因）。 */
    trustThresholds?: Array<{source: string; itemId: string; value: number}>;
    /** T-1510 展开中的记录事实详情（事件 id，会话态；可选：旧桩缺省按全收起）。 */
    recordDetailsExpanded?: ReadonlySet<string>;
    /** T-1511 批量补记预览：面板开合与逐项实际值草稿（会话态；可选：旧桩按关闭处理）。 */
    historyBatchPreviewOpen?: boolean;
    historyBatchValues?: Readonly<Record<string, string>>;
    /** T-1875：矩阵补卡点选草稿 */
    matrixDraftStates?: ReadonlyMap<string, MatrixTriState>;
    matrixPanelOpen?: boolean;
    /** T-1879：分析看板分组过滤（空表示全部） */
    analysisFilterGroupId?: string;
    /** T-1879：分析看板项目过滤（空表示全部） */
    analysisFilterItemId?: string;
    /** T-1517 横向比较选中的项目（会话态，2~4 个；可选：旧桩按空处理）。 */
    itemCompareSelection?: ReadonlySet<string>;
    /** T-1578 比较器候选搜索词（会话态；可选：旧桩按无过滤处理）。 */
    itemCompareQuery?: string;
    /** T-1518 周复盘草稿（可选：旧桩按无草稿处理）。 */
    weeklyReviewDrafts?: readonly WeeklyReviewDraft[];
    /** T-1541 LifeLog 时间轴投影（可选：旧桩/无 yeguif 事件按空处理；宿主已解析排序）。 */
    lifelogTimeline?: import("../features/lifelog-timeline").LifelogTimelineEntry[];
    /** 休假防断签冷冻期（Streak Freeze Periods）列表 */
    streakFreezePeriods?: readonly import("../model").StreakFreezePeriod[];
    analyticsSnapshot: AnalyticsSnapshot;
    aiCoachAdvice?: string;
    /** 第 5 级本地规则离线草稿（仅展示，不冒充 AI 教练结论） */
    aiCoachDraft?: string;
    aiCoachLoading?: boolean;
    aiCoachGuide?: string;
    aiDestinationLabel?: string;
}

export function renderReviewView(ctx: ReviewViewContext): string {
    const storeIndex = typeof getStoreIndex === "function" ? getStoreIndex(ctx.store) : undefined;
    const hmCache = getHeatmapRenderCache(ctx.store);
    const analyticsSummary = summarizeAnalyticsSnapshot(ctx.analyticsSnapshot);
    const asOf = calendarDateFromKey(ctx.analyticsSnapshot.asOf);
    const itemNames = new Map(ctx.store.items.map(item => [item.id, item.name]));
    const workspace = ctx.reviewWorkspace || "overview";
    const isOpen = (id: string) => ctx.reviewFoldSections.has(id) || (!ctx.reviewFoldTouched && (id === "projects" || id === "trend"));
    // Closed sections contain no generated charts or record DOM. Opening them
    // re-renders through the normal binding path and retains focus/scroll.
    const fold = (id: string, title: string, body: () => string): string => {
        const open = isOpen(id);
        return `<details class="lc-checkin__review-fold" data-review-fold="${id}"${open ? " open" : ' data-review-lazy="true"'}><summary><span>${title}</span><span class="lc-checkin__fold-chevron" aria-hidden="true">⌄</span></summary><div class="lc-checkin__review-fold-body">${open ? body() : ""}</div></details>`;
    };
    const pagination = (page: number, total: number, size: number, attr: string): string => {
        if (total <= size) return "";
        const pages = Math.ceil(total / size);
        return `<div class="review-pagination" role="group" aria-label="${t("review.pagination")}"><button type="button" ${attr}="${page - 1}" ${page === 0 ? "disabled" : ""}>${t("review.pagePrev")}</button><span role="status">${t("review.pageStatus", {page: page + 1, pages, total})}</span><button type="button" ${attr}="${page + 1}" ${page + 1 >= pages ? "disabled" : ""}>${t("review.pageNext")}</button></div>`;
    };
    const summary = ctx.summaryContext || (ctx.summaryCustomRange ? buildCustomSummaryContext(ctx.store, ctx.summaryCustomRange, asOf) : buildSummaryContext(ctx.store, ctx.summaryRange, asOf));
    const iconsById = new Map(ctx.store.items.map((item) => [item.id, item.icon]));
    const projectMetrics = new Map(summary.items.map(item => [item.itemId, projectPresentation(item)]));
    const coverage = (context: SummaryContext): SummaryContext => ({...context,
        completedItems: context.items.filter(item => item.completedDays > 0 || Boolean(item.quota?.completedPeriods) || item.quota?.current?.complete).length,
        scheduledItems: context.items.filter(item => item.scheduledDays > 0 || Boolean(item.quota?.elapsedPeriods) || Boolean(item.quota?.current)).length,
    });
    const viewSummary = coverage(summary);
    const completedItemCount = viewSummary.completedItems;
    const scheduledItemCount = viewSummary.scheduledItems;
    // Local priority suggestions compare daily opportunities, never a weekly
    // quota's progress against daily completion or a missing opportunity.
    const rankedSummaryItems = summary.items.filter(item => !item.quota && item.scheduledDays > 0).sort((a, b) => b.completionRate - a.completionRate);
    const attentionSummaryItem = rankedSummaryItems.length > 1
        ? [...rankedSummaryItems].reverse().find((entry) => getItemById(ctx.store, entry.itemId)?.priority !== "high")
        : undefined;
    const hasPeriodRecords = summary.totalEvents > 0 || completedItemCount > 0;
    /* Keep each sentence as a real text value and escape it once at the HTML
       boundary.  The previous inline interpolation escaped project names
       before composing the sentence, which made it difficult for the UI to
       expose the complete advice in a tooltip or a wrapped mobile layout. */
    const summaryAdvice = hasPeriodRecords
        ? (attentionSummaryItem ? t("review.heroAdviceFocus", {name: attentionSummaryItem.name}) : t("review.heroAdviceKeep"))
        : "";
    const summaryAttention = hasPeriodRecords && attentionSummaryItem
        ? t("review.heroAttention", {name: attentionSummaryItem.name, rate: attentionSummaryItem.completionRate})
        : "";
    const summaryGuidance = summaryAttention || summaryAdvice
        ? `<div class="lc-checkin__review-guidance">${summaryAttention ? `<small class="lc-checkin__review-attention" title="${escapeHtml(summaryAttention)}">${escapeHtml(summaryAttention)}</small>` : ""}${summaryAdvice ? `<small class="lc-checkin__review-advice" title="${escapeHtml(t("review.heroAdviceLabel", {advice: summaryAdvice}))}">${escapeHtml(t("review.heroAdviceLabel", {advice: summaryAdvice}))}</small>` : ""}</div>`
        : "";
    const renderRhythm = (): string => {
        const rhythm = buildReviewRhythm(ctx.store, summary, asOf);
        const days = rhythm.hasDailyItems ? rhythm.points.map(point => {
            const rate = point.scheduled ? point.completed / point.scheduled * 100 : 0;
            const state = point.scheduled ? (rate >= 100 ? "complete" : rate > 0 ? "partial" : "empty") : point.skipped ? "skipped" : "rest";
            const value = point.scheduled ? `${point.completed}/${point.scheduled}` : t(point.skipped ? "review.rhythmSkipped" : "review.rhythmRest");
            const label = t("review.rhythmAria", {date: point.date, done: point.completed, total: point.scheduled, skipped: point.skipped});
            return `<button type="button" class="is-${state}" data-review-rhythm-date="${point.date}" aria-label="${escapeHtml(label)}" title="${escapeHtml(label)}"><time datetime="${point.date}">${point.date.slice(5).replace("-", "/")}</time><i aria-hidden="true"><b style="height:${rate}%"></b></i><small>${escapeHtml(value)}</small></button>`;
        }).join("") : "";
        return `<section class="lc-checkin__review-hero review-rhythm" aria-label="${t("review.rhythmTitle")}"><div class="review-rhythm-heading"><h2>${t("review.rhythmTitle")}</h2><span>${escapeHtml(t("review.rhythmRange", {start: rhythm.startDate, end: rhythm.endDate}))}</span></div>${days ? `<div class="review-rhythm-days" role="group" aria-label="${t("review.rhythmTitle")}">${days}</div><small class="review-rhythm-help">${t("review.rhythmHelp")}</small>` : `<p class="review-rhythm-help">${t("review.rhythmEmpty")}</p>`}</section>`;
    };
    const assistantEntry = `<button type="button" class="lc-checkin__text-button review-assistant-entry" data-action="review-assistant">${t("review.assistantEntry")} <span aria-hidden="true">↗</span></button>`;

    const renderRecords = (): string => {
    const year = ctx.historyMonth.getFullYear();
    const month = ctx.historyMonth.getMonth();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const leadingDays = (new Date(year, month, 1).getDay() + 6) % 7;
    const activeItems = ctx.store.items;
    const monthStartKey = dateKey(new Date(year, month, 1));
    const monthEndKey = dateKey(new Date(year, month, daysInMonth));
    const monthItems = activeItems.filter((item) => item.createdDate <= monthEndKey && (!item.archived || (item.archivePeriods?.some((p) => !p.endDate || p.startDate > monthStartKey))));
    const today = ctx.analyticsSnapshot.asOf;
    const calendarCells = ctx.historyScope === "day" ? [
        ...Array.from({length: leadingDays}, () => `<span class="lc-checkin__calendar-empty"></span>`),
        ...Array.from({length: daysInMonth}, (_, index) => {
            const date = new Date(year, month, index + 1);
            const key = dateKey(date);
            const scheduled = monthItems.filter((item) => isItemAvailableOnDate(item, date) && isScheduledToday(item, date));
            const completed = scheduled.filter((item) => isComplete(ctx.store, item, date)).length;
            const dayEvents = getEventsForDate(ctx.store, key);
            const skipCount = dayEvents.filter((event) => isSkipEvent(event)).length;
            const eventCount = dayEvents.length - skipCount;
            /* T-1221：仅跳过（无任何真实完成）的日子用中性色，不算热度也不算空白。 */
            const skipOnly = skipCount > 0 && completed === 0 && eventCount === 0;
            const rate = scheduled.length ? completed / scheduled.length : 0;
            const level = rate >= 1 ? 4 : rate >= .66 ? 3 : rate > 0 ? 2 : eventCount ? 1 : 0;
            /* T-1774 ③：仅「今天」的 at-most 项目未破戒属于 holding（暂时守住），历史日一律是 settled。
               这里只加展示标记，不改 completed/isComplete，也不改连胜计算。 */
            const holding = key === today && scheduled.some((item) => getItemDirectionForDate(item, date) === "atMost" && isComplete(ctx.store, item, date));
            const scopedRecordFreezes = ctx.historyItemId
                ? ctx.streakFreezePeriods
                : (ctx.streakFreezePeriods || []).filter((p) => !p.itemIds || !p.itemIds.length);
            const inFreeze = isDateInFreezePeriods(key, scopedRecordFreezes, ctx.historyItemId || undefined);
            const future = key > today;
            const classes = [
                "lc-checkin__calendar-day",
                skipOnly ? "is-skip" : `is-level-${level}`,
                inFreeze ? "is-freeze" : "",
                holding ? "is-holding" : "",
                ctx.selectedHistoryDate === key ? "is-selected" : "",
                key === today ? "is-today" : "",
            ].filter(Boolean).join(" ");
            const label = t("review.calendarDayAria", {date: formatHistoryDate(key), done: completed, total: scheduled.length, events: eventCount}) + (holding ? ` · ${t("insights.atMostHolding")}` : "") + (skipCount ? ` · ${t("review.calendarSkipAria", {n: skipCount})}` : "") + (inFreeze ? ` · 🧊 ${t("set.streakFreezeTitle")}` : "") + (future ? ` · ${t("review.futureDayUnavailable")}` : "");
            return `<button class="${classes}" type="button" data-history-date="${key}" aria-label="${escapeHtml(label)}" title="${escapeHtml(label)}" ${future ? "disabled" : ""}><span>${index + 1}</span>${holding ? `<span class="is-holding-mark" aria-hidden="true"></span>` : ""}${inFreeze && !eventCount ? `<b class="is-freeze-mark" style="font-size:12px;">🧊</b>` : skipCount && !eventCount ? `<b class="is-skip-mark">✕</b>` : eventCount ? `<b>${eventCount > 999 ? "999+" : eventCount}</b>` : ""}</button>`;
        }),
    ].join("") : "";
    const rangeEnd = calendarDateFromKey(summary.endDate);
    rangeEnd.setDate(rangeEnd.getDate() + 1);
    const selectedEvents = ctx.historyScope === "day"
        ? getEventsForDate(ctx.store, ctx.selectedHistoryDate)
        : getEventsInDateRange(ctx.store, summary.startDate, dateKey(rangeEnd));
    const selectedRecords = selectedEvents.map((event) => ({
        event,
        itemName: itemNames.get(event.itemId) || t("review.deletedItem"),
    }));
    /* T-1511 批量补记：选择列表包含全部活跃项目，预览面板分类解释
       （可提交/已存在/排期不适用/不支持），数值型逐项填写实际数量，不默认目标值。 */
    const batchCandidates = ctx.historyScope === "day" && ctx.selectedHistoryDate <= today ? activeItems : [];
    const batchDay = calendarDateFromKey(ctx.selectedHistoryDate);
    const batchSnapshots: BatchBackfillItemSnapshot[] = batchCandidates.map((item) => {
        const revision = getItemRevisionForDate(item, batchDay);
        return {
            id: item.id,
            name: item.name,
            hasEvent: selectedEvents.some((event) => event.itemId === item.id),
            scheduled: !item.archived && isItemAvailableOnDate(item, batchDay) && isScheduledToday(item, batchDay),
            kind: revision.kind,
            unit: revision.unit,
            recordStep: revision.recordStep,
            atMost: item.direction === "atMost",
            hasJournal: Boolean(item.journal?.templateId),
        };
    });
    const selectedBatchSnapshots = batchSnapshots.filter((item) => ctx.historyBatchSelected?.has(item.id));
    const batchPreview = buildBatchBackfillPreview(selectedBatchSnapshots, ctx.historyBatchValues);
    const selectedCount = ctx.historyBatchSelected?.size ?? 0;
    /* 选中日旁直达补卡：只预选当日可批量补记的项目（复用 classify 口径），不改变日期单击只选日的行为。 */
    const directBatchIds = new Set(batchSnapshots.filter((snapshot) => classifyBatchBackfillItem(snapshot).state === "ready").map((snapshot) => snapshot.id));
    const directBatchButton = batchCandidates.length
        ? (() => {
            const dateLabel = formatHistoryDate(ctx.selectedHistoryDate);
            const enabled = directBatchIds.size > 0;
            return `<button type="button" class="lc-checkin__text-button lc-checkin__history-backfill" data-history-date-backfill="${escapeHtml(ctx.selectedHistoryDate)}" aria-label="${escapeHtml(enabled ? t("review.dayBackfillAria", {date: dateLabel}) : t("review.dayBackfillEmpty"))}" title="${escapeHtml(enabled ? t("review.dayBackfill") : t("review.dayBackfillEmpty"))}" style="flex:0 0 auto;min-width:44px;min-height:44px" ${enabled ? "" : "disabled"}>${t("review.dayBackfill")}</button>`;
        })()
        : "";
    const batchTools = batchCandidates.length ? `<section class="review-batch-tools" aria-label="${t("review.batchTitle")}"><strong>${t("review.batchTitle")}</strong><div class="review-batch-items">${batchCandidates.map((item) => `<label><input type="checkbox" data-history-batch-item="${escapeHtml(item.id)}"${directBatchIds.has(item.id) ? ' data-history-batch-eligible="true"' : ""} ${ctx.historyBatchSelected?.has(item.id) ? "checked" : ""} /><span>${escapeHtml(item.name)}</span></label>`).join("")}</div><div class="review-batch-actions"><button type="button" data-history-batch-action="record" ${selectedCount ? "" : "disabled"}>${t("review.batchRecord")}</button><button type="button" data-history-batch-action="skip" ${selectedCount ? "" : "disabled"}>${t("review.batchSkip")}</button></div>${(() => {
        if (!ctx.historyBatchPreviewOpen) return "";
        const rows = batchPreview.entries.map((entry) => {
            let control = "";
            if (entry.inputMode === "number" && entry.state === "ready") {
                control = `<input type="number" data-batch-value="${escapeHtml(entry.itemId)}" inputmode="decimal" min="0" step="${entry.recordStep || 1}" value="${escapeHtml(ctx.historyBatchValues?.[entry.itemId] || "")}" placeholder="${escapeHtml(t("review.batchValuePlaceholder", {unit: entry.unit}))}" aria-label="${escapeHtml(t("review.batchValueAria", {name: entry.name}))}" />`;
            }
            const state = entry.state !== "ready"
                ? `<span class="review-batch-state">${escapeHtml(entry.reasonKey ? t(entry.reasonKey) : "")}</span>`
                : entry.inputMode === "number"
                    ? `<span class="review-batch-state${entry.errorKey ? " is-error" : ""}" data-batch-entry-state${entry.errorKey ? "" : " hidden"}>${entry.errorKey ? escapeHtml(t(entry.errorKey)) : ""}</span>`
                    : `<span class="review-batch-state" data-batch-entry-fixed>${escapeHtml(t("review.batchBinaryFixed"))}</span>`;
            return `<div class="review-batch-entry" data-batch-entry="${escapeHtml(entry.itemId)}"><strong>${escapeHtml(entry.name)}</strong>${control}${state}</div>`;
        }).join("");
        return `<div class="review-batch-preview" data-batch-preview role="group" aria-label="${t("review.batchPreviewAria")}"><p class="review-scope-note" data-batch-preview-hint>${escapeHtml(t("review.batchPreviewHint", {n: batchPreview.readyCount}))}</p>${rows}<div class="review-batch-actions"><button type="button" data-batch-submit data-ready-count="${batchPreview.readyCount}" ${batchPreview.readyCount ? "" : "disabled"}>${t("review.batchSubmit", {n: batchPreview.readyCount})}</button><button type="button" data-batch-cancel>${t("review.batchCancel")}</button></div></div>`;
    })()}</section>` : "";
    const dimensionBase = selectedRecords.filter(record => !ctx.historyItemId || record.event.itemId === ctx.historyItemId);
    const filteredRecords = filterHistoryRecords(dimensionBase, {
        query: ctx.historyQuery,
        source: ctx.historySource,
        metering: ctx.historyMetering,
        order: ctx.historyOrder,
    });
    const filteredEvents = filteredRecords.map((record) => record.event);
    const totals = new Map<string, {name: string; unit: string; value: number}>();
    if (ctx.historyScope === "day") filteredEvents.forEach((event) => {
        if (isSkipEvent(event)) return;
        const key = `${event.itemId}\u0000${event.unit}`;
        const current = totals.get(key);
        totals.set(key, {
            name: itemNames.get(event.itemId) || t("review.deletedItem"),
            unit: event.unit,
            value: (current?.value || 0) + event.value,
        });
    });
    const aggregateDetails = totals.size ? `<div class="lc-checkin__history-aggregate" aria-label="${t("review.historyAggregate")}">${[...totals.values()].map((entry) => `<div class="lc-checkin__history-row"><strong>${escapeHtml(entry.name)}</strong><span>${escapeHtml(formatNumber(entry.value))}${escapeHtml(entry.unit)}</span></div>`).join("")}</div>` : "";
    /* T-1774 ③ / 6807 P2-4：复盘「当日统计」显式区分 holding（今日暂时守住）与 settled（已闭合完成）。
       记录列表是事件投影，holding 项目没有事件也必须被解释；否则「今天范围」显示 0 条记录时
       会把 5 项守住中的项目误读成空数据。按日期模式看选中日，按周期模式看范围末日（即今天）。
       只读取既有 isComplete 结果做展示，不重算完成率、不改连胜。 */
    const holdingDateKey = ctx.historyScope === "day" ? ctx.selectedHistoryDate : summary.endDate;
    const holdingDate = calendarDateFromKey(holdingDateKey);
    const holdingItems = holdingDateKey === today
        ? activeItems.filter((item) => !item.archived
            && (!ctx.historyItemId || item.id === ctx.historyItemId)
            && isItemAvailableOnDate(item, holdingDate)
            && isScheduledToday(item, holdingDate)
            && getItemDirectionForDate(item, holdingDate) === "atMost"
            && isComplete(ctx.store, item, holdingDate))
        : [];
    const dayHoldingMarkup = holdingItems.length
        ? `<div class="lc-checkin__history-holding" data-day-holding="${holdingItems.length}" role="status"><strong>${t("today.atMostHoldingTitle")}</strong><span>${t("today.holdingCount", {n: holdingItems.length})}</span><ul>${holdingItems.map((item) => `<li>${escapeHtml(item.name)}</li>`).join("")}</ul></div>`
        : "";
    /* 0 条记录 + 5 项守住中：在同一个状态行里同时说明，避免只看计数误判为空。 */
    const historyCountLabel = `${t("review.recordsCount", {n: filteredEvents.length})}${holdingItems.length ? ` · ${t("today.holdingCount", {n: holdingItems.length})}` : ""}`;
    const hasHistoryFilter = Boolean(ctx.historyQuery.trim()) || ctx.historySource !== "all" || (ctx.historyMetering && ctx.historyMetering !== "all") || Boolean(ctx.historyItemId) || ctx.historyOrder !== "newest";
    const renderEvent = ({event, itemName}: {event: CheckinEvent; itemName: string}) => {
        const clock = new Date(event.occurredAt).toLocaleTimeString(getPluginLocale(), {hour: "2-digit", minute: "2-digit"});
        // The recorded calendar day is durable across device timezone changes;
        // use the same day for the displayed date and date-range filtering.
        const recordedDate = calendarDateFromKey(getEventDateKey(event)).toLocaleDateString(getPluginLocale(), {year: "numeric", month: "2-digit", day: "2-digit"});
        const time = ctx.historyScope === "day" ? clock : `${recordedDate} ${clock}`;
        const note = event.note ? `<small class="lc-checkin__history-event-note">${renderRecordNote(event.note)}</small>` : "";
        const draftNote = ctx.historyNoteDrafts && Object.prototype.hasOwnProperty.call(ctx.historyNoteDrafts, event.id)
            ? ctx.historyNoteDrafts[event.id]
            : undefined;
        const noteEditorValue = draftNote !== undefined ? draftNote : (event.note || "");
        const noteEditor = ctx.editingHistoryNoteId === event.id ? `<textarea class="lc-checkin__history-note-editor" data-history-note-input="${escapeHtml(event.id)}" rows="2">${escapeHtml(noteEditorValue)}</textarea><button class="lc-checkin__text-button" type="button" data-save-history-note-id="${escapeHtml(event.id)}">${t("review.saveNote")}</button>` : "";
        const attachmentUrl = safeAttachmentUrl(event.attachment);
        const photoThumb = attachmentUrl ? `<img class="lc-checkin__history-thumb" src="${attachmentUrl}" alt="${t("review.logPhotoAlt")}" width="46" height="46" loading="lazy" decoding="async" />` : "";
        const sourceLabel = t(`source.${event.source}`) || event.source;
        /* T-1490 信任层：自动完成显示来源徽标+命中原因（只读投影，派生不了不显示）；
           撤销沿用行内既有 data-history-event-id 通道（removeEvents 自动写墓碑）。 */
        const trust = buildRecordTrust(event, {threshold: ctx.trustThresholds?.find((entry) => entry.source === event.source && entry.itemId === event.itemId)});
        const sourceBadge = trust.auto ? `<span class="lc-checkin__source-badge">${escapeHtml(sourceLabel)}</span>` : escapeHtml(sourceLabel);
        const trustReason = trust.reasonKey ? `<small class="lc-checkin__record-reason">${escapeHtml(t(trust.reasonKey, trust.reasonParams))}</small>` : "";
        /* T-1510 记录事实详情：展开只读显示日期/时间/实际值/计量方式/生效修订/归属；
           敏感外部身份不进投影；缺证据标未知，不用当前配置反推历史。预览零写入。 */
        const detailsOpen = ctx.recordDetailsExpanded?.has(event.id) ?? false;
        const detailsButton = isSkipEvent(event) ? "" : `<button class="lc-checkin__text-button" type="button" data-record-details="${escapeHtml(event.id)}" aria-expanded="${detailsOpen}" aria-label="${escapeHtml(t("review.detailsActionAria", {name: itemName}))}">${t("review.detailsAction")}</button>`;
        const detailsPanel = (() => {
            if (!detailsOpen || isSkipEvent(event)) return "";
            const owner = ctx.store.items.find((item) => item.id === event.itemId);
            let revision;
            if (owner) {
                try {
                    revision = getItemRevisionForDate(owner, calendarDateFromKey(getEventDateKey(event)));
                } catch {
                    revision = undefined;
                }
            }
            const projection = buildRecordDetails(event, {
                revision: revision ? {effectiveDate: revision.effectiveDate, kind: revision.kind, target: revision.target, unit: revision.unit} : undefined,
                itemName: owner?.name,
            });
            const rows = projection.rows.map((row) => {
                const valueText = row.isKey ? escapeHtml(t(row.text, row.params)) : row.labelKey === "review.detailsRow.time" ? escapeHtml(new Date(row.text).toLocaleString(getPluginLocale(), {year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit"})) : escapeHtml(row.text);
                return `<div class="lc-checkin__record-details-row"><span>${escapeHtml(t(row.labelKey))}</span><span${row.unknown ? ' class="is-unknown"' : ""}>${valueText}</span></div>`;
            }).join("");
            return `<div class="lc-checkin__record-details" data-record-details-panel="${escapeHtml(event.id)}" role="group" aria-label="${escapeHtml(t("review.detailsPanelAria"))}">${rows}</div>`;
        })();
        /* T-1221：跳过行显示中性徽章而非数值列。 */
        const skipBadge = isSkipEvent(event) ? `<span class="lc-checkin__history-skip-badge">${escapeHtml(t("review.skipBadge"))}</span>` : "";
        const valueLabel = isSkipEvent(event) ? "" : `<span class="lc-checkin__history-event-value">${escapeHtml(formatNumber(event.value))}${escapeHtml(event.unit)}</span>`;
        return `<div class="lc-checkin__history-event${isSkipEvent(event) ? " is-skip" : ""}${photoThumb ? " lc-checkin__history-event--has-thumb" : ""}">${photoThumb}<div class="lc-checkin__history-event-main"><strong>${escapeHtml(itemName)}</strong><span><time datetime="${escapeHtml(event.occurredAt)}" title="${escapeHtml(time)}">${escapeHtml(clock)}</time> · ${sourceBadge}${skipBadge}</span>${trustReason}${note}${noteEditor}${detailsPanel}</div>${valueLabel}<div class="lc-checkin__history-event-actions">${ctx.store.items.some((item) => item.id === event.itemId && !item.archived) ? `<button class="lc-checkin__text-button" type="button" data-history-insights-id="${escapeHtml(event.itemId)}" aria-label="${escapeHtml(t("review.insightsActionAria", {name: itemName}))}">${t("review.insightsAction")}</button>` : ""}${detailsButton}<button class="lc-checkin__text-button" type="button" data-edit-history-event-id="${escapeHtml(event.id)}" aria-label="${escapeHtml(t("review.noteActionAria", {name: itemName, time}))}">${t("review.noteAction")}</button><button class="lc-checkin__text-button" type="button" data-history-event-id="${escapeHtml(event.id)}" aria-label="${escapeHtml(t("review.undoActionAria", {name: itemName, time}))}">${t("review.undoAction")}</button></div></div>`;
    };
    const page = Math.min(Math.max(0, ctx.historyPage || 0), Math.max(0, Math.ceil(filteredRecords.length / 30) - 1));
    const pageRecords = filteredRecords.slice(page * 30, (page + 1) * 30);
    const eventRows = pageRecords.map((record, index) => {
        const day = getEventDateKey(record.event);
        const startsDay = ctx.historyScope !== "day" && (!index || getEventDateKey(pageRecords[index - 1].event) !== day);
        // Preserve timestamp ordering, including imported dates from other
        // timezones. Counts describe this visible run, never an entire day.
        let count = 0;
        if (startsDay) for (let cursor = index; cursor < pageRecords.length && getEventDateKey(pageRecords[cursor].event) === day; cursor++) count++;
        const heading = startsDay ? `<h3 class="review-record-day"><time datetime="${escapeHtml(day)}">${escapeHtml(formatHistoryDate(day))}</time><small>${t("review.recordDayCount", {n: count})}</small></h3>` : "";
        return heading + renderEvent(record);
    });
    const eventDetails = filteredRecords.length
        ? `<div class="lc-checkin__history-events">${eventRows.join("")}</div>${pagination(page, filteredRecords.length, 30, "data-history-page")}`
        : `<div class="lc-checkin__history-empty">${selectedEvents.length ? t("review.historyFilterEmpty") : t("review.historyDayEmpty")}</div>`;
    const currentMonth = new Date(asOf.getFullYear(), asOf.getMonth(), 1);
    const nextDisabled = ctx.historyMonth >= currentMonth;
    /* T-1875：历史排期日历轻量点选补卡与矩阵批量回填（对标 Loop Habit Tracker） */
    const renderMatrixBackfill = (): string => {
        const targetItem = ctx.store.items.find((item) => item.id === ctx.historyItemId)
            ?? (ctx.historyItemId ? undefined : ctx.store.items.find((i) => !i.archived && i.direction !== "atMost"));
        if (!targetItem) return "";
        const open = Boolean(ctx.matrixPanelOpen);
        if (targetItem.archived || targetItem.direction === "atMost") {
            const blockedText = targetItem.archived ? t("review.matrixArchivedBlocked") : t("review.matrixAtMostBlocked");
            return `<details class="lc-checkin__matrix-backfill" data-matrix-backfill ${open ? "open" : ""}><summary><span>${t("review.matrixTitle")}</span><small>${escapeHtml(targetItem.name)}</small></summary><div class="lc-checkin__matrix-body"><p class="lc-checkin__matrix-blocked" role="status">${escapeHtml(blockedText)}</p></div></details>`;
        }
        const asOfKey = dateKey(asOf);
        const year = ctx.historyMonth.getFullYear();
        const month = ctx.historyMonth.getMonth();
        const drafts = ctx.matrixDraftStates ?? new Map();
        const days = buildMatrixMonthCalendar(ctx.store, targetItem, year, month, drafts, asOfKey);
        const plan = planMatrixBatchCommit(ctx.store, targetItem, days);
        const leading = days[0]?.weekday ?? 0;
        const padCells = Array.from({length: leading}, () => `<span class="lc-checkin__matrix-pad" aria-hidden="true"></span>`).join("");
        const cells = days.map((day) => {
            const disabled = day.isFuture || !day.scheduled || day.atMost;
            const label = t("review.matrixCellAria", {date: day.date, state: t(`review.matrixState.${day.currentState}`)});
            return `<button class="lc-checkin__matrix-cell is-${day.currentState}${day.scheduled ? " is-scheduled" : ""}" type="button" data-matrix-date="${escapeHtml(day.date)}" data-matrix-original="${day.originalState}" aria-label="${escapeHtml(label)}" aria-pressed="${day.currentState !== "empty"}" ${disabled ? `disabled aria-disabled="true"` : ""}><span>${day.dayNumber}</span></button>`;
        }).join("");
        return `<details class="lc-checkin__matrix-backfill" data-matrix-backfill ${open ? "open" : ""}><summary><span>${t("review.matrixTitle")}</span><small>${escapeHtml(targetItem.name)}</small></summary><div class="lc-checkin__matrix-body"><div class="lc-checkin__matrix-head"><span>${t("date.monthYear", {year, month: month + 1})}</span><span class="lc-checkin__matrix-dirty">${t("review.matrixDirty", {n: plan.changedCount})}</span></div><div class="lc-checkin__matrix-weekdays" aria-hidden="true">${calendarWeekdays().map(day => `<span>${day}</span>`).join("")}</div><div class="lc-checkin__matrix-grid" role="group" aria-label="${t("review.matrixTitle")}">${padCells}${cells}</div><div class="lc-checkin__matrix-legend"><span><i class="is-done"></i>${t("review.matrixState.done")}</span><span><i class="is-skip"></i>${t("review.matrixState.skip")}</span><span><i class="is-empty"></i>${t("review.matrixState.empty")}</span></div><div class="lc-checkin__matrix-actions"><button type="button" class="lc-checkin__primary-button" data-matrix-commit ${plan.changedCount ? "" : "disabled"}>${t("review.matrixCommit", {n: plan.changedCount})}</button><button type="button" class="lc-checkin__text-button" data-matrix-cancel ${plan.changedCount ? "" : "disabled"}>${t("review.matrixCancel")}</button></div></div></details>`;
    };
    /* T-1512 渠道细筛与计量方式筛选：选项带命中数（其余条件不变时）；
       api 按登记前缀细分，未知身份归其他/未知，不猜插件名。 */
    const historyChannelOptions: HistoryChannelFilter[] = ["all", "manual", "tomato", "import", "api", "api:health", "api:notequery", "api:taskhorizon", "api:other", "sireader", "siplayer", "weread", "yeguif"];
    const channelLabel = (value: HistoryChannelFilter): string => value.startsWith("api:") ? t(`review.filterChannel.${value.slice(4)}`) : t(`source.${value}`);
    const filterHits = (source: HistoryChannelFilter, metering: HistoryMeteringFilter): number => filterHistoryRecords(dimensionBase, {query: ctx.historyQuery, source, metering, order: ctx.historyOrder}).length;
    const currentMetering: HistoryMeteringFilter = ctx.historyMetering ?? "all";
    const historySourceOptions = historyChannelOptions.map((value) => `<option value="${value}" ${ctx.historySource === value ? "selected" : ""}>${escapeHtml(`${channelLabel(value)} (${filterHits(value, currentMetering)})`)}</option>`).join("");
    const historyMeteringOptions: HistoryMeteringFilter[] = ["all", "session", "daily", "other"];
    const meteringLabel = (value: HistoryMeteringFilter): string => value === "all" ? t("review.filterMetering.all") : t(`review.filterMetering.${value}`);
    const historyMeteringSelect = `<label><span>${t("review.meteringLabel")}</span><select data-history-metering aria-label="${t("review.meteringAria")}">${historyMeteringOptions.map((value) => `<option value="${value}" ${(ctx.historyMetering ?? "all") === value ? "selected" : ""}>${escapeHtml(`${meteringLabel(value)} (${filterHits(ctx.historySource, value)})`)}</option>`).join("")}</select></label>`;
    const historyOrderOptions = [["newest", "review.orderNewest"], ["oldest", "review.orderOldest"]] as const;
    const resultLabel = hasHistoryFilter ? t("review.historyResultFiltered", {shown: filteredEvents.length, total: selectedEvents.length}) : t("review.historyResultAll", {total: selectedEvents.length});
    const itemOptions = ctx.store.items.map(item => `<option value="${escapeHtml(item.id)}" ${ctx.historyItemId === item.id ? "selected" : ""}>${escapeHtml(item.name)}</option>`).join("");
    const hasAdvancedHistoryFilter = Boolean(ctx.historyItemId) || ctx.historySource !== "all" || (ctx.historyMetering && ctx.historyMetering !== "all") || ctx.historyOrder !== "newest";
    const historyTools = `<section class="review-record-tools" role="search" aria-label="${t("review.searchAria")}"><label class="lc-checkin__history-search"><span class="lc-checkin__search-symbol" aria-hidden="true">⌕</span><input data-history-search type="search" value="${escapeHtml(ctx.historyQuery)}" placeholder="${t("review.searchAria")}" aria-label="${t("review.searchAria")}" enterkeyhint="search" autocapitalize="off" autocorrect="off" spellcheck="false" />${ctx.historyQuery ? `<button type="button" data-action="clear-history-query" aria-label="${t("review.clearSearch")}" title="${t("review.clearSearchTitle")}">×</button>` : ""}</label><details class="lc-checkin__history-filter-disclosure review-more-filters"${hasAdvancedHistoryFilter ? " open" : ""}><summary>${hasAdvancedHistoryFilter ? t("review.moreFiltersOn") : t("review.moreFilters")}</summary><div class="lc-checkin__history-filter-row"><label><span>${t("review.recordItem")}</span><select data-history-item aria-label="${t("review.recordItem")}"><option value="">${t("review.allItems")}</option>${itemOptions}</select></label><label><span>${t("review.sourceLabel")}</span><select data-history-source aria-label="${t("review.sourceAria")}">${historySourceOptions}</select></label>${historyMeteringSelect}<label><span>${t("review.orderLabel")}</span><select data-history-order aria-label="${t("review.orderAria")}">${historyOrderOptions.map(([value, label]) => `<option value="${value}" ${ctx.historyOrder === value ? "selected" : ""}>${t(label)}</option>`).join("")}</select></label></div></details></section>`;


        const todayDate = currentCalendarDate();
        const isCurrentMonth = year === todayDate.getFullYear() && month === todayDate.getMonth();
        const todayMonthBtn = isCurrentMonth
            ? ""
            : `<button type="button" class="lc-checkin__text-button lc-checkin__month-today" data-history-month="0" aria-label="${t("review.backToToday")}">${t("review.today")}</button>`;
        return `<div class="review-record-scopes" role="group" aria-label="${t("review.recordScope")}">
        <button type="button" data-history-scope="period" aria-pressed="${ctx.historyScope !== "day"}">${t("review.scopePeriod")}</button>
        <button type="button" data-history-scope="day" aria-pressed="${ctx.historyScope === "day"}">${t("review.scopeDay")}</button>
    </div><p class="review-scope-note">${escapeHtml(ctx.historyScope === "day" ? t("review.dayScopeHint", {date: ctx.selectedHistoryDate}) : t("review.periodScopeHint", {start: summary.startDate, end: summary.endDate}))}</p>
    <div class="lc-checkin__review-layout ${ctx.historyScope === "day" ? "" : "is-period"}">
        ${ctx.historyScope === "day" ? `<div class="lc-checkin__review-calendar">
        <div class="lc-checkin__month-nav"><button type="button" data-history-month="-1" aria-label="${t("review.prevMonth")}">‹</button><strong>${t("date.monthYear", {year, month: month + 1})}</strong>${todayMonthBtn}<button type="button" data-history-month="1" aria-label="${t("review.nextMonth")}" ${nextDisabled ? "disabled" : ""}>›</button></div>
        <div class="lc-checkin__calendar-weekdays">${calendarWeekdays().map(day => `<span>${day}</span>`).join("")}</div><div class="lc-checkin__calendar">${calendarCells}</div>${renderMatrixBackfill()}</div>` : ""}
        <div class="lc-checkin__review-detail">
            ${historyTools}${hasHistoryFilter ? `<div class="lc-checkin__history-result" role="status" aria-live="polite" aria-atomic="true"><span>${resultLabel}</span><button class="lc-checkin__text-button" type="button" data-action="clear-history-filters">${t("review.clearFilters")}</button></div>` : ""}
            ${ctx.historyScope === "day" && aggregateDetails ? `<details class="review-day-totals"><summary>${t("review.historyAggregate")}</summary>${aggregateDetails}</details>` : ""}
            <section class="lc-checkin__history-selected"><div class="lc-checkin__history-date" style="display:flex;flex-wrap:wrap;align-items:baseline;justify-content:space-between;gap:4px 10px;margin-bottom:6px"><strong>${ctx.historyScope === "day" ? escapeHtml(formatHistoryDate(ctx.selectedHistoryDate)) : t("review.scopePeriod")}</strong><span style="margin-left:auto">${escapeHtml(historyCountLabel)}</span>${directBatchButton}</div>${dayHoldingMarkup}${batchTools}${eventDetails}</section>
        </div></div>`;

    };
    const renderProjectRow = (item: ItemSummary): string => {
        const metric = projectMetrics.get(item.itemId) || projectPresentation(item);
        const stored = getItemById(ctx.store, item.itemId);
        const revision = stored ? getItemRevisionForDate(stored, calendarDateFromKey(summary.endDate)) : undefined;
        const unit = metric.mode === "closedQuota" ? t("review.projectPeriods")
            : metric.mode === "currentQuota" && revision?.schedule.quota?.countMode === "value" ? revision.unit : t("common.days");
        const label = t(({daily: "review.projectDaily", currentQuota: "review.projectCurrentQuota", closedQuota: "review.projectClosedQuota", noSchedule: "review.projectNoSchedule"} as const)[metric.mode]);
        const progress = metric.rate === null ? "" : t("review.projectProgress", {done: formatNumber(metric.completed), total: formatNumber(metric.total), unit});
        const quotaRange = item.quota?.current ? t("review.projectQuotaRange", {start: item.quota.current.startDate, end: item.quota.current.endDate}) : "";
        const history = item.quota?.elapsedPeriods && metric.mode === "currentQuota"
            ? t("review.projectQuotaHistory", {done: item.quota.completedPeriods, total: item.quota.elapsedPeriods}) : "";
        return `<button type="button" class="lc-checkin__review-item${metric.rate === null ? " is-unplanned" : ""}" data-review-insights-id="${escapeHtml(item.itemId)}" data-review-project-mode="${metric.mode}"><span class="lc-checkin__review-item-icon" aria-hidden="true">${renderIconMarkup(iconsById.get(item.itemId) || "✓")}</span><strong>${escapeHtml(item.name)}</strong><span class="lc-checkin__review-item-meta">${metric.rate !== null ? `<b class="review-project-rate">${metric.rate}%</b> ${escapeHtml(progress)}` : ""}<small class="review-project-kind">${escapeHtml(label)}${quotaRange ? ` · ${escapeHtml(quotaRange)}` : ""}${history ? ` · ${escapeHtml(history)}` : ""}</small></span>${metric.rate !== null ? `<i class="lc-checkin__review-item-bar" aria-hidden="true"><span style="width: ${metric.rate}%"></span></i>` : ""}</button>`;
    };
    const renderProjects = (): string => {
    const sortedProjects = [...summary.items].sort((a, b) => ctx.reviewProjectOrder === "name"
        ? a.name.localeCompare(b.name, getPluginLocale())
        : (projectMetrics.get(a.itemId)?.rate ?? 101) - (projectMetrics.get(b.itemId)?.rate ?? 101) || a.name.localeCompare(b.name, getPluginLocale()));
    const projectPage = Math.min(Math.max(0, ctx.reviewProjectPage || 0), Math.max(0, Math.ceil(sortedProjects.length / 8) - 1));
    const projectRows = sortedProjects.length ? sortedProjects.slice(projectPage * 8, (projectPage + 1) * 8).map(renderProjectRow).join("") : `<div class="lc-checkin__empty-description">${t("review.emptyProjects")}</div>`;

        return `<div class="review-project-tools"><label>${t("review.projectSort")} <select data-review-project-order><option value="attention" ${ctx.reviewProjectOrder !== "name" ? "selected" : ""}>${t("review.sortAttention")}</option><option value="name" ${ctx.reviewProjectOrder === "name" ? "selected" : ""}>${t("review.sortName")}</option></select></label><small>${t("review.projectScope")}</small></div><section class="lc-checkin__review-projects"><div class="lc-checkin__review-project-list">${projectRows}</div></section>${pagination(projectPage, sortedProjects.length, 8, "data-review-project-page")}`;
    };
    const renderComparison = (): string => {
        const previousRange = getPreviousReviewRange({startDate: summary.startDate, endDate: summary.endDate});
        const previous = previousRange ? buildCustomSummaryContext(ctx.store, previousRange, asOf) : undefined;
        // Quota progress and daily opportunities have different denominators;
        // keep record comparisons, without presenting a meaningless rate delta.
        const nonComparableRateIds = new Set([...summary.items, ...(previous?.items || [])].filter(item => item.quota).map(item => item.itemId));
        const comparison = previous ? buildReviewComparison(viewSummary, coverage(previous)) : undefined;
        return comparison ? `${renderReviewCompareSection(comparison, true)}<div class="lc-checkin__compare-item-list">${renderReviewCompareItems(comparison, {nonComparableRateIds})}</div>` : t("review.compareEmpty");
    };
    /* T-1879 / BP-002：分析看板多维度筛选与下钻（前置声明以便热力图、强度、均衡与 LifeLog 统一跟随） */
    const filterGroupId = ctx.analysisFilterGroupId || "";
    const filterItemId = ctx.analysisFilterItemId || "";
    const activeItems = ctx.store.items.filter(i => !i.archived);
    const availableGroups = [...new Set(activeItems.map(i => i.group || t("review.ungrouped")).filter(Boolean))].sort();
    const candidateGroupItems = filterGroupId
        ? activeItems.filter(i => (i.group || t("review.ungrouped")) === filterGroupId)
        : activeItems;
    const candidateGroupItemIds = new Set(candidateGroupItems.map(i => i.id));
    const hasAnalysisFilter = Boolean(filterGroupId || filterItemId);
    const focusedItem = filterItemId ? getItemById(ctx.store, filterItemId) : undefined;
    const focusedLabel = focusedItem ? focusedItem.name : filterGroupId ? filterGroupId : "";

    const renderStrength = (): string => {
    /* T-1227 强度曲线：近 30 天每项目强度（0~100），与建议引擎共用 habit-score 实现。 */
    const strengthEndExclusive = dateKey(new Date(asOf.getFullYear(), asOf.getMonth(), asOf.getDate() + 1));
    const strengthTodayKey = dateKey(asOf);
    const strengthStart = dateKey(new Date(asOf.getFullYear(), asOf.getMonth(), asOf.getDate() - 29));
    // Strength has its own 30-day scope, including its candidate list. Changing
    // the overview period must not change the mean or invalidate a selection.
    const strengthItems = buildCustomSummaryContext(ctx.store, {startDate: strengthStart, endDate: ctx.analyticsSnapshot.asOf}, asOf).items;
    let strengthCount = 0;
    let strengthSum = 0;
    const strengthSumPoints = new Map<string, {sum: number; count: number}>();
    const effectiveStrengthId = ctx.reviewStrengthItemId || filterItemId || "";
    const selectedStrength = strengthItems.some(item => item.itemId === effectiveStrengthId)
        ? getItemById(ctx.store, effectiveStrengthId)
        : undefined;
    let selectedChart = "";
    let selectedResilienceBar = "";
    strengthItems.filter(entry => !selectedStrength || entry.itemId === selectedStrength.id).forEach((entry) => {
        const storeItem = getItemById(ctx.store, entry.itemId);
        if (!storeItem) return "";
        const itemEndExclusive = isComplete(ctx.store, storeItem, asOf) ? strengthEndExclusive : strengthTodayKey;
        const scoreDays = collectHabitScoreDays(ctx.store, storeItem, strengthStart, itemEndExclusive, ctx.streakFreezePeriods);
        const freq = scheduleFrequency(getItemRevisionForDate(storeItem, asOf).schedule);
        const series = buildHabitScoreSeries(scoreDays, freq);
        if (!series.length) return "";
        strengthCount += 1;
        const current = series[series.length - 1].score;
        strengthSum += current;
        for (const point of series) {
            const bucket = strengthSumPoints.get(point.date) || {sum: 0, count: 0};
            bucket.sum += point.score;
            bucket.count += 1;
            strengthSumPoints.set(point.date, bucket);
        }
        /* Individual selection generates just this project's chart. */
        if (selectedStrength) {
            selectedChart = renderLineChart({title: storeItem.name, unit: "%", points: series.map(point => ({label: point.date.slice(5), value: point.score}))}, {width: 320, height: 150, labelStride: 7});
            const ema = summarizeHabitScoreSeries(series, freq);
            selectedResilienceBar = renderHabitStrengthBar(ema, {
                title: t("insights.strengthBarTitle"),
                stageLabels: {strong: t("insights.strengthStageStrong"), growing: t("insights.strengthStageGrowing"), seed: t("insights.strengthStageSeed")},
            });
        }
    });
    /* The average and individual selectors each display a single chart. */
    const averagedStrengthSeries = [...strengthSumPoints.entries()]
        .sort((left, right) => left[0].localeCompare(right[0]))
        .map(([date, bucket]) => ({label: date.slice(5), value: Math.round((bucket.sum / bucket.count) * 10) / 10}));
    const strengthOverview = !selectedStrength && averagedStrengthSeries.length
        ? renderLineChart({title: t("review.foldStrength"), unit: "%", points: averagedStrengthSeries}, {width: 320, height: 150, labelStride: 7})
        : "";
    const strengthAverage = strengthCount ? Math.round((strengthSum / strengthCount) * 10) / 10 : 0;
    const overviewResilienceBar = !selectedStrength && strengthCount > 0
        ? renderHabitStrengthBar(strengthAverage, {
            title: t("insights.strengthBarTitle"),
            stageLabels: {strong: t("insights.strengthStageStrong"), growing: t("insights.strengthStageGrowing"), seed: t("insights.strengthStageSeed")},
        })
        : "";
    const weakDiag = diagnoseWeakestDayOfWeek(ctx.store, {
        days: 30,
        ...(selectedStrength ? {itemId: selectedStrength.id} : filterGroupId ? {itemIds: candidateGroupItemIds} : {}),
        asOf,
    });
    const weakNote = weakDiag?.hasWeakness
        ? `<p class="review-scope-note" data-weakest-day="${weakDiag.weakestDay.dayOfWeek}">💡 ${escapeHtml(t("insights.weakestDayBadge", {day: t(`date.wd${weakDiag.weakestDay.dayOfWeek}`), rate: weakDiag.weakestDay.rate, completed: weakDiag.weakestDay.completed, scheduled: weakDiag.weakestDay.scheduled}))} · ${escapeHtml(t(weakDiag.weakestDay.dayOfWeek === 0 || weakDiag.weakestDay.dayOfWeek === 6 ? "insights.weakestDayAdviceWeekend" : "insights.weakestDayAdviceWeekday"))}</p>`
        : "";

        const options = strengthItems.map(item => `<option value="${escapeHtml(item.itemId)}" ${selectedStrength?.id === item.itemId ? "selected" : ""}>${escapeHtml(item.name)}</option>`).join("");
        return `<label class="review-project-tools">${t("review.strengthView")}<select data-review-strength-item><option value="" ${selectedStrength ? "" : "selected"}>${t("review.strengthAverage")}</option>${options}</select></label><p class="review-scope-note">${t("review.strengthScope", {start: strengthStart, end: ctx.analyticsSnapshot.asOf})}</p><div class="lc-checkin__strength-overview"><header><strong>${escapeHtml(selectedStrength?.name || t("review.strengthAverage"))}</strong><em>${t("review.strengthPoints", {n: strengthAverage})}</em></header>${selectedStrength ? selectedResilienceBar : overviewResilienceBar}${selectedStrength ? selectedChart : strengthOverview}${weakNote}</div>`;
    };
    const renderBalance = (): string => {
    const groupMap = new Map<string, {name: string; completed: number; scheduled: number}>();
    const balanceItems = filterItemId
        ? summary.items.filter(item => item.itemId === filterItemId)
        : filterGroupId
            ? summary.items.filter(item => candidateGroupItemIds.has(item.itemId))
            : summary.items;
    for (const item of balanceItems) {
        if (item.quota) continue;
        const storeItem = getItemById(ctx.store, item.itemId);
        const group = storeItem?.group || t("review.ungrouped");
        const entry = groupMap.get(group) || {name: group, completed: 0, scheduled: 0};
        entry.completed += item.completedDays;
        entry.scheduled += item.scheduledDays;
        groupMap.set(group, entry);
    }
    const groupBars = [...groupMap.values()]
        .filter((entry) => entry.scheduled > 0)
        .sort((left, right) => right.completed / right.scheduled - left.completed / left.scheduled)
        .map((entry) => {
            const rate = Math.round((entry.completed / entry.scheduled) * 100);
            return `<div class="lc-checkin__balance-row"><strong>${escapeHtml(entry.name)}</strong><span>${entry.completed}/${entry.scheduled}</span><i class="lc-checkin__balance-bar"><span style="width:${Math.min(100, Math.round((entry.completed / Math.max(1, entry.scheduled)) * 100))}%"></span></i><em>${rate}%</em></div>`;
        }).join("");

        const quotaItems = balanceItems.filter(item => item.quota);
        const visibleQuota = quotaItems.slice(0, 8).map(renderProjectRow).join("");
        const remainingQuota = quotaItems.slice(8);
        return `<h3 class="review-section-heading">${t("review.balanceDaily")}</h3><section class="lc-checkin__balance">${groupBars || t("review.emptyProjects")}</section>${quotaItems.length ? `<h3 class="review-section-heading">${t("review.balanceQuota")}</h3><div class="lc-checkin__review-project-list">${visibleQuota}</div>${remainingQuota.length ? `<details class="review-quota-more"><summary>${t("review.expandAll", {n: quotaItems.length})}</summary><div class="lc-checkin__review-project-list">${remainingQuota.map(renderProjectRow).join("")}</div></details>` : ""}` : ""}`;
    };
    const getScopedStore = (): {scopeKey: string; store: CheckinStore} => {
        if (focusedItem) {
            const itemEvents = storeIndex?.byItem.get(focusedItem.id) ?? ctx.store.events.filter((e) => e.itemId === focusedItem.id);
            return {
                scopeKey: `item:${focusedItem.id}`,
                store: {...ctx.store, items: [focusedItem], events: itemEvents},
            };
        }
        if (filterGroupId) {
            return {
                scopeKey: `group:${filterGroupId}`,
                store: {...ctx.store, items: candidateGroupItems, events: ctx.store.events.filter((e) => candidateGroupItemIds.has(e.itemId))},
            };
        }
        return {scopeKey: "all", store: ctx.store};
    };
    const getCachedYearHeatmap = (scopeKey: string, targetStore: CheckinStore, year: number): ReturnType<typeof buildYearHeatmap> => {
        const key = `${scopeKey}:${year}`;
        let cached = hmCache.yearHeatmapByScope.get(key);
        if (!cached) {
            cached = buildYearHeatmap(targetStore, year);
            hmCache.yearHeatmapByScope.set(key, cached);
        }
        return cached;
    };
    const getCachedQuantHeatmap = (item: NonNullable<typeof focusedItem>, targetVal: number, year: number, unitLabel: string, sourceEvents: readonly CheckinEvent[]): ReturnType<typeof buildQuantitativeHeatmap> => {
        const todayKey = ctx.analyticsSnapshot.asOf;
        const revNow = getItemRevisionForDate(item, asOf);
        const key = `${item.id}:${year}:${todayKey}:${targetVal}:${unitLabel}:${item.direction || ""}:${revNow.kind}:${item.revisions.length}:${(item.archivePeriods || []).length}`;
        let cached = hmCache.quantHeatmapByScope.get(key);
        if (!cached) {
            cached = buildQuantitativeHeatmap(sourceEvents, targetVal, year, {
                unit: unitLabel,
                itemId: item.id,
                direction: item.direction,
                kind: revNow.kind,
                createdDate: item.createdDate,
                asOf: todayKey,
                isDayValid: (dayKey) => dayKey <= todayKey && isItemAvailableOnDate(item, calendarDateFromKey(dayKey)),
                getDayRule: (dayKey) => {
                    const rev = getItemRevisionForDate(item, calendarDateFromKey(dayKey));
                    return {
                        target: rev.kind === "binary" ? 1 : rev.target,
                        unit: rev.unit || unitLabel,
                        direction: rev.direction,
                        kind: rev.kind,
                    };
                },
            });
            hmCache.quantHeatmapByScope.set(key, cached);
        }
        return cached;
    };
    const renderHeatmap = (): string => {
        const heatmapYear = Number(ctx.analyticsSnapshot.asOf.slice(0, 4)) + ctx.heatmapYearOffset;
        if (focusedItem) {
            const rev = getItemRevisionForDate(focusedItem, asOf);
            const targetVal = rev.kind === "binary" ? 1 : rev.target;
            const unitLabel = rev.unit || t("heat.unit");
            const itemEvents = storeIndex?.byItem.get(focusedItem.id) ?? ctx.store.events;
            const quant = getCachedQuantHeatmap(focusedItem, targetVal, heatmapYear, unitLabel, itemEvents);
            const quantSvg = renderQuantitativeHeatmap(quant, {
                ariaLabel: t("review.quantHeatmapAria", {year: heatmapYear, name: focusedItem.name, completed: quant.completedDays, total: formatNumber(quant.totalValue), unit: unitLabel}),
                monthLabel: month => t("review.heatmapMonth", {n: month}),
                weekdayLabel: offset => t(`date.wd${(offset + 1) % 7}`),
                dayLabel: day => day.skip ? t("review.heatmapDaySkip", {date: day.date}) : `${t("review.quantHeatmapDay", {date: day.date, value: formatNumber(day.value), target: formatNumber(day.target), unit: unitLabel, pct: Math.round(day.ratio * 100)})}${day.note ? ` · ${day.note}` : ""}`,
            });
            return `<section class="lc-checkin__year-heatmap"><div class="lc-checkin__heatmap-nav" role="group"><button type="button" data-heatmap-year="-1" aria-label="${t("review.prevYear")}">‹</button><strong>${heatmapYear}</strong><button type="button" data-heatmap-year="1" aria-label="${t("review.nextYear")}"${ctx.heatmapYearOffset >= 0 ? " disabled" : ""}>›</button></div><div class="lc-checkin__yearheatmap-scroll"><div class="lc-checkin__yearheatmap-mobile-hint" aria-hidden="true"><span class="lc-checkin__hint-pill">${escapeHtml(t("heat.mobileSwipeHint"))}</span></div>${quantSvg}</div><div class="lc-checkin__yearheatmap-meta"><small>${t("review.heatmapHint")}</small><span class="lc-checkin__yearheatmap-legend" aria-label="${t("review.heatmapLegend")}"><em>${t("review.heatmapLess")}</em>${[0,1,2,3,4].map(level => `<i class="is-level-${level}" aria-hidden="true"></i>`).join("")}<em>${t("review.heatmapMore")}</em><i class="is-skip"></i><em>${t("review.heatmapSkip")}</em></span><small>${escapeHtml(t("review.quantHeatmapTotal", {year: heatmapYear, completed: quant.completedDays, total: formatNumber(quant.totalValue), unit: unitLabel}))}</small></div>${renderHeatmapA11yTable(heatmapYear, summarizeHeatmapMonths(quant.days, "value"), true)}</section>`;
        }
        const scoped = getScopedStore();
        const heatmap = getCachedYearHeatmap(scoped.scopeKey, scoped.store, heatmapYear);
        return `<section class="lc-checkin__year-heatmap"><div class="lc-checkin__heatmap-nav" role="group"><button type="button" data-heatmap-year="-1" aria-label="${t("review.prevYear")}">‹</button><strong>${heatmapYear}</strong><button type="button" data-heatmap-year="1" aria-label="${t("review.nextYear")}"${ctx.heatmapYearOffset >= 0 ? " disabled" : ""}>›</button></div><div class="lc-checkin__yearheatmap-scroll"><div class="lc-checkin__yearheatmap-mobile-hint" aria-hidden="true"><span class="lc-checkin__hint-pill">${escapeHtml(t("heat.mobileSwipeHint"))}</span></div>${renderYearHeatmap(heatmap, {ariaLabel: t("review.heatmapAria", {year: heatmapYear, n: heatmap.total}), monthLabel: month => t("review.heatmapMonth", {n: month}), weekdayLabel: offset => t(`date.wd${(offset + 1) % 7}`), dayLabel: day => day.skip ? t("review.heatmapDaySkip", {date: day.date}) : t("review.heatmapDayRecords", {date: day.date, n: day.count})})}</div><div class="lc-checkin__yearheatmap-meta"><small>${t("review.heatmapHint")}</small><span class="lc-checkin__yearheatmap-legend" aria-label="${t("review.heatmapLegend")}"><em>${t("review.heatmapLess")}</em>${[0,1,2,3,4].map(level => `<i class="is-level-${level}" aria-hidden="true"></i>`).join("")}<em>${t("review.heatmapMore")}</em><i class="is-skip"></i><em>${t("review.heatmapSkip")}</em></span><small>${t("review.heatmapTotal", {year: heatmapYear, n: heatmap.total})}</small></div><details class="lc-checkin__heatmap-weekly"><summary>${t("review.heatmapWeeklyTitle")}</summary><div class="lc-checkin__yearheatmap-scroll">${renderWeeklyHeatmap(heatmap, {ariaLabel: t("review.heatmapWeeklyLabel"), weekLabel: week => t("review.heatmapWeekAria", {start: week.start, end: week.end, records: week.records, days: week.active})})}</div><small>${t("review.heatmapWeeklyHint")}</small></details>${renderHeatmapA11yTable(heatmapYear, summarizeHeatmapMonths(heatmap.days, "count"), false)}</section>`;
    };
    const renderTrends = (): string => {
    /* T-1623：趋势标题/单位是持久化快照数据（写入时的语言），呈现层按系列键本地化；
       存储标题不识别时原样回退（向前兼容），charts.ts 纯函数与其守门夹具零改动。 */
    const presentTrend = (key: "weekly" | "monthly" | "daily" | "yearly"): typeof ctx.analyticsSnapshot.weekly => {
        const series = ctx.analyticsSnapshot[key];
        const dailyDays = /^近(\d+)天活跃$/.exec(series.title);
        const title = dailyDays ? t("charts.dailyTitle", {n: Number(dailyDays[1])})
            : series.title === "近12周完成率" ? t("charts.weeklyTitle")
            : series.title === "近6个月记录数" ? t("charts.monthlyTitle")
            : series.title === "年度记录数" ? t("charts.yearlyTitle")
            : series.title;
        const unit = series.unit === "条" ? t("charts.unitRecords") : series.unit === "天" ? t("charts.unitDays") : series.unit;
        return {...series, title, unit};
    };
    const weeklyTrend = presentTrend("weekly");
    const monthlyTrend = presentTrend("monthly");
    const dailyTrend = presentTrend("daily");
    const yearlyTrend = presentTrend("yearly");
    const trendCard = (series: typeof weeklyTrend, chart: string, helper = t("review.trendCompared")) => {
        const stats = summarizeTrend(series);
        const direction = stats.delta > 0 ? "↑" : stats.delta < 0 ? "↓" : "→";
        return `<div class="lc-checkin__trend-card"><header><div><h3>${escapeHtml(series.title)}</h3><small>${escapeHtml(helper)}</small></div><strong>${stats.current}${escapeHtml(series.unit)}</strong></header><div class="lc-checkin__trend-stats"><span><small>${t("review.trendAverage")}</small><b>${stats.average}${escapeHtml(series.unit)}</b></span><span><small>${t("review.trendBest")}</small><b>${stats.best}${escapeHtml(series.unit)}</b></span><span class="is-${stats.delta > 0 ? "up" : stats.delta < 0 ? "down" : "flat"}"><small>${t("review.trendChange")}</small><b>${direction} ${Math.abs(stats.delta)}${escapeHtml(series.unit)}</b></span></div>${chart}</div>`;
    };

        const key = ctx.reviewTrend || "weekly";
        const series = {weekly: weeklyTrend, monthly: monthlyTrend, daily: dailyTrend, yearly: yearlyTrend}[key];
        const chart = key === "weekly" || key === "daily" ? renderLineChart(series, {labelStride: key === "daily" ? 7 : 3}) : renderBarChart(series);
        const dataTable = `<details class="review-chart-data"><summary>${t("review.chartData")}</summary><div class="review-chart-table"><table><caption>${escapeHtml(series.title)}</caption><thead><tr><th scope="col">${t("review.chartDate")}</th><th scope="col">${t("review.chartValue")} (${escapeHtml(series.unit)})</th></tr></thead><tbody>${series.points.map(point => `<tr><th scope="row">${escapeHtml(point.label)}</th><td>${escapeHtml(formatNumber(point.value))}</td></tr>`).join("")}</tbody></table></div></details>`;
        return `<label class="review-analysis-trend">${t("review.trendMetric")}<select data-review-trend>${(["weekly", "monthly", "daily", "yearly"] as const).map(name => `<option value="${name}" ${key === name ? "selected" : ""}>${escapeHtml(presentTrend(name).title)}</option>`).join("")}</select></label><p class="review-scope-note">${t("review.trendScope")}</p><div class="lc-checkin__trend-grid">${trendCard(series, chart, key === "daily" ? t("review.trendDailyHint") : t("review.trendCompared"))}</div>${dataTable}`;
    };
    const renderReminders = (): string => {
    const rawReminders = filterReminderEntries(projectReminderCenter(ctx.store, ctx.occasionStore, asOf, ctx.reminderUserActions, {advanceOnce: ctx.reminderAdvanceOnce === true, timeZone: ctx.timeZone}), ctx.reminderFilter);
    /* 同一打卡只保留最新实例，累计次数以内联摘要展示，避免提醒列表纵向膨胀。 */
    const reminderByTitle = new Map<string, (typeof rawReminders)[number] & {occurrenceCount?: number}>();
    rawReminders.forEach((entry) => {
        const key = `${entry.source}:${entry.sourceId}`;
        const previous = reminderByTitle.get(key);
        if (!previous || entry.dueDate >= previous.dueDate) reminderByTitle.set(key, {...entry, occurrenceCount: (previous?.occurrenceCount ?? 0) + 1});
        else previous.occurrenceCount = (previous.occurrenceCount ?? 1) + 1;
    });
    const reminders = [...reminderByTitle.values()];
    /* 11.0-C 延期/跳过：未完成条目给入口，已延期/已跳过条目只留恢复，已完成是终态不给动作。 */
    const reminderActionButtons = (entry: (typeof reminders)[number]): string => {
        const id = escapeHtml(entry.id);
        const name = escapeHtml(entry.title);
        if (entry.status === "snoozed" || entry.status === "skipped") {
            return `<span class="lc-checkin__reminder-actions" role="group" aria-label="${escapeHtml(t("review.reminderActionsAria"))}"><button class="lc-checkin__reminder-action" type="button" data-reminder-action="restore" data-reminder-id="${id}" title="${escapeHtml(t("review.reminderRestoreScope"))}" aria-label="${escapeHtml(t("review.reminderRestoreAria", {name: entry.title}))}">${t("review.reminderRestore")}</button></span>`;
        }
        if (entry.status === "completed") return "";
        /* T-1586：动作作用域说明——稍后=当日实例、顺延=下一周期、跳过=本期（长期生效可恢复）。 */
        return `<span class="lc-checkin__reminder-actions" role="group" aria-label="${escapeHtml(t("review.reminderActionsAria"))}"><button class="lc-checkin__reminder-action" type="button" data-reminder-action="snooze" data-reminder-id="${id}" title="${escapeHtml(t("review.reminderSnoozeScope"))}" aria-label="${escapeHtml(t("review.reminderSnoozeAria", {name: entry.title}))}">${t("review.reminderSnooze")}</button><button class="lc-checkin__reminder-action" type="button" data-reminder-action="defer" data-reminder-id="${id}" title="${escapeHtml(t("review.reminderDeferScope"))}" aria-label="${escapeHtml(t("review.reminderDeferAria", {name: entry.title}))}">${t("review.reminderDefer")}</button><button class="lc-checkin__reminder-action" type="button" data-reminder-action="skip" data-reminder-id="${id}" title="${escapeHtml(t("review.reminderSkipScope"))}" aria-label="${escapeHtml(t("review.reminderSkipAria", {name: entry.title}))}">${t("review.reminderSkip")}</button></span>`;
    };
    const reminderRows = reminders.length ? reminders.map((entry) => {
        /* 延期/跳过是"对该次实例"的动作，补上原日期才说得清指的是哪天。 */
        const dueLabel = formatHistoryDate(entry.dueDate);
        const timing = entry.status === "completed" ? t("review.remindersCompleted")
            : entry.status === "overdue" ? t("review.remindersOverdue")
            : entry.status === "snoozed" ? t("review.remindersSnoozed")
            : entry.status === "skipped" ? t("review.remindersSkipped")
            : entry.daysUntil === 0 ? t("review.remindersToday") : t("review.remindersUpcoming", {n: entry.daysUntil});
        const source = entry.source === "checkin" ? t("review.remindersCheckin") : t("review.remindersOccasion");
        const count = (entry.occurrenceCount ?? 1) > 1 ? ` · ${t("review.reminderTimes", {n: entry.occurrenceCount ?? 1})}` : "";
        return `<article class="lc-checkin__reminder-row is-${entry.status}" data-reminder-id="${escapeHtml(entry.id)}"><div class="lc-checkin__reminder-content"><span class="lc-checkin__reminder-source">${escapeHtml(source)}</span><strong title="${escapeHtml(entry.title)}">${escapeHtml(entry.title)}</strong>${entry.note ? `<small>${escapeHtml(entry.note)}</small>` : ""}</div><span class="lc-checkin__reminder-timing"><time datetime="${escapeHtml(entry.dueDate)}">${escapeHtml(dueLabel)}</time><span>${escapeHtml(timing)}${count}</span></span>${reminderActionButtons(entry)}</article>`;
    }).join("") : `<div class="lc-checkin__empty-description">${t("review.remindersEmpty")}</div>`;
    /* 逾期历史：过去发生、从未补记的日期（T-100 投影），可一键补记。 */
    const overdueHistory = (ctx.reminderFilter === "all" || ctx.reminderFilter === "overdue" ? projectOverdueOccurrenceHistory(ctx.occasionStore, asOf, ctx.timeZone) : []).slice(0, 12);
    /* 逾期历史折叠（T-117）：默认只展示前 4 条，其余折叠进「展开全部」。 */
    const OVERDUE_VISIBLE = 4;
    const overdueRow = (entry: {occasionId: string; occurrenceDate: string; name: string; overdueDays: number}) => `<article class="lc-checkin__reminder-row is-overdue" data-overdue-occasion="${escapeHtml(entry.occasionId)}" data-overdue-date="${escapeHtml(entry.occurrenceDate)}"><div class="lc-checkin__reminder-content"><span class="lc-checkin__reminder-source">${escapeHtml(t("review.remindersOccasion"))}</span><strong title="${escapeHtml(entry.name)}">${escapeHtml(entry.name)}</strong></div><span class="lc-checkin__reminder-timing">${escapeHtml(entry.occurrenceDate)} · ${t("review.overdueDays", {n: entry.overdueDays})}</span><button class="lc-checkin__reminder-action" type="button" data-occasion-complete data-occasion-id="${escapeHtml(entry.occasionId)}" data-occasion-date="${escapeHtml(entry.occurrenceDate)}" aria-label="${escapeHtml(t("review.catchUpAria", {name: entry.name, date: entry.occurrenceDate}))}">${t("review.catchUp")}</button></article>`;
    const overdueVisibleRows = overdueHistory.slice(0, OVERDUE_VISIBLE).map(overdueRow).join("");
    const overdueMoreRows = overdueHistory.slice(OVERDUE_VISIBLE).map(overdueRow).join("");
    const overdueHistorySection = overdueHistory.length ? `<div class="lc-checkin__overdue-history"><h3>${t("review.overdueHistory")} · ${overdueHistory.length}</h3>${overdueVisibleRows}${overdueMoreRows ? `<div data-overdue-more hidden>${overdueMoreRows}</div><button class="lc-checkin__text-button" type="button" data-overdue-expand>${t("review.expandAll", {n: overdueHistory.length})}</button>` : ""}</div>` : "";

        const reminderTitleId = `lc-reminder-center-title-${++reminderCenterSequence}`;
        return `<section class="lc-checkin__reminder-center" aria-labelledby="${reminderTitleId}"><div class="lc-checkin__reminder-heading"><h2 id="${reminderTitleId}">${t("review.remindersTitle")}</h2><select data-reminder-filter aria-label="${t("review.remindersTitle")}"><option value="all" ${ctx.reminderFilter === "all" ? "selected" : ""}>${t("review.remindersTitle")}</option><option value="overdue" ${ctx.reminderFilter === "overdue" ? "selected" : ""}>${t("review.remindersOverdue")}</option><option value="today" ${ctx.reminderFilter === "today" ? "selected" : ""}>${t("review.remindersToday")}</option><option value="upcoming" ${ctx.reminderFilter === "upcoming" ? "selected" : ""}>${t("review.remindersUpcoming", {n: 1})}</option><option value="completed" ${ctx.reminderFilter === "completed" ? "selected" : ""}>${t("review.remindersCompleted")}</option></select></div><div class="lc-checkin__reminder-list">${reminderRows}</div>${overdueHistorySection}</section>`;
    };
    const renderAwards = (): string => {
        const achievements = buildAchievements(ctx.store, asOf);
    const earnedCount = achievements.filter((entry) => entry.achieved).length;
    const achievementCategories = (["milestone", "consistency", "quality", "reflection", "rhythm"] as const).map((category) => {
        const entries = achievements.filter((entry) => entry.category === category);
        const earned = entries.filter((entry) => entry.achieved).length;
        const cards = entries.map((entry) => `<div class="lc-checkin__achievement ${entry.achieved ? "is-achieved" : ""}" title="${escapeHtml(t(entry.descriptionKey))}"><span class="lc-checkin__achievement-icon" aria-hidden="true">${entry.icon}</span><strong>${escapeHtml(t(entry.nameKey))}</strong><small>${entry.achieved ? t("review.achieved") : `${Math.min(entry.progress, entry.target)}/${entry.target}`}</small></div>`).join("");
        return `<details class="lc-checkin__achievement-category"${category === "milestone" ? " open" : ""}><summary><span>${t(`review.achievementCategory.${category}`)}</span><em>${earned}/${entries.length}</em><i aria-hidden="true">⌄</i></summary><div class="lc-checkin__achievement-grid">${cards}</div></details>`;
    }).join("");

        return `<p class="review-scope-note">${t("review.lifetimeScope")} · ${earnedCount}/${achievements.length}</p><div class="lc-checkin__achievement-categories">${achievementCategories}</div>`;
    };
    const renderReport = (): string => {
        const capability = ctx.agentCapability;
        const agentStatus = capability?.state === "registered" ? t("review.assistantRegistered", {n: capability.count})
            : t(capability?.state === "failed" ? "review.assistantFailed" : capability?.state === "pending" ? "review.assistantPending" : "review.assistantUnsupported");
        const providerStatus = ctx.summaryProvidersCount ? (ctx.summaryProviderNames?.join("、") || t("review.assistantProviderConnected", {n: ctx.summaryProvidersCount})) : t("review.assistantNoProvider");
        const goal = ctx.reviewAssistantGoal || "summary";
        const prompt = buildReviewPrompt(summary, goal);
        const providerButton = ctx.summaryProvidersCount ? `<button class="lc-checkin__text-button" type="button" data-action="generate-summary" ${ctx.summaryRefreshing ? "disabled aria-busy=\"true\"" : ""}>${ctx.summaryRefreshing ? t("review.agentRefreshing") : t("review.assistantGenerate")}</button>` : `<p class="review-scope-note">${t("review.assistantProviderHowHint")}</p>`;
        const assistant = `<section class="review-assistant" aria-label="${t("review.assistantTitle")}" data-summary-refresh-state="${ctx.summaryRefreshing ? "loading" : ctx.summaryError ? "error" : "idle"}">
            <header><h3>${t("review.assistantTitle")}</h3><span>${escapeHtml(t("review.assistantScope", {start: summary.startDate, end: summary.endDate}))}</span></header>
            <div class="review-assistant-status"><div><strong>${t("review.assistantSiYuan")}</strong><span>${escapeHtml(agentStatus)}</span></div><div><strong>${t("review.assistantProvider")}</strong><span>${escapeHtml(providerStatus)}</span>${providerButton}</div></div>
            <label>${t("review.assistantGoal")}<select data-review-assistant-goal>${(["summary", "patterns", "plan"] as const).map(value => `<option value="${value}" ${goal === value ? "selected" : ""}>${t(`review.assistantGoal.${value}`)}</option>`).join("")}</select></label>
            <div class="review-assistant-actions"><button class="lc-checkin__small-button" type="button" data-action="copy-open-review-agent">${t("review.assistantCopyOpen")}</button><button class="lc-checkin__text-button" type="button" data-action="copy-review-prompt">${t("review.assistantCopy")}</button>${ctx.analysisHistoryCount ? `<button class="lc-checkin__text-button" type="button" data-action="view-analysis-history">${t("agent.historyTitle")}</button>` : ""}</div>
            <p class="review-scope-note">${t("review.assistantHow")}</p>
            <details class="review-assistant-prompt"><summary>${t("review.assistantPromptPreview")}</summary><textarea readonly rows="7" data-review-assistant-prompt aria-label="${t("review.assistantPromptLabel")}">${escapeHtml(prompt)}</textarea></details>
            ${ctx.summaryRefreshing ? `<div class="lc-checkin__ai-thinking-host" data-review-summary-thinking-host role="status" aria-busy="true" aria-label="${escapeHtml(t("review.agentRefreshing"))}"></div>` : ""}
            ${ctx.summaryCacheState === "stale" ? `<p class="review-scope-note" data-summary-cache-state="stale">${t("review.assistantStale")}</p>` : ""}
            ${ctx.summaryError ? `<p class="lc-checkin__error" role="alert">${escapeHtml(ctx.summaryError)}</p>` : ""}
        </section>`;
        const aiCoachSection = `<section class="lc-checkin__ai-coach" data-ai-coach-section>
            <div class="lc-checkin__ai-coach-header">
                <div>
                    <strong>🤖 ${t("review.aiCoachTitle")}</strong>
                    <p>${t("review.aiCoachDesc")}</p>
                    <p class="lc-checkin__ai-privacy-note" data-ai-coach-privacy>${ctx.aiDestinationLabel ? escapeHtml(t("review.aiCoachPrivacyNoteWithDest", {dest: ctx.aiDestinationLabel})) : t("review.aiCoachPrivacyNote")}</p>
                </div>
                <button type="button" class="lc-checkin__primary-button" data-action="generate-ai-coach" ${ctx.aiCoachLoading ? "disabled aria-busy=\"true\"" : ""}>
                    ${ctx.aiCoachLoading ? t("review.aiCoachGenerating") : t("review.generateAiCoach")}
                </button>
            </div>
            ${ctx.aiCoachLoading ? `<div class="lc-checkin__ai-thinking-host" data-ai-coach-thinking-host role="status" aria-busy="true" aria-label="${escapeHtml(t("review.aiCoachGenerating"))}"></div>` : ""}
            ${ctx.aiCoachGuide ? `<div class="lc-checkin__ai-coach-guide" data-ai-coach-guide role="status"><span>${escapeHtml(ctx.aiCoachGuide)}</span><button type="button" class="lc-checkin__text-button" data-action="open-ai-settings">${t("today.openAiSettings")}</button></div>` : ""}
            ${ctx.aiCoachAdvice ? `<div class="lc-checkin__ai-coach-result" data-ai-coach-result>${escapeHtml(ctx.aiCoachAdvice)}</div>` : ""}
            ${!ctx.aiCoachAdvice && ctx.aiCoachDraft ? `<div class="lc-checkin__ai-coach-result is-offline-draft" data-ai-coach-draft><div class="lc-checkin__ai-coach-draft-head"><span class="lc-checkin__ai-draft-chip" data-ai-offline-draft-tag>${t("ai.offlineDraftTag")}</span><small>${t("ai.offlineDraftHint")}</small></div><div>${escapeHtml(ctx.aiCoachDraft)}</div></div>` : ""}
        </section>`;
        const hasGenerated = Boolean(ctx.summaryText) && ctx.summaryCacheState !== "stale";
        const generatedDate = ctx.analysisLastGeneratedAt ? new Date(ctx.analysisLastGeneratedAt) : undefined;
        const generatedAt = generatedDate && Number.isFinite(generatedDate.getTime())
            ? generatedDate.toLocaleString(getPluginLocale(), {year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit"}) : summary.endDate;
        const localSummaryText = hasGenerated ? "" : buildLocalSummaryText({...viewSummary, items: rankedSummaryItems});
        const generated = hasGenerated
            ? `<div class="lc-checkin__summary-text" data-summary-source="agent"><small>${escapeHtml(t("review.assistantGenerated", {date: generatedAt}))}</small><div>${escapeHtml(ctx.summaryText || "")}</div></div>`
            : `<div class="lc-checkin__summary-text is-local" data-summary-source="local"><small>${t("review.assistantLocal")}</small><div>${escapeHtml(localSummaryText)}</div><small>${t("review.coverageHint")}</small></div>`;
        const suggestionPanel = ctx.suggestionWorkflow ? renderSuggestionWorkflowPanel(ctx.suggestionWorkflow) : "";
        /* T-1359：智能体项目草案卡——检查并保存进入普通编辑器，不直接写 store。 */
        const draftCards = (ctx.projectDrafts || []).map((draft, index) => `<div class="lc-checkin__review-draft" data-project-draft="${index}"><strong>${escapeHtml(draft.name)}</strong><span>${escapeHtml(summarizeProjectDraft(draft))}</span><button class="lc-checkin__text-button" type="button" data-action="edit-project-draft" data-draft-index="${index}" aria-label="${escapeHtml(t("review.draftInspectAria", {name: draft.name}))}">${t("review.draftInspect")}</button></div>`).join("");
        const draftsBlock = draftCards ? `<div class="lc-checkin__review-drafts" data-project-drafts><strong>${t("review.draftsTitle")}</strong>${draftCards}</div>` : "";
        return `${aiCoachSection}${assistant}${generated}<div class="lc-checkin__review-guidance-disclosure">${summaryGuidance}${attentionSummaryItem && hasPeriodRecords ? `<div class="lc-checkin__review-hero-actions"><button class="lc-checkin__text-button" type="button" data-action="preview-agent-suggestion" data-suggestion-item-id="${escapeHtml(attentionSummaryItem.itemId)}" data-suggestion-item="${escapeHtml(attentionSummaryItem.name)}" data-suggestion-rate="${attentionSummaryItem.completionRate}">${t("review.heroPreview")}</button><button class="lc-checkin__text-button" type="button" data-action="preview-agent-schedule-suggestion" data-suggestion-item-id="${escapeHtml(attentionSummaryItem.itemId)}" data-suggestion-item="${escapeHtml(attentionSummaryItem.name)}" data-suggestion-rate="${attentionSummaryItem.completionRate}">${t("review.heroSchedulePreview")}</button></div>` : ""}</div>${suggestionPanel}${draftsBlock}`;
    };
    const tabs = (["day", "week", "month"] as SummaryRange[]).map((range) => `<button type="button" data-summary-range="${range}" aria-pressed="${!ctx.summaryCustomRange && ctx.summaryRange === range}" class="${!ctx.summaryCustomRange && ctx.summaryRange === range ? "is-selected" : ""}">${range === "day" ? t("review.tabDay") : range === "month" ? t("review.tabMonth") : t("review.tabWeek")}</button>`).join("");
    const custom = `<details class="lc-checkin__custom-range-disclosure"><summary>${ctx.summaryCustomRange ? t("review.customOn") : t("review.custom")}</summary><form class="lc-checkin__custom-range" data-custom-range><label><span>${t("review.customStart")}</span><input type="date" name="customStartDate" max="${escapeHtml(ctx.analyticsSnapshot.asOf)}" value="${escapeHtml(ctx.summaryCustomRange?.startDate || summary.startDate)}" required /></label><span class="lc-checkin__custom-range-separator">${t("review.customSeparator")}</span><label><span>${t("review.customEnd")}</span><input type="date" name="customEndDate" max="${escapeHtml(ctx.analyticsSnapshot.asOf)}" value="${escapeHtml(ctx.summaryCustomRange?.endDate || summary.endDate)}" required /></label><button type="submit" class="lc-checkin__text-button">${t("review.customApply")}</button></form></details>`;
    const reportSectionOptions = (["events", "completion", "items", "baseline", "deviations", "highlights"] as const).map((key) => {
        const labels = {events: "report.optEvents", completion: "report.optCompletion", items: "report.optItems", baseline: "report.optBaseline", deviations: "report.optDeviations", highlights: "report.optHighlights"} as const;
        return `<label class="lc-checkin__report-option"><input type="checkbox" data-report-option="${key}" ${ctx.reportSections[key] ? "checked" : ""} /> ${escapeHtml(t(labels[key]))}</label>`;
    }).join("");
    const reportSourceOptions = [["", "report.sourceAll"], ["manual", "source.manual"], ["tomato", "source.tomato"], ["api", "source.api"], ["import", "source.import"], ["sireader", "source.sireader"], ["siplayer", "source.siplayer"], ["weread", "source.weread"], ["yeguif", "source.yeguif"]] as const;
    const reportSourceSelect = `<label class="lc-checkin__report-option"><span>${t("report.sourceLabel")}</span><select data-report-source aria-label="${t("report.sourceLabel")}">${reportSourceOptions.map(([value, key]) => `<option value="${value}"${ctx.reportSource === value ? " selected" : ""}>${escapeHtml(t(key))}</option>`).join("")}</select></label>`;
    /* T-1432 · R-A8：命名保存视图——应用/保存/删除，查询偏好存偏好存储不复制事件。 */
    const savedViewOptions = [{id: "", name: t("review.savedViewDefault")}, ...(ctx.savedViews || [])];
    const exportScopeOptions = [["", "review.exportScopeAll"], ["7", "review.exportScope7"], ["30", "review.exportScope30"], ["90", "review.exportScope90"], ["365", "review.exportScope365"]] as const;
    const exportScopeSelect = `<label class="lc-checkin__report-option"><span>${t("review.exportScopeLabel")}</span><select data-export-days aria-label="${t("review.exportScopeLabel")}">${exportScopeOptions.map(([value, key]) => `<option value="${value}">${escapeHtml(t(key))}</option>`).join("")}</select></label>`;
    const hasActiveSavedView = Boolean((ctx.savedViews || []).some((view) => view.id === ctx.activeSavedViewId));
    const savedViewControls = `<label class="lc-checkin__report-option"><span>${t("review.savedViewLabel")}</span><select data-saved-view aria-label="${t("review.savedViewLabel")}">${savedViewOptions.map((view) => `<option value="${escapeHtml(view.id)}"${ctx.activeSavedViewId === view.id ? " selected" : ""}>${escapeHtml(view.name)}</option>`).join("")}</select></label><div class="lc-checkin__report-option"><button class="lc-checkin__text-button" type="button" data-action="save-saved-view">${t("review.savedViewSave")}</button><button class="lc-checkin__text-button" type="button" data-action="delete-saved-view"${hasActiveSavedView ? "" : " disabled"}>${t("review.savedViewDelete")}</button></div>`;
    const reviewTools = `<details class="review-export-disclosure"><summary>${t("review.reportActions")}</summary><div class="lc-checkin__review-tools" role="toolbar" aria-label="${t("review.toolsAria")}"><div class="lc-checkin__review-tool-group" role="group" aria-label="${t("review.reportToolsAria")}">${assistantEntry}<button class="lc-checkin__text-button lc-checkin__review-tool-button" type="button" data-action="copy-weekly-report" aria-label="${t("review.copyReportAria")}" title="${t("review.copyReportAria")}">${t("review.copyReport")}</button><button class="lc-checkin__text-button lc-checkin__review-tool-button" type="button" data-action="export-report" aria-label="${t("review.exportReportAria")}" title="${t("review.exportReportAria")}">${t("review.exportReport")}</button><details class="lc-checkin__review-more lc-checkin__report-settings"><summary aria-label="${t("review.reportSettingsAria")}" title="${t("review.reportSettingsAria")}">${t("review.reportSettings")}<span aria-hidden="true">⌄</span></summary><div class="lc-checkin__review-more-menu lc-checkin__report-settings-menu" role="group" aria-label="${t("review.reportSettingsAria")}">${reportSectionOptions}${reportSourceSelect}${savedViewControls}${exportScopeSelect}</div></details></div><details class="lc-checkin__review-more"><summary aria-label="${t("review.moreToolsAria")}" title="${t("review.moreToolsAria")}">${t("review.moreTools")}<span aria-hidden="true">⌄</span></summary><div class="lc-checkin__review-more-menu" role="group" aria-label="${t("review.moreToolsAria")}"><button class="lc-checkin__text-button" type="button" data-action="archived" aria-label="${t("review.archivedAria")}">${t("review.archived")}</button><button class="lc-checkin__text-button" type="button" data-action="export-all" aria-label="${t("review.exportAllAria")}">${t("review.exportAll")}</button><button class="lc-checkin__text-button" type="button" data-action="export-json" aria-label="${t("review.exportJson")}">${t("review.exportJson")}</button><button class="lc-checkin__text-button" type="button" data-action="export-csv" aria-label="${t("review.exportCsv")}">${t("review.exportCsv")}</button><button class="lc-checkin__text-button" type="button" data-action="export-share-card" aria-label="${t("review.exportShareCardAria")}" title="${t("review.exportShareCardAria")}">${t("review.exportShareCard")}</button></div></details></div></details>`;

    /* T-1516 统计分母与状态贡献明细：复用既有 summary 投影与同口径逐日收集器，
       默认折叠（懒渲染）；日期跳转走既有 records 通道且保留筛选。 */
    const renderDenominators = (): string => {
        const endNext = calendarDateFromKey(summary.endDate);
        endNext.setDate(endNext.getDate() + 1);
        const rangeEvents = getEventsInDateRange(ctx.store, summary.startDate, dateKey(endNext));
        const dayCounts = buildRangeDayCounts(rangeEvents, summary.startDate, summary.endDate);
        const shownCounts = dayCounts.slice(-14);
        const dayChips = shownCounts.map((entry) => `<button class="lc-checkin__text-button" type="button" data-denominator-date="${escapeHtml(entry.date)}" title="${escapeHtml(t("review.denominatorJumpAria", {date: entry.date, n: entry.count}))}">${escapeHtml(entry.date.slice(5))} · ${entry.count}</button>`).join("");
        const itemRows = summary.items.slice(0, 8).map((itemSummary) => {
            if (itemSummary.quota) {
                const quota = itemSummary.quota;
                const current = quota.current ? ` · ${t("review.denominatorQuotaCurrent", {remaining: quota.current.remaining, amount: quota.current.quota})}` : "";
                return `<details class="lc-checkin__denominator-item"><summary>${escapeHtml(itemSummary.name)} · ${escapeHtml(t("review.denominatorQuotaItem", {completed: quota.completedPeriods, elapsed: quota.elapsedPeriods}))}${current}</summary><small>${escapeHtml(t("review.denominatorQuotaNote"))}</small></details>`;
            }
            const item = ctx.store.items.find((candidate) => candidate.id === itemSummary.itemId);
            if (!item) return "";
            const detail = buildItemDenominatorDetail(ctx.store, item, summary.startDate, summary.endDate);
            const denominator = detail.completedDates.length + detail.missedDates.length;
            const list = (labelKey: string, dates: string[]): string => dates.length ? `<div class="lc-checkin__denominator-list"><span>${escapeHtml(t(labelKey, {n: dates.length}))}</span><span>${escapeHtml(dates.slice(-8).map((date) => date.slice(5)).join(" · "))}${dates.length > 8 ? " …" : ""}</span></div>` : "";
            return `<details class="lc-checkin__denominator-item"><summary>${escapeHtml(itemSummary.name)} · ${denominator ? `${itemSummary.completedDays}/${itemSummary.scheduledDays}` : escapeHtml(t("review.denominatorNone"))}</summary>${denominator ? `${list("review.denominatorCompletedDates", detail.completedDates)}${list("review.denominatorMissedDates", detail.missedDates)}${list("review.denominatorSkippedDates", detail.skippedDates)}${list("review.denominatorRestDates", detail.restDates)}${detail.truncated ? `<small>${escapeHtml(t("review.denominatorTruncated"))}</small>` : ""}` : `<small>${escapeHtml(t("review.denominatorNone"))}</small>`}</details>`;
        }).join("");
        const defs = `<div class="lc-checkin__denominator-defs"><small>${escapeHtml(t("review.denominatorEvents"))}</small><small>${escapeHtml(t("review.denominatorCompleted"))}</small><small>${escapeHtml(t("review.denominatorScheduled"))}</small></div>`;
        return `<div class="lc-checkin__denominators"><p class="review-scope-note">${escapeHtml(t("review.denominatorsHint", {start: summary.startDate, end: summary.endDate}))}</p>${defs}${dayChips ? `<div class="lc-checkin__denominator-days">${dayChips}</div>` : ""}<div class="lc-checkin__denominator-items">${itemRows}</div></div>`;
    };

    /* T-1517 横向趋势比较：2~4 个项目同一期间；按单位分组（组内才比原始数值），
       配额项目单列；数据不足明确提示；渲染按选择顺序，不排名。 */
    const renderItemCompare = (): string => {
        const selection = ctx.itemCompareSelection;
        /* T-1578：比较器候选升级为全量可搜索——不再截断前 12；查询过滤（已选恒显示便于取消）；
           查询会话态由 bind 的 IME 安全防抖写入。 */
        const compareQuery = (ctx.itemCompareQuery || "").trim().toLocaleLowerCase();
        const candidates = ctx.store.items.filter((candidate) => !candidate.archived);
        const pickerOptions = candidates.filter((candidate) => !compareQuery || candidate.name.toLocaleLowerCase().includes(compareQuery) || (selection?.has(candidate.id) ?? false));
        const picker = pickerOptions.map((item) => `<label class="lc-checkin__item-compare-option"><input type="checkbox" data-item-compare-toggle="${escapeHtml(item.id)}" ${selection?.has(item.id) ? "checked" : ""} ${!selection?.has(item.id) && (selection?.size ?? 0) >= 4 ? "disabled" : ""} /><span>${escapeHtml(item.name)}</span></label>`).join("");
        const compareSearch = candidates.length > 8 ? `<div class="review-record-tools" role="search" aria-label="${t("review.itemCompareSearchAria")}"><label class="lc-checkin__history-search"><span class="lc-checkin__search-symbol" aria-hidden="true">⌕</span><input data-item-compare-search type="search" value="${escapeHtml(ctx.itemCompareQuery || "")}" placeholder="${t("review.itemCompareSearchAria")}" aria-label="${t("review.itemCompareSearchAria")}" enterkeyhint="search" autocapitalize="off" autocorrect="off" spellcheck="false" />${ctx.itemCompareQuery ? `<button type="button" data-action="clear-item-compare-query" aria-label="${t("review.clearSearch")}" title="${t("review.clearSearchTitle")}">×</button>` : ""}</label><span class="review-scope-note">${escapeHtml(t("review.itemCompareShowing", {n: pickerOptions.length, total: candidates.length}))}</span></div>` : "";
        const rangeDays = Math.min(31, Math.max(1, Math.round((calendarDateFromKey(summary.endDate).getTime() - calendarDateFromKey(summary.startDate).getTime()) / 86400000) + 1));
        const seriesList = (selection ? [...selection] : []).map((id) => buildItemTrendSeries(ctx.store, id, summary.startDate, rangeDays)).filter((series): series is NonNullable<typeof series> => Boolean(series));
        const comparison = groupItemTrendsByUnit(seriesList);
        const groups = comparison.groups.map((group) => {
            const head = `<tr><th scope="col"></th>${group.series.map((series) => `<th scope="col">${escapeHtml(series.name)}</th>`).join("")}</tr>`;
            const rowCount = group.series[0]?.values.length ?? 0;
            const rows = Array.from({length: rowCount}, (_, index) => `<tr><th scope="row">${escapeHtml(group.series[0].labels[index])}</th>${group.series.map((series) => `<td>${series.values[index] ? escapeHtml(formatNumber(series.values[index])) : "·"}</td>`).join("")}</tr>`).join("");
            const charts = group.series.map((series) => {
                const rate = series.scheduledDays > 0 ? t("review.itemCompareRate", {completed: series.completedDays, scheduled: series.scheduledDays, rate: series.completionRate}) : t("review.itemCompareRecords", {n: series.recordDays});
                const chart = series.sparse ? "" : renderLineChart({title: series.name, unit: series.unit, points: series.values.map((value, index) => ({label: series.labels[index], value}))}, {width: 320, height: 150});
                return `<div class="lc-checkin__item-compare-series"><strong>${escapeHtml(series.name)}</strong>${series.sparse ? `<small>${escapeHtml(t("review.itemCompareSparse"))}</small>` : chart}<small>${escapeHtml(rate)}</small></div>`;
            }).join("");
            return `<div class="lc-checkin__item-compare-group"><h4>${escapeHtml(t("review.itemCompareUnitGroup", {unit: group.unit}))}</h4><div class="lc-checkin__item-compare-charts">${charts}</div><table class="lc-checkin__item-compare-table"><thead>${head}</thead><tbody>${rows}</tbody></table></div>`;
        }).join("");
        const quotaNotes = comparison.quotaSeries.map((series) => `<small>${escapeHtml(t("review.itemCompareQuotaNote", {name: series.name}))}</small>`).join("");
        const selectionHint = (selection?.size ?? 0) < 2 ? `<p class="review-scope-note">${escapeHtml(t("review.itemCompareHint"))}</p>` : "";
        return `<div class="lc-checkin__item-compare">${compareSearch}<div class="lc-checkin__item-compare-picker">${picker}</div>${selectionHint}${groups}${quotaNotes}</div>`;
    };

    /* T-1518 周复盘向导：核对事实（本地统计，无模型可用）→ 记录阻力 → 下周一项调整。
       草稿按周键隔离、可跨重载恢复；调整只是草案，不自动写目标。仅周范围显示。 */
    const renderWeeklyReview = (): string => {
        if (ctx.summaryCustomRange || ctx.summaryRange !== "week") {
            return `<p class="review-scope-note">${escapeHtml(t("review.weeklyOnlyWeek"))}</p>`;
        }
        const weekKey = summary.startDate;
        const draft = weeklyReviewDraftFor(ctx.weeklyReviewDrafts || [], weekKey);
        const itemLines = summary.items.slice(0, 5).map((entry) => `${entry.name} · ${entry.completedDays}/${entry.scheduledDays} ${t("review.weeklyDays")}`);
        const facts = `<div class="lc-checkin__weekly-facts"><strong>${escapeHtml(t("review.weeklyStepFacts"))}</strong><small>${escapeHtml(t("review.weeklyFactsHint"))}</small><ul><li>${escapeHtml(t("review.weeklyFactEvents", {n: summary.totalEvents}))}</li><li>${escapeHtml(t("review.weeklyFactItems", {completed: completedItemCount, scheduled: scheduledItemCount}))}</li>${itemLines.map((line) => `<li>${escapeHtml(line)}</li>`).join("")}</ul></div>`;
        return `<div class="lc-checkin__weekly-review" data-weekly-key="${escapeHtml(weekKey)}">${facts}<label class="lc-checkin__weekly-field"><span>${escapeHtml(t("review.weeklyStepFriction"))}</span><textarea data-weekly-friction rows="2" placeholder="${escapeHtml(t("review.weeklyFrictionPlaceholder"))}">${escapeHtml(draft?.friction || "")}</textarea></label><label class="lc-checkin__weekly-field"><span>${escapeHtml(t("review.weeklyStepAdjust"))}</span><textarea data-weekly-adjustment rows="2" placeholder="${escapeHtml(t("review.weeklyAdjustPlaceholder"))}">${escapeHtml(draft?.adjustment || "")}</textarea><small>${escapeHtml(t("review.weeklyAdjustHint"))}</small></label><div class="lc-checkin__weekly-actions"><button class="lc-checkin__text-button" type="button" data-weekly-save>${t("review.weeklySave")}</button><button class="lc-checkin__text-button" type="button" data-weekly-export>${t("review.weeklyExport")}</button><button class="lc-checkin__text-button" type="button" data-weekly-ai-copy aria-label="${escapeHtml(t("review.weeklyAiCopyAria"))}" title="${escapeHtml(t("review.weeklyAiCopy"))}">${t("review.weeklyAiCopy")}</button><button class="lc-checkin__text-button" type="button" data-weekly-clear>${t("review.weeklyClear")}</button><span class="lc-checkin__weekly-status" data-weekly-status role="status"></span></div></div>`;
    };

    /* T-1541 / T-1884 / T-1894 LifeLog 时间轴：全量打卡事件按日期分组纵向串联（类型色点+时长），纯渲染零写入；
       无记录时显示空说明（不隐藏折叠区，保持入口可发现）。 */
    const renderLifelog = (): string => {
        let entries = ctx.lifelogTimeline || [];
        if (filterItemId) {
            entries = entries.filter(e => e.itemName === focusedLabel || e.type === focusedLabel);
        } else if (filterGroupId) {
            const groupNames = new Set(candidateGroupItems.map(i => i.name));
            entries = entries.filter(e => groupNames.has(e.itemName) || groupNames.has(e.type));
        }
        if (!entries.length) return `<p class="review-scope-note">${escapeHtml(t("review.lifelogEmpty"))}</p>`;

        const daysMap = new Map<string, typeof entries>();
        for (const entry of entries) {
            const dateStr = entry.occurredAt.slice(0, 10);
            if (!daysMap.has(dateStr)) daysMap.set(dateStr, []);
            daysMap.get(dateStr)!.push(entry);
        }

        const scopedLifelogFreezes = filterItemId
            ? ctx.streakFreezePeriods
            : (ctx.streakFreezePeriods || []).filter((p) => !p.itemIds || !p.itemIds.length);
        const daySections = [...daysMap.entries()].map(([dateStr, dayEntries]) => {
            const inFreeze = isDateInFreezePeriods(dateStr, scopedLifelogFreezes, filterItemId || undefined);
            const freezeTag = inFreeze ? `<span class="lc-checkin__item-tag is-freeze" title="${escapeHtml(t("set.streakFreezeTitle"))}">🧊 ${t("set.streakFreezeTitle")}</span>` : "";
            const rows = dayEntries.map((entry) => {
                const badgeText = entry.durationLabel || t("review.lifelogMinutes", {n: entry.minutes});
                return `<li class="lc-checkin__lifelog-row" data-lifelog-color="${entry.colorIndex}"><time>${escapeHtml(entry.time)}</time><div><strong>${escapeHtml(entry.type || entry.itemName)}</strong>${entry.text ? `<span>${renderLifelogTextWithTags(entry.text)}</span>` : ""}${entry.itemName && entry.itemName !== entry.type ? `<small>${escapeHtml(entry.itemName)}</small>` : ""}</div><span class="lc-checkin__lifelog-duration">${escapeHtml(badgeText)}</span></li>`;
            }).join("");
            return `<div class="lc-checkin__lifelog-day-group" data-lifelog-date="${escapeHtml(dateStr)}"><div class="lc-checkin__lifelog-day-header"><span class="lc-checkin__lifelog-day-badge">📅 ${escapeHtml(dateStr)}</span>${freezeTag}<small class="lc-checkin__lifelog-day-count">${t("review.lifelogDayRecords", {n: dayEntries.length})}</small><button type="button" class="lc-checkin__text-button lc-checkin__lifelog-copy-btn" data-action="copy-lifelog-day" data-copy-date="${escapeHtml(dateStr)}" aria-label="${escapeHtml(t("review.copyDayLifelogAria", {date: dateStr}))}" title="${escapeHtml(t("review.copyDayLifelog"))}">📋 ${t("review.copyDayLifelog")}</button></div><ol class="lc-checkin__lifelog-timeline" role="list">${rows}</ol></div>`;
        }).join("");

        return `<div class="lc-checkin__lifelog-timeline-container">${daySections}</div>`;
    };

    const groupOptions = [`<option value="" ${filterGroupId ? "" : "selected"}>${escapeHtml(t("review.analysisFilterAllGroups"))}</option>`]
        .concat(availableGroups.map(grp => `<option value="${escapeHtml(grp)}" ${filterGroupId === grp ? "selected" : ""}>${escapeHtml(grp)}</option>`))
        .join("");
    const itemOptions = [`<option value="" ${filterItemId ? "" : "selected"}>${escapeHtml(t("review.analysisFilterAllItems"))}</option>`]
        .concat(candidateGroupItems.map(item => `<option value="${escapeHtml(item.id)}" ${filterItemId === item.id ? "selected" : ""}>${escapeHtml(item.name)}</option>`))
        .join("");

    const analysisFilterBar = `<div class="lc-checkin__analysis-filter-bar" role="search" aria-label="${t("review.analysisFilterBarAria")}">
        <label class="lc-checkin__analysis-filter-field"><span>${t("review.analysisFilterGroup")}</span><select data-action="analysis-filter-group">${groupOptions}</select></label>
        <label class="lc-checkin__analysis-filter-field"><span>${t("review.analysisFilterItem")}</span><select data-action="analysis-filter-item">${itemOptions}</select></label>
        ${hasAnalysisFilter ? `<button type="button" class="lc-checkin__text-button" data-action="clear-analysis-filter">${t("review.analysisFilterReset")}</button><span class="lc-checkin__analysis-filter-badge">${escapeHtml(t("review.analysisFilteredNote", {target: focusedLabel}))}</span>` : ""}
    </div>`;

    const summaryEndExclusive = (() => {
        const endDate = calendarDateFromKey(summary.endDate);
        endDate.setDate(endDate.getDate() + 1);
        return dateKey(endDate);
    })();
    const getScopedRangeEvents = () => getEventsInDateRange(ctx.store, summary.startDate, summaryEndExclusive);

    /* T-1872 / T-1879 / T-1913：心流与精力自评分布看板（按区间与多维筛选下钻） */
    const renderEnergyFlow = (): string => {
        let flow = summary.energyFlow;
        if (filterItemId) {
            const itemEvents = getScopedRangeEvents().filter(e => e.itemId === filterItemId);
            flow = summarizeEnergyFlow(itemEvents);
        } else if (filterGroupId) {
            const groupItemIds = new Set(candidateGroupItems.map(i => i.id));
            const groupEvents = getScopedRangeEvents().filter(e => groupItemIds.has(e.itemId));
            flow = summarizeEnergyFlow(groupEvents);
        }
        if (!flow || flow.totalWithEnergy === 0) {
            return `<div class="lc-checkin__energy-flow-card"><p class="review-scope-note">${hasAnalysisFilter ? escapeHtml(t("review.energyFilteredEmpty", {target: focusedLabel})) : escapeHtml(t("review.energyEmpty"))}</p></div>`;
        }
        const levels = [
            {lvl: 5, icon: "🚀", name: t("item.energy5")},
            {lvl: 4, icon: "😊", name: t("item.energy4")},
            {lvl: 3, icon: "😐", name: t("item.energy3")},
            {lvl: 2, icon: "🥱", name: t("item.energy2")},
            {lvl: 1, icon: "😴", name: t("item.energy1")},
        ] as const;
        const maxCount = Math.max(1, ...Object.values(flow.distribution));
        const bars = levels.map(({lvl, icon, name}) => {
            const count = flow.distribution[lvl as 1 | 2 | 3 | 4 | 5];
            const pct = Math.round((count / flow.totalWithEnergy) * 100);
            const barWidth = Math.round((count / maxCount) * 100);
            return `<div class="lc-checkin__energy-bar-row"><span class="lc-checkin__energy-bar-label">${icon} ${escapeHtml(name)}</span><div class="lc-checkin__energy-bar-track"><div class="lc-checkin__energy-bar-fill" style="width: ${barWidth}%"></div></div><span class="lc-checkin__energy-bar-val">${count} <small>(${pct}%)</small></span></div>`;
        }).join("");
        return `<div class="lc-checkin__energy-flow-card" data-energy-flow-card><div class="lc-checkin__energy-flow-header"><div><strong>${escapeHtml(t("review.energyAvg"))}：<em class="lc-checkin__energy-score">${flow.averageEnergy !== undefined ? flow.averageEnergy : "-"}</em> / 5.0</strong><small>${escapeHtml(t("review.energyCount"))}：${flow.totalWithEnergy}</small>${hasAnalysisFilter ? `<span class="lc-checkin__energy-flow-tag">🎯 ${escapeHtml(focusedLabel)}</span>` : ""}</div></div><div class="lc-checkin__energy-bars">${bars}</div></div>`;
    };

    /* T-1881 / T-1913：跳过与阻力归因看板（按区间与多维筛选下钻） */
    const renderSkipFriction = (): string => {
        let friction = summary.skipFriction;
        if (filterItemId) {
            const itemEvents = getScopedRangeEvents().filter(e => e.itemId === filterItemId);
            friction = summarizeSkipFriction(itemEvents);
        } else if (filterGroupId) {
            const groupItemIds = new Set(candidateGroupItems.map(i => i.id));
            const groupEvents = getScopedRangeEvents().filter(e => groupItemIds.has(e.itemId));
            friction = summarizeSkipFriction(groupEvents);
        }
        if (!friction || friction.totalSkips === 0) {
            return `<div class="lc-checkin__energy-flow-card"><p class="review-scope-note">${hasAnalysisFilter ? escapeHtml(t("review.skipFrictionFilteredEmpty", {target: focusedLabel})) : escapeHtml(t("review.skipFrictionEmpty"))}</p></div>`;
        }
        const categories = [
            {cat: "time", icon: "⏰", name: t("review.frictionTime")},
            {cat: "health", icon: "🤒", name: t("review.frictionHealth")},
            {cat: "environment", icon: "🌧️", name: t("review.frictionEnvironment")},
            {cat: "rest", icon: "🛌", name: t("review.frictionRest")},
            {cat: "reschedule", icon: "🔀", name: t("review.frictionReschedule")},
            {cat: "other", icon: "📝", name: t("review.frictionOther")},
        ] as const;
        const maxCount = Math.max(1, ...Object.values(friction.distribution));
        const bars = categories.map(({cat, icon, name}) => {
            const count = friction.distribution[cat];
            const pct = friction.totalSkips > 0 ? Math.round((count / friction.totalSkips) * 100) : 0;
            const barWidth = Math.round((count / maxCount) * 100);
            return `<div class="lc-checkin__energy-bar-row"><span class="lc-checkin__energy-bar-label">${icon} ${escapeHtml(name)}</span><div class="lc-checkin__energy-bar-track"><div class="lc-checkin__energy-bar-fill lc-checkin__friction-bar-fill" style="width: ${barWidth}%"></div></div><span class="lc-checkin__energy-bar-val">${count} <small>(${pct}%)</small></span></div>`;
        }).join("");
        return `<div class="lc-checkin__energy-flow-card" data-skip-friction-card><div class="lc-checkin__energy-flow-header"><div><strong>${escapeHtml(t("review.skipFrictionTitle"))}：<em class="lc-checkin__energy-score">${friction.totalSkips}</em> ${escapeHtml(t("review.skipFrictionTotal"))}</strong><small>${escapeHtml(t("review.skipFrictionCount"))}：${friction.withReasonCount}</small>${hasAnalysisFilter ? `<span class="lc-checkin__energy-flow-tag">🎯 ${escapeHtml(focusedLabel)}</span>` : ""}</div></div><div class="lc-checkin__energy-bars">${bars}</div></div>`;
    };

    /* T-1985（用户实测反馈）：LifeLog 时间轴与人生热力图从「分析」折叠块提升为独立工作区页签；
       独立页签内直接平铺渲染（不再套折叠壳），沿用分析页多维筛选下钻与跨年度热力穿透。 */
    const renderLifeHeatmapWorkspace = (): string => {
        const scoped = getScopedStore();
        const scopedStore = scoped.store;
        const multiYearCacheKey = `${scoped.scopeKey}:${ctx.analyticsSnapshot.asOf}`;
        let multiYear = hmCache.multiYearByScope.get(multiYearCacheKey);
        if (!multiYear) {
            multiYear = buildMultiYearCalendarAggregate(scopedStore.events, asOf);
            hmCache.multiYearByScope.set(multiYearCacheKey, multiYear);
        }
        const baseYear = Number(ctx.analyticsSnapshot.asOf.slice(0, 4));
        const heatmapYear = baseYear + ctx.heatmapYearOffset;
        const currentYearSummary = multiYear.yearSummaries[heatmapYear] || { totalEvents: 0, activeDays: 0, maxDayCount: 0 };
        const granularity = ctx.heatmapGranularity || "year";
        const selectedMonth = Math.min(12, Math.max(1, ctx.heatmapSelectedMonth || (asOf.getMonth() + 1)));
        const intensityFilter = ctx.heatmapFilterIntensity || "all";
        const availableYears = multiYear.years.length > 0 ? multiYear.years : [baseYear];
        const heatmap = getCachedYearHeatmap(scoped.scopeKey, scopedStore, heatmapYear);

        let quant: ReturnType<typeof buildQuantitativeHeatmap> | undefined;
        let unitLabel = t("heat.unit");
        if (focusedItem) {
            const rev = getItemRevisionForDate(focusedItem, asOf);
            const targetVal = rev.kind === "binary" ? 1 : rev.target;
            unitLabel = rev.unit || t("heat.unit");
            quant = getCachedQuantHeatmap(focusedItem, targetVal, heatmapYear, unitLabel, scopedStore.events);
        }

        const allDaysList = quant ? quant.days : heatmap.days;
        const monthPrefix = `${heatmapYear}-${String(selectedMonth).padStart(2, "0")}-`;
        const currentMonthDays = allDaysList.filter((d) => d.date.startsWith(monthPrefix));
        const currentMonthRecords = currentMonthDays.reduce((acc, d) => acc + ("count" in d ? d.count : (d.value > 0 ? 1 : 0)), 0);
        const currentMonthActive = currentMonthDays.filter((d) => ("count" in d ? d.count > 0 : d.value > 0)).length;

        let dynamicKpiVal = `${currentYearSummary.totalEvents}`;
        let dynamicKpiLabel = t("heat.kpiYearRecords", {year: heatmapYear});
        if (granularity === "month") {
            dynamicKpiVal = `${currentMonthRecords} <small>${t("heat.unitRecords")}</small>`;
            dynamicKpiLabel = t("heat.kpiMonth", {month: selectedMonth, active: currentMonthActive});
        } else if (granularity === "week") {
            const yearStart = new Date(heatmapYear, 0, 1);
            const elapsedDays = heatmapYear === baseYear
                ? Math.max(1, Math.floor((asOf.getTime() - yearStart.getTime()) / 86400000) + 1)
                : 364;
            const elapsedWeeks = heatmapYear === baseYear ? Math.max(1, Math.ceil(elapsedDays / 7)) : 52;
            const weeklyAvg = Math.round(currentYearSummary.totalEvents / elapsedWeeks);
            dynamicKpiVal = `${weeklyAvg} <small>${t("heat.perWeek")}</small>`;
            dynamicKpiLabel = t("heat.kpiWeeklyAvg", {year: heatmapYear});
        }

        // 1. 4 Bento KPI Cards
        const bentoStatsHtml = `
            <div class="lc-checkin__bento-stats lc-checkin__life-stats" aria-label="${t("heat.overviewAria")}">
                <div class="lc-checkin__bento-card is-primary">
                    <div class="lc-checkin__bento-icon" aria-hidden="true">${uiIcon("trophy")}</div>
                    <div class="lc-checkin__bento-meta">
                        <span class="lc-checkin__bento-val">${multiYear.lifetimeStats.totalRecords}</span>
                        <span class="lc-checkin__bento-label">${t("heat.totalCheckins")}</span>
                    </div>
                </div>
                <div class="lc-checkin__bento-card is-success">
                    <div class="lc-checkin__bento-icon" aria-hidden="true">${uiIcon("calendar")}</div>
                    <div class="lc-checkin__bento-meta">
                        <span class="lc-checkin__bento-val">${multiYear.lifetimeStats.totalActiveDays} <small>${t("heat.unitDays")}</small></span>
                        <span class="lc-checkin__bento-label">${t("heat.totalActiveDays")}</span>
                    </div>
                </div>
                <div class="lc-checkin__bento-card is-warning">
                    <div class="lc-checkin__bento-icon" aria-hidden="true">${uiIcon("fire")}</div>
                    <div class="lc-checkin__bento-meta">
                        <span class="lc-checkin__bento-val">${multiYear.lifetimeStats.longestStreakDays} <small>${t("heat.unitDays")}</small></span>
                        <span class="lc-checkin__bento-label">${t("heat.longestStreak")}</span>
                    </div>
                </div>
                <div class="lc-checkin__bento-card is-accent">
                    <div class="lc-checkin__bento-icon" aria-hidden="true">${uiIcon("trend")}</div>
                    <div class="lc-checkin__bento-meta">
                        <span class="lc-checkin__bento-val">${dynamicKpiVal}</span>
                        <span class="lc-checkin__bento-label" title="${escapeHtml(dynamicKpiLabel)}">${dynamicKpiLabel}</span>
                    </div>
                </div>
            </div>
        `;

        // 2. Year Pills
        const yearPills = availableYears.map((y) => {
            const isCur = y === heatmapYear;
            return `<button type="button" class="lc-checkin__year-pill ${isCur ? "is-active" : ""}" data-heatmap-year-set="${y}" aria-pressed="${isCur}">${y}</button>`;
        }).join("");

        // 3. Day Insight Drill-Down Card（仅当用户主动点击色块展开时渲染，避免「今天」初始态误判为已展开）
        const selectedDate = ctx.heatmapInsightDate || "";
        const resolveActiveHeatmapDate = (dates: string[]): string => {
            if (selectedDate && dates.includes(selectedDate)) return selectedDate;
            const asOfDate = ctx.analyticsSnapshot.asOf;
            if (asOfDate && dates.includes(asOfDate)) return asOfDate;
            return dates[dates.length - 1] || "";
        };
        let dayInsightHtml = "";
        if (selectedDate && /^\d{4}-\d{2}-\d{2}$/.test(selectedDate)) {
            const scopedEvents = focusedItem
                ? (storeIndex?.byItemDate.get(`${focusedItem.id}:${selectedDate}`) ?? ctx.store.events.filter((e) => e.itemId === focusedItem.id))
                : storeIndex
                ? (storeIndex.byDate.get(selectedDate) ?? []).filter((e) => !filterGroupId || candidateGroupItemIds.has(e.itemId))
                : scopedStore.events;
            const dayEvents = scopedEvents.filter((e) => e.localDate === selectedDate);
            const remainingCount = Math.max(0, dayEvents.length - 8);
            const eventsSummaryList = dayEvents.length > 0
                ? dayEvents.slice(0, 8).map((e) => {
                    const it = getItemById(ctx.store, e.itemId);
                    const name = it?.name || t("heat.defaultItemName");
                    const valStr = e.value && e.unit && e.unit !== t("heat.unit") ? ` (${e.value}${e.unit})` : "";
                    const noteStr = e.note ? ` · ${escapeHtml(e.note)}` : "";
                    const isSkip = e.kind === "skip";
                    return `<li class="lc-checkin__day-insight-item ${isSkip ? "is-skip" : ""}">
                        <span class="lc-checkin__day-insight-dot" aria-hidden="true"></span>
                        <strong>${escapeHtml(name)}</strong>
                        <span>${isSkip ? t("heat.skipped") : t("heat.checkedIn")}${escapeHtml(valStr)}${noteStr}</span>
                    </li>`;
                }).join("")
                : `<li class="lc-checkin__day-insight-empty">${t("heat.noDayRecords")}</li>`;
            const moreInsightHint = remainingCount > 0
                ? `<li class="lc-checkin__day-insight-more" data-day-insight-more="${remainingCount}">${escapeHtml(t("heat.dayInsightMore", {n: remainingCount}))}</li>`
                : "";

            dayInsightHtml = `
                <div class="lc-checkin__day-insight-card" data-selected-date="${escapeHtml(selectedDate)}">
	                    <div class="lc-checkin__day-insight-header">
	                        <div class="lc-checkin__day-insight-title">
	                            <span class="lc-checkin__day-insight-date">${uiIcon("calendar")} ${escapeHtml(selectedDate)}</span>
	                            <span class="lc-checkin__day-insight-weekday">(${escapeHtml(formatHistoryDate(selectedDate))})</span>
	                            <span class="lc-checkin__day-insight-count-badge">${dayEvents.length > 0 ? t("heat.dayDoneCount", {n: dayEvents.length}) : t("heat.noDayBadge")}</span>
	                        </div>
	                        <div class="lc-checkin__day-insight-actions">
	                            ${dayEvents.length > 0 ? `<button type="button" class="lc-checkin__primary-button lc-checkin__small-button" data-action="drill-to-records" data-date="${escapeHtml(selectedDate)}">${t("heat.drillToRecords")}</button>` : ""}
	                            <button type="button" class="lc-checkin__text-button lc-checkin__small-button" data-action="close-day-insight" aria-label="${t("heat.closeInsightAria")}">✕</button>
	                        </div>
	                    </div>
                    <ul class="lc-checkin__day-insight-list" role="list">${eventsSummaryList}${moreInsightHint}</ul>
                </div>
            `;
        }

        // 4. Heatmap Visual Panel (unified airy single palette)
        let heatmapVisualSvg = "";
        if (focusedItem && quant) {
            heatmapVisualSvg = renderQuantitativeHeatmap(quant, {
                cell: 13.5,
                gap: 3.5,
                selectedDate,
                intensityFilter,
                ariaLabel: t("review.quantHeatmapAria", {year: heatmapYear, name: focusedItem.name, completed: quant.completedDays, total: formatNumber(quant.totalValue), unit: unitLabel}),
                monthLabel: (month) => t("review.heatmapMonth", {n: month}),
                weekdayLabel: (offset) => t(`date.wd${(offset + 1) % 7}`),
                dayLabel: (day) => day.skip ? t("review.heatmapDaySkip", {date: day.date}) : `${t("review.quantHeatmapDay", {date: day.date, value: formatNumber(day.value), target: formatNumber(day.target), unit: unitLabel, pct: Math.round(day.ratio * 100)})}${day.note ? ` · ${day.note}` : ""}`,
            });
        } else {
            heatmapVisualSvg = renderYearHeatmap(heatmap, {
                cell: 13.5,
                gap: 3.5,
                selectedDate,
                intensityFilter,
                ariaLabel: t("review.heatmapAria", {year: heatmapYear, n: heatmap.total}),
                monthLabel: (month) => t("review.heatmapMonth", {n: month}),
                weekdayLabel: (offset) => t(`date.wd${(offset + 1) % 7}`),
                dayLabel: (day) => day.skip ? t("review.heatmapDaySkip", {date: day.date}) : t("review.heatmapDayRecords", {date: day.date, n: day.count}),
            });
        }

        // 5. Month View Grid Renderer
        const renderMonthGrid = (): string => {
            const firstDate = new Date(heatmapYear, selectedMonth - 1, 1);
            const leadingEmpty = (firstDate.getDay() + 6) % 7;
            const weekdayHeaders = calendarWeekdays()
                .map((wd, idx) => `<div class="lc-checkin__month-weekday-head${idx >= 5 ? " is-weekend" : ""}">${wd}</div>`)
                .join("");

            const emptyCells = Array.from({length: leadingEmpty}, () => `<div class="lc-checkin__month-cell is-empty" aria-hidden="true"></div>`).join("");
            const monthActiveDate = resolveActiveHeatmapDate(currentMonthDays.map((d) => d.date));

            const dayCells = currentMonthDays.map((d) => {
                const dayNum = Number(d.date.slice(8));
                const isToday = d.date === ctx.analyticsSnapshot.asOf;
                const isSelected = d.date === selectedDate;
                const count = "count" in d ? d.count : (d.value > 0 ? 1 : 0);
                const isDimmed = Boolean(
                    (intensityFilter === "active" && count === 0 && !d.skip) ||
                    (intensityFilter === "high" && d.level < 3) ||
                    (intensityFilter === "skip" && !d.skip)
                );
                const levelClass = d.skip ? "is-skip" : d.level <= 0 ? "is-level-0" : `is-level-${d.level}`;

                let badgeHtml = "";
                let title = d.skip ? t("heat.dayTitleSkip", {date: d.date}) : t("heat.dayTitleCount", {date: d.date, count});
                if (d.skip) {
                    badgeHtml = `<span class="lc-checkin__month-badge is-skip">${t("heat.skipBadge")}</span>`;
                } else if (focusedItem && "ratio" in d && d.value >= 0) {
                    const pct = Math.round(d.ratio * 100);
                    title = `${d.date}：${d.value}/${d.target}${unitLabel} (${pct}%)${d.note ? ` · ${d.note}` : ""}`;
                    if (d.value > 0) {
                        badgeHtml = `<span class="lc-checkin__month-badge is-quant"><b>${pct}%</b></span>`;
                    }
                } else if (count > 0) {
                    badgeHtml = `<span class="lc-checkin__month-badge is-count"><b>${count}</b> ${t("heat.unit")}</span>`;
                }

                return `<div class="lc-checkin__month-cell ${levelClass}${isSelected ? " is-selected" : ""}${isDimmed ? " is-dimmed" : ""}${isToday ? " is-today" : ""}"
                    data-heatmap-date="${escapeHtml(d.date)}"
                    role="button"
                    tabindex="${d.date === monthActiveDate ? "0" : "-1"}"
                    title="${escapeHtml(title)}"
                    aria-label="${escapeHtml(title)}">
                    <div class="lc-checkin__month-cell-top">
                        <span class="lc-checkin__month-day-num">${dayNum}</span>
                        ${isToday ? `<span class="lc-checkin__month-today-pill">${t("heat.todayPill")}</span>` : ""}
                    </div>
                    <div class="lc-checkin__month-cell-body">${badgeHtml}</div>
                </div>`;
            }).join("");

            const monthRate = currentMonthDays.length > 0 ? Math.round(currentMonthActive / currentMonthDays.length * 100) : 0;

            return `<div class="lc-checkin__month-heatmap-layout">
                <div class="lc-checkin__month-summary-bar">
                    <span>${t("heat.monthHeader", {year: heatmapYear, month: selectedMonth})}</span>
                    <span>${t("heat.monthTotal", {n: currentMonthRecords})}</span>
                    <span>${t("heat.monthActiveDays", {n: currentMonthActive, total: currentMonthDays.length})}</span>
                    <span>${t("heat.monthRate", {rate: monthRate})}</span>
                </div>
                <div class="lc-checkin__month-grid">
                    ${weekdayHeaders}
                    ${emptyCells}
                    ${dayCells}
                </div>
            </div>`;
        };

        // 6. Week View Grid Renderer
        const renderWeekGrid = (): string => {
            const allDays: any[] = (focusedItem && quant ? quant.days : heatmap.days);
            const weekdayCounts = [0, 0, 0, 0, 0, 0, 0];
            const weekdayActive = [0, 0, 0, 0, 0, 0, 0];
            const weekdayTotals = [0, 0, 0, 0, 0, 0, 0];
            for (const d of allDays) {
                if (!d.date) continue;
                const dt = new Date(d.date + "T00:00:00");
                const wd = (dt.getDay() + 6) % 7;
                weekdayTotals[wd]++;
                const cnt = "count" in d ? d.count : (d.value > 0 ? 1 : 0);
                if (cnt > 0) {
                    weekdayCounts[wd] += cnt;
                    weekdayActive[wd]++;
                }
            }
            const weekdayNames = calendarWeekdays();
            const maxWdCount = Math.max(0, ...weekdayCounts);
            const weekdayProfileHtml = `
                <div class="lc-checkin__week-profile-card">
                    <div class="lc-checkin__week-profile-title">${t("heat.weekProfileTitle", {year: heatmapYear})}</div>
                    <div class="lc-checkin__week-profile-bars">
                        ${weekdayNames.map((name, idx) => {
                            const cnt = weekdayCounts[idx];
                            const act = weekdayActive[idx];
                            const tot = weekdayTotals[idx];
                            const pct = maxWdCount > 0 ? Math.round(cnt / maxWdCount * 100) : 0;
                            const actPct = tot > 0 ? Math.round(act / tot * 100) : 0;
                            const isPeak = maxWdCount > 0 && cnt === maxWdCount;
                            const fillClass = `lc-checkin__week-profile-fill${isPeak ? " is-peak" : ""}${cnt === 0 ? " is-empty" : ""}`;
                            return `<div class="lc-checkin__week-profile-bar-item">
                                <div class="lc-checkin__week-profile-val">${cnt}</div>
                                <div class="lc-checkin__week-profile-track">
                                    <div class="${fillClass}" style="height: ${cnt > 0 ? Math.max(8, pct) : 4}%"></div>
                                </div>
                                <div class="lc-checkin__week-profile-label">${name}</div>
                                <small class="lc-checkin__week-profile-rate">${actPct}%</small>
                            </div>`;
                        }).join("")}
                    </div>
                </div>
            `;

            const firstDayOfYear = new Date(heatmapYear, 0, 1);
            const leading = (firstDayOfYear.getDay() + 6) % 7;
            const weekBuckets: Array<{
                weekNum: number;
                start: string;
                end: string;
                days: typeof allDays;
                totalCount: number;
                activeDays: number;
            }> = [];

            let curWeekDays: typeof allDays = [];
            let weekCounter = 1;
            for (let i = 0; i < leading; i++) {
                curWeekDays.push({date: "", count: -1, level: -1} as any);
            }
            for (const d of allDays) {
                curWeekDays.push(d);
                if (curWeekDays.length === 7) {
                    const validDays = curWeekDays.filter((x) => x.date);
                    const start = validDays[0]?.date || "";
                    const end = validDays[validDays.length - 1]?.date || "";
                    const totalCount = validDays.reduce((acc, x) => acc + ("count" in x ? x.count : (x.value > 0 ? 1 : 0)), 0);
                    const activeDays = validDays.filter((x) => ("count" in x ? x.count > 0 : x.value > 0)).length;
                    weekBuckets.push({
                        weekNum: weekCounter++,
                        start,
                        end,
                        days: curWeekDays,
                        totalCount,
                        activeDays,
                    });
                    curWeekDays = [];
                }
            }
            if (curWeekDays.length > 0) {
                const validDays = curWeekDays.filter((x) => x.date);
                if (validDays.length > 0) {
                    weekBuckets.push({
                        weekNum: weekCounter,
                        start: validDays[0]?.date || "",
                        end: validDays[validDays.length - 1]?.date || "",
                        days: curWeekDays,
                        totalCount: validDays.reduce((acc, x) => acc + ("count" in x ? x.count : (x.value > 0 ? 1 : 0)), 0),
                        activeDays: validDays.filter((x) => ("count" in x ? x.count > 0 : x.value > 0)).length,
                    });
                }
            }

            const weekActiveDate = resolveActiveHeatmapDate(allDaysList.map((d) => d.date));
            const weekCardsHtml = weekBuckets.map((wb) => {
                const dayPills = wb.days.map((d, dIdx) => {
                    if (!d.date) return `<div class="lc-checkin__week-day-pill is-empty" aria-hidden="true"></div>`;
                    const dayNum = Number(d.date.slice(8));
                    const isSelected = d.date === selectedDate;
                    const count = "count" in d ? d.count : (d.value > 0 ? 1 : 0);
                    const isDimmed = Boolean(
                        (intensityFilter === "active" && count === 0 && !d.skip) ||
                        (intensityFilter === "high" && d.level < 3) ||
                        (intensityFilter === "skip" && !d.skip)
                    );
                    const levelClass = d.skip ? "is-skip" : d.level <= 0 ? "is-level-0" : `is-level-${d.level}`;
                    const title = d.skip
                        ? t("heat.dayTitleSkip", {date: d.date})
                        : (focusedItem && "ratio" in d && d.value >= 0)
                        ? `${t("review.quantHeatmapDay", {date: d.date, value: formatNumber(d.value), target: formatNumber(d.target), unit: unitLabel, pct: Math.round(d.ratio * 100)})}${d.note ? ` · ${d.note}` : ""}`
                        : t("heat.dayTitleCount", {date: d.date, count});
                    return `<div class="lc-checkin__week-day-pill ${levelClass}${isSelected ? " is-selected" : ""}${isDimmed ? " is-dimmed" : ""}"
                        data-heatmap-date="${escapeHtml(d.date)}"
                        role="button"
                        tabindex="${d.date === weekActiveDate ? "0" : "-1"}"
                        title="${escapeHtml(title)}"
                        aria-label="${escapeHtml(title)}">
                        <span class="lc-checkin__week-day-name">${/^周/.test(weekdayNames[dIdx]) ? weekdayNames[dIdx].slice(1) : weekdayNames[dIdx]}</span>
                        <span class="lc-checkin__week-day-date">${dayNum}</span>
                        ${d.skip ? `<span class="lc-checkin__week-day-tag">${t("heat.skipTag")}</span>` : count > 0 ? `<span class="lc-checkin__week-day-tag">${count}</span>` : ""}
                    </div>`;
                }).join("");

                const rate = Math.round(wb.activeDays / 7 * 100);
                return `<div class="lc-checkin__week-card">
                    <div class="lc-checkin__week-card-header">
                        <span class="lc-checkin__week-badge">${t("heat.weekBadge", {n: wb.weekNum})}</span>
                        <span class="lc-checkin__week-range">${wb.start.slice(5)} ~ ${wb.end.slice(5)}</span>
                        <span class="lc-checkin__week-rate-badge">${t("heat.weekRate", {days: wb.activeDays, rate})}</span>
                    </div>
                    <div class="lc-checkin__week-days-track">${dayPills}</div>
                    <div class="lc-checkin__week-card-footer">
                        <span>${t("heat.weekTotal", {n: wb.totalCount})}</span>
                        <div class="lc-checkin__week-progress-track">
                            <div class="lc-checkin__week-progress-fill" style="width: ${rate}%"></div>
                        </div>
                    </div>
                </div>`;
            }).join("");

            return `<div class="lc-checkin__week-heatmap-layout">
                ${weekdayProfileHtml}
                <div class="lc-checkin__week-cards-grid">
                    ${weekCardsHtml}
                </div>
            </div>`;
        };

        // 7. Assemble Controls
        const granularityPills = `
            <div class="lc-checkin__heatmap-granularity-switch" role="radiogroup" aria-label="${t("heat.granularityAria")}">
                <button type="button" class="lc-checkin__granularity-pill ${granularity === "year" ? "is-active" : ""}" data-heatmap-granularity="year" aria-checked="${granularity === "year"}">${t("heat.byYear")}</button>
                <button type="button" class="lc-checkin__granularity-pill ${granularity === "month" ? "is-active" : ""}" data-heatmap-granularity="month" aria-checked="${granularity === "month"}">${t("heat.byMonth")}</button>
                <button type="button" class="lc-checkin__granularity-pill ${granularity === "week" ? "is-active" : ""}" data-heatmap-granularity="week" aria-checked="${granularity === "week"}">${t("heat.byWeek")}</button>
            </div>
        `;

        const yearNavigatorHtml = `
            <div class="lc-checkin__heatmap-year-switch" role="group" aria-label="${t("heat.yearSwitchAria")}">
                <button type="button" class="lc-checkin__heatmap-arrow" data-heatmap-year="-1" aria-label="${t("review.prevYear")}">‹</button>
                <div class="lc-checkin__heatmap-year-pills" role="tablist">${yearPills}</div>
                <button type="button" class="lc-checkin__heatmap-arrow" data-heatmap-year="1" aria-label="${t("review.nextYear")}"${ctx.heatmapYearOffset >= 0 ? " disabled" : ""}>›</button>
            </div>
        `;
        let timeNavigatorHtml = "";
        if (granularity === "year" || granularity === "week") {
            timeNavigatorHtml = yearNavigatorHtml;
        } else {
            const monthPills = Array.from({length: 12}, (_, i) => i + 1).map((m) => {
                const isCur = m === selectedMonth;
                return `<button type="button" class="lc-checkin__month-pill ${isCur ? "is-active" : ""}" data-heatmap-month-set="${m}" aria-pressed="${isCur}">${escapeHtml(t("review.heatmapMonth", {n: m}))}</button>`;
            }).join("");
            const nextMonthDisabled = ctx.heatmapYearOffset >= 0 && selectedMonth >= 12;
            timeNavigatorHtml = `
                ${yearNavigatorHtml}
                <div class="lc-checkin__heatmap-month-switch" role="group" aria-label="${t("heat.monthSwitchAria")}">
                    <button type="button" class="lc-checkin__heatmap-arrow" data-heatmap-month-arrow="-1" aria-label="${t("heat.prevMonth")}">‹</button>
                    <div class="lc-checkin__heatmap-month-pills" role="tablist">${monthPills}</div>
                    <button type="button" class="lc-checkin__heatmap-arrow" data-heatmap-month-arrow="1" aria-label="${t("heat.nextMonth")}"${nextMonthDisabled ? " disabled" : ""}>›</button>
                </div>
            `;
        }

        const intensitySelect = `
            <select class="lc-checkin__heatmap-filter-select" data-action="change-heatmap-intensity" aria-label="${t("heat.intensityAria")}">
                <option value="all" ${intensityFilter === "all" ? "selected" : ""}>${t("heat.intensityAll")}</option>
                <option value="active" ${intensityFilter === "active" ? "selected" : ""}>${t("heat.intensityActive")}</option>
                <option value="high" ${intensityFilter === "high" ? "selected" : ""}>${t("heat.intensityHigh")}</option>
                <option value="skip" ${intensityFilter === "skip" ? "selected" : ""}>${t("heat.intensitySkip")}</option>
            </select>
        `;

        const hasFilters = Boolean(filterGroupId || filterItemId || intensityFilter !== "all");
        const resetFilterBtn = hasFilters
            ? `<button type="button" class="lc-checkin__heatmap-reset-btn" data-action="reset-heatmap-filters" title="${t("heat.resetFiltersTitle")}">${t("heat.resetFilters")}</button>`
            : "";

        const heatmapA11yTable = granularity === "year"
            ? renderHeatmapA11yTable(heatmapYear, summarizeHeatmapMonths(focusedItem && quant ? quant.days : heatmap.days, focusedItem && quant ? "value" : "count"), Boolean(focusedItem && quant))
            : "";
        const mainVisualHtml = granularity === "month"
            ? renderMonthGrid()
            : granularity === "week"
            ? renderWeekGrid()
            : `<div class="lc-checkin__yearheatmap-scroll" data-prevent-swipe="true"><div class="lc-checkin__yearheatmap-mobile-hint" aria-hidden="true"><span class="lc-checkin__hint-pill">${escapeHtml(t("heat.mobileSwipeHint"))}</span></div>${heatmapVisualSvg}</div>${heatmapA11yTable}`;

        return `<div class="lc-checkin__life-heatmap-container" data-analytics-as-of="${escapeHtml(ctx.analyticsSnapshot.asOf)}" data-heatmap-base-year="${baseYear}">
            <div class="lc-checkin__life-hero">
                <p class="lc-checkin__life-desc">${t("heat.lifeDesc")}</p>
            </div>
            ${bentoStatsHtml}
            <div class="lc-checkin__heatmap-dashboard-card">
                <div class="lc-checkin__heatmap-toolbar">
                    <div class="lc-checkin__heatmap-toolbar-left" data-prevent-swipe="true">
                        ${granularityPills}
                        ${timeNavigatorHtml}
                    </div>
                    <div class="lc-checkin__heatmap-filter-group">
                        ${analysisFilterBar}
                        ${intensitySelect}
                        ${resetFilterBtn}
                    </div>
                </div>
                ${mainVisualHtml}
                <div class="lc-checkin__yearheatmap-meta">
                    <small>${t("review.heatmapHint")}</small>
                    <span class="lc-checkin__yearheatmap-legend" aria-label="${t("review.heatmapLegend")}">
                        <em>${t("review.heatmapLess")}</em>
                        ${[0, 1, 2, 3, 4].map((level) => `<i class="is-level-${level}" aria-hidden="true"></i>`).join("")}
                        <em>${t("review.heatmapMore")}</em>
                        <span class="lc-checkin__legend-skip-wrap"><i class="is-skip" aria-hidden="true"></i><em>${t("review.heatmapSkip")}</em></span>
                    </span>
                    <small>${focusedItem ? "" : t("review.heatmapTotal", {year: heatmapYear, n: heatmap.total})}</small>
                </div>
                ${dayInsightHtml}
            </div>
        </div>`;
    };

    const content = workspace === "records" ? renderRecords() : workspace === "lifelog"
        ? `<p class="review-scope-note">${t("review.analysisScope")}</p>${analysisFilterBar}<div class="lc-checkin__review-sections">${renderLifelog()}</div>`
        : workspace === "lifeHeatmap"
        ? renderLifeHeatmapWorkspace()
        : workspace === "analysis"
        ? `<p class="review-scope-note">${t("review.analysisScope")}</p>${analysisFilterBar}<div class="lc-checkin__review-sections">
            ${fold("trend", t("review.foldTrend"), renderTrends)}
            ${fold("itemCompare", t("review.itemCompareTitle"), renderItemCompare)}
            ${assistantEntry}
            ${fold("heatmap", t("review.heatmapTitle"), renderHeatmap)}
            ${fold("energyFlow", t("review.energyFlowTitle"), renderEnergyFlow)}
            ${fold("skipFriction", t("review.skipFrictionTitle"), renderSkipFriction)}
            ${fold("strength", t("review.foldStrength"), renderStrength)}
            ${fold("balance", t("review.balanceTitle"), renderBalance)}
            ${fold("achievements", t("review.foldAchievements"), renderAwards)}
            <h2 class="review-section-heading">${t("review.supportingContent")}</h2>
            ${fold("reminders", t("review.foldReminders"), renderReminders)}
            ${fold("upcoming", t("review.foldUpcoming"), () => renderUpcomingOccasionsView(ctx.occasionStore))}
          </div>`
        : `<section class="lc-checkin__summary-stats" aria-label="${t("review.summaryStatsAria")}" title="${escapeHtml(t("review.coverageHint"))}"><div><strong>${summary.totalEvents}</strong><span>${t("review.statEvents")}</span></div><div><strong>${completedItemCount}</strong><span>${t("review.completedCoverage")}</span></div><div><strong>${scheduledItemCount}</strong><span>${t("review.statScheduled")}</span></div>${analyticsSummary ? `<span class="lc-checkin__analytics-badge" data-analytics-as-of="${escapeHtml(analyticsSummary.asOf)}" aria-label="${escapeHtml(t("review.analyticsBadgeAria", {weekly: analyticsSummary.weeklyCurrent, monthly: analyticsSummary.monthlyCurrent, yearly: analyticsSummary.yearlyCurrent, days: analyticsSummary.activeDays}))}">${analyticsSummary.weeklyCurrent}% · ${analyticsSummary.monthlyCurrent} · ${analyticsSummary.yearlyCurrent} · ${analyticsSummary.activeDays}</span>` : ""}</section>
            ${renderRhythm()}<div class="lc-checkin__review-sections">
            ${fold("denominators", t("review.denominatorsTitle"), renderDenominators)}
            ${fold("weeklyReview", t("review.weeklyTitle"), renderWeeklyReview)}
            ${fold("projects", `${t("review.foldProjects")} · ${summary.items.length}`, renderProjects)}
            ${assistantEntry}
            ${fold("compare", t("review.compareTitle"), renderComparison)}
            ${fold("report", t("review.fullReport"), renderReport)}
          </div>`;
    const isLifeHeatmap = workspace === "lifeHeatmap";
    const headerTitle = isLifeHeatmap ? t("heat.title") : t("review.title");
    const headerActions = isLifeHeatmap
        ? `<div class="lc-checkin__header-actions">${reviewTools}</div>`
        : `<div class="lc-checkin__header-actions"><div class="lc-checkin__range-tabs" role="group" data-prevent-swipe="true" aria-label="${t("review.rangeAria")}">${tabs}${custom}</div>${reviewTools}</div>`;
    const periodNote = isLifeHeatmap
        ? ""
        : `<p class="review-scope-note">${escapeHtml(t("review.selectedPeriod", {start: summary.startDate, end: summary.endDate}))}</p>`;

    return `<div class="lc-checkin lc-checkin--review" data-appearance="${ctx.appearance}" data-review-workspace-active="${workspace}">
        <header class="lc-checkin__editor-header"><div><div class="lc-checkin__eyebrow">${t("review.eyebrow")}</div><h1 class="lc-checkin__title">${headerTitle}</h1></div>${headerActions}</header>
        <nav class="lc-checkin__review-subnav review-workspace-nav" data-prevent-swipe="true" aria-label="${t("review.subnavAria")}">${(["overview", "records", "analysis", "lifelog", "lifeHeatmap"] as const).map(name => `<button type="button" data-review-workspace="${name}" aria-pressed="${workspace === name}">${t(`review.workspace.${name}`)}</button>`).join("")}<button type="button" data-mobile-nav="occasions" class="lc-checkin__subnav-secondary" aria-label="${t("nav.occasions")}">${t("nav.occasions")}</button><button type="button" data-mobile-nav="archived" class="lc-checkin__subnav-secondary" aria-label="${t("nav.archived")}">${t("nav.archived")}</button></nav>
        ${periodNote}
        <div data-review-workspace-panel="${workspace}">${content}</div>
    </div>`;
}
