import { existsSync, openSync, closeSync, readSync } from "node:fs";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { extractPdfText } from "../utils/file-extractor.js";
import {
    assertSafePublicUrl,
    safeFetchWithRedirects,
    safeGroundingUrl,
    safePublicUrl,
    sanitizeUntrustedWebText,
    SecurityUrlError
} from "./security-guard.js";

const execFileAsync = promisify(execFile);

const CACHE_TTL_MS = 5 * 60_000;
const CACHE_MAX_ENTRIES = 200;
const DEFAULT_FETCH_TIMEOUT_MS = 4800;
const DEFAULT_BROWSER_TIMEOUT_MS = 6500;
const DEFAULT_MAX_BYTES = 2_500_000;

const BROWSER_CANDIDATE_PATHS = [
    process.env.FORMA_CHROME_PATH,
    process.env.CHROME_PATH,
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
].filter(Boolean);

export function findBrowserExecutable() {
    for (const candidate of BROWSER_CANDIDATE_PATHS) {
        try {
            if (!existsSync(candidate)) continue;
            // Debian may leave a shell launcher behind without its browser binary.
            if (candidate === "/usr/bin/chromium" && !existsSync("/usr/lib/chromium/chromium")) {
                const fd = openSync(candidate, "r");
                try {
                    const header = Buffer.alloc(1024);
                    readSync(fd, header, 0, header.length, 0);
                    if (header.toString().startsWith("#!") && header.includes("LIBDIR=/usr/lib/$APPNAME")) continue;
                } finally { closeSync(fd); }
            }
            return candidate;
        } catch {}
    }
    return "";
}

/**
 * Decodes legacy Google News RSS base64 article tokens (`CBMi...` / `CAIi...`) to the publisher URL in 0ms.
 */
export function decodeGoogleNewsUrlFast(rawUrl = "") {
    try {
        const u = new URL(String(rawUrl || "").trim());
        if (!/^news\.google\.com$/i.test(u.hostname)) return "";
        const m = /\/(?:rss\/)?articles\/([A-Za-z0-9_-]+)/i.exec(u.pathname);
        if (!m?.[1]) return "";
        const padded = m[1].replace(/-/g, "+").replace(/_/g, "/");
        const decoded = Buffer.from(padded, "base64").toString("latin1");
        const urlMatch = /(https?:\/\/[a-z0-9.-]+\.[a-z]{2,}[^\s"'<>\x00-\x1f\x7f]*)/i.exec(decoded);
        if (!urlMatch?.[1]) return "";
        const candidate = urlMatch[1].replace(/[^\x20-\x7e]+$/g, "").replace(/[.,;:!?)]+$/, "");
        if (/news\.google\.com/i.test(candidate)) return "";
        return safePublicUrl(candidate, { allowHttp: true }) || "";
    } catch {
        return "";
    }
}

export function decodeHtmlEntities(str) {
    return String(str || "")
        .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
        .replace(/&nbsp;/gi, " ")
        .replace(/&amp;/gi, "&")
        .replace(/&lt;/gi, "<")
        .replace(/&gt;/gi, ">")
        .replace(/&quot;/gi, '"')
        .replace(/&#39;|&apos;|&rsquo;|&lsquo;/gi, "'")
        .replace(/&ldquo;|&rdquo;|&laquo;|&raquo;/gi, '"')
        .replace(/&mdash;|&ndash;/gi, "—")
        .replace(/&#(\d+);/g, (_m, dec) => {
            const n = Number(dec);
            return Number.isFinite(n) && n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : "";
        })
        .replace(/&#x([0-9a-f]+);/gi, (_m, hex) => {
            const n = parseInt(hex, 16);
            return Number.isFinite(n) && n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : "";
        });
}

function stripTags(html) {
    return decodeHtmlEntities(String(html || "").replace(/<[^>]+>/g, " "))
        .replace(/\s+/g, " ")
        .trim();
}

export function extractMetaTags(html) {
    const map = {};
    const str = String(html || "");
    for (const match of str.matchAll(/<meta\b([^>]+)>/gi)) {
        const attrs = match[1];
        const key = (/(?:property|name|itemprop|http-equiv)=["']([^"']+)["']/i.exec(attrs)?.[1] || "").trim().toLowerCase();
        const content = (/content=["']([\s\S]*?)["']/i.exec(attrs)?.[1] || "").trim();
        if (key && content && !map[key]) {
            map[key] = decodeHtmlEntities(content);
        }
    }
    return map;
}

export function normalizeIsoDate(raw) {
    const val = String(raw || "").trim();
    if (!val) return "";
    const parsed = Date.parse(val);
    if (Number.isNaN(parsed)) return "";
    const yr = new Date(parsed).getUTCFullYear();
    if (yr < 1990 || yr > 2100) return "";
    return new Date(parsed).toISOString();
}

export function extractJsonLdObjects(html) {
    const results = [];
    for (const m of String(html || "").matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
        const raw = (m[1] || "").trim();
        if (!raw || raw.length > 60_000) continue;
        try {
            const parsed = JSON.parse(raw);
            const queue = Array.isArray(parsed) ? [...parsed] : [parsed];
            while (queue.length && results.length < 16) {
                const item = queue.shift();
                if (!item || typeof item !== "object") continue;
                if (Array.isArray(item["@graph"])) {
                    queue.push(...item["@graph"]);
                    continue;
                }
                results.push(item);
            }
        } catch {}
    }
    return results;
}

export function extractMetadataFromHtml(html, baseUrl = "") {
    const str = String(html || "");
    const meta = extractMetaTags(str);
    const jsonLd = extractJsonLdObjects(str);

    const htmlTitle = stripTags(/<title[^>]*>([\s\S]*?)<\/title>/i.exec(str)?.[1] || "");
    const canonicalRaw =
        /<link[^>]+rel=["'][^"']*\bcanonical\b[^"']*["'][^>]+href=["']([^"']+)["']/i.exec(str)?.[1] ||
        /<link[^>]+href=["']([^"']+)["'][^>]+rel=["'][^"']*\bcanonical\b[^"']*["']/i.exec(str)?.[1] ||
        meta["og:url"] ||
        "";
    let canonicalUrl = "";
    if (canonicalRaw && baseUrl) {
        try { canonicalUrl = safePublicUrl(new URL(canonicalRaw, baseUrl).href, { allowHttp: true }); } catch {}
    }

    let ldHeadline = "";
    let ldPublished = "";
    let ldModified = "";
    let ldAuthor = "";
    let ldType = "";
    let ldPrice = "";
    const ldImages = [];

    for (const obj of jsonLd) {
        ldType = ldType || (Array.isArray(obj["@type"]) ? obj["@type"].join(", ") : String(obj["@type"] || ""));
        ldHeadline = ldHeadline || String(obj.headline || obj.name || "").trim();
        ldPublished = ldPublished || String(obj.datePublished || obj.dateCreated || "").trim();
        ldModified = ldModified || String(obj.dateModified || "").trim();
        if (!ldAuthor && obj.author) {
            if (typeof obj.author === "string") ldAuthor = obj.author;
            else if (Array.isArray(obj.author)) ldAuthor = obj.author.map((a) => a?.name || a).filter(Boolean).join(", ");
            else if (obj.author?.name) ldAuthor = String(obj.author.name);
        }
        const offer = Array.isArray(obj.offers) ? obj.offers[0] : obj.offers;
        if (!ldPrice && offer?.price != null) {
            ldPrice = `${offer.price} ${offer.priceCurrency || ""}`.trim();
        }
        const imgVal = obj.image || obj.thumbnailUrl;
        if (typeof imgVal === "string") ldImages.push(imgVal);
        else if (Array.isArray(imgVal)) {
            for (const x of imgVal) {
                if (typeof x === "string") ldImages.push(x);
                else if (x?.url) ldImages.push(x.url);
            }
        } else if (imgVal?.url) {
            ldImages.push(imgVal.url);
        }
    }

    const timeTagDate =
        /<time[^>]+datetime=["']([^"']+)["']/i.exec(str)?.[1] || "";

    const publishedAt = normalizeIsoDate(
        meta["article:published_time"] ||
        meta["og:article:published_time"] ||
        meta["publish_date"] ||
        meta["pubdate"] ||
        meta["date"] ||
        meta["dc.date"] ||
        meta["dc.date.issued"] ||
        ldPublished ||
        timeTagDate
    );
    const modifiedAt = normalizeIsoDate(
        meta["article:modified_time"] ||
        meta["og:updated_time"] ||
        meta["last-modified"] ||
        ldModified
    );

    const lang = (/<html[^>]+lang=["']([^"']+)["']/i.exec(str)?.[1] || meta["og:locale"] || "").trim().slice(0, 24);

    return {
        title: (meta["og:title"] || meta["twitter:title"] || ldHeadline || htmlTitle || "").slice(0, 240),
        description: (meta["description"] || meta["og:description"] || meta["twitter:description"] || "").slice(0, 600),
        siteName: (meta["og:site_name"] || meta["application-name"] || "").slice(0, 120),
        author: (meta["author"] || meta["article:author"] || ldAuthor || "").slice(0, 160),
        publishedAt,
        modifiedAt,
        canonicalUrl,
        lang,
        contentType: ldType || meta["og:type"] || "",
        structuredPrice: ldPrice,
        metaImages: [
            meta["og:image:secure_url"],
            meta["og:image"],
            meta["og:image:url"],
            meta["twitter:image:src"],
            meta["twitter:image"],
            ...ldImages
        ].filter(Boolean)
    };
}

export function extractTablesFromHtml(html) {
    const tables = [];
    for (const tableMatch of String(html || "").matchAll(/<table\b[^>]*>([\s\S]*?)<\/table>/gi)) {
        const rawTable = tableMatch[1];
        const rows = [];
        for (const tr of rawTable.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)) {
            const cells = [];
            for (const cell of tr[1].matchAll(/<(?:th|td)\b[^>]*>([\s\S]*?)<\/(?:th|td)>/gi)) {
                cells.push(stripTags(cell[1]).replace(/\|/g, "\\|").slice(0, 140));
            }
            if (cells.some(Boolean)) rows.push(cells);
            if (rows.length >= 25) break;
        }
        if (rows.length < 2) continue;
        const colCount = Math.max(...rows.map((r) => r.length));
        if (colCount < 2 || colCount > 12) continue;
        const normalized = rows.map((r) => {
            const padded = [...r];
            while (padded.length < colCount) padded.push("");
            return `| ${padded.join(" | ")} |`;
        });
        const separator = `| ${Array(colCount).fill("---").join(" | ")} |`;
        tables.push([normalized[0], separator, ...normalized.slice(1)].join("\n"));
        if (tables.length >= 5) break;
    }
    return tables;
}

export function extractLinksFromHtml(html, baseUrl) {
    const links = [];
    const seen = new Set();
    for (const m of String(html || "").matchAll(/<a\b[^>]+href=["']([^"'#]+)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
        const rawHref = decodeHtmlEntities(m[1]).trim();
        if (!rawHref || /^(?:javascript|mailto|tel|data):/i.test(rawHref)) continue;
        let absUrl = "";
        try {
            absUrl = safePublicUrl(new URL(rawHref, baseUrl).href, { allowHttp: true });
        } catch {
            continue;
        }
        if (!absUrl || seen.has(absUrl)) continue;
        const text = stripTags(m[2]).slice(0, 140);
        seen.add(absUrl);
        links.push({ url: absUrl, text: text || absUrl });
        if (links.length >= 60) break;
    }
    return links;
}

export function extractImagesFromHtml(html, baseUrl, metadata = null) {
    const meta = metadata || extractMetadataFromHtml(html, baseUrl);
    const candidates = [];
    const seen = new Set();

    const pushCandidate = (raw, alt, category = "photo") => {
        if (!raw || raw.startsWith("data:") || /\.(?:svg|ico|gif)(?:$|\?)/i.test(raw)) return;
        if (/(?:spacer|pixel|1x1|blank|sprite|loader|spinner|tracking|doubleclick|header_menu|hamburger|logo_valve|valve_logo|logo_steam|footer_logo|store_nav|\/public\/shared\/|\/public\/images\/|\/v6\/images\/|responsive_menu|capsule_sm_120|capsule_184x69|capsule_231x87|capsule_467x181|header_292x136|\.116x65\.|\.600x338\.|community_assets|avatars\/|avatar_|helpshift|discord\.com\/assets|discordapp\.com\/(?:avatars|emojis|stickers)|i\.ytimg\.com\/vi\/[^/]+\/(?:default|mqdefault|hqdefault|sddefault)\.jpg|\/315x250|\/200x\d+|\/150x\d+|checkmark|badge|award|emote|sticker|\bico_|\bicon_|avatar)/i.test(raw)) return;
        let resolved = "";
        try {
            const abs = new URL(raw, baseUrl);
            if (/steam(?:powered|community)\.com/i.test(baseUrl) && !/store_item_assets\/steam\/apps\/\d+|steamstatic\.com\/steamcommunity\/public\/images\/apps\/\d+\/[^/]+\.(?:jpg|jpeg|png|webp)/i.test(abs.href)) {
                return;
            }
            resolved = safeGroundingUrl(abs.href);
        } catch {
            return;
        }
        if (!resolved || seen.has(resolved)) return;
        seen.add(resolved);
        const cleanAlt = String(alt || meta.title || "").replace(/<[^>]*>?/g, " ").replace(/\s+/g, " ").trim().slice(0, 180);
        candidates.push({
            url: resolved,
            title: cleanAlt || String(meta.title || "").slice(0, 180),
            category
        });
    };

    for (const imgUrl of meta.metaImages || []) {
        pushCandidate(imgUrl, meta.title, "cover");
    }

    for (const m of String(html || "").matchAll(/<img\b([^>]+)>/gi)) {
        const attrs = m[1];
        const rawSrc = (/(?:src|data-src|data-lazy-src|data-original)=["']([^"']+)["']/i.exec(attrs)?.[1] || "").trim();
        if (!rawSrc) continue;
        const wMatch = /\bwidth=["']?(\d+)/i.exec(attrs);
        const hMatch = /\bheight=["']?(\d+)/i.exec(attrs);
        if ((wMatch && Number(wMatch[1]) > 0 && Number(wMatch[1]) < 480) || (hMatch && Number(hMatch[1]) > 0 && Number(hMatch[1]) < 270)) continue;
        const alt = (/alt=["']([^"']*)["']/i.exec(attrs)?.[1] || "").trim();
        const cat = /screenshot|screen/i.test(`${rawSrc} ${alt}`) ? "screenshot"
            : /logo/i.test(`${rawSrc} ${alt}`) ? "logo"
                : /banner|hero|header/i.test(`${rawSrc} ${alt}`) ? "banner"
                    : "photo";
        pushCandidate(rawSrc, decodeHtmlEntities(alt), cat);
        if (candidates.length >= 12) break;
    }

    return candidates;
}

export function extractVideosFromHtml(html, baseUrl, metadata = null) {
    const rawHtml = String(html || "");
    if (!rawHtml) return [];
    const meta = metadata || extractMetadataFromHtml(rawHtml, baseUrl);
    const fallbackPoster = safeGroundingUrl((meta?.metaImages || [])[0] || "") || "";
    const videos = [];
    const seen = new Set();

    const cleanMetaTitle = String(meta?.title || "")
        .replace(/^Приложения в Google Play\s*[–-]\s*/i, "")
        .replace(/\s*[–-]\s*(?:Apps on Google Play|App Store|Steam)$/i, "")
        .trim();
    const isGooglePlay = /play\.google\.com\/store\/apps\/details/i.test(baseUrl);
    const isAppStore = /apps\.apple\.com\//i.test(baseUrl);

    const isDecorativeVideoUrl = (videoUrl = "") =>
        /(?:icon[-_]|favicon|sprite|spinner|loader|logo|emoji|sticker|avatar|badge|ambient|particles|bg[-_]|background[-_]|deco|watermark)/i.test(videoUrl);

    const pushEmbed = (videoId, title = "", extra = {}) => {
        if (!videoId || !/^[A-Za-z0-9_-]{11}$/.test(videoId)) return;
        const embedUrl = safeGroundingUrl(`https://www.youtube-nocookie.com/embed/${videoId}?rel=0&playsinline=1`);
        const posterUrl = safeGroundingUrl(`https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`) || fallbackPoster;
        const watchUrl = safeGroundingUrl(`https://www.youtube.com/watch?v=${videoId}`);
        if (!embedUrl || !posterUrl || seen.has(embedUrl) || seen.has(`yt:${videoId}`)) return;
        seen.add(embedUrl);
        seen.add(`yt:${videoId}`);
        videos.push({
            url: posterUrl,
            embedUrl,
            mediaType: "video",
            category: "trailer",
            title: String(title || cleanMetaTitle || "Трейлер").slice(0, 180),
            sourceUrl: watchUrl || baseUrl,
            ...extra
        });
    };

    const pushDirectVideo = (rawVideoUrl, posterRaw = "", title = "", extra = {}) => {
        let resolved = "";
        try {
            resolved = safeGroundingUrl(new URL(rawVideoUrl, baseUrl).href);
        } catch {
            return;
        }
        if (!resolved || seen.has(resolved)) return;
        if (!/\.(?:mp4|webm|m4v)(?:$|\?)/i.test(resolved)) return;
        if (isDecorativeVideoUrl(resolved)) return;
        seen.add(resolved);
        let poster = fallbackPoster;
        if (posterRaw) {
            try { poster = safeGroundingUrl(new URL(posterRaw, baseUrl).href) || fallbackPoster; } catch {}
        }
        if (!poster) return;
        videos.push({
            url: poster,
            videoUrl: resolved,
            mediaType: "video",
            category: "trailer",
            title: String(title || cleanMetaTitle || "Видео-трейлер").slice(0, 180),
            sourceUrl: baseUrl,
            ...extra
        });
    };

    if (isGooglePlay) {
        const playMp4Ids = new Set();
        for (const m of rawHtml.matchAll(/https:\/\/play-games\.googleusercontent\.com\/vp\/mp4\/[^"'\s<>\\]+\/([A-Za-z0-9_-]{11})\.(?:mp4|webm)/gi)) {
            playMp4Ids.add(m[1]);
            const ytPoster = `https://i.ytimg.com/vi/${m[1]}/hqdefault.jpg`;
            pushDirectVideo(m[0], fallbackPoster || ytPoster, `${cleanMetaTitle || "Google Play"} — Трейлер Google Play`, { isStoreTrailer: true });
            if (videos.length >= 2) break;
        }
        for (const m of rawHtml.matchAll(/data-trailer-url=["']([^"']*youtube(?:-nocookie)?\.com\/embed\/([A-Za-z0-9_-]{11})[^"']*)["']/gi)) {
            if (playMp4Ids.has(m[2])) continue;
            pushEmbed(m[2], `${cleanMetaTitle || "Google Play"} — Трейлер Google Play`, { isStoreTrailer: true });
            if (videos.length >= 2) break;
        }
        return videos.slice(0, 2);
    }

    if (isAppStore) {
        for (const m of rawHtml.matchAll(/https:\/\/[^"'\s<>\\]+(?:\.mzstatic\.com|apptrailers\.itunes\.apple\.com)\/[^"'\s<>\\]+\.(?:mp4|m4v)(?:\?[^"'\s<>\\]*)?/gi)) {
            pushDirectVideo(m[0], fallbackPoster, `${cleanMetaTitle || "App Store"} — Превью App Store`, { isStoreTrailer: true });
            if (videos.length >= 2) break;
        }
    }

    for (const m of rawHtml.matchAll(/(?:data-trailer-url|src)=["']([^"']*youtube(?:-nocookie)?\.com\/embed\/([A-Za-z0-9_-]{11})[^"']*)["']/gi)) {
        pushEmbed(m[2], cleanMetaTitle);
        if (videos.length >= 3) break;
    }
    for (const m of rawHtml.matchAll(/<meta\b[^>]+property=["']og:video(?::secure_url|:url)?["'][^>]+content=["']([^"']+)["']/gi)) {
        pushDirectVideo(m[1], fallbackPoster, cleanMetaTitle);
    }
    for (const m of rawHtml.matchAll(/<(?:video|source)\b[^>]+src=["']([^"']+)["']([^>]*)>/gi)) {
        const posterAttr = /\bposter=["']([^"']+)["']/i.exec(m[0])?.[1] || "";
        pushDirectVideo(m[1], posterAttr || fallbackPoster, cleanMetaTitle);
        if (videos.length >= 4) break;
    }
    return videos.slice(0, 4);
}

export function extractMainContentFromHtml(html, url = "") {
    const rawHtml = String(html || "");
    const metadata = extractMetadataFromHtml(rawHtml, url);
    const tables = extractTablesFromHtml(rawHtml);

    // Strip non-content boilerplate blocks
    let cleaned = rawHtml
        .replace(/<!--[\s\S]*?-->/g, " ")
        .replace(/<(script|style|noscript|svg|canvas|template|iframe|header|footer|nav|aside|form|button|dialog)\b[\s\S]*?<\/\1>/gi, " ");

    // Prefer <article> or <main> if it contains rich content
    const mainMatch =
        /<article\b[^>]*>([\s\S]{350,}?)<\/article>/i.exec(cleaned) ||
        /<main\b[^>]*>([\s\S]{350,}?)<\/main>/i.exec(cleaned);
    if (mainMatch?.[1]) {
        cleaned = mainMatch[1];
    }

    // Preserve headings, paragraphs, list items cleanly as readable text blocks
    cleaned = cleaned
        .replace(/<h([1-4])\b[^>]*>([\s\S]*?)<\/h\1>/gi, (_m, lvl, txt) => `\n\n${"#".repeat(Number(lvl))} ${stripTags(txt)}\n`)
        .replace(/<li\b[^>]*>([\s\S]*?)<\/li>/gi, (_m, txt) => `\n- ${stripTags(txt)}`)
        .replace(/<blockquote\b[^>]*>([\s\S]*?)<\/blockquote>/gi, (_m, txt) => `\n> ${stripTags(txt)}\n`)
        .replace(/<(?:p|div|section|br|tr)\b[^>]*>/gi, "\n")
        .replace(/<\/(?:p|div|section|table|ul|ol)>/gi, "\n");

    const plain = decodeHtmlEntities(cleaned.replace(/<[^>]+>/g, " "))
        .split("\n")
        .map((line) => line.replace(/[ \t]+/g, " ").trim())
        .filter((line) => {
            if (!line) return false;
            if (/^(?:cookie|cookies|accept all|privacy policy|политика конфиденциальности|подписаться|войти|регистрация)$/iu.test(line)) {
                return false;
            }
            return true;
        })
        .join("\n")
        .replace(/\n{3,}/g, "\n\n")
        .trim();

    const blockedChallenge =
        /(?:cf-browser-verification|Just a moment\.\.\.|Attention Required!\s*\|\s*Cloudflare|Please enable cookies|g-recaptcha|hcaptcha|turnstile|Are you a robot|Verify you are human)/i.test(rawHtml) &&
        plain.length < 400;

    return {
        metadata,
        tables,
        text: sanitizeUntrustedWebText(
            [
                metadata.description && !plain.includes(metadata.description.slice(0, 60)) ? metadata.description : "",
                metadata.structuredPrice ? `Цена (Schema.org): ${metadata.structuredPrice}` : "",
                tables.length ? `Таблицы на странице:\n${tables.slice(0, 3).join("\n\n")}` : "",
                plain
            ].filter(Boolean).join("\n\n"),
            20_000
        ),
        blockedReason: blockedChallenge ? "CAPTCHA_OR_BOT_WALL" : ""
    };
}

export function isLikelyJsRenderedShell(html, extractedText) {
    const raw = String(html || "");
    const cleanLen = String(extractedText || "").trim().length;
    if (cleanLen >= 420) return false;
    if (/(?:id=["'](?:root|app|__next|__nuxt)["']|enable JavaScript|You need to enable JavaScript|window\.__INITIAL_STATE__|__NEXT_DATA__)/i.test(raw)) {
        return true;
    }
    return raw.length > 3500 && cleanLen < 220;
}

export function extractRelevantExcerpts(text, query = "", maxChars = 3200) {
    const clean = String(text || "").trim();
    if (!clean || clean.length <= maxChars) return clean;
    const tokens = String(query || "")
        .toLowerCase()
        .split(/[^\p{L}\p{N}_-]+/u)
        .filter((t) => t.length >= 3);
    if (!tokens.length) return clean.slice(0, maxChars);

    const rawBlocks = clean.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
    const paragraphs = rawBlocks.length >= 2 ? rawBlocks : clean.split(/\n+/).map((p) => p.trim()).filter(Boolean);
    if (paragraphs.length <= 2) return clean.slice(0, maxChars);

    const scored = paragraphs.map((p, idx) => {
        const low = p.toLowerCase();
        let score = idx < 2 ? 2 : 0; // lead paragraph bonus
        for (const t of tokens) {
            if (low.includes(t)) score += 3;
        }
        if (/^\|.+\|/m.test(p) && /\d/.test(p)) score += 4;
        else if (/\d{4}|\d+%|\$\d|€\d|грн|₽/.test(p)) score += 1.5;
        return { idx, p, score };
    });

    const selectedIdx = new Set();
    let total = 0;
    // Always include lead paragraph
    if (paragraphs[0]) {
        selectedIdx.add(0);
        total += paragraphs[0].length + 2;
    }
    for (const entry of scored.sort((a, b) => b.score - a.score || a.idx - b.idx)) {
        if (selectedIdx.has(entry.idx)) continue;
        if (total + entry.p.length + 2 > maxChars) continue;
        selectedIdx.add(entry.idx);
        total += entry.p.length + 2;
    }

    return [...selectedIdx]
        .sort((a, b) => a - b)
        .map((idx) => paragraphs[idx])
        .join("\n\n")
        .slice(0, maxChars);
}

async function tryTrafilaturaCli(html, url) {
    if (!process.env.FORMA_ENABLE_TRAFILATURA) return "";
    const cmd = process.env.FORMA_TRAFILATURA_CMD || "trafilatura";
    try {
        const child = execFileAsync(cmd, ["--URL", url, "--output-format", "txt"], {
            timeout: 3500,
            maxBuffer: 512 * 1024,
            input: html
        });
        const { stdout } = await child;
        return String(stdout || "").trim();
    } catch {
        return "";
    }
}

async function fetchGitHubApiPage(url, timeoutMs = 6000) {
    try {
        const parsed = new URL(url);
        if (parsed.hostname.replace(/^www\./, "") !== "github.com") return null;
        const headers = { "User-Agent": "FormaStudio/2.0", Accept: "application/vnd.github+json" };

        const blobMatch = /^\/([a-z0-9_.-]+)\/([a-z0-9_.-]+)\/blob\/([^/]+)\/(.+)$/i.exec(parsed.pathname);
        if (blobMatch) {
            const rawUrl = `https://raw.githubusercontent.com/${blobMatch[1]}/${blobMatch[2]}/${blobMatch[3]}/${blobMatch[4]}`;
            const res = await safeFetchWithRedirects(rawUrl, { timeoutMs, maxBytes: 512_000, headers: { "User-Agent": "FormaStudio/2.0" } });
            if (!res.ok) return null;
            const code = sanitizeUntrustedWebText(res.buffer.toString("utf8"), 9000);
            return {
                url,
                finalUrl: url,
                status: 200,
                contentType: "text/plain",
                title: `${blobMatch[1]}/${blobMatch[2]}: ${blobMatch[4]}`,
                domain: "github.com",
                text: `Файл \`${blobMatch[4]}\` из репозитория ${blobMatch[1]}/${blobMatch[2]}:\n\n${code}`,
                metadata: { title: `${blobMatch[1]}/${blobMatch[2]}: ${blobMatch[4]}`, siteName: "GitHub" },
                links: [],
                tables: [],
                images: [{ url: `https://opengraph.githubassets.com/1/${blobMatch[1]}/${blobMatch[2]}`, title: `${blobMatch[1]}/${blobMatch[2]}`, category: "cover" }],
                engine: "github-raw"
            };
        }

        const repoMatch = /^\/([a-z0-9_.-]+)\/([a-z0-9_.-]+)(?:\/(?:tree\/[^/]+\/?|releases.*|issues.*|pulls.*)?)?$/i.exec(parsed.pathname);
        if (!repoMatch) return null;
        const [, owner, repo] = repoMatch;
        const [repoRes, langsRes, contentsRes, releasesRes, readmeRes] = await Promise.all([
            safeFetchWithRedirects(`https://api.github.com/repos/${owner}/${repo}`, { timeoutMs, headers }).catch(() => null),
            safeFetchWithRedirects(`https://api.github.com/repos/${owner}/${repo}/languages`, { timeoutMs, headers }).catch(() => null),
            safeFetchWithRedirects(`https://api.github.com/repos/${owner}/${repo}/contents`, { timeoutMs, headers }).catch(() => null),
            safeFetchWithRedirects(`https://api.github.com/repos/${owner}/${repo}/releases?per_page=3`, { timeoutMs, headers }).catch(() => null),
            safeFetchWithRedirects(`https://raw.githubusercontent.com/${owner}/${repo}/HEAD/README.md`, { timeoutMs, maxBytes: 400_000 }).catch(() => null)
        ]);
        const info = repoRes?.ok ? JSON.parse(repoRes.buffer.toString("utf8")) : null;
        const langs = langsRes?.ok ? JSON.parse(langsRes.buffer.toString("utf8")) : null;
        const contents = contentsRes?.ok ? JSON.parse(contentsRes.buffer.toString("utf8")) : null;
        const releases = releasesRes?.ok ? JSON.parse(releasesRes.buffer.toString("utf8")) : null;
        const readme = readmeRes?.ok ? readmeRes.buffer.toString("utf8").slice(0, 6000) : "";
        if (!info && !readme) return null;

        const langSummary = langs && typeof langs === "object"
            ? Object.entries(langs).slice(0, 8).map(([k, v]) => `${k} (${Math.round(v / 1024)} KB)`).join(", ")
            : "";
        const filesSummary = Array.isArray(contents)
            ? contents.slice(0, 30).map((item) => `${item.type === "dir" ? "[dir]" : "[file]"} ${item.name}`).join(", ")
            : "";
        const releaseSummary = Array.isArray(releases) && releases.length
            ? releases.map((r) => `${r.tag_name}${r.published_at ? ` (${r.published_at.slice(0, 10)})` : ""}`).join(", ")
            : "";

        const fullText = sanitizeUntrustedWebText([
            info?.full_name ? `GitHub-репозиторий: ${info.full_name}` : "",
            info?.description ? `Описание: ${info.description}` : "",
            typeof info?.stargazers_count === "number" ? `Звёзды: ${info.stargazers_count}, форки: ${info.forks_count ?? 0}, открытых issues: ${info.open_issues_count ?? 0}` : "",
            info?.pushed_at ? `Последнее обновление (push): ${info.pushed_at}` : "",
            info?.language ? `Основной язык: ${info.language}` : "",
            langSummary ? `Языки: ${langSummary}` : "",
            releaseSummary ? `Последние релизы: ${releaseSummary}` : "",
            info?.license?.name ? `Лицензия: ${info.license.name}` : "",
            filesSummary ? `Файлы в корне: ${filesSummary}` : "",
            readme ? `README.md:\n${readme}` : ""
        ].filter(Boolean).join("\n"), 12_000);

        return {
            url,
            finalUrl: info?.html_url || url,
            status: 200,
            contentType: "application/vnd.github+json",
            title: info?.full_name || `${owner}/${repo}`,
            domain: "github.com",
            publishedAt: normalizeIsoDate(info?.created_at || ""),
            modifiedAt: normalizeIsoDate(info?.pushed_at || info?.updated_at || ""),
            text: fullText,
            metadata: {
                title: info?.full_name || `${owner}/${repo}`,
                description: info?.description || "",
                siteName: "GitHub",
                publishedAt: normalizeIsoDate(info?.created_at || ""),
                modifiedAt: normalizeIsoDate(info?.pushed_at || info?.updated_at || "")
            },
            links: Array.isArray(contents)
                ? contents.slice(0, 20).map((item) => ({ url: safeGroundingUrl(item.html_url), text: item.name })).filter((l) => l.url)
                : [],
            tables: [],
            images: [{ url: `https://opengraph.githubassets.com/1/${owner}/${repo}`, title: info?.full_name || `${owner}/${repo}`, category: "cover" }],
            engine: "github-api"
        };
    } catch {
        return null;
    }
}

export function createBrowserEngine({
    timeoutMs = DEFAULT_FETCH_TIMEOUT_MS,
    browserTimeoutMs = DEFAULT_BROWSER_TIMEOUT_MS,
    maxBytes = DEFAULT_MAX_BYTES,
    cacheTtlMs = CACHE_TTL_MS,
    enablePlaywright = true,
    fetchImpl = fetch,
    dnsLookup = undefined
} = {}) {
    const pageCache = new Map();
    let sharedBrowserPromise = null;
    let playwrightModule = undefined;

    function getCached(url) {
        const key = String(url || "");
        const hit = pageCache.get(key);
        if (!hit) return null;
        if (Date.now() > hit.expiresAt) {
            pageCache.delete(key);
            return null;
        }
        return hit.data;
    }

    function setCached(url, data) {
        if (!url || !data) return;
        if (pageCache.size >= CACHE_MAX_ENTRIES) {
            const oldestKey = pageCache.keys().next().value;
            if (oldestKey) pageCache.delete(oldestKey);
        }
        pageCache.set(String(url), { expiresAt: Date.now() + cacheTtlMs, data });
    }

    async function loadPlaywrightBrowser() {
        if (!enablePlaywright) return null;
        const executablePath = findBrowserExecutable();
        if (!executablePath) return null;
        if (playwrightModule === undefined) {
            try {
                playwrightModule = await import("playwright-core");
            } catch {
                playwrightModule = null;
            }
        }
        if (!playwrightModule?.chromium) return null;
        if (!sharedBrowserPromise) {
            sharedBrowserPromise = playwrightModule.chromium.launch({
                executablePath,
                headless: true,
                args: [
                    "--no-sandbox",
                    "--disable-setuid-sandbox",
                    "--disable-dev-shm-usage",
                    "--disable-gpu",
                    "--disable-extensions",
                    "--disable-background-networking"
                ]
            }).catch(() => {
                sharedBrowserPromise = null;
                return null;
            });
        }
        const browser = await sharedBrowserPromise;
        if (browser && !browser.isConnected()) {
            sharedBrowserPromise = null;
            return null;
        }
        return browser;
    }

    async function renderWithPlaywright(targetUrl, signalTimeout = browserTimeoutMs) {
        const browser = await loadPlaywrightBrowser();
        if (!browser) return null;
        const context = await browser.newContext({
            javaScriptEnabled: true,
            ignoreHTTPSErrors: false,
            viewport: { width: 1280, height: 800 },
            userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
            locale: "ru-RU"
        });
        try {
            const page = await context.newPage();
            // SSRF & resource guard inside browser network interceptor
            await page.route("**/*", async (route) => {
                const reqUrl = route.request().url();
                const resType = route.request().resourceType();
                if (!/^https?:\/\//i.test(reqUrl)) {
                    return route.abort();
                }
                if (resType === "media" || resType === "font") {
                    return route.abort();
                }
                try {
                    await assertSafePublicUrl(reqUrl, { allowHttp: true, ...(dnsLookup ? { dnsLookup } : {}) });
                } catch {
                    return route.abort();
                }
                return route.continue();
            });

            const response = await page.goto(targetUrl, {
                waitUntil: "domcontentloaded",
                timeout: signalTimeout
            });
            if (/^https?:\/\/news\.google\.com\//i.test(targetUrl)) {
                await page.waitForURL((u) => !/news\.google\.com/i.test(u.hostname), {
                    timeout: Math.min(2200, Math.floor(signalTimeout / 2))
                }).catch(() => {});
            }
            // Allow lightweight client hydration without stalling forever
            await page.waitForLoadState("networkidle", { timeout: Math.min(1800, Math.floor(signalTimeout / 3)) }).catch(() => {});
            const finalUrl = page.url();
            await assertSafePublicUrl(finalUrl, { allowHttp: true, ...(dnsLookup ? { dnsLookup } : {}) });

            const html = (await page.content()).slice(0, maxBytes);
            const status = response?.status() || 200;
            return { html, finalUrl, status };
        } catch {
            return null;
        } finally {
            await context.close().catch(() => {});
        }
    }

    async function fetchJinaMarkdown(url) {
        try {
            const res = await safeFetchWithRedirects(`https://r.jina.ai/${url}`, {
                timeoutMs: 5500,
                maxBytes: 600_000,
                headers: { Accept: "text/plain", "X-Return-Format": "markdown" },
                fetchImpl,
                ...(dnsLookup ? { dnsLookup } : {})
            });
            if (!res.ok) return "";
            return sanitizeUntrustedWebText(res.buffer.toString("utf8"), 12_000);
        } catch {
            return "";
        }
    }

    async function openUrl(url, { forceRender = false, useCache = true, query = "", maxExcerptChars = 4200 } = {}) {
        let cleanUrl = safePublicUrl(url, { allowHttp: true });
        if (!cleanUrl) {
            return { ok: false, url: String(url || ""), error: "Небезопасный или некорректный URL." };
        }
        if (/^https?:\/\/news\.google\.com\//i.test(cleanUrl)) {
            const decodedTarget = decodeGoogleNewsUrlFast(cleanUrl);
            if (decodedTarget) {
                cleanUrl = decodedTarget;
            } else if (enablePlaywright && findBrowserExecutable()) {
                forceRender = true;
            }
        }

        if (useCache && !forceRender) {
            const cached = getCached(cleanUrl);
            if (cached) {
                return {
                    ...cached,
                    fromCache: true,
                    excerpt: query ? extractRelevantExcerpts(cached.text, query, maxExcerptChars) : cached.text.slice(0, maxExcerptChars)
                };
            }
        }

        // GitHub fast structured path
        const ghResult = await fetchGitHubApiPage(cleanUrl, timeoutMs);
        if (ghResult) {
            const enriched = {
                ok: true,
                ...ghResult,
                fetchedAt: new Date().toISOString(),
                excerpt: query ? extractRelevantExcerpts(ghResult.text, query, maxExcerptChars) : ghResult.text.slice(0, maxExcerptChars)
            };
            setCached(cleanUrl, enriched);
            return enriched;
        }

        // Wikipedia REST summary/extract fast path
        const wikiMatch = /^https:\/\/([a-z-]+)\.wikipedia\.org\/wiki\/([^?#]+)/i.exec(cleanUrl);
        if (wikiMatch) {
            try {
                const restUrl = `https://${wikiMatch[1]}.wikipedia.org/api/rest_v1/page/summary/${wikiMatch[2]}`;
                const wRes = await safeFetchWithRedirects(restUrl, { timeoutMs: 4500, maxBytes: 400_000, fetchImpl });
                if (wRes.ok) {
                    const summary = JSON.parse(wRes.buffer.toString("utf8"));
                    const wikiImg = safeGroundingUrl(summary?.originalimage?.source || summary?.thumbnail?.source || "");
                    const text = sanitizeUntrustedWebText(summary?.extract || summary?.description || "", 12_000);
                    if (text) {
                        const result = {
                            ok: true,
                            url: cleanUrl,
                            finalUrl: safeGroundingUrl(summary?.content_urls?.desktop?.page || cleanUrl) || cleanUrl,
                            status: 200,
                            contentType: "text/html",
                            title: String(summary?.title || wikiMatch[2]).slice(0, 200),
                            domain: `${wikiMatch[1]}.wikipedia.org`,
                            publishedAt: "",
                            modifiedAt: normalizeIsoDate(summary?.timestamp || ""),
                            fetchedAt: new Date().toISOString(),
                            text,
                            excerpt: query ? extractRelevantExcerpts(text, query, maxExcerptChars) : text.slice(0, maxExcerptChars),
                            metadata: {
                                title: String(summary?.title || ""),
                                description: String(summary?.description || ""),
                                siteName: "Wikipedia",
                                modifiedAt: normalizeIsoDate(summary?.timestamp || "")
                            },
                            links: [],
                            tables: [],
                            images: wikiImg && !/\.svg$/i.test(wikiImg)
                                ? [{ url: wikiImg, title: String(summary?.title || ""), category: "photo" }]
                                : [],
                            engine: "wikipedia-rest"
                        };
                        setCached(cleanUrl, result);
                        return result;
                    }
                }
            } catch {}
        }

        let html = "";
        let finalUrl = cleanUrl;
        let status = 0;
        let contentType = "";
        let engine = "http-fetch";
        let blockedReason = "";

        if (!forceRender) {
            try {
                const res = await safeFetchWithRedirects(cleanUrl, {
                    timeoutMs,
                    maxBytes,
                    fetchImpl,
                    ...(dnsLookup ? { dnsLookup } : {})
                });
                status = res.status;
                finalUrl = res.url;
                contentType = String(res.headers.get("content-type") || "").toLowerCase();

                if (status === 401 || status === 403 || status === 429) {
                    blockedReason = `HTTP_${status}`;
                }

                // PDF URL support
                const isPdf = contentType.includes("application/pdf") || /\.pdf(?:$|\?)/i.test(finalUrl);
                if (res.ok && isPdf) {
                    const pdfText = sanitizeUntrustedWebText(extractPdfText(res.buffer) || "", 20_000);
                    const pdfTitle = decodeURIComponent(new URL(finalUrl).pathname.split("/").pop() || "document.pdf");
                    const result = {
                        ok: true,
                        url: cleanUrl,
                        finalUrl,
                        status,
                        contentType: "application/pdf",
                        title: pdfTitle.slice(0, 200),
                        domain: new URL(finalUrl).hostname.replace(/^www\./, ""),
                        publishedAt: normalizeIsoDate(res.headers.get("last-modified") || ""),
                        modifiedAt: normalizeIsoDate(res.headers.get("last-modified") || ""),
                        fetchedAt: new Date().toISOString(),
                        text: pdfText || "[PDF загружен, но содержит только растровые/сканированные страницы без текстового слоя]",
                        excerpt: query ? extractRelevantExcerpts(pdfText, query, maxExcerptChars) : pdfText.slice(0, maxExcerptChars),
                        metadata: { title: pdfTitle, contentType: "application/pdf" },
                        links: [],
                        tables: [],
                        images: [],
                        engine: "pdf-extractor"
                    };
                    setCached(cleanUrl, result);
                    return result;
                }

                if (res.ok && (contentType.includes("application/json") || contentType.includes("text/plain") || contentType.includes("text/markdown"))) {
                    const rawText = sanitizeUntrustedWebText(res.buffer.toString("utf8"), 20_000);
                    const result = {
                        ok: true,
                        url: cleanUrl,
                        finalUrl,
                        status,
                        contentType,
                        title: new URL(finalUrl).hostname.replace(/^www\./, ""),
                        domain: new URL(finalUrl).hostname.replace(/^www\./, ""),
                        publishedAt: normalizeIsoDate(res.headers.get("last-modified") || ""),
                        modifiedAt: normalizeIsoDate(res.headers.get("last-modified") || ""),
                        fetchedAt: new Date().toISOString(),
                        text: rawText,
                        excerpt: query ? extractRelevantExcerpts(rawText, query, maxExcerptChars) : rawText.slice(0, maxExcerptChars),
                        metadata: { contentType },
                        links: [],
                        tables: [],
                        images: [],
                        engine: "text-fetch"
                    };
                    setCached(cleanUrl, result);
                    return result;
                }

                if (res.ok && (!contentType || contentType.includes("text/html") || contentType.includes("application/xhtml"))) {
                    html = res.buffer.toString("utf8");
                }
            } catch (err) {
                if (err instanceof SecurityUrlError) {
                    return { ok: false, url: cleanUrl, error: err.message, blockedReason: err.code };
                }
            }
        }

        let extracted = html ? extractMainContentFromHtml(html, finalUrl) : null;
        if (extracted?.blockedReason) blockedReason = extracted.blockedReason;

        // Upgrade to headless Playwright ONLY when no bot-wall/403 block was returned and HTML indicates a JS-rendered shell
        const shouldUsePlaywright = enablePlaywright && !blockedReason && (
            forceRender ||
            (!html && !status) ||
            (extracted && isLikelyJsRenderedShell(html, extracted.text))
        );

        if (shouldUsePlaywright) {
            const rendered = await renderWithPlaywright(finalUrl);
            if (rendered?.html) {
                const pwExtracted = extractMainContentFromHtml(rendered.html, rendered.finalUrl);
                if (!pwExtracted.blockedReason && pwExtracted.text.length > (extracted?.text?.length || 0)) {
                    html = rendered.html;
                    finalUrl = rendered.finalUrl;
                    status = rendered.status || status || 200;
                    extracted = pwExtracted;
                    blockedReason = "";
                    engine = "playwright-chrome";
                } else if (pwExtracted.blockedReason) {
                    blockedReason = pwExtracted.blockedReason;
                }
            }
        }

        // Optional Python Trafilatura CLI enrichment if installed
        if (html && !blockedReason) {
            const trafText = await tryTrafilaturaCli(html, finalUrl);
            if (trafText.length > (extracted?.text?.length || 0)) {
                extracted.text = sanitizeUntrustedWebText(trafText, 20_000);
                engine = `${engine}+trafilatura`;
            }
        }

        // Jina Reader fallback when HTML extraction yielded little and no security error
        if (!blockedReason && (!extracted || extracted.text.length < 220)) {
            const jinaText = await fetchJinaMarkdown(cleanUrl);
            if (jinaText.length > (extracted?.text?.length || 0)) {
                extracted = {
                    ...(extracted || { metadata: extractMetadataFromHtml(html, finalUrl), tables: [] }),
                    text: jinaText,
                    blockedReason: ""
                };
                engine = "jina-reader";
            }
        }

        if (!extracted || (!extracted.text && !blockedReason)) {
            return {
                ok: false,
                url: cleanUrl,
                finalUrl,
                status: status || 0,
                error: blockedReason || "Не удалось загрузить содержимое страницы.",
                blockedReason: blockedReason || "FETCH_FAILED"
            };
        }

        const domain = (() => {
            try { return new URL(finalUrl).hostname.replace(/^www\./, ""); } catch { return ""; }
        })();
        const result = {
            ok: !blockedReason || extracted.text.length >= 200,
            url: cleanUrl,
            finalUrl,
            status: status || 200,
            contentType: contentType || "text/html",
            title: extracted.metadata?.title || domain,
            domain,
            publishedAt: extracted.metadata?.publishedAt || "",
            modifiedAt: extracted.metadata?.modifiedAt || "",
            fetchedAt: new Date().toISOString(),
            text: extracted.text,
            excerpt: query ? extractRelevantExcerpts(extracted.text, query, maxExcerptChars) : extracted.text.slice(0, maxExcerptChars),
            metadata: extracted.metadata || {},
            links: html ? extractLinksFromHtml(html, finalUrl) : [],
            tables: extracted.tables || [],
            images: html ? extractImagesFromHtml(html, finalUrl, extracted.metadata) : [],
            videos: html ? extractVideosFromHtml(html, finalUrl, extracted.metadata) : [],
            blockedReason,
            engine
        };

        if (result.ok) setCached(cleanUrl, result);
        return result;
    }

    async function readPage(url, options = {}) {
        return openUrl(url, options);
    }

    async function getPageMetadata(url) {
        const res = await openUrl(url, { maxExcerptChars: 1200 });
        if (!res.ok) return res;
        return {
            ok: true,
            url: res.url,
            finalUrl: res.finalUrl,
            domain: res.domain,
            title: res.title,
            description: res.metadata?.description || "",
            author: res.metadata?.author || "",
            siteName: res.metadata?.siteName || "",
            publishedAt: res.publishedAt || "",
            modifiedAt: res.modifiedAt || "",
            canonicalUrl: res.metadata?.canonicalUrl || "",
            lang: res.metadata?.lang || "",
            contentType: res.contentType || "",
            tableCount: res.tables?.length || 0,
            linkCount: res.links?.length || 0,
            imageCount: res.images?.length || 0,
            engine: res.engine
        };
    }

    async function extractPageLinks(url, { limit = 30 } = {}) {
        const res = await openUrl(url, { maxExcerptChars: 800 });
        if (!res.ok) return res;
        return {
            ok: true,
            url: res.finalUrl || res.url,
            title: res.title,
            links: (res.links || []).slice(0, limit)
        };
    }

    async function searchWebViaPlaywright(query, { limit = 8 } = {}) {
        const clean = String(query || "").trim().slice(0, 180);
        if (!clean || !enablePlaywright || !findBrowserExecutable()) return [];
        const browser = await loadPlaywrightBrowser();
        if (!browser) return [];
        const context = await browser.newContext({
            javaScriptEnabled: true,
            viewport: { width: 1280, height: 800 },
            userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
            locale: "ru-RU"
        });
        try {
            const page = await context.newPage();
            await page.route("**/*", async (route) => {
                const reqUrl = route.request().url();
                const resType = route.request().resourceType();
                if (!/^https?:\/\//i.test(reqUrl) || resType === "image" || resType === "media" || resType === "font") {
                    return route.abort();
                }
                try {
                    await assertSafePublicUrl(reqUrl, { allowHttp: true, ...(dnsLookup ? { dnsLookup } : {}) });
                } catch {
                    return route.abort();
                }
                return route.continue();
            });
            await page.goto(`https://html.duckduckgo.com/html/?q=${encodeURIComponent(clean)}`, {
                waitUntil: "domcontentloaded",
                timeout: Math.min(5500, browserTimeoutMs)
            });
            await page.waitForSelector("a.result__a", { timeout: 2200 }).catch(() => {});
            let rawItems = await page.evaluate((maxItems) => {
                const results = [];
                document.querySelectorAll(".result").forEach((el) => {
                    if (results.length >= maxItems) return;
                    const a = el.querySelector("a.result__a");
                    const snip = el.querySelector(".result__snippet");
                    if (!a) return;
                    let href = a.getAttribute("href") || "";
                    try {
                        const u = new URL(href, location.href);
                        const uddg = u.searchParams.get("uddg");
                        if (uddg) href = uddg;
                    } catch {}
                    const title = (a.textContent || "").trim();
                    const snippet = (snip?.textContent || "").trim();
                    if (href && title) results.push({ href, title, snippet });
                });
                return results;
            }, limit);
            // Fallback to Bing Search inside the same Chrome browser when DDG returns nothing or hits captcha
            if (!rawItems.length) {
                await page.goto(`https://www.bing.com/search?q=${encodeURIComponent(clean)}&setlang=ru`, {
                    waitUntil: "domcontentloaded",
                    timeout: Math.min(5500, browserTimeoutMs)
                }).catch(() => {});
                await page.waitForSelector("li.b_algo h2 a", { timeout: 2200 }).catch(() => {});
                rawItems = await page.evaluate((maxItems) => {
                    const results = [];
                    document.querySelectorAll("li.b_algo").forEach((el) => {
                        if (results.length >= maxItems) return;
                        const a = el.querySelector("h2 a");
                        const snip = el.querySelector(".b_caption p, .b_algoSlug");
                        if (!a) return;
                        const href = a.getAttribute("href") || "";
                        const title = (a.textContent || "").trim();
                        const snippet = (snip?.textContent || "").trim();
                        if (/^https?:\/\//i.test(href) && title) results.push({ href, title, snippet });
                    });
                    return results;
                }, limit).catch(() => []);
            }
            const verified = [];
            for (const item of rawItems) {
                const safe = safeGroundingUrl(item.href);
                if (!safe) continue;
                try {
                    const domain = new URL(safe).hostname.replace(/^www\./, "");
                    if (!verified.some((v) => v.url === safe)) {
                        verified.push({
                            title: item.title.slice(0, 180),
                            domain,
                            url: safe,
                            snippet: sanitizeUntrustedWebText(item.snippet, 420)
                        });
                    }
                } catch {}
            }
            return verified;
        } catch {
            return [];
        } finally {
            await context.close().catch(() => {});
        }
    }

    async function close() {
        const browser = await sharedBrowserPromise?.catch(() => null);
        sharedBrowserPromise = null;
        if (browser) await browser.close().catch(() => {});
    }

    return {
        openUrl,
        readPage,
        getPageMetadata,
        extractPageLinks,
        searchWebViaPlaywright,
        clearCache: () => pageCache.clear(),
        close
    };
}
