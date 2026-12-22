/* Read-only viewer for shared Forma chats (/share/:shareId) */
(() => {
    const dataEl = document.getElementById("sharePayload");
    const listEl = document.getElementById("shareMessages");
    if (!dataEl || !listEl) return;

    let payload = null;
    try {
        payload = JSON.parse(dataEl.textContent || "{}");
    } catch {
        payload = {};
    }
    const messages = Array.isArray(payload.messages) ? payload.messages : [];
    const copyBtn = document.getElementById("shareCopyLinkBtn");
    copyBtn?.addEventListener("click", async () => {
        try {
            await navigator.clipboard.writeText(window.location.href);
            copyBtn.innerHTML = '<i class="fa-solid fa-check"></i><span>Скопировано</span>';
            setTimeout(() => {
                copyBtn.innerHTML = '<i class="fa-solid fa-link"></i><span>Копировать ссылку</span>';
            }, 1400);
        } catch {}
    });

    const themeBtn = document.getElementById("shareThemeBtn");
    themeBtn?.addEventListener("click", () => {
        const html = document.documentElement;
        html.dataset.theme = html.dataset.theme === "dark" ? "light" : "dark";
    });

    for (const msg of messages) {
        const article = document.createElement("article");
        article.className = `message ${msg.role === "assistant" ? "assistant" : "user"} is-settled`;
        const avatar = document.createElement("span");
        avatar.className = "avatar";
        avatar.innerHTML = msg.role === "assistant"
            ? '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M12 1.5C12.35 7.45 16.55 11.65 22.5 12C16.55 12.35 12.35 16.55 12 22.5C11.65 16.55 7.45 12.35 1.5 12C7.45 11.65 11.65 7.45 12 1.5Z"/></svg>'
            : '<i class="fa-solid fa-user"></i>';

        const content = document.createElement("div");
        content.className = "message-content";
        const meta = document.createElement("p");
        meta.className = "message-meta";
        meta.textContent = msg.role === "assistant"
            ? (msg.routedModel ? `Gemini · ${msg.routedModel}` : "Gemini")
            : "Пользователь";

        const body = document.createElement("div");
        body.className = "message-text";
        if (msg.role === "assistant" && typeof marked !== "undefined" && typeof DOMPurify !== "undefined") {
            body.innerHTML = DOMPurify.sanitize(marked.parse(String(msg.text || "")));
            body.querySelectorAll("pre code").forEach((code) => {
                const langMatch = code.className.match(/language-([^\s]+)/);
                const lang = langMatch ? langMatch[1] : "";
                if (window.FormaDiagrams?.renderCard) {
                    const card = window.FormaDiagrams.renderCard(lang, code.textContent || "");
                    if (card) {
                        code.closest("pre")?.replaceWith(card);
                        return;
                    }
                }
                if (typeof hljs !== "undefined") hljs.highlightElement(code);
            });
        } else {
            body.textContent = String(msg.text || "");
        }
        content.append(meta, body);
        article.append(avatar, content);
        listEl.appendChild(article);
    }
})();
