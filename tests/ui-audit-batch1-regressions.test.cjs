/* UI 专项审计（Batch 1）小驴打卡 P0/P1 回归门禁测试：
 * 1. 今日活动流与 AI 草稿隐私提示防挤压横向排版 + .lc-checkin__text-button 清除全局 15px 顶距错位
 * 2. .lc-checkin__small-button 卡片外桌面常显 & 非圆形锁死（仅卡片/分组/纯图标按钮保留悬停显隐或 28×28 圆）
 * 3. .lc-checkin__danger-button 完整危险态按钮样式（常规/hover/active/focus-visible/深浅主题对比令牌）
 * 4. 移动端微反思弹窗（及 Review 次级弹窗）渲染 44×44 .lc-checkin__mobile-modal-close 并绑定关闭事件
 * 5. P1：设置页 <=600px <p> 不再静默截断、生态活动流 .lc-checkin__lifelog-row div justify-items: start
 */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const ts = require("typescript");
const sass = require("sass");

const root = path.join(__dirname, "..");
const read = (...segments) => fs.readFileSync(path.join(root, ...segments), "utf8");

function transpileFile(relPath) {
    return ts.transpileModule(read(relPath), {
        compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS },
        fileName: relPath,
    }).outputText;
}

// 1. 编译完整样式表（tokens + components + polish）验证生效规则
const tokensCss = sass.compile(path.join(root, "src", "ui", "tokens.scss")).css;
const polishCss = sass.compileString(require("./helpers/read-polish-scss.cjs")()).css;
const baseScss = read("src", "ui", "components", "_base.scss");
const settingsScss = read("src", "ui", "components", "_settings.scss");
const todayScss = read("src", "ui", "components", "_today.scss");
const navTs = read("src", "render", "bind-page-navigation.ts");
const noticeTs = read("src", "render", "notice.ts");

// P0-1: 隐私提示防挤压全宽横排 + text-button 取消全局 15px 顶距
assert.match(
    baseScss,
    /\.lc-checkin__today-lifelog-content\s*\{[^}]*display:\s*flex;[^}]*flex-direction:\s*column;[^}]*width:\s*100%;[^}]*min-width:\s*0;/s,
    "today-lifelog-content 必须采用全宽纵向 flex 且允许收缩"
);
assert.match(
    polishCss,
    /\.lc-checkin\s+\.lc-checkin__ai-privacy-note[\s\S]*?display:\s*block;[\s\S]*?width:\s*100%;[\s\S]*?max-width:\s*100%;[\s\S]*?flex:\s*1 0 100%;[\s\S]*?min-width:\s*0;[\s\S]*?white-space:\s*normal;[\s\S]*?writing-mode:\s*horizontal-tb;/,
    "polish.scss 编译结果必须将 .lc-checkin__ai-privacy-note 锁定为全宽横排并覆盖 72ch 限制"
);
assert.match(
    polishCss,
    /\.lc-checkin__ai-draft-footer\s*\{[^}]*flex-wrap:\s*wrap;[^}]*width:\s*100%;/,
    ".lc-checkin__ai-draft-footer 必须允许换行并撑满宽度"
);
assert.doesNotMatch(
    baseScss,
    /\.lc-checkin__text-button\s*\{\s*margin-top:\s*15px;/,
    "_base.scss 不得全局给 .lc-checkin__text-button 施加 margin-top: 15px"
);
assert.match(
    baseScss,
    /\.lc-checkin__today-lifelog-actions[\s\S]*?\.lc-checkin__text-button\s*\{\s*margin-top:\s*0;\s*\}/,
    "今日活动流操作栏必须重置 .lc-checkin__text-button 的 margin-top"
);
assert.match(
    polishCss,
    /\.lc-checkin__today-lifelog-actions[\s\S]*?\.lc-checkin__text-button\s*\{\s*margin:\s*0;/,
    "polish.scss 必须将 .lc-checkin__today-lifelog-actions 内 text-button 纳入 margin: 0 对齐组"
);

// P0-2: .lc-checkin__small-button 桌面非隐身且不被全局锁成 28×28 圆
const distCss = read("dist", "index.css");
const componentsCss = sass.compile(path.join(root, "src", "ui", "components.scss")).css;
assert.match(
    baseScss,
    /\.lc-checkin__small-button\s*\{[\s\S]*?opacity:\s*1;[\s\S]*?\}\s*\.lc-checkin__item\s+\.lc-checkin__small-button\s*\{\s*opacity:\s*0;\s*\}\s*\.lc-checkin__item:hover\s+\.lc-checkin__small-button,\s*\.lc-checkin__item:focus-within\s+\.lc-checkin__small-button\s*\{\s*opacity:\s*1;\s*\}/,
    "桌面小按钮悬停隐藏规则必须严格收窄至 .lc-checkin__item 内部且使用顶层悬停/聚焦恢复选择器"
);
assert.ok(
    componentsCss.includes(".lc-checkin__item:hover .lc-checkin__small-button"),
    "components.scss 编译产物必须包含 .lc-checkin__item:hover .lc-checkin__small-button"
);
assert.ok(
    distCss.includes(".lc-checkin__item:hover .lc-checkin__small-button"),
    "dist/index.css 必须包含 .lc-checkin__item:hover .lc-checkin__small-button"
);
assert.ok(
    distCss.includes(".lc-checkin__item:focus-within .lc-checkin__small-button"),
    "dist/index.css 必须包含 .lc-checkin__item:focus-within .lc-checkin__small-button"
);
assert.doesNotMatch(
    distCss,
    /\.lc-checkin__item:(?:hover|focus-within)\s+\.lc-checkin__item(?:\s|\.|,|{|$)/,
    "dist/index.css 不得出现重复嵌套选择器 .lc-checkin__item:hover .lc-checkin__item"
);
assert.match(
    baseScss,
    /\.lc-checkin__small-button\s*\{[^}]*display:\s*inline-flex;[^}]*width:\s*auto;[^}]*height:\s*auto;[^}]*padding:\s*4px 10px;/s,
    "卡片外 .lc-checkin__small-button 默认必须自适应文字宽度，不得被锁死在 28x28 圆形"
);

// P0-3: .lc-checkin__danger-button 完整样式与双主题高对比令牌
assert.match(noticeTs, /class="\$\{options\.danger \? "lc-checkin__danger-button" : "lc-checkin__primary-button"\}"/);
assert.match(tokensCss, /--lc-checkin-danger-fill:\s*#D9383E;/);
assert.match(tokensCss, /--lc-checkin-danger-contrast:\s*#FFFFFF;/);
assert.match(tokensCss, /--lc-checkin-danger-fill:\s*#F07C7C;/);
assert.match(tokensCss, /--lc-checkin-danger-contrast:\s*#141419;/);
assert.match(
    polishCss,
    /\.lc-checkin\s+\.lc-checkin__danger-button\s*\{[\s\S]*?color:\s*var\(--lc-checkin-danger-contrast[\s\S]*?background:\s*var\(--lc-checkin-danger-fill[\s\S]*?\.lc-checkin\s+\.lc-checkin__danger-button:hover[\s\S]*?\.lc-checkin\s+\.lc-checkin__danger-button:active[\s\S]*?\.lc-checkin\s+\.lc-checkin__danger-button:focus-visible/,
    "polish.scss 必须提供完整 .lc-checkin__danger-button（含 hover/active/focus-visible）"
);

// P0-4: 移动端微反思弹窗渲染 44x44 关闭按钮并响应点击关闭
{
    let lastDialog = null;
    let destroyedCount = 0;
    let closeClickHandler = null;
    const makeBtn = (hasClose) => ({
        addEventListener: (type, fn) => {
            if (hasClose && type === "click") closeClickHandler = fn;
        },
        removeEventListener: () => {},
        classList: { add: () => {}, remove: () => {}, contains: () => false },
        dataset: {},
    });
    const fakeEl = {
        classList: { add: () => {}, remove: () => {}, contains: () => false },
        setAttribute: () => {},
        querySelector: (sel) => {
            if (sel === "[data-reflection-close]") return makeBtn(true);
            if (sel === ".b3-dialog__container") return { classList: { add: () => {} }, setAttribute: () => {}, style: { setProperty: () => {} } };
            if (sel === ".lc-reflection-dialog-host") return { classList: { add: () => {} } };
            return null;
        },
        querySelectorAll: () => [],
        addEventListener: () => {},
    };
    const mod = { exports: {} };
    const ctx = {
        module: mod,
        exports: mod.exports,
        require: (id) => {
            if (id === "siyuan") {
                return {
                    Dialog: class {
                        constructor(opts) {
                            lastDialog = opts;
                            this.element = fakeEl;
                        }
                        destroy() {
                            destroyedCount += 1;
                            lastDialog?.destroyCallback?.();
                        }
                    },
                };
            }
            if (id === "../i18n") return { t: (k) => k };
            if (id === "../shared") return { escapeHtml: (s) => String(s), isSafeIconImage: () => false, renderIconMarkup: (s) => String(s) };
            if (id === "../features/a11y-focus-announcer") return { evaluateModalKeydown: () => "none" };
            if (id === "../features/lifelog-append") return { formatTimeOnly: () => "10:00" };
            if (id === "./lv-focus-trap") return { getFocusableElements: () => [] };
            if (id === "./lv-notice-kit") return { bindVisualViewportInset: () => () => {}, lvSurfaceStack: { push: () => () => {}, top: () => null } };
            if (id === "./notice") return { showMessage: () => {} };
            if (id === "./core/lv-ime") return { isImeComposing: (ev) => Boolean(ev && (ev.isComposing === true || ev.keyCode === 229 || ev.which === 229 || ev.key === "Process")) };
            throw new Error(`Unexpected import in test: ${id}`);
        },
        document: { activeElement: null, querySelector: () => null },
        window: { innerWidth: 390, addEventListener: () => {}, removeEventListener: () => {} },
        setTimeout: () => 0,
    };
    vm.runInNewContext(transpileFile("src/render/micro-reflection-dialog.ts"), ctx);
    const { openMicroReflectionDialog } = ctx.module.exports;

    openMicroReflectionDialog({
        item: { id: "h1", name: "晨间阅读", icon: "📖", kind: "binary", target: 1, unit: "次" },
        date: new Date("2026-12-02T00:00:00Z"),
        isMobileFrontend: true,
        currentStreak: 5,
        resilience: { score: 90, grade: "A", labelKey: "resilience.A.label", hintKey: "resilience.A.hint", inResilienceBuffer: false },
        onSave: async () => true,
    });
    assert.match(lastDialog.content, /class="lc-checkin__mobile-modal-header"/, "移动端微反思弹窗必须渲染移动头部");
    assert.match(lastDialog.content, /class="lc-checkin__mobile-modal-close" data-reflection-close/, "移动端微反思弹窗必须渲染 44x44 关闭按钮");
    assert.equal(typeof closeClickHandler, "function", "必须绑定移动端关闭按钮点击回调");
    closeClickHandler();
    assert.equal(destroyedCount, 1, "点击移动端关闭按钮必须销毁弹窗");

    // 桌面端不渲染移动端重复头部
    ctx.window.innerWidth = 1280;
    openMicroReflectionDialog({
        item: { id: "h1", name: "晨间阅读", icon: "📖", kind: "binary", target: 1, unit: "次" },
        date: new Date("2026-12-02T00:00:00Z"),
        isMobileFrontend: false,
        currentStreak: 5,
        resilience: { score: 90, grade: "A", labelKey: "resilience.A.label", hintKey: "resilience.A.hint", inResilienceBuffer: false },
        onSave: async () => true,
    });
    assert.doesNotMatch(lastDialog.content, /lc-checkin__mobile-modal-header/, "桌面端不应重复渲染移动端头部");
}

// Review 次级弹窗（分析历史对比 / 本地建议预览）移动端容器类与关闭按钮
assert.match(navTs, /historyHostClass = isMobileHistory \? "lc-checkin lc-checkin-dialog-host lc-checkin-modal-host--mobile"/);
assert.match(navTs, /historyContainer\?\.classList\?\.add\?\.\("lc-checkin-modal-container--mobile"\)/);
assert.match(navTs, /previewHostClass = isMobilePreview \? "lc-checkin lc-checkin-dialog-host lc-checkin-modal-host--mobile"/);
assert.match(navTs, /previewContainer\?\.classList\?\.add\?\.\("lc-checkin-modal-container--mobile"\)/);

// P1: _settings.scss 取消 <=600px <p> 静默截断，_today.scss 徽标列左对齐防拉伸
assert.doesNotMatch(settingsScss, /\.lc-checkin__settings-card p\s*\{\s*max-height:\s*3\.2em;\s*overflow:\s*hidden;/);
assert.doesNotMatch(settingsScss, /\.lc-checkin__settings-row input\s*\{\s*max-width:\s*160px;/);
assert.match(todayScss, /\.lc-checkin__lifelog-row div\s*\{[^}]*display:\s*grid;[^}]*justify-items:\s*start;/);

console.log("UI audit batch1 checkin regressions passed.");
