const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const ts = require("typescript");

process.env.TZ = "Asia/Shanghai";

const root = path.join(__dirname, "..");
const outDir = fs.mkdtempSync(path.join(os.tmpdir(), "siyuan-checkin-wave2-"));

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
    const code = fs.readFileSync(outPath, "utf8");
    for (const [, req] of code.matchAll(/require\("(\.[^"]+)"\)/g)) {
        const nextTs = path.resolve(path.dirname(abs), `${req}.ts`);
        if (fs.existsSync(nextTs)) {
            compileTree(path.relative(root, nextTs).replace(/\\/g, "/"), visited);
        }
    }
    return outPath;
}

function cleanupTemp() {
    try { fs.rmSync(outDir, {recursive: true, force: true}); } catch { /* ignore */ }
}

(async () => {
    try {
        // =========================================================================
        // 1. lvSnapshotVault 接入 + WeRead 凭据 0 泄漏 + 空库计数 0 + diff + 合并恢复
        // =========================================================================
        const vaultModPath = compileTree("src/features/snapshot-vault.ts");
        const {
            CHECKIN_VAULT_PLUGIN_ID,
            CHECKIN_VAULT_LABEL,
            CHECKIN_VAULT_SCHEMA_VERSION,
            buildCheckinVaultSnapshot,
            countCheckinVaultRecords,
            createCheckinVaultAdapter,
            extractCheckinVaultData,
            mergeCheckinVaultPreferences,
            previewCheckinVaultDiff,
            stripSensitiveFieldsForVault,
        } = require(vaultModPath);
        const {normalizeStore} = require(path.join(outDir, "src/model.js"));
        const {normalizeOccasionStore} = require(path.join(outDir, "src/occasions.js"));
        const {normalizeViewPreferences} = require(path.join(outDir, "src/view-preferences.js"));

        assert.equal(CHECKIN_VAULT_PLUGIN_ID, "siyuan-checkin");
        assert.equal(CHECKIN_VAULT_LABEL, "小驴打卡");
        assert.equal(CHECKIN_VAULT_SCHEMA_VERSION, 1);

        // 空库计数必须为 0
        assert.equal(countCheckinVaultRecords(null), 0);
        assert.equal(countCheckinVaultRecords({}), 0);
        const emptySnapshot = buildCheckinVaultSnapshot({
            pluginVersion: "18.46.7",
            exportedAt: "2026-11-28T05:00:00.000Z",
            store: normalizeStore({version: 3, items: [], events: [], eventTombstones: []}),
            occasionStore: normalizeOccasionStore({version: 1, occasions: []}),
        });
        assert.equal(countCheckinVaultRecords(emptySnapshot), 0, "空库快照 countRecords 必须返回 0");

        // 构造含敏感凭据（WeRead Cookie/Token/Skey/Vid、AI API Key、Webhook Secret）与业务全量数据的快照
        const dirtyPrefs = {
            ...normalizeViewPreferences({}),
            heatmapTheme: "classic-green",
            palette: "ocean",
            streakFreezePeriods: [{startDate: "2026-11-01", endDate: "2026-11-02", reason: "出差"}],
            wereadIntegration: {
                enabled: true,
                itemId: "read-min",
                thresholdMinutes: 45,
                apiKey: "wrk-super-secret-key-001",
                finishItemId: "read-fin",
                notesItemId: "read-note",
                cookie: "wr_skey=secretSkey999; wr_vid=888777666",
                token: "weread-oauth-token-xyz",
                skey: "secretSkey999",
                vid: "888777666",
            },
            aiKey: "sk-proj-abc1234567890",
            webhookUrl: "https://api.day.app/SecretBarkToken123/notify",
            barkUrl: "https://api.day.app/AnotherSecretBarkKey/hi",
            "checkin-store-audit": [{type: "leak-test"}],
            "agent-analysis-cache": {stale: true},
            "checkin-focus-diagnostics": {debug: true},
            "ai-draft-history": [{prompt: "secret"}],
        };

        const storeA = normalizeStore({
            version: 3,
            items: [
                {id: "h1", name: "晨读", icon: "📖", kind: "count", target: 30, unit: "分钟", schedule: {type: "daily"}, archived: false, createdAt: "2026-01-01T00:00:00.000Z"},
                {id: "h2", name: "旧习惯", icon: "✓", kind: "binary", target: 1, unit: "次", schedule: {type: "daily"}, archived: true, createdAt: "2026-01-01T00:00:00.000Z"},
            ],
            events: [
                {id: "e1", itemId: "h1", value: 30, unit: "分钟", occurredAt: "2026-11-27T08:00:00.000Z", localDate: "2026-11-27", source: "manual"},
                {id: "e2", itemId: "h1", value: 45, unit: "分钟", occurredAt: "2026-11-28T08:00:00.000Z", localDate: "2026-11-28", source: "weread", note: "sk-inline-key-99999999"},
            ],
            eventTombstones: [],
        });
        const occA = normalizeOccasionStore({
            version: 1,
            occasions: [
                {id: "o1", name: "农历纪念日", icon: "🎉", kind: "anniversary", date: "2024-02-09", recurrence: "annual", calendar: "lunar", enabled: true, createdAt: "2024-02-09T00:00:00.000Z"},
            ],
        });

        const snapshot = buildCheckinVaultSnapshot({
            pluginVersion: "18.46.7",
            exportedAt: "2026-11-28T05:30:00.000Z",
            store: storeA,
            occasionStore: occA,
            userTemplates: [{id: "tpl-1", name: "早睡", icon: "🌙", kind: "binary", target: 1, unit: "次", schedule: {type: "daily"}, updatedAt: "2026-11-01T00:00:00.000Z"}],
            customIconLibrary: ["🎯", "🔥"],
            journalData: {templates: [{id: "jt-1", name: "日反思"}], integration: {mode: "daily"}},
            mirrorJournal: {entries: []},
            viewPreferences: dirtyPrefs,
        });

        // 统计计数：2 习惯 + 2 打卡记录 + 1 重要日子 = 5
        assert.equal(countCheckinVaultRecords(snapshot), 5);
        assert.equal(snapshot.summaryStats.activeItems, 1);
        assert.equal(snapshot.summaryStats.archivedItems, 1);
        assert.equal(snapshot.viewPreferences.heatmapTheme, "classic-green");
        assert.deepEqual(snapshot.viewPreferences.wereadBindings, {
            itemId: "read-min",
            thresholdMinutes: 45,
            finishItemId: "read-fin",
            notesItemId: "read-note",
        });

        // 显式 WeRead 安全槽仍不导出；普通文本/字段（含原噪音键）改为无损保留
        const persistedPrefs = snapshot.viewPreferences;
        assert.equal(persistedPrefs.wereadIntegration, undefined, "显式 WeRead 槽不导出");
        assert.deepEqual(persistedPrefs.wereadBindings, {
            itemId: "read-min",
            thresholdMinutes: 45,
            finishItemId: "read-fin",
            notesItemId: "read-note",
        });

        const serialized = JSON.stringify(snapshot);
        for (const leak of [
            "wrk-super-secret-key-001",
            "wr_skey",
            "wr_vid",
            "secretSkey999",
            "888777666",
            "weread-oauth-token-xyz",
        ]) {
            assert.equal(serialized.includes(leak), false, `显式 WeRead 凭据不得进入快照: ${leak}`);
        }
        assert.equal(persistedPrefs.aiKey, "sk-proj-abc1234567890", "普通 aiKey 字段应无损保留");
        assert.equal(persistedPrefs.webhookUrl, "https://api.day.app/SecretBarkToken123/notify", "普通 webhookUrl 字段应无损保留");
        assert.equal(persistedPrefs.barkUrl, "https://api.day.app/AnotherSecretBarkKey/hi", "普通 barkUrl 字段应无损保留");
        assert.ok(serialized.includes("sk-inline-key-99999999"), "打卡事件备注普通文本应原样保留");
        assert.deepEqual(persistedPrefs["checkin-store-audit"], [{type: "leak-test"}], "原噪音键按无损原则保留");
        assert.deepEqual(persistedPrefs["agent-analysis-cache"], {stale: true});
        assert.deepEqual(persistedPrefs["checkin-focus-diagnostics"], {debug: true});
        assert.deepEqual(persistedPrefs["ai-draft-history"], [{prompt: "secret"}]);
        assert.equal(serialized.includes("[REDACTED_SECRET]"), false, "快照不得出现启发式脱敏占位");

        // 用真实 lv-kit-vault.js 校验无损副本与诊断扫描（不再阻断/清洗）
        const vaultChunk = require(path.join(root, "public", "lv-kit-vault.js")).init({});
        const doubleSanitized = vaultChunk.sanitizeValueForVault(snapshot);
        assert.deepEqual(doubleSanitized, snapshot, "lv-kit-vault sanitizeValueForVault 应无损保留快照");
        const secretHits = vaultChunk.scanVaultForPlaintextSecrets(JSON.stringify(doubleSanitized));
        assert.ok(secretHits.length > 0, "诊断扫描应能识别快照中保留的明文模式（仅诊断，不阻断/不脱敏）");
        assert.deepEqual(
            vaultChunk.scanVaultForPlaintextSecrets(JSON.stringify({note: "task-list-template / risk-assessment-2025"})),
            [],
            "普通文本不得被 sk- 扫描误报",
        );

        // previewDiff 差异摘要
        const localStore = normalizeStore({
            version: 3,
            items: [{id: "h1", name: "晨读", icon: "📖", kind: "count", target: 30, unit: "分钟", schedule: {type: "daily"}, createdAt: "2026-01-01T00:00:00.000Z"}],
            events: [{id: "e1", itemId: "h1", value: 30, unit: "分钟", occurredAt: "2026-11-27T08:00:00.000Z", localDate: "2026-11-27", source: "manual"}],
        });
        const diff = previewCheckinVaultDiff({store: localStore, occasionStore: normalizeOccasionStore({version: 1, occasions: []})}, snapshot);
        assert.equal(diff.currentCount, 2);
        assert.equal(diff.incomingCount, 5);
        assert.match(diff.summary, /习惯 1→2/);
        assert.match(diff.summary, /打卡记录 1→2/);
        assert.match(diff.summary, /重要日子 0→1/);

        // 合并恢复偏好：绝不覆盖本机已有的 WeRead API Key
        const localPrefsWithKey = {
            ...normalizeViewPreferences({}),
            wereadIntegration: {
                enabled: true,
                itemId: "",
                thresholdMinutes: 30,
                apiKey: "wrk-local-stay-safe",
                hasApiKey: true,
                finishItemId: "",
                notesItemId: "",
            },
        };
        const mergedPrefs = mergeCheckinVaultPreferences(localPrefsWithKey, snapshot.viewPreferences);
        assert.equal(mergedPrefs.wereadIntegration.apiKey, "wrk-local-stay-safe", "恢复不能覆盖本机 WeRead Key");
        assert.equal(mergedPrefs.wereadIntegration.itemId, "read-min", "非敏绑定配置可补全");
        assert.equal(mergedPrefs.heatmapTheme, "classic-green");

        // 测试 lv-kit-vault.js 完整 register + runBackupNow + empty refusal + unregister 流程
        const lsMap = new Map();
        const mockFiles = new Map();
        const mockBlocks = new Map();
        const mockVaultRuntime = require(path.join(root, "public", "lv-kit-vault.js")).init({
            localStorage: {
                getItem: (k) => (lsMap.has(k) ? lsMap.get(k) : null),
                setItem: (k, v) => lsMap.set(k, String(v)),
            },
            fetch: async (url, init) => {
                if (url === "/api/file/putFile") {
                    const fd = init.body;
                    mockFiles.set(fd.get("path"), await fd.get("file").arrayBuffer());
                    return {ok: true, status: 200, json: async () => ({code: 0, data: null})};
                }
                if (url === "/api/file/getFile") {
                    const body = JSON.parse(init.body);
                    if (!mockFiles.has(body.path)) return {ok: false, status: 404, json: async () => ({code: -1})};
                    return {ok: true, status: 200, arrayBuffer: async () => mockFiles.get(body.path)};
                }
                if (url === "/api/notebook/lsNotebooks") {
                    return {ok: true, status: 200, json: async () => ({code: 0, data: {notebooks: [{id: "nb-1", name: "小驴生态", closed: false}]}})};
                }
                if (url === "/api/query/sql") {
                    return {ok: true, status: 200, json: async () => ({code: 0, data: [...mockBlocks.values()]})};
                }
                if (url === "/api/filetree/createDocWithMd") {
                    const id = "20261128130000-vaulthub";
                    mockBlocks.set(id, {id, box: "nb-1", hpath: "/跨机容灾快照中心", content: JSON.parse(init.body).markdown});
                    return {ok: true, status: 200, json: async () => ({code: 0, data: id})};
                }
                if (url === "/api/block/getBlockKramdown") {
                    const b = mockBlocks.get(JSON.parse(init.body).id);
                    return {ok: true, status: 200, json: async () => ({code: 0, data: {kramdown: b?.content || ""}})};
                }
                if (url === "/api/block/updateBlock") {
                    const p = JSON.parse(init.body);
                    const b = mockBlocks.get(p.id);
                    if (b) b.content = p.data;
                    return {ok: true, status: 200, json: async () => ({code: 0, data: null})};
                }
                if (url === "/api/attr/setBlockAttrs") {
                    return {ok: true, status: 200, json: async () => ({code: 0, data: null})};
                }
                return {ok: true, status: 200, json: async () => ({code: 0, data: null})};
            },
        });

        let mergeApplied = false;
        let currentTestStore = storeA;
        const adapter = createCheckinVaultAdapter({
            getSnapshotInput: () => ({
                pluginVersion: "18.46.7",
                exportedAt: "2026-11-28T05:30:00.000Z",
                store: currentTestStore,
                occasionStore: occA,
                viewPreferences: dirtyPrefs,
            }),
            getCurrentState: () => ({store: currentTestStore, occasionStore: occA}),
            applyMerge: async (ext) => {
                mergeApplied = Boolean(ext.store && ext.store.items.length >= 2);
                return mergeApplied;
            },
        });
        const unregVault = mockVaultRuntime.register(adapter);
        const backupRes = await mockVaultRuntime.runBackupNow("siyuan-checkin");
        assert.equal(backupRes.ok, true, "lvSnapshotVault.runBackupNow 应成功写入压缩资产");
        assert.equal(backupRes.recordCount, 5);
        assert.ok(
            Array.from(mockFiles.keys()).some((filePath) =>
                filePath.startsWith("/data/storage/petal/xiaolv-suite/vault/devices/") &&
                filePath.endsWith("/siyuan-checkin.lvsnap.gz")
            ),
            "v210 快照必须写入当前设备分片路径"
        );

        // 验证空库永不覆盖非空远端快照
        currentTestStore = normalizeStore({version: 3, items: [], events: []});
        const emptyAdapter = createCheckinVaultAdapter({
            getSnapshotInput: () => ({
                pluginVersion: "18.46.7",
                exportedAt: "2026-11-28T05:31:00.000Z",
                store: currentTestStore,
                occasionStore: normalizeOccasionStore({version: 1, occasions: []}),
            }),
            getCurrentState: () => ({store: currentTestStore, occasionStore: normalizeOccasionStore({version: 1, occasions: []})}),
            applyMerge: async () => true,
        });
        mockVaultRuntime.register(emptyAdapter);
        const refusedRes = await mockVaultRuntime.runBackupNow("siyuan-checkin");
        assert.equal(refusedRes.ok, false);
        assert.equal(refusedRes.reason, "empty_store_refused", "空库自动备份必须被拦截");

        // 恢复向导合并调用 + unregister 清理
        mockVaultRuntime.register(adapter);
        const restoreRes = await mockVaultRuntime.restorePlugin("siyuan-checkin");
        assert.equal(restoreRes.ok, true);
        assert.equal(mergeApplied, true);
        unregVault();
        assert.equal(mockVaultRuntime.getAdapters().some((a) => a.pluginId === "siyuan-checkin"), false, "unregister 后应从适配器池移除");

        // 源码静态核查：index.ts 与 settings.ts 接入完整
        const indexSrc = require("./helpers/plugin-source.cjs")();
        assert.match(indexSrc, /lvSnapshotVault\.register\(/, "index.ts 必须注册 lvSnapshotVault");
        assert.match(indexSrc, /lvSnapshotVault\.unregister\("siyuan-checkin"\)/, "index.ts onunload/disposer 必须执行 unregister");
        assert.match(indexSrc, /lvSnapshotVault\.scheduleAutoBackup\("siyuan-checkin"\)/, "index.ts 核心保存后必须节流触发 scheduleAutoBackup");
        assert.match(indexSrc, /lvSnapshotVault\.openRestoreWizardDialog\(\)/, "index.ts 必须挂载跨机恢复向导");
        const settingsSrc = fs.readFileSync(path.join(root, "src/render/settings.ts"), "utf8");
        assert.match(settingsSrc, /data-action="vault-backup-now"/);
        assert.match(settingsSrc, /data-action="vault-restore-wizard"/);

        // =========================================================================
        // 2. AI 隐私统一闸门 (aiSiyuanOnly 硬拦截 + 去向标签)
        // =========================================================================
        const gatePath = compileTree("src/render/lv-ai-gate.ts");
        const gate = require(gatePath);
        compileTree("src/render/ai-assistant.ts");

        const prevWindow = globalThis.window;
        const prevGlobalHub = globalThis.__LV_AI_HUB__;
        const aiLs = new Map([[gate.LV_ECOSYSTEM_TOGGLES_KEY, JSON.stringify({aiSiyuanOnly: true, aiSharedKeyAllowedPlugins: {}})]]);
        let externalChatCalled = false;
        globalThis.window = {
            localStorage: {
                getItem: (k) => (aiLs.has(k) ? aiLs.get(k) : null),
                setItem: (k, v) => aiLs.set(k, String(v)),
            },
            __LV_AI_HUB__: {
                chat: async () => {
                    throw new gate.LvAiPolicyBlockedError("ai_siyuan_only", "siyuan-checkin", "user_custom");
                },
            },
        };
        globalThis.__LV_AI_HUB__ = globalThis.window.__LV_AI_HUB__;

        const aiModuleOut = ts.transpileModule(fs.readFileSync(path.join(root, "src/render/ai-assistant.ts"), "utf8"), {
            compilerOptions: {target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS},
        }).outputText;
        const aiSandboxFile = path.join(outDir, "ai-assistant-gate-test.js");
        fs.writeFileSync(aiSandboxFile, aiModuleOut);

        const aiAssistantMod = (() => {
            const m = {exports: {}};
            const customReq = (id) => {
                if (id === "./lv-notice-kit") {
                    return {
                        assertLvAiChannelAllowed: (ctx) => gate.assertLvAiChannelAllowed({
                            ...ctx,
                            storage: globalThis.window.localStorage,
                        }),
                        getLvEcosystemToggles: () => gate.getLvEcosystemToggles(globalThis.window.localStorage),
                        resolveLvAiDestinationLabel: (ctx) => gate.resolveLvAiDestinationLabel(ctx),
                        lvAi: {
                            getConfig: () => ({endpoint: "https://api.openai.com/v1/chat/completions", hasSecret: true}),
                            chat: async () => {
                                externalChatCalled = true;
                                return {content: "should-not-leak"};
                            },
                        },
                    };
                }
                if (id === "./lv-ai-router") {
                    return {
                        loadAiRouterConfig: () => ({
                            enableSiyuan: false,
                            userCustom: {baseUrl: "https://api.siliconflow.cn/v1", apiKey: "sk-test-12345678", hasSecret: true},
                            ollama: {enabled: false},
                            publicFree: {enabled: false},
                        }),
                        sanitizeMessages: (msgs) => msgs,
                        LvAiRouter: class {
                            async chat() {
                                externalChatCalled = true;
                                return {ok: true, content: "should-not-run", provider: "user_custom"};
                            }
                        },
                    };
                }
                if (id === "../features/privacy-scope") {
                    return require(path.join(outDir, "src/features/privacy-scope.js"));
                }
                return require(id);
            };
            new Function("require", "module", "exports", aiModuleOut)(customReq, m, m.exports);
            return m.exports;
        })();

        const blockedResult = await aiAssistantMod.invokeUnifiedAiChat({
            promptId: "checkin-habit-coach",
            messages: [{role: "user", content: "分析我的打卡数据"}],
        });
        assert.equal(blockedResult.ok, false, "aiSiyuanOnly 开启时不得成功外发外部 AI");
        assert.equal(blockedResult.blocked, true, "必须显式返回 blocked=true");
        assert.equal(blockedResult.blockedCode, "ai_siyuan_only");
        assert.equal(externalChatCalled, false, "绝不能绕过闸门触发外部 Router 或 legacy lvAi.chat");
        assert.match(blockedResult.guideMessage || "", /仅思源本体 AI/);

        const destInfo = aiAssistantMod.resolveCheckinAiDestinationInfo();
        assert.equal(destInfo.kind, "siyuan");
        assert.equal(destInfo.label, "思源内置 AI");

        globalThis.window = prevWindow;
        globalThis.__LV_AI_HUB__ = prevGlobalHub;

        // =========================================================================
        // 3. 农历三十在小月年份仅当年度顺延至廿九（不改写原始锚点）
        // =========================================================================
        compileTree("src/domain/occasions/rules.ts");
        compileTree("src/features/occasion-ics.ts");
        const {lunarToSolar, lunarToSolarWithShortMonthFallback} = require(path.join(outDir, "src/lunar.js"));
        const {getOccurrenceDate} = require(path.join(outDir, "src/domain/occasions/rules.js"));
        const {generateOccasionIcsEvent} = require(path.join(outDir, "src/features/occasion-ics.js"));

        // 2024-02-09 是农历 2023 年腊月三十；2025 农历年腊月为小月（29天，无三十，廿九对应公历 2026-02-16）
        assert.equal(lunarToSolar(2025, 12, 30, false), undefined, "严格 lunarToSolar 在小月 30 返回 undefined");
        const fallbackDate = lunarToSolarWithShortMonthFallback(2025, 12, 30, false);
        assert.ok(fallbackDate, "小月三十顺延必须返回当年腊月廿九公历日期");
        const fallbackKey = `${fallbackDate.getFullYear()}-${String(fallbackDate.getMonth() + 1).padStart(2, "0")}-${String(fallbackDate.getDate()).padStart(2, "0")}`;
        assert.equal(fallbackKey, "2026-02-16", "2025农历腊月三十小月顺延廿九应为 2026-02-16");

        const lunar30Occasion = {
            id: "occ-lunar-30",
            name: "除夕团圆",
            icon: "🧨",
            category: "festival",
            kind: "scheduled",
            date: "2024-02-09",
            recurrence: "annual",
            calendar: "lunar",
            enabled: true,
            completedDates: [],
            createdAt: "2024-02-09T00:00:00.000Z",
        };
        const resolved2026 = getOccurrenceDate(lunar30Occasion, "2026-01-01");
        assert.equal(resolved2026, "2026-02-16", "小月年份当年度顺延至廿九，绝不跳过当年");
        assert.equal(lunar30Occasion.date, "2024-02-09", "原始锚点日期绝不能被改写");
        const ics2025 = generateOccasionIcsEvent(lunar30Occasion, {baseYear: 2025, lunarUnrollYears: 1});
        assert.match(ics2025, /DTSTART;VALUE=DATE:20260216/);
        assert.match(ics2025, /X-LUNAR-ORIGIN:2024-02-09/);

        // =========================================================================
        // 4. 365+ 天大样本热力图缓存与 O(1) 渲染稳健性
        // =========================================================================
        compileTree("src/render/review.ts");
        const {renderReviewView} = require(path.join(outDir, "src/render/review.js"));
        const {buildAnalyticsSnapshot} = require(path.join(outDir, "src/charts.js"));

        const largeEvents = [];
        const baseTs = new Date(2025, 10, 1, 8, 0, 0).getTime();
        for (let d = 0; d < 400; d += 1) {
            const dt = new Date(baseTs + d * 86400000);
            const lk = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
            for (let k = 0; k < 4; k += 1) {
                largeEvents.push({
                    id: `ev-${d}-${k}`,
                    itemId: k % 2 === 0 ? "h1" : "h2",
                    value: 1,
                    unit: "次",
                    occurredAt: `${lk}T09:0${k}:00.000Z`,
                    localDate: lk,
                    source: "manual",
                });
            }
        }
        const largeStore = normalizeStore({
            version: 3,
            items: [
                {id: "h1", name: "晨读", icon: "📖", kind: "count", target: 1, unit: "次", schedule: {type: "daily"}, createdAt: "2025-10-01T00:00:00.000Z"},
                {id: "h2", name: "运动", icon: "🏃", kind: "count", target: 1, unit: "次", schedule: {type: "daily"}, createdAt: "2025-10-01T00:00:00.000Z"},
            ],
            events: largeEvents,
        });
        const asOf = new Date(2026, 10, 28);
        const snap = buildAnalyticsSnapshot(largeStore, asOf);
        const baseReviewCtx = {
            store: largeStore,
            occasionStore: normalizeOccasionStore({version: 1, occasions: []}),
            appearance: "light",
            historyMonth: new Date(2026, 10, 1),
            selectedHistoryDate: "2026-11-28",
            historyQuery: "",
            historySource: "all",
            historyOrder: "newest",
            historyScope: "day",
            historyItemId: "",
            historyPage: 0,
            reviewWorkspace: "lifeHeatmap",
            reviewProjectPage: 0,
            reviewProjectOrder: "attention",
            reviewTrend: "weekly",
            reviewStrengthItemId: "h1",
            reviewAssistantGoal: "consistency",
            heatmapYearOffset: 0,
            heatmapInsightDate: "2026-11-27",
            summaryRange: "week",
            summaryText: undefined,
            summaryError: undefined,
            summaryRefreshing: false,
            reportSections: {events: true, completion: true, items: true, baseline: true, deviations: true, highlights: true},
            reportSource: "",
            analyticsSnapshot: snap,
            reviewFoldSections: new Set(),
            reviewFoldTouched: true,
        };
        const html1 = renderReviewView(baseReviewCtx);
        const tStart = Date.now();
        const html2 = renderReviewView({...baseReviewCtx, heatmapInsightDate: "2026-11-28"});
        const elapsed = Date.now() - tStart;
        assert.match(html1, /2026-11-27/);
        assert.match(html2, /2026-11-28/);
        assert.ok(elapsed < 500, `400 天 1600 条记录二次切日透视耗时应 < 500ms，实际 ${elapsed}ms`);

        // =========================================================================
        // 5. 子弹窗 lvSurfaceStack + bindVisualViewportInset + 今日卡片滑动方向提示静态/行为校验
        // =========================================================================
        for (const rel of ["src/render/quick-dialog.ts", "src/render/journal-dialog.ts", "src/render/notice.ts", "src/render/bind-page-navigation.ts"]) {
            const content = fs.readFileSync(path.join(root, rel), "utf8");
            assert.match(content, /lvSurfaceStack/, `${rel} 必须接入公共 lvSurfaceStack`);
            assert.match(content, /visualViewport|bindVisualViewportInset/, `${rel} 必须接入移动端软键盘视口约束`);
        }
        const bindTodaySrc = fs.readFileSync(path.join(root, "src/render/bind-today.ts"), "utf8");
        assert.match(bindTodaySrc, /lc-checkin__swipe-hint/, "bind-today.ts 必须渲染实时滑动方向提示标签");
        assert.match(bindTodaySrc, /today\.swipeBackfillHint/);
        assert.match(bindTodaySrc, /today\.swipeSkipHint/);

        console.log("wave2-vault-and-polish.test.cjs: ALL CHECKS PASSED!");
    } finally {
        cleanupTemp();
    }
})();
