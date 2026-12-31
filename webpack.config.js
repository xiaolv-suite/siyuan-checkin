const path = require("path");
const fs = require("fs");
const webpack = require("webpack");
const {EsbuildPlugin} = require("esbuild-loader");
const MiniCssExtractPlugin = require("mini-css-extract-plugin");
const CopyPlugin = require("copy-webpack-plugin");
const yazl = require("yazl");
const pluginManifest = require("./plugin.json");
const {slimCss} = require("./scripts/css-slim.cjs");

// Clean stale chunks and obsolete build artifacts before compilation
if (fs.existsSync(path.join(__dirname, "dist"))) {
    for (const file of fs.readdirSync(path.join(__dirname, "dist"))) {
        if (file.endsWith(".js") || file.endsWith(".map") || file.endsWith(".css")) {
            try { fs.unlinkSync(path.join(__dirname, "dist", file)); } catch { /* ignore */ }
        }
    }
}

class CssSlimPlugin {
    apply(compiler) {
        compiler.hooks.thisCompilation.tap("CssSlimPlugin", (compilation) => {
            compilation.hooks.processAssets.tap(
                {
                    name: "CssSlimPlugin",
                    // esbuild 已在该阶段之前完成 CSS 压缩；随后 PackageZipPlugin 在 REPORT 阶段收拢产物。
                    stage: webpack.Compilation.PROCESS_ASSETS_STAGE_OPTIMIZE_INLINE,
                },
                () => {
                    for (const asset of compilation.getAssets()) {
                        if (!asset.name.endsWith(".css") || asset.name.endsWith(".map")) continue;
                        const next = slimCss(asset.source.source().toString());
                        compilation.updateAsset(asset.name, new webpack.sources.RawSource(next));
                    }
                },
            );
        });
    }
}

class PackageZipPlugin {
    apply(compiler) {
        compiler.hooks.thisCompilation.tap("PackageZipPlugin", (compilation) => {
            compilation.hooks.processAssets.tapPromise(
                {
                    name: "PackageZipPlugin",
                    stage: webpack.Compilation.PROCESS_ASSETS_STAGE_REPORT,
                },
                async () => {
                    const entries = compilation.getAssets()
                        .filter((asset) => !asset.name.endsWith(".zip") && !asset.name.startsWith("../"))
                        .sort((left, right) => left.name.localeCompare(right.name));
                    const archive = await createZip(entries.map((asset) => ({
                        name: asset.name,
                        content: asset.source.source(),
                    })));
                    compilation.emitAsset("../package.zip", new webpack.sources.RawSource(archive));
                },
            );
        });
    }
}

/* Wave 4 CalVer 确定性 mtime：SOURCE_DATE_EPOCH 优先；否则按三段 CalVer 版本号取发版日 12:00Z。
   第三段是发版序号而非日期：超出当月天数时锚定当月最后一日 12:00Z，并按 DOS 2 秒精度单调递增，
   绝不跨月溢出到次年；连续构建逐字节一致。 */
function resolveReleaseZipMtime(version, sourceDateEpoch) {
    const envEpoch = Number.parseInt(String(sourceDateEpoch ?? "").trim(), 10);
    if (Number.isFinite(envEpoch) && envEpoch > 0) {
        return new Date(envEpoch * 1000);
    }
    const calver = /^(\d{4})\.(\d{1,2})\.(\d{1,3})(?:$|[.-])/.exec(String(version || "").trim());
    if (calver) {
        const year = Number(calver[1]);
        const month = Number(calver[2]);
        const patch = Number(calver[3]);
        if (year >= 2000 && month >= 1 && month <= 12 && patch >= 0) {
            const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
            if (patch <= lastDay) {
                return new Date(Date.UTC(year, month - 1, Math.max(1, patch), 12, 0, 0));
            }
            const extraSeconds = (patch - lastDay) * 2;
            return new Date(Date.UTC(year, month - 1, lastDay, 12, 0, 0) + extraSeconds * 1000);
        }
    }
    return new Date(Date.UTC(2026, 0, 1, 12, 0, 0));
}
const RELEASE_ZIP_MTIME = resolveReleaseZipMtime(pluginManifest.version, process.env.SOURCE_DATE_EPOCH);

function createZip(entries) {
    return new Promise((resolve, reject) => {
        const zip = new yazl.ZipFile();
        const chunks = [];
        zip.outputStream.on("data", (chunk) => chunks.push(chunk));
        zip.outputStream.on("end", () => resolve(Buffer.concat(chunks)));
        zip.outputStream.on("error", reject);
        entries.forEach((entry) => zip.addBuffer(Buffer.from(entry.content), entry.name, {mtime: RELEASE_ZIP_MTIME}));
        zip.end();
    });
}

module.exports = (env, argv) => {
    const production = argv.mode === "production";
    const plugins = [
        new MiniCssExtractPlugin({
            filename: "index.css",
            // Lazy surface stylesheets follow their owning webpack chunk; webpack's
            // runtime injects <link> using the resolved plugin publicPath.
            chunkFilename: "[name].chunk.css",
        }),
        new CopyPlugin({
            patterns: production ? [
                {from: "plugin.json", to: "./plugin.json"},
                {from: "README.md", to: "./README.md"},
                {from: "README_en.md", to: "./README_en.md"},
                {from: "LICENSE", to: "./LICENSE.txt"},
                {from: "i18n", to: "./i18n"},
                /* 运行期只加载 SiYuan 原生 zh_CN/en_US 文件；SiYuan 宿主 plugin.go 按
                   Conf.Lang → LangToLegacy 候选回退（v3.8.4/v3.9.0 均有），无需生成
                   zh-CN.json / en.json 别名副本（避免 package.zip 内重复 ~435 KB 词库）。 */
                {from: "public/lv-kit-*.js", to: "./[name][ext]", info: {minimized: true}},
                {from: "public/lv-sponsor-card.png", to: "./[name][ext]"},
                {from: pluginManifest.icon, to: `./${pluginManifest.icon}`},
                ...(pluginManifest.preview ? [{from: pluginManifest.preview, to: `./${pluginManifest.preview}`}] : []),
            ] : [
                {from: "public/lv-kit-*.js", to: "./[name][ext]", info: {minimized: true}},
                {from: "public/lv-sponsor-card.png", to: "./[name][ext]"},
                {from: pluginManifest.icon, to: `./${pluginManifest.icon}`},
                ...(pluginManifest.preview ? [{from: pluginManifest.preview, to: `./${pluginManifest.preview}`}] : []),
            ],
        }),
    ];

    if (production) {
        plugins.push(
            new webpack.BannerPlugin({
                banner: fs.existsSync("LICENSE") ? fs.readFileSync("LICENSE").toString() : "小驴打卡",
                // Keep the full license banner on executable output only. The
                // package already ships LICENSE.txt, so duplicating it in CSS
                // needlessly adds about 1 KiB to every build. kernel.js is a
                // goja kernel script: keep it banner-free and minimal.
                include: /\.js$/,
                exclude: /^(?:lv-kit-|kernel\.js$)/,
            }),
        );
        // Validation builds share production output without creating an installable archive.
        plugins.push(new CssSlimPlugin());
        if (!env?.noPackage) plugins.push(new PackageZipPlugin());
    }

    const srcDir = path.resolve(__dirname, "src");
    const kernelOnlyFiles = [
        path.join(srcDir, "kernel.ts"),
        path.join(srcDir, "kernel-lunar.ts"),
        path.join(srcDir, "api", "kernel-readonly.ts"),
        path.join(srcDir, "render", "lv-kernel-mcp.ts"),
        path.join(srcDir, "render", "core", "lv-kernel-readonly.ts"),
    ];
    // 内核只读 MCP（lv_checkin）：与前端同一编译器、两个 entry。
    // kernel 以独立 IIFE 输出到 dist/kernel.js，无 CSS / Banner / siyuan 运行时依赖；
    // PackageZipPlugin 在同一 compilation 的 getAssets() 中即可同时收拢 index.js 与 kernel.js。
    const entry = production
        ? {
            main: {import: "./src/index.ts"},
            kernel: {
                import: "./src/kernel.ts",
                filename: "kernel.js",
                library: {type: "var", name: "LvCheckinKernel"},
            },
        }
        : "./src/index.ts";

    return {
        mode: argv.mode || "development",
        watch: false,
        devtool: production ? false : "eval-source-map",
        output: {
            filename: "index.js",
            chunkFilename: "[name].chunk.js",
            path: production ? path.resolve(__dirname, "dist") : path.resolve(__dirname),
            clean: Boolean(production),
            publicPath: "./",
            libraryTarget: "commonjs2",
            library: {type: "commonjs2"},
            globalObject: "globalThis",
        },
        externals: {
            siyuan: "siyuan",
        },
        entry,
        optimization: {
            minimize: production,
            /* The extracted stylesheet is the largest release asset.  Sass
               already emits compressed CSS, but css-loader still preserves
               selector/value whitespace and duplicate-safe formatting.  The
               existing esbuild minimizer can process CSS assets as well;
               enabling it here keeps the hard release budget meaningful
               without changing source-level cascade or layout semantics.
               charset: "utf8" keeps non-ASCII string literals as literal UTF-8
               instead of \\uXXXX escapes (same runtime value, smaller output). */
            minimizer: [
                new EsbuildPlugin({css: production, exclude: /(?:^|\/)(?:lv-kit-.*\.js|kernel\.js)$/, charset: "utf8"}),
                /* kernel.js 走独立 ES2015 压缩：主压缩器默认 target=esnext，会把已降到 ES2015 的
                   kernel 重新升级出 ?. / ?? / catch{}，老 goja 内核可能无法解析。 */
                new EsbuildPlugin({include: /^kernel\.js$/, target: "es2015", charset: "utf8"}),
            ],
        },
        resolve: {
            extensions: [".ts", ".scss", ".js", ".json"],
        },
        module: {
            rules: [
                {
                    test: /\.ts$/,
                    include: [path.resolve(__dirname, "src")],
                    exclude: kernelOnlyFiles,
                    use: [{loader: "esbuild-loader", options: {target: "es2020"}}],
                },
                {
                    /* 内核只读 MCP 独立图：仅这组文件降到 ES2015（goja 内核兼容），
                       不影响前端入口的 ES2020 构建产物字节。 */
                    test: /\.ts$/,
                    include: kernelOnlyFiles,
                    use: [{loader: "esbuild-loader", options: {target: "es2015"}}],
                },
                {
                    test: /\.scss$/,
                    include: [path.resolve(__dirname, "src")],
                    use: [
                        MiniCssExtractPlugin.loader,
                        "css-loader",
                        {
                            loader: "sass-loader",
                            options: {
                                /* Production CSS is shipped as a single asset. Sass's
                                   compressed emitter removes comments/whitespace without
                                   changing selectors or runtime layout, keeping the release
                                   budget focused on actual UI rules. Development stays
                                   expanded so visual debugging remains readable. */
                                sassOptions: {outputStyle: production ? "compressed" : "expanded"},
                            },
                        },
                    ],
                },
            ],
        },
        plugins,
    };
};
