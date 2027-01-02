require("./helpers/shared-lunar-resolver.cjs");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const ts = require("typescript");

const root = path.join(__dirname, "..");
const read = (...parts) => fs.readFileSync(path.join(root, ...parts), "utf8");
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "siyuan-t-p0-10-"));
const compilerOptions = {target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS};
function writeCompiled(relPath) {
    const target = path.join(dir, relPath.replace(/\.ts$/, ".js"));
    fs.mkdirSync(path.dirname(target), {recursive: true});
    fs.writeFileSync(target, ts.transpileModule(read("src", ...relPath.split("/")), {compilerOptions}).outputText);
    return target;
}
for (const f of ["types.ts", "date-keys.ts", "record-step.ts", "quota.ts", "rules.ts", "model.ts", "charts.ts"]) writeCompiled(f);
writeCompiled("features/schedule-preview.ts");
const preview = require(path.join(dir, "features/schedule-preview.js"));
const charts = require(path.join(dir, "charts.js"));

// 1) 编辑器实时排期摘要：接下来 3 个应做日（确定性、非法草案 fail-closed）
{
    const daily = preview.buildSchedulePreview({type: "daily"}, "2026-09-21");
    assert.deepEqual(preview.nextScheduledDates(daily, 3), ["2026-09-21", "2026-09-22", "2026-09-23"]);
    const weekly = preview.buildSchedulePreview({type: "weekly", weekdays: [1, 3, 5]}, "2026-09-21");
    assert.deepEqual(preview.nextScheduledDates(weekly, 3), ["2026-09-21", "2026-09-23", "2026-09-25"]);
    const interval = preview.buildSchedulePreview({type: "interval", intervalDays: 2, anchorDate: "2026-09-21"}, "2026-09-21");
    assert.deepEqual(preview.nextScheduledDates(interval, 3), ["2026-09-21", "2026-09-23", "2026-09-25"]);
    const quota = preview.buildSchedulePreview({type: "quota", quota: {period: "week", amount: 3, countMode: "dates"}}, "2026-09-21");
    assert.equal(preview.nextScheduledDates(quota, 3).length, 3);
    const invalid = preview.buildSchedulePreview({type: "custom", weekdays: []}, "2026-09-21");
    assert.deepEqual(preview.nextScheduledDates(invalid, 3), [], "非法草案不得编造排期日期");
}
// 2) 热力图无障碍月度汇总数据表（12 月 + 合计，值/计数两种口径，键盘原生存取）
{
    const rows = charts.summarizeHeatmapMonths([
        {date: "2026-01-02", count: 2},
        {date: "2026-01-03", count: 3},
        {date: "2026-03-09", count: 1},
        {date: "2026-03-10", count: 0},
        {date: "2026-04-01", count: 4, skip: true},
        {date: "invalid", count: 9},
    ], "count");
    assert.equal(rows.length, 12);
    assert.equal(rows[0].month, 1); assert.equal(rows[0].activeDays, 2); assert.equal(rows[0].records, 5);
    assert.equal(rows[2].activeDays, 1); assert.equal(rows[3].activeDays, 0, "skip 日不计入活跃/记录");
    const html = charts.renderHeatmapDataTable(rows, {
        title: "查看月度汇总数据表", caption: "2026 年各月活跃与记录汇总",
        monthHeader: "月份", activeHeader: "活跃天数", recordsHeader: "记录数", totalLabel: "合计",
        monthLabel: m => `${m}月`, formatRecords: v => String(v),
    });
    assert.match(html, /<details class="lc-checkin__heatmap-weekly">/);
    assert.match(html, /<summary>查看月度汇总数据表<\/summary>/);
    assert.match(html, /<table><caption>2026 年各月活跃与记录汇总<\/caption>/);
    assert.match(html, /<th scope="col">月份<\/th><th scope="col">活跃天数<\/th><th scope="col">记录数<\/th>/);
    assert.equal((html.match(/<th scope="row">/g) || []).length, 13, "12 个月 + 合计行");
    assert.match(html, /<tfoot><tr><th scope="row">合计<\/th><td>3<\/td><td>6<\/td><\/tr><\/tfoot>/);
    const valueRows = charts.summarizeHeatmapMonths([{date: "2026-02-01", value: 12.5}, {date: "2026-02-02", value: 0}], "value");
    assert.equal(valueRows[1].activeDays, 1); assert.equal(valueRows[1].records, 12.5);
}
// 3) 源码接线守门：编辑器 * / 0ms 失焦校验 / 排期摘要 / 头像 Esc 栈脏保护 / 热力图表 / 韧性归因 / 去硬紫
{
    const editor = read("src", "render", "editor.ts");
    const bindEditor = read("src", "render", "bind-editor.ts");
    const avatar = read("src", "render", "avatar-editor.ts");
    const fragments = read("src", "render", "fragments.ts");
    const review = read("src", "render", "review.ts");
    const chartsSrc = read("src", "charts.ts");
    assert.match(editor, /data-schedule-next/, "编辑器含实时排期摘要容器");
    assert.match(editor, /class="is-error" aria-hidden="true">\*<\/span>/, "必填字段显性 * 标");
    assert.match(bindEditor, /addEventListener\("focusout"/, "失焦 0ms 就地校验");
    assert.match(bindEditor, /markFormControlInvalid/, "复用无障碍字段错误标记");
    assert.match(bindEditor, /nextScheduledDates\(preview, 3\)/, "实时排期摘要消费纯函数");
    assert.match(bindEditor, /editor\.scheduleNext3/, "接下来 3 次摘要接入双语文案");
    assert.match(avatar, /import \{lvSurfaceStack\} from "\.\/lv-notice-kit"/, "头像编辑器接入 lvSurfaceStack");
    assert.match(avatar, /data-avatar-guard/, "脏表单保护浮层容器");
    assert.match(avatar, /set\.avatarEditorDiscardPrompt/, "脏表单保护汉语/英文键");
    assert.match(avatar, /surfaceDeregister/, "关闭时解除 surface 注册");
    assert.match(avatar, /guardOpen/, "Esc 先关护栏层再关弹窗");
    assert.match(avatar, /requestClose/, "所有取消入口共用脏保护判断");
    assert.match(fragments, /data-resilience-reason/, "今日页韧性指数旁展示一句话归因");
    assert.match(chartsSrc, /export function renderHeatmapDataTable/, "热力图无障碍表纯函数");
    assert.match(review, /renderHeatmapA11yTable/, "回顾/热力图接入月度数据表");
    assert.equal((review.match(/renderHeatmapA11yTable\(/g) || []).length >= 4, true, "年热力图与量化/生活热力图均接入数据表");
    for (const file of ["src/ui/components/_base.scss", "src/ui/components/_today.scss", "src/ui/review-workspace.scss"]) {
        assert.doesNotMatch(read(...file.split("/")), /#8b5cf6/i, `${file} 不得残留硬编码紫边`);
    }
    assert.match(read("src", "ui", "components", "_base.scss"), /border-left: 3px solid var\(--lc-checkin-accent\);/, "今日总结边线使用主题语义变量（tokens 将宿主 --b3-theme-primary 映射到同源 --lc-checkin-accent）");
    const zh = JSON.parse(read("i18n", "zh_CN.json"));
    const en = JSON.parse(read("i18n", "en_US.json"));
    for (const key of ["editor.scheduleNext3", "set.avatarEditorDiscardPrompt", "set.avatarEditorKeepEditing", "set.avatarEditorDiscard",
        "resilience.reason.streak", "resilience.reason.freeze", "resilience.reason.repair", "resilience.reason.misses", "resilience.reason.stable", "resilience.reason.unscheduled",
        "review.heatmapTableTitle", "review.heatmapTableCaption", "review.heatmapTableMonth", "review.heatmapTableActiveDays", "review.heatmapTableRecords", "review.heatmapTableTotalValue", "review.heatmapTableTotal"]) {
        assert.equal(typeof zh[key], "string", `zh_CN 缺少 ${key}`);
        assert.equal(typeof en[key], "string", `en_US 缺少 ${key}`);
    }
}
console.log("T-P0-10 checkin polish checks passed: schedule next-3, heatmap a11y table, editor validation wiring, avatar surface stack/dirty guard, resilience attribution & purple cleanup.");
