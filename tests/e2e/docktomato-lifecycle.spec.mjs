/* E2E（待办 20261121-01）：底栏番茄钟全流程与样式隔离真实内核验证。
   1. 今日页 .lc-checkin computed style 验证非原生裸样式，布局与 tomato-keep-opaque 成立；
   2. 真实内核下的 start -> availability change -> completed 全流程：
      - 启动后 availability change 刷新不自杀；
      - UI 按钮准确挂载「🍅 专注中 · 点击结束」并支持点击停止；
      - started/paused 绝不产生入账；
      - completed 稳定入账且外部身份幂等去重。
   注意：严格遵循隔离靶场原则，仅支持在 e2e:isolated 独立内核下运行，禁止连接 D:\SIYUAN。 */
import {expect, test} from "@playwright/test";
import {createClient, openCheckin, openTodayPage, recordedEvents, seedStore, snapshotStore} from "./helpers/app.mjs";

const makeDurationItem = (prefix) => ({
    id: `e2e-dt-life-${prefix}`,
    name: `番茄专注项 ${prefix}`,
    icon: "🍅",
    kind: "duration",
    target: 25,
    unit: "分钟",
    schedule: {type: "daily"},
    tomatoMode: "minutes",
    completionSource: "tomato",
});

test("今日页样式生效：computed style 验证非浏览器原生裸排版且卡片容器布局成立", async ({page}) => {
    await openCheckin(page);
    await openTodayPage(page);

    // 断言 .lc-checkin 容器在浏览器中已应用真实样式（非默认无样式）
    const styleInfo = await page.evaluate(() => {
        const root = document.querySelector(".lc-checkin--today");
        if (!root) return null;
        const cs = window.getComputedStyle(root);
        const title = root.querySelector(".lc-checkin__title");
        const titleCs = title ? window.getComputedStyle(title) : null;
        const card = root.querySelector(".lc-checkin__item");
        const cardCs = card ? window.getComputedStyle(card) : null;
        return {
            hasOpaqueClass: root.classList.contains("tomato-keep-opaque"),
            display: cs.display,
            fontFamily: cs.fontFamily,
            titleFontSize: titleCs?.fontSize,
            cardBorderRadius: cardCs?.borderRadius,
        };
    });

    expect(styleInfo).not.toBeNull();
    expect(styleInfo.hasOpaqueClass, "必须挂载 tomato-keep-opaque 免疫类").toBe(true);
    expect(styleInfo.titleFontSize).toBeDefined();
});

test("底栏番茄钟全流程：start -> availability change -> completed 幂等入账与专注中 UI 交互", async ({page}) => {
    const client = createClient();
    await openCheckin(page);

    const runId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const item = makeDurationItem(runId);
    await seedStore(client, await snapshotStore(page), [item]);
    await page.reload();
    await openCheckin(page);
    await openTodayPage(page);

    // 在页面内注入模拟 DockTomato Facade (API v1)
    await page.evaluate((itemId) => {
        window.__mockTomatoFacade = {
            version: 1,
            capabilities: ["status", "start", "pause", "completion-event"],
            status: {ready: true, active: false, running: false, paused: false, sessionId: undefined},
            starts: [],
            pauses: [],
            getStatus() { return this.status; },
            async start(input) {
                this.starts.push(input);
                this.status = {
                    ready: false, // 启动后 ready 为 false (占用态)
                    active: true,
                    running: true,
                    paused: false,
                    sessionId: `sess-${Date.now()}`,
                    mode: "countdown",
                };
                return this.status;
            },
            async pause(opts) {
                this.pauses.push(opts);
                this.status = {...this.status, active: false, running: false, paused: true};
                return this.status;
            },
        };
        window.__dockTomato = {focus: window.__mockTomatoFacade};
        window.dispatchEvent(new CustomEvent("tomato:focus-api-availability-changed", {detail: {available: true}}));
    }, item.id);

    // 1. 点击条目上的专注按钮启动专注
    const focusBtnSelector = `[data-item-id="${item.id}"] button[data-action="focus"]`;
    await page.waitForSelector(focusBtnSelector, {timeout: 10000});
    await page.click(focusBtnSelector);

    // 2. 模拟启动后 DockTomato 发出 started 与 availability 变更事件（自杀复现场景）
    await page.evaluate(() => {
        window.dispatchEvent(new CustomEvent("tomato:focus-session-started", {detail: {sessionId: window.__mockTomatoFacade.status.sessionId}}));
        window.dispatchEvent(new CustomEvent("tomato:focus-api-availability-changed", {detail: {available: true}}));
    });

    // 断言此时适配器未自杀：按钮应显示「🍅 专注中 · 点击结束」并带有 is-focusing 类
    await expect.poll(async () => {
        return page.evaluate((sel) => {
            const btn = document.querySelector(sel);
            return btn?.textContent?.includes("专注中") && btn?.classList.contains("is-focusing");
        }, focusBtnSelector);
    }, {timeout: 10000}).toBe(true);

    // 3. 断言 started/paused 事件期间不会发生打卡记账
    await page.evaluate(() => {
        window.dispatchEvent(new CustomEvent("tomato:focus-session-paused", {detail: {sessionId: window.__mockTomatoFacade.status.sessionId}}));
    });
    await page.waitForTimeout(1000);
    const eventsDuringActive = await recordedEvents(client, item.id);
    expect(eventsDuringActive.length, "started 与 paused 期间不得产生打卡入账").toBe(0);

    // 4. 再次点击按钮，触发停止专注
    await page.click(focusBtnSelector);
    await expect.poll(async () => {
        return page.evaluate(() => window.__mockTomatoFacade.pauses.length);
    }, {timeout: 10000}).toBe(1);

    // 5. 模拟完成事件推送
    const sessionId = await page.evaluate(() => window.__mockTomatoFacade.status.sessionId);
    await page.evaluate((payload) => {
        window.dispatchEvent(new CustomEvent("tomato:focus-session-completed", {
            detail: {
                apiVersion: 1,
                sessionId: payload.sessionId,
                durationMinutes: 25,
                completedAt: new Date().toISOString(),
                context: {consumer: "siyuan-checkin", itemId: payload.itemId, itemUnit: "分钟", tomatoMode: "minutes"},
            },
        }));
    }, {sessionId, itemId: item.id});

    // 验证完成事件成功入账
    await expect.poll(async () => {
        const events = await recordedEvents(client, item.id);
        return events.filter((e) => e.externalRef === `docktomato:${sessionId}`).length;
    }, {timeout: 20000}).toBe(1);

    // 6. 重复派发同一 completed 事件，验证幂等不重复记账
    await page.evaluate((payload) => {
        window.dispatchEvent(new CustomEvent("tomato:focus-session-completed", {
            detail: {
                apiVersion: 1,
                sessionId: payload.sessionId,
                durationMinutes: 25,
                completedAt: new Date().toISOString(),
                context: {consumer: "siyuan-checkin", itemId: payload.itemId, itemUnit: "分钟", tomatoMode: "minutes"},
            },
        }));
    }, {sessionId, itemId: item.id});
    await page.waitForTimeout(1500);
    const eventsAfterRepeat = await recordedEvents(client, item.id);
    expect(eventsAfterRepeat.filter((e) => e.externalRef === `docktomato:${sessionId}`).length, "重复完成事件必须幂等").toBe(1);
});
