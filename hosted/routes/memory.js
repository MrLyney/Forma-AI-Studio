import {brand} from "../config/brand.js";
export function registerMemory(app,{requireAuth,aiRateLimit,llmService,loadChats}) {
app.post("/api/memory/synthesize", requireAuth, aiRateLimit, async (req, res) => {
    if (!brand.features.memory || !llmService.isConfigured()) return res.json({ memory: req.body?.currentMemory || "", changed: false });
    const currentMemory = typeof req.body?.currentMemory === "string" ? req.body.currentMemory.trim().slice(0, 12000) : "";
    const userMessage = typeof req.body?.userMessage === "string" ? req.body.userMessage.trim().slice(0, 4000) : "";
    const assistantReply = typeof req.body?.assistantReply === "string" ? req.body.assistantReply.trim().slice(0, 2000) : "";
    if (!userMessage) return res.json({ memory: currentMemory, changed: false });

    const synthesized = await llmService.synthesizeUserMemory({ currentMemory, userMessage, assistantReply });
    return res.json(synthesized);
});

app.post("/api/memory/rebuild", requireAuth, aiRateLimit, async (req, res) => {
    const currentMemory = typeof req.body?.currentMemory === "string" ? req.body.currentMemory.trim().slice(0, 12000) : "";
    if (!brand.features.memory || !llmService.isConfigured() || req.user.isGuest) return res.json({ memory: currentMemory, totalChats: 0 });
    try {
        const allChats = await loadChats(req.user.id);
        const ordered = [...allChats]
            .filter((chat) => Array.isArray(chat.messages) && chat.messages.length > 0)
            .sort((a, b) => Number(a.createdAt || a.updatedAt || 0) - Number(b.createdAt || b.updatedAt || 0));
        if (!ordered.length) return res.json({ memory: currentMemory, totalChats: 0 });

        const blocks = [];
        let charCount = 0;
        const maxChars = 120000;
        const perChatBudget = Math.max(260, Math.floor(maxChars / Math.max(1, ordered.length)));
        for (const chat of ordered) {
            const userLines = (chat.messages || [])
                .filter((m) => !m.styleControl && m.role === "user" && typeof m.text === "string" && m.text.trim())
                .map((m) => `- ${m.text.trim().slice(0, 500)}`);
            if (!userLines.length) continue;
            let block = `Диалог «${chat.title || "Без названия"}»:\n${userLines.join("\n")}`;
            if (block.length > perChatBudget) {
                block = block.slice(0, perChatBudget - 1) + "…";
            }
            if (charCount + block.length > maxChars) continue;
            blocks.push(block);
            charCount += block.length;
        }
        if (!blocks.length) return res.json({ memory: currentMemory, totalChats: ordered.length });

        const updatedMemory = await llmService.rebuildUserMemory({ currentMemory, chatBlocks: blocks });
        return res.json({ memory: updatedMemory, totalChats: ordered.length });
    } catch {
        return res.json({ memory: currentMemory, totalChats: 0 });
    }
});


}
