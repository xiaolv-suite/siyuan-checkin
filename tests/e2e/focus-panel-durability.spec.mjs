/* E2E 真实回归测试：
   验证打卡在 quick-dialog 与 tab 多 root 场景下点击「开始专注」后：
   1. [DockTomato 联动] 启动后经历 started + availability false/true 抖动与多轮后台刷新，
      按钮持续显示「🍅 专注中 · 点击结束」，不自杀卸载；
   2. [多 Surface 协同] 弹窗关闭后，标签页对应卡片依然保持专注中状态；
   3. [完成结算] 触发完成事件幂等写入，只入账一次；
   4. [自带专注面板] 启动后专注面板持续驻留、时间推进、多 root 下副表面显示 mini-strip 且重绘不丢根。 */
import {expect, test} from "@playwright/test";
import {createClient, openCheckin, openTodayPage, recordedEvents, seedStore, snapshotStore} from "./helpers/app.mjs";
import path from "node:path";
import fs from "node:fs";

const repoRoot = path.resolve(import.meta.dirname, "..", "..");
const screenshotDir = path.join(repoRoot, ".artifacts", "e2e", "test-results", "focus-durability");

test.beforeAll(() => {
    fs.mkdirSync(screenshotDir, {recursive: true});
});

test("真实多 root 交互：开始专注后可用性抖动与多轮重绘下，专注状态与面板持续驻留、计时推进且单次入账", async ({page}) => {
    const client = createClient();
    await openCheckin(page);

    const runId = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const dtItem = {
        id: `dt-dur-${runId}`,
        name: `番茄精读 ${runId}`,
        icon: "📖",
        kind: "duration",
        target: 25,
        unit: "分钟",
        schedule: {type: "daily"},
        completionSource: "manual",
    };
    const builtinItem = {
        id: `bi-dur-${runId}`,
        name: `沉浸冥想 ${runId}`,
        icon: "🧘",
        kind: "duration",
        target: 20,
        unit: "分钟",
        schedule: {type: "daily"},
        completionSource: "manual",
    };

    const initialStore = await snapshotStore(page);
    await seedStore(client, initialStore, [dtItem, builtinItem]);
    await page.reload();
    await openCheckin(page);

    // ==========================================
    // 阶段一：DockTomato 联动启动、抖动保持与多 Surface 协同
    // ==========================================

    // 1. 打开主工作区 Tab 页
    await openTodayPage(page);
    await page.waitForSelector(`.lc-checkin--today [data-item-id="${dtItem.id}"]`, {timeout: 15000});

    // 2. 注入模拟 DockTomato Facade (API v1)
    await page.evaluate(() => {
        window.__mockDtFacade1 = {
            version: 1,
            capabilities: ["status", "start", "pause", "completion-event"],
            status: {ready: true, active: false, running: false, paused: false, sessionId: undefined},
            starts: [],
            pauses: [],
            getStatus() { return this.status; },
            async start(input) {
                this.starts.push(input);
                this.status = {
                    ready: true,
                    active: true,
                    running: true,
                    paused: false,
                    sessionId: `dt-sess-${Date.now()}`,
                    mode: "countdown",
                    context: input.context,
                };
                return this.status;
            },
            async pause(opts) {
                this.pauses.push(opts);
                this.status = {...this.status, active: false, running: false, paused: true};
                return this.status;
            },
        };
        window.__dockTomato = {focus: window.__mockDtFacade1};
        window.dispatchEvent(new CustomEvent("tomato:focus-api-availability-changed", {detail: {available: true}}));

        // 将插件当前设置指定为 docktomato
        const app = window.siyuan?.ws?.app;
        const plugin = app?.plugins?.find((p) => p.name === "siyuan-checkin");
        plugin.focusTimerProvider = "docktomato";
    });

    // 3. 打开快速弹窗 (形成 Tab + QuickDialog 双 root 共存)
    await page.evaluate(() => {
        const app = window.siyuan?.ws?.app;
        const plugin = app?.plugins?.find((p) => p.name === "siyuan-checkin");
        plugin.openQuickDialog();
    });

    const dialogCardSel = `.lc-checkin-dialog-host [data-item-id="${dtItem.id}"]`;
    await page.waitForSelector(dialogCardSel, {timeout: 10000});

    // 4. 在快速弹窗中点击「开始专注」
    const dialogFocusBtnSel = `${dialogCardSel} button[data-action="focus"]`;
    await page.click(dialogFocusBtnSel);

    // 断言按钮已进入专注中状态
    await expect.poll(async () => {
        return page.evaluate((sel) => {
            const btn = document.querySelector(sel);
            return btn?.textContent?.includes("专注中") && btn?.classList.contains("is-focusing");
        }, dialogFocusBtnSel);
    }, {timeout: 10000}).toBe(true);

    // 5. 模拟 started 与 availability: false 瞬态抖动 (云同步 / 插件重载引发)
    await page.evaluate(() => {
        const sessId = window.__mockDtFacade1.status.sessionId;
        window.dispatchEvent(new CustomEvent("tomato:focus-session-started", {detail: {sessionId: sessId}}));
        window.dispatchEvent(new CustomEvent("tomato:focus-api-availability-changed", {detail: {available: false}}));
    });
    await page.waitForTimeout(300);

    // 关键断言 1：available: false 抖动后，按钮绝不卸载自杀，持续保持专注中
    const stillFocusingAfterFalse = await page.evaluate((sel) => {
        const btn = document.querySelector(sel);
        return btn?.textContent?.includes("专注中") && btn?.classList.contains("is-focusing");
    }, dialogFocusBtnSel);
    expect(stillFocusingAfterFalse, "available: false 抖动期间不得自杀卸载").toBe(true);

    // 6. 模拟新实例加载完成并恢复同一会话 (新 facade2 + available: true)
    await page.evaluate((itemId) => {
        const existingSessionId = window.__mockDtFacade1.status.sessionId;
        window.__mockDtFacade2 = {
            version: 1,
            capabilities: ["status", "start", "pause", "completion-event"],
            status: {
                ready: true,
                active: true,
                running: true,
                paused: false,
                sessionId: existingSessionId,
                mode: "countdown",
                context: {consumer: "siyuan-checkin", itemId},
            },
            starts: [],
            pauses: [],
            getStatus() { return this.status; },
            async pause(opts) {
                this.pauses.push(opts);
                this.status = {...this.status, active: false, running: false, paused: true};
                return this.status;
            },
        };
        window.__dockTomato = {focus: window.__mockDtFacade2};
        window.dispatchEvent(new CustomEvent("tomato:focus-api-availability-changed", {detail: {available: true}}));
    }, dtItem.id);
    await page.waitForTimeout(300);

    // 7. 触发多轮后台重绘与跨 Surface 刷新
    await page.evaluate(() => {
        const app = window.siyuan?.ws?.app;
        const plugin = app?.plugins?.find((p) => p.name === "siyuan-checkin");
        plugin.renderBackgroundUpdate();
        window.dispatchEvent(new Event("focus"));
    });

    // 关键断言 2：换绑新 facade 且多轮刷新后，活跃适配器平滑转移，卡片持续高亮专注中
    const dialogBtnAfterRebind = await page.evaluate((sel) => {
        const btn = document.querySelector(sel);
        return {
            text: btn?.textContent?.trim(),
            focusing: btn?.classList.contains("is-focusing"),
        };
    }, dialogFocusBtnSel);
    expect(dialogBtnAfterRebind.focusing).toBe(true);
    expect(dialogBtnAfterRebind.text).toContain("专注中");

    // 8. 关闭快速弹窗，断言主标签页 (剩余 root) 的对应卡片同样维持专注中
    await page.evaluate(() => {
        const app = window.siyuan?.ws?.app;
        const plugin = app?.plugins?.find((p) => p.name === "siyuan-checkin");
        plugin.closeQuickDialog();
    });

    const tabCardSel = `.lc-checkin--today [data-item-id="${dtItem.id}"]`;
    await page.waitForSelector(tabCardSel, {timeout: 10000});
    const tabBtnSel = `${tabCardSel} button[data-action="focus"]`;

    // 关键断言 3：原弹窗 root 销毁后，宿主转移至剩余 root，标签页卡片依然保持专注中
    const tabBtnStatus = await page.evaluate((sel) => {
        const btn = document.querySelector(sel);
        return {
            text: btn?.textContent?.trim(),
            focusing: btn?.classList.contains("is-focusing"),
        };
    }, tabBtnSel);
    expect(tabBtnStatus.focusing).toBe(true);
    expect(tabBtnStatus.text).toContain("专注中");

    // 保存当前双 Surface 协同状态截图
    await page.screenshot({path: path.join(screenshotDir, "docktomato-surface-focusing.png")});

    // 9. 点击标签页卡片上的「点击结束」按钮，触发暂停并完成推送
    await page.click(tabBtnSel);
    await expect.poll(async () => {
        return page.evaluate(() => window.__mockDtFacade2.pauses.length);
    }, {timeout: 10000}).toBe(1);

    // 模拟推送完成事件
    const currentSessionId = await page.evaluate(() => window.__mockDtFacade2.status.sessionId);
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
    }, {sessionId: currentSessionId, itemId: dtItem.id});

    // 关键断言 4：完成入账严格为 1 次，无重复写入
    // 完成事件经 shard coalesce 2s 落盘，等足再读。
    await page.waitForTimeout(2500);
    const dtEvents = await recordedEvents(client, dtItem.id);
    expect(dtEvents.length, "必须成功且仅入账一次").toBe(1);

    // ==========================================
    // 阶段二：自带专注面板 (Builtin) 持续驻留与多 Root 协调
    // ==========================================

    // 1. 切换为自带番茄钟并打开快速弹窗
    await page.evaluate(() => {
        const app = window.siyuan?.ws?.app;
        const plugin = app?.plugins?.find((p) => p.name === "siyuan-checkin");
        plugin.focusTimerProvider = "builtin";
        plugin.openQuickDialog();
    });

    const biDialogCardSel = `.lc-checkin-dialog-host [data-item-id="${builtinItem.id}"]`;
    await page.waitForSelector(biDialogCardSel, {timeout: 10000});

    // 2. 点击「开始专注」
    const biDialogFocusBtnSel = `${biDialogCardSel} button[data-action="focus"]`;
    await page.click(biDialogFocusBtnSel);

    // 关键断言 5：快速弹窗中成功渲染专注面板 [data-focus-timer]
    const dialogTimerSel = ".lc-checkin-dialog-host [data-focus-timer]";
    await page.waitForSelector(dialogTimerSel, {timeout: 10000});

    // 3. 验证主标签页 (非主 focusTimerRoot) 自动同步渲染 mini-strip
    const tabMiniStripSel = ".lc-checkin--today [data-focus-mini]";
    await expect.poll(async () => {
        return page.evaluate((sel) => Boolean(document.querySelector(sel)), tabMiniStripSel);
    }, {timeout: 10000}).toBe(true);

    // 4. 观察计时推进（至少推进 1 秒）
    const initialRemaining = await page.evaluate(() => {
        const el = document.querySelector(".lc-checkin-dialog-host [data-focus-remaining]");
        return el?.textContent?.trim();
    });

    await page.waitForTimeout(1600);

    const advancedRemaining = await page.evaluate(() => {
        const el = document.querySelector(".lc-checkin-dialog-host [data-focus-remaining]");
        return el?.textContent?.trim();
    });

    expect(initialRemaining).toBeDefined();
    expect(advancedRemaining).toBeDefined();
    expect(initialRemaining !== advancedRemaining, "计时器必须随秒级推进更新剩余时间").toBe(true);

    // 5. 再次触发多轮后台重绘，断言面板依然存在，不会被误卸载消失
    await page.evaluate(() => {
        const app = window.siyuan?.ws?.app;
        const plugin = app?.plugins?.find((p) => p.name === "siyuan-checkin");
        plugin.renderBackgroundUpdate();
        for (const root of plugin.roots()) plugin.renderInto(root);
    });

    const isPanelStillMounted = await page.evaluate((sel) => Boolean(document.querySelector(sel)), dialogTimerSel);
    expect(isPanelStillMounted, "多轮重绘后自带专注面板必须持续在位").toBe(true);

    // 保存最终自带专注面板截图
    await page.screenshot({path: path.join(screenshotDir, "builtin-panel-durability.png")});
});
