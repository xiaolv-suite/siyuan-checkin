const assert = require("node:assert/strict");
const { readComponentsScss } = require("./helpers/read-components-scss.cjs");
const fs = require("node:fs");
const path = require("node:path");
const {assertEffectiveStyle} = require("./helpers/css-cascade.cjs");

const styles = fs.readFileSync(path.join(__dirname, "..", "src", "index.scss"), "utf8");
const liveStyles = readComponentsScss();
const tokens = fs.readFileSync(path.join(__dirname, "..", "src", "ui", "tokens.scss"), "utf8");
const source = fs.readFileSync(path.join(__dirname, "..", "src", "index.ts"), "utf8");
const reviewSource = fs.readFileSync(path.join(__dirname, "..", "src", "render", "review.ts"), "utf8");
const archivedSource = fs.readFileSync(path.join(__dirname, "..", "src", "render", "archived.ts"), "utf8");
const i18n = fs.readFileSync(path.join(__dirname, "..", "src", "i18n.ts"), "utf8");
assert.ok(!styles.includes("2.0 visual foundation"), "visual foundation must not return to legacy index.scss");
assert.match(liveStyles, /Semantic state tokens[\s\S]*data-status="missed"[\s\S]*data-status="partial"/,
    "semantic completion states belong to the live component layer");
assert.ok(!styles.includes("lc-checkin-dialog__resize-handle"), "dialog frame controls must not return to legacy index.scss");
assert.match(tokens, /--lc-checkin-control-height:\s*36px/);
assert.match(tokens, /--lc-checkin-muted-surface:/);
assert.match(tokens, /--lc-checkin-shadow:/);
assertEffectiveStyle(".lc-checkin__organize", {background: /transparent|--lc-checkin-/});
assert.doesNotMatch(liveStyles, /\.lc-template-(?:manager|card|form)\b/,
    "retired template prototype layout cannot return to the component layer");
assert.match(liveStyles, /\.lc-checkin\[data-reduced-motion="true"\]:is\([^)]*\.lc-checkin--today[\s\S]*scroll-behavior:\s*auto/,
    "reduced motion must disable Today scrolling from the root data attribute");
assert.match(liveStyles, /\.lc-checkin\[data-reduced-motion="true"\][\s\S]*transition:\s*none !important[\s\S]*transform:\s*none !important/,
    "reduced motion must disable root transitions and transforms");
assert.doesNotMatch(liveStyles, /\[data-reduced-motion="true"\]\s+\.lc-checkin--today/,
    "reduced-motion selectors must not assume the data attribute lives on an ancestor");
assert.match(liveStyles, /\.b3-dialog__container\.lc-checkin-dialog--mobile\.lc-checkin-reduced-motion[\s\S]*backdrop-filter:\s*none/,
    "mobile dialog backdrop must honor the root reduced-motion state");
assert.match(liveStyles, /\.lc-checkin-dialog-host--mobile, \.lc-checkin-tab-host\)\[data-reduced-motion="true"\][\s\S]*\.lc-checkin__mobile-nav[\s\S]*transition:\s*none !important/,
    "sibling mobile navigation must honor the owning root reduced-motion state");
assert.match(source, /surface\.dataset\.reducedMotion = String\(this\.reducedMotion\);[\s\S]*root\.dataset\.reducedMotion = String\(this\.reducedMotion\);/,
    "owning host root must mirror reduced-motion for sibling navigation controls");
assertEffectiveStyle(".lc-checkin__occasion-chip.is-complete", {
    opacity: "1",
    color: "var(--lc-checkin-muted)",
    background: "var(--lc-checkin-muted-surface)",
}, "completed occasion chips keep subdued semantics without reducing text contrast");
assertEffectiveStyle(".lc-checkin__reminder-row.is-completed", {opacity: "1"},
    "completed reminders keep explicit text colors at full opacity");
assertEffectiveStyle(".lc-checkin__reminder-row.is-skipped", {opacity: "1"},
    "skipped reminders keep explicit text colors at full opacity");
assert.match(source, /computeLongestStreaks\(this\.store, currentCalendarDate\(\)\)\.get\(item\.id\)/,
    "insights all-time longest must use the model single implementation (T-1295)");
assert.match(source, /insights\.longestEver/, "insights must label the all-time longest stat");
assertEffectiveStyle(".lc-checkin__template", {"min-height": /58px|64px/},
    "live editor template controls retain a component-level touch baseline");
assertEffectiveStyle(".lc-checkin--editor .lc-checkin__form-scroll", {display: "grid", "grid-template-columns": /minmax\(0, 1fr\)/},
    "editor config area must stay single-column at every width");
assertEffectiveStyle(".lc-checkin--today .lc-checkin__item-name", {overflow: "hidden", "text-overflow": "ellipsis"},
    "long item names must truncate instead of widening cards");
assertEffectiveStyle(".lc-checkin--today .lc-checkin__item", {"grid-template-columns": /minmax\(0, 1fr\)/},
    "narrow containers must use the width-safe compact card grid", "lc5 (max-width: 719px)");
assert.match(liveStyles, /backdrop-filter:\s*blur\(12px\)|backdrop-filter:\s*blur\(14px\)/);
assert.match(reviewSource, /lc-checkin__summary-stats/, "overview retains its themed summary strip");
assert.match(reviewSource, /data-review-workspace-panel/, "review themes apply inside the active workspace");
assert.match(archivedSource, /lc-checkin--archived[\s\S]*t\("archived\.eyebrow"\)/);
assert.match(i18n, /"archived\.eyebrow": "暂不参与今日计划"/);
assert.ok(reviewSource.includes('t("review.eyebrow")'), "review eyebrow uses the i18n dictionary");
assert.match(source, /surface\.dataset\.appearance = this\.resolvedAppearance\(\)/);
assert.match(source, /surface\.dataset\.appearance = this\.resolvedAppearance\(\)/);
assert.match(source, /surface\.dataset\.reducedMotion = String\(this\.reducedMotion\)/);
const settingsSource = fs.readFileSync(path.join(__dirname, "..", "src", "render", "settings.ts"), "utf8");
assert.match(settingsSource, /lc-checkin__settings-nav/);
assert.match(source, /openConfirmDialog\([\s\S]*?t\("msg\.prefsResetConfirm"\)/);
assert.match(i18n, /"msg\.prefsResetConfirm": "恢复全部显示偏好？.*打卡数据、来源绑定、Key、复盘草稿、保存视图与报告输出设置保留。"/);
assert.match(liveStyles, /\.lc-checkin\[data-reduced-motion="true"\]:is\([^)]*\.lc-checkin--history/);
assert.match(fs.readFileSync(path.join(__dirname, "..", "src", "ui", "tokens.scss"), "utf8"), /--lc-checkin-success:/);
assert.match(fs.readFileSync(path.join(__dirname, "..", "src", "ui", "tokens.scss"), "utf8"), /--lc-checkin-danger:/);
/* radius-lg 的真实生效声明在 tokens.scss（20px）；index.scss 里曾有一份死块里的 16px 从未生效 */
assert.match(fs.readFileSync(path.join(__dirname, "..", "src", "ui", "tokens.scss"), "utf8"), /--lc-checkin-radius-lg:\s*20px/, "v5 tokens define the large radius");
assert.ok(!source.includes("cycleDensity"), "density cycler must be removed");

/* Primary quick-record/record/save buttons share these foreground/fill tokens.
   Resolve the appearance + palette cascade, not isolated palette blocks:
   dark palettes once inherited dark text over the light palette's dark fill. */
const tokenBlock = (selector) => {
    const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const match = tokens.match(new RegExp(`${escaped}\\s*\\{([^}]*)\\}`));
    assert.ok(match, `missing token selector: ${selector}`);
    return Object.fromEntries([...match[1].matchAll(/(--lc-checkin-[\w-]+):\s*([^;]+);/g)]
        .map((entry) => [entry[1], entry[2].trim()]));
};
const luminance = (hex) => {
    assert.match(hex, /^#[0-9a-f]{6}$/i, "primary contrast guard expects explicit six-digit color tokens");
    return hex.slice(1).match(/../g).map((part) => parseInt(part, 16) / 255)
        .map((value) => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4)
        .reduce((sum, value, index) => sum + value * [0.2126, 0.7152, 0.0722][index], 0);
};
const contrastRatio = (foreground, background) => {
    const a = luminance(foreground), b = luminance(background);
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
};
const mixHex = (foreground, background, weight) => {
    const fg = foreground.slice(1).match(/../g).map((part) => parseInt(part, 16));
    const bg = background.slice(1).match(/../g).map((part) => parseInt(part, 16));
    return "#" + fg.map((value, index) => Math.round(value * weight + bg[index] * (1 - weight)).toString(16).padStart(2, "0")).join("");
};
const resolveThemeTokens = (appearance, palette) => {
    const resolved = {...tokenBlock(".lc-checkin"), ...tokenBlock(`.lc-checkin[data-appearance="${appearance}"]`)};
    if (palette !== "lavender") {
        Object.assign(resolved, tokenBlock(`.lc-checkin[data-palette="${palette}"]`));
        if (appearance === "dark") Object.assign(resolved, tokenBlock(`.lc-checkin[data-appearance="dark"][data-palette="${palette}"]`));
    }
    return resolved;
};
const paletteList = ["lavender", "ocean", "forest", "sunset"];
for (const appearance of ["light", "dark"]) {
    const resolvedMatrix = {};
    for (const palette of paletteList) {
        const resolved = resolvedMatrix[palette] = resolveThemeTokens(appearance, palette);
        const paletteBlock = palette === "lavender"
            ? (appearance === "light" ? tokenBlock(".lc-checkin") : tokenBlock(`.lc-checkin[data-appearance="dark"]`))
            : (appearance === "light" ? tokenBlock(`.lc-checkin[data-palette="${palette}"]`) : tokenBlock(`.lc-checkin[data-appearance="dark"][data-palette="${palette}"]`));
        for (const key of ["--lc-checkin-bg", "--lc-checkin-accent", "--lc-checkin-accent-text"]) {
            assert.equal(resolved[key], paletteBlock[key], `${appearance}/${palette} ${key} must come from its actual cascade block (${paletteBlock[key]}), resolved ${resolved[key]}`);
        }
        const foreground = resolved["--lc-checkin-accent-contrast"];
        const background = resolved["--lc-checkin-accent-fill"];
        assert.ok(contrastRatio(foreground, background) >= 4.5, `${appearance}/${palette} primary button contrast ${contrastRatio(foreground, background).toFixed(2)}:1 (${foreground} on ${background}) must be >=4.5:1`);

        const canvas = resolved["--lc-checkin-bg"];
        const surface = resolved["--lc-checkin-surface"];
        const accentText = resolved["--lc-checkin-accent-text"];
        for (const [label, bg] of [["canvas", canvas], ["surface", surface]]) {
            const ratio = contrastRatio(accentText, bg);
            assert.ok(ratio >= 4.5, `${appearance}/${palette} accent text ${accentText} on ${label} ${bg} = ${ratio.toFixed(2)}:1 must be >=4.5:1`);
        }
        const successText = resolved["--lc-checkin-success-text"];
        const completeBg = mixHex(resolved["--lc-checkin-success"], surface, appearance === "light" ? 0.08 : 0.14);
        for (const [label, bg] of [["canvas", canvas], ["surface", surface], ["complete item", completeBg]]) {
            const ratio = contrastRatio(successText, bg);
            assert.ok(ratio >= 4.5, `${appearance}/${palette} success text ${successText} on ${label} ${bg} = ${ratio.toFixed(2)}:1 must be >=4.5:1`);
        }
        const dangerText = resolved["--lc-checkin-danger-text"];
        for (const [label, bg] of [["canvas", canvas], ["surface", surface], ["danger soft", resolved["--lc-checkin-danger-soft"]]]) {
            const ratio = contrastRatio(dangerText, bg);
            assert.ok(ratio >= 4.5, `${appearance}/${palette} danger text ${dangerText} on ${label} ${bg} = ${ratio.toFixed(2)}:1 must be >=4.5:1`);
        }
    }
    for (const key of ["--lc-checkin-bg", "--lc-checkin-accent", "--lc-checkin-accent-text"]) {
        const values = paletteList.map((palette) => resolvedMatrix[palette][key]);
        assert.equal(new Set(values).size, paletteList.length, `${appearance} palette matrix must resolve 4 distinct ${key} values, got ${values.join(", ")}`);
    }
}

/* WCAG WP2：普通文本必须使用 *-text 变体（主 token 保留给填充/边框/图标），锁定选择器不回归 */
const baseScss = fs.readFileSync(path.join(__dirname, "..", "src", "ui", "components", "_base.scss"), "utf8");
const reviewScss = fs.readFileSync(path.join(__dirname, "..", "src", "ui", "components", "_review.scss"), "utf8");
const todayScss = fs.readFileSync(path.join(__dirname, "..", "src", "ui", "components", "_today.scss"), "utf8");
const archivedScss = fs.readFileSync(path.join(__dirname, "..", "src", "ui", "components", "_archived.scss"), "utf8");
const polishScss = fs.readFileSync(path.join(__dirname, "..", "src", "ui", "polish.scss"), "utf8");
assert.match(baseScss, /\.lc-checkin__rule-timeline-head em \{[^}]*color:\s*var\(--lc-checkin-accent-text\)/, "rule timeline header must use accent text token");
assert.match(reviewScss, /\.lc-checkin__history-holding strong \{[^}]*color:\s*var\(--lc-checkin-accent-text\)/, "history holding strong must use accent text token");
assert.match(archivedScss, /\.lc-checkin__history-filter-disclosure > summary:hover \{[^}]*color:\s*var\(--lc-checkin-accent-text\)/, "disclosure hover text must use accent text token");
assert.match(baseScss, /\.lc-checkin__renderblock-today-done \{[^}]*color:\s*var\(--lc-checkin-success-text\)/, "renderblock done text must use success text token");
assert.match(baseScss, /&\[data-record-error\] \{ border-color: var\(--lc-checkin-danger\); color: var\(--lc-checkin-danger-text\); \}/, "renderblock error text must use danger text token while border keeps danger");
assert.match(todayScss, /\.lc-checkin--today \.lc-checkin__item\.is-complete \.lc-checkin__item-meta \{ color: var\(--lc-checkin-success-text\); \}/, "complete item meta must use success text token");
assert.match(polishScss, /\.lc-checkin__field-error \{[^}]*color:\s*var\(--lc-checkin-danger-text\)/, "field error text must use danger text token");
assert.doesNotMatch(baseScss, /\.lc-checkin__rule-timeline-head em \{[^}]*color:\s*var\(--lc-checkin-accent\)(?:\s|;)/, "rule timeline header must not use accent fill token as text");
assert.doesNotMatch(todayScss, /\.lc-checkin__item\.is-complete \.lc-checkin__item-meta \{ color: color-mix\(in srgb, var\(--lc-checkin-success\)/, "complete item meta must not use success fill token as text");
console.log("Modern responsive UI theme checks passed.");
