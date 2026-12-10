/* In-memory SiYuan kernel file API for Playwright harnesses that boot the real
   dist bundle from an about:blank page.
 *
 * Why this exists: since the 2026.12.2 event-shard migration, startup calls
 * `fetch("/api/file/putFile")` (src/index.ts ensureEventShardManager). A
 * `page.setContent()` target has no HTTP origin, so a relative fetch throws
 * `Failed to parse URL` and the plugin stops on its init-failure screen before
 * any surface renders. These harnesses only need the file API; everything else
 * is already stubbed through the fake Plugin class.
 *
 * Keep the function self-contained: Playwright serialises its source into the
 * page, so it cannot close over Node values.
 */
function installMemoryKernelFs() {
    const files = new Map();
    const dirs = new Set(["/", "/data", "/data/storage", "/data/storage/petal", "/data/storage/petal/siyuan-checkin"]);
    const normalize = (value) => {
        const path = String(value || "").replace(/\\/g, "/").replace(/\/+/g, "/");
        return path.length > 1 ? path.replace(/\/$/, "") : path;
    };
    const parentOf = (path) => {
        const normalized = normalize(path);
        const index = normalized.lastIndexOf("/");
        return index <= 0 ? "/" : normalized.slice(0, index);
    };
    const rememberDir = (path) => {
        const parts = normalize(path).split("/").filter(Boolean);
        let current = "";
        for (const part of parts) {
            current += `/${part}`;
            dirs.add(current);
        }
    };
    const json = (body, status = 200) => new Response(JSON.stringify(body), {
        status,
        headers: {"Content-Type": "application/json"},
    });
    const bodyOf = (init) => {
        try {
            return JSON.parse(init && init.body ? init.body : "{}");
        } catch {
            return {};
        }
    };

    window.__qaFs = {files, dirs};
    window.fetch = async (input, init = {}) => {
        const url = typeof input === "string" ? input : (input && input.url) || "";
        const pathname = url.split("?")[0];
        if (pathname === "/api/file/getFile") {
            const key = normalize(bodyOf(init).path);
            if (!files.has(key)) return json({code: 404, msg: "not exist"}, 404);
            return new Response(files.get(key), {status: 200, headers: {"Content-Type": "application/json"}});
        }
        if (pathname === "/api/file/putFile") {
            try {
                const form = init.body;
                const key = normalize(form.get("path"));
                const file = form.get("file");
                const text = typeof file === "string" ? file : await file.text();
                rememberDir(parentOf(key));
                files.set(key, text);
                return json({code: 0});
            } catch (error) {
                return json({code: -1, msg: String(error)}, 500);
            }
        }
        if (pathname === "/api/file/removeFile") {
            try {
                files.delete(normalize(bodyOf(init).path));
            } catch { /* ignore */ }
            return json({code: 0});
        }
        if (pathname === "/api/file/readDir") {
            const dir = normalize(bodyOf(init).path);
            const data = [];
            for (const key of files.keys()) {
                if (parentOf(key) === dir) data.push({name: key.split("/").pop(), isDir: false});
            }
            for (const candidate of dirs) {
                if (candidate !== dir && parentOf(candidate) === dir) data.push({name: candidate.split("/").pop(), isDir: true});
            }
            return json({code: 0, data});
        }
        if (pathname === "/api/file/stat") return json({code: 0, data: {}});
        if (pathname.includes("lsNotebooks")) {
            return json({code: 0, data: {notebooks: [{id: "draft-book-a", name: "Notebook A"}]}});
        }
        /* Other kernel endpoints are irrelevant to layout/visual assertions. */
        return json({code: 0, data: []});
    };
}

module.exports = {installMemoryKernelFs};
