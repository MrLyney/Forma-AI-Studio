import { inflateRawSync, inflateSync } from "node:zlib";

export const IMAGE_MIME_TYPES = new Set([
    "image/png",
    "image/jpeg",
    "image/webp",
    "image/gif"
]);

export const TEXT_CODE_EXTENSIONS = new Set([
    "py", "pyw", "pyi", "c", "h", "cc", "cpp", "cxx", "hpp", "hxx", "hh",
    "cs", "fs", "vb", "java", "kt", "kts", "scala", "groovy", "rs", "go",
    "rb", "erb", "php", "phtml", "js", "mjs", "cjs", "jsx", "ts", "tsx",
    "mts", "cts", "html", "htm", "xhtml", "css", "scss", "sass", "less",
    "json", "jsonc", "json5", "jsonl", "ndjson", "md", "mdx", "rst", "txt",
    "log", "csv", "tsv", "sql", "sqlite", "ddl", "dml", "sh", "bash", "zsh",
    "fish", "ps1", "psm1", "psd1", "bat", "cmd", "yml", "yaml", "xml", "xsd",
    "xsl", "svg", "toml", "ini", "cfg", "conf", "properties", "env", "dotenv",
    "dockerfile", "containerfile", "makefile", "cmake", "gradle", "swift",
    "dart", "vue", "svelte", "astro", "prisma", "graphql", "gql", "proto",
    "tf", "tfvars", "hcl", "lua", "r", "rmd", "jl", "pl", "pm", "ex", "exs",
    "erl", "hs", "clj", "zig", "nim", "v", "asm", "s", "srt", "vtt", "tex",
    "bib", "ics", "eml", "editorconfig", "gitignore", "gitattributes", "lock"
]);

export const SPECIAL_TEXT_FILENAMES = new Set([
    "dockerfile", "containerfile", "makefile", "procfile", "readme", "license",
    "changelog", ".env", ".gitignore", ".gitattributes", ".editorconfig",
    ".eslintrc", ".prettierrc", ".npmrc", ".dockerignore"
]);

export const RICH_DOCUMENT_EXTENSIONS = new Set([
    "pdf", "docx", "xlsx", "pptx", "odt", "ods", "odp", "epub", "rtf", "ipynb"
]);

function decodeXmlEntities(text) {
    return text
        .replace(/&amp;/g, "&")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&quot;/g, '"')
        .replace(/&apos;/g, "'")
        .replace(/&#(\d+);/g, (_m, code) => {
            const num = Number(code);
            return Number.isFinite(num) && num > 0 ? String.fromCodePoint(num) : "";
        })
        .replace(/&#x([0-9a-fA-F]+);/g, (_m, hex) => {
            const num = parseInt(hex, 16);
            return Number.isFinite(num) && num > 0 ? String.fromCodePoint(num) : "";
        });
}

function stripXmlTags(xml, blockTags = []) {
    let out = xml;
    for (const tag of blockTags) {
        out = out.replace(new RegExp(`</${tag}>`, "gi"), "\n");
    }
    out = out.replace(/<[^>]+>/g, "");
    return decodeXmlEntities(out)
        .replace(/\r\n/g, "\n")
        .replace(/[ \t]+\n/g, "\n")
        .replace(/\n{3,}/g, "\n\n")
        .trim();
}

/**
 * Minimal pure-Node ZIP reader supporting stored (method 0) and deflate (method 8) entries
 * via Central Directory headers (works reliably even with data descriptors / streaming ZIPs).
 */
export function readZipEntries(buffer) {
    const entries = new Map();
    if (!Buffer.isBuffer(buffer) || buffer.length < 22) return entries;

    // Locate End of Central Directory (0x06054b50) scanning backward up to 64KB
    const minOffset = Math.max(0, buffer.length - 65557);
    let eocdOffset = -1;
    for (let i = buffer.length - 22; i >= minOffset; i--) {
        if (buffer.readUInt32LE(i) === 0x06054b50) {
            eocdOffset = i;
            break;
        }
    }
    if (eocdOffset < 0) return entries;

    const totalEntries = buffer.readUInt16LE(eocdOffset + 10);
    let cdOffset = buffer.readUInt32LE(eocdOffset + 16);
    const maxEntries = Math.min(totalEntries, 512);

    for (let index = 0; index < maxEntries && cdOffset + 46 <= buffer.length; index++) {
        if (buffer.readUInt32LE(cdOffset) !== 0x02014b50) break;
        const compressionMethod = buffer.readUInt16LE(cdOffset + 10);
        const compressedSize = buffer.readUInt32LE(cdOffset + 20);
        const uncompressedSize = buffer.readUInt32LE(cdOffset + 24);
        const nameLength = buffer.readUInt16LE(cdOffset + 28);
        const extraLength = buffer.readUInt16LE(cdOffset + 30);
        const commentLength = buffer.readUInt16LE(cdOffset + 32);
        const localHeaderOffset = buffer.readUInt32LE(cdOffset + 42);
        const entryName = buffer.toString("utf8", cdOffset + 46, cdOffset + 46 + nameLength);
        cdOffset += 46 + nameLength + extraLength + commentLength;

        if (entryName.endsWith("/") || uncompressedSize > 8 * 1024 * 1024) continue;
        if (localHeaderOffset + 30 > buffer.length) continue;
        if (buffer.readUInt32LE(localHeaderOffset) !== 0x04034b50) continue;

        const localNameLen = buffer.readUInt16LE(localHeaderOffset + 26);
        const localExtraLen = buffer.readUInt16LE(localHeaderOffset + 28);
        const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
        const dataEnd = dataStart + compressedSize;
        if (dataEnd > buffer.length) continue;

        const compressed = buffer.subarray(dataStart, dataEnd);
        try {
            if (compressionMethod === 0) {
                entries.set(entryName, Buffer.from(compressed));
            } else if (compressionMethod === 8) {
                entries.set(entryName, inflateRawSync(compressed));
            }
        } catch {
            // Skip malformed compressed entry
        }
    }
    return entries;
}

function extractDocx(buffer) {
    const entries = readZipEntries(buffer);
    const sections = [];
    const docBuffer = entries.get("word/document.xml");
    if (!docBuffer) return "";

    const parseWordXml = (xml) => {
        const paragraphs = xml.split(/<\/w:p>/i);
        const lines = [];
        for (const p of paragraphs) {
            const cells = p.split(/<\/w:tc>/i).map((c) => {
                const runs = [...c.matchAll(/<w:t[^>]*>([\s\S]*?)<\/w:t>/gi)].map((m) => decodeXmlEntities(m[1]));
                return runs.join("").trim();
            }).filter(Boolean);
            const line = cells.join(" | ").trim();
            if (line) lines.push(line);
        }
        return lines.join("\n");
    };

    const mainText = parseWordXml(docBuffer.toString("utf8"));
    if (mainText) sections.push(mainText);

    for (const [name, buf] of entries) {
        if (/^word\/(?:header|footer)\d+\.xml$/i.test(name)) {
            const extra = parseWordXml(buf.toString("utf8"));
            if (extra) sections.push(`[${name.replace("word/", "")}]\n${extra}`);
        }
    }
    return sections.join("\n\n");
}

function extractXlsx(buffer) {
    const entries = readZipEntries(buffer);
    const sharedStrings = [];
    const sharedBuf = entries.get("xl/sharedStrings.xml");
    if (sharedBuf) {
        const sharedXml = sharedBuf.toString("utf8");
        for (const si of sharedXml.matchAll(/<si\b[^>]*>([\s\S]*?)<\/si>/gi)) {
            const parts = [...si[1].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/gi)].map((m) => decodeXmlEntities(m[1]));
            sharedStrings.push(parts.join(""));
        }
    }

    const sheetNames = [];
    const wbBuf = entries.get("xl/workbook.xml");
    if (wbBuf) {
        for (const m of wbBuf.toString("utf8").matchAll(/<sheet\b[^>]*name="([^"]+)"/gi)) {
            sheetNames.push(decodeXmlEntities(m[1]));
        }
    }

    const sheetEntries = [...entries.entries()]
        .filter(([name]) => /^xl\/worksheets\/sheet\d+\.xml$/i.test(name))
        .sort((a, b) => a[0].localeCompare(b[0], undefined, { numeric: true }));

    const output = [];
    sheetEntries.forEach(([name, buf], idx) => {
        const xml = buf.toString("utf8");
        const rows = [];
        for (const rowMatch of xml.matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/gi)) {
            const cells = [];
            for (const cellMatch of rowMatch[1].matchAll(/<c\b([^>]*)>([\s\S]*?)<\/c>/gi)) {
                const attrs = cellMatch[1];
                const body = cellMatch[2];
                const typeMatch = /\bt="([^"]+)"/i.exec(attrs);
                const type = typeMatch ? typeMatch[1] : "";
                let val = "";
                if (type === "inlineStr") {
                    val = [...body.matchAll(/<t[^>]*>([\s\S]*?)<\/t>/gi)].map((m) => decodeXmlEntities(m[1])).join("");
                } else {
                    const vMatch = /<v[^>]*>([\s\S]*?)<\/v>/i.exec(body);
                    if (vMatch) {
                        const raw = decodeXmlEntities(vMatch[1]);
                        if (type === "s") {
                            const idxNum = Number(raw);
                            val = Number.isInteger(idxNum) && sharedStrings[idxNum] !== undefined ? sharedStrings[idxNum] : raw;
                        } else {
                            val = raw;
                        }
                    }
                }
                cells.push(val.replace(/\r?\n/g, " ").trim());
            }
            if (cells.some(Boolean)) rows.push(cells.join(" | "));
            if (rows.length >= 400) break;
        }
        const label = sheetNames[idx] || name.replace("xl/worksheets/", "");
        if (rows.length) output.push(`### Лист: ${label}\n${rows.join("\n")}`);
    });
    return output.join("\n\n");
}

function extractPptx(buffer) {
    const entries = readZipEntries(buffer);
    const slides = [...entries.entries()]
        .filter(([name]) => /^ppt\/slides\/slide\d+\.xml$/i.test(name))
        .sort((a, b) => a[0].localeCompare(b[0], undefined, { numeric: true }));

    return slides.map(([name, buf], idx) => {
        const xml = buf.toString("utf8");
        const lines = [...xml.matchAll(/<a:p\b[^>]*>([\s\S]*?)<\/a:p>/gi)]
            .map((m) => [...m[1].matchAll(/<a:t[^>]*>([\s\S]*?)<\/a:t>/gi)].map((t) => decodeXmlEntities(t[1])).join("").trim())
            .filter(Boolean);
        return lines.length ? `### Слайд ${idx + 1} (${name.split("/").at(-1)})\n${lines.join("\n")}` : "";
    }).filter(Boolean).join("\n\n");
}

function extractOpenDocument(buffer) {
    const entries = readZipEntries(buffer);
    const content = entries.get("content.xml");
    if (!content) return "";
    return stripXmlTags(content.toString("utf8"), ["text:p", "text:h", "table:table-row"]);
}

function extractEpub(buffer) {
    const entries = readZipEntries(buffer);
    const htmlEntries = [...entries.entries()]
        .filter(([name]) => /\.(?:x?html?|htm)$/i.test(name))
        .sort((a, b) => a[0].localeCompare(b[0], undefined, { numeric: true }))
        .slice(0, 30);

    return htmlEntries.map(([name, buf]) => {
        const raw = buf.toString("utf8")
            .replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, " ");
        const clean = stripXmlTags(raw, ["p", "h1", "h2", "h3", "h4", "li", "tr", "div", "br"]);
        return clean ? `### ${name.split("/").at(-1)}\n${clean}` : "";
    }).filter(Boolean).join("\n\n");
}

function extractIpynb(text) {
    try {
        const nb = JSON.parse(text);
        if (!Array.isArray(nb?.cells)) return text;
        const lang = nb?.metadata?.kernelspec?.language || nb?.metadata?.language_info?.name || "python";
        return nb.cells.map((cell, idx) => {
            const src = Array.isArray(cell.source) ? cell.source.join("") : String(cell.source || "");
            if (cell.cell_type === "markdown") return src.trim();
            const outputs = Array.isArray(cell.outputs)
                ? cell.outputs.map((o) => {
                    if (Array.isArray(o.text)) return o.text.join("");
                    if (Array.isArray(o.data?.["text/plain"])) return o.data["text/plain"].join("");
                    if (o.ename) return `${o.ename}: ${o.evalue || ""}`;
                    return "";
                }).filter(Boolean).join("\n").slice(0, 1000)
                : "";
            return `### Ячейка ${idx + 1} (${cell.cell_type})\n\`\`\`${lang}\n${src.trimEnd()}\n\`\`\`${outputs ? `\nВывод:\n\`\`\`\n${outputs.trimEnd()}\n\`\`\`` : ""}`;
        }).filter(Boolean).join("\n\n");
    } catch {
        return text;
    }
}

function extractRtf(text) {
    return text
        .replace(/\{\\\*(?:[^{}]|\{[^{}]*\})*\}/g, "")
        .replace(/\\par[d]?/g, "\n")
        .replace(/\\tab/g, "\t")
        .replace(/\\line/g, "\n")
        .replace(/\\'([0-9a-fA-F]{2})/g, (_m, hex) => Buffer.from(hex, "hex").toString("latin1"))
        .replace(/\\u(-?\d+)\??/g, (_m, code) => {
            const n = Number(code);
            return String.fromCodePoint(n < 0 ? n + 65536 : n);
        })
        .replace(/\\[a-zA-Z]+-?\d* ?/g, "")
        .replace(/[{}]/g, "")
        .replace(/\n{3,}/g, "\n\n")
        .trim();
}

function decodePdfLiteralString(raw) {
    let out = "";
    for (let i = 0; i < raw.length; i++) {
        const ch = raw[i];
        if (ch !== "\\") {
            out += ch;
            continue;
        }
        const next = raw[++i];
        if (next === undefined) break;
        if (next === "n") out += "\n";
        else if (next === "r") out += "\r";
        else if (next === "t") out += "\t";
        else if (next === "b") out += "\b";
        else if (next === "f") out += "\f";
        else if (next === "(" || next === ")" || next === "\\") out += next;
        else if (/[0-7]/.test(next)) {
            let oct = next;
            if (i + 1 < raw.length && /[0-7]/.test(raw[i + 1])) oct += raw[++i];
            if (i + 1 < raw.length && /[0-7]/.test(raw[i + 1])) oct += raw[++i];
            out += String.fromCharCode(parseInt(oct, 8));
        } else if (next !== "\r" && next !== "\n") {
            out += next;
        }
    }
    if (out.length >= 2 && out.charCodeAt(0) === 0xfe && out.charCodeAt(1) === 0xff) {
        const bytes = Buffer.from(out.slice(2), "latin1");
        if (bytes.length % 2 === 0) {
            bytes.swap16();
            return bytes.toString("utf16le");
        }
    }
    return out;
}

export function extractPdfText(buffer) {
    if (!Buffer.isBuffer(buffer)) return "";
    const latin = buffer.toString("latin1");
    const chunks = [];
    const streamRegex = /<<([\s\S]*?)>>\s*stream\r?\n([\s\S]*?)endstream/g;
    let match;
    while ((match = streamRegex.exec(latin)) !== null) {
        const dict = match[1];
        const rawStream = Buffer.from(match[2], "latin1");
        let contentStr = "";
        try {
            if (/\/FlateDecode/i.test(dict)) {
                contentStr = inflateSync(rawStream).toString("latin1");
            } else if (!/\/Filter/i.test(dict)) {
                contentStr = rawStream.toString("latin1");
            }
        } catch {
            continue;
        }
        if (!contentStr || (!contentStr.includes("BT") && !contentStr.includes("Tj") && !contentStr.includes("TJ"))) {
            continue;
        }
        const btBlocks = contentStr.match(/BT[\s\S]*?ET/g) || [contentStr];
        for (const block of btBlocks) {
            const lineParts = [];
            for (const op of block.matchAll(/\((?:\\.|[^\\()])*\)\s*(?:Tj|'|")|\[([\s\S]*?)\]\s*TJ/g)) {
                if (op[1] !== undefined) {
                    const inner = [...op[1].matchAll(/\(((?:\\.|[^\\()])*)\)/g)]
                        .map((m) => decodePdfLiteralString(m[1]))
                        .join("");
                    if (inner.trim()) lineParts.push(inner);
                } else {
                    const lit = /^\(((?:\\.|[^\\()])*)\)/.exec(op[0]);
                    if (lit) {
                        const decoded = decodePdfLiteralString(lit[1]);
                        if (decoded.trim()) lineParts.push(decoded);
                    }
                }
            }
            if (lineParts.length) chunks.push(lineParts.join(" "));
        }
    }
    return chunks.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

export function summarizeCsvOrTsv(text, delimiter = ",") {
    const lines = text.replace(/\r\n/g, "\n").split("\n").filter((l) => l.trim().length > 0);
    if (!lines.length) return text;
    const headers = lines[0].split(delimiter).map((h) => h.trim());
    const preview = lines.slice(0, 40).join("\n");
    return `Табличный файл (${lines.length} строк, колонок: ${headers.length}: ${headers.slice(0, 20).join(", ")})\n\n${preview}${lines.length > 40 ? `\n... (показаны первые 40 из ${lines.length} строк)` : ""}`;
}

export function extractAttachmentContent(name, mimeType, buffer) {
    const lowerName = name.toLowerCase();
    const extension = lowerName.includes(".") ? lowerName.split(".").at(-1) : "";

    if (extension === "docx") {
        const text = extractDocx(buffer);
        return { kind: "code", language: "text", text: text || "[DOCX: не удалось извлечь текст или документ пуст]" };
    }
    if (extension === "xlsx") {
        const text = extractXlsx(buffer);
        return { kind: "code", language: "markdown", text: text || "[XLSX: таблица пуста]" };
    }
    if (extension === "pptx") {
        const text = extractPptx(buffer);
        return { kind: "code", language: "markdown", text: text || "[PPTX: слайды не содержат текста]" };
    }
    if (["odt", "ods", "odp"].includes(extension)) {
        const text = extractOpenDocument(buffer);
        return { kind: "code", language: "text", text: text || "[OpenDocument: текст не найден]" };
    }
    if (extension === "epub") {
        const text = extractEpub(buffer);
        return { kind: "code", language: "markdown", text: text || "[EPUB: текст не найден]" };
    }
    if (extension === "pdf") {
        const extracted = extractPdfText(buffer);
        return {
            kind: "pdf",
            language: "text",
            text: extracted || "[PDF-документ (передан в Gemini напрямую для полного визуального и OCR-анализа)]",
            rawData: buffer.toString("base64")
        };
    }
    if (extension === "rtf") {
        return { kind: "code", language: "text", text: extractRtf(buffer.toString("utf8")) };
    }
    if (extension === "ipynb") {
        return { kind: "code", language: "markdown", text: extractIpynb(buffer.toString("utf8")) };
    }
    if (extension === "csv" || extension === "tsv") {
        const raw = buffer.toString("utf8");
        return { kind: "code", language: extension, text: raw, summary: summarizeCsvOrTsv(raw, extension === "tsv" ? "\t" : ",") };
    }

    if (buffer.includes(0)) {
        return { error: `Файл «${name}» содержит бинарные данные и не является текстовым или поддерживаемым документом.` };
    }
    const text = buffer.toString("utf8");
    return { kind: "code", language: extension || "text", text };
}

export function isSupportedUploadFile(name, mimeType = "") {
    const lowerMime = String(mimeType).toLowerCase();
    if (IMAGE_MIME_TYPES.has(lowerMime)) return true;
    const base = String(name || "").split(/[\\/]/).at(-1).toLowerCase();
    if (SPECIAL_TEXT_FILENAMES.has(base)) return true;
    const ext = base.includes(".") ? base.split(".").at(-1) : "";
    if (["png", "jpg", "jpeg", "webp", "gif"].includes(ext)) return true;
    if (TEXT_CODE_EXTENSIONS.has(ext) || RICH_DOCUMENT_EXTENSIONS.has(ext)) return true;
    if (lowerMime.startsWith("text/") || lowerMime === "application/json" || lowerMime === "application/xml" || lowerMime === "application/pdf") {
        return true;
    }
    return false;
}
