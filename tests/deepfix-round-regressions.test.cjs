const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const ts = require("typescript");

const root = path.join(__dirname, "..");
const read = (...parts) => fs.readFileSync(path.join(root, ...parts), "utf8");

function loadTs(relPath, extraDeps = {}) {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "checkin-deepfix-"));
    const cache = new Map();
    const compile = (absPath) => {
        if (cache.has(absPath)) return cache.get(absPath).exports;
        const mod = { exports: {} };
        cache.set(absPath, mod);
        const src = fs.readFileSync(absPath, "utf8");
        const out = ts.transpileModule(src, {
            compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
        }).outputText;
        const localReq = (id) => {
            if (extraDeps[id]) return extraDeps[id];
            if (id.startsWith(".")) {
                const base = path.resolve(path.dirname(absPath), id);
                const candidate = fs.existsSync(`${base}.ts`) ? `${base}.ts` : base;
                return compile(candidate);
            }
            return require(id);
        };
        new Function("require", "module", "exports", out)(localReq, mod, mod.exports);
        return mod.exports;
    };
    try {
        return compile(path.join(root, relPath));
    } finally {
        fs.rmSync(tmpDir, { recursive: true, force: true });
    }
}

(async () => {
    const indexSrc = read("src", "index.ts");
    const todayBindingsSrc = read("src", "render", "today-bindings.ts");
    const editorSrc = read("src", "render", "editor.ts");
    const editorScss = read("src", "ui", "components", "_editor.scss");
    const baseScss = read("src", "ui", "components", "_base.scss");
    const polishScss = require("./helpers/read-polish-scss.cjs")();
    const settingsSrc = read("src", "render", "settings.ts");
    const navSrc = read("src", "navigation.ts");

    // 1. P1-1: 回执条微反思绑定 + 卡片右键菜单补入微反思
    assert.match(
        indexSrc,
        /syncRecentRecordToast\(\)[\s\S]*?\[data-action='open-micro-reflection'\][\s\S]*?this\.openMicroReflection\(itemId, eventId, root\)/,
        "syncRecentRecordToast must bind open-micro-reflection click to openMicroReflection",
    );
    assert.match(todayBindingsSrc, /data-menu-action="micro-reflection"/, "card context menu must include micro-reflection");
    assert.match(
        todayBindingsSrc,
        /if \(action === "micro-reflection"\)[\s\S]*host\.openMicroReflection\(item\.id, latestTodayEvent\?\.id, root\)/,
        "card context menu must invoke host.openMicroReflection",
    );
    assert.match(
        baseScss,
        /\.b3-dialog\.lc-checkin-subdialog-root[\s\S]*z-index:\s*70\s*!important/,
        "micro-reflection sub-dialog must stack above quickDialog (z-index 60)",
    );
    assert.match(
        read("src", "render", "micro-reflection-dialog.ts"),
        /lc-checkin-subdialog-root/,
        "micro-reflection-dialog.ts must add lc-checkin-subdialog-root to dialog.element",
    );

    // 2. P1-2: 新建打卡项去红虚线框、不透明底栏、去重「从常用打卡开始」
    assert.doesNotMatch(
        editorScss,
        /\[data-editor-section="danger"\]\s*\{[^}]*dashed/,
        "_editor.scss must not draw a red dashed debug border around editor actions",
    );
    assert.match(
        polishScss,
        /\.lc-checkin__editor-actions\s*\{[^}]*background:\s*var\(--lc-checkin-surface\)/,
        "polish.scss must give editor actions an opaque card surface background",
    );
    assert.equal(
        (editorSrc.match(/t\("editor\.templateHeading"\)/g) || []).length,
        1,
        "editor.ts must render editor.templateHeading only once (no duplicate heading)",
    );

    // 3. P1-3: 新工作区空库 dumpData / durable-json 缺失文件安全降级 + 真实故障仍 fail-closed
    const { createDurableJsonIO, JsonFileError, isKernelMissingFileResponse } = loadTs("src/features/durable-json.ts");
    assert.equal(isKernelMissingFileResponse({ code: 404, msg: "file not exist" }), true);
    assert.equal(isKernelMissingFileResponse({ code: -1, msg: "open /foo: no such file or directory" }), true);
    assert.equal(isKernelMissingFileResponse({ code: 500, msg: "permission denied" }), false);

    const ioMissing404 = createDurableJsonIO(async () => new Response(JSON.stringify({ code: 404, msg: "file not exist", data: null }), { status: 200 }));
    assert.deepEqual(await ioMissing404.read("/data/storage/petal/siyuan-checkin/mirror-journal.json"), { kind: "missing" });

    const ioMissingHttp404 = createDurableJsonIO(async () => new Response("", { status: 404 }));
    assert.deepEqual(await ioMissingHttp404.read("/data/storage/petal/siyuan-checkin/mirror-journal.json"), { kind: "missing" });

    const ioPermError = createDurableJsonIO(async () => new Response(JSON.stringify({ code: 500, msg: "permission denied" }), { status: 200 }));
    await assert.rejects(
        () => ioPermError.read("/data/storage/petal/siyuan-checkin/mirror-journal.json"),
        (err) => err instanceof JsonFileError && err.message === "file-read-kernel-error" && err.kernelCode === 500,
    );

    const ioCorruptJson = createDurableJsonIO(async () => new Response("{bad-json", { status: 200 }));
    await assert.rejects(
        () => ioCorruptJson.read("/data/storage/petal/siyuan-checkin/mirror-journal.json"),
        (err) => err instanceof JsonFileError && err.message === "file-json-invalid",
    );

    // 4. P1-4: AI 脱敏 + LvAiRouter / __LV_AI_HUB__ 路由 + loading + 设置引导
    const { sanitizeAiInputText } = loadTs("src/features/privacy-scope.ts");
    const redacted = sanitizeAiInputText("联系 13812345678 / test.user@example.com / sk-abcdefghijklmnop / C:\\Users\\Admin\\secret.txt");
    assert.ok(!redacted.includes("13812345678"), "phone must be redacted");
    assert.ok(!redacted.includes("test.user@example.com"), "email must be redacted");
    assert.ok(!redacted.includes("sk-abcdefghijklmnop"), "API key must be redacted");
    assert.ok(!redacted.includes("Admin"), "local user path must be redacted");

    global.window = global.window || {};
    let hubCalled = false;
    global.window.__LV_AI_HUB__ = {
        chat: async ({ messages }) => {
            hubCalled = true;
            assert.ok(messages.some((m) => m.content.includes("138****5678")), "outgoing messages must carry redacted phone");
            return { ok: true, content: "今天状态稳步上升！", provider: "ai_hub_test" };
        },
    };
    const { invokeUnifiedAiChat, sanitizeCheckinNoteForAi } = loadTs("src/render/ai-assistant.ts", {
        "./lv-notice-kit": { lvAi: { getConfig: () => null, chat: async () => ({ content: "" }) } },
        "./lv-ai-router": {
            loadAiRouterConfig: () => ({ enableSiyuan: false, enableRuleFallback: false, publicFree: { enabled: false }, ollama: { enabled: false } }),
            sanitizeMessages: (msgs) => msgs,
            LvAiRouter: class { async chat() { return { ok: false, content: "", provider: "rule_fallback" }; } },
        },
    });
    const sanitizedNote = sanitizeCheckinNoteForAi("打卡备注 13812345678");
    const hubRes = await invokeUnifiedAiChat({
        promptId: "test",
        messages: [{ role: "user", content: sanitizedNote }],
    });
    assert.equal(hubCalled, true, "__LV_AI_HUB__ must be prioritized");
    assert.equal(hubRes.ok, true);
    assert.equal(hubRes.content, "今天状态稳步上升！");

    delete global.window.__LV_AI_HUB__;
    delete global.__LV_AI_HUB__;
    const unconfiguredRes = await invokeUnifiedAiChat({
        promptId: "test-unconfigured",
        messages: [{ role: "user", content: "hello" }],
    });
    assert.equal(unconfiguredRes.ok, false);
    assert.equal(unconfiguredRes.unconfigured, true);
    assert.match(unconfiguredRes.guideMessage || "", /小驴罗盘.*AI 调度中枢/);

    const { renderTodayEcosystemActivityView } = loadTs("src/render/fragments.ts");
    const todayLoadingHtml = renderTodayEcosystemActivityView(true, undefined, {
        loading: true,
        guide: "尚未配置可用的 AI 服务",
    });
    assert.match(todayLoadingHtml, /data-action="ai-polish-today-journal"[^>]*disabled aria-busy="true"/, "today AI polish button must show loading disabled state");
    assert.match(todayLoadingHtml, /data-action="open-ai-settings"/, "today AI guide must offer launchpad AI settings entry");
    assert.match(todayLoadingHtml, /data-today-ai-privacy/, "today AI fold must show privacy hint");

    // 5. P2-1: 快捷弹窗「在页签中打开」自动关闭弹窗
    assert.match(
        navSrc,
        /openTabPageFor[\s\S]*?host\.tabInstance = tab;\s*host\.closeQuickDialog\?\.\(true\);/,
        "openTabPageFor must close quickDialog after opening tab",
    );

    // 6. P2-2: 游标连续成功前缀与跨日 pending block IDs
    const { normalizeViewPreferences } = loadTs("src/view-preferences.ts");
    const normalizedPrefs = normalizeViewPreferences({
        yeguifPendingBlockIds: ["20261125100000-blk0001", "bad id!", "20261125100000-blk0001", "20261125100000-blk0002"],
    });
    assert.deepEqual(normalizedPrefs.yeguifPendingBlockIds, ["20261125100000-blk0001", "20261125100000-blk0002"]);

    // 7. P2-3: 设置导航激活圆点间距 + 版本号气泡不重复不撑满
    assert.match(polishScss, /\.lc-checkin__settings-nav button\.is-active::after\s*\{[^}]*margin-left:\s*7px/, "active settings nav dot must have left gap");
    assert.doesNotMatch(settingsSrc, /lc-checkin__settings-label lv-dialog-title-wrap/, "version row must not wrap badge inside vertical settings-label grid");
    const aboutSection = settingsSrc.slice(settingsSrc.indexOf('id: "about"'));
    assert.equal((aboutSection.match(/PLUGIN_VERSION/g) || []).length, 1, "settings about row must show PLUGIN_VERSION once");
    assert.match(baseScss, /\.lv-dialog-version-badge\s*\{[^}]*width:\s*fit-content/, "version badge must use fit-content width");

    // 8. P2-4: 罗盘二级菜单去掉「查看今日待办」，挂入「查看年度热力图」
    const launchpadMatch = indexSrc.match(/actions:\s*\[([^\]]+)\]/);
    assert.ok(launchpadMatch, "buildLaunchpadItem must define actions");
    assert.ok(!launchpadMatch[1].includes("查看今日待办"), "Launchpad submenu must not duplicate 查看今日待办");
    assert.ok(launchpadMatch[1].includes("查看年度热力图"), "Launchpad submenu must include 查看年度热力图");
    assert.match(indexSrc, /case "查看年度热力图":[\s\S]*?this\.openReviewEntry\("lifeHeatmap"\)/, "查看年度热力图 must navigate to lifeHeatmap");

    console.log("All P1/P2 deepfix regression tests passed.");
})().catch((err) => {
    console.error(err);
    process.exit(1);
});
