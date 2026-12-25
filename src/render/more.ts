import {t} from "../i18n";
import type {CheckinItem} from "../types";

export interface MoreNavigationHost {
    showToday(root?: HTMLElement): void;
    showOccasions?(root?: HTMLElement): void;
    showArchived(root?: HTMLElement): void;
    showSettings(root?: HTMLElement): void;
    /** 直接打开设置页并定位到目标分组（由宿主在设置页渲染后一次完成，不再轮询）。 */
    openSettingsGroup?(group: string, root?: HTMLElement): void;
    showEditor(item?: CheckinItem, returnTo?: "today" | "review" | "insights" | "more", root?: HTMLElement): void;
    /** 手机端今日页头会隐藏页头动作，更多页保留一个明确可点的今日日记入口。 */
    openDailyNote?(root?: HTMLElement): Promise<void> | void;
    pageForRoot?(root: HTMLElement): string;
}

/* T-1986（用户实测反馈）：更多页按内容类型分组 —— 此前 7 张卡片平铺一张网格，
   动作、管理、设置、帮助混在一起，用户无法预期「点这个会去哪」。现按心智模型
   分三组：快捷操作（动作）、项目与数据（管理）、偏好与帮助（配置与支持）。 */
const MORE_GROUPS: Array<{heading: string; tone?: "accent"; destinations: ReadonlyArray<readonly [string, string, string]>}> = [
    {
        heading: "more.groupActions",
        destinations: [
            ["daily-note", "today.openDailyNote", "more.dailyNoteHint"],
        ],
    },
    {
        heading: "more.groupItemsData",
        destinations: [
            ["archived", "more.archivedTitle", "more.archivedHint"],
            ["data", "more.dataTitle", "more.dataHint"],
        ],
    },
    {
        heading: "more.groupPreferences",
        destinations: [
            ["appearance", "more.appearanceTitle", "more.appearanceHint"],
            ["external", "more.externalTitle", "more.externalHint"],
            ["about", "more.aboutTitle", "more.aboutHint"],
        ],
    },
];

export function renderMoreView(): string {
    const groups = MORE_GROUPS.map((group) => {
        const destinations = group.destinations.map(([action, title, hint]) =>
            `<button class="lc-checkin__more-destination" type="button" data-more-action="${action}"><span><strong>${t(title)}</strong><small>${t(hint)}</small></span><span class="lc-checkin__more-arrow" aria-hidden="true">›</span></button>`).join("");
        return `<section class="lc-checkin__more-group${group.tone === "accent" ? " is-accent" : ""}"><h2>${t(group.heading)}</h2><div class="lc-checkin__more-destinations">${destinations}</div></section>`;
    }).join("");
    return `<div class="lc-checkin lc-checkin--history lc-checkin--more"><header class="lc-checkin__editor-header"><div><div class="lc-checkin__eyebrow">${t("more.eyebrow")}</div><h1 class="lc-checkin__title">${t("nav.more")}</h1></div></header><main class="lc-checkin__more-groups" aria-label="${t("more.destinationsAria")}">${groups}</main></div>`;
}

export function bindMoreNavigationFor(host: MoreNavigationHost, root: HTMLElement): void {
    root.querySelectorAll<HTMLButtonElement>("[data-more-action]").forEach((button) => button.addEventListener("click", () => {
        const action = button.dataset.moreAction;
        if (action === "daily-note") {
            void Promise.resolve(host.openDailyNote?.(root)).catch(() => undefined);
            return;
        }
        if (action === "archived") {
            host.showArchived(root);
            return;
        }
        const group = action === "appearance" || action === "data" || action === "external" || action === "about" ? action : undefined;
        if (!group) return;
        if (host.openSettingsGroup) host.openSettingsGroup(group, root);
        else host.showSettings(root);
    }));
}
