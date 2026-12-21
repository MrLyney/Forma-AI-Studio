# API Reference — Forma AI Studio

All `/api/*` endpoints return JSON (except `/api/chat` and `/api/code/sessions/:id/events`, which stream **Server-Sent Events**). State-changing requests enforce same-origin `Origin`/`Referer` checks.

---

## Health & Models

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Returns `{ status, mode, model, localCodeExec }` |
| `GET` | `/api/models` | Auth | Lists verified Gemini models (`?force=1` bypasses 10-min cache) |

---

## Authentication & User Profile

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/auth/session` | Public | Current user/guest session and preferences |
| `POST` | `/api/auth/register` | Public | Create account (`email`, `username`, `dateOfBirth`, `password`) |
| `POST` | `/api/auth/login` | Public | Sign in (`email`, `password`), sets `HttpOnly` session cookie |
| `POST` | `/api/auth/logout` | Public | Clear session cookie |
| `PATCH` | `/api/auth/preferences` | Auth | Update UI theme, language, model, memory toggles |

---

## Chats & AI Streaming

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/chats` | Auth | List user's chats |
| `POST` | `/api/chats` | Auth | Create a new chat |
| `PATCH` | `/api/chats/:id` | Auth | Rename, pin, or update chat metadata |
| `DELETE` | `/api/chats/:id` | Auth | Delete a specific chat |
| `DELETE` | `/api/chats` | Auth | Delete all chats and user uploads |
| `POST` | `/api/chat` | Auth | Send message (+ `attachments[]`, `model`, `thinkingStrength`, `showThinking`, `stream: true`) |

### SSE Events on `POST /api/chat`
- `routing`: `{ model, thinkingStrength, autoModel, autoStrength, reason }`
- `status`: `{ task, label }` (`thinking`, `search`, `continuing`)
- `thought`: `{ text, durationMs }`
- `chunk`: `{ text }`
- `done`: `{ mode, model, reply, thoughts, thoughtDurationMs, sources, images, offers, chat, incomplete }`
- `error`: `{ error }`

---

## Memory & Attachments

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/api/memory/synthesize` | Auth | Incrementally update long-term user memory after a turn |
| `POST` | `/api/memory/rebuild` | Auth | Rebuild full long-term memory across all saved chats |
| `POST` | `/api/attachments/preview` | Auth | Extract preview text/summary for uploaded PDF/DOCX/XLSX/code files |
| `GET` | `/uploads/:filename` | Auth | Serve persisted chat image attachments |

---

## Code Execution & HTML Preview

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/api/code/preview` | User | Store HTML snippet (`{ html }`) and return `{ url: "/sandbox/preview/:id" }` |
| `GET` | `/sandbox/preview/:id` | Public (opaque iframe) | Serve isolated HTML preview with `SANDBOX_PREVIEW_CSP` |
| `POST` | `/api/code/sessions` | Loopback + Local Exec | Start interactive terminal session (`{ language, source }`) |
| `GET` | `/api/code/sessions/:id/events` | Loopback + Local Exec | Stream `output`, `status`, and `done` SSE events |
| `POST` | `/api/code/sessions/:id/input` | Loopback + Local Exec | Send `stdin` line to running process |
| `DELETE` | `/api/code/sessions/:id` | Loopback + Local Exec | Terminate running process |
