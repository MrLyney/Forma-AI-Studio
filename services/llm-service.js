import { GoogleGenAI } from "@google/genai";

export const DEFAULT_MODEL_NAME_PATTERN = /^[a-z0-9][a-z0-9._-]{1,63}$/i;

export const DEFAULT_THINKING_BUDGETS = {
    eco: 0,
    low: 1024,
    medium: 4096,
    high: 8192,
    extra_high: 16384,
    ultra: 24576
};

const EXCLUDED_MODEL_RE = /embedding|imagen|veo|lyria|aqa|tts|audio|robotics|image|computer-use|deep-research|nano-banana|antigravity|omni|gemini-2\.5-|gemini-4-argon/i;

/**
 * Fallback chat title when the LLM is unavailable or disabled.
 * @param {string} message
 * @returns {string}
 */
export function fallbackTitle(message) {
    return String(message || "").trim().split(/\s+/).slice(0, 2).join(" ").replace(/[.!?,:;]+$/, "") || "Новый диалог";
}

/**
 * Create an isolated LLM service wrapping the Gemini SDK, model routing,
 * quota/cooldown tracking, memory synthesis, and streaming completions.
 *
 * Designed with zero Express or SQLite coupling so buyers can swap providers
 * or embed the service in any Node.js runtime.
 */
export function createLlmService({
    apiKey = process.env.GEMINI_API_KEY,
    defaultModel = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
    modelNamePattern = DEFAULT_MODEL_NAME_PATTERN,
    thinkingBudgets = DEFAULT_THINKING_BUDGETS,
    client = null
} = {}) {
    const ai = client || (apiKey ? new GoogleGenAI({ apiKey }) : null);

    let cachedAvailableModels = [];
    let cachedModelsFetchedAt = 0;
    let verifiedModelsCache = { models: [], checkedAt: 0, totalProbed: 0 };
    let verifyInFlight = null;
    const unavailableModels = new Set();
    const modelCooldowns = new Map();
    let googleSearchCooldownUntil = 0;

    function isConfigured() {
        return Boolean(ai);
    }

    function isModelCoolingDown(id) {
        const until = modelCooldowns.get(id) || 0;
        if (until && Date.now() >= until) {
            modelCooldowns.delete(id);
            return false;
        }
        return until > Date.now();
    }

    function isModelUnavailable(id) {
        return unavailableModels.has(id);
    }

    function markModelFailure(id, msg = "") {
        if (!id) return;
        if (/404|NOT_FOUND|no longer available/i.test(msg)) {
            unavailableModels.add(id);
        } else if (/429|RESOURCE_EXHAUSTED/i.test(msg)) {
            modelCooldowns.set(id, Date.now() + 5 * 60_000);
        } else if (/503|UNAVAILABLE|high demand|overloaded/i.test(msg)) {
            modelCooldowns.set(id, Date.now() + 90_000);
        }
    }

    function isGoogleSearchAllowed() {
        return Date.now() >= googleSearchCooldownUntil;
    }

    function markGoogleSearchCooldown(durationMs = 5 * 60_000) {
        googleSearchCooldownUntil = Date.now() + durationMs;
    }

    async function getCachedAvailableModels() {
        if (!ai) return [];
        if (cachedAvailableModels.length && Date.now() - cachedModelsFetchedAt < 5 * 60_000) {
            return cachedAvailableModels;
        }
        try {
            const pager = await ai.models.list({ config: { pageSize: 100 } });
            const models = [];
            for await (const model of pager) {
                const id = String(model.name || "").replace(/^models\//, "");
                if (!id || !modelNamePattern.test(id)) continue;
                if (Array.isArray(model.supportedActions) && model.supportedActions.length && !model.supportedActions.includes("generateContent")) {
                    continue;
                }
                if (EXCLUDED_MODEL_RE.test(id) || unavailableModels.has(id)) continue;
                models.push({ id, name: model.displayName || id });
            }
            if (models.length) {
                cachedAvailableModels = models;
                cachedModelsFetchedAt = Date.now();
            }
        } catch {
            // Keep existing cache or fallback
        }
        return cachedAvailableModels;
    }

    async function verifyAvailableModels({ force = false } = {}) {
        if (!ai) return { models: [], checkedAt: 0, totalProbed: 0 };
        if (!force && verifiedModelsCache.models.length && Date.now() - verifiedModelsCache.checkedAt < 10 * 60_000) {
            return verifiedModelsCache;
        }
        if (!force && verifyInFlight) return verifyInFlight;

        verifyInFlight = (async () => {
            const pager = await ai.models.list({ config: { pageSize: 100 } });
            const rawCandidates = [];
            for await (const model of pager) {
                const id = typeof model.name === "string" ? model.name.replace(/^models\//, "") : "";
                if (!modelNamePattern.test(id) || !model.supportedActions?.includes("generateContent")) continue;
                if (EXCLUDED_MODEL_RE.test(id)) continue;
                rawCandidates.push({
                    id,
                    name: typeof model.displayName === "string" && model.displayName.trim() ? model.displayName.trim() : id
                });
                if (rawCandidates.length >= 40) break;
            }

            const probeOne = async (candidate) => {
                if (!force && unavailableModels.has(candidate.id)) return null;
                if (!force && isModelCoolingDown(candidate.id)) return null;
                const started = Date.now();
                try {
                    await Promise.race([
                        ai.models.generateContent({
                            model: candidate.id,
                            contents: "1",
                            config: { maxOutputTokens: 1, temperature: 0 }
                        }),
                        new Promise((_, reject) => setTimeout(() => reject(new Error("TIMEOUT")), 6500))
                    ]);
                    unavailableModels.delete(candidate.id);
                    modelCooldowns.delete(candidate.id);
                    return {
                        ...candidate,
                        verified: true,
                        latencyMs: Math.max(1, Date.now() - started)
                    };
                } catch (err) {
                    markModelFailure(candidate.id, String(err?.message || ""));
                    return null;
                }
            };

            const results = await Promise.all(rawCandidates.map(probeOne));
            const working = results.filter(Boolean).sort((a, b) => a.name.localeCompare(b.name));
            verifiedModelsCache = {
                models: working,
                checkedAt: Date.now(),
                totalProbed: rawCandidates.length
            };
            if (working.length) {
                cachedAvailableModels = working;
                cachedModelsFetchedAt = Date.now();
            }
            return verifiedModelsCache;
        })().finally(() => {
            verifyInFlight = null;
        });

        return verifyInFlight;
    }

    function selectOptimalResources(
        message,
        attachments,
        availableModels,
        fallbackModel,
        requestedModel,
        requestedStrength,
        showThinking = false,
        { shoppingSearch = false } = {}
    ) {
        const text = String(message || "").trim();
        const hasFiles = Array.isArray(attachments) && attachments.length > 0;
        const hasRichOrMultiFiles = hasFiles && (attachments.length > 1 || attachments.some((a) => a.kind === "pdf" || a.kind === "image" || (a.text && a.text.length > 3500)));
        const isComplexEngineering = /(?:\b(?:architect|architecture|algorithm|optimize|refactor|benchmark|security|concurrency|async|sql|regex|compiler|proof|theorem|debug|stack\s*trace)\b|архитектур|оптимиз|рефактор|алгоритм|доказательств|уязвимост|многопоточ|база\s+данных|спроектируй|подробн\p{L}*\s+разб|пошагов\p{L}*\s+план)/iu.test(text);
        const isCodeTask = /```|(?:\b(?:function|class|const|let|import|def|SELECT|CREATE|public|int\s+main)\b|код|скрипт|программ|api\b|express|react|python|c\+\+|rust|java|typescript|sql)/iu.test(text);
        const isSimple = !hasFiles && text.length <= 55 && !isComplexEngineering && !isCodeTask && !shoppingSearch;

        let tier = "medium";
        let reason = "Сбалансированный режим";
        if (isSimple && /^(?:привет|здравствуй|хай|hello|hi|ок|понятно|спасибо|как дела|кто ты|что умеешь|переведи|сколько будет)/iu.test(text)) {
            tier = "eco";
            reason = "Быстрый ответ без лишних затрат";
        } else if (isSimple) {
            tier = "low";
            reason = "Лёгкий запрос — экономное обдумывание";
        } else if (hasRichOrMultiFiles || isComplexEngineering || text.length > 480) {
            tier = hasRichOrMultiFiles || text.length > 900 ? "extra_high" : "high";
            reason = "Сложная техническая задача — усиленный анализ";
        } else if (isCodeTask || shoppingSearch || text.length > 160) {
            tier = "medium";
            reason = "Код / исследование — оптимальный баланс";
        }

        const finalStrength = requestedStrength === "auto" ? tier : (requestedStrength || "medium");

        let finalModel = fallbackModel;
        if (requestedModel === "auto") {
            const ids = (availableModels || [])
                .map((m) => m.id)
                .filter((id) => !unavailableModels.has(id) && !isModelCoolingDown(id) && !/image|preview|exp|computer-use|nano-banana|antigravity|omni|gemini-2\.5-|gemini-4-argon/i.test(id));
            const pick = (patterns) => patterns.map((re) => ids.find((id) => re.test(id))).find(Boolean);
            if (showThinking) {
                if (tier === "eco" || tier === "low") {
                    finalModel = pick([/^gemini-3\.1-flash-lite$/i, /^gemma-4-26b-a4b-it$/i, /^gemini-3\.8-flash$/i, /^gemini-3\.7-flash$/i, /^gemini-3.*flash/i]) || fallbackModel;
                } else if (tier === "high" || tier === "extra_high" || tier === "ultra") {
                    finalModel = pick([/^gemini-3\.8-flash$/i, /^gemini-3\.7-flash$/i, /^gemini-3\.1-flash-lite$/i, /^gemma-4-26b-a4b-it$/i, /^gemini-4-hydrogen$/i, /^gemini-3.*flash/i]) || fallbackModel;
                } else {
                    finalModel = pick([/^gemini-3\.1-flash-lite$/i, /^gemini-3\.8-flash$/i, /^gemini-3\.7-flash$/i, /^gemma-4-26b-a4b-it$/i, /^gemini-3.*flash/i]) || fallbackModel;
                }
            } else if (tier === "eco" || tier === "low") {
                finalModel = pick([/^gemini-3\.5-flash-lite$/i, /^gemini-3\.1-flash-lite$/i, /^gemini-3.*flash-lite/i]) || fallbackModel;
            } else if (tier === "high" || tier === "extra_high" || tier === "ultra") {
                finalModel = pick([/^gemini-3\.8-flash$/i, /^gemini-3\.7-flash$/i, /^gemini-4-hydrogen$/i, /^gemma-4-26b-a4b-it$/i, /^gemini-3\.5-flash-lite$/i]) || fallbackModel;
            } else {
                finalModel = pick([/^gemini-3\.5-flash-lite$/i, /^gemini-3\.1-flash-lite$/i, /^gemini-3\.8-flash$/i, /^gemini-3.*flash/i]) || fallbackModel;
            }
        } else if (requestedModel) {
            finalModel = requestedModel;
        }

        return {
            model: finalModel,
            thinkingStrength: finalStrength,
            autoModel: requestedModel === "auto",
            autoStrength: requestedStrength === "auto",
            reason
        };
    }

    function buildThinkingConfigs(thinkingStrength, showThinking) {
        const budgetValue = thinkingStrength && Object.hasOwn(thinkingBudgets, thinkingStrength)
            ? (showThinking && thinkingBudgets[thinkingStrength] === 0 ? 1024 : thinkingBudgets[thinkingStrength])
            : null;
        const fullThinkingConfig = (showThinking || budgetValue !== null)
            ? {
                ...(showThinking ? { includeThoughts: true } : {}),
                ...(budgetValue !== null ? { thinkingBudget: budgetValue } : {})
            }
            : null;
        const thoughtsOnlyConfig = showThinking ? { includeThoughts: true } : null;
        return { fullThinkingConfig, thoughtsOnlyConfig };
    }

    function getCandidateQueue({ autoModel, requestModel, showThinking, fallbackModel }) {
        if (!autoModel) return [requestModel];
        const queue = [
            requestModel,
            ...(showThinking
                ? ["gemini-3.1-flash-lite", "gemini-3.8-flash", "gemini-3.7-flash", "gemma-4-26b-a4b-it", "gemini-3.5-flash-lite", "gemini-4-hydrogen"]
                : ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-3.8-flash", "gemini-3.7-flash", "gemini-4-hydrogen", "gemma-4-26b-a4b-it"]),
            fallbackModel
        ].filter((m, idx, arr) => m && arr.indexOf(m) === idx && !unavailableModels.has(m) && !isModelCoolingDown(m));
        if (!queue.length) queue.push(requestModel || fallbackModel);
        return queue;
    }

    function getFallbackModels(excludeModel) {
        return ["gemini-3.1-flash-lite", "gemini-3.5-flash-lite", "gemini-3.8-flash", "gemma-4-26b-a4b-it", defaultModel]
            .filter((m) => m && m !== excludeModel && !unavailableModels.has(m) && !isModelCoolingDown(m));
    }

    async function openChatStream({ model, contents, systemInstruction, thinkingConfig = null, useGoogleSearch = false, temperature = 0.75, maxOutputTokens = 8192 }) {
        if (!ai) throw new Error("LLM service is not configured.");
        return ai.models.generateContentStream({
            model,
            contents,
            config: {
                systemInstruction,
                temperature,
                maxOutputTokens,
                ...(useGoogleSearch ? { tools: [{ googleSearch: {} }] } : {}),
                ...(thinkingConfig ? { thinkingConfig } : {})
            }
        });
    }

    async function generateSearchQueries(message) {
        if (!ai) return [];
        try {
            const response = await ai.models.generateContent({
                model: defaultModel,
                contents: `Ты генератор поисковых запросов для Google/Bing/Wikipedia. Выдели из сообщения пользователя ровно 2 точных поисковых запроса:
- Расшифровывай сленг, сокращения и транслит (например: "Дбд" -> "Dead by Daylight", "кс2" -> "Counter-Strike 2", "гта 5" -> "Grand Theft Auto V", "лол" -> "League of Legends", "пс5" -> "PlayStation 5").
- Убирай все вводные слова ("найди", "в интернете", "информация", "об игре", "по", "расскажи", "ссылки", "источники").
- 1-я строка: точное каноническое название сущности/объекта/темы на языке запроса (2-5 слов, без слов "форум", "рецепт", "найди", "сайт").
- 2-я строка: ТОЛЬКО англоязычный запрос по той же теме (2-5 слов на английском для StackExchange, Reddit, HackerNews и международных форумов, например "sourdough rye bread baking" или "dead by daylight game").
Сообщение: "${String(message || "").slice(0, 300)}"
Ответь ТОЛЬКО 2 строками, без нумерации и кавычек.`,
                config: { temperature: 0.1, maxOutputTokens: 64 }
            });
            return String(response.text || "")
                .split(/\r?\n/)
                .map((l) => l.replace(/^[\d.)\-*\s]+/, "").replace(/["'«»]/g, "").trim())
                .filter((l) => l.length >= 2)
                .slice(0, 2);
        } catch {
            return [];
        }
    }

    async function generateTitle(message, model = defaultModel) {
        if (!ai) return fallbackTitle(message);
        try {
            const response = await ai.models.generateContent({
                model,
                contents: `Придумай краткое название нового чата по первому сообщению пользователя: "${message}". Ответь только названием ровно из 2 слов на языке сообщения, без кавычек, точки и пояснений.`,
                config: { temperature: 0.2, maxOutputTokens: 24 }
            });
            const title = (response.text || "").replace(/[\r\n"“”]/g, " ").trim().split(/\s+/).slice(0, 2).join(" ");
            return title || fallbackTitle(message);
        } catch (error) {
            console.error("Gemini title generation failed:", error.message);
            return fallbackTitle(message);
        }
    }

    async function synthesizeUserMemory({ currentMemory = "", userMessage = "", assistantReply = "" }) {
        if (!ai || !userMessage) return { memory: currentMemory, changed: false };
        try {
            const response = await ai.models.generateContent({
                model: "gemini-3.5-flash-lite",
                contents: `Ты обновляешь краткий личный профиль пользователя (долговременную память AI-ассистента).
Сохраняй ТОЛЬКО ключевые постоянные факты о самом человеке — БЕЗ контекста чатов, БЕЗ пересказа задач и БЕЗ мелочей.

Что МОЖНО сохранять:
- Имя / как обращаться
- Город / страна / часовой пояс
- Возраст / дата рождения
- Род деятельности, профессия или учёба
- Постоянные личные предпочтения и правила, которые пользователь явно попросил запомнить навсегда

Что СТРОГО ЗАПРЕЩЕНО записывать:
- Темы отдельных чатов и разовые задачи (например: «писал код на JS», «делал таймер», «спрашивал про погоду», «искал товары»)
- Мелкие детали переписки, названия разовых файлов или временные вопросы

Текущая память о пользователе:
${currentMemory || "(пока пусто)"}

Новое сообщение пользователя:
"${userMessage}"
Краткий контекст ответа:
"${assistantReply.slice(0, 300)}"

Правила:
1. Если в сообщении НЕТ новых важных фактов о личности пользователя (имя, город, возраст, профессия или явная просьба запомнить правило), ответь ровно одним словом: NO_CHANGE
2. Если такие факты есть — верни обновлённый компактный профиль (сухо и по делу, 3–8 коротких строк без воды и без контекста чатов), сохранив прежние важные факты о человеке и убрав лишние мелочи, если они были.
Ответь ТОЛЬКО текстом профиля или словом NO_CHANGE.`,
                config: { temperature: 0.1, maxOutputTokens: 1024 }
            });
            const out = String(response?.text || "").trim();
            if (!out || /^NO_CHANGE$/i.test(out)) {
                return { memory: currentMemory, changed: false };
            }
            return { memory: out.slice(0, 12000), changed: out !== currentMemory };
        } catch {
            return { memory: currentMemory, changed: false };
        }
    }

    async function rebuildUserMemory({ currentMemory = "", chatBlocks = [] }) {
        if (!ai || !chatBlocks.length) return currentMemory;
        try {
            const response = await ai.models.generateContent({
                model: "gemini-3.5-flash-lite",
                contents: `Ты формируешь краткий личный профиль пользователя для долговременной памяти AI-ассистента на основе его сообщений.
НЕ пересказывай диалоги и НЕ записывай контекст чатов, разовые вопросы, задачи по коду или мелочи!

Выпиши ТОЛЬКО самую важную постоянную информацию о самом человеке (если она реально встречалась в сообщениях):
- Имя / ник
- Возраст
- Город / страна
- Профессия / сфера деятельности / учёба
- Постоянные личные предпочтения или правила общения, которые пользователь сам задавал

Текущая заметка памяти (если есть):
${currentMemory || "(пока пусто)"}

Сообщения пользователя из диалогов:
${chatBlocks.join("\n\n")}

Правила:
1. Никакого контекста чатов, перечня прошлых тем, дат и воды — только факты о самом пользователе.
2. Если каких-то данных (например, возраста или города) нет — просто не пиши их и не выдумывай.
3. Оформи компактно в несколько коротких строк (ключ: значение). Если важных фактов о личности совсем нет — верни пустую строку.`,
                config: { temperature: 0.1, maxOutputTokens: 1024 }
            });
            const out = String(response?.text || "").trim();
            return out ? out.slice(0, 12000) : "";
        } catch {
            return currentMemory;
        }
    }

    return {
        defaultModel,
        isConfigured,
        isModelCoolingDown,
        isModelUnavailable,
        markModelFailure,
        isGoogleSearchAllowed,
        markGoogleSearchCooldown,
        getCachedAvailableModels,
        verifyAvailableModels,
        selectOptimalResources,
        buildThinkingConfigs,
        getCandidateQueue,
        getFallbackModels,
        openChatStream,
        generateSearchQueries,
        generateTitle,
        synthesizeUserMemory,
        rebuildUserMemory
    };
}
