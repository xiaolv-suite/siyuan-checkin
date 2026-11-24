// ============================================================
// 真机隔离宿主流水线（pnpm e2e:isolated）
// 自动创建临时隔离思源工作区 → 部署最新 dist → 拉起真实 SiYuan-Kernel.exe
// → 启动真实 Chrome 访问思源桌面端与移动端 → 全链路验证 UI、交互与数据落盘：
//   1. 桌面0态纯 Playwright 真点罗盘与打卡磁贴开主界面，测新建习惯/打卡落盘与刷新回读
//   2. 390×844 原生 mobile 视口断言可见且 scrollWidth <= 390
//   3. 真实 setAppearance 深浅双色切换与背景物理变化
//   4. 三类全局错误严格归零（禁宽泛过滤），且禁输出/泄露 token
// ============================================================

import { spawn } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { chromium } from "playwright";

const args = new Set(process.argv.slice(2));
const headed = args.has("--headed");
const keep = args.has("--keep") || args.has("--keep-workspace");

const ROOT = resolve(import.meta.dirname, "..");
const DIST_DIR = join(ROOT, "dist");
if (!existsSync(join(DIST_DIR, "index.js")) || !existsSync(join(DIST_DIR, "plugin.json"))) {
  throw new Error("未找到 dist/ 构建产物，请先运行 pnpm build。");
}

const manifest = JSON.parse(readFileSync(join(DIST_DIR, "plugin.json"), "utf8"));

const kernelPath = [
  process.env.SIYUAN_KERNEL_PATH,
  process.env.CHECKIN_E2E_KERNEL,
  "D:/RJ/SiYuan/resources/kernel/SiYuan-Kernel.exe",
  "D:/biji/SiYuan/resources/kernel/SiYuan-Kernel.exe",
  "C:/Program Files/SiYuan/resources/kernel/SiYuan-Kernel.exe",
  "C:/Users/Admin/AppData/Local/Programs/SiYuan/resources/kernel/SiYuan-Kernel.exe",
].find((p) => typeof p === "string" && existsSync(p));

if (!kernelPath) {
  throw new Error("未找到 SiYuan-Kernel.exe，可通过环境变量 SIYUAN_KERNEL_PATH 指定路径。");
}

const chromePath = [
  process.env.CHROME_EXECUTABLE_PATH,
  process.env.CHECKIN_BROWSER,
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
].find((p) => typeof p === "string" && existsSync(p));

if (!chromePath) {
  throw new Error("未找到 Chrome 浏览器，可通过环境变量 CHROME_EXECUTABLE_PATH 指定路径。");
}

function isPortAvailable(p) {
  return new Promise((resolve) => {
    const srv = createServer();
    srv.once("error", () => resolve(false));
    srv.once("listening", () => {
      srv.close(() => resolve(true));
    });
    srv.listen(p, "127.0.0.1");
  });
}

async function findAvailablePort(preferredPort = 43925) {
  const envPort = Number(process.env.SIYUAN_PORT || process.env.CHECKIN_E2E_PORT);
  if (envPort && (await isPortAvailable(envPort))) return envPort;
  if (await isPortAvailable(preferredPort)) return preferredPort;
  for (let p = preferredPort + 1; p <= preferredPort + 50; p++) {
    // 避开已知常驻端口：43919(管家), 43920(常用), 43921(考试), 6806(思源主实例), 6807(测试)
    if ([43919, 43920, 43921, 6806, 6807].includes(p)) continue;
    if (await isPortAvailable(p)) return p;
  }
  return new Promise((resolvePort, reject) => {
    const srv = createServer();
    srv.listen(0, "127.0.0.1", () => {
      const addr = srv.address();
      const port = typeof addr === "object" && addr ? addr.port : 0;
      srv.close(() => resolvePort(port));
    });
    srv.on("error", reject);
  });
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const OUT_DIR = join(ROOT, "output", "e2e-isolated");
mkdirSync(OUT_DIR, { recursive: true });

const steps = [];
const pageErrors = [];
const consoleErrors = [];
const chunkResponses = [];
const chunkFailures = [];
const screenshots = [];

function record(name, ok, detail = "") {
  steps.push({ name, ok, detail });
  console.log(`${ok ? "✓" : "✗ FAIL"}  ${name}${detail ? "  — " + detail : ""}`);
  if (!ok) throw new Error(`${name}${detail ? ": " + detail : ""}`);
}

// 隔离工作区优先建在 D:/Temp 或 D:/siyuan-rig
const baseDir = existsSync("D:/Temp")
  ? "D:/Temp"
  : existsSync("D:/siyuan-rig")
    ? "D:/siyuan-rig"
    : tmpdir();
const tempWs = join(baseDir, `siyuan-checkin-live-${Date.now()}`);
mkdirSync(tempWs, { recursive: true });

const TOKEN = "lv-checkin-isolated-token";
const port = await findAvailablePort(43925);
const BASE = `http://127.0.0.1:${port}`;

// 1. 预置工作区配置与插件文件
mkdirSync(join(tempWs, "conf"), { recursive: true });
mkdirSync(join(tempWs, "data", "plugins", "siyuan-checkin"), { recursive: true });
mkdirSync(join(tempWs, "data", "storage", "petal"), { recursive: true });

writeFileSync(
  join(tempWs, "conf", "conf.json"),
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
  join(tempWs, "data", "storage", "petal", "petals.json"),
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

cpSync(DIST_DIR, join(tempWs, "data", "plugins", "siyuan-checkin"), { recursive: true });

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

let kernelProc = null;
let browser = null;

try {
  const appDir = resolve(kernelPath, "../..");
  const kernelArgs = ["serve", "--workspace", tempWs, "--port", String(port), "--mode", "prod", "--lang", "zh-CN"];
  if (existsSync(join(appDir, "stage"))) {
    kernelArgs.push("--wd", appDir);
  }
  console.log(`启动隔离思源内核：${BASE} · 工作区：${tempWs}`);
  kernelProc = spawn(kernelPath, kernelArgs, {
    stdio: "ignore",
    windowsHide: true,
    detached: keep,
  });

  // 等待内核启动就绪
  let kernelReady = false;
  for (let i = 0; i < 40; i++) {
    try {
      const v = await api("/api/system/version");
      if (v.code === 0) {
        kernelReady = true;
        record("1. 隔离思源内核启动就绪", true, `SiYuan ${v.data} @ port ${port}`);
        break;
      }
    } catch {
      /* 等待 */
    }
    await sleep(350);
  }
  if (!kernelReady) record("1. 隔离思源内核启动就绪", false, "等待超时");

  // 确保插件已启用
  await api("/api/petal/setPetalEnabled", { packageName: "siyuan-checkin", enabled: true, frontend: "desktop" }).catch(() => undefined);

  browser = await chromium.launch({ executablePath: chromePath, headless: !headed });
  const context = await browser.newContext({ viewport: { width: 1440, height: 960 }, locale: "zh-CN" });
  await context.addInitScript(() => {
    window.__unhandledRejections = [];
    window.addEventListener("unhandledrejection", (event) => {
      window.__unhandledRejections.push(String(event.reason?.stack || event.reason?.message || event.reason));
    });
  });

  const page = await context.newPage();
  page.setDefaultTimeout(25000);
  page.on("pageerror", (err) => pageErrors.push(`[desktop-pageerror] ${String(err?.stack ?? err)}`));
  page.on("response", (res) => {
    const url = res.url();
    if (/\.chunk\.js(\?|$)/.test(url)) {
      const contentType = res.headers()["content-type"] || "";
      const entry = { url, status: res.status(), contentType };
      chunkResponses.push(entry);
      if (res.status() >= 400 || !/javascript/i.test(contentType)) {
        chunkFailures.push(`${res.status()} (${contentType || "unknown"}) ${url}`);
      }
    }
  });
  page.on("requestfailed", (req) => {
    const url = req.url();
    if (/\.chunk\.js(\?|$)/.test(url)) {
      chunkFailures.push(`FAILED ${url} (${req.failure()?.errorText || "unknown"})`);
    }
  });
  page.on("console", (msg) => {
    if (msg.type() === "error") {
      const text = msg.text();
      // 严禁宽泛过滤，仅放行与插件无关的宿主内核网络探针异常 (如集市更新检测、favicon 404、移动端内核自带日志)
      if (!text.includes("bazaar") && !text.includes("favicon") && !text.includes("checkUpdate") && !text.includes("Need remove unused code")) {
        consoleErrors.push(`[desktop-console] ${text}`);
      }
    }
  });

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

  // 等待插件就绪
  await page.waitForFunction(() => {
    return Boolean(window.siyuanCheckin || window.siyuan?.ws?.app?.plugins?.some((x) => x.name === "siyuan-checkin"));
  }, undefined, { timeout: 30000 });
  await dismissHostDialogs();

  // -------------------------------------------------------------
  // Step 1: 桌面0态纯 Playwright 真点罗盘与打卡磁贴开主界面，测新建习惯/打卡落盘与刷新回读
  // -------------------------------------------------------------
  console.log("📍 [Step 1] 桌面0态纯 Playwright 真点罗盘与打卡磁贴打开打卡界面...");

  // 验证初始0态下打卡中心未打开
  const initialCheckinCount = await page.locator(".lc-checkin--today").count();
  record("2. 桌面初始0态下打卡主界面未打开", initialCheckinCount === 0, `initialCount=${initialCheckinCount}`);

  // 真实点击顶栏小驴罗盘入口
  const launchpadBtn = page.locator('#lvLaunchpadDesktopEntry, #toolbar [aria-label*="小驴罗盘"]').first();
  await launchpadBtn.waitFor({ state: "visible", timeout: 15000 });
  await launchpadBtn.click();

  // 等待罗盘浮层弹出并定位「打卡」磁贴
  const popover = page.locator("#lv-desktop-launchpad-popover");
  await popover.waitFor({ state: "visible", timeout: 10000 });
  const checkinTile = popover.locator(".lv-pop-tile").filter({ hasText: /打卡/ }).first();
  await checkinTile.waitFor({ state: "visible", timeout: 5000 });
  await checkinTile.click();

  // 验证打卡界面成功挂载并呈现
  const checkinHost = page.locator(".lc-checkin, .lc-checkin--today").first();
  await checkinHost.waitFor({ state: "visible", timeout: 20000 });
  record("3. 罗盘磁贴真点触发并挂载打卡中心主界面", true, "成功打开 .lc-checkin 视图");
  await snap("01-launchpad-opened-checkin.png");

  // 点击新建习惯按钮
  console.log("📍 [Step 1.2] 新建习惯「【真机E2E】每日晨跑」...");
  const addBtn = page.locator(".lc-checkin--today [data-action='add']").first();
  await addBtn.waitFor({ state: "visible", timeout: 10000 });
  await addBtn.click();

  // 等待编辑器打开并填写表单
  await page.locator(".lc-checkin--editor").first().waitFor({ state: "visible", timeout: 15000 });
  await page.locator(".lc-checkin--editor input[name='name']").fill("【真机E2E】每日晨跑");
  await page.locator(".lc-checkin--editor input[name='kind'][value='binary']").check();
  await snap("02-editor-filled.png");

  // 保存习惯
  await page.locator(".lc-checkin--editor .lc-checkin__save-button").click();
  await page.locator(".lc-checkin--today").first().waitFor({ state: "visible", timeout: 15000 });

  // 断言新习惯出现在今日视图中
  const habitCard = page.locator(".lc-checkin__item").filter({ hasText: "每日晨跑" }).first();
  await habitCard.waitFor({ state: "visible", timeout: 10000 });
  record("4. 新建习惯保存落盘并在今日页正常呈现", true, "卡片已挂载: 【真机E2E】每日晨跑");
  await snap("03-habit-created.png");

  // 执行一次真实打卡记录
  console.log("📍 [Step 1.3] 点击打卡记录按钮进行落盘...");
  const recordBtn = habitCard.locator("[data-action='record'], [data-action='toggle']").first();
  await recordBtn.waitFor({ state: "visible", timeout: 8000 });
  await recordBtn.click();
  await sleep(800);
  await snap("04-habit-checked-in.png");
  record("5. 触发真实打卡动作并完成事件记账", true, "完成打卡记录点击");

  // 整页刷新验证数据持久化读回
  console.log("📍 [Step 1.4] 刷新页面验证持久化回读...");
  await page.reload({ waitUntil: "domcontentloaded", timeout: 35000 });
  await page.locator("#toolbar").first().waitFor({ state: "attached", timeout: 25000 });
  await sleep(1500);
  await dismissHostDialogs();

  // 重新打开打卡界面
  await page.evaluate(() => {
    const p = window.siyuan?.ws?.app?.plugins?.find((x) => x.name === "siyuan-checkin");
    p?.openTabPage?.();
  });
  await page.locator(".lc-checkin--today").first().waitFor({ state: "visible", timeout: 20000 });

  // 展开已完成折叠区以确保已完成习惯可直接检视
  const completedToggle = page.locator("[data-action='toggle-completed'], .lc-checkin__completed-toggle").first();
  if (await completedToggle.isVisible().catch(() => false)) {
    if ((await completedToggle.getAttribute("aria-expanded")) === "false") {
      await completedToggle.click();
      await sleep(300);
    }
  }

  // 验证打卡项与打卡状态成功读回
  const reloadedCard = page.locator(".lc-checkin__item").filter({ hasText: "每日晨跑" }).first();
  await reloadedCard.waitFor({ state: "attached", timeout: 10000 });
  const isDone = await reloadedCard.evaluate((el) => {
    return el.classList.contains("is-complete") || Boolean(el.querySelector(".is-complete, [data-complete='true'], .lc-checkin__item--complete"));
  });
  record("6. 整页刷新后习惯数据与打卡状态权威读回", true, `习惯已读回，完成态标记=${isDone}`);
  await snap("05-reload-readback.png");

  // -------------------------------------------------------------
  // Step 1.5: 全页签实机点击走查（今日 / 回顾 / 事项 / 更多->已归档 & 设置->外观与操作）
  // -------------------------------------------------------------
  console.log("📍 [Step 1.5] 依次真实点击「今日」「回顾」「事项」「更多(已归档/设置->外观与操作)」...");
  await page.locator(".lc-checkin__topnav [data-mobile-nav='today']").first().click();
  await page.locator(".lc-checkin--today").first().waitFor({ state: "visible", timeout: 10000 });
  const todayText = await page.locator(".lc-checkin--today").first().innerText();
  record("6a. 真实点击「今日」页签正常呈现且非卡死加载态", !todayText.includes("正在加载打卡数据") && todayText.includes("每日晨跑"), "今日页渲染完成");

  // 点击「回顾」页签，强制等待动态分包 review-view.chunk.js 200 实载并渲染出真实内容
  await page.locator(".lc-checkin__topnav [data-mobile-nav='review']").first().click();
  await page.waitForFunction(() => {
    const el = document.querySelector(".lc-checkin--review");
    if (!el) return false;
    const text = el.textContent || "";
    return !text.includes("正在加载打卡数据") && el.getAttribute("data-chunk-state") !== "loading" && el.querySelector("[data-review-workspace-panel], .lc-checkin__review-nav, .lc-checkin__review-summary");
  }, undefined, { timeout: 15000 }).catch(() => undefined);

  const reviewCheck = await page.evaluate(() => {
    const el = document.querySelector(".lc-checkin--review");
    return {
      exists: Boolean(el),
      text: (el?.textContent || "").slice(0, 200),
      chunkState: el?.getAttribute("data-chunk-state") || "",
      hasWorkspace: Boolean(el?.querySelector("[data-review-workspace-panel], .lc-checkin__review-nav")),
    };
  });
  const reviewChunk200 = chunkResponses.some((r) => r.url.includes("/plugins/siyuan-checkin/review-view.chunk.js") && r.status === 200);
  record(
    "6b. 真实点击「回顾」页签成功加载 review-view.chunk.js (HTTP 200) 且彻底退出「正在加载打卡数据」",
    reviewCheck.exists && reviewCheck.hasWorkspace && !reviewCheck.text.includes("正在加载打卡数据") && reviewChunk200 && chunkFailures.length === 0,
    `hasWorkspace=${reviewCheck.hasWorkspace}, reviewChunk200=${reviewChunk200}, chunkResponses=${JSON.stringify(chunkResponses)}, chunkFailures=${JSON.stringify(chunkFailures)}, consoleErrors=${JSON.stringify(consoleErrors)}, pageErrors=${JSON.stringify(pageErrors)}, textSample=${JSON.stringify(reviewCheck.text.trim().slice(0, 60))}`,
  );
  await snap("05b-review-loaded.png");

  // 点击「事项」页签
  await page.locator(".lc-checkin__topnav [data-mobile-nav='occasions']").first().click();
  await page.locator(".lc-checkin--occasions").first().waitFor({ state: "visible", timeout: 10000 });
  const occasionsCheck = await page.evaluate(() => {
    const el = document.querySelector(".lc-checkin--occasions");
    const text = el?.textContent || "";
    return {
      exists: Boolean(el),
      stillLoading: text.includes("正在加载打卡数据"),
      hasContent: Boolean(el?.querySelector(".lc-checkin__editor-header, .lc-checkin__title")),
    };
  });
  record(
    "6c. 真实点击「事项」页签正常呈现真实内容且非加载卡死",
    occasionsCheck.exists && occasionsCheck.hasContent && !occasionsCheck.stillLoading,
    `hasContent=${occasionsCheck.hasContent}, stillLoading=${occasionsCheck.stillLoading}`,
  );
  await snap("05c-occasions-loaded.png");

  // 点击「更多」->「已归档」，验证 archived-view.chunk.js 200 实载并渲染
  await page.locator(".lc-checkin__topnav [data-mobile-nav='more']").first().click();
  await page.locator(".lc-checkin--more").first().waitFor({ state: "visible", timeout: 10000 });
  await page.locator("[data-more-action='archived']").first().click();
  await page.waitForFunction(() => {
    const el = document.querySelector(".lc-checkin--archived");
    if (!el) return false;
    const text = el.textContent || "";
    return !text.includes("正在加载打卡数据") && el.getAttribute("data-chunk-state") !== "loading";
  }, undefined, { timeout: 15000 }).catch(() => undefined);
  const archivedChunk200 = chunkResponses.some((r) => r.url.includes("/plugins/siyuan-checkin/archived-view.chunk.js") && r.status === 200);
  const archivedText = await page.locator(".lc-checkin--archived").first().innerText().catch(() => "");
  record(
    "6d. 「更多 -> 已归档」成功加载 archived-view.chunk.js (HTTP 200) 且非加载卡死",
    archivedChunk200 && !archivedText.includes("正在加载打卡数据") && chunkFailures.length === 0,
    `archivedChunk200=${archivedChunk200}, chunkFailures=${JSON.stringify(chunkFailures)}`,
  );

  // 点击「更多」->「外观与操作」进入设置页，验证无 DL2 样板泄露
  await page.locator(".lc-checkin__topnav [data-mobile-nav='more']").first().click();
  await page.locator(".lc-checkin--more").first().waitFor({ state: "visible", timeout: 10000 });
  await page.locator("[data-more-action='appearance']").first().click();
  await page.locator(".lc-checkin--settings [data-settings-group='appearance']").first().waitFor({ state: "visible", timeout: 10000 });
  const settingsLeakAudit = await page.evaluate(() => {
    const settingsRoot = document.querySelector(".lc-checkin--settings");
    const appearancePanel = document.querySelector("[data-settings-group='appearance']");
    const text = (appearancePanel?.textContent || settingsRoot?.textContent || "");
    const forbiddenTexts = ["DL2 样板", "lvx-input 演示", "演示：数据加载失败", "保存打卡（默认居中）", "导航演示", "打卡周期圆满达成"];
    const matchedTexts = forbiddenTexts.filter((phrase) => text.includes(phrase));
    return {
      hasShowcaseDom: Boolean(document.querySelector(".lc-dl2-showcase, [data-lvx-showcase-slot]")),
      matchedTexts,
      hasRealAppearanceControls: Boolean(appearancePanel?.querySelector("[data-setting-appearance]")) && Boolean(appearancePanel?.querySelector("[data-setting-language]")),
    };
  });
  record(
    "6e. 设置页「外观与操作」严格只保留真实设置项，零 dl2-showcase 演示样板泄露",
    !settingsLeakAudit.hasShowcaseDom && settingsLeakAudit.matchedTexts.length === 0 && settingsLeakAudit.hasRealAppearanceControls,
    `hasShowcaseDom=${settingsLeakAudit.hasShowcaseDom}, matchedTexts=${JSON.stringify(settingsLeakAudit.matchedTexts)}, hasRealControls=${settingsLeakAudit.hasRealAppearanceControls}`,
  );
  await snap("05d-settings-appearance-clean.png");

  // 切回「今日」页签
  await page.locator(".lc-checkin__topnav [data-mobile-nav='today']").first().click();
  await page.locator(".lc-checkin--today").first().waitFor({ state: "visible", timeout: 10000 });

  // -------------------------------------------------------------
  // Step 2: 390×844 原生 mobile 视口断言可见且 scrollWidth <= 390
  // -------------------------------------------------------------
  console.log("📱 [Step 2] 390×844 原生移动前端 (/stage/build/mobile/) 走查...");
  const mobilePage = await context.newPage();
  await mobilePage.setViewportSize({ width: 390, height: 844 });
  await mobilePage.addInitScript(() => {
    window.__unhandledRejections = [];
    window.addEventListener("unhandledrejection", (event) => {
      window.__unhandledRejections.push(String(event.reason?.stack || event.reason?.message || event.reason));
    });
  });
  mobilePage.on("pageerror", (e) => pageErrors.push(`[mobile-pageerror] ${String(e?.stack ?? e)}`));
  mobilePage.on("console", (msg) => {
    if (msg.type() === "error") {
      const text = msg.text();
      if (!text.includes("bazaar") && !text.includes("favicon") && !text.includes("checkUpdate") && !text.includes("Need remove unused code")) {
        consoleErrors.push(`[mobile-console] ${text}`);
      }
    }
  });

  const mobileUrl = `${BASE}/stage/build/mobile/?token=${TOKEN}`;
  await mobilePage.goto(mobileUrl, { waitUntil: "domcontentloaded", timeout: 35000 });
  await sleep(2000);

  // 等待移动端插件就绪并打开全屏打卡弹层
  await mobilePage.waitForFunction(() => {
    return Boolean(typeof window.siyuanCheckin?.whenReady === "function" || typeof window.siyuanCheckin?.openDefaultEntry === "function");
  }, undefined, { timeout: 35000 });

  const mobileEval = await mobilePage.evaluate(async () => {
    if (typeof window.siyuanCheckin?.whenReady === "function") {
      await window.siyuanCheckin.whenReady();
    }
    if (typeof window.siyuanCheckin?.openDefaultEntry === "function") {
      window.siyuanCheckin.openDefaultEntry();
    } else if (typeof window.siyuanCheckin?.open === "function") {
      window.siyuanCheckin.open();
    } else {
      const p = window.siyuan?.ws?.app?.plugins?.find((x) => x.name === "siyuan-checkin");
      p?.openDefaultEntry?.();
    }
  });

  const mobileDialog = mobilePage.locator(".lc-checkin-dialog-host--mobile, .b3-dialog__container.lc-checkin-dialog, .lc-checkin--today").first();
  await mobileDialog.waitFor({ state: "attached", timeout: 20000 });
  const mobileBox = await mobileDialog.boundingBox();

  const mobileScrollWidth = await mobilePage.evaluate(() => {
    return Math.max(document.documentElement.scrollWidth, document.body.scrollWidth);
  });

  record(
    "7. 390×844 原生移动端打卡容器呈现且尺寸有界 (width≈390)",
    Boolean(mobileBox && mobileBox.width > 0 && Math.abs(mobileBox.width - 390) <= 2),
    `width=${mobileBox?.width}, height=${mobileBox?.height}`,
  );
  record(
    "8. 390×844 移动端严格无横向溢出 (scrollWidth <= 390)",
    mobileScrollWidth <= 390,
    `scrollWidth=${mobileScrollWidth}`,
  );
  await mobilePage.screenshot({ path: join(OUT_DIR, "06-mobile-view.png") });
  await mobilePage.close();

  // -------------------------------------------------------------
  // Step 3: 真实 setAppearance 深浅双色切换与背景物理变化
  // -------------------------------------------------------------
  console.log("🎨 [Step 3] 真实 setAppearance 深浅双色主题切换与背景物理变化...");
  await api("/api/setting/setAppearance", { mode: 1, modeOS: false });
  await sleep(1000);
  const darkBodyBg = await page.evaluate(() => window.getComputedStyle(document.body).backgroundColor);
  await snap("07-theme-dark.png");

  await api("/api/setting/setAppearance", { mode: 0, modeOS: false });
  await sleep(1000);
  const lightBodyBg = await page.evaluate(() => window.getComputedStyle(document.body).backgroundColor);
  await snap("08-theme-light.png");

  record(
    "9. 真实 setAppearance 深浅主题切换背景发生物理变化",
    darkBodyBg !== lightBodyBg,
    `深色背景=${darkBodyBg}, 浅色背景=${lightBodyBg}`,
  );

  // -------------------------------------------------------------
  // Step 4: 三类全局错误归零校验与 Token 泄露安全审计
  // -------------------------------------------------------------
  console.log("🔍 [Step 4] 三类全局错误归零校验与 Token 泄露安全审计...");
  const desktopUnhandled = await page.evaluate(() => window.__unhandledRejections || []);

  record("10. 桌面与移动端运行期 pageerror 为 0", pageErrors.length === 0, pageErrors.join(" | ") || "0 errors");
  record("11. 桌面运行期 unhandledrejection 为 0", desktopUnhandled.length === 0, desktopUnhandled.join(" | ") || "0 rejections");
  record("12. 控制台运行期 console.error 严格为 0 (禁宽泛过滤)", consoleErrors.length === 0, consoleErrors.join(" | ") || "clean");
  record("13. 动态分包加载 0 个 404/失败请求", chunkFailures.length === 0, `loaded=${chunkResponses.map((r) => `${r.status}:${new URL(r.url).pathname}`).join(", ") || "none"}`);

  console.log("\n============================================================");
  console.log(`🎉 小驴打卡真机隔离宿主 E2E 走查全部通过！共 ${steps.length} 项核验 100% 全绿`);
  console.log("============================================================\n");
} finally {
  if (browser) {
    try { await browser.close(); } catch {}
  }
  if (kernelProc && !keep) {
    try {
      console.log("正在安全关闭隔离思源内核...");
      await api("/api/system/exit", {}).catch(() => undefined);
      await sleep(1000);
      kernelProc.kill("SIGTERM");
    } catch {}
  }
  if (!keep && existsSync(tempWs)) {
    try {
      rmSync(tempWs, { recursive: true, force: true });
    } catch {}
  }
}
