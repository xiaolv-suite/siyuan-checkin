require("./helpers/shared-lunar-resolver.cjs");
/* T-1699 专项测试：结构化 AI 草案历史治理、脱敏容量限制、跨窗口防复活与备份范围门禁 */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const ts = require("typescript");

const root = path.join(__dirname, "..");
const compilerOptions = {target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS};
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "siyuan-ai-history-"));

const transpile = (sourcePath, outName) => {
    const text = fs.readFileSync(sourcePath, "utf8");
    const transpiled = ts.transpileModule(text, {compilerOptions}).outputText;
    fs.writeFileSync(path.join(dir, outName), transpiled);
    return require(path.join(dir, outName));
};

transpile(path.join(root, "src", "types.ts"), "types.js");
transpile(path.join(root, "src", "i18n.ts"), "i18n.js");
transpile(path.join(root, "src", "lunar.ts"), "lunar.js");
transpile(path.join(root, "src", "date-keys.ts"), "date-keys.js");
transpile(path.join(root, "src", "occasions.ts"), "occasions.js");
transpile(path.join(root, "src", "catalog.ts"), "catalog.js");
transpile(path.join(root, "src", "features", "schedule-validate.ts"), "schedule-validate.js");
transpile(path.join(root, "src", "features", "project-draft.ts"), "project-draft.js");
transpile(path.join(root, "src", "features", "name-inference.ts"), "name-inference.js");
transpile(path.join(root, "src", "features", "natural-language-draft.ts"), "natural-language-draft.js");
const gov = transpile(path.join(root, "src", "features", "ai-draft-governance.ts"), "ai-draft-governance.js");

console.log("Starting ai-draft-history-governance tests...");

const mockNow = "2026-10-30T10:00:00.000Z";

// 1. 脱敏与摘要净化断言 (Sanitization & Summary Capping)
{
    const raw = "每天慢跑 30 分钟，联系方式 test@domain.com，token bearer sk-1234567890abcdef123456 密码";
    const cleaned = gov.sanitizeDraftSummary(raw);
    assert.ok(!cleaned.includes("test@domain.com"), "必须过滤邮箱");
    assert.ok(cleaned.includes("[EMAIL]"));
    assert.ok(!cleaned.includes("sk-1234567890abcdef123456"), "必须过滤 Token");
    assert.ok(cleaned.includes("[TOKEN]"));
    assert.ok(cleaned.length <= 40, "必须硬截断至 40 字符");
}

// 2. 结构化草案记录与 20 条硬上限 FIFO 淘汰 (Capacity Hard Cap FIFO)
{
    let bucket = gov.createEmptyAiDraftHistoryBucket();
    assert.equal(bucket.entries.length, 0);

    for (let i = 1; i <= 25; i++) {
        const timeIso = new Date(Date.parse(mockNow) + i * 1000).toISOString();
        const res = gov.recordAiDraftHistoryEntry(bucket, {
            id: `aid_${i}`,
            summary: `习惯草案 #${i}`,
            intentType: "checkin_item",
            source: "local",
            draftPayload: {
                name: `项目_${i}`,
                icon: "✓",
                kind: "binary",
                target: 1,
                unit: "次",
                schedule: {type: "daily"},
                group: "日常",
                priority: "medium",
                timeSlot: "any",
            },
            nowIso: timeIso,
        });
        bucket = res.bucket;
    }

    assert.equal(bucket.entries.length, gov.MAX_AI_DRAFT_HISTORY_ENTRIES, "硬上限必须严格限制为 20 条");
    assert.equal(bucket.entries[0].id, "aid_25", "最新条目排在最前");
    assert.equal(bucket.entries[19].id, "aid_6", "最老存活条目为第 6 条");
    assert.ok(!bucket.entries.some((e) => e.id === "aid_1"), "前 5 条旧记录必须被 FIFO 淘汰");
}

// 3. 状态流转与更新断言 (Status Transitions)
{
    let bucket = gov.createEmptyAiDraftHistoryBucket();
    const res = gov.recordAiDraftHistoryEntry(bucket, {
        id: "aid_status_test",
        summary: "背单词 30个",
        intentType: "checkin_item",
        source: "local",
        draftPayload: {name: "背单词", icon: "📖", kind: "quantity", target: 30, unit: "个", schedule: {type: "daily"}, group: "学习", priority: "high", timeSlot: "any"},
        nowIso: mockNow,
    });
    bucket = res.bucket;
    assert.equal(bucket.entries[0].status, "pending");

    bucket = gov.updateAiDraftHistoryStatus(bucket, "aid_status_test", "applied", "2026-10-30T10:05:00.000Z");
    assert.equal(bucket.entries[0].status, "applied");
    assert.equal(bucket.entries[0].updatedAt, "2026-10-05T10:05:00.000Z".replace("10-05", "10-30"));
}

// 4. 单条删除与墓碑标记断言 (Deletion & Tombstones)
{
    let bucket = gov.createEmptyAiDraftHistoryBucket();
    const res = gov.recordAiDraftHistoryEntry(bucket, {
        id: "aid_to_delete",
        summary: "喝水 2000ml",
        intentType: "checkin_item",
        source: "local",
        draftPayload: {name: "喝水", icon: "💧", kind: "quantity", target: 2000, unit: "毫升", schedule: {type: "daily"}, group: "健康", priority: "medium", timeSlot: "any"},
        nowIso: mockNow,
    });
    bucket = res.bucket;
    assert.equal(bucket.entries.length, 1);

    bucket = gov.deleteAiDraftHistoryEntry(bucket, "aid_to_delete");
    assert.equal(bucket.entries.length, 0, "物理条目必须移除");
    assert.ok(bucket.tombstones.includes("aid_to_delete"), "必须登记墓碑防复活");
}

// 5. 跨窗口并发非并集合并与防死灰复燃断言 (Cross-Window Non-Union & Zombie Prevention)
{
    // 场景 A：窗口 1 删除了草案 X，窗口 2 保留旧快照仍包含草案 X
    const bucketWin1 = gov.deleteAiDraftHistoryEntry(
        gov.recordAiDraftHistoryEntry(gov.createEmptyAiDraftHistoryBucket(), {
            id: "aid_zombie_target",
            summary: "晨跑",
            intentType: "checkin_item",
            source: "local",
            draftPayload: {name: "晨跑", icon: "🏃", kind: "duration", target: 30, unit: "分钟", schedule: {type: "daily"}, group: "运动", priority: "high", timeSlot: "morning"},
            nowIso: mockNow,
        }).bucket,
        "aid_zombie_target"
    );

    const bucketWin2 = gov.recordAiDraftHistoryEntry(gov.createEmptyAiDraftHistoryBucket(), {
        id: "aid_zombie_target",
        summary: "晨跑",
        intentType: "checkin_item",
        source: "local",
        draftPayload: {name: "晨跑", icon: "🏃", kind: "duration", target: 30, unit: "分钟", schedule: {type: "daily"}, group: "运动", priority: "high", timeSlot: "morning"},
        nowIso: mockNow,
    }).bucket;

    const reconcileResult = gov.reconcileCrossWindowAiDraftBuckets(bucketWin1, bucketWin2, {nowIso: mockNow});
    assert.equal(reconcileResult.mergedBucket.entries.length, 0, "绝不能复用事实桶并集规则导致已删除草案死灰复燃");
    assert.equal(reconcileResult.resurrectedPreventedCount, 1, "必须阻断 1 次僵尸数据复活");
}

// 6. 全局清空截断点跨窗口隔离断言 (Global Clear Isolation)
{
    const oldTime = "2026-10-30T09:00:00.000Z";
    const clearTime = "2026-10-30T10:00:00.000Z";

    // 窗口 1 执行了一键清空
    const bucketCleared = gov.clearAllAiDraftHistory(gov.createEmptyAiDraftHistoryBucket(), clearTime);

    // 窗口 2 保留着清空前的 2 条旧草案
    let bucketStale = gov.createEmptyAiDraftHistoryBucket();
    bucketStale = gov.recordAiDraftHistoryEntry(bucketStale, {
        id: "aid_stale_1",
        summary: "旧草案1",
        intentType: "checkin_item",
        source: "local",
        draftPayload: {name: "旧草案1", icon: "✓", kind: "binary", target: 1, unit: "次", schedule: {type: "daily"}, group: "日常", priority: "low", timeSlot: "any"},
        nowIso: oldTime,
    }).bucket;

    const reconcileResult = gov.reconcileCrossWindowAiDraftBuckets(bucketCleared, bucketStale, {nowIso: clearTime});
    assert.equal(reconcileResult.mergedBucket.entries.length, 0, "清空时间戳之后合并绝不能带回旧草案");
    assert.equal(reconcileResult.droppedCount, 1);
}

// 7. 备份与导出范围契约断言 (Export Scope Audit Alignment)
{
    let bucket = gov.createEmptyAiDraftHistoryBucket();
    bucket = gov.recordAiDraftHistoryEntry(bucket, {
        id: "aid_export_test",
        summary: "测试草案",
        intentType: "checkin_item",
        source: "local",
        draftPayload: {name: "测试草案", icon: "✓", kind: "binary", target: 1, unit: "次", schedule: {type: "daily"}, group: "日常", priority: "low", timeSlot: "any"},
        nowIso: mockNow,
    }).bucket;

    const jsonAudit = gov.auditAiDraftExportScope(bucket, "json_backup");
    assert.equal(jsonAudit.isIncluded, false, "JSON 主档备份绝对不得包含 AI 草案历史 (T-1627 铁律)");

    const csvAudit = gov.auditAiDraftExportScope(bucket, "csv");
    assert.equal(csvAudit.isIncluded, false, "打卡 CSV 绝对不得包含临时 AI 草案");

    const envAudit = gov.auditAiDraftExportScope(bucket, "backup_envelope");
    assert.equal(envAudit.isIncluded, true, "多桶 BackupEnvelope 可作为可选辅助桶导出");
}

// 8. T-W3-13：lv-bounded-log 接入后的 TTL / 排序 / 同时间戳 / 裁剪语义守门
{
    const base = Date.parse(mockNow);
    const makeDraft = (name) => ({name, icon: "✓", kind: "binary", target: 1, unit: "次", schedule: {type: "daily"}, group: "日常", priority: "low", timeSlot: "any"});

    // 8a) record 淘汰超过 7 天 TTL 的旧条目，同时保留新写入条目在首位
    let bucket = gov.createEmptyAiDraftHistoryBucket();
    bucket = gov.recordAiDraftHistoryEntry(bucket, {
        id: "aid_old",
        summary: "过期草案",
        intentType: "checkin_item",
        source: "local",
        draftPayload: makeDraft("过期草案"),
        nowIso: new Date(base - 8 * 86400 * 1000).toISOString(),
    }).bucket;
    bucket = gov.recordAiDraftHistoryEntry(bucket, {
        id: "aid_fresh",
        summary: "新鲜草案",
        intentType: "checkin_item",
        source: "local",
        draftPayload: makeDraft("新鲜草案"),
        nowIso: mockNow,
    }).bucket;
    assert.deepEqual(bucket.entries.map((e) => e.id), ["aid_fresh"], "record 必须按 7 天 TTL 淘汰过期条目");

    // 8b) 同时间戳记录保持输入顺序（最新在前）且 20 条上限仍为 newest-first
    let sameTs = gov.createEmptyAiDraftHistoryBucket();
    for (const id of ["aid_a", "aid_b", "aid_c"]) {
        sameTs = gov.recordAiDraftHistoryEntry(sameTs, {
            id,
            summary: id,
            intentType: "checkin_item",
            source: "local",
            draftPayload: makeDraft(id),
            nowIso: mockNow,
        }).bucket;
    }
    assert.deepEqual(sameTs.entries.map((e) => e.id), ["aid_c", "aid_b", "aid_a"], "record 同时间戳新条目在前");

    // 8c) reconcile：25 条候选按 createdAt 新→旧裁剪到 20 条，并计入 droppedCount=5
    const left = {schemaVersion: 1, bucketId: "ai_draft_history", tombstones: [], entries: []};
    const right = {schemaVersion: 1, bucketId: "ai_draft_history", tombstones: [], entries: []};
    const mkEntry = (i) => ({
        id: `aid_r_${i}`,
        createdAt: new Date(base + i * 1000).toISOString(),
        updatedAt: new Date(base + i * 1000).toISOString(),
        summary: `草案${i}`,
        intentType: "checkin_item",
        source: "local",
        draftPayload: makeDraft(`草案${i}`),
        status: "pending",
        ttlExpiresAt: new Date(base + i * 1000 + 7 * 86400 * 1000).toISOString(),
    });
    const leftEntries = Array.from({length: 13}, (_, i) => mkEntry(i));
    const rightEntries = Array.from({length: 12}, (_, i) => mkEntry(i + 13));
    const reconcileCap = gov.reconcileCrossWindowAiDraftBuckets({...left, entries: leftEntries}, {...right, entries: rightEntries}, {nowIso: mockNow});
    assert.equal(reconcileCap.mergedBucket.entries.length, 20, "reconcile 候选裁剪到 20 条");
    assert.equal(reconcileCap.mergedBucket.entries[0].id, "aid_r_24", "最新候选排最前");
    assert.equal(reconcileCap.mergedBucket.entries[19].id, "aid_r_5", "保留最新 20 条（第 5..24 条）");
    assert.equal(reconcileCap.droppedCount, 5, "超出 20 条上限的 5 条计入 droppedCount");

    // 8d) reconcile：7 天 TTL 过期计入 prunedTtlCount；墓碑命中计入 resurrectedPreventedCount
    const expired = {
        ...mkEntry(1),
        id: "aid_expired",
        createdAt: new Date(base - 8 * 86400 * 1000).toISOString(),
        ttlExpiresAt: new Date(base - 86400 * 1000).toISOString(),
    };
    const tombstoned = {...mkEntry(2), id: "aid_tomb"};
    const survive = mkEntry(3);
    const reconcileMix = gov.reconcileCrossWindowAiDraftBuckets(
        {...left, entries: [expired, survive], tombstones: ["aid_tomb"]},
        {...right, entries: [tombstoned]},
        {nowIso: mockNow},
    );
    assert.deepEqual(reconcileMix.mergedBucket.entries.map((e) => e.id), ["aid_r_3"]);
    assert.equal(reconcileMix.prunedTtlCount, 1, "过期条目计入 prunedTtlCount");
    assert.equal(reconcileMix.resurrectedPreventedCount, 1, "墓碑命中计入 resurrectedPreventedCount");
    assert.equal(reconcileMix.droppedCount, 0);

    // 8e) reconcile 同 createdAt 保持候选输入顺序（本地在前）
    const sameCreatedA = {...mkEntry(0), id: "aid_same_a"};
    const sameCreatedB = {...mkEntry(0), id: "aid_same_b"};
    const reconcileSame = gov.reconcileCrossWindowAiDraftBuckets(
        {...left, entries: [sameCreatedA]},
        {...right, entries: [sameCreatedB]},
        {nowIso: mockNow},
    );
    assert.deepEqual(reconcileSame.mergedBucket.entries.map((e) => e.id), ["aid_same_a", "aid_same_b"], "同 createdAt 保持输入顺序");

    // 8f) normalize：按 createdAt 新→旧排序、20 条上限、7 天 TTL、墓碑与 clearedBefore 过滤
    const rawEntries = [
        expired,
        tombstoned,
        ...Array.from({length: 22}, (_, i) => mkEntry(i + 1)),
    ];
    const normalized = gov.normalizeAiDraftHistoryBucket(JSON.stringify({
        schemaVersion: 1,
        bucketId: "ai_draft_history",
        clearedBefore: "2026-01-01T00:00:00.000Z",
        tombstones: ["aid_tomb"],
        entries: rawEntries,
        extraIgnored: true,
    }), mockNow);
    assert.equal(normalized.entries.length, 20, "normalize 裁剪到 20 条");
    assert.equal(normalized.entries[0].id, "aid_r_22", "normalize 最新在前");
    assert.equal(normalized.entries[19].id, "aid_r_3", "normalize 保留最新 20 条");
    assert.ok(!normalized.entries.some((e) => e.id === "aid_expired"), "normalize 过滤过期条目");
    assert.ok(!normalized.entries.some((e) => e.id === "aid_tomb"), "normalize 过滤墓碑条目");
    assert.deepEqual(normalized.tombstones, ["aid_tomb"], "墓碑集合保留");
    assert.equal(normalized.clearedBefore, "2026-01-01T00:00:00.000Z", "清空截断点保留");

    // 8g) normalize 非法/缺失 ttlExpiresAt 推导 TTL，且缺失 createdAt 合法回退 now
    const normalizedNoTtl = gov.normalizeAiDraftHistoryBucket({
        entries: [
            {id: "aid_no_ttl_fresh", summary: "无TTL", intentType: "checkin_item", source: "local", draftPayload: makeDraft("x"), status: "pending", createdAt: new Date(base - 86400 * 1000).toISOString()},
            {id: "aid_no_ttl_old", summary: "无TTL旧", intentType: "checkin_item", source: "local", draftPayload: makeDraft("y"), status: "pending", createdAt: new Date(base - 8 * 86400 * 1000).toISOString()},
            {id: "aid_bad_intent", summary: "坏意图", intentType: "bogus", source: "local", draftPayload: makeDraft("z")},
        ],
    }, mockNow);
    assert.deepEqual(normalizedNoTtl.entries.map((e) => e.id), ["aid_no_ttl_fresh"], "缺失 ttlExpiresAt 时按 createdAt+7天 TTL 裁剪且过滤非法条目");

    // 8h) TTL 仍以 ttlExpiresAt 为准：自定义未来过期时间不因 createdAt 超过 7 天被误删
    const customTtlEntry = {
        ...mkEntry(1),
        id: "aid_custom_ttl",
        createdAt: new Date(base - 10 * 86400 * 1000).toISOString(),
        updatedAt: new Date(base - 10 * 86400 * 1000).toISOString(),
        ttlExpiresAt: new Date(base + 86400 * 1000).toISOString(),
    };
    const recordedCustom = gov.recordAiDraftHistoryEntry(
        {...left, entries: [customTtlEntry]},
        {id: "aid_new", summary: "新草案", intentType: "checkin_item", source: "local", draftPayload: makeDraft("新草案"), nowIso: mockNow},
    );
    assert.ok(recordedCustom.bucket.entries.some((e) => e.id === "aid_custom_ttl"), "record 保留 ttlExpiresAt 未过期的自定义条目");
    const reconciledCustom = gov.reconcileCrossWindowAiDraftBuckets(
        {...left, entries: [customTtlEntry]},
        {...right, entries: []},
        {nowIso: mockNow},
    );
    assert.ok(reconciledCustom.mergedBucket.entries.some((e) => e.id === "aid_custom_ttl"), "reconcile 保留 ttlExpiresAt 未过期的自定义条目");
    const normalizedCustom = gov.normalizeAiDraftHistoryBucket({entries: [customTtlEntry]}, mockNow);
    assert.ok(normalizedCustom.entries.some((e) => e.id === "aid_custom_ttl"), "normalize 保留 ttlExpiresAt 未过期的自定义条目");
}

console.log("ai-draft-history-governance: all sanitization, fifo, cross-window non-union, zombie prevention and export scope checks passed.");
