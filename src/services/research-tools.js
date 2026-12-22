import vm from "node:vm";
import { Type } from "@google/genai";
import { verifyClaim } from "./citation-engine.js";
import { scoreImageRelevance, searchImagesUniversal, searchSteamAssets } from "./image-search-engine.js";
import { safePublicUrl } from "./security-guard.js";
import {
    fetchSteamLiveCharts,
    getSharedBrowserEngine,
    runUniversalSearchPass,
    searchBingRss,
    searchGitHubRepos,
    searchGoogleNewsRss
} from "../utils/web-search.js";

export const RESEARCH_FUNCTION_DECLARATIONS = [
    {
        name: "web_search",
        description: "Выполнить живой поиск в общедоступном интернете по любому вопросу, сайту, теме, продукту, событию или документу.",
        parameters: {
            type: Type.OBJECT,
            properties: {
                query: { type: Type.STRING, description: "Поисковый запрос (2-10 слов, без лишних вводных слов)" },
                limit: { type: Type.INTEGER, description: "Максимум результатов (от 1 до 12)" },
                language: { type: Type.STRING, description: "Предпочтительный язык поиска: ru, en, uk или auto" }
            },
            required: ["query"]
        }
    },
    {
        name: "open_url",
        description: "Открыть публичную веб-страницу или PDF-документ (с обработкой JS при необходимости) и извлечь заголовок, метаданные и текст.",
        parameters: {
            type: Type.OBJECT,
            properties: {
                url: { type: Type.STRING, description: "Полный HTTPS/HTTP URL публичной страницы" },
                forceRender: { type: Type.BOOLEAN, description: "Принудительно отрендерить JavaScript через headless браузер" }
            },
            required: ["url"]
        }
    },
    {
        name: "read_page",
        description: "Прочитать релевантные фрагменты, таблицы и даты с публичной веб-страницы или PDF под конкретный вопрос.",
        parameters: {
            type: Type.OBJECT,
            properties: {
                url: { type: Type.STRING, description: "Публичный URL страницы или PDF" },
                query: { type: Type.STRING, description: "Какие факты или фрагменты на странице нужно найти" }
            },
            required: ["url"]
        }
    },
    {
        name: "search_images",
        description: "Найти реальные релевантные изображения (обложки, иконки, баннеры, скриншоты, фото, логотипы) с проверкой первоисточника.",
        parameters: {
            type: Type.OBJECT,
            properties: {
                query: { type: Type.STRING, description: "Точное название объекта, игры, места или товара" },
                category: { type: Type.STRING, description: "Тип: cover, icon, banner, screenshot, logo, photo, illustration или any" },
                limit: { type: Type.INTEGER, description: "Количество изображений (1..8)" }
            },
            required: ["query"]
        }
    },
    {
        name: "search_news",
        description: "Найти свежие новости и текущие события с датами публикации по теме или компании.",
        parameters: {
            type: Type.OBJECT,
            properties: {
                query: { type: Type.STRING, description: "Тема новостей или событие" }
            },
            required: ["query"]
        }
    },
    {
        name: "search_github",
        description: "Найти открытые репозитории, SDK, библиотеки и документацию на GitHub.",
        parameters: {
            type: Type.OBJECT,
            properties: {
                query: { type: Type.STRING, description: "Название библиотеки, технологии или репозитория" }
            },
            required: ["query"]
        }
    },
    {
        name: "search_product",
        description: "Найти характеристики, цены, сравнения, обзоры и предложения товаров или техники.",
        parameters: {
            type: Type.OBJECT,
            properties: {
                query: { type: Type.STRING, description: "Название товара, модели или бренда" }
            },
            required: ["query"]
        }
    },
    {
        name: "search_steam",
        description: "Проверить игру, AppID, текущий онлайн, цену, описание и официальные скриншоты/обложку в Steam, либо живые чарты Steam.",
        parameters: {
            type: Type.OBJECT,
            properties: {
                query: { type: Type.STRING, description: "Точное название игры или 'charts' для топа/новинок Steam" }
            },
            required: ["query"]
        }
    },
    {
        name: "verify_claim",
        description: "Проверить конкретное утверждение, цифру, дату или существование объекта по загруженным и дополнительным источникам (CONFIRMED/UNCONFIRMED/DISPROVEN).",
        parameters: {
            type: Type.OBJECT,
            properties: {
                claim: { type: Type.STRING, description: "Конкретное проверяемое утверждение с ключевыми фактами/цифрами" }
            },
            required: ["claim"]
        }
    },
    {
        name: "deep_research",
        description: "Провести многоэтапное глубокое исследование сложного вопроса с планированием, повторными циклами поиска, чтением страниц и проверкой фактов.",
        parameters: {
            type: Type.OBJECT,
            properties: {
                query: { type: Type.STRING, description: "Исследовательский вопрос или тема" },
                mode: { type: Type.STRING, description: "Глубина: quick, extended или deep" }
            },
            required: ["query"]
        }
    },
    {
        name: "get_page_metadata",
        description: "Получить метаданные публичной страницы: title, author, publishedAt, modifiedAt, canonicalUrl, количество таблиц и ссылок.",
        parameters: {
            type: Type.OBJECT,
            properties: {
                url: { type: Type.STRING, description: "Публичный URL страницы" }
            },
            required: ["url"]
        }
    },
    {
        name: "extract_page_links",
        description: "Извлечь список исходящих и внутренних ссылок со страницы для навигации к первоисточникам.",
        parameters: {
            type: Type.OBJECT,
            properties: {
                url: { type: Type.STRING, description: "Публичный URL страницы" }
            },
            required: ["url"]
        }
    },
    {
        name: "calculate_math",
        description: "Выполнить точные математические, процентные, статистические или финансовые вычисления в изолированной JS Math-песочнице вместо подсчёта в уме. Доступны Math.*, round(n, decimals), sum(arr), avg(arr), min(arr), max(arr), pct(part, total), pctChange(oldVal, newVal).",
        parameters: {
            type: Type.OBJECT,
            properties: {
                expression: { type: Type.STRING, description: "Безопасное математическое JS-выражение, например 'round((42.15 - 38.00) / 38.00 * 100, 2)'" }
            },
            required: ["expression"]
        }
    }
];

const TOOL_NAMES = new Set(RESEARCH_FUNCTION_DECLARATIONS.map((d) => d.name));

export function validateToolCallArgs(name, rawArgs = {}) {
    if (!TOOL_NAMES.has(name)) {
        return { ok: false, error: `Неизвестный инструмент: ${name}` };
    }
    const args = rawArgs && typeof rawArgs === "object" && !Array.isArray(rawArgs) ? rawArgs : {};

    if (["open_url", "read_page", "get_page_metadata", "extract_page_links"].includes(name)) {
        const cleanUrl = safePublicUrl(String(args.url || ""), { allowHttp: true });
        if (!cleanUrl) {
            return { ok: false, error: "Параметр url отсутствует, имеет запрещённый протокол или ведёт на внутренний/приватный адрес." };
        }
        return {
            ok: true,
            args: {
                url: cleanUrl,
                forceRender: args.forceRender === true,
                query: typeof args.query === "string" ? args.query.trim().slice(0, 200) : ""
            }
        };
    }

    if (name === "verify_claim") {
        const claim = typeof args.claim === "string" ? args.claim.trim().slice(0, 400) : "";
        if (claim.length < 4) return { ok: false, error: "Параметр claim слишком короткий." };
        return { ok: true, args: { claim } };
    }

    if (name === "calculate_math") {
        const expression = typeof args.expression === "string" ? args.expression.trim().slice(0, 600) : "";
        if (!expression) return { ok: false, error: "Параметр expression пуст." };
        return { ok: true, args: { expression } };
    }

    const query = typeof args.query === "string" ? args.query.trim().slice(0, 240) : "";
    if (query.length < 2) {
        return { ok: false, error: "Параметр query должен содержать минимум 2 символа." };
    }

    if (name === "search_images") {
        const category = typeof args.category === "string" ? args.category.trim().toLowerCase() : "any";
        const limit = Math.max(1, Math.min(8, Number(args.limit) || 4));
        return { ok: true, args: { query, category, limit } };
    }

    if (name === "deep_research") {
        const mode = ["quick", "extended", "deep"].includes(args.mode) ? args.mode : "extended";
        return { ok: true, args: { query, mode } };
    }

    const limit = Math.max(1, Math.min(12, Number(args.limit) || 6));
    const language = typeof args.language === "string" ? args.language.trim().slice(0, 8) : "auto";
    return { ok: true, args: { query, limit, language } };
}

export function createResearchToolExecutor({
    browserEngine = getSharedBrowserEngine(),
    registry = null,
    deepResearchRunner = null,
    onProgress = null
} = {}) {
    async function execute(name, rawArgs = {}) {
        const validation = validateToolCallArgs(name, rawArgs);
        if (!validation.ok) {
            return { ok: false, error: validation.error };
        }
        const args = validation.args;

        switch (name) {
            case "web_search": {
                onProgress?.({ task: "search", stage: "searching", label: `Ищу информацию: ${args.query.slice(0, 42)}…` });
                const pass = await runUniversalSearchPass(args.query, { limitPerProvider: args.limit });
                const items = pass.sources.slice(0, args.limit).map((s) => {
                    const reg = registry?.addSource(s) || s;
                    return {
                        id: reg.id,
                        title: reg.title,
                        url: reg.url,
                        domain: reg.domain,
                        sourceType: reg.sourceType,
                        publishedAt: reg.publishedAt || "",
                        snippet: reg.snippet
                    };
                });
                return { ok: true, count: items.length, results: items };
            }

            case "open_url":
            case "read_page": {
                onProgress?.({
                    task: "search",
                    stage: "opening",
                    label: `Открываю страницу (${new URL(args.url).hostname})…`,
                    domains: [new URL(args.url).hostname.replace(/^www\./, "")]
                });
                const page = await browserEngine.openUrl(args.url, {
                    forceRender: args.forceRender,
                    query: args.query,
                    maxExcerptChars: name === "read_page" ? 4500 : 3500
                });
                if (!page.ok) {
                    return { ok: false, url: args.url, error: page.error, blockedReason: page.blockedReason || "FETCH_FAILED" };
                }
                const reg = registry?.addSource({
                    url: page.finalUrl || page.url,
                    title: page.title,
                    domain: page.domain,
                    publishedAt: page.publishedAt,
                    modifiedAt: page.modifiedAt,
                    excerpt: page.excerpt || page.text,
                    opened: true,
                    imageUrl: page.images?.[0]?.url || ""
                });
                const queryTokens = String(args.query || page.title || "").toLowerCase().split(/[^\p{L}\p{N}_-]+/u).filter((t) => t.length >= 2);
                const isNoisyHost = /(?:discord\.com|discordapp\.com|helpshift\.com|reddit\.com|redd\.it|t\.me|vk\.com|steamcommunity\.com|youtube\.com|youtu\.be)/i.test(page.domain || "");
                if (!isNoisyHost) {
                    for (const img of (page.images || []).slice(0, 4)) {
                        if (img?.category === "icon" || img?.category === "logo") continue;
                        const candidate = { ...img, domain: page.domain, sourceUrl: page.finalUrl || page.url };
                        if (queryTokens.length && scoreImageRelevance(candidate, queryTokens, "any") <= 0) continue;
                        registry?.addImage(candidate);
                    }
                }
                return {
                    ok: true,
                    sourceId: reg?.id,
                    url: page.finalUrl || page.url,
                    title: page.title,
                    domain: page.domain,
                    publishedAt: page.publishedAt || "",
                    modifiedAt: page.modifiedAt || "",
                    engine: page.engine,
                    excerpt: page.excerpt || page.text?.slice(0, 4000) || "",
                    tables: (page.tables || []).slice(0, 2)
                };
            }

            case "get_page_metadata": {
                return browserEngine.getPageMetadata(args.url);
            }

            case "extract_page_links": {
                return browserEngine.extractPageLinks(args.url);
            }

            case "search_images": {
                onProgress?.({ task: "image", stage: "images", label: `Ищу изображения: ${args.query.slice(0, 36)}…` });
                const images = await searchImagesUniversal(args.query, {
                    category: args.category,
                    limit: args.limit,
                    existingImages: registry?.images || []
                });
                for (const img of images) registry?.addImage(img);
                return { ok: true, count: images.length, images };
            }

            case "search_news": {
                onProgress?.({ task: "search", stage: "searching", label: "Ищу свежие новости…" });
                const [bingNews, googleNews] = await Promise.all([
                    searchBingRss(args.query, 6, { news: true }),
                    searchGoogleNewsRss(args.query, 5)
                ]);
                const combined = [...bingNews, ...googleNews].slice(0, 8).map((item) => {
                    const reg = registry?.addSource(item) || item;
                    return {
                        id: reg.id,
                        title: reg.title,
                        url: reg.url,
                        domain: reg.domain,
                        publishedAt: reg.publishedAt || "",
                        snippet: reg.snippet
                    };
                });
                return { ok: true, count: combined.length, news: combined };
            }

            case "search_github": {
                onProgress?.({ task: "search", stage: "searching", label: "Ищу репозитории на GitHub…", domains: ["github.com"] });
                const repos = await searchGitHubRepos(args.query, 5);
                const mapped = repos.map((r) => {
                    const reg = registry?.addSource(r) || r;
                    return {
                        id: reg.id,
                        title: reg.title,
                        url: reg.url,
                        publishedAt: reg.publishedAt || "",
                        modifiedAt: reg.modifiedAt || "",
                        snippet: reg.snippet
                    };
                });
                return { ok: true, count: mapped.length, repositories: mapped };
            }

            case "search_product": {
                onProgress?.({ task: "search", stage: "searching", label: "Ищу характеристики и предложения…" });
                const pass = await runUniversalSearchPass(`${args.query} цена характеристики обзор`, { shoppingSearch: true, limitPerProvider: 6 });
                const items = pass.sources.slice(0, 8).map((s) => {
                    const reg = registry?.addSource(s) || s;
                    return {
                        id: reg.id,
                        title: reg.title,
                        url: reg.url,
                        domain: reg.domain,
                        snippet: reg.snippet
                    };
                });
                return { ok: true, count: items.length, products: items };
            }

            case "search_steam": {
                onProgress?.({ task: "search", stage: "searching", label: "Проверяю базу Steam…", domains: ["store.steampowered.com"] });
                const wantsCharts = /(?:чарт|топ|онлайн|лидер|новинк|charts|trending)/i.test(args.query);
                if (wantsCharts) {
                    const charts = await fetchSteamLiveCharts();
                    if (charts) {
                        const reg = registry?.addSource(charts) || charts;
                        return { ok: true, charts: charts.pageExcerpt, sourceUrl: reg.url };
                    }
                }
                const steam = await searchSteamAssets(args.query);
                if (!steam.found) {
                    return {
                        ok: true,
                        found: false,
                        rejectedBestCandidate: steam.rejectedBestCandidate || "",
                        message: "Точное совпадение игры в магазине Steam не найдено."
                    };
                }
                for (const s of steam.sources) registry?.addSource(s);
                for (const img of steam.images) registry?.addImage(img);
                return {
                    ok: true,
                    found: true,
                    appId: steam.appId,
                    appName: steam.appName,
                    details: steam.sources[0]?.pageExcerpt || "",
                    url: steam.sources[0]?.url || "",
                    images: steam.images
                };
            }

            case "verify_claim": {
                onProgress?.({ task: "search", stage: "verifying", label: "Проверяю утверждение по источникам…" });
                let sourcePool = registry?.entries || [];
                if (sourcePool.length < 2) {
                    const pass = await runUniversalSearchPass(args.claim, { limitPerProvider: 5 });
                    for (const s of pass.sources) registry?.addSource(s);
                    sourcePool = registry?.entries || pass.sources;
                }
                const verification = verifyClaim(args.claim, sourcePool);
                registry?.bindClaimToSources(args.claim, verification);
                return { ok: true, ...verification };
            }

            case "deep_research": {
                if (!deepResearchRunner) {
                    const pass = await runUniversalSearchPass(args.query, { limitPerProvider: 8 });
                    return { ok: true, sources: pass.sources.slice(0, 8) };
                }
                const dossier = await deepResearchRunner(args.query, { mode: args.mode, registry, onProgress });
                return {
                    ok: true,
                    mode: dossier.mode,
                    sourceCount: dossier.sources.length,
                    contextText: dossier.contextText
                };
            }

            case "calculate_math": {
                onProgress?.({ task: "thinking", stage: "calculating", label: "Выполняю точный расчёт…" });
                return runSafeMathExpression(args.expression);
            }

            default:
                return { ok: false, error: `Инструмент ${name} не реализован.` };
        }
    }

    return { execute };
}

const FORBIDDEN_MATH_TOKENS = /(\b(?:process|require|import|eval|Function|globalThis|global|window|self|Buffer|Proxy|Reflect|WebAssembly|setTimeout|setInterval|fetch|child_process|while|for)\b|__proto__|constructor|prototype)/i;

export function runSafeMathExpression(rawExpression = "") {
    const expression = String(rawExpression || "").trim();
    if (!expression || expression.length > 600) {
        return { ok: false, error: "Математическое выражение отсутствует или превышает 600 символов." };
    }
    if (FORBIDDEN_MATH_TOKENS.test(expression)) {
        return { ok: false, error: "Выражение содержит запрещённые конструкции." };
    }

    const toNums = (arr) => (Array.isArray(arr) ? arr.map(Number).filter(Number.isFinite) : []);
    const sum = (arr) => toNums(arr).reduce((acc, n) => acc + n, 0);
    const avg = (arr) => {
        const nums = toNums(arr);
        return nums.length ? sum(nums) / nums.length : 0;
    };
    const min = (arr) => {
        const nums = toNums(arr);
        return nums.length ? Math.min(...nums) : NaN;
    };
    const max = (arr) => {
        const nums = toNums(arr);
        return nums.length ? Math.max(...nums) : NaN;
    };
    const round = (val, decimals = 2) => {
        const n = Number(val);
        const d = Math.max(0, Math.min(10, Math.trunc(Number(decimals) || 0)));
        const factor = 10 ** d;
        return Math.round((n + Number.EPSILON) * factor) / factor;
    };
    const pct = (part, total, decimals = 2) => {
        const t = Number(total);
        if (!Number.isFinite(t) || t === 0) return NaN;
        return round((Number(part) / t) * 100, decimals);
    };
    const pctChange = (oldVal, newVal, decimals = 2) => {
        const o = Number(oldVal);
        if (!Number.isFinite(o) || o === 0) return NaN;
        return round(((Number(newVal) - o) / o) * 100, decimals);
    };

    const sandbox = Object.assign(Object.create(null), {
        Math,
        Number,
        Array,
        sum,
        avg,
        mean: avg,
        min,
        max,
        round,
        pct,
        pctChange
    });
    const ctx = vm.createContext(sandbox, {
        codeGeneration: { strings: false, wasm: false }
    });

    try {
        const wrapped = /(?:^|;)\s*(?:const|let|var|return)\b/.test(expression)
            ? `(() => { "use strict"; ${expression} })()`
            : `("use strict", (${expression}))`;
        const value = vm.runInContext(wrapped, ctx, { timeout: 250, microtaskMode: "afterEvaluate" });
        if (typeof value === "function" || typeof value === "symbol") {
            return { ok: false, error: "Результат вычисления имеет недопустимый тип." };
        }
        if (typeof value === "number" && !Number.isFinite(value)) {
            return { ok: false, error: "Результат не является конечным числом." };
        }
        return {
            ok: true,
            expression,
            result: value
        };
    } catch (error) {
        return {
            ok: false,
            error: `Ошибка вычисления: ${error.message}`
        };
    }
}
