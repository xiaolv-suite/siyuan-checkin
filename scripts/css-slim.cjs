"use strict";
/**
 * 小驴打卡 CSS 产物等价瘦身（webpack production 构建后处理）。
 *
 * 目标：不改 SCSS 源码、不改预算 JSON、不改任何视觉/布局语义，只压缩 dist/index.css 的
 * 冗余字节，为 CSS 硬预算（840 KiB）腾出缓冲。所有步骤均为等价变换：
 *
 * 1. 高频 `--lc-checkin-*` 自定义属性生成短别名（`--lqNN`）：
 *    在每个原变量定义之后同规则写入 `--lqNN: var(--lc-checkin-xxx)`，并把「普通声明」
 *    里的 `var(--lc-checkin-xxx)` 引用替换为 `var(--lqNN)`。别名始终引用原变量，
 *    所以主题/调色板（暗色/多色板）级联优先级、运行时 inline style、avatar-editor
 *    复制原变量后重新解析都保持同一结果；宿主外层（syncHostThemeTokens）会同步复制
 *    `--lq*` 别名；动态写入的 `--lc-checkin-host-message-offset` /
 *    `--lc-checkin-review-header-bottom` 以及 lv-ui 覆盖的 10 个变量不参与别名。
 * 2. 同规则内被后续同名声明完全覆盖的重复属性（自回退/重复声明）移除。
 * 3. 同一 at-rule 上下文内、相同选择器 token + 同名属性被后续规则完全覆盖的声明移除
 *    （同重要性或更高重要性才移除，!important 胜出方向按 CSS 层叠保持）。
 * 4. 相邻且声明体完全相同的规则合并选择器（同父容器，顺序不变）。
 * 5. 相邻且条件完全相同的 @media/@container/@supports 块合并（子节点顺序不变）。
 * 6. 自定义属性值内的颜色/逗号空白等价压缩（仅限不含引号/url 的值）。
 *
 * 任何步骤都不改变选择器特异性、声明先后关系或变量解析结果。
 */
const postcss = require("postcss");

const ALIAS_PREFIX = "--lq";
const ALIAS_RE = /^--lq[0-9a-z]+$/;
const ALIAS_LENGTH = 6; // --lq00

/* lv-ui 根（[data-lv-ui]）会以 !important 覆写这些变量，宿主同名的别名复制会与之
   产生无关冲突，保持原名；两个由 JS 动态写在内联 style 的测量变量同样保持原名。 */
const NO_ALIAS_VARS = new Set([
    "--lc-checkin-accent",
    "--lc-checkin-accent-strong",
    "--lc-checkin-accent-text",
    "--lc-checkin-accent-soft",
    "--lc-checkin-bg",
    "--lc-checkin-canvas",
    "--lc-checkin-surface",
    "--lc-checkin-border",
    "--lc-checkin-text",
    "--lc-checkin-muted",
    "--lc-checkin-host-message-offset",
    "--lc-checkin-review-header-bottom",
]);

function splitTopLevelCommas(selector) {
    const out = [];
    let current = "";
    let depth = 0;
    for (const ch of selector) {
        if (ch === "(" || ch === "[") depth++;
        else if (ch === ")" || ch === "]") depth--;
        if (ch === "," && depth === 0) {
            out.push(current.trim());
            current = "";
        } else {
            current += ch;
        }
    }
    if (current.trim()) out.push(current.trim());
    return out;
}

function contextKey(node) {
    const parts = [];
    for (let parent = node.parent; parent && parent.type !== "root"; parent = parent.parent) {
        if (parent.type === "atrule") parts.unshift("@" + parent.name + " " + parent.params);
    }
    return parts.join("|");
}

function rewriteVarReferences(value, aliasMap) {
    if (!value.includes("var(")) return value;
    let out = "";
    let index = 0;
    while (index < value.length) {
        if (value.startsWith("var(", index)) {
            let end = index + 4;
            let depth = 1;
            while (end < value.length && depth > 0) {
                if (value[end] === "(") depth++;
                else if (value[end] === ")") depth--;
                end++;
            }
            const inner = value.slice(index + 4, end - 1);
            const match = inner.match(/^\s*(--[a-z0-9-]+)\s*(?:,([\s\S]*))?$/);
            if (match && aliasMap.has(match[1])) {
                const fallback = match[2] !== undefined ? rewriteVarReferences(match[2], aliasMap) : undefined;
                out += "var(" + aliasMap.get(match[1]) + (fallback !== undefined ? "," + fallback : "") + ")";
            } else {
                out += "var(" + inner + ")";
            }
            index = end;
        } else {
            out += value[index];
            index++;
        }
    }
    return out;
}

function minifyCustomPropertyValue(value) {
    // 只处理确定不含字符串/转义/url 的 token 序列，避免误改 content 等字面量。
    if (/["'\\]|url\(/i.test(value)) return value;
    let out = value;
    out = out.replace(/rgba?\(\s*([^()]*?)\s*\)/g, (whole, inner) => `${whole.slice(0, whole.indexOf("("))}(${inner.split(/\s*,\s*/).join(",")})`);
    out = out.replace(/,\s+/g, ",");
    out = out.replace(/#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b/g, (whole, hex) => {
        const lower = hex.toLowerCase();
        if (lower.length === 6 && lower[0] === lower[1] && lower[2] === lower[3] && lower[4] === lower[5]) {
            return "#" + lower[0] + lower[2] + lower[4];
        }
        return "#" + lower;
    });
    out = out.replace(/\b0+\.(\d)/g, ".$1");
    return out;
}

function declarationSignature(rule) {
    const parts = [];
    for (const node of rule.nodes) {
        if (node.type !== "decl") return null;
        parts.push(`${node.prop}:${node.value}${node.important ? "!important" : ""}`);
    }
    return parts.join(";");
}

function buildAliasMap(root) {
    const defs = new Map();
    const uses = new Map();
    root.walkDecls((decl) => {
        if (decl.prop.startsWith(ALIAS_PREFIX)) {
            throw new Error(`[css-slim] reserved custom property prefix collision: ${decl.prop}`);
        }
        if (decl.prop.startsWith("--")) {
            defs.set(decl.prop, (defs.get(decl.prop) || 0) + 1);
            return;
        }
        for (const match of decl.value.matchAll(/var\(\s*(--[a-z0-9-]+)/g)) {
            uses.set(match[1], (uses.get(match[1]) || 0) + 1);
        }
    });
    const candidates = [];
    for (const [name, useCount] of uses) {
        if (!name.startsWith("--lc-checkin-") || NO_ALIAS_VARS.has(name)) continue;
        const definitionCount = defs.get(name) || 0;
        if (definitionCount === 0) continue;
        const net = useCount * (name.length - ALIAS_LENGTH) - definitionCount * (ALIAS_LENGTH + 1 + 4 + name.length + 2);
        if (net > 0) candidates.push({name, net});
    }
    candidates.sort((left, right) => right.net - left.net || left.name.localeCompare(right.name));
    if (candidates.length > 36 * 36) throw new Error("[css-slim] alias space exhausted");
    const aliasMap = new Map();
    candidates.forEach((candidate, index) => {
        const suffix = index.toString(36).padStart(2, "0");
        aliasMap.set(candidate.name, `${ALIAS_PREFIX}${suffix}`);
    });
    return aliasMap;
}

function removeDuplicateDeclarations(root) {
    root.walkRules((rule) => {
        if (rule.parent && rule.parent.type === "atrule" && /keyframes/.test(rule.parent.name)) return;
        const lastByProperty = new Map();
        rule.each((node) => {
            if (node.type === "decl") lastByProperty.set(node.prop, node);
        });
        rule.each((node) => {
            if (node.type !== "decl") return;
            const last = lastByProperty.get(node.prop);
            if (last && last !== node && (last.important || !node.important)) node.remove();
        });
    });
}

function removeShadowedDeclarations(root) {
    const entries = [];
    root.walkRules((rule) => {
        if (rule.parent && rule.parent.type === "atrule" && /keyframes/.test(rule.parent.name)) return;
        const selectors = splitTopLevelCommas(rule.selector);
        const decls = [];
        rule.each((node) => {
            if (node.type === "decl") decls.push(node);
        });
        if (!decls.length) return;
        entries.push({rule, ctx: contextKey(rule), selectors, decls, index: entries.length});
    });
    const last = new Map();
    for (const entry of entries) {
        for (const selector of entry.selectors) {
            for (const decl of entry.decls) {
                if (decl.prop.startsWith("--")) continue;
                last.set(`${entry.ctx}||${selector}||${decl.prop}`, {index: entry.index, important: Boolean(decl.important)});
            }
        }
    }
    for (const entry of entries) {
        for (const decl of entry.decls) {
            if (decl.prop.startsWith("--")) continue;
            const important = Boolean(decl.important);
            const shadowed = entry.selectors.length > 0 && entry.selectors.every((selector) => {
                const later = last.get(`${entry.ctx}||${selector}||${decl.prop}`);
                return Boolean(later) && later.index > entry.index && (later.important || !important);
            });
            if (shadowed) decl.remove();
        }
        if (!entry.rule.nodes.length) entry.rule.remove();
    }
}

function mergeAdjacentAtRules(container, stats) {
    const nodes = (container.nodes || []).slice();
    let previousAtRule = null;
    for (const node of nodes) {
        if (node.parent !== container) continue;
        if (node.type === "atrule" && node.nodes && (node.name === "media" || node.name === "container" || node.name === "supports")) {
            if (previousAtRule && previousAtRule.parent === container && previousAtRule.name === node.name && previousAtRule.params === node.params) {
                for (const child of node.nodes.slice()) previousAtRule.append(child.clone());
                node.remove();
                stats.mergedAtRules++;
            } else {
                previousAtRule = node;
            }
        } else {
            previousAtRule = null;
        }
    }
    for (const child of (container.nodes || []).slice()) {
        if (child.nodes && !(child.type === "atrule" && /keyframes/.test(child.name))) mergeAdjacentAtRules(child, stats);
    }
}

function mergeAdjacentIdenticalRules(container, stats) {
    const nodes = (container.nodes || []).slice();
    for (let index = 0; index + 1 < nodes.length; index++) {
        const first = nodes[index];
        if (!first || first.parent !== container || first.type !== "rule") continue;
        const signature = declarationSignature(first);
        if (signature === null) continue;
        for (let next = index + 1; next < nodes.length; next++) {
            const second = nodes[next];
            if (!second || second.parent !== container || second.type !== "rule") break;
            if (declarationSignature(second) !== signature) break;
            if (second.selector === first.selector) {
                second.remove();
            } else {
                first.selector = `${first.selector},${second.selector}`;
                second.remove();
            }
            nodes[next] = null;
            stats.mergedRules++;
        }
    }
    for (const child of (container.nodes || []).slice()) {
        if (child.nodes && !(child.type === "atrule" && /keyframes/.test(child.name))) mergeAdjacentIdenticalRules(child, stats);
    }
}

function slimCss(css) {
    const root = postcss.parse(css);
    const aliasMap = buildAliasMap(root);
    const stats = {
        inputBytes: Buffer.byteLength(css, "utf8"),
        aliases: aliasMap.size,
        mergedRules: 0,
        mergedAtRules: 0,
    };

    root.walkDecls((decl) => {
        if (decl.prop.startsWith("--")) {
            if (!ALIAS_RE.test(decl.prop)) decl.value = minifyCustomPropertyValue(decl.value);
            return;
        }
        decl.value = rewriteVarReferences(decl.value, aliasMap);
    });

    root.walkDecls((decl) => {
        const alias = aliasMap.get(decl.prop);
        if (!alias) return;
        const parent = decl.parent;
        if (parent.nodes.some((node) => node.type === "decl" && node.prop === alias)) return;
        parent.insertAfter(decl, postcss.decl({prop: alias, value: `var(${decl.prop})`}));
    });

    removeDuplicateDeclarations(root);
    removeShadowedDeclarations(root);
    mergeAdjacentAtRules(root, stats);
    mergeAdjacentIdenticalRules(root, stats);

    const output = root.toString();
    stats.outputBytes = Buffer.byteLength(output, "utf8");
    if (stats.outputBytes > stats.inputBytes) {
        throw new Error(`[css-slim] output grew: ${stats.inputBytes} -> ${stats.outputBytes}`);
    }
    if (process.env.CSS_SLIM_REPORT === "1") {
        console.log(`[css-slim] ${stats.inputBytes} -> ${stats.outputBytes} B (-${stats.inputBytes - stats.outputBytes} B, aliases=${stats.aliases}, mergedRules=${stats.mergedRules}, mergedAtRules=${stats.mergedAtRules})`);
    }
    return output;
}

module.exports = {slimCss};

if (require.main === module) {
    const fs = require("node:fs");
    const file = process.argv[2];
    if (!file) {
        console.error("usage: node scripts/css-slim.cjs <css-file>");
        process.exit(2);
    }
    const next = slimCss(fs.readFileSync(file, "utf8"));
    fs.writeFileSync(file, next, "utf8");
    console.log(`[css-slim] wrote ${file} (${Buffer.byteLength(next, "utf8")} bytes)`);
}
