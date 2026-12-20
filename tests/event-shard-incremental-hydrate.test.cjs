/* CI-A-03 回归：分片水合按 manifest 缓存清单 + updatedAt/seq 脏检查增量读取。
   覆盖：
   1) 二次水合不 listDirFiles、不重复 readRawFile，仍返回全部事件；
   2) 他端更新已有分片（manifest updatedAt/seq 变化）只回读该月份分片，跨窗口看到新事件；
   3) 他端新增月份分片只回读新增分片，旧分片继续命中缓存；
   4) 旧 manifest 无 shardRevisions 时首次回读、二次复用缓存；损坏修订号按 SHARD-MANIFEST-CORRUPT 阻断；
   5) 写路径 flush 只读取待写月份分片；
   6) 修订号变化后分片读失败仍 SHARD-READ-FAILED fail-closed，不拿旧缓存覆盖。 */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const ts = require("typescript");

const root = path.resolve(__dirname, "..");
const sourceRoot = path.join(root, "src");
const outputRoot = fs.mkdtempSync(path.join(os.tmpdir(), "siyuan-checkin-shard-incremental-"));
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
const eventShardsSource = fs.readFileSync(path.join(sourceRoot, "storage", "event-shards.ts"), "utf8");

const item = {
    id: "item-water", name: "喝水", icon: "", kind: "binary", target: 1, unit: "杯", direction: "atLeast",
    schedule: {type: "daily"}, createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z",
    createdDate: "2026-01-01", revisions: [], archivePeriods: [],
};
const emptyStore = () => ({version: 3, profile: {name: "T", avatar: "", bio: ""}, items: [item], events: [], eventTombstones: []});
const makeEvent = (id, time) => ({
    id, itemId: item.id, localDate: time.slice(0, 10), occurredAt: time, value: 1, unit: "杯", source: "manual",
});
const shardPayload = (deviceId, shardMonth, events, seq = 1) => JSON.stringify({
    format: "siyuan-checkin-event-shard",
    version: 1,
    deviceId,
    shardMonth,
    updatedAt: `${shardMonth}-01T00:00:00.000Z`,
    seq,
    events,
    eventTombstones: [],
});

function makeHarness() {
    const rawFiles = new Map();
    const jsonStore = new Map();
    const calls = {loadJson: [], readRaw: [], listDir: [], writeRaw: []};
    const transport = {
        loadJson: async (key) => {
            calls.loadJson.push(key);
            return structuredClone(jsonStore.get(key) ?? null);
        },
        saveJson: async (key, value) => { jsonStore.set(key, structuredClone(value)); },
        removeJson: async (key) => { jsonStore.delete(key); },
        listDirFiles: async (relDir) => {
            calls.listDir.push(relDir);
            const prefix = relDir ? `${relDir}/` : "";
            return [...rawFiles.keys()]
                .filter((key) => key.startsWith(prefix))
                .map((key) => key.slice(prefix.length))
                .filter((rest) => !rest.includes("/"));
        },
        readRawFile: async (relPath) => {
            calls.readRaw.push(relPath);
            if (!rawFiles.has(relPath)) return {status: "missing"};
            return {status: "ok", text: rawFiles.get(relPath)};
        },
        writeRawFile: async (relPath, content) => {
            calls.writeRaw.push(relPath);
            rawFiles.set(relPath, content);
        },
        removeRawFile: async (relPath) => { rawFiles.delete(relPath); },
        setTimer: () => 1,
        clearTimer: () => undefined,
        nowMs: () => Date.parse("2026-12-20T12:00:00+08:00"),
    };
    const resetCalls = () => {
        calls.loadJson.length = 0;
        calls.readRaw.length = 0;
        calls.listDir.length = 0;
        calls.writeRaw.length = 0;
    };
    return {rawFiles, jsonStore, calls, transport, resetCalls};
}

const manifestKey = shards.SHARD_MANIFEST_STORAGE_NAME;

(async () => {
    /* 1)-3) 多设备写入 → 本机二次水合零分片读；他端改旧月/新增月仅增量回读。 */
    {
        const harness = makeHarness();
        const {rawFiles, jsonStore, calls, transport, resetCalls} = harness;
        const managerA = new shards.CheckinEventShardManager("dev-a", transport);
        const managerB = new shards.CheckinEventShardManager("dev-b", transport);
        const managerC = new shards.CheckinEventShardManager("dev-local", transport);

        const eventA = makeEvent("ev-a-1", "2026-12-02T08:00:00.000Z");
        const eventB1 = makeEvent("ev-b-1", "2026-12-03T08:00:00.000Z");
        await managerA.syncStoreEvents(model.appendEvent(emptyStore(), eventA), {immediate: true});
        await managerB.syncStoreEvents(model.appendEvent(emptyStore(), eventB1), {immediate: true});

        const keyA = shards.shardKeyFor("dev-a", "2026-12");
        const keyB = shards.shardKeyFor("dev-b", "2026-12");
        const manifestAfterWrites = jsonStore.get(manifestKey);
        assert.deepEqual([...manifestAfterWrites.shardKeys].sort(), [keyA, keyB].sort());
        const shardA1 = JSON.parse(rawFiles.get(keyA));
        const shardB1 = JSON.parse(rawFiles.get(keyB));
        assert.deepEqual(manifestAfterWrites.shardRevisions[keyA], {updatedAt: shardA1.updatedAt, seq: shardA1.seq});
        assert.deepEqual(manifestAfterWrites.shardRevisions[keyB], {updatedAt: shardB1.updatedAt, seq: shardB1.seq});

        resetCalls();
        const first = await managerC.hydrateRemoteStore(emptyStore());
        assert.deepEqual(first.events.map((ev) => ev.id).sort(), ["ev-a-1", "ev-b-1"]);
        assert.deepEqual([...calls.readRaw].sort(), [keyA, keyB].sort(), "首次水合需读取全部分片一次");
        assert.deepEqual(calls.listDir, [], "manifest 有分片清单时不得再 readDir 扫描");
        assert.deepEqual(calls.loadJson.filter((key) => key === manifestKey), [manifestKey], "每次水合仅刷新一次 manifest");

        resetCalls();
        const second = await managerC.hydrateRemoteStore(emptyStore());
        assert.deepEqual(second.events.map((ev) => ev.id).sort(), ["ev-a-1", "ev-b-1"]);
        assert.deepEqual(calls.readRaw, [], "缓存命中时不得重复读取任何分片");
        assert.deepEqual(calls.listDir, [], "缓存命中时不得目录扫描");
        assert.deepEqual(calls.loadJson.filter((key) => key === manifestKey), [manifestKey], "仍需刷新一次 manifest 感知跨窗口变更");

        /* 他端在旧月份追加事件：只回读 dev-b 的 2026-12，dev-a 分片继续命中缓存。 */
        const eventB2 = makeEvent("ev-b-2", "2026-12-04T08:00:00.000Z");
        const storeB = model.appendEvent(model.appendEvent(emptyStore(), eventB1), eventB2);
        await managerB.syncStoreEvents(storeB, {reason: "normal"});
        await managerB.flushPendingShards(storeB, "normal");
        const shardB2 = JSON.parse(rawFiles.get(keyB));
        assert.ok(shardB2.seq > shardB1.seq, "他端更新同月分片应递增 seq");
        assert.deepEqual(jsonStore.get(manifestKey).shardRevisions[keyB], {updatedAt: shardB2.updatedAt, seq: shardB2.seq});

        resetCalls();
        const third = await managerC.hydrateRemoteStore(emptyStore());
        assert.deepEqual(third.events.map((ev) => ev.id).sort(), ["ev-a-1", "ev-b-1", "ev-b-2"]);
        assert.deepEqual(calls.readRaw, [keyB], "仅回读修订号变化的月份分片");
        assert.deepEqual(calls.listDir, []);

        /* 他端新增月份分片：只回读新增分片。 */
        const eventB3 = makeEvent("ev-b-3", "2027-01-05T08:00:00.000Z");
        const storeB3 = model.appendEvent(storeB, eventB3);
        await managerB.syncStoreEvents(storeB3, {reason: "normal"});
        await managerB.flushPendingShards(storeB3, "normal");
        const keyBJan = shards.shardKeyFor("dev-b", "2027-01");
        assert.ok(rawFiles.has(keyBJan));
        resetCalls();
        const fourth = await managerC.hydrateRemoteStore(emptyStore());
        assert.deepEqual(fourth.events.map((ev) => ev.id).sort(), ["ev-a-1", "ev-b-1", "ev-b-2", "ev-b-3"]);
        assert.deepEqual(calls.readRaw, [keyBJan], "仅回读新增月份分片，旧分片全部命中缓存");
        assert.deepEqual(calls.listDir, []);
    }

    /* 4) 旧 manifest 无 shardRevisions：首次回读，第二次复用缓存；损坏修订号 fail-closed。 */
    {
        const {rawFiles, jsonStore, calls, transport, resetCalls} = makeHarness();
        const key = "events/dev-peer-2026-11.json";
        rawFiles.set(key, shardPayload("dev-peer", "2026-11", [makeEvent("ev-legacy", "2026-11-01T08:00:00.000Z")]));
        jsonStore.set(manifestKey, {
            format: "siyuan-checkin-shard-manifest", version: 1, sharded: true,
            deviceIds: ["dev-peer"], shardKeys: [key],
        });
        const manager = new shards.CheckinEventShardManager("dev-local", transport);
        resetCalls();
        const first = await manager.hydrateRemoteStore(emptyStore());
        assert.deepEqual(first.events.map((ev) => ev.id), ["ev-legacy"]);
        assert.deepEqual(calls.readRaw, [key]);
        assert.deepEqual(calls.listDir, []);
        resetCalls();
        const second = await manager.hydrateRemoteStore(emptyStore());
        assert.deepEqual(second.events.map((ev) => ev.id), ["ev-legacy"]);
        assert.deepEqual(calls.readRaw, [], "旧 manifest 无修订号时第二次水合应复用已缓存分片");
        assert.deepEqual(jsonStore.get(manifestKey).shardRevisions, undefined, "水合不得擅自改写 manifest");

        const corruptRevisionHarness = makeHarness();
        const corruptManifest = {
            format: "siyuan-checkin-shard-manifest", version: 1, sharded: true,
            deviceIds: ["dev-peer"], shardKeys: [key],
            shardRevisions: {[key]: {updatedAt: "2026-11-01T00:00:00.000Z", seq: "not-a-number"}},
        };
        corruptRevisionHarness.jsonStore.set(manifestKey, corruptManifest);
        const corruptManager = new shards.CheckinEventShardManager("dev-local", corruptRevisionHarness.transport);
        await assert.rejects(() => corruptManager.hydrateRemoteStore(emptyStore()), /SHARD-MANIFEST-CORRUPT/, "损坏 shardRevisions 必须按 manifest 损坏阻断");
        assert.deepEqual(corruptRevisionHarness.jsonStore.get(`${manifestKey}.corrupt.bak`), corruptManifest, "损坏 manifest 原样隔离备份");
    }

    /* 5) 写路径 flush 只读取待写月份，不遍历其他月份，并写回新分片修订号。 */
    {
        const {rawFiles, jsonStore, calls, transport, resetCalls} = makeHarness();
        for (const month of ["2026-10", "2026-11", "2026-12"]) {
            rawFiles.set(shards.shardKeyFor("dev-local", month), shardPayload("dev-local", month, [makeEvent(`ev-${month}`, `${month}-01T08:59:00.000Z`)]));
        }
        const manager = new shards.CheckinEventShardManager("dev-local", transport);
        const store = model.appendEvent(emptyStore(), makeEvent("ev-new", "2026-12-20T08:00:00.000Z"));
        resetCalls();
        await manager.syncStoreEvents(store, {immediate: true});
        const touchedKey = shards.shardKeyFor("dev-local", "2026-12");
        assert.deepEqual(calls.readRaw, [touchedKey], "flush 只读待写月份分片");
        assert.deepEqual(calls.listDir, [], "flush 不应做目录扫描");
        const manifest = jsonStore.get(manifestKey);
        const written = JSON.parse(rawFiles.get(touchedKey));
        assert.deepEqual(manifest.shardRevisions[touchedKey], {updatedAt: written.updatedAt, seq: written.seq}, "flush 必须写回分片 updatedAt/seq 修订号");
    }

    /* 6) 修订号变更后分片读失败：不得复用旧缓存覆盖，必须 fail-closed。 */
    {
        const {rawFiles, jsonStore, calls, transport, resetCalls} = makeHarness();
        const key = shards.shardKeyFor("dev-local", "2026-12");
        rawFiles.set(key, shardPayload("dev-local", "2026-12", [makeEvent("ev-v1", "2026-12-01T08:00:00.000Z")]));
        jsonStore.set(manifestKey, {
            format: "siyuan-checkin-shard-manifest", version: 1, sharded: true,
            deviceIds: ["dev-local"], shardKeys: [key],
            shardRevisions: {[key]: {updatedAt: "2026-12-01T00:00:00.000Z", seq: 1}},
        });
        const manager = new shards.CheckinEventShardManager("dev-local", transport);
        resetCalls();
        const hydrated = await manager.hydrateRemoteStore(emptyStore());
        assert.deepEqual(hydrated.events.map((ev) => ev.id), ["ev-v1"]);
        const originalManifest = jsonStore.get(manifestKey);
        assert.deepEqual(originalManifest.shardRevisions[key], {updatedAt: "2026-12-01T00:00:00.000Z", seq: 1});

        /* 模拟他端已更新 manifest 修订号但本端读取新分片失败。 */
        jsonStore.set(manifestKey, {
            ...originalManifest,
            shardRevisions: {[key]: {updatedAt: "2026-12-02T00:00:00.000Z", seq: 2}},
        });
        const realRead = transport.readRawFile;
        transport.readRawFile = async (relPath) => {
            if (relPath === key) return {status: "error", reason: "http-503"};
            return realRead(relPath);
        };
        await assert.rejects(() => manager.hydrateRemoteStore(emptyStore()), /SHARD-READ-FAILED/, "修订号变化后读失败必须拒绝而非返回旧缓存");
        transport.readRawFile = realRead;

        /* 恢复后读取新内容并刷新缓存修订号。 */
        rawFiles.set(key, shardPayload("dev-local", "2026-12", [
            makeEvent("ev-v1", "2026-12-01T08:00:00.000Z"),
            makeEvent("ev-v2", "2026-12-02T08:00:00.000Z"),
        ], 2));
        resetCalls();
        const recovered = await manager.hydrateRemoteStore(emptyStore());
        assert.deepEqual(recovered.events.map((ev) => ev.id).sort(), ["ev-v1", "ev-v2"]);
        assert.deepEqual(calls.readRaw, [key]);
    }

    /* 静态接线：hydrate 优先取 manifest.shardKeys，写路径仍由 index 调用水合。 */
    assert.match(eventShardsSource, /manifestNormalKeys[\s\S]*?manifest\.shardKeys\.filter/);
    assert.doesNotMatch(eventShardsSource, /const manifest = this\.manifestCache \|\| await this\.readManifest\(\);\s*const \{normalKeys\} = await this\.discoverAllShardKeys/);

    console.log("event-shard incremental hydrate regression passed: manifest revisions, incremental reads, cross-window updates, fail-closed.");
    fs.rmSync(outputRoot, {recursive: true, force: true});
})().catch((error) => {
    console.error(error);
    fs.rmSync(outputRoot, {recursive: true, force: true});
    process.exitCode = 1;
});
