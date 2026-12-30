const assert = require("node:assert/strict");
const path = require("node:path");
const fc = require("fast-check");

const {
    isValidDateKey,
    splitDateKey,
    calendarDayNumber,
    formatDateKey,
    addDays,
    nextLocalDay,
    daysBetweenHalfOpen,
    dateRangeHalfOpen,
    dateRangeInclusive,
} = require(path.join(__dirname, "..", "src", "date-keys.ts"));

/**
 * W5-A3 fast-check 属性回归（固定 seed，可复现）：
 * - 日期键展开/平移：日序号与真实公历一致，闰年/月末/跨年经整数日序运算不漂移
 * - 半开/闭区间：长度、端点、反向空数组与反号日差不变量
 * - 时区格式化：任意瞬间显式时区输出合法日期键，UTC 与 ISO 对齐，DST 边界日界正确
 * - 非法输入 fail-closed：任意字符串不抛异常且非法键不参与平移
 */
const FC_SEED = 20261231;
const FC_RUNS = 200;
const FC_OPTS = { seed: FC_SEED, numRuns: FC_RUNS };
const MS_PER_DAY = 86400000;
const keyFromDayNumber = (dayNumber) => new Date(dayNumber * MS_PER_DAY).toISOString().slice(0, 10);
const pad2 = (n) => String(n).padStart(2, "0");

/* 1) 日期键平移与日序号：闰年/月末/跨年往返稳定 */
fc.assert(
    fc.property(
        fc.integer({ min: 365, max: 46000 }),
        fc.integer({ min: -100, max: 100 }),
        (dayNumber, shift) => {
            const key = keyFromDayNumber(dayNumber);
            assert.equal(isValidDateKey(key), true);
            assert.equal(calendarDayNumber(key), dayNumber);
            const shifted = addDays(key, shift);
            assert.equal(shifted, keyFromDayNumber(dayNumber + shift));
            assert.equal(daysBetweenHalfOpen(key, shifted), shift);
            assert.equal(nextLocalDay(key), keyFromDayNumber(dayNumber + 1));
            assert.equal(addDays(shifted, -shift), key);
        },
    ),
    FC_OPTS,
);

/* 2) 日历合法性：真实公历校验与 fail-closed */
fc.assert(
    fc.property(
        fc.integer({ min: 1900, max: 2100 }),
        fc.integer({ min: 1, max: 12 }),
        fc.integer({ min: 1, max: 31 }),
        (year, month, day) => {
            const key = `${year}-${pad2(month)}-${pad2(day)}`;
            const date = new Date(Date.UTC(year, month - 1, day));
            const valid = date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
            assert.equal(isValidDateKey(key), valid);
            if (valid) {
                assert.deepEqual(splitDateKey(key), { year, month, day });
                assert.ok(Number.isFinite(calendarDayNumber(key)));
                assert.equal(addDays(key, 0), key);
            } else {
                assert.equal(splitDateKey(key), undefined);
                assert.equal(addDays(key, 0), undefined);
            }
        },
    ),
    FC_OPTS,
);
fc.assert(
    fc.property(fc.string({ maxLength: 40 }), (raw) => {
        const valid = isValidDateKey(raw);
        assert.equal(typeof valid, "boolean");
        if (!valid) assert.equal(addDays(raw, 0), undefined);
        else assert.equal(addDays(raw, 0), raw);
    }),
    FC_OPTS,
);

/* 3) 日期区间：半开/闭区间长度、端点与反向语义 */
fc.assert(
    fc.property(
        fc.integer({ min: 0, max: 30 }),
        fc.integer({ min: 0, max: 60 }),
        (offset, span) => {
            const fromKey = keyFromDayNumber(20000 + offset);
            const toKey = addDays(fromKey, span);
            const half = dateRangeHalfOpen(fromKey, toKey);
            assert.ok(Array.isArray(half));
            assert.equal(half.length, span);
            assert.equal(half[0], span === 0 ? undefined : fromKey);
            if (span > 0) {
                assert.equal(half[half.length - 1], addDays(toKey, -1));
                assert.equal(daysBetweenHalfOpen(toKey, fromKey), -span);
                assert.deepEqual(dateRangeHalfOpen(toKey, fromKey), []);
            }
            const inclusive = dateRangeInclusive(fromKey, toKey);
            assert.ok(Array.isArray(inclusive));
            assert.equal(inclusive.length, span + 1);
            assert.equal(inclusive[0], fromKey);
            assert.equal(inclusive[inclusive.length - 1], toKey);
            assert.ok(inclusive.every((key) => isValidDateKey(key)));
        },
    ),
    FC_OPTS,
);

/* 4) 时区/DST：任意瞬间显式时区格式化与日界边界 */
fc.assert(
    fc.property(
        fc.integer({ min: Date.UTC(2020, 0, 1), max: Date.UTC(2030, 11, 31) }),
        fc.constantFrom("UTC", "America/New_York", "Europe/Berlin", "Asia/Shanghai", "Australia/Lord_Howe"),
        (ms, timeZone) => {
            const date = new Date(ms);
            const key = formatDateKey(date, timeZone);
            assert.equal(isValidDateKey(key), true);
            assert.equal(formatDateKey(date, timeZone), key);
            if (timeZone === "UTC") assert.equal(key, date.toISOString().slice(0, 10));
        },
    ),
    FC_OPTS,
);
// 美东 2026 春季/秋季 DST 切换前后：仍按本地日历日切日，日期平移不按 24 小时毫秒漂移
assert.equal(formatDateKey(new Date("2026-03-08T04:59:59Z"), "America/New_York"), "2026-03-07");
assert.equal(formatDateKey(new Date("2026-03-08T05:00:00Z"), "America/New_York"), "2026-03-08");
assert.equal(formatDateKey(new Date("2026-11-01T03:59:59Z"), "America/New_York"), "2026-10-31");
assert.equal(formatDateKey(new Date("2026-11-01T04:00:00Z"), "America/New_York"), "2026-11-01");
assert.equal(addDays("2026-03-07", 1), "2026-03-08");
assert.equal(addDays("2026-11-01", 1), "2026-11-02");
assert.equal(daysBetweenHalfOpen("2026-03-07", "2026-03-09"), 2);

console.log("w5-a3-fast-check: checkin date/DST properties passed (seed=20261231)");
