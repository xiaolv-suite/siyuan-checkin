/* GH7 打卡试点：已有偏好合并入口（src/index.ts:5215 onDataChanged / :5619 快照并回）兼容性。
   验收：两端离线删除和修改后结果一致 · 设备布局独立 · 敏感配置不参与 · 旧版读写不丢字段。
   本文件先按目标行为立测；在修复前应为红（gh7-red-pre-fix.log）。 */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const ts = require("typescript");

process.env.TZ = "Asia/Shanghai";

const root = path.join(__dirname, "..");
const outDir = fs.mkdtempSync(path.join(os.tmpdir(), "siyuan-checkin-gh7-"));

function compile(relPath) {
    const srcPath = path.join(root, relPath);
    const outPath = path.join(outDir, relPath.replace(/\.ts$/, ".js"));
    fs.mkdirSync(path.dirname(outPath), {recursive: true});
    fs.writeFileSync(outPath, ts.transpileModule(fs.readFileSync(srcPath, "utf8"), {
        compilerOptions: {target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS},
        fileName: relPath,
    }).outputText);
    return outPath;
}

function compileTree(relPath, visited = new Set()) {
    const abs = path.resolve(root, relPath);
    if (visited.has(abs) || !fs.existsSync(abs)) return;
    visited.add(abs);
    const outPath = compile(path.relative(root, abs).replace(/\\/g, "/"));
    for (const [, req] of fs.readFileSync(outPath, "utf8").matchAll(/require\("(\.[^"]+)"\)/g)) {
        const nextTs = path.resolve(path.dirname(abs), `${req}.ts`);
        if (fs.existsSync(nextTs)) compileTree(path.relative(root, nextTs).replace(/\\/g, "/"), visited);
    }
    return outPath;
}

try {
    const prefs = require(compileTree("src/view-preferences.ts"));
    const vault = require(compileTree("src/features/snapshot-vault.ts"));
    const {DEFAULT_VIEW_PREFERENCES, mergeViewPreferencesThreeWay, normalizeViewPreferences} = prefs;
    const failures = [];
    /* 每段独立执行：修复前一次跑出全部红项（gh7-red-pre-fix.log）。 */
    const section = (name, run) => {
        try {
            run();
        } catch (error) {
            failures.push(`${name}：${error.message.split("\n")[0]}`);
        }
    };
    const idsOf = (pref) => pref.savedViews.map((view) => view.id).sort();
    const view = (id, name) => ({id, name, scope: {version: 1, days: 7, sources: ["manual"], itemIds: []}});

    section("离线删除/修改", () => {
        // 两端离线：A 删除 v1、取消折叠 g1、删除冷冻期；B 改名 v2、新增 v3/v4、折叠 g2、新增冷冻期。
        const base = normalizeViewPreferences({
            savedViews: [view("v1", "旧一"), view("v2", "旧二")],
            collapsedGroups: ["g1"],
            streakFreezePeriods: [{startDate: "2026-12-01", endDate: "2026-12-02"}],
        });
        const deviceA = normalizeViewPreferences({
            ...base,
            savedViews: [base.savedViews[1], view("v3", "A新增")],
            collapsedGroups: [],
            streakFreezePeriods: [],
        });
        const deviceB = normalizeViewPreferences({
            ...base,
            savedViews: [base.savedViews[0], {...base.savedViews[1], name: "B改名"}, view("v4", "B新增")],
            collapsedGroups: ["g1", "g2"],
            streakFreezePeriods: [{startDate: "2026-12-05", endDate: "2026-12-06"}],
        });
        const fromA = mergeViewPreferencesThreeWay(base, deviceA, deviceB);
        const fromB = mergeViewPreferencesThreeWay(base, deviceB, deviceA);
        for (const [label, merged] of [["A 收到 B", fromA], ["B 收到 A", fromB]]) {
            assert.deepEqual(idsOf(merged), ["v2", "v3", "v4"], `${label}：离线删除的 v1 不得复活，两端新增都保留`);
            assert.equal(merged.savedViews.find((entry) => entry.id === "v2").name, "B改名", `${label}：另一端改名不能被旧快照盖回`);
            assert.deepEqual([...merged.collapsedGroups].sort(), ["g2"], `${label}：本端取消折叠的 g1 不得被另一端旧值复活`);
            assert.deepEqual(merged.streakFreezePeriods.map((entry) => entry.startDate), ["2026-12-05"], `${label}：本端删除的冷冻期不得复活`);
        }
        assert.deepEqual(idsOf(fromA), idsOf(fromB), "两端合并结果一致");
        assert.deepEqual([...fromA.collapsedGroups].sort(), [...fromB.collapsedGroups].sort(), "两端折叠结果一致");
    });

    section("设备布局", () => {
        // 桌面端拖拽改尺寸，另一设备用固定尺寸，互不覆盖。
        const layoutBase = normalizeViewPreferences({dialogSizeMode: "auto", dialogScale: 90, dialogFixedSize: {width: 720, height: 560}});
        const thisDevice = normalizeViewPreferences({...layoutBase, dialogRect: {width: 900, height: 700}, dialogOffset: {x: 40, y: -20}});
        const otherDevice = normalizeViewPreferences({...layoutBase, dialogSizeMode: "fixed", dialogScale: 75, dialogFixedSize: {width: 800, height: 600}, dialogRect: {width: 1200, height: 800}, dialogOffset: {x: 100, y: 20}});
        const layoutMerged = mergeViewPreferencesThreeWay(layoutBase, thisDevice, otherDevice);
        assert.equal(layoutMerged.dialogSizeMode, "auto", "弹窗尺寸模式按本机");
        assert.equal(layoutMerged.dialogScale, 90, "百分比尺寸按本机");
        assert.deepEqual(layoutMerged.dialogFixedSize, {width: 720, height: 560}, "固定尺寸按本机");
        assert.deepEqual(layoutMerged.dialogRect, {width: 900, height: 700}, "上次拖拽尺寸按本机");
        assert.deepEqual(layoutMerged.dialogOffset, {x: 40, y: -20}, "上次位置偏移按本机");
        const layoutReverse = mergeViewPreferencesThreeWay(layoutBase, otherDevice, thisDevice);
        assert.equal(layoutReverse.dialogScale, 75, "反向合并同样保留各自设备布局，不做云端覆盖");
        assert.equal(layoutReverse.dialogSizeMode, "fixed");
        // 负向：只隔离布局，非布局偏好仍按远端同步。
        const appearanceBase = normalizeViewPreferences({appearance: "system"});
        const appearanceRemote = normalizeViewPreferences({appearance: "dark"});
        assert.equal(mergeViewPreferencesThreeWay(appearanceBase, appearanceBase, appearanceRemote).appearance, "dark", "非布局偏好仍跨端同步");
    });

    section("敏感配置", () => {
        // 远端快照里的微信读书 Key/凭据标记不得进入合并结果，非敏感绑定仍可见。
        const secretRemote = normalizeViewPreferences({});
        secretRemote.wereadIntegration = {
            ...secretRemote.wereadIntegration,
            enabled: true,
            itemId: "reading",
            apiKey: "wrk-gh7-never-real",
            hasApiKey: true,
            notesItemId: "20260101000000-notes01",
        };
        const secretMerged = mergeViewPreferencesThreeWay(normalizeViewPreferences({}), normalizeViewPreferences({}), secretRemote);
        assert.equal(secretMerged.wereadIntegration.apiKey, "", "远端 apiKey 不得参与合并");
        assert.notEqual(secretMerged.wereadIntegration.hasApiKey, true, "远端 hasApiKey 标记不得参与合并");
        assert.equal(secretMerged.wereadIntegration.notesItemId, "20260101000000-notes01", "非敏感绑定仍按远端更新");
    });

    section("旧版字段", () => {
        // 另一版本写入、本版不认识的偏好键随桶保留；敏感键先剥离。
        const oldBucket = {
            groupMode: "group",
            futurePilotFlag: {kept: true},
            legacyPinnedDeck: "card-deck",
            density: "compact",
            wereadApiKey: "wrk-gh7-never-real",
            apiKey: "sk-gh7-never-real",
            futureSecretBox: {apiKey: "sk-gh7-never-real"},
        };
        const normalizedOld = normalizeViewPreferences(oldBucket);
        const toSave = {...normalizedOld};
        vault.preserveUnknownPreferenceFields(toSave, oldBucket);
        assert.deepEqual(toSave.futurePilotFlag, {kept: true}, "未知字段写入后仍在");
        assert.equal(toSave.legacyPinnedDeck, "card-deck", "旧版遗留字段不被删除");
        assert.equal(toSave.density, "compact", "已退役字段由另一版本写回时不被本版删掉");
        assert.ok(!("wereadApiKey" in toSave) && !("apiKey" in toSave), "未知敏感键不得随桶保留");
        assert.ok(!JSON.stringify(toSave).includes("sk-gh7-never-real"), "嵌套敏感值不得落盘");
        for (const key of Object.keys(DEFAULT_VIEW_PREFERENCES)) {
            assert.ok(key in toSave, `本版已知字段 ${key} 不得丢失`);
        }
        assert.equal(normalizeViewPreferences(JSON.parse(JSON.stringify(toSave))).groupMode, "group", "重新读取后已知值不变");
        const safeTarget = {};
        vault.preserveUnknownPreferenceFields(safeTarget, undefined);
        assert.deepEqual(safeTarget, {}, "没有远端桶时不着墨");
        // 负向：未知字段透传不能覆盖本版已合并的已知字段。
        const guarded = {groupMode: "priority"};
        vault.preserveUnknownPreferenceFields(guarded, {groupMode: "none", extraFlag: 1});
        assert.equal(guarded.groupMode, "priority", "已知字段不被未知字段透传覆盖");
        assert.equal(guarded.extraFlag, 1, "未知字段仍被带回");
    });

    section("快照并回", () => {
        // 旧快照缺新字段时，本机新字段与拒绝语义不丢；旧 Key 不进结果。
        const localPrefs = normalizeViewPreferences({
            groupMode: "group",
            lifelogJournal: {enabled: true, includeSkip: false, sectionHeader: "打卡", choice: "on"},
            reportSections: {events: false, completion: false, items: false, baseline: false, highlights: false, deviations: false},
            diaryReport: {enabled: true, docId: "20260101000000-diary01"},
        });
        const oldVaultPreferences = {
            appearance: "dark",
            palette: "forest",
            heatmapTheme: "classic-green",
            savedViews: [view("v9", "旧快照视图")],
            wereadBindings: {itemId: "reading", thresholdMinutes: 15, notesItemId: "20260101000000-notes01"},
            wereadIntegration: {apiKey: "wrk-gh7-never-real", hasApiKey: true, enabled: true, itemId: "reading"},
            legacyPinnedDeck: "card-deck",
        };
        const imported = vault.mergeCheckinVaultPreferences(localPrefs, oldVaultPreferences);
        assert.equal(imported.appearance, "dark", "旧快照的非默认显示设置并回");
        assert.deepEqual(imported.reportSections, localPrefs.reportSections, "旧快照没有的报告区块不丢");
        assert.equal(imported.lifelogJournal.choice, "on", "旧快照没有的 LifeLog 选择不丢");
        assert.equal(imported.diaryReport.docId, "20260101000000-diary01", "本机日记绑定不丢");
        assert.equal(imported.wereadIntegration.itemId, "reading", "非敏感绑定并回");
        assert.equal(imported.wereadIntegration.apiKey, "", "快照里的 Key 不参与");
        assert.notEqual(imported.wereadIntegration.hasApiKey, true, "快照里的凭据标记不参与");
        assert.ok(imported.savedViews.some((entry) => entry.id === "v9"), "旧快照视图并入");
    });

    if (failures.length > 0) {
        console.error(`❌ gh7-prefs-pilot：${failures.length} 项未达标`);
        for (const failure of failures) console.error(` - ${failure}`);
        process.exitCode = 1;
    } else {
        console.log("✅ gh7-prefs-pilot：离线删除/设备布局/敏感配置/旧版字段/快照并回 全部通过。");
    }
} finally {
    try { fs.rmSync(outDir, {recursive: true, force: true}); } catch { /* ignore */ }
}
