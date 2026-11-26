const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

const indexPath = path.resolve(__dirname, "../src/index.ts");
const sourceText = fs.readFileSync(indexPath, "utf8");
const sf = ts.createSourceFile(indexPath, sourceText, ts.ScriptTarget.ES2022, true);

function extractMethodSource(name) {
    let found = "";
    const visit = (node) => {
        if (found) return;
        if (ts.isMethodDeclaration(node) && node.name && node.name.text === name) {
            found = sourceText.slice(node.getStart(sf), node.end);
            return;
        }
        ts.forEachChild(node, visit);
    };
    visit(sf);
    assert.ok(found, `Method ${name} not found in src/index.ts`);
    return found;
}

const resolveSrc = extractMethodSource("resolveJournalTarget");
const ingestSrc = extractMethodSource("ingestHealthInbox");

const compiledHostCode = ts.transpileModule(
    `
    class JournalAndHealthHost {
        journalIntegrationPref: any = { mode: "daily", docId: "", notebookId: "" };
        journalTargetCache: any = null;
        healthInbox: any = { enabled: false, docId: "", metricBindings: [{ metric: "steps", itemId: "h1" }] };
        disposed = false;
        disposing = false;
        acceptingOperations = true;
        storageReady = true;
        healthInFlight: any = null;
        healthGeneration = 0;
        sourceIngestReports: any = {};
        sourceStates: any = {};
        sourceConfigs: any = {};
        healthScanFingerprint = "";
        healthScanCursor = "";
        kernelPost: any = async () => ({ code: 0, data: [] });
        listNotebooksForJournal: any = async () => [{ id: "nb-main", name: "DailyNote" }];
        ${resolveSrc}
        ${ingestSrc}
    }
    return JournalAndHealthHost;
    `,
    { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } },
).outputText;

const HostCls = new Function(
    "dateKey",
    "currentCalendarDate",
    "t",
    "evaluateSourceTrigger",
    "recordSourceAttempt",
    "createSourceIngestReport",
    "getHealthInboxFingerprint",
    "scanBoundedPages",
    "blockIdCursorClause",
    "parseHealthInboxLine",
    compiledHostCode,
)(
    () => "2026-11-26",
    () => new Date(2026, 10, 26),
    (k) => k,
    () => ({ allowed: true }),
    (s) => s,
    (mode) => ({ mode, outcome: "ok", scanned: 0 }),
    () => "fp-1",
    async () => ({ rows: [], cursor: "", advanced: false }),
    () => "",
    () => null,
);

(async () => {
    // 1. 源码守卫：resolveJournalTarget 严禁无参 createDailyNote({}) 危险回退
    assert.equal(/createDailyNote["']?\s*,\s*\{\s*\}/.test(resolveSrc), false, "禁止残留无参 createDailyNote({}) 回退");

    // 2. healthInbox.enabled = false 时：ingestHealthInbox 0 次 resolveJournalTarget、0 次 createDailyNote
    {
        const host = new HostCls();
        host.healthInbox = { enabled: false, docId: "", metricBindings: [{ metric: "steps", itemId: "h1" }] };
        let resolveCalls = 0;
        let createCalls = 0;
        host.resolveJournalTarget = async () => {
            resolveCalls += 1;
            return { docId: "doc-1", docName: "2026-11-26" };
        };
        host.kernelPost = async (url) => {
            if (url.includes("createDailyNote")) createCalls += 1;
            return { code: 0, data: [] };
        };
        await host.ingestHealthInbox(false, "interval");
        assert.equal(resolveCalls, 0, "healthInbox.enabled=false 时不得调用 resolveJournalTarget");
        assert.equal(createCalls, 0, "healthInbox.enabled=false 时不得创建日记");
    }

    // 3. healthInbox.enabled = true 或 preview=true 且未绑定 docId 时：只读查找 (create=false)，0 次 createDailyNote
    {
        for (const isPreview of [false, true]) {
            const host = new HostCls();
            host.healthInbox = { enabled: !isPreview, docId: "", metricBindings: [{ metric: "steps", itemId: "h1" }] };
            let createCalls = 0;
            const createArgs = [];
            const origResolve = host.resolveJournalTarget.bind(host);
            host.resolveJournalTarget = (integration, create) => {
                createArgs.push(create);
                return origResolve(integration, create);
            };
            host.kernelPost = async (url) => {
                if (url.includes("getNotebookConf")) return { code: 0, data: { conf: { dailyNoteSavePath: "/daily note/2026-11-26" } } };
                if (url.includes("renderSprig")) return { code: 0, data: "/daily note/2026-11-26" };
                if (url.includes("sql")) return { code: 0, data: [] };
                if (url.includes("getIDsByHPath")) return { code: 0, data: [] };
                if (url.includes("createDailyNote")) createCalls += 1;
                return { code: 0, data: [] };
            };
            await host.ingestHealthInbox(isPreview, "interval");
            assert.deepEqual(createArgs, [false], `后台/预览(${isPreview})必须传 create=false`);
            assert.equal(createCalls, 0, `后台/预览(${isPreview})严禁调用 createDailyNote`);
        }
    }

    // 4. SQL 返回空但 /api/filetree/getIDsByHPath 命中已有日记时：直接复用命中 ID，0 次 createDailyNote
    {
        const host = new HostCls();
        let createCalls = 0;
        host.listNotebooksForJournal = async () => [
            { id: "nb-other", name: "工作" },
            { id: "nb-local", name: "日常" },
        ];
        global.window = { siyuan: { storage: { "local-dailynoteid": "nb-local" } } };
        const usedNotebooks = [];
        host.kernelPost = async (url, payload) => {
            if (url.includes("getNotebookConf")) {
                usedNotebooks.push(payload.notebook);
                return { code: 0, data: { conf: { dailyNoteSavePath: "/2026/11/2026-11-26" } } };
            }
            if (url.includes("renderSprig")) return { code: 0, data: "/2026/11/2026-11-26" };
            if (url.includes("sql")) return { code: 0, data: [] };
            if (url.includes("getIDsByHPath")) return { code: 0, data: ["20261126000216-existing"] };
            if (url.includes("createDailyNote")) createCalls += 1;
            return { code: 0, data: [] };
        };
        const res = await host.resolveJournalTarget(host.journalIntegrationPref, true);
        assert.equal(usedNotebooks[0], "nb-local", "应优先对齐 local-dailynoteid 指定的日记本");
        assert.equal(res.docId, "20261126000216-existing", "SQL 未命中但文件树命中时必须复用已有文档 ID");
        assert.equal(createCalls, 0, "文件树命中时必须 0 次 createDailyNote");
    }

    // 5. 三态 fail-closed 负例：getNotebookConf 失败 / renderSprig 失败 / getIDsByHPath 非零或抛错 -> unknown 状态拒绝盲建，0 次 createDailyNote
    {
        const failCases = [
            {
                name: "getNotebookConf code=-1",
                handler: async (url) => url.includes("getNotebookConf") ? { code: -1, msg: "err" } : { code: 0, data: [] },
            },
            {
                name: "renderSprig invalid path",
                handler: async (url) => {
                    if (url.includes("getNotebookConf")) return { code: 0, data: { conf: { dailyNoteSavePath: "/daily" } } };
                    if (url.includes("renderSprig")) return { code: -1, data: "" };
                    return { code: 0, data: [] };
                },
            },
            {
                name: "getIDsByHPath code=-1",
                handler: async (url) => {
                    if (url.includes("getNotebookConf")) return { code: 0, data: { conf: { dailyNoteSavePath: "/daily/2026-11-26" } } };
                    if (url.includes("renderSprig")) return { code: 0, data: "/daily/2026-11-26" };
                    if (url.includes("sql")) return { code: 0, data: [] };
                    if (url.includes("getIDsByHPath")) return { code: -1, msg: "index busy" };
                    return { code: 0, data: [] };
                },
            },
            {
                name: "getIDsByHPath throws",
                handler: async (url) => {
                    if (url.includes("getNotebookConf")) return { code: 0, data: { conf: { dailyNoteSavePath: "/daily/2026-11-26" } } };
                    if (url.includes("renderSprig")) return { code: 0, data: "/daily/2026-11-26" };
                    if (url.includes("sql")) return { code: 0, data: [] };
                    if (url.includes("getIDsByHPath")) throw new Error("network error");
                    return { code: 0, data: [] };
                },
            },
        ];

        for (const fc of failCases) {
            const host = new HostCls();
            let createCalls = 0;
            host.kernelPost = async (url, payload) => {
                if (url.includes("createDailyNote")) {
                    createCalls += 1;
                    return { code: 0, data: { id: "should-not-create" } };
                }
                return fc.handler(url, payload);
            };
            const res = await host.resolveJournalTarget(host.journalIntegrationPref, true);
            assert.equal(res.docId, "", `${fc.name}: unknown 状态不得返回新建 docId`);
            assert.equal(createCalls, 0, `${fc.name}: unknown 状态必须 fail-closed（0 次 createDailyNote）`);
        }
    }

    // 6. 并发单飞互斥锁：SQL 与文件树均 confirmed-missing 时并发调用 resolveJournalTarget 仅触发 1 次 createDailyNote({notebook})
    {
        const host = new HostCls();
        let createCalls = 0;
        const createPayloads = [];
        host.kernelPost = async (url, payload) => {
            if (url.includes("getNotebookConf")) return { code: 0, data: { conf: { dailyNoteSavePath: "/daily/2026-11-26" } } };
            if (url.includes("renderSprig")) return { code: 0, data: "/daily/2026-11-26" };
            if (url.includes("sql")) return { code: 0, data: [] };
            if (url.includes("getIDsByHPath")) {
                await new Promise((r) => setTimeout(r, 20));
                return { code: 0, data: [] };
            }
            if (url.includes("createDailyNote")) {
                createCalls += 1;
                createPayloads.push(payload);
                await new Promise((r) => setTimeout(r, 20));
                return { code: 0, data: { id: "20261126090000-created1" } };
            }
            return { code: 0, data: [] };
        };
        const [r1, r2, r3] = await Promise.all([
            host.resolveJournalTarget(host.journalIntegrationPref, true),
            host.resolveJournalTarget(host.journalIntegrationPref, true),
            host.resolveJournalTarget(host.journalIntegrationPref, true),
        ]);
        assert.equal(createCalls, 1, "并发调用 resolveJournalTarget 必须通过单飞互斥锁合并为 1 次 createDailyNote");
        assert.equal(createPayloads[0]?.notebook, "nb-main");
        assert.equal(r1.docId, "20261126090000-created1");
        assert.equal(r2.docId, "20261126090000-created1");
        assert.equal(r3.docId, "20261126090000-created1");
    }

    console.log("小驴打卡防重复建日记与健康收件箱只读守卫测试全部通过 (6/6)。");
})().catch((err) => {
    console.error(err);
    process.exitCode = 1;
});
