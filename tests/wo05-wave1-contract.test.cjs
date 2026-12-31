/* WO-05 · 小驴打卡 Wave 1 定向守门：
   1. 3.9 加密本准入薄适配（src/features/encrypted-notebook.ts）正/负向 + 3.8 fail-open + 坏缓存重试；
   2. note-anchor 写入口卫兵：绑定后 fail-closed 且 0 写请求，未绑定放行；
   3. T-1774 ②/③：isComplete 语义不变，API daily projection 区分 holding / settled，
      atMost 今日未破戒的连胜计入且 getStreaks 标记 holding=true；
   4. 撤销桥 capability "events.delete.externalRef" 与 deleteEventsByExternalRef 契约。 */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const Module = require("node:module");
const ts = require("typescript");

const root = path.join(__dirname, "..");
const sourceRoot = path.join(root, "src");
const outputRoot = fs.mkdtempSync(path.join(os.tmpdir(), "wo05-checkin-wave1-"));

function transpile(relative) {
    const source = fs.readFileSync(path.join(sourceRoot, relative), "utf8");
    const output = ts.transpileModule(source, {
        compilerOptions: {target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS},
    }).outputText;
    const destination = path.join(outputRoot, relative.replace(/\.ts$/, ".js"));
    fs.mkdirSync(path.dirname(destination), {recursive: true});
    fs.writeFileSync(destination, output, "utf8");
    return destination;
}

/* ===== 1. 薄适配：正/负向 + fail-open + 不缓存坏结果 ===== */
transpile("render/lv-encrypted-notebook.ts");
transpile("render/lv-en-wire.ts");
transpile("render/core/lv-doctor.ts");
transpile("render/core/lv-shared-slots.ts");
transpile("render/core/lv-runtime-v2.ts");
transpile("render/core/lv-migration-dr.ts");
transpile("features/encrypted-notebook.ts");
const adapter = require(path.join(outputRoot, "features", "encrypted-notebook.js"));

const notebooks = [
    {id: "enc", name: "加密日记", encrypted: true},
    {id: "plain", name: "普通日记", encrypted: false},
];
const blockRows = [{id: "b-enc", box: "enc"}, {id: "b-plain", box: "plain"}];
function makePost(overrides = {}) {
    return async (url, payload) => {
        if (overrides[url]) return overrides[url](payload);
        if (url === "/api/notebook/lsNotebooks") return {code: 0, data: {notebooks}};
        if (url === "/api/query/sql") {
            const ids = String(payload?.stmt || "").match(/'([^']+)'/g)?.map((token) => token.slice(1, -1)) || [];
            return {code: 0, data: blockRows.filter((row) => ids.includes(row.id))};
        }
        return {code: 0, data: []};
    };
}

(async () => {
    const guard = adapter.createCheckinEncryptedNotebookGuard(makePost());
    const encrypted = await guard.guardNotebook("enc");
    assert.equal(encrypted.ok, false, "加密本必须 fail-closed");
    assert.match(encrypted.reason, /加密笔记本/, "提示必须是可读中文");
    assert.match(encrypted.reason, /加密日记/, "提示必须带命中笔记本名称");
    assert.equal((await guard.guardNotebook("plain")).ok, true, "普通本放行");
    const blocks = await guard.guardBlocks(["b-enc", "b-plain"]);
    assert.equal(blocks.ok, false, "加密本内的块必须 fail-closed");
    assert.deepEqual(blocks.notebookNames, ["加密日记"], "块级命中回传笔记本名称");
    assert.equal((await guard.guardBlocks(["b-plain"])).ok, true, "普通块放行");

    /* 3.8 / 读失败 fail-open：拿不到清单时放行给内核兜底 */
    const failing = adapter.createCheckinEncryptedNotebookGuard(async (url) => {
        if (url === "/api/notebook/lsNotebooks") throw new Error("legacy-kernel");
        return {code: 0, data: []};
    });
    assert.equal((await failing.guardNotebook("enc")).ok, true, "3.8 无加密标记必须 fail-open");

    /* 坏结果不缓存：第一次取清单失败后，第二次成功必须重新判定并命中 */
    let failFirst = true;
    const retrying = adapter.createCheckinEncryptedNotebookGuard(async (url) => {
        if (url === "/api/notebook/lsNotebooks") {
            if (failFirst) { failFirst = false; throw new Error("transient"); }
            return {code: 0, data: {notebooks}};
        }
        return {code: 0, data: blockRows};
    });
    assert.equal((await retrying.guardNotebook("enc")).ok, true, "首次读失败放行");
    assert.equal((await retrying.guardNotebook("enc")).ok, false, "失败结果不得缓存，第二次必须命中");

    /* ===== 2. note-anchor 卫兵 ===== */
    transpile("features/note-anchor.ts");
    const anchor = require(path.join(outputRoot, "features", "note-anchor.js"));
    const calls = [];
    const anchorPost = async (url, payload) => { calls.push([url, payload]); return {code: 0}; };
    anchor.bindAnchorWriteGuard({assertBlockWritable: async (blockId) => blockId === "b-enc"
        ? {ok: false, reason: "「加密日记」是加密笔记本，暂不支持日记、事项与锚点写入。请改用普通笔记本。"}
        : {ok: true}});
    const blocked = await anchor.writeAnchorAttr(anchorPost, "b-enc", "2026-12-11 · x");
    assert.equal(blocked.ok, false, "note-anchor 命中加密本必须 fail-closed");
    assert.match(blocked.reason, /加密笔记本/, "note-anchor 回传可读中文原因");
    assert.equal(calls.length, 0, "被拒绝时不得发出 setBlockAttrs 写请求");
    assert.equal((await anchor.writeAnchorAttr(anchorPost, "b-plain", "2026-12-11 · x")).ok, true, "普通块放行");
    assert.equal(calls.length, 1, "放行后才允许写属性");
    anchor.bindAnchorWriteGuard(null);
    assert.equal((await anchor.appendAnchorNote(anchorPost, "b-enc", "note")).ok, true, "未绑定卫兵时保持旧行为");
    const clearCalls = [];
    const cleared = await anchor.clearAnchorAttr(async (url, payload) => { clearCalls.push([url, payload]); return {code: 0}; }, "b-plain");
    assert.equal(cleared.ok, true, "普通块清锚点成功");
    assert.deepEqual(clearCalls[0], ["/api/attr/setBlockAttrs", {id: "b-plain", attrs: {"custom-lv-checkin": null}}], "C-03 清锚点必须传 null（等价删除）且只动插件键");

    /* ===== 3/4. API 契约（复用仓库既有 TS require 钩子） ===== */
    require.extensions[".ts"] = (mod, file) => mod._compile(
        ts.transpileModule(fs.readFileSync(file, "utf8"), {compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022}}).outputText,
        file,
    );
    const originalResolve = Module._resolveFilename;
    Module._resolveFilename = function (spec, parent, ...rest) {
        try {
            return originalResolve.call(this, spec, parent, ...rest);
        } catch (error) {
            if (error.code === "MODULE_NOT_FOUND" && spec.startsWith(".") && parent?.filename) {
                const file = path.resolve(path.dirname(parent.filename), spec + ".ts");
                if (fs.existsSync(file)) return file;
            }
            throw error;
        }
    };
    const contract = require(path.join(sourceRoot, "api-contract.ts").replace(/\\/g, "/"));
    assert.ok(contract.CHECKIN_CAPABILITIES.includes("events.delete.externalRef"), "撤销桥 capability 必须声明");
    assert.equal(contract.CHECKIN_CAPABILITIES_SINCE["events.delete.externalRef"], 5, "撤销桥 since 必须为 5");
    assert.equal(contract.getCheckinCapabilityInfo()["events.delete.externalRef"].effect, "write", "撤销桥必须是 write");
    assert.equal(contract.hasCheckinCapability("events.delete.externalRef"), true);

    const model = require(path.join(sourceRoot, "model.ts").replace(/\\/g, "/"));
    const {createCheckinApi} = require(path.join(sourceRoot, "api.ts").replace(/\\/g, "/"));
    const now = new Date();
    now.setHours(12, 0, 0, 0);
    const todayKey = model.dateKey(now);
    const yesterday = new Date(now);
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayKey = model.dateKey(yesterday);
    const tomorrow = new Date(now);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowKey = model.dateKey(tomorrow);
    const habit = model.normalizeItem({id: "habit", name: "跑步", kind: "count", target: 1, schedule: {type: "daily"}, createdDate: yesterdayKey});
    const quit = model.normalizeItem({id: "quit", name: "戒烟", kind: "binary", target: 1, direction: "atMost", schedule: {type: "daily"}, createdDate: yesterdayKey});
    const store = model.createDefaultStore();
    store.items = [habit, quit];
    store.events = [
        {id: "e-today", itemId: "habit", localDate: todayKey, occurredAt: now.toISOString(), value: 1, source: "manual", kind: "count", unit: "次"},
        {id: "e-yesterday", itemId: "habit", localDate: yesterdayKey, occurredAt: yesterday.toISOString(), value: 1, source: "manual", kind: "count", unit: "次"},
    ];

    const deletedCalls = [];
    const api = createCheckinApi({
        store,
        acceptingOperations: true,
        disposed: false,
        disposing: false,
        initializationState: "ready",
        async deleteEventsByExternalRef(externalRef, options) {
            deletedCalls.push([externalRef, options]);
            return {ok: true, deleted: 1, eventIds: ["e-foreign"]};
        },
    });

    const todayProjection = api.getDailyProjection(todayKey);
    const todayQuit = todayProjection.items.find((item) => item.itemId === "quit");
    assert.equal(todayQuit.completed, true, "atMost 今日未破戒 isComplete 语义不变");
    assert.equal(todayQuit.state, "holding", "今日 atMost 展示为 holding（暂时守住）");
    assert.equal(todayQuit.direction, "atMost", "投影回传方向");
    assert.equal(todayProjection.items.find((item) => item.itemId === "habit").state, "settled", "atLeast 今日完成是 settled");

    const yesterdayQuit = api.getDailyProjection(yesterdayKey).items.find((item) => item.itemId === "quit");
    assert.equal(yesterdayQuit.state, "settled", "历史闭合日的 atMost 守住是 settled");

    const tomorrowQuit = api.getDailyProjection(tomorrowKey).items.find((item) => item.itemId === "quit");
    assert.equal(tomorrowQuit.state, "open", "未来日期不得提前记为守中");

    /* 破戒：今天写一条 atMost 事件 → completed=false / breached */
    const breachedApi = createCheckinApi({
        store: {...store, events: [...store.events, {id: "e-lapse", itemId: "quit", localDate: todayKey, occurredAt: now.toISOString(), value: 1, source: "manual", kind: "binary", unit: "次"}]},
        acceptingOperations: true,
        disposed: false,
        disposing: false,
        initializationState: "ready",
    });
    const breached = breachedApi.getDailyProjection(todayKey).items.find((item) => item.itemId === "quit");
    assert.equal(breached.completed, false, "破戒当天仍未完成");
    assert.equal(breached.state, "breached", "破戒当天展示 breached");

    /* T-1774 ②：atMost 今日守住时连胜按当天计入，并标记 holding=true */
    const quitStreak = api.getStreaks(["quit"])[0];
    assert.equal(quitStreak.holding, true, "atMost 今日守住必须标记 holding");
    assert.ok(quitStreak.current >= 1, "atMost 今日守住必须按当天计入连胜（isComplete 不变）");
    assert.equal(api.getStreaks(["habit"])[0].holding, undefined, "atLeast 项目不带 holding 标记");

    /* 撤销桥：合法 ref 透传 trim 后的值；非法 ref / 未实现不得调用宿主 */
    const deleted = await api.deleteEventsByExternalRef("  contact:revoke:1  ", {itemId: "quit"});
    assert.equal(deleted.ok, true);
    assert.equal(deleted.deleted, 1);
    assert.deepEqual(deletedCalls[0], ["contact:revoke:1", {itemId: "quit"}], "撤销桥透传 trim 后的 externalRef 与 itemId");
    const invalid = await api.deleteEventsByExternalRef("   ");
    assert.equal(invalid.ok, false);
    assert.equal(invalid.reason, "invalid-external-ref");
    assert.equal(deletedCalls.length, 1, "非法 ref 不得触达宿主");

    /* ===== 5. 接线与结构守门（源码级，防回退） ===== */
    const indexSource = fs.readFileSync(path.join(sourceRoot, "index.ts"), "utf8");
    assert.match(indexSource, /\[ANCHOR_ATTR_KEY\]: null/, "C-03 卸载清锚点必须传 null");
    assert.equal(indexSource.split(`[ANCHOR_ATTR_KEY]: ""`).length - 1, 0, "卸载清锚点不得回退空串写法");
    assert.match(indexSource, /appendToDailyDiaryZone[\s\S]{0,4000}?encryptedNotebookGuard\?\.guardBlocks/, "日记折叠区写入必须过加密本卫兵");
    assert.match(indexSource, /private async writeJournalEntry[\s\S]{0,3000}?encryptedNotebookGuard\?\.guardBlocks/, "日记模板写入必须过加密本卫兵");
    assert.match(indexSource, /executeLifelogAppend[\s\S]{0,4000}?encryptedNotebookGuard\?\.guardBlocks/, "LifeLog 旁路写入必须过加密本卫兵");
    assert.match(indexSource, /appendUnderMarkdownSection[\s\S]{0,600}?encryptedNotebookGuard\?\.guardBlocks/, "所有日记追加底层入口必须过加密本卫兵");
    assert.match(indexSource, /resolveCrossDayDailyNote[\s\S]{0,2500}?guardNotebook\(notebook, CHECKIN_ENCRYPTED_ACTION\)/, "跨日补记建文档前必须过笔记本卫兵");
    assert.match(indexSource, /deleteEventsByExternalRef[\s\S]{0,4000}?removeEvents\(previous, removals/, "撤销桥必须复用 removeEvents 墓碑原语");
    assert.match(indexSource, /bindOccasionWriteGuard\(\{/, "事项同步卫兵必须在组合根绑定");
    assert.match(indexSource, /bindAnchorWriteGuard\(\{/, "锚点写入卫兵必须在组合根绑定");

    const reviewSource = fs.readFileSync(path.join(sourceRoot, "render", "review.ts"), "utf8");
    assert.match(reviewSource, /is-holding/, "复盘日历必须为今日 holding 添加可见标记");
    assert.match(reviewSource, /data-day-holding=/, "复盘当日统计必须暴露 holding 数量");
    assert.match(reviewSource, /getItemDirectionForDate\(item, date\) === "atMost"[\s\S]{0,200}?isComplete/, "holding 判定必须基于既有 isComplete，不另造完成语义");

    const editorSource = fs.readFileSync(path.join(sourceRoot, "render", "bind-editor.ts"), "utf8");
    assert.match(editorSource, /guardNotebook\(notebook\)/, "编辑器建锚点文档前必须校验加密本");

    /* C-03 自定义图标 fetch 有界超时：AbortController 定时中止 + finally 清理计时器 + 超时可读提示（i18n 中英齐全） */
    assert.match(editorSource, /const CUSTOM_ICON_FETCH_TIMEOUT_MS = \d+;/, "自定义图标下载必须声明有界超时常量");
    assert.match(editorSource, /new AbortController\(\)[\s\S]{0,300}?setTimeout\(\(\) => controller\.abort\(\), CUSTOM_ICON_FETCH_TIMEOUT_MS\)/, "下载 fetch 必须由 AbortController 定时中止");
    assert.match(editorSource, /fetch\(url, \{credentials: "omit", signal: controller\?\.signal\}\)/, "下载 fetch 必须传入 abort signal");
    assert.match(editorSource, /\} finally \{\s*if \(timer !== undefined\) clearTimeout\(timer\);\s*\}/, "下载计时器必须在 finally 中清理");
    assert.match(editorSource, /controller\?\.signal\.aborted \? t\("msg\.iconDownloadTimeout"\)/, "超时中止必须展示专属可读提示");
    const i18nText = require("./i18n-dictionary-source.cjs")();
    assert.equal(i18nText.split(`"msg.iconDownloadTimeout"`).length - 1, 2, "msg.iconDownloadTimeout 必须在 zh/en 双字典存在");

    /* C-04 polish.scss 粗指针/窄屏 40→44px 静态契约（浏览器仿真不触发 pointer:coarse，见 v1 §7.4-A4） */
    const polishSource = require("./helpers/read-polish-scss.cjs")();
    assert.match(
        polishSource,
        /@media \(pointer: coarse\), \(max-width: 640px\) \{[\s\S]*?:is\(\.lc-checkin__icon-button, \.lc-checkin__small-button, \.lc-checkin__text-button\) \{ min-height: 44px; \}/,
        "C-04 粗指针/窄屏按钮必须为 44px",
    );
    assert.match(
        polishSource,
        /\.lc-checkin-dialog-host--mobile :is\(\.lc-checkin__icon-button, \.lc-checkin__small-button, \.lc-checkin__text-button\) \{\s*min-height: 44px;\s*\}/,
        "C-04 移动对话框宿主按钮必须为 44px",
    );
    assert.doesNotMatch(
        polishSource,
        /@media \(pointer: coarse\), \(max-width: 640px\) \{[\s\S]*?:is\(\.lc-checkin__icon-button, \.lc-checkin__small-button, \.lc-checkin__text-button\) \{ min-height: 40px; \}/,
        "C-04 不得保留 40px 粗指针规则",
    );
    const sass = require("sass");
    const polishCss = sass.compileString(require("./helpers/read-polish-scss.cjs")()).css;
    assert.match(
        polishCss,
        /@media \(pointer: coarse\), \(max-width: 640px\) \{[\s\S]*?\.lc-checkin__text-button\) \{\s*min-height: 44px;\s*\}[\s\S]*?\}\s*\.lc-checkin-dialog-host--mobile :is\(\.lc-checkin__icon-button, \.lc-checkin__small-button, \.lc-checkin__text-button\) \{\s*min-height: 44px;\s*\}/,
        "C-04 编译产物必须输出 44px 规则",
    );
    assert.ok(!polishSource.includes(":has("), "C-04 不得引入 :has( 选择器");
    const aiSource = fs.readFileSync(path.join(sourceRoot, "render", "ai-assistant.ts"), "utf8");
    assert.match(aiSource, /getSharedAiRouter/, "AI 调用必须优先复用共享路由单例");
    assert.match(aiSource, /new LvAiRouter\(routerOptions\)/, "共享路由未挂载时必须保留本地回退");
    const occasionSource = fs.readFileSync(path.join(sourceRoot, "features", "occasion-siyuan-sync.ts"), "utf8");
    assert.match(occasionSource, /guardOccasionNotebook\(notebookId\)/, "事项簿建文档前必须校验加密本");
    assert.match(occasionSource, /guardOccasionBlocks\(\[existingTaskBlockId, bookDocId\]\)/, "事项任务块增量更新前必须校验加密本");

    /* T-W3-01（2026-12-30）：polish.scss 已拆回组件源头并把表面样式拆入懒加载 chunk，
       dist/index.css 实测约 701 KB；预算帽锁死 740 KB（740,000 B），不得回涨。 */
    /* T-W3-01：dist/index.css 已压降至 740 KB 以内（-lqNN 别名已退役）。 */
    const componentHub = fs.readFileSync(path.join(sourceRoot, "ui", "components", "index.scss"), "utf8");
    assert.match(componentHub, /@forward "\.\/(?:editor|review|archived|occasions|settings)"/, "跨表面共享规则仍在主样式表组件源头");
    const cssHygiene = fs.readFileSync(path.join(root, "tests", "css-hygiene.test.cjs"), "utf8");
    assert.match(cssHygiene, /HARD_BUDGET_BYTES = 740 \* 1000/, "CSS 硬预算须锁死在 T-W3-01 目标 740 KB（740,000 B）");
    const webpackSource = fs.readFileSync(path.join(root, "webpack.config.js"), "utf8");
    assert.match(webpackSource, /chunkFilename: "\[name\]\.chunk\.css"/, "CSS Plan B 已落地：懒加载表面样式必须输出为独立 .chunk.css");

    /* z-index 99999 明确收口：本仓源码零 99999 硬编码。 */
    const scssFiles = [];
    (function walk(dir) {
        for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
            const full = path.join(dir, entry.name);
            if (entry.isDirectory()) walk(full);
            else if (entry.name.endsWith(".scss") || entry.name.endsWith(".ts")) scssFiles.push(full);
        }
    })(sourceRoot);
    const extremeZ = scssFiles.filter((file) => /z-index\s*:\s*99999\b/.test(fs.readFileSync(file, "utf8")));
    assert.deepEqual(extremeZ, [], `src 不得保留 z-index: 99999 硬编码: ${extremeZ.join(", ")}`);

    /* Q-01 层级令牌统一：跳转链接收回本地层级梯子，不再有 10000 高值；主题 token 随宿主同步。 */
    const polishQ01 = require("./helpers/read-polish-scss.cjs")();
    const tokensQ01 = fs.readFileSync(path.join(sourceRoot, "ui", "tokens.scss"), "utf8");
    const indexQ01 = fs.readFileSync(path.join(sourceRoot, "index.ts"), "utf8");
    const skipLinkBlock = polishQ01.slice(polishQ01.indexOf(".lc-checkin__skip-link"), polishQ01.indexOf(".lc-checkin__skip-link") + 600);
    assert.match(skipLinkBlock, /z-index:\s*var\(--lc-checkin-z-skip-link\);/, "skip-link 必须使用本地层级令牌");
    assert.doesNotMatch(polishQ01, /z-index:\s*10000\b/, "polish.scss 不得保留 z-index:10000");
    assert.match(tokensQ01, /--lc-checkin-z-skip-link:\s*40;/, "本地梯子新增 skip-link=40（高于 popup 30、低于浮层令牌 960）");
    assert.match(tokensQ01, /--lc-checkin-z-popup:\s*30;/, "既有 popup 层级保持 30 不抬升");
    assert.match(indexQ01, /"--lc-checkin-z-skip-link"/, "窗口级宿主 token 复制清单须包含 skip-link 令牌");

    console.log("wo05-wave1: encrypted-notebook gate + note-anchor guard + T-1774 holding/settled + revoke bridge passed");
})().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
