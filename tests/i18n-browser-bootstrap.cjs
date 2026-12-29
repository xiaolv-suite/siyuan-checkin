const fs = require("node:fs");
const path = require("node:path");
let cached = null;
function i18nBrowserBootstrap() {
    if (!cached) {
        const root = path.resolve(__dirname, "..");
        cached = {
            "zh-CN": JSON.parse(fs.readFileSync(path.join(root, "i18n", "zh_CN.json"), "utf8")),
            "en-US": JSON.parse(fs.readFileSync(path.join(root, "i18n", "en_US.json"), "utf8")),
        };
    }
    return cached;
}
module.exports = i18nBrowserBootstrap;
