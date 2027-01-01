require("./helpers/shared-lunar-resolver.cjs");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const vm = require("node:vm");
const ts = require("typescript");

/* OPT-02 L0 补齐（topic#111 / packet §3）行为守门：
   1) deviceId 只落本机存储，旧同步身份一次性迁移并删除；
   2) 两台设备写各自分片，不互相覆盖；
   3) tombstone 写月用本机年月；
   4) 坏分片 JSON 受控失败，不炸整页；
   5) 事项工具面板卸载时撤掉模块级 Esc 通道。 */

const root = path.join(__dirname, "..");
const sourceRoot = path.join(root, "src");
const outputRoot = fs.mkdtempSync(path.join(os.tmpdir(), "siyuan-checkin-opt02-l0-"));
const transpile = (relative) => {
    const source = fs.readFileSync(path.join(sourceRoot, relative), "utf8");
    const destination = path.join(outputRoot, relative.replace(/\.ts$/, ".js"));
    fs.mkdirSync(path.dirname(destination), {recursive: true});
    fs.writeFileSync(destination, ts.transpileModule(source, {
        compilerOptions: {target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS},
    }).outputText, "utf8");
};
for (const filename of ["date-keys.ts", "record-step.ts", "quota.ts", "rules.ts", "model.ts", "storage/event-shards.ts", "render/bind-occasions.ts"]) transpile(filename);

const model = require(path.join(outputRoot, "model.js"));
const shards = require(path.join(outputRoot, "storage", "event-shards.js"));

const item = {
    id: "item-water", name: "喝水", icon: "", kind: "binary", target: 1, unit: "杯", direction: "atLeast",
    schedule: {type: "daily"}, createdAt: new Date(2026, 0, 1).toISOString(), updatedAt: new Date(2026, 0, 1).toISOString(),
    createdDate: "2026-01-01", revisions: [], archivePeriods: [],
};
const emptyStore = () => ({version: 3, profile: {name: "T", avatar: "", bio: ""}, items: [item], events: [], eventTombstones: []});

function createTransport(nowMs = Date.parse("2026-12-02T12:00:00+08:00")) {
    const rawFiles = new Map();
    const jsonStore = new Map();
    return {
        rawFiles, jsonStore,
        transport: {
            loadJson: async (key) => structuredClone(jsonStore.get(key) ?? null),
            saveJson: async (key, value) => { jsonStore.set(key, structuredClone(value)); },
            removeJson: async (key) => { jsonStore.delete(key); },
            listDirFiles: async () => [...rawFiles.keys()].filter((key) => key.startsWith("events/")).map((key) => key.slice("events/".length)),
            readRawFile: async (relPath) => rawFiles.get(relPath) ?? null,
            writeRawFile: async (relPath, content) => { rawFiles.set(relPath, content); },
            removeRawFile: async (relPath) => { rawFiles.delete(relPath); },
            setTimer: () => 1,
            clearTimer: () => undefined,
            nowMs: () => nowMs,
        },
    };
}

(async () => {
    /* 1) 两台设备各自写独立分片，共享同步目录也不覆盖。 */
    {
        const {rawFiles, jsonStore, transport} = createTransport();
        const deviceA = new shards.CheckinEventShardManager("dev-A", transport);
        const deviceB = new shards.CheckinEventShardManager("dev-B", transport);
        const eventA = {id: "ev-a", itemId: item.id, localDate: "2026-12-02", occurredAt: "2026-12-02T08:00:00+08:00", value: 1, unit: "杯", source: "manual"};
        const eventB = {id: "ev-b", itemId: item.id, localDate: "2026-12-02", occurredAt: "2026-12-02T09:00:00+08:00", value: 1, unit: "杯", source: "manual"};
        await deviceA.syncStoreEvents(model.appendEvent(emptyStore(), eventA), {immediate: true});
        await deviceB.syncStoreEvents(model.appendEvent(emptyStore(), eventB), {immediate: true});
        const keyA = shards.shardKeyFor("dev-A", "2026-12");
        const keyB = shards.shardKeyFor("dev-B", "2026-12");
        assert.notEqual(keyA, keyB, "different devices must write different shard keys");
        assert.ok(rawFiles.has(keyA) && rawFiles.has(keyB), "both device shards must exist after sync");
        assert.deepEqual(JSON.parse(rawFiles.get(keyA)).events.map((entry) => entry.id), ["ev-a"]);
        assert.deepEqual(JSON.parse(rawFiles.get(keyB)).events.map((entry) => entry.id), ["ev-b"]);
        const manifest = jsonStore.get(shards.SHARD_MANIFEST_STORAGE_NAME) || {};
        assert.ok(manifest.deviceIds.includes("dev-A") && manifest.deviceIds.includes("dev-B"), "manifest keeps both device identities");
        assert.ok(manifest.shardKeys.includes(keyA) && manifest.shardKeys.includes(keyB), "manifest keeps both shard keys");
    }

    /* 2) deviceId：本机存储优先，旧同步文件只迁移一次并删除。 */
    {
        const synced = new Map([[shards.SHARD_DEVICE_ID_STORAGE_NAME, {deviceId: "dev-legacy"}]]) ;
        const localA = new Map();
        const writes = [];
        const removed = [];
        const idA = await shards.resolvePersistentShardDeviceId({
            loadJson: async (key) => structuredClone(synced.get(key) ?? null),
            saveJson: async (key, value) => { writes.push(key); synced.set(key, value); },
            removeJson: async (key) => { removed.push(key); synced.delete(key); },
            getClientStorageItem: (key) => localA.get(key) ?? null,
            setClientStorageItem: (key, value) => localA.set(key, value),
        });
        assert.equal(idA, "dev-legacy", "legacy synced identity is adopted exactly once");
        assert.equal(localA.get("siyuan-checkin-device-id-v1"), "dev-legacy");
        assert.deepEqual(removed, [shards.SHARD_DEVICE_ID_STORAGE_NAME], "legacy synced identity file is removed");
        assert.deepEqual(writes, [], "deviceId is never written back to synced plugin data");
        assert.equal(synced.has(shards.SHARD_DEVICE_ID_STORAGE_NAME), false);

        const localB = new Map();
        const idB = await shards.resolvePersistentShardDeviceId({
            loadJson: async (key) => structuredClone(synced.get(key) ?? null),
            saveJson: async (key, value) => { writes.push(key); synced.set(key, value); },
            removeJson: async (key) => { removed.push(key); synced.delete(key); },
            getClientStorageItem: (key) => localB.get(key) ?? null,
            setClientStorageItem: (key, value) => localB.set(key, value),
        });
        assert.notEqual(idA, idB, "a second device without local identity must generate a different id");
        assert.equal(synced.has(shards.SHARD_DEVICE_ID_STORAGE_NAME), false, "new identities are not written to synced data");
        const idAReloaded = await shards.resolvePersistentShardDeviceId({
            loadJson: async (key) => structuredClone(synced.get(key) ?? null),
            saveJson: async (key, value) => { writes.push(key); synced.set(key, value); },
            removeJson: async (key) => { removed.push(key); synced.delete(key); },
            getClientStorageItem: (key) => localA.get(key) ?? null,
            setClientStorageItem: (key, value) => localA.set(key, value),
        });
        assert.equal(idAReloaded, idA, "local identity survives reload");
    }

    /* 3) tombstone 写月按本机年月，不用 UTC 月份。 */
    assert.equal(shards.localShardMonth(new Date(2026, 11, 1, 0, 30)), "2026-12");
    assert.equal(shards.localShardMonth(new Date(2026, 0, 31, 23, 59)), "2026-01");
    {
        /* 只有墓碑、没有事件时，flush 的 fallback 月份也走本机年月。 */
        const localNoon = new Date(2026, 11, 2, 12, 0, 0).getTime();
        const {rawFiles, transport} = createTransport(localNoon);
        const manager = new shards.CheckinEventShardManager("dev-tomb", transport);
        const store = emptyStore();
        store.eventTombstones = [{eventId: "ev-gone", deletedAt: "2026-12-02T04:00:00.000Z"}];
        await manager.syncStoreEvents(store, {immediate: true, reason: "delete"});
        const key = shards.shardKeyFor("dev-tomb", "2026-12");
        assert.ok(rawFiles.has(key), "tombstone-only flush must use local YYYY-MM");
    }

    /* 4) 坏分片 JSON 受控失败，不抛原始 SyntaxError。 */
    assert.deepEqual(shards.parseShardWritePayload('{"format":"siyuan-checkin-event-shard"}'), {format: "siyuan-checkin-event-shard"});
    assert.throws(() => shards.parseShardWritePayload("{not-json"), /SHARD-WRITE-JSON-INVALID/);

    const indexSource = fs.readFileSync(path.join(sourceRoot, "index.ts"), "utf8");
    assert.match(indexSource, /parseShardWritePayload\(content\)/, "index.ts must guard the no-FormData JSON.parse fallback");
    assert.ok(!indexSource.includes("saveData(relPath, JSON.parse(content))"), "raw JSON.parse(content) must not remain");
    assert.match(indexSource, /_occasionsModule\?\.disposeOccasionToolsBindings\(\)/, "plugin unload must release occasion tools listeners");

    /* 5) 模块级 Esc 通道：卸载后监听器必须归零。 */
    {
        const added = [];
        const removed = [];
        global.window = {
            addEventListener: (type, handler, capture) => added.push({type, handler, capture}),
            removeEventListener: (type, handler, capture) => removed.push({type, handler, capture}),
        };
        const bindOccasions = {exports: {}};
        vm.runInNewContext(fs.readFileSync(path.join(outputRoot, "render", "bind-occasions.js"), "utf8"), {
            exports: bindOccasions.exports,
            module: bindOccasions,
            require: () => ({}),
            window: global.window,
            console,
        }, {filename: "bind-occasions.js"});
        assert.equal(added.length, 1, "occasion tools register exactly one global Esc channel");
        assert.equal(added[0].type, "keydown");
        assert.equal(added[0].capture, true);
        bindOccasions.exports.disposeOccasionToolsBindings();
        assert.equal(removed.length, 1, "dispose removes the global Esc channel");
        assert.equal(removed[0].handler, added[0].handler, "the exact bound handler is removed");
        bindOccasions.exports.disposeOccasionToolsBindings();
        assert.equal(removed.length, 1, "dispose is idempotent");
        delete global.window;
    }

    console.log("OPT-02 L0 remainder passed: device isolation, local deviceId migration, local tombstone month, guarded shard JSON, occasion Esc unload cleanup.");
    fs.rmSync(outputRoot, {recursive: true, force: true});
})().catch((error) => {
    console.error(error);
    try { delete global.window; } catch { /* ignore */ }
    fs.rmSync(outputRoot, {recursive: true, force: true});
    process.exitCode = 1;
});
