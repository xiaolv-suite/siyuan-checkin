const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const ts = require("typescript");

const root = path.resolve(__dirname, "..");
const outDir = fs.mkdtempSync(path.join(os.tmpdir(), "lc-diary-zone-bypass-"));

try {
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

    const hostClassTs = `
class DiaryBypassTestHost {
${writeDiaryReportSrc}
${executeSummarySrc}
${writeJournalSrc}
${appendSectionSrc}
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
        () => "2026-11-26",
        () => new Date(2026, 10, 26),
        (list, item) => [...list, item],
        (err) => (err instanceof Error ? err.message : String(err || "")),
        () => "SELECT 1 FROM blocks WHERE 1=0",
        () => [],
        () => "",
        {setTimeout: (cb) => { cb(); return 0; }},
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
            if (url === "/api/query/sql") {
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

        console.log("✓ diary-zone-bypass.test.cjs: 3 处今日日记写入旁路修复回归全部通过！");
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
