# Integration Guide — Customizing & Embedding Forma

Forma AI Studio is designed so you can swap the LLM provider, storage layer, or branding in minutes without untangling UI code.

---

## 1. Environment Configuration (`.env`)

| Variable | Default | Purpose |
| --- | --- | --- |
| `GEMINI_API_KEY` | *(empty = Demo mode)* | Google AI Studio API key |
| `GEMINI_MODEL` | `gemini-3.5-flash-lite` | Default fallback model |
| `FORMA_HOST` | `127.0.0.1` | Bind host (`0.0.0.0` for containers/VPS) |
| `FORMA_PORT` | `4000` | HTTP port |
| `FORMA_DATA_DIR` | `./data` | Directory for `accounts.sqlite`, `chats.json`, and `uploads/` |
| `FORMA_ENABLE_LOCAL_EXEC` | `true` (dev) / `false` (`NODE_ENV=production`) | Enables/disables `/api/code/sessions` local compiler execution |

---

## 2. Swapping the LLM Provider (`src/services/llm-service.js`)

All LLM calls, model routing, quota cooldowns, title generation, and memory synthesis are isolated inside `src/services/llm-service.js`.

To plug in **OpenAI, Anthropic, Groq, OpenRouter, or local Ollama**:
1. Implement the same interface returned by `createLlmService()` in `src/services/llm-service.js`:
   - `isConfigured()`
   - `verifyAvailableModels({ force })`
   - `getCachedAvailableModels()`
   - `selectOptimalResources(...)`
   - `openChatStream({ model, contents, systemInstruction, thinkingConfig, useGoogleSearch })` — yield chunks with `candidates[0].content.parts` (or `chunk.text`)
   - `generateTitle(message, model)`
   - `generateSearchQueries(message)`
   - `synthesizeUserMemory(...)` / `rebuildUserMemory(...)`
2. No changes are needed in the frontend (`public/`) or Express routes (`src/server/gemini-studio.js`).

---

## 3. Swapping Chat Storage (`loadChats` / `saveChats`)

By default, user accounts live in SQLite (`data/accounts.sqlite`) and chat histories live in `data/chats.json` behind `loadChats(userId)` and `saveChats(userId, chats)` in `src/server/gemini-studio.js`.
To migrate to PostgreSQL, MongoDB, or Redis, replace only those two async functions while keeping the `{ id, title, pinned, createdAt, updatedAt, messages }` shape.

---

## 4. Production / SaaS Deployment Checklist

1. Set `NODE_ENV=production` (automatically disables local OS code execution and returns `403` on `/api/code/sessions`, while keeping isolated browser HTML previews `/api/code/preview` enabled).
2. Put Forma behind HTTPS (Nginx / Caddy / Cloudflare) and set `FORMA_HOST=127.0.0.1` or `0.0.0.0`.
3. Back up `FORMA_DATA_DIR` (`accounts.sqlite`, `chats.json`, `uploads/`).
4. Run `npm test` in CI before deploying.
