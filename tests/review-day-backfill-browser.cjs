/* 选中日「补卡」直达按钮真实浏览器回归 + 桌面/移动浅深实拍（隔离 mock，不触碰真实思源）。
   运行前：pnpm run build
   用法：node tests/review-day-backfill-browser.cjs [输出截图目录] */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const {chromium} = require("playwright");
const {installMemoryKernelFs} = require("./helpers/qa-kernel-fs.cjs");

const projectRoot = path.resolve(__dirname, "..");
const distDir = path.join(projectRoot, "dist");
const outDir = path.resolve(process.argv[2] || path.join(projectRoot, ".artifacts", "day-backfill"));
fs.mkdirSync(outDir, {recursive: true});
const browserExecutable = [
    process.env.CHECKIN_BROWSER,
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
].find((candidate) => candidate && fs.existsSync(candidate));

function startServer() {
    return new Promise((resolve) => {
        const server = http.createServer((req, res) => {
            const pathname = decodeURIComponent((req.url || "/").split("?")[0]);
            if (pathname === "/favicon.ico") {
                res.writeHead(204);
                res.end();
                return;
            }
            if (pathname === "/") {
                const cssLinks = ["index.css", ...fs.readdirSync(distDir).filter((name) => name.endsWith(".chunk.css")).sort()]
                    .map((name) => `<link rel="stylesheet" href="/${name}">`).join("");
                res.writeHead(200, {"Content-Type": "text/html; charset=utf-8"});
                res.end(`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">${cssLinks}<style>html,body{margin:0;height:100%;font-family:Arial,sans-serif}#frame{width:100vw;height:100vh;overflow:hidden}#dock{width:100%;height:100%}</style></head><body><main id="frame"><div id="dock"></div></main></body></html>`);
                return;
            }
            const relative = pathname.startsWith("/plugins/siyuan-checkin/")
                ? pathname.slice("/plugins/siyuan-checkin/".length)
                : pathname.replace(/^\/+/, "");
            const target = path.resolve(distDir, relative);
            if (!target.startsWith(distDir + path.sep) && target !== distDir) {
                res.writeHead(403);
                res.end();
                return;
            }
            try {
                const body = fs.readFileSync(target);
                const type = pathname.endsWith(".css") ? "text/css" : pathname.endsWith(".js") ? "text/javascript" : pathname.endsWith(".json") ? "application/json" : "application/octet-stream";
                res.writeHead(200, {"Content-Type": type});
                res.end(body);
            } catch {
                res.writeHead(404);
                res.end();
            }
        });
        server.listen(0, "127.0.0.1", () => resolve(server));
    });
}

async function bootPage(browser, server, {width, height, theme, mobile}) {
    const context = await browser.newContext({
        viewport: {width, height},
        deviceScaleFactor: 2,
        timezoneId: "Asia/Shanghai",
        isMobile: mobile,
        hasTouch: mobile,
        ...(mobile ? {userAgent: "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36"} : {}),
    });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => {
        if (message.type() === "error") errors.push(message.text());
    });
    await page.goto(`http://127.0.0.1:${server.address().port}/`);
    await page.evaluate(installMemoryKernelFs);
    const dates = await page.evaluate(({isMobile, isDark}) => {
        const now = new Date();
        const pad = (value) => String(value).padStart(2, "0");
        const key = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
        const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
        const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        const target = key(yesterday);
        const alt = target.slice(0, 7) === key(today).slice(0, 7) ? key(today) : null;
        const created = new Date(now.getFullYear(), now.getMonth() - 2, 1);
        const createdKey = key(created);
        const base = {createdAt: created.toISOString(), updatedAt: now.toISOString(), createdDate: createdKey, archivePeriods: [], schedule: {type: "daily"}};
        const item = (id, name, kind, targetValue, unit, extra = {}) => ({
            id, name, kind, target: targetValue, unit, icon: "✓", ...base, ...extra,
            revisions: [{effectiveDate: createdKey, kind, target: targetValue, unit, schedule: {type: "daily"}, ...extra}],
        });
        const items = [
            item("binary-done", "已完成打卡", "binary", 1, "次"),
            item("binary-miss", "漏掉打卡", "binary", 1, "次"),
            item("reading", "深度阅读", "duration", 30, "分钟"),
            item("water", "喝水", "quantity", 2000, "ml"),
            item("archived", "已归档项目", "binary", 1, "次", {archived: true}),
        ];
        const event = {id: "event-done", itemId: "binary-done", occurredAt: new Date(yesterday.getFullYear(), yesterday.getMonth(), yesterday.getDate(), 8).toISOString(), localDate: target, value: 1, unit: "次", source: "manual"};
        window.__stores = new Map([["checkin-store", {version: 1, items, events: [event], eventTombstones: []}]]);
        window.__messages = [];
        window.__fixture = {targetDate: target, altDate: alt, todayKey: key(today)};
        window.module = {exports: {}};
        window.siyuan = {config: {appearance: {mode: isDark ? 1 : 0}, system: {appDir: "", os: "windows"}}, languages: {}};
        window.confirm = () => true;
        class Dialog {
            constructor(options = {}) {
                this.options = options;
                this.element = document.createElement("div");
                this.element.className = "b3-dialog";
                this.element.innerHTML = `<div class="b3-dialog__scrim"></div><div class="b3-dialog__container"><div class="b3-dialog__header">${options.title || ""}</div><div class="b3-dialog__body">${options.content || ""}</div></div>`;
                document.body.appendChild(this.element);
            }
            destroy() {
                this.element.remove();
                this.options?.destroyCallback?.();
            }
        }
        window.require = (name) => {
            if (name !== "siyuan") throw new Error(`Unexpected external: ${name}`);
            return {
                Dialog,
                Plugin: class {
                    addIcons() {}
                    addTopBar() {}
                    addCommand() {}
                    addTab(options) { window.__tabOptions = options; }
                    addDock(options) { window.__dockOptions = options; }
                    async loadData(bucket) {
                        return window.__stores.has(bucket) ? structuredClone(window.__stores.get(bucket)) : "";
                    }
                    async saveData(bucket, value) { window.__stores.set(bucket, structuredClone(value)); }
                },
                getFrontend: () => (isMobile ? "mobile" : "desktop"),
                openTab: async () => ({close() {}}),
                showMessage(message) { window.__messages.push(message); },
                fetchSyncPost: async () => ({code: 0, data: []}),
            };
        };
        return window.__fixture;
    }, {isMobile: mobile, isDark: theme === "dark"});
    await page.evaluate(dicts => { globalThis.__LV_CHECKIN_I18N__ = dicts; }, require("./i18n-browser-bootstrap.cjs")());
    await page.addScriptTag({path: path.join(distDir, "index.js")});
    await page.evaluate(async ({isDark}) => {
        const Plugin = window.module.exports.default || window.module.exports;
        const plugin = window.__plugin = new Plugin();
        plugin.onload();
        window.__dockOptions.init.call({element: document.querySelector("#dock")});
        await plugin.onLayoutReady();
        if (typeof plugin.loadReviewModule === "function") await plugin.loadReviewModule();
        plugin.appearance = isDark ? "dark" : "light";
        plugin.reviewWorkspace = "records";
        plugin.historyScope = "day";
        plugin.selectedHistoryDate = window.__fixture.targetDate;
        const [year, month] = window.__fixture.targetDate.split("-").map(Number);
        plugin.historyMonth = new Date(year, month - 1, 1);
        plugin.historyBatchSelected = new Set();
        plugin.historyBatchPreviewOpen = false;
        plugin.historyBatchValues = {};
        plugin.reviewFoldTouched = true;
        plugin.showReview(plugin.dockElement);
    }, {isDark: theme === "dark"});
    await page.waitForSelector(".lc-checkin--review [data-history-date-backfill]", {timeout: 12000});
    return {context, page, errors, dates, targetDate: dates.targetDate, altDate: dates.altDate};
}

async function screenshotPage(browser, server, {name, width, height, theme, mobile}) {
    const pageInfo = await bootPage(browser, server, {width, height, theme, mobile});
    try {
        const {page} = pageInfo;
        const button = page.locator("[data-history-date-backfill]");
        assert.equal(await button.isEnabled(), true, `${name}: direct button should be enabled`);
        const size = await button.evaluate((element) => {
            const rect = element.getBoundingClientRect();
            return {width: rect.width, height: rect.height};
        });
        assert.ok(size.width >= 44 && size.height >= 44, `${name}: direct button touch target ${JSON.stringify(size)}`);
        await button.click();
        await page.waitForSelector("[data-batch-preview]", {timeout: 5000});
        await page.waitForTimeout(500);
        await page.locator(".lc-checkin__history-selected").scrollIntoViewIfNeeded();
        await page.waitForTimeout(250);
        const detailWidth = await page.locator(".lc-checkin__review-detail").evaluate((element) => element.getBoundingClientRect().width);
        assert.ok(detailWidth >= Math.min(340, width - 40), `${name}: review detail must keep readable width (${detailWidth})`);
        await page.screenshot({path: path.join(outDir, `${name}.png`), animations: "disabled"});
        assert.deepEqual(pageInfo.errors, [], `${name}: runtime errors: ${pageInfo.errors.join(" | ")}`);
        console.log(`✓ 截图 ${name}.png`);
    } finally {
        await pageInfo.context.close();
    }
}

(async () => {
    const server = await startServer();
    const browser = await chromium.launch({headless: true, channel: "chromium", executablePath: browserExecutable});
    try {
        // 交互回归（桌面浅色）
        const desktop = await bootPage(browser, server, {width: 1440, height: 900, theme: "light", mobile: false});
        try {
            const {page, targetDate, altDate} = desktop;
            const button = page.locator("[data-history-date-backfill]");
            assert.equal(await button.getAttribute("data-history-date-backfill"), targetDate);
            assert.equal(await button.isEnabled(), true);
            const box = await button.evaluate((element) => {
                const rect = element.getBoundingClientRect();
                return {width: rect.width, height: rect.height};
            });
            assert.ok(box.width >= 44 && box.height >= 44, `补卡按钮热区不足：${JSON.stringify(box)}`);
            assert.equal(await page.locator("[data-matrix-backfill]").count(), 1, "矩阵补卡入口仍保留");

            // 单击日期只选日：不自动打开补卡预览
            if (altDate) {
                await page.locator(`[data-history-date="${altDate}"]`).click();
                await page.waitForFunction((date) => window.__plugin.reviewStateForRoot(window.__plugin.dockElement).selectedHistoryDate === date, altDate);
                assert.equal(await page.locator("[data-batch-preview]").count(), 0, "单一日期点击不应打开补卡预览");
                const altState = await page.evaluate(() => {
                    const state = window.__plugin.reviewStateForRoot(window.__plugin.dockElement);
                    return {open: state.historyBatchPreviewOpen, selected: [...state.historyBatchSelected]};
                });
                assert.deepEqual(altState, {open: false, selected: []}, "单击日期只选日并清空批量选择");
                await page.locator(`[data-history-date="${targetDate}"]`).click();
                await page.waitForFunction((date) => window.__plugin.reviewStateForRoot(window.__plugin.dockElement).selectedHistoryDate === date, targetDate);
            }

            // 点击选中日旁「补卡」：只预选当日可补项目并打开既有预览
            await button.click();
            await page.waitForSelector("[data-batch-preview]");
            const previewState = await page.evaluate(() => {
                const root = window.__plugin.dockElement;
                const state = window.__plugin.reviewStateForRoot(root);
                const rows = [...root.querySelectorAll("[data-batch-entry]")].map((row) => ({
                    id: row.dataset.batchEntry,
                    hasNumberInput: Boolean(row.querySelector("input[data-batch-value]")),
                    fixed: Boolean(row.querySelector("[data-batch-entry-fixed]")),
                }));
                const checked = [...root.querySelectorAll("[data-history-batch-item]:checked")].map((input) => input.dataset.historyBatchItem);
                return {
                    open: state.historyBatchPreviewOpen,
                    selected: [...state.historyBatchSelected].sort(),
                    rows,
                    checked: checked.sort(),
                    focus: document.activeElement?.dataset?.batchValue || document.activeElement?.getAttribute?.("data-history-date-backfill") || "",
                    hint: root.querySelector("[data-batch-preview-hint]")?.textContent || "",
                    submitDisabled: root.querySelector("[data-batch-submit]")?.disabled,
                };
            });
            assert.equal(previewState.open, true);
            assert.deepEqual(previewState.selected, ["binary-miss", "reading", "water"], "只预选当日可补项目（排除已记录与归档）");
            assert.deepEqual(previewState.checked, ["binary-miss", "reading", "water"]);
            assert.deepEqual(previewState.rows.map((row) => row.id), ["binary-miss", "reading", "water"]);
            assert.equal(previewState.rows.find((row) => row.id === "binary-miss").fixed, true);
            assert.deepEqual(previewState.rows.filter((row) => row.hasNumberInput).map((row) => row.id), ["reading", "water"]);
            assert.equal(previewState.focus, "reading", "补卡预览打开后焦点进入首个输入框");
            assert.match(previewState.hint, /可提交 1 条/);
            assert.equal(previewState.submitDisabled, false);

            // 填写实际值 → 提交 → 确认 → 复用既有批量写入与记录撤销
            const readingInput = page.locator('[data-batch-value="reading"]');
            const waterInput = page.locator('[data-batch-value="water"]');
            await readingInput.fill("25");
            await waterInput.fill("1500");
            await page.waitForFunction(() => document.querySelector("[data-batch-preview-hint]")?.textContent.includes("可提交 3 条"));
            await page.locator("[data-batch-submit]").click();
            await page.waitForSelector("[data-confirm-ok]");
            await page.locator("[data-confirm-ok]").click();
            await page.waitForFunction((date) => {
                const events = window.__plugin.store.events;
                return ["binary-miss", "reading", "water"].every((itemId) => events.some((event) => event.itemId === itemId && event.localDate === date));
            }, targetDate, {timeout: 8000});
            await page.waitForFunction(() => !document.querySelector("[data-batch-preview]"));
            const saved = await page.evaluate((date) => {
                const root = window.__plugin.dockElement;
                return {
                    events: window.__plugin.store.events.filter((event) => event.localDate === date).map((event) => ({itemId: event.itemId, value: event.value, unit: event.unit})),
                    buttonDisabled: root.querySelector("[data-history-date-backfill]")?.disabled,
                    buttonLabel: root.querySelector("[data-history-date-backfill]")?.getAttribute("aria-label"),
                    undoButtons: root.querySelectorAll("[data-history-event-id]").length,
                };
            }, targetDate);
            for (const [itemId, expectedValue] of [["binary-miss", 1], ["reading", 25], ["water", 1500]]) {
                const event = saved.events.find((entry) => entry.itemId === itemId);
                assert.ok(event, `应写入 ${itemId}`);
                assert.equal(event.value, expectedValue, `${itemId} 实际值保持`);
            }
            assert.equal(saved.buttonDisabled, true, "全部可补项目补齐后补卡按钮禁用");
            assert.equal(saved.buttonLabel, "该日没有可补记项目");
            assert.ok(saved.undoButtons >= 4, "写入后保留既有逐条撤销入口");

            await page.locator(".lc-checkin__history-event", {hasText: "深度阅读"}).locator("[data-history-event-id]").click();
            await page.waitForFunction((date) => !window.__plugin.store.events.some((event) => event.itemId === "reading" && event.localDate === date), targetDate);
            const tombstones = await page.evaluate(() => (window.__plugin.store.eventTombstones || []).length);
            assert.ok(tombstones >= 1, "撤销沿用既有 tombstone 通道");

            assert.deepEqual(desktop.errors, [], `交互回归 runtime errors: ${desktop.errors.join(" | ")}`);
            console.log("✓ 交互：单击日期只选日；补卡直达预选可补项并打开预览；实际值批量入账；老撤销通道可撤回");
        } finally {
            await desktop.context.close();
        }

        // 实拍：桌面/移动浅深（选中日按钮 + 补卡预览）
        for (const shot of [
            {name: "checkin-day-backfill-desktop-light", width: 1440, height: 900, theme: "light", mobile: false},
            {name: "checkin-day-backfill-desktop-dark", width: 1440, height: 900, theme: "dark", mobile: false},
            {name: "checkin-day-backfill-mobile-light", width: 390, height: 844, theme: "light", mobile: true},
            {name: "checkin-day-backfill-mobile-dark", width: 390, height: 844, theme: "dark", mobile: true},
        ]) {
            await screenshotPage(browser, server, shot);
        }
        console.log("✓ 选中日补卡直达浏览器回归完成，截图输出 →", outDir);
    } finally {
        await browser.close().catch(() => {});
        await new Promise((resolve) => server.close(resolve));
    }
})().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
