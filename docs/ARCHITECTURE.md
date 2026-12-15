# Architecture Overview — Forma AI Studio

Forma AI Studio is built as a **modular Node.js (ESM) monolith** with clean separation between transport/HTTP (`gemini-studio.js`), LLM orchestration (`services/llm-service.js`), live web/weather grounding (`web-search.js`), document parsing (`file-extractor.js`), and the client UI (`public/`).

There is no frontend build step or external database server required — everything starts with a single `node gemini-studio.js` process.

---

## 1. High-Level Module Map

```
forma-ai/
├── gemini-studio.js          # Express 5 HTTP server, auth, SQLite storage, SSE & code-runner routes
├── services/
│   └── llm-service.js        # Decoupled LLM/Gemini SDK client, auto-routing, cooldowns, memory synthesis
├── web-search.js             # Live search, GitHub API reader, Jina fallback, weather, URL safety
├── file-extractor.js         # Text/table extraction for PDF, DOCX, XLSX, IPYNB, CSV & code files
├── public/
│   ├── gemini-client.js      # Chat state, SSE streaming, Markdown/math/code cards, sandbox runner UI
│   ├── ag-ui.js              # Model selector, thinking strength slider, toast/dropzone interactions
│   ├── forma-3d.js           # Three.js welcome stage scenes
│   ├── settings.js           # Settings modal, theme switcher, language & memory management
│   ├── settings-neural-3d.js # Three.js 3D neural memory topology graph
│   ├── accounts.js           # Login/register/guest modal flows
│   ├── i18n.js               # RU / UK / EN runtime translations
│   └── *.css                 # Responsive design tokens, dark/light/accent themes, code runner styles
└── test/
    ├── file-extractor.test.js
    ├── llm-service.test.js
    ├── security.test.js
    └── web-search.test.js
```

---

## 2. End-to-End Request & Data Flow (UI → LLM → UI)

```mermaid
sequenceDiagram
    actor User
    participant UI as Browser UI (gemini-client.js)
    participant API as Express Server (gemini-studio.js)
    participant Ground as web-search.js / file-extractor.js
    participant LLM as services/llm-service.js
    participant Gemini as Gemini API

    User->>UI: Sends prompt (+ optional files / URLs)
    UI->>API: POST /api/chat (cookie auth + JSON body)
    API->>API: Auth, CSRF origin check, rate limit, attachment parse
    API->>LLM: selectOptimalResources(prompt, files, models)
    LLM-->>API: { model, thinkingStrength, reason }

    alt Weather / URL / Live Web needed
        API->>Ground: fetchLiveWeather() + performLiveWebSearch()
        Ground-->>API: Grounded sources, GitHub/page excerpts, images
    end

    API-->>UI: SSE event: routing (selected model & tier)
    API->>LLM: openChatStream({ model, contents, systemInstruction, thinkingConfig })
    LLM->>Gemini: models.generateContentStream(...)

    loop Streaming tokens
        Gemini-->>LLM: thought / text chunks + groundingMetadata
        LLM-->>API: chunk
        API-->>UI: SSE event: thought / chunk / status
    end

    API->>API: Persist chat history (data/chats.json) + resolve offers/images
    API-->>UI: SSE event: done { reply, sources, images, chat }
    UI->>UI: Render Markdown, KaTeX, code cards, file cards & scroll button
```

---

## 3. Isolated Code Execution & HTML Preview Architecture

Forma supports two completely separate execution paths:

1. **Interactive HTML/CSS/JS/SVG Preview (`/api/code/preview` → `/sandbox/preview/:id`)**
   - Client builds the self-contained HTML document (with a `console.log` → `parent.postMessage` bridge) and `POST`s it to `/api/code/preview`.
   - Server stores it in an in-memory TTL store (`codePreviewStore`, 15 min expiry) and returns `/sandbox/preview/<uuid>`.
   - `<iframe class="code-preview">` loads `/sandbox/preview/<uuid>` with `sandbox="allow-scripts allow-forms allow-modals allow-popups"` (**omitting `allow-same-origin`**).
   - Server serves `/sandbox/preview/*` with `X-Frame-Options: SAMEORIGIN` and a dedicated `SANDBOX_PREVIEW_CSP` (`script-src 'unsafe-inline' 'unsafe-eval'`, `connect-src 'none'`, `frame-ancestors 'self'`).
   - Result: inline scripts, buttons, and forms run inside an opaque origin with **zero access** to parent DOM, cookies, or local network.

2. **Multi-Language Terminal Runner (`/api/code/sessions`)**
   - Protected by `ENABLE_LOCAL_CODE_EXEC` (automatically `false` when `NODE_ENV=production` for SaaS deployments) and loopback IP enforcement.
   - Maps 25+ languages via `CODE_RUNNER_SPECS` (Python, TypeScript, Node.js, C, C++, C#, Java, Rust, Go, PHP, Ruby, Kotlin, Swift, Dart, Scala, Lua, Perl, R, Julia, Elixir, Haskell, Zig, Bash, PowerShell, SQL).
   - Runs locally via `spawn()` in an isolated temp directory with sanitized environment variables (API keys/secrets stripped) and SSE output streaming + interactive `stdin`.
   - If the local compiler/runtime is missing (`ENOENT` / Windows Store stub), automatically falls back to the Wandbox cloud sandbox API.

---

## 4. Persistence & Security Boundaries

- **Accounts & Sessions (`data/accounts.sqlite`)**: Node's built-in `node:sqlite` (`DatabaseSync` with WAL mode and `PRAGMA foreign_keys = ON`). Passwords hashed with `scrypt` + per-user random salt and compared with `timingSafeEqual`. Sessions stored as SHA-256 token hashes in `HttpOnly; SameSite=Strict` cookies.
- **Chat Storage (`data/chats.json`)**: Serialized through an async write queue (`writeQueue`) and atomic temp-file rename.
- **Security Headers & CSRF**: Strict `Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, same-origin `Origin`/`Referer` checks on state-changing routes, and per-IP/user rate limits on auth and AI endpoints.
