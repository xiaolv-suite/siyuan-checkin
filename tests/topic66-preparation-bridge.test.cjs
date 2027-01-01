"use strict";
require("./helpers/shared-lunar-resolver.cjs");

// topic#66 Workstream C：筹备任务 dueDate/externalRef、结构化事项、联邦现代字段。

const assert = require("node:assert/strict");
const test = require("node:test");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const ts = require("typescript");

const root = path.resolve(__dirname, "..");
const outDir = fs.mkdtempSync(path.join(os.tmpdir(), "siyuan-topic66-prep-"));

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

const model = require(path.join(outDir, "model.js"));
const occasions = require(path.join(outDir, "occasions.js"));
const remindersMod = require(path.join(outDir, "reminders.js"));
const contract = require(path.join(outDir, "api-contract.js"));
const federation = require(path.join(outDir, "features", "occasion-federation.js"));

// 从真实 index.ts 抽出三个宿主方法，避免重写一份假实现。
const indexSrc = fs.readFileSync(path.join(root, "src", "index.ts"), "utf8");
const indexAst = ts.createSourceFile("index.ts", indexSrc, ts.ScriptTarget.Latest, true);
const pluginClass = indexAst.statements.find((node) => ts.isClassDeclaration(node));
assert.ok(pluginClass, "Plugin class must exist");
const wanted = ["addTemporaryTodoItem", "createOccasion", "createPreparationTasks"];
const methodTexts = wanted.map((name) => {
    const member = pluginClass.members.find((node) => node.name?.getText(indexAst) === name);
    assert.ok(member, `Plugin method ${name} must exist`);
    return member.getText(indexAst);
});
const hostJs = ts.transpileModule(
    `class PreparationHost {\n${methodTexts.join("\n")}\n}`,
    {compilerOptions: {target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS}},
).outputText;

const PreparationHost = new Function(
    "normalizeCheckinItem", "makeId", "dateKey", "currentCalendarDate", "lvNotify", "normalizeOccasion", "upsertOccasion",
    `${hostJs}; return PreparationHost;`,
)(
    model.normalizeItem,
    model.makeId,
    model.dateKey,
    () => new Date("2026-12-06T12:00:00+08:00"),
    {capsule: () => undefined},
    occasions.normalizeOccasion,
    occasions.upsertOccasion,
);

function makeHost() {
    const host = new PreparationHost();
    host.disposed = false;
    host.disposing = false;
    host.acceptingOperations = true;
    host.initializationState = "ready";
    host.storageReady = true;
    host.store = {items: []};
    host.occasionStore = {version: 1, occasions: []};
    host.enqueueMutation = async (fn) => await fn();
    host.persist = async () => undefined;
    host.persistOccasions = async () => undefined;
    host.render = () => undefined;
    host.renderBackgroundUpdate = () => undefined;
    host.mirrorSingleOccasionToBook = () => undefined;
    return host;
}

test("addTemporaryTodoItem 尊重 dueDate/group/externalRef/parentOccasionId 且 externalRef 幂等", async () => {
    const host = makeHost();
    const first = await host.addTemporaryTodoItem("买鲜花", {
        dueDate: "2026-12-20",
        group: "纪念日筹备",
        externalRef: "contacts:anniv:1:flower",
        parentOccasionId: "occ-1",
    });
    assert.ok(first);
    assert.equal(first.dueDate, "2026-12-20");
    assert.equal(first.group, "纪念日筹备");
    assert.equal(first.externalRef, "contacts:anniv:1:flower");
    assert.equal(first.parentOccasionId, "occ-1");

    const replay = await host.addTemporaryTodoItem("买鲜花（重试）", {
        dueDate: "2026-12-20",
        externalRef: "contacts:anniv:1:flower",
    });
    assert.equal(replay.id, first.id, "同 externalRef 必须幂等返回原任务");
    assert.equal(host.store.items.length, 1, "重试不得重复落库");

    const legacy = await host.addTemporaryTodoItem("旧调用", "2026-12-21");
    assert.equal(legacy.dueDate, "2026-12-21", "旧第二参数 dueDate 字符串仍兼容");
});

test("createPreparationTasks 批量创建到期筹备任务并按 externalRef 去重", async () => {
    const host = makeHost();
    const batch = {
        occasionId: "occ-9",
        tasks: [
            {title: "挑礼物", dueDate: "2026-11-20", externalRef: "prep:pick"},
            {title: "下单", dueDate: "2026-12-06", externalRef: "prep:order"},
        ],
    };
    const first = await host.createPreparationTasks(batch);
    assert.equal(first.ok, true);
    assert.equal(first.created, 2);
    assert.equal(first.items.length, 2);
    assert.deepEqual(first.items.map((item) => item.dueDate), ["2026-11-20", "2026-12-06"]);
    assert.ok(first.items.every((item) => item.parentOccasionId === "occ-9" && item.group === "纪念日筹备"));

    const replay = await host.createPreparationTasks(batch);
    assert.equal(replay.ok, true);
    assert.equal(replay.created, 0);
    assert.equal(replay.alreadyExisted, 2);
    assert.equal(host.store.items.length, 2);
});

test("createOccasion 支持 remindOffsets/externalRef 与幂等", async () => {
    const host = makeHost();
    const input = {
        name: "结婚纪念日",
        date: "2026-12-20",
        kind: "anniversary",
        recurrence: "annual",
        remindOffsets: [30, 14, 7, 1, 30, 400],
        externalRef: "contacts:anniv:main",
    };
    const first = await host.createOccasion(input);
    assert.equal(first.ok, true);
    assert.deepEqual(first.occasion.remindOffsets, [30, 14, 7, 1]);
    assert.equal(first.occasion.externalRef, "contacts:anniv:main");

    const replay = await host.createOccasion(input);
    assert.equal(replay.ok, true);
    assert.equal(replay.alreadyExisted, true);
    assert.equal(host.occasionStore.occasions.length, 1);
});

test("多档 remindOffsets 让事项在更早窗口进入可见列表", () => {
    const item = occasions.normalizeOccasion({
        id: "occ-window",
        name: "结婚纪念日",
        date: "2026-12-31",
        recurrence: "once",
        kind: "anniversary",
        remindBeforeDays: 0,
        remindOffsets: [30, 14, 7, 1],
        enabled: true,
        completedDates: [],
    });
    assert.ok(item);
    const visible = occasions.toVisibleOccasion(item, "2026-12-06");
    assert.ok(visible, "距发生日 25 天时应在 30 天档可见");
    assert.equal(visible.daysUntil, 25);
});

test("联邦聚合消费人脉纪念日与管家 kind/lunar/memberId", async () => {
    const entries = federation.buildFederatedEntries({
        todayKey: "2026-12-06",
        windowDays: 30,
        contactAnniversaries: [
            {
                id: "anniv-1", personDocId: "p1", personName: "小李", title: "小李的结婚纪念日",
                nextDateKey: "2026-12-20", daysUntil: 14, isLunar: true, lunarLeap: false,
                remindOffsets: [30, 14, 7, 1], muted: false,
            },
            {
                id: "anniv-muted", personDocId: "p1", personName: "小李", title: "已静音纪念日",
                nextDateKey: "2026-12-21", daysUntil: 15, muted: true,
            },
        ],
        homeReminders: [
            {id: "h1", title: "家人生日", dueDate: "2026-12-10", daysLeft: 4, level: "soon", moduleId: "members", kind: "birthday", lunar: true, memberId: "m1"},
        ],
    });
    const anniversary = entries.find((entry) => entry.source === "contacts-anniversary");
    assert.ok(anniversary);
    assert.equal(anniversary.externalRef, "anniv-1");
    assert.equal(anniversary.isLunar, true);
    assert.deepEqual(anniversary.remindOffsets, [30, 14, 7, 1]);
    assert.equal(entries.some((entry) => entry.id.includes("anniv-muted")), false);
    const home = entries.find((entry) => entry.source === "home");
    assert.equal(home.kind, "birthday");
    assert.equal(home.isLunar, true);
    assert.equal(home.memberId, "m1");

    const anniversaryArg = [];
    const fetched = await federation.fetchContactsAnniversariesForFederation({
        protocol: 2,
        searchPeople: async () => [],
        getPerson: async () => null,
        ensurePerson: async () => ({docId: "", itemId: "", name: "", group: "", tags: [], created: false}),
        recordInteraction: async () => ({recorded: 0, applied: 0, skipped: 0, failed: 0, unknown: 0, complete: true, results: []}),
        getUpcomingAnniversaries: async (windowDays) => {
            anniversaryArg.push(windowDays);
            return [{
                id: "anniv-2", personDocId: "p2", personName: "小王", title: "小王生日",
                nextDateKey: "2026-12-08", daysUntil: 2,
            }];
        },
    }, 30);
    assert.equal(fetched.length, 1);
    assert.equal(fetched[0].id, "anniv-2");
    assert.deepEqual(anniversaryArg, [30], "必须向人脉传数字 windowDays，而不是 {days} 对象");
    await federation.fetchContactsAnniversariesForFederation({
        protocol: 2,
        searchPeople: async () => [],
        getPerson: async () => null,
        ensurePerson: async () => ({docId: "", itemId: "", name: "", group: "", tags: [], created: false}),
        recordInteraction: async () => ({recorded: 0, applied: 0, skipped: 0, failed: 0, unknown: 0, complete: true, results: []}),
        getUpcomingAnniversaries: async (windowDays) => {
            anniversaryArg.push(windowDays);
            return [];
        },
    }, 999);
    assert.deepEqual(anniversaryArg, [30, 90], "窗口必须 clamp 到 1..90 后传数字");
});

test("对外 createOccasion/createPreparationTasks API 委托宿主并校验输入", async () => {
    const {createCheckinApi} = require(path.join(outDir, "api.js"));
    const calls = [];
    const api = createCheckinApi({
        disposed: false,
        disposing: false,
        initializationState: "ready",
        acceptingOperations: true,
        readyPromise: Promise.resolve(true),
        enqueueMutation: async (fn) => await fn(),
        createOccasion: async (input) => {
            calls.push(["occasion", input.externalRef]);
            return {ok: true, occasion: {id: "occ-api"}};
        },
        createPreparationTasks: async (input) => {
            calls.push(["tasks", input.tasks.length]);
            return {ok: true, items: [], created: input.tasks.length, alreadyExisted: 0};
        },
    });
    const occasion = await api.createOccasion({name: "纪念日", date: "2026-12-20", externalRef: "api:occ"});
    assert.equal(occasion.ok, true);
    assert.deepEqual(calls[0], ["occasion", "api:occ"]);
    const invalid = await api.createOccasion({name: "", date: "2026-02-30"});
    assert.equal(invalid.ok, false);
    const tasks = await api.createPreparationTasks({tasks: [{title: "买花"}], occasionId: "occ-api"});
    assert.equal(tasks.ok, true);
    assert.deepEqual(calls[1], ["tasks", 1]);
});

test("带 dueDate 的筹备任务按真实截止日投影，远期不硬推成当天项", () => {
    const store = model.createDefaultStore();
    const make = (id, name, dueDate) => model.normalizeItem({
        id, name, kind: "binary", target: 1, unit: "次",
        schedule: {type: "daily"}, createdDate: "2026-12-01",
        createdAt: "2026-12-01T00:00:00.000Z", updatedAt: "2026-12-01T00:00:00.000Z",
        ...(dueDate ? {dueDate} : {}),
    });
    store.items = [
        make("far-prep", "远期订花", "2026-12-20"),
        make("near-prep", "临近订餐", "2026-12-10"),
        make("plain-habit", "普通习惯", ""),
    ];
    const reminders = remindersMod.projectCheckinReminders(store, new Date(2026, 11, 6, 12, 0, 0));
    assert.equal(reminders.some((entry) => entry.sourceId === "far-prep"), false, "远期筹备不得按今天硬推");
    const near = reminders.find((entry) => entry.sourceId === "near-prep");
    assert.ok(near);
    assert.equal(near.dueDate, "2026-12-10");
    assert.equal(near.daysUntil, 4);
    assert.equal(near.status, "upcoming");
    assert.match(near.note, /截止 2026-12-10/);
    const plain = reminders.find((entry) => entry.sourceId === "plain-habit");
    assert.ok(plain);
    assert.equal(plain.dueDate, "2026-12-06");
    assert.equal(plain.daysUntil, 0);
    assert.equal(plain.status, "today");
});

test("createPreparationTasks 持久化失败回滚 store 并返回 ok:false", async () => {
    const host = makeHost();
    host.persist = async () => { throw new Error("disk full"); };
    const result = await host.createPreparationTasks({
        tasks: [{title: "买花", dueDate: "2026-12-10", externalRef: "prep:rollback"}],
    });
    assert.equal(result.ok, false);
    assert.match(result.reason, /持久化/);
    assert.equal(host.store.items.length, 0, "失败后不得留下脏任务");
});

test("对外 capability 与事件携带 externalRef 契约", () => {
    assert.ok(contract.CHECKIN_CAPABILITIES.includes("occasions.create"));
    assert.ok(contract.CHECKIN_CAPABILITIES.includes("tasks.create"));
    assert.equal(contract.getCheckinCapabilityInfo()["occasions.create"].effect, "write");
    assert.equal(contract.getCheckinCapabilityInfo()["tasks.create"].effect, "write");
    assert.match(indexSrc, /dispatchEvent\(new CustomEvent\("checkin:occasion-completed"[\s\S]{0,400}externalRef/);
});
