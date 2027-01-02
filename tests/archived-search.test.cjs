require("./helpers/shared-lunar-resolver.cjs");
const assert = require("node:assert/strict");
const { readComponentsScss } = require("./helpers/read-components-scss.cjs");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const ts = require("typescript");

const root = path.join(__dirname, "..");
const source = fs.readFileSync(path.join(root, "src", "index.ts"), "utf8");
const i18n = require("./i18n-dictionary-source.cjs")();
const styles = readComponentsScss();
/* 归档视图已外置（15.0-A）：标记断言读 render/archived.ts。 */
const view = fs.readFileSync(path.join(root, "src", "render", "archived.ts"), "utf8");
const bindings = fs.readFileSync(path.join(root, "src", "render", "bind-page-navigation.ts"), "utf8");

assert.match(source, /private archivedQuery = "";/, "archive search state must be independent from history search");
assert.match(source, /renderArchivedView\(\{items: this\.store\.items, summaries: buildArchivedItemSummaries\(this\.store\.items, this\.store\.events/, "the shell must delegate archive summaries to the extracted view");
assert.match(view, /data-archived-search/, "archive page must expose its local search input");
assert.match(i18n, /"archived\.searchPlaceholder": "搜索名称、分组或单位"/, "search placeholder must stay in the dictionary (zh)");
assert.match(i18n, /"archived\.searchPlaceholder": "Search name, group or unit"/, "search placeholder must stay in the dictionary (en)");
assert.match(view, /\[item\.name, item\.group, item\.unit, item\.icon\][\s\S]*includes\(query\)/, "archive search must match useful item metadata");
assert.match(view, /data-action="clear-archived-query"/, "archive search must expose a clear action");
assert.match(view, /buildArchivedItemSummaries/, "archive rows must use a shared itemId event projection");
assert.match(view, /archived\.completedDays/, "archive rows must show cumulative completed days");
assert.match(view, /archived\.lastRecord/, "archive rows must show the latest check-in");
assert.match(i18n, /"archived\.completedDays": "累计达成 \{n\} 天"/, "completed-day copy must stay in the dictionary (zh)");
assert.match(i18n, /"archived\.completedDays": "\{n\} completed days"/, "completed-day copy must stay in the dictionary (en)");
assert.match(view, /data-restore-id[\s\S]*t\("archived\.restoreAria"/, "restore actions must identify their item");
assert.match(i18n, /"archived\.restoreAria": "恢复\{name\}"/, "restore aria label must stay in the dictionary");
const pluginOps = fs.readFileSync(path.join(root, "src", "plugin-ops.ts"), "utf8");
assert.match(pluginOps, /t\("msg\.restoredNamed", \{name: expectedItem\.name\}\)/, "successful restore must give named feedback");
assert.match(i18n, /"msg\.restoredNamed": "\[小驴打卡\] 已恢复「\{name\}」"/, "restore feedback must stay in the dictionary");
assert.match(view, /data-archived-select=/, "archive rows must expose accessible bulk selection");
assert.match(view, /data-archived-select-all/, "archive page must support selecting the filtered result set");
assert.match(view, /data-archived-bulk-toolbar/, "archive page must expose a dedicated bulk toolbar");
assert.match(bindings, /restoreArchivedItems\(ids\)/, "bulk restore must use one host transaction instead of N row actions");
assert.match(source, /private async restoreArchivedItems[\s\S]*?await this\.persist\(\)/, "bulk restore must persist once through the mutation queue");
assert.match(source, /private async deleteArchivedItems[\s\S]*?bulkDeleteConfirm/, "bulk delete must retain an impact confirmation");
assert.match(source, /private async deleteArchivedItems[\s\S]*?deleteItemsCascade/, "bulk delete must retain event tombstones through the linear batch projection");
assert.match(source, /for \(const event of this\.store\.events\) if \(ids\.has\(event\.itemId\)\) recordCount \+= 1;/, "bulk impact counting must scan history once");
assert.match(source, /private async deleteArchivedItems[\s\S]*?currentItems\.length !== items\.length \|\| currentRecordCount !== recordCount[\s\S]*?msg\.deleteImpactChanged/, "archive deletion must reject a stale cross-window confirmation");
assert.match(bindings, /data-archived-bulk-toolbar[\s\S]*?\|\| row \|\| button/, "row actions must share one mutual-exclusion boundary");
assert.match(bindings, /const candidates = action[\s\S]*?data-action/, "removed rows must restore focus to the nearest equivalent action");
/* 布局守门锁现行活规则（D-051）；宽度决策只认 lc5 容器，不认视口（D-016）。 */
assert.match(styles, /\.lc-checkin--archived \.lc-checkin__archived-tools\s*\{[^}]*justify-content:\s*space-between;/, "archive tools must have a stable desktop layout");
assert.match(styles, /@container lc5 \(max-width:\s*560px\)\s*\{[\s\S]*?\.lc-checkin--archived \.lc-checkin__archived-tools\s*\{[^}]*display:\s*grid;/, "archive tools must stack compactly in narrow containers");
assert.match(styles, /\.lc-checkin--archived \.lc-checkin__history-row \[data-action="restore-archived"\][^}]*grid-row:\s*2/, "narrow archive actions must move below row metadata");

/* —— T-1581/T-1594/T-1595 归档三件套：详情折叠、恢复预览确认、危险区隔离 —— */
assert.match(view, /export function buildArchivedItemDetails\(/, "归档详情投影必须为纯函数（可测/可复用）");
assert.match(view, /willResumeToday: isScheduledToday\(item, today\)/, "恢复预览必须核实是否重进今日排期");
assert.match(view, /data-archived-details/, "行内详情折叠容器在位");
assert.match(view, /data-archived-danger/, "危险区容器在位（与恢复批量隔离）");
assert.match(view, /archived\.dangerHint/, "危险区必须说明不可撤销与恢复点");
assert.match(bindings, /confirmArchivedRestore/, "恢复必须先经预览确认（重进今日排期数量）");
assert.match(bindings, /isScheduledToday/, "恢复预览复用 model 排期判定单一实现");
const archivedI18n = require("./i18n-dictionary-source.cjs")();
for (const key of ["archived.detailsSummary", "archived.ruleLabel", "archived.linkedOccasion", "archived.anchorLabel", "archived.externalRecords", "archived.resumeToday", "archived.resumeOff", "archived.dangerZone", "archived.dangerHint", "msg.archivedRestoreConfirm"]) {
    const count = archivedI18n.split(`"${key}"`).length - 1;
    assert.ok(count >= 2, `${key} 必须中英双语齐备（当前 ${count}）`);
}

/* 纯函数行为：规则标签/关联名/外部计数/恢复预览/未归档排除。
   archived 的依赖（i18n/shared）用桩映射，model 闭包真实转译（isScheduledToday 单一实现）。 */
{
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "siyuan-archived-details-"));
    const compilerOptions = {target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS};
    for (const filename of ["src/date-keys.ts", "src/record-step.ts", "src/quota.ts", "src/rules.ts", "src/model.ts"]) {
        const target = path.join(dir, filename.replace(/\.ts$/, ".js"));
        fs.mkdirSync(path.dirname(target), {recursive: true});
        fs.writeFileSync(target, ts.transpileModule(fs.readFileSync(path.join(root, filename), "utf8"), {compilerOptions}).outputText);
    }
    const archivedRequire = (specifier) => {
        if (specifier.endsWith(".scss")) return {};
        if (specifier === "../i18n") return {t: (key, params) => params ? `${key}:${JSON.stringify(params)}` : key};
        if (specifier === "../shared") return {escapeHtml: (value) => String(value), formatScheduleLabel: () => "每日", renderIconMarkup: () => ""};
        if (specifier === "../model") return require(path.join(dir, "src", "model.js"));
        /* T-1576：页面壳头部构造点——行为测试不触及头部，桩给最小形状即可。 */
        if (specifier === "./page-shell") return {renderPageShellHead: () => "<header></header>"};
        { const __ime = typeof specifier !== "undefined" ? specifier : typeof spec !== "undefined" ? spec : typeof request !== "undefined" ? request : ""; if (/core\/lv-ime$/.test(String(__ime))) return { isImeComposing: (ev) => Boolean(ev && (ev.isComposing === true || ev.keyCode === 229 || ev.which === 229 || ev.key === "Process")) }; }
        throw new Error("unexpected dependency " + specifier);
    };
    const compiled = ts.transpileModule(fs.readFileSync(path.join(root, "src", "render", "archived.ts"), "utf8"), {compilerOptions}).outputText;
    const run = new Function("require", "exports", "module", compiled);
    const moduleShell = {exports: {}};
    run(archivedRequire, moduleShell.exports, moduleShell);
    const today = new Date(2026, 8, 29, 12);
    const archivedItem = {id: "arc", name: "旧项目", icon: "✓", kind: "number", target: 30, unit: "分钟", schedule: {type: "daily"}, createdAt: "", updatedAt: "", createdDate: "2026-01-01", archived: true, revisions: [], archivePeriods: [{startDate: "2026-06-01"}], noteAnchor: {blockId: "b1"}, linkedOccasionId: "o1"};
    const details = moduleShell.exports.buildArchivedItemDetails([archivedItem], new Map([["o1", "周年纪念"]]), [{id: "e1", itemId: "arc", occurredAt: "2026-06-01T01:00:00.000Z", localDate: "2026-06-01", value: 10, unit: "分钟", source: "api", externalRef: "x:1"}], today);
    const detail = details.get("arc");
    assert.ok(detail, "归档项必须有详情");
    assert.match(detail.ruleLabel, /每日/, "原规则标签来自 formatScheduleLabel 桩");
    assert.equal(detail.targetLabel, "30 分钟", "目标/单位标签");
    assert.equal(detail.linkedOccasionName, "周年纪念", "关联事项名解析");
    assert.equal(detail.anchorBlockId, "b1", "锚点块 ID 在位");
    assert.equal(detail.externalRefCount, 1, "外部来源记录计数");
    assert.equal(typeof detail.willResumeToday, "boolean", "恢复预览为布尔");
    assert.equal(moduleShell.exports.buildArchivedItemDetails([{...archivedItem, archived: false}], new Map(), [], today).size, 0, "未归档项不进详情");
    fs.rmSync(dir, {recursive: true, force: true});
}

/* 归档单项恢复取消绝不写入（A1 回归）：click [data-restore-id] 必须 await confirmArchivedRestore */
(async () => {
    let confirmResult = false;
    let confirmCalls = 0;
    const restoredIds = [];
    const fakeButton = {
        dataset: { restoreId: "arc-item-1" },
        disabled: false,
        isConnected: false,
        listeners: {},
        addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); },
        setAttribute() {},
        removeAttribute() {},
        focus() {},
        closest() { return null; },
        querySelectorAll() { return []; },
    };
    const fakeRoot = {
        querySelector() { return null; },
        querySelectorAll(sel) { return sel === "[data-restore-id]" ? [fakeButton] : []; },
    };
    const navRequire = (specifier) => {
        if (specifier === "../i18n") return {t: (key) => key};
        if (specifier === "../features/report") return {buildWeeklyReportMarkdown: () => ""};
        if (specifier === "../features/review-comparison") return {buildReviewComparison: () => ({}), getPreviousReviewRange: () => ({})};
        if (specifier === "../features/review-assistant") return {buildAiReviewPrompt: () => "", buildReviewPrompt: () => ""};
        if (specifier === "../view-preferences") return {REPORT_SOURCE_VALUES: []};
        if (specifier === "../analytics") return {buildCustomSummaryContext: () => ({}), buildSummaryContext: () => ({})};
        if (specifier === "../model") return {dateKey: () => "2026-11-27", getActiveItemById: () => undefined, getEventById: () => undefined, getItemById: () => undefined, isScheduledToday: () => true, removeEvents: () => {}, updateEventNote: () => {}};
        if (specifier === "../shared") return {currentCalendarDate: () => new Date(2026, 10, 27), captureActionMoment: () => new Date(), isValidLocalDateInput: () => true};
        if (specifier === "../date-keys") return {daysBetweenHalfOpen: () => 0};
        if (specifier === "./analysis-diff") return {renderAnalysisDiffPanel: () => ""};
        if (specifier === "./agent-preview") return {renderAgentPreviewContent: () => ""};
        if (specifier === "../agent-suggestions") return {buildSuggestionChange: () => ({}), createSuggestionEnvelope: () => ({})};
        if (specifier === "../features/suggestion-workflow") return {createSuggestionWorkflow: () => ({})};
        if (specifier === "siyuan") return {Dialog: class {}};
        if (specifier === "./notice") return {
            showMessage: () => {},
            openPromptDialog: async () => null,
            openConfirmDialog: async () => { confirmCalls += 1; return confirmResult; },
        };
        if (specifier === "../features/a11y-focus-announcer") return {evaluateModalKeydown: () => "none"};
        if (specifier === "./core/lv-ime") return {isImeComposing: () => false};
        if (specifier === "./core/lv-window-bus") return {safeCopyText: async () => false, resolvePortalRoot: () => ({})};
        if (specifier === "../ui/responsive-charts") return {bindResponsiveCharts: () => {}};
        if (specifier === "./page-shell") return {readSurfaceContext: () => ({})};
        if (specifier === "./lv-notice-kit") return {lvNotify: {}};
        { const __ime = typeof specifier !== "undefined" ? specifier : typeof spec !== "undefined" ? spec : typeof request !== "undefined" ? request : ""; if (/core\/lv-ime$/.test(String(__ime))) return { isImeComposing: (ev) => Boolean(ev && (ev.isComposing === true || ev.keyCode === 229 || ev.which === 229 || ev.key === "Process")) }; }
        throw new Error("unexpected dependency " + specifier);
    };
    const navCompiled = ts.transpileModule(bindings, {compilerOptions: {target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS}}).outputText;
    const navModule = {exports: {}};
    new Function("require", "exports", "module", navCompiled)(navRequire, navModule.exports, navModule);
    const hostStub = new Proxy({
        store: { items: [{ id: "arc-item-1", archived: true, schedule: { type: "daily" } }], events: [] },
        restoreItem: async (id) => { restoredIds.push(id); },
        reviewFoldSections: new Set(),
        surfaceVersion: 1,
        currentSurfaceVersion: () => 1,
    }, {
        get(target, prop) {
            if (prop in target) return target[prop];
            return () => undefined;
        },
    });
    navModule.exports.bindPageNavigationHandlers(fakeRoot, hostStub);

    assert.equal(fakeButton.listeners.click?.length, 1, "必须绑定单击恢复监听");
    confirmResult = false;
    await fakeButton.listeners.click[0]();
    await new Promise((r) => setTimeout(r, 15));
    assert.equal(confirmCalls, 1, "取消路径必须调用一次确认弹窗");
    assert.deepEqual(restoredIds, [], "用户点取消时绝不能调用 restoreItem");

    confirmResult = true;
    await fakeButton.listeners.click[0]();
    await new Promise((r) => setTimeout(r, 15));
    assert.equal(confirmCalls, 2, "确认路径必须调用确认弹窗");
    assert.deepEqual(restoredIds, ["arc-item-1"], "用户点确认后必须调用 restoreItem");

    // 回归：确认框异步挂起期间连续双击 [data-restore-id] 仅弹一次确认，绝不叠弹！
    let resolvePendingConfirm;
    const prevConfirm = navRequire;
    const raceConfirmCalls = [];
    const raceRestored = [];
    const raceBtn = {
        dataset: { restoreId: "arc-item-2" },
        disabled: false,
        isConnected: true,
        listeners: {},
        addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); },
        setAttribute() {},
        removeAttribute() {},
        focus() {},
        closest() { return null; },
        querySelectorAll() { return []; },
    };
    const raceRoot = {
        querySelector() { return null; },
        querySelectorAll(sel) { return sel === "[data-restore-id]" ? [raceBtn] : []; },
    };
    const raceModule = {exports: {}};
    new Function("require", "exports", "module", navCompiled)((specifier) => {
        if (specifier === "./notice") return {
            showMessage: () => {},
            openPromptDialog: async () => null,
            openConfirmDialog: () => new Promise((resolve) => {
                raceConfirmCalls.push(1);
                resolvePendingConfirm = resolve;
            }),
        };
        return prevConfirm(specifier);
    }, raceModule.exports, raceModule);
    raceModule.exports.bindPageNavigationHandlers(raceRoot, new Proxy({
        store: { items: [{ id: "arc-item-2", archived: true, schedule: { type: "daily" } }], events: [] },
        restoreItem: async (id) => { raceRestored.push(id); },
        reviewFoldSections: new Set(),
        surfaceVersion: 1,
        currentSurfaceVersion: () => 1,
    }, { get(t, p) { return p in t ? t[p] : () => undefined; } }));

    const firstClick = raceBtn.listeners.click[0]();
    assert.equal(raceBtn.disabled, true, "点击归档恢复后按钮必须立即置为 disabled 防连点");
    const secondClick = raceBtn.listeners.click[0]();
    await new Promise((r) => setTimeout(r, 10));
    assert.equal(raceConfirmCalls.length, 1, "异步确认期双击绝不可弹出第二个确认框");
    resolvePendingConfirm(true);
    await Promise.all([firstClick, secondClick]);
    assert.deepEqual(raceRestored, ["arc-item-2"], "仅执行一次恢复提交");

    // 静态守门：[data-batch-submit] 必须在 openConfirmDialog 前置 busy/disabled
    const batchSubmitStart = bindings.indexOf('"[data-batch-submit]")?.addEventListener');
    const batchSubmitEnd = bindings.indexOf('"[data-batch-cancel]")?.addEventListener', batchSubmitStart);
    assert.ok(batchSubmitStart > 0 && batchSubmitEnd > batchSubmitStart, "必须定位到 [data-batch-submit] 监听器");
    const batchSubmitSlice = bindings.slice(batchSubmitStart, batchSubmitEnd);
    assert.ok(batchSubmitSlice.indexOf('button.dataset.busy = "true"') < batchSubmitSlice.indexOf("openConfirmDialog("),
        "[data-batch-submit] 必须在 openConfirmDialog 之前置忙碌防叠弹");

    console.log("Archived search and recovery structure checks passed.");
})();
