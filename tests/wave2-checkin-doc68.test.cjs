const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const ts = require("typescript");

const ROOT = path.join(__dirname, "..");
const read = (...segs) => fs.readFileSync(path.join(ROOT, ...segs), "utf8");

function transpile(relPath) {
    const source = read(...relPath.split("/"));
    return ts.transpileModule(source, {
        compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS },
        fileName: relPath,
    }).outputText;
}

// 1. 页签/Dock 点击一级导航「新建打卡」(record) 直接进入编辑器
{
    const pluginOpsSrc = read("src", "plugin-ops.ts");
    assert.match(pluginOpsSrc, /else if \(page === "record"\) \{[\s\S]*host\.showEditor\(undefined, undefined, root\);/);
    assert.doesNotMatch(pluginOpsSrc, /else if \(page === "record"\) \{[\s\S]*openQuickDialog/);

    const mod = { exports: {} };
    vm.runInNewContext(transpile("src/plugin-ops.ts"), vm.createContext({
        module: mod,
        exports: mod.exports,
        require: (id) => {
            if (id === "./i18n") return { t: (k) => k };
            if (id === "./model") return { getProgress: () => 0, isComplete: () => false, isItemAvailableOnDate: () => true, isScheduledToday: () => true };
            if (id === "./shared") return { currentCalendarDate: () => new Date(), getRecordStep: () => 1 };
            return {};
        },
        document: { activeElement: null },
        window: {},
        requestAnimationFrame: () => {},
        ResizeObserver: undefined,
        console,
    }));

    const calls = [];
    const host = {
        quickDialogElement: {},
        showToday: () => calls.push("today"),
        showReview: () => calls.push("review"),
        showInsights: () => calls.push("insights"),
        showArchived: () => calls.push("archived"),
        showOccasions: () => calls.push("occasions"),
        showSettings: () => calls.push("settings"),
        showMore: () => calls.push("more"),
        showEditor: (_item, _ret, r) => calls.push(["editor", r]),
        openQuickDialog: () => calls.push("openQuickDialog"),
    };
    const tabRoot = {
        listeners: {},
        querySelectorAll(sel) {
            if (sel === "[data-mobile-nav]") {
                const btn = {
                    dataset: { mobileNav: "record" },
                    addEventListener: (_ev, fn) => { this._click = fn; },
                };
                return [btn];
            }
            return [];
        },
        querySelector: () => null,
    };
    mod.exports.bindMobileNavFor(host, tabRoot);
    tabRoot._click();
    assert.equal(calls.length, 1);
    assert.equal(calls[0][0], "editor");
    assert.equal(calls[0][1], tabRoot);
}

// 2. 移动端 isMobile=true 时禁用 foldPriorityIntoHero，确保优先提醒与「查看全部提醒」不被 .lc-mobile 隐藏
{
    const fragmentsSrc = read("src", "render", "fragments.ts");
    const indexSrc = read("src", "index.ts");
    assert.match(fragmentsSrc, /const foldPriorityIntoHero = Boolean\(\s*!ctx\.isMobile\s*&&/);
    assert.match(indexSrc, /isMobile:\s*Boolean\(this\.isMobileFrontend \|\| root\?\.classList\?\.contains\("lc-mobile"\)\)/);
    assert.doesNotMatch(fragmentsSrc, /function renderTodayDashboardStrip[\s\S]*?const parts:\s*string\[\]/);
}

// 3. 微反思弹窗标题默认 #### 🐴 小驴记录，且仅当不以 # 开头时补 ###
{
    const indexSrc = read("src", "index.ts");
    assert.match(indexSrc, /targetSectionHeader:\s*this\.lifelogJournal\.sectionHeader\?\.trim\(\)\s*\|\|\s*XIAOLV_DIARY_ZONE_HEADING/);

    let capturedHtml = "";
    class MockDialog {
        constructor(opts) {
            capturedHtml = opts.content;
            this.element = {
                classList: { add() {} },
                setAttribute() {},
                querySelector: () => null,
                querySelectorAll: () => [],
                addEventListener() {},
            };
        }
        destroy() {}
    }
    const microMod = { exports: {} };
    vm.runInNewContext(transpile("src/render/micro-reflection-dialog.ts"), vm.createContext({
        module: microMod,
        exports: microMod.exports,
        require: (spec) => {
            if (spec === "siyuan") return { Dialog: MockDialog };
            if (spec === "../i18n") return { t: (k) => k };
            if (spec === "../shared") return { escapeHtml: (s) => String(s), isSafeIconImage: () => false, renderIconMarkup: (s) => s };
            if (spec === "../features/a11y-focus-announcer") return { evaluateModalKeydown: () => "none" };
            if (spec === "../features/lifelog-append") return { formatTimeOnly: () => "09:00" };
            if (spec === "./lv-focus-trap") return { getFocusableElements: () => [] };
            if (spec === "./lv-notice-kit") return { lvSurfaceStack: { push: () => () => {}, top: () => null } };
            if (spec === "./notice") return { showMessage: () => {} };
            if (spec === "./core/lv-ime") return { isImeComposing: (ev) => Boolean(ev && (ev.isComposing === true || ev.keyCode === 229 || ev.which === 229 || ev.key === "Process")) };
            throw new Error(`Unexpected require: ${spec}`);
        },
        document: { activeElement: null, querySelector: () => null },
        window: { innerWidth: 1280, addEventListener() {}, removeEventListener() {} },
        setTimeout: () => 0,
        console,
    }));

    const baseOpts = {
        item: { id: "i1", name: "晨跑", icon: "🏃", kind: "binary", target: 1, unit: "次" },
        date: new Date("2026-12-03T00:00:00Z"),
        isMobileFrontend: false,
        currentStreak: 3,
        resilience: { score: 85, grade: "A", labelKey: "resilience.A.label", hintKey: "resilience.A.hint", inResilienceBuffer: false },
        onSave: async () => true,
    };

    microMod.exports.openMicroReflectionDialog(baseOpts);
    assert.ok(capturedHtml.includes("<strong>#### 🐴 小驴记录</strong>"), `未自定义时必须展示 #### 🐴 小驴记录, got: ${capturedHtml}`);

    microMod.exports.openMicroReflectionDialog({ ...baseOpts, targetSectionHeader: "#### 自定义小节" });
    assert.ok(capturedHtml.includes("<strong>#### 自定义小节</strong>"), "以 # 开头时不得再叠 ###");
    assert.equal(capturedHtml.includes("### ####"), false, "严禁出现 ### #### 错配前缀");

    microMod.exports.openMicroReflectionDialog({ ...baseOpts, targetSectionHeader: "我的运动记录" });
    assert.ok(capturedHtml.includes("<strong>### 我的运动记录</strong>"), "不以 # 开头时应自动补 ### ");
}

// 4. 快捷键统一（设置页 + 今日通用 + README）
{
    const settingsSrc = read("src", "render", "settings.ts");
    const indexSrc = read("src", "index.ts");
    const readme = read("README.md");
    const readmeEn = read("README_en.md");
    assert.match(settingsSrc, /set\.shortcutsCardNav/);
    assert.match(settingsSrc, /set\.shortcutsEdit/);
    assert.match(indexSrc, /bindToday\(root: HTMLElement\)[\s\S]*?this\.bindQuickKeyboard\(root\);/);
    assert.match(readme, /`J` \/ `K`/);
    assert.match(readme, /`E`/);
    assert.doesNotMatch(readme, /触发当前聚焦卡片的主打卡动作/);
    assert.match(readmeEn, /`J` \/ `K`/);
    assert.match(readmeEn, /`E`/);
    assert.doesNotMatch(readmeEn, /Trigger primary record action on focused card/);
}

// 5. 硬编码中文收拢与窄屏热力图标题上下文
{
    const fragmentsSrc = read("src", "render", "fragments.ts");
    const reviewSrc = read("src", "render", "review.ts");
    const microSrc = read("src", "render", "micro-reflection-dialog.ts");
    const settingsSrc = read("src", "render", "settings.ts");
    const indexSrc = read("src", "index.ts");

    for (const [name, src] of [
        ["fragments.ts", fragmentsSrc],
        ["review.ts", reviewSrc],
        ["micro-reflection-dialog.ts", microSrc],
        ["settings.ts", settingsSrc],
    ]) {
        const lines = src.split("\n");
        const hits = [];
        let inBlockComment = false;
        lines.forEach((line, idx) => {
            const trimmed = line.trim();
            if (inBlockComment) {
                if (trimmed.includes("*/")) inBlockComment = false;
                return;
            }
            if (trimmed.startsWith("/*")) {
                if (!trimmed.includes("*/")) inBlockComment = true;
                return;
            }
            if (trimmed.startsWith("//") || trimmed.startsWith("*")) return;
            // Remove inline comments & check string literals for Chinese outside unit equality checks
            const codeOnly = line.replace(/\/\*[\s\S]*?\*\//g, "");
            for (const m of codeOnly.matchAll(/(["'`])((?:\\.|(?!\1)[^\\])*)\1/g)) {
                const str = m[2];
                if (!/[\u4e00-\u9fff]/.test(str)) continue;
                // Allow non-UI protocol/regex/legacy-snapshot matchers
                if (["#### 🐴 小驴记录", "分钟", "近12周完成率", "近6个月记录数", "年度记录数", "条", "天"].includes(str) || str.includes(".replace(/的生日$/")) continue;
                hits.push(`${name}:${idx + 1} ${str}`);
            }
        });
        assert.deepEqual(hits, [], `${name} 不应残余硬编码中文 UI 文案:\n${hits.join("\n")}`);
    }

    assert.match(indexSrc, /case "review":[\s\S]*?if \(ws === "lifeHeatmap"\) return t\("heat\.title"\);/);
}

// 6. UI 防竖排挤字样式守门
{
    const baseScss = read("src", "ui", "components", "_base.scss");
    const todayScss = read("src", "ui", "components", "_today.scss");
    const reviewWsScss = read("src", "ui", "review-workspace.scss");
    assert.match(baseScss, /\.lc-checkin__manage-row\s*\{[^}]*flex-wrap:\s*wrap;/);
    assert.match(baseScss, /\.lc-checkin__manage-info\s*\{[^}]*flex:\s*1\s+1\s+160px;/);
    assert.doesNotMatch(todayScss, /\.lc-checkin-dialog-host--mobile\s+\.lc-checkin--today\s+\.lc-checkin__item-action\s*\{[^}]*min-width:\s*max-content;/);
    assert.match(reviewWsScss, /\.lc-checkin__history-event-main\s*\{\s*min-width:\s*min\(180px,\s*100%\);/);
}

// 7. 微信读书 wereadGateway 改用非阻塞 fetch + AbortController，彻底杜绝 /api/network/forwardProxy 触发 fetchSyncPost 全屏 Requesting 遮罩
{
    const indexSrc = read("src", "index.ts");
    const gwMatch = indexSrc.match(/private async wereadGateway\(body: Record<string, unknown>\)[\s\S]*?\n    \}/);
    assert.ok(gwMatch, "wereadGateway method must exist in src/index.ts");
    const gwBody = gwMatch[0];
    assert.doesNotMatch(gwBody, /fetchSyncPost/, "wereadGateway MUST NOT call fetchSyncPost for /api/network/forwardProxy");
    assert.match(gwBody, /rawKernelFetch\(KERNEL_ENDPOINTS\.forwardProxy/, "wereadGateway must call rawKernelFetch(KERNEL_ENDPOINTS.forwardProxy)");
    assert.match(gwBody, /new AbortController\(\)/, "wereadGateway must create AbortController");
    assert.match(gwBody, /signal:\s*ctrl\?\.signal/, "wereadGateway must pass AbortController signal to fetch");
    assert.match(gwBody, /wereadAbortControllers/, "wereadGateway must register AbortController for onunload abort");
    assert.match(indexSrc, /this\.wereadAbortControllers\.forEach\(/, "onunload must abort in-flight weread requests");
}

// 8. syncBirthdaysFromContacts 外部静默调用（root === undefined）严禁触发 showMessage 刷屏
{
    const indexSrc = read("src", "index.ts");
    const syncMatch = indexSrc.match(/private async syncBirthdaysFromContacts\(root\?: HTMLElement\)[\s\S]*?\n    \}/);
    assert.ok(syncMatch, "syncBirthdaysFromContacts must exist in src/index.ts");
    const syncBody = syncMatch[0];
    assert.match(syncBody, /const shouldNotify = Boolean\(root\) && this\.isCurrentOccasionSurface\(root\);/, "must guard notifications with Boolean(root)");
    assert.doesNotMatch(syncBody, /if \(this\.isCurrentOccasionSurface\(root\)\)\s*showMessage/, "must NOT notify when root is undefined");

    // 行为级回放：提取 syncBirthdaysFromContacts 运行在无 root（外部静默调用）与有 root（UI 点击）两种分支
    const methodMatch = indexSrc.match(/private async syncBirthdaysFromContacts\(root\?: HTMLElement\): Promise<\{ok: boolean; count: number; reason\?: string\}> \{([\s\S]*?)\n    \}/);
    assert.ok(methodMatch);
    const tsBody = `async function syncBirthdaysFromContacts(root?: any) {\n${methodMatch[1]}\n}`;
    const jsBody = ts.transpileModule(tsBody, { compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS } }).outputText;
    const toasts = [];
    let peopleToReturn = [];
    let shouldThrow = false;
    let contactsApi = { searchPeople: async () => { if (shouldThrow) throw new Error("boom"); return peopleToReturn; } };
    const ctx = vm.createContext({
        Boolean,
        Promise,
        Error,
        showMessage: (msg) => toasts.push(String(msg)),
        t: (k) => k,
        getBridgeSafely: () => contactsApi,
        fetchContactsForFederation: async (c) => c.searchPeople(),
        fetchContactsAnniversariesForFederation: async () => [],
    });
    vm.runInContext(jsBody, ctx);
    const self = {
        disposed: false,
        disposing: false,
        acceptingOperations: true,
        syncBirthdaysInFlight: null,
        occasionFederationEnabled: true,
        federatedContactsCache: [],
        federatedOccasions: [],
        isCurrentOccasionSurface: (r) => !r || r.isOpen === true,
        getActiveFederatedOccasions: () => [],
        render: () => {},
        renderBackgroundUpdate: () => {},
    };
    Promise.resolve().then(async () => {
        // 后台无 root 调用（空列表 / 异常 / bridge 缺失）：全部静默 0 toast
        await ctx.syncBirthdaysFromContacts.call(self, undefined);
        shouldThrow = true;
        await ctx.syncBirthdaysFromContacts.call(self, undefined);
        contactsApi = null;
        await ctx.syncBirthdaysFromContacts.call(self, undefined);
        assert.deepEqual(toasts, [], `后台静默调用不应弹出任何 toast，实际=${JSON.stringify(toasts)}`);
        // UI 手动传入有效 root：正常提示
        contactsApi = { searchPeople: async () => [] };
        shouldThrow = false;
        await ctx.syncBirthdaysFromContacts.call(self, { isOpen: true });
        assert.deepEqual(toasts, ["occ.syncContactsNone"]);
    }).catch((err) => {
        console.error(err);
        process.exitCode = 1;
    });
}

console.log("✔ wave2-checkin-doc68.test.cjs passed all 8 checks!");
