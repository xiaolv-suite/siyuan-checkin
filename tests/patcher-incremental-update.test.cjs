const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const ts = require("typescript");

console.log("=== 1. S6 局部 Patch 增量更新与卡片 DOM 定向更新测试 (P2 S6) ===");

const root = path.join(__dirname, "..");
const srcDir = path.join(root, "src");
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "siyuan-patcher-test-"));
const compilerOptions = {target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS};

function transpileFile(srcRel) {
    const srcPath = path.join(srcDir, srcRel);
    const destPath = path.join(tempDir, srcRel.replace(/\.ts$/, ".js"));
    fs.mkdirSync(path.dirname(destPath), {recursive: true});
    const code = fs.readFileSync(srcPath, "utf8");
    const transpiled = ts.transpileModule(code, {compilerOptions}).outputText;
    fs.writeFileSync(destPath, transpiled);
    return destPath;
}

transpileFile("i18n.ts");
transpileFile("render/patcher/types.ts");
transpileFile("render/patcher/card-patcher.ts");
transpileFile("render/patcher/index.ts");

const {patchCardNode, patchItemInRoot, patchItemInRoots} = require(path.join(tempDir, "render/patcher/index.js"));

function createMockCard(itemId, complete = false, progress = 0) {
    const card = {
        nodeType: 1,
        isConnected: true,
        dataset: {itemId},
        classList: {
            classes: new Set(complete ? ["lc-checkin__item", "is-complete"] : ["lc-checkin__item"]),
            add(c) { this.classes.add(c); },
            remove(c) { this.classes.delete(c); },
            toggle(c, force) {
                if (force) this.classes.add(c);
                else this.classes.delete(c);
            },
            contains(c) { return this.classes.has(c); },
        },
        style: {
            properties: new Map(),
            setProperty(k, v) { this.properties.set(k, v); },
            getProperty(k) { return this.properties.get(k); },
        },
        progressBarSpan: { style: {} },
        strong: { textContent: String(progress) },
        small: {
            textContent: "",
            hidden: true,
            setAttribute(k) { if (k === "hidden") this.hidden = true; },
            removeAttribute(k) { if (k === "hidden") this.hidden = false; },
        },
        streakBadge: { textContent: "🔥 1", style: { display: "" } },
        recordBtn: { textContent: complete ? "取消" : "打卡" },
        toggleBtn: {
            ariaLabel: "",
            setAttribute(k, v) { if (k === "aria-label") this.ariaLabel = v; },
        },
        offsetWidth: 100,
        querySelector(sel) {
            if (sel === ".lc-checkin__item-progress > span") return this.progressBarSpan;
            if (sel === ".lc-checkin__item-value") {
                return {
                    querySelector: (s) => s === "strong" ? this.strong : s === "small" ? this.small : null,
                };
            }
            if (sel === ".lc-checkin__streak-badge") return this.streakBadge;
            if (sel === "[data-action='record']") return this.recordBtn;
            if (sel === "[data-action='toggle']") return this.toggleBtn;
            return null;
        },
    };
    return card;
}

// 1.1 patchCardNode 状态与数值定向更新
const card = createMockCard("item-1", false, 0);
assert.equal(card.classList.contains("is-complete"), false);

const patchSuccess = patchCardNode(card, {
    itemId: "item-1",
    complete: true,
    progress: 5,
    target: 5,
    unit: "次",
    percent: 100,
    currentStreak: 12,
    remainingValue: 0,
});

assert.equal(patchSuccess, true);
assert.equal(card.classList.contains("is-complete"), true, "卡片必须增量切换 is-complete 类名");
assert.equal(card.style.getProperty("--item-progress"), "100%", "CSS 变量 --item-progress 必须更新为 100%");
assert.equal(card.progressBarSpan.style.width, "100%", "进度条 inner span 宽度必须同步更新");
assert.equal(card.strong.textContent, "5", "数值文本 strong 必须就地更新");
assert.equal(card.streakBadge.textContent, "🔥 12", "连击数 Badge 必须更新");
assert.ok(card.classList.contains("lc-checkin__card--pulse"), "微动效 class 必须原地触发");

// 1.2 输入不失焦（DOM 节点稳定保持）
let focusedInput = { id: "input-amount", value: "3" };
const mockRoot = {
    isConnected: true,
    nodeType: 1,
    activeElement: focusedInput,
    card,
    querySelector(sel) {
        if (sel.includes("item-1")) return this.card;
        return null;
    },
};

const rootPatchSuccess = patchItemInRoot(mockRoot, "item-1", {
    itemId: "item-1",
    complete: true,
    progress: 8,
    target: 10,
    unit: "次",
    percent: 80,
    currentStreak: 13,
    remainingValue: 2,
});

assert.equal(rootPatchSuccess, true);
assert.equal(mockRoot.activeElement, focusedInput, "局部更新 Card DOM 绝不导致输入节点丢失或失焦");
assert.equal(card.strong.textContent, "8");

// 1.3 多 Root 批量 Patch 与回退机制
let fallbackInvoked = false;
const roots = [mockRoot];
const res = patchItemInRoots(roots, "item-1", {
    itemId: "item-1",
    complete: true,
    progress: 10,
    target: 10,
    unit: "次",
    percent: 100,
    currentStreak: 14,
}, () => { fallbackInvoked = true; });

assert.equal(res.patched, true);
assert.equal(res.rootsUpdated, 1);
assert.equal(fallbackInvoked, false, "目标卡片找到时不触发全量重绘降级");

// 缺失卡片时安全降级至 fallback
fallbackInvoked = false;
const resMissing = patchItemInRoots(roots, "non-existing-item", {
    itemId: "non-existing-item",
    complete: true,
    progress: 1,
    target: 1,
    unit: "次",
    percent: 100,
    currentStreak: 1,
}, () => { fallbackInvoked = true; });

assert.equal(resMissing.patched, false);
assert.equal(fallbackInvoked, true, "卡片不存在时（如过滤/排序变动），必须平滑降级调用全量重绘");

// 1.4 partial-root 负向对照：部分活跃 root 缺失卡片时，必须降级重绘以维护多表面一致性
fallbackInvoked = false;
const mockRootWithoutCard = {
    isConnected: true,
    nodeType: 1,
    querySelector() { return null; },
};
const partialRoots = [mockRoot, mockRootWithoutCard];
const resPartial = patchItemInRoots(partialRoots, "item-1", {
    itemId: "item-1",
    complete: true,
    progress: 10,
    target: 10,
    unit: "次",
    percent: 100,
    currentStreak: 14,
}, () => { fallbackInvoked = true; });

assert.equal(resPartial.patched, false, "多表面部分未命中时 patched 必须为 false");
assert.equal(resPartial.rootsUpdated, 1, "记录已命中的 root 数量");
assert.equal(fallbackInvoked, true, "多表面部分未命中时必须整体触发 fallback 全量重绘");

console.log("✓ patchCardNode / patchItemInRoot / patchItemInRoots 核心局部增量逻辑验证通过！");

console.log("=== 2. CheckinPlugin 生产链路 patchItemCard 真实接线断言 ===");

const indexSrc = fs.readFileSync(path.join(srcDir, "index.ts"), "utf8");

assert.match(indexSrc, /import\s*\{[\s\S]*?patchItemInRoots[\s\S]*?\}\s*from\s*["']\.\/render\/patcher["']/, "index.ts 必须真实导入 patchItemInRoots");
assert.match(indexSrc, /public patchItemCard\(itemId: string, patchData\?: CardPatchData\): boolean/, "CheckinPlugin 必须声明 public patchItemCard 接口");
assert.match(indexSrc, /const didPatch = this\.patchItemCard\(current\.id\);[\s\S]*?if \(!didPatch\) \{\s*this\.renderBackgroundUpdate\(\);\s*\}/, "recordEvent 必须优先局部 patch，未命中时平滑降级至 renderBackgroundUpdate");
assert.match(indexSrc, /crossedComplete[\s\S]*?(this\.pendingOnly\s*\|\|\s*this\.completedCollapsed)[\s\S]*?crossedStreakBadge/, "recordEvent 必须在 complete 跳变、pendingOnly/completedCollapsed 或 streak 跨 >1 时回退全量重绘");

// 2.1 数值型与精确录入区按钮语义保护（绝不篡改 [data-exact-entry] [data-action='record'] 为“取消”）
const exactEntryRecordBtn = {
    textContent: "记录",
    closest(sel) { return sel === "[data-exact-entry]" ? {} : null; },
};
const numericCard = createMockCard("water-num", false, 500);
numericCard.dataset.kind = "count";
numericCard.dataset.direction = "atLeast";
numericCard.recordBtn = exactEntryRecordBtn;
numericCard.querySelector = (sel) => {
    if (sel === ".lc-checkin__item-action > [data-action='record']") return null;
    if (sel === "[data-action='record']") return exactEntryRecordBtn;
    if (sel === ".lc-checkin__item-progress > span") return numericCard.progressBarSpan;
    if (sel === ".lc-checkin__item-value") return { querySelector: (s) => s === "strong" ? numericCard.strong : s === "small" ? numericCard.small : null };
    if (sel === ".lc-checkin__streak-badge") return numericCard.streakBadge;
    if (sel === "[data-action='toggle']") return numericCard.toggleBtn;
    return null;
};
assert.equal(patchCardNode(numericCard, {
    itemId: "water-num",
    complete: true,
    progress: 2000,
    target: 2000,
    unit: "ml",
    percent: 100,
    currentStreak: 3,
    remainingValue: 0,
}), true);
assert.equal(exactEntryRecordBtn.textContent, "记录", "数值型习惯达标后精确录入区「记录」按钮文案绝不可被篡改为「取消」");

// 2.2 限制型二值习惯 (atMost) 不应被改为“取消”
const atMostCard = createMockCard("limit-bin", false, 0);
atMostCard.dataset.kind = "binary";
atMostCard.dataset.direction = "atMost";
atMostCard.recordBtn = { textContent: "记一次破戒", closest() { return null; } };
assert.equal(patchCardNode(atMostCard, {
    itemId: "limit-bin",
    complete: false,
    progress: 1,
    target: 1,
    unit: "次",
    percent: 100,
    currentStreak: 0,
    remainingValue: 0,
}), true);
assert.equal(atMostCard.recordBtn.textContent, "记一次破戒", "atMost 二值习惯按钮不应被改写为打卡/取消");

console.log("✓ CheckinPlugin 生产链路局部 Patch 接线验证全部通过！");

try {
    fs.rmSync(tempDir, {recursive: true, force: true});
} catch { /* ignore */ }

console.log("🎉 S6 局部 Patch 增量更新测试全部全绿！");
