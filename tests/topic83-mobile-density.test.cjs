"use strict";
// topic#83 P1：390 今日待完成卡片过高（视觉走查 111px/条）回归。
// 用编译后的真实 components CSS + 系统 Chrome，断言卡片高度 64–88px、
// 操作与标题同排、主操作/菜单 ≥44px、无横向溢出。
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const sass = require("sass");
const {chromium} = require("playwright");

const root = path.resolve(__dirname, "..");

function systemChrome() {
    return [
        process.env.CHROME_PATH,
        "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
        "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
        process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, "Google", "Chrome", "Application", "chrome.exe") : "",
        "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
        "/usr/bin/google-chrome",
        "/usr/bin/google-chrome-stable",
    ].filter(Boolean).find((candidate) => fs.existsSync(candidate));
}

function fixture(css) {
    const item = (name) => `<article class="lc-checkin__item lc-checkin__item--multi-action" data-kind="binary" data-direction="atLeast">
      <span class="lc-checkin__item-icon" aria-hidden="true">🎯</span>
      <div class="lc-checkin__item-body">
        <div class="lc-checkin__item-topline">
          <button class="lc-checkin__item-name" type="button">${name}</button>
          <span class="lc-checkin__item-tag" title="连击">🛡 6%</span>
          <span class="lc-checkin__item-tag is-high" title="重要">重要</span>
        </div>
        <div class="lc-checkin__item-meta"></div>
      </div>
      <div class="lc-checkin__item-action lc-checkin__item-action--has-more">
        <button class="lc-checkin__small-button lc-checkin__item-secondary-action" type="button" aria-label="洞察">💡</button>
        <button class="lc-checkin__small-button lc-checkin__reflection-action" type="button" aria-label="反思">💭</button>
        <button class="lc-checkin__small-button lc-checkin__item-secondary-action" type="button" aria-label="编辑">✎</button>
        <button class="lc-checkin__more-button" type="button">备注</button>
        <button class="lc-checkin__record-button" type="button">打卡</button>
        <button class="lc-checkin__menu-btn" type="button" aria-label="更多">…</button>
      </div>
    </article>`;
    return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>${css}</style>
<style>html,body{margin:0;height:100%}body{padding:0;background:#f6f7fb}</style></head>
<body><div class="lc-checkin-dialog-host lc-checkin-dialog-host--mobile lc-mobile" style="width:390px">
  <div class="lc-checkin lc-checkin--today" data-appearance="light" data-density="compact" data-bulk="false">
    <div class="lc-checkin__layout">
      <div class="lc-checkin__group-items">
        ${item("判别实验 A1")}
        ${item("测试自动化流转待办项")}
        ${item("下午15点准备全家桶发版材料")}
      </div>
    </div>
  </div>
</div></body></html>`;
}

test("打卡 390 今日卡片 64–88px、操作同排且触控 ≥44px", {timeout: 60_000}, async (t) => {
    const chrome = systemChrome();
    if (!chrome) {
        t.skip("本机未安装系统 Chrome，跳过真实计算回归");
        return;
    }
    const cssFiles = ["tokens.scss", "components.scss", "workbench.scss", "content-responsive.scss", "maintenance-responsive.scss", "interaction-states.scss"];
    const css = cssFiles.map((file) => sass.compile(path.join(root, "src", "ui", file), {
        style: "expanded",
        loadPaths: [path.join(root, "src", "ui"), path.join(root, "src", "ui", "components")],
    }).css).join("\n");
    const browser = await chromium.launch({headless: true, executablePath: chrome});
    try {
        const context = await browser.newContext({viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true, deviceScaleFactor: 2});
        const page = await context.newPage();
        await page.setContent(fixture(css), {waitUntil: "load"});
        await page.waitForTimeout(120);

        const metrics = await page.evaluate(() => {
            const items = [...document.querySelectorAll(".lc-checkin__item")];
            const rows = items.map((item) => {
                const rect = item.getBoundingClientRect();
                const record = item.querySelector(".lc-checkin__record-button").getBoundingClientRect();
                const menu = item.querySelector(".lc-checkin__menu-btn").getBoundingClientRect();
                const name = item.querySelector(".lc-checkin__item-name").getBoundingClientRect();
                const action = item.querySelector(".lc-checkin__item-action").getBoundingClientRect();
                const body = item.querySelector(".lc-checkin__item-body");
                return {
                    height: Math.round(rect.height),
                    recordH: Math.round(record.height),
                    menuH: Math.round(menu.height),
                    nameW: Math.round(name.width),
                    sameRow: Math.abs((action.top + action.height / 2) - (name.top + name.height / 2)) < 24,
                    cols: getComputedStyle(item).gridTemplateColumns,
                    actionLeft: Math.round(action.left),
                    actionTop: Math.round(action.top),
                    bodyH: Math.round(body.getBoundingClientRect().height),
                    recordMin: getComputedStyle(item.querySelector(".lc-checkin__record-button")).minHeight,
                    display: getComputedStyle(item).display,
                    matchesOur: item.matches(':is(.lc-checkin-dialog-host--mobile, .lc-checkin-tab-host.lc-checkin-has-mobile-topbar) .lc-checkin--today .lc-checkin__item'),
                    containerW: Math.round(document.querySelector('.lc-checkin').getBoundingClientRect().width),
                    containerType: getComputedStyle(document.querySelector('.lc-checkin')).containerType,
                    areas: getComputedStyle(item).gridTemplateAreas,
                };
            });
            return {
                rows,
                scrollWidth: document.documentElement.scrollWidth,
                innerWidth: window.innerWidth,
            };
        });

        for (const [index, row] of metrics.rows.entries()) {
            assert.ok(row.height >= 64 && row.height <= 88, `第 ${index + 1} 张卡片高度应在 64–88px，实际 ${row.height}px`);
            assert.ok(row.recordH >= 44, `第 ${index + 1} 张卡片「打卡」触控高度应 ≥44px，实际 ${row.recordH}px`);
            assert.ok(row.menuH >= 44, `第 ${index + 1} 张卡片「更多」触控高度应 ≥44px，实际 ${row.menuH}px`);
            assert.ok(row.nameW >= 80, `第 ${index + 1} 张卡片标题可用宽度过小（${row.nameW}px）`);
            assert.equal(row.sameRow, true, `第 ${index + 1} 张卡片操作应与标题同排，不再单独占一行`);
        }
        assert.equal(metrics.scrollWidth, metrics.innerWidth, "390 下不得出现横向溢出");
    } finally {
        await browser.close();
    }
});
