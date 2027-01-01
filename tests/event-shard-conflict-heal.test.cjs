require("./helpers/shared-lunar-resolver.cjs");
/* CI-A-02 回归：冲突副本自愈的墓碑归并与副本隔离。
   1) 副本同时含事件 + 墓碑 → 墓碑不再因「有事件」被丢弃，其他设备同 eventId 事件不得复活；
   2) 两个不同月份副本 → 各自只归并自己的事件/墓碑，跨副本不串数据、返回聚合仍完整；
   3) 仅墓碑副本（事件不在副本内）→ 落到本机当前月并持久化，其他设备同 eventId 不复活。 */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const ts = require("typescript");

const root = path.resolve(__dirname, "..");
const sourceRoot = path.join(root, "src");
const outputRoot = fs.mkdtempSync(path.join(os.tmpdir(), "siyuan-checkin-conflict-heal-"));
for (const relative of ["date-keys.ts", "record-step.ts", "quota.ts", "rules.ts", "model.ts", "storage/event-shards.ts"]) {
    const source = fs.readFileSync(path.join(sourceRoot, relative), "utf8");
    const destination = path.join(outputRoot, relative.replace(/\.ts$/, ".js"));
    fs.mkdirSync(path.dirname(destination), {recursive: true});
    fs.writeFileSync(destination, ts.transpileModule(source, {
        compilerOptions: {target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS},
    }).outputText, "utf8");
}
const model = require(path.join(outputRoot, "model.js"));
const shards = require(path.join(outputRoot, "storage", "event-shards.js"));

const item = {
    id: "item-water", name: "喝水", icon: "", kind: "binary", target: 1, unit: "杯", direction: "atLeast",
    schedule: {type: "daily"}, createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z",
    createdDate: "2026-01-01", revisions: [], archivePeriods: [],
};
const emptyStore = () => ({version: 3, profile: {name: "T", avatar: "", bio: ""}, items: [item], events: [], eventTombstones: []});
const makeEvent = (id, time) => ({
    id, itemId: item.id, localDate: time.slice(0, 10), occurredAt: time, value: 1, unit: "杯", source: "manual",
});
const shard = (deviceId, shardMonth, events, eventTombstones) => JSON.stringify({
    format: "siyuan-checkin-event-shard", version: 1, deviceId, shardMonth,
    updatedAt: `${shardMonth}-01T00:00:00.000Z`, seq: 1, events, eventTombstones,
});
function makeHarness() {
    const rawFiles = new Map();
    const jsonStore = new Map();
    const transport = {
        loadJson: async (key) => structuredClone(jsonStore.get(key) ?? null),
        saveJson: async (key, value) => { jsonStore.set(key, structuredClone(value)); },
        removeJson: async (key) => { jsonStore.delete(key); },
        listDirFiles: async (relDir) => {
            const prefix = relDir ? `${relDir}/` : "";
            return [...rawFiles.keys()]
                .filter((key) => key.startsWith(prefix))
                .map((key) => key.slice(prefix.length))
                .filter((rest) => !rest.includes("/"));
        },
        readRawFile: async (relPath) => {
            if (!rawFiles.has(relPath)) return {status: "missing"};
            return {status: "ok", text: rawFiles.get(relPath)};
        },
        writeRawFile: async (relPath, content) => { rawFiles.set(relPath, content); },
        removeRawFile: async (relPath) => { rawFiles.delete(relPath); },
        setTimer: () => 1,
        clearTimer: () => undefined,
        nowMs: () => Date.parse("2026-12-02T12:00:00+08:00"),
    };
    return {rawFiles, jsonStore, transport};
}

(async () => {
    /* 1) 副本含 event + tombstone：墓碑不丢；外设备同 eventId 不复活。 */
    {
        const {rawFiles, transport} = makeHarness();
        const peerKey = "events/dev-peer-2026-12.json";
        rawFiles.set(peerKey, shard("dev-peer", "2026-12", [
            makeEvent("ev-deleted", "2026-12-02T08:00:00.000Z"),
        ], []));
        const conflictKey = "events/dev-other-2026-12 (冲突副本 2026-12-01).json";
        rawFiles.set(conflictKey, shard("dev-other", "2026-12", [
            makeEvent("ev-deleted", "2026-12-02T08:00:00.000Z"),
            makeEvent("ev-keep", "2026-12-02T09:00:00.000Z"),
        ], [{eventId: "ev-deleted", deletedAt: "2026-12-02T10:00:00.000Z"}]));
        const manager = new shards.CheckinEventShardManager("dev-local", transport);
        const result = await manager.scanAndHealConflictCopies();
        assert.equal(result.conflictCopiesConsumed, 1);
        assert.deepEqual(result.healedTombstones.map((ts) => ts.eventId), ["ev-deleted"]);
        assert.equal(rawFiles.has(conflictKey), false, "healed conflict copy must be consumed and removed");
        const localKey = shards.shardKeyFor("dev-local", "2026-12");
        const local = JSON.parse(rawFiles.get(localKey));
        assert.ok(local.eventTombstones.some((ts) => ts.eventId === "ev-deleted"), "tombstone must survive heal even when the copy has events");
        const hydrated = await manager.hydrateRemoteStore(emptyStore());
        assert.equal(hydrated.events.some((ev) => ev.id === "ev-deleted"), false, "peer-device event with the deleted id must not resurrect");
        assert.ok(hydrated.events.some((ev) => ev.id === "ev-keep"), "non-deleted event must survive");
        assert.ok(hydrated.eventTombstones.some((ts) => ts.eventId === "ev-deleted"));
    }

    /* 2) 两个月份副本：各自只写自己的月份桶，跨副本不串数据。 */
    {
        const {rawFiles, transport} = makeHarness();
        rawFiles.set("events/dev-other-2026-11 (冲突副本 2026-11-30).json", shard("dev-other", "2026-11", [
            makeEvent("ev-nov", "2026-11-28T08:00:00.000Z"),
        ], [{eventId: "ev-nov", deletedAt: "2026-11-29T00:00:00.000Z"}]));
        rawFiles.set("events/dev-other-2026-12 (冲突副本 2026-12-01).json", shard("dev-other", "2026-12", [
            makeEvent("ev-dec", "2026-12-01T08:00:00.000Z"),
        ], [{eventId: "ev-dec", deletedAt: "2026-12-01T09:00:00.000Z"}]));
        const manager = new shards.CheckinEventShardManager("dev-local", transport);
        const result = await manager.scanAndHealConflictCopies();
        assert.equal(result.conflictCopiesConsumed, 2);
        assert.deepEqual(result.healedEvents.map((ev) => ev.id).sort(), ["ev-dec", "ev-nov"], "aggregate healedEvents keeps all copies");
        assert.deepEqual(result.healedTombstones.map((ts) => ts.eventId).sort(), ["ev-dec", "ev-nov"], "aggregate healedTombstones keeps all copies");
        const nov = JSON.parse(rawFiles.get(shards.shardKeyFor("dev-local", "2026-11")));
        const dec = JSON.parse(rawFiles.get(shards.shardKeyFor("dev-local", "2026-12")));
        assert.deepEqual(nov.events.map((ev) => ev.id), ["ev-nov"], "November shard only receives November copy events");
        assert.deepEqual(nov.eventTombstones.map((ts) => ts.eventId), ["ev-nov"], "November shard receives its own tombstone");
        assert.deepEqual(dec.events.map((ev) => ev.id), ["ev-dec"], "December shard only receives December copy events");
        assert.deepEqual(dec.eventTombstones.map((ts) => ts.eventId), ["ev-dec"], "December shard receives its own tombstone");
        assert.equal(nov.events.some((ev) => ev.id === "ev-dec") || dec.events.some((ev) => ev.id === "ev-nov"), false, "copies must not cross-contaminate months");
    }

    /* 3) 仅墓碑副本（事件不在副本内）：落本机当前月，并能压掉外设备同 eventId 事件。 */
    {
        const {rawFiles, transport} = makeHarness();
        rawFiles.set("events/dev-peer-2026-12.json", shard("dev-peer", "2026-12", [
            makeEvent("ev-ghost", "2026-12-02T08:00:00.000Z"),
        ], []));
        const conflictKey = "events/dev-other-2026-11 (冲突副本 2026-11-30).json";
        rawFiles.set(conflictKey, shard("dev-other", "2026-11", [], [
            {eventId: "ev-ghost", deletedAt: "2026-11-30T00:00:00.000Z"},
        ]));
        const manager = new shards.CheckinEventShardManager("dev-local", transport);
        const result = await manager.scanAndHealConflictCopies();
        assert.equal(result.conflictCopiesConsumed, 1);
        assert.deepEqual(result.healedTombstones.map((ts) => ts.eventId), ["ev-ghost"]);
        const fallback = JSON.parse(rawFiles.get(shards.shardKeyFor("dev-local", "2026-12")));
        assert.deepEqual(fallback.events, []);
        assert.deepEqual(fallback.eventTombstones.map((ts) => ts.eventId), ["ev-ghost"], "tombstone-only copy must persist tombstone in local current month");
        const hydrated = await manager.hydrateRemoteStore(emptyStore());
        assert.equal(hydrated.events.some((ev) => ev.id === "ev-ghost"), false, "tombstone-only copy must delete peer event");
    }

    console.log("event-shard conflict heal regression passed: tombstones survive with events, month buckets isolated per copy, tombstone-only fallback persists.");
    fs.rmSync(outputRoot, {recursive: true, force: true});
})().catch((error) => {
    console.error(error);
    fs.rmSync(outputRoot, {recursive: true, force: true});
    process.exitCode = 1;
});
