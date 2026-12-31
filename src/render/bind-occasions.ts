/* 事项页事件绑定：从 index.ts 外置（T-022）。
   宿主成员经 BindOccasionsHost 结构化接口声明。 */
import { isImeComposing } from "./core/lv-ime";
import {t} from "../i18n";
import {dateKey} from "../model";
import {currentCalendarDate, escapeHtml, isValidLocalDateInput} from "../shared";
import {daysBetweenHalfOpen} from "../date-keys";
import {cleanOccasionBlockRef, deleteOccasion, findSimilarOccasions, formatQuickOccasionPreview, getOccurrenceDate, normalizeOccasion, occasionTemplateName, OCCASION_TEMPLATES, parseQuickOccasionInput} from "../occasions";
import {buildOccurrencePreview} from "../features/occasion-preview";
import {formSignatureFromData, isEditorFormDirty} from "../features/editor-draft";
import {formatLunar, solarToLunar} from "../lunar";
import {applyOccasionValidationFeedback} from "../features/a11y-focus-announcer";
import { showMessage, openConfirmDialog } from "./notice";
import {lvNotify, lvSurfaceStack} from "./lv-notice-kit";
import type {Occasion, OccasionCategory, OccasionStore, OccasionTemplateCategory} from "../occasions";
import {captureOccasionDraftFor, isCurrentOccasionFormSession, isOccasionsRootOpen, nextOccasionFormSession, readOccasionsRootContext, writeOccasionsRootContext, type OccasionsRootContext} from "./occasion-session";

/* T-2040：页头工具面板的 document/window 级监听与滚动锁；按 root 保存，重绑或卸载时释放。
   多个表面可能同时挂载：Esc 只关最后打开的那个。 */
interface OccasionToolsLayer {
    panel: HTMLElement;
    isOpen(): boolean;
    close(returnFocus: boolean): void;
}
const occToolsCleanups = new Map<HTMLElement, () => void>();
const occToolsLayers = new Map<HTMLElement, OccasionToolsLayer>();
/* 打开顺序栈：Esc 只关最后打开的面板（侧栏 / 页签可能各有一个）。 */
const occToolsOrder: HTMLElement[] = [];
/* T-2040（Esc 第二轮）：面板还要在 lv-kit 表面栈里占一层。
   lv-kit 的窗口捕获 Esc 在部分触发顺序下先于本模块的通道执行，且 dismiss 后会
   stopImmediatePropagation——只靠本模块的捕获通道并不保证跑到（真机 6807 上表现为
   快速弹窗被 lv-kit 先关掉、面板还是 open）。面板按 300 档入栈（高于快速弹窗等 200 档），
   Esc 由表面栈先关面板并 return true，弹窗与其它表面保留。 */
const OCC_TOOLS_SURFACE_PRIORITY = 300;
let occToolsSurfaceSeq = 0;

function topOpenOccasionToolsLayer(): OccasionToolsLayer | null {
    for (let index = occToolsOrder.length - 1; index >= 0; index--) {
        const root = occToolsOrder[index];
        const layer = occToolsLayers.get(root);
        if (!layer || root.isConnected === false || !layer.isOpen()) {
            occToolsOrder.splice(index, 1);
            continue;
        }
        return layer;
    }
    return null;
}

/* 面板之上若还有别的模态层（确认框 / 命令面板）持有焦点，Esc 归它，面板不能吞掉这次按键。 */
function hasModalLayerAbove(panel: HTMLElement): boolean {
    if (typeof document === "undefined") return false;
    const active = document.activeElement as HTMLElement | null;
    const layer = active?.closest?.('[aria-modal="true"]') ?? null;
    if (!layer || layer === panel) return false;
    return !layer.contains(panel);
}

/* 单一 Esc 通道，模块加载即注册：面板打开时它先于弹窗 / 表面栈的 Esc 监听执行，
   因此「Esc 只关面板、弹窗保留」不依赖谁先绑定监听（快速弹窗可能在面板绑定之前就注册了）。 */
let occToolsEscapeBound = false;
let occToolsEscapeHandler: ((event: KeyboardEvent) => void) | null = null;

function ensureOccasionToolsEscapeChannel(): void {
    if (occToolsEscapeBound || typeof window === "undefined" || typeof window.addEventListener !== "function") return;
    occToolsEscapeBound = true;
    occToolsEscapeHandler = (event: KeyboardEvent) => {
        if (isImeComposing(event)) return;
        if (event.key !== "Escape" || event.defaultPrevented) return;
        const layer = topOpenOccasionToolsLayer();
        if (!layer || hasModalLayerAbove(layer.panel)) return;
        event.preventDefault();
        event.stopPropagation();
        (event as KeyboardEvent & {stopImmediatePropagation?(): void}).stopImmediatePropagation?.();
        layer.close(true);
    };
    window.addEventListener("keydown", occToolsEscapeHandler, true);
}

ensureOccasionToolsEscapeChannel();

/** OPT-02：插件卸载时撤掉模块级 Esc 通道与所有面板的 document/window 监听，
    避免打卡插件卸载后继续劫持其它仓的 Esc。可重复调用。 */
export function disposeOccasionToolsBindings(): void {
    if (occToolsEscapeHandler && typeof window !== "undefined" && typeof window.removeEventListener === "function") {
        window.removeEventListener("keydown", occToolsEscapeHandler, true);
    }
    occToolsEscapeHandler = null;
    occToolsEscapeBound = false;
    for (const root of [...occToolsCleanups.keys()]) {
        try {
            occToolsCleanups.get(root)?.();
        } catch { /* 单个面板清理失败不能阻塞卸载 */ }
    }
    occToolsCleanups.clear();
    occToolsLayers.clear();
    occToolsOrder.length = 0;
}

export interface BindOccasionsHost {
    disposed?: boolean;
    disposing?: boolean;
    occasionStore: OccasionStore;
    occasionActionBusyIds?: Set<string>;
    hasRootContext?(root: HTMLElement): boolean;
    renderOccasionSurfaces?(): void;
    /** T-1583：reduced-motion 与设置页同源，滚动降级 instant。 */
    reducedMotion?: boolean;
    /** T-1613：仅移动端在展开表单后滚动定位（桌面表单常驻可见无需滚动）。 */
    isMobileFrontend?: boolean;
    editingOccasionId?: string;
    /** T-1708（D-354）：事项表单草稿——输入即快照进宿主态，远端重载整页重绘后由
        绑定期恢复（值/编辑目标匹配时）；baseUpdatedAt 用于检测远端更新同事项的
        冲突（confirm：保留草稿继续编辑 / 载入远端数据）。不跨插件重载保留。 */
    occasionDraft?: {editingId?: string; baseUpdatedAt?: string; values: Array<[string, string]>};
    /** T-1714：搜索渲染的卸载门（拆卸期不再重绘）。 */
    /** T-1716：规则预览折叠态（会话态，跨重绘保留）。 */
    occasionPreviewOpen?: boolean;
    occasionSearchQuery: string;
    occasionStatusFilter: "all" | "enabled" | "disabled";
    occasionKindFilter: "all" | OccasionCategory;
    occasionTimeFilter: "all" | "today" | "missed" | "upcoming" | "ended";
    /** T-1715：排序模式（缺省 next=近到远既有口径）。 */
    occasionSortMode?: "next" | "name" | "updated";
    occasionTemplatesOpen: boolean;
    occasionTemplateCategory: "recommended" | OccasionTemplateCategory;
    occasionStateForRoot?(root: HTMLElement): OccasionsRootContext;
    setOccasionStateForRoot?(root: HTMLElement, patch: Partial<OccasionsRootContext>): void;
    isSurfaceRoot?(root: HTMLElement, page?: string): boolean;
    pageForRoot?(root: HTMLElement): string;
    bindDialogClose(root: HTMLElement): void;
    bindMobileNav(root: HTMLElement): void;
    showToday(root?: HTMLElement): void;
    showReview?(root?: HTMLElement): void;
    showInsights?(item?: any, root?: HTMLElement): void;
    showMore?(root?: HTMLElement): void;
    returnPageForRoot?(root: HTMLElement): "today" | "review" | "insights" | "more" | undefined;
    render(root?: HTMLElement): void;
    enqueueMutation<T>(operation: () => Promise<T>): Promise<T>;
    createOccasionLinkedItem(occasionId: string, root?: HTMLElement): Promise<unknown>;
    updateOccasion(item: {enabled: boolean} & Record<string, unknown>, root?: HTMLElement): Promise<unknown>;
    persistOccasions(root?: HTMLElement): Promise<void>;
    /** T-1494：按发生日期标记完成（错过补标记复用既有通道）。 */
    setOccasionCompleted(id: string, occurrenceDate: string, completed: boolean, root?: HTMLElement): Promise<boolean>;
    /** T-1720（D-363）：关联项目徽章点击进该项目编辑器（宿主跨页编辑，返回回事项页）。 */
    showEditorForLinkedItem?(itemId: string, root?: HTMLElement): void;
    /** T-1720：关联项目上下文（宿主打卡 store 投影）。 */
    linkedItems?: Array<{id: string; name: string; linkedOccasionId: string; archived: boolean}>;
    /** T-1494：单次实例改期（宿主走 setOccasionOverride 既有持久化通道）。 */
    saveOccasionOverride?(id: string, originalDate: string, newDate?: string, root?: HTMLElement): Promise<void>;
    syncOccasionLunarHint(form: HTMLFormElement | null): void;
    saveOccasionForm(data: FormData, root?: HTMLElement): Promise<unknown>;
    exportOccasionsIcs?(): Promise<unknown> | void;
    /** T-2020/T-2024：一句话闪电新建事项并自动同步至思源文档。 */
    quickCreateOccasion?(rawText: string, root?: HTMLElement): Promise<boolean>;
    /** T-2021：删除事项后清理镜像思源任务块。 */
    onOccasionDeleted?(occasionId: string, blockId?: string): Promise<void> | void;
    /** T-2021：一键同步全部事项至《📅 小驴事项簿》。 */
    syncAllOccasionsToBook?(showToast?: boolean): Promise<unknown>;
    /** T-2021/T-2022：打开《📅 小驴事项簿》文档。 */
    openOccasionBookDoc?(): Promise<void> | void;
    /** T-2022：打开 Task Horizon 指定视图（日历/看板），不可用时优雅回退至《📅 小驴事项簿》。 */
    openOccasionTaskHorizonView?(viewType: "calendar" | "kanban"): Promise<void> | void;
    /** T-2023：打开事项绑定的思源正文块或任务块。 */
    openOccasionBlock?(blockId: string): Promise<void> | void;
    /** T-2023：浮动预览事项绑定的思源准备笔记引文。 */
    peekOccasionBlock?(blockId: string): Promise<void> | void;
    /** T-2033：从「小驴人脉」一键同步生日联系人至事项簿。 */
    syncBirthdaysFromContacts?(root?: HTMLElement): Promise<unknown>;
    /** T-2034：打开小驴管家到期提醒。 */
    openButlerReminders?(): Promise<void> | void;
    /** 联邦只读人脉生日直接发送已祝贺回执（防重复提醒）。 */
    greetFederatedContact?(docId: string, name: string, occurrenceDate: string, root?: HTMLElement): Promise<boolean>;
    /** 导入标准 .ics 日历文件。 */
    importOccasionsIcs?(icsContent: string, root?: HTMLElement): Promise<unknown>;
}

export function bindOccasionsHandlers(root: HTMLElement, host: BindOccasionsHost): void {
    /* 插件重载后模块缓存可能复用：绑定入口再确保一次 Esc 通道，dispose 后可重新挂上。 */
    ensureOccasionToolsEscapeChannel();
    const state = readOccasionsRootContext(host, root);
    const boundPage = host.pageForRoot ? host.pageForRoot(root) : "occasions";
    const isCurrentSurface = () => !host.disposed && !host.disposing && root.isConnected !== false
        && boundPage === "occasions"
        && (host.isSurfaceRoot ? host.isSurfaceRoot(root, "occasions") : (!host.pageForRoot || host.pageForRoot(root) === boundPage));
    const currentState = () => readOccasionsRootContext(host, root);
    const writeState = (patch: Partial<OccasionsRootContext>) => writeOccasionsRootContext(host, root, patch);
    const renderRoot = () => { if (isCurrentSurface()) host.render(root); };
    const runOccasionAction = (id: string, button: HTMLElement, operation: () => Promise<unknown> | unknown) => {
        const sharedBusyIds = host.occasionActionBusyIds ??= new Set<string>();
        const state = currentState();
        if (sharedBusyIds.has(id)) return;
        sharedBusyIds.add(id);
        const busyIds = new Set(state.occasionActionBusyIds);
        busyIds.add(id);
        writeState({occasionActionBusyIds: busyIds});
        const row = button.closest?.<HTMLElement>(".lc-checkin__occasion-manager-row") ?? null;
        const controls = row ? [...row.querySelectorAll<HTMLButtonElement>("button")] : [button as HTMLButtonElement];
        const disabledBefore = controls.map(control => control.disabled);
        controls.forEach(control => { control.disabled = true; });
        row?.setAttribute("aria-busy", "true");
        const refreshOccasionSurfaces = () => host.renderOccasionSurfaces ? host.renderOccasionSurfaces() : host.render(root);
        refreshOccasionSurfaces();
        void Promise.resolve().then(operation).catch(() => {
            if (isCurrentSurface()) showMessage(t("msg.saveFailedShort"));
        }).finally(() => {
            sharedBusyIds.delete(id);
            const rootRegistered = host.hasRootContext ? host.hasRootContext(root) : root.isConnected !== false;
            if (rootRegistered) {
                const current = currentState();
                const remaining = new Set(current.occasionActionBusyIds);
                remaining.delete(id);
                const deleting = new Set(current.deletingOccasionIds);
                deleting.delete(id);
                writeState({occasionActionBusyIds: remaining, deletingOccasionIds: deleting});
            }
            refreshOccasionSurfaces();
            if (!isCurrentSurface()) return;
            if (row?.isConnected) {
                row.removeAttribute("aria-busy");
                controls.forEach((control, index) => { if (control.isConnected) control.disabled = disabledBefore[index] ?? false; });
            }
        });
    };
    host.bindDialogClose(root);
    host.bindMobileNav(root);
    bindOccasionToolsPanel(root, host, {writeState});
    root.querySelectorAll<HTMLElement>("[data-action='back'], [data-action='occasion-back']").forEach((btn) => {
        btn.addEventListener("click", () => {
            const returnPage = host.returnPageForRoot?.(root);
            if (returnPage === "review" && host.showReview) host.showReview(root);
            else if (returnPage === "insights" && host.showInsights) host.showInsights(undefined, root);
            else if (returnPage === "more" && host.showMore) host.showMore(root);
            else host.showToday(root);
        });
    });
    /* 手机端列表在前、表单在后（order 交换）：新建/编辑后把表单滚进视口；桌面端表单常驻可见，滚动是无害空操作。 */
    /* T-1613（方案 A）：仅移动端（列表在前/表单在后）在展开表单后滚动定位；桌面表单常驻可见无需滚动。behavior 用 instant 消除 smooth 动画感知。 */
    const revealOccasionForm = () => {
        const drawer = root.querySelector<HTMLDetailsElement>("[data-occasion-form-drawer]");
        if (drawer) {
            drawer.open = true;
            root.querySelector<HTMLElement>(".lc-checkin__occasion-manager")?.setAttribute("data-form-open", "true");
        }
        const shouldScroll = Boolean(host.isMobileFrontend || (root.clientWidth > 0 && root.clientWidth < 900));
        if (shouldScroll) root.querySelector<HTMLElement>(".lc-checkin__occasion-form-panel")?.scrollIntoView({block: "start", behavior: "instant"});
        root.querySelector<HTMLInputElement>("[data-occasion-form] [name='name']")?.focus?.({preventScroll: !shouldScroll});
    };
    root.querySelector<HTMLDetailsElement>("[data-occasion-help]")?.addEventListener("toggle", (event) => {
        writeState({helpOpen: (event.currentTarget as HTMLDetailsElement).open});
    });
    root.querySelector<HTMLDetailsElement>("[data-occasion-form-drawer]")?.addEventListener("toggle", (event) => {
        const open = (event.currentTarget as HTMLDetailsElement).open;
        writeState({formOpen: open});
        root.querySelector<HTMLElement>(".lc-checkin__occasion-manager")?.setAttribute("data-form-open", open ? "true" : "false");
    });
    root.querySelectorAll<HTMLElement>("[data-action='new-occasion']").forEach((button) => button.addEventListener("click", () => { host.occasionDraft = undefined; writeState({editingOccasionId: undefined, formDraft: undefined, formOpen: true, skipNextDraftCapture: true, submitting: false, formSession: currentState().formSession + 1}); renderRoot(); revealOccasionForm(); }));
    root.querySelectorAll<HTMLElement>("[data-action='export-occasion-ics']").forEach((button) => button.addEventListener("click", () => { void host.exportOccasionsIcs?.(); }));
    root.querySelectorAll<HTMLInputElement>("[data-action='import-occasion-ics']").forEach((input) => input.addEventListener("change", async () => {
        const file = input.files?.[0];
        if (!file) return;
        try {
            const text = await file.text();
            await host.importOccasionsIcs?.(text, root);
        } finally {
            input.value = "";
        }
    }));
    root.querySelectorAll<HTMLButtonElement>("[data-action='sync-occasions-book']").forEach((button) => button.addEventListener("click", () => {
        if (button.disabled || !host.syncAllOccasionsToBook) return;
        button.disabled = true;
        button.setAttribute("aria-busy", "true");
        void host.syncAllOccasionsToBook(true).finally(() => {
            if (isCurrentSurface() && button.isConnected) {
                button.disabled = false;
                button.removeAttribute("aria-busy");
            }
        });
    }));
    root.querySelectorAll<HTMLButtonElement>("[data-action='sync-contacts-birthdays']").forEach((button) => button.addEventListener("click", () => {
        if (button.disabled || !host.syncBirthdaysFromContacts) return;
        button.disabled = true;
        button.setAttribute("aria-busy", "true");
        void host.syncBirthdaysFromContacts(root).finally(() => {
            if (isCurrentSurface() && button.isConnected) {
                button.disabled = false;
                button.removeAttribute("aria-busy");
            }
        });
    }));
    root.querySelectorAll<HTMLElement>("[data-action='open-butler-reminders']").forEach((button) => button.addEventListener("click", () => { void host.openButlerReminders?.(); }));
    root.querySelectorAll<HTMLElement>("[data-occasion-greet-contact]").forEach((button) => button.addEventListener("click", () => {
        const docId = button.dataset.occasionGreetContact || "";
        const name = button.dataset.occasionGreetName || "";
        const date = button.dataset.occasionGreetDate || "";
        if (!docId || !date || !host.greetFederatedContact) return;
        (button as HTMLButtonElement).disabled = true;
        void host.greetFederatedContact(docId, name, date, root).finally(() => {
            if (isCurrentSurface() && button.isConnected) (button as HTMLButtonElement).disabled = false;
        });
    }));
    root.querySelectorAll<HTMLElement>("[data-action='occasion-open-book']").forEach((button) => button.addEventListener("click", () => { void host.openOccasionBookDoc?.(); }));
    root.querySelectorAll<HTMLElement>("[data-action='occasion-open-th-calendar']").forEach((button) => button.addEventListener("click", () => { void host.openOccasionTaskHorizonView?.("calendar"); }));
    root.querySelectorAll<HTMLElement>("[data-action='occasion-open-th-kanban']").forEach((button) => button.addEventListener("click", () => { void host.openOccasionTaskHorizonView?.("kanban"); }));
    root.querySelectorAll<HTMLElement>("[data-occasion-open-block]").forEach((button) => button.addEventListener("click", () => {
        const blockId = button.dataset.occasionOpenBlock || "";
        if (blockId) void host.openOccasionBlock?.(blockId);
    }));
    root.querySelectorAll<HTMLElement>("[data-occasion-peek-block]").forEach((button) => button.addEventListener("click", () => {
        const blockId = button.dataset.occasionPeekBlock || "";
        if (blockId) void host.peekOccasionBlock?.(blockId);
    }));

    /* T-2024：顶部一句话闪电录入框——行内实时更新预览标签（零整页重绘，零吞拼音），回车或点击即入库。 */
    const quickInput = root.querySelector<HTMLInputElement>("[data-occasion-quick-input]");
    const quickPreviewEl = root.querySelector<HTMLElement>("[data-occasion-quick-preview]");
    let quickSubmitting = false;
    const syncQuickPreview = (rawValue: string) => {
        writeState({quickDraftText: rawValue});
        if (!quickPreviewEl) return;
        const parsed = rawValue.trim() ? parseQuickOccasionInput(rawValue, dateKey(currentCalendarDate())) : undefined;
        if (parsed) {
            quickPreviewEl.textContent = `${t("occ.quickPreviewPrefix")}${formatQuickOccasionPreview(parsed)}`;
            quickPreviewEl.hidden = false;
        } else {
            quickPreviewEl.textContent = "";
            quickPreviewEl.hidden = true;
        }
    };
    const triggerQuickSubmit = () => {
        if (!quickInput || quickSubmitting) return;
        const rawText = quickInput.value.trim();
        if (!rawText) {
            showMessage(t("occ.quickInvalid"));
            quickInput.focus();
            return;
        }
        if (!host.quickCreateOccasion) return;
        quickSubmitting = true;
        const submitBtn = root.querySelector<HTMLButtonElement>("[data-action='occasion-quick-submit']");
        if (submitBtn) submitBtn.disabled = true;
        void host.enqueueMutation(() => host.quickCreateOccasion!(rawText, root)).then((ok) => {
            if (ok) {
                writeState({quickDraftText: ""});
                if (isCurrentSurface()) renderRoot();
            }
        }).finally(() => {
            quickSubmitting = false;
            if (submitBtn?.isConnected) submitBtn.disabled = false;
        });
    };
    quickInput?.addEventListener("input", () => syncQuickPreview(quickInput.value));
    quickInput?.addEventListener("keydown", (event) => {
        if (event.key !== "Enter" || isImeComposing(event)) return;
        event.preventDefault();
        triggerQuickSubmit();
    });
    root.querySelectorAll<HTMLElement>("[data-action='occasion-quick-submit']").forEach((button) => button.addEventListener("click", triggerQuickSubmit));

    /* T-2023：支持从思源文档直接拖拽任意块进入【事项】页，自动预填闪电录入框并绑定准备笔记块。 */
    if (typeof root.addEventListener === "function" && root.dataset && root.dataset.occasionDropBound !== "true") {
        root.dataset.occasionDropBound = "true";
        root.addEventListener("dragover", (event) => {
            if (event.dataTransfer?.types?.includes("text/plain")) {
                event.preventDefault();
                event.dataTransfer.dropEffect = "copy";
            }
        });
        root.addEventListener("drop", (event) => {
            const rawText = event.dataTransfer?.getData("text/plain")?.trim();
            if (!rawText) return;
            event.preventDefault();
            const parsed = parseQuickOccasionInput(rawText, dateKey(currentCalendarDate()));
            const liveQuick = root.querySelector<HTMLInputElement>("[data-occasion-quick-input]");
            if (liveQuick) {
                liveQuick.value = rawText;
                liveQuick.dispatchEvent(new Event("input"));
                liveQuick.focus();
                if (parsed) showMessage(t("occ.dropDraftReady", {name: parsed.name}));
            }
        });
    }
    root.querySelectorAll<HTMLElement>("[data-action='copy-upcoming-markdown']").forEach((button) => button.addEventListener("click", async () => {
        const todayKey = dateKey(currentCalendarDate());
        const withNext = host.occasionStore.occasions
            .filter((item) => item.enabled)
            .map((item) => ({item, next: getOccurrenceDate(item, todayKey)}))
            .filter((entry): entry is {item: typeof entry.item; next: string} => {
                if (!entry.next || entry.next < todayKey) return false;
                const days = daysBetweenHalfOpen(todayKey, entry.next);
                return typeof days === "number" && days <= 30;
            })
            .sort((a, b) => a.next.localeCompare(b.next));
        if (!withNext.length) {
            showMessage(t("occ.copyMarkdownEmpty"));
            return;
        }
        const lines = withNext.map(({item, next}) => {
            const days = daysBetweenHalfOpen(todayKey, next) ?? 0;
            const icon = item.kind === "birthday" ? "🎂" : item.kind === "anniversary" ? "🎉" : "📅";
            const daysText = days === 0 ? t("today.title") : t("occ.copyMarkdownDays", {n: days});
            return `- ${next} ${icon} **${item.name}** (${daysText})${item.note ? ` - ${item.note}` : ""}`;
        });
        const markdown = lines.join("\n");
        let copied = false;
        try {
            if (navigator?.clipboard?.writeText) {
                await navigator.clipboard.writeText(markdown);
                copied = true;
            }
        } catch {}
        if (!copied) {
            const ta = document.createElement("textarea");
            ta.value = markdown;
            ta.style.position = "fixed";
            ta.style.opacity = "0";
            document.body.append(ta);
            ta.select();
            try { copied = document.execCommand("copy"); } catch {}
            ta.remove();
        }
        if (copied) {
            lvNotify.inline(button, t("occ.copyMarkdownSuccess", {n: withNext.length}));
        }
        showMessage(copied ? t("occ.copyMarkdownSuccess", {n: withNext.length}) : t("occ.copyMarkdownFailed"));
    }));
    root.querySelectorAll<HTMLElement>("[data-action='cancel-occasion-edit']").forEach((button) => button.addEventListener("click", () => { host.occasionDraft = undefined; writeState({editingOccasionId: undefined, formDraft: undefined, formOpen: false, skipNextDraftCapture: true, submitting: false, formSession: currentState().formSession + 1}); renderRoot(); }));
    /* T-1714：搜索输入保留 IME 组合态与光标位置，避免重绘吞输入。 */
    const occasionSearch = root.querySelector<HTMLInputElement>("[data-occasion-search]");
    let occasionComposing = false;
    const applyOccasionSearch = (input: HTMLInputElement) => {
        if (!input.isConnected || host.disposing) return;
        writeState({occasionSearchQuery: input.value});
        const caret = input.selectionStart;
        renderRoot();
        const next = root.querySelector<HTMLInputElement>("[data-occasion-search]");
        if (next) { next.focus(); const position = caret === null ? next.value.length : Math.min(caret, next.value.length); next.setSelectionRange(position, position); }
    };
    occasionSearch?.addEventListener("compositionstart", () => { occasionComposing = true; });
    occasionSearch?.addEventListener("compositionend", () => { occasionComposing = false; applyOccasionSearch(occasionSearch); });
    occasionSearch?.addEventListener("input", (event) => { const input = event.currentTarget as HTMLInputElement; if (occasionComposing || (event as InputEvent).isComposing) return; applyOccasionSearch(input); });
    root.querySelectorAll<HTMLSelectElement>("[data-occasion-filter]").forEach((select) => select.addEventListener("change", () => {
        const key = select.dataset.occasionFilter;
        if (key === "status") writeState({occasionStatusFilter: select.value as BindOccasionsHost["occasionStatusFilter"]});
        if (key === "kind") writeState({occasionKindFilter: select.value as BindOccasionsHost["occasionKindFilter"]});
        if (key === "time") writeState({occasionTimeFilter: select.value as BindOccasionsHost["occasionTimeFilter"]});
        renderRoot();
    }));
    /* T-1715：排序选择（root-local 会话态，往返自动恢复）。 */
    root.querySelector<HTMLSelectElement>("[data-occasion-sort]")?.addEventListener("change", (event) => {
        const occasionSortMode = (event.currentTarget as HTMLSelectElement).value as BindOccasionsHost["occasionSortMode"];
        writeState({occasionSortMode});
        renderRoot();
        /* Sort is root-local like the other occasion filters; avoid rendering
           every visible surface when one root changes its order. */
    });
    root.querySelectorAll<HTMLElement>("[data-occasion-clear-filters]").forEach((button) => button.addEventListener("click", () => {
        writeState({occasionSearchQuery: "", occasionStatusFilter: "all", occasionKindFilter: "all", occasionTimeFilter: "all"});
        renderRoot();
        root.querySelector<HTMLInputElement>("[data-occasion-search]")?.focus();
    }));
    root.querySelectorAll<HTMLElement>("[data-occasion-cat-chip]").forEach((button) => button.addEventListener("click", () => {
        const picked = (button.dataset.occasionCatChip || "all") as BindOccasionsHost["occasionKindFilter"];
        const nextKind = picked !== "all" && currentState().occasionKindFilter === picked ? "all" : picked;
        writeState({occasionKindFilter: nextKind});
        renderRoot();
    }));
    root.querySelectorAll<HTMLElement>("[data-occasion-stat]").forEach((button) => button.addEventListener("click", () => {
        writeState({occasionStatusFilter: (button.dataset.statStatus || "all") as BindOccasionsHost["occasionStatusFilter"], occasionTimeFilter: (button.dataset.statTime || "all") as BindOccasionsHost["occasionTimeFilter"]});
        renderRoot();
    }));
    root.querySelectorAll<HTMLElement>("[data-occasion-edit], [data-occasion-edit-title]").forEach((button) => button.addEventListener("click", () => {
        const targetId = button.dataset.occasionEdit || button.dataset.occasionEditTitle || "";
        if (!targetId || host.occasionActionBusyIds?.has(targetId) || currentState().occasionActionBusyIds?.has(targetId)) return;
        host.occasionDraft = undefined;
        writeState({editingOccasionId: targetId, formDraft: undefined, formOpen: true, skipNextDraftCapture: true, formSession: currentState().formSession + 1});
        renderRoot();
        revealOccasionForm();
    }));
    root.querySelectorAll<HTMLElement>("[data-occasion-toitem]").forEach((button) => button.addEventListener("click", () => {
        const id = button.dataset.occasionToitem || "";
        if (id) runOccasionAction(id, button, () => host.enqueueMutation(async () => { await host.createOccasionLinkedItem(id, root); }));
    }));
    root.querySelectorAll<HTMLElement>("[data-occasion-toggle]").forEach((button) => button.addEventListener("click", () => {
        const id = button.dataset.occasionToggle || "";
        if (!host.occasionStore.occasions.some((candidate) => candidate.id === id)) return;
        runOccasionAction(id, button, () => host.enqueueMutation(async () => {
            const latest = host.occasionStore.occasions.find((candidate) => candidate.id === id);
            if (latest) await host.updateOccasion({...latest, enabled: !latest.enabled}, root);
        }));
    }));
    root.querySelectorAll<HTMLElement>("[data-occasion-delete]").forEach((button) => button.addEventListener("click", async () => {
        const id = button.dataset.occasionDelete || "";
        const item = host.occasionStore.occasions.find((candidate) => candidate.id === id);
        if (!item) return;
        const currentBefore = currentState();
        if (currentBefore.deletingOccasionIds.has(id) || (button as HTMLButtonElement).disabled) return;
        (button as HTMLButtonElement).disabled = true;
        const confirmed = await openConfirmDialog({
            title: t("common.delete") || "删除事项",
            message: t("msg.occasionDeleteConfirm"),
            danger: true,
        });
        if (!confirmed || host.disposed || host.disposing || root.isConnected === false) {
            if (button.isConnected) (button as HTMLButtonElement).disabled = false;
            return;
        }
        const current = currentState();
        if (current.deletingOccasionIds.has(id)) return;
        current.deletingOccasionIds.add(id);
        writeState({deletingOccasionIds: current.deletingOccasionIds});
        runOccasionAction(id, button, () => host.enqueueMutation(async () => {
            const previous = host.occasionStore;
            host.occasionStore = deleteOccasion(previous, id);
            try {
                await host.persistOccasions(root);
                void host.onOccasionDeleted?.(item.id, item.blockId);
            } catch {
                host.occasionStore = previous;
                if (isOccasionsRootOpen(host, root)) showMessage(t("msg.occasionDeleteFail"));
            }
            if (!isOccasionsRootOpen(host, root)) return;
            const next = currentState();
            next.deletingOccasionIds.delete(id);
            const nextMoves = {...next.occurrenceMoves};
            delete nextMoves[id];
            next.occurrenceMoves = nextMoves;
            if (next.editingOccasionId === id) next.editingOccasionId = undefined;
            renderRoot();
        }));
    }));

    /* T-1494：错过补标记（沿用既有按日期完成通道）+ 单次改期（内联日期行，确认后走宿主覆盖通道）。 */
    root.querySelectorAll<HTMLElement>("[data-occasion-late-complete]").forEach((button) => button.addEventListener("click", () => {
        const id = button.dataset.occasionLateId || "";
        const missedDate = button.dataset.occasionLateDate || "";
        if (!id || !missedDate) return;
        runOccasionAction(id, button, () => host.enqueueMutation(async () => { await host.setOccasionCompleted(id, missedDate, true, root); }));
    }));
    /* T-1712（D-355）：行内完成/撤销当前可处理发生日——复用 setOccasionCompleted 单一
       通道（与今日横幅/回顾/补标同源），撤销同通道回滚；启停走 data-occasion-toggle
       互不混淆。 */
    root.querySelectorAll<HTMLElement>("[data-occasion-complete]").forEach((button) => button.addEventListener("click", () => {
        const id = button.dataset.occasionComplete || "";
        const occurrenceDate = button.dataset.occasionCompleteDate || "";
        const target = button.dataset.occasionCompleteTarget === "true";
        if (!id || !occurrenceDate) return;
        runOccasionAction(id, button, () => host.enqueueMutation(async () => { await host.setOccasionCompleted(id, occurrenceDate, target, root); }));
    }));
    /* T-1720（D-363）：关联项目徽章点击进该项目编辑器（跨页编辑，返回回事项页）；
       归档项目只读不可进（先启用再编辑）。 */
    root.querySelectorAll<HTMLElement>("[data-occasion-linked-edit]").forEach((button) => button.addEventListener("click", () => {
        const id = button.dataset.occasionLinkedEdit || "";
        const linked = (host.linkedItems || []).find((entry) => entry.id === id);
        if (linked && (host.occasionActionBusyIds?.has(linked.linkedOccasionId) || currentState().occasionActionBusyIds?.has(linked.linkedOccasionId))) return;
        if (linked && !linked.archived && host.showEditorForLinkedItem) host.showEditorForLinkedItem(id, root);
    }));
    root.querySelectorAll<HTMLElement>("[data-occasion-move-toggle]").forEach((button) => button.addEventListener("click", () => {
        const id = button.dataset.occasionMoveToggle || "";
        const row = root.querySelector<HTMLElement>(`[data-occasion-move-row='${CSS.escape(id) || id}']`);
        if (!row) return;
        const previous = currentState().occurrenceMoves[id];
        const open = !Boolean(previous?.open);
        writeState({occurrenceMoves: {...currentState().occurrenceMoves, [id]: {open, date: previous?.date || ""}}});
        /* Re-render the owning root so a subsequent filter/action cannot lose
           the move session.  Focus the newly rendered input after the DOM swap. */
        renderRoot();
        if (open) root.querySelector<HTMLElement>(`[data-occasion-move-row='${CSS.escape(id) || id}'] [data-occasion-move-date]`)?.focus();
    }));
    root.querySelectorAll<HTMLElement>("[data-occasion-move-row]").forEach((row) => {
        const id = row.dataset.occasionMoveRow || "";
        const dateInput = row.querySelector<HTMLInputElement>("[data-occasion-move-date]");
        const confirmButton = row.querySelector<HTMLButtonElement>("[data-occasion-move-confirm]");
        if (!dateInput || !confirmButton) return;
        /* T-1718（D-359）：原日→新日可视核对（选日即更新标签）；撞到已完成/其他
           覆盖实例时 confirm 反馈（允许但明确）。 */
        const originLabel = row.querySelector<HTMLElement>("[data-occasion-move-origin-label]");
        const originDate = confirmButton.dataset.occasionMoveOrigin || "";
        dateInput.addEventListener("change", () => {
            if (host.occasionActionBusyIds?.has(id) || currentState().occasionActionBusyIds?.has(id)) return;
            /* 保留 root-local 改期草稿；确认前切换筛选或重绘不能吞掉所选日期。 */
            const current = currentState();
            writeState({occurrenceMoves: {...current.occurrenceMoves, [id]: {open: true, date: dateInput.value}}});
            confirmButton.disabled = !dateInput.value;
            if (originLabel && dateInput.value) originLabel.textContent = t("occ.moveTo", {from: originDate, to: dateInput.value});
            if (originLabel && !dateInput.value) originLabel.textContent = t("occ.moveFrom", {date: originDate});
        });
        confirmButton.addEventListener("click", async () => {
            const todayKey = dateKey(currentCalendarDate());
            if (!dateInput.value || !isValidLocalDateInput(dateInput.value) || dateInput.value < todayKey) {
                showMessage(t("occ.moveInvalid"));
                return;
            }
            if (dateInput.value === originDate) {
                const current = currentState();
                writeState({occurrenceMoves: {...current.occurrenceMoves, [id]: {open: false, date: ""}}});
                renderRoot();
                return;
            }
            if (confirmButton.disabled) return;
            if (host.occasionActionBusyIds?.has(id) || currentState().occasionActionBusyIds?.has(id)) return;
            const target = host.occasionStore.occasions.find((candidate) => candidate.id === id);
            const clash = target && ((target.completedDates || []).includes(dateInput.value)
                || Object.values(target.overrides || {}).some((override) => override.date === dateInput.value)
                || Boolean(target.overrides?.[dateInput.value]));
            if (clash) {
                confirmButton.disabled = true;
                const ok = await openConfirmDialog({
                    title: t("common.confirm"),
                    message: t("msg.occasionMoveClash", {date: dateInput.value}),
                });
                if (!ok || host.disposed || host.disposing || root.isConnected === false) {
                    if (confirmButton.isConnected) confirmButton.disabled = false;
                    return;
                }
                confirmButton.disabled = false;
            }
            const current = currentState();
            writeState({occurrenceMoves: {...current.occurrenceMoves, [id]: {open: false, date: dateInput.value}}});
            if (host.saveOccasionOverride) runOccasionAction(id, confirmButton, () => host.saveOccasionOverride!(id, confirmButton.dataset.occasionMoveOrigin || "", dateInput.value, root));
        });
    });
    /* T-1718：撤销改期——只清本次覆盖（setOccasionOverride 传 undefined），恢复周期
       规则日期；不影响其他周期或历史。 */
    root.querySelectorAll<HTMLElement>("[data-occasion-move-undo]").forEach((button) => button.addEventListener("click", async () => {
        const id = button.dataset.occasionMoveUndo || "";
        const origin = button.dataset.occasionMoveUndoOrigin || "";
        if (!id || !origin || (button as HTMLButtonElement).disabled) return;
        if (host.occasionActionBusyIds?.has(id) || currentState().occasionActionBusyIds?.has(id)) return;
        (button as HTMLButtonElement).disabled = true;
        const ok = await openConfirmDialog({
            title: t("common.confirm"),
            message: t("msg.occasionMoveUndoConfirm", {origin, next: button.dataset.occasionMoveUndoNext || ""}),
        });
        if (!ok || host.disposed || host.disposing || root.isConnected === false) {
            if (button.isConnected) (button as HTMLButtonElement).disabled = false;
            return;
        }
        (button as HTMLButtonElement).disabled = false;
        if (host.saveOccasionOverride) runOccasionAction(id, button, () => host.saveOccasionOverride!(id, origin, undefined, root));
    }));

    const syncBlocks = () => {
        const form = root.querySelector<HTMLFormElement>("[data-occasion-form]");
        if (!form) return;
        const recurrence = form.querySelector<HTMLSelectElement>("[name='recurrence']")?.value || "annual";
        const calendar = form.querySelector<HTMLSelectElement>("[name='calendar']")?.value || "solar";
        const monthlySubtype = form.querySelector<HTMLSelectElement>("[data-occasion-monthly-subtype]")?.value || "byday";
        form.querySelectorAll<HTMLElement>("[data-occasion-block]").forEach((block) => {
            const key = block.dataset.occasionBlock || "";
            let visible = key === recurrence;
            if (key === "annual-calendar") visible = recurrence === "annual";
            if (key === "lunar-leap") visible = recurrence === "annual" && calendar === "lunar";
            if (key === "annual-nthweek") visible = recurrence === "annual" && form.querySelector<HTMLInputElement>("[name='annualSubtype']")?.value === "nthweek";
            if (key === "nthweek-ordinal") visible = (recurrence === "annual" && form.querySelector<HTMLInputElement>("[name='annualSubtype']")?.value === "nthweek") || (recurrence === "monthly" && monthlySubtype === "nthweek");
            if (key === "monthly-sub") visible = recurrence === "monthly";
            if (key === "monthly-nthweek") visible = recurrence === "monthly" && monthlySubtype === "nthweek";
            block.hidden = !visible;
        });
        host.syncOccasionLunarHint(form);
    };
    let recurrenceTouched = false;
    root.querySelector<HTMLSelectElement>("[data-occasion-recurrence]")?.addEventListener("change", () => {
        recurrenceTouched = true;
        syncBlocks();
    });
    root.querySelector<HTMLSelectElement>("[data-occasion-form] [name='kind']")?.addEventListener("change", (event) => {
        const form = root.querySelector<HTMLFormElement>("[data-occasion-form]");
        const recSelect = form?.querySelector<HTMLSelectElement>("[name='recurrence']");
        const activeEditingId = host.occasionStateForRoot ? currentState().editingOccasionId : (currentState().editingOccasionId ?? host.editingOccasionId);
        if (!activeEditingId && !recurrenceTouched && recSelect) {
            const kindVal = (event.currentTarget as HTMLSelectElement).value;
            recSelect.value = kindVal === "scheduled" ? "once" : "annual";
        }
        syncBlocks();
    });
    root.querySelector<HTMLSelectElement>("[data-occasion-monthly-subtype]")?.addEventListener("change", syncBlocks);
    const occasionDateInput = root.querySelector<HTMLInputElement>("[name='date']");
    occasionDateInput?.addEventListener("input", () => host.syncOccasionLunarHint(root.querySelector<HTMLFormElement>("[data-occasion-form]")));
    occasionDateInput?.addEventListener("change", () => host.syncOccasionLunarHint(root.querySelector<HTMLFormElement>("[data-occasion-form]")));
    root.querySelector<HTMLSelectElement>("[data-occasion-calendar]")?.addEventListener("change", syncBlocks);
    const contextBlockInput = root.querySelector<HTMLInputElement>("[data-occasion-form] [name='contextBlockId']");
    contextBlockInput?.addEventListener("change", () => {
        const cleaned = cleanOccasionBlockRef(contextBlockInput.value);
        if (cleaned && cleaned !== contextBlockInput.value) contextBlockInput.value = cleaned;
    });
    syncBlocks();

    /* 常用模板折叠态要跨重渲染保留：原生 details 会在每次 render 时回到默认收起。 */
    root.querySelector<HTMLElement>("[data-occasion-templates-toggle]")?.parentElement?.addEventListener("toggle", (event) => {
        writeState({occasionTemplatesOpen: (event.currentTarget as HTMLDetailsElement).open});
    });

    root.querySelectorAll<HTMLButtonElement>("[data-occasion-template]").forEach((button) => button.addEventListener("click", async () => {
        if (button.disabled) return;
        const template = OCCASION_TEMPLATES[Number(button.dataset.occasionTemplate)];
        if (!template) return;
        const form = root.querySelector<HTMLFormElement>("[data-occasion-form]");
        if (!form) return;
        /* T-1702（D-349）：编辑既有事项时套用模板=以模板覆写当前表单草案，编辑目标
           （editingOccasionId/历史/关联）保持不变；确认取消零写入。新建路径维持原样
           （模板即新事项起点）。多 Surface 下优先读取本 root 上下文的 editingOccasionId。 */
        const activeEditingId = host.occasionStateForRoot
            ? currentState().editingOccasionId
            : (currentState().editingOccasionId ?? host.editingOccasionId);
        if (activeEditingId || (!activeEditingId && !host.occasionStateForRoot && host.editingOccasionId)) {
            button.disabled = true;
            const ok = await openConfirmDialog({
                title: t("common.confirm"),
                message: t("msg.occasionTemplateOverwrite"),
            });
            if (button.isConnected) button.disabled = false;
            if (!ok || host.disposed || host.disposing || root.isConnected === false) return;
        }
        /* T-1708：模板程序性覆写表单后清草稿——重绘恢复不得盖回模板之前的值。 */
        host.occasionDraft = undefined;
        const set = (name: string, value: string) => { const field = form.querySelector<HTMLInputElement | HTMLSelectElement>(`[name='${name}']`); if (field) field.value = value; };
        set("name", occasionTemplateName(template));
        set("kind", template.category || template.kind);
        set("date", template.date || dateKey(currentCalendarDate()));
        set("recurrence", template.recurrence);
        set("calendar", template.calendar || "solar");
        const leapField = form.querySelector<HTMLInputElement>("[name='lunarLeap']");
        if (leapField) leapField.checked = Boolean(template.lunarLeap);
        set("annualSubtype", template.annualSubtype || "byday");
        set("annualMonth", String(template.month || 1));
        set("annualNth", String(template.nthWeek || 1));
        set("annualWeekday", String(template.weekday ?? 0));
        set("monthlySubtype", template.monthlySubtype || "byday");
        set("monthlyWeekday", String(template.weekday ?? 0));
        set("weeklyWeekday", String(template.weekday ?? 0));
        set("intervalCount", String(template.intervalCount || 1));
        set("intervalUnit", template.intervalUnit || "month");
        set("remindBeforeDays", String(template.remindBeforeDays));
        /* 编辑态保留目标；新建态的 editingOccasionId 已由新建入口清空。 */
        writeState({formDraft: undefined, formOpen: true, formSession: currentState().formSession + 1});
        syncBlocks();
    }));
    root.querySelectorAll<HTMLButtonElement>("[data-occasion-template-category]").forEach((button) => button.addEventListener("click", () => {
        writeState({occasionTemplateCategory: (button.dataset.occasionTemplateCategory || "recommended") as BindOccasionsHost["occasionTemplateCategory"], occasionTemplatesOpen: true});
        renderRoot();
    }));

    /* T-1703（D-349）：提交幂等门——在途提交期间忽略重复 submit（快速双击/Enter 连发
       最多产生一次变更），按钮同步 disabled+aria-busy；失败/完成后释放可重试。
       编辑目标由 saveOccasionForm 从宿主状态在锁内复核。 */
    let occasionSubmitBusy = false;
    const occasionFormEl = root.querySelector<HTMLFormElement>("[data-occasion-form]");
    if (occasionFormEl) {
        const clearInvalidOnInput = (ev: Event) => {
            const target = ev.target as HTMLElement | null;
            if (target && target.getAttribute("aria-invalid") === "true") {
                target.removeAttribute("aria-invalid");
                const describedBy = target.getAttribute("aria-describedby") || "";
                const filtered = describedBy.split(/\s+/).filter((id) => !id.startsWith("error-")).join(" ").trim();
                if (filtered) target.setAttribute("aria-describedby", filtered);
                else target.removeAttribute("aria-describedby");
                const field = target.closest(".lc-checkin__field");
                if (field) {
                    field.removeAttribute("aria-invalid");
                    field.querySelector(".lc-checkin__field-error")?.remove();
                }
            }
        };
        occasionFormEl.addEventListener("input", clearInvalidOnInput);
        occasionFormEl.addEventListener("change", clearInvalidOnInput);
    }
    root.querySelector<HTMLFormElement>("[data-occasion-form]")?.addEventListener("submit", async (event) => {
        event.preventDefault();
        const current = currentState();
        if (occasionSubmitBusy) return;
        if (current.submitting) return;
        const form = event.currentTarget as HTMLFormElement;
        const data = new FormData(form);
        const nameVal = String(data.get("name") || "").trim();
        const dateVal = String(data.get("date") || "");
        const nameInvalid = !nameVal;
        const dateInvalid = !isValidLocalDateInput(dateVal);
        if (nameInvalid || dateInvalid) {
            applyOccasionValidationFeedback(form, {name: nameInvalid ? t("val.name") : undefined, date: dateInvalid ? t("msg.occasionInvalid") : undefined}, {title: t("editor.errorSummaryTitle")});
            if (isCurrentSurface()) showMessage(t("msg.occasionInvalid"));
            return;
        }
        /* T-1717（D-360）：新建前重复/相似提示——只提示不合并，合法重名（不同人的
           生日）确认后保留；编辑既有事项不查。优先读取 root 状态，兼容旧宿主字段。 */
        const runDuplicateCheck = async (): Promise<boolean> => {
            const duplicates = findSimilarOccasions(host.occasionStore.occasions, String(data.get("name") || ""));
            if (!duplicates.length) return true;
            occasionSubmitBusy = true;
            try {
                const confirmed = await openConfirmDialog({
                    title: t("common.confirm"),
                    message: t("msg.occasionDuplicate", {names: duplicates.map((item) => item.name).join("、")}),
                });
                return Boolean(confirmed && !host.disposed && !host.disposing && root.isConnected !== false);
            } finally {
                occasionSubmitBusy = false;
            }
        };
        if (!host.editingOccasionId) {
            const editingOccasionId = host.occasionStateForRoot ? current.editingOccasionId : (current.editingOccasionId ?? host.editingOccasionId);
            if (!editingOccasionId && !(findSimilarOccasions(host.occasionStore.occasions, String(data.get("name") || "")).length ? await runDuplicateCheck() : true)) return;
        } else if (host.occasionStateForRoot && !current.editingOccasionId) {
            if (!(findSimilarOccasions(host.occasionStore.occasions, String(data.get("name") || "")).length ? await runDuplicateCheck() : true)) return;
        }
        captureOccasionDraftFor(root, current);
        const session = nextOccasionFormSession(current);
        occasionSubmitBusy = true;
        const submitButton = form.querySelector<HTMLButtonElement>("button[type='submit']");
        submitButton?.setAttribute("disabled", "true");
        submitButton?.setAttribute("aria-busy", "true");
        writeState({submitting: true});
        renderRoot();
        void host.enqueueMutation(() => host.saveOccasionForm(data, root)).then(() => {
            try {
                root.scrollTop = 0;
                const inner = root.querySelector<HTMLElement>(".lc-checkin");
                if (inner) inner.scrollTop = 0;
            } catch { /* ignore */ }
        }).catch(() => {
            if (isCurrentOccasionFormSession(host, root, session)) {
                writeState({submitting: false});
                renderRoot();
            }
        }).finally(() => {
            occasionSubmitBusy = false;
            submitButton?.removeAttribute("disabled");
            submitButton?.removeAttribute("aria-busy");
            const liveButton = root.querySelector<HTMLButtonElement>("form[data-occasion-form] button[type='submit']");
            liveButton?.removeAttribute("disabled");
            liveButton?.removeAttribute("aria-busy");
        });
    });

    /* T-1708（D-354）：事项表单草稿——输入即快照进宿主态（远端 onDataChanged 整页
       重绘不再吞未保存表单），绑定期按编辑目标匹配恢复；远端更新过同一事项
       （updatedAt 变化）时 confirm 冲突：确定=保留草稿继续编辑，取消=载入远端数据。
       草稿不跨插件重载保留；程序性批量写表单（模板套用等）后必须清草稿。 */
    const occasionDraftForm = root.querySelector<HTMLFormElement>("[data-occasion-form]");
    if (occasionDraftForm) {
        const activeEditingId = host.occasionStateForRoot
            ? currentState().editingOccasionId
            : (currentState().editingOccasionId ?? host.editingOccasionId);
        const draft = host.occasionDraft;
        if (draft && (draft.editingId ?? undefined) === (activeEditingId ?? undefined)) {
            const draftTarget = draft.editingId ? host.occasionStore.occasions.find((candidate) => candidate.id === draft.editingId) : undefined;
            const remoteChanged = Boolean(draft.editingId) && draftTarget ? draftTarget.updatedAt !== draft.baseUpdatedAt : false;
            const applyDraft = () => {
                for (const [name, value] of draft.values) {
                    const field = occasionDraftForm.querySelector<HTMLInputElement | HTMLSelectElement>(`[name='${name}']`);
                    if (field) field.value = value;
                }
            };
            if (remoteChanged) {
                void openConfirmDialog({
                    title: t("common.confirm"),
                    message: t("msg.occasionDraftConflict"),
                }).then((keepDraft) => {
                    if (host.disposed || host.disposing) return;
                    if (keepDraft) {
                        applyDraft();
                        showMessage(t("msg.occasionDraftRestored"));
                    }
                    host.occasionDraft = undefined;
                });
            } else {
                applyDraft();
                showMessage(t("msg.occasionDraftRestored"));
                host.occasionDraft = undefined;
            }
        }
        const draftBaseUpdatedAt = activeEditingId
            ? host.occasionStore.occasions.find((candidate) => candidate.id === activeEditingId)?.updatedAt
            : undefined;
        const draftBaseline = formSignatureFromData(new FormData(occasionDraftForm));
        occasionDraftForm.addEventListener("input", () => {
            const data = new FormData(occasionDraftForm);
            if (isEditorFormDirty(data, draftBaseline)) {
                const values: Array<[string, string]> = [];
                data.forEach((value, key) => { if (typeof value === "string") values.push([key, value]); });
                host.occasionDraft = {editingId: host.editingOccasionId, baseUpdatedAt: draftBaseUpdatedAt, values};
                if (activeEditingId !== host.editingOccasionId) host.occasionDraft.editingId = activeEditingId;
            } else if (host.occasionDraft) host.occasionDraft = undefined;
        });
        /* T-1716（D-358）：规则预览实时填充——从表单值构造 normalize 输入（与
           saveOccasionForm 同字段集合），经 buildOccurrencePreview 单一投影渲染
           接下来发生日与提醒出现日；只读、零写入、不触发保存。 */
        const previewBody = root.querySelector<HTMLElement>("[data-occasion-preview-body]");
        const previewDetails = root.querySelector<HTMLDetailsElement>("[data-occasion-preview]");
        previewDetails?.addEventListener("toggle", (event) => { host.occasionPreviewOpen = (event.currentTarget as HTMLDetailsElement).open; });
        const updateOccurrencePreview = () => {
            if (!previewBody) return;
            const data = new FormData(occasionDraftForm);
            const read = (name: string) => String(data.get(name) || "");
            const recurrenceValue = read("recurrence");
            const weekdayField = recurrenceValue === "monthly" ? "monthlyWeekday" : recurrenceValue === "weekly" ? "weeklyWeekday" : "annualWeekday";
            const calendarValue = recurrenceValue === "annual" ? read("calendar") || "solar" : "solar";
            const draftInput = {
                name: read("name") || "预览",
                kind: read("kind") || "scheduled",
                date: read("date"),
                recurrence: ["once", "annual", "monthly", "weekly", "quarterly", "halfyearly", "interval"].includes(recurrenceValue) ? recurrenceValue : "annual",
                calendar: calendarValue,
                lunarLeap: recurrenceValue === "annual" && calendarValue === "lunar"
                    ? (data.get("lunarLeap") === "1" || data.get("lunarLeap") === "on")
                    : false,
                annualSubtype: read("annualSubtype") || "byday",
                month: Number(read("annualMonth")) || undefined,
                nthWeek: Number(read("annualNth")) || undefined,
                weekday: Number(read(weekdayField)) || 0,
                monthlySubtype: read("monthlySubtype") || "byday",
                intervalUnit: read("intervalUnit") || "month",
                intervalCount: Number(read("intervalCount")) || undefined,
                remindBeforeDays: Math.max(0, Math.min(365, Math.round(Number(read("remindBeforeDays")) || 0))),
                note: "",
            };
            const draftOccasion = normalizeOccasion(draftInput);
            if (!draftOccasion) {
                previewBody.innerHTML = `<small>${escapeHtml(t("occ.previewNone"))}</small>`;
                return;
            }
            const preview = buildOccurrencePreview(draftOccasion, currentCalendarDate());
            if (!preview.entries.length) {
                previewBody.innerHTML = `<small>${escapeHtml(t(preview.reasonKey || "occ.previewNone"))}</small>`;
                return;
            }
            previewBody.innerHTML = preview.entries.map((entry) => `<div class="lc-checkin__occasion-preview-row"><time datetime="${escapeHtml(entry.occurrenceDate)}">${escapeHtml(entry.occurrenceDate)}</time><small>${escapeHtml(t("occ.previewRemind", {date: entry.remindDate}))}</small></div>`).join("");
        };
        updateOccurrencePreview();
        occasionDraftForm.addEventListener("input", updateOccurrencePreview);
        occasionDraftForm.addEventListener("change", updateOccurrencePreview);
    }
}

/* T-2040（方案 B）：页头「工具」面板开合。
   桌面：锚定浮层（不锁滚动）；≤640 容器：底部抽屉（锁页面滚动、遮罩、焦点陷阱）。
   Esc / 点遮罩 / 点工具按钮关闭；关闭后焦点回到触发器。按钮动作沿用既有 data-action 绑定。 */
function bindOccasionToolsPanel(root: HTMLElement, _host: BindOccasionsHost, ctx: {
    writeState(patch: Partial<OccasionsRootContext>): void;
}): void {
    const previousCleanup = occToolsCleanups.get(root);
    if (previousCleanup) {
        previousCleanup();
        occToolsCleanups.delete(root);
    }
    const wrap = root.querySelector<HTMLElement>("[data-occ-tools]");
    const panel = wrap?.querySelector<HTMLElement>(".lc-checkin__occ-tools-panel") ?? null;
    const trigger = wrap?.querySelector<HTMLButtonElement>("[data-occ-tools-toggle]") ?? null;
    if (!wrap || !panel || !trigger) return;

    const SHEET_MAX = 640;
    let lockedOverflow: string | undefined;
    let locked = false;
    let lockElement: HTMLElement | null = null;
    const sheetMode = (): boolean => root.clientWidth > 0 && root.clientWidth <= SHEET_MAX;
    const isOpen = (): boolean => wrap.dataset.open === "true";
    const selfCleanupIfDetached = (): boolean => {
        if (root.isConnected !== false) return false;
        occToolsCleanups.get(root)?.();
        occToolsCleanups.delete(root);
        return true;
    };
    const focusables = (): HTMLElement[] => [...panel.querySelectorAll<HTMLElement>("button:not([disabled]), input:not([disabled]), [href], [tabindex]:not([tabindex='-1'])")]
        .filter((element) => element.getClientRects().length > 0);
    /* 底部抽屉贴着“可见滚动区”的底边，而不是文档流底部：
       宿主可能由外层 dock/弹窗滚动，root 自身高度是内容高度。 */
    const findScroller = (): HTMLElement => {
        let element: HTMLElement | null = root.parentElement;
        while (element) {
            const style = getComputedStyle(element);
            if (/(auto|scroll)/.test(style.overflowY) && element.clientHeight > 0) return element;
            element = element.parentElement;
        }
        return root;
    };
    const positionSheet = () => {
        lockElement = findScroller();
        const rect = lockElement.getBoundingClientRect();
        const left = Math.max(0, rect.left);
        const top = Math.max(0, rect.top);
        const width = Math.min(rect.width, window.innerWidth - left);
        /* 只按“屏幕里真能看到的那部分”算高度：弹窗里的 root 可能比视口高，
           直接用 rect.height 会让抽屉长到视口外，顶部被挤出屏幕。 */
        const visibleBottom = Math.min(rect.bottom, window.innerHeight);
        const height = Math.max(0, visibleBottom - top);
        wrap.style.setProperty("--occ-tools-sheet-left", `${left}px`);
        wrap.style.setProperty("--occ-tools-sheet-width", `${width}px`);
        wrap.style.setProperty("--occ-tools-sheet-bottom", `${Math.max(0, window.innerHeight - visibleBottom)}px`);
        wrap.style.setProperty("--occ-tools-sheet-max", `${Math.min(Math.max(240, Math.round(height) - 16), Math.round(window.innerHeight * 0.82))}px`);
        wrap.style.setProperty("--occ-tools-scrim-top", `${top}px`);
        wrap.style.setProperty("--occ-tools-scrim-left", `${left}px`);
        wrap.style.setProperty("--occ-tools-scrim-width", `${width}px`);
        wrap.style.setProperty("--occ-tools-scrim-height", `${height}px`);
    };
    const lockScroll = () => {
        if (locked) return;
        const element = lockElement ?? root;
        lockedOverflow = element.style.overflowY;
        element.style.overflowY = "hidden";
        locked = true;
        lockElement = element;
    };
    const unlockScroll = () => {
        if (!locked) return;
        if (lockElement) lockElement.style.overflowY = lockedOverflow ?? "";
        lockedOverflow = undefined;
        locked = false;
    };
    const applyLayout = () => {
        const sheet = isOpen() && sheetMode();
        root.classList.toggle("lc-checkin--occ-tools-sheet", sheet);
        panel.setAttribute("aria-modal", sheet ? "true" : "false");
        if (sheet) {
            positionSheet();
            lockScroll();
        } else {
            unlockScroll();
        }
    };
    const focusTrigger = () => {
        if (trigger.isConnected) trigger.focus({preventScroll: true});
    };
    /* lv-kit 表面栈的一层：Esc 由表面栈关面板（关闭并回焦），弹窗与其它表面保留。
       入栈用唯一 id，弹出按 id 幂等，重绑/卸载/关闭都不会留下幽灵层。 */
    const surfaceId = `lv-checkin-occ-tools-${++occToolsSurfaceSeq}`;
    let surfaceRegistered = false;
    const unregisterToolsSurface = () => {
        if (!surfaceRegistered) return;
        surfaceRegistered = false;
        try {
            lvSurfaceStack.pop(surfaceId);
        } catch { /* 旧版 lv-kit 无表面栈：保留模块级 Esc 通道兜底 */ }
    };
    const registerToolsSurface = () => {
        if (surfaceRegistered) return;
        if (typeof lvSurfaceStack?.push !== "function") return;
        try {
            lvSurfaceStack.push({
                id: surfaceId,
                type: "menu",
                layer: "popover",
                priority: OCC_TOOLS_SURFACE_PRIORITY,
                dismiss: () => {
                    /* 已被别处关掉（或 root 已卸载）：放行给表面栈继续往下处理。 */
                    if (!isOpen()) {
                        unregisterToolsSurface();
                        return false;
                    }
                    setOpen(false, true);
                    return true;
                },
            });
            surfaceRegistered = true;
        } catch { surfaceRegistered = false; }
    };
    const setOpen = (open: boolean, returnFocus: boolean) => {
        wrap.dataset.open = open ? "true" : "false";
        trigger.setAttribute("aria-expanded", open ? "true" : "false");
        applyLayout();
        ctx.writeState({occToolsOpen: open});
        const orderIndex = occToolsOrder.indexOf(root);
        if (open) {
            if (orderIndex < 0) occToolsOrder.push(root);
            registerToolsSurface();
            panel.focus({preventScroll: true});
        } else {
            unregisterToolsSurface();
            if (orderIndex >= 0) occToolsOrder.splice(orderIndex, 1);
            if (returnFocus) focusTrigger();
        }
    };

    trigger.addEventListener("click", (event) => {
        event.stopPropagation();
        setOpen(!isOpen(), false);
    });
    wrap.querySelectorAll<HTMLElement>("[data-occ-tools-close]").forEach((element) => {
        element.addEventListener("click", () => setOpen(false, true));
    });
    /* 导航类动作（打开事项簿 / 日历 / 看板）点完即收起；同步类保持打开，让忙碌态与 toast 可见。 */
    panel.querySelectorAll<HTMLElement>("[data-occ-tools-nav]").forEach((element) => {
        element.addEventListener("click", () => setOpen(false, false));
    });

    panel.addEventListener("keydown", (event) => {
        if (event.key !== "Tab" || !isOpen()) return;
        const items = focusables();
        if (!items.length) return;
        const first = items[0];
        const last = items[items.length - 1];
        const active = document.activeElement as HTMLElement | null;
        if (event.shiftKey && (active === first || active === panel)) {
            event.preventDefault();
            last.focus();
        } else if (!event.shiftKey && active === last) {
            event.preventDefault();
            first.focus();
        }
    });

    const onPointerDown = (event: Event) => {
        if (selfCleanupIfDetached()) return;
        if (!isOpen()) return;
        const target = event.target as Node | null;
        if (target && wrap.contains(target)) return;
        /* 点外关闭同样把焦点还给触发器：桌面用户点空白处后仍能继续用键盘。
           不能只依赖 pointerdown 的默认聚焦——浏览器会把焦点给被点的可聚焦祖先
           （真机上落在 .lc-checkin 容器），所以收起后等这一轮默认聚焦结束再显式回焦；
           点到别的可交互控件时则尊重它自己的焦点，只关面板。 */
        const onInteractive = Boolean((target as Element | null)?.closest?.("button, a[href], input, select, textarea, [contenteditable='true'], [role='button']"));
        setOpen(false, false);
        if (onInteractive) return;
        window.setTimeout(() => {
            if (root.isConnected === false || isOpen()) return;
            focusTrigger();
        }, 0);
    };
    const onResize = () => {
        if (selfCleanupIfDetached()) return;
        if (isOpen()) applyLayout();
    };
    document.addEventListener("pointerdown", onPointerDown, true);
    window.addEventListener("resize", onResize);
    applyLayout();

    /* Esc 由两处统一处理：lv-kit 表面栈（上面注册的那一层，优先级最高）与模块级通道
       （见 ensureOccasionToolsEscapeChannel，作为表面栈不可用/别处先跑时的兜底）：
       只关面板、焦点回触发器，并吃掉这次按键，弹窗/表面栈其余层不会跟着关。 */
    occToolsLayers.set(root, {panel, isOpen, close: (returnFocus: boolean) => setOpen(false, returnFocus)});
    if (isOpen()) {
        if (occToolsOrder.indexOf(root) < 0) occToolsOrder.push(root);
        registerToolsSurface();
    }

    occToolsCleanups.set(root, () => {
        occToolsLayers.delete(root);
        const orderIndex = occToolsOrder.indexOf(root);
        if (orderIndex >= 0) occToolsOrder.splice(orderIndex, 1);
        unregisterToolsSurface();
        document.removeEventListener("pointerdown", onPointerDown, true);
        window.removeEventListener("resize", onResize);
        unlockScroll();
        root.classList.remove("lc-checkin--occ-tools-sheet");
    });
}
