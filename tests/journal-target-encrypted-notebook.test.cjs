/* P2-4 守门：日记目标解析遇到「锁定加密本」时，不再把提示退化成 notebook-not-found。
   覆盖：
   1. 显式配置的日记本命中加密本（no-notebook / notebook-not-found 两条失败分支）→ 可读中文加密提示，0 内核写；
   2. 普通本 / 未知本 / 3.8 无加密标记 → 保持原 fallback，行为不变；
   3. 正常解析成功路径不触发加密判定，不引入额外内核调用。 */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const ts = require("typescript");

const root = path.join(__dirname, "..");
const sourceRoot = path.join(root, "src");
const outputRoot = fs.mkdtempSync(path.join(os.tmpdir(), "siyuan-journal-target-enc-"));

function transpileTo(relative, destinationRelative) {
    const source = fs.readFileSync(path.join(sourceRoot, relative), "utf8");
    const output = ts.transpileModule(source, {
        compilerOptions: {target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS},
    }).outputText;
    const destination = path.join(outputRoot, destinationRelative);
    fs.mkdirSync(path.dirname(destination), {recursive: true});
    fs.writeFileSync(destination, output, "utf8");
    return destination;
}

/* 适配器复用 WO-05 的共享 gate；这里只验证失败原因回填函数。 */
transpileTo("render/lv-encrypted-notebook.ts", "render/lv-encrypted-notebook.js");
transpileTo("render/lv-en-wire.ts", "render/lv-en-wire.js");
transpileTo("render/core/lv-doctor.ts", "render/core/lv-doctor.js");
transpileTo("render/core/lv-shared-slots.ts", "render/core/lv-shared-slots.js");
transpileTo("render/core/lv-runtime-v2.ts", "render/core/lv-runtime-v2.js");
transpileTo("render/core/lv-migration-dr.ts", "render/core/lv-migration-dr.js");
transpileTo("features/encrypted-notebook.ts", "features/encrypted-notebook.js");
const adapter = require(path.join(outputRoot, "features", "encrypted-notebook.js"));
const BLOCKED = "「加密日记」是加密笔记本，暂不支持日记、事项与锚点写入。请改用普通笔记本。";

/* —— 0. 轻量单测：未绑定卫兵 / 空 notebookId / 判定异常都保留原 fallback —— */
(async () => {
    assert.equal(await adapter.encryptedNotebookTargetFailureReason(null, "nb-enc", "notebook-not-found"), "notebook-not-found", "未绑定卫兵必须保持 fallback");
    let called = 0;
    const throwingGuard = {guardNotebook: async () => { called += 1; throw new Error("gate-down"); }};
    assert.equal(await adapter.encryptedNotebookTargetFailureReason(throwingGuard, "nb-enc", "notebook-not-found"), "notebook-not-found", "判定异常必须保持 fallback");
    assert.equal(called, 1);
    assert.equal(await adapter.encryptedNotebookTargetFailureReason({guardNotebook: async () => ({ok: true})}, "", "no-notebook"), "no-notebook", "空 notebookId 不触发判定");

    /* —— 0b. 真实 gate 闭环：closed+encrypted / Locked 状态命中，普通本放行 —— */
    {
        const realGuard = adapter.createCheckinEncryptedNotebookGuard(async (url) => {
            if (url === "/api/notebook/lsNotebooks") {
                return {code: 0, data: {notebooks: [
                    {id: "nb-enc", name: "加密日记", encrypted: true, closed: true},
                    {id: "nb-locked", name: "锁定日记", encrypted: false, state: "Locked", closed: true},
                    {id: "nb-plain", name: "普通日记", closed: false},
                ]}};
            }
            return {code: 0, data: []};
        });
        const encryptedReason = await adapter.encryptedNotebookTargetFailureReason(realGuard, "nb-enc", "notebook-not-found");
        assert.match(encryptedReason, /加密笔记本/, "真实 gate 必须把 closed 加密本映射成可读提示");
        assert.match(encryptedReason, /加密日记/, "提示必须带笔记本名称");
        assert.match(encryptedReason, /请改用普通笔记本/, "提示必须给出可操作建议");
        const lockedReason = await adapter.encryptedNotebookTargetFailureReason(realGuard, "nb-locked", "no-notebook");
        assert.match(lockedReason, /锁定日记/, "3.9 Locked 状态同样按加密本拦截");
        assert.equal(await adapter.encryptedNotebookTargetFailureReason(realGuard, "nb-plain", "notebook-not-found"), "notebook-not-found", "普通本保持原 fallback");
        assert.equal(await adapter.encryptedNotebookTargetFailureReason(realGuard, "nb-unknown", "notebook-not-found"), "notebook-not-found", "未知本保持原 fallback");
    }

    /* —— 1. 执行真实 resolveJournalTarget 源码（只替换宿主依赖） —— */
    const indexSource = fs.readFileSync(path.join(sourceRoot, "index.ts"), "utf8");
    const startMarker = "    private async resolveJournalTarget(";
    const endMarker = "    private async resolveCrossDayDailyNote(";
    const start = indexSource.indexOf(startMarker);
    const end = indexSource.indexOf(endMarker, start);
    assert.ok(start >= 0 && end > start, "resolveJournalTarget 源码必须可按标记提取");
    const methodSource = indexSource.slice(start, end);
    assert.match(methodSource, /encryptedNotebookTargetFailureReason/, "失败分支必须调用加密本原因回填");
    assert.match(methodSource, /targetFailureReason\("no-notebook"\)/, "no-notebook 必须经过加密本回填");
    assert.match(methodSource, /targetFailureReason\("notebook-not-found"\)/, "notebook-not-found 必须经过加密本回填");
    assert.match(
        methodSource,
        /if \(!create\)[\s\S]*?guardNotebook\(notebook, CHECKIN_ENCRYPTED_ACTION\)[\s\S]*?resolveOrCreateTodayDailyNoteResult\(notebook, kitOpts\)/,
        "今日新建路径必须在 resolveOrCreate（内部 createDocWithMd）之前过共享卫兵，并读取 rich result 留真原因",
    );
    assert.match(methodSource, /resolved\?\.isSyncing/, "今日建档同步中失败必须回传 cross-day-sync-in-progress");
    assert.match(methodSource, /resolved\?\.isSyncStale/, "今日建档同步陈旧失败必须回传 real reason");
    assert.match(methodSource, /resolved\?\.isAmbiguousAncestor/, "今日建档祖先目录歧义失败必须回传 real reason");

    const hostCode = ts.transpileModule(`class JournalTargetHost {
    journalTargetCache;
    _resolveJournalInFlight = new Map();
${methodSource}
}`, {compilerOptions: {target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS}}).outputText;
    const currentDate = new Date(2026, 11, 12, 12);
    const pad = (value) => String(value).padStart(2, "0");
    const dateKeyOf = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
    const HostCls = new Function(
        "currentCalendarDate",
        "dateKey",
        "t",
        "isHostReadOnly",
        "findTodayDailyNoteProbe",
        "resolveOrCreateTodayDailyNoteResult",
        "encryptedNotebookTargetFailureReason",
        "CHECKIN_ENCRYPTED_ACTION",
        `${hostCode}\nreturn JournalTargetHost;`,
    )(
        () => currentDate,
        dateKeyOf,
        (key) => key,
        () => false,
        async () => ({status: "found", docId: "doc-today"}),
        (notebook, opts) => opts.cacheScope.resolveOrCreateTodayDailyNoteResult(notebook, opts),
        adapter.encryptedNotebookTargetFailureReason,
        adapter.CHECKIN_ENCRYPTED_ACTION,
    );

    function createHost({notebooks, guard, kernelCalls = [], createCalls = [], resolveImpl}) {
        const host = new HostCls();
        host.journalNotebooks = notebooks;
        host.encryptedNotebookGuard = guard;
        host.listNotebooksForJournal = async () => notebooks;
        host.resolveCrossDayDailyNote = async () => ({docId: "doc-cross", docName: "cross"});
        host.resolveOrCreateTodayDailyNoteResult = async (...args) => {
            createCalls.push("create");
            return typeof resolveImpl === "function" ? await resolveImpl(...args) : {docId: "doc-today"};
        };
        host.kernelPost = async (url, payload) => {
            kernelCalls.push({url, payload});
            return {code: 0, data: []};
        };
        return {host, kernelCalls, createCalls};
    }

    function blockedGuard(calls) {
        return {guardNotebook: async (id) => { calls.push(id); return {ok: false, reason: BLOCKED}; }};
    }

    const plainNotebook = {id: "nb-plain", name: "普通日记"};

    /* 1a. 锁定加密本被「打开本」列表过滤 → notebook-not-found 分支（走查 P2-4 原始现象） */
    {
        const guardCalls = [];
        const createCalls = [];
        const {host, kernelCalls} = createHost({notebooks: [plainNotebook], guard: blockedGuard(guardCalls), createCalls});
        const result = await host.resolveJournalTarget({mode: "daily", notebookId: "nb-enc", docId: ""}, true);
        assert.equal(result.docId, "", "加密本目标必须 0 写入");
        assert.equal(result.reason, BLOCKED, "notebook-not-found 必须映射成可读中文加密提示");
        assert.deepEqual(guardCalls, ["nb-enc"], "必须对显式配置的笔记本做加密判定");
        assert.equal(createCalls.length, 0, "锁定加密本不得进入今日建档");
        assert.equal(kernelCalls.length, 0, "失败路径不得发出任何内核写请求");
    }

    /* 1b. 列表为空 → no-notebook 分支同样回填 */
    {
        const guardCalls = [];
        const {host, kernelCalls} = createHost({notebooks: [], guard: blockedGuard(guardCalls)});
        const result = await host.resolveJournalTarget({mode: "daily", notebookId: "nb-enc", docId: ""}, true);
        assert.equal(result.docId, "");
        assert.equal(result.reason, BLOCKED, "no-notebook 也必须映射成加密提示");
        assert.equal(kernelCalls.length, 0);
    }

    /* 2a. 普通闭本 / 未知本：显式配置未命中但不是加密本 → 原 fallback 不变 */
    {
        const guardCalls = [];
        const {host, kernelCalls} = createHost({
            notebooks: [plainNotebook],
            guard: {guardNotebook: async (id) => { guardCalls.push(id); return {ok: true}; }},
        });
        const result = await host.resolveJournalTarget({mode: "daily", notebookId: "nb-closed-plain", docId: ""}, true);
        assert.equal(result.reason, "notebook-not-found", "普通本/未知本必须保持原原因");
        assert.deepEqual(guardCalls, ["nb-closed-plain"]);
        assert.equal(kernelCalls.length, 0);
    }

    /* 2b. 3.8 fail-open：无任何加密标记时保持 no-notebook */
    {
        const {host} = createHost({notebooks: [], guard: {guardNotebook: async () => ({ok: true})}});
        const result = await host.resolveJournalTarget({mode: "daily", notebookId: "nb-enc", docId: ""}, true);
        assert.equal(result.reason, "no-notebook", "3.8 fail-open 必须保持原 fallback");
    }

    /* 2c. 判定异常：不得把普通目标误报成加密本 */
    {
        const {host} = createHost({notebooks: [plainNotebook], guard: {
            guardNotebook: async () => { throw new Error("lsNotebooks 500"); },
        }});
        const result = await host.resolveJournalTarget({mode: "daily", notebookId: "nb-closed-plain", docId: ""}, true);
        assert.equal(result.reason, "notebook-not-found", "gate 读取失败必须回退原原因，不误报加密本");
    }

    /* 3. 正常普通本解析成功：不触发加密判定、无额外内核调用 */
    {
        const guardCalls = [];
        const {host, kernelCalls} = createHost({
            notebooks: [plainNotebook],
            guard: {guardNotebook: async (id) => { guardCalls.push(id); return {ok: true}; }},
        });
        const result = await host.resolveJournalTarget({mode: "daily", notebookId: "nb-plain", docId: ""}, false);
        assert.equal(result.docId, "doc-today", "普通本解析行为不变");
        assert.deepEqual(guardCalls, [], "成功路径不得额外调用加密 gate");
        assert.equal(kernelCalls.length, 0);
    }

    /* 3b. 未显式配置日记本（自动选择）：保持原逻辑且不触发加密判定 */
    {
        const guardCalls = [];
        const {host} = createHost({
            notebooks: [plainNotebook],
            guard: {guardNotebook: async (id) => { guardCalls.push(id); return {ok: false, reason: BLOCKED}; }},
        });
        const result = await host.resolveJournalTarget({mode: "daily", notebookId: "", docId: ""}, false);
        assert.equal(result.docId, "doc-today");
        assert.deepEqual(guardCalls, [], "自动选本路径不应误用显式本的加密判定");
    }

    /* 4. 今日新建路径（P1）：已解锁加密本在 findOrCreate（内部 createDocWithMd）之前被拦 → 0 写 */
    {
        const guardCalls = [];
        const createCalls = [];
        const {host, kernelCalls} = createHost({
            notebooks: [
                {id: "nb-enc-open", name: "加密日记", encrypted: true, unlocked: true, closed: false},
                plainNotebook,
            ],
            guard: blockedGuard(guardCalls),
            createCalls,
        });
        const result = await host.resolveJournalTarget({mode: "daily", notebookId: "nb-enc-open", docId: ""}, true);
        assert.equal(result.docId, "", "已解锁加密本今日建档必须 0 写");
        assert.equal(result.reason, BLOCKED, "reason 必须原样保留加密本中文提示");
        assert.deepEqual(guardCalls, ["nb-enc-open"], "今日新建必须对目标笔记本做加密判定");
        assert.equal(createCalls.length, 0, "命中加密本不得进入 findOrCreate / createDocWithMd");
        assert.equal(kernelCalls.length, 0, "拒绝路径不得发出任何内核写请求");
    }

    /* 4b. 锁定加密本（closed 被「打开本」列表过滤）在失败回填后同样 0 写 */
    {
        const createCalls = [];
        const {host} = createHost({notebooks: [plainNotebook], guard: blockedGuard([]), createCalls});
        const result = await host.resolveJournalTarget({mode: "daily", notebookId: "nb-enc", docId: ""}, true);
        assert.equal(result.docId, "");
        assert.equal(result.reason, BLOCKED);
        assert.equal(createCalls.length, 0, "锁定加密本不得建档");
    }

    /* 5. 普通本正向：卫兵放行后才允许进入 findOrCreate，正常结果不带 reason */
    {
        const guardCalls = [];
        const createCalls = [];
        const {host, kernelCalls} = createHost({
            notebooks: [plainNotebook],
            guard: {guardNotebook: async (id) => { guardCalls.push(id); return {ok: true}; }},
            createCalls,
        });
        const result = await host.resolveJournalTarget({mode: "daily", notebookId: "nb-plain", docId: ""}, true);
        assert.equal(result.docId, "doc-today", "普通本今日建档行为不变");
        assert.equal(result.reason, undefined, "成功路径不得携带失败原因");
        assert.deepEqual(guardCalls, ["nb-plain"], "建当前必须做一次笔记本加密判定");
        assert.equal(createCalls.length, 1, "卫兵放行后必须且只能进入一次 findOrCreate");
        assert.equal(kernelCalls.length, 0);
    }

    /* 6. openDailyNote / 用户可见 target 失败分支：保留加密本 reason，普通失败仍提示未绑定 */
    {
        const helperStart = indexSource.indexOf("    /** 用户可见的日记目标失败");
        const helperEnd = indexSource.indexOf("    /* T-1465", helperStart);
        const openStart = indexSource.indexOf("    /* T-1890：打开当日日记文档");
        const openEnd = indexSource.indexOf("    /* T-2060", openStart);
        assert.ok(helperStart >= 0 && helperEnd > helperStart, "showJournalTargetFailure 源码必须可提取");
        assert.ok(openStart >= 0 && openEnd > openStart, "openDailyNote 源码必须可提取");
        const openSource = indexSource.slice(openStart, openEnd);
        assert.match(openSource, /this\.showJournalTargetFailure\(target\.reason\)/, "openDailyNote 必须保留 target.reason");
        assert.equal(
            (indexSource.match(/this\.showJournalTargetFailure\(/g) || []).length,
            6,
            "六个用户可见 target 失败分支都必须走同一原因回填",
        );
        assert.doesNotMatch(
            indexSource,
            /if \(!target\.docId\) \{\s*showMessage\(t\("msg\.diaryNotBound"\)\)/,
            "target 失败分支不得再直接丢弃 reason",
        );

        const openHostCode = ts.transpileModule(`class DailyNoteOpenHost {
${indexSource.slice(helperStart, helperEnd)}
${openSource}
}`, {compilerOptions: {target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS}}).outputText;
        const messages = [];
        const opened = [];
        const OpenHost = new Function(
            "t",
            "showMessage",
            "safeUserErrorDetail",
            "isEncryptedNotebookBlockedText",
            `${openHostCode}\nreturn DailyNoteOpenHost;`,
        )(
            (key, params) => params && "reason" in params ? `${key}:${params.reason}` : key,
            (msg) => messages.push(msg),
            (error) => String(error?.message || error),
            adapter.isEncryptedNotebookBlockedText,
        );
        const open = async (target) => {
            const host = new OpenHost();
            host.resolveJournalTarget = async () => target;
            host.openDocOrBlockInHost = async (docId) => { opened.push(docId); };
            await host.openDailyNote();
        };

        await open({docId: "", docName: "", reason: BLOCKED});
        assert.deepEqual(messages, [BLOCKED], "加密本必须原样展示中文加密提示，而不是「未绑定」");
        assert.deepEqual(opened, [], "0 目标不得打开文档");

        messages.length = 0;
        await open({docId: "", docName: "", reason: "notebook-not-found"});
        assert.deepEqual(messages, ["journal.reason.notebook-not-found"], "普通失败保留真实原因并走 i18n 映射");
        messages.length = 0;
        await open({docId: "", docName: "", reason: "cross-day-sync-in-progress"});
        assert.deepEqual(messages, ["journal.reason.cross-day-sync-in-progress"], "跨天同步中必须可读");
        messages.length = 0;
        await open({docId: "", docName: "", reason: ""});
        assert.deepEqual(messages, ["msg.diaryNotBound"], "空原因仍回退未绑定提示");

        messages.length = 0;
        await open({docId: "doc-open", docName: "2026-12-12"});
        assert.deepEqual(opened, ["doc-open"], "正常目标必须打开");
        assert.deepEqual(messages, [], "正常目标不提示失败");
    }

    /* 7. 今日建档 rich result 失败原因透传：同步中/同步陈旧/同日歧义都留真因 */
    {
        const {host} = createHost({
            notebooks: [{id: "nb-plain", name: "普通日记"}],
            guard: {guardNotebook: async () => ({ok: true})},
            resolveImpl: async () => ({docId: null, errorCode: -1, errorMsg: "正在云同步数据", isSyncing: true}),
        });
        const syncing = await host.resolveJournalTarget({mode: "daily", notebookId: "nb-plain", docId: ""}, true);
        assert.equal(syncing.docId, "");
        assert.equal(syncing.reason, "cross-day-sync-in-progress", "同步中失败不得降级成 daily-resolve-failed");

        const {host: staleHost} = createHost({
            notebooks: [{id: "nb-plain", name: "普通日记"}],
            guard: {guardNotebook: async () => ({ok: true})},
            resolveImpl: async () => ({docId: null, errorCode: -1, errorMsg: "云同步尚未完成今日拉取", isSyncStale: true}),
        });
        const stale = await staleHost.resolveJournalTarget({mode: "daily", notebookId: "nb-plain", docId: ""}, true);
        assert.equal(stale.reason, "cross-day-sync-stale", "同步陈旧必须回传可读原因");

        const {host: ambHost} = createHost({
            notebooks: [{id: "nb-plain", name: "普通日记"}],
            guard: {guardNotebook: async () => ({ok: true})},
            resolveImpl: async () => ({docId: null, errorCode: -1, errorMsg: "检测到同日多篇日记", isAmbiguousSameDay: true}),
        });
        const amb = await ambHost.resolveJournalTarget({mode: "daily", notebookId: "nb-plain", docId: ""}, true);
        assert.equal(amb.reason, "cross-day-ambiguous-same-day", "同日歧义必须回传原因");

        const {host: ancHost} = createHost({
            notebooks: [{id: "nb-plain", name: "普通日记"}],
            guard: {guardNotebook: async () => ({ok: true})},
            resolveImpl: async () => ({docId: null, errorCode: -1, errorMsg: "日记目录存在同名冲突", isAmbiguousAncestor: true}),
        });
        const anc = await ancHost.resolveJournalTarget({mode: "daily", notebookId: "nb-plain", docId: ""}, true);
        assert.equal(anc.reason, "cross-day-ancestor-ambiguous", "祖先目录歧义必须回传原因");

        const {host: genericHost} = createHost({
            notebooks: [{id: "nb-plain", name: "普通日记"}],
            guard: {guardNotebook: async () => ({ok: true})},
            resolveImpl: async () => ({docId: null, errorCode: -1, errorMsg: "未知失败"}),
        });
        const generic = await genericHost.resolveJournalTarget({mode: "daily", notebookId: "nb-plain", docId: ""}, true);
        assert.equal(generic.reason, "daily-resolve-failed", "无具体标记的失败仍回退 daily-resolve-failed");

        const {host: midnightHost} = createHost({
            notebooks: [{id: "nb-plain", name: "普通日记"}],
            guard: {guardNotebook: async () => ({ok: true})},
            resolveImpl: async () => {
                currentDate.setDate(13);
                return {docId: "doc-today"};
            },
        });
        try {
            const crossed = await midnightHost.resolveJournalTarget({mode: "daily", notebookId: "nb-plain", docId: ""}, true);
            assert.equal(crossed.docId, "");
            assert.equal(crossed.reason, "midnight-crossed", "创建期间跨过午夜必须回传 midnight-crossed");
        } finally {
            currentDate.setDate(12);
        }
    }

    /* 8. 同步加载 K-03 reason→i18n 映射测试（同一文件在 pnpm test 链中执行，避免脱离脚本） */
    require("./journal-failure-reason-i18n.test.cjs");

    console.log("journal-target-encrypted-notebook: locked/unlocked notebook blocks today creation with 0 writes; plain/3.8 fail-open unchanged; openDailyNote preserves encrypted reason; rich result failure reasons propagated");
})().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
