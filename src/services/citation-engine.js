import { safeGroundingUrl } from "./security-guard.js";
import { isGenericOrIrrelevantImage } from "./image-search-engine.js";

const TRACKING_PARAMS = new Set([
    "utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content",
    "fbclid", "gclid", "yclid", "ymclid", "mc_cid", "mc_eid", "ref_src", "s"
]);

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
        if (img.mediaType === "video" || img.videoUrl || img.embedUrl) return true;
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
    "игра", "игры", "игру", "обзор", "гайд", "отзывы", "купить", "скачать", "бесплатно", "онлайн",
    "стим", "официальный", "список"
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
    const isMultiEntityQuery = /(?:топ\b|чарт|лучшие|подборк|список|\d+\s+(?:игр|блюд|вариант|модел)|похож\p{L}*|аналог|альтернатив|сравни\b|vs\b|против)/iu.test(String(userQuery || ""));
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
            sources.forEach((_, idx) => keptOldIndices.add(idx + 1));
        }
    }

    const sortedOld = [...keptOldIndices].sort((a, b) => a - b);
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
        const subjectTokens = [...new Set(
            prunedSources.flatMap((s) => extractDistinctEntityTokens(s.title || ""))
        )];
        for (const extraImg of filterExportedGalleryImages(images)) {
            if (prunedImages.length >= 6) break;
            if (!extraImg?.url || prunedImages.some((p) => p.url === extraImg.url)) continue;
            const imgAppId = extractSteamAppIdFromAnyUrl(extraImg.sourceUrl || extraImg.url);
            if (citedSteamAppIds.size >= 1 && imgAppId && !citedSteamAppIds.has(imgAppId)) continue;
            if (subjectTokens.length) {
                const hay = `${extraImg.title || ""} ${extraImg.url || ""}`.toLowerCase();
                const hits = subjectTokens.filter((t) => matchesEntityTokenWithBoundary(hay, t)).length;
                if (hits < Math.min(2, subjectTokens.length)) continue;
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
