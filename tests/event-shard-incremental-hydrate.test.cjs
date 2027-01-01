require("./helpers/shared-lunar-resolver.cjs");
/* CI-A-03 回归：分片水合按 manifest 缓存清单 + updatedAt/seq 脏检查增量读取。
   覆盖：
   1) 启动兜底扫描后，二次水合不 listDirFiles、不重复 readRawFile，仍返回全部事件；
   2) 他端更新已有分片（manifest updatedAt/seq 变化）只回读该月份分片，跨窗口看到新事件；
   3) 他端新增月份分片只回读新增分片，旧分片继续命中缓存；
   4) 旧 manifest 无 shardRevisions 强制每次回读；损坏修订号按 SHARD-MANIFEST-CORRUPT 阻断；
   4b) 混版：旧插件回写 manifest 丢失 shardRevisions 后，新插件 hydrate 必须读到新分片事件；
   5) 写路径 flush 只读取待写月份分片；
   6) 修订号变化后分片读失败仍 SHARD-READ-FAILED fail-closed，不拿旧缓存覆盖；
   7) 双窗口交错 flush 不得回退他端新修订号，第三方 hydrate 能读到双方新事件；
   8) 启动/低频目录兜底扫描可发现 manifest 外的孤儿分片并持续水合；
   9) 已存在的 0 字节/空白 manifest 按损坏隔离阻断，不建空清单、不覆盖、其它 key 不丢。 */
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
const manifestKey = shards.SHARD_MANIFEST_STORAGE_NAME;

const item = {
    id: "item-water", name: "喝水", icon: "", kind: "binary", target: 1, unit: "杯", direction: "atLeast",
    schedule: {type: "daily"}, createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z",
    createdDate: "2026-01-01", revisions: [], archivePeriods: [],
};
const emptyStore = () => ({version: 3, profile: {name: "T", avatar: "", bio: ""}, items: [item], events: [], eventTombstones: []});
const makeEvent = (id, time) => ({
    id, itemId: item.id, localDate: time.slice(0, 10), occurredAt: time, value: 1, unit: "杯", source: "manual",
});
const shardPayload = (deviceId, shardMonth, events, seq = 1, updatedAt = `${shardMonth}-01T00:00:00.000Z`) => JSON.stringify({
    format: "siyuan-checkin-event-shard",
    version: 1,
    deviceId,
    shardMonth,
    updatedAt,
    seq,
    events,
    eventTombstones: [],
});
const manifestWith = (deviceIds, shardKeys, shardRevisions) => ({
    format: "siyuan-checkin-shard-manifest",
    version: 1,
    sharded: true,
    deviceIds,
    shardKeys,
    ...(shardRevisions ? {shardRevisions} : {}),
});

function makeHarness(initialNowMs = Date.parse("2026-12-20T12:00:00+08:00")) {
    const rawFiles = new Map();
    const jsonStore = new Map();
    let nowMs = initialNowMs;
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
        nowMs: () => nowMs,
    };
    const resetCalls = () => {
        calls.loadJson.length = 0;
        calls.readRaw.length = 0;
        calls.listDir.length = 0;
        calls.writeRaw.length = 0;
    };
    const shardReads = () => calls.readRaw.filter((key) => key !== manifestKey);
    const setNow = (value) => { nowMs = value; };
    return {rawFiles, jsonStore, calls, transport, resetCalls, shardReads, setNow};
}

(async () => {
    /* 1)-3) 多设备写入 → 启动兜底扫描后二次水合零分片读；他端改旧月/新增月仅增量回读。 */
    {
        const {rawFiles, jsonStore, calls, transport, resetCalls, shardReads} = makeHarness();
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
        assert.deepEqual([...shardReads()].sort(), [keyA, keyB].sort(), "首次水合需读取全部分片一次");
        assert.deepEqual(calls.listDir, ["events", ""], "启动首次水合做一次目录兜底扫描");
        assert.deepEqual(calls.loadJson.filter((key) => key === manifestKey), [manifestKey], "首次水合仅刷新一次 manifest");

        resetCalls();
        const second = await managerC.hydrateRemoteStore(emptyStore());
        assert.deepEqual(second.events.map((ev) => ev.id).sort(), ["ev-a-1", "ev-b-1"]);
        assert.deepEqual(shardReads(), [], "缓存命中时不得重复读取任何分片");
        assert.deepEqual(calls.listDir, [], "低频兜底窗口内不得重复目录扫描");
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
        assert.deepEqual(shardReads(), [keyB], "仅回读修订号变化的月份分片");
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
        assert.deepEqual(shardReads(), [keyBJan], "仅回读新增月份分片，旧分片全部命中缓存");
        assert.deepEqual(calls.listDir, []);
    }

    /* 4) 旧 manifest 无 shardRevisions：每次强制回读；损坏修订号 fail-closed。 */
    {
        const {rawFiles, jsonStore, calls, transport, resetCalls, shardReads} = makeHarness();
        const key = "events/dev-peer-2026-11.json";
        rawFiles.set(key, shardPayload("dev-peer", "2026-11", [makeEvent("ev-legacy", "2026-11-01T08:00:00.000Z")]));
        jsonStore.set(manifestKey, manifestWith(["dev-peer"], [key]));
        const manager = new shards.CheckinEventShardManager("dev-local", transport);
        resetCalls();
        const first = await manager.hydrateRemoteStore(emptyStore());
        assert.deepEqual(first.events.map((ev) => ev.id), ["ev-legacy"]);
        assert.deepEqual(shardReads(), [key]);
        assert.deepEqual(calls.listDir, ["events", ""]);
        resetCalls();
        const second = await manager.hydrateRemoteStore(emptyStore());
        assert.deepEqual(second.events.map((ev) => ev.id), ["ev-legacy"]);
        assert.deepEqual(shardReads(), [key], "旧 manifest 无修订号时不得命中分片缓存，必须每次回读");
        assert.deepEqual(calls.listDir, [], "非首次水合且未到低频扫描窗口，不重复目录扫描");
        assert.deepEqual(jsonStore.get(manifestKey).shardRevisions, undefined, "水合不得擅自改写 manifest");

        const corruptRevisionHarness = makeHarness();
        const corruptManifest = manifestWith(["dev-peer"], [key], {
            [key]: {updatedAt: "2026-11-01T00:00:00.000Z", seq: "not-a-number"},
        });
        corruptRevisionHarness.jsonStore.set(manifestKey, corruptManifest);
        const corruptManager = new shards.CheckinEventShardManager("dev-local", corruptRevisionHarness.transport);
        await assert.rejects(() => corruptManager.hydrateRemoteStore(emptyStore()), /SHARD-MANIFEST-CORRUPT/, "损坏 shardRevisions 必须按 manifest 损坏阻断");
        assert.deepEqual(corruptRevisionHarness.jsonStore.get(`${manifestKey}.corrupt.bak`), corruptManifest, "损坏 manifest 原样隔离备份");
    }

    /* 4b) 混版：旧 12.31 插件更新分片并回写 manifest（丢失 shardRevisions）后，新插件 hydrate 不得命中旧缓存。 */
    {
        const {rawFiles, jsonStore, transport, resetCalls, shardReads} = makeHarness();
        const key = "events/dev-peer-2026-11.json";
        rawFiles.set(key, shardPayload("dev-peer", "2026-11", [makeEvent("ev-old", "2026-11-01T08:00:00.000Z")], 1));
        jsonStore.set(manifestKey, manifestWith(["dev-peer"], [key], {
            [key]: {updatedAt: "2026-11-01T00:00:00.000Z", seq: 1},
        }));
        const manager = new shards.CheckinEventShardManager("dev-local", transport);
        const first = await manager.hydrateRemoteStore(emptyStore());
        assert.deepEqual(first.events.map((ev) => ev.id), ["ev-old"]);

        /* 旧版本插件正常化 manifest 时只保留旧字段，会自然丢掉未知的 shardRevisions。 */
        rawFiles.set(key, shardPayload("dev-peer", "2026-11", [
            makeEvent("ev-old", "2026-11-01T08:00:00.000Z"),
            makeEvent("ev-old-peer", "2026-11-02T08:00:00.000Z"),
        ], 2));
        jsonStore.set(manifestKey, manifestWith(["dev-peer"], [key]));
        resetCalls();
        const second = await manager.hydrateRemoteStore(emptyStore());
        assert.deepEqual(second.events.map((ev) => ev.id).sort(), ["ev-old", "ev-old-peer"], "旧端丢 revisions 回写后必须回读新分片事件");
        assert.deepEqual(shardReads(), [key], "无修订号必须强制回读，不能命中旧缓存");
        assert.deepEqual(jsonStore.get(manifestKey).shardRevisions, undefined, "水合不得擅自恢复旧 manifest 修订号");
    }

    /* 5) 写路径 flush 只读取待写月份，不遍历其他月份，并写回新分片修订号。 */
    {
        const {rawFiles, jsonStore, calls, transport, resetCalls, shardReads} = makeHarness();
        for (const month of ["2026-10", "2026-11", "2026-12"]) {
            rawFiles.set(shards.shardKeyFor("dev-local", month), shardPayload("dev-local", month, [makeEvent(`ev-${month}`, `${month}-01T08:59:00.000Z`)]));
        }
        const manager = new shards.CheckinEventShardManager("dev-local", transport);
        const store = model.appendEvent(emptyStore(), makeEvent("ev-new", "2026-12-20T08:00:00.000Z"));
        resetCalls();
        await manager.syncStoreEvents(store, {immediate: true});
        const touchedKey = shards.shardKeyFor("dev-local", "2026-12");
        assert.deepEqual(shardReads(), [touchedKey], "flush 只读待写月份分片");
        assert.deepEqual(calls.listDir, [], "flush 不应做目录扫描");
        const manifest = jsonStore.get(manifestKey);
        const written = JSON.parse(rawFiles.get(touchedKey));
        assert.deepEqual(manifest.shardRevisions[touchedKey], {updatedAt: written.updatedAt, seq: written.seq}, "flush 必须写回分片 updatedAt/seq 修订号");
    }

    /* 6) 修订号变更后分片读失败：不得复用旧缓存覆盖，必须 fail-closed。 */
    {
        const {rawFiles, jsonStore, transport, resetCalls, shardReads} = makeHarness();
        const key = shards.shardKeyFor("dev-local", "2026-12");
        rawFiles.set(key, shardPayload("dev-local", "2026-12", [makeEvent("ev-v1", "2026-12-01T08:00:00.000Z")], 1));
        jsonStore.set(manifestKey, manifestWith(["dev-local"], [key], {
            [key]: {updatedAt: "2026-12-01T00:00:00.000Z", seq: 1},
        }));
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
        ], 2, "2026-12-02T00:00:00.000Z"));
        resetCalls();
        const recovered = await manager.hydrateRemoteStore(emptyStore());
        assert.deepEqual(recovered.events.map((ev) => ev.id).sort(), ["ev-v1", "ev-v2"]);
        assert.deepEqual(shardReads(), [key]);
    }

    /* 7) 双窗口交错 flush：窗口 A 持有早先 manifest 快照期间，窗口 B 更新另一设备分片与 revisions；
           A 的 writeManifest 必须重读最新清单，不得回退 B 的修订号，第三方缓存能发现 B 的新事件。 */
    {
        const {rawFiles, jsonStore, transport, resetCalls, shardReads} = makeHarness();
        const keyA = shards.shardKeyFor("dev-a", "2026-11");
        const keyB = shards.shardKeyFor("dev-b", "2026-12");
        const eventB1 = makeEvent("ev-b-1", "2026-12-03T08:00:00.000Z");
        const eventB2 = makeEvent("ev-b-2", "2026-12-04T08:00:00.000Z");
        const eventA1 = makeEvent("ev-a-1", "2026-11-05T08:00:00.000Z");
        const managerB = new shards.CheckinEventShardManager("dev-b", transport);
        await managerB.syncStoreEvents(model.appendEvent(emptyStore(), eventB1), {immediate: true});
        const storeB2 = model.appendEvent(model.appendEvent(emptyStore(), eventB1), eventB2);

        const managerC = new shards.CheckinEventShardManager("dev-c", transport);
        const firstC = await managerC.hydrateRemoteStore(emptyStore());
        assert.deepEqual(firstC.events.map((ev) => ev.id), ["ev-b-1"]);
        const shardB1 = JSON.parse(rawFiles.get(keyB));
        assert.deepEqual(jsonStore.get(manifestKey).shardRevisions[keyB], {updatedAt: shardB1.updatedAt, seq: shardB1.seq});

        let interleaved = false;
        const transportA = {
            ...transport,
            writeRawFile: async (relPath, content) => {
                await transport.writeRawFile(relPath, content);
                if (!interleaved && relPath === keyA) {
                    interleaved = true;
                    await managerB.syncStoreEvents(storeB2, {reason: "normal"});
                    await managerB.flushPendingShards(storeB2, "normal");
                }
            },
        };
        const managerA = new shards.CheckinEventShardManager("dev-a", transportA);
        const storeA = model.appendEvent(emptyStore(), eventA1);
        await managerA.syncStoreEvents(storeA, {reason: "normal"});
        await managerA.flushPendingShards(storeA, "normal");
        assert.equal(interleaved, true, "交错窗口应在 A 写分片后、写 manifest 前完成 B 的 flush");

        const manifestFinal = jsonStore.get(manifestKey);
        assert.deepEqual([...manifestFinal.shardKeys].sort(), [keyA, keyB].sort(), "交错双方分片 key 都必须保留");
        const shardA = JSON.parse(rawFiles.get(keyA));
        const shardB2 = JSON.parse(rawFiles.get(keyB));
        assert.ok(shardB2.seq > shardB1.seq, "窗口 B 应在交错期间推进分片 seq");
        assert.deepEqual(manifestFinal.shardRevisions[keyB], {updatedAt: shardB2.updatedAt, seq: shardB2.seq}, "后写者不得把他端新修订号回退成旧快照值");
        assert.deepEqual(manifestFinal.shardRevisions[keyA], {updatedAt: shardA.updatedAt, seq: shardA.seq});

        resetCalls();
        const secondC = await managerC.hydrateRemoteStore(emptyStore());
        assert.deepEqual(secondC.events.map((ev) => ev.id).sort(), ["ev-a-1", "ev-b-1", "ev-b-2"], "第三方 hydrate 必须读到双方新事件");
        assert.deepEqual(shardReads().sort(), [keyA, keyB].sort(), "B 修订号未回退，缓存失配后会回读 B；新 key A 首次回读");
    }

    /* 8) 启动/低频目录兜底扫描：manifest 外的孤儿分片仍被发现并持续水合。 */
    {
        const {rawFiles, jsonStore, calls, transport, resetCalls, shardReads, setNow} = makeHarness();
        const peerKey = "events/dev-peer-2026-11.json";
        const orphanKey = "events/dev-orphan-2026-10.json";
        rawFiles.set(peerKey, shardPayload("dev-peer", "2026-11", [makeEvent("ev-peer", "2026-11-01T08:00:00.000Z")], 1));
        rawFiles.set(orphanKey, shardPayload("dev-orphan", "2026-10", [makeEvent("ev-orphan", "2026-10-01T08:00:00.000Z")], 1));
        jsonStore.set(manifestKey, manifestWith(["dev-peer"], [peerKey], {
            [peerKey]: {updatedAt: "2026-11-01T00:00:00.000Z", seq: 1},
        }));
        const manager = new shards.CheckinEventShardManager("dev-local", transport);
        resetCalls();
        const first = await manager.hydrateRemoteStore(emptyStore());
        assert.deepEqual(first.events.map((ev) => ev.id).sort(), ["ev-orphan", "ev-peer"], "启动兜底扫描必须发现 manifest 未记录的孤儿分片");
        assert.deepEqual(calls.listDir, ["events", ""]);
        resetCalls();
        const second = await manager.hydrateRemoteStore(emptyStore());
        assert.deepEqual(second.events.map((ev) => ev.id).sort(), ["ev-orphan", "ev-peer"], "未到低频扫描窗口时仍应沿用已发现孤儿分片");
        assert.deepEqual(calls.listDir, [], "低频扫描窗口内不重复 readDir");
        assert.deepEqual(shardReads(), [orphanKey], "有修订号的 peer 命中缓存；无修订号的孤儿强制回读");

        setNow(Date.parse("2026-12-20T12:00:31+08:00"));
        const orphanKey2 = "events/dev-orphan2-2026-09.json";
        rawFiles.set(orphanKey2, shardPayload("dev-orphan2", "2026-09", [makeEvent("ev-orphan-2", "2026-09-01T08:00:00.000Z")], 1));
        resetCalls();
        const third = await manager.hydrateRemoteStore(emptyStore());
        assert.ok(calls.listDir.includes("events"), "超过低频扫描间隔后应再做目录兜底扫描");
        assert.deepEqual(third.events.map((ev) => ev.id).sort(), ["ev-orphan", "ev-orphan-2", "ev-peer"]);
    }

    /* 9) 已存在 0 字节/空白 manifest：原始通道 HTTP 200 空体按损坏隔离阻断，不建空清单、不覆盖。 */
    for (const [label, emptyText] of [["zero-byte", ""], ["whitespace", "  \n\t"]]) {
        const {rawFiles, jsonStore, transport} = makeHarness();
        const peerKey = "events/dev-peer-2026-11.json";
        const peerBytes = shardPayload("dev-peer", "2026-11", [makeEvent("ev-peer", "2026-11-01T08:00:00.000Z")], 1);
        rawFiles.set(peerKey, peerBytes);
        rawFiles.set(manifestKey, emptyText);
        /* 模拟 SDK loadData 内存缓存仍留有旧合法清单（带其他设备 shardKeys），也不得覆盖它。 */
        const preservedManifest = manifestWith(["dev-peer"], [peerKey], {
            [peerKey]: {updatedAt: "2026-11-01T00:00:00.000Z", seq: 1},
        });
        jsonStore.set(manifestKey, preservedManifest);
        const manager = new shards.CheckinEventShardManager("dev-local", transport);
        const store = model.appendEvent(emptyStore(), makeEvent("ev-new", "2026-12-20T08:00:00.000Z"));
        await assert.rejects(
            () => manager.syncStoreEvents(store, {immediate: true}),
            /SHARD-MANIFEST-CORRUPT/,
            `${label}: 已存在空/空白 manifest 必须按损坏阻断而非缺失`,
        );
        assert.equal(rawFiles.get(manifestKey), emptyText, `${label}: 原 manifest 字节不得被空清单覆盖`);
        assert.deepEqual(jsonStore.get(manifestKey), preservedManifest, `${label}: 其它设备 shardKeys/revisions 不得被清掉`);
        assert.equal(rawFiles.get(peerKey), peerBytes, `${label}: 其它设备分片不得被改写`);
        assert.equal(rawFiles.get(`${manifestKey}.corrupt.bak`), emptyText, `${label}: 损坏证据原始备份必须保留`);
        assert.equal(jsonStore.get(`${manifestKey}.corrupt.bak`), emptyText, `${label}: 兼容备份通道必须保留损坏证据`);
        assert.equal(rawFiles.has(shards.shardKeyFor("dev-local", "2026-12")), false, `${label}: 阻断时不得写入本机分片`);
    }

    /* 静态接线：hydrate 优先取 manifest.shardKeys；旧 manifest 无修订号不得判 fresh；writeManifest 重读最新清单。 */
    assert.match(eventShardsSource, /manifestNormalKeys[\s\S]*?manifest\.shardKeys\.filter/);
    assert.doesNotMatch(eventShardsSource, /const manifest = this\.manifestCache \|\| await this\.readManifest\(\);\s*const \{normalKeys\} = await this\.discoverAllShardKeys/);
    assert.match(eventShardsSource, /manifestRevision !== undefined\s*&& manifestRevision\.updatedAt === cachedRevision\.updatedAt/);
    assert.match(eventShardsSource, /const latest = await this\.readManifest\(\);\s*const removeKeys = new Set/);
    assert.match(eventShardsSource, /this\.transport\.readRawFile\(SHARD_MANIFEST_STORAGE_NAME\)/);

    console.log("event-shard incremental hydrate regression passed: manifest revisions, incremental reads, mixed-version, concurrent flush, orphan fallback, empty-manifest corrupt.");
    fs.rmSync(outputRoot, {recursive: true, force: true});
})().catch((error) => {
    console.error(error);
    fs.rmSync(outputRoot, {recursive: true, force: true});
    process.exitCode = 1;
});
