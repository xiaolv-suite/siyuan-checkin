/* W5-A2 契约守门：checkin 无障碍审计必须保留真实 axe-core critical/serious=0 门禁。 */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
const audit = fs.readFileSync(path.join(root, "tests", "accessibility-audit.test.cjs"), "utf8");
const ci = fs.readFileSync(path.join(root, ".github", "workflows", "ci.yml"), "utf8");

assert.equal(pkg.devDependencies?.["axe-core"], "^4.14.1", "axe-core must stay a devDependency at ^4.14.1");
assert.equal(Boolean(pkg.dependencies?.["axe-core"]), false, "axe-core must not ship as a runtime dependency");
assert.match(pkg.scripts?.["test:extended"] || "", /node tests\/accessibility-audit\.test\.cjs/, "test:extended must keep the accessibility audit");
assert.match(audit, /require\.resolve\("axe-core\/axe\.min\.js"\)/, "accessibility audit must load the local axe-core bundle");
assert.match(audit, /AXE_BLOCKING_IMPACTS = new Set\(\["critical", "serious"\]\)/, "only critical and serious axe impacts may block");
assert.match(audit, /window\.axe\.run\(container, \{resultTypes: \[\"violations\"\]\}\)/, "accessibility audit must run axe-core on the rendered app root");
assert.match(audit, /assert\.equal\(axeBlockingViolations\.length, 0,/, "critical/serious axe violations must fail the audit");
assert.match(ci, /browser-mode:\s*playwright/, "CI must install Playwright Chromium for the audit");
assert.match(ci, /ui-regression-commands:[\s\S]*?\n\s*node tests\/accessibility-audit\.test\.cjs/, "CI UI regression job must run the axe accessibility audit");

console.log("W5-A2 checkin axe contract checks passed.");
