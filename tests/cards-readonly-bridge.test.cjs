const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const assert = require("node:assert/strict");
const root = path.resolve(__dirname, "..");
test("T-P2-01 checkin cards readonly bridge lazy chunk wiring", () => {
    const bridge = fs.readFileSync(path.join(root, "src/render/cards-bridge.ts"), "utf8");
    const index = fs.readFileSync(path.join(root, "src/index.ts"), "utf8");
    assert.match(bridge, /hasCapability/);
    assert.match(bridge, /queryCards/);
    assert.match(bridge, /getSessionResult/);
    assert.match(bridge, /subscribeCardsSessionEnded/);
    assert.match(bridge, /lv-cards:session-ended/);
    assert.match(bridge, /export function mountCards/);
    assert.match(index, /import\("\.\/render\/cards-bridge"\)/);
    assert.match(index, /m\.mountCards\(/);
});
