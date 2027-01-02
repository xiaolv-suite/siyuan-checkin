const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const ts = require("typescript");

const root = path.resolve(__dirname, "..");
const outDir = fs.mkdtempSync(path.join(os.tmpdir(), "lc-tp110-"));

(async () => {
    try {
        const src = fs.readFileSync(path.join(root, "src/render/core/lv-diary-callout.ts"), "utf8");
        const out = path.join(outDir, "lv-diary-callout.js");
        fs.writeFileSync(out, ts.transpileModule(src, {
            compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
        }).outputText);
        const mod = require(out);
        const {
            LV_FOOTPRINT_ATTR,
            LV_FOOTPRINT_DATE_ATTR,
            LV_FOOTPRINT_HASH_ATTR,
            parseFootprintCalloutMarkdown,
            hashFootprintManagedLines,
            upsertDiaryFootprint,
        } = mod;

        // Fake transport
        const docs = new Map();
        let seq = 0;
        const find = (id) => {
            for (const blocks of docs.values()) {
                const hit = blocks.find((b) => b.id === id);
                if (hit) return hit;
            }
            return null;
        };
        const transport = {
            async getChildBlocks(docId) {
                return (docs.get(docId) || []).map((b) => ({ id: b.id, type: "b", markdown: b.markdown, ial: "" }));
            },
            async getBlockAttrs(id) {
                const b = find(id);
                return b ? { ...b.attrs } : null;
            },
            async setBlockAttrs(id, attrs) {
                const b = find(id);
                for (const [k, v] of Object.entries(attrs)) {
                    if (v === null) delete b.attrs[k];
                    else b.attrs[k] = String(v);
                }
            },
            async getBlockKramdown(id) { return find(id)?.markdown ?? null; },
            async appendBlock(parentID, data) {
                const id = `blk-${++seq}`;
                docs.get(parentID).push({ id, markdown: data, attrs: {} });
                return [{ doOperations: [{ id }] }];
            },
            async updateBlock(id, data) {
                find(id).markdown = data;
                return { ok: true };
            },
        };
        docs.set("doc-diary", [{ id: "tpl-head", markdown: "# 2027-01-02 模板日记头", attrs: {} }]);

        const r1 = await upsertDiaryFootprint(transport, {
            docId: "doc-diary",
            date: "2027-01-02",
            entries: [{
                eventId: "checkin-1",
                date: "2027-01-02",
                time: "08:30",
                source: "siyuan-checkin",
                sourceLabel: "打卡",
                icon: "🏃",
                text: "晨跑 3km",
            }],
        });
        assert.equal(r1.ok, true);
        assert.equal(r1.created, true);
        const doc = docs.get("doc-diary");
        assert.equal(doc.length, 2);
        assert.equal(doc[0].markdown, "# 2027-01-02 模板日记头");
        const callout = doc[1];
        assert.equal(callout.attrs[LV_FOOTPRINT_ATTR], "1");
        assert.equal(callout.attrs[LV_FOOTPRINT_DATE_ATTR], "2027-01-02");
        assert.equal(callout.attrs.fold, "1");
        assert.equal((callout.markdown.match(/\[!info\]/g) || []).length, 1);
        assert.ok(callout.markdown.includes("08:30") && callout.markdown.includes("晨跑"));

        const r2 = await upsertDiaryFootprint(transport, {
            docId: "doc-diary",
            date: "2027-01-02",
            entries: [{ eventId: "contact-1", date: "2027-01-02", time: "09:15", source: "siyuan-contacts", sourceLabel: "人脉", text: "互动" }],
        });
        assert.equal(r2.updated, true);
        assert.equal(doc.length, 2, "同日只保留 1 个 Callout");
        assert.equal(doc[0].markdown, "# 2027-01-02 模板日记头");
        const parsed = parseFootprintCalloutMarkdown(callout.markdown);
        assert.equal(parsed.managedLines.length, 2);
        assert.equal(callout.attrs[LV_FOOTPRINT_HASH_ATTR], hashFootprintManagedLines(parsed.managedLines));

        // 手改托管行 fail-closed
        callout.markdown = callout.markdown.replace("晨跑 3km", "晨跑 3km（我改的）");
        const r3 = await upsertDiaryFootprint(transport, {
            docId: "doc-diary",
            date: "2027-01-02",
            entries: [{ eventId: "checkin-2", date: "2027-01-02", time: "10:00", source: "siyuan-checkin", text: "新条目" }],
        });
        assert.equal(r3.skippedUserEdited, true);
        assert.equal(r3.conflictReason, "user-edited");
        assert.ok(callout.markdown.includes("晨跑 3km（我改的）"));
        assert.equal(callout.markdown.includes("新条目"), false);

        // 业务接线与外置边界
        const service = fs.readFileSync(path.join(root, "src/render/diary-footprint-service.ts"), "utf8");
        assert.ok(service.includes('from "./core/lv-diary-callout"'));
        assert.ok(service.includes("createLvDiaryCalloutPostTransport(postFn)"));
        assert.ok(service.includes("upsertDiaryFootprint(transport"));
        assert.ok(service.includes("buildCheckinFootprintEntries("));
        const indexSrc = fs.readFileSync(path.join(root, "src/index.ts"), "utf8");
        assert.ok(indexSrc.includes('from "./render/diary-footprint-service"'));
        assert.ok(indexSrc.includes("void aggregateTodayDiaryFootprint();"));
        console.log("✓ t-p1-10-checkin-diary-callout.test.cjs: 投影原语/单 Callout 聚合/手改保护/模板头零覆写/业务接线 全部通过");
    } finally {
        try { fs.rmSync(outDir, { recursive: true, force: true }); } catch {}
    }
})().catch((err) => {
    console.error(err);
    process.exit(1);
});
