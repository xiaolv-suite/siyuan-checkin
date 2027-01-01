/**
 * T-W2-12：小驴打卡非 L0 loadData/saveData 汇聚点接入 lvSyncSafePersist 单测。
 * 覆盖：同步中不写盘 / sync-end 2500ms 合并只写一次 / 同内容 0 写盘 / dispose 后不写。
 */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");
const { mock } = require("node:test");

const root = path.join(__dirname, "..");

const compiledCache = new Map();
function loadTs(filename) {
    const fullPath = path.resolve(filename);
    if (compiledCache.has(fullPath)) return compiledCache.get(fullPath).exports;
    const loaded = { exports: {} };
    compiledCache.set(fullPath, loaded);
    const compiled = ts.transpileModule(fs.readFileSync(fullPath, "utf8"), {
        compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
    }).outputText;
    const localRequire = (name) => {
        if (name.startsWith(".")) {
            const resolvedTs = path.resolve(path.dirname(fullPath), name.endsWith(".ts") ? name : `${name}.ts`);
            return loadTs(resolvedTs);
        }
        return require(name);
    };
    new Function("require", "module", "exports", compiled)(localRequire, loaded, loaded.exports);
    return loaded.exports;
}

const { SyncSafeStorageHub } = loadTs(path.join(root, "src", "storage", "sync-safe-hub.ts"));
const { lvSyncSafePersist } = loadTs(path.join(root, "src", "render", "core", "lv-sync-safe-persist.ts"));
assert.equal(typeof lvSyncSafePersist, "function", "lv-kit 投影原语必须可用");
assert.equal(typeof SyncSafeStorageHub, "function", "SyncSafeStorageHub 必须导出");

function makeEventBus() {
    const listeners = new Map();
    return {
        on(type, fn) {
            if (!listeners.has(type)) listeners.set(type, []);
            listeners.get(type).push(fn);
        },
        off(type, fn) {
            const list = listeners.get(type) || [];
            const i = list.indexOf(fn);
            if (i >= 0) list.splice(i, 1);
        },
        emit(type) {
            for (const fn of (listeners.get(type) || []).slice()) fn({ type });
        },
        count(type) {
            return (listeners.get(type) || []).length;
        },
    };
}

const flushMicrotasks = async () => {
    await new Promise((resolve) => setImmediate(resolve));
};

test("T-W2-12 checkin hub：同步中不写盘，sync-end 2500ms 合并只写一次（最新值）", async () => {
    mock.timers.enable({ apis: ["setTimeout"] });
    try {
        const bus = makeEventBus();
        const writes = [];
        const hub = new SyncSafeStorageHub(async (key, value) => { writes.push({ key, value }); }, bus);
        assert.equal(bus.count("sync-start"), 1);
        assert.equal(bus.count("sync-end"), 1);

        bus.emit("sync-start");
        assert.equal(hub.isSyncing(), true);
        const d1 = await hub.save("checkin-store", { step: 1 });
        const d2 = await hub.save("checkin-store", { step: 2 });
        assert.equal(d1.wrote, false);
        assert.equal(d1.deferredBySync, true);
        assert.equal(d2.wrote, false);
        assert.equal(d2.deferredBySync, true);
        assert.equal(writes.length, 0);
        assert.equal(hub.hasPending(), true);

        // 同步开始后新建的 key 也必须继承同步暂存态
        const later = await hub.save("checkin-occasions-store", { late: true });
        assert.equal(later.wrote, false);
        assert.equal(later.deferredBySync, true);
        assert.equal(writes.length, 0);

        bus.emit("sync-end");
        bus.emit("sync-end"); // 重复事件不叠加定时器
        mock.timers.tick(2499);
        await flushMicrotasks();
        assert.equal(writes.length, 0);
        mock.timers.tick(1);
        await flushMicrotasks();
        await flushMicrotasks();
        assert.equal(writes.length, 2);
        assert.deepEqual(writes.find((w) => w.key === "checkin-store").value, { step: 2 });
        assert.deepEqual(writes.find((w) => w.key === "checkin-occasions-store").value, { late: true });
        assert.equal(hub.hasPending(), false);
        hub.dispose();
    } finally {
        mock.timers.reset();
    }
});

test("T-W2-12 checkin hub：同内容 0 写盘（markPersisted 基线 + 写后同内容）", async () => {
    const bus = makeEventBus();
    const writes = [];
    const hub = new SyncSafeStorageHub(async (key, value) => { writes.push({ key, value }); }, bus);
    hub.markPersisted("checkin-store", { b: [2, 3], a: 1 });

    const r0 = await hub.save("checkin-store", { a: 1, b: [2, 3] });
    assert.equal(r0.wrote, false);
    assert.equal(r0.skippedSameHash, true);
    assert.equal(r0.reason, "same-hash");
    assert.equal(writes.length, 0);

    const r1 = await hub.save("checkin-store", { a: 2 });
    assert.equal(r1.wrote, true);
    assert.equal(writes.length, 1);

    const r2 = await hub.save("checkin-store", { a: 2 });
    assert.equal(r2.wrote, false);
    assert.equal(r2.skippedSameHash, true);
    assert.equal(writes.length, 1);
    hub.dispose();
});

test("T-W2-12 checkin hub：dispose 清理监听/定时器且之后绝不写盘", async () => {
    mock.timers.enable({ apis: ["setTimeout"] });
    try {
        const bus = makeEventBus();
        const writes = [];
        const hub = new SyncSafeStorageHub(async (key, value) => { writes.push({ key, value }); }, bus);
        await hub.save("checkin-store", { n: 1 });
        assert.equal(writes.length, 1);

        bus.emit("sync-start");
        await hub.save("checkin-store", { n: 2 });
        bus.emit("sync-end");
        hub.dispose();
        assert.equal(bus.count("sync-start"), 0);
        assert.equal(bus.count("sync-end"), 0);
        mock.timers.tick(5000);
        await flushMicrotasks();
        assert.equal(writes.length, 1);

        const after = await hub.save("checkin-store", { n: 3 });
        assert.equal(after.wrote, false);
        assert.equal(after.reason, "disposed");
        assert.equal(writes.length, 1);
        // dispose 后的 sync 事件不再影响状态
        bus.emit("sync-start");
        assert.equal(hub.isSyncing(), false);
    } finally {
        mock.timers.reset();
    }
});

test("B1 卸载回归：sync-start 期间保存后立即 disposeAsync/dispose({flush:true}) 先冲刷不丢数据", async () => {
    const bus = makeEventBus();
    const writes = [];
    const hub = new SyncSafeStorageHub(async (key, value) => { writes.push({ key, value }); }, bus);
    bus.emit("sync-start");
    const pending = await hub.save("checkin-store", { n: 41 });
    assert.equal(pending.deferredBySync, true);
    assert.equal(writes.length, 0);

    await hub.disposeAsync();
    assert.equal(writes.length, 1, "卸载前必须冲刷 syncing 期间暂存的写入");
    assert.equal(writes[0].key, "checkin-store");
    assert.deepEqual(writes[0].value, { n: 41 });
    assert.equal(bus.count("sync-start"), 0);
    assert.equal(bus.count("sync-end"), 0);
    const after = await hub.save("checkin-store", { n: 42 });
    assert.equal(after.reason, "disposed");
    assert.equal(writes.length, 1);

    // dispose({flush:true}) 等价 disposeAsync
    const bus2 = makeEventBus();
    const writes2 = [];
    const hub2 = new SyncSafeStorageHub(async (key, value) => { writes2.push({ key, value }); }, bus2);
    bus2.emit("sync-start");
    await hub2.save("checkin-occasions-store", { late: 1 });
    await hub2.dispose({ flush: true });
    assert.equal(writes2.length, 1);
    assert.deepEqual(writes2[0].value, { late: 1 });
});

test("T-W2-12 checkin 生产接线：loadData 登记基线、saveData 汇聚 hub、removeData forget、onunload dispose", () => {
    const indexSource = fs.readFileSync(path.join(root, "src", "index.ts"), "utf8");
    assert.match(indexSource, /import \{SyncSafeStorageHub, type SyncSafeEventBusLike\} from "\.\/storage\/sync-safe-hub";/);
    assert.match(indexSource, /new SyncSafeStorageHub\(\s*\(key, value\) => super\.saveData\(key, value\),\s*this\.eventBus as unknown as SyncSafeEventBusLike \| undefined,?\s*\)/);
    assert.match(indexSource, /async loadData\(storageName: string\): Promise<any> \{[\s\S]*?const loaded = await super\.loadData\(storageName\);[\s\S]*?this\.syncSafeStorageHub\.markPersisted\(storageName, loaded\);[\s\S]*?return loaded;/);
    assert.match(indexSource, /async saveData\(storageName: string, content: any\): Promise<any> \{[\s\S]*?await this\.syncSafeStorageHub\.save\(storageName, content\);/);
    assert.match(indexSource, /async removeData\(storageName: string\): Promise<any> \{[\s\S]*?this\.syncSafeStorageHub\.forget\(storageName\);/);
    assert.match(
        indexSource,
        /const syncSafeHub = this\.syncSafeStorageHubInstance;[\s\S]*?this\.syncSafeStorageHubInstance = undefined;[\s\S]*?await waitWithinDeadline\(syncSafeHub\.disposeAsync\(\)\.catch\(\(\) => undefined\), deadline\);/,
        "onunload 必须先在拆除预算内冲刷 sync-safe hub 暂存再释放",
    );
});
