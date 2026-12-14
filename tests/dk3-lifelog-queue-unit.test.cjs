/* DK3（doc#168 v5）单元回放：拆分后的 LifeLog 队列闸门可脱离主入口单独验证失败分支。
   钉住四个与拆分前一致的语义：
   1. 取消判定发生在轮到执行时，而不是入队时；
   2. 撤销标记命中时同时清理 pending / undone；
   3. 卸载判定发生在轮到执行时；
   4. 单次写入失败被吞掉，后续队列继续执行。 */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const ts = require("typescript");

const root = path.join(__dirname, "..");
const output = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "siyuan-dk3-unit-")), "lifelog-queue.js");
fs.writeFileSync(output, ts.transpileModule(
    fs.readFileSync(path.join(root, "src", "features", "lifelog-queue.ts"), "utf8"),
    {compilerOptions: {target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS}},
).outputText, "utf8");
const {enqueuePendingLifelogWrite} = require(output);

const deferred = () => {
    let resolve;
    const promise = new Promise((done) => { resolve = done; });
    return {promise, resolve};
};

(async () => {
    /* 1. 取消在入队后、执行前生效。 */
    const gate = deferred();
    const pending = new Map();
    const undone = new Set();
    const written = [];
    const entry = {cancelled: false};
    pending.set("cancelled", entry);
    let tail = enqueuePendingLifelogWrite(
        gate.promise,
        {pending, undone},
        "cancelled",
        entry,
        () => false,
        async () => { written.push("cancelled"); },
    );
    entry.cancelled = true;
    gate.resolve();
    await tail;
    assert.deepEqual(written, [], "cancelled entry is skipped when its turn arrives");
    assert.equal(pending.has("cancelled"), false, "cancelled entry clears pending state");

    /* 2. 撤销标记命中时清理 pending 与 undone。 */
    pending.set("undone", {cancelled: false});
    undone.add("undone");
    tail = enqueuePendingLifelogWrite(
        tail,
        {pending, undone},
        "undone",
        {cancelled: false},
        () => false,
        async () => { written.push("undone"); },
    );
    await tail;
    assert.deepEqual(written, [], "undone entry is skipped");
    assert.equal(pending.has("undone"), false, "undone entry clears pending state");
    assert.equal(undone.has("undone"), false, "undone entry clears its marker");

    /* 3. 卸载判定同样发生在轮到执行时。 */
    let stopped = false;
    pending.set("stopped", {cancelled: false});
    tail = enqueuePendingLifelogWrite(
        tail,
        {pending, undone},
        "stopped",
        {cancelled: false},
        () => stopped,
        async () => { written.push("stopped"); },
    );
    stopped = true;
    await tail;
    assert.deepEqual(written, [], "stopped entry is skipped at execution time");
    assert.equal(pending.has("stopped"), false, "stopped entry clears pending state");

    /* 4. 写入失败被吞掉，且不阻断后续写入。 */
    pending.set("fail", {cancelled: false});
    pending.set("after", {cancelled: false});
    tail = enqueuePendingLifelogWrite(
        tail,
        {pending, undone},
        "fail",
        {cancelled: false},
        () => false,
        async () => { throw new Error("simulated write failure"); },
    );
    tail = enqueuePendingLifelogWrite(
        tail,
        {pending, undone},
        "after",
        {cancelled: false},
        () => false,
        async () => { written.push("after"); },
    );
    await tail;
    assert.deepEqual(written, ["after"], "failure does not block the next queued write");
    assert.equal(pending.has("fail"), false, "failed write still clears pending state");
    assert.equal(pending.has("after"), false, "successful write clears pending state");

    /* 5. 串行顺序：后一写入必须等前一同队列轮次完成。 */
    const order = [];
    let releaseFirst;
    const firstDone = new Promise((resolve) => { releaseFirst = resolve; });
    pending.set("first", {cancelled: false});
    pending.set("second", {cancelled: false});
    tail = enqueuePendingLifelogWrite(tail, {pending, undone}, "first", {cancelled: false}, () => false, async () => {
        order.push("first-start");
        await firstDone;
        order.push("first-end");
    });
    tail = enqueuePendingLifelogWrite(tail, {pending, undone}, "second", {cancelled: false}, () => false, async () => {
        order.push("second");
    });
    await new Promise((resolve) => setImmediate(resolve));
    assert.deepEqual(order, ["first-start"], "second write waits for the first queue turn");
    releaseFirst();
    await tail;
    assert.deepEqual(order, ["first-start", "first-end", "second"], "queue keeps FIFO order");

    fs.rmSync(path.dirname(output), {recursive: true, force: true});
    console.log("DK3 LifeLog queue unit replay passed: execution-time cancel/undo/stop, failure isolation and FIFO order.");
})().catch((error) => {
    console.error(error);
    fs.rmSync(path.dirname(output), {recursive: true, force: true});
    process.exitCode = 1;
});
