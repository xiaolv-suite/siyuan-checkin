require("./helpers/shared-lunar-resolver.cjs");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const ts = require("typescript");

const root = path.resolve(__dirname, "..");
const outDir = fs.mkdtempSync(path.join(os.tmpdir(), "lc-diary-zone-bypass-"));

try {
    globalThis.require = globalThis.require || require;
    globalThis.siyuan = {
        ...(globalThis.siyuan || {}),
        config: { ...((globalThis.siyuan || {}).config || {}), system: { ...(((globalThis.siyuan || {}).config || {}).system || {}), kernelVersion: "3.9.0" } },
    };
    globalThis.fetchSyncPost = async (url, payload) => {
        if (url === "/api/notebook/lsNotebooks") return {code: 0, data: {notebooks: []}};
        if (url === "/api/query/sql" && String(payload?.stmt || "").includes("SELECT box FROM blocks")) {
            return {code: 0, data: [{box: "nb-plain"}]};
        }
        return {code: 0, data: []};
    };
    globalThis.__LV_KIT_CHUNKS__ = globalThis.__LV_KIT_CHUNKS__ || {};
    globalThis.window = globalThis;
    const publicDir = path.join(root, "public");
    if (fs.existsSync(publicDir)) {
        for (const chunkFile of fs.readdirSync(publicDir).filter((f) => /^lv-kit-.*\.js$/.test(f)).sort()) {
            const chunkName = chunkFile.replace(/\.js$/, "");
            const chunkMod = require(path.join(publicDir, chunkFile));
            if (chunkMod) globalThis.__LV_KIT_CHUNKS__[chunkName] = chunkMod;
        }
    }

    const transpile = (rel) => {
        const src = fs.readFileSync(path.join(root, rel), "utf8");
        const dest = path.join(outDir, rel.replace(/\.ts$/, ".js"));
        fs.mkdirSync(path.dirname(dest), {recursive: true});
        fs.writeFileSync(
            dest,
            ts.transpileModule(src, {
                compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020},
            }).outputText,
        );
        return dest;
    };

    const kitPath = transpile("src/render/lv-notice-kit.ts");
    // LP4：lv-notice-kit 起 import "./lv-safe-mode"；临时转译目录只服务本用例，按测试约定 stub 为空模块。
    fs.writeFileSync(path.join(path.dirname(kitPath), "lv-safe-mode.js"), "module.exports = {};\n");
    // KIT-07/08 阶段1：lv-notice-kit 静态 import "./lv-secret-host"；测试临时目录同样 stub 为空服务。
    fs.writeFileSync(path.join(path.dirname(kitPath), "lv-secret-host.js"), "module.exports = { getLvSecretHostService: () => null };\n");
    const anchorPath = transpile("src/features/note-anchor.ts");
    const {ensureXiaolvDiaryZone, buildXiaolvLifeLogAttrs} = require(kitPath);
    const {appendAnchorNote, withBoundedRetry} = require(anchorPath);

    const indexSrc = fs.readFileSync(path.join(root, "src/index.ts"), "utf8");

    function extractMethod(name, nextMarker) {
        const start = indexSrc.indexOf(name);
        assert.ok(start >= 0, `Could not find method marker: ${name}`);
        const end = indexSrc.indexOf(nextMarker, start + name.length);
        assert.ok(end > start, `Could not find end marker: ${nextMarker}`);
        return indexSrc.slice(start, end);
    }

    const writeDiaryReportSrc = extractMethod("    async writeDiaryReport(): Promise<void> {", "    /* T-1548");
    const executeSummarySrc = extractMethod("    private async executeSummaryResidentWrite(", "    /* T-1548");
    const writeJournalSrc = extractMethod("    private async writeJournalEntry(", "    private async openJournalEntry(");
    const appendSectionSrc = extractMethod("    private async appendUnderMarkdownSection(", "    /* T-1884");
    const journalFailureReasonSrc = extractMethod("    private journalFailureReasonText(reason?: string): string {", "    private showJournalTargetFailure(");
    const appendToDailyDiaryZoneSrc = extractMethod("    private async appendToDailyDiaryZone(", "    /** DK1：待写 LifeLog 统一入队");

    const hostClassTs = `
class DiaryBypassTestHost {
${writeDiaryReportSrc}
${executeSummarySrc}
${writeJournalSrc}
${appendSectionSrc}
${journalFailureReasonSrc}
${appendToDailyDiaryZoneSrc}
}
module.exports = { DiaryBypassTestHost };
`;
    const hostJs = ts.transpileModule(hostClassTs, {
        compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020},
    }).outputText;

    const hostFile = path.join(outDir, "host.js");
    fs.writeFileSync(hostFile, hostJs);

    const messages = [];
    const fn = new Function(
        "require",
        "exports",
        "module",
        "ensureXiaolvDiaryZone",
        "buildXiaolvLifeLogAttrs",
        "appendAnchorNote",
        "withBoundedRetry",
        "showMessage",
        "t",
        "isEncryptedNotebookBlockedText",
        "isHostReadOnly",
        "dateKey",
        "currentCalendarDate",
        "appendStoreAudit",
        "safeUserErrorDetail",
        "buildSummaryDuplicateQuery",
        "extractSummaryRows",
        "buildJournalLookupQuery",
        "window",
        hostJs,
    );

    const mod = {exports: {}};
    fn(
        require,
        mod.exports,
        mod,
        ensureXiaolvDiaryZone,
        buildXiaolvLifeLogAttrs,
        appendAnchorNote,
        withBoundedRetry,
        (m) => messages.push(m),
        (k) => k,
        (text) => String(text ?? "").includes("加密笔记本"),
        () => false,
        () => "2026-11-26",
        () => new Date(2026, 10, 26),
        (list, item) => [...list, item],
        (err) => (err instanceof Error ? err.message : String(err || "")),
        () => "SELECT 1 FROM blocks WHERE 1=0",
        () => [],
        () => "",
        {
            setTimeout: (cb) => { cb(); return 0; },
            siyuan: {config: {system: {kernelVersion: "3.9.0"}}},
            __LV_HOST_API__: {
                fetchSyncPost: async (url, payload) => {
                    if (url === "/api/notebook/lsNotebooks") return {code: 0, data: {notebooks: []}};
                    if (url === "/api/query/sql" && String(payload?.stmt || "").includes("SELECT box FROM blocks")) {
                        return {code: 0, data: [{box: "nb-plain"}]};
                    }
                    return {code: 0, data: []};
                },
            },
        },
    );
    const {DiaryBypassTestHost} = mod.exports;

    function createFakeHost(overrides = {}) {
        const blocks = new Map();
        const attrs = new Map();
        const calls = [];
        let seq = 0;

        const host = new DiaryBypassTestHost();
        host.diaryReport = {enabled: false, docId: "", ...(overrides.diaryReport || {})};
        host.summaryResident = {enabled: true, docId: "", ...(overrides.summaryResident || {})};
        host.lifelogJournal = {enabled: true, includeSkip: true, sectionHeader: "", ...(overrides.lifelogJournal || {})};
        host.journalIntegrationPref = {mode: "daily", notebookId: "nb1", docId: ""};
        host.disposed = false;
        host.disposing = false;
        host.acceptingOperations = true;
        host.summaryResidentInFlight = false;
        host.summaryResidentWritten = new Set();
        host.auditEntries = [];
        host.store = {items: [], events: []};
        host.scheduleAuditPersist = () => {};
        host.buildCurrentReportMarkdown = () => "## 本期打卡报告\n- 晨跑 5/5";
        host.buildSummaryResidentMarkdown = (d) => `- ${d} · 1/1 · 记录 1 次 (lv-checkin-summary)\n`;
        host.resolveJournalTarget = async (integration) => {
            if (integration?.mode === "doc" && integration?.docId) {
                return {docId: integration.docId, docName: "BoundDoc"};
            }
            return {docId: "20261126000000-doctoday", docName: "2026-11-26"};
        };

        host.kernelPost = async (url, payload) => {
            calls.push({url, payload});
            if (url === "/api/block/getChildBlocks") {
                return {
                    code: 0,
                    data: [...blocks.values()]
                        .filter((b) => b.parentID === payload.id)
                        .map((b) => ({
                            id: b.id,
                            type: b.type,
                            subType: b.subType,
                            content: b.data,
                            ial: Object.entries(attrs.get(b.id) || {}).map(([k, v]) => `${k}="${v}"`).join(" "),
                        })),
                };
            }
            if (url === "/api/notebook/lsNotebooks") {
                return {code: 0, data: {notebooks: []}};
            }
            if (url === "/api/query/sql") {
                if (String(payload.stmt || "").includes("SELECT box FROM blocks")) {
                    return {code: 0, data: [{box: "nb-plain"}]};
                }
                return {code: 0, data: []};
            }
            if (url === "/api/block/appendBlock") {
                seq += 1;
                const id = `2026112600000${seq}-blk${seq}`;
                const isZone = String(payload.data || "").includes("小驴记录");
                blocks.set(id, {id, parentID: payload.parentID, data: payload.data, type: isZone ? "h" : "p", subType: isZone ? "h4" : "p"});
                if (isZone) attrs.set(id, {"custom-lv-diary-zone": "1", fold: "1"});
                return {code: 0, data: [{doOperations: [{id, data: payload.data}]}]};
            }
            if (url === "/api/block/insertBlock") {
                seq += 1;
                const id = `2026112600000${seq}-ins${seq}`;
                blocks.set(id, {id, parentID: payload.parentID, previousID: payload.previousID, data: payload.data, type: "p"});
                return {code: 0, data: [{doOperations: [{id, data: payload.data}]}]};
            }
            if (url === "/api/attr/setBlockAttrs") {
                attrs.set(payload.id, {...(attrs.get(payload.id) || {}), ...(payload.attrs || {})});
                return {code: 0, data: null};
            }
            if (url === "/api/attr/getBlockAttrs") {
                return {code: 0, data: attrs.get(payload.id) || {}};
            }
            if (url === "/api/block/getBlockDOM") {
                const b = blocks.get(payload.id);
                return {code: 0, data: b ? {id: b.id, dom: b.data} : null};
            }
            return {code: 0, data: null};
        };

        return {host, blocks, attrs, calls};
    }

    (async () => {
        // 1. writeDiaryReport 未绑定文档（今日日记兜底）→ 必走 ensureXiaolvDiaryZone + insertBlock + buildXiaolvLifeLogAttrs
        {
            const {host, blocks, attrs, calls} = createFakeHost();
            await host.writeDiaryReport();
            const zoneHeading = [...blocks.values()].find((b) => String(b.data).includes("小驴记录"));
            assert.ok(zoneHeading, "writeDiaryReport daily fallback must ensure #### 🐴 小驴记录 zone");
            const insertedCalls = calls.filter((c) => c.url === "/api/block/insertBlock");
            assert.equal(insertedCalls.length, 1, "writeDiaryReport daily fallback must insertBlock into diary zone");
            assert.equal(insertedCalls[0].payload.previousID, zoneHeading.id, "must insert after zone anchorBlockId");
            const contentRootAppends = calls.filter((c) => c.url === "/api/block/appendBlock" && !String(c.payload.data).includes("小驴记录"));
            assert.equal(contentRootAppends.length, 0, "must NOT bare appendBlock report to document root");
            const insertedBlock = [...blocks.values()].find((b) => String(b.data).includes("本期打卡报告"));
            assert.ok(insertedBlock, "report block must exist");
            const blockAttrs = attrs.get(insertedBlock.id) || {};
            assert.equal(blockAttrs["custom-lv-source"], "siyuan-checkin");
            assert.equal(blockAttrs["custom-lv-module"], "checkin-report");
            assert.equal(blockAttrs["custom-lv-lifelog"], "1");
        }

        // 2. executeSummaryResidentWrite 未绑定文档（今日日记兜底）→ 必走 ensureXiaolvDiaryZone + insertBlock + buildXiaolvLifeLogAttrs
        {
            const {host, blocks, attrs, calls} = createFakeHost();
            const res = await host.executeSummaryResidentWrite("2026-11-26");
            assert.equal(res.ok, true);
            const zoneHeading = [...blocks.values()].find((b) => String(b.data).includes("小驴记录"));
            assert.ok(zoneHeading, "executeSummaryResidentWrite daily fallback must ensure #### 🐴 小驴记录 zone");
            const insertedCalls = calls.filter((c) => c.url === "/api/block/insertBlock");
            assert.equal(insertedCalls.length, 1, "executeSummaryResidentWrite daily fallback must use insertBlock");
            assert.equal(insertedCalls[0].payload.previousID, zoneHeading.id);
            const contentRootAppends = calls.filter((c) => c.url === "/api/block/appendBlock" && !String(c.payload.data).includes("小驴记录"));
            assert.equal(contentRootAppends.length, 0, "must NOT bare appendBlock summary to document root");
            const summaryBlock = [...blocks.values()].find((b) => String(b.data).includes("lv-checkin-summary"));
            assert.ok(summaryBlock, "summary block must exist");
            const blockAttrs = attrs.get(summaryBlock.id) || {};
            assert.equal(blockAttrs["custom-lv-source"], "siyuan-checkin");
            assert.equal(blockAttrs["custom-lv-module"], "checkin-summary");
            assert.equal(blockAttrs["custom-lv-event-id"], "summary-2026-11-26");
        }

        // 3a. writeJournalEntry (integration.mode === "daily" 且无自定义 sectionHeader) → 必走 ensureXiaolvDiaryZone + insertBlock + buildXiaolvLifeLogAttrs
        {
            const {host, blocks, attrs, calls} = createFakeHost({lifelogJournal: {sectionHeader: ""}});
            const res = await host.writeJournalEntry(
                {id: "gratitude3", name: "感恩三件事"},
                "2026-11-26",
                "- 今日感恩：阳光与代码",
                {mode: "daily", notebookId: "nb1", docId: ""},
            );
            assert.equal(res.ok, true);
            const zoneHeading = [...blocks.values()].find((b) => String(b.data).includes("小驴记录"));
            assert.ok(zoneHeading, "writeJournalEntry daily mode must ensure #### 🐴 小驴记录 zone");
            const insertedCalls = calls.filter((c) => c.url === "/api/block/insertBlock");
            assert.equal(insertedCalls.length, 1, "writeJournalEntry daily mode must use insertBlock");
            assert.equal(insertedCalls[0].payload.previousID, zoneHeading.id);
            const contentRootAppends = calls.filter((c) => c.url === "/api/block/appendBlock" && !String(c.payload.data).includes("小驴记录"));
            assert.equal(contentRootAppends.length, 0, "must NOT bare appendBlock journal entry when sectionHeader is empty");
            const jBlock = [...blocks.values()].find((b) => String(b.data).includes("今日感恩"));
            assert.ok(jBlock);
            const blockAttrs = attrs.get(jBlock.id) || {};
            assert.equal(blockAttrs["custom-lv-source"], "siyuan-checkin");
            assert.equal(blockAttrs["custom-lv-module"], "checkin-journal");
            assert.equal(blockAttrs["custom-lv-target"], "gratitude3");
        }

        // 3b. writeJournalEntry 若显式配置 sectionHeader 或 mode === "doc"，保留原有行为不强行写入折叠区
        {
            const {host, calls} = createFakeHost({lifelogJournal: {sectionHeader: "每日反思"}});
            const res = await host.writeJournalEntry(
                {id: "gratitude3", name: "感恩三件事"},
                "2026-11-26",
                "- 自定义小节内容",
                {mode: "daily", notebookId: "nb1", docId: ""},
            );
            assert.equal(res.ok, true);
            assert.equal(calls.filter((c) => c.url === "/api/block/insertBlock").length, 0);
            assert.equal(calls.filter((c) => c.url === "/api/block/appendBlock").length, 1);
        }

        // 4. 故障①（区内插入拒绝）：严禁回落根末尾 appendBlock；返回 ok: false 且不标记今日汇总已写
        {
            const {host, blocks, calls} = createFakeHost();
            const original = host.kernelPost;
            host.kernelPost = async (url, payload) => {
                if (url === "/api/block/insertBlock") {
                    calls.push({url, payload});
                    return {code: -1, msg: "synthetic insert rejection"};
                }
                return original(url, payload);
            };
            const res = await host.executeSummaryResidentWrite("2026-11-26");
            assert.equal(res.ok, false, "insert rejection must return ok: false");
            assert.equal(host.summaryResidentWritten.size, 0, "must NOT mark summaryResidentWritten when insert fails");
            const rootAppends = calls.filter((c) => c.url === "/api/block/appendBlock" && !String(c.payload.data).includes("小驴记录"));
            assert.equal(rootAppends.length, 0, "must NOT fall back to root appendBlock on insert rejection");
            const summaries = [...blocks.values()].filter((b) => String(b.data).includes("lv-checkin-summary"));
            assert.equal(summaries.length, 0, "no summary block should be created");

            // writeJournalEntry daily mode 同样不得在 insertBlock 抛错时落根
            host.kernelPost = async (url, payload) => {
                if (url === "/api/block/insertBlock") {
                    calls.push({url, payload});
                    throw new Error("insert threw");
                }
                return original(url, payload);
            };
            const jRes = await host.writeJournalEntry(
                {id: "gratitude3", name: "感恩三件事"},
                "2026-11-26",
                "- 今日感恩：拒绝不落根",
                {mode: "daily", notebookId: "nb1", docId: ""},
            );
            assert.equal(jRes.ok, false);
            const jRootAppends = calls.filter((c) => c.url === "/api/block/appendBlock" && String(c.payload.data).includes("拒绝不落根"));
            assert.equal(jRootAppends.length, 0, "writeJournalEntry must NOT fall back to root appendBlock");
        }

        // 5a. 故障②（区内已写但回执缺 ID）：先按事件/内容核对折叠区内已有块并复用补属性，严禁再插块或落根双写
        {
            const {host, blocks, attrs, calls} = createFakeHost();
            const original = host.kernelPost;
            let insertCount = 0;
            host.kernelPost = async (url, payload) => {
                if (url === "/api/block/insertBlock") {
                    insertCount++;
                    await original(url, payload);
                    return {code: 0, data: []};
                }
                return original(url, payload);
            };
            const res = await host.executeSummaryResidentWrite("2026-11-26");
            assert.equal(res.ok, true, "committed block recovered from zone should succeed");
            assert.equal(insertCount, 1, "must NOT retry insertBlock when block is already confirmed in zone");
            assert.equal(host.summaryResidentWritten.size, 1);
            const rootAppends = calls.filter((c) => c.url === "/api/block/appendBlock" && !String(c.payload.data).includes("小驴记录"));
            assert.equal(rootAppends.length, 0, "must NOT fall back to root appendBlock on missing receipt ID");
            const summaries = [...blocks.values()].filter((b) => String(b.data).includes("lv-checkin-summary"));
            assert.equal(summaries.length, 1, "must NOT double-write summary block");
            assert.equal(attrs.get(summaries[0].id)?.["custom-lv-lifelog"], "1");
            assert.equal(attrs.get(summaries[0].id)?.["custom-lv-event-id"], "summary-2026-11-26");
        }

        // 5b. 故障②边界（回执缺 ID 且区内确实无块）：必须失败退出，绝不落根
        {
            const {host, blocks, calls} = createFakeHost();
            const original = host.kernelPost;
            host.kernelPost = async (url, payload) => {
                if (url === "/api/block/insertBlock") {
                    calls.push({url, payload});
                    return {code: 0, data: []};
                }
                return original(url, payload);
            };
            const res = await host.executeSummaryResidentWrite("2026-11-26");
            assert.equal(res.ok, false, "unconfirmed missing receipt must fail");
            assert.equal(host.summaryResidentWritten.size, 0);
            const rootAppends = calls.filter((c) => c.url === "/api/block/appendBlock" && !String(c.payload.data).includes("小驴记录"));
            assert.equal(rootAppends.length, 0, "must NOT fall back to root appendBlock");
            assert.equal([...blocks.values()].filter((b) => String(b.data).includes("lv-checkin-summary")).length, 0);
        }

        // 6. 故障③（区内写成但 setBlockAttrs 返回 code: -1）：不得返回 ok: true 或标记已写；恢复后重试仅补属性不重复插块
        {
            const {host, blocks, attrs, calls} = createFakeHost();
            const original = host.kernelPost;
            let failAttrs = true;
            host.kernelPost = async (url, payload) => {
                if (url === "/api/attr/setBlockAttrs" && failAttrs && payload.attrs?.["custom-lv-lifelog"] === "1") {
                    calls.push({url, payload});
                    return {code: -1, msg: "attrs write failed"};
                }
                return original(url, payload);
            };
            const firstRes = await host.executeSummaryResidentWrite("2026-11-26");
            assert.equal(firstRes.ok, false, "must NOT return ok: true when LifeLog attrs failed");
            assert.equal(host.summaryResidentWritten.size, 0, "must NOT mark summaryResidentWritten when LifeLog attrs failed");
            let insertCalls = calls.filter((c) => c.url === "/api/block/insertBlock");
            assert.equal(insertCalls.length, 1, "bounded retry must NOT insert a duplicate block");
            let summaries = [...blocks.values()].filter((b) => String(b.data).includes("lv-checkin-summary"));
            assert.equal(summaries.length, 1);
            assert.equal(attrs.get(summaries[0].id)?.["custom-lv-lifelog"], undefined);

            // 恢复 setBlockAttrs 后重试：复用已有块只补属性，不重复插块
            failAttrs = false;
            const retryRes = await host.executeSummaryResidentWrite("2026-11-26");
            assert.equal(retryRes.ok, true);
            assert.equal(host.summaryResidentWritten.size, 1);
            insertCalls = calls.filter((c) => c.url === "/api/block/insertBlock");
            assert.equal(insertCalls.length, 1, "retry must reuse existing zone block and ONLY patch attrs without second insertBlock");
            summaries = [...blocks.values()].filter((b) => String(b.data).includes("lv-checkin-summary"));
            assert.equal(summaries.length, 1);
            assert.equal(attrs.get(summaries[0].id)?.["custom-lv-lifelog"], "1");
            assert.equal(attrs.get(summaries[0].id)?.["custom-lv-event-id"], "summary-2026-11-26");
        }

        // 7. Delta 回归①：真实 ##/### 报告写入默认四级折叠区时必须转换为不结束 H4 折叠区的单块结构（0 h2 越界、不双插、带完整 LifeLog）
        {
            for (const filename of [
                "date-keys.ts", "i18n.ts", "lunar.ts", "occasions.ts",
                "features/weekly-review.ts", "features/adapter-constants.ts", "view-preferences.ts", "features/note-query.ts",
                "features/reminder-preferences.ts", "features/view-scope.ts", "features/first-success.ts",
                "features/note-anchor.ts", "features/summary-resident.ts", "features/health-inbox.ts",
                "features/weread-adapter.ts", "features/yeguif-adapter.ts", "features/review-comparison.ts",
                "features/report.ts",
            ]) {
                transpile(`src/${filename}`);
            }
            const {DEFAULT_REPORT_SECTIONS} = require(path.join(outDir, "src/view-preferences.js"));
            const {buildWeeklyReportMarkdown, formatReportForDiaryZone} = require(path.join(outDir, "src/features/report.js"));

            const prodMarkdown = buildWeeklyReportMarkdown(
                {
                    range: "week",
                    startDate: "2026-11-20",
                    endDate: "2026-11-26",
                    totalEvents: 12,
                    completedItems: 5,
                    scheduledItems: 6,
                    items: [
                        {itemId: "a", name: "晨跑", eventCount: 5, totalsByUnit: [], scheduledDays: 5, completedDays: 5, completionRate: 100},
                        {itemId: "b", name: "阅读", eventCount: 4, totalsByUnit: [], scheduledDays: 6, completedDays: 4, completionRate: 67},
                    ],
                },
                "本期打卡报告（2026-11-20 ~ 2026-11-26）",
                {...DEFAULT_REPORT_SECTIONS},
                {
                    current: {range: "week", startDate: "2026-11-20", endDate: "2026-11-26", totalEvents: 12, completedItems: 5, scheduledItems: 6},
                    baseline: {range: "week", startDate: "2026-11-13", endDate: "2026-11-19", totalEvents: 8, completedItems: 3, scheduledItems: 6},
                    delta: {totalEvents: 4, completedItems: 2, scheduledItems: 0},
                    items: [],
                },
            );
            assert.match(prodMarkdown, /^## 本期打卡报告/m);
            assert.match(prodMarkdown, /^### /m);

            const tipSafe = formatReportForDiaryZone(prodMarkdown);
            assert.ok(tipSafe.startsWith("> [!TIP] 本期打卡报告"), "formatReportForDiaryZone must pack report into single Tip blockquote");
            assert.doesNotMatch(tipSafe, /^\s*#{1,4}(?:\s|$)/m, "formatReportForDiaryZone must not leave any top-level H1~H4 heading");

            const tipOpt = buildWeeklyReportMarkdown(
                {range: "week", startDate: "2026-11-20", endDate: "2026-11-26", totalEvents: 4, completedItems: 2, scheduledItems: 3, items: []},
                "周报标题",
                {...DEFAULT_REPORT_SECTIONS},
                undefined,
                {wrapTipBlock: true},
            );
            assert.doesNotMatch(tipOpt, /^\s*#{1,6}(?:\s|$)/m, "wrapTipBlock must flatten inner headings too");

            for (const reportSample of ["## 本期打卡报告\n- 晨跑 5/5", prodMarkdown]) {
                const {host, blocks, attrs, calls} = createFakeHost();
                host.buildCurrentReportMarkdown = () => reportSample;
                const original = host.kernelPost;
                host.kernelPost = async (url, payload) => {
                    if (url === "/api/block/insertBlock" && /^\s*#{1,4}\s+/m.test(String(payload.data || ""))) {
                        calls.push({url, payload});
                        const titleId = "synthetic-h-escape-" + calls.filter((c) => c.url === url).length;
                        const [heading, ...body] = String(payload.data || "").trim().split("\n");
                        blocks.set(titleId, {id: titleId, parentID: payload.parentID, type: "h", subType: "h2", data: heading.replace(/^#{1,4}\s+/, "")});
                        blocks.set(titleId + "-body", {id: titleId + "-body", parentID: payload.parentID, type: "l", subType: "u", data: body.join("\n")});
                        return {code: 0, data: [{doOperations: [{id: titleId}, {id: titleId + "-body"}]}]};
                    }
                    return original(url, payload);
                };

                await host.writeDiaryReport();
                const insertCalls = calls.filter((c) => c.url === "/api/block/insertBlock");
                assert.equal(insertCalls.length, 1, "report must succeed on first insert without retry double-insert");
                assert.doesNotMatch(String(insertCalls[0].payload.data || ""), /^\s*#{1,4}(?:\s|$)/m, "inserted report markdown must NOT contain H1~H4 headings");
                const escapedHeadings = [...blocks.values()].filter((b) => b.type === "h" && ["h1", "h2", "h3", "h4"].includes(String(b.subType)) && !String(b.data).includes("小驴记录"));
                assert.equal(escapedHeadings.length, 0, "must NOT create any H1~H4 heading block escaping diary zone");
                const latest = host.auditEntries.at(-1);
                assert.equal(latest?.details?.ok, true, "diary report audit must record ok: true");
                const taggedReports = [...attrs.values()].filter((a) => a["custom-lv-module"] === "checkin-report" && a["custom-lv-lifelog"] === "1");
                assert.equal(taggedReports.length, 1, "exactly one report block must carry full LifeLog attrs");
                assert.equal(taggedReports[0]["custom-lv-source"], "siyuan-checkin");
                assert.equal(taggedReports[0]["custom-lv-event-id"], "report-2026-11-26");
            }
        }

        // 8. Delta 回归②：折叠区内预放同名/含首行手写备忘块时，绝不误认领或贴标，报告必须正常新插
        {
            const {host, blocks, attrs, calls} = createFakeHost();
            const docId = "20261126000000-doctoday";
            blocks.set("zone", {id: "zone", parentID: docId, type: "h", subType: "h4", data: "🐴 小驴记录"});
            attrs.set("zone", {"custom-lv-diary-zone": "1", fold: "1"});
            const manualMemoId = "manual-user-block";
            blocks.set(manualMemoId, {id: manualMemoId, parentID: docId, type: "p", data: "手写摘录：本期打卡报告（仅备忘，不是报告）"});
            const manualExactId = "manual-exact-text-block";
            blocks.set(manualExactId, {id: manualExactId, parentID: docId, type: "p", data: "[!TIP] 本期打卡报告 - 晨跑 5/5"});

            await host.writeDiaryReport();

            const insertCalls = calls.filter((c) => c.url === "/api/block/insertBlock");
            assert.equal(insertCalls.length, 1, "must NOT mis-claim handwritten memo block; must insert a new report block");
            assert.equal(attrs.get(manualMemoId), undefined, "handwritten memo block must NEVER be tagged with LifeLog attrs");
            assert.equal(attrs.get(manualExactId), undefined, "untagged exact-text user block before insert must NEVER be claimed or tagged");
            const latest = host.auditEntries.at(-1);
            assert.equal(latest?.details?.ok, true);
            const taggedReports = [...attrs.entries()].filter(([, a]) => a["custom-lv-module"] === "checkin-report");
            assert.equal(taggedReports.length, 1);
            assert.notEqual(taggedReports[0][0], manualMemoId);
            assert.notEqual(taggedReports[0][0], manualExactId);
            assert.equal(taggedReports[0][1]["custom-lv-lifelog"], "1");
        }

        // 9. Delta2 回归① & ②：模糊提交故障（内核已写+连接异常；已获 ID+首次位置回读暂失败）均仅 1 次 insertBlock、1 条汇总、1 条带 LifeLog
        for (const scenario of ["committed-then-transport-rejection", "committed-then-readback-unavailable"]) {
            const {host, blocks, attrs, calls} = createFakeHost();
            const original = host.kernelPost;
            let insertAttempts = 0;
            let hideReadback = false;
            host.kernelPost = async (url, payload) => {
                if (url === "/api/block/insertBlock") {
                    const res = await original(url, payload);
                    if (++insertAttempts === 1) {
                        if (scenario === "committed-then-transport-rejection") {
                            throw new Error("synthetic response lost after commit");
                        }
                        hideReadback = true;
                    }
                    return res;
                }
                if (url === "/api/block/getChildBlocks" && hideReadback) {
                    hideReadback = false;
                    return {code: -1};
                }
                return original(url, payload);
            };

            const result = await host.executeSummaryResidentWrite("2026-11-26");
            const summaries = [...blocks.values()].filter((b) => String(b.data).includes("lv-checkin-summary"));
            const tagged = summaries.filter((b) => attrs.get(b.id)?.["custom-lv-lifelog"] === "1").length;
            const root = calls.filter((c) => c.url === "/api/block/appendBlock" && String(c.payload.data).includes("lv-checkin-summary")).length;

            assert.equal(insertAttempts, 1, `${scenario}: must NEVER send a second insertBlock`);
            assert.equal(summaries.length, 1, `${scenario}: must produce exactly 1 summary block`);
            assert.equal(tagged, 1, `${scenario}: exactly 1 summary block must carry LifeLog attrs`);
            assert.equal(root, 0, `${scenario}: must NOT fall back to root appendBlock`);
            assert.equal(result.ok, true, `${scenario}: bounded retry must settle with ok: true`);
            assert.equal(host.summaryResidentWritten.size, 1);
        }

        // 9b. Delta2 边界：连接异常且内核实际未写时，重试也不得盲发第二次 insertBlock，且不误认领区内手写同名块，显式返回 ok: false
        {
            const {host, blocks, attrs, calls} = createFakeHost();
            const docId = "20261126000000-doctoday";
            blocks.set("zone", {id: "zone", parentID: docId, type: "h", subType: "h4", data: "🐴 小驴记录"});
            attrs.set("zone", {"custom-lv-diary-zone": "1", fold: "1"});
            const manualSameText = "manual-summary-copy";
            blocks.set(manualSameText, {id: manualSameText, parentID: docId, type: "p", data: "- 2026-11-26 · 1/1 · 记录 1 次 (lv-checkin-summary)"});

            const original = host.kernelPost;
            let insertAttempts = 0;
            host.kernelPost = async (url, payload) => {
                if (url === "/api/block/insertBlock") {
                    insertAttempts += 1;
                    calls.push({url, payload});
                    throw new Error("connection reset before commit");
                }
                return original(url, payload);
            };

            const result = await host.executeSummaryResidentWrite("2026-11-26");
            assert.equal(insertAttempts, 1, "uncommitted transport rejection must NOT trigger a second blind insertBlock on retry");
            assert.equal(result.ok, false, "unconfirmed ambiguous commit must explicitly return ok: false");
            assert.equal(host.summaryResidentWritten.size, 0);
            assert.equal(attrs.get(manualSameText), undefined, "pre-existing handwritten block must NEVER be claimed on ambiguous-commit retry");
        }

        // 9c. Delta2 边界：已获合法 blockId 但两次位置回读均失败 → 全程仍仅 1 次 insertBlock、显式失败；第 3 次手动重试仅复核并补属性成功
        {
            const {host, blocks, attrs} = createFakeHost();
            const original = host.kernelPost;
            let insertAttempts = 0;
            let failReadbacks = 2;
            host.kernelPost = async (url, payload) => {
                if (url === "/api/block/insertBlock") {
                    insertAttempts += 1;
                    return original(url, payload);
                }
                if (url === "/api/block/getChildBlocks" && insertAttempts > 0 && failReadbacks > 0) {
                    failReadbacks -= 1;
                    return {code: -1};
                }
                return original(url, payload);
            };

            const firstRes = await host.executeSummaryResidentWrite("2026-11-26");
            assert.equal(firstRes.ok, false, "persistent readback failure must return ok: false");
            assert.equal(insertAttempts, 1, "must NOT re-insert while blockId is pending verification");
            assert.equal(host.summaryResidentWritten.size, 0);

            const retryRes = await host.executeSummaryResidentWrite("2026-11-26");
            assert.equal(retryRes.ok, true, "manual retry after readback recovery must verify & tag existing block");
            assert.equal(insertAttempts, 1, "still only 1 insertBlock total");
            const summaries = [...blocks.values()].filter((b) => String(b.data).includes("lv-checkin-summary"));
            assert.equal(summaries.length, 1);
            assert.equal(attrs.get(summaries[0].id)?.["custom-lv-lifelog"], "1");
        }

        // 10. C-02 日记块缓存自愈：SQL 未命中且缓存旧 id 的 updateBlock 非 0 → 清缓存并回退 appendBlock 一次；成功后换新 id，不重复写
        {
            const {host, calls} = createFakeHost();
            host.resolveJournalTarget = async () => ({docId: "doc-c02", docName: "BoundDoc"});
            const key = "doc-c02::tpl-c02::2026-11-26";
            host._journalBlockCache = new Map([[key, "stale-block-id"]]);
            const updates = [];
            let appends = 0;
            host.kernelPost = async (url, payload) => {
                calls.push({url, payload});
                if (url === "/api/query/sql") return {code: 0, data: []};
                if (url === "/api/block/updateBlock") {
                    updates.push(payload.id);
                    return payload.id === "stale-block-id" ? {code: -1, msg: "block not found"} : {code: 0, data: null};
                }
                if (url === "/api/block/appendBlock") {
                    appends += 1;
                    return {code: 0, data: [{doOperations: [{id: "fresh-block-id"}]}]};
                }
                return {code: 0, data: null};
            };
            const first = await host.writeJournalEntry({id: "tpl-c02", name: "T"}, "2026-11-26", "- 第一次", {mode: "doc", docId: "doc-c02", notebookId: ""});
            assert.equal(first.ok, true, "C-02 updateBlock 非 0 后必须回退 appendBlock 一次");
            assert.equal(first.updated, false);
            assert.deepEqual(updates, ["stale-block-id"], "先尝试旧缓存 id");
            assert.equal(appends, 1, "只回退 appendBlock 一次");
            assert.equal(host._journalBlockCache.get(key), "fresh-block-id", "坏缓存必须清掉并替换为 append 回执 id");

            const second = await host.writeJournalEntry({id: "tpl-c02", name: "T"}, "2026-11-26", "- 第二次", {mode: "doc", docId: "doc-c02", notebookId: ""});
            assert.equal(second.ok, true, "第二次写入命中新缓存并 updateBlock");
            assert.equal(second.updated, true);
            assert.deepEqual(updates, ["stale-block-id", "fresh-block-id"]);
            assert.equal(appends, 1, "update 成功不得重复 append");
        }

        // 10b. C-02 边界：回退 appendBlock 也失败 → 透传 append-failed 且坏缓存已清除，下一次不会继续卡死在旧 id
        {
            const {host} = createFakeHost();
            host.resolveJournalTarget = async () => ({docId: "doc-c02b", docName: "BoundDoc"});
            const key = "doc-c02b::tpl-c02::2026-11-26";
            host._journalBlockCache = new Map([[key, "stale-2"]]);
            let appends = 0;
            host.kernelPost = async (url) => {
                if (url === "/api/query/sql") return {code: 0, data: []};
                if (url === "/api/block/updateBlock") return {code: -1, msg: "gone"};
                if (url === "/api/block/appendBlock") {
                    appends += 1;
                    return {code: -1, msg: "append rejected"};
                }
                return {code: 0, data: null};
            };
            const res = await host.writeJournalEntry({id: "tpl-c02", name: "T"}, "2026-11-26", "- x", {mode: "doc", docId: "doc-c02b", notebookId: ""});
            assert.equal(res.ok, false);
            assert.equal(res.reason, "append-failed", "回退 append 失败必须透传真实错误");
            assert.equal(appends, 1, "只能回退 appendBlock 一次");
            assert.equal(host._journalBlockCache.has(key), false, "失败后坏缓存也必须清除，避免下一次继续卡死");
        }

        // 10c. C-02 幂等：缓存命中且 updateBlock 成功 → 不触发任何 appendBlock，缓存保留当前块 id
        {
            const {host} = createFakeHost();
            host.resolveJournalTarget = async () => ({docId: "doc-c02c", docName: "BoundDoc"});
            const key = "doc-c02c::tpl-c02::2026-11-26";
            host._journalBlockCache = new Map([[key, "cached-block-id"]]);
            const updates = [];
            let appends = 0;
            host.kernelPost = async (url, payload) => {
                if (url === "/api/block/updateBlock") {
                    updates.push(payload.id);
                    return {code: 0, data: null};
                }
                if (url === "/api/block/appendBlock") {
                    appends += 1;
                    return {code: 0, data: []};
                }
                return {code: 0, data: null};
            };
            const res = await host.writeJournalEntry({id: "tpl-c02", name: "T"}, "2026-11-26", "- ok", {mode: "doc", docId: "doc-c02c", notebookId: ""});
            assert.equal(res.ok, true);
            assert.equal(res.updated, true);
            assert.deepEqual(updates, ["cached-block-id"]);
            assert.equal(appends, 0, "update 成功不得 append");
            assert.equal(host._journalBlockCache.get(key), "cached-block-id");
        }

        console.log("✓ diary-zone-bypass.test.cjs: 正向3入口、3大故障注入与 Delta/Delta2 全边界回归全部通过！");
    })().catch((err) => {
        console.error(err);
        process.exit(1);
    });
} finally {
    // Allow async IIFE to finish before cleanup; register exit cleanup
    process.on("exit", () => {
        try { fs.rmSync(outDir, {recursive: true, force: true}); } catch {}
    });
}
