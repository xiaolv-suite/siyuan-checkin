require("./helpers/shared-lunar-resolver.cjs");
/* CI-A-01 回归：事件分片读取必须三态化（存在 / 不存在 / 读失败）。
   覆盖：
   1) classifyRawFileResponse：404/HTTP 错误/内核 code 404/内核错误码/正常文本；
   2) readRawFile 返回 HTTP 错误或抛异常 → pending 保留、旧分片字节不变、不产生覆盖写；恢复后可成功补落盘；
   3) 真正缺失（missing）→ 正常创建分片并合并；
   4) 损坏 JSON → 隔离备份（原文件字节保留、不覆盖），pending 保留；
   5) hydrate / dualRead / manifest 读失败不当不存在，不写覆盖。 */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const ts = require("typescript");

const root = path.resolve(__dirname, "..");
const sourceRoot = path.join(root, "src");
const outputRoot = fs.mkdtempSync(path.join(os.tmpdir(), "siyuan-checkin-shard-read-"));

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
const indexSource = fs.readFileSync(path.join(sourceRoot, "index.ts"), "utf8");

const item = {
    id: "item-water", name: "喝水", icon: "", kind: "binary", target: 1, unit: "杯", direction: "atLeast",
    schedule: {type: "daily"}, createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z",
    createdDate: "2026-01-01", revisions: [], archivePeriods: [],
};
const emptyStore = () => ({version: 3, profile: {name: "T", avatar: "", bio: ""}, items: [item], events: [], eventTombstones: []});
const makeEvent = (id, time = "2026-12-02T08:00:00.000Z") => ({
    id, itemId: item.id, localDate: "2026-12-02", occurredAt: time, value: 1, unit: "杯", source: "manual",
});
const shardPayload = (events) => JSON.stringify({
    format: "siyuan-checkin-event-shard",
    version: 1,
    deviceId: "dev-local",
    shardMonth: "2026-12",
    updatedAt: "2026-12-01T00:00:00.000Z",
    seq: 3,
    events,
    eventTombstones: [],
});

function makeHarness() {
    const rawFiles = new Map();
    const jsonStore = new Map();
    const writes = [];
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
        writeRawFile: async (relPath, content) => {
            writes.push(relPath);
            rawFiles.set(relPath, content);
        },
        removeRawFile: async (relPath) => { rawFiles.delete(relPath); },
        setTimer: () => 1,
        clearTimer: () => undefined,
        nowMs: () => Date.parse("2026-12-02T12:00:00+08:00"),
    };
    return {rawFiles, jsonStore, writes, transport};
}

(async () => {
    /* 1) 响应三态分类：404/HTTP 错误/内核 code 404/非 404 错误码/正常；生产 transport 必须走该分类。 */
    {
        assert.deepEqual(shards.classifyRawFileResponse(404, ""), {status: "missing"});
        assert.equal(shards.classifyRawFileResponse(500, "oops").status, "error");
        assert.deepEqual(shards.classifyRawFileResponse(200, '{"code":404,"msg":"file not found"}'), {status: "missing"});
        assert.equal(shards.classifyRawFileResponse(200, '{"code":-1,"msg":"boom"}').status, "error");
        const valid = shardPayload([]);
        assert.deepEqual(shards.classifyRawFileResponse(200, valid), {status: "ok", text: valid});
        assert.match(indexSource, /classifyRawFileResponse\(res\.status, text\)/, "index.ts raw file transport must classify three states");
        assert.ok(!indexSource.includes("if (!res.ok || res.status === 404) return null;"), "index.ts must not collapse all failures into null");
    }

    /* 2) HTTP 错误 → pending 保留、旧分片字节不变、不覆盖；恢复后补落盘。 */
    {
        const {rawFiles, jsonStore, writes, transport} = makeHarness();
        const key = shards.shardKeyFor("dev-local", "2026-12");
        const oldBytes = shardPayload([makeEvent("ev-old", "2026-12-01T08:00:00.000Z")]);
        rawFiles.set(key, oldBytes);
        let failKey = key;
        const realRead = transport.readRawFile;
        transport.readRawFile = async (relPath) => {
            if (relPath === failKey) return {status: "error", reason: "http-500"};
            return realRead(relPath);
        };
        const manager = new shards.CheckinEventShardManager("dev-local", transport);
        const store = model.appendEvent(emptyStore(), makeEvent("ev-new"));
        await assert.rejects(
            () => manager.syncStoreEvents(store, {immediate: true}),
            /SHARD-READ-FAILED/,
            "read failure must reject flush instead of overwriting the shard",
        );
        assert.equal(rawFiles.get(key), oldBytes, "old shard bytes must remain untouched on read failure");
        assert.deepEqual(writes, [], "read failure must not write any shard");
        assert.equal(jsonStore.has(shards.SHARD_MANIFEST_STORAGE_NAME), false, "read failure must not write a manifest");

        failKey = "";
        await manager.flushPendingShards(store, "normal");
        const healed = JSON.parse(rawFiles.get(key));
        assert.deepEqual(healed.events.map((ev) => ev.id).sort(), ["ev-new", "ev-old"], "pending events must survive and merge after retry");
        assert.ok(jsonStore.get(shards.SHARD_MANIFEST_STORAGE_NAME).shardKeys.includes(key));
    }

    /* 2b) 读抛异常同样是读失败（不是 404）。 */
    {
        const {rawFiles, transport} = makeHarness();
        const key = shards.shardKeyFor("dev-local", "2026-12");
        const oldBytes = shardPayload([makeEvent("ev-old", "2026-12-01T08:00:00.000Z")]);
        rawFiles.set(key, oldBytes);
        const realRead = transport.readRawFile;
        transport.readRawFile = async (relPath) => {
            if (relPath === key) throw new Error("network down");
            return realRead(relPath);
        };
        const manager = new shards.CheckinEventShardManager("dev-local", transport);
        const store = model.appendEvent(emptyStore(), makeEvent("ev-new"));
        await assert.rejects(() => manager.syncStoreEvents(store, {immediate: true}), /SHARD-READ-FAILED/);
        assert.equal(rawFiles.get(key), oldBytes, "thrown read error must preserve old bytes");
    }

    /* 3) 真正缺失 → 正常创建并合并；显式 missing 与旧 null 桩都识别为 missing。 */
    {
        const {rawFiles, jsonStore, transport} = makeHarness();
        const manager = new shards.CheckinEventShardManager("dev-local", transport);
        const store = model.appendEvent(emptyStore(), makeEvent("ev-new"));
        await manager.syncStoreEvents(store, {immediate: true});
        const key = shards.shardKeyFor("dev-local", "2026-12");
        assert.ok(rawFiles.has(key), "missing shard must be created normally");
        assert.deepEqual(JSON.parse(rawFiles.get(key)).events.map((ev) => ev.id), ["ev-new"]);
        assert.ok(jsonStore.get(shards.SHARD_MANIFEST_STORAGE_NAME).shardKeys.includes(key));

        /* 宿主流 loadData 对不存在文件返回 ""：同样按缺失处理，不得判成损坏分片/清单。 */
        const emptyStringHost = makeHarness();
        emptyStringHost.transport.readRawFile = undefined;
        emptyStringHost.transport.loadJson = async (key) => emptyStringHost.jsonStore.has(key)
            ? structuredClone(emptyStringHost.jsonStore.get(key))
            : "";
        const emptyStringManager = new shards.CheckinEventShardManager("dev-local", emptyStringHost.transport);
        await emptyStringManager.syncStoreEvents(store, {immediate: true});
        assert.ok(emptyStringHost.rawFiles.has(key), 'loadData "" for missing files must behave as missing and create shard');
        assert.ok(emptyStringHost.jsonStore.get(shards.SHARD_MANIFEST_STORAGE_NAME).shardKeys.includes(key), 'loadData "" missing manifest must create empty manifest');

        const legacy = makeHarness();
        legacy.transport.readRawFile = async (relPath) => legacy.rawFiles.get(relPath) ?? null;
        const legacyManager = new shards.CheckinEventShardManager("dev-local", legacy.transport);
        await legacyManager.syncStoreEvents(store, {immediate: true});
        assert.ok(legacy.rawFiles.has(key), "legacy null readRawFile mock must still mean missing");
    }

    /* 4) 损坏 JSON → 隔离备份、原字节留存且不覆盖；pending 保留，修复/移除后可补落盘。 */
    {
        const {rawFiles, jsonStore, transport} = makeHarness();
        const key = shards.shardKeyFor("dev-local", "2026-12");
        const corruptBytes = "{corrupted-json-must-not-be-overwritten";
        rawFiles.set(key, corruptBytes);
        const manager = new shards.CheckinEventShardManager("dev-local", transport);
        const store = model.appendEvent(emptyStore(), makeEvent("ev-new"));
        await assert.rejects(() => manager.syncStoreEvents(store, {immediate: true}), /SHARD-CORRUPT/);
        assert.equal(rawFiles.get(key), corruptBytes, "corrupt shard original bytes must not be overwritten");
        const backupKey = `${key.replace(/\.json$/, "")}.corrupt.bak`;
        assert.equal(rawFiles.get(backupKey), corruptBytes, "corrupt shard must be isolated into a backup with original bytes");
        assert.equal(jsonStore.has(shards.SHARD_MANIFEST_STORAGE_NAME), false, "corrupt read must not write manifest");

        rawFiles.delete(key);
        await manager.flushPendingShards(store, "normal");
        assert.deepEqual(JSON.parse(rawFiles.get(key)).events.map((ev) => ev.id), ["ev-new"], "pending must land after corrupt file is cleared");
        assert.equal(rawFiles.get(backupKey), corruptBytes, "quarantine backup must remain intact");
    }

    /* 5) hydrate / dualRead 读失败不当不存在；manifest 读失败不覆盖清单。 */
    {
        const {rawFiles, jsonStore, transport} = makeHarness();
        const key = shards.shardKeyFor("dev-local", "2026-12");
        rawFiles.set(key, shardPayload([makeEvent("ev-old", "2026-12-01T08:00:00.000Z")]));
        let failRead = true;
        const realRead = transport.readRawFile;
        transport.readRawFile = async (relPath) => {
            if (failRead && relPath === key) return {status: "error", reason: "http-503"};
            return realRead(relPath);
        };
        const manager = new shards.CheckinEventShardManager("dev-local", transport);
        await assert.rejects(
            () => manager.hydrateRemoteStore(emptyStore()),
            /SHARD-READ-FAILED/,
            "hydrate must reject on shard read failure instead of treating it as missing",
        );
        failRead = false;
        const hydrated = await manager.hydrateRemoteStore(emptyStore());
        assert.deepEqual(hydrated.events.map((ev) => ev.id), ["ev-old"]);

        const manifest = {format: "siyuan-checkin-shard-manifest", version: 1, sharded: true, deviceIds: ["dev-other"], shardKeys: ["events/dev-other-2026-11.json"]};
        jsonStore.set(shards.SHARD_MANIFEST_STORAGE_NAME, manifest);
        const beforeManifestFailBytes = rawFiles.get(key);
        const realLoad = transport.loadJson;
        transport.loadJson = async (k) => {
            if (k === shards.SHARD_MANIFEST_STORAGE_NAME) throw new Error("manifest read exploded");
            return realLoad(k);
        };
        const manifestManager = new shards.CheckinEventShardManager("dev-local", transport);
        const store = model.appendEvent(emptyStore(), makeEvent("ev-new"));
        await assert.rejects(
            () => manifestManager.syncStoreEvents(store, {immediate: true}),
            /SHARD-MANIFEST-READ-FAILED/,
            "manifest read failure must abort flush",
        );
        assert.deepEqual(jsonStore.get(shards.SHARD_MANIFEST_STORAGE_NAME), manifest, "manifest must not be overwritten on read failure");
        assert.equal(rawFiles.get(key), beforeManifestFailBytes, "no shard should be written when manifest read fails");
    }

    /* 6) dualReadAndMigrate / 冲突副本自愈遇到读失败：不剥离 legacy、不消费冲突副本、不写覆盖。 */
    {
        const {rawFiles, jsonStore, transport} = makeHarness();
        const key = shards.shardKeyFor("dev-local", "2026-12");
        const oldBytes = shardPayload([makeEvent("ev-old", "2026-12-01T08:00:00.000Z")]);
        rawFiles.set(key, oldBytes);
        let failRead = true;
        const realRead = transport.readRawFile;
        transport.readRawFile = async (relPath) => {
            if (failRead && relPath === key) return {status: "error", reason: "http-502"};
            return realRead(relPath);
        };
        const manager = new shards.CheckinEventShardManager("dev-local", transport);
        const legacyStore = emptyStore();
        legacyStore.events = [makeEvent("ev-legacy", "2026-11-30T08:00:00.000Z")];
        await assert.rejects(
            () => manager.dualReadAndMigrate(legacyStore),
            /SHARD-READ-FAILED/,
            "dualRead must abort on shard read failure rather than stripping legacy",
        );
        assert.equal(rawFiles.get(key), oldBytes, "dualRead read failure must not overwrite the shard");
        assert.equal(jsonStore.has(shards.SHARD_MIGRATION_BAK_STORAGE_NAME), false, "aborted dualRead must not write migration backup/manifest");
        failRead = false;

        const conflictKey = "events/dev-other-2026-12 (冲突副本 2026-12-01).json";
        const conflictBytes = JSON.stringify({
            format: "siyuan-checkin-event-shard", version: 1, deviceId: "dev-other", shardMonth: "2026-12",
            updatedAt: "2026-12-01T11:00:00.000Z", seq: 2,
            events: [makeEvent("ev-conflict", "2026-12-01T11:00:00.000Z")], eventTombstones: [],
        });
        rawFiles.set(conflictKey, conflictBytes);
        const conflictManager = new shards.CheckinEventShardManager("dev-local", {
            ...transport,
            readRawFile: async (relPath) => {
                if (relPath === conflictKey) return {status: "error", reason: "http-500"};
                return realRead(relPath);
            },
        });
        const healRes = await conflictManager.scanAndHealConflictCopies();
        assert.equal(healRes.conflictCopiesConsumed, 0, "unreadable conflict copy must not be consumed");
        assert.equal(rawFiles.get(conflictKey), conflictBytes, "unreadable conflict copy must stay intact");
        assert.equal(rawFiles.has(shards.shardKeyFor("dev-local", "2026-12")), true);
    }

    /* 7) manifest 非法结构/未来版本/类型错误：不得当空清单覆盖；损坏证据备份；恢复后保留他设备 key。 */
    {
        const badManifests = [
            ["missing-format", {foo: 1, shardKeys: ["events/dev-other-2026-11.json"]}],
            ["future-version", {format: "siyuan-checkin-shard-manifest", version: 2, sharded: true, deviceIds: ["dev-other"], shardKeys: ["events/dev-other-2026-11.json"]}],
            ["wrong-types", {format: "siyuan-checkin-shard-manifest", version: 1, sharded: true, deviceIds: "oops", shardKeys: "events/dev-other-2026-11.json"}],
            ["array", ["events/dev-other-2026-11.json"]],
            ["string", "not-a-manifest"],
            ["number", 42],
            ["null-key-list", {format: "siyuan-checkin-shard-manifest", version: 1, sharded: true, deviceIds: null, shardKeys: []}],
        ];
        for (const [name, bad] of badManifests) {
            const {rawFiles, jsonStore, writes, transport} = makeHarness();
            const key = shards.shardKeyFor("dev-local", "2026-12");
            jsonStore.set(shards.SHARD_MANIFEST_STORAGE_NAME, structuredClone(bad));
            const manager = new shards.CheckinEventShardManager("dev-local", transport);
            const store = model.appendEvent(emptyStore(), makeEvent("ev-new"));
            await assert.rejects(
                () => manager.syncStoreEvents(store, {immediate: true}),
                /SHARD-MANIFEST-CORRUPT/,
                `${name}: corrupt manifest must abort flush`,
            );
            assert.deepEqual(jsonStore.get(shards.SHARD_MANIFEST_STORAGE_NAME), bad, `${name}: corrupt manifest must not be overwritten`);
            assert.equal(rawFiles.has(key), false, `${name}: no shard may be written`);
            assert.equal(writes.length, 0, `${name}: no raw writes allowed`);
            assert.deepEqual(jsonStore.get(`${shards.SHARD_MANIFEST_STORAGE_NAME}.corrupt.bak`), bad, `${name}: corrupt manifest evidence must be backed up`);
        }

        /* 真正缺失（null）→ 正常产生空清单并写回本机 key。 */
        const missing = makeHarness();
        missing.jsonStore.set(shards.SHARD_MANIFEST_STORAGE_NAME, null);
        const missingManager = new shards.CheckinEventShardManager("dev-local", missing.transport);
        const missingStore = model.appendEvent(emptyStore(), makeEvent("ev-new"));
        await missingManager.syncStoreEvents(missingStore, {immediate: true});
        const created = missing.jsonStore.get(shards.SHARD_MANIFEST_STORAGE_NAME);
        assert.equal(created.format, "siyuan-checkin-shard-manifest");
        assert.equal(created.version, 1);
        assert.equal(created.sharded, true);
        assert.deepEqual(created.deviceIds, ["dev-local"]);
        assert.ok(created.shardKeys.includes(shards.shardKeyFor("dev-local", "2026-12")), "true missing manifest must create empty manifest + own key");

        /* 损坏阻断后恢复合法 manifest：pending 补落盘且保留 other-device key/deviceId。 */
        const recovered = makeHarness();
        const key = shards.shardKeyFor("dev-local", "2026-12");
        const otherKey = "events/dev-other-2026-11.json";
        recovered.jsonStore.set(shards.SHARD_MANIFEST_STORAGE_NAME, {
            format: "siyuan-checkin-shard-manifest", version: 1, sharded: true,
            deviceIds: "oops", shardKeys: "events/dev-other-2026-11.json",
        });
        const recoveredManager = new shards.CheckinEventShardManager("dev-local", recovered.transport);
        const recoveredStore = model.appendEvent(emptyStore(), makeEvent("ev-new"));
        await assert.rejects(() => recoveredManager.syncStoreEvents(recoveredStore, {immediate: true}), /SHARD-MANIFEST-CORRUPT/);
        recovered.jsonStore.set(shards.SHARD_MANIFEST_STORAGE_NAME, {
            format: "siyuan-checkin-shard-manifest", version: 1, sharded: true,
            deviceIds: ["dev-other"], shardKeys: [otherKey],
        });
        await recoveredManager.flushPendingShards(recoveredStore, "normal");
        const healedManifest = recovered.jsonStore.get(shards.SHARD_MANIFEST_STORAGE_NAME);
        assert.deepEqual([...healedManifest.shardKeys].sort(), [otherKey, key].sort(), "recovered flush must keep other-device shardKeys");
        assert.deepEqual([...healedManifest.deviceIds].sort(), ["dev-local", "dev-other"].sort(), "recovered flush must keep other-device ids");
        assert.ok(recovered.rawFiles.has(key), "pending event must land after manifest recovery");
    }

    console.log("event-shard read failure regression passed: three-state reads, pending retention, corrupt quarantine, hydrate/manifest fail-closed.");
    fs.rmSync(outputRoot, {recursive: true, force: true});
})().catch((error) => {
    console.error(error);
    fs.rmSync(outputRoot, {recursive: true, force: true});
    process.exitCode = 1;
});
