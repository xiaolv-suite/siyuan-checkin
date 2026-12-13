/* OPT-02：打卡成功回执的撤销窗口只有 2.6s；通知卡、页内 toast 与清理定时器
   必须共用同一个值，避免通知里的「撤销」在 2.6s 后变成死按。 */
export const RECENT_RECORD_UNDO_MS = 2600;
