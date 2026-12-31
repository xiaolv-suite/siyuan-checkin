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
transpile("src/render/core/lv-http.ts");
transpile("src/features/weread-secret.ts");

const {
    WEREAD_SECRET_SLOT,
    resolveWereadApiKey,
    saveWereadSecretToHost,
    stripWereadSecretFromPreferences,
} = require(path.join(tempDir, "src/features/weread-secret.js"));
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
        const mockFetch = async (url, init) => {
            assert.equal(url, "/api/setting/setSecrets");
            const payload = JSON.parse(init.body);
            setSecretsRequests.push(payload);
            return {
                ok: true,
                status: 200,
                json: async () => ({code: 0, data: {items: payload.items}}),
            };
        };

        const saveRes = await saveWereadSecretToHost("wrk-live-host-key-999", mockFetch);
        assert.equal(saveRes.ok, true);
        assert.equal(setSecretsRequests.length, 1);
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
