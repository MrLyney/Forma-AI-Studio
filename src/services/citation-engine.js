import { safeGroundingUrl } from "./security-guard.js";
import { isDecorativeOrIrrelevantVideo, isGenericOrIrrelevantImage } from "./image-search-engine.js";

const TRACKING_PARAMS = new Set([
    "utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content",
    "fbclid", "gclid", "yclid", "ymclid", "mc_cid", "mc_eid", "ref_src", "s",
    "oc", "ucbcb", "hl", "gl", "ceid"
]);

export function isOpaqueRedirectWrapperUrl(rawUrl = "") {
    return /^https:\/\/(?:news\.google\.com\/(?:rss\/)?articles\/|l\.facebook\.com\/l\.php|away\.vk\.com\/away\.php|t\.co\/)/i.test(String(rawUrl || "").trim());
}

export function canonicalizeSourceUrl(rawUrl) {
    const safe = safeGroundingUrl(rawUrl);
    if (!safe) return "";
    try {
        const u = new URL(safe);
        for (const key of [...u.searchParams.keys()]) {
            if (TRACKING_PARAMS.has(key.toLowerCase())) {
                u.searchParams.delete(key);
            }
        }
        u.hash = "";
        if (u.hostname.replace(/^www\./, "") === "store.steampowered.com") {
            const appMatch = /^\/app\/(\d+)(?:\/.*)?$/i.exec(u.pathname);
            if (appMatch?.[1]) {
                return `https://store.steampowered.com/app/${appMatch[1]}/`;
            }
        }
        return u.href;
    } catch {
        return safe;
    }
}

export function classifySourceType(url, title = "", existingType = "") {
    if (existingType && existingType !== "web") return existingType;
    const host = (() => {
        try { return new URL(url).hostname.replace(/^www\./, "").toLowerCase(); } catch { return ""; }
    })();
    if (!host) return "web";
    if (/wikipedia\.org|britannica\.com/.test(host)) return "encyclopedia";
    if (/arxiv\.org|nature\.com|science\.org|ieee\.org|acm\.org|pubmed|ncbi\.nlm\.nih\.gov|scholar\.google/.test(host)) return "academic";
    if (/github\.com|gitlab\.com|npmjs\.com|pypi\.org|crates\.io|docs\.|developer\.|nodejs\.org|react\.dev|python\.org/.test(host)) return "repository";
    if (/reddit\.com|news\.ycombinator\.com|stackexchange\.com|stackoverflow\.com|superuser\.com|askubuntu\.com|4pda\.to|habr\.com|forum|xdaforums\.com/.test(host)) return "forum";
    if (/store\.steampowered\.com|steamcommunity\.com|epicgames\.com|gog\.com/.test(host)) return "gaming";
    if (/reuters\.com|apnews\.com|bbc\.com|bloomberg\.com|theverge\.com|techcrunch\.com|arstechnica\.com|rbc\.|unian\.|pravda\./.test(host)) return "news";
    if (/olx\.|rozetka\.|prom\.ua|amazon\.|ebay\.|hotline\.ua|ek\.ua|aliexpress\./.test(host)) return "commerce";
    if (/youtube\.com|youtu\.be|vimeo\.com/.test(host)) return "video";
    if (/\.gov(?:\.|$)|\.edu(?:\.|$)/.test(host) || /(?:official|официальн)/i.test(title)) return "official";
    return "web";
}

export function assessFreshness(publishedAt, modifiedAt, now = new Date()) {
    const refDateStr = modifiedAt || publishedAt;
    if (!refDateStr) return "UNKNOWN";
    const ts = Date.parse(refDateStr);
    if (Number.isNaN(ts)) return "UNKNOWN";
    const ageDays = (now.getTime() - ts) / (24 * 60 * 60 * 1000);
    if (ageDays < 0) return "RECENT";
    if (ageDays <= 45) return "RECENT";
    if (ageDays <= 365) return "OLDER";
    return "OUTDATED";
}

function buildTextShingles(text) {
    const words = String(text || "")
        .toLowerCase()
        .replace(/[^\p{L}\p{N}\s]+/gu, " ")
        .split(/\s+/)
        .filter((w) => w.length >= 3);
    const set = new Set();
    for (let i = 0; i <= words.length - 4; i++) {
        set.add(`${words[i]} ${words[i + 1]} ${words[i + 2]} ${words[i + 3]}`);
        if (set.size >= 80) break;
    }
    return set;
}

export function textSimilarity(textA, textB) {
    const a = buildTextShingles(textA);
    const b = buildTextShingles(textB);
    if (!a.size || !b.size) return 0;
    let inter = 0;
    for (const s of a) {
        if (b.has(s)) inter++;
    }
    return inter / Math.min(a.size, b.size);
}

/**
 * Verifies and cleans generated prose outside fenced code blocks so stray spaces,
 * newline-orphaned punctuation (like `\n.`), or `[1] .` artifacts never reach users.
 */
export function normalizeAssistantOutputText(rawText) {
    const text = String(rawText || "");
    if (!text) return "";
    const parts = text.split(/(```[\s\S]*?```)/g);
    return parts.map((segment, index) => {
        if (index % 2 === 1) return segment; // Preserve fenced code blocks verbatim
        return segment
            // Attach orphan line-leading punctuation (e.g. `\n.` or `\n,`) onto previous non-empty line
            .replace(/([^\r\n \t])[ \t]*\r?\n+[ \t]*([.,;:!?]+)(?=[ \t]|$|\r?\n)/g, "$1$2")
            // Collapse spaces between words/brackets/citations and closing punctuation (e.g. `Supercell [1] .`)
            .replace(/([\]\)*"'`\p{L}\p{N}])[ \t]+([.,;:!?]+)(?=[ \t]|$|\r?\n)/gu, "$1$2")
            // Fix broken LaTeX arrows (e.g. `$\rightarrow$` or `\r` mangled into `$ ightarrow$`) -> Unicode arrow
            .replace(/\$\s*(?:\\|\r)?rightarrow\s*\$/gi, "→")
            .replace(/(?:\\|\r)rightarrow\b/gi, "→")
            .replace(/\$\s*(?:\\)?leftarrow\s*\$/gi, "←")
            .replace(/\$\s*(?:\\)?leftrightarrow\s*\$/gi, "↔")
            // Clean empty spacing around citation tags `[ 1 ]` -> `[1]`
            .replace(/\[\s*(\d+(?:\s*,\s*\d+)*)\s*\]/g, (_, inner) => `[${inner.split(",").map((s) => s.trim()).join(", ")}]`)
            // Avoid 3+ consecutive newlines
            .replace(/\n{3,}/g, "\n\n");
    }).join("").trim();
}

export class CitationRegistry {
    constructor({ now = new Date() } = {}) {
        this.now = now;
        this.entries = [];
        this.images = [];
        this.claims = [];
        this.byCanonicalUrl = new Map();
        this.imageUrls = new Set();
    }

    addSource(source = {}) {
        const canonical = canonicalizeSourceUrl(source.url || source.finalUrl);
        if (!canonical) return null;
        const domain = source.domain || (() => {
            try { return new URL(canonical).hostname.replace(/^www\./, ""); } catch { return ""; }
        })();

        const existing = this.byCanonicalUrl.get(canonical);
        const excerpt = String(source.excerpt || source.pageExcerpt || "").trim();
        const snippet = String(source.snippet || "").trim();
        const publishedAt = String(source.publishedAt || "").trim();
        const modifiedAt = String(source.modifiedAt || "").trim();
        const fetchedAt = String(source.fetchedAt || this.now.toISOString());

        const cleanSourceTitle = String(source.title || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
        if (existing) {
            if (cleanSourceTitle && (!existing.title || existing.title === existing.domain || /<[^>]+>/.test(existing.title))) {
                existing.title = cleanSourceTitle.slice(0, 180);
            }
            if (excerpt.length > (existing.pageExcerpt || "").length) {
                existing.pageExcerpt = excerpt.slice(0, 6000);
            }
            if (snippet.length > (existing.snippet || "").length) {
                existing.snippet = snippet.slice(0, 600);
            }
            if (publishedAt && !existing.publishedAt) existing.publishedAt = publishedAt;
            if (modifiedAt && !existing.modifiedAt) existing.modifiedAt = modifiedAt;
            if (source.opened) existing.opened = true;
            if (source.imageUrl && !existing.imageUrl) {
                existing.imageUrl = safeGroundingUrl(source.imageUrl);
                if (existing.imageUrl) this.imageUrls.add(existing.imageUrl);
            }
            if (source.iconUrl && !existing.iconUrl) existing.iconUrl = safeGroundingUrl(source.iconUrl);
            existing.freshnessStatus = assessFreshness(existing.publishedAt, existing.modifiedAt, this.now);
            return existing;
        }

        const record = {
            id: this.entries.length + 1,
            url: canonical,
            domain,
            title: (cleanSourceTitle || domain).slice(0, 180),
            sourceType: classifySourceType(canonical, source.title || "", source.sourceType || ""),
            snippet: snippet.slice(0, 600),
            pageExcerpt: excerpt.slice(0, 6000),
            publishedAt,
            modifiedAt,
            fetchedAt,
            freshnessStatus: assessFreshness(publishedAt, modifiedAt, this.now),
            opened: Boolean(source.opened || excerpt.length >= 180),
            imageUrl: safeGroundingUrl(source.imageUrl || ""),
            iconUrl: safeGroundingUrl(source.iconUrl || ""),
            syndicationClusterId: null,
            claims: []
        };

        // Detect near-duplicate syndicated reprints across domains
        const sampleText = record.pageExcerpt || record.snippet;
        if (sampleText.length >= 120) {
            for (const other of this.entries) {
                const otherText = other.pageExcerpt || other.snippet;
                if (otherText.length >= 120 && textSimilarity(sampleText, otherText) >= 0.62) {
                    record.syndicationClusterId = other.syndicationClusterId || `cluster-${other.id}`;
                    other.syndicationClusterId = record.syndicationClusterId;
                    break;
                }
            }
        }
        if (!record.syndicationClusterId) {
            record.syndicationClusterId = `cluster-${record.id}`;
        }
        if (record.imageUrl) this.imageUrls.add(record.imageUrl);

        this.entries.push(record);
        this.byCanonicalUrl.set(canonical, record);
        return record;
    }

    addImage(img = {}) {
        const url = safeGroundingUrl(img.url || img.imageUri || "");
        const videoUrl = safeGroundingUrl(img.videoUrl || "");
        const embedUrl = safeGroundingUrl(img.embedUrl || "");
        const isVideo = img.mediaType === "video" || Boolean(videoUrl || embedUrl);
        if (!url) return null;
        if (!img.allowIcon && img.category === "icon") return null;
        if (!isVideo && isGenericOrIrrelevantImage(url, img.title || "", Boolean(img.allowIcon))) return null;
        if (isVideo && isDecorativeOrIrrelevantVideo(videoUrl || embedUrl, img.title || "")) return null;
        this.imageUrls.add(url);
        const canonicalImg = canonicalizeSourceUrl(url);
        if (canonicalImg) this.imageUrls.add(canonicalImg);
        if (this.images.some((x) => x.url === url && (x.videoUrl || "") === videoUrl && (x.embedUrl || "") === embedUrl)) return null;
        const sourceUrl = canonicalizeSourceUrl(img.sourceUrl || img.sourceUri || "");
        const domain = String(img.domain || (() => {
            try { return new URL(sourceUrl || url).hostname.replace(/^www\./, ""); } catch { return ""; }
        })()).replace(/^www\./, "");
        const entry = {
            url,
            title: String(img.title || domain || "Изображение").slice(0, 180),
            domain,
            category: img.category || (isVideo ? "trailer" : "photo"),
            ...(isVideo ? { mediaType: "video" } : {}),
            ...(img.isStoreTrailer ? { isStoreTrailer: true } : {}),
            ...(videoUrl ? { videoUrl } : {}),
            ...(embedUrl ? { embedUrl } : {}),
            ...(sourceUrl ? { sourceUrl } : {}),
            confidence: Number(img.confidence ?? 0.8)
        };
        this.images.push(entry);
        return entry;
    }

    ingestGeminiGrounding(candidate) {
        const metadata = candidate?.groundingMetadata;
        if (metadata) {
            const addedByChunkIdx = new Map();
            (metadata.groundingChunks || []).forEach((chunk, idx) => {
                if (chunk?.web?.uri) {
                    const added = this.addSource({
                        url: chunk.web.uri,
                        title: chunk.web.title,
                        sourceType: "web"
                    });
                    if (added) addedByChunkIdx.set(idx, added);
                }
                if (chunk?.image?.imageUri) {
                    this.addImage({
                        url: chunk.image.imageUri,
                        sourceUrl: chunk.image.sourceUri,
                        title: chunk.image.title || chunk.image.domain,
                        domain: chunk.image.domain,
                        category: "photo"
                    });
                }
            });

            for (const support of metadata.groundingSupports || []) {
                const segText = String(support?.segment?.text || "").trim();
                const indices = Array.isArray(support?.groundingChunkIndices) ? support.groundingChunkIndices : [];
                const linkedSources = indices.map((i) => addedByChunkIdx.get(i)).filter(Boolean);
                if (segText && linkedSources.length) {
                    const claimEntry = {
                        claim: segText.slice(0, 260),
                        status: "CONFIRMED",
                        sourceIds: linkedSources.map((s) => s.id),
                        sourceUrls: linkedSources.map((s) => s.url)
                    };
                    this.claims.push(claimEntry);
                    for (const src of linkedSources) {
                        if (!src.claims.includes(claimEntry.claim)) {
                            src.claims.push(claimEntry.claim);
                        }
                    }
                }
            }
        }

        const urlContextMeta = candidate?.urlContextMetadata;
        if (Array.isArray(urlContextMeta?.urlMetadata)) {
            for (const item of urlContextMeta.urlMetadata) {
                const url = safeGroundingUrl(item?.retrievedUrl || "");
                if (!url) continue;
                const okStatus = !item.urlRetrievalStatus || /SUCCESS/i.test(String(item.urlRetrievalStatus));
                if (okStatus) {
                    this.addSource({
                        url,
                        opened: true,
                        sourceType: "web"
                    });
                }
            }
        }
    }

    bindClaimToSources(claim, verification) {
        if (!claim || !verification) return;
        const entry = {
            claim: String(claim).slice(0, 260),
            status: verification.status,
            sourceIds: (verification.supportingSources || []).map((s) => s.id),
            sourceUrls: (verification.supportingSources || []).map((s) => s.url)
        };
        this.claims.push(entry);
        for (const s of verification.supportingSources || []) {
            const found = this.entries.find((e) => e.url === s.url);
            if (found && !found.claims.includes(entry.claim)) {
                found.claims.push(entry.claim);
            }
        }
    }

    hasUrl(rawUrl) {
        const canonical = canonicalizeSourceUrl(rawUrl);
        return Boolean(canonical && this.byCanonicalUrl.has(canonical));
    }

    hasImageUrl(rawUrl) {
        const safeUrl = safeGroundingUrl(rawUrl);
        if (!safeUrl) return false;
        const canonical = canonicalizeSourceUrl(safeUrl);
        return this.imageUrls.has(safeUrl)
            || (canonical && this.imageUrls.has(canonical))
            || this.images.some((x) => x.url === safeUrl || (canonical && canonicalizeSourceUrl(x.url) === canonical))
            || this.entries.some((s) => s.imageUrl === safeUrl || (canonical && s.imageUrl && canonicalizeSourceUrl(s.imageUrl) === canonical));
    }

    sanitizeUnverifiedMarkdownUrls(text, allowedExplicitUrls = [], allowedImageUrls = []) {
        const allowedSet = new Set(
            allowedExplicitUrls.map((u) => canonicalizeSourceUrl(u)).filter(Boolean)
        );
        const allowedImgSet = new Set(
            allowedImageUrls.flatMap((u) => {
                const safe = safeGroundingUrl(u);
                const canonical = canonicalizeSourceUrl(u);
                return [safe, canonical].filter(Boolean);
            })
        );
        return String(text || "").replace(/(!?)\[([^\]]*)\]\((https?:\/\/[^)\s]+)\)/gi, (full, bang, label, href) => {
            if (bang === "!") {
                const safeImg = safeGroundingUrl(href);
                const canonicalImg = canonicalizeSourceUrl(href);
                if (!safeImg) return "";
                if (
                    this.hasImageUrl(safeImg)
                    || allowedImgSet.has(safeImg)
                    || (canonicalImg && (allowedImgSet.has(canonicalImg) || this.byCanonicalUrl.has(canonicalImg) || allowedSet.has(canonicalImg)))
                ) {
                    return `![${label}](${safeImg})`;
                }
                return "";
            }
            const canonical = canonicalizeSourceUrl(href);
            if (!canonical) return label;
            if (this.byCanonicalUrl.has(canonical) || allowedSet.has(canonical)) {
                return `[${label}](${canonical})`;
            }
            // Strip fabricated ungrounded URL instead of serving broken/hallucinated link
            return `${label}`;
        });
    }

    exportPublicResults({ maxSources = 10, maxImages = 12 } = {}) {
        const sources = this.entries
            .slice(0, maxSources)
            .map((s) => ({
                id: s.id,
                title: s.title,
                domain: s.domain,
                url: s.url,
                ...(s.sourceType ? { sourceType: s.sourceType } : {}),
                ...(s.publishedAt ? { publishedAt: s.publishedAt } : {}),
                ...(s.modifiedAt ? { modifiedAt: s.modifiedAt } : {}),
                ...(s.freshnessStatus ? { freshnessStatus: s.freshnessStatus } : {}),
                ...(s.opened ? { opened: true } : {}),
                ...(s.claims.length ? { claims: s.claims.slice(0, 4) } : {}),
                ...(s.imageUrl ? { imageUrl: s.imageUrl } : {}),
                ...(s.iconUrl ? { iconUrl: s.iconUrl } : {}),
                ...(s.snippet ? { snippet: s.snippet.slice(0, 320) } : {}),
                ...(s.pageExcerpt ? { pageExcerpt: s.pageExcerpt } : {})
            }));
        const filteredImages = filterExportedGalleryImages(this.images);
        return {
            sources,
            images: filteredImages.slice(0, maxImages),
            claims: this.claims.slice(0, 12)
        };
    }
}

function extractSteamAppIdFromAnyUrl(url = "") {
    const storeM = /store\.steampowered\.com\/app\/(\d+)/i.exec(url);
    if (storeM?.[1]) return storeM[1];
    const cdnM = /\/steam\/apps\/(\d+)\//i.exec(url);
    if (cdnM?.[1]) return cdnM[1];
    return "";
}

function filterExportedGalleryImages(images = []) {
    const cleanList = (images || []).filter((img) => {
        if (!img?.url) return false;
        if (img.mediaType === "video" || img.videoUrl || img.embedUrl) {
            return !isDecorativeOrIrrelevantVideo(img.videoUrl || img.embedUrl || "", img.title || "");
        }
        if (img.category === "icon" && !img.allowIcon) return false;
        return !isGenericOrIrrelevantImage(img.url, img.title || "", false);
    });
    const highResSteamSources = new Set();
    for (const img of cleanList) {
        if (img.category === "screenshot" || /background_raw|library_hero|1920x1080/i.test(img.url)) {
            const appId = extractSteamAppIdFromAnyUrl(img.sourceUrl || img.url);
            if (appId) highResSteamSources.add(appId);
        }
    }
    return cleanList.filter((img) => {
        // Drop low-res 460x215 Steam header.jpg when crisp 1080p screenshots/background exist for that Steam app
        if (/\/header\.jpg(?:\?|$)/i.test(img.url)) {
            const appId = extractSteamAppIdFromAnyUrl(img.sourceUrl || img.url);
            if (appId && highResSteamSources.has(appId)) return false;
        }
        return true;
    });
}

function matchesEntityTokenWithBoundary(haystack, token) {
    const stem = token.length >= 6 ? token.slice(0, -1) : token;
    const escaped = stem.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const boundaryRe = token.length >= 6
        ? new RegExp(`(?:^|[^a-zа-яёіїєґ0-9])${escaped}`, "iu")
        : new RegExp(`(?:^|[^a-zа-яёіїєґ0-9])${escaped}(?:$|[^a-zа-яёіїєґ0-9])`, "iu");
    return boundaryRe.test(haystack);
}

const CITATION_STOP_WORDS = new Set([
    "save", "off", "on", "the", "and", "for", "with", "from", "game", "games", "free", "online",
    "play", "steam", "community", "store", "itch", "youtube", "wikipedia", "app", "wiki", "guide",
    "review", "reviews", "list", "official", "edition", "demo", "trailer", "gameplay", "news",
    "photo", "photos", "image", "images", "screenshot", "screenshots", "conflict",
    "игра", "игры", "игру", "игре", "играми", "обзор", "гайд", "отзывы", "купить", "скачать", "бесплатно", "онлайн",
    "стим", "официальный", "список", "фото", "фотки", "фотографии", "картинки", "скриншоты", "скрины",
    "прикрепи", "прикрепить", "боковой", "панели", "почитал", "почитать", "конфликт", "суть", "история",
    "подробнее", "разработчик", "разработчики", "разработчиках", "выпуска", "выхода", "чтобы"
]);

function extractDistinctEntityTokens(text) {
    return [...new Set(
        String(text || "")
            .toLowerCase()
            .replace(/https?:\/\/\S+/g, " ")
            .replace(/\b\d+%\b/g, " ")
            .split(/[^\p{L}\p{N}_-]+/u)
            .filter((t) => t.length >= 3 && !/^\d+$/.test(t) && !CITATION_STOP_WORDS.has(t))
    )];
}

export function pruneExportToCitedAndSubject(replyText, exported, userQuery = "") {
    const sources = Array.isArray(exported?.sources) ? exported.sources : [];
    const images = Array.isArray(exported?.images) ? exported.images : [];
    const claims = Array.isArray(exported?.claims) ? exported.claims : [];
    if (!sources.length) return { reply: replyText, searchResults: { sources, images, claims } };

    // Keep full source diversity when user explicitly asks for lists, top charts, comparisons, or alternatives
    const isMultiEntityQuery = /(?:топ\b|чарт|лучшие|подборк|список|посоветуй|порекомендуй|подбери|скидк|какие\s+[^\n]{0,30}игр|\d+\s+(?:игр|блюд|вариант|модел)|похож\p{L}*|аналог|альтернатив|сравни\b|vs\b|против)/iu.test(String(userQuery || ""));
    if (isMultiEntityQuery) {
        return { reply: replyText, searchResults: { sources, images: filterExportedGalleryImages(images), claims } };
    }

    const text = String(replyText || "");
    const citedIndices = new Set();
    for (const m of text.matchAll(/\[\s*(\d+(?:\s*,\s*\d+)*)\s*\]/g)) {
        for (const numStr of m[1].split(",")) {
            const n = Number(numStr.trim());
            if (Number.isInteger(n) && n >= 1 && n <= sources.length) {
                citedIndices.add(n);
            }
        }
    }

    const inlineUrls = new Set();
    for (const m of text.matchAll(/https?:\/\/[^\s<>)"'\]]+/gi)) {
        const clean = m[0].replace(/[.,;:!?)]+$/, "");
        inlineUrls.add(clean);
        const canon = canonicalizeSourceUrl(clean);
        if (canon) inlineUrls.add(canon);
    }
    sources.forEach((s, idx) => {
        const canon = canonicalizeSourceUrl(s.url);
        if (inlineUrls.has(s.url) || (canon && inlineUrls.has(canon))) {
            citedIndices.add(idx + 1);
        }
    });
    for (const img of images) {
        if (!img?.url || !img?.sourceUrl) continue;
        if (inlineUrls.has(img.url)) {
            const srcIdx = sources.findIndex((s) => s.url === img.sourceUrl || canonicalizeSourceUrl(s.url) === canonicalizeSourceUrl(img.sourceUrl));
            if (srcIdx >= 0) citedIndices.add(srcIdx + 1);
        }
    }

    let keptOldIndices = new Set();
    if (citedIndices.size > 0) {
        citedIndices.forEach((idx) => keptOldIndices.add(idx));
        const entityTokens = [...new Set(
            [...citedIndices]
                .flatMap((idx) => extractDistinctEntityTokens(sources[idx - 1]?.title || ""))
        )];
        if (entityTokens.length) {
            sources.forEach((s, idx) => {
                if (keptOldIndices.has(idx + 1)) return;
                const hay = `${s.title || ""} ${s.url || ""}`.toLowerCase();
                const hits = entityTokens.filter((t) => matchesEntityTokenWithBoundary(hay, t)).length;
                if (hits >= Math.min(2, entityTokens.length)) {
                    keptOldIndices.add(idx + 1);
                }
            });
        }
    } else {
        const boldMatch = /\*\*([^*]{2,60})\*\*/.exec(text) || /^#{1,3}\s+([^\n]{2,60})/m.exec(text);
        const entityTokens = extractDistinctEntityTokens(boldMatch?.[1] || "");
        if (entityTokens.length) {
            sources.forEach((s, idx) => {
                const hay = `${s.title || ""} ${s.url || ""}`.toLowerCase();
                const hits = entityTokens.filter((t) => matchesEntityTokenWithBoundary(hay, t)).length;
                if (hits >= Math.min(2, entityTokens.length)) {
                    keptOldIndices.add(idx + 1);
                }
            });
        }
        if (!keptOldIndices.size) {
            const queryTokens = extractDistinctEntityTokens(userQuery);
            sources.forEach((s, idx) => {
                if (isOpaqueRedirectWrapperUrl(s.url) && !s.opened) return;
                const hay = `${s.title || ""} ${s.snippet || ""} ${s.pageExcerpt || ""} ${s.url || ""}`.toLowerCase();
                if (!queryTokens.length || queryTokens.some((t) => matchesEntityTokenWithBoundary(hay, t))) {
                    keptOldIndices.add(idx + 1);
                }
            });
            if (!keptOldIndices.size && !queryTokens.length) {
                sources.forEach((s, idx) => {
                    if (!isOpaqueRedirectWrapperUrl(s.url) || s.opened) keptOldIndices.add(idx + 1);
                });
            }
        }
    }

    // Never leave unresolved Google News redirect wrappers in final pruned sources when cleaner sources exist or wrapper remained unopened
    const filteredOld = [...keptOldIndices].filter((oldIdx) => {
        const src = sources[oldIdx - 1];
        return src && (!isOpaqueRedirectWrapperUrl(src.url) || Boolean(src.opened));
    });
    const sortedOld = (filteredOld.length ? filteredOld : [...keptOldIndices]).sort((a, b) => a - b);
    const oldToNew = new Map();
    const prunedSources = sortedOld.map((oldIdx, newPos) => {
        const newIdx = newPos + 1;
        oldToNew.set(oldIdx, newIdx);
        return { ...sources[oldIdx - 1], id: newIdx };
    });

    const keptSourceUrls = new Set(prunedSources.map((s) => canonicalizeSourceUrl(s.url) || s.url));
    const citedSteamAppIds = new Set(
        sortedOld
            .filter((oldIdx) => citedIndices.size === 0 || citedIndices.has(oldIdx))
            .map((oldIdx) => extractSteamAppIdFromAnyUrl(sources[oldIdx - 1]?.url || ""))
            .filter(Boolean)
    );
    const candidateImages = images.filter((img) => {
        if (!img?.url) return false;
        const imgAppId = extractSteamAppIdFromAnyUrl(img.sourceUrl || img.url);
        if (citedSteamAppIds.size >= 1 && imgAppId && !citedSteamAppIds.has(imgAppId)) {
            return false;
        }
        if (inlineUrls.has(img.url)) return true;
        if (img.sourceUrl) {
            const canonSrc = canonicalizeSourceUrl(img.sourceUrl) || img.sourceUrl;
            if (keptSourceUrls.has(canonSrc)) return true;
        }
        return false;
    });
    const prunedImages = filterExportedGalleryImages(candidateImages);
    if (prunedImages.length < 3) {
        const subjectTokens = [...new Set([
            ...prunedSources.flatMap((s) => extractDistinctEntityTokens(s.title || "")),
            ...extractDistinctEntityTokens(userQuery)
        ])];
        for (const extraImg of filterExportedGalleryImages(images)) {
            if (prunedImages.length >= 6) break;
            if (!extraImg?.url || prunedImages.some((p) => p.url === extraImg.url)) continue;
            const imgAppId = extractSteamAppIdFromAnyUrl(extraImg.sourceUrl || extraImg.url);
            if (citedSteamAppIds.size >= 1 && imgAppId && !citedSteamAppIds.has(imgAppId)) continue;
            if (subjectTokens.length) {
                const hay = `${extraImg.title || ""} ${extraImg.url || ""} ${extraImg.sourceUrl || ""}`.toLowerCase();
                const hits = subjectTokens.filter((t) => matchesEntityTokenWithBoundary(hay, t)).length;
                const need = subjectTokens.length >= 3 ? 2 : 1;
                if (hits < need) continue;
            } else if ((extraImg.confidence ?? 0) < 0.7) {
                continue;
            }
            prunedImages.push(extraImg);
        }
    }
    const fallbackImages = filterExportedGalleryImages(
        images.filter((img) => {
            const imgAppId = extractSteamAppIdFromAnyUrl(img.sourceUrl || img.url);
            if (citedSteamAppIds.size >= 1 && imgAppId && !citedSteamAppIds.has(imgAppId)) return false;
            return prunedSources.some((s) => s.imageUrl === img.url);
        })
    );

    const remappedReply = text.replace(/\[\s*(\d+(?:\s*,\s*\d+)*)\s*\]/g, (full, inner) => {
        const mapped = [];
        for (const numStr of inner.split(",")) {
            const oldN = Number(numStr.trim());
            const nextN = oldToNew.get(oldN);
            if (nextN && !mapped.includes(nextN)) mapped.push(nextN);
        }
        return mapped.length ? `[${mapped.join(", ")}]` : "";
    }).replace(/[ \t]+\./g, ".").replace(/ {2,}/g, " ");

    return {
        reply: normalizeAssistantOutputText(remappedReply),
        searchResults: {
            sources: prunedSources,
            images: prunedImages.length ? prunedImages : fallbackImages,
            claims
        }
    };
}

function extractNumbersAndCurrencies(text) {
    const out = [];
    for (const m of String(text || "").matchAll(/(?:[$€₽₴£]\s*\d[\d\s.,]*|\d[\d\s.,]*\s*(?:%|usd|eur|uah|rub|грн|руб|тыс|млн|mln|k|m)\b)/giu)) {
        const num = Number(m[0].replace(/[^\d.,]/g, "").replace(",", "."));
        if (Number.isFinite(num) && num > 0) {
            out.push({ raw: m[0].trim(), value: num });
        }
    }
    return out;
}

export function verifyClaim(claim, sources = [], { now = new Date() } = {}) {
    const rawClaim = String(claim || "").trim();
    if (!rawClaim) {
        return {
            claim: "",
            status: "UNCONFIRMED",
            confidence: 0,
            independentSourceCount: 0,
            openedSourceCount: 0,
            supportingSources: [],
            contradictions: [],
            reason: "Пустое утверждение для проверки."
        };
    }

    const claimTokens = [...new Set(
        rawClaim
            .toLowerCase()
            .split(/[^\p{L}\p{N}_-]+/u)
            .filter((t) => t.length >= 3)
    )];
    const claimNumbers = extractNumbersAndCurrencies(rawClaim);

    const supporting = [];
    const conflicting = [];
    const seenClusters = new Set();
    const seenDomains = new Set();

    for (const src of sources) {
        if (!src?.url) continue;
        const body = `${src.title || ""} ${src.snippet || ""} ${src.pageExcerpt || ""}`.toLowerCase();
        if (!body.trim()) continue;

        let matchedTokens = 0;
        for (const tok of claimTokens) {
            const stem = tok.length >= 6 ? tok.slice(0, tok.length - 1) : tok;
            if (body.includes(stem)) matchedTokens++;
        }
        const coverage = claimTokens.length ? matchedTokens / claimTokens.length : 0;
        if (coverage < 0.35 && matchedTokens < 2) continue;

        // Check numeric divergence if claim cites concrete statistics/prices
        if (claimNumbers.length > 0) {
            const srcNumbers = extractNumbersAndCurrencies(body);
            const hasDirectNumberMatch = claimNumbers.some((cn) =>
                srcNumbers.some((sn) => Math.abs(sn.value - cn.value) / Math.max(cn.value, 1) <= 0.12)
            );
            const hasWildlyDifferentNumber = !hasDirectNumberMatch && srcNumbers.some((sn) =>
                claimNumbers.some((cn) => sn.value > 0 && Math.abs(sn.value - cn.value) / Math.max(cn.value, 1) >= 0.65)
            );
            if (hasWildlyDifferentNumber) {
                conflicting.push({
                    url: src.url,
                    domain: src.domain,
                    title: src.title,
                    foundValues: srcNumbers.slice(0, 3).map((x) => x.raw)
                });
                continue;
            }
        }

        // Check explicit negation patterns in opened source
        const negativeMatch = /(?:не существует|вымышленн|фейк|опроверг|миф|disproven|hoax|does not exist|debunked)/i.test(body);
        if (negativeMatch && !/(?:не\s+является\s+фейк|not\s+a\s+hoax)/i.test(body)) {
            conflicting.push({
                url: src.url,
                domain: src.domain,
                title: src.title,
                note: "Источник содержит прямое опровержение или указание на вымышленность."
            });
            continue;
        }

        supporting.push({
            id: src.id || null,
            url: src.url,
            domain: src.domain,
            title: src.title,
            publishedAt: src.publishedAt || "",
            opened: Boolean(src.opened || (src.pageExcerpt && src.pageExcerpt.length >= 180)),
            syndicationClusterId: src.syndicationClusterId || src.domain
        });
        seenDomains.add(src.domain);
        seenClusters.add(src.syndicationClusterId || src.domain);
    }

    const independentCount = Math.min(seenDomains.size, seenClusters.size);
    const openedCount = supporting.filter((s) => s.opened).length;

    let status = "UNCONFIRMED";
    let confidence = 0.25;
    let reason = "Недостаточно прямых подтверждений в открытых и прочитанных источниках.";

    if (conflicting.length > supporting.length && conflicting.some((c) => c.note)) {
        status = "DISPROVEN";
        confidence = 0.8;
        reason = `Обнаружено прямое опровержение (${conflicting[0].domain}).`;
    } else if (supporting.length > 0 && conflicting.length > 0) {
        status = "UNCONFIRMED";
        confidence = 0.45;
        reason = `Источники противоречат друг другу: ${supporting.length} за, ${conflicting.length} расхождение по данным.`;
    } else if (independentCount >= 2 || (supporting.length >= 1 && openedCount >= 1)) {
        status = "CONFIRMED";
        confidence = independentCount >= 2 ? 0.92 : 0.78;
        reason = `Подтверждено (${independentCount} независимых источников, открыто страниц: ${openedCount}).`;
    } else if (supporting.length === 1) {
        status = "UNCONFIRMED";
        confidence = 0.5;
        reason = "Есть совпадение только в одном нераскрытом сниппете — требуется независимое подтверждение или открытие страницы.";
    }

    return {
        claim: rawClaim,
        status,
        confidence,
        independentSourceCount: independentCount,
        openedSourceCount: openedCount,
        supportingSources: supporting.slice(0, 6),
        contradictions: conflicting.slice(0, 4),
        checkedAt: now.toISOString(),
        reason
    };
}

export function isPatchOrMetaQuery(query = "") {
    return /(?:патч\p{L}*|patch\b|changelog|баланс\p{L}*|нерф\p{L}*|баф\p{L}*|buff\b|nerf\b|обновлен\p{L}*|hotfix|хотфикс|мет[аеуы]\b|meta\b|tier.?list|тир.?лист|билд\p{L}*|перк\p{L}*|способност\p{L}*)/iu.test(String(query || ""));
}

function buildNormalizedSourceCorpus(sources = []) {
    return (sources || [])
        .map((s) => `${s?.title || ""} ${s?.snippet || ""} ${s?.pageExcerpt || ""}`)
        .join("\n")
        .toLowerCase()
        .replace(/\s+/g, " ")
        .trim();
}

function isPhraseGroundedInCorpus(phrase, corpusLower, userQueryLower = "") {
    const clean = String(phrase || "").toLowerCase().replace(/\s+/g, " ").trim();
    if (!clean) return true;
    const hay = `${corpusLower} ${userQueryLower}`;
    if (corpusLower && corpusLower.includes(clean)) return true;
    const tokens = clean.split(/[^\p{L}\p{N}_-]+/u).filter((t) => t.length >= 3);
    if (tokens.length < 3) return true;
    const hits = tokens.filter((t) => hay.includes(t.length >= 6 ? t.slice(0, -1) : t)).length;
    return hits / tokens.length >= 0.72 && Boolean(corpusLower);
}

/**
 * Hard gate on verbatim quotes, "under-documentation" ```text blocks, and ungrounded stats.
 */
export function enforceGroundedQuotesAndDigitsGate(replyText, sources = [], { userQuery = "" } = {}) {
    const text = String(replyText || "");
    if (!text) return { text: "", strippedQuotes: 0, strippedTextBlocks: 0, ungroundedNumbers: [] };

    const corpusLower = buildNormalizedSourceCorpus(sources);
    const userQueryLower = String(userQuery || "").toLowerCase().replace(/\s+/g, " ").trim();
    const userAskedPlainTextBlock = /(?:создай|напиши|сделай|пример|сгенерируй)\s+(?:\.txt|текстов\w*\s+файл|plain\s*text)|```(?:text|txt|plaintext)\b/iu.test(userQuery || "");

    let strippedQuotes = 0;
    let strippedTextBlocks = 0;

    // 1. Inspect fenced blocks: block ungrounded ```text / ```txt / ```plaintext / ```doc "pseudo-documentation" snippets
    const parts = text.split(/(```[\s\S]*?```)/g);
    const processedParts = parts.map((segment, index) => {
        if (index % 2 === 1) {
            const fenceMatch = /^```([a-zA-Z0-9_.-]*)[ \t]*\r?\n([\s\S]*?)```$/m.exec(segment);
            const lang = (fenceMatch?.[1] || "").toLowerCase();
            const body = (fenceMatch?.[2] || "").trim();
            if (fenceMatch && ["text", "txt", "plaintext", "doc", "docs"].includes(lang) && !userAskedPlainTextBlock && body.length >= 24) {
                const lines = body.split(/\r?\n/).map((l) => l.trim()).filter((l) => l.length >= 10);
                const tokens = body.toLowerCase().split(/[^\p{L}\p{N}_-]+/u).filter((t) => t.length >= 3);
                const verbatimLineHit = lines.some((line) => corpusLower.includes(line.toLowerCase().slice(0, 32)));
                const tokenOverlap = tokens.length
                    ? tokens.filter((t) => corpusLower.includes(t.length >= 6 ? t.slice(0, -1) : t)).length / tokens.length
                    : 0;
                if (!corpusLower || (!verbatimLineHit && tokenOverlap < 0.48)) {
                    strippedTextBlocks++;
                    return "";
                }
            }
            return segment;
        }

        // 2. Unwrap ungrounded verbatim quotes («...», "...") that are >= 18 chars and >= 3 words
        let out = segment.replace(/«([^»\n]{18,300})»|"([^"\n]{18,300})"/g, (full, q1, q2) => {
            const inner = q1 ?? q2 ?? "";
            if (isPhraseGroundedInCorpus(inner, corpusLower, userQueryLower)) {
                return full;
            }
            strippedQuotes++;
            return inner;
        });

        // 3. Unwrap ungrounded Markdown blockquotes (`> ...`) with >= 4 words when not backed by snippets
        out = out.replace(/(^|\r?\n)>[ \t]*([^\r\n]{20,})/g, (full, prefix, lineBody) => {
            if (/^\s*\*\*(?:Статус проверки|Примечание)/i.test(lineBody)) return full;
            if (isPhraseGroundedInCorpus(lineBody, corpusLower, userQueryLower)) return full;
            strippedQuotes++;
            return `${prefix}${lineBody}`;
        });

        return out;
    });

    let resultText = processedParts.join("").replace(/\n{3,}/g, "\n\n").trim();

    // 4. Detect specific statistical numbers / percentages / version numbers absent from source corpus
    const ungroundedNumbers = [];
    const corpusNums = extractNumbersAndCurrencies(`${corpusLower} ${userQueryLower}`).map((x) => x.value);
    const corpusRawDigits = new Set([...(`${corpusLower} ${userQueryLower}`.matchAll(/\b\d+(?:[.,]\d+)?\b/g))].map((m) => m[0].replace(",", ".")));
    const proseOnly = resultText.split(/```[\s\S]*?```/g).join(" ");
    for (const m of proseOnly.matchAll(/(?:\b\d+(?:[.,]\d+)?\s*%|\b\d{1,3}(?:[\s,]\d{3})+\b|\bv?\d+\.\d+\.\d+\b)/g)) {
        const raw = m[0].trim();
        const numVal = Number(raw.replace(/[^\d.,]/g, "").replace(",", "."));
        const normalizedDigits = raw.replace(/[^\d.]/g, "");
        if (corpusRawDigits.has(normalizedDigits)) continue;
        if (Number.isFinite(numVal) && corpusNums.some((cv) => Math.abs(cv - numVal) / Math.max(cv, 1) <= 0.08)) continue;
        if (/^202[4-7]$/.test(normalizedDigits)) continue;
        if (!ungroundedNumbers.includes(raw)) ungroundedNumbers.push(raw);
    }

    if ((strippedQuotes > 0 || strippedTextBlocks > 0 || ungroundedNumbers.length > 0) && corpusLower) {
        const alreadyWarned = /не подтвержден[оаы]?\s+в\s+(?:выдаче|источниках)/i.test(resultText);
        if (!alreadyWarned && ungroundedNumbers.length > 0) {
            resultText += `\n\n*(Примечание: точные значения ${ungroundedNumbers.slice(0, 3).join(", ")} не подтверждены в открытых фрагментах источников.)*`;
        }
    }

    return {
        text: resultText,
        strippedQuotes,
        strippedTextBlocks,
        ungroundedNumbers
    };
}

/**
 * Separates verified patch/meta facts from unconfirmed hypotheses when full pages were not opened.
 */
export function enforcePatchMetaEvidenceLabel(replyText, sources = [], userQuery = "") {
    const text = String(replyText || "").trim();
    if (!text || !isPatchOrMetaQuery(userQuery)) return { text, labeled: false };
    const hasFullyOpenedSource = (sources || []).some((s) => Boolean(s?.opened) && String(s?.pageExcerpt || "").length >= 220);
    if (hasFullyOpenedSource) return { text, labeled: false };
    if (/не подтверждено в выдаче/i.test(text)) return { text, labeled: true };
    const note = "> **Статус фактов и гипотез:** не подтверждено в выдаче — полный текст патчноута/первоисточника не удалось открыть целиком; детали из коротких сниппетов следует воспринимать как предварительные.";
    return {
        text: `${text}\n\n${note}`,
        labeled: true
    };
}

function getSubstantiveWordSet(str) {
    return new Set(
        String(str || "")
            .toLowerCase()
            .replace(/\[[^\]]*\]\([^)]+\)/g, " ")
            .replace(/\[\d+(?:,\s*\d+)*\]/g, " ")
            .split(/[^\p{L}\p{N}_-]+/u)
            .filter((t) => t.length >= 4)
    );
}

function jaccardOverlap(setA, setB) {
    if (!setA.size || !setB.size) return 0;
    let inter = 0;
    for (const item of setA) {
        if (setB.has(item)) inter++;
    }
    return inter / Math.min(setA.size, setB.size);
}

/**
 * Deduplicates repeated paragraphs, repeated bullet items (e.g. duplicated perks/sections),
 * and strips lookalike entity contamination outside fenced code blocks.
 */
export function deduplicateParagraphsAndEntities(replyText, { sources = [], userQuery = "", rejectedTitles = [] } = {}) {
    const text = String(replyText || "");
    if (!text) return "";

    const isMultiEntity = /(?:топ\b|чарт|лучшие|подборк|список|посоветуй|порекомендуй|подбери|скидк|какие\s+[^\n]{0,30}игр|\d+\s+(?:игр|блюд|вариант|модел)|похож\p{L}*|аналог|альтернатив|сравни\b|vs\b|против)/iu.test(String(userQuery || ""));
    const primaryTitle = String(sources?.[0]?.title || "").replace(/\s+(?:—|-)\s+(?:Steam|itch\.io|YouTube|Wikipedia).*$/i, "").trim();
    const primaryTokens = extractDistinctEntityTokens(primaryTitle);
    const rejectedNorms = (rejectedTitles || [])
        .map((t) => String(t || "").trim().toLowerCase())
        .filter((t) => t.length >= 4 && (!primaryTitle || t !== primaryTitle.toLowerCase()));

    const parts = text.split(/(```[\s\S]*?```)/g);
    const keptBlocks = [];
    const seenHeadings = new Set();
    const seenBullets = [];

    for (let i = 0; i < parts.length; i++) {
        const seg = parts[i];
        if (i % 2 === 1) {
            keptBlocks.push(seg);
            continue;
        }
        const blocks = seg.split(/\n{2,}/);
        const keptProseBlocks = [];
        for (const rawBlock of blocks) {
            const block = rawBlock.trim();
            if (!block) continue;

            // Deduplicate repeated Markdown headings
            if (/^#{1,4}\s+/.test(block) && !block.includes("\n")) {
                const hKey = block.toLowerCase().replace(/\s+/g, " ");
                if (seenHeadings.has(hKey)) continue;
                seenHeadings.add(hKey);
                keptProseBlocks.push(block);
                continue;
            }

            // Deduplicate repeated bullets / perk entries even when paired under a single-newline heading
            const lines = block.split(/\r?\n/);
            const isListLine = (l) => /^\s*(?:[-*•]|\d+[.)])\s+/.test(l);
            if (lines.some(isListLine)) {
                const keptLines = [];
                for (const line of lines) {
                    const cleanLine = line.trim();
                    if (!cleanLine) continue;
                    if (/^#{1,4}\s+/.test(cleanLine)) {
                        const hKey = cleanLine.toLowerCase().replace(/\s+/g, " ");
                        if (seenHeadings.has(hKey)) continue;
                        seenHeadings.add(hKey);
                        keptLines.push(line);
                        continue;
                    }
                    if (!isListLine(cleanLine)) {
                        keptLines.push(line);
                        continue;
                    }
                    const keyMatch = /^\s*(?:[-*•]|\d+[.)])\s+\*\*([^*]{2,60})\*\*/.exec(cleanLine)
                        || /^\s*(?:[-*•]|\d+[.)])\s+([^:\n—-]{3,50})(?::|—|\s-\s)/.exec(cleanLine);
                    const keyNorm = keyMatch?.[1]?.toLowerCase().replace(/\s+/g, " ").trim() || "";
                    const lineWords = getSubstantiveWordSet(cleanLine);

                    // Drop contaminated bullet containing rejected lookalike entity without matching the full primary entity
                    if (!isMultiEntity && rejectedNorms.length) {
                        const lowerLine = cleanLine.toLowerCase();
                        const hasRejected = rejectedNorms.some((rt) => lowerLine.includes(rt));
                        const hasPrimary = primaryTokens.length >= 2
                            ? primaryTokens.every((pt) => matchesEntityTokenWithBoundary(lowerLine, pt))
                            : primaryTokens.some((pt) => matchesEntityTokenWithBoundary(lowerLine, pt));
                        if (hasRejected && !hasPrimary) continue;
                    }

                    const isDupBullet = seenBullets.some((prev) =>
                        (keyNorm && prev.keyNorm && keyNorm === prev.keyNorm)
                        || (lineWords.size >= 4 && jaccardOverlap(lineWords, prev.words) >= 0.72)
                    );
                    if (isDupBullet) continue;
                    seenBullets.push({ keyNorm, words: lineWords });
                    keptLines.push(line);
                }
                if (keptLines.length) keptProseBlocks.push(keptLines.join("\n"));
                continue;
            }

            // Strip contaminated prose block if it belongs to a rejected lookalike entity
            if (!isMultiEntity && rejectedNorms.length) {
                const lowerBlock = block.toLowerCase();
                const hasRejected = rejectedNorms.some((rt) => lowerBlock.includes(rt));
                const hasPrimary = primaryTokens.length >= 2
                    ? primaryTokens.every((pt) => matchesEntityTokenWithBoundary(lowerBlock, pt))
                    : primaryTokens.some((pt) => matchesEntityTokenWithBoundary(lowerBlock, pt));
                if (hasRejected && !hasPrimary) continue;
            }

            // Paragraph / section semantic deduplication
            if (block.length >= 45) {
                const normExact = block.toLowerCase().replace(/\s+/g, " ");
                const words = getSubstantiveWordSet(block);
                const isDupPara = keptProseBlocks.some((prev) => {
                    if (prev.length < 45) return false;
                    if (prev.toLowerCase().replace(/\s+/g, " ") === normExact) return true;
                    if (block.length >= 65 && textSimilarity(prev, block) >= 0.58) return true;
                    if (words.size >= 6 && jaccardOverlap(words, getSubstantiveWordSet(prev)) >= 0.72) return true;
                    return false;
                });
                if (isDupPara) continue;
            }
            keptProseBlocks.push(block);
        }
        keptBlocks.push(keptProseBlocks.join("\n\n"));
    }

    return keptBlocks.filter(Boolean).join("\n\n").replace(/\n{3,}/g, "\n\n").trim();
}

export function runPostGenerationVerificationPass(replyText, {
    sources = [],
    userQuery = "",
    isSearch = false,
    rejectedTitles = [],
    now = new Date(),
    skipGlobalFreshnessBanner = false
} = {}) {
    let text = String(replyText || "");
    text = deduplicateParagraphsAndEntities(text, { sources, userQuery, rejectedTitles });
    let gateReport = { strippedQuotes: 0, strippedTextBlocks: 0, ungroundedNumbers: [] };
    let freshnessReport = { strictFreshnessRequired: false, hasFreshDatedSource: true, newestSourceDate: "" };
    if (isSearch) {
        gateReport = enforceGroundedQuotesAndDigitsGate(text, sources, { userQuery });
        text = gateReport.text;
        const patchMeta = enforcePatchMetaEvidenceLabel(text, sources, userQuery);
        text = patchMeta.text;
        freshnessReport = assessSourceFreshness(sources, userQuery, now);
        if (freshnessReport.strictFreshnessRequired && !freshnessReport.hasFreshDatedSource) {
            text = enforceFreshnessVerificationGate(text, sources, freshnessReport, { skipGlobalBanner: skipGlobalFreshnessBanner });
        }
    }
    return {
        reply: normalizeAssistantOutputText(text),
        diagnostics: { ...gateReport, freshness: freshnessReport }
    };
}

const STRICT_FRESHNESS_PATTERN = /(?:на\s+сегодня|на\s+данный\s+момент|в\s+данный\s+момент|по\s+состоянию\s+на|на\s+конец\s+202[5-9]|в\s+конце\s+202[5-9]|на\s+(?:январ|феврал|март|апрел|ма[йя]|июн|июл|август|сентябр|октябр|ноябр|декабр)\p{L}*\s+202[5-9]|кто\s+сейчас|какая\s+(?:сейчас|текущ\p{L}*|действующ\p{L}*)|последн\p{L}*\s+(?:релиз|заседан|патч|верс|изменен|новост)|сейчас\s+(?:занимает|действует|составляет)|as\s+of\b|right\s+now|today|current\s+(?:rate|manager|coach|lts|version|status))/iu;

export function isStrictFreshnessQuery(queryText = "") {
    return STRICT_FRESHNESS_PATTERN.test(String(queryText || ""));
}

const RU_MONTH_TO_NUM = {
    январ: "01", феврал: "02", март: "03", апрел: "04", мая: "05", май: "05", ма: "05",
    июн: "06", июл: "07", август: "08", сентябр: "09", октябр: "10", ноябр: "11", декабр: "12"
};
const EN_MONTH_TO_NUM = {
    jan: "01", feb: "02", mar: "03", apr: "04", may: "05", jun: "06",
    jul: "07", aug: "08", sep: "09", oct: "10", nov: "11", dec: "12"
};

export function extractSourceDateIso(source = {}) {
    const direct = String(source.modifiedAt || source.publishedAt || "").trim();
    if (direct) {
        const ts = Date.parse(direct);
        if (!Number.isNaN(ts)) return new Date(ts).toISOString().slice(0, 10);
    }
    const text = `${source.title || ""} ${source.snippet || ""} ${String(source.pageExcerpt || "").slice(0, 800)}`;
    const isoMatch = /\b(202[3-9]-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01]))\b/.exec(text);
    if (isoMatch) return isoMatch[1];
    const dmyMatch = /\b(0[1-9]|[12]\d|3[01])\.(0[1-9]|1[0-2])\.(202[3-9])\b/.exec(text);
    if (dmyMatch) return `${dmyMatch[3]}-${dmyMatch[2]}-${dmyMatch[1]}`;
    const ruMatch = /(?:^|[^\p{L}])(\d{1,2})?\s*(январ\p{L}*|феврал\p{L}*|март\p{L}*|апрел\p{L}*|ма[йя]|июн\p{L}*|июл\p{L}*|август\p{L}*|сентябр\p{L}*|октябр\p{L}*|ноябр\p{L}*|декабр\p{L}*)\s+(202[3-9])\b/iu.exec(text);
    if (ruMatch) {
        const stem = Object.keys(RU_MONTH_TO_NUM).find((k) => ruMatch[2].toLowerCase().startsWith(k));
        if (stem) {
            const day = ruMatch[1] ? String(ruMatch[1]).padStart(2, "0") : "01";
            return `${ruMatch[3]}-${RU_MONTH_TO_NUM[stem]}-${day}`;
        }
    }
    const enMatch = /\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+(\d{1,2}),?\s+(202[3-9])\b/i.exec(text);
    if (enMatch) {
        const mm = EN_MONTH_TO_NUM[enMatch[1].toLowerCase().slice(0, 3)];
        if (mm) return `${enMatch[3]}-${mm}-${String(enMatch[2]).padStart(2, "0")}`;
    }
    return "";
}

export function assessSourceFreshness(sources = [], userQuery = "", now = new Date()) {
    const strictFreshnessRequired = isStrictFreshnessQuery(userQuery);
    const dates = [];
    for (const s of sources || []) {
        const iso = extractSourceDateIso(s);
        if (!iso) continue;
        const ts = Date.parse(iso);
        if (Number.isNaN(ts)) continue;
        dates.push({ iso, ts, domain: s.domain || "", url: s.url || "", opened: Boolean(s.opened) });
    }
    dates.sort((a, b) => b.ts - a.ts);
    const newest = dates[0]?.iso || "";
    const nowTs = now instanceof Date ? now.getTime() : Date.now();
    const maxAgeDays = /(?:сегодня|сейчас|текущ|today|right\s+now|current)/iu.test(userQuery || "") ? 21 : 45;
    const hasFreshDatedSource = dates.some((d) => {
        const ageDays = (nowTs - d.ts) / (24 * 60 * 60 * 1000);
        return ageDays <= maxAgeDays && ageDays >= -7;
    });
    return {
        strictFreshnessRequired,
        hasFreshDatedSource: strictFreshnessRequired ? hasFreshDatedSource : true,
        newestSourceDate: newest,
        datedSourceCount: dates.length
    };
}

export function enforceFreshnessVerificationGate(replyText, sources = [], freshnessReport = {}, { skipGlobalBanner = false } = {}) {
    let out = String(replyText || "");
    const corpus = (sources || [])
        .map((s) => `${s.title || ""} ${s.snippet || ""} ${s.pageExcerpt || ""}`)
        .join(" ")
        .toLowerCase();

    // Strip fabricated hedged approximate figures like "~38.00", "~13 999 грн", "около 12%" if absent verbatim from sources
    out = out.replace(/(?:~|≈|около\s+)\s*(\d[\d\s.,]{0,14}(?:%|грн|uah|usd|eur)?)/giu, (full, numPart) => {
        const normNum = String(numPart || "").toLowerCase().replace(/\s+/g, " ").trim();
        if (normNum.length >= 2 && corpus.includes(normNum)) return full;
        return "[не подтверждено свежим источником]";
    });

    if (!skipGlobalBanner && !/(?:не\s+верифицировано\s+по\s+актуальности|нет\s+подтвержд[её]нных\s+свежих\s+дат)/iu.test(out)) {
        const newestNote = freshnessReport?.newestSourceDate
            ? ` (самая свежая обнаруженная дата в источниках: ${freshnessReport.newestSourceDate})`
            : "";
        out = `⚠️ **Не верифицировано по актуальности:** в найденных открытых источниках отсутствуют подтверждённые свежие данные за запрошенный период${newestNote} — текущие цифры, ставки, цены или кадровые решения не гарантируются без прямого свежего источника.\n\n${out}`;
    }
    return out;
}

export function assignSourceTrust(source = {}) {
    const host = String(source.domain || "").toLowerCase().replace(/^www\./, "");
    const hasDate = Boolean(source.modifiedAt || source.publishedAt);
    const isHighAuthority = /^(?:docs\.|developer\.|learn\.|support\.|api\.)/.test(host)
        || /\.(?:gov|edu)(?:\.[a-z]{2})?$/.test(host)
        || /^(?:learn\.microsoft\.com|github\.com|create\.roblox\.com|devforum\.roblox\.com|developer\.mozilla\.org|store\.steampowered\.com|nodejs\.org|endoflife\.date|python\.org|react\.dev|rust-lang\.org|en\.wikipedia\.org|ru\.wikipedia\.org|stackoverflow\.com|bank\.gov\.ua|mof\.gov\.ua|zakon\.rada\.gov\.ua|kmu\.gov\.ua|ai\.google\.dev|developer\.android\.com|support\.google\.com|tc39\.es|whatwg\.org|html\.spec\.whatwg\.org|chelseafc\.com|bbc\.com|skysports\.com|premierleague\.com|notebookcheck\.net)$/.test(host);
    if (isHighAuthority && (source.opened || source.pageExcerpt || hasDate)) return "high";
    if (source.opened && hasDate) return "high";
    if (source.opened || /^(?:github|reddit|4pda|habr|diysolarforum|forumhouse|steamcommunity|youtube|index\.minfin\.com\.ua|minfin\.com\.ua|rozetka\.com\.ua|comfy\.ua|foxtrot\.com\.ua)/.test(host)) return "medium";
    return "low";
}

export function detectSourceConflicts(sources = [], maxFindings = 4) {
    if (!Array.isArray(sources) || sources.length < 2) return [];
    const normalized = sources.map((s, idx) => ({
        ...s,
        sourceId: s?.sourceId || `S${idx + 1}`,
        trust: s?.trust || assignSourceTrust(s),
        resolvedDate: s?.resolvedDate || extractSourceDateIso(s) || "unknown"
    }));
    const dated = normalized.filter((s) => s?.resolvedDate && s.resolvedDate !== "unknown");
    const findings = [];
    const sortedByDate = [...dated].sort((a, b) => String(b.resolvedDate).localeCompare(String(a.resolvedDate)));
    if (sortedByDate.length >= 2) {
        const newest = sortedByDate[0];
        const oldest = sortedByDate[sortedByDate.length - 1];
        if (String(newest.resolvedDate).slice(0, 7) !== String(oldest.resolvedDate).slice(0, 7)) {
            findings.push(`Разница во времени публикаций: [${newest.sourceId}] (${newest.domain}, ${newest.resolvedDate}, trust: ${newest.trust}) свежее чем [${oldest.sourceId}] (${oldest.domain}, ${oldest.resolvedDate}, trust: ${oldest.trust}).`);
        }
    }
    const extractNums = (txt = "") => [...new Set((String(txt || "").match(/\b(?:v\d+(?:\.\d+)*|\d+(?:[.,]\d+)?(?:\s?%|(?:\s?(?:грн|uah|usd|eur|руб|\$|€|fps|гц|hz|api|gb|гб|тб|tb|мб|mb|ms|мс))))/gi) || []).map((x) => x.toLowerCase().trim()))].slice(0, 6);
    const topAuth = normalized.find((s) => s.trust === "high") || normalized[0];
    const topNums = extractNums(topAuth?.text || topAuth?.pageExcerpt || topAuth?.snippet || "");
    for (const other of normalized) {
        if (other === topAuth || findings.length >= maxFindings) continue;
        const otherNums = extractNums(other?.text || other?.pageExcerpt || other?.snippet || "");
        if (topNums.length && otherNums.length) {
            const diff = otherNums.filter((n) => !topNums.includes(n));
            if (diff.length && (other.trust !== "high" || other.resolvedDate !== topAuth.resolvedDate)) {
                findings.push(`Расхождение числовых показателей между [${topAuth.sourceId}] (${topAuth.domain}, ${topAuth.resolvedDate}, trust: ${topAuth.trust}) и [${other.sourceId}] (${other.domain}, ${other.resolvedDate}, trust: ${other.trust}) — при расхождении приоритет у более свежего и авторитетного источника.`);
            }
        }
    }
    return findings.slice(0, maxFindings);
}

/**
 * Formats sources into compact keyword-focused chunks `[S1]..[Sn]` with date & trust metadata
 * and returns `sourcesMap` for the 0ms JS validator.
 */
export function buildNumberedSourceChunks(sources = [], query = "", {
    maxSources = 10,
    maxChunkChars = 1600,
    extractExcerptFn = null,
    now = new Date()
} = {}) {
    const strictFresh = isStrictFreshnessQuery(query);
    const nowTs = now instanceof Date ? now.getTime() : Date.now();
    const ranked = [...(sources || [])]
        .filter((s) => s?.url && (!isOpaqueRedirectWrapperUrl(s.url) || Boolean(s.opened)))
        .map((s) => {
            const trust = assignSourceTrust(s);
            const trustRank = trust === "high" ? 3 : trust === "medium" ? 2 : 1;
            const isoDate = extractSourceDateIso(s);
            const ageDays = isoDate ? (nowTs - Date.parse(isoDate)) / (24 * 60 * 60 * 1000) : null;
            let freshScore = isoDate ? 1 : 0;
            let freshTag = isoDate ? "DATED" : "UNDATED";
            if (strictFresh && ageDays !== null) {
                if (ageDays <= 21 && ageDays >= -7) { freshScore = 18; freshTag = "FRESH"; }
                else if (ageDays <= 45) { freshScore = 8; freshTag = "RECENT"; }
                else { freshScore = -12; freshTag = "STALE"; }
            }
            const openedScore = s.opened ? 2 : 0;
            return { s, trust, isoDate, freshTag, score: trustRank * 10 + openedScore * 3 + freshScore };
        })
        .sort((a, b) => b.score - a.score)
        .slice(0, maxSources);

    const sourcesMap = {};
    const blocks = [];
    const orderedSources = [];

    ranked.forEach(({ s, trust, isoDate, freshTag }, idx) => {
        const sid = `S${idx + 1}`;
        const rawBody = String(s.pageExcerpt || s.snippet || s.title || "").trim();
        const chunkText = (typeof extractExcerptFn === "function" && rawBody.length > maxChunkChars)
            ? extractExcerptFn(rawBody, query, maxChunkChars)
            : rawBody.slice(0, maxChunkChars);
        const dateStr = isoDate || "unknown";
        const entryText = [s.title, chunkText].filter(Boolean).join("\n");

        sourcesMap[sid] = {
            id: sid,
            index: idx + 1,
            url: s.url,
            title: s.title || s.domain || sid,
            domain: s.domain || "",
            date: dateStr,
            trust,
            freshness: freshTag,
            opened: Boolean(s.opened),
            text: entryText
        };
        orderedSources.push({ ...s, id: idx + 1, sourceId: sid, trust, freshness: freshTag, resolvedDate: dateStr });
        blocks.push(`[${sid}] | url: ${s.url} | date: ${dateStr} | trust: ${trust} | freshness: ${freshTag} | status: ${s.opened ? "OPENED" : "SNIPPET_ONLY"}\ntext: ${entryText}`);
    });

    const conflictNotes = detectSourceConflicts(orderedSources);
    const conflictHeader = conflictNotes.length
        ? `[CONFLICT_ANALYSIS — разрешение разногласий по дате и авторитетности]:\n- ${conflictNotes.join("\n- ")}\n\n`
        : "";

    return {
        formattedContext: `${conflictHeader}${blocks.join("\n\n")}`,
        sourcesMap,
        orderedSources,
        conflictNotes
    };
}

/**
 * Deterministic 0ms post-check between Step A (Extractor) and Step B (Writer):
 * drops any claim with a fabricated source_id or ungrounded exact_quote.
 */
export function validateClaims(claims = [], sourcesMap = {}) {
    if (!Array.isArray(claims)) return [];
    const validated = [];
    const seenFacts = new Set();

    for (const c of claims) {
        if (!c || typeof c.fact !== "string" || typeof c.source_id !== "string" || typeof c.exact_quote !== "string") {
            continue;
        }
        const src = sourcesMap[c.source_id];
        if (!src || !src.text) continue;

        const normQuote = c.exact_quote.toLowerCase().replace(/\s+/g, " ").trim();
        const normText = src.text.toLowerCase().replace(/\s+/g, " ").trim();
        if (normQuote.length < 10 || !normText.includes(normQuote)) continue;

        const factKey = c.fact.toLowerCase().replace(/\s+/g, " ").trim();
        if (!factKey || seenFacts.has(factKey)) continue;
        seenFacts.add(factKey);

        validated.push({
            fact: c.fact.trim(),
            source_id: c.source_id,
            sourceIndex: src.index,
            sourceUrl: src.url,
            sourceDomain: src.domain,
            date: src.date,
            trust: src.trust,
            exact_quote: c.exact_quote.trim(),
            is_number_or_version: Boolean(c.is_number_or_version)
        });
    }
    return validated;
}
