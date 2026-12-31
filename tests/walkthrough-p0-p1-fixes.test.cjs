const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const vm = require("node:vm");
const ts = require("typescript");

const root = path.join(__dirname, "..");
const read = (...parts) => fs.readFileSync(path.join(root, ...parts), "utf8");
const compilerOptions = { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS };

function transpile(relPath) {
    return ts.transpileModule(read(relPath), { compilerOptions, fileName: relPath }).outputText;
}

function loadVmModule(relPath, extra = {}) {
    const mod = { exports: {} };
    const ctx = vm.createContext({
        module: mod, exports: mod.exports, console, setTimeout, clearTimeout, setInterval, clearInterval, ...extra,
    });
    vm.runInContext(transpile(relPath), ctx, { filename: relPath });
    return mod;
}
const runtimeV2Mod = loadVmModule("src/render/core/lv-runtime-v2.ts");
const sharedSlotsMod = loadVmModule("src/render/core/lv-shared-slots.ts", {
    require: (spec) => {
        if (spec === "./lv-runtime-v2") return runtimeV2Mod.exports;
        { const __ime = typeof specifier !== "undefined" ? specifier : typeof spec !== "undefined" ? spec : typeof request !== "undefined" ? request : ""; if (/core\/lv-ime$/.test(String(__ime))) return { isImeComposing: (ev) => Boolean(ev && (ev.isComposing === true || ev.keyCode === 229 || ev.which === 229 || ev.key === "Process")) }; }
        throw new Error(`unexpected require: ${spec}`);
    },
});

(async () => {
    /* 1. Zero window.prompt across src/ (excluding comments) */
    const srcFiles = [];
    const walk = (dir) => {
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
            const full = path.join(dir, entry.name);
            if (entry.isDirectory()) walk(full);
            else if (entry.name.endsWith(".ts")) srcFiles.push(full);
        }
    };
    walk(path.join(root, "src"));
    for (const file of srcFiles) {
        const raw = read(path.relative(root, file));
        const stripped = raw
            .replace(/\/\*[\s\S]*?\*\//g, "")
            .replace(/\/\/.*$/gm, "");
        assert.doesNotMatch(stripped, /\bwindow\.prompt\b/, `${path.relative(root, file)} must not call window.prompt`);
    }
    assert.match(read("src", "render", "today-bindings.ts"), /openPromptDialog\(/);
    assert.match(read("src", "render", "bind-today.ts"), /openPromptDialog\(/);
    assert.match(read("src", "render", "bind-page-navigation.ts"), /openPromptDialog\(/);

    /* 2. FocusTrap filters hidden, disabled, aria-hidden, and invisible nodes */
    {
        const trapMod = { exports: {} };
        vm.runInContext(transpile("src/render/lv-focus-trap.ts"), vm.createContext({
            module: trapMod,
            exports: trapMod.exports,
            document: { activeElement: null },
            Element: class {},
            getComputedStyle: () => ({ display: "block", visibility: "visible" }),
            setTimeout,
            require: (spec) => {
                if (spec === "./core/lv-shared-slots" || spec === "./core/lv-shared-slots.ts") return sharedSlotsMod.exports;
                { const __ime = typeof specifier !== "undefined" ? specifier : typeof spec !== "undefined" ? spec : typeof request !== "undefined" ? request : ""; if (/core\/lv-ime$/.test(String(__ime))) return { isImeComposing: (ev) => Boolean(ev && (ev.isComposing === true || ev.keyCode === 229 || ev.which === 229 || ev.key === "Process")) }; }
                throw new Error(`unexpected require: ${spec}`);
            },
        }));
        const visibleBtn = {
            hasAttribute: () => false,
            getAttribute: () => null,
            closest: () => null,
            offsetParent: {},
            hidden: false,
            disabled: false,
        };
        const hiddenAttrBtn = {
            hasAttribute: (k) => k === "hidden",
            getAttribute: () => null,
            closest: () => null,
            offsetParent: {},
            hidden: true,
            disabled: false,
        };
        const hiddenAncestorBtn = {
            hasAttribute: () => false,
            getAttribute: () => null,
            closest: () => null,
            parentElement: {
                hasAttribute: (k) => k === "hidden",
                getAttribute: () => null,
                hidden: false,
                style: null,
                parentElement: null,
            },
            offsetParent: {},
            hidden: false,
            disabled: false,
        };
        const ariaHiddenBtn = {
            hasAttribute: () => false,
            getAttribute: (k) => (k === "aria-hidden" ? "true" : null),
            closest: () => null,
            offsetParent: {},
            hidden: false,
            disabled: false,
        };
        const disabledBtn = {
            hasAttribute: (k) => k === "disabled",
            getAttribute: () => null,
            closest: () => null,
            offsetParent: {},
            hidden: false,
            disabled: true,
        };
        const fakeContainer = {
            querySelectorAll: () => [visibleBtn, hiddenAttrBtn, hiddenAncestorBtn, ariaHiddenBtn, disabledBtn],
        };
        const focusables = trapMod.exports.getFocusableElements(fakeContainer);
        assert.equal(focusables.length, 1, "getFocusableElements must filter hidden/aria-hidden/disabled elements and hidden ancestors");
        assert.equal(focusables[0], visibleBtn, "getFocusableElements must keep visible button");

        assert.match(read("src", "render", "quick-dialog.ts"), /getFocusableElements\(dialog\.element\)/);
        assert.match(read("src", "render", "micro-reflection-dialog.ts"), /getFocusableElements\(el\)/);
        assert.match(read("src", "render", "journal-dialog.ts"), /getFocusableElements\(dialog\.element\)/);
    }

    /* 3. Streak freeze dialog uses single event delegation (no duplicate bindEvents on delete) & carries theme/Esc/wrap */
    {
        const indexSrc = read("src", "index.ts");
        assert.doesNotMatch(indexSrc, /openStreakFreezeDialog[\s\S]*?const bindEvents =/, "openStreakFreezeDialog must not re-bind preset/add listeners after list refresh");
        assert.match(indexSrc, /openStreakFreezeDialog[\s\S]*?dialog\.element\.addEventListener\("click"/);
        assert.match(indexSrc, /openStreakFreezeDialog[\s\S]*?data-appearance="\$\{escapeHtml\(appearance\)\}" data-palette="\$\{escapeHtml\(palette\)\}"/);
        assert.match(indexSrc, /openStreakRepairConfirm[\s\S]*?data-appearance="\$\{escapeHtml\(appearance\)\}" data-palette="\$\{escapeHtml\(palette\)\}"/);
        assert.match(indexSrc, /openStreakFreezeDialog[\s\S]*?event\.key === "Escape"/);
        assert.match(indexSrc, /openStreakRepairConfirm[\s\S]*?event\.key === "Escape"/);
        assert.match(indexSrc, /class="lc-checkin__freeze-row"[^>]*>\s*<input[^>]*data-freeze-reason/, "免死金牌原因行使用类布局而非内联样式");
        assert.match(read("src", "ui", "components", "_base.scss"), /\.lc-checkin__freeze-row\s*\{[\s\S]*?flex-wrap:\s*wrap;/, "免死金牌行允许窄屏换行");
    }

    /* 4. Bind-today swipe & optimistic rollback + no false success */
    {
        const bindTodaySrc = read("src", "render", "bind-today.ts");
        assert.match(bindTodaySrc, /dx >= 60[\s\S]*?runExclusiveAction\(element/, "right-swipe skip must use runExclusiveAction");
        assert.match(bindTodaySrc, /const ok = await host\.skipItemToday!\([\s\S]*?if \(ok === false\)[\s\S]*?lvNotify\.undo/, "right-swipe skip must check return value and emit undo capsule on success");
        assert.match(bindTodaySrc, /rollbackToggleDom[\s\S]*?if \(ok === false\)/, "toggle must rollback optimistic DOM on failure");
        assert.match(bindTodaySrc, /rollbackQuickDom[\s\S]*?if \(!recorded\)/, "quick-record must rollback optimistic DOM and avoid inline success on failure");
    }

    /* 5. Heatmap & review & micro-reflection & today-bindings P1 polish */
    {
        const outDir = fs.mkdtempSync(path.join(os.tmpdir(), "siyuan-walkthrough-p1-"));
        const compiled = new Set();
        const srcRoot = path.join(root, "src");
        function compile(rel) {
            const filename = path.resolve(srcRoot, rel);
            if (compiled.has(filename)) return;
            compiled.add(filename);
            const output = ts.transpileModule(fs.readFileSync(filename, "utf8"), { compilerOptions }).outputText.replace(/^require\("[^"]+\.scss"\);\s*$/gm, "");
            const target = path.join(outDir, path.relative(srcRoot, filename).replace(/\.ts$/, ".js"));
            fs.mkdirSync(path.dirname(target), { recursive: true });
            fs.writeFileSync(target, output);
            for (const [, req] of output.matchAll(/require\("(\.[^"]+)"\)/g)) {
                if (req.endsWith(".scss")) continue;
                compile(path.relative(srcRoot, path.resolve(path.dirname(filename), `${req}.ts`)));
            }
        }
        compile("render/review.ts");
        const { renderReviewView } = require(path.join(outDir, "render/review.js"));
        const model = require(path.join(outDir, "model.js"));
        const charts = require(path.join(outDir, "charts.js"));
        const { setPluginLanguage } = require(path.join(outDir, "i18n.js"));

        const store = model.createDefaultStore();
        store.items = [
            model.normalizeItem({
                id: "h1", name: "Read", kind: "binary", target: 1, unit: "times",
                schedule: { type: "daily" }, createdAt: "2026-01-01T00:00:00Z", updatedAt: "2026-01-01T00:00:00Z", createdDate: "2026-01-01",
            }),
        ];
        store.events = [
            { id: "e1", itemId: "h1", value: 1, unit: "times", source: "manual", localDate: "2026-02-02" },
        ];
        const asOf = new Date(2026, 1, 2, 12); // Feb 2, 2026 (~5 weeks into year)
        const baseCtx = {
            store, occasionStore: { version: 1, occasions: [] }, appearance: "light",
            historyMonth: new Date(2026, 1, 1), selectedHistoryDate: "2026-02-02",
            historyQuery: "", historySource: "all", historyOrder: "newest", heatmapYearOffset: 0,
            reviewWorkspace: "lifeHeatmap", heatmapSelectedMonth: 2,
            reviewFoldSections: new Set(), reviewFoldTouched: false,
            summaryRange: "week", reportSections: { events: true, completion: true, items: true, baseline: true, highlights: true },
            summaryRefreshing: false, summaryProvidersCount: 0, reminderFilter: "all", reminderUserActions: [],
            analyticsSnapshot: charts.buildAnalyticsSnapshot(store, asOf),
        };

        setPluginLanguage("en-US");
        const weekHtmlEn = renderReviewView({ ...baseCtx, heatmapGranularity: "week" });
        assert.match(weekHtmlEn, /<span class="lc-checkin__week-day-name">Mon<\/span>/, "English week day pill must render Mon instead of 'on'");
        assert.doesNotMatch(weekHtmlEn, /<span class="lc-checkin__week-day-name">on<\/span>/);

        const monthHtmlEn = renderReviewView({ ...baseCtx, heatmapGranularity: "month" });
        assert.match(monthHtmlEn, /lc-checkin__heatmap-year-switch/, "month granularity must retain year switcher");

        setPluginLanguage("zh-CN");
        // Verify elapsedWeeks calculation: in Feb 2 (33 days -> ceil(33/7) = 5 weeks), 10 events -> round(10/5) = 2/week (not round(10/52)=0)
        store.events = Array.from({ length: 10 }, (_, i) => ({
            id: `ev-${i}`, itemId: "h1", value: 1, unit: "次", source: "manual", localDate: `2026-01-${String(i + 1).padStart(2, "0")}`,
        }));
        const weekHtmlZh = renderReviewView({ ...baseCtx, store, heatmapGranularity: "week", analyticsSnapshot: charts.buildAnalyticsSnapshot(store, asOf) });
        assert.match(weekHtmlZh, /2 <small>条\/周<\/small>/, "current year weekly avg must divide by elapsed weeks instead of hardcoded 52");

        // Verify micro-reflection maxlength & error handling, bind-page-navigation lavender fallback & cross-year month nav
        const microSrc = read("src", "render", "micro-reflection-dialog.ts");
        assert.match(microSrc, /maxlength="200"/);
        assert.match(microSrc, /catch\s*\{[\s\S]*?showMessage\(msg/);

        const bindNavSrc = read("src", "render", "bind-page-navigation.ts");
        assert.doesNotMatch(bindNavSrc, /paletteAttr\s*=.*"violet"/);
        assert.match(bindNavSrc, /paletteAttr\s*=.*"lavender"/);
        assert.match(bindNavSrc, /nextYearOffset = curYearOffset - 1/);
        assert.match(bindNavSrc, /nextYearOffset = curYearOffset \+ 1/);

        const todayBindSrc = read("src", "render", "today-bindings.ts");
        assert.match(todayBindSrc, /onDocumentOutsideClick/);
    }

    console.log("✔ All walkthrough P0/P1 fix regression assertions passed!");
})();
