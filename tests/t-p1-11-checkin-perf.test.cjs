const assert = require("node:assert/strict");
const test = require("node:test");
const fs = require("node:fs");
const path = require("node:path");
const read = (...p) => fs.readFileSync(path.resolve(__dirname, "..", ...p), "utf8");

test("T-P1-11 checkin: 精确属性子查询替代全表 IAL LIKE", () => {
    const sync = read("src", "features", "occasion-siyuan-sync.ts");
    assert.match(sync, /JOIN attributes a ON a\.block_id=b\.id AND a\.name='\$\{OCCASION_BOOK_DOC_ATTR\}'/);
    assert.equal(sync.includes("ial LIKE '%${OCCASION_BOOK_DOC_ATTR}=\"1\"%'"), false);
    const index = read("src", "index.ts");
    assert.match(index, /id IN \(SELECT block_id FROM attributes WHERE name IN \('custom-dailynote-\$\{date8\}'/);
    assert.equal(index.includes("ial LIKE '%custom-dailynote-${val}%"), false);
    assert.equal(JSON.parse(read("plugin.json")).version, "2027.1.1");
});
