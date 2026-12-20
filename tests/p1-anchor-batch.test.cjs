/* CI-A-08 回归：锚点归属解析改为单次批量 SQL（最多 200 个 id）。
   覆盖：O(1) SQL、200 上限切片、转义/去重、乱序结果按原请求顺序映射、缺失 id 不缓存且不重试、
   失败/非 0 响应不阻塞渲染、teardown 后不写缓存。 */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

const root = path.resolve(__dirname, "..");
const indexSource = fs.readFileSync(path.join(root, "src", "index.ts"), "utf8");
const indexAst = ts.createSourceFile("index.ts", indexSource, ts.ScriptTarget.Latest, true);
const pluginClass = indexAst.statements.find((node) => ts.isClassDeclaration(node));
assert.ok(pluginClass, "plugin class must exist");
const member = pluginClass.members.find((node) => node.name && node.name.getText(indexAst) === "resolveAnchorDocsForRender");
assert.ok(member, "resolveAnchorDocsForRender must exist");
const hostCompiled = ts.transpileModule(`class AnchorHost {${member.getText(indexAst)}}`, {
    compilerOptions: {target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS},
}).outputText;
const AnchorHost = new Function(`${hostCompiled}; return AnchorHost;`)();

function makeHost(handler) {
    const host = new AnchorHost();
    host.disposed = false;
    host.disposing = false;
    host.acceptingOperations = true;
    host.anchorDocCache = new Map();
    host.anchorDocAttempted = new Set();
    host.calls = [];
    host.kernelPost = async (url, payload) => {
        host.calls.push({url, payload});
        return handler(url, payload);
    };
    return host;
}
const ids = (count, prefix = "20261202080000-") => Array.from({length: count}, (_, index) => `${prefix}${String(index).padStart(7, "0")}`);

(async () => {
    /* 1) 200 锚点 → 1 次 SQL；结果乱序返回仍按请求顺序映射。 */
    {
        const blockIds = ids(200);
        const rows = blockIds.map((id, index) => ({
            id,
            root_id: `doc-${index % 7}`,
            box: `nb-${index % 7}`,
        })).reverse();
        const host = makeHost(async () => ({code: 0, data: rows}));
        await host.resolveAnchorDocsForRender(blockIds);
        assert.equal(host.calls.length, 1, "200 anchors must resolve in one SQL request");
        assert.equal(host.calls[0].url, "/api/query/sql");
        const stmt = host.calls[0].payload.stmt;
        assert.match(stmt, /^SELECT id, root_id, box FROM blocks WHERE id IN \(/);
        assert.equal((stmt.match(/'\d{14}-\d{7}'/g) || []).length, 200, "query must include all 200 ids");
        assert.equal(host.anchorDocCache.size, 200);
        assert.deepEqual([...host.anchorDocCache.keys()], blockIds, "cache must be populated in original request order");
        for (let index = 0; index < blockIds.length; index += 1) {
            assert.deepEqual(host.anchorDocCache.get(blockIds[index]), {doc: `doc-${index % 7}`, notebook: `nb-${index % 7}`});
        }
        assert.equal(host.anchorDocAttempted.size, 200);
    }

    /* 2) 250 锚点只取前 200，超限 id 不进入 SQL、不标记 attempted。 */
    {
        const blockIds = ids(250);
        const host = makeHost(async () => ({code: 0, data: []}));
        await host.resolveAnchorDocsForRender(blockIds);
        assert.equal(host.calls.length, 1);
        const stmt = host.calls[0].payload.stmt;
        assert.ok(stmt.includes(`'${blockIds[0]}'`));
        assert.ok(stmt.includes(`'${blockIds[199]}'`));
        assert.equal(stmt.includes(blockIds[200]), false, "ids beyond the 200 cap must not be queried");
        assert.equal(host.anchorDocAttempted.size, 200);
        assert.equal(host.anchorDocCache.size, 0, "missing rows must not enter cache");
    }

    /* 3) 缺失 id 语义：不缓存但 attempted；重复调用不重复查询；新 id 只查新 id。 */
    {
        const blockIds = ids(3);
        const host = makeHost(async (_url, payload) => {
            const stmt = payload.stmt;
            const data = [];
            if (stmt.includes(blockIds[0])) data.push({id: blockIds[0], root_id: "doc-0", box: "nb-0"});
            if (stmt.includes(blockIds[2])) data.push({id: blockIds[2], root_id: "doc-2", box: "nb-2"});
            return {code: 0, data};
        });
        await host.resolveAnchorDocsForRender(blockIds);
        assert.equal(host.calls.length, 1);
        assert.deepEqual([...host.anchorDocCache.entries()], [
            [blockIds[0], {doc: "doc-0", notebook: "nb-0"}],
            [blockIds[2], {doc: "doc-2", notebook: "nb-2"}],
        ]);
        assert.equal(host.anchorDocCache.has(blockIds[1]), false, "missing id must stay uncached");
        assert.equal(host.anchorDocAttempted.has(blockIds[1]), true, "missing id is attempted (no retry until reload)");
        await host.resolveAnchorDocsForRender(blockIds);
        assert.equal(host.calls.length, 1, "already attempted ids must not trigger another SQL");
        const newId = "20261202080000-new0000";
        await host.resolveAnchorDocsForRender([newId]);
        assert.equal(host.calls.length, 2, "only new ids trigger a query");
        assert.equal(host.calls[1].payload.stmt.includes(blockIds[0]), false);
        assert.ok(host.calls[1].payload.stmt.includes(newId));
    }

    /* 4) 单引号转义 + 重复 id 去重。 */
    {
        const host = makeHost(async () => ({code: 0, data: [{id: "b'quote", root_id: "doc-q", box: "nb-q"}]}));
        await host.resolveAnchorDocsForRender(["b'quote", "b'quote"]);
        assert.equal(host.calls.length, 1);
        const stmt = host.calls[0].payload.stmt;
        assert.equal(stmt.includes("WHERE id IN ('b''quote')"), true, "single quotes must be escaped and duplicates deduplicated");
        assert.deepEqual(host.anchorDocCache.get("b'quote"), {doc: "doc-q", notebook: "nb-q"});
        assert.equal(host.anchorDocAttempted.size, 1);
    }

    /* 5) 非 0 响应/抛异常按未命中处理，不阻塞渲染；teardown 后不写缓存。 */
    {
        const hostErr = makeHost(async () => ({code: -1, msg: "boom", data: []}));
        await hostErr.resolveAnchorDocsForRender(["id-1"]);
        assert.equal(hostErr.anchorDocCache.size, 0);
        assert.equal(hostErr.anchorDocAttempted.has("id-1"), true);

        const hostThrow = makeHost(async () => { throw new Error("kernel down"); });
        await hostThrow.resolveAnchorDocsForRender(["id-2"]);
        assert.equal(hostThrow.anchorDocCache.size, 0);

        let release;
        const gate = new Promise((resolve) => { release = resolve; });
        const hostTeardown = makeHost(async () => {
            await gate;
            return {code: 0, data: [{id: "id-3", root_id: "doc-3", box: "nb-3"}]};
        });
        const pending = hostTeardown.resolveAnchorDocsForRender(["id-3"]);
        hostTeardown.acceptingOperations = false;
        release();
        await pending;
        assert.equal(hostTeardown.anchorDocCache.size, 0, "teardown during await must prevent cache mutation");
    }

    console.log("p1 anchor batch regression passed: single SQL for 200 anchors, capped/deduped/escaped, missing-id semantics preserved, teardown safe.");
})().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
