import test from "node:test";
import assert from "node:assert/strict";
import { FACT_EXTRACTION_SCHEMA, collectGeminiApiKeys, createLlmService, fallbackTitle } from "../src/services/llm-service.js";

test("fallbackTitle extracts up to two clean words", () => {
    assert.equal(fallbackTitle("Привет, как дела?"), "Привет, как");
    assert.equal(fallbackTitle(""), "Новый диалог");
});

test("selectOptimalResources routes simple greetings to eco and complex engineering to high/extra_high", () => {
    const llm = createLlmService({ apiKey: "" });
    const models = [
        { id: "gemini-3.5-flash-lite", name: "Flash Lite" },
        { id: "gemini-3.1-flash-lite", name: "3.1 Flash Lite" },
        { id: "gemini-3.8-flash", name: "3.8 Flash" }
    ];

    const simple = llm.selectOptimalResources("Привет!", [], models, "gemini-3.5-flash-lite", "auto", "auto", false);
    assert.equal(simple.thinkingStrength, "eco");
    assert.equal(simple.autoModel, true);

    const complex = llm.selectOptimalResources(
        "Спроектируй архитектуру высоконагруженного сервиса с анализом race conditions и SQL-оптимизацией",
        [],
        models,
        "gemini-3.5-flash-lite",
        "auto",
        "auto",
        true
    );
    assert.equal(complex.thinkingStrength, "high");
    assert.equal(complex.model, "gemini-3.8-flash");
});

test("markModelFailure tracks 404 unavailable and 429/503 cooldowns", () => {
    const llm = createLlmService({ apiKey: "" });
    llm.markModelFailure("missing-model", "404 NOT_FOUND");
    assert.equal(llm.isModelUnavailable("missing-model"), true);

    llm.markModelFailure("busy-model", "429 RESOURCE_EXHAUSTED");
    assert.equal(llm.isModelCoolingDown("busy-model"), true);

    const queue = llm.getCandidateQueue({
        autoModel: true,
        requestModel: "gemini-3.5-flash-lite",
        showThinking: false,
        fallbackModel: "gemini-3.5-flash-lite"
    });
    assert.ok(queue.includes("gemini-3.5-flash-lite"));
    assert.ok(!queue.includes("missing-model"));
});

test("buildThinkingConfigs respects thinkingStrength and showThinking", () => {
    const llm = createLlmService({ apiKey: "" });
    const ecoWithThinking = llm.buildThinkingConfigs("eco", true);
    assert.deepEqual(ecoWithThinking.fullThinkingConfig, { includeThoughts: true, thinkingBudget: 1024 });
    assert.deepEqual(ecoWithThinking.thoughtsOnlyConfig, { includeThoughts: true });

    const off = llm.buildThinkingConfigs("eco", false);
    assert.deepEqual(off.fullThinkingConfig, { thinkingBudget: 0 });
    assert.equal(off.thoughtsOnlyConfig, null);
});

test("synthesizeUserMemory and generateTitle work with an injected SDK client", async () => {
    const mockClient = {
        models: {
            async generateContent({ contents }) {
                if (contents.includes("название нового чата")) {
                    return { text: "Быстрый старт" };
                }
                return { text: "Пользователь интересуется Node.js." };
            }
        }
    };
    const llm = createLlmService({ client: mockClient, defaultModel: "gemini-3.5-flash-lite" });
    assert.equal(llm.isConfigured(), true);

    const title = await llm.generateTitle("Помоги с запуском сервера");
    assert.equal(title, "Быстрый старт");

    const mem = await llm.synthesizeUserMemory({
        currentMemory: "",
        userMessage: "Я разрабатываю на Node.js",
        assistantReply: "Отлично!"
    });
    assert.equal(mem.changed, true);
    assert.match(mem.memory, /Node\.js/);
});

test("rotates across multiple API keys and fails over automatically on 429", async () => {
    const calls = [];
    const mkClient = (id, shouldFail429 = false) => ({
        models: {
            async generateContentStream() {
                calls.push(id);
                if (shouldFail429) {
                    throw new Error("429 RESOURCE_EXHAUSTED");
                }
                return { ok: true, id };
            }
        }
    });
    const llm = createLlmService({
        clients: [mkClient("k1", true), mkClient("k2"), mkClient("k3")],
        defaultModel: "gemini-3.5-flash-lite"
    });
    assert.equal(llm.getKeyPoolSize(), 3);

    // 1st call starts on k1 -> 429 -> fails over immediately to k2
    const r1 = await llm.openChatStream({ model: "gemini-3.5-flash-lite", contents: [], systemInstruction: "" });
    assert.equal(r1.id, "k2");

    // 2nd call skips cooled-down k1 and uses k3 (round-robin + cooldown)
    const r2 = await llm.openChatStream({ model: "gemini-3.5-flash-lite", contents: [], systemInstruction: "" });
    assert.equal(r2.id, "k3");

    // collectGeminiApiKeys parses comma-separated and deduplicates
    const parsed = collectGeminiApiKeys({ apiKeys: ["keyA", "keyB", "keyA"], apiKey: "keyC" });
    assert.deepEqual(parsed.slice(0, 3), ["keyA", "keyB", "keyC"]);
});

test("generateSidePanelArticle synthesizes own-words overview in user language without markdown images", async () => {
    const llm = createLlmService({
        client: {
            models: {
                async generateContent({ contents }) {
                    assert.match(contents, /ПЕРЕСКАЗЫВАЙ СВОИМИ СЛОВАМИ/);
                    return {
                        text: "### Суть проекта\n![bad](https://cdn.example/x.jpg)\nMeccha Chameleon — казуальные прятки с маскировкой под окружение [1]."
                    };
                }
            }
        },
        defaultModel: "gemini-3.5-flash-lite"
    });
    const article = await llm.generateSidePanelArticle({
        userMessage: "Что за игра Меха Хамелеон?",
        assistantReply: "Это игра в прятки Meccha Chameleon [1].",
        sources: [{ title: "MECCHA CHAMELEON on Steam", domain: "store.steampowered.com", pageExcerpt: "Paint yourself to blend in!" }]
    });
    assert.match(article, /### Суть проекта/);
    assert.match(article, /прятки с маскировкой/);
    assert.doesNotMatch(article, /!\[/);

    const llmEn = createLlmService({
        client: {
            models: {
                async generateContent({ contents }) {
                    assert.match(contents, /Write 100% in ENGLISH/);
                    assert.match(contents, /WRITE IN YOUR OWN WORDS/);
                    return { text: "### Overview\nPukey Goddess Shot Trick is an indie adventure game [1]." };
                }
            }
        },
        defaultModel: "gemini-3.5-flash-lite"
    });
    const articleEn = await llmEn.generateSidePanelArticle({
        userMessage: "Find an info for me about game Drunken Goddess Reflux",
        assistantReply: "You are looking for PUKEY GODDESS SHOT TRICK.",
        sources: [{ title: "PUKEY GODDESS SHOT TRICK on Steam", domain: "store.steampowered.com", pageExcerpt: "..." }],
        language: "en"
    });
    assert.match(articleEn, /### Overview/);
});

test("extractGroundedClaims enforces temperature 0.0 and FACT_EXTRACTION_SCHEMA JSON output", async () => {
    let seenConfig = null;
    const llm = createLlmService({
        client: {
            models: {
                async generateContent({ config }) {
                    seenConfig = config;
                    return {
                        text: JSON.stringify({
                            claims: [
                                {
                                    fact: "Must PV1800 Wi-Fi plug drops after 24h",
                                    source_id: "S1",
                                    exact_quote: "Must PV1800 Wi-Fi dongle drops after 24h",
                                    is_number_or_version: true
                                }
                            ],
                            missing_info: ["Edon 100Ah BMS UART pinout"]
                        })
                    };
                }
            }
        },
        defaultModel: "gemini-3.5-flash-lite"
    });

    const extracted = await llm.extractGroundedClaims({
        message: "Отзывы владельцев Must PV1800 + Edon",
        formattedSources: "[S1] | url: https://diysolarforum.com/t/1\ntext: Must PV1800 Wi-Fi dongle drops after 24h"
    });
    assert.equal(seenConfig?.temperature, 0);
    assert.equal(seenConfig?.responseMimeType, "application/json");
    assert.equal(seenConfig?.responseSchema, FACT_EXTRACTION_SCHEMA);
    assert.equal(extracted?.claims?.length, 1);
    assert.equal(extracted?.missing_info?.[0], "Edon 100Ah BMS UART pinout");
});
