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
const sharedSlotsTs = path.join(repoRoot, "src", "render", "core", "lv-shared-slots.ts");
const runtimeV2Ts = path.join(repoRoot, "src", "render", "core", "lv-runtime-v2.ts");
const boundedLogTs = path.join(repoRoot, "src", "render", "core", "lv-bounded-log.ts");
const hostReadOnlyTs = path.join(repoRoot, "src", "render", "core", "lv-host-readonly.ts");
const SHARED_LUNAR_RE = /(?:^|[\\/])render[\\/]core[\\/]lv-lunar(?:\.ts)?$/;
const SHARED_SLOTS_RE = /(?:^|[\\/])render[\\/]core[\\/]lv-shared-slots(?:\.ts)?$/;
const RUNTIME_V2_RE = /(?:^|[\\/])render[\\/]core[\\/]lv-runtime-v2(?:\.ts)?$/;
const BOUNDED_LOG_RE = /(?:^|[\\/])render[\\/]core[\\/]lv-bounded-log(?:\.ts)?$/;
const HOST_READONLY_RE = /(?:^|[\\/])render[\\/]core[\\/]lv-host-readonly(?:\.ts)?$/;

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
            const reqNorm = typeof request === "string" ? request.replace(/\\/g, "/") : "";
            const parentNorm = parent && typeof parent.filename === "string" ? parent.filename.replace(/\\/g, "/") : "";
            const renderRelativeCore = /\/render\/[^/]+\.(?:js|ts)$/.test(parentNorm);
            if (SHARED_LUNAR_RE.test(reqNorm) && fs.existsSync(sharedLunarTs)) return sharedLunarTs;
            if ((SHARED_SLOTS_RE.test(reqNorm) || (reqNorm === "./core/lv-shared-slots" && renderRelativeCore)) && fs.existsSync(sharedSlotsTs)) return sharedSlotsTs;
            if ((RUNTIME_V2_RE.test(reqNorm) || (reqNorm === "./lv-runtime-v2" && /\/(?:core\/)?lv-shared-slots\.(?:js|ts)$/.test(parentNorm))) && fs.existsSync(runtimeV2Ts)) return runtimeV2Ts;
            if ((BOUNDED_LOG_RE.test(reqNorm) || (reqNorm === "./core/lv-bounded-log" && renderRelativeCore)) && fs.existsSync(boundedLogTs)) return boundedLogTs;
            if ((HOST_READONLY_RE.test(reqNorm) || (reqNorm === "./core/lv-host-readonly" && renderRelativeCore)) && fs.existsSync(hostReadOnlyTs)) return hostReadOnlyTs;
            throw error;
        }
    };
}
