const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const ts = require("typescript");

const root = path.join(__dirname, "..");
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "siyuan-weread-secret-"));
const compilerOptions = {target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS};

function transpile(relPath) {
    const src = fs.readFileSync(path.join(root, relPath), "utf8");
    const dest = path.join(tempDir, relPath.replace(/\.ts$/, ".js"));
    fs.mkdirSync(path.dirname(dest), {recursive: true});
    fs.writeFileSync(dest, ts.transpileModule(src, {compilerOptions}).outputText);
    return dest;
}

transpile("src/types.ts");
transpile("src/date-keys.ts");
transpile("src/backup-envelope.ts");
transpile("src/features/adapter-constants.ts");
transpile("src/render/core/lv-runtime-v2.ts");
transpile("src/render/core/lv-http.ts");
transpile("src/render/core/lv-shared-slots.ts");
transpile("src/render/core/lv-host-readonly.ts");
transpile("src/render/core/lv-bounded-log.ts");
transpile("src/render/lv-secret-host.ts");
transpile("src/features/weread-secret.ts");

const {
    WEREAD_SECRET_SLOT,
    resolveWereadApiKey,
    saveWereadSecretToHost,
    stripWereadSecretFromPreferences,
} = require(path.join(tempDir, "src/features/weread-secret.js"));
const {getLvSecretHostService} = require(path.join(tempDir, "src/render/lv-secret-host.js"));
const {normalizeWereadIntegration} = require(path.join(tempDir, "src/features/adapter-constants.js"));
const {createBackupEnvelopeFromBuckets} = require(path.join(tempDir, "src/backup-envelope.js"));

(async () => {
    assert.equal(WEREAD_SECRET_SLOT, "lv_checkin_weread_api_key", "必须使用冻结槽位 lv_checkin_weread_api_key");

    // 1. stripWereadSecretFromPreferences 剥离明文，仅留状态位，不修改原对象
    const rawPrefs = {
        appearance: "light",
        wereadIntegration: {
            enabled: true,
            itemId: "read-1",
            thresholdMinutes: 30,
            apiKey: "wrk-secret-token-should-never-persist",
            finishItemId: "",
            notesItemId: "",
        },
    };
    const stripped = stripWereadSecretFromPreferences(rawPrefs);
    assert.equal(rawPrefs.wereadIntegration.apiKey, "wrk-secret-token-should-never-persist", "原内存对象不得被原地篡改");
    assert.equal(stripped.wereadIntegration.apiKey, "", "落盘前必须剥离 apiKey 明文");
    assert.equal(stripped.wereadIntegration.hasApiKey, true, "必须保留配置状态位 hasApiKey=true");
    assert.equal(
        stripWereadSecretFromPreferences({wereadIntegration: {enabled: false, itemId: "", thresholdMinutes: 30, apiKey: "", finishItemId: "", notesItemId: ""}}).wereadIntegration.hasApiKey,
        false,
        "未配置 Key 时状态位必须为 false"
    );

    // 2. createBackupEnvelopeFromBuckets 强制剥离 wereadIntegration.apiKey 明文
    const envelope = createBackupEnvelopeFromBuckets({
        pluginVersion: "18.46.7",
        store: {version: 3, items: [], events: [], eventTombstones: []},
        viewPreferences: rawPrefs,
    });
    const serializedEnvelope = JSON.stringify(envelope);
    assert.equal(serializedEnvelope.includes("wrk-secret-token-should-never-persist"), false, "多桶备份导出绝对禁止包含明文 WeRead apiKey");
    assert.equal(envelope.buckets["checkin-view-preferences"].data.wereadIntegration.apiKey, "");
    assert.equal(envelope.buckets["checkin-view-preferences"].data.wereadIntegration.hasApiKey, true);

    // 3. normalizeWereadIntegration 兼容已剥离明文但携带 hasApiKey=true 的配置，重载不误关联动
    const reloaded = normalizeWereadIntegration(stripped.wereadIntegration);
    assert.equal(reloaded.enabled, true, "已配置安全槽位 Key 且绑定项目时重载必须维持 enabled=true");
    assert.equal(reloaded.hasApiKey, true);
    assert.equal(reloaded.apiKey, "");

    // 4. saveWereadSecretToHost 与 resolveWereadApiKey 完整链路
    const prevWindow = globalThis.window;
    const setSecretsRequests = [];
    globalThis.window = {
        siyuan: {
            config: {
                secrets: {
                    items: [{name: "other_slot", value: "keep-me"}],
                },
            },
        },
    };
    try {
        let hostItems = [{name: "other_slot", value: "keep-me"}];
        const getConfRequests = [];
        const mockFetch = async (url, init) => {
            if (url === "/api/system/getConf") {
                getConfRequests.push(JSON.parse(init.body || "{}"));
                return {
                    ok: true,
                    status: 200,
                    json: async () => ({code: 0, data: {conf: {secrets: {items: hostItems.map((it) => ({...it}))}}}}),
                };
            }
            assert.equal(url, "/api/setting/setSecrets");
            const payload = JSON.parse(init.body);
            setSecretsRequests.push(payload);
            hostItems = payload.items.map((it) => ({...it}));
            return {
                ok: true,
                status: 200,
                json: async () => ({code: 0, data: {items: hostItems.map((it) => ({...it}))}}),
            };
        };

        const saveRes = await saveWereadSecretToHost("wrk-live-host-key-999", mockFetch);
        assert.equal(saveRes.ok, true);
        assert.equal(setSecretsRequests.length, 1);
        assert.equal(getConfRequests.length, 1, "写入前必须新鲜读取 getConf 合并其他槽位");
        const savedSlot = setSecretsRequests[0].items.find((it) => it.name === "lv_checkin_weread_api_key");
        assert.equal(savedSlot.value, "wrk-live-host-key-999");
        assert.equal(setSecretsRequests[0].items.find((it) => it.name === "other_slot").value, "keep-me");
        assert.equal(resolveWereadApiKey(undefined), "wrk-live-host-key-999", "resolveWereadApiKey 必须从 siyuan.config.secrets.items 回读");
        assert.equal(
            resolveWereadApiKey(undefined, {getSecret: (slot) => slot === "lv_checkin_weread_api_key" ? "wrk-via-plugin-api" : ""}),
            "wrk-via-plugin-api",
            "resolveWereadApiKey 优先支持 plugin.getSecret"
        );

        const clearRes = await saveWereadSecretToHost("", mockFetch);
        assert.equal(clearRes.ok, true);
        assert.equal(resolveWereadApiKey(undefined), "", "清空密钥后必须同步从秘密库移除");
        assert.equal(hostItems.some((it) => it.name === "other_slot" && it.value === "keep-me"), true, "清空本插件槽位不得影响其他槽位");

        // B4 并发回归：微信读书槽位与其他插件槽位交错写入，两槽位都必须保留
        {
            let concurrentItems = [{name: "base_slot", value: "keep-base"}];
            const concurrentFetch = async (url, init) => {
                await new Promise((r) => setTimeout(r, 6));
                if (url === "/api/system/getConf") {
                    await new Promise((r) => setTimeout(r, 6));
                    return {
                        ok: true,
                        status: 200,
                        json: async () => ({code: 0, data: {conf: {secrets: {items: concurrentItems.map((it) => ({...it}))}}}}),
                    };
                }
                assert.equal(url, "/api/setting/setSecrets");
                const payload = JSON.parse(init.body);
                concurrentItems = payload.items.map((it) => ({...it}));
                return {
                    ok: true,
                    status: 200,
                    json: async () => ({code: 0, data: {items: concurrentItems.map((it) => ({...it}))}}),
                };
            };
            const service = getLvSecretHostService();
            const otherSession = service.installSession("other-plugin", ["other_slot"]);
            try {
                const [wereadRes, otherRes] = await Promise.all([
                    saveWereadSecretToHost("wrk-interleaved", concurrentFetch),
                    otherSession.saveSlots({other_slot: "other-interleaved"}, {fetch: concurrentFetch, source: "concurrency-test"}),
                ]);
                assert.equal(wereadRes.ok, true);
                assert.equal(otherRes.ok, true);
                assert.equal(concurrentItems.find((it) => it.name === "base_slot")?.value, "keep-base");
                assert.equal(concurrentItems.find((it) => it.name === "lv_checkin_weread_api_key")?.value, "wrk-interleaved");
                assert.equal(concurrentItems.find((it) => it.name === "other_slot")?.value, "other-interleaved");
                assert.equal(concurrentItems.filter((it) => it.name === "lv_checkin_weread_api_key").length, 1);
                assert.equal(concurrentItems.filter((it) => it.name === "other_slot").length, 1);
            } finally {
                otherSession.dispose();
            }
            // 恢复 window 秘密快照，避免并发测试缓存影响后续断言
            globalThis.window.siyuan.config.secrets = {items: hostItems.map((it) => ({...it}))};
        }

        // setSecrets 挂起时必须有界超时并 abort 底层 fetch
        let aborted = false;
        let capturedSignal = null;
        const hangingFetch = (url, init) => {
            capturedSignal = init.signal;
            return new Promise((_, reject) => {
                init.signal.addEventListener("abort", () => {
                    aborted = true;
                    reject(Object.assign(new Error("aborted"), {name: "AbortError"}));
                });
            });
        };
        const started = Date.now();
        const timeoutRes = await saveWereadSecretToHost("wrk-timeout", hangingFetch, {timeoutMs: 20});
        assert.equal(timeoutRes.ok, false);
        assert.equal(aborted, true, "setSecrets 超时必须 abort 底层 fetch");
        assert.ok(capturedSignal instanceof AbortSignal);
        assert.ok(Date.now() - started < 1000, "超时后应立即返回失败结果");

        // T-W3-13：所有宿主只读信号统一经 isHostReadOnly 收口，返回原形状并拦截网络写入
        const readonlyHosts = [
            {siyuan: {isReadOnly: true}},
            {siyuan: {isPublish: true}},
            {siyuan: {isAdmin: false}},
            {siyuan: {config: {readonly: true}}},
            {siyuan: {config: {readOnly: true}}},
            {siyuan: {config: {isReadOnly: true}}},
            {siyuan: {config: {isAdmin: false}}},
            {isReadOnly: true},
            {isPublish: true},
            {isAdmin: false},
        ];
        for (const host of readonlyHosts) {
            globalThis.window = host;
            let called = 0;
            const blockedFetch = async () => { called += 1; throw new Error("readonly must not fetch"); };
            const blockedRes = await saveWereadSecretToHost("wrk-readonly-key", blockedFetch);
            assert.deepEqual(blockedRes, {ok: false, readOnlyFallback: true, reason: "readonly_or_non_admin"}, `只读宿主必须原样返回 readOnlyFallback 形状: ${JSON.stringify(host)}`);
            assert.equal(called, 0, `只读宿主不得触发网络写入: ${JSON.stringify(host)}`);
        }
        // 无 window 时回退 globalThis 宿主对象同样生效
        delete globalThis.window;
        globalThis.isPublish = true;
        try {
            let called = 0;
            const blockedRes = await saveWereadSecretToHost("wrk-readonly-global", async () => { called += 1; throw new Error("readonly must not fetch"); });
            assert.deepEqual(blockedRes, {ok: false, readOnlyFallback: true, reason: "readonly_or_non_admin"});
            assert.equal(called, 0);
        } finally {
            delete globalThis.isPublish;
            globalThis.window = {
                siyuan: {
                    config: {secrets: {items: hostItems.map((it) => ({...it}))}},
                },
            };
        }
    } finally {
        if (prevWindow === undefined) delete globalThis.window;
        else globalThis.window = prevWindow;
    }

    // 5. index.ts 生产接线静态守卫
    const indexSrc = require("./helpers/plugin-source.cjs")();
    assert.match(
        indexSrc,
        /private persistViewPreferences\([\s\S]*?const sanitizedPreferences = stripWereadSecretFromPreferences\(preferences\);[\s\S]*?this\.saveData\(VIEW_PREFERENCES_NAME, sanitizedPreferences\)/,
        "persistViewPreferences 落盘前必须剥离 WeRead apiKey 明文"
    );
    assert.match(
        indexSrc,
        /data-action='save-weread'[\s\S]*?saveWereadSecretToHost\(apiKey\)/,
        "save-weread 必须调用 saveWereadSecretToHost 写入 /api/setting/setSecrets"
    );

    fs.rmSync(tempDir, {recursive: true, force: true});
    console.log("WeRead secret storage & redaction tests passed.");
})();
