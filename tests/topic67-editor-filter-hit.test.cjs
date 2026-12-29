"use strict";
// topic#67 FINAL FIX：打卡编辑器模板筛选按钮 390 窄屏实际热区 ≥44。
// 用编译后 components CSS + 系统 Chrome，断言视觉 36、伪元素 ±4、命中 44、换行不重叠。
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
    const groups = ["全部", "工作", "学习", "健康", "生活", "运动", "阅读", "复盘"]
        .map((label, i) => `<button type="button" class="${i === 0 ? "is-selected" : ""}" aria-pressed="${i === 0}">${label}</button>`)
        .join("");
    return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>${css}</style>
<style>html,body{margin:0;height:100%}body{padding:120px 12px 0;box-sizing:border-box}</style></head>
<body><div class="lc-checkin lc-checkin--editor" style="container-type:inline-size;container-name:lc5;width:366px">
  <div class="lc-checkin__filter-row" role="group" aria-label="模板分组">${groups}</div>
</div></body></html>`;
}

test("打卡编辑器模板筛选按钮在 390 窄屏实际热区 ≥44", {timeout: 60_000}, async (t) => {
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
            const row = document.querySelector(".lc-checkin__filter-row");
            const btn = row.querySelector("button");
            const next = row.querySelectorAll("button")[1];
            const r = btn.getBoundingClientRect();
            const nr = next.getBoundingClientRect();
            const pseudo = getComputedStyle(btn, "::before");
            const hit = (x, y) => document.elementFromPoint(x, y);
            const cx = Math.round(r.left + r.width / 2);
            return {
                h: Math.round(r.height),
                minH: getComputedStyle(btn).minHeight,
                height: getComputedStyle(btn).height,
                beforeTop: pseudo.top,
                beforeBottom: pseudo.bottom,
                rowGap: getComputedStyle(row).rowGap,
                hitTop2: hit(cx, Math.round(r.top - 2)) === btn,
                hitBottom2: hit(cx, Math.round(r.bottom + 2)) === btn,
                hitTop6: hit(cx, Math.round(r.top - 6)) === btn,
                hitBottom6: hit(cx, Math.round(r.bottom + 6)) === btn,
                horizontalGap: Math.round(nr.left - r.right),
                overlap: r.right > nr.left,
                wrapped: nr.top > r.bottom,
            };
        });
        assert.equal(metrics.h, 36, "筛选按钮视觉高度应为 36");
        assert.equal(metrics.minH, "36px");
        assert.equal(metrics.height, "36px");
        assert.equal(metrics.beforeTop, "-4px", "::before 应向上扩 4px");
        assert.equal(metrics.beforeBottom, "-4px", "::before 应向下扩 4px");
        assert.equal(metrics.rowGap, "9px", "换行行距应为 9px，避免热区重叠");
        assert.equal(metrics.hitTop2, true, "上沿外 2px 应命中按钮");
        assert.equal(metrics.hitBottom2, true, "下沿外 2px 应命中按钮");
        assert.equal(metrics.hitTop6, false, "上沿外 6px 不应命中按钮");
        assert.equal(metrics.hitBottom6, false, "下沿外 6px 不应命中按钮");
        assert.equal(metrics.overlap, false, "同行相邻按钮不应重叠");
        assert.ok(metrics.horizontalGap >= 5, "同行按钮间距应保留");
    } finally {
        await browser.close();
    }
});
