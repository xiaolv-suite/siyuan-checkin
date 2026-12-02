/**
 * 轻量级 lv-ui 根引导器与骨架屏原语（仅保留小驴打卡实际消费的 setupLvUiRoot 与 lvxSkeleton，
 * 避免主包同步内联 1.07 MB 展柜全套组件工厂）。
 */

const LV_UI_LITE_CSS = `[data-lv-ui]{--lvx-canvas:#f4f5fb;--lvx-surface:#fff;--lvx-surface-elevated:#fff;--lvx-surface-sunken:#e8eaf6;--lvx-neutral-bg:#34375614;--lvx-neutral-bg-strong:#34375624;--lvx-neutral-border:#34375626;--lvx-inner-sheen:none;--lvx-inner-recess:inset 0 1px 2px #1c1b2614;--lvx-text:#26262e;--lvx-text-muted:#26262ea3;--lvx-text-faint:#26262e70;--lvx-border:#34375621;--lvx-border-strong:#3437563d;--lvx-brand:#8084ea;--lvx-brand-strong:#585cc9;--lvx-brand-soft:#b8baf8;--lvx-brand-tint:color-mix(in srgb,var(--lvx-brand) 12%,transparent);--lvx-on-brand:#fff;--lvx-energy:#f59e0b;--lvx-energy-strong:#d97706;--lvx-energy-tint:color-mix(in srgb,var(--lvx-energy) 12%,transparent);--lvx-ink:#1c1b26;--lvx-ink-text:#f4f5fb;--lvx-ink-muted:#f4f5fba3;--lvx-success:#2f9e68;--lvx-success-tint:color-mix(in srgb,var(--lvx-success) 12%,transparent);--lvx-warn:#d97706;--lvx-warn-tint:color-mix(in srgb,var(--lvx-warn) 12%,transparent);--lvx-danger:#e5484d;--lvx-danger-tint:color-mix(in srgb,var(--lvx-danger) 12%,transparent);--lvx-r-sm:8px;--lvx-r-md:12px;--lvx-r-lg:16px;--lvx-r-hero:24px;--lvx-r-pill:999px;--lvx-dur-1:.15s;--lvx-dur-2:.3s;--lvx-ease:cubic-bezier(.4,0,.2,1);--lvx-focus-ring:0 0 0 2px var(--lvx-surface),0 0 0 4px var(--lvx-brand);--lvx-font-num:"SF Pro Display",-apple-system,"Segoe UI",system-ui,sans-serif;--lvx-shadow-1:0 1px 2px #1c1b2608;--lvx-shadow-2:0 2px 6px #1c1b260d;--lvx-shadow-3:0 8px 24px #1c1b2612;--b3-theme-primary:var(--lvx-brand);--b3-theme-on-primary:var(--lvx-on-brand);--b3-theme-primary-light:var(--lvx-brand-soft);--b3-surface:var(--lvx-surface);--b3-theme-on-surface:var(--lvx-text);--b3-theme-on-surface-light:var(--lvx-text-muted);--b3-border-color:var(--lvx-border);--b3-theme-error:var(--lvx-danger);--b3-theme-warning:var(--lvx-warn);color:var(--lvx-text);font-size:14px;line-height:1.5}
[data-lv-ui] button{font:inherit;color:inherit}
[data-lv-ui]{--lc-checkin-accent:var(--lvx-brand)!important;--lc-checkin-accent-strong:var(--lvx-brand-strong)!important;--lc-checkin-accent-text:var(--lvx-brand-strong)!important;--lc-checkin-accent-soft:color-mix(in srgb,var(--lvx-brand) 13%,var(--lvx-surface))!important;--lc-checkin-bg:var(--lvx-canvas)!important;--lc-checkin-canvas:var(--lvx-canvas)!important;--lc-checkin-surface:var(--lvx-surface)!important;--lc-checkin-border:var(--lvx-border)!important;--lc-checkin-text:var(--lvx-text)!important;--lc-checkin-muted:var(--lvx-text-muted)!important;--lv-accent:var(--lvx-brand)!important;--lv-canvas:var(--lvx-canvas)!important;--lv-surface:var(--lvx-surface)!important;--lv-line:var(--lvx-border)!important;--lv-tx:var(--lvx-text)!important;--lv-tx-muted:var(--lvx-text-muted)!important;--lv-brand:var(--lvx-brand)!important}
[data-lv-ui] .b3-button--text,[data-lv-ui] .b3-button--primary,[data-lv-ui] .b3-button:not(.b3-button--cancel):not(.b3-button--outline):not(.b3-button--danger){border-radius:7px!important;font-weight:600!important;min-height:30px;background:color-mix(in srgb,var(--lvx-brand) 13%,var(--lvx-surface))!important;border:1px solid color-mix(in srgb,var(--lvx-brand) 28%,transparent)!important;color:var(--lvx-brand-strong)!important;box-shadow:0 1px 2px rgba(28,27,38,.03)!important;transition:all .12s ease!important}
[data-lv-ui] .b3-button--text:hover,[data-lv-ui] .b3-button--primary:hover,[data-lv-ui] .b3-button:not(.b3-button--cancel):not(.b3-button--outline):not(.b3-button--danger):hover{background:color-mix(in srgb,var(--lvx-brand) 22%,var(--lvx-surface))!important;border-color:color-mix(in srgb,var(--lvx-brand) 45%,transparent)!important;color:var(--lvx-brand-strong)!important}
[data-lv-ui] .b3-button--cancel,[data-lv-ui] .b3-button--outline{border-radius:7px!important;min-height:30px;border:1px solid var(--lvx-border)!important;background:var(--lvx-surface)!important;color:var(--lvx-text)!important;box-shadow:0 1px 2px rgba(28,27,38,.02)!important;transition:all .12s ease!important}
[data-lv-ui] .b3-button--cancel:hover,[data-lv-ui] .b3-button--outline:hover{background:var(--lvx-surface-sunken)!important;border-color:var(--lvx-border-strong)!important}
[data-lv-ui][data-lv-theme="dark"]{--lvx-canvas:#17181f;--lvx-surface:#1f2029;--lvx-surface-elevated:#262834;--lvx-surface-sunken:#12131a;--lvx-neutral-bg:#ececf317;--lvx-neutral-bg-strong:#ececf329;--lvx-neutral-border:#ececf32e;--lvx-inner-sheen:none;--lvx-inner-recess:inset 0 1px 3px #00000073;--lvx-text:#ececf3;--lvx-text-muted:#ececf3a8;--lvx-text-faint:#ececf370;--lvx-border:#ececf326;--lvx-border-strong:#ececf347;--lvx-brand:#a8aaf4;--lvx-brand-strong:#c4c6f8;--lvx-brand-soft:#a8aaf44c;--lvx-brand-tint:#a8aaf429;--lvx-on-brand:#17181f;--lvx-energy:#fbb254;--lvx-energy-strong:#f59e0b;--lvx-ink:#23242e;--lvx-ink-text:#ececf3;--lvx-ink-muted:#ececf3a3;--lvx-focus-ring:0 0 0 2px var(--lvx-surface),0 0 0 4px var(--lvx-brand);--lvx-shadow-1:0 1px 2px #00000030;--lvx-shadow-2:0 4px 12px #00000045;--lvx-shadow-3:0 10px 24px #00000055;--lvx-danger:#ff7a76;--lvx-danger-tint:#ff7a7624;--lvx-warn:#f0b45c;--lvx-warn-tint:#f0b45c24;--lvx-success:#34d399;--lvx-success-tint:#34d39924}
[data-lv-ui] .lvx-skeleton{border-radius:var(--lvx-r-md);background:linear-gradient(90deg,var(--lvx-surface-sunken) 25%,var(--lvx-brand-tint) 37%,var(--lvx-surface-sunken) 63%);border:1px solid color-mix(in srgb,var(--lvx-brand) 8%,transparent);background-size:200% 100%;animation:lvx-shimmer 1.4s linear infinite}
[data-lv-ui] .lvx-skeleton--text{height:14px}
[data-lv-ui] .lvx-skeleton--title{height:20px;width:55%}
[data-lv-ui] .lvx-skeleton--circle{border-radius:50%}
[data-lv-ui] .lvx-skeleton--rect{border-radius:var(--lvx-r-lg)}
[data-lv-ui] .lvx-skeleton-group{display:flex;flex-direction:column;gap:10px;width:100%}
@keyframes lvx-shimmer{from{background-position:100% 0}to{background-position:-100% 0}}
@media (prefers-reduced-motion:reduce){[data-lv-ui] .lvx-skeleton{animation:none;opacity:.55}}
`;

export function ensureLvUiStyles(): void {
    try {
        if (typeof document === "undefined") return;
        if (document.getElementById("lv-ui-styles")) return;
        const style = document.createElement("style");
        style.id = "lv-ui-styles";
        style.textContent = LV_UI_LITE_CSS;
        (document.head || document.documentElement).appendChild(style);
    } catch {
        // ignore
    }
}

if (typeof document !== "undefined") {
    ensureLvUiStyles();
}

export function applyLegacyTokenBridge(el: HTMLElement): void {
    if (!el || !el.style || typeof el.style.setProperty !== "function") return;
    const aliases: Record<string, string> = {
        "--lc-checkin-primary": "var(--lvx-brand)",
        "--checkin-primary": "var(--lvx-brand)",
    };
    for (const [key, val] of Object.entries(aliases)) {
        el.style.setProperty(key, val);
    }
}

export function setupLvUiRoot<T extends HTMLElement>(el: T): T {
    try {
        ensureLvUiStyles();
        el.setAttribute("data-lv-ui", "1");
        applyLegacyTokenBridge(el);
    } catch {
        // ignore
    }
    return el;
}

export type LvxSkeletonVariant = "text" | "title" | "circle" | "rect";

function createDiv(className: string): HTMLElement {
    const el = document.createElement("div");
    el.className = className;
    return el;
}

export function lvxSkeleton(opts: { variant?: LvxSkeletonVariant; width?: number | string; height?: number | string; lines?: number; ariaLabel?: string }): HTMLElement {
    const variant = opts.variant || "text";
    if (variant === "text" && (opts.lines ?? 0) > 1) {
        const group = createDiv("lvx-skeleton-group");
        group.setAttribute("role", "status");
        group.setAttribute("aria-label", opts.ariaLabel || "加载中");
        const n = opts.lines!;
        for (let i = 0; i < n; i++) {
            const line = createDiv("lvx-skeleton lvx-skeleton--text");
            if (i === n - 1) line.style.width = "62%";
            group.appendChild(line);
        }
        return group;
    }
    const el = createDiv(`lvx-skeleton lvx-skeleton--${variant}`);
    if (opts.width !== undefined) el.style.width = typeof opts.width === "number" ? `${opts.width}px` : opts.width;
    if (opts.height !== undefined) el.style.height = typeof opts.height === "number" ? `${opts.height}px` : opts.height;
    if (opts.ariaLabel) {
        el.setAttribute("role", "status");
        el.setAttribute("aria-label", opts.ariaLabel);
    }
    return el;
}
