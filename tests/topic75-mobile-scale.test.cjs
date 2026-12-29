"use strict";
// topic#75 第一批：打卡手机端底栏 47→44、chip 视觉 36 + 热区 44。
// 用编译后的完整 components CSS + 真实 Chromium 断言，避免源码正则假绿。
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
    return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>${css}</style>
<style>html,body{margin:0;height:100%}body{padding:0}.lc-checkin__quick-note-chips{display:flex;gap:8px;margin:200px 12px 0}</style></head>
<body><div class="lc-checkin-dialog-host lc-checkin-dialog-host--mobile lc-mobile lc-checkin" data-appearance="light">
  <div class="lc-checkin__quick-note-chips">
    <button type="button" class="lc-checkin__chip-button" id="chipA">晨间打卡</button>
    <button type="button" class="lc-checkin__chip-button" id="chipB">深度专注</button>
  </div>
  <nav class="lc-checkin__mobile-nav lc-checkin__mobile-nav--compact">
    <button type="button"><span>✓</span><small>今日</small></button>
    <button type="button"><span>↺</span><small>回顾</small></button>
    <button type="button"><span>★</span><small>重要日子</small></button>
    <button type="button" class="lc-checkin__mobile-nav-add"><span>＋</span><small>新建打卡</small></button>
  </nav>
</div></body></html>`;
}

test("打卡手机端底栏 44、chip 视觉 36 且伪元素补到 44 热区", {timeout: 60_000}, async (t) => {
    const chrome = systemChrome();
    if (!chrome) {
        t.skip("本机未安装系统 Chrome，跳过真实计算回归");
        return;
    }
    const css = sass.compile(path.join(root, "src", "ui", "components.scss"), {
        style: "expanded",
        loadPaths: [path.join(root, "src", "ui"), path.join(root, "src", "ui", "components")],
    }).css;
    const browser = await chromium.launch({headless: true, executablePath: chrome});
    try {
        const context = await browser.newContext({viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true, deviceScaleFactor: 2});
        const page = await context.newPage();
        await page.setContent(fixture(css), {waitUntil: "load"});
        await page.waitForTimeout(150);

        const metrics = await page.evaluate(() => {
            const chip = document.querySelector("#chipA");
            const chipB = document.querySelector("#chipB");
            const nav = document.querySelector(".lc-checkin__mobile-nav");
            const navBtn = nav.querySelector("button");
            const pseudo = getComputedStyle(chip, "::before");
            const r = chip.getBoundingClientRect();
            const rb = chipB.getBoundingClientRect();
            const navH = Math.round(navBtn.getBoundingClientRect().height);
            // 导航栏与 chip 同处一个定位上下文，先让开再做伪元素命中测试。
            nav.style.setProperty("display", "none", "important");
            const hit = (x, y) => document.elementFromPoint(x, y);
            const cx = Math.round(r.left + r.width / 2);
            return {
                chipH: Math.round(r.height),
                chipMin: getComputedStyle(chip).minHeight,
                chipHeight: getComputedStyle(chip).height,
                beforeTop: pseudo.top,
                beforeBottom: pseudo.bottom,
                navH,
                hitTop2: hit(cx, Math.round(r.top - 2)) === chip,
                hitTop6: hit(cx, Math.round(r.top - 6)) === chip,
                hitBottom2: hit(cx, Math.round(r.bottom + 2)) === chip,
                hitBottom6: hit(cx, Math.round(r.bottom + 6)) === chip,
                adjacentGap: Math.round(rb.left - r.right),
                gapHitsChip: hit(Math.round(r.right + 4), Math.round(r.top + r.height / 2)) === chip || hit(Math.round(r.right + 4), Math.round(r.top + r.height / 2)) === chipB,
                overlap: r.right > rb.left,
            };
        });

        assert.equal(metrics.chipH, 36, "chip 视觉高度应为 36");
        assert.equal(metrics.chipMin, "36px");
        assert.equal(metrics.chipHeight, "36px");
        assert.equal(metrics.beforeTop, "-4px", "::before 应向上扩 4px");
        assert.equal(metrics.beforeBottom, "-4px", "::before 应向下扩 4px");
        assert.equal(metrics.navH, 44, "底栏导航项应为 44");
        assert.equal(metrics.hitTop2, true, "视觉上沿外 2px 仍应命中 chip");
        assert.equal(metrics.hitBottom2, true, "视觉下沿外 2px 仍应命中 chip");
        assert.equal(metrics.hitTop6, false, "上沿外 6px 不应命中 chip");
        assert.equal(metrics.hitBottom6, false, "下沿外 6px 不应命中 chip");
        assert.ok(metrics.adjacentGap >= 8, "相邻 chip 间距应保留");
        assert.equal(metrics.overlap, false, "相邻 chip 不应重叠");
        assert.equal(metrics.gapHitsChip, false, "相邻 chip 之间的空隙不应命中 chip");
    } finally {
        await browser.close();
    }
});
