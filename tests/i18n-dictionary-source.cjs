/* 兼容测试源文本断言：返回当前双语运行词典的字典文本（保留原 const zhCN / const enUS 区块形态，
   键值仍是 JSON 兼容的双引号对象字面量，供只读源码断言沿用既有正则与切片）。 */
const fs = require("node:fs");
const path = require("node:path");

let cached = "";
function i18nDictionarySource() {
    if (!cached) {
        const root = path.resolve(__dirname, "..");
        const zh = fs.readFileSync(path.join(root, "i18n", "zh_CN.json"), "utf8").trim();
        const en = fs.readFileSync(path.join(root, "i18n", "en_US.json"), "utf8").trim();
        cached = `const zhCN: Dict = ${zh};\n\nconst enUS: Dict = ${en};\n`;
    }
    return cached;
}

module.exports = i18nDictionarySource;
