/* K-03（C-01）：打卡日记失败 reason → i18n 映射
   - 约 10+ 个 reason 键在 zhCN/enUS 双字典均存在且非空/非同一中文
   - showJournalTargetFailure / journal.writeFailed 保留真实原因（映射后展示），不再一律吞成「未绑定目标文档」
   - 加密本中文原因原样保留；空原因仍回退 msg.diaryNotBound；未知原始原因不被吞掉 */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

const root = path.join(__dirname, "..");
const i18nSource = fs.readFileSync(path.join(root, "src", "i18n.ts"), "utf8");
const indexSource = fs.readFileSync(path.join(root, "src", "index.ts"), "utf8");

function dictBody(name) {
    const m = new RegExp(`const ${name}: Dict = \\{([\\s\\S]*?)\\n\\};`).exec(i18nSource);
    assert.ok(m, `i18n.ts 必须声明 const ${name}: Dict`);
    return m[1];
}
const zhBody = dictBody("zhCN");
const enBody = dictBody("enUS");
const getVal = (body, key) => {
    const m = new RegExp(`"${key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}"\\s*:\\s*"((?:[^"\\\\]|\\\\.)*)"`).exec(body);
    return m ? m[1] : null;
};

const REASON_KEYS = [
    "journal.reason.cross-day-sync-in-progress",
    "journal.reason.cross-day-sync-stale",
    "journal.reason.cross-day-ambiguous-same-day",
    "journal.reason.cross-day-ancestor-ambiguous",
    "journal.reason.cross-day-same-day-count-failed",
    "journal.reason.cross-day-ancestor-verify-failed",
    "journal.reason.cross-day-create-failed",
    "journal.reason.cross-day-target-conflict",
    "journal.reason.cross-day-generic",
    "journal.reason.midnight-crossed",
    "journal.reason.daily-resolve-failed",
    "journal.reason.doc-not-found",
    "journal.reason.notebook-not-found",
    "journal.reason.notebook-query-failed",
];

for (const key of REASON_KEYS) {
    const zh = getVal(zhBody, key);
    const en = getVal(enBody, key);
    assert.ok(zh && zh.trim(), `zhCN 缺少 ${key}`);
    assert.ok(en && en.trim(), `enUS 缺少 ${key}`);
    assert.notEqual(zh, en, `${key} 英文值不得直接复制中文`);
    assert.equal(/[\u4e00-\u9fff]/.test(en), false, `${key} 英文值不得含中文`);
}
assert.match(getVal(zhBody, "journal.reason.cross-day-sync-in-progress"), /同步/, "同步中文案必须可读");
assert.match(getVal(enBody, "journal.reason.cross-day-sync-in-progress"), /sync/i, "同步中英文案必须可读");

/* 提取 index.ts 中 showJournalTargetFailure + journalFailureReasonText 真实源码执行 */
const start = indexSource.indexOf("    /** 用户可见的日记目标失败");
const end = indexSource.indexOf("    /* T-1465", start);
assert.ok(start >= 0 && end > start, "失败原因映射源码必须可提取");
const snippet = ts.transpileModule(`class JournalFailHost {
${indexSource.slice(start, end)}
}`, { compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS } }).outputText;
const messages = [];
const t = (key) => (REASON_KEYS.includes(key) || key === "msg.diaryNotBound") ? `T:${key}` : key;
const Host = new Function("t", "showMessage", "isEncryptedNotebookBlockedText", `${snippet}\nreturn JournalFailHost;`)(
    t,
    (m) => messages.push(m),
    (text) => /加密/.test(String(text)),
);
const host = new Host();
const call = (reason) => { messages.length = 0; host.showJournalTargetFailure(reason); return messages[0]; };
assert.equal(call("cross-day-sync-in-progress"), "T:journal.reason.cross-day-sync-in-progress", "跨天同步中必须映射 i18n");
assert.equal(call("cross-day-sync-stale"), "T:journal.reason.cross-day-sync-stale", "跨天同步陈旧必须映射 i18n");
assert.equal(call("cross-day-ambiguous-same-day"), "T:journal.reason.cross-day-ambiguous-same-day", "同日歧义必须映射 i18n");
assert.equal(call("cross-day-ancestor-ambiguous"), "T:journal.reason.cross-day-ancestor-ambiguous", "祖先目录歧义必须映射 i18n");
assert.equal(call("cross-day-same-day-count-failed"), "T:journal.reason.cross-day-same-day-count-failed", "当日数量核对失败必须映射 i18n");
assert.equal(call("cross-day-ancestor-verify-failed"), "T:journal.reason.cross-day-ancestor-verify-failed", "路径校验失败必须映射 i18n");
assert.equal(call("cross-day-create-failed"), "T:journal.reason.cross-day-create-failed", "跨日建档失败必须映射 i18n");
assert.equal(call("cross-day-target-conflict"), "T:journal.reason.cross-day-target-conflict", "目标冲突必须映射 i18n");
assert.equal(call("midnight-crossed"), "T:journal.reason.midnight-crossed", "跨午夜必须映射 i18n");
assert.equal(call("daily-resolve-failed"), "T:journal.reason.daily-resolve-failed", "今日日记定位失败必须映射 i18n");
assert.equal(call("doc-not-found"), "T:journal.reason.doc-not-found", "目标文档不存在必须映射 i18n");
assert.equal(call("notebook-not-found"), "T:journal.reason.notebook-not-found", "普通失败保留真实原因");
assert.equal(call("notebook-query-failed"), "T:journal.reason.notebook-query-failed", "笔记本查询失败必须映射 i18n");
assert.equal(call("cross-day-some-future-code"), "T:journal.reason.cross-day-generic", "未知 cross-day-* 代码兜底到通用可读文案");
assert.equal(call("invalid-cross-day-target"), "T:journal.reason.cross-day-generic", "非法跨日目标兜底到通用可读文案");
assert.equal(call("ambiguous-same-day-docs"), "T:journal.reason.cross-day-ambiguous-same-day", "同日多篇别名归并到同日歧义文案");
assert.equal(call(""), "T:msg.diaryNotBound", "空原因仍回退未绑定文案");
assert.equal(call("加密笔记本禁止写入"), "加密笔记本禁止写入", "加密本原因原样保留");
assert.equal(call("some-raw-kernel-reason"), "some-raw-kernel-reason", "未知真实原因不得吞成未绑定");

/* journal.writeFailed 必须走映射函数而非裸 reason code */
assert.match(indexSource, /showMessage\(result\.ok \? t\("journal\.written"[^\n]*journalFailureReasonText\([^)]*result\.reason\)/, "问卷日记失败提示必须经过 reason → i18n 映射");
assert.match(indexSource, /resolveOrCreateTodayDailyNoteResult/, "今日日记定位需读取 rich result");
assert.match(indexSource, /resolved\?\.isSyncing[\s\S]{0,200}cross-day-sync-in-progress/, "同步中失败需回传稳定 reason");
assert.match(indexSource, /resolved\?\.isSyncStale[\s\S]{0,200}cross-day-sync-stale/, "同步陈旧失败需回传稳定 reason");
assert.match(indexSource, /resolved\?\.isAmbiguousSameDay[\s\S]{0,200}cross-day-ambiguous-same-day/, "同日歧义失败需回传稳定 reason");
assert.match(indexSource, /resolved\?\.isAmbiguousAncestor[\s\S]{0,200}cross-day-ancestor-ambiguous/, "祖先目录歧义失败需回传稳定 reason");
assert.match(indexSource, /reason = dateKey\(getNow\(\)\) !== todayKey \? "midnight-crossed" : ""/, "创建期间跨过午夜需回传 midnight-crossed");

console.log("journal-failure-reason-i18n checks passed");
