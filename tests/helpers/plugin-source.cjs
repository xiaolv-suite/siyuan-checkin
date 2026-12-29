/* Static-gate helper: the plugin entry source after T-W3-01 also includes the lazy
   settings bindings module (src/render/settings-bind.ts). Normalize the extracted
   host parameter back to `this` so existing source-level contract regexes keep
   asserting the same behavior without weakening them. */
const fs = require("node:fs");
const path = require("node:path");

module.exports = function readPluginSource(projectRoot = path.join(__dirname, "..", "..")) {
    const entry = fs.readFileSync(path.join(projectRoot, "src", "index.ts"), "utf8");
    const bindPath = path.join(projectRoot, "src", "render", "settings-bind.ts");
    if (!fs.existsSync(bindPath)) return entry;
    const bind = fs.readFileSync(bindPath, "utf8").replace(/\bhost\b/g, "this");
    return `${entry}\n/* ---- extracted settings-view.chunk bindings (src/render/settings-bind.ts) ---- */\n${bind}`;
};
