"use strict";
/* topic#203 · 孙堃 msg#23143：移动端提醒预设胶囊与快捷备注小胶囊收紧回归守门。
   - 移动壳（390×844 / Android UA / isMobile / hasTouch）：
     * .lc-checkin__preset-chip 视觉 32px 胶囊（width auto，不再被撑成 364px 无边框行），::after 保留 44px 透明热区，
       row-gap 12px / column-gap 8px 保证跨行跨列零重叠；
     * .lc-checkin__quick-note-chip 视觉 32px 胶囊，::after 保留 44px 透明热区，row-gap 12px / column-gap 6px 零重叠；
   - 桌面（1440×900）：移动覆盖不泄漏（无 44px ::after 热区）。 */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const sass = require("sass");
const test = require("node:test");

const root = path.resolve(__dirname, "..");
const uiDir = path.join(root, "src", "ui");

function compiledCss() {
    const order = [
        "tokens", "components", "workbench", "content-responsive", "maintenance-responsive",
        "interaction-states", "review-detail", "review-workspace", "reminder-delivery",
        "reminder-density", "polish", "components/_polish-settings",
    ];
    return order
        .filter((file) => fs.existsSync(path.join(uiDir, `${file}.scss`)))
        .map((file) => sass.compile(path.join(uiDir, `${file}.scss`), {
            style: "expanded",
            loadPaths: [uiDir, path.join(uiDir, "components")],
            quietDeps: true,
        }).css)
        .join("\n");
}

function rectsOverlap(a, b) {
    return a.left < b.right - 0.5 && a.right > b.left + 0.5 && a.top < b.bottom - 0.5 && a.bottom > b.top + 0.5;
}

test("topic#203: checkin preset-chip & quick-note-chip 移动端 32px 视觉 + 44px 透明热区零重叠，桌面不泄漏", { timeout: 60000 }, async () => {
    const polishMain = fs.readFileSync(path.join(uiDir, "components", "_polish-main.scss"), "utf8");
    const polishSettings = fs.readFileSync(path.join(uiDir, "components", "_polish-settings.scss"), "utf8");
    assert.match(polishMain, /:not\(\.lc-checkin__preset-chip\)/, "_polish-main excludes preset-chip from blanket 44px text-button rule");
    assert.match(polishSettings, /\.lc-checkin__reminder-preset-chips > \.lc-checkin__preset-chip/, "_polish-settings styles compact preset-chip pill");

    const { chromium } = require("playwright");
    let browser;
    try {
        browser = await chromium.launch({ headless: true });
    } catch (error) {
        if (/Executable doesn't exist|browserType\.launch/.test(String(error && error.message))) return;
        throw error;
    }
    const css = compiledCss();
    const html = (mobile, theme) => `<!doctype html><html lang="zh-CN" data-theme-mode="${theme}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}</style><style>html,body{margin:0;height:100%}</style></head><body data-theme-mode="${theme}">
      <div class="${mobile ? "lc-checkin-dialog-host lc-checkin-dialog-host--mobile lc-mobile lc-checkin-host--mobile lc-checkin-has-mobile-topbar" : "lc-checkin-tab-host"}" data-appearance="${theme}" style="width:${mobile ? 390 : 1440}px;height:${mobile ? 844 : 900}px;overflow:auto;">
        <div class="lc-checkin lc-checkin--settings" data-appearance="${theme}" style="padding:12px;box-sizing:border-box;">
          <div class="lc-checkin__settings-card">
            <div class="lc-checkin__settings-row lc-checkin__settings-row--inline-multi lc-checkin__settings-row--inline-btn lc-checkin__settings-row--stacked" data-reminder-presets-row>
              <span class="lc-checkin__settings-label"><span>提醒方案推荐</span><small>点击一键填入</small></span>
              <span class="lc-checkin__settings-inline lc-checkin__reminder-preset-chips">
                <button class="lc-checkin__text-button lc-checkin__preset-chip" type="button">低打扰 (启动)</button>
                <button class="lc-checkin__text-button lc-checkin__preset-chip" type="button">晨间规划 09:00</button>
                <button class="lc-checkin__text-button lc-checkin__preset-chip" type="button">早晚复盘 09:00, 21:00 (推荐)</button>
                <button class="lc-checkin__text-button lc-checkin__preset-chip" type="button">全天四段 09:00, 13:00, 18:00, 21:00</button>
              </span>
            </div>
          </div>
          <div class="lc-checkin__quick-note-chips" style="margin-top:16px;">
            <button type="button" class="lc-checkin__quick-note-chip"><span>晨间</span></button>
            <button type="button" class="lc-checkin__quick-note-chip"><span>午休</span></button>
            <button type="button" class="lc-checkin__quick-note-chip"><span>睡前</span></button>
            <button type="button" class="lc-checkin__quick-note-chip"><span>状态好</span></button>
          </div>
        </div>
      </div></body></html>`;

    try {
        for (const theme of ["light", "dark"]) {
            const ctx = await browser.newContext({
                viewport: { width: 390, height: 844 },
                isMobile: true,
                hasTouch: true,
                deviceScaleFactor: 2,
                userAgent: "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36",
            });
            const page = await ctx.newPage();
            await page.setContent(html(true, theme), { waitUntil: "load" });
            await page.waitForTimeout(80);
            const m = await page.evaluate(() => {
                const collect = (sel) => Array.from(document.querySelectorAll(sel)).map((el) => {
                    const r = el.getBoundingClientRect();
                    const a = getComputedStyle(el, "::after");
                    const hasAfter = a.content && a.content !== "none" && a.content !== "normal";
                    const afterH = hasAfter ? parseFloat(a.height) || 0 : 0;
                    const cy = r.top + r.height / 2;
                    return {
                        w: +r.width.toFixed(1),
                        h: +r.height.toFixed(1),
                        afterH: +afterH.toFixed(1),
                        hit: { left: r.left, right: r.right, top: cy - afterH / 2, bottom: cy + afterH / 2 },
                    };
                });
                return {
                    presets: collect(".lc-checkin__preset-chip"),
                    quickNotes: collect(".lc-checkin__quick-note-chip"),
                    overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
                };
            });
            assert.equal(m.overflow, false, `${theme}: no horizontal overflow`);
            for (const p of m.presets) {
                assert.equal(p.h, 32, `${theme}: preset chip visual height must be 32px`);
                assert.ok(p.w < 320, `${theme}: preset chip must not stretch full row width (got ${p.w})`);
                assert.ok(p.afterH >= 44, `${theme}: preset chip ::after hit height must be >=44px`);
            }
            for (let i = 0; i < m.presets.length; i += 1) {
                for (let j = i + 1; j < m.presets.length; j += 1) {
                    assert.equal(rectsOverlap(m.presets[i].hit, m.presets[j].hit), false, `${theme}: preset hit boxes ${i} and ${j} must not overlap`);
                }
            }
            for (const q of m.quickNotes) {
                assert.equal(q.h, 32, `${theme}: quick-note chip visual height must be 32px`);
                assert.ok(q.w >= 44, `${theme}: quick-note chip width must be >=44px`);
                assert.ok(q.afterH >= 44, `${theme}: quick-note chip ::after hit height must be >=44px`);
            }
            for (let i = 0; i < m.quickNotes.length; i += 1) {
                for (let j = i + 1; j < m.quickNotes.length; j += 1) {
                    assert.equal(rectsOverlap(m.quickNotes[i].hit, m.quickNotes[j].hit), false, `${theme}: quick-note hit boxes ${i} and ${j} must not overlap`);
                }
            }
            await ctx.close();
        }

        const deskCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
        const deskPage = await deskCtx.newPage();
        await deskPage.setContent(html(false, "light"), { waitUntil: "load" });
        await deskPage.waitForTimeout(80);
        const desk = await deskPage.evaluate(() => {
            const p = document.querySelector(".lc-checkin__preset-chip");
            const a = getComputedStyle(p, "::after");
            return { afterContent: a.content };
        });
        assert.ok(desk.afterContent === "none" || desk.afterContent === "normal", "desktop preset-chip must not inherit mobile ::after overlay");
        await deskCtx.close();
    } finally {
        await browser.close();
    }
});
