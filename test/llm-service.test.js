import test from "node:test";
import assert from "node:assert/strict";
import { createLlmService, fallbackTitle } from "../services/llm-service.js";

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
