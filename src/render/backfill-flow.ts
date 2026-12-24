/* CI-UX-06：左滑补卡与卡片 ⋯ 菜单共用同一条选日期 + 校验 + 写入路径。 */
import {t} from "../i18n";
import {dateKey, getItemRevisionForDate} from "../model";
import {addDays, isValidDateKey} from "../date-keys";
import {currentCalendarDate, calendarDateFromKey, getRecordStep} from "../shared";
import {runExclusiveAction} from "./action-busy";
import {lvNotify, lvLaunchpad} from "./lv-notice-kit";
import {showMessage, openPromptDialog} from "./notice";
import type {CheckinItem, CheckinStore} from "../types";

export interface BackfillHost {
    store: CheckinStore;
    revisionFingerprint(item: CheckinItem, date: Date): string;
    recordEvent(item: CheckinItem, value: number, moment: {occurredAt: string; localDate: string}, expectedRevisionFingerprint?: string): Promise<unknown>;
    enqueueMutation<T>(operation: () => Promise<T>): Promise<T>;
    render(root?: HTMLElement): void;
}

export async function runBackfillFlow(host: BackfillHost, item: CheckinItem, trigger: HTMLElement, root: HTMLElement): Promise<void> {
    lvLaunchpad.haptic(10);
    const todayKey = dateKey(currentCalendarDate());
    const yesterdayKey = addDays(todayKey, -1) || todayKey;
    const entered = await openPromptDialog({
        title: item.name,
        message: t("today.backfillPrompt", {name: item.name}),
        defaultValue: yesterdayKey,
        placeholder: "YYYY-MM-DD",
    });
    if (!entered) return;
    const cleanDate = entered.trim();
    if (!isValidDateKey(cleanDate)) {
        showMessage(t("today.invalidDateFormat"));
        return;
    }
    if (cleanDate > todayKey) {
        showMessage(t("today.futureDateBlocked"));
        return;
    }
    const targetDate = calendarDateFromKey(cleanDate);
    const revision = getItemRevisionForDate(item, targetDate);
    const val = revision.kind === "binary" ? 1 : getRecordStep(revision.kind, revision.unit, revision.recordStep);
    const moment = {localDate: cleanDate, occurredAt: `${cleanDate}T12:00:00.000Z`};
    const fingerprint = host.revisionFingerprint(item, targetDate);
    runExclusiveAction(trigger, async () => {
        const recorded = await host.enqueueMutation(() => host.recordEvent(item, val, moment, fingerprint));
        if (!recorded) showMessage(t("msg.saveFailedShort"));
        if (!recorded) return;
        lvLaunchpad.haptic(10);
        lvNotify.capsule({source: t("dock.title"), message: t("today.backfilledCapsule", {name: item.name, date: cleanDate}), level: "success"});
        host.render(root);
        return true;
    }, trigger, "button[data-action='record'], button[data-action='quick-record'], button[data-action='toggle']");
}
