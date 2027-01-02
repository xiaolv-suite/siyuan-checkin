"use strict";
/**
 * 小驴打卡 CSS 产物等价瘦身（webpack production 构建后处理）。
 *
 * 目标：不改 SCSS 源码、不改任何视觉/布局语义，只压缩 dist/*.css 中确定冗余的字节。
 * T-W3-01 起已退役高频 `--lc-checkin-*` 短别名（原 `--lqNN`）方案：
 * 源 SCSS 已按组件拆层且模块 CSS 进入对应懒分包，主样式表远低于 740 KiB 预算帽；
 * 保留的均为等价变换（不改变选择器特异性、声明先后关系或变量解析结果）：
 *
 * 1. 同规则内被后续同名声明完全覆盖的重复属性（自回退/重复声明）移除。
 * 2. 同一 at-rule 上下文内、相同选择器 token + 同名属性被后续规则完全覆盖的声明移除
 *    （同重要性或更高重要性才移除，!important 胜出方向按 CSS 层叠保持）。
 * 3. 相邻且声明体完全相同的规则合并选择器（同父容器，顺序不变）。
 * 4. 相邻且条件完全相同的 @media/@container/@supports 块合并（子节点顺序不变）。
 * 5. 自定义属性值内的颜色/逗号空白等价压缩（仅限不含引号/url 的值）。
 * 6. 声明冒号后的空白与值内逗号后的空白等价压缩（字符串/转义/url 原样保留）。
 */
const postcss = require("postcss");

function compactDeclarationWhitespace(root) {
    root.walkDecls((decl) => {
        if (typeof decl.raws.between === "string" && decl.raws.between.startsWith(":") && decl.raws.between.length > 1) {
            // 自定义属性 / 回退值的前导空白不参与语义；空值保留原写法。
            if (decl.value.length > 0) decl.raws.between = ":";
        }
        if (!decl.value || decl.value.includes("\\") || /url\(/i.test(decl.value)) return;
        let out = "";
        let quote = null;
        for (let index = 0; index < decl.value.length; index++) {
            const ch = decl.value[index];
            if (quote) {
                out += ch;
                if (ch === quote && decl.value[index - 1] !== "\\") quote = null;
                continue;
            }
            if (ch === '"' || ch === "'") {
                quote = ch;
                out += ch;
                continue;
            }
            if (ch === ",") {
                out += ",";
                while (decl.value[index + 1] === " ") index++;
                continue;
            }
            out += ch;
        }
        decl.value = out;
    });
}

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
    const stats = {
        inputBytes: Buffer.byteLength(css, "utf8"),
        mergedRules: 0,
        mergedAtRules: 0,
    };

    root.walkDecls((decl) => {
        if (decl.prop.startsWith("--")) decl.value = minifyCustomPropertyValue(decl.value);
    });
    compactDeclarationWhitespace(root);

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
        console.log(`[css-slim] ${stats.inputBytes} -> ${stats.outputBytes} B (-${stats.inputBytes - stats.outputBytes} B, mergedRules=${stats.mergedRules}, mergedAtRules=${stats.mergedAtRules})`);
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
