require("./helpers/shared-lunar-resolver.cjs");
// @ts-check
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const ts = require("typescript");

const root = path.join(__dirname, "..");
const srcDir = path.join(root, "src");

function createTempCompiler(extraFiles = []) {
    const outDir = fs.mkdtempSync(path.join(os.tmpdir(), "v41-checkin-p1-"));
    const compilerOptions = {target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS, esModuleInterop: true};
    const transpile = (relPath) => {
        const srcPath = path.join(srcDir, relPath);
        const destPath = path.join(outDir, relPath.replace(/\.ts$/, ".js"));
        fs.mkdirSync(path.dirname(destPath), {recursive: true});
        const code = fs.readFileSync(srcPath, "utf8");
        fs.writeFileSync(destPath, ts.transpileModule(code, {compilerOptions}).outputText);
        return destPath;
    };
    extraFiles.forEach(transpile);
    return {outDir, transpile};
}

function withGlobals(globals, fn) {
    const prevGlobals = {};
    for (const [k, v] of Object.entries(globals)) {
        prevGlobals[k] = Object.prototype.hasOwnProperty.call(globalThis, k) ? globalThis[k] : Symbol.for("__missing__");
        globalThis[k] = v;
    }
    const restore = () => {
        for (const [k, prev] of Object.entries(prevGlobals)) {
            if (prev === Symbol.for("__missing__")) delete globalThis[k];
            else globalThis[k] = prev;
        }
    };
    try {
        const res = fn();
        if (res && typeof res.then === "function") {
            return res.finally(restore);
        }
        restore();
        return res;
    } catch (err) {
        restore();
        throw err;
    }
}

function loadWithMocks(relPath, mocks = {}, globals = {}) {
    const code = fs.readFileSync(path.join(srcDir, relPath), "utf8");
    const compiled = ts.transpileModule(code, {
        compilerOptions: {target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS, esModuleInterop: true},
    }).outputText;
    const mod = {exports: {}};
    return withGlobals(globals, () => {
        new Function("require", "module", "exports", compiled)((spec) => {
            if (Object.prototype.hasOwnProperty.call(mocks, spec)) return mocks[spec];
            if (spec === "./core/lv-shared-slots" || spec === "./core/lv-shared-slots.ts") {
                return require(path.join(srcDir, "render", "core", "lv-shared-slots.ts"));
            }
            throw new Error(`Unmocked require in ${relPath}: ${spec}`);
        }, mod, mod.exports);
        return mod.exports;
    });
}

async function run() {
    console.log("Running v4.1 checkin P1/P2 TDD regression tests...");

    // 1. protyle 任务块勾选入存储锁
    {
        const indexSrc = fs.readFileSync(path.join(srcDir, "index.ts"), "utf8");
        const handlerMatch = indexSrc.match(/private handleProtyleTaskCheckboxClick = \(event: MouseEvent\) => \{[\s\S]*?\n    \};/);
        assert.ok(handlerMatch, "handleProtyleTaskCheckboxClick must exist in src/index.ts");
        const handlerBody = handlerMatch[0];
        assert.match(handlerBody, /this\.enqueueMutation\s*\(/, "handleProtyleTaskCheckboxClick must wrap toggleItem inside this.enqueueMutation");
        assert.match(handlerBody, /enqueueMutation\([\s\S]*this\.toggleItem\(/, "toggleItem must be invoked inside enqueueMutation callback");
    }

    // 2. 快捷跳过标签规范化 key + 向后兼容展示
    {
        const todayBindingsSrc = fs.readFileSync(path.join(srcDir, "render", "today-bindings.ts"), "utf8");
        assert.ok(todayBindingsSrc.includes('data-skip-reason="#skip/time"'), "today-bindings must write semantic #skip/time");
        assert.ok(todayBindingsSrc.includes('data-skip-reason="#skip/health"'), "today-bindings must write semantic #skip/health");
        assert.ok(todayBindingsSrc.includes('data-skip-reason="#skip/rest"'), "today-bindings must write semantic #skip/rest");
        assert.doesNotMatch(todayBindingsSrc, /data-skip-reason="#(时间冲突|身体不适|主动休息)"/, "today-bindings must not hardcode Chinese skip tags");

        const {outDir} = createTempCompiler([
            "types.ts",
            "i18n.ts",
            "date-keys.ts",
            "lunar.ts",
            "record-step.ts",
            "quota.ts",
            "rules.ts",
            "model.ts",
            "ui/labels.ts",
            "features/record-notes.ts",
            "shared.ts",
            "analytics.ts",
            "features/context-normalization.ts",
        ]);

        const i18n = require(path.join(outDir, "i18n.js"));
        const shared = require(path.join(outDir, "shared.js"));
        const analytics = require(path.join(outDir, "analytics.js"));
        const ctxNorm = require(path.join(outDir, "features", "context-normalization.js"));

        assert.equal(analytics.detectFrictionCategory("#skip/time"), "time");
        assert.equal(analytics.detectFrictionCategory("#skip/health"), "health");
        assert.equal(analytics.detectFrictionCategory("#skip/rest"), "rest");
        assert.equal(analytics.detectFrictionCategory("#时间冲突"), "time");
        assert.equal(analytics.detectFrictionCategory("#身体不适"), "health");
        assert.equal(analytics.detectFrictionCategory("#主动休息"), "rest");

        assert.deepEqual(ctxNorm.classifyContextTokens("#skip/time"), ["time"]);
        assert.deepEqual(ctxNorm.classifyContextTokens("#skip/health"), ["health"]);
        assert.deepEqual(ctxNorm.classifyContextTokens("#skip/rest"), []);

        i18n.setPluginLanguage("zh-CN");
        assert.equal(shared.formatSkipNoteDisplay("#skip/time"), "#时间冲突");
        assert.equal(shared.formatSkipNoteDisplay("#skip/health 感冒"), "#身体不适 感冒");
        assert.equal(shared.formatSkipNoteDisplay("#skip/rest"), "#主动休息");
        assert.equal(shared.formatSkipNoteDisplay("#时间冲突"), "#时间冲突");

        i18n.setPluginLanguage("en-US");
        assert.equal(shared.formatSkipNoteDisplay("#skip/time"), "#Time Conflict");
        assert.equal(shared.formatSkipNoteDisplay("#时间冲突"), "#Time Conflict");
        assert.equal(shared.formatSkipNoteDisplay("#身体不适"), "#Health / Unwell");
        assert.equal(shared.formatSkipNoteDisplay("#主动休息"), "#Intentional Rest");
        assert.ok(shared.renderRecordNote("#skip/time").includes("#Time Conflict"));
        i18n.setPluginLanguage("zh-CN");
    }

    // 3. 冷冻上限口径统一 + 封顶生效 + 时长换算兼容中英文/枚举 unit
    {
        const {outDir} = createTempCompiler([
            "types.ts",
            "i18n.ts",
            "date-keys.ts",
            "lunar.ts",
            "record-step.ts",
            "quota.ts",
            "rules.ts",
            "model.ts",
            "shared.ts",
            "ui/labels.ts",
            "features/record-notes.ts",
            "analytics.ts",
            "features/habit-score.ts",
            "features/habit-resilience.ts",
            "features/docktomato-inbox.ts",
        ]);
        const rules = require(path.join(outDir, "rules.js"));
        const analytics = require(path.join(outDir, "analytics.js"));
        const resilience = require(path.join(outDir, "features", "habit-resilience.js"));
        const inbox = require(path.join(outDir, "features", "docktomato-inbox.js"));

        assert.equal(resilience.MONTHLY_STREAK_FREEZE_LIMIT, rules.MONTHLY_STREAK_FREEZE_LIMIT, "habit-resilience must share MONTHLY_STREAK_FREEZE_LIMIT with rules");
        assert.equal(resilience.MONTHLY_STREAK_FREEZE_LIMIT, 2);

        const periods = [
            {startDate: "2026-10-01", endDate: "2026-10-05", reason: "十月长假"},
            {startDate: "2026-11-02", endDate: "2026-11-04", reason: "十一月调休"},
        ];
        // 默认上限=MONTHLY_STREAK_FREEZE_LIMIT(2)，十月前两天生效，第3天起被封顶拦截
        assert.equal(analytics.isDateInFreezePeriods("2026-10-01", periods), true);
        assert.equal(analytics.isDateInFreezePeriods("2026-10-02", periods), true);
        assert.equal(analytics.isDateInFreezePeriods("2026-10-03", periods), false, "3rd day in month must be capped by MONTHLY_STREAK_FREEZE_LIMIT");
        assert.equal(analytics.isDateInFreezePeriods("2026-10-05", periods), false, "5th day in month must be capped");
        // 十一月重新计数
        assert.equal(analytics.isDateInFreezePeriods("2026-11-02", periods), true);
        assert.equal(analytics.isDateInFreezePeriods("2026-11-03", periods), true);
        assert.equal(analytics.isDateInFreezePeriods("2026-11-04", periods), false);
        // 显式指定 cap=5 时允许覆盖 5 天
        assert.equal(analytics.isDateInFreezePeriods("2026-10-03", periods, 5), true);

        // docktomato-inbox & dock-tomato & focus-timer 时长单位换算
        assert.equal(inbox.dockTomatoCompletionValue("hours", "minutes", 30), 0.5);
        assert.equal(inbox.dockTomatoCompletionValue("hour", "minutes", 90), 1.5);
        assert.equal(inbox.dockTomatoCompletionValue("hr", "minutes", 60), 1);
        assert.equal(inbox.dockTomatoCompletionValue("h", "minutes", 30), 0.5);
        assert.equal(inbox.dockTomatoCompletionValue("minutes", "minutes", 30), 30);
        assert.equal(inbox.dockTomatoCompletionValue("min", "minutes", 25), 25);

        const dockTomatoSrc = fs.readFileSync(path.join(srcDir, "dock-tomato.ts"), "utf8");
        assert.doesNotMatch(dockTomatoSrc, /item\.unit === "分钟" \? 1 : item\.unit === "小时" \? 60 : undefined/, "dock-tomato must not hardcode only 分钟/小时");

        const focusTimerSrc = fs.readFileSync(path.join(srcDir, "render", "focus-timer.ts"), "utf8");
        assert.doesNotMatch(focusTimerSrc, /revision\.unit === "小时" \?/, "focus-timer must support English/enum hour units");

        // Behavioral check for focus-timer finishFocusTimerFor with unit="hours"
        const recordedCalls = [];
        let nowMs = 1_000_000;
        const focusGlobals = {
            Date: class extends Date { static now() { return nowMs; } },
            performance: {now: () => nowMs},
            window: {
                setInterval: () => 1,
                clearInterval: () => {},
                setTimeout: () => 1,
                clearTimeout: () => {},
                addEventListener: () => {},
                removeEventListener: () => {},
                sessionStorage: {setItem: () => {}, getItem: () => null, removeItem: () => {}},
            },
            document: {
                querySelectorAll: () => [],
                querySelector: () => null,
                addEventListener: () => {},
                removeEventListener: () => {},
                visibilityState: "visible",
            },
        };
        const focusTimer = loadWithMocks("render/focus-timer.ts", {
            "../focus-clock": loadWithMocks("focus-clock.ts"),
            "../i18n": {t: (k) => k},
            "../shared": {
                captureActionMoment: () => ({occurredAt: "2026-11-30T10:00:00.000Z", localDate: "2026-11-30"}),
                calendarDateFromKey: () => new Date("2026-11-30T12:00:00.000Z"),
                escapeHtml: (s) => String(s),
                renderIconMarkup: () => "",
            },
            "../model": {
                getActiveItemById: (store, id) => store.items.find((i) => i.id === id),
                getItemById: (store, id) => store.items.find((i) => i.id === id),
                getItemRevisionForDate: (item) => ({...item}),
            },
            "siyuan": {showMessage: () => {}},
            "./notice": {showMessage: () => {}, openConfirmDialog: async () => true},
            "../features/focus": {FocusSessionStateMachine: class { static resolveConnectedSurface(c) { return c; } }},
        }, focusGlobals);
        const host = {
            store: {items: [{id: "h1", name: "Study", kind: "duration", unit: "hours", target: 1}], events: []},
            disposed: false,
            disposing: false,
            focusTimerMinutes: 30,
            render: () => {},
            revisionFingerprint: () => "fp-1",
            enqueueMutation: (fn) => Promise.resolve().then(fn),
            recordEvent: async (item, value) => {
                recordedCalls.push({itemId: item.id, value});
                return {id: "ev-1"};
            },
        };
        await withGlobals(focusGlobals, async () => {
            focusTimer.openFocusTimerFor(host, "h1");
            for (let i = 0; i < 90; i += 1) {
                nowMs += 20_000;
                focusTimer.tickFocusTimerFor(host);
            }
            await focusTimer.finishFocusTimerFor(host, true);
        });
        assert.equal(recordedCalls.length, 1, "finishFocusTimerFor must record focus event");
        assert.equal(recordedCalls[0].value, 0.5, "30 minutes with unit='hours' must settle as 0.5");
    }

    // 4. 外链协议白名单与去全局暴露
    {
        const openedUrls = [];
        const windowStub = {
            open: (url) => { openedUrls.push(url); },
            localStorage: {getItem: () => null, setItem: () => {}},
        };
        const routerMod = loadWithMocks("render/lv-ai-router.ts", {
            "siyuan": {},
            "./lv-secret-host": { getLvSecretHostService: () => null, LV_SECRET_HOST_PROTOCOL: "lv-secret-host/v1" },
            "./core/lv-host-readonly": require(path.join(srcDir, "render", "core", "lv-host-readonly.ts")),
        }, {
            window: windowStub,
        });

        assert.equal(windowStub.openExternalUrl, undefined, "openExternalUrl must NOT be mounted on window");
        assert.equal(typeof routerMod.openExternalUrl, "function", "openExternalUrl must remain exported");

        withGlobals({window: windowStub}, () => {
            routerMod.openExternalUrl("javascript:alert(1)");
            routerMod.openExternalUrl("file:///C:/Windows/System32/calc.exe");
            routerMod.openExternalUrl("data:text/html,<script>alert(1)</script>");
            routerMod.openExternalUrl("vbscript:msgbox(1)");
            routerMod.openExternalUrl("siyuan://blocks/123");
            routerMod.openExternalUrl("");
            assert.equal(openedUrls.length, 0, "unsafe or non-http(s) URLs must be blocked");

            routerMod.openExternalUrl("https://example.com/docs?q=1");
            routerMod.openExternalUrl("http://127.0.0.1:11434/");
            assert.equal(openedUrls.length, 2, "valid http/https URLs must be opened");
        });
    }

    console.log("All v4.1 checkin P1/P2 tests passed!");
}

run().catch((err) => {
    console.error(err);
    process.exit(1);
});
