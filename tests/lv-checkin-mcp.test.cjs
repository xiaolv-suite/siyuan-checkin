/* B2 (v2026.12.51) 小驴打卡只读内核 MCP lv_checkin 回归。
   覆盖：注册/生命周期、内联与分片事件、manifest 读取失败 dataPartial、墓碑过滤、
   图片附件零泄露、备注 ≤200 截断+脱敏、lsNotebooks + blocks.box fail-closed 守卫、
   list_items 分页/过滤、近期待办与配额完成、重要日子近期计算、参数边界与错误脱敏、
   以及构建产物 dist/kernel.js 的 vm 冒烟。 */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const ts = require("typescript");

const root = path.join(__dirname, "..");
const sourceRoot = path.join(root, "src");

function readSource(...parts) {
    return fs.readFileSync(path.join(sourceRoot, ...parts), "utf8");
}

const outputRoot = fs.mkdtempSync(path.join(os.tmpdir(), "siyuan-checkin-mcp-"));
for (const filename of ["kernel.ts", "kernel-lunar.ts", "api/kernel-readonly.ts", "render/lv-kernel-mcp.ts"]) {
    const target = path.join(outputRoot, filename.replace(/\.ts$/, ".js"));
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, ts.transpileModule(readSource(...filename.split("/")), {
        compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS },
    }).outputText);
}
const kernelPath = path.join(outputRoot, "kernel.js");

function pad2(value) {
    return String(value).padStart(2, "0");
}
function localDateKey(date) {
    return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}
function shift(dateKey, delta) {
    const [year, month, day] = dateKey.split("-").map(Number);
    const date = new Date(Date.UTC(year, month - 1, day + delta));
    return `${date.getUTCFullYear()}-${pad2(date.getUTCMonth() + 1)}-${pad2(date.getUTCDate())}`;
}
const TODAY = localDateKey(new Date());
const YESTERDAY = shift(TODAY, -1);
const OLD_45 = shift(TODAY, -45);
const IN_3 = shift(TODAY, 3);
const IN_4 = shift(TODAY, 4);
const IN_5 = shift(TODAY, 5);
const IN_6 = shift(TODAY, 6);
const IN_7 = shift(TODAY, 7);
const IN_8 = shift(TODAY, 8);
const PLUS_40 = shift(TODAY, 40);

const MONTH = TODAY.slice(0, 7);
const PREV_MONTH_KEY = shift(TODAY, -1).slice(0, 7);

const NOTEBOOKS = [
    { id: "nb-open", closed: false },
    { id: "nb-enc", encrypted: true },
    { id: "nb-closed", closed: true },
    { id: "nb-unlocked", encrypted: true, unlocked: true },
    { id: "nb-locked", state: "Locked" },
];
const BLOCK_BOXES = {
    "blk-open": "nb-open",
    "blk-enc": "nb-enc",
    "blk-closed": "nb-closed",
    "blk-unlocked": "nb-unlocked",
    "blk-locked": "nb-locked",
};

function makeItem(overrides) {
    return {
        icon: "✓",
        kind: "binary",
        target: 1,
        unit: "次",
        schedule: { type: "daily" },
        revisions: [],
        archivePeriods: [],
        createdDate: "2026-01-01",
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-12-27T00:00:00.000Z",
        ...overrides,
    };
}

function makeEvent(overrides) {
    return {
        occurredAt: `${TODAY}T01:00:00.000Z`,
        localDate: TODAY,
        value: 1,
        unit: "次",
        source: "manual",
        ...overrides,
    };
}

function makeOccasion(overrides) {
    return {
        kind: "birthday",
        date: "2000-01-01",
        recurrence: "annual",
        enabled: true,
        completedDates: [],
        remindBeforeDays: 3,
        updatedAt: "2026-12-01T00:00:00.000Z",
        ...overrides,
    };
}

function monthDayIn(dateKey, anchorYear) {
    return `${anchorYear}-${dateKey.slice(5)}`;
}

function makeMock(options = {}) {
    const files = { ...(options.files || {}) };
    const registered = [];
    const unregistered = [];
    const infoLogs = [];
    const warnLogs = [];
    const fetchCalls = [];
    const storageCalls = [];
    const notebooks = options.notebooks || NOTEBOOKS;
    const blockBoxes = options.blockBoxes || BLOCK_BOXES;

    const respond = (payload) => ({ ok: true, status: 200, text: async () => JSON.stringify(payload) });
    const defaultBlocksSql = (stmt) => {
        const match = stmt.match(/WHERE id IN \(([\s\S]*?)\) LIMIT/i);
        if (!match) return [];
        const ids = [...match[1].matchAll(/'((?:[^']|'')*)'/g)].map((m) => m[1].replace(/''/g, "'"));
        return ids.filter((id) => Object.prototype.hasOwnProperty.call(blockBoxes, id)).map((id) => ({ id, box: blockBoxes[id] }));
    };

    const siyuan = {
        plugin: { name: "siyuan-checkin", lifecycle: { onload: null, onunload: null } },
        storage: {
            get: async (rel) => {
                storageCalls.push(rel);
                if (Object.prototype.hasOwnProperty.call(files, rel)) {
                    const value = files[rel];
                    if (value instanceof Error) throw value;
                    return { text: async () => (typeof value === "string" ? value : JSON.stringify(value)) };
                }
                throw new Error(`open /data/storage/petal/siyuan-checkin/${rel}: no such file or directory`);
            },
        },
        logger: {
            info: async (message) => { infoLogs.push(String(message)); },
            warn: async (message) => { warnLogs.push(String(message)); },
            error: async (message) => { warnLogs.push(String(message)); },
        },
        client: {
            fetch: async (endpoint, init) => {
                fetchCalls.push({ endpoint, body: init && init.body });
                if (endpoint === "/api/notebook/lsNotebooks") {
                    if (options.notebooksError) throw new Error("lsNotebooks failed");
                    return respond({ code: 0, data: { notebooks } });
                }
                if (endpoint === "/api/query/sql") {
                    if (options.sqlError) throw new Error("sql failed");
                    const stmt = JSON.parse(init.body).stmt;
                    const rows = options.blocksSql ? options.blocksSql(stmt) : defaultBlocksSql(stmt);
                    return respond({ code: 0, data: rows });
                }
                return respond({ code: 0, data: null });
            },
        },
        agent: {
            registerCapability: async (name, config, handler) => {
                registered.push({ name, config, handler });
                return { name: "plugin__siyuan_checkin__lv_checkin__test" };
            },
            unregisterCapability: async (name) => { unregistered.push(name); },
        },
    };
    return { siyuan, registered, unregistered, infoLogs, warnLogs, fetchCalls, storageCalls };
}

async function boot(options = {}) {
    const mock = makeMock(options);
    global.siyuan = mock.siyuan;
    delete require.cache[require.resolve(kernelPath)];
    require(kernelPath);
    await mock.siyuan.plugin.lifecycle.onload();
    return { ...mock, reg: mock.registered[0] };
}

async function call(reg, input) {
    return reg.handler(input);
}

(async () => {
    /* 1) 注册、schema、只读 effects 与生命周期。 */
    {
        const { registered, unregistered, infoLogs, reg, siyuan } = await boot();
        assert.equal(registered.length, 1);
        assert.equal(reg.name, "lv_checkin");
        assert.equal(reg.config.title, "小驴打卡 · 只读查询");
        assert.ok(reg.config.description.includes("[read]"));
        assert.equal(reg.config.inputSchema.type, "object");
        assert.deepEqual(reg.config.inputSchema.required, ["action"]);
        assert.equal(reg.config.inputSchema.additionalProperties, false);
        assert.deepEqual(reg.config.inputSchema.properties.action.enum, ["stats", "list_items", "get_item_history", "list_occasions"]);
        assert.equal(reg.config.inputSchema.properties.limit.maximum, 50);
        assert.equal(reg.config.inputSchema.properties.days.maximum, 180);
        assert.equal(reg.config.inputSchema.properties.cursor.maxLength, 24);
        assert.deepEqual(reg.config.effects, { localRead: true });
        for (const action of ["stats", "list_items", "get_item_history", "list_occasions"]) {
            assert.deepEqual(reg.config.actionEffects[action], { localRead: true });
        }
        assert.ok(infoLogs.some((line) => line.includes("registered capability lv_checkin")));
        await siyuan.plugin.lifecycle.onunload();
        assert.deepEqual(unregistered, ["lv_checkin"]);
    }

    /* 2) 内联存储：统计、列表、历史、墓碑、附件零泄露、备注截断+脱敏、块守卫。 */
    {
        const longNote = `Authorization: Bearer SECRET_BEARER_TOKEN_123456 sk-abcdefghijklmnopqrstuvwx ${"长".repeat(320)} NOTE_TAIL_SECRET`;
        const bigAttachment = `data:image/png;base64,${"A".repeat(50000)}`;
        const files = {
            "checkin-store": {
                version: 3,
                shardedEvents: false,
                items: [
                    makeItem({ id: "itemA", name: "阅读", group: "学习", sortOrder: 1, noteAnchor: { blockId: "blk-open", appendNotes: true } }),
                    makeItem({ id: "itemB", name: "跑步", group: "健康", kind: "count", target: 3, unit: "公里", noteAnchor: { blockId: "blk-enc", appendNotes: false } }),
                    makeItem({ id: "itemC", name: "喝水", group: "健康", archived: true }),
                    makeItem({ id: "itemD", name: "已删习惯", updatedAt: "2026-12-20T00:00:00.000Z" }),
                    makeItem({ id: "itemE", name: "写字", group: "", noteAnchor: { blockId: "blk-missing", appendNotes: false } }),
                    makeItem({ id: "itemF", name: "戒烟", group: "", direction: "atMost" }),
                ],
                events: [
                    makeEvent({ id: "e1", itemId: "itemA", localDate: TODAY }),
                    makeEvent({ id: "e2", itemId: "itemA", localDate: YESTERDAY, note: longNote, attachment: bigAttachment }),
                    makeEvent({ id: "e3", itemId: "itemA", localDate: OLD_45, occurredAt: `${OLD_45}T01:00:00.000Z` }),
                    makeEvent({ id: "e4", itemId: "itemB", localDate: YESTERDAY, value: 2, unit: "公里" }),
                    makeEvent({ id: "e5", itemId: "itemA", localDate: TODAY }),
                    makeEvent({ id: "e6", itemId: "itemD", localDate: TODAY }),
                    makeEvent({ id: "e7", itemId: "itemA", localDate: TODAY, source: "api", externalRef: "ref-1" }),
                ],
                eventTombstones: [
                    { eventId: "e5", deletedAt: "2026-12-27T00:00:00.000Z" },
                    { eventId: "tomb-identity", itemId: "itemA", source: "api", externalRef: "ref-1", deletedAt: "2026-12-27T00:00:00.000Z" },
                ],
                itemTombstones: [{ itemId: "itemD", deletedAt: "2026-12-21T00:00:00.000Z" }],
            },
            "checkin-occasions": {
                version: 1,
                occasions: [
                    makeOccasion({ id: "occ1", name: "妈妈生日", date: monthDayIn(IN_3, 2000), note: "OCCASION_SECRET_NOTE" }),
                    makeOccasion({ id: "occ2", name: "停用纪念日", kind: "anniversary", date: monthDayIn(IN_4, 2000), enabled: false }),
                    makeOccasion({ id: "occ3", name: "四十天后", recurrence: "once", date: PLUS_40 }),
                    makeOccasion({ id: "occ4", name: "有上下文", date: monthDayIn(IN_5, 2000), contextBlockId: "blk-open" }),
                    makeOccasion({ id: "occ5", name: "加密上下文", date: monthDayIn(IN_6, 2000), contextBlockId: "blk-enc" }),
                    makeOccasion({ id: "occ6", name: "已删事项", date: monthDayIn(IN_7, 2000) }),
                    makeOccasion({ id: "occ7", name: "镜像块加密", date: monthDayIn(IN_8, 2000), blockId: "blk-enc" }),
                ],
                tombstones: [{ occasionId: "occ6", deletedAt: "2026-12-27T00:00:00.000Z" }],
            },
        };
        const { reg } = await boot({ files });

        const stats = await call(reg, { action: "stats" });
        assert.equal(stats.ok, true);
        assert.deepEqual(stats.data, {
            activeItemCount: 4,
            archivedItemCount: 1,
            completedTodayCount: 1,
            dueTodayCount: 3,
            eventCountWindow: 3,
            occasionCount: 6,
            sharded: false,
        });

        const stats60 = await call(reg, { action: "stats", days: 60 });
        assert.equal(stats60.ok, true);
        assert.equal(stats60.data.eventCountWindow, 4);
        const stats7 = await call(reg, { action: "stats", days: 7 });
        assert.equal(stats7.ok, true);
        assert.equal(stats7.data.eventCountWindow, 3);
        const statsTooShort = await call(reg, { action: "stats", days: 1 });
        assert.equal(statsTooShort.ok, false);
        assert.equal(statsTooShort.error.code, "INVALID_ARGUMENT");
        const statsBadLow = await call(reg, { action: "stats", days: 6 });
        assert.equal(statsBadLow.ok, false);
        assert.equal(statsBadLow.error.code, "INVALID_ARGUMENT");

        const listDefault = await call(reg, { action: "list_items" });
        assert.equal(listDefault.ok, true);
        assert.equal(listDefault.data.total, 4);
        assert.equal(listDefault.data.limit, 20);
        assert.equal(listDefault.data.nextCursor, null);
        const ids = listDefault.data.items.map((item) => item.id).sort();
        assert.deepEqual(ids, ["itemA", "itemB", "itemE", "itemF"]);
        const itemA = listDefault.data.items.find((item) => item.id === "itemA");
        assert.equal(itemA.noteAnchorAccessible, true);
        assert.equal(itemA.noteAnchor.blockId, "blk-open");
        assert.equal(itemA.noteAnchor.appendNotes, true);
        const itemB = listDefault.data.items.find((item) => item.id === "itemB");
        assert.equal(itemB.noteAnchorAccessible, false);
        assert.equal("noteAnchor" in itemB, false);
        const itemE = listDefault.data.items.find((item) => item.id === "itemE");
        assert.equal(itemE.noteAnchorAccessible, false);
        assert.equal("noteAnchor" in itemE, false);
        assert.equal(JSON.stringify(listDefault).includes("blk-enc"), false);
        assert.equal(JSON.stringify(listDefault).includes("blk-missing"), false);
        assert.equal(JSON.stringify(listDefault).includes("data:image"), false);

        const page1 = await call(reg, { action: "list_items", limit: 2 });
        assert.equal(page1.data.items.length, 2);
        assert.equal(page1.data.nextCursor, "2");
        const page2 = await call(reg, { action: "list_items", limit: 2, cursor: "2" });
        assert.equal(page2.data.items.length, 2);
        assert.equal(page2.data.nextCursor, null);
        assert.notEqual(page2.data.items[0].id, page1.data.items[0].id);

        const archived = await call(reg, { action: "list_items", includeArchived: true });
        assert.equal(archived.data.total, 5);
        assert.equal(archived.data.items.some((item) => item.id === "itemC" && item.archived === true), true);

        const health = await call(reg, { action: "list_items", group: "健康" });
        assert.deepEqual(health.data.items.map((item) => item.id), ["itemB"]);
        const ungrouped = await call(reg, { action: "list_items", group: "" });
        assert.deepEqual(ungrouped.data.items.map((item) => item.id).sort(), ["itemE", "itemF"]);

        const history = await call(reg, { action: "get_item_history", itemId: "itemA" });
        assert.equal(history.ok, true);
        assert.equal(history.data.total, 2);
        assert.equal(history.data.events.length, 2);
        assert.deepEqual(history.data.events.map((event) => event.id), ["e1", "e2"]);
        assert.equal(history.data.noteAnchorAccessible, true);
        assert.equal(history.data.item.noteAnchor.blockId, "blk-open");
        const noted = history.data.events.find((event) => event.id === "e2");
        assert.ok(noted.note);
        assert.ok(noted.note.length <= 200, `note length ${noted.note.length} must be <= 200`);
        assert.equal(noted.note.includes("SECRET_BEARER_TOKEN_123456"), false);
        assert.equal(noted.note.includes("sk-abcdefghijklmnopqrstuvwx"), false);
        assert.equal(noted.note.includes("NOTE_TAIL_SECRET"), false);
        const historyRaw = JSON.stringify(history);
        assert.equal(historyRaw.includes("data:image"), false);
        assert.equal(historyRaw.includes("attachment"), false);
        assert.equal(historyRaw.includes("A".repeat(2000)), false);
        assert.equal(historyRaw.includes("SECRET_BEARER_TOKEN_123456"), false);
        assert.equal(historyRaw.includes("NOTE_TAIL_SECRET"), false);

        const history90 = await call(reg, { action: "get_item_history", id: "itemA", days: 90 });
        assert.equal(history90.ok, true);
        assert.equal(history90.data.total, 3);
        const historyLimit1 = await call(reg, { action: "get_item_history", itemId: "itemA", days: 90, limit: 1 });
        assert.equal(historyLimit1.data.events.length, 1);
        assert.equal(historyLimit1.data.total, 3);
        assert.equal(historyLimit1.data.events[0].id, "e1");
        const historyBadDays = await call(reg, { action: "get_item_history", itemId: "itemA", days: 181 });
        assert.equal(historyBadDays.ok, false);
        assert.equal(historyBadDays.error.code, "INVALID_ARGUMENT");
        const historyBadDays2 = await call(reg, { action: "get_item_history", itemId: "itemA", days: 0 });
        assert.equal(historyBadDays2.ok, false);

        const historyB = await call(reg, { action: "get_item_history", itemId: "itemB" });
        assert.equal(historyB.ok, true);
        assert.equal(historyB.data.noteAnchorAccessible, false);
        assert.equal("noteAnchor" in historyB.data.item, false);
        assert.equal(JSON.stringify(historyB).includes("blk-enc"), false);

        const historyArchived = await call(reg, { action: "get_item_history", itemId: "itemC" });
        assert.equal(historyArchived.ok, true);
        assert.equal("noteAnchorAccessible" in historyArchived.data, false);
        assert.equal("noteAnchorAccessible" in historyArchived.data.item, false);

        const historyDeleted = await call(reg, { action: "get_item_history", itemId: "itemD" });
        assert.equal(historyDeleted.ok, false);
        assert.equal(historyDeleted.error.code, "ITEM_NOT_FOUND");
        const historyUnknown = await call(reg, { action: "get_item_history", itemId: "nope" });
        assert.equal(historyUnknown.error.code, "ITEM_NOT_FOUND");
        const historyMissing = await call(reg, { action: "get_item_history" });
        assert.equal(historyMissing.ok, false);
        assert.equal(historyMissing.error.code, "MISSING_ARGUMENT");

        const occasions = await call(reg, { action: "list_occasions" });
        assert.equal(occasions.ok, true);
        assert.equal(occasions.data.days, 30);
        assert.equal(occasions.data.total, 4);
        assert.deepEqual(occasions.data.occasions.map((occ) => occ.id), ["occ1", "occ4", "occ5", "occ7"]);
        const occ1 = occasions.data.occasions.find((occ) => occ.id === "occ1");
        assert.equal(occ1.nextDate, IN_3);
        assert.equal(occ1.daysUntil, 3);
        assert.equal(occ1.hasContextBlock, false);
        assert.equal(occ1.completed, false);
        const occ4 = occasions.data.occasions.find((occ) => occ.id === "occ4");
        assert.equal(occ4.hasContextBlock, true);
        const occ5 = occasions.data.occasions.find((occ) => occ.id === "occ5");
        assert.equal(occ5.hasContextBlock, false);
        const occ7 = occasions.data.occasions.find((occ) => occ.id === "occ7");
        assert.equal(occ7.blockAccessible, false);
        const occRaw = JSON.stringify(occasions);
        assert.equal(occRaw.includes("blk-open"), false);
        assert.equal(occRaw.includes("blk-enc"), false);
        assert.equal(occRaw.includes("OCCASION_SECRET_NOTE"), false);
        assert.equal(occRaw.includes("已删事项"), false);

        const occDisabled = await call(reg, { action: "list_occasions", includeDisabled: true });
        assert.equal(occDisabled.data.total, 5);
        assert.ok(occDisabled.data.occasions.some((occ) => occ.id === "occ2" && occ.enabled === false));
        const occ90 = await call(reg, { action: "list_occasions", days: 90 });
        assert.ok(occ90.data.occasions.some((occ) => occ.id === "occ3"));
        const occLimited = await call(reg, { action: "list_occasions", limit: 1 });
        assert.equal(occLimited.data.total, 4);
        assert.equal(occLimited.data.occasions.length, 1);
        assert.equal(occLimited.data.occasions[0].id, "occ1");
    }

    /* 3) 分片事件：manifest（无扩展名）+ events/<enc__hex|device>-YYYY-MM.json 过滤与边界。 */
    {
        const shardKey = `events/enc__616263-${MONTH}.json`;
        const farShardKey = "events/plainDev-2024-01.json";
        const files = {
            "checkin-store": {
                version: 3,
                shardedEvents: true,
                events: [],
                items: [makeItem({ id: "itemA", name: "阅读" })],
                eventTombstones: [],
                itemTombstones: [],
            },
            "checkin-events-manifest": {
                format: "siyuan-checkin-shard-manifest",
                version: 1,
                sharded: true,
                deviceIds: ["abc", "plainDev"],
                shardKeys: [shardKey, farShardKey],
            },
            [shardKey]: {
                format: "siyuan-checkin-event-shard",
                version: 1,
                deviceId: "abc",
                shardMonth: MONTH,
                events: [
                    makeEvent({ id: "s1", itemId: "itemA", localDate: TODAY }),
                    makeEvent({ id: "s2", itemId: "itemA", localDate: YESTERDAY, occurredAt: `${YESTERDAY}T01:00:00.000Z` }),
                    makeEvent({ id: "s3", itemId: "itemA", localDate: TODAY }),
                ],
                eventTombstones: [
                    { eventId: "s3", deletedAt: "2026-12-27T00:00:00.000Z" },
                ],
            },
            [farShardKey]: {
                events: [makeEvent({ id: "far", itemId: "itemA", localDate: "2024-01-02", occurredAt: "2024-01-02T01:00:00.000Z" })],
            },
        };
        const { reg, storageCalls, fetchCalls } = await boot({ files });
        const stats = await call(reg, { action: "stats" });
        assert.equal(stats.ok, true);
        assert.equal(stats.data.sharded, true);
        assert.equal(stats.data.eventCountWindow, 2);
        assert.equal(stats.data.dataPartial, undefined);
        assert.ok(storageCalls.includes("checkin-events-manifest"), "manifest must be read with its extensionless key");
        assert.ok(!storageCalls.includes("checkin-events-manifest.json"), "extensionless manifest key must be found first");
        assert.ok(storageCalls.includes(shardKey));
        assert.ok(!storageCalls.includes(farShardKey), "out-of-window shards must not be read");

        const history = await call(reg, { action: "get_item_history", itemId: "itemA" });
        assert.equal(history.ok, true);
        assert.deepEqual(history.data.events.map((event) => event.id), ["s1", "s2"]);
        const lsCalls = fetchCalls.filter((c) => c.endpoint === "/api/notebook/lsNotebooks").length;
        assert.equal(lsCalls, 0, "no block references in these items -> no lsNotebooks call needed");

        // 跨月分片：昨天在上一月时，历史窗口必须同时读取两个月的分片。
        if (PREV_MONTH_KEY !== MONTH) {
            const prevKey = `events/devPrev-${PREV_MONTH_KEY}.json`;
            const files2 = {
                ...files,
                "checkin-events-manifest": {
                    format: "siyuan-checkin-shard-manifest",
                    version: 1,
                    sharded: true,
                    deviceIds: ["abc", "devPrev"],
                    shardKeys: [shardKey, prevKey],
                },
                [shardKey]: {
                    events: [makeEvent({ id: "cur1", itemId: "itemA", localDate: TODAY })],
                    eventTombstones: [],
                },
                [prevKey]: {
                    events: [makeEvent({ id: "prev1", itemId: "itemA", localDate: YESTERDAY, occurredAt: `${YESTERDAY}T01:00:00.000Z` })],
                    eventTombstones: [],
                },
            };
            const second = await boot({ files: files2 });
            const hist = await call(second.reg, { action: "get_item_history", itemId: "itemA", days: 7 });
            assert.equal(hist.ok, true);
            assert.deepEqual(hist.data.events.map((event) => event.id), ["cur1", "prev1"]);
        }
    }

    /* 4) manifest 缺失/读取失败/坏分片：dataPartial 语义。 */
    {
        const storeOnly = {
            "checkin-store": {
                version: 3,
                shardedEvents: true,
                events: [],
                items: [makeItem({ id: "itemA", name: "阅读" })],
                eventTombstones: [],
                itemTombstones: [],
            },
        };
        const manifestReadError = {
            ...storeOnly,
            "checkin-events-manifest": new Error("disk io exploded"),
            "checkin-events-manifest.json": new Error("disk io exploded"),
        };
        const broken = await boot({ files: manifestReadError });
        const statsBroken = await call(broken.reg, { action: "stats" });
        assert.equal(statsBroken.ok, true);
        assert.equal(statsBroken.data.dataPartial, true);
        assert.equal(statsBroken.data.sharded, true);
        assert.equal(statsBroken.data.eventCountWindow, 0);

        const missingManifest = await boot({ files: storeOnly });
        const statsMissing = await call(missingManifest.reg, { action: "stats" });
        assert.equal(statsMissing.ok, true);
        assert.equal(statsMissing.data.dataPartial, true);
        assert.equal(statsMissing.data.sharded, true);
        const historyMissingManifest = await call(missingManifest.reg, { action: "get_item_history", itemId: "itemA" });
        assert.equal(historyMissingManifest.ok, true);
        assert.equal(historyMissingManifest.data.dataPartial, true);

        const inlineNoManifestFiles = {
            "checkin-store": {
                version: 3,
                events: [makeEvent({ id: "inline1", itemId: "itemA", localDate: TODAY })],
                items: [makeItem({ id: "itemA", name: "阅读" })],
                eventTombstones: [],
                itemTombstones: [],
            },
        };
        const inlineNoManifest = await boot({ files: inlineNoManifestFiles });
        const statsInline = await call(inlineNoManifest.reg, { action: "stats" });
        assert.equal(statsInline.ok, true);
        assert.equal(statsInline.data.sharded, false);
        assert.equal(statsInline.data.eventCountWindow, 1);
        assert.equal(statsInline.data.dataPartial, undefined);

        const corruptShardFiles = {
            ...storeOnly,
            "checkin-events-manifest": {
                format: "siyuan-checkin-shard-manifest",
                version: 1,
                sharded: true,
                deviceIds: ["dev"],
                shardKeys: [`events/dev-${MONTH}.json`, "events/../escape-2026-12.json"],
            },
            [`events/dev-${MONTH}.json`]: new Error("shard io exploded"),
        };
        const corruptShard = await boot({ files: corruptShardFiles });
        const statsCorrupt = await call(corruptShard.reg, { action: "stats" });
        assert.equal(statsCorrupt.ok, true);
        assert.equal(statsCorrupt.data.dataPartial, true);
        assert.equal(corruptShard.storageCalls.includes("events/../escape-2026-12.json"), false);
    }

    /* 5) 块守卫：加密/关闭/未解锁/锁定/缺失块与失败均 fail-closed；SQL 引号转义。 */
    {
        const quoteId = "blk' OR 1=1 --";
        const files = {
            "checkin-store": {
                version: 3,
                items: [
                    makeItem({ id: "i-open", name: "开放", noteAnchor: { blockId: "blk-open", appendNotes: false } }),
                    makeItem({ id: "i-enc", name: "加密", noteAnchor: { blockId: "blk-enc", appendNotes: false } }),
                    makeItem({ id: "i-closed", name: "关闭", noteAnchor: { blockId: "blk-closed", appendNotes: false } }),
                    makeItem({ id: "i-unlocked", name: "已解锁", noteAnchor: { blockId: "blk-unlocked", appendNotes: false } }),
                    makeItem({ id: "i-locked", name: "锁定", noteAnchor: { blockId: "blk-locked", appendNotes: false } }),
                    makeItem({ id: "i-quote", name: "引号", noteAnchor: { blockId: quoteId, appendNotes: false } }),
                ],
                events: [],
                eventTombstones: [],
                itemTombstones: [],
            },
            "checkin-occasions": {
                version: 1,
                occasions: [
                    makeOccasion({ id: "o-open", name: "开放", date: monthDayIn(IN_3, 2000), contextBlockId: "blk-open" }),
                    makeOccasion({ id: "o-enc", name: "加密", date: monthDayIn(IN_4, 2000), contextBlockId: "blk-enc" }),
                ],
            },
        };
        const blockBoxes = { ...BLOCK_BOXES, [quoteId]: "nb-open" };
        const { reg, fetchCalls } = await boot({ files, blockBoxes });
        const list = await call(reg, { action: "list_items" });
        assert.equal(list.ok, true);
        const byId = new Map(list.data.items.map((item) => [item.id, item]));
        assert.equal(byId.get("i-open").noteAnchorAccessible, true);
        for (const id of ["i-enc", "i-closed", "i-unlocked", "i-locked"]) {
            assert.equal(byId.get(id).noteAnchorAccessible, false, id);
            assert.equal("noteAnchor" in byId.get(id), false, id);
            assert.equal(JSON.stringify(byId.get(id)).includes("blk-"), false, id);
        }
        assert.equal(byId.get("i-quote").noteAnchorAccessible, true);
        const sqlStatements = fetchCalls.filter((c) => c.endpoint === "/api/query/sql").map((c) => JSON.parse(c.body).stmt);
        assert.ok(sqlStatements.some((stmt) => stmt.includes(`'blk'' OR 1=1 --'`)), "block id quotes must be SQL-escaped");
        assert.ok(sqlStatements.every((stmt) => /^SELECT\b/i.test(stmt) && / LIMIT \d+$/.test(stmt)));

        const occ = await call(reg, { action: "list_occasions" });
        assert.equal(occ.ok, true);
        assert.equal(occ.data.occasions.find((item) => item.id === "o-open").hasContextBlock, true);
        assert.equal(occ.data.occasions.find((item) => item.id === "o-enc").hasContextBlock, false);

        const sqlDown = await boot({ files, blockBoxes, sqlError: true });
        const listDown = await call(sqlDown.reg, { action: "list_items" });
        assert.equal(listDown.ok, true);
        assert.ok(listDown.data.items.every((item) => item.noteAnchorAccessible === false));
        const lsDown = await boot({ files, blockBoxes, notebooksError: true });
        const listLsDown = await call(lsDown.reg, { action: "list_items" });
        assert.equal(listLsDown.ok, true);
        assert.ok(listLsDown.data.items.every((item) => item.noteAnchorAccessible === false));

        const missingBlocks = await boot({ files, blockBoxes: {} });
        const listMissing = await call(missingBlocks.reg, { action: "list_items" });
        assert.ok(listMissing.data.items.every((item) => item.noteAnchorAccessible === false));
    }

    /* 6) 参数/Schema 边界与内部错误脱敏。 */
    {
        const { reg, infoLogs, warnLogs } = await boot({ files: {} });
        const unknown = await call(reg, { action: "delete_item" });
        assert.equal(unknown.ok, false);
        assert.equal(unknown.error.code, "UNKNOWN_ACTION");
        const noAction = await call(reg, {});
        assert.equal(noAction.ok, false);
        const extra = await call(reg, { action: "stats", bogus: 1 });
        assert.equal(extra.ok, false);
        assert.equal(extra.error.code, "INVALID_ARGUMENT");
        const dryRead = await call(reg, { action: "stats", dryRun: true });
        assert.equal(dryRead.ok, false);
        assert.equal(dryRead.error.code, "INVALID_ARGUMENT");
        const badLimit = await call(reg, { action: "list_items", limit: 51 });
        assert.equal(badLimit.ok, false);
        assert.equal(badLimit.error.code, "INVALID_ARGUMENT");
        const zeroLimit = await call(reg, { action: "list_items", limit: 0 });
        assert.equal(zeroLimit.ok, false);
        const badCursor = await call(reg, { action: "list_items", cursor: "not-a-cursor" });
        assert.equal(badCursor.ok, false);
        assert.equal(badCursor.error.code, "INVALID_ARGUMENT");
        const badGroup = await call(reg, { action: "list_items", group: "x".repeat(65) });
        assert.equal(badGroup.ok, false);
        const badBool = await call(reg, { action: "list_items", includeArchived: "yes" });
        assert.equal(badBool.ok, false);
        const badBool2 = await call(reg, { action: "list_occasions", includeDisabled: 1 });
        assert.equal(badBool2.ok, false);
        const badOccDays = await call(reg, { action: "list_occasions", days: 91 });
        assert.equal(badOccDays.ok, false);
        const badStringDays = await call(reg, { action: "stats", days: "30" });
        assert.equal(badStringDays.ok, false, "schema must reject string days");
        const badItemId = await call(reg, { action: "get_item_history", itemId: "x".repeat(81) });
        assert.equal(badItemId.ok, false);

        const secret = "Authorization: Bearer TOP_SECRET_TOKEN_123456";
        const secretMock = await boot({ files: { "checkin-store": new Error(secret), "checkin-store.json": new Error(secret) } });
        const failed = await call(secretMock.reg, { action: "stats" });
        assert.equal(failed.ok, false);
        assert.equal(failed.error.code, "INTERNAL_ERROR");
        assert.equal(failed.error.message, "工具执行失败，请查看思源内核日志");
        assert.equal(JSON.stringify(failed).includes("TOP_SECRET_TOKEN_123456"), false);
        const joined = [...secretMock.infoLogs, ...secretMock.warnLogs].join("\n");
        assert.ok(joined.includes("[lv-kernel-mcp] lv_checkin.stats read failed code=INTERNAL_ERROR"));
        assert.equal(joined.includes("TOP_SECRET_TOKEN_123456"), false);
        assert.equal(joined.includes(secret), false);
    }

    /* 7) 构建产物 dist/kernel.js 在无 DOM/Node 全局 vm 沙箱中可加载并响应 stats。 */
    {
        const distKernel = path.join(root, "dist", "kernel.js");
        if (fs.existsSync(distKernel)) {
            const code = fs.readFileSync(distKernel, "utf8");
            const files = {
                "checkin-store": {
                    version: 3,
                    items: [makeItem({ id: "vm-item", name: "沙箱阅读" })],
                    events: [makeEvent({ id: "vm-e1", itemId: "vm-item", localDate: TODAY })],
                    eventTombstones: [],
                    itemTombstones: [],
                },
            };
            const mock = makeMock({ files });
            const sandbox = { siyuan: mock.siyuan };
            const vm = require("node:vm");
            const context = vm.createContext(sandbox);
            vm.runInContext(code, context);
            const lifecycle = mock.siyuan.plugin.lifecycle;
            assert.equal(typeof lifecycle.onload, "function");
            await lifecycle.onload();
            assert.equal(mock.registered.length, 1);
            const res = await mock.registered[0].handler({ action: "stats" });
            assert.equal(res.ok, true);
            assert.equal(res.data.activeItemCount, 1);
            assert.equal(res.data.eventCountWindow, 1);
            await lifecycle.onunload();
            assert.deepEqual(mock.unregistered, ["lv_checkin"]);
        }
    }

    fs.rmSync(outputRoot, { recursive: true, force: true });
    console.log("lv_checkin kernel MCP regression passed: registration, inline+shard events, dataPartial, tombstones, attachment redaction, fail-closed block guard, occasions, schema/error hygiene, dist vm smoke.");
})().catch((error) => {
    try { fs.rmSync(outputRoot, { recursive: true, force: true }); } catch { /* ignore */ }
    console.error(error);
    process.exitCode = 1;
});
