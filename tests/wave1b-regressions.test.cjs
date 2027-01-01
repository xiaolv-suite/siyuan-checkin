require("./helpers/shared-lunar-resolver.cjs");
/* Wave 1B 回归测试（小驴打卡：events[] 写月分片 + occasions 单通道 + lifelogJournal 治理 + 3项高ROI修补） */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const ts = require("typescript");

const root = path.join(__dirname, "..");
const srcDir = path.join(root, "src");
const outDir = fs.mkdtempSync(path.join(os.tmpdir(), "siyuan-checkin-wave1b-"));

function transpile(rel) {
    const src = fs.readFileSync(path.join(srcDir, rel), "utf8");
    const dest = path.join(outDir, rel.replace(/\.ts$/, ".js"));
    fs.mkdirSync(path.dirname(dest), {recursive: true});
    fs.writeFileSync(
        dest,
        ts.transpileModule(src, {
            compilerOptions: {target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS},
        }).outputText,
    );
    return dest;
}

(async () => {
try {
    [
        "types.ts",
        "date-keys.ts",
        "lunar.ts",
        "i18n.ts",
        "record-step.ts",
        "quota.ts",
        "rules.ts",
        "domain/habits/types.ts",
        "domain/habits/store-index.ts",
        "domain/habits/completion.ts",
        "domain/habits/streaks.ts",
        "domain/habits/saturation.ts",
        "domain/habits/index.ts",
        "model.ts",
        "storage/event-shards.ts",
        "domain/occasions/types.ts",
        "domain/occasions/rules.ts",
        "domain/occasions/templates.ts",
        "domain/occasions/store.ts",
        "domain/occasions/index.ts",
        "occasions.ts",
        "features/occasion-ics.ts",
        "features/import-conflicts.ts",
        "render/core/lv-ial.ts",
        "features/lifelog-append.ts",
        "features/yeguif-adapter.ts",
        "features/note-anchor.ts",
        "features/first-success.ts",
        "features/view-scope.ts",
        "features/weekly-review.ts",
        "features/summary-resident.ts",
        "features/health-inbox.ts",
        "features/adapter-constants.ts",
        "features/reminder-preferences.ts",
        "features/note-query.ts",
        "view-preferences.ts",
    ].forEach(transpile);

    const model = require(path.join(outDir, "model.js"));
    const shards = require(path.join(outDir, "storage/event-shards.js"));
    const occasionRules = require(path.join(outDir, "domain/occasions/rules.js"));
    const occasionsFacade = require(path.join(outDir, "occasions.js"));
    const occasionIcs = require(path.join(outDir, "features/occasion-ics.js"));
    const importConflicts = require(path.join(outDir, "features/import-conflicts.js"));
    const lifelogAppend = require(path.join(outDir, "features/lifelog-append.js"));
    const yeguifAdapter = require(path.join(outDir, "features/yeguif-adapter.js"));
    const viewPrefs = require(path.join(outDir, "view-preferences.js"));

    // 1. events[] 写月分片：双读合并去重 + 30天 SHA-256 .bak + 对账单 + 2s/10条合并 + 高危即时刷盘 + 只压缩自身 + 冲突副本自愈
    {
        const jsonStore = new Map();
        const rawFiles = new Map();
        let nowMs = Date.parse("2026-12-02T08:00:00.000Z");
        let scheduledTimers = [];
        let timerSeq = 0;

        const baseItem = model.normalizeItem({
            id: "item-water",
            name: "喝水",
            icon: "💧",
            kind: "count",
            target: 8,
            unit: "杯",
            schedule: {type: "daily"},
            createdDate: "2026-10-01",
            createdAt: "2026-10-01T00:00:00.000Z",
            updatedAt: "2026-10-01T00:00:00.000Z",
            revisions: [],
            archivePeriods: [],
        });

        const legacyEvents = [
            {id: "ev-1", itemId: "item-water", localDate: "2026-11-28", occurredAt: "2026-11-28T09:00:00.000Z", value: 1, unit: "杯", source: "manual"},
            {id: "ev-2", itemId: "item-water", localDate: "2026-12-01", occurredAt: "2026-12-01T09:00:00.000Z", value: 1, unit: "杯", source: "manual"},
        ];
        const legacyStoreRaw = {
            version: 3,
            items: [baseItem],
            events: legacyEvents,
            eventTombstones: [],
        };

        // 预置外设备分片 & 一份同步冲突副本（包含 ev-2 重复 + ev-3 新事件）
        rawFiles.set("events/dev-other-2026-11.json", JSON.stringify({
            format: "siyuan-checkin-event-shard",
            version: 1,
            deviceId: "dev-other",
            shardMonth: "2026-11",
            updatedAt: "2026-11-30T10:00:00.000Z",
            seq: 1,
            events: [
                {id: "ev-other-1", itemId: "item-water", localDate: "2026-11-29", occurredAt: "2026-11-29T10:00:00.000Z", value: 1, unit: "杯", source: "manual"},
            ],
            eventTombstones: [],
        }));
        rawFiles.set("events/dev-other-2026-12 (冲突副本 2026-12-01).json", JSON.stringify({
            format: "siyuan-checkin-event-shard",
            version: 1,
            deviceId: "dev-other",
            shardMonth: "2026-12",
            updatedAt: "2026-12-01T11:00:00.000Z",
            seq: 2,
            events: [
                legacyEvents[1], // 重复 ev-2
                {id: "ev-conflict-3", itemId: "item-water", localDate: "2026-12-01", occurredAt: "2026-12-01T11:00:00.000Z", value: 1, unit: "杯", source: "manual"},
            ],
            eventTombstones: [],
        }));

        const transport = {
            loadJson: async (k) => structuredClone(jsonStore.get(k) ?? null),
            saveJson: async (k, v) => { jsonStore.set(k, structuredClone(v)); },
            removeJson: async (k) => { jsonStore.delete(k); },
            listDirFiles: async (relDir) => {
                const prefix = relDir ? `${relDir}/` : "";
                return [...rawFiles.keys()]
                    .filter((k) => k.startsWith(prefix))
                    .map((k) => k.slice(prefix.length))
                    .filter((rest) => !rest.includes("/"));
            },
            readRawFile: async (relPath) => rawFiles.get(relPath) ?? null,
            writeRawFile: async (relPath, content) => { rawFiles.set(relPath, content); },
            removeRawFile: async (relPath) => { rawFiles.delete(relPath); },
            setTimer: (fn, ms) => {
                const id = ++timerSeq;
                scheduledTimers.push({id, fn, ms});
                return id;
            },
            clearTimer: (id) => {
                scheduledTimers = scheduledTimers.filter((t) => t.id !== id);
            },
            nowMs: () => nowMs,
        };

        const manager = new shards.CheckinEventShardManager("dev-local", transport);
        const mig = await manager.dualReadAndMigrate(legacyStoreRaw);

        // 1.1 双读去重不丢历史 + 冲突副本自愈并清理
        assert.equal(mig.needsLegacyStrip, true);
        assert.equal(mig.mergedStore.events.length, 4, "2 legacy + 1 foreign + 1 conflict healed (ev-2 deduped) = 4 events");
        assert.equal(rawFiles.has("events/dev-other-2026-12 (冲突副本 2026-12-01).json"), false, "conflict copy must be consumed and deleted");

        // 1.2 30天 SHA-256 .bak 快照 & 回滚锚点 & 过期保护
        const bak = jsonStore.get(shards.SHARD_MIGRATION_BAK_STORAGE_NAME);
        assert.ok(bak, "30-day migration .bak snapshot must be written");
        const verifiedBak = shards.verifyShardMigrationBackup(bak);
        assert.ok(verifiedBak, "SHA-256 verification of .bak must succeed");
        assert.equal(shards.isShardMigrationBackupExpired(verifiedBak, nowMs + 29 * 86400_000), false, "29 days must NOT expire .bak");
        assert.equal(shards.isShardMigrationBackupExpired(verifiedBak, nowMs + 30 * 86400_000), true, "30 days expires .bak");

        // 损坏 .bak 拒绝回滚 (fail-closed)
        const savedBak = structuredClone(bak);
        jsonStore.set(shards.SHARD_MIGRATION_BAK_STORAGE_NAME, {...bak, sha256: "deadbeef"});
        await assert.rejects(() => manager.loadVerifiedMigrationBackup(), /SHARD-ROLLBACK-FAIL-CLOSED/);
        jsonStore.set(shards.SHARD_MIGRATION_BAK_STORAGE_NAME, savedBak);
        const rolledBack = await manager.loadVerifiedMigrationBackup();
        assert.equal(rolledBack.events.length, 2);

        // 1.3 对账单摘要
        assert.ok(mig.summary);
        assert.equal(mig.summary.legacyEventCount, 2);
        assert.equal(mig.summary.shardTotalEventCount, 4);
        assert.equal(mig.summary.conflictCopiesConsumed, 1);
        assert.equal(mig.summary.healedConflictEvents, 2);
        assert.equal(mig.summary.rollbackAnchor.storageKey, shards.SHARD_MIGRATION_BAK_STORAGE_NAME);
        assert.equal(mig.summary.rollbackAnchor.sha256, verifiedBak.sha256);

        // 1.4 2s / 10条合并写 + 高危动作立即刷盘
        let curStore = mig.mergedStore;
        curStore = model.appendEvent(curStore, {
            id: "ev-buf-1", itemId: "item-water", localDate: "2026-12-02", occurredAt: "2026-12-02T08:01:00.000Z", value: 1, unit: "杯", source: "manual",
        });
        const bufRes = await manager.syncStoreEvents(curStore, {reason: "normal"});
        assert.equal(bufRes.flushed, false, "single normal event must coalesce within 2s/10 items window");
        assert.equal(scheduledTimers.length, 1);
        assert.equal(scheduledTimers[0].ms, shards.SHARD_COALESCE_MS);

        // 达到 10 条阈值时自动立即刷盘
        for (let k = 2; k <= 10; k += 1) {
            curStore = model.appendEvent(curStore, {
                id: `ev-buf-${k}`, itemId: "item-water", localDate: "2026-12-02", occurredAt: `2026-12-02T08:0${k}:00.000Z`.replace("010", "10"), value: 1, unit: "杯", source: "manual",
            });
        }
        const burstRes = await manager.syncStoreEvents(curStore, {reason: "normal"});
        assert.equal(burstRes.flushed, true, "reaching 10 buffered items must flush immediately");
        assert.equal(scheduledTimers.length, 0);

        // 1.5 删除（高危）立即刷盘 + compactOwnShards 只压缩本设备分片，不改写他设备分片
        const foreignBefore = rawFiles.get("events/dev-other-2026-11.json");
        const evToDelete = curStore.events.find((e) => e.id === "ev-buf-1");
        curStore = model.removeEvents(curStore, [evToDelete], "2026-12-02T09:00:00.000Z");
        const delRes = await manager.syncStoreEvents(curStore, {reason: "delete"});
        assert.equal(delRes.flushed, true, "delete must flush immediately");

        const compactRes = await manager.compactOwnShards(curStore);
        assert.ok(compactRes.skippedForeignKeys.includes("events/dev-other-2026-11.json"), "foreign device shard must be skipped");
        assert.equal(rawFiles.get("events/dev-other-2026-11.json"), foreignBefore, "foreign shard bytes must remain untouched");
        const localDecKey = shards.shardKeyFor("dev-local", "2026-12");
        assert.match(localDecKey, /^events\/enc__[0-9a-f]+-2026-12\.json$/, "deviceId shard key must use disjoint enc__ hex namespace");
        const localDecShard = JSON.parse(rawFiles.get(localDecKey));
        assert.equal(localDecShard.events.some((e) => e.id === "ev-buf-1"), false, "deleted event must be compacted out of own shard");

        // 1.6 故障注入：① flush 写盘失败保留 pending 并在恢复后补落盘；② 损坏 JSON 冲突副本严格 Fail-Closed 保留不删
        let failWrite = true;
        const origWriteRaw = transport.writeRawFile;
        transport.writeRawFile = async (relPath, content) => {
            if (failWrite) throw new Error("injected disk write failure");
            return origWriteRaw(relPath, content);
        };
        const evFail = {
            id: "ev-fail-1", itemId: "item-water", localDate: "2026-12-02", occurredAt: "2026-12-02T10:00:00.000Z", value: 1, unit: "杯", source: "manual",
        };
        curStore = model.appendEvent(curStore, evFail);
        await assert.rejects(() => manager.syncStoreEvents(curStore, {immediate: true, reason: "delete"}), /injected disk write failure/);
        failWrite = false;
        await manager.flushPendingShards(curStore, "normal");
        const healedDecShard = JSON.parse(rawFiles.get(localDecKey));
        assert.equal(healedDecShard.events.some((e) => e.id === "ev-fail-1"), true, "pending event must survive failed flush and land after retry");

        const corruptConflictKey = "events/dev-other-2026-12 (冲突副本 corrupt).json";
        rawFiles.set(corruptConflictKey, "{corrupted-json-must-not-delete");
        const healCorruptRes = await manager.scanAndHealConflictCopies();
        assert.equal(healCorruptRes.conflictCopiesConsumed, 0, "corrupted conflict copy must NOT be marked consumed");
        assert.equal(rawFiles.get(corruptConflictKey), "{corrupted-json-must-not-delete", "corrupted conflict copy must fail closed and remain intact");
        rawFiles.delete(corruptConflictKey);
    }

    // 1.7 无 localStorage 环境下 deviceId 绝不退化为 dev-default，且 enc__ 命名空间不相交防碰撞防穿越
    {
        const persistedIds = new Map();
        const devIdA = await shards.resolvePersistentShardDeviceId({
            loadJson: async (k) => persistedIds.get(k) ?? null,
            saveJson: async (k, v) => { persistedIds.set(k, v); },
            getClientStorageItem: () => { throw new Error("client storage unavailable"); },
            setClientStorageItem: () => { throw new Error("client storage unavailable"); },
        });
        assert.notEqual(devIdA, "dev-default");
        assert.ok(devIdA.startsWith("dev-") && devIdA.length >= 12);
        const devIdAReloaded = await shards.resolvePersistentShardDeviceId({
            loadJson: async (k) => persistedIds.get(k) ?? null,
            saveJson: async (k, v) => { persistedIds.set(k, v); },
            getClientStorageItem: () => { throw new Error("client storage unavailable"); },
            setClientStorageItem: () => { throw new Error("client storage unavailable"); },
        });
        assert.equal(devIdAReloaded, devIdA, "persisted deviceId must remain stable across reloads without localStorage");

        const persistedIdsB = new Map();
        const devIdB = await shards.resolvePersistentShardDeviceId({
            loadJson: async (k) => persistedIdsB.get(k) ?? null,
            saveJson: async (k, v) => { persistedIdsB.set(k, v); },
            getClientStorageItem: () => null,
        });
        assert.notEqual(devIdB, devIdA, "two isolated environments without localStorage must not collide");

        const k1 = shards.shardKeyFor("dev-1", "2026-12");
        const k2 = shards.shardKeyFor("dev_1", "2026-12");
        const k3 = shards.shardKeyFor("../../etc", "2026-12");
        const k4 = shards.shardKeyFor("enc__6465762d31", "2026-12");
        assert.equal(new Set([k1, k2, k3, k4]).size, 4, "disjoint enc__ namespace must never collide or allow path traversal");
        assert.ok(!k3.includes(".."));
        assert.equal(shards.parseShardFileKey(k3)?.deviceId, "../../etc");
    }

    // 2. occasions 单通道收敛（源码契约验证）
    {
        const indexSrc = require("./helpers/plugin-source.cjs")();
        const coordStart = indexSrc.indexOf("private async syncCoordinatedOccasion(");
        const coordEnd = indexSrc.indexOf("private occasionBookMirrorActive(", coordStart);
        const coordBody = indexSrc.slice(coordStart, coordEnd);
        assert.doesNotMatch(coordBody, /mirrorJsonIO\.write\s*\(\s*(?:occasionsPath|legacyOccasionsPath)/, "syncCoordinatedOccasion must NOT write to legacy mirrorJsonIO channel");
        assert.match(coordBody, /saveData\s*\(\s*OCCASIONS_STORAGE_NAME/, "syncCoordinatedOccasion must persist via single OCCASIONS_STORAGE_NAME channel");
        assert.match(indexSrc, /OCCASIONS_MIGRATION_BAK_STORAGE_NAME/, "startup occasion convergence must write 30-day SHA-256 .bak");
    }

    // 3. lifelogJournal 默认写日记策略治理
    {
        const prefs = viewPrefs.normalizeViewPreferences({
            lifelogPolicy: {mode: "digest", foldSameItemDaily: true, coalesceMs: 1200, maxDailyEntries: 15},
        });
        assert.deepEqual(prefs.lifelogPolicy, {
            mode: "digest",
            foldSameItemDaily: true,
            coalesceMs: 1200,
            maxDailyEntries: 15,
        });
        const defPrefs = viewPrefs.normalizeViewPreferences({});
        assert.deepEqual(defPrefs.lifelogPolicy, viewPrefs.DEFAULT_LIFELOG_POLICY);

        const foldedLine = lifelogAppend.formatFoldedDailyLifelogEntry({
            timeStr: "14:20",
            itemName: "喝水",
            value: 1,
            totalValue: 4,
            checkCount: 4,
            unit: "杯",
            kind: "checkin",
        });
        assert.equal(foldedLine, "14:20 喝水：4杯（今日累计 4 次）");
        const marker = yeguifAdapter.parseYeguifMarker("20261202142000-blk0001", foldedLine);
        assert.ok(marker, "folded daily lifelog entry must remain parseable by parseYeguifMarker");
        assert.equal(marker.type, "喝水");

        const indexSrc = require("./helpers/plugin-source.cjs")();
        assert.match(indexSrc, /policy\.mode === "manual"/, "executeLifelogAppend/appendLifelogToJournal must respect manual mode");
        assert.match(indexSrc, /this\.lifelogDailyWriteCount\.count >= policy\.maxDailyEntries/, "executeLifelogAppend must enforce maxDailyEntries cap");
        assert.match(indexSrc, /policy\.foldSameItemDaily/, "executeLifelogAppend must support in-place same-item daily folding");
        assert.match(indexSrc, /LIFELOG_DAILY_QUOTA_STORAGE_NAME/, "index.ts must persist daily LifeLog quota");

        // 3.1 真实重载持久化单日 LifeLog 上限验证（跨新实例/重载不重置上限）
        const tsSource = require("./helpers/plugin-source.cjs")();
        const execStart = tsSource.indexOf("    private async executeLifelogAppend(");
        const execEnd = tsSource.indexOf("    /** P0: 增量回写或更新微反思至当日日记文档 */", execStart);
        const execMethodBody = tsSource.slice(execStart, execEnd);
        const compiledQuotaHost = ts.transpileModule(`class QuotaHost { ${execMethodBody} }`, {
            compilerOptions: {target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS},
        }).outputText;
        const sharedQuotaStore = new Map();
        const makeQuotaHost = () => {
            const appends = [];
            const fn = new Function(
                "DEFAULT_LIFELOG_POLICY",
                "LIFELOG_DAILY_QUOTA_STORAGE_NAME",
                "normalizeLifelogDailyQuotaState",
                "dateKey",
                "currentCalendarDate",
                "withDocLockAdapter",
                "formatTimeOnly",
                "formatLifelogEntry",
                "formatLifelogMarkdownBlock",
                "formatFoldedDailyLifelogEntry",
                "formatFoldedDailyLifelogBlock",
                "buildXiaolvLifeLogAttrs",
                "calendarDateFromKey",
                "getEventsForDay",
                "isSkipEvent",
                "isHostReadOnly",
                `${compiledQuotaHost} return QuotaHost;`,
            );
            const QuotaHost = fn(
                viewPrefs.DEFAULT_LIFELOG_POLICY,
                lifelogAppend.LIFELOG_DAILY_QUOTA_STORAGE_NAME,
                lifelogAppend.normalizeLifelogDailyQuotaState,
                () => "2026-12-02",
                () => new Date(2026, 11, 2, 12),
                async (_docId, op) => op(),
                () => "12:00",
                lifelogAppend.formatLifelogEntry,
                lifelogAppend.formatLifelogMarkdownBlock,
                lifelogAppend.formatFoldedDailyLifelogEntry,
                lifelogAppend.formatFoldedDailyLifelogBlock,
                () => ({}),
                () => new Date(2026, 11, 2, 12),
                () => [],
                () => false,
                () => false,
            );
            const host = new QuotaHost();
            host.lifelogJournal = {enabled: true, includeSkip: true, sectionHeader: ""};
            host.lifelogPolicy = {mode: "realtime", foldSameItemDaily: false, coalesceMs: 0, maxDailyEntries: 2};
            host.lifelogDailyWriteCount = {date: "", count: 0};
            host.lifelogDailyQuotaLoaded = false;
            host.disposed = false;
            host.disposing = false;
            host.acceptingOperations = true;
            host.undoneLifelogEventIds = new Set();
            host.recentLifelogBlocks = new Map();
            host.recentItemLifelogBlocks = new Map();
            host.journalIntegrationPref = {mode: "daily", notebookId: "nb-1", docId: ""};
            host.store = {items: [], events: [], eventTombstones: []};
            host.resolveJournalTarget = async () => ({docId: "20261202000000-dailynote"});
            host.loadData = async (k) => structuredClone(sharedQuotaStore.get(k) ?? null);
            host.saveData = async (k, v) => { sharedQuotaStore.set(k, structuredClone(v)); };
            host.kernelPost = async () => ({code: 0, data: []});
            host.appendUnderMarkdownSection = async () => {
                const id = `20261202120000-blk000${appends.length + 1}`;
                appends.push(id);
                return {parentID: "20261202000000-dailynote", createdBlockId: id, ok: true};
            };
            return {host, appends};
        };

        const itemObj = {id: "habit-1", name: "阅读"};
        const run1 = makeQuotaHost();
        await run1.host.executeLifelogAppend(itemObj, {id: "e1", itemId: "habit-1", localDate: "2026-12-02", occurredAt: "2026-12-02T10:00:00.000Z", value: 1, unit: "次", source: "manual"});
        await run1.host.executeLifelogAppend(itemObj, {id: "e2", itemId: "habit-1", localDate: "2026-12-02", occurredAt: "2026-12-02T11:00:00.000Z", value: 1, unit: "次", source: "manual"});
        assert.equal(run1.appends.length, 2, "first two writes within maxDailyEntries=2 succeed");

        // 模拟插件重载/新窗口：内存 lifelogDailyWriteCount 清零，同日第 3 次仍被持久化上限拦截
        const run2Reloaded = makeQuotaHost();
        await run2Reloaded.host.executeLifelogAppend(itemObj, {id: "e3", itemId: "habit-1", localDate: "2026-12-02", occurredAt: "2026-12-02T12:00:00.000Z", value: 1, unit: "次", source: "manual"});
        assert.equal(run2Reloaded.appends.length, 0, "after reload on same day, maxDailyEntries=2 must STILL block 3rd write");

        // 次日自动重置配额，允许写入
        await run2Reloaded.host.executeLifelogAppend(itemObj, {id: "e4", itemId: "habit-1", localDate: "2026-12-03", occurredAt: "2026-12-03T08:00:00.000Z", value: 1, unit: "次", source: "manual"});
        assert.equal(run2Reloaded.appends.length, 1, "next day resets daily LifeLog quota");
    }

    // 4. 3 项精选高 ROI 体验与性能修补
    {
        // 4.1 focus-timer.ts 移除每秒 document.querySelectorAll 二次扫描
        const focusTimerSrc = fs.readFileSync(path.join(srcDir, "render/focus-timer.ts"), "utf8");
        const tickStart = focusTimerSrc.indexOf("export function tickFocusTimerFor");
        const tickEnd = focusTimerSrc.indexOf("export function paintFocusTimer", tickStart);
        const tickBody = focusTimerSrc.slice(tickStart, tickEnd);
        assert.doesNotMatch(tickBody, /document\.querySelectorAll/, "tickFocusTimerFor must rely solely on paintFocusRoots without secondary full-document querySelectorAll");

        // 4.2 resolveLunarAnchor 单一投影 & >= item.date 下界统一
        const springOcc = {
            id: "occ-lunar",
            name: "农历生日",
            kind: "birthday",
            date: "2026-02-17", // 正月初一
            recurrence: "annual",
            calendar: "lunar",
            lunarLeap: false,
            remindBeforeDays: 7,
            note: "",
            enabled: true,
            completedDates: [],
        };
        const anchor = occasionRules.resolveLunarAnchor(springOcc);
        assert.deepEqual(anchor, {month: 1, day: 1, leap: false});
        assert.equal(typeof occasionsFacade.resolveLunarAnchor, "function");
        const icsOut = occasionIcs.generateOccasionIcsEvent(springOcc, {baseYear: 2026, lunarUnrollYears: 1});
        assert.match(icsOut, /DTSTART;VALUE=DATE:20260217/);

        // future weekly item (localDate < item.date): weeklyOccurrence must return >= item.date instead of undefined
        const futureWeekly = {
            id: "occ-weekly-future",
            name: "周四例会",
            kind: "scheduled",
            date: "2026-12-10", // 周四
            recurrence: "weekly",
            weekday: 4,
            calendar: "solar",
            remindBeforeDays: 3,
            note: "",
            enabled: true,
            completedDates: [],
        };
        assert.equal(occasionRules.getOccurrenceDate(futureWeekly, "2026-12-01"), "2026-12-10", "weeklyOccurrence must clamp floor >= item.date");

        // future annual lunar item > 2 years ahead
        const farFutureLunar = {
            ...springOcc,
            id: "occ-lunar-far",
            date: "2029-02-13", // 2029 正月初一
        };
        assert.equal(occasionRules.getOccurrenceDate(farFutureLunar, "2026-12-01"), "2029-02-13", "annualLunarOccurrence must clamp floor >= item.date");

        // 4.3 迁移冲突确认在 enqueueMutation 锁内前置重校验
        const decisions = [
            {
                name: "喝水",
                sourceKind: "count",
                sourceUnit: "杯",
                dateCount: 3,
                existingId: "item-water",
                existingKind: "count",
                existingUnit: "杯",
                mergeCompatible: true,
                disposition: "merge",
                createNewName: "喝水 · 导入",
            },
        ];
        assert.deepEqual(
            importConflicts.revalidateImportConflictDecisions(decisions, [
                {id: "item-water", name: "喝水", kind: "count", unit: "杯", archived: false},
            ]),
            {ok: true},
        );
        assert.deepEqual(
            importConflicts.revalidateImportConflictDecisions(decisions, [
                {id: "item-water", name: "喝水", kind: "count", unit: "杯", archived: true},
            ]),
            {ok: false, driftedNames: ["喝水"]},
            "archived target must fail revalidation",
        );
        assert.deepEqual(
            importConflicts.revalidateImportConflictDecisions(decisions, [
                {id: "item-water", name: "喝水", kind: "count", unit: "ml", archived: false},
            ]),
            {ok: false, driftedNames: ["喝水"]},
            "unit drift must fail revalidation",
        );
        const indexSrc = require("./helpers/plugin-source.cjs")();
        assert.match(indexSrc, /enqueueMutation\(async \(\) => \{[\s\S]{0,200}revalidateImportConflictDecisions\(session\.decisions, this\.store\.items\)/);
    }

    // 5. doc#59 通知系统极简统一改造校验
    {
        const deliverySrc = fs.readFileSync(path.join(srcDir, "render/reminder-delivery.ts"), "utf8");
        assert.doesNotMatch(deliverySrc, /prepareReminderNotice|ensureReminderNoticePlacementFor|lc-checkin__daily-reminder-notice/);
        assert.match(deliverySrc, /allowMute:\s*true/);
        assert.match(deliverySrc, /startupDigest:\s*true/);
        assert.doesNotMatch(deliverySrc, /snooze:\s*\{/);

        const noticeSrc = fs.readFileSync(path.join(srcDir, "render/notice.ts"), "utf8");
        assert.doesNotMatch(noticeSrc, /siyuan\?\.showMessage/);

        const i18nSrc = require("./i18n-dictionary-source.cjs")();
        assert.doesNotMatch(i18nSrc, /"msg\.reminderDigestOverflow":\s*"等 \{n\} 项"/);
        assert.match(i18nSrc, /"msg\.reminderDigestIncluding":\s*"含"/);
        assert.match(i18nSrc, /"msg\.reminderDigestOverflow":\s*"等"/);

        const indexSrc = require("./helpers/plugin-source.cjs")();
        assert.doesNotMatch(indexSrc, /lvNotify\.inline\(button,[^\n]+\);\s*\r?\n\s*(?:showMessage|lvNotify\.capsule)\(/);
    }

    console.log("🎉 wave1b-regressions.test.cjs: 全部 Wave 1B 分片/单通道/LifeLog治理/高ROI回归断言通过！");
} catch (err) {
    console.error(err);
    process.exitCode = 1;
} finally {
    fs.rmSync(outDir, {recursive: true, force: true});
}
})();
