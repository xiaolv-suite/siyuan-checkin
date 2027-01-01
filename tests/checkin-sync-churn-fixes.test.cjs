require("./helpers/shared-lunar-resolver.cjs");
/* Sync churn fixes for 小驴打卡 (topic#132 / topic#133 §2.4):
   1. checkin-store-backup: skip identical snapshots, throttle ordinary restore points,
      force restore points for destructive operations, and slim the production history to 1 snapshot.
   2. checkin-bypass-pending: skip saveData when payload is empty/unchanged, still write pending and clear transitions.
   All production code is transpiled from src/ (no dist build required). */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const ts = require("typescript");

const root = path.resolve(__dirname, "..");
const outDir = fs.mkdtempSync(path.join(os.tmpdir(), "lc-sync-churn-"));

function transpile(rel) {
    const src = fs.readFileSync(path.join(root, rel), "utf8");
    const dest = path.join(outDir, rel.replace(/\.ts$/, ".js"));
    fs.mkdirSync(path.dirname(dest), {recursive: true});
    fs.writeFileSync(dest, ts.transpileModule(src, {
        compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020},
    }).outputText);
    return dest;
}

let model;
function makeItem(index) {
    return {
        id: `item-${index}`, name: `习惯 ${index}`, icon: "🏃", kind: "binary", target: 1, unit: "次",
        schedule: {type: "daily"}, createdDate: "2026-12-01", createdAt: "2026-12-01T00:00:00.000Z",
        updatedAt: "2026-12-01T00:00:00.000Z", revisions: [], archivePeriods: [], archived: false,
        group: "健康", priority: "medium", sortOrder: index, timeSlot: "any",
    };
}
function makeStore(eventId) {
    return model.normalizeStore({
        version: 3,
        profile: {name: "tester", avatar: "", bio: ""},
        items: [makeItem(1)],
        events: eventId ? [{
            id: eventId, itemId: "item-1", occurredAt: "2026-12-17T08:00:00.000Z", localDate: "2026-12-17",
            value: 1, unit: "次", kind: "checkin", source: "manual",
        }] : [],
        eventTombstones: [], itemTombstones: [],
    });
}

try {
    for (const rel of ["src/date-keys.ts", "src/record-step.ts", "src/quota.ts", "src/rules.ts"]) transpile(rel);
    model = require(transpile("src/model.ts"));
    const indexSource = require("./helpers/plugin-source.cjs")();

    /* ------------------------------------------------------------------ */
    /* 1. Restore point planning (model)                                   */
    /* ------------------------------------------------------------------ */
    assert.equal(model.STORE_SNAPSHOT_HISTORY_WRITE_LIMIT, 1, "production backup history must be slimmed to one restore point");
    assert.equal(model.STORE_SNAPSHOT_HISTORY_MIN_INTERVAL_MS, 10 * 60 * 1000, "ordinary restore points must be throttled by a 10 minute floor");
    assert.equal(typeof model.planStoreSnapshotHistoryAppend, "function", "model must expose the restore-point planning helper");

    const storeA = makeStore();
    const storeB = makeStore("evt-b");
    const t0 = "2026-12-17T08:00:00.000Z";
    const t1 = "2026-12-17T08:01:00.000Z";
    const t11 = "2026-12-17T08:11:00.000Z";

    // First ever restore point is always appended.
    const first = model.planStoreSnapshotHistoryAppend(undefined, model.createStoreSnapshotEnvelope(storeA, t0), {
        limit: model.STORE_SNAPSHOT_HISTORY_WRITE_LIMIT,
        minIntervalMs: model.STORE_SNAPSHOT_HISTORY_MIN_INTERVAL_MS,
    });
    assert.equal(first.changed, true, "the first restore point must be written");
    assert.equal(first.reason, "appended");
    assert.equal(first.history.snapshots.length, 1, "the slimmed history keeps exactly one snapshot");
    assert.equal(model.areNormalizedStoresEqual(model.readStoreSnapshotHistory(first.history)[0].store, storeA), true);

    // Same content (even within the throttle window and even when forced) must not rewrite the file.
    const same = model.planStoreSnapshotHistoryAppend(first.history, model.createStoreSnapshotEnvelope(makeStore(), t0), {
        limit: model.STORE_SNAPSHOT_HISTORY_WRITE_LIMIT,
        minIntervalMs: model.STORE_SNAPSHOT_HISTORY_MIN_INTERVAL_MS,
        force: true,
    });
    assert.equal(same.changed, false, "an identical store must skip the backup write");
    assert.equal(same.reason, "unchanged");
    assert.equal(JSON.stringify(same.history), JSON.stringify(first.history), "skipping an unchanged store leaves the history untouched");

    // Ordinary change inside the interval is throttled.
    const throttled = model.planStoreSnapshotHistoryAppend(first.history, model.createStoreSnapshotEnvelope(storeB, t1), {
        limit: model.STORE_SNAPSHOT_HISTORY_WRITE_LIMIT,
        minIntervalMs: model.STORE_SNAPSHOT_HISTORY_MIN_INTERVAL_MS,
    });
    assert.equal(throttled.changed, false, "an ordinary change within the throttle interval must not add a restore point");
    assert.equal(throttled.reason, "throttled");

    // Destructive/explicit force bypasses the throttle and keeps only the latest snapshot.
    const forced = model.planStoreSnapshotHistoryAppend(first.history, model.createStoreSnapshotEnvelope(storeB, t1), {
        limit: model.STORE_SNAPSHOT_HISTORY_WRITE_LIMIT,
        minIntervalMs: model.STORE_SNAPSHOT_HISTORY_MIN_INTERVAL_MS,
        force: true,
    });
    assert.equal(forced.changed, true, "forced restore points bypass the throttle");
    assert.equal(forced.reason, "appended");
    assert.equal(forced.history.snapshots.length, 1, "limit=1 keeps only the latest restore point");
    assert.equal(forced.history.snapshots[0].capturedAt, new Date(t1).toISOString());

    // After the interval an ordinary change is appended again and still restorable.
    const later = model.planStoreSnapshotHistoryAppend(forced.history, model.createStoreSnapshotEnvelope(storeA, t11), {
        limit: model.STORE_SNAPSHOT_HISTORY_WRITE_LIMIT,
        minIntervalMs: model.STORE_SNAPSHOT_HISTORY_MIN_INTERVAL_MS,
    });
    assert.equal(later.changed, true, "ordinary changes after the interval create a new restore point");
    assert.equal(later.reason, "appended");
    assert.equal(later.history.snapshots.length, 1, "limit=1 stays bounded after later appends");

    // Restore semantics remain intact: the last written history is inspectable, exportable and parseable.
    const inspected = model.inspectStoreSnapshotHistory(later.history);
    assert.equal(inspected.recognized, true);
    assert.equal(inspected.invalidCount, 0);
    assert.equal(inspected.entries.length, 1, "the slimmed backup is still a valid restore point");
    assert.equal(model.areNormalizedStoresEqual(model.normalizeStore(inspected.entries[0].store), storeA), true, "restore payload round-trips unchanged");
    const exported = model.serializeStoreSnapshotHistory(later.history, "2026-12-17T09:00:00.000Z");
    const parsed = model.parseStoreSnapshotHistoryExport(exported);
    assert.equal(parsed.snapshots.length, 1, "export/import of the slimmed history keeps the restore point");
    assert.equal(model.areNormalizedStoresEqual(parsed.snapshots[0].store, storeA), true);

    // The production persist path uses the planner and short-circuits before saveData.
    assert.match(indexSource, /planStoreSnapshotHistoryAppend\(\s*await safeWithSyncRetry\(\(\) => this\.loadData\(BACKUP_STORAGE_NAME\)\),\s*createStoreSnapshotEnvelope\(previous\),\s*\{\s*limit:\s*STORE_SNAPSHOT_HISTORY_WRITE_LIMIT,\s*minIntervalMs:\s*STORE_SNAPSHOT_HISTORY_MIN_INTERVAL_MS,\s*force:\s*forceSnapshotHistory,\s*\},?\s*\)/s,
        "persist() must plan restore points with slimmed limit, throttle and force flag");
    assert.match(indexSource, /if \(!plan\.changed\)\s*\{[\s\S]{0,160}?return;[\s\S]{0,80}?\}\s*await safeWithSyncRetry\(\(\) => this\.saveData\(BACKUP_STORAGE_NAME, plan\.history\)\)/s,
        "unchanged/throttled restore points must return before saveData(BACKUP_STORAGE_NAME)");
    assert.match(indexSource, /const forceSnapshotHistory = Boolean\(options\?\.forceSnapshotHistory \|\| isHighRiskMutation\);/,
        "destructive/high-risk persist operations must force a restore point");
    const forcedCalls = (indexSource.match(/forceSnapshotHistory:\s*true/g) || []).length;
    assert.ok(forcedCalls >= 9, `imports/restores/rollbacks must explicitly force restore points (found ${forcedCalls})`);
    assert.match(indexSource, /this\.persist\(this\.store, \{immediateShardFlush: true, shardReason: "restore", forceSnapshotHistory: true\}\)/,
        "snapshot restore must force a restore point");
    assert.match(indexSource, /const report = this\.importCsvRows\(parsed\.rows\);\s*await this\.persist\(this\.store, \{forceSnapshotHistory: true\}\);/,
        "CSV import must force a restore point");
    assert.match(indexSource, /const report = this\.importLoopPlan\(plan\);\s*await this\.persist\(this\.store, \{forceSnapshotHistory: true\}\);/,
        "Loop import must force a restore point");
    assert.match(indexSource, /const report = importObsidianHabitsInto\(this\.store, plan\);\s*this\.store = report\.store;\s*await this\.persist\(this\.store, \{forceSnapshotHistory: true\}\);/,
        "Obsidian import must force a restore point");
    assert.match(indexSource, /const normalizedCandidate = normalizeStore\(candidateStore\);\s*this\.store = normalizedCandidate;\s*invalidateStoreIndex\(this\.store\);\s*try \{\s*await this\.persist\(this\.store, \{forceSnapshotHistory: true\}\);/,
        "restoreData import must force a restore point");
    assert.match(indexSource, /this\.store = backup\.store;\s*try \{\s*await this\.persist\(this\.store, \{forceSnapshotHistory: true\}\);/,
        "unified backup import must force a restore point");
    assert.match(indexSource, /if \(incoming\.store\) \{\s*this\.store = mergeNormalizedStores\(this\.store, incoming\.store\);\s*invalidateStoreIndex\(this\.store\);\s*await this\.persist\(this\.store, \{forceSnapshotHistory: true\}\);/,
        "vault merge import must force a restore point");

    /* ------------------------------------------------------------------ */
    /* 2. Bypass pending state (source-extracted host behavior)            */
    /* ------------------------------------------------------------------ */
    const restoreStart = indexSource.indexOf("    private restoreBypassPendingState(raw: unknown): void {");
    const replayStart = indexSource.indexOf("    private async replayBypassPendingWrites(): Promise<void> {");
    assert.ok(restoreStart > 0 && replayStart > restoreStart, "bypass pending methods must be extractable from index.ts");
    const bypassMethods = indexSource.slice(restoreStart, replayStart);
    assert.match(bypassMethods, /if \(serialized === this\.lastPersistedBypassPendingPayload\) return;/, "persistBypassPendingState must short-circuit identical payloads");
    assert.match(bypassMethods, /if \(isEmpty && \(this\.lastPersistedBypassPendingPayload === undefined \|\| this\.lastPersistedBypassPendingPayload === EMPTY_BYPASS_PENDING_SERIALIZED\)\)/,
        "persistBypassPendingState must skip writing an empty payload when nothing pending exists on disk");
    assert.match(indexSource, /this\.lastPersistedBypassPendingPayload = EMPTY_BYPASS_PENDING_SERIALIZED;/, "startup restore must initialize the empty payload baseline");
    assert.match(indexSource, /private async replayBypassPendingWrites\(\): Promise<void> \{[\s\S]*?await this\.persistBypassPendingState\(\);\s*\}/, "replay path still funnels through the short-circuiting persist");

    const hostClassSource = `
const BYPASS_PENDING_STORAGE_NAME = "checkin-bypass-pending";
const EMPTY_BYPASS_PENDING_SERIALIZED = JSON.stringify({version: 1, diaryZonePending: [], pendingLifelogEvents: []});
class BypassPendingTestHost {
${bypassMethods}
}
module.exports = {BypassPendingTestHost, EMPTY_BYPASS_PENDING_SERIALIZED};
`;
    const hostJs = ts.transpileModule(hostClassSource, {
        compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020},
    }).outputText;
    const hostFile = path.join(outDir, "bypass-host.js");
    fs.writeFileSync(hostFile, hostJs);
    const {BypassPendingTestHost, EMPTY_BYPASS_PENDING_SERIALIZED} = require(hostFile);

    function makeBypassHost({failSave = false} = {}) {
        const host = new BypassPendingTestHost();
        const writes = [];
        host.storageReady = true;
        host.pendingLifelogEvents = new Map();
        host.undoneLifelogEventIds = new Set();
        host.summaryResidentPendingDate = undefined;
        host._diaryZonePendingBlocks = new Map();
        host.failSave = failSave;
        host.saveData = async (key, value) => {
            if (host.failSave) throw new Error("simulated-save-failure");
            writes.push({key, value: JSON.parse(JSON.stringify(value))});
        };
        return {host, writes};
    }
    const pendingRow = (id) => ({item: {id: "item-1", name: "早起"}, event: {id, itemId: "item-1", localDate: "2026-12-17"}, cancelled: false});

    (async () => {
        // a. Fresh/empty host: empty payload must not create the file; repeated calls stay silent.
        {
            const {host, writes} = makeBypassHost();
            await host.persistBypassPendingState();
            await host.persistBypassPendingState();
            assert.equal(writes.length, 0, "empty bypass pending on a fresh host must not write saveData");
        }
        // b. Startup restored an empty canonical payload: replay/unload path must not rewrite it.
        {
            const {host, writes} = makeBypassHost();
            host.restoreBypassPendingState({version: 1, diaryZonePending: [], pendingLifelogEvents: []});
            await host.persistBypassPendingState();
            assert.equal(writes.length, 0, "startup with an empty bypass pending file must not rewrite it");
        }
        // c. Pending content writes once; identical payload does not rewrite; clearing writes empty once then stops.
        {
            const {host, writes} = makeBypassHost();
            host.restoreBypassPendingState(undefined);
            assert.equal(host.lastPersistedBypassPendingPayload, EMPTY_BYPASS_PENDING_SERIALIZED, "missing file initializes the empty baseline");
            host.pendingLifelogEvents.set("evt-1", pendingRow("evt-1"));
            await host.persistBypassPendingState();
            assert.equal(writes.length, 1, "non-empty pending state must be persisted");
            assert.equal(writes[0].key, "checkin-bypass-pending");
            assert.equal(writes[0].value.pendingLifelogEvents.length, 1);
            await host.persistBypassPendingState();
            assert.equal(writes.length, 1, "unchanged pending payload must not rewrite saveData");
            host.pendingLifelogEvents.clear();
            await host.persistBypassPendingState();
            assert.equal(writes.length, 2, "clearing pending state writes the empty payload once to clean disk");
            assert.deepEqual(writes[1].value, {version: 1, diaryZonePending: [], pendingLifelogEvents: []});
            await host.persistBypassPendingState();
            assert.equal(writes.length, 2, "empty payload after the cleanup write must not be rewritten");
        }
        // d. Startup with a non-empty pending payload: replay settling to empty writes the cleanup once.
        {
            const {host, writes} = makeBypassHost();
            host.restoreBypassPendingState({version: 1, diaryZonePending: [], pendingLifelogEvents: [{item: {id: "item-1"}, event: {id: "evt-2"}}]});
            assert.equal(host.pendingLifelogEvents.size, 1, "startup restores the pending entry");
            host.pendingLifelogEvents.clear();
            await host.persistBypassPendingState();
            assert.equal(writes.length, 1, "clearing a previously non-empty pending file writes the empty cleanup once");
            await host.persistBypassPendingState();
            assert.equal(writes.length, 1, "subsequent empty checks stay silent");
        }
        // e. Failed save must not poison the baseline: retry writes again.
        {
            const {host, writes} = makeBypassHost();
            host.restoreBypassPendingState(undefined);
            host.pendingLifelogEvents.set("evt-3", pendingRow("evt-3"));
            host.failSave = true;
            await host.persistBypassPendingState();
            assert.equal(writes.length, 0);
            host.failSave = false;
            await host.persistBypassPendingState();
            assert.equal(writes.length, 1, "a failed save leaves the payload dirty so the next persist retries");
            assert.equal(writes[0].value.pendingLifelogEvents[0].event.id, "evt-3");
        }
        // f. Diary zone pending (non-lifelog) also counts as non-empty.
        {
            const {host, writes} = makeBypassHost();
            host.restoreBypassPendingState(undefined);
            host._diaryZonePendingBlocks.set("key-1", {blockId: "blk-1", ambiguousCommit: false, targetNorm: "note"});
            await host.persistBypassPendingState();
            assert.equal(writes.length, 1, "diary zone pending blocks must still be persisted");
            assert.equal(writes[0].value.diaryZonePending.length, 1);
            host._diaryZonePendingBlocks.clear();
            await host.persistBypassPendingState();
            assert.equal(writes.length, 2, "clearing diary zone pending writes an empty cleanup");
        }

        console.log("checkin sync churn fixes passed: backup dedupe/throttle/force/limit=1/restore + bypass pending empty short-circuit.");
    })().catch((error) => {
        console.error(error);
        process.exitCode = 1;
    });
} catch (error) {
    console.error(error);
    process.exitCode = 1;
} finally {
    process.on("exit", () => {
        try { fs.rmSync(outDir, {recursive: true, force: true}); } catch { /* ignore */ }
    });
}
