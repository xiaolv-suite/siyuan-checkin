/* T-1814, T-1815 & T-1828 专项守门测试：
   字体层级下限、状态对比度叠加防护与长文本折行截断治理（D-643）。
   1. 字体层级下限：全 SCSS 杜绝 < 8px 极小字号，正文与主要文本符合可读性规范；
   2. 状态对比度与叠加防护：完成态与焦点态杜绝双重 opacity 折损，[hidden] 强制 display: none !important；
   3. 长文本截断与折行治理：三大标准混入（lc-text-truncate / lc-text-clamp-2 / lc-text-break）在位；
   4. 表单标签与备注 overflow-wrap: anywhere 覆盖，杜绝 400% 缩放撕裂。 */

const assert = require("node:assert/strict");
const { readComponentsScss } = require("./helpers/read-components-scss.cjs");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const componentsScss = readComponentsScss();
const tokensScss = fs.readFileSync(path.join(root, "src", "ui", "tokens.scss"), "utf8");
const workbenchScss = fs.readFileSync(path.join(root, "src", "ui", "workbench.scss"), "utf8");

console.log("Starting typography-contrast-text tests...");

// 1. 字体层级与可读性下限断言 (T-1814)
{
    // 全库禁止出现小于 8px 的极小字号（如 6px, 7px 等不可读声明）
    const sub8pxMatches = componentsScss.match(/font-size:\s*[1-7]px/g) || [];
    assert.equal(sub8pxMatches.length, 0, "no font-size declaration below 8px is permitted");

    // 标题层级有明确的字重与尺寸分层
    assert.ok(componentsScss.includes("--lc-checkin-settings-title-weight: 720") || tokensScss.includes("720"),
        "strong heading weight tokens defined");
}

// 2. 状态对比度与透明度叠加防护 (T-1815)
{
    // [hidden] 强力防御：防止 display: grid 覆盖原生 [hidden] 导致隐形遮挡
    assert.ok(componentsScss.includes(".lc-checkin__record-details[hidden] { display: none !important; }") ||
              componentsScss.includes("[hidden] { display: none !important; }"),
        "[hidden] attribute must enforce display: none !important");

    // 完成态卡片在 focus/active 时保持 100% 不透明，杜绝父子 opacity 复合折损对比度
    assert.ok(componentsScss.includes(".lc-checkin--today .lc-checkin__completed-section .lc-checkin__item:active") &&
              componentsScss.includes("opacity: 1;"),
        "completed items must reset opacity to 1 on active/focus-within to protect contrast");
}

// 3. 长文本截断与折行标准 mixin 在位 (T-1828)
{
    assert.ok(componentsScss.includes("@mixin lc-text-truncate"), "lc-text-truncate mixin defined");
    assert.ok(componentsScss.includes("@mixin lc-text-clamp-2"), "lc-text-clamp-2 mixin defined");
    assert.ok(componentsScss.includes("@mixin lc-text-break"), "lc-text-break mixin defined");

    // overflow-wrap: anywhere 广泛应用以防止 400% 缩放横向溢出
    const overflowWrapCount = (componentsScss.match(/overflow-wrap:\s*anywhere/g) || []).length;
    assert.ok(overflowWrapCount >= 10, `overflow-wrap: anywhere must be widely applied across cards (found ${overflowWrapCount})`);
}

// 4. 罗盘快捷打卡浮层对比度（Q-02：WCAG 2.x AA，浅色与深色都 ≥ 4.5）
{
    const polishScss = fs.readFileSync(path.join(root, "src", "ui", "polish.scss"), "utf8");
    const srgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    const channel = (v) => {
        const s = v / 255;
        return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    };
    const luminance = (rgb) => 0.2126 * channel(rgb[0]) + 0.7152 * channel(rgb[1]) + 0.0722 * channel(rgb[2]);
    const contrast = (fg, bg) => {
        const a = luminance(srgb(fg));
        const b = luminance(srgb(bg));
        return Math.round(((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)) * 100) / 100;
    };
    const lightPillBg = [229, 245, 242]; // rgba(16,185,129,.08) over #f8fafc
    const darkPillBg = [29, 48, 55]; // dark panel rgba(30,36,49,.76) + green tint (real Chrome)
    const cases = [
        ["light done pill text", "#475569", lightPillBg, 6.74],
        ["light done ticker value", "#065f46", lightPillBg, 6.83],
        ["dark done pill text", "#cbd5e1", darkPillBg, 9.24],
        ["dark done ticker value", "#34d399", darkPillBg, 7.14],
        ["inbox badge count", "#ffffff", "#b91c1c", 6.47],
    ];
    for (const [label, fg, bg, expected] of cases) {
        const ratio = contrast(fg, typeof bg === "string" ? bg : `#${bg.map((v) => v.toString(16).padStart(2, "0")).join("")}`);
        assert.ok(ratio >= 4.5, `${label} contrast ${ratio} must be >= 4.5`);
        assert.equal(ratio, expected, `${label} contrast must equal locked WCAG ratio ${expected} (got ${ratio})`);
    }
    assert.match(polishScss, /#lv-desktop-launchpad-popover \[class~="lv-pop-ticker-pill"\]\[class~="done"\] \{ color: #475569; \}/,
        "light done pill text must use #475569");
    assert.match(polishScss, /#lv-desktop-launchpad-popover \[class~="lv-pop-ticker-pill"\]\[class~="done"\] \[class~="lv-pop-ticker-val"\] \{ color: #065f46; \}/,
        "light done ticker value must use #065f46");
    assert.match(polishScss, /#lv-desktop-launchpad-popover \[class~="lv-pop-inbox-badge"\] \{ background-color: #b91c1c; \}/,
        "inbox badge background must use #b91c1c");
    assert.match(polishScss, /:is\(\[data-theme-mode="dark"\], \[data-appearance="dark"\], \[data-lv-theme="dark"\]\) #lv-desktop-launchpad-popover \[class~="lv-pop-ticker-pill"\]\[class~="done"\] \{ color: #cbd5e1; \}/,
        "dark done pill text must stay light (#cbd5e1)");
    assert.match(polishScss, /:is\(\[data-theme-mode="dark"\], \[data-appearance="dark"\], \[data-lv-theme="dark"\]\) #lv-desktop-launchpad-popover \[class~="lv-pop-ticker-pill"\]\[class~="done"\] \[class~="lv-pop-ticker-val"\] \{ color: #34d399; \}/,
        "dark done ticker value must stay light green (#34d399)");
}

console.log("typography-contrast-text: all typography lower bounds, contrast stacking protection and text break checks passed successfully.");
