import {safeFetchWithRedirects} from "./security-guard.js";
import { canvasBrief, canvasReportRules, finishCanvasReport } from "./canvas-brief.js";
import { GoogleGenAI, Type } from "@google/genai";

export const FACT_EXTRACTION_SCHEMA = {
    type: Type.OBJECT,
    properties: {
        claims: {
            type: Type.ARRAY,
            items: {
                type: Type.OBJECT,
                properties: {
                    fact: { type: Type.STRING },
                    source_id: { type: Type.STRING },
                    exact_quote: { type: Type.STRING },
                    is_number_or_version: { type: Type.BOOLEAN }
                },
                required: ["fact", "source_id", "exact_quote", "is_number_or_version"]
            }
        },
        conflicts: {
            type: Type.ARRAY,
            items: {
                type: Type.OBJECT,
                properties: {
                    topic: { type: Type.STRING },
                    newer_claim: { type: Type.STRING },
                    newer_source_id: { type: Type.STRING },
                    older_claim: { type: Type.STRING },
                    older_source_id: { type: Type.STRING }
                },
                required: ["topic", "newer_claim", "newer_source_id"]
            }
        },
        missing_info: {
            type: Type.ARRAY,
            items: { type: Type.STRING }
        }
    },
    required: ["claims", "missing_info"]
};

export const VOICE_STT_SCHEMA = {
    type: Type.OBJECT,
    properties: {
        transcript: { type: Type.STRING },
        language: { type: Type.STRING },
        isNoiseOrSilence: { type: Type.BOOLEAN }
    },
    required: ["transcript", "language", "isNoiseOrSilence"]
};

const UKRAINIAN_VOICE_WORDS_RE = /(?:^|[^\p{L}\p{N}])(?:що|як|чи|це|він|вона|вони|будь ласка|дякую|привіт|доброго|ранок|вечір|справи|можна|чому|коли|де|скільк\p{L}*|треба|немає|нічого|зараз|сьогодні|українськ\p{L}*|будь|хочу|скажи|розкажи|покажи|знайди|порівняй)(?=$|[^\p{L}\p{N}])/iu;

export function detectSupportedVoiceLang(text, preferredLang = "") {
    const clean = String(text || "").trim();
    const safePreferred = ["ru", "uk", "en"].includes(String(preferredLang || "").toLowerCase())
        ? String(preferredLang).toLowerCase()
        : "";
    if (clean) {
        if (/[іїєґ]/iu.test(clean)) return "uk";
        if (UKRAINIAN_VOICE_WORDS_RE.test(clean) && !/[ыэъё]/iu.test(clean)) return "uk";
        if (/[а-яё]/iu.test(clean)) {
            return safePreferred === "uk" && !/[ыэъё]/iu.test(clean) ? "uk" : "ru";
        }
        if (/[a-z]{2,}/i.test(clean)) return "en";
    }
    return safePreferred || "ru";
}

export function normalizeMultilineCode(code = "", language = "html") {
    const clean = String(code || "")
        .replace(/^```[\w-]*\r?\n/, "")
        .replace(/\r?\n```$/, "")
        .replace(/\r\n/g, "\n")
        .trim();
    if (!clean) return "";
    const lines = clean.split("\n");
    const lang = String(language || "").toLowerCase();
    // Guard against Gemini emitting collapsed single-line HTML/CSS/JS inside JSON strings
    if (lines.length <= 3 && clean.length > 180 && /^(?:html|htm|svg|xml|css|js|javascript|ts|typescript)$/.test(lang)) {
        if (/^(?:html|htm|svg|xml)$/.test(lang) || /<(?:!DOCTYPE|html|head|body|div|style|script)\b/i.test(clean)) {
            return clean
                .replace(/>\s*</g, ">\n<")
                .replace(/;\s*(?=[a-zA-Z-]+\s*:)/g, ";\n  ")
                .replace(/\{\s*/g, " {\n  ")
                .replace(/\s*\}\s*/g, "\n}\n");
        }
        return clean
            .replace(/;\s*/g, ";\n")
            .replace(/\{\s*/g, " {\n  ")
            .replace(/\s*\}\s*/g, "\n}\n");
    }
    return clean;
}

export function parseCanvasResponse(rawText = "") {
    const cleaned = String(rawText || "").trim();
    if (!cleaned) return null;

    const expMatch = cleaned.match(/<explanation>\s*([\s\S]*?)\s*<\/explanation>/i);
    const fullMatch = cleaned.match(/<full_code>\s*([\s\S]*?)\s*<\/full_code>/i);
    const patchBlocks = [...cleaned.matchAll(/<patch>\s*([\s\S]*?)\s*<\/patch>/gi)].map((m) => m[1]);
    const hunkSource = patchBlocks.length ? patchBlocks.join("\n") : cleaned;
    const hunks = [...hunkSource.matchAll(/<{5,9}\s*SEARCH[^\n]*\r?\n([\s\S]*?)\r?\n={5,9}\r?\n([\s\S]*?)\r?\n>{5,9}\s*REPLACE/gi)]
        .map((m) => ({ search: m[1], replace: m[2] }))
        .filter((h) => h.search.trim().length > 0);

    if (expMatch || fullMatch || hunks.length) {
        const leadingText = cleaned
            .split(/<(?:explanation|patch|full_code)\b|```|<{5,9}\s*SEARCH/i)[0]
            .trim();
        let fullCode = fullMatch ? fullMatch[1].trim() : "";
        fullCode = fullCode.replace(/^```[\w+-]*\r?\n([\s\S]*?)\r?\n```$/, "$1").trim();
        return {
            explanation: (expMatch?.[1] || leadingText || "").trim(),
            edits: hunks,
            updatedCode: fullCode
        };
    }

    try {
        const parsedJson = JSON.parse(cleaned);
        if (parsedJson && typeof parsedJson === "object") {
            return {
                explanation: String(parsedJson.explanation || "").trim(),
                edits: Array.isArray(parsedJson.edits) ? parsedJson.edits : [],
                updatedCode: typeof parsedJson.updatedCode === "string" ? parsedJson.updatedCode : ""
            };
        }
    } catch {
        const jsonMatch = cleaned.match(/\{[\s\S]*"(?:explanation|edits|updatedCode)"[\s\S]*\}/);
        if (jsonMatch) {
            try {
                const parsedJson = JSON.parse(jsonMatch[0]);
                return {
                    explanation: String(parsedJson.explanation || "").trim(),
                    edits: Array.isArray(parsedJson.edits) ? parsedJson.edits : [],
                    updatedCode: typeof parsedJson.updatedCode === "string" ? parsedJson.updatedCode : ""
                };
            } catch {}
        }
    }

    const fenceMatch = cleaned.match(/```(?:[\w+-]+)?\r?\n([\s\S]*?)```/);
    if (fenceMatch) {
        const before = cleaned.slice(0, fenceMatch.index).trim();
        return { explanation: before || "Готово.", edits: [], updatedCode: fenceMatch[1].trim() };
    }
    return { explanation: cleaned.slice(0, 1200), edits: [], updatedCode: "" };
}

export function applyCanvasSearchReplaceEdits(originalCode = "", edits = []) {
    let result = String(originalCode || "").replace(/\r\n/g, "\n");
    if (!Array.isArray(edits) || !edits.length) return { code: "", applied: 0 };
    let applied = 0;
    const matchLines = (hayLines, needleLines, normalizeFn) => {
        for (let i = 0; i <= hayLines.length - needleLines.length; i++) {
            let matched = true;
            for (let k = 0; k < needleLines.length; k++) {
                if (normalizeFn(hayLines[i + k]) !== normalizeFn(needleLines[k])) {
                    matched = false;
                    break;
                }
            }
            if (matched) return i;
        }
        return -1;
    };

    for (const edit of edits) {
        const rawSearch = String(edit?.search || "").replace(/\r\n/g, "\n");
        const rawReplace = String(edit?.replace ?? "").replace(/\r\n/g, "\n");
        if (!rawSearch.trim()) continue;
        if (result.includes(rawSearch)) {
            result = result.replace(rawSearch, rawReplace);
            applied++;
            continue;
        }
        const needleLines = rawSearch.split("\n").map((l) => l.trim());
        while (needleLines.length && needleLines[0] === "") needleLines.shift();
        while (needleLines.length && needleLines[needleLines.length - 1] === "") needleLines.pop();
        if (!needleLines.length) continue;

        const hayLines = result.split("\n");
        let matchIdx = matchLines(hayLines, needleLines, (l) => l.trim());
        if (matchIdx === -1) {
            matchIdx = matchLines(hayLines, needleLines, (l) => l.replace(/\s+/g, " ").trim());
        }
        if (matchIdx !== -1) {
            const indent = (hayLines[matchIdx].match(/^(\s*)/)?.[1]) || "";
            const replLines = rawReplace.split("\n").map((l, idx) => (idx === 0 && !l.startsWith(indent) && l.trim() ? `${indent}${l.trimStart()}` : l));
            hayLines.splice(matchIdx, needleLines.length, ...replLines);
            result = hayLines.join("\n");
            applied++;
        }
    }
    return { code: applied > 0 ? result : "", applied };
}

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
export function collectGeminiApiKeys({ apiKey, apiKeys } = {}) {
    if (apiKey === "" && !apiKeys) return [];
    const raw = [];
    if (Array.isArray(apiKeys)) raw.push(...apiKeys);
    if (typeof apiKey === "string") raw.push(...apiKey.split(/[\s,;]+/));
    if (typeof process.env.GEMINI_API_KEYS === "string") {
        raw.push(...process.env.GEMINI_API_KEYS.split(/[\s,;]+/));
    }
    if (typeof process.env.GEMINI_API_KEY === "string") raw.push(process.env.GEMINI_API_KEY);
    for (let i = 1; i <= 10; i++) {
        const k = process.env[`GEMINI_API_KEY_${i}`];
        if (typeof k === "string") raw.push(k);
    }
    return [...new Set(raw.map((k) => String(k || "").trim()).filter(Boolean))];
}

export function createLlmService({
    apiKey = process.env.GEMINI_API_KEY,
    apiKeys = null,
    defaultModel = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
    modelNamePattern = DEFAULT_MODEL_NAME_PATTERN,
    thinkingBudgets = DEFAULT_THINKING_BUDGETS,
    client = null,
    clients = null
} = {}) {
    const composeAbortSignal = (signal = null, timeoutMs = 0) => {
        const parts = [];
        if (signal && typeof AbortSignal !== "undefined") parts.push(signal);
        if (timeoutMs > 0 && typeof AbortSignal?.timeout === "function") parts.push(AbortSignal.timeout(timeoutMs));
        if (!parts.length) return undefined;
        if (parts.length === 1) return parts[0];
        if (typeof AbortSignal?.any === "function") return AbortSignal.any(parts);
        return parts[0];
    };

    const pool = Array.isArray(clients) && clients.length
        ? clients.map((c, idx) => ({ index: idx, client: c, cooldownUntil: 0 }))
        : client
            ? [{ index: 0, client, cooldownUntil: 0 }]
            : collectGeminiApiKeys({ apiKey, apiKeys }).map((key, idx) => ({
                index: idx,
                client: new GoogleGenAI({ apiKey: key, httpOptions: { timeout: 65_000 } }),
                cooldownUntil: 0
            }));
    const ai = pool[0]?.client || null;
    let rrCursor = 0;

    function isKeyRateOrTransientError(errOrMsg = "") {
        const msg = typeof errOrMsg === "string"
            ? errOrMsg
            : `${errOrMsg?.status || ""} ${errOrMsg?.code || ""} ${errOrMsg?.message || ""}`;
        return /429|RESOURCE_EXHAUSTED|quota|rate|401|403|API_KEY_INVALID|PERMISSION_DENIED/i.test(msg);
    }

    function markKeySlotFailure(slot, msg = "") {
        if (!slot) return;
        if (/429|RESOURCE_EXHAUSTED|quota|rate/i.test(msg)) {
            slot.cooldownUntil = Date.now() + 65_000;
        } else if (/503|UNAVAILABLE|high demand|overloaded/i.test(msg)) {
            slot.cooldownUntil = Date.now() + 20_000;
        } else if (/401|403|API_KEY_INVALID|PERMISSION_DENIED/i.test(msg)) {
            slot.cooldownUntil = Date.now() + 10 * 60_000;
        }
    }

    function pickOrderedSlots() {
        if (!pool.length) return [];
        const now = Date.now();
        const rotated = [];
        for (let i = 0; i < pool.length; i++) {
            rotated.push(pool[(rrCursor + i) % pool.length]);
        }
        rrCursor = (rrCursor + 1) % pool.length;
        const healthy = rotated.filter((s) => s.cooldownUntil <= now);
        const cooling = rotated.filter((s) => s.cooldownUntil > now).sort((a, b) => a.cooldownUntil - b.cooldownUntil);
        return [...healthy, ...cooling];
    }

    async function runWithKeyPool(fn, { signal = null } = {}) {
        if (!pool.length) throw new Error("LLM service is not configured.");
        const ordered = pickOrderedSlots();
        let lastError = null;
        for (const slot of ordered) {
            if (signal?.aborted) {
                const abortErr = new Error("Aborted");
                abortErr.name = "AbortError";
                throw abortErr;
            }
            try {
                const res = await fn(slot.client, slot);
                slot.cooldownUntil = 0;
                rrCursor = (slot.index + 1) % pool.length;
                return res;
            } catch (err) {
                lastError = err;
                if (signal?.aborted || err?.name === "AbortError") {
                    throw err;
                }
                const msg = `${err?.status || ""} ${err?.code || ""} ${err?.message || ""}`;
                if (!isKeyRateOrTransientError(err) || ordered.length === 1) {
                    throw err;
                }
                markKeySlotFailure(slot, msg);
            }
        }
        throw lastError;
    }

    let cachedAvailableModels = [];
    let cachedModelsFetchedAt = 0;
    let verifiedModelsCache = { models: [], checkedAt: 0, totalProbed: 0 };
    let verifyInFlight = null;
    const unavailableModels = new Set();
    const modelCooldowns = new Map();
    let googleSearchCooldownUntil = 0;
    let urlContextCooldownUntil = 0;

    function isConfigured() {
        return pool.length > 0;
    }

    function getKeyPoolSize() {
        return pool.length;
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

    function isUrlContextAllowed() {
        return Date.now() >= urlContextCooldownUntil;
    }

    function markUrlContextCooldown(durationMs = 5 * 60_000) {
        urlContextCooldownUntil = Date.now() + durationMs;
    }

    function supportsServerWebTools(model = "") {
        return !/^gemma-/i.test(String(model || ""));
    }

    async function getCachedAvailableModels() {
        if (!ai) return [];
        if (cachedAvailableModels.length && Date.now() - cachedModelsFetchedAt < 5 * 60_000) {
            return cachedAvailableModels;
        }
        try {
            const pager = await runWithKeyPool((c) => c.models.list({ config: { pageSize: 100 } }));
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
            const pager = await runWithKeyPool((c) => c.models.list({ config: { pageSize: 100 } }));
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
                        runWithKeyPool((c) => c.models.generateContent({
                            model: candidate.id,
                            contents: "1",
                            config: { maxOutputTokens: 1, temperature: 0 }
                        })),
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
        { shoppingSearch = false, searchRequest = false } = {}
    ) {
        const text = String(message || "").trim();
        const hasFiles = Array.isArray(attachments) && attachments.length > 0;
        const hasRichOrMultiFiles = hasFiles && (attachments.length > 1 || attachments.some((a) => a.kind === "pdf" || a.kind === "image" || (a.text && a.text.length > 3500)));
        const isComplexEngineering = /(?:\b(?:architect|architecture|algorithm|optimize|refactor|benchmark|security|concurrency|async|sql|regex|compiler|proof|theorem|debug|stack\s*trace)\b|архитектур|оптимиз|рефактор|алгоритм|доказательств|уязвимост|многопоточ|база\s+данных|спроектируй|подробн\p{L}*\s+разб|пошагов\p{L}*\s+план)/iu.test(text);
        const isCodeTask = /```|<[a-z][\s\S]*>|(?:\b(?:function|class|const|let|import|def|SELECT|CREATE|public|int\s+main|html|css|canvas|svg|component|modal|animation|responsive|widget)\b|код|скрипт|программ|в[её]рст|анимац|канвас|интерфейс|кнопк|форм|таблиц|график|api\b|express|react|python|c\+\+|rust|java|typescript|sql)/iu.test(text);
        const isSimple = !hasFiles && !searchRequest && text.length <= 140 && !isComplexEngineering && !isCodeTask && !shoppingSearch;

        let tier = "medium";
        let reason = "Сбалансированный режим";
        if (isSimple && (text.length <= 65 || /^(?:привет|здравствуй|хай|hello|hi|ок|понятно|спасибо|как дела|кто ты|что умеешь|переведи|сколько будет|что такое|кто такой|объясни\s+(?:кратко|простыми)|how are you|what is)/iu.test(text))) {
            tier = "eco";
            reason = "Быстрый ответ без лишних затрат";
        } else if (isSimple) {
            tier = "low";
            reason = "Лёгкий запрос — быстрое обдумывание";
        } else if (isCodeTask && !hasFiles && !searchRequest && !isComplexEngineering && text.length <= 110) {
            tier = "low";
            reason = "Быстрая задача по коду";
        } else if (searchRequest && !isComplexEngineering && !hasRichOrMultiFiles) {
            tier = "low";
            reason = "Быстрый веб-поиск и точный синтез по источникам";
        } else if (hasRichOrMultiFiles || isComplexEngineering || text.length > 480) {
            tier = hasRichOrMultiFiles || text.length > 900 ? "extra_high" : "high";
            reason = "Сложная техническая задача — усиленный анализ";
        } else if (isCodeTask || shoppingSearch || text.length > 160) {
            tier = "medium";
            reason = "Код / анализ — оптимальный баланс";
        }

        const finalStrength = requestedStrength === "auto" ? tier : (requestedStrength || "medium");

        let finalModel = fallbackModel;
        if (requestedModel === "auto") {
            const ids = (availableModels || [])
                .map((m) => m.id)
                .filter((id) => !unavailableModels.has(id) && !isModelCoolingDown(id) && !/image|preview|exp|computer-use|nano-banana|antigravity|omni|gemini-2\.5-|gemini-4-argon/i.test(id));
            const pick = (patterns) => patterns.map((re) => ids.find((id) => re.test(id))).find(Boolean);
            const fullFlashFirst = [
                /^gemini-3\.8-flash$/i,
                /^gemini-3\.7-flash$/i,
                /^gemini-3(?:\.\d+)?-flash$/i,
                /^gemini-4-hydrogen$/i,
                /^gemma-4-26b-a4b-it$/i,
                /^gemini-3\.1-flash-lite$/i,
                /^gemini-3\.5-flash-lite$/i
            ];
            if (searchRequest && !isComplexEngineering) {
                finalModel = pick(fullFlashFirst) || fallbackModel;
            } else if (tier === "eco" && !showThinking) {
                finalModel = pick([/^gemini-3\.5-flash-lite$/i, /^gemini-3\.1-flash-lite$/i, /^gemini-3.*flash-lite/i, ...fullFlashFirst]) || fallbackModel;
            } else if (tier === "eco" && showThinking) {
                finalModel = pick([/^gemini-3\.1-flash-lite$/i, /^gemini-3\.8-flash$/i, /^gemini-3\.7-flash$/i, /^gemma-4-26b-a4b-it$/i, /^gemini-3(?:\.\d+)?-flash$/i]) || fallbackModel;
            } else if (tier === "high" || tier === "extra_high" || tier === "ultra") {
                finalModel = pick([/^gemini-3\.1-pro$/i, /^gemini-3-pro/i, ...fullFlashFirst]) || fallbackModel;
            } else {
                // medium, code tasks, and non-eco low tasks prefer full capable Flash/Pro models before flash-lite
                finalModel = pick(fullFlashFirst) || fallbackModel;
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
                ? ["gemini-3.8-flash", "gemini-3.7-flash", "gemini-3-flash", "gemini-4-hydrogen", "gemma-4-26b-a4b-it", "gemini-3.1-flash-lite", "gemini-3.5-flash-lite"]
                : ["gemini-3.8-flash", "gemini-3.7-flash", "gemini-3-flash", "gemini-4-hydrogen", "gemma-4-26b-a4b-it", "gemini-3.5-flash-lite", "gemini-3.1-flash-lite"]),
            fallbackModel
        ].filter((m, idx, arr) => m && arr.indexOf(m) === idx && !unavailableModels.has(m) && !isModelCoolingDown(m));
        if (!queue.length) queue.push(requestModel || fallbackModel);
        return queue;
    }

    function getFallbackModels(excludeModel) {
        return ["gemini-3.8-flash", "gemini-3.7-flash", "gemini-4-hydrogen", "gemma-4-26b-a4b-it", "gemini-3.1-flash-lite", "gemini-3.5-flash-lite", defaultModel]
            .filter((m) => m && m !== excludeModel && !unavailableModels.has(m) && !isModelCoolingDown(m));
    }

    async function openChatStream({
        model,
        contents,
        systemInstruction,
        thinkingConfig = null,
        useGoogleSearch = false,
        useUrlContext = false,
        functionDeclarations = null,
        temperature = 0.75,
        maxOutputTokens = 8192,
        signal = null
    }) {
        if (!pool.length) throw new Error("LLM service is not configured.");
        const serverTools = [];
        if (supportsServerWebTools(model)) {
            if (useGoogleSearch) serverTools.push({ googleSearch: {} });
            if (useUrlContext) serverTools.push({ urlContext: {} });
        }
        const tools = Array.isArray(functionDeclarations) && functionDeclarations.length
            ? [{ functionDeclarations }]
            : serverTools;

        return runWithKeyPool((c) => c.models.generateContentStream({
            model,
            contents,
            config: {
                systemInstruction,
                temperature,
                maxOutputTokens,
                ...(signal ? { abortSignal: signal } : {}),
                ...(tools.length ? { tools } : {}),
                ...(thinkingConfig ? { thinkingConfig } : {})
            }
        }), { signal });
    }

    async function decideSearchNeed(message, recentHistory = [], { hasImages = false, timeoutMs = 1800 } = {}) {
        if (!ai) return null;
        try {
            const abortSignal = composeAbortSignal(null, timeoutMs);
            const historySnippet = Array.isArray(recentHistory) && recentHistory.length
                ? recentHistory.slice(-4).map((m) => `${m.role === "assistant" ? "AI" : "User"}: ${String(m.text || "").slice(0, 140)}`).join("\n")
                : "";
            const response = await runWithKeyPool((c) => c.models.generateContent({
                model: defaultModel,
                contents: `Определи, нужен ли актуальный поиск в интернете для ответа пользователю.
Нужен поиск (shouldSearch: true), если запрос касается: последних новостей, текущей статистики, рейтингов, цен, характеристик/существования конкретных продуктов/игр/компаний/персонажей, новых версий ПО, текущих событий, сравнения современных технологий, уточнения названия по контексту ("Фемили тайм?", "а что это?") или определения объекта/игры по прикреплённому изображению (${hasImages ? "ДА, прикреплено изображение" : "изображений нет"}).
НЕ нужен поиск (shouldSearch: false), если это обычное общение, благодарность, перевод текста, математика, творческий текст или чистая задача по написанию/отладке кода без привязки к свежим релизам/фактам.
Также оцени depth: "quick" | "extended" | "deep".
${historySnippet ? `Контекст:\n${historySnippet}\n` : ""}Запрос: "${String(message || "").slice(0, 300)}"
Ответь строго JSON объектом: {"shouldSearch":true/false,"depth":"quick|extended|deep","reason":"кратко"}`,
                config: { temperature: 0, maxOutputTokens: 96, responseMimeType: "application/json", ...(abortSignal ? { abortSignal } : {}) }
            }), { signal: abortSignal });
            const parsed = JSON.parse(String(response?.text || "{}").trim());
            return {
                shouldSearch: Boolean(parsed.shouldSearch),
                depth: ["quick", "extended", "deep"].includes(parsed.depth) ? parsed.depth : "quick",
                reason: String(parsed.reason || "")
            };
        } catch {
            return null;
        }
    }

    async function planResearchQueries(message, recentHistory = [], { mode = "quick", signal = null, timeoutMs = 5500 } = {}) {
        if (!ai) return null;
        try {
            const abortSignal = composeAbortSignal(signal, timeoutMs);
            const now = new Date();
            const enMonthYear = now.toLocaleDateString("en-US", { month: "long", year: "numeric" });
            const historySnippet = Array.isArray(recentHistory) && recentHistory.length
                ? recentHistory.slice(-8).map((m) => `${m.role === "assistant" ? "AI" : "User"}: ${String(m.text || "").slice(0, 180)}`).join("\n")
                : "";
            const response = await runWithKeyPool((c) => c.models.generateContent({
                model: defaultModel,
                contents: `Ты планировщик интернет-исследований. Дата: ${enMonthYear}. Режим: ${mode}.
Составь план поиска для запроса пользователя:
- directions: 1-3 ключевых направления проверки фактов
- queries: ${mode === "deep" ? "3-4" : "2-3"} точных поисковых запроса.
ВАЖНЫЕ ПРАВИЛА ДЛЯ ЗАПРОСОВ:
1. Если пользователь написал неполный запрос («фото из игры», «поподробнее о ней», «кто разработчик», «суть конфликта») — ОБЯЗАТЕЛЬНО возьми конкретное название игры/объекта из контекста диалога и включи его в каждый запрос!
2. Если пользователь написал название на русском, с опечаткой или транслитом («оксайд», «Фемили тайм», «Меха Хамелеон», «Роб ран») — ОБЯЗАТЕЛЬНО сгенерируй:
   - точное оригинальное английское название + контекст (для ПК-игр можно «game Steam», а для мобильных/мультиплатформенных игр как Oxide: Survival Island — пиши «Oxide Survival Island game», «Oxide Survival Island Catsbit», «Oxide Survival Island google play OR wiki» без навязывания Steam!),
   - при необходимости запрос про разработчика/дату выхода/конфликт/историю на английском и русском.
3. Если пользователь ИЩЕТ ИГРУ ПО ОПИСАЮ (без точного названия): сгенерируй англоязычные запросы по ключевым механикам + "game" и предполагаемое название.
4. ОБЯЗАТЕЛЬНЫЙ КРОСС-ЯЗЫКОВОЙ ПОИСК: если запрос на русском/украинском (кириллица) — включи минимум 1 точный запрос на английском (или языке оригинала технологии/игры/науки) И 1 на русском (кроме сугубо локальных законов/курсов ЦБ/НБУ, где достаточно локального языка).
5. Убирай лишние вводные слова ("ненене", "расскажи", "инфу", "прикрепи", "боковой панели", "почитал", "что ты знаешь").
${historySnippet ? `Контекст:\n${historySnippet}\n` : ""}Запрос: "${String(message || "").slice(0, 360)}"
Ответь строго JSON: {"directions":["..."],"queries":["..."]}`,
                config: {
                    temperature: 0.1,
                    maxOutputTokens: 260,
                    responseMimeType: "application/json",
                    ...(abortSignal ? { abortSignal } : {})
                }
            }), { signal: abortSignal });
            const parsed = JSON.parse(String(response?.text || "{}").trim());
            const queries = Array.isArray(parsed.queries) ? parsed.queries.map((q) => String(q).trim()).filter(Boolean).slice(0, 4) : [];
            const directions = Array.isArray(parsed.directions) ? parsed.directions.map((d) => String(d).trim()).filter(Boolean).slice(0, 4) : [];
            return { queries, directions };
        } catch {
            return null;
        }
    }

    async function extractSearchQueriesFromImage(imageAttachments = [], message = "", recentHistory = []) {
        if (!ai || !Array.isArray(imageAttachments) || !imageAttachments.length) return [];
        const imgs = imageAttachments.filter((a) => a?.kind === "image" && a.data && a.mimeType).slice(0, 2);
        if (!imgs.length) return [];
        try {
            const historyHint = Array.isArray(recentHistory) && recentHistory.length
                ? recentHistory.slice(-4).map((m) => `${m.role === "assistant" ? "AI" : "User"}: ${String(m.text || "").slice(0, 140)}`).join("\n")
                : "";
            const parts = [
                {
                    text: `Посмотри на прикреплённое изображение и контекст диалога, и сгенерируй 2-3 точных англоязычных и/или оригинальных поисковых запроса для поиска этого объекта/игры/товара в интернете, Steam, itch.io и новостях.
Обращай внимание на любой видимый текст, логотип, стиль графики, персонажей, интерфейс или названия из контекста (например, если до этого обсуждалась игра или разработчик — проверь связь).
${historyHint ? `Контекст:\n${historyHint}\n` : ""}Вопрос пользователя: "${String(message || "").slice(0, 200)}"
Ответь строго JSON объектом: {"queries":["..."]}`
                },
                ...imgs.map((img) => ({ inlineData: { mimeType: img.mimeType, data: img.data } }))
            ];
            const response = await runWithKeyPool((c) => c.models.generateContent({
                model: defaultModel,
                contents: [{ role: "user", parts }],
                config: { temperature: 0.1, maxOutputTokens: 140, responseMimeType: "application/json" }
            }));
            const parsed = JSON.parse(String(response?.text || "{}").trim());
            return Array.isArray(parsed.queries)
                ? parsed.queries.map((q) => String(q).trim()).filter((q) => q.length >= 2).slice(0, 3)
                : [];
        } catch {
            return [];
        }
    }

    async function identifyResearchGaps(query, sourceSummaries = [], { cycle = 0, maxQueries = 2, signal = null, timeoutMs = 5500 } = {}) {
        if (!ai || !sourceSummaries.length) return null;
        try {
            const abortSignal = composeAbortSignal(signal, timeoutMs);
            const digest = sourceSummaries.map((s, i) => `[${i + 1}] ${s.title} (${s.domain}): ${s.excerpt}`).join("\n");
            const response = await runWithKeyPool((c) => c.models.generateContent({
                model: defaultModel,
                contents: `Проверь, достаточно ли собранных материалов (цикл ${cycle + 1}) для точного и проверяемого ответа на вопрос: "${String(query || "").slice(0, 300)}".
Найденные материалы:
${digest.slice(0, 3200)}

Если ключевые цифры/факты уже подтверждены и пробелов нет, верни {"sufficient":true,"followUpQueries":[]}.
Если не хватает первоисточника, актуальной даты или независимого подтверждения — предложи 1-${maxQueries} уточняющих поисковых запроса.
Ответь строго JSON: {"sufficient":true/false,"followUpQueries":["..."]}`,
                config: {
                    temperature: 0.1,
                    maxOutputTokens: 140,
                    responseMimeType: "application/json",
                    ...(abortSignal ? { abortSignal } : {})
                }
            }), { signal: abortSignal });
            const parsed = JSON.parse(String(response?.text || "{}").trim());
            return {
                sufficient: parsed.sufficient === true,
                followUpQueries: Array.isArray(parsed.followUpQueries)
                    ? parsed.followUpQueries.map((q) => String(q).trim()).filter(Boolean).slice(0, maxQueries)
                    : []
            };
        } catch {
            return null;
        }
    }

    async function runAgentToolLoop({
        model = defaultModel,
        contents = [],
        systemInstruction = "",
        functionDeclarations = [],
        executeTool,
        maxTurns = 2,
        onToolCall = null,
        signal = null,
        timeoutMs = 10_000
    } = {}) {
        if (!ai || !functionDeclarations.length || typeof executeTool !== "function") {
            return { contents, toolCallsExecuted: 0, toolSummaries: [] };
        }
        const workingContents = [...contents];
        const toolSummaries = [];
        let toolCallsExecuted = 0;

        for (let turn = 0; turn < maxTurns; turn++) {
            if (signal?.aborted) break;
            let response;
            try {
                const abortSignal = composeAbortSignal(signal, timeoutMs);
                response = await runWithKeyPool((c) => c.models.generateContent({
                    model,
                    contents: workingContents,
                    config: {
                        systemInstruction,
                        temperature: 0.2,
                        maxOutputTokens: 1024,
                        tools: [{ functionDeclarations }],
                        ...(abortSignal ? { abortSignal } : {})
                    }
                }), { signal: abortSignal });
            } catch {
                break;
            }

            const candidateContent = response?.candidates?.[0]?.content;
            const calls = response?.functionCalls ||
                (Array.isArray(candidateContent?.parts)
                    ? candidateContent.parts.filter((p) => p?.functionCall).map((p) => p.functionCall)
                    : []);

            if (!Array.isArray(calls) || !calls.length) {
                break;
            }

            workingContents.push(candidateContent || {
                role: "model",
                parts: calls.map((fc) => ({ functionCall: fc }))
            });

            const responseParts = [];
            for (const call of calls.slice(0, 4)) {
                toolCallsExecuted++;
                onToolCall?.({ name: call.name, args: call.args || {} });
                let result;
                try {
                    result = await executeTool(call.name, call.args || {});
                } catch (err) {
                    result = { ok: false, error: String(err?.message || "Tool execution failed") };
                }
                toolSummaries.push({ name: call.name, ok: result?.ok !== false });
                responseParts.push({
                    functionResponse: {
                        name: call.name,
                        ...(call.id ? { id: call.id } : {}),
                        response: { output: result }
                    }
                });
            }

            workingContents.push({
                role: "user",
                parts: responseParts
            });
        }

        return { contents: workingContents, toolCallsExecuted, toolSummaries };
    }

    async function generateSearchQueries(message, recentHistory = []) {
        if (!ai) return [];
        try {
            const now = new Date();
            const ruMonthYear = now.toLocaleDateString("ru-RU", { month: "long", year: "numeric" });
            const enMonthYear = now.toLocaleDateString("en-US", { month: "long", year: "numeric" });
            const historySnippet = Array.isArray(recentHistory) && recentHistory.length
                ? recentHistory.slice(-4).map((m) => `${m.role === "assistant" ? "AI" : "User"}: ${String(m.text || "").slice(0, 200)}`).join("\n")
                : "";
            const response = await runWithKeyPool((c) => c.models.generateContent({
                model: defaultModel,
                contents: `Ты генератор поисковых запросов уровня ChatGPT/Perplexity для Google, Bing, YouTube, Steam, Reddit и профильных баз. Текущая дата: ${enMonthYear} (${ruMonthYear}).
Выдели из сообщения пользователя (с учётом контекста диалога, если сообщение уточняющее вроде «именно так и называется», «фото?», «поищи подробнее») 3 точных поисковых запроса:
- Расшифровывай сленг, сокращения и транслит (например: "Дбд" -> "Dead by Daylight", "кс2" -> "Counter-Strike 2", "пс5" -> "PlayStation 5", "фемили тайм" -> "Family Time game").
- Убирай вводные слова ("найди", "поищи", "подскажи", "расскажи").
- Если вопрос про тренды, новинки, недавнее, свежие релизы, курсы, цены, версии или события — добавляй "${ruMonthYear}" в 1-ю строку и "${enMonthYear}" во 2-ю и 3-ю строки (НО для YouTube-канала/блогера или конкретного названия игры в 1-й строке оставляй чистое название без года, например "Ян Топлес" или "ROB RUN").
- 1-я строка: точное название объекта/игры/блогера/темы (2-5 слов).
- 2-я строка: точный англоязычный запрос для мировых медиа, SteamDB, GitHub, Reddit и обзоров (3-6 слов).
- 3-я строка: уточняющий запрос для свежих рейтингов/обсуждений (например, "steamdb trending games ${enMonthYear}" или "ROB RUN Steam game").
${historySnippet ? `Контекст диалога:\n${historySnippet}\n` : ""}Сообщение: "${String(message || "").slice(0, 300)}"
Ответь ТОЛЬКО 3 строками, без нумерации и кавычек.`,
                config: { temperature: 0.1, maxOutputTokens: 96 }
            }));
            return String(response.text || "")
                .split(/\r?\n/)
                .map((l) => l.replace(/^[\d.)\-*\s]+/, "").replace(/["'«»]/g, "").trim())
                .filter((l) => l.length >= 2)
                .slice(0, 3);
        } catch {
            return [];
        }
    }

    async function generateTitle(message, model = defaultModel) {
        if (!ai) return fallbackTitle(message);
        try {
            const response = await runWithKeyPool((c) => c.models.generateContent({
                model,
                contents: `Придумай краткое название нового чата по первому сообщению пользователя: "${message}". Ответь только названием ровно из 2 слов на языке сообщения, без кавычек, точки и пояснений.`,
                config: { temperature: 0.2, maxOutputTokens: 24 }
            }));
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
            const response = await runWithKeyPool((c) => c.models.generateContent({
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
            }));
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
            const response = await runWithKeyPool((c) => c.models.generateContent({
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
            }));
            const out = String(response?.text || "").trim();
            return out ? out.slice(0, 12000) : "";
        } catch {
            return currentMemory;
        }
    }

    async function generateSidePanelArticle({ userMessage = "", assistantReply = "", sources = [], language = "auto" } = {}) {
        if (!ai || !Array.isArray(sources) || !sources.length) return "";
        try {
            const digest = sources.slice(0, 6).map((s, idx) => {
                const body = String(s.pageExcerpt || s.snippet || "").replace(/\s+/g, " ").trim().slice(0, 1400);
                return `[${idx + 1}] ${s.title || s.domain || "Source"} (${s.domain || ""}${s.publishedAt ? `, ${String(s.publishedAt).slice(0, 10)}` : ""})\n${body}`;
            }).join("\n\n");
            const inferredLang = ["en", "uk", "ru"].includes(language)
                ? language
                : (/[іїєґ]/i.test(userMessage) ? "uk" : /[а-яё]/i.test(userMessage) ? "ru" : "en");

            const promptText = inferredLang === "en"
                ? `Write a rich, thorough, magazine-grade overview article for the right-hand reader panel in Forma AI Studio (displayed right below the image carousel).

User question: "${String(userMessage || "").slice(0, 300)}"
Main chat answer (keep consistent): "${String(assistantReply || "").slice(0, 1200)}"

Verified sources:
${digest.slice(0, 7200)}

STRICT RULES:
1. Write 100% in ENGLISH (headings, paragraphs, bullet points). NEVER switch to Russian.
2. WRITE IN YOUR OWN WORDS: DO NOT copy-paste raw Steam descriptions, "AppID:" metadata lines, or raw scraped UI text verbatim. Paraphrase cleanly like a knowledgeable human editor.
3. Rely ONLY on verified facts from the sources above — never invent or guess gameplay, dates, studios, prices, or metrics.
4. Make the article genuinely rich and informative (~400–650 words): split into **4–6 meaningful thematic ### sections** tailored to the subject (e.g., Concept & Story/Overview, Core Mechanics or Architecture, Key Features & Details, Interesting Facts & Nuances, Specs/Requirements or Takeaways), with readable paragraphs and concise bullet points.
5. Keep inline citations minimal: use at most 2–3 total source references ([1], [2], [3]) across the ENTIRE article (never put [1] at the end of every bullet point or stack [1][2][3] together). Do NOT include markdown images (![...]) inside the article text.
6. Strict quote & number gate: never invent verbatim quotes ("..."), fake doc blocks (\`\`\`text), or unverified numbers not present in the sources above, and never repeat paragraphs or mix entities.`
                : `Ты пишешь насыщенный, глубокий обзорный материал для правой боковой панели Forma AI Studio (под каруселью изображений).

Запрос пользователя: "${String(userMessage || "").slice(0, 300)}"
Основной ответ в чате (для согласованности): "${String(assistantReply || "").slice(0, 1200)}"

Подтверждённые источники:
${digest.slice(0, 7200)}

СТРОГИЕ ПРАВИЛА:
1. Пиши ЦЕЛИКОМ на ${inferredLang === "uk" ? "украинском" : "русском"} языке (весь текст, подзаголовки и факты; переводи и адаптируй англоязычные сведения естественно).
2. ПЕРЕСКАЗЫВАЙ СВОИМИ СЛОВАМИ: КАТЕГОРИЧЕСКИ ЗАПРЕЩЕНО дословно копировать описания со страниц/Steam или вставлять технические строки вроде "AppID:", сырые списки тегов и куски английского текста.
3. Опирайся ТОЛЬКО на факты из приведённых источников — ничего не выдумывай и не додумывай; если какой-то детали нет в источниках, не придумывай её.
4. Сделай материал по-настоящему информативным и содержательным (примерно 400–650 слов): разбей на **4–6 осмысленных тематических разделов ###** по сути темы (например: «Общая концепция и идея», «Ключевые механики и особенности», «Технические детали и платформы», «Интересные факты и контекст», «Итоги и кому подойдёт»), сочетай живые абзацы и аккуратные маркированные пункты.
5. Не загромождай текст ссылками: ставь суммарно не более 2–3 инлайновых ссылок ([1], [2], [3]) на ВСЮ статью (никогда не ставь [1] в конце каждого пункта списка и не лепи несколько ссылок подряд [1][2]). Не вставляй Markdown-картинки (![...]) внутрь текста — галерея уже показана сверху над статьёй.
6. Жёсткий гейт на цитаты и дубли: запрещено выдумывать прямые цитаты в кавычках, \`\`\`text-блоки «под документацию» или цифры, которых нет в источниках; не дублируй абзацы и не смешивай разные проекты.`;

            const panelModels = [defaultModel, ...getFallbackModels(defaultModel)]
                .filter((m, idx, arr) => m && arr.indexOf(m) === idx && !unavailableModels.has(m));
            let response = null;
            for (const pModel of panelModels) {
                try {
                    response = await runWithKeyPool((c) => c.models.generateContent({
                        model: pModel,
                        contents: promptText,
                        config: {
                            temperature: 0.38,
                            maxOutputTokens: 1800
                        }
                    }));
                    if (String(response?.text || "").trim()) break;
                } catch (mErr) {
                    markModelFailure(pModel, String(mErr?.message || ""));
                }
            }
            const out = String(response?.text || "").replace(/!\[[^\]]*\]\([^)]+\)/g, "").trim();
            return out.slice(0, 9000);
        } catch (err) {
            console.error("Side panel article generation failed:", err?.message || err);
            return "";
        }
    }

    async function extractGroundedClaims({ message = "", formattedSources = "", model = defaultModel, signal = null, timeoutMs = 9500 } = {}) {
        if (!ai || !formattedSources) return null;
        let timer = null;
        try {
            const abortSignal = composeAbortSignal(signal, timeoutMs);
            // Always run Step A on fast lite model so fact extraction finishes in ~1-3s instead of hanging on heavy models
            const extractorModel = /lite/i.test(String(model || "")) ? model : defaultModel;
            const promptText = `You are a strict fact extractor (Step A).
Extract ONLY facts, dates, metrics, technical specs, versions, and entity attributes explicitly supported by the source chunks [S1]..[Sn] below.

User question: "${String(message || "").slice(0, 600)}"

Sources:
${String(formattedSources).slice(0, 14000)}

RULES:
1. EVERY claim MUST reference an exact source_id (like "S1", "S2") and copy a VERBATIM substring from that source chunk into exact_quote (>= 12 characters, exact match).
2. Set is_number_or_version: true if the fact states any digit, percentage, version, price, temperature, protocol, or stat.
3. If two sources give conflicting dates, prices, stats, or versions, record the conflict in "conflicts": pick the newer date and higher "trust" source as newer_claim / newer_source_id, and put the older/lower-trust figure in older_claim / older_source_id.
4. NEVER use memory/prior weights and NEVER fabricate or modify exact_quote strings.
5. Put anything asked by the user that is NOT explicitly stated in [S1]..[Sn] into missing_info.`;

            const apiPromise = runWithKeyPool((c) => c.models.generateContent({
                model: extractorModel,
                contents: promptText,
                config: {
                    temperature: 0.0,
                    responseMimeType: "application/json",
                    responseSchema: FACT_EXTRACTION_SCHEMA,
                    maxOutputTokens: 1800,
                    ...(abortSignal ? { abortSignal } : {})
                }
            }), { signal: abortSignal });
            const timeoutPromise = timeoutMs > 0
                ? new Promise((_, reject) => {
                    timer = setTimeout(() => {
                        const err = new Error(`Step A timed out after ${timeoutMs}ms`);
                        err.name = "TimeoutError";
                        reject(err);
                    }, timeoutMs);
                })
                : null;
            const response = timeoutPromise ? await Promise.race([apiPromise, timeoutPromise]) : await apiPromise;
            const rawText = String(response?.text || "").trim();
            const parsed = JSON.parse(rawText);
            return {
                claims: Array.isArray(parsed?.claims) ? parsed.claims : [],
                conflicts: Array.isArray(parsed?.conflicts) ? parsed.conflicts : [],
                missing_info: Array.isArray(parsed?.missing_info) ? parsed.missing_info.map((x) => String(x || "").trim()).filter(Boolean) : []
            };
        } catch (err) {
            console.warn("Step A claim extraction fallback:", err?.message || err);
            return null;
        } finally {
            if (timer) clearTimeout(timer);
        }
    }

    async function generateCanvasEdit({
        attachments = [],
        code = "",
        language = "html",
        instruction = "",
        history = [],
        chatContext = [],
        responseLanguage = "ru",
        model = "",
        candidateModels = null,
        thinkingBudget = 4096
    } = {}) {
        if (!ai) {
            return { explanation: "Demo mode: Gemini API key is not configured.", updatedCode: "" };
        }
        const safeCode = String(code || "").slice(0, 48_000);
        const safeInstruction = String(instruction || "").trim().slice(0, 2500);
        const langName = responseLanguage === "en" ? "English" : responseLanguage === "uk" ? "Ukrainian" : "Russian";
        const recent = Array.isArray(history)
            ? history.slice(-10).map((m) => `${m.role === "assistant" ? "Canvas AI" : "User"}: ${String(m.text || "").slice(0, 700)}`).join("\n")
            : "";
        const mainChatDigest = Array.isArray(chatContext) && chatContext.length
            ? chatContext.slice(-4).map((m) => `${m.role === "assistant" ? "Assistant" : "User"}: ${String(m.text || "").slice(0, 450)}`).join("\n")
            : "";

        const promptText = `You are a brilliant, insightful, creative Senior Product Designer & Principal Full-Stack Engineer acting as the Canvas Assistant inside Forma AI Studio.
Language for explanation: ${langName}.
Current Canvas language: ${language}.

CRITICAL DIRECTIVES (NON-NEGOTIABLE):
1. STRICT 100% COMPLIANCE WITH EVERY EXPLICIT USER REQUIREMENT:
   - Before writing code, mentally checklist EVERY concrete requirement, feature, removal, label, layout rule, color, number, calculation, or constraint in the user's message and recent dialogue.
   - NEVER ignore "small" details, NEVER stub out logic with TODOs or comments like "// rest here", NEVER revert/drop existing working controls unless requested.
   - Preserve the user's requested UI language/copy accurately.
2. DEEP INTENT & CONSTRAINTS:
   - Understand what the user truly wants behind brief or open-ended prompts ("make it modern", "make it smarter", "improve UX", "fix bugs", "add something cool").
   - Audit the whole file first: spot real state bugs, stale event listeners, missing null/bounds checks, overflow/clipping problems, poor contrast, missing empty states, or sluggish interactions.
   - Resolve vague requests using the actual code and previous corrections. Avoid inventing additional features. Ask a single targeted question when a missing detail changes the outcome.
3. NATURAL CONVERSATIONAL Q&A:
   - If the user ONLY asks a question ("why does X happen?", "explain this code", "what would you improve?") without asking to edit code, answer clearly inside <explanation>...</explanation> and omit <patch> and <full_code>.

${mainChatDigest ? `Recent main chat context (what user originally asked Forma):\n${mainChatDigest}\n\n` : ""}Recent Canvas dialogue:
${recent || "(none)"}

Current code in Canvas editor:
\`\`\`${language}
${safeCode}
\`\`\`

User message:
${safeInstruction}

OUTPUT FORMAT (follow EXACTLY — do NOT wrap the whole response in JSON):
1) Always begin with a structured report (in ${langName}) naming what exact user requests you implemented, bugs fixed, and smart UX touches added:
<explanation>
Your explanation in ${langName} here.
</explanation>

2) Then, if modifying code, choose ONE of the two formats below:
- Option A (Preferred for surgical edits under ~60% of the file): emit one or more <patch> blocks. Copy the SEARCH lines VERBATIM (exact text, multiline indentation, clean formatting):
<patch>
<<<<<<< SEARCH
exact contiguous original lines from Current code
=======
clean multi-line replacement lines
>>>>>>> REPLACE
</patch>

- Option B (When creating from scratch, rewriting >60%, or when code is short <60 lines): emit the ENTIRE complete, runnable file from first line to last line inside <full_code>:
<full_code>
full clean multi-line code here
</full_code>

NEVER minify code onto a single line. Write clean, readable, indented multi-line code.`;

        const rawList = Array.isArray(candidateModels) && candidateModels.length
            ? candidateModels
            : [model || defaultModel, ...getFallbackModels(model || defaultModel)];
        const candidates = rawList.filter((m, idx, arr) => m && arr.indexOf(m) === idx && !unavailableModels.has(m) && !isModelCoolingDown(m));
        if (!candidates.length) candidates.push(model || defaultModel);

        const attachmentParts = [];
        for (const file of Array.isArray(attachments) ? attachments : []) {
            attachmentParts.push({ text: "Reference file: " + JSON.stringify(file.name) });
            if (file.kind === "image" && file.data) attachmentParts.push({ inlineData: { mimeType: file.mimeType, data: file.data } });
            else if (file.kind === "pdf" && file.rawData) attachmentParts.push({ inlineData: { mimeType: "application/pdf", data: file.rawData } });
            else attachmentParts.push({ text: file.text || "(empty)" });
        }
        const resolvedBudget = Number.isFinite(thinkingBudget) ? Math.max(0, Math.min(16384, thinkingBudget)) : 8192;
        let lastErr = null;
        for (const candidateModel of candidates) {
            const isGemma = /^gemma-/i.test(candidateModel);
            const makeConfig = (useThinking) => (isGemma
                ? { temperature: 0.6, maxOutputTokens: 16384 }
                : {
                    temperature: 0.6,
                    maxOutputTokens: 16384,
                    ...(useThinking && resolvedBudget > 0 ? { thinkingConfig: { thinkingBudget: resolvedBudget } } : {})
                });
            const invokeCandidate = async (contents) => {
                try {
                    return await runWithKeyPool((c) => c.models.generateContent({
                        model: candidateModel,
                        contents,
                        config: makeConfig(true)
                    }));
                } catch (thinkErr) {
                    if (/thinking|budget|unsupported|maxOutputTokens/i.test(String(thinkErr?.message || ""))) {
                        return await runWithKeyPool((c) => c.models.generateContent({
                            model: candidateModel,
                            contents,
                            config: makeConfig(false)
                        }));
                    }
                    throw thinkErr;
                }
            };
            try {
                const brief = isGemma ? null : await canvasBrief(
                    opts=>runWithKeyPool(c=>c.models.generateContent({...opts,model:candidateModel})),
                    [...attachmentParts, {text:promptText}],langName);
                if(brief?.mode==="clarify" && brief.question)return {explanation:brief.question,updatedCode:""};
                const taskParts = attachmentParts.length
                    ? [{ role: "user", parts: [...attachmentParts, { text: promptText + "\n" + canvasReportRules + "\nBrief: " + JSON.stringify(brief) }] }]
                    : promptText + "\n" + canvasReportRules + "\nBrief: " + JSON.stringify(brief);
                const response = await invokeCandidate(taskParts);
                const parsed = parseCanvasResponse(response?.text || "");
                if (!parsed) continue;
                let updatedCode = "";
                let explanation = finishCanvasReport(parsed.explanation,brief);
                if(brief?.mode==="answer")return {explanation,updatedCode:""};
                const hasEdits = Array.isArray(parsed.edits) && parsed.edits.length > 0;
                if (hasEdits && safeCode.trim()) {
                    const patched = applyCanvasSearchReplaceEdits(safeCode, parsed.edits);
                    if (patched.applied === parsed.edits.length) {
                        updatedCode = normalizeMultilineCode(patched.code, language);
                    }
                }
                if (!updatedCode && typeof parsed.updatedCode === "string" && parsed.updatedCode.trim()) {
                    updatedCode = normalizeMultilineCode(parsed.updatedCode, language);
                }
                if (!updatedCode && hasEdits && safeCode.trim()) {
                    try {
                        const recoveryPrompt = `Your previous <patch> SEARCH blocks did not match exact lines in the editor.
Re-apply the exact changes requested by the user and output the COMPLETE updated ${language} code inside <full_code>...</full_code> (plus a short <explanation> in ${langName}).

User request: ${safeInstruction}

Current code:
\`\`\`${language}
${safeCode}
\`\`\``;
                        const retryResp = await invokeCandidate(recoveryPrompt);
                        const retryParsed = parseCanvasResponse(retryResp?.text || "");
                        if (retryParsed?.updatedCode && retryParsed.updatedCode.trim()) {
                            updatedCode = normalizeMultilineCode(retryParsed.updatedCode, language);
                            if (retryParsed.explanation) explanation = retryParsed.explanation;
                        } else if (Array.isArray(retryParsed?.edits) && retryParsed.edits.length) {
                            const retriedPatch = applyCanvasSearchReplaceEdits(safeCode, retryParsed.edits);
                            if (retriedPatch.applied === retryParsed.edits.length) {
                                updatedCode = normalizeMultilineCode(retriedPatch.code, language);
                                if (retryParsed.explanation) explanation = retryParsed.explanation;
                            }
                        }
                    } catch {
                        // Keep initial explanation cleanly if recovery fails
                    }
                }
                return {
                    explanation: hasEdits&&!updatedCode ? "Не удалось применить все изменения. Код оставлен без изменений." : finishCanvasReport(explanation,brief) || "Готово.",
                    updatedCode,
                    model: candidateModel
                };
            } catch (err) {
                lastErr = err;
                markModelFailure(candidateModel, String(err?.message || ""));
            }
        }
        return {
            explanation: lastErr ? `Не удалось применить правку: ${String(lastErr.message || "ошибка модели").slice(0, 140)}` : "Не удалось получить ответ от модели.",
            updatedCode: ""
        };
    }

    async function generateSidePanelExtras({ userMessage = "", assistantReply = "", sources = [], language = "ru", intent = {} } = {}) {
        if (!ai || !sources.length) return null;

        const langName = language === "en" ? "English" : language === "uk" ? "Ukrainian" : "Russian";
        const digest = sources.slice(0, 6).map((s, idx) =>
            `[${idx + 1}] ${s.title || s.domain} (${s.domain || ""}${s.publishedAt ? `, ${String(s.publishedAt).slice(0, 10)}` : ""}) url=${s.url || ""}\n${String(s.pageExcerpt || s.snippet || "").replace(/\s+/g, " ").trim().slice(0, 900)}`
        ).join("\n\n");

        const promptText = `Build compact structured side-panel data in ${langName} based ONLY on verified facts below. Never invent facts, dates, or URLs.

User query: "${String(userMessage || "").slice(0, 400)}"
Assistant summary: "${String(assistantReply || "").slice(0, 1000)}"
Requested structures: passport=true, comparison=${Boolean(intent.isComparison)}, timeline=${Boolean(intent.isTimelineWorthy)}, factCheck=${Boolean(intent.isFactCheck)}

Sources:
${digest.slice(0, 6500)}

Instructions:
- ALWAYS populate "passport" with 2 to 6 ultra-concise verified key-value facts about the main subject (e.g., for games: Developer, Release Date, Platforms, Genre, Rating/Price; for devices/software/people/topics: key verified attributes like Creator, Release/Year, Specs, Status). Keep each value short (1-6 words) and ONLY use directly verified facts from sources.
- If comparison=true: populate "comparison" comparing 2 subjects across 4-6 auto-selected key criteria, short pros/cons (up to 3 each), and a short verdict. Leave null if < 2 concrete subjects.
- If timeline=true: populate "timeline" with up to 7 chronological dated milestones [{ date, title, note, url }]. Leave [] if no dated events exist.
- If factCheck=true: populate "factCheck" with up to 6 key claims and verdict status: "confirmed" | "disputed" | "unverified", plus short note & source url. Leave [].`;

        const extrasSchema = {
            type: "OBJECT",
            properties: {
                passport: {
                    type: "ARRAY",
                    items: {
                        type: "OBJECT",
                        properties: {
                            label: { type: "STRING" },
                            value: { type: "STRING" }
                        },
                        required: ["label", "value"]
                    }
                },
                comparison: {
                    type: "OBJECT",
                    nullable: true,
                    properties: {
                        leftName: { type: "STRING" },
                        rightName: { type: "STRING" },
                        criteria: {
                            type: "ARRAY",
                            items: {
                                type: "OBJECT",
                                properties: {
                                    label: { type: "STRING" },
                                    leftValue: { type: "STRING" },
                                    rightValue: { type: "STRING" }
                                },
                                required: ["label", "leftValue", "rightValue"]
                            }
                        },
                        leftPros: { type: "ARRAY", items: { type: "STRING" } },
                        rightPros: { type: "ARRAY", items: { type: "STRING" } },
                        verdict: { type: "STRING" }
                    },
                    required: ["leftName", "rightName", "criteria", "verdict"]
                },
                timeline: {
                    type: "ARRAY",
                    items: {
                        type: "OBJECT",
                        properties: {
                            date: { type: "STRING" },
                            title: { type: "STRING" },
                            note: { type: "STRING" },
                            url: { type: "STRING" }
                        },
                        required: ["date", "title", "note"]
                    }
                },
                factCheck: {
                    type: "ARRAY",
                    items: {
                        type: "OBJECT",
                        properties: {
                            claim: { type: "STRING" },
                            status: { type: "STRING" },
                            note: { type: "STRING" },
                            url: { type: "STRING" }
                        },
                        required: ["claim", "status", "note"]
                    }
                }
            }
        };

        try {
            const response = await runWithKeyPool((c) => c.models.generateContent({
                model: defaultModel,
                contents: promptText,
                config: {
                    temperature: 0.2,
                    responseMimeType: "application/json",
                    responseSchema: extrasSchema,
                    maxOutputTokens: 2048,
                    thinkingConfig: { thinkingBudget: 0 }
                }
            }));
            const parsed = JSON.parse(String(response?.text || "{}"));
            return {
                passport: Array.isArray(parsed?.passport) ? parsed.passport.filter((p) => p?.label && p?.value).slice(0, 6) : [],
                comparison: intent.isComparison && parsed?.comparison?.leftName && parsed?.comparison?.rightName ? parsed.comparison : null,
                timeline: intent.isTimelineWorthy && Array.isArray(parsed?.timeline) ? parsed.timeline.slice(0, 7) : [],
                factCheck: intent.isFactCheck && Array.isArray(parsed?.factCheck) ? parsed.factCheck.slice(0, 6) : []
            };
        } catch {
            return null;
        }
    }

    async function transcribeVoiceAudio({ audioBase64, mimeType = "audio/webm", hintLanguage = "" } = {}) {
        if (!ai) return null;
        const cleanData = typeof audioBase64 === "string" ? audioBase64.replace(/^data:[^;]+;base64,/i, "").trim() : "";
        if (!cleanData || cleanData.length > 8_000_000) return null;
        let cleanMime = String(mimeType || "audio/webm").split(";")[0].trim().toLowerCase();
        if (cleanMime === "audio/mp3") cleanMime = "audio/mpeg";
        if (cleanMime === "audio/x-wav") cleanMime = "audio/wav";
        if (!/^audio\/(webm|ogg|mp4|mpeg|wav|aac|flac)$/i.test(cleanMime)) return null;

        const safeHint = ["ru", "uk", "en"].includes(String(hintLanguage || "").toLowerCase())
            ? String(hintLanguage).toLowerCase()
            : "";
        const candidates = [
            defaultModel,
            ...getFallbackModels(defaultModel)
        ].filter((m, idx, arr) => m && !/^gemma-/i.test(m) && arr.indexOf(m) === idx && !unavailableModels.has(m) && !isModelCoolingDown(m));
        if (!candidates.length) candidates.push(defaultModel);

        const promptText = `Transcribe this short user voice utterance accurately.
The speaker can switch freely at any moment between ONLY three supported languages: Russian ("ru"), Ukrainian ("uk"), and English ("en").
Strict rules:
1. Automatically identify which of the 3 languages ("ru", "uk", "en") is spoken in this audio.
2. Transcribe verbatim in the EXACT spoken language and script (Russian Cyrillic for "ru", Ukrainian Cyrillic with і/ї/є/ґ for "uk", English Latin script for "en").
3. NEVER translate into another language and NEVER transliterate English words into Cyrillic or vice versa.
4. Set language strictly to one of: "ru", "uk", "en".
5. If the audio is silent, breathing, coughing, clicks, or unintelligible background noise without clear spoken words, set isNoiseOrSilence=true and transcript="".${safeHint ? `\nPrevious conversation language hint (override freely if speaker switched languages): ${safeHint}` : ""}`;

        for (const modelId of candidates) {
            try {
                const response = await runWithKeyPool((c) => c.models.generateContent({
                    model: modelId,
                    contents: [{
                        role: "user",
                        parts: [
                            { inlineData: { mimeType: cleanMime, data: cleanData } },
                            { text: promptText }
                        ]
                    }],
                    config: {
                        temperature: 0.0,
                        responseMimeType: "application/json",
                        responseSchema: VOICE_STT_SCHEMA,
                        maxOutputTokens: 512,
                        thinkingConfig: { thinkingBudget: 0 }
                    }
                }));
                const parsed = JSON.parse(String(response?.text || "{}").trim());
                const transcript = String(parsed?.transcript || "").replace(/\s+/g, " ").trim().slice(0, 4000);
                const isNoiseOrSilence = parsed?.isNoiseOrSilence === true || transcript.length < 2;
                const modelLang = ["ru", "uk", "en"].includes(String(parsed?.language || "").toLowerCase())
                    ? String(parsed.language).toLowerCase()
                    : safeHint;
                const language = detectSupportedVoiceLang(transcript, modelLang);
                return {
                    transcript: isNoiseOrSilence ? "" : transcript,
                    language,
                    isNoiseOrSilence
                };
            } catch (err) {
                const msg = String(err?.message || "");
                markModelFailure(modelId, msg);
            }
        }
        return null;
    }

    async function generateParallelHypotheses({ message = "", recentHistory = [], model = defaultModel, signal = null, timeoutMs = 4500 } = {}) {
        if (!pool.length || !message) return "";
        const abortSignal = composeAbortSignal(signal, timeoutMs);
        const fastModel = /lite/i.test(String(model || "")) ? model : defaultModel;
        const histSnippet = Array.isArray(recentHistory) && recentHistory.length
            ? recentHistory.slice(-4).map((m) => `${m.role === "assistant" ? "AI" : "User"}: ${String(m.text || "").slice(0, 220)}`).join("\n")
            : "";
        const baseCtx = `${histSnippet ? `Контекст:\n${histSnippet}\n\n` : ""}Задача:\n${String(message).slice(0, 1800)}`;

        const runBranch = (slotIdx, rolePrompt) => {
            const slot = pool[slotIdx % pool.length];
            return slot.client.models.generateContent({
                model: fastModel,
                contents: `${rolePrompt}\n\n${baseCtx}`,
                config: {
                    temperature: 0.35,
                    maxOutputTokens: 480,
                    ...(abortSignal ? { abortSignal } : {})
                }
            }).then((r) => String(r?.text || "").trim()).catch((err) => {
                const errMsg = String(err?.message || "");
                if (isKeyRateOrTransientError(errMsg)) markKeySlotFailure(slot, errMsg);
                return "";
            });
        };

        try {
            const [branchA, branchB] = await Promise.all([
                runBranch(0, "ВЕТКА А (Оптимальный путь): кратко (4-6 буллитов) предложи самое точное, структурированное и практичное решение задачи."),
                runBranch(pool.length > 1 ? 1 : 0, "ВЕТКА Б (Контраргументы и крайние случаи): кратко (4-6 буллитов) найди скрытые подвохи, альтернативный взгляд, риски и неочевидные ограничения задачи.")
            ]);
            if (!branchA && !branchB) return "";
            return [
                "ПАРАЛЛЕЛЬНЫЙ СИНТЕЗ ДВУХ ПОДХОДОВ (используй лучшее из обеих веток, не пересказывая этот блок дословно):",
                branchA ? `Подход А:\n${branchA}` : "",
                branchB ? `Подход Б (риски и альтернативы):\n${branchB}` : ""
            ].filter(Boolean).join("\n\n");
        } catch {
            return "";
        }
    }

    async function critiqueAndReviseDraft({ message = "", draftReply = "", formattedSources = "", model = defaultModel, signal = null, timeoutMs = 4800 } = {}) {
        if (!pool.length || !draftReply || draftReply.length < 260) return null;
        const abortSignal = composeAbortSignal(signal, timeoutMs);
        const critiqueModel = /lite/i.test(String(model || "")) ? model : defaultModel;
        const critiqueSchema = {
            type: Type.OBJECT,
            properties: {
                hasCriticalIssue: { type: Type.BOOLEAN },
                flawSummary: { type: Type.STRING },
                revisedReply: { type: Type.STRING }
            },
            required: ["hasCriticalIssue", "flawSummary", "revisedReply"]
        };
        const promptText = `Ты скрытый редактор-критик финального ответа. Проверь черновик на РЕАЛЬНЫЕ ошибки:
1. Есть ли логические противоречия или забытые части вопроса пользователя?
2. Если приложены источники ниже — противоречит ли какая-то цифра/дата/имя источникам (или перепутаны старые и новые данные)?
3. Не нарушены ли прямые ограничения пользователя?

Вопрос пользователя: "${String(message || "").slice(0, 700)}"
${formattedSources ? `\nПроверенные источники:\n${String(formattedSources).slice(0, 5500)}\n` : ""}
Черновик ответа:
${String(draftReply).slice(0, 8000)}

ПРАВИЛА:
- Если черновик в целом точный и без серьёзных изъянов — верни {"hasCriticalIssue":false,"flawSummary":"","revisedReply":""}.
- Меняй ответ ТОЛЬКО при реальном косяке (не переписывай стиль просто ради переписывания и НЕ выдумывай новые URL/цифры, которых нет в источниках).
- ОБЯЗАТЕЛЬНО сохраняй весь объём, структуру, списки, таблицы и все Markdown-изображения (![...](...)) исходного черновика — никогда не сжимай длинный ответ в короткую сводку.`;

        try {
            const response = await runWithKeyPool((c) => c.models.generateContent({
                model: critiqueModel,
                contents: promptText,
                config: {
                    temperature: 0.1,
                    responseMimeType: "application/json",
                    responseSchema: critiqueSchema,
                    maxOutputTokens: 3200,
                    ...(abortSignal ? { abortSignal } : {})
                }
            }), { signal: abortSignal });
            const parsed = JSON.parse(String(response?.text || "{}"));
            const revisedText = typeof parsed?.revisedReply === "string" ? parsed.revisedReply.trim() : "";
            const draftImgCount = (draftReply.match(/!\[[^\]]*\]\([^)]+\)/g) || []).length;
            const revisedImgCount = (revisedText.match(/!\[[^\]]*\]\([^)]+\)/g) || []).length;
            const minAcceptedLen = draftReply.length >= 600 ? Math.floor(draftReply.length * 0.65) : 80;
            if (parsed?.hasCriticalIssue === true && revisedText.length >= minAcceptedLen && revisedImgCount >= draftImgCount) {
                return {
                    flawSummary: String(parsed.flawSummary || "").trim(),
                    revisedReply: revisedText
                };
            }
            return null;
        } catch {
            return null;
        }
    }

    async function inspectSearchVisualEvidence(query = "", imageUrls = [], { signal = null, timeoutMs = 4200 } = {}) {
        if (!pool.length || !Array.isArray(imageUrls) || !imageUrls.length) return null;
        const candidates = imageUrls.filter((u) => typeof u === "string" && /^https:\/\//i.test(u)).slice(0, 2);
        if (!candidates.length) return null;
        const abortSignal = composeAbortSignal(signal, timeoutMs);
        try {
            const fetchedParts = [];
            const inspectedUrls = [];
            await Promise.all(candidates.map(async (url) => {
                const ctrl = new AbortController();
                const timer = setTimeout(() => ctrl.abort(), 1800);
                try {
                    const resp = await safeFetchWithRedirects(url, {
                        allowHttp: false, maxBytes: 1800000, timeoutMs: 1800, maxRedirects: 1,
                        fetchImpl: (u,o) => fetch(u,{...o,signal:AbortSignal.any([o.signal,ctrl.signal,abortSignal].filter(Boolean))}),
                        headers: { "User-Agent": "Mozilla/5.0", Accept: "image/*" }
                    });
                    if (!resp.ok) return;
                    const ct = String(resp.headers.get("content-type") || "").toLowerCase();
                    if (!/^image\/(?:jpeg|jpg|png|webp)$/.test(ct.split(";")[0].trim())) return;
                    const len = Number(resp.headers.get("content-length") || 0);
                    if (len > 1_800_000) return;
                    const buf = Buffer.from(resp.buffer);
                    if (!buf.length || buf.length > 1_800_000 || buf.length < 4000) return;
                    fetchedParts.push({ inlineData: { mimeType: ct.split(";")[0].trim(), data: buf.toString("base64") } });
                    inspectedUrls.push(url);
                } catch {} finally {
                    clearTimeout(timer);
                }
            }));
            if (!fetchedParts.length) return null;
            const response = await runWithKeyPool((c) => c.models.generateContent({
                model: defaultModel,
                contents: [{
                    role: "user",
                    parts: [
                        { text: `Внимательно прочитай текст, таблицы характеристик, системные требования, графики, цены и подписи интерфейса на прикреплённых изображениях для запроса "${String(query || "").slice(0, 250)}".\nВыпиши ТОЛЬКО реально видимые на изображениях факты, значения, даты и названия без догадок. Если полезного текста/данных нет — верни пустую строку.` },
                        ...fetchedParts
                    ]
                }],
                config: {
                    temperature: 0.0,
                    maxOutputTokens: 600,
                    ...(abortSignal ? { abortSignal } : {})
                }
            }), { signal: abortSignal });
            const text = String(response?.text || "").trim();
            if (!text || text.length < 25) return null;
            return { text: text.slice(0, 2000), inspectedUrls };
        } catch {
            return null;
        }
    }

    async function indexChatMemorySummary({ title = "", messages = [] } = {}) {
        if (!pool.length || !Array.isArray(messages) || messages.length < 2) return null;
        const snippet = messages
            .slice(-14)
            .map((m) => `${m.role === "assistant" ? "AI" : "User"}: ${String(m.text || "").replace(/\s+/g, " ").slice(0, 360)}`)
            .join("\n");
        const indexSchema = {
            type: Type.OBJECT,
            properties: {
                summary: { type: Type.STRING },
                tags: { type: Type.ARRAY, items: { type: Type.STRING } },
                entities: { type: Type.ARRAY, items: { type: Type.STRING } }
            },
            required: ["summary", "tags", "entities"]
        };
        try {
            const response = await runWithKeyPool((c) => c.models.generateContent({
                model: defaultModel,
                contents: `Сделай краткий поисковый индекс диалога «${String(title || "").slice(0, 80)}» для будущего поиска по смыслу:
- summary: 1-2 коротких предложения о сути диалога и главном решении.
- tags: 3-6 ключевых тегов/тем.
- entities: конкретные названия технологий, игр, файлов, API или объектов.

Диалог:
${snippet.slice(0, 4200)}`,
                config: {
                    temperature: 0.1,
                    responseMimeType: "application/json",
                    responseSchema: indexSchema,
                    maxOutputTokens: 280
                }
            }));
            const parsed = JSON.parse(String(response?.text || "{}"));
            return {
                summary: String(parsed?.summary || "").trim().slice(0, 500),
                tags: Array.isArray(parsed?.tags) ? parsed.tags.map((t) => String(t || "").trim()).filter(Boolean).slice(0, 6) : [],
                entities: Array.isArray(parsed?.entities) ? parsed.entities.map((e) => String(e || "").trim()).filter(Boolean).slice(0, 8) : []
            };
        } catch {
            return null;
        }
    }

    async function compactConversationHistory({ previousSummary = "", olderMessages = [] } = {}) {
        if (!pool.length || !Array.isArray(olderMessages) || !olderMessages.length) return previousSummary || "";
        const block = olderMessages
            .map((m) => `${m.role === "assistant" ? "Forma" : "Пользователь"}: ${String(m.text || "").replace(/\s+/g, " ").slice(0, 700)}`)
            .join("\n");
        try {
            const response = await runWithKeyPool((c) => c.models.generateContent({
                model: defaultModel,
                contents: `Сожми раннюю часть длинного диалога в плотный рабочий конспект (для внутренней памяти модели, не для показа пользователю).
Сохрани ВСЕ важные решения, имена переменных/файлов, ограничения пользователя, стек, цифры и установленные факты. Ничего не выдумывай.
${previousSummary ? `\nПредыдущий конспект:\n${previousSummary}\n` : ""}
Новые старые реплики:
${block.slice(0, 8000)}

Выдай компактный список фактов (до 1500 символов):`,
                config: { temperature: 0.1, maxOutputTokens: 520 }
            }));
            const out = String(response?.text || "").trim();
            return out ? out.slice(0, 2200) : previousSummary;
        } catch {
            return previousSummary;
        }
    }

    return {
        defaultModel,
        isConfigured,
        getKeyPoolSize,
        isModelCoolingDown,
        isModelUnavailable,
        markModelFailure,
        isGoogleSearchAllowed,
        markGoogleSearchCooldown,
        isUrlContextAllowed,
        markUrlContextCooldown,
        supportsServerWebTools,
        getCachedAvailableModels,
        verifyAvailableModels,
        selectOptimalResources,
        buildThinkingConfigs,
        getCandidateQueue,
        getFallbackModels,
        openChatStream,
        decideSearchNeed,
        planResearchQueries,
        extractSearchQueriesFromImage,
        identifyResearchGaps,
        runAgentToolLoop,
        generateSearchQueries,
        extractGroundedClaims,
        generateParallelHypotheses,
        critiqueAndReviseDraft,
        inspectSearchVisualEvidence,
        indexChatMemorySummary,
        compactConversationHistory,
        generateSidePanelArticle,
        generateSidePanelExtras,
        interfaceGenerate:options=>runWithKeyPool(c=>c.models.generateContent(options)),
        generateCanvasEdit,
        generateTitle,
        synthesizeUserMemory,
        rebuildUserMemory,
        transcribeVoiceAudio
    };
}
