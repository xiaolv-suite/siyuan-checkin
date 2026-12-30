#!/usr/bin/env node
/* P0 mobile touch regression (孙堃 msg#23137 / topic#202 msg#23138):
   Tapping 打卡/专注/数值主按钮 on a touch phone must never trigger the hidden
   skip action after :hover/:focus-within, and a skipped card must keep 恢复
   visible left of 打卡 without hover/focus. Runs in CI UI Regression. */
const assert = require("node:assert/strict");
const path = require("node:path");

function loadPlaywright() {
    const candidates = [process.env.CHECKIN_PLAYWRIGHT_MODULE, "playwright"].filter(Boolean);
    for (const candidate of candidates) {
        try { return require(candidate); } catch { /* try next */ }
    }
    throw new Error("Playwright is unavailable. Set CHECKIN_PLAYWRIGHT_MODULE to its module path.");
}

const {chromium} = loadPlaywright();
const projectRoot = process.env.CHECKIN_QA_PROJECT_ROOT || path.resolve(__dirname, "..");
const {installMemoryKernelFs} = require("./helpers/qa-kernel-fs.cjs");
const {addDistStyles} = require("./helpers/dist-styles.cjs");

function makeStore() {
    const now = new Date().toISOString();
    return {
        version: 1,
        items: [
            {id: "stretch", name: "晨间拉伸", icon: "☀", kind: "binary", target: 1, unit: "次", schedule: {type: "daily"}, group: "健康", priority: "medium", createdAt: now},
            {id: "reading", name: "深度阅读", icon: "📖", kind: "duration", target: 30, unit: "分钟", schedule: {type: "daily"}, group: "学习", priority: "high", createdAt: now},
            {id: "water", name: "喝水", icon: "💧", kind: "count", target: 8, unit: "杯", schedule: {type: "daily"}, group: "健康", priority: "medium", createdAt: now},
            {id: "journal", name: "写日记", icon: "✍", kind: "binary", target: 1, unit: "次", schedule: {type: "daily"}, group: "学习", priority: "medium", createdAt: now},
        ],
        events: [
            {id: "skip-journal", itemId: "journal", occurredAt: now, value: 0, unit: "次", source: "manual", kind: "skip"},
        ],
    };
}

async function boot(browser) {
    const context = await browser.newContext({
        viewport: {width: 390, height: 844},
        isMobile: true,
        hasTouch: true,
        deviceScaleFactor: 1,
    });
    const page = await context.newPage();
    const pageErrors = [];
    page.on("pageerror", (error) => pageErrors.push(error.message));
    await page.setContent(`<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>
        :root{--b3-theme-on-background:#202124;--b3-theme-on-surface-light:#6f7378;--b3-theme-background:#fff;--b3-theme-surface:#f7f7f6;--b3-theme-surface-lighter:#eeeeec;--b3-border-color:#dededb;--b3-theme-primary:#3575f0;--b3-font-family:Arial,sans-serif}
        html,body{margin:0;padding:0;background:#fff;width:100%;overflow-x:hidden}#dock{width:100%;height:844px}
    </style></head><body><div id="dock"></div></body></html>`);
    await addDistStyles(page, projectRoot);
    await page.evaluate(installMemoryKernelFs);
    const store = makeStore();
    await page.evaluate(({store}) => {
        const storageMap = new Map();
        try { window.localStorage.getItem("test"); } catch {
            Object.defineProperty(window, "localStorage", {
                value: {
                    getItem: (key) => storageMap.get(key) ?? null,
                    setItem: (key, value) => storageMap.set(key, String(value)),
                    removeItem: (key) => storageMap.delete(key),
                    clear: () => storageMap.clear(),
                },
                configurable: true,
            });
        }
        window.__storage = new Map([["checkin-store", structuredClone(store)]]);
        window.__messages = [];
        window.module = {exports: {}};
        window.siyuan = {config: {appearance: {mode: 0}, system: {appDir: "", os: "windows"}}};
        window.require = (name) => {
            if (name !== "siyuan") throw new Error(`Unexpected external: ${name}`);
            return {
                Plugin: class {
                    addIcons() {}
                    addDock(options) { window.__dockOptions = options; }
                    addTab() {}
                    addTopBar() {}
                    addCommand() {}
                    loadData(bucket) { return Promise.resolve(structuredClone(window.__storage.get(bucket) ?? "")); }
                    saveData(bucket, value) {
                        return new Promise((resolve) => setTimeout(() => {
                            window.__storage.set(bucket, structuredClone(value));
                            resolve();
                        }, 10));
                    }
                },
                getFrontend() { return "mobile"; },
                openTab() { return Promise.resolve({close() {}}); },
                showMessage(message) { window.__messages.push(String(message)); },
                fetchSyncPost: async () => ({code: 0, data: []}),
            };
        };
    }, {store});
    await page.evaluate((dicts) => { globalThis.__LV_CHECKIN_I18N__ = dicts; }, require("./i18n-browser-bootstrap.cjs")());
    await page.addScriptTag({path: path.join(projectRoot, "dist", "index.js")});
    await page.evaluate(async () => {
        const PluginClass = window.module.exports.default || window.module.exports;
        window.__plugin = new PluginClass();
        window.__plugin.onload();
        const readyPromise = window.siyuanCheckin.whenReady();
        window.__dockOptions.init.call({element: document.querySelector("#dock")});
        await window.__plugin.onLayoutReady();
        await readyPromise;
    });
    await page.locator("#dock .lc-checkin--today").waitFor();
    await page.evaluate(() => document.querySelectorAll("#lv-notice-host .lv-notice-close-btn").forEach((button) => button.click()));
    await page.waitForTimeout(120);
    return {context, page, pageErrors};
}

async function cardState(page, itemId) {
    return page.evaluate((itemId) => {
        const events = window.__plugin.store.events.filter((event) => event.itemId === itemId);
        const card = document.querySelector(`.lc-checkin__item[data-item-id="${itemId}"]`);
        return {
            events: events.map((event) => ({kind: event.kind ?? null, value: Number(event.value) || 0, localDate: event.localDate ?? null})),
            skipCount: events.filter((event) => event.kind === "skip").length,
            nonSkipValue: events.filter((event) => event.kind !== "skip").reduce((sum, event) => sum + (Number(event.value) || 0), 0),
            cardClass: card?.className || "",
            cardText: card?.textContent || "",
            isSkipTag: Boolean(card?.querySelector(".is-skip-tag")),
        };
    }, itemId);
}

async function mainBox(target) {
    await target.evaluate((element) => element.scrollIntoView({block: "center", inline: "center"}));
    await target.page().waitForTimeout(60);
    const box = await target.boundingBox();
    assert.ok(box && box.width > 0 && box.height > 0, "main action must be visible");
    return box;
}

async function assertNoHoverOrFocusShift(page, card, main, label) {
    const before = await mainBox(main);
    await page.mouse.move(before.x + before.width / 2, before.y + before.height / 2);
    await page.waitForTimeout(60);
    const hovered = await main.boundingBox();
    assert.ok(hovered, `${label}: main action remains measurable on hover`);
    assert.equal(hovered.x, before.x, `${label}: main action x must move 0px on hover`);
    for (const selector of [".lc-checkin__skip-action", ".lc-checkin__reflection-action"]) {
        const hidden = card.locator(`.lc-checkin__item-action > ${selector}`);
        if (await hidden.count()) {
            assert.equal(await hidden.evaluate((element) => getComputedStyle(element).display), "none",
                `${label}: ${selector} must stay hidden on touch hover`);
        }
    }
    await main.focus();
    await page.waitForTimeout(60);
    const focused = await main.boundingBox();
    assert.ok(focused, `${label}: main action remains measurable on focus`);
    assert.equal(focused.x, before.x, `${label}: main action x must move 0px on focus-within`);
    for (const selector of [".lc-checkin__skip-action", ".lc-checkin__reflection-action"]) {
        const hidden = card.locator(`.lc-checkin__item-action > ${selector}`);
        if (await hidden.count()) {
            assert.equal(await hidden.evaluate((element) => getComputedStyle(element).display), "none",
                `${label}: ${selector} must stay hidden on focus-within`);
        }
    }
    await page.mouse.move(2, 2);
    await page.evaluate(() => { if (document.activeElement instanceof HTMLElement) document.activeElement.blur(); });
    await page.waitForTimeout(60);
    return before.x;
}

async function tapMain(page, main, fraction) {
    const box = await mainBox(main);
    assert.ok(box.y >= 0 && box.y + box.height <= 844, `tap target must fit the 390x844 viewport: ${JSON.stringify(box)}`);
    await page.touchscreen.tap(box.x + box.width * fraction, box.y + box.height / 2);
}

async function testBinary(browser) {
    const {context, page, pageErrors} = await boot(browser);
    try {
        const card = page.locator('.lc-checkin__item[data-item-id="stretch"]');
        const main = card.locator(".lc-checkin__item-action > .lc-checkin__record-button");
        await assertNoHoverOrFocusShift(page, card, main, "binary 打卡");
        await tapMain(page, main, 0.85);
        await page.waitForFunction(() => window.__plugin.store.events.some((event) => event.itemId === "stretch" && event.kind !== "skip" && Number(event.value) >= 1), {timeout: 5000});
        await page.waitForTimeout(80);
        const state = await cardState(page, "stretch");
        assert.equal(state.skipCount, 0, "binary tap must not write a skip event");
        assert.ok(!state.cardClass.includes("is-skip"), "binary card must not become 已跳过");
        assert.ok(!state.cardText.includes("已跳过"), "binary card must not show 已跳过");
        assert.ok(state.cardClass.includes("is-complete"), "binary card completes after tapping 打卡");
        assert.deepEqual(pageErrors, []);
        console.log("✔ mobile touch: binary 打卡 right-half tap completes without skip");
    } finally { await context.close(); }
}

async function testFocusPrimary(browser) {
    const {context, page, pageErrors} = await boot(browser);
    try {
        const card = page.locator('.lc-checkin__item[data-item-id="reading"]');
        const main = card.locator(".lc-checkin__item-action > .lc-checkin__focus-button.lc-checkin__focus-primary");
        await assertNoHoverOrFocusShift(page, card, main, "focus-primary 专注");
        await tapMain(page, main, 0.85);
        await page.waitForFunction(() => window.__plugin?.focusTimerState?.itemId === "reading", {timeout: 5000});
        await page.waitForTimeout(80);
        const state = await cardState(page, "reading");
        assert.equal(state.skipCount, 0, "focus tap must not write a skip event");
        assert.ok(!state.cardClass.includes("is-skip"), "focus card must not become 已跳过");
        assert.ok(!state.cardText.includes("已跳过"), "focus card must not show 已跳过");
        assert.ok(await page.locator("[data-focus-timer]").count() > 0, "focus timer panel opens after tapping 专注");
        assert.deepEqual(pageErrors, []);
        console.log("✔ mobile touch: focus-primary 专注 right-half tap starts focus without skip");
    } finally { await context.close(); }
}

async function testNumeric(browser) {
    const {context, page, pageErrors} = await boot(browser);
    try {
        const card = page.locator('.lc-checkin__item[data-item-id="water"]');
        const main = card.locator(".lc-checkin__item-action > .lc-checkin__quick-button");
        await assertNoHoverOrFocusShift(page, card, main, "numeric quick-button");
        const before = await cardState(page, "water");
        await tapMain(page, main, 0.85);
        await page.waitForFunction((beforeValue) => window.__plugin.store.events
            .filter((event) => event.itemId === "water" && event.kind !== "skip")
            .reduce((sum, event) => sum + (Number(event.value) || 0), 0) > beforeValue, before.nonSkipValue, {timeout: 5000});
        await page.waitForTimeout(80);
        const state = await cardState(page, "water");
        assert.equal(state.skipCount, 0, "numeric tap must not write a skip event");
        assert.ok(state.nonSkipValue > before.nonSkipValue, "numeric progress/completion count increments");
        assert.ok(!state.cardClass.includes("is-skip"), "numeric card must not become 已跳过");
        assert.ok(!state.cardText.includes("已跳过"), "numeric card must not show 已跳过");
        assert.deepEqual(pageErrors, []);
        console.log("✔ mobile touch: numeric quick-button right-half tap increments without skip");
    } finally { await context.close(); }
}

async function testSkippedCard(browser) {
    const {context, page, pageErrors} = await boot(browser);
    try {
        const card = page.locator('.lc-checkin__item[data-item-id="journal"]');
        const main = card.locator(".lc-checkin__item-action > .lc-checkin__record-button");
        const skip = card.locator(".lc-checkin__item-action > .lc-checkin__skip-action");
        await page.mouse.move(2, 2);
        await page.evaluate(() => { if (document.activeElement instanceof HTMLElement) document.activeElement.blur(); });
        await card.scrollIntoViewIfNeeded();
        await page.waitForTimeout(80);
        assert.ok(await card.evaluate((element) => element.classList.contains("is-skip")), "fixture card starts skipped");
        assert.equal(await skip.isVisible(), true, "skipped card 恢复 action must be visible without hover/focus");
        assert.match((await skip.textContent()) || "", /恢复/, "skipped card action text must be 恢复");
        await skip.evaluate((element) => element.scrollIntoView({block: "center", inline: "center"}));
        await page.waitForTimeout(60);
        const skipBox = await skip.boundingBox();
        const mainBoxValue = await main.boundingBox();
        assert.ok(skipBox && mainBoxValue, "skipped card actions must be measurable");
        assert.ok(skipBox.x + skipBox.width <= mainBoxValue.x + 1,
            `恢复 must sit left of 打卡 (skip=${JSON.stringify(skipBox)}, main=${JSON.stringify(mainBoxValue)})`);
        const hoverShift = await main.boundingBox();
        await main.focus();
        await page.waitForTimeout(60);
        assert.equal((await main.boundingBox()).x, hoverShift.x, "skipped card 打卡 x stays 0px on focus-within");
        assert.equal(await skip.isVisible(), true, "skipped card 恢复 stays visible on focus-within");
        await page.evaluate(() => { if (document.activeElement instanceof HTMLElement) document.activeElement.blur(); });
        await page.mouse.move(2, 2);
        await page.waitForTimeout(60);
        await tapMain(page, main, 0.5);
        await page.waitForFunction(() => window.__plugin.store.events.some((event) => event.itemId === "journal" && event.kind !== "skip" && Number(event.value) >= 1), {timeout: 5000});
        await page.waitForTimeout(80);
        const state = await cardState(page, "journal");
        assert.ok(state.nonSkipValue >= 1, "skipped card completes after tapping 打卡");
        assert.ok(state.cardClass.includes("is-complete"), "skipped card moves to completed state");
        assert.ok(!state.cardClass.includes("is-skip"), "completed card no longer renders as skipped");
        assert.deepEqual(pageErrors, []);
        console.log("✔ mobile touch: skipped card keeps 恢复 left of 打卡 without hover/focus and 打卡 completes");
    } finally { await context.close(); }
}

(async () => {
    const browser = await chromium.launch({
        headless: true,
        channel: "chromium",
        executablePath: process.env.CHECKIN_BROWSER,
    });
    try {
        await testBinary(browser);
        await testFocusPrimary(browser);
        await testNumeric(browser);
        await testSkippedCard(browser);
    } finally {
        await browser.close();
    }
    console.log("Mobile touch main-action regression passed (390×844, isMobile/hasTouch).");
})().catch((error) => {
    console.error(error);
    process.exit(1);
});
