/* CI-B-01 回归：插件样式不得越界影响宿主编辑器/DockTomato。
   验证源码与编译后 SCSS 中，原全局 `.tomato-*.breathing` 与 `.protyle-wysiwyg.tomato-focus-mode > [data-node-id]`
   规则均已限定在 `.lc-checkin` 作用域；同时保留插件自身的聚焦防穿透规则。 */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const sass = require("sass");

const root = path.resolve(__dirname, "..");
const basePath = path.join(root, "src", "ui", "components", "_base.scss");
const source = fs.readFileSync(basePath, "utf8");

assert.ok(source.includes(".lc-checkin :is(.tomato-progress-bar, .tomato-progress-indicator, .tomato-preview-bar, .tomato-preview-indicator, #tomato-timeline-bar .timeline-visual, #tomato-timeline-bar .timeline-viewport).breathing"),
    "DockTomato breathing override must be scoped under .lc-checkin");
assert.ok(source.includes(".lc-checkin .protyle-wysiwyg.tomato-focus-mode > [data-node-id]") && source.includes(".lc-checkin .protyle-content.tomato-focus-mode > [data-node-id]"),
    "host editor focus-mode rules must be scoped under .lc-checkin");
assert.doesNotMatch(source, /^\s*:is\(\.tomato-progress-bar/m, "no bare global DockTomato selector may remain");
assert.doesNotMatch(source, /^\s*\.protyle-wysiwyg\.tomato-focus-mode\s*>\s*\[data-node-id\]/m, "no bare global Protyle focus-mode selector may remain");
assert.ok(source.includes(".tomato-focus-mode :is(.lc-checkin, .lc-checkin-tab-host, .lc-checkin-dock-host, .lc-checkin-dialog, .tomato-keep-opaque)"),
    "plugin own focus-mode keep-opaque rule must remain");

const compiled = sass.compile(basePath, {style: "expanded", quietDeps: true}).css;
const rules = [];
const rulePattern = /([^{}]+)\{([^{}]*)\}/g;
let match;
while ((match = rulePattern.exec(compiled))) rules.push({selector: match[1].trim(), body: match[2].trim()});
const ruleSelectors = rules.map((rule) => rule.selector.replace(/\/\*[\s\S]*?\*\//g, "").trim());

/* 编译后：任何命中第三方 tomato 元素的规则都必须以 .lc-checkin 祖先开头。 */
const leakedTomato = ruleSelectors.filter((selector) =>
    (selector.includes("tomato-progress-bar") || selector.includes("tomato-progress-indicator")
        || selector.includes("tomato-preview-bar") || selector.includes("tomato-preview-indicator")
        || selector.includes("tomato-timeline-bar"))
    && selector.includes(".breathing")
    && !selector.includes(".lc-checkin"));
assert.deepEqual(leakedTomato, [], `third-party tomato breathing selector leaked to host: ${leakedTomato.join(" | ")}`);

const leakedProtyle = ruleSelectors.filter((selector) =>
    (selector.includes(".protyle-wysiwyg.tomato-focus-mode") || selector.includes(".protyle-content.tomato-focus-mode"))
    && !/^\.lc-checkin\s+/.test(selector));
assert.deepEqual(leakedProtyle, [], `host editor focus-mode selector leaked: ${leakedProtyle.join(" | ")}`);

/* 本插件自己的防穿透规则仍在编译产物里（不能误删），且限定规则确实编译产出。 */
assert.ok(ruleSelectors.some((selector) => selector.includes(".tomato-focus-mode :is(.lc-checkin")), "plugin own focus-mode opacity rule must survive compile");
assert.ok(ruleSelectors.some((selector) => /^\.lc-checkin\s+:is\(\.tomato-progress-bar/.test(selector)), "scoped breathing rule must compile");
assert.ok(ruleSelectors.some((selector) => /^\.lc-checkin\s+\.protyle-wysiwyg\.tomato-focus-mode/.test(selector)), "scoped protyle rule must compile");

console.log("p1 style scope regression passed: tomato breathing / protyle focus-mode overrides are scoped under .lc-checkin.");
