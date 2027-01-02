/* T-W3-01: bindSettings extracted from src/index.ts (main entry) into settings-view.chunk.js.
   The function receives the plugin instance as host so the lazy chunk owns the 2.4K-line settings
   binding logic while the main entry only delegates. */
import { isImeComposing } from "./core/lv-ime";
import { safeCopyText } from "./core/lv-window-bus";
import {t} from "../i18n";
import {openConfirmDialog, showMessage} from "./notice";
import {importObsidianHabitsInto} from "../plugin-ops";
import {JOURNAL_BUILTIN_TEMPLATES, parseCustomJournalTemplatesText, serializeCustomJournalTemplatesText} from "../features/journal-templates";
import {bindProjectChoices} from "./project-choice";
import {clearAnchorResolveCache} from "./block-renderer";
import {planImportConflicts, revalidateImportConflictDecisions, type ImportConflictDecision} from "../features/import-conflicts";
import type {SandboxSource} from "../features/source-sandbox";
import {sanitizeDiagnosticDetail, summarizeDiagnosticsPreview, serializeDiagnostics} from "../features/diagnostics";
import {SORT_LABELS} from "../ui/labels";
import type {CheckinItemSortMode, UserTemplate} from "../types";
import {isPluginDictionaryLoaded, loadPluginLanguage} from "../i18n";
import {normalizeReminderQuietHours, normalizeDailyReminderSlots} from "../features/reminder-preferences";
import {syncPriorityReminderAnnouncementFor, unmuteDailyReminderTodayFor, REMINDER_DELIVERY_STORAGE_NAME, refreshReminderDeliveryStateFor} from "./reminder-delivery";
import type {ReminderDeliveryHost} from "./reminder-delivery";
import {inspectDockTomatoProvider, serializeDockTomatoCompletionIssues} from "../dock-tomato";
import {detectSiplayerController} from "../features/siplayer-adapter";
import {bindingTargetLabel, collectNoteBindings, groupBindingTargets, mergeBindingHealth} from "../features/note-bindings";
import type {JournalIntegration} from "../features/journal-templates";
import {formatHistoryDate, escapeHtml, normalizeCustomIconLibrary} from "../shared";
import {IMPORT_SECURITY_LIMITS, readImportedText} from "../import-sanitize";
import {planSourceDisconnect} from "../features/privacy-scope";
import {getActiveItemById, parseStoreSnapshotHistoryExport, appendStoreAudit, mergeStoreAudits, normalizeStoreAudit, normalizeStore} from "../model";
import type {HealthInboxMetric} from "../features/health-inbox";
import {normalizeHealthInboxPreference} from "../features/health-inbox";
import type {NoteQueryPreference} from "../features/note-query";
import {normalizeNoteQueryPreference} from "../features/note-query";
import {resolveWereadApiKey, saveWereadSecretToHost, stripWereadSecretFromPreferences} from "../features/weread-secret";
import {isWereadApiKey} from "../features/adapter-constants";
import {lsNotebooks, createDocWithMd, getIDsByHPath} from "../api/kernel";
import {isHostReadOnly} from "./core/lv-host-readonly";
import {toDocumentChoiceRows} from "../features/diary-search";
import type {AnnotatedNotebookOption} from "../features/encrypted-notebook";
import {kernel38WriteBanner, annotateNotebookOptions, CHECKIN_ENCRYPTED_ACTION} from "../features/encrypted-notebook";
import {normalizeAnchorDocumentTitle} from "../features/note-anchor-picker";
import {downloadDockTomatoDiagnosticsFor, downloadSnapshotHistoryFor, downloadStoreAuditFor, downloadSuggestionAuditFor, downloadDiagnosticsFor, downloadBackupEnvelopeFor, downloadObsidianExportFor} from "../plugin-ops";
import {resetViewPreferences, resetDisplayPreferences, normalizeViewPreferences} from "../view-preferences";
import {BACKUP_STORAGE_NAME, FOCUS_DIAGNOSTICS_STORAGE_NAME, USER_TEMPLATES_NAME, CUSTOM_ICON_LIBRARY_NAME, OCCASIONS_STORAGE_NAME, REMINDER_ACTIONS_NAME, SUGGESTION_WORKFLOW_STORAGE_NAME, AUDIT_STORAGE_NAME, VIEW_PREFERENCES_NAME, STORAGE_NAME, safeUserErrorDetail as formatSafeUserErrorDetail} from "../storage/store";
import {Dialog} from "siyuan";
import {bindVisualViewportInset, lvSurfaceStack, lvNotify, lvBackup, lvSnapshotVault} from "./lv-notice-kit";
import {evaluateModalKeydown} from "../features/a11y-focus-announcer";
import {PLUGIN_VERSION} from "../version";
import {preflightJsonRecovery, summarizeJsonBackup, buildRecoveryAuditDetails, assessJsonMigration, classifyJsonRecoveryError, buildCheckinCsvTemplate, parseCheckinCsv} from "../export";
import {withPreMigrationSnapshot} from "./lv-en-wire";
import {normalizeUserTemplate, mergeUserTemplates} from "../features/templates";
import {normalizeCustomJournalTemplates, normalizeJournalIntegration, JOURNAL_DATA_NAME} from "../features/journal-templates";
import {normalizeOccasionStore} from "../occasions";
import {normalizeReminderUserActions, deserializeReminderUserActions, mergeReminderUserActions, serializeReminderUserActions} from "../reminders";
import type {ReminderUserAction} from "../reminders";
import {deserializeSuggestionWorkflow, normalizeSuggestionWorkflow, mergeSuggestionWorkflows, serializeSuggestionWorkflow} from "../features/suggestion-workflow";
import {mergeAnalysisSnapshots, AGENT_ANALYSIS_CACHE_KEY} from "../agent-suggestions";
import type {AgentAnalysisSnapshot} from "../agent-suggestions";
import {loadCheckinLocalValue, saveCheckinLocalValue} from "../storage/l0-local";
import {saveGeneratedFile} from "../download";
import {summarizeImportPreview, buildLoopImportPreview, buildObsidianImportPreview} from "../features/import-preview";
function safeUserErrorDetail(error: unknown): string {
    return formatSafeUserErrorDetail(error);
}

export function bindSettingsFor(host: any, root: HTMLElement, settingsMod: any): void {
const settings = host.settingsStateForRoot(root);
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
            presets: host.resolvedJournalTemplateList().filter((template: any) => JOURNAL_BUILTIN_TEMPLATES.some(preset => preset.id === template.id)),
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
            host.revertSettingDraft(attribute, root);
        }));
        root.querySelectorAll<HTMLElement>("[data-revert-section]").forEach((button) => button.addEventListener("click", async () => {
            const btn = button as HTMLButtonElement;
            const sectionId = button.dataset.revertSection || "";
            if (!sectionId || btn.disabled) return;
            btn.disabled = true;
            const ok = await openConfirmDialog({ title: t("common.confirm"), message: t("set.changeSectionConfirm"), danger: true });
            if (btn.isConnected) btn.disabled = false;
            if (!ok || !settingsRootOpen()) return;
            host.revertSettingSection(sectionId, root);
        }));
        /* T-1522 迁移重名冲突：radio 即时更新会话决策；确认前重查目标状态；取消清会话零写入。 */
        const IMPORT_CONFLICT_DISPOSITIONS: ReadonlySet<string> = new Set(["merge", "createNew", "skip"]);
        root.querySelectorAll<HTMLInputElement>("input[data-conflict-name]").forEach((input) => input.addEventListener("change", () => {
            const session = settings.importConflictSession;
            if (!session || !input.checked) return;
            const decision = session.decisions.find((candidate: any) => candidate.name === input.dataset.conflictName);
            if (decision && IMPORT_CONFLICT_DISPOSITIONS.has(input.value)) decision.disposition = input.value as ImportConflictDecision["disposition"];
        }));
        root.querySelector<HTMLElement>("[data-import-conflict-confirm]")?.addEventListener("click", (event) => {
            const control = event.currentTarget as HTMLElement;
            runSettingsAction(control, async () => {
                const session = settings.importConflictSession;
                if (!session) return;
                const map = new Map<string, any>(session.decisions.map((decision: any) => [decision.name, {disposition: decision.disposition, createNewName: decision.createNewName}]));
                try {
                    let driftedNames: string[] = [];
                    const report = await host.enqueueMutation(async () => {
                        const recheck = revalidateImportConflictDecisions(session.decisions, host.store.items);
                        if (!recheck.ok) {
                            driftedNames = recheck.driftedNames;
                            return null;
                        }
                        const previousStore = host.store;
                        try {
                            const report = session.format === "loop-csv" && session.loopPlan
                                ? host.importLoopPlan(session.loopPlan, map)
                                : session.obsidianPlan
                                    ? (() => { const result = importObsidianHabitsInto(host.store, session.obsidianPlan!, map); host.store = result.store; return {itemsCreated: result.itemsCreated, eventsCreated: result.eventsCreated, duplicates: result.duplicates, skippedRows: result.skippedRows}; })()
                                    : null;
                            if (!report) return null;
                            /* 确认前已重查；保存失败整批回滚到导入前状态。 */
                            await host.persist(host.store, {forceSnapshotHistory: true});
                            await host.eventShardManager?.flushPendingShards(host.store, "import");
                            return report;
                        } catch (error) {
                            host.store = previousStore;
                            throw error;
                        }
                    });
                    if (driftedNames.length > 0) {
                        const sourceItems = session.format === "loop-csv" && session.loopPlan
                            ? session.loopPlan.habits.map((h: any) => ({name: h.name, kind: h.measurable ? "quantity" : "binary", unit: h.measurable ? (h.unit || "次") : "次", dateCount: session.loopPlan!.rows.filter((row: any) => row.name === h.name).length}))
                            : (session.obsidianPlan?.habits || []).map((h: any) => ({name: settingsMod.obsidianHabitName(h), kind: "binary", unit: "次", dateCount: h.dates.length}));
                        const refreshedDecisions = planImportConflicts(sourceItems, host.store.items.map((item: any) => ({id: item.id, name: item.name, kind: item.kind, unit: item.unit, archived: Boolean(item.archived)})));
                        if (refreshedDecisions.length > 0) {
                            session.decisions = refreshedDecisions;
                        } else {
                            settings.importConflictSession = undefined;
                        }
                        host.syncSettingsCompatibilityForRoot(root);
                        settingsFeedback(t("msg.importConflictDrifted", {names: driftedNames.join("、")}));
                        host.render(root);
                        return;
                    }
                    if (!report) return;
                    settings.importConflictSession = undefined;
                    host.syncSettingsCompatibilityForRoot(root);
                    host.invalidateSummary();
                    clearAnchorResolveCache();
                    showMessage(t(session.format === "loop-csv" ? "msg.loopDone" : "msg.obsidianDone", {items: report.itemsCreated, events: report.eventsCreated, duplicates: report.duplicates}));
                    if (report.skippedRows) showMessage(t("set.importSkippedRows", {n: report.skippedRows}));
                    if (session.format === "obsidian-habits" && session.skippedFiles) showMessage(t("msg.obsidianSkippedFiles", {n: session.skippedFiles}));
                    host.render(root);
                } catch (error) {
                    host.recordImportFailure(session.format === "loop-csv" ? "loop-import" : "obsidian-import", "persist");
                    settingsFeedback(t("msg.importPersistFail"));
                }
            }, "[data-mobile-nav='more']");
        });
        root.querySelector<HTMLElement>("[data-import-conflict-cancel]")?.addEventListener("click", () => {
            settings.importConflictSession = undefined;
            host.syncSettingsCompatibilityForRoot(root);
            host.render(root);
        });
        /* T-1523 样例试算台：textarea 输入仅存会话内存；试算复用生产解析函数，零写入。 */
        root.querySelectorAll<HTMLTextAreaElement>("[data-sandbox-text]").forEach((area) => area.addEventListener("input", () => {
            const source = area.dataset.sandboxText as SandboxSource | undefined;
            if (source) settings.sourceSandboxTexts[source] = area.value;
        }));
        root.querySelectorAll<HTMLElement>("[data-sandbox-run]").forEach((button) => button.addEventListener("click", () => {
            const source = button.dataset.sandboxRun as SandboxSource | undefined;
            if (!source) return;
            host.runSourceSandbox(source, settings.sourceSandboxTexts[source] || "", root);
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
            host.journalNotebooks = [];
            void host.listNotebooksForJournal().then((notebooks: any[]) => {
                if (!notebookField.isConnected) return;
                const current = settingsDrafts.get("data-journal-notebook-id") ?? notebookField.value;
                notebookField.replaceChildren(new Option(t("journal.notebookLabel"), ""), ...notebooks.map((book: any) => new Option(book.name, book.id)));
                if (current && !notebooks.some((book: any) => book.id === current)) notebookField.add(new Option(`${t("bind.notebookUnavailable")} · ${current}`, current));
                notebookField.value = current;
            });
        }
        for (const attribute of ["data-summary-doc", "data-health-doc", "data-journal-target-doc"]) {
            const field = root.querySelector<HTMLInputElement>(`[${attribute}]`);
            if (!field) continue;
            if (attribute === "data-journal-target-doc") field.setAttribute("aria-label", t("journal.docIdLabel"));
            settingsMod.bindDocumentTargetPickerFor(field, (query: any) => host.searchBindingDocuments(query));
        }
        host.bindDialogClose(root);
        host.bindMobileNav(root);
        root.querySelector<HTMLElement>("[data-action='clear-settings-search']")?.addEventListener("click", () => {
            const search = root.querySelector<HTMLInputElement>("[data-settings-search]");
            if (search) {
                search.value = "";
                search.dispatchEvent(new Event("input", {bubbles: true}));
                search.focus();
            }
        });
        root.querySelector<HTMLElement>("[data-action='back']")?.addEventListener("click", () => {
            if (root.dataset.moreActive === "true") { host.showMore(root); return; }
            const returnPage = host.returnPageForRoot?.(root);
            if (returnPage === "review") host.showReview(root);
            else if (returnPage === "insights") host.showInsights(undefined, root);
            else if (returnPage === "more") host.showMore(root);
            else host.showToday(root);
        });
        const settingsBusy = new WeakSet<HTMLElement>();
        const settingsRootOpen = () => host.isSurfaceRoot(root, "settings");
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
                guide.scrollIntoView?.({block: "center", behavior: host.reducedMotion ? "auto" : "smooth"});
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
                    if (source === "health") await host.ingestHealthInbox();
                    else if (source === "notequery") await host.ingestNoteQuery();
                    else if (source === "yeguif") await host.ingestYeguif();
                    else return;
                    if (control.isConnected) {
                        const report = host.sourceIngestReports[source];
                        settingsFeedback(report ? t(`set.sourceReportOutcome.${report.outcome}`) : t("set.sourceReadNow"));
                        host.render();
                    }
                });
            });
        });
        root.querySelectorAll<HTMLElement>("[data-action='preview-source']").forEach((control) => {
            control.addEventListener("click", () => {
                const source = control.dataset.source;
                runSettingsAction(control, async () => {
                    if (source === "health") await host.ingestHealthInbox(true);
                    else if (source === "notequery") await host.ingestNoteQuery(true);
                    else if (source === "yeguif") await host.ingestYeguif(true);
                    else return;
                    if (control.isConnected) host.render();
                });
            });
        });
        root.querySelector<HTMLSelectElement>("[data-setting-group]")?.addEventListener("change", (event) => { const value = (event.currentTarget as HTMLSelectElement).value; if (value === "none" || value === "group" || value === "time" || value === "priority") { host.applyPreference(() => { host.todayGroupMode = value; }); } });
        root.querySelector<HTMLSelectElement>("[data-setting-sort]")?.addEventListener("change", (event) => { const value = (event.currentTarget as HTMLSelectElement).value; if (SORT_LABELS[value as CheckinItemSortMode]) { host.applyPreference(() => { host.todaySortMode = value as CheckinItemSortMode; }); } });
        root.querySelector<HTMLInputElement>("[data-setting-completed]")?.addEventListener("change", (event) => { host.applyPreference(() => { host.completedCollapsed = !(event.currentTarget as HTMLInputElement).checked; }); });
        root.querySelector<HTMLInputElement>("[data-setting-weekstrip]")?.addEventListener("change", (event) => { host.applyPreference(() => { host.weekStripVisible = (event.currentTarget as HTMLInputElement).checked; }); host.render(); });
        root.querySelector<HTMLSelectElement>("[data-setting-appearance]")?.addEventListener("change", (event) => { const value = (event.currentTarget as HTMLSelectElement).value; if (value === "system" || value === "light" || value === "dark") { host.applyPreference(() => { host.appearance = value; }); host.render(); } });
        root.querySelector<HTMLSelectElement>("[data-setting-language]")?.addEventListener("change", (event) => {
            const value = (event.currentTarget as HTMLSelectElement).value;
            if (value !== "zh-CN" && value !== "en-US" && value !== "follow") return;
            const apply = () => {
                host.applyPreference(() => { host.pluginLanguageSetting = value; host.syncPluginLanguage(); });
                host.render();
            };
            const resolved = host.resolveEffectivePluginLanguage(value);
            if (isPluginDictionaryLoaded(resolved)) {
                apply();
                return;
            }
            void loadPluginLanguage(resolved).then(apply).catch(apply);
        });
        root.querySelector<HTMLSelectElement>("[data-setting-open-mode]")?.addEventListener("change", (event) => { const value = (event.currentTarget as HTMLSelectElement).value; if (value === "quick" || value === "tab") { host.applyPreference(() => { host.defaultOpenMode = value; }); } });
        root.querySelector<HTMLInputElement>("[data-setting-quick-entry-nlp]")?.addEventListener("change", (event) => { host.applyPreference(() => { host.quickEntryNlp = (event.currentTarget as HTMLInputElement).checked; }); host.render(); });
        root.querySelector<HTMLInputElement>("[data-setting-motion]")?.addEventListener("change", (event) => { host.applyPreference(() => { host.reducedMotion = (event.currentTarget as HTMLInputElement).checked; }); host.render(); });
        root.querySelector<HTMLInputElement>("[data-setting-haptic]")?.addEventListener("change", (event) => { host.applyPreference(() => { host.hapticFeedback = (event.currentTarget as HTMLInputElement).checked; }); });
        /* T-1421 提醒安静时段：开关与起止时间；非法时间输入由归一化回落默认值。 */
        root.querySelector<HTMLInputElement>("[data-setting-quiet]")?.addEventListener("change", (event) => {
            host.applyPreference(() => {
                host.reminderQuietHours = normalizeReminderQuietHours({...host.reminderQuietHours, enabled: (event.currentTarget as HTMLInputElement).checked});
            });
            syncPriorityReminderAnnouncementFor(host as unknown as ReminderDeliveryHost);
        });
        for (const bound of ["start", "end"] as const) {
            root.querySelector<HTMLInputElement>(`[data-setting-quiet-${bound}]`)?.addEventListener("change", (event) => {
                const value = (event.currentTarget as HTMLInputElement).value;
                host.applyPreference(() => {
                    host.reminderQuietHours = normalizeReminderQuietHours({...host.reminderQuietHours, [bound]: value});
                });
                syncPriorityReminderAnnouncementFor(host as unknown as ReminderDeliveryHost);
                host.render();
            });
        }
        /* T-1451 每日提醒调度：启用开关 + 时刻槽（逗号/空格分隔，归一化去重升序封顶 4）。 */
        root.querySelector<HTMLInputElement>("[data-setting-reminder-toggle]")?.addEventListener("change", (event) => {
            host.applyPreference(() => {
                host.dailyReminder = {...host.dailyReminder, enabled: (event.currentTarget as HTMLInputElement).checked};
            });
            syncPriorityReminderAnnouncementFor(host as unknown as ReminderDeliveryHost);
            host.render();
        });
        root.querySelector<HTMLButtonElement>("[data-action='save-reminder-slots']")?.addEventListener("click", (event) => {
            const button = event.currentTarget as HTMLButtonElement;
            runSettingsAction(button, async () => {
                const input = root.querySelector<HTMLInputElement>("[data-setting-reminder-slots]");
                const submitted = input?.value || "";
                const slots = normalizeDailyReminderSlots((input?.value || "").split(/[,，、;；\s]+/).filter(Boolean));
                const previous = host.dailyReminder;
                host.dailyReminder = {...host.dailyReminder, slots};
                try {
                    await host.persistViewPreferences();
                } catch {
                    host.dailyReminder = previous;
                    throw new Error(t("msg.prefSaveFail"));
                }
	                if (input?.value === submitted) settingsDrafts.delete("data-setting-reminder-slots");
	                showMessage(t("msg.reminderSlotsSaved", {n: slots.length}));
	                host.render();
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
	                    settingsFeedback(t("msg.reminderPresetApplied"));
	                }
	            });
	        });
	        /* T-1662：恢复今日已静音的每日提醒调度 */
        root.querySelector<HTMLElement>("[data-action='unmute-daily-reminder']")?.addEventListener("click", (event) => {
            const button = event.currentTarget as HTMLElement;
            runSettingsAction(button, () => unmuteDailyReminderTodayFor(host as unknown as ReminderDeliveryHost));
        });
        /* T-1495 事项提前提醒「仅一次」：开关即存即生效（默认关 = 原逐日提醒）。 */
        root.querySelector<HTMLInputElement>("[data-setting-occasion-once]")?.addEventListener("change", (event) => {
            host.applyPreference(() => {
                host.occasionRemindOnce = (event.currentTarget as HTMLInputElement).checked;
            });
            host.render();
        });
        root.querySelector<HTMLInputElement>("[data-setting-occasion-federation]")?.addEventListener("change", (event) => {
            const checked = (event.currentTarget as HTMLInputElement).checked;
            host.applyPreference(() => {
                host.occasionFederationEnabled = checked;
            });
            if (checked) {
                host.taskHorizonLastRefreshAt = 0;
                void host.refreshOccasionsAndTaskHorizonBridge();
            } else {
                host.federatedOccasions = [];
            }
            host.render();
        });
        root.querySelector<HTMLInputElement>("[data-setting-occasion-book-mirror]")?.addEventListener("change", (event) => {
            const checked = (event.currentTarget as HTMLInputElement).checked;
            host.applyPreference(() => {
                host.occasionBookMirror = checked;
                host.occasionBookMirrorExplicit = true;
            });
            if (checked) {
                void host.syncAllOccasionsToBook(false);
            }
            host.render();
        });
        root.querySelector<HTMLInputElement>("[data-setting-taskhorizon-today]")?.addEventListener("change", (event) => {
            const checked = (event.currentTarget as HTMLInputElement).checked;
            host.applyPreference(() => {
                host.taskHorizonTodayMixed = checked;
            });
            if (checked) {
                host.taskHorizonLastRefreshAt = 0;
                void host.refreshOccasionsAndTaskHorizonBridge();
            } else {
                host.taskHorizonTodayTasks = [];
            }
            host.render();
        });
        root.querySelector<HTMLElement>("[data-action='manage-streak-freeze']")?.addEventListener("click", () => {
            host.openStreakFreezeDialog();
        });
        root.querySelector<HTMLSelectElement>("[data-setting-focus-timer]")?.addEventListener("change", (event) => {
            const value = (event.currentTarget as HTMLSelectElement).value;
            if (value === "builtin" || value === "docktomato") {
                host.applyPreference(() => {
                    host.focusTimerProvider = value;
                });
            }
        });
        root.querySelector<HTMLElement>("[data-action='use-builtin-focus']")?.addEventListener("click", () => {
            host.applyPreference(() => {
                host.focusTimerProvider = "builtin";
            }, () => showMessage(t("set.tomatoFallbackSaved")));
            host.render();
        });
        /* T-1884 打卡实时追加至日记 LifeLog（T-1991 起默认开；显式选择以 choice 持久化）。 */
        root.querySelector<HTMLInputElement>("[data-setting='lifelog-journal']")?.addEventListener("change", (event) => {
            const target = event.currentTarget as HTMLInputElement;
            host.applyPreference(() => {
                host.lifelogJournal.enabled = target.checked;
                host.lifelogJournal.choice = target.checked ? "on" : "off";
                const subRow = root.querySelector<HTMLElement>("[data-lifelog-journal-sub]");
                if (subRow) subRow.hidden = !target.checked;
            });
            host.render();
        });
        root.querySelector<HTMLSelectElement>("[data-setting='lifelog-policy-mode']")?.addEventListener("change", (event) => {
            const value = (event.currentTarget as HTMLSelectElement).value;
            if (value === "realtime" || value === "digest" || value === "manual") {
                host.applyPreference(() => {
                    host.lifelogPolicy = {...host.lifelogPolicy, mode: value};
                });
                host.render();
            }
        });
        root.querySelector<HTMLInputElement>("[data-setting='lifelog-fold-same-item']")?.addEventListener("change", (event) => {
            const target = event.currentTarget as HTMLInputElement;
            host.applyPreference(() => {
                host.lifelogPolicy = {...host.lifelogPolicy, foldSameItemDaily: target.checked};
            });
            host.render();
        });
        root.querySelector<HTMLInputElement>("[data-setting='lifelog-journal-skip']")?.addEventListener("change", (event) => {
            const target = event.currentTarget as HTMLInputElement;
            host.applyPreference(() => {
                host.lifelogJournal.includeSkip = target.checked;
            });
            host.render();
        });
        root.querySelector<HTMLInputElement>("[data-setting='lifelog-journal-header']")?.addEventListener("change", (event) => {
            const target = event.currentTarget as HTMLInputElement;
            host.applyPreference(() => {
                host.lifelogJournal.sectionHeader = target.value.trim().slice(0, 40);
            });
        });
        /* T-1352 日记集成：开关即存即生效；docId 保存时校验；未启用时写入入口禁用。 */
        /* T-1552：日记报告的启停开关退役——手动报告不需要门槛；
           diaryReport.enabled 字段仅为兼容保留，读写路径都不再消费。 */
        /* T-1547：来源卡「查看记录」与思播宿主探测——探测仅跑真实特征检测并如实反馈，
             不产生任何状态写路径（监听型思阅无可靠探测面，不伪造按钮）。 */
        root.querySelectorAll<HTMLElement>("[data-review-records-for]").forEach((button) => button.addEventListener("click", () => {
            host.openReviewRecordsForSource(button.dataset.reviewRecordsFor || "", root);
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
                await host.syncTodayCheckinsToLifelogJournal();
            });
        });
        root.querySelector<HTMLElement>("[data-overview-new-item]")?.addEventListener("click", () => {
            host.showEditor(undefined, undefined, root);
        });
        /* T-1996 智能生态联动：一键打通全部已检测插件（番茄钟、思阅、思播、日记LifeLog、健康收件箱） */
        root.querySelector<HTMLElement>("[data-action='auto-enable-all-integrations']")?.addEventListener("click", (event) => {
            const btn = event.currentTarget as HTMLElement;
            runSettingsAction(btn, async () => {
                const tomatoDiagnostics = inspectDockTomatoProvider();
                if (tomatoDiagnostics.state !== "missing") {
                    host.focusTimerProvider = "docktomato";
                }
                await host.quickCreateAndBindIntegrationItem("sireader", root);
                await host.quickCreateAndBindIntegrationItem("siplayer", root);
                host.lifelogJournal.enabled = true;
                host.lifelogJournal.choice = "on";
                if (!host.healthInbox.metricBindings.length) {
                    await host.quickCreateAndBindIntegrationItem("health", root);
                }
                await host.persistViewPreferences();
                showMessage(t("set.autoEnableAllDone"));
                host.render(root);
            });
        });
        root.querySelector<HTMLElement>("[data-action='probe-siplayer']")?.addEventListener("click", () => {
            const found = typeof window !== "undefined" && detectSiplayerController(window);
            showMessage(t(found ? "msg.siplayerProbeFound" : "msg.siplayerProbeMissing"));
            host.render(root);
        });
        root.querySelector<HTMLElement>("[data-action='quick-create-sireader']")?.addEventListener("click", () => {
            void host.quickCreateAndBindIntegrationItem("sireader", root);
        });
        root.querySelector<HTMLElement>("[data-action='quick-create-siplayer']")?.addEventListener("click", () => {
            void host.quickCreateAndBindIntegrationItem("siplayer", root);
        });
        root.querySelector<HTMLElement>("[data-action='quick-create-weread']")?.addEventListener("click", () => {
            void host.quickCreateAndBindIntegrationItem("weread", root);
        });
        root.querySelector<HTMLElement>("[data-action='quick-create-health']")?.addEventListener("click", () => {
            void host.quickCreateAndBindIntegrationItem("health", root);
        });
        root.querySelector<HTMLElement>("[data-action='quick-create-notequery']")?.addEventListener("click", () => {
            void host.quickCreateAndBindIntegrationItem("notequery", root);
        });
        /* T-1548：输出内容预览——零写入生成将追加的 Markdown 并就地展开；取消/重渲染即收起。 */
        root.querySelectorAll<HTMLElement>("[data-output-preview-generate]").forEach((button) => button.addEventListener("click", () => {
            const channel = button.dataset.outputPreviewGenerate as "diary" | "summary" | "lifelog";
            const markdown = host.previewOutputMarkdown(channel);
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
                    const target = await host.validateBindingTarget("doc", submitted);
                    if (!button.isConnected || !settingsRootOpen() || host.disposed || host.disposing || input.value.trim() !== submitted) return;
                    const previous = getId();
                    /* T-1558：换绑（旧目标非空且变化）先确认——列旧/新目标、读写范围与保留说明；
                       取消零写入，表单草稿保留。首次绑定不确认；清除走独立 data-target-clear 动作。 */
                    if (confirmKeys && previous && previous !== target.id
                        && !await openConfirmDialog({ title: t(confirmKeys.pointKey), message: t("set.rebindConfirm", {point: t(confirmKeys.pointKey), old: previous, new: target.id, scope: t(confirmKeys.scopeKey)}) })) return;
                    if (!button.isConnected || !settingsRootOpen() || host.disposed || host.disposing) return;
                    setId(target.id);
                    try { await host.persistViewPreferences(); }
                    catch { if (getId() === target.id) setId(previous); throw new Error(t("msg.prefSaveFail")); }
                    if (input.value.trim() === submitted) settingsDrafts.delete(attribute);
                    afterSave?.();
                    if (button.isConnected && settingsRootOpen()) { settingsFeedback(t(success)); host.render(); }
                } catch (error) {
                    if (button.isConnected) settingsFeedback(safeUserErrorDetail(error));
                } finally {
                    button.disabled = false;
                    input.disabled = false;
                    button.removeAttribute("aria-busy");
                }
            });
        };
        bindVerifiedDocumentSave("save-diary-doc", "data-diary-doc", () => host.diaryReport.docId,
            docId => { host.diaryReport = {...host.diaryReport, docId}; }, "msg.diaryDocSaved", undefined, {pointKey: "set.diaryTitle", scopeKey: "set.diaryDocHint"});
        root.querySelector<HTMLInputElement>("[data-summary-toggle]")?.addEventListener("change", (event) => {
            const checked = (event.currentTarget as HTMLInputElement).checked;
            /* T-1995 零配置目标：开启摘要驻留不再强制先绑定文档 —— 未绑定时写入自动落到今日日记。 */
            host.applyPreference(() => {
                host.summaryResident = {...host.summaryResident, enabled: checked};
            });
            host.render();
        });
        bindVerifiedDocumentSave("save-summary-doc", "data-summary-doc", () => host.summaryResident.docId,
            docId => { host.summaryResident = {...host.summaryResident, docId}; }, "msg.summaryDocSaved", undefined, {pointKey: "set.summaryTitle", scopeKey: "set.summaryDocHint"});
        /* T-1557/T-1558：文档目标卡动作——重新选择（聚焦输入）、重新检查（validateBindingTarget
           同源只读检查并回写会话缓存）、清除（确认后清空，persist 失败回滚）。打开复用
           data-open-binding 既有绑定；摘要水合在 bind 尾部异步补一次查询并就地更新标签。 */
        const targetCardPoints: Array<{point: "diary" | "summary" | "health"; attribute: string; getId: () => string; setId: (id: string) => void; titleKey: string}> = [
            {point: "diary", attribute: "data-diary-doc", getId: () => host.diaryReport.docId, setId: docId => { host.diaryReport = {...host.diaryReport, docId}; }, titleKey: "set.diaryTitle"},
            {point: "summary", attribute: "data-summary-doc", getId: () => host.summaryResident.docId, setId: docId => { host.summaryResident = {...host.summaryResident, docId}; }, titleKey: "set.summaryTitle"},
            {point: "health", attribute: "data-health-doc", getId: () => host.healthInbox.docId, setId: docId => { host.healthInbox = {...host.healthInbox, docId}; }, titleKey: "set.healthTitle"},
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
                    const target = await host.validateBindingTarget("doc", docId);
                    if (!button.isConnected || !settingsRootOpen() || host.disposed || host.disposing) return;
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
                if (!button.isConnected || !settingsRootOpen() || host.disposed || host.disposing) return;
                const previous = docId;
                try {
                    card.setId("");
                    try { await host.persistViewPreferences(); }
                    catch { card.setId(previous); throw new Error(t("msg.prefSaveFail")); }
                    settings.targetSummaries.delete(previous);
                    if (button.isConnected && settingsRootOpen()) { settingsFeedback(t("set.targetCleared")); host.render(root); }
                } catch (error) {
                    if (button.isConnected) settingsFeedback(safeUserErrorDetail(error));
                } finally { button.disabled = false; button.removeAttribute("aria-busy"); }
            });
        }
        void (async () => {
            const docIds = [...new Set(targetCardPoints.map(card => card.getId()).filter(Boolean))].filter(id => !settings.targetSummaries.has(id));
            if (!docIds.length) return;
            const summaryNodes = targetCardPoints
                .filter(card => docIds.includes(card.getId()))
                .map(card => root.querySelector<HTMLElement>(`[data-target-summary="${card.point}"] [data-target-summary-label]`))
                .filter((node): node is HTMLElement => Boolean(node));
            summaryNodes.forEach(node => node.setAttribute("aria-busy", "true"));
            try {
                const blocks = await host.readBindingBlocks(docIds);
                for (const id of docIds) {
                    const block = blocks.find((candidate: any) => candidate.id === id);
                    settings.targetSummaries.set(id, block ? {name: block.type === "d" ? block.content : undefined, hpath: block.hpath} : null);
                }
            } catch {
                for (const id of docIds) settings.targetSummaries.set(id, null);
            } finally {
                summaryNodes.forEach(node => node.removeAttribute("aria-busy"));
            }
            if (host.disposed || host.disposing || !root.isConnected) return;
            for (const card of targetCardPoints) {
                const docId = card.getId();
                if (!docId) continue;
                const label = bindingTargetLabel(docId, settings.targetSummaries.get(docId) ?? undefined);
                const labelNode = root.querySelector<HTMLElement>(`[data-target-summary="${card.point}"] [data-target-summary-label]`);
                if (labelNode) { labelNode.textContent = label; labelNode.title = label; }
            }
        })();
        root.querySelector<HTMLElement>("[data-action='write-summary-now']")?.addEventListener("click", (event) => {
            runSettingsAction(event.currentTarget as HTMLElement, () => host.writeSummaryResidentNow());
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
                if (await host.saveJournalCustomTemplates(submitted)) {
                    if (input?.value === submitted) settingsDrafts.delete("data-journal-custom");
                    settingsFeedback(t("journal.customSaved", {n: host.journalCustomTemplates.length}));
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
                await host.saveJournalIntegration(integration, () => !host.disposed && !host.disposing && root.isConnected);
                for (const attribute of ["data-journal-mode", "data-journal-notebook-id", "data-journal-target-doc"]) settingsDrafts.delete(attribute);
                if (!host.disposed && !host.disposing && root.isConnected) { showMessage(t("msg.diaryDocSaved")); host.render(); }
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
                diaryReport: host.diaryReport, summaryResident: host.summaryResident,
                healthInbox: host.healthInbox, noteQuery: host.noteQuery, journalIntegration: host.journalIntegrationPref,
                journalEnabled: host.store.items.some((entry: any) => !entry.archived && Boolean(entry.journal?.templateId)),
                yeguifIntegration: host.yeguifIntegration,
                anchoredItems: host.store.items.filter((entry: any) => entry.noteAnchor?.blockId).map((entry: any) => ({id: entry.id, name: entry.name, blockId: entry.noteAnchor!.blockId, archived: entry.archived})),
            });
            const {docIds, notebookIds} = groupBindingTargets(rows);
            void (async () => {
                let found: Set<string> | null = new Set();
                let validNotebooks: Set<string> | null = new Set();
                const metadata = new Map<string, {name?: string; hpath?: string}>();
                if (docIds.length) {
                    try {
                        const blocks = await host.readBindingBlocks(docIds);
                        found = new Set(blocks.map((block: any) => block.id));
                        for (const block of blocks) metadata.set(block.id, {name: block.type === "d" ? block.content : undefined, hpath: block.hpath});
                    } catch (error) {
                        console.warn("[siyuan-checkin] binding health block lookup failed:", error);
                        found = null;
                    }
                }
                if (notebookIds.length) {
                    try {
                        const notebooks = await host.readBindingNotebooks();
                        validNotebooks = new Set(notebooks.filter((book: any) => !book.closed).map((book: any) => book.id));
                        for (const book of notebooks) metadata.set(book.id, {name: book.name});
                    } catch (error) {
                        console.warn("[siyuan-checkin] binding health notebook lookup failed:", error);
                        validNotebooks = null;
                    }
                }
                if (!button.isConnected || host.disposed || host.disposing) return;
                const health = mergeBindingHealth(rows, found, validNotebooks);
                root.querySelectorAll<HTMLElement>("[data-binding-row]").forEach((rowNode) => {
                    const binding = rows.find((row: any) => row.key === rowNode.dataset.bindingRow);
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
            void host.openBindingTarget(button.dataset.openBinding || "");
        }));
        root.querySelectorAll<HTMLElement>("[data-edit-binding]").forEach((button) => button.addEventListener("click", () => {
            const item = host.store.items.find((entry: any) => entry.id === button.dataset.editBinding);
            if (item) host.showEditor(item, undefined, root);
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
                    const previous = host.summaryResident;
                    return {disable: () => { host.summaryResident = {...host.summaryResident, enabled: false}; }, undo: () => { host.summaryResident = previous; }, name: t("bind.feature.summaryResident")};
                }
                case "health-inbox": {
                    const previous = host.healthInbox;
                    return {disable: () => { host.healthInbox = {...host.healthInbox, enabled: false}; }, undo: () => { host.healthInbox = previous; }, source: "health", name: t("bind.feature.healthInbox")};
                }
                case "note-query": {
                    const previous = host.noteQuery;
                    return {disable: () => { host.noteQuery = {...host.noteQuery, enabled: false}; }, undo: () => { host.noteQuery = previous; }, source: "notequery", name: t("bind.feature.noteQuery")};
                }
                case "yeguif-lifelog": {
                    const previous = host.yeguifIntegration;
                    return {disable: () => { host.yeguifIntegration = {...host.yeguifIntegration, enabled: false}; }, undo: () => { host.yeguifIntegration = previous; }, source: "yeguif", name: t("bind.feature.yeguif")};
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
            if (!ok || !button.isConnected || !settingsRootOpen() || host.disposed || host.disposing) {
                if (button.isConnected) { btn.disabled = false; button.removeAttribute("aria-busy"); }
                return;
            }
            feature.disable();
            void host.persistViewPreferences().then(() => {
                if (feature.source) {
                    const disconnectPlan = planSourceDisconnect(feature.source, host.store.events);
                    if (disconnectPlan.retainedEvents) showMessage(t("msg.sourceDisconnectRetained", {source: feature.name, events: disconnectPlan.retainedEvents, identities: disconnectPlan.retainedIdentities}), 3200);
                }
                if (button.isConnected) host.render();
            }).catch(() => {
                feature.undo();
                if (button.isConnected) showMessage(t("msg.prefSaveFail"));
            }).finally(() => {
                if (button.isConnected) { btn.disabled = false; button.removeAttribute("aria-busy"); }
            });
        }));
        root.querySelector<HTMLInputElement>("[data-sireader-toggle]")?.addEventListener("change", (event) => {
            const checked = (event.currentTarget as HTMLInputElement).checked;
            if (checked && (!host.sireaderIntegration.itemId || !getActiveItemById(host.store, host.sireaderIntegration.itemId))) {
                showMessage(t("msg.sireaderNeedItem"));
                host.render();
                return;
            }
            if (checked && !host.hasMinuteTarget(host.sireaderIntegration.itemId)) {
                showMessage(t("msg.sireaderNeedMinuteItem"));
                host.render();
                return;
            }
            host.applyPreference(() => {
                host.sireaderIntegration = {...host.sireaderIntegration, enabled: checked};
            });
            if (!checked) {
                host.resetSireaderTracker();
                /* T-1430 · R-A10：断开只停止采集，已落盘事件与幂等身份全部保留。 */
                const disconnectPlan = planSourceDisconnect("sireader", host.store.events);
                if (disconnectPlan.retainedEvents) showMessage(t("msg.sourceDisconnectRetained", {source: "思阅", events: disconnectPlan.retainedEvents, identities: disconnectPlan.retainedIdentities}), 3200);
            }
            host.render();
        });
        root.querySelector<HTMLSelectElement>("[data-sireader-item]")?.addEventListener("change", (event) => {
            const itemId = (event.currentTarget as HTMLSelectElement).value;
            if (itemId !== host.sireaderIntegration.itemId) host.resetSireaderTracker();
            host.applyPreference(() => {
                host.sireaderIntegration = {...host.sireaderIntegration, itemId, enabled: itemId && getActiveItemById(host.store, itemId) && host.hasMinuteTarget(itemId) ? host.sireaderIntegration.enabled : false};
            });
            host.render();
        });
        root.querySelector<HTMLInputElement>("[data-siplayer-toggle]")?.addEventListener("change", (event) => {
            const checked = (event.currentTarget as HTMLInputElement).checked;
            if (checked && (!host.siplayerIntegration.itemId || !getActiveItemById(host.store, host.siplayerIntegration.itemId))) {
                showMessage(t("msg.siplayerNeedItem"));
                host.render();
                return;
            }
            if (checked && !host.hasMinuteTarget(host.siplayerIntegration.itemId)) {
                showMessage(t("msg.siplayerNeedMinuteItem"));
                host.render();
                return;
            }
            host.applyPreference(() => {
                host.siplayerIntegration = {...host.siplayerIntegration, enabled: checked};
            });
            if (!checked) {
                host.resetSiplayerTracker();
                /* T-1430 · R-A10：断开只停止采集，已落盘事件与幂等身份全部保留。 */
                const disconnectPlan = planSourceDisconnect("siplayer", host.store.events);
                if (disconnectPlan.retainedEvents) showMessage(t("msg.sourceDisconnectRetained", {source: "思播", events: disconnectPlan.retainedEvents, identities: disconnectPlan.retainedIdentities}), 3200);
            }
            host.render();
        });
        root.querySelector<HTMLSelectElement>("[data-siplayer-item]")?.addEventListener("change", (event) => {
            const itemId = (event.currentTarget as HTMLSelectElement).value;
            if (itemId !== host.siplayerIntegration.itemId) host.resetSiplayerTracker();
            host.applyPreference(() => {
                host.siplayerIntegration = {...host.siplayerIntegration, itemId, enabled: itemId && getActiveItemById(host.store, itemId) && host.hasMinuteTarget(itemId) ? host.siplayerIntegration.enabled : false};
            });
            host.render();
        });
        root.querySelector<HTMLInputElement>("[data-health-toggle]")?.addEventListener("change", (event) => {
            const checked = (event.currentTarget as HTMLInputElement).checked;
            if (checked && !host.healthInbox.docId) {
                showMessage(t("msg.healthNeedDoc"));
                host.render();
                return;
            }
            if (checked && !host.healthInbox.metricBindings.length) {
                showMessage(t("msg.healthNeedMapping"));
                host.render();
                return;
            }
            if (checked && host.healthInbox.metricBindings.some((binding: any) => !getActiveItemById(host.store, binding.itemId))) {
                showMessage(t("msg.healthMappingUnavailable"));
                host.render();
                return;
            }
            if (checked && host.healthInbox.metricBindings.some((binding: any) => !host.hasHealthTarget(binding.itemId, binding.metric))) {
                showMessage(t("msg.healthItemUnitInvalid"));
                host.render();
                return;
            }
            host.applyPreference(() => {
                host.healthGeneration += 1;
                host.healthInbox = {...host.healthInbox, enabled: checked};
            });
            if (!checked) {
                /* T-1430 · R-A10：断开只停止采集，已落盘事件与幂等身份全部保留。 */
                const disconnectPlan = planSourceDisconnect("health", host.store.events);
                if (disconnectPlan.retainedEvents) showMessage(t("msg.sourceDisconnectRetained", {source: "健康", events: disconnectPlan.retainedEvents, identities: disconnectPlan.retainedIdentities}), 3200);
            }
            host.render();
        });
        bindVerifiedDocumentSave("save-health-doc", "data-health-doc", () => host.healthInbox.docId,
            docId => { host.healthGeneration += 1; host.healthInbox = {...host.healthInbox, docId}; }, "msg.healthDocSaved",
            () => { if (host.healthInbox.enabled) void host.ingestHealthInbox(); }, {pointKey: "set.healthTitle", scopeKey: "set.healthDocHint"});
        /* T-1486：指标→项目映射行（动态列表）。任何行变更后从 DOM 重读并归一化持久化；
            空行/重复行由 normalize 静默丢弃，单元不匹配沿用既有纪律：强制停用并提示。 */
        const applyHealthBindingsFromDom = (bindingsRoot: HTMLElement) => {
            const rows = Array.from(bindingsRoot.querySelectorAll<HTMLElement>("[data-health-binding]")).map((row) => ({
                metric: (row.querySelector<HTMLSelectElement>("[data-health-binding-metric]")?.value || "steps") as HealthInboxMetric,
                itemId: row.querySelector<HTMLSelectElement>("[data-health-binding-item]")?.value || "",
            }));
            host.applyPreference(() => {
                host.healthGeneration += 1;
                const wasEnabled = host.healthInbox.enabled;
                const unitInvalid = rows.some((row) => Boolean(row.itemId) && !host.hasHealthTarget(row.itemId, row.metric));
                const targetsMissing = rows.some((row) => Boolean(row.itemId) && !getActiveItemById(host.store, row.itemId));
                const next = normalizeHealthInboxPreference({...host.healthInbox, metricBindings: rows});
                host.healthInbox = unitInvalid || targetsMissing ? {...next, enabled: false} : next;
                if (wasEnabled && unitInvalid) showMessage(t("msg.healthItemUnitInvalid"));
            });
            if (host.healthInbox.enabled) void host.ingestHealthInbox();
            host.render();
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
        const readNoteQueryFromDom = (enabled = host.noteQuery.enabled): NoteQueryPreference => normalizeNoteQueryPreference({
            ...host.noteQuery,
            enabled,
            template: root.querySelector<HTMLSelectElement>("[data-note-query-template]")?.value ?? host.noteQuery.template,
            scope: root.querySelector<HTMLSelectElement>("[data-note-query-scope]")?.value ?? host.noteQuery.scope,
            targetId: root.querySelector<HTMLInputElement>("[data-note-query-target]")?.value ?? host.noteQuery.targetId,
            itemId: root.querySelector<HTMLSelectElement>("[data-note-query-item]")?.value ?? host.noteQuery.itemId,
            field: root.querySelector<HTMLInputElement>("[data-note-query-field]")?.value ?? host.noteQuery.field,
            value: root.querySelector<HTMLInputElement>("[data-note-query-value]")?.value ?? host.noteQuery.value,
            tag: root.querySelector<HTMLInputElement>("[data-note-query-tag]")?.value ?? host.noteQuery.tag,
        });
        root.querySelector<HTMLElement>("[data-action='save-note-query']")?.addEventListener("click", (event) => {
            runSettingsAction(event.currentTarget as HTMLElement, async () => {
                const next = readNoteQueryFromDom(host.noteQuery.enabled);
                if (!next.targetId || !next.itemId || !getActiveItemById(host.store, next.itemId)) {
                    showMessage(t("msg.noteQueryNeedConfig"));
                    return;
                }
                try {
                    await host.validateBindingTarget(next.scope === "document" ? "doc" : "notebook", next.targetId);
                } catch (error) {
                    showMessage(safeUserErrorDetail(error) || t("msg.noteQueryNeedConfig"));
                    return;
                }
                const previous = host.noteQuery;
                host.noteQueryGeneration += 1;
                host.noteQuery = next;
                try {
                    await host.persistViewPreferences();
                    showMessage(t("msg.noteQuerySaved"));
                    if (host.noteQuery.enabled) void host.ingestNoteQuery();
                    host.render();
                } catch {
                    host.noteQuery = previous;
                    throw new Error(t("msg.prefSaveFail"));
                }
            });
        });
        root.querySelector<HTMLInputElement>("[data-note-query-toggle]")?.addEventListener("change", (event) => {
            const checked = (event.currentTarget as HTMLInputElement).checked;
            const next = readNoteQueryFromDom(checked);
            if (checked && (!next.targetId || !next.itemId || !getActiveItemById(host.store, next.itemId))) {
                showMessage(t("msg.noteQueryNeedConfig"));
                host.render();
                return;
            }
            host.applyPreference(() => {
                host.noteQueryGeneration += 1;
                host.noteQuery = next;
            });
            if (!checked) {
                const disconnectPlan = planSourceDisconnect("notequery", host.store.events);
                if (disconnectPlan.retainedEvents) showMessage(t("msg.sourceDisconnectRetained", {source: "笔记推导", events: disconnectPlan.retainedEvents, identities: disconnectPlan.retainedIdentities}), 3200);
            }
            if (checked) void host.ingestNoteQuery();
            host.render();
        });
        root.querySelector<HTMLInputElement>("[data-weread-toggle]")?.addEventListener("change", (event) => {
            const checked = (event.currentTarget as HTMLInputElement).checked;
            const resolvedKey = resolveWereadApiKey(host.wereadIntegration.apiKey, host);
            if (checked && (!host.wereadIntegration.itemId || !getActiveItemById(host.store, host.wereadIntegration.itemId) || !isWereadApiKey(resolvedKey))) {
                showMessage(t("msg.wereadNeedConfig"));
                host.render();
                return;
            }
            if (checked && !host.hasMinuteTarget(host.wereadIntegration.itemId)) {
                showMessage(t("msg.wereadNeedMinuteItem"));
                host.render();
                return;
            }
            host.applyPreference(() => {
                host.wereadGeneration += 1;
                host.wereadIntegration = {...host.wereadIntegration, apiKey: resolvedKey, enabled: checked};
            });
            if (!checked) {
                /* T-1430 · R-A10：断开只停止采集，已落盘事件与幂等身份全部保留。 */
                const disconnectPlan = planSourceDisconnect("weread", host.store.events);
                if (disconnectPlan.retainedEvents) showMessage(t("msg.sourceDisconnectRetained", {source: "微信读书", events: disconnectPlan.retainedEvents, identities: disconnectPlan.retainedIdentities}), 3200);
            }
            host.render();
        });
        root.querySelector<HTMLSelectElement>("[data-weread-item]")?.addEventListener("change", (event) => {
            const itemId = (event.currentTarget as HTMLSelectElement).value;
            const resolvedKey = resolveWereadApiKey(host.wereadIntegration.apiKey, host);
            host.applyPreference(() => {
                host.wereadGeneration += 1;
                host.wereadIntegration = {...host.wereadIntegration, itemId, enabled: itemId && getActiveItemById(host.store, itemId) && host.hasMinuteTarget(itemId) && isWereadApiKey(resolvedKey) ? host.wereadIntegration.enabled : false};
            });
            host.render();
        });
        /* T-1736（D-372）：推荐草案逐项应用——按 target 分发到对应偏好字段，走用户
           显式 applyPreference 通道（建议≠启用）；绑定应用沿用分钟校验守卫。 */
        root.querySelectorAll<HTMLElement>("[data-rec-apply]").forEach((button) => button.addEventListener("click", () => {
            const target = button.dataset.recApply || "";
            const value = button.dataset.recValue || "";
            if (target === "wereadIntegration.itemId") {
                const resolvedKey = resolveWereadApiKey(host.wereadIntegration.apiKey, host);
                host.applyPreference(() => {
                    host.wereadIntegration = {...host.wereadIntegration, itemId: value, enabled: Boolean(value) && getActiveItemById(host.store, value) && host.hasMinuteTarget(value) && isWereadApiKey(resolvedKey) ? host.wereadIntegration.enabled : false};
                });
                host.render();
                return;
            }
            if (target === "wereadIntegration.thresholdMinutes") {
                const threshold = Math.max(1, Math.min(1440, Math.round(Number(value) || 30)));
                host.applyPreference(() => {
                    host.wereadIntegration = {...host.wereadIntegration, thresholdMinutes: threshold};
                });
                host.render();
            }
        }));
        root.querySelector<HTMLSelectElement>("[data-weread-finish-item]")?.addEventListener("change", (event) => {
            const finishItemId = (event.currentTarget as HTMLSelectElement).value;
            /* 完读绑定可选（空 = 关闭完读事件）；不影响时长联动与开关状态。 */
            host.applyPreference(() => {
                host.wereadGeneration += 1;
                host.wereadIntegration = {...host.wereadIntegration, finishItemId};
            });
            host.render();
        });
        root.querySelector<HTMLSelectElement>("[data-weread-notes-item]")?.addEventListener("change", (event) => {
            const notesItemId = (event.currentTarget as HTMLSelectElement).value;
            /* 划线计数绑定可选（空 = 关闭）；每日结算昨日完整数据，宁少记不多记。 */
            host.applyPreference(() => {
                host.wereadGeneration += 1;
                host.wereadIntegration = {...host.wereadIntegration, notesItemId};
            });
            host.render();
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
                const previous = host.wereadIntegration;
                if (apiKey) {
                    const secretRes = await saveWereadSecretToHost(apiKey);
                    if (!secretRes.ok) {
                        throw new Error(t("msg.prefSaveFail"));
                    }
                }
                host.wereadGeneration += 1;
                host.wereadIntegration = {...host.wereadIntegration, thresholdMinutes, ...(apiKey ? {apiKey, hasApiKey: true} : {})};
                try {
                    await host.persistViewPreferences();
                    if (thresholdInput?.value === submittedThreshold) settingsDrafts.delete("data-weread-threshold");
                    if (keyInput?.value === submittedKey) settingsDrafts.delete("data-weread-key");
                    showMessage(t("msg.wereadSaved"));
                    host.render();
                } catch {
                    host.wereadIntegration = previous;
                    if (apiKey) {
                        void saveWereadSecretToHost(previous.apiKey || "");
                    }
                    throw new Error(t("msg.prefSaveFail"));
                }
            });
        });
        root.querySelector<HTMLElement>("[data-action='clear-weread-key']")?.addEventListener("click", async (event) => {
            const btn = event.currentTarget as HTMLButtonElement;
            const hasKey = Boolean(resolveWereadApiKey(host.wereadIntegration.apiKey, host) || host.wereadIntegration.hasApiKey);
            if (!hasKey || btn?.disabled) return;
            if (btn) btn.disabled = true;
            const ok = await openConfirmDialog({ title: t("common.confirm"), message: t("msg.wereadClearKeyConfirm"), danger: true });
            if (btn?.isConnected) btn.disabled = false;
            if (!ok || !settingsRootOpen()) return;
            host.applyPreference(() => {
                host.wereadGeneration += 1;
                host.wereadIntegration = {...host.wereadIntegration, apiKey: "", hasApiKey: false, enabled: false};
            }, () => {
                void saveWereadSecretToHost("");
                showMessage(t("msg.wereadClearKeyDone"));
            });
            host.render();
        });
        root.querySelector<HTMLElement>("[data-action='weread-pull']")?.addEventListener("click", (event) => {
            runSettingsAction(event.currentTarget as HTMLElement, () => host.pullWereadNow());
        });
        root.querySelector<HTMLInputElement>("[data-yeguif-toggle]")?.addEventListener("change", (event) => {
            const checked = (event.currentTarget as HTMLInputElement).checked;
            if (checked && !host.yeguifIntegration.notebookId) {
                showMessage(t("msg.yeguifNeedConfig"));
                host.render();
                return;
            }
            if (checked && !host.store.items.some((item: any) => !item.archived && host.hasMinuteTarget(item.id))) {
                showMessage(t("msg.yeguifNeedMinuteItem"));
                host.render();
                return;
            }
            host.applyPreference(() => {
                host.yeguifGeneration += 1;
                host.yeguifIntegration = {...host.yeguifIntegration, enabled: checked};
            });
            if (!checked) {
                /* T-1430 · R-A10：断开只停止采集，已落盘事件与幂等身份全部保留。 */
                const disconnectPlan = planSourceDisconnect("yeguif", host.store.events);
                if (disconnectPlan.retainedEvents) showMessage(t("msg.sourceDisconnectRetained", {source: "叶归 LifeLog", events: disconnectPlan.retainedEvents, identities: disconnectPlan.retainedIdentities}), 3200);
            }
            host.render();
        });
        if (root.querySelector("[data-yeguif-mappings]")) settingsMod.bindYeguifMappings(root, {
            mappings: host.yeguifIntegration.mappings || [],
            readMappings: () => host.yeguifIntegration.mappings || [],
            targets: host.store.items.map((item: any) => ({id: item.id, name: item.name, available: !item.archived && host.hasMinuteTarget(item.id)})),
            save: async (mappings: any, baseline: any) => {
                if (JSON.stringify(host.yeguifIntegration.mappings || []) !== baseline) throw new Error(t("set.yeguifMappingChanged"));
                if (mappings.some((mapping: any) => !getActiveItemById(host.store, mapping.itemId) || !host.hasMinuteTarget(mapping.itemId))) throw new Error(t("set.yeguifMappingTargetInvalid"));
                const previous = host.yeguifIntegration;
                host.yeguifGeneration += 1;
                host.yeguifIntegration = {...previous, mappings};
                try {
                    await host.persistViewPreferences();
                } catch {
                    host.yeguifIntegration = previous;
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
                yeguifNbList.innerHTML = rows.length // redline-ok: naked-innerhtml
                    ? rows.map((nb) => `<button type="button" role="option" class="lc-checkin__document-choice-option${nb.id === host.yeguifIntegration.notebookId ? " is-selected" : ""}" data-nb-id="${escapeHtml(nb.id)}"><strong>${escapeHtml(nb.name)}</strong><small>${escapeHtml(nb.id)}</small></button>`).join("")
                    : `<div class="lc-checkin__document-choice-option is-empty" role="status">${escapeHtml(t("set.documentChoiceEmpty"))}</div>`;
                yeguifNbList.hidden = false;
            };
            const fetchYeguifNotebooks = async (): Promise<boolean> => {
                if (yeguifNbCache) return true;
                try {
                    const response = await lsNotebooks();
                    yeguifNbCache = response.code === 0 ? (response.data?.notebooks || []).filter((entry: any) => entry.id && !entry.closed).map((entry) => ({id: entry.id || "", name: entry.name || entry.id || ""})) : [];
                    return yeguifNbCache.length > 0;
                } catch (error) {
                    console.warn("[siyuan-checkin] yeguif notebook listing failed:", error);
                    return false;
                }
            };
            const selectNotebook = (notebookId: string) => {
                host.applyPreference(() => {
                    host.yeguifGeneration += 1;
                    host.yeguifIntegration = {...host.yeguifIntegration, notebookId, enabled: Boolean(notebookId) && host.yeguifIntegration.enabled};
                });
                host.render();
            };
            const populateYeguifNb = () => {
                const savedId = host.yeguifIntegration.notebookId;
                if (!yeguifNbCache) return;
                const all = [...yeguifNbCache];
                if (savedId && !yeguifNbCache.some((nb) => nb.id === savedId)) {
                    all.push({id: savedId, name: `${savedId} · ${t("set.yeguifNotebookMissing")}`});
                    if (host.yeguifIntegration.enabled) {
                        host.applyPreference(() => {
                            host.yeguifGeneration += 1;
                            host.yeguifIntegration = {...host.yeguifIntegration, enabled: false};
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
                    listBox.innerHTML = `<div class="lc-checkin__document-choice-option is-empty" role="status">${escapeHtml(t("set.documentChoiceEmpty"))}</div>`; // redline-ok: naked-innerhtml
                    /* 空结果也是一次有效反馈：首次查询时不能继续保持 hidden，
                       否则读屏与键盘用户看不到“无结果”状态。 */
                    listBox.hidden = false;
                    searchInput.setAttribute("aria-expanded", "true");
                    return;
                }
                listBox.innerHTML = rows.map((row) => `<button type="button" role="option" class="lc-checkin__document-choice-option" data-choice-id="${escapeHtml(row.id)}" aria-selected="false"><strong>${escapeHtml(row.name)}</strong><small>${escapeHtml(row.path || row.id)}</small></button>`).join(""); // redline-ok: naked-innerhtml
                listBox.hidden = false;
                searchInput.setAttribute("aria-expanded", "true");
            };
            const renderFailure = () => {
                listBox.innerHTML = `<div class="lc-checkin__document-choice-option is-failed" role="alert">${escapeHtml(t("msg.diarySearchFailed"))}</div>`; // redline-ok: naked-innerhtml
                listBox.hidden = false;
                searchInput.setAttribute("aria-expanded", "true");
            };
            let choiceTimer: ReturnType<typeof setTimeout> | undefined;
            let choiceRequest = 0;
            let choiceComposing = false;
            const runChoiceSearch = async (query: string, request: number) => {
                try {
                    const blocks = await host.searchBindingDocuments(query);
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
                if (isImeComposing(event)) return;
                if (event.key === "Escape" && !listBox.hidden) { hideList(); }
            });
        }
        let diaryNotebookRequest = 0;
        let diaryNotebookOptions: AnnotatedNotebookOption[] = [];
        const syncDiaryNotebookBanner = (select: HTMLSelectElement) => {
            const label = select.closest("label");
            if (!label) return;
            const selected = diaryNotebookOptions.find((book) => book.value === select.value);
            const banner = kernel38WriteBanner({notebookName: selected?.encrypted ? selected.label : "", action: "日记写入"}, t("set.degraded38Notice"));
            let hint = label.parentElement?.querySelector<HTMLElement>("[data-diary-encrypted-banner]") ?? null;
            if (!banner.show) {
                hint?.remove();
                return;
            }
            if (!hint) {
                hint = document.createElement("p");
                hint.dataset.diaryEncryptedBanner = "true";
                hint.setAttribute("role", "status");
                hint.style.cssText = "margin:6px 0 0;font-size:12px;line-height:1.5;color:var(--b3-theme-warning,#b45309);";
                label.insertAdjacentElement("afterend", hint);
            }
            hint.textContent = banner.text;
        };
        const loadDiaryNotebooks = async () => {
            const select = root.querySelector<HTMLSelectElement>("[data-diary-notebook]");
            if (!select || select.dataset.loading === "true") return;
            const request = ++diaryNotebookRequest;
            select.dataset.loading = "true";
            select.disabled = true;
            select.replaceChildren(new Option(t("set.diaryNotebookLoading"), ""));
            try {
                const response = await lsNotebooks();
                if (!select.isConnected || request !== diaryNotebookRequest) return;
                const notebooks = response.code === 0
                    ? (response.data?.notebooks || []).filter((entry: any) => entry.id && !entry.closed)
                    : [];
                diaryNotebookOptions = annotateNotebookOptions(notebooks, {action: "日记写入"});
                select.replaceChildren(...(diaryNotebookOptions.length
                    ? [new Option(t("set.diaryNotebookChoose"), ""), ...diaryNotebookOptions.map((notebook) => {
                        const option = new Option(notebook.label, notebook.value);
                        option.disabled = notebook.disabled;
                        option.title = notebook.disabledReason;
                        return option;
                    })]
                    : [new Option(t("set.diaryNotebookFailed"), "")]));
                if (select.dataset.encryptedBannerBound !== "true") {
                    select.dataset.encryptedBannerBound = "true";
                    select.addEventListener("change", () => syncDiaryNotebookBanner(select));
                }
                syncDiaryNotebookBanner(select);
                select.disabled = !diaryNotebookOptions.length;
                select.dataset.loaded = diaryNotebookOptions.length ? "true" : "error";
            } catch {
                if (!select.isConnected || request !== diaryNotebookRequest) return;
                diaryNotebookOptions = [];
                syncDiaryNotebookBanner(select);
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
                const admission = await host.encryptedNotebookGuard?.guardNotebook(notebook, CHECKIN_ENCRYPTED_ACTION);
                if (admission && !admission.ok) {
                    showMessage(admission.reason || t("msg.diaryNoNotebook"));
                    return;
                }
                try {
                    const safeTitle = normalizeAnchorDocumentTitle(title);
                    if (!safeTitle) {
                        showMessage(t("msg.diaryTitleRequired"));
                        titleInput?.focus();
                        return;
                    }
                    if (isHostReadOnly()) {
                        showMessage(t("hostReadOnlyBlocked"));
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
                        const response = await createDocWithMd({notebook, path: targetPath, markdown: ""}) as unknown as {code?: number; data?: unknown};
                        if (response?.code === 0) docId = extractCreatedDocId(response.data);
                    } catch (error) {
                        console.warn("[siyuan-checkin] diary doc creation failed; trying read-only recovery:", error);
                    }
                    if (!docId) {
                        const recovered = await getIDsByHPath({notebook, path: targetPath}).catch(() => undefined) as {code?: number; data?: unknown} | undefined;
                        if (recovered?.code === 0 && Array.isArray(recovered.data)) {
                            const hit = recovered.data.find((id): id is string => typeof id === "string" && id.trim().length > 0);
                            if (hit) docId = hit.trim();
                        }
                    }
                    if (!docId) {
                        showMessage(t("msg.diaryCreateFailed"));
                        return;
                    }
                    const previous = host.diaryReport;
                    host.diaryReport = {...host.diaryReport, docId};
                    try {
                        await host.persistViewPreferences();
                    } catch {
                        host.diaryReport = previous;
                        showMessage(t("msg.diarySaveFailed"));
                        host.render();
                        return;
                    }
                    showMessage(t("msg.diaryDocSaved"));
                    host.render();
                } catch { showMessage(t("msg.diaryCreateFailed")); }
            });
        });
        root.querySelector<HTMLElement>("[data-action='write-diary-report']")?.addEventListener("click", (event) => {
            runSettingsAction(event.currentTarget as HTMLElement, () => host.writeDiaryReport());
        });
        root.querySelector<HTMLElement>("[data-action='clear-focus-issues']")?.addEventListener("click", (event) => {
            const control = event.currentTarget as HTMLElement;
            runSettingsAction(control, () => host.clearFocusDiagnostics(), "[data-action='clear-focus-issues']:not([disabled])");
        });
        root.querySelector<HTMLElement>("[data-action='export-focus-issues']")?.addEventListener("click", () => {
            downloadDockTomatoDiagnosticsFor(inspectDockTomatoProvider());
            showMessage(t("set.tomatoIssuesExported"));
        });
        root.querySelectorAll<HTMLElement>("[data-inbox-retry]").forEach((button) => button.addEventListener("click", (event) => {
            const identity = button.dataset.inboxRetry || "";
            runSettingsAction(event.currentTarget as HTMLElement, () => host.retryDockTomatoInboxEntry(identity).then((ok: any) => {
                showMessage(ok ? t("msg.dockInboxRetried") : t("msg.dockInboxRetryFail"));
                host.render();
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
            runSettingsAction(control, () => host.undoSkipAndRecordDockTomatoInboxEntry(identity).then((done: any) => {
                showMessage(done ? t("msg.dockInboxUndoSkipDone") : t("msg.dockInboxUndoSkipFail"));
                host.render();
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
            runSettingsAction(control, () => host.discardDockTomatoInboxEntry(identity).then((done: any) => {
                showMessage(done ? t("msg.dockInboxDiscarded") : t("msg.dockInboxRetryFail"));
                host.render();
            }));
        }));
        /* T-1509 外部失败待处理箱：重试会全量重查（项目/修订/单位/映射/启用/墓碑），丢弃有确认。 */
        root.querySelectorAll<HTMLElement>("[data-pending-retry]").forEach((button) => button.addEventListener("click", (event) => {
            const id = button.dataset.pendingRetry || "";
            runSettingsAction(event.currentTarget as HTMLElement, () => host.retryExternalPendingEntry(id).then(() => {
                host.render();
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
            runSettingsAction(control, () => host.discardExternalPendingEntry(id).then(() => {
                host.render();
            }));
        }));
        root.querySelector<HTMLSelectElement>("[data-setting-palette]")?.addEventListener("change", (event) => {
            const value = (event.currentTarget as HTMLSelectElement).value;
            if (value === "lavender" || value === "ocean" || value === "forest" || value === "sunset") {
                host.applyPreference(
                    () => { host.palette = value; },
                    () => showMessage(t("msg.accentSaved")),
                    () => showMessage(t("msg.accentSaveFail")),
                );
                host.render();
            }
        });
        root.querySelector<HTMLSelectElement>("[data-setting-avatar]")?.addEventListener("change", (event) => {
            const value = (event.currentTarget as HTMLSelectElement).value;
            if (["check", "star", "horse", "leaf", "sun", "target"].includes(value)) { host.applyPreference(() => { host.avatar = value; }); host.render(); }
        });
        root.querySelector<HTMLInputElement>("[data-setting-avatar-custom]")?.addEventListener("change", (event) => {
            const value = (event.currentTarget as HTMLInputElement).value.trim().slice(0, 8);
            if (value) { host.applyPreference(() => { host.avatar = value; }); host.render(); }
        });
        root.querySelector<HTMLInputElement>("[data-setting-avatar-file]")?.addEventListener("change", (event) => {
            const input = event.currentTarget as HTMLInputElement;
            const file = input.files?.[0];
            input.value = "";
            if (!file) return;
            host.closeAvatarEditor?.();
            host.closeAvatarEditor = settingsMod.openAvatarEditor(file, root, (image: any) => host.saveAvatarImage(image));
        });
        root.querySelector<HTMLElement>("[data-setting-avatar-edit]")?.addEventListener("click", () => {
            if (!host.avatarImage) return;
            host.closeAvatarEditor?.();
            host.closeAvatarEditor = settingsMod.openAvatarEditor(host.avatarImage, root, (image: any) => host.saveAvatarImage(image));
        });
        root.querySelector<HTMLElement>("[data-setting-avatar-clear]")?.addEventListener("click", (event) => {
            runSettingsAction(event.currentTarget as HTMLElement, () => host.saveAvatarImage(undefined).catch(() => {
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
            host.applyPreference(() => { host.applyViewPreferences(resetViewPreferences(host.collectViewPreferences())); });
            host.render();
        });
        root.querySelector<HTMLElement>("[data-action='reset-all-preferences']")?.addEventListener("click", async (event) => {
            const btn = event.currentTarget as HTMLButtonElement;
            if (btn?.disabled) return;
            if (btn) btn.disabled = true;
            const ok = await openConfirmDialog({ title: t("common.confirm"), message: t("msg.prefsResetConfirm"), danger: true });
            if (btn?.isConnected) btn.disabled = false;
            if (!ok || !settingsRootOpen()) return;
            host.applyPreference(() => { host.applyViewPreferences(resetDisplayPreferences(host.collectViewPreferences())); }, () => showMessage(t("msg.prefsReset")));
            host.render();
        });
        root.querySelector<HTMLElement>("[data-action='review']")?.addEventListener("click", () => host.showReview(root));
        root.querySelector<HTMLElement>("[data-action='restore-backup']")?.addEventListener("click", (event) => runSettingsAction(event.currentTarget as HTMLElement, () => host.restoreLatestBackup()));
        root.querySelectorAll<HTMLElement>("[data-restore-snapshot]").forEach((button) => button.addEventListener("click", () => {
            const index = Number(button.dataset.restoreSnapshot);
            if (Number.isInteger(index)) runSettingsAction(button, () => host.restoreLatestBackup(index), `[data-restore-snapshot='${index}']`);
        }));
        root.querySelector<HTMLElement>("[data-action='export-snapshots']")?.addEventListener("click", (event) => {
            const control = event.currentTarget as HTMLElement;
            runSettingsAction(control, async () => {
                let raw: unknown;
                try {
                    raw = await host.loadData(BACKUP_STORAGE_NAME);
                } catch {
                    host.recordDiagnostic("load-failed", "snapshot-export-load-failed");
                    throw new Error(t("msg.snapshotExportFail"));
                }
                const outcome = await downloadSnapshotHistoryFor(raw);
                if (outcome === "failed") host.recordDiagnostic("save-failed", "snapshot-export-save-failed");
            });
        });
        root.querySelector<HTMLElement>("[data-action='clear-snapshots']")?.addEventListener("click", async (event) => {
            const control = event.currentTarget as HTMLButtonElement;
            if (control.disabled) return;
            control.disabled = true;
            const ok = await openConfirmDialog({ title: t("common.confirm"), message: t("msg.clearSnapshotsConfirm"), danger: true });
            if (control.isConnected) control.disabled = false;
            if (!ok || !settingsRootOpen()) return;
            runSettingsAction(control, () => host.clearSnapshotHistory(), "[data-action='clear-snapshots']");
        });
        root.querySelector<HTMLInputElement>("[data-import-snapshots]")?.addEventListener("change", async (event) => {
            const input = event.currentTarget as HTMLInputElement;
            const file = input.files?.[0];
            if (!file) return;
            if (settingsBusy.has(input)) return;
            settingsBusy.add(input); input.disabled = true; input.setAttribute("aria-busy", "true");
            let importFailurePhase: "parse" | "persist" = "parse";
            try {
                const history = parseStoreSnapshotHistoryExport(await readImportedText(file, "snapshot history", {json: true}));
                if (!await openConfirmDialog({ title: t("common.confirm"), message: t("msg.importSnapshotsConfirm", {count: history.snapshots.length}) })) return;
                importFailurePhase = "persist";
                await host.importSnapshotHistory(history);
                host.render();
            } catch {
                host.recordSnapshotImportFailure(importFailurePhase);
                settingsFeedback(t("msg.importSnapshotsFail"));
            } finally {
                input.value = "";
                settingsBusy.delete(input); input.disabled = false; input.removeAttribute("aria-busy");
                (root.querySelector<HTMLInputElement>("[data-import-snapshots]") || input).focus();
            }
        });
        root.querySelector<HTMLElement>("[data-action='clear-audit']")?.addEventListener("click", (event) => {
            const control = event.currentTarget as HTMLElement;
            runSettingsAction(control, () => host.clearAuditEntries(), "[data-action='clear-audit']:not([disabled])");
        });
        root.querySelector<HTMLElement>("[data-action='export-audit']")?.addEventListener("click", (event) => {
            runSettingsAction(event.currentTarget as HTMLElement, () => downloadStoreAuditFor(host.auditEntries));
        });
        /* T-1362：智能体建议审计导出（版本化诊断 JSON）。 */
        root.querySelector<HTMLElement>("[data-action='export-agent-audit']")?.addEventListener("click", (event) => {
            runSettingsAction(event.currentTarget as HTMLElement, () => {
                if (!host.suggestionWorkflow) return;
                downloadSuggestionAuditFor(host.suggestionWorkflow.envelope, host.suggestionWorkflow.audits);
            });
        });
        /* T-1361：会话诊断导出。R-18.2 · R-A18：裸 confirm 升级为结构化预览——
           按原因码计数、时间范围与内容边界披露，确认后才导出。 */
        root.querySelectorAll<HTMLElement>("[data-action='export-diagnostics']").forEach((control) => control.addEventListener("click", () => {
            const preview = summarizeDiagnosticsPreview(host.diagnostics);
            const codeRows = preview.codes
                .map((entry: any) => `<tr><td>${escapeHtml(t(`diag.${entry.code}`))}</td><td class="num">${entry.count}</td></tr>`)
                .join("");
            const rangeText = preview.count ? `${preview.oldestAt || ""} → ${preview.latestAt || ""}` : t("msg.diagnosticsEmpty");
            const detailRows = preview.details.length
                ? preview.details.map((entry: any) => `<li><strong>${escapeHtml(t(`diag.${entry.code}`))}</strong><small>${escapeHtml(entry.at)}</small><span>${escapeHtml(entry.detail || "")}</span></li>`).join("")
                : `<li class="is-empty">${escapeHtml(t("set.diagPreviewDetailEmpty"))}</li>`;
            const diagHostClass = host.isMobileFrontend ? "lc-checkin-dialog-host lc-checkin-modal-host--mobile" : "lc-checkin-dialog-host";
            const opener = (document.activeElement as HTMLElement | null) || null;
            const diagSurfaceId = "checkin-diagnostics-dialog";
            let unregisterDiagSurface: (() => void) | null = null;
            let unbindDiagViewport: (() => void) | null = null;
            const dialog = new Dialog({
                title: t("set.diagnosticsPreviewTitle"),
                content: `<div class="${diagHostClass}"><div class="lc-checkin__diag-preview" data-diagnostics-preview>${host.isMobileFrontend ? `<div class="lc-checkin__mobile-modal-header"><strong class="lc-checkin__mobile-modal-title">${escapeHtml(t("set.diagnosticsPreviewTitle"))}</strong><button type="button" class="lc-checkin__mobile-modal-close" data-diag-close aria-label="${t("common.close")}">✕</button></div>` : ""}<p class="lc-checkin__journal-hint" role="note">${t("set.diagnosticsBoundary")}</p><table class="lc-checkin__diag-table"><thead><tr><th scope="col">${t("set.diagPreviewCode")}</th><th scope="col">${t("set.diagPreviewCount")}</th></tr></thead><tbody>${codeRows || `<tr><td colspan="2">${t("msg.diagnosticsEmpty")}</td></tr>`}</tbody></table><p class="lc-checkin__diag-range">${t("set.diagnosticsRange", {range: rangeText})}</p><section class="lc-checkin__diag-details"><h4>${t("set.diagPreviewDetail")}</h4><ul data-diagnostics-detail-preview>${detailRows}</ul></section><div class="lc-checkin__journal-actions"><button type="button" class="b3-button" data-diag-cancel>${t("journal.cancel")}</button><button type="button" class="b3-button" data-diag-copy>${t("set.diagnosticsCopy")}</button><button type="button" class="b3-button b3-button--text" data-diag-confirm>${t("common.confirm")}</button></div></div></div>`,
                width: host.isMobileFrontend ? "92vw" : "min(480px, 94vw)",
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
            if (host.resolvedAppearance() === "dark") diagContainer?.classList?.add?.("lc-checkin-dialog--dark");
            if (host.isMobileFrontend) {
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
            dialog.element.addEventListener("pointerdown", (event: any) => {
                const target = event.target as HTMLElement | null;
                diagScrimDown = target === dialog.element || Boolean(target?.classList?.contains("b3-dialog__scrim"));
            });
            dialog.element.addEventListener("click", (event: any) => {
                const target = event.target as HTMLElement | null;
                const upOnScrim = target === dialog.element || Boolean(target?.classList?.contains("b3-dialog__scrim"));
                const startedOnScrim = diagScrimDown;
                diagScrimDown = false;
                if (startedOnScrim && upOnScrim) {
                    dialog.destroy();
                }
            });
            dialog.element.addEventListener("keydown", (event: KeyboardEvent) => {
                if (isImeComposing(event)) return;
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
            dialog.element.querySelectorAll<HTMLElement>("[data-diag-cancel], [data-diag-close]").forEach((btn: any) => btn.addEventListener("click", () => dialog.destroy()));
            dialog.element.querySelector<HTMLElement>("[data-diag-copy]")?.addEventListener("click", async (event: any) => {
                const copyBtn = event?.currentTarget as HTMLElement;
                const copied = await safeCopyText(serializeDiagnostics(host.diagnostics), copyBtn?.ownerDocument);
                if (copied) {
                    if (copyBtn) lvNotify.inline(copyBtn, t("init.diagnosticsCopied"));
                    lvNotify.capsule({source: t("dock.title"), message: t("init.diagnosticsCopied"), level: "success", duration: 2400, archive: false});
                    dialog.destroy();
                } else {
                    showMessage(t("msg.clipboardFail"));
                }
            });
            dialog.element.querySelector<HTMLElement>("[data-diag-confirm]")?.addEventListener("click", () => {
                dialog.destroy();
                downloadDiagnosticsFor(host.diagnostics);
            });
        }));
        root.querySelector<HTMLElement>("[data-action='export-envelope']")?.addEventListener("click", (event) => runSettingsAction(event.currentTarget as HTMLElement, async () => {
            await host.ensureTier2Loaded();
            const [reminderDeliveryRaw, focusDiagnosticsRaw] = await Promise.all([
                host.loadData(REMINDER_DELIVERY_STORAGE_NAME).catch(() => undefined),
                loadCheckinLocalValue(
                    FOCUS_DIAGNOSTICS_STORAGE_NAME,
                    () => host.loadData(FOCUS_DIAGNOSTICS_STORAGE_NAME),
                ).catch(() => undefined),
            ]);
            const envelope = settingsMod.createBackupEnvelopeFromBuckets({
                pluginVersion: PLUGIN_VERSION,
                store: host.cloneStore(),
                viewPreferences: stripWereadSecretFromPreferences(host.collectViewPreferences()),
                userTemplates: host.userTemplates,
                customIconLibrary: host.customIconLibrary,
                journalData: {templates: host.journalCustomTemplates, integration: host.journalIntegrationPref},
                occasionStore: host.occasionStore,
                auditEntries: host.auditEntries,
                reminderActions: host.reminderUserActions,
                suggestionWorkflow: host.suggestionWorkflow,
                reminderDelivery: reminderDeliveryRaw ?? null,
                focusDiagnostics: focusDiagnosticsRaw ?? serializeDockTomatoCompletionIssues(),
                analysisCache: host.analysisHistory,
                includeSensitive: false,
            });
            const outcome = await downloadBackupEnvelopeFor(envelope);
            if (outcome === "failed") {
                host.recordDiagnostic("save-failed", "envelope-export-save-failed");
                settingsFeedback(t("msg.exportSaveFail", {error: t("msg.saveFailedShort")}));
                return;
            }
            const activeItems = host.store.items.filter((item: any) => !item.archived).length;
            const eventCount = host.store.events.length;
            const occasionCount = (host.occasionStore?.occasions || []).filter((occ: any) => occ.enabled).length;
            settingsFeedback(t("msg.exportEnvelopeSuccessDetail", {items: activeItems, events: eventCount, occasions: occasionCount}));
        }));
        root.querySelector<HTMLElement>("[data-action='export-ecosystem-full']")?.addEventListener("click", (event) => runSettingsAction(event.currentTarget as HTMLElement, async () => {
            try {
                await lvBackup.openExportDialog();
            } catch (err) {
                console.error("[siyuan-checkin] 打开全生态备份确认界面失败:", err);
                showMessage(t("msg.ecosystemBackupOpenFail"));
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
                    // 数据安全：本地为空（no_data_skip）或空库护栏拦截（empty_store_refused）属于「已保护」而非失败，
                    // 不要用「备份失败」吓用户，更不要误导用户反复点击。
                    const reason = String(res?.reason || "");
                    const isEmptyGuard = reason === "no_data_skip" || reason === "empty_store_refused";
                    const msg = isEmptyGuard
                        ? t("set.vaultBackupSkippedEmpty")
                        : t("set.vaultBackupFail", {reason: reason || t("msg.saveFailedShort")});
                    lvNotify.capsule({source: t("dock.title"), message: msg, level: isEmptyGuard ? "info" : "warn"});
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
                const text = await readImportedText(file, "checkin backup", {json: true});
                const preflight = settingsMod.preflightUnifiedBackup(text, {normalizeStore, preflightLegacy: preflightJsonRecovery}, summarizeJsonBackup(host.store));
                if (preflight.validationErrors.length) {
                    host.auditEntries = appendStoreAudit(host.auditEntries, {
                        type: "migration",
                        at: new Date().toISOString(),
                        details: {status: "rejected", format: preflight.format, source: "json-import", errors: preflight.validationErrors},
                    });
                    host.recordDiagnostic("migration-rejected", (preflight.validationErrors[0] || "unknown").slice(0, 200));
                    void host.persistAuditBestEffort();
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
                    const bucketList = preflight.bucketPlans.map((b: any) => `• ${b.key}: ${b.description}`).join("\n");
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
                    appearance: host.resolvedAppearance(),
                    palette: host.palette,
                }))) { input.value = ""; return; }

                try {
                    await host.ensureTier2Loaded();
                    const previousReminderActions = [...host.reminderUserActions];
                    const previousSuggestionWorkflow = host.suggestionWorkflow ? {...host.suggestionWorkflow} : undefined;
                    const previousAuditEntries = [...host.auditEntries];
                    const previousAnalysisHistory = [...host.analysisHistory];
                    const previousDeliveryRaw = await host.loadData(REMINDER_DELIVERY_STORAGE_NAME).catch(() => undefined);
                    const previousFocusDiagRaw = await loadCheckinLocalValue(
                        FOCUS_DIAGNOSTICS_STORAGE_NAME,
                        () => host.loadData(FOCUS_DIAGNOSTICS_STORAGE_NAME),
                    ).catch(() => undefined);
                    await withPreMigrationSnapshot(
                        {host: lvSnapshotVault, pluginId: "siyuan-checkin", reason: "备份导入"},
                        async () => {
                            await host.withStorageLock(async () => {
                        const previousStore = host.store;
                        const previousTemplates = host.userTemplates;
                        const previousIcons = host.customIconLibrary;
                        const previousJournalTemplates = host.journalCustomTemplates;
                        const previousJournalIntegration = host.journalIntegrationPref;
                        const previousOccasions = host.occasionStore;
                        const previousPreferences = host.collectViewPreferences();

                        try {
                            const backup = preflight.mainStoreReport;
                            if (backup) {
                                await host.enqueueMutationUnlocked(async () => {
                                    const previous = host.store;
                                    host.store = backup.store;
                                    try {
                                        await host.persist(host.store, {forceSnapshotHistory: true});
                                    } catch (error) {
                                        host.store = previous;
                                        throw error;
                                    }
                                });
                            }

                            if (preflight.format === "envelope" && preflight.rawEnvelope) {
                                const buckets = preflight.rawEnvelope.buckets || {};

                                const templateBucket = buckets["checkin-templates"];
                                if (templateBucket && templateBucket.data && !templateBucket.masked) {
                                    const rawList = Array.isArray(templateBucket.data)
                                        ? templateBucket.data.map((item: any) => normalizeUserTemplate(item)).filter((item: any): item is UserTemplate => Boolean(item))
                                        : [];
                                    const resolution = preflight.bucketPlans.find((b: any) => b.key === "checkin-templates")?.resolution || "overwrite";
                                    const newTemplates = resolution === "merge" ? mergeUserTemplates(host.userTemplates, rawList) : rawList;
                                    await host.saveData(USER_TEMPLATES_NAME, newTemplates);
                                    host.userTemplates = newTemplates;
                                }

                                const iconBucket = buckets["checkin-custom-icon-library"];
                                if (iconBucket && iconBucket.data && !iconBucket.masked) {
                                    const rawIcons = normalizeCustomIconLibrary(iconBucket.data);
                                    const resolution = preflight.bucketPlans.find((b: any) => b.key === "checkin-custom-icon-library")?.resolution || "overwrite";
                                    const newIcons = resolution === "merge" ? normalizeCustomIconLibrary([...host.customIconLibrary, ...rawIcons]) : rawIcons;
                                    await host.saveData(CUSTOM_ICON_LIBRARY_NAME, newIcons);
                                    host.customIconLibrary = newIcons;
                                }

                                const journalBucket = buckets["checkin-journal-data"];
                                if (journalBucket && journalBucket.data && !journalBucket.masked) {
                                    const raw = journalBucket.data as {templates?: unknown; integration?: unknown};
                                    const templates = normalizeCustomJournalTemplates(raw.templates);
                                    const integration = normalizeJournalIntegration(raw.integration);
                                    await host.saveData(JOURNAL_DATA_NAME, {templates, integration});
                                    host.journalCustomTemplates = templates;
                                    host.journalIntegrationPref = integration;
                                    host.lastPersistedJournalTemplates = templates.map((e: any) => ({...e, questions: e.questions.map((q: any) => ({...q}))}));
                                    host.lastPersistedJournalIntegration = {...integration};
                                }

                                const occasionBucket = buckets["checkin-occasion-store"];
                                if (occasionBucket && occasionBucket.data && !occasionBucket.masked) {
                                    const newOccasions = normalizeOccasionStore(occasionBucket.data);
                                    await host.saveData(OCCASIONS_STORAGE_NAME, newOccasions);
                                    host.occasionStore = newOccasions;
                                }

                                const reminderActionsBucket = buckets["checkin-reminder-actions"];
                                if (reminderActionsBucket && reminderActionsBucket.data && !reminderActionsBucket.masked) {
                                    const incomingActions = Array.isArray(reminderActionsBucket.data)
                                        ? normalizeReminderUserActions(reminderActionsBucket.data as ReminderUserAction[])
                                        : deserializeReminderUserActions(String(reminderActionsBucket.data));
                                    const resolution = preflight.bucketPlans.find((b: any) => b.key === "checkin-reminder-actions")?.resolution || "overwrite";
                                    const nextActions = resolution === "merge"
                                        ? mergeReminderUserActions(host.reminderUserActions, incomingActions)
                                        : incomingActions;
                                    await host.saveData(REMINDER_ACTIONS_NAME, serializeReminderUserActions(nextActions));
                                    host.reminderUserActions = nextActions;
                                }

                                const workflowBucket = buckets["checkin-suggestion-workflow"];
                                if (workflowBucket && workflowBucket.data && !workflowBucket.masked) {
                                    const rawWorkflow = typeof workflowBucket.data === "string"
                                        ? deserializeSuggestionWorkflow(workflowBucket.data, host.store.items)
                                        : normalizeSuggestionWorkflow(workflowBucket.data, host.store.items);
                                    if (rawWorkflow) {
                                        const resolution = preflight.bucketPlans.find((b: any) => b.key === "checkin-suggestion-workflow")?.resolution || "overwrite";
                                        const nextWorkflow = resolution === "merge" && host.suggestionWorkflow
                                            ? mergeSuggestionWorkflows(host.suggestionWorkflow, rawWorkflow)
                                            : rawWorkflow;
                                        if (nextWorkflow) {
                                            await host.saveData(SUGGESTION_WORKFLOW_STORAGE_NAME, serializeSuggestionWorkflow(nextWorkflow));
                                            host.suggestionWorkflow = nextWorkflow;
                                        }
                                    }
                                }

                                const auditBucket = buckets["checkin-audit"];
                                if (auditBucket && auditBucket.data && !auditBucket.masked && Array.isArray(auditBucket.data)) {
                                    const nextAudit = mergeStoreAudits(host.auditEntries, normalizeStoreAudit(auditBucket.data));
                                    await host.saveData(AUDIT_STORAGE_NAME, nextAudit);
                                    host.auditEntries = nextAudit;
                                }

                                const focusDiagBucket = buckets["checkin-focus-diagnostics"];
                                if (focusDiagBucket && focusDiagBucket.data && !focusDiagBucket.masked) {
                                    const rawDiag = typeof focusDiagBucket.data === "string"
                                        ? focusDiagBucket.data
                                        : JSON.stringify(focusDiagBucket.data);
                                    await saveCheckinLocalValue(FOCUS_DIAGNOSTICS_STORAGE_NAME, rawDiag);
                                }

                                const deliveryBucket = buckets["checkin-reminder-delivery"];
                                if (deliveryBucket && deliveryBucket.data && !deliveryBucket.masked) {
                                    const rawDelivery = typeof deliveryBucket.data === "string"
                                        ? deliveryBucket.data
                                        : JSON.stringify(deliveryBucket.data);
                                    await host.saveData(REMINDER_DELIVERY_STORAGE_NAME, rawDelivery);
                                    await refreshReminderDeliveryStateFor(host as unknown as ReminderDeliveryHost);
                                }

                                const analysisBucket = buckets["agent-analysis-cache"];
                                if (analysisBucket && analysisBucket.data && !analysisBucket.masked && Array.isArray(analysisBucket.data)) {
                                    const nextAnalysis = mergeAnalysisSnapshots(host.analysisHistory, analysisBucket.data as AgentAnalysisSnapshot[]);
                                    await saveCheckinLocalValue(AGENT_ANALYSIS_CACHE_KEY, nextAnalysis);
                                    host.analysisHistory = nextAnalysis;
                                }

                                const prefBucket = buckets["checkin-view-preferences"];
                                if (prefBucket && prefBucket.data && !prefBucket.masked) {
                                    const newPrefs = normalizeViewPreferences(prefBucket.data);
                                    const sanitizedPrefs = stripWereadSecretFromPreferences(newPrefs);
                                    await host.saveData(VIEW_PREFERENCES_NAME, sanitizedPrefs);
                                    host.applyViewPreferences(newPrefs);
                                    if (newPrefs.wereadIntegration.apiKey) {
                                        void host.migrateLegacyWereadSecret(newPrefs.wereadIntegration.apiKey);
                                    }
                                }
                            }
                        } catch (error) {
                            host.store = previousStore;
                            host.userTemplates = previousTemplates;
                            host.customIconLibrary = previousIcons;
                            host.journalCustomTemplates = previousJournalTemplates;
                            host.journalIntegrationPref = previousJournalIntegration;
                            host.occasionStore = previousOccasions;
                            host.applyViewPreferences(previousPreferences);
                            host.reminderUserActions = previousReminderActions;
                            host.suggestionWorkflow = previousSuggestionWorkflow;
                            host.auditEntries = previousAuditEntries;
                            host.analysisHistory = previousAnalysisHistory;

                            try {
                                await host.saveData(STORAGE_NAME, previousStore);
                                await host.saveData(USER_TEMPLATES_NAME, previousTemplates);
                                await host.saveData(CUSTOM_ICON_LIBRARY_NAME, previousIcons);
                                await host.saveData(JOURNAL_DATA_NAME, {templates: previousJournalTemplates, integration: previousJournalIntegration});
                                await host.saveData(OCCASIONS_STORAGE_NAME, previousOccasions);
                                await host.saveData(REMINDER_ACTIONS_NAME, serializeReminderUserActions(previousReminderActions));
                                if (previousSuggestionWorkflow) await host.saveData(SUGGESTION_WORKFLOW_STORAGE_NAME, serializeSuggestionWorkflow(previousSuggestionWorkflow));
                                await host.saveData(AUDIT_STORAGE_NAME, previousAuditEntries);
                                await saveCheckinLocalValue(AGENT_ANALYSIS_CACHE_KEY, previousAnalysisHistory);
                                if (previousDeliveryRaw !== undefined) await host.saveData(REMINDER_DELIVERY_STORAGE_NAME, previousDeliveryRaw);
                                if (previousFocusDiagRaw !== undefined) await saveCheckinLocalValue(FOCUS_DIAGNOSTICS_STORAGE_NAME, previousFocusDiagRaw);
                                await host.saveData(VIEW_PREFERENCES_NAME, stripWereadSecretFromPreferences(previousPreferences));
                            } catch {
                                // best-effort disk rollback
                            }
                            throw error;
                        }
                            });
                        },
                    );
                } catch {
                    host.auditEntries = appendStoreAudit(host.auditEntries, {
                        type: "migration",
                        at: new Date().toISOString(),
                        details: {status: "rejected", format: preflight.format, source: "unified-backup-import", error: "persist-failed"},
                    });
                    host.recordDiagnostic("save-failed", "backup-recovery-persist-failed");
                    await host.persistAuditBestEffort();
                    settingsFeedback(t("msg.restoreFailed"));
                    return;
                }

                if (preflight.format === "legacy-store") {
                    const backup = preflight.mainStoreReport!;
                    host.auditEntries = appendStoreAudit(host.auditEntries, {
                        type: "migration",
                        at: new Date().toISOString(),
                        details: buildRecoveryAuditDetails("json-import", {report: backup, assessment: assessJsonMigration(backup), validationErrors: []}, "accepted"),
                    });
                    await host.persistAuditBestEffort();
                    settingsFeedback(t("msg.jsonRestored", {items: backup.summary.itemCount, events: backup.summary.eventCount, repaired: backup.repaired ? t("msg.jsonRepaired") : ""}));
                } else {
                    const applied = preflight.bucketPlans.filter((b: any) => b.present && b.resolution !== "skip").map((b: any) => b.key);
                    const skipped = preflight.bucketPlans.filter((b: any) => !b.present || b.resolution === "skip").map((b: any) => b.key);
                    host.auditEntries = appendStoreAudit(host.auditEntries, {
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
                    await host.persistAuditBestEffort();
                    settingsFeedback(t("msg.envelopeRestored", {applied: applied.length, skipped: skipped.length}));
                }
                host.invalidateSummary();
                clearAnchorResolveCache();
                host.render();
            } catch (error) {
                const failureKind = classifyJsonRecoveryError(error);
                host.auditEntries = appendStoreAudit(host.auditEntries, {type: "migration", at: new Date().toISOString(), details: {status: "rejected", source: "json-import", failureKind}});
                host.recordDiagnostic("migration-rejected", failureKind);
                void host.persistAuditBestEffort();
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
                host.recordDiagnostic("save-failed", "csv-template-save-failed");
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
                const parsed = parseCheckinCsv(await readImportedText(file, "CSV import", {maxChars: IMPORT_SECURITY_LIMITS.maxCsvChars}));
                const names = [...new Set(parsed.rows.map((row: any) => row.name))];
                if (!parsed.rows.length) {
                    if (parsed.invalid && parsed.errors.length) {
                        const detail = parsed.errors.map((entry: any) => t("msg.csvErrorLine", entry)).join("；");
                        settingsFeedback(t("msg.csvErrorDetail", {count: parsed.invalid, detail}) + (parsed.errors.length > 5 ? "…" : ""));
                    } else showMessage(t("msg.csvEmpty"));
                    return;
                }
                const skip = parsed.invalid;
                if (parsed.truncated) showMessage(t("msg.csvTruncated"), 4200);
                if (parsed.errors.length) {
                    const detail = parsed.errors.slice(0, 5).map((e: any) => t("msg.csvErrorLine", e)).join("；");
                    settingsFeedback(t("msg.csvErrorDetail", {count: parsed.invalid, detail}) + (parsed.invalid > 5 ? "…" : ""));
                }
                if (!(await openConfirmDialog({
                    title: t("common.confirm"),
                    message: t("msg.csvConfirm", {items: names.length, events: parsed.rows.length, skipped: skip}),
                    appearance: host.resolvedAppearance(),
                    palette: host.palette,
                }))) { input.value = ""; return; }
                importFailurePhase = "persist";
                const report = await host.enqueueMutation(async () => {
                    const previousStore = host.store;
                    try {
                        const report = host.importCsvRows(parsed.rows);
                        await host.persist(host.store, {forceSnapshotHistory: true});
                        return report;
                    } catch (error) {
                        /* T-1798：持久化失败统一回滚导入内存。 */
                        host.store = previousStore;
                        throw error;
                    }
                });
                host.invalidateSummary();
                clearAnchorResolveCache();
                showMessage(t("msg.csvDone", {items: report.itemsCreated, events: report.eventsCreated, duplicates: report.duplicates}));
                host.render();
            } catch (error) {
                host.recordImportFailure("csv-import", importFailurePhase);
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
                const texts = await Promise.all(files.map((file) => readImportedText(file, "Loop CSV import", {maxChars: IMPORT_SECURITY_LIMITS.maxCsvChars})));
                const firstCell = (text: string) => (text.replace(/^\uFEFF/, "").split(/\r?\n/)[0] || "").split(",")[0].trim().toUpperCase();
                const habitsCsv = texts.find((text) => firstCell(text) === "POSITION");
                const checkmarksCsv = texts.find((text) => firstCell(text) === "DATE");
                if (!checkmarksCsv && !habitsCsv) { showMessage(t("msg.loopBadHeader")); return; }
                const plan = settingsMod.buildLoopImportPlan(habitsCsv, checkmarksCsv || "");
                if (!plan.habits.length) { showMessage(t("msg.loopNoItems")); return; }
                /* T-1427 · R-30.4：应用前统一预览——重名合并与语义损耗先行声明。 */
                const loopPreview = summarizeImportPreview(buildLoopImportPreview(plan, host.store.items.filter((item: any) => !item.archived).map((item: any) => item.name)));
                /* T-1463 · R-A15：未识别列名在确认时点名（源文件不动，仅不参与导入）。 */
                const unknownColumnsNote = plan.unknownColumns.length ? t("msg.importUnknownColumns", {names: plan.unknownColumns.join("、")}) : "";
                const loopWarn = (loopPreview.conflictCount ? t("msg.importConflictsWarn", {n: loopPreview.conflictCount}) : "") + (loopPreview.lossyCount ? t("msg.importLossyNote", {n: loopPreview.lossyCount}) : "") + unknownColumnsNote;
                /* T-1522 重名冲突主动选择：有同名冲突时先出逐项决策面板，不再直接确认导入。 */
                const conflictDecisions = planImportConflicts(
                    plan.habits.map((habit: any) => ({name: habit.name, kind: habit.measurable ? "quantity" : "binary", unit: habit.measurable ? (habit.unit || "次") : "次", dateCount: plan.rows.filter((row: any) => row.name === habit.name).length})),
                    host.store.items.map((item: any) => ({id: item.id, name: item.name, kind: item.kind, unit: item.unit, archived: item.archived})),
                );
                if (conflictDecisions.length) {
                    settings.importConflictSession = {format: "loop-csv", loopPlan: plan, obsidianPlan: undefined, decisions: conflictDecisions};
                    host.syncSettingsCompatibilityForRoot(root);
                    host.render(root);
                    return;
                }
                if (!(await openConfirmDialog({
                    title: t("common.confirm"),
                    message: t("msg.loopConfirm", {habits: plan.habits.length, events: plan.rows.length, numerical: plan.measurableNames.length, skipDays: plan.skipDays}) + loopWarn,
                    appearance: host.resolvedAppearance(),
                    palette: host.palette,
                }))) { input.value = ""; return; }
                importFailurePhase = "persist";
                const report = await host.enqueueMutation(async () => {
                    const previousStore = host.store;
                    try {
                        const report = host.importLoopPlan(plan);
                        await host.persist(host.store, {forceSnapshotHistory: true});
                        return report;
                    } catch (error) {
                        /* T-1798：持久化失败统一回滚导入内存。 */
                        host.store = previousStore;
                        throw error;
                    }
                });
                host.invalidateSummary();
                clearAnchorResolveCache();
                showMessage(t("msg.loopDone", {items: report.itemsCreated, events: report.eventsCreated, duplicates: report.duplicates}));
                host.render();
            } catch (error) {
                host.recordImportFailure("loop-import", importFailurePhase);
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
                const parsed = await Promise.all(files.map(async (file) => ({file, text: await readImportedText(file, "Obsidian habit", {maxChars: IMPORT_SECURITY_LIMITS.maxObsidianFileChars})})));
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
                const obsidianPreview = summarizeImportPreview(buildObsidianImportPreview(plan, host.store.items.filter((item: any) => !item.archived).map((item: any) => item.name)));
                const obsidianWarn = (obsidianPreview.conflictCount ? t("msg.importConflictsWarn", {n: obsidianPreview.conflictCount}) : "") + (obsidianPreview.lossyCount ? t("msg.importLossyNote", {n: obsidianPreview.lossyCount}) : "");
                /* T-1522 重名冲突主动选择：有同名冲突时先出逐项决策面板，不再直接确认导入。 */
                const conflictDecisions = planImportConflicts(
                    plan.habits.map((habit: any) => ({name: settingsMod.obsidianHabitName(habit), kind: "binary", unit: "次", dateCount: habit.dates.length})),
                    host.store.items.map((item: any) => ({id: item.id, name: item.name, kind: item.kind, unit: item.unit, archived: item.archived})),
                );
                if (conflictDecisions.length) {
                    settings.importConflictSession = {format: "obsidian-habits", loopPlan: undefined, obsidianPlan: plan, skippedFiles: skipped, decisions: conflictDecisions};
                    host.syncSettingsCompatibilityForRoot(root);
                    host.render(root);
                    return;
                }
                if (!(await openConfirmDialog({
                    title: t("common.confirm"),
                    message: t("msg.obsidianConfirm", {habits: plan.habits.length, events: plan.totalDates}) + obsidianWarn,
                    appearance: host.resolvedAppearance(),
                    palette: host.palette,
                }))) { input.value = ""; return; }
                importFailurePhase = "persist";
                const report = await host.enqueueMutation(async () => {
                    const previousStore = host.store;
                    try {
                        const report = importObsidianHabitsInto(host.store, plan);
                        host.store = report.store;
                        await host.persist(host.store, {forceSnapshotHistory: true});
                        return {itemsCreated: report.itemsCreated, eventsCreated: report.eventsCreated, duplicates: report.duplicates};
                    } catch (error) {
                        /* T-1798：持久化失败统一回滚导入内存。 */
                        host.store = previousStore;
                        throw error;
                    }
                });
                host.invalidateSummary();
                clearAnchorResolveCache();
                showMessage(t("msg.obsidianDone", {items: report.itemsCreated, events: report.eventsCreated, duplicates: report.duplicates}));
                if (skipped) showMessage(t("msg.obsidianSkippedFiles", {n: skipped}));
                host.render();
            } catch (error) {
                host.recordImportFailure("obsidian-import", importFailurePhase);
                settingsFeedback(t(importFailurePhase === "persist" ? "msg.importPersistFail" : "msg.importParseFail"));
            } finally {
                input.value = ""; settingsBusy.delete(input); input.disabled = false; input.removeAttribute("aria-busy");
                (root.querySelector<HTMLInputElement>("[data-import-obsidian]") || input).focus();
            }
        });

        root.querySelector<HTMLElement>("[data-action='export-loop']")?.addEventListener("click", (event) => {
            runSettingsAction(event.currentTarget as HTMLElement, async () => {
                const report = await host.downloadLoopExport();
                if (report.failed > 0) {
                    host.recordDiagnostic("save-failed", "loop-export-save-failed");
                    showMessage(t("msg.loopExportPartial", {failed: report.failed, total: report.files}), 7000, "error");
                }
            });
        });

        root.querySelector<HTMLElement>("[data-action='export-obsidian']")?.addEventListener("click", (event) => {
            runSettingsAction(event.currentTarget as HTMLElement, async () => {
                const report = await downloadObsidianExportFor(host.store);
                if (report.failed > 0) {
                    host.recordDiagnostic("save-failed", "obsidian-export-save-failed");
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
            if (scaleRow) scaleRow.hidden = host.dialogSizeMode !== "percent";
            if (fixedRow) fixedRow.hidden = host.dialogSizeMode !== "fixed";
            if (resetRow) resetRow.hidden = host.dialogSizeMode !== "auto" || (!host.dialogRect && !host.dialogOffset);
        };
        modeSelect?.addEventListener("change", (event) => {
            const value = (event.currentTarget as HTMLSelectElement).value;
            if (value === "auto" || value === "percent" || value === "fullscreen" || value === "fixed") {
                host.applyPreference(() => {
                    host.dialogSizeMode = value;
                });
                syncDialogRows();
                host.render();
            }
        });
        root.querySelector<HTMLElement>("[data-action='reset-dialog-frame']")?.addEventListener("click", () => {
            host.applyPreference(() => {
                host.dialogRect = undefined;
                host.dialogOffset = undefined;
            });
            host.render();
        });
        root.querySelector<HTMLInputElement>("[data-setting-dialog-scale]")?.addEventListener("change", (event) => {
            const value = Number((event.currentTarget as HTMLInputElement).value);
            if (Number.isFinite(value)) { host.applyPreference(() => { host.dialogScale = Math.min(100, Math.max(50, Math.round(value))); }); host.render(); }
        });
        const bindFixedInput = (selector: string, key: "width" | "height") => {
            root.querySelector<HTMLInputElement>(selector)?.addEventListener("change", (event) => {
                const value = Number((event.currentTarget as HTMLInputElement).value);
                if (Number.isFinite(value)) {
                    host.applyPreference(() => {
                        host.dialogFixedSize = {...host.dialogFixedSize, [key]: key === "width" ? Math.min(2560, Math.max(320, Math.round(value))) : Math.min(2048, Math.max(240, Math.round(value)))};
                    });
                }
            });
        };
        bindFixedInput("[data-setting-dialog-width]", "width");
        bindFixedInput("[data-setting-dialog-height]", "height");

        /* 分类栏与右侧卡片双向同步：桌面纵向 rail、移动端横向 sticky
           rail 共用同一绑定，并在下次重渲染前由 renderInto 释放。 */
        host.settingsNavigationCleanups.set(root, settingsMod.bindSettingsNavigationFor(root, {
            reducedMotion: host.reducedMotion,
            searchSession: host.settingsStateForRoot(root).searchSession,
        }));
        const pendingGroup = host.pendingSettingsGroup.get(root);
        if (pendingGroup) {
            host.pendingSettingsGroup.delete(root);
            root.querySelector<HTMLButtonElement>(`[data-settings-nav="${pendingGroup}"]`)?.click?.();
            const heading = root.querySelector<HTMLElement>(`[data-settings-group="${pendingGroup}"] h2`);
            if (heading) {
                heading.setAttribute("tabindex", "-1");
                heading.focus({preventScroll: true});
            }
        }
    }
