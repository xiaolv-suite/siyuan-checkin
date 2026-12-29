/* v2026.12.57 追单守门：checkin 源码零 eval / new Function 动态代码；
   model.ts / occasions.ts 改为静态导入领域实现；CI 显式运行 ecosystem-reliability，
   ci.yml 与 linux-zip-preflight.yml 统一 Node 24。 */
"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");

function walk(dir, out = []) {
    for (const name of fs.readdirSync(dir)) {
        const full = path.join(dir, name);
        const stat = fs.statSync(full);
        if (stat.isDirectory()) walk(full, out);
        else if (name.endsWith(".ts")) out.push(full);
    }
    return out;
}

function stripComments(source) {
    return source
        .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " "))
        .replace(/\/\/.*$/gm, (m) => m.replace(/[^\n]/g, " "));
}

const srcFiles = walk(path.join(root, "src"));
const dynamicCode = [];
for (const file of srcFiles) {
    const rel = path.relative(root, file).replace(/\\/g, "/");
    const scan = stripComments(fs.readFileSync(file, "utf8"));
    const evalMatch = scan.match(/(^|[^A-Za-z0-9_$.])eval\s*\(/);
    if (evalMatch) dynamicCode.push(`${rel}: eval()`);
    if (/\bnew\s+Function\b/.test(scan)) dynamicCode.push(`${rel}: new Function`);
}
assert.deepEqual(dynamicCode, [], `src 严禁 eval / new Function 动态代码：${dynamicCode.join(", ")}`);

const modelSource = fs.readFileSync(path.join(root, "src", "model.ts"), "utf8");
const occasionsSource = fs.readFileSync(path.join(root, "src", "occasions.ts"), "utf8");
assert.doesNotMatch(modelSource, /eval\s*\(|new\s+Function/, "model.ts 严禁 eval/new Function 动态代码");
assert.doesNotMatch(occasionsSource, /eval\s*\(|new\s+Function/, "occasions.ts 严禁 eval/new Function 动态代码");
for (const mod of ["streaks", "completion", "store-index", "saturation"]) {
    assert.match(modelSource, new RegExp(`require\\("\\./domain/habits/${mod}"\\)`), `model.ts 必须静态 require domain/habits/${mod}`);
}
assert.match(occasionsSource, /require\("\.\/domain\/occasions"\)/, "occasions.ts 必须静态 require domain/occasions");
assert.match(modelSource, /loadTsDomainFallback/, "model.ts 测试兜底必须走安全 Module._compile 加载器");
assert.match(occasionsSource, /loadTsDomainFallback/, "occasions.ts 测试兜底必须走安全 Module._compile 加载器");

const ci = fs.readFileSync(path.join(root, ".github", "workflows", "ci.yml"), "utf8");
const linuxZip = fs.readFileSync(path.join(root, ".github", "workflows", "linux-zip-preflight.yml"), "utf8");
const runner = fs.readFileSync(path.join(root, "scripts", "run-tests.cjs"), "utf8");
assert.match(ci, /node-version:\s*"24"/, "ci.yml 必须锁定 Node 24");
assert.match(ci, /pnpm run test:ecosystem:reliability/, "ci.yml 必须显式运行 ecosystem-reliability");
assert.match(runner, /tests\/ecosystem-reliability\.test\.cjs/, "pnpm test 动态清单必须包含 ecosystem-reliability");
assert.match(linuxZip, /node-version:\s*"24"/, "linux-zip-preflight.yml 必须锁定 Node 24");

console.log(`W1-1257 no-eval guard passed: ${srcFiles.length} 个 src TS 文件零 eval/new Function；CI Node 24 + ecosystem-reliability 已锁定。`);
