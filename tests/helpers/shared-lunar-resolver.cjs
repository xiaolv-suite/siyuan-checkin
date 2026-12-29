/**
 * 测试辅助：打卡旧测试把 src/lunar.ts 单独转译到临时目录运行；
 * 现在 src/lunar.ts 复用共享 src/render/core/lv-lunar.ts（唯一事实源），
 * 此处把临时目录里的 `./render/core/lv-lunar` 请求映射回仓内共享 TS 文件并按需转译。
 */
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const ts = require("typescript");

const repoRoot = path.resolve(__dirname, "..", "..");
const sharedLunarTs = path.join(repoRoot, "src", "render", "core", "lv-lunar.ts");
const SHARED_LUNAR_RE = /(?:^|[\\/])render[\\/]core[\\/]lv-lunar(?:\.ts)?$/;

if (!globalThis.__CHECKIN_SHARED_LUNAR_RESOLVER__) {
    globalThis.__CHECKIN_SHARED_LUNAR_RESOLVER__ = true;
    if (!require.extensions[".ts"]) {
        require.extensions[".ts"] = function compileTs(mod, filename) {
            const source = fs.readFileSync(filename, "utf8");
            const js = ts.transpileModule(source, {
                compilerOptions: {
                    target: ts.ScriptTarget.ES2020,
                    module: ts.ModuleKind.CommonJS,
                    esModuleInterop: true,
                },
            }).outputText;
            mod._compile(js, filename);
        };
    }
    const originalResolve = Module._resolveFilename;
    Module._resolveFilename = function resolveSharedLunar(request, parent, isMain, options) {
        try {
            return originalResolve.call(this, request, parent, isMain, options);
        } catch (error) {
            if (typeof request === "string" && SHARED_LUNAR_RE.test(request.replace(/\\/g, "/")) && fs.existsSync(sharedLunarTs)) {
                return sharedLunarTs;
            }
            throw error;
        }
    };
}
