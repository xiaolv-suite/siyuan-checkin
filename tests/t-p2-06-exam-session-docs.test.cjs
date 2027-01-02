const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const read = (...parts) => fs.readFileSync(path.join(root, ...parts), "utf8");
const kitManifest = JSON.parse(read("contracts", "siyuan-checkin-contract", "manifest.json"));
const repoManifest = JSON.parse(read("docs", "contracts", "checkin-api-v5.json"));
const identityDoc = read("docs", "identity-and-merge.md");
const apiDoc = read("docs", "api-v5.md");

assert.equal(read("contracts", "siyuan-checkin-contract", "manifest.json").trim(), read("docs", "contracts", "checkin-api-v5.json").trim(), "kit manifest and docs manifest stay byte-identical");
for (const manifest of [kitManifest, repoManifest]) {
    const exam = manifest.externalRefPrefixes.find((entry) => entry.prefix === "exam:");
    assert.ok(exam, "manifest registers exam: prefix");
    assert.match(exam.format, /exam:<itemId>:<localDate>/);
    assert.match(exam.format, /exam:session:<itemId>:<sessionId>/);
}
assert.match(identityDoc, /exam:session:<itemId>:<sessionId>/, "identity doc documents per-session exam ref");
assert.match(apiDoc, /exam:session:<itemId>:<sessionId>/, "api-v5 doc documents per-session exam ref");
console.log("T-P2-06 exam:session docs/manifest checks passed.");
