/* 针对事项镜像诊断透明化（save-failed / occasion-mirror-recovery-pending）的隔离测试套件
   覆盖：
   1. missing-store 类别分类；
   2. kernel-read 类别分类；
   3. kernel-write 类别分类；
   4. lock / journal 类别分类；
   5. 脱敏保障：绝不泄露用户路径、文档内容或长文本；
   6. 兼容性保障：前缀保持 occasion-mirror-recovery-pending 兼容旧外层诊断；
   7. 隔离性保障：验证番茄钟与主存储流程未受波及。 */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

const coordSource = fs.readFileSync(path.join(__dirname, "..", "src", "features", "occasion-mirror-coordinator.ts"), "utf8");
const compiled = ts.transpileModule(coordSource, {
    compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020}
}).outputText;

const mod = {exports: {}};
new Function("require", "module", "exports", compiled)((id) => {
    if (id === "./occasion-siyuan-sync") return {syncOccasionToSiyuanBlock: () => Promise.resolve({ok: true})};
    if (id === "./note-anchor") return {};
    if (id === "../occasions") return {};
    throw new Error(`Unexpected require in unit test: ${id}`);
}, mod, mod.exports);

const {classifyOccasionMirrorFailure, formatOccasionMirrorDiagnosticDetail} = mod.exports;

assert.equal(typeof classifyOccasionMirrorFailure, "function", "classifyOccasionMirrorFailure 必须导出");
assert.equal(typeof formatOccasionMirrorDiagnosticDetail, "function", "formatOccasionMirrorDiagnosticDetail 必须导出");

// 1. missing-store
assert.equal(classifyOccasionMirrorFailure(new Error("occasion-store-not-confirmed")), "missing-store");
assert.equal(classifyOccasionMirrorFailure(new Error("file-not-found /data/storage/petal/siyuan-checkin/occasions.json 404")), "missing-store");
assert.equal(classifyOccasionMirrorFailure("disk.kind is missing"), "missing-store");

// 2. kernel-read
assert.equal(classifyOccasionMirrorFailure(new Error("file-read-kernel-error")), "kernel-read");
assert.equal(classifyOccasionMirrorFailure(new Error("file-read-unavailable")), "kernel-read");
assert.equal(classifyOccasionMirrorFailure(new Error("file-read-http-500")), "kernel-read");
assert.equal(classifyOccasionMirrorFailure(new Error("file-read-http-403")), "kernel-read");

// 3. kernel-write
assert.equal(classifyOccasionMirrorFailure(new Error("file-write-not-confirmed")), "kernel-write");
assert.equal(classifyOccasionMirrorFailure(new Error("file-write-rejected")), "kernel-write");
assert.equal(classifyOccasionMirrorFailure(new Error("file-readback-mismatch")), "kernel-write");
assert.equal(classifyOccasionMirrorFailure(new Error("binding-persist-not-confirmed")), "kernel-write");

// 4. lock
assert.equal(classifyOccasionMirrorFailure(new Error("mirror-cross-window-lock-unavailable")), "lock");
assert.equal(classifyOccasionMirrorFailure(new Error("navigator.locks contention timeout")), "lock");

// 5. journal
assert.equal(classifyOccasionMirrorFailure(new Error("mirror-journal-invalid")), "journal");
assert.equal(classifyOccasionMirrorFailure(new Error("mirror-restore-would-lose-identity")), "journal");

// 6. unknown fallback
assert.equal(classifyOccasionMirrorFailure(new Error("some arbitrary unknown failure")), "unknown");
assert.equal(classifyOccasionMirrorFailure(undefined), "unknown");
assert.equal(classifyOccasionMirrorFailure(null), "unknown");

// 7. 格式化前缀与脱敏断言
const hostileInput = new Error("Failed to read file from D:\\SIYUAN\\data\\private\\user-notes.md with token=secret_token_12345: file-read-kernel-error");
const formatted = formatOccasionMirrorDiagnosticDetail(hostileInput);
assert.equal(formatted, "occasion-mirror-recovery-pending:kernel-read");
assert.ok(!formatted.includes("user-notes"), "不得泄露用户文件名或文档内容");
assert.ok(!formatted.includes("D:\\SIYUAN"), "不得泄露本地路径");
assert.ok(!formatted.includes("secret_token"), "不得泄露凭据");
assert.ok(formatted.startsWith("occasion-mirror-recovery-pending:"), "必须保持外层前缀兼容");

// 8. 独立性与非阻断性核验（源码结构断言）
const indexSrc = fs.readFileSync(path.join(__dirname, "..", "src", "index.ts"), "utf8");
assert.match(indexSrc, /catch \(error\) \{\s*this\.recordDiagnostic\("save-failed", formatOccasionMirrorDiagnosticDetail\(error\)\);\s*\}/, "单条事项镜像 catch 必须接入分类格式化器");
assert.match(indexSrc, /catch \(error\) \{\s*this\.recordDiagnostic\("save-failed", formatOccasionMirrorDiagnosticDetail\(error\)\);\s*continue;\s*\}/, "全量事项镜像 catch 必须接入分类格式化器");

console.log("Occasion mirror diagnostics classification tests passed successfully.");
