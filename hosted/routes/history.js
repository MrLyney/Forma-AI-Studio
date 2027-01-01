import {parseExternalConversationsPayload} from "../services/chat-importer.js";
import { randomUUID } from "node:crypto";
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function sanitizeImportedChat(source) {
    if (!source || typeof source.id !== "string" || !/^[a-zA-Z0-9_-]{1,80}$/.test(source.id)) return null;
    const messages = Array.isArray(source.messages)
        ? source.messages
            .filter((message) => message && ["user", "assistant"].includes(message.role) && typeof message.text === "string")
            .slice(-500)
            .map((message) => ({ role: message.role, text: message.text.slice(0, 12000) }))
        : [];
    return {
        id: source.id,
        title: typeof source.title === "string" ? source.title.trim().slice(0, 80) || "Новый диалог" : "Новый диалог",
        pinned: source.pinned === true,
        messages,
        createdAt: Number(source.createdAt) || Date.now(),
        updatedAt: Number(source.updatedAt) || Date.now()
    };
}

export function registerHistory(app,{loadChats,updateChats}) {
function applyStopToChatMessages(chat, { message = "", partialText = "", continuation = false, voiceInput = false } = {}) {
    if (!chat || !Array.isArray(chat.messages)) return null;
    const cleanMessage = typeof message === "string" ? message.trim().slice(0, 12000) : "";
    const cleanPartial = typeof partialText === "string" ? partialText.slice(0, 50000) : "";
    const last = chat.messages.at(-1);
    const prev = chat.messages.at(-2);
    if (continuation) {
        if (last?.role === "assistant") {
            if (cleanPartial && !last.text.endsWith(cleanPartial)) {
                last.text += cleanPartial;
            }
            last.incomplete = true;
        }
    } else if (
        last?.role === "assistant"
        && last.incomplete === true
        && (!cleanMessage || (prev?.role === "user" && prev.text === cleanMessage))
    ) {
        if (cleanPartial.trim() && cleanPartial.length > String(last.text || "").length) {
            last.text = cleanPartial;
        }
        if (voiceInput && prev?.role === "user") prev.voiceInput = true;
    } else {
        if (cleanMessage && !(last?.role === "user" && last.text === cleanMessage)) {
            chat.messages.push({ role: "user", text: cleanMessage, attachments: [], ...(voiceInput ? { voiceInput: true } : {}) });
        } else if (voiceInput && last?.role === "user" && last.text === cleanMessage) {
            last.voiceInput = true;
        }
        if (cleanPartial.trim()) {
            chat.messages.push({ role: "assistant", text: cleanPartial, incomplete: true });
        }
    }
    chat.updatedAt = Date.now();
    return chat;
}

app.post("/api/chats/:id/stop", async (req, res) => {
    const chatId = req.params.id;
    if (!UUID_PATTERN.test(chatId)) return res.status(400).json({ error: "Некорректный идентификатор диалога." });
    const message = typeof req.body?.message === "string" ? req.body.message.trim().slice(0, 12000) : "";
    const partialText = typeof req.body?.partialText === "string" ? req.body.partialText.slice(0, 50000) : "";
    const continuation = req.body?.continuation === true;
    const voiceInput = req.body?.voiceInput === true;
    const updatedChat = await updateChats(req.user.id, (chats) => {
        let chat = chats.find((item) => item.id === chatId);
        if(req.body?.createChat===true && !continuation && message){
            if(chat)return chat;
            chat={id:chatId,title:message.slice(0,48),messages:[],createdAt:Date.now(),updatedAt:Date.now()};
            chats.unshift(chat);
        }
        if (!chat) return null;
        return applyStopToChatMessages(chat, { message, partialText, continuation, voiceInput });
    });
    if (!updatedChat) return res.status(404).json({ error: "Диалог не найден." });
    res.json({ chat: updatedChat });
});

app.post("/api/canvas/save", async (req,res) => {
    const {chatId,index,variant,block,revision,original,code} = req.body;
    if (req.user.isGuest || chatId==="incognito" || typeof chatId!=="string" ||
        ![index,variant,block,revision].every(n=>Number.isSafeInteger(n)&&n>=0) ||
        typeof code!=="string" || !code.trim() || code.length>200000 || typeof original!=="string")
        return res.status(400).json({error:"Не удалось сохранить этот блок Canvas."});
    const result=await updateChats(req.user.id,chats=>{
        const chat=chats.find(c=>c.id===chatId);
        const message=chat?.messages[index];
        if(!message || message.text!==original || (message.activeVariant||0)!==variant) return null;
        const key=variant+"-"+block;
        const previous=message.canvasEdits?.[key];
        if(previous?.code===code) return {revision:previous.revision};
        if((previous?.revision||0)!==revision) return null;
        (message.canvasEdits ||= {})[key]={code,revision:revision+1};
        chat.updatedAt=Date.now();
        return {revision:revision+1};
    });
    if(!result)return res.status(409).json({error:"Код изменился в другом окне. Обновите чат перед сохранением."});
    res.json(result);
});

app.get("/api/chats", async (req, res) => {
    try {
        
        const chats = await loadChats(req.user.id);
        res.json(chats.sort((first, second) => Number(second.pinned) - Number(first.pinned) || second.updatedAt - first.updatedAt));
    } catch (error) {
        console.error("Chat history read failed:", error.message);
        res.status(500).json({ error: "Не удалось загрузить историю диалогов." });
    }
});

app.post("/api/chats", async (req, res) => {
    const chat = { id: randomUUID(), title: "Новый диалог", messages: [], createdAt: Date.now(), updatedAt: Date.now() };
    try {
        await updateChats(req.user.id, (chats) => chats.unshift(chat));
        res.status(201).json(chat);
    } catch (error) {
        console.error("Chat creation failed:", error.message);
        res.status(500).json({ error: "Не удалось создать диалог." });
    }
});

app.get("/api/files/index", async (req, res) => {
    if (req.user.isGuest) return res.status(403).json({ error: "Доступ к файлам открыт после входа в аккаунт." });
    try {
        const chats = await loadChats(req.user.id);
        const chatFiles = [];
        const seenKeys = new Set();
        for (const chat of chats) {
            for (const msg of (chat.messages || [])) {
                for (const att of (msg.attachments || [])) {
                    if (!att?.name) continue;
                    const key = `${chat.id}:${att.name}`;
                    if (seenKeys.has(key)) continue;
                    seenKeys.add(key);
                    chatFiles.push({
                        name: att.name,
                        kind: att.kind || "code",
                        size:att.size,attachedAt:att.attachedAt,
                        language: att.language || "",
                        chatId: chat.id,
                        chatTitle: chat.title || "Диалог",
                        hasText: typeof att.text === "string" && att.text.length > 0,
                        text: typeof att.text === "string" ? att.text.slice(0, 60_000) : "",
                        url: att.url || ""
                    });
                }
            }
        }
        res.json({ chatFiles: chatFiles.slice(0, 120) });
    } catch (err) {
        res.status(500).json({ error: err?.message || "Не удалось загрузить индекс файлов." });
    }
});

app.post("/api/chats/import", async (req, res) => {
    if (req.user.isGuest) return res.status(403).json({ error: "Импорт диалогов доступен после входа в аккаунт." });
    const rawList = Array.isArray(req.body?.chats) || Array.isArray(req.body?.conversations) || Array.isArray(req.body)
        ? parseExternalConversationsPayload(req.body)
        : [];
    const imported = rawList.map(sanitizeImportedChat).filter(Boolean);
    if (!imported.length) return res.status(400).json({ error: "В файле не найдено подходящих диалогов для импорта." });
    try {
        const count = await updateChats(req.user.id, (chats) => {
            const existingIds = new Set(chats.map((chat) => chat.id));
            let added = 0;
            for (const chat of imported) {
                if (!existingIds.has(chat.id)) {
                    chats.push(chat);
                    existingIds.add(chat.id);
                    added++;
                }
            }
            return added;
        });
        res.json({ imported: count, detected: imported.length });
    } catch (error) {
        console.error("Chat import failed:", error.message);
        res.status(500).json({ error: "Не удалось перенести старые диалоги." });
    }
});

app.patch("/api/chats/:id", async (req, res) => {
    if (req.user.isGuest) return res.status(403).json({ error: "Изменение настроек диалогов доступно после входа в аккаунт." });
    if (!UUID_PATTERN.test(String(req.params.id || ""))) return res.status(400).json({ error: "Некорректный идентификатор диалога." });
    const title = typeof req.body?.title === "string" ? req.body.title.trim().slice(0, 80) : null;
    const pinned = typeof req.body?.pinned === "boolean" ? req.body.pinned : null;
    const folderId = req.body?.folderId === null
        ? null
        : typeof req.body?.folderId === "string"
            ? req.body.folderId.trim().slice(0, 64)
            : undefined;
    if (title === "" ) return res.status(400).json({ error: "Название не может быть пустым." });
    try {
        const chat = await updateChats(req.user.id, (chats) => {
            const found = chats.find((item) => item.id === req.params.id);
            if (!found) return null;
            if (title) found.title = title;
            if (pinned !== null) found.pinned = pinned;
            if (folderId !== undefined) {
                if (folderId) found.folderId = folderId;
                else delete found.folderId;
            }
            found.updatedAt = Date.now();
            return found;
        });
        if (!chat) return res.status(404).json({ error: "Диалог не найден." });
        res.json(chat);
    } catch (error) {
        console.error("Chat rename failed:", error.message);
        res.status(500).json({ error: "Не удалось переименовать диалог." });
    }
});

app.post("/api/chats/:id/truncate", async (req, res) => {
    const chatId = req.params.id;
    if (!UUID_PATTERN.test(chatId)) return res.status(400).json({ error: "Некорректный идентификатор диалога." });
    const messageIndex = Number(req.body?.messageIndex);
    if (!Number.isInteger(messageIndex) || messageIndex < 0) {
        return res.status(400).json({ error: "Некорректный индекс сообщения." });
    }
    const updatedChat = await updateChats(req.user.id, (chats) => {
        const chat = chats.find((item) => item.id === chatId);
        if (!chat || messageIndex >= chat.messages.length) return null;
        chat.messages = chat.messages.slice(0, messageIndex);
        chat.updatedAt = Date.now();
        return chat;
    });
    if (!updatedChat) return res.status(404).json({ error: "Диалог или сообщение не найдены." });
    res.json({ chat: updatedChat });
});

app.patch("/api/chats/:id/variant", async (req, res) => {
    const chatId = req.params.id;
    if (!UUID_PATTERN.test(chatId)) return res.status(400).json({ error: "Некорректный идентификатор диалога." });
    const messageIndex = Number(req.body?.messageIndex);
    const variantIndex = Number(req.body?.variantIndex);
    if (!Number.isInteger(messageIndex) || !Number.isInteger(variantIndex) || messageIndex < 0 || variantIndex < 0) {
        return res.status(400).json({ error: "Некорректный индекс варианта." });
    }
    const updatedChat = await updateChats(req.user.id, (chats) => {
        const chat = chats.find((item) => item.id === chatId);
        const msg = chat?.messages?.[messageIndex];
        if (!msg || msg.role !== "assistant" || !Array.isArray(msg.variants) || !msg.variants[variantIndex]) {
            return null;
        }
        const chosen = msg.variants[variantIndex];
        msg.text = chosen.text || "";
        msg.incomplete = chosen.incomplete === true;
        msg.routedModel = chosen.routedModel || "";
        msg.routedStrength = chosen.routedStrength || "";
        if (chosen.thoughts) {
            msg.thoughts = chosen.thoughts;
            msg.thoughtDurationMs = chosen.thoughtDurationMs || 0;
        } else {
            delete msg.thoughts;
            delete msg.thoughtDurationMs;
        }
        if (chosen.searchResults) msg.searchResults = chosen.searchResults;
        else delete msg.searchResults;
        if (chosen.offers) msg.offers = chosen.offers;
        else delete msg.offers;
        msg.activeVariant = variantIndex;
        if (req.body?.acceptCompare === true) {
            msg.compareMode = false;
        }
        chat.updatedAt = Date.now();
        return chat;
    });
    if (!updatedChat) return res.status(404).json({ error: "Вариант ответа не найден." });
    res.json({ chat: updatedChat });
});
app.delete("/api/chats", async (req, res) => {
    if (req.user.isGuest) return res.status(403).json({ error: "Удаление диалогов доступно после входа в аккаунт." });
    try {
        await updateChats(req.user.id, (chats) => {
            chats.length = 0;
            return true;
        });
        res.status(204).end();
    } catch (error) {
        console.error("Bulk chat deletion failed:", error.message);
        res.status(500).json({ error: "Не удалось очистить диалоги." });
    }
});

app.delete("/api/chats/:id", async (req, res) => {
    if (req.user.isGuest) return res.status(403).json({ error: "Удаление диалогов доступно после входа в аккаунт." });
    if (!UUID_PATTERN.test(String(req.params.id || ""))) return res.status(400).json({ error: "Некорректный идентификатор диалога." });
    try {
        const deleted = await updateChats(req.user.id, (chats) => {
            const index = chats.findIndex((item) => item.id === req.params.id);
            return index < 0 ? false : Boolean(chats.splice(index, 1).length);
        });
        if (!deleted) return res.status(404).json({ error: "Диалог не найден." });
        res.status(204).end();
    } catch (error) {
        console.error("Chat deletion failed:", error.message);
        res.status(500).json({ error: "Не удалось удалить диалог." });
    }
});




}
