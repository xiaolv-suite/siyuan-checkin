require("./helpers/shared-lunar-resolver.cjs");
/**
 * F5 回归：1933（闰五月）与 2060（四月）农历表编码修正。
 * 下方 60 天（另加 4 个边界日）的期望值来自隔离的权威农历表快照，
 * 直接内联在本仓测试中；不向本仓引入 lunar-javascript 等外部依赖。
 */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const ts = require("typescript");

// [公历 YYYY-MM-DD, 农历年, 农历月, 农历日, 是否闰月]
const AUTHORITATIVE_60 = [
    // 1933-07-22..1933-08-20：闰五月三十 → 六月廿九（30 天）
    ["1933-07-22", 1933, 5, 30, true],
    ["1933-07-23", 1933, 6, 1, false],
    ["1933-07-24", 1933, 6, 2, false],
    ["1933-07-25", 1933, 6, 3, false],
    ["1933-07-26", 1933, 6, 4, false],
    ["1933-07-27", 1933, 6, 5, false],
    ["1933-07-28", 1933, 6, 6, false],
    ["1933-07-29", 1933, 6, 7, false],
    ["1933-07-30", 1933, 6, 8, false],
    ["1933-07-31", 1933, 6, 9, false],
    ["1933-08-01", 1933, 6, 10, false],
    ["1933-08-02", 1933, 6, 11, false],
    ["1933-08-03", 1933, 6, 12, false],
    ["1933-08-04", 1933, 6, 13, false],
    ["1933-08-05", 1933, 6, 14, false],
    ["1933-08-06", 1933, 6, 15, false],
    ["1933-08-07", 1933, 6, 16, false],
    ["1933-08-08", 1933, 6, 17, false],
    ["1933-08-09", 1933, 6, 18, false],
    ["1933-08-10", 1933, 6, 19, false],
    ["1933-08-11", 1933, 6, 20, false],
    ["1933-08-12", 1933, 6, 21, false],
    ["1933-08-13", 1933, 6, 22, false],
    ["1933-08-14", 1933, 6, 23, false],
    ["1933-08-15", 1933, 6, 24, false],
    ["1933-08-16", 1933, 6, 25, false],
    ["1933-08-17", 1933, 6, 26, false],
    ["1933-08-18", 1933, 6, 27, false],
    ["1933-08-19", 1933, 6, 28, false],
    ["1933-08-20", 1933, 6, 29, false],
    // 2060-04-30..2060-05-29：四月初一 → 四月三十（30 天）
    ["2060-04-30", 2060, 4, 1, false],
    ["2060-05-01", 2060, 4, 2, false],
    ["2060-05-02", 2060, 4, 3, false],
    ["2060-05-03", 2060, 4, 4, false],
    ["2060-05-04", 2060, 4, 5, false],
    ["2060-05-05", 2060, 4, 6, false],
    ["2060-05-06", 2060, 4, 7, false],
    ["2060-05-07", 2060, 4, 8, false],
    ["2060-05-08", 2060, 4, 9, false],
    ["2060-05-09", 2060, 4, 10, false],
    ["2060-05-10", 2060, 4, 11, false],
    ["2060-05-11", 2060, 4, 12, false],
    ["2060-05-12", 2060, 4, 13, false],
    ["2060-05-13", 2060, 4, 14, false],
    ["2060-05-14", 2060, 4, 15, false],
    ["2060-05-15", 2060, 4, 16, false],
    ["2060-05-16", 2060, 4, 17, false],
    ["2060-05-17", 2060, 4, 18, false],
    ["2060-05-18", 2060, 4, 19, false],
    ["2060-05-19", 2060, 4, 20, false],
    ["2060-05-20", 2060, 4, 21, false],
    ["2060-05-21", 2060, 4, 22, false],
    ["2060-05-22", 2060, 4, 23, false],
    ["2060-05-23", 2060, 4, 24, false],
    ["2060-05-24", 2060, 4, 25, false],
    ["2060-05-25", 2060, 4, 26, false],
    ["2060-05-26", 2060, 4, 27, false],
    ["2060-05-27", 2060, 4, 28, false],
    ["2060-05-28", 2060, 4, 29, false],
    ["2060-05-29", 2060, 4, 30, false],
];

// 两段区间前后各取一天，锁定 1933 闰五月/六月与 2060 三月/四月/五月交接。
const AUTHORITATIVE_BOUNDARIES = [
    ["1933-07-21", 1933, 5, 29, true],
    ["1933-08-21", 1933, 7, 1, false],
    ["2060-04-29", 2060, 3, 29, false],
    ["2060-05-30", 2060, 5, 1, false],
];

const root = path.join(__dirname, "..");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "siyuan-lunar-auth-"));
try {
    const source = fs.readFileSync(path.join(root, "src", "lunar.ts"), "utf8");
    const js = ts.transpileModule(source, {
        compilerOptions: {target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS},
    }).outputText;
    const output = path.join(tmp, "lunar.js");
    fs.writeFileSync(output, js);
    const {solarToLunar, lunarToSolar} = require(output);

    const ymd = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
    const checkRows = (rows, label) => {
        for (const [solar, year, month, day, leap] of rows) {
            const [y, m, d] = solar.split("-").map(Number);
            const got = solarToLunar(new Date(y, m - 1, d));
            assert.deepEqual(
                got,
                {year, month, day, leap},
                `${label}: ${solar} 应为农历 ${year}${leap ? "闰" : ""}${month}月${day}日，实际 ${JSON.stringify(got)}`,
            );
            const back = lunarToSolar(year, month, day, leap);
            assert.equal(
                back && ymd(back),
                solar,
                `${label}: 农历 ${year}${leap ? "闰" : ""}${month}月${day}日 应反解为 ${solar}，实际 ${back && ymd(back)}`,
            );
        }
    };

    assert.equal(AUTHORITATIVE_60.length, 60, "F5 fixture must cover exactly 60 days");
    checkRows(AUTHORITATIVE_60, "60-day authoritative range");
    checkRows(AUTHORITATIVE_BOUNDARIES, "range boundary");
    console.log("lunar authoritative regression passed: 60 range days + 4 boundaries (solarToLunar/lunarToSolar).");
} finally {
    fs.rmSync(tmp, {recursive: true, force: true});
}
