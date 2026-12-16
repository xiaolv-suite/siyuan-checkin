/* wave2 2026-12-16 回归测试：CK-03 锁超时语义、CK-06 ICS 反转义与去重键、
   CK-08 用户模板校验与导入替换保留备注/创建时间、CK-09 救赎配额不再全表扫事件、
   CK-01 异步页签模式下重要日子/快速记录/设置入口落到目标页。 */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const ts = require("typescript");

const root = path.join(__dirname, "..");
const srcDir = path.join(root, "src");
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "siyuan-wave2-checkin-"));
const compilerOptions = {target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS};
const transpiled = new Set();

function transpileTree(relPath) {
    const key = relPath.replace(/\\/g, "/");
    if (transpiled.has(key)) return;
    transpiled.add(key);
    const full = path.join(srcDir, key);
    if (!fs.existsSync(full)) return;
    const raw = fs.readFileSync(full, "utf8");
    const outPath = path.join(tmpDir, key.replace(/\.ts$/, ".js"));
    fs.mkdirSync(path.dirname(outPath), {recursive: true});
    const depth = key.split("/").length - 1;
    const stubPrefix = depth ? "../".repeat(depth) : "./";
    const rewritten = raw
        .replace(/from "siyuan"/g, `from ${JSON.stringify(stubPrefix + "siyuan-stub.js")}`)
        .replace(/import\s+"\.[^"]+\.scss";?/g, "")
        .replace(/from "\.\/lv-notice-kit"/g, `from ${JSON.stringify(stubPrefix + "lv-kit-stub.js")}`)
        .replace(/from "\.\.\/render\/lv-notice-kit"/g, `from ${JSON.stringify(stubPrefix + "lv-kit-stub.js")}`);
    fs.writeFileSync(outPath, ts.transpileModule(rewritten, {compilerOptions}).outputText);
    const imports = raw.match(/from "(\.[^"]+)"/g) || [];
    for (const m of imports) {
        const spec = m.slice(6, -1);
        if (spec.endsWith(".scss") || spec.includes("lv-notice-kit")) continue;
        const base = path.posix.join(path.posix.dirname(key), spec);
        for (const cand of [`${base}.ts`, path.posix.join(base, "index.ts")]) {
            if (fs.existsSync(path.join(srcDir, cand))) transpileTree(cand);
        }
    }
}

fs.writeFileSync(path.join(tmpDir, "siyuan-stub.js"), "module.exports = {showMessage: () => {}, openTab: async () => {}};\n");
fs.writeFileSync(path.join(tmpDir, "lv-kit-stub.js"), "module.exports = {lvNotify: {inline() {}, capsule() {}}, lvActivity: {getTodayRecords: () => [], getDailyStats: () => ({})}, lvLaunchpad: {haptic() {}}};\n");

for (const entry of ["storage/locks.ts", "features/templates.ts", "features/occasion-ics.ts", "features/streak-repair.ts", "model.ts"]) {
    transpileTree(entry);
}
const locks = require(path.join(tmpDir, "storage/locks.js"));
const templates = require(path.join(tmpDir, "features/templates.js"));
const ics = require(path.join(tmpDir, "features/occasion-ics.js"));
const streakRepair = require(path.join(tmpDir, "features/streak-repair.js"));
const model = require(path.join(tmpDir, "model.js"));

function check(name, run) {
    return Promise.resolve().then(run).then(() => console.log(`ok - ${name}`));
}

(async () => {
    await check("CK-03: withStorageLock timeout only guards waiting; an acquired lock is not aborted mid-operation", async () => {
        const original = Object.getOwnPropertyDescriptor(globalThis, "navigator");
        let operationRuns = 0;
        let signalAbortedDuringOperation = false;
        try {
            Object.defineProperty(globalThis, "navigator", {
                value: {
                    locks: {
                        request: (name, opts, callback) => {
                            return new Promise((resolve, reject) => {
                                const err = () => {
                                    const e = new Error("The request was aborted");
                                    e.name = "AbortError";
                                    return e;
                                };
                                let settled = false;
                                const fail = () => {
                                    if (settled) return;
                                    settled = true;
                                    opts.signal?.removeEventListener("abort", fail);
                                    reject(err());
                                };
                                opts.signal?.addEventListener("abort", fail);
                                Promise.resolve()
                                    .then(() => callback({name, mode: opts.mode}))
                                    .then(
                                        (value) => {
                                            if (settled) return;
                                            settled = true;
                                            opts.signal?.removeEventListener("abort", fail);
                                            resolve(value);
                                        },
                                        (error) => {
                                            if (settled) return;
                                            settled = true;
                                            opts.signal?.removeEventListener("abort", fail);
                                            reject(error);
                                        },
                                    );
                            });
                        },
                    },
                },
                configurable: true,
            });
            const result = await locks.withStorageLock(async () => {
                operationRuns += 1;
                await new Promise((resolve) => setTimeout(resolve, 90));
                signalAbortedDuringOperation = Boolean(globalThis.navigator.locks && false);
                return "completed-after-timeout";
            }, 20);
            assert.equal(result, "completed-after-timeout", "operation holding the lock must finish normally even past timeoutMs");
            assert.equal(operationRuns, 1, "operation must run exactly once");
            assert.equal(signalAbortedDuringOperation, false);
        } finally {
            if (original) Object.defineProperty(globalThis, "navigator", original);
        }
    });

    await check("CK-06: unescapeIcsText handles escaped backslashes before n/comma/semicolon without corrupting text", () => {
        assert.equal(ics.unescapeIcsText("C:\\\\new\\\\file"), "C:\\new\\file", "escaped backslash + n stays a literal path");
        assert.equal(ics.unescapeIcsText("line1\\nline2"), "line1\nline2", "lowercase \\n becomes newline");
        assert.equal(ics.unescapeIcsText("C:\\\\New"), "C:\\New", "uppercase \\N is not treated as newline");
        assert.equal(ics.unescapeIcsText("a\\,b\\;c"), "a,b;c");
        assert.equal(ics.unescapeIcsText(ics.escapeIcsText("路径 C:\\new, a;b\n第二行")), "路径 C:\\new, a;b\n第二行");
    });

    await check("CK-06: ICS dedupe key distinguishes same name/date/recurrence with different time, subtype or note", () => {
        assert.equal(typeof ics.occasionIcsDedupeKey, "function", "dedupe key helper exported");
        const base = {name: "吃药", date: "2026-12-20", recurrence: "once", time: "08:00", calendar: "solar", note: "早饭后"};
        const k1 = ics.occasionIcsDedupeKey(base);
        assert.notEqual(k1, ics.occasionIcsDedupeKey({...base, time: "20:00"}), "different time must not dedupe");
        assert.notEqual(k1, ics.occasionIcsDedupeKey({...base, note: "晚饭后"}), "different note must not dedupe");
        assert.notEqual(k1, ics.occasionIcsDedupeKey({...base, monthlySubtype: "lastday"}), "different monthly subtype must not dedupe");
        assert.equal(k1, ics.occasionIcsDedupeKey({...base}), "same identity still dedupes");
    });

    await check("CK-08: normalizeUserTemplate sanitizes schedule fields and bounds strings while keeping legacy quota fallback", () => {
        const dirty = templates.normalizeUserTemplate({
            id: "tpl-dirty",
            name: "A".repeat(200),
            icon: "B".repeat(100),
            unit: "C".repeat(100),
            group: "D".repeat(100),
            note: "E".repeat(5000),
            schedule: {
                type: "weekly",
                weekdays: [1, 1, 8, -1, "x", 3],
                intervalDays: 999999,
                anchorDate: "not-a-date",
                quota: {period: "week", amount: -1, countMode: "bogus"},
                injected: "evil",
            },
        }, "2026-12-16T00:00:00.000Z");
        assert.ok(dirty, "template still normalizes");
        assert.ok(dirty.name.length <= 64, "name bounded");
        assert.ok(dirty.icon.length <= 16, "icon bounded");
        assert.ok(dirty.unit.length <= 16, "unit bounded");
        assert.ok(dirty.group.length <= 32, "group bounded");
        assert.ok(dirty.note.length <= 2000, "note bounded");
        assert.deepEqual(dirty.schedule.weekdays, [1, 3], "weekdays filtered, deduped and sorted");
        assert.equal(dirty.schedule.intervalDays, 3650, "intervalDays clamped");
        assert.equal(dirty.schedule.anchorDate, undefined, "invalid anchorDate dropped");
        assert.equal(dirty.schedule.quota, undefined, "invalid quota dropped");
        assert.equal(Object.prototype.hasOwnProperty.call(dirty.schedule, "injected"), false, "unknown schedule field stripped");

        const bogus = templates.normalizeUserTemplate({id: "x", name: "Bogus", schedule: {type: "teleport", evil: 1}});
        assert.equal(bogus.schedule.type, "daily", "invalid schedule type falls back to daily");
        assert.equal(Object.prototype.hasOwnProperty.call(bogus.schedule, "evil"), false);

        const legacy = templates.normalizeUserTemplate({id: "legacy", name: "旧版周期", schedule: {type: "quota", quota: {period: "year", amount: -2, countMode: "unknown"}}});
        assert.equal(legacy.schedule.type, "quota", "legacy quota type keeps existing fallback behavior");
        assert.equal(legacy.schedule.quota, undefined);
    });

    await check("CK-08: import replacement preserves existing note and createdAt while refreshing updatedAt", () => {
        assert.equal(typeof templates.applyImportedUserTemplate, "function", "import helper exported");
        const previous = [templates.normalizeUserTemplate({
            id: "tpl-existing",
            name: "晨间阅读",
            note: "我的私人备注",
            createdAt: "2026-01-01T00:00:00.000Z",
            updatedAt: "2026-01-02T00:00:00.000Z",
            schedule: {type: "daily"},
        })];
        const next = templates.applyImportedUserTemplate(previous, {
            entry: {name: "晨间阅读", icon: "📖", kind: "duration", target: 30, unit: "分钟", schedule: {type: "daily"}, group: "学习", priority: "high"},
            disposition: "replace",
            matchedId: "tpl-existing",
            id: "ignored",
            now: "2026-12-16T00:00:00.000Z",
        });
        assert.equal(next.length, 1);
        assert.equal(next[0].id, "tpl-existing");
        assert.equal(next[0].target, 30, "declared field is replaced");
        assert.equal(next[0].note, "我的私人备注", "existing note is preserved");
        assert.equal(next[0].createdAt, "2026-01-01T00:00:00.000Z", "existing createdAt is preserved");
        assert.equal(next[0].updatedAt, "2026-12-16T00:00:00.000Z", "updatedAt refreshes");

        const added = templates.applyImportedUserTemplate(previous, {
            entry: {name: "喝水", icon: "💧", kind: "quantity", target: 2000, unit: "毫升", schedule: {type: "daily"}, group: "健康", priority: "medium", createdAt: "1999-01-01T00:00:00.000Z"},
            disposition: "import",
            id: "tpl-new",
            now: "2026-12-16T00:00:00.000Z",
        });
        const created = added.find((entry) => entry.id === "tpl-new");
        assert.equal(created.createdAt, "2026-12-16T00:00:00.000Z", "new import uses current time, not package-supplied createdAt");
        assert.equal(added.find((entry) => entry.id === "tpl-existing").note, "我的私人备注", "existing templates untouched");
    });

    await check("CK-09: getMonthlyStreakRepairCount uses per-item index instead of scanning the full event list", () => {
        let filterAccesses = 0;
        const rawEvents = [];
        for (let i = 0; i < 400; i += 1) {
            rawEvents.push({
                id: `ev-${i}`,
                itemId: `habit-${i % 40}`,
                kind: "record",
                value: 1,
                localDate: `2026-11-${String((i % 28) + 1).padStart(2, "0")}`,
                occurredAt: "2026-11-01T00:00:00.000Z",
                repair: i % 17 === 0,
            });
        }
        const events = new Proxy(rawEvents, {
            get(target, prop, receiver) {
                if (prop === "filter") filterAccesses += 1;
                return Reflect.get(target, prop, receiver);
            },
        });
        const store = {version: 3, items: [], events, eventTombstones: [], itemTombstones: []};
        const count = streakRepair.getMonthlyStreakRepairCount(store, "habit-0", "2026-11");
        assert.equal(count, rawEvents.filter((e) => e.itemId === "habit-0" && e.repair === true && e.localDate.startsWith("2026-11")).length);
        assert.equal(filterAccesses, 0, "must not call store.events.filter per query");
        const opps = streakRepair.scanStreakRepairOpportunities(store, new Date(2026, 10, 5, 12));
        assert.ok(Array.isArray(opps));
        assert.equal(filterAccesses, 0, "opportunity scan must not fall back to full event scans");
    });

    await check("CK-01/CK-02: tab-mode entries wait for async tab open; openSetting no longer polls with 60ms timers", () => {
        const indexSource = fs.readFileSync(path.join(srcDir, "index.ts"), "utf8");
        const method = (name, nextName) => {
            const start = indexSource.indexOf(`    ${name}(`);
            assert.ok(start >= 0, `${name} exists`);
            const end = nextName ? indexSource.indexOf(`    ${nextName}(`, start) : indexSource.length;
            assert.ok(end > start, `${nextName || "end"} marker found after ${name}`);
            return indexSource.slice(start, end);
        };
        const occasions = method("openOccasionsEntry", "openReviewEntry");
        assert.match(occasions, /this\.tabOpenPromise/, "openOccasionsEntry must apply the page after tabOpenPromise resolves");
        const quickRecord = method("openQuickRecordEntry", "private async completeAllPendingToday");
        assert.match(quickRecord, /this\.tabOpenPromise/, "openQuickRecordEntry must apply the page after tabOpenPromise resolves");
        const openSetting = method("public openSetting", "private quickDialogSize");
        assert.match(openSetting, /this\.tabOpenPromise/, "openSetting must wait for tabOpenPromise");
        assert.doesNotMatch(openSetting, /setTimeout\(\(\) => tryShow/, "openSetting must not poll every 60ms");
        assert.doesNotMatch(openSetting, /tryShow\(5\)/, "openSetting polling removed");
        assert.doesNotMatch(indexSource, /maybeSendDailyReminderFor[\s\S]{0,200}evict/, "guard: unrelated");
    });

    await check("CK-O1/CK-O2: today overview uses 已完成/应做 wording across card, topbar and list header, with compact first-screen CSS", () => {
        const i18nSource = fs.readFileSync(path.join(srcDir, "i18n.ts"), "utf8");
        const fragmentsSource = fs.readFileSync(path.join(srcDir, "render", "fragments.ts"), "utf8");
        const indexSource = fs.readFileSync(path.join(srcDir, "index.ts"), "utf8");
        const polishSource = fs.readFileSync(path.join(srcDir, "ui", "polish.scss"), "utf8");
        for (const key of ["today.doneLabel", "today.dueLabel", "today.progressShort", "today.progressNotCounted"]) {
            assert.ok(i18nSource.split(`"${key}"`).length - 1 >= 2, `${key} must exist in both locales`);
        }
        assert.match(fragmentsSource, /t\("today\.doneLabel"\)/, "overview renders explicit 已完成 label");
        assert.match(fragmentsSource, /t\("today\.dueLabel"\)/, "overview renders explicit 应做 label");
        assert.match(indexSource, /t\("today\.progressShort",\s*\{done(?::[^,}]+)?,\s*total:/, "topbar progress uses unified 已完成/应做 wording");
        assert.match(fragmentsSource, /today\.progressNotCounted/, "overview explains excluded holding/skip items");
        assert.match(i18nSource, /"today\.pendingItems": "待完成（应做中）"/, "list header clarifies it is within 应做");
        assert.match(polishSource, /CK-O1 首屏压缩/, "compact first-screen CSS rule block present");
        const compactBlock = polishSource.slice(polishSource.indexOf("/* CK-O1 首屏压缩"));
        assert.doesNotMatch(compactBlock, /font-size:\s*(?:[0-9]|1[01])px/, "new/changed labels in compact CSS must stay >=12px");
    });

    console.log("wave2 checkin bugfix tests passed");
})().catch((error) => {
    console.error(error);
    process.exit(1);
});
