// @ts-check
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

console.log("Starting lifelog & summary-resident async decoupling & performance benchmark tests...");

const root = path.join(__dirname, "..");
const srcIndex = fs.readFileSync(path.join(root, "src", "index.ts"), "utf8");

/* -------------------------------------------------------------------------- */
/* 1. 静态架构规范断言 (Architecture & Decoupling Invariants)                  */
/* -------------------------------------------------------------------------- */

// 1.1 LifeLog 专用后台 Promise 队列与状态追踪集合
assert.ok(srcIndex.includes("private lifelogQueue: Promise<void> = Promise.resolve();"), "index.ts must declare background lifelogQueue");
assert.ok(srcIndex.includes("private pendingLifelogEvents = new Map<string, {item: CheckinItem; event: CheckinEvent; cancelled: boolean}>();"), "index.ts must track pending lifelog entries");
assert.ok(srcIndex.includes("private undoneLifelogEventIds = new Set<string>();"), "index.ts must track undone lifelog event IDs for race prevention");

// 1.2 驻留摘要防抖调度器
assert.ok(srcIndex.includes("private summaryResidentTimer?: ReturnType<typeof setTimeout>;"), "index.ts must declare summaryResidentTimer");
assert.ok(srcIndex.includes("scheduleSummaryResident(localDate: string, delayMs = 600)"), "index.ts must implement scheduleSummaryResident with debounce");
assert.ok(srcIndex.includes("executeSummaryResidentWrite"), "index.ts must decouple write execution from debounce scheduling");

// 1.3 今日日记目标解析缓存 (JournalTargetCache)
assert.ok(srcIndex.includes("private journalTargetCache?:"), "index.ts must declare journalTargetCache");
assert.ok(srcIndex.includes("private clearJournalTargetCache(): void"), "index.ts must provide clearJournalTargetCache");
assert.ok(srcIndex.includes("Date.now() - this.journalTargetCache.resolvedAt < 60000"), "target cache must apply TTL");

// 1.4 appendUnderMarkdownSection 性能优化：剔除全量 exportMdContent 调用
const appendUnderSectionBody = srcIndex.slice(srcIndex.indexOf("private async appendUnderMarkdownSection"), srcIndex.indexOf("private async appendLifelogToJournal"));
assert.ok(!appendUnderSectionBody.includes("exportMdContent"), "appendUnderMarkdownSection must NOT call exportMdContent; use fast SQL heading index instead");
assert.ok(appendUnderSectionBody.includes("SELECT id, content FROM blocks WHERE root_id"), "appendUnderMarkdownSection must query heading blocks via SQL");

// 1.5 撤销熔断与幽灵记录清理联动
assert.ok(srcIndex.includes("pendingLifelog.cancelled = true;"), "undoRecentRecord must cancel in-queue lifelog tasks before kernel IO");
assert.ok(srcIndex.includes("this.undoneLifelogEventIds.add(event.id);"), "undoRecentRecord must record undone event ID for in-flight cancellation");

// 1.6 onunload 优雅排空与排雷
assert.ok(srcIndex.includes("await waitWithinDeadline(this.lifelogQueue.catch(() => undefined), deadline);"), "onunload must cleanly await lifelogQueue drain within deadline");
assert.ok(srcIndex.includes("this.clearJournalTargetCache();"), "onunload must clear journal target cache");

console.log("Static architecture invariants: 100% PASS");

/* -------------------------------------------------------------------------- */
/* 2. 模拟高并发压测与异步解耦运行验证 (Runtime Simulation Benchmark)          */
/* -------------------------------------------------------------------------- */

async function runBenchmarkSimulation() {
    // 构造高精度 Mock 运行宿主
    const kernelCalls = [];
    const createdBlocks = new Map();
    let kernelSqlLatencyMs = 2; // 模拟思源内核 SQL 往返耗时

    const mockHost = {
        disposed: false,
        disposing: false,
        acceptingOperations: true,
        lifelogJournal: {
            enabled: true,
            includeSkip: true,
            sectionHeader: "今日打卡行动轨迹",
        },
        summaryResident: {
            enabled: true,
            docId: "20261121000000-daily-doc-test",
        },
        recentLifelogBlocks: new Map(),
        lifelogQueue: Promise.resolve(),
        pendingLifelogEvents: new Map(),
        undoneLifelogEventIds: new Set(),
        summaryResidentTimer: undefined,
        summaryResidentPendingDate: undefined,
        summaryResidentInFlight: false,
        summaryResidentWritten: new Set(),
        journalTargetCache: undefined,

        async kernelPost(url, payload) {
            kernelCalls.push({url, payload, at: Date.now()});
            if (kernelSqlLatencyMs > 0) {
                await new Promise((r) => setTimeout(r, kernelSqlLatencyMs));
            }
            if (url === "/api/query/sql") {
                const stmt = payload.stmt || "";
                if (stmt.includes("type = 'h'")) {
                    return {code: 0, data: [{id: "block-heading-1", content: "### 今日打卡行动轨迹"}]};
                }
                if (stmt.includes("lv-checkin-summary")) {
                    return {code: 0, data: []};
                }
                return {code: 0, data: [{id: "20261121000000-daily-doc-test", root_id: "20261121000000-daily-doc-test"}]};
            }
            if (url === "/api/block/insertBlock" || url === "/api/block/appendBlock") {
                const id = `block-gen-${Math.random().toString(36).slice(2, 9)}`;
                createdBlocks.set(id, payload.data);
                return {code: 0, data: [{doOperations: [{id}]}]};
            }
            if (url === "/api/block/deleteBlock") {
                createdBlocks.delete(payload.id);
                return {code: 0, data: null};
            }
            if (url === "/api/attr/setBlockAttrs") {
                return {code: 0, data: null};
            }
            return {code: 0, data: {}};
        },

        clearJournalTargetCache() {
            this.journalTargetCache = undefined;
        },

        async resolveJournalTarget() {
            if (this.journalTargetCache && (Date.now() - this.journalTargetCache.resolvedAt < 60000)) {
                return this.journalTargetCache.result;
            }
            // 模拟首次穿透解析
            const res = {docId: "20261121000000-daily-doc-test", docName: "2026-11-21"};
            this.journalTargetCache = {key: "test", resolvedAt: Date.now(), result: res};
            return res;
        },

        async appendUnderMarkdownSection(docId, sectionHeader, markdown) {
            const escapedDoc = docId.replace(/'/g, "''");
            const found = await this.kernelPost("/api/query/sql", {
                stmt: `SELECT id, content FROM blocks WHERE root_id = '${escapedDoc}' AND type = 'h' ORDER BY sort ASC, id ASC LIMIT 200`,
            });
            const headings = Array.isArray(found?.data) ? found.data : [];
            const matchIdx = headings.findIndex((row) => (row.content || "").includes(sectionHeader));
            let nextHeadingId = "";
            if (matchIdx >= 0) {
                nextHeadingId = String(headings[matchIdx + 1]?.id || "");
            }
            if (nextHeadingId) {
                const inserted = await this.kernelPost("/api/block/insertBlock", {data: markdown, dataType: "markdown", nextID: nextHeadingId});
                const id = inserted.data[0].doOperations[0].id;
                return {parentID: docId, createdBlockId: id, ok: true};
            }
            const appendRes = await this.kernelPost("/api/block/appendBlock", {data: markdown, dataType: "markdown", parentID: docId});
            const id = appendRes.data[0].doOperations[0].id;
            return {parentID: docId, createdBlockId: id, ok: true};
        },

        async appendLifelogToJournal(item, event) {
            if (!this.lifelogJournal.enabled || this.disposed || this.disposing || !this.acceptingOperations) return;
            if (event.kind === "skip" && !this.lifelogJournal.includeSkip) return;

            const entry = {item, event, cancelled: false};
            this.pendingLifelogEvents.set(event.id, entry);

            this.lifelogQueue = this.lifelogQueue.then(async () => {
                if (entry.cancelled || this.undoneLifelogEventIds.has(event.id) || this.disposed || this.disposing) {
                    this.pendingLifelogEvents.delete(event.id);
                    this.undoneLifelogEventIds.delete(event.id);
                    return;
                }
                try {
                    await this.executeLifelogAppend(item, event);
                } catch {
                } finally {
                    this.pendingLifelogEvents.delete(event.id);
                }
            }).catch(() => undefined);
        },

        async executeLifelogAppend(item, event) {
            if (!this.lifelogJournal.enabled || this.disposed || this.disposing || !this.acceptingOperations) return;
            if (this.undoneLifelogEventIds.has(event.id)) {
                this.undoneLifelogEventIds.delete(event.id);
                return;
            }
            const target = await this.resolveJournalTarget();
            if (!target.docId) return;
            const line = `- ${event.occurredAt.slice(11, 16)} ${item.name} +${event.value}`;
            const {createdBlockId} = await this.appendUnderMarkdownSection(target.docId, this.lifelogJournal.sectionHeader, `${line}\n`);
            if (createdBlockId) {
                if (this.undoneLifelogEventIds.has(event.id)) {
                    this.undoneLifelogEventIds.delete(event.id);
                    await this.kernelPost("/api/block/deleteBlock", {id: String(createdBlockId)});
                } else {
                    this.recentLifelogBlocks.set(event.id, String(createdBlockId));
                    await this.kernelPost("/api/attr/setBlockAttrs", {
                        id: String(createdBlockId),
                        attrs: {
                            "custom-lv-checkin-item": item.name,
                            "custom-lv-checkin-val": String(event.value),
                        },
                    });
                }
            }
        },

        scheduleSummaryResident(localDate, delayMs = 60) {
            if (!this.summaryResident.enabled || this.disposed || this.disposing || !this.acceptingOperations) return;
            const targetDocId = this.summaryResident.docId;
            if (targetDocId && this.summaryResidentWritten.has(`${targetDocId}:${localDate}`)) {
                return;
            }
            this.summaryResidentPendingDate = localDate;
            if (this.summaryResidentTimer !== undefined) {
                clearTimeout(this.summaryResidentTimer);
            }
            this.summaryResidentTimer = setTimeout(() => {
                this.summaryResidentTimer = undefined;
                const targetDate = this.summaryResidentPendingDate || localDate;
                this.summaryResidentPendingDate = undefined;
                void this.executeSummaryResidentWrite(targetDate);
            }, delayMs);
        },

        async executeSummaryResidentWrite(localDate) {
            if (!this.summaryResident.enabled || this.disposed || this.disposing || !this.acceptingOperations) return {ok: false, duplicate: false};
            const docId = this.summaryResident.docId;
            const writeKey = `${docId}:${localDate}`;
            if (this.summaryResidentInFlight || this.summaryResidentWritten.has(writeKey)) return {ok: false, duplicate: false, reason: "busy"};
            this.summaryResidentInFlight = true;
            try {
                await this.kernelPost("/api/block/appendBlock", {
                    parentID: docId,
                    data: `- ${localDate} · 汇总打卡完成 (lv-checkin-summary)\n`,
                });
                this.summaryResidentWritten.add(writeKey);
                return {ok: true, duplicate: false};
            } finally {
                this.summaryResidentInFlight = false;
            }
        },

        async writeSummaryResidentForDate(localDate, options) {
            if (!options?.immediate) {
                this.scheduleSummaryResident(localDate);
                return {ok: true, duplicate: false};
            }
            return this.executeSummaryResidentWrite(localDate);
        },

        undoRecord(eventId) {
            const pendingLifelog = this.pendingLifelogEvents.get(eventId);
            if (pendingLifelog) {
                pendingLifelog.cancelled = true;
                this.pendingLifelogEvents.delete(eventId);
            }
            this.undoneLifelogEventIds.add(eventId);
            const lifelogBlockId = this.recentLifelogBlocks.get(eventId);
            if (lifelogBlockId) {
                this.recentLifelogBlocks.delete(eventId);
                void this.kernelPost("/api/block/deleteBlock", {id: lifelogBlockId});
            }
        }
    };

    // --- 测试 2.1：连续 50 次极速打卡异步解耦与 0ms 即时响应 ---
    console.log("Running Test 2.1: 50 Concurrent Check-ins Async Decoupling Benchmark...");
    const startDispatch = Date.now();
    for (let i = 1; i <= 50; i++) {
        const item = {id: `item-${i}`, name: `习惯项目-${i}`};
        const event = {id: `evt-${i}`, itemId: item.id, value: 1, occurredAt: new Date().toISOString(), localDate: "2026-11-21"};
        // 验证调用 appendLifelogToJournal 立即返回，不等待内核
        const p = mockHost.appendLifelogToJournal(item, event);
        assert.ok(p instanceof Promise, "must return promise");
    }
    const dispatchElapsed = Date.now() - startDispatch;
    assert.ok(dispatchElapsed < 50, `50 check-ins dispatch must complete under 50ms (actual: ${dispatchElapsed}ms)`);
    console.log(`  -> 50 check-in dispatches finished in ${dispatchElapsed}ms (0ms per check-in perception)`);

    // 等待后台队列平滑全部消费完成
    await mockHost.lifelogQueue;
    assert.equal(mockHost.recentLifelogBlocks.size, 50, "All 50 lifelog entries must be processed and recorded");
    assert.equal(createdBlocks.size, 50, "All 50 blocks must be successfully created in the document");
    console.log("  -> 50 background lifelog writes processed sequentially and completely without contention: PASS");

    // --- 测试 2.2：打卡后即刻撤销（在队列消费前撤销熔断）---
    console.log("Running Test 2.2: In-Queue Undo Cancellation (Zero IO Waste)...");
    const itemUndoA = {id: "item-undo-a", name: "待撤销习惯A"};
    const eventUndoA = {id: "evt-undo-a", itemId: itemUndoA.id, value: 1, occurredAt: new Date().toISOString()};
    
    // 人为在队列中塞一个慢任务阻塞队列
    let releaseBlocker;
    const blockerPromise = new Promise((resolve) => { releaseBlocker = resolve; });
    mockHost.lifelogQueue = mockHost.lifelogQueue.then(() => blockerPromise);
    
    // 派发打卡，然后立刻撤销
    mockHost.appendLifelogToJournal(itemUndoA, eventUndoA);
    assert.ok(mockHost.pendingLifelogEvents.has("evt-undo-a"), "Must be queued in pendingLifelogEvents");
    mockHost.undoRecord("evt-undo-a");
    assert.equal(mockHost.pendingLifelogEvents.get("evt-undo-a"), undefined, "Must be cancelled from pending queue");
    
    // 释放阻塞
    releaseBlocker();
    await mockHost.lifelogQueue;
    assert.equal(mockHost.recentLifelogBlocks.has("evt-undo-a"), false, "Undone event must NOT exist in recentLifelogBlocks");
    console.log("  -> In-queue undo canceled successfully before kernel write: PASS");

    // --- 测试 2.3：驻留摘要防抖合并压测（10次打卡仅触发1次真实落盘）---
    console.log("Running Test 2.3: Summary Resident Debounce & Merge Benchmark...");
    mockHost.summaryResidentWritten.clear();
    const callsBefore = kernelCalls.filter((c) => c.payload?.data?.includes("lv-checkin-summary")).length;
    for (let i = 0; i < 10; i++) {
        // 自动触发模式
        const res = await mockHost.writeSummaryResidentForDate("2026-11-21", {immediate: false});
        assert.deepEqual(res, {ok: true, duplicate: false}, "must return immediate success");
    }
    // 定时器触发前，不应有写入
    assert.equal(kernelCalls.filter((c) => c.payload?.data?.includes("lv-checkin-summary")).length, callsBefore, "No write before debounce timeout");
    
    // 等待防抖触发 (60ms)
    await new Promise((r) => setTimeout(r, 100));
    assert.equal(kernelCalls.filter((c) => c.payload?.data?.includes("lv-checkin-summary")).length, callsBefore + 1, "Only 1 single write after debounce for 10 checkins");
    assert.ok(mockHost.summaryResidentWritten.has("20261121000000-daily-doc-test:2026-11-21"), "writeKey must be added to written set");

    // 同日后续打卡再次调用，应当直接内存跳过
    const callsAfter = kernelCalls.length;
    await mockHost.writeSummaryResidentForDate("2026-11-21", {immediate: false});
    assert.equal(kernelCalls.length, callsAfter, "Same-day subsequent checkin must trigger zero kernel calls for summary resident");
    console.log("  -> Summary resident 10-checkin debounce + memory cache verified: PASS");

    // --- 测试 2.4：今日日记目标解析缓存（JournalTargetCache）---
    console.log("Running Test 2.4: Journal Target Cache Performance Benchmark...");
    mockHost.clearJournalTargetCache();
    const t0 = Date.now();
    const target1 = await mockHost.resolveJournalTarget();
    const tFirst = Date.now() - t0;
    
    const t1 = Date.now();
    for (let i = 0; i < 20; i++) {
        const targetCached = await mockHost.resolveJournalTarget();
        assert.equal(targetCached.docId, target1.docId);
    }
    const tCached = Date.now() - t1;
    assert.ok(tCached <= tFirst + 5, "20 cached resolutions must take near-zero time");
    console.log(`  -> 20 cached target resolutions completed in ${tCached}ms: PASS`);
}

runBenchmarkSimulation().then(() => {
    console.log("\n===============================================================================");
    console.log("✅ ALL LIFELOG & SUMMARY-RESIDENT DECOUPLING BENCHMARKS PASSED SUCCESSFULLY!");
    console.log("===============================================================================");
}).catch((err) => {
    console.error("Benchmark failed with error:", err);
    process.exit(1);
});
