import test from "node:test";
import assert from "node:assert/strict";
import {
    collectGroundingResults,
    detectForumCategory,
    extractMarketOffers,
    FORUM_DOMAINS,
    isSafePublicHostname,
    isShoppingSearch,
    resolveInlineImages,
    safeGroundingUrl,
    shouldSearchWeb,
    userFacingGeminiError,
    wantsSourcesVisible,
    wantsVisualImages
} from "../src/utils/web-search.js";

test("recognizes the requested PS5 search as a grounded shopping query", () => {
    const query = "Найди мне PS 5 в Запорожье за 29000 гривен";

    assert.equal(shouldSearchWeb(query), true);
    assert.equal(isShoppingSearch(query), true);
});

test("recognizes explicit search, project research, and music queries", () => {
    assert.equal(shouldSearchWeb("Найди информацию о проекте OpenStreetMap"), true);
    assert.equal(shouldSearchWeb("Поищи трек по этому описанию"), true);
    assert.equal(shouldSearchWeb("Расскажи о компании Nintendo"), true);
});

test("does not trigger web search for ordinary coding requests", () => {
    assert.equal(shouldSearchWeb("Напиши код на JavaScript для сортировки массива"), false);
    assert.equal(shouldSearchWeb("Найди в интернете актуальную документацию по fetch"), true);
});

test("accepts only safe HTTPS grounding URLs", () => {
    assert.equal(safeGroundingUrl("https://shop.example/item"), "https://shop.example/item");
    assert.equal(safeGroundingUrl("http://shop.example/item"), "");
    assert.equal(safeGroundingUrl("https://user:pass@shop.example/item"), "");
    assert.equal(safeGroundingUrl("javascript:alert(1)"), "");
});

test("deduplicates grounding sources and rejects unsafe web/image URLs", () => {
    const result = { sources: [], images: [] };
    collectGroundingResults({
        groundingChunks: [
            { web: { uri: "https://www.example.com/ps5", title: "PS5 listing" } },
            { web: { uri: "https://www.example.com/ps5", title: "Duplicate" } },
            { web: { uri: "http://unsafe.example/item", title: "Unsafe" } },
            { image: { imageUri: "https://images.example/ps5.jpg", sourceUri: "https://shop.example/ps5" } },
            { image: { imageUri: "http://images.example/unsafe.jpg" } }
        ]
    }, result);

    assert.equal(result.sources.length, 1);
    assert.equal(result.sources[0].domain, "example.com");
    assert.equal(result.images.length, 1);
    assert.equal(result.images[0].sourceUrl, "https://shop.example/ps5");
});

test("removes offers JSON and only returns offers backed by grounding URLs", () => {
    const text = [
        "Нашёл несколько вариантов.",
        "```offers",
        JSON.stringify([
            {
                title: "PS5 Slim",
                price: "27 999 грн",
                location: "Запорожье",
                description: "Доставка доступна",
                url: "https://shop.example/ps5",
                imageUrl: "https://images.example/ps5.jpg"
            },
            {
                title: "Непроверенный товар",
                price: "1 грн",
                url: "https://unverified.example/item",
                imageUrl: "https://unverified.example/image.jpg"
            }
        ]),
        "```"
    ].join("\n");
    const result = extractMarketOffers(text, {
        sources: [{ url: "https://shop.example/ps5" }],
        images: [{ url: "https://images.example/ps5.jpg" }]
    });

    assert.equal(result.text, "Нашёл несколько вариантов.");
    assert.equal(result.offers.length, 1);
    assert.equal(result.offers[0].url, "https://shop.example/ps5");
    assert.equal(result.offers[0].imageUrl, "https://images.example/ps5.jpg");
    assert.equal(result.invalid, true);
    assert.equal(result.text.includes("```offers"), false);
});

test("does not expose ungrounded image URLs on otherwise valid offers", () => {
    const text = `\`\`\`offers\n${JSON.stringify([{
        title: "PS5",
        url: "https://shop.example/ps5",
        imageUrl: "https://unverified.example/image.jpg"
    }])}\n\`\`\``;
    const result = extractMarketOffers(text, {
        sources: [{ url: "https://shop.example/ps5" }],
        images: []
    });

    assert.equal(result.offers.length, 1);
    assert.equal("imageUrl" in result.offers[0], false);
    assert.equal(result.invalid, false);
});

test("explains Gemini 429 without asserting a specific rate-limit bucket", () => {
    const message = userFacingGeminiError({
        status: 429,
        message: JSON.stringify({
            error: {
                code: 429,
                status: "RESOURCE_EXHAUSTED",
                message: "Quota exceeded"
            }
        })
    }, "gemini-3.8-flash");

    assert.match(message, /Поиск не запущен/);
    assert.match(message, /RESOURCE_EXHAUSTED/);
    assert.match(message, /https:\/\/ai\.dev\/rate-limit/);
    assert.match(message, /смена модели его не обходят/);
});

test("detects OLX shopping, visual image requests, and blocks private hosts", () => {
    assert.equal(shouldSearchWeb("Найди бу ноутбук на OLX в Киеве"), true);
    assert.equal(isShoppingSearch("Найди бу ноутбук на OLX в Киеве"), true);
    assert.equal(shouldSearchWeb("Найди оригинал фото этой обложки"), true);
    assert.equal(wantsVisualImages("Покажи фото и как выглядит этот город"), true);
    assert.equal(isSafePublicHostname("127.0.0.1"), false);
    assert.equal(isSafePublicHostname("192.168.1.10"), false);
    assert.equal(isSafePublicHostname("localhost"), false);
    assert.equal(isSafePublicHostname("uk.wikipedia.org"), true);
    assert.equal(shouldSearchWeb("Сравни инверторы Deye и Victron"), false);
    assert.equal(shouldSearchWeb("Найди в интернете инвертор Deye 5 кВт"), true);
    assert.equal(shouldSearchWeb("Правда ли ты видишь инфу?"), false);
    assert.equal(shouldSearchWeb("Найди в интернете информацию по игре Дбд"), true);
    assert.equal(wantsSourcesVisible("Дай ссылки на источники по Deye"), true);
    assert.equal(wantsSourcesVisible("Расскажи про бинарный поиск"), false);
});

test("exposes 50+ forums and routes baking, coding, and gaming topics", () => {
    assert.ok(FORUM_DOMAINS.length >= 50, `Expected >= 50 forums, got ${FORUM_DOMAINS.length}`);
    assert.equal(detectForumCategory("Как вывести закваску для хлеба на форуме пекарей").category, "baking");
    assert.ok(detectForumCategory("Как вывести закваску для хлеба").domains.includes("hlebopechka.ru"));
    assert.equal(detectForumCategory("Ошибка CORS в Express Node.js на форуме").category, "coding");
    assert.equal(detectForumCategory("Лучшие перки в игре Dead by Daylight на форуме").category, "gaming");
    assert.equal(shouldSearchWeb("Поищи на форумах отзывы о закваске для хлеба"), true);
});

test("triggers search for broad factual/weather queries and filters irrelevant images", async () => {
    assert.equal(shouldSearchWeb("Что такое квантовый компьютер"), true);
    assert.equal(shouldSearchWeb("Какая погода в Киеве на завтра"), true);
    assert.equal(shouldSearchWeb("Привет!"), false);

    const out = await resolveInlineImages("Вот фото: ![PlayStation 5](forma-img:PlayStation 5 Slim)", {
        images: [
            { title: "Site Logo", url: "https://example.com/brand-logo.png" },
            { title: "Sony PlayStation 5 Slim console", url: "https://example.com/ps5-slim.jpg" }
        ]
    });
    assert.match(out, /https:\/\/example\.com\/ps5-slim\.jpg/);
    assert.doesNotMatch(out, /brand-logo\.png/);
});
