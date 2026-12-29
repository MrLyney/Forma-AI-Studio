import { safeGroundingUrl } from "./security-guard.js";

export const IMAGE_CATEGORIES = new Set([
    "icon",
    "cover",
    "banner",
    "screenshot",
    "logo",
    "photo",
    "illustration",
    "trailer"
]);

export function isDecorativeOrIrrelevantVideo(videoUrl = "", title = "") {
    const combined = `${videoUrl} ${title}`.toLowerCase();
    if (!videoUrl) return true;
    if (/(?:icon[-_]|favicon|sprite|spinner|loader|logo|emoji|sticker|avatar|badge|ambient|particles|bg[-_]|background[-_]|deco|watermark)/i.test(combined)) {
        return true;
    }
    if (/hyperhug\.com\/assets\/icon-/i.test(videoUrl)) return true;
    return false;
}

export function isGenericOrIrrelevantImage(url, title = "", allowIconOrLogo = false) {
    const combined = `${url} ${title}`.toLowerCase();
    if (!url) return true;
    if (!allowIconOrLogo && /\.(?:svg|ico)(?:$|\?)/i.test(url)) return true;
    if (/(?:spacer|pixel|1x1|blank|sprite|loader|spinner|default-avatar|no-image|placeholder|doubleclick|header_menu|hamburger|logo_valve|valve_logo|logo_steam|footer_logo|store_nav|\/public\/shared\/|\/public\/images\/|\/v6\/images\/|responsive_menu|capsule_sm_120|capsule_184x69|capsule_231x87|capsule_467x181|header_292x136|\.116x65\.|\.600x338\.|community_assets|avatars\/|avatar_|helpshift|discord\.com\/assets|discordapp\.com\/(?:avatars|emojis|stickers)|i\.ytimg\.com\/vi\/[^/]+\/(?:default|mqdefault|sddefault)\.jpg|\/315x250|\/200x\d+|\/150x\d+|=s(?:48|64|72|96|128)\b|checkmark|ico_|badge_|award_|avatar|battlemetrics|trackyserver|top-?servers|disboard|monitoring[-_]?server|server[-_]?banner|server[-_]?list|oxidemod|umod\.org)/i.test(combined)) {
        return true;
    }
    if (!allowIconOrLogo && /(?:favicon|site-logo|brand-logo|apple-touch-icon|\bemblem\b|emblem[-_])/i.test(combined)) {
        return true;
    }
    return false;
}

export function inferImageCategory(url = "", title = "", fallback = "photo") {
    const text = `${url} ${title}`.toLowerCase();
    if (/header\.jpg|library_600|cover|обложк|capsule_616/i.test(text)) return "cover";
    if (/library_hero|banner|hero|баннер/i.test(text)) return "banner";
    if (/screenshot|ss_|скриншот/i.test(text)) return "screenshot";
    if (/favicon|clienticon|tiny_image|иконк|\bicon\b/i.test(text)) return "icon";
    if (/logo|логотип/i.test(text)) return "logo";
    if (/illustrat|artwork|рисун|иллюстрац/i.test(text)) return "illustration";
    return IMAGE_CATEGORIES.has(fallback) ? fallback : "photo";
}

export function normalizeTitleForMatch(str) {
    return String(str || "")
        .toLowerCase()
        .replace(/[™®©:.\-_'"`!?()\[\]]+/g, " ")
        .replace(/\s+/g, " ")
        .trim();
}

function tokenEditDistance(a, b) {
    if (a === b) return 0;
    const al = a.length;
    const bl = b.length;
    if (Math.abs(al - bl) > 2) return 3;
    const prev = Array.from({ length: bl + 1 }, (_, j) => j);
    for (let i = 1; i <= al; i++) {
        let diag = prev[0];
        prev[0] = i;
        for (let j = 1; j <= bl; j++) {
            const tmp = prev[j];
            const cost = a[i - 1] === b[j - 1] ? 0 : 1;
            prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, diag + cost);
            diag = tmp;
        }
    }
    return prev[bl];
}

export function computeTitleMatchScore(queryTitle, candidateTitle) {
    const qNorm = normalizeTitleForMatch(queryTitle);
    const cNorm = normalizeTitleForMatch(candidateTitle);
    if (!qNorm || !cNorm) return 0;
    if (qNorm === cNorm) return 1.0;

    const qTokens = qNorm.split(" ").filter((t) => t.length >= 2);
    const cTokens = cNorm.split(" ").filter((t) => t.length >= 2);
    if (!qTokens.length || !cTokens.length) return 0;

    // Require high overlap in both directions; allow minor 1-char spelling typos or Cyrillic phonetic match on game titles
    let hitsInCandidate = 0;
    let typoCredit = 0;
    let prefixHits = 0;
    const cHay = cTokens.join(" ");
    const cSkels = cTokens.map(consonantSkeleton).filter((s) => s.length >= 2);
    for (const qt of qTokens) {
        if (cTokens.includes(qt)) {
            hitsInCandidate += 1;
            prefixHits += 1;
            continue;
        }
        if (/[а-яёіїєґ]/i.test(qt) && matchesTokenCrossScript(qt, cHay, cSkels)) {
            typoCredit += 0.9;
            prefixHits += 1;
            continue;
        }
        const hasTypoMatch = qt.length >= 4 && cTokens.some((ct) => {
            const maxDist = Math.min(qt.length, ct.length) >= 8 ? 2 : 1;
            return ct.length >= 4 && tokenEditDistance(qt, ct) <= maxDist;
        });
        if (hasTypoMatch) {
            typoCredit += 0.85;
            prefixHits += 1;
        } else if (qt.length >= 4 && cTokens.some((ct) => ct.length >= 4 && (ct.startsWith(qt) || qt.startsWith(ct)))) {
            prefixHits += 1;
        }
    }
    const effectiveHits = hitsInCandidate + typoCredit;
    const recall = (effectiveHits + 0.5 * Math.max(0, prefixHits - effectiveHits)) / qTokens.length;
    const precision = effectiveHits / Math.max(qTokens.length, cTokens.length);

    if (cNorm.includes(qNorm) && recall >= 0.99) {
        return Math.max(0.82, 0.7 + 0.3 * precision);
    }
    return 0.65 * recall + 0.35 * precision;
}

const STEAM_FILLER_WORDS = new Set([
    "дай", "покажи", "найди", "поищи", "инфу", "информацию", "есть", "ли", "существует",
    "какой", "какая", "какое", "appid", "app", "id", "картинка", "картинку", "картинки",
    "превью", "обложка", "обложку", "баннер", "иконка", "иконку", "логотип", "фото", "фотка", "фотки", "фотографии", "фотографию",
    "скрины", "скриншот", "скриншоты", "новинка", "новинки", "игра", "игры", "игру", "игре", "играми",
    "расскажи", "опиши", "можешь", "ненене", "не", "ней", "этой", "обзор", "пожалуйста", "что", "чтобы", "я",
    "боковой", "боковую", "панель", "панели", "почитал", "почитать", "прикрепи", "прикрепить",
    "всю", "всё", "все", "полностью", "подробно", "подробную", "детально", "составь", "создай", "напиши", "подготовь",
    "описание", "описанием", "мелочей", "вплоть", "мне", "прошу",
    "конфликт", "суть", "история", "подробнее", "разработчик", "разработчики", "разработчиках", "дате", "выпуска", "выхода",
    "ты", "знаешь", "может", "быть", "вышла", "выйдет", "дата", "релиза", "релиз",
    "интернет", "интернете", "сети", "стим", "стиме", "steam", "game", "games", "preview",
    "cover", "banner", "icon", "screenshot", "screenshots", "image", "images", "photo", "photos",
    "release", "date", "review", "conflict", "history", "between", "about", "find", "full", "info", "information", "detailed", "side", "panel", "describe", "description", "with", "for", "me",
    "и", "у", "в", "на", "о", "об", "про", "для", "неё", "нее", "него", "её", "ее", "его", "к", "по", "из", "между", "с", "до"
]);

export function extractSteamTargetTitle(rawQuery) {
    return String(rawQuery || "")
        .replace(/[^\p{L}\p{N}\s:.\-&'+]/gu, " ")
        .split(/\s+/)
        .filter((w) => w && !STEAM_FILLER_WORDS.has(w.toLowerCase()))
        .join(" ")
        .trim()
        .slice(0, 80);
}

function buildSteamAppRecord(appId, app, currentPlayers, { tinyImage = "", matchScore = 1 } = {}) {
    const appName = app?.name || `Steam App ${appId}`;
    const storeUrl = safeGroundingUrl(`https://store.steampowered.com/app/${appId}/`);

    const images = [];
    const addAsset = (rawUrl, category, label) => {
        const url = safeGroundingUrl(rawUrl);
        if (!url || images.some((i) => i.url === url)) return;
        images.push({
            title: `${appName} — ${label}`,
            domain: (() => { try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return "steamstatic.com"; } })(),
            url,
            sourceUrl: storeUrl,
            category,
            confidence: Number(Number(matchScore || 1).toFixed(2))
        });
    };

    if (Array.isArray(app?.movies)) {
        const fallbackPoster = safeGroundingUrl(app?.screenshots?.[0]?.path_full || app?.background_raw || app?.header_image || "");
        app.movies.slice(0, 2).forEach((movie, idx) => {
            const videoUrl = safeGroundingUrl(movie?.mp4?.max || movie?.mp4?.["480"] || movie?.webm?.max || movie?.webm?.["480"] || "");
            const posterUrl = safeGroundingUrl(movie?.thumbnail || "") || fallbackPoster;
            if (!videoUrl || !posterUrl) return;
            if (images.some((i) => i.videoUrl === videoUrl)) return;
            images.push({
                title: `${appName} — ${String(movie?.name || `трейлер Steam #${idx + 1}`).slice(0, 90)}`,
                domain: (() => { try { return new URL(videoUrl).hostname.replace(/^www\./, ""); } catch { return "steamstatic.com"; } })(),
                url: posterUrl,
                videoUrl,
                mediaType: "video",
                sourceUrl: storeUrl,
                category: "trailer",
                confidence: Number(Number(matchScore || 1).toFixed(2))
            });
        });
    }
    if (Array.isArray(app?.screenshots)) {
        app.screenshots.slice(0, 6).forEach((s, idx) => {
            if (s?.path_full) addAsset(s.path_full, "screenshot", `скриншот Steam #${idx + 1}`);
        });
    }
    if (app?.background_raw) addAsset(app.background_raw, "banner", "фоновый арт Steam");
    if (app?.header_image) addAsset(app.header_image, "cover", "официальная обложка Steam");
    if (app?.capsule_image && !/capsule_(?:sm_120|231x87|184x69|467x181)/i.test(app.capsule_image)) {
        addAsset(app.capsule_image, "banner", "баннер/капсула Steam");
    }
    if (tinyImage) addAsset(tinyImage, "icon", "иконка в магазине Steam");

    const devs = Array.isArray(app?.developers) ? app.developers.join(", ") : "";
    const pubs = Array.isArray(app?.publishers) ? app.publishers.join(", ") : "";
    const genres = Array.isArray(app?.genres) ? app.genres.map((g) => g.description).join(", ") : "";
    const categories = Array.isArray(app?.categories) ? app.categories.slice(0, 6).map((c) => c.description).join(", ") : "";
    const release = app?.release_date?.date || "";
    const comingSoon = app?.release_date?.coming_soon === true ? " (ещё не вышла / предрелиз)" : "";
    const hasRussian = /русск|russian/i.test(String(app?.supported_languages || "")) ? "Да" : "Не указан";
    const price = app?.is_free ? "Бесплатно" : (app?.price_overview?.final_formatted || "");
    const desc = String(app?.short_description || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    const aboutRaw = String(app?.about_the_game || app?.detailed_description || "")
        .replace(/<br\s*\/?>|<\/(?:p|li|h[1-4]|div)>/gi, "\n")
        .replace(/<li\b[^>]*>/gi, "• ")
        .replace(/<[^>]+>/g, " ")
        .replace(/[ \t]+/g, " ")
        .replace(/\n{2,}/g, "\n")
        .trim()
        .slice(0, 2100);
    const minReqRaw = typeof app?.pc_requirements?.minimum === "string"
        ? app.pc_requirements.minimum.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 320)
        : "";

    const snippet = [
        `AppID: ${appId} | Название: ${appName}`,
        devs ? `Разработчик: ${devs}` : "",
        pubs ? `Издатель: ${pubs}` : "",
        release ? `Дата выхода: ${release}${comingSoon}` : "",
        genres ? `Жанры: ${genres}` : "",
        categories ? `Режимы/функции: ${categories}` : "",
        `Русский язык: ${hasRussian}`,
        price ? `Цена в Steam: ${price}` : "",
        typeof currentPlayers === "number" ? `Сейчас онлайн в Steam: ${currentPlayers.toLocaleString("ru-RU")}` : "",
        app?.metacritic?.score ? `Metacritic: ${app.metacritic.score}/100` : "",
        desc ? `Краткое описание: ${desc}` : "",
        aboutRaw && aboutRaw !== desc ? `Подробное описание и механики:\n${aboutRaw}` : "",
        minReqRaw ? `Системные требования: ${minReqRaw}` : ""
    ].filter(Boolean).join("\n").slice(0, 3600);

    const source = storeUrl ? {
        title: `${appName} — Steam`,
        domain: "store.steampowered.com",
        url: storeUrl,
        sourceType: "gaming",
        publishedAt: release || "",
        opened: true,
        imageUrl: safeGroundingUrl(app?.header_image || tinyImage || ""),
        snippet,
        pageExcerpt: snippet
    } : null;

    return { appName, storeUrl, release, source, images };
}

export async function fetchSteamAppDetailsById(appId, { fetchImpl = fetch, timeoutMs = 4500 } = {}) {
    const cleanId = Number(appId);
    if (!Number.isInteger(cleanId) || cleanId <= 0) return null;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
        const [detailResp, playersResp] = await Promise.all([
            fetchImpl(`https://store.steampowered.com/api/appdetails?appids=${cleanId}&l=russian&cc=US`, {
                signal: controller.signal
            }).catch(() => null),
            fetchImpl(`https://api.steampowered.com/ISteamUserStats/GetNumberOfCurrentPlayers/v1/?appid=${cleanId}`, {
                signal: controller.signal
            }).catch(() => null)
        ]);
        const detailJson = detailResp?.ok ? await detailResp.json().catch(() => null) : null;
        const playersJson = playersResp?.ok ? await playersResp.json().catch(() => null) : null;
        const app = detailJson?.[String(cleanId)]?.data;
        if (!app?.name) return null;
        const currentPlayers = playersJson?.response?.player_count;
        return buildSteamAppRecord(cleanId, app, currentPlayers, { matchScore: 1 });
    } catch {
        return null;
    } finally {
        clearTimeout(timer);
    }
}

export async function searchSteamAssets(queryOrList, { fetchImpl = fetch, timeoutMs = 5500 } = {}) {
    const rawList = Array.isArray(queryOrList) ? queryOrList : [queryOrList];
    const termPool = [];
    for (const rawItem of rawList) {
        const raw = String(rawItem || "").trim();
        if (!raw) continue;
        const cleaned = extractSteamTargetTitle(raw);
        if (cleaned.length >= 2) termPool.push(cleaned);
        if (raw.length >= 2 && raw.length <= 60) termPool.push(raw);
    }
    // Prefer Latin-script terms first because Steam StoreSearch indexes original English titles best
    const terms = [...new Set(termPool)].sort((a, b) => {
        const aAscii = /^[a-z0-9\s:.\-&'+]+$/i.test(a) ? 0 : 1;
        const bAscii = /^[a-z0-9\s:.\-&'+]+$/i.test(b) ? 0 : 1;
        return aAscii - bAscii;
    }).slice(0, 5);
    if (!terms.length) return { found: false, sources: [], images: [], app: null };

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
        let bestCandidate = null;
        let bestScore = 0;
        let relatedRaw = [];

        for (const term of terms) {
            for (const cc of ["US", "UA"]) {
                const resp = await fetchImpl(
                    `https://store.steampowered.com/api/storesearch/?term=${encodeURIComponent(term)}&l=english&cc=${cc}`,
                    { signal: controller.signal }
                ).catch(() => null);
                if (!resp?.ok) continue;
                const json = await resp.json().catch(() => null);
                const items = Array.isArray(json?.items) ? json.items : [];
                for (const item of items) {
                    const score = computeTitleMatchScore(term, item?.name || "");
                    if (score > bestScore) {
                        bestScore = score;
                        bestCandidate = item;
                        relatedRaw = items.filter((other) => other?.id && other.id !== item.id).slice(0, 2);
                    }
                }
                if (bestScore >= 0.85) break;
            }
            if (bestScore >= 0.85) break;
        }

        // Strict verification: reject mismatched games whose title similarity is below threshold
        if (!bestCandidate?.id || bestScore < 0.62) {
            return {
                found: false,
                sources: [],
                images: [],
                app: null,
                rejectedBestCandidate: bestCandidate?.name || "",
                matchScore: Number(bestScore.toFixed(2))
            };
        }

        const appId = bestCandidate.id;
        const [detailResp, playersResp, ...relatedDetailResps] = await Promise.all([
            fetchImpl(`https://store.steampowered.com/api/appdetails?appids=${appId}&l=russian&cc=US`, {
                signal: controller.signal
            }).catch(() => null),
            fetchImpl(`https://api.steampowered.com/ISteamUserStats/GetNumberOfCurrentPlayers/v1/?appid=${appId}`, {
                signal: controller.signal
            }).catch(() => null),
            ...relatedRaw.map((rel) =>
                fetchImpl(`https://store.steampowered.com/api/appdetails?appids=${rel.id}&l=russian&cc=US`, {
                    signal: controller.signal
                }).catch(() => null)
            )
        ]);
        const detailJson = detailResp?.ok ? await detailResp.json().catch(() => null) : null;
        const playersJson = playersResp?.ok ? await playersResp.json().catch(() => null) : null;
        const app = detailJson?.[String(appId)]?.data;
        const currentPlayers = playersJson?.response?.player_count;
        const primaryRecord = buildSteamAppRecord(appId, app, currentPlayers, {
            tinyImage: bestCandidate.tiny_image,
            matchScore: bestScore
        });
        const { appName, images, source: primarySource } = primaryRecord;

        const extraSources = [];
        for (let i = 0; i < relatedRaw.length; i++) {
            const rel = relatedRaw[i];
            const relJson = relatedDetailResps[i]?.ok ? await relatedDetailResps[i].json().catch(() => null) : null;
            const relApp = relJson?.[String(rel.id)]?.data;
            const relName = relApp?.name || rel.name;
            const relUrl = safeGroundingUrl(`https://store.steampowered.com/app/${rel.id}/`);
            if (!relUrl || computeTitleMatchScore(terms[0], relName) < 0.38) continue;
            const relDevs = Array.isArray(relApp?.developers) ? relApp.developers.join(", ") : "";
            const relCats = Array.isArray(relApp?.categories) ? relApp.categories.slice(0, 4).map((c) => c.description).join(", ") : "";
            const relDesc = String(relApp?.short_description || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
            const relSnippet = [
                `Другой похожий проект в Steam: ${relName} (AppID ${rel.id})`,
                relDesc,
                relDevs ? `Разработчик: ${relDevs}` : "",
                relApp?.release_date?.date ? `Дата выхода: ${relApp.release_date.date}` : "",
                relCats ? `Режимы: ${relCats}` : ""
            ].filter(Boolean).join(" | ").slice(0, 900);
            extraSources.push({
                title: `${relName} — Steam`,
                domain: "store.steampowered.com",
                url: relUrl,
                sourceType: "gaming",
                publishedAt: relApp?.release_date?.date || "",
                opened: true,
                snippet: relSnippet,
                pageExcerpt: relSnippet
            });
        }

        return {
            found: true,
            appId,
            appName,
            matchScore: Number(bestScore.toFixed(2)),
            sources: [
                ...(primarySource ? [primarySource] : []),
                ...extraSources
            ],
            images
        };
    } catch {
        return { found: false, sources: [], images: [], app: null };
    } finally {
        clearTimeout(timer);
    }
}

export async function searchWikimediaImages(query, { limit = 4, fetchImpl = fetch } = {}) {
    const clean = String(query || "").trim().slice(0, 120);
    if (!clean) return [];
    const simplified = clean
        .replace(/\b(?:традиционн\p{L}*|классическ\p{L}*|наварист\p{L}*|домашн\p{L}*|настоящ\p{L}*|вкусн\p{L}*|фото|картинка|изображение|оригинал)\b/giu, "")
        .replace(/\s+/g, " ")
        .trim();
    const candidatesToTry = simplified && simplified !== clean ? [clean, simplified] : [clean];
    const queryTokens = (simplified || clean).toLowerCase().split(/[^\p{L}\p{N}_-]+/u).filter((t) => t.length >= 2);
    const results = [];

    for (const term of candidatesToTry) {
        const endpoints = [
            `https://ru.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(term)}&gsrlimit=4&prop=pageimages&piprop=original|thumbnail&pithumbsize=2048&format=json&origin=*`,
            `https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(term)}&gsrlimit=4&prop=pageimages&piprop=original|thumbnail&pithumbsize=2048&format=json&origin=*`,
            `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrsearch=${encodeURIComponent(term)}&gsrlimit=4&prop=imageinfo&iiprop=url|extmetadata|size&iiurlwidth=2048&format=json&origin=*`
        ];
        for (const url of endpoints) {
            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(), 3000);
            try {
                const resp = await fetchImpl(url, { signal: controller.signal });
                if (!resp.ok) continue;
                const data = await resp.json().catch(() => null);
                const pages = Object.values(data?.query?.pages || {});
                for (const page of pages) {
                    const info = page?.imageinfo?.[0];
                    const origUrl = (page?.original?.source && /\.(?:jpe?g|png|webp)(?:$|\?)/i.test(page.original.source)) ? page.original.source : "";
                    const infoOrigUrl = (info?.url && /\.(?:jpe?g|png|webp)(?:$|\?)/i.test(info.url) && (!info.size || info.size <= 14_000_000)) ? info.url : "";
                    const candidateUrl = safeGroundingUrl(
                        origUrl ||
                        page?.thumbnail?.source ||
                        infoOrigUrl ||
                        info?.thumburl ||
                        ""
                    );
                    const pageTitle = String(page.title || term).replace(/^File:/i, "").slice(0, 180);
                    if (!candidateUrl || isGenericOrIrrelevantImage(candidateUrl, pageTitle, false)) continue;

                    const hay = `${pageTitle} ${candidateUrl}`.toLowerCase();
                    const hits = queryTokens.filter((t) => hay.includes(t)).length;
                    if (queryTokens.length >= 2 && hits === 0) continue;

                    if (!results.some((r) => r.url === candidateUrl)) {
                        const pageSource = safeGroundingUrl(`https://${new URL(url).hostname}/wiki/${encodeURIComponent(String(page.title || "").replace(/ /g, "_"))}`);
                        results.push({
                            url: candidateUrl,
                            title: pageTitle,
                            domain: new URL(candidateUrl).hostname.replace(/^www\./, ""),
                            sourceUrl: pageSource || candidateUrl,
                            category: inferImageCategory(candidateUrl, pageTitle, "photo"),
                            ...(info?.width ? { width: info.width } : {}),
                            ...(info?.height ? { height: info.height } : {}),
                            confidence: queryTokens.length ? Number((hits / queryTokens.length).toFixed(2)) : 0.7
                        });
                    }
                    if (results.length >= limit) return results;
                }
            } catch {
                // Next endpoint
            } finally {
                clearTimeout(timer);
            }
        }
    }
    return results;
}

const CYR_TO_LAT_PHONETIC = {
    а: "a", б: "b", в: "v", г: "g", ґ: "g", д: "d", е: "e", ё: "yo", є: "ye", ж: "zh",
    з: "z", и: "i", і: "i", ї: "yi", й: "y", к: "k", л: "l", м: "m", н: "n", о: "o",
    п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f", х: "h", ц: "ts", ч: "ch", ш: "sh",
    щ: "sh", ъ: "", ы: "y", ь: "", э: "e", ю: "yu", я: "ya"
};

export function consonantSkeleton(latinStr) {
    return String(latinStr || "")
        .toLowerCase()
        .replace(/(.)\1+/g, "$1")
        .replace(/ph/g, "f")
        .replace(/kh|ch/g, "h")
        .replace(/c([eiy])/g, "s$1")
        .replace(/[cq]/g, "k")
        .replace(/w/g, "v")
        .replace(/[aeiouy\W_0-9]+/g, "")
        .replace(/(.)\1+/g, "$1");
}

export function matchesTokenCrossScript(token, haystack, haySkeletonTokens = null) {
    if (haystack.includes(token)) return true;
    if (!/[а-яёіїєґ]/i.test(token)) return false;
    const latin = [...token.toLowerCase()].map((ch) => CYR_TO_LAT_PHONETIC[ch] ?? ch).join("");
    if (latin.length >= 3 && haystack.includes(latin)) return true;
    const tokSkel = consonantSkeleton(latin);
    if (tokSkel.length >= 2) {
        const skeletons = haySkeletonTokens || haystack.split(/[^a-z0-9]+/).filter((w) => w.length >= 2).map(consonantSkeleton).filter((s) => s.length >= 2);
        return skeletons.some((hs) => hs === tokSkel || (hs.length >= 3 && (hs.includes(tokSkel) || tokSkel.includes(hs))));
    }
    return false;
}

export async function searchBingImages(query, { limit = 6, fetchImpl = fetch } = {}) {
    const clean = String(query || "")
        .replace(/(?:боков\p{L}*\s+панел\p{L}*|чтобы\s+я\s+.*|из\s+игры|по\s+игре|про\s+игру)/giu, " ")
        .replace(/\b(?:фотографи\p{L}*|фото|фотки|фотка|картинк\p{L}*|изображен\p{L}*|скриншот\p{L}*|скрины|покажи|найди|дай|прикрепи|прикрепить|почитал|почитать|превью|пожалуйста)\b/giu, " ")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 120);
    if (clean.length < 2) return [];
    const IMAGE_NOISE_TOKENS = new Set(["game", "игра", "игры", "игру", "игре", "конфликт", "история", "обзор", "суть", "подробнее", "разработчик", "разработчики", "дата", "выхода", "выпуска"]);
    const rawTokens = clean.toLowerCase().split(/[^\p{L}\p{N}_-]+/u).filter((t) => t.length >= 2);
    const subjectTokens = rawTokens.filter((t) => !IMAGE_NOISE_TOKENS.has(t));
    const queryTokens = subjectTokens.length ? subjectTokens : rawTokens;

    const runBingImageFetch = async (useLargeFilter) => {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 4000);
        try {
            const qft = useLargeFilter ? "&qft=+filterui:imagesize-large" : "";
            const resp = await fetchImpl(
                `https://www.bing.com/images/search?q=${encodeURIComponent(clean)}${qft}&FORM=IRFLTR`,
                {
                    signal: controller.signal,
                    headers: {
                        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
                        "Accept-Language": "ru-RU,ru;q=0.9,en-US;q=0.8,en;q=0.7"
                    }
                }
            );
            if (!resp?.ok) return [];
            const html = await resp.text();
            const blocks = [...html.matchAll(/class="iusc"[^>]*m="([^"]+)"/g)];
            const out = [];
            for (const match of blocks) {
                let meta;
                try {
                    meta = JSON.parse(match[1].replace(/&quot;/g, '"').replace(/&amp;/g, "&"));
                } catch {
                    continue;
                }
                const imgUrl = safeGroundingUrl(meta?.murl || "");
                const srcUrl = safeGroundingUrl(meta?.purl || "") || imgUrl;
                const title = String(meta?.t || clean).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 180);
                if (!imgUrl || out.some((x) => x.url === imgUrl)) continue;
                if (isGenericOrIrrelevantImage(imgUrl, title, false)) continue;

                const hay = `${title} ${imgUrl} ${srcUrl}`.toLowerCase();
                if (!/(?:сервер|server|hosting|хостинг)/i.test(clean) && /(?:мониторинг\s+сервер|аренда\s+сервер|server\s+hosting|dedicated\s+server|game\s+server\s+list|rust\s+server|wipe\s+schedule|discord\.gg)/i.test(hay)) {
                    continue;
                }
                const haySkels = hay.split(/[^a-z0-9]+/).filter((w) => w.length >= 2).map(consonantSkeleton).filter((s) => s.length >= 2);
                const hits = queryTokens.filter((t) => matchesTokenCrossScript(t, hay, haySkels)).length;
                const minRequiredHits = queryTokens.length >= 3 ? 2 : 1;
                if (hits < minRequiredHits) continue;

                const ytMatch = /(?:youtube\.com\/watch\?v=|youtu\.be\/)([A-Za-z0-9_-]{11})/i.exec(srcUrl)
                    || /i\.ytimg\.com\/vi\/([A-Za-z0-9_-]{11})\//i.exec(imgUrl);
                const looksLikeActualTrailer = Boolean(ytMatch?.[1])
                    && /\b(?:trailer|teaser|official|launch|preview|трейлер|тизер|официальн)\b/iu.test(title)
                    && !/\b(?:walkthrough|part\s*\d+|серия|выживание\s+с\s+нуля|рейд|короли\s+сервера|stream|стрим)\b/iu.test(title);
                if (ytMatch?.[1] && !looksLikeActualTrailer) continue;
                const embedUrl = looksLikeActualTrailer
                    ? safeGroundingUrl(`https://www.youtube-nocookie.com/embed/${ytMatch[1]}?rel=0&playsinline=1`)
                    : "";
                out.push({
                    url: imgUrl,
                    title: title || clean,
                    domain: (() => { try { return new URL(srcUrl).hostname.replace(/^www\./, ""); } catch { return ""; } })(),
                    sourceUrl: srcUrl,
                    category: embedUrl ? "trailer" : inferImageCategory(imgUrl, title, "photo"),
                    ...(embedUrl ? { mediaType: "video", embedUrl } : {}),
                    confidence: Number(Math.min(0.95, 0.55 + (hits / Math.max(1, queryTokens.length)) * 0.4).toFixed(2))
                });
                if (out.length >= limit) break;
            }
            return out;
        } catch {
            return [];
        } finally {
            clearTimeout(timer);
        }
    };

    const largeOut = await runBingImageFetch(true);
    if (largeOut.length >= Math.min(2, limit)) return largeOut;
    const anySizeOut = await runBingImageFetch(false);
    const merged = [...largeOut];
    for (const item of anySizeOut) {
        if (!merged.some((x) => x.url === item.url)) merged.push(item);
        if (merged.length >= limit) break;
    }
    return merged;
}

export function scoreImageRelevance(img, queryTokens, preferredCategory = "any", contextHint = "") {
    const allowIconOrLogo = preferredCategory === "icon" || preferredCategory === "logo";
    if (!img?.url) return -1;
    const isVideo = img.mediaType === "video" || Boolean(img.videoUrl || img.embedUrl);
    if (isVideo && isDecorativeOrIrrelevantVideo(img.videoUrl || img.embedUrl || "", img.title || "")) return -1;
    if (!isVideo && isGenericOrIrrelevantImage(img.url, img.title || "", allowIconOrLogo)) return -1;
    const haystack = `${img.title || ""} ${img.url || ""} ${img.sourceUrl || ""} ${contextHint || ""}`.toLowerCase();
    const queryAskServer = queryTokens.some((t) => /^(?:сервер|server|hosting|хостинг)/.test(t));
    if (!queryAskServer && /(?:мониторинг\s+сервер|аренда\s+сервер|server\s+hosting|dedicated\s+server|game\s+server\s+list|server\s+banner|wipe\s+schedule|rust\s+server)/i.test(haystack)) {
        return -1;
    }
    const haySkeletonTokens = haystack.split(/[^a-z0-9]+/).filter((w) => w.length >= 2).map(consonantSkeleton).filter((s) => s.length >= 2);
    let hits = 0;
    for (const token of queryTokens) {
        if (token.length >= 2 && matchesTokenCrossScript(token, haystack, haySkeletonTokens)) hits += 1;
    }
    if (hits === 0) return -1;
    let score = hits * 10;
    if (preferredCategory !== "any" && img.category === preferredCategory) score += 5;
    if (img.isStoreTrailer) score += 18;
    if (/1920x1080|maxresdefault|wikimedia\.org|steamstatic\.com|play-lh\.googleusercontent\.com|play-games\.googleusercontent\.com|mzstatic\.com|opengraph\.githubassets\.com/i.test(img.url)) score += 3;
    return score;
}

export async function verifyVideoAssets(images = [], { timeoutMs = 2200, fetchImpl = fetch } = {}) {
    const list = Array.isArray(images) ? images : [];
    const checked = await Promise.all(list.map(async (item) => {
        if (!item) return null;
        const isVideo = item.mediaType === "video" || Boolean(item.videoUrl || item.embedUrl);
        if (!isVideo) return item;
        if (isDecorativeOrIrrelevantVideo(item.videoUrl || item.embedUrl || "", item.title || "")) return null;

        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), timeoutMs);
        try {
            if (item.videoUrl) {
                if (/\.m3u8(?:$|\?)/i.test(item.videoUrl)) return null;
                let resp = await fetchImpl(item.videoUrl, {
                    method: "HEAD",
                    signal: ctrl.signal,
                    headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" }
                }).catch(() => null);
                if (resp?.status === 405) {
                    resp = await fetchImpl(item.videoUrl, {
                        method: "GET",
                        signal: ctrl.signal,
                        headers: { Range: "bytes=0-0", "User-Agent": "Mozilla/5.0" }
                    }).catch(() => null);
                }
                if (!resp?.ok) return null;
                const ct = String(resp.headers?.get?.("content-type") || "").toLowerCase();
                if (ct && /text\/html|application\/json/i.test(ct)) return null;
                const contentLen = Number(resp.headers?.get?.("content-length") || 0);
                // Direct video under 35 KB is almost always a decorative UI icon/badge animation, never a real trailer
                if (contentLen > 0 && contentLen < 35_000) return null;
                return item;
            }
            if (item.embedUrl) {
                const ytMatch = /youtube(?:-nocookie)?\.com\/embed\/([A-Za-z0-9_-]{11})/i.exec(item.embedUrl);
                if (!ytMatch?.[1]) return item;
                const ytId = ytMatch[1];
                const oembedResp = await fetchImpl(
                    `https://www.youtube.com/oembed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${ytId}`)}&format=json`,
                    { signal: ctrl.signal }
                ).catch(() => null);
                if (!oembedResp?.ok) return null;
                const meta = await oembedResp.json().catch(() => null);
                if (/i\.ytimg\.com\/vi\/[^/]+\/maxresdefault\.jpg/i.test(item.url || "")) {
                    const posterResp = await fetchImpl(item.url, { method: "HEAD", signal: ctrl.signal }).catch(() => null);
                    if (!posterResp?.ok) {
                        const fallbackPoster = safeGroundingUrl(meta?.thumbnail_url || `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg`);
                        return fallbackPoster ? { ...item, url: fallbackPoster } : item;
                    }
                }
                return item;
            }
            return null;
        } catch {
            return null;
        } finally {
            clearTimeout(timer);
        }
    }));
    return checked.filter(Boolean);
}

export async function searchYouTubeTrailers(query, { limit = 2, fetchImpl = fetch } = {}) {
    const clean = String(query || "")
        .replace(/(?:боков\p{L}*\s+панел\p{L}*|чтобы\s+я\s+.*|из\s+игры|по\s+игре|про\s+игру)/giu, " ")
        .replace(/\b(?:фотографи\p{L}*|фото|фотки|картинк\p{L}*|обложк\p{L}*|скриншот\p{L}*|скрины|покажи|найди|дай|прикрепи|прикрепить|почитал|почитать|расскажи\s+(?:о|об|про))\b/giu, " ")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 100);
    if (clean.length < 2) return [];
    const searchQuery = /(?:trailer|трейлер|gameplay|геймплей)/iu.test(clean) ? clean : `${clean} official trailer`;
    const TRAILER_STOP = new Set(["game", "игра", "игры", "игру", "игре", "trailer", "treyler", "трейлер", "official", "gameplay", "геймплей", "конфликт", "история", "обзор"]);
    const rawTokens = clean.toLowerCase().split(/[^\p{L}\p{N}_-]+/u).filter((t) => t.length >= 2);
    const subjectTokens = rawTokens.filter((t) => !TRAILER_STOP.has(t));
    const queryTokens = subjectTokens.length ? subjectTokens : rawTokens;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3800);
    try {
        const resp = await fetchImpl(
            `https://www.youtube.com/results?search_query=${encodeURIComponent(searchQuery)}`,
            {
                signal: controller.signal,
                headers: {
                    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
                    "Accept-Language": "en-US,en;q=0.9,ru;q=0.8"
                }
            }
        );
        if (!resp?.ok) return [];
        const html = await resp.text();
        const marker = "var ytInitialData = ";
        const idx = html.indexOf(marker);
        if (idx < 0) return [];
        const end = html.indexOf(";</script>", idx);
        if (end < 0) return [];
        const data = JSON.parse(html.slice(idx + marker.length, end));
        const sections = data?.contents?.twoColumnSearchResultsRenderer?.primaryContents?.sectionListRenderer?.contents || [];
        const candidates = [];
        for (const sec of sections) {
            for (const c of sec?.itemSectionRenderer?.contents || []) {
                const v = c?.videoRenderer;
                const videoId = v?.videoId;
                if (!videoId || !/^[A-Za-z0-9_-]{11}$/.test(videoId)) continue;
                const title = String(v.title?.runs?.map((r) => r.text).join("") || "").trim().slice(0, 180);
                const channel = String(v.ownerText?.runs?.[0]?.text || "").trim();
                const published = String(v.publishedTimeText?.simpleText || "").trim();
                const hay = `${title} ${channel}`.toLowerCase();
                const haySkels = hay.split(/[^a-z0-9]+/).filter((w) => w.length >= 2).map(consonantSkeleton).filter((s) => s.length >= 2);
                const hits = queryTokens.filter((t) => matchesTokenCrossScript(t, hay, haySkels)).length;
                if (hits < 1) continue;
                if (/\b(?:walkthrough|part\s*\d+|серия|выживание\s+с\s+нуля|рейд|короли\s+сервера|lets\s*play|летсплей|stream|стрим)\b/iu.test(title)) continue;
                let tScore = hits * 10;
                if (/\b(?:official|trailer|teaser|launch|release|update|трейлер|тизер|релиз|официальн)\b/iu.test(title)) tScore += 14;
                if (/\b202[5-7]\b/.test(title) || /(?:day|days|week|weeks|month|months|дн|недел|месяц|час)/i.test(published)) tScore += 6;
                if (queryTokens[0] && channel.toLowerCase().includes(queryTokens[0])) tScore += 8;
                const posterUrl = safeGroundingUrl(`https://i.ytimg.com/vi/${videoId}/maxresdefault.jpg`);
                const embedUrl = safeGroundingUrl(`https://www.youtube-nocookie.com/embed/${videoId}?rel=0&playsinline=1`);
                const sourceUrl = safeGroundingUrl(`https://www.youtube.com/watch?v=${videoId}`);
                if (!posterUrl || !embedUrl || !sourceUrl || candidates.some((x) => x.embedUrl === embedUrl)) continue;
                candidates.push({
                    score: tScore,
                    item: {
                        url: posterUrl,
                        embedUrl,
                        mediaType: "video",
                        title: title || `${clean} — Trailer`,
                        domain: "youtube.com",
                        sourceUrl,
                        category: "trailer",
                        confidence: Number(Math.min(0.95, 0.6 + (hits / Math.max(1, queryTokens.length)) * 0.35).toFixed(2))
                    }
                });
            }
        }
        const ranked = candidates.sort((a, b) => b.score - a.score).slice(0, Math.max(limit + 2, 4)).map((x) => x.item);
        const verified = await verifyVideoAssets(ranked, { timeoutMs: 1800, fetchImpl });
        return verified.slice(0, limit);
    } catch {
        return [];
    } finally {
        clearTimeout(timer);
    }
}

export async function searchImagesUniversal(query, { category = "any", limit = 8, existingImages = [], isGame = false } = {}) {
    const clean = String(query || "")
        .replace(/(?:боков\p{L}*\s+панел\p{L}*|чтобы\s+я\s+почитал\p{L}*|прикрепи\p{L}*)/giu, " ")
        .replace(/\s+/g, " ")
        .trim();
    if (!clean) return [];
    const IMG_STOP = new Set(["фото", "фотки", "фотографии", "картинки", "скриншоты", "скрины", "игры", "игра", "игру", "игре", "game", "images", "photos", "screenshots", "прикрепи", "боковой", "панели", "почитал", "конфликт", "подробнее", "обзор", "история"]);
    const allTokens = clean.toLowerCase().split(/[^\p{L}\p{N}_-]+/u).filter((t) => t.length >= 2);
    const subjTokens = allTokens.filter((t) => !IMG_STOP.has(t));
    const tokens = subjTokens.length ? subjTokens : allTokens;
    const pool = [...(existingImages || [])];
    const existingUrlSet = new Set(pool.map((x) => x?.url).filter(Boolean));
    const alreadyHasStoreTrailer = pool.some((x) => x?.isStoreTrailer && (x?.videoUrl || x?.embedUrl));

    const looksLikeGame = isGame || /(?:steam|game|игр|обложк|скрины|скриншот|cover|play\s*market|google\s*play|app\s*store|трейлер|trailer)/iu.test(clean);
    const wantsTrailers = !alreadyHasStoreTrailer && (looksLikeGame || /(?:видео|трейлер|trailer|gameplay|геймплей|обзор|youtube|ютуб)/iu.test(clean));
    const bingQuery = subjTokens.length
        ? (looksLikeGame ? `${subjTokens.slice(0, 5).join(" ")} game screenshot` : subjTokens.slice(0, 6).join(" "))
        : clean;
    const tasks = [
        searchWikimediaImages(subjTokens.slice(0, 5).join(" ") || clean, { limit }),
        searchBingImages(bingQuery, { limit: Math.max(6, limit) })
    ];
    if (looksLikeGame && subjTokens.length) {
        const subjectPhrase = subjTokens.slice(0, 5).join(" ");
        tasks.push(searchSteamAssets(subjectPhrase).then((res) => res.images || []));
        if (bingQuery !== `${subjectPhrase} game`) {
            tasks.push(searchBingImages(`${subjectPhrase} gameplay`, { limit: 4 }));
        }
    }
    if (wantsTrailers) {
        tasks.push(searchYouTubeTrailers(subjTokens.slice(0, 5).join(" ") || clean, { limit: 2 }));
    }
    const fetched = await Promise.all(tasks);
    for (const batch of fetched) {
        for (const img of batch) {
            if (img?.url && !pool.some((x) => x.url === img.url)) pool.push(img);
        }
    }

    return pool
        .map((img) => {
            const baseScore = scoreImageRelevance(img, tokens, category);
            return {
                img: {
                    ...img,
                    category: img.category || inferImageCategory(img.url, img.title, "photo")
                },
                score: baseScore > 0 ? baseScore + (existingUrlSet.has(img.url) ? 6 : 0) : -1
            };
        })
        .filter((entry) => entry.score > 0)
        .sort((a, b) => b.score - a.score)
        .slice(0, limit)
        .map((entry) => entry.img);
}
