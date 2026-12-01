import {Dialog, fetchSyncPost, getFrontend, openMobileFileById, openTab, Plugin, type IProtyle} from "siyuan";
import {bindVisualViewportInset, buildXiaolvLifeLogAttrs, ensureXiaolvDiaryZone, findOrCreateTodayDailyNoteDocId, findTodayDailyNoteProbe, isLvSyncLockError, lvActivity, lvAi, lvAutomation, lvBackup, lvEcosystem, lvLaunchpad, lvNotify, lvOmnisearch, lvSnapshotVault, lvSurfaceStack, lvTicker, lvWithSyncRetry, mountLvAiThinkingCard, showDocTreeNativeMenu, withDailyNoteLock, withDocLock, type LvAiThinkingCardHandle, type LvAiThinkingMountOptions, type LvLaunchpadItem, type LvSearchResultItem} from "./render/lv-notice-kit";
import {installLvUiPrefsAutoApply} from "./render/lv-ui-prefs";
import {lvMascot} from "./render/ui/mascots";
import {resolveEffectiveMotion} from "./render/lv-ui-prefs";
import {watchSiYuanTheme} from "./render/lv-theme";
import {setupLvUiRoot, lvxSkeleton} from "./render/lv-ui-lite";
import {createPollerRegistry, LvPollerRegistry} from "./render/lv-ticker-kit";
import {createFocusTrap} from "./render/lv-focus-trap";

declare let __webpack_public_path__: string;

export function resolvePluginChunkPublicPath(pluginName = "siyuan-checkin"): string | undefined {
    if (typeof window === "undefined" || !window.location) return undefined;
    if (!/^https?:$/i.test(window.location.protocol)) return undefined;
    const pathname = typeof window.location.pathname === "string" ? window.location.pathname : "";
    const stageIndex = pathname.indexOf("/stage/");
    const basePrefix = stageIndex > 0 ? pathname.slice(0, stageIndex) : "";
    const safeName = (pluginName || "siyuan-checkin").trim() || "siyuan-checkin";
    return `${basePrefix}/plugins/${encodeURIComponent(safeName)}/`;
}

function syncPluginChunkPublicPath(pluginName = "siyuan-checkin"): void {
    const resolved = resolvePluginChunkPublicPath(pluginName);
    if (resolved && typeof __webpack_public_path__ !== "undefined") {
        __webpack_public_path__ = resolved;
    }
}

syncPluginChunkPublicPath("siyuan-checkin");

function showMessage(message: string, timeout = 3000, type: "info" | "error" = "info"): void {
    const raw = String(message ?? "");
    const plain = raw.replace(/^\[小驴打卡\]\s*/, "");
    if (type === "error") {
        lvNotify.card({
            source: "小驴打卡",
            title: "小驴打卡提示",
            message: plain,
            level: "error",
            duration: Math.max(timeout, 6000),
        });
    } else {
        lvNotify.capsule({
            source: "小驴打卡",
            message: plain,
            duration: timeout,
        });
    }
}
/* download.ts / navigation.ts 等组合根之外模块经注入使用本通知通道（架构契约：非组合根不得依赖 render/ui） */
setDownloadNotifier((message, duration, level) => showMessage(message, duration, level));
setNavigationNotifier((message, duration, level) => showMessage(message, duration, level));
import {disposeResponsiveCharts} from "./ui/responsive-charts";
import {openSiYuanAgent} from "./integrations/agent-navigation";
import {classifyStorageFailure} from "./features/storage-failure";
import "./ui/tokens.scss";
import "./ui/components.scss";
import "./ui/workbench.scss";
import "./ui/content-responsive.scss";
import "./ui/maintenance-responsive.scss";
import "./ui/interaction-states.scss";
import "./ui/review-detail.scss";
import "./ui/review-workspace.scss";
import {buildCustomSummaryContext, buildSummaryContext, diagnoseWeakestDayOfWeek} from "./analytics";
import {buildWeeklyReportMarkdown, formatReportForDiaryZone} from "./features/report";
import {appendDiagnostic, CHECKIN_DIAGNOSTIC_INFO, normalizeDiagnostics, sanitizeDiagnosticDetail, serializeDiagnostics, summarizeDiagnosticsPreview, type CheckinDiagnostic, type CheckinDiagnosticCode} from "./features/diagnostics";
import {buildReviewComparison, getPreviousReviewRange} from "./features/review-comparison";
import {summarizeProjectDraft, type ProjectDraft} from "./features/project-draft";import {isEditorFormDirty} from "./features/editor-draft";
import {buildAnalyticsSnapshot, buildYearHeatmap, renderHabitStrengthBar, type AnalyticsSnapshot} from "./charts";
import {buildHabitScoreSeries, collectHabitScoreDays, scheduleFrequency, summarizeHabitScoreSeries} from "./features/habit-score";
import {selectInsightRecords, serializeInsightRecordsCsv} from "./features/insight-records";
import {buildOccasionsIcsCalendar, parseOccasionsFromIcs} from "./features/occasion-ics";
import {AI_DRAFT_HISTORY_STORAGE_NAME, clearAllAiDraftHistory, createEmptyAiDraftHistoryBucket, deleteAiDraftHistoryEntry, normalizeAiDraftHistoryBucket, reconcileCrossWindowAiDraftBuckets, recordAiDraftHistoryEntry, updateAiDraftHistoryStatus, type AiDraftHistoryBucket, type AiDraftHistoryEntry} from "./features/ai-draft-governance";
import type {OccasionDraft} from "./features/natural-language-draft";
import type {ShareCardCanvas} from "./features/share-card";
import {saveGeneratedFile, setDownloadNotifier, type SaveOutcome} from "./download";
import {formatLunar, solarToLunar} from "./lunar";
import {getPluginLocale, setPluginLanguage, t} from "./i18n";
import {uiIcon, type UiIconName} from "./ui/icons";
import {PRIORITY_LABELS, TIME_SLOT_LABELS, SORT_LABELS, SCHEDULE_LABELS, KIND_LABELS} from "./ui/labels";
import {escapeHtml, normalizeCustomIconLibrary, withTimeout, renderIconMarkup, formatNumber, captureActionMoment, nextItemUpdatedAt, currentCalendarDate, calendarDateFromKey, isValidLocalDateInput, storeNeedsMigration, getRecordStep, formatHistoryDate, type ActionMoment} from "./shared";
import {assessJsonMigration, buildCheckinCsvTemplate, buildRecoveryAuditDetails, classifyJsonRecoveryError, dumpCheckinData, parseCheckinCsv, preflightJsonRecovery, restoreCheckinData, summarizeJsonBackup} from "./export";
import type {BackupEnvelope, UnifiedBackupPreflight} from "./backup-envelope";
import {PLUGIN_VERSION} from "./version";
import {buildHabitInsights} from "./features/insights";
import {buildCoachingSuggestions} from "./features/coaching";
import {adoptionInputForSuggestion, buildCoachingEvidence, COACHING_EVIDENCE_MIN_DAYS, mergeAdoptedRevision, planSuggestionAdoption, type SuggestionAdoptionPlan} from "./features/suggestion-adoption";
import {buildReviewAnalysisKey, selectReviewAnalysis, type ReviewAssistantGoal} from "./features/review-assistant";
import {CHECKIN_API_ALIASES, CHECKIN_API_NAME, CHECKIN_EVENT_NAMES, DOCK_TOMATO_ADAPTER_ID, emitIntegrationEvent} from "./integrations";
import {
    bindTrustedBridgeCaller,
    fetchTaskHorizonTodayTasks,
    getBridgeSafely,
    isTaskHorizonAvailable,
    onTaskHorizonCompleted,
    openTaskHorizonViewSafely,
    registerRaikiriModuleSafely,
    setTaskHorizonTaskDoneSafely,
    unbindTrustedBridgeCaller,
    type BridgeCallerProof,
    type ContactsBridgeApi,
    type ContactsPerson,
    type HomeBridgeApi,
    type TaskHorizonCompletedEventDetail,
    type TaskHorizonItem,
} from "./ecosystem-bridge-kit";
import {appendEvent, appendEvents, computeLongestStreaks, appendStoreAudit, appendStoreSnapshotHistory, areNormalizedStoresEqual, createDefaultStore, createEmptyStoreSnapshotHistory, createStoreSnapshotEnvelope, countCompletedDays, dateKey, deleteItemCascade, deleteItemsCascade, evaluateItemRule, findActiveGlobalFreezePeriod, getActiveItemById, getEventById, getEventsForDay, getEventsInDateRange, getItemById, getItemDirectionForDate, getItemRevisionForDate, getProgress, getSkipDatesForItem, invalidateStoreIndex, isComplete, isItemAvailableOnDate, isScheduledToday, isSkipEvent, makeId, mergeNormalizedStores, mergeStoreAudits, normalizeItem as normalizeCheckinItem, normalizeStore, normalizeStoreAudit, parseStoreSnapshotHistoryExport, inspectStoreSnapshotHistory, readStoreSnapshotHistory, removeEvents, updateEventDetails, type StoreAuditEntry, type StreakFreezePeriod} from "./model";
import {computeHabitResilience, applyStreakFreezePeriod, canApplyStreakFreeze, getMonthlyStreakFreezeCount, MONTHLY_STREAK_FREEZE_LIMIT} from "./features/habit-resilience";
import {openMicroReflectionDialog} from "./render/micro-reflection-dialog";
import {openConfirmDialog} from "./render/notice";
import {invokeUnifiedAiChat, resolveCheckinAiDestinationInfo, sanitizeCheckinNoteForAi} from "./render/ai-assistant";
import type {FocusAdapter, SummaryProvider} from "./integrations";
import type {CheckinEvent, CheckinIntegrationEvent, CheckinItem, CheckinItemRevision, CheckinItemSortMode, CheckinKind, CheckinPriority, CheckinSchedule, CheckinStore, CheckinTimeSlot, CompletionSource, ScheduleType, TomatoValueMode, TodayRootContext, UserTemplate} from "./types";
import type {CustomSummaryRange, SummaryRange, EventRangeSummary, EventRangeSummaryOptions} from "./analytics";
import type {HistorySortOrder, HistorySourceFilter, HistoryChannelFilter, HistoryMeteringFilter} from "./features/history-filter";
import {DEFAULT_REPORT_SECTIONS, DEFAULT_VIEW_PREFERENCES, mergeViewPreferencesThreeWay, normalizeViewPreferences, resetDisplayPreferences, resetViewPreferences, type CheckinPalette, type CheckinViewPreferences, type DialogSizeMode, type HeatmapTheme, type ReportSectionToggles} from "./view-preferences";
import {isWithinQuietHours, normalizeReminderQuietHours, normalizeDailyReminderSlots, simulateReminderTimeline, type ReminderQuietHours} from "./features/reminder-preferences";
import {
    createInitialSourceState,
    evaluateSourceTrigger,
    recordSourceAttempt,
    recordSourceSuccess,
    recordSourceFailure,
    advanceSourceGeneration,
    buildSourceSchedulerSummary,
    DEFAULT_SOURCE_SCHEDULE_CONFIGS,
    type ExternalSourceKey,
    type SourceRuntimeState,
    type SourceScheduleConfig,
    type SourceTriggerReason,
    type SourceSchedulerSummaryItem,
} from "./features/source-scheduler";
import {resolveSourceActionMoment} from "./features/source-provenance";
import {AsyncLifecycleManager} from "./features/async-lifecycle";
import {addDays, daysBetweenHalfOpen, isValidDateKey} from "./date-keys";
import {evaluateQuickEntry, resolveQuickEntryTarget, QUICK_ENTRY_DESCRIPTORS, type QuickEntryRuntime} from "./features/quick-entry-capabilities";
import {BLOCK_PRESETS, blockPresetMarkdown, getBlockPreset} from "./features/block-presets";
import {isFirstSuccessSuppressed, normalizeFirstSuccessState, transitionFirstSuccess, type FirstSuccessState} from "./features/first-success";
import {describeViewScope, normalizeViewScope, resolveViewScope, type ViewScopeV1} from "./features/view-scope";
import {buildLoopImportPreview, buildObsidianImportPreview, summarizeImportPreview} from "./features/import-preview";
import {aggregateSkipContext, crossTabulateContextWeekdays} from "./features/context-normalization";
import {abstinenceMilestones, aggregateMissedWeekdays, aggregateMissedTimeSlots, interpretTargetLoad, rankStalledItems} from "./features/pace-projection";
import {collectLifecycleFacts, projectLifecycleBatch, projectLifecycleImpact} from "./features/lifecycle-projection";
import {planSourceDisconnect} from "./features/privacy-scope";
import {buildSettingsOverview, OVERVIEW_CHANNEL_FEATURE} from "./features/settings-overview";
import {evaluateModalKeydown} from "./features/a11y-focus-announcer";
import {scanStreakRepairOpportunities, getMonthlyStreakRepairCount, MONTHLY_STREAK_REPAIR_LIMIT} from "./features/streak-repair";

const OVERVIEW_CHANNELS = new Set(Object.keys(OVERVIEW_CHANNEL_FEATURE));
import {renderCheckinLogView, renderItemView, renderOccasionBannerView, renderRecentRecordView, renderSaveStatusView, renderSyncNoticeView, renderTodayView, renderUpcomingOccasionsView} from "./render/fragments";
import {bindTodayHandlers, type BindTodayHost} from "./render/bind-today";
import type {BindOccasionsHost} from "./render/bind-occasions";
import type {BindEditorHost} from "./render/bind-editor";
import {bindPageNavigationHandlers, type BindPageNavigationHost} from "./render/bind-page-navigation";
import {bindMoreNavigationFor, renderMoreView, type MoreNavigationHost} from "./render/more";
import type {SaveFormHost} from "./render/save-form";
import {cloneItemForDateValue, cloneItemValue, cloneStoreValue, computeStreaksValue, getSummaryEventsValue, itemFingerprintValue, makeEventValue, revisionFingerprintValue} from "./model-helpers";
import {persistNormalizedStoreWithVerification, persistStoreWithReconciliation, projectLocalStoreChanges, reconcileNormalizedStoreSnapshots} from "./storage-transaction";
import {createTeardownDeadline, createTeardownWriteGate, TEARDOWN_DRAIN_BUDGET_MS, TEARDOWN_FLUSH_BUDGET_MS, waitWithinDeadline} from "./teardown";
import {bindDialogCloseFor, bindMobileNavFor, changeHistoryMonthFor, downloadBackupEnvelopeFor, downloadDiagnosticsFor, downloadDockTomatoDiagnosticsFor, downloadExportFor, downloadLoopExportFor, downloadReportMarkdownFor, downloadSnapshotHistoryFor, downloadStoreAuditFor, downloadSuggestionAuditFor, focusTodaySearchFor, getQuickTodayItems, importCsvRowsInto, downloadObsidianExportFor, importLoopPlanInto, importObsidianHabitsInto, invalidateSummaryFor, renderBackgroundUpdateFor, restoreItemFor, settleReadyFor, showSyncNoticeFor, type ImportConflictDisposition, type PluginOpsHost} from "./plugin-ops";
import type {LoopImportPlan} from "./features/loop-csv";
import {ANCHOR_ATTR_KEY, appendAnchorNote, buildAnchorAttrValue, buildAnchorNoteMarkdown, clearAnchorAttr, resolveAnchorBlock, validateAnchorBlockId, withBoundedRetry, writeAnchorAttr} from "./features/note-anchor";
import { normalizeAnchorDocumentTitle } from "./features/note-anchor-picker";
import {buildDailySummaryLine, buildSummaryDuplicateQuery, extractSummaryRows} from "./features/summary-resident";
import {buildCorrelationInsights as computeCorrelationInsights, type CorrelationInsight, type CorrelationItemSeries} from "./features/correlation-insights";
import {JOURNAL_BUILTIN_TEMPLATES, JOURNAL_DATA_NAME, buildJournalEntryMarkdown, buildJournalEventNote, buildJournalLookupQuery, normalizeCustomJournalTemplates, normalizeJournalIntegration, parseCustomJournalTemplatesText, resolveJournalTemplate, serializeCustomJournalTemplatesText, type JournalIntegration, type JournalTemplateDef, type ResolvedJournalTemplate} from "./features/journal-templates";
import {collectNoteBindings, groupBindingTargets, mergeBindingHealth, resolveBindingDocument, bindingTargetLabel, type BindingBlockMetadata} from "./features/note-bindings";
import type {DocumentTargetChoice} from "./render/journal-dialog";
import {SireaderFocusTracker, buildSireaderExternalRef, type SireaderLifecycleType, type SireaderSegment} from "./features/sireader-adapter";
import {formatDailyAchievementCardMarkdown, formatLifelogEntry, formatLifelogMarkdownBlock, formatTimeOnly, parseProtyleCheckboxMutation, previewTodayLifelogMarkdown, type DailyAchievementItem} from "./features/lifelog-append";
import {CHECKIN_TEMPLATES, TEMPLATE_PACKS, templateName, templateNameAliases} from "./catalog";
import {buildTemplatePackApplicationPlan} from "./features/template-packs";
import {SiplayerPlaybackTracker, buildSiplayerExternalRef, detectSiplayerController, extractSiplayerMediaTitle, type SiplayerSegment} from "./features/siplayer-adapter";
import {HEALTH_INGEST_INTERVAL_MS, HEALTH_INBOX_MAX_ROWS, parseHealthInboxLine, parseHealthInboxRows, addHealthMetricBinding, normalizeHealthInboxPreference, getHealthInboxFingerprint, type HealthInboxMetric} from "./features/health-inbox";
import {isTemplateLinkagePlan, type LinkageBindingState} from "./features/template-linkage";
import {
    WEREAD_GATEWAY_URL,
    WEREAD_INGEST_INTERVAL_MS,
    YEGUIF_INGEST_INTERVAL_MS,
    YEGUIF_MAX_BLOCKS,
    isWereadApiKey,
    wereadFinishRefPrefix,
} from "./features/adapter-constants";
import {
    resolveWereadApiKey,
    saveWereadSecretToHost,
    stripWereadSecretFromPreferences,
} from "./features/weread-secret";
import {
    createCheckinVaultAdapter,
    mergeCheckinVaultPreferences,
    mergeCustomIconsForVault,
    mergeOccasionStoresForVault,
    mergeUserTemplatesForVault,
    type ExtractedCheckinVaultData,
} from "./features/snapshot-vault";
// bindYeguifMappings loaded dynamically via settings-view chunk
import {bindProjectChoices} from "./render/project-choice";
import {buildLifelogTimeline} from "./features/lifelog-timeline";
import {NOTE_QUERY_INTERVAL_MS, NOTE_QUERY_MAX_ROWS, buildNoteQuerySql, isNoteQueryPreferenceReady, normalizeNoteQueryPreference, noteQueryCursorFromRows, noteQueryIngestDecision, parseNoteQueryRows, getNoteQueryFingerprint, type NoteQueryPreference, type NoteQueryRow} from "./features/note-query";
import {createSourceIngestReport, type DocumentSourceKey, type SourceIngestReport} from "./features/source-ingest-report";
import {BLOCK_ID_CURSOR_PATTERN, SOURCE_SCAN_MAX_PAGES, blockIdCursorClause, commitContinuousCursorPrefix, scanBoundedPages} from "./features/scan-cursor";
import {normalizeSourceGovernance, settleSegmentsToDays, sourceDayMinutes} from "./features/source-framework";
import {openTabPageFor, showArchivedFor, showEditorFor, showEditorReturnFor, showInsightsFor, showMoreFor, showOccasionsFor, showReviewFor, showSettingsFor, showTodayFor, setNavigationNotifier, type NavigationHost} from "./navigation";
import {createRootPageStore, type CheckinPageId, type RootPageStore} from "./features/root-page-store";
import {bindQuickDialogViewportFor, bindSurfaceViewportFor, closeQuickDialogFor, ensureSpeedSwitchQuickActionsFor, handleQuickDialogDestroyedFor, openQuickDialogFor, quickDialogSizeOf, setNextQuickDialogPage, toggleQuickDialogFor, type QuickDialogHost} from "./render/quick-dialog";
import {bindBulkModeFor, bindItemContextMenuFor, bindItemDragFor, bindPageKeyboardFor, bindQuickKeyboardFor, type TodayBindingsHost} from "./render/today-bindings";
import {bindFocusTimerPanelFor, finishFocusTimerFor, openFocusTimerFor, paintFocusTimer, renderFocusMiniStripFor, renderFocusTimerPanelFor, stopFocusTimerFor, tickFocusTimerFor, type FocusTimerHost} from "./render/focus-timer";
import {canStartWithAdapter, findFocusAdapterFor, releaseFocusAdapterFor, startFocusFor, stopAdapterSilently, stopFocusFor, type FocusAdapterHost} from "./render/focus-adapter";
import {renderCheckinBlocksIn, observeCheckinBlocks, clearAnchorResolveCache} from "./render/block-renderer";

let _wereadAdapterPromise: Promise<typeof import("./features/weread-adapter") | null> | null = null;
export async function loadWereadAdapter(): Promise<typeof import("./features/weread-adapter") | null> {
    _wereadAdapterPromise ??= import(/* webpackChunkName: "weread-adapter" */ "./features/weread-adapter").catch((err) => {
        console.error("[Checkin] Failed to load weread-adapter chunk (offline fallback):", err);
        _wereadAdapterPromise = null;
        return null;
    });
    return await _wereadAdapterPromise;
}

let _yeguifAdapterPromise: Promise<typeof import("./features/yeguif-adapter") | null> | null = null;
export async function loadYeguifAdapter(): Promise<typeof import("./features/yeguif-adapter") | null> {
    _yeguifAdapterPromise ??= import(/* webpackChunkName: "yeguif-adapter" */ "./features/yeguif-adapter").catch((err) => {
        console.error("[Checkin] Failed to load yeguif-adapter chunk (offline fallback):", err);
        _yeguifAdapterPromise = null;
        return null;
    });
    return await _yeguifAdapterPromise;
}

export type DynamicChunkLoadState = "idle" | "loading" | "ready" | "error";

let _archivedModulePromise: Promise<typeof import("./render/archived") | null> | null = null;
let _archivedModule: typeof import("./render/archived") | null = null;
let _archivedModuleState: DynamicChunkLoadState = "idle";
export function getArchivedModuleState(): DynamicChunkLoadState {
    return _archivedModule ? "ready" : _archivedModuleState;
}
export async function loadArchivedModule(): Promise<typeof import("./render/archived") | null> {
    if (_archivedModule) {
        _archivedModuleState = "ready";
        return _archivedModule;
    }
    if (!_archivedModulePromise) {
        _archivedModuleState = "loading";
        _archivedModulePromise = import(/* webpackChunkName: "archived-view" */ "./render/archived").then((m) => {
            _archivedModule = m;
            _archivedModuleState = "ready";
            return m;
        }).catch((err) => {
            console.error("[Checkin] Failed to load archived-view chunk (offline fallback):", err);
            _archivedModulePromise = null;
            _archivedModuleState = "error";
            return null;
        });
    }
    return await _archivedModulePromise;
}

let _reviewModulePromise: Promise<typeof import("./render/review") | null> | null = null;
let _reviewModule: typeof import("./render/review") | null = null;
let _reviewModuleState: DynamicChunkLoadState = "idle";
export function getReviewModuleState(): DynamicChunkLoadState {
    return _reviewModule ? "ready" : _reviewModuleState;
}
export async function loadReviewModule(): Promise<typeof import("./render/review") | null> {
    if (_reviewModule) {
        _reviewModuleState = "ready";
        return _reviewModule;
    }
    if (!_reviewModulePromise) {
        _reviewModuleState = "loading";
        _reviewModulePromise = import(/* webpackChunkName: "review-view" */ "./render/review").then((m) => {
            _reviewModule = m;
            _reviewModuleState = "ready";
            return m;
        }).catch((err) => {
            console.error("[Checkin] Failed to load review-view chunk (offline fallback):", err);
            _reviewModulePromise = null;
            _reviewModuleState = "error";
            return null;
        });
    }
    return await _reviewModulePromise;
}

let _editorModulePromise: Promise<typeof import("./render/editor-chunk") | null> | null = null;
let _editorModule: typeof import("./render/editor-chunk") | null = null;
let _editorModuleState: DynamicChunkLoadState = "idle";
export function getEditorModuleState(): DynamicChunkLoadState {
    return _editorModule ? "ready" : _editorModuleState;
}
export async function loadEditorModule(): Promise<typeof import("./render/editor-chunk") | null> {
    if (_editorModule) {
        _editorModuleState = "ready";
        return _editorModule;
    }
    if (!_editorModulePromise) {
        _editorModuleState = "loading";
        _editorModulePromise = import(/* webpackChunkName: "editor-view" */ "./render/editor-chunk").then((m) => {
            _editorModule = m;
            _editorModuleState = "ready";
            return m;
        }).catch((err) => {
            console.error("[Checkin] Failed to load editor-view chunk (offline fallback):", err);
            _editorModulePromise = null;
            _editorModuleState = "error";
            return null;
        });
    }
    return await _editorModulePromise;
}

let _occasionsModulePromise: Promise<typeof import("./render/occasions-chunk") | null> | null = null;
let _occasionsModule: typeof import("./render/occasions-chunk") | null = null;
let _occasionsModuleState: DynamicChunkLoadState = "idle";
export function getOccasionsModuleState(): DynamicChunkLoadState {
    return _occasionsModule ? "ready" : _occasionsModuleState;
}
export async function loadOccasionsModule(): Promise<typeof import("./render/occasions-chunk") | null> {
    if (_occasionsModule) {
        _occasionsModuleState = "ready";
        return _occasionsModule;
    }
    if (!_occasionsModulePromise) {
        _occasionsModuleState = "loading";
        _occasionsModulePromise = import(/* webpackChunkName: "occasions-view" */ "./render/occasions-chunk").then((m) => {
            _occasionsModule = m;
            _occasionsModuleState = "ready";
            return m;
        }).catch((err) => {
            console.error("[Checkin] Failed to load occasions-view chunk (offline fallback):", err);
            _occasionsModulePromise = null;
            _occasionsModuleState = "error";
            return null;
        });
    }
    return await _occasionsModulePromise;
}

let _settingsModulePromise: Promise<typeof import("./render/settings-chunk") | null> | null = null;
let _settingsModule: typeof import("./render/settings-chunk") | null = null;
let _settingsModuleState: DynamicChunkLoadState = "idle";
export function getSettingsModuleState(): DynamicChunkLoadState {
    return _settingsModule ? "ready" : _settingsModuleState;
}
export async function loadSettingsModule(): Promise<typeof import("./render/settings-chunk") | null> {
    if (_settingsModule) {
        _settingsModuleState = "ready";
        return _settingsModule;
    }
    if (!_settingsModulePromise) {
        _settingsModuleState = "loading";
        _settingsModulePromise = import(/* webpackChunkName: "settings-view" */ "./render/settings-chunk").then((m) => {
            _settingsModule = m;
            _settingsModuleState = "ready";
            return m;
        }).catch((err) => {
            console.error("[Checkin] Failed to load settings-view chunk (offline fallback):", err);
            _settingsModulePromise = null;
            _settingsModuleState = "error";
            return null;
        });
    }
    return await _settingsModulePromise;
}

const renderChunkFallbackView = (kind: "review" | "archived" | "editor" | "occasions" | "settings", state: DynamicChunkLoadState): string => {
    const rootClass = kind === "review" ? "lc-checkin lc-checkin--review"
        : kind === "editor" ? "lc-checkin lc-checkin--editor"
        : kind === "occasions" ? "lc-checkin lc-checkin--occasions"
        : kind === "settings" ? "lc-checkin lc-checkin--settings"
        : "lc-checkin lc-checkin--history lc-checkin--archived";
    if (state === "error") {
        return `<div class="${rootClass}" data-chunk-state="error"><div class="lc-checkin__empty" role="alert"><div class="lc-checkin__empty-mark">▱</div><div class="lc-checkin__empty-title">${t("chunk.failed")}</div><div class="lc-checkin__empty-description">${t("chunk.failedHint")}</div><div class="lc-checkin__empty-actions"><button class="lc-checkin__text-button" type="button" data-action="retry-chunk" data-chunk="${kind}">${t("init.retry")}</button></div></div></div>`;
    }
    return `<div class="${rootClass}" data-chunk-state="loading"><div class="lc-checkin__empty" role="status" aria-busy="true"><div class="lc-checkin__empty-mark">◌</div><div class="lc-checkin__empty-title">${t("init.loading")}</div></div></div>`;
};

const renderReviewView = (opts: any) => _reviewModule ? _reviewModule.renderReviewView(opts) : renderChunkFallbackView("review", getReviewModuleState());
const renderArchivedView = (opts: any) => _archivedModule ? _archivedModule.renderArchivedView(opts) : renderChunkFallbackView("archived", getArchivedModuleState());
const buildArchivedItemSummaries = (items: any, events: any, countFn?: any) => _archivedModule ? _archivedModule.buildArchivedItemSummaries(items, events, countFn) : new Map();
const buildArchivedItemDetails = (items: any, occasionNames: any, events: any, today: any) => _archivedModule ? _archivedModule.buildArchivedItemDetails(items, occasionNames, events, today) : new Map();
import {deserializeReminderUserActions, mergeReminderUserActions, normalizeReminderUserActions, projectReminderCenter, serializeReminderUserActions, type ReminderFilter, type ReminderUserAction} from "./reminders";
import {REMINDER_DELIVERY_STORAGE_NAME, ensureReminderNoticePlacementFor, maybeSendDailyReminderFor, refreshReminderDeliveryStateFor, stopReminderDeliveryFor, syncPriorityReminderAnnouncementFor, isDailyReminderMutedTodayFor, getDailyReminderPlanPreviewFor, unmuteDailyReminderTodayFor, type ReminderDeliveryHost} from "./render/reminder-delivery";
import "./ui/reminder-delivery.scss";
import "./ui/polish.scss";
import {captureOccasionDraftFor, createOccasionsRootContext, isOccasionsRootOpen, restoreOccasionDraftFor, type OccasionsRootContext} from "./render/occasion-session";
import {getScrollTopKey, renderPageShellHead} from "./render/page-shell";
import type {PageId, EditorRootContext, InsightsRootContext, ReviewRootContext, ReviewSummarySession, RootContext, SettingsRootContext} from "./render/page-shell";
import {captureEditorDraft, restoreEditorDraft, restoreEditorFocus} from "./render/editor-session";
import {validateEditorInput} from "./editor-validation";
import {registerAgentCapabilities} from "./agent-capabilities";
import {AGENT_ANALYSIS_CACHE_KEY, loadAnalysisSnapshots, mergeAnalysisSnapshots, appendAnalysisSnapshot, createAnalysisMeta, createSuggestionEnvelope, normalizeSummaryProviderResult, type AgentAnalysisSnapshot} from "./agent-suggestions";
import {applySuggestion, createSuggestionWorkflow, decideSuggestion, deserializeSuggestionWorkflow, isWorkflowNewer, mergeSuggestionWorkflows, normalizeSuggestionWorkflow, serializeSuggestionWorkflow, shouldRestoreSuggestionWorkflow, undoSuggestion, workflowActions, type SuggestionWorkflowState} from "./features/suggestion-workflow";
import {createSuggestionDecisionToken} from "./agent-suggestions";
import {mergeUserTemplates, normalizeUserTemplate, upsertUserTemplate, deleteUserTemplate, recordRecentTemplate} from "./features/templates";
import type {CheckinAppearance, FocusTimerProvider, PluginLanguageSetting, TodayGroupMode} from "./view-preferences";
import {applyOccasionTemplate, cleanOccasionBlockRef, createDefaultOccasionStore, deleteOccasion, describeOccasionMilestone, describeRecurrence, findMatchingQuickOccasion, findSimilarOccasions, getOccurrenceDate, getVisibleOccasions, isOccasionCompleted, markOccasionCompleted, mergeOccasionCompletions, nextOccasionMilestones, normalizeOccasion, normalizeOccasionStore, OCCASION_TEMPLATES, occasionTemplateName, parseQuickOccasionInput, resolveOccasionCategory, setOccasionOverride, upsertOccasion, weekdayName, type MonthlySubtype} from "./occasions";
import type {Occasion, OccasionCategory, OccasionKind, OccasionRecurrence, OccasionStore, VisibleOccasion} from "./occasions";
import {ensureOccasionBookDoc, reconcileOccasionsFromSiyuanBlocks, removeOccasionMirroredBlock, syncOccasionToSiyuanBlock} from "./features/occasion-siyuan-sync";
import {buildFederatedEntries, federatedBirthdayGreetKey, fetchContactsForFederation, readHomeRemindersForFederation, sendContactsBirthdayGreetedReceipt, type FederatedContactPerson, type FederatedHomeBridge, type FederatedOccasionEntry} from "./features/occasion-federation";
import {createDurableJsonIO, JsonFileError} from "./features/durable-json";
import {createOccasionMirrorCoordinator, withOccasionMirrorLock, readMirrorJournal, assertMirrorRestore, MIRROR_JOURNAL_NAME, formatOccasionMirrorDiagnosticDetail} from "./features/occasion-mirror-coordinator";
import {CHECKIN_API_PROTOCOL, CHECKIN_API_VERSION, CHECKIN_CAPABILITIES, getCheckinApiDescriptor, getCheckinCapabilityInfo, hasCheckinCapability} from "./api-contract";
import type {CheckinApiDescriptor, CheckinCapability, CheckinCapabilityInfo} from "./api-contract";
import {createCheckinApi, type CheckinApiHost} from "./api";
import {clearDockTomatoCompletionIssueArchive, getDockTomatoCompletionIssues, inspectDockTomatoProvider, installDockTomatoBridge, mergeDockTomatoCompletionIssueArchives, resolveDockTomatoCompletionWriteIssue, restoreDockTomatoCompletionIssues, serializeDockTomatoCompletionIssues} from "./dock-tomato";
import {inboxDueEntries, inboxNextWakeDelayMs, markInboxBlocked, markInboxRetry, mergeInboxStores, normalizeInboxStore, projectInboxEntries, removeInboxEntry, serializeInboxStore, upsertInboxEntry, dockTomatoCompletionValue, DOCKTOMATO_INBOX_CAPACITY, type DockTomatoCompletionWriteResult, type DockTomatoInboxStore, type DockTomatoPendingCompletion} from "./features/docktomato-inbox";
import {buildExternalPendingEntry, enqueueExternalPending, mergeExternalPendingBoxes, normalizeExternalPendingBox, planExternalPendingRetry, pruneExternalPending, projectExternalPendingEntries, removeExternalPendingEntry, serializeExternalPendingBox, settleExternalPendingAfterRetry, EXTERNAL_PENDING_CAPACITY, EXTERNAL_PENDING_RETENTION_DAYS, type ExternalPendingBox, type ExternalPendingEntry, type ExternalWriteOutcome} from "./features/external-pending";
import {planBatchBackfillSubmit, type BatchBackfillItemSnapshot} from "./features/batch-backfill";
import {normalizeWeeklyReviewDrafts, upsertWeeklyReviewDraft, buildWeeklyReviewMarkdown, type WeeklyReviewDraft} from "./features/weekly-review";
import {planImportDecisions, type ImportDecision} from "./features/template-import";
import {buildSettingsChangeList, SETTINGS_FIELD_REGISTRY, type SettingsChangeSection} from "./features/settings-change-list";
import {planBatchRecord, type BatchEntryResult} from "./features/api-v5";
import type {ObsidianImportPlan} from "./features/obsidian-habits";
import {planImportConflicts, type ImportConflictDecision} from "./features/import-conflicts";
import type {SandboxOutcome, SandboxSource} from "./features/source-sandbox";
import {toDocumentChoiceRows} from "./features/diary-search";
import {CHECKIN_BATCH_RECORD_LIMITS} from "./api-contract";
import {isTaskHorizonExternalRef, TASK_HORIZON_CONTRACT} from "./ecosystem";
import {FocusSessionStateMachine} from "./features/focus";
import {CompositeDisposer} from "./lifecycle/disposer";
import {SurfaceRegistry, type SurfaceKind} from "./surface";
import {patchCardNode, patchItemInRoots, patchTodaySurface, type CardPatchData} from "./render/patcher";

import {
    STORAGE_NAME,
    BACKUP_STORAGE_NAME,
    AUDIT_STORAGE_NAME,
    VIEW_PREFERENCES_NAME,
    USER_TEMPLATES_NAME,
    CUSTOM_ICON_LIBRARY_NAME,
    REMINDER_ACTIONS_NAME,
    SUGGESTION_WORKFLOW_STORAGE_NAME,
    FOCUS_DIAGNOSTICS_STORAGE_NAME,
    DOCKTOMATO_INBOX_STORAGE_NAME,
    EXTERNAL_PENDING_STORAGE_NAME,
    BYPASS_PENDING_STORAGE_NAME,
    OCCASIONS_STORAGE_NAME,
    STORAGE_LOCK_NAME,
    AUDIT_COALESCE_MS,
    safeUserErrorDetail as formatSafeUserErrorDetail,
    withStorageLock as runWithStorageLock,
    acquireStorageLockIfAvailable,
    registerLockAdapters,
    withDocLockAdapter,
    safeWithSyncRetry,
    isSyncLockError,
} from "./storage/store";

function safeUserErrorDetail(error: unknown): string {
    return formatSafeUserErrorDetail(error);
}

// Canonical contracts:
// EXTERNAL_PENDING_STORAGE_NAME = "checkin-external-pending"
// REMINDER_ACTIONS_NAME = "checkin-reminder-actions"

/* Canonical storage bucket contract references:
 * "checkin-view-preferences", "checkin-user-templates", "checkin-custom-icon-library",
 * "checkin-reminder-actions", "checkin-suggestion-workflow", "checkin-focus-diagnostics",
 * "checkin-docktomato-inbox", "checkin-external-pending"
 */

declare let fallbackStorageQueue: Promise<void>;

/* R-18.5（D-263 收尾）：连击里程碑阶梯——命中即触发里程碑级庆祝（其余完成保持日常轻反馈）。 */
const STREAK_MILESTONES = [7, 14, 30, 60, 100, 180, 365, 500, 1000];
/* T-1854：内核读取与网关调用的有界超时常数（客户端兜底超时，防止内核挂起或网络死锁）。 */
const DEFAULT_KERNEL_POST_TIMEOUT_MS = 10000;
const WEREAD_CLIENT_TIMEOUT_MS = 18000;
/* T-1509：重试拒绝原因 → 可读提示（双语键见 i18n）。 */
const REFUSE_TOAST_KEYS: Record<string, string> = {
    "target-gone": "set.externalPendingRefuseTarget",
    "source-disabled": "set.externalPendingRefuseSource",
    "tombstoned": "set.externalPendingRefuseTombstone",
    "unit-changed": "set.externalPendingRefuseUnit",
    "future-date": "set.externalPendingRefuseFuture",
};
type OccasionImport = import("./occasions").Occasion;
const DOCK_TYPE = "siyuan-checkin-dock";
const TAB_TYPE = "checkin";
const SUMMARY_TIMEOUT_MS = 30000;

/* 顶栏/底栏位于 .lc-checkin 滚动面板之外，无法直接继承独立主题 token。
   渲染后从已应用主题的 surface 复制自定义属性到宿主，保证窗口级 UI 与内容
   使用同一套浅色/暗色及调色板，而不污染思源全局变量。 */
const HOST_THEME_TOKEN_NAMES = [
    "--lc-checkin-accent", "--lc-checkin-accent-strong", "--lc-checkin-accent-soft", "--lc-checkin-accent-text", "--lc-checkin-accent-fill", "--lc-checkin-accent-contrast",
    "--lc-checkin-success", "--lc-checkin-success-soft", "--lc-checkin-success-text", "--lc-checkin-warning", "--lc-checkin-warning-text", "--lc-checkin-danger", "--lc-checkin-danger-text",
    "--lc-checkin-lilac", "--lc-checkin-lilac-text", "--lc-checkin-lilac-soft", "--lc-checkin-warm", "--lc-checkin-warm-soft", "--lc-checkin-warm-text",
    "--lc-checkin-bg", "--lc-checkin-surface", "--lc-checkin-surface-raised", "--lc-checkin-muted-surface", "--lc-checkin-border", "--lc-checkin-border-strong", "--lc-checkin-text", "--lc-checkin-muted",
    "--lc-checkin-deep", "--lc-checkin-deep-text", "--lc-checkin-gold", "--lc-checkin-gold-text", "--lc-checkin-shadow-sm", "--lc-checkin-shadow", "--lc-checkin-shadow-md", "--lc-checkin-shadow-lg", "--lc-checkin-focus",
    "--lc-checkin-radius-sm", "--lc-checkin-radius", "--lc-checkin-radius-lg", "--lc-checkin-motion-fast", "--lc-checkin-motion", "--lc-checkin-nav-height",
    "--lc-checkin-z-banner", "--lc-checkin-z-header", "--lc-checkin-z-nav", "--lc-checkin-z-fab", "--lc-checkin-z-popup",
    "--b3-theme-background", "--b3-theme-surface", "--b3-theme-surface-light", "--b3-border-color", "--b3-theme-on-background", "--b3-theme-on-surface-light", "--b3-theme-primary", "--b3-theme-success", "--b3-theme-warning", "--b3-theme-error",
] as const;

/* 星期名随插件语言：日序（0=日）用于编辑器勾选，一周首序用于月历表头。 */
const weekdaysFromSunday = (): string[] => [0, 1, 2, 3, 4, 5, 6].map((index) => t(`date.wd${index}`));
const calendarWeekdays = (): string[] => [1, 2, 3, 4, 5, 6, 0].map((index) => t(`date.wd${index}`));
const HISTORY_SOURCE_OPTIONS: readonly HistorySourceFilter[] = [
    "all",
    "manual",
    "tomato",
    "import",
    "api",
];

interface CheckinApi {
    name: string;
    protocol: string;
    version: number;
    capabilities: readonly CheckinCapability[];
    hasCapability: (name: unknown) => name is CheckinCapability;
    describe: () => Readonly<CheckinApiDescriptor>;
    getCapabilityInfo: () => Readonly<Record<CheckinCapability, CheckinCapabilityInfo>>;
    isReady: () => boolean;
    whenReady: () => Promise<boolean>;
    getStore: () => CheckinStore;
    getItems: () => CheckinItem[];
    getEvents: () => CheckinEvent[];
    getEventRangeSummary: (range: {startDate: string; endDateExclusive: string}, options?: EventRangeSummaryOptions) => EventRangeSummary;
    getOccasions: () => Occasion[];
    getTodayOccasions: () => VisibleOccasion[];
    completeOccasion: (id: string, occurrenceDate: string, completed: boolean) => Promise<boolean>;
    getSummaryContext: (range: SummaryRange) => ReturnType<typeof buildSummaryContext>;
    getCustomSummaryContext: (range: CustomSummaryRange) => ReturnType<typeof buildCustomSummaryContext>;
    getArchivedItems: () => CheckinItem[];
    setItemArchived: (itemId: string, archived: boolean) => Promise<boolean>;
    exportJson: () => string;
    exportCsv: () => string;
    recordEvent: (input: {itemId: string; value?: number; unit?: string; source?: CheckinEvent["source"]; note?: string; externalRef?: string}) => Promise<CheckinEvent | undefined>;
    startFocus: (itemId: string) => Promise<boolean>;
    stopFocus: () => Promise<boolean>;
    registerFocusAdapter: (adapter: FocusAdapter) => () => void;
    registerSummaryProvider: (provider: SummaryProvider) => () => void;
    summarize: (range: SummaryRange, providerId?: string) => Promise<string | undefined>;
    summarizeCustom: (range: CustomSummaryRange, providerId?: string) => Promise<string | undefined>;
    getSuggestionWorkflow: () => SuggestionWorkflowState | undefined;
    getSuggestionWorkflowSummary: () => {status: string; canApply: boolean; canUndo: boolean; consumedTokens: number; audits: number; updatedAt: string} | undefined;
    subscribe: (listener: (event: CheckinIntegrationEvent) => void) => () => void;
}

interface RecentRecord {
    eventId: string;
    itemId: string;
    message: string;
    progress: number;
    target: number;
    unit: string;
    /** R-18.5（D-263 收尾）：本次记录使连击命中里程碑阶梯（如 7/30/100/365）时的分级庆祝。 */
    milestone?: number;
    /** T-1776：回执直达所写事实——来源标注与行内事实详情按事件呈现。 */
    source?: CheckinEvent["source"];
    localDate?: string;
    lifelogSynced?: boolean;
}

interface LockManagerLike {
    request<T>(name: string, options: {mode: "exclusive"; signal?: AbortSignal}, callback: () => T | PromiseLike<T>): Promise<T>;
    /** ifAvailable 时拿不到锁会立刻 resolve(undefined)，用于拆除期不排队等待。 */
    request<T>(name: string, options: {mode: "exclusive"; ifAvailable?: boolean; signal?: AbortSignal}, callback: () => T | PromiseLike<T>): Promise<T | undefined>;
}

let options: {internalTier2?: boolean} | undefined;

export default class CheckinPlugin extends Plugin {
    private store: CheckinStore = createDefaultStore();
    private lastPersistedStore: CheckinStore = createDefaultStore();
    private lastStoreReconciledAt = 0;
    private auditEntries: StoreAuditEntry[] = [];
    private snapshotHistory: ReturnType<typeof readStoreSnapshotHistory> = [];
    private occasionStore: OccasionStore = createDefaultOccasionStore();
    private aiDraftHistory: AiDraftHistoryBucket = createEmptyAiDraftHistoryBucket();
    private userTemplates: UserTemplate[] = [];
    /* T-1349：最近使用的内置模板名（zh 名锚点），随界面偏好持久化。 */
    private recentTemplates: string[] = [];
    /* T-1346：插件界面语言设置；缺省 zh-CN，跟随思源时按宿主语言解析。 */
    private pluginLanguageSetting: PluginLanguageSetting = "zh-CN";
    private lastResolvedPluginLanguage?: "zh-CN" | "en-US";
    private customIconLibrary: string[] = [];
    /* 轨道 A 存储分级：Tier 2 异步就绪守卫与延迟加载句柄 */
    private tier2Ready = false;
    private tier2LoadingPromise?: Promise<void>;
    private tier2ScheduledTimer?: number;
    private tier2IdleId?: number;
    private dockElement?: HTMLElement;
    private tabElement?: HTMLElement;
    private quickDialog?: Dialog;
    private quickDialogElement?: HTMLElement;
    private quickDialogViewportCleanup?: () => void;
    private surfaceViewportCleanups = new Map<HTMLElement, () => void>();
    /* DL2 阶段1 样板间：各 surface 根的 lv-ui 主题通道与偏好自举清理句柄 */
    private lvThemeCleanups = new Map<HTMLElement, () => void>();
    private noticeHubCleaner?: () => void;
    private backupCleaner?: () => void;
    private vaultCleaner?: () => void;
    private restoringFromVault = false;
    private launchpadCleaner?: () => void;
    private launchpadItem?: LvLaunchpadItem;
    private topBarElement?: HTMLElement;
    private mobileEntryCleaner?: () => void;
    private autoRuleCleaner?: () => void;
    private omnisearchCleaner?: () => void;
    private aiCoachAdvice?: string;
    private aiCoachLoading = false;
    private aiCoachGuide?: string;
    private aiCoachAbortController?: AbortController;
    private aiCoachRequestId = 0;
    private todayAiPolishedSummary?: string;
    private todayAiPolishLoading = false;
    private todayAiPolishGuide?: string;
    private todayAiPolishAbortController?: AbortController;
    private todayAiPolishRequestId = 0;
    private rootAiThinkingHandles = new WeakMap<HTMLElement, Map<string, LvAiThinkingCardHandle>>();
    private rootAiThinkingMeta = new WeakMap<HTMLElement, Map<string, { host: HTMLElement; controller?: AbortController; requestId?: number }>>();
    private pollerRegistry: LvPollerRegistry = createPollerRegistry("siyuan-checkin");
    private hostThemeSignatures = new WeakMap<HTMLElement, string>();
    /* 设置页分类导航监听随宿主表面生命周期清理，避免重渲染后旧滚动回调
       继续引用已替换的 DOM。 */
    private settingsNavigationCleanups = new WeakMap<HTMLElement, () => void>();
    private inputFocusWatcherRoots = new WeakSet<HTMLElement>();
    private quickDialogFullscreen = false;
    private tabOpenPromise?: Promise<void>;
    private tabInstance?: {close: () => void};
    private isMobileFrontend = false;
    private supportsCustomTab = true;
    private todayGroupMode: TodayGroupMode = DEFAULT_VIEW_PREFERENCES.groupMode;
    /** T-1502 默认打开方式：openCheckin 命令/热键的落点。 */
    private defaultOpenMode: "quick" | "tab" = DEFAULT_VIEW_PREFERENCES.defaultOpenMode;
    private quickEntryNlp = DEFAULT_VIEW_PREFERENCES.quickEntryNlp;
    /* T-1621 compatibility mirror; quick-entry cancellations live per Today root. */
    private quickEntryCancelled = new Set<string>();
    private todaySortMode: CheckinItemSortMode = DEFAULT_VIEW_PREFERENCES.sortMode;
    private todayQuery = "";
    private pendingOnly = false;
    private completedCollapsed = DEFAULT_VIEW_PREFERENCES.completedCollapsed;
    /** Keep the Today priority reminder expanded across data-driven rerenders. */
    /* T-1621 compatibility mirror; reminder disclosure state lives per Today root. */
    private priorityReminderExpanded = false;
    private appearance: CheckinAppearance = DEFAULT_VIEW_PREFERENCES.appearance;
    private dialogSizeMode: DialogSizeMode = DEFAULT_VIEW_PREFERENCES.dialogSizeMode;
    private palette: CheckinPalette = DEFAULT_VIEW_PREFERENCES.palette;
    private heatmapTheme: HeatmapTheme = DEFAULT_VIEW_PREFERENCES.heatmapTheme;
    private avatar: string = DEFAULT_VIEW_PREFERENCES.avatar;
    private avatarImage: string | undefined = DEFAULT_VIEW_PREFERENCES.avatarImage;
    private closeAvatarEditor?: () => void;
    private dialogScale = DEFAULT_VIEW_PREFERENCES.dialogScale;
    private dialogFixedSize = {...DEFAULT_VIEW_PREFERENCES.dialogFixedSize};
    private dialogRect?: {width: number; height: number} = DEFAULT_VIEW_PREFERENCES.dialogRect;
    private dialogOffset?: {x: number; y: number} = DEFAULT_VIEW_PREFERENCES.dialogOffset;

    /* "跟随思源" must resolve against the host theme, otherwise the dark
       appearance overrides never activate (the attribute would stay "system"). */
    /* 跟随思源：优先读思源 body 的 dark 类（实时反映主题切换），再退回配置与系统偏好。 */
    private resolvedAppearance(): "light" | "dark" {
        if (this.appearance === "system") {
            const doc = typeof document !== "undefined" ? document : undefined;
            const body = doc?.body;
            const html = doc?.documentElement;
            if (body?.classList.contains("dark") || body?.classList.contains("body--dark") || html?.dataset.themeMode === "dark" || html?.classList.contains("dark")) return "dark";
            if (body?.classList.contains("light") || body?.classList.contains("body--light") || html?.dataset.themeMode === "light" || html?.classList.contains("light")) return "light";
            const hostMode = (window as unknown as {siyuan?: {config?: {appearance?: {mode?: number}}}}).siyuan?.config?.appearance?.mode;
            if (hostMode === 1) return "dark";
            if (hostMode === 0) return "light";
            return typeof window.matchMedia === "function" && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
        }
        return this.appearance;
    }

    /* Live-follow: when "跟随思源" is active and the host flips its theme,
       re-render every open surface so the palette switches instantly. */
    private startHostThemeWatcher() {
        if (this.hostThemeObserver || typeof MutationObserver === "undefined" || !document.body) return;
        let lastApplied = this.resolvedAppearance();
        let scheduled = 0;
        const apply = () => {
            scheduled = 0;
            this.hostThemeScheduledTimer = undefined;
            if (this.disposed || this.disposing || this.appearance !== "system") return;
            const next = this.resolvedAppearance();
            if (next === lastApplied) return;
            lastApplied = next;
            this.render();
        };
        this.hostThemeObserver = new MutationObserver(() => {
            if (scheduled) window.clearTimeout(scheduled);
            scheduled = window.setTimeout(apply, 50);
            this.hostThemeScheduledTimer = scheduled;
        });
        this.hostThemeObserver.observe(document.body, {attributes: true, attributeFilter: ["class", "style"]});
        if (document.documentElement) this.hostThemeObserver.observe(document.documentElement, {attributes: true, attributeFilter: ["class", "style", "data-theme-mode"]});
    }

    private stopHostThemeWatcher() {
        this.hostThemeObserver?.disconnect();
        this.hostThemeObserver = undefined;
        if (this.hostThemeScheduledTimer !== undefined) {
            window.clearTimeout(this.hostThemeScheduledTimer);
            this.hostThemeScheduledTimer = undefined;
        }
    }

    private startHostMessageOffsetWatcher() {
        if (!this.isMobileFrontend || typeof document === "undefined" || !document.documentElement || !document.body) return;
        this.hostMessageOffsetCleanup?.();
        const root = document.documentElement;
        let frame = 0;
        let settleFrames = 0;
        let appliedOffset = 0;
        let target: HTMLElement | undefined;
        let targetObserver: MutationObserver | undefined;
        const apply = () => {
            frame = 0;
            const message = target ?? document.getElementById("message") ?? undefined;
            let messageBottom = 0;
            if (message) {
                const candidates = [message, ...Array.from(message.querySelectorAll<HTMLElement>(".b3-snackbar__content, [role=alert]"))];
                for (const node of candidates) {
                    const style = window.getComputedStyle(node);
                    const rect = node.getBoundingClientRect();
                    if (style.display === "none" || style.visibility === "hidden" || Number(style.opacity || 1) === 0) continue;
                    if (rect.width <= 0 || rect.height <= 0 || rect.top > 80 || rect.bottom <= 0) continue;
                    /* Ignore a full-viewport #message shell; use visible snackbar descendants instead. */
                    if (node === message && rect.height > window.innerHeight * 0.8 && candidates.length > 1) continue;
                    messageBottom = Math.max(messageBottom, Math.ceil(rect.bottom));
                }
            }
            const headers = Array.from(document.querySelectorAll<HTMLElement>(":is(.lc-checkin-host--mobile, .lc-checkin-dialog-host--mobile) .lc-checkin--review .lc-checkin__editor-header"));
            if (headers.length === 0) {
                appliedOffset = 0;
                settleFrames = 0;
                frame = 0;
                root.style.removeProperty("--lc-checkin-host-message-offset");
                root.style.removeProperty("--lc-checkin-review-header-bottom");
                return;
            }
            const naturalTop = Math.min(...headers.map((header) => header.getBoundingClientRect().top - appliedOffset));
            const naturalBottom = Math.max(...headers.map((header) => header.getBoundingClientRect().bottom - appliedOffset));
            const availableOffset = Math.max(0, window.innerHeight - naturalBottom - 120);
            appliedOffset = messageBottom ? Math.min(Math.max(0, messageBottom + 8 - naturalTop), availableOffset) : 0;
            root.style.setProperty("--lc-checkin-host-message-offset", `${Math.ceil(appliedOffset)}px`);
            root.style.setProperty("--lc-checkin-review-header-bottom", `${Math.ceil(naturalBottom + appliedOffset)}px`);
            if (settleFrames > 0) {
                settleFrames -= 1;
                frame = window.requestAnimationFrame(apply);
            }
        };
        const schedule = () => {
            /* 性能护栏：仅在存在活动评审头部时才开启半秒追随采样，避免日常编辑正文时无谓布局回流 */
            if (!document.querySelector(":is(.lc-checkin-host--mobile, .lc-checkin-dialog-host--mobile) .lc-checkin--review .lc-checkin__editor-header")) {
                settleFrames = 0;
                return;
            }
            settleFrames = 30;
            if (frame) return;
            frame = window.requestAnimationFrame(apply);
        };
        const attachTarget = () => {
            const next = document.getElementById("message") ?? undefined;
            if (next === target) return;
            targetObserver?.disconnect();
            target = next;
            if (target && typeof MutationObserver !== "undefined") {
                targetObserver = new MutationObserver(schedule);
                targetObserver.observe(target, {attributes: true, childList: true, subtree: true});
                // 一旦命中 #message 容器，解绑顶层 body 观察器，杜绝全局 DOM 突变开销
                bodyObserver?.disconnect();
            }
            schedule();
        };
        const bodyObserver = typeof MutationObserver === "undefined" ? undefined : new MutationObserver(() => {
            attachTarget();
        });
        bodyObserver?.observe(document.body, {childList: true, subtree: false});
        window.addEventListener("resize", schedule, {passive: true});
        attachTarget();
        schedule();
        this.hostMessageOffsetCleanup = () => {
            bodyObserver?.disconnect();
            targetObserver?.disconnect();
            window.removeEventListener("resize", schedule);
            if (frame) window.cancelAnimationFrame(frame);
            root.style.removeProperty("--lc-checkin-host-message-offset");
            root.style.removeProperty("--lc-checkin-review-header-bottom");
            this.hostMessageOffsetCleanup = undefined;
        };
    }

    private stopHostMessageOffsetWatcher() {
        this.hostMessageOffsetCleanup?.();
    }
    private reducedMotion = DEFAULT_VIEW_PREFERENCES.reducedMotion;
    private hapticFeedback = DEFAULT_VIEW_PREFERENCES.hapticFeedback;
    private reminderQuietHours: ReminderQuietHours = {...DEFAULT_VIEW_PREFERENCES.reminderQuietHours};
    savedViews: Array<{id: string; name: string; scope: ViewScopeV1}> = [];
    activeSavedViewId?: string;
    private firstSuccessState: FirstSuccessState = normalizeFirstSuccessState(undefined);
    private focusTimerProvider: FocusTimerProvider = DEFAULT_VIEW_PREFERENCES.focusTimerProvider;
    /* T-114 兼容镜像：实际待恢复焦点已归 RootContext，保留该字段供旧诊断
       harness 读取最后活跃 root 的值，不再作为跨 root 的事实来源。 */
    private pendingFocusItemId?: string;
    private pendingFocusByRoot = new WeakMap<HTMLElement, string>();
    private pendingReviewRenderRoots = new WeakSet<HTMLElement>();
    private pendingArchivedRenderRoots = new WeakSet<HTMLElement>();
    private pendingEditorRenderRoots = new WeakSet<HTMLElement>();
    private pendingOccasionsRenderRoots = new WeakSet<HTMLElement>();
    private pendingSettingsRenderRoots = new WeakSet<HTMLElement>();
    private dirtyLeaveConfirmRoots = new WeakSet<HTMLElement>();
    private pendingLocalItemId?: string;
    /* 仅当变更发生在当前日时才尝试 Today 局部刷新；跨日事件必须走完整投影。 */
    private pendingLocalItemDate?: string;
    private collapsedTodayGroups = new Set<string>();
    /* Review workspaces are session state; explicit section expansion is persisted. */
    private reviewWorkspace: "overview" | "records" | "analysis" | "lifelog" | "lifeHeatmap" = "overview";
    private reviewProjectPage = 0;
    private reviewProjectOrder: "attention" | "name" = "attention";
    private reviewTrend: "weekly" | "monthly" | "daily" | "yearly" = "weekly";
    private reviewStrengthItemId = "";
    private reviewAssistantGoal: ReviewAssistantGoal = "summary";
    private reviewFoldSections = new Set<string>();
    private reviewFoldTouched = false;
    /** T-1621：新 surface 可复用的持久偏好基线，与 active root 兼容镜像分离。 */
    private initialSurfacePreferences: Pick<CheckinViewPreferences, "reviewFold" | "reviewFoldTouched" | "lastInsightsItemId"> = {
        reviewFold: [...DEFAULT_VIEW_PREFERENCES.reviewFold], reviewFoldTouched: DEFAULT_VIEW_PREFERENCES.reviewFoldTouched,
        lastInsightsItemId: DEFAULT_VIEW_PREFERENCES.lastInsightsItemId,
    };
    /* T-1217 Markdown 报告包含的区块（视图偏好持久化）。 */
    reportSections: ReportSectionToggles = {...DEFAULT_REPORT_SECTIONS};
    /* T-1343 报告来源筛选（"" = 全部来源）。 */
    reportSource = "";
    /* T-1352 日记集成（opt-in 默认关）。 */
    diaryReport = {...DEFAULT_VIEW_PREFERENCES.diaryReport};
    /* T-1884 打卡实时追加至日记 LifeLog（opt-in 默认关）。 */
    lifelogJournal = {...DEFAULT_VIEW_PREFERENCES.lifelogJournal};
    private recentLifelogBlocks = new Map<string, string>();
    private lifelogQueue: Promise<void> = Promise.resolve();
    private pendingLifelogEvents = new Map<string, {item: CheckinItem; event: CheckinEvent; cancelled: boolean}>();
    private undoneLifelogEventIds = new Set<string>();
    private mountedAliases: string[] = [];
    private unregisterRaikiriModule?: () => void;
    summaryResident = {...DEFAULT_VIEW_PREFERENCES.summaryResident};
    private summaryResidentTimer?: ReturnType<typeof setTimeout>;
    private summaryResidentPendingDate?: string;
    private preferencesGeneration = 0;
    private lastPersistedPreferences?: CheckinViewPreferences;
    private pendingPreferenceMergeBase?: CheckinViewPreferences;
    private bypassPendingLoaded = false;
    /* T-1384 思阅联动（opt-in 默认关）。 */
    sireaderIntegration = {...DEFAULT_VIEW_PREFERENCES.sireaderIntegration};
    /* T-1403 健康收件箱（opt-in 默认关）。 */
    healthInbox = {...DEFAULT_VIEW_PREFERENCES.healthInbox};
    private healthInboxTimer?: number;
    private healthInboxTickerUnsubscribe?: () => void;
    private healthInboxStartupTimers: number[] = [];
    /* T-1500 笔记推导打卡（opt-in 默认关；固定只读 SQL）。 */
    noteQuery: NoteQueryPreference = {...DEFAULT_VIEW_PREFERENCES.noteQuery};
    private noteQueryTimer?: number;
    private noteQueryTickerUnsubscribe?: () => void;
    /* T-1402 微信读书联动（official-pull，opt-in 默认关）。 */
    wereadIntegration = {...DEFAULT_VIEW_PREFERENCES.wereadIntegration};
    private wereadTimer?: number;
    private wereadTickerUnsubscribe?: () => void;
    /** 首次补拉也属于插件自有生命周期，必须和轮询一起在卸载时撤销。 */
    private wereadStartupTimer?: number;
    /* T-1457 叶归 LifeLog 联动（本地读取用户日记文档，opt-in 默认关）。 */
    yeguifIntegration = {...DEFAULT_VIEW_PREFERENCES.yeguifIntegration};
    private yeguifTimer?: number;
    private yeguifTickerUnsubscribe?: () => void;
    private sourceIngestReports: Partial<Record<DocumentSourceKey, SourceIngestReport>> = {};
    /* T-1629 / T-1852：三类文档来源的会话扫描游标与配置代际指纹。
       换绑、清除、恢复旧绑定时检测到指纹变化自动复位游标，杜绝旧游标 cross-document 漂移。 */
    private healthScanCursor = "";
    private healthScanFingerprint = "";
    private noteQueryScanCursor = "";
    private noteQueryScanFingerprint = "";
    private yeguifScanCursor = "";
    private yeguifScanFingerprint = "";
    private yeguifPendingBlockIds: string[] = [];
    /* T-1853：四类外部来源的在行请求（in-flight promise）与请求代际计数器。
       定时、启动与设置手动触发并发时复用在行 promise，防止重复发起 SQL 查询与并发写事实竞争；
       代际守卫确保旧请求的慢回执绝不覆盖更新的手动或定时报告。 */
    private healthInFlight?: Promise<void>;
    private healthGeneration = 0;
    private noteQueryInFlight?: Promise<void>;
    private noteQueryGeneration = 0;
    private wereadInFlight?: Promise<number>;
    private wereadGeneration = 0;
    private yeguifInFlight?: Promise<void>;
    private yeguifGeneration = 0;
    /* T-1684：思播与思阅会话代际计数器，停用/换绑/卸载时递增，阻断排队中的迟到片段写入。 */
    private sireaderGeneration = 0;
    private siplayerGeneration = 0;
    /* T-1659：六大外部来源统一调度、退避与省电策略矩阵状态。 */
    private sourceStates: Record<ExternalSourceKey, SourceRuntimeState> = {
        weread: createInitialSourceState("weread"),
        yeguif: createInitialSourceState("yeguif"),
        health: createInitialSourceState("health"),
        notequery: createInitialSourceState("notequery"),
        siplayer: createInitialSourceState("siplayer"),
        sireader: createInitialSourceState("sireader"),
    };
    private sourceConfigs: Record<ExternalSourceKey, SourceScheduleConfig> = {
        ...DEFAULT_SOURCE_SCHEDULE_CONFIGS,
    };
    /* T-1664：统一跨表面异步资源管理器与代际注册中心。 */
    private readonly asyncLifecycle = new AsyncLifecycleManager();
    /** 最近一次拉取结果（内存态，供设置页状态行；Key 永不出现在消息/导出里）。 */
    private wereadLastPull?: {ok: boolean; days: number; written: number; pendingRetryable?: number; error?: string; upgrade?: string; finished?: {written: number; pending: number}; notes?: {status: "settled" | "empty" | "incomplete" | "skipped"; tally: number}};
    /** T-1455：今日页输入聚焦期间被挂起的后台渲染标记。 */
    private pendingRenderAfterTyping = false;
    private patchNeedsFullRenderForItemId?: string;
    private sireaderTracker?: SireaderFocusTracker;
    /* T-1385 思播联动（实验，opt-in 默认关）。 */
    siplayerIntegration = {...DEFAULT_VIEW_PREFERENCES.siplayerIntegration};
    private siplayerTracker?: SiplayerPlaybackTracker;
    private siplayerTimer?: number;
    private siplayerTickerUnsubscribe?: () => void;
    private readonly handleSiplayerMediaChanged = () => {
        if (!this.disposed && !this.disposing && this.siplayerIntegration.enabled) {
            this.tickSiplayerSampler();
        }
    };
    private readonly handleSiplayerPlayerDestroy = () => {
        if (!this.disposed && !this.disposing && this.siplayerIntegration.enabled) {
            this.tickSiplayerSampler();
        }
    };
    /* Issue #180：思播官方 Integration API v1 播放事件 (siplayer:play/pause/ended) 即时驱动结算 */
    private readonly handleSiplayerV1Event = () => {
        if (!this.disposed && !this.disposing && this.siplayerIntegration.enabled) {
            this.tickSiplayerSampler();
        }
    };
    private readonly handleSireaderLifecycle = (event: Event) => {
        /* 支持 reader:open/focus/blur/close 及移动端 reader:mobile-open/mobile-close */
        const raw = (event as CustomEvent).type;
        const validTypes = ["reader:open", "reader:focus", "reader:blur", "reader:close", "reader:mobile-open", "reader:mobile-close"] as const;
        const matched = validTypes.find((name) => name === raw);
        if (!matched) return;
        const type = matched.replace("reader:", "") as SireaderLifecycleType;
        const bookUrl = (event as CustomEvent)?.detail?.bookUrl;
        this.ingestSireaderLifecycle(type, Date.now(), typeof bookUrl === "string" ? bookUrl : undefined);
    };
    private readonly handleSireaderApiReady = () => {
        if (!this.disposed && !this.disposing) {
            this.renderBackgroundUpdate();
        }
    };
    private summaryResidentInFlight = false;
    private journalTargetCache?: {
        key: string;
        resolvedAt: number;
        result: {docId: string; docName: string; reason?: string};
    };

    private clearJournalTargetCache(): void {
        this.journalTargetCache = undefined;
    }
    /* T-1465（D-273）问卷日记：自建模板与写入目标存独立 journal.json（不进 view-preferences，避免加载器级联）。 */
    private journalCustomTemplates: JournalTemplateDef[] = [];
    private journalIntegrationPref: JournalIntegration = normalizeJournalIntegration(undefined);
    private lastPersistedJournalTemplates: JournalTemplateDef[] = [];
    private lastPersistedJournalIntegration: JournalIntegration = normalizeJournalIntegration(undefined);
    private journalNotebooks: ReadonlyArray<{id: string; name: string}> = [];
    private journalDrafts = new Map<string, string[]>();
    private journalPending = new Set<string>();
    private settingsDrafts = new Map<string, string>();
    /** T-1521 各草稿字段的已保存基线（bind 时捕获；变更清单据此对比）。 */
    private settingsSavedBaselines = new Map<string, string>();
    /* T-1557 文档目标卡摘要会话缓存（docId→名称/路径；null=查询失败退回 ID）。只读投影，绝不持久化。 */
    private targetSummaries = new Map<string, {name?: string; hpath?: string} | null>();
    /* T-1559 集中体检最近一次完成时间（会话态，bind 头部展示）。 */
    private lastBindingCheckAt?: string;
    /* T-1570 已应用模板标示（会话态；项目落盘后清除）。 */
    private appliedTemplateNote?: string;
    private readonly summaryResidentWritten = new Set<string>();
    /* T-1359 智能体项目草案（预览→编辑器检查→手动保存；不经建议工作流写 store）。 */
    private projectDrafts: ProjectDraft[] = [];
    private pendingProjectDraft?: ProjectDraft;

    pendingProjectDraftForRoot(root: HTMLElement): ProjectDraft | undefined {
        return this.editorStateForRoot(root).pendingProjectDraft;
    }

    clearPendingProjectDraft(root?: HTMLElement): void {
        if (root) {
            this.setEditorStateForRoot(root, {pendingProjectDraft: undefined});
            return;
        }
        this.pendingProjectDraft = undefined;
        for (const surface of this.roots()) this.editorStateForRoot(surface).pendingProjectDraft = undefined;
        this.editorCompatibilitySnapshot = this.createEditorRootContext();
    }

    openProjectDraftEditor(draft: ProjectDraft, root?: HTMLElement): void {
        if (root) {
            this.setPageForRoot("editor", root);
            this.setEditorStateForRoot(root, {
                editingId: undefined,
                editingFingerprint: undefined,
                editorReturnPage: "review",
                appliedTemplateNote: undefined,
                pendingProjectDraft: draft,
                templateImportSession: undefined,
                submitting: false,
                draft: undefined,
            }, true);
            this.render(root);
            return;
        }
        /* 旧无 root 入口保留全局语义；生产页面入口必须传入所属 root。 */
        this.pendingProjectDraft = draft;
        this.editingId = undefined;
        this.setPageForRoot("editor");
        this.setEditorStateForRoot(undefined, {
            editingId: undefined,
            editingFingerprint: undefined,
            editorReturnPage: "review",
            appliedTemplateNote: undefined,
            pendingProjectDraft: draft,
            templateImportSession: undefined,
            submitting: false,
            draft: undefined,
        }, true);
        this.render();
    }
    /* T-1361 会话诊断（环形容量 20，内存态不落盘；导出经设置页）。 */
    private diagnostics: CheckinDiagnostic[] = [];
    private lastInitError?: string;

    recordDiagnostic(code: CheckinDiagnosticCode, detail?: string): void {
        const sanitized = detail ? sanitizeDiagnosticDetail(detail) : undefined;
        detail = sanitized;
        this.diagnostics = appendDiagnostic(this.diagnostics, {code, at: new Date().toISOString(), ...(detail ? {detail} : {})});
    }

    /** T-1648：文件导入失败统一进入事实台账；只保存有限类别，不携带原始错误文本。 */
    private recordImportFailure(source: "csv-import" | "loop-import" | "obsidian-import", phase: "parse" | "persist"): void {
        const failureKind = `${source}-${phase}`;
        this.auditEntries = appendStoreAudit(this.auditEntries, {type: "migration", at: new Date().toISOString(), details: {status: "rejected", source, failureKind}});
        this.recordDiagnostic(phase === "persist" ? "save-failed" : "migration-rejected", failureKind);
        void this.persistAuditBestEffort();
    }

    /** T-1648：恢复点历史导入沿用 restore 审计类型，阶段只暴露有限事实。 */
    private recordSnapshotImportFailure(phase: "parse" | "persist"): void {
        const failureKind = `snapshot-import-${phase}`;
        this.auditEntries = appendStoreAudit(this.auditEntries, {type: "restore", at: new Date().toISOString(), details: {status: "rejected", source: "snapshot-import", failureKind}});
        this.recordDiagnostic(phase === "persist" ? "save-failed" : "migration-rejected", failureKind);
        void this.persistAuditBestEffort();
    }

    /** T-1648：读取恢复点失败属于 load-failed；不把宿主读取故障误标成迁移拒绝。 */
    private recordSnapshotRestoreLoadFailure(): void {
        this.auditEntries = appendStoreAudit(this.auditEntries, {type: "restore", at: new Date().toISOString(), details: {status: "rejected", source: "local-snapshot", failureKind: "snapshot-load-failed"}});
        this.recordDiagnostic("load-failed", "snapshot-load-failed");
        void this.persistAuditBestEffort();
    }

    getDiagnostics(): readonly CheckinDiagnostic[] {
        return normalizeDiagnostics(this.diagnostics);
    }

    /* T-1361：最新诊断的本地化标签（含恢复提示）；无诊断返回空串。 */
    private latestDiagnosticText(): string {
        const latest = this.diagnostics[this.diagnostics.length - 1];
        if (!latest) return "";
        const info = CHECKIN_DIAGNOSTIC_INFO[latest.code];
        /* 机器细节只在诊断预览/API 中保留；设置摘要只呈现本地化原因和下一步，
           避免把 snapshot-export-save-failed、宿主异常文本等内部码直接露给用户。 */
        return `${t(info.labelKey)} · ${t(info.recoveryKey)}`;
    }
    /* T-1231 笔记锚点：回写连续失败的锚点（内存挂起标志，重载后重置重试）。 */
    private suspendedAnchors = new Set<string>();
    /* T-1234/T-1236 渲染块监听器清理。 */
    private renderBlocksUnsubscribers: Array<() => void> = [];
    private renderBlockObservers = new Map<HTMLElement, () => void>();
    /* 思源的 #message 是插件外部的 fixed 提示层；移动端回顾工具栏按
       实际几何位置避让，不能写死某个 WebView 的提示高度。 */
    private hostMessageOffsetCleanup?: () => void;

    private handleProtyleLoaded = (event: {detail: {protyle: IProtyle}}) => {
        this.observeRenderBlocks(event.detail.protyle);
    };

    private handleRenderBlocksRefresh = () => {
        this.refreshAllRenderBlocks();
    };

    private handleProtyleTaskCheckboxClick = (event: MouseEvent) => {
        const target = event.target as HTMLElement | null;
        if (!target) return;
        const taskAction = target.closest(".protyle-action--task") as HTMLElement | null;
        if (!taskAction) return;
        const listItem = taskAction.closest('[data-type="NodeListItem"]') as HTMLElement | null;
        if (!listItem) return;

        const customAttrs: Record<string, string> = {};
        for (const attr of Array.from(listItem.attributes)) {
            if (attr.name.startsWith("custom-") || attr.name.startsWith("data-custom-")) {
                const key = attr.name.replace(/^data-/, "");
                customAttrs[key] = attr.value;
            }
        }
        const text = listItem.textContent || "";
        const isDoneBeforeClick = taskAction.classList.contains("protyle-action--task--done") || listItem.classList.contains("protyle-task--done");
        const nextChecked = !isDoneBeforeClick;

        const parsed = parseProtyleCheckboxMutation({
            text,
            checked: nextChecked,
            customAttrs,
        }, dateKey(currentCalendarDate()));

        if (!parsed) return;

        const item = getItemById(this.store, parsed.itemId);
        if (!item || item.archived) return;

        const moment: ActionMoment = {
            occurredAt: new Date().toISOString(),
            localDate: parsed.date || dateKey(currentCalendarDate()),
        };
        const actionDate = calendarDateFromKey(moment.localDate);
        const fingerprint = this.revisionFingerprint(item, actionDate);
        void this.enqueueMutation(() => {
            const currentItem = getItemById(this.store, parsed.itemId);
            if (!currentItem || currentItem.archived) return Promise.resolve(false);
            const dayEvents = getEventsForDay(this.store, currentItem.id, actionDate);
            return this.toggleItem(parsed.itemId, moment, parsed.checked, fingerprint, dayEvents);
        }).then((ok) => {
            if (!ok) return;
            const currentName = getItemById(this.store, parsed.itemId)?.name || item.name;
            lvNotify.capsule({
                source: "小驴打卡",
                message: `${currentName}：已${parsed.checked ? "完成打卡" : "撤销打卡"}`,
            });
            this.renderBackgroundUpdate();
        }).catch(() => undefined);
    };

    private renderBlockDeps() {
        return {
            getStore: () => this.store,
            getNow: () => currentCalendarDate(),
            onJumpDate: (date: string) => this.jumpToHistoryDate(date, this.primaryRoot()),
            onJumpToday: () => this.showToday(this.primaryRoot()),
            /* T-1351：汇总行 → 项目洞察；锚点行 → 打开锚点文档（内核 rootID，经 openTab）。 */
            onJumpItem: (itemId: string) => this.jumpToItemInsights(itemId),
            onJumpItemAnchor: (blockId: string, isSourceCurrent?: () => boolean) => void this.jumpToItemAnchorDoc(blockId, isSourceCurrent),
            onAnchorContextMenu: (blockId: string, event: MouseEvent) => void this.handleAnchorContextMenu(blockId, event),
            onBlockTodayRecord: (itemId: string, amount?: number) => this.recordBlockToday(itemId, amount),
            isActive: () => !this.disposed && !this.disposing && this.acceptingOperations,
            getAnchorIndex: () => new Map(this.anchorDocCache),
            resolveAnchorDocs: (blockIds: string[]) => this.resolveAnchorDocsForRender(blockIds),
        };
    }

    /* T-21219：渲染块锚点行上下文菜单弹出思源官方原生文档树菜单 */
    private async handleAnchorContextMenu(blockId: string, event: MouseEvent): Promise<void> {
        if (!blockId || this.disposed || this.disposing || !this.acceptingOperations) return;
        let entry = this.anchorDocCache.get(blockId);
        if (!entry) {
            const fresh = await resolveAnchorBlock((url, payload) => this.kernelPost(url, payload), blockId);
            if (fresh.ok && fresh.rootID && fresh.notebook) {
                entry = {doc: fresh.rootID, notebook: fresh.notebook};
                this.anchorDocCache.set(blockId, entry);
            }
        }
        if (entry?.notebook && entry?.doc) {
            event.preventDefault();
            event.stopPropagation();
            await showDocTreeNativeMenu({
                notebookId: entry.notebook,
                docId: entry.doc,
                position: {x: event.clientX, y: event.clientY},
            });
        }
    }

    /* T-1351：渲染块项目行跳回顾页洞察。渲染块只有 dock 一个消费者：目标按 dock→页签 回落。 */
    private jumpToItemInsights(itemId: string) {
        const item = getActiveItemById(this.store, itemId);
        if (!item) return;
        /* 渲染块位于思源文档 DOM，不属于插件 surface；优先把动作交给
           当前仍连接的 active root，避免一次文档点击把 dock/tab/quick 三个
           surface 一起切到洞察页。无 active root 时保留旧的全局兼容入口。 */
        const root = (this.activeRoot && this.isSurfaceRoot(this.activeRoot) ? this.activeRoot : undefined)
            || this.roots().find((surface) => this.isSurfaceRoot(surface));
        if (root) {
            /* Reuse the normal navigation lifecycle so a stale editor draft or
               in-flight review summary is cleared for this root only. */
            this.showInsights(item, root);
            return;
        }
        this.showInsights(item, this.primaryRoot());
    }

    /* T-1352：构建当前周期报告（与回顾页导出口径一致：来源筛选 + 区块开关 + 偏差/基线）。 */
    private buildCurrentReportMarkdown(): string {
        const sourceOptions = this.reportSource ? {source: this.reportSource as CheckinEvent["source"]} : undefined;
        /* T-1425 · R-A8：报告显式回显统计范围——来源/过滤器/缺失条件/截断，不静默改变口径。 */
        const scopeNormalization = normalizeViewScope({version: 1, range: {kind: "all"}, itemIds: [], groups: [], sources: this.reportSource ? [this.reportSource] : [], status: "all"});
        const scopeResolution = resolveViewScope(scopeNormalization.scope, {
            today: dateKey(new Date()),
            knownItemIds: this.store.items.map((item) => item.id),
            knownGroups: [...new Set(this.store.items.map((item) => item.group || "").filter(Boolean))],
            /* 来源校验表与回顾页过滤器同口径（T-1457 补 yeguif）。 */
            knownSources: ["manual", "tomato", "api", "import", "sireader", "siplayer", "weread", "yeguif"],
        });
        const viewScope = describeViewScope(scopeNormalization.scope, scopeResolution);
        const summary = this.summaryCustomRange ? buildCustomSummaryContext(this.store, this.summaryCustomRange, undefined, sourceOptions) : buildSummaryContext(this.store, this.summaryRange, undefined, sourceOptions);
        const titleKey = this.summaryCustomRange ? "report.titleCustom" : this.summaryRange === "day" ? "report.titleDay" : this.summaryRange === "month" ? "report.titleMonth" : this.summaryRange === "week" ? "report.titleWeek" : "report.titleCustom";
        const title = t("report.titleWithRange", {label: t(titleKey), start: summary.startDate, end: summary.endDate});
        let comparison;
        if (this.reportSections.baseline || this.reportSections.deviations) {
            const previous = getPreviousReviewRange({startDate: summary.startDate, endDate: summary.endDate});
            comparison = previous ? buildReviewComparison(summary, sourceOptions ? buildCustomSummaryContext(this.store, previous, undefined, sourceOptions) : buildCustomSummaryContext(this.store, previous)) : undefined;
        }
        /* T-1433 · R-20.2：跳过原因分布——区间内跳过事件的既有备注词元聚合（只读，不影响事实）。 */
        const summaryEndNext = calendarDateFromKey(summary.endDate);
        summaryEndNext.setDate(summaryEndNext.getDate() + 1);
        const skipSlices = getEventsInDateRange(this.store, summary.startDate, dateKey(summaryEndNext))
            .filter((event) => isSkipEvent(event) && typeof event.note === "string" && event.note.trim())
            .map((event) => ({note: event.note, localDate: event.localDate}));
        const contextAggregation = aggregateSkipContext(skipSlices);
        /* T-1452 · R-20.2：情境词元×星期交叉——同一份切片的第二种读法。 */
        const contextWeekdayPatterns = crossTabulateContextWeekdays(skipSlices);
        /* T-1436 · R-20.3：失速项目排名——观察最近 30 天，事实经 model 单一实现枚举。 */
        const today = dateKey(new Date());
        const stalledFacts: Array<{itemId: string; name: string; dueOpportunities: number; missedCount: number; lastMissedDate?: string; windowStartDate?: string}> = [];
        const missedWeekdaySlices: string[] = [];
        const missedSlotSlices: Array<{localDate: string; timeSlot: string}> = [];
        for (const item of this.store.items) {
            if (item.archived || item.direction === "atMost") continue;
            if (getItemRevisionForDate(item, new Date()).schedule.type === "quota") continue;
        let due = 0;
        let missed = 0;
        let lastMissedDate: string | undefined;
        let windowStartDate: string | undefined;
        for (let offset = 0; offset < 30; offset += 1) {
            const day = addDays(today, -offset);
            if (!day || day < item.createdDate) break;
            const asOfDay = new Date(day + "T12:00:00");
            if (!isItemAvailableOnDate(item, asOfDay) || !isScheduledToday(item, asOfDay)) continue;
            if (getSkipDatesForItem(this.store, item.id).has(day)) continue;
            due += 1;
            windowStartDate = day;
            if (!isComplete(this.store, item, asOfDay)) {
                missed += 1;
                missedWeekdaySlices.push(day);
                missedSlotSlices.push({localDate: day, timeSlot: item.timeSlot || "any"});
                if (lastMissedDate === undefined) lastMissedDate = day;
            }
        }
        if (missed > 0) stalledFacts.push({itemId: item.id, name: item.name, dueOpportunities: due, missedCount: missed, lastMissedDate, windowStartDate});
        }
        const stalledItems = rankStalledItems(stalledFacts, 5);
        const missedByWeekday = aggregateMissedWeekdays(missedWeekdaySlices);
        const missedByTimeSlot = aggregateMissedTimeSlots(missedSlotSlices).map((entry) => ({label: t(TIME_SLOT_LABELS[entry.timeSlot as keyof typeof TIME_SLOT_LABELS] || entry.timeSlot), count: entry.count}));
        /* T-1450 · R-20.3 第三卡：目标负荷解读——「目标是否过高」（样本门槛下的推断）。 */
        const targetLoad = interpretTargetLoad(stalledFacts, 5);
        /* R-17.1 · R-A17：相关性洞察事实——最近 30 天逐日完成率序列，纪律在纯模块内。 */
        const correlationInsights = this.buildCorrelationInsightsForReport();
        return buildWeeklyReportMarkdown(summary, title, this.reportSections, comparison, {...sourceOptions, viewScope, contextAggregation, contextWeekdayPatterns, stalledItems, missedByWeekday, missedByTimeSlot, targetLoad, correlationInsights});
    }

    /** R-17.1 · R-A17：最近 30 天逐日完成率序列（value/target 0..1，仅排期日），配对纪律在纯模块。 */
    private buildCorrelationInsightsForReport(): CorrelationInsight[] {
        const today = dateKey(new Date());
        const dates: string[] = [];
        for (let offset = 29; offset >= 0; offset -= 1) {
            const day = addDays(today, -offset);
            if (day) dates.push(day);
        }
        const seriesList: CorrelationItemSeries[] = [];
        for (const item of this.store.items) {
            if (item.archived || item.direction === "atMost") continue;
            const revision = getItemRevisionForDate(item, new Date());
            if (revision.schedule.type === "quota") continue;
            const target = revision.target > 0 ? revision.target : 1;
            const skipDates = getSkipDatesForItem(this.store, item.id);
            const days: Array<{date: string; scheduled: boolean; ratio: number}> = [];
            for (const day of dates) {
                if (day < item.createdDate) continue;
                const asOfDay = new Date(day + "T12:00:00");
                if (!isItemAvailableOnDate(item, asOfDay) || !isScheduledToday(item, asOfDay) || skipDates.has(day)) continue;
                days.push({date: day, scheduled: true, ratio: Math.max(0, Math.min(1, getProgress(this.store, item, asOfDay) / target))});
            }
            if (days.length) seriesList.push({id: item.id, name: item.name, days});
        }
        return computeCorrelationInsights(seriesList, {limit: 3});
    }

    /* T-1352：手动把本期报告写入用户绑定的日记文档（opt-in；复用锚点通道的有界重试与审计）。
       T-1995 零配置目标：未绑定文档时自动落到今日日记（resolveJournalTarget 的 daily 目标），
       「写入本期报告」开箱即用；显式绑定仍然优先。 */
    async writeDiaryReport(): Promise<void> {
        /* T-1552：日记报告是纯手动动作——启用开关是假门槛（不存在自动路径），已移除；
           写入仅由目标 docId 闸。存储字段 diaryReport.enabled 原样保留不迁移（旧值无害）。 */
        const isDailyFallback = !this.diaryReport.docId;
        let docId = this.diaryReport.docId;
        if (!docId) {
            const fallback = await this.resolveJournalTarget();
            docId = fallback.docId;
            if (!docId) {
                showMessage(t("msg.diaryNotBound"));
                return;
            }
        }
        const markdown = `${this.buildCurrentReportMarkdown()}\n`;
        const todayKey = dateKey(currentCalendarDate());
        const result = isDailyFallback
            ? await withBoundedRetry(
                () => this.appendToDailyDiaryZone(docId, markdown, {
                    type: "打卡报告",
                    module: "checkin-report",
                    eventId: `report-${todayKey}`,
                    date: todayKey,
                }),
                {attempts: 2, retryDelayMs: 1500, onRetryWait: (ms) => new Promise((resolve) => window.setTimeout(resolve, ms))},
            )
            : await withBoundedRetry(
                () => appendAnchorNote((url, payload) => this.kernelPost(url, payload), docId, markdown),
                {attempts: 2, retryDelayMs: 1500, onRetryWait: (ms) => new Promise((resolve) => window.setTimeout(resolve, ms))},
            );
        this.auditEntries = appendStoreAudit(this.auditEntries, {type: "anchor", at: new Date().toISOString(), details: {channel: "diary-report", docId, ok: result.ok, reason: result.reason || ""}});
        this.scheduleAuditPersist();
        showMessage(result.ok ? t("msg.diaryWritten") : t("msg.diaryWriteFailed", {reason: safeUserErrorDetail(result.reason) || t("common.unknownError")}));
    }

    /* T-1548：输出内容预览——写入前零写入地生成将追加的 Markdown（与写入同一构建路径）。 */
    private previewOutputMarkdown(channel: "diary" | "summary" | "lifelog"): string | undefined {
        if (channel === "diary") {
            const raw = `${this.buildCurrentReportMarkdown()}\n`;
            return !this.diaryReport.docId ? formatReportForDiaryZone(raw) : raw;
        }
        if (channel === "summary") return this.buildSummaryResidentMarkdown(dateKey(currentCalendarDate()));
        const nowDate = currentCalendarDate();
        const todayKey = dateKey(nowDate);
        const tomorrowKey = dateKey(new Date(nowDate.getFullYear(), nowDate.getMonth(), nowDate.getDate() + 1));
        const todayEvents = getEventsInDateRange(this.store, todayKey, tomorrowKey)
            .filter((e) => this.lifelogJournal.includeSkip || e.kind !== "skip")
            .sort((a, b) => a.occurredAt.localeCompare(b.occurredAt));
        const itemNames = new Map(this.store.items.map((i) => [i.id, i.name]));
        return previewTodayLifelogMarkdown(todayEvents, itemNames, this.lifelogJournal.sectionHeader);
    }

    /* T-1353 摘要驻留：每日首次打卡后旁路追加当天汇总单行（T-1995 起默认开）。
       T-1995 零配置目标：未绑定文档时自动落到今日日记；幂等：写入前按 文档+日期+标记
       查询既有行，命中即跳过；失败有界重试后只进审计，不提示不回滚（旁路纪律同锚点回写）。 */
    private async writeSummaryResidentForDate(localDate: string, options?: {immediate?: boolean}): Promise<{ok: boolean; duplicate: boolean; reason?: string}> {
        if (!this.summaryResident.enabled || this.disposed || this.disposing || !this.acceptingOperations) return {ok: false, duplicate: false};
        // 自动旁路触发（即非设置页手动点击）：走防抖聚合队列，0ms 秒级解耦，杜绝多重 IO 阻塞
        if (!options?.immediate) {
            this.scheduleSummaryResident(localDate);
            return {ok: true, duplicate: false};
        }
        return this.executeSummaryResidentWrite(localDate);
    }

    private scheduleSummaryResident(localDate: string, delayMs = 600): void {
        if (!this.summaryResident.enabled || this.disposed || this.disposing || !this.acceptingOperations) return;
        const targetDocId = this.summaryResident.docId || this.journalTargetCache?.result?.docId;
        if (targetDocId && this.summaryResidentWritten.has(`${targetDocId}:${localDate}`)) {
            return;
        }
        this.summaryResidentPendingDate = localDate;
        if (this.summaryResidentTimer !== undefined) {
            clearTimeout(this.summaryResidentTimer);
        }
        this.summaryResidentTimer = setTimeout(() => {
            this.summaryResidentTimer = undefined;
            const targetDate = this.summaryResidentPendingDate || localDate;
            this.summaryResidentPendingDate = undefined;
            void this.executeSummaryResidentWrite(targetDate);
        }, delayMs);
    }

    private async executeSummaryResidentWrite(localDate: string): Promise<{ok: boolean; duplicate: boolean; reason?: string}> {
        if (!this.summaryResident.enabled || this.disposed || this.disposing || !this.acceptingOperations) return {ok: false, duplicate: false};
        const isDailyFallback = !this.summaryResident.docId;
        let docId = this.summaryResident.docId;
        if (!docId) {
            const fallback = await this.resolveJournalTarget(this.journalIntegrationPref, true, localDate);
            docId = fallback.docId;
            if (!docId) return {ok: false, duplicate: false, reason: "no-target"};
        }
        const writeKey = `${docId}:${localDate}`;
        if (this.summaryResidentInFlight || this.summaryResidentWritten.has(writeKey)) return {ok: false, duplicate: false, reason: "busy"};
        this.summaryResidentInFlight = true;
        try {
            const cacheHolder = this as unknown as {
                _diaryZonePendingBlocks?: Map<string, {blockId?: string; beforeIds?: Set<string>; ambiguousCommit: boolean; targetNorm: string}>;
            };
            const hasPendingAttrs = Boolean(cacheHolder._diaryZonePendingBlocks?.has(`${docId}::summary-${localDate}`));
            const existing = await this.kernelPost("/api/query/sql", {stmt: buildSummaryDuplicateQuery(docId, localDate)}).catch(() => undefined);
            if (!existing || existing.code !== 0 || !Array.isArray((existing as {data?: unknown}).data)) {
                return {ok: false, duplicate: false, reason: "summary-lookup-failed"};
            }
            if (!hasPendingAttrs && extractSummaryRows(existing).length > 0) {
                this.summaryResidentWritten.add(writeKey);
                return {ok: true, duplicate: true};
            }
            const markdown = this.buildSummaryResidentMarkdown(localDate);
            const result = await withBoundedRetry(
                isDailyFallback
                    ? () => this.appendToDailyDiaryZone(docId, markdown, {
                        type: "打卡汇总",
                        module: "checkin-summary",
                        eventId: `summary-${localDate}`,
                        date: localDate,
                    })
                    : () => appendAnchorNote((url, payload) => this.kernelPost(url, payload), docId, markdown),
                {attempts: 2, retryDelayMs: 1500, onRetryWait: (ms) => new Promise((resolve) => window.setTimeout(resolve, ms))},
            );
            this.auditEntries = appendStoreAudit(this.auditEntries, {type: "anchor", at: new Date().toISOString(), details: {channel: "summary-resident", docId, date: localDate, ok: result.ok, reason: result.reason || ""}});
            this.scheduleAuditPersist();
            if (result.ok) this.summaryResidentWritten.add(writeKey);
            return {ok: result.ok, duplicate: false, reason: result.ok ? undefined : (safeUserErrorDetail(result.reason) || t("common.unknownError"))};
        } finally {
            this.summaryResidentInFlight = false;
        }
    }

    /* T-1548：驻留单行与「预览内容」共用同一构建路径（写入什么就预览什么，零分歧）。 */
    private buildSummaryResidentMarkdown(localDate: string): string {
        const dayStart = calendarDateFromKey(localDate);
        const dayEnd = new Date(dayStart.getFullYear(), dayStart.getMonth(), dayStart.getDate() + 1);
        const summary = buildSummaryContext(this.store, "day", dayStart);
        const sourceCounts = new Map<string, number>();
        for (const dayEvent of getEventsInDateRange(this.store, localDate, dateKey(dayEnd))) {
            sourceCounts.set(dayEvent.source, (sourceCounts.get(dayEvent.source) || 0) + 1);
        }
        const sources = (["manual", "tomato", "api", "import", "sireader", "siplayer", "weread", "yeguif"] as const)
            .filter((key) => (sourceCounts.get(key) || 0) > 0)
            .map((key) => ({label: t(`source.${key}`), count: sourceCounts.get(key) || 0}));
        return `${buildDailySummaryLine({
            date: localDate,
            completed: summary.completedItems,
            scheduled: summary.scheduledItems,
            recordsText: t("summary.residentRecords", {n: summary.totalEvents}),
            sources,
        })}\n`;
    }

    private restoreBypassPendingState(raw: unknown): void {
        this.bypassPendingLoaded = true;
        if (!raw || typeof raw !== "object") return;
        const payload = raw as {
            diaryZonePending?: Array<[string, {blockId?: string; beforeIds?: string[]; ambiguousCommit?: boolean; targetNorm?: string}]>;
            summaryResidentPendingDate?: unknown;
            pendingLifelogEvents?: Array<{item?: CheckinItem; event?: CheckinEvent}>;
        };
        const cacheHolder = this as unknown as {
            _diaryZonePendingBlocks?: Map<string, {blockId?: string; beforeIds?: Set<string>; ambiguousCommit: boolean; targetNorm: string}>;
        };
        if (Array.isArray(payload.diaryZonePending) && payload.diaryZonePending.length > 0) {
            const map = cacheHolder._diaryZonePendingBlocks || (cacheHolder._diaryZonePendingBlocks = new Map());
            for (const row of payload.diaryZonePending.slice(0, 100)) {
                if (!Array.isArray(row) || typeof row[0] !== "string" || !row[1] || typeof row[1] !== "object") continue;
                const entry = row[1];
                if (!map.has(row[0])) {
                    map.set(row[0], {
                        blockId: typeof entry.blockId === "string" ? entry.blockId : undefined,
                        beforeIds: Array.isArray(entry.beforeIds) ? new Set(entry.beforeIds.filter((id): id is string => typeof id === "string")) : undefined,
                        ambiguousCommit: entry.ambiguousCommit === true,
                        targetNorm: typeof entry.targetNorm === "string" ? entry.targetNorm : "",
                    });
                }
            }
        }
        if (typeof payload.summaryResidentPendingDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(payload.summaryResidentPendingDate) && !this.summaryResidentPendingDate) {
            this.summaryResidentPendingDate = payload.summaryResidentPendingDate;
        }
        if (Array.isArray(payload.pendingLifelogEvents)) {
            for (const row of payload.pendingLifelogEvents.slice(0, 100)) {
                if (!row?.item?.id || !row?.event?.id) continue;
                if (!this.pendingLifelogEvents.has(row.event.id) && !this.undoneLifelogEventIds.has(row.event.id)) {
                    this.pendingLifelogEvents.set(row.event.id, {item: row.item, event: row.event, cancelled: false});
                }
            }
        }
    }

    private async persistBypassPendingState(): Promise<void> {
        if (!this.storageReady || typeof this.saveData !== "function") return;
        const cacheHolder = this as unknown as {
            _diaryZonePendingBlocks?: Map<string, {blockId?: string; beforeIds?: Set<string>; ambiguousCommit: boolean; targetNorm: string}>;
        };
        const diaryZonePending = [...(cacheHolder._diaryZonePendingBlocks?.entries() || [])].slice(0, 100).map(([key, val]) => [
            key,
            {
                ...(val.blockId ? {blockId: val.blockId} : {}),
                ...(val.beforeIds?.size ? {beforeIds: [...val.beforeIds].slice(0, 200)} : {}),
                ambiguousCommit: val.ambiguousCommit === true,
                targetNorm: val.targetNorm || "",
            },
        ]);
        const pendingLifelogEvents = [...this.pendingLifelogEvents.values()]
            .filter((entry) => !entry.cancelled && !this.undoneLifelogEventIds.has(entry.event.id))
            .slice(0, 100)
            .map((entry) => ({item: entry.item, event: entry.event}));
        const pendingSummaryDate = this.summaryResidentPendingDate;
        const payload = {
            version: 1,
            diaryZonePending,
            ...(pendingSummaryDate ? {summaryResidentPendingDate: pendingSummaryDate} : {}),
            pendingLifelogEvents,
        };
        try {
            await this.saveData(BYPASS_PENDING_STORAGE_NAME, payload);
        } catch {
            // 旁路 pending 落盘尽力而为，不打断主流程
        }
    }

    private async replayBypassPendingWrites(): Promise<void> {
        if (this.disposed || this.disposing || !this.acceptingOperations || !this.bypassPendingLoaded) return;
        const pendingSummaryDate = this.summaryResidentPendingDate;
        if (pendingSummaryDate && this.summaryResident.enabled) {
            this.summaryResidentPendingDate = undefined;
            await this.executeSummaryResidentWrite(pendingSummaryDate).catch(() => undefined);
        }
        const lifelogEntries = [...this.pendingLifelogEvents.values()].filter((e) => !e.cancelled);
        for (const entry of lifelogEntries) {
            if (this.disposed || this.disposing || !this.acceptingOperations) break;
            if (this.undoneLifelogEventIds.has(entry.event.id)) {
                this.pendingLifelogEvents.delete(entry.event.id);
                continue;
            }
            const liveItem = getItemById(this.store, entry.item.id) || entry.item;
            const liveEvent = getEventById(this.store, entry.event.id);
            if (!liveEvent) {
                this.pendingLifelogEvents.delete(entry.event.id);
                continue;
            }
            this.lifelogQueue = this.lifelogQueue.then(async () => {
                if (entry.cancelled || this.undoneLifelogEventIds.has(liveEvent.id) || this.disposed || this.disposing) {
                    this.pendingLifelogEvents.delete(liveEvent.id);
                    return;
                }
                try {
                    await this.executeLifelogAppend(liveItem, liveEvent);
                } finally {
                    this.pendingLifelogEvents.delete(liveEvent.id);
                }
            }).catch(() => undefined);
        }
        await this.lifelogQueue.catch(() => undefined);
        await this.persistBypassPendingState();
    }

    private async drainSummaryResidentBeforeUnload(deadline: ReturnType<typeof createTeardownDeadline>): Promise<void> {
        if (this.summaryResidentTimer === undefined) return;
        clearTimeout(this.summaryResidentTimer);
        this.summaryResidentTimer = undefined;
        const pendingSummaryDate = this.summaryResidentPendingDate;
        if (pendingSummaryDate && this.summaryResident.enabled) {
            this.summaryResidentPendingDate = undefined;
            await waitWithinDeadline(this.executeSummaryResidentWrite(pendingSummaryDate).catch(() => undefined), deadline);
        }
    }

    /* ===== T-1465（D-273）问卷式日记打卡 =====
       事实层先行：recordEvent 落盘（note 只带截断摘要）；文档写入为尽力而为旁路，
       失败不回滚打卡（审计 + toast 提示），同 summary-resident 纪律。
       幂等：目标文档内按结构化标记定位插件自写块，命中即更新（绝不改写用户内容）。 */

    private resolveJournalTemplateById(templateId: string): ResolvedJournalTemplate | undefined {
        const def = JOURNAL_BUILTIN_TEMPLATES.find((entry) => entry.id === templateId)
            || this.journalCustomTemplates.find((entry) => entry.id === templateId);
        return def ? resolveJournalTemplate(def, t) : undefined;
    }

    /** 编辑器绑定下拉的可选项：内置 5 预设 + 自建（均已解析本地化）。 */
    private resolvedJournalTemplateList(): ResolvedJournalTemplate[] {
        return [...JOURNAL_BUILTIN_TEMPLATES, ...this.journalCustomTemplates]
            .map((def) => resolveJournalTemplate(def, t))
            .filter((entry): entry is ResolvedJournalTemplate => Boolean(entry));
    }

    private async saveJournalData(): Promise<void> {
        await this.ensureTier2Loaded();
        await this.withStorageLock(async () => {
            const previousTemplates = this.journalCustomTemplates;
            const previousIntegration = this.journalIntegrationPref;
            const previousPersistedTemplates = this.lastPersistedJournalTemplates;
            const previousPersistedIntegration = this.lastPersistedJournalIntegration;
            const stored = await this.loadData(JOURNAL_DATA_NAME);
            const payload = stored && typeof stored === "object" ? stored as {templates?: unknown; integration?: unknown} : {};
            const remoteTemplates = normalizeCustomJournalTemplates(payload.templates);
            const remoteIntegration = normalizeJournalIntegration(payload.integration);
            const localTemplatesChanged = JSON.stringify(this.journalCustomTemplates) !== JSON.stringify(this.lastPersistedJournalTemplates);
            const localIntegrationChanged = JSON.stringify(this.journalIntegrationPref) !== JSON.stringify(this.lastPersistedJournalIntegration);
            const templates = localTemplatesChanged ? this.journalCustomTemplates : remoteTemplates;
            const integration = localIntegrationChanged ? this.journalIntegrationPref : remoteIntegration;
            try {
                await this.saveData(JOURNAL_DATA_NAME, {templates, integration});
                this.journalCustomTemplates = templates;
                this.journalIntegrationPref = integration;
                this.lastPersistedJournalTemplates = templates.map((entry) => ({...entry, questions: entry.questions.map((question) => ({...question}))}));
                this.lastPersistedJournalIntegration = {...integration};
                this.scheduleVaultBackup();
            } catch (error) {
                this.journalCustomTemplates = previousTemplates;
                this.journalIntegrationPref = previousIntegration;
                this.lastPersistedJournalTemplates = previousPersistedTemplates;
                this.lastPersistedJournalIntegration = previousPersistedIntegration;
                throw error;
            }
        });
    }


    /** Read-only metadata lookup shared by save validation and the binding overview. */
    private async readBindingBlocks(ids: readonly string[]): Promise<BindingBlockMetadata[]> {
        const unique = [...new Set(ids.filter(Boolean))];
        const blocks: BindingBlockMetadata[] = [];
        for (let offset = 0; offset < unique.length; offset += 100) {
            const list = unique.slice(offset, offset + 100).map(id => "'" + id.replace(/'/g, "''") + "'").join(",");
            const response = await this.kernelPost("/api/query/sql", {stmt: "SELECT id, root_id, type, hpath, CASE WHEN type = 'd' THEN content ELSE '' END AS content FROM blocks WHERE id IN (" + list + ")"}) as {code?: number; data?: BindingBlockMetadata[]};
            if (response.code !== 0 || !Array.isArray(response.data) || response.data.some(block => !block || typeof block.id !== "string")) throw new Error(t("bind.statusError"));
            blocks.push(...response.data);
        }
        return blocks;
    }

    private async readBindingNotebooks(): Promise<Array<{id: string; name: string; closed?: boolean}>> {
        const response = await this.kernelPost("/api/notebook/lsNotebooks", {}) as {code?: number; data?: {notebooks?: Array<{id: string; name: string; closed?: boolean}>}};
        if (response.code !== 0 || !Array.isArray(response.data?.notebooks) || response.data.notebooks.some(book => !book || typeof book.id !== "string")) throw new Error(t("bind.statusError"));
        return response.data.notebooks;
    }

    private async validateBindingTarget(kind: "doc" | "notebook", id: string): Promise<{id: string; name?: string; hpath?: string}> {
        if (!validateAnchorBlockId(id)) throw new Error(t("journal.targetInvalid"));
        if (kind === "notebook") {
            const notebook = (await this.readBindingNotebooks()).find(book => book.id === id);
            if (!notebook) throw new Error(t("bind.targetMissing"));
            if (notebook.closed) throw new Error(t("bind.notebookClosed"));
            return notebook;
        }
        const blocks = await this.readBindingBlocks([id]);
        const target = blocks.find(block => block.id === id);
        if (!target) throw new Error(t("bind.targetMissing"));
        if (target.type !== "d" && target.root_id && target.root_id !== id) blocks.push(...await this.readBindingBlocks([target.root_id]));
        const document = resolveBindingDocument(id, blocks);
        if (!document) throw new Error(t("bind.targetInvalid"));
        return {id: document.id, name: document.content, hpath: document.hpath};
    }

    private async searchBindingDocuments(query: string): Promise<readonly DocumentTargetChoice[]> {
        if (!query.trim()) return [];
        const response = await this.kernelPost("/api/filetree/searchDocs", {k: query.trim(), flashcard: false, excludeIDs: []}) as {code?: number; data?: DocumentTargetChoice[] | {blocks?: DocumentTargetChoice[]}};
        const blocks = Array.isArray(response.data) ? response.data : response.data?.blocks;
        if (response.code !== 0 || !Array.isArray(blocks)) throw new Error(t("msg.diarySearchFailed"));
        return blocks.filter(block => block && typeof block.id === "string").slice(0, 50);
    }

    private async saveJournalIntegration(integration: JournalIntegration, isCurrent: () => boolean = () => true): Promise<JournalIntegration> {
        const target = await this.validateBindingTarget(integration.mode === "doc" ? "doc" : "notebook", integration.mode === "doc" ? integration.docId : integration.notebookId);
        if (!isCurrent() || this.disposed || this.disposing) throw new Error(t("bind.statusError"));
        const next = {...integration, ...(integration.mode === "doc" ? {docId: target.id} : {notebookId: target.id})};
        const previous = this.journalIntegrationPref;
        this.journalIntegrationPref = next;
        try { await this.saveJournalData(); }
        catch { if (this.journalIntegrationPref === next) this.journalIntegrationPref = previous; throw new Error(t("msg.prefSaveFail")); }
        return next;
    }

    private async listNotebooksForJournal(requiredNotebookId?: string): Promise<ReadonlyArray<{id: string; name: string}>> {
        if (this.journalNotebooks.length && (!requiredNotebookId || this.journalNotebooks.some((entry) => entry.id === requiredNotebookId))) {
            return this.journalNotebooks;
        }
        try {
            const response = await this.kernelPost("/api/notebook/lsNotebooks", {}) as {data?: {notebooks?: Array<{id?: string; name?: string; closed?: boolean}>}};
            this.journalNotebooks = (response?.data?.notebooks || [])
                .filter((notebook) => Boolean(notebook.id && notebook.name) && notebook.closed !== true)
                .map((notebook) => ({id: String(notebook.id), name: String(notebook.name)}));
        } catch {
            this.journalNotebooks = [];
        }
        return this.journalNotebooks;
    }

    /** 目标定位栈（D-273）：显式文档 > 当日日记（委托 lv-notice-kit.ts 单一事实源：三态 fail-closed + 严格白名单模板 +
        (ymd, notebookId) Map 单飞互斥锁 + 跨午夜日期/缓存严格绑定）。 */
    private async resolveJournalTarget(integration = this.journalIntegrationPref, create = true, targetDateKey?: string): Promise<{docId: string; docName: string; reason?: string}> {
        const resolvedDateKey = typeof targetDateKey === "string" && /^\d{4}-\d{2}-\d{2}$/.test(targetDateKey) ? targetDateKey : "";
        const getNow = () => {
            if (!resolvedDateKey) return currentCalendarDate();
            const [y, m, d] = resolvedDateKey.split("-").map(Number);
            return new Date(y, m - 1, d, 12);
        };
        const todayKey = resolvedDateKey || dateKey(getNow());
        const cacheKey = `${integration.mode}:${integration.docId || ""}:${integration.notebookId || ""}:${todayKey}:${create}`;
        if (
            this.journalTargetCache &&
            this.journalTargetCache.key === cacheKey &&
            this.journalTargetCache.result.docId &&
            Date.now() - this.journalTargetCache.resolvedAt < 60000
        ) {
            return this.journalTargetCache.result;
        }

        const flightHolder = this as unknown as {
            _resolveJournalInFlight?: Map<string, Promise<{docId: string; docName: string; reason?: string}>>;
        };
        const inFlightMap = flightHolder._resolveJournalInFlight || (flightHolder._resolveJournalInFlight = new Map());
        const existingFlight = inFlightMap.get(cacheKey);
        if (existingFlight) {
            return existingFlight;
        }

        const cacheAndReturn = (res: {docId: string; docName: string; reason?: string}) => {
            if (res.docId && dateKey(getNow()) === todayKey) {
                this.journalTargetCache = {
                    key: cacheKey,
                    resolvedAt: Date.now(),
                    result: res,
                };
            }
            return res;
        };

        const run = async (): Promise<{docId: string; docName: string; reason?: string}> => {
            if (integration.mode === "doc") {
                const docId = integration.docId;
                if (!docId) return {docId: "", docName: "", reason: "missing-doc-id"};
                const found = await this.kernelPost("/api/query/sql", {stmt: `SELECT id, root_id FROM blocks WHERE id = '${docId.replace(/'/g, "''")}' LIMIT 1`});
                if (found.code !== 0 || !Array.isArray((found as {data?: unknown}).data)) throw new Error("target-check-failed");
                const rows = (found as {data: Array<{id: string; root_id?: string}>}).data;
                if (!rows.length) return {docId: "", docName: "", reason: "doc-not-found"};
                return cacheAndReturn({docId: rows[0].root_id || rows[0].id, docName: t("journal.targetDoc")});
            }
            const notebooks = await this.listNotebooksForJournal(integration.notebookId);
            if (!notebooks.length) return {docId: "", docName: "", reason: "no-notebook"};

            let storageDailyBox = "";
            if (!integration.notebookId) {
                try {
                    const w = typeof window !== "undefined" ? (window as unknown as {siyuan?: {storage?: Record<string, unknown>}}) : undefined;
                    const rawLocal = w?.siyuan?.storage?.["local-dailynoteid"];
                    if (typeof rawLocal === "string" && rawLocal.trim()) {
                        const matched = notebooks.find((nb) => nb.id === rawLocal.trim());
                        if (matched?.id) storageDailyBox = matched.id;
                    }
                } catch { /* ignore */ }
            }

            const registeredEcoNames = new Set([
                "小驴生态", "小驴空间", "小驴笔记本",
                "小驴管家", "小驴打卡", "小驴人脉", "小驴拾遗", "小驴闪卡", "小驴考试", "小驴题库", "小驴雷切", "小驴速切", "小驴常用",
                "siyuan-home", "siyuan-checkin", "siyuan-contacts", "siyuan-glean", "siyuan-lv-cards", "siyuan-exam", "siyuan-speed-switch", "siyuan-common",
                "lv-home", "lv-checkin", "lv-contacts", "lv-glean", "lv-cards", "lv-exam", "lv-speed-switch", "lv-common",
            ]);
            const isEcoNotebook = (nb: {id?: string; name?: string}): boolean => {
                const normalized = String(nb.name || "")
                    .trim()
                    .replace(/^(?:[\p{Extended_Pictographic}\uFE0F\u200D]+\s*)+/u, "")
                    .trim()
                    .toLowerCase();
                return normalized ? registeredEcoNames.has(normalized) : false;
            };

            // 优先通过数据库查找用户已有日记正身所在笔记本（仅未指定 notebookId 且未读取到 local-dailynoteid 时）
            let candidateBox = "";
            if (!integration.notebookId && !storageDailyBox) {
                const sqlRes = await this.kernelPost("/api/query/sql", {
                    stmt: "SELECT box FROM blocks WHERE type='d' AND (ial LIKE '%custom-dailynote-%' OR hpath LIKE '%/daily note/%') AND box != '' AND content NOT LIKE '%(冲突%' AND content NOT LIKE '%（冲突%' AND hpath NOT LIKE '%(冲突%' AND hpath NOT LIKE '%（冲突%' ORDER BY updated DESC LIMIT 1",
                }).catch(() => undefined) as { code?: number; data?: Array<{ box?: string }> } | undefined;
                if (!sqlRes || sqlRes.code !== 0 || !Array.isArray(sqlRes.data)) {
                    return {docId: "", docName: "", reason: "notebook-query-failed"};
                }
                if (sqlRes.data[0]?.box) {
                    const b = String(sqlRes.data[0].box).trim();
                    const match = notebooks.find((nb) => nb.id === b && !isEcoNotebook(nb));
                    if (match?.id) candidateBox = match.id;
                }
            }

            // 严格排除精确小驴生态专属账本，不误排用户个人笔记本（如 Homework / 读书管家）
            const nonEcoNotebooks = notebooks.filter((entry) => !isEcoNotebook(entry));
            const defaultEntry =
                (storageDailyBox ? notebooks.find((nb) => nb.id === storageDailyBox && !isEcoNotebook(nb)) : undefined) ||
                (candidateBox ? notebooks.find((nb) => nb.id === candidateBox) : undefined) ||
                nonEcoNotebooks.find((entry) => /^(日记|Daily|Journal|我的笔记|默认)/i.test(entry.name || "")) ||
                nonEcoNotebooks.find((entry) => /日记|daily\s*note|journal/i.test(entry.name || "")) ||
                nonEcoNotebooks[0];
            const notebook = notebooks.find((entry) => entry.id === integration.notebookId)?.id || (!integration.notebookId ? (defaultEntry?.id || "") : "");
            if (!notebook) return {docId: "", docName: "", reason: "notebook-not-found"};

            const realTodayKey = dateKey(currentCalendarDate());
            if (resolvedDateKey && resolvedDateKey !== realTodayKey) {
                const crossRes = await this.resolveCrossDayDailyNote(notebook, resolvedDateKey, create);
                return crossRes.docId ? cacheAndReturn(crossRes) : crossRes;
            }

            const kitOpts = {
                postFn: (endpoint: string, payload: Record<string, unknown>) =>
                    this.kernelPost(endpoint, payload) as Promise<{code?: number; msg?: string; data?: any}>,
                getNow,
                strictNotebook: Boolean(integration.notebookId),
                strictSprig: true,
                skipNormalize: true,
                cacheScope: this,
            };

            if (!create) {
                const probe = await findTodayDailyNoteProbe(notebook, kitOpts);
                if (probe.status === "found" && dateKey(getNow()) === todayKey) {
                    return cacheAndReturn({docId: probe.docId, docName: todayKey});
                }
                return {
                    docId: "",
                    docName: "",
                    reason: probe.status === "confirmed-missing"
                        ? "not-written"
                        : (probe.status === "unknown" ? probe.reason : "midnight-crossed"),
                };
            }

            const docId = await findOrCreateTodayDailyNoteDocId(notebook, kitOpts);
            if (!docId || dateKey(getNow()) !== todayKey) {
                return {
                    docId: "",
                    docName: "",
                    reason: dateKey(getNow()) !== todayKey ? "midnight-crossed" : "daily-resolve-failed",
                };
            }
            return cacheAndReturn({docId, docName: todayKey});
        };

        const promise = run().finally(() => {
            if (inFlightMap.get(cacheKey) === promise) {
                inFlightMap.delete(cacheKey);
            }
        });
        inFlightMap.set(cacheKey, promise);
        return promise;
    }

    private async resolveCrossDayDailyNote(
        notebook: string,
        targetDateKey: string,
        create: boolean,
    ): Promise<{docId: string; docName: string; reason?: string}> {
        const isValidIsoDate = (val: string): boolean => {
            const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(val);
            if (!m) return false;
            const y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
            const dt = new Date(y, mo - 1, d);
            return dt.getFullYear() === y && dt.getMonth() + 1 === mo && dt.getDate() === d;
        };
        if (!notebook || !isValidIsoDate(targetDateKey)) {
            return {docId: "", docName: "", reason: "invalid-cross-day-target"};
        }
        const [yyyy, mm, dd] = targetDateKey.split("-");
        const ymd = `${yyyy}${mm}${dd}`;
        const escapedBox = notebook.replace(/'/g, "''");

        const extractCreatedDocId = (data: unknown): string => {
            if (typeof data === "string") return data.replace(/^"|"$/g, "").trim();
            if (data && typeof data === "object") {
                const obj = data as Record<string, unknown>;
                const raw = obj.id ?? obj.rootID ?? obj.rootId ?? obj.docId ?? obj.docID ?? obj.data;
                if (typeof raw === "string") return raw.replace(/^"|"$/g, "").trim();
            }
            return "";
        };

        const STRICT_GO_DATE_LAYOUT_RE = /^(?:2006|01|02|1|2|[-_./ \u4e00-\u9fff])+$/;
        const STRICT_SPRIG_NOW_DATE_RE = /^now\s*\|\s*date\s*(?:"([^"]*)"|'([^']*)')$/;
        const expandCrossDaySavePath = (rawTpl: string): string => {
            const raw = String(rawTpl || "").trim();
            if (!raw) return "";
            let unsupported = false;
            const rendered = raw.replace(/\{\{([\s\S]*?)\}\}/g, (_all, expr: string) => {
                const trimmedExpr = expr.trim();
                const sprigMatch = trimmedExpr.match(STRICT_SPRIG_NOW_DATE_RE);
                const layout = sprigMatch ? (sprigMatch[1] ?? sprigMatch[2] ?? "") : "";
                if (
                    !sprigMatch
                    || !layout
                    || !STRICT_GO_DATE_LAYOUT_RE.test(layout)
                    || !/(?:2006|01|02|1|2)/.test(layout)
                    || /_2/.test(layout)
                ) {
                    unsupported = true;
                    return "";
                }
                return layout.replace(/2006|01|02|1|2/g, (tok) => {
                    if (tok === "2006") return yyyy;
                    if (tok === "01") return mm;
                    if (tok === "02") return dd;
                    if (tok === "1") return String(Number(mm));
                    if (tok === "2") return String(Number(dd));
                    return tok;
                });
            });
            if (unsupported || rendered.includes("{") || rendered.includes("}")) return "";
            const collapsed = rendered.trim().replace(/\\+/g, "/").replace(/\/+/g, "/").replace(/\/+$/, "");
            if (!collapsed) return "";
            const normalized = collapsed.startsWith("/") ? collapsed : `/${collapsed}`;
            return normalized === "/" ? "" : normalized;
        };

        let targetHPath = "";
        try {
            const confRes = await this.kernelPost("/api/notebook/getNotebookConf", {notebook}) as {code?: number; data?: {conf?: {dailyNoteSavePath?: unknown}; dailyNoteSavePath?: unknown}} | undefined;
            if (!confRes || confRes.code !== 0 || !confRes.data || typeof confRes.data !== "object") {
                return {docId: "", docName: "", reason: "cross-day-conf-unavailable"};
            }
            const savePath = String(confRes.data.conf?.dailyNoteSavePath ?? confRes.data.dailyNoteSavePath ?? "").trim();
            if (!savePath) {
                return {docId: "", docName: "", reason: "cross-day-empty-save-path"};
            }
            targetHPath = expandCrossDaySavePath(savePath);
            if (!targetHPath) {
                return {docId: "", docName: "", reason: "cross-day-unsupported-save-path"};
            }
        } catch {
            return {docId: "", docName: "", reason: "cross-day-conf-unavailable"};
        }

        const isRowCompatible = (row: {id?: string; hpath?: string; ial?: string}): boolean => {
            const ial = String(row.ial || "");
            const ialMatches = [...ial.matchAll(/custom-dailynote-(\d{8})/g)];
            if (ialMatches.some((m) => m[1] !== ymd)) return false;
            const hpath = String(row.hpath || "");
            if (/[（(]冲突|\(Conflicted|conflict/i.test(hpath)) return false;
            const dateTail = hpath.match(/(\d{4}-\d{2}-\d{2})(?:\.[^/]+)?$/);
            if (dateTail && dateTail[1] !== targetDateKey) return false;
            return true;
        };

        const escapedTargetHPath = targetHPath.replace(/'/g, "''");
        type ProbeOut = {status: "found"; docId: string; needsAttr?: boolean} | {status: "confirmed-missing"} | {status: "unknown"; reason: string};
        const probeExisting = async (): Promise<ProbeOut> => {
            let sqlRes: {code?: number; data?: unknown} | undefined;
            try {
                sqlRes = await this.kernelPost("/api/query/sql", {
                    stmt: `SELECT id, hpath, ial FROM blocks WHERE type='d' AND box='${escapedBox}' AND (ial LIKE '%custom-dailynote-${ymd}%' OR hpath = '${escapedTargetHPath}') ORDER BY updated DESC LIMIT 10`,
                }) as {code?: number; data?: unknown};
            } catch {
                return {status: "unknown", reason: "cross-day-query-failed"};
            }
            if (!sqlRes || sqlRes.code !== 0 || !Array.isArray(sqlRes.data)) {
                return {status: "unknown", reason: "cross-day-query-failed"};
            }
            for (const row of sqlRes.data as Array<{id?: string; hpath?: string; ial?: string}>) {
                if (!row?.id || !isRowCompatible(row)) continue;
                const ial = String(row.ial || "");
                const hpath = String(row.hpath || "");
                if (ial.includes(`custom-dailynote-${ymd}`) || hpath === targetHPath) {
                    return {status: "found", docId: String(row.id), needsAttr: !ial.includes(`custom-dailynote-${ymd}`)};
                }
            }

            let byHPathRes: {code?: number; data?: unknown} | undefined;
            try {
                byHPathRes = await this.kernelPost("/api/filetree/getIDsByHPath", {notebook, path: targetHPath}) as {code?: number; data?: unknown};
            } catch {
                return {status: "unknown", reason: "cross-day-hpath-failed"};
            }
            if (!byHPathRes || byHPathRes.code !== 0 || !Array.isArray(byHPathRes.data)) {
                return {status: "unknown", reason: "cross-day-hpath-failed"};
            }
            if (byHPathRes.data.some((id) => typeof id !== "string" || !id.trim())) {
                return {status: "unknown", reason: "cross-day-hpath-invalid"};
            }
            if (byHPathRes.data.length > 0) {
                const candidateId = String(byHPathRes.data[0]).trim();
                let verifyRes: {code?: number; data?: unknown} | undefined;
                try {
                    verifyRes = await this.kernelPost("/api/query/sql", {
                        stmt: `SELECT id, hpath, ial FROM blocks WHERE id='${candidateId.replace(/'/g, "''")}' LIMIT 1`,
                    }) as {code?: number; data?: unknown};
                } catch {
                    return {status: "unknown", reason: "cross-day-verify-failed"};
                }
                if (!verifyRes || verifyRes.code !== 0 || !Array.isArray(verifyRes.data)) {
                    return {status: "unknown", reason: "cross-day-verify-failed"};
                }
                const row = (verifyRes.data as Array<{id?: string; hpath?: string; ial?: string}>)[0];
                if (row && !isRowCompatible(row)) {
                    return {status: "unknown", reason: "cross-day-target-conflict"};
                }
                const needsAttr = !row || !String(row.ial || "").includes(`custom-dailynote-${ymd}`);
                return {status: "found", docId: candidateId, needsAttr};
            }
            return {status: "confirmed-missing"};
        };

        const preProbe = await probeExisting();
        if (preProbe.status === "unknown") return {docId: "", docName: "", reason: preProbe.reason};
        if (preProbe.status === "found") return {docId: preProbe.docId, docName: targetDateKey};
        if (!create) return {docId: "", docName: "", reason: "not-written"};

        return await withDailyNoteLock(`${notebook}:${ymd}`, async () => {
            const insideProbe = await probeExisting();
            if (insideProbe.status === "unknown") return {docId: "", docName: "", reason: insideProbe.reason};
            if (insideProbe.status === "found") {
                if (insideProbe.needsAttr) {
                    await this.kernelPost("/api/attr/setBlockAttrs", {
                        id: insideProbe.docId,
                        attrs: {[`custom-dailynote-${ymd}`]: ymd},
                    }).catch(() => undefined);
                }
                return {docId: insideProbe.docId, docName: targetDateKey};
            }

            let createdDocId = "";
            try {
                const createRes = await this.kernelPost("/api/filetree/createDocWithMd", {
                    notebook,
                    path: targetHPath,
                    markdown: "",
                }) as {code?: number; data?: unknown} | undefined;
                if (createRes && createRes.code === 0) {
                    createdDocId = extractCreatedDocId(createRes.data);
                }
            } catch { /* fall through to read-only recovery check */ }

            if (!createdDocId) {
                const recovered = await probeExisting();
                if (recovered.status === "found") {
                    if (recovered.needsAttr) {
                        await this.kernelPost("/api/attr/setBlockAttrs", {
                            id: recovered.docId,
                            attrs: {[`custom-dailynote-${ymd}`]: ymd},
                        }).catch(() => undefined);
                    }
                    return {docId: recovered.docId, docName: targetDateKey};
                }
                return {docId: "", docName: "", reason: "cross-day-create-failed"};
            }

            await this.kernelPost("/api/attr/setBlockAttrs", {
                id: createdDocId,
                attrs: {[`custom-dailynote-${ymd}`]: ymd},
            }).catch(() => undefined);
            return {docId: createdDocId, docName: targetDateKey};
        });
    }

    /** 幂等写入：标记命中（含内存乐观回执缓存防 SQLite 索引延迟重复追加）→ updateBlock 更新插件自写块；否则 appendBlock 追加。 */
    private async writeJournalEntry(template: ResolvedJournalTemplate, localDate: string, markdown: string, integration = this.journalIntegrationPref): Promise<{ok: boolean; updated: boolean; docId: string; docName: string; reason?: string}> {
        try {
            const target = await this.resolveJournalTarget(integration);
            if (!target.docId) return {ok: false, updated: false, docId: "", docName: "", reason: target.reason || "target"};
            const cacheHolder = this as unknown as {_journalBlockCache?: Map<string, string>};
            const cache = cacheHolder._journalBlockCache || (cacheHolder._journalBlockCache = new Map<string, string>());
            const cacheKey = `${target.docId}::${template.id}::${localDate}`;
            const lookupQuery = buildJournalLookupQuery(target.docId, template.id, localDate);
            let rows: Array<{id?: string}> = [];
            if (lookupQuery) {
                const lookup = await this.kernelPost("/api/query/sql", {stmt: lookupQuery});
                if (!lookup || lookup.code !== 0 || !Array.isArray((lookup as {data?: unknown}).data)) {
                    throw new Error("lookup-failed");
                }
                rows = (lookup as {data: Array<{id?: string}>}).data;
            }
            const existingBlockId = (rows.length && rows[0].id) ? rows[0].id : (cache.get(cacheKey) || "");
            if (existingBlockId) {
                cache.set(cacheKey, existingBlockId);
                const response = await this.kernelPost("/api/block/updateBlock", {id: existingBlockId, data: markdown, dataType: "markdown"});
                if (response.code !== 0) throw new Error("update-failed");
                return {ok: true, updated: true, docId: target.docId, docName: target.docName};
            }
            const customHeader = this.lifelogJournal?.sectionHeader?.trim();
            let appendedId = "";
            if (integration.mode === "daily" && !customHeader && typeof this.appendToDailyDiaryZone === "function") {
                const zoneWrite = await this.appendToDailyDiaryZone(target.docId, markdown, {
                    type: `问卷-${template.name || template.id}`,
                    module: "checkin-journal",
                    eventId: `journal-${template.id}-${localDate}`,
                    target: template.id,
                    date: localDate,
                });
                if (!zoneWrite.ok) throw new Error("append-failed");
                appendedId = zoneWrite.blockId || "";
            } else {
                const response = await this.kernelPost("/api/block/appendBlock", {data: markdown, dataType: "markdown", parentID: target.docId});
                if (response.code !== 0) throw new Error("append-failed");
                appendedId = String((response as {data?: Array<{doOperations?: Array<{id?: string}>}>})?.data?.[0]?.doOperations?.[0]?.id || "");
            }
            if (appendedId) cache.set(cacheKey, appendedId);
            return {ok: true, updated: false, docId: target.docId, docName: target.docName};
        } catch (error) {
            return {ok: false, updated: false, docId: "", docName: "", reason: safeUserErrorDetail(error)};
        }
    }

    private async openJournalEntry(itemId: string): Promise<void> {
        if (this.disposed || this.disposing || !this.acceptingOperations) return;
        if (typeof this.ensureTier2Loaded === "function") await this.ensureTier2Loaded();
        const item = getActiveItemById(this.store, itemId);
        if (!item) return;
        const templateId = item.journal?.templateId;
        const template = templateId ? this.resolveJournalTemplateById(templateId) : undefined;
        if (!template) {
            /* 模板可后删：运行时缺失时按普通打卡回退（不阻塞记录链）。 */
            showMessage(t("journal.templateMissing"));
            const moment = captureActionMoment();
            const fingerprint = this.revisionFingerprint(item, calendarDateFromKey(moment.localDate));
            await this.enqueueMutation(() => this.recordEvent(item, 1, moment, fingerprint));
            return;
        }
        const notebooks = await this.listNotebooksForJournal();
        const localDate = dateKey(currentCalendarDate());
        let alreadyWritten = false;
        try {
            const target = await this.resolveJournalTarget(this.journalIntegrationPref, false);
            if (target.docId) {
                const lookup = await this.kernelPost("/api/query/sql", {stmt: buildJournalLookupQuery(target.docId, template.id, localDate)});
                alreadyWritten = (Array.isArray((lookup as {data?: unknown[]})?.data) ? (lookup as {data: unknown[]}).data : []).length > 0;
            }
        } catch { /* 预检尽力而为，失败按未填写处理 */ }
        const settingsMod = _settingsModule ?? await loadSettingsModule();
        if (!settingsMod) {
            showMessage(t("chunk.failed"));
            return;
        }
        settingsMod.openJournalDialogFor({
            template,
            localDate,
            integration: this.journalIntegrationPref,
            notebooks,
            alreadyWritten,
            isMobileFrontend: this.isMobileFrontend,
            appearance: this.resolvedAppearance(),
            palette: this.palette,
            draft: this.journalDrafts.get(`${itemId}:${template.id}:${localDate}`),
            onDraft: (answers, submitted) => {
                const key = `${itemId}:${template.id}:${localDate}`;
                if (answers.length) this.journalDrafts.set(key, answers);
                else if (!submitted || JSON.stringify(this.journalDrafts.get(key)) === JSON.stringify(submitted)) this.journalDrafts.delete(key);
            },
            searchDocuments: query => this.searchBindingDocuments(query),
            onPersistIntegration: integration => this.saveJournalIntegration(integration),
            onSubmit: async (answers, integration) => {
                const pendingKey = `${itemId}:${template.id}:${localDate}`;
                if (this.journalPending.has(pendingKey)) return false;
                this.journalPending.add(pendingKey);
                try {
                if (localDate !== dateKey(currentCalendarDate())) {
                    showMessage(t("journal.dateChanged"));
                    return false;
                }
                const moment = captureActionMoment();
                const fingerprint = this.revisionFingerprint(item, calendarDateFromKey(moment.localDate));
                /* 重填分流：当日已完成 → 事实已落盘，只更新文档；未完成 → 先记事实再旁路写入。 */
                const factReady = await this.enqueueMutation(async () => {
                    const current = getActiveItemById(this.store, itemId);
                    if (!current) return false;
                    if (localDate !== dateKey(currentCalendarDate())) {
                        showMessage(t("journal.dateChanged"));
                        return false;
                    }
                    const actionDate = calendarDateFromKey(moment.localDate);
                    if (current.journal?.templateId !== template.id || !isItemAvailableOnDate(current, actionDate)
                        || this.revisionFingerprint(current, actionDate) !== fingerprint) {
                        showMessage(t("msg.conflictRecord"));
                        return false;
                    }
                    if (isComplete(this.store, current, actionDate)) return true;
                    const event = await this.recordEvent(item, 1, moment, fingerprint, buildJournalEventNote(template, answers));
                    return Boolean(event);
                });
                if (!factReady) return false; /* 事实层失败：保留答案，不旁路写入。 */
                const markdown = buildJournalEntryMarkdown({template, localDate, answers});
                const result = await this.writeJournalEntry(template, localDate, markdown, integration);
                this.auditEntries = appendStoreAudit(this.auditEntries, {type: "anchor", at: new Date().toISOString(), details: {channel: "journal", template: template.id, docId: result.docId, updated: result.updated, ok: result.ok, reason: result.reason || ""}});
                this.scheduleAuditPersist();
                showMessage(result.ok ? t("journal.written", {name: result.docName || template.name}) : t("journal.writeFailed", {reason: safeUserErrorDetail(result.reason) || t("common.unknownError")}));
                if (this.currentPage === "today") this.renderBackgroundUpdate();
                return result.ok;
                } finally { this.journalPending.delete(pendingKey); }
            },
        });
    }

    /* T-1493：打开往年今天的日记——只读定位宿主自动加的 custom-dailynote-YYYYMMDD ial；
        优先限定目标日记本并严格排除冲突副本；找不到只提示（绝不创建文档）。 */
    private async openPastDiary(pastDate: string): Promise<void> {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(pastDate) || this.disposed || this.disposing || !this.acceptingOperations) return;
        const yyyymmdd = pastDate.replace(/-/g, "");
        try {
            let boxFilter = "";
            const explicitNb = this.journalIntegrationPref?.mode === "daily" ? this.journalIntegrationPref.notebookId?.trim() : "";
            if (explicitNb) {
                boxFilter = ` AND box = '${explicitNb.replace(/'/g, "''")}'`;
            } else {
                let localBox = "";
                try {
                    const w = typeof window !== "undefined" ? (window as unknown as {siyuan?: {storage?: Record<string, unknown>}}) : undefined;
                    const rawLocal = w?.siyuan?.storage?.["local-dailynoteid"];
                    if (typeof rawLocal === "string" && rawLocal.trim()) localBox = rawLocal.trim();
                } catch { /* ignore */ }
                const notebooks = await this.listNotebooksForJournal().catch(() => []);
                const ecoNames = new Set([
                    "小驴生态", "小驴空间", "小驴笔记本",
                    "小驴管家", "小驴打卡", "小驴人脉", "小驴拾遗", "小驴闪卡", "小驴考试", "小驴题库", "小驴雷切", "小驴速切", "小驴常用",
                    "siyuan-home", "siyuan-checkin", "siyuan-contacts", "siyuan-glean", "siyuan-lv-cards", "siyuan-exam", "siyuan-speed-switch", "siyuan-common",
                    "lv-home", "lv-checkin", "lv-contacts", "lv-glean", "lv-cards", "lv-exam", "lv-speed-switch", "lv-common",
                ]);
                const isEco = (name?: string) => {
                    const n = String(name || "").trim().replace(/^(?:[\p{Extended_Pictographic}\uFE0F\u200D]+\s*)+/u, "").trim().toLowerCase();
                    return n ? ecoNames.has(n) : false;
                };
                if (localBox && notebooks.some((nb) => nb.id === localBox && !isEco(nb.name))) {
                    boxFilter = ` AND box = '${localBox.replace(/'/g, "''")}'`;
                } else {
                    const nonEcoIds = notebooks.filter((nb) => !isEco(nb.name)).map((nb) => `'${nb.id.replace(/'/g, "''")}'`);
                    if (nonEcoIds.length > 0) {
                        boxFilter = ` AND box IN (${nonEcoIds.join(",")})`;
                    }
                }
            }

            const conflictFilter = "AND hpath NOT LIKE '%(冲突%' AND hpath NOT LIKE '%（冲突%' AND hpath NOT LIKE '%(Conflicted%' AND (content IS NULL OR (content NOT LIKE '%(冲突%' AND content NOT LIKE '%（冲突%' AND content NOT LIKE '%(Conflicted%'))";
            const found = await this.kernelPost("/api/query/sql", {
                stmt: `SELECT id, hpath, content FROM blocks WHERE type = 'd' AND ial LIKE '%custom-dailynote-${yyyymmdd}%'${boxFilter} ${conflictFilter} ORDER BY created ASC, id ASC LIMIT 5`,
            });
            if (!found || found.code !== 0 || !Array.isArray((found as {data?: unknown}).data)) {
                showMessage(t("msg.pastDiaryMissing", {date: pastDate}));
                return;
            }
            const rows = (found as {data: Array<{id?: string; hpath?: string; content?: string}>}).data
                .filter((r) => r?.id && !/[（(]冲突|\(Conflicted/i.test(`${r.hpath || ""} ${r.content || ""}`));
            const docId = rows.length && rows[0].id ? String(rows[0].id) : "";
            if (!docId) {
                showMessage(t("msg.pastDiaryMissing", {date: pastDate}));
                return;
            }
            await this.openDocOrBlockInHost(docId);
        } catch {
            showMessage(t("msg.pastDiaryMissing", {date: pastDate}));
        }
    }

    /** T-1470：打开绑定目标——块 ID 先解析所属文档根 ID，文档 ID 直接打开（openTab 公开通道）。 */
    private async openBindingTarget(targetId: string): Promise<void> {        if (!targetId || this.disposed || this.disposing) return;
        const escaped = targetId.replace(/'/g, "''");
        const response = await this.kernelPost("/api/query/sql", {stmt: `SELECT root_id FROM blocks WHERE id = '${escaped}' LIMIT 1`}).catch(() => undefined);
        const rootId = ((response as {data?: Array<{root_id?: string}>})?.data || [])[0]?.root_id;
        const docId = rootId || targetId;
        try {
            await this.openDocOrBlockInHost(docId);
        } catch (error) {
            showMessage(t("msg.anchorUnreachable"));
        }
    }

    /* 设置页：保存自建模板文本（解析 fail-closed，非法块计数提示）。 */
    private async saveJournalCustomTemplates(rawText: string): Promise<boolean> {
        const existingIds = this.journalCustomTemplates.map((template) => template.id);
        const parsed = parseCustomJournalTemplatesText(rawText, existingIds);
        if (parsed.invalidBlocks > 0) {
            showMessage(t("journal.customInvalid", {n: parsed.invalidBlocks}));
            return false;
        }
        const removed = new Set(existingIds.filter(id => !parsed.templates.some(template => template.id === id)));
        const bound = this.store.items.find(item => item.journal?.templateId && removed.has(item.journal.templateId));
        if (bound) {
            showMessage(t("journal.templateBoundDelete", {name: bound.name}));
            return false;
        }
        const previous = this.journalCustomTemplates;
        this.journalCustomTemplates = parsed.templates;
        try { await this.saveJournalData(); }
        catch { this.journalCustomTemplates = previous; showMessage(t("msg.prefSaveFail")); return false; }
        if (parsed.invalidBlocks > 0) showMessage(`${t("journal.customSaved", {n: parsed.templates.length})} ${t("journal.customInvalid", {n: parsed.invalidBlocks})}`);
        else showMessage(t("journal.customSaved", {n: parsed.templates.length}));
        return true;
    }

    /* 设置页手动补写今日摘要：与自动路径同一幂等门槛，重复点击不会重复追加。
       T-1995 零配置目标：未绑定文档时同样可写（自动落到今日日记）。 */
    private async writeSummaryResidentNow(): Promise<void> {
        if (!this.summaryResident.enabled) {
            showMessage(t("msg.summaryNotBound"));
            return;
        }
        const result = await this.writeSummaryResidentForDate(dateKey(currentCalendarDate()), {immediate: true});
        if (result.ok) {
            showMessage(t("msg.summaryWritten"));
        } else if (result.reason && result.reason !== "busy") {
            showMessage(t("msg.summaryWriteFailed", {reason: safeUserErrorDetail(result.reason) || t("common.unknownError")}));
        }
    }

    /* T-1385 / T-1883 / T-1907 思播联动：事件驱动 + 有界采样器（实验路径，opt-in 默认关）。
       监听 mediaChanged、playerDestroy 及上游 v1 官方 siplayer:play/pause/ended 事件。 */
    private startSiplayerSampler(): void {
        window.addEventListener("mediaChanged", this.handleSiplayerV1Event);
        window.addEventListener("playerDestroy", this.handleSiplayerV1Event);
        for (const evt of ["siplayer:play", "siplayer:pause", "siplayer:ended"]) {
            window.addEventListener(evt, this.handleSiplayerV1Event);
        }
        if (this.siplayerTickerUnsubscribe !== undefined) return;
        this.siplayerTickerUnsubscribe = lvTicker.subscribe("siyuan-checkin", 15_000, () => this.tickSiplayerSampler());
    }

    private stopSiplayerSampler(): void {
        window.removeEventListener("mediaChanged", this.handleSiplayerV1Event);
        window.removeEventListener("playerDestroy", this.handleSiplayerV1Event);
        for (const evt of ["siplayer:play", "siplayer:pause", "siplayer:ended"]) {
            window.removeEventListener(evt, this.handleSiplayerV1Event);
        }
        if (this.siplayerTickerUnsubscribe !== undefined) {
            this.siplayerTickerUnsubscribe();
            this.siplayerTickerUnsubscribe = undefined;
        }
        if (this.siplayerTimer !== undefined) {
            window.clearInterval(this.siplayerTimer);
            this.siplayerTimer = undefined;
        }
        this.pollerRegistry.stop("siplayer");
        this.resetSiplayerTracker();
    }

    /** 设置页停用或换绑时丢弃未结算片段，避免断开间隔路由到新项目。 */
    private resetSiplayerTracker(): void {
        this.siplayerGeneration += 1;
        this.siplayerTracker?.discardInFlight();
        this.siplayerTracker = undefined;
    }

    private tickSiplayerSampler(): void {
        const governance = this.siplayerIntegration;
        if (!governance.enabled || !governance.itemId || this.disposed || this.disposing || !this.acceptingOperations) {
            /* T-1995 傻瓜式联动：从未绑定（itemId 为空）时自动找到/创建项目并启用；
               显式停用（itemId 仍在）不受影响。 */
            if (governance.enabled && !governance.itemId) this.ensureIntegrationAutoBound("siplayer");
            return;
        }
        const controller = (window as unknown as {siyuanMediaPlayer?: {controller?: {isPlaying?: () => boolean; getCurrentMedia?: () => unknown}}}).siyuanMediaPlayer?.controller;
        let playing = false;
        let mediaTitle: string | undefined;
        try {
            playing = typeof controller?.isPlaying === "function" ? controller.isPlaying() === true : false;
            if (typeof controller?.getCurrentMedia === "function") {
                mediaTitle = extractSiplayerMediaTitle(controller.getCurrentMedia());
            }
        } catch {
            playing = false;
        }
        if (!this.siplayerTracker) {
            this.siplayerTracker = new SiplayerPlaybackTracker({
                toLocalDate: (ms) => dateKey(new Date(ms)),
                nextMidnight: (ms) => {
                    const at = new Date(ms);
                    return new Date(at.getFullYear(), at.getMonth(), at.getDate() + 1).getTime();
                },
                sampleIntervalMs: 15_000,
            });
        }
        const tracker = this.siplayerTracker;
        const sampledAtMs = Date.now();
        const segments = tracker.sample(playing, sampledAtMs, mediaTitle);
        if (segments.length) void this.writeSiplayerSegments(segments, governance.itemId, sampledAtMs);
    }

    /* Each completed playback session yields one tombstone-protected event per local day. */
    private async writeSiplayerSegments(segments: ReadonlyArray<SiplayerSegment>, expectedItemId: string, sampledAtMs: number): Promise<void> {
        const governance = this.siplayerIntegration;
        if (!governance.enabled || !governance.itemId || governance.itemId !== expectedItemId) return;
        if (!this.hasMinuteTarget(governance.itemId)) return;
        const item = getActiveItemById(this.store, governance.itemId);
        if (!item) return;
        const generation = this.siplayerGeneration;
        for (const segment of segments) {
            if (segment.minutes <= 0 || !this.hasMinuteTargetOnDate(governance.itemId, segment.localDate)) continue;
            const externalRef = buildSiplayerExternalRef(governance.itemId, segment.localDate, segment.startedAtMs);
            if (!externalRef || this.store.events.some((event) => event.source === "siplayer" && event.externalRef === externalRef)
                || this.store.eventTombstones.some((tombstone) => tombstone.itemId === governance.itemId && tombstone.source === "siplayer" && tombstone.externalRef === externalRef)) continue;
            const fingerprint = this.revisionFingerprint(item, calendarDateFromKey(segment.localDate));
            const moment = {occurredAt: new Date(sampledAtMs).toISOString(), localDate: segment.localDate};
            const note = segment.mediaTitle ? `#思播播放 《${segment.mediaTitle}》` : undefined;
            const recorded = await this.enqueueMutation(() => {
                /* T-1684：配置可能在采样/排队期间被停用或换绑；写前复核代际、启用态与目标 ID，迟到片段拒绝写入。 */
                if (this.disposed || this.disposing || !this.acceptingOperations || this.siplayerGeneration !== generation) return Promise.resolve(undefined);
                if (this.siplayerIntegration !== governance || !this.siplayerIntegration.enabled || this.siplayerIntegration.itemId !== expectedItemId) return Promise.resolve(undefined);
                return this.recordExternalEvent({itemId: this.siplayerIntegration.itemId, value: segment.minutes, source: "siplayer", externalRef, ...(note ? {note} : {})}, moment, fingerprint);
            });
            if (recorded) {
                this.invalidateSummary();
                this.renderBackgroundUpdate();
            }
        }
    }

    /* T-1384 / T-1882 思阅联动：生命周期事件 → 焦点片段 → 每段独立写入（opt-in 默认关）。
       监听思阅公开事件 reader:open/focus/blur/close/mobile-open/mobile-close 及 sireader:api-ready。 */
    private bindSireaderListeners(): void {
        for (const type of ["reader:open", "reader:focus", "reader:blur", "reader:close", "reader:mobile-open", "reader:mobile-close"]) {
            window.addEventListener(type, this.handleSireaderLifecycle);
        }
        window.addEventListener("sireader:api-ready", this.handleSireaderApiReady);
    }

    private unbindSireaderListeners(): void {
        for (const type of ["reader:open", "reader:focus", "reader:blur", "reader:close", "reader:mobile-open", "reader:mobile-close"]) {
            window.removeEventListener(type, this.handleSireaderLifecycle);
        }
        window.removeEventListener("sireader:api-ready", this.handleSireaderApiReady);
        /* 重载/卸载：在飞焦点区间直接丢弃（fail-closed 少记）；已写入当日由 externalRef 幂等兜底。 */
        this.resetSireaderTracker();
    }

    /** 设置页停用或换绑时丢弃未结算片段，避免断开间隔路由到新项目。 */
    private resetSireaderTracker(): void {
        this.sireaderGeneration += 1;
        this.sireaderTracker?.discardInFlight();
        this.sireaderTracker = undefined;
    }

    private ingestSireaderLifecycle(type: SireaderLifecycleType, atMs: number, bookUrl?: string): void {
        const governance = this.sireaderIntegration;
        if (!governance.enabled || !governance.itemId || this.disposed || this.disposing || !this.acceptingOperations) {
            /* T-1995 傻瓜式联动：来源事件到达但从未绑定时，自动找到/创建项目并启用；
               显式停用（itemId 仍在）不受影响，每来源每会话只尝试一次。 */
            if (!governance.itemId) this.ensureIntegrationAutoBound("sireader");
            return;
        }
        if (!this.sireaderTracker) {
            this.sireaderTracker = new SireaderFocusTracker({
                toLocalDate: (ms) => dateKey(new Date(ms)),
                nextMidnight: (ms) => {
                    const at = new Date(ms);
                    return new Date(at.getFullYear(), at.getMonth(), at.getDate() + 1).getTime();
                },
            });
        }
        const tracker = this.sireaderTracker;
        const sessionStartedAt = tracker.sessionStartedAt;
        const segments = tracker.handle(type, atMs, bookUrl);
        if (segments.length && sessionStartedAt !== undefined) void this.writeSireaderSegments(segments, governance.itemId, sessionStartedAt, atMs);
    }

    /* A focus session yields one event per local day. Identity uses exact start time and day. */
    private async writeSireaderSegments(segments: ReadonlyArray<SireaderSegment>, expectedItemId: string, sessionStartedAt: number, endedAt: number): Promise<void> {
        const governance = this.sireaderIntegration;
        if (!governance.enabled || !governance.itemId || governance.itemId !== expectedItemId) return;
        if (!this.hasMinuteTarget(governance.itemId)) return;
        const item = getActiveItemById(this.store, governance.itemId);
        if (!item) return;
        const generation = this.sireaderGeneration;
        for (const segment of segments) {
            if (segment.minutes <= 0 || !this.hasMinuteTargetOnDate(governance.itemId, segment.localDate)) continue;
            const externalRef = buildSireaderExternalRef(governance.itemId, segment.localDate, sessionStartedAt);
            if (!externalRef || this.store.events.some((event) => event.source === "sireader" && event.externalRef === externalRef)
                || this.store.eventTombstones.some((tombstone) => tombstone.itemId === governance.itemId && tombstone.source === "sireader" && tombstone.externalRef === externalRef)) continue;
            const fingerprint = this.revisionFingerprint(item, calendarDateFromKey(segment.localDate));
            const moment = {occurredAt: new Date(endedAt).toISOString(), localDate: segment.localDate};
            const note = segment.bookTitle ? `#思阅阅读 《${segment.bookTitle}》` : undefined;
            const recorded = await this.enqueueMutation(() => {
                /* T-1684：写前复核思阅代际、启用态与目标 ID，迟到片段拒绝写入。 */
                if (this.disposed || this.disposing || !this.acceptingOperations || this.sireaderGeneration !== generation) return Promise.resolve(undefined);
                if (this.sireaderIntegration !== governance || !this.sireaderIntegration.enabled || this.sireaderIntegration.itemId !== expectedItemId) return Promise.resolve(undefined);
                return this.recordExternalEvent({itemId: this.sireaderIntegration.itemId, value: segment.minutes, source: "sireader", externalRef, ...(note ? {note} : {})}, moment, fingerprint);
            });
            if (recorded) {
                this.invalidateSummary();
                this.renderBackgroundUpdate();
            }
        }
    }

    /* T-1403 健康收件箱：轮询用户绑定文档，解析「health:指标:日期 数值」行，幂等入库（source api）。
       同 metric+日期 只入一条（外部自动化经公开 API 的既定语义）；行保留在文档中由用户归档。 */
    /* contract anchor: private async ingestHealthInbox(preview = false) */
    private async ingestHealthInbox(preview = false, reason: SourceTriggerReason = "interval"): Promise<void> {
        const governance = this.healthInbox;
        if ((!governance.enabled && !preview) || this.disposed || this.disposing || !this.acceptingOperations || !this.storageReady) return;
        if (!preview && typeof document !== "undefined" && document.hidden) return;
        /* T-1996 零配置健康收件箱：未配置 docId 时只读查询今日日记文档（create=false，严禁后台自动新建空日记）。 */
        let docId = governance.docId;
        if (!docId) {
            const fallback = await this.resolveJournalTarget(this.journalIntegrationPref, false);
            docId = fallback.docId;
        }
        if (!docId) return;
        /* T-1659：统一来源调度与退避检查（不可见省电跳过、退避等待与回焦防抖）。 */
        if (!preview && typeof evaluateSourceTrigger === "function" && this.sourceStates?.health && this.sourceConfigs?.health) {
            const isVisible = typeof document === "undefined" || !document.hidden;
            const evalResult = evaluateSourceTrigger(this.sourceStates.health, this.sourceConfigs.health, Date.now(), reason, isVisible);
            if (!evalResult.allowed) return;
            this.sourceStates.health = recordSourceAttempt(this.sourceStates.health, Date.now());
        }
        /* T-1853：在行请求并发门——同源进行中摄取直接复用，预览等待前序完成。 */
        if (this.healthInFlight) {
            if (!preview) return this.healthInFlight;
            await this.healthInFlight.catch(() => undefined);
            if (this.disposed || this.disposing || !this.acceptingOperations) return;
        }
        const generation = ++this.healthGeneration;
        const task = (async () => {
            const report = createSourceIngestReport(preview ? "preview" : "ingest");
            if (this.healthGeneration === generation) {
                this.sourceIngestReports.health = report;
            }
            const isCurrent = () => this.healthInbox === governance && !this.disposed && !this.disposing && this.acceptingOperations && this.healthGeneration === generation;
            if (!governance.metricBindings.length) { report.outcome = "not-configured"; return; }
            const currentFingerprint = getHealthInboxFingerprint(governance);
            if (this.healthScanFingerprint !== currentFingerprint) {
                if (!preview) {
                    this.healthScanFingerprint = currentFingerprint;
                }
                this.healthScanCursor = "";
            }
            try {
            /* T-1629 / T-1852：有界分页扫描——代际指纹变更复位游标，整页读满推进游标续读，短页收尾复位。 */
            const scan = await scanBoundedPages({
                cursor: this.healthScanCursor,
                windowSize: HEALTH_INBOX_MAX_ROWS,
                maxPages: SOURCE_SCAN_MAX_PAGES,
                fetchPage: (cursor) => this.kernelPost("/api/query/sql", {stmt: `SELECT id, content FROM blocks WHERE root_id = '${String(docId).replace(/'/g, "''")}' AND content LIKE 'health:%'${blockIdCursorClause(cursor)} ORDER BY id ASC LIMIT ${HEALTH_INBOX_MAX_ROWS}`}).then((response) => {
                    if ((response as {code?: number})?.code !== 0 || !Array.isArray((response as {data?: unknown}).data)) throw new Error("health-scan-read-failed");
                    return (response as {data: Array<{id?: string; content?: string}>}).data;
                }),
                rowId: (row) => (typeof row?.id === "string" ? row.id : undefined),
            });
            if (!isCurrent()) return;
            if (!preview) {
                this.healthScanCursor = scan.cursor;
                this.healthScanFingerprint = currentFingerprint;
            }
            const rows = scan.rows;
            report.scanned = rows.length;
            report.windowFull = scan.advanced;
            const validRows = rows.filter((row) => Boolean(parseHealthInboxLine(row?.content))).length;
            const entries = parseHealthInboxRows(rows);
            report.matched = entries.length;
            report.invalid = rows.length - validRows;
            report.duplicate = validRows - entries.length;
            const todayKey = dateKey(currentCalendarDate());
            for (const entry of entries) {
                /* Health lines may backfill history, but a future date is never a
                   valid completed day and must not be written into the store. */
                if (entry.localDate > todayKey) { report.blocked += 1; continue; }
                /* T-1486 按项目映射：同指标投递全部挂载项目（身份含 itemId，各自幂等互不顶账）。 */
                for (const target of governance.metricBindings.filter((binding) => binding.metric === entry.metric)) {
                    const itemId = target.itemId;
                    if (!itemId) { report.blocked += 1; continue; }
                    if (!this.hasHealthTarget(itemId, entry.metric)) { report.blocked += 1; continue; }
                    if (!this.hasHealthTargetOnDate(itemId, entry.metric, entry.localDate)) { report.blocked += 1; continue; }
                    const item = getActiveItemById(this.store, itemId);
                    if (!item) { report.blocked += 1; continue; }
                    /* 身份含 itemId：同日换绑项目不互相顶账；同项目同日重复行幂等跳过。 */
                    const externalRef = `health:${itemId}:${entry.metric}:${entry.localDate}`;
                    if (this.store.events.some((event) => event.source === "api" && event.itemId === itemId && event.externalRef === externalRef)) { report.duplicate += 1; continue; }
                    if (this.store.eventTombstones.some((tombstone) => tombstone.source === "api" && tombstone.itemId === itemId && tombstone.externalRef === externalRef)) { report.tombstoned += 1; continue; }
                    report.planned += 1;
                    if (preview) continue;
                    const fingerprint = this.revisionFingerprint(item, calendarDateFromKey(entry.localDate));
                    const moment = {occurredAt: new Date().toISOString(), localDate: entry.localDate};
                    const writeOutcome: ExternalWriteOutcome = {};
                    const recorded = await this.enqueueMutation(() => {
                        /* T-1684：写前动态复核代际、启用态、目标文档与当前指标映射，迟到响应拒绝写入。 */
                        if (!isCurrent()) return Promise.resolve(undefined);
                        const currentGov = this.healthInbox;
                        if (!currentGov.enabled || currentGov.docId !== governance.docId) return Promise.resolve(undefined);
                        const currentFingerprintNow = getHealthInboxFingerprint(currentGov);
                        if (currentFingerprintNow !== currentFingerprint) return Promise.resolve(undefined);
                        const activeBinding = currentGov.metricBindings.find((binding) => binding.metric === entry.metric);
                        if (!activeBinding || activeBinding.itemId !== itemId) return Promise.resolve(undefined);
                        return this.recordExternalEvent({itemId, value: entry.value, source: "api", externalRef}, moment, fingerprint, writeOutcome);
                    });
                    if (!isCurrent()) return;
                    if (recorded) {
                        report.written += 1;
                        this.invalidateSummary();
                        this.renderBackgroundUpdate();
                    } else if (writeOutcome.reason === "storage-failed") report.storageRetryable += 1;
                    else report.blocked += 1;
                }
            }
	            } catch { report.outcome = report.scanned ? "write-failed" : "read-failed"; }
		            if (!preview && typeof recordSourceSuccess === "function" && this.sourceStates?.health && this.sourceConfigs?.health) {
		                if (report.outcome === "read-failed" || report.outcome === "write-failed") {
		                    this.sourceStates.health = recordSourceFailure(this.sourceStates.health, Date.now(), this.sourceConfigs.health);
		                } else {
		                    this.sourceStates.health = recordSourceSuccess(this.sourceStates.health, Date.now(), this.sourceConfigs.health);
		                }
		            }
	            if (this.healthGeneration === generation) {
	                this.sourceIngestReports.health = report;
	            }
        })();
        if (!preview) {
            this.healthInFlight = task;
        }
        try {
            await task;
        } finally {
            if (this.healthInFlight === task) {
                this.healthInFlight = undefined;
            }
        }
    }

    /* T-1500 笔记推导打卡：只执行内置 SELECT，解析显式 frontmatter/tag 完成信号。
       查询结果不写回笔记；同日手动事件优先，notequery externalRef 负责重放幂等。 */
    /* contract anchor: private async ingestNoteQuery(preview = false) */
    private async ingestNoteQuery(preview = false, reason: SourceTriggerReason = "interval"): Promise<void> {
        const governanceRef = this.noteQuery;
        const governance = normalizeNoteQueryPreference(governanceRef);
        if ((!governance.enabled && !preview) || this.disposed || this.disposing || !this.acceptingOperations || !this.storageReady) return;
        if (!preview && typeof document !== "undefined" && document.hidden) return;
        /* T-1659：统一来源调度与退避检查（不可见省电跳过、退避等待与回焦防抖）。 */
        if (!preview && typeof evaluateSourceTrigger === "function" && this.sourceStates?.notequery && this.sourceConfigs?.notequery) {
            const isVisible = typeof document === "undefined" || !document.hidden;
            const evalResult = evaluateSourceTrigger(this.sourceStates.notequery, this.sourceConfigs.notequery, Date.now(), reason, isVisible);
            if (!evalResult.allowed) return;
            this.sourceStates.notequery = recordSourceAttempt(this.sourceStates.notequery, Date.now());
        }
        /* T-1853：在行请求并发门——同源进行中摄取直接复用，预览等待前序完成。 */
        if (this.noteQueryInFlight) {
            if (!preview) return this.noteQueryInFlight;
            await this.noteQueryInFlight.catch(() => undefined);
            if (this.disposed || this.disposing || !this.acceptingOperations) return;
        }
        const generation = ++this.noteQueryGeneration;
        const task = (async () => {
            const report = createSourceIngestReport(preview ? "preview" : "ingest");
            if (this.noteQueryGeneration === generation) {
                this.sourceIngestReports.notequery = report;
            }
            const isCurrent = () => this.noteQuery === governanceRef && !this.disposed && !this.disposing && this.acceptingOperations && this.noteQueryGeneration === generation;
            const statement = buildNoteQuerySql(governance);
            if (!statement) { report.outcome = "not-configured"; return; }
            const currentFingerprint = getNoteQueryFingerprint(governance);
            if (this.noteQueryScanFingerprint !== currentFingerprint) {
                if (!preview) {
                    this.noteQueryScanFingerprint = currentFingerprint;
                }
                this.noteQueryScanCursor = "";
            }
            /* T-1629 / T-1852：有界分页扫描——buildNoteQuerySql 原生游标参数（afterBlockId）代际复位接线。 */
            const scan = await scanBoundedPages({
                cursor: this.noteQueryScanCursor,
                windowSize: NOTE_QUERY_MAX_ROWS,
                maxPages: SOURCE_SCAN_MAX_PAGES,
                fetchPage: (cursor) => this.kernelPost("/api/query/sql", {stmt: buildNoteQuerySql(governance, cursor)}).then((response) => {
                    if (!response || (response as {code?: number}).code !== 0 || !Array.isArray((response as {data?: unknown}).data)) throw new Error("notequery-scan-read-failed");
                    return (response as {data: NoteQueryRow[]}).data;
                }),
                rowId: (row) => (typeof row?.id === "string" ? row.id : undefined),
            }).catch(() => undefined);
            if (!scan) { report.outcome = "read-failed"; return; }
            if (!isCurrent()) return;
            if (!preview) {
                this.noteQueryScanCursor = scan.cursor;
                this.noteQueryScanFingerprint = currentFingerprint;
            }
            const scanRows = scan.rows;
            report.scanned = scanRows.length;
            report.windowFull = scan.advanced;
            const entries = parseNoteQueryRows(scanRows, governance);
            report.matched = entries.length;
            report.unmatched = Math.max(0, report.scanned - entries.length);
            const todayKey = dateKey(currentCalendarDate());
            for (const entry of entries) {
                if (entry.localDate > todayKey) { report.blocked += 1; continue; }
                const item = getActiveItemById(this.store, governance.itemId);
                if (!item) { report.blocked += 1; continue; }
                const decision = noteQueryIngestDecision(this.store.events, this.store.eventTombstones, entry, governance.itemId);
                if (decision === "duplicate") { report.duplicate += 1; continue; }
                if (decision === "tombstoned") { report.tombstoned += 1; continue; }
                if (decision === "manual-conflict") { report.manualConflict += 1; continue; }
                report.planned += 1;
                if (preview) continue;
                const fingerprint = this.revisionFingerprint(item, calendarDateFromKey(entry.localDate));
                const moment = {occurredAt: new Date().toISOString(), localDate: entry.localDate};
                const writeOutcome: ExternalWriteOutcome = {};
                const recorded = await this.enqueueMutation(() => {
                    /* T-1684：写前动态复核代际、启用态、目标项目与查询指纹，迟到响应拒绝写入。 */
                    if (!isCurrent()) return Promise.resolve(undefined);
                    const currentGov = normalizeNoteQueryPreference(this.noteQuery);
                    if (!currentGov.enabled || currentGov.itemId !== governance.itemId) return Promise.resolve(undefined);
                    const currentFp = getNoteQueryFingerprint(currentGov);
                    if (currentFp !== currentFingerprint) return Promise.resolve(undefined);
                    return this.recordExternalEvent({itemId: governance.itemId, value: entry.value, source: "api", externalRef: entry.externalRef, note: entry.note}, moment, fingerprint, writeOutcome);
                }).catch(() => { report.outcome = "write-failed"; return undefined; });
                if (!isCurrent()) return;
                if (recorded) {
                    report.written += 1;
                    this.invalidateSummary();
                    this.renderBackgroundUpdate();
                } else if (writeOutcome.reason === "storage-failed") report.storageRetryable += 1;
                else report.blocked += 1;
	            }
		            if (!preview && typeof recordSourceSuccess === "function" && this.sourceStates?.notequery && this.sourceConfigs?.notequery) {
		                if (report.outcome === "read-failed" || report.outcome === "write-failed") {
		                    this.sourceStates.notequery = recordSourceFailure(this.sourceStates.notequery, Date.now(), this.sourceConfigs.notequery);
		                } else {
		                    this.sourceStates.notequery = recordSourceSuccess(this.sourceStates.notequery, Date.now(), this.sourceConfigs.notequery);
		                }
		            }
	            if (this.noteQueryGeneration === generation) {
	                this.sourceIngestReports.notequery = report;
	            }
        })();
        if (!preview) {
            this.noteQueryInFlight = task;
        }
        try {
            await task;
        } finally {
            if (this.noteQueryInFlight === task) {
                this.noteQueryInFlight = undefined;
            }
        }
    }

    /* T-1402 微信读书：官方 Agent API 拉取每日阅读分钟 → 阈值结算 → 每日一次幂等写入（opt-in 默认关）。
       出站走内核公开转发接口 /api/network/forwardProxy（headers 为键值映射数组、payload 直接给 JSON
       对象、timeout 毫秒——kernel/api/network.go 官方契约）；断网/失败静默降级（结果记内存态供设置
       页显示），Key 只进本次转发的鉴权头，不落日志、不入导出、不进任何文档。 */
    /* 微信读书网关出站（经内核转发代理 /api/network/forwardProxy，官方契约 network.go）：
       统一鉴权头与超时；返回解析后的网关信封与 HTTP 状态（Key 只进本次鉴权头）。
       T-1854：18s 客户端超时竞态守卫 + 卸载阻断，杜绝内核转发挂起或无响应导致调用方永久等待。 */
    private async wereadGateway(body: Record<string, unknown>): Promise<{payload?: unknown; status?: number}> {
        if (this.disposed || this.disposing) {
            return {status: 0};
        }
        const apiKey = resolveWereadApiKey(this.wereadIntegration.apiKey, this);
        if (!isWereadApiKey(apiKey)) {
            return {status: 0};
        }
        let timer: ReturnType<typeof setTimeout> | undefined;
        const timeoutPromise = new Promise<undefined>((resolve) => {
            timer = setTimeout(() => resolve(undefined), WEREAD_CLIENT_TIMEOUT_MS);
        });
        const forwardPromise = fetchSyncPost("/api/network/forwardProxy", {
            url: WEREAD_GATEWAY_URL,
            method: "POST",
            headers: [{"Content-Type": "application/json"}, {Authorization: `Bearer ${apiKey}`}],
            payload: body,
            timeout: 15000,
            redirect: true,
        }).catch(() => undefined);
        const response = await Promise.race([
            forwardPromise,
            timeoutPromise,
        ]).finally(() => {
            if (timer) clearTimeout(timer);
        });
        const data = (response as {data?: {status?: number; body?: unknown}} | undefined)?.data;
        if (typeof data?.body !== "string") return {status: data?.status};
        try {
            return {payload: JSON.parse(data.body), status: data?.status};
        } catch {
            return {status: data?.status};
        }
    }

    private wereadNotesCheckpoint?: {date: string; tally: number; scannedBookIds: Set<string>};

    private async ingestWeread(reason: SourceTriggerReason = "interval"): Promise<number> {
        const governance = this.wereadIntegration;
        const resolvedKey = resolveWereadApiKey(governance.apiKey, this);
        if (!governance.enabled || !governance.itemId || !isWereadApiKey(resolvedKey) || this.disposed || this.disposing || !this.acceptingOperations || !this.storageReady) {
            /* T-1995 傻瓜式联动：已启用但从未绑定项目（itemId 为空）时自动找到/创建并绑定；
               未配 Key 或显式停用（itemId 仍在）不越权。 */
            if (governance.enabled && !governance.itemId) this.ensureIntegrationAutoBound("weread");
            return 0;
        }
        if (typeof document !== "undefined" && document.hidden) return 0;
        /* T-1659：统一来源调度与退避检查（不可见省电跳过、退避等待与回焦防抖）。 */
        const isVisible = typeof document === "undefined" || !document.hidden;
        if (typeof evaluateSourceTrigger === "function" && this.sourceStates?.weread && this.sourceConfigs?.weread) {
            const evalResult = evaluateSourceTrigger(this.sourceStates.weread, this.sourceConfigs.weread, Date.now(), reason, isVisible);
            if (!evalResult.allowed) return 0;
            this.sourceStates.weread = recordSourceAttempt(this.sourceStates.weread, Date.now());
        }
        /* T-1853：在行请求并发门——进行中的微信读书摄取直接复用 */
        if (this.wereadInFlight) {
            return this.wereadInFlight;
        }
        const generation = ++this.wereadGeneration;
        const task = (async () => {
            const isCurrent = () => this.wereadIntegration === governance && !this.disposed && !this.disposing && this.acceptingOperations && this.wereadGeneration === generation;
            /* 时长目标失效时仍继续拉取完读/笔记目标；三条链路绑定相互独立。 */
            const item = getActiveItemById(this.store, governance.itemId);
            const durationItem = item && this.hasMinuteTarget(governance.itemId) ? item : undefined;
            const wereadMod = await loadWereadAdapter();
            if (!wereadMod) return 0;
            const gateway = await this.wereadGateway(wereadMod.buildWereadReadDetailRequest());
            if (!isCurrent()) return 0;
            const outcome = wereadMod.ingestWereadReadDetail(gateway.payload, {
                today: dateKey(currentCalendarDate()),
                /* 官方 readdata.md：readTimes/dailyReadTimes 的 key 均为分桶起始 unix 秒。 */
                toLocalDateFromUnix: (seconds) => dateKey(new Date(seconds * 1000)),
            });
            let written = 0;
            let storageRetryable = 0;
            if (!outcome.ok) {
                const status = typeof gateway.status === "number" && gateway.status !== 200 ? ` (HTTP ${gateway.status})` : "";
                this.wereadLastPull = {ok: false, days: 0, written: 0, error: `${outcome.message || "pull failed"}${status}`, upgrade: outcome.upgrade};
            } else if (durationItem) {
                const refFor = (localDate: string) => wereadMod.buildWereadExternalRef(governance.itemId, localDate);
                const alreadyWritten = (ref: string) => Boolean(ref) && this.store.events.some((event) => event.source === "weread" && event.externalRef === ref);
                const tombstoned = (ref: string) => Boolean(ref) && this.store.eventTombstones.some((tombstone) => tombstone.itemId === governance.itemId && tombstone.source === "weread" && tombstone.externalRef === ref);
                /* 结算按「当日累计分钟」过阈值才算资格日（与思阅/思播同一结算层，D-261 口径）。 */
                const settlement = settleSegmentsToDays(
                    outcome.days.map((day) => ({externalRef: refFor(day.localDate), localDate: day.localDate, value: day.minutes})),
                    normalizeSourceGovernance({enabled: true, thresholdValue: governance.thresholdMinutes, itemIds: [governance.itemId]}),
                    outcome.days.map((day) => refFor(day.localDate)).filter((ref) => alreadyWritten(ref)),
                );
                for (const day of settlement.days) {
                    if (!day.qualifies) continue;
                    if (!this.hasMinuteTargetOnDate(governance.itemId, day.localDate)) continue;
                    const externalRef = refFor(day.localDate);
                    if (!externalRef || alreadyWritten(externalRef) || tombstoned(externalRef)) continue;
	                    const fingerprint = this.revisionFingerprint(durationItem, calendarDateFromKey(day.localDate));
	                    const moment = resolveSourceActionMoment(day.localDate, undefined, new Date().toISOString());
	                    const writeOutcome: ExternalWriteOutcome = {};
                    const recorded = await this.enqueueMutation(() => {
                        /* T-1684：写前动态复核代际、启用态与当前目标项目，迟到响应拒绝写入。 */
                        if (!isCurrent() || !governance.enabled) return Promise.resolve(undefined);
                        if (!this.wereadIntegration.enabled || this.wereadIntegration.itemId !== governance.itemId) return Promise.resolve(undefined);
                        return this.recordExternalEvent({itemId: governance.itemId, value: day.countedValue, source: "weread", externalRef}, moment, fingerprint, writeOutcome);
                    });
                    if (!isCurrent()) return written;
                    if (recorded) {
                        written += 1;
                        this.invalidateSummary();
                        this.renderBackgroundUpdate();
                    } else if (writeOutcome.reason === "storage-failed") storageRetryable += 1;
                }
            }
            if (outcome.ok) this.wereadLastPull = {ok: true, days: outcome.days.length, written, ...(storageRetryable ? {pendingRetryable: storageRetryable} : {})};
            /* T-1630：官方升级停用口径——upgrade 出现即阻断本轮全部链路（含完读/笔记），
               无论时长读取成功与否；lastPull 如实记录升级信息。 */
            const wereadUpgradeBlocked = (upgrade: unknown) => wereadMod.wereadUpgradeBlocked(upgrade);
            if (wereadUpgradeBlocked(outcome.upgrade)) {
                this.wereadLastPull = outcome.ok
                    ? {ok: true, days: outcome.days.length, written, upgrade: outcome.upgrade}
                    : {ok: false, days: 0, written: 0, error: outcome.message || "pull failed", upgrade: outcome.upgrade};
                return written;
            }
            const todayKey = dateKey(currentCalendarDate());
            let finished: {written: number; pending: number} = {written: 0, pending: 0};
            let notes: {status: "settled" | "empty" | "incomplete" | "skipped"; tally: number} | undefined;
            if (governance.finishItemId) finished = await this.ingestWereadFinished(generation);
            const yesterday = addDays(todayKey, -1);
            if (governance.notesItemId && yesterday) notes = await this.ingestWereadNotes(yesterday, generation);
            /* 配置在完读/笔记链路期间可能被换绑；不得把旧配置的摘要写回设置状态。 */
            if (!isCurrent()) return written;
            /* 三链路聚合（additive）：整体 ok 仍仅反映时长链路（来源卡状态行契约不变），
               完读/笔记各自状态随结果携带，不再把局部成功说成全成功。 */
	            if (outcome.ok && this.wereadGeneration === generation) {
	                const base = this.wereadLastPull && this.wereadLastPull.ok ? this.wereadLastPull : {ok: true as const, days: outcome.days.length, written};
	                this.wereadLastPull = {...base, finished, ...(notes ? {notes} : {})};
		                if (typeof recordSourceSuccess === "function" && this.sourceStates?.weread && this.sourceConfigs?.weread) {
		                    this.sourceStates.weread = recordSourceSuccess(this.sourceStates.weread, Date.now(), this.sourceConfigs.weread);
		                }
		            } else if (!outcome.ok) {
		                if (typeof recordSourceFailure === "function" && this.sourceStates?.weread && this.sourceConfigs?.weread) {
		                    this.sourceStates.weread = recordSourceFailure(this.sourceStates.weread, Date.now(), this.sourceConfigs.weread);
		                }
		            }
	            return written;
        })();
        this.wereadInFlight = task;
        try {
            return await task;
        } finally {
            if (this.wereadInFlight === task) {
                this.wereadInFlight = undefined;
            }
        }
    }

    /* T-1402 第二批次：完读事件——书架 finishReading 旗标 → /book/getprogress 核实
       progress=100 + finishTime → 每本书幂等记一次（value=1，书名只进本地事件备注，
       不进 externalRef）。有界：每轮至多核实 10 本新书；albums 的 finish 是「系列完结」
       非个人读完，不纳入；已写入或已墓碑（前缀匹配）的书跳过；失败静默下轮重试。 */
    /** T-1630：完读链路——返回本轮写入数与仍待重试数（超 10 本上限/网关或解析失败的书）。 */
    private async ingestWereadFinished(generation?: number): Promise<{written: number; pending: number}> {
        const governance = this.wereadIntegration;
        if (!governance.enabled || !governance.finishItemId || this.disposed || this.disposing || !this.acceptingOperations || !this.storageReady) return {written: 0, pending: 0};
        if (generation !== undefined && this.wereadGeneration !== generation) return {written: 0, pending: 0};
        const item = getActiveItemById(this.store, governance.finishItemId);
        if (!item) return {written: 0, pending: 0};
        const wereadMod = await loadWereadAdapter();
        if (!wereadMod) return {written: 0, pending: 0};
        const toLocalDateFromUnix = (seconds: number) => dateKey(new Date(seconds * 1000));
        const shelf = await this.wereadGateway(wereadMod.buildWereadShelfRequest());
        if (this.wereadIntegration !== governance || (generation !== undefined && this.wereadGeneration !== generation)) return {written: 0, pending: 0};
        const finishedBooks = wereadMod.parseWereadFinishedBooks(shelf.payload).filter((book) => {
            const prefix = wereadFinishRefPrefix(governance.finishItemId, book.bookId);
            if (!prefix) return false;
            if (this.store.events.some((event) => typeof event.externalRef === "string" && event.externalRef.startsWith(prefix))) return false;
            if (this.store.eventTombstones.some((tombstone) => tombstone.source === "weread" && typeof tombstone.externalRef === "string" && tombstone.externalRef.startsWith(prefix))) return false;
            return true;
        });
        let written = 0;
        /* 有界：每轮至多核实 10 本新书；网关失败（payload 缺失）或未核实完成的书计入
           pending——身份未写即保留下一轮重试机会，不丢书、不假成功。 */
        let pending = Math.max(0, finishedBooks.length - 10);
        for (const book of finishedBooks.slice(0, 10)) {
            const progress = await this.wereadGateway(wereadMod.buildWereadBookProgressRequest(book.bookId));
            if (this.wereadIntegration !== governance || (generation !== undefined && this.wereadGeneration !== generation)) return {written, pending};
            const outcome = wereadMod.parseWereadBookProgress(progress.payload, {toLocalDateFromUnix, today: dateKey(currentCalendarDate())});
            if (!progress.payload) { pending += 1; continue; }
            if (!outcome.finished || !outcome.localDate) continue;
            const externalRef = wereadMod.buildWereadFinishRef(governance.finishItemId, book.bookId, outcome.localDate);
            if (!externalRef) continue;
            const fingerprint = this.revisionFingerprint(item, calendarDateFromKey(outcome.localDate));
            const moment = {occurredAt: new Date().toISOString(), localDate: outcome.localDate};
            const recorded = await this.enqueueMutation(() => {
                /* T-1684：写前复核完读链路代际、启用态与目标项目，迟到响应拒绝写入。 */
                if (this.wereadIntegration !== governance || !governance.enabled || (generation !== undefined && this.wereadGeneration !== generation)) return Promise.resolve(undefined);
                if (!this.wereadIntegration.enabled || this.wereadIntegration.finishItemId !== governance.finishItemId) return Promise.resolve(undefined);
                return this.recordExternalEvent({itemId: governance.finishItemId, value: 1, source: "weread", externalRef, note: book.title}, moment, fingerprint);
            });
            if (recorded) {
                written += 1;
                this.invalidateSummary();
                this.renderBackgroundUpdate();
            }
        }
        return {written, pending};
    }

    /* T-1402 第三批次：笔记计数（划线 + 想法/点评）——notebooks 概览筛出最近有笔记
       活动的书（sort 落在昨天及之后；sort=最近笔记时间，更早的书不可能有昨日笔记）→
       bookmarklist/review-list 按 createTime 逐日统计 → 只结算「昨天」这个完整日
       （今天未满不写，宁少记不多记）。有界：概览至多 5 页（官方 lastSort 游标），
       每轮至多核实 10 本书；已写入或已墓碑的当日身份直接跳过。 */
    /* T-1630：笔记链路——分页触顶或网关失败（payload 缺失）=未完整，tally 不可信；
       settleWereadNotes 门：未完整不写每日身份（身份一经写入即锁定当日补算机会），
       保留下一轮从头重算。返回结算状态供三链路聚合。 */
    private async ingestWereadNotes(yesterdayLocalDate: string, generation?: number): Promise<{status: "settled" | "empty" | "incomplete" | "skipped"; tally: number}> {
        const governance = this.wereadIntegration;
        if (!governance.enabled || !governance.notesItemId || this.disposed || this.disposing || !this.acceptingOperations || !this.storageReady) return {status: "skipped", tally: 0};
        if (generation !== undefined && this.wereadGeneration !== generation) return {status: "skipped", tally: 0};
        const isCurrent = () => this.wereadIntegration === governance && !this.disposed && !this.disposing && this.acceptingOperations && (generation === undefined || this.wereadGeneration === generation);
        const wereadMod = await loadWereadAdapter();
        if (!wereadMod) return {status: "skipped", tally: 0};
        const item = getActiveItemById(this.store, governance.notesItemId);
        if (!item) return {status: "skipped", tally: 0};
        const notesRef = wereadMod.buildWereadNotesRef(governance.notesItemId, yesterdayLocalDate);
        if (!notesRef) return {status: "skipped", tally: 0};
        if (this.store.events.some((event) => event.source === "weread" && event.externalRef === notesRef)) return {status: "skipped", tally: 0};
        if (this.store.eventTombstones.some((tombstone) => tombstone.itemId === governance.notesItemId && tombstone.source === "weread" && tombstone.externalRef === notesRef)) return {status: "skipped", tally: 0};
        const toLocalDateFromUnix = (seconds: number) => dateKey(new Date(seconds * 1000));
        const todayKey = dateKey(currentCalendarDate());
        let lastSort: number | undefined;
        const activeBooks: string[] = [];
        let complete = true;
        for (let page = 0; page < 5; page += 1) {
            const pageResult = await this.wereadGateway(wereadMod.buildWereadNotebooksRequest(100, lastSort));
            if (!isCurrent()) return {status: "skipped", tally: 0};
            /* 网关失败（payload 缺失）≠空数据——标记未完整，tally 不可信。 */
            if (!pageResult.payload) { complete = false; break; }
            const parsed = wereadMod.parseWereadNotebookPage(pageResult.payload);
            for (const entry of parsed.books) {
                if (toLocalDateFromUnix(entry.recentSort) >= yesterdayLocalDate && !activeBooks.includes(entry.bookId)) activeBooks.push(entry.bookId);
            }
            if (!parsed.hasMore || !parsed.books.length) break;
            if (page === 4) { complete = false; break; }
            lastSort = parsed.books[parsed.books.length - 1].recentSort;
        }
        if (!this.wereadNotesCheckpoint || this.wereadNotesCheckpoint.date !== yesterdayLocalDate) {
            this.wereadNotesCheckpoint = {date: yesterdayLocalDate, tally: 0, scannedBookIds: new Set<string>()};
        }
        const checkpoint = this.wereadNotesCheckpoint;
        const pendingBooks = activeBooks.filter((bookId) => !checkpoint.scannedBookIds.has(bookId));
        if (pendingBooks.length > 10) complete = false;
        for (const bookId of pendingBooks.slice(0, 10)) {
            /* 划线（bookmarklist 服务端已滤书签）+ 想法/点评（review/list/mine，官方
               synckey 游标，至多 3 页），同书同日合并计入。支持 >10 本书按批增量续扫。 */
            let bookTally = 0;
            const bookmarkList = await this.wereadGateway(wereadMod.buildWereadBookmarkListRequest(bookId));
            if (!isCurrent()) return {status: "skipped", tally: 0};
            if (!bookmarkList.payload) { complete = false; break; }
            const counts = wereadMod.parseWereadHighlightTally(bookmarkList.payload, {toLocalDateFromUnix, today: todayKey});
            bookTally += counts.byDate.get(yesterdayLocalDate) || 0;
            let reviewSynckey: number | undefined;
            let reviewSettled = false;
            for (let page = 0; page < 3; page += 1) {
                const reviewPage = await this.wereadGateway(wereadMod.buildWereadReviewListRequest(bookId, reviewSynckey, 50));
                if (!isCurrent()) return {status: "skipped", tally: 0};
                if (!reviewPage.payload) { complete = false; break; }
                const reviews = wereadMod.parseWereadReviewTally(reviewPage.payload, {toLocalDateFromUnix, today: todayKey});
                bookTally += reviews.byDate.get(yesterdayLocalDate) || 0;
                if (!reviews.hasMore || reviews.nextSynckey === undefined) { reviewSettled = true; break; }
                if (page === 2) { complete = false; break; }
                reviewSynckey = reviews.nextSynckey;
            }
            if (!reviewSettled) {
                complete = false;
                break;
            }
            checkpoint.tally += bookTally;
            checkpoint.scannedBookIds.add(bookId);
        }
        const tally = checkpoint.tally;
        const scan = {complete, tally, identityExists: false};
        const settleWereadNotes = (scan: any) => wereadMod.settleWereadNotes(scan);
        const decision = settleWereadNotes(scan);
        if (decision.action !== "write") {
            if (decision.action === "skip") this.wereadNotesCheckpoint = undefined;
            return {status: decision.action === "retry" ? "incomplete" : "empty", tally: decision.action === "retry" ? 0 : tally};
        }
        const fingerprint = this.revisionFingerprint(item, calendarDateFromKey(yesterdayLocalDate));
        const moment = {occurredAt: new Date().toISOString(), localDate: yesterdayLocalDate};
        const recorded = await this.enqueueMutation(() => {
            /* T-1684：写前复核笔记链路代际、启用态与目标项目，迟到响应拒绝写入。 */
            if (!isCurrent() || !governance.enabled) return Promise.resolve(undefined);
            if (!this.wereadIntegration.enabled || this.wereadIntegration.notesItemId !== governance.notesItemId) return Promise.resolve(undefined);
            return this.recordExternalEvent({itemId: governance.notesItemId, value: decision.value, source: "weread", externalRef: notesRef}, moment, fingerprint);
        });
        if (!isCurrent()) return {status: "skipped", tally: 0};
        if (recorded) {
            this.wereadNotesCheckpoint = undefined;
            this.invalidateSummary();
            this.renderBackgroundUpdate();
        }
        return {status: "settled", tally: decision.value};
    }

    /* 设置页「立即拉取」：同通道摄取并反馈结果；升级提示按官方 skill 文档要求见到即转达。 */
    private async pullWereadNow(): Promise<void> {
        const governance = this.wereadIntegration;
        const resolvedKey = resolveWereadApiKey(governance.apiKey, this);
        if (!governance.itemId || !isWereadApiKey(resolvedKey)) {
            showMessage(t("msg.wereadNeedConfig"));
            return;
        }
        if (!governance.enabled) {
            showMessage(t("msg.wereadPullNeedEnable"));
            return;
        }
        const written = await this.ingestWeread("manual");
        if (this.wereadIntegration !== governance || this.disposed || this.disposing) return;
        const last = this.wereadLastPull;
        if (last && !last.ok) {
            const errorDetail = safeUserErrorDetail(last.error);
            const upgradeDetail = last.upgrade ? safeUserErrorDetail(last.upgrade) : "";
            showMessage(t("msg.wereadPullFail", {message: `${errorDetail}${upgradeDetail ? ` · ${upgradeDetail}` : ""}`}), 4200);
        }
        else showMessage(t("msg.wereadPullDone", {n: written}));
        this.render();
    }

    /* T-1457 叶归 LifeLog：轮询绑定笔记本内今日 Marker 段落，
       时长 = 上一条记录到当前记录的起始差，并归属当前记录；当天第一条无前置记录不记；
       只读用户自己的日记文档（local-only），失败静默。 */
    /* contract anchor: private async ingestYeguif(preview = false) */
    private async ingestYeguif(preview = false, reason: SourceTriggerReason = "interval"): Promise<void> {
        const governance = this.yeguifIntegration;
        if ((!governance.enabled && !preview) || this.disposed || this.disposing || !this.acceptingOperations || !this.storageReady) return;
        if (!preview && typeof document !== "undefined" && document.hidden) return;
        /* T-1659：统一来源调度与退避检查（不可见省电跳过、退避等待与回焦防抖）。 */
        if (!preview && typeof evaluateSourceTrigger === "function" && this.sourceStates?.yeguif && this.sourceConfigs?.yeguif) {
            const isVisible = typeof document === "undefined" || !document.hidden;
            const evalResult = evaluateSourceTrigger(this.sourceStates.yeguif, this.sourceConfigs.yeguif, Date.now(), reason, isVisible);
            if (!evalResult.allowed) return;
            this.sourceStates.yeguif = recordSourceAttempt(this.sourceStates.yeguif, Date.now());
        }
        /* T-1853：在行请求并发门——同源进行中摄取直接复用，预览等待前序完成。 */
        if (this.yeguifInFlight) {
            if (!preview) return this.yeguifInFlight;
            await this.yeguifInFlight.catch(() => undefined);
            if (this.disposed || this.disposing || !this.acceptingOperations) return;
        }
        const generation = ++this.yeguifGeneration;
        const task = (async () => {
            const report = createSourceIngestReport(preview ? "preview" : "ingest");
            if (this.yeguifGeneration === generation) {
                this.sourceIngestReports.yeguif = report;
            }
            const isCurrent = () => this.yeguifIntegration === governance && !this.disposed && !this.disposing && this.acceptingOperations && this.yeguifGeneration === generation;
        const today = dateKey(currentCalendarDate());
        const hasTargets = governance.mappings?.length
            ? governance.mappings.some(mapping => getActiveItemById(this.store, mapping.itemId) && this.hasMinuteTargetOnDate(mapping.itemId, today))
            : this.store.items.some(item => !item.archived && this.hasMinuteTargetOnDate(item.id, today));
        /* T-1996 零配置叶归联动：未显式选择笔记本时，自动回退到日记笔记本或首个打开的笔记本。 */
        let notebookId = governance.notebookId;
        if (!notebookId) {
            notebookId = this.journalIntegrationPref.notebookId;
            if (!notebookId && this.journalNotebooks.length) notebookId = this.journalNotebooks[0].id;
            if (!notebookId) {
                const notebooks = await this.listNotebooksForJournal();
                if (notebooks.length) notebookId = notebooks[0].id;
            }
        }
        if (!notebookId || !hasTargets) { report.outcome = "not-configured"; return; }
        const createdFloor = `${today.replace(/-/g, "")}000000`;
        const yeguifMod = await loadYeguifAdapter();
        if (!yeguifMod) { report.outcome = "read-failed"; return; }
        const currentFingerprint = yeguifMod.getYeguifFingerprint(governance);
        if (this.yeguifScanFingerprint !== currentFingerprint) {
            if (!preview) {
                this.yeguifScanFingerprint = currentFingerprint;
            }
            this.yeguifScanCursor = "";
        }
        const previousCursor = this.yeguifScanCursor;
        /* T-1629 / T-1852：有界分页扫描——代际指纹变更复位游标，多页行累积后一次分组解析，跨页的同文档相邻 Marker
           前置段不因分页丢失（时长归属依赖文档内序列完整）。 */
        const scan = await scanBoundedPages({
            cursor: this.yeguifScanCursor,
            windowSize: YEGUIF_MAX_BLOCKS,
            maxPages: SOURCE_SCAN_MAX_PAGES,
            fetchPage: (cursor) => this.kernelPost("/api/query/sql", {stmt: `SELECT id, content, root_id FROM blocks WHERE type = 'p' AND box = '${String(notebookId).replace(/'/g, "''")}' AND created >= '${createdFloor}' AND (content GLOB '[0-9]:[0-9][0-9]*' OR content GLOB '[0-9][0-9]:[0-9][0-9]*')${blockIdCursorClause(cursor)} ORDER BY id ASC LIMIT ${YEGUIF_MAX_BLOCKS}`}).then((response) => {
                if (!response || (response as {code?: number}).code !== 0 || !Array.isArray((response as {data?: unknown}).data)) throw new Error("yeguif-scan-read-failed");
                return (response as {data: Array<{id?: string; content?: string; root_id?: string}>}).data;
            }),
            rowId: (row) => (typeof row?.id === "string" ? row.id : undefined),
        }).catch(() => undefined);
        if (!scan) { report.outcome = "read-failed"; return; }
        if (!isCurrent()) return;

        /* 跨日待重试块补扫：即使跨过零点（createdFloor 前进到新日期），仍按 blockId 回溯所属文档并补记。 */
        const existingPending = Array.isArray(this.yeguifPendingBlockIds) ? this.yeguifPendingBlockIds : [];
        const validPendingIds = !preview
            ? existingPending.filter((id) => BLOCK_ID_CURSOR_PATTERN.test(id))
            : [];
        const validPendingSet = new Set(validPendingIds);
        const pendingExtraBuckets: Array<{localDate: string; markers: Array<NonNullable<ReturnType<typeof yeguifMod.parseYeguifMarker>>>}> = [];
        let pendingLookupOk = validPendingIds.length === 0;
        const foundPendingIds = new Set<string>();
        const pendingRootIds: string[] = [];
        if (validPendingIds.length > 0) {
            const nbLiteral = String(notebookId).replace(/'/g, "''");
            const idLiterals = validPendingIds.map((id) => `'${id.replace(/'/g, "''")}'`).join(",");
            const rootRes = await this.kernelPost("/api/query/sql", {
                stmt: `SELECT id, root_id FROM blocks WHERE box = '${nbLiteral}' AND id IN (${idLiterals})`,
            }).catch(() => undefined);
            if (!isCurrent()) return;
            if (rootRes && (rootRes as {code?: number}).code === 0 && Array.isArray((rootRes as {data?: unknown}).data)) {
                pendingLookupOk = true;
                const seenRoots = new Set<string>();
                for (const r of (rootRes as {data: Array<{id?: string; root_id?: string}>}).data) {
                    const rowId = typeof r?.id === "string" ? r.id.trim() : "";
                    if (rowId && validPendingSet.has(rowId)) foundPendingIds.add(rowId);
                    const rootId = typeof r?.root_id === "string" ? r.root_id.trim() : "";
                    if (BLOCK_ID_CURSOR_PATTERN.test(rootId) && !seenRoots.has(rootId)) {
                        seenRoots.add(rootId);
                        pendingRootIds.push(rootId);
                    }
                }
            }
        }

        const rows = scan.rows;
        report.scanned = rows.length;
        report.windowFull = scan.advanced;
        const scanRowIds = new Set(rows.map((r) => (typeof r?.id === "string" ? r.id.trim() : "")).filter(Boolean));
        const contextOnlyIds = new Set<string>();
        /* 按文档分组解析 → 当前记录吸收上一条到当前的时长 → 过滤已写/墓碑 → 写入。 */
        const grouped = new Map<string, Array<NonNullable<ReturnType<typeof yeguifMod.parseYeguifMarker>>>>();
        const groupedSeenIds = new Map<string, Set<string>>();
        const pushGroupedMarker = (rootId: string, marker: NonNullable<ReturnType<typeof yeguifMod.parseYeguifMarker>>, isContextOnly = false) => {
            let seen = groupedSeenIds.get(rootId);
            if (!seen) {
                seen = new Set<string>();
                groupedSeenIds.set(rootId, seen);
            }
            if (seen.has(marker.blockId)) return;
            seen.add(marker.blockId);
            if (isContextOnly) contextOnlyIds.add(marker.blockId);
            const bucket = grouped.get(rootId) || [];
            bucket.push(marker);
            grouped.set(rootId, bucket);
        };
        for (const row of rows) {
            if (!row?.id || typeof row.content !== "string" || !row.root_id) { report.invalid += 1; continue; }
            const marker = yeguifMod.parseYeguifMarker(row.id, row.content);
            if (!marker) { report.invalid += 1; continue; }
            pushGroupedMarker(row.root_id, marker, false);
        }

        const scanDocBatch = <T extends {id?: string}>(buildSql: (cursorClause: string) => string) => {
            const scanOptions = {
                cursor: "",
                windowSize: YEGUIF_MAX_BLOCKS,
                maxPages: SOURCE_SCAN_MAX_PAGES,
                fetchPage: (pageCursor: string) => this.kernelPost("/api/query/sql", {
                    stmt: buildSql(blockIdCursorClause(pageCursor)),
                }).then((response) => {
                    if (!response || (response as {code?: number}).code !== 0 || !Array.isArray((response as {data?: unknown}).data)) throw new Error("yeguif-batch-read-failed");
                    return (response as {data: T[]}).data;
                }),
                rowId: (row: T) => (typeof row?.id === "string" ? row.id : undefined),
            };
            return scanBoundedPages(scanOptions);
        };

        /* 多文档交错游标续读时，为本次涉及的文档补齐游标之前的当日 Marker 上下文，防止前置记录被游标截断导致漏记。 */
        if (previousCursor && BLOCK_ID_CURSOR_PATTERN.test(previousCursor) && grouped.size > 0) {
            const nbLiteral = String(notebookId).replace(/'/g, "''");
            const cursorLiteral = previousCursor.replace(/'/g, "''");
            const activeRoots = [...grouped.keys()].filter((id) => BLOCK_ID_CURSOR_PATTERN.test(id));
            for (let i = 0; i < activeRoots.length; i += 40) {
                const rootLiterals = activeRoots.slice(i, i + 40).map((id) => `'${id.replace(/'/g, "''")}'`).join(",");
                const prefixScan = await scanDocBatch<{id?: string; content?: string; root_id?: string}>((cursorClause) =>
                    `SELECT id, content, root_id FROM blocks WHERE type = 'p' AND box = '${nbLiteral}' AND root_id IN (${rootLiterals}) AND created >= '${createdFloor}' AND id <= '${cursorLiteral}' AND (content GLOB '[0-9]:[0-9][0-9]*' OR content GLOB '[0-9][0-9]:[0-9][0-9]*')${cursorClause} ORDER BY id ASC LIMIT ${YEGUIF_MAX_BLOCKS}`
                ).catch(() => undefined);
                if (!isCurrent()) return;
                if (!prefixScan) continue;
                for (const pRow of prefixScan.rows) {
                    if (!pRow?.id || typeof pRow.content !== "string" || !pRow.root_id) continue;
                    const marker = yeguifMod.parseYeguifMarker(pRow.id, pRow.content);
                    if (!marker) continue;
                    pushGroupedMarker(pRow.root_id, marker, !validPendingSet.has(marker.blockId));
                }
            }
        }

        if (pendingRootIds.length > 0) {
            const nbLiteral = String(notebookId).replace(/'/g, "''");
            const pendingDocMap = new Map<string, Map<string, NonNullable<ReturnType<typeof yeguifMod.parseYeguifMarker>>>>();
            for (let i = 0; i < pendingRootIds.length; i += 40) {
                const rootLiterals = pendingRootIds.slice(i, i + 40).map((id) => `'${id.replace(/'/g, "''")}'`).join(",");
                const docScan = await scanDocBatch<{id?: string; content?: string; root_id?: string; created?: string}>((cursorClause) =>
                    `SELECT id, content, root_id, created FROM blocks WHERE type = 'p' AND box = '${nbLiteral}' AND root_id IN (${rootLiterals}) AND (content GLOB '[0-9]:[0-9][0-9]*' OR content GLOB '[0-9][0-9]:[0-9][0-9]*')${cursorClause} ORDER BY id ASC LIMIT ${YEGUIF_MAX_BLOCKS}`
                ).catch(() => undefined);
                if (!isCurrent()) return;
                if (!docScan) continue;
                for (const pRow of docScan.rows) {
                    if (!pRow?.id || typeof pRow.content !== "string" || !pRow.root_id) continue;
                    const marker = yeguifMod.parseYeguifMarker(pRow.id, pRow.content);
                    if (!marker) continue;
                    const rowDate = typeof pRow.created === "string" && /^\d{8}/.test(pRow.created)
                        ? `${pRow.created.slice(0, 4)}-${pRow.created.slice(4, 6)}-${pRow.created.slice(6, 8)}`
                        : today;
                    if (rowDate === today && (!pRow.created || pRow.created >= createdFloor)) {
                        pushGroupedMarker(pRow.root_id, marker, !scanRowIds.has(marker.blockId) && !validPendingSet.has(marker.blockId));
                        continue;
                    }
                    const key = `${pRow.root_id}|${rowDate}`;
                    let byId = pendingDocMap.get(key);
                    if (!byId) {
                        byId = new Map();
                        pendingDocMap.set(key, byId);
                    }
                    if (!byId.has(marker.blockId)) byId.set(marker.blockId, marker);
                }
            }
            for (const [key, byId] of pendingDocMap.entries()) {
                const localDate = key.split("|")[1] || today;
                pendingExtraBuckets.push({localDate, markers: [...byId.values()]});
            }
        }
        const scanFailedBlockIds = new Set<string>();
        const failedBlockIds = new Set<string>();
        const resolvedBlockIds = new Set<string>();
        const processSettledBucket = async (markers: Array<NonNullable<ReturnType<typeof yeguifMod.parseYeguifMarker>>>, entryDate: string, fromScanWindow: boolean) => {
            const settled = yeguifMod.settleYeguifEntries(markers, entryDate);
            if (fromScanWindow) report.matched += settled.filter((e) => !contextOnlyIds.has(e.blockId)).length;
            for (const entry of settled) {
                const isContextOnly = fromScanWindow && contextOnlyIds.has(entry.blockId);
                if (!fromScanWindow && !validPendingSet.has(entry.blockId)) continue;
                const itemId = yeguifMod.resolveYeguifItemId(entry.type, governance.mappings || [], this.store.items.filter((item) => !item.archived && this.hasMinuteTargetOnDate(item.id, entryDate)));
                const item = getActiveItemById(this.store, itemId);
                /* 未配置映射的 LifeLog 项目只保留在叶归自身，不猜测归属。 */
                if (!item || !this.hasMinuteTargetOnDate(itemId, entryDate)) { if (!isContextOnly) report.blocked += 1; resolvedBlockIds.add(entry.blockId); continue; }
                const externalRef = yeguifMod.buildYeguifExternalRef(entry.blockId, entryDate);
                if (!externalRef) { if (!isContextOnly) report.invalid += 1; resolvedBlockIds.add(entry.blockId); continue; }
                if (this.store.events.some((event) => event.source === "yeguif" && event.externalRef === externalRef)) { if (!isContextOnly) report.duplicate += 1; resolvedBlockIds.add(entry.blockId); continue; }
                if (this.store.eventTombstones.some((tombstone) => tombstone.source === "yeguif" && tombstone.externalRef === externalRef)) { if (!isContextOnly) report.tombstoned += 1; resolvedBlockIds.add(entry.blockId); continue; }
                if (!fromScanWindow) report.matched += 1;
                report.planned += 1;
                if (preview) continue;
                const fingerprint = this.revisionFingerprint(item, calendarDateFromKey(entryDate));
                const moment = yeguifMod.buildYeguifActionMoment(entry.localDate, entry.startMinutes, entry.startSecond);
                if (!moment) { report.invalid += 1; resolvedBlockIds.add(entry.blockId); continue; }
                const writeOutcome: ExternalWriteOutcome = {};
                let writeThrew = false;
                const recorded = await this.enqueueMutation(() => {
                    /* T-1684：写前动态复核叶归代际、启用态、目标笔记本、指纹与当前映射解析，迟到响应拒绝写入。 */
                    if (!isCurrent()) return Promise.resolve(undefined);
                    const currentGov = this.yeguifIntegration;
                    if (!currentGov.enabled || (governance.notebookId && currentGov.notebookId !== governance.notebookId)) return Promise.resolve(undefined);
                    const currentFingerprintNow = yeguifMod.getYeguifFingerprint(currentGov);
                    if (currentFingerprintNow !== currentFingerprint) return Promise.resolve(undefined);
                    const activeItemId = yeguifMod.resolveYeguifItemId(entry.type, currentGov.mappings || [], this.store.items.filter((item) => !item.archived && this.hasMinuteTargetOnDate(item.id, entryDate)));
                    if (!activeItemId || activeItemId !== itemId) return Promise.resolve(undefined);
                    return this.recordExternalEvent({itemId, value: entry.minutes, source: "yeguif", externalRef, note: yeguifMod.buildYeguifEventNote(entry.type, entry.text)}, moment, fingerprint, writeOutcome);
                }).catch(() => { writeThrew = true; report.outcome = "write-failed"; return undefined; });
                if (!isCurrent()) return;
                if (recorded) {
                    report.written += 1;
                    resolvedBlockIds.add(entry.blockId);
                    this.invalidateSummary();
                    this.renderBackgroundUpdate();
                } else if (writeOutcome.reason === "storage-failed" || writeThrew) {
                    if (writeOutcome.reason === "storage-failed") report.storageRetryable += 1;
                    failedBlockIds.add(entry.blockId);
                    if (fromScanWindow && scanRowIds.has(entry.blockId)) {
                        scanFailedBlockIds.add(entry.blockId);
                    }
                } else {
                    report.blocked += 1;
                    resolvedBlockIds.add(entry.blockId);
                }
            }
        };
        for (const markers of grouped.values()) {
            await processSettledBucket(markers, today, true);
            if (!isCurrent()) return;
        }
        for (const extraBucket of pendingExtraBuckets) {
            await processSettledBucket(extraBucket.markers, extraBucket.localDate, false);
            if (!isCurrent()) return;
        }
        if (!preview && isCurrent()) {
            this.yeguifScanCursor = commitContinuousCursorPrefix({
                rows,
                previousCursor,
                scanCursor: scan.cursor,
                rowId: (row) => (typeof row?.id === "string" ? row.id : undefined),
                rowGroupId: (row) => (typeof row?.root_id === "string" ? row.root_id : undefined),
                failedRowIds: scanFailedBlockIds,
            });
            this.yeguifScanFingerprint = currentFingerprint;
            const missingIds = pendingLookupOk
                ? validPendingIds.filter((id) => !foundPendingIds.has(id))
                : [];
            const nextPending = [
                ...new Set([
                    ...existingPending.filter((id) => !resolvedBlockIds.has(id) && !missingIds.includes(id)),
                    ...failedBlockIds,
                ]),
            ].filter((id) => BLOCK_ID_CURSOR_PATTERN.test(id)).slice(0, 100);
            if (JSON.stringify(nextPending) !== JSON.stringify(existingPending)) {
                this.yeguifPendingBlockIds = nextPending;
                void this.persistViewPreferences?.().catch(() => undefined);
            }
        }
        report.unmatched = Math.max(0, report.scanned - report.invalid - report.matched);
        if (!preview && typeof recordSourceSuccess === "function" && this.sourceStates?.yeguif && this.sourceConfigs?.yeguif) {
            if (report.outcome === "read-failed" || report.outcome === "write-failed") {
                this.sourceStates.yeguif = recordSourceFailure(this.sourceStates.yeguif, Date.now(), this.sourceConfigs.yeguif);
            } else {
                this.sourceStates.yeguif = recordSourceSuccess(this.sourceStates.yeguif, Date.now(), this.sourceConfigs.yeguif);
            }
        }
        if (this.yeguifGeneration === generation) {
            this.sourceIngestReports.yeguif = report;
        }
    })();
    if (!preview) {
        this.yeguifInFlight = task;
    }
    try {
        await task;
    } finally {
        if (this.yeguifInFlight === task) {
            this.yeguifInFlight = undefined;
        }
    }
}

    /* T-1351：打开锚点块所在文档（rootID 来自已验证的内核 getBlockInfo）。
       openTab 的 doc 锚点滚动定位未在本仓库验证，故不传未证实参数；任何失败回落项目洞察。 */
    /* v18.1.x（T-1375 §八）：打开锚点文档前按 blockId 重新解析——块被移动后跟随新根文档，
       不信任会话缓存；重解析失败时回落缓存，再回落项目洞察并给出可读提示。 */
    /* T-1412 / T-1857：today 渲染块打卡按钮 → 既有手动打卡通道（修订指纹冲突检查/审计/撤销不变，支持失败状态反馈）。 */
    private async recordBlockToday(itemId: string, amount?: number): Promise<boolean> {
        if (this.disposed || this.disposing || !this.acceptingOperations) return false;
        const item = getActiveItemById(this.store, itemId);
        if (!item) return false;
        /* T-1465：绑定问卷的项目在渲染块同样走问卷弹窗（语义与今日页一致）。 */
        if (item.journal?.templateId) {
            await this.openJournalEntry(itemId);
            return true;
        }
        const actionDate = currentCalendarDate();
        const revision = getItemRevisionForDate(item, actionDate);
        /* T-1462：chips 携带的增量优先；缺省（单按钮）沿用默认步长。 */
        const step = amount && amount > 0 ? amount : getRecordStep(revision.kind, revision.unit, revision.recordStep);
        const value = revision.kind === "binary" ? 1 : step;
        const fingerprint = this.revisionFingerprint(item, actionDate);
        const moment = captureActionMoment();
        try {
            const recorded = await this.enqueueMutation(() => this.recordEvent(item, value, moment, fingerprint));
            return Boolean(recorded);
        } catch {
            return false;
        }
    }

    private async jumpToItemAnchorDoc(blockId: string, isSourceCurrent: () => boolean = () => true) {
        if (!blockId || this.disposed || this.disposing || !this.acceptingOperations || !isSourceCurrent()) return;
        const requestId = ++this.anchorJumpRequestId;
        const item = this.store.items.find((candidate) => candidate.noteAnchor?.blockId === blockId && !candidate.archived);
        if (!item) return;
        const isCurrent = () => !this.disposed && !this.disposing && this.acceptingOperations &&
            requestId === this.anchorJumpRequestId && isSourceCurrent();
        let doc = "";
        const fresh = await resolveAnchorBlock((url, payload) => this.kernelPost(url, payload), blockId);
        /* 导航/卸载期间请求可能完成；只允许当前来源与最新请求继续提交结果。 */
        if (!isCurrent()) return;
        const currentItem = getActiveItemById(this.store, item.id);
        if (!currentItem || currentItem.noteAnchor?.blockId !== blockId) return;
        if (fresh.ok && fresh.rootID) {
            doc = fresh.rootID;
            if (fresh.notebook) this.anchorDocCache.set(blockId, {doc: fresh.rootID, notebook: fresh.notebook});
        } else {
            /* 重解析失败（网络抖动或块已删除）：本次跳转回落陈旧缓存，缓存失效待下次重解析。 */
            doc = this.anchorDocCache.get(blockId)?.doc || "";
            this.anchorDocCache.delete(blockId);
            this.anchorDocAttempted.delete(blockId);
        }
        if (!doc) {
            if (!isCurrent()) return;
            showMessage(t("msg.anchorUnreachable"));
            this.jumpToItemInsights(currentItem.id);
            return;
        }
        if (!isCurrent()) return;
        if (this.quickDialog) {
            this.closeQuickDialog();
        }
        try {
            await this.openDocOrBlockInHost(doc);
        } catch {
            if (isCurrent() && getActiveItemById(this.store, currentItem.id)?.noteAnchor?.blockId === blockId) this.jumpToItemInsights(currentItem.id);
        }
    }

    /* T-1292:锚点归属索引(内核 getBlockInfo 解析,会话内缓存;缺失按未命中处理)。 */
    private anchorDocCache = new Map<string, {doc: string; notebook: string}>();
    private anchorDocAttempted = new Set<string>();
    private anchorJumpRequestId = 0;

    private async resolveAnchorDocsForRender(blockIds: string[]): Promise<void> {
        const isActive = () => !this.disposed && !this.disposing && this.acceptingOperations;
        for (const blockId of blockIds.slice(0, 200)) {
            if (!isActive()) return;
            if (this.anchorDocAttempted.has(blockId)) continue;
            this.anchorDocAttempted.add(blockId);
            try {
                const response = await fetchSyncPost("/api/block/getBlockInfo", {id: blockId});
                if (!isActive()) return;
                /* 内核 getBlockInfo 的字段是驼峰 rootID(实测 3.8.4),不是 root_id。 */
                if (response?.code === 0 && response.data?.rootID && response.data?.box) {
                    this.anchorDocCache.set(blockId, {doc: String(response.data.rootID), notebook: String(response.data.box)});
                }
            } catch {
                /* 查询失败按未命中处理,不阻塞渲染 */
            }
        }
    }

    private observeRenderBlocks(protyle: IProtyle) {
        for (const [el, disconnect] of this.renderBlockObservers) {
            if (el !== protyle.element && el.isConnected === false) {
                disconnect();
                this.renderBlockObservers.delete(el);
            }
        }
        const existing = this.renderBlockObservers.get(protyle.element);
        if (existing) return;
        this.renderBlockObservers.set(protyle.element, observeCheckinBlocks(protyle.element, this.renderBlockDeps()));
    }

    private refreshAllRenderBlocks() {
        /* 仅扫描可见的正文编辑器与阅读预览区，严禁扫描弹窗/缩略图/插件面板等非正文区域。 */
        if (typeof document === "undefined") return;
        const roots = document.querySelectorAll<HTMLElement>(".protyle-wysiwyg:not(.fn__none), .protyle-preview:not(.fn__none)");
        const deps = this.renderBlockDeps();
        roots.forEach((editorEl) => {
            if (editorEl.closest(".b3-dialog, .b3-menu, .search__preview, .lc-checkin-dialog-root, .lc-checkin, .b3-card, [data-type='NodeThumbnail']")) {
                return;
            }
            renderCheckinBlocksIn(editorEl, deps, {force: true});
        });
    }

    /* T-1235：点击渲染块日期 → 跳回顾页并定位该日（无效日期拒绝）。 */
    private jumpToHistoryDate(date: string, root?: HTMLElement) {
        if (!isValidLocalDateInput(date)) return;
        const historyMonth = new Date(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, 1);
        if (root) {
            this.setReviewStateForRoot(root, {
                selectedHistoryDate: date,
                reviewWorkspace: "records",
                historyScope: "day",
                historyPage: 0,
                historyMonth,
            });
        } else {
            this.selectedHistoryDate = date;
            this.reviewWorkspace = "records";
            this.historyScope = "day";
            this.historyPage = 0;
            this.historyMonth = historyMonth;
        }
        if (root) {
            this.setReviewStateForRoot(root, {
                editingHistoryNoteId: undefined,
                reviewFoldSections: new Set([...this.reviewStateForRoot(root).reviewFoldSections, "calendar"]),
            });
        } else {
            this.editingHistoryNoteId = undefined;
            this.reviewFoldSections.add("calendar");
        }
        this.showReview(root);
    }
    private reminderFilter: ReminderFilter = "all";
    private reminderUserActions: ReminderUserAction[] = [];
    private dailyReminder = {...DEFAULT_VIEW_PREFERENCES.dailyReminder};
    private reminderSlotTimer?: number;
    private reminderSlotTickerUnsubscribe?: () => void;
    /* T-1495：事项提前提醒「仅一次」（默认关 = 原逐日提醒）。 */
    private occasionRemindOnce = DEFAULT_VIEW_PREFERENCES.occasionRemindOnce;
    private occasionBookMirror = DEFAULT_VIEW_PREFERENCES.occasionBookMirror;
    private occasionBookMirrorExplicit = false;
    private taskHorizonTodayMixed = DEFAULT_VIEW_PREFERENCES.taskHorizonTodayMixed;
    private occasionFederationEnabled = DEFAULT_VIEW_PREFERENCES.occasionFederationEnabled;
    private federatedOccasions: FederatedOccasionEntry[] = [];
    private federatedContactsCache: FederatedContactPerson[] = [];
    private greetedBirthdayKeys = new Set<string>();
    private weekStripVisible = DEFAULT_VIEW_PREFERENCES.showWeekStrip;
    private hostThemeObserver?: MutationObserver;
    private hostThemeScheduledTimer?: number;
    private focusTimerState?: {itemId: string; totalSec: number; remainingSec: number; running: boolean};
    private focusTimerInterval?: number;
    private focusCelebrationTimer?: number;
    private focusTimerRoot?: HTMLElement;
    public readonly focusStateMachine = new FocusSessionStateMachine();
    public disposer = new CompositeDisposer();
    private focusTimerMinutes = 25;
    private heatmapYearOffset = 0;
    private heatmapGranularity: "year" | "month" | "week" = "year";
    private heatmapSelectedMonth = new Date().getMonth() + 1;
    private heatmapFilterIntensity: "all" | "active" | "high" | "skip" = "all";
    private heatmapInsightDate = "";
    private renderRafId = 0;
    /* T-1621 compatibility mirrors; TodayRootContext is the root-local source of truth. */
    private bulkMode = false;
    private bulkSelected = new Set<string>();
    private occasionSearchQuery = "";
    private occasionStatusFilter: "all" | "enabled" | "disabled" = "all";
    private occasionKindFilter: "all" | OccasionKind | OccasionCategory = "all";
    private occasionTimeFilter: "all" | "today" | "missed" | "upcoming" | "ended" = "all";
    /* T-1715：事项排序模式（会话态）。 */
    private occasionSortMode: "next" | "name" | "updated" = "next";
    private occasionTemplatesOpen = false;
    private occasionTemplateCategory: "recommended" | import("./occasions").OccasionTemplateCategory = "recommended";
    private occasionFormOpen = false;
    private occasionFiltersOpen = false;
    private occasionHelpOpen = false;
    private occasionActionsHelpOpen = false;
    private occasionNoteExpandedIds = new Set<string>();
    private occasionOccurrenceMoves: Record<string, {open: boolean; date: string}> = {};
    private occasionFormDraft?: OccasionsRootContext["formDraft"];
    private occasionSubmitting = false;
    private occasionDeletingIds = new Set<string>();
    private readonly occasionActionBusyIds = new Set<string>();
    private celebration?: {message: string; itemName: string};
    private lastExportAt?: string;
    private pendingAttachments = new Map<string, string>();
    /** T-1455 compatibility mirror; the expanded entries live per Today root. */
    expandedExactEntries: string[] = [];
    private currentStreaks = new Map<string, number>();
    private streakFreezePeriods: StreakFreezePeriod[] = [];
    private bestStreakItem?: CheckinItem;
    private bestStreakValue = 0;
    private readonly rootPages: RootPageStore = createRootPageStore();
    private get currentPage(): CheckinPageId {
        const active = this.activeRoot ? this.rootContexts.get(this.activeRoot) : undefined;
        return active?.page ?? this.rootPages.activePage();
    }
    private set currentPage(page: CheckinPageId) {
        /* A no-root legacy write remains a broadcast for compatibility. Once a
           surface is active, mirror only that surface so rendering one root
           cannot silently change another root's dirty/editor page. */
        if (this.activeRoot && this.rootContexts.has(this.activeRoot)) {
            const surfaceCtx = this.surfaceRegistry.get(this.activeRoot);
            if (surfaceCtx) surfaceCtx.page = page;
            this.rootContexts.get(this.activeRoot)!.page = page;
            this.rootPages.navigate(this.activeRoot, page);
        } else {
            this.rootPages.navigate(undefined, page);
        }
    }
    public applyNavigation(root: HTMLElement | undefined, page: CheckinPageId): boolean {
        if (root && page !== "editor" && this.pageOfRoot(root) === "editor") {
            const form = root.querySelector("form");
            const baseline = root.dataset.editorDraftBaseline;
            if (isEditorFormDirty(form ? new FormData(form) : undefined, baseline)) {
                void this.confirmDirtyEditorLeave(root, page);
                return false;
            }
        }
        /* 全局兼容入口（root 未传）也必须同步已注册 rootContexts；新注册的
           surface 保留 today 初始页，避免一个旧的无 root 调用污染后来打开的
           dock/tab。显式 root 仍只更新当前 surface。 */
        this.setPageForRoot(page, root);
        if (page === "review" && !_reviewModule) {
            void loadReviewModule().then(() => {
                if (root ? (root.isConnected && this.pageOfRoot(root) === "review") : this.currentPage === "review") {
                    this.render(root);
                }
            });
        }
        if (page === "archived" && !_archivedModule) {
            void loadArchivedModule().then(() => {
                if (root ? (root.isConnected && this.pageOfRoot(root) === "archived") : this.currentPage === "archived") {
                    this.render(root);
                }
            });
        }
        if (page === "editor" && !_editorModule) {
            void loadEditorModule().then(() => {
                if (root ? (root.isConnected && this.pageOfRoot(root) === "editor") : this.currentPage === "editor") {
                    this.render(root);
                }
            });
        }
        if (page === "occasions" && !_occasionsModule) {
            void loadOccasionsModule().then(() => {
                if (root ? (root.isConnected && this.pageOfRoot(root) === "occasions") : this.currentPage === "occasions") {
                    this.render(root);
                }
            });
        }
        if (page === "settings" && !_settingsModule) {
            void loadSettingsModule().then(() => {
                if (root ? (root.isConnected && this.pageOfRoot(root) === "settings") : this.currentPage === "settings") {
                    this.render(root);
                }
            });
        }
        // 洞察年度网格默认定位到最右端（当月最新数据），免去每次手动滑到最右；
        // rAF 双保险：layout 完成后 scrollWidth 才真实，同步 scrollTo 在首帧会滚到 0
        if (page === "insights") {
            requestAnimationFrame(() => {
                const target = root ?? this.primaryRoot();
                target?.querySelector<HTMLElement>(".lc-checkin__insight-grid-scroll")?.scrollTo({ left: 999999 });
            });
        }
        return true;
    }
    private async confirmDirtyEditorLeave(root: HTMLElement, page: CheckinPageId): Promise<void> {
        if (this.dirtyLeaveConfirmRoots.has(root)) return;
        this.dirtyLeaveConfirmRoots.add(root);
        try {
            const confirmed = await openConfirmDialog({
                title: t("common.confirm"),
                message: t("editor.dirtyLeaveConfirm"),
                danger: true,
            });
            if (!confirmed || this.disposed || this.disposing || !root.isConnected || this.pageOfRoot(root) !== "editor") return;
            delete root.dataset.editorDraftBaseline;
            const navHost = this as unknown as NavigationHost;
            if (page === "today") showTodayFor(navHost, root);
            else if (page === "review") showReviewFor(navHost, root);
            else if (page === "archived") showArchivedFor(navHost, root);
            else if (page === "insights") showInsightsFor(navHost, undefined, root);
            else if (page === "occasions") showOccasionsFor(navHost, root);
            else if (page === "settings") showSettingsFor(navHost, root);
            else if (page === "more") showMoreFor(navHost, root);
        } finally {
            this.dirtyLeaveConfirmRoots.delete(root);
        }
    }
    public pageOfRoot(root: HTMLElement): CheckinPageId { return this.surfaceRegistry.get(root)?.page ?? this.rootContexts.get(root)?.page ?? this.rootPages.pageOf(root); }
    private destroyRootAiThinkingCards(root: HTMLElement): void {
        const thinkingMap = this.rootAiThinkingHandles.get(root);
        if (thinkingMap) {
            thinkingMap.forEach((handle) => handle.destroy());
            thinkingMap.clear();
            this.rootAiThinkingHandles.delete(root);
        }
        const metaMap = this.rootAiThinkingMeta.get(root);
        if (metaMap) {
            metaMap.clear();
            this.rootAiThinkingMeta.delete(root);
        }
    }
    public releaseRootContext(root: HTMLElement): void {
        this.cancelReviewSummary(root);
        this.destroyRootAiThinkingCards(root);
        this.rootPages.release(root);
        this.pendingFocusByRoot.delete(root);
        this.surfaceRegistry.release(root);
        this.rootContexts.delete(root);
        if (!this.rootPages.lastActiveRoot()) {
            const fallback = this.dockElement ?? this.tabElement ?? null;
            if (fallback) this.rootPages.setActiveRoot(fallback);
        }
    }
    private primaryRoot(): HTMLElement | undefined { return this.dockElement ?? this.tabElement ?? this.quickDialogElement; }
    public readonly surfaceRegistry = new SurfaceRegistry();
    private rootContexts = new Map<HTMLElement, RootContext>();
    private insightsCompatibilitySnapshot?: InsightsRootContext;
    private editorCompatibilitySnapshot?: EditorRootContext;
    private settingsCompatibilitySnapshot?: {
        drafts: string;
        baselines: string;
        targetSummaries: string;
        lastBindingCheckAt?: string;
        sourceSandboxOutcomes: string;
        sourceSandboxTexts: string;
        importConflictSession?: SettingsRootContext["importConflictSession"];
    };
    private activeRoot?: HTMLElement;
    /* T-1635：旧入口仍可能直接写宿主上的回顾字段。记录最近一次
       root → 宿主镜像，才能区分兼容写入与 root-aware API 的正常同步。 */
private reviewCompatibilitySnapshot?: {
        historyMonth: number;
        selectedHistoryDate: string;
        summaryRange: ReviewRootContext["summaryRange"];
        summaryCustomRangeStart?: string;
        summaryCustomRangeEnd?: string;
        reviewWorkspace: ReviewRootContext["reviewWorkspace"];
        historyItemId: string;
        historyScope: ReviewRootContext["historyScope"];
        historyPage: number;
        reviewProjectPage: number;
        historyQuery: string;
        historySource: HistoryChannelFilter;
        historyMetering: HistoryMeteringFilter;
        historyOrder: HistorySortOrder;
        historyBatchSelected: ReviewRootContext["historyBatchSelected"];
        historyBatchPreviewOpen: ReviewRootContext["historyBatchPreviewOpen"];
        historyBatchValues: ReviewRootContext["historyBatchValues"];
        itemCompareSelection: ReviewRootContext["itemCompareSelection"];
        itemCompareQuery: ReviewRootContext["itemCompareQuery"];
        reviewProjectOrder: ReviewRootContext["reviewProjectOrder"];
        reviewTrend: ReviewRootContext["reviewTrend"];
        reviewStrengthItemId: ReviewRootContext["reviewStrengthItemId"];
        reviewAssistantGoal: ReviewRootContext["reviewAssistantGoal"];
        heatmapYearOffset: ReviewRootContext["heatmapYearOffset"];
        heatmapGranularity?: ReviewRootContext["heatmapGranularity"];
        heatmapSelectedMonth?: ReviewRootContext["heatmapSelectedMonth"];
        heatmapFilterIntensity?: ReviewRootContext["heatmapFilterIntensity"];
        heatmapInsightDate?: ReviewRootContext["heatmapInsightDate"];
        reviewFoldSections: ReviewRootContext["reviewFoldSections"];
        reviewFoldTouched: ReviewRootContext["reviewFoldTouched"];
        editingHistoryNoteId: ReviewRootContext["editingHistoryNoteId"];
        recordDetailsExpanded: ReviewRootContext["recordDetailsExpanded"];
        reminderFilter: ReviewRootContext["reminderFilter"];
    };
    private insightsItemId?: string;
    private insightsReturnPage: "today" | "review" = "today";
    /* T-1590 洞察范围与筛选（会话态：重载回落默认 84=契约「明确降级」非隐式残留）。 */
    private insightsRange: "28" | "84" | "365" | "custom" = "84";
    private insightsCustomRange?: {startDate: string; endDate: string};
    private insightsItemQuery = "";
    private editingId?: string;
    private editingFingerprint?: string;
    private editorReturnPage?: "today" | "review" | "insights" | "more";
    private saveQueue: Promise<void> = Promise.resolve();
    private auxiliarySaveQueue: Promise<void> = Promise.resolve();
    private mutationQueue: Promise<void> = Promise.resolve();
    /** 强制重读合并位：宿主推送/窗口重获焦点时绕过节流，同一时刻只保留一个挂起的强制重读。 */
    private forcedReconcileTail?: Promise<void>;
    /** 拆除期写门禁：见 src/teardown.ts 与 persist() 的拦截分支。 */
    private readonly teardownWrites = createTeardownWriteGate();
    private auditFlushTimer?: number;
    private lastPersistedSuggestionWorkflow?: string;
    /** 底栏番茄钟完成回写收件箱(D-227):已接收未入账的完成通知,持久化于独立存储。 */
    private dockTomatoInbox: DockTomatoInboxStore = {schemaVersion: 1, items: []};
    private dockTomatoInboxTimer?: number;
    /** T-1509 外部失败待处理箱：可重试存储失败的持久化最少字段，独立有界存储桶。 */
    private externalPendingBox: ExternalPendingBox = {schemaVersion: 1, items: []};
    /** 箱自身的持久化失败必须可见，不静默。 */
    private externalPendingSaveFailed = false;
    /** 本次会话的启动恢复摘要（一次性，重试不累计）。 */
    private externalPendingRecovery?: {recovered: number; refused: number; kept: number};
    private api?: CheckinApi;
    private focusAdapters = new Map<string, FocusAdapter>();
    private disposeDockTomatoBridge?: () => void;
    private summaryProviders = new Map<string, SummaryProvider>();
    /** T-1518 周复盘草稿：保存/清除（持久化到偏好存储，可跨重载恢复）；导出 Markdown。
        T-1620：持久化失败回滚内存草稿数组并向上抛出——UI 保留输入框内容作为可重试草稿。 */
    async saveWeeklyReviewDraft(weekKey: string, friction: string, adjustment: string): Promise<void> {
        const previous = this.weeklyReviewDrafts;
        this.weeklyReviewDrafts = upsertWeeklyReviewDraft(this.weeklyReviewDrafts, {weekKey, friction, adjustment, updatedAt: new Date().toISOString()});
        try {
            await this.persistViewPreferences();
        } catch (error) {
            this.weeklyReviewDrafts = previous;
            throw error;
        }
    }

    async clearWeeklyReviewDraft(weekKey: string): Promise<void> {
        const previous = this.weeklyReviewDrafts;
        this.weeklyReviewDrafts = this.weeklyReviewDrafts.filter((entry) => entry.weekKey !== weekKey);
        try {
            await this.persistViewPreferences();
        } catch (error) {
            this.weeklyReviewDrafts = previous;
            throw error;
        }
    }

    /** T-1518 导出周复盘 Markdown：事实来自本地统计（无模型可用），与用户解释分开标注。 */
    exportWeeklyReviewMarkdown(weekKey: string, friction: string, adjustment: string): Promise<SaveOutcome> {
        const summary = buildSummaryContext(this.store, "week");
        const markdown = buildWeeklyReviewMarkdown({
            rangeLabel: t("review.weeklyRangeLabel", {start: summary.startDate, end: summary.endDate}),
            totalEvents: summary.totalEvents,
            completedItems: summary.completedItems,
            scheduledItems: summary.scheduledItems,
            itemLines: summary.items.slice(0, 5).map((entry) => `${entry.name} · ${entry.completedDays}/${entry.scheduledDays} ${t("review.weeklyDays")}`),
            headings: {
                facts: t("review.weeklyStepFacts"),
                friction: t("review.weeklyStepFriction"),
                adjustment: t("review.weeklyStepAdjust"),
                note: t("review.weeklyMarkdownNote"),
            },
        }, friction, adjustment);
        return this.downloadReportMarkdown(markdown);
    }

    /** T-1519 模板分享导出：走既有本地保存通道（移动端回落 /assets + saveExportFile）。 */
    downloadTemplateShare(content: string): void {
        void saveGeneratedFile({fileName: `siyuan-checkin-template-share-${dateKey(new Date())}.json`, content, mime: "application/json;charset=utf-8"});
    }

    /** T-1523 样例试算：复用生产解析/映射函数，零 SQL、零网络、零事件写入、零映射修改。 */
    runSourceSandbox(source: SandboxSource, text: string, root?: HTMLElement): void {
        void (async () => {
            let sandboxMod: typeof import("./features/source-sandbox");
            try {
                sandboxMod = await import(/* webpackChunkName: "source-sandbox" */ "./features/source-sandbox");
            } catch (err) {
                console.error("[Checkin] Failed to load source-sandbox chunk:", err);
                showMessage(t("chunk.failed"));
                return;
            }
            const {sandboxYeguifSample, sandboxHealthSample, sandboxNoteQuerySample} = sandboxMod;
            const settings = root ? this.settingsStateForRoot(root) : undefined;
            const outcomes = settings?.sourceSandboxOutcomes ?? this.sourceSandboxOutcomes;
            if (source === "yeguif") {
                const mappings = this.yeguifIntegration.mappings || [];
                const items = this.store.items.filter((item) => !item.archived).map((item) => ({id: item.id, name: item.name, kind: item.kind, unit: getItemRevisionForDate(item, currentCalendarDate()).unit}));
                outcomes.yeguif = sandboxYeguifSample(text, mappings, items);
            } else if (source === "health") {
                const governance = normalizeHealthInboxPreference(this.healthInbox);
                const bindings = governance.metricBindings.map((binding) => ({
                    metric: binding.metric,
                    itemNames: binding.itemId ? [getItemById(this.store, binding.itemId)].filter((item): item is CheckinItem => Boolean(item)).map((item) => item.name) : [],
                }));
                outcomes.health = sandboxHealthSample(text, bindings, dateKey(currentCalendarDate()));
            } else {
                const targetName = this.store.items.find((item) => item.id === this.noteQuery.itemId)?.name;
                outcomes.notequery = sandboxNoteQuerySample(text, this.noteQuery, dateKey(currentCalendarDate()), targetName);
            }
            if (root) this.render(root);
            else this.render();
        })();
    }

    /** T-1520 模板包导入应用：按逐项决策写入；一次 saveData，失败整批回滚原模板；
        替换只覆盖模板本身，不影响已创建项目。 */
    async applyTemplateShareImport(decisions: ImportDecision[], root?: HTMLElement): Promise<number> {
        const applicable = decisions.filter((decision) => decision.disposition !== "skip");
        if (!applicable.length) return 0;
        const rootSession = root ? this.rootContexts.get(root)?.editor?.templateImportSession : undefined;
        const previous = this.userTemplates;
        let next = [...previous];
        let imported = 0;
        for (const decision of applicable) {
            if (decision.disposition === "replace" && decision.matchedId) {
                next = upsertUserTemplate(next, {...decision.entry, id: decision.matchedId});
            } else if (decision.disposition === "saveAs") {
                next = upsertUserTemplate(next, {...decision.entry, id: makeId("tpl"), name: decision.saveAsName || `${decision.entry.name} · 导入`});
            } else {
                next = upsertUserTemplate(next, {...decision.entry, id: makeId("tpl")});
            }
            imported += 1;
        }
        try {
            await this.persistUserTemplates(next);
        } catch {
            this.userTemplates = previous;
            showMessage(t("msg.templateImportFail"));
            return 0;
        }
        this.userTemplates = next;
        if (root) {
            const context = root.isConnected ? this.rootContexts.get(root) : undefined;
            if (!context || context.page !== "editor" || context.editor?.templateImportSession !== rootSession) return imported;
            this.setEditorStateForRoot(root, {templateImportSession: undefined});
        } else this.templateImportSession = undefined;
        showMessage(t("msg.templateImportDone", {n: imported}));
        this.render(root);
        return imported;
    }

    private async persistUserTemplates(next: UserTemplate[]): Promise<void> {
        await this.ensureTier2Loaded();
        await this.withStorageLock(async () => {
            const previous = this.userTemplates;
            const stored = await this.loadData(USER_TEMPLATES_NAME);
            const remoteRaw = Array.isArray(stored) ? stored : [];
            const deletedIds = new Set(this.userTemplates.filter((item) => !next.some((n) => n.id === item.id)).map((item) => item.id));
            const remote = deletedIds.size > 0 ? remoteRaw.filter((item) => !deletedIds.has((item as {id?: string})?.id || "")) : remoteRaw;
            const merged = mergeUserTemplates(next, remote);
            try {
                await this.saveData(USER_TEMPLATES_NAME, merged);
                this.userTemplates = merged;
                this.scheduleVaultBackup();
            } catch {
                this.userTemplates = previous;
                throw t("msg.saveDataFail", {error: "user-templates"});
            }
        });
    }

    private async persistCustomIconLibrary(next: string[]): Promise<void> {
        await this.ensureTier2Loaded();
        await this.withStorageLock(async () => {
            const previous = this.customIconLibrary;
            const stored = await this.loadData(CUSTOM_ICON_LIBRARY_NAME);
            const remote = normalizeCustomIconLibrary(stored);
            const deletedIcons = new Set(this.customIconLibrary.filter((icon) => !next.includes(icon)));
            const filteredRemote = deletedIcons.size > 0 ? remote.filter((icon) => !deletedIcons.has(icon)) : remote;
            const merged = normalizeCustomIconLibrary([...next, ...filteredRemote]);
            try {
                await this.saveData(CUSTOM_ICON_LIBRARY_NAME, merged);
                this.customIconLibrary = merged;
                this.scheduleVaultBackup();
            } catch {
                this.customIconLibrary = previous;
                throw t("msg.saveDataFail", {error: "custom-icon-library"});
            }
        });
    }

    private summaryRange: SummaryRange = "week";
    private summaryCustomRange?: {startDate: string; endDate: string};
    private summaryText?: string;
    private suggestionWorkflow?: SuggestionWorkflowState;
    private summaryRefreshing = false;
    private summaryError?: string;
    private summaryErrorScope?: string;
    private analysisHistory: AgentAnalysisSnapshot[] = [];
    private analysisHistorySaveQueue: Promise<void> = Promise.resolve();
    private storageReady = false;
    private activeFocusAdapter?: FocusAdapter;
    private activeFocusItemId?: string;
    private focusBusy = false;
    private focusOperation: Promise<void> = Promise.resolve();
    private apiSubscriptions = new Set<() => void>();
    private historyMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
    private selectedHistoryDate = dateKey(new Date());
    private historyBatchSelected = new Set<string>();
    /** T-1511 批量补记预览：面板开合与逐项实际值草稿（会话态）。 */
    private historyBatchPreviewOpen = false;
    private historyBatchValues: Record<string, string> = {};
    /** T-1517 横向比较选中的项目（会话态，2~4 个）。 */
    private itemCompareSelection = new Set<string>();
    private itemCompareQuery = "";
    /** T-1518 周复盘草稿（按周键隔离，持久化于偏好存储）。 */
    private weeklyReviewDrafts: WeeklyReviewDraft[] = [];
    /** T-1520 模板包导入会话（文件解析结果与逐项决策；确认/取消后清空）。 */
    private templateImportSession?: {fileName: string; decisions: ImportDecision[]};
    /** T-1522 迁移重名冲突决策会话（确认/取消后清空）。 */
    private importConflictSession?: {
        format: "loop-csv" | "obsidian-habits";
        loopPlan?: LoopImportPlan;
        obsidianPlan?: ObsidianImportPlan;
        skippedFiles?: number;
        decisions: ImportConflictDecision[];
    };
    /** T-1523 样例试算台：结果与输入文本仅存于会话内存，绝不持久化正文。 */
    private sourceSandboxOutcomes: Partial<Record<SandboxSource, SandboxOutcome>> = {};
    private sourceSandboxTexts: Partial<Record<SandboxSource, string>> = {};
    private historyQuery = "";
    private historySource: HistoryChannelFilter = "all";
    /** T-1512 计量方式筛选（会话/日汇总/其他）。 */
    private historyMetering: HistoryMeteringFilter = "all";
    private historyOrder: HistorySortOrder = "newest";
    private historyScope: "day" | "period" = "period";
    private historyItemId = "";
    private historyPage = 0;
    private archivedQuery = "";
    private editingHistoryNoteId?: string;
    /** T-1510 展开中的记录事实详情（事件 id，会话态，有界 50）。 */
    private recordDetailsExpanded = new Set<string>();
    private summaryRequestId = 0;
    private currentDateKey = dateKey(new Date());
    private midnightTimer?: number;
    private dateCrossUnsubscribe?: () => void;
    private recentRecord?: RecentRecord;
    private recentRecordTimer?: number;
    private saveState: "idle" | "saving" | "error" = "idle";
    private syncNoticeTimer?: number;
    private disposed = false;
    private disposing = false;
    private bridgeCallerProof?: BridgeCallerProof;
    private acceptingOperations = true;
    private initializationState: "loading" | "ready" | "failed" = "loading";
    private initializationRetryPromise?: Promise<void>;
    private layoutReadyBindingsInstalled = false;
    private agentCapabilityState: "pending" | "registered" | "unsupported" | "failed" = "pending";
    private agentCapabilityIds: string[] = [];
    private agentCapabilityError?: string;
    private quickActionAdapters = new Map<string, (value: string) => void | Promise<void>>();
    private quickActionAdapterTargets = new Map<string, CheckinQuickActionTarget[]>();
    private speedSwitchQuickActionDisposers: Array<() => void> = [];
    private speedSwitchQuickActionsRegistered = false;
    private speedSwitchRetryTimer?: number;
    private editingOccasionId?: string;
    /* T-1708（D-354）：事项表单草稿（会话态；bind-occasions 输入即快照、重绘恢复）。 */
    private occasionDraft?: {editingId?: string; baseUpdatedAt?: string; values: Array<[string, string]>};
    private readyResolver?: (ready: boolean) => void;
    private readyPromise: Promise<boolean> = new Promise<boolean>((resolve) => {
        this.readyResolver = resolve;
    });
    private taskHorizonUnsubscribe?: () => void;
    private taskHorizonTodayTasks: TaskHorizonItem[] = [];
    private taskHorizonLastRefreshAt = 0;
    private occasionBookReconcileInFlight = false;
    private recentOccasionLifelogBlocks = new Map<string, string>();
    private readonly handleWindowFocus = () => {
        const previousDateKey = this.currentDateKey;
        this.refreshDateBoundary();
        const crossed = previousDateKey && previousDateKey !== this.currentDateKey;
        if (crossed) {
            lvLaunchpad.haptic(15);
            lvNotify.capsule({ source: t("dock.title"), message: t("today.newDayCapsule", {date: this.currentDateKey}), level: "info" });
            this.pendingLocalItemId = undefined;
            this.pendingLocalItemDate = undefined;
            for (const root of this.roots()) {
                if (this.pageOfRoot(root) === "today") {
                    this.render(root);
                }
            }
        }
        /* 窗口重获焦点是「发现远端/另一窗口写入」的主要时机之一：强制重读，避免被 3 秒闸吃掉。 */
        void this.reconcileStore({force: true});
        this.ensureSpeedSwitchQuickActions();
        void this.maybeSendDailyReminder("slot");
        /* T-1659：回前台统一调度补拉（内置防抖节流与退避检查，避免频繁切窗口反复轰炸）。 */
        this.triggerForegroundSources();
        void this.refreshOccasionsAndTaskHorizonBridge();
    };

    /** T-1659：窗口切回前台时的统一补拉策略——回前台只补一次，防抖节流。 */
    private triggerForegroundSources(): void {
        if (this.disposed || this.disposing || !this.acceptingOperations || !this.storageReady) return;
        const now = Date.now();
        const isVisible = typeof document === "undefined" || !document.hidden;

        if (evaluateSourceTrigger(this.sourceStates.health, this.sourceConfigs.health, now, "foreground", isVisible).allowed) {
            void this.ingestHealthInbox();
        }
        if (evaluateSourceTrigger(this.sourceStates.notequery, this.sourceConfigs.notequery, now, "foreground", isVisible).allowed) {
            void this.ingestNoteQuery();
        }
        if (evaluateSourceTrigger(this.sourceStates.weread, this.sourceConfigs.weread, now, "foreground", isVisible).allowed) {
            void this.ingestWeread();
        }
        if (evaluateSourceTrigger(this.sourceStates.yeguif, this.sourceConfigs.yeguif, now, "foreground", isVisible).allowed) {
            void this.ingestYeguif();
        }
    }

    onload() {
        syncPluginChunkPublicPath(this.name || "siyuan-checkin");
        try {
            this.bridgeCallerProof = bindTrustedBridgeCaller(this);
        } catch {
            this.bridgeCallerProof = undefined;
        }
        registerLockAdapters({
            docLock: withDocLock,
            syncRetry: lvWithSyncRetry,
            isSyncLockError: isLvSyncLockError,
        });
        if (typeof performance !== "undefined" && typeof performance.mark === "function") {
            try { performance.mark("siyuan-checkin-onload-start"); } catch { /* ignore */ }
        }
        this.rootContexts.clear();
        if (this.disposer.isDisposed) {
            this.disposer = new CompositeDisposer();
        }
        this.activeRoot = undefined;
        this.pendingFocusItemId = undefined;
        this.currentPage = "today";
        this.disposed = false;
        this.disposing = false;
        this.acceptingOperations = true;
        this.initializationState = "loading";
        this.notifyApiStateChanged("loading");
        this.initializationRetryPromise = undefined;
        this.layoutReadyBindingsInstalled = false;
        this.resetReadyPromise();
        const frontend = getFrontend();
        this.isMobileFrontend = frontend === "mobile" || frontend === "browser-mobile";
        this.supportsCustomTab = !this.isMobileFrontend;
        const plugin = this;
        this.startHostThemeWatcher();
        this.startHostMessageOffsetWatcher();
        this.disposer.addEvent(window, "focus", this.handleWindowFocus);
        this.disposer.add(() => this.stopHostThemeWatcher());
        this.disposer.add(() => this.stopHostMessageOffsetWatcher());
        this.disposer.add(() => this.asyncLifecycle.disposeAll());
        this.disposer.add(() => { this.disposeDockTomatoBridge?.(); this.disposeDockTomatoBridge = undefined; });
        this.disposer.add(() => { this.unregisterRaikiriModule?.(); this.unregisterRaikiriModule = undefined; });
        this.disposer.add(() => { this.taskHorizonUnsubscribe?.(); this.taskHorizonUnsubscribe = undefined; });
        this.disposer.add(() => { this.launchpadCleaner?.(); this.launchpadCleaner = undefined; });
        this.disposer.add(() => this.unbindSireaderListeners());
        this.disposer.add(() => this.stopSiplayerSampler());
        this.disposer.add(() => this.pollerRegistry.stopAll());
        this.disposer.add(() => { this.healthInboxTickerUnsubscribe?.(); this.healthInboxTickerUnsubscribe = undefined; });
        this.disposer.add(() => { this.noteQueryTickerUnsubscribe?.(); this.noteQueryTickerUnsubscribe = undefined; });
        this.disposer.add(() => { this.wereadTickerUnsubscribe?.(); this.wereadTickerUnsubscribe = undefined; });
        this.disposer.add(() => { this.yeguifTickerUnsubscribe?.(); this.yeguifTickerUnsubscribe = undefined; });
        this.disposer.add(() => { this.reminderSlotTickerUnsubscribe?.(); this.reminderSlotTickerUnsubscribe = undefined; });
        this.disposer.add(() => { this.dateCrossUnsubscribe?.(); this.dateCrossUnsubscribe = undefined; });
        this.disposer.add(() => { this.mobileEntryCleaner?.(); this.mobileEntryCleaner = undefined; });
        this.disposer.add(() => { this.noticeHubCleaner?.(); this.noticeHubCleaner = undefined; });
        this.disposer.add(() => { this.backupCleaner?.(); this.backupCleaner = undefined; });
        this.disposer.add(() => {
            this.vaultCleaner?.();
            this.vaultCleaner = undefined;
            lvSnapshotVault.unregister("siyuan-checkin");
        });
        this.disposer.add(() => { this.omnisearchCleaner?.(); this.omnisearchCleaner = undefined; });
        this.disposer.add(() => { this.autoRuleCleaner?.(); this.autoRuleCleaner = undefined; });
        this.disposer.add(() => this.cancelTier2Schedule());
        this.disposer.add(() => {
            if (this.healthInboxTimer !== undefined) {
                window.clearInterval(this.healthInboxTimer);
                this.healthInboxTimer = undefined;
            }
            for (const timer of this.healthInboxStartupTimers.splice(0)) {
                window.clearTimeout(timer);
            }
            if (this.noteQueryTimer !== undefined) {
                window.clearInterval(this.noteQueryTimer);
                this.noteQueryTimer = undefined;
            }
            if (this.wereadTimer !== undefined) {
                window.clearInterval(this.wereadTimer);
                this.wereadTimer = undefined;
            }
            if (this.wereadStartupTimer !== undefined) {
                window.clearTimeout(this.wereadStartupTimer);
                this.wereadStartupTimer = undefined;
            }
            if (this.yeguifTimer !== undefined) {
                window.clearInterval(this.yeguifTimer);
                this.yeguifTimer = undefined;
            }
            if (this.reminderSlotTimer !== undefined) {
                window.clearInterval(this.reminderSlotTimer);
                this.reminderSlotTimer = undefined;
            }
            if (this.speedSwitchRetryTimer !== undefined) {
                window.clearTimeout(this.speedSwitchRetryTimer);
                this.speedSwitchRetryTimer = undefined;
            }
            if (this.recentRecordTimer !== undefined) {
                window.clearTimeout(this.recentRecordTimer);
                this.recentRecordTimer = undefined;
            }
            if (this.syncNoticeTimer !== undefined) {
                window.clearTimeout(this.syncNoticeTimer);
                this.syncNoticeTimer = undefined;
            }
            if (this.midnightTimer !== undefined) {
                window.clearTimeout(this.midnightTimer);
                this.midnightTimer = undefined;
            }
            if (this.dockTomatoInboxTimer !== undefined) {
                window.clearTimeout(this.dockTomatoInboxTimer);
                this.dockTomatoInboxTimer = undefined;
            }
            if (this.summaryResidentTimer !== undefined) {
                window.clearTimeout(this.summaryResidentTimer);
                this.summaryResidentTimer = undefined;
            }
            this.speedSwitchQuickActionDisposers.splice(0).forEach((dispose) => dispose());
            this.speedSwitchQuickActionsRegistered = false;
        });
        this.addIcons(`<symbol id="iconLvCheckin" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
            <path d="M8 2v4" fill="none"/>
            <path d="M16 2v4" fill="none"/>
            <rect width="18" height="18" x="3" y="4" rx="2" fill="none"/>
            <path d="M3 10h18" fill="none"/>
            <path d="m9 16 2 2 4-4" fill="none"/>
        </symbol>
        <symbol id="icon-lv-checkin" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
            <path d="M8 2v4" fill="none"/>
            <path d="M16 2v4" fill="none"/>
            <rect width="18" height="18" x="3" y="4" rx="2" fill="none"/>
            <path d="M3 10h18" fill="none"/>
            <path d="m9 16 2 2 4-4" fill="none"/>
        </symbol>`);

        this.addDock({
            id: DOCK_TYPE,
            config: {
                position: "LeftBottom",
                /* Dock API 没有 minWidth；420px 为推荐宽度，拖窄后由容器查询兜底。 */
                size: {width: 420, height: 0},
                icon: "iconLvCheckin",
                title: t("dock.title"),
            },
            data: {},
            type: DOCK_TYPE,
            init: function (this: {element: Element}) {
                plugin.dockElement = this.element as HTMLElement;
                /* 侧边栏面板需要自己的宿主类名：窄面板靠它拿到底部导航与紧凑布局
                   （容器查询不能匹配容器自身，rail 在窄容器又是隐藏的）。 */
                plugin.dockElement.classList.add("lc-checkin-dock-host", "tomato-keep-opaque");
                plugin.dockElement.style.height = "100%";
                plugin.dockElement.style.display = "flex";
                plugin.dockElement.style.flexDirection = "column";
                plugin.dockElement.style.overflow = "hidden";
                plugin.setPageForRoot("today", plugin.dockElement);
                plugin.surfaceViewportCleanups.get(plugin.dockElement)?.();
                plugin.surfaceViewportCleanups.set(plugin.dockElement, bindSurfaceViewportFor(plugin.dockElement));
                plugin.render(plugin.dockElement);
                if (plugin.storageReady) {
                    void plugin.ensureTier2Loaded().catch((err) => {
                        console.warn("[siyuan-checkin] Dock init failed to load Tier 2:", err);
                    });
                }
            },
            update: function () {
                plugin.renderBackgroundUpdate();
            },
            destroy: function () {
                const root = plugin.dockElement;
                if (root) {
                    plugin.surfaceViewportCleanups.get(root)?.();
                    plugin.surfaceViewportCleanups.delete(root);
                    plugin.cancelReviewSummary(root);
                    plugin.destroyRootAiThinkingCards(root);
                    disposeResponsiveCharts(root);
                }
                if (plugin.dockElement) {
                    disposeResponsiveCharts(plugin.dockElement);
                    plugin.releaseRootContext(plugin.dockElement);
                }
                plugin.dockElement = undefined;
                if (root) plugin.forgetSurfaceRoot(root);
            },
        });

        if (this.supportsCustomTab) this.addTab({
            type: TAB_TYPE,
            init: function (this: {element: Element; tab: {close: () => void}}) {
                const element = this.element as HTMLElement;
                element.classList.add("lc-checkin-tab-host", "tomato-keep-opaque");
                element.style.height = "100%";
                element.style.display = "flex";
                element.style.flexDirection = "column";
                element.style.overflow = "hidden";
                plugin.tabElement = element;
                plugin.tabInstance = this.tab;
                plugin.setPageForRoot("today", element);
                plugin.surfaceViewportCleanups.get(element)?.();
                plugin.surfaceViewportCleanups.set(element, bindSurfaceViewportFor(element));
                plugin.render(element);
                if (plugin.storageReady) {
                    void plugin.ensureTier2Loaded().catch((err) => {
                        console.warn("[siyuan-checkin] Tab init failed to load Tier 2:", err);
                    });
                }
            },
            update: function (this: {element: Element}) {
                if (plugin.tabElement === this.element) {
                    plugin.render();
                }
            },
            destroy: function (this: {element: Element; tab: {close: () => void}}) {
                const element = this.element as HTMLElement;
                plugin.surfaceViewportCleanups.get(element)?.();
                plugin.surfaceViewportCleanups.delete(element);
                disposeResponsiveCharts(element);
                if (plugin.tabElement === this.element) {
                    plugin.cancelReviewSummary(element);
                    plugin.destroyRootAiThinkingCards(element);
                    plugin.releaseRootContext(plugin.tabElement);
                    plugin.tabElement = undefined;
                    plugin.forgetSurfaceRoot(element);
                    if (plugin.tabInstance === this.tab) {
                        plugin.tabInstance = undefined;
                    }
                    if (!plugin.disposed && !plugin.disposing) {
                        plugin.render();
                    }
                }
            },
        });

        /* T-1423：快捷入口描述符驱动注册——执行器键与宿主回调分离，surface 交集决定
           注册资格（mobile 前端无 desktop/tab/dock，openCheckinTab 自然不注册）；
           langKey 不变（dist i18n 契约键，release-assets 守门）。 */
        const quickEntryRuntime: QuickEntryRuntime = {
            availableSurfaces: this.supportsCustomTab ? ["desktop", "tab", "dock"] : ["mobile"],
            capabilities: [],
            hidden: [],
        };
        const quickEntryExecutors: Record<string, () => void> = {
            /* T-1502：默认入口按偏好路由（页签仅桌面可用，路由纯函数 fail-closed 回落弹窗）。 */
            "quick-dialog": () => this.openDefaultEntry(),
            "open-tab": () => this.openTabPage(),
        };
        for (const entry of QUICK_ENTRY_DESCRIPTORS) {
            if (!evaluateQuickEntry(entry, quickEntryRuntime).registrable) continue;
            const executor = quickEntryExecutors[entry.executor];
            this.addCommand({
                langKey: entry.langKey,
                ...(entry.hotkey ? {hotkey: entry.hotkey} : {}),
                callback: executor,
                ...(entry.globalCallback ? {globalCallback: executor} : {}),
            });
        }
        /* T-1416：渲染块一键插入预设——命令面板 4 个预设，插入走内核公开 insertBlock 通道。 */
        for (const preset of BLOCK_PRESETS) {
            this.addCommand({langKey: preset.langKey, callback: () => void this.insertCheckinBlockPreset(preset.id)});
        }

        this.api = this.createApi();
        const w = window as any;
        this.mountedAliases = [];
        for (const alias of CHECKIN_API_ALIASES) {
            if (!w[alias]) {
                w[alias] = this.api;
                this.mountedAliases.push(alias);
            }
        }
        this.disposeDockTomatoBridge = installDockTomatoBridge(this.api, () => {
            this.renderBackgroundUpdate();
            if (this.storageReady) void this.persistFocusDiagnosticsBestEffort();
        }, {
            releaseFocusAdapter: (adapter) => releaseFocusAdapterFor(this as unknown as FocusAdapterHost, adapter),
            processDockTomatoCompletion: (entry) => this.processDockTomatoCompletion(entry),
            dockTomatoTombstonedIdentities: () => this.collectDockTomatoTombstonedIdentities(),
        });
        this.bindSireaderListeners();
        this.healthInboxTickerUnsubscribe?.();
        this.healthInboxTickerUnsubscribe = lvTicker.subscribe("siyuan-checkin", HEALTH_INGEST_INTERVAL_MS, () => void this.ingestHealthInbox());
        this.noteQueryTickerUnsubscribe?.();
        this.noteQueryTickerUnsubscribe = lvTicker.subscribe("siyuan-checkin", NOTE_QUERY_INTERVAL_MS, () => void this.ingestNoteQuery());
        this.startSiplayerSampler();
        /* T-1403 & 轨道 A：启动非紧急后台轮询推迟至 60 秒后，平息启动期定时器并发风暴；
           摄取幂等（同 externalRef 跳过），不会重复记账。 */
        this.healthInboxStartupTimers.push(window.setTimeout(() => void this.ingestHealthInbox(), 60_000));
        this.healthInboxStartupTimers.push(window.setTimeout(() => void this.ingestNoteQuery(), 64_000));
        /* T-1402 & 轨道 A 微信读书：就绪后推迟 60s 首拉 + 30 分钟有界轮询；失败静默（官方统计按日粒度，无需密集重试）。 */
        this.wereadTickerUnsubscribe?.();
        this.wereadTickerUnsubscribe = lvTicker.subscribe("siyuan-checkin", WEREAD_INGEST_INTERVAL_MS, () => void this.ingestWeread());
        this.wereadStartupTimer = window.setTimeout(() => {
            this.wereadStartupTimer = undefined;
            void this.ingestWeread();
        }, 60_000);
        /* T-1457 叶归 LifeLog：5 分钟有界轮询 + 焦点补拉；收敛到 lvTicker 失焦自适应节电。 */
        this.yeguifTickerUnsubscribe?.();
        this.yeguifTickerUnsubscribe = lvTicker.subscribe("siyuan-checkin", YEGUIF_INGEST_INTERVAL_MS, () => void this.ingestYeguif());
        /* T-1451：提醒槽位分钟级有界轮询 (maybeSendDailyReminder("slot"), 60_000)——收敛到 lvTicker.onMinute。 */
        this.reminderSlotTickerUnsubscribe?.();
        this.reminderSlotTickerUnsubscribe = lvTicker.onMinute("siyuan-checkin", () => void this.maybeSendDailyReminder("slot"));
        this.dateCrossUnsubscribe?.();
        this.dateCrossUnsubscribe = lvTicker.onDateCross("siyuan-checkin", (_today) => {
            this.refreshDateBoundary();
            void this.maybeSendDailyReminder("launch");
        });
        this.mobileEntryCleaner = lvLaunchpad.ensureUnifiedEntry(this);
        lvLaunchpad.registerHostApi({ openTab, openMobileFileById, fetchSyncPost, app: this.app });
        this.noticeHubCleaner = lvNotify.registerPlugin("siyuan-checkin");
        this.backupCleaner = lvBackup.register(
            "siyuan-checkin",
            async () => this.dumpData(),
            async (data) => this.restoreData(data)
        );
        this.vaultCleaner = lvSnapshotVault.register(
            createCheckinVaultAdapter({
                getSnapshotInput: async () => {
                    await this.ensureTier2Loaded();
                    let mirrorJournal: unknown;
                    try {
                        const disk = await this.mirrorJsonIO.read(this.mirrorJournalPath);
                        mirrorJournal = readMirrorJournal(disk.kind === "missing" ? null : disk.value);
                    } catch {
                        mirrorJournal = undefined;
                    }
                    return {
                        pluginVersion: PLUGIN_VERSION,
                        exportedAt: new Date().toISOString(),
                        store: this.cloneStore(),
                        occasionStore: this.occasionStore,
                        userTemplates: this.userTemplates,
                        customIconLibrary: this.customIconLibrary,
                        journalData: {templates: this.journalCustomTemplates, integration: this.journalIntegrationPref},
                        mirrorJournal,
                        viewPreferences: this.collectViewPreferences(),
                    };
                },
                getCurrentState: () => ({
                    store: this.store,
                    occasionStore: this.occasionStore,
                }),
                applyMerge: async (incoming) => this.applyVaultMerge(incoming),
            })
        );
        this.registerLaunchpadEntry();
        this.omnisearchCleaner = lvOmnisearch.registerProvider(
            "siyuan-checkin",
            (keyword) => this.searchCheckinContent(keyword)
        );
        this.autoRuleCleaner = lvAutomation.registerRule({
            id: "rule-home-to-checkin",
            name: "管家到期事项 ➔ 自动在打卡生成今日待办",
            desc: "当证件/保单还剩 3 天到期，自动在今日打卡生成高优待办项",
            enabled: true,
            triggerSource: "siyuan-home",
            triggerType: "expiring-item",
            actionPlugin: "siyuan-checkin",
            actionName: "create-todo",
            execute: async (item: any) => {
                await this.addTemporaryTodoItem(item?.title || item?.name, item?.dueDate);
                return true;
            }
        });
        if (typeof performance !== "undefined" && typeof performance.mark === "function") {
            try {
                performance.mark("siyuan-checkin-onload-end");
                if (typeof performance.measure === "function") {
                    performance.measure("siyuan-checkin-onload", "siyuan-checkin-onload-start", "siyuan-checkin-onload-end");
                }
            } catch { /* ignore */ }
        }
    }

    async onLayoutReady() {
        if (typeof performance !== "undefined" && typeof performance.mark === "function") {
            try { performance.mark("siyuan-checkin-layoutready-start"); } catch { /* ignore */ }
        }
        if (!this.layoutReadyBindingsInstalled) {
            this.layoutReadyBindingsInstalled = true;
            const topBarEl = this.addTopBar({
                id: "openCheckinDialog",
                icon: "iconLvCheckin",
                position: "right",
                title: t("entry.topBar"),
                callback: () => this.openDefaultEntry(),
            });
            this.topBarElement = topBarEl;
            this.registerLaunchpadEntry();
            /* T-1234/T-1235/T-1236 渲染块：protyle 装载事件驱动 + 打卡数据事件刷新。
               app.protyles 是运行时成员（ typings 未声明），防御式访问。 */
            if (typeof this.eventBus?.on === "function") {
                this.eventBus.on("loaded-protyle-static", this.handleProtyleLoaded);
                this.eventBus.on("loaded-protyle-dynamic", this.handleProtyleLoaded);
                const onProtyleDestroyed = (event: CustomEvent<{ protyle?: IProtyle }>) => {
                    const el = event?.detail?.protyle?.element;
                    if (el) {
                        const unobserve = this.renderBlockObservers.get(el);
                        if (unobserve) {
                            unobserve();
                            this.renderBlockObservers.delete(el);
                        }
                    }
                };
                this.eventBus.on("destroy-protyle", onProtyleDestroyed as any);
                this.renderBlocksUnsubscribers.push(() => {
                    this.eventBus.off("loaded-protyle-static", this.handleProtyleLoaded);
                    this.eventBus.off("loaded-protyle-dynamic", this.handleProtyleLoaded);
                    this.eventBus.off("destroy-protyle", onProtyleDestroyed as any);
                });
            }
            window.addEventListener(CHECKIN_EVENT_NAMES.eventRecorded, this.handleRenderBlocksRefresh);
            window.addEventListener(CHECKIN_EVENT_NAMES.eventDeleted, this.handleRenderBlocksRefresh);
            window.addEventListener(CHECKIN_EVENT_NAMES.analyticsUpdated, this.handleRenderBlocksRefresh);
            document.addEventListener("click", this.handleProtyleTaskCheckboxClick, true);
            this.renderBlocksUnsubscribers.push(() => {
                window.removeEventListener(CHECKIN_EVENT_NAMES.eventRecorded, this.handleRenderBlocksRefresh);
                window.removeEventListener(CHECKIN_EVENT_NAMES.eventDeleted, this.handleRenderBlocksRefresh);
                window.removeEventListener(CHECKIN_EVENT_NAMES.analyticsUpdated, this.handleRenderBlocksRefresh);
                document.removeEventListener("click", this.handleProtyleTaskCheckboxClick, true);
            });
        }
        /* 闭包内更新阶段，使用受限字符串值避免 TypeScript 把外层变量错误收窄为初始字面量。 */
        let initializationFailurePhase: string = "load";
        let legacyWereadApiKeyToMigrate = "";
        try {
            await this.withStorageLock(async () => {
                const [
                    stored,
                    rawPreferences,
                ] = await Promise.all([
                    safeWithSyncRetry(() => this.loadData(STORAGE_NAME)),
                    safeWithSyncRetry(() => this.loadData(VIEW_PREFERENCES_NAME)),
                ]);
                const preferences = normalizeViewPreferences(rawPreferences);
                if (rawPreferences && typeof rawPreferences === "object" && typeof (rawPreferences as Record<string, unknown>).occasionBookMirror === "boolean") {
                    this.occasionBookMirrorExplicit = true;
                }
                legacyWereadApiKeyToMigrate = preferences.wereadIntegration.apiKey;
                if (this.disposed || this.disposing) return;
                this.store = normalizeStore(stored);
                this.lastPersistedStore = this.cloneStore(this.store);
                this.lastPersistedPreferences = normalizeViewPreferences(preferences);
                this.applyViewPreferences(preferences);
                this.storageReady = true;
                if (storeNeedsMigration(stored, this.store)) {
                    initializationFailurePhase = "persist";
                    await this.persist();
                }
            });
            if (this.disposed || this.disposing) return;
            if (legacyWereadApiKeyToMigrate) {
                void this.migrateLegacyWereadSecret(legacyWereadApiKeyToMigrate);
            }
            this.initializationState = "ready";
            this.settleReady(true);
            this.notifyApiStateChanged("ready");
            if (typeof performance !== "undefined" && typeof performance.mark === "function") {
                try {
                    performance.mark("siyuan-checkin-tier1-ready");
                    if (typeof performance.measure === "function") {
                        performance.measure("siyuan-checkin-tier1-load", "siyuan-checkin-layoutready-start", "siyuan-checkin-tier1-ready");
                    }
                } catch { /* ignore */ }
            }
            this.ensureSpeedSwitchQuickActions();
            this.refreshLaunchpadBadge();
            /* 轨道 A 存储分级：Tier 2 业务与审计槽位推迟至空闲或按需加载，带互斥锁与读写守卫 */
            this.scheduleTier2Load();
        } catch (error) {
            if (this.disposed || this.disposing) return;
            this.lastInitError = String(error);
            this.storageReady = false;
            this.initializationState = "failed";
            this.settleReady(false);
            this.notifyApiStateChanged("failed");
            /* persist() 自身已经记录 save-failed；启动层只补充尚未覆盖的批量读取失败，避免重复诊断。 */
            if (initializationFailurePhase !== "persist") this.recordDiagnostic("load-failed", "startup-load-failed");
            /* T-1783：宿主异常可能包含工作区绝对路径、请求参数或凭据片段。
               诊断导出保留同一故障的结构化原因码；启动提示只给出本地化阶段
               说明，避免把原始异常文本直接写入固定提示层或读屏缓冲区。 */
            const failureLabel = initializationFailurePhase === "persist" ? t("diag.saveFailed") : t("diag.loadFailed");
            showMessage(t("msg.dataLoadFail", {error: failureLabel}));
        }
        if (this.disposed || this.disposing) return;
        /* 智能体能力注册与存储读取结果解耦：处理器读的是实时状态、写入另有 canRecord 守卫，
           所以存储读取失败时也要把入口注册上，别让「读数据失败」伪装成「宿主不支持智能体」。 */
        this.registerSiYuanAgentCapability();
        /* 轨道 A 惰性首屏渲染：无挂载可见 root 且无活跃专注时跳过全量 DOM 拼接 */
        if (this.hasMountedVisibleRoot() || this.hasActiveFocusSession()) {
            this.render();
        }
        /* 失败尝试只保留可重试错误屏和能力状态；提醒、来源、午夜刷新及
           渲染块补扫必须等存储真正 ready，避免每次失败重试叠加后台任务。 */
        if (this.initializationState !== "ready") return;
        /* T-1596：重载后明确失效——上次专注会话标记仍在（sessionStorage 存活于本窗口），
           如实告知中断未入账，不静默丢失。 */
        try {
            if (window.sessionStorage?.getItem("lc-focus-session")) {
                showMessage(t("msg.focusReloadLost"));
                window.sessionStorage.removeItem("lc-focus-session");
            }
        } catch { /* 隐私模式静默 */ }
        this.scheduleMidnightRefresh();
        /* T-1234：启动时渲染块可能先于存储装载渲染了空数据预览——装载完成后强制刷新；
           protyle 可能晚于 onLayoutReady 创建，用延迟补扫兜底（含观察器补挂）。 */
        this.refreshAllRenderBlocks();
        const deferredSweeps = [1500, 4000].map((delay) => window.setTimeout(() => {
            if (!this.disposed && !this.disposing) this.refreshAllRenderBlocks();
        }, delay));
        this.renderBlocksUnsubscribers.push(() => deferredSweeps.forEach((timer) => window.clearTimeout(timer)));
        /* Epoch 6：向小驴雷切安全注册工作台小组件 */
        this.unregisterRaikiriModule = registerRaikiriModuleSafely({
            moduleId: "checkin-daily-streaks",
            title: "小驴打卡 · 连续坚持",
            description: "展示当前连续打卡天数与今日进度",
            icon: "iconLvCheckin",
            category: "action",
            supportedDevices: ["desktop", "sidebar", "mobile"],
            sizes: ["small", "medium"],
            source: {pluginId: "siyuan-checkin", name: "小驴打卡", version: PLUGIN_VERSION},
            read: async () => {
                const streaks = this.computeStreaks();
                const activeItems = this.store.items.filter((i) => !i.archived);
                let maxStreak = 0;
                let topItem = "";
                for (const [id, val] of streaks) {
                    if (val > maxStreak) {
                        maxStreak = val;
                        topItem = activeItems.find((i) => i.id === id)?.name || "";
                    }
                }
                const now = currentCalendarDate();
                const scheduled = activeItems.filter((i) => isItemAvailableOnDate(i, now) && isScheduledToday(i, now));
                const done = scheduled.filter((i) => isComplete(this.store, i, now)).length;
                return {
                    title: "小驴打卡",
                    items: [
                        {label: `${topItem || "习惯坚持"}`, value: `${maxStreak} 天`},
                        {label: "今日进度", value: `${done}/${scheduled.length}`},
                    ],
                };
            },
            open: () => {
                this.openDefaultEntry();
            },
        });
        this.bindTaskHorizonConsumer();
        if (typeof performance !== "undefined" && typeof performance.mark === "function") {
            try {
                performance.mark("siyuan-checkin-layoutready-end");
                if (typeof performance.measure === "function") {
                    performance.measure("siyuan-checkin-layoutready", "siyuan-checkin-layoutready-start", "siyuan-checkin-layoutready-end");
                }
            } catch { /* ignore */ }
        }
    }

    private hasActiveFocusSession(): boolean {
        return Boolean(this.focusTimerState || this.activeFocusAdapter || this.activeFocusItemId);
    }

    private hasMountedVisibleRoot(): boolean {
        const roots = this.roots();
        if (roots.length === 0) return false;
        return roots.some((root) => {
            if (!root || !root.isConnected) return false;
            if (typeof window !== "undefined" && typeof window.getComputedStyle === "function") {
                try {
                    const style = window.getComputedStyle(root);
                    if (style.display === "none" || style.visibility === "hidden") return false;
                } catch { /* ignore */ }
            }
            if (root.closest && root.closest(".fn__none")) return false;
            return true;
        });
    }

    private cancelTier2Schedule(): void {
        if (this.tier2ScheduledTimer !== undefined) {
            window.clearTimeout(this.tier2ScheduledTimer);
            this.tier2ScheduledTimer = undefined;
        }
        if (this.tier2IdleId !== undefined) {
            if (typeof window !== "undefined" && typeof (window as any).cancelIdleCallback === "function") {
                try {
                    (window as any).cancelIdleCallback(this.tier2IdleId);
                } catch { /* ignore */ }
            }
            this.tier2IdleId = undefined;
        }
    }

    private scheduleTier2Load(): void {
        if (this.tier2Ready || this.tier2LoadingPromise) return;
        this.cancelTier2Schedule();
        const COLD_START_DEFER_MS = 15_000;
        const scheduledAt = Date.now();
        const trigger = () => {
            this.tier2ScheduledTimer = undefined;
            this.tier2IdleId = undefined;
            if (this.disposed || this.disposing || this.tier2Ready) return;
            void this.ensureTier2Loaded().catch((err) => {
                console.warn("[siyuan-checkin] Background Tier 2 load failed, retryable on-demand:", err);
            });
        };
        if (typeof window !== "undefined" && typeof (window as any).requestIdleCallback === "function") {
            try {
                const delayMs = this.hasMountedVisibleRoot() ? 2000 : COLD_START_DEFER_MS;
                this.tier2IdleId = (window as any).requestIdleCallback(() => {
                    this.tier2IdleId = undefined;
                    if (this.disposed || this.disposing || this.tier2Ready) return;
                    const remaining = Math.max(0, COLD_START_DEFER_MS - (Date.now() - scheduledAt));
                    if (remaining > 0 && !this.hasMountedVisibleRoot()) {
                        this.tier2ScheduledTimer = window.setTimeout(trigger, remaining);
                        return;
                    }
                    trigger();
                }, {timeout: delayMs});
                return;
            } catch { /* ignore and fallback */ }
        }
        this.tier2ScheduledTimer = window.setTimeout(trigger, this.hasMountedVisibleRoot() ? 120 : COLD_START_DEFER_MS);
    }

    public ensureTier2Loaded(): Promise<void> {
        if (this.tier2Ready) return Promise.resolve();
        if (this.tier2LoadingPromise) return this.tier2LoadingPromise;
        this.cancelTier2Schedule();
        this.tier2LoadingPromise = (async () => {
            try {
                await this.loadTier2Storage();
            } finally {
                this.tier2LoadingPromise = undefined;
            }
        })();
        return this.tier2LoadingPromise;
    }

    public async loadReviewModule() {
        return await loadReviewModule();
    }

    public async loadArchivedModule() {
        return await loadArchivedModule();
    }

    public async loadEditorModule() {
        return await loadEditorModule();
    }

    public async loadOccasionsModule() {
        return await loadOccasionsModule();
    }

    public async loadSettingsModule() {
        return await loadSettingsModule();
    }

    private async loadTier2Storage(): Promise<void> {
        if (this.disposed || this.disposing) return;
        if (typeof performance !== "undefined" && typeof performance.mark === "function") {
            try { performance.mark("siyuan-checkin-tier2-start"); } catch { /* ignore */ }
        }
        let snapshotHistoryCorruption: {invalidCount: number} | undefined;
        try {
            await this.withStorageLock(async () => {
                if (this.disposed || this.disposing) return;
                const [
                    rawOccasions,
                    storedTemplates,
                    storedIconLibrary,
                    storedReminderActions,
                    storedJournal,
                    storedSuggestionWorkflow,
                    storedFocusDiagnostics,
                    storedSnapshots,
                    storedDockTomatoInbox,
                    storedExternalPending,
                    audit,
                    analysisSnapshots,
                    storedAiDrafts,
                    storedBypassPending,
                ] = await Promise.all([
                    safeWithSyncRetry(() => this.loadData(OCCASIONS_STORAGE_NAME)),
                    this.loadData(USER_TEMPLATES_NAME),
                    this.loadData(CUSTOM_ICON_LIBRARY_NAME),
                    this.loadData(REMINDER_ACTIONS_NAME),
                    this.loadData(JOURNAL_DATA_NAME),
                    this.loadData(SUGGESTION_WORKFLOW_STORAGE_NAME),
                    this.loadData(FOCUS_DIAGNOSTICS_STORAGE_NAME),
                    this.loadData(BACKUP_STORAGE_NAME),
                    this.loadData(DOCKTOMATO_INBOX_STORAGE_NAME),
                    this.loadData(EXTERNAL_PENDING_STORAGE_NAME),
                    this.loadData(AUDIT_STORAGE_NAME),
                    loadAnalysisSnapshots((key) => this.loadData(key), AGENT_ANALYSIS_CACHE_KEY),
                    this.loadData(AI_DRAFT_HISTORY_STORAGE_NAME),
                    this.loadData(BYPASS_PENDING_STORAGE_NAME),
                ]);

                if (this.disposed || this.disposing) return;

                const occasions = normalizeOccasionStore(rawOccasions);
                this.reminderUserActions = deserializeReminderUserActions(typeof storedReminderActions === "string" ? storedReminderActions : "");
                /* T-1465 问卷日记：独立数据文件（自建模板 + 写入目标）。 */
                const journalPayload = (storedJournal && typeof storedJournal === "object" ? storedJournal : {}) as {templates?: unknown; integration?: unknown};
                this.journalCustomTemplates = normalizeCustomJournalTemplates(journalPayload.templates);
                this.journalIntegrationPref = normalizeJournalIntegration(journalPayload.integration);
                this.lastPersistedJournalTemplates = this.journalCustomTemplates.map((entry) => ({...entry, questions: entry.questions.map((question) => ({...question}))}));
                this.lastPersistedJournalIntegration = {...this.journalIntegrationPref};
                this.rememberSuggestionWorkflowBaseline(storedSuggestionWorkflow);

                const restoredWorkflow = typeof storedSuggestionWorkflow === "string"
                    ? deserializeSuggestionWorkflow(storedSuggestionWorkflow, this.store.items)
                    : undefined;
                this.suggestionWorkflow = restoredWorkflow && shouldRestoreSuggestionWorkflow(restoredWorkflow) ? restoredWorkflow : undefined;

                this.analysisHistory = analysisSnapshots;
                this.summaryText = undefined;
                this.auditEntries = normalizeStoreAudit(audit);
                const snapshotInspection = inspectStoreSnapshotHistory(storedSnapshots);
                this.snapshotHistory = snapshotInspection.entries;
                if (snapshotInspection.recognized && snapshotInspection.invalidCount > 0) snapshotHistoryCorruption = {invalidCount: snapshotInspection.invalidCount};
                this.occasionStore = occasions;
                this.userTemplates = Array.isArray(storedTemplates) ? storedTemplates.map((item) => normalizeUserTemplate(item)).filter((item): item is UserTemplate => Boolean(item)) : [];
                this.customIconLibrary = normalizeCustomIconLibrary(storedIconLibrary);
                restoreDockTomatoCompletionIssues(mergeDockTomatoCompletionIssueArchives(serializeDockTomatoCompletionIssues(), storedFocusDiagnostics));
                this.dockTomatoInbox = normalizeInboxStore(storedDockTomatoInbox);
                /* T-1509：恢复待处理箱并按保留期剪除（到期条目数仅计入会话摘要，不静默丢弃未到期数据）。 */
                this.externalPendingBox = normalizeExternalPendingBox(storedExternalPending);
                this.aiDraftHistory = normalizeAiDraftHistoryBucket(storedAiDrafts);
                this.restoreBypassPendingState(storedBypassPending);
                const pruned = pruneExternalPending(this.externalPendingBox, dateKey(currentCalendarDate()));
                this.externalPendingBox = pruned.box;
                /* T-1622：过期清理发生在初始化存储锁内，必须在释放锁前完成写入。
                   异步 fire-and-forget 会让另一窗口在锁释放后先写入，随后被旧箱快照覆盖。 */
                if (pruned.expired > 0) {
                    await this.persistExternalPendingBox({internalTier2: true});
                }
            });

            this.tier2Ready = true;
            if (this.disposed || this.disposing) return;

            if (snapshotHistoryCorruption) {
                this.auditEntries = appendStoreAudit(this.auditEntries, {type: "restore", at: new Date().toISOString(), details: {status: "rejected", source: "local-snapshot", failureKind: "snapshot-history-corrupt", invalidCount: snapshotHistoryCorruption.invalidCount}});
                this.recordDiagnostic("migration-rejected", "snapshot-history-corrupt");
                void this.persistAuditBestEffort(true);
                showMessage(t("msg.snapshotHistoryCorrupt", {n: snapshotHistoryCorruption.invalidCount}));
            }
            void this.reconcileDockTomatoInbox();
            void this.recoverExternalPendingBox();
            void this.replayBypassPendingWrites();
            void this.maybeSendDailyReminder();
            if (this.hasMountedVisibleRoot()) {
                this.renderBackgroundUpdate();
            }
        } catch (error) {
            this.tier2Ready = false;
            console.error("[siyuan-checkin] Tier 2 load failed:", error);
            throw error;
        } finally {
            if (typeof performance !== "undefined" && typeof performance.mark === "function") {
                try {
                    performance.mark("siyuan-checkin-tier2-end");
                    if (typeof performance.measure === "function") {
                        performance.measure("siyuan-checkin-tier2-load", "siyuan-checkin-tier2-start", "siyuan-checkin-tier2-end");
                    }
                } catch { /* ignore */ }
            }
        }
    }

    public getStartupPerformanceMetrics(): Record<string, number | undefined> {
        if (typeof performance === "undefined" || typeof performance.getEntriesByName !== "function") {
            return {};
        }
        const getMeasure = (name: string): number | undefined => {
            try {
                const entries = performance.getEntriesByName(name, "measure");
                return entries.length > 0 ? entries[entries.length - 1].duration : undefined;
            } catch {
                return undefined;
            }
        };
        return {
            onloadMs: getMeasure("siyuan-checkin-onload"),
            tier1LoadMs: getMeasure("siyuan-checkin-tier1-load"),
            tier2LoadMs: getMeasure("siyuan-checkin-tier2-load"),
            layoutReadyMs: getMeasure("siyuan-checkin-layoutready"),
        };
    }

    /* T-1896：对齐思源官方 onDataChanged 契约 */
    async onDataChanged() {
        const _data = arguments[0];
        const _reason = arguments[1];
        await this.ensureTier2Loaded();
        void _data;
        void _reason;
        /* 宿主推送是「另一窗口/另一设备已写入」的唯一信号：强制重读主 Store，
           不能让 3 秒节流把这唯一一次读取静默跳过（漏读没有周期补偿，画面会一直旧）。 */
        await this.reconcileStore({force: true});
        if (!this.acceptingOperations || this.initializationState !== "ready" || !this.storageReady) return;
        let shouldRepairSuggestionWorkflow = false;
        try {
            await this.withStorageLock(async () => {
                const remotePreferences = normalizeViewPreferences(await safeWithSyncRetry(() => this.loadData(VIEW_PREFERENCES_NAME)));
                const mergedPreferences = mergeViewPreferencesThreeWay(
                    this.lastPersistedPreferences,
                    this.collectViewPreferences(),
                    remotePreferences,
                );
                this.lastPersistedPreferences = remotePreferences;
                this.occasionStore = normalizeOccasionStore(await safeWithSyncRetry(() => this.loadData(OCCASIONS_STORAGE_NAME)));
                const storedTemplates = await this.loadData(USER_TEMPLATES_NAME);
                const storedIconLibrary = await this.loadData(CUSTOM_ICON_LIBRARY_NAME);
                const storedReminderActions = await this.loadData(REMINDER_ACTIONS_NAME);
                this.reminderUserActions = deserializeReminderUserActions(typeof storedReminderActions === "string" ? storedReminderActions : "");
                const storedSuggestionWorkflow = await this.loadData(SUGGESTION_WORKFLOW_STORAGE_NAME);
                this.rememberSuggestionWorkflowBaseline(storedSuggestionWorkflow);
                const storedFocusDiagnostics = await this.loadData(FOCUS_DIAGNOSTICS_STORAGE_NAME);
                this.userTemplates = Array.isArray(storedTemplates) ? storedTemplates.map((item) => normalizeUserTemplate(item)).filter((item): item is UserTemplate => Boolean(item)) : [];
                this.customIconLibrary = normalizeCustomIconLibrary(storedIconLibrary);
                restoreDockTomatoCompletionIssues(mergeDockTomatoCompletionIssueArchives(serializeDockTomatoCompletionIssues(), storedFocusDiagnostics));
                if (typeof storedSuggestionWorkflow === "string") {
                    const restoredWorkflow = deserializeSuggestionWorkflow(storedSuggestionWorkflow, this.store.items);
                    if (restoredWorkflow && shouldRestoreSuggestionWorkflow(restoredWorkflow)) {
                        if (isWorkflowNewer(restoredWorkflow, this.suggestionWorkflow)) this.suggestionWorkflow = restoredWorkflow;
                    } else if (!this.suggestionWorkflow) {
                        shouldRepairSuggestionWorkflow = true;
                    }
                }
                /* T-1860：追加型辅助桶（AI 分析历史与审计日志）跨窗口并集 */
                const remoteHistory = typeof this.loadData === "function"
                    ? await loadAnalysisSnapshots((key) => this.loadData(key), AGENT_ANALYSIS_CACHE_KEY)
                    : [];
                if (remoteHistory.length > 0) {
                    this.analysisHistory = mergeAnalysisSnapshots(this.analysisHistory, remoteHistory);
                }
                const storedAudit = await this.loadData(AUDIT_STORAGE_NAME);
                if (storedAudit !== undefined) {
                    this.auditEntries = mergeStoreAudits(this.auditEntries, normalizeStoreAudit(storedAudit));
                }
                const storedAiDrafts = await this.loadData(AI_DRAFT_HISTORY_STORAGE_NAME);
                if (storedAiDrafts !== undefined) {
                    this.aiDraftHistory = reconcileCrossWindowAiDraftBuckets(
                        this.aiDraftHistory ?? createEmptyAiDraftHistoryBucket(),
                        normalizeAiDraftHistoryBucket(storedAiDrafts),
                    ).mergedBucket;
                }
                /* T-1860：问卷日记独立桶跨窗口同步（无本地脏数据时跟随远端） */
                const storedJournal = await this.loadData(JOURNAL_DATA_NAME);
                const journalPayload = (storedJournal && typeof storedJournal === "object" ? storedJournal : {}) as {templates?: unknown; integration?: unknown};
                const remoteJournalTemplates = normalizeCustomJournalTemplates(journalPayload.templates);
                const remoteJournalIntegration = normalizeJournalIntegration(journalPayload.integration);
                if (JSON.stringify(this.journalCustomTemplates) === JSON.stringify(this.lastPersistedJournalTemplates)) {
                    this.journalCustomTemplates = remoteJournalTemplates;
                    this.lastPersistedJournalTemplates = remoteJournalTemplates.map((entry) => ({...entry, questions: entry.questions.map((question) => ({...question}))}));
                }
                if (JSON.stringify(this.journalIntegrationPref) === JSON.stringify(this.lastPersistedJournalIntegration)) {
                    this.journalIntegrationPref = remoteJournalIntegration;
                    this.lastPersistedJournalIntegration = {...remoteJournalIntegration};
                }
                this.applyViewPreferences(mergedPreferences);
                await refreshReminderDeliveryStateFor(this as unknown as ReminderDeliveryHost);
                this.invalidateSummary();
                clearAnchorResolveCache();
                this.renderBackgroundUpdate(true);
            });
            if (shouldRepairSuggestionWorkflow) void this.persistSuggestionWorkflow().catch(() => undefined);
            if (this.wereadIntegration.apiKey && !resolveWereadApiKey(undefined, this)) {
                void this.migrateLegacyWereadSecret(this.wereadIntegration.apiKey);
            }
        } catch (error) {
            if (!this.disposing) showMessage(t("msg.prefRefreshFail", {error: safeUserErrorDetail(error)}));
        }
    }

    /* T-1231 卸载清理：尽力清除所有锚点块上的本插件属性键（custom-lv-checkin）。
       块可能已被删除——逐个尝试，失败不中断；卸载后插件存储保留，重装可恢复绑定关系。 */
    async uninstall() {
        for (const item of this.store.items) {
            const blockId = item.noteAnchor?.blockId;
            if (!blockId) continue;
            try {
                await fetchSyncPost("/api/attr/setBlockAttrs", {id: blockId, attrs: {[ANCHOR_ATTR_KEY]: ""}});
            } catch {
                // 尽力而为；卸载流程不因单个失败中断。
            }
        }
    }

    async onunload() {
        unbindTrustedBridgeCaller(this);
        this.bridgeCallerProof = undefined;
        this.anchorJumpRequestId += 1;
        /* T-1684：自增所有外部来源代际，阻断已在排队或网络挂起中的迟到片段写入。 */
        this.wereadGeneration += 1;
        this.yeguifGeneration += 1;
        this.healthGeneration += 1;
        this.noteQueryGeneration += 1;
        this.siplayerGeneration += 1;
        this.sireaderGeneration += 1;
        this.resetSireaderTracker();
        this.resetSiplayerTracker();
        /* T-1659：同步推进 6 大来源调度矩阵代际 */
        this.sourceStates.weread = advanceSourceGeneration(this.sourceStates.weread);
        this.sourceStates.yeguif = advanceSourceGeneration(this.sourceStates.yeguif);
        this.sourceStates.health = advanceSourceGeneration(this.sourceStates.health);
        this.sourceStates.notequery = advanceSourceGeneration(this.sourceStates.notequery);
        this.sourceStates.siplayer = advanceSourceGeneration(this.sourceStates.siplayer);
        this.sourceStates.sireader = advanceSourceGeneration(this.sourceStates.sireader);
        this.journalDrafts.clear();
        this.settingsDrafts.clear();
        this.aiCoachAbortController?.abort();
        this.aiCoachAbortController = undefined;
        this.todayAiPolishAbortController?.abort();
        this.todayAiPolishAbortController = undefined;
        this.cancelReviewSummary();
        this.closeAvatarEditor?.();
        this.disposing = true;
        this.notifyApiStateChanged("unavailable");
        /* 拆除预算由宿主统一计时，这里从 onunload 入口开始自计一个更小的预算，
           让队列排空与补写都在被强制销毁之前给出确定的结果或提示。 */
        const deadline = createTeardownDeadline(TEARDOWN_DRAIN_BUDGET_MS);
        this.teardownWrites.deferWrites();
        /* A coalesced render may still be queued when the host starts unloading.
           Cancel it before roots and storage are torn down so no RAF can call
           back into the disposed plugin on the next frame. */
        if (this.renderRafId) {
            window.cancelAnimationFrame(this.renderRafId);
            this.renderRafId = 0;
        }
        /* 卸载时专注仍在进行：入账必须在关闭 acceptingOperations 之前发起，
           否则排队器会直接丢弃这次写入，整段专注白做。 */
        if (this.focusTimerState) void finishFocusTimerFor(this as unknown as FocusTimerHost, true);
        stopFocusTimerFor(this as unknown as FocusTimerHost);
        stopReminderDeliveryFor(this);
        await this.drainSummaryResidentBeforeUnload(deadline);
        this.acceptingOperations = false;
        this.settleReady(false);
        this.disposer.dispose();
        this.renderBlocksUnsubscribers.splice(0).forEach((dispose) => dispose());
        this.renderBlockObservers.forEach((disconnect) => disconnect());
        this.renderBlockObservers.clear();
        clearAnchorResolveCache();
        [this.dockElement, this.tabElement, this.quickDialogElement].forEach((root) => {
            if (!root) return;
            this.cancelReviewSummary(root);
            this.destroyRootAiThinkingCards(root);
            disposeResponsiveCharts(root);
            _editorModule?.cleanupEditorFor(root);
            const cleanup = this.settingsNavigationCleanups.get(root);
            cleanup?.();
            this.settingsNavigationCleanups.delete(root);
            this.surfaceViewportCleanups.get(root)?.();
            this.surfaceViewportCleanups.delete(root);
        });
        this.quickActionAdapters.clear();
        this.quickActionAdapterTargets.clear();
        this.closeQuickDialog(true);
        if (typeof document !== "undefined") {
            document.documentElement?.classList?.remove?.("lc-checkin-has-mobile-dialog", "lc-checkin-has-mobile-review");
            document.body?.classList?.remove?.(
                "lc-checkin-has-mobile-dialog",
                "lc-checkin-has-mobile-review",
                "lc-checkin-has-reminder-notice",
                "lc-checkin-has-visible-reminder-notice",
            );
        }
        const openTabRequest = this.tabOpenPromise;
        if (openTabRequest) {
            await waitWithinDeadline(openTabRequest.catch(() => undefined), deadline);
        }
        this.tabInstance?.close();
        this.tabInstance = undefined;
        this.tabElement = undefined;
        await waitWithinDeadline(this.lifelogQueue.catch(() => undefined), deadline);
        await waitWithinDeadline(this.persistBypassPendingState().catch(() => undefined), deadline);
        this.clearJournalTargetCache();
        this.pendingLifelogEvents.clear();
        this.undoneLifelogEventIds.clear();
        this.summaryRequestId += 1;
        [...this.apiSubscriptions].forEach((dispose) => dispose());
        const w = window as any;
        for (const alias of this.mountedAliases) {
            if (w[alias] === this.api) delete w[alias];
        }
        this.mountedAliases = [];
        const drained = await waitWithinDeadline(Promise.all([
            this.mutationQueue.catch(() => undefined),
            this.saveQueue.catch(() => undefined),
            this.auxiliarySaveQueue.catch(() => undefined),
            this.analysisHistorySaveQueue.catch(() => undefined),
            this.focusOperation.catch(() => undefined),
            this.flushPendingAuditPersist(),
        ]), deadline);
        const hasDeferredWrites = this.teardownWrites.resume();
        if (drained === "timeout" || hasDeferredWrites) {
            const flushed = await waitWithinDeadline(this.teardownFinalFlush(), deadline);
            if (flushed !== "done") showMessage(t("msg.teardownTruncated"), 5200);
        }
        const activeFocusAdapter = this.activeFocusAdapter;
        /* 卸载=纯解绑（D-226）：外部计时器(底栏番茄钟)继续运行,不模拟用户停止;
           内置计时器已在上方 stopFocusTimerFor 收尾。 */
        this.activeFocusAdapter = undefined;
        if (activeFocusAdapter && activeFocusAdapter.id !== DOCK_TOMATO_ADAPTER_ID) {
            /* 非跨插件适配器保留原有停止兜底,避免未来进程内适配器泄漏。 */
            await waitWithinDeadline(this.stopAdapterSilently(activeFocusAdapter), deadline);
        }
        this.disposed = true;
        this.storageReady = false;
        this.initializationState = "failed";
        this.focusAdapters.clear();
        this.summaryProviders.clear();
        this.rootContexts.clear();
        this.activeRoot = undefined;
        this.pendingFocusItemId = undefined;
        /* T-1664：全量释放受管跨表面异步资源并推进全代际 */
        this.asyncLifecycle.disposeAll();
        this.currentPage = "today";
    }

    /** C-02：广播全局 API 状态变更事件，供 Task Horizon 等第三方安全感知生命周期。 */
    private notifyApiStateChanged(state: "loading" | "ready" | "failed" | "unavailable") {
        if (typeof window !== "undefined" && typeof window.dispatchEvent === "function") {
            try {
                window.dispatchEvent(new CustomEvent("checkin:api-state-changed", {detail: {state}}));
            } catch {
                // 防御式容错
            }
        }
    }

    /* 方法体外置于 api.ts（T-022）；宿主成员经 CheckinApiHost 结构化接口声明。 */
    private createApi(): CheckinApi {
        return createCheckinApi(this as unknown as CheckinApiHost);
    }

    private cloneStore(store: CheckinStore = this.store): CheckinStore {
        return cloneStoreValue(store);
    }

    async dumpData(): Promise<Record<string, unknown>> {
        await this.ensureTier2Loaded();
        return withOccasionMirrorLock(async () => {
        let disk: {kind: "present"; value: unknown} | {kind: "missing"} = {kind: "missing"};
        try {
            disk = await this.mirrorJsonIO.read(this.mirrorJournalPath);
        } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            const kernelCode = err instanceof JsonFileError ? err.kernelCode : undefined;
            const kernelMsg = err instanceof JsonFileError ? err.kernelMsg || "" : "";
            const isMissingFileError = kernelCode === 404
                || /\b(404|enoent|not\s*exist|no\s+such\s+file|file\s+not\s+found|cannot\s+find\s+the\s+(?:file|path))\b/i.test(`${msg} ${kernelMsg}`);
            if (!isMissingFileError) throw err;
        }
        return dumpCheckinData(this.store, {
            mirrorJournal: readMirrorJournal(disk.kind === "missing" ? null : disk.value),
            occasionStore: this.occasionStore,
            userTemplates: this.userTemplates,
            customIconLibrary: this.customIconLibrary,
        });
        });
    }

    async restoreData(data: Record<string, unknown>): Promise<boolean> {
        await this.ensureTier2Loaded();
        return withOccasionMirrorLock(async () => {
        if (!data || typeof data !== "object") return false;
        const candidateStore = this.cloneStore(this.store);
        if (!restoreCheckinData(candidateStore, data)) return false;

        let incomingMirror: ReturnType<typeof readMirrorJournal> | undefined;
        let previousMirror: ReturnType<typeof readMirrorJournal> | undefined;
        let mirrorCheckPassed = true;
        try {
            const disk = await this.mirrorJsonIO.read(this.mirrorJournalPath);
            previousMirror = readMirrorJournal(disk.kind === "missing" ? null : disk.value);
            incomingMirror = readMirrorJournal(data.mirrorJournal);
            assertMirrorRestore(previousMirror, incomingMirror);
        } catch {
            mirrorCheckPassed = false;
        }
        if (!mirrorCheckPassed) return false;

        const previousStore = this.store;
        const previousOccasions = this.occasionStore;
        const previousTemplates = this.userTemplates;
        const previousIcons = this.customIconLibrary;
        const nextOccasions = data.occasionStore && typeof data.occasionStore === "object"
            ? normalizeOccasionStore(data.occasionStore)
            : undefined;
        const nextTemplates = Array.isArray(data.userTemplates)
            ? data.userTemplates.map((item) => normalizeUserTemplate(item)).filter((item): item is UserTemplate => Boolean(item))
            : undefined;
        const nextIcons = Array.isArray(data.customIconLibrary)
            ? normalizeCustomIconLibrary(data.customIconLibrary)
            : undefined;

        const normalizedCandidate = normalizeStore(candidateStore);
        this.store = normalizedCandidate;
        invalidateStoreIndex(this.store);
        try {
            await this.persist();
            if (nextOccasions !== undefined) {
                await this.persistOccasions(nextOccasions);
                this.occasionStore = nextOccasions;
            }
            if (nextTemplates !== undefined) {
                await this.saveData(USER_TEMPLATES_NAME, nextTemplates);
                this.userTemplates = nextTemplates;
            }
            if (nextIcons !== undefined) {
                await this.saveData(CUSTOM_ICON_LIBRARY_NAME, nextIcons);
                this.customIconLibrary = nextIcons;
            }
            if (data.mirrorJournal !== undefined && incomingMirror !== undefined) {
                await this.mirrorJsonIO.write(this.mirrorJournalPath, incomingMirror);
            }
            clearAnchorResolveCache();
            this.invalidateSummary();
            return true;
        } catch {
            this.store = previousStore;
            invalidateStoreIndex(this.store);
            this.occasionStore = previousOccasions;
            this.userTemplates = previousTemplates;
            this.customIconLibrary = previousIcons;
            try { await this.persist(); } catch { /* rollback best effort */ }
            if (nextOccasions !== undefined) {
                try { await this.persistOccasions(previousOccasions); } catch { /* rollback best effort */ }
            }
            if (nextTemplates !== undefined) {
                try { await this.saveData(USER_TEMPLATES_NAME, previousTemplates); } catch { /* rollback best effort */ }
            }
            if (nextIcons !== undefined) {
                try { await this.saveData(CUSTOM_ICON_LIBRARY_NAME, previousIcons); } catch { /* rollback best effort */ }
            }
            return false;
        }
        });
    }

    private scheduleVaultBackup(): void {
        if (this.disposed || this.disposing || !this.storageReady || this.restoringFromVault) return;
        lvSnapshotVault.scheduleAutoBackup("siyuan-checkin");
    }

    private async applyVaultMerge(incoming: ExtractedCheckinVaultData): Promise<boolean> {
        if (this.disposed || this.disposing || !this.storageReady) return false;
        await this.ensureTier2Loaded();
        return withOccasionMirrorLock(async () => {
            this.restoringFromVault = true;
            try {
                const previousStore = this.cloneStore(this.store);
                const previousOccasions = this.occasionStore;
                const previousTemplates = this.userTemplates;
                const previousIcons = this.customIconLibrary;
                const previousJournalTemplates = this.journalCustomTemplates;
                const previousJournalIntegration = this.journalIntegrationPref;
                const previousPreferences = this.collectViewPreferences();

                try {
                    if (incoming.store) {
                        this.store = mergeNormalizedStores(this.store, incoming.store);
                        invalidateStoreIndex(this.store);
                        await this.persist();
                    }
                    if (incoming.occasionStore) {
                        const mergedOccasions = mergeOccasionStoresForVault(this.occasionStore, incoming.occasionStore);
                        this.occasionStore = mergedOccasions;
                        await this.persistOccasions(mergedOccasions);
                    }
                    if (incoming.userTemplates) {
                        const mergedTemplates = mergeUserTemplatesForVault(this.userTemplates, incoming.userTemplates);
                        await this.persistUserTemplates(mergedTemplates);
                    }
                    if (incoming.customIconLibrary) {
                        const mergedIcons = mergeCustomIconsForVault(this.customIconLibrary, incoming.customIconLibrary);
                        await this.persistCustomIconLibrary(mergedIcons);
                    }
                    if (incoming.journalData && Array.isArray(incoming.journalData.templates)) {
                        const incomingJournalTemplates = normalizeCustomJournalTemplates(incoming.journalData.templates);
                        const tplMap = new Map(this.journalCustomTemplates.map((tpl) => [tpl.id, tpl]));
                        for (const tpl of incomingJournalTemplates) {
                            if (!tplMap.has(tpl.id)) tplMap.set(tpl.id, tpl);
                        }
                        this.journalCustomTemplates = Array.from(tplMap.values());
                        if (incoming.journalData.integration) {
                            this.journalIntegrationPref = normalizeJournalIntegration(incoming.journalData.integration);
                        }
                        await this.saveJournalData();
                    }
                    if (incoming.viewPreferences) {
                        const mergedPrefs = mergeCheckinVaultPreferences(this.collectViewPreferences(), incoming.viewPreferences);
                        this.applyViewPreferences(mergedPrefs);
                        await this.persistViewPreferences();
                    }
                    clearAnchorResolveCache();
                    this.currentStreaks = this.computeStreaks();
                    this.invalidateSummary();
                    this.refreshLaunchpadBadge();
                    this.renderBackgroundUpdate();
                    return true;
                } catch {
                    this.store = previousStore;
                    invalidateStoreIndex(this.store);
                    this.occasionStore = previousOccasions;
                    this.userTemplates = previousTemplates;
                    this.customIconLibrary = previousIcons;
                    this.journalCustomTemplates = previousJournalTemplates;
                    this.journalIntegrationPref = previousJournalIntegration;
                    this.applyViewPreferences(previousPreferences);
                    try { await this.persist(); } catch { /* rollback best effort */ }
                    return false;
                }
            } finally {
                this.restoringFromVault = false;
            }
        });
    }

    getDueCount(): number {
        try {
            if (!this.store || !Array.isArray(this.store.items)) return 0;
            const now = currentCalendarDate();
            const activeItems = this.store.items.filter((i) => !i.archived);
            const scheduled = activeItems.filter((i) => isItemAvailableOnDate(i, now) && isScheduledToday(i, now));
            const done = scheduled.filter((i) => isComplete(this.store, i, now)).length;
            const todayDue = Math.max(0, scheduled.length - done);
            const repairDue = scanStreakRepairOpportunities(this.store, now).filter((o) => !o.exhausted).length;
            return todayDue + repairDue;
        } catch {
            return 0;
        }
    }

    /* 罗盘条目对象按引用保存在生态注册表中：后续原地刷新 badge 即可实时生效，
       避免每次打卡都要注销重注册。 */
    private buildLaunchpadItem(): LvLaunchpadItem {
        const due = this.getDueCount();
        const item: LvLaunchpadItem = {
            id: "siyuan-checkin",
            name: "打卡",
            fullName: "小驴打卡",
            svgIcon: "iconLvCheckin",
            color: "#f59e0b",
            desc: "习惯打卡 · 连击指数",
            digit: 1,
            badge: due > 0 ? `${due} 待办` : undefined,
            badgeType: "primary",
            badgeProvider: () => {
                const dueCount = this.getDueCount();
                return dueCount > 0 ? `${dueCount} 待办` : undefined;
            },
            actions: ["立即打卡全部待办", "快速记录一条", "查看年度热力图", "开启今日免打扰"],
            topBarElement: this.topBarElement || undefined,
            onClick: () => this.openMainTab(),
            onAction: (action) => void this.handleQuickAction(action),
        };
        return item;
    }

    /** 向小驴罗盘注册/同步入口与最新角标状态 (Epoch 7 Phase 5) */
    public registerLaunchpadEntry(): void {
        try {
            this.launchpadCleaner?.();
            this.launchpadItem = this.buildLaunchpadItem();
            this.launchpadCleaner = lvLaunchpad.register(this.launchpadItem);
        } catch { /* 容错降级 */ }
    }

    /** 供小驴罗盘热重载自愈与生态宿主唤醒 */
    public syncLaunchpadRegistry(): void {
        this.registerLaunchpadEntry();
    }

    /* 打卡/撤销/外部写入都会以 render 为收尾：在此把罗盘徽章对齐最新待办数。 */
    private refreshLaunchpadBadge(): void {
        if (!this.launchpadItem) return;
        const due = this.getDueCount();
        const next = due > 0 ? `${due} 待办` : undefined;
        if (this.launchpadItem.badge !== next) {
            this.launchpadItem.badge = next;
            lvLaunchpad.updateItem("siyuan-checkin", { badge: next });
        }
    }

    openMainTab(): void {
        this.openDefaultEntry();
    }

    openOccasionsEntry(): void {
        void this.ensureTier2Loaded().catch((err) => {
            console.warn("[siyuan-checkin] Open occasions failed to load Tier 2:", err);
        });
        setNextQuickDialogPage("occasions");
        this.openDefaultEntry();
        for (const root of this.roots()) {
            this.setPageForRoot("occasions", root);
        }
        this.render();
    }

    openReviewEntry(workspace?: "overview" | "records" | "analysis" | "lifelog" | "lifeHeatmap"): void {
        void this.ensureTier2Loaded().catch((err) => {
            console.warn("[siyuan-checkin] Open review failed to load Tier 2:", err);
        });
        if (workspace) {
            this.reviewWorkspace = workspace;
        }
        setNextQuickDialogPage("review");
        this.openDefaultEntry();
        const applyTarget = (root: HTMLElement) => {
            this.setPageForRoot("review", root);
            if (workspace) {
                this.setReviewStateForRoot(root, {reviewWorkspace: workspace});
            }
        };
        for (const root of this.roots()) {
            applyTarget(root);
        }
        if (this.tabOpenPromise) {
            void this.tabOpenPromise.then(() => {
                if (!this.disposed && !this.disposing && this.tabElement) {
                    applyTarget(this.tabElement);
                    this.render(this.tabElement);
                }
            });
        }
        this.render();
    }

    openQuickRecordEntry(): void {
        setNextQuickDialogPage("editor");
        this.openDefaultEntry();
        for (const root of this.roots()) {
            this.setPageForRoot("editor", root);
        }
        this.render();
    }

    private async completeAllPendingToday(): Promise<void> {
        if (!this.store || !Array.isArray(this.store.items)) return;
        const now = currentCalendarDate();
        const activeItems = this.store.items.filter((i) => !i.archived);
        const scheduled = activeItems.filter((i) => isItemAvailableOnDate(i, now) && isScheduledToday(i, now));
        const pendingIds = scheduled.filter((i) => !isComplete(this.store, i, now)).map((i) => i.id);
        if (pendingIds.length === 0) {
            lvNotify.capsule({ source: "打卡", message: "今日待办均已完成！", level: "info" });
            return;
        }
        const success = await this.completeItems(pendingIds);
        if (success) {
            lvLaunchpad.haptic(10);
            this.refreshLaunchpadBadge();
            lvNotify.capsule({ source: "打卡", message: `已完成全部 ${pendingIds.length} 项今日待办`, level: "success" });
            this.render();
        }
    }

    async handleQuickAction(action: string): Promise<void> {
        switch (action) {
            case "立即打卡全部待办":
                await this.completeAllPendingToday();
                break;
            case "快速记录一条":
                this.openQuickRecordEntry();
                break;
            case "查看今日待办":
            case "立即记录今日打卡":
                this.openDefaultEntry();
                break;
            case "开启今日免打扰":
            case "开启今日免打扰静音":
                lvNotify.muteToday("daily-reminder");
                lvLaunchpad.haptic(10);
                lvNotify.capsule({ source: "打卡", message: "已开启今日免打扰静音", level: "info" });
                break;
            case "追加写今日日记 (Daily Note)":
                await this.syncTodayCheckinsToLifelogJournal();
                break;
            case "查看年度热力图":
            case "查看年度习惯热力图":
                this.openReviewEntry("lifeHeatmap");
                break;
            case "导出打卡数据明细": {
                const settingsMod = _settingsModule ?? await loadSettingsModule();
                if (!settingsMod) { showMessage(t("chunk.failed")); break; }
                const [reminderDeliveryRaw, focusDiagnosticsRaw] = await Promise.all([
                    this.loadData(REMINDER_DELIVERY_STORAGE_NAME).catch(() => undefined),
                    this.loadData(FOCUS_DIAGNOSTICS_STORAGE_NAME).catch(() => undefined),
                ]);
                const envelope = settingsMod.createBackupEnvelopeFromBuckets({
                    pluginVersion: PLUGIN_VERSION,
                    store: this.cloneStore(),
                    viewPreferences: this.collectViewPreferences(),
                    userTemplates: this.userTemplates,
                    customIconLibrary: this.customIconLibrary,
                    journalData: {templates: this.journalCustomTemplates, integration: this.journalIntegrationPref},
                    occasionStore: this.occasionStore,
                    auditEntries: this.auditEntries,
                    reminderActions: this.reminderUserActions,
                    suggestionWorkflow: this.suggestionWorkflow,
                    reminderDelivery: reminderDeliveryRaw ?? null,
                    focusDiagnostics: focusDiagnosticsRaw ?? serializeDockTomatoCompletionIssues(),
                    analysisCache: this.analysisHistory,
                    includeSensitive: false,
                });
                const outcome = await downloadBackupEnvelopeFor(envelope);
                if (outcome === "failed") {
                    this.recordDiagnostic("save-failed", "envelope-export-save-failed");
                    lvNotify.capsule({ source: "打卡", message: "打卡数据明细导出失败", level: "error" });
                    break;
                }
                lvNotify.capsule({ source: "打卡", message: "打卡数据明细导出已完成", level: "success" });
                break;
            }
            default:
                this.openDefaultEntry();
                break;
        }
    }

    searchCheckinContent(keyword: string): LvSearchResultItem[] {
        const kw = keyword.trim().toLowerCase();
        if (!kw || !this.store) return [];

        const results: LvSearchResultItem[] = [];
        const itemMap = new Map<string, CheckinItem>();
        const now = currentCalendarDate();

        // 0. 手机高频实体：优先匹配今日未完成待办
        const isTodayQuery = kw === "今日" || kw === "待办" || kw === "打卡" || kw === "今天";
        for (const item of (this.store.items || [])) {
            itemMap.set(item.id, item);
            if (item.archived) continue;
            const scheduled = isItemAvailableOnDate(item, now) && isScheduledToday(item, now);
            const done = scheduled ? isComplete(this.store, item, now) : true;
            if (scheduled && !done) {
                const matchName = item.name.toLowerCase().includes(kw);
                if (isTodayQuery || matchName) {
                    results.push({
                        id: `checkin-todo-${item.id}`,
                        source: "打卡",
                        category: "todo",
                        title: `今日待办: ${item.icon ? `${item.icon} ` : ""}${item.name}`,
                        snippet: `待打卡 · 目标 ${item.target}${item.unit || "次"} · 连击 🔥 ${this.computeStreaks().get(item.id) || 0}`,
                        badge: "待办",
                        linkBlockId: item.noteAnchor?.blockId,
                        onClick: () => { this.openDefaultEntry(); },
                    });
                }
            }
        }

        // 1. 检索打卡项目
        for (const item of (this.store.items || [])) {
            const matchName = item.name.toLowerCase().includes(kw);
            const matchGroup = item.group?.toLowerCase().includes(kw);
            const matchUnit = item.unit ? item.unit.toLowerCase().includes(kw) : false;
            if (matchName || matchGroup || matchUnit) {
                results.push({
                    id: `checkin-item-${item.id}`,
                    source: "打卡",
                    category: "habit",
                    title: `${item.icon ? `${item.icon} ` : ""}${item.name}`,
                    snippet: `目标 ${item.target}${item.unit || "次"} · ${item.group || "常用"} · ${item.schedule?.type === "weekly" ? "每周" : "每日"}`,
                    badge: item.archived ? "已归档" : "习惯",
                    linkBlockId: item.noteAnchor?.blockId,
                    onClick: () => { this.openDefaultEntry(); },
                });
            }
        }

        // 2. 检索打卡流水日志/随笔备注 (最多取近 20 条命中)
        let logMatches = 0;
        const events = this.store.events || [];
        for (let i = events.length - 1; i >= 0 && logMatches < 20; i--) {
            const event = events[i];
            const item = itemMap.get(event.itemId);
            const itemName = item?.name || "打卡";
            const noteMatch = event.note?.toLowerCase().includes(kw);
            const nameMatch = itemName.toLowerCase().includes(kw);
            if (noteMatch || (nameMatch && event.note)) {
                logMatches++;
                results.push({
                    id: `checkin-event-${event.id}`,
                    source: "打卡",
                    category: "log",
                    title: `打卡日志: ${itemName} +${event.value}${event.unit || "次"}`,
                    snippet: `${event.localDate} ${event.note ? `· ${event.note}` : ""}`,
                    badge: event.kind === "skip" ? "跳过" : "打卡",
                    onClick: () => { this.openDefaultEntry(); },
                });
            }
        }

        // 3. 检索事项 2.0 (倒数日/纪念日/任务日程/待办)
        const occasions = this.occasionStore?.occasions || [];
        for (const occ of occasions) {
            const matchName = occ.name?.toLowerCase().includes(kw);
            const matchNote = occ.note?.toLowerCase().includes(kw);
            if (matchName || matchNote) {
                results.push({
                    id: `checkin-occasion-${occ.id}`,
                    source: "打卡",
                    category: "occasion",
                    title: `事项: ${occ.name}`,
                    snippet: `${occ.date} · ${occ.note || "无备注"} · ${occ.enabled ? "生效中" : "已停用"}`,
                    badge: occ.kind || "事项",
                    linkBlockId: occ.blockId,
                    onClick: () => {
                        this.openOccasionsEntry();
                    },
                });
            }
        }

        return results;
    }

    async addTemporaryTodoItem(title?: string, dueDate?: string): Promise<CheckinItem | undefined> {
        if (this.disposed || this.disposing || this.initializationState !== "ready" || !this.storageReady || !this.store || !Array.isArray(this.store.items)) {
            return undefined;
        }
        const name = (title || "管家到期待办").trim();
        if (!name || name === "测试待办项") return undefined;

        let resultItem: CheckinItem | undefined;
        let createdNew = false;

        await this.enqueueMutation(async () => {
            const existing = this.store.items.find((i) => !i.archived && i.name === name);
            if (existing) {
                resultItem = existing;
                return;
            }
            const now = new Date().toISOString();
            const today = dateKey(currentCalendarDate());
            const created = normalizeCheckinItem({
                id: makeId("item"),
                name,
                icon: "📌",
                kind: "binary",
                target: 1,
                unit: "次",
                schedule: {type: "daily"},
                priority: "high",
                group: "管家待办",
                createdDate: today,
                createdAt: now,
                updatedAt: now,
            });
            if (!created) return;
            this.store = {...this.store, items: [...this.store.items, created]};
            await this.persist();
            resultItem = created;
            createdNew = true;
        });

        if (createdNew) {
            this.render();
            try {
                lvNotify.capsule({
                    source: "打卡",
                    message: `已自动创建管家到期待办: ${name}`,
                    level: "info",
                });
            } catch { /* ignore */ }
        }

        return resultItem;
    }

    /** T-1509：外部写入失败归因——outcome.reason 让调用方区分配置拒绝与可重试存储失败；
        只有 storage-failed 会入待处理箱，其余拒绝不入箱（不自动复活）。 */
    private async recordExternalEvent(input: {itemId: string; value?: number; unit?: string; source?: CheckinEvent["source"]; note?: string; externalRef?: string; attachment?: string; energy?: 1 | 2 | 3 | 4 | 5}, moment: ActionMoment, expectedRevisionFingerprint?: string, outcome?: ExternalWriteOutcome): Promise<CheckinEvent | undefined> {
        const fail = (reason: NonNullable<ExternalWriteOutcome["reason"]>): undefined => {
            if (outcome) outcome.reason = reason;
            return undefined;
        };
        if (this.disposed || this.initializationState !== "ready" || !input || typeof input !== "object" || !this.storageReady) {
            return fail("lifecycle");
        }
        const item = getActiveItemById(this.store, input.itemId);
        const actionDate = calendarDateFromKey(moment.localDate);
        if (!item || !isItemAvailableOnDate(item, actionDate)) {
            return fail("item-unavailable");
        }
        if (input.value !== undefined && typeof input.value !== "number") {
            return fail("invalid-value");
        }
        const value = input.value ?? 1;
        if (!Number.isFinite(value) || value < 0) {
            return fail("invalid-value");
        }
        const source: CheckinEvent["source"] = input.source === "manual" || input.source === "tomato" || input.source === "import" || input.source === "sireader" || input.source === "siplayer" || input.source === "weread" || input.source === "yeguif" ? input.source : "api";
        const externalRef = typeof input.externalRef === "string" && input.externalRef ? input.externalRef : undefined;
        const taskHorizonRef = externalRef?.trim();
        if (taskHorizonRef?.startsWith("taskhorizon:") && (source !== "api" || !isTaskHorizonExternalRef(taskHorizonRef))) {
            return fail("identity-rejected");
        }
        if (externalRef) {
            const existing = this.store.events.find((event) => event.itemId === item.id && (event.source === source || event.externalRef === externalRef) && event.externalRef === externalRef);
            if (existing) {
                const revision = getItemRevisionForDate(item, actionDate);
                const currentStreak = computeStreaksValue(this.store).get(item.id) || 0;
                this.setRecentRecord({
                    eventId: existing.id,
                    itemId: item.id,
                    message: t("msg.recordedToast", {name: item.name, value: formatNumber(existing.value), unit: existing.unit || "次"}),
                    progress: getProgress(this.store, item, actionDate),
                    target: revision.schedule.type === "quota" ? revision.schedule.quota?.amount || revision.target : revision.target,
                    unit: existing.unit || "次",
                    source: existing.source,
                    localDate: existing.localDate,
                    ...(STREAK_MILESTONES.includes(currentStreak) ? {milestone: currentStreak} : {}),
                });
                return {...existing};
            }
        }
        if (!expectedRevisionFingerprint || this.revisionFingerprint(item, actionDate) !== expectedRevisionFingerprint) {
            return fail("revision-changed");
        }
        const revision = getItemRevisionForDate(item, actionDate);
        /* T-1786：二值完成与戒除破戒在 recordExternalEvent 与 recordEvent 保持同口径：
           atMost 首次破戒可写，多次破戒拦截；普通二值已完成直接拦截。 */
        const direction = getItemDirectionForDate(item, actionDate);
        if (revision.kind === "binary") {
            if (direction === "atMost") {
                const hasLapsed = getEventsForDay(this.store, item.id, actionDate).some((e) => !isSkipEvent(e));
                if (hasLapsed) {
                    return fail("already-complete");
                }
            } else if (isComplete(this.store, item, actionDate)) {
                return fail("already-complete");
            }
        }
        const requestedUnit = typeof input.unit === "string" && input.unit.trim() ? input.unit.trim().slice(0, 16) : revision.unit;
        if (requestedUnit !== revision.unit) {
            return fail("unit-mismatch");
        }
        const unit = revision.unit;
        const note = typeof input.note === "string" ? input.note : undefined;
        const attachment = typeof input.attachment === "string" ? input.attachment : undefined;
        const energy = Number.isInteger(input.energy) && Number(input.energy) >= 1 && Number(input.energy) <= 5 ? input.energy : undefined;
        const event = this.makeEvent(item, value, source, unit, note, externalRef, moment, attachment, energy);
        const previous = this.store;
        const next = appendEvent(this.store, event);
        if (next === this.store) return fail("unchanged");
        this.store = next;
        try {
            await this.persist();
        } catch {
            this.store = previous;
            /* T-1509：可重试存储失败——持久化最少字段入箱，恢复/重试时全量重查，不静默丢失。 */
            if (externalRef) {
                const pending = buildExternalPendingEntry({itemId: item.id, value, unit, note, source, externalRef}, moment, new Date().toISOString());
                if (pending) {
                    await this.mergeExternalPendingFromRemoteUnlocked();
                    const buffered = enqueueExternalPending(this.externalPendingBox, pending);
                    this.externalPendingBox = buffered.box;
                    if (buffered.outcome === "full") showMessage(t("set.externalPendingFull"));
                    await this.persistExternalPendingBox();
                }
            }
            return fail("storage-failed");
        }
        this.invalidateSummary();
        this.broadcast({type: "event-recorded", item, event});
        this.broadcast({type: "analytics-updated", analyticsAsOf: event.localDate});
        /* T-1786：API 与外部写入成功同样更新 recentRecord 回执与撤销对象 */
        const currentStreak = computeStreaksValue(this.store).get(item.id) || 0;
        this.setRecentRecord({
            eventId: event.id,
            itemId: item.id,
            message: t("msg.recordedToast", {name: item.name, value: formatNumber(event.value), unit: revision.unit || "次"}),
            progress: getProgress(this.store, item, actionDate),
            target: revision.schedule.type === "quota" ? revision.schedule.quota?.amount || revision.target : revision.target,
            unit: revision.unit || "次",
            source: event.source,
            localDate: event.localDate,
            ...(STREAK_MILESTONES.includes(currentStreak) ? {milestone: currentStreak} : {}),
        });
        this.pendingLocalItemId = item.id;
        this.pendingLocalItemDate = event.localDate;
        this.renderBackgroundUpdate();
        this.maybeAutoArchiveAfterRecord(item);
        return {...event};
    }

    /** External duration adapters emit minutes. Resolve the active revision at
        setup time and at ingest time so a unit edit cannot silently turn
        minutes into hours. */
    private currentItemUnit(itemId: string): string | undefined {
        const item = getActiveItemById(this.store, itemId);
        return item ? getItemRevisionForDate(item, currentCalendarDate()).unit : undefined;
    }

    private itemUnitOnDate(itemId: string, localDate: string): string | undefined {
        const item = getActiveItemById(this.store, itemId);
        return item ? getItemRevisionForDate(item, calendarDateFromKey(localDate)).unit : undefined;
    }

    private hasMinuteTarget(itemId: string): boolean {
        return this.currentItemUnit(itemId) === "分钟";
    }

    private hasMinuteTargetOnDate(itemId: string, localDate: string): boolean {
        return this.itemUnitOnDate(itemId, localDate) === "分钟";
    }

    private hasHealthTarget(itemId: string, metric: "steps" | "weight"): boolean {
        const unit = this.currentItemUnit(itemId);
        return metric === "steps" ? unit === "步" || unit === "步数" : unit === "公斤" || unit === "千克" || unit === "kg";
    }

    private hasHealthTargetOnDate(itemId: string, metric: "steps" | "weight", localDate: string): boolean {
        const unit = this.itemUnitOnDate(itemId, localDate);
        return metric === "steps" ? unit === "步" || unit === "步数" : unit === "公斤" || unit === "千克" || unit === "kg";
    }

    /** 自动归档检查（D-165/T-1161）：单条与批量记录共享同一批处理入口。 */
    private maybeAutoArchiveAfterRecord(item: CheckinItem): void {
        this.maybeAutoArchiveItemsAfterRecord([item]);
    }

    /** 达标项目在一次 mutation 中统一归档和持久化；撤销仍不会自动恢复。 */
    private maybeAutoArchiveItemsAfterRecord(items: readonly CheckinItem[]): void {
        if (this.disposed || this.disposing) return;
        const eligibleIds = new Set(items.filter((item) => {
            const target = item.autoArchive?.afterDays;
            return Boolean(target && !item.archived && countCompletedDays(this.store, item, currentCalendarDate()) >= target);
        }).map((item) => item.id));
        if (!eligibleIds.size) return;
        void this.enqueueMutation(async () => {
            const currentEligible = new Set<string>();
            const targets = new Map<string, number>();
            const asOf = currentCalendarDate();
            for (const id of eligibleIds) {
                const current = getItemById(this.store, id);
                const target = current?.autoArchive?.afterDays;
                if (!current || !target || current.archived || countCompletedDays(this.store, current, asOf) < target) continue;
                currentEligible.add(id);
                targets.set(id, target);
            }
            if (!currentEligible.size) return [] as Array<{item: CheckinItem; target: number}>;
            const previous = this.store;
            const archived = this.applyArchivedItems(currentEligible, captureActionMoment());
            try {
                await this.persist();
            } catch {
                this.store = previous;
                showMessage(t("msg.saveFail"));
                return [] as Array<{item: CheckinItem; target: number}>;
            }
            this.invalidateSummary();
            for (const item of archived) {
                this.broadcast({type: "item-updated", item});
                this.broadcast({type: "item-archived", item});
            }
            this.renderBackgroundUpdate();
            return archived.map((item) => ({item, target: targets.get(item.id) || 0}));
        }).then((archived) => {
            if (!archived?.length) return;
            if (archived.length === 1) showMessage(t("msg.autoArchived", {name: archived[0].item.name, n: archived[0].target}));
            else showMessage(t("msg.autoArchivedMany", {n: archived.length}));
        }).catch(() => undefined);
    }

    /* ===== 底栏番茄钟完成回写(D-227):收件箱、内部写入器与幂等重试 =====
       写入判定顺序固定为:已入账 duplicate → 墓碑 discarded → 项目/映射/跳过日 blocked → 写入。
       duplicate 判定必须在项目可用性之前,否则归档后重复通知会误报 missing-item。 */

    private collectDockTomatoTombstonedIdentities(): ReadonlySet<string> {
        const identities = new Set<string>();
        for (const tombstone of this.store.eventTombstones || []) {
            if (tombstone.source !== "tomato") continue;
            const ref = tombstone.externalRef || "";
            if (!ref.startsWith("docktomato:")) continue;
            const identity = ref.slice("docktomato:".length);
            if (identity) identities.add(identity);
        }
        return identities;
    }

    /** 内部写入器:调用方已持有存储锁(enqueueMutation),不得再经公开 recordEvent 重新排队。 */
    private async recordDockTomatoCompletionUnlocked(entry: DockTomatoPendingCompletion): Promise<DockTomatoCompletionWriteResult> {
        if (this.disposed || this.disposing || this.initializationState !== "ready" || !this.storageReady) return {kind: "retry", reason: "storage-not-ready"};
        const ref = entry.externalRef;
        const existing = this.store.events.find((event) => event.itemId === entry.itemId && event.source === "tomato" && event.externalRef === ref);
        if (existing) {
            resolveDockTomatoCompletionWriteIssue(entry.identity);
            void this.persistFocusDiagnosticsBestEffort();
            return {kind: "duplicate", eventId: existing.id};
        }
        if ((this.store.eventTombstones || []).some((tombstone) => tombstone.source === "tomato" && tombstone.externalRef === ref)) return {kind: "discarded"};
        const item = getItemById(this.store, entry.itemId);
        if (!item) return {kind: "blocked", reason: "missing-item"};
        if (item.archived) return {kind: "blocked", reason: "archived-item"};
        if (item.direction === "atMost") return {kind: "blocked", reason: "at-most-item"};
        const completionDate = calendarDateFromKey(entry.localDate);
        if (!isItemAvailableOnDate(item, completionDate)) return {kind: "blocked", reason: "not-scheduled"};
        const revision = getItemRevisionForDate(item, completionDate);
        if (revision.kind === "binary") return {kind: "blocked", reason: "mapping-changed"};
        if (revision.unit !== entry.itemUnit) return {kind: "blocked", reason: "mapping-changed"};
        const currentMode = item.tomatoMode === "sessions" ? "sessions" : "minutes";
        if (currentMode !== entry.tomatoMode) return {kind: "blocked", reason: "mapping-changed"};
        /* 跳过日:保留待处理由用户决定,不默默删除跳过、也不把专注转成破戒。 */
        if (getSkipDatesForItem(this.store, entry.itemId).has(entry.localDate) && !isComplete(this.store, item, completionDate)) {
            return {kind: "blocked", reason: "skipped-day"};
        }
        const value = dockTomatoCompletionValue(revision.unit, entry.tomatoMode, entry.durationMinutes);
        if (value === undefined || value <= 0) return {kind: "blocked", reason: "invalid-duration"};
        const event = this.makeEvent(item, value, "tomato", revision.unit, t("record.tomatoSource"), ref, {occurredAt: entry.occurredAt, localDate: entry.localDate});
        const previous = this.store;
        const next = appendEvent(this.store, event);
        if (next === this.store) {
            const stored = this.store.events.find((candidate) => candidate.itemId === entry.itemId && candidate.source === "tomato" && candidate.externalRef === ref);
            if (stored) {
                resolveDockTomatoCompletionWriteIssue(entry.identity);
                void this.persistFocusDiagnosticsBestEffort();
                return {kind: "duplicate", eventId: stored.id};
            }
            return {kind: "discarded"};
        }
        this.store = next;
        try {
            await this.persist();
        } catch {
            this.store = previous;
            return {kind: "retry", reason: "persist-failed"};
        }
        resolveDockTomatoCompletionWriteIssue(entry.identity);
        void this.persistFocusDiagnosticsBestEffort();
        this.invalidateSummary();
        this.broadcast({type: "event-recorded", item, event});
        this.broadcast({type: "analytics-updated", analyticsAsOf: event.localDate});
        this.pendingLocalItemId = item.id;
        this.pendingLocalItemDate = event.localDate;
        this.renderBackgroundUpdate();
        this.maybeAutoArchiveAfterRecord(item);
        /* 锚点回写是尽力而为的旁路(D-218):失败不影响入账;
           自动来源说明不追加为用户备注,仅刷新锚点状态属性。 */
        void this.writebackNoteAnchor(item, {state: "done", value, unit: revision.unit});
        return {kind: "recorded", eventId: event.id};
    }

    /** 收件箱写入器：调用方必须已持有主存储锁。 */
    private async persistDockTomatoInbox(): Promise<boolean> {
        try {
            await this.saveData(DOCKTOMATO_INBOX_STORAGE_NAME, serializeInboxStore(this.dockTomatoInbox));
            return true;
        } catch {
            return false;
        }
    }

    /** 收件箱旁路写入：先在独占锁内合并另一窗口的待处理状态，再写回。 */
    private async persistDockTomatoInboxWithLock(): Promise<boolean> {
        await this.ensureTier2Loaded();
        return this.withStorageLock(async () => {
            await this.mergeDockTomatoInboxFromRemoteUnlocked();
            return this.persistDockTomatoInbox();
        });
    }

    private async mergeDockTomatoInboxFromRemoteUnlocked(): Promise<void> {
        try {
            const stored = await this.loadData(DOCKTOMATO_INBOX_STORAGE_NAME);
            if (stored) this.dockTomatoInbox = mergeInboxStores(this.dockTomatoInbox, normalizeInboxStore(stored));
        } catch {
            /* 远端读取失败不阻断本窗口继续保留并写回已接收通知。 */
        }
    }

    private scheduleDockTomatoInboxWake(): void {
        if (this.dockTomatoInboxTimer !== undefined) {
            window.clearTimeout(this.dockTomatoInboxTimer);
            this.dockTomatoInboxTimer = undefined;
        }
        if (this.disposed || this.disposing) return;
        const delay = inboxNextWakeDelayMs(this.dockTomatoInbox, new Date().toISOString());
        if (delay === undefined) return;
        this.dockTomatoInboxTimer = window.setTimeout(() => {
            this.dockTomatoInboxTimer = undefined;
            void this.reconcileDockTomatoInbox();
        }, Math.min(Math.max(delay, 250), 60000));
    }

    /** 恢复入口:初始化后与重试到期时驱动;仅在有到期项时唤醒,无常驻定时器。 */
    private async reconcileDockTomatoInbox(): Promise<void> {
        if (this.disposed || this.disposing || !this.acceptingOperations || this.initializationState !== "ready") return;
        await this.ensureTier2Loaded();
        const due = inboxDueEntries(this.dockTomatoInbox, new Date().toISOString());
        for (const entry of due) {
            if (this.disposed || this.disposing || !this.acceptingOperations) return;
            await this.processDockTomatoCompletion(entry);
        }
        this.scheduleDockTomatoInboxWake();
    }

    /** 桥完成事件的宿主通道:先把合法通知缓冲进收件箱,再在同一个受保护工作单元内 写入 → 移除/标记。
        未就绪、排队器刷新失败等任何失败路径都只影响处理时机,不丢已接收的通知。 */
    private processDockTomatoCompletion(entry: DockTomatoPendingCompletion): Promise<DockTomatoCompletionWriteResult> {
        const nowIso = new Date().toISOString();
        /* 先缓冲:内存收件箱是后续一切失败路径的兜底,不得跳过。 */
        const buffered = upsertInboxEntry(this.dockTomatoInbox, entry, nowIso);
        if (buffered.outcome === "full") {
            showMessage(t("msg.dockInboxFull"));
            return Promise.resolve({kind: "blocked", reason: "inbox-full"});
        }
        this.dockTomatoInbox = buffered.store;
        if (!this.acceptingOperations || this.initializationState !== "ready") {
            /* 数据尚未就绪或已停止接受操作:先缓冲并尽力落盘,恢复后由 reconcile 处理。 */
            void this.persistDockTomatoInboxWithLock();
            return Promise.resolve({kind: "retry", reason: "storage-not-ready"});
        }
        return this.enqueueMutation(async (): Promise<DockTomatoCompletionWriteResult> => {
            if (this.disposed || this.disposing || this.initializationState !== "ready" || !this.storageReady) return {kind: "retry", reason: "storage-not-ready"};
            const unitNow = new Date().toISOString();
            /* 跨窗口合并:锁内重读收件箱逐项合并,不让窗口互相覆盖对方的待处理项。 */
            await this.mergeDockTomatoInboxFromRemoteUnlocked();
            const upsert = upsertInboxEntry(this.dockTomatoInbox, entry, unitNow);
            if (upsert.outcome === "conflict") {
                /* 同身份不同载荷:停止写入,保留先接收的数据,不覆盖。 */
                showMessage(t("msg.dockInboxConflict"));
                return {kind: "blocked", reason: "payload-conflict"};
            }
            this.dockTomatoInbox = upsert.store;
            const inboxPersisted = await this.persistDockTomatoInbox();
            if (!inboxPersisted) {
                /* 先保存收件箱失败:保留内存待处理项并标记重试,不得显示成已保存。 */
                showMessage(t("msg.dockInboxSaveFail"));
            }
            const result = await this.recordDockTomatoCompletionUnlocked(entry);
            if (result.kind === "recorded" || result.kind === "duplicate") {
                this.dockTomatoInbox = removeInboxEntry(this.dockTomatoInbox, entry.identity);
                const cleanupPersisted = await this.persistDockTomatoInbox();
                if (!cleanupPersisted) {
                    /* 主记录已成功,收件箱删除失败:保留待处理,恢复后以 duplicate 收尾不再新增。 */
                    this.dockTomatoInbox = upsertInboxEntry(this.dockTomatoInbox, {...entry, state: "pending", attempts: 0, nextAttemptAt: undefined, lastError: "inbox-cleanup-pending", updatedAt: new Date().toISOString()}, new Date().toISOString()).store;
                    /* 仍在 enqueueMutation 的存储锁内：等待补写完成，避免锁释放后
                       旧窗口的 fire-and-forget 写入覆盖另一窗口刚提交的收件箱状态。 */
                    await this.persistDockTomatoInbox();
                }
            } else if (result.kind === "retry") {
                this.dockTomatoInbox = markInboxRetry(this.dockTomatoInbox, entry.identity, result.reason, new Date().toISOString());
                await this.persistDockTomatoInbox();
            } else if (result.kind === "blocked") {
                this.dockTomatoInbox = markInboxBlocked(this.dockTomatoInbox, entry.identity, result.reason, new Date().toISOString());
                await this.persistDockTomatoInbox();
            }
            this.scheduleDockTomatoInboxWake();
            return result;
        }).then((result) => {
            if (!result) {
                /* 排队器刷新失败等工作单元未执行:内存条目已缓冲,尽力落盘并按 retry 上报。 */
                void this.persistDockTomatoInboxWithLock();
                return {kind: "retry", reason: "storage-refresh-failed"} as DockTomatoCompletionWriteResult;
            }
            return result;
        });
    }

    /**
     * 监听 Task Horizon (任务视界) 任务完成事件 (tm:task-completed)，实现打卡自动入账。
     * 点对点去中心化直连，支持标签精准匹配 (#checkin:id) 与标题子串模糊匹配。
     */
    private bindTaskHorizonConsumer(): void {
        this.taskHorizonUnsubscribe = onTaskHorizonCompleted(async (detail: TaskHorizonCompletedEventDetail) => {
            if (!detail || !detail.title) return;
            if (this.disposed || this.disposing || !this.acceptingOperations || this.initializationState !== "ready" || !this.storageReady) {
                return;
            }

            const title = String(detail.title || "").trim();
            const blockId = String(detail.blockId || detail.id || "");
            const tags = Array.isArray(detail.tags) ? detail.tags : [];
            const localDate = dateKey(currentCalendarDate());

            try {
                // T-2022 路径 A：若完成的任务块是小驴事项的镜像块，自动标记对应事项本期已完成
                if (blockId) {
                    if (this.taskHorizonTodayTasks.some((entry) => (entry.blockId || entry.id) === blockId)) {
                        this.taskHorizonTodayTasks = this.taskHorizonTodayTasks.filter((entry) => (entry.blockId || entry.id) !== blockId);
                        this.renderBackgroundUpdate();
                    }
                    const matchedOccasion = this.occasionStore.occasions.find((occ) => occ.enabled && occ.blockId === blockId);
                    if (matchedOccasion) {
                        const occDate = getOccurrenceDate(matchedOccasion, localDate) || matchedOccasion.date;
                        if (!isOccasionCompleted(matchedOccasion, occDate)) {
                            await this.enqueueMutation(() => this.setOccasionCompleted(matchedOccasion.id, occDate, true));
                        }
                    }
                }

                if (!title) return;
                const activeItems = this.store.items.filter((i) => !i.archived);
                if (!activeItems.length) return;

                // 智能匹配：
                // 1. tags 显式指定：checkin:<itemId> 或 打卡:<itemId> 或 打卡:<itemName>
                let targetItem = activeItems.find((i) =>
                    tags.includes(`checkin:${i.id}`) ||
                    tags.includes(`打卡:${i.id}`) ||
                    tags.includes(`打卡:${i.name}`)
                );

                // 2. 标题包含习惯项名称（按名称长度降序，优先长词）
                if (!targetItem) {
                    const candidates = [...activeItems]
                        .filter((i) => i.name && i.name.length >= 2 && title.includes(i.name))
                        .sort((a, b) => b.name.length - a.name.length);
                    targetItem = candidates[0];
                }

                if (!targetItem) return;

                // 3. 稳定幂等键（支持循环轮次 occurrenceId）
                const externalRef = detail.occurrenceId
                    ? `task-horizon:${blockId || targetItem.id}:${detail.occurrenceId}`
                    : `task-horizon:${blockId || targetItem.id}:${localDate}`;

                const occurredAt = typeof detail.completedAt === "number" && detail.completedAt > 0
                    ? new Date(detail.completedAt).toISOString()
                    : new Date().toISOString();

                const results = await this.recordEventsBatch([{
                    itemId: targetItem.id,
                    value: 1,
                    source: "api",
                    externalRef,
                    note: `Task Horizon 联动: ${title}`,
                    occurredAt,
                }]);

                if (results?.[0]?.kind === "recorded") {
                    console.info(`[小驴打卡] 联动 Task Horizon 完成习惯打卡: 【${targetItem.name}】(任务: ${title})`);
                }
            } catch (err) {
                console.warn("[小驴打卡] 处理 Task Horizon 任务联动异常:", err);
            }
        });
    }

    /** v5-2 幂等批量写(D-240):单遍规划→单次追加→单次持久化;宿主级失败整体拒绝。支持 AbortSignal 取消。 */
    private async recordEventsBatch(inputs: readonly {itemId: string; value?: number; unit?: string; source?: "api"; externalRef?: string; note?: string; occurredAt?: string}[], options?: {signal?: AbortSignal}): Promise<BatchEntryResult[]> {
        if (this.disposed || this.disposing || !this.acceptingOperations || this.initializationState !== "ready" || !this.storageReady) {
            throw new Error("checkin: storage is not ready for batch recording");
        }
        if (options?.signal?.aborted) throw new Error("checkin: batch recording was aborted");
        if (!Array.isArray(inputs)) throw new TypeError("inputs 必须是数组");
        /* 公开入口在入队前捕获标量字段，调用方后续改写对象或数组不能改变已提交批次。 */
        const snapshot = Array.from(inputs, (input) => input && typeof input === "object" && !Array.isArray(input) ? {...input} : input);
        /* 空批次是合法的能力探测/无变化操作：不入队、不触碰存储，
           与 contracts/siyuan-checkin-contract 的公共契约保持一致。 */
        if (!snapshot.length) return [];
        if (snapshot.length > CHECKIN_BATCH_RECORD_LIMITS.maxItems) throw new TypeError("单批不得超过 " + CHECKIN_BATCH_RECORD_LIMITS.maxItems + " 条");
        const results = await this.enqueueMutation(async (): Promise<BatchEntryResult[]> => {
            if (this.disposed || this.disposing || !this.acceptingOperations || this.initializationState !== "ready" || !this.storageReady) throw new Error("checkin: storage is not ready");
            if (options?.signal?.aborted) throw new Error("checkin: batch recording was aborted");
            const {results, planned, recordedIndices, duplicateResultLinks} = planBatchRecord(this.store, snapshot, new Date().toISOString());
            if (!planned.length) return results;
            const previous = this.store;
            const events = planned.map((entry) => {
                const item = getItemById(this.store, entry.itemId);
                /* plan 阶段已校验项目存在;此处防御跳过。 */
                if (!item) throw new Error("checkin: batch plan referenced a missing item");
                return this.makeEvent(item, entry.value, "api", entry.unit, entry.note, entry.externalRef, {occurredAt: entry.occurredAt, localDate: entry.localDate});
            });
            const next = appendEvents(this.store, events);
            if (next === this.store) throw new Error("checkin: batch append was rejected");
            this.store = next;
            try {
                await this.persist();
            } catch {
                this.store = previous;
                throw new Error("checkin: batch persist failed");
            }
            recordedIndices.forEach((resultIndex, planIndex) => {
                const event = events[planIndex];
                if (event) results[resultIndex].eventId = event.id;
            });
            /* 批内相同 externalRef 的后续输入与首条输入共享事实事件。
               规划阶段不能知道 makeEvent 生成的 id，持久化成功后再把同一
               eventId 回填到 duplicate 回执，保证调用方可按输入逐项对账。 */
            duplicateResultLinks.forEach(({resultIndex, firstResultIndex}) => {
                const eventId = results[firstResultIndex]?.eventId;
                if (eventId) results[resultIndex].eventId = eventId;
            });
            this.invalidateSummary();
            const affected = new Map<string, CheckinItem>();
            for (let index = 0; index < events.length; index += 1) {
                const event = events[index];
                const item = getItemById(this.store, event.itemId);
                if (item) {
                    this.broadcast({type: "event-recorded", item, event});
                    affected.set(item.id, item);
                }
            }
            this.broadcast({type: "analytics-updated", analyticsAsOf: events[events.length - 1].localDate});
            const lastEvent = events[events.length - 1];
            this.pendingLocalItemId = lastEvent.itemId;
            this.pendingLocalItemDate = lastEvent.localDate;
            this.renderBackgroundUpdate();
            this.maybeAutoArchiveItemsAfterRecord([...affected.values()]);
            /* 锚点为尽力而为旁路(D-218):仅刷新状态,不携带单条数值。 */
            for (const item of affected.values()) void this.writebackNoteAnchor(item, {state: "done"});
            return results;
        });
        /* 通用队列为旧调用方保留 undefined 哨兵；批量契约将未执行/刷新失败映射为主机级拒绝。 */
        if (!Array.isArray(results) || results.length !== snapshot.length) throw new Error("checkin: batch was not executed");
        return results;
    }

        /* ===== 收件箱手动管理（T-1270）：设置页的重试/丢弃/撤销跳过并计入。 ===== */

    /** 手动重试：立即处理一条待处理/阻塞条目——用户显式动作,不受自动退避节奏限制。 */
    private async retryDockTomatoInboxEntry(identity: string): Promise<boolean> {
        const entry = this.dockTomatoInbox.items.find((item) => item.identity === identity);
        if (!entry) return false;
        const result = await this.processDockTomatoCompletion({...entry, nextAttemptAt: undefined});
        return result.kind === "recorded" || result.kind === "duplicate";
    }

    /** 丢弃：只清除收件箱条目,不写打卡墓碑——提供方若重发同一完成事件,会作为新通知重新接收。 */
    private async discardDockTomatoInboxEntry(identity: string): Promise<boolean> {
        return this.withStorageLock(async () => {
            await this.mergeDockTomatoInboxFromRemoteUnlocked();
            const next = removeInboxEntry(this.dockTomatoInbox, identity);
            if (next === this.dockTomatoInbox) return false;
            const previous = this.dockTomatoInbox;
            this.dockTomatoInbox = next;
            const persisted = await this.persistDockTomatoInbox();
            if (!persisted) {
                /* 删除是显式用户动作；落盘失败时保留内存条目，避免 UI
                   短暂显示已丢弃而下一次同步又把它复活。 */
                this.dockTomatoInbox = previous;
            }
            this.scheduleDockTomatoInboxWake();
            return persisted;
        });
    }

    /** 撤销跳过并计入:同一受保护单元内先写 skip 墓碑、再复用内部 writer 追加完成记录;
        主记录未入账时墓碑一并恢复,不留半完成状态(修复方案第五节)。 */
    private async undoSkipAndRecordDockTomatoInboxEntry(identity: string): Promise<boolean> {
        if (!this.acceptingOperations || this.initializationState !== "ready") return false;
        return this.enqueueMutation(async (): Promise<boolean> => {
            if (this.disposed || this.disposing || this.initializationState !== "ready" || !this.storageReady) return false;
            await this.mergeDockTomatoInboxFromRemoteUnlocked();
            const entry = this.dockTomatoInbox.items.find((item) => item.identity === identity);
            if (!entry) return false;
            const completionDate = calendarDateFromKey(entry.localDate);
            const skipEvents = getEventsForDay(this.store, entry.itemId, completionDate).filter((event) => isSkipEvent(event));
            const storeBeforeSkipRemoval = this.store;
            if (skipEvents.length) {
                this.store = removeEvents(this.store, skipEvents, new Date().toISOString());
            }
            const result = await this.recordDockTomatoCompletionUnlocked(entry);
            if (result.kind === "recorded" || result.kind === "duplicate") {
                if (result.kind === "duplicate" && skipEvents.length) {
                    /* duplicate 路径 writer 不持久化:skip 墓碑需要随本次显式保存。 */
                    try {
                        await this.persist();
                    } catch {
                        this.store = storeBeforeSkipRemoval;
                        showMessage(t("msg.dockInboxUndoSkipFail"));
                        return false;
                    }
                    this.invalidateSummary();
                    this.renderBackgroundUpdate();
                }
                const inboxBeforeCleanup = this.dockTomatoInbox;
                this.dockTomatoInbox = removeInboxEntry(this.dockTomatoInbox, identity);
                const cleanupPersisted = await this.persistDockTomatoInbox();
                if (!cleanupPersisted) {
                    /* 主记录已经落盘，但收件箱清理未落盘：恢复条目并让下次
                       重试以 duplicate 收尾，不能把动作反馈成已完成。 */
                    this.dockTomatoInbox = inboxBeforeCleanup;
                    showMessage(t("msg.dockInboxUndoSkipFail"));
                    this.scheduleDockTomatoInboxWake();
                    return false;
                }
                this.scheduleDockTomatoInboxWake();
                return true;
            }
            /* 未入账(含 writer 保存失败已自回滚):skip 墓碑一并恢复。 */
            this.store = storeBeforeSkipRemoval;
            const nowIso = new Date().toISOString();
            if (result.kind === "retry") this.dockTomatoInbox = markInboxRetry(this.dockTomatoInbox, identity, result.reason, nowIso);
            else if (result.kind === "blocked") this.dockTomatoInbox = markInboxBlocked(this.dockTomatoInbox, identity, result.reason, nowIso);
            await this.persistDockTomatoInbox();
            return false;
        });
    }

    /* ===== T-1509 外部失败待处理箱（D-293）：可重试存储失败的持久化、
       启动恢复与设置页重试/丢弃。重试决策在 features/external-pending.ts，
       宿主只负责用当前 store/偏好提供重查输入。容量与保留期常量见该模块。 ===== */

    /** 箱持久化：失败必须可见（externalPendingSaveFailed 置位），不静默。 */
    private async persistExternalPendingBox(options?: {internalTier2?: boolean}): Promise<boolean> {
        if (!options?.internalTier2) await this.ensureTier2Loaded();
        try {
            await this.saveData(EXTERNAL_PENDING_STORAGE_NAME, serializeExternalPendingBox(this.externalPendingBox));
            this.externalPendingSaveFailed = false;
            return true;
        } catch {
            this.externalPendingSaveFailed = true;
            return false;
        }
    }

    /** 来源治理重查：目标是否仍映射到该来源、通道是否启用。
        api 来源按登记前缀区分健康/笔记推导；其余 api 写入方（公开 API 消费者）无本地启用位。 */
    private externalPendingGovernance(entry: ExternalPendingEntry): {available: boolean; enabled: boolean} {
        const item = getActiveItemById(this.store, entry.itemId);
        if (!item) return {available: false, enabled: false};
        if (entry.source === "sireader") return {available: this.sireaderIntegration.itemId === entry.itemId, enabled: this.sireaderIntegration.enabled};
        if (entry.source === "siplayer") return {available: this.siplayerIntegration.itemId === entry.itemId, enabled: this.siplayerIntegration.enabled};
        if (entry.source === "weread") return {available: this.wereadIntegration.itemId === entry.itemId || this.wereadIntegration.finishItemId === entry.itemId || this.wereadIntegration.notesItemId === entry.itemId, enabled: this.wereadIntegration.enabled};
        if (entry.source === "yeguif") return {available: this.yeguifIntegration.itemId === entry.itemId || (this.yeguifIntegration.mappings || []).some((mapping) => mapping.itemId === entry.itemId), enabled: this.yeguifIntegration.enabled};
        if (entry.externalRef.startsWith("health:")) return {available: (this.healthInbox.metricBindings || []).some((binding) => binding.itemId === entry.itemId), enabled: this.healthInbox.enabled};
        if (entry.externalRef.startsWith("notequery:")) return {available: this.noteQuery.itemId === entry.itemId, enabled: this.noteQuery.enabled};
        return {available: true, enabled: true};
    }

    /** 单条重试决策输入（唯一组装点）：全部来自当前 store/偏好，禁止用入箱时的旧快照。 */
    private externalPendingRetryPlan(entry: ExternalPendingEntry) {
        const todayKey = dateKey(currentCalendarDate());
        const governance = this.externalPendingGovernance(entry);
        const tombstoned = this.store.eventTombstones.some((tombstone) => tombstone.source === entry.source && tombstone.externalRef === entry.externalRef && (!tombstone.itemId || tombstone.itemId === entry.itemId));
        const actionDate = calendarDateFromKey(entry.localDate);
        const item = getActiveItemById(this.store, entry.itemId);
        const unitMatches = Boolean(item) && getItemRevisionForDate(item as CheckinItem, actionDate).unit === entry.unit;
        return planExternalPendingRetry({
            targetAvailable: governance.available,
            sourceEnabled: governance.enabled,
            tombstoned,
            unitMatches,
            dateNotFuture: entry.localDate <= todayKey,
        });
    }

    /** 对单条待处理记录执行一次完整重试：拒绝给出可见原因；再失败记一次尝试；成功/重复移除。 */
    private async retryExternalPendingEntry(id: string): Promise<boolean> {
        if (this.disposed || this.disposing || this.initializationState !== "ready" || !this.storageReady) return false;
        await this.ensureTier2Loaded();
        const result = await this.enqueueMutation(async () => {
            await this.mergeExternalPendingFromRemoteUnlocked();
            const entry = this.externalPendingBox.items.find((item) => item.id === id);
            if (!entry) return false;
            const previous = this.externalPendingBox;
            const plan = this.externalPendingRetryPlan(entry);
            if (plan.kind === "refuse") {
                this.externalPendingBox = settleExternalPendingAfterRetry(this.externalPendingBox, id, {written: false, duplicate: false, reason: plan.reason}, new Date().toISOString());
                if (!await this.persistExternalPendingBox()) {
                    this.externalPendingBox = previous;
                    showMessage(t("set.externalPendingSaveFailed"));
                    return false;
                }
                showMessage(t(REFUSE_TOAST_KEYS[plan.reason] ?? "set.externalPendingRetryFail"));
                return false;
            }
            const outcome: ExternalWriteOutcome = {};
            const item = getActiveItemById(this.store, entry.itemId);
            if (!item) return false;
            const fingerprint = this.revisionFingerprint(item, calendarDateFromKey(entry.localDate));
            const recorded = await this.recordExternalEvent({itemId: entry.itemId, value: entry.value, unit: entry.unit, note: entry.note, source: entry.source, externalRef: entry.externalRef}, {occurredAt: entry.occurredAt, localDate: entry.localDate}, fingerprint, outcome);
            if (recorded) {
                this.externalPendingBox = settleExternalPendingAfterRetry(this.externalPendingBox, id, {written: true, duplicate: true}, new Date().toISOString());
                if (!await this.persistExternalPendingBox()) {
                    this.externalPendingBox = previous;
                    showMessage(t("set.externalPendingSaveFailed"));
                    return false;
                }
                this.renderBackgroundUpdate();
                showMessage(t("set.externalPendingRetryDone"));
                return true;
            }
            if (outcome.reason !== "storage-failed") {
                this.externalPendingBox = settleExternalPendingAfterRetry(this.externalPendingBox, id, {written: false, duplicate: false, reason: outcome.reason || "retry-failed"}, new Date().toISOString());
                if (!await this.persistExternalPendingBox()) {
                    this.externalPendingBox = previous;
                    showMessage(t("set.externalPendingSaveFailed"));
                    return false;
                }
            }
            /* storage-failed：recordExternalEvent 已合并回箱（保留首次数据），这里只提示。 */
            showMessage(t("set.externalPendingRetryFail"));
            return false;
        });
        return result ?? false;
    }

    /** T-1622：变更前同步并写入条目墓碑，旧窗口箱条目不能在后续合并中复活。 */
    private async mergeExternalPendingFromRemoteUnlocked(): Promise<void> {
        if (this.disposed || this.disposing || !this.storageReady) return;
        try {
            const stored = await this.loadData(EXTERNAL_PENDING_STORAGE_NAME);
            if (!stored) return;
            const remote = normalizeExternalPendingBox(stored);
            if (!remote.items.length && !remote.tombstones?.length) return;
            this.externalPendingBox = mergeExternalPendingBoxes(this.externalPendingBox, remote);
        } catch {
            /* 远端读取失败不阻断本动作 */
        }
    }

    private async discardExternalPendingEntry(id: string): Promise<boolean> {
        await this.ensureTier2Loaded();
        return this.withStorageLock(async () => {
            await this.mergeExternalPendingFromRemoteUnlocked();
            const previous = this.externalPendingBox;
            const next = removeExternalPendingEntry(this.externalPendingBox, id, new Date().toISOString());
            if (next === this.externalPendingBox) return false;
            this.externalPendingBox = next;
            await this.persistExternalPendingBox();
            const saveFailed = this.externalPendingSaveFailed;
            if (saveFailed) {
                /* 显式丢弃必须是 durable 才算成功；保存失败时恢复内存，
                   否则重试/恢复前 UI 会错误地隐藏仍在磁盘中的记录。 */
                this.externalPendingBox = previous;
            }
            showMessage(t(saveFailed ? "set.externalPendingSaveFailed" : "set.externalPendingDiscarded"));
            return !saveFailed;
        });
    }

    /** 启动恢复（每条每次启动至多尝试一次）：全部重查后写入；结果计入会话摘要并在设置页可见。 */
    private async recoverExternalPendingBox(): Promise<void> {
        if (this.disposed || this.disposing || this.initializationState !== "ready" || !this.storageReady) return;
        await this.ensureTier2Loaded();
        if (!this.externalPendingBox.items.length) return;
        await this.enqueueMutation(async () => {
            await this.mergeExternalPendingFromRemoteUnlocked();
            const previous = this.externalPendingBox;
            let recovered = 0;
            let refused = 0;
            let kept = 0;
            for (const entry of [...this.externalPendingBox.items]) {
                if (this.disposed || this.disposing) return;
                const plan = this.externalPendingRetryPlan(entry);
                if (plan.kind === "refuse") {
                    this.externalPendingBox = settleExternalPendingAfterRetry(this.externalPendingBox, entry.id, {written: false, duplicate: false, reason: plan.reason}, new Date().toISOString());
                    refused += 1;
                    continue;
                }
                const outcome: ExternalWriteOutcome = {};
                const item = getActiveItemById(this.store, entry.itemId);
                if (!item) { kept += 1; continue; }
                const fingerprint = this.revisionFingerprint(item, calendarDateFromKey(entry.localDate));
                const recorded = await this.recordExternalEvent({itemId: entry.itemId, value: entry.value, unit: entry.unit, note: entry.note, source: entry.source, externalRef: entry.externalRef}, {occurredAt: entry.occurredAt, localDate: entry.localDate}, fingerprint, outcome);
                if (recorded) {
                    this.externalPendingBox = settleExternalPendingAfterRetry(this.externalPendingBox, entry.id, {written: true, duplicate: true}, new Date().toISOString());
                    recovered += 1;
                } else {
                    if (outcome.reason !== "storage-failed") {
                        this.externalPendingBox = settleExternalPendingAfterRetry(this.externalPendingBox, entry.id, {written: false, duplicate: false, reason: outcome.reason || "recovery-failed"}, new Date().toISOString());
                    }
                    kept += 1;
                }
            }
            this.externalPendingRecovery = {recovered, refused, kept};
            if (!await this.persistExternalPendingBox()) {
                this.externalPendingBox = previous;
                this.externalPendingRecovery = {recovered: 0, refused: 0, kept: previous.items.length};
            }
            if (this.externalPendingBox.items.length) this.renderBackgroundUpdate();
        });
    }

    private showToday(root?: HTMLElement) {
        if (this.storageReady) {
            void this.ensureTier2Loaded().catch((err) => {
                console.warn("[siyuan-checkin] Show today failed to load Tier 2:", err);
            });
        }
        showTodayFor(this as unknown as NavigationHost, root);
    }

    /* R-18.1 · R-A18：年度分享图——本地 canvas 生成 PNG（网格+统计），经既有保存通道落地。
       调色板取自当前主题 token（双主题自动适配）；图片仅本地生成，零网络零遥测。 */
    async downloadShareCard(): Promise<void> {
        const shareMod = _settingsModule ?? await loadSettingsModule();
        if (!shareMod) {
            showMessage(t("chunk.failed"));
            return;
        }
        const year = new Date().getFullYear();
        const asOf = new Date();
        const heatmap = buildYearHeatmap(this.store, year);
        let maxStreak = 0;
        for (const value of computeLongestStreaks(this.store, asOf).values()) maxStreak = Math.max(maxStreak, value);
        let activeDays = 0;
        for (const day of heatmap.days) if (day.count > 0) activeDays += 1;
        const model = shareMod.buildShareCardModel({year, days: heatmap.days, total: heatmap.total, maxStreak, activeDays});
        const canvas = document.createElement("canvas");
        const size = shareMod.shareCardSize(model);
        canvas.width = size.width;
        canvas.height = size.height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
            showMessage(t("msg.saveFail"));
            return;
        }
        const styles = getComputedStyle(document.querySelector(".lc-checkin") || document.body);
        const token = (name: string, fallback: string) => styles.getPropertyValue(name).trim() || fallback;
        const palette = {
            bg: token("--lc-checkin-bg", "#f6f5fb"),
            text: token("--lc-checkin-text", "#2f2a45"),
            muted: token("--lc-checkin-muted", "#8b87a0"),
            accent: token("--lc-checkin-accent", "#8b7fd6"),
            track: token("--lc-checkin-muted-surface", "#ece9f6"),
        };
        shareMod.drawShareCard(ctx as unknown as ShareCardCanvas, model, palette, {
            title: t("share.cardTitle", {year}),
            stats: t("share.cardStats", {total: model.total, days: model.activeDays, streak: model.maxStreak}),
            footer: t("share.cardFooter"),
        });
        const dataUrl = canvas.toDataURL("image/png");
        const binary = atob(dataUrl.slice(dataUrl.indexOf(",") + 1));
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i += 1) {
            bytes[i] = binary.charCodeAt(i);
        }
        await saveGeneratedFile({fileName: `siyuan-checkin-share-${year}.png`, content: bytes, mime: "image/png"});
    }

    private showReview(root?: HTMLElement) {
        if (this.storageReady) {
            void this.ensureTier2Loaded().catch((err) => {
                console.warn("[siyuan-checkin] Show review failed to load Tier 2:", err);
            });
        }
        this.advanceFirstSuccess("review-visited");
        showReviewFor(this as unknown as NavigationHost, root);
    }

    private showHistory(root?: HTMLElement) {
        if (root) this.setReviewStateForRoot(root, {reviewWorkspace: "records"});
        else this.reviewWorkspace = "records";
        this.showReview(root);
    }

    private showSummary(root?: HTMLElement) {
        if (root) this.setReviewStateForRoot(root, {reviewWorkspace: "overview"});
        else this.reviewWorkspace = "overview";
        this.showReview(root);
    }

    private showInsights(item?: CheckinItem, root?: HTMLElement) {
        showInsightsFor(this as unknown as NavigationHost, item, root);
    }

    private showArchived(root?: HTMLElement) {
        showArchivedFor(this as unknown as NavigationHost, root);
    }

    private showOccasions(root?: HTMLElement) {
        void this.ensureTier2Loaded().catch((err) => {
            console.warn("[siyuan-checkin] Show occasions failed to load Tier 2:", err);
        });
        showOccasionsFor(this as unknown as NavigationHost, root);
    }

    private showSettings(root?: HTMLElement) {
        void this.ensureTier2Loaded().catch((err) => {
            console.warn("[siyuan-checkin] Show settings failed to load Tier 2:", err);
        });
        showSettingsFor(this as unknown as NavigationHost, root);
    }

    private showMore(root?: HTMLElement) {
        showMoreFor(this as unknown as NavigationHost, root);
    }

    private showEditor(item?: CheckinItem, returnTo?: "today" | "review" | "insights" | "more", root?: HTMLElement) {
        if (this.storageReady) {
            void this.ensureTier2Loaded().catch((err) => {
                console.warn("[siyuan-checkin] Show editor failed to load Tier 2:", err);
            });
        }
        /* 新建/编辑是一段新的表单会话，必须从标题和模板入口开始；表单内部
           的普通重渲染仍由所属 RootContext 保留当前位置。 */
        const roots = root ? [root] : [this.dockElement, this.tabElement, this.quickDialogElement];
        roots.forEach((surface) => {
            if (!surface) return;
            this.ensureRootContext(surface).scrollTops.editor = 0;
        });
        showEditorFor(this as unknown as NavigationHost, item, returnTo, root);
    }

    /** T-1599：编辑器返回——回放 editorReturnPage（洞察「编辑规则」回放同一项目）。 */
    private showEditorReturn(root?: HTMLElement) {
        showEditorReturnFor(this as unknown as NavigationHost, root);
    }

    private openTabPage() {
        if (this.storageReady) {
            void this.ensureTier2Loaded().catch((err) => {
                console.warn("[siyuan-checkin] Open tab failed to load Tier 2:", err);
            });
        }
        openTabPageFor(this as unknown as NavigationHost);
    }

    /* 方法体外置于 render/quick-dialog.ts（T-022）。 */
    private toggleQuickDialog() {
        if (this.storageReady) {
            void this.ensureTier2Loaded().catch((err) => {
                console.warn("[siyuan-checkin] Toggle quick dialog failed to load Tier 2:", err);
            });
        }
        toggleQuickDialogFor(this as unknown as QuickDialogHost);
    }

    /* T-1502：默认打开入口——openCheckin 命令、全局热键与顶栏按钮共用；
        偏好 tab 且桌面时开页签（固定 id 复用聚焦），否则快捷弹窗。 */
    private openDefaultEntry(): void {
        if (this.storageReady) {
            void this.ensureTier2Loaded().catch((err) => {
                console.warn("[siyuan-checkin] Open default entry failed to load Tier 2:", err);
            });
        }
        if (resolveQuickEntryTarget(this.defaultOpenMode, this.supportsCustomTab) === "tab") this.openTabPage();
        else this.toggleQuickDialog();
    }

    /** 覆盖 Plugin 基类 openSetting：让思源官方设置面板齿轮按钮直接定位打卡设置视图 */
    public openSetting(): void {
        void this.ensureTier2Loaded().catch((err) => {
            console.warn("[siyuan-checkin] Open setting failed to load Tier 2:", err);
        });
        this.currentPage = "settings";
        if (this.supportsCustomTab) {
            this.openTabPage();
            const tryShow = (attempts: number) => {
                if (this.tabElement) {
                    showSettingsFor(this as unknown as NavigationHost, this.tabElement);
                } else if (attempts > 0) {
                    window.setTimeout(() => tryShow(attempts - 1), 60);
                }
            };
            tryShow(5);
        } else {
            this.openQuickDialog();
            const tryShow = (attempts: number) => {
                if (this.quickDialogElement) {
                    showSettingsFor(this as unknown as NavigationHost, this.quickDialogElement);
                } else if (attempts > 0) {
                    window.setTimeout(() => tryShow(attempts - 1), 60);
                }
            };
            tryShow(5);
        }
    }

    /* Desktop quick dialog sizing follows the user preference: a percentage of
       the host window (default 90%), fullscreen, or a fixed pixel size. */
    private quickDialogSize(): {width: string; height: string} {
        return quickDialogSizeOf(this as unknown as QuickDialogHost);
    }

    private openQuickDialog() {
        if (this.storageReady) {
            void this.ensureTier2Loaded().catch((err) => {
                console.warn("[siyuan-checkin] Open quick dialog failed to load Tier 2:", err);
            });
        }
        openQuickDialogFor(this as unknown as QuickDialogHost);
    }

    private openReviewAgent(): boolean {
        const isReviewActive = this.currentPage === "review" ||
            [this.quickDialogElement, this.dockElement, this.tabElement].some(
                (el) => Boolean(el && el.isConnected && this.pageForRoot(el) === "review"),
            );
        if (this.disposed || this.disposing || !isReviewActive) return false;
        if (!openSiYuanAgent()) return false;
        this.closeQuickDialog();
        return true;
    }

    private closeQuickDialog(force = false) {
        closeQuickDialogFor(this as unknown as QuickDialogHost, force);
    }

    private handleQuickDialogDestroyed(dialog: Dialog) {
        handleQuickDialogDestroyedFor(this as unknown as QuickDialogHost, dialog);
    }

    /** Runtime adapter used by 小驴速切 and other optional launchers. */
    public registerQuickAction(options: CheckinQuickActionOptions): () => void {
        if (!options || !/^[A-Za-z0-9._:-]+$/.test(options.id) || typeof options.handler !== "function") return () => undefined;
        const handler = options.handler;
        this.quickActionAdapters.set(options.id, handler);
        const targets = Array.isArray(options.targets)
            ? options.targets.filter((target, index, list): target is CheckinQuickActionTarget => ["desktop", "sidebar", "mobile"].includes(target) && list.indexOf(target) === index)
            : undefined;
        if (targets) this.quickActionAdapterTargets.set(options.id, targets);
        else this.quickActionAdapterTargets.delete(options.id);
        return () => {
            if (this.quickActionAdapters.get(options.id) === handler) {
                this.quickActionAdapters.delete(options.id);
                this.quickActionAdapterTargets.delete(options.id);
            }
        };
    }

    public registerQuickActionAdapter(id: string, handler: (value: string) => void | Promise<void>, targets?: CheckinQuickActionTarget[]): () => void {
        return this.registerQuickAction({id, label: id, handler, targets});
    }

    /** Read-only diagnostics for integrations; does not expose handlers or write access. */
    public getRegisteredQuickActionIds(): readonly string[] {
        return Object.freeze([...this.quickActionAdapters.keys()]);
    }

    /** Register optional launcher actions when 小驴速切 is installed. */
    private ensureSpeedSwitchQuickActions() {
        ensureSpeedSwitchQuickActionsFor(this as unknown as QuickDialogHost);
    }

    private bindQuickDialogViewport(dialog: Dialog) {
        bindQuickDialogViewportFor(this as unknown as QuickDialogHost, dialog);
    }

    /* 能力定义外置于 agent-capabilities.ts（T-022）；壳内仅保留守卫、Plugin 类型探测与注册完成标记。 */
    private registerSiYuanAgentCapability() {
        if (this.agentCapabilityState !== "pending" || this.disposed || this.disposing || !this.api) return;
        const plugin = this as unknown as Plugin & {
            addAgentCapability?: (options: Parameters<typeof registerAgentCapabilities>[0]["addCapability"]) => string;
        };
        if (typeof plugin.addAgentCapability !== "function") {
            /* 宿主没有这个入口＝思源早于 3.8.0：核心打卡与公开 API 不受影响，设置页要说明这一点而不是含糊报「未检测到」。 */
            this.agentCapabilityState = "unsupported";
            return;
        }
        const ids: string[] = [];
        try {
            registerAgentCapabilities({
                addCapability: (options) => {
                    const id = plugin.addAgentCapability?.(options);
                    if (typeof id === "string") ids.push(id);
                    return id;
                },
                getStore: () => this.store,
                getOccasionStore: () => this.occasionStore,
                getSummaryContext: (range) => this.api!.getSummaryContext(range),
                getCustomSummaryContext: (range) => this.api!.getCustomSummaryContext(range),
                canRecord: () => this.acceptingOperations && !this.disposed && this.initializationState === "ready",
                cloneItem: (item) => this.cloneItem(item),
                revisionFingerprint: (item, date) => this.revisionFingerprint(item, date),
                enqueueMutation: (fn) => this.enqueueMutation(fn),
                recordEvent: (item, value, moment, fingerprint, note, attachment, externalRef) => this.recordEvent(item, value, moment, fingerprint, note, attachment, externalRef),
                setOccasionCompleted: (id, date, completed) => this.setOccasionCompleted(id, date, completed),
                createItem: async (created) => {
                    /* T-1622：经 enqueueMutation 写入——主 Store 的锁内重读合并（reconcile）
                       在此生效，Agent 创建不再绕过跨窗口合并；persist 失败回滚内存，
                       异常向 Agent 调用方传播（不得报告成功）。 */
                    const persisted = await this.enqueueMutation(async () => {
                        /* 入口预检只能减少提示；并发 Agent 调用必须在同一
                           mutation 锁内再次检查，否则两个请求会各自通过
                           预检并落下同名项目。稳定错误码由 Agent 层翻译。 */
                        if (this.store.items.some((candidate) => !candidate.archived && candidate.name === created.name)) {
                            throw new Error("duplicate-item-name");
                        }
                        const previous = this.store;
                        this.store = {...this.store, items: [...this.store.items, created]};
                        try {
                            await this.persist();
                        } catch (error) {
                            this.store = previous;
                            throw error;
                        }
                        return true;
                    });
                    if (!persisted) throw new Error("storage-mutation-failed");
                    this.render();
                },
                createOccasion: async (created) => {
                    /* T-1622：同上入队；persistOccasions 自带写前合并（D-314），失败回滚内存。 */
                    const persisted = await this.enqueueMutation(async () => {
                        /* Agent 重放同一创建请求时，在锁内以稳定业务键收敛；
                           名称、锚点日期和重复方式一致才视为同一事项，避免
                           双击/重试随机生成两个事实。 */
                        if (this.occasionStore.occasions.some((candidate) => candidate.name === created.name
                            && candidate.date === created.date && candidate.recurrence === created.recurrence)) {
                            throw new Error("duplicate-occasion");
                        }
                        const previous = this.occasionStore;
                        this.occasionStore = {...this.occasionStore, occasions: [...this.occasionStore.occasions, created]};
                        try {
                            await this.persistOccasions();
                        } catch (error) {
                            this.occasionStore = previous;
                            throw error;
                        }
                        return true;
                    });
                    if (!persisted) throw new Error("storage-mutation-failed");
                    this.render();
                },
            });
            this.agentCapabilityIds = ids;
            this.agentCapabilityState = "registered";
        } catch (error) {
            /* 抛错前已注册的能力仍然有效：保留计数，并把原因显示出来，避免与「宿主不支持」混为一谈。 */
            this.agentCapabilityIds = ids;
            this.agentCapabilityError = safeUserErrorDetail(error);
            this.agentCapabilityState = "failed";
            showMessage(t("msg.agentRegisterFail", {error: this.agentCapabilityError}));
        }
    }

    /* registerPollingReserve 已移除：直接复用 onload 中单一 lvTicker 订阅，避免与 pollerRegistry 双重注册导致 7 个后台任务双倍回调。 */

    private getTabId(): string {
        return `${this.name || "siyuan-checkin"}${TAB_TYPE}`;
    }

    private renderBackgroundUpdate(): void;
    private renderBackgroundUpdate(force: boolean): void;
    private renderBackgroundUpdate(force = false) {
        this.refreshLaunchpadBadge();
        const localItemId = this.pendingLocalItemId;
        const localItemDate = this.pendingLocalItemDate;
        this.pendingLocalItemId = undefined;
        this.pendingLocalItemDate = undefined;
        if (localItemId && this.currentPage === "today" && this.renderTodayItemLocally(localItemId, localItemDate)) {
            /* The original control stays connected, so no focus restoration is needed;
               clear the deferred full-render target to avoid stealing focus later. */
            /* A local refresh may be produced by one root while another root
               has a separate record queued.  Consume only focus requests for
               this item; clearing the whole registry would make the other
               surface lose its post-record focus restoration. */
            this.clearPendingFocusItems(localItemId);
            return;
        }
        renderBackgroundUpdateFor(this as unknown as PluginOpsHost, force ? {force: true} : undefined);
    }

    /* 打卡后只更新同结构目标卡片及 Today 的派生计数，保留滚动位置、焦点和
       其余控件节点。完成区/操作节点发生变化时保守回退完整投影，避免留下
       错误分区或失效按钮。 */
    private renderTodayItemLocally(itemId: string, localDate?: string): boolean {
        if (typeof document === "undefined") return false;
        const date = currentCalendarDate();
        /* 外部适配器、番茄钟和撤销操作都可能带着非今天的 localDate 回来。
           Today 的卡片是当天投影，跨日强行局部改写会把历史事件错误显示到今天。 */
        if (localDate && localDate !== dateKey(date)) return false;
        const item = getActiveItemById(this.store, itemId);
        if (!item || !isItemAvailableOnDate(item, date) || !isScheduledToday(item, date)) return false;
        const complete = isComplete(this.store, item, date);
        const roots = [this.dockElement, this.tabElement, this.quickDialogElement]
            .filter((root, index, all): root is HTMLElement => Boolean(root) && all.indexOf(root) === index);
        if (!roots.length) return false;
        const currentStreaks = this.computeStreaks();
        const cards: Array<{card: HTMLElement; next: HTMLElement; surface: HTMLElement; root: HTMLElement}> = [];
        for (const root of roots) {
            const query = this.todayQueryForRoot(root).trim().toLocaleLowerCase();
            if (query && !`${item.name} ${item.group || ""}`.toLocaleLowerCase().includes(query)) return false;
            const surface = root.querySelector<HTMLElement>(".lc-checkin--today");
            const card = [...(surface?.querySelectorAll<HTMLElement>("[data-item-id]") || [])]
                .find((candidate) => candidate.dataset.itemId === itemId);
            if (!surface || !card) return false;
            /* 任何完成态变化都会改变操作节点、完成区归属或拖拽语义。
               先拒绝局部 patch，统一回退到完整 render，避免先 remove 一个
               surface 后才发现另一个 surface 缺卡，造成跨表面短暂不一致。 */
            if (this.pendingOnly && complete) return false;
            const template = document.createElement("template");
            const today = this.todayStateForRoot(root);
            template.innerHTML = renderItemView(item, date, {
                store: this.store,
                currentStreaks,
                focusTimerItemId: this.focusTimerState?.itemId,
                activeFocusItemId: this.activeFocusItemId,
                activeFocusAdapterId: this.activeFocusAdapter?.id,
                bulkMode: today.bulkMode,
                bulkSelected: today.bulkSelected,
                todaySortMode: this.todaySortMode,
                expandedExactEntries: today.expandedExactEntries,
            }).trim();
            const next = template.content.firstElementChild;
            if (!(next instanceof HTMLElement)) return false;
            const has = (node: HTMLElement, selector: string) => Boolean(node.querySelector(selector));
            const currentComplete = card.classList.contains("is-complete");
            const currentInCompleted = Boolean(card.closest(".lc-checkin__completed-section"));
            const nextInCompleted = Boolean(next.classList.contains("is-complete"));
            const structuralSelectors = [
                "[data-action='toggle-exact']",
                "[data-exact-entry]",
                "[data-drag-handle]",
                "[data-bulk-check]",
                "[data-action='record']",
                "[data-action='quick-record']",
                "[data-action='focus']",
            ];
            /* 跨区（如从待完成移入已完成区）保守回退完整重绘；同区状态切换支持原地原子更新 */
            if (currentInCompleted !== nextInCompleted) return false;
            if (structuralSelectors.some((selector) => has(card, selector) !== has(next, selector))) return false;
            cards.push({card, next, surface, root});
        }
        for (const {card, next, surface, root} of cards) {
            if (card === next) continue;
            card.className = next.className;
            const style = next.getAttribute("style");
            if (style) card.setAttribute("style", style);
            else card.removeAttribute("style");
            const currentMeta = card.querySelector<HTMLElement>(".lc-checkin__item-meta");
            const nextMeta = next.querySelector<HTMLElement>(".lc-checkin__item-meta");
            if (currentMeta && nextMeta) currentMeta.textContent = nextMeta.textContent;
            const currentValue = card.querySelector<HTMLElement>(".lc-checkin__item-value");
            const nextValue = next.querySelector<HTMLElement>(".lc-checkin__item-value");
            if (currentValue && nextValue) currentValue.innerHTML = nextValue.innerHTML;
            const currentProgress = card.querySelector<HTMLElement>(".lc-checkin__item-progress > span");
            const nextProgress = next.querySelector<HTMLElement>(".lc-checkin__item-progress > span");
            if (currentProgress && nextProgress) currentProgress.setAttribute("style", nextProgress.getAttribute("style") || "");
            const currentStreak = card.querySelector<HTMLElement>(".lc-checkin__streak-badge");
            const nextStreak = next.querySelector<HTMLElement>(".lc-checkin__streak-badge");
            if (currentStreak && nextStreak) currentStreak.textContent = nextStreak.textContent;
            if (nextStreak && !currentStreak) {
                const topline = card.querySelector<HTMLElement>(".lc-checkin__item-topline");
                if (topline) {
                    const inserted = nextStreak.cloneNode(true) as HTMLElement;
                    inserted.addEventListener("click", () => {
                        this.showInsights(item, root);
                    });
                    topline.insertBefore(inserted, topline.querySelector(".lc-checkin__small-button"));
                }
            } else if (currentStreak && !nextStreak) {
                currentStreak.remove();
            }
            const currentIcon = card.querySelector<HTMLElement>(".lc-checkin__item-icon");
            const nextIcon = next.querySelector<HTMLElement>(".lc-checkin__item-icon");
            if (currentIcon && nextIcon) {
                const ariaLabel = nextIcon.getAttribute("aria-label");
                if (ariaLabel) currentIcon.setAttribute("aria-label", ariaLabel);
            }
            const currentPrimary = card.querySelector<HTMLElement>("[data-action='record'], [data-action='quick-record']");
            const nextPrimary = next.querySelector<HTMLElement>("[data-action='record'], [data-action='quick-record']");
            if (currentPrimary && nextPrimary && currentPrimary.classList.contains("lc-checkin__record-button")) {
                currentPrimary.textContent = nextPrimary.textContent;
            }
            const currentMore = card.querySelector<HTMLElement>("[data-action='toggle-exact']");
            const nextMore = next.querySelector<HTMLElement>("[data-action='toggle-exact']");
            if (currentMore && nextMore) currentMore.hidden = nextMore.hidden;
            const currentExact = card.querySelector<HTMLElement>("[data-exact-entry]");
            if (currentExact && complete) {
                currentExact.hidden = true;
                currentMore?.setAttribute("aria-expanded", "false");
            }
            /* Parent section and completion-state changes were rejected during
               preflight above; no card is moved or removed after mutation starts. */
            /* T-1878：局部刷新成功后同样给出轻量徽脉冲动（减少动效时短路）。 */
            this.pulseCard(root, itemId);
        }
        for (const surface of new Set(cards.map(({surface}) => surface))) {
            const scheduledItems = this.store.items.filter((candidate) => !candidate.archived && isItemAvailableOnDate(candidate, date) && isScheduledToday(candidate, date));
            const completedCount = scheduledItems.filter((candidate) => isComplete(this.store, candidate, date)).length;
            const count = surface.querySelector<HTMLElement>(".lc-checkin__count");
            if (count) count.innerHTML = `${completedCount}<span>/</span>${scheduledItems.length}`;
            const progress = surface.querySelector<HTMLElement>(".lc-checkin__progress > span");
            if (progress) progress.style.width = `${scheduledItems.length ? Math.round((completedCount / scheduledItems.length) * 100) : 0}%`;
            const percent = scheduledItems.length ? Math.round((completedCount / scheduledItems.length) * 100) : 0;
            const ring = surface.querySelector<HTMLElement>(".lc-checkin__overview-ring");
            if (ring) {
                ring.style.setProperty("--overview-progress", `${percent}%`);
                ring.textContent = `${percent}%`;
            }
            this.updateTodayWeekStrip(surface, date);
        }
        this.syncRecentRecordToast();
        return true;
    }

    private updateTodayWeekStrip(surface: HTMLElement, now: Date) {
        const chips = [...surface.querySelectorAll<HTMLElement>(".lc-checkin__day-chip")];
        if (!chips.length) return;
        for (let index = 0; index < chips.length; index += 1) {
            const day = new Date(now);
            day.setDate(now.getDate() - (6 - index));
            const dayItems = this.store.items.filter((item) => !item.archived && isItemAvailableOnDate(item, day) && isScheduledToday(item, day));
            const done = dayItems.filter((item) => isComplete(this.store, item, day)).length;
            const status = !dayItems.length ? "empty" : done === dayItems.length ? "complete" : done ? "partial" : "pending";
            const chip = chips[index];
            chip.className = `lc-checkin__day-chip is-${status} ${dateKey(day) === dateKey(now) ? "is-today" : ""}`.trim();
            /* Keep the live patch in lockstep with renderTodayView: the
               accessible name and tooltip must retain the status (including
               an at-most lapse) after a record updates the strip in place.
               Previously only the class/count title changed, leaving button
               aria-labels stale and dropping the status wording entirely. */
            const hasLapse = status !== "empty" && dayItems.some((item) => getItemDirectionForDate(item, day) === "atMost"
                && getEventsForDay(this.store, item.id, day).some((event) => !isSkipEvent(event)));
            const stateText = `${t(`today.chipStatus.${status}`)}${hasLapse ? ` · ${t("today.chipLapse")}` : ""}`;
            const chipTitle = `${t("date.chipTitle", {date: day.toLocaleDateString(getPluginLocale(), {month: "long", day: "numeric"}), done, total: dayItems.length})} · ${stateText}`;
            chip.title = chipTitle;
            if (chip.matches("button")) chip.setAttribute("aria-label", chipTitle);
        }
    }

    private syncRecentRecordToast() {
        const markup = renderRecentRecordView(this.recentRecord, this.recentRecord ? getEventById(this.store, this.recentRecord.eventId) : undefined, this.reducedMotion);
        const roots = [this.dockElement, this.tabElement, this.quickDialogElement, ...this.roots()]
            .filter((root, index, all): root is HTMLElement => Boolean(root && root.isConnected) && all.indexOf(root) === index);
        for (const root of roots) {
            const current = root.querySelector<HTMLElement>(".lc-checkin__recent-record");
            if (!markup) {
                root.querySelectorAll<HTMLElement>(".lc-checkin__recent-record").forEach((el) => el.remove());
                continue;
            }
            const template = document.createElement("template");
            template.innerHTML = markup.trim();
            const next = template.content.firstElementChild;
            if (!(next instanceof HTMLElement)) continue;
            if (current) {
                current.replaceWith(next);
            } else {
                const surface = root.querySelector<HTMLElement>(".lc-checkin--today") ?? root;
                surface.appendChild(next);
            }
            next.querySelector<HTMLElement>("[data-action='undo-record']")?.addEventListener("click", (event) => {
                const undoBtn = event.currentTarget as HTMLButtonElement;
                if (undoBtn?.disabled || undoBtn?.dataset.actionBusy === "true") return;
                if (undoBtn) {
                    undoBtn.disabled = true;
                    undoBtn.dataset.actionBusy = "true";
                    undoBtn.setAttribute("aria-busy", "true");
                }
                // undoRecentRecord 内部 await enqueueMutation，operation 异常会向上传播；浮空 rejection 静默丢失（2026-11-17 走查）
                void this.undoRecentRecord().catch((err) => {
                    try { console.warn("[小驴打卡] 撤销打卡失败:", err); } catch { /* ignore */ }
                    showMessage(t("msg.undoFail") || "撤销失败，请重试", 3500, "error");
                }).finally(() => {
                    if (undoBtn?.isConnected) {
                        undoBtn.disabled = false;
                        delete undoBtn.dataset.actionBusy;
                        undoBtn.removeAttribute("aria-busy");
                    }
                });
            });
            /* Local card patches replace the toast without running bindToday;
               rebind the inline fact disclosure here so the success receipt
               keeps the same behavior after an in-place refresh. */
            next.querySelector<HTMLElement>("[data-action='toggle-record-details']")?.addEventListener("click", (event) => {
                const button = event.currentTarget as HTMLElement;
                const eventId = button.dataset.recordDetailsToggle || "";
                const panel = next.querySelector<HTMLElement>(`[data-record-details-panel="${CSS.escape(eventId)}"]`);
                if (!panel) return;
                const expanded = !panel.hidden;
                panel.hidden = expanded;
                button.setAttribute("aria-expanded", String(!expanded));
                button.textContent = expanded ? t("today.viewRecord") : t("today.hideRecord");
            });
            next.querySelectorAll<HTMLElement>("[data-action='open-micro-reflection'], [data-action='micro-reflection']").forEach((btn) => {
                btn.addEventListener("click", () => {
                    const itemId = btn.dataset.reflectionItemId || btn.dataset.itemId || this.recentRecord?.itemId;
                    const eventId = btn.dataset.eventId || this.recentRecord?.eventId;
                    this.openMicroReflection(itemId, eventId, root);
                });
            });
        }
    }

    /* 9.0 渲染合并：同一帧内多次调用只执行一次渲染。 */
    private scheduleRender() {
        if (this.renderRafId) return;
        this.renderRafId = requestAnimationFrame(() => {
            this.renderRafId = 0;
            this.render();
        });
    }

    /* T-1445：今日页输入聚焦检测——填写数值/备注输入框聚焦即视为输入中。 */
    private isTypingInTodayInput(): boolean {
        const active = document.activeElement as HTMLElement | null;
        return Boolean(active && (active.classList.contains("lc-checkin__amount") || active.classList.contains("lc-checkin__record-note")
            || active.dataset?.todaySearch !== undefined) && active.closest(".lc-checkin--today"));
    }

    /** T-1805：后台刷新按 root 判定输入焦点；另一个 Today/editor surface
     * 必须继续接收自己的刷新，不得被最后活跃 root 的代理状态带偏。 */
    public isTypingInTodayInputFor(root: HTMLElement): boolean {
        const active = document.activeElement as HTMLElement | null;
        return Boolean(active && root.contains(active) && (active.classList.contains("lc-checkin__amount")
            || active.classList.contains("lc-checkin__record-note") || active.dataset?.todaySearch !== undefined)
            && active.closest(".lc-checkin--today"));
    }

    public roots(): HTMLElement[] {
        return [this.dockElement, this.tabElement, this.quickDialogElement]
            .filter((root, index, all): root is HTMLElement => root !== undefined && root.isConnected && all.indexOf(root) === index);
    }

    private ensureRootContext(root: HTMLElement): RootContext {
        const existing = this.rootContexts.get(root);
        if (existing) return existing;
        /* T-1621：新 surface 的瞬态从初始值创建，不能从 active root 的兼容镜像
           复制查询、草稿、待提交操作或忙碌状态。持久偏好只复用明确白名单：
           reviewFold/reviewFoldTouched/lastInsightsItemId；外观、排序等仍由
           render 的共享 view preferences 投影提供。旧式入口另走 adopt/sync。 */
        const context: RootContext = {
            page: "today",
            scrollTops: {},
            todayQuery: "",
            archivedQuery: "",
            review: this.createInitialReviewRootContext(),
            insights: {insightsItemId: this.initialSurfacePreferences.lastInsightsItemId, insightsReturnPage: "today", insightsRange: "84", insightsItemQuery: ""},
            editor: {submitting: false},
            settings: this.createInitialSettingsRootContext(),
            today: this.createTodayRootContext(),
            occasions: createOccasionsRootContext({formOpen: false, filtersOpen: false}),
        };
        this.rootContexts.set(root, context);
        const kind: SurfaceKind = root === this.dockElement ? "dock" : root === this.tabElement ? "tab" : root === this.quickDialogElement ? "dialog" : "dock";
        const surfaceCtx = this.surfaceRegistry.register(root, kind, context, this.disposer);
        surfaceCtx.disposer.add(() => {
            const lvUiCleanup = this.lvThemeCleanups.get(root);
            if (lvUiCleanup) {
                lvUiCleanup();
                this.lvThemeCleanups.delete(root);
            }
            const settingsCleanup = this.settingsNavigationCleanups.get(root);
            if (settingsCleanup) {
                settingsCleanup();
                this.settingsNavigationCleanups.delete(root);
            }
            disposeResponsiveCharts(root);
            _editorModule?.cleanupEditorFor(root);
            this.hostThemeSignatures.delete(root);
        });
        return context;
    }

    private createTodayRootContext(): TodayRootContext {
        return {bulkMode: false, bulkSelected: new Set(), expandedExactEntries: [], pendingAttachments: new Map(), quickEntryCancelled: new Set(), priorityReminderExpanded: false};
    }

    private createInitialReviewRootContext(): ReviewRootContext {
        const now = currentCalendarDate();
        return {
            summarySession: {requestId: 0, refreshing: false},
            historyMonth: new Date(now.getFullYear(), now.getMonth(), 1), selectedHistoryDate: dateKey(now),
            summaryRange: "week", reviewWorkspace: "overview", historyItemId: "", historyScope: "period",
            historyPage: 0, reviewProjectPage: 0, historyQuery: "", historySource: "all", historyMetering: "all", historyOrder: "newest",
            historyBatchSelected: new Set(), historyBatchPreviewOpen: false, historyBatchValues: {},
            itemCompareSelection: new Set(), itemCompareQuery: "", reviewProjectOrder: "attention", reviewTrend: "weekly",
            reviewStrengthItemId: "", reviewAssistantGoal: "summary", heatmapYearOffset: 0, heatmapTheme: this.heatmapTheme,
            heatmapGranularity: "year", heatmapSelectedMonth: now.getMonth() + 1, heatmapFilterIntensity: "all", heatmapInsightDate: "",
            analysisFilterGroupId: "", analysisFilterItemId: "",
            reviewFoldSections: new Set(this.initialSurfacePreferences.reviewFold), reviewFoldTouched: this.initialSurfacePreferences.reviewFoldTouched,
            editingHistoryNoteId: undefined, recordDetailsExpanded: new Set(), reminderFilter: "all",
        };
    }

    private createInitialSettingsRootContext(): SettingsRootContext {
        return {
            drafts: new Map(), savedBaselines: new Map(), openSourcePanels: new Set(),
            searchSession: {query: "", activeIndex: 0, hadFocus: false}, targetSummaries: new Map(),
            sourceSandboxOutcomes: {}, sourceSandboxTexts: {},
        };
    }

    public todayStateForRoot(root: HTMLElement): TodayRootContext {
        return this.ensureRootContext(root).today ??= this.createTodayRootContext();
    }

    private syncTodayCompatibilityForRoot(root: HTMLElement): void {
        const today = this.todayStateForRoot(root);
        this.bulkMode = today.bulkMode;
        this.bulkSelected = today.bulkSelected;
        this.expandedExactEntries = today.expandedExactEntries;
        this.pendingAttachments = today.pendingAttachments;
        this.quickEntryCancelled = today.quickEntryCancelled;
        this.priorityReminderExpanded = today.priorityReminderExpanded;
    }

private createReviewRootContext(): ReviewRootContext {
        return {
            summarySession: {requestId: 0, refreshing: false},
            historyMonth: new Date(this.historyMonth),
            selectedHistoryDate: this.selectedHistoryDate,
            summaryRange: this.summaryRange,
            summaryCustomRange: this.summaryCustomRange ? {...this.summaryCustomRange} : undefined,
            reviewWorkspace: this.reviewWorkspace,
            historyItemId: this.historyItemId,
            historyScope: this.historyScope,
            historyPage: this.historyPage,
            reviewProjectPage: this.reviewProjectPage,
            historyQuery: this.historyQuery,
            historySource: this.historySource,
            historyMetering: this.historyMetering,
            historyOrder: this.historyOrder,
            historyBatchSelected: new Set(this.historyBatchSelected),
            historyBatchPreviewOpen: this.historyBatchPreviewOpen,
            historyBatchValues: {...this.historyBatchValues},
            itemCompareSelection: new Set(this.itemCompareSelection),
            itemCompareQuery: this.itemCompareQuery,
            reviewProjectOrder: this.reviewProjectOrder,
            reviewTrend: this.reviewTrend,
            reviewStrengthItemId: this.reviewStrengthItemId,
            reviewAssistantGoal: this.reviewAssistantGoal,
            heatmapYearOffset: this.heatmapYearOffset,
            reviewFoldSections: new Set(this.reviewFoldSections),
            reviewFoldTouched: this.reviewFoldTouched,
            editingHistoryNoteId: this.editingHistoryNoteId,
            recordDetailsExpanded: new Set(this.recordDetailsExpanded),
            reminderFilter: this.reminderFilter,
        };
    }

private reviewCompatibilityState(): ReviewRootContext {
        return {
            historyMonth: new Date(this.historyMonth),
            selectedHistoryDate: this.selectedHistoryDate,
            summaryRange: this.summaryRange,
            summaryCustomRange: this.summaryCustomRange ? {...this.summaryCustomRange} : undefined,
            reviewWorkspace: this.reviewWorkspace,
            historyItemId: this.historyItemId,
            historyScope: this.historyScope,
            historyPage: this.historyPage,
            reviewProjectPage: this.reviewProjectPage,
            historyQuery: this.historyQuery,
            historySource: this.historySource,
            historyMetering: this.historyMetering,
            historyOrder: this.historyOrder,
            historyBatchSelected: this.historyBatchSelected,
            historyBatchPreviewOpen: this.historyBatchPreviewOpen,
            historyBatchValues: this.historyBatchValues,
            itemCompareSelection: this.itemCompareSelection,
            itemCompareQuery: this.itemCompareQuery,
            reviewProjectOrder: this.reviewProjectOrder,
            reviewTrend: this.reviewTrend,
            reviewStrengthItemId: this.reviewStrengthItemId,
            reviewAssistantGoal: this.reviewAssistantGoal,
            heatmapYearOffset: this.heatmapYearOffset,
            reviewFoldSections: this.reviewFoldSections,
            reviewFoldTouched: this.reviewFoldTouched,
            editingHistoryNoteId: this.editingHistoryNoteId,
            recordDetailsExpanded: this.recordDetailsExpanded,
            reminderFilter: this.reminderFilter,
        };
    }

private reviewCompatibilitySnapshotOf(review: ReviewRootContext) {
        return {
            historyMonth: review.historyMonth.getTime(),
            selectedHistoryDate: review.selectedHistoryDate,
            summaryRange: review.summaryRange,
            summaryCustomRangeStart: review.summaryCustomRange?.startDate,
            summaryCustomRangeEnd: review.summaryCustomRange?.endDate,
            reviewWorkspace: review.reviewWorkspace,
            historyItemId: review.historyItemId,
            historyScope: review.historyScope,
            historyPage: review.historyPage,
            reviewProjectPage: review.reviewProjectPage,
            historyQuery: review.historyQuery,
            historySource: review.historySource,
            historyMetering: review.historyMetering,
            historyOrder: review.historyOrder,
            historyBatchSelected: review.historyBatchSelected,
            historyBatchPreviewOpen: review.historyBatchPreviewOpen,
            historyBatchValues: review.historyBatchValues,
            itemCompareSelection: review.itemCompareSelection,
            itemCompareQuery: review.itemCompareQuery,
            reviewProjectOrder: review.reviewProjectOrder,
            reviewTrend: review.reviewTrend,
            reviewStrengthItemId: review.reviewStrengthItemId,
            reviewAssistantGoal: review.reviewAssistantGoal,
            heatmapYearOffset: review.heatmapYearOffset,
            heatmapTheme: review.heatmapTheme ?? this.heatmapTheme,
            heatmapGranularity: review.heatmapGranularity ?? this.heatmapGranularity,
            heatmapSelectedMonth: review.heatmapSelectedMonth ?? this.heatmapSelectedMonth,
            heatmapFilterIntensity: review.heatmapFilterIntensity ?? this.heatmapFilterIntensity,
            heatmapInsightDate: review.heatmapInsightDate ?? this.heatmapInsightDate,
            analysisFilterGroupId: review.analysisFilterGroupId,
            analysisFilterItemId: review.analysisFilterItemId,
            matrixDraftStates: review.matrixDraftStates,
            matrixPanelOpen: review.matrixPanelOpen,
            reviewFoldSections: review.reviewFoldSections,
            reviewFoldTouched: review.reviewFoldTouched,
            editingHistoryNoteId: review.editingHistoryNoteId,
            recordDetailsExpanded: review.recordDetailsExpanded,
            reminderFilter: review.reminderFilter,
        };
    }

    private updateReviewCompatibilitySnapshot(review: ReviewRootContext): void {
        this.reviewCompatibilitySnapshot = this.reviewCompatibilitySnapshotOf(review);
    }

private reviewCompatibilityMatchesSnapshot(): boolean {
        const snapshot = this.reviewCompatibilitySnapshot;
        if (!snapshot) return false;
        return Object.is(snapshot.historyMonth, this.historyMonth.getTime())
            && snapshot.selectedHistoryDate === this.selectedHistoryDate
            && snapshot.summaryRange === this.summaryRange
            && snapshot.summaryCustomRangeStart === this.summaryCustomRange?.startDate
            && snapshot.summaryCustomRangeEnd === this.summaryCustomRange?.endDate
            && snapshot.reviewWorkspace === this.reviewWorkspace
            && snapshot.historyItemId === this.historyItemId
            && snapshot.historyScope === this.historyScope
            && snapshot.historyPage === this.historyPage
            && snapshot.reviewProjectPage === this.reviewProjectPage
            && snapshot.historyQuery === this.historyQuery
            && snapshot.historySource === this.historySource
            && snapshot.historyMetering === this.historyMetering
            && snapshot.historyOrder === this.historyOrder
            && snapshot.historyBatchSelected === this.historyBatchSelected
            && snapshot.historyBatchPreviewOpen === this.historyBatchPreviewOpen
            && snapshot.historyBatchValues === this.historyBatchValues
            && snapshot.itemCompareSelection === this.itemCompareSelection
            && snapshot.itemCompareQuery === this.itemCompareQuery
            && snapshot.reviewProjectOrder === this.reviewProjectOrder
            && snapshot.reviewTrend === this.reviewTrend
            && snapshot.reviewStrengthItemId === this.reviewStrengthItemId
            && snapshot.reviewAssistantGoal === this.reviewAssistantGoal
            && snapshot.heatmapYearOffset === this.heatmapYearOffset
            && snapshot.reviewFoldSections === this.reviewFoldSections
            && snapshot.reviewFoldTouched === this.reviewFoldTouched
            && snapshot.editingHistoryNoteId === this.editingHistoryNoteId
            && snapshot.recordDetailsExpanded === this.recordDetailsExpanded
            && snapshot.reminderFilter === this.reminderFilter;
    }

    private adoptLegacyReviewState(root: HTMLElement): void {
        /* 没有上一份镜像就无法证明发生了旧式直写，因此不猜测、不覆盖
           新 surface 的初始瞬态；已检测到的兼容入口仍只作用于目标 root。 */
        if (!this.reviewCompatibilitySnapshot || this.reviewCompatibilityMatchesSnapshot()) return;
        const legacy = this.reviewCompatibilityState();
        Object.assign(this.reviewStateForRoot(root), legacy);
        this.syncReviewCompatibilityForRoot(root);
    }

    public reviewStateForRoot(root: HTMLElement): ReviewRootContext {
        return this.ensureRootContext(root).review;
    }

public syncReviewCompatibilityForRoot(root: HTMLElement): void {
        const review = this.reviewStateForRoot(root);
        this.historyMonth = new Date(review.historyMonth);
        this.selectedHistoryDate = review.selectedHistoryDate;
        this.summaryRange = review.summaryRange;
        this.summaryCustomRange = review.summaryCustomRange ? {...review.summaryCustomRange} : undefined;
        this.reviewWorkspace = review.reviewWorkspace;
        this.historyItemId = review.historyItemId;
        this.historyScope = review.historyScope;
        this.historyPage = review.historyPage;
        this.reviewProjectPage = review.reviewProjectPage;
        this.historyQuery = review.historyQuery;
        this.historySource = review.historySource;
        this.historyMetering = review.historyMetering;
        this.historyOrder = review.historyOrder;
        this.historyBatchSelected = review.historyBatchSelected;
        this.historyBatchPreviewOpen = review.historyBatchPreviewOpen;
        this.historyBatchValues = review.historyBatchValues;
        this.itemCompareSelection = review.itemCompareSelection;
        this.itemCompareQuery = review.itemCompareQuery;
        this.reviewProjectOrder = review.reviewProjectOrder;
        this.reviewTrend = review.reviewTrend;
        this.reviewStrengthItemId = review.reviewStrengthItemId;
        this.reviewAssistantGoal = review.reviewAssistantGoal;
        this.heatmapYearOffset = review.heatmapYearOffset;
        if (review.heatmapGranularity) this.heatmapGranularity = review.heatmapGranularity;
        if (review.heatmapSelectedMonth) this.heatmapSelectedMonth = review.heatmapSelectedMonth;
        if (review.heatmapFilterIntensity) this.heatmapFilterIntensity = review.heatmapFilterIntensity;
        if (review.heatmapInsightDate !== undefined) this.heatmapInsightDate = review.heatmapInsightDate;
        this.reviewFoldSections = review.reviewFoldSections;
        this.reviewFoldTouched = review.reviewFoldTouched;
        this.editingHistoryNoteId = review.editingHistoryNoteId;
        this.recordDetailsExpanded = review.recordDetailsExpanded;
        this.reminderFilter = review.reminderFilter;
        this.updateReviewCompatibilitySnapshot(review);
    }

    public setReviewStateForRoot(root: HTMLElement, patch: Partial<ReviewRootContext>): void {
        this.activeRoot = root;
        Object.assign(this.reviewStateForRoot(root), patch);
        this.syncReviewCompatibilityForRoot(root);
    }

    public pageForRoot(root: HTMLElement): PageId {
        return this.surfaceRegistry.get(root)?.page ?? this.rootContexts.get(root)?.page ?? this.currentPage;
    }

    private setPendingFocusFor(itemId: string, root: HTMLElement): void {
        this.pendingFocusByRoot.set(root, itemId);
        const context = this.rootContexts.get(root);
        if (context) context.pendingFocusItemId = itemId;
        if (this.activeRoot === root) this.pendingFocusItemId = itemId;
    }

    public hasRootContext(root: HTMLElement): boolean { return this.rootContexts.has(root); }

    public isSurfaceRoot(root: HTMLElement, page?: PageId): boolean {
        const context = this.rootContexts.get(root);
        return Boolean(context && root.isConnected && (!page || context.page === page));
    }

    public todayQueryForRoot(root: HTMLElement): string {
        return this.ensureRootContext(root).todayQuery ?? this.todayQuery;
    }

    public setTodayQueryForRoot(root: HTMLElement, value: string): void {
        this.activeRoot = root;
        this.ensureRootContext(root).todayQuery = value;
        this.todayQuery = value;
    }

    public archivedQueryForRoot(root: HTMLElement): string {
        return this.ensureRootContext(root).archivedQuery ?? this.archivedQuery;
    }

    public setArchivedQueryForRoot(root: HTMLElement, value: string): void {
        this.activeRoot = root;
        this.ensureRootContext(root).archivedQuery = value;
        this.archivedQuery = value;
    }

    private createInsightsRootContext(): InsightsRootContext {
        return {
            insightsItemId: this.insightsItemId,
            insightsReturnPage: this.insightsReturnPage,
            insightsRange: this.insightsRange,
            insightsCustomRange: this.insightsCustomRange ? {...this.insightsCustomRange} : undefined,
            insightsItemQuery: this.insightsItemQuery,
        };
    }

    public insightsStateForRoot(root: HTMLElement): InsightsRootContext {
        return this.ensureRootContext(root).insights ??= this.createInsightsRootContext();
    }

    private syncInsightsCompatibilityForRoot(root: HTMLElement): void {
        const insights = this.insightsStateForRoot(root);
        Object.assign(this, insights, {insightsCustomRange: insights.insightsCustomRange ? {...insights.insightsCustomRange} : undefined});
        this.insightsCompatibilitySnapshot = this.createInsightsRootContext();
    }

    public setInsightsStateForRoot(root: HTMLElement | undefined, patch: Partial<InsightsRootContext>): void {
        if (root) {
            this.activeRoot = root;
            Object.assign(this.insightsStateForRoot(root), patch);
            this.syncInsightsCompatibilityForRoot(root);
        } else {
            Object.assign(this, patch);
            for (const surface of this.roots()) Object.assign(this.insightsStateForRoot(surface), patch);
            this.insightsCompatibilitySnapshot = this.createInsightsRootContext();
        }
    }

    private adoptLegacyInsightsState(root: HTMLElement): void {
        const snapshot = this.insightsCompatibilitySnapshot;
        if (!snapshot || (snapshot.insightsItemId === this.insightsItemId && snapshot.insightsReturnPage === this.insightsReturnPage
            && snapshot.insightsRange === this.insightsRange && snapshot.insightsItemQuery === this.insightsItemQuery
            && snapshot.insightsCustomRange?.startDate === this.insightsCustomRange?.startDate
            && snapshot.insightsCustomRange?.endDate === this.insightsCustomRange?.endDate)) return;
        Object.assign(this.insightsStateForRoot(root), this.createInsightsRootContext());
        this.syncInsightsCompatibilityForRoot(root);
    }

    private createEditorRootContext(): EditorRootContext {
        return {editingId: this.editingId, editingFingerprint: this.editingFingerprint,
            editorReturnPage: this.editorReturnPage, appliedTemplateNote: this.appliedTemplateNote,
            pendingProjectDraft: this.pendingProjectDraft, templateImportSession: this.templateImportSession, submitting: false};
    }

    public templateImportSessionForRoot(root: HTMLElement): {fileName: string; decisions: ImportDecision[]} | undefined {
        return this.editorStateForRoot(root).templateImportSession;
    }

    public setTemplateImportSessionForRoot(root: HTMLElement, session: {fileName: string; decisions: ImportDecision[]} | undefined): void {
        this.setEditorStateForRoot(root, {templateImportSession: session});
    }

    private createSettingsRootContext(): SettingsRootContext {
        return {
            drafts: new Map(this.settingsDrafts),
            savedBaselines: new Map(this.settingsSavedBaselines),
            openSourcePanels: new Set(),
            searchSession: {query: "", activeIndex: 0, hadFocus: false},
            targetSummaries: new Map(this.targetSummaries),
            lastBindingCheckAt: this.lastBindingCheckAt,
            sourceSandboxOutcomes: {...this.sourceSandboxOutcomes},
            sourceSandboxTexts: {...this.sourceSandboxTexts},
            importConflictSession: this.importConflictSession ? {
                ...this.importConflictSession,
                decisions: this.importConflictSession.decisions.map((decision) => ({...decision})),
            } : undefined,
        };
    }

    private createOccasionsRootContext(): OccasionsRootContext {
        return createOccasionsRootContext({
            editingOccasionId: this.editingOccasionId,
            occasionSearchQuery: this.occasionSearchQuery,
            occasionStatusFilter: this.occasionStatusFilter,
            occasionKindFilter: this.occasionKindFilter,
            occasionTimeFilter: this.occasionTimeFilter,
            occasionSortMode: this.occasionSortMode,
            occasionTemplatesOpen: this.occasionTemplatesOpen,
            occasionTemplateCategory: this.occasionTemplateCategory,
            formOpen: this.occasionFormOpen,
            filtersOpen: this.occasionFiltersOpen,
            helpOpen: this.occasionHelpOpen,
            actionsHelpOpen: this.occasionActionsHelpOpen,
            noteExpandedIds: this.occasionNoteExpandedIds,
            occurrenceMoves: this.occasionOccurrenceMoves,
            formDraft: this.occasionFormDraft,
            submitting: this.occasionSubmitting,
            deletingOccasionIds: this.occasionDeletingIds,
        });
    }

    public occasionStateForRoot(root: HTMLElement): OccasionsRootContext {
        return this.ensureRootContext(root).occasions ??= this.createOccasionsRootContext();
    }

    public renderOccasionSurfaces(): void {
        for (const root of this.roots()) {
            if (this.rootContexts.get(root)?.page === "occasions") this.render(root);
        }
    }

    private syncOccasionsCompatibilityForRoot(root: HTMLElement): void {
        const state = this.occasionStateForRoot(root);
        this.editingOccasionId = state.editingOccasionId;
        this.occasionSearchQuery = state.occasionSearchQuery;
        this.occasionStatusFilter = state.occasionStatusFilter;
        this.occasionKindFilter = state.occasionKindFilter;
        this.occasionTimeFilter = state.occasionTimeFilter;
        this.occasionSortMode = state.occasionSortMode;
        this.occasionTemplatesOpen = state.occasionTemplatesOpen;
        this.occasionTemplateCategory = state.occasionTemplateCategory;
        this.occasionFormOpen = Boolean(state.formOpen);
        this.occasionFiltersOpen = Boolean(state.filtersOpen);
        this.occasionHelpOpen = state.helpOpen;
        this.occasionActionsHelpOpen = state.actionsHelpOpen;
        this.occasionNoteExpandedIds = state.noteExpandedIds;
        this.occasionOccurrenceMoves = state.occurrenceMoves;
        this.occasionFormDraft = state.formDraft;
        this.occasionSubmitting = state.submitting;
        this.occasionDeletingIds = state.deletingOccasionIds;
    }

    public setOccasionStateForRoot(root: HTMLElement, patch: Partial<OccasionsRootContext>): void {
        this.activeRoot = root;
        Object.assign(this.occasionStateForRoot(root), patch);
        this.syncOccasionsCompatibilityForRoot(root);
    }

    public settingsStateForRoot(root: HTMLElement): SettingsRootContext {
        return this.ensureRootContext(root).settings ??= this.createSettingsRootContext();
    }

    private syncSettingsCompatibilityForRoot(root: HTMLElement): void {
        const settings = this.settingsStateForRoot(root);
        this.settingsDrafts = settings.drafts;
        this.settingsSavedBaselines = settings.savedBaselines;
        this.targetSummaries = settings.targetSummaries;
        this.lastBindingCheckAt = settings.lastBindingCheckAt;
        this.sourceSandboxOutcomes = settings.sourceSandboxOutcomes;
        this.sourceSandboxTexts = settings.sourceSandboxTexts;
        this.importConflictSession = settings.importConflictSession;
        this.settingsCompatibilitySnapshot = {
            drafts: JSON.stringify([...settings.drafts]),
            baselines: JSON.stringify([...settings.savedBaselines]),
            targetSummaries: JSON.stringify([...settings.targetSummaries]),
            lastBindingCheckAt: settings.lastBindingCheckAt,
            sourceSandboxOutcomes: JSON.stringify(settings.sourceSandboxOutcomes),
            sourceSandboxTexts: JSON.stringify(settings.sourceSandboxTexts),
            importConflictSession: settings.importConflictSession,
        };
    }

    private adoptLegacySettingsState(root: HTMLElement): void {
        const snapshot = this.settingsCompatibilitySnapshot;
        const drafts = JSON.stringify([...this.settingsDrafts]);
        const baselines = JSON.stringify([...this.settingsSavedBaselines]);
        const targetSummaries = JSON.stringify([...this.targetSummaries]);
        const sourceSandboxOutcomes = JSON.stringify(this.sourceSandboxOutcomes);
        const sourceSandboxTexts = JSON.stringify(this.sourceSandboxTexts);
        if (!snapshot || (snapshot.drafts === drafts && snapshot.baselines === baselines
            && snapshot.targetSummaries === targetSummaries
            && snapshot.lastBindingCheckAt === this.lastBindingCheckAt
            && snapshot.sourceSandboxOutcomes === sourceSandboxOutcomes
            && snapshot.sourceSandboxTexts === sourceSandboxTexts
            && snapshot.importConflictSession === this.importConflictSession)) return;
        const settings = this.settingsStateForRoot(root);
        settings.drafts = new Map(this.settingsDrafts);
        settings.savedBaselines = new Map(this.settingsSavedBaselines);
        settings.targetSummaries = new Map(this.targetSummaries);
        settings.lastBindingCheckAt = this.lastBindingCheckAt;
        settings.sourceSandboxOutcomes = {...this.sourceSandboxOutcomes};
        settings.sourceSandboxTexts = {...this.sourceSandboxTexts};
        settings.importConflictSession = this.importConflictSession ? {
            ...this.importConflictSession,
            decisions: this.importConflictSession.decisions.map((decision) => ({...decision})),
        } : undefined;
        this.syncSettingsCompatibilityForRoot(root);
    }

    public editorStateForRoot(root: HTMLElement): EditorRootContext {
        return this.ensureRootContext(root).editor ??= this.createEditorRootContext();
    }

    private syncEditorCompatibilityForRoot(root: HTMLElement): void {
        const editor = this.editorStateForRoot(root);
        this.editingId = editor.editingId;
        this.editingFingerprint = editor.editingFingerprint;
        this.editorReturnPage = editor.editorReturnPage;
        this.appliedTemplateNote = editor.appliedTemplateNote;
        this.pendingProjectDraft = editor.pendingProjectDraft;
        this.templateImportSession = editor.templateImportSession;
        this.editorCompatibilitySnapshot = this.createEditorRootContext();
    }

    public setEditorStateForRoot(root: HTMLElement | undefined, patch: Partial<EditorRootContext>, replace = false): void {
        if (root) {
            this.activeRoot = root;
            if (replace) this.ensureRootContext(root).editor = {...this.createEditorRootContext(), ...patch};
            else Object.assign(this.editorStateForRoot(root), patch);
            this.syncEditorCompatibilityForRoot(root);
        } else {
            Object.assign(this, Object.fromEntries(Object.entries(patch).filter(([key]) => ["editingId", "editingFingerprint", "editorReturnPage", "appliedTemplateNote", "pendingProjectDraft", "templateImportSession"].includes(key))));
            for (const surface of this.roots()) {
                if (replace) this.ensureRootContext(surface).editor = {...this.createEditorRootContext(), ...patch};
                else Object.assign(this.editorStateForRoot(surface), patch);
            }
            this.editorCompatibilitySnapshot = this.createEditorRootContext();
        }
    }

    private adoptLegacyEditorState(root: HTMLElement): void {
        const snapshot = this.editorCompatibilitySnapshot;
        if (!snapshot || (snapshot.editingId === this.editingId && snapshot.editingFingerprint === this.editingFingerprint
            && snapshot.editorReturnPage === this.editorReturnPage && snapshot.appliedTemplateNote === this.appliedTemplateNote
            && snapshot.pendingProjectDraft === this.pendingProjectDraft && snapshot.templateImportSession === this.templateImportSession)) return;
        const editor = this.createEditorRootContext();
        const current = this.editorStateForRoot(root);
        if (current.editingId !== editor.editingId || current.editingFingerprint !== editor.editingFingerprint) this.ensureRootContext(root).editor = editor;
        else Object.assign(current, {editorReturnPage: editor.editorReturnPage, appliedTemplateNote: editor.appliedTemplateNote, pendingProjectDraft: editor.pendingProjectDraft, templateImportSession: editor.templateImportSession});
        this.syncEditorCompatibilityForRoot(root);
    }

    private isCurrentEditorSession(root: HTMLElement, editor: EditorRootContext): boolean {
        const context = this.rootContexts.get(root);
        return !this.disposed && !this.disposing && root.isConnected && context?.page === "editor" && context.editor === editor;
    }

    public setActiveRoot(root: HTMLElement): void {
        this.adoptLegacyReviewState(root);
        this.adoptLegacyInsightsState(root);
        this.adoptLegacyEditorState(root);
        if (this.activeRoot === root) this.adoptLegacySettingsState(root);
        this.syncOccasionsCompatibilityForRoot(root);
        this.activeRoot = root;
        const context = this.ensureRootContext(root);
        this.syncTodayCompatibilityForRoot(root);
        this.rootPages.navigate(root, context.page);
        this.pendingFocusItemId = context.pendingFocusItemId;
        this.syncReviewCompatibilityForRoot(root);
        this.syncInsightsCompatibilityForRoot(root);
        this.syncEditorCompatibilityForRoot(root);
        this.syncSettingsCompatibilityForRoot(root);
    }

    public setPageForRoot(page: PageId, root?: HTMLElement): void {
        if (root) {
            const context = this.ensureRootContext(root);
            const surfaceCtx = this.surfaceRegistry.get(root);
            if (surfaceCtx) surfaceCtx.page = page;
            if (context.page === "review" && page !== "review") this.cancelReviewSummary(root);
            context.page = page;
            /* Details opened from another surface keep an explicit return page
               only while Archived is active. Any normal navigation consumes
               the one-hop return context so a later back action cannot jump
               to a stale source page. */
            if (page !== "archived") context.returnTo = undefined;
            if (page === "more") context.moreActive = true;
            else if (page === "today" || page === "review" || page === "occasions" || page === "editor") context.moreActive = false;
            this.rootPages.navigate(root, page);
            this.activeRoot = root;
            return;
        }
        const surfaces = this.roots();
        if (!surfaces.length) {
            this.currentPage = page;
            return;
        }
        for (const surface of surfaces) {
            const context = this.ensureRootContext(surface);
            const surfaceCtx = this.surfaceRegistry.get(surface);
            if (surfaceCtx) surfaceCtx.page = page;
            if (context.page === "review" && page !== "review") this.cancelReviewSummary(surface);
            context.page = page;
            if (page !== "archived") context.returnTo = undefined;
            if (page === "more") context.moreActive = true;
            else if (page === "today" || page === "review" || page === "occasions" || page === "editor") context.moreActive = false;
            this.rootPages.navigate(surface, page);
        }
    }

    public setReturnPageForRoot(root: HTMLElement | undefined, page: "today" | "review" | "insights" | "more"): void {
        if (root) {
            this.ensureRootContext(root).returnTo = page;
            return;
        }
        /* Legacy no-root navigation broadcasts to every registered surface;
           keep the return context aligned with that broadcast so Archived
           does not depend on whichever surface happened to be active. */
        for (const surface of this.roots()) this.ensureRootContext(surface).returnTo = page;
    }

    public returnPageForRoot(root: HTMLElement): "today" | "review" | "insights" | "more" | undefined {
        const page = this.rootContexts.get(root)?.returnTo;
        return page === "today" || page === "review" || page === "insights" || page === "more" ? page : undefined;
    }

    public forgetSurfaceRoot(root: HTMLElement): void {
        if (this.rootContexts.get(root)?.page === "review") this.cancelReviewSummary(root);
        this.cancelReviewSummary(root);
        this.destroyRootAiThinkingCards(root);
        this.surfaceRegistry.release(root);
        this.rootContexts.delete(root);
        this.pendingFocusByRoot.delete(root);
        this.hostThemeSignatures.delete(root);
        this.settingsNavigationCleanups.get(root)?.();
        this.settingsNavigationCleanups.delete(root);
        const fallback = this.surfaceRegistry.resolveFallbackRoot(root, [this.tabElement, this.dockElement]);
        if (this.focusTimerRoot === root) this.focusTimerRoot = fallback;
        if (this.activeRoot === root) {
            this.activeRoot = fallback;
            if (this.activeRoot) {
                const context = this.ensureRootContext(this.activeRoot);
                this.currentPage = context.page;
                this.pendingFocusItemId = context.pendingFocusItemId;
                this.syncReviewCompatibilityForRoot(this.activeRoot);
                this.syncInsightsCompatibilityForRoot(this.activeRoot);
                this.syncEditorCompatibilityForRoot(this.activeRoot);
                this.syncSettingsCompatibilityForRoot(this.activeRoot);
                this.syncTodayCompatibilityForRoot(this.activeRoot);
                this.syncOccasionsCompatibilityForRoot(this.activeRoot);
            } else {
                this.currentPage = "today";
                this.pendingFocusItemId = undefined;
            }
        }
    }

    /** T-1621：只为触发动作所属表面登记焦点恢复目标，禁止跨 root 串台。 */
    public setPendingFocusItem(root: HTMLElement, itemId: string): void {
        const context = this.ensureRootContext(root);
        context.pendingFocusItemId = itemId;
        this.pendingFocusByRoot.set(root, itemId);
        if (this.activeRoot === root) this.pendingFocusItemId = itemId;
    }

    /** T-1621：局部 patch 成功时只消费已完成事项的一次性焦点恢复请求。
     * 省略 itemId 保留旧的显式“全部清理”兼容入口。 */
    public clearPendingFocusItems(itemId?: string): void {
        if (itemId) {
            if (this.pendingFocusItemId === itemId) this.pendingFocusItemId = undefined;
            for (const [root, context] of this.rootContexts.entries()) {
                if (context.pendingFocusItemId === itemId) {
                    context.pendingFocusItemId = undefined;
                    this.pendingFocusByRoot?.delete(root);
                }
            }
            return;
        }
        this.pendingFocusItemId = undefined;
        for (const [root, context] of this.rootContexts.entries()) {
            context.pendingFocusItemId = undefined;
            this.pendingFocusByRoot?.delete(root);
        }
    }

    private render(root?: HTMLElement) {
        if (this.disposed || this.disposing) {
            return;
        }
        /* 罗盘徽章跟随最新待办数：所有数据变更路径最终都以 render 收尾。 */
        this.refreshLaunchpadBadge();
        /* T-1445 的输入挂起只在 renderBackgroundUpdateFor（后台源）层做——本函数承载
           导航与用户动作等显式渲染，挂起会造成「焦点在旧输入框 → 渲染被吞 → 焦点
           永不释放」的死锁（T-1455 宽度走查发现的回归）。 */
        const roots = root
            ? (this.rootContexts.has(root) && root.isConnected ? [root] : [])
            : this.roots().filter((surface) => this.rootContexts.has(surface));
        const compatibilityRoot = root || (this.activeRoot && roots.includes(this.activeRoot) ? this.activeRoot : roots[0]);
        if (compatibilityRoot) {
            this.adoptLegacyReviewState(compatibilityRoot);
            this.adoptLegacyInsightsState(compatibilityRoot);
            this.adoptLegacyEditorState(compatibilityRoot);
        }
        const reviewAnalyticsSnapshot = roots.some((surface) => this.pageForRoot(surface) === "review") && this.initializationState === "ready"
            ? buildAnalyticsSnapshot(this.store, currentCalendarDate())
            : undefined;
        roots.forEach((root) => this.renderInto(root, reviewAnalyticsSnapshot));
    }

    private renderInto(root: HTMLElement, reviewAnalyticsSnapshot?: AnalyticsSnapshot) {
        if (!this.rootContexts.has(root)) return;
        if (!root.isConnected) return;
        this.setActiveRoot(root);
        /* DL2 阶段1 样板间：全部 surface（dock/tab/移动宿主）在此统一接入 lv-ui
           三件套——根挂 data-lv-ui（token + b3 隔离罩）、单例主题通道、偏好自举。
           幂等：已挂主题通道的根只补 data-lv-ui，避免重复订阅。 */
        setupLvUiRoot(root);
        if (!this.lvThemeCleanups.has(root)) {
            const unwatchLvTheme = watchSiYuanTheme(root);
            const unPrefsLvTheme = installLvUiPrefsAutoApply(root);
            this.lvThemeCleanups.set(root, () => { unwatchLvTheme(); unPrefsLvTheme(); });
        }
        const page = this.rootPages.ensure(root).page;
        const context = this.ensureRootContext(root);
        root.dataset.moreActive = String(Boolean(context.moreActive));
        /* A short, explicit mobile host marker keeps the final responsive
           layer deterministic without repeating long :has() selectors for
           every child rule.  Desktop docks remain on their container-query
           layout even when they happen to be narrow. */
        root.classList.toggle("lc-checkin-host--mobile", this.isMobileFrontend);
        root.classList.toggle("lc-mobile", this.isMobileFrontend);
        /* 页面重绘会替换 .lc-checkin 内容；先释放设置分类栏的 scroll/
           observer 监听，避免旧 root 被异步回调短暂保活。 */
        disposeResponsiveCharts(root);
        const cleanupSettingsNavigation = this.settingsNavigationCleanups.get(root);
        if (cleanupSettingsNavigation) {
            cleanupSettingsNavigation();
            this.settingsNavigationCleanups.delete(root);
        }
        if (this.initializationState !== "ready") {
            /* T-1604：初始化屏走双语状态键与状态语义（加载=role status、失败=role alert
               +可执行修复动作），主题属性与正常渲染一致，避免深色宿主白闪；
               失败文案与 msg.dataLoadFail 同口径声明「已停止写入」。 */
            const loading = this.initializationState === "loading";
            const stateAttrs = loading ? 'role="status"' : 'role="alert"';
            const busyAttr = loading ? ' aria-busy="true"' : "";
            root.innerHTML = `<div class="lc-checkin" data-appearance="${this.resolvedAppearance()}" data-palette="${this.palette}"><div class="lc-checkin__empty" ${stateAttrs}${busyAttr}>${loading
                ? /* DL2 阶段3：初始化骨架屏（加载指示域，lvx 白名单纪律） */ `<div class="lc-checkin__init-skeleton">${lvxSkeleton({ variant: "title", width: "42%", ariaLabel: t("init.loading") }).outerHTML || ""}${lvxSkeleton({ variant: "text", lines: 3, ariaLabel: t("init.loading") }).outerHTML || ""}</div>`
                : `<div class="lc-checkin__empty-mark">▱</div><div class="lc-checkin__empty-title">${t("init.failed")}</div>`}${loading ? "" : `<div class="lc-checkin__empty-description">${t("init.failedHint")}</div><div class="lc-checkin__empty-actions"><button class="lc-checkin__text-button" type="button" data-action="retry-init">${t("init.retry")}</button><button class="lc-checkin__text-button" type="button" data-action="copy-init-diagnostics">${t("init.copyDiagnostics")}</button></div>`}</div></div>`;
            if (!loading) {
                const retryButton = root.querySelector<HTMLButtonElement>("[data-action=\"retry-init\"], [data-action=\"retry-initialization\"]");
                retryButton?.addEventListener("click", () => void this.retryInitialization(root));
                root.querySelector<HTMLButtonElement>("[data-action=\"copy-init-diagnostics\"]")?.addEventListener("click", () => this.copyInitDiagnostics());
                setTimeout(() => retryButton?.focus(), 10);
            }
            return;
        }
        /* 页面滚动位置记忆（T-112）：内容替换前按「旧页」捕获，渲染完恢复「新页」记忆——
           同页重渲染（打卡/筛选）不跳动，切页回到上次离开的位置。状态随 root 一并销毁。 */
        const previousScroller = root.querySelector<HTMLElement>(".lc-checkin");
        if (context.renderedPage === "settings" && previousScroller?.classList.contains("lc-checkin--settings")) {
            const settings = this.settingsStateForRoot(root);
            const openSourcePanels = new Set<string>();
            root.querySelectorAll<HTMLElement>("[data-source-panel][open]").forEach((panel) => {
                if (panel.dataset.sourcePanel) openSourcePanels.add(panel.dataset.sourcePanel);
            });
            settings.openSourcePanels.clear();
            for (const source of openSourcePanels) settings.openSourcePanels.add(source);
        }
        if (previousScroller) {
            const prevPage = context.renderedPage ?? "today";
            const surfaceCtx = this.surfaceRegistry.get(root);
            if (surfaceCtx) {
                surfaceCtx.rememberScroll(prevPage, previousScroller.scrollTop);
            } else {
                context.scrollTops[prevPage] = previousScroller.scrollTop;
            }
            const prevItemId = prevPage === "editor" ? context.editor?.editingId
                : prevPage === "insights" ? context.insights?.insightsItemId
                : undefined;
            const compoundKey = getScrollTopKey(prevPage, prevItemId ? {itemId: prevItemId} : undefined);
            if (compoundKey !== prevPage) {
                if (surfaceCtx) surfaceCtx.rememberScroll(compoundKey, previousScroller.scrollTop);
                else context.scrollTops[compoundKey] = previousScroller.scrollTop;
            }
        }
        if (context.renderedPage === "editor" && context.renderedEditor) captureEditorDraft(root, context.renderedEditor);
        if (context.renderedPage === "occasions" && context.renderedOccasions) captureOccasionDraftFor(root, context.renderedOccasions);
        const restoreDraftFocus = page === "editor" && context.renderedPage === "editor" && context.renderedEditor === context.editor && root.contains(document.activeElement);
        if (page === "review" && !_reviewModule && getReviewModuleState() !== "error" && !this.pendingReviewRenderRoots.has(root)) {
            this.pendingReviewRenderRoots.add(root);
            void loadReviewModule().then(() => {
                this.pendingReviewRenderRoots.delete(root);
                if (root.isConnected && this.pageOfRoot(root) === "review") this.render(root);
            });
        }
        if (page === "archived" && !_archivedModule && getArchivedModuleState() !== "error" && !this.pendingArchivedRenderRoots.has(root)) {
            this.pendingArchivedRenderRoots.add(root);
            void loadArchivedModule().then(() => {
                this.pendingArchivedRenderRoots.delete(root);
                if (root.isConnected && this.pageOfRoot(root) === "archived") this.render(root);
            });
        }
        if (page === "editor" && !_editorModule && getEditorModuleState() !== "error" && !this.pendingEditorRenderRoots.has(root)) {
            this.pendingEditorRenderRoots.add(root);
            void loadEditorModule().then(() => {
                this.pendingEditorRenderRoots.delete(root);
                if (root.isConnected && this.pageOfRoot(root) === "editor") this.render(root);
            });
        }
        if (page === "occasions" && !_occasionsModule && getOccasionsModuleState() !== "error" && !this.pendingOccasionsRenderRoots.has(root)) {
            this.pendingOccasionsRenderRoots.add(root);
            void loadOccasionsModule().then(() => {
                this.pendingOccasionsRenderRoots.delete(root);
                if (root.isConnected && this.pageOfRoot(root) === "occasions") this.render(root);
            });
        }
        if (page === "settings" && !_settingsModule && getSettingsModuleState() !== "error" && !this.pendingSettingsRenderRoots.has(root)) {
            this.pendingSettingsRenderRoots.add(root);
            void loadSettingsModule().then(() => {
                this.pendingSettingsRenderRoots.delete(root);
                if (root.isConnected && this.pageOfRoot(root) === "settings") this.render(root);
            });
        }
        root.innerHTML = page === "editor" ? this.renderEditor(root)
            : page === "review" ? this.renderReview(root, reviewAnalyticsSnapshot ?? buildAnalyticsSnapshot(this.store, currentCalendarDate()))
                : page === "insights" ? this.renderInsights(root)
            : page === "archived" ? this.renderArchived(root)
            : page === "occasions" ? this.renderOccasions(root)
            : page === "settings" ? this.renderSettings(root, this.settingsStateForRoot(root).openSourcePanels)
                : page === "more" ? renderMoreView() : this.renderToday(root);
        const surface = root.querySelector<HTMLElement>(".lc-checkin");
        if (surface) {
            surface.dataset.appearance = this.resolvedAppearance();
            const appearance = surface.dataset.appearance as "light" | "dark";
            surface.dataset.palette = this.palette;
            surface.dataset.reducedMotion = String(this.reducedMotion);
            const lowEnd = this.isLowEndDevice() || this.reducedMotion;
            surface.dataset.lowEnd = String(lowEnd);
            root.dataset.appearance = appearance;
            root.dataset.palette = this.palette;
            /* Top/bottom navigation is mounted as a sibling of the scrolling
               surface. Mirror the motion preference on the owning root so
               reduced-motion rules also reach those controls. */
            root.dataset.reducedMotion = String(this.reducedMotion);
            root.dataset.lowEnd = String(lowEnd);
            this.syncHostThemeTokens(root, surface);
            /* container queries cannot style their own container, so all page
               content lives in one layout wrapper inside the container. */
            const layout = document.createElement("div");
            layout.className = "lc-checkin__layout";
            layout.id = "lc-checkin-main-content";
            layout.setAttribute("role", "main");
            layout.tabIndex = -1;
            while (surface.firstChild) layout.appendChild(surface.firstChild);
            surface.appendChild(layout);
        }
        /* 桌面快速弹窗的 全屏/关闭 并入顶栏（renderTopNav）。页签和 dock
           的生命周期由思源宿主管理，不在内容区伪造第二枚关闭按钮。 */
        if (this.isMobileFrontend && !root.querySelector(".lc-checkin__mobile-topbar")) {
            root.insertAdjacentHTML("afterbegin", this.renderMobileTopbar(page));
        }
        /* A wide dock hides the compact bottom bar to preserve vertical space.
           Give that surface its own persistent rail instead of leaving the
           navigation unreachable (the rail is hidden again below 720px). */
        if (root === this.dockElement && !root.querySelector(".lc-checkin__rail")) {
            root.insertAdjacentHTML("afterbegin", this.renderRail(page, context.moreActive));
        }
        const layout = root.querySelector<HTMLElement>(".lc-checkin__layout");
        if (layout) {
            /* 桌面快速弹窗的 全屏/关闭 并入顶栏（renderTopNav）。页签和 dock
               的生命周期由思源宿主管理，不在内容区伪造第二枚关闭按钮。 */
            if (!this.isMobileFrontend) root.insertAdjacentHTML("afterbegin", this.renderTopNav(root, page, context.moreActive));
        }
        const hasMobileTopbar = Boolean(root.querySelector(".lc-checkin__mobile-topbar"));
        const hasTopnav = Boolean(root.querySelector(".lc-checkin__topnav"));
        const appearanceNow = this.resolvedAppearance();
        root.classList?.toggle?.("lc-checkin-has-review", page === "review");
        root.classList?.toggle?.("lc-checkin-has-editor", page === "editor");
        root.classList?.toggle?.("lc-checkin-has-mobile-topbar", hasMobileTopbar);
        const isEditableFocus = (el: Element | null): boolean => {
            if (!el || !root.contains(el)) return false;
            const tag = el.tagName?.toUpperCase();
            if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
            return el.getAttribute?.("contenteditable") === "true" || (el as HTMLElement).isContentEditable === true;
        };
        if (!this.inputFocusWatcherRoots.has(root) && typeof root.addEventListener === "function") {
            this.inputFocusWatcherRoots.add(root);
            const syncInputFocus = () => {
                const active = typeof document !== "undefined" ? document.activeElement : null;
                root.classList?.toggle?.("lc-checkin-input-focused", isEditableFocus(active));
            };
            root.addEventListener("focusin", syncInputFocus);
            root.addEventListener("focusout", () => {
                queueMicrotask(syncInputFocus);
            });
        }
        const activeEl = typeof document !== "undefined" ? document.activeElement : null;
        root.classList?.toggle?.("lc-checkin-input-focused", isEditableFocus(activeEl));
        const dialogRoot = root.closest?.<HTMLElement>(".b3-dialog");
        const dialogContainer = root.closest?.<HTMLElement>(".b3-dialog__container");
        const dialogBody = root.closest?.<HTMLElement>(".b3-dialog__body");
        dialogContainer?.classList?.toggle?.("lc-checkin-dialog--dark", appearanceNow === "dark");
        dialogContainer?.classList?.toggle?.("lc-checkin-reduced-motion", Boolean(this.reducedMotion));
        dialogContainer?.classList?.toggle?.("lc-checkin-dialog--custom-header", hasMobileTopbar || hasTopnav || Boolean(root.querySelector(".lc-checkin__mobile-modal-header")));
        const isMobileReview = Boolean(this.isMobileFrontend && page === "review");
        dialogRoot?.classList?.toggle?.("lc-checkin-has-mobile-review", isMobileReview);
        dialogContainer?.classList?.toggle?.("lc-checkin-has-mobile-review", isMobileReview);
        dialogBody?.classList?.toggle?.("lc-checkin-has-mobile-review", isMobileReview);
        if (typeof document !== "undefined" && typeof document.querySelector === "function") {
            const anyMobileReview = Boolean(document.querySelector(".lc-mobile.lc-checkin-has-review"));
            document.documentElement?.classList?.toggle?.("lc-checkin-has-mobile-review", anyMobileReview);
            document.body?.classList?.toggle?.("lc-checkin-has-mobile-review", anyMobileReview);
        }
        if (layout) {
            const connectedRoot = FocusSessionStateMachine.resolveConnectedSurface(
                this.focusTimerRoot,
                [root, this.quickDialogElement, this.tabElement, this.dockElement, this.activeRoot]
            );
            const isFocusRoot = this.focusTimerRoot === root || (!this.focusTimerRoot && connectedRoot === root);
            if (this.focusTimerState && isFocusRoot) {
                this.focusTimerRoot = root;
                layout.insertAdjacentHTML("beforeend", this.renderFocusTimerPanel());
                this.bindFocusTimerPanel(root);
            } else if (this.focusTimerState) {
                layout.insertAdjacentHTML("beforeend", renderFocusMiniStripFor(this as unknown as FocusTimerHost));
            }
            layout.querySelector<HTMLElement>("[data-focus-mini-back]")?.addEventListener("click", () => {
                this.focusTimerRoot = root;
                this.showToday(root);
            });
        }
        /* 底部导航在所有表面都渲染（含桌面侧边栏面板）：宽容器由 CSS 隐藏、
           窄容器（手机弹窗 / 侧边栏 dock）显示 —— 侧边栏此前完全没有导航入口。 */
        if (!root.querySelector(".lc-checkin__mobile-nav")) {
            root.insertAdjacentHTML("beforeend", this.renderMobileNav(page, context.moreActive));
        }
        /* WCAG 2.4.1 Bypass Blocks & UI-UX Pro Max #45 Skip Links:
           挂载键盘无障碍直达链接，保证键盘用户首次 Tab 即可跳过顶栏直达主要内容。 */
        if (!root.querySelector(".lc-checkin__skip-link")) {
            root.insertAdjacentHTML("afterbegin", `<a href="#lc-checkin-main-content" class="lc-checkin__skip-link" data-action="skip-to-content">${t("common.skipToContent")}</a>`);
        }
        /* 页面重绘会替换滚动区；移动端提醒属于宿主流内横幅，重绘后把同一节点
           放回当前表面，避免通知被 innerHTML 清掉或退回固定浮层。 */
        ensureReminderNoticePlacementFor(this as unknown as ReminderDeliveryHost, root);
        /* Transient check-in feedback belongs to the plugin window, not the
           scrolling Today document. Hoist it so absolute positioning is
           bounded by the dialog, tab, or dock host on every frontend. */
        const recentRecordToast = surface?.querySelector<HTMLElement>(".lc-checkin__recent-record");
        if (recentRecordToast) root.appendChild(recentRecordToast);
        if (page === "editor") {
            restoreEditorDraft(root, this.editorStateForRoot(root));
            this.bindEditor(root);
            if (restoreDraftFocus) restoreEditorFocus(root, this.editorStateForRoot(root));
        } else if (page === "occasions") {
            restoreOccasionDraftFor(root, this.occasionStateForRoot(root));
            this.bindOccasions(root);
        } else if (page === "today") {
            this.bindToday(root);
        } else if (page === "settings") {
            this.bindSettings(root);
        } else {
            this.bindPageNavigation(root);
            if (page === "more") bindMoreNavigationFor(this as unknown as MoreNavigationHost, root);
        }
        this.bindDialogClose(root);
        this.bindMobileNav(root);
        this.normalizeUiIcons(root);
        this.syncActiveAiThinkingCards(root);
        root.querySelectorAll<HTMLButtonElement>("[data-action='retry-chunk']").forEach((button) => {
            if (button.dataset.bound === "true") return;
            button.dataset.bound = "true";
            button.addEventListener("click", () => {
                const chunk = button.dataset.chunk;
                if (chunk === "review") {
                    void loadReviewModule().then(() => {
                        if (root.isConnected && this.pageOfRoot(root) === "review") this.render(root);
                    });
                    if (root.isConnected && this.pageOfRoot(root) === "review") this.render(root);
                } else if (chunk === "archived") {
                    void loadArchivedModule().then(() => {
                        if (root.isConnected && this.pageOfRoot(root) === "archived") this.render(root);
                    });
                    if (root.isConnected && this.pageOfRoot(root) === "archived") this.render(root);
                } else if (chunk === "editor") {
                    void loadEditorModule().then(() => {
                        if (root.isConnected && this.pageOfRoot(root) === "editor") this.render(root);
                    });
                    if (root.isConnected && this.pageOfRoot(root) === "editor") this.render(root);
                } else if (chunk === "occasions") {
                    void loadOccasionsModule().then(() => {
                        if (root.isConnected && this.pageOfRoot(root) === "occasions") this.render(root);
                    });
                    if (root.isConnected && this.pageOfRoot(root) === "occasions") this.render(root);
                } else if (chunk === "settings") {
                    void loadSettingsModule().then(() => {
                        if (root.isConnected && this.pageOfRoot(root) === "settings") this.render(root);
                    });
                    if (root.isConnected && this.pageOfRoot(root) === "settings") this.render(root);
                }
            });
        });
        if (this.quickDialog && this.quickDialogElement === root) this.bindQuickKeyboard(root);
        /* 桌面弹窗打开/重渲染后把焦点收进弹窗容器：键盘流（j/k/e）立即生效，
           且按键不会再漏进背后的文档编辑器；用户已在弹窗内（搜索框等）时不打断。 */
        if (root === this.quickDialogElement && !this.isMobileFrontend) {
            const surfaceEl = root.querySelector<HTMLElement>(".lc-checkin");
            if (surfaceEl) {
                surfaceEl.tabIndex = -1;
                if (!root.contains(document.activeElement)) surfaceEl.focus();
            }
        }
        /* 打卡后焦点归位（T-114）：重渲染后把焦点还原到刚操作卡片的主按钮，键盘流无缝继续；
           该卡已被过滤/消失时保持容器焦点。 */
        const focusItemId = this.pendingFocusByRoot.get(root) ?? (root === this.rootPages.lastActiveRoot() ? this.pendingFocusItemId : undefined); // const focusItemId = context.pendingFocusItemId;
        this.pendingFocusByRoot.delete(root);
        context.pendingFocusItemId = undefined;
        if (this.activeRoot === root) this.pendingFocusItemId = undefined;
        if (focusItemId && page === "today") {
            const card = root.querySelector<HTMLElement>(`.lc-checkin__item[data-item-id="${CSS.escape(focusItemId)}"]`);
            const focusTarget = card?.querySelector<HTMLElement>(".lc-checkin__item-action > :is([data-action='focus'], [data-action='record'], [data-action='quick-record'])");
            if (focusTarget) focusTarget.focus();
        }
        const scroller = root.querySelector<HTMLElement>(".lc-checkin");
        if (scroller) {
            /* 重绘后的位置恢复必须瞬时完成：任何 smooth（含宿主注入）都会把
               「从 0 滚回原位」动画化，表现为整页闪烁（用户实测反馈）。 */
            scroller.style.scrollBehavior = "auto";
            const surfaceCtx = this.surfaceRegistry.get(root);
            const savedScroll = surfaceCtx ? surfaceCtx.getSavedScroll(page) : (context.scrollTops[page] ?? 0);
            scroller.scrollTop = savedScroll;
            const currentItemId = page === "editor" ? context.editor?.editingId
                : page === "insights" ? context.insights?.insightsItemId
                    : undefined;
            const compoundKey = getScrollTopKey(page, currentItemId ? {itemId: currentItemId} : undefined);
            if (compoundKey !== page) {
                const compoundScroll = surfaceCtx ? surfaceCtx.getSavedScroll(compoundKey) : context.scrollTops[compoundKey];
                if (compoundScroll !== undefined) scroller.scrollTop = compoundScroll;
            }
            scroller.style.scrollBehavior = "";
        }
        context.renderedPage = page;
        context.renderedEditor = page === "editor" ? this.editorStateForRoot(root) : undefined;
        context.renderedOccasions = page === "occasions" ? this.occasionStateForRoot(root) : undefined;
    }

    private syncHostThemeTokens(root: HTMLElement, surface: HTMLElement) {
        if (typeof getComputedStyle !== "function") return;
        const signature = `${surface.dataset.appearance ?? ""}:${surface.dataset.palette ?? ""}`;
        if (this.hostThemeSignatures.get(root) === signature) return;
        const computed = getComputedStyle(surface);
        for (const name of HOST_THEME_TOKEN_NAMES) {
            const value = computed.getPropertyValue(name).trim();
            if (value) root.style.setProperty(name, value);
        }
        this.hostThemeSignatures.set(root, signature);
    }

    private normalizeUiIcons(root: HTMLElement) {
        /* 大列表（Today 200 条）每次完整重绘都会经过这里。渲染碎片本身
           已直接输出目标 SVG；重复 innerHTML 会让浏览器重新解析每个卡片
           的图标并放大同步 render 成本。仅在仍是旧文字/兼容标记时替换，
           保留宿主旧模板的迁移能力，同时让当前 SVG 标记幂等。 */
        const setDirectIcon = (node: HTMLElement, name: UiIconName) => {
            if (node.firstElementChild?.matches("svg.lc-checkin__glyph")) return;
            node.replaceChildren(this.iconNode(name));
        };
        const replaceOccasionIcon = (button: HTMLElement, name: UiIconName) => {
            const icon = button.querySelector<HTMLElement>(".lc-checkin__action-icon");
            if (icon) {
                if (icon.firstElementChild?.matches("svg.lc-checkin__glyph")) return;
                icon.replaceChildren(this.iconNode(name));
                return;
            }
            /* Keep compatibility with older markup while migrating only the
               glyph node; a visible/assistive action label must survive. */
            const label = button.querySelector<HTMLElement>(".lc-checkin__action-label");
            const wrapper = document.createElement("span");
            wrapper.className = "lc-checkin__action-icon";
            wrapper.setAttribute("aria-hidden", "true");
            wrapper.appendChild(this.iconNode(name));
            if (label) button.insertBefore(wrapper, label);
            else button.replaceChildren(wrapper);
        };
        /* All selectors target the same freshly rendered surface. A single
           traversal avoids rescanning every Today card once per icon family. */
        const iconSelector = [
            ".lc-checkin__back-button", "[data-history-month='-1']", "[data-history-month='1']",
            ".lc-checkin__search-symbol", ".lc-checkin__today-search > span",
            "[data-action='clear-search']", "[data-action='clear-history-query']",
            "[data-action='clear-template-query']", "[data-action='clear-icon-query']",
            "[data-action='insights']", "[data-action='edit']", "[data-occasion-edit]",
            "[data-action='focus']:not(.lc-checkin__focus-primary)",
            "[data-action='toggle-exact']:not(.lc-checkin__entry-trigger)",
            "[data-occasion-delete]", "[data-occasion-toggle]", "[data-action='new-occasion']",
            ".lc-checkin__empty-mark",
        ].join(",");
        root.querySelectorAll<HTMLElement>(iconSelector).forEach((node) => {
            const month = node.dataset.historyMonth;
            if (month === "-1") { setDirectIcon(node, "back"); return; }
            if (month === "1") { setDirectIcon(node, "forward"); return; }
            if (node.hasAttribute("data-occasion-edit")) { replaceOccasionIcon(node, "edit"); return; }
            if (node.hasAttribute("data-occasion-delete")) { replaceOccasionIcon(node, "trash"); return; }
            if (node.hasAttribute("data-occasion-toggle")) { replaceOccasionIcon(node, node.classList.contains("is-on") ? "check" : "circle"); return; }
            if (node.classList.contains("lc-checkin__back-button")) { setDirectIcon(node, "back"); return; }
            if (node.classList.contains("lc-checkin__search-symbol") || node.parentElement?.classList.contains("lc-checkin__today-search")) { setDirectIcon(node, "search"); return; }
            const action = node.dataset.action;
            if (action === "clear-search" || action === "clear-history-query" || action === "clear-template-query" || action === "clear-icon-query") { setDirectIcon(node, "close"); return; }
            if (action === "insights") { setDirectIcon(node, "insight"); return; }
            if (action === "edit") { setDirectIcon(node, "edit"); return; }
            if (action === "focus" && !node.classList.contains("lc-checkin__focus-primary")) { setDirectIcon(node, "timer"); return; }
            if (action === "toggle-exact" && !node.classList.contains("lc-checkin__entry-trigger")) { setDirectIcon(node, "more"); return; }
            if (action === "new-occasion") {
                if (!node.hasAttribute("aria-label")) node.setAttribute("aria-label", t("occ.newAria"));
                if (!node.hasAttribute("title")) node.setAttribute("title", t("occ.newAria"));
                setDirectIcon(node, "add");
                return;
            }
            setDirectIcon(node, "calendar");
        });
    }

    private syncActiveAiThinkingCards(root: HTMLElement): void {
        if (typeof document === "undefined") return;
        let handles = this.rootAiThinkingHandles.get(root);
        if (!handles) {
            handles = new Map();
            this.rootAiThinkingHandles.set(root, handles);
        }
        let metas = this.rootAiThinkingMeta.get(root);
        if (!metas) {
            metas = new Map();
            this.rootAiThinkingMeta.set(root, metas);
        }
        const destroySlot = (slot: string) => {
            const prev = handles!.get(slot);
            if (prev) {
                prev.destroy();
                handles!.delete(slot);
            }
            metas!.delete(slot);
        };
        const isCardMountedInHost = (el: HTMLElement | null | undefined, host: HTMLElement): boolean => {
            if (!el || el.parentNode !== host) return false;
            if (typeof host.contains === "function") return host.contains(el);
            const children = (host as unknown as { children?: unknown[] }).children;
            if (Array.isArray(children)) return children.includes(el);
            return true;
        };
        const mountOrReuseSlot = (
            slot: string,
            host: HTMLElement,
            token: { controller?: AbortController; requestId?: number },
            options: LvAiThinkingMountOptions,
        ) => {
            const prevHandle = handles!.get(slot);
            const prevMeta = metas!.get(slot);
            if (
                prevHandle
                && prevMeta
                && !prevHandle.aborted
                && prevMeta.host === host
                && prevMeta.controller === token.controller
                && prevMeta.requestId === token.requestId
                && isCardMountedInHost(prevHandle.element, host)
            ) {
                return;
            }
            destroySlot(slot);
            handles!.set(slot, mountLvAiThinkingCard(host, options));
            metas!.set(slot, { host, controller: token.controller, requestId: token.requestId });
        };

        const todayHost = root.querySelector<HTMLElement>("[data-today-ai-thinking-host]");
        if (this.todayAiPolishLoading && todayHost) {
            mountOrReuseSlot("today-polish", todayHost, {
                controller: this.todayAiPolishAbortController,
                requestId: this.todayAiPolishRequestId,
            }, {
                scenario: "transform",
                title: "AI 润色今日打卡日记",
                stages: [
                    { afterSec: 0, text: "正在梳理今日打卡项目与脱敏备注…", icon: "✨" },
                    { afterSec: 3, text: "正在润色成长感悟与生活叙事…", icon: "✍️" },
                    { afterSec: 8, text: "正在打磨文字节奏与日记排版…", icon: "📝" },
                    { afterSec: 16, text: "响应较慢，可取消后稍候再试…", icon: "⏳" },
                ],
                compact: true,
                cancelLabel: "⏹ 取消润色",
                signal: this.todayAiPolishAbortController?.signal,
                onCancel: () => this.cancelTodayAiPolish(root),
            });
        } else {
            destroySlot("today-polish");
        }

        const coachHost = root.querySelector<HTMLElement>("[data-ai-coach-thinking-host]");
        if (this.aiCoachLoading && coachHost) {
            mountOrReuseSlot("ai-coach", coachHost, {
                controller: this.aiCoachAbortController,
                requestId: this.aiCoachRequestId,
            }, {
                scenario: "general",
                title: "AI 习惯韧性教练",
                stages: [
                    { afterSec: 0, text: "正在汇总近 30 天打卡频率与薄弱星期…", icon: "🤖" },
                    { afterSec: 3, text: "正在分析习惯韧性波动与中断诱因…", icon: "📊" },
                    { afterSec: 8, text: "正在制定轻量防中断微习惯策略…", icon: "💡" },
                    { afterSec: 16, text: "仍在深度分析中，可随时取消…", icon: "⏳" },
                ],
                compact: true,
                cancelLabel: "⏹ 取消分析",
                signal: this.aiCoachAbortController?.signal,
                onCancel: () => this.cancelAiCoachAdvice(root),
            });
        } else {
            destroySlot("ai-coach");
        }

        const review = this.reviewStateForRoot(root);
        const summaryRefreshing = review.summarySession?.refreshing ?? this.summaryRefreshing;
        const summaryHost = root.querySelector<HTMLElement>("[data-review-summary-thinking-host]");
        if (summaryRefreshing && summaryHost) {
            const summaryCtrl = review.summarySession?.abortController ?? (this as unknown as { _summaryAbortController?: AbortController })._summaryAbortController;
            const summaryReqId = review.summarySession?.requestId ?? this.summaryRequestId;
            mountOrReuseSlot("review-summary", summaryHost, {
                controller: summaryCtrl,
                requestId: summaryReqId,
            }, {
                scenario: "doc-judge",
                title: "回顾助手 AI 深度总结",
                stages: [
                    { afterSec: 0, text: "正在整理选定周期打卡事实与行为上下文…", icon: "📋" },
                    { afterSec: 3, text: "正在调用外部扩展总结适配器生成洞见…", icon: "🔍" },
                    { afterSec: 8, text: "正在提炼周期规律与可采纳建议…", icon: "✨" },
                    { afterSec: 16, text: "适配器仍在生成，可随时取消…", icon: "⏳" },
                ],
                compact: true,
                cancelLabel: "⏹ 取消生成",
                signal: summaryCtrl?.signal,
                onCancel: () => {
                    this.cancelReviewSummary(root);
                    this.render(root);
                },
            });
        } else {
            destroySlot("review-summary");
        }

        if (handles.size === 0) {
            this.rootAiThinkingHandles.delete(root);
            this.rootAiThinkingMeta.delete(root);
        }
    }

    private iconNode(name: UiIconName): SVGElement {
        const template = document.createElement("template");
        template.innerHTML = uiIcon(name);
        return template.content.firstElementChild as SVGElement;
    }

    /* 方法体外置于 render/settings.ts（T-022）。 */
    /* T-1562 设置首页总览投影：只聚合既有状态（绑定行/来源前置/审计/草稿计数）。
       审计按 channel 取最新一条：失败通道进「需要处理」，最近三条成功/失败进「最近活动」。 */
    markTemplateApplied(note: string, root?: HTMLElement): void {
        /* T-1570：应用模板后会话态标示——不重渲染（避免丢 DOM 草稿），由 bind 就地更新徽标。 */
        if (root) this.setEditorStateForRoot(root, {appliedTemplateNote: note});
        else this.appliedTemplateNote = note;
    }

    private buildSettingsOverviewProjection(root?: HTMLElement) {
        const settingsDrafts = root ? this.settingsStateForRoot(root).drafts : this.settingsDrafts;
        const latestByChannel = new Map<string, {ok: boolean; at: string}>();
        for (const entry of this.auditEntries) {
            const details = entry.details as {channel?: string; ok?: boolean};
            if (entry.type === "anchor" && details.channel && OVERVIEW_CHANNELS.has(details.channel)) {
                latestByChannel.set(details.channel, {ok: details.ok === true, at: entry.at});
            }
        }
        const failedWriteChannels = [...latestByChannel.entries()].filter(([, write]) => !write.ok).map(([channel]) => channel);
        const recentWrites = [...latestByChannel.entries()]
            .sort((left, right) => right[1].at.localeCompare(left[1].at))
            .map(([channel, write]) => ({channel, ok: write.ok, at: write.at}));
        return buildSettingsOverview({
            bindings: collectNoteBindings({
                diaryReport: this.diaryReport,
                summaryResident: this.summaryResident,
                healthInbox: this.healthInbox,
                noteQuery: this.noteQuery,
                journalIntegration: this.journalIntegrationPref,
                journalEnabled: this.store.items.some((entry) => !entry.archived && Boolean(entry.journal?.templateId)),
                yeguifIntegration: this.yeguifIntegration,
                anchoredItems: this.store.items.filter((entry) => entry.noteAnchor?.blockId).map((entry) => ({id: entry.id, name: entry.name, blockId: entry.noteAnchor!.blockId, archived: entry.archived})),
            }),
            sireader: {enabled: this.sireaderIntegration.enabled, itemId: this.sireaderIntegration.itemId},
            siplayer: {enabled: this.siplayerIntegration.enabled, itemId: this.siplayerIntegration.itemId},
            weread: {enabled: this.wereadIntegration.enabled, itemId: this.wereadIntegration.itemId, hasKey: Boolean(resolveWereadApiKey(this.wereadIntegration.apiKey, this) || this.wereadIntegration.hasApiKey)},
            healthEnabled: this.healthInbox.enabled,
            healthBindingCount: this.healthInbox.metricBindings.length,
            yeguifEnabled: this.yeguifIntegration.enabled,
            yeguifNotebookId: this.yeguifIntegration.notebookId,
            yeguifMappingCount: this.yeguifIntegration.mappings?.length ?? 0,
            failedWriteChannels,
            draftCount: settingsDrafts.size + this.journalDrafts.size,
            recentWrites,
        });
    }

    private renderSettings(root?: HTMLElement, openSourcePanels?: ReadonlySet<string>): string {
        if (!_settingsModule) return renderChunkFallbackView("settings", getSettingsModuleState());
        const settings = root ? this.settingsStateForRoot(root) : undefined;
        return _settingsModule.renderSettingsView({
            ecosystemStatusBadgeText: lvEcosystem.getStatusBadgeText(),
            store: this.store,
            targetSummaries: settings?.targetSummaries ?? this.targetSummaries,
            lastBindingCheckAt: settings?.lastBindingCheckAt ?? this.lastBindingCheckAt,
            settingsOverview: this.buildSettingsOverviewProjection(root),
            settingsChangeSections: this.buildSettingsChangeSections(root),
            importConflicts: settings?.importConflictSession ? {format: settings.importConflictSession.format, decisions: settings.importConflictSession.decisions} : this.importConflictSession ? {format: this.importConflictSession.format, decisions: this.importConflictSession.decisions} : undefined,
            sourceSandboxOutcomes: settings?.sourceSandboxOutcomes ?? this.sourceSandboxOutcomes,
            sourceSandboxTexts: settings?.sourceSandboxTexts ?? this.sourceSandboxTexts,
            auditEntries: this.auditEntries,
            journalCustomText: serializeCustomJournalTemplatesText(this.journalCustomTemplates),
            journalCustomCount: this.journalCustomTemplates.length,
            journalIntegration: this.journalIntegrationPref,
            noteBindings: collectNoteBindings({
                diaryReport: this.diaryReport,
                summaryResident: this.summaryResident,
                healthInbox: this.healthInbox,
                noteQuery: this.noteQuery,
                journalIntegration: this.journalIntegrationPref,
                journalEnabled: this.store.items.some((entry) => !entry.archived && Boolean(entry.journal?.templateId)),
                yeguifIntegration: this.yeguifIntegration,
                anchoredItems: this.store.items.filter((entry) => entry.noteAnchor?.blockId).map((entry) => ({id: entry.id, name: entry.name, blockId: entry.noteAnchor!.blockId, archived: entry.archived})),
            }),
            snapshots: this.snapshotHistory.map((snapshot, index) => ({index, capturedAt: snapshot.capturedAt, legacy: snapshot.legacy,
                itemCount: normalizeStore(snapshot.store).items.length, eventCount: normalizeStore(snapshot.store).events.length})),
            customIconLibrary: this.customIconLibrary,
            agentCapability: {state: this.agentCapabilityState, count: this.agentCapabilityIds.length, error: this.agentCapabilityError},
            appearance: this.appearance,
            pluginLanguage: this.pluginLanguageSetting,
            reducedMotion: this.reducedMotion,
            hapticFeedback: this.hapticFeedback,
            focusTimerProvider: this.focusTimerProvider,
            reminderQuietHours: this.reminderQuietHours,
            dailyReminder: {...this.dailyReminder},
            occasionRemindOnce: this.occasionRemindOnce,
            occasionBookMirror: this.occasionBookMirrorActive(),
            taskHorizonTodayMixed: this.taskHorizonTodayMixed,
            occasionFederationEnabled: this.occasionFederationEnabled,
            streakFreezePeriods: this.streakFreezePeriods,
            reminderMutedToday: isDailyReminderMutedTodayFor(this as unknown as ReminderDeliveryHost),
	            reminderPlanPreview: getDailyReminderPlanPreviewFor(this as unknown as ReminderDeliveryHost),
	            reminderTimelineForecast: simulateReminderTimeline(
	                this.dailyReminder,
	                this.reminderQuietHours,
	                this.occasionRemindOnce,
	                new Date().getHours() * 60 + new Date().getMinutes(),
	            ),
            focusTimerAdapterCount: this.focusAdapters.has(DOCK_TOMATO_ADAPTER_ID) ? 1 : 0,
            dockTomatoDiagnostics: inspectDockTomatoProvider(),
            publicApiContract: {version: CHECKIN_API_VERSION, capabilities: [...CHECKIN_CAPABILITIES], taskHorizonVersion: TASK_HORIZON_CONTRACT.version},
            dockTomatoCompletionIssues: getDockTomatoCompletionIssues(),
            dockTomatoInbox: {
                capacity: DOCKTOMATO_INBOX_CAPACITY,
                entries: projectInboxEntries(this.dockTomatoInbox).map((entry) => {
                    const itemName = this.store.items.find((i) => i.id === entry.itemId)?.name || entry.itemId;
                    return {...entry, itemName};
                }),
            },
            externalPending: {
                capacity: EXTERNAL_PENDING_CAPACITY,
                count: this.externalPendingBox.items.length,
                entries: projectExternalPendingEntries(this.externalPendingBox, (itemId) => this.store.items.find((item) => item.id === itemId)?.name),
                saveFailed: this.externalPendingSaveFailed,
                recovery: this.externalPendingRecovery,
            },
            focusTimerBusy: this.focusBusy,
            palette: this.palette,
            avatar: this.avatar,
            avatarImage: this.avatarImage,
            diaryReport: {...this.diaryReport},
            lifelogJournal: {...this.lifelogJournal},
            summaryResident: {...this.summaryResident},
            sireaderIntegration: {...this.sireaderIntegration},
            siplayerIntegration: {...this.siplayerIntegration},
            /* 只报告公开 controller 是否当前可调用；“已启用（本地）”不等于宿主已连通。 */
            siplayerControllerAvailable: typeof window !== "undefined" && detectSiplayerController(window),
            healthInbox: {...this.healthInbox},
            noteQuery: {...this.noteQuery},
            yeguifIntegration: {...this.yeguifIntegration, mappings: this.yeguifIntegration.mappings.map(mapping => ({...mapping}))},
            openSourcePanels: openSourcePanels ? [...openSourcePanels] : [],
            /* T-1402 微信读书治理面：Key 不进渲染上下文，只暴露「已设置」布尔与最近拉取结果。 */
            wereadIntegration: {enabled: this.wereadIntegration.enabled, itemId: this.wereadIntegration.itemId, thresholdMinutes: this.wereadIntegration.thresholdMinutes, finishItemId: this.wereadIntegration.finishItemId, notesItemId: this.wereadIntegration.notesItemId},
            wereadKeySet: Boolean(resolveWereadApiKey(this.wereadIntegration.apiKey, this) || this.wereadIntegration.hasApiKey),
            wereadLastPull: this.wereadLastPull ? {...this.wereadLastPull} : undefined,
            wereadTodayMinutes: sourceDayMinutes(this.store, "weread", this.wereadIntegration.itemId, dateKey(currentCalendarDate())),
            /* T-1442 效果徽标：各来源当日已写入事件数（面板头部「今日 N 条」）。 */
            sourceTodayCounts: this.sourceTodayCounts(),
            sourceIngestReports: {...this.sourceIngestReports},
            /* T-1386 治理可观测性：来源当日已写入分钟（来源行的「今日累计」预览）。 */
            sireaderTodayMinutes: sourceDayMinutes(this.store, "sireader", this.sireaderIntegration.itemId, dateKey(currentCalendarDate())),
            siplayerTodayMinutes: sourceDayMinutes(this.store, "siplayer", this.siplayerIntegration.itemId, dateKey(currentCalendarDate())),
            suggestionWorkflowAudits: this.suggestionWorkflow?.audits.length || 0,
            diagnosticsCount: this.diagnostics.length,
            latestDiagnosticText: this.latestDiagnosticText(),
            todayGroupMode: this.todayGroupMode,
            todaySortMode: this.todaySortMode,
            defaultOpenMode: this.defaultOpenMode,
            quickEntryNlp: this.quickEntryNlp,
            completedCollapsed: this.completedCollapsed,
            weekStripVisible: this.weekStripVisible,
            dialogSizeMode: this.dialogSizeMode,
            dialogScale: this.dialogScale,
            dialogFixedSize: {...this.dialogFixedSize},
            dialogHasCustomFrame: Boolean(this.dialogRect || this.dialogOffset),
            resolvedAppearanceValue: this.resolvedAppearance(),
        });
    }

    /** T-1521 变更清单：草稿≠已保存的字段按分节汇总（敏感值遮罩由纯函数处理）。 */
    private buildSettingsChangeSections(root?: HTMLElement): SettingsChangeSection[] {
        const settings = root ? this.settingsStateForRoot(root) : undefined;
        const drafts = settings?.drafts ?? this.settingsDrafts;
        const baselines = settings?.savedBaselines ?? this.settingsSavedBaselines;
        const pairs = SETTINGS_FIELD_REGISTRY.map(({attribute}) => ({
            attribute,
            saved: baselines.get(attribute),
            draft: drafts.get(attribute),
        })).filter((pair): pair is {attribute: string; saved: string; draft: string} => pair.saved !== undefined && pair.draft !== undefined);
        return buildSettingsChangeList(pairs);
    }

    private settingSectionOf(attribute: string): string | undefined {
        return SETTINGS_FIELD_REGISTRY.find((descriptor) => descriptor.attribute === attribute)?.sectionId;
    }

    /** T-1521 撤回单项草稿：删除草稿并重渲染（输入回落到已保存值），不触碰已生效设置。 */
    private revertSettingDraft(attribute: string, root?: HTMLElement): void {
        const drafts = root ? this.settingsStateForRoot(root).drafts : this.settingsDrafts;
        drafts.delete(attribute);
        this.render(root);
    }

    /** T-1521 恢复一个分节：删除该节全部草稿并重渲染。 */
    private revertSettingSection(sectionId: string, root?: HTMLElement): void {
        const drafts = root ? this.settingsStateForRoot(root).drafts : this.settingsDrafts;
        for (const attribute of [...drafts.keys()]) {
            if (this.settingSectionOf(attribute) === sectionId) drafts.delete(attribute);
        }
        this.render(root);
    }

    /* T-1547：来源卡「查看记录」直达回顾记录区并预置来源筛选。health/notequery 事件
       落 source="api"，用 T-1512 登记渠道 api:health/api:notequery 精确过滤；
       其余来源直接用事件 source 值。未知来源不动筛选（不猜）。 */
    private openReviewRecordsForSource(source: string, root?: HTMLElement): void {
        const filters: Record<string, HistoryChannelFilter> = {
            sireader: "sireader",
            siplayer: "siplayer",
            weread: "weread",
            yeguif: "yeguif",
            health: "api:health",
            notequery: "api:notequery",
        };
        const filter = filters[source];
        if (!filter) return;
        if (root) {
            this.setReviewStateForRoot(root, {historySource: filter, reviewWorkspace: "records", historyPage: 0});
            this.showReview(root);
        } else {
            this.historySource = filter;
            this.reviewWorkspace = "records";
            this.showReview();
        }
    }

    private bindSettings(root: HTMLElement) {
        const settingsMod = _settingsModule;
        if (!settingsMod) return;
        const settings = this.settingsStateForRoot(root);
        const settingsDrafts = settings.drafts;
        const settingsSavedBaselines = settings.savedBaselines;
        bindProjectChoices(root);
        for (const attribute of ["data-journal-custom", "data-journal-mode", "data-journal-notebook-id", "data-journal-target-doc", "data-diary-doc", "data-summary-doc", "data-health-doc", "data-setting-reminder-slots", "data-weread-threshold", "data-weread-key"]) {
            const field = root.querySelector<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>(`[${attribute}]`);
            if (!field) continue;
            const saved = field.value;
            settingsSavedBaselines.set(attribute, saved);
            const draft = settingsDrafts.get(attribute);
            if (draft === saved) settingsDrafts.delete(attribute);
            else if (draft !== undefined) field.value = draft;
            field.addEventListener("input", () => {
                // The saved baseline can change without a rerender; keep the latest edit.
                settingsDrafts.set(attribute, field.value);
                const status = root.querySelector<HTMLElement>("[data-settings-feedback]");
                if (status) status.textContent = settingsDrafts.size ? t("set.draftRetained") : "";
            });
        }
        settingsMod.bindJournalBuilder(root, {
            presets: this.resolvedJournalTemplateList().filter(template => JOURNAL_BUILTIN_TEMPLATES.some(preset => preset.id === template.id)),
            parse: parseCustomJournalTemplatesText,
            serialize: serializeCustomJournalTemplatesText,
        });
        /* T-1521 变更清单撤回/分节恢复：删除草稿回落已保存值；确认防误触文本丢失。 */
        root.querySelectorAll<HTMLElement>("[data-revert-setting]").forEach((button) => button.addEventListener("click", async () => {
            const btn = button as HTMLButtonElement;
            const attribute = button.dataset.revertSetting || "";
            if (!attribute || !settingsDrafts.has(attribute) || btn.disabled) return;
            btn.disabled = true;
            const ok = await openConfirmDialog({ title: t("common.confirm"), message: t("set.changeRevertConfirm"), danger: true });
            if (btn.isConnected) btn.disabled = false;
            if (!ok || !settingsRootOpen()) return;
            this.revertSettingDraft(attribute, root);
        }));
        root.querySelectorAll<HTMLElement>("[data-revert-section]").forEach((button) => button.addEventListener("click", async () => {
            const btn = button as HTMLButtonElement;
            const sectionId = button.dataset.revertSection || "";
            if (!sectionId || btn.disabled) return;
            btn.disabled = true;
            const ok = await openConfirmDialog({ title: t("common.confirm"), message: t("set.changeSectionConfirm"), danger: true });
            if (btn.isConnected) btn.disabled = false;
            if (!ok || !settingsRootOpen()) return;
            this.revertSettingSection(sectionId, root);
        }));
        /* T-1522 迁移重名冲突：radio 即时更新会话决策；确认前重查目标状态；取消清会话零写入。 */
        const IMPORT_CONFLICT_DISPOSITIONS: ReadonlySet<string> = new Set(["merge", "createNew", "skip"]);
        root.querySelectorAll<HTMLInputElement>("input[data-conflict-name]").forEach((input) => input.addEventListener("change", () => {
            const session = settings.importConflictSession;
            if (!session || !input.checked) return;
            const decision = session.decisions.find((candidate) => candidate.name === input.dataset.conflictName);
            if (decision && IMPORT_CONFLICT_DISPOSITIONS.has(input.value)) decision.disposition = input.value as ImportConflictDecision["disposition"];
        }));
        root.querySelector<HTMLElement>("[data-import-conflict-confirm]")?.addEventListener("click", (event) => {
            const control = event.currentTarget as HTMLElement;
            runSettingsAction(control, async () => {
                const session = settings.importConflictSession;
                if (!session) return;
                const map = new Map(session.decisions.map((decision) => [decision.name, {disposition: decision.disposition, createNewName: decision.createNewName}]));
                try {
                    const report = await this.enqueueMutation(async () => {
                        const previousStore = this.store;
                        try {
                            const report = session.format === "loop-csv" && session.loopPlan
                                ? this.importLoopPlan(session.loopPlan, map)
                                : session.obsidianPlan
                                    ? (() => { const result = importObsidianHabitsInto(this.store, session.obsidianPlan!, map); this.store = result.store; return {itemsCreated: result.itemsCreated, eventsCreated: result.eventsCreated, duplicates: result.duplicates, skippedRows: result.skippedRows}; })()
                                    : null;
                            if (!report) return null;
                            /* 确认前已重查；保存失败整批回滚到导入前状态。 */
                            await this.persist();
                            return report;
                        } catch (error) {
                            this.store = previousStore;
                            throw error;
                        }
                    });
                    if (!report) return;
                    settings.importConflictSession = undefined;
                    this.syncSettingsCompatibilityForRoot(root);
                    this.invalidateSummary();
                    clearAnchorResolveCache();
                    showMessage(t(session.format === "loop-csv" ? "msg.loopDone" : "msg.obsidianDone", {items: report.itemsCreated, events: report.eventsCreated, duplicates: report.duplicates}));
                    if (report.skippedRows) showMessage(t("set.importSkippedRows", {n: report.skippedRows}));
                    if (session.format === "obsidian-habits" && session.skippedFiles) showMessage(t("msg.obsidianSkippedFiles", {n: session.skippedFiles}));
                    this.render(root);
                } catch (error) {
                    this.recordImportFailure(session.format === "loop-csv" ? "loop-import" : "obsidian-import", "persist");
                    settingsFeedback(t("msg.importPersistFail"));
                }
            }, "[data-mobile-nav='more']");
        });
        root.querySelector<HTMLElement>("[data-import-conflict-cancel]")?.addEventListener("click", () => {
            settings.importConflictSession = undefined;
            this.syncSettingsCompatibilityForRoot(root);
            this.render(root);
        });
        /* T-1523 样例试算台：textarea 输入仅存会话内存；试算复用生产解析函数，零写入。 */
        root.querySelectorAll<HTMLTextAreaElement>("[data-sandbox-text]").forEach((area) => area.addEventListener("input", () => {
            const source = area.dataset.sandboxText as SandboxSource | undefined;
            if (source) settings.sourceSandboxTexts[source] = area.value;
        }));
        root.querySelectorAll<HTMLElement>("[data-sandbox-run]").forEach((button) => button.addEventListener("click", () => {
            const source = button.dataset.sandboxRun as SandboxSource | undefined;
            if (!source) return;
            this.runSourceSandbox(source, settings.sourceSandboxTexts[source] || "", root);
        }));
        const modeField = root.querySelector<HTMLSelectElement>("[data-journal-mode]");
        const showJournalTarget = () => {
            const daily = root.querySelector<HTMLElement>("[data-journal-daily-config]");
            const doc = root.querySelector<HTMLElement>("[data-journal-doc-config]");
            if (daily) daily.hidden = modeField?.value === "doc";
            if (doc) doc.hidden = modeField?.value !== "doc";
        };
        modeField?.addEventListener("change", showJournalTarget);
        showJournalTarget();
        const notebookField = root.querySelector<HTMLSelectElement>("[data-journal-notebook-id]");
        if (notebookField) {
            this.journalNotebooks = [];
            void this.listNotebooksForJournal().then(notebooks => {
                if (!notebookField.isConnected) return;
                const current = settingsDrafts.get("data-journal-notebook-id") ?? notebookField.value;
                notebookField.replaceChildren(new Option(t("journal.notebookLabel"), ""), ...notebooks.map(book => new Option(book.name, book.id)));
                if (current && !notebooks.some(book => book.id === current)) notebookField.add(new Option(`${t("bind.notebookUnavailable")} · ${current}`, current));
                notebookField.value = current;
            });
        }
        for (const attribute of ["data-summary-doc", "data-health-doc", "data-journal-target-doc"]) {
            const field = root.querySelector<HTMLInputElement>(`[${attribute}]`);
            if (!field) continue;
            if (attribute === "data-journal-target-doc") field.setAttribute("aria-label", t("journal.docIdLabel"));
            settingsMod.bindDocumentTargetPickerFor(field, query => this.searchBindingDocuments(query));
        }
        this.bindDialogClose(root);
        this.bindMobileNav(root);
        root.querySelector<HTMLElement>("[data-action='clear-settings-search']")?.addEventListener("click", () => {
            const search = root.querySelector<HTMLInputElement>("[data-settings-search]");
            if (search) {
                search.value = "";
                search.dispatchEvent(new Event("input", {bubbles: true}));
                search.focus();
            }
        });
        root.querySelector<HTMLElement>("[data-action='back']")?.addEventListener("click", () => {
            if (root.dataset.moreActive === "true") { this.showMore(root); return; }
            const returnPage = this.returnPageForRoot?.(root);
            if (returnPage === "review") this.showReview(root);
            else if (returnPage === "insights") this.showInsights(undefined, root);
            else if (returnPage === "more") this.showMore(root);
            else this.showToday(root);
        });
        const settingsBusy = new WeakSet<HTMLElement>();
        const settingsRootOpen = () => this.isSurfaceRoot(root, "settings");
        const settingsFeedback = (message: string) => {
            if (!settingsRootOpen()) return;
            let node = root.querySelector<HTMLElement>("[data-settings-feedback]");
            if (!node) {
                node = document.createElement("div");
                node.dataset.settingsFeedback = "true";
                node.setAttribute("role", "alert");
                node.className = "lc-checkin__settings-feedback";
                root.querySelector<HTMLElement>(".lc-checkin__settings-layout")?.prepend(node);
            }
            node.textContent = message;
        };
        /* T-1648：诊断出现时提供单步恢复路径；展开并聚焦指南，避免用户在数据分区内寻找。 */
        root.querySelector<HTMLElement>("[data-action='open-recovery-guide']")?.addEventListener("click", () => {
            const guide = root.querySelector<HTMLDetailsElement>("[data-recovery-guide]");
            if (!guide) return;
            guide.open = true;
            try {
                guide.scrollIntoView?.({block: "center", behavior: this.reducedMotion ? "auto" : "smooth"});
            } catch {
                /* 旧版 Android WebView 可能只接受无参数 scrollIntoView。 */
                guide.scrollIntoView?.();
            }
            guide.querySelector<HTMLElement>("summary")?.focus({preventScroll: true});
        });
        const runSettingsAction = (control: HTMLElement, operation: () => Promise<unknown> | unknown, focusSelector = "[data-action='back']") => {
            if (settingsBusy.has(control)) return;
            settingsBusy.add(control);
            control.setAttribute("aria-busy", "true");
            if ("disabled" in control) (control as HTMLButtonElement | HTMLInputElement).disabled = true;
            Promise.resolve().then(operation).catch((error) => {
                /* Setting actions may surface host/plugin exceptions. Reuse the
                   diagnostic boundary before displaying any detail so paths,
                   credentials, controls and oversized messages cannot leak into
                   the settings alert; unknown/non-text failures stay localized. */
                const rawDetail = error instanceof Error ? error.message : typeof error === "string" ? error : "";
                const detail = sanitizeDiagnosticDetail(rawDetail);
                settingsFeedback(detail || t("common.unknownError"));
            }).finally(() => {
                settingsBusy.delete(control);
                /* A navigation can leave the settings surface before the
                   operation settles. Always release the old control's busy
                   state; only restore focus while settings is still active. */
                if (control.isConnected) {
                    control.removeAttribute("aria-busy");
                    if ("disabled" in control) (control as HTMLButtonElement | HTMLInputElement).disabled = false;
                }
                if (!settingsRootOpen()) return;
                if (control.isConnected) {
                    control.focus();
                } else {
                    /* Responsive settings surfaces render several copies of the same
                       navigation entry; choose the first visible copy so narrow docks
                       do not attempt to focus a CSS-hidden rail/topbar button. */
                    const candidates = [...root.querySelectorAll<HTMLElement>(focusSelector)];
                    const visible = candidates.find((candidate) => !candidate.hidden && candidate.getClientRects().length > 0);
                    if (visible || candidates[0]) {
                        (visible || candidates[0])?.focus();
                    } else if (focusSelector !== "[data-action='back']") {
                        /* A successful destructive action may disable/remove its retry control;
                           fall back to the live settings return entry in that case. */
                        const fallback = [...root.querySelectorAll<HTMLElement>("[data-action='back'], [data-mobile-nav='more']")];
                        const visibleFallback = fallback.find((candidate) => !candidate.hidden && candidate.getClientRects().length > 0);
                        (visibleFallback || fallback[0])?.focus();
                    }
                }
            });
        };
        /* T-1620：B 类字段统一走 applyPreference（快照回滚），裸 persist 包装退役。 */
        root.querySelectorAll<HTMLElement>("[data-action='refresh-source']").forEach((control) => {
            control.addEventListener("click", () => {
                const source = control.dataset.source;
                runSettingsAction(control, async () => {
                    /* T-1553：refresh-source 仅服务文档摄取型（立即读取）；微信读书拉取
                       统一走 weread-pull（含前置校验与结果反馈），不再提供第二入口。 */
                    if (source === "health") await this.ingestHealthInbox();
                    else if (source === "notequery") await this.ingestNoteQuery();
                    else if (source === "yeguif") await this.ingestYeguif();
                    else return;
                    if (control.isConnected) {
                        const report = this.sourceIngestReports[source];
                        settingsFeedback(report ? t(`set.sourceReportOutcome.${report.outcome}`) : t("set.sourceReadNow"));
                        this.render();
                    }
                });
            });
        });
        root.querySelectorAll<HTMLElement>("[data-action='preview-source']").forEach((control) => {
            control.addEventListener("click", () => {
                const source = control.dataset.source;
                runSettingsAction(control, async () => {
                    if (source === "health") await this.ingestHealthInbox(true);
                    else if (source === "notequery") await this.ingestNoteQuery(true);
                    else if (source === "yeguif") await this.ingestYeguif(true);
                    else return;
                    if (control.isConnected) this.render();
                });
            });
        });
        root.querySelector<HTMLSelectElement>("[data-setting-group]")?.addEventListener("change", (event) => { const value = (event.currentTarget as HTMLSelectElement).value; if (value === "none" || value === "group" || value === "time" || value === "priority") { this.applyPreference(() => { this.todayGroupMode = value; }); } });
        root.querySelector<HTMLSelectElement>("[data-setting-sort]")?.addEventListener("change", (event) => { const value = (event.currentTarget as HTMLSelectElement).value; if (SORT_LABELS[value as CheckinItemSortMode]) { this.applyPreference(() => { this.todaySortMode = value as CheckinItemSortMode; }); } });
        root.querySelector<HTMLInputElement>("[data-setting-completed]")?.addEventListener("change", (event) => { this.applyPreference(() => { this.completedCollapsed = !(event.currentTarget as HTMLInputElement).checked; }); });
        root.querySelector<HTMLInputElement>("[data-setting-weekstrip]")?.addEventListener("change", (event) => { this.applyPreference(() => { this.weekStripVisible = (event.currentTarget as HTMLInputElement).checked; }); this.render(); });
        root.querySelector<HTMLSelectElement>("[data-setting-appearance]")?.addEventListener("change", (event) => { const value = (event.currentTarget as HTMLSelectElement).value; if (value === "system" || value === "light" || value === "dark") { this.applyPreference(() => { this.appearance = value; }); this.render(); } });
        root.querySelector<HTMLSelectElement>("[data-setting-language]")?.addEventListener("change", (event) => { const value = (event.currentTarget as HTMLSelectElement).value; if (value === "zh-CN" || value === "en-US" || value === "follow") { this.applyPreference(() => { this.pluginLanguageSetting = value; this.syncPluginLanguage(); }); this.render(); } });
        root.querySelector<HTMLSelectElement>("[data-setting-open-mode]")?.addEventListener("change", (event) => { const value = (event.currentTarget as HTMLSelectElement).value; if (value === "quick" || value === "tab") { this.applyPreference(() => { this.defaultOpenMode = value; }); } });
        root.querySelector<HTMLInputElement>("[data-setting-quick-entry-nlp]")?.addEventListener("change", (event) => { this.applyPreference(() => { this.quickEntryNlp = (event.currentTarget as HTMLInputElement).checked; }); this.render(); });
        root.querySelector<HTMLInputElement>("[data-setting-motion]")?.addEventListener("change", (event) => { this.applyPreference(() => { this.reducedMotion = (event.currentTarget as HTMLInputElement).checked; }); this.render(); });
        root.querySelector<HTMLInputElement>("[data-setting-haptic]")?.addEventListener("change", (event) => { this.applyPreference(() => { this.hapticFeedback = (event.currentTarget as HTMLInputElement).checked; }); });
        /* T-1421 提醒安静时段：开关与起止时间；非法时间输入由归一化回落默认值。 */
        root.querySelector<HTMLInputElement>("[data-setting-quiet]")?.addEventListener("change", (event) => {
            this.applyPreference(() => {
                this.reminderQuietHours = normalizeReminderQuietHours({...this.reminderQuietHours, enabled: (event.currentTarget as HTMLInputElement).checked});
            });
            syncPriorityReminderAnnouncementFor(this as unknown as ReminderDeliveryHost);
        });
        for (const bound of ["start", "end"] as const) {
            root.querySelector<HTMLInputElement>(`[data-setting-quiet-${bound}]`)?.addEventListener("change", (event) => {
                const value = (event.currentTarget as HTMLInputElement).value;
                this.applyPreference(() => {
                    this.reminderQuietHours = normalizeReminderQuietHours({...this.reminderQuietHours, [bound]: value});
                });
                syncPriorityReminderAnnouncementFor(this as unknown as ReminderDeliveryHost);
                this.render();
            });
        }
        /* T-1451 每日提醒调度：启用开关 + 时刻槽（逗号/空格分隔，归一化去重升序封顶 4）。 */
        root.querySelector<HTMLInputElement>("[data-setting-reminder-toggle]")?.addEventListener("change", (event) => {
            this.applyPreference(() => {
                this.dailyReminder = {...this.dailyReminder, enabled: (event.currentTarget as HTMLInputElement).checked};
            });
            syncPriorityReminderAnnouncementFor(this as unknown as ReminderDeliveryHost);
            this.render();
        });
        root.querySelector<HTMLButtonElement>("[data-action='save-reminder-slots']")?.addEventListener("click", (event) => {
            const button = event.currentTarget as HTMLButtonElement;
            runSettingsAction(button, async () => {
                const input = root.querySelector<HTMLInputElement>("[data-setting-reminder-slots]");
                const submitted = input?.value || "";
                const slots = normalizeDailyReminderSlots((input?.value || "").split(/[,，、;；\s]+/).filter(Boolean));
                const previous = this.dailyReminder;
                this.dailyReminder = {...this.dailyReminder, slots};
                try {
                    await this.persistViewPreferences();
                } catch {
                    this.dailyReminder = previous;
                    throw new Error(t("msg.prefSaveFail"));
                }
	                if (input?.value === submitted) settingsDrafts.delete("data-setting-reminder-slots");
	                showMessage(t("msg.reminderSlotsSaved", {n: slots.length}));
	                this.render();
	            });
	        });
	        /* T-1752：提醒方案推荐一键填入草案（由用户点击保存生效，不私自静默改配置） */
	        root.querySelectorAll<HTMLButtonElement>("[data-action='apply-reminder-preset']").forEach((btn) => {
	            btn.addEventListener("click", () => {
	                const presetSlots = btn.dataset.presetSlots ?? "";
	                const input = root.querySelector<HTMLInputElement>("[data-setting-reminder-slots]");
	                if (input) {
	                    input.value = presetSlots;
	                    input.dispatchEvent(new Event("input", {bubbles: true}));
	                    input.focus();
	                    showMessage(t("msg.reminderPresetApplied"));
	                }
	            });
	        });
	        /* T-1662：恢复今日已静音的每日提醒调度 */
        root.querySelector<HTMLElement>("[data-action='unmute-daily-reminder']")?.addEventListener("click", (event) => {
            const button = event.currentTarget as HTMLElement;
            runSettingsAction(button, () => unmuteDailyReminderTodayFor(this as unknown as ReminderDeliveryHost));
        });
        /* T-1495 事项提前提醒「仅一次」：开关即存即生效（默认关 = 原逐日提醒）。 */
        root.querySelector<HTMLInputElement>("[data-setting-occasion-once]")?.addEventListener("change", (event) => {
            this.applyPreference(() => {
                this.occasionRemindOnce = (event.currentTarget as HTMLInputElement).checked;
            });
            this.render();
        });
        root.querySelector<HTMLInputElement>("[data-setting-occasion-federation]")?.addEventListener("change", (event) => {
            const checked = (event.currentTarget as HTMLInputElement).checked;
            this.applyPreference(() => {
                this.occasionFederationEnabled = checked;
            });
            if (checked) {
                this.taskHorizonLastRefreshAt = 0;
                void this.refreshOccasionsAndTaskHorizonBridge();
            } else {
                this.federatedOccasions = [];
            }
            this.render();
        });
        root.querySelector<HTMLInputElement>("[data-setting-occasion-book-mirror]")?.addEventListener("change", (event) => {
            const checked = (event.currentTarget as HTMLInputElement).checked;
            this.applyPreference(() => {
                this.occasionBookMirror = checked;
                this.occasionBookMirrorExplicit = true;
            });
            if (checked) {
                void this.syncAllOccasionsToBook(false);
            }
            this.render();
        });
        root.querySelector<HTMLInputElement>("[data-setting-taskhorizon-today]")?.addEventListener("change", (event) => {
            const checked = (event.currentTarget as HTMLInputElement).checked;
            this.applyPreference(() => {
                this.taskHorizonTodayMixed = checked;
            });
            if (checked) {
                this.taskHorizonLastRefreshAt = 0;
                void this.refreshOccasionsAndTaskHorizonBridge();
            } else {
                this.taskHorizonTodayTasks = [];
            }
            this.render();
        });
        root.querySelector<HTMLElement>("[data-action='manage-streak-freeze']")?.addEventListener("click", () => {
            this.openStreakFreezeDialog();
        });
        root.querySelector<HTMLSelectElement>("[data-setting-focus-timer]")?.addEventListener("change", (event) => {
            const value = (event.currentTarget as HTMLSelectElement).value;
            if (value === "builtin" || value === "docktomato") {
                this.applyPreference(() => {
                    this.focusTimerProvider = value;
                });
            }
        });
        root.querySelector<HTMLElement>("[data-action='use-builtin-focus']")?.addEventListener("click", () => {
            this.applyPreference(() => {
                this.focusTimerProvider = "builtin";
            }, () => showMessage(t("set.tomatoFallbackSaved")));
            this.render();
        });
        /* T-1884 打卡实时追加至日记 LifeLog（T-1991 起默认开；显式选择以 choice 持久化）。 */
        root.querySelector<HTMLInputElement>("[data-setting='lifelog-journal']")?.addEventListener("change", (event) => {
            const target = event.currentTarget as HTMLInputElement;
            this.applyPreference(() => {
                this.lifelogJournal.enabled = target.checked;
                this.lifelogJournal.choice = target.checked ? "on" : "off";
                const subRow = root.querySelector<HTMLElement>("[data-lifelog-journal-sub]");
                if (subRow) subRow.hidden = !target.checked;
            });
            this.render();
        });
        root.querySelector<HTMLInputElement>("[data-setting='lifelog-journal-skip']")?.addEventListener("change", (event) => {
            const target = event.currentTarget as HTMLInputElement;
            this.applyPreference(() => {
                this.lifelogJournal.includeSkip = target.checked;
            });
            this.render();
        });
        root.querySelector<HTMLInputElement>("[data-setting='lifelog-journal-header']")?.addEventListener("change", (event) => {
            const target = event.currentTarget as HTMLInputElement;
            this.applyPreference(() => {
                this.lifelogJournal.sectionHeader = target.value.trim().slice(0, 40);
            });
        });
        /* T-1352 日记集成：开关即存即生效；docId 保存时校验；未启用时写入入口禁用。 */
        /* T-1552：日记报告的启停开关退役——手动报告不需要门槛；
           diaryReport.enabled 字段仅为兼容保留，读写路径都不再消费。 */
        /* T-1547：来源卡「查看记录」与思播宿主探测——探测仅跑真实特征检测并如实反馈，
             不产生任何状态写路径（监听型思阅无可靠探测面，不伪造按钮）。 */
        root.querySelectorAll<HTMLElement>("[data-review-records-for]").forEach((button) => button.addEventListener("click", () => {
            this.openReviewRecordsForSource(button.dataset.reviewRecordsFor || "", root);
        }));
        /* T-1995 傻瓜式联动：绑定完成后下拉收起为一行「已关联」，点「更改」才展开。 */
        root.querySelectorAll<HTMLElement>("[data-action='reveal-binding']").forEach((button) => button.addEventListener("click", () => {
            const source = button.dataset.revealBinding || "";
            const line = root.querySelector<HTMLElement>(`[data-source-bound-line="${CSS.escape(source)}"]`);
            const row = root.querySelector<HTMLElement>(`[data-binding-row="${CSS.escape(source)}"]`);
            if (line) line.hidden = true;
            if (row) {
                row.hidden = false;
                row.querySelector<HTMLSelectElement>("select")?.focus();
            }
        }));
        /* T-1562 总览直达：入口按钮复用既有分组导航（点击 nav 按钮继承滚动/aria 机制）；
           新建项目走编辑器。问题项的「去配置」复用 data-goto-binding 既有绑定。 */
        root.querySelectorAll<HTMLElement>("[data-overview-jump]").forEach((button) => button.addEventListener("click", () => {
            const group = button.dataset.overviewJump || "";
            root.querySelector<HTMLButtonElement>(`[data-settings-nav="${group}"]`)?.click();
        }));
        root.querySelector<HTMLElement>("[data-action='sync-today-lifelog']")?.addEventListener("click", () => {
            runSettingsAction(root.querySelector<HTMLElement>("[data-action='sync-today-lifelog']")!, async () => {
                await this.syncTodayCheckinsToLifelogJournal();
            });
        });
        root.querySelector<HTMLElement>("[data-overview-new-item]")?.addEventListener("click", () => {
            this.showEditor(undefined, undefined, root);
        });
        /* T-1996 智能生态联动：一键打通全部已检测插件（番茄钟、思阅、思播、日记LifeLog、健康收件箱） */
        root.querySelector<HTMLElement>("[data-action='auto-enable-all-integrations']")?.addEventListener("click", (event) => {
            const btn = event.currentTarget as HTMLElement;
            runSettingsAction(btn, async () => {
                const tomatoDiagnostics = inspectDockTomatoProvider();
                if (tomatoDiagnostics.state !== "missing") {
                    this.focusTimerProvider = "docktomato";
                }
                await this.quickCreateAndBindIntegrationItem("sireader", root);
                await this.quickCreateAndBindIntegrationItem("siplayer", root);
                this.lifelogJournal.enabled = true;
                this.lifelogJournal.choice = "on";
                if (!this.healthInbox.metricBindings.length) {
                    await this.quickCreateAndBindIntegrationItem("health", root);
                }
                await this.persistViewPreferences();
                showMessage(t("set.autoEnableAllDone"));
                this.render(root);
            });
        });
        root.querySelector<HTMLElement>("[data-action='probe-siplayer']")?.addEventListener("click", () => {
            const found = typeof window !== "undefined" && detectSiplayerController(window);
            showMessage(t(found ? "msg.siplayerProbeFound" : "msg.siplayerProbeMissing"));
            this.render(root);
        });
        root.querySelector<HTMLElement>("[data-action='quick-create-sireader']")?.addEventListener("click", () => {
            void this.quickCreateAndBindIntegrationItem("sireader", root);
        });
        root.querySelector<HTMLElement>("[data-action='quick-create-siplayer']")?.addEventListener("click", () => {
            void this.quickCreateAndBindIntegrationItem("siplayer", root);
        });
        root.querySelector<HTMLElement>("[data-action='quick-create-weread']")?.addEventListener("click", () => {
            void this.quickCreateAndBindIntegrationItem("weread", root);
        });
        root.querySelector<HTMLElement>("[data-action='quick-create-health']")?.addEventListener("click", () => {
            void this.quickCreateAndBindIntegrationItem("health", root);
        });
        root.querySelector<HTMLElement>("[data-action='quick-create-notequery']")?.addEventListener("click", () => {
            void this.quickCreateAndBindIntegrationItem("notequery", root);
        });
        /* T-1548：输出内容预览——零写入生成将追加的 Markdown 并就地展开；取消/重渲染即收起。 */
        root.querySelectorAll<HTMLElement>("[data-output-preview-generate]").forEach((button) => button.addEventListener("click", () => {
            const channel = button.dataset.outputPreviewGenerate as "diary" | "summary" | "lifelog";
            const markdown = this.previewOutputMarkdown(channel);
            const body = root.querySelector<HTMLElement>(`[data-output-preview-body="${channel}"]`);
            const container = root.querySelector<HTMLElement>(`[data-output-preview="${channel}"]`);
            if (!body || !container) return;
            body.textContent = markdown ?? "";
            if (container instanceof HTMLDetailsElement) container.open = Boolean(markdown);
        }));
        const bindVerifiedDocumentSave = (action: string, attribute: string, getId: () => string, setId: (id: string) => void, success: string, afterSave?: () => void, confirmKeys?: {pointKey: string; scopeKey: string}) => {
            root.querySelector<HTMLButtonElement>(`[data-action='${action}']`)?.addEventListener("click", async event => {
                const button = event.currentTarget as HTMLButtonElement;
                const input = root.querySelector<HTMLInputElement>(`[${attribute}]`);
                if (!input || button.disabled) return;
                const submitted = input.value.trim();
                button.disabled = true;
                input.disabled = true;
                button.setAttribute("aria-busy", "true");
                settingsFeedback(t("bind.checking"));
                try {
                    const target = await this.validateBindingTarget("doc", submitted);
                    if (!button.isConnected || !settingsRootOpen() || this.disposed || this.disposing || input.value.trim() !== submitted) return;
                    const previous = getId();
                    /* T-1558：换绑（旧目标非空且变化）先确认——列旧/新目标、读写范围与保留说明；
                       取消零写入，表单草稿保留。首次绑定不确认；清除走独立 data-target-clear 动作。 */
                    if (confirmKeys && previous && previous !== target.id
                        && !await openConfirmDialog({ title: t(confirmKeys.pointKey), message: t("set.rebindConfirm", {point: t(confirmKeys.pointKey), old: previous, new: target.id, scope: t(confirmKeys.scopeKey)}) })) return;
                    if (!button.isConnected || !settingsRootOpen() || this.disposed || this.disposing) return;
                    setId(target.id);
                    try { await this.persistViewPreferences(); }
                    catch { if (getId() === target.id) setId(previous); throw new Error(t("msg.prefSaveFail")); }
                    if (input.value.trim() === submitted) settingsDrafts.delete(attribute);
                    afterSave?.();
                    if (button.isConnected && settingsRootOpen()) { settingsFeedback(t(success)); showMessage(t(success)); this.render(); }
                } catch (error) {
                    if (button.isConnected) settingsFeedback(safeUserErrorDetail(error));
                } finally {
                    button.disabled = false;
                    input.disabled = false;
                    button.removeAttribute("aria-busy");
                }
            });
        };
        bindVerifiedDocumentSave("save-diary-doc", "data-diary-doc", () => this.diaryReport.docId,
            docId => { this.diaryReport = {...this.diaryReport, docId}; }, "msg.diaryDocSaved", undefined, {pointKey: "set.diaryTitle", scopeKey: "set.diaryDocHint"});
        root.querySelector<HTMLInputElement>("[data-summary-toggle]")?.addEventListener("change", (event) => {
            const checked = (event.currentTarget as HTMLInputElement).checked;
            /* T-1995 零配置目标：开启摘要驻留不再强制先绑定文档 —— 未绑定时写入自动落到今日日记。 */
            this.applyPreference(() => {
                this.summaryResident = {...this.summaryResident, enabled: checked};
            });
            this.render();
        });
        bindVerifiedDocumentSave("save-summary-doc", "data-summary-doc", () => this.summaryResident.docId,
            docId => { this.summaryResident = {...this.summaryResident, docId}; }, "msg.summaryDocSaved", undefined, {pointKey: "set.summaryTitle", scopeKey: "set.summaryDocHint"});
        /* T-1557/T-1558：文档目标卡动作——重新选择（聚焦输入）、重新检查（validateBindingTarget
           同源只读检查并回写会话缓存）、清除（确认后清空，persist 失败回滚）。打开复用
           data-open-binding 既有绑定；摘要水合在 bind 尾部异步补一次查询并就地更新标签。 */
        const targetCardPoints: Array<{point: "diary" | "summary" | "health"; attribute: string; getId: () => string; setId: (id: string) => void; titleKey: string}> = [
            {point: "diary", attribute: "data-diary-doc", getId: () => this.diaryReport.docId, setId: docId => { this.diaryReport = {...this.diaryReport, docId}; }, titleKey: "set.diaryTitle"},
            {point: "summary", attribute: "data-summary-doc", getId: () => this.summaryResident.docId, setId: docId => { this.summaryResident = {...this.summaryResident, docId}; }, titleKey: "set.summaryTitle"},
            {point: "health", attribute: "data-health-doc", getId: () => this.healthInbox.docId, setId: docId => { this.healthInbox = {...this.healthInbox, docId}; }, titleKey: "set.healthTitle"},
        ];
        for (const card of targetCardPoints) {
            root.querySelector<HTMLButtonElement>(`[data-target-edit="${card.point}"]`)?.addEventListener("click", () => {
                root.querySelector<HTMLElement>(`[${card.attribute}]`)?.focus();
            });
            root.querySelector<HTMLButtonElement>(`[data-target-recheck="${card.point}"]`)?.addEventListener("click", async event => {
                const button = event.currentTarget as HTMLButtonElement;
                const docId = card.getId();
                if (!docId || button.disabled) return;
                button.disabled = true;
                button.setAttribute("aria-busy", "true");
                settingsFeedback(t("bind.checking"));
                try {
                    const target = await this.validateBindingTarget("doc", docId);
                    if (!button.isConnected || !settingsRootOpen() || this.disposed || this.disposing) return;
                    settings.targetSummaries.set(docId, {name: target.name, hpath: target.hpath});
                    const label = bindingTargetLabel(docId, settings.targetSummaries.get(docId) ?? undefined);
                    const labelNode = root.querySelector<HTMLElement>(`[data-target-summary="${card.point}"] [data-target-summary-label]`);
                    if (labelNode) { labelNode.textContent = label; labelNode.title = label; }
                    settingsFeedback(t("bind.statusOk"));
                } catch (error) {
                    if (button.isConnected && settingsRootOpen()) settingsFeedback(safeUserErrorDetail(error));
                } finally {
                    button.disabled = false;
                    button.removeAttribute("aria-busy");
                }
            });
            root.querySelector<HTMLButtonElement>(`[data-target-clear="${card.point}"]`)?.addEventListener("click", async event => {
                const button = event.currentTarget as HTMLButtonElement;
                const docId = card.getId();
                if (!docId || button.disabled) return;
                button.disabled = true;
                button.setAttribute("aria-busy", "true");
                if (!await openConfirmDialog({ title: t(card.titleKey), message: t("set.targetClearConfirm", {point: t(card.titleKey)}), danger: true })) {
                    if (button.isConnected) { button.disabled = false; button.removeAttribute("aria-busy"); }
                    return;
                }
                if (!button.isConnected || !settingsRootOpen() || this.disposed || this.disposing) return;
                const previous = docId;
                try {
                    card.setId("");
                    try { await this.persistViewPreferences(); }
                    catch { card.setId(previous); throw new Error(t("msg.prefSaveFail")); }
                    settings.targetSummaries.delete(previous);
                    if (button.isConnected && settingsRootOpen()) { settingsFeedback(t("set.targetCleared")); showMessage(t("set.targetCleared")); this.render(root); }
                } catch (error) {
                    if (button.isConnected) settingsFeedback(safeUserErrorDetail(error));
                } finally { button.disabled = false; button.removeAttribute("aria-busy"); }
            });
        }
        void (async () => {
            const docIds = [...new Set(targetCardPoints.map(card => card.getId()).filter(Boolean))].filter(id => !settings.targetSummaries.has(id));
            if (!docIds.length) return;
            try {
                const blocks = await this.readBindingBlocks(docIds);
                for (const id of docIds) {
                    const block = blocks.find(candidate => candidate.id === id);
                    settings.targetSummaries.set(id, block ? {name: block.type === "d" ? block.content : undefined, hpath: block.hpath} : null);
                }
            } catch {
                for (const id of docIds) settings.targetSummaries.set(id, null);
            }
            if (this.disposed || this.disposing || !root.isConnected) return;
            for (const card of targetCardPoints) {
                const docId = card.getId();
                if (!docId) continue;
                const label = bindingTargetLabel(docId, settings.targetSummaries.get(docId) ?? undefined);
                const labelNode = root.querySelector<HTMLElement>(`[data-target-summary="${card.point}"] [data-target-summary-label]`);
                if (labelNode) { labelNode.textContent = label; labelNode.title = label; }
            }
        })();
        root.querySelector<HTMLElement>("[data-action='write-summary-now']")?.addEventListener("click", (event) => {
            runSettingsAction(event.currentTarget as HTMLElement, () => this.writeSummaryResidentNow());
        });
        root.querySelector<HTMLButtonElement>("[data-action='save-journal-custom']")?.addEventListener("click", async (event) => {
            /* T-1465：自建问卷模板文本——解析 fail-closed，保存后编辑器绑定下拉立即可见。 */
            const input = root.querySelector<HTMLTextAreaElement>("[data-journal-custom]");
            const button = event.currentTarget as HTMLButtonElement;
            if (button.disabled) return;
            const submitted = input?.value ?? "";
            button.disabled = true;
            button.setAttribute("aria-busy", "true");
            try {
                if (await this.saveJournalCustomTemplates(submitted)) {
                    if (input?.value === submitted) settingsDrafts.delete("data-journal-custom");
                    settingsFeedback(t("journal.customSaved", {n: this.journalCustomTemplates.length}));
                }
            } finally { button.disabled = false; button.removeAttribute("aria-busy"); }
        });
        root.querySelector<HTMLButtonElement>("[data-action='save-journal-target']")?.addEventListener("click", async (event) => {
            const button = event.currentTarget as HTMLButtonElement;
            if (button.disabled) return;
            const mode = root.querySelector<HTMLSelectElement>("[data-journal-mode]");
            const notebook = root.querySelector<HTMLSelectElement>("[data-journal-notebook-id]");
            const doc = root.querySelector<HTMLInputElement>("[data-journal-target-doc]");
            if (!mode || !notebook || !doc) return;
            const integration: JournalIntegration = {mode: mode.value === "doc" ? "doc" : "daily", notebookId: notebook.value.trim(), docId: doc.value.trim()};
            button.disabled = true;
            button.setAttribute("aria-busy", "true");
            [mode, notebook, doc].forEach(field => { field.disabled = true; });
            settingsFeedback(t("bind.checking"));
            try {
                await this.saveJournalIntegration(integration, () => !this.disposed && !this.disposing && root.isConnected);
                for (const attribute of ["data-journal-mode", "data-journal-notebook-id", "data-journal-target-doc"]) settingsDrafts.delete(attribute);
                if (!this.disposed && !this.disposing && root.isConnected) { showMessage(t("msg.diaryDocSaved")); this.render(); }
            } catch (error) {
                if (button.isConnected) settingsFeedback(safeUserErrorDetail(error));
            } finally {
                button.disabled = false;
                button.removeAttribute("aria-busy");
                [mode, notebook, doc].forEach(field => { field.disabled = false; });
            }
        });
        /* T-1470 笔记联动总览：批量体检（SQL IN 一次校验全部文档/块目标 + lsNotebooks 校验笔记本）。 */
        root.querySelector<HTMLButtonElement>("[data-action='check-note-bindings']")?.addEventListener("click", (event) => {
            const button = event.currentTarget as HTMLButtonElement;
            if (button.disabled) return;
            button.disabled = true;
            button.setAttribute("aria-busy", "true");
            button.textContent = t("bind.checking");
            const rows = collectNoteBindings({
                diaryReport: this.diaryReport, summaryResident: this.summaryResident,
                healthInbox: this.healthInbox, noteQuery: this.noteQuery, journalIntegration: this.journalIntegrationPref,
                journalEnabled: this.store.items.some((entry) => !entry.archived && Boolean(entry.journal?.templateId)),
                yeguifIntegration: this.yeguifIntegration,
                anchoredItems: this.store.items.filter((entry) => entry.noteAnchor?.blockId).map((entry) => ({id: entry.id, name: entry.name, blockId: entry.noteAnchor!.blockId, archived: entry.archived})),
            });
            const {docIds, notebookIds} = groupBindingTargets(rows);
            void (async () => {
                let found: Set<string> | null = new Set();
                let validNotebooks: Set<string> | null = new Set();
                const metadata = new Map<string, {name?: string; hpath?: string}>();
                if (docIds.length) {
                    try {
                        const blocks = await this.readBindingBlocks(docIds);
                        found = new Set(blocks.map(block => block.id));
                        for (const block of blocks) metadata.set(block.id, {name: block.type === "d" ? block.content : undefined, hpath: block.hpath});
                    } catch { found = null; }
                }
                if (notebookIds.length) {
                    try {
                        const notebooks = await this.readBindingNotebooks();
                        validNotebooks = new Set(notebooks.filter(book => !book.closed).map(book => book.id));
                        for (const book of notebooks) metadata.set(book.id, {name: book.name});
                    } catch { validNotebooks = null; }
                }
                if (!button.isConnected || this.disposed || this.disposing) return;
                const health = mergeBindingHealth(rows, found, validNotebooks);
                root.querySelectorAll<HTMLElement>("[data-binding-row]").forEach((rowNode) => {
                    const binding = rows.find(row => row.key === rowNode.dataset.bindingRow);
                    const targetNode = rowNode.querySelector<HTMLElement>("[data-binding-target-label]");
                    if (binding && targetNode) {
                        targetNode.textContent = bindingTargetLabel(binding.targetId, metadata.get(binding.targetId));
                        targetNode.title = targetNode.textContent;
                    }
                    const statusNode = rowNode.querySelector<HTMLElement>("[data-binding-status]");
                    if (!statusNode) return;
                    const status = health[rowNode.dataset.bindingRow || ""] || "unchecked";
                    statusNode.textContent = t(status === "ok" ? "bind.statusOk" : status === "missing" ? "bind.statusMissing" : status === "error" ? "bind.statusError" : "bind.statusUnknown");
                    /* T-1559：失效原因随桶显示（title 提示修复路径），恢复后重新检查即更新。 */
                    statusNode.title = status === "missing" ? t("bind.reasonMissing") : status === "error" ? t("bind.reasonError") : "";
                    statusNode.classList.toggle("is-ok", status === "ok");
                    statusNode.classList.toggle("is-missing", status === "missing");
                    statusNode.setAttribute("role", "status");
                });
                /* T-1559：记录本次检查时间并就地回填（会话态，重渲染由 ctx 带出）。 */
                settings.lastBindingCheckAt = new Date().toISOString();
                const checkTimeNode = root.querySelector<HTMLElement>("[data-last-binding-check]");
                if (checkTimeNode) {
                    checkTimeNode.textContent = t("bind.lastCheck", {time: formatHistoryDate(settings.lastBindingCheckAt)});
                }
            })().finally(() => {
                button.disabled = false;
                button.removeAttribute("aria-busy");
                button.textContent = t("bind.checkAll");
            });
        });
        root.querySelectorAll<HTMLElement>("[data-open-binding]").forEach((button) => button.addEventListener("click", () => {
            void this.openBindingTarget(button.dataset.openBinding || "");
        }));
        root.querySelectorAll<HTMLElement>("[data-edit-binding]").forEach((button) => button.addEventListener("click", () => {
            const item = this.store.items.find((entry) => entry.id === button.dataset.editBinding);
            if (item) this.showEditor(item, undefined, root);
        }));
        root.querySelectorAll<HTMLElement>("[data-goto-binding]").forEach((button) => button.addEventListener("click", () => {
            const selector = button.dataset.gotoBinding || "";
            if (!selector) return;
            const input = root.querySelector<HTMLElement>(selector);
            if (!input) {
                showMessage(t("bind.targetMissing"));
                return;
            }
            for (let parent = input.parentElement; parent; parent = parent.parentElement) {
                if (parent instanceof HTMLDetailsElement) parent.open = true;
            }
            input.scrollIntoView({block: "center"});
            input.focus({preventScroll: true});
        }));
        /* T-1559：集中体检就地停用——确认后停用对应自动联动；摄取源沿用断连纪律
           （既有事件与文档保留，planSourceDisconnect 汇总保留量），persist 失败回滚。 */
        const disableBindingFeature = (key: string): {disable: () => void; undo: () => void; source?: string; name: string} | undefined => {
            switch (key) {
                case "summary-resident": {
                    const previous = this.summaryResident;
                    return {disable: () => { this.summaryResident = {...this.summaryResident, enabled: false}; }, undo: () => { this.summaryResident = previous; }, name: t("bind.feature.summaryResident")};
                }
                case "health-inbox": {
                    const previous = this.healthInbox;
                    return {disable: () => { this.healthInbox = {...this.healthInbox, enabled: false}; }, undo: () => { this.healthInbox = previous; }, source: "health", name: t("bind.feature.healthInbox")};
                }
                case "note-query": {
                    const previous = this.noteQuery;
                    return {disable: () => { this.noteQuery = {...this.noteQuery, enabled: false}; }, undo: () => { this.noteQuery = previous; }, source: "notequery", name: t("bind.feature.noteQuery")};
                }
                case "yeguif-lifelog": {
                    const previous = this.yeguifIntegration;
                    return {disable: () => { this.yeguifIntegration = {...this.yeguifIntegration, enabled: false}; }, undo: () => { this.yeguifIntegration = previous; }, source: "yeguif", name: t("bind.feature.yeguif")};
                }
                default: return undefined;
            }
        };
        root.querySelectorAll<HTMLElement>("[data-disable-binding]").forEach((button) => button.addEventListener("click", async () => {
            const btn = button as HTMLButtonElement;
            const feature = disableBindingFeature(button.dataset.disableBinding || "");
            if (!feature || btn.disabled || button.getAttribute("aria-busy") === "true") return;
            btn.disabled = true;
            button.setAttribute("aria-busy", "true");
            const ok = await openConfirmDialog({ title: feature.name, message: t("bind.disableConfirm", {feature: feature.name}), danger: true });
            if (!ok || !button.isConnected || !settingsRootOpen() || this.disposed || this.disposing) {
                if (button.isConnected) { btn.disabled = false; button.removeAttribute("aria-busy"); }
                return;
            }
            feature.disable();
            void this.persistViewPreferences().then(() => {
                if (feature.source) {
                    const disconnectPlan = planSourceDisconnect(feature.source, this.store.events);
                    if (disconnectPlan.retainedEvents) showMessage(t("msg.sourceDisconnectRetained", {source: feature.name, events: disconnectPlan.retainedEvents, identities: disconnectPlan.retainedIdentities}), 3200);
                }
                if (button.isConnected) this.render();
            }).catch(() => {
                feature.undo();
                if (button.isConnected) showMessage(t("msg.prefSaveFail"));
            }).finally(() => {
                if (button.isConnected) { btn.disabled = false; button.removeAttribute("aria-busy"); }
            });
        }));
        root.querySelector<HTMLInputElement>("[data-sireader-toggle]")?.addEventListener("change", (event) => {
            const checked = (event.currentTarget as HTMLInputElement).checked;
            if (checked && (!this.sireaderIntegration.itemId || !getActiveItemById(this.store, this.sireaderIntegration.itemId))) {
                showMessage(t("msg.sireaderNeedItem"));
                this.render();
                return;
            }
            if (checked && !this.hasMinuteTarget(this.sireaderIntegration.itemId)) {
                showMessage(t("msg.sireaderNeedMinuteItem"));
                this.render();
                return;
            }
            this.applyPreference(() => {
                this.sireaderIntegration = {...this.sireaderIntegration, enabled: checked};
            });
            if (!checked) {
                this.resetSireaderTracker();
                /* T-1430 · R-A10：断开只停止采集，已落盘事件与幂等身份全部保留。 */
                const disconnectPlan = planSourceDisconnect("sireader", this.store.events);
                if (disconnectPlan.retainedEvents) showMessage(t("msg.sourceDisconnectRetained", {source: "思阅", events: disconnectPlan.retainedEvents, identities: disconnectPlan.retainedIdentities}), 3200);
            }
            this.render();
        });
        root.querySelector<HTMLSelectElement>("[data-sireader-item]")?.addEventListener("change", (event) => {
            const itemId = (event.currentTarget as HTMLSelectElement).value;
            if (itemId !== this.sireaderIntegration.itemId) this.resetSireaderTracker();
            this.applyPreference(() => {
                this.sireaderIntegration = {...this.sireaderIntegration, itemId, enabled: itemId && getActiveItemById(this.store, itemId) && this.hasMinuteTarget(itemId) ? this.sireaderIntegration.enabled : false};
            });
            this.render();
        });
        root.querySelector<HTMLInputElement>("[data-siplayer-toggle]")?.addEventListener("change", (event) => {
            const checked = (event.currentTarget as HTMLInputElement).checked;
            if (checked && (!this.siplayerIntegration.itemId || !getActiveItemById(this.store, this.siplayerIntegration.itemId))) {
                showMessage(t("msg.siplayerNeedItem"));
                this.render();
                return;
            }
            if (checked && !this.hasMinuteTarget(this.siplayerIntegration.itemId)) {
                showMessage(t("msg.siplayerNeedMinuteItem"));
                this.render();
                return;
            }
            this.applyPreference(() => {
                this.siplayerIntegration = {...this.siplayerIntegration, enabled: checked};
            });
            if (!checked) {
                this.resetSiplayerTracker();
                /* T-1430 · R-A10：断开只停止采集，已落盘事件与幂等身份全部保留。 */
                const disconnectPlan = planSourceDisconnect("siplayer", this.store.events);
                if (disconnectPlan.retainedEvents) showMessage(t("msg.sourceDisconnectRetained", {source: "思播", events: disconnectPlan.retainedEvents, identities: disconnectPlan.retainedIdentities}), 3200);
            }
            this.render();
        });
        root.querySelector<HTMLSelectElement>("[data-siplayer-item]")?.addEventListener("change", (event) => {
            const itemId = (event.currentTarget as HTMLSelectElement).value;
            if (itemId !== this.siplayerIntegration.itemId) this.resetSiplayerTracker();
            this.applyPreference(() => {
                this.siplayerIntegration = {...this.siplayerIntegration, itemId, enabled: itemId && getActiveItemById(this.store, itemId) && this.hasMinuteTarget(itemId) ? this.siplayerIntegration.enabled : false};
            });
            this.render();
        });
        root.querySelector<HTMLInputElement>("[data-health-toggle]")?.addEventListener("change", (event) => {
            const checked = (event.currentTarget as HTMLInputElement).checked;
            if (checked && !this.healthInbox.docId) {
                showMessage(t("msg.healthNeedDoc"));
                this.render();
                return;
            }
            if (checked && !this.healthInbox.metricBindings.length) {
                showMessage(t("msg.healthNeedMapping"));
                this.render();
                return;
            }
            if (checked && this.healthInbox.metricBindings.some((binding) => !getActiveItemById(this.store, binding.itemId))) {
                showMessage(t("msg.healthMappingUnavailable"));
                this.render();
                return;
            }
            if (checked && this.healthInbox.metricBindings.some((binding) => !this.hasHealthTarget(binding.itemId, binding.metric))) {
                showMessage(t("msg.healthItemUnitInvalid"));
                this.render();
                return;
            }
            this.applyPreference(() => {
                this.healthGeneration += 1;
                this.healthInbox = {...this.healthInbox, enabled: checked};
            });
            if (!checked) {
                /* T-1430 · R-A10：断开只停止采集，已落盘事件与幂等身份全部保留。 */
                const disconnectPlan = planSourceDisconnect("health", this.store.events);
                if (disconnectPlan.retainedEvents) showMessage(t("msg.sourceDisconnectRetained", {source: "健康", events: disconnectPlan.retainedEvents, identities: disconnectPlan.retainedIdentities}), 3200);
            }
            this.render();
        });
        bindVerifiedDocumentSave("save-health-doc", "data-health-doc", () => this.healthInbox.docId,
            docId => { this.healthGeneration += 1; this.healthInbox = {...this.healthInbox, docId}; }, "msg.healthDocSaved",
            () => { if (this.healthInbox.enabled) void this.ingestHealthInbox(); }, {pointKey: "set.healthTitle", scopeKey: "set.healthDocHint"});
        /* T-1486：指标→项目映射行（动态列表）。任何行变更后从 DOM 重读并归一化持久化；
            空行/重复行由 normalize 静默丢弃，单元不匹配沿用既有纪律：强制停用并提示。 */
        const applyHealthBindingsFromDom = (bindingsRoot: HTMLElement) => {
            const rows = Array.from(bindingsRoot.querySelectorAll<HTMLElement>("[data-health-binding]")).map((row) => ({
                metric: (row.querySelector<HTMLSelectElement>("[data-health-binding-metric]")?.value || "steps") as HealthInboxMetric,
                itemId: row.querySelector<HTMLSelectElement>("[data-health-binding-item]")?.value || "",
            }));
            this.applyPreference(() => {
                this.healthGeneration += 1;
                const wasEnabled = this.healthInbox.enabled;
                const unitInvalid = rows.some((row) => Boolean(row.itemId) && !this.hasHealthTarget(row.itemId, row.metric));
                const targetsMissing = rows.some((row) => Boolean(row.itemId) && !getActiveItemById(this.store, row.itemId));
                const next = normalizeHealthInboxPreference({...this.healthInbox, metricBindings: rows});
                this.healthInbox = unitInvalid || targetsMissing ? {...next, enabled: false} : next;
                if (wasEnabled && unitInvalid) showMessage(t("msg.healthItemUnitInvalid"));
            });
            if (this.healthInbox.enabled) void this.ingestHealthInbox();
            this.render();
        };
        root.querySelector("[data-action='add-health-binding']")?.addEventListener("click", () => {
            const bindingsRoot = root.querySelector<HTMLElement>("[data-health-bindings]");
            const template = root.querySelector<HTMLTemplateElement>("template[data-health-binding-template]");
            if (!bindingsRoot || !template) return;
            bindingsRoot.appendChild(template.content.cloneNode(true));
            bindProjectChoices(root);
        });
        root.querySelector("[data-health-bindings]")?.addEventListener("click", (event) => {
            const remove = event.target instanceof HTMLElement ? event.target.closest<HTMLElement>("[data-health-binding-remove]") : null;
            const bindingsRoot = root.querySelector<HTMLElement>("[data-health-bindings]");
            if (!remove || !bindingsRoot) return;
            remove.closest<HTMLElement>("[data-health-binding]")?.remove();
            applyHealthBindingsFromDom(bindingsRoot);
        });
        root.querySelector("[data-health-bindings]")?.addEventListener("change", (event) => {
            const select = event.target instanceof HTMLSelectElement ? event.target : null;
            const bindingsRoot = root.querySelector<HTMLElement>("[data-health-bindings]");
            if (!select || !select.matches("[data-health-binding-metric], [data-health-binding-item]") || !bindingsRoot) return;
            applyHealthBindingsFromDom(bindingsRoot);
        });
        /* T-1500：固定模板配置只在用户点击保存后生效；启用前要求目标与项目均存在。 */
        const readNoteQueryFromDom = (enabled = this.noteQuery.enabled): NoteQueryPreference => normalizeNoteQueryPreference({
            ...this.noteQuery,
            enabled,
            template: root.querySelector<HTMLSelectElement>("[data-note-query-template]")?.value ?? this.noteQuery.template,
            scope: root.querySelector<HTMLSelectElement>("[data-note-query-scope]")?.value ?? this.noteQuery.scope,
            targetId: root.querySelector<HTMLInputElement>("[data-note-query-target]")?.value ?? this.noteQuery.targetId,
            itemId: root.querySelector<HTMLSelectElement>("[data-note-query-item]")?.value ?? this.noteQuery.itemId,
            field: root.querySelector<HTMLInputElement>("[data-note-query-field]")?.value ?? this.noteQuery.field,
            value: root.querySelector<HTMLInputElement>("[data-note-query-value]")?.value ?? this.noteQuery.value,
            tag: root.querySelector<HTMLInputElement>("[data-note-query-tag]")?.value ?? this.noteQuery.tag,
        });
        root.querySelector<HTMLElement>("[data-action='save-note-query']")?.addEventListener("click", (event) => {
            runSettingsAction(event.currentTarget as HTMLElement, async () => {
                const next = readNoteQueryFromDom(this.noteQuery.enabled);
                if (!next.targetId || !next.itemId || !getActiveItemById(this.store, next.itemId)) {
                    showMessage(t("msg.noteQueryNeedConfig"));
                    return;
                }
                try {
                    await this.validateBindingTarget(next.scope === "document" ? "doc" : "notebook", next.targetId);
                } catch (error) {
                    showMessage(safeUserErrorDetail(error) || t("msg.noteQueryNeedConfig"));
                    return;
                }
                const previous = this.noteQuery;
                this.noteQueryGeneration += 1;
                this.noteQuery = next;
                try {
                    await this.persistViewPreferences();
                    showMessage(t("msg.noteQuerySaved"));
                    if (this.noteQuery.enabled) void this.ingestNoteQuery();
                    this.render();
                } catch {
                    this.noteQuery = previous;
                    throw new Error(t("msg.prefSaveFail"));
                }
            });
        });
        root.querySelector<HTMLInputElement>("[data-note-query-toggle]")?.addEventListener("change", (event) => {
            const checked = (event.currentTarget as HTMLInputElement).checked;
            const next = readNoteQueryFromDom(checked);
            if (checked && (!next.targetId || !next.itemId || !getActiveItemById(this.store, next.itemId))) {
                showMessage(t("msg.noteQueryNeedConfig"));
                this.render();
                return;
            }
            this.applyPreference(() => {
                this.noteQueryGeneration += 1;
                this.noteQuery = next;
            });
            if (!checked) {
                const disconnectPlan = planSourceDisconnect("notequery", this.store.events);
                if (disconnectPlan.retainedEvents) showMessage(t("msg.sourceDisconnectRetained", {source: "笔记推导", events: disconnectPlan.retainedEvents, identities: disconnectPlan.retainedIdentities}), 3200);
            }
            if (checked) void this.ingestNoteQuery();
            this.render();
        });
        root.querySelector<HTMLInputElement>("[data-weread-toggle]")?.addEventListener("change", (event) => {
            const checked = (event.currentTarget as HTMLInputElement).checked;
            const resolvedKey = resolveWereadApiKey(this.wereadIntegration.apiKey, this);
            if (checked && (!this.wereadIntegration.itemId || !getActiveItemById(this.store, this.wereadIntegration.itemId) || !isWereadApiKey(resolvedKey))) {
                showMessage(t("msg.wereadNeedConfig"));
                this.render();
                return;
            }
            if (checked && !this.hasMinuteTarget(this.wereadIntegration.itemId)) {
                showMessage(t("msg.wereadNeedMinuteItem"));
                this.render();
                return;
            }
            this.applyPreference(() => {
                this.wereadGeneration += 1;
                this.wereadIntegration = {...this.wereadIntegration, apiKey: resolvedKey, enabled: checked};
            });
            if (!checked) {
                /* T-1430 · R-A10：断开只停止采集，已落盘事件与幂等身份全部保留。 */
                const disconnectPlan = planSourceDisconnect("weread", this.store.events);
                if (disconnectPlan.retainedEvents) showMessage(t("msg.sourceDisconnectRetained", {source: "微信读书", events: disconnectPlan.retainedEvents, identities: disconnectPlan.retainedIdentities}), 3200);
            }
            this.render();
        });
        root.querySelector<HTMLSelectElement>("[data-weread-item]")?.addEventListener("change", (event) => {
            const itemId = (event.currentTarget as HTMLSelectElement).value;
            const resolvedKey = resolveWereadApiKey(this.wereadIntegration.apiKey, this);
            this.applyPreference(() => {
                this.wereadGeneration += 1;
                this.wereadIntegration = {...this.wereadIntegration, itemId, enabled: itemId && getActiveItemById(this.store, itemId) && this.hasMinuteTarget(itemId) && isWereadApiKey(resolvedKey) ? this.wereadIntegration.enabled : false};
            });
            this.render();
        });
        /* T-1736（D-372）：推荐草案逐项应用——按 target 分发到对应偏好字段，走用户
           显式 applyPreference 通道（建议≠启用）；绑定应用沿用分钟校验守卫。 */
        root.querySelectorAll<HTMLElement>("[data-rec-apply]").forEach((button) => button.addEventListener("click", () => {
            const target = button.dataset.recApply || "";
            const value = button.dataset.recValue || "";
            if (target === "wereadIntegration.itemId") {
                const resolvedKey = resolveWereadApiKey(this.wereadIntegration.apiKey, this);
                this.applyPreference(() => {
                    this.wereadIntegration = {...this.wereadIntegration, itemId: value, enabled: Boolean(value) && getActiveItemById(this.store, value) && this.hasMinuteTarget(value) && isWereadApiKey(resolvedKey) ? this.wereadIntegration.enabled : false};
                });
                this.render();
                return;
            }
            if (target === "wereadIntegration.thresholdMinutes") {
                const threshold = Math.max(1, Math.min(1440, Math.round(Number(value) || 30)));
                this.applyPreference(() => {
                    this.wereadIntegration = {...this.wereadIntegration, thresholdMinutes: threshold};
                });
                this.render();
            }
        }));
        root.querySelector<HTMLSelectElement>("[data-weread-finish-item]")?.addEventListener("change", (event) => {
            const finishItemId = (event.currentTarget as HTMLSelectElement).value;
            /* 完读绑定可选（空 = 关闭完读事件）；不影响时长联动与开关状态。 */
            this.applyPreference(() => {
                this.wereadGeneration += 1;
                this.wereadIntegration = {...this.wereadIntegration, finishItemId};
            });
            this.render();
        });
        root.querySelector<HTMLSelectElement>("[data-weread-notes-item]")?.addEventListener("change", (event) => {
            const notesItemId = (event.currentTarget as HTMLSelectElement).value;
            /* 划线计数绑定可选（空 = 关闭）；每日结算昨日完整数据，宁少记不多记。 */
            this.applyPreference(() => {
                this.wereadGeneration += 1;
                this.wereadIntegration = {...this.wereadIntegration, notesItemId};
            });
            this.render();
        });
        root.querySelector<HTMLElement>("[data-action='save-weread']")?.addEventListener("click", (event) => {
            runSettingsAction(event.currentTarget as HTMLElement, async () => {
                const thresholdInput = root.querySelector<HTMLInputElement>("[data-weread-threshold]");
                const keyInput = root.querySelector<HTMLInputElement>("[data-weread-key]");
                const submittedThreshold = thresholdInput?.value || "";
                const submittedKey = keyInput?.value || "";
                const thresholdMinutes = Math.max(1, Math.min(1440, Math.round(Number(thresholdInput?.value) || 30)));
                const apiKey = (keyInput?.value || "").trim();
                if (apiKey && !isWereadApiKey(apiKey)) {
                    showMessage(t("msg.wereadKeyInvalid"));
                    return;
                }
                /* Key 只在用户显式输入时更新（留空 = 保留已存 Key）；输入框永不回显 Key 本体，
                   通过 /api/setting/setSecrets 存入冻结槽位 lv_checkin_weread_api_key，绝不落明文。 */
                const previous = this.wereadIntegration;
                if (apiKey) {
                    const secretRes = await saveWereadSecretToHost(apiKey);
                    if (!secretRes.ok) {
                        throw new Error(t("msg.prefSaveFail"));
                    }
                }
                this.wereadGeneration += 1;
                this.wereadIntegration = {...this.wereadIntegration, thresholdMinutes, ...(apiKey ? {apiKey, hasApiKey: true} : {})};
                try {
                    await this.persistViewPreferences();
                    if (thresholdInput?.value === submittedThreshold) settingsDrafts.delete("data-weread-threshold");
                    if (keyInput?.value === submittedKey) settingsDrafts.delete("data-weread-key");
                    showMessage(t("msg.wereadSaved"));
                    this.render();
                } catch {
                    this.wereadIntegration = previous;
                    if (apiKey) {
                        void saveWereadSecretToHost(previous.apiKey || "");
                    }
                    throw new Error(t("msg.prefSaveFail"));
                }
            });
        });
        root.querySelector<HTMLElement>("[data-action='clear-weread-key']")?.addEventListener("click", async (event) => {
            const btn = event.currentTarget as HTMLButtonElement;
            const hasKey = Boolean(resolveWereadApiKey(this.wereadIntegration.apiKey, this) || this.wereadIntegration.hasApiKey);
            if (!hasKey || btn?.disabled) return;
            if (btn) btn.disabled = true;
            const ok = await openConfirmDialog({ title: t("common.confirm"), message: t("msg.wereadClearKeyConfirm"), danger: true });
            if (btn?.isConnected) btn.disabled = false;
            if (!ok || !settingsRootOpen()) return;
            this.applyPreference(() => {
                this.wereadGeneration += 1;
                this.wereadIntegration = {...this.wereadIntegration, apiKey: "", hasApiKey: false, enabled: false};
            }, () => {
                void saveWereadSecretToHost("");
                showMessage(t("msg.wereadClearKeyDone"));
            });
            this.render();
        });
        root.querySelector<HTMLElement>("[data-action='weread-pull']")?.addEventListener("click", (event) => {
            runSettingsAction(event.currentTarget as HTMLElement, () => this.pullWereadNow());
        });
        root.querySelector<HTMLInputElement>("[data-yeguif-toggle]")?.addEventListener("change", (event) => {
            const checked = (event.currentTarget as HTMLInputElement).checked;
            if (checked && !this.yeguifIntegration.notebookId) {
                showMessage(t("msg.yeguifNeedConfig"));
                this.render();
                return;
            }
            if (checked && !this.store.items.some((item) => !item.archived && this.hasMinuteTarget(item.id))) {
                showMessage(t("msg.yeguifNeedMinuteItem"));
                this.render();
                return;
            }
            this.applyPreference(() => {
                this.yeguifGeneration += 1;
                this.yeguifIntegration = {...this.yeguifIntegration, enabled: checked};
            });
            if (!checked) {
                /* T-1430 · R-A10：断开只停止采集，已落盘事件与幂等身份全部保留。 */
                const disconnectPlan = planSourceDisconnect("yeguif", this.store.events);
                if (disconnectPlan.retainedEvents) showMessage(t("msg.sourceDisconnectRetained", {source: "叶归 LifeLog", events: disconnectPlan.retainedEvents, identities: disconnectPlan.retainedIdentities}), 3200);
            }
            this.render();
        });
        if (root.querySelector("[data-yeguif-mappings]")) settingsMod.bindYeguifMappings(root, {
            mappings: this.yeguifIntegration.mappings || [],
            readMappings: () => this.yeguifIntegration.mappings || [],
            targets: this.store.items.map(item => ({id: item.id, name: item.name, available: !item.archived && this.hasMinuteTarget(item.id)})),
            save: async (mappings, baseline) => {
                if (JSON.stringify(this.yeguifIntegration.mappings || []) !== baseline) throw new Error(t("set.yeguifMappingChanged"));
                if (mappings.some(mapping => !getActiveItemById(this.store, mapping.itemId) || !this.hasMinuteTarget(mapping.itemId))) throw new Error(t("set.yeguifMappingTargetInvalid"));
                const previous = this.yeguifIntegration;
                this.yeguifGeneration += 1;
                this.yeguifIntegration = {...previous, mappings};
                try {
                    await this.persistViewPreferences();
                } catch {
                    this.yeguifIntegration = previous;
                    throw new Error(t("msg.prefSaveFail"));
                }
            },
        });
        /* T-1616 批次三：叶归笔记本选择器——首次聚焦拉取 lsNotebooks 一次（会话缓存），
           候选行渲染全部开放笔记本，搜索框客户端过滤；已存 ID 不在列表时自动停用并提示。 */
        let yeguifNbCache: Array<{id: string; name: string}> | undefined;
        const yeguifNbInput = root.querySelector<HTMLInputElement>("[data-choice-search=\"yeguif-nb\"]");
        const yeguifNbList = root.querySelector<HTMLElement>("[data-choice-list=\"yeguif-nb\"]");
        if (yeguifNbInput && yeguifNbList) {
            const renderNbRows = (rows: ReadonlyArray<{id: string; name: string}>) => {
                yeguifNbList.innerHTML = rows.length
                    ? rows.map((nb) => `<button type="button" role="option" class="lc-checkin__document-choice-option${nb.id === this.yeguifIntegration.notebookId ? " is-selected" : ""}" data-nb-id="${escapeHtml(nb.id)}"><strong>${escapeHtml(nb.name)}</strong><small>${escapeHtml(nb.id)}</small></button>`).join("")
                    : `<div class="lc-checkin__document-choice-option is-empty" role="status">${escapeHtml(t("set.documentChoiceEmpty"))}</div>`;
                yeguifNbList.hidden = false;
            };
            const fetchYeguifNotebooks = async (): Promise<boolean> => {
                if (yeguifNbCache) return true;
                try {
                    const response = await fetchSyncPost("/api/notebook/lsNotebooks", {}) as unknown as {code?: number; data?: {notebooks?: Array<{id?: string; name?: string; closed?: boolean}>}};
                    yeguifNbCache = response.code === 0 ? (response.data?.notebooks || []).filter((entry) => entry.id && !entry.closed).map((entry) => ({id: entry.id || "", name: entry.name || entry.id || ""})) : [];
                    return yeguifNbCache.length > 0;
                } catch { return false; }
            };
            const selectNotebook = (notebookId: string) => {
                this.applyPreference(() => {
                    this.yeguifGeneration += 1;
                    this.yeguifIntegration = {...this.yeguifIntegration, notebookId, enabled: Boolean(notebookId) && this.yeguifIntegration.enabled};
                });
                this.render();
            };
            const populateYeguifNb = () => {
                const savedId = this.yeguifIntegration.notebookId;
                if (!yeguifNbCache) return;
                const all = [...yeguifNbCache];
                if (savedId && !yeguifNbCache.some((nb) => nb.id === savedId)) {
                    all.push({id: savedId, name: `${savedId} · ${t("set.yeguifNotebookMissing")}`});
                    if (this.yeguifIntegration.enabled) {
                        this.applyPreference(() => {
                            this.yeguifGeneration += 1;
                            this.yeguifIntegration = {...this.yeguifIntegration, enabled: false};
                        });
                        showMessage(t("msg.yeguifNotebookMissing"));
                    }
                }
                renderNbRows(all);
            };
            yeguifNbInput.addEventListener("focus", async () => {
                if (yeguifNbCache) { renderNbRows(yeguifNbCache); return; }
                const ok = await fetchYeguifNotebooks();
                if (ok) populateYeguifNb();
            });
            yeguifNbInput.addEventListener("input", () => {
                if (!yeguifNbCache) return;
                const query = yeguifNbInput.value.trim().toLowerCase();
                const filtered = query ? yeguifNbCache.filter((nb) => nb.name.toLowerCase().includes(query) || nb.id.toLowerCase().includes(query)) : yeguifNbCache;
                renderNbRows(filtered);
            });
            yeguifNbList.addEventListener("click", (event) => {
                const option = (event.target as HTMLElement).closest<HTMLButtonElement>("[data-nb-id]");
                if (!option) return;
                selectNotebook(option.dataset.nbId || "");
                yeguifNbList.hidden = true;
            });
        }
        /* T-1616：统一文档选择器接线（diary/summary/health 三点共用）——防抖 + 请求代际
           + IME 组合态安全 + 候选行键盘（↓ 聚焦首项、列表内 ↑/↓ 环选、Enter 选中、Esc 收起）；
           候选经 searchBindingDocuments（searchDocs 有界 50）+ 纯投影行；失败行可重试。 */
        for (const point of ["diary", "summary", "health", "journal"] as const) {
            const searchInput = root.querySelector<HTMLInputElement>(`[data-choice-search="${point}"]`);
            const listBox = root.querySelector<HTMLElement>(`[data-choice-list="${point}"]`);
            const docInput = root.querySelector<HTMLInputElement>(point === "journal" ? "[data-journal-target-doc]" : `[data-${point}-doc]`);
            if (!searchInput || !listBox || !docInput) continue;
            const hideList = () => {
                listBox.hidden = true;
                searchInput.setAttribute("aria-expanded", "false");
            };
            const optionButtons = () => [...listBox.querySelectorAll<HTMLButtonElement>("[data-choice-id]")];
            const renderRows = (rows: ReadonlyArray<{id: string; name: string; path: string}>) => {
                if (!rows.length) {
                    listBox.innerHTML = `<div class="lc-checkin__document-choice-option is-empty" role="status">${escapeHtml(t("set.documentChoiceEmpty"))}</div>`;
                    /* 空结果也是一次有效反馈：首次查询时不能继续保持 hidden，
                       否则读屏与键盘用户看不到“无结果”状态。 */
                    listBox.hidden = false;
                    searchInput.setAttribute("aria-expanded", "true");
                    return;
                }
                listBox.innerHTML = rows.map((row) => `<button type="button" role="option" class="lc-checkin__document-choice-option" data-choice-id="${escapeHtml(row.id)}" aria-selected="false"><strong>${escapeHtml(row.name)}</strong><small>${escapeHtml(row.path || row.id)}</small></button>`).join("");
                listBox.hidden = false;
                searchInput.setAttribute("aria-expanded", "true");
            };
            const renderFailure = () => {
                listBox.innerHTML = `<div class="lc-checkin__document-choice-option is-failed" role="alert">${escapeHtml(t("msg.diarySearchFailed"))}</div>`;
                listBox.hidden = false;
                searchInput.setAttribute("aria-expanded", "true");
            };
            let choiceTimer: ReturnType<typeof setTimeout> | undefined;
            let choiceRequest = 0;
            let choiceComposing = false;
            const runChoiceSearch = async (query: string, request: number) => {
                try {
                    const blocks = await this.searchBindingDocuments(query);
                    if (!listBox.isConnected || request !== choiceRequest) return;
                    renderRows(toDocumentChoiceRows(blocks));
                } catch {
                    if (listBox.isConnected && request === choiceRequest) renderFailure();
                }
            };
            searchInput.addEventListener("compositionstart", () => { choiceComposing = true; });
            searchInput.addEventListener("compositionend", () => {
                choiceComposing = false;
                void runChoiceSearch(searchInput.value.trim(), ++choiceRequest);
            });
            searchInput.addEventListener("input", (event) => {
                if (choiceComposing || (event as InputEvent).isComposing) return;
                const query = (event.currentTarget as HTMLInputElement).value.trim();
                if (choiceTimer) clearTimeout(choiceTimer);
                if (!query) { hideList(); listBox.innerHTML = ""; return; }
                const request = ++choiceRequest;
                choiceTimer = setTimeout(async () => {
                    if (!listBox.isConnected || request !== choiceRequest) return;
                    await runChoiceSearch(query, request);
                }, 180);
            });
            searchInput.addEventListener("keydown", (event) => {
                if (event.key !== "ArrowDown") return;
                const first = optionButtons()[0];
                if (first) { event.preventDefault(); first.focus(); }
            });
            listBox.addEventListener("keydown", (event) => {
                if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
                const options = optionButtons();
                const index = options.indexOf(document.activeElement as HTMLButtonElement);
                if (index < 0) return;
                event.preventDefault();
                const next = event.key === "ArrowDown" ? (index + 1) % options.length : (index - 1 + options.length) % options.length;
                options[next].focus();
            });
            listBox.addEventListener("click", (event) => {
                const option = (event.target as HTMLElement).closest<HTMLButtonElement>("[data-choice-id]");
                if (!option) return;
                docInput.value = option.dataset.choiceId || "";
                /* 程序化回填必须走与手工输入相同的草稿边界，
                   让设置变更清单、保存按钮和离开保护都感知这次选择。 */
                docInput.dispatchEvent(new Event("input", {bubbles: true}));
                hideList();
                docInput.focus({preventScroll: true});
            });
            searchInput.addEventListener("keydown", (event) => {
                if (event.isComposing || event.keyCode === 229) return;
                if (event.key === "Escape" && !listBox.hidden) { hideList(); }
            });
        }
        let diaryNotebookRequest = 0;
        const loadDiaryNotebooks = async () => {
            const select = root.querySelector<HTMLSelectElement>("[data-diary-notebook]");
            if (!select || select.dataset.loading === "true") return;
            const request = ++diaryNotebookRequest;
            select.dataset.loading = "true";
            select.disabled = true;
            select.replaceChildren(new Option(t("set.diaryNotebookLoading"), ""));
            try {
                const response = await fetchSyncPost("/api/notebook/lsNotebooks", {}) as unknown as {code?: number; data?: {notebooks?: Array<{id?: string; name?: string; closed?: boolean}>}};
                if (!select.isConnected || request !== diaryNotebookRequest) return;
                const notebooks = response.code === 0
                    ? (response.data?.notebooks || []).filter((entry) => entry.id && !entry.closed)
                    : [];
                select.replaceChildren(...(notebooks.length
                    ? [new Option(t("set.diaryNotebookChoose"), ""), ...notebooks.map((notebook) => new Option(notebook.name || notebook.id || "", notebook.id || ""))]
                    : [new Option(t("set.diaryNotebookFailed"), "")]));
                select.disabled = !notebooks.length;
                select.dataset.loaded = notebooks.length ? "true" : "error";
            } catch {
                if (!select.isConnected || request !== diaryNotebookRequest) return;
                select.replaceChildren(new Option(t("set.diaryNotebookFailed"), ""));
                select.disabled = true;
                select.dataset.loaded = "error";
            } finally {
                if (select.isConnected && request === diaryNotebookRequest) delete select.dataset.loading;
            }
        };
        root.querySelector<HTMLElement>("[data-action='toggle-create-diary-doc']")?.addEventListener("click", () => {
            const row = root.querySelector<HTMLElement>("[data-diary-create]");
            row?.toggleAttribute("hidden");
            if (row && !row.hidden) {
                void loadDiaryNotebooks();
                row.querySelector<HTMLInputElement>("[data-diary-create-title]")?.focus();
            }
        });
        root.querySelector<HTMLElement>("[data-action='create-diary-doc']")?.addEventListener("click", (event) => {
            const control = event.currentTarget as HTMLElement;
            runSettingsAction(control, async () => {
                const titleInput = root.querySelector<HTMLInputElement>("[data-diary-create-title]");
                const title = titleInput?.value.trim() || "";
                if (!title) {
                    showMessage(t("msg.diaryTitleRequired"));
                    titleInput?.focus();
                    return;
                }
                const notebook = root.querySelector<HTMLSelectElement>("[data-diary-notebook]")?.value || "";
                if (!notebook) {
                    showMessage(t("msg.diaryNoNotebook"));
                    return;
                }
                try {
                    const safeTitle = normalizeAnchorDocumentTitle(title);
                    if (!safeTitle) {
                        showMessage(t("msg.diaryTitleRequired"));
                        titleInput?.focus();
                        return;
                    }
                    const extractCreatedDocId = (data: unknown): string => {
                        if (typeof data === "string") return data.replace(/^"|"$/g, "").trim();
                        if (data && typeof data === "object") {
                            const obj = data as Record<string, unknown>;
                            const raw = obj.id ?? obj.rootID ?? obj.rootId ?? obj.docId ?? obj.docID ?? obj.data;
                            if (typeof raw === "string") return raw.replace(/^"|"$/g, "").trim();
                        }
                        return "";
                    };
                    const targetPath = `/${safeTitle}`;
                    let docId = "";
                    try {
                        const response = await fetchSyncPost("/api/filetree/createDocWithMd", {notebook, path: targetPath, markdown: ""}) as unknown as {code?: number; data?: unknown};
                        if (response?.code === 0) docId = extractCreatedDocId(response.data);
                    } catch { /* fall through to read-only check */ }
                    if (!docId) {
                        const recovered = await fetchSyncPost("/api/filetree/getIDsByHPath", {notebook, path: targetPath}).catch(() => undefined) as {code?: number; data?: unknown} | undefined;
                        if (recovered?.code === 0 && Array.isArray(recovered.data)) {
                            const hit = recovered.data.find((id): id is string => typeof id === "string" && id.trim().length > 0);
                            if (hit) docId = hit.trim();
                        }
                    }
                    if (!docId) {
                        showMessage(t("msg.diaryCreateFailed"));
                        return;
                    }
                    const previous = this.diaryReport;
                    this.diaryReport = {...this.diaryReport, docId};
                    try {
                        await this.persistViewPreferences();
                    } catch {
                        this.diaryReport = previous;
                        showMessage(t("msg.diarySaveFailed"));
                        this.render();
                        return;
                    }
                    showMessage(t("msg.diaryDocSaved"));
                    this.render();
                } catch { showMessage(t("msg.diaryCreateFailed")); }
            });
        });
        root.querySelector<HTMLElement>("[data-action='write-diary-report']")?.addEventListener("click", (event) => {
            runSettingsAction(event.currentTarget as HTMLElement, () => this.writeDiaryReport());
        });
        root.querySelector<HTMLElement>("[data-action='clear-focus-issues']")?.addEventListener("click", (event) => {
            const control = event.currentTarget as HTMLElement;
            runSettingsAction(control, () => this.clearFocusDiagnostics(), "[data-action='clear-focus-issues']:not([disabled])");
        });
        root.querySelector<HTMLElement>("[data-action='export-focus-issues']")?.addEventListener("click", () => {
            downloadDockTomatoDiagnosticsFor(inspectDockTomatoProvider());
            showMessage(t("set.tomatoIssuesExported"));
        });
        root.querySelectorAll<HTMLElement>("[data-inbox-retry]").forEach((button) => button.addEventListener("click", (event) => {
            const identity = button.dataset.inboxRetry || "";
            runSettingsAction(event.currentTarget as HTMLElement, () => this.retryDockTomatoInboxEntry(identity).then((ok) => {
                showMessage(ok ? t("msg.dockInboxRetried") : t("msg.dockInboxRetryFail"));
                this.render();
            }));
        }));
        root.querySelectorAll<HTMLElement>("[data-inbox-undo-skip]").forEach((button) => button.addEventListener("click", async (event) => {
            const control = event.currentTarget as HTMLButtonElement;
            if (control.disabled) return;
            const identity = button.dataset.inboxUndoSkip || "";
            control.disabled = true;
            const ok = await openConfirmDialog({ title: t("common.confirm"), message: t("msg.dockInboxUndoSkipConfirm") });
            if (control.isConnected) control.disabled = false;
            if (!ok || !settingsRootOpen()) return;
            runSettingsAction(control, () => this.undoSkipAndRecordDockTomatoInboxEntry(identity).then((done) => {
                showMessage(done ? t("msg.dockInboxUndoSkipDone") : t("msg.dockInboxUndoSkipFail"));
                this.render();
            }));
        }));
        root.querySelectorAll<HTMLElement>("[data-inbox-discard]").forEach((button) => button.addEventListener("click", async (event) => {
            const control = event.currentTarget as HTMLButtonElement;
            if (control.disabled) return;
            const identity = button.dataset.inboxDiscard || "";
            control.disabled = true;
            const ok = await openConfirmDialog({ title: t("common.confirm"), message: t("msg.dockInboxDiscardConfirm"), danger: true });
            if (control.isConnected) control.disabled = false;
            if (!ok || !settingsRootOpen()) return;
            runSettingsAction(control, () => this.discardDockTomatoInboxEntry(identity).then((done) => {
                showMessage(done ? t("msg.dockInboxDiscarded") : t("msg.dockInboxRetryFail"));
                this.render();
            }));
        }));
        /* T-1509 外部失败待处理箱：重试会全量重查（项目/修订/单位/映射/启用/墓碑），丢弃有确认。 */
        root.querySelectorAll<HTMLElement>("[data-pending-retry]").forEach((button) => button.addEventListener("click", (event) => {
            const id = button.dataset.pendingRetry || "";
            runSettingsAction(event.currentTarget as HTMLElement, () => this.retryExternalPendingEntry(id).then(() => {
                this.render();
            }));
        }));
        root.querySelectorAll<HTMLElement>("[data-pending-discard]").forEach((button) => button.addEventListener("click", async (event) => {
            const control = event.currentTarget as HTMLButtonElement;
            if (control.disabled) return;
            const id = button.dataset.pendingDiscard || "";
            control.disabled = true;
            const ok = await openConfirmDialog({ title: t("common.confirm"), message: t("set.externalPendingDiscardConfirm"), danger: true });
            if (control.isConnected) control.disabled = false;
            if (!ok || !settingsRootOpen()) return;
            runSettingsAction(control, () => this.discardExternalPendingEntry(id).then(() => {
                this.render();
            }));
        }));
        root.querySelector<HTMLSelectElement>("[data-setting-palette]")?.addEventListener("change", (event) => {
            const value = (event.currentTarget as HTMLSelectElement).value;
            if (value === "lavender" || value === "ocean" || value === "forest" || value === "sunset") {
                this.applyPreference(
                    () => { this.palette = value; },
                    () => showMessage(t("msg.accentSaved")),
                    () => showMessage(t("msg.accentSaveFail")),
                );
                this.render();
            }
        });
        root.querySelector<HTMLSelectElement>("[data-setting-avatar]")?.addEventListener("change", (event) => {
            const value = (event.currentTarget as HTMLSelectElement).value;
            if (["check", "star", "horse", "leaf", "sun", "target"].includes(value)) { this.applyPreference(() => { this.avatar = value; }); this.render(); }
        });
        root.querySelector<HTMLInputElement>("[data-setting-avatar-custom]")?.addEventListener("change", (event) => {
            const value = (event.currentTarget as HTMLInputElement).value.trim().slice(0, 8);
            if (value) { this.applyPreference(() => { this.avatar = value; }); this.render(); }
        });
        root.querySelector<HTMLInputElement>("[data-setting-avatar-file]")?.addEventListener("change", (event) => {
            const input = event.currentTarget as HTMLInputElement;
            const file = input.files?.[0];
            input.value = "";
            if (!file) return;
            this.closeAvatarEditor?.();
            this.closeAvatarEditor = settingsMod.openAvatarEditor(file, root, (image) => this.saveAvatarImage(image));
        });
        root.querySelector<HTMLElement>("[data-setting-avatar-edit]")?.addEventListener("click", () => {
            if (!this.avatarImage) return;
            this.closeAvatarEditor?.();
            this.closeAvatarEditor = settingsMod.openAvatarEditor(this.avatarImage, root, (image) => this.saveAvatarImage(image));
        });
        root.querySelector<HTMLElement>("[data-setting-avatar-clear]")?.addEventListener("click", (event) => {
            runSettingsAction(event.currentTarget as HTMLElement, () => this.saveAvatarImage(undefined).catch(() => {
                throw new Error(t("set.avatarEditorSaveFailed"));
            }));
        });
        /* T-1566：重置视图偏好入重置危险区——确认显示影响范围（显示设置回默认，打卡数据不受影响）。 */
        root.querySelector<HTMLElement>("[data-action='reset-view-preferences']")?.addEventListener("click", async (event) => {
            const btn = event.currentTarget as HTMLButtonElement;
            if (btn?.disabled) return;
            if (btn) btn.disabled = true;
            const ok = await openConfirmDialog({ title: t("common.confirm"), message: t("msg.viewPrefsResetConfirm"), danger: true });
            if (btn?.isConnected) btn.disabled = false;
            if (!ok || !settingsRootOpen()) return;
            this.applyPreference(() => { this.applyViewPreferences(resetViewPreferences(this.collectViewPreferences())); });
            this.render();
        });
        root.querySelector<HTMLElement>("[data-action='reset-all-preferences']")?.addEventListener("click", async (event) => {
            const btn = event.currentTarget as HTMLButtonElement;
            if (btn?.disabled) return;
            if (btn) btn.disabled = true;
            const ok = await openConfirmDialog({ title: t("common.confirm"), message: t("msg.prefsResetConfirm"), danger: true });
            if (btn?.isConnected) btn.disabled = false;
            if (!ok || !settingsRootOpen()) return;
            this.applyPreference(() => { this.applyViewPreferences(resetDisplayPreferences(this.collectViewPreferences())); }, () => showMessage(t("msg.prefsReset")));
            this.render();
        });
        root.querySelector<HTMLElement>("[data-action='review']")?.addEventListener("click", () => this.showReview(root));
        root.querySelector<HTMLElement>("[data-action='restore-backup']")?.addEventListener("click", (event) => runSettingsAction(event.currentTarget as HTMLElement, () => this.restoreLatestBackup()));
        root.querySelectorAll<HTMLElement>("[data-restore-snapshot]").forEach((button) => button.addEventListener("click", () => {
            const index = Number(button.dataset.restoreSnapshot);
            if (Number.isInteger(index)) runSettingsAction(button, () => this.restoreLatestBackup(index), `[data-restore-snapshot='${index}']`);
        }));
        root.querySelector<HTMLElement>("[data-action='export-snapshots']")?.addEventListener("click", (event) => {
            const control = event.currentTarget as HTMLElement;
            runSettingsAction(control, async () => {
                let raw: unknown;
                try {
                    raw = await this.loadData(BACKUP_STORAGE_NAME);
                } catch {
                    this.recordDiagnostic("load-failed", "snapshot-export-load-failed");
                    throw new Error(t("msg.snapshotExportFail"));
                }
                const outcome = await downloadSnapshotHistoryFor(raw);
                if (outcome === "failed") this.recordDiagnostic("save-failed", "snapshot-export-save-failed");
            });
        });
        root.querySelector<HTMLElement>("[data-action='clear-snapshots']")?.addEventListener("click", async (event) => {
            const control = event.currentTarget as HTMLButtonElement;
            if (control.disabled) return;
            control.disabled = true;
            const ok = await openConfirmDialog({ title: t("common.confirm"), message: t("msg.clearSnapshotsConfirm"), danger: true });
            if (control.isConnected) control.disabled = false;
            if (!ok || !settingsRootOpen()) return;
            runSettingsAction(control, () => this.clearSnapshotHistory(), "[data-action='clear-snapshots']");
        });
        root.querySelector<HTMLInputElement>("[data-import-snapshots]")?.addEventListener("change", async (event) => {
            const input = event.currentTarget as HTMLInputElement;
            const file = input.files?.[0];
            if (!file) return;
            if (settingsBusy.has(input)) return;
            settingsBusy.add(input); input.disabled = true; input.setAttribute("aria-busy", "true");
            let importFailurePhase: "parse" | "persist" = "parse";
            try {
                const history = parseStoreSnapshotHistoryExport(await file.text());
                if (!await openConfirmDialog({ title: t("common.confirm"), message: t("msg.importSnapshotsConfirm", {count: history.snapshots.length}) })) return;
                importFailurePhase = "persist";
                await this.importSnapshotHistory(history);
                this.render();
            } catch {
                this.recordSnapshotImportFailure(importFailurePhase);
                settingsFeedback(t("msg.importSnapshotsFail"));
            } finally {
                input.value = "";
                settingsBusy.delete(input); input.disabled = false; input.removeAttribute("aria-busy");
                (root.querySelector<HTMLInputElement>("[data-import-snapshots]") || input).focus();
            }
        });
        root.querySelector<HTMLElement>("[data-action='clear-audit']")?.addEventListener("click", (event) => {
            const control = event.currentTarget as HTMLElement;
            runSettingsAction(control, () => this.clearAuditEntries(), "[data-action='clear-audit']:not([disabled])");
        });
        root.querySelector<HTMLElement>("[data-action='export-audit']")?.addEventListener("click", (event) => {
            runSettingsAction(event.currentTarget as HTMLElement, () => downloadStoreAuditFor(this.auditEntries));
        });
        /* T-1362：智能体建议审计导出（版本化诊断 JSON）。 */
        root.querySelector<HTMLElement>("[data-action='export-agent-audit']")?.addEventListener("click", (event) => {
            runSettingsAction(event.currentTarget as HTMLElement, () => {
                if (!this.suggestionWorkflow) return;
                downloadSuggestionAuditFor(this.suggestionWorkflow.envelope, this.suggestionWorkflow.audits);
            });
        });
        /* T-1361：会话诊断导出。R-18.2 · R-A18：裸 confirm 升级为结构化预览——
           按原因码计数、时间范围与内容边界披露，确认后才导出。 */
        root.querySelectorAll<HTMLElement>("[data-action='export-diagnostics']").forEach((control) => control.addEventListener("click", () => {
            const preview = summarizeDiagnosticsPreview(this.diagnostics);
            const codeRows = preview.codes
                .map((entry) => `<tr><td>${escapeHtml(t(`diag.${entry.code}`))}</td><td class="num">${entry.count}</td></tr>`)
                .join("");
            const rangeText = preview.count ? `${preview.oldestAt || ""} → ${preview.latestAt || ""}` : t("msg.diagnosticsEmpty");
            const detailRows = preview.details.length
                ? preview.details.map((entry) => `<li><strong>${escapeHtml(t(`diag.${entry.code}`))}</strong><small>${escapeHtml(entry.at)}</small><span>${escapeHtml(entry.detail || "")}</span></li>`).join("")
                : `<li class="is-empty">${escapeHtml(t("set.diagPreviewDetailEmpty"))}</li>`;
            const diagHostClass = this.isMobileFrontend ? "lc-checkin-dialog-host lc-checkin-modal-host--mobile" : "lc-checkin-dialog-host";
            const opener = (document.activeElement as HTMLElement | null) || null;
            const diagSurfaceId = "checkin-diagnostics-dialog";
            let unregisterDiagSurface: (() => void) | null = null;
            let unbindDiagViewport: (() => void) | null = null;
            const dialog = new Dialog({
                title: t("set.diagnosticsPreviewTitle"),
                content: `<div class="${diagHostClass}"><div class="lc-checkin__diag-preview" data-diagnostics-preview>${this.isMobileFrontend ? `<div class="lc-checkin__mobile-modal-header"><strong class="lc-checkin__mobile-modal-title">${escapeHtml(t("set.diagnosticsPreviewTitle"))}</strong><button type="button" class="lc-checkin__mobile-modal-close" data-diag-close aria-label="${t("common.close")}">✕</button></div>` : ""}<p class="lc-checkin__journal-hint" role="note">${t("set.diagnosticsBoundary")}</p><table class="lc-checkin__diag-table"><thead><tr><th scope="col">${t("set.diagPreviewCode")}</th><th scope="col">${t("set.diagPreviewCount")}</th></tr></thead><tbody>${codeRows || `<tr><td colspan="2">${t("msg.diagnosticsEmpty")}</td></tr>`}</tbody></table><p class="lc-checkin__diag-range">${t("set.diagnosticsRange", {range: rangeText})}</p><section class="lc-checkin__diag-details"><h4>${t("set.diagPreviewDetail")}</h4><ul data-diagnostics-detail-preview>${detailRows}</ul></section><div class="lc-checkin__journal-actions"><button type="button" class="b3-button" data-diag-cancel>${t("journal.cancel")}</button><button type="button" class="b3-button" data-diag-copy>${t("set.diagnosticsCopy")}</button><button type="button" class="b3-button b3-button--text" data-diag-confirm>${t("common.confirm")}</button></div></div></div>`,
                width: this.isMobileFrontend ? "92vw" : "min(480px, 94vw)",
                destroyCallback: () => {
                    unregisterDiagSurface?.();
                    unregisterDiagSurface = null;
                    unbindDiagViewport?.();
                    unbindDiagViewport = null;
                    if (opener?.isConnected) opener.focus();
                    else (root.querySelector<HTMLElement>("[data-action='export-diagnostics'], [data-action='preview-diagnostics']") || root).focus?.();
                },
            });
            dialog.element.classList?.add?.("lc-checkin-dialog-root");
            const diagContainer = dialog.element.querySelector<HTMLElement>(".b3-dialog__container");
            diagContainer?.classList?.add?.("lc-checkin-dialog");
            if (this.resolvedAppearance() === "dark") diagContainer?.classList?.add?.("lc-checkin-dialog--dark");
            if (this.isMobileFrontend) {
                dialog.element.classList?.add?.("lc-checkin-subdialog-root");
                diagContainer?.classList?.add?.("lc-checkin-modal-container--mobile", "lc-checkin-dialog--custom-header");
                unbindDiagViewport = bindVisualViewportInset(diagContainer, {maxHeightProp: "--lc-vv-h"});
            } else {
                dialog.element.querySelector<HTMLElement>(".b3-dialog__scroller")?.classList?.add?.("lc-checkin-dialog-scroller");
            }
            unregisterDiagSurface = lvSurfaceStack?.push?.({
                id: diagSurfaceId,
                type: "dialog",
                dismiss: () => { dialog.destroy(); return true; },
            }) ?? null;
            let diagScrimDown = false;
            dialog.element.addEventListener("pointerdown", (event) => {
                const target = event.target as HTMLElement | null;
                diagScrimDown = target === dialog.element || Boolean(target?.classList?.contains("b3-dialog__scrim"));
            });
            dialog.element.addEventListener("click", (event) => {
                const target = event.target as HTMLElement | null;
                const upOnScrim = target === dialog.element || Boolean(target?.classList?.contains("b3-dialog__scrim"));
                const startedOnScrim = diagScrimDown;
                diagScrimDown = false;
                if (startedOnScrim && upOnScrim) {
                    dialog.destroy();
                }
            });
            dialog.element.addEventListener("keydown", (event: KeyboardEvent) => {
                if (event.isComposing || event.keyCode === 229) return;
                const focusable = Array.from(dialog.element.querySelectorAll<HTMLElement>('button:not([disabled]), [tabindex]:not([tabindex="-1"])'));
                const first = focusable[0] || null;
                const last = focusable[focusable.length - 1] || null;
                const current = (document.activeElement as HTMLElement | null) || null;
                const action = evaluateModalKeydown(event, {first, last, current});
                if (action === "close") {
                    const top = lvSurfaceStack?.top?.();
                    if (top && top.id !== diagSurfaceId) return;
                    event.preventDefault();
                    event.stopPropagation();
                    dialog.destroy();
                }
                else if (action === "trap-first") { event.preventDefault(); first?.focus(); }
                else if (action === "trap-last") { event.preventDefault(); last?.focus(); }
            });
            dialog.element.querySelectorAll<HTMLElement>("[data-diag-cancel], [data-diag-close]").forEach((btn) => btn.addEventListener("click", () => dialog.destroy()));
            dialog.element.querySelector<HTMLElement>("[data-diag-copy]")?.addEventListener("click", async (event) => {
                const copyBtn = event?.currentTarget as HTMLElement;
                try {
                    if (typeof navigator !== "undefined" && navigator.clipboard) {
                        await navigator.clipboard.writeText(serializeDiagnostics(this.diagnostics));
                        if (copyBtn) lvNotify.inline(copyBtn, t("init.diagnosticsCopied"));
                        showMessage(t("init.diagnosticsCopied"));
                        dialog.destroy();
                    } else {
                        showMessage(t("msg.clipboardFail"));
                    }
                } catch {
                    showMessage(t("msg.clipboardFail"));
                }
            });
            dialog.element.querySelector<HTMLElement>("[data-diag-confirm]")?.addEventListener("click", () => {
                dialog.destroy();
                downloadDiagnosticsFor(this.diagnostics);
            });
        }));
        root.querySelector<HTMLElement>("[data-action='export-envelope']")?.addEventListener("click", (event) => runSettingsAction(event.currentTarget as HTMLElement, async () => {
            await this.ensureTier2Loaded();
            const [reminderDeliveryRaw, focusDiagnosticsRaw] = await Promise.all([
                this.loadData(REMINDER_DELIVERY_STORAGE_NAME).catch(() => undefined),
                this.loadData(FOCUS_DIAGNOSTICS_STORAGE_NAME).catch(() => undefined),
            ]);
            const envelope = settingsMod.createBackupEnvelopeFromBuckets({
                pluginVersion: PLUGIN_VERSION,
                store: this.cloneStore(),
                viewPreferences: stripWereadSecretFromPreferences(this.collectViewPreferences()),
                userTemplates: this.userTemplates,
                customIconLibrary: this.customIconLibrary,
                journalData: {templates: this.journalCustomTemplates, integration: this.journalIntegrationPref},
                occasionStore: this.occasionStore,
                auditEntries: this.auditEntries,
                reminderActions: this.reminderUserActions,
                suggestionWorkflow: this.suggestionWorkflow,
                reminderDelivery: reminderDeliveryRaw ?? null,
                focusDiagnostics: focusDiagnosticsRaw ?? serializeDockTomatoCompletionIssues(),
                analysisCache: this.analysisHistory,
                includeSensitive: false,
            });
            const outcome = await downloadBackupEnvelopeFor(envelope);
            if (outcome === "failed") {
                this.recordDiagnostic("save-failed", "envelope-export-save-failed");
                settingsFeedback(t("msg.exportSaveFail", {error: t("msg.saveFailedShort")}));
                return;
            }
            const activeItems = this.store.items.filter((item) => !item.archived).length;
            const eventCount = this.store.events.length;
            const occasionCount = (this.occasionStore?.occasions || []).filter((occ) => occ.enabled).length;
            settingsFeedback(t("msg.exportEnvelopeSuccessDetail", {items: activeItems, events: eventCount, occasions: occasionCount}));
        }));
        root.querySelector<HTMLElement>("[data-action='export-ecosystem-full']")?.addEventListener("click", (event) => runSettingsAction(event.currentTarget as HTMLElement, async () => {
            try {
                await lvBackup.openExportDialog();
            } catch (err) {
                console.error("[siyuan-checkin] 打开全生态备份确认界面失败:", err);
                showMessage("无法打开全生态备份确认界面");
            }
        }));
        root.querySelector<HTMLElement>("[data-action='vault-backup-now']")?.addEventListener("click", (event) => runSettingsAction(event.currentTarget as HTMLElement, async () => {
            try {
                const res = await lvSnapshotVault.runBackupNow("siyuan-checkin", {force: true});
                if (res?.ok) {
                    const msg = t("set.vaultBackupSuccess", {
                        count: Number(res.recordCount ?? 0),
                        rev: Number(res.snapshotRevision ?? 1),
                    });
                    lvNotify.capsule({source: t("dock.title"), message: msg, level: "success"});
                    settingsFeedback(msg);
                } else {
                    const msg = t("set.vaultBackupFail", {reason: String(res?.reason || t("msg.saveFailedShort"))});
                    lvNotify.capsule({source: t("dock.title"), message: msg, level: "warn"});
                    settingsFeedback(msg);
                }
            } catch (err) {
                const msg = t("set.vaultBackupFail", {reason: safeUserErrorDetail(err)});
                settingsFeedback(msg);
            }
        }));
        root.querySelector<HTMLElement>("[data-action='vault-restore-wizard']")?.addEventListener("click", (event) => runSettingsAction(event.currentTarget as HTMLElement, async () => {
            await lvSnapshotVault.openRestoreWizardDialog();
        }));
        root.querySelector<HTMLInputElement>("[data-import-json]")?.addEventListener("change", async (event) => {
            const input = event.currentTarget as HTMLInputElement;
            const file = input.files?.[0];
            if (!file) return;
            if (settingsBusy.has(input)) return;
            settingsBusy.add(input); input.disabled = true; input.setAttribute("aria-busy", "true");
            try {
                const text = await file.text();
                const preflight = settingsMod.preflightUnifiedBackup(text, {normalizeStore, preflightLegacy: preflightJsonRecovery}, summarizeJsonBackup(this.store));
                if (preflight.validationErrors.length) {
                    this.auditEntries = appendStoreAudit(this.auditEntries, {
                        type: "migration",
                        at: new Date().toISOString(),
                        details: {status: "rejected", format: preflight.format, source: "json-import", errors: preflight.validationErrors},
                    });
                    this.recordDiagnostic("migration-rejected", (preflight.validationErrors[0] || "unknown").slice(0, 200));
                    void this.persistAuditBestEffort();
                    settingsFeedback(t("msg.jsonRestoreValidationFail", {list: preflight.validationErrors.join("；")}));
                    input.value = "";
                    return;
                }

                let confirmMessage = "";
                if (preflight.format === "legacy-store") {
                    const backup = preflight.mainStoreReport!;
                    const {itemCount, eventCount, archivedItemCount, dateRange} = backup.summary;
                    const rangeLabel = dateRange ? `，日期 ${dateRange.from} 至 ${dateRange.to}` : "";
                    const warningLabel = backup.warnings.length ? `\n\n兼容性提示：${backup.warnings.join("；")}` : "";
                    const reviewLabel = preflight.requiresReview ? `\n\n请复核：${preflight.reviewReasons.join("；")}` : "";
                    confirmMessage = `【旧版单主档备份】\n注意：此文件仅包含打卡项目与记录，不包含模板、问卷、偏好等独立配置存储桶。现有独立配置不会被清除或覆盖。\n\n` +
                        t("msg.jsonRestoreConfirm", {items: itemCount, archived: archivedItemCount, events: eventCount, range: `${rangeLabel}${reviewLabel}`, warning: warningLabel});
                } else {
                    const bucketList = preflight.bucketPlans.map((b) => `• ${b.key}: ${b.description}`).join("\n");
                    const warningLabel = preflight.mainStoreReport && preflight.mainStoreReport.warnings.length
                        ? `\n\n兼容性提示：${preflight.mainStoreReport.warnings.join("；")}`
                        : "";
                    const reviewLabel = preflight.requiresReview ? `\n\n请复核：\n${preflight.reviewReasons.join("；\n")}` : "";
                    confirmMessage = `【版本化多桶备份 (Envelope v${preflight.envelopeVersion})】\n` +
                        `来源版本：${preflight.pluginVersion}，导出时间：${preflight.exportedAt ? new Date(preflight.exportedAt).toLocaleString() : "未知"}\n\n` +
                        `包含的存储桶与恢复策略：\n${bucketList}${warningLabel}${reviewLabel}\n\n确认导入并应用上述存储桶吗？`;
                }

                if (!(await openConfirmDialog({
                    title: t("common.confirm"),
                    message: confirmMessage,
                    danger: true,
                    appearance: this.resolvedAppearance(),
                    palette: this.palette,
                }))) { input.value = ""; return; }

                try {
                    await this.ensureTier2Loaded();
                    const previousReminderActions = [...this.reminderUserActions];
                    const previousSuggestionWorkflow = this.suggestionWorkflow ? {...this.suggestionWorkflow} : undefined;
                    const previousAuditEntries = [...this.auditEntries];
                    const previousAnalysisHistory = [...this.analysisHistory];
                    const previousDeliveryRaw = await this.loadData(REMINDER_DELIVERY_STORAGE_NAME).catch(() => undefined);
                    const previousFocusDiagRaw = await this.loadData(FOCUS_DIAGNOSTICS_STORAGE_NAME).catch(() => undefined);
                    await this.withStorageLock(async () => {
                        const previousStore = this.store;
                        const previousTemplates = this.userTemplates;
                        const previousIcons = this.customIconLibrary;
                        const previousJournalTemplates = this.journalCustomTemplates;
                        const previousJournalIntegration = this.journalIntegrationPref;
                        const previousOccasions = this.occasionStore;
                        const previousPreferences = this.collectViewPreferences();

                        try {
                            const backup = preflight.mainStoreReport;
                            if (backup) {
                                await this.enqueueMutationUnlocked(async () => {
                                    const previous = this.store;
                                    this.store = backup.store;
                                    try {
                                        await this.persist();
                                    } catch (error) {
                                        this.store = previous;
                                        throw error;
                                    }
                                });
                            }

                            if (preflight.format === "envelope" && preflight.rawEnvelope) {
                                const buckets = preflight.rawEnvelope.buckets || {};

                                const templateBucket = buckets["checkin-templates"];
                                if (templateBucket && templateBucket.data && !templateBucket.masked) {
                                    const rawList = Array.isArray(templateBucket.data)
                                        ? templateBucket.data.map((item) => normalizeUserTemplate(item)).filter((item): item is UserTemplate => Boolean(item))
                                        : [];
                                    const resolution = preflight.bucketPlans.find((b) => b.key === "checkin-templates")?.resolution || "overwrite";
                                    const newTemplates = resolution === "merge" ? mergeUserTemplates(this.userTemplates, rawList) : rawList;
                                    await this.saveData(USER_TEMPLATES_NAME, newTemplates);
                                    this.userTemplates = newTemplates;
                                }

                                const iconBucket = buckets["checkin-custom-icon-library"];
                                if (iconBucket && iconBucket.data && !iconBucket.masked) {
                                    const rawIcons = Array.isArray(iconBucket.data) ? iconBucket.data.filter((item): item is string => typeof item === "string") : [];
                                    const resolution = preflight.bucketPlans.find((b) => b.key === "checkin-custom-icon-library")?.resolution || "overwrite";
                                    const newIcons = resolution === "merge" ? [...new Set([...this.customIconLibrary, ...rawIcons])] : rawIcons;
                                    await this.saveData(CUSTOM_ICON_LIBRARY_NAME, newIcons);
                                    this.customIconLibrary = newIcons;
                                }

                                const journalBucket = buckets["checkin-journal-data"];
                                if (journalBucket && journalBucket.data && !journalBucket.masked) {
                                    const raw = journalBucket.data as {templates?: unknown; integration?: unknown};
                                    const templates = normalizeCustomJournalTemplates(raw.templates);
                                    const integration = normalizeJournalIntegration(raw.integration);
                                    await this.saveData(JOURNAL_DATA_NAME, {templates, integration});
                                    this.journalCustomTemplates = templates;
                                    this.journalIntegrationPref = integration;
                                    this.lastPersistedJournalTemplates = templates.map((e) => ({...e, questions: e.questions.map((q) => ({...q}))}));
                                    this.lastPersistedJournalIntegration = {...integration};
                                }

                                const occasionBucket = buckets["checkin-occasion-store"];
                                if (occasionBucket && occasionBucket.data && !occasionBucket.masked) {
                                    const newOccasions = normalizeOccasionStore(occasionBucket.data);
                                    await this.saveData(OCCASIONS_STORAGE_NAME, newOccasions);
                                    this.occasionStore = newOccasions;
                                }

                                const reminderActionsBucket = buckets["checkin-reminder-actions"];
                                if (reminderActionsBucket && reminderActionsBucket.data && !reminderActionsBucket.masked) {
                                    const incomingActions = Array.isArray(reminderActionsBucket.data)
                                        ? normalizeReminderUserActions(reminderActionsBucket.data as ReminderUserAction[])
                                        : deserializeReminderUserActions(String(reminderActionsBucket.data));
                                    const resolution = preflight.bucketPlans.find((b) => b.key === "checkin-reminder-actions")?.resolution || "overwrite";
                                    const nextActions = resolution === "merge"
                                        ? mergeReminderUserActions(this.reminderUserActions, incomingActions)
                                        : incomingActions;
                                    await this.saveData(REMINDER_ACTIONS_NAME, serializeReminderUserActions(nextActions));
                                    this.reminderUserActions = nextActions;
                                }

                                const workflowBucket = buckets["checkin-suggestion-workflow"];
                                if (workflowBucket && workflowBucket.data && !workflowBucket.masked) {
                                    const rawWorkflow = typeof workflowBucket.data === "string"
                                        ? deserializeSuggestionWorkflow(workflowBucket.data, this.store.items)
                                        : normalizeSuggestionWorkflow(workflowBucket.data, this.store.items);
                                    if (rawWorkflow) {
                                        const resolution = preflight.bucketPlans.find((b) => b.key === "checkin-suggestion-workflow")?.resolution || "overwrite";
                                        const nextWorkflow = resolution === "merge" && this.suggestionWorkflow
                                            ? mergeSuggestionWorkflows(this.suggestionWorkflow, rawWorkflow)
                                            : rawWorkflow;
                                        if (nextWorkflow) {
                                            await this.saveData(SUGGESTION_WORKFLOW_STORAGE_NAME, serializeSuggestionWorkflow(nextWorkflow));
                                            this.suggestionWorkflow = nextWorkflow;
                                        }
                                    }
                                }

                                const auditBucket = buckets["checkin-audit"];
                                if (auditBucket && auditBucket.data && !auditBucket.masked && Array.isArray(auditBucket.data)) {
                                    const nextAudit = mergeStoreAudits(this.auditEntries, normalizeStoreAudit(auditBucket.data));
                                    await this.saveData(AUDIT_STORAGE_NAME, nextAudit);
                                    this.auditEntries = nextAudit;
                                }

                                const focusDiagBucket = buckets["checkin-focus-diagnostics"];
                                if (focusDiagBucket && focusDiagBucket.data && !focusDiagBucket.masked) {
                                    const rawDiag = typeof focusDiagBucket.data === "string"
                                        ? focusDiagBucket.data
                                        : JSON.stringify(focusDiagBucket.data);
                                    await this.saveData(FOCUS_DIAGNOSTICS_STORAGE_NAME, rawDiag);
                                }

                                const deliveryBucket = buckets["checkin-reminder-delivery"];
                                if (deliveryBucket && deliveryBucket.data && !deliveryBucket.masked) {
                                    const rawDelivery = typeof deliveryBucket.data === "string"
                                        ? deliveryBucket.data
                                        : JSON.stringify(deliveryBucket.data);
                                    await this.saveData(REMINDER_DELIVERY_STORAGE_NAME, rawDelivery);
                                    await refreshReminderDeliveryStateFor(this as unknown as ReminderDeliveryHost);
                                }

                                const analysisBucket = buckets["agent-analysis-cache"];
                                if (analysisBucket && analysisBucket.data && !analysisBucket.masked && Array.isArray(analysisBucket.data)) {
                                    const nextAnalysis = mergeAnalysisSnapshots(this.analysisHistory, analysisBucket.data as AgentAnalysisSnapshot[]);
                                    await this.saveData(AGENT_ANALYSIS_CACHE_KEY, nextAnalysis);
                                    this.analysisHistory = nextAnalysis;
                                }

                                const prefBucket = buckets["checkin-view-preferences"];
                                if (prefBucket && prefBucket.data && !prefBucket.masked) {
                                    const newPrefs = normalizeViewPreferences(prefBucket.data);
                                    const sanitizedPrefs = stripWereadSecretFromPreferences(newPrefs);
                                    await this.saveData(VIEW_PREFERENCES_NAME, sanitizedPrefs);
                                    this.applyViewPreferences(newPrefs);
                                    if (newPrefs.wereadIntegration.apiKey) {
                                        void this.migrateLegacyWereadSecret(newPrefs.wereadIntegration.apiKey);
                                    }
                                }
                            }
                        } catch (error) {
                            this.store = previousStore;
                            this.userTemplates = previousTemplates;
                            this.customIconLibrary = previousIcons;
                            this.journalCustomTemplates = previousJournalTemplates;
                            this.journalIntegrationPref = previousJournalIntegration;
                            this.occasionStore = previousOccasions;
                            this.applyViewPreferences(previousPreferences);
                            this.reminderUserActions = previousReminderActions;
                            this.suggestionWorkflow = previousSuggestionWorkflow;
                            this.auditEntries = previousAuditEntries;
                            this.analysisHistory = previousAnalysisHistory;

                            try {
                                await this.saveData(STORAGE_NAME, previousStore);
                                await this.saveData(USER_TEMPLATES_NAME, previousTemplates);
                                await this.saveData(CUSTOM_ICON_LIBRARY_NAME, previousIcons);
                                await this.saveData(JOURNAL_DATA_NAME, {templates: previousJournalTemplates, integration: previousJournalIntegration});
                                await this.saveData(OCCASIONS_STORAGE_NAME, previousOccasions);
                                await this.saveData(REMINDER_ACTIONS_NAME, serializeReminderUserActions(previousReminderActions));
                                if (previousSuggestionWorkflow) await this.saveData(SUGGESTION_WORKFLOW_STORAGE_NAME, serializeSuggestionWorkflow(previousSuggestionWorkflow));
                                await this.saveData(AUDIT_STORAGE_NAME, previousAuditEntries);
                                await this.saveData(AGENT_ANALYSIS_CACHE_KEY, previousAnalysisHistory);
                                if (previousDeliveryRaw !== undefined) await this.saveData(REMINDER_DELIVERY_STORAGE_NAME, previousDeliveryRaw);
                                if (previousFocusDiagRaw !== undefined) await this.saveData(FOCUS_DIAGNOSTICS_STORAGE_NAME, previousFocusDiagRaw);
                                await this.saveData(VIEW_PREFERENCES_NAME, stripWereadSecretFromPreferences(previousPreferences));
                            } catch {
                                // best-effort disk rollback
                            }
                            throw error;
                        }
                    });
                } catch {
                    this.auditEntries = appendStoreAudit(this.auditEntries, {
                        type: "migration",
                        at: new Date().toISOString(),
                        details: {status: "rejected", format: preflight.format, source: "unified-backup-import", error: "persist-failed"},
                    });
                    this.recordDiagnostic("save-failed", "backup-recovery-persist-failed");
                    await this.persistAuditBestEffort();
                    settingsFeedback(t("msg.restoreFailed"));
                    return;
                }

                if (preflight.format === "legacy-store") {
                    const backup = preflight.mainStoreReport!;
                    this.auditEntries = appendStoreAudit(this.auditEntries, {
                        type: "migration",
                        at: new Date().toISOString(),
                        details: buildRecoveryAuditDetails("json-import", {report: backup, assessment: assessJsonMigration(backup), validationErrors: []}, "accepted"),
                    });
                    await this.persistAuditBestEffort();
                    settingsFeedback(t("msg.jsonRestored", {items: backup.summary.itemCount, events: backup.summary.eventCount, repaired: backup.repaired ? t("msg.jsonRepaired") : ""}));
                } else {
                    const applied = preflight.bucketPlans.filter((b) => b.present && b.resolution !== "skip").map((b) => b.key);
                    const skipped = preflight.bucketPlans.filter((b) => !b.present || b.resolution === "skip").map((b) => b.key);
                    this.auditEntries = appendStoreAudit(this.auditEntries, {
                        type: "migration",
                        at: new Date().toISOString(),
                        details: {
                            status: "accepted",
                            format: "envelope",
                            envelopeVersion: preflight.envelopeVersion,
                            appliedCount: applied.length,
                            appliedBuckets: applied,
                            skippedCount: skipped.length,
                        },
                    });
                    await this.persistAuditBestEffort();
                    settingsFeedback(t("msg.envelopeRestored", {applied: applied.length, skipped: skipped.length}));
                }
                this.invalidateSummary();
                clearAnchorResolveCache();
                this.render();
            } catch (error) {
                const failureKind = classifyJsonRecoveryError(error);
                this.auditEntries = appendStoreAudit(this.auditEntries, {type: "migration", at: new Date().toISOString(), details: {status: "rejected", source: "json-import", failureKind}});
                this.recordDiagnostic("migration-rejected", failureKind);
                void this.persistAuditBestEffort();
                settingsFeedback(t("msg.importFailSafe"));
            } finally {
                input.value = ""; settingsBusy.delete(input); input.disabled = false; input.removeAttribute("aria-busy");
                (root.querySelector<HTMLInputElement>("[data-import-json]") || input).focus();
            }
        });
        root.querySelector<HTMLElement>("[data-action='download-csv-template']")?.addEventListener("click", (event) => runSettingsAction(event.currentTarget as HTMLElement, async () => {
            const outcome = await saveGeneratedFile({
                fileName: "checkin-template.csv",
                content: buildCheckinCsvTemplate(),
                mime: "text/csv;charset=utf-8",
            });
            if (outcome === "failed") {
                this.recordDiagnostic("save-failed", "csv-template-save-failed");
                settingsFeedback(t("msg.exportSaveFail", {error: t("msg.saveFailedShort")}));
                return;
            }
            showMessage(t("msg.csvTemplateDownloaded"));
        }));
        root.querySelector<HTMLInputElement>("[data-import-csv]")?.addEventListener("change", async (event) => {
            const input = event.currentTarget as HTMLInputElement;
            const file = input.files?.[0];
            if (!file) return;
            if (settingsBusy.has(input)) return;
            settingsBusy.add(input); input.disabled = true; input.setAttribute("aria-busy", "true");
            let importFailurePhase: "parse" | "persist" = "parse";
            try {
                const parsed = parseCheckinCsv(await file.text());
                const names = [...new Set(parsed.rows.map((row) => row.name))];
                if (!parsed.rows.length) {
                    if (parsed.invalid && parsed.errors.length) {
                        const detail = parsed.errors.map((entry) => t("msg.csvErrorLine", entry)).join("；");
                        settingsFeedback(t("msg.csvErrorDetail", {count: parsed.invalid, detail}) + (parsed.errors.length > 5 ? "…" : ""));
                    } else showMessage(t("msg.csvEmpty"));
                    return;
                }
                const skip = parsed.invalid;
                if (parsed.truncated) showMessage(t("msg.csvTruncated"), 4200);
                if (parsed.errors.length) {
                    const detail = parsed.errors.slice(0, 5).map((e) => t("msg.csvErrorLine", e)).join("；");
                    settingsFeedback(t("msg.csvErrorDetail", {count: parsed.invalid, detail}) + (parsed.invalid > 5 ? "…" : ""));
                }
                if (!(await openConfirmDialog({
                    title: t("common.confirm"),
                    message: t("msg.csvConfirm", {items: names.length, events: parsed.rows.length, skipped: skip}),
                    appearance: this.resolvedAppearance(),
                    palette: this.palette,
                }))) { input.value = ""; return; }
                importFailurePhase = "persist";
                const report = await this.enqueueMutation(async () => {
                    const previousStore = this.store;
                    try {
                        const report = this.importCsvRows(parsed.rows);
                        await this.persist();
                        return report;
                    } catch (error) {
                        /* T-1798：持久化失败统一回滚导入内存。 */
                        this.store = previousStore;
                        throw error;
                    }
                });
                this.invalidateSummary();
                clearAnchorResolveCache();
                showMessage(t("msg.csvDone", {items: report.itemsCreated, events: report.eventsCreated, duplicates: report.duplicates}));
                this.render();
            } catch (error) {
                this.recordImportFailure("csv-import", importFailurePhase);
                settingsFeedback(t(importFailurePhase === "persist" ? "msg.importPersistFail" : "msg.importParseFail"));
            } finally {
                input.value = ""; settingsBusy.delete(input); input.disabled = false; input.removeAttribute("aria-busy");
                (root.querySelector<HTMLInputElement>("[data-import-csv]") || input).focus();
            }
        });

        root.querySelector<HTMLInputElement>("[data-import-loop]")?.addEventListener("change", async (event) => {
            const input = event.currentTarget as HTMLInputElement;
            const files = [...(input.files || [])];
            if (!files.length) return;
            if (settingsBusy.has(input)) return;
            settingsBusy.add(input); input.disabled = true; input.setAttribute("aria-busy", "true");
            let importFailurePhase: "parse" | "persist" = "parse";
            try {
                const texts = await Promise.all(files.map((file) => file.text()));
                const firstCell = (text: string) => (text.replace(/^\uFEFF/, "").split(/\r?\n/)[0] || "").split(",")[0].trim().toUpperCase();
                const habitsCsv = texts.find((text) => firstCell(text) === "POSITION");
                const checkmarksCsv = texts.find((text) => firstCell(text) === "DATE");
                if (!checkmarksCsv && !habitsCsv) { showMessage(t("msg.loopBadHeader")); return; }
                const plan = settingsMod.buildLoopImportPlan(habitsCsv, checkmarksCsv || "");
                if (!plan.habits.length) { showMessage(t("msg.loopNoItems")); return; }
                /* T-1427 · R-30.4：应用前统一预览——重名合并与语义损耗先行声明。 */
                const loopPreview = summarizeImportPreview(buildLoopImportPreview(plan, this.store.items.filter((item) => !item.archived).map((item) => item.name)));
                /* T-1463 · R-A15：未识别列名在确认时点名（源文件不动，仅不参与导入）。 */
                const unknownColumnsNote = plan.unknownColumns.length ? t("msg.importUnknownColumns", {names: plan.unknownColumns.join("、")}) : "";
                const loopWarn = (loopPreview.conflictCount ? t("msg.importConflictsWarn", {n: loopPreview.conflictCount}) : "") + (loopPreview.lossyCount ? t("msg.importLossyNote", {n: loopPreview.lossyCount}) : "") + unknownColumnsNote;
                /* T-1522 重名冲突主动选择：有同名冲突时先出逐项决策面板，不再直接确认导入。 */
                const conflictDecisions = planImportConflicts(
                    plan.habits.map((habit) => ({name: habit.name, kind: habit.measurable ? "quantity" : "binary", unit: habit.measurable ? (habit.unit || "次") : "次", dateCount: plan.rows.filter((row) => row.name === habit.name).length})),
                    this.store.items.map((item) => ({id: item.id, name: item.name, kind: item.kind, unit: item.unit, archived: item.archived})),
                );
                if (conflictDecisions.length) {
                    settings.importConflictSession = {format: "loop-csv", loopPlan: plan, obsidianPlan: undefined, decisions: conflictDecisions};
                    this.syncSettingsCompatibilityForRoot(root);
                    this.render(root);
                    return;
                }
                if (!(await openConfirmDialog({
                    title: t("common.confirm"),
                    message: t("msg.loopConfirm", {habits: plan.habits.length, events: plan.rows.length, numerical: plan.measurableNames.length, skipDays: plan.skipDays}) + loopWarn,
                    appearance: this.resolvedAppearance(),
                    palette: this.palette,
                }))) { input.value = ""; return; }
                importFailurePhase = "persist";
                const report = await this.enqueueMutation(async () => {
                    const previousStore = this.store;
                    try {
                        const report = this.importLoopPlan(plan);
                        await this.persist();
                        return report;
                    } catch (error) {
                        /* T-1798：持久化失败统一回滚导入内存。 */
                        this.store = previousStore;
                        throw error;
                    }
                });
                this.invalidateSummary();
                clearAnchorResolveCache();
                showMessage(t("msg.loopDone", {items: report.itemsCreated, events: report.eventsCreated, duplicates: report.duplicates}));
                this.render();
            } catch (error) {
                this.recordImportFailure("loop-import", importFailurePhase);
                settingsFeedback(t(importFailurePhase === "persist" ? "msg.importPersistFail" : "msg.importParseFail"));
            } finally {
                input.value = ""; settingsBusy.delete(input); input.disabled = false; input.removeAttribute("aria-busy");
                (root.querySelector<HTMLInputElement>("[data-import-loop]") || input).focus();
            }
        });

        root.querySelector<HTMLInputElement>("[data-import-obsidian]")?.addEventListener("change", async (event) => {
            const input = event.currentTarget as HTMLInputElement;
            const files = Array.from(input.files || []);
            if (!files.length) return;
            
            if (settingsBusy.has(input)) return;
            settingsBusy.add(input); input.disabled = true; input.setAttribute("aria-busy", "true");
            let importFailurePhase: "parse" | "persist" = "parse";
            try {
                const parsed = await Promise.all(files.map(async (file) => ({file, text: await file.text()})));
                const habits = [];
                let skipped = 0;
                for (const {file, text} of parsed) {
                    const result = settingsMod.parseObsidianHabitFile(text, file.name);
                    if (result.ok) habits.push(result.habit);
                    else skipped += 1;
                }
                if (!habits.length) {
                    showMessage(t("msg.obsidianNoItems"));
                    if (skipped) showMessage(t("msg.obsidianSkippedFiles", {n: skipped}));
                    return;
                }
                const plan = settingsMod.buildObsidianImportPlan(habits);
                /* T-1427 · R-30.4：应用前统一预览——重名合并与语义损耗先行声明。 */
                const obsidianPreview = summarizeImportPreview(buildObsidianImportPreview(plan, this.store.items.filter((item) => !item.archived).map((item) => item.name)));
                const obsidianWarn = (obsidianPreview.conflictCount ? t("msg.importConflictsWarn", {n: obsidianPreview.conflictCount}) : "") + (obsidianPreview.lossyCount ? t("msg.importLossyNote", {n: obsidianPreview.lossyCount}) : "");
                /* T-1522 重名冲突主动选择：有同名冲突时先出逐项决策面板，不再直接确认导入。 */
                const conflictDecisions = planImportConflicts(
                    plan.habits.map((habit) => ({name: settingsMod.obsidianHabitName(habit), kind: "binary", unit: "次", dateCount: habit.dates.length})),
                    this.store.items.map((item) => ({id: item.id, name: item.name, kind: item.kind, unit: item.unit, archived: item.archived})),
                );
                if (conflictDecisions.length) {
                    settings.importConflictSession = {format: "obsidian-habits", loopPlan: undefined, obsidianPlan: plan, skippedFiles: skipped, decisions: conflictDecisions};
                    this.syncSettingsCompatibilityForRoot(root);
                    this.render(root);
                    return;
                }
                if (!(await openConfirmDialog({
                    title: t("common.confirm"),
                    message: t("msg.obsidianConfirm", {habits: plan.habits.length, events: plan.totalDates}) + obsidianWarn,
                    appearance: this.resolvedAppearance(),
                    palette: this.palette,
                }))) { input.value = ""; return; }
                importFailurePhase = "persist";
                const report = await this.enqueueMutation(async () => {
                    const previousStore = this.store;
                    try {
                        const report = importObsidianHabitsInto(this.store, plan);
                        this.store = report.store;
                        await this.persist();
                        return {itemsCreated: report.itemsCreated, eventsCreated: report.eventsCreated, duplicates: report.duplicates};
                    } catch (error) {
                        /* T-1798：持久化失败统一回滚导入内存。 */
                        this.store = previousStore;
                        throw error;
                    }
                });
                this.invalidateSummary();
                clearAnchorResolveCache();
                showMessage(t("msg.obsidianDone", {items: report.itemsCreated, events: report.eventsCreated, duplicates: report.duplicates}));
                if (skipped) showMessage(t("msg.obsidianSkippedFiles", {n: skipped}));
                this.render();
            } catch (error) {
                this.recordImportFailure("obsidian-import", importFailurePhase);
                settingsFeedback(t(importFailurePhase === "persist" ? "msg.importPersistFail" : "msg.importParseFail"));
            } finally {
                input.value = ""; settingsBusy.delete(input); input.disabled = false; input.removeAttribute("aria-busy");
                (root.querySelector<HTMLInputElement>("[data-import-obsidian]") || input).focus();
            }
        });

        root.querySelector<HTMLElement>("[data-action='export-loop']")?.addEventListener("click", (event) => {
            runSettingsAction(event.currentTarget as HTMLElement, async () => {
                const report = await this.downloadLoopExport();
                if (report.failed > 0) {
                    this.recordDiagnostic("save-failed", "loop-export-save-failed");
                    showMessage(t("msg.loopExportPartial", {failed: report.failed, total: report.files}), 7000, "error");
                }
            });
        });

        root.querySelector<HTMLElement>("[data-action='export-obsidian']")?.addEventListener("click", (event) => {
            runSettingsAction(event.currentTarget as HTMLElement, async () => {
                const report = await downloadObsidianExportFor(this.store);
                if (report.failed > 0) {
                    this.recordDiagnostic("save-failed", "obsidian-export-save-failed");
                    showMessage(t("msg.obsidianExportPartial", {failed: report.failed, total: report.files}), 7000, "error");
                    return;
                }
                showMessage(t("msg.obsidianExportDone", {n: report.files, skipped: report.skippedItems}));
            });
        });

        const modeSelect = root.querySelector<HTMLSelectElement>("[data-setting-dialog-mode]");
        const scaleRow = root.querySelector<HTMLElement>("[data-dialog-scale-row]");
        const fixedRow = root.querySelector<HTMLElement>("[data-dialog-fixed-row]");
        const resetRow = root.querySelector<HTMLElement>("[data-dialog-reset-row]");
        const syncDialogRows = () => {
            if (scaleRow) scaleRow.hidden = this.dialogSizeMode !== "percent";
            if (fixedRow) fixedRow.hidden = this.dialogSizeMode !== "fixed";
            if (resetRow) resetRow.hidden = this.dialogSizeMode !== "auto" || (!this.dialogRect && !this.dialogOffset);
        };
        modeSelect?.addEventListener("change", (event) => {
            const value = (event.currentTarget as HTMLSelectElement).value;
            if (value === "auto" || value === "percent" || value === "fullscreen" || value === "fixed") {
                this.applyPreference(() => {
                    this.dialogSizeMode = value;
                });
                syncDialogRows();
                this.render();
            }
        });
        root.querySelector<HTMLElement>("[data-action='reset-dialog-frame']")?.addEventListener("click", () => {
            this.applyPreference(() => {
                this.dialogRect = undefined;
                this.dialogOffset = undefined;
            });
            this.render();
        });
        root.querySelector<HTMLInputElement>("[data-setting-dialog-scale]")?.addEventListener("change", (event) => {
            const value = Number((event.currentTarget as HTMLInputElement).value);
            if (Number.isFinite(value)) { this.applyPreference(() => { this.dialogScale = Math.min(100, Math.max(50, Math.round(value))); }); this.render(); }
        });
        const bindFixedInput = (selector: string, key: "width" | "height") => {
            root.querySelector<HTMLInputElement>(selector)?.addEventListener("change", (event) => {
                const value = Number((event.currentTarget as HTMLInputElement).value);
                if (Number.isFinite(value)) {
                    this.applyPreference(() => {
                        this.dialogFixedSize = {...this.dialogFixedSize, [key]: key === "width" ? Math.min(2560, Math.max(320, Math.round(value))) : Math.min(2048, Math.max(240, Math.round(value)))};
                    });
                }
            });
        };
        bindFixedInput("[data-setting-dialog-width]", "width");
        bindFixedInput("[data-setting-dialog-height]", "height");

        /* 分类栏与右侧卡片双向同步：桌面纵向 rail、移动端横向 sticky
           rail 共用同一绑定，并在下次重渲染前由 renderInto 释放。 */
        this.settingsNavigationCleanups.set(root, settingsMod.bindSettingsNavigationFor(root, {
            reducedMotion: this.reducedMotion,
            searchSession: this.settingsStateForRoot(root).searchSession,
        }));
    }

    /* 方法体外置于 render/today-bindings.ts（T-022 可选收尾）。 */
    private bindQuickKeyboard(root: HTMLElement) {
        bindQuickKeyboardFor(this as unknown as TodayBindingsHost, root);
    }

    private getQuickTodayItems(): CheckinItem[] {
        return getQuickTodayItems(this.store);
    }

    private renderInsights(root?: HTMLElement): string {
        const insights = root ? this.insightsStateForRoot(root) : {
            insightsItemId: this.insightsItemId, insightsReturnPage: this.insightsReturnPage,
            insightsRange: this.insightsRange, insightsCustomRange: this.insightsCustomRange, insightsItemQuery: this.insightsItemQuery,
        };
        const item = getItemById(this.store, insights.insightsItemId);
        if (!item) return `<div class="lc-checkin lc-checkin--history lc-checkin--insights" data-appearance="${this.resolvedAppearance()}">${renderPageShellHead({title: t("insights.title")})}<div class="lc-checkin__empty" role="status"><div class="lc-checkin__empty-mark" aria-hidden="true">${resolveEffectiveMotion().mascot ? lvMascot("sleep", {class: "lc-checkin__empty-mascot"}) : uiIcon("insight")}</div><div class="lc-checkin__empty-title">${t("insights.empty")}</div><div class="lc-checkin__empty-description">${t("today.emptyOnboardDesc")}</div><div class="lc-checkin__empty-actions"><button class="lc-checkin__text-button" type="button" data-mobile-nav="today" data-action="back">${t("nav.today")}</button></div></div></div>`;
        /* T-1590 范围：28/84/365 预设 + 自定义起止（会话态；custom 起止由 bind 层校验后写入）。 */
        const rangeDays = insights.insightsRange === "28" ? 28 : insights.insightsRange === "365" ? 365 : 84;
        const customEnd = insights.insightsRange === "custom" ? insights.insightsCustomRange?.endDate : undefined;
        const customStart = insights.insightsRange === "custom" ? insights.insightsCustomRange?.startDate : undefined;
        const report = buildHabitInsights(this.store, item.id, {days: rangeDays, startDate: customStart, endDate: customEnd, asOf: currentCalendarDate(), freezePeriods: this.streakFreezePeriods});
        /* T-1295:全历史最长连续走模型单一实现(computeLongestStreaks),窗口最佳之外给用户马拉松视角。 */
        const longestEver = computeLongestStreaks(this.store, currentCalendarDate()).get(item.id) || 0;
        const suggestions = buildCoachingSuggestions(report, (key, params) => t(key, params));
        /* T-1877：证据钻取——每条建议附带真实事实样本，样本不足如实标注。 */
        const coachingEvidence = buildCoachingEvidence(this.store, item, dateKey(currentCalendarDate()), Math.min(28, rangeDays));
        const evidenceRows = coachingEvidence.recent.map((sample) => {
            const stateKey = sample.skipped ? "insights.evidenceSkipped" : sample.completed ? "insights.evidenceDone" : "insights.evidenceMissed";
            return `<li class="lc-checkin__coaching-evidence-row is-${sample.skipped ? "skip" : sample.completed ? "done" : "missed"}"><time>${escapeHtml(sample.date)}</time><span>${t(stateKey)}</span><small>${escapeHtml(formatNumber(sample.progress))}/${escapeHtml(formatNumber(sample.target))}${escapeHtml(sample.unit)}</small></li>`;
        }).join("");
        const evidenceBlock = `<details class="lc-checkin__coaching-evidence" data-coaching-evidence><summary>${t("insights.evidenceTitle")}<small>${coachingEvidence.sufficient ? t("insights.evidenceSufficient", {n: coachingEvidence.eligibleDays}) : t("insights.evidenceInsufficient", {n: coachingEvidence.eligibleDays, min: COACHING_EVIDENCE_MIN_DAYS})}</small></summary><p class="lc-checkin__coaching-evidence-summary">${escapeHtml(t("insights.evidenceRange", {start: coachingEvidence.startDate, end: coachingEvidence.endDate, done: coachingEvidence.completedDays, skipped: coachingEvidence.skippedDays, missed: coachingEvidence.missedDays}))}</p>${evidenceRows ? `<ul class="lc-checkin__coaching-evidence-list">${evidenceRows}</ul>` : `<p class="review-scope-note">${t("insights.evidenceEmpty")}</p>`}</details>`;
        const rate = report.aggregates.completionRate === null ? t("review.quotaNone") : `${report.aggregates.completionRate}%`;
        const weekRows = report.weeklyTrend.slice(-6).map((week) => {
            const scheduledDays = week.eligibleScheduledDays || week.scheduledDays;
            const value = scheduledDays > 0 ? `${week.completedDays}/${t("insights.weekDays", {n: scheduledDays})}` : t("insights.off");
            /* T-1591：周行钻取——跳记录页该周起始日（单日落点，周视图用户在记录页切换）。 */
            return `<button class="lc-checkin__insight-row" type="button" data-insight-week="${escapeHtml(week.startDate)}" title="${escapeHtml(`${week.label}，${t("insights.dayJumpHint")}`)}" aria-label="${escapeHtml(`${week.label} ${value}，${t("insights.dayJumpHint")}`)}"><span>${escapeHtml(week.label)}</span><strong>${escapeHtml(value)}</strong></button>`;
        }).join("");
        /* T-1590 项目选择器：含归档项目（option 标注，可回看只读洞察）；>8 项时加 IME 安全搜索框。 */
        const insightItems = this.store.items.slice().sort((left, right) => left.name.localeCompare(right.name, "zh-CN"));
        const archivedSuffix = `（${t("insights.archivedSuffix")}）`;
        const pickerOptions = insightItems.filter((entry) => entry.id === item.id || !insights.insightsItemQuery || entry.name.toLocaleLowerCase().includes(insights.insightsItemQuery.toLocaleLowerCase()));
        const itemSearch = insightItems.length > 8 ? `<input class="lc-checkin__insight-item-search" type="search" data-insight-item-search value="${escapeHtml(insights.insightsItemQuery)}" placeholder="${escapeHtml(t("insights.itemSearchPlaceholder"))}" aria-label="${escapeHtml(t("insights.itemSearchPlaceholder"))}" autocomplete="off" />` : "";
        const itemPicker = insightItems.length > 1 ? `<div class="lc-checkin__insight-picker"><label><span>${t("insights.picker")}</span><select data-insight-item aria-label="${t("insights.picker")}">${pickerOptions.map((entry) => `<option value="${escapeHtml(entry.id)}" ${entry.id === item.id ? "selected" : ""}>${/^(?:https:\/\/|data:image\/)/i.test(entry.icon) ? "" : `${escapeHtml(entry.icon)} `}${escapeHtml(entry.name)}${entry.archived ? escapeHtml(archivedSuffix) : ""}</option>`).join("")}${pickerOptions.length ? "" : `<option value="">${escapeHtml(t("insights.itemSearchNone"))}</option>`}</select></label>${itemSearch}</div>` : "";
        /* T-1590 范围切换：复用回顾页 range-tabs 视觉；custom 展开起止输入（bind 层校验写入会话态）。 */
        const rangeTabs = `<div class="lc-checkin__range-tabs" role="group" aria-label="${escapeHtml(t("insights.rangeAria"))}">${(["28", "84", "365", "custom"] as const).map((range) => `<button type="button" data-insight-range="${range}" aria-pressed="${insights.insightsRange === range}">${range === "custom" ? t("insights.rangeCustom") : t("insights.rangeDays", {n: Number(range)})}</button>`).join("")}</div>${insights.insightsRange === "custom" ? `<div class="lc-checkin__insight-custom-range"><label><span>${t("insights.rangeStart")}</span><input type="date" data-insight-range-start value="${escapeHtml(insights.insightsCustomRange?.startDate || "")}" min="2000-01-01" max="${escapeHtml(dateKey(currentCalendarDate()))}" aria-label="${escapeHtml(t("insights.rangeStart"))}" /></label><label><span>${t("insights.rangeEnd")}</span><input type="date" data-insight-range-end value="${escapeHtml(insights.insightsCustomRange?.endDate || "")}" min="2000-01-01" max="${escapeHtml(dateKey(currentCalendarDate()))}" aria-label="${escapeHtml(t("insights.rangeEnd"))}" /></label></div>` : ""}`;
        /* T-1223 反内疚：连续归位不表述为清零——跳过与中断后重新开始不丢历史。 */
        const restartNote = report.currentStreak === 0 && report.longestStreak > 0 ? `<div class="lc-checkin__insight-restart" role="note">${t("insights.streakRestart")}</div>` : "";
        /* R-18.3a · R-A18：66 天成熟度刻度——首条记录至今对照自动性研究中位数（66 天为参考值非标准）。 */
        const firstRecordDay = (this.store.events || []).reduce((minimum, event) => event.itemId === item.id && event.localDate < minimum ? event.localDate : minimum, "9999-12-31");
        const maturityDays = firstRecordDay === "9999-12-31" ? 0 : daysBetweenHalfOpen(firstRecordDay, dateKey(currentCalendarDate())) ?? 0;
        const maturityPercent = Math.min(100, Math.round((maturityDays / 66) * 100));
        const adoptionFor = (suggestionId: string, target: CheckinItem, todayKey: string): SuggestionAdoptionPlan => {
            const current = getItemRevisionForDate(target, calendarDateFromKey(todayKey));
            const suggestionTarget = current.kind === "binary" ? 1 : Math.max(1, Math.round(current.target * 0.8));
            return planSuggestionAdoption(target, adoptionInputForSuggestion(suggestionId, 4, suggestionTarget), todayKey);
        };
        const coaching = suggestions.length ? `<section class="lc-checkin__insight-section"><div class="lc-checkin__insight-heading"><h2>${t("insights.coaching")}</h2><small>${t("insights.coachingHint")}</small></div><div class="lc-checkin__coaching-list" role="list">${suggestions.map((suggestion) => {
            const adoption = adoptionFor(suggestion.id, item, dateKey(currentCalendarDate()));
            const adoptButton = adoption.revision
                ? `<button class="lc-checkin__text-button" type="button" data-adopt-suggestion="${escapeHtml(suggestion.id)}" data-adopt-effective="${escapeHtml(adoption.effectiveDate)}" title="${escapeHtml(t("insights.adoptHint"))}">${t("insights.adoptAction")}</button>`
                : "";
            return `<div class="lc-checkin__coaching-item is-${suggestion.tone}" role="listitem" data-coaching-id="${escapeHtml(suggestion.id)}"><div><strong>${escapeHtml(suggestion.title)}</strong><span>${escapeHtml(suggestion.detail)}</span></div><small>${escapeHtml(suggestion.evidence)}</small>${item.archived ? "" : `<div class="lc-checkin__coaching-actions"><button class="lc-checkin__text-button" type="button" data-insight-records="${escapeHtml(item.id)}">${t("insights.coachingEvidence")}</button><button class="lc-checkin__text-button" type="button" data-insight-edit-rules="${escapeHtml(item.id)}">${t("insights.coachingAdjust")}</button>${adoptButton}</div>`}</div>`;
        }).join("")}</div>${evidenceBlock}</section>` : "";
        /* T-1609：戒除类日格用守住/破戒词表——二值守住日不显示「0/1」这类至少型读数。 */
        const initialFocusDate = report.days.find((day) => day.isToday)?.date || report.days[report.days.length - 1]?.date;
        const insightGrid = report.days.map((day) => {
            const atMost = day.direction === "atMost";
            const statusText = atMost && day.status === "complete" ? (day.isToday ? t("insights.atMostHolding") : t("insights.atMostKept"))
                : atMost && day.status === "missed" && day.progress > 0 ? t("insights.atMostBreach")
                    : day.status === "complete" ? t("insights.complete")
                        : day.status === "partial" ? t("insights.partial")
                        : day.status === "missed" ? t("insights.missed")
                            : day.status === "pending" ? t("insights.noRecord")
                                : day.status === "unavailable" ? t("insights.unavailable") : t("insights.off");
            const detail = atMost && day.kind === "binary" && day.progress === 0 ? t("insights.noRecord") : `${day.progress}/${day.target} ${day.unit}`;
            const label = `${day.date}，${statusText}${day.skipped ? `（${t("today.skipBadge")}）` : ""}，${detail}`;
            /* T-1591：日历格键盘/触屏钻取——button 化点击跳记录页对应日期（aria-label 保留完整状态读数）。 */
            return `<button class="lc-checkin__insight-day is-${day.status}${day.isToday ? " is-today" : ""}" type="button" data-insight-day="${escapeHtml(day.date)}" title="${escapeHtml(label)}" aria-label="${escapeHtml(`${label}，${t("insights.dayJumpHint")}`)}"${day.isToday ? ` aria-current="date"` : ""} tabindex="${day.date === initialFocusDate ? "0" : "-1"}"></button>`;
        }).join("");
        /* T-1591：计算口径按项目类型明示——配额=窗口累计、戒除/上限=守住读数、排期类=机会日分母。 */
        const scopeLine = item.schedule?.type === "quota" ? t("insights.scopeNoteQuota")
            : item.direction === "atMost" ? t("insights.scopeNoteAtMost")
                : t("insights.scopeNoteScheduled");
        const saturationCard = report.saturation ? `<div class="lc-checkin__habit-saturation-banner" data-habit-stage="${report.saturation.stage}"><div class="lc-checkin__habit-saturation-head"><span class="lc-checkin__habit-stage-badge is-${report.saturation.stage}">${t(`habit.stage.${report.saturation.stage}`)}</span><strong>${t("habit.saturationScore")}：${report.saturation.saturationScore}/100</strong><small>${t("habit.saturationTarget")}</small></div><div class="lc-checkin__habit-saturation-track"><div class="lc-checkin__habit-saturation-fill is-${report.saturation.stage}" style="width: ${report.saturation.saturationScore}%"></div></div><p class="lc-checkin__habit-saturation-hint">${escapeHtml(t(report.saturation.stageHintKey))}</p></div>` : "";
        const eligibleStrengthDays = report.days.filter((day) => day.status !== "off" && day.status !== "unavailable");
        const insightFreq = scheduleFrequency(getItemRevisionForDate(item, currentCalendarDate()).schedule);
        const endExclusiveKey = dateKey(new Date(calendarDateFromKey(report.endDate).getTime() + 86_400_000));
        const insightScoreSeries = buildHabitScoreSeries(
            collectHabitScoreDays(this.store, item, report.startDate, endExclusiveKey, this.streakFreezePeriods),
            insightFreq,
        );
        const strengthEma = summarizeHabitScoreSeries(insightScoreSeries, insightFreq);
        const strengthBarMarkup = eligibleStrengthDays.length ? renderHabitStrengthBar(strengthEma, {
            title: t("insights.strengthBarTitle"),
            stageLabels: {strong: t("insights.strengthStageStrong"), growing: t("insights.strengthStageGrowing"), seed: t("insights.strengthStageSeed")},
        }) : "";
        const weakestDayDiag = diagnoseWeakestDayOfWeek(this.store, {days: Math.max(14, report.days.length), itemId: item.id, asOf: currentCalendarDate()});
        const weakestDayMarkup = weakestDayDiag?.hasWeakness
            ? `<p class="review-scope-note" data-insight-weakest-day="${weakestDayDiag.weakestDay.dayOfWeek}">💡 ${escapeHtml(t("insights.weakestDayBadge", {day: t(`date.wd${weakestDayDiag.weakestDay.dayOfWeek}`), rate: weakestDayDiag.weakestDay.rate, completed: weakestDayDiag.weakestDay.completed, scheduled: weakestDayDiag.weakestDay.scheduled}))} · ${escapeHtml(t(weakestDayDiag.weakestDay.dayOfWeek === 0 || weakestDayDiag.weakestDay.dayOfWeek === 6 ? "insights.weakestDayAdviceWeekend" : "insights.weakestDayAdviceWeekday"))}</p>`
            : "";
        return `<div class="lc-checkin lc-checkin--history lc-checkin--insights" data-appearance="${this.resolvedAppearance()}">${renderPageShellHead({eyebrowHtml: `<span class="lc-checkin__insight-icon" aria-hidden="true">${renderIconMarkup(item.icon)}</span><span>${escapeHtml(item.group || t("insights.title"))}</span>`, title: item.name})}${rangeTabs}${itemPicker}<div class="lc-checkin__insight-stats${!rate ? " lc-checkin__insight-stats--empty" : ""}"><div><strong>${rate}</strong><span>${t("insights.rate")}</span></div><div><strong>${report.currentStreak}</strong><span>${t("insights.currentStreak")}</span></div><div><strong>${report.longestStreak}</strong><span>${t("insights.bestStreak")}</span></div><div><strong>${longestEver}</strong><span>${t("insights.longestEver")}</span></div><div><strong>${report.maturity}%</strong><span>${t("insights.maturity")}</span></div></div>${saturationCard}${strengthBarMarkup}${weakestDayMarkup}<small class="lc-checkin__insight-denominator" role="note">${t("insights.denominatorNote")}${t("insights.scopeNotePrefix")}${escapeHtml(scopeLine)}</small><div class="lc-checkin__insight-actions">${item.archived ? "" : `<button class="lc-checkin__text-button" type="button" data-insight-records="${escapeHtml(item.id)}">${t("insights.viewRecords")}</button><button class="lc-checkin__text-button" type="button" data-insight-edit-rules="${escapeHtml(item.id)}">${t("insights.editRules")}</button>`}<button class="lc-checkin__text-button" type="button" data-insight-export-csv="${escapeHtml(item.id)}" aria-label="${escapeHtml(t("insights.exportCsvAria"))}">${t("insights.exportCsv")}</button>${item.archived ? `<button class="lc-checkin__text-button" type="button" data-insight-archived="${escapeHtml(item.id)}" aria-label="${escapeHtml(t("insights.archivedViewAria"))}">${t("insights.archivedView")}</button>` : ""}</div>${restartNote}<section class="lc-checkin__insight-section"><div class="lc-checkin__insight-heading"><h2>${t("insights.window")}</h2><small>${t("review.rhythmRange", {start: report.startDate, end: report.endDate})}${item.schedule?.type === "quota" ? ` · ${t("insights.quotaWindowNote")}` : ""}</small><div class="lc-checkin__insight-legend" role="list" aria-label="${t("insights.legendAria")}"><span role="listitem"><i class="is-complete" aria-hidden="true"></i>${t("insights.complete")}</span><span role="listitem"><i class="is-partial" aria-hidden="true"></i>${t("insights.partial")}</span><span role="listitem"><i class="is-missed" aria-hidden="true"></i>${t("insights.missed")}</span><span role="listitem"><i class="is-pending" aria-hidden="true"></i>${t("insights.noRecord")}</span><span role="listitem"><i class="is-off" aria-hidden="true"></i>${t("insights.off")}</span></div></div><div class="lc-checkin__insight-grid-scroll"><div class="lc-checkin__insight-grid" role="group" aria-label="${t("insights.window")}">${insightGrid}</div></div><div class="lc-checkin__insight-grid-range"><span>${report.startDate}</span><span>${report.endDate}</span></div></section><section class="lc-checkin__insight-section"><h2>${t("insights.weeklyTrend")}</h2>${weekRows || `<div class="lc-checkin__history-empty">${t("insights.notEnough")}</div>`}</section><section class="lc-checkin__insight-section"><div class="lc-checkin__insight-heading"><h2>${t("insights.maturityBarTitle")}</h2><small>${t("insights.maturityBarHint")}</small></div><div class="lc-checkin__maturity-bar" role="progressbar" aria-label="${escapeHtml(t("insights.maturityBarTitle"))}" aria-valuemin="0" aria-valuemax="66" aria-valuenow="${Math.min(maturityDays, 66)}" aria-valuetext="${escapeHtml(t("insights.maturityDays", {n: maturityDays}))}"><span style="width:${maturityPercent}%"></span></div><small class="lc-checkin__maturity-days">${t("insights.maturityDays", {n: maturityDays})}</small></section>${coaching}</div>`;
    }

    /* 手机端顶栏（T-118 用户反馈）：导航全部归底栏（顶栏页签与底栏完全重复），
       顶栏只保留 关闭 + 页面标题 + 今日进度，单行尽量矮。 */
    private renderMobileTopbar(page: CheckinPageId): string {
        const progress = page === "today" ? this.todayProgressLabel() : "";
        /* Root pages use one close action; nested pages replace it with Back.
           Rendering both controls consumed the entire left rail on phones and
           made the centred title look offset. */
        const contextBackAction = page === "editor" ? "back"
            : page === "insights" || page === "archived" || page === "occasions" ? "back" : "";
        const leadingAction = contextBackAction
            ? `<button class="lc-checkin__topbar-context" type="button" data-action="${contextBackAction}" aria-label="${t("common.back")}" title="${t("common.back")}">${uiIcon("back")}</button>`
            : `<button class="lc-checkin__topbar-close" type="button" data-action="close-dialog" aria-label="${t("common.close")}">${uiIcon("close")}</button>`;
        const trailingClose = contextBackAction
            ? `<button class="lc-checkin__topbar-close" type="button" data-action="close-dialog" aria-label="${t("common.close")}">${uiIcon("close")}</button>`
            : "";
        const trailingAction = page === "occasions"
            ? `<button class="lc-checkin__topbar-context" type="button" data-action="new-occasion" aria-label="${t("occ.newAria")}" title="${t("occ.newAria")}">${uiIcon("add")}</button>${trailingClose}`
            : trailingClose;
        return `<div class="lc-checkin__mobile-topbar" data-appearance="${this.resolvedAppearance()}" data-palette="${this.palette}" data-page="${page}"><div class="lc-checkin__topbar-leading">${leadingAction}</div><strong class="lc-checkin__topbar-title">${this.getPageTitle(page)}</strong><div class="lc-checkin__topbar-trailing">${progress ? `<span class="lc-checkin__topbar-meta" role="status" aria-label="${t("today.progressAria")}">${progress}</span>` : ""}${trailingAction}</div></div>`;
    }

    private renderMobileNav(page: CheckinPageId, moreActive = false): string {
        const entries = [["today", t("nav.today"), "home"], ["review", t("nav.review"), "summary"], ["record", t("nav.record"), "add"], ["more", t("nav.more"), "more"]] as const;
        const isSelected = (navPage: string) => navPage === "today" ? page === "today"
            : navPage === "review" ? page === "review" || page === "insights"
            : navPage === "record" ? page === "editor"
            : navPage === "more" ? page === "more" || moreActive || page === "settings" || page === "archived" || page === "occasions"
            : page === navPage;
        if (this.isMobileFrontend) {
            return `<nav class="lc-checkin__mobile-nav lc-checkin__mobile-nav--compact" aria-label="${t("app.navAria")}">${entries.map(([navPage, label, icon]) => `<button type="button" data-mobile-nav="${navPage}" class="${navPage === "record" ? "lc-checkin__mobile-nav-add " : ""}${isSelected(navPage) ? "is-selected" : ""}" aria-current="${isSelected(navPage) ? "page" : "false"}" aria-label="${label}" title="${label}"><span>${uiIcon(icon)}</span><small>${label}</small></button>`).join("")}</nav>`;
        }
        return `<nav class="lc-checkin__mobile-nav" aria-label="${t("app.navAria")}">${entries.map(([navPage, label, icon]) => `<button type="button" data-mobile-nav="${navPage}" class="${navPage === "record" ? "lc-checkin__mobile-nav-add " : ""}${isSelected(navPage) ? "is-selected" : ""}" aria-current="${isSelected(navPage) ? "page" : "false"}" aria-label="${label}" title="${label}"><span>${uiIcon(icon)}</span><small>${label}</small></button>`).join("")}</nav>`;
    }
    /* 顶栏进度：与今日页口径一致（未归档 + 当日可用 + 当日排期）。 */
    private todayProgressLabel(): string {
        const date = currentCalendarDate();
        const items = this.store.items.filter((item) => !item.archived && isItemAvailableOnDate(item, date) && isScheduledToday(item, date));
        if (!items.length) return "";
        const done = items.filter((item) => isComplete(this.store, item, date)).length;
        return `${done}/${items.length}`;
    }

    /* Desktop-wide containers show a labelled left rail instead of the bottom bar.
       Both use data-mobile-nav so one binding covers them. */
    private renderRail(page: CheckinPageId, moreActive = false): string {
        const entries = [["today", t("nav.today"), "home"], ["review", t("nav.review"), "summary"], ["record", t("nav.record"), "add"], ["more", t("nav.more"), "more"]] as const;
        const isSelected = (navPage: string) => navPage === "today" ? page === "today"
            : navPage === "review" ? page === "review" || page === "insights"
            : navPage === "record" ? page === "editor"
            : navPage === "more" ? page === "more" || moreActive || page === "settings" || page === "archived" || page === "occasions"
            : page === navPage;
        return `<nav class="lc-checkin__rail" aria-label="${t("app.navAria")}">${entries.map(([railPage, label, icon]) => `<button type="button" data-mobile-nav="${railPage}" class="${isSelected(railPage) ? "is-selected" : ""}" aria-current="${isSelected(railPage) ? "page" : "false"}" aria-label="${label}" title="${label}"><span>${uiIcon(icon)}</span><small>${label}</small></button>`).join("")}</nav>`;
    }

    /* 桌面顶栏与移动端统一收敛为 4 项一级导航：今日 | 回顾 | 记录 | 更多；重要日子中心从今日胶囊/回顾/更多进入。 */
    private renderTopNav(root: HTMLElement, page: CheckinPageId, moreActive = false): string {
        const entries = [["today", t("nav.today"), "home"], ["review", t("nav.review"), "summary"], ["record", t("nav.record"), "add"], ["more", t("nav.more"), "more"]] as const;
        const isSelected = (navPage: string) => navPage === "today" ? page === "today"
            : navPage === "review" ? page === "review" || page === "insights"
            : navPage === "record" ? page === "editor"
            : navPage === "more" ? page === "more" || moreActive || page === "settings" || page === "archived" || page === "occasions"
            : page === navPage;
        const ownsDialogChrome = Boolean(this.quickDialog) && root === this.quickDialogElement && !this.isMobileFrontend;
        const fullscreen = ownsDialogChrome
            ? `<button class="lc-checkin__topnav-action" type="button" data-action="toggle-fullscreen" aria-label="${t(this.quickDialogFullscreen ? "common.exitFullscreen" : "common.fullscreen")}" title="${t(this.quickDialogFullscreen ? "common.exitFullscreen" : "common.fullscreen")}">${uiIcon("expand")}</button>`
            : "";
        const dialogActions = ownsDialogChrome
            ? `<div class="lc-checkin__topnav-actions">${fullscreen}<button class="lc-checkin__topnav-action" type="button" data-action="close-dialog" aria-label="${t("common.closeQuickWindow")}" title="${t("common.closeQuickWindow")}">${uiIcon("close")}</button></div>`
            : "";
        const avatar = this.avatarImage
            ? `<img src="${escapeHtml(this.avatarImage)}" alt="" width="34" height="34" decoding="async" />`
            : `<span class="lv-dialog-title-icon"><svg class="lc-checkin__icon" aria-hidden="true" style="width:14px;height:14px;color:var(--b3-theme-on-primary, #fff);"><use xlink:href="#iconLvCheckin"></use></svg></span>`;
        return `<nav class="lc-checkin__topnav" aria-label="${t("app.navAria")}"><span class="lc-checkin__topnav-brand"><span class="lc-checkin__topnav-avatar" aria-hidden="true">${avatar}</span>${t("dock.title")}</span><div class="lc-checkin__topnav-tabs-wrap"><div class="lc-checkin__topnav-tabs" data-nav-scroller data-prevent-swipe="true">${entries.map(([navPage, label, icon]) => `<button type="button" data-mobile-nav="${navPage}" class="${isSelected(navPage) ? "is-selected" : ""}" aria-current="${isSelected(navPage) ? "page" : "false"}" aria-label="${label}" title="${label}"><span>${uiIcon(icon)}</span><small>${label}</small></button>`).join("")}</div></div>${dialogActions}</nav>`;
    }

    /* 8.6 连续记录：按项目统计当前连续打卡天数（自然日粒度，从事件推导，结合休假冷冻期守护）。 */
    private computeStreaks(): Map<string, number> {
        return computeStreaksValue(this.store, this.streakFreezePeriods);
    }

    /** T-1424 首次成功旅程推进：阶段实际变化才落盘（幂等事件零写入）。 */
    private advanceFirstSuccess(event: "item-created" | "record-done" | "feedback-shown" | "review-visited" | "skip-guidance"): void {
        const next = transitionFirstSuccess(this.firstSuccessState, event);
        if (next === this.firstSuccessState) return;
        this.applyPreference(() => {
            this.firstSuccessState = next;
        });
    }

    firstSuccessSkipGuidance(): void {
        this.advanceFirstSuccess("skip-guidance");
        this.render();
    }

    /** T-1432 · R-A8：应用命名保存视图——相对天数解析为显式区间，来源随视图切换。 */
    applySavedView(id: string): void {
        const view = this.savedViews.find((entry) => entry.id === id);
        if (!id || !view) {
            this.applyPreference(() => {
                this.summaryCustomRange = undefined;
                this.reportSource = "";
            });
            this.render();
            return;
        }
        this.applyPreference(() => {
            this.activeSavedViewId = view.id;
            if (view.scope.range.kind === "relative-days") {
                const today = dateKey(new Date());
                const start = addDays(today, -(view.scope.range.days - 1));
                this.summaryCustomRange = start ? {startDate: start, endDate: today} : undefined;
            } else {
                this.summaryCustomRange = undefined;
            }
            this.reportSource = view.scope.sources[0] || "";
        });
        this.render();
    }

    saveCurrentView(rawName: string): void {
        const name = rawName.trim().slice(0, 60);
        if (!name) return;
        if (this.savedViews.length >= 10) {
            showMessage(t("msg.savedViewLimit"), 2600);
            return;
        }
        let days: number;
        if (this.summaryCustomRange) {
            days = (daysBetweenHalfOpen(this.summaryCustomRange.startDate, this.summaryCustomRange.endDate) ?? 0) + 1;
        } else {
            days = this.summaryRange === "day" ? 1 : this.summaryRange === "week" ? 7 : 30;
        }
        const scope = normalizeViewScope({version: 1, range: {kind: "relative-days", days}, itemIds: [], groups: [], sources: this.reportSource ? [this.reportSource] : [], status: "all"}).scope;
        const view = {id: makeId("view"), name, scope};
        this.applyPreference(() => {
            this.savedViews = [...this.savedViews, view];
            this.activeSavedViewId = view.id;
        }, () => showMessage(t("msg.savedViewSaved", {name}), 2200));
        this.render();
    }

    deleteSavedView(id: string): void {
        this.applyPreference(() => {
            this.savedViews = this.savedViews.filter((entry) => entry.id !== id);
            if (this.activeSavedViewId === id) this.activeSavedViewId = undefined;
        });
        this.render();
    }

    /** T-1416：把预设渲染块追加进当前编辑器文档末尾；拿不到编辑器则降级提示（fail-closed）。 */
    private async insertCheckinBlockPreset(id: string): Promise<void> {
        const preset = getBlockPreset(id);
        if (!preset) return;
        const editor = (this.app as {getCurrentEditor?: () => {editor?: {protyle?: {block?: {rootID?: string}}}} | undefined} | undefined)?.getCurrentEditor?.();
        const rootID = editor?.editor?.protyle?.block?.rootID;
        if (!rootID) {
            showMessage(t("blockPreset.noEditor"), 2600);
            return;
        }
        try {
            const response = await fetchSyncPost("/api/block/insertBlock", {data: blockPresetMarkdown(preset), dataType: "markdown", parentID: rootID});
            if (!response || response.code !== 0) throw new Error(response?.msg || "insert-block-failed");
            showMessage(t("blockPreset.inserted"), 2200);
        } catch {
            showMessage(t("msg.saveFailedShort"), 2600);
        }
    }

    /** T-1421 安静时段判定：由当前时间与偏好窗口决定；只影响呈现强度。 */
    private isReminderQuietNow(): boolean {
        const now = new Date();
        return isWithinQuietHours(now.getHours() * 60 + now.getMinutes(), this.reminderQuietHours);
    }

    /* T-1442：各来源当日已写入事件数——外部协作效果在设置面板头部一屏可见。 */
    private sourceTodayCounts(): Record<string, number> {
        const today = dateKey(currentCalendarDate());
        const tomorrow = dateKey(new Date(currentCalendarDate().getFullYear(), currentCalendarDate().getMonth(), currentCalendarDate().getDate() + 1));
        const counts: Record<string, number> = {};
        for (const event of getEventsInDateRange(this.store, today, tomorrow)) {
            /* 健康收件箱复用公开 api 来源，按 canonical health: 身份单独投影，
               避免健康卡片漏计，也避免把 Task Horizon 等 API 写入算进健康。 */
            const source = event.source === "api" && typeof event.externalRef === "string" && event.externalRef.startsWith("health:") ? "health" : event.source;
            const normalizedSource = source === "api" && typeof event.externalRef === "string" && event.externalRef.startsWith("notequery:") ? "notequery" : source;
            counts[normalizedSource] = (counts[normalizedSource] || 0) + 1;
        }
        return counts;
    }

    /* 方法体外置于 render/fragments.ts（T-022）；壳内仅保留连续记录状态赋值。 */
    private renderToday(root?: HTMLElement): string {
        if (this.storageReady && !this.disposed && !this.disposing && Date.now() - this.taskHorizonLastRefreshAt > 8000) {
            void this.refreshOccasionsAndTaskHorizonBridge();
        }
        const today = root ? this.todayStateForRoot(root) : undefined;
        this.currentStreaks = this.computeStreaks();
        let bestStreakId = "";
        let bestStreak = 0;
        for (const [id, streak] of this.currentStreaks) {
            if (streak > bestStreak) { bestStreak = streak; bestStreakId = id; }
        }
        this.bestStreakItem = bestStreakId ? this.store.items.find((item) => item.id === bestStreakId) : undefined;
        this.bestStreakValue = bestStreak;
        return renderTodayView({
            store: this.store,
            streakFreezePeriods: this.streakFreezePeriods,
            streakRepairs: scanStreakRepairOpportunities(this.store, currentCalendarDate()),
            focusTimerItemId: this.focusTimerState?.itemId,
            activeFocusItemId: this.activeFocusItemId,
            activeFocusAdapterId: this.activeFocusAdapter?.id,
            occasionStore: this.occasionStore,
            currentStreaks: this.currentStreaks,
            bestStreakItem: this.bestStreakItem,
            bestStreakValue: this.bestStreakValue,
            bulkMode: today?.bulkMode ?? this.bulkMode,
            bulkSelected: today?.bulkSelected ?? this.bulkSelected,
            todaySortMode: this.todaySortMode,
            expandedExactEntries: today?.expandedExactEntries ?? this.expandedExactEntries,
            todayGroupMode: this.todayGroupMode,
            collapsedTodayGroups: this.collapsedTodayGroups,
            completedCollapsed: this.completedCollapsed,
            pendingOnly: this.pendingOnly,
            todayQuery: root ? this.todayQueryForRoot(root) : this.todayQuery,
            weekStripVisible: this.weekStripVisible,
            lastExportAt: this.lastExportAt,
            saveState: this.saveState,
            recentRecord: this.recentRecord,
            celebration: this.celebration,
            supportsCustomTab: this.supportsCustomTab,
            appearance: this.resolvedAppearance(),
            reducedMotion: this.reducedMotion,
            reminderUserActions: this.reminderUserActions,
            priorityReminderExpanded: today?.priorityReminderExpanded ?? this.priorityReminderExpanded,
            focusAvailable: Boolean(this.focusTimerProvider),
            reminderQuiet: this.isReminderQuietNow(),
            firstSuccessSkipped: isFirstSuccessSuppressed(this.firstSuccessState),
            quickEntryNlp: this.quickEntryNlp,
            quickEntryCancelled: [...(today?.quickEntryCancelled ?? this.quickEntryCancelled)],
            todayLifelogFoldOpen: today?.todayLifelogFoldOpen,
            ecosystemActivityOpen: (today as unknown as {ecosystemActivityOpen?: boolean})?.ecosystemActivityOpen,
            todayAiPolishedSummary: this.todayAiPolishedSummary,
            todayAiPolishLoading: this.todayAiPolishLoading,
            todayAiPolishGuide: this.todayAiPolishGuide,
            aiDestinationLabel: typeof resolveCheckinAiDestinationInfo === "function" ? resolveCheckinAiDestinationInfo().label : undefined,
            taskHorizonTodayTasks: this.taskHorizonTodayTasks,
            taskHorizonAvailable: isTaskHorizonAvailable(),
            taskHorizonTodayMixed: this.taskHorizonTodayMixed,
            federatedOccasions: this.occasionFederationEnabled ? this.getActiveFederatedOccasions(3) : [],
        });
    }

    /* 方法体外置于 render/fragments.ts（T-022）。 */
    private renderOccasionSection(date: Date): string {
        return renderOccasionBannerView(
            this.occasionStore,
            date,
            this.taskHorizonTodayMixed ? this.taskHorizonTodayTasks : [],
            this.taskHorizonTodayMixed && isTaskHorizonAvailable(),
            this.occasionFederationEnabled ? this.getActiveFederatedOccasions(3) : [],
        );
    }

    private renderSaveStatus(): string {
        return renderSaveStatusView(this.saveState);
    }

    private renderSyncNotice(): string {
        return renderSyncNoticeView(this.syncNoticeTimer !== undefined);
    }

    private renderTodayGroups(items: CheckinItem[], date: Date): string {
        const groups = new Map<string, CheckinItem[]>();
        items.forEach((item) => {
            const key = this.getTodayGroupKey(item);
            const group = groups.get(key);
            if (group) group.push(item);
            else groups.set(key, [item]);
        });
        const order = this.todayGroupMode === "priority"
            ? ["high", "medium", "low"]
            : this.todayGroupMode === "time" ? ["morning", "afternoon", "evening", "any"] : [];
        const entries = [...groups.entries()].sort(([left], [right]) => {
            if (order.length) return order.indexOf(left) - order.indexOf(right);
            if (left === t("review.ungrouped")) return 1;
            if (right === t("review.ungrouped")) return -1;
            return left.localeCompare(right, "zh-CN");
        });
        return entries.map(([key, groupItems]) => {
            const stateKey = `${this.todayGroupMode}:${key}`;
            const collapsed = this.collapsedTodayGroups.has(stateKey);
            return `<section class="lc-checkin__group">
                <button class="lc-checkin__group-header" type="button" data-group-toggle="${escapeHtml(stateKey)}" aria-expanded="${!collapsed}">
                    <span>${escapeHtml(this.getTodayGroupLabel(key))}</span><em>${groupItems.length}</em><i>${collapsed ? "⌄" : "⌃"}</i>
                </button>
                <div class="lc-checkin__group-items${groupItems.length === 1 ? " lc-checkin__group-items--single" : groupItems.length === 2 ? " lc-checkin__group-items--pair" : ""}" ${collapsed ? "hidden" : ""}>${groupItems.map((item) => this.renderItem(item, date)).join("")}</div>
            </section>`;
        }).join("");
    }

    private getTodayGroupKey(item: CheckinItem): string {
        if (this.todayGroupMode === "none") return "__all__";
        if (this.todayGroupMode === "priority") return item.priority || "medium";
        if (this.todayGroupMode === "time") return item.timeSlot || "any";
        return item.group?.trim() || t("review.ungrouped");
    }

    private getTodayGroupLabel(key: string): string {
        if (this.todayGroupMode === "none") return t("today.pendingItems");
        if (this.todayGroupMode === "priority") return t(PRIORITY_LABELS[key as CheckinPriority] || PRIORITY_LABELS.medium);
        if (this.todayGroupMode === "time") return t(TIME_SLOT_LABELS[key as CheckinTimeSlot] || TIME_SLOT_LABELS.any);
        return key;
    }

    /* 方法体外置于 render/review.ts（T-022）。 */
private renderReview(root: HTMLElement, analyticsSnapshot?: AnalyticsSnapshot): string {
        const snapshot: AnalyticsSnapshot = analyticsSnapshot ?? buildAnalyticsSnapshot(this.store, currentCalendarDate());
        const review = typeof this.reviewStateForRoot === "function" && root
            ? this.reviewStateForRoot(root)
            : {
                historyMonth: this.historyMonth,
                selectedHistoryDate: this.selectedHistoryDate,
                summaryRange: this.summaryRange,
                summaryCustomRange: this.summaryCustomRange,
                reviewWorkspace: this.reviewWorkspace,
                historyItemId: this.historyItemId,
                historyScope: this.historyScope,
                historyPage: this.historyPage,
                reviewProjectPage: this.reviewProjectPage,
                historyQuery: this.historyQuery,
                historySource: this.historySource,
                historyMetering: this.historyMetering,
                historyOrder: this.historyOrder,
                historyBatchSelected: this.historyBatchSelected,
                historyBatchPreviewOpen: this.historyBatchPreviewOpen,
                historyBatchValues: this.historyBatchValues,
                itemCompareSelection: this.itemCompareSelection,
                itemCompareQuery: this.itemCompareQuery,
                reviewProjectOrder: this.reviewProjectOrder,
                reviewTrend: this.reviewTrend,
                reviewStrengthItemId: this.reviewStrengthItemId,
                reviewAssistantGoal: this.reviewAssistantGoal,
                heatmapYearOffset: this.heatmapYearOffset,
                heatmapTheme: this.heatmapTheme,
                heatmapGranularity: this.heatmapGranularity,
                heatmapSelectedMonth: this.heatmapSelectedMonth,
                heatmapFilterIntensity: this.heatmapFilterIntensity,
                heatmapInsightDate: this.heatmapInsightDate,
                analysisFilterGroupId: "",
                analysisFilterItemId: "",
                matrixDraftStates: new Map(),
                matrixPanelOpen: false,
                reviewFoldSections: this.reviewFoldSections,
                reviewFoldTouched: this.reviewFoldTouched,
                editingHistoryNoteId: this.editingHistoryNoteId,
                recordDetailsExpanded: this.recordDetailsExpanded,
                reminderFilter: this.reminderFilter,
                summarySession: undefined,
            };
        const asOf = calendarDateFromKey(snapshot.asOf);
        const context = review.summaryCustomRange ? buildCustomSummaryContext(this.store, review.summaryCustomRange, asOf) : buildSummaryContext(this.store, review.summaryRange, asOf);
        const reportVisible = review.reviewWorkspace === "overview" && review.reviewFoldSections.has("report");
        const hasMatchingScope = reportVisible && this.analysisHistory.some(entry => entry.source === "agent"
            && entry.startDate === context.startDate && entry.endDate === context.endDate && Boolean(entry.contextKey));
        const analysis: ReturnType<typeof selectReviewAnalysis> = hasMatchingScope
            ? selectReviewAnalysis(this.analysisHistory, context, buildReviewAnalysisKey(this.store, context))
            : {state: this.analysisHistory.length ? "stale" : "none"};
        const scope = `${context.startDate}/${context.endDate}`;
        return renderReviewView({
            store: this.store,
            occasionStore: this.occasionStore,
            appearance: this.resolvedAppearance(),
            streakFreezePeriods: this.streakFreezePeriods,
            historyMonth: review.historyMonth,
            selectedHistoryDate: review.selectedHistoryDate,
            historyBatchSelected: review.historyBatchSelected,
            historyBatchPreviewOpen: review.historyBatchPreviewOpen,
            historyBatchValues: review.historyBatchValues,
            itemCompareSelection: review.itemCompareSelection,
            itemCompareQuery: review.itemCompareQuery,
            weeklyReviewDrafts: this.weeklyReviewDrafts,
            historyQuery: review.historyQuery,
            historySource: review.historySource,
            historyMetering: review.historyMetering,
            historyOrder: review.historyOrder,
            historyScope: review.historyScope,
            historyItemId: review.historyItemId,
            historyPage: review.historyPage,
            reviewWorkspace: review.reviewWorkspace,
            reviewProjectPage: review.reviewProjectPage,
            reviewProjectOrder: review.reviewProjectOrder,
            reviewTrend: review.reviewTrend,
            reviewStrengthItemId: review.reviewStrengthItemId,
            reviewAssistantGoal: review.reviewAssistantGoal,
            heatmapYearOffset: review.heatmapYearOffset,
            heatmapTheme: review.heatmapTheme ?? this.heatmapTheme,
            heatmapGranularity: review.heatmapGranularity ?? this.heatmapGranularity,
            heatmapSelectedMonth: review.heatmapSelectedMonth ?? this.heatmapSelectedMonth,
            heatmapFilterIntensity: review.heatmapFilterIntensity ?? this.heatmapFilterIntensity,
            heatmapInsightDate: review.heatmapInsightDate ?? this.heatmapInsightDate,
            analysisFilterGroupId: review.analysisFilterGroupId,
            analysisFilterItemId: review.analysisFilterItemId,
            matrixDraftStates: review.matrixDraftStates,
            matrixPanelOpen: review.matrixPanelOpen,
            reviewFoldSections: review.reviewFoldSections,
            reviewFoldTouched: review.reviewFoldTouched,
            summaryRange: review.summaryRange,
            summaryCustomRange: review.summaryCustomRange,
            summaryContext: context,
            summaryText: analysis.snapshot?.text,
            summaryCacheState: analysis.state,
            summaryError: review.summarySession
                ? review.summarySession.errorScope === scope ? review.summarySession.error : undefined
                : this.summaryErrorScope === scope ? this.summaryError : undefined,
            agentCapability: {state: this.agentCapabilityState, count: this.agentCapabilityIds.length, error: this.agentCapabilityError},
            aiCoachAdvice: this.aiCoachAdvice,
            aiCoachLoading: this.aiCoachLoading,
            aiCoachGuide: this.aiCoachGuide,
            aiDestinationLabel: typeof resolveCheckinAiDestinationInfo === "function" ? resolveCheckinAiDestinationInfo().label : undefined,
            summaryProviderNames: [...this.summaryProviders.values()].map(provider => typeof provider.name === "string" ? provider.name.slice(0, 200) : provider.id),
            reportSections: this.reportSections,
            reportSource: this.reportSource,
            savedViews: (this.savedViews || []).map(({id, name}) => ({id, name})),
            activeSavedViewId: this.activeSavedViewId,
            projectDrafts: this.projectDrafts,
            suggestionWorkflow: this.suggestionWorkflow,
            summaryRefreshing: review.summarySession?.refreshing ?? this.summaryRefreshing,
            analysisLastGeneratedAt: analysis.snapshot?.generatedAt,
            analysisHistoryCount: this.analysisHistory.length,
            summaryProvidersCount: this.summaryProviders.size,
            editingHistoryNoteId: review.editingHistoryNoteId,
            recordDetailsExpanded: review.recordDetailsExpanded,
            reminderFilter: review.reminderFilter,
            reminderUserActions: this.reminderUserActions,
            reminderAdvanceOnce: this.occasionRemindOnce,
            /* T-1490 信任层：仍生效的时长结算绑定快照（事件项目不匹配则不派生阈值原因）。 */
            trustThresholds: ([
                {source: "weread", itemId: this.wereadIntegration?.itemId, value: this.wereadIntegration?.thresholdMinutes},
            ] as Array<{source: string; itemId?: string; value?: number}>).filter((entry): entry is {source: string; itemId: string; value: number} => Boolean(entry.itemId) && typeof entry.value === "number" && entry.value > 0),
            /* T-1541 / T-1884 LifeLog 时间轴投影：仅在 lifelog 工作区构建，避免热力图/总览等页签重复全范围遍历。 */
            lifelogTimeline: review.reviewWorkspace === "lifelog"
                ? buildLifelogTimeline(
                    getEventsInDateRange(this.store, context.startDate, dateKey(new Date(calendarDateFromKey(context.endDate).getTime() + 86_400_000)))
                        .map((event) => ({
                            occurredAt: event.occurredAt,
                            value: event.value,
                            unit: event.unit,
                            kind: event.kind,
                            source: event.source,
                            note: event.note,
                            itemId: event.itemId,
                        })),
                    new Map(this.store.items.map((entry) => [entry.id, entry.name])),
                )
                : [],
            analyticsSnapshot: snapshot,
        });
    }

    /* T-011 回顾页可折叠区块：趋势/日志/近期事项/成就默认折叠，展开状态存入视图偏好。 */
    private renderReviewFold(id: string, title: string, body: string): string {
        if (!body.trim()) return "";
        const open = this.reviewFoldSections.has(id);
        return `<details class="lc-checkin__review-fold" data-review-fold="${id}"${open ? " open" : ""}><summary><span>${title}</span><span class="lc-checkin__fold-chevron" aria-hidden="true">⌄</span></summary><div class="lc-checkin__review-fold-body">${body}</div></details>`;
    }

    /* 方法体外置于 render/fragments.ts；壳保持类内 API 与测试断言稳定。 */
    private renderUpcomingOccasions(): string {
        return renderUpcomingOccasionsView(this.occasionStore);
    }

    private renderCheckinLog(): string {
        return renderCheckinLogView(this.store.events, this.store.items);
    }

    /* 方法体外置于 render/archived.ts（15.0-A 模块化）；壳保持类内 API 与存储字段稳定。 */
    private renderArchived(root?: HTMLElement): string {
        return renderArchivedView({items: this.store.items, summaries: buildArchivedItemSummaries(this.store.items, this.store.events, (item: CheckinItem) => countCompletedDays(this.store, item, currentCalendarDate())), details: buildArchivedItemDetails(this.store.items, new Map(this.occasionStore.occasions.map((occasion) => [occasion.id, occasion.name])), this.store.events, currentCalendarDate()), query: root ? this.archivedQueryForRoot(root) : this.archivedQuery, appearance: this.resolvedAppearance()});
    }

    /* 方法体外置于 render/occasions.ts（T-022）。 */
    private renderOccasions(root?: HTMLElement): string {
        if (this.storageReady && !this.disposed && !this.disposing && Date.now() - this.taskHorizonLastRefreshAt > 6000) {
            void this.refreshOccasionsAndTaskHorizonBridge();
        }
        if (!_occasionsModule) return renderChunkFallbackView("occasions", getOccasionsModuleState());
        const state = root ? this.occasionStateForRoot(root) : this.createOccasionsRootContext();
        return _occasionsModule.renderOccasionsView({
            occasionStore: this.occasionStore,
            sharedActionBusyIds: this.occasionActionBusyIds,
            reminderUserActions: this.reminderUserActions,
            linkedItems: this.store.items.filter((item) => Boolean(item.linkedOccasionId)).map((item) => ({id: item.id, name: item.name, linkedOccasionId: item.linkedOccasionId || "", archived: item.archived === true})),
            taskHorizonAvailable: isTaskHorizonAvailable(),
            occasionBookMirror: this.occasionBookMirrorActive(),
            federatedEntries: this.occasionFederationEnabled ? this.getActiveFederatedOccasions(30) : [],
            ...state,
            appearance: this.resolvedAppearance(),
        }, root);
    }

    /** T-1720：事项关联项目徽章点击后，跨页打开仍存活的项目编辑器。 */
    private showEditorForLinkedItem(itemId: string, root?: HTMLElement): void {
        const item = this.store.items.find((candidate) => candidate.id === itemId && !candidate.archived);
        if (!item) { showMessage(t("msg.alreadyGenerated")); return; }
        this.showEditor(item, undefined, root ?? this.rootPages.lastActiveRoot() ?? undefined); // this.showEditor(item, undefined, root || this.rootPages.lastActiveRoot() || undefined)
    }

    /* 方法体外置于 render/fragments.ts（T-022）。 */
    private renderItem(item: CheckinItem, date: Date): string {
        return renderItemView(item, date, {
            store: this.store,
            focusTimerItemId: this.focusTimerState?.itemId,
            activeFocusItemId: this.activeFocusItemId,
            activeFocusAdapterId: this.activeFocusAdapter?.id,
            currentStreaks: this.currentStreaks,
            bulkMode: this.bulkMode,
            bulkSelected: this.bulkSelected,
            todaySortMode: this.todaySortMode,
            expandedExactEntries: this.expandedExactEntries,
            streakFreezePeriods: this.streakFreezePeriods,
        });
    }

    /* 方法体外置于 render/editor.ts（T-022）。 */
    private renderEditor(root?: HTMLElement): string {
        if (!_editorModule) return renderChunkFallbackView("editor", getEditorModuleState());
        const editor = root ? this.editorStateForRoot(root) : this.createEditorRootContext();
        return _editorModule.renderEditorView({
            store: this.store,
            appliedTemplateNote: editor.appliedTemplateNote,
            userTemplates: this.userTemplates,
            templateImport: editor.templateImportSession,
            customIconLibrary: this.customIconLibrary,
            editingId: editor.editingId,
            appearance: this.resolvedAppearance(),
            todayGroupMode: this.todayGroupMode,
            saveState: this.saveState,
            syncNoticeActive: this.syncNoticeTimer !== undefined,
            recentTemplates: this.recentTemplates,
            journalTemplates: this.resolvedJournalTemplateList(),
            aiDraftHistory: this.aiDraftHistory?.entries || [],
            anchorSuspended: (() => {
                const anchor = this.store.items.find((candidate) => candidate.id === editor.editingId)?.noteAnchor;
                return Boolean(anchor && this.suspendedAnchors.has(`${editor.editingId}:${anchor.blockId}`));
            })(),
        });
    }


    /* 方法体外置于 render/bind-today.ts（T-022）；宿主成员经 BindTodayHost 接口声明。 */
    private bindToday(root: HTMLElement) {
        bindTodayHandlers(root, this as unknown as BindTodayHost);
        syncPriorityReminderAnnouncementFor(this as unknown as ReminderDeliveryHost, root);
        /* 桌面键盘流 j/k/e（T-107）：手机端不绑定，避免与输入法/滚动手势冲突。 */
        if (!this.isMobileFrontend) bindPageKeyboardFor(this as unknown as TodayBindingsHost, root);
        bindItemContextMenuFor(this as unknown as TodayBindingsHost, root);
    }

    /* 方法体外置于 render/bind-occasions.ts（T-022）。 */
    private bindOccasions(root: HTMLElement) {
        _occasionsModule?.bindOccasionsHandlers(root, this as unknown as BindOccasionsHost);
    }

    private syncOccasionLunarHint(form: HTMLFormElement | null) {
        if (!form) return;
        const hint = form.querySelector<HTMLElement>("[data-occasion-lunar-hint]");
        if (!hint) return;
        const date = form.querySelector<HTMLInputElement>("[name='date']")?.value || "";
        const calendar = form.querySelector<HTMLSelectElement>("[data-occasion-calendar]")?.value;
        if (calendar !== "lunar" || !isValidLocalDateInput(date)) { hint.hidden = true; return; }
        const lunar = solarToLunar(new Date(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, Number(date.slice(8, 10))));
        hint.textContent = lunar ? t("occ.lunarHint", {date: formatLunar(lunar)}) : "";
        hint.hidden = !lunar;
    }

    /* 方法体外置于 render/bind-page-navigation.ts（T-022）。 */
    private bindPageNavigation(root: HTMLElement) {
        bindPageNavigationHandlers(root, this as unknown as BindPageNavigationHost);
    }

    private bindDialogClose(root: HTMLElement) {
        bindDialogCloseFor(this as unknown as PluginOpsHost, root);
    }

    private bindMobileNav(root: HTMLElement) {
        bindMobileNavFor(this as unknown as PluginOpsHost, root);
    }

    private changeHistoryMonth(offset: number, root?: HTMLElement) {
        if (root) this.setReviewStateForRoot(root, {historyPage: 0, historyScope: "day"});
        else {
            this.historyPage = 0;
            this.historyScope = "day";
        }
        this.editingHistoryNoteId = undefined;
        changeHistoryMonthFor(this as unknown as PluginOpsHost, offset, root);
    }

    private async restoreItem(itemId: string) {
        await restoreItemFor(this as unknown as PluginOpsHost, itemId);
    }

    private async restoreLatestBackup(historyIndex?: number) {
        if (!this.storageReady || this.disposed) return;
        let raw: unknown;
        try {
            raw = await this.loadData(BACKUP_STORAGE_NAME);
        } catch {
            this.recordSnapshotRestoreLoadFailure();
            showMessage(t("msg.snapshotRestoreFail"));
            return;
        }
        if (!raw) { showMessage(t("msg.noSnapshot")); return; }
        const snapshotInspection = inspectStoreSnapshotHistory(raw);
        const snapshots = snapshotInspection.entries;
        const snapshot = historyIndex === undefined ? snapshots[snapshots.length - 1] : snapshots[historyIndex];
        if (!snapshot) {
            if (snapshotInspection.recognized && snapshotInspection.invalidCount > 0) {
                this.recordDiagnostic("migration-rejected", "snapshot-history-corrupt");
                showMessage(t("msg.snapshotHistoryCorrupt", {n: snapshotInspection.invalidCount}));
            } else showMessage(t("msg.noSnapshot"));
            return;
        }
        if (snapshot.invalid) {
            this.recordDiagnostic("migration-rejected", "snapshot-history-corrupt");
            showMessage(t("msg.snapshotRestoreFail"));
            return;
        }
        const preflight = preflightJsonRecovery(JSON.stringify(snapshot.store), normalizeStore, summarizeJsonBackup(this.store));
        const {report: migration, assessment, validationErrors} = preflight;
        if (validationErrors.length) {
            this.auditEntries = appendStoreAudit(this.auditEntries, {type: "restore", at: new Date().toISOString(), details: {...buildRecoveryAuditDetails("local-snapshot", preflight, "rejected", validationErrors), snapshotCapturedAt: snapshot.capturedAt, legacySnapshot: snapshot.legacy}});
            this.recordDiagnostic("migration-rejected", "snapshot-validation");
            await this.persistAuditBestEffort();
            showMessage(t("msg.snapshotRestoreFail"));
            return;
        }
        const backup = migration.store;
        const itemCount = backup.items.length;
        const eventCount = backup.events.length;
        const review = assessment.requiresReview ? `\n\n${assessment.reasons.join("；")}` : "";
        const captured = snapshot.capturedAt ? `\n${t("msg.snapshotCapturedAt", {time: new Date(snapshot.capturedAt).toLocaleString()})}` : "";
        if (!(await openConfirmDialog({
            title: t("common.confirm"),
            message: `${t("msg.snapshotConfirm", {items: itemCount, events: eventCount})}${captured}${review}`,
            danger: true,
            appearance: this.resolvedAppearance(),
            palette: this.palette,
        }))) return;
        try {
            const restored = await this.enqueueMutation(async () => {
                const current = this.cloneStore(this.store);
                this.store = backup;
                try {
                    await this.persist();
                } catch (error) {
                    this.store = current;
                    throw error;
                }
                return true;
            });
            /* enqueueMutation deliberately converts lock/reconciliation failures
               into an undefined result for callers that can retry in-place. A
               restore must not treat that sentinel as success: otherwise the
               UI/audit would claim an exact replace even though the selected
               snapshot was never written. */
            if (!restored) throw new Error("snapshot-restore-transaction-failed");
        } catch {
            this.auditEntries = appendStoreAudit(this.auditEntries, {type: "restore", at: new Date().toISOString(), details: {...buildRecoveryAuditDetails("local-snapshot", preflight, "rejected", ["persist-failed"]), snapshotCapturedAt: snapshot.capturedAt, legacySnapshot: snapshot.legacy}});
            this.recordDiagnostic("save-failed", "snapshot-persist-failed");
            await this.persistAuditBestEffort();
            showMessage(t("msg.snapshotRestoreFail"));
            return;
        }
        this.auditEntries = appendStoreAudit(this.auditEntries, {type: "restore", at: new Date().toISOString(), details: {...buildRecoveryAuditDetails("local-snapshot", preflight, "accepted"), snapshotCapturedAt: snapshot.capturedAt, legacySnapshot: snapshot.legacy}});
        await this.persistAuditBestEffort();
        this.invalidateSummary();
        clearAnchorResolveCache();
        showMessage(t("msg.snapshotRestored", {items: itemCount, events: eventCount}));
        this.render();
    }

    /** 诊断及其删除标记一起锁内合并；保存成功后才应用结果，等待中的新追加仍保留。 */
    private async persistFocusDiagnosticsBestEffort(): Promise<void> {
        if (this.disposed || !this.storageReady) return;
        await this.ensureTier2Loaded();
        try {
            await this.withStorageLock(async () => {
                const remote = await this.loadData(FOCUS_DIAGNOSTICS_STORAGE_NAME);
                const local = serializeDockTomatoCompletionIssues();
                const merged = mergeDockTomatoCompletionIssueArchives(local, remote);
                const payload = serializeDockTomatoCompletionIssues(merged);
                if (payload !== remote) await this.saveData(FOCUS_DIAGNOSTICS_STORAGE_NAME, payload);
                restoreDockTomatoCompletionIssues(mergeDockTomatoCompletionIssueArchives(serializeDockTomatoCompletionIssues(), merged));
            });
        } catch {
            /* 保留本地问题与已解决身份，后续可重试；附属桶不能中断专注事实回写。 */
        }
    }

    private async clearFocusDiagnostics(): Promise<void> {
        await this.ensureTier2Loaded();
        try {
            await this.withStorageLock(async () => {
                const remote = await this.loadData(FOCUS_DIAGNOSTICS_STORAGE_NAME);
                const merged = mergeDockTomatoCompletionIssueArchives(serializeDockTomatoCompletionIssues(), remote);
                const cleared = clearDockTomatoCompletionIssueArchive(merged);
                await this.saveData(FOCUS_DIAGNOSTICS_STORAGE_NAME, serializeDockTomatoCompletionIssues(cleared));
                restoreDockTomatoCompletionIssues(mergeDockTomatoCompletionIssueArchives(serializeDockTomatoCompletionIssues(), cleared));
            });
            showMessage(t("set.tomatoIssuesCleared"));
        } catch {
            showMessage(t("set.tomatoIssuesClearFail"));
        }
        this.render();
    }

    /** 快照清除是显式删除边界；不读取后再合并，避免已确认删除被另一窗口旧桶复活。 */
    private async clearSnapshotHistory(): Promise<void> {
        const previous = this.snapshotHistory;
        try {
            await this.withStorageLock(() => this.saveData(BACKUP_STORAGE_NAME, createEmptyStoreSnapshotHistory()));
            this.snapshotHistory = [];
            this.render();
        } catch {
            this.snapshotHistory = previous;
            this.recordDiagnostic("save-failed", "snapshot-clear-persist-failed");
            throw new Error(t("msg.clearSnapshotsFail"));
        }
    }

    /** 快照导入属于显式替换：解析与确认在锁外完成，真正替换在锁内写入，
        失败时保留当前 UI/内存历史，避免出现“看似导入成功但刷新后消失”。 */
    private async importSnapshotHistory(history: ReturnType<typeof parseStoreSnapshotHistoryExport>): Promise<void> {
        const previous = this.snapshotHistory;
        try {
            await this.withStorageLock(() => this.saveData(BACKUP_STORAGE_NAME, history));
            this.snapshotHistory = readStoreSnapshotHistory(history);
        } catch (error) {
            this.snapshotHistory = previous;
            throw error;
        }
    }

    private async setItemArchived(itemId: string, archived: boolean, moment: ActionMoment, expectedFingerprint?: string): Promise<boolean> {
        if (this.disposed || this.initializationState !== "ready" || typeof itemId !== "string" || typeof archived !== "boolean") return false;
        const item = getItemById(this.store, itemId);
        if (!item) return false;
        if (item.archived === archived) return true;
        if (!expectedFingerprint || this.itemFingerprint(item) !== expectedFingerprint) {
            showMessage(t("msg.conflictArchive"));
            return false;
        }
        const previous = this.store;
        const archivePeriods = item.archivePeriods.map((period) => ({...period}));
        const today = moment.localDate;
        if (archived) {
            const todayDate = calendarDateFromKey(today);
            const tomorrow = new Date(todayDate.getFullYear(), todayDate.getMonth(), todayDate.getDate() + 1);
            if (!archivePeriods.some((period) => !period.endDate)) {
                archivePeriods.push({startDate: dateKey(tomorrow)});
            }
        } else {
            const openIndex = archivePeriods.findIndex((period) => !period.endDate);
            if (openIndex >= 0) {
                if (archivePeriods[openIndex].startDate >= today) {
                    archivePeriods.splice(openIndex, 1);
                } else {
                    archivePeriods[openIndex] = {...archivePeriods[openIndex], endDate: today};
                }
            }
        }
        const updated = {...item, archived, archivePeriods, updatedAt: nextItemUpdatedAt(item.updatedAt, moment.occurredAt)};
        this.store = {...this.store, items: this.store.items.map((candidate) => candidate.id === itemId ? updated : candidate)};
        try {
            await this.persist();
        } catch {
            this.store = previous;
            showMessage(t("msg.saveFail"));
            return false;
        }
        this.invalidateSummary();
        this.broadcast({type: "item-updated", item: updated});
        this.renderBackgroundUpdate();
        return true;
    }

    /** Apply the shared archive-period transition to the current in-memory snapshot. */
    private applyArchivedItems(requestedIds: ReadonlySet<string>, moment: ActionMoment): CheckinItem[] {
        const today = calendarDateFromKey(moment.localDate);
        const startDate = dateKey(new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1));
        const archived: CheckinItem[] = [];
        const items = this.store.items.map((item) => {
            if (!requestedIds.has(item.id) || item.archived) return item;
            const archivePeriods = item.archivePeriods.map((period) => ({...period}));
            if (!archivePeriods.some((period) => !period.endDate)) archivePeriods.push({startDate});
            const updated = {...item, archived: true, archivePeriods, updatedAt: nextItemUpdatedAt(item.updatedAt, moment.occurredAt)};
            archived.push(updated);
            return updated;
        });
        if (archived.length) this.store = {...this.store, items};
        return archived;
    }

    /** Today 批量归档：一次构造快照、一次持久化，避免逐项保存和中间态重渲染。 */
    private async archiveItems(itemIds: string[]): Promise<boolean> {
        const requestedIds = new Set(itemIds.filter((id) => typeof id === "string" && id));
        if (!requestedIds.size || this.disposed || this.disposing) return false;
        return this.enqueueMutation(async () => {
            const previous = this.store;
            const moment = captureActionMoment();
            const archived = this.applyArchivedItems(requestedIds, moment);
            if (!archived.length) return false;
            try {
                await this.persist();
            } catch {
                this.store = previous;
                showMessage(t("msg.saveFail"));
                return false;
            }
            this.invalidateSummary();
            for (const item of archived) this.broadcast({type: "item-updated", item});
            showMessage(t("msg.itemsArchived", {n: archived.length}));
            return true;
        });
    }

    /** Today 批量完成：基于同一自然日快照生成事件，整批只追加/持久化一次。 */
    private async completeItems(itemIds: string[]): Promise<boolean> {
        const requestedIds = new Set(itemIds.filter((id) => typeof id === "string" && id));
        if (!requestedIds.size || this.disposed || this.disposing) return false;
        return this.enqueueMutation(async () => {
            const previous = this.store;
            const moment = captureActionMoment();
            const actionDate = calendarDateFromKey(moment.localDate);
            const recorded: Array<{item: CheckinItem; event: CheckinEvent; revision: CheckinItemRevision; value: number}> = [];
            for (const item of this.store.items) {
                if (!requestedIds.has(item.id) || item.archived || !isItemAvailableOnDate(item, actionDate)
                    || !isScheduledToday(item, actionDate) || isComplete(this.store, item, actionDate)) continue;
                const revision = getItemRevisionForDate(item, actionDate);
                const remaining = evaluateItemRule(this.store, item, actionDate).remaining ?? 0;
                const value = revision.kind === "binary" ? 1 : Math.max(0, remaining);
                if (value <= 0) continue;
                const event = this.makeEvent(item, value, "manual", revision.unit, undefined, undefined, moment);
                recorded.push({item, event, revision, value});
            }
            const next = appendEvents(this.store, recorded.map((entry) => entry.event));
            if (next === this.store) return false;
            this.store = next;
            try {
                await this.persist();
            } catch {
                this.store = previous;
                showMessage(t("msg.saveFail"));
                return false;
            }
            this.invalidateSummary();
            for (const entry of recorded) this.broadcast({type: "event-recorded", item: entry.item, event: entry.event});
            this.broadcast({type: "analytics-updated", analyticsAsOf: moment.localDate});
            for (const entry of recorded) {
                if (entry.item.linkedOccasionId && isComplete(this.store, entry.item, actionDate)) {
                    void this.enqueueMutation(() => this.setOccasionCompleted(entry.item.linkedOccasionId!, moment.localDate, true));
                }
                void this.writebackNoteAnchor(entry.item, {state: "done", value: entry.value, unit: entry.revision.unit});
            }
            this.maybeAutoArchiveItemsAfterRecord(recorded.map((entry) => entry.item));
            const last = recorded[recorded.length - 1];
            if (last) {
                const target = last.revision.schedule.type === "quota" ? last.revision.schedule.quota?.amount || last.revision.target : last.revision.target;
                this.setRecentRecord({
                    eventId: last.event.id,
                    itemId: last.item.id,
                    message: t("msg.recordedToast", {name: last.item.name, value: formatNumber(last.value), unit: last.revision.unit || "次"}),
                    progress: getProgress(this.store, last.item, actionDate),
                    target,
                    unit: last.revision.unit || "次",
                    /* 批量完成也必须提供事实回执所需的来源与业务日；否则
                       最近记录的“查看此记录”入口无法与单条记录保持同一语义。 */
                    source: last.event.source,
                    localDate: last.event.localDate,
                });
                this.pendingLocalItemId = last.item.id;
                this.pendingLocalItemDate = moment.localDate;
            }
            showMessage(t("msg.itemsCompleted", {n: recorded.length}));
            return true;
        });
    }

    /* T-1222 跳过（D-216）：用户显式跳过当日——kind=skip 事件，完成/配额/连击口径
       由计算层自动跟随（T-1221）。已完成或非当日排期的项不提供跳过。 */
    private async skipItemToday(itemId: string, note?: string): Promise<boolean> {
        if (this.disposed || this.disposing) return false;
        return this.enqueueMutation(async () => {
            const current = getActiveItemById(this.store, itemId);
            const moment = captureActionMoment();
            const actionDate = calendarDateFromKey(moment.localDate);
            if (!current || !isItemAvailableOnDate(current, actionDate) || !isScheduledToday(current, actionDate)) return false;
            if (isComplete(this.store, current, actionDate)) return false;
            if (getEventsForDay(this.store, itemId, actionDate).some((event) => isSkipEvent(event))) return true;
            const revision = getItemRevisionForDate(current, actionDate);
            const event: CheckinEvent = {...this.makeEvent(current, 0, "manual", revision.unit, note?.trim() || undefined, undefined, moment), kind: "skip"};
            const previous = this.store;
            const next = appendEvent(this.store, event);
            if (next === this.store) return false;
            this.store = next;
            try {
                await this.persist();
            } catch {
                this.store = previous;
                showMessage(t("msg.saveFail"));
                this.renderBackgroundUpdate();
                return false;
            }
            this.invalidateSummary();
            this.broadcast({type: "event-recorded", item: current, event});
            this.broadcast({type: "analytics-updated", analyticsAsOf: event.localDate});
            void this.writebackNoteAnchor(current, {state: "skip"});
            void this.appendLifelogToJournal(current, event);
            if (current.noteAnchor?.appendNotes && note?.trim()) {
                void this.appendNoteToAnchor(current, buildAnchorNoteMarkdown({date: event.localDate, itemName: current.name, stateText: t("anchor.stateSkip"), note: note.trim()}));
            }
            showMessage(t("msg.skipDone", {name: current.name}));
            return true;
        });
    }

    private async unskipItemToday(itemId: string): Promise<boolean> {
        if (this.disposed || this.disposing) return false;
        return this.enqueueMutation(async () => {
            const current = getActiveItemById(this.store, itemId);
            const moment = captureActionMoment();
            const actionDate = calendarDateFromKey(moment.localDate);
            if (!current) return false;
            const skipEvents = getEventsForDay(this.store, itemId, actionDate).filter((event) => isSkipEvent(event));
            if (!skipEvents.length) return true;
            const previous = this.store;
            this.store = removeEvents(this.store, skipEvents, moment.occurredAt);
            try {
                await this.persist();
            } catch {
                this.store = previous;
                showMessage(t("msg.saveFail"));
                this.renderBackgroundUpdate();
                return false;
            }
            this.invalidateSummary();
            this.broadcast({type: "event-deleted", item: current, deletedEvents: skipEvents});
            void this.writebackNoteAnchor(current, {state: "unskip"});
            showMessage(t("msg.unskipDone", {name: current.name}));
            return true;
        });
    }

    private async skipItems(itemIds: string[]): Promise<boolean> {
        const requestedIds = new Set(itemIds.filter((id) => typeof id === "string" && id));
        if (!requestedIds.size || this.disposed || this.disposing) return false;
        return this.enqueueMutation(async () => {
            const previous = this.store;
            const moment = captureActionMoment();
            const actionDate = calendarDateFromKey(moment.localDate);
            const events: CheckinEvent[] = [];
            const skipped: CheckinItem[] = [];
            for (const item of this.store.items) {
                if (!requestedIds.has(item.id) || item.archived || !isItemAvailableOnDate(item, actionDate) || !isScheduledToday(item, actionDate) || isComplete(this.store, item, actionDate)) continue;
                if (getEventsForDay(this.store, item.id, actionDate).some((event) => isSkipEvent(event))) continue;
                const revision = getItemRevisionForDate(item, actionDate);
                events.push({...this.makeEvent(item, 0, "manual", revision.unit, undefined, undefined, moment), kind: "skip"});
                skipped.push(item);
            }
            if (!events.length) return false;
            const next = appendEvents(this.store, events);
            if (next === this.store) return false;
            this.store = next;
            try {
                await this.persist();
            } catch {
                this.store = previous;
                showMessage(t("msg.saveFail"));
                return false;
            }
            this.invalidateSummary();
            for (const item of skipped) {
                const created = events.find((event) => event.itemId === item.id);
                if (created) this.broadcast({type: "event-recorded", item, event: created});
                void this.writebackNoteAnchor(item, {state: "skip"});
            }
            this.broadcast({type: "analytics-updated", analyticsAsOf: events[0].localDate});
            showMessage(t("msg.skipBatchDone", {n: skipped.length}));
            return true;
        });
    }

    /** T-1511：批量补记快照构建（预览与提交重校验共用同一分类）。 */
    private batchBackfillSnapshots(date: string, ids: ReadonlySet<string>): BatchBackfillItemSnapshot[] {
        const day = calendarDateFromKey(date);
        return this.store.items
            .filter((item) => ids.has(item.id))
            .map((item) => {
                const revision = getItemRevisionForDate(item, day);
                return {
                    id: item.id,
                    name: item.name,
                    hasEvent: getEventsForDay(this.store, item.id, day).length > 0,
                    scheduled: !item.archived && isItemAvailableOnDate(item, day) && isScheduledToday(item, day),
                    kind: revision.kind,
                    unit: revision.unit,
                    recordStep: revision.recordStep,
                    atMost: getItemDirectionForDate(item, day) === "atMost",
                    hasJournal: Boolean(item.journal?.templateId),
                };
            });
    }

    /** T-1511 批量补记实际数量提交：mutation 内以当前 store 重建快照重新分类
        （预览后项目改动自动重校验），一批一次持久化、失败整批回滚；已存在/排期
        变化/被改绑的条目不重复记账。返回实际入账条数（每条可在日志独立撤销）。 */
    async recordHistoryBatchEntries(date: string, entries: ReadonlyArray<{itemId: string; value: number}>, root?: HTMLElement): Promise<number> {
        if (!isValidLocalDateInput(date) || date > dateKey(new Date()) || !entries.length || this.disposed || this.disposing) return 0;
        const review = root ? this.reviewStateForRoot(root) : undefined;
        const selected = review?.historyBatchSelected ?? this.historyBatchSelected;
        const draftValues = review?.historyBatchValues ?? this.historyBatchValues;
        const selectedDate = review?.selectedHistoryDate;
        return this.enqueueMutation(async () => {
            const values: Record<string, string> = {};
            for (const entry of entries) values[entry.itemId] = String(entry.value);
            const requested = new Set(Object.keys(values));
            const planned = planBatchBackfillSubmit(this.batchBackfillSnapshots(date, requested), values);
            if (!planned.length) return 0;
            const day = calendarDateFromKey(date);
            const occurredAt = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 12).toISOString();
            const moment = {occurredAt, localDate: date};
            const events: CheckinEvent[] = [];
            for (const entry of planned) {
                const item = getItemById(this.store, entry.itemId);
                /* plan 阶段已确认项目存在；此处防御跳过。 */
                if (!item) continue;
                const revision = getItemRevisionForDate(item, day);
                events.push(this.makeEvent(item, entry.value, "manual", revision.unit, undefined, undefined, moment));
            }
            if (!events.length) return 0;
            const previous = this.store;
            const next = appendEvents(previous, events);
            if (next === previous || next.events.length - previous.events.length !== events.length) return 0;
            this.store = next;
            try { await this.persist(); }
            catch { this.store = previous; showMessage(t("msg.saveFail")); return 0; }
            if (!review) {
                if (this.historyBatchSelected === selected) this.historyBatchSelected.clear();
                if (this.historyBatchValues === draftValues) {
                    this.historyBatchPreviewOpen = false;
                    this.historyBatchValues = {};
                }
            } else if (root && this.rootContexts.get(root)?.review === review && review.selectedHistoryDate === selectedDate
                && review.historyBatchSelected === selected && review.historyBatchValues === draftValues) {
                this.setReviewStateForRoot(root, {historyBatchSelected: new Set(), historyBatchPreviewOpen: false, historyBatchValues: {}});
            }
            this.invalidateSummary();
            for (const event of events) this.broadcast({type: "event-recorded", item: getItemById(this.store, event.itemId), event});
            this.broadcast({type: "analytics-updated", analyticsAsOf: date});
            this.renderBackgroundUpdate();
            return events.length;
        });
    }

    async recordHistoryBatch(date: string, itemIds: string[], action: "record" | "skip", root?: HTMLElement): Promise<number> {
        if (!isValidLocalDateInput(date) || date > dateKey(new Date()) || !itemIds.length || this.disposed || this.disposing) return 0;
        const review = root ? this.reviewStateForRoot(root) : undefined;
        const selected = review?.historyBatchSelected ?? this.historyBatchSelected;
        const selectedDate = review?.selectedHistoryDate;
        return this.enqueueMutation(async () => {
            const day = calendarDateFromKey(date);
            const occurredAt = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 12).toISOString();
            const moment = {occurredAt, localDate: date};
            const requested = new Set(itemIds);
            const events: CheckinEvent[] = [];
            for (const item of this.store.items) {
                if (!requested.has(item.id) || item.archived || !isItemAvailableOnDate(item, day) || !isScheduledToday(item, day)
                    || getEventsForDay(this.store, item.id, day).length || action === "record" && getItemDirectionForDate(item, day) === "atMost") continue;
                const revision = getItemRevisionForDate(item, day);
                const value = action === "skip" ? 0 : revision.kind === "binary" ? 1 : Math.max(1, revision.target);
                const event = this.makeEvent(item, value, "manual", revision.unit, undefined, undefined, moment);
                events.push(action === "skip" ? {...event, kind: "skip"} : event);
            }
            if (!events.length) return 0;
            const previous = this.store;
            const next = appendEvents(previous, events);
            if (next === previous || next.events.length - previous.events.length !== events.length) return 0;
            this.store = next;
            try { await this.persist(); }
            catch { this.store = previous; showMessage(t("msg.saveFail")); return 0; }
            if (!review) {
                if (this.historyBatchSelected === selected) this.historyBatchSelected.clear();
            } else if (root && this.rootContexts.get(root)?.review === review && review.selectedHistoryDate === selectedDate && review.historyBatchSelected === selected) {
                this.setReviewStateForRoot(root, {historyBatchSelected: new Set()});
            }
            this.invalidateSummary();
            for (const event of events) this.broadcast({type: "event-recorded", item: getItemById(this.store, event.itemId), event});
            this.broadcast({type: "analytics-updated", analyticsAsOf: date});
            this.renderBackgroundUpdate();
            return events.length;
        });
    }

    /**
     * T-1875 日历矩阵点选补卡：将用户三态点选草稿转为单次原子事实变更。
     * 按日继承当日生效修订的单位与方向；单次 append/删除 + 一次 persist，失败整批回滚。
     */
    async recordMatrixBackfill(itemId: string, drafts: ReadonlyMap<string, import("./features/batch-backfill").MatrixTriState>, _root?: HTMLElement): Promise<number> {
        if (!drafts.size || this.disposed || this.disposing || !this.acceptingOperations) return 0;
        const resolvedId = itemId || this.store.items.find((entry) => !entry.archived && entry.direction !== "atMost")?.id || "";
        const initialItem = resolvedId ? getItemById(this.store, resolvedId) : undefined;
        if (!initialItem) return 0;
        if (initialItem.archived) {
            showMessage(t("review.matrixArchivedBlocked"));
            return 0;
        }
        if (initialItem.direction === "atMost") {
            showMessage(t("review.matrixAtMostBlocked"));
            return 0;
        }
        const todayKey = dateKey(currentCalendarDate());
        return this.enqueueMutation(async () => {
            const previous = this.store;
            const currentItem = getItemById(previous, initialItem.id);
            if (!currentItem) return 0;
            if (currentItem.archived) {
                showMessage(t("review.matrixArchivedBlocked"));
                return 0;
            }
            if (currentItem.direction === "atMost") {
                showMessage(t("review.matrixAtMostBlocked"));
                return 0;
            }
            const removalEvents: CheckinEvent[] = [];
            const removalIds = new Set<string>();
            const additions: CheckinEvent[] = [];
            let changedDays = 0;
            for (const [localDate, state] of drafts) {
                if (!isValidLocalDateInput(localDate) || localDate > todayKey) continue;
                const day = calendarDateFromKey(localDate);
                if (!day) continue;
                if (getItemDirectionForDate(currentItem, day) === "atMost") continue;
                let dayHadEvents = false;
                for (const event of previous.events) {
                    if (event.itemId === currentItem.id && event.localDate === localDate) {
                        dayHadEvents = true;
                        if (!removalIds.has(event.id)) {
                            removalIds.add(event.id);
                            removalEvents.push(event);
                        }
                    }
                }
                const revision = getItemRevisionForDate(currentItem, day);
                const moment = {occurredAt: new Date(day.getFullYear(), day.getMonth(), day.getDate(), 12).toISOString(), localDate};
                if (state === "done") {
                    const value = revision.kind === "binary" ? 1 : Math.max(1, revision.target || revision.recordStep || 1);
                    additions.push(this.makeEvent(currentItem, value, "manual", revision.unit || "次", undefined, undefined, moment));
                    changedDays += 1;
                } else if (state === "skip") {
                    additions.push({...this.makeEvent(currentItem, 0, "manual", revision.unit || "次", undefined, undefined, moment), kind: "skip"});
                    changedDays += 1;
                } else if (state === "empty" && dayHadEvents) {
                    changedDays += 1;
                }
            }
            if (!removalEvents.length && !additions.length) return 0;
            let next = previous;
            if (removalEvents.length) {
                next = removeEvents(next, removalEvents, new Date().toISOString());
            }
            if (additions.length) {
                next = appendEvents(next, additions);
            }
            if (next === previous) return 0;
            this.store = next;
            try { await this.persist(); }
            catch { this.store = previous; showMessage(t("msg.saveFail")); throw new Error("matrix-persist-failed"); }
            this.invalidateSummary();
            if (removalEvents.length) this.broadcast({type: "event-deleted", item: currentItem, deletedEvents: removalEvents});
            for (const event of additions) this.broadcast({type: "event-recorded", item: currentItem, event});
            const latestDate = [...drafts.keys()].sort().pop() || todayKey;
            this.broadcast({type: "analytics-updated", analyticsAsOf: latestDate});
            this.renderBackgroundUpdate();
            return changedDays || removalEvents.length + additions.length;
        });
    }

    /**
     * T-1876 采纳建议：从明日起追加一条有效修订（不追溯历史），失败整批回滚。
     * 返回 true 表示已落盘；false 表示建议不适用或已存在相同规则。
     */
    async applySuggestionRevision(itemId: string, suggestionId: string): Promise<boolean> {
        if (this.disposed || this.disposing || !this.acceptingOperations) return false;
        const item = getActiveItemById(this.store, itemId);
        if (!item) return false;
        const todayKey = dateKey(currentCalendarDate());
        const current = getItemRevisionForDate(item, calendarDateFromKey(todayKey));
        const suggestionTarget = current.kind === "binary" ? 1 : Math.max(1, Math.round(current.target * 0.8));
        const plan = planSuggestionAdoption(item, adoptionInputForSuggestion(suggestionId, 4, suggestionTarget), todayKey);
        if (!plan.revision) return false;
        const revision = plan.revision;
        return this.enqueueMutation(async () => {
            const previous = this.store;
            const revisions = mergeAdoptedRevision(item, revision);
            const nextItems = previous.items.map((entry) => entry.id === item.id ? {...entry, revisions, updatedAt: nextItemUpdatedAt(entry.updatedAt, new Date().toISOString())} : entry);
            this.store = {...previous, items: nextItems};
            try { await this.persist(); }
            catch { this.store = previous; showMessage(t("msg.saveFail")); throw new Error("suggestion-adopt-failed"); }
            this.invalidateSummary();
            this.auditEntries = appendStoreAudit(this.auditEntries, {type: "migration", at: new Date().toISOString(), details: {status: "accepted", source: "suggestion-adopt", suggestionId, itemId: item.id, effectiveDate: revision.effectiveDate, schedule: plan.summary.scheduleTo, target: plan.summary.targetTo}});
            void this.persistAuditBestEffort();
            this.renderBackgroundUpdate();
            return true;
        });
    }

    public cancelReviewSummary(root?: HTMLElement): void {
        const contexts = root ? [this.rootContexts.get(root)] : [...this.rootContexts.values()];
        for (const context of contexts) {
            const session = context?.review.summarySession;
            if (!session) continue;
            session.abortController?.abort();
            session.abortController = undefined;
            session.requestId += 1;
            session.refreshing = false;
            session.error = undefined;
            session.errorScope = undefined;
        }
        if (!root) {
            const self = this as unknown as { _summaryAbortController?: AbortController };
            self._summaryAbortController?.abort();
            self._summaryAbortController = undefined;
            this.summaryRequestId += 1;
            this.summaryRefreshing = false;
            this.summaryError = undefined;
            this.summaryErrorScope = undefined;
        }
    }

    private async generateSummary(root?: HTMLElement) {
        const provider = this.summaryProviders.values().next().value as SummaryProvider | undefined;
        if (!provider) return;
        const review = root ? this.reviewStateForRoot(root) : undefined;
        const session = review ? review.summarySession ??= {requestId: 0, refreshing: false} : undefined;
        if (session?.refreshing ?? this.summaryRefreshing) return;
        const range = review?.summaryRange ?? this.summaryRange;
        const customRange = review ? review.summaryCustomRange : this.summaryCustomRange;
        const requestId = session ? ++session.requestId : ++this.summaryRequestId;
        const abortCtrl = typeof AbortController !== "undefined" ? new AbortController() : undefined;
        const self = this as unknown as { _summaryAbortController?: AbortController };
        if (session) {
            session.abortController?.abort();
            session.abortController = abortCtrl;
        } else {
            self._summaryAbortController?.abort();
            self._summaryAbortController = abortCtrl;
        }
        const requestMatches = () => root
            ? root.isConnected && this.rootContexts.get(root)?.review.summarySession === session && session?.requestId === requestId
            : this.summaryRequestId === requestId;
        const stillCurrent = () => !this.disposed && !this.disposing && !abortCtrl?.signal.aborted && requestMatches()
            && (root ? this.pageForRoot(root) : this.currentPage) === "review"
            && (review ? review.summaryRange : this.summaryRange) === range
            && (review ? review.summaryCustomRange : this.summaryCustomRange) === customRange;
        const updateSession = (patch: Partial<ReviewSummarySession>) => {
            if (session) Object.assign(session, patch);
            else {
                if (patch.refreshing !== undefined) this.summaryRefreshing = patch.refreshing;
                if ("error" in patch) this.summaryError = patch.error;
                if ("errorScope" in patch) this.summaryErrorScope = patch.errorScope;
            }
        };
        const now = currentCalendarDate();
        const context = customRange ? buildCustomSummaryContext(this.store, customRange, now) : buildSummaryContext(this.store, range, now);
        const contextKey = buildReviewAnalysisKey(this.store, context);
        const scope = `${context.startDate}/${context.endDate}`;
        const summaryItemIds = new Set(context.items.map((item) => item.itemId));
        const end = calendarDateFromKey(context.endDate);
        end.setDate(end.getDate() + 1);
        const requestEvents = getEventsInDateRange(this.store, context.startDate, dateKey(end))
            .filter(event => summaryItemIds.has(event.itemId)).map(event => ({...event}));
        updateSession({error: undefined, errorScope: scope, refreshing: true});
        this.render(root);
        try {
            const summaryInput = {
                range,
                ...(customRange ? {customRange: {...customRange}} : {}),
                items: this.store.items.filter((item) => summaryItemIds.has(item.id)).map((item) => this.cloneItem(item)),
                events: requestEvents,
                context: structuredClone(context),
            };
            const summaryPromise = withTimeout(provider.summarize(summaryInput, abortCtrl ? { signal: abortCtrl.signal } : undefined), SUMMARY_TIMEOUT_MS, "总结适配器响应超时");
            const summaryText = abortCtrl
                ? await Promise.race([
                    summaryPromise,
                    new Promise<never>((_, reject) => {
                        if (abortCtrl.signal.aborted) {
                            reject(new Error("aborted"));
                            return;
                        }
                        abortCtrl.signal.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
                    }),
                ])
                : await summaryPromise;
            if (!stillCurrent() || this.summaryProviders.get(provider.id) !== provider) return;
            const currentAsOf = currentCalendarDate();
            const currentContext = customRange ? buildCustomSummaryContext(this.store, customRange, currentAsOf) : buildSummaryContext(this.store, range, currentAsOf);
            if (buildReviewAnalysisKey(this.store, currentContext) !== contextKey) return;
            const normalized = normalizeSummaryProviderResult(summaryText, this.store.items);
            if (!normalized) throw new Error("总结适配器返回格式无效");
            this.summaryText = normalized.text;
            this.suggestionWorkflow = normalized.suggestions[0] ? createSuggestionWorkflow(createSuggestionEnvelope(normalized.suggestions[0])) : undefined;
            /* T-1359：提供方草案随总结刷新；草案不经建议工作流，进入编辑器检查流。 */
            this.projectDrafts = normalized.drafts;
            if (this.suggestionWorkflow) this.broadcast({type: "suggestion-workflow-updated", suggestionId: this.suggestionWorkflow.envelope.id, suggestionStatus: this.suggestionWorkflow.envelope.status});
            void this.persistSuggestionWorkflow().catch(() => undefined);
            updateSession({refreshing: false});
            const meta = createAnalysisMeta(customRange ? "custom" : range, "agent", context.endDate);
            const snapshot: AgentAnalysisSnapshot = {...meta, text: normalized.text, startDate: context.startDate, endDate: context.endDate, contextKey,
                providerName: (typeof provider.name === "string" ? provider.name : provider.id).slice(0, 200)};
            const previousHistory = this.analysisHistory;
            this.analysisHistory = appendAnalysisSnapshot(previousHistory, snapshot);
            // Queue writes and publish the matching metadata in memory before
            // rendering, so a slow earlier save cannot replace a newer result.
            this.analysisHistorySaveQueue = this.analysisHistorySaveQueue.then(async () => {
                const localHistory = appendAnalysisSnapshot(previousHistory, snapshot);
                const persist = async () => {
                    /* T-1622：分析历史是追加型辅助桶。重读远端并集后再写，
                       让两个窗口同时生成的报告都能保留；旧测试宿主没有 loadData/锁时
                       退化为原来的单窗口写入，生产宿主始终走独占锁。 */
                    const remoteHistory = typeof this.loadData === "function"
                        ? await loadAnalysisSnapshots((key) => this.loadData(key), AGENT_ANALYSIS_CACHE_KEY)
                        : [];
                    const merged = mergeAnalysisSnapshots(localHistory, remoteHistory);
                    await this.saveData(AGENT_ANALYSIS_CACHE_KEY, merged);
                    this.analysisHistory = mergeAnalysisSnapshots(this.analysisHistory, merged);
                };
                const lock = (this as unknown as {withStorageLock?: <T>(operation: () => Promise<T>) => Promise<T>}).withStorageLock;
                if (typeof lock === "function") await lock.call(this, persist);
                else await persist();
            }).catch(() => {
                /* T-1860：保存失败回滚内存状态，防止未持久化快照残留 */
                this.analysisHistory = previousHistory;
                if (!stillCurrent()) return;
                updateSession({error: t("review.assistantCacheSaveFailed"), errorScope: scope});
                this.render(root);
            });
            this.render(root);
        } catch (error) {
            if (abortCtrl?.signal.aborted) return;
            if (requestMatches()) {
                updateSession({refreshing: false});
            }
            if (stillCurrent()) {
                updateSession({error: safeUserErrorDetail(error), errorScope: scope});
                this.render(root);
                showMessage(t("msg.summaryFail", {error: safeUserErrorDetail(error)}));
            }
        } finally {
            if (session && session.abortController === abortCtrl) {
                session.abortController = undefined;
            } else if (!session && self._summaryAbortController === abortCtrl) {
                self._summaryAbortController = undefined;
            }
            // An invalidated request must not leave the generate action stuck
            // loading; never clear a newer request's independent busy state.
            if (requestMatches() && (session?.refreshing ?? this.summaryRefreshing)) {
                updateSession({refreshing: false});
                if (stillCurrent()) this.render(root);
            }
        }
    }

    private suggestionNonce(): string {
        try { return crypto.randomUUID(); } catch { return `${Date.now()}-${Math.random().toString(36).slice(2)}`; }
    }

    private async handleSuggestionDecision(decision: "confirm" | "cancel") {
        const expectedId = this.suggestionWorkflow?.envelope.id;
        if (!expectedId) return;
        const outcome = await this.enqueueMutation(async () => {
            const stored = await this.loadData(SUGGESTION_WORKFLOW_STORAGE_NAME);
            const remote = typeof stored === "string" ? deserializeSuggestionWorkflow(stored, this.store.items) : undefined;
            this.suggestionWorkflow = mergeSuggestionWorkflows(this.suggestionWorkflow, remote);
            const current = this.suggestionWorkflow;
            if (!current || current.envelope.id !== expectedId) return {kind: "rejected" as const, reason: "invalid" as const};
            const token = createSuggestionDecisionToken(current.envelope, decision, new Date().toISOString(), this.suggestionNonce());
            const decided = decideSuggestion(current, token, decision, new Date());
            if (!decided.accepted) return {kind: "rejected" as const, reason: decided.reason};
            if (decision === "cancel") {
                this.suggestionWorkflow = decided.state;
                await this.persistSuggestionWorkflowUnlocked().catch((error) => showMessage(t("agent.workflowPersistFail", {error: safeUserErrorDetail(error)})));
                return {kind: "cancelled" as const, current, state: decided.state};
            }
            const applied = applySuggestion(decided.state, this.store);
            if (!applied.result.applied) {
                this.suggestionWorkflow = applied.state;
                await this.persistSuggestionWorkflowUnlocked().catch((error) => showMessage(t("agent.workflowPersistFail", {error: safeUserErrorDetail(error)})));
                return {kind: "apply-rejected" as const, current, state: applied.state};
            }
            const previousStore = this.store;
            const previousWorkflow = this.suggestionWorkflow;
            this.store = applied.result.store;
            this.suggestionWorkflow = applied.state;
            try {
                await this.persist();
            } catch (error) {
                this.store = previousStore;
                this.suggestionWorkflow = previousWorkflow;
                throw error;
            }
            await this.persistSuggestionWorkflowUnlocked().catch((error) => showMessage(t("agent.workflowPersistFail", {error: safeUserErrorDetail(error)})));
            return {kind: "confirmed" as const, current, state: applied.state};
        }).catch((error) => {
            showMessage(t("msg.saveFailedShort"));
            throw error;
        });
        if (!outcome) return;
        if (outcome.kind === "rejected") {
            showMessage(t(`agent.decision.${outcome.reason}`));
            return;
        }
        this.broadcast({type: "suggestion-workflow-updated", suggestionId: outcome.current.envelope.id, suggestionStatus: outcome.state.envelope.status});
        this.render();
        if (outcome.kind === "cancelled") {
            showMessage(t("agent.cancelledNotice", {title: outcome.current.envelope.title}));
            return;
        }
        showMessage(t("agent.confirmedNotice", {title: outcome.current.envelope.title}));
        if (outcome.kind === "apply-rejected") showMessage(t("agent.applyRejected"));
    }

    private async undoSuggestionWorkflow() {
        const expectedId = this.suggestionWorkflow?.envelope.id;
        if (!expectedId) return;
        const outcome = await this.enqueueMutation(async () => {
            const stored = await this.loadData(SUGGESTION_WORKFLOW_STORAGE_NAME);
            const remote = typeof stored === "string" ? deserializeSuggestionWorkflow(stored, this.store.items) : undefined;
            this.suggestionWorkflow = mergeSuggestionWorkflows(this.suggestionWorkflow, remote);
            const current = this.suggestionWorkflow;
            if (!current || current.envelope.id !== expectedId || !workflowActions(current).canUndo) return {kind: "none" as const};
            const undone = undoSuggestion(current, this.store);
            if (!undone.result.reverted) {
                this.suggestionWorkflow = undone.state;
                await this.persistSuggestionWorkflowUnlocked().catch((error) => showMessage(t("agent.workflowPersistFail", {error: safeUserErrorDetail(error)})));
                return {kind: "rejected" as const, current, state: undone.state};
            }
            const previousStore = this.store;
            const previousWorkflow = this.suggestionWorkflow;
            this.store = undone.result.store;
            this.suggestionWorkflow = undone.state;
            try {
                await this.persist();
            } catch (error) {
                this.store = previousStore;
                this.suggestionWorkflow = previousWorkflow;
                throw error;
            }
            await this.persistSuggestionWorkflowUnlocked().catch((error) => showMessage(t("agent.workflowPersistFail", {error: safeUserErrorDetail(error)})));
            return {kind: "reverted" as const, current, state: undone.state};
        }).catch((error) => {
            showMessage(t("msg.saveFailedShort"));
            throw error;
        });
        if (!outcome || outcome.kind === "none") return;
        this.broadcast({type: "suggestion-workflow-updated", suggestionId: outcome.current.envelope.id, suggestionStatus: outcome.state.envelope.status});
        this.render();
        if (outcome.kind === "rejected") {
            showMessage(t("agent.undoAccepted", {title: outcome.current.envelope.title}));
            showMessage(t("agent.undoRejected"));
        }
    }

    private downloadExport(format: "json" | "csv", scopeDays?: number) {
        return downloadExportFor(this as unknown as PluginOpsHost, format, scopeDays);
    }

    /* T-1217：报告 Markdown 走与 JSON/CSV 相同的下载边界。 */
    private downloadReportMarkdown(markdown: string) {
        return downloadReportMarkdownFor(markdown);
    }

    private getSummaryEvents(range: SummaryRange, date = new Date()): CheckinEvent[] {
        return getSummaryEventsValue(this.store, range, date);
    }

    /* 方法体外置于 render/bind-editor.ts（T-022）；宿主成员经 BindEditorHost 接口声明。 */
    private bindEditor(root: HTMLElement) {
        _editorModule?.bindEditorHandlers(root, this as unknown as BindEditorHost);
    }

    /* 方法体外置于 render/save-form.ts（T-022）。 */
    private async saveForm(data: FormData, editingId: string | undefined, submittedAt: ActionMoment, expectedFingerprint?: string, continueCreation?: boolean, root?: HTMLElement): Promise<string | undefined> {
        const editorMod = _editorModule ?? await loadEditorModule();
        if (!editorMod) {
            showMessage(t("chunk.failed"));
            return undefined;
        }
        const editor = root ? this.editorStateForRoot(root) : undefined;
        /* T-1231：解绑时清除旧锚点块上的本插件属性（尽力而为，不阻断保存）。 */
        const previousAnchor = editingId ? getItemById(this.store, editingId)?.noteAnchor : undefined;
        /* T-1486：联动预接线计划随表单提交；仅在条目真实落盘后消费（失败路径零副作用）。 */
        const plan = String(data.get("linkagePlan") || "");
        const savedItemId = await this.enqueueMutation(() => editorMod.saveEditorForm(this as unknown as SaveFormHost, data, editingId, submittedAt, expectedFingerprint, {continueCreation, stayOnPage: Boolean(root), root}));
        if (!savedItemId) return undefined;
        if (!editingId) this.advanceFirstSuccess("item-created");
        const newAnchor = editingId ? getItemById(this.store, editingId)?.noteAnchor : undefined;
        if (previousAnchor && (!newAnchor || newAnchor.blockId !== previousAnchor.blockId)) {
            this.suspendedAnchors.delete(`${editingId}:${previousAnchor.blockId}`);
            void this.clearAnchorAttrBestEffort(previousAnchor.blockId);
            clearAnchorResolveCache();
        }
        if (isTemplateLinkagePlan(plan)) await this.applyTemplateLinkagePlan(plan, savedItemId);
        /* T-1570：项目落盘后清除「已应用模板」标示（草稿保留语义——失败路径不清）。 */
        if (root && editor) {
            if (this.isCurrentEditorSession(root, editor)) {
                this.setEditorStateForRoot(root, {appliedTemplateNote: undefined});
                delete root.dataset.editorDraftBaseline;
                if (!continueCreation) this.showEditorReturn(root);
            }
        } else this.appliedTemplateNote = undefined;
        return savedItemId;
    }

    /* T-1488/T-1632：空状态一键装填——组合包内全部「新增」模板一次建项。条目字段=目录原样 +
        模型归一化（与逐条表单通道同一 normalizeCheckinItem 边界）；创建判定复用稳定锚点/别名
        application plan，避免语言切换或并发新建后按旧显示名重复创建；失败恢复旧 store。 */
    private async applyTemplatePackBulk(packId: string): Promise<number> {
        const pack = TEMPLATE_PACKS.find((candidate) => candidate.id === packId);
        if (!pack) return 0;
        const activeItems = this.store.items.filter((entry) => !entry.archived);
        const plan = buildTemplatePackApplicationPlan(pack.templates, CHECKIN_TEMPLATES, activeItems, {localizeName: (name: string) => templateName({name}), resolveAliases: templateNameAliases});
        const fresh = plan.entries.filter((entry) => entry.defaultDisposition === "create");
        if (!fresh.length) return 0;
        const today = dateKey(currentCalendarDate());
        const now = new Date().toISOString();
        const created = fresh
            .map((entry) => normalizeCheckinItem({
                id: makeId("item"),
                name: templateName(entry.template),
                templateAnchor: entry.template.name,
                icon: entry.template.icon,
                kind: entry.template.kind,
                target: entry.template.target,
                unit: entry.template.unit,
                ...(entry.template.recordStep ? {recordStep: entry.template.recordStep} : {}),
                schedule: {...entry.template.schedule, weekdays: entry.template.schedule.weekdays ? [...entry.template.schedule.weekdays] : undefined},
                group: entry.template.group,
                priority: entry.template.priority,
                ...(entry.template.timeSlot ? {timeSlot: entry.template.timeSlot} : {}),
                ...(entry.template.completionSource ? {completionSource: entry.template.completionSource} : {}),
                ...(entry.template.tomatoMode ? {tomatoMode: entry.template.tomatoMode} : {}),
                ...(entry.template.direction ? {direction: entry.template.direction} : {}),
                createdDate: today,
                createdAt: now,
                updatedAt: now,
            }))
            .filter((entry): entry is CheckinItem => Boolean(entry));
        if (!created.length) return 0;
        const previous = this.store;
        this.store = {...this.store, items: [...this.store.items, ...created]};
        try {
            await this.persist();
        } catch (err) {
            if (isLvSyncLockError(err)) {
                showMessage("思源正在同步云端改动，打卡项已暂存内存中，稍后将自动同步写盘", 4000, "info");
                for (const item of created) this.broadcast({type: "item-created", item});
                this.invalidateSummary();
                return created.length;
            }
            this.store = previous;
            showMessage(t("msg.createCheckinFail"));
            return 0;
        }
        for (const item of created) this.broadcast({type: "item-created", item});
        this.invalidateSummary();
        this.advanceFirstSuccess("item-created");
        return created.length;
    }

    /* T-1632：组合包部分应用。调用方在 enqueueMutation 内触发，方法本身在锁内
       以最新 store 重建计划，只有仍为「新增」且被勾选的条目进入一次保存；并发中
       已出现的同名项目会被安全跳过，保存失败恢复整批前的内存快照。 */
    private async applyTemplatePackSelected(packId: string, templateIndexes: readonly number[]): Promise<number> {
        const pack = TEMPLATE_PACKS.find((candidate) => candidate.id === packId);
        if (!pack) return 0;
        const activeItems = this.store.items.filter((entry) => !entry.archived);
        const plan = buildTemplatePackApplicationPlan(pack.templates, CHECKIN_TEMPLATES, activeItems, {localizeName: (name: string) => templateName({name}), resolveAliases: templateNameAliases});
        const selected = new Set(templateIndexes.filter((index) => Number.isInteger(index)));
        const fresh = plan.entries.filter((entry) => selected.has(CHECKIN_TEMPLATES.indexOf(entry.template)) && entry.defaultDisposition === "create");
        if (!fresh.length) return 0;
        const today = dateKey(currentCalendarDate());
        const now = new Date().toISOString();
        const created = fresh
            .map((entry) => normalizeCheckinItem({
                id: makeId("item"),
                name: templateName(entry.template),
                templateAnchor: entry.template.name,
                icon: entry.template.icon,
                kind: entry.template.kind,
                target: entry.template.target,
                unit: entry.template.unit,
                ...(entry.template.recordStep ? {recordStep: entry.template.recordStep} : {}),
                schedule: {...entry.template.schedule, weekdays: entry.template.schedule.weekdays ? [...entry.template.schedule.weekdays] : undefined},
                group: entry.template.group,
                priority: entry.template.priority,
                ...(entry.template.timeSlot ? {timeSlot: entry.template.timeSlot} : {}),
                ...(entry.template.completionSource ? {completionSource: entry.template.completionSource} : {}),
                ...(entry.template.tomatoMode ? {tomatoMode: entry.template.tomatoMode} : {}),
                ...(entry.template.direction ? {direction: entry.template.direction} : {}),
                createdDate: today,
                createdAt: now,
                updatedAt: now,
            }))
            .filter((entry): entry is CheckinItem => Boolean(entry));
        if (!created.length) return 0;
        const previous = this.store;
        this.store = {...this.store, items: [...this.store.items, ...created]};
        try {
            await this.persist();
        } catch (err) {
            if (isLvSyncLockError(err)) {
                showMessage("思源正在同步云端改动，打卡项已暂存内存中，稍后将自动同步写盘", 4000, "info");
                for (const item of created) this.broadcast({type: "item-created", item});
                this.invalidateSummary();
                return created.length;
            }
            this.store = previous;
            showMessage(t("msg.createCheckinFail"));
            return 0;
        }
        for (const item of created) this.broadcast({type: "item-created", item});
        this.invalidateSummary();
        this.advanceFirstSuccess("item-created");
        return created.length;
    }

    /* T-1486：联动预接线计划消费——health 追加按项目映射（重复/超容量时 no-op），sireader 单项目改绑；
        写入走既有偏好通道，持久化失败恢复旧偏好；已启用收件箱时立即摄取一次以拾取当日推送。 */
    private async applyTemplateLinkagePlan(plan: "health-steps" | "health-weight" | "sireader", itemId: string): Promise<void> {
        if (!itemId) return;
        if (plan === "health-steps" || plan === "health-weight") {
            const next = addHealthMetricBinding(this.healthInbox, plan === "health-steps" ? "steps" : "weight", itemId);
            if (!next) return;
            const previous = this.healthInbox;
            this.healthInbox = next;
            try {
                await this.persistViewPreferences();
            } catch {
                this.healthInbox = previous;
                showMessage(t("msg.prefSaveFail"));
                return;
            }
            showMessage(t("msg.linkageApplied", {name: t(plan === "health-steps" ? "set.healthMetricSteps" : "set.healthMetricWeight")}));
            if (next.enabled) void this.ingestHealthInbox();
            return;
        }
        const previousSireader = this.sireaderIntegration;
        this.sireaderIntegration = {...this.sireaderIntegration, enabled: true, itemId};
        try {
            await this.persistViewPreferences();
        } catch {
            this.sireaderIntegration = previousSireader;
            showMessage(t("msg.prefSaveFail"));
            return;
        }
        showMessage(t("msg.linkageApplied", {name: t("set.sireaderIntegration")}));
    }

    /* T-1908 / T-1910 / T-1912 / T-1915：设置页一键快速创建并绑定外部集成打卡项 */
    /* T-1995 傻瓜式联动：来源事件首次到达且从未绑定时，复用「找到或创建 → 绑定 → 启用」
       的幂等实现自动完成配置并提示；每来源每会话只尝试一次，失败不重试不刷屏。
       显式停用保护：停用不清空 itemId，因此 itemId 非空时本方法不会被调用。 */
    private autoBindingAttempted = new Set<"sireader" | "siplayer" | "weread">();

    private ensureIntegrationAutoBound(type: "sireader" | "siplayer" | "weread"): void {
        if (this.autoBindingAttempted.has(type) || this.disposed || this.disposing || !this.acceptingOperations) return;
        this.autoBindingAttempted.add(type);
        void this.quickCreateAndBindIntegrationItem(type).catch(() => undefined);
    }

    private async quickCreateAndBindIntegrationItem(type: "sireader" | "siplayer" | "weread" | "health" | "notequery", root?: HTMLElement): Promise<void> {
        if (type === "notequery") {
            const today = dateKey(currentCalendarDate());
            const now = new Date().toISOString();
            let item = this.store.items.find((i) => !i.archived && (i.name === "笔记打卡" || i.name === "写日记"));
            if (!item) {
                const created = normalizeCheckinItem({
                    id: makeId("item"),
                    name: "笔记打卡",
                    icon: "✍",
                    kind: "binary",
                    target: 1,
                    unit: "次",
                    schedule: {type: "daily"},
                    group: "联动",
                    priority: "medium",
                    createdDate: today,
                    createdAt: now,
                    updatedAt: now,
                });
                if (created) {
                    const previous = this.store;
                    this.store = {...this.store, items: [...this.store.items, created]};
                    try {
                        await this.persist();
                        this.broadcast({type: "item-created", item: created});
                        this.invalidateSummary();
                        this.advanceFirstSuccess("item-created");
                        item = created;
                    } catch (err) {
                        if (isLvSyncLockError(err)) {
                            showMessage("思源正在同步云端改动，打卡项已暂存内存中，稍后将自动同步写盘", 4000, "info");
                            this.broadcast({type: "item-created", item: created});
                            this.invalidateSummary();
                            item = created;
                        } else {
                            this.store = previous;
                            showMessage(t("msg.createCheckinFail"));
                            return;
                        }
                    }
                }
            }
            if (item) {
                this.applyPreference(() => {
                    this.noteQuery.itemId = item!.id;
                }, () => {
                    showMessage(t("msg.quickBound", {name: item!.name}));
                    this.render(root);
                });
            }
            return;
        }
        if (type === "health") {
            const today = dateKey(currentCalendarDate());
            const now = new Date().toISOString();
            const defs = [
                {metric: "steps" as const, name: "健康步数", kind: "quantity" as const, unit: "步", target: 6000, icon: "👟"},
                {metric: "weight" as const, name: "健康体重", kind: "quantity" as const, unit: "千克", target: 70, icon: "⚖"},
            ];
            const createdItems: CheckinItem[] = [];
            const bindings: Array<{metric: "steps" | "weight"; itemId: string}> = [...this.healthInbox.metricBindings];
            for (const def of defs) {
                let item = this.store.items.find((i) => !i.archived && i.name === def.name && i.unit === def.unit);
                if (!item) {
                    const created = normalizeCheckinItem({
                        id: makeId("item"),
                        name: def.name,
                        icon: def.icon,
                        kind: def.kind,
                        target: def.target,
                        unit: def.unit,
                        schedule: {type: "daily"},
                        group: "联动",
                        priority: "low",
                        createdDate: today,
                        createdAt: now,
                        updatedAt: now,
                    });
                    if (created) {
                        createdItems.push(created);
                        item = created;
                    }
                }
                if (item && !bindings.some((b) => b.metric === def.metric)) {
                    bindings.push({metric: def.metric, itemId: item.id});
                }
            }
            if (createdItems.length) {
                const previous = this.store;
                this.store = {...this.store, items: [...this.store.items, ...createdItems]};
                try {
                    await this.persist();
                    for (const item of createdItems) this.broadcast({type: "item-created", item});
                    this.invalidateSummary();
                    this.advanceFirstSuccess("item-created");
                } catch (err) {
                    if (isLvSyncLockError(err)) {
                        showMessage("思源正在同步云端改动，打卡项已暂存内存中，稍后将自动同步写盘", 4000, "info");
                        for (const item of createdItems) this.broadcast({type: "item-created", item});
                        this.invalidateSummary();
                    } else {
                        this.store = previous;
                        showMessage(t("msg.createCheckinFail"));
                        return;
                    }
                }
            }
            this.applyPreference(() => {
                this.healthInbox.metricBindings = bindings;
            }, () => {
                showMessage(t("msg.quickBound", {name: t("set.healthIntegration")}));
                this.render(root);
            });
            return;
        }
        if (type === "weread") {
            const today = dateKey(currentCalendarDate());
            const now = new Date().toISOString();
            const defs = [
                {key: "duration", name: "微信读书", kind: "duration" as const, unit: "分钟", target: 45, icon: "📖"},
                {key: "finish", name: "微信读书完本", kind: "binary" as const, unit: "本", target: 1, icon: "📕"},
                {key: "notes", name: "微信读书笔记", kind: "count" as const, unit: "条", target: 10, icon: "📝"},
            ];
            const createdItems: CheckinItem[] = [];
            const ids: Record<string, string> = {};
            for (const def of defs) {
                let item = this.store.items.find((i) => !i.archived && i.name === def.name && i.unit === def.unit);
                if (!item) {
                    const created = normalizeCheckinItem({
                        id: makeId("item"),
                        name: def.name,
                        icon: def.icon,
                        kind: def.kind,
                        target: def.target,
                        unit: def.unit,
                        schedule: {type: "daily"},
                        group: "联动",
                        priority: "medium",
                        createdDate: today,
                        createdAt: now,
                        updatedAt: now,
                    });
                    if (created) {
                        createdItems.push(created);
                        item = created;
                    }
                }
                if (item) ids[def.key] = item.id;
            }
            if (createdItems.length) {
                const previous = this.store;
                this.store = {...this.store, items: [...this.store.items, ...createdItems]};
                try {
                    await this.persist();
                    for (const item of createdItems) this.broadcast({type: "item-created", item});
                    this.invalidateSummary();
                    this.advanceFirstSuccess("item-created");
                } catch (err) {
                    if (isLvSyncLockError(err)) {
                        showMessage("思源正在同步云端改动，打卡项已暂存内存中，稍后将自动同步写盘", 4000, "info");
                        for (const item of createdItems) this.broadcast({type: "item-created", item});
                        this.invalidateSummary();
                    } else {
                        this.store = previous;
                        showMessage(t("msg.createCheckinFail"));
                        return;
                    }
                }
            }
            this.applyPreference(() => {
                if (ids.duration) this.wereadIntegration.itemId = ids.duration;
                if (ids.finish) this.wereadIntegration.finishItemId = ids.finish;
                if (ids.notes) this.wereadIntegration.notesItemId = ids.notes;
            }, () => {
                showMessage(t("msg.quickBound", {name: t("set.wereadIntegration")}));
                this.render(root);
            });
            return;
        }
        const isSireader = type === "sireader";
        const tplName = isSireader ? "思阅精读" : "思播精听";
        const tpl = CHECKIN_TEMPLATES.find((t) => t.name === tplName)
            || (isSireader ? CHECKIN_TEMPLATES.find((t) => t.name === "思阅阅读") : CHECKIN_TEMPLATES.find((t) => t.name === "思播观看"));
        if (!tpl) return;
        let targetItem = this.store.items.find((i) => !i.archived && i.unit === "分钟" && (i.name === tpl.name || i.templateAnchor === tpl.name));
        if (!targetItem) {
            const today = dateKey(currentCalendarDate());
            const now = new Date().toISOString();
            const created = normalizeCheckinItem({
                id: makeId("item"),
                name: templateName(tpl),
                templateAnchor: tpl.name,
                icon: tpl.icon,
                kind: tpl.kind,
                target: tpl.target,
                unit: tpl.unit,
                schedule: {...tpl.schedule, weekdays: tpl.schedule.weekdays ? [...tpl.schedule.weekdays] : undefined},
                group: tpl.group,
                priority: tpl.priority,
                createdDate: today,
                createdAt: now,
                updatedAt: now,
            });
            if (created) {
                const previous = this.store;
                this.store = {...this.store, items: [...this.store.items, created]};
                try {
                    await this.persist();
                    targetItem = created;
                    this.broadcast({type: "item-created", item: created});
                    this.invalidateSummary();
                    this.advanceFirstSuccess("item-created");
                } catch (err) {
                    if (isLvSyncLockError(err)) {
                        showMessage("思源正在同步云端改动，打卡项已暂存内存中，稍后将自动同步写盘", 4000, "info");
                        targetItem = created;
                        this.broadcast({type: "item-created", item: created});
                        this.invalidateSummary();
                    } else {
                        this.store = previous;
                        showMessage(t("msg.createCheckinFail"));
                        return;
                    }
                }
            }
        }
        if (targetItem) {
            this.applyPreference(() => {
                if (isSireader) {
                    this.sireaderIntegration.itemId = targetItem!.id;
                    this.sireaderIntegration.enabled = true;
                } else {
                    this.siplayerIntegration.itemId = targetItem!.id;
                    this.siplayerIntegration.enabled = true;
                }
            }, () => {
                showMessage(t("msg.quickBound", {name: targetItem!.name}));
                this.render(root);
            });
        }
    }

    /* T-1486：编辑器联动建议卡片的绑定状态投影（显示名，只读）。 */
    /* T-1487：名称联想的目录对照（zh 锚点 + 当前语言显示名），供编辑器建议行命中内置模板。 */
    private nameInferenceCatalog(): ReadonlyArray<{anchor: string; display: string}> {
        return CHECKIN_TEMPLATES.map((template) => ({anchor: template.name, display: templateName(template)}));
    }

    private linkageState(): LinkageBindingState {
        const itemName = (itemId: string) => getActiveItemById(this.store, itemId)?.name || "";
        return {
            healthStepItemNames: this.healthInbox.metricBindings.filter((binding) => binding.metric === "steps").map((binding) => itemName(binding.itemId)).filter(Boolean),
            healthWeightItemNames: this.healthInbox.metricBindings.filter((binding) => binding.metric === "weight").map((binding) => itemName(binding.itemId)).filter(Boolean),
            sireaderItemName: this.sireaderIntegration.itemId ? itemName(this.sireaderIntegration.itemId) : "",
            journalPresetCount: this.resolvedJournalTemplateList().length,
        };
    }

    private async archiveEditingItem(root?: HTMLElement) {
        const editor = root ? this.editorStateForRoot(root) : this.createEditorRootContext();
        if (!editor.editingId) {
            return;
        }
        const current = getItemById(this.store, editor.editingId);
        if (!current) {
            return;
        }
        const moment = captureActionMoment();
        const expectedFingerprint = editor.editingFingerprint;
        if (await this.enqueueMutation(() => this.setItemArchived(current.id, !current.archived, moment, expectedFingerprint))) {
            if (root) delete root.dataset.editorDraftBaseline;
            if (!root || this.isCurrentEditorSession(root, editor)) this.showToday(root);
        }
    }

    /** 删除打卡项及其全部记录（D-165）：确认层展示影响，persist 链自动写入删除前恢复点，
        事件墓碑防多窗口旧数据重放复活。 */
    private async deleteItemWithRecords(itemId: string): Promise<boolean> {
        const item = getItemById(this.store, itemId);
        if (!item || this.disposed || this.disposing) return false;
        const recordCount = this.store.events.filter((event) => event.itemId === itemId).length;
        /* T-1429 · R-A9：删除前影响预览——外部幂等身份保留、锚点/联动清理、可恢复性显式声明。 */
        const impact = projectLifecycleImpact(collectLifecycleFacts(item, this.store.events), "delete");
        const impactNote = t("editor.deleteImpactExtra", {identities: impact.externalIdentitiesRetained, anchors: impact.anchorsCleared, occasions: impact.occasionLinksCleared});
        if (!await openConfirmDialog({ title: t("editor.deleteItem") || "删除打卡项", message: t("editor.deleteItemConfirm", {name: item.name, n: recordCount}) + impactNote, danger: true })) return false;
        return this.enqueueMutation(async () => {
            const current = getItemById(this.store, itemId);
            if (!current) {
                if (this.currentPage === "today") this.renderBackgroundUpdate();
                return true;
            }
            let currentRecordCount = 0;
            for (const event of this.store.events) if (event.itemId === itemId) currentRecordCount += 1;
            if (currentRecordCount !== recordCount) {
                showMessage(t("msg.deleteImpactChanged"));
                return false;
            }
            const previous = this.store;
            const moment = captureActionMoment();
            this.store = deleteItemCascade(this.store, itemId, moment.occurredAt);
            try {
                await this.persist();
            } catch {
                this.store = previous;
                showMessage(t("msg.saveFail"));
                this.renderBackgroundUpdate();
                return false;
            }
            this.invalidateSummary();
            clearAnchorResolveCache();
            this.broadcast({type: "item-deleted", item: current});
            showMessage(t("msg.itemDeleted", {name: current.name}));
            if (this.currentPage === "today") this.renderBackgroundUpdate();
            return true;
        });
    }

    /** Today 批量删除：确认统计与删除投影均为单次线性扫描，整批只持久化一次。 */
    private async deleteItemsWithRecords(itemIds: string[]): Promise<boolean> {
        const requestedIds = new Set(itemIds.filter((id) => typeof id === "string" && id));
        const items = this.store.items.filter((item) => requestedIds.has(item.id) && !item.archived);
        if (!items.length || this.disposed || this.disposing) return false;
        const ids = new Set(items.map((item) => item.id));
        let recordCount = 0;
        for (const event of this.store.events) if (ids.has(event.itemId)) recordCount += 1;
        if (!await openConfirmDialog({ title: t("today.bulkDelete") || "批量删除", message: t("today.bulkDeleteConfirm", {n: items.length, records: recordCount}), danger: true })) return false;
        return this.enqueueMutation(async () => {
            const currentItems = this.store.items.filter((item) => ids.has(item.id) && !item.archived);
            let currentRecordCount = 0;
            for (const event of this.store.events) if (ids.has(event.itemId)) currentRecordCount += 1;
            if (currentItems.length !== items.length || currentRecordCount !== recordCount) {
                showMessage(t("msg.deleteImpactChanged"));
                return false;
            }
            const previous = this.store;
            const moment = captureActionMoment();
            this.store = deleteItemsCascade(this.store, [...ids], moment.occurredAt);
            try {
                await this.persist();
            } catch {
                this.store = previous;
                showMessage(t("msg.saveFailedShort"));
                return false;
            }
            this.invalidateSummary();
            clearAnchorResolveCache();
            for (const item of currentItems) this.broadcast({type: "item-deleted", item});
            showMessage(t("msg.itemsDeleted", {n: currentItems.length}));
            return true;
        });
    }

    private async deleteEditingItem(root?: HTMLElement): Promise<boolean> {
        const editor = root ? this.editorStateForRoot(root) : this.createEditorRootContext();
        if (!editor.editingId) return false;
        const deleted = await this.deleteItemWithRecords(editor.editingId);
        if (deleted) {
            if (root) delete root.dataset.editorDraftBaseline;
            if (!root || this.isCurrentEditorSession(root, editor)) this.showToday(root);
        }
        return deleted;
    }

    private async deleteArchivedItem(itemId: string): Promise<boolean> {
        const deleted = await this.deleteItemWithRecords(itemId);
        if (deleted) this.renderBackgroundUpdate();
        return deleted;
    }

    private async restoreArchivedItems(itemIds: string[]): Promise<boolean> {
        const requestedIds = new Set(itemIds.filter((id) => typeof id === "string" && id));
        if (!requestedIds.size || this.disposed || this.disposing) return false;
        return this.enqueueMutation(async () => {
            const moment = captureActionMoment();
            const previous = this.store;
            const restored: CheckinItem[] = [];
            const nextItems = this.store.items.map((item) => {
                if (!requestedIds.has(item.id) || !item.archived) return item;
                const archivePeriods = item.archivePeriods.map((period) => ({...period}));
                const openIndex = archivePeriods.findIndex((period) => !period.endDate);
                if (openIndex >= 0) {
                    if (archivePeriods[openIndex].startDate >= moment.localDate) archivePeriods.splice(openIndex, 1);
                    else archivePeriods[openIndex] = {...archivePeriods[openIndex], endDate: moment.localDate};
                }
                const updated = {...item, archived: false, archivePeriods, updatedAt: nextItemUpdatedAt(item.updatedAt, moment.occurredAt)};
                restored.push(updated);
                return updated;
            });
            if (!restored.length) return false;
            this.store = {...this.store, items: nextItems};
            try {
                await this.persist();
            } catch {
                this.store = previous;
                showMessage(t("msg.saveFail"));
                this.renderBackgroundUpdate();
                return false;
            }
            this.invalidateSummary();
            for (const item of restored) this.broadcast({type: "item-updated", item});
            showMessage(t("msg.itemsRestored", {n: restored.length}));
            this.renderBackgroundUpdate();
            return true;
        });
    }

    private async deleteArchivedItems(itemIds: string[]): Promise<boolean> {
        const requestedIds = new Set(itemIds.filter((id) => typeof id === "string" && id));
        const items = this.store.items.filter((item) => requestedIds.has(item.id) && item.archived);
        if (!items.length || this.disposed || this.disposing) return false;
        const ids = new Set(items.map((item) => item.id));
        let recordCount = 0;
        for (const event of this.store.events) if (ids.has(event.itemId)) recordCount += 1;
        /* T-1429 · R-A9：批量删除同样注入生命周期影响汇总（身份保留/锚点/联动/恢复点）。 */
        const impactBatch = projectLifecycleBatch(items.map((item) => collectLifecycleFacts(item, this.store.events)), "delete");
        const impactNote = t("archived.bulkDeleteImpact", {identities: impactBatch.totals.externalIdentitiesRetained, anchors: impactBatch.totals.anchorsCleared, occasions: impactBatch.totals.occasionLinksCleared});
        if (!await openConfirmDialog({ title: t("archived.bulkDelete") || "彻底删除归档项", message: t("archived.bulkDeleteConfirm", {n: ids.size, records: recordCount}) + impactNote, danger: true })) return false;
        return this.enqueueMutation(async () => {
            const currentItems = this.store.items.filter((item) => ids.has(item.id) && item.archived);
            let currentRecordCount = 0;
            for (const event of this.store.events) if (ids.has(event.itemId)) currentRecordCount += 1;
            if (currentItems.length !== items.length || currentRecordCount !== recordCount) {
                showMessage(t("msg.deleteImpactChanged"));
                return false;
            }
            const previous = this.store;
            const moment = captureActionMoment();
            this.store = deleteItemsCascade(this.store, [...ids], moment.occurredAt);
            try {
                await this.persist();
            } catch {
                this.store = previous;
                showMessage(t("msg.saveFail"));
                this.renderBackgroundUpdate();
                return false;
            }
            this.invalidateSummary();
            clearAnchorResolveCache();
            for (const item of currentItems) this.broadcast({type: "item-deleted", item});
            showMessage(t("msg.itemsDeleted", {n: currentItems.length}));
            this.renderBackgroundUpdate();
            return true;
        });
    }

    private async toggleItem(itemId: string, moment: ActionMoment, desiredComplete: boolean, expectedRevisionFingerprint?: string, eventsToUndo: readonly CheckinEvent[] = []): Promise<boolean> {
        const item = getActiveItemById(this.store, itemId);
        const actionDate = calendarDateFromKey(moment.localDate);
        if (!item || !isItemAvailableOnDate(item, actionDate)) {
            return false;
        }
        if (!expectedRevisionFingerprint || this.revisionFingerprint(item, actionDate) !== expectedRevisionFingerprint) {
            showMessage(t("msg.conflictCheckin"));
            this.renderBackgroundUpdate();
            return false;
        }
        const revision = getItemRevisionForDate(item, actionDate);
        const binaryAtMost = getItemDirectionForDate(item, actionDate) === "atMost" && revision.kind === "binary";
        // For a limiting binary habit the requested toggle state describes
        // whether a lapse is recorded, while isComplete describes avoidance.
        const complete = binaryAtMost
            ? getEventsForDay(this.store, item.id, actionDate).some((event) => !isSkipEvent(event))
            : isComplete(this.store, item, actionDate);
        if (complete === desiredComplete) {
            return true;
        }
        if (!desiredComplete) {
            const previous = this.store;
            const deletedEvents = this.store.events.filter((event) => eventsToUndo.some((snapshot) => snapshot.id === event.id
                || Boolean(snapshot.externalRef && snapshot.itemId === event.itemId && snapshot.source === event.source && snapshot.externalRef === event.externalRef)));
            const next = removeEvents(this.store, eventsToUndo, moment.occurredAt);
            if (next === this.store) {
                this.renderBackgroundUpdate();
                return false;
            }
            this.store = next;
            try {
                await this.persist();
            } catch {
                this.store = previous;
                showMessage(t("msg.saveFail"));
                this.renderBackgroundUpdate();
                return false;
            }
            this.invalidateSummary();
            this.broadcast({type: "event-deleted", item, deletedEvents});
            this.broadcast({type: "analytics-updated", analyticsAsOf: moment.localDate});
            this.pendingLocalItemId = item.id;
            this.pendingLocalItemDate = moment.localDate;
            this.renderBackgroundUpdate();
            return true;
        }
        const target = revision.schedule.type === "quota" ? revision.schedule.quota?.amount || revision.target : revision.target;
        const remaining = binaryAtMost || revision.schedule.type === "quota" && revision.schedule.quota?.countMode === "dates"
            ? 1
            : Math.max(target - getProgress(this.store, item, actionDate), 0.1);
        return Boolean(await this.recordEvent(item, remaining, moment, expectedRevisionFingerprint));
    }

    private async recordEvent(item: CheckinItem, value: number, moment: ActionMoment, expectedRevisionFingerprint?: string, note?: string, attachment?: string, externalRef?: string, energy?: 1 | 2 | 3 | 4 | 5, options?: {skipLifelogAppend?: boolean}): Promise<CheckinEvent | undefined> {
        if (!isValidLocalDateInput(moment.localDate) || moment.localDate > dateKey(currentCalendarDate())) {
            return undefined;
        }
        const current = getActiveItemById(this.store, item.id);
        const actionDate = calendarDateFromKey(moment.localDate);
        const revision = current ? getItemRevisionForDate(current, actionDate) : undefined;
        if (!current || !revision || !isItemAvailableOnDate(current, actionDate)) {
            return undefined;
        }
        if (externalRef) {
            const existing = this.store.events.find((event) => event.itemId === current.id && event.externalRef === externalRef);
            if (existing) {
                /* T-1786：幂等回显已有事件时对齐 recentRecord 回执与撤销对象 */
                const currentStreak = computeStreaksValue(this.store).get(current.id) || 0;
                this.setRecentRecord({
                    eventId: existing.id,
                    itemId: current.id,
                    message: t("msg.recordedToast", {name: current.name, value: formatNumber(existing.value), unit: revision.unit || "次"}),
                    progress: getProgress(this.store, current, actionDate),
                    target: revision.schedule.type === "quota" ? revision.schedule.quota?.amount || revision.target : revision.target,
                    unit: revision.unit || "次",
                    source: existing.source,
                    localDate: existing.localDate,
                    ...(STREAK_MILESTONES.includes(currentStreak) ? {milestone: currentStreak} : {}),
                });
                return {...existing};
            }
        }
        if (revision.kind === "binary" && (getItemDirectionForDate(current, actionDate) === "atMost"
            ? getEventsForDay(this.store, current.id, actionDate).some((event) => !isSkipEvent(event))
            : isComplete(this.store, current, actionDate))) {
            return undefined;
        }
        if (!expectedRevisionFingerprint || this.revisionFingerprint(current, actionDate) !== expectedRevisionFingerprint) {
            showMessage(t("msg.conflictRecord"));
            this.renderBackgroundUpdate();
            return undefined;
        }
        const previous = this.store;
        const wasComplete = isComplete(previous, current, actionDate);
        const prevStreak = computeStreaksValue(previous, this.streakFreezePeriods).get(current.id) || 0;
        const source: CheckinEvent["source"] = externalRef?.startsWith("agent:") ? "api" : "manual";
        const repair = Boolean(externalRef?.startsWith("streak-repair"));
        const event = this.makeEvent(current, value, source, revision.unit, note?.trim() || undefined, externalRef, moment, attachment, energy, repair);
        const next = appendEvent(this.store, event);
        if (next === this.store) return undefined;
        this.store = next;
        try {
            await this.persist();
        } catch {
            this.store = previous;
            showMessage(t("msg.saveFail"));
            this.renderBackgroundUpdate();
            return undefined;
        }
        this.invalidateSummary();
        this.broadcast({type: "event-recorded", item: current, event});
        this.broadcast({type: "analytics-updated", analyticsAsOf: event.localDate});
        void this.writebackNoteAnchor(current, {state: "done", value, unit: revision.unit});
        if (!options?.skipLifelogAppend) {
            void this.appendLifelogToJournal(current, event);
        }
        void this.writeSummaryResidentForDate(event.localDate);
        if (current.noteAnchor?.appendNotes && event.note) {
            void this.appendNoteToAnchor(current, buildAnchorNoteMarkdown({date: event.localDate, itemName: current.name, stateText: t("anchor.stateDone"), note: event.note}));
        }
        /* 6.0 occasion linkage: completing a generated one-shot item resolves its occasion. */
        if (current.linkedOccasionId && isComplete(this.store, current, actionDate)) {
            void this.enqueueMutation(() => this.setOccasionCompleted(current.linkedOccasionId!, moment.localDate, true));
        }
        const currentStreak = computeStreaksValue(this.store, this.streakFreezePeriods).get(current.id) || 0;
        const nowComplete = isComplete(this.store, current, actionDate);
        const crossedComplete = wasComplete !== nowComplete;
        const crossedStreakBadge = (prevStreak > 1) !== (currentStreak > 1);
        const valStr = formatNumber(value);
        const unitStr = revision.unit || "次";
        try {
            lvActivity.record({
                source: "打卡",
                category: "habit",
                title: repair ? `救赎补卡: ${current.name}` : `完成 ${current.name} +${valStr}${unitStr}`,
                detail: note?.trim() || undefined,
            });
        } catch {
            // 防御降级
        }
        this.setRecentRecord({
            eventId: event.id,
            itemId: current.id,
            message: t("msg.recordedToast", {name: current.name, value: formatNumber(value), unit: revision.unit || "次"}),
            progress: getProgress(this.store, current, actionDate),
            target: revision.schedule.type === "quota" ? revision.schedule.quota?.amount || revision.target : revision.target,
            unit: revision.unit || "次",
            /* T-1776：回执携带事件身份事实——来源标注与"查看此记录"按本事件呈现。 */
            source: event.source,
            localDate: event.localDate,
            lifelogSynced: this.lifelogJournal.enabled && (!isSkipEvent(event) || this.lifelogJournal.includeSkip),
            /* R-18.5（D-263 收尾）：连击命中里程碑 → 庆祝升级为里程碑级（其余为日常轻反馈）。 */
            ...(STREAK_MILESTONES.includes(currentStreak) ? {milestone: currentStreak} : {}),
        });
        this.pendingLocalItemId = current.id;
        this.pendingLocalItemDate = moment.localDate;
        this.pulseCard(this.activeRoot ?? this.tabElement ?? this.dockElement ?? document.body, item.id);
        this.patchNeedsFullRenderForItemId = (crossedComplete || ((this.pendingOnly || this.completedCollapsed) && nowComplete) || crossedStreakBadge)
            ? current.id
            : undefined;
        const didPatch = this.patchItemCard(current.id);
        if (!didPatch) {
            this.renderBackgroundUpdate();
        }
        this.maybeAutoArchiveAfterRecord(current);
        return {...event};
    }

    /**
     * S6: 局部 Patch 增量更新单个打卡卡片 DOM（不破坏整页 innerHTML，保持输入框焦点）
     */
    public patchItemCard(itemId: string, patchData?: CardPatchData): boolean {
        if (!patchData && this.patchNeedsFullRenderForItemId === itemId) {
            this.patchNeedsFullRenderForItemId = undefined;
            return false;
        }
        this.patchNeedsFullRenderForItemId = undefined;
        const item = getActiveItemById(this.store, itemId);
        if (!item) return false;
        const today = currentCalendarDate();
        const revision = getItemRevisionForDate(item, today);
        const progress = getProgress(this.store, item, today);
        const target = revision.schedule.type === "quota" ? revision.schedule.quota?.amount || revision.target : revision.target;
        const complete = isComplete(this.store, item, today);
        const percent = target > 0 ? (progress / target) * 100 : 0;
        const currentStreak = computeStreaksValue(this.store, this.streakFreezePeriods).get(item.id) || 0;
        const resolvedPatch: CardPatchData = patchData ?? {
            itemId: item.id,
            complete,
            progress,
            target,
            unit: revision.unit || "次",
            percent,
            currentStreak,
            remainingValue: Math.max(0, target - progress),
        };
        const candidateRoots = [this.dockElement, this.tabElement, this.quickDialogElement, ...this.roots()]
            .filter((root, index, arr): root is HTMLElement => Boolean(root && root.isConnected && arr.indexOf(root) === index));
        const todayRoots = candidateRoots.filter((root) => this.pageForRoot(root) === "today");
        if (!todayRoots.length) return false;

        // 当完成态跳变、开启 pendingOnly/completedCollapsed 需移区，或连击徽章跨过 >1 阈值时，
        // 局部 Patch 无法安全移动分区或插入缺失的连击徽章，回退全量重绘。
        if ((this.pendingOnly || this.completedCollapsed) && resolvedPatch.complete) {
            return false;
        }
        const escapeId = typeof CSS !== "undefined" && typeof CSS.escape === "function" ? CSS.escape(itemId) : itemId;
        for (const root of todayRoots) {
            const card = root.querySelector<HTMLElement>(`.lc-checkin__item[data-item-id="${escapeId}"]`);
            if (!card) return false;
            if (card.classList.contains("is-complete") !== resolvedPatch.complete) return false;
            const hasStreakBadge = Boolean(card.querySelector(".lc-checkin__streak-badge"));
            if ((resolvedPatch.currentStreak > 1) !== hasStreakBadge) return false;
        }

        const scheduledItems = this.store.items.filter((entry) => !entry.archived && isScheduledToday(entry, today));
        const completed = scheduledItems.filter((entry) => isComplete(this.store, entry, today)).length;
        const completionRate = scheduledItems.length ? Math.round((completed / scheduledItems.length) * 100) : 0;

        let allPatched = true;
        for (const root of todayRoots) {
            const ok = patchTodaySurface(root, {
                card: resolvedPatch,
                overviewRingPercent: completionRate,
                completedCount: completed,
                scheduledCount: scheduledItems.length,
            });
            if (!ok) allPatched = false;
        }

        if (!allPatched) {
            return false;
        }

        return true;
    }

    private setRecentRecord(record: RecentRecord) {
        this.advanceFirstSuccess("record-done");
        this.advanceFirstSuccess("feedback-shown");
        this.recentRecord = record;
        this.syncRecentRecordToast();
        const todayVisible = Boolean(this.activeRoot && this.pageForRoot(this.activeRoot) === "today" && this.activeRoot.isConnected);
        if (!todayVisible) {
            lvNotify.card({
                source: t("dock.title"),
                title: record.message,
                message: t("today.checkinProgress", {progress: formatNumber(record.progress), target: formatNumber(record.target), unit: record.unit}),
                level: "success",
                duration: 6000,
                actions: [
                    {
                        label: t("today.undoCheckin"),
                        primary: true,
                        onClick: async () => {
                            await this.undoRecentRecord();
                            this.render();
                        },
                    },
                ],
            });
        }
        if (this.recentRecordTimer !== undefined) window.clearTimeout(this.recentRecordTimer);
        this.recentRecordTimer = window.setTimeout(() => {
            this.recentRecord = undefined;
            this.recentRecordTimer = undefined;
            this.syncRecentRecordToast();
        }, 2600);
    }

    private async undoRecentRecord(): Promise<boolean> {
        const recent = this.recentRecord;
        if (!recent) return false;
        this.recentRecord = undefined;
        if (this.recentRecordTimer !== undefined) {
            window.clearTimeout(this.recentRecordTimer);
            this.recentRecordTimer = undefined;
        }
        this.syncRecentRecordToast();
        const event = getEventById(this.store, recent.eventId);
    if (!event) {
        this.renderBackgroundUpdate();
        return false;
    }
    /* T-1886 / T-2003：撤销打卡时联动清理当日日记中刚刚追加的 LifeLog 块，若块失效则软关联安全兜底 */
    const pendingLifelog = this.pendingLifelogEvents.get(event.id);
    if (pendingLifelog) {
        pendingLifelog.cancelled = true;
        this.pendingLifelogEvents.delete(event.id);
    }
    this.undoneLifelogEventIds.add(event.id);
    const lifelogBlockId = this.recentLifelogBlocks.get(event.id);
    if (lifelogBlockId) {
        this.recentLifelogBlocks.delete(event.id);
        void this.kernelPost("/api/block/deleteBlock", {id: lifelogBlockId}).then((res: {code?: number; msg?: string}) => {
            const success = res && res.code === 0;
            this.auditEntries = appendStoreAudit(this.auditEntries, {
                type: "anchor",
                at: new Date().toISOString(),
                details: {
                    channel: "lifelog-journal-undo",
                    blockId: lifelogBlockId,
                    eventId: event.id,
                    status: success ? "deleted" : "soft-reconciled",
                },
            });
            this.scheduleAuditPersist();
        }).catch(() => undefined);
    }
    const moment = captureActionMoment();
        let undone = false;
        await this.enqueueMutation(async () => {
            const previous = this.store;
            const next = removeEvents(this.store, [event], moment.occurredAt);
            if (next === this.store) return;
            this.store = next;
            try {
                await this.persist();
                lvLaunchpad.haptic(10);
            } catch {
                this.store = previous;
                /* T-1795：撤销失败恢复撤销 token（同事件仍可再次撤销，回执原样重新呈现；
                   store 已回滚，回执内的进度/目标值仍然准确）。 */
                this.setRecentRecord(recent);
                showMessage(t("msg.undoFail"));
                return;
            }
            undone = true;
            this.invalidateSummary();
            this.broadcast({type: "event-deleted", item: getItemById(this.store, event.itemId), deletedEvents: [event]});
            this.pendingLocalItemId = event.itemId;
            this.pendingLocalItemDate = event.localDate;
            lvNotify.capsule({
                source: t("dock.title"),
                message: t("today.undoneCheckin"),
                level: "info",
            });
            this.renderBackgroundUpdate();
        });
        return undone;
    }

    /* 方法体外置于 render/focus-adapter.ts（T-022）。 */
    private startFocus(itemId: string, adapterId?: string): Promise<boolean> {
        return startFocusFor(this as unknown as FocusAdapterHost, itemId, adapterId);
    }

    private findFocusAdapter(item: CheckinItem, date = new Date(), adapterId?: string): FocusAdapter | undefined {
        return findFocusAdapterFor(this as unknown as FocusAdapterHost, item, date, adapterId);
    }

    private canStartWithAdapter(adapter: FocusAdapter, item: CheckinItem, date: Date): boolean {
        return canStartWithAdapter(this as unknown as FocusAdapterHost, adapter, item, date);
    }

    private stopAdapterSilently(adapter: FocusAdapter): Promise<void> {
        return stopAdapterSilently(adapter);
    }

    private stopFocus(): Promise<boolean> {
        return stopFocusFor(this as unknown as FocusAdapterHost);
    }

    public async repairStreak(itemId: string, note?: string, expectedYesterdayKey?: string): Promise<boolean> {
        const item = getItemById(this.store, itemId);
        if (!item) return false;
        const now = currentCalendarDate();
        const yesterdayDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 12);
        let yesterdayKey = dateKey(yesterdayDate);
        // 2026-11-21 走查修复：确认弹窗跨午夜时，用户确认的是「弹窗里展示的那一天」。
        // 原先确认时各自重算昨天键，会出现“看着 11-20 补、实际补了 11-21”。以确认时透传的展示键为准。
        if (expectedYesterdayKey && /^\d{4}-\d{2}-\d{2}$/.test(expectedYesterdayKey) && expectedYesterdayKey !== yesterdayKey) {
            const [y, m, d] = expectedYesterdayKey.split("-").map(Number);
            if (Number.isFinite(y) && Number.isFinite(m) && Number.isFinite(d)) {
                yesterdayKey = expectedYesterdayKey;
                yesterdayDate.setTime(new Date(y, m - 1, d, 12).getTime());
            }
        }
        const monthPrefix = dateKey(now).slice(0, 7);
        const used = getMonthlyStreakRepairCount(this.store, item.id, monthPrefix);
        if (used >= MONTHLY_STREAK_REPAIR_LIMIT) {
            showMessage(t("today.streakRepairExhausted"));
            return false;
        }
        const revision = getItemRevisionForDate(item, yesterdayDate);
        const targetVal = revision.kind === "binary" ? 1 : Math.max(1, revision.target || getRecordStep(revision.kind, revision.unit, revision.recordStep));
        const val = revision.kind === "binary" ? 1 : Math.max(0.1, targetVal - getProgress(this.store, item, yesterdayDate));
        const moment: ActionMoment = {
            localDate: yesterdayKey,
            // 2026-11-21 走查修复：改用仓内既定的正午 UTC 锚定（bind-today.ts 同款）。原 23:59Z 在 UTC+8
            // 实为本地次日 07:59，补卡事件在回顾/片段流中恒显示为次日清晨。
            occurredAt: `${yesterdayKey}T12:00:00.000Z`,
        };
        const fingerprint = this.revisionFingerprint(item, yesterdayDate);
        const event = await this.enqueueMutation(() => this.recordEvent(item, val, moment, fingerprint, note, undefined, `streak-repair:${item.id}:${yesterdayKey}`));
        if (event) {
            lvLaunchpad.haptic(10);
            this.refreshLaunchpadBadge();
            return true;
        }
        return false;
    }

    public openStreakRepairConfirm(item: CheckinItem, card: HTMLElement, root: HTMLElement): void {
        const now = currentCalendarDate();
        const yesterdayDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 12);
        const yesterdayKey = dateKey(yesterdayDate);
        const appearance = this.resolvedAppearance();
        const palette = this.palette || "lavender";
        const repairHostClass = this.isMobileFrontend ? "lc-checkin lc-checkin-dialog-host lc-checkin-modal-host--mobile" : "lc-checkin lc-checkin-dialog-host";
        const repairSurfaceId = "checkin-streak-repair-dialog";
        let unregisterRepairSurface: (() => void) | null = null;
        let unbindRepairViewport: (() => void) | null = null;
        let trap: ReturnType<typeof createFocusTrap> | null = null;
        const dialog = new Dialog({
            title: escapeHtml(t("today.streakRepairTitle", {name: item.name})),
            content: `<div class="${repairHostClass}" data-appearance="${escapeHtml(appearance)}" data-palette="${escapeHtml(palette)}" style="min-height:0;height:auto;padding:16px;">
                ${this.isMobileFrontend ? `<div class="lc-checkin__mobile-modal-header"><strong class="lc-checkin__mobile-modal-title">${escapeHtml(t("today.streakRepairTitle", {name: item.name}))}</strong><button type="button" class="lc-checkin__mobile-modal-close" data-repair-close aria-label="${t("common.close")}">✕</button></div>` : ""}
                <p style="margin:0 0 12px;font-size:13px;line-height:1.5;">${escapeHtml(t("today.streakRepairDesc", {date: yesterdayKey}))}</p>
                <label class="lc-checkin__field" style="display:block;margin-bottom:16px;">
                    <span style="font-size:12px;display:block;margin-bottom:4px;">${t("today.streakRepairNote")}</span>
                    <input type="text" data-repair-note class="lc-checkin__streak-repair-note" placeholder="${t("today.streakRepairNotePlaceholder")}" style="width:100%;box-sizing:border-box;min-height:36px;padding:6px 10px;" />
                </label>
                <div style="display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap;">
                    <button type="button" class="lc-checkin__text-button" data-repair-cancel>${t("common.cancel")}</button>
                    <button type="button" class="lc-checkin__primary-button" data-repair-confirm>${t("today.streakRepairConfirm")}</button>
                </div>
            </div>`,
            width: this.isMobileFrontend ? "92vw" : "min(420px, 94vw)",
            destroyCallback: () => {
                unregisterRepairSurface?.();
                unregisterRepairSurface = null;
                unbindRepairViewport?.();
                unbindRepairViewport = null;
                trap?.release();
                trap = null;
            },
        });
        dialog.element.classList?.add?.("lc-checkin-dialog-root");
        dialog.element.setAttribute?.("data-appearance", appearance);
        dialog.element.setAttribute?.("data-palette", palette);
        const repairContainer = dialog.element.querySelector<HTMLElement>(".b3-dialog__container");
        repairContainer?.classList?.add?.("lc-checkin-dialog");
        repairContainer?.setAttribute?.("data-appearance", appearance);
        if (appearance === "dark") repairContainer?.classList?.add?.("lc-checkin-dialog--dark");
        if (this.isMobileFrontend) {
            dialog.element.classList?.add?.("lc-checkin-subdialog-root");
            repairContainer?.classList?.add?.("lc-checkin-modal-container--mobile", "lc-checkin-dialog--custom-header");
            unbindRepairViewport = bindVisualViewportInset(repairContainer, {maxHeightProp: "--lc-vv-h"});
        } else {
            dialog.element.querySelector<HTMLElement>(".b3-dialog__scroller")?.classList?.add?.("lc-checkin-dialog-scroller");
        }
        unregisterRepairSurface = lvSurfaceStack?.push?.({
            id: repairSurfaceId,
            type: "dialog",
            dismiss: () => { dialog.destroy(); return true; },
        }) ?? null;
        let repairScrimDown = false;
        dialog.element.addEventListener("pointerdown", (event) => {
            const target = event.target as HTMLElement | null;
            repairScrimDown = target === dialog.element || Boolean(target?.classList?.contains("b3-dialog__scrim"));
        });
        dialog.element.addEventListener("click", (event) => {
            const target = event.target as HTMLElement | null;
            const upOnScrim = target === dialog.element || Boolean(target?.classList?.contains("b3-dialog__scrim"));
            const startedOnScrim = repairScrimDown;
            repairScrimDown = false;
            if (startedOnScrim && upOnScrim) {
                dialog.destroy();
            }
        });
        dialog.element.addEventListener("keydown", (event: KeyboardEvent) => {
            if (event.isComposing || event.keyCode === 229) {
                event.stopPropagation();
                return;
            }
            if (event.key === "Escape") {
                const top = lvSurfaceStack?.top?.();
                if (top && top.id !== repairSurfaceId) return;
                event.preventDefault();
                event.stopPropagation();
                dialog.destroy();
            }
        }, true);
        dialog.element.querySelectorAll<HTMLElement>("[data-repair-cancel], [data-repair-close]").forEach((btn) => btn.addEventListener("click", () => dialog.destroy()));
        dialog.element.querySelector<HTMLElement>("[data-repair-confirm]")?.addEventListener("click", async () => {
            const input = dialog.element.querySelector<HTMLInputElement>("[data-repair-note]");
            const note = input?.value.trim() || undefined;
            dialog.destroy();
            const ok = await this.repairStreak(item.id, note, yesterdayKey);
            if (ok) {
                const actions = card.querySelector<HTMLElement>(".lc-checkin__streak-repair-actions");
                if (actions) {
                    actions.innerHTML = `<span class="lc-checkin__streak-repair-success">${t("today.streakRepairSuccess")}</span>`;
                }
                card.classList.add("is-success");
                setTimeout(() => {
                    if (!this.disposed && !this.disposing && root.isConnected) {
                        this.render(root);
                    }
                }, 2000);
            }
        });
        trap = createFocusTrap(dialog.element, { initialFocus: "[data-repair-note]", restoreFocus: true, fallbackToContainer: true });
        trap.activate();
    }

    private makeEvent(item: CheckinItem, value: number, source: CheckinEvent["source"], unit: string, note?: string, externalRef?: string, moment = captureActionMoment(), attachment?: string, energy?: 1 | 2 | 3 | 4 | 5, repair?: boolean): CheckinEvent {
        return makeEventValue(item, value, source, unit, note, externalRef, moment, attachment, energy, repair);
    }

    public freezeTodayDirect(): void {
        const todayKey = dateKey(currentCalendarDate());
        const exists = Boolean(findActiveGlobalFreezePeriod(this.streakFreezePeriods, todayKey));
        if (exists) {
            lvNotify.capsule({ source: "小驴打卡", message: t("streak.freezeActiveToday") });
            return;
        }
        this.applyPreference(
            () => {
                this.streakFreezePeriods = [
                    ...(this.streakFreezePeriods || []),
                    {
                        startDate: todayKey,
                        endDate: todayKey,
                        reason: t("streak.freezeDefaultReason"),
                    },
                ];
                this.currentStreaks = this.computeStreaks();
            },
            () => {
                lvNotify.capsule({ source: "小驴打卡", message: t("streak.freezeTodaySet") });
            },
            () => {
                this.currentStreaks = this.computeStreaks();
                showMessage(t("msg.prefSaveFail"));
                this.renderBackgroundUpdate();
            },
        );
        this.renderBackgroundUpdate();
    }

    public openStreakFreezeDialog(): void {
        const appearance = this.resolvedAppearance();
        const palette = this.palette || "lavender";
        const itemNameById = new Map(this.store.items.map((entry) => [entry.id, entry.name]));
        const renderListHtml = () => {
            const periods = this.streakFreezePeriods || [];
            if (periods.length === 0) {
                return `<p style="margin:8px 0;font-size:12px;color:var(--lc-checkin-muted);">${t("set.streakFreezeEmpty")}</p>`;
            }
            return `<ul style="list-style:none;padding:0;margin:0 0 12px;display:grid;gap:6px;">${periods.map((p, idx) => {
                const scopeTag = p.itemIds?.length
                    ? ` <small class="lc-checkin__item-tag">🛡️ 仅限: ${escapeHtml(p.itemIds.map((id) => itemNameById.get(id) || id).join("、"))}</small>`
                    : ` <small class="lc-checkin__item-tag">🧊 全局</small>`;
                return `
                <li style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;padding:8px 10px;background:var(--lc-checkin-muted-surface);border-radius:var(--lc-checkin-radius-sm,6px);font-size:12px;">
                    <span><strong>${escapeHtml(p.startDate)} ~ ${escapeHtml(p.endDate)}</strong>${scopeTag}${p.reason ? ` <small style="color:var(--lc-checkin-muted);">(${escapeHtml(p.reason)})</small>` : ""}</span>
                    <button type="button" class="lc-checkin__text-button lc-checkin__freeze-del" data-freeze-del="${idx}" style="min-height:28px;padding:2px 8px;color:var(--lc-checkin-danger-text);font-size:12px;">${t("common.delete")}</button>
                </li>
            `;
            }).join("")}</ul>`;
        };

        const freezeHostClass = this.isMobileFrontend ? "lc-checkin lc-checkin-dialog-host lc-checkin-modal-host--mobile" : "lc-checkin lc-checkin-dialog-host";
        const freezeSurfaceId = "checkin-streak-freeze-dialog";
        let unregisterFreezeSurface: (() => void) | null = null;
        let unbindFreezeViewport: (() => void) | null = null;
        let trap: ReturnType<typeof createFocusTrap> | null = null;
        const dialog = new Dialog({
            title: t("set.streakFreezeTitle"),
            content: `<div class="${freezeHostClass}" data-appearance="${escapeHtml(appearance)}" data-palette="${escapeHtml(palette)}" style="min-height:0;height:auto;padding:16px;">
                ${this.isMobileFrontend ? `<div class="lc-checkin__mobile-modal-header"><strong class="lc-checkin__mobile-modal-title">${escapeHtml(t("set.streakFreezeDialogTitle"))}</strong><button type="button" class="lc-checkin__mobile-modal-close" data-freeze-close aria-label="${t("common.close")}">✕</button></div>` : `<h3 style="margin:0 0 8px;font-size:14px;font-weight:700;">${t("set.streakFreezeDialogTitle")}</h3>`}
                <p style="margin:0 0 12px;font-size:12px;color:var(--lc-checkin-muted);line-height:1.4;">${t("set.streakFreezeHint")}</p>
                <div data-freeze-list>${renderListHtml()}</div>
                <div style="display:grid;gap:8px;padding-top:8px;border-top:1px solid var(--lc-checkin-border);">
                    <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
                        <input type="date" data-freeze-start style="padding:6px 8px;font-size:13px;border:1px solid var(--lc-checkin-border);border-radius:6px;background:var(--lc-checkin-surface);" />
                        <span style="font-size:12px;">~</span>
                        <input type="date" data-freeze-end style="padding:6px 8px;font-size:13px;border:1px solid var(--lc-checkin-border);border-radius:6px;background:var(--lc-checkin-surface);" />
                        <div style="display:flex;gap:6px;margin-left:auto;flex-wrap:wrap;">
                            <button type="button" class="lc-checkin__text-button lc-checkin__freeze-preset" data-freeze-preset="today" style="min-height:28px;padding:2px 8px;font-size:12px;">${t("streak.freezeTodayBtn")}</button>
                            <button type="button" class="lc-checkin__text-button lc-checkin__freeze-preset" data-freeze-preset="3days" style="min-height:28px;padding:2px 8px;font-size:12px;">${t("streak.freeze3DaysBtn")}</button>
                            <button type="button" class="lc-checkin__text-button lc-checkin__freeze-preset" data-freeze-preset="week" style="min-height:28px;padding:2px 8px;font-size:12px;">${t("streak.freezeWeekBtn")}</button>
                        </div>
                    </div>
                    <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
                        <input type="text" data-freeze-reason placeholder="${t("streak.freezeReasonPlaceholder")}" maxlength="40" style="flex:1 1 160px;min-width:140px;padding:6px 8px;font-size:13px;border:1px solid var(--lc-checkin-border);border-radius:6px;background:var(--lc-checkin-surface);" />
                        <button type="button" class="lc-checkin__primary-button lc-checkin__freeze-add" data-freeze-add style="min-height:32px;padding:0 14px;font-size:13px;">${t("set.streakFreezeAdd")}</button>
                    </div>
                </div>
            </div>`,
            width: this.isMobileFrontend ? "92vw" : "min(440px, 94vw)",
            destroyCallback: () => {
                unregisterFreezeSurface?.();
                unregisterFreezeSurface = null;
                unbindFreezeViewport?.();
                unbindFreezeViewport = null;
                trap?.release();
                trap = null;
            },
        });
        dialog.element.classList?.add?.("lc-checkin-dialog-root");
        dialog.element.setAttribute?.("data-appearance", appearance);
        dialog.element.setAttribute?.("data-palette", palette);
        const freezeContainer = dialog.element.querySelector<HTMLElement>(".b3-dialog__container");
        freezeContainer?.classList?.add?.("lc-checkin-dialog");
        freezeContainer?.setAttribute?.("data-appearance", appearance);
        if (appearance === "dark") freezeContainer?.classList?.add?.("lc-checkin-dialog--dark");
        if (this.isMobileFrontend) {
            dialog.element.classList?.add?.("lc-checkin-subdialog-root");
            freezeContainer?.classList?.add?.("lc-checkin-modal-container--mobile", "lc-checkin-dialog--custom-header");
            unbindFreezeViewport = bindVisualViewportInset(freezeContainer, {maxHeightProp: "--lc-vv-h"});
        } else {
            dialog.element.querySelector<HTMLElement>(".b3-dialog__scroller")?.classList?.add?.("lc-checkin-dialog-scroller");
        }
        unregisterFreezeSurface = lvSurfaceStack?.push?.({
            id: freezeSurfaceId,
            type: "dialog",
            dismiss: () => { dialog.destroy(); return true; },
        }) ?? null;
        dialog.element.addEventListener("keydown", (event: KeyboardEvent) => {
            if (event.isComposing || event.keyCode === 229) {
                event.stopPropagation();
                return;
            }
            if (event.key === "Escape") {
                const top = lvSurfaceStack?.top?.();
                if (top && top.id !== freezeSurfaceId) return;
                event.preventDefault();
                event.stopPropagation();
                dialog.destroy();
            }
        }, true);

        const refreshFreezeList = () => {
            const container = dialog.element.querySelector<HTMLElement>("[data-freeze-list]");
            if (container) container.innerHTML = renderListHtml();
        };

        /* 单次事件委托：列表刷新后不再重复绑定 [data-freeze-preset] / [data-freeze-add]。 */
        let freezeScrimDown = false;
        dialog.element.addEventListener("pointerdown", (event) => {
            const target = event.target as HTMLElement | null;
            freezeScrimDown = target === dialog.element || Boolean(target?.classList?.contains("b3-dialog__scrim"));
        });
        dialog.element.addEventListener("click", (event) => {
            const target = event.target as HTMLElement | null;
            const upOnScrim = target === dialog.element || Boolean(target?.classList?.contains("b3-dialog__scrim"));
            const startedOnScrim = freezeScrimDown;
            freezeScrimDown = false;
            if ((startedOnScrim && upOnScrim) || target?.closest?.("[data-freeze-close]")) {
                dialog.destroy();
                return;
            }
            const presetBtn = target?.closest?.<HTMLElement>("[data-freeze-preset]");
            if (presetBtn) {
                const preset = presetBtn.dataset.freezePreset;
                const startInput = dialog.element.querySelector<HTMLInputElement>("[data-freeze-start]");
                const endInput = dialog.element.querySelector<HTMLInputElement>("[data-freeze-end]");
                if (!startInput || !endInput) return;
                const now = currentCalendarDate();
                const todayStr = dateKey(now);
                startInput.value = todayStr;
                if (preset === "today") {
                    endInput.value = todayStr;
                } else if (preset === "3days") {
                    const end = new Date(now);
                    end.setDate(end.getDate() + 2);
                    endInput.value = dateKey(end);
                } else if (preset === "week") {
                    const end = new Date(now);
                    const day = end.getDay();
                    const diff = day === 0 ? 0 : 7 - day;
                    end.setDate(end.getDate() + diff);
                    endInput.value = dateKey(end);
                }
                return;
            }
            const delBtn = target?.closest?.<HTMLElement>("[data-freeze-del]");
            if (delBtn) {
                const idx = Number(delBtn.dataset.freezeDel);
                const livePeriods = [...(this.streakFreezePeriods || [])];
                if (Number.isInteger(idx) && idx >= 0 && idx < livePeriods.length) {
                    livePeriods.splice(idx, 1);
                    this.applyPreference(() => {
                        this.streakFreezePeriods = livePeriods;
                    }, () => refreshFreezeList(), () => {
                        this.currentStreaks = this.computeStreaks();
                        showMessage(t("msg.prefSaveFail"));
                        this.renderBackgroundUpdate();
                        refreshFreezeList();
                    });
                    this.currentStreaks = this.computeStreaks();
                    this.renderBackgroundUpdate();
                    refreshFreezeList();
                }
                return;
            }
            const addBtn = target?.closest?.<HTMLElement>("[data-freeze-add]");
            if (addBtn) {
                const startInput = dialog.element.querySelector<HTMLInputElement>("[data-freeze-start]");
                const endInput = dialog.element.querySelector<HTMLInputElement>("[data-freeze-end]");
                const reasonInput = dialog.element.querySelector<HTMLInputElement>("[data-freeze-reason]");
                const startDate = startInput?.value.trim() || "";
                const endDate = endInput?.value.trim() || "";
                const reason = reasonInput?.value.trim() || undefined;
                if (!startDate || !endDate || startDate > endDate) {
                    showMessage(t("today.invalidDateFormat"));
                    return;
                }
                const livePeriods = [...(this.streakFreezePeriods || [])];
                if (/免死|金牌|token|shield/i.test(reason || "")) {
                    const monthPrefix = startDate.slice(0, 7);
                    const used = getMonthlyStreakFreezeCount(livePeriods, monthPrefix);
                    if (used >= MONTHLY_STREAK_FREEZE_LIMIT) {
                        showMessage(`本月自律免死金牌已达上限 (${used}/${MONTHLY_STREAK_FREEZE_LIMIT})`);
                        return;
                    }
                }
                livePeriods.push({startDate, endDate, ...(reason ? {reason} : {})});
                this.applyPreference(() => {
                    this.streakFreezePeriods = livePeriods;
                }, () => refreshFreezeList(), () => {
                    this.currentStreaks = this.computeStreaks();
                    showMessage(t("msg.prefSaveFail"));
                    this.renderBackgroundUpdate();
                    refreshFreezeList();
                });
                this.currentStreaks = this.computeStreaks();
                this.renderBackgroundUpdate();
                lvNotify.capsule({ source: "小驴打卡", message: t("streak.freezeAdded") });
                if (reasonInput) reasonInput.value = "";
                refreshFreezeList();
            }
        });

        trap = createFocusTrap(dialog.element, { initialFocus: "[data-freeze-start]", restoreFocus: true, fallbackToContainer: true });
        trap.activate();
    }

    private cloneItem(item: CheckinItem): CheckinItem {
        return cloneItemValue(item);
    }

    private itemFingerprint(item: CheckinItem): string {
        return itemFingerprintValue(item);
    }

    private revisionFingerprint(item: CheckinItem, date: Date): string {
        return revisionFingerprintValue(item, date);
    }

    private cloneItemForDate(item: CheckinItem, date: Date): CheckinItem {
        return cloneItemForDateValue(item, date);
    }

    private broadcast(event: CheckinIntegrationEvent) {
        if (this.disposed || this.disposing) return;
        emitIntegrationEvent({
            ...event,
            item: event.item ? this.cloneItem(event.item) : undefined,
            event: event.event ? {...event.event} : undefined,
            deletedEvents: event.deletedEvents?.map((deletedEvent) => ({...deletedEvent})),
        });
    }

    private persist(store: CheckinStore = this.store): Promise<void> {
        if (this.teardownWrites.shouldIntercept()) {
            /* 拆除期排队的写合并为收尾一次补写：每个整文件写入是「读备份-写备份-写主档-回读校验」四次 IO，
               逐个落盘会在宿主拆除预算内排不完，导致末次打卡被截断。 */
            return Promise.resolve();
        }
        if (this.disposed || !this.storageReady) {
            return Promise.reject(new Error("数据存储尚未就绪"));
        }
        const snapshot = this.cloneStore(store);
        this.saveState = "saving";
        this.renderBackgroundUpdate();
        let persistedSnapshot = snapshot;
        const write = this.saveQueue.catch(() => undefined).then(async () => {
            /* Capture the restore-point baseline inside the serialized write.
               Calls can enqueue back-to-back before the first save settles;
               taking this snapshot outside the queue would make every pending
               write point at the same stale baseline and silently drop the
               intermediate committed state from history. */
            const previous = this.cloneStore(this.lastPersistedStore);
            // 备份 snapshot 历史与主存储落盘并行化，消除串行 IO 阻塞
            const backupPromise = (async () => {
                try {
                    const history = appendStoreSnapshotHistory(await safeWithSyncRetry(() => this.loadData(BACKUP_STORAGE_NAME)), createStoreSnapshotEnvelope(previous));
                    await safeWithSyncRetry(() => this.saveData(BACKUP_STORAGE_NAME, history));
                    this.snapshotHistory = readStoreSnapshotHistory(history);
                } catch (e) {
                    this.recordDiagnostic("save-failed", safeUserErrorDetail(e));
                }
            })();

            const verified = await persistNormalizedStoreWithVerification(
                snapshot,
                () => safeWithSyncRetry(() => this.loadData(STORAGE_NAME)),
                (candidate) => safeWithSyncRetry(() => this.saveData(STORAGE_NAME, candidate)),
            );
            persistedSnapshot = verified.store;
            this.store = mergeNormalizedStores(this.store, verified.store);
            this.lastStoreReconciledAt = Date.now();
            await backupPromise;
        });
        this.saveQueue = write.catch((error) => {
            this.saveState = "error";
            this.recordDiagnostic("save-failed", safeUserErrorDetail(error));
            if (!isSyncLockError(error)) {
                showMessage(t("msg.saveDataFail", {error: safeUserErrorDetail(error)}));
            }
            this.renderBackgroundUpdate();
        });
        void write.then(() => {
            this.lastPersistedStore = this.cloneStore(persistedSnapshot);
            if (this.saveState === "saving") this.saveState = "idle";
            this.renderBackgroundUpdate();
            this.scheduleVaultBackup();
        }, () => undefined);
        return write;
    }

    /** 与已落盘的建议工作流文本建立基线：非字符串（旧格式/异常内容）时清空基线，保证下一次真的写盘。 */
    private rememberSuggestionWorkflowBaseline(stored: unknown): void {
        this.lastPersistedSuggestionWorkflow = typeof stored === "string" ? stored : undefined;
    }

    /** 建议工作流使用独立版本化存储，不混入主打卡 store。 */
    private persistSuggestionWorkflow(): Promise<void> {
        if (this.disposed || !this.storageReady) return Promise.reject(new Error("数据存储尚未就绪"));
        const write = this.auxiliarySaveQueue.catch(() => undefined).then(async () => {
            if (typeof this.ensureTier2Loaded === "function") await this.ensureTier2Loaded();
            return this.withStorageLock(() => this.persistSuggestionWorkflowUnlocked());
        }).then(() => {
            this.renderBackgroundUpdate();
        });
        this.auxiliarySaveQueue = write.catch((error) => {
            if (!this.disposed && !this.disposing) showMessage(t("agent.workflowPersistFail", {error: safeUserErrorDetail(error)}));
        });
        return write;
    }

    private async persistSuggestionWorkflowUnlocked(): Promise<void> {
        const stored = await this.loadData(SUGGESTION_WORKFLOW_STORAGE_NAME);
        const remote = typeof stored === "string" ? deserializeSuggestionWorkflow(stored, this.store.items) : undefined;
        this.suggestionWorkflow = mergeSuggestionWorkflows(this.suggestionWorkflow, remote);
        const payload = this.suggestionWorkflow ? serializeSuggestionWorkflow(this.suggestionWorkflow) : "";
        if (payload === stored) {
            this.lastPersistedSuggestionWorkflow = payload;
            return;
        }
        await this.saveData(SUGGESTION_WORKFLOW_STORAGE_NAME, payload);
        this.lastPersistedSuggestionWorkflow = payload;
    }

    private async persistOccasions(root?: HTMLElement): Promise<void>;
    private async persistOccasions(store: OccasionStore, root?: HTMLElement): Promise<void>;
    private async persistOccasions(storeOrRoot: OccasionStore | HTMLElement = this.occasionStore, uiRoot?: HTMLElement): Promise<void> {
        await this.ensureTier2Loaded();
        const isRoot = typeof HTMLElement !== "undefined" && storeOrRoot instanceof HTMLElement;
        const store: OccasionStore = isRoot ? this.occasionStore : storeOrRoot as OccasionStore;
        const surfaceRoot: HTMLElement | undefined = isRoot ? storeOrRoot as HTMLElement : uiRoot;
        if (this.disposed || !this.storageReady) return Promise.reject(new Error("数据存储尚未就绪"));
        /* T-1622：写前重读合并——共享 id 的完成日期取双方并集，删除墓碑优先，
           远端新建事项可被采用；远端读取失败按本地写入。 */
        let merged = store;
        try {
            const stored = await safeWithSyncRetry(() => this.loadData(OCCASIONS_STORAGE_NAME));
            if (stored) merged = mergeOccasionCompletions(store, normalizeOccasionStore(stored));
        } catch {
            /* 远端读取失败不阻断本窗口写入 */
        }
        if (merged !== store && store === this.occasionStore) this.occasionStore = merged;
        const snapshot: OccasionStore = {
            version: 1,
            occasions: merged.occasions.map((item) => ({...item, completedDates: [...item.completedDates]})),
            ...(merged.tombstones?.length ? {tombstones: merged.tombstones.map((tombstone) => ({...tombstone}))} : {}),
        };
        const write = this.saveQueue.catch(() => undefined).then(() => safeWithSyncRetry(() => this.saveData(OCCASIONS_STORAGE_NAME, snapshot)).then(() => { this.scheduleVaultBackup(); }));
        this.saveQueue = write.catch((error) => {
            if (!surfaceRoot || this.isCurrentOccasionSurface(surfaceRoot)) showMessage(t("msg.occasionPersistFail", {error: safeUserErrorDetail(error)}));
        });
        return write;
    }

    /* 6.0 P1 bulk operations: multi-select pending rows, then complete/archive in one pass.
       方法体外置于 render/today-bindings.ts（T-022 可选收尾）。 */
    private bindBulkMode(root: HTMLElement) {
        bindBulkModeFor(this as unknown as TodayBindingsHost, root);
    }

    /* 7.0 P3 CSV import: group rows by name, create missing items (binary when
       every value is 1), append events with source "import"; identical
       item+date+value+unit rows are skipped as duplicates. */
    private importCsvRows(rows: Array<{name: string; date: string; value: number; unit: string; binary: boolean}>): {itemsCreated: number; eventsCreated: number; duplicates: number} {
        const result = importCsvRowsInto(this.store, rows);
        this.store = result.store;
        return {itemsCreated: result.itemsCreated, eventsCreated: result.eventsCreated, duplicates: result.duplicates};
    }

    /* T-1218 Loop 导入：计划落库 + 持久化前自动快照（persist 管线）；导出为两个同构 CSV。 */
    private importLoopPlan(plan: LoopImportPlan, conflictDispositions?: ReadonlyMap<string, ImportConflictDisposition>): {itemsCreated: number; eventsCreated: number; duplicates: number; skippedRows: number} {
        const result = importLoopPlanInto(this.store, plan, conflictDispositions);
        this.store = result.store;
        return {itemsCreated: result.itemsCreated, eventsCreated: result.eventsCreated, duplicates: result.duplicates, skippedRows: result.skippedRows};
    }

    private downloadLoopExport() {
        return downloadLoopExportFor(this.cloneStore());
    }

    /* T-1231 / T-1854：内核调用有界超时与卸载阻断——
       卸载期间立即拒绝；超时 10s 竞态兜底，清理定时器；尽力而为旁路，不阻断打卡主路径。 */
    private async kernelPost<T = {code?: number; msg?: string}>(url: string, payload: unknown, timeoutMs = DEFAULT_KERNEL_POST_TIMEOUT_MS): Promise<T> {
        if (this.disposed || this.disposing) {
            return Promise.reject(new Error("plugin-disposed"));
        }
        if (url === "/api/query/sql") {
            const stmt = typeof (payload as {stmt?: unknown})?.stmt === "string" ? ((payload as {stmt: string}).stmt).trim() : "";
            if (!stmt || !/^SELECT\b/i.test(stmt)) {
                console.warn("[小驴打卡] 拦截非只读或空 SQL 请求:", stmt);
                return Promise.resolve({code: -1, msg: "empty-or-invalid-sql", data: []} as unknown as T);
            }
        }
        const runOnce = (): Promise<T> => {
            let timer: ReturnType<typeof setTimeout> | undefined;
            const timeoutPromise = new Promise<never>((_, reject) => {
                timer = setTimeout(() => reject(new Error("kernel-post-timeout")), timeoutMs);
            });
            return Promise.race([
                fetchSyncPost(url, payload) as Promise<T>,
                timeoutPromise,
            ]).finally(() => {
                if (timer) clearTimeout(timer);
            });
        };
        let lastSyncLockResponse: T | undefined;
        try {
            return await safeWithSyncRetry(async () => {
                if (this.disposed || this.disposing) throw new Error("plugin-disposed");
                const res = await runOnce();
                if (res && typeof res === "object" && (res as {code?: unknown}).code === -1 && isLvSyncLockError(res)) {
                    lastSyncLockResponse = res;
                    throw res;
                }
                return res;
            });
        } catch (err) {
            if (lastSyncLockResponse !== undefined && err === lastSyncLockResponse) {
                return lastSyncLockResponse;
            }
            throw err;
        }
    }

    /** 在思源文档指定 Markdown 小节（或默认「#### 🐴 小驴记录」折叠区）下按时间顺序追加块（思源标题块 h 为叶子节点，不可作为 appendBlock 的 parentID）。 */
    private async appendUnderMarkdownSection(docId: string, sectionHeader: string | undefined, markdown: string): Promise<{parentID: string; createdBlockId?: string; ok: boolean}> {
        const header = sectionHeader?.trim();
        const extractBlockId = (res: unknown): string | undefined => {
            const data = (res as {data?: Array<{doOperations?: Array<{id?: string}>}>})?.data;
            return Array.isArray(data) ? data[0]?.doOperations?.[0]?.id : undefined;
        };
        const sanitizeDiaryZoneMarkdown = (raw: string): string => {
            const text = String(raw || "");
            if (!/^\s*#{1,4}(?:\s|$)/m.test(text)) return text;
            const lines = text.split(/\r?\n/);
            const firstNonEmptyIdx = lines.findIndex((line) => line.trim().length > 0);
            if (firstNonEmptyIdx >= 0 && /^\s*#{1,4}\s+(.+)$/.test(lines[firstNonEmptyIdx])) {
                const title = lines[firstNonEmptyIdx].replace(/^\s*#{1,4}\s+/, "").trim();
                const rest = lines.slice(firstNonEmptyIdx + 1);
                while (rest.length > 0 && !rest[0].trim()) rest.shift();
                while (rest.length > 0 && !rest[rest.length - 1].trim()) rest.pop();
                const bodyLines = rest.map((line) => {
                    const trimmed = line.trimEnd();
                    if (!trimmed) return ">";
                    const headingMatch = trimmed.match(/^\s*#{1,6}\s+(.+)$/);
                    return headingMatch ? `> **${headingMatch[1].trim()}**` : `> ${trimmed}`;
                });
                const packed = [`> [!TIP] ${title}`, ...(bodyLines.length ? [">", ...bodyLines] : [])].join("\n");
                return text.endsWith("\n") ? `${packed}\n` : packed;
            }
            return lines
                .map((line) => line.replace(/^(\s*)#{1,4}(\s+.*)$/, "$1#####$2"))
                .join("\n");
        };
        const normalizeSectionText = (raw: string): string =>
            String(raw || "")
                .replace(/^\s*(?:#{1,6}\s+|[-*+]\s+|>\s*)+/gm, "")
                .replace(/\[!(?:TIP|NOTE|INFO|WARNING|CAUTION)\]\s*/gi, "")
                .replace(/\s+/g, " ")
                .trim();
        const listZoneChildren = async (zoneHeadingId: string, headingLevel: number): Promise<Array<{id?: string; type?: string; subType?: string; subtype?: string; content?: string; markdown?: string; ial?: string}> | null> => {
            const res = await this.kernelPost("/api/block/getChildBlocks", {id: docId}).catch(() => undefined) as {code?: number; data?: unknown} | undefined;
            if (!res || (typeof res.code === "number" && res.code !== 0) || !Array.isArray(res.data)) return null;
            const children = res.data as Array<{id?: string; type?: string; subType?: string; subtype?: string; content?: string; markdown?: string; ial?: string}>;
            const zoneIdx = children.findIndex((c) => c?.id === zoneHeadingId);
            if (zoneIdx < 0) return [];
            const inZone: Array<{id?: string; type?: string; subType?: string; subtype?: string; content?: string; markdown?: string; ial?: string}> = [];
            for (let i = zoneIdx + 1; i < children.length; i += 1) {
                const ch = children[i];
                if (!ch) continue;
                const sub = String(ch.subType || ch.subtype || "");
                if (ch.type === "h" || /^h[1-6]$/i.test(sub)) {
                    const m = sub.match(/^h([1-6])$/i);
                    const lvl = m ? Number(m[1]) : 6;
                    if (lvl <= headingLevel) break;
                }
                inZone.push(ch);
            }
            return inZone;
        };

        let nextHeadingId = "";
        if (header) {
            const escapedDoc = docId.replace(/'/g, "''");
            const found = await this.kernelPost("/api/query/sql", {
                stmt: `SELECT id, content FROM blocks WHERE root_id = '${escapedDoc}' AND type = 'h' ORDER BY sort ASC, id ASC LIMIT 200`,
            }).catch(() => undefined);
            if (!found || found.code !== 0 || !Array.isArray((found as {data?: unknown}).data)) {
                return {parentID: docId, ok: false};
            }
            const headings = (found as {data: Array<{id?: string; content?: string}>}).data;
            const normalizedHeader = header.replace(/^#{1,6}\s+/, "").trim();
            const matchIdx = headings.findIndex((row) => {
                const c = String(row.content || "").trim();
                return c === header || (normalizedHeader !== "" && c === normalizedHeader);
            });
            if (matchIdx >= 0) {
                nextHeadingId = String(headings[matchIdx + 1]?.id || "");
            } else {
                const headRes = await this.kernelPost("/api/block/appendBlock", {
                    data: `### ${normalizedHeader || header}\n`,
                    dataType: "markdown",
                    parentID: docId,
                }).catch(() => undefined) as {code?: number; data?: unknown} | undefined;
                if (!headRes || (typeof headRes.code === "number" && headRes.code !== 0)) {
                    return {parentID: docId, ok: false};
                }
            }
        } else {
            // 默认折叠区路径：定位/创建失败、insertBlock 被拒绝或位置不可确认时，严禁静默回退根末尾 appendBlock
            try {
                const zone = await ensureXiaolvDiaryZone(docId, {
                    postFn: (endpoint, payload) => this.kernelPost(endpoint, payload) as Promise<{code: number; msg?: string; data?: any}>,
                });
                if (!zone?.ok || !zone.zoneHeadingId || !zone.anchorBlockId) {
                    return {parentID: docId, ok: false};
                }
                const beforeChildren = await listZoneChildren(zone.zoneHeadingId, zone.headingLevel);
                if (beforeChildren === null) {
                    return {parentID: docId, ok: false};
                }
                const beforeIds = new Set(beforeChildren.map((c) => String(c.id || "")).filter(Boolean));
                const safeSectionMarkdown = sanitizeDiaryZoneMarkdown(markdown);
                const inserted = await this.kernelPost("/api/block/insertBlock", {
                    data: safeSectionMarkdown,
                    dataType: "markdown",
                    previousID: zone.anchorBlockId,
                    parentID: docId,
                }).catch(() => undefined) as {code?: number; data?: unknown} | undefined;
                if (!inserted || (typeof inserted.code === "number" && inserted.code !== 0)) {
                    return {parentID: docId, ok: false};
                }
                const insertedId = extractBlockId(inserted);
                const afterChildren = await listZoneChildren(zone.zoneHeadingId, zone.headingLevel);
                if (afterChildren === null) {
                    return {parentID: docId, ok: false};
                }
                if (insertedId) {
                    const inZone = afterChildren.some((c) => String(c.id || "") === String(insertedId));
                    return inZone
                        ? {parentID: docId, createdBlockId: String(insertedId), ok: true}
                        : {parentID: docId, ok: false};
                }
                const targetNorm = normalizeSectionText(safeSectionMarkdown);
                const addedChildren = afterChildren.filter((c) => {
                    const chId = String(c?.id || "");
                    return Boolean(chId) && !beforeIds.has(chId);
                });
                if (addedChildren.length === 1) {
                    const ch = addedChildren[0];
                    const chId = String(ch?.id || "");
                    const chNorm = normalizeSectionText(String(ch.content || ch.markdown || ""));
                    if (chId && targetNorm && chNorm === targetNorm) {
                        return {parentID: docId, createdBlockId: chId, ok: true};
                    }
                }
                return {parentID: docId, ok: false};
            } catch {
                return {parentID: docId, ok: false};
            }
        }
        if (nextHeadingId) {
            const inserted = await this.kernelPost("/api/block/insertBlock", {
                data: markdown,
                dataType: "markdown",
                nextID: nextHeadingId,
            }).catch(() => undefined) as {code?: number; data?: unknown} | undefined;
            if (!inserted || (typeof inserted.code === "number" && inserted.code !== 0)) {
                return {parentID: docId, ok: false};
            }
            const insertedId = extractBlockId(inserted);
            if (insertedId) return {parentID: docId, createdBlockId: String(insertedId), ok: true};
            // insertBlock 失败/回执不明时严禁回退根末尾 appendBlock
            return {parentID: docId, ok: false};
        }
        const appendRes = await this.kernelPost("/api/block/appendBlock", {
            data: markdown,
            dataType: "markdown",
            parentID: docId,
        }).catch(() => undefined) as {code?: number; data?: unknown} | undefined;
        if (!appendRes || (typeof appendRes.code === "number" && appendRes.code !== 0)) {
            return {parentID: docId, ok: false};
        }
        const createdBlockId = extractBlockId(appendRes);
        const ok = Boolean(createdBlockId) || (appendRes.code === 0 && Array.isArray(appendRes.data));
        return {parentID: docId, createdBlockId: createdBlockId ? String(createdBlockId) : undefined, ok};
    }

    /** 统一经 ensureXiaolvDiaryZone + insertBlock 写入今日日记「#### 🐴 小驴记录」四级折叠区，并注入标准 LifeLog 属性。 */
    private async appendToDailyDiaryZone(
        docId: string,
        markdown: string,
        lifeLog: {type: string; module: string; eventId: string; target?: string; body?: string; date?: string},
    ): Promise<{ok: boolean; blockId?: string; zoneWritten?: boolean; attrsWritten?: boolean; reason?: string}> {
        const extractBlockId = (res: unknown): string | undefined => {
            const data = (res as {data?: Array<{doOperations?: Array<{id?: string}>}>})?.data;
            return Array.isArray(data) ? data[0]?.doOperations?.[0]?.id : undefined;
        };
        const sanitizeDiaryZoneMarkdown = (raw: string): string => {
            const text = String(raw || "");
            if (!/^\s*#{1,4}(?:\s|$)/m.test(text)) return text;
            const lines = text.split(/\r?\n/);
            const firstNonEmptyIdx = lines.findIndex((line) => line.trim().length > 0);
            if (firstNonEmptyIdx >= 0 && /^\s*#{1,4}\s+(.+)$/.test(lines[firstNonEmptyIdx])) {
                const title = lines[firstNonEmptyIdx].replace(/^\s*#{1,4}\s+/, "").trim();
                const rest = lines.slice(firstNonEmptyIdx + 1);
                while (rest.length > 0 && !rest[0].trim()) rest.shift();
                while (rest.length > 0 && !rest[rest.length - 1].trim()) rest.pop();
                const bodyLines = rest.map((line) => {
                    const trimmed = line.trimEnd();
                    if (!trimmed) return ">";
                    const headingMatch = trimmed.match(/^\s*#{1,6}\s+(.+)$/);
                    return headingMatch ? `> **${headingMatch[1].trim()}**` : `> ${trimmed}`;
                });
                const packed = [`> [!TIP] ${title}`, ...(bodyLines.length ? [">", ...bodyLines] : [])].join("\n");
                return text.endsWith("\n") ? `${packed}\n` : packed;
            }
            return lines
                .map((line) => line.replace(/^(\s*)#{1,4}(\s+.*)$/, "$1#####$2"))
                .join("\n");
        };
        const safeMarkdown = sanitizeDiaryZoneMarkdown(markdown);
        const normalizeZoneText = (raw: string): string =>
            String(raw || "")
                .replace(/^\s*(?:#{1,6}\s+|[-*+]\s+|>\s*)+/gm, "")
                .replace(/\[!(?:TIP|NOTE|INFO|WARNING|CAUTION)\]\s*/gi, "")
                .replace(/\s+/g, " ")
                .trim();
        const extractIalValue = (ial: unknown, key: string): string => {
            const m = String(ial || "").match(new RegExp(`${key}="([^"]*)"`));
            return m ? m[1] : "";
        };
        const listZoneChildren = async (zoneHeadingId: string, headingLevel: number): Promise<Array<{id?: string; type?: string; subType?: string; subtype?: string; content?: string; markdown?: string; ial?: string}> | null> => {
            const res = await this.kernelPost("/api/block/getChildBlocks", {id: docId}).catch(() => undefined) as {code?: number; data?: unknown} | undefined;
            if (!res || (typeof res.code === "number" && res.code !== 0) || !Array.isArray(res.data)) return null;
            const children = res.data as Array<{id?: string; type?: string; subType?: string; subtype?: string; content?: string; markdown?: string; ial?: string}>;
            const zoneIdx = children.findIndex((c) => c?.id === zoneHeadingId);
            if (zoneIdx < 0) return [];
            const inZone: Array<{id?: string; type?: string; subType?: string; subtype?: string; content?: string; markdown?: string; ial?: string}> = [];
            for (let i = zoneIdx + 1; i < children.length; i += 1) {
                const ch = children[i];
                if (!ch) continue;
                const sub = String(ch.subType || ch.subtype || "");
                if (ch.type === "h" || /^h[1-6]$/i.test(sub)) {
                    const m = sub.match(/^h([1-6])$/i);
                    const lvl = m ? Number(m[1]) : 6;
                    if (lvl <= headingLevel) break;
                }
                inZone.push(ch);
            }
            return inZone;
        };

        const cacheHolder = this as unknown as {
            _diaryZonePendingBlocks?: Map<string, {blockId?: string; beforeIds?: Set<string>; ambiguousCommit: boolean; targetNorm: string}>;
        };
        const pendingBlocks = cacheHolder._diaryZonePendingBlocks || (
            cacheHolder._diaryZonePendingBlocks = new Map<string, {blockId?: string; beforeIds?: Set<string>; ambiguousCommit: boolean; targetNorm: string}>()
        );
        const pendingKey = `${docId}::${lifeLog.eventId}`;

        const findExistingInZone = async (
            zone: {zoneHeadingId: string; headingLevel: number},
            beforeIds?: Set<string>,
            expectedTargetNorm?: string,
        ): Promise<string | undefined> => {
            const zoneChildren = await listZoneChildren(zone.zoneHeadingId, zone.headingLevel);
            if (!zoneChildren) return undefined;

            const cachedEntry = pendingBlocks.get(pendingKey);
            if (cachedEntry?.blockId && zoneChildren.some((c) => String(c.id || "") === cachedEntry.blockId)) {
                return cachedEntry.blockId;
            }

            // 1) 按本次事件的唯一 custom-lv-event-id 核对折叠区内已有块
            for (let i = zoneChildren.length - 1; i >= 0; i -= 1) {
                const ch = zoneChildren[i];
                const chId = String(ch?.id || "");
                if (!chId) continue;
                if (beforeIds && beforeIds.has(chId)) continue;
                const evAttr = extractIalValue(ch.ial, "custom-lv-event-id");
                if (evAttr === lifeLog.eventId) {
                    const hasLifeLog = extractIalValue(ch.ial, "custom-lv-lifelog") === "1";
                    if (beforeIds || !hasLifeLog || lifeLog.module !== "checkin-report") {
                        return chId;
                    }
                }
            }

            if (lifeLog.eventId) {
                const escDoc = docId.replace(/'/g, "''");
                const escEvent = lifeLog.eventId.replace(/'/g, "''");
                const sqlRes = await this.kernelPost("/api/query/sql", {
                    stmt: `SELECT b.id FROM attributes a JOIN blocks b ON a.block_id = b.id WHERE b.root_id = '${escDoc}' AND a.name = 'custom-lv-event-id' AND a.value = '${escEvent}' LIMIT 5`,
                }).catch(() => undefined) as {code?: number; data?: Array<{id?: string}>} | undefined;
                if (sqlRes && (sqlRes.code === undefined || sqlRes.code === 0) && Array.isArray(sqlRes.data)) {
                    for (const row of sqlRes.data) {
                        const rid = String(row?.id || "");
                        if (!rid || (beforeIds && beforeIds.has(rid))) continue;
                        const matchedChild = zoneChildren.find((c) => String(c.id || "") === rid);
                        if (matchedChild) {
                            const hasLifeLog = extractIalValue(matchedChild.ial, "custom-lv-lifelog") === "1";
                            if (beforeIds || !hasLifeLog || lifeLog.module !== "checkin-report") {
                                return rid;
                            }
                        }
                    }
                }
            }

            // 2) 首次插入前绝不凭文本相似认领任何未带本次 eventId 标记的已有块（防误认领/贴标手写备忘块）
            if (!beforeIds) {
                return undefined;
            }

            // 3) 仅在本次 insertBlock 回执缺 ID 或连接异常时，从 beforeIds 差集的唯一新增块中严格校验归属
            const targetNorm = expectedTargetNorm ?? normalizeZoneText(safeMarkdown);
            const addedChildren = zoneChildren.filter((c) => {
                const chId = String(c?.id || "");
                return Boolean(chId) && !beforeIds.has(chId);
            });
            if (addedChildren.length !== 1) {
                return undefined;
            }
            const ch = addedChildren[0];
            const chId = String(ch?.id || "");
            const existingEvent = extractIalValue(ch.ial, "custom-lv-event-id");
            if (existingEvent && existingEvent !== lifeLog.eventId) {
                return undefined;
            }
            const chNorm = normalizeZoneText(String(ch.content || ch.markdown || ""));
            if (!targetNorm || chNorm !== targetNorm) {
                return undefined;
            }
            const liveAttrs = await this.kernelPost("/api/attr/getBlockAttrs", {id: chId}).catch(() => undefined) as {code?: number; data?: Record<string, string>} | undefined;
            const attrsData = liveAttrs?.data || {};
            if (attrsData["custom-lv-lifelog"] !== "1" && (!attrsData["custom-lv-event-id"] || attrsData["custom-lv-event-id"] === lifeLog.eventId)) {
                return chId;
            }

            return undefined;
        };

        let zone: {ok: boolean; zoneHeadingId: string; anchorBlockId: string; headingLevel: number};
        try {
            zone = await ensureXiaolvDiaryZone(docId, {
                postFn: (endpoint, payload) => this.kernelPost(endpoint, payload) as Promise<{code: number; msg?: string; data?: any}>,
            });
        } catch {
            return {ok: false, zoneWritten: false, attrsWritten: false, reason: "zone-ensure-failed"};
        }
        if (!zone?.ok || !zone.zoneHeadingId || !zone.anchorBlockId) {
            return {ok: false, zoneWritten: false, attrsWritten: false, reason: "zone-ensure-failed"};
        }

        const pendingEntry = pendingBlocks.get(pendingKey);
        let targetBlockId: string | undefined;

        if (pendingEntry?.blockId) {
            // 已有合法 blockId（上次位置回读暂失败或属性写入失败）：只复核位置与补属性，绝不再发 insertBlock
            const verifyChildren = await listZoneChildren(zone.zoneHeadingId, zone.headingLevel);
            if (verifyChildren === null || !verifyChildren.some((c) => String(c.id || "") === pendingEntry.blockId)) {
                return {
                    ok: false,
                    blockId: pendingEntry.blockId,
                    zoneWritten: false,
                    attrsWritten: false,
                    reason: "zone-location-unverified",
                };
            }
            targetBlockId = pendingEntry.blockId;
        } else if (pendingEntry?.ambiguousCommit) {
            // 上次 insertBlock 后遭遇网络/连接异常或回执缺 ID：绝不再盲发第二次 insertBlock，仅核对 beforeIds 差集唯一新增块或 eventId
            const recoveredId = await findExistingInZone(zone, pendingEntry.beforeIds, pendingEntry.targetNorm);
            if (!recoveredId) {
                return {
                    ok: false,
                    zoneWritten: false,
                    attrsWritten: false,
                    reason: "insert-ambiguous-unconfirmed",
                };
            }
            pendingBlocks.set(pendingKey, {
                blockId: String(recoveredId),
                beforeIds: pendingEntry.beforeIds,
                ambiguousCommit: false,
                targetNorm: pendingEntry.targetNorm,
            });
            targetBlockId = String(recoveredId);
        } else {
            // 先核对折叠区内是否已有本次事件块（如上次带 eventId 块已落区但未完成属性写入时，只补属性不重复插块）
            targetBlockId = await findExistingInZone(zone);
            if (!targetBlockId) {
                const beforeChildren = await listZoneChildren(zone.zoneHeadingId, zone.headingLevel);
                if (beforeChildren === null) {
                    return {ok: false, zoneWritten: false, attrsWritten: false, reason: "zone-read-failed"};
                }
                const beforeIds = new Set(beforeChildren.map((c) => String(c.id || "")).filter(Boolean));
                const targetNorm = normalizeZoneText(safeMarkdown);

                let insertThrew = false;
                const inserted = await this.kernelPost("/api/block/insertBlock", {
                    data: safeMarkdown,
                    dataType: "markdown",
                    previousID: zone.anchorBlockId,
                    parentID: docId,
                }).catch(() => {
                    insertThrew = true;
                    return undefined;
                }) as {code?: number; msg?: string; data?: unknown} | undefined;

                // 故障①：区内插入明确被内核拒绝 → 严禁回落根末尾 appendBlock，直接返回失败
                if (!insertThrew && inserted && typeof inserted.code === "number" && inserted.code !== 0) {
                    return {ok: false, zoneWritten: false, attrsWritten: false, reason: "zone-insert-rejected"};
                }

                // 网络/连接异常或空回执（回执不明）→ 立即记录 ambiguousCommit: true，重试时只核对差集绝不再插块
                if (insertThrew || !inserted) {
                    pendingBlocks.set(pendingKey, {
                        beforeIds,
                        ambiguousCommit: true,
                        targetNorm,
                    });
                    void (this as unknown as {persistBypassPendingState?: () => Promise<void>}).persistBypassPendingState?.();
                    return {ok: false, zoneWritten: false, attrsWritten: false, reason: "zone-insert-ambiguous"};
                }

                const receiptId = extractBlockId(inserted);
                if (receiptId) {
                    // 一旦获得合法 blockId 立即登记，哪怕随后位置回读暂不可用/失败，重试也绝不再发 insertBlock
                    pendingBlocks.set(pendingKey, {
                        blockId: String(receiptId),
                        beforeIds,
                        ambiguousCommit: false,
                        targetNorm,
                    });
                    void (this as unknown as {persistBypassPendingState?: () => Promise<void>}).persistBypassPendingState?.();
                    const afterChildren = await listZoneChildren(zone.zoneHeadingId, zone.headingLevel);
                    if (afterChildren === null || !afterChildren.some((c) => String(c.id || "") === String(receiptId))) {
                        return {
                            ok: false,
                            blockId: String(receiptId),
                            zoneWritten: false,
                            attrsWritten: false,
                            reason: "zone-location-unverified",
                        };
                    }
                    targetBlockId = String(receiptId);
                } else {
                    // 故障②：回执缺 ID → 先登记 ambiguousCommit: true，再按 beforeIds 差集/eventId 核对，避免重复双写
                    pendingBlocks.set(pendingKey, {
                        beforeIds,
                        ambiguousCommit: true,
                        targetNorm,
                    });
                    void (this as unknown as {persistBypassPendingState?: () => Promise<void>}).persistBypassPendingState?.();
                    targetBlockId = await findExistingInZone(zone, beforeIds, targetNorm);
                    if (!targetBlockId) {
                        return {ok: false, zoneWritten: false, attrsWritten: false, reason: "insert-receipt-missing-unconfirmed"};
                    }
                    pendingBlocks.set(pendingKey, {
                        blockId: String(targetBlockId),
                        beforeIds,
                        ambiguousCommit: false,
                        targetNorm,
                    });
                    void (this as unknown as {persistBypassPendingState?: () => Promise<void>}).persistBypassPendingState?.();
                }
            }
        }

        // 故障③：分开确认「落区成功」与「LifeLog 属性写入成功」——登记已落区块待补写属性，属性失败时严禁返回 ok: true
        const existingPending = pendingBlocks.get(pendingKey);
        pendingBlocks.set(pendingKey, {
            blockId: String(targetBlockId),
            beforeIds: existingPending?.beforeIds,
            ambiguousCommit: false,
            targetNorm: existingPending?.targetNorm || normalizeZoneText(safeMarkdown),
        });
        void (this as unknown as {persistBypassPendingState?: () => Promise<void>}).persistBypassPendingState?.();

        const localDate = lifeLog.date || dateKey(currentCalendarDate());
        const now = new Date();
        const pad = (n: number) => String(n).padStart(2, "0");
        const timeStr = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
        const unifiedAttrs = buildXiaolvLifeLogAttrs({
            time: timeStr,
            date: localDate,
            type: lifeLog.type,
            body: lifeLog.body || markdown.replace(/[\r\n]+/g, " ").trim(),
            source: "siyuan-checkin",
            module: lifeLog.module,
            eventId: lifeLog.eventId,
            target: lifeLog.target,
        });
        const attrRes = await this.kernelPost("/api/attr/setBlockAttrs", {
            id: String(targetBlockId),
            attrs: {
                ...unifiedAttrs,
                "custom-lv-checkin-date": localDate,
            },
        }).catch((err) => ({code: -1, msg: err instanceof Error ? err.message : String(err)})) as {code?: number; msg?: string} | undefined;

        if (!attrRes || (typeof attrRes.code === "number" && attrRes.code !== 0)) {
            return {
                ok: false,
                blockId: String(targetBlockId),
                zoneWritten: true,
                attrsWritten: false,
                reason: "lifelog-attrs-failed",
            };
        }

        pendingBlocks.delete(pendingKey);
        void (this as unknown as {persistBypassPendingState?: () => Promise<void>}).persistBypassPendingState?.();
        return {ok: true, blockId: String(targetBlockId), zoneWritten: true, attrsWritten: true};
    }

    /* T-1884：打卡/跳过事件实时以 LifeLog 格式追加至日记文档（opt-in）。 */
    private async appendLifelogToJournal(item: CheckinItem, event: CheckinEvent): Promise<void> {
        if (!this.lifelogJournal.enabled || this.disposed || this.disposing || !this.acceptingOperations) return;
        if (event.kind === "skip" && !this.lifelogJournal.includeSkip) return;

        const entry = {item, event, cancelled: false};
        this.pendingLifelogEvents.set(event.id, entry);

        this.lifelogQueue = this.lifelogQueue.then(async () => {
            if (entry.cancelled || this.undoneLifelogEventIds.has(event.id) || this.disposed || this.disposing) {
                this.pendingLifelogEvents.delete(event.id);
                this.undoneLifelogEventIds.delete(event.id);
                return;
            }
            try {
                await this.executeLifelogAppend(item, event);
            } catch {
                // 旁路操作安全降级，不阻断主打卡流程
            } finally {
                this.pendingLifelogEvents.delete(event.id);
            }
        }).catch(() => undefined);
    }

    private async executeLifelogAppend(item: CheckinItem, event: CheckinEvent): Promise<void> {
        if (!this.lifelogJournal.enabled || this.disposed || this.disposing || !this.acceptingOperations) return;
        if (this.undoneLifelogEventIds.has(event.id)) {
            this.undoneLifelogEventIds.delete(event.id);
            return;
        }
        try {
            const target = await this.resolveJournalTarget(this.journalIntegrationPref, true, event.localDate);
            if (!target.docId) return;
            await withDocLockAdapter(target.docId, async () => {
                if (this.undoneLifelogEventIds.has(event.id)) {
                    this.undoneLifelogEventIds.delete(event.id);
                    return;
                }
                const knownBlockId = this.recentLifelogBlocks.get(event.id);
                if (knownBlockId) {
                    const checkRes = await this.kernelPost("/api/query/sql", {
                        stmt: `SELECT id FROM blocks WHERE id = '${knownBlockId.replace(/'/g, "''")}' AND root_id = '${target.docId.replace(/'/g, "''")}' LIMIT 1`,
                    }).catch(() => undefined) as {code?: number; data?: Array<{id?: string}>} | undefined;
                    if (checkRes?.code === 0 && Array.isArray(checkRes.data) && checkRes.data.length > 0) {
                        return;
                    }
                }
                const existingSql = await this.kernelPost("/api/query/sql", {
                    stmt: `SELECT b.id FROM attributes a JOIN blocks b ON a.block_id = b.id WHERE b.root_id = '${target.docId.replace(/'/g, "''")}' AND a.name = 'custom-lv-event-id' AND a.value = '${event.id.replace(/'/g, "''")}' LIMIT 1`,
                }).catch(() => undefined) as {code?: number; data?: Array<{id?: string}>} | undefined;
                if (existingSql?.code === 0 && Array.isArray(existingSql.data) && existingSql.data[0]?.id) {
                    this.recentLifelogBlocks.set(event.id, String(existingSql.data[0].id));
                    return;
                }
                const timeStr = formatTimeOnly(event.occurredAt);
                const line = formatLifelogEntry({
                    timeStr,
                    itemName: item.name,
                    value: event.value,
                    unit: event.unit,
                    kind: event.kind,
                    note: event.note,
                    energy: event.energy,
                });
                const blockMarkdown = formatLifelogMarkdownBlock({
                    timeStr,
                    itemName: item.name,
                    value: event.value,
                    unit: event.unit,
                    kind: event.kind,
                    note: event.note,
                    energy: event.energy,
                    attachment: event.attachment,
                });
                const header = this.lifelogJournal.sectionHeader?.trim();
                const {parentID, createdBlockId} = await this.appendUnderMarkdownSection(target.docId, header, blockMarkdown);
                if (createdBlockId) {
                    if (this.undoneLifelogEventIds.has(event.id)) {
                        this.undoneLifelogEventIds.delete(event.id);
                        void this.kernelPost("/api/block/deleteBlock", {id: String(createdBlockId)}).catch(() => undefined);
                    } else {
                        this.recentLifelogBlocks.set(event.id, String(createdBlockId));
                        const unifiedAttrs = buildXiaolvLifeLogAttrs({
                            time: timeStr,
                            date: event.localDate || dateKey(currentCalendarDate()),
                            type: item.name,
                            body: line,
                            source: "siyuan-checkin",
                            module: event.kind === "skip" ? "checkin-skip" : "checkin",
                            eventId: event.id,
                            target: item.id,
                            quantity: event.value,
                        });
                        /* 配合思源 3.8.8+ 多维数据库自动化收集 (Issue #39) 与全生态统一 LifeLog 协议注入标准块属性 */
                        void this.kernelPost("/api/attr/setBlockAttrs", {
                            id: String(createdBlockId),
                            attrs: {
                                ...unifiedAttrs,
                                "custom-lv-checkin-item": item.name,
                                "custom-lv-checkin-item-id": item.id,
                                "custom-lv-checkin-val": String(event.value ?? 1),
                                "custom-lv-checkin-date": event.localDate || dateKey(currentCalendarDate()),
                                ...(event.kind === "skip" ? {"custom-lv-checkin-kind": "skip"} : {}),
                                ...(event.unit ? {"custom-lv-checkin-unit": event.unit} : {}),
                            },
                        }).catch(() => undefined);
                    }
                }
                this.auditEntries = appendStoreAudit(this.auditEntries, {
                    type: "anchor",
                    at: new Date().toISOString(),
                    details: {channel: "lifelog-journal", docId: target.docId, line, parentID, createdBlockId},
                });
                this.scheduleAuditPersist();
            });
        } catch {
            // 旁路操作安全降级，不阻断主打卡流程
        }
    }

    /** P0: 增量回写或更新微反思至当日日记文档 */
    public async writeMicroReflectionToDailyNote(item: CheckinItem, event: CheckinEvent): Promise<boolean> {
        if (this.disposed || this.disposing || !this.acceptingOperations) return false;
        const executeWriteback = async (): Promise<boolean> => {
            if (this.disposed || this.disposing || !this.acceptingOperations) return false;
            try {
                const target = await this.resolveJournalTarget(this.journalIntegrationPref, true, event.localDate);
                if (!target.docId) return false;
                return await withDocLockAdapter(target.docId, async () => {
                    const timeStr = formatTimeOnly(event.occurredAt);
                    const blockMarkdown = formatLifelogMarkdownBlock({
                        timeStr,
                        itemName: item.name,
                        value: event.value,
                        unit: event.unit,
                        kind: event.kind,
                        note: event.note,
                        energy: event.energy,
                        attachment: event.attachment,
                    });
                    let existingBlockId = this.recentLifelogBlocks.get(event.id);
                    if (existingBlockId) {
                        const verifyRes = await this.kernelPost("/api/query/sql", {
                            stmt: `SELECT id, root_id FROM blocks WHERE id = '${existingBlockId.replace(/'/g, "''")}' LIMIT 1`,
                        });
                        if (!verifyRes || verifyRes.code !== 0 || !Array.isArray((verifyRes as {data?: unknown}).data)) {
                            return false;
                        }
                        const verifyRow = ((verifyRes as {data: Array<{id?: string; root_id?: string}>}).data || [])[0];
                        if (!verifyRow || verifyRow.root_id !== target.docId) {
                            this.recentLifelogBlocks.delete(event.id);
                            existingBlockId = undefined;
                        }
                    }
                    if (!existingBlockId) {
                        const escapedDocId = target.docId.replace(/'/g, "''");
                        const escapedEventId = event.id.replace(/'/g, "''");
                        const sqlRes = await this.kernelPost("/api/query/sql", {
                            stmt: `SELECT b.id FROM blocks b JOIN attributes a ON a.block_id = b.id WHERE b.root_id = '${escapedDocId}' AND a.name = 'custom-lv-event-id' AND a.value = '${escapedEventId}' ORDER BY b.updated DESC LIMIT 1`,
                        });
                        if (!sqlRes || sqlRes.code !== 0 || !Array.isArray((sqlRes as {data?: unknown}).data)) {
                            return false;
                        }
                        const rows = (sqlRes as {data: Array<{id?: string}>}).data;
                        if (rows[0]?.id) {
                            existingBlockId = String(rows[0].id);
                            this.recentLifelogBlocks.set(event.id, existingBlockId);
                        }
                    }
                    if (existingBlockId) {
                        const updateRes = await this.kernelPost("/api/block/updateBlock", {
                            id: existingBlockId,
                            data: blockMarkdown,
                            dataType: "markdown",
                        }).catch(() => undefined) as {code?: number} | undefined;
                        if (updateRes && updateRes.code === 0) {
                            void this.kernelPost("/api/attr/setBlockAttrs", {
                                id: existingBlockId,
                                attrs: {
                                    "custom-lv-checkin-reflection": "true",
                                    ...(event.note ? {"custom-lv-checkin-note": event.note} : {}),
                                    ...(event.energy ? {"custom-lv-checkin-energy": String(event.energy)} : {}),
                                },
                            }).catch(() => undefined);
                            return true;
                        }
                    }
                    const header = this.lifelogJournal.sectionHeader?.trim();
                    const {createdBlockId, ok} = await this.appendUnderMarkdownSection(target.docId, header, blockMarkdown);
                    if (createdBlockId) {
                        this.recentLifelogBlocks.set(event.id, String(createdBlockId));
                        const unifiedAttrs = buildXiaolvLifeLogAttrs({
                            time: timeStr,
                            date: event.localDate || dateKey(currentCalendarDate()),
                            type: item.name,
                            body: event.note || item.name,
                            source: "siyuan-checkin",
                            module: event.kind === "skip" ? "checkin-skip" : "checkin",
                            eventId: event.id,
                            target: item.id,
                            quantity: event.value,
                        });
                        void this.kernelPost("/api/attr/setBlockAttrs", {
                            id: String(createdBlockId),
                            attrs: {
                                ...unifiedAttrs,
                                "custom-lv-checkin-item": item.name,
                                "custom-lv-checkin-item-id": item.id,
                                "custom-lv-checkin-val": String(event.value ?? 1),
                                "custom-lv-checkin-date": event.localDate || dateKey(currentCalendarDate()),
                                "custom-lv-checkin-reflection": "true",
                                ...(event.unit ? {"custom-lv-checkin-unit": event.unit} : {}),
                                ...(event.note ? {"custom-lv-checkin-note": event.note} : {}),
                                ...(event.energy ? {"custom-lv-checkin-energy": String(event.energy)} : {}),
                            },
                        }).catch(() => undefined);
                    }
                    return ok;
                });
            } catch {
                return false;
            }
        };
        const run = this.lifelogQueue.then(executeWriteback, executeWriteback);
        this.lifelogQueue = run.then(() => undefined, () => undefined);
        return run;
    }

    /** P0: 更新事件的微反思与精力状态，并根据参数增量回写至当日 Daily Note */
    public async updateEventReflection(
        eventId: string,
        reflection: string,
        energy?: 1 | 2 | 3 | 4 | 5,
        writebackToDailyNote = true
    ): Promise<boolean> {
        if (this.disposed || this.disposing) return false;
        return this.enqueueMutation(async () => {
            const event = getEventById(this.store, eventId);
            if (!event) return false;
            const item = getItemById(this.store, event.itemId);
            if (!item) return false;

            const previous = this.store;
            const next = updateEventDetails(this.store, eventId, {note: reflection, energy});
            if (next !== this.store) {
                this.store = next;
                try {
                    await this.persist();
                } catch {
                    this.store = previous;
                    showMessage(t("msg.saveFail"));
                    return false;
                }
            }
            const updatedEvent = getEventById(this.store, eventId) || {...event, note: reflection, energy};
            this.invalidateSummary();
            this.broadcast({type: "event-recorded", item, event: updatedEvent});
            this.broadcast({type: "analytics-updated", analyticsAsOf: updatedEvent.localDate});

            if (writebackToDailyNote) {
                const synced = await this.writeMicroReflectionToDailyNote(item, updatedEvent);
                if (synced) {
                    showMessage("✨ 微反思已保存并成功回写今日 Daily Note！");
                } else {
                    showMessage("⚠️ 微反思已保存，但回写 Daily Note 失败，请检查日记配置", 5000);
                }
            } else {
                showMessage(t("msg.savedToast"));
            }
            this.renderBackgroundUpdate();
            return true;
        });
    }

    /** P0: 呼出打卡微反思回写对话框 */
    public openMicroReflection(itemId?: string, eventId?: string, root?: HTMLElement): void {
        const nowDate = currentCalendarDate();
        let event = eventId ? getEventById(this.store, eventId) : undefined;
        const targetItemId = itemId || event?.itemId;
        if (!targetItemId) return;
        const item = getItemById(this.store, targetItemId);
        if (!item) return;

        const provisionalDate = event ? calendarDateFromKey(event.localDate) : nowDate;
        const revision = getItemRevisionForDate(item, provisionalDate);
        if (!event && revision.kind === "binary") {
            const binaryCompletedToday = getItemDirectionForDate(item, nowDate) === "atMost"
                ? getEventsForDay(this.store, item.id, nowDate).some((ev) => !isSkipEvent(ev))
                : isComplete(this.store, item, nowDate);
            if (binaryCompletedToday) {
                event = getEventsForDay(this.store, item.id, nowDate).filter((ev) => !isSkipEvent(ev)).slice(-1)[0];
            }
        }
        const actionDate = event ? calendarDateFromKey(event.localDate) : nowDate;
        const currentStreak = computeStreaksValue(this.store, this.streakFreezePeriods).get(item.id) || 0;
        const resilience = computeHabitResilience(this.store, item, actionDate, this.streakFreezePeriods);
        const remaining = evaluateItemRule(this.store, item, actionDate).remaining ?? 0;
        const suggestedValue = revision.kind === "binary" ? 1 : Math.max(0.1, remaining || revision.recordStep || 1);

        openMicroReflectionDialog({
            item,
            event,
            date: actionDate,
            isMobileFrontend: this.isMobileFrontend,
            currentStreak,
            resilience,
            targetSectionHeader: this.lifelogJournal.sectionHeader?.trim() || "今日打卡与行动",
            suggestedValue,
            appearance: this.resolvedAppearance(),
            palette: this.palette,
            onSave: async ({value, note, energy, writebackToDailyNote}) => {
                if (event) {
                    return await this.updateEventReflection(event.id, note, energy, writebackToDailyNote);
                } else {
                    const moment = captureActionMoment();
                    const fingerprint = this.revisionFingerprint(item, actionDate);
                    const recorded = await this.enqueueMutation(() => this.recordEvent(
                        item,
                        value || 1,
                        moment,
                        fingerprint,
                        note,
                        undefined,
                        undefined,
                        energy,
                        {skipLifelogAppend: writebackToDailyNote},
                    ));
                    if (recorded && writebackToDailyNote) {
                        const synced = await this.writeMicroReflectionToDailyNote(item, recorded);
                        if (synced) {
                            showMessage("✨ 打卡成功并已回写微反思至今日 Daily Note！");
                        } else {
                            showMessage("⚠️ 打卡已保存，但回写 Daily Note 失败，请检查日记配置", 5000);
                        }
                    } else if (recorded) {
                        showMessage(t("msg.savedToast"));
                    }
                    return Boolean(recorded);
                }
            },
        });
    }

    /** P0: 使用自律免死金牌保护连击不断签 */
    public async applyStreakFreeze(item: CheckinItem, targetDate: string, root?: HTMLElement): Promise<boolean> {
        if (this.disposed || this.disposing) return false;
        const monthPrefix = targetDate.slice(0, 7);
        if (!canApplyStreakFreeze(this.streakFreezePeriods, targetDate, MONTHLY_STREAK_FREEZE_LIMIT, item.id)) {
            const used = getMonthlyStreakFreezeCount(this.streakFreezePeriods, monthPrefix);
            if (used >= MONTHLY_STREAK_FREEZE_LIMIT) {
                showMessage(`本月自律免死金牌已达上限 (${used}/${MONTHLY_STREAK_FREEZE_LIMIT})`);
            } else {
                showMessage("该习惯在目标日期已在冷冻保护期内");
            }
            return false;
        }

        const previousPeriods = [...(this.streakFreezePeriods || [])];
        const nextPeriods = applyStreakFreezePeriod(previousPeriods, targetDate, `自律免死金牌保护 · ${item.name}`, item.id);
        this.streakFreezePeriods = nextPeriods;
        try {
            await this.persistViewPreferences();
        } catch {
            this.streakFreezePeriods = previousPeriods;
            this.currentStreaks = this.computeStreaks();
            this.renderBackgroundUpdate();
            showMessage(t("msg.saveFail"));
            return false;
        }
        this.currentStreaks = this.computeStreaks();
        this.invalidateSummary();
        showMessage(t("today.streakFreezeSuccess"));
        this.renderBackgroundUpdate();
        return true;
    }

    /* T-1887：一键将今日全部打卡/跳过记录同步至日记 LifeLog */
    private async syncTodayCheckinsToLifelogJournal(): Promise<{total: number; synced: number; docName: string}> {
        if (this.disposed || this.disposing || !this.acceptingOperations) return {total: 0, synced: 0, docName: ""};
        const nowDate = currentCalendarDate();
        const todayKey = dateKey(nowDate);
        const tomorrowKey = dateKey(new Date(nowDate.getFullYear(), nowDate.getMonth(), nowDate.getDate() + 1));
        const target = await this.resolveJournalTarget();
        if (!target.docId) {
            showMessage(t("msg.diaryNotBound"));
            return {total: 0, synced: 0, docName: ""};
        }
        return await withDocLockAdapter(target.docId, async () => {
            const todayEvents = getEventsInDateRange(this.store, todayKey, tomorrowKey)
                .filter((e) => this.lifelogJournal.includeSkip || e.kind !== "skip")
                .sort((a, b) => a.occurredAt.localeCompare(b.occurredAt));
            if (!todayEvents.length) {
                showMessage(t("set.lifelogNoEventsToday"));
                return {total: 0, synced: 0, docName: target.docName};
            }
            const itemNames = new Map(this.store.items.map((i) => [i.id, i.name]));
            const header = this.lifelogJournal.sectionHeader?.trim();
            const escapedDocId = target.docId.replace(/'/g, "''");
            const existingContents = new Set<string>();
            const existingEventIds = new Set<string>();
            const eventIdRows = await this.kernelPost("/api/query/sql", {
                stmt: `SELECT a.value AS eventId FROM blocks b JOIN attributes a ON a.block_id = b.id WHERE b.root_id = '${escapedDocId}' AND a.name = 'custom-lv-event-id' LIMIT 500`,
            }).catch(() => undefined);
            if (!eventIdRows || eventIdRows.code !== 0 || !Array.isArray((eventIdRows as {data?: unknown}).data)) {
                showMessage(t("msg.saveFail"));
                return {total: todayEvents.length, synced: 0, docName: target.docName};
            }
            for (const row of (eventIdRows as {data: Array<{eventId?: string}>}).data) {
                if (row.eventId) existingEventIds.add(String(row.eventId));
            }
            const liveExport = await this.kernelPost("/api/export/exportMdContent", {id: target.docId}).catch(() => undefined);
            const liveMarkdown = String(((liveExport as {data?: {content?: string}})?.data?.content) || "");
            if (liveMarkdown) {
                for (const rawLine of liveMarkdown.split(/\r?\n/)) {
                    const trimmed = rawLine.trim();
                    if (trimmed) existingContents.add(trimmed);
                }
            }
            for (let page = 0; page < 10; page += 1) {
                const offsetClause = page === 0 ? "" : ` OFFSET ${page * 500}`;
                const existingBlocks = await this.kernelPost("/api/query/sql", {
                    stmt: `SELECT content FROM blocks WHERE root_id = '${escapedDocId}' LIMIT 500${offsetClause}`,
                }).catch(() => undefined);
                if (!existingBlocks || existingBlocks.code !== 0 || !Array.isArray((existingBlocks as {data?: unknown}).data)) {
                    showMessage(t("msg.saveFail"));
                    return {total: todayEvents.length, synced: 0, docName: target.docName};
                }
                const rows = (existingBlocks as {data: Array<{content?: string}>}).data;
                for (const row of rows) {
                    const text = (row.content || "").trim();
                    if (text) existingContents.add(text);
                }
                if (rows.length < 500) break;
            }

            let synced = 0;
            let failed = 0;
            for (const event of todayEvents) {
                const itemName = itemNames.get(event.itemId) || "";
                if (!itemName) continue;
                const timeStr = formatTimeOnly(event.occurredAt);
                const line = formatLifelogEntry({
                    timeStr,
                    itemName,
                    value: event.value,
                    unit: event.unit,
                    kind: event.kind,
                    note: event.note,
                    energy: event.energy,
                });
                if (existingEventIds.has(event.id) || existingContents.has(line)) continue;
                const {createdBlockId, ok: appendOk} = await this.appendUnderMarkdownSection(target.docId, header, `${line}\n`);
                if (!appendOk) {
                    failed += 1;
                    continue;
                }
                if (createdBlockId) {
                    this.recentLifelogBlocks.set(event.id, String(createdBlockId));
                    const unifiedAttrs = buildXiaolvLifeLogAttrs({
                        time: timeStr,
                        date: event.localDate || todayKey,
                        type: itemName,
                        body: line,
                        source: "siyuan-checkin",
                        module: event.kind === "skip" ? "checkin-skip" : "checkin",
                        eventId: event.id,
                        target: event.itemId,
                        quantity: event.value,
                    });
                    /* 配合思源 3.8.8+ 多维数据库自动化收集 (Issue #39) 与全生态统一 LifeLog 协议注入标准块属性 */
                    void this.kernelPost("/api/attr/setBlockAttrs", {
                        id: String(createdBlockId),
                        attrs: {
                            ...unifiedAttrs,
                            "custom-lv-checkin-item": itemName,
                            "custom-lv-checkin-item-id": event.itemId,
                            "custom-lv-checkin-val": String(event.value ?? 1),
                            "custom-lv-checkin-date": event.localDate || todayKey,
                            ...(event.kind === "skip" ? {"custom-lv-checkin-kind": "skip"} : {}),
                            ...(event.unit ? {"custom-lv-checkin-unit": event.unit} : {}),
                        },
                    }).catch(() => undefined);
                }
                existingContents.add(line);
                synced += 1;
            }
            if (failed > 0 && synced === 0) {
                showMessage(t("msg.saveFail"));
            } else {
                showMessage(t("set.lifelogSyncDone", {total: todayEvents.length, synced}));
            }
            return {total: todayEvents.length, synced, docName: target.docName};
        });
    }

    /* T-1890：打开当日日记文档（openTab 公开通道） */
    async openDailyNote(_root?: HTMLElement): Promise<void> {
        try {
            const target = await this.resolveJournalTarget();
            if (target.docId) {
                await this.openDocOrBlockInHost(target.docId);
            } else {
                showMessage(t("msg.diaryNotBound"));
            }
        } catch (error) {
            showMessage(t("msg.diaryOpenFail", {reason: safeUserErrorDetail(error)}));
        }
    }

    /* T-2060：今日全家桶生态活动一键追加至日记 (Daily Note) */
    async appendEcosystemActivitiesToDailyNote(button?: HTMLElement, root?: HTMLElement): Promise<void> {
        if (this.disposed || this.disposing || !this.acceptingOperations) return;
        const target = await this.resolveJournalTarget();
        if (!target.docId) {
            showMessage(t("msg.diaryNotBound"));
            return;
        }
        const records = lvActivity.getTodayRecords();
        if (records.length === 0) {
            showMessage(t("today.ecosystemActivityEmpty"));
            return;
        }
        const markdown = lvActivity.formatAsMarkdown();
        await withDocLockAdapter(target.docId, async () => {
            const header = this.lifelogJournal.sectionHeader?.trim();
            const {createdBlockId, ok} = await this.appendUnderMarkdownSection(target.docId, header, `${markdown}\n`);
            if (ok) {
                if (button) lvNotify.inline(button, t("today.lifelogSyncedBadge"));
                showMessage("已成功将今日全生态活动追加至日记");
                if (createdBlockId) {
                    void this.kernelPost("/api/attr/setBlockAttrs", {
                        id: String(createdBlockId),
                        attrs: {
                            "custom-lv-ecosystem-summary": dateKey(currentCalendarDate()),
                        },
                    }).catch(() => undefined);
                }
            } else {
                showMessage(t("msg.saveFail"));
            }
        });
        if (root) this.render(root);
    }

    /* 🌅 一键将今日打卡生成高颜值 Bento Callout 自律成就卡追加至日记 */
    async appendDailyAchievementCard(button?: HTMLElement, root?: HTMLElement): Promise<void> {
        if (this.disposed || this.disposing || !this.acceptingOperations) return;
        const target = await this.resolveJournalTarget();
        if (!target.docId) {
            showMessage(t("msg.diaryNotBound"));
            return;
        }
        const now = currentCalendarDate();
        const activeScheduled = this.store.items.filter((item) => !item.archived && isItemAvailableOnDate(item, now) && isScheduledToday(item, now));
        if (activeScheduled.length === 0) {
            showMessage(t("today.emptyScheduledTitle"));
            return;
        }

        const achievementItems: DailyAchievementItem[] = activeScheduled.map((item) => {
            const revision = getItemRevisionForDate(item, now);
            const done = isComplete(this.store, item, now);
            const progress = getProgress(this.store, item, now);
            const events = getEventsForDay(this.store, item.id, now).filter((e) => !isSkipEvent(e));
            const lastEvent = events[events.length - 1];
            return {
                itemId: item.id,
                itemName: item.name,
                completed: done,
                tier: (done ? (progress >= revision.target * 1.5 ? "heroic" : "target") : "none") as DailyAchievementItem["tier"],
                value: progress,
                target: revision.target,
                unit: revision.unit,
                note: lastEvent?.note,
                energy: lastEvent?.energy,
            };
        });

        const streaks = this.computeStreaks();
        const longestCurrent = Math.max(0, ...Array.from(streaks.values()));
        const completedCount = achievementItems.filter((i) => i.completed).length;
        const completionRate = Math.round((completedCount / activeScheduled.length) * 100);

        const markdown = formatDailyAchievementCardMarkdown({
            date: dateKey(now),
            items: achievementItems,
            currentStreak: longestCurrent,
            completionRate,
            motto: this.todayAiPolishedSummary || "自律即自由，积跬步以致千里",
        });

        await withDocLockAdapter(target.docId, async () => {
            const header = this.lifelogJournal.sectionHeader?.trim();
            const {createdBlockId, ok} = await this.appendUnderMarkdownSection(target.docId, header, `${markdown}\n`);
            if (ok) {
                if (button) lvNotify.inline(button, t("today.lifelogSyncedBadge"));
                else lvNotify.capsule({
                    source: "小驴打卡",
                    message: "🌅 今日自律成就卡已同步追加至日记",
                    archive: false,
                });
                if (createdBlockId) {
                    void this.kernelPost("/api/attr/setBlockAttrs", {
                        id: String(createdBlockId),
                        attrs: {
                            "custom-lv-daily-achievement-card": dateKey(currentCalendarDate()),
                        },
                    }).catch(() => undefined);
                }
            } else {
                showMessage(t("msg.saveFail"));
            }
        });
        if (root) this.render(root);
    }

    /* 🌙 睡前一键追加全家桶作战大盘与生活轨迹至日记 (Daily Note) */
    async appendBedtimeEcosystemDiary(button?: HTMLElement, root?: HTMLElement): Promise<void> {
        if (this.disposed || this.disposing || !this.acceptingOperations) return;
        const target = await this.resolveJournalTarget();
        if (!target.docId) {
            showMessage(t("msg.diaryNotBound"));
            return;
        }
        const records = lvActivity.getTodayRecords();
        if (records.length === 0) {
            showMessage(t("today.ecosystemActivityEmpty"));
            return;
        }
        let markdown = lvActivity.formatAsMarkdown();
        if (this.todayAiPolishedSummary) {
            markdown = `> 🌙 **今日成长寄语 (AI 润色)**：${this.todayAiPolishedSummary}\n\n${markdown}`;
        }
        await withDocLockAdapter(target.docId, async () => {
            const header = this.lifelogJournal.sectionHeader?.trim();
            const {createdBlockId, ok} = await this.appendUnderMarkdownSection(target.docId, header, `${markdown}\n`);
            if (ok) {
                if (button) lvNotify.inline(button, t("today.lifelogSyncedBadge"));
                showMessage("🌙 已成功将今日全家桶作战大盘与生活轨迹汇编入日记！");
                if (createdBlockId) {
                    void this.kernelPost("/api/attr/setBlockAttrs", {
                        id: String(createdBlockId),
                        attrs: {
                            "custom-lv-bedtime-ecosystem-summary": dateKey(currentCalendarDate()),
                        },
                    }).catch(() => undefined);
                }
            } else {
                showMessage(t("msg.saveFail"));
            }
        });
        if (root) this.render(root);
    }

    public openLaunchpadAiSettings(): void {
        try {
            lvLaunchpad.openSettings("ai");
        } catch {
            showMessage("请点击思源顶栏「小驴罗盘」图标，进入「AI 调度中枢」完成配置。");
        }
    }

    public cancelTodayAiPolish(root?: HTMLElement): void {
        this.todayAiPolishAbortController?.abort();
        this.todayAiPolishAbortController = undefined;
        if (!this.todayAiPolishLoading) return;
        this.todayAiPolishLoading = false;
        if (root) this.render(root);
        else this.render();
    }

    /* ✨ AI 每日打卡日记润色：将今日打卡项目与备注提炼为优美的成长总结 */
    async aiPolishTodayJournal(button?: HTMLElement, root?: HTMLElement): Promise<void> {
        if (this.disposed || this.disposing || this.todayAiPolishLoading) return;
        const now = currentCalendarDate();
        const todayKey = dateKey(now);
        const tomorrowKey = dateKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1));
        const todayEvents = getEventsInDateRange(this.store, todayKey, tomorrowKey).filter((e) => e.kind !== "skip");
        if (todayEvents.length === 0) {
            showMessage("今日暂无打卡记录，先去完成一项打卡吧！");
            return;
        }
        const itemMap = new Map(this.store.items.map((i) => [i.id, i.name]));
        const recordLines = todayEvents.map((e) => {
            const safeName = sanitizeCheckinNoteForAi(itemMap.get(e.itemId) || "打卡项目", 80) || "打卡项目";
            const safeNote = e.note ? sanitizeCheckinNoteForAi(e.note, 200) : "";
            const note = safeNote ? `（备注：${safeNote}）` : "";
            return `- ${safeName} +${formatNumber(e.value)}${e.unit || "次"} ${note}`;
        }).join("\n");

        const ctrl = typeof AbortController !== "undefined" ? new AbortController() : undefined;
        this.todayAiPolishAbortController?.abort();
        this.todayAiPolishAbortController = ctrl;
        this.todayAiPolishRequestId += 1;
        this.todayAiPolishLoading = true;
        this.todayAiPolishGuide = undefined;
        if (button instanceof HTMLButtonElement) {
            button.disabled = true;
            button.setAttribute("aria-busy", "true");
        }
        if (root) this.render(root);
        else this.render();

        try {
            const response = await invokeUnifiedAiChat({
                promptId: "checkin-today-polish",
                taskType: "summary",
                signal: ctrl?.signal,
                messages: [
                    { role: "system", content: "你是一位兼具同理心与文学温度的个人成长日记润色助理。请将用户的每日打卡记录提炼润色成一段真诚优美、充满生活热忱的今日小结（约 150 字），可直接置于日记之中。" },
                    { role: "user", content: `今日打卡记录清单：\n${recordLines}\n请提炼润色成今日生活与成长感悟总结。` }
                ]
            });
            if (ctrl?.signal.aborted || this.todayAiPolishAbortController !== ctrl || response.aborted) {
                return;
            }
            if (response.ok && response.content) {
                this.todayAiPolishedSummary = response.content;
                this.todayAiPolishGuide = undefined;
                if (button) lvNotify.inline(button, "AI 润色完成");
                lvNotify.capsule({ source: "打卡", message: "今日打卡日记已润色完成！", level: "success" });
            } else {
                this.todayAiPolishGuide = response.guideMessage || "尚未配置可用的 AI 服务，请前往「小驴罗盘 → AI 调度中枢」完成配置。";
                showMessage(this.todayAiPolishGuide);
            }
        } catch (err) {
            if (ctrl?.signal.aborted || this.todayAiPolishAbortController !== ctrl) {
                return;
            }
            console.error("[siyuan-checkin] AI polish error:", err);
            this.todayAiPolishGuide = "AI 润色调用失败，请检查网络或前往「小驴罗盘 → AI 调度中枢」核对配置。";
            showMessage(this.todayAiPolishGuide);
        } finally {
            if (this.todayAiPolishAbortController === ctrl) {
                this.todayAiPolishAbortController = undefined;
                this.todayAiPolishLoading = false;
                if (root) this.render(root);
                else this.render();
            }
        }
    }

    public cancelAiCoachAdvice(root?: HTMLElement): void {
        this.aiCoachAbortController?.abort();
        this.aiCoachAbortController = undefined;
        if (!this.aiCoachLoading) return;
        this.aiCoachLoading = false;
        if (root) this.render(root);
        else this.render();
    }

    /* 🤖 AI 习惯韧性教练 (Habit Coach)：分析近 30 天打卡率与薄弱星期几，生成人性化优化指南 */
    async generateAiCoachAdvice(button?: HTMLElement, root?: HTMLElement): Promise<void> {
        if (this.disposed || this.disposing || this.aiCoachLoading) return;
        const now = currentCalendarDate();
        const tomorrowKey = dateKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1));
        const startDate = dateKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 30));
        const events = getEventsInDateRange(this.store, startDate, tomorrowKey);
        const activeItems = (this.store?.items || []).filter((i) => !i.archived);

        if (activeItems.length === 0 || events.length === 0) {
            showMessage("暂无近 30 天打卡记录，坚持打卡几天后再来生成专属指南吧！");
            return;
        }

        const ctrl = typeof AbortController !== "undefined" ? new AbortController() : undefined;
        this.aiCoachAbortController?.abort();
        this.aiCoachAbortController = ctrl;
        this.aiCoachRequestId += 1;
        this.aiCoachLoading = true;
        this.aiCoachGuide = undefined;
        if (button instanceof HTMLButtonElement) {
            button.disabled = true;
            button.setAttribute("aria-busy", "true");
        }
        if (root) this.render(root);
        else this.render();
        try {
            const diagnosis = diagnoseWeakestDayOfWeek(this.store, {days: 30, asOf: now});
            const weakestDayName = diagnosis?.hasWeakness && diagnosis.weakestDay
                ? `${diagnosis.weakestDay.name} (完成率 ${diagnosis.weakestDay.rate.toFixed(0)}%)`
                : "各星期分布相对均衡";

            const itemStats = activeItems.map((item) => {
                const itemEvents = events.filter((e) => e.itemId === item.id && e.kind !== "skip");
                const safeName = sanitizeCheckinNoteForAi(item.name, 80) || "习惯项目";
                return { name: safeName, count: itemEvents.length };
            });
            itemStats.sort((a, b) => b.count - a.count);

            const topCount = Math.min(3, Math.max(1, Math.floor(itemStats.length / 2)));
            const topHabits = itemStats.filter((s) => s.count > 0).slice(0, topCount).map((s) => `${s.name}(${s.count}次)`);
            const topNames = new Set(itemStats.slice(0, topCount).map((s) => s.name));
            const lowCandidates = [...itemStats].reverse().filter((s) => !topNames.has(s.name));
            const lowHabits = lowCandidates.slice(0, 3).map((s) => `${s.name}(${s.count}次)`);

            const prompt = `用户近 30 天打卡数据如下：
- 坚持较好的习惯：${topHabits.join("、") || "暂无"}
- 完成率偏低的习惯：${lowHabits.join("、") || "暂无"}
- 相对薄弱的星期：${weakestDayName}

请作为一位具有行为设计学和同理心的人格化习惯教练，给出 250-300 字的建设性分析与 2-3 个轻量防中断的微习惯策略。`;

            const response = await invokeUnifiedAiChat({
                promptId: "checkin-habit-coach",
                taskType: "summary",
                signal: ctrl?.signal,
                messages: [
                    { role: "system", content: "你是一位温和、专业、富有同理心的习惯韧性教练。" },
                    { role: "user", content: prompt }
                ]
            });
            if (ctrl?.signal.aborted || this.aiCoachAbortController !== ctrl || response.aborted) {
                return;
            }
            if (response.ok && response.content) {
                this.aiCoachAdvice = response.content;
                this.aiCoachGuide = undefined;
                if (button) lvNotify.inline(button, "AI 教练指南已生成");
                lvNotify.capsule({ source: "打卡", message: "AI 习惯教练指南生成成功！", level: "success" });
            } else {
                this.aiCoachGuide = response.guideMessage || "尚未配置可用的 AI 服务，请前往「小驴罗盘 → AI 调度中枢」完成配置。";
                showMessage(this.aiCoachGuide);
            }
        } catch (err) {
            if (ctrl?.signal.aborted || this.aiCoachAbortController !== ctrl) {
                return;
            }
            console.error("[siyuan-checkin] AI Coach generation error:", err);
            this.aiCoachGuide = "生成 AI 习惯指南失败，请检查网络或前往「小驴罗盘 → AI 调度中枢」核对配置。";
            showMessage(this.aiCoachGuide);
        } finally {
            if (this.aiCoachAbortController === ctrl) {
                this.aiCoachAbortController = undefined;
                this.aiCoachLoading = false;
                if (root) this.render(root);
                else this.render();
            }
        }
    }

    private async writebackNoteAnchor(item: CheckinItem, info: {state: "done" | "skip" | "unskip"; value?: number; unit?: string}): Promise<void> {
        const blockId = item.noteAnchor?.blockId;
        if (!blockId || this.disposed || this.disposing || !this.acceptingOperations) return;
        const suspendKey = `${item.id}:${blockId}`;
        if (this.suspendedAnchors.has(suspendKey)) return;
        const now = currentCalendarDate();
        const streak = computeStreaksValue(this.store).get(item.id) || 0;
        const stateText = info.state === "done"
            ? (info.value !== undefined && info.unit ? `${t("anchor.stateDone")} ${formatNumber(info.value)} ${info.unit}` : t("anchor.stateDone"))
            : info.state === "skip" ? t("anchor.stateSkip") : t("anchor.stateUnskip");
        const value = buildAnchorAttrValue(dateKey(now), `${stateText}${streak > 1 ? ` · ${t("anchor.streakSuffix", {n: streak})}` : ""}`);
        /* T-1233 悬挂检测：块已被删除/不可达时重试无意义——直接挂起并审计。
           v18.1.x：解析成功同时刷新归属文档缓存（块移动后跳转跟随新根文档）；失败清缓存允许恢复。 */
        const resolved = await resolveAnchorBlock((url, payload) => this.kernelPost(url, payload), blockId);
        if (!resolved.ok) {
            this.anchorDocCache.delete(blockId);
            this.anchorDocAttempted.delete(blockId);
            this.suspendedAnchors.add(suspendKey);
            this.auditEntries = appendStoreAudit(this.auditEntries, {type: "anchor", at: new Date().toISOString(), details: {itemId: item.id, blockId, channel: "resolve", reason: resolved.reason || "unknown"}});
            this.scheduleAuditPersist();
            return;
        }
        if (resolved.rootID) this.anchorDocCache.set(blockId, {doc: resolved.rootID, notebook: resolved.notebook || ""});
        const result = await withBoundedRetry(
            () => writeAnchorAttr((url, payload) => this.kernelPost(url, payload), blockId, value),
            {attempts: 2, retryDelayMs: 1500, onRetryWait: (ms) => new Promise((resolve) => window.setTimeout(resolve, ms))},
        );
        if (!result.ok) {
            this.suspendedAnchors.add(suspendKey);
            this.auditEntries = appendStoreAudit(this.auditEntries, {type: "anchor", at: new Date().toISOString(), details: {itemId: item.id, blockId, channel: "write", reason: result.reason || "unknown"}});
            this.scheduleAuditPersist();
        }
    }

    /* 解绑/卸载清理：只清本插件键（空串即移除），尽力而为。 */
    private async clearAnchorAttrBestEffort(blockId: string): Promise<void> {
        try {
            await clearAnchorAttr((url, payload) => this.kernelPost(url, payload), blockId);
        } catch {
            // 清理失败不打扰用户；块可能已被删除。
        }
    }

    /* T-1232 打卡即笔记：备注/跳过原因追加为锚点文档的子块（opt-in，撤销不删除）。 */
    private async appendNoteToAnchor(item: CheckinItem, markdown: string): Promise<void> {
        const anchor = item.noteAnchor;
        if (!anchor?.blockId || !anchor.appendNotes) return;
        if (this.disposed || this.disposing || !this.acceptingOperations) return;
        const result = await appendAnchorNote((url, payload) => this.kernelPost(url, payload), anchor.blockId, markdown);
        if (!result.ok) {
            this.auditEntries = appendStoreAudit(this.auditEntries, {type: "anchor", at: new Date().toISOString(), details: {itemId: item.id, blockId: anchor.blockId, channel: "append", reason: result.reason || "unknown"}});
            this.scheduleAuditPersist();
        }
    }

    /* 6.0 P0 drag-sort: pointer drag on the handle reorders within the group;
       drop persists group-local sortOrder 1..N (manual sort mode only).
       方法体外置于 render/today-bindings.ts（T-022 可选收尾）。 */
    private bindItemDrag(root: HTMLElement) {
        bindItemDragFor(this as unknown as TodayBindingsHost, root);
    }

    private async reorderItems(orderedIds: string[]): Promise<boolean> {
        const orderIndex = new Map(orderedIds.map((id, index) => [id, index + 1]));
        const previous = this.store;
        const now = new Date().toISOString();
        let changed = false;
        this.store = {...this.store, items: this.store.items.map((item) => {
            const index = orderIndex.get(item.id);
            if (index === undefined || index === item.sortOrder) return item;
            changed = true;
            return {...item, sortOrder: index, updatedAt: now};
        })};
        if (!changed) return true;
        const activeEl = typeof document !== "undefined" ? (document.activeElement as HTMLElement | null) : null;
        const focusedCard = activeEl?.closest?.<HTMLElement>(".lc-checkin__item[data-item-id]");
        const focusedItemId = focusedCard?.dataset.itemId || "";
        const focusedHost = focusedCard?.closest<HTMLElement>(".lc-checkin-dock-host, .lc-checkin-tab-host, .lc-checkin-dialog-host");
        try {
            await this.persist();
            this.invalidateSummary();
            this.renderBackgroundUpdate();
            if (focusedItemId && focusedHost?.isConnected) {
                const restored = focusedHost.querySelector<HTMLElement>(`.lc-checkin__item[data-item-id="${CSS.escape(focusedItemId)}"]`);
                const focusTarget = restored?.querySelector<HTMLElement>(".lc-checkin__drag-handle, .lc-checkin__item-name, button") || restored;
                focusTarget?.focus?.({preventScroll: true});
            }
            return true;
        } catch {
            this.store = previous;
            showMessage(t("msg.reorderFail"));
            this.render();
            return false;
        }
    }

    private getPageTitle(page: CheckinPageId): string {
        switch (page) {
            case "review": return t("review.title");
            case "occasions": return t("occasions.title");
            case "archived": return t("archived.title");
            case "insights": return t("insights.title");
            case "settings": return t("settings.title");
            case "more": return t("nav.more");
            case "editor": return this.editingId ? t("editor.edit") : t("editor.create");
            default: return t("today.title");
        }
    }

    /* 6.0 P2 built-in focus timer: countdown panel for duration items; external
       focus adapters (tomato plugins) keep priority via startFocus routing. */
    /* 方法体外置于 render/focus-timer.ts（T-022）。 */
    private openFocusTimer(itemId: string) {
        openFocusTimerFor(this as unknown as FocusTimerHost, itemId);
    }

    private tickFocusTimer() {
        tickFocusTimerFor(this as unknown as FocusTimerHost);
    }

    private paintFocusTimer(panel: HTMLElement, state: {remainingSec: number; totalSec: number; running: boolean}) {
        paintFocusTimer(panel, state);
    }

    private async finishFocusTimer(complete: boolean) {
        await finishFocusTimerFor(this as unknown as FocusTimerHost, complete);
    }

    private renderFocusTimerPanel(): string {
        return renderFocusTimerPanelFor(this as unknown as FocusTimerHost);
    }

    private bindFocusTimerPanel(root: HTMLElement) {
        bindFocusTimerPanelFor(this as unknown as FocusTimerHost, root);
    }

    /* 6.0 P3 occasion → checkin linkage: generate a one-shot binary item that is
       only visible on the occasion's next occurrence date; completing it (or the
       manual "处理" action) resolves the occasion for that date. */
    private isCurrentOccasionSurface(root?: HTMLElement): boolean {
        if (root) return isOccasionsRootOpen(this as unknown as {isSurfaceRoot?(root: HTMLElement, page?: string): boolean; pageForRoot?(root: HTMLElement): string; disposed?: boolean; disposing?: boolean; acceptingOperations?: boolean}, root);
        /* 无 root 的 API/Agent 入口没有可归属的页面，沿用旧的全局提示兼容路径；
           只在宿主已进入销毁阶段时抑制迟到反馈。 */
        return !this.disposed && !this.disposing;
    }

    private async createOccasionLinkedItem(occasionId: string, root?: HTMLElement): Promise<boolean> {
        const occasion = this.occasionStore.occasions.find((candidate) => candidate.id === occasionId);
        if (!occasion) return false;
        const today = dateKey(currentCalendarDate());
        const occurrence = getOccurrenceDate(occasion, today) ?? occasion.date;
        if (!isValidLocalDateInput(occurrence)) return false;
        /* T-1593：重复拦截前置 + 转打卡预览确认（项目/排期/遮蔽先告知），取消零写入。 */
        if (this.store.items.some((candidate) => candidate.linkedOccasionId === occasion.id && !candidate.archived)) {
            if (this.isCurrentOccasionSurface(root)) showMessage(t("msg.alreadyGenerated"));
            return false;
        }
        /* 需要用户确认的动作不能从已切走/卸载的旧事项页重新弹确认框。 */
        if (root && !this.isCurrentOccasionSurface(root)) return false;
        if (!await openConfirmDialog({ title: t("occ.toItem"), message: t("msg.occasionToItemConfirm", {name: occasion.name, date: occurrence}) })) return false;
        if (this.disposed || this.disposing || (root && !this.isCurrentOccasionSurface(root))) return false;
        const dayAfter = dateKey(new Date(calendarDateFromKey(occurrence).getFullYear(), calendarDateFromKey(occurrence).getMonth(), calendarDateFromKey(occurrence).getDate() + 1));
        const now = new Date().toISOString();
        const created = normalizeCheckinItem({
            id: makeId("item"),
            name: occasion.name,
            icon: occasion.kind === "birthday" ? "🎂" : occasion.kind === "anniversary" ? "💍" : "◷",
            kind: "binary",
            target: 1,
            unit: "次",
            schedule: {type: "daily"},
            createdDate: today,
            createdAt: now,
            updatedAt: now,
            archivePeriods: [{startDate: "0000-01-01", endDate: occurrence}, {startDate: dayAfter}],
            linkedOccasionId: occasion.id,
        });
        if (!created) { if (this.isCurrentOccasionSurface(root)) showMessage(t("msg.createFail")); return false; }
        const previous = this.store;
        this.store = {...this.store, items: [...this.store.items, created]};
        try {
            await this.persist();
        } catch (err) {
            if (isLvSyncLockError(err)) {
                if (this.isCurrentOccasionSurface(root)) showMessage("思源正在同步云端改动，纪念日打卡项已暂存，稍后自动同步写盘", 4000, "info");
                return true;
            }
            this.store = previous;
            if (this.isCurrentOccasionSurface(root)) showMessage(t("msg.createCheckinFail"));
            return false;
        }
        if (this.isCurrentOccasionSurface(root)) showMessage(t("msg.checkinCreated", {name: occasion.name}));
        return true;
    }

    private async saveOccasionForm(data: FormData, root?: HTMLElement) {
        const name = String(data.get("name") || "").trim();
        const date = String(data.get("date") || "");
        const kindValue = String(data.get("kind") || "scheduled");
        const recurrenceValue = String(data.get("recurrence") || "annual");
        const kind: OccasionKind = kindValue === "birthday" || kindValue === "anniversary" ? kindValue : "scheduled";
        const recurrence: OccasionRecurrence = ["once", "annual", "monthly", "weekly", "quarterly", "halfyearly", "interval"].includes(recurrenceValue) ? recurrenceValue as OccasionRecurrence : "annual";
        const remindBeforeDays = Math.max(0, Math.min(365, Math.round(Number(data.get("remindBeforeDays")) || 0)));
        const occasionState = root ? this.occasionStateForRoot(root) : undefined;
        const editingOccasionId = occasionState?.editingOccasionId ?? this.editingOccasionId;
        const existing = editingOccasionId ? this.occasionStore.occasions.find((item) => item.id === editingOccasionId) : undefined;
        const lunar = solarToLunar(new Date(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, Number(date.slice(8, 10))));
        const calendar = recurrence === "annual" ? String(data.get("calendar") || "solar") : "solar";
        const hasLunarLeapField = typeof (data as {has?: (k: string) => boolean}).has === "function" && (data as {has: (k: string) => boolean}).has("lunarLeap");
        const lunarLeap = recurrence === "annual" && calendar === "lunar"
            ? (hasLunarLeapField ? data.get("lunarLeap") === "1" || data.get("lunarLeap") === "on" : lunar?.leap === true)
            : false;
        const annualSubtype = String(data.get("annualSubtype") || "byday");
        const month = Number(data.get("annualMonth")) || undefined;
        const nthWeek = Number(data.get("annualNth")) || Number(data.get("monthlyNth")) || undefined;
        const weekday = Number(data.get(recurrence === "monthly" ? "monthlyWeekday" : recurrence === "weekly" ? "weeklyWeekday" : "annualWeekday")) || 0;
        const monthlySubtype = String(data.get("monthlySubtype") || "byday");
        const intervalUnit = String(data.get("intervalUnit") || "month");
        const intervalCount = Number(data.get("intervalCount")) || undefined;
        const timeRaw = String(data.get("time") || "").trim();
        const priorityRaw = String(data.get("priority") || "").trim();
        const contextBlockIdRaw = cleanOccasionBlockRef(String(data.get("contextBlockId") || ""));
        const ruleChanged = Boolean(existing) && (existing?.date !== date || existing?.recurrence !== recurrence || existing?.kind !== kind || existing?.calendar !== calendar || existing?.lunarLeap !== lunarLeap || existing?.annualSubtype !== annualSubtype || existing?.month !== month || existing?.nthWeek !== nthWeek || existing?.weekday !== weekday || existing?.monthlySubtype !== monthlySubtype || existing?.intervalUnit !== intervalUnit || existing?.intervalCount !== intervalCount);
        const normalized = normalizeOccasion({
            id: existing?.id, name, kind, date, recurrence,
            calendar, lunarLeap, annualSubtype, month, nthWeek, weekday,
            monthlySubtype, intervalUnit, intervalCount,
            overrides: ruleChanged ? undefined : existing?.overrides,
            time: timeRaw || undefined,
            priority: (priorityRaw || undefined) as Occasion["priority"],
            blockId: existing?.blockId,
            contextBlockId: contextBlockIdRaw || undefined,
            category: ["expense", "renewal", "health", "festival"].includes(kindValue) ? (kindValue as OccasionCategory) : undefined,
            remindBeforeDays, note: String(data.get("note") || ""),
            enabled: existing?.enabled !== false, completedDates: existing?.completedDates || [], createdAt: existing?.createdAt, updatedAt: new Date().toISOString(),
        });
        if (!normalized) {
            if (this.isCurrentOccasionSurface(root)) showMessage(t("msg.occasionInvalid"));
            if (occasionState && root && this.isSurfaceRoot(root, "occasions")) { occasionState.submitting = false; this.render(root); }
            return;
        }
        if (ruleChanged && existing?.overrides && Object.keys(existing.overrides).length && this.isCurrentOccasionSurface(root)) showMessage(t("msg.occasionOverridesCleared"));
        const previous = this.occasionStore;
        this.occasionStore = upsertOccasion(previous, normalized);
        try { await this.persistOccasions(this.occasionStore, root); } catch {
            this.occasionStore = previous;
            if (this.isCurrentOccasionSurface(root)) showMessage(t("msg.occasionSaveFail"));
            if (occasionState && root && this.isSurfaceRoot(root, "occasions")) { occasionState.submitting = false; this.render(root); }
            return;
        }
        void this.mirrorSingleOccasionToBook?.(normalized);
        this.occasionDraft = undefined;
        if (root) {
            if (occasionState && this.isSurfaceRoot(root, "occasions")) {
                occasionState.editingOccasionId = undefined;
                occasionState.formDraft = undefined;
                occasionState.formOpen = false;
                occasionState.skipNextDraftCapture = true;
                occasionState.submitting = false;
                this.render(root);
            }
        } else {
            this.editingOccasionId = undefined;
            this.render();
        }
    }

    private async updateOccasion(item: Occasion, root?: HTMLElement) {
        const normalized = normalizeOccasion(item);
        if (!normalized) return;
        const previous = this.occasionStore;
        this.occasionStore = {...previous, occasions: previous.occasions.map((candidate) => candidate.id === normalized.id ? normalized : candidate)};
        try { await this.persistOccasions(this.occasionStore, root); } catch {
            this.occasionStore = previous;
            if (this.isCurrentOccasionSurface(root)) showMessage(t("msg.occasionUpdateFail"));
            return;
        }
        void this.mirrorSingleOccasionToBook?.(normalized);
        if (root && this.isSurfaceRoot(root, "occasions")) this.render(root);
        else this.renderBackgroundUpdate();
    }

    async exportOccasionsIcs(): Promise<SaveOutcome | undefined> {
        const enabled = (this.occasionStore?.occasions || []).filter((item) => item.enabled !== false);
        if (!enabled.length) {
            showMessage(t("occ.exportIcsEmpty"));
            return undefined;
        }
        const nowYear = currentCalendarDate().getFullYear();
        const content = buildOccasionsIcsCalendar(enabled, {baseYear: nowYear, lunarUnrollYears: 3});
        const outcome = await saveGeneratedFile({
            fileName: `siyuan-checkin-occasions-${dateKey(currentCalendarDate())}.ics`,
            content,
            mime: "text/calendar;charset=utf-8",
        });
        if (outcome === "browser") showMessage(t("occ.exportIcsDone", {n: enabled.length}));
        return outcome;
    }

    async importOccasionsIcs(icsContent: string, root?: HTMLElement): Promise<number> {
        const parsed = parseOccasionsFromIcs(icsContent);
        if (!parsed.length) {
            if (this.isCurrentOccasionSurface(root)) showMessage(t("occ.importIcsEmpty"));
            return 0;
        }
        const nowIso = new Date().toISOString();
        const existingKeys = new Set(this.occasionStore.occasions.map((o) => `${o.name}::${o.date}::${o.recurrence}`));
        let nextStore = this.occasionStore;
        let added = 0;
        for (const entry of parsed) {
            const dedupeKey = `${entry.name}::${entry.date}::${entry.recurrence}`;
            if (existingKeys.has(dedupeKey)) continue;
            const normalized = normalizeOccasion({
                ...entry,
                enabled: true,
                completedDates: [],
                createdAt: nowIso,
                updatedAt: nowIso,
            });
            if (!normalized) continue;
            existingKeys.add(dedupeKey);
            nextStore = upsertOccasion(nextStore, normalized);
            added += 1;
        }
        if (added === 0) {
            if (this.isCurrentOccasionSurface(root)) showMessage(t("occ.importIcsEmpty"));
            return 0;
        }
        const previous = this.occasionStore;
        this.occasionStore = nextStore;
        try {
            await this.persistOccasions(this.occasionStore, root);
        } catch {
            this.occasionStore = previous;
            if (this.isCurrentOccasionSurface(root)) showMessage(t("msg.occasionSaveFail"));
            return 0;
        }
        showMessage(t("occ.importIcsDone", {n: added}));
        if (root) this.render(root);
        else this.renderBackgroundUpdate();
        return added;
    }

    async exportInsightRecordsCsv(itemId: string, root?: HTMLElement): Promise<SaveOutcome | undefined> {
        const item = getItemById(this.store, itemId);
        if (!item) return undefined;
        const insights = root ? this.insightsStateForRoot(root) : {
            insightsItemId: this.insightsItemId, insightsReturnPage: this.insightsReturnPage,
            insightsRange: this.insightsRange, insightsCustomRange: this.insightsCustomRange, insightsItemQuery: this.insightsItemQuery,
        };
        const rangeDays = insights.insightsRange === "28" ? 28 : insights.insightsRange === "365" ? 365 : 84;
        const customEnd = insights.insightsRange === "custom" ? insights.insightsCustomRange?.endDate : undefined;
        const customStart = insights.insightsRange === "custom" ? insights.insightsCustomRange?.startDate : undefined;
        const report = buildHabitInsights(this.store, item.id, {days: rangeDays, startDate: customStart, endDate: customEnd, asOf: currentCalendarDate(), freezePeriods: this.streakFreezePeriods});
        const inRange = (this.store.events || []).filter((ev) => ev.itemId === item.id && ev.localDate >= report.startDate && ev.localDate <= report.endDate);
        const records = selectInsightRecords(inRange, {order: "newest"});
        if (!records.length) {
            showMessage(t("insights.exportCsvEmpty"));
            return undefined;
        }
        const csv = serializeInsightRecordsCsv(item, records);
        return saveGeneratedFile({
            fileName: `siyuan-checkin-insight-${item.id}-${report.startDate}-${report.endDate}.csv`,
            content: csv,
            mime: "text/csv;charset=utf-8",
        });
    }

    private async persistAiDraftHistory(nextBucket: AiDraftHistoryBucket): Promise<void> {
        await this.ensureTier2Loaded();
        this.aiDraftHistory = nextBucket;
        if (this.disposed || this.disposing || typeof this.saveData !== "function") return;
        try {
            await this.withStorageLock(async () => {
                const remoteRaw = typeof this.loadData === "function" ? await this.loadData(AI_DRAFT_HISTORY_STORAGE_NAME) : undefined;
                const merged = remoteRaw !== undefined
                    ? reconcileCrossWindowAiDraftBuckets(this.aiDraftHistory, normalizeAiDraftHistoryBucket(remoteRaw)).mergedBucket
                    : this.aiDraftHistory;
                this.aiDraftHistory = merged;
                await this.saveData(AI_DRAFT_HISTORY_STORAGE_NAME, merged);
            });
        } catch {
            // T-1699：辅助桶写入失败自动降级为会话内存缓存，绝不阻塞主打卡数据。
        }
    }

    async recordAiDraftHistory(input: {summary: string; intentType: "checkin_item" | "occasion"; draftPayload: ProjectDraft | OccasionDraft}): Promise<string | undefined> {
        const base = this.aiDraftHistory ?? createEmptyAiDraftHistoryBucket();
        const res = recordAiDraftHistoryEntry(base, {
            summary: input.summary,
            intentType: input.intentType,
            source: "local",
            draftPayload: input.draftPayload,
        });
        await this.persistAiDraftHistory(res.bucket);
        return res.recordedEntry.id;
    }

    async markAiDraftHistoryStatus(entryId: string, status: "applied" | "discarded"): Promise<void> {
        const base = this.aiDraftHistory ?? createEmptyAiDraftHistoryBucket();
        await this.persistAiDraftHistory(updateAiDraftHistoryStatus(base, entryId, status));
    }

    async deleteAiDraftHistoryItem(entryId: string, root?: HTMLElement): Promise<void> {
        const base = this.aiDraftHistory ?? createEmptyAiDraftHistoryBucket();
        await this.persistAiDraftHistory(deleteAiDraftHistoryEntry(base, entryId));
        if (root && this.isSurfaceRoot(root, "editor")) this.render(root);
    }

    async clearAiDraftHistoryAll(root?: HTMLElement): Promise<void> {
        const base = this.aiDraftHistory ?? createEmptyAiDraftHistoryBucket();
        await this.persistAiDraftHistory(clearAllAiDraftHistory(base));
        if (root && this.isSurfaceRoot(root, "editor")) this.render(root);
    }

    getAiDraftHistoryEntry(entryId: string): AiDraftHistoryEntry | undefined {
        return (this.aiDraftHistory?.entries || []).find((entry) => entry.id === entryId);
    }

    openOccasionDraftFromAi(draft: OccasionDraft, root?: HTMLElement): void {
        const recordValues: Record<string, string> = {
            name: draft.name,
            kind: draft.kind,
            date: draft.date,
            recurrence: draft.recurrence,
            remindBeforeDays: String(draft.remindBeforeDays),
            note: draft.note || "",
        };
        if (root) {
            const state = this.occasionStateForRoot(root);
            state.editingOccasionId = undefined;
            state.formDraft = {values: recordValues};
            state.formOpen = true;
            state.submitting = false;
            state.formSession += 1;
        } else {
            this.editingOccasionId = undefined;
            this.occasionDraft = {editingId: undefined, values: Object.entries(recordValues)};
        }
        this.showOccasions(root);
    }

    /* 11.0-C 延期/跳过/恢复：动作落独立存储（与打卡、事项数据隔离），低干扰提示后重渲染。
       T-1707（D-353）：卸载门（disposed/disposing 不再发起写入）+ 写入挂 mutation 队列
       等待完成——不再与事项持久化无序交错，拆卸期静默丢弃动作。 */
    async reminderUserAction(id: string, action: "snooze" | "skip" | "restore" | "defer"): Promise<void> {
        if (!id || this.disposed || this.disposing) return;
        await this.ensureTier2Loaded();
        await this.enqueueMutation(async () => {
            /* T-1622：动作前重读并入其他窗口已写回的记录（按 (id,action,at) 并集），
               本窗口写回不再覆盖对方动作；远端读取失败按本窗口记忆继续。 */
            try {
                const storedActions = await this.loadData(REMINDER_ACTIONS_NAME);
                if (typeof storedActions === "string" && storedActions) {
                    this.reminderUserActions = mergeReminderUserActions(this.reminderUserActions, deserializeReminderUserActions(storedActions));
                }
            } catch {
                /* 远端读取失败不阻断本动作 */
            }
            const previous = this.reminderUserActions;
            /* T-1421 防抖：defer = 带 2 小时 expiresAt 的 snooze，窗口内该实例只呈现为已延期。 */
            const nowMs = Date.now();
            const actionRecord = action === "restore"
                ? {id, action: "restore" as const, at: new Date(nowMs).toISOString()}
                : action === "defer"
                    ? {id, action: "snooze" as const, at: new Date(nowMs).toISOString(), expiresAt: new Date(nowMs + 2 * 3600000).toISOString()}
                    : {id, action, at: new Date(nowMs).toISOString()};
            this.reminderUserActions = normalizeReminderUserActions([...this.reminderUserActions, actionRecord]);
            const serialized = serializeReminderUserActions(this.reminderUserActions);
            try {
                await this.saveData(REMINDER_ACTIONS_NAME, serialized);
                this.render();
            } catch {
                // Keep the reminder center consistent with durable state when the
                // independent action store is unavailable.
                this.reminderUserActions = previous;
                showMessage(t("msg.saveFailedShort"));
                this.render();
                return;
            }
            const name = projectReminderCenter(this.store, this.occasionStore, new Date(), this.reminderUserActions, {advanceOnce: this.occasionRemindOnce}).find((entry) => entry.id === id)?.title;
            if (name) showMessage(t("review.reminderActionToast", {name}), 2200);
        });
    }

    private async setOccasionCompleted(id: string, occurrenceDate: string, completed: boolean, root?: HTMLElement): Promise<boolean> {
        await this.ensureTier2Loaded();
        const previous = this.occasionStore;
        const next = markOccasionCompleted(previous, id, occurrenceDate, completed);
        if (next === previous) return true;
        this.occasionStore = next;
        try { await this.persistOccasions(this.occasionStore, root); } catch {
            this.occasionStore = previous;
            if (this.isCurrentOccasionSurface(root)) showMessage(t("msg.occasionToggleFail"));
            return false;
        }
        const updatedOccasion = this.occasionStore.occasions.find((entry) => entry.id === id);
        if (updatedOccasion) {
            void this.mirrorSingleOccasionToBook?.(updatedOccasion);
            void this.syncOccasionCompletionToLifelog?.(updatedOccasion, occurrenceDate, completed);
            if (completed) {
                this.backflowOccasionCompletionToEcosystem(updatedOccasion, occurrenceDate);
            }
        }
        this.renderBackgroundUpdate();
        return true;
    }

    private backflowOccasionCompletionToEcosystem(item: Occasion, occurrenceDate: string): void {
        try {
            const cat = resolveOccasionCategory(item);
            // 1. 若为生日/纪念日且绑定了人脉联系人档案，自动向小驴人脉发送已问候/互动回执，绝不重复弹窗轰炸
            if ((cat === "birthday" || cat === "anniversary" || item.kind === "birthday" || item.kind === "anniversary") && item.contextBlockId) {
                if (cat === "birthday" || item.kind === "birthday") {
                    this.greetedBirthdayKeys.add(federatedBirthdayGreetKey(item.contextBlockId, occurrenceDate));
                    const contacts = getBridgeSafely<ContactsBridgeApi>("contacts");
                    void sendContactsBirthdayGreetedReceipt(
                        contacts,
                        item.contextBlockId,
                        item.name.replace(/的生日$/, ""),
                        occurrenceDate,
                        (detail) => {
                            if (typeof window !== "undefined" && typeof window.dispatchEvent === "function") {
                                window.dispatchEvent(new CustomEvent("lv-contacts:birthday-greeted", {detail}));
                            }
                        },
                    );
                } else {
                    const contacts = getBridgeSafely<ContactsBridgeApi>("contacts");
                    if (contacts && typeof contacts.recordInteraction === "function") {
                        void contacts.recordInteraction([item.contextBlockId], {
                            note: `[小驴打卡] 完成纪念日提醒：${item.name}`,
                            date: occurrenceDate,
                        }).catch(() => undefined);
                    }
                }
            }
            // 2. 广播标准生态事件，通知小驴管家、小驴雷切等外部插件
            if (typeof window !== "undefined" && typeof window.dispatchEvent === "function") {
                window.dispatchEvent(new CustomEvent("checkin:occasion-completed", {
                    detail: {
                        id: item.id,
                        name: item.name,
                        category: cat,
                        occurrenceDate,
                        blockId: item.blockId,
                        contextBlockId: item.contextBlockId,
                        at: new Date().toISOString(),
                    },
                }));
            }
        } catch {
            // 防御隔离
        }
    }

    private async greetFederatedContact(personDocId: string, personName: string, occurrenceDate: string, root?: HTMLElement): Promise<boolean> {
        if (!personDocId || !occurrenceDate || this.disposed || this.disposing) return false;
        const greetKey = federatedBirthdayGreetKey(personDocId, occurrenceDate);
        this.greetedBirthdayKeys.add(greetKey);
        this.federatedOccasions = this.federatedOccasions.map((entry) =>
            entry.personDocId === personDocId && entry.occurrenceDate === occurrenceDate ? {...entry, greeted: true} : entry
        );
        const contacts = getBridgeSafely<ContactsBridgeApi>("contacts");
        await sendContactsBirthdayGreetedReceipt(
            contacts,
            personDocId,
            personName || "联系人",
            occurrenceDate,
            (detail) => {
                if (typeof window !== "undefined" && typeof window.dispatchEvent === "function") {
                    window.dispatchEvent(new CustomEvent("lv-contacts:birthday-greeted", {detail}));
                }
            },
        );
        void this.reminderUserAction(`occasion:${greetKey}`, "skip");
        showMessage(t("occ.greetedToast", {name: personName || "联系人"}));
        if (root) this.render(root);
        else this.renderBackgroundUpdate();
        return true;
    }

    /* T-1494：单次实例改期——写入 Occasion overrides（additive，键=原发生日期），
        持久化失败恢复旧 store；仅列表行显式「改期」入口可触发。 */
    private saveOccasionOverride(id: string, originalDate: string, newDate: string, root?: HTMLElement): Promise<void>;
    private saveOccasionOverride(id: string, originalDate: string, newDate?: string): Promise<void>;
    private saveOccasionOverride(id: string, originalDate: string, newDate?: string, root?: HTMLElement): Promise<void> {
        return this.enqueueMutation(async () => {
            const previous = this.occasionStore;
            const next = setOccasionOverride(previous, id, originalDate, newDate);
            if (next === previous) {
                if (this.isCurrentOccasionSurface(root)) showMessage(t("occ.moveInvalid"));
                return;
            }
            this.occasionStore = next;
            try {
                await this.persistOccasions(this.occasionStore, root);
                if (this.isCurrentOccasionSurface(root)) showMessage(t("occ.moveDone", {date: newDate || originalDate}));
                const updatedOccasion = this.occasionStore.occasions.find((entry) => entry.id === id);
                if (updatedOccasion) void this.mirrorSingleOccasionToBook?.(updatedOccasion);
            } catch {
                this.occasionStore = previous;
                if (this.isCurrentOccasionSurface(root)) showMessage(t("msg.occasionToggleFail"));
            }
            this.renderBackgroundUpdate();
        });
    }

    private async retrySave() {
        if (this.saveState !== "error" || this.disposed || !this.storageReady) return;
        try {
            await this.enqueueMutation(() => this.persist(this.store));
        } catch {
            // persist updates the visible error state and toast.
        }
    }

    /* ===== T-2020 ~ T-2024：事项 2.0 闪电创建、思源事项簿双向映射、Task Horizon 协同与日记留痕 ===== */

    private async quickCreateOccasion(rawText: string, root?: HTMLElement): Promise<boolean> {
        const todayKey = dateKey(currentCalendarDate());
        const draft = parseQuickOccasionInput(rawText, todayKey);
        if (!draft) {
            if (this.isCurrentOccasionSurface(root)) showMessage(t("occ.quickInvalid"));
            return false;
        }
        const duplicates = findSimilarOccasions(this.occasionStore.occasions, draft.name);
        if (duplicates.length) {
            if (!await openConfirmDialog({ title: t("common.confirm"), message: t("msg.occasionDuplicate", {names: duplicates.map((item) => item.name).join("、")}) })) {
                return false;
            }
            if (this.disposed || this.disposing || (root && !this.isCurrentOccasionSurface(root))) return false;
        }
        const normalized = normalizeOccasion({
            ...draft,
            enabled: true,
            completedDates: [],
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
        });
        if (!normalized) {
            if (this.isCurrentOccasionSurface(root)) showMessage(t("msg.occasionInvalid"));
            return false;
        }
        const previous = this.occasionStore;
        this.occasionStore = upsertOccasion(previous, normalized);
        try {
            await this.persistOccasions(this.occasionStore, root);
        } catch {
            this.occasionStore = previous;
            if (this.isCurrentOccasionSurface(root)) showMessage(t("msg.occasionSaveFail"));
            return false;
        }
        showMessage(t("occ.quickAdded", {name: normalized.name, date: normalized.date}));
        void this.mirrorSingleOccasionToBook(normalized);
        return true;
    }

    private async resolvePrimaryNotebookId(): Promise<string> {
        try {
            const response = await this.kernelPost("/api/notebook/lsNotebooks", {}) as {data?: {notebooks?: Array<{id?: string; name?: string; closed?: boolean}>}};
            const active = (response?.data?.notebooks || [])
                .filter((notebook) => Boolean(notebook.id && notebook.name) && notebook.closed !== true)
                .map((notebook) => ({id: String(notebook.id), name: String(notebook.name)}));
            if (active.length) {
                this.journalNotebooks = active;
                const isExcluded = (name: string) => /管家|人脉|题库|闪卡|exam|contacts|home|checkin/i.test(name);
                const preferred = active.find((entry) => entry.id === this.journalIntegrationPref.notebookId)
                    || active.find((entry) => /^(日记|Daily|Journal|我的笔记|默认)/i.test(entry.name))
                    || active.find((entry) => /日记|daily\s*note|journal/i.test(entry.name) && !isExcluded(entry.name))
                    || active.find((entry) => !isExcluded(entry.name))
                    || active[0];
                return preferred?.id || "";
            }
        } catch {
            // 降级回退
        }
        const notebooks = await this.listNotebooksForJournal(this.journalIntegrationPref.notebookId);
        if (!notebooks.length) return "";
        const isExcluded = (name: string) => /管家|人脉|题库|闪卡|exam|contacts|home|checkin/i.test(name);
        const preferred = notebooks.find((entry) => entry.id === this.journalIntegrationPref.notebookId)
            || notebooks.find((entry) => /^(日记|Daily|Journal|我的笔记|默认)/i.test(entry.name))
            || notebooks.find((entry) => /日记|daily\s*note|journal/i.test(entry.name) && !isExcluded(entry.name))
            || notebooks.find((entry) => !isExcluded(entry.name))
            || notebooks[0];
        return preferred?.id || "";
    }

    private mirrorJsonIO = createDurableJsonIO();
    private mirrorJournalPath = `/data/storage/petal/siyuan-checkin/${MIRROR_JOURNAL_NAME}`;
    private async syncCoordinatedOccasion(itemId: string, notebookId: string, bookDocId?: string) {
        const occasionsPath = `/data/storage/petal/siyuan-checkin/${OCCASIONS_STORAGE_NAME}`;
        const freshStore = async () => {
            const disk = await this.mirrorJsonIO.read<OccasionStore>(occasionsPath);
            if (disk.kind !== "present" || !disk.value || !Array.isArray(disk.value.occasions)) throw Error("occasion-store-not-confirmed");
            return normalizeOccasionStore(disk.value);
        };
        const sync = createOccasionMirrorCoordinator({
            post: this.kernelPost.bind(this),
            lock: (task) => withOccasionMirrorLock(() => this.withStorageLock(task)),
            freshItem: async (id) => {
                if (this.disposed || this.disposing || !this.acceptingOperations) return undefined;
                return (await freshStore()).occasions.find((row) => row.id === id);
            },
            readJournal: async () => {const disk = await this.mirrorJsonIO.read(this.mirrorJournalPath); return disk.kind === "missing" ? null : disk.value;},
            saveJournal: (journal) => this.mirrorJsonIO.write(this.mirrorJournalPath, journal),
            bind: async (id, blockId) => {
                const store = await freshStore();
                const current = store.occasions.find((row) => row.id === id);
                if (!current) throw Error("occasion-deleted-before-bind");
                const next = {...store, occasions: store.occasions.map((row) => row.id === id ? {...row, blockId} : row)};
                await this.mirrorJsonIO.write(occasionsPath, next);
                this.occasionStore = next;
            },
        });
        return sync(itemId, {notebookId, bookDocId, todayKey: dateKey(currentCalendarDate()), nowMs: Date.now()});
    }

    private occasionBookMirrorActive(): boolean {
        if (this.occasionBookMirrorExplicit) return this.occasionBookMirror;
        return this.occasionBookMirror || this.occasionStore.occasions.some((item) => Boolean(item.blockId));
    }

    private getActiveFederatedOccasions(windowDays = 3): FederatedOccasionEntry[] {
        const todayKey = dateKey(currentCalendarDate());
        const persistedGreetKeys = new Set(this.greetedBirthdayKeys);
        for (const act of this.reminderUserActions) {
            if (act.id.startsWith("occasion:contacts:") && act.action === "skip") {
                persistedGreetKeys.add(act.id.slice("occasion:".length));
            }
        }
        for (const occ of this.occasionStore.occasions) {
            if (occ.contextBlockId && occ.kind === "birthday") {
                for (const d of occ.completedDates) {
                    persistedGreetKeys.add(federatedBirthdayGreetKey(occ.contextBlockId, d));
                }
            }
        }
        const homeData = readHomeRemindersForFederation(getBridgeSafely<FederatedHomeBridge>("home"));
        return buildFederatedEntries({
            todayKey,
            windowDays,
            localOccasions: this.occasionStore.occasions,
            greetedKeys: persistedGreetKeys,
            contactsPeople: this.federatedContactsCache,
            homeReminders: homeData.reminders,
            homeSummary: homeData.summary,
        });
    }

    private async mirrorSingleOccasionToBook(item: Occasion): Promise<void> {
        if (!this.occasionBookMirrorActive()) return;
        if (this.disposed || this.disposing || !this.acceptingOperations || !this.storageReady) return;
        try {
            const notebookId = await this.resolvePrimaryNotebookId();
            if (!notebookId && !item.blockId) return;
            const result = await this.syncCoordinatedOccasion(item.id, notebookId);
            if (!result.ok) this.recordDiagnostic("save-failed", "occasion-mirror-not-confirmed");
            if (result.blockId) this.renderBackgroundUpdate();
        } catch (error) {
            this.recordDiagnostic("save-failed", formatOccasionMirrorDiagnosticDetail(error));
        }
    }

    private async onOccasionDeleted(occasionId: string, blockId?: string): Promise<void> {
        if (this.disposed || this.disposing || !this.acceptingOperations) return;
        try {
            await removeOccasionMirroredBlock(this.kernelPost.bind(this), occasionId, blockId);
        } catch {
            // 旁路清理静默降级
        }
    }

    private syncOccasionsBookInFlight: Promise<{synced: number; docId: string}> | null = null;
    private syncBirthdaysInFlight: Promise<{ok: boolean; count: number; reason?: string}> | null = null;

    private async syncAllOccasionsToBook(showToast = false): Promise<{synced: number; docId: string}> {
        if (this.disposed || this.disposing || !this.acceptingOperations) return {synced: 0, docId: ""};
        if (this.syncOccasionsBookInFlight) return this.syncOccasionsBookInFlight;
        const run = (async (): Promise<{synced: number; docId: string}> => {
            const list = [...this.occasionStore.occasions];
            if (!list.length) {
                if (showToast) showMessage(t("occ.syncBookEmpty"));
                return {synced: 0, docId: ""};
            }
            const notebookId = await this.resolvePrimaryNotebookId();
            if (!notebookId) {
                if (showToast) showMessage(t("occ.syncBookFailed"));
                return {synced: 0, docId: ""};
            }
            let docId = "";
            let synced = 0;

            for (const item of list) {
                if (this.disposed || this.disposing) break;
                let res;
                try { res = await this.syncCoordinatedOccasion(item.id, notebookId, docId || undefined); }
                catch (error) { this.recordDiagnostic("save-failed", formatOccasionMirrorDiagnosticDetail(error)); continue; }
                if (res.bookDocId) docId = res.bookDocId;
                if (res.ok) synced += 1;
            }
            this.renderBackgroundUpdate();
            if (showToast) showMessage(synced === list.length ? t("occ.syncBookDone", {n: synced}) : t("occ.syncBookPartial", {n: synced, total: list.length}));
            return {synced, docId};
        })();
        this.syncOccasionsBookInFlight = run;
        try {
            return await run;
        } finally {
            if (this.syncOccasionsBookInFlight === run) {
                this.syncOccasionsBookInFlight = null;
            }
        }
    }

    private async openOccasionBookDoc(): Promise<void> {
        if (this.disposed || this.disposing) return;
        const {docId} = await this.syncAllOccasionsToBook(false);
        let targetDocId = docId;
        if (!targetDocId) {
            const notebookId = await this.resolvePrimaryNotebookId();
            if (notebookId) {
                const book = await ensureOccasionBookDoc(this.kernelPost.bind(this), notebookId);
                targetDocId = book.docId;
            }
        }
        if (!targetDocId) {
            showMessage(t("msg.diaryNotBound"));
            return;
        }
        try {
            await this.openDocOrBlockInHost(targetDocId);
        } catch {
            showMessage(t("msg.anchorUnreachable"));
        }
    }

    private async openDocOrBlockInHost(doc: string, actions?: string[]): Promise<void> {
        if (!doc) return;
        if (this.quickDialog) {
            this.closeQuickDialog();
        }
        if (this.isMobileFrontend && typeof openMobileFileById === "function") {
            openMobileFileById(this.app as never, doc, (actions || ["cb-get-all"]) as never);
            return;
        }
        if (actions) {
            await openTab({
                app: this.app as never,
                doc: {id: doc, action: actions} as never,
            });
        } else {
            await openTab({app: this.app, doc: {id: doc}});
        }
    }

    private async openOccasionTaskHorizonView(viewType: "calendar" | "kanban" = "calendar"): Promise<void> {
        if (this.disposed || this.disposing) return;
        if (this.quickDialog) {
            this.closeQuickDialog();
        }
        // 确保未建镜像块的事项先写入《📅 小驴事项簿》，以便在 Task Horizon 视图中立即可见
        if (this.occasionStore.occasions.some((entry) => entry.enabled && !entry.blockId)) {
            await this.syncAllOccasionsToBook(false);
        }
        const opened = await openTaskHorizonViewSafely(viewType);
        if (!opened) {
            await this.openOccasionBookDoc();
        }
    }

    private async openOccasionBlock(blockId: string): Promise<void> {
        if (!blockId || this.disposed || this.disposing) return;
        const cleanId = cleanOccasionBlockRef(blockId);
        if (!cleanId) return;
        const escaped = cleanId.replace(/'/g, "''");
        const res = await this.kernelPost("/api/query/sql", {
            stmt: `SELECT id, type, root_id FROM blocks WHERE id = '${escaped}' LIMIT 1`,
        }).catch(() => undefined);
        const row = ((res as {data?: Array<{id?: string; type?: string; root_id?: string}>})?.data || [])[0];
        if (!row?.id) {
            showMessage(t("msg.anchorUnreachable"));
            return;
        }
        try {
            if (row.type === "d") {
                await this.openDocOrBlockInHost(cleanId);
            } else {
                await this.openDocOrBlockInHost(cleanId, ["cb-get-hl", "cb-get-all"]);
            }
        } catch {
            if (row.root_id) {
                await this.openDocOrBlockInHost(row.root_id).catch(() => showMessage(t("msg.anchorUnreachable")));
            } else {
                showMessage(t("msg.anchorUnreachable"));
            }
        }
    }

    private async peekOccasionBlock(blockId: string): Promise<void> {
        if (!blockId || this.disposed || this.disposing) return;
        const cleanId = cleanOccasionBlockRef(blockId);
        if (!cleanId) return;
        try {
            const infoRes = await this.kernelPost("/api/block/getBlockInfo", {id: cleanId}).catch(() => undefined);
            let content = typeof (infoRes as {data?: {content?: unknown}})?.data?.content === "string"
                ? String((infoRes as {data: {content: string}}).data.content).trim()
                : "";
            if (!content) {
                const escaped = cleanId.replace(/'/g, "''");
                const sqlRes = await this.kernelPost("/api/query/sql", {
                    stmt: `SELECT content, markdown FROM blocks WHERE id = '${escaped}' OR root_id = '${escaped}' ORDER BY sort ASC LIMIT 3`,
                }).catch(() => undefined);
                const rows = Array.isArray((sqlRes as {data?: unknown})?.data)
                    ? ((sqlRes as {data: Array<{content?: string; markdown?: string}>}).data)
                    : [];
                content = rows.map((r) => String(r.content || r.markdown || "").trim()).filter(Boolean).join(" / ");
            }
            if (content) {
                const snippet = content.length > 110 ? `${content.slice(0, 107)}…` : content;
                showMessage(`📎 ${snippet}`, 5000);
            } else {
                showMessage(t("occ.peekEmpty"));
            }
        } catch {
            showMessage(t("occ.peekEmpty"));
        }
    }

    private async openButlerReminders(): Promise<void> {
        if (this.quickDialog) {
            this.closeQuickDialog();
        }
        const home = getBridgeSafely<HomeBridgeApi>("home");
        if (home && typeof home.openReminders === "function") {
            home.openReminders();
            return;
        }
        if (home && typeof home.openButler === "function") {
            home.openButler();
            return;
        }
        showMessage(t("occ.homeRemindersHint"));
    }

    private async syncBirthdaysFromContacts(root?: HTMLElement): Promise<{ok: boolean; count: number; reason?: string}> {
        if (this.disposed || this.disposing || !this.acceptingOperations) return {ok: false, count: 0, reason: "宿主未就绪"};
        if (this.syncBirthdaysInFlight) return this.syncBirthdaysInFlight;
        const run = (async (): Promise<{ok: boolean; count: number; reason?: string}> => {
            const contacts = getBridgeSafely<ContactsBridgeApi>("contacts");
            if (!contacts || typeof contacts.searchPeople !== "function") {
                if (this.isCurrentOccasionSurface(root)) showMessage(t("occ.syncContactsUnavailable"));
                return {ok: false, count: 0, reason: t("occ.syncContactsUnavailable")};
            }
            try {
                const people = await fetchContactsForFederation(contacts);
                if (!people.length) {
                    if (this.isCurrentOccasionSurface(root)) showMessage(t("occ.syncContactsNone"));
                    return {ok: true, count: 0, reason: t("occ.syncContactsNone")};
                }
                this.federatedContactsCache = people;
                this.federatedOccasions = this.occasionFederationEnabled ? this.getActiveFederatedOccasions(30) : [];
                const fedContactsCount = this.federatedOccasions.filter((entry) => entry.source === "contacts").length;
                if (this.isCurrentOccasionSurface(root)) {
                    showMessage(fedContactsCount > 0 ? t("occ.syncContactsDone", {n: fedContactsCount}) : t("occ.syncContactsNone"));
                    this.render(root);
                } else {
                    this.renderBackgroundUpdate();
                }
                return {ok: true, count: fedContactsCount};
            } catch (e) {
                const reason = (e as Error)?.message || "searchPeople failed";
                if (this.isCurrentOccasionSurface(root)) showMessage(reason);
                return {ok: false, count: 0, reason};
            }
        })();
        this.syncBirthdaysInFlight = run;
        try {
            return await run;
        } finally {
            if (this.syncBirthdaysInFlight === run) {
                this.syncBirthdaysInFlight = null;
            }
        }
    }

    private async createOccasionQuick(rawText: string, baseDateKey?: string): Promise<{ok: boolean; occasion?: Occasion; alreadyExisted?: boolean; reason?: string}> {
        if (this.disposed || this.disposing || !this.acceptingOperations) return {ok: false, reason: "打卡插件未就绪"};
        const todayKey = baseDateKey && isValidLocalDateInput(baseDateKey) ? baseDateKey : dateKey(currentCalendarDate());
        const draft = parseQuickOccasionInput(rawText, todayKey);
        if (!draft) return {ok: false, reason: "一句话格式无法识别"};
        const normalized = normalizeOccasion({
            ...draft,
            enabled: true,
            completedDates: [],
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
        });
        if (!normalized) return {ok: false, reason: "事项数据校验失败"};
        const existing = findMatchingQuickOccasion(this.occasionStore.occasions, normalized);
        if (existing) {
            return {ok: true, occasion: {...existing, completedDates: [...existing.completedDates]}, alreadyExisted: true};
        }
        const previous = this.occasionStore;
        this.occasionStore = upsertOccasion(previous, normalized);
        try {
            await this.persistOccasions(this.occasionStore);
        } catch {
            this.occasionStore = previous;
            return {ok: false, reason: "持久化保存失败"};
        }
        void this.mirrorSingleOccasionToBook(normalized);
        this.renderBackgroundUpdate();
        return {ok: true, occasion: normalized, alreadyExisted: false};
    }

    /**
     * T-ECO-CHECKIN：为生态插件（小驴闪卡等）提供快速将块绑定为打卡项的公开能力。
     * 防重复绑定、模型归一化、弹性同步锁避让、回写 custom-lv-checkin 初始标记。
     */
    private async createItemFromBlock(options: {
        blockId: string;
        name?: string;
        icon?: string;
        group?: string;
        target?: number;
        unit?: string;
    }): Promise<{ok: boolean; item?: CheckinItem; alreadyExisted?: boolean; reason?: string}> {
        if (this.disposed || this.disposing || !this.acceptingOperations) {
            return {ok: false, reason: "打卡插件未就绪"};
        }
        const cleanBlockId = validateAnchorBlockId(options?.blockId);
        if (!cleanBlockId) {
            return {ok: false, reason: "无效的思源块 ID"};
        }
        // 1. 防重复：若已有未归档项绑定该块，直接幂等返回
        const existing = this.store.items.find((i) => !i.archived && i.noteAnchor?.blockId === cleanBlockId);
        if (existing) {
            return {ok: true, item: this.cloneItem(existing), alreadyExisted: true};
        }
        // 2. 字段清洗
        const cleanName = (options.name || "").trim().slice(0, 60) || "笔记打卡";
        const cleanIcon = (options.icon || "").trim().slice(0, 8) || "⏱️";
        const cleanGroup = (options.group || "").trim().slice(0, 30) || "笔记打卡";
        const cleanTarget = typeof options.target === "number" && Number.isFinite(options.target) && options.target > 0 ? options.target : 1;
        const cleanUnit = (options.unit || "").trim().slice(0, 10) || "次";

        const today = dateKey(currentCalendarDate());
        const now = new Date().toISOString();
        const created = normalizeCheckinItem({
            id: makeId("item"),
            name: cleanName,
            icon: cleanIcon,
            kind: "binary",
            target: cleanTarget,
            unit: cleanUnit,
            schedule: {type: "daily"},
            group: cleanGroup,
            priority: "medium",
            createdDate: today,
            createdAt: now,
            updatedAt: now,
            noteAnchor: {
                blockId: cleanBlockId,
                appendNotes: false,
            },
        });
        if (!created) {
            return {ok: false, reason: "打卡项模型归一化失败"};
        }

        const previous = this.store;
        this.store = {...this.store, items: [...this.store.items, created]};
        try {
            await this.persist();
            this.broadcast({type: "item-created", item: created});
            this.invalidateSummary();
            this.renderBackgroundUpdate();
            // 尽力而为回写初始属性
            void writeAnchorAttr((url, payload) => this.kernelPost(url, payload), cleanBlockId, buildAnchorAttrValue(today, `已绑定打卡项「${cleanName}」`));
            return {ok: true, item: this.cloneItem(created), alreadyExisted: false};
        } catch (err) {
            if (isLvSyncLockError(err)) {
                this.broadcast({type: "item-created", item: created});
                this.invalidateSummary();
                this.renderBackgroundUpdate();
                return {ok: true, item: this.cloneItem(created), alreadyExisted: false};
            }
            this.store = previous;
            return {ok: false, reason: "数据持久化失败"};
        }
    }

    private async completeTaskHorizonTodayTask(blockId: string, title: string, _root?: HTMLElement): Promise<boolean> {
        if (!blockId || this.disposed || this.disposing) return false;
        const ok = await setTaskHorizonTaskDoneSafely(blockId, true, { callerProof: this.bridgeCallerProof });
        if (!ok) return false;
        this.taskHorizonTodayTasks = this.taskHorizonTodayTasks.filter((entry) => (entry.blockId || entry.id) !== blockId);
        if (title) showMessage(t("today.thTaskDoneToast", {title}));
        this.renderBackgroundUpdate();
        return true;
    }

    private async refreshOccasionsAndTaskHorizonBridge(): Promise<void> {
        if (this.occasionBookReconcileInFlight || this.disposed || this.disposing || !this.acceptingOperations || !this.storageReady) return;
        this.occasionBookReconcileInFlight = true;
        this.taskHorizonLastRefreshAt = Date.now();
        try {
            if (this.taskHorizonTodayMixed && isTaskHorizonAvailable()) {
                const tasks = await fetchTaskHorizonTodayTasks(8);
                if (!this.disposed && !this.disposing) {
                    const prevSig = this.taskHorizonTodayTasks.map((x) => `${x.blockId || x.id}:${x.done}`).join("|");
                    const nextSig = tasks.map((x) => `${x.blockId || x.id}:${x.done}`).join("|");
                    this.taskHorizonTodayTasks = tasks;
                    if (prevSig !== nextSig) this.renderBackgroundUpdate();
                }
            } else if (!this.taskHorizonTodayMixed && this.taskHorizonTodayTasks.length) {
                this.taskHorizonTodayTasks = [];
                this.renderBackgroundUpdate();
            }
            if (this.occasionFederationEnabled) {
                const contacts = await fetchContactsForFederation(getBridgeSafely<ContactsBridgeApi>("contacts"));
                if (!this.disposed && !this.disposing) {
                    this.federatedContactsCache = contacts;
                    const nextFed = this.getActiveFederatedOccasions(30);
                    const prevFedSig = this.federatedOccasions.map((x) => `${x.id}:${x.occurrenceDate}:${x.greeted}`).join("|");
                    const nextFedSig = nextFed.map((x) => `${x.id}:${x.occurrenceDate}:${x.greeted}`).join("|");
                    this.federatedOccasions = nextFed;
                    if (prevFedSig !== nextFedSig) this.renderBackgroundUpdate();
                }
            }
            if (this.occasionBookMirrorActive() || this.occasionStore.occasions.some((o) => Boolean(o.blockId))) {
                const todayKey = dateKey(currentCalendarDate());
                const reconciled = await reconcileOccasionsFromSiyuanBlocks(this.kernelPost.bind(this), this.occasionStore.occasions, todayKey);
                if (reconciled.missingBlockOccasionIds.length > 0 && !this.disposed && !this.disposing) {
                    const missingSet = new Set(reconciled.missingBlockOccasionIds);
                    const previous = this.occasionStore;
                    this.occasionStore = {
                        ...previous,
                        occasions: previous.occasions.map((occ) => missingSet.has(occ.id) ? {...occ, blockId: undefined} : occ),
                    };
                    await this.persistOccasions(this.occasionStore).catch(() => { this.occasionStore = previous; });
                }
                for (const pair of reconciled.completedPairs) {
                    if (this.disposed || this.disposing) break;
                    await this.enqueueMutation(() => this.setOccasionCompleted(pair.id, pair.occurrenceDate, true));
                }
                if (this.occasionBookMirrorActive()) {
                    for (const stale of reconciled.staleCycleItems) {
                        if (this.disposed || this.disposing) break;
                        await this.mirrorSingleOccasionToBook(stale);
                    }
                }
            }
        } catch {
            // 旁路对账异常安全静默
        } finally {
            this.occasionBookReconcileInFlight = false;
        }
    }

    private async syncOccasionCompletionToLifelog(item: Occasion, occurrenceDate: string, completed: boolean): Promise<void> {
        if (!this.lifelogJournal.enabled || this.disposed || this.disposing || !this.acceptingOperations) return;
        const lifelogKey = `${item.id}:${occurrenceDate}`;
        if (!completed) {
            const createdBlockId = this.recentOccasionLifelogBlocks.get(lifelogKey);
            if (!createdBlockId) return;
            this.recentOccasionLifelogBlocks.delete(lifelogKey);
            try {
                const existsRes = await this.kernelPost("/api/block/getBlockInfo", {id: createdBlockId}).catch(() => undefined);
                if (existsRes?.code === 0) {
                    await this.kernelPost("/api/block/deleteBlock", {id: createdBlockId}).catch(() => undefined);
                }
            } catch {
                // T-2003 软关联兜底：若用户已编辑或删除日记块，仅解绑不报错
            }
            return;
        }
        this.lifelogQueue = this.lifelogQueue.then(async () => {
            if (this.disposed || this.disposing) return;
            try {
                const target = await this.resolveJournalTarget(this.journalIntegrationPref, true, occurrenceDate);
                if (!target.docId) return;
                const existingSql = await this.kernelPost("/api/query/sql", {
                    stmt: `SELECT b.id FROM attributes a JOIN blocks b ON a.block_id = b.id WHERE b.root_id = '${target.docId.replace(/'/g, "''")}' AND a.name = 'custom-lv-event-id' AND a.value = '${lifelogKey.replace(/'/g, "''")}' LIMIT 1`,
                }).catch(() => undefined) as {code?: number; data?: Array<{id?: string}>} | undefined;
                if (existingSql?.code === 0 && Array.isArray(existingSql.data) && existingSql.data[0]?.id) {
                    this.recentOccasionLifelogBlocks.set(lifelogKey, String(existingSql.data[0].id));
                    return;
                }
                const timeStr = formatTimeOnly(new Date().toISOString());
                const milestone = nextOccasionMilestones(item, occurrenceDate, 1)[0];
                const milestoneNote = milestone && milestone.daysUntil === 0 ? describeOccasionMilestone(item, milestone) : "";
                const refId = item.contextBlockId || item.blockId;
                const refSuffix = refId ? ` ((${refId} '📎'))` : "";
                const detailNote = [milestoneNote, item.note ? item.note.replace(/[\r\n]+/g, " ").trim() : ""].filter(Boolean).join(" · ") || "完成事项";
                const line = formatLifelogEntry({
                    timeStr,
                    itemName: `🎯 ${item.name}`,
                    note: `${detailNote}${refSuffix}`,
                });
                const header = this.lifelogJournal.sectionHeader?.trim();
                const {createdBlockId} = await this.appendUnderMarkdownSection(target.docId, header, `${line}\n`);
                if (createdBlockId) {
                    this.recentOccasionLifelogBlocks.set(lifelogKey, String(createdBlockId));
                    const unifiedAttrs = buildXiaolvLifeLogAttrs({
                        time: timeStr,
                        date: occurrenceDate,
                        type: `节点-${item.name}`,
                        body: detailNote,
                        source: "siyuan-checkin",
                        module: "occasions",
                        eventId: lifelogKey,
                        target: item.id,
                    });
                    void this.kernelPost("/api/attr/setBlockAttrs", {
                        id: String(createdBlockId),
                        attrs: unifiedAttrs,
                    }).catch(() => undefined);
                }
            } catch {
                // 旁路写入安全降级
            }
        }).catch(() => undefined);
    }

    private focusTodaySearch(selection?: number, root?: HTMLElement, selectionEnd?: number, direction?: "forward" | "backward" | "none") {
        focusTodaySearchFor(this as unknown as PluginOpsHost, selection, root, selectionEnd, direction);
    }

    private applyViewPreferences(preferences: CheckinViewPreferences) {
        this.rememberInitialSurfacePreferences(preferences);
        this.todayGroupMode = preferences.groupMode;
        this.todaySortMode = preferences.sortMode;
        this.defaultOpenMode = preferences.defaultOpenMode;
        this.quickEntryNlp = preferences.quickEntryNlp;
        this.quickEntryCancelled.clear();
        this.completedCollapsed = preferences.completedCollapsed;
        this.appearance = preferences.appearance;
        this.dialogSizeMode = preferences.dialogSizeMode;
        this.dialogScale = preferences.dialogScale;
        this.palette = preferences.palette;
        this.heatmapTheme = preferences.heatmapTheme;
        this.avatar = preferences.avatar;
        this.avatarImage = preferences.avatarImage;
        this.dialogFixedSize = {...preferences.dialogFixedSize};
        this.reducedMotion = preferences.reducedMotion;
        this.hapticFeedback = preferences.hapticFeedback;
        this.focusTimerProvider = preferences.focusTimerProvider;
        this.reminderQuietHours = normalizeReminderQuietHours(preferences.reminderQuietHours);
        this.dailyReminder = {...preferences.dailyReminder};
        this.occasionRemindOnce = preferences.occasionRemindOnce;
        this.occasionBookMirror = preferences.occasionBookMirror;
        this.taskHorizonTodayMixed = preferences.taskHorizonTodayMixed;
        this.occasionFederationEnabled = preferences.occasionFederationEnabled;
        this.streakFreezePeriods = preferences.streakFreezePeriods || [];
        this.firstSuccessState = normalizeFirstSuccessState(preferences.firstSuccess);
        this.savedViews = preferences.savedViews;
        this.weeklyReviewDrafts = normalizeWeeklyReviewDrafts(preferences.weeklyReviewDrafts);
        this.activeSavedViewId = undefined;
        this.todayQuery = preferences.todayQuery;
        this.pendingOnly = preferences.pendingOnly;
        this.collapsedTodayGroups = new Set(preferences.collapsedGroups);
        this.reviewFoldSections = new Set(preferences.reviewFold);
        this.reviewFoldTouched = preferences.reviewFoldTouched;
        this.insightsItemId = preferences.lastInsightsItemId;
        this.weekStripVisible = preferences.showWeekStrip;
        this.lastExportAt = preferences.lastExportAt;
        this.reportSections = {...preferences.reportSections};
        this.reportSource = preferences.reportSource;
        this.diaryReport = {...preferences.diaryReport};
        this.lifelogJournal = {...preferences.lifelogJournal};
        this.summaryResident = {...preferences.summaryResident};
        this.sireaderIntegration = {...preferences.sireaderIntegration, enabled: preferences.sireaderIntegration.enabled && this.hasMinuteTarget(preferences.sireaderIntegration.itemId)};
        this.siplayerIntegration = {...preferences.siplayerIntegration, enabled: preferences.siplayerIntegration.enabled && this.hasMinuteTarget(preferences.siplayerIntegration.itemId)};
        const healthPreference = preferences.healthInbox;
        const healthUnitsReady = (!healthPreference.stepsItemId || this.hasHealthTarget(healthPreference.stepsItemId, "steps"))
            && (!healthPreference.weightItemId || this.hasHealthTarget(healthPreference.weightItemId, "weight"));
        this.healthInbox = {...healthPreference, enabled: healthPreference.enabled && healthUnitsReady};
        this.noteQuery = {...preferences.noteQuery, enabled: preferences.noteQuery.enabled && Boolean(getActiveItemById(this.store, preferences.noteQuery.itemId))};
        const resolvedWereadKey = resolveWereadApiKey(preferences.wereadIntegration.apiKey, this);
        const hasWereadKey = Boolean(resolvedWereadKey || preferences.wereadIntegration.hasApiKey);
        this.wereadIntegration = {
            ...preferences.wereadIntegration,
            apiKey: resolvedWereadKey,
            ...(hasWereadKey ? {hasApiKey: true} : {}),
            enabled: preferences.wereadIntegration.enabled && this.hasMinuteTarget(preferences.wereadIntegration.itemId) && (Boolean(resolvedWereadKey) || hasWereadKey),
        };
        const yeguifTargetsReady = this.store.items.some((item) => !item.archived && this.hasMinuteTarget(item.id));
        this.yeguifIntegration = {...preferences.yeguifIntegration, enabled: preferences.yeguifIntegration.enabled && Boolean(yeguifTargetsReady)};
        this.yeguifPendingBlockIds = [...(preferences.yeguifPendingBlockIds || [])];
        this.recentTemplates = [...preferences.recentTemplates];
        /* T-1684：偏好重载或失败回滚时自增外部代际，阻断前序未完成摄取的写回。 */
        this.sireaderGeneration += 1;
        this.siplayerGeneration += 1;
        this.healthGeneration += 1;
        this.noteQueryGeneration += 1;
        this.wereadGeneration += 1;
        this.yeguifGeneration += 1;
        this.resetSireaderTracker();
        this.resetSiplayerTracker();
        /* T-1659：同步更新 6 大来源调度矩阵的代际与启用态 */
        this.sourceStates.health = {...advanceSourceGeneration(this.sourceStates.health), enabled: this.healthInbox.enabled};
        this.sourceStates.notequery = {...advanceSourceGeneration(this.sourceStates.notequery), enabled: this.noteQuery.enabled};
        this.sourceStates.weread = {...advanceSourceGeneration(this.sourceStates.weread), enabled: this.wereadIntegration.enabled};
        this.sourceStates.yeguif = {...advanceSourceGeneration(this.sourceStates.yeguif), enabled: this.yeguifIntegration.enabled};
        this.sourceStates.sireader = {...advanceSourceGeneration(this.sourceStates.sireader), enabled: this.sireaderIntegration.enabled};
        this.sourceStates.siplayer = {...advanceSourceGeneration(this.sourceStates.siplayer), enabled: this.siplayerIntegration.enabled};
        this.pluginLanguageSetting = preferences.pluginLanguage;
        this.syncPluginLanguage();
        this.clearJournalTargetCache();
    }

    private isLowEndDevice(): boolean {
        if (typeof navigator === "undefined") return false;
        const mem = (navigator as Navigator & {deviceMemory?: number}).deviceMemory;
        return typeof mem === "number" && mem <= 4;
    }

    /* T-1346：解析语言设置并应用；仅在实际变化时切换，避免无谓的全量重渲染。 */
    private syncPluginLanguage(): void {
        const hostLang = (window as {siyuan?: {config?: {lang?: string}}}).siyuan?.config?.lang;
        const resolved = this.pluginLanguageSetting === "follow"
            ? (typeof hostLang === "string" && hostLang.toLowerCase().startsWith("en") ? "en-US" : "zh-CN")
            : this.pluginLanguageSetting;
        if (resolved === this.lastResolvedPluginLanguage) return;
        this.lastResolvedPluginLanguage = resolved;
        setPluginLanguage(resolved);
    }

    /* T-1349：模板套用后更新「最近使用」并随界面偏好持久化。 */
    recordRecentTemplateUse(name: string): void {
        this.applyPreference(() => {
            this.recentTemplates = recordRecentTemplate(this.recentTemplates, name);
        });
    }

    /* 手机端打卡成功的短触感（Mobile Spec v1 统一走 lvLaunchpad.haptic(10)）。 */
    pulseHaptic(): void {
        lvLaunchpad.haptic(10);
    }

    /* T-1878：打卡完成徽脉冲动——同一个数据条数递增的轻量确认，不依赖主题/颜色。
       优先使用 Web Animations API；减少动效或宿主不支持时静默降级为零动画。 */
    pulseCard(root: HTMLElement, itemId: string): void {
        if (this.reducedMotion) return;
        if (typeof root.querySelector !== "function") return;
        if (typeof CSS === "undefined" || typeof CSS.escape !== "function") return;
        const card = root.querySelector<HTMLElement>(`.lc-checkin__item[data-item-id="${CSS.escape(itemId)}"]`);
        if (!card) return;
        card.classList?.add?.("lc-tile-celebrate");
        setTimeout(() => card.classList?.remove?.("lc-tile-celebrate"), 450);
        if (typeof card.animate !== "function") return;
        try {
            card.animate([
                {transform: "scale(1)"},
                {transform: "scale(0.985)"},
                {transform: "scale(1.008)"},
                {transform: "scale(1)"},
            ], {duration: 260, easing: "cubic-bezier(0.22, 1.2, 0.36, 1)"});
        } catch { /* 部分宿主裁掉 WAAPI，降级为无动画 */ }
    }

    private async saveAvatarImage(avatarImage: string | undefined): Promise<void> {
        if (this.disposed || this.disposing || !this.storageReady) throw new Error("avatar-storage-unavailable");
        await this.persistViewPreferences({avatarImage});
        if (this.disposed || this.disposing) return;
        this.avatarImage = avatarImage;
        this.render();
    }

    /** T-1620（D-313）：B 类即时偏好的统一收口——内存先行改值；持久化失败时用
        改值前的完整偏好快照经 applyViewPreferences 原路恢复（含语言同步钩子）、
        重绘并提示，界面值与持久值不再静默分叉。快照仅服务失败路径，成功零额外开销。 */
    private applyPreference(mutate: () => void, success?: () => void): void;
    private applyPreference(mutate: () => void, success: (() => void) | undefined, failure: (() => void) | undefined): void;
    private applyPreference(mutate: () => void, success?: () => void, failure?: () => void): void {
        const snapshot = this.collectViewPreferences();
        mutate();
        this.preferencesGeneration += 1;
        const mutationGen = this.preferencesGeneration;
        this.pendingPreferenceMergeBase = snapshot;
        void this.persistViewPreferences().then(() => { success?.(); }).catch(() => {
            if (this.disposed || this.disposing) return;
            if (this.preferencesGeneration === mutationGen) {
                this.applyViewPreferences(snapshot);
            }
            this.currentStreaks = this.computeStreaks();
            /* Keep a field-specific failure message when supplied; otherwise
               every preference still gets the generic visible error toast. */
            if (failure) failure();
            else showMessage(t("msg.prefSaveFail"));
            this.render();
        });
    }

    /** Render bindings use the same snapshot/rollback path as settings controls. */
    public applyPreferenceMutation(mutate: () => void, failure?: () => void): void {
        this.applyPreference(mutate, undefined, failure);
    }

    private collectViewPreferences(avatarOverride?: {avatarImage: string | undefined}): CheckinViewPreferences {
        return {
            groupMode: this.todayGroupMode,
            sortMode: this.todaySortMode,
            completedCollapsed: this.completedCollapsed,
            collapsedGroups: [...this.collapsedTodayGroups].slice(0, 200),
            reviewFold: [...this.reviewFoldSections],
            reviewFoldTouched: this.reviewFoldTouched,
            weeklyReviewDrafts: this.weeklyReviewDrafts,
            lastInsightsItemId: this.insightsItemId,
            appearance: this.appearance,
            reducedMotion: this.reducedMotion,
            hapticFeedback: this.hapticFeedback,
            focusTimerProvider: this.focusTimerProvider,
            todayQuery: this.todayQuery,
            pendingOnly: this.pendingOnly,
            showWeekStrip: this.weekStripVisible,
            lastExportAt: this.lastExportAt,
            dialogSizeMode: this.dialogSizeMode,
            dialogScale: this.dialogScale,
            palette: this.palette,
            heatmapTheme: this.heatmapTheme,
            avatar: this.avatar,
            avatarImage: avatarOverride ? avatarOverride.avatarImage : this.avatarImage,
            dialogFixedSize: {...this.dialogFixedSize},
            dialogRect: this.dialogRect ? {...this.dialogRect} : undefined,
            dialogOffset: this.dialogOffset ? {...this.dialogOffset} : undefined,
            reportSections: {...this.reportSections},
            reportSource: this.reportSource,
            dailyReminder: {...this.dailyReminder},
            occasionRemindOnce: this.occasionRemindOnce,
            occasionBookMirror: this.occasionBookMirrorActive(),
            taskHorizonTodayMixed: this.taskHorizonTodayMixed,
            occasionFederationEnabled: this.occasionFederationEnabled,
            streakFreezePeriods: [...(this.streakFreezePeriods || [])],
            diaryReport: {...this.diaryReport},
            lifelogJournal: {...this.lifelogJournal},
            summaryResident: {...this.summaryResident},
            sireaderIntegration: {...this.sireaderIntegration},
            siplayerIntegration: {...this.siplayerIntegration},
            healthInbox: {...this.healthInbox},
            noteQuery: {...this.noteQuery},
            wereadIntegration: {...this.wereadIntegration},
            yeguifIntegration: {...this.yeguifIntegration},
            yeguifPendingBlockIds: [...this.yeguifPendingBlockIds],
            reminderQuietHours: this.reminderQuietHours,
            firstSuccess: this.firstSuccessState,
            savedViews: this.savedViews,
            pluginLanguage: this.pluginLanguageSetting,
            defaultOpenMode: this.defaultOpenMode,
            quickEntryNlp: this.quickEntryNlp,
            recentTemplates: [...this.recentTemplates],
        };
    }

    private async migrateLegacyWereadSecret(legacyKey: string): Promise<void> {
        const trimmed = legacyKey.trim();
        if (!trimmed || this.disposed || this.disposing) return;
        const outcome = await saveWereadSecretToHost(trimmed);
        if (!outcome.ok || this.disposed || this.disposing) return;
        if (this.wereadIntegration.apiKey === trimmed) {
            this.wereadIntegration = {...this.wereadIntegration, apiKey: trimmed, hasApiKey: true};
        }
        await this.persistViewPreferences().catch(() => undefined);
    }

    private persistViewPreferences(avatarOverride?: {avatarImage: string | undefined}): Promise<void> {
        if (this.disposed || !this.storageReady) return Promise.resolve();
        const preferences = this.collectViewPreferences(avatarOverride);
        const targetGen = this.preferencesGeneration;
        const basePreferences = this.pendingPreferenceMergeBase ?? this.lastPersistedPreferences;
        this.pendingPreferenceMergeBase = undefined;
        /* D-315：偏好桶明确采用后写者胜（字段级代际三路合并）；仍通过锁串行化整桶写，避免两个 saveData 同时进行。 */
        const write = this.auxiliarySaveQueue.catch(() => undefined).then(() => this.withStorageLock(async () => {
            const rawRemote = await safeWithSyncRetry(() => this.loadData(VIEW_PREFERENCES_NAME)).catch(() => undefined);
            const remotePreferences = rawRemote && typeof rawRemote === "object"
                ? normalizeViewPreferences(rawRemote)
                : undefined;
            const mergedPreferences = remotePreferences
                ? mergeViewPreferencesThreeWay(basePreferences, preferences, remotePreferences)
                : preferences;
            const sanitizedPreferences = stripWereadSecretFromPreferences(preferences);
            if (remotePreferences) {
                const mergedSanitized = stripWereadSecretFromPreferences(mergedPreferences);
                for (const key of Object.keys(sanitizedPreferences)) {
                    delete (sanitizedPreferences as unknown as Record<string, unknown>)[key];
                }
                Object.assign(sanitizedPreferences, mergedSanitized);
            }
            await this.saveData(VIEW_PREFERENCES_NAME, sanitizedPreferences);
            this.lastPersistedPreferences = normalizeViewPreferences(mergedPreferences);
            if (!this.disposed && !this.disposing && targetGen === this.preferencesGeneration && remotePreferences) {
                this.applyViewPreferences(mergedPreferences);
            }
        }));
        this.auxiliarySaveQueue = write.catch((error) => {
            showMessage(t("msg.prefPersistFail", {error: safeUserErrorDetail(error)}));
        });
        return write.then(() => { this.rememberInitialSurfacePreferences(preferences); this.scheduleVaultBackup(); });
    }

    private rememberInitialSurfacePreferences(preferences: CheckinViewPreferences): void {
        this.initialSurfacePreferences = {
            reviewFold: [...preferences.reviewFold], reviewFoldTouched: preferences.reviewFoldTouched,
            lastInsightsItemId: preferences.lastInsightsItemId,
        };
    }

    private async persistAuditBestEffort(mergeRemote = true): Promise<void> {
        if (this.disposed && !this.disposing) return;
        if (!options?.internalTier2) await this.ensureTier2Loaded();
        if (this.auditFlushTimer !== undefined) {
            // 立即写覆盖排队中的合并写，避免同一内容写两次。
            window.clearTimeout(this.auditFlushTimer);
            this.auditFlushTimer = undefined;
        }
        try {
            await this.withStorageLock(async () => {
                if (mergeRemote) {
                    const stored = await this.loadData(AUDIT_STORAGE_NAME);
                    this.auditEntries = mergeStoreAudits(this.auditEntries, normalizeStoreAudit(stored));
                }
                await this.saveData(AUDIT_STORAGE_NAME, this.auditEntries);
            });
        } catch {
            // Audit diagnostics must never interrupt or roll back the user operation they describe.
        }
    }

    /** 用户主动清空审计是显式删除边界：锁内写入，失败恢复内存并保留可重试记录。 */
    private async clearAuditEntries(): Promise<void> {
        await this.ensureTier2Loaded();
        if (this.auditFlushTimer !== undefined) {
            window.clearTimeout(this.auditFlushTimer);
            this.auditFlushTimer = undefined;
        }
        const previous = this.auditEntries;
        const cleared = this.auditEntries;
        this.auditEntries = [];
        try {
            await this.withStorageLock(() => this.saveData(AUDIT_STORAGE_NAME, []));
            this.render();
        } catch {
            this.auditEntries = this.auditEntries === cleared ? previous : mergeStoreAudits(previous, this.auditEntries);
            showMessage(t("set.auditClearFail"));
            this.render();
        }
    }

    /** 旁路诊断的合并写入：一个合并窗口内的多次审计追加只落一次盘（T-1246）。 */
    private scheduleAuditPersist(): void {
        if (this.disposed || this.disposing) { void this.persistAuditBestEffort(); return; }
        if (this.auditFlushTimer !== undefined) return;
        this.auditFlushTimer = window.setTimeout(() => {
            this.auditFlushTimer = undefined;
            void this.persistAuditBestEffort();
        }, AUDIT_COALESCE_MS);
    }

    /** 拆除前把挂起的审计写落盘，纳入 onunload 的等待集合；未排空时不重试，交给下一次变更。 */
    private flushPendingAuditPersist(): Promise<void> {
        if (this.auditFlushTimer === undefined) return Promise.resolve();
        window.clearTimeout(this.auditFlushTimer);
        this.auditFlushTimer = undefined;
        return this.persistAuditBestEffort();
    }

    /** 无锁变更原语：供已持有 STORAGE_LOCK_NAME 排他锁的复合事务内部调用，避免非重入 navigator.locks 嵌套自死锁。 */
    private enqueueMutationUnlocked<T>(operation: () => Promise<T>, options?: {forceReconcile?: boolean; silentReconcileFailure?: boolean}): Promise<T> {
        if (!this.acceptingOperations) return Promise.resolve(undefined as T);
        return this.runMutationUnlocked(operation, options);
    }

    private async runMutationUnlocked<T>(operation: () => Promise<T>, options?: {forceReconcile?: boolean; silentReconcileFailure?: boolean}): Promise<T> {
        let refreshed = false;
        /* Every write mutation reconciles under the storage lock; skipping a read can let an interleaved window overwrite a peer event. */
        if (this.initializationState === "ready" && this.storageReady) {
            try {
                const stored = await (typeof safeWithSyncRetry === "function" ? safeWithSyncRetry(() => this.loadData(STORAGE_NAME)) : this.loadData(STORAGE_NAME));
                const reconciliation = reconcileNormalizedStoreSnapshots(this.lastPersistedStore, this.store, normalizeStore(stored));
                const {remote, merged: latest, conflict} = reconciliation;
                const hasLocalChanges = !areNormalizedStoresEqual(this.lastPersistedStore, this.store);
                if (conflict.conflicted && hasLocalChanges) {
                    this.auditEntries = appendStoreAudit(this.auditEntries, {type: "conflict", at: new Date().toISOString(), details: {items: conflict.changedItemIds.length, events: conflict.changedEventIds.length}});
                    this.recordDiagnostic("version-conflict", `${conflict.changedItemIds.length} items / ${conflict.changedEventIds.length} events`);
                    this.scheduleAuditPersist();
                }
                refreshed = reconciliation.localChanged;
                this.store = latest;
                this.lastPersistedStore = this.cloneStore(remote);
                if (refreshed || conflict.conflicted) this.showSyncNotice();
                if (reconciliation.remoteNeedsWrite) {
                    await this.persist();
                }
                const remoteOccasions = normalizeOccasionStore(await (typeof safeWithSyncRetry === "function" ? safeWithSyncRetry(() => this.loadData(OCCASIONS_STORAGE_NAME)) : this.loadData(OCCASIONS_STORAGE_NAME)));
                const reconciledOccasions = mergeOccasionCompletions(this.occasionStore, remoteOccasions);
                if (JSON.stringify(reconciledOccasions) !== JSON.stringify(this.occasionStore)) this.occasionStore = reconciledOccasions;
            } catch (error) {
                if (!this.disposing && options?.silentReconcileFailure !== true) showMessage(t("msg.refreshFail", {error: safeUserErrorDetail(error)}));
                this.recordDiagnostic("load-failed", safeUserErrorDetail(error));
                return undefined as T;
            }
        }
        try {
            return await operation();
        } finally {
            if (refreshed && !this.disposed && !this.disposing) {
                this.invalidateSummary();
                this.renderBackgroundUpdate(options?.forceReconcile === true);
                this.broadcast({type: "analytics-updated", analyticsAsOf: dateKey(new Date())});
            }
        }
    }

    private enqueueMutation<T>(operation: () => Promise<T>, options?: {forceReconcile?: boolean; silentReconcileFailure?: boolean}): Promise<T> {
        if (!this.acceptingOperations) return Promise.resolve(undefined as T);
        const execute = () => this.withStorageLock(() => this.runMutationUnlocked(operation, options));
        const run = this.mutationQueue.then(execute, execute);
        this.mutationQueue = run.then(() => undefined, () => undefined);
        return run;
    }

    /** ?????????/?????????????????????????? */
    private reconcileStore(options?: {force?: boolean}): Promise<void> {
        if (!this.acceptingOperations || this.initializationState !== "ready" || !this.storageReady) return Promise.resolve();
        if (options?.force !== true) return this.enqueueMutation(async () => undefined);
        if (this.forcedReconcileTail) return this.forcedReconcileTail;
        const tail = this.enqueueMutation(async () => undefined, {forceReconcile: true, silentReconcileFailure: true})
            .then(() => undefined, (error) => {
                this.recordDiagnostic("load-failed", `forced-reconcile:${safeUserErrorDetail(error)}`);
            });
        this.forcedReconcileTail = tail;
        void tail.then(() => {
            if (this.forcedReconcileTail === tail) this.forcedReconcileTail = undefined;
        });
        return tail;
    }

    private withStorageLock<T>(operation: () => Promise<T>): Promise<T> {
        if (typeof runWithStorageLock === "function") {
            return runWithStorageLock(operation);
        }
        const run = fallbackStorageQueue.then(operation, operation);
        fallbackStorageQueue = run.then(() => undefined, () => undefined);
        return run;
    }

    /**
     * 拆除收尾补写：把门禁期内攒下的内存变更一次性写入主存储。
     * 不生成快照历史（省掉读备份+写备份两次 IO），快照由下一次正常写入补齐。
     * 锁被其它窗口占用时用 ifAvailable 避免排到队尾再被强制销毁，退化为普通排队。
     */
    private async teardownFinalFlush(): Promise<void> {
        if (!this.storageReady) return;
        const write = async () => {
            /* 收尾也必须先重读：此时内存快照可能早于另一窗口最后一次写入。
               预合并在独占锁内完成，回读校验继续兜底处理不守规矩的旁路写入。 */
            const snapshot = projectLocalStoreChanges(this.lastPersistedStore, normalizeStore(this.store));
            const verified = await persistStoreWithReconciliation(
                snapshot,
                () => this.loadData(STORAGE_NAME),
                (candidate) => this.saveData(STORAGE_NAME, candidate),
            );
            this.store = verified.store;
            this.lastPersistedStore = this.cloneStore(verified.store);
        };
        /* T-1361: acquireStorageLockIfAvailable 内部使用 { ifAvailable: true } 试探非阻塞排它锁 */
        const acquireFn = typeof acquireStorageLockIfAvailable === "function" ? acquireStorageLockIfAvailable : null;
        const acquired = acquireFn ? await acquireFn(async () => {
            await write();
            return "teardown-flushed" as const;
        }) : undefined;
        if (acquired === undefined) {
            /* T-1361：锁竞争信号——另一窗口持有写锁，本次收尾补写退化为普通排队。 */
            this.recordDiagnostic("lock-contended", "teardown final flush deferred");
            await this.withStorageLock(write);
        }
    }

    private showSyncNotice() {
        showSyncNoticeFor(this as unknown as PluginOpsHost);
    }

    private settleReady(ready: boolean) {
        settleReadyFor(this as unknown as PluginOpsHost, ready);
    }

    private resetReadyPromise(): void {
        this.tier2Ready = false;
        this.tier2LoadingPromise = undefined;
        this.cancelTier2Schedule();
        this.readyPromise = new Promise<boolean>((resolve) => {
            this.readyResolver = resolve;
        });
    }

    /** 初始化失败页的显式恢复入口：重用同一插件实例，避免重复注册宿主监听。 */
    private async retryInitialization(): Promise<void>;
    private async retryInitialization(originRoot?: HTMLElement): Promise<void>;
    private async retryInitialization(originRoot?: HTMLElement): Promise<void> {
        if (this.disposed || this.disposing || this.initializationState === "ready") return;
        if (this.initializationRetryPromise) return this.initializationRetryPromise;
        this.initializationState = "loading";
        this.storageReady = false;
        this.resetReadyPromise();
        this.render();
        let attempt: Promise<void>;
        attempt = this.onLayoutReady().then(() => {
            if (this.initializationState === "ready") {
                showMessage(t("init.retrySuccess"));
            }
        }).finally(() => {
            if (this.initializationRetryPromise === attempt) this.initializationRetryPromise = undefined;
            if (this.initializationState === "failed" && originRoot?.isConnected) {
                const retryButton = originRoot.querySelector<HTMLButtonElement>("[data-action=\"retry-init\"], [data-action=\"retry-initialization\"]");
                retryButton?.focus();
            }
        });
        this.initializationRetryPromise = attempt;
        return attempt;
    }

    private copyInitDiagnostics(): void {
        const payload = JSON.stringify({
            state: this.initializationState,
            lastInitError: this.lastInitError,
            diagnostics: this.diagnostics,
            time: new Date().toISOString(),
        }, null, 2);
        if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
            void navigator.clipboard.writeText(payload).then(() => {
                showMessage(t("init.diagnosticsCopied"));
            }, () => {
                showMessage(t("init.diagnosticsCopied") + "（复制失败：剪贴板权限被拒绝，可改用导出文件）", 5000, "error");
            });
        } else {
            showMessage(t("msg.clipboardFail"), 5000, "error");
        }
    }

    private invalidateSummary() {
        this.cancelReviewSummary();
        this.summaryRefreshing = false;
        this.summaryError = undefined;
        this.summaryErrorScope = undefined;
        invalidateSummaryFor(this as unknown as PluginOpsHost);
    }

    private refreshDateBoundary() {
        if (this.disposed || this.disposing) return;
        const now = new Date();
        const nextDateKey = dateKey(now);
        if (nextDateKey !== this.currentDateKey) {
            const [previousYear, previousMonth] = this.currentDateKey.split("-").map(Number);
            this.currentDateKey = nextDateKey;
            const roots = this.roots();
            if (roots.length) {
                for (const root of roots) {
                    const review = this.reviewStateForRoot(root);
                    const historyWasCurrent = review.historyMonth.getFullYear() === previousYear && review.historyMonth.getMonth() === previousMonth - 1;
                    this.setReviewStateForRoot(root, {
                        historyPage: 0,
                        reviewProjectPage: 0,
                        ...(historyWasCurrent ? {
                            historyMonth: new Date(now.getFullYear(), now.getMonth(), 1),
                            selectedHistoryDate: nextDateKey,
                        } : {}),
                    });
                }
            } else {
                const historyWasCurrent = this.historyMonth.getFullYear() === previousYear && this.historyMonth.getMonth() === previousMonth - 1;
                this.historyPage = 0;
                this.reviewProjectPage = 0;
                if (historyWasCurrent) {
                    this.historyMonth = new Date(now.getFullYear(), now.getMonth(), 1);
                    this.selectedHistoryDate = nextDateKey;
                }
            }
            this.summaryText = undefined;
            this.suggestionWorkflow = undefined;
            this.summaryRefreshing = false;
            this.summaryRequestId += 1;
            /* T-1916：跨午夜排雷——清理跨日失效的回执、待处理临时项与旧日日记段落映射，防止长驻进程内存泄漏或误撤销隔夜日记 */
            this.recentRecord = undefined;
            if (this.recentRecordTimer !== undefined) {
                window.clearTimeout(this.recentRecordTimer);
                this.recentRecordTimer = undefined;
            }
            this.recentLifelogBlocks.clear();
            this.clearJournalTargetCache();
            this.summaryResidentWritten.clear();
            this.pendingLocalItemId = undefined;
            this.pendingLocalItemDate = undefined;
            this.renderBackgroundUpdate();
        }
        this.scheduleMidnightRefresh();
    }

    private showReminderCenter(root: HTMLElement): void {
        const review = this.reviewStateForRoot(root);
        this.setReviewStateForRoot(root, {reviewWorkspace: "analysis", reviewFoldSections: new Set([...review.reviewFoldSections, "reminders"])});
        this.showReview(root);
    }

    private async maybeSendDailyReminder(trigger: "launch" | "slot" = "launch") {
        await this.ensureTier2Loaded();
        await maybeSendDailyReminderFor(this as unknown as ReminderDeliveryHost, trigger);
    }

    private scheduleMidnightRefresh() {
        if (this.disposed || this.disposing) return;
        if (this.midnightTimer !== undefined) {
            window.clearTimeout(this.midnightTimer);
        }
        const now = new Date();
        const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 1);
        this.midnightTimer = window.setTimeout(() => this.refreshDateBoundary(), Math.max(1, nextMidnight.getTime() - now.getTime()));
    }

    /** T-1659：获取 6 大外部来源调度矩阵可解释性状态（供诊断与测试）。 */
    public getSourceSchedulerSummary(): SourceSchedulerSummaryItem[] {
        const now = Date.now();
        const isVisible = typeof document === "undefined" || !document.hidden;
        return buildSourceSchedulerSummary(this.sourceStates, this.sourceConfigs, now, isVisible);
    }

    /** T-1664：获取异步资源与生命周期泄漏审计快照。 */
    public auditAsyncLifecycleLeaks(): ReturnType<AsyncLifecycleManager["auditResourceLeaks"]> {
        return this.asyncLifecycle.auditResourceLeaks();
    }
}

type CheckinQuickActionTarget = "desktop" | "sidebar" | "mobile";

interface SpeedSwitchPluginLike {
    name?: string;
    registerQuickAction: (options: {
        id: string;
        label: string;
        icon?: string;
        value?: string;
        targets?: CheckinQuickActionTarget[];
        handler: (value: string) => void | Promise<void>;
    }) => (() => void) | void;
}

interface CheckinQuickActionOptions {
    id: string;
    label: string;
    icon?: string;
    value?: string;
    targets?: CheckinQuickActionTarget[];
    handler: (value: string) => void | Promise<void>;
}
