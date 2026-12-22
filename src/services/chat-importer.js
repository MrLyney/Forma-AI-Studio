/**
 * Multi-format conversation importer for ChatGPT (conversations.json),
 * Claude exports, and native Forma JSON backups.
 */
import { randomUUID } from "node:crypto";

function extractChatGptMappingMessages(mapping) {
    if (!mapping || typeof mapping !== "object") return [];
    const nodes = Object.values(mapping);
    const roots = nodes.filter((n) => !n?.parent || !mapping[n.parent]);
    // Traverse preferring last child branch at each step
    const visited = new Set();
    const collected = [];
    let cur = roots[0] || nodes[0];
    while (cur && !visited.has(cur.id)) {
        visited.add(cur.id);
        const msg = cur.message;
        const role = msg?.author?.role;
        if ((role === "user" || role === "assistant") && msg?.content) {
            let text = "";
            if (Array.isArray(msg.content.parts)) {
                text = msg.content.parts
                    .map((p) => (typeof p === "string" ? p : (p?.text || "")))
                    .filter(Boolean)
                    .join("\n")
                    .trim();
            } else if (typeof msg.content.text === "string") {
                text = msg.content.text.trim();
            }
            if (text) {
                collected.push({
                    role: role === "assistant" ? "assistant" : "user",
                    text: text.slice(0, 32000)
                });
            }
        }
        const children = Array.isArray(cur.children) ? cur.children : [];
        const nextId = children.at(-1);
        cur = nextId ? mapping[nextId] : null;
    }
    return collected;
}

export function parseExternalConversationsPayload(payload) {
    const rawList = Array.isArray(payload)
        ? payload
        : Array.isArray(payload?.chats)
            ? payload.chats
            : Array.isArray(payload?.conversations)
                ? payload.conversations
                : (payload && typeof payload === "object" && (payload.mapping || payload.chat_messages || payload.messages))
                    ? [payload]
                    : [];

    const normalized = [];
    for (const item of rawList.slice(0, 200)) {
        if (!item || typeof item !== "object") continue;
        let messages = [];

        if (Array.isArray(item.messages)) {
            messages = item.messages
                .map((m) => ({
                    role: (m?.role === "assistant" || m?.role === "model") ? "assistant" : "user",
                    text: String(m?.text || m?.content || "").trim().slice(0, 32000)
                }))
                .filter((m) => m.text);
        } else if (Array.isArray(item.chat_messages)) {
            // Claude JSON format
            messages = item.chat_messages
                .map((m) => {
                    const text = typeof m?.text === "string"
                        ? m.text
                        : Array.isArray(m?.content)
                            ? m.content.map((c) => c?.text || "").filter(Boolean).join("\n")
                            : "";
                    return {
                        role: (m?.sender === "assistant" || m?.role === "assistant") ? "assistant" : "user",
                        text: String(text || "").trim().slice(0, 32000)
                    };
                })
                .filter((m) => m.text);
        } else if (item.mapping && typeof item.mapping === "object") {
            // ChatGPT JSON format
            messages = extractChatGptMappingMessages(item.mapping);
        }

        if (!messages.length) continue;

        const rawTitle = String(item.title || item.name || messages[0].text.slice(0, 48) || "Импортированный диалог")
            .replace(/\s+/g, " ")
            .trim()
            .slice(0, 80);
        const rawTs = item.updatedAt || (item.update_time ? item.update_time * 1000 : 0) || (item.updated_at ? Date.parse(item.updated_at) : 0) || Date.now();
        const updatedAt = Number.isFinite(Number(rawTs)) && Number(rawTs) > 0 ? Number(rawTs) : Date.now();

        normalized.push({
            id: randomUUID(),
            title: rawTitle || "Импортированный диалог",
            messages: messages.slice(-120),
            updatedAt,
            pinned: Boolean(item.pinned)
        });
    }
    return normalized;
}
