const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const ts = require("typescript");

/* OPT-02 L0（topic#111 / doc#161 v3）行为守门：
   删事件后的 LifeLog 对账必须覆盖即时撤销、回顾撤销与 v5 externalRef 撤销；
   折叠块只减一行（updateBlock 重算），归零才删块；冷启动无内存映射也能按属性找回块。 */

const root = path.join(__dirname, "..");
const sourceRoot = path.join(root, "src");
const outputRoot = fs.mkdtempSync(path.join(os.tmpdir(), "siyuan-checkin-opt02-lifelog-"));
const transpile = (relative) => {
    const source = fs.readFileSync(path.join(sourceRoot, relative), "utf8");
    const destination = path.join(outputRoot, relative.replace(/\.ts$/, ".js"));
    fs.mkdirSync(path.dirname(destination), {recursive: true});
    fs.writeFileSync(destination, ts.transpileModule(source, {
        compilerOptions: {target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS},
    }).outputText, "utf8");
};
for (const filename of [
    "date-keys.ts", "record-step.ts", "quota.ts", "rules.ts", "model.ts",
    "render/core/lv-ial.ts", "render/core/lv-bounded-log.ts", "render/core/lv-host-readonly.ts",
    "features/lifelog-append.ts", "features/lifelog-reconcile.ts",
]) transpile(filename);

const model = require(path.join(outputRoot, "model.js"));
const {reconcileLifelogOnEventsRemoved} = require(path.join(outputRoot, "features", "lifelog-reconcile.js"));

const today = new Date();
const todayKey = model.dateKey(today);
const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
const yesterdayKey = model.dateKey(yesterday);

const makeItem = (id, name) => ({
    id, name, icon: "", kind: "binary", target: 1, unit: "次", direction: "atLeast",
    schedule: {type: "daily"}, createdAt: new Date(2026, 0, 1).toISOString(), updatedAt: new Date(2026, 0, 1).toISOString(),
    createdDate: "2026-01-01", revisions: [], archivePeriods: [],
});
const readItem = makeItem("read", "阅读");
const runItem = makeItem("run", "晨跑");
const makeStore = (events = []) => ({version: 3, profile: {name: "T", avatar: "", bio: ""}, items: [readItem, runItem], events, eventTombstones: []});
const makeEvent = (id, itemId, localDate, time, value = 10, kind = "checkin") => ({
    id, itemId, occurredAt: new Date(`${localDate}T${time}:00`).toISOString(), localDate,
    value, unit: "分钟", kind, source: "manual",
});

function createHarness(initialBlocks) {
    const blocks = new Map(initialBlocks.map((block) => [block.id, {...block, attrs: {...block.attrs}, edits: 0}]));
    const calls = {deleted: [], updated: [], attrs: []};
    const adapter = {
        async listBlocksByEventId(docId, eventId) {
            return [...blocks.values()].filter((block) => block.docId === docId && block.attrs["custom-lv-event-id"] === eventId).map((block) => block.id);
        },
        async listBlocksByItemDate(docId, itemId, date) {
            return [...blocks.values()].filter((block) => block.docId === docId
                && block.attrs["custom-lv-checkin-item-id"] === itemId
                && block.attrs["custom-lv-checkin-date"] === date).map((block) => block.id);
        },
        async readBlock(blockId) {
            const block = blocks.get(blockId);
            return block ? {attrs: {...block.attrs}, content: block.content} : undefined;
        },
        async deleteBlock(blockId) {
            if (!blocks.delete(blockId)) return false;
            calls.deleted.push(blockId);
            return true;
        },
        async updateBlock(blockId, markdown) {
            const block = blocks.get(blockId);
            if (!block) return false;
            block.content = markdown;
            block.edits += 1;
            calls.updated.push(blockId);
            return true;
        },
        async setBlockAttrs(blockId, attrs) {
            const block = blocks.get(blockId);
            if (!block) return false;
            Object.assign(block.attrs, attrs);
            calls.attrs.push({blockId, attrs: {...attrs}});
            return true;
        },
    };
    return {blocks, calls, adapter, resolveDocId: async () => "doc-diary"};
}

(async () => {
    /* 1) 折叠块：撤掉最后一条 → 重算为单行，不删块、不丢更早的记录。 */
    const first = makeEvent("event-1", "read", todayKey, "08:00", 10);
    const second = makeEvent("event-2", "read", todayKey, "20:00", 10);
    const folded = {
        id: "block-folded", docId: "doc-diary",
        attrs: {
            "custom-lv-event-id": second.id,
            "custom-lv-checkin-item-id": readItem.id,
            "custom-lv-checkin-date": todayKey,
            "custom-lv-checkin-val": "20",
            "custom-lv-checkin-folded": "true",
        },
        content: "20:00 阅读：10分钟（今日累计 2 次）\n",
    };
    /* 调用方先完成 removeEvents：对账看到的 store 已不含被删事件。 */
    const foldedStore = makeStore([first]);
    const foldedHarness = createHarness([folded]);
    const foldedResult = await reconcileLifelogOnEventsRemoved([second], {
        store: foldedStore, resolveDocId: foldedHarness.resolveDocId, adapter: foldedHarness.adapter,
    });
    assert.deepEqual(foldedResult.deletedBlockIds, [], "a folded block with remaining events must not be deleted");
    assert.deepEqual(foldedResult.updatedBlockIds, ["block-folded"], "the folded block is recomputed in place");
    const foldedBlock = foldedHarness.blocks.get("block-folded");
    assert.match(foldedBlock.content, /08:00 阅读：10分钟/, "remaining event keeps its own time and value");
    assert.ok(!foldedBlock.content.includes("今日累计"), "one remaining check-in is rendered as a single line");
    assert.equal(foldedBlock.attrs["custom-lv-event-id"], first.id, "the block now points at the remaining event");
    assert.equal(foldedBlock.attrs["custom-lv-checkin-val"], "10", "aggregate value is recomputed");

    /* 2) 折叠块归零 → 删块。 */
    const bothHarness = createHarness([folded]);
    const bothResult = await reconcileLifelogOnEventsRemoved([first, second], {
        store: makeStore([]), resolveDocId: bothHarness.resolveDocId, adapter: bothHarness.adapter,
    });
    assert.deepEqual(bothResult.deletedBlockIds, ["block-folded"], "the block is deleted once no event remains");

    /* 3) 单行块：撤掉即删块。 */
    const single = {
        id: "block-single", docId: "doc-diary",
        attrs: {"custom-lv-event-id": first.id, "custom-lv-checkin-item-id": readItem.id, "custom-lv-checkin-date": todayKey},
        content: "08:00 阅读：10分钟\n",
    };
    const singleHarness = createHarness([single]);
    const singleResult = await reconcileLifelogOnEventsRemoved([first], {
        store: makeStore([]), resolveDocId: singleHarness.resolveDocId, adapter: singleHarness.adapter,
    });
    assert.deepEqual(singleResult.deletedBlockIds, ["block-single"], "a single-event line is deleted with its event");

    /* 4) 跳过事件块：即使同日还有主动记录也只删这一块。 */
    const skipEvent = makeEvent("event-skip", "run", todayKey, "09:00", 0, "skip");
    const skipBlock = {
        id: "block-skip", docId: "doc-diary",
        attrs: {
            "custom-lv-event-id": skipEvent.id, "custom-lv-checkin-item-id": runItem.id,
            "custom-lv-checkin-date": todayKey, "custom-lv-checkin-kind": "skip",
        },
        content: "09:00 晨跑：(跳过) 主动跳过\n",
    };
    const skipHarness = createHarness([skipBlock]);
    const skipResult = await reconcileLifelogOnEventsRemoved([skipEvent], {
        store: makeStore([first]), resolveDocId: skipHarness.resolveDocId, adapter: skipHarness.adapter,
    });
    assert.deepEqual(skipResult.deletedBlockIds, ["block-skip"], "skip blocks never absorb other events");

    /* 5) 冷启动：无内存映射时按 item/date 属性找回折叠块并重算。 */
    const removedRestartEvent = makeEvent("event-b", "read", yesterdayKey, "21:30", 5);
    const restart = makeStore([makeEvent("event-a", "read", yesterdayKey, "07:30", 5)]);
    const restartBlock = {
        id: "block-restart", docId: "doc-diary",
        attrs: {
            "custom-lv-event-id": "event-b", "custom-lv-checkin-item-id": readItem.id,
            "custom-lv-checkin-date": yesterdayKey, "custom-lv-checkin-folded": "true", "custom-lv-checkin-val": "10",
        },
        content: "21:30 阅读：5分钟（今日累计 2 次）\n",
    };
    const restartHarness = createHarness([restartBlock]);
    const restartResult = await reconcileLifelogOnEventsRemoved([removedRestartEvent], {
        store: restart, resolveDocId: restartHarness.resolveDocId, adapter: restartHarness.adapter,
    });
    assert.deepEqual(restartResult.updatedBlockIds, ["block-restart"], "restart has no in-memory map; SQL attributes still locate the block");
    assert.match(restartHarness.blocks.get("block-restart").content, /07:30 阅读：5分钟/);

    /* 6) 无关块不动。 */
    const otherBlock = {
        id: "block-other", docId: "doc-diary",
        attrs: {"custom-lv-event-id": "event-other", "custom-lv-checkin-item-id": runItem.id, "custom-lv-checkin-date": todayKey},
        content: "10:00 晨跑：完成\n",
    };
    const otherHarness = createHarness([otherBlock]);
    const otherResult = await reconcileLifelogOnEventsRemoved([first], {
        store: makeStore([first]), resolveDocId: otherHarness.resolveDocId, adapter: otherHarness.adapter,
    });
    assert.deepEqual(otherResult.deletedBlockIds, [], "blocks for other events are untouched");
    assert.deepEqual(otherResult.updatedBlockIds, []);

    /* 6b) T-W3-13：宿主只读时对账更新/删除全部跳过，不调用 adapter 写接口、不报失败。 */
    for (const readonlyHost of [
        {siyuan: {isReadOnly: true}},
        {siyuan: {isPublish: true}},
        {siyuan: {config: {readonly: true}}},
        {isAdmin: false},
    ]) {
        const prevWindow = globalThis.window;
        globalThis.window = readonlyHost;
        try {
            const guardHarness = createHarness([folded, single, skipBlock]);
            let resolveCalls = 0;
            const guardResult = await reconcileLifelogOnEventsRemoved([first, second, skipEvent], {
                store: makeStore([]),
                resolveDocId: async (date) => { resolveCalls += 1; return guardHarness.resolveDocId(date); },
                adapter: guardHarness.adapter,
            });
            assert.deepEqual(guardResult.deletedBlockIds, [], `只读宿主对账不删除: ${JSON.stringify(readonlyHost)}`);
            assert.deepEqual(guardResult.updatedBlockIds, [], `只读宿主对账不更新: ${JSON.stringify(readonlyHost)}`);
            assert.equal(guardResult.failed, 0, "只读宿主对账不累计失败");
            assert.equal(resolveCalls, 0, "只读宿主不得解析/写入目标文档");
            assert.deepEqual(guardHarness.calls, {deleted: [], updated: [], attrs: []}, "只读宿主不得调用 delete/update/setBlockAttrs");
        } finally {
            if (prevWindow === undefined) delete globalThis.window;
            else globalThis.window = prevWindow;
        }
    }

    /* 7) 主流程接线：即时撤销、回顾撤销、externalRef 撤销都走同一对账。 */
    const indexSource = fs.readFileSync(path.join(sourceRoot, "index.ts"), "utf8");
    const reviewSource = fs.readFileSync(path.join(sourceRoot, "render", "bind-page-navigation.ts"), "utf8");
    assert.match(indexSource, /reconcileLifelogOnEventsRemoved\(removals\)/, "externalRef deletion reconciles LifeLog");
    assert.match(indexSource, /reconcileLifelogOnEventsRemoved\(\[event\]\)/, "toast undo reconciles LifeLog");
    assert.match(reviewSource, /reconcileLifelogOnEventsRemoved/, "review undo reconciles LifeLog");
    assert.match(indexSource, /RECENT_RECORD_UNDO_MS/, "toast duration and timer share one undo window");
    assert.ok(!/duration: 6000,[\s\S]{0,400}setTimeout\(\(\) => \{[\s\S]{0,200}\}, 2600\)/.test(indexSource), "notification and toast timer no longer diverge (6000 vs 2600)");

    const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
    assert.match(pkg.scripts.test, /run-tests\.cjs/, "pnpm test uses the dynamic test runner");
    const {discoverPrimaryTests} = require(path.join(root, "scripts", "run-tests.cjs"));
    assert.ok(discoverPrimaryTests().includes("tests/css-hygiene.test.cjs"), "css hygiene gate runs inside pnpm test dynamic manifest");

    console.log("OPT-02 LifeLog reconcile behavior passed: folded recompute, delete-on-zero, restart lookup, review/toast/bridge wiring.");
    fs.rmSync(outputRoot, {recursive: true, force: true});
})().catch((error) => {
    console.error(error);
    fs.rmSync(outputRoot, {recursive: true, force: true});
    process.exitCode = 1;
});
