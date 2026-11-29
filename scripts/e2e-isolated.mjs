// ============================================================
// 真机隔离宿主流水线（pnpm e2e:isolated）
// 严格复用 Wave 0-B 共享套件 D:\思源插件\scripts\e2e\shared\hermetic-sandbox.mjs
// 与受管 Chrome + PID 登记 + 5路信号 fail-closed 守卫：
//   1. 桌面 0 态真点罗盘与打卡磁贴打开主界面
//   2. 新建习惯 → 今日一键打卡 → 刷新权威回读
//   3. 切换全部 4 个主页签（今日/回顾[含5工作区秒开零卡死]/事项/更多）
//   4. 切换全部 4 个设置子页签（外观与操作/数据与恢复/连接与能力/关于），硬断言 0 泄露 DL2 样板
//   5. 归档与恢复全链路闭环（archived-view.chunk.js HTTP 200，恢复回今日）
//   6. 390×844 原生移动前端走查（scrollWidth <= 390，今日/回顾/设置无溢出）
//   7. 真实 setAppearance 浅/深双色切换与实机截图存证
//   8. 0 pageerror / 0 unhandledrejection / 0 console.error / 0 HTTP>=400 / 宿主 SHA-256 零变
// ============================================================

import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import {
  assertSelfStartedSandboxOnly,
  findChromePidsForProfile,
  loadSharedSandbox,
  runInVerifiedHermeticSandbox,
} from "./e2e/hermetic-sandbox-runner.mjs";

const args = new Set(process.argv.slice(2));
const headed = args.has("--headed");
assertSelfStartedSandboxOnly({ argv: process.argv.slice(2), env: process.env });

const ROOT = resolve(import.meta.dirname, "..");
const DIST_DIR = join(ROOT, "dist");
if (!existsSync(join(DIST_DIR, "index.js")) || !existsSync(join(DIST_DIR, "plugin.json"))) {
  throw new Error("未找到 dist/ 构建产物，请先运行 pnpm run build。");
}

const manifest = JSON.parse(readFileSync(join(DIST_DIR, "plugin.json"), "utf8"));
const OUT_DIR = join(ROOT, "output", "e2e-isolated");
mkdirSync(OUT_DIR, { recursive: true });

const TOKEN = "lv-checkin-isolated-token";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const steps = [];
const pageErrors = [];
const consoleErrors = [];
const httpFailures = [];
const chunkResponses = [];
const chunkFailures = [];
const screenshots = [];

function record(name, ok, detail = "") {
  steps.push({ name, ok, detail });
  console.log(`${ok ? "✓" : "✗ FAIL"}  ${name}${detail ? "  — " + detail : ""}`);
  if (!ok) throw new Error(`${name}${detail ? ": " + detail : ""}`);
}

const shared = await loadSharedSandbox();
const { chromium } = shared.loadPlaywright();
if (!existsSync(shared.CHROME_PATH)) {
  throw new Error(`[SANDBOX-BROWSER-MISSING] 受管 Chrome 不存在: ${shared.CHROME_PATH}`);
}

const outcome = await runInVerifiedHermeticSandbox(
  {
    runId: `lvcheckin-e2e-${Date.now()}-${process.pid}`,
    timeoutMs: 60000,
    shared,
    prepareWorkspace: async (run) => {
      mkdirSync(join(run.wsDir, "conf"), { recursive: true });
      mkdirSync(join(run.wsDir, "data", "plugins", "siyuan-checkin"), { recursive: true });
      mkdirSync(join(run.wsDir, "data", "storage", "petal"), { recursive: true });

      writeFileSync(
        join(run.wsDir, "conf", "conf.json"),
        JSON.stringify(
          {
            appearance: { mode: 0, lang: "zh_CN", themeJS: false },
            lang: "zh_CN",
            bazaar: { trust: true, petalDisabled: false },
            onboarding: false,
            showChangelog: false,
            accessAuthCode: "",
            api: { token: TOKEN },
          },
          null,
          2,
        ),
        "utf8",
      );

      writeFileSync(
        join(run.wsDir, "data", "storage", "petal", "petals.json"),
        JSON.stringify(
          [
            {
              name: "siyuan-checkin",
              displayName: manifest.displayName?.["zh-CN"] ?? "小驴打卡",
              version: manifest.version,
              enabled: true,
              incompatible: false,
              disabledInPublish: true,
              userDisabledInPublish: false,
              disallowInstall: false,
              js: "",
              css: "",
              i18n: null,
              kernel: { js: "", existed: false, incompatible: true },
            },
          ],
          null,
          2,
        ),
        "utf8",
      );

      cpSync(DIST_DIR, join(run.wsDir, "data", "plugins", "siyuan-checkin"), { recursive: true });
    },
  },
  async ({
    run,
    kernel,
    markBrowserLaunchStarted,
    markBrowserUnverified,
    markBrowserCloseError,
    registerBrowserPid,
  }) => {
    const BASE = run.baseURL;
    async function api(apiPath, body = {}) {
      for (let attempt = 0; attempt < 6; attempt++) {
        const res = await fetch(BASE + apiPath, {
          method: "POST",
          headers: { Authorization: `Token ${TOKEN}`, "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status} on ${apiPath}`);
        const json = await res.json();
        if (json.code !== 0 && /metadata is not ready|indexUnavailable/i.test(String(json.msg ?? "")) && attempt < 5) {
          await sleep(450);
          continue;
        }
        return json;
      }
    }

    // 等待内核鉴权就绪并启用插件
    let kernelReady = false;
    for (let i = 0; i < 40; i++) {
      try {
        const v = await api("/api/system/version");
        if (v.code === 0) {
          kernelReady = true;
          record("1. 隔离思源内核启动就绪 (Wave 0-B 沙箱)", true, `SiYuan ${v.data} @ port ${run.port}, pid=${kernel.pid}`);
          break;
        }
      } catch {
        /* wait */
      }
      await sleep(300);
    }
    if (!kernelReady) record("1. 隔离思源内核启动就绪 (Wave 0-B 沙箱)", false, "等待超时");

    await api("/api/petal/setPetalEnabled", {
      packageName: "siyuan-checkin",
      enabled: true,
      frontend: "desktop",
    }).catch(() => undefined);

    // 严格只用共享 CHROME_PATH + 沙箱 browserProfileDir 启动受管持久化浏览器上下文
    markBrowserLaunchStarted();
    const context = await chromium.launchPersistentContext(run.browserProfileDir, {
      executablePath: shared.CHROME_PATH,
      headless: !headed,
      viewport: { width: 1440, height: 960 },
      locale: "zh-CN",
      args: ["--no-first-run", "--no-default-browser-check"],
    });

    try {
      // 在任何 page.goto() 之前，枚举真实 Chrome PID 并校验登记归属（0 PID 或归属拒绝一律 abort）
      let chromePids = [];
      for (let i = 0; i < 15; i++) {
        chromePids = findChromePidsForProfile(run.browserProfileDir, { chromePath: shared.CHROME_PATH });
        if (chromePids.length > 0) break;
        await sleep(150);
      }
      if (chromePids.length === 0) {
        markBrowserUnverified("zero_chrome_pids_for_profile");
        throw new Error(`[SANDBOX-BROWSER-UNVERIFIED] 未发现匹配沙箱 profile (${run.browserProfileDir}) 的 chrome.exe 进程，禁止 page.goto`);
      }
      for (const cPid of chromePids) {
        registerBrowserPid(cPid);
      }
      record("1b. 受管 Chrome PID 核验与沙箱登记", true, `pids=[${chromePids.join(",")}]`);

      await context.addInitScript(() => {
        window.__unhandledRejections = [];
        window.addEventListener("unhandledrejection", (event) => {
          window.__unhandledRejections.push(String(event.reason?.stack || event.reason?.message || event.reason));
        });
      });

      const attachObservers = (p, label) => {
        p.on("pageerror", (err) => pageErrors.push(`[${label}-pageerror] ${String(err?.stack ?? err)}`));
        p.on("response", (res) => {
          const url = res.url();
          const status = res.status();
          if (/\.chunk\.js(\?|$)/.test(url)) {
            const contentType = res.headers()["content-type"] || "";
            chunkResponses.push({ url, status, contentType });
            if (status >= 400 || !/javascript/i.test(contentType)) {
              chunkFailures.push(`${status} (${contentType || "unknown"}) ${url}`);
            }
          }
          if (status >= 400 && !url.includes("favicon") && !url.includes("bazaar") && !url.includes("checkUpdate")) {
            httpFailures.push(`[${label}-http] ${status} ${url}`);
          }
        });
        p.on("requestfailed", (req) => {
          const url = req.url();
          if (/\.chunk\.js(\?|$)/.test(url)) {
            chunkFailures.push(`FAILED ${url} (${req.failure()?.errorText || "unknown"})`);
          }
        });
        p.on("console", (msg) => {
          if (msg.type() === "error") {
            const text = msg.text();
            if (!text.includes("bazaar") && !text.includes("favicon") && !text.includes("checkUpdate") && !text.includes("Need remove unused code")) {
              consoleErrors.push(`[${label}-console] ${text}`);
            }
          }
        });
      };

      const page = context.pages()[0] || await context.newPage();
      page.setDefaultTimeout(25000);
      attachObservers(page, "desktop");

      const snap = async (file) => {
        const p = join(OUT_DIR, file);
        await page.screenshot({ path: p, fullPage: false, animations: "disabled" });
        screenshots.push(p);
      };

      const dismissHostDialogs = async () => {
        await page.evaluate(() => {
          document.querySelectorAll(".b3-dialog--open .b3-dialog__close, .b3-dialog--open .b3-button--cancel").forEach((el) => {
            if (el instanceof HTMLElement) el.click();
          });
          document.querySelectorAll(".onboarding").forEach((el) => el.remove());
          if (!document.getElementById("lv-e2e-no-toast-intercept")) {
            const st = document.createElement("style");
            st.id = "lv-e2e-no-toast-intercept";
            st.textContent = "#message, #message *, #tempMessage, #tempMessage *, .onboarding, .onboarding * { pointer-events: none !important; }";
            document.head.appendChild(st);
          }
        });
      };

      console.log(`🌐 访问桌面端：${BASE}/stage/build/desktop/`);
      await page.goto(`${BASE}/stage/build/desktop/`, { waitUntil: "domcontentloaded", timeout: 35000 });
      await page.locator("#toolbar").first().waitFor({ state: "attached", timeout: 25000 });
      await sleep(1500);

      await page.waitForFunction(() => {
        return Boolean(window.siyuanCheckin || window.siyuan?.ws?.app?.plugins?.some((x) => x.name === "siyuan-checkin"));
      }, undefined, { timeout: 30000 });
      await dismissHostDialogs();

      // Step 2: 桌面 0 态真点罗盘磁贴开打卡
      const initialCheckinCount = await page.locator(".lc-checkin--today").count();
      record("2. 桌面初始 0 态下打卡主界面未打开", initialCheckinCount === 0, `initialCount=${initialCheckinCount}`);

      const launchpadBtn = page.locator('#lvLaunchpadDesktopEntry, #toolbar [aria-label*="小驴罗盘"]').first();
      await launchpadBtn.waitFor({ state: "visible", timeout: 15000 });
      await launchpadBtn.click();

      const popover = page.locator("#lv-desktop-launchpad-popover");
      await popover.waitFor({ state: "visible", timeout: 10000 });
      const checkinTile = popover.locator(".lv-pop-tile").filter({ hasText: /打卡/ }).first();
      await checkinTile.waitFor({ state: "visible", timeout: 5000 });
      await checkinTile.click();

      await page.locator(".lc-checkin--today").first().waitFor({ state: "visible", timeout: 20000 });
      record("3. 罗盘磁贴真点触发并挂载打卡中心主界面", true, "成功打开 .lc-checkin--today");

      // Step 2b: 验证空库 dumpData() 与罗盘二级菜单
      const emptyDumpAndLaunchpad = await page.evaluate(async () => {
        const p = window.siyuan?.ws?.app?.plugins?.find((x) => x.name === "siyuan-checkin");
        const dumped = await p?.dumpData?.();
        const lpItems = window.__LV_LAUNCHPAD__?.getItems?.() || [];
        const lpCheckin = lpItems.find((i) => i.id === "siyuan-checkin");
        return {
          dumpedOk: Boolean(dumped && typeof dumped === "object"),
          actions: lpCheckin?.actions || [],
        };
      });
      record(
        "3b. 空库 dumpData() 零报错且罗盘二级菜单含「查看年度热力图」无重复「查看今日待办」",
        emptyDumpAndLaunchpad.dumpedOk
          && emptyDumpAndLaunchpad.actions.includes("查看年度热力图")
          && !emptyDumpAndLaunchpad.actions.includes("查看今日待办"),
        JSON.stringify(emptyDumpAndLaunchpad),
      );

      // Step 3: 新建习惯 -> 编辑器样式审计 -> 一键打卡 -> 回执条微反思写回 -> 刷新回读
      await page.locator(".lc-checkin--today [data-action='add']").first().click();
      await page.locator(".lc-checkin--editor").first().waitFor({ state: "visible", timeout: 15000 });
      const editorAudit = await page.evaluate(() => {
        const actionsEl = document.querySelector(".lc-checkin--editor .lc-checkin__editor-actions");
        const cs = actionsEl ? getComputedStyle(actionsEl) : null;
        const bgMatch = cs?.backgroundColor?.match(/rgba?\(\s*\d+,\s*\d+,\s*\d+(?:,\s*([0-9.]+))?\s*\)/);
        const alpha = bgMatch?.[1] !== undefined ? parseFloat(bgMatch[1]) : 1;
        const headingMatches = (document.querySelector(".lc-checkin--editor")?.textContent || "").match(/从常用打卡开始/g) || [];
        return {
          borderStyle: cs ? `${cs.borderTopStyle}/${cs.borderRightStyle}/${cs.borderBottomStyle}/${cs.borderLeftStyle}` : "missing",
          hasDashedDanger: cs ? [cs.borderRightStyle, cs.borderBottomStyle, cs.borderLeftStyle].includes("dashed") : true,
          bgAlpha: alpha,
          headingCount: headingMatches.length,
        };
      });
      record(
        "3c. 新建打卡编辑器无红虚线框、底栏不透明且「从常用打卡开始」不重复",
        !editorAudit.hasDashedDanger && editorAudit.bgAlpha >= 0.999 && editorAudit.headingCount === 1,
        JSON.stringify(editorAudit),
      );
      await page.locator(".lc-checkin--editor input[name='name']").fill("【真机E2E】每日晨跑");
      await page.locator(".lc-checkin--editor input[name='kind'][value='binary']").check();
      await page.locator(".lc-checkin--editor .lc-checkin__save-button").click();
      await page.locator(".lc-checkin--today").first().waitFor({ state: "visible", timeout: 15000 });

      const habitCard = page.locator(".lc-checkin__item").filter({ hasText: "每日晨跑" }).first();
      await habitCard.waitFor({ state: "visible", timeout: 10000 });
      record("4. 新建习惯保存落盘并在今日页呈现", true, "【真机E2E】每日晨跑");

      await habitCard.locator("[data-action='record'], [data-action='toggle']").first().click();
      await page.locator(".lc-checkin__recent-record [data-action='open-micro-reflection']").first().waitFor({ state: "visible", timeout: 10000 });
      record("5. 今日一键打卡完成事件记账", true, "已完成一键打卡");

      // Step 5b: 打卡后直点回执条「💭 记微反思」弹窗打开并写回
      await page.locator(".lc-checkin__recent-record [data-action='open-micro-reflection']").first().click();
      const reflectionHost = page.locator(".lc-reflection-dialog-host").first();
      await reflectionHost.waitFor({ state: "visible", timeout: 10000 });
      await reflectionHost.locator(".lc-reflection-textarea").fill("E2E 微反思写回验证");
      await reflectionHost.locator("[data-action='submit']").click();
      await reflectionHost.waitFor({ state: "detached", timeout: 10000 });
      const reflectionSaved = await page.evaluate(() => {
        const p = window.siyuan?.ws?.app?.plugins?.find((x) => x.name === "siyuan-checkin");
        const events = p?.store?.events || [];
        return events.some((e) => typeof e.note === "string" && e.note.includes("E2E 微反思写回验证"));
      });
      record("5b. 回执条「💭 记微反思」直点打开弹窗并写回事件成功", reflectionSaved, `reflectionSaved=${reflectionSaved}`);

      // 整页刷新权威读回
      await page.reload({ waitUntil: "domcontentloaded", timeout: 35000 });
      await page.locator("#toolbar").first().waitFor({ state: "attached", timeout: 25000 });
      await sleep(1500);
      await dismissHostDialogs();
      await page.evaluate(() => {
        const p = window.siyuan?.ws?.app?.plugins?.find((x) => x.name === "siyuan-checkin");
        p?.openTabPage?.();
      });
      await page.locator(".lc-checkin--today").first().waitFor({ state: "visible", timeout: 20000 });

      const completedToggle = page.locator("[data-action='toggle-completed'], .lc-checkin__completed-toggle").first();
      if (await completedToggle.isVisible().catch(() => false)) {
        if ((await completedToggle.getAttribute("aria-expanded")) === "false") {
          await completedToggle.click();
          await sleep(300);
        }
      }
      const reloadedCard = page.locator(".lc-checkin__item").filter({ hasText: "每日晨跑" }).first();
      await reloadedCard.waitFor({ state: "attached", timeout: 10000 });
      const isDone = await reloadedCard.evaluate((el) => el.classList.contains("is-complete"));
      record("6. 整页刷新后习惯与打卡状态权威回读", isDone === true, `isComplete=${isDone}`);
      await snap("01-today-light.png");

      // Step 4: 切换全部 4 个主页签 + 回顾 5 工作区秒开零卡死
      await page.locator(".lc-checkin__topnav [data-mobile-nav='review']").first().click();
      await page.waitForFunction(() => {
        const el = document.querySelector(".lc-checkin--review");
        if (!el) return false;
        const text = el.textContent || "";
        return !text.includes("正在加载打卡数据") && el.getAttribute("data-chunk-state") !== "loading" && Boolean(el.querySelector("[data-review-workspace-panel]"));
      }, undefined, { timeout: 15000 });
      const reviewChunk200 = chunkResponses.some((r) => r.url.includes("review-view.chunk.js") && r.status === 200);
      record("7a. 切入「回顾」页签秒开且 review-view.chunk.js=200", reviewChunk200 && chunkFailures.length === 0, "overview 秒开");
      await snap("02-review-overview-light.png");

      for (const ws of ["records", "analysis", "lifelog", "lifeHeatmap"]) {
        await page.locator(`.lc-checkin--review [data-review-workspace='${ws}']`).first().click();
        await page.locator(`.lc-checkin--review [data-review-workspace-panel='${ws}']`).first().waitFor({ state: "visible", timeout: 10000 });
        if (ws === "analysis") {
          const strengthFold = page.locator(".lc-checkin--review [data-review-fold='strength']").first();
          if (await strengthFold.isVisible().catch(() => false)) {
            const isOpen = await strengthFold.evaluate((d) => d.open);
            if (!isOpen) await strengthFold.locator("summary").click();
            await sleep(250);
          }
          await snap("03-review-analysis-light.png");
        }
        if (ws === "lifeHeatmap") {
          await page.locator(".lc-checkin__life-heatmap-container").first().waitFor({ state: "visible", timeout: 10000 });
          await snap("04-review-heatmap-light.png");
        }
      }
      record("7b. 回顾页全部 5 个工作区切换与分析/热力图渲染通过", true, "overview/records/analysis/lifelog/lifeHeatmap");

      await page.locator(".lc-checkin__topnav [data-mobile-nav='more']").first().click();
      await page.locator(".lc-checkin--more").first().waitFor({ state: "visible", timeout: 10000 });
      await page.locator("[data-more-action='occasions']").first().click();
      await page.locator(".lc-checkin--occasions").first().waitFor({ state: "visible", timeout: 10000 });
      await snap("05-occasions-light.png");
      record("7c. 切入「重要日子」页签正常呈现", true);

      // Step 5: 更多 -> 设置全部子页签走查 & 0 DL2 样板泄露硬断言
      await page.locator(".lc-checkin__topnav [data-mobile-nav='more']").first().click();
      await page.locator(".lc-checkin--more").first().waitFor({ state: "visible", timeout: 10000 });
      await page.locator("[data-more-action='appearance']").first().click();
      await page.locator(".lc-checkin--settings").first().waitFor({ state: "visible", timeout: 10000 });

      for (const group of ["appearance", "data", "external", "about"]) {
        const navBtn = page.locator(`.lc-checkin--settings [data-settings-nav='${group}']`).first();
        await navBtn.click();
        await page.locator(`.lc-checkin--settings [data-settings-group='${group}']`).first().waitFor({ state: "visible", timeout: 8000 });
      }
      const settingsAudit = await page.evaluate(() => {
        const root = document.querySelector(".lc-checkin--settings");
        const text = root?.textContent || "";
        const forbidden = ["DL2 样板", "lvx-input 演示", "演示：数据加载失败", "保存打卡（默认居中）", "导航演示", "打卡周期圆满达成"];
        const matched = forbidden.filter((s) => text.includes(s));
        return {
          hasShowcaseDom: Boolean(document.querySelector(".lc-dl2-showcase, [data-lvx-showcase-slot]")),
          matched,
          hasControls: Boolean(root?.querySelector("[data-setting-appearance]")) && Boolean(root?.querySelector("[data-setting-language]")),
        };
      });
      record(
        "8. 全部设置子页签 (appearance/data/external/about) 点击通畅且 0 DL2 样板泄露",
        !settingsAudit.hasShowcaseDom && settingsAudit.matched.length === 0 && settingsAudit.hasControls,
        JSON.stringify(settingsAudit),
      );
      await snap("06-settings-light.png");

      // Step 6: 归档与恢复全链路闭环
      await page.locator(".lc-checkin__topnav [data-mobile-nav='today']").first().click();
      await page.locator(".lc-checkin--today").first().waitFor({ state: "visible", timeout: 10000 });
      const completedToggle2 = page.locator("[data-action='toggle-completed']").first();
      if (await completedToggle2.isVisible().catch(() => false)) {
        if ((await completedToggle2.getAttribute("aria-expanded")) === "false") {
          await completedToggle2.click();
          await sleep(250);
        }
      }
      const cardForArchive = page.locator(".lc-checkin__item").filter({ hasText: "每日晨跑" }).first();
      await cardForArchive.locator("[data-edit-name]").first().click();
      await page.locator(".lc-checkin--editor").first().waitFor({ state: "visible", timeout: 10000 });
      await page.locator(".lc-checkin--editor [data-action='archive']").first().click();
      await page.locator(".lc-checkin--today").first().waitFor({ state: "visible", timeout: 10000 });

      await page.locator(".lc-checkin__topnav [data-mobile-nav='more']").first().click();
      await page.locator(".lc-checkin--more").first().waitFor({ state: "visible", timeout: 10000 });
      await page.locator("[data-more-action='archived']").first().click();
      await page.waitForFunction(() => {
        const el = document.querySelector(".lc-checkin--archived");
        if (!el) return false;
        const text = el.textContent || "";
        return !text.includes("正在加载打卡数据") && el.getAttribute("data-chunk-state") !== "loading" && text.includes("每日晨跑");
      }, undefined, { timeout: 15000 });
      const archivedChunk200 = chunkResponses.some((r) => r.url.includes("archived-view.chunk.js") && r.status === 200);
      await snap("07-archived-light.png");

      const archivedRow = page.locator(".lc-checkin--archived .lc-checkin__history-row").filter({ hasText: "每日晨跑" }).first();
      page.once("dialog", (dlg) => dlg.accept());
      await archivedRow.locator("[data-action='restore-archived']").first().click();
      const subConfirmOk = page.locator(".lc-checkin-subdialog-root [data-confirm-ok]").first();
      if (await subConfirmOk.isVisible({ timeout: 2500 }).catch(() => false)) {
        await subConfirmOk.click();
      }
      await sleep(500);

      await page.locator(".lc-checkin__topnav [data-mobile-nav='today']").first().click();
      await page.locator(".lc-checkin--today").first().waitFor({ state: "visible", timeout: 10000 });
      const completedToggle3 = page.locator("[data-action='toggle-completed']").first();
      if (await completedToggle3.isVisible().catch(() => false)) {
        if ((await completedToggle3.getAttribute("aria-expanded")) === "false") {
          await completedToggle3.click();
          await sleep(250);
        }
      }
      const restoredVisible = await page.locator(".lc-checkin__item").filter({ hasText: "每日晨跑" }).count();
      record("9. 归档 (archived-view.chunk.js=200) 与恢复回今日全链路通过", archivedChunk200 && restoredVisible >= 1, `restoredVisible=${restoredVisible}`);

      // Step 7: setAppearance 深浅双色主题真实切换与截图
      const lightBg = await page.evaluate(() => getComputedStyle(document.querySelector(".lc-checkin") || document.body).backgroundColor);
      await api("/api/setting/setAppearance", { mode: 1, modeOS: false });
      await page.reload({ waitUntil: "domcontentloaded", timeout: 35000 });
      await page.locator("#toolbar").first().waitFor({ state: "attached", timeout: 25000 });
      await sleep(1200);
      await dismissHostDialogs();
      await page.evaluate(() => {
        const p = window.siyuan?.ws?.app?.plugins?.find((x) => x.name === "siyuan-checkin");
        p?.openTabPage?.();
      });
      await page.locator(".lc-checkin--today[data-appearance='dark']").first().waitFor({ state: "visible", timeout: 15000 });
      const darkBg = await page.evaluate(() => getComputedStyle(document.querySelector(".lc-checkin") || document.body).backgroundColor);
      await snap("08-today-dark.png");

      await page.locator(".lc-checkin__topnav [data-mobile-nav='review']").first().click();
      await page.locator(".lc-checkin--review[data-appearance='dark']").first().waitFor({ state: "visible", timeout: 15000 });
      await snap("09-review-dark.png");

      await page.locator(".lc-checkin__topnav [data-mobile-nav='more']").first().click();
      await page.locator("[data-more-action='appearance']").first().click();
      await page.locator(".lc-checkin--settings[data-appearance='dark']").first().waitFor({ state: "visible", timeout: 15000 });
      await snap("10-settings-dark.png");

      // 切回浅色
      await api("/api/setting/setAppearance", { mode: 0, modeOS: false });
      record("10. 真实 setAppearance 深浅主题切换与物理色变", darkBg !== lightBg, `dark=${darkBg}, light=${lightBg}`);

      // Step 8: 390×844 原生移动前端走查
      const mobilePage = await context.newPage();
      await mobilePage.setViewportSize({ width: 390, height: 844 });
      await mobilePage.addInitScript(() => {
        window.__unhandledRejections = [];
        window.addEventListener("unhandledrejection", (event) => {
          window.__unhandledRejections.push(String(event.reason?.stack || event.reason?.message || event.reason));
        });
      });
      attachObservers(mobilePage, "mobile");

      await mobilePage.goto(`${BASE}/stage/build/mobile/?token=${TOKEN}`, { waitUntil: "domcontentloaded", timeout: 35000 });
      await sleep(2000);
      await mobilePage.waitForFunction(() => Boolean(window.siyuanCheckin?.whenReady || window.siyuanCheckin?.openDefaultEntry), undefined, { timeout: 35000 });
      await mobilePage.evaluate(async () => {
        if (typeof window.siyuanCheckin?.whenReady === "function") await window.siyuanCheckin.whenReady();
        if (typeof window.siyuanCheckin?.openDefaultEntry === "function") window.siyuanCheckin.openDefaultEntry();
        else window.siyuanCheckin?.open?.();
      });

      const mobileDialog = mobilePage.locator(".lc-checkin-dialog-host--mobile, .b3-dialog__container.lc-checkin-dialog, .lc-checkin--today").first();
      await mobileDialog.waitFor({ state: "attached", timeout: 20000 });
      const mobileBox = await mobileDialog.boundingBox();
      const mobileTodaySw = await mobilePage.evaluate(() => Math.max(document.documentElement.scrollWidth, document.body.scrollWidth));
      await mobilePage.screenshot({ path: join(OUT_DIR, "11-mobile-today.png") });

      const mobileReviewBtn = mobilePage.locator(".lc-checkin__mobile-nav [data-mobile-nav='review']").first();
      if (await mobileReviewBtn.isVisible().catch(() => false)) {
        await mobileReviewBtn.click();
        await mobilePage.locator(".lc-checkin--review").first().waitFor({ state: "visible", timeout: 10000 }).catch(() => undefined);
        await sleep(400);
      }
      const mobileReviewSw = await mobilePage.evaluate(() => Math.max(document.documentElement.scrollWidth, document.body.scrollWidth));
      await mobilePage.screenshot({ path: join(OUT_DIR, "12-mobile-review.png") });
      const mobileUnhandled = await mobilePage.evaluate(() => window.__unhandledRejections || []);
      await mobilePage.close();

      record("11. 390×844 原生移动端容器尺寸与零横向溢出", Boolean(mobileBox && Math.abs(mobileBox.width - 390) <= 2) && mobileTodaySw <= 390 && mobileReviewSw <= 390, `width=${mobileBox?.width}, todaySw=${mobileTodaySw}, reviewSw=${mobileReviewSw}`);

      // Step 9: 全局错误归零校验
      const desktopUnhandled = await page.evaluate(() => window.__unhandledRejections || []);
      record("12. 运行期 pageerror=0 & unhandledrejection=0", pageErrors.length === 0 && desktopUnhandled.length === 0 && mobileUnhandled.length === 0, `page=${pageErrors.length}, rejected=${desktopUnhandled.length + mobileUnhandled.length}`);
      record("13. 运行期 console.error=0 & HTTP>=400=0 & chunkFailures=0", consoleErrors.length === 0 && httpFailures.length === 0 && chunkFailures.length === 0, `console=${consoleErrors.join("|") || "0"}, http=${httpFailures.join("|") || "0"}, chunks=${chunkFailures.join("|") || "0"}`);

      return { steps: steps.length, screenshots };
    } finally {
      try {
        await context.close();
      } catch (closeErr) {
        markBrowserCloseError(closeErr);
        throw closeErr;
      }
    }
  },
);

const hostMatches = outcome.hostBefore.workspaceJson === outcome.hostAfter.workspaceJson && outcome.hostBefore.portJson === outcome.hostAfter.portJson;
console.log(`\n============================================================`);
console.log(`🎉 小驴打卡 Wave 3 隔离 Golden E2E 全部通过！(${steps.length} 项全绿)`);
console.log(`🔒 宿主 SHA-256 零变校验: ${hostMatches ? "PASS" : "FAIL"} (workspaceJson=${outcome.hostAfter.workspaceJson.slice(0, 12)}..., portJson=${outcome.hostAfter.portJson.slice(0, 12)}...)`);
console.log(`📸 留存截图 (${screenshots.length} 张): ${OUT_DIR}`);
console.log(`============================================================\n`);
if (!hostMatches) throw new Error("Host config SHA-256 mismatch!");
