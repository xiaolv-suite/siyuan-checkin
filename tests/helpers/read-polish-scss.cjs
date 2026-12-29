const fs = require("fs");
const path = require("path");
const UI_DIR = path.join(__dirname, "..", "..", "src", "ui", "components");
/** Concatenate the split polish partials (main shared layer first, then lazy surface layers). */
module.exports = function readPolishScss() {
    const files = ["_polish-main.scss", "_polish-review.scss", "_polish-settings.scss", "_polish-occasions.scss"];
    return files.map((file) => fs.readFileSync(path.join(UI_DIR, file), "utf8")).join("\n");
};
