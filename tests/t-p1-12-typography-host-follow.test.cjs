// T-P1-12：字体族跟随思源宿主，字号跟随 --b3-font-size 缩放（16px 默认保持旧像素值）。
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const sass = require("sass");
const postcss = require("postcss");

const root = path.resolve(__dirname, "..");
const read = (rel) => fs.readFileSync(path.join(root, rel), "utf8");
const uiDir = path.join(root, "src", "ui");
const ORDER = [
    "tokens", "components", "workbench", "content-responsive", "maintenance-responsive",
    "interaction-states", "review-detail", "review-workspace", "reminder-delivery",
    "reminder-density", "polish",
];

function compileCss(style = "expanded") {
    return ORDER
        .filter((file) => fs.existsSync(path.join(uiDir, `${file}.scss`)))
        .map((file) => sass.compile(path.join(uiDir, `${file}.scss`), {
            style,
            loadPaths: [uiDir, path.join(uiDir, "components")],
            quietDeps: true,
        }).css)
        .join("\n");
}

function generatedFiles() {
    try {
        const lock = JSON.parse(read(".lv-kit.lock.json"));
        return new Set(Object.keys(lock.generated || {}));
    } catch {
        return new Set();
    }
}

function walk(dir, out = []) {
    for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full, out);
        else out.push(full);
    }
    return out;
}

function scaledTokenMap() {
    const files = ["src/ui/tokens.scss", "src/ui/review-detail.scss", "src/ui/components/_polish-main.scss"];
    const map = new Map();
    for (const file of files) {
        const source = read(file);
        for (const match of source.matchAll(/(--[a-z0-9-]+)\s*:\s*calc\(var\(--lcf\)\s*\*\s*([\d.]+)\)\s*;/g)) {
            map.set(match[1], Number(match[2]));
        }
    }
    return map;
}

test("T-P1-12 typography: 应用字体族跟随宿主 var(--b3-font-family*)", () => {
    const tokens = read("src/ui/tokens.scss");
    assert.match(tokens, /font-family:\s*var\(--b3-font-family,\s*Inter,\s*"PingFang SC"/);

    const components = read("src/ui/components/_base.scss");
    assert.match(components, /font-family:\s*var\(--b3-font-family-code,\s*ui-monospace,\s*SFMono-Regular,\s*Consolas,\s*monospace\)/);
    assert.doesNotMatch(components, /font-family:\s*ui-monospace/);
    assert.doesNotMatch(components, /font:\s*12px(?:\/[\d.]+)?\s+ui-monospace/);

    // 非生成的 src 代码中不得再有静态应用字体族（inherit 与 var(--b3-font-family*) 除外）。
    const generated = generatedFiles();
    const offenders = [];
    for (const file of walk(path.join(root, "src"))) {
        const rel = path.relative(root, file).replace(/\\/g, "/");
        if (generated.has(rel)) continue;
        if (!/\.(scss|css|ts|tsx|js|svelte)$/.test(rel)) continue;
        const text = fs.readFileSync(file, "utf8");
        for (const match of text.matchAll(/font-family\s*:\s*([^;\n}]+)/g)) {
            const value = match[1].trim();
            if (/^inherit\b/.test(value)) continue;
            if (/^var\(--b3-font-family(?:-code)?\b/.test(value)) continue;
            offenders.push(`${rel}: ${match[0].trim()}`);
        }
    }
    assert.deepEqual(offenders, [], `app-facing font-family must follow host vars:\n${offenders.join("\n")}`);

    const rootRule = postcss.parse(compileCss());
    let hostFamily = "";
    rootRule.walkRules((rule) => {
        rule.walkDecls("font-family", (decl) => {
            if (rule.selector.includes(".lc-reflection-dialog-host") && rule.selector.includes(".lc-checkin")) hostFamily = decl.value;
        });
    });
    assert.match(hostFamily, /^var\(--b3-font-family,\s*Inter/);
});

test("T-P1-12 typography: --lcf 跟随 --b3-font-size，20px 场景下基础字号等比放大且无新固定宽度模式", () => {
    const tokens = read("src/ui/tokens.scss");
    assert.match(tokens, /--lcf:\s*var\(--b3-font-size,\s*16px\)\s*;/);
    assert.match(tokens, /--lc-checkin-font-metric-size:\s*calc\(var\(--lcf\)\s*\*\s*2\.375\)\s*;/);
    assert.match(tokens, /--lc-checkin-settings-help-size:\s*calc\(var\(--lcf\)\s*\*\s*0\.75\)\s*;/);

    const compiled = postcss.parse(compileCss("compressed"));
    let hostFontSize = "";
    let hostContainer = "";
    let lcfValue = "";
    compiled.walkRules((rule) => {
        rule.walkDecls((decl) => {
            if (rule.selector.includes(".lc-checkin__renderblock-host") && rule.selector.includes(".lc-reflection-dialog-host")) {
                if (decl.prop === "font-size") hostFontSize = decl.value;
                if (decl.prop === "container") hostContainer = decl.value;
                if (decl.prop === "--lcf") lcfValue = decl.value;
            }
        });
    });
    assert.match(lcfValue, /^var\(--b3-font-size,\s*16px\)$/);
    assert.equal(hostFontSize, "var(--lcf)");
    assert.match(hostContainer, /lc5\s*\/\s*inline-size/);

    // 16px 默认值必须逐项还原旧像素值；20px 时所有基础排版 token 等比 *1.25。
    const legacy = new Map([
        ["--lc-checkin-settings-help-size", 12],
        ["--lc-checkin-font-metric-size", 38],
        ["--lc-review-body-size", 13],
        ["--lc-review-meta-size", 12],
        ["--lv-m-fs-meta", 12],
        ["--lv-m-fs-body", 13],
        ["--lv-m-fs-ctrl", 13],
        ["--lv-m-fs-input", 16],
        ["--lv-m-fs-title", 15],
        ["--lv-m-fs-page", 18],
    ]);
    const ratios = scaledTokenMap();
    const polishSource = read("src/ui/components/_polish-main.scss");
    assert.match(polishSource, /\.lc-mobile\s*\{\s*--lcf:\s*var\(--b3-font-size,\s*16px\)\s*;/, "mobile host token scope must define --lcf for hosts without .lc-checkin");
    for (const [name, legacyPx] of legacy) {
        assert.ok(ratios.has(name), `token ${name} must be defined via calc(var(--lcf) * ratio)`);
        const ratio = ratios.get(name);
        assert.ok(Math.abs(ratio * 16 - legacyPx) < 1e-9, `${name} must render ${legacyPx}px at 16px (got ${ratio * 16}px)`);
        assert.ok(Math.abs(ratio * 20 - legacyPx * 1.25) < 1e-9, `${name} must scale proportionally at 20px`);
        assert.ok(ratio * 20 >= 12, `${name} must stay >= 12px at 20px scale`);
    }

    // 缩放只放在设计 token 定义上，不引入基于字号的固定宽度/nowrap 新约束。
    const source = ["src/ui/tokens.scss", "src/ui/review-detail.scss", "src/ui/components/_polish-main.scss"]
        .map(read)
        .join("\n");
    const calcLines = source.split("\n").filter((line) => /calc\(var\(--lcf\)/.test(line));
    assert.ok(calcLines.length >= 9, "expected scaled typography tokens");
    for (const line of calcLines) {
        assert.doesNotMatch(line, /\b(?:width|min-width|max-width|white-space\s*:\s*nowrap)\s*:/, `unexpected fixed-width pattern: ${line.trim()}`);
    }
});
