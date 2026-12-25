/* OPT-02：打卡成功回执的撤销窗口 6s（悬停/聚焦暂停计时）；通知卡、页内
   toast 与清理定时器必须共用同一个值，避免通知里的「撤销」提前变成死按钮。 */
export const RECENT_RECORD_UNDO_MS = 6000;
