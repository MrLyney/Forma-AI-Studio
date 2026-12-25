import {createSimpleProvider} from "./simple.js";
import { createHttpProvider } from "./http.js";
import { createLlmService } from "../services/llm-service.js";

const endpoints = {
    openai:"https://api.openai.com/v1",
    ollama:"http://127.0.0.1:11434/v1",
    openrouter:"https://openrouter.ai/api/v1",
    anthropic:"https://api.anthropic.com/v1",
    deepseek:"https://api.deepseek.com/v1",
    custom:""
};
const labels = {openai:"OpenAI", anthropic:"Claude", openrouter:"OpenRouter", deepseek:"DeepSeek",
    ollama:"Ollama", gemini:"Gemini", simple:"JSON", custom:"Custom", demo:"Demo"};
const validId = /^[a-zA-Z0-9][a-zA-Z0-9_.:/@+-]{0,199}$/;
const geminiId = /^(?:gemini|gemma|learnlm)-[a-zA-Z0-9][a-zA-Z0-9._-]{0,100}$/;

export function createRuntime(env = process.env, adapter = null) {
    const provider = (env.AI_PROVIDER || "gemini").trim().toLowerCase();
    if (!Object.hasOwn(labels,provider)) throw Error("Unsupported AI_PROVIDER: " + provider);
    const google = provider === "gemini";
    const demo = provider === "demo";
    const model = env.AI_MODEL?.trim() || (google ? env.GEMINI_MODEL || "gemini-3.5-flash-lite" : demo ? "demo" : "");
    const models = [...new Set([model,...(env.AI_MODELS || "").split(",").map(s=>s.trim()).filter(Boolean)])];
    if (models.some(id=>id === "auto" || !validId.test(id) || (google && !geminiId.test(id)))) {
        throw Error("Set AI_MODEL and optional comma-separated AI_MODELS to valid model IDs.");
    }
    const key = (google ? env.GEMINI_API_KEY || env.AI_API_KEY : env.AI_API_KEY) || "";
    const accepts = id => typeof id === "string" && (google && !env.AI_MODELS ? geminiId.test(id) : models.includes(id));
    const timeoutMs = Number(env.AI_TIMEOUT_MS || 120000);
    if (!Number.isInteger(timeoutMs) || timeoutMs < 1000 || timeoutMs > 600000) throw Error("AI_TIMEOUT_MS must be 1000–600000");
    if (!google && !demo && !adapter) {
        const baseUrl = env.AI_BASE_URL || endpoints[provider];
        if (!baseUrl) throw Error("Set AI_BASE_URL to the API root including the version path.");
        const url = new URL(baseUrl);
        if (!["http:","https:"].includes(url.protocol) || url.search || url.hash || url.username || url.password) {
            throw Error("AI_BASE_URL must be an HTTP(S) API root without credentials, query or fragment.");
        }
        if (!key && !["custom","ollama","simple"].includes(provider)) throw Error("Set AI_API_KEY for " + provider);
        const create = provider === "simple" ? createSimpleProvider : createHttpProvider;
        adapter = create({baseUrl,apiKey:key,provider,timeoutMs});
    }
    const service = createLlmService({apiKey:key,defaultModel:model,modelNamePattern:{test:accepts},
        adapter, fixedModels:!google || env.AI_MODELS ? models : null, timeoutMs, disabled:demo});
    const mode = service.isConfigured() ? provider : "demo";
    return {provider:mode, label:labels[mode], model, accepts, service,
        thinking:google && service.isConfigured(), vision:env.AI_VISION === "true" ||
            (env.AI_VISION !== "false" && (google || provider === "anthropic"))};
}
