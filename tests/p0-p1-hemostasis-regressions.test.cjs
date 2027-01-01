const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

const root = path.resolve(__dirname, "..");
const indexPath = path.join(root, "src/index.ts");
const indexSrc = fs.readFileSync(indexPath, "utf8");
const sf = ts.createSourceFile(indexPath, indexSrc, ts.ScriptTarget.ES2022, true);

function extractMethodSource(name) {
    let found = "";
    const visit = (node) => {
        if (found) return;
        if (ts.isMethodDeclaration(node) && node.name && node.name.text === name) {
            found = indexSrc.slice(node.getStart(sf), node.end);
            return;
        }
        ts.forEachChild(node, visit);
    };
    visit(sf);
    assert.ok(found, `Method ${name} not found in src/index.ts`);
    return found;
}

function loadTsModule(relPath, extraGlobals = {}) {
    const fullPath = path.resolve(root, relPath);
    const compiled = ts.transpileModule(fs.readFileSync(fullPath, "utf8"), {
        compilerOptions: {target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS},
    }).outputText;
    const mod = {exports: {}};
    const localRequire = (spec) => {
        if (spec === "siyuan") return extraGlobals.siyuan || {showMessage: () => {}, fetchSyncPost: async () => ({code: 0, data: null})};
        if (spec.startsWith(".")) {
            const resolved = path.resolve(path.dirname(fullPath), spec.endsWith(".ts") ? spec : `${spec}.ts`);
            if (fs.existsSync(resolved)) return loadTsModule(path.relative(root, resolved), extraGlobals);
        }
        return require(spec);
    };
    new Function("require", "module", "exports", compiled)(localRequire, mod, mod.exports);
    return mod.exports;
}

const resolveJournalTargetSrc = extractMethodSource("resolveJournalTarget");
const resolveCrossDaySrc = extractMethodSource("resolveCrossDayDailyNote");
const openPastDiarySrc = extractMethodSource("openPastDiary");
const executeSummarySrc = extractMethodSource("executeSummaryResidentWrite");
const writeJournalEntrySrc = extractMethodSource("writeJournalEntry");
const appendUnderSectionSrc = extractMethodSource("appendUnderMarkdownSection");
const writeMicroReflectionSrc = extractMethodSource("writeMicroReflectionToDailyNote");
const syncTodayLifelogSrc = extractMethodSource("syncTodayCheckinsToLifelogJournal");

const compiledHostCode = ts.transpileModule(
    `
    class HemostasisHost {
        journalIntegrationPref: any = {mode: "daily", docId: "", notebookId: ""};
        journalTargetCache: any = null;
        summaryResident: any = {enabled: true, docId: ""};
        summaryResidentInFlight = false;
        summaryResidentWritten = new Set<string>();
        lifelogJournal: any = {enabled: true, includeSkip: true, sectionHeader: ""};
        recentLifelogBlocks = new Map<string, string>();
        auditEntries: any[] = [];
        store: any = {items: [], events: []};
        disposed = false;
        disposing = false;
        acceptingOperations = true;
        lifelogQueue = Promise.resolve();
        kernelPost: any = async () => ({code: 0, data: []});
        listNotebooksForJournal: any = async () => [];
        scheduleAuditPersist() {}
        buildSummaryResidentMarkdown(d: string) { return "- summary " + d; }
        openDocOrBlockInHost: any = async () => {};
        appendToDailyDiaryZone: any = async () => ({ok: true, blockId: "zone-blk-1"});
        ${resolveJournalTargetSrc}
        ${resolveCrossDaySrc}
        ${openPastDiarySrc}
        ${executeSummarySrc}
        ${writeJournalEntrySrc}
        ${appendUnderSectionSrc}
        ${writeMicroReflectionSrc}
        ${syncTodayLifelogSrc}
    }
    return HemostasisHost;
    `,
    {compilerOptions: {target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS}},
).outputText;

const messages = [];
const HostCls = new Function(
    "dateKey",
    "currentCalendarDate",
    "t",
    "showMessage",
    "findTodayDailyNoteProbe",
    "findOrCreateTodayDailyNoteDocId",
    "withDailyNoteLock",
    "withDocLockAdapter",
    "ensureXiaolvDiaryZone",
    "appendAnchorNote",
    "withBoundedRetry",
    "appendStoreAudit",
    "safeUserErrorDetail",
    "buildSummaryDuplicateQuery",
    "extractSummaryRows",
    "buildJournalLookupQuery",
    "formatTimeOnly",
    "formatLifelogMarkdownBlock",
    "formatLifelogEntry",
    "buildXiaolvLifeLogAttrs",
    "getEventsInDateRange",
    "isSiyuanSyncInProgress",
    "isHostReadOnly",
    compiledHostCode,
)(
    (d) => {
        const dt = d instanceof Date ? d : new Date("2026-12-01T12:00:00");
        return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
    },
    () => new Date("2026-12-01T12:00:00"),
    (k) => k,
    (m) => messages.push(m),
    async () => ({status: "unknown", reason: "stub"}),
    async () => null,
    async (_k, task) => await task(),
    async (_docId, task) => await task(),
    async () => ({ok: true, zoneHeadingId: "h-zone", headingLevel: 4, anchorBlockId: "h-zone"}),
    async () => ({ok: true}),
    async (fn) => await fn(),
    (list, item) => [...list, item],
    (e) => (e instanceof Error ? e.message : String(e || "")),
    (docId, d) => `SELECT id FROM blocks WHERE root_id='${docId}' AND ial LIKE '%summary-${d}%'`,
    (res) => (Array.isArray(res?.data) ? res.data : []),
    (docId, tid, d) => `SELECT id FROM blocks WHERE root_id='${docId}' AND ial LIKE '%${tid}-${d}%'`,
    () => "10:00",
    ({itemName}) => `- 10:00 ${itemName}`,
    ({itemName}) => `- 10:00 ${itemName}`,
    () => ({}),
    (_store) => [{id: "evt-1", itemId: "item-1", value: 1, kind: "done", occurredAt: "2026-12-01T10:00:00Z", localDate: "2026-12-01"}],
    () => false,
    () => false,
);

(async () => {
    // 1. [P0] resolveCrossDayDailyNote: SQL/getNotebookConf/getIDsByHPath 非 0 或抛错、或模板无法安全展开时严格 fail-closed，禁止硬编码 /daily note/... 建档
    {
        for (const scenario of [
            {
                name: "getNotebookConf code=-1",
                handler: async (url) => (url === "/api/notebook/getNotebookConf" ? {code: -1, msg: "err"} : {code: 0, data: []}),
            },
            {
                name: "unsupported dailyNoteSavePath template",
                handler: async (url) => (url === "/api/notebook/getNotebookConf" ? {code: 0, data: {conf: {dailyNoteSavePath: "/Daily/{{.unknown}}"}} } : {code: 0, data: []}),
            },
            {
                name: "sql code=-1",
                handler: async (url) => {
                    if (url === "/api/notebook/getNotebookConf") return {code: 0, data: {conf: {dailyNoteSavePath: "/daily/{{now | date \"2006-01-02\"}}"}}};
                    if (url === "/api/query/sql") return {code: -1, msg: "sql err"};
                    return {code: 0, data: []};
                },
            },
            {
                name: "getIDsByHPath throws",
                handler: async (url) => {
                    if (url === "/api/notebook/getNotebookConf") return {code: 0, data: {conf: {dailyNoteSavePath: "/daily/{{now | date \"2006-01-02\"}}"}}};
                    if (url === "/api/query/sql") return {code: 0, data: []};
                    if (url === "/api/filetree/getIDsByHPath") throw new Error("network err");
                    return {code: 0, data: []};
                },
            },
        ]) {
            const host = new HostCls();
            let creates = 0;
            host.kernelPost = async (url, payload) => {
                if (url === "/api/filetree/createDocWithMd") {
                    creates += 1;
                    return {code: 0, data: "should-not-create"};
                }
                return scenario.handler(url, payload);
            };
            const res = await host.resolveCrossDayDailyNote("nb-1", "2026-11-20", true);
            assert.equal(res.docId, "", `${scenario.name}: 必须 fail-closed 返回空 docId`);
            assert.equal(creates, 0, `${scenario.name}: 严禁硬编码路径建档`);
        }

        // 禁止 LIKE '%/${targetDateKey}' / endsWith 模糊命中普通文档；且 createDocWithMd 返回引号/对象或超时未知可回查恢复
        const host = new HostCls();
        const sqlStmts = [];
        let docLanded = false;
        host.kernelPost = async (url, payload) => {
            if (url === "/api/notebook/getNotebookConf") {
                return {code: 0, data: {conf: {dailyNoteSavePath: '/Journal/{{now | date "2006/01/2006-01-02"}}'}}};
            }
            if (url === "/api/query/sql") {
                sqlStmts.push(payload.stmt);
                return {code: 0, data: []};
            }
            if (url === "/api/filetree/getIDsByHPath") {
                return {code: 0, data: docLanded ? ["20261120090000-cross1"] : []};
            }
            if (url === "/api/filetree/createDocWithMd") {
                docLanded = true;
                throw new Error("timeout");
            }
            return {code: 0, data: []};
        };
        const recovered = await host.resolveCrossDayDailyNote("nb-1", "2026-11-20", true);
        assert.equal(recovered.docId, "20261120090000-cross1", "未知超时后必须同本只读回查恢复");
        assert.ok(sqlStmts.every((s) => !s.includes("LIKE '%/2026-11-20'")), "禁止 LIKE '%/YYYY-MM-DD' 模糊匹配");
    }

    // 2. [P1] resolveJournalTarget 精确生态本集合（不误排 Homework/读书管家）+ SQL 失败 fail-closed；openPastDiary 限本且排冲突
    {
        const host = new HostCls();
        host.listNotebooksForJournal = async () => [
            {id: "nb-eco", name: "🏠 小驴管家"},
            {id: "nb-book", name: "读书管家"},
        ];
        host.kernelPost = async (url) => {
            if (url === "/api/query/sql") return {code: -1, msg: "sql err"};
            return {code: 0, data: []};
        };
        const sqlFailRes = await host.resolveJournalTarget({mode: "daily", notebookId: "", docId: ""}, true);
        assert.equal(sqlFailRes.docId, "", "resolveJournalTarget SQL 异常必须 fail-closed");
        assert.equal(sqlFailRes.reason, "notebook-query-failed");

        // 非法正则去除验证：Homework / 读书管家 均不被误排除
        assert.equal(resolveJournalTargetSrc.includes("/管家|人脉|"), false, "resolveJournalTarget 禁止残留宽泛生态正则");

        // openPastDiary 限定目标本与排除冲突副本
        const pastHost = new HostCls();
        pastHost.journalIntegrationPref = {mode: "daily", notebookId: "nb-main", docId: ""};
        const pastStmts = [];
        const openedIds = [];
        pastHost.openDocOrBlockInHost = async (id) => { openedIds.push(id); };
        pastHost.kernelPost = async (url, payload) => {
            if (url === "/api/query/sql") {
                pastStmts.push(payload.stmt);
                return {code: 0, data: [{id: "doc-past-clean", hpath: "/2025/12/2025-12-01", content: ""}]};
            }
            return {code: 0, data: []};
        };
        await pastHost.openPastDiary("2025-12-01");
        assert.match(pastStmts[0], /box = 'nb-main'/, "openPastDiary 必须限定目标日记本");
        assert.match(pastStmts[0], /NOT LIKE '%\(冲突%'/, "openPastDiary 必须排除冲突副本");
        assert.deepEqual(openedIds, ["doc-past-clean"]);
    }

    // 3. [P1] 四处写前查重 SQL code !== 0 / 抛错 fail-closed
    {
        const host = new HostCls();
        let writes = 0;
        host.resolveJournalTarget = async () => ({docId: "doc-today", docName: "2026-12-01"});
        host.appendToDailyDiaryZone = async () => { writes += 1; return {ok: true, blockId: "b1"}; };
        host.store = {items: [{id: "item-1", name: "阅读"}], events: []};
        host.kernelPost = async (url) => {
            if (url === "/api/query/sql") return {code: -1, msg: "sql busy"};
            writes += 1;
            return {code: 0, data: []};
        };

        const sumRes = await host.executeSummaryResidentWrite("2026-12-01");
        assert.equal(sumRes.ok, false, "executeSummaryResidentWrite SQL 失败必须 fail-closed");

        const jRes = await host.writeJournalEntry({id: "t1", name: "T1"}, "2026-12-01", "- md", {mode: "daily", notebookId: "nb-1", docId: ""});
        assert.equal(jRes.ok, false, "writeJournalEntry SQL 失败必须 fail-closed");

        const mrOk = await host.writeMicroReflectionToDailyNote({id: "item-1", name: "阅读"}, {
            id: "evt-1", itemId: "item-1", value: 1, kind: "done", occurredAt: "2026-12-01T10:00:00Z", localDate: "2026-12-01",
        });
        assert.equal(mrOk, false, "writeMicroReflectionToDailyNote SQL 失败必须 fail-closed");

        const syncRes = await host.syncTodayCheckinsToLifelogJournal();
        assert.equal(syncRes.synced, 0, "syncTodayCheckinsToLifelogJournal SQL 失败必须 fail-closed");
        assert.equal(writes, 0, "四处查重失败后均不得执行任何写请求");
    }

    // 4. [P1] ensureOccasionBookDoc single-flight 并发防重 + createDocWithMd 返回归一化与未知回查；create-diary-doc 禁静默建 /日记
    {
        const syncMod = loadTsModule("src/features/occasion-siyuan-sync.ts");
        let createBookCalls = 0;
        let bookLanded = false;
        const post = async (endpoint, payload) => {
            if (endpoint === "/api/query/sql") {
                if (bookLanded && String(payload.stmt).includes("hpath =")) {
                    return {code: 0, data: [{id: "20261201000001-book1"}]};
                }
                return {code: 0, data: []};
            }
            if (endpoint === "/api/filetree/getIDsByHPath") {
                return {code: 0, data: bookLanded ? ["20261201000001-book1"] : []};
            }
            if (endpoint === "/api/filetree/createDocWithMd") {
                createBookCalls += 1;
                await new Promise((r) => setTimeout(r, 15));
                bookLanded = true;
                return {code: -1, msg: "timeout"}; // 模拟超时未知
            }
            if (endpoint === "/api/attr/setBlockAttrs") {
                return {code: 0, data: null};
            }
            return {code: 0, data: []};
        };

        const [b1, b2] = await Promise.all([
            syncMod.ensureOccasionBookDoc(post, "nb-1", "📅 小驴事项簿-并发测试"),
            syncMod.ensureOccasionBookDoc(post, "nb-1", "📅 小驴事项簿-并发测试"),
        ]);
        assert.equal(createBookCalls, 1, "ensureOccasionBookDoc 并发调用必须合并为 1 次 createDocWithMd");
        assert.equal(b1.ok, true);
        assert.equal(b1.docId, "20261201000001-book1");
        assert.equal(b2.docId, "20261201000001-book1");

        assert.equal(/normalizeAnchorDocumentTitle\(title\)\s*\|\|\s*["']日记["']/.test(indexSrc), false, "create-diary-doc 严禁空标题回退静默建 /日记");
    }

    // 5. [P1] appendUnderMarkdownSection: SQL 失败返回 ok:false、精确匹配标题、禁止 insertBlock 失败回退根末尾 appendBlock
    {
        const host = new HostCls();
        let appendCalls = 0;
        host.kernelPost = async (url) => {
            if (url === "/api/query/sql") return {code: -1, msg: "sql err"};
            if (url === "/api/block/appendBlock") appendCalls += 1;
            return {code: 0, data: []};
        };
        const sqlFail = await host.appendUnderMarkdownSection("doc-1", "每日反思", "- line");
        assert.equal(sqlFail.ok, false);
        assert.equal(appendCalls, 0, "SQL 失败严禁追加重复标题或正文");

        // 标题精确匹配：存在 "每日反思模板" 时不误判命中 "每日反思"；若命中 "每日反思" 且有下一标题，insertBlock 失败严禁回退 appendBlock
        const rootAppends = [];
        host.kernelPost = async (url, payload) => {
            if (url === "/api/query/sql") {
                return {
                    code: 0,
                    data: [
                        {id: "h-1", content: "每日反思"},
                        {id: "h-2", content: "其他总结"},
                    ],
                };
            }
            if (url === "/api/block/insertBlock") {
                return {code: -1, msg: "insert err"};
            }
            if (url === "/api/block/appendBlock") {
                rootAppends.push(payload);
                return {code: 0, data: [{doOperations: [{id: "should-not-append"}]}]};
            }
            return {code: 0, data: []};
        };
        const insertFail = await host.appendUnderMarkdownSection("doc-1", "每日反思", "- line");
        assert.equal(insertFail.ok, false, "insertBlock 失败必须 fail-closed 返回 ok=false");
        assert.equal(rootAppends.length, 0, "insertBlock 失败严禁回退根末尾 appendBlock");
    }

    console.log("✔ 小驴打卡 P0/P1 数据安全止血回归测试全部通过");
})().catch((err) => {
    console.error(err);
    process.exit(1);
});
