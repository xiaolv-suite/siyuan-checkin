/* 今日日记入口：默认视图（页面头部）常驻，不再只存在于默认收起的折叠区。
   渲染与点击绑定共用同一个 data-action，避免入口可见但点不动。 */
export const DAILY_NOTE_ACTION = "open-daily-note";

export interface DailyNoteEntryLabels {
    text: string;
    ariaLabel: string;
}

const escapeAttribute = (value: string): string => value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

/** 头部入口使用短标签，完整说明保留在 aria-label/title 中。 */
export function renderDailyNoteEntry(labels: DailyNoteEntryLabels): string {
    const ariaLabel = escapeAttribute(labels.ariaLabel);
    return `<button type="button" class="lc-checkin__small-button lc-checkin__daily-note-entry" data-action="${DAILY_NOTE_ACTION}" aria-label="${ariaLabel}" title="${ariaLabel}">${escapeAttribute(labels.text)}</button>`;
}

/** 绑定所有同名入口（页头常驻入口 + 折叠区内保留的入口）。 */
export function bindDailyNoteEntry(
    root: Pick<HTMLElement, "querySelectorAll">,
    openDailyNote?: (root?: HTMLElement) => Promise<void> | void,
): void {
    root.querySelectorAll<HTMLElement>(`[data-action='${DAILY_NOTE_ACTION}']`).forEach((button) => {
        button.addEventListener("click", () => {
            Promise.resolve(openDailyNote?.(root as HTMLElement)).catch(() => undefined);
        });
    });
}
