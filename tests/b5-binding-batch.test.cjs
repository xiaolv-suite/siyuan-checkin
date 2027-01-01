/* 12.75 B5 回归：绑定块元数据查询按 ≤50 分批并显式 LIMIT，防御内核 /api/query/sql 默认 64 行截断。
   覆盖：>64 绑定（130）分 3 批全量返回、每批 ≤50 且 LIMIT 50、单引号转义/去重、空输入不查询、
   非 0/畸形响应语义保持不变。 */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

const root = path.resolve(__dirname, "..");
const indexSource = fs.readFileSync(path.join(root, "src", "index.ts"), "utf8");
const indexAst = ts.createSourceFile("index.ts", indexSource, ts.ScriptTarget.Latest, true);
const pluginClass = indexAst.statements.find((node) => ts.isClassDeclaration(node));
assert.ok(pluginClass, "plugin class must exist");
const member = pluginClass.members.find((node) => node.name && node.name.getText(indexAst) === "readBindingBlocks");
assert.ok(member, "readBindingBlocks must exist");
const hostCompiled = ts.transpileModule(`class BindingHost {${member.getText(indexAst)}}`, {
    compilerOptions: {target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS},
}).outputText;
const BindingHost = new Function("t", `${hostCompiled}; return BindingHost;`)((key) => key);

function makeHost(handler) {
    const host = new BindingHost();
    host.calls = [];
    host.kernelPost = async (url, payload) => {
        host.calls.push({url, payload});
        return handler(url, payload);
    };
    return host;
}

const ids = (count, prefix = "20261202080000-") => Array.from({length: count}, (_, index) => `${prefix}${String(index).padStart(7, "0")}`);

/* 模拟思源内核：无 LIMIT 默认只回 64 行，带 LIMIT n 时按 n 截断。 */
function kernelSql(stmt, rowsByRequest) {
    const requested = [...stmt.matchAll(/'((?:[^']|'')*)'/g)].map((match) => match[1].replace(/''/g, "'"));
    const limitMatch = stmt.match(/\bLIMIT\s+(\d+)\s*$/i);
    const rows = rowsByRequest(requested, stmt);
    const cap = limitMatch ? Number(limitMatch[1]) : 64;
    return rows.slice(0, cap);
}

(async () => {
    /* 1) 130 绑定（>64）→ 3 批（50+50+30），每批显式 LIMIT 50，模拟内核 64 行上限仍全量返回。 */
    {
        const blockIds = ids(130);
        const host = makeHost(async (url, payload) => {
            assert.equal(url, "/api/query/sql");
            const stmt = payload.stmt;
            const requested = [...stmt.matchAll(/'(\d{14}-\d{7})'/g)].map((match) => match[1]);
            assert.ok(requested.length > 0 && requested.length <= 50, `each batch must request <=50 ids, got ${requested.length}`);
            assert.match(stmt, /LIMIT 50$/, "each batch SQL must carry an explicit LIMIT 50");
            const rows = kernelSql(stmt, () => requested.map((id) => ({
                id,
                root_id: `doc-${id}`,
                type: "d",
                hpath: `/docs/${id}`,
                content: `Doc ${id}`,
            })).reverse());
            return {code: 0, data: rows};
        });
        const blocks = await host.readBindingBlocks(blockIds);
        assert.equal(host.calls.length, 3, "130 bindings must split into 3 batches (50+50+30)");
        assert.equal(blocks.length, 130, "all >64 bindings must be returned without kernel truncation");
        assert.deepEqual(new Set(blocks.map((block) => block.id)), new Set(blockIds));
        assert.ok(blocks.every((block) => block.content === `Doc ${block.id}` && block.type === "d"));
    }

    /* 2) 单引号转义 + 重复/空 id 去重与过滤。 */
    {
        const host = makeHost(async (_url, payload) => ({
            code: 0,
            data: [{id: "b'quote", root_id: "doc-q", type: "p", hpath: "/q", content: ""}],
        }));
        const blocks = await host.readBindingBlocks(["b'quote", "b'quote", ""]);
        assert.equal(host.calls.length, 1);
        const stmt = host.calls[0].payload.stmt;
        assert.equal(stmt.includes("WHERE id IN ('b''quote') LIMIT 50"), true, "quotes must be escaped and duplicates deduplicated");
        assert.equal(blocks.length, 1);
        assert.equal(blocks[0].id, "b'quote");
    }

    /* 3) 空输入不触发 SQL；错误响应/畸形行保持 bind.statusError 语义。 */
    {
        const host = makeHost(async () => ({code: 0, data: []}));
        assert.deepEqual(await host.readBindingBlocks([]), []);
        assert.equal(host.calls.length, 0, "empty ids must not query kernel");

        for (const response of [{code: -1, data: []}, {code: 0, data: null}, {code: 0, data: [{id: 123}]}]) {
            const badHost = makeHost(async () => response);
            await assert.rejects(() => badHost.readBindingBlocks(["20261202080000-abcdef0"]), /bind\.statusError/);
        }
    }

    console.log("B5 binding batch regression passed: <=50 chunks with LIMIT 50, >64 bindings complete, escaping/error semantics preserved.");
})().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
