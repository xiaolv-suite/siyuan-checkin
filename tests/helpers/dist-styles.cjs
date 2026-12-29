/* Load the built main stylesheet followed by every lazy surface stylesheet, matching
   production order (index.css first, chunk CSS appended when its chunk is loaded).
   In about:blank/manual-chunk harnesses webpack's CSS chunk loader still creates a
   <link> for the already-preloaded chunk; resolve that link immediately so dynamic
   imports don't wait on a URL that has no HTTP server. */
const fs = require("node:fs");
const path = require("node:path");

function distCssPaths(projectRoot) {
    const distDir = path.join(projectRoot, "dist");
    const chunks = fs.readdirSync(distDir)
        .filter((name) => name.endsWith(".chunk.css"))
        .sort();
    return ["index.css", ...chunks].map((name) => path.join(distDir, name));
}

async function addDistStyles(page, projectRoot) {
    for (const file of distCssPaths(projectRoot)) {
        await page.addStyleTag({path: file});
    }
    await page.evaluate(() => {
        if (window.__checkinDistStyleLinksBypassed) return;
        window.__checkinDistStyleLinksBypassed = true;
        const head = document.head;
        if (!head || typeof head.appendChild !== "function") return;
        const originalAppend = head.appendChild.bind(head);
        head.appendChild = (node) => {
            const result = originalAppend(node);
            if (node && String(node.tagName || "").toUpperCase() === "LINK") {
                setTimeout(() => {
                    if (typeof node.onload === "function") node.onload({type: "load", target: node});
                    else if (typeof node.dispatchEvent === "function") node.dispatchEvent(new Event("load"));
                }, 0);
            }
            return result;
        };
    });
}

module.exports = {distCssPaths, addDistStyles};
