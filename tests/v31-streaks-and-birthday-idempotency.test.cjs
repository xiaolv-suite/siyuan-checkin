"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const ts = require("typescript");

const root = path.resolve(__dirname, "..");
const outDir = fs.mkdtempSync(path.join(os.tmpdir(), "siyuan-v31-checkin-"));

function transpileTree(relDir = "") {
    const absDir = path.join(root, "src", relDir);
    for (const ent of fs.readdirSync(absDir, {withFileTypes: true})) {
        const rel = relDir ? path.join(relDir, ent.name) : ent.name;
        if (ent.isDirectory()) {
            if (ent.name === "render") continue;
            transpileTree(rel);
        } else if (ent.name.endsWith(".ts")) {
            const target = path.join(outDir, rel.replace(/\.ts$/, ".js"));
            fs.mkdirSync(path.dirname(target), {recursive: true});
            fs.writeFileSync(target, ts.transpileModule(fs.readFileSync(path.join(root, "src", rel), "utf8"), {
                compilerOptions: {target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS},
            }).outputText);
        }
    }
}

transpileTree();

const {createCheckinApi} = require(path.join(outDir, "api.js"));
const occasionsMod = require(path.join(outDir, "occasions.js"));
const sharedMod = require(path.join(outDir, "shared.js"));
const federationMod = require(path.join(outDir, "features", "occasion-federation.js"));

// 从 src/index.ts 提取真实 createOccasionQuick 方法执行端到端验证
const indexSrc = fs.readFileSync(path.join(root, "src", "index.ts"), "utf8");
const indexAst = ts.createSourceFile("index.ts", indexSrc, ts.ScriptTarget.Latest, true);
const pluginClass = indexAst.statements.find((node) => ts.isClassDeclaration(node));
const createOccasionQuickMember = pluginClass.members.find((node) => node.name?.getText(indexAst) === "createOccasionQuick");
assert.ok(createOccasionQuickMember, "Plugin class must define createOccasionQuick");

const hostClassJs = ts.transpileModule(
    `class QuickHost {\n${createOccasionQuickMember.getText(indexAst)}\n}`,
    {compilerOptions: {target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS}},
).outputText;

const QuickHost = new Function(
    "occasions",
    "shared",
    `${hostClassJs}; return QuickHost;`,
)(occasionsMod, sharedMod);
// 将依赖符号挂到全局供方法体内引用
const savedGlobals = {
    currentCalendarDate: globalThis.currentCalendarDate,
    dateKey: globalThis.dateKey,
    isValidLocalDateInput: globalThis.isValidLocalDateInput,
    parseQuickOccasionInput: globalThis.parseQuickOccasionInput,
    normalizeOccasion: globalThis.normalizeOccasion,
    findMatchingQuickOccasion: globalThis.findMatchingQuickOccasion,
    upsertOccasion: globalThis.upsertOccasion,
};

Object.assign(globalThis, {
    currentCalendarDate: sharedMod.currentCalendarDate,
    dateKey: require(path.join(outDir, "model.js")).dateKey,
    isValidLocalDateInput: sharedMod.isValidLocalDateInput,
    parseQuickOccasionInput: occasionsMod.parseQuickOccasionInput,
    normalizeOccasion: occasionsMod.normalizeOccasion,
    findMatchingQuickOccasion: occasionsMod.findMatchingQuickOccasion,
    upsertOccasion: occasionsMod.upsertOccasion,
});

function makeApiHost(overrides = {}) {
    const today = require(path.join(outDir, "model.js")).dateKey(sharedMod.currentCalendarDate());
    const d = sharedMod.calendarDateFromKey(today);
    const yesterday = require(path.join(outDir, "model.js")).dateKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1));
    const quickHost = new QuickHost();
    quickHost.disposed = false;
    quickHost.disposing = false;
    quickHost.acceptingOperations = true;
    quickHost.occasionStore = occasionsMod.createDefaultOccasionStore();
    quickHost.persistedCount = 0;
    quickHost.persistOccasions = async (store) => {
        quickHost.persistedCount += 1;
        quickHost.occasionStore = store;
    };
    quickHost.mirrorSingleOccasionToBook = async () => {};
    quickHost.renderBackgroundUpdate = () => {};

    let queue = Promise.resolve();
    const host = {
        acceptingOperations: true,
        disposed: false,
        disposing: false,
        initializationState: "ready",
        readyPromise: Promise.resolve(true),
        store: {
            version: 2,
            items: [
                {
                    id: "habit-read", name: "阅读", icon: "📖", kind: "check", direction: "atLeast",
                    target: 1, unit: "次", schedule: {type: "daily"},
                    createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z",
                    createdDate: "2026-01-01", revisions: [], archivePeriods: [],
                },
                {
                    id: "habit-quit", name: "戒糖", icon: "🚫", kind: "check", direction: "atMost",
                    target: 0, unit: "次", schedule: {type: "daily"},
                    createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z",
                    createdDate: "2026-01-01", revisions: [], archivePeriods: [],
                },
            ],
            events: [
                {id: "e1", itemId: "habit-read", localDate: yesterday, value: 1, unit: "次", source: "manual"},
                {id: "e2", itemId: "habit-read", localDate: today, value: 1, unit: "次", source: "manual"},
            ],
        },
        occasionStore: quickHost.occasionStore,
        summaryProviders: new Map(),
        focusAdapters: new Map(),
        focusBusy: false,
        focusOperation: Promise.resolve(),
        apiSubscriptions: new Set(),
        cloneItem: (it) => ({...it}),
        cloneStore: () => ({...host.store}),
        getSummaryEvents: () => [],
        enqueueMutation: (op) => {
            const next = queue.then(op, op);
            queue = next.then(() => undefined, () => undefined);
            return next;
        },
        setItemArchived: async () => true,
        setOccasionCompleted: async () => true,
        recordExternalEvent: async () => undefined,
        recordEventsBatch: async () => [],
        revisionFingerprint: () => "fp",
        itemFingerprint: () => "ifp",
        startFocus: async () => true,
        stopFocus: async () => true,
        stopAdapterSilently: async () => {},
        getDiagnostics: () => [],
        invalidateSummary: () => {},
        renderBackgroundUpdate: () => {},
        createOccasionQuick: (rawText, baseDateKey) => quickHost.createOccasionQuick(rawText, baseDateKey),
        quickHost,
        ...overrides,
    };
    return host;
}

(async () => {
    try {
        console.log("Running v3.1 streaks & birthday idempotency tests...");

        // 1. getStreaks 正向与负向契约
        const host = makeApiHost();
        const api = createCheckinApi(host);

        const allStreaks = api.getStreaks();
        assert.equal(Array.isArray(allStreaks), true, "getStreaks 必须返回数组而非对象字典");
        assert.equal(Object.isFrozen(allStreaks), true, "getStreaks 返回数组必须被冻结");
        const readStreak = allStreaks.find((s) => s.itemId === "habit-read");
        assert.ok(readStreak, "必须包含 habit-read");
        assert.equal(readStreak.current, 2);
        assert.equal(readStreak.longest, 2);
        const quitStreak = allStreaks.find((s) => s.itemId === "habit-quit");
        assert.ok(quitStreak?.milestones, "atMost 项目必须附带戒断里程碑");

        const filteredStreaks = api.getStreaks(["habit-read"]);
        assert.deepEqual(filteredStreaks.map((s) => s.itemId), ["habit-read"]);

        // 负向：非数组参数报错；未就绪/已卸载返回空冻结数组
        assert.throws(() => api.getStreaks("habit-read"), TypeError);
        const notReadyApi = createCheckinApi(makeApiHost({initializationState: "loading"}));
        assert.deepEqual(notReadyApi.getStreaks(), []);
        assert.equal(Object.isFrozen(notReadyApi.getStreaks()), true);

        // 2. 人脉生日推送接收幂等契约：重复推送 / 并发推送同一生日不重复建项
        const firstPush = await api.addOccasionQuick("张三的生日 2026-05-20", "2026-05-01");
        assert.equal(firstPush.ok, true, "首次推送生日应成功");
        assert.equal(firstPush.alreadyExisted, false);
        assert.ok(firstPush.occasion?.id);
        assert.equal(host.quickHost.occasionStore.occasions.length, 1);
        assert.equal(host.quickHost.persistedCount, 1);

        // 模拟已打卡一次祝贺记录
        host.quickHost.occasionStore.occasions[0].completedDates.push("2026-05-20");

        // 重复推送同人生日（含空格/大小写差异或并发同时发两笔）
        const [dup1, dup2] = await Promise.all([
            api.addOccasionQuick("张三的生日 2026-05-20", "2026-05-01"),
            api.addOccasionQuick("张三的生日 2026-05-20", "2026-05-01"),
        ]);
        assert.equal(dup1.ok, true);
        assert.equal(dup1.alreadyExisted, true, "重复推送必须命中幂等分支");
        assert.equal(dup1.occasion.id, firstPush.occasion.id, "幂等返回必须保留原 occasion.id");
        assert.deepEqual(dup1.occasion.completedDates, ["2026-05-20"], "幂等命中不得清空历史祝贺日期");
        assert.equal(dup2.alreadyExisted, true);
        assert.equal(host.quickHost.occasionStore.occasions.length, 1, "重复推送绝不能增加事项条数");
        assert.equal(host.quickHost.persistedCount, 1, "幂等命中无需重复写盘");

        // 不同人生日正常写入
        const secondPerson = await api.addOccasionQuick("李四的生日 2026-08-15", "2026-05-01");
        assert.equal(secondPerson.ok, true);
        assert.equal(secondPerson.alreadyExisted, false);
        assert.equal(host.quickHost.occasionStore.occasions.length, 2);

        // 负向：空文本、仅日期无名称、宿主未就绪、持久化异常回滚
        assert.equal((await api.addOccasionQuick("   ")).ok, false);
        assert.equal((await api.addOccasionQuick("2026-05-20")).ok, false);
        assert.equal((await notReadyApi.addOccasionQuick("王五的生日 2026-09-01")).ok, false);
        const origPersist = host.quickHost.persistOccasions;
        host.quickHost.persistOccasions = async () => { throw new Error("disk full"); };
        const persistFail = await api.addOccasionQuick("周七的生日 2026-10-01", "2026-05-01");
        assert.equal(persistFail.ok, false);
        assert.equal(host.quickHost.occasionStore.occasions.length, 2, "持久化失败时必须回滚内存状态");
        host.quickHost.persistOccasions = origPersist;

        // 3. 联邦聚合去重与人脉缺失降级
        const federated = federationMod.buildFederatedEntries({
            todayKey: "2026-05-19",
            windowDays: 7,
            localOccasions: [
                {
                    id: "occ-local-1",
                    name: "张三的生日",
                    kind: "birthday",
                    date: "2026-05-20",
                    recurrence: "annual",
                    calendar: "solar",
                    enabled: true,
                    completedDates: [],
                    contextBlockId: "doc-zhangsan",
                    createdAt: "2026-01-01T00:00:00.000Z",
                    updatedAt: "2026-01-01T00:00:00.000Z",
                    remindBeforeDays: 3,
                    note: "",
                    lunarLeap: false,
                    annualSubtype: "byday",
                    month: 5,
                    nthWeek: 1,
                    weekday: 0,
                    monthlySubtype: "byday",
                    intervalUnit: "month",
                    intervalCount: 1,
                },
            ],
            contactsPeople: [
                {docId: "doc-zhangsan", itemId: "p1", name: "张三", group: "朋友", tags: [], birthday: "2026-05-20"},
                {docId: "doc-zhaoliu", itemId: "p2", name: "赵六", group: "朋友", tags: [], birthday: "2026-05-21"},
            ],
        });
        assert.deepEqual(federated.map((e) => e.personDocId), ["doc-zhaoliu"], "已存在本地事项的联系人必须自动去重");

        const missingContacts = await federationMod.fetchContactsForFederation(undefined);
        assert.deepEqual(missingContacts, []);
        const brokenContacts = await federationMod.fetchContactsForFederation({
            searchPeople: async () => { throw new Error("contacts crashed"); },
        });
        assert.deepEqual(brokenContacts, []);

        // 4. icon.png <= 20KB 与 README 矩阵校验
        const iconSize = fs.statSync(path.join(root, "icon.png")).size;
        assert.ok(iconSize > 10000 && iconSize <= 20 * 1024, `icon.png 必须在 10KB~20KB 内，实际 ${iconSize}B`);
        const readme = fs.readFileSync(path.join(root, "README.md"), "utf8");
        assert.doesNotMatch(readme, /\|\s*\*\*小驴常用\*\*\s*\|\s*代码片段工作室/);

        console.log("v3.1 streaks & birthday idempotency tests: ALL PASSED!");
    } finally {
        Object.assign(globalThis, savedGlobals);
        fs.rmSync(outDir, {recursive: true, force: true});
    }
})().catch((err) => {
    console.error(err);
    process.exit(1);
});
