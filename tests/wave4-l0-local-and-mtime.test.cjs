/*
 * Wave 4（topic#202）checkin L0 本地存储迁移与 CalVer mtime 单一公式回归：
 * 1. FOCUS_DIAGNOSTICS / AGENT_ANALYSIS_CACHE 经 lv-storage-layers L0b 本地层读写，L0 优先；
 * 2. 旧同步盘 petal/ 值保留兼容读并一次性迁入 L0，新写入不落同步目录；
 * 3. 设置页导出/旧备份还原/失败回滚分支保持旧备份兼容读且不再 host.saveData 到同步目录；
 * 4. 旧备份 Envelope 键名/storageKey 兼容；
 * 5. webpack CalVer mtime 采用 lastDay + (patch - lastDay)*2s 单调公式（不跨年、同月单调）。
 */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const ts = require("typescript");
const vm = require("node:vm");

const root = path.join(__dirname, "..");
const outDir = fs.mkdtempSync(path.join(os.tmpdir(), "siyuan-checkin-wave4-l0-"));

function compile(relPath) {
    const srcPath = path.join(root, relPath);
    const outPath = path.join(outDir, relPath.replace(/\.ts$/, ".js"));
    fs.mkdirSync(path.dirname(outPath), {recursive: true});
    const code = ts.transpileModule(fs.readFileSync(srcPath, "utf8"), {
        compilerOptions: {target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS},
        fileName: relPath,
    }).outputText.replace(/^require\("[^"]+\.scss"\);\s*$/gm, "");
    fs.writeFileSync(outPath, code);
    return outPath;
}

function compileTree(relPath, visited = new Set()) {
    const abs = path.resolve(root, relPath);
    if (visited.has(abs) || !fs.existsSync(abs)) return;
    visited.add(abs);
    const rel = path.relative(root, abs).replace(/\\/g, "/");
    const outPath = compile(rel);
    for (const [, req] of fs.readFileSync(outPath, "utf8").matchAll(/require\("(\.[^"]+)"\)/g)) {
        const nextTs = path.resolve(path.dirname(abs), `${req}.ts`);
        if (fs.existsSync(nextTs)) compileTree(path.relative(root, nextTs).replace(/\\/g, "/"), visited);
    }
}

const cleanup = () => { try { fs.rmSync(outDir, {recursive: true, force: true}); } catch { /* ignore */ } };

(async () => {
    try {
        compileTree("src/storage/l0-local.ts");
        compile("src/backup-envelope.ts");
        const l0 = require(path.join(outDir, "src", "storage", "l0-local.js"));
        const envelope = require(path.join(outDir, "src", "backup-envelope.js"));

        /* 1) 常量与本地层作用域 */
        assert.equal(l0.CHECKIN_L0_PLUGIN_ID, "siyuan-checkin");
        assert.equal(l0.CHECKIN_L0_KEY_FOCUS_DIAGNOSTICS, "checkin-focus-diagnostics");
        assert.equal(l0.CHECKIN_L0_KEY_AGENT_ANALYSIS, "agent-analysis-history.json");
        assert.equal(l0.isCheckinL0Key("checkin-focus-diagnostics"), true);
        assert.equal(l0.isCheckinL0Key("agent-analysis-history.json"), true);
        assert.equal(l0.isCheckinL0Key("checkin-store"), false);
        const layer = l0.createCheckinL0Layer({indexedDB: null});
        assert.equal(layer.pluginId, "siyuan-checkin");
        assert.equal(layer.usingMemoryFallback, true, "IndexedDB 不可用时 L0b 必须自动内存降级");
        assert.equal(layer.maxBytes, 20 * 1024 * 1024, "L0b 默认上限 20MB 不放松");

        /* 2) 两桶本地读写往返 + L0 优先不触达旧同步盘 */
        const focusRaw = JSON.stringify({schemaVersion: 2, issues: [{reason: "write-failed", at: "2026-12-30T00:00:00.000Z", identity: "focus-1", count: 2}], resolvedIdentities: ["focus-0", "focus-1"]});
        await l0.saveCheckinLocalValue(l0.CHECKIN_L0_KEY_FOCUS_DIAGNOSTICS, focusRaw, layer);
        assert.equal(await l0.loadCheckinLocalValue(l0.CHECKIN_L0_KEY_FOCUS_DIAGNOSTICS, undefined, layer), focusRaw);
        const history = [{asOf: "2026-12-30", generatedAt: "2026-12-30T01:00:00.000Z", text: "analysis snapshot", range: "week", source: "agent"}];
        await l0.saveCheckinLocalValue(l0.CHECKIN_L0_KEY_AGENT_ANALYSIS, history, layer);
        let legacyCalls = 0;
        const fromLocal = await l0.loadCheckinLocalValue(l0.CHECKIN_L0_KEY_AGENT_ANALYSIS, () => { legacyCalls += 1; return []; }, layer);
        assert.deepEqual(fromLocal, history, "本地已有 AI 分析历史时必须直接返回本地值");
        assert.equal(legacyCalls, 0, "本地命中时不得读取旧同步盘");

        /* 3) 旧同步盘兼容读 + 一次性迁入 L0；空值/异常不污染本地 */
        const freshFocus = l0.createCheckinL0Layer({indexedDB: null});
        const legacyFocus = JSON.stringify({schemaVersion: 2, issues: [], resolvedIdentities: ["legacy-resolution"]});
        let joins = 0;
        assert.equal(await l0.loadCheckinLocalValue(l0.CHECKIN_L0_KEY_FOCUS_DIAGNOSTICS, () => { joins += 1; return legacyFocus; }, freshFocus), legacyFocus, "L0 为空时必须兼容读取旧同步盘值");
        assert.equal(await freshFocus.get(l0.CHECKIN_L0_KEY_FOCUS_DIAGNOSTICS), legacyFocus, "旧值应迁入 L0");
        assert.equal(await l0.loadCheckinLocalValue(l0.CHECKIN_L0_KEY_FOCUS_DIAGNOSTICS, () => { joins += 1; return "stale"; }, freshFocus), legacyFocus, "迁入后再次读取必须 L0 优先");
        assert.equal(joins, 1, "旧同步盘只回退读取一次");

        for (const missing of [undefined, null, ""]) {
            const l = l0.createCheckinL0Layer({indexedDB: null});
            assert.equal(await l0.loadCheckinLocalValue(l0.CHECKIN_L0_KEY_AGENT_ANALYSIS, () => missing, l), undefined, "旧同步盘缺失/空值视为无数据");
            assert.equal(await l.get(l0.CHECKIN_L0_KEY_AGENT_ANALYSIS), null, "缺失旧值不得写入 L0 占位");
        }
        const failing = l0.createCheckinL0Layer({indexedDB: null});
        assert.equal(await l0.loadCheckinLocalValue(l0.CHECKIN_L0_KEY_AGENT_ANALYSIS, async () => { throw new Error("legacy read failed"); }, failing), undefined, "旧同步盘读取异常必须安全回落空值");
        assert.equal(await failing.get(l0.CHECKIN_L0_KEY_AGENT_ANALYSIS), null);

        /* 4) 写入失败抛错（沿用调用方回滚/提示语义）；remove 清理本地 */
        const tiny = l0.createCheckinL0Layer({indexedDB: null, maxBytes: 16});
        await assert.rejects(() => l0.saveCheckinLocalValue(l0.CHECKIN_L0_KEY_FOCUS_DIAGNOSTICS, focusRaw, tiny), /CHECKIN_L0_WRITE_FAILED:too_large/, "超限写入必须显式抛错");
        const nextFocus = JSON.stringify({schemaVersion: 2, issues: [], resolvedIdentities: ["cleared"]});
        await l0.saveCheckinLocalValue(l0.CHECKIN_L0_KEY_FOCUS_DIAGNOSTICS, nextFocus, layer);
        assert.equal(await l0.loadCheckinLocalValue(l0.CHECKIN_L0_KEY_FOCUS_DIAGNOSTICS, undefined, layer), nextFocus);
        await l0.removeCheckinLocalValue(l0.CHECKIN_L0_KEY_FOCUS_DIAGNOSTICS, layer);
        assert.equal(await l0.loadCheckinLocalValue(l0.CHECKIN_L0_KEY_FOCUS_DIAGNOSTICS, undefined, layer), undefined, "remove 后本地无值且无 legacy 回落时返回 undefined");

        /* 5) 默认实例替换仅用于测试隔离，便于双端/多宿主共享同一 L0 实例 */
        const shared = l0.createCheckinL0Layer({indexedDB: null});
        l0.setCheckinL0LayerForTests(shared);
        await l0.saveCheckinLocalValue(l0.CHECKIN_L0_KEY_AGENT_ANALYSIS, [{asOf: "2026-12-30", generatedAt: "2026-12-30T02:00:00.000Z", text: "shared", range: "day", source: "agent"}]);
        assert.equal((await l0.loadCheckinLocalValue(l0.CHECKIN_L0_KEY_AGENT_ANALYSIS)).length, 1, "两个端共享同一作用域本地层实例");
        l0.setCheckinL0LayerForTests(undefined);

        /* 6) 生产接线：CheckinPlugin 覆盖 loadData/saveData/removeData 路由，settings-bind 显式写本地区并保留旧备份兼容读 */
        const indexSource = fs.readFileSync(path.join(root, "src", "index.ts"), "utf8");
        assert.match(indexSource, /async loadData\(storageName: string\): Promise<any> \{[\s\S]*?isCheckinL0Key\(storageName\)[\s\S]*?loadCheckinLocalValue\(storageName, \(\) => super\.loadData\(storageName\)\)/, "CheckinPlugin.loadData 必须本地优先并兼容 super.loadData 旧同步盘");
        assert.match(indexSource, /async saveData\(storageName: string, content: any\): Promise<any> \{[\s\S]*?isCheckinL0Key\(storageName\)[\s\S]*?saveCheckinLocalValue\(storageName, content\)/, "CheckinPlugin.saveData 对迁移键只写 L0 本地层");
        assert.match(indexSource, /async removeData\(storageName: string\): Promise<any> \{[\s\S]*?isCheckinL0Key\(storageName\)[\s\S]*?removeCheckinLocalValue\(storageName\)/, "CheckinPlugin.removeData 对迁移键清理 L0");

        const settingsSource = fs.readFileSync(path.join(root, "src", "render", "settings-bind.ts"), "utf8");
        assert.ok(!settingsSource.includes("host.saveData(FOCUS_DIAGNOSTICS_STORAGE_NAME"), "备份还原/回滚不再把专注诊断写回同步目录");
        assert.ok(!settingsSource.includes("host.saveData(AGENT_ANALYSIS_CACHE_KEY"), "备份还原/回滚不再把 AI 分析历史写回同步目录");
        assert.match(settingsSource, /loadCheckinLocalValue\(\s*FOCUS_DIAGNOSTICS_STORAGE_NAME,\s*\(\) => host\.loadData\(FOCUS_DIAGNOSTICS_STORAGE_NAME\)/, "导出/还原前快照必须本地优先并兼容读取旧同步盘专注诊断");
        assert.match(settingsSource, /saveCheckinLocalValue\(FOCUS_DIAGNOSTICS_STORAGE_NAME, rawDiag\);/, "旧备份专注诊断桶还原必须写入 L0 本地区");
        assert.match(settingsSource, /saveCheckinLocalValue\(AGENT_ANALYSIS_CACHE_KEY, nextAnalysis\);/, "旧备份 AI 分析桶还原必须写入 L0 本地区");
        assert.match(settingsSource, /saveCheckinLocalValue\(AGENT_ANALYSIS_CACHE_KEY, previousAnalysisHistory\);/, "失败回滚 AI 分析历史必须写回 L0 本地区");
        assert.match(settingsSource, /if \(previousFocusDiagRaw !== undefined\) await saveCheckinLocalValue\(FOCUS_DIAGNOSTICS_STORAGE_NAME, previousFocusDiagRaw\);/, "失败回滚专注诊断必须写回 L0 本地区");

        /* 7) 旧备份 Envelope 键名/storageKey 保持兼容 */
        const oldEnvelope = {
            envelopeVersion: 1,
            pluginVersion: "2026.12.60",
            exportedAt: 1798670000,
            buckets: {
                "checkin-store": {data: {version: 3, items: [], events: [], eventTombstones: []}, storageKey: "checkin-store", category: "main-store", masked: false},
                "checkin-focus-diagnostics": {data: legacyFocus, storageKey: "checkin-focus-diagnostics", category: "append", masked: false},
                "agent-analysis-cache": {data: history, storageKey: "agent-analysis-history.json", category: "append", masked: false},
            },
        };
        const preflight = envelope.preflightUnifiedBackup(JSON.stringify(oldEnvelope), {
            normalizeStore: (v) => ({version: 3, items: v?.items || [], events: v?.events || [], eventTombstones: []}),
            summarizeStore: () => ({itemCount: 0, eventCount: 0}),
        });
        assert.equal(preflight.format, "envelope");
        const focusPlan = preflight.bucketPlans.find((p) => p.key === "checkin-focus-diagnostics");
        const analysisPlan = preflight.bucketPlans.find((p) => p.key === "agent-analysis-cache");
        assert.equal(focusPlan.storageKey, "checkin-focus-diagnostics");
        assert.equal(analysisPlan.storageKey, "agent-analysis-history.json", "旧备份 storageKey 必须保持兼容");
        assert.equal(focusPlan.resolution, "merge");
        assert.equal(analysisPlan.resolution, "merge");
        const freshEnvelope = envelope.createBackupEnvelopeFromBuckets({
            pluginVersion: "2026.12.61",
            store: {version: 3, items: [], events: []},
            focusDiagnostics: legacyFocus,
            analysisCache: history,
            includeSensitive: false,
        });
        assert.equal(freshEnvelope.buckets["checkin-focus-diagnostics"].masked, true, "敏感桶默认遮罩语义不变");
        assert.equal(freshEnvelope.buckets["agent-analysis-cache"].masked, true, "AI 分析敏感桶默认遮罩语义不变");

        /* 8) CalVer mtime：lastDay + (patch - lastDay)*2s 单调公式，静态 2026-11-24 已退役 */
        const webpackSource = fs.readFileSync(path.join(root, "webpack.config.js"), "utf8");
        assert.ok(!webpackSource.includes("2026-11-24"), "静态 2026-11-24 时间戳必须退役");
        assert.match(webpackSource, /const RELEASE_ZIP_MTIME = resolveReleaseZipMtime\(pluginManifest\.version, process\.env\.SOURCE_DATE_EPOCH\);/, "webpack 必须按 plugin.json 版本解析确定性 mtime");
        const fnSource = webpackSource.match(/function resolveReleaseZipMtime\(version, sourceDateEpoch\) \{[\s\S]*?\n\}/);
        assert.ok(fnSource, "webpack 必须定义 resolveReleaseZipMtime(version, sourceDateEpoch)");
        const resolveMtime = vm.runInNewContext(`${fnSource[0]}\nresolveReleaseZipMtime`, {Date, process: {env: {}}});
        const iso = (version, epoch) => resolveMtime(version, epoch).toISOString();
        assert.equal(iso("2026.12.31", ""), "2026-12-31T12:00:00.000Z", "patch ≤ lastDay 落在当月当天 12:00Z");
        assert.equal(iso("2026.12.32", ""), "2026-12-31T12:00:02.000Z", "超月天数从当月最后一日按 2 秒单调递增");
        assert.equal(iso("2026.12.60", ""), "2026-12-31T12:00:58.000Z");
        assert.equal(iso("2026.12.61", ""), "2026-12-31T12:01:00.000Z", "2026.12.61 留在 2026-12-31 当月不跨年");
        assert.equal(iso("2026.11.61", ""), "2026-11-30T12:01:02.000Z", "短月按最后一日锚定并单调递增");
        assert.equal(iso("2027.1.1", ""), "2027-01-01T12:00:00.000Z");
        assert.ok(resolveMtime("2026.12.61", "").getTime() > resolveMtime("2026.12.60", "").getTime(), "同月序号递增 mtime 单调");
        assert.equal(iso("2026.12.61", "1700000000"), "2023-11-14T22:13:20.000Z", "SOURCE_DATE_EPOCH 优先");

        console.log("Wave 4 checkin L0 local storage & CalVer mtime regression passed.");
    } finally {
        cleanup();
    }
})().catch((error) => {
    console.error(error);
    cleanup();
    process.exitCode = 1;
});
