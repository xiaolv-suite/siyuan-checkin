/* T-1488「保存并继续」复位：分组/类型/排期等上下文由表单自然保留，但戒除方向
   （atMost）属于上一条记录的语义，不能静默继承给下一条。复位后广播 change，
   让编辑器预览与「非每日排期回落」提示同步；字段缺失时为无操作。 */
export function resetDirectionAfterContinue(root: ParentNode): boolean {
    const directionInput = root.querySelector<HTMLInputElement>("input[name='directionAtMost']");
    if (!directionInput) return false;
    directionInput.checked = false;
    const directionWarning = root.querySelector<HTMLElement>("[data-direction-warning]");
    if (directionWarning) directionWarning.hidden = true;
    directionInput.dispatchEvent(new Event("change", {bubbles: true}));
    return true;
}
