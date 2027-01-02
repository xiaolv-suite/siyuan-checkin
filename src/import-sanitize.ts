/**
 * Import security sanitization and limits (T-P0-12, aligned with SiYuan v3.9.2-beta.1 security notices):
 * - `{{//!js ...}}` embeds imported from external sources are neutralized into inert inline code;
 *   ordinary SQL query embeds such as `{{select 1}}` are preserved.
 * - Raw inline HTML tags and blockquote callout markers are escaped into plain text.
 * - Oversized or deeply nested import payloads are rejected before parsing / persisting.
 * - Node IDs and SQL text interpolated into kernel requests are validated / escaped.
 */

export const IMPORT_SECURITY_LIMITS = {
    /** Single imported file / field text limit (8 MiB, aligned with kernel BlockDOM parsing limit). */
    maxInputChars: 8 * 1024 * 1024,
    /** Markdown / HTML / bracket nesting depth limit. */
    maxNestingDepth: 64,
    /** CSV import text limit. */
    maxCsvChars: 2_000_000,
    /** Single Obsidian habit file text limit. */
    maxObsidianFileChars: 1_000_000,
    /** ICS calendar import text limit. */
    maxIcsChars: 1_000_000,
    /** Custom journal template text limit. */
    maxTemplateChars: 256 * 1024,
} as const;

const NODE_ID_PATTERN = /^\d{14}-[0-9a-z]{7}$/;

/** Wrap text as inert inline code, choosing a fence longer than any backtick run in the body. */
function toInertInlineCode(text: string): string {
    const normalized = text.replace(/\s*\r?\n\s*/g, " ").trim();
    let fence = "`";
    while (normalized.includes(fence)) fence += "`";
    const pad = normalized.startsWith("`") || normalized.endsWith("`") ? " " : "";
    return `${fence}${pad}${normalized}${pad}${fence}`;
}

/**
 * Neutralize JS query embeds: `{{//!js ...}}` becomes inert inline code.
 * Ordinary SQL query embeds (e.g. `{{select 1}}`, `{{SELECT ...}}`) are untouched.
 */
export function neutralizeJsQueryEmbeds(markdown: string): string {
    if (!markdown || !markdown.includes("{{")) return markdown;
    return markdown.replace(/\{\{\s*\/\/!js\b([\s\S]*?)\}\}/gi, (_m, body: string) => {
        return toInertInlineCode(`//!js${body}`);
    });
}

/** Escape raw inline HTML tag starts (`<tag`, `</tag`, `<!--`, `<?`, `<!`) outside inline code. */
export function escapeImportedInlineHtml(markdown: string): string {
    if (!markdown || !markdown.includes("<")) return markdown;
    const escape = (chunk: string) => chunk.replace(/<(?=[A-Za-z/!?])/g, "&lt;");
    let out = "";
    let i = 0;
    while (i < markdown.length) {
        if (markdown[i] === "`") {
            let run = 1;
            while (markdown[i + run] === "`") run++;
            const fence = "`".repeat(run);
            const close = markdown.indexOf(fence, i + run);
            if (close !== -1) {
                out += markdown.slice(i, close + run);
                i = close + run;
                continue;
            }
        }
        const next = markdown.indexOf("`", i + 1);
        const end = next === -1 ? markdown.length : next;
        out += escape(markdown.slice(i, end));
        i = end;
    }
    return out;
}

/** Escape blockquote callout markers `> [!NOTE]` -> `> \[!NOTE]` without touching normal quotes. */
export function neutralizeCalloutSyntax(markdown: string): string {
    if (!markdown || !markdown.includes("[!")) return markdown;
    return markdown.replace(/^([ \t]*(?:>[ \t]*)+)\[!/gm, "$1\\[!");
}

/** Escape superblock fence lines `{{{` / `}}}` while preserving ordinary IAL attribute lines. */
export function neutralizeSuperblockFences(markdown: string): string {
    if (!markdown) return markdown;
    return markdown
        .split("\n")
        .map((line) => {
            if (/^[ \t]*(\{\{\{|\}\}\})/.test(line)) {
                return line.replace(/^([ \t]*)(\{\{\{|\}\}\})/, "$1\\$2");
            }
            return line;
        })
        .join("\n");
}

/** Preserve fenced code blocks verbatim; sanitize only text outside them. */
function mapOutsideFencedCode(markdown: string, transform: (text: string) => string): string {
    const lines = markdown.split("\n");
    const out: string[] = [];
    let outside: string[] = [];
    let inside: string[] = [];
    let fenceChar = "";
    let fenceLen = 0;
    const flushOutside = () => {
        if (outside.length) {
            out.push(transform(outside.join("\n")));
            outside = [];
        }
    };
    const flushInside = () => {
        if (inside.length) {
            out.push(inside.join("\n"));
            inside = [];
        }
    };
    for (const line of lines) {
        if (!fenceChar) {
            const open = line.match(/^ {0,3}(`{3,}|~{3,})/);
            if (open) {
                flushOutside();
                fenceChar = open[1]![0]!;
                fenceLen = open[1]!.length;
                inside.push(line);
            } else {
                outside.push(line);
            }
        } else {
            inside.push(line);
            if (new RegExp(`^ {0,3}${fenceChar === "`" ? "`" : "~"}{${fenceLen},}\\s*$`).test(line)) {
                flushInside();
                fenceChar = "";
                fenceLen = 0;
            }
        }
    }
    if (fenceChar) flushInside();
    else flushOutside();
    return out.join("\n");
}

/** Unified imported Markdown sanitization: JS query inert -> HTML escape -> callout/superblock fence escape. */
export function sanitizeImportedMarkdown(markdown: string): string {
    const input = String(markdown ?? "");
    return mapOutsideFencedCode(input, (chunk) => {
        let out = neutralizeJsQueryEmbeds(chunk);
        out = escapeImportedInlineHtml(out);
        out = neutralizeCalloutSyntax(out);
        out = neutralizeSuperblockFences(out);
        return out;
    });
}

/** Single-line short text (item names, notes, titles): collapse newlines then sanitize. */
export function sanitizeImportedText(text: string): string {
    const normalized = String(text ?? "").replace(/\s+/g, " ").trim();
    return sanitizeImportedMarkdown(normalized);
}

/** Scan Markdown bracket / HTML tag / blockquote nesting depth. */
export function exceedsMarkdownNestingDepth(markdown: string, maxDepth: number = IMPORT_SECURITY_LIMITS.maxNestingDepth): boolean {
    const input = String(markdown ?? "");
    let bracketDepth = 0;
    for (let i = 0; i < input.length; i++) {
        const ch = input[i];
        if (ch === "(" || ch === "[" || ch === "{") {
            bracketDepth++;
            if (bracketDepth > maxDepth) return true;
        } else if (ch === ")" || ch === "]" || ch === "}") {
            if (bracketDepth > 0) bracketDepth--;
        }
    }

    let htmlDepth = 0;
    const tagRe = /<(\/?)([A-Za-z][\w:-]*)([^<>]*)>/g;
    const voidTags = new Set([
        "area", "base", "br", "col", "embed", "hr", "img", "input",
        "link", "meta", "param", "source", "track", "wbr",
    ]);
    let match: RegExpExecArray | null;
    while ((match = tagRe.exec(input)) !== null) {
        const closing = match[1] === "/";
        const tag = match[2]!.toLowerCase();
        const selfClosing = /\/\s*$/.test(match[3] ?? "");
        if (closing) {
            if (htmlDepth > 0) htmlDepth--;
        } else if (!selfClosing && !voidTags.has(tag)) {
            htmlDepth++;
            if (htmlDepth > maxDepth) return true;
        }
    }

    for (const line of input.split(/\r?\n/)) {
        const quoteMatch = line.match(/^[ \t]*(?:>[ \t]*)+/);
        if (!quoteMatch) continue;
        const markers = (quoteMatch[0].match(/>/g) ?? []).length;
        if (markers > maxDepth) return true;
    }
    return false;
}

/** Scan structural nesting depth of raw JSON text (brackets inside strings are ignored). */
export function exceedsJsonNestingDepth(raw: string, maxDepth: number = IMPORT_SECURITY_LIMITS.maxNestingDepth): boolean {
    let depth = 0;
    let inString = false;
    let escaped = false;
    for (let i = 0; i < raw.length; i++) {
        const ch = raw[i];
        if (inString) {
            if (escaped) {
                escaped = false;
            } else if (ch === "\\") {
                escaped = true;
            } else if (ch === '"') {
                inString = false;
            }
            continue;
        }
        if (ch === '"') {
            inString = true;
        } else if (ch === "{" || ch === "[") {
            depth++;
            if (depth > maxDepth) return true;
        } else if (ch === "}" || ch === "]") {
            if (depth > 0) depth--;
        }
    }
    return false;
}

/** Scan structural nesting depth of an already-parsed JSON value. */
export function exceedsJsonValueNestingDepth(value: unknown, maxDepth: number = IMPORT_SECURITY_LIMITS.maxNestingDepth): boolean {
    if (!value || typeof value !== "object") return false;
    const seen = new WeakSet<object>();
    const stack: Array<{value: unknown; depth: number}> = [{value, depth: 0}];
    while (stack.length) {
        const current = stack.pop()!;
        if (!current.value || typeof current.value !== "object") continue;
        if (seen.has(current.value as object)) continue;
        seen.add(current.value as object);
        const nextDepth = current.depth + 1;
        if (nextDepth > maxDepth) return true;
        if (Array.isArray(current.value)) {
            for (const entry of current.value) {
                if (entry && typeof entry === "object") stack.push({value: entry, depth: nextDepth});
            }
        } else {
            for (const entry of Object.values(current.value as Record<string, unknown>)) {
                if (entry && typeof entry === "object") stack.push({value: entry, depth: nextDepth});
            }
        }
    }
    return false;
}

export interface ImportTextLimits {
    maxChars?: number;
    maxDepth?: number;
    /** Use structural JSON nesting depth instead of Markdown nesting depth. */
    json?: boolean;
}

/** Validate import text size and nesting depth; throw before parsing / persisting. */
export function assertImportTextWithinLimits(
    text: string,
    label = "import",
    limits: ImportTextLimits = {},
): void {
    const maxChars = limits.maxChars ?? IMPORT_SECURITY_LIMITS.maxInputChars;
    const maxDepth = limits.maxDepth ?? IMPORT_SECURITY_LIMITS.maxNestingDepth;
    const input = String(text ?? "");
    if (input.length > maxChars) {
        throw new Error(`${label} exceeds size limit (max ${maxChars})`);
    }
    const exceeds = limits.json
        ? exceedsJsonNestingDepth(input, maxDepth)
        : exceedsMarkdownNestingDepth(input, maxDepth);
    if (exceeds) {
        throw new Error(`${label} nesting depth exceeds limit (max ${maxDepth})`);
    }
}

export interface ImportFileLike {
    size?: number;
    text(): Promise<string>;
}

/** Read a user-selected import file with size cap before text() and nesting validation after. */
export async function readImportedText(
    file: ImportFileLike,
    label = "import",
    limits: ImportTextLimits = {},
): Promise<string> {
    const maxChars = limits.maxChars ?? IMPORT_SECURITY_LIMITS.maxInputChars;
    if (typeof file?.size === "number" && Number.isFinite(file.size) && file.size > maxChars) {
        throw new Error(`${label} exceeds size limit (max ${maxChars})`);
    }
    const text = await file.text();
    assertImportTextWithinLimits(text, label, limits);
    return text;
}

export function isNodeId(value: unknown): value is string {
    return typeof value === "string" && NODE_ID_PATTERN.test(value);
}

/** Validate a SiYuan node/block/document ID before interpolating into API payloads or SQL. */
export function assertSafeNodeId(value: unknown, label = "nodeId"): string {
    if (!isNodeId(value)) throw new Error(`${label} is not a valid node id`);
    return value;
}

/** Validate and escape scalar text for single-quoted SQL literals; reject control chars and excessive length. */
export function assertSafeSqlText(value: unknown, label = "sqlText", maxLength = 512): string {
    if (typeof value !== "string") throw new Error(`${label} is not a valid sql text`);
    if (value.length > maxLength || /[\u0000-\u001f\u007f]/.test(value)) {
        throw new Error(`${label} is not a valid sql text`);
    }
    return value.replace(/'/g, "''");
}
