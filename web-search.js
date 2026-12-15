export function isExplicitWebRequest(message) {
    return /(?:\bsearch\b|\bsearch for\b|\blook up\b|\bfind\b|\binternet\b|в\s+интернет[еа]|по\s+интернету|в\s+сети|онлайн|на\s+сайтах|на\s+форум|с\s+форум|на\s+реддит|на\s+хабр|на\s+4pda|на\s+хлебопечк|дай\s+ссылк|покажи\s+ссылк|ссылки|источник|пруф|поиск|поищ|найд[иу]\s+(?:в\s+сети|в\s+интернет|на\s+форум|инф|цен|товар|фото|сайт|профил)|оригинал\s+фото|отзывы\s+(?:владельц|людей|пользовател)|реальный\s+опыт)/iu.test(message);
}

export function wantsSourcesVisible(message) {
    return /(?:\b(?:links?|sources?|forums?)\b|ссылк|источник|форум|сайт(?:ы|ах|ов)|на\s+каких\s+сайтах|оригинал\s+фото|где\s+(?:купить|найти|скачать|посмотреть)|olx|олх|rozetka|розетк|prom|пром|amazon|ebay|hotline|ekatalog)/iu.test(message);
}

export function shouldSearchWeb(message) {
    const text = String(message || "");
    const hasUrl = /https?:\/\/[^\s<>)"']+/i.test(text);
    if (hasUrl) return true;
    const explicitWebRequest = isExplicitWebRequest(text) ||
        /(?:новост[ией]|погод[ауы]|курс\s+(?:валют|доллар|евро)|найд[иу]\s+(?:информац|песн|трек|фото|картинк|товар|ноутбук|телефон|приставк|рецепт|обсужден|ps\s*5)|стать[яюи]\b|обзор\b|паблик|блог|зацени|посмотри\s+(?:сайт|ссылк|репозитор|проект)|открой\s+(?:сайт|ссылк)|проанализируй\s+(?:сайт|ссылк|репозитор|проект)|что\s+на\s+сайте|\b(?:github|gitlab|habr|хабр|reddit|реддит|youtube|ютуб|wikipedia|википеди|stackoverflow|steam|dtf|vc\.ru|rbc|unian|pravda|bbc|cnn|huggingface|npm|pypi|crates\.io|twitch|telegram|t\.me)\b|гитхаб|репозитори)/iu.test(text);
    const researchTopic = /(?:найд[иу]\s+информац|расскажи\s+о\s+компан|информац\p{L}*\s+(?:о|по)\s+(?:проекте|игр)|кто\s+(?:такой|такая)\s+[A-ZА-ЯЁ]|поищи\s+трек|актуальн\p{L}*\s+(?:верси|релиз|изменен|цен|характеристик)|обсужда\p{L}*\s+на\s+форум|deye\s+\d|victron\s+|growatt\s+|solis\s+)/iu.test(text);
    const codeRequest = /(?:код|программ|скрипт|функци|ошибк|отлад|компиляц|разработк|javascript|typescript|python|c\+\+|html|css)/iu.test(text);
    if (codeRequest && !explicitWebRequest && !researchTopic && !isShoppingSearch(text)) return false;
    return explicitWebRequest || researchTopic || isShoppingSearch(text);
}

export function isShoppingSearch(message) {
    return /(?:купить|прода[её]тся|в\s+наличии|цен(?:а|у|ы|е|ой|ник)|стоимост|маркетплейс|магазин|где\s+(?:купить|приобрести)|\b(?:olx|олх|rozetka|розетк[аеу]|prom|пром|amazon|ebay|aliexpress|hotline|ekatalog|e-katalog|allegro|avito)\b|(?:за|до)\s+\d[\d\s.,]*\s*(?:грн|гривен?|₴|uah|руб(?:лей)?|₽|usd|eur|\$|€)|(?:в|по)\s+[а-яіїєґ-]+(?:\s+[а-яіїєґ-]+)?\s+(?:за|до)\s+\d[\d\s.,]*)/iu.test(message);
}

export function wantsVisualImages(message) {
    return /(?:оригинал\s+фото|найд[иу]\s+фото|покаж[иу]\s+фото|картинк|изображен|фотографи|скриншот|логотип|обои|как\s+выглядит|внешний\s+вид|покажи\s+как|с\s+картинк|визуальн|иллюстр)/iu.test(message);
}

export function safeGroundingUrl(value) {
    if (typeof value !== "string" || value.length > 2048) return "";
    try {
        const url = new URL(value);
        if (url.protocol !== "https:" || url.username || url.password) return "";
        return url.href;
    } catch {
        return "";
    }
}

export function isSafePublicHostname(hostname) {
    const host = String(hostname || "").toLowerCase().replace(/^\[|\]$/g, "");
    if (!host || host === "localhost" || host.endsWith(".local") || host.endsWith(".internal") || host.endsWith(".localhost")) {
        return false;
    }
    if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(host)) {
        const [a, b] = host.split(".").map(Number);
        if (a === 10 || a === 127 || a === 0) return false;
        if (a === 169 && b === 254) return false;
        if (a === 172 && b >= 16 && b <= 31) return false;
        if (a === 192 && b === 168) return false;
        if (a === 100 && b >= 64 && b <= 127) return false;
    }
    if (host.includes(":")) return false;
    return true;
}

export function collectGroundingResults(metadata, result) {
    for (const chunk of metadata?.groundingChunks || []) {
        const web = chunk.web;
        const url = safeGroundingUrl(web?.uri);
        if (url && !result.sources.some((source) => source.url === url)) {
            result.sources.push({
                title: (web.title || new URL(url).hostname).slice(0, 180),
                domain: new URL(url).hostname.replace(/^www\./, ""),
                url
            });
        }

        const image = chunk.image;
        const imageUrl = safeGroundingUrl(image?.imageUri);
        const sourceUrl = safeGroundingUrl(image?.sourceUri);
        if (imageUrl && !result.images.some((item) => item.url === imageUrl)) {
            result.images.push({
                title: (image.title || image.domain || "Изображение").slice(0, 180),
                domain: (image.domain || (sourceUrl ? new URL(sourceUrl).hostname : "")).replace(/^www\./, ""),
                url: imageUrl,
                ...(sourceUrl ? { sourceUrl } : {})
            });
        }
    }
}

function extractLinkHref(html, relValues) {
    for (const rel of relValues) {
        const escaped = rel.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const re1 = new RegExp(`<link[^>]+rel=["'][^"']*\\b${escaped}\\b[^"']*["'][^>]+href=["']([^"']+)["']`, "i");
        const re2 = new RegExp(`<link[^>]+href=["']([^"']+)["'][^>]+rel=["'][^"']*\\b${escaped}\\b[^"']*["']`, "i");
        const m = re1.exec(html) || re2.exec(html);
        if (m?.[1]) return m[1].trim();
    }
    return "";
}

function extractBestPageImage(html, baseUrl) {
    const candidates = [];
    const metaImg = extractMetaContent(html, [
        "og:image:secure_url",
        "og:image",
        "og:image:url",
        "twitter:image:src",
        "twitter:image",
        "vk:image",
        "msapplication-TileImage",
        "image"
    ]);
    if (metaImg) candidates.push(metaImg);

    const linkImg = extractLinkHref(html, ["image_src"]);
    if (linkImg) candidates.push(linkImg);

    for (const m of html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
        const jsonText = m[1] || "";
        const imgMatch = /"(?:image|thumbnailUrl)"\s*:\s*(?:\[\s*)?(?:\{\s*"url"\s*:\s*)?"(https?:\/\/[^"\\]+)"/i.exec(jsonText);
        if (imgMatch?.[1]) candidates.push(imgMatch[1]);
    }

    for (const m of html.matchAll(/<img\b[^>]+(?:src|data-src|data-lazy-src)=["']([^"']+)["'][^>]*>/gi)) {
        const tag = m[0];
        const raw = m[1].trim();
        if (!raw || raw.startsWith("data:") || /\.(?:svg|ico)(?:$|\?)/i.test(raw)) continue;
        if (/(?:spacer|pixel|1x1|blank|sprite|favicon|emoji|badge|loader|spinner)/i.test(raw)) continue;
        if (/\b(?:width|height)=["'](?:[1-9]|[12]\d)["']/i.test(tag)) continue;
        candidates.push(raw);
        if (candidates.length >= 6) break;
    }

    const touchIcon = extractLinkHref(html, ["apple-touch-icon", "apple-touch-icon-precomposed"]);
    if (touchIcon && !/\.(?:svg|ico)(?:$|\?)/i.test(touchIcon)) candidates.push(touchIcon);

    for (const raw of candidates) {
        try {
            const resolved = safeGroundingUrl(new URL(raw, baseUrl).href);
            if (resolved) return resolved;
        } catch {}
    }
    return "";
}

function extractMetaContent(html, attrNames) {
    for (const attr of attrNames) {
        const escaped = attr.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const re1 = new RegExp(`<meta[^>]+(?:property|name)=["']${escaped}["'][^>]+content=["']([^"']+)["']`, "i");
        const re2 = new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${escaped}["']`, "i");
        const m = re1.exec(html) || re2.exec(html);
        if (m?.[1]) return m[1].trim();
    }
    return "";
}

function decodeHtmlEntities(str) {
    return String(str || "")
        .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
        .replace(/&amp;/g, "&")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&quot;/g, '"')
        .replace(/&#39;|&apos;/g, "'")
        .replace(/<[^>]+>/g, " ")
        .replace(/\s+/g, " ")
        .trim();
}

export async function searchBingRss(query, limit = 8) {
    const clean = String(query || "").trim().slice(0, 220);
    if (!clean) return [];
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    try {
        const url = `https://www.bing.com/search?q=${encodeURIComponent(clean)}&format=rss`;
        const resp = await fetch(url, {
            signal: controller.signal,
            headers: {
                "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
                "Accept-Language": "ru-RU,ru;q=0.9,en;q=0.8"
            }
        });
        if (!resp.ok) return [];
        const xml = await resp.text();
        const items = [];
        for (const match of xml.matchAll(/<item>([\s\S]*?)<\/item>/gi)) {
            const block = match[1];
            const title = decodeHtmlEntities(/<title>([\s\S]*?)<\/title>/i.exec(block)?.[1] || "");
            const linkRaw = decodeHtmlEntities(/<link>([\s\S]*?)<\/link>/i.exec(block)?.[1] || "");
            const desc = decodeHtmlEntities(/<description>([\s\S]*?)<\/description>/i.exec(block)?.[1] || "");
            const mediaRaw = /<(?:media:thumbnail|media:content|enclosure)\b[^>]+url=["']([^"']+)["']/i.exec(block)?.[1] || "";
            const mediaImageUrl = safeGroundingUrl(decodeHtmlEntities(mediaRaw));
            const urlSafe = safeGroundingUrl(linkRaw);
            if (!urlSafe) continue;
            const domain = new URL(urlSafe).hostname.replace(/^www\./, "");
            if (!items.some((i) => i.url === urlSafe)) {
                items.push({
                    title: title.slice(0, 180) || domain,
                    domain,
                    url: urlSafe,
                    snippet: desc.slice(0, 420),
                    ...(mediaImageUrl ? { imageUrl: mediaImageUrl } : {})
                });
            }
            if (items.length >= limit) break;
        }
        return items;
    } catch {
        return [];
    } finally {
        clearTimeout(timer);
    }
}

async function searchWikipediaSnippets(query, limit = 3) {
    const clean = String(query || "").trim().slice(0, 140);
    if (!clean) return { sources: [], images: [] };
    const sources = [];
    const images = [];
    for (const lang of ["ru", "en"]) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 2800);
        try {
            const url = `https://${lang}.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(clean)}&gsrlimit=${limit}&prop=extracts|pageimages|info&inprop=url&explaintext=1&exchars=1800&piprop=thumbnail|original&pithumbsize=960&format=json&origin=*`;
            const resp = await fetch(url, { signal: controller.signal });
            if (!resp.ok) continue;
            const data = await resp.json().catch(() => null);
            const pages = Object.values(data?.query?.pages || {}).sort((a, b) => (a.index || 0) - (b.index || 0));
            for (const p of pages) {
                const pageUrl = safeGroundingUrl(p.fullurl || `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(String(p.title || "").replace(/ /g, "_"))}`);
                if (pageUrl && !sources.some((s) => s.url === pageUrl)) {
                    sources.push({
                        title: String(p.title || "Wikipedia").slice(0, 180),
                        domain: `${lang}.wikipedia.org`,
                        url: pageUrl,
                        snippet: String(p.extract || "").replace(/\s+/g, " ").trim().slice(0, 1800)
                    });
                }
                const imgUrl = safeGroundingUrl(p?.thumbnail?.source || p?.original?.source || "");
                if (imgUrl && !/\.svg$/i.test(imgUrl) && !images.some((i) => i.url === imgUrl)) {
                    images.push({
                        title: String(p.title || clean).slice(0, 180),
                        domain: "upload.wikimedia.org",
                        url: imgUrl,
                        ...(pageUrl ? { sourceUrl: pageUrl } : {})
                    });
                }
            }
        } catch {
            // Continue
        } finally {
            clearTimeout(timer);
        }
    }
    return { sources, images };
}

async function searchSteamGame(query) {
    const clean = String(query || "").trim().slice(0, 100);
    if (!clean) return { sources: [], images: [] };
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2800);
    try {
        const searchResp = await fetch(`https://store.steampowered.com/api/storesearch/?term=${encodeURIComponent(clean)}&l=russian&cc=UA`, {
            signal: controller.signal
        });
        if (!searchResp.ok) return { sources: [], images: [] };
        const searchData = await searchResp.json().catch(() => null);
        const topItem = searchData?.items?.[0];
        if (!topItem?.id) return { sources: [], images: [] };

        const detailResp = await fetch(`https://store.steampowered.com/api/appdetails?appids=${topItem.id}&l=russian&cc=UA`, {
            signal: controller.signal
        });
        const detailJson = detailResp.ok ? await detailResp.json().catch(() => null) : null;
        const app = detailJson?.[String(topItem.id)]?.data;
        const storeUrl = safeGroundingUrl(`https://store.steampowered.com/app/${topItem.id}/`);
        const imgUrl = safeGroundingUrl(app?.header_image || topItem.tiny_image || "");
        const devs = Array.isArray(app?.developers) ? app.developers.join(", ") : "";
        const pubs = Array.isArray(app?.publishers) ? app.publishers.join(", ") : "";
        const genres = Array.isArray(app?.genres) ? app.genres.map((g) => g.description).join(", ") : "";
        const release = app?.release_date?.date || "";
        const price = app?.is_free
            ? "Бесплатно"
            : app?.price_overview?.final_formatted || "";
        const desc = decodeHtmlEntities(app?.short_description || "");
        const snippet = [
            desc,
            devs ? `Разработчик: ${devs}` : "",
            pubs ? `Издатель: ${pubs}` : "",
            release ? `Дата выхода: ${release}` : "",
            genres ? `Жанры: ${genres}` : "",
            price ? `Цена в Steam (UA): ${price}` : "",
            app?.metacritic?.score ? `Metacritic: ${app.metacritic.score}/100` : ""
        ].filter(Boolean).join(" | ").slice(0, 1200);

        return {
            sources: storeUrl ? [{
                title: `${app?.name || topItem.name} — Steam`,
                domain: "store.steampowered.com",
                url: storeUrl,
                snippet
            }] : [],
            images: imgUrl ? [{
                title: app?.name || topItem.name,
                domain: "shared.fastly.steamstatic.com",
                url: imgUrl,
                ...(storeUrl ? { sourceUrl: storeUrl } : {})
            }] : []
        };
    } catch {
        return { sources: [], images: [] };
    } finally {
        clearTimeout(timer);
    }
}

const SEARCH_STOP_WORDS = new Set([
    "как", "что", "где", "кто", "чем", "или", "для", "про", "при", "без", "над", "под", "об", "по",
    "это", "этот", "эта", "эти", "мой", "моя", "моё", "твой", "наш", "ваш", "все", "всё", "вся",
    "найди", "найти", "поищи", "поиск", "покажи", "дай", "скажи", "расскажи", "объясни", "подробнее",
    "игра", "игре", "игры", "игру", "игрой", "обзор", "гайд",
    "интернет", "интернете", "интернету", "сети", "онлайн", "сайт", "сайтах", "ссылка",
    "ссылки", "источник", "источники", "инфа", "инфу", "информация", "информацию",
    "актуальные", "актуальная", "актуальную", "пожалуйста", "правда", "честно", "сам", "используя",
    "the", "and", "for", "with", "from", "about", "what", "how", "find", "search", "look", "game",
    "info", "information", "overview", "wiki", "links", "sources", "online", "internet", "price", "specs", "цена", "цены"
]);

const GENERIC_PLATFORM_ROOTS = new Set([
    "tiktok.com", "www.tiktok.com", "twitch.tv", "www.twitch.tv", "youtube.com", "www.youtube.com",
    "instagram.com", "www.instagram.com", "facebook.com", "www.facebook.com", "twitter.com", "x.com",
    "google.com", "www.google.com", "support.google.com", "microsoft.com", "www.microsoft.com"
]);

function buildCleanSearchQueries(rawQuery) {
    const cleaned = String(rawQuery || "")
        .replace(/https?:\/\/\S+/gi, " ")
        .replace(/(?:\bпожалуйста\b|\bподскажи\b|\bрасскажи\b|\bобъясни\b|\bпомоги\b|\bсделай\b|\bможешь\b|\bнайди\b|\bнайти\b|\bпоищи\b|\bпоиски\b|\bпоиск\b|в\s+интернете|по\s+интернету|в\s+сети|\bонлайн\b|покажи\s+источники|дай\s+ссылки|дай\s+источники|\bисточники\b|\bссылки\b|\bактуальные\b|\bактуальную\b|\bинформацию\b|\bкакие\s+бывают\b|\bчто\s+такое\b|\bкак\s+выбрать\b)/giu, " ")
        .replace(/[?!.,;:()«»"']+/g, " ")
        .replace(/\s+/g, " ")
        .trim();

    const words = (cleaned || String(rawQuery || "")).split(/\s+/).filter((w) => w.length > 1);
    const compact = words.slice(0, 6).join(" ").slice(0, 110);
    const queries = [compact || String(rawQuery || "").trim().slice(0, 110)];
    const asciiTokens = words.filter((w) => /^[@a-zA-Z0-9.+_-]{2,}$/.test(w));
    if (asciiTokens.length >= 1 && asciiTokens.join(" ") !== compact) {
        queries.push(asciiTokens.slice(0, 5).join(" "));
    }
    return [...new Set(queries)].filter(Boolean);
}

function extractQueryTokens(queries) {
    return [...new Set(
        queries
            .join(" ")
            .toLowerCase()
            .split(/[^\p{L}\p{N}_@-]+/u)
            .map((t) => t.replace(/^@/, ""))
            .filter((t) => t.length >= 3 && !SEARCH_STOP_WORDS.has(t))
    )];
}

function scoreSearchResult(item, tokens) {
    if (!item?.url) return 0;
    try {
        const parsed = new URL(item.url);
        const host = parsed.hostname.toLowerCase();
        const isRootHomepage = parsed.pathname === "/" || parsed.pathname === "";
        if (GENERIC_PLATFORM_ROOTS.has(host) && isRootHomepage && tokens.length >= 2) {
            return 0;
        }
    } catch {
        return 0;
    }
    if (!tokens.length) return 1;
    const hay = `${item.title || ""} ${item.snippet || ""} ${item.url || ""}`.toLowerCase();
    let hits = 0;
    for (const tok of tokens) {
        const stem = tok.length >= 6 ? tok.slice(0, tok.length - 1) : tok;
        if (hay.includes(stem)) hits++;
    }
    const minRequired = tokens.length >= 3 ? 2 : 1;
    return hits >= minRequired ? hits : 0;
}

async function fetchDirectUrlsFromMessage(message) {
    const rawMatches = String(message || "").match(/https?:\/\/[^\s<>)"']+/gi) || [];
    const urls = [...new Set(rawMatches.map((raw) => safeGroundingUrl(raw.replace(/[.,;:!?]+$/, "").replace(/^http:\/\//i, "https://"))).filter(Boolean))].slice(0, 4);
    if (!urls.length) return [];
    const results = [];
    for (const url of urls) {
        try {
            if (!isSafePublicHostname(new URL(url).hostname)) continue;
            const domain = new URL(url).hostname.replace(/^www\./, "");
            results.push({ title: domain, domain, url, snippet: "" });
        } catch {}
    }
    return results;
}

export const FORUM_DIRECTORY = {
    baking: {
        seSite: "cooking",
        pattern: /(?:выпеч|пекар|хлеб|закваск|тест[оае]|булоч|торт|пирог|кондитер|мук[аиу]|дрожж|печ[ьк]|духовк|пицц|рецепт|готов|кулинар|sourdough|bread|baking|pastry|pizza|recipe|cooking)/iu,
        domains: ["hlebopechka.ru", "forum.say7.info", "povarenok.ru", "thefreshloaf.com", "pizzamaking.com", "cooking.stackexchange.com", "chefsteps.com", "edimdoma.ru"]
    },
    coding: {
        seSite: "stackoverflow",
        pattern: /(?:код|программ|скрипт|javascript|typescript|python|node|react|rust|java|c\+\+|sql|docker|linux|ubuntu|git|api|ошибк|баг|сервер|devops|algorith|stack|coding|programming|developer|backend|frontend|ai|llm)/iu,
        domains: ["stackoverflow.com", "habr.com", "cyberforum.ru", "dou.ua", "linux.org.ru", "dev.to", "news.ycombinator.com", "superuser.com", "serverfault.com", "askubuntu.com", "stackexchange.com", "hashnode.com"]
    },
    hardware: {
        seSite: "electronics",
        pattern: /(?:смартфон|телефон|андроид|iphone|прошив|ноутбук|процессор|видеокарт|инвертор|аккумулятор|солнеч|lifepo4|электрон|пайк|схем|роутер|пк|желез|компьют|deye|victron|xiaomi|4pda|cpu|gpu|pc|solar|inverter|battery)/iu,
        domains: ["4pda.to", "forum.ixbt.com", "overclockers.ru", "overclockers.ua", "radiokot.ru", "diysolarforum.com", "eevblog.com", "tomshardware.com", "linustechtips.com", "xdaforums.com"]
    },
    gaming: {
        seSite: "gaming",
        pattern: /(?:игр[аеуы]?|гейм|steam|dbd|дбд|cs2|dota|gta|minecraft|ведьмак|rpg|билд|перк|патч|босс|прохожден|мод|консол|playstation|ps5|xbox|nintendo|game|gaming|build|mods)/iu,
        domains: ["steamcommunity.com", "reddit.com", "playground.ru", "dtf.ru", "nexusmods.com", "boardgamegeek.com", "resetera.com", "forums.pcgamer.com", "gamefaqs.gamespot.com"]
    },
    auto: {
        seSite: "mechanics",
        pattern: /(?:машин|автомобил|двигател|масл[оа]|акпп|подвеск|шины|диски|ремонт\s+авто|то\s|мото|байк|car|engine|automotive|motorcycle)/iu,
        domains: ["drive2.ru", "drom.ru", "oil-club.ru", "autoua.net", "bimmerpost.com", "club-lexus.ru"]
    },
    home: {
        seSite: "diy",
        pattern: /(?:стройк|ремонт\s+квартир|дом[ае]?|дач|огород|сад|отоплен|котел|электрик|сантехник|растен|цвет|питомц|собак|кошк|diy|garden|house)/iu,
        domains: ["forumhouse.ru", "stroimdom.com.ua", "mastergrad.com", "dachnii.ru", "pesiq.ru", "mauforum.ru"]
    },
    travel: {
        seSite: "travel",
        pattern: /(?:путешеств|виза|отел|авиабилет|перелет|курорт|маршрут|туризм|поход|велосипед|вело|travel|flight|visa|hotel|cycling)/iu,
        domains: ["forum.awd.ru", "tripadvisor.com", "velomania.ru", "risk.ru"]
    },
    media: {
        seSite: "photo",
        pattern: /(?:фильм|кино|сериал|музык|звук|синтез|сведен|камер|объектив|фотоаппарат|рисун|дизайн|3d|blender|shader|cinema|music|audio|photo|design)/iu,
        domains: ["kino-teatr.ru", "rmmedia.ru", "demiart.ru", "render.ru", "dpreview.com", "blenderartists.org", "head-fi.org"]
    },
    general: {
        seSite: "superuser",
        pattern: /.*/iu,
        domains: ["reddit.com", "quora.com", "pikabu.ru", "habr.com", "otvet.mail.ru", "answers.microsoft.com", "discussions.apple.com"]
    }
};

export const FORUM_DOMAINS = [...new Set(Object.values(FORUM_DIRECTORY).flatMap((entry) => entry.domains))];
const FORUM_DOMAIN_SET = new Set(FORUM_DOMAINS);

export function isForumDomain(domainOrUrl) {
    try {
        const host = domainOrUrl.includes("://")
            ? new URL(domainOrUrl).hostname.replace(/^www\./, "").toLowerCase()
            : String(domainOrUrl || "").replace(/^www\./, "").toLowerCase();
        return FORUM_DOMAINS.some((d) => host === d || host.endsWith(`.${d}`));
    } catch {
        return false;
    }
}

export function detectForumCategory(message) {
    const clean = String(message || "");
    for (const [category, entry] of Object.entries(FORUM_DIRECTORY)) {
        if (category === "general") continue;
        if (entry.pattern.test(clean)) {
            return { category, ...entry };
        }
    }
    return { category: "general", ...FORUM_DIRECTORY.general };
}

async function searchStackExchange(query, site = "stackoverflow", limit = 4) {
    const clean = String(query || "").trim().slice(0, 120);
    if (!clean) return [];
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2800);
    try {
        const url = `https://api.stackexchange.com/2.3/search/advanced?order=desc&sort=relevance&q=${encodeURIComponent(clean)}&site=${encodeURIComponent(site)}&pagesize=${limit}&filter=withbody`;
        const resp = await fetch(url, {
            signal: controller.signal,
            headers: { "User-Agent": "FormaStudio/1.0" }
        });
        if (!resp.ok) return [];
        const data = await resp.json().catch(() => null);
        return (data?.items || []).slice(0, limit).map((q) => {
            const link = safeGroundingUrl(q.link);
            if (!link) return null;
            const domain = new URL(link).hostname.replace(/^www\./, "");
            const tags = Array.isArray(q.tags) ? q.tags.slice(0, 4).join(", ") : "";
            const bodyExcerpt = decodeHtmlEntities(q.body || "").slice(0, 450);
            return {
                title: decodeHtmlEntities(q.title || domain).slice(0, 180),
                domain,
                url: link,
                sourceType: "forum",
                snippet: `[Форум ${domain} · ★ ${q.score || 0}, ответов: ${q.answer_count || 0}${tags ? ` · теги: ${tags}` : ""}] ${bodyExcerpt}`.slice(0, 520)
            };
        }).filter(Boolean);
    } catch {
        return [];
    } finally {
        clearTimeout(timer);
    }
}

async function searchHackerNews(query, limit = 4) {
    const clean = String(query || "").trim().slice(0, 120);
    if (!clean) return [];
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2500);
    try {
        const resp = await fetch(`https://hn.algolia.com/api/v1/search?query=${encodeURIComponent(clean)}&tags=story&hitsPerPage=${limit}`, {
            signal: controller.signal,
            headers: { "User-Agent": "FormaStudio/1.0" }
        });
        if (!resp.ok) return [];
        const data = await resp.json().catch(() => null);
        return (data?.hits || []).slice(0, limit).map((hit) => {
            const hnUrl = safeGroundingUrl(`https://news.ycombinator.com/item?id=${hit.objectID}`);
            const targetUrl = safeGroundingUrl(hit.url) || hnUrl;
            if (!targetUrl) return null;
            const domain = new URL(targetUrl).hostname.replace(/^www\./, "");
            const excerpt = decodeHtmlEntities(hit.story_text || "").slice(0, 320);
            return {
                title: String(hit.title || domain).slice(0, 180),
                domain,
                url: targetUrl,
                sourceType: "forum",
                snippet: `[Hacker News · ${hit.points || 0} очков, комм.: ${hit.num_comments || 0}] ${excerpt || `Обсуждение: ${hnUrl}`}`.slice(0, 460)
            };
        }).filter(Boolean);
    } catch {
        return [];
    } finally {
        clearTimeout(timer);
    }
}

async function searchGitHubRepos(query, limit = 3) {
    const clean = String(query || "").trim().slice(0, 120);
    if (!clean) return [];
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2500);
    try {
        const resp = await fetch(`https://api.github.com/search/repositories?q=${encodeURIComponent(clean)}&per_page=${limit}`, {
            signal: controller.signal,
            headers: { "User-Agent": "FormaStudio/1.0", "Accept": "application/vnd.github+json" }
        });
        if (!resp.ok) return [];
        const data = await resp.json().catch(() => null);
        return (data?.items || []).slice(0, limit).map((repo) => ({
            title: String(repo.full_name || repo.name).slice(0, 180),
            domain: "github.com",
            url: safeGroundingUrl(repo.html_url),
            snippet: `${repo.description || ""} (★ ${repo.stargazers_count || 0}, ${repo.language || "code"})`.trim().slice(0, 400)
        })).filter((r) => r.url);
    } catch {
        return [];
    } finally {
        clearTimeout(timer);
    }
}

export async function performLiveWebSearch(query, { shoppingSearch = false, visualSearch = false, searchQueries = [] } = {}) {
    const clean = String(query || "").trim();
    if (!clean) return { sources: [], images: [], contextText: "" };

    const directUrls = await fetchDirectUrlsFromMessage(clean);
    const queries = Array.isArray(searchQueries) && searchQueries.length
        ? searchQueries.map((q) => String(q || "").trim().slice(0, 120)).filter(Boolean).slice(0, 3)
        : buildCleanSearchQueries(clean);
    const tokens = extractQueryTokens(queries.length ? queries : [clean]);
    const primary = queries[0] || clean;
    const secondary = queries[1] || "";
    const isGitHubQuery = /\b(?:github|repo|репозитор|библиотек|sdk|npm|open\s*source)\b/iu.test(clean);
    const isGameQuery = /\b(?:игр[аеуы]?|steam|стик|патч|перк|глав|dlc|dbd|дбд|cs2|dota|gta|minecraft|game)\b/iu.test(clean);

    const forumProfile = detectForumCategory(clean);
    const wantsForumOpinions = /(?:форум|отзыв|опыт|мнен|совет|обсужден|как\s+лучше|стоит\s+ли|проблем|ошибк|рецепт)/iu.test(clean);
    const seQuery = secondary && /[a-z]/i.test(secondary) ? secondary : primary;

    // Query general Bing, Wikipedia, StackExchange, Hacker News & Steam in parallel; then targeted forum Bing sequentially to avoid parallel RSS throttling
    const [bingPrimary, wikiResults, seResults, hnResults, ghResults, steamResults] = await Promise.all([
        searchBingRss(primary, shoppingSearch ? 10 : 8),
        searchWikipediaSnippets(primary, 3),
        searchStackExchange(seQuery, forumProfile.seSite, 5),
        ["coding", "hardware"].includes(forumProfile.category) ? searchHackerNews(seQuery, 4) : Promise.resolve([]),
        isGitHubQuery ? searchGitHubRepos(primary, 3) : Promise.resolve([]),
        isGameQuery ? searchSteamGame(primary) : Promise.resolve({ sources: [], images: [] })
    ]);

    const forumBaseQuery = seQuery && seQuery !== primary && /[a-z]/i.test(seQuery) && forumProfile.domains.some((d) => !d.endsWith(".ru") && !d.endsWith(".ua"))
        ? `${primary} форум`
        : `${primary} форум`;
    const topForumSites = forumProfile.domains.slice(0, 4).map((d) => `site:${d}`).join(" OR ");
    let bingForums = await searchBingRss(`${primary} ${topForumSites}`.slice(0, 200), 8);
    if (bingForums.length < 2) {
        bingForums = await searchBingRss(secondary && /[a-z]/i.test(secondary) ? `${secondary} forum` : forumBaseQuery, 8);
    }

    let bingSecondary = [];
    const primaryBingHits = [...bingPrimary, ...bingForums].filter((item) => scoreSearchResult(item, tokens) > 0);
    if (primaryBingHits.length < 2 && secondary && secondary !== primary) {
        bingSecondary = await searchBingRss(secondary, 8);
    }

    const scored = [];
    const seen = new Set();
    for (const item of [...directUrls, ...steamResults.sources]) {
        if (!item?.url || seen.has(item.url)) continue;
        seen.add(item.url);
        scored.push({ item, score: 99 });
    }
    for (const item of [...bingForums, ...seResults, ...hnResults, ...bingPrimary, ...bingSecondary, ...wikiResults.sources, ...ghResults]) {
        if (!item?.url || seen.has(item.url)) continue;
        let score = scoreSearchResult(item, tokens);
        if (score <= 0) continue;
        const isForum = item.sourceType === "forum" || isForumDomain(item.url);
        if (isForum) {
            item.sourceType = "forum";
            score += wantsForumOpinions ? 4 : 2;
        }
        seen.add(item.url);
        scored.push({ item, score });
    }
    scored.sort((a, b) => b.score - a.score);
    const mergedSources = scored.map((entry) => entry.item);

    const result = {
        sources: mergedSources.slice(0, 8),
        images: [...steamResults.images, ...wikiResults.images].slice(0, 12)
    };

    if (result.sources.length) {
        await enrichGroundingWithPagePreviews(result, 8);
    }

    const lines = result.sources.map((s, idx) => {
        const details = s.pageExcerpt || s.snippet || "";
        const kindTag = s.sourceType === "forum" ? " [ФОРУМ]" : "";
        return `[${idx + 1}] ${s.title} (${s.domain})${kindTag}\nURL: ${s.url}${details ? `\nСодержимое: ${details}` : ""}`;
    });
    const imageLines = result.images.slice(0, 5).map((img, idx) =>
        `[IMG ${idx + 1}] ${img.title}: ${img.url}${img.sourceUrl ? ` (страница: ${img.sourceUrl})` : ""}`
    );

    const contextText = lines.length
        ? `РЕЗУЛЬТАТЫ ЖИВОГО ПОИСКА В ИНТЕРНЕТЕ (получены прямо сейчас из сети для этого запроса):\n\n${lines.join("\n\n")}${imageLines.length ? `\n\nНАЙДЕННЫЕ ИЗОБРАЖЕНИЯ:\n${imageLines.join("\n")}` : ""}`
        : `РЕЗУЛЬТАТЫ ЖИВОГО ПОИСКА В ИНТЕРНЕТЕ: По этому запросу релевантные открытые страницы не найдены (поиск вернул 0 точных совпадений). Не выдумывай факты, цены, характеристики или содержимое конкретных профилей/сайтов — честно сообщи пользователю, что открытый поиск не смог получить точные данные по этому запросу.`;

    return { ...result, contextText };
}

async function fetchGitHubPageContext(url, signal) {
    try {
        const parsed = new URL(url);
        if (parsed.hostname.replace(/^www\./, "") !== "github.com") return null;
        const blobMatch = /^\/([a-z0-9_.-]+)\/([a-z0-9_.-]+)\/blob\/([^/]+)\/(.+)$/i.exec(parsed.pathname);
        if (blobMatch) {
            const rawUrl = `https://raw.githubusercontent.com/${blobMatch[1]}/${blobMatch[2]}/${blobMatch[3]}/${blobMatch[4]}`;
            const rawResp = await fetch(rawUrl, { signal, headers: { "User-Agent": "FormaStudio/1.0" } });
            if (!rawResp.ok) return null;
            const text = (await rawResp.text()).slice(0, 5500);
            return {
                title: `${blobMatch[1]}/${blobMatch[2]}: ${blobMatch[4]}`,
                excerpt: `Файл ${blobMatch[4]} из репозитория ${blobMatch[1]}/${blobMatch[2]}:\n${text}`
            };
        }
        const repoMatch = /^\/([a-z0-9_.-]+)\/([a-z0-9_.-]+)(?:\/(?:tree\/[^/]+\/?|releases.*|issues.*|pulls.*)?)?$/i.exec(parsed.pathname);
        if (!repoMatch) return null;
        const [, owner, repo] = repoMatch;
        const headers = { "User-Agent": "FormaStudio/1.0", Accept: "application/vnd.github+json" };
        const [repoResp, langsResp, contentsResp, readmeResp] = await Promise.all([
            fetch(`https://api.github.com/repos/${owner}/${repo}`, { signal, headers }).catch(() => null),
            fetch(`https://api.github.com/repos/${owner}/${repo}/languages`, { signal, headers }).catch(() => null),
            fetch(`https://api.github.com/repos/${owner}/${repo}/contents`, { signal, headers }).catch(() => null),
            fetch(`https://raw.githubusercontent.com/${owner}/${repo}/HEAD/README.md`, { signal, headers: { "User-Agent": "FormaStudio/1.0" } }).catch(() => null)
        ]);
        const info = repoResp?.ok ? await repoResp.json().catch(() => null) : null;
        const langs = langsResp?.ok ? await langsResp.json().catch(() => null) : null;
        const contents = contentsResp?.ok ? await contentsResp.json().catch(() => null) : null;
        const readme = readmeResp?.ok ? (await readmeResp.text().catch(() => "")).slice(0, 3200) : "";
        if (!info && !readme) return null;

        const langSummary = langs && typeof langs === "object"
            ? Object.entries(langs).slice(0, 8).map(([k, v]) => `${k} (${Math.round(v / 1024)} KB)`).join(", ")
            : "";
        const filesSummary = Array.isArray(contents)
            ? contents.slice(0, 25).map((item) => `${item.type === "dir" ? "[dir]" : "[file]"} ${item.name}`).join(", ")
            : "";
        const parts = [
            info?.full_name ? `GitHub-репозиторий: ${info.full_name}` : "",
            info?.description ? `Описание: ${info.description}` : "",
            info?.language ? `Основной язык: ${info.language}` : "",
            langSummary ? `Языки в коде: ${langSummary}` : "",
            typeof info?.stargazers_count === "number" ? `Звёзды: ${info.stargazers_count}, форки: ${info.forks_count ?? 0}` : "",
            info?.license?.name ? `Лицензия: ${info.license.name}` : "",
            filesSummary ? `Файлы в корне: ${filesSummary}` : "",
            readme ? `README.md:\n${readme}` : ""
        ].filter(Boolean);
        return {
            title: info?.full_name || `${owner}/${repo}`,
            excerpt: parts.join("\n").slice(0, 5800)
        };
    } catch {
        return null;
    }
}

function extractStructuredJsonLd(html) {
    const blocks = [...String(html || "").matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
    const notes = [];
    for (const match of blocks.slice(0, 4)) {
        try {
            const raw = match[1].trim();
            if (!raw || raw.length > 25_000) continue;
            const parsed = JSON.parse(raw);
            const items = Array.isArray(parsed) ? parsed : [parsed];
            for (const item of items) {
                if (!item || typeof item !== "object") continue;
                const name = item.headline || item.name;
                const price = item.offers?.price ?? item.offers?.[0]?.price;
                const currency = item.offers?.priceCurrency ?? item.offers?.[0]?.priceCurrency;
                const date = item.datePublished || item.dateModified;
                const summary = [
                    name ? String(name) : "",
                    price != null ? `Цена: ${price} ${currency || ""}`.trim() : "",
                    date ? `Дата: ${date}` : ""
                ].filter(Boolean).join(" | ");
                if (summary) notes.push(summary);
            }
        } catch {}
    }
    return notes.join("; ").slice(0, 600);
}

async function fetchJinaReaderText(url, signal) {
    try {
        const resp = await fetch(`https://r.jina.ai/${url}`, {
            signal,
            headers: {
                "User-Agent": "FormaStudio/1.0",
                Accept: "text/plain",
                "X-Return-Format": "markdown"
            }
        });
        if (!resp.ok) return "";
        return (await resp.text()).replace(/\n{3,}/g, "\n\n").trim().slice(0, 5500);
    } catch {
        return "";
    }
}

export async function enrichGroundingWithPagePreviews(groundedResults, limit = 8) {
    if (!groundedResults?.sources?.length) return;
    if (!Array.isArray(groundedResults.images)) groundedResults.images = [];

    for (const source of groundedResults.sources) {
        if (!source?.url) continue;
        if (!source.imageUrl) {
            const matched = groundedResults.images.find((img) => img?.sourceUrl === source.url);
            if (matched?.url) source.imageUrl = matched.url;
        }
        if (!source.imageUrl) {
            try {
                const parsed = new URL(source.url);
                const ghMatch = /^\/([a-z0-9_.-]+)\/([a-z0-9_.-]+)(?:\/|$)/i.exec(parsed.pathname);
                if (parsed.hostname.replace(/^www\./, "") === "github.com" && ghMatch) {
                    source.imageUrl = `https://opengraph.githubassets.com/1/${ghMatch[1]}/${ghMatch[2]}`;
                }
            } catch {}
        }
    }

    const targets = groundedResults.sources
        .filter((s) => {
            try {
                return isSafePublicHostname(new URL(s.url).hostname);
            } catch {
                return false;
            }
        })
        .slice(0, limit);

    await Promise.allSettled(targets.map(async (source) => {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 5500);
        try {
            const ghData = await fetchGitHubPageContext(source.url, controller.signal);
            if (ghData) {
                if (ghData.title) source.title = ghData.title.slice(0, 180);
                if (ghData.excerpt) source.pageExcerpt = ghData.excerpt;
                return;
            }

            const wikiMatch = /^https:\/\/([a-z-]+)\.wikipedia\.org\/wiki\/([^?#]+)/i.exec(source.url);
            if (wikiMatch && (!source.imageUrl || !source.pageExcerpt)) {
                try {
                    const summaryResp = await fetch(`https://${wikiMatch[1]}.wikipedia.org/api/rest_v1/page/summary/${wikiMatch[2]}`, {
                        signal: controller.signal,
                        headers: { "User-Agent": "FormaStudio/1.0" }
                    });
                    if (summaryResp.ok) {
                        const summary = await summaryResp.json().catch(() => null);
                        const wikiImg = safeGroundingUrl(summary?.originalimage?.source || summary?.thumbnail?.source || "");
                        if (wikiImg && !/\.svg$/i.test(wikiImg) && !source.imageUrl) {
                            source.imageUrl = wikiImg;
                        }
                        if (summary?.extract && !source.pageExcerpt) {
                            source.pageExcerpt = String(summary.extract).slice(0, 2400);
                        }
                    }
                } catch {}
            }

            let extractedText = "";
            try {
                const resp = await fetch(source.url, {
                    signal: controller.signal,
                    headers: {
                        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
                        "Accept-Language": "ru-RU,ru;q=0.9,uk;q=0.8,en;q=0.7"
                    },
                    redirect: "follow"
                });
                if (resp.ok && isSafePublicHostname(new URL(resp.url).hostname)) {
                    const ctype = (resp.headers.get("content-type") || "").toLowerCase();
                    if (ctype.includes("text/html")) {
                        const html = (await resp.text()).slice(0, 280_000);
                        const pageTitle = decodeHtmlEntities(/<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1] || "").replace(/\s+/g, " ").trim();
                        if (pageTitle && (!source.title || source.title === source.domain)) {
                            source.title = pageTitle.slice(0, 180);
                        }
                        const resolvedImg = source.imageUrl || extractBestPageImage(html, resp.url);
                        if (resolvedImg) {
                            source.imageUrl = resolvedImg;
                            if (groundedResults.images.length < 12 && !groundedResults.images.some((img) => img.url === resolvedImg)) {
                                groundedResults.images.push({
                                    title: source.title,
                                    domain: source.domain,
                                    url: resolvedImg,
                                    sourceUrl: source.url
                                });
                            }
                        }
                        const metaDesc = extractMetaContent(html, ["description", "og:description"]);
                        const structured = extractStructuredJsonLd(html);
                        const visibleText = html
                            .replace(/<(script|style|noscript|svg|header|footer|nav)\b[\s\S]*?<\/\1>/gi, " ")
                            .replace(/<[^>]+>/g, " ")
                            .replace(/&nbsp;/gi, " ")
                            .replace(/&amp;/gi, "&")
                            .replace(/&quot;/gi, '"')
                            .replace(/\s+/g, " ")
                            .trim()
                            .slice(0, 4200);
                        extractedText = [metaDesc, structured, visibleText].filter(Boolean).join(" — ").slice(0, 5000);
                    } else if (ctype.includes("application/json") || ctype.includes("text/plain")) {
                        extractedText = (await resp.text()).slice(0, 5000);
                    }
                }
            } catch {}

            if (!extractedText || extractedText.length < 250) {
                const jinaText = await fetchJinaReaderText(source.url, controller.signal);
                if (jinaText.length > extractedText.length) extractedText = jinaText;
            }
            if (extractedText && extractedText.length > (source.snippet || "").length) {
                source.pageExcerpt = extractedText;
            }
        } catch {
            // Ignore unreachable or slow pages gracefully
        } finally {
            clearTimeout(timer);
        }
    }));

    for (const source of groundedResults.sources) {
        if (source.imageUrl) {
            if (!groundedResults.images.some((img) => img.url === source.imageUrl)) {
                groundedResults.images.push({
                    title: source.title,
                    domain: source.domain,
                    url: source.imageUrl,
                    sourceUrl: source.url
                });
            }
            continue;
        }
        try {
            const host = new URL(source.url).hostname.replace(/^www\./, "");
            const domainImg = groundedResults.images.find((img) => {
                try {
                    const h = new URL(img.sourceUrl || img.url).hostname.replace(/^www\./, "");
                    return h === host;
                } catch {
                    return false;
                }
            });
            if (domainImg?.url) {
                source.imageUrl = domainImg.url;
            } else if (host) {
                source.iconUrl = `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=128`;
            }
        } catch {}
    }
}

export async function searchWikimediaImage(query) {
    const clean = String(query || "").trim().slice(0, 120);
    if (!clean) return null;
    const endpoints = [
        `https://ru.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(clean)}&gsrlimit=3&prop=pageimages&piprop=original|thumbnail&pithumbsize=960&format=json&origin=*`,
        `https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(clean)}&gsrlimit=3&prop=pageimages&piprop=original|thumbnail&pithumbsize=960&format=json&origin=*`,
        `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrsearch=${encodeURIComponent(clean)}&gsrlimit=3&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=960&format=json&origin=*`
    ];
    for (const url of endpoints) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 2800);
        try {
            const resp = await fetch(url, { signal: controller.signal });
            if (!resp.ok) continue;
            const data = await resp.json().catch(() => null);
            const pages = Object.values(data?.query?.pages || {});
            for (const page of pages) {
                const candidateUrl = safeGroundingUrl(
                    page?.thumbnail?.source ||
                    page?.original?.source ||
                    page?.imageinfo?.[0]?.thumburl ||
                    page?.imageinfo?.[0]?.url ||
                    ""
                );
                if (candidateUrl && !/\.svg$/i.test(candidateUrl)) {
                    return {
                        url: candidateUrl,
                        title: String(page.title || clean).slice(0, 180),
                        domain: new URL(candidateUrl).hostname.replace(/^www\./, ""),
                        sourceUrl: safeGroundingUrl(`https://${new URL(url).hostname}/wiki/${encodeURIComponent(String(page.title || "").replace(/ /g, "_"))}`) || candidateUrl
                    };
                }
            }
        } catch {
            // Continue to next endpoint
        } finally {
            clearTimeout(timer);
        }
    }
    return null;
}

export async function resolveInlineImages(text, groundedResults) {
    if (typeof text !== "string" || !text.includes("![")) return text;
    const matches = [...text.matchAll(/!\[([^\]]*)\]\((forma-img:([^)]+))\)/gi)];
    if (!matches.length) return text;

    let updated = text;
    let groundedIndex = 0;
    const replacements = await Promise.all(matches.slice(0, 4).map(async (m) => {
        const fullMatch = m[0];
        const alt = m[1].trim();
        const query = m[3].trim();
        let resolved = null;

        if (groundedResults?.images?.length && groundedIndex < groundedResults.images.length) {
            resolved = groundedResults.images[groundedIndex++];
        }
        if (!resolved) {
            resolved = await searchWikimediaImage(query || alt);
            if (resolved && groundedResults?.images && !groundedResults.images.some((i) => i.url === resolved.url)) {
                groundedResults.images.push(resolved);
            }
        }
        return {
            fullMatch,
            replacement: resolved?.url ? `![${alt || resolved.title}](${resolved.url})` : ""
        };
    }));

    for (const item of replacements) {
        updated = updated.replace(item.fullMatch, item.replacement);
    }
    return updated.replace(/\n{3,}/g, "\n\n").trim();
}

export function userFacingGeminiError(error, model) {
    const rawMessage = typeof error?.message === "string" ? error.message : "";
    let responseBody = null;
    try {
        responseBody = JSON.parse(rawMessage);
    } catch {
        responseBody = null;
    }

    let nestedError = responseBody?.error;
    if (typeof nestedError?.message === "string") {
        try {
            nestedError = JSON.parse(nestedError.message).error || nestedError;
        } catch {
            // Keep the structured error returned by the SDK.
        }
    }
    const statusCode = Number(error?.statusCode || error?.code || responseBody?.code || nestedError?.code);
    const status = String(nestedError?.status || responseBody?.status || "");
    if (statusCode === 429 || status === "RESOURCE_EXHAUSTED") {
        return "Поиск не запущен: Google Gemini API отклонил запрос с 429 (RESOURCE_EXHAUSTED). Проверь квоты, Usage и billing именно в Google AI Studio проекта API: https://ai.dev/rate-limit. Пока это ограничение активно, повторные запросы и смена модели его не обходят.";
    }
    if (statusCode === 401 || status === 403) {
        return "Gemini API отклонил доступ. Проверь API-ключ и настройки доступа в Google AI Studio.";
    }
    if (statusCode === 404) {
        return `Модель «${model}» не найдена или недоступна для этого API-ключа. Выберите доступную модель в настройках: Настройки → Модель и поиск.`;
    }
    return "Gemini не ответил. Проверь API-ключ, модель и лимит запросов.";
}

export function extractMarketOffers(text, grounding) {
    const match = /```offers\s*([\s\S]*?)```/i.exec(text);
    if (!match) return { text, offers: [], invalid: false };
    const cleanText = `${text.slice(0, match.index)}${text.slice(match.index + match[0].length)}`.trim();
    try {
        const parsed = JSON.parse(match[1]);
        if (!Array.isArray(parsed)) return { text: cleanText, offers: [], invalid: true };
        const sourceUrls = new Set(grounding.sources.map((source) => source.url));
        const imageUrls = new Set(grounding.images.map((image) => image.url));
        const offers = parsed.slice(0, 8).flatMap((offer) => {
            if (!offer || typeof offer !== "object") return [];
            const url = safeGroundingUrl(offer.url);
            if (!url || !sourceUrls.has(url)) return [];
            const imageUrl = safeGroundingUrl(offer.imageUrl);
            return [{
                title: String(offer.title || "").trim().slice(0, 180) || "Предложение",
                price: String(offer.price || "").trim().slice(0, 80) || "Цена не указана",
                description: String(offer.description || "").trim().slice(0, 360),
                location: String(offer.location || "").trim().slice(0, 100),
                url,
                ...(imageUrl && imageUrls.has(imageUrl) ? { imageUrl } : {})
            }];
        });
        return { text: cleanText, offers, invalid: offers.length < Math.min(parsed.length, 8) };
    } catch {
        return { text: cleanText, offers: [], invalid: true };
    }
}

const WEATHER_CODE_LABELS = {
    0: "Ясно",
    1: "Преимущественно ясно",
    2: "Переменная облачность",
    3: "Пасмурно",
    45: "Туман",
    48: "Изморозь",
    51: "Лёгкая морось",
    53: "Морось",
    55: "Сильная морось",
    61: "Небольшой дождь",
    63: "Дождь",
    65: "Сильный дождь",
    71: "Небольшой снег",
    73: "Снег",
    75: "Сильный снег",
    77: "Снежная крупа",
    80: "Ливень",
    81: "Сильный ливень",
    82: "Очень сильный ливень",
    85: "Снегопад",
    86: "Сильный снегопад",
    95: "Гроза",
    96: "Гроза с градом",
    99: "Сильная гроза с градом"
};

function normalizeWeatherCity(rawCity) {
    const c = String(rawCity || "")
        .replace(/\b(?:сегодня|завтра|сейчас|на|неделю|ли|идёт|идет|today|tomorrow|now)\b/giu, "")
        .replace(/[?!.,]+/g, "")
        .trim();
    if (!c) return "Kyiv";
    const lower = c.toLowerCase();
    const aliases = {
        "украине": "Kyiv",
        "україні": "Kyiv",
        "ukraine": "Kyiv",
        "киеве": "Киев",
        "києві": "Київ",
        "харкові": "Харків",
        "харькове": "Харьков",
        "одессе": "Одесса",
        "одесі": "Одеса",
        "днепре": "Днепр",
        "дніпрі": "Дніпро",
        "львове": "Львов",
        "львові": "Львів",
        "запорожье": "Запорожье",
        "запоріжжі": "Запоріжжя",
        "николаеве": "Николаев",
        "полтаве": "Полтава",
        "виннице": "Винница",
        "херсоне": "Херсон",
        "чернигове": "Чернигов",
        "черкассах": "Черкассы",
        "житомире": "Житомир",
        "сумах": "Сумы",
        "ровно": "Ровно",
        "тернополе": "Тернополь",
        "ивано-франковске": "Ивано-Франковск",
        "ужгороде": "Ужгород"
    };
    return aliases[lower] || c;
}

export async function fetchLiveWeather(message) {
    const text = String(message || "").trim();
    if (!/(?:погод[аыеу]|температур[аеу]|прогноз|дожд[ья]|снег\p{L}*|сніг\p{L}*|осадк\p{L}*|ветер|вітер|weather|forecast|temperature|snow|rain)/iu.test(text)) {
        return null;
    }
    const cityMatch =
        text.match(/(?:погод[аыеу]?\s+(?:в|во|на|для)?\s*|weather\s+(?:in|at|for)?\s*|прогноз\s+(?:в|по|для)?\s*)([A-Za-zА-Яа-яЁёІіЇїЄєҐґ\- ]{2,40})/iu) ||
        text.match(/(?:^|\s)(?:в|во|у|in|at|for)\s+([A-Za-zА-Яа-яЁёІіЇїЄєҐґ\- ]{2,40})/iu);
    const city = normalizeWeatherCity(cityMatch?.[1] || "Kyiv");
    try {
        const geoRes = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=ru&format=json`, {
            signal: AbortSignal.timeout(4500)
        });
        if (!geoRes.ok) return null;
        const geo = await geoRes.json();
        const place = geo?.results?.[0];
        if (!place) return null;
        const wxRes = await fetch(
            `https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}&current=temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,rain,snowfall,wind_speed_10m,weather_code&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,snowfall_sum&timezone=auto&forecast_days=3`,
            { signal: AbortSignal.timeout(4500) }
        );
        if (!wxRes.ok) return null;
        const wx = await wxRes.json();
        const cur = wx.current || {};
        const daily = wx.daily || {};
        const cond = WEATHER_CODE_LABELS[cur.weather_code] || `код ${cur.weather_code}`;
        const precipNote = (cur.snowfall > 0 || cur.rain > 0 || cur.precipitation > 0)
            ? `снег: ${cur.snowfall ?? 0} см/ч, дождь: ${cur.rain ?? 0} мм, всего осадков: ${cur.precipitation ?? 0} мм`
            : "осадков сейчас по данным станции: 0 мм";
        const forecastLines = Array.isArray(daily.time)
            ? daily.time.map((d, i) => `${d}: мин ${daily.temperature_2m_min?.[i]}°C, макс ${daily.temperature_2m_max?.[i]}°C, вероятность осадков ${daily.precipitation_probability_max?.[i] ?? 0}%, снег ${daily.snowfall_sum?.[i] ?? 0} см`).join("; ")
            : "";
        return {
            summary: `ЖИВЫЕ ДАННЫЕ ПОГОДЫ (Open-Meteo для ${place.name}, ${place.country || ""}): сейчас ${cur.temperature_2m}°C (ощущается как ${cur.apparent_temperature}°C), ${cond}, ${precipNote}, влажность ${cur.relative_humidity_2m}%, ветер ${cur.wind_speed_10m} км/ч, локальное время: ${cur.time} (${wx.timezone || ""}). Прогноз: ${forecastLines}.`,
            source: {
                title: `Open-Meteo: ${place.name}`,
                url: "https://open-meteo.com/"
            }
        };
    } catch {
        return null;
    }
}
