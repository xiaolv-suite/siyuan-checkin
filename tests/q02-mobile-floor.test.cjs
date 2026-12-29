"use strict";
/* Q-02 移动端 44px 触控热区 / 12px 最小字号回归。
   1) 静态：编译全部 UI SCSS，按媒体/容器上下文断言 —— 移动/窄屏查询内无 <12px 字号；
      粗指针/无 hover 规则内可交互控件不声明 <44px 尺寸；关键控件契约保持 12/44。
   2) 真实计算（有系统 Chrome 时）：390×844 移动宿主下检查底栏、今日操作、历史结果与元信息。 */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const sass = require("sass");

const root = path.resolve(__dirname, "..");
const postcss = require(path.join(root, "node_modules", ".pnpm", "postcss@8.5.28", "node_modules", "postcss"));
const ORDER = [
    "tokens", "components", "workbench", "content-responsive", "maintenance-responsive",
    "interaction-states", "review-detail", "review-workspace", "reminder-delivery",
    "reminder-density", "polish",
];

function compileCss() {
    return ORDER.filter((file) => fs.existsSync(path.join(root, "src", "ui", `${file}.scss`))).map((file) =>
        sass.compile(path.join(root, "src", "ui", `${file}.scss`), {
            style: "expanded",
            loadPaths: [path.join(root, "src", "ui"), path.join(root, "src", "ui", "components")],
            quietDeps: true,
        }).css,
    ).join("\n");
}

function contextOf(rule) {
    const ctx = [];
    for (let p = rule.parent; p && p.type !== "root"; p = p.parent) {
        if (p.type === "atrule") ctx.unshift(`@${p.name} ${p.params}`);
    }
    return ctx;
}

const css = compileCss();
const ast = postcss.parse(css);

/* 打卡-03：全仓字号地板。任何位置（含基线规则、非媒体块、组件 partial）都不得再写死 <12px；
   如确有必须保留的 10px 角标，必须在白名单里逐条写明 key 与理由（目前为 0 条）。 */
const SUB12_FONT_WHITELIST = new Map([
    // key = `${selector} { font-size: ${decl.value} } @ ${ctx.join(" | ")}` -> reason
]);

test("Q-02 静态：全仓任何位置无 <12px 字号声明（显式白名单除外）", () => {
    const hits = [];
    const whitelisted = [];
    ast.walkRules((rule) => {
        const ctx = contextOf(rule);
        rule.walkDecls("font-size", (decl) => {
            const px = /^(\d+(?:\.\d+)?)px$/.exec(decl.value.trim());
            if (!px || Number(px[1]) >= 12) return;
            const hit = `${rule.selector.replace(/\s+/g, " ").trim()} { font-size: ${decl.value} } @ ${ctx.join(" | ")}`;
            if (SUB12_FONT_WHITELIST.has(hit)) {
                whitelisted.push(hit);
                return;
            }
            hits.push(hit);
        });
    });
    assert.deepEqual(hits, [], `全仓仍有未列入白名单的 <12px 字号:\n${hits.join("\n")}`);
    for (const key of SUB12_FONT_WHITELIST.keys()) {
        assert.ok(whitelisted.includes(key), `白名单条目已失效（不再命中），请清理: ${key}`);
    }
});

test("Q-02 静态：全仓 SCSS 源文件不再写死 <12px 字号（含 font 简写/token）", () => {
    const files = [];
    const walk = (dir) => {
        for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
            const full = path.join(dir, entry.name);
            if (entry.isDirectory()) walk(full);
            else if (entry.name.endsWith(".scss")) files.push(full);
        }
    };
    walk(path.join(root, "src", "ui"));
    const hits = [];
    for (const file of files) {
        const raw = fs.readFileSync(file, "utf8")
            .replace(/\/\*[\s\S]*?\*\//g, "")
            .replace(/\/\/[^\n]*/g, "");
        for (const match of raw.matchAll(/(?:font-size\s*:\s*|font\s*:\s*[^;\n]*?)(\d+(?:\.\d+)?)px/g)) {
            if (Number(match[1]) < 12) hits.push(`${path.relative(root, file)}: ${match[0].trim().slice(0, 80)}`);
        }
        for (const match of raw.matchAll(/--lc-checkin-settings-help-size\s*:\s*(\d+(?:\.\d+)?)px/g)) {
            if (Number(match[1]) < 12) hits.push(`${path.relative(root, file)}: ${match[0]}`);
        }
    }
    assert.deepEqual(hits, [], `SCSS 源文件仍有写死的 <12px 字号:\n${hits.join("\n")}`);
});

test("Q-02 静态：粗指针/无 hover 规则内交互控件 ≥44px", () => {
    const hits = [];
    ast.walkRules((rule) => {
        const ctx = contextOf(rule);
        const isCoarse = ctx.some((entry) => /^@media/.test(entry) && /pointer:\s*coarse|hover:\s*none/.test(entry));
        if (!isCoarse) return;
        if (/svg|::?before|::?after|\bglyph\b/i.test(rule.selector)) return;
        rule.walkDecls((decl) => {
            if (!["min-height", "height", "min-width", "width"].includes(decl.prop)) return;
            const px = /^(\d+(?:\.\d+)?)px$/.exec(decl.value.trim());
            if (!px || Number(px[1]) >= 44 || Number(px[1]) <= 0) return;
            const selector = rule.selector.replace(/\s+/g, " ").trim();
            if (!/(button|btn|chip|tab|summary|select|input|textarea|action|toggle|switch|search)/i.test(selector)) return;
            hits.push(`${selector} { ${decl.prop}: ${decl.value} } @ ${ctx.join(" | ")}`);
        });
    });
    assert.deepEqual(hits, [], `粗指针/无 hover 下仍有 <44px 交互控件:\n${hits.join("\n")}`);
});

test("Q-02 静态：关键控件字号 12px / 热区 44px 契约", () => {
    const navLabelSizes = new Set();
    let quickCoarse44 = false;
    let itemIconCoarse44 = false;
    let historyInputCoarse44 = false;
    let historyResultCoarse44 = false;
    ast.walkRules((rule) => {
        const selector = rule.selector.replace(/\s+/g, " ").trim();
        const ctx = contextOf(rule).join(" | ");
        if (selector === ".lc-checkin__mobile-nav button small") {
            rule.walkDecls("font-size", (decl) => navLabelSizes.add(decl.value.trim()));
        }
        if (!/pointer:\s*coarse/.test(ctx)) return;
        if (selector === ".lc-checkin__quick-button") {
            rule.walkDecls("min-height", (decl) => { if (decl.value.trim() === "44px") quickCoarse44 = true; });
        }
        if (selector === ".lc-checkin__item-icon") {
            let minW = "", minH = "";
            rule.walkDecls("min-width", (decl) => { minW = decl.value.trim(); });
            rule.walkDecls("min-height", (decl) => { minH = decl.value.trim(); });
            if (minW === "44px" && minH === "44px") itemIconCoarse44 = true;
        }
        if (selector.includes(".lc-checkin--history .lc-checkin__history-search input")) {
            rule.walkDecls("min-height", (decl) => { if (decl.value.trim() === "44px") historyInputCoarse44 = true; });
        }
        if (selector.includes(".lc-checkin--history .lc-checkin__history-result .lc-checkin__text-button")) {
            rule.walkDecls("min-height", (decl) => { if (decl.value.trim() === "44px") historyResultCoarse44 = true; });
        }
    });
    assert.deepEqual([...navLabelSizes], ["12px"], "底栏标签必须为 12px（Q-02 字号下限）");
    assert.equal(quickCoarse44, true, "粗指针下今日快捷/记录按钮最小高度必须为 44px");
    assert.equal(itemIconCoarse44, true, "粗指针下事项图标按钮必须保持 44×44px");
    assert.equal(historyInputCoarse44, true, "粗指针下历史搜索输入最小高度必须为 44px");
    assert.equal(historyResultCoarse44, true, "粗指针下历史结果按钮最小高度必须为 44px");
    assert.ok(!css.includes(":has("), "不得引入 :has(");
});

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

function fixture() {
    return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>${css}</style>
<style>html,body{margin:0;height:100%}body{padding:0;background:#f6f7fb}</style></head>
<body><div class="lc-checkin-dialog-host lc-checkin-dialog-host--mobile lc-mobile lc-checkin-host--mobile lc-checkin-has-mobile-topbar" data-appearance="light" style="width:390px;height:844px;display:flex;flex-direction:column;overflow:hidden">
  <div class="lc-checkin lc-checkin--today" data-appearance="light" style="flex:1 1 auto;min-height:0;overflow:auto">
    <div class="lc-checkin__layout">
      <article class="lc-checkin__item lc-checkin__item--multi-action" data-kind="binary" data-direction="atLeast">
        <button class="lc-checkin__item-icon" type="button" aria-label="切换">🎯</button>
        <div class="lc-checkin__item-body">
          <div class="lc-checkin__item-topline"><button class="lc-checkin__item-name" type="button">晨间打卡</button><span class="lc-checkin__item-tag">重要</span></div>
          <div class="lc-checkin__item-meta">每天 · 目标 1 次</div>
        </div>
        <div class="lc-checkin__item-action lc-checkin__item-action--has-more">
          <button class="lc-checkin__reflection-action" type="button">反思</button>
          <button class="lc-checkin__more-button" type="button">备注</button>
          <button class="lc-checkin__quick-button" type="button">打卡</button>
          <button class="lc-checkin__menu-btn" type="button" aria-label="更多">…</button>
        </div>
      </article>
      <div class="lc-checkin__history-result"><span>共 2 条记录</span><button class="lc-checkin__text-button" type="button">清除筛选</button></div>
    </div>
  </div>
  <nav class="lc-checkin__mobile-nav" aria-label="导航">
    <button type="button" data-mobile-nav="today" class="is-selected"><span>🏠</span><small>今日</small></button>
    <button type="button" data-mobile-nav="review"><span>📊</span><small>回顾</small></button>
    <button type="button" data-mobile-nav="occasions"><span>📅</span><small>重要日子</small></button>
    <button type="button" class="lc-checkin__mobile-nav-add" data-mobile-nav="record"><span>＋</span><small>新建打卡</small></button>
  </nav>
</div></body></html>`;
}

test("Q-02 真实计算：390×844 移动宿主触控 ≥44、字号 ≥12", {timeout: 60_000}, async (t) => {
    const chrome = systemChrome();
    if (!chrome) {
        t.skip("本机未安装系统 Chrome，跳过真实计算回归");
        return;
    }
    const { chromium } = require("playwright");
    const browser = await chromium.launch({ headless: true, executablePath: chrome });
    try {
        const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
        const page = await context.newPage();
        await page.setContent(fixture(), { waitUntil: "load" });
        await page.waitForTimeout(120);
        const metrics = await page.evaluate(() => {
            const box = (el) => { const r = el.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height) }; };
            const font = (el) => parseFloat(getComputedStyle(el).fontSize);
            const navBtns = [...document.querySelectorAll(".lc-checkin__mobile-nav button")];
            const navLabels = [...document.querySelectorAll(".lc-checkin__mobile-nav button small")];
            const quick = document.querySelector(".lc-checkin__quick-button");
            const reflection = document.querySelector(".lc-checkin__more-button");
            const historyBtn = document.querySelector(".lc-checkin__history-result .lc-checkin__text-button");
            const meta = document.querySelector(".lc-checkin__item-meta");
            return {
                nav: navBtns.map(box),
                navLabelFonts: navLabels.map(font),
                quick: box(quick),
                reflection: box(reflection),
                historyBtn: box(historyBtn),
                metaFont: font(meta),
                overflowX: document.documentElement.scrollWidth > window.innerWidth,
            };
        });
        for (const [i, rect] of metrics.nav.entries()) {
            assert.ok(rect.w >= 44 && rect.h >= 44, `底栏第 ${i + 1} 项应 ≥44×44，实际 ${rect.w}×${rect.h}`);
        }
        for (const size of metrics.navLabelFonts) assert.ok(size >= 12, `底栏标签字号应 ≥12px，实际 ${size}px`);
        assert.ok(metrics.quick.w >= 44 && metrics.quick.h >= 44, `今日主操作应 ≥44×44，实际 ${metrics.quick.w}×${metrics.quick.h}`);
        assert.ok(metrics.reflection.w >= 44 && metrics.reflection.h >= 44, `备注按钮应 ≥44×44，实际 ${metrics.reflection.w}×${metrics.reflection.h}`);
        assert.ok(metrics.historyBtn.w >= 44 && metrics.historyBtn.h >= 44, `历史结果按钮应 ≥44×44，实际 ${metrics.historyBtn.w}×${metrics.historyBtn.h}`);
        assert.ok(metrics.metaFont >= 12, `事项元信息字号应 ≥12px，实际 ${metrics.metaFont}px`);
        assert.equal(metrics.overflowX, false, "390 宽下不得出现横向溢出");
    } finally {
        await browser.close();
    }
});
