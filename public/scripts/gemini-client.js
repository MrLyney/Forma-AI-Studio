const chatsKey = "forma-ai-chats-v1";
const activeChatKey = "forma-ai-active-chat-v1";
const memoryKey = "forma-ai-user-memory-v1";
const conversation = document.getElementById("conversation");
const messages = document.getElementById("messages");
const welcome = document.getElementById("welcome");
const input = document.getElementById("messageInput");
const sendButton = document.getElementById("sendButton");
const attachmentInput = document.getElementById("attachmentInput");
const attachmentList = document.getElementById("attachmentList");
const attachButton = document.getElementById("attachButton");
const attachmentMenu = document.getElementById("attachmentMenu");
const attachmentViewer = document.getElementById("attachmentViewer");
const viewerTitle = document.getElementById("attachmentViewerTitle");
const viewerImage = document.getElementById("attachmentViewerImage");
const viewerCode = document.getElementById("attachmentViewerCode");
const viewerImageViewport = document.getElementById("attachmentViewerImageViewport");
const viewerVideoPanel = document.getElementById("attachmentViewerVideoPanel");
const viewerImageZoomControls = document.getElementById("attachmentViewerImagePanel");
const viewerCodePanel = document.getElementById("attachmentViewerCodePanel");
const viewerZoomLabel = document.getElementById("attachmentZoomLabel");
const historyList = document.getElementById("history");
const heading = document.getElementById("chatHeading");
const renameDialog = document.getElementById("renameDialog");
const renameInput = document.getElementById("renameInput");
const deleteDialog = document.getElementById("deleteDialog");
const deleteCopy = document.getElementById("deleteCopy");
const scrollToBottomButton = document.getElementById("scrollToBottomButton");
const themes = [
    {
        name: "Дефолт",
        id: "default",
        isDefault: true,
        lime: "#ffffff",
        coral: "#d4d4d4",
        mint: "#e5e5e5",
        lightLime: "#171717",
        lightCoral: "#525252",
        lightMint: "#404040",
        dark: { paper: "#0a0a0a", white: "#141414", ink: "#f5f5f5", muted: "#a3a3a3", sidebar: "#0e0e0e", line: "rgba(255, 255, 255, 0.1)" },
        light: { paper: "#f5f5f5", white: "#ffffff", ink: "#0a0a0a", muted: "#525252", sidebar: "#ebebeb", line: "rgba(10, 10, 10, 0.1)" }
    },
    {
        name: "Лайм · Тёмная",
        id: "lime-dark",
        mode: "dark",
        lime: "#c8f542",
        coral: "#f27455",
        mint: "#8ce0b8",
        dark: { paper: "#112213", white: "#19311c", ink: "#f2fce9", muted: "#98c49a", sidebar: "#0c190e", line: "rgba(200, 245, 66, 0.18)" }
    },
    {
        name: "Лайм · Светлая",
        id: "lime-light",
        mode: "light",
        lime: "#3f6e08",
        coral: "#c2410c",
        mint: "#047857",
        light: { paper: "#dcf7a1", white: "#eefcd0", ink: "#122607", muted: "#3a5c18", sidebar: "#cbf07d", line: "rgba(18, 38, 7, 0.14)" }
    },
    {
        name: "Мята · Тёмная",
        id: "mint-dark",
        mode: "dark",
        lime: "#4ce6c8",
        coral: "#f08365",
        mint: "#c8f542",
        dark: { paper: "#0b2422", white: "#123532", ink: "#e8fffb", muted: "#7ec4bc", sidebar: "#081b19", line: "rgba(76, 230, 200, 0.18)" }
    },
    {
        name: "Мята · Светлая",
        id: "mint-light",
        mode: "light",
        lime: "#047857",
        coral: "#c2410c",
        mint: "#3f6e08",
        light: { paper: "#b8f5dc", white: "#dafbed", ink: "#05291f", muted: "#115e49", sidebar: "#96edd0", line: "rgba(5, 41, 31, 0.14)" }
    },
    {
        name: "Янтарь · Тёмная",
        id: "amber-dark",
        mode: "dark",
        lime: "#fbbf24",
        coral: "#e86a87",
        mint: "#6ee7b7",
        dark: { paper: "#24180a", white: "#33220f", ink: "#fff8eb", muted: "#d9b47a", sidebar: "#1b1207", line: "rgba(251, 191, 36, 0.18)" }
    },
    {
        name: "Янтарь · Светлая",
        id: "amber-light",
        mode: "light",
        lime: "#b45309",
        coral: "#be185d",
        mint: "#0f766e",
        light: { paper: "#fde8a6", white: "#fef4d1", ink: "#2b1704", muted: "#783c0b", sidebar: "#fbd978", line: "rgba(43, 23, 4, 0.14)" }
    },
    {
        name: "Лаванда · Тёмная",
        id: "lavender-dark",
        mode: "dark",
        lime: "#c084fc",
        coral: "#f472b6",
        mint: "#6ee7b7",
        dark: { paper: "#191230", white: "#241a45", ink: "#f5f2ff", muted: "#b4a3e6", sidebar: "#120d24", line: "rgba(192, 132, 252, 0.18)" }
    },
    {
        name: "Лаванда · Светлая",
        id: "lavender-light",
        mode: "light",
        lime: "#6d28d9",
        coral: "#be123c",
        mint: "#0f766e",
        light: { paper: "#e0d8fe", white: "#efeafe", ink: "#1b0e36", muted: "#4c2889", sidebar: "#cbbefc", line: "rgba(27, 14, 54, 0.14)" }
    },
    {
        name: "Кобальт · Тёмная",
        id: "cobalt-dark",
        mode: "dark",
        lime: "#60a5fa",
        coral: "#fb7185",
        mint: "#34d399",
        dark: { paper: "#0d1b38", white: "#15284f", ink: "#eff6ff", muted: "#8eb4f0", sidebar: "#09142b", line: "rgba(96, 165, 250, 0.18)" }
    },
    {
        name: "Кобальт · Светлая",
        id: "cobalt-light",
        mode: "light",
        lime: "#1d4ed8",
        coral: "#be123c",
        mint: "#047857",
        light: { paper: "#c9e0fe", white: "#e3effe", ink: "#0b1b3b", muted: "#1e40af", sidebar: "#aecffd", line: "rgba(11, 27, 59, 0.14)" }
    },
    {
        name: "Коралл · Тёмная",
        id: "coral-dark",
        mode: "dark",
        lime: "#fb7185",
        coral: "#f59e0b",
        mint: "#6ee7b7",
        dark: { paper: "#281018", white: "#381722", ink: "#fff1f3", muted: "#e09aa8", sidebar: "#1e0b11", line: "rgba(251, 113, 133, 0.18)" }
    },
    {
        name: "Коралл · Светлая",
        id: "coral-light",
        mode: "light",
        lime: "#be123c",
        coral: "#b45309",
        mint: "#047857",
        light: { paper: "#fecfd6", white: "#ffe5e9", ink: "#360c15", muted: "#881337", sidebar: "#fdb3bf", line: "rgba(54, 12, 21, 0.14)" }
    }
];
window.formaAccentThemes = themes;
let chats = [];
let activeId = null;
const drafts=draftStore(localStorage,()=>window.formaUser?.id);
function rememberDraft(){
    if(incognitoMode)return;
    const value=input.value;
    drafts.set(activeId,value);
    if(activeId){
        const row=historyList.querySelector('[data-id="'+CSS.escape(activeId)+'"]');
        row?.classList.toggle("has-draft",Boolean(value.trim()));
    }
}
function restoreDraft(){
    input.value=incognitoMode?"":drafts.get(activeId);
    input.dispatchEvent(new Event("input"));
}
input.addEventListener("input",rememberDraft);
miniChat({input,messages,send:sendButton});
let themeIndex = 0;
let toastTimer;
const activeGenerations = new Map();
let pendingNewChatJob = null;

function getActiveJob(chatId = activeId) {
    if (chatId && activeGenerations.has(chatId)) return activeGenerations.get(chatId);
    if (!chatId && pendingNewChatJob) return pendingNewChatJob;
    return null;
}

function isChatGenerating(chatId = activeId) {
    return Boolean(getActiveJob(chatId));
}
let pendingAttachments = [];
let attachmentImageZoom = 1;

function scopedStorageKey(key) {
    return window.formaStorageKey ? window.formaStorageKey(key) : `${key}:signed-out`;
}
window.formaShowError = showToast;

window.addEventListener("message", (event) => {
    if (event.data?.type !== "forma-code-output") return;
    const frame = [...document.querySelectorAll(".code-preview")]
        .find((candidate) => candidate.contentWindow === event.source);
    if (!frame) return;
    const output = frame.closest(".code-runner")?.querySelector(".code-output");
    if (!output || typeof event.data.text !== "string") return;
    output.textContent = (output.textContent + event.data.text.slice(0, 4000) + "\n").slice(-24_000);
    output.scrollTop = output.scrollHeight;
});

document.addEventListener("fullscreenchange", () => {
    document.querySelectorAll(".code-runner").forEach((panel) => {
        const button = panel.querySelector(".code-terminal-expand");
        if (!button) return;
        const expanded = Boolean(document.fullscreenElement && panel.contains(document.fullscreenElement));
        button.innerHTML = expanded
            ? '<i class="fa-solid fa-compress"></i>'
            : '<i class="fa-solid fa-expand"></i>';
        button.setAttribute("aria-label", expanded ? "Выйти из полноэкранного режима" : "Развернуть окно теста на весь экран");
        button.title = expanded ? "Выйти из полного экрана" : "На весь экран";
    });
});

async function api(path, options = {}) {
    const response = await fetch(path, {
        ...options,
        headers: { "Content-Type": "application/json", ...options.headers }
    });
    if (response.status === 204) return null;
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Запрос не выполнен.");
    return data;
}

function readLocalChats() {
    try {
        const saved = JSON.parse(localStorage.getItem(scopedStorageKey(chatsKey)) || "[]");
        return Array.isArray(saved) ? saved : [];
    } catch {
        return [];
    }
}

function cacheChats() {
    try {
        const lightweightChats = chats.filter(c=>!c.pendingCreate).map((chat) => ({
            ...chat,
            messages: chat.messages.map((message) => ({
                ...message,
                attachments: message.attachments?.map(({ previewData, ...attachment }) => attachment)
            }))
        }));
        localStorage.setItem(scopedStorageKey(chatsKey), JSON.stringify(lightweightChats));
        if (activeId) localStorage.setItem(scopedStorageKey(activeChatKey), activeId);
        else localStorage.removeItem(scopedStorageKey(activeChatKey));
    } catch {
        showToast("Не удалось обновить локальный кэш истории.");
    }
}

let startupMemorySyncKey = "";

let explicitNew=false, historyRequest=0;
function chooseConversation(list,id,fresh){
    if(!id&&fresh)return null;
    return list.some(c=>c.id===id)?id:list[0]?.id||null;
}
async function loadChats() {
    const owner=window.formaUser?.id, request=++historyRequest;
    const obsolete=()=>owner!==window.formaUser?.id||request!==historyRequest;
    function restoreHistory(list){
        if(obsolete())return;
        const inFlight=new Map(chats.filter(c=>activeGenerations.has(c.id)).map(c=>[c.id,c]));
        chats=[...inFlight.values(),...list.filter(c=>!inFlight.has(c.id))];
        document.getElementById("agBootLoader")?.remove();
        if(incognitoMode||pendingNewChatJob||activeGenerations.has(activeId)){
            renderHistory();return;
        }
        activeId=chooseConversation(chats,activeId,explicitNew||drafts.get(null));
        renderHistory();
        if(activeId)openChat(activeId,false);
        else showWelcome();
    }
    if (!window.formaUser) return;
    const localChats = readLocalChats();
    try {
        const serverChats = await api("/api/chats");
        if(obsolete())return;
        restoreHistory([...serverChats].filter(c=>c.messages?.length || activeGenerations.has(c.id) || c.id === activeId).sort((a,b)=>Number(b.pinned)-Number(a.pinned)||b.updatedAt-a.updatedAt));
        cacheChats();
        const userSyncToken = window.formaUser?.id || "";
        if (!window.formaUser?.isGuest && chats.length > 0 && userSyncToken && startupMemorySyncKey !== userSyncToken) {
            startupMemorySyncKey = userSyncToken;
            rebuildMemoryFromAllChats({ silent: true });
        }
    } catch (error) {
        if(obsolete())return;
        restoreHistory(localChats.filter(c=>c.messages?.length));
        showToast("Не удалось загрузить серверную историю: " + error.message);
    }
}

let incognitoMode = false;
let incognitoChat = null;

function currentChat() {
    if (incognitoMode && activeId === "incognito") return incognitoChat;
    return chats.find((chat) => chat.id === activeId);
}

function updateHeading() {
    if (incognitoMode && activeId === "incognito") {
        const tr = typeof window.formaT === "function" ? window.formaT : (s) => s;
        heading.textContent = tr("Инкогнито (временный чат)");
        return;
    }
    heading.textContent = currentChat()?.title || "Новый диалог";
}

function formatStrengthBadge(strength) {
    const map = { auto: "Авто", eco: "Eco", low: "Low", medium: "Medium", high: "High", extra_high: "Extra high", ultra: "Ultra" };
    return map[strength] || String(strength || "");
}

function renderHistory() {
    historyList.replaceChildren();
    const uniqueChats = [...new Map(chats.filter((chat) => chat?.id).map((chat) => [chat.id, chat])).values()];
    const order=window.studio71?.order()||[];
    const sortedChats = uniqueChats.sort((first, second) =>
        Number(second.pinned) - Number(first.pinned) ||
        (order.includes(first.id)?order.indexOf(first.id):Infinity)-(order.includes(second.id)?order.indexOf(second.id):Infinity)||
        Number(second.updatedAt || 0) - Number(first.updatedAt || 0)
    );
    const historyCountEl = document.getElementById("historyCount");
    if (historyCountEl) historyCountEl.textContent = String(sortedChats.length);
    window.dispatchEvent(new CustomEvent("forma:chats-updated", { detail: { chats } }));

    if (!sortedChats.length) {
        const empty = document.createElement("p");
        empty.className = "history-empty";
        empty.textContent = "Сохранённых диалогов пока нет.";
        historyList.appendChild(empty);
        return;
    }

    const pinnedChats = sortedChats.filter((chat) => chat.pinned);
    const regularChats = sortedChats.filter((chat) => !chat.pinned);

    if (pinnedChats.length) {
        const pinnedLabel = document.createElement("div");
        pinnedLabel.className = "history-section-label";
        pinnedLabel.innerHTML = '<i class="fa-solid fa-thumbtack"></i><span>Закреплённые</span>';
        historyList.appendChild(pinnedLabel);
        pinnedChats.forEach(createChatRow);
    }

    if (regularChats.length) {
        const now = new Date();
        const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
        const startOfYesterday = startOfToday - 86_400_000;
        const startOfWeek = startOfToday - 6 * 86_400_000;
        const buckets = [
            { label: "Сегодня", icon: "fa-regular fa-clock", items: [] },
            { label: "Вчера", icon: "fa-regular fa-calendar", items: [] },
            { label: "На этой неделе", icon: "fa-regular fa-calendar-days", items: [] },
            { label: "Ранее", icon: "fa-solid fa-box-archive", items: [] }
        ];
        regularChats.forEach((chat) => {
            const ts = Number(chat.updatedAt || 0);
            if (ts >= startOfToday) buckets[0].items.push(chat);
            else if (ts >= startOfYesterday) buckets[1].items.push(chat);
            else if (ts >= startOfWeek) buckets[2].items.push(chat);
            else buckets[3].items.push(chat);
        });
        let emittedFirstGroup = false;
        buckets.forEach((bucket) => {
            if (!bucket.items.length) return;
            if (pinnedChats.length || emittedFirstGroup) {
                const divider = document.createElement("div");
                divider.className = "history-section-divider";
                divider.setAttribute("aria-hidden", "true");
                historyList.appendChild(divider);
            }
            const labelEl = document.createElement("div");
            labelEl.className = "history-section-label regular";
            labelEl.innerHTML = `<i class="${bucket.icon}" aria-hidden="true"></i><span>${bucket.label}</span>`;
            historyList.appendChild(labelEl);
            bucket.items.forEach(createChatRow);
            emittedFirstGroup = true;
        });
    }

    function createChatRow(chat) {
        const row = document.createElement("div");
        row.className = "chat-row" + (chat.id === activeId ? " active" : "");
        const openButton = document.createElement("button");
        openButton.type = "button";
        openButton.className = "chat-item";
        openButton.dataset.action = "open";
        openButton.dataset.id = chat.id;
        openButton.classList.toggle("has-draft",Boolean(drafts.get(chat.id).trim()));
        openButton.title = chat.title;
        const icon = document.createElement("i");
        icon.className = "fa-regular fa-message";
        openButton.classList.toggle("unread71",window.studio71?.unread.has(chat.id)===true);
        const title = document.createElement("span");
        title.className = "chat-title";
        title.textContent = chat.title;
        openButton.append(icon, title);
        if (activeGenerations.has(chat.id)) {
            row.classList.add("is-generating");
            const pendingDots = document.createElement("span");
            pendingDots.className = "chat-pending-dots";
            pendingDots.setAttribute("aria-hidden", "true");
            pendingDots.innerHTML = "<i></i><i></i><i></i>";
            openButton.append(pendingDots);
        }

        const actions = document.createElement("span");
        actions.className = "chat-actions";
        const pinButton = document.createElement("button");
        pinButton.type = "button";
        pinButton.className = "chat-action";
        pinButton.dataset.action = "pin";
        pinButton.dataset.id = chat.id;
        pinButton.title = chat.pinned ? "Открепить диалог" : "Закрепить диалог";
        pinButton.setAttribute("aria-label", chat.pinned ? "Открепить диалог" : "Закрепить диалог");
        pinButton.innerHTML = chat.pinned ? '<i class="fa-solid fa-thumbtack-slash"></i>' : '<i class="fa-solid fa-thumbtack"></i>';

        const renameButton = document.createElement("button");
        renameButton.type = "button";
        renameButton.className = "chat-action";
        renameButton.dataset.action = "rename";
        renameButton.dataset.id = chat.id;
        renameButton.title = "Переименовать диалог";
        renameButton.setAttribute("aria-label", "Переименовать диалог");
        renameButton.innerHTML = '<i class="fa-solid fa-pencil"></i>';
        const deleteButton = document.createElement("button");
        deleteButton.type = "button";
        deleteButton.className = "chat-action";
        deleteButton.dataset.action = "delete";
        deleteButton.dataset.id = chat.id;
        deleteButton.title = "Удалить диалог";
        deleteButton.setAttribute("aria-label", "Удалить диалог");
        deleteButton.innerHTML = '<i class="fa-solid fa-trash-can"></i>';
        actions.append(pinButton, renameButton, deleteButton);
        row.append(openButton, actions);
        window.studio71?.bindRow(row,chat);
        historyList.appendChild(row);
    }

    updateHeading();
}

function showWelcome() {
    activeId = null;
    messages.replaceChildren();
    welcome.hidden = false;
    restoreDraft();
    conversation.scrollTop = 0;
    updateHeading();
    syncSendState();
    cacheChats();
}

function showToast(text, { force = false } = {}) {
    const raw = String(text || "");
    const isErrorToast = force || /(?:ошибк|не удалось|не найден|нельзя|запрещ|превыш|исчерпан|недоступ|сначала|нет |нечего|пуст|повторите|устарел|проверьте|введите|выберите|error|failed|invalid|cannot|unavailable)/iu.test(raw);
    if (!isErrorToast) return;
    document.querySelector(".toast")?.remove();
    const localized = typeof window.formaT === "function" ? window.formaT(String(text || "")) : String(text || "");
    const toast = document.createElement("div");
    toast.className = "toast error-toast";
    toast.setAttribute("role", "alert");
    toast.setAttribute("aria-live", "assertive");
    const icon = document.createElement("i");
    icon.className = "fa-solid fa-circle-exclamation";
    icon.setAttribute("aria-hidden", "true");
    const message = document.createElement("span");
    message.textContent = localized;
    toast.append(icon, message);
    document.body.appendChild(toast);
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.remove(), 3000);
}

function collectInlineFigures(root, pool = new Map()) {
    if (!root) return pool;
    root.querySelectorAll(".inline-response-figure[data-image-src]").forEach((figure) => {
        const src = figure.dataset.imageSrc;
        if (!src) return;
        const list = pool.get(src) || [];
        list.push(figure);
        pool.set(src, list);
    });
    return pool;
}

function takeInlineFigure(pool, src, alt, context = null) {
    const list = pool?.get(src);
    if (!list?.length) return null;
    const figure = list.shift();
    figure.classList.add("is-settled");
    const btn = figure.querySelector(".inline-response-image-btn");
    const img = figure.querySelector("img");
    if (btn) btn.setAttribute("aria-label", alt ? `Увеличить: ${alt}` : "Увеличить изображение");
    if (img) img.alt = alt;
    if (context) {
        figure._formaContext = {
            name: alt || "Изображение",
            url: src,
            sources: Array.isArray(context.sources) ? context.sources : [],
            images: Array.isArray(context.images) ? context.images : [],
            drawerArticle: String(context.drawerArticle || ""),
            replyText: String(context.replyText || "")
        };
    }
    let caption = figure.querySelector("figcaption");
    if (alt) {
        if (!caption) {
            caption = document.createElement("figcaption");
            figure.appendChild(caption);
        }
        caption.textContent = alt;
    } else if (caption) {
        caption.remove();
    }
    return figure;
}

function safeDataImageUrl(value) {
    if (typeof value !== "string") return "";
    const compact = value.trim().replace(/\s+/g, "");
    return /^data:image\/[a-z0-9.+-]+;base64,[a-z0-9+/]+=*$/i.test(compact) ? compact : "";
}

function safeGeneratedImageUrl(value) {
    if (typeof value !== "string") return "";
    if (/^\/uploads\/[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(value.trim())) return value.trim();
    const trimmed = value.trim();
    if (/^\/(?:uploads|generated|api\/generated)\/[a-z0-9_-]+\.(?:png|jpe?g|jfif|webp|gif|bmp|avif)$/i.test(trimmed)) return trimmed;
    if (/^https?:\/\//i.test(trimmed)) {
        try {
            const parsed = new URL(trimmed);
            if (parsed.origin === window.location.origin && /^\/(?:uploads|generated|api\/generated)\/[a-z0-9_-]+\.(?:png|jpe?g|jfif|webp|gif|bmp|avif)$/i.test(parsed.pathname)) {
                return parsed.pathname;
            }
        } catch {}
    }
    if (/^blob:/i.test(trimmed)) {
        try {
            const parsed = new URL(trimmed);
            if (parsed.protocol === "blob:" && parsed.origin === window.location.origin) return trimmed;
        } catch {}
    }
    return "";
}

function collectMessageGalleryImages(text, searchResults = {}) {
    const gallery = [];
    const seen = new Set();
    const isJunkAsset = (url, meta = {}) => {
        const lower = `${url} ${meta.title || meta.alt || ""}`.toLowerCase();
        if (meta.category === "icon" || meta.category === "logo") return true;
        if (/\.(?:svg|ico)(?:$|\?)/i.test(lower)) return true;
        if (/(?:favicon|s2\/favicons|tiny_image|brand-logo|site-logo|header_menu|hamburger|logo_valve|valve_logo|logo_steam|footer_logo|store_nav|\/public\/shared\/|\/public\/images\/|\/v6\/images\/|capsule_sm_120|capsule_184x69|capsule_231x87|capsule_467x181|header_292x136|\.116x65\.|\.600x338\.|community_assets|avatars\/|avatar_|helpshift|discord\.com\/assets|discordapp\.com\/(?:avatars|emojis|stickers)|i\.ytimg\.com\/vi\/[^/]+\/(?:default|mqdefault|hqdefault|sddefault)\.jpg|\/315x250|\/200x\d+|\/150x\d+|=s(?:48|64|72|96|128)\b|checkmark|ico_|badge_|award_|emote|sticker|avatar|placeholder)/i.test(lower)) {
            return true;
        }
        return false;
    };
    const pushUnique = (rawUrl, meta = {}) => {
        const safeUrl = safeExternalUrl(rawUrl || "") || safeGeneratedImageUrl(rawUrl || "");
        const safeVideo = safeExternalUrl(meta.videoUrl || "");
        const safeEmbed = safeExternalUrl(meta.embedUrl || "");
        const isVideo = meta.mediaType === "video" || Boolean(safeVideo || safeEmbed);
        const dedupeKey = safeVideo || safeEmbed || safeUrl;
        if (!safeUrl || !dedupeKey || seen.has(dedupeKey)) return;
        if (!isVideo && isJunkAsset(safeUrl, meta)) return;
        if (isVideo && /(?:icon[-_]|favicon|sprite|spinner|loader|logo|emoji|sticker|avatar|badge|ambient|bg[-_]|background[-_])/i.test(`${safeVideo} ${safeEmbed} ${meta.title || ""}`)) return;
        seen.add(dedupeKey);
        gallery.push({
            url: safeUrl,
            title: String(meta.title || meta.alt || "Изображение").trim(),
            sourceUrl: meta.sourceUrl || "",
            category: meta.category || (isVideo ? "trailer" : "photo"),
            ...(isVideo ? { mediaType: "video" } : {}),
            ...(meta.isStoreTrailer ? { isStoreTrailer: true } : {}),
            ...(safeVideo ? { videoUrl: safeVideo } : {}),
            ...(safeEmbed ? { embedUrl: safeEmbed } : {})
        });
    };
    const imgMdRe = /!\[([^\]]*)\]\(([^)\s]+)\)/g;
    for (const m of String(text || "").matchAll(imgMdRe)) {
        const rawUrl = m[2];
        const matchingMeta = (searchResults?.images || []).find((i) => i?.url === rawUrl);
        pushUnique(rawUrl, { alt: m[1], ...(matchingMeta || {}) });
    }
    for (const img of searchResults?.images || []) {
        pushUnique(img?.url, img || {});
    }
    const hasHighResVisuals = gallery.some((item) =>
        item.category === "screenshot"
        || /1920x1080|2160p|4k|library_hero|background_raw|maxresdefault|wikimedia\.org/i.test(item.url)
    );
    const filteredGallery = hasHighResVisuals
        ? gallery.filter((item) => item.mediaType === "video" || !/\/steam\/apps\/\d+\/header\.jpg(?:\?|$)/i.test(item.url))
        : gallery;
    // Prefer official store trailers, 1080p/4K screenshots & other trailers ahead of smaller fallback headers
    const scoreQuality = (item) => {
        const u = item.url.toLowerCase();
        if (item.mediaType === "video" && item.isStoreTrailer) return 3.6;
        if (item.mediaType === "video") return 3.1;
        if (/1920x1080|2160p|4k|library_hero|background_raw|maxresdefault/i.test(u)) return 3;
        if (item.category === "screenshot" || /wikimedia\.org/i.test(u)) return 2;
        if (/header\.jpg/i.test(u)) return 1;
        return 1;
    };
    const inlineUrls = new Set([...String(text || "").matchAll(imgMdRe)].map((m) => m[2]));
    return filteredGallery.sort((a, b) => {
        const qa = scoreQuality(a) + (inlineUrls.has(a.url) ? 0.2 : 0);
        const qb = scoreQuality(b) + (inlineUrls.has(b.url) ? 0.2 : 0);
        return qb - qa;
    });
}

function buildInlineFigure(img, safeSrc, context = null) {
    const alt = (img.getAttribute("alt") || "").trim();
    img.src = safeSrc;
    img.loading = "eager";
    img.decoding = "async";
    img.referrerPolicy = "no-referrer";
    img.className = "inline-response-image";
    const figure = document.createElement("figure");
    figure.className = "inline-response-figure";
    figure.dataset.imageSrc = safeSrc;
    figure._formaContext = {
        name: alt || "Изображение",
        url: safeSrc,
        sources: Array.isArray(context?.sources) ? context.sources : [],
        images: Array.isArray(context?.images) ? context.images : [],
        drawerArticle: String(context?.drawerArticle || ""),
        drawerExtras: context?.drawerExtras || null,
        replyText: String(context?.replyText || "")
    };
    figure.addEventListener("animationend", () => figure.classList.add("is-settled"), { once: true });
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "inline-response-image-btn";
    btn.setAttribute("aria-label", alt ? `Открыть обзор: ${alt}` : "Открыть обзор");
    img.replaceWith(figure);
    btn.appendChild(img);
    figure.appendChild(btn);
    if (alt) {
        const caption = document.createElement("figcaption");
        caption.textContent = alt;
        figure.appendChild(caption);
    }
    btn.addEventListener("click", () => {
        openImageSidePanel(figure._formaContext || { name: alt || "Изображение", url: safeSrc });
    });
    img.addEventListener("load", () => {
        if ((img.naturalWidth > 0 && img.naturalWidth < 260) || (img.naturalHeight > 0 && img.naturalHeight < 140)) {
            figure.remove();
        }
    }, { once: true });
    img.addEventListener("error", () => figure.remove());
    return figure;
}

function formatCitationSourceLabel(src) {
    if (!src) return "";
    const host = String(src.domain || (() => {
        try { return new URL(src.url).hostname; } catch { return ""; }
    })()).replace(/^www\./i, "").toLowerCase();
    const map = {
        "store.steampowered.com": "Steam",
        "steampowered.com": "Steam",
        "steamcommunity.com": "Steam Community",
        "itch.io": "itch.io",
        "youtube.com": "YouTube",
        "youtu.be": "YouTube",
        "ru.wikipedia.org": "Wikipedia",
        "en.wikipedia.org": "Wikipedia",
        "uk.wikipedia.org": "Wikipedia",
        "apps.apple.com": "App Store",
        "play.google.com": "Google Play",
        "github.com": "GitHub",
        "reddit.com": "Reddit",
        "habr.com": "Habr",
        "stopgame.ru": "StopGame",
        "dtf.ru": "DTF",
        "playground.ru": "PlayGround",
        "speedrun.com": "Speedrun.com"
    };
    if (map[host]) return map[host];
    if (host.endsWith(".itch.io")) return "itch.io";
    if (host) return host;
    return String(src.title || "Источник").slice(0, 28);
}

function resolvePillIconHost(href = "", source = null) {
    let host = String(source?.domain || "");
    if (!host && href) {
        try { host = new URL(href).hostname; } catch {}
    }
    host = host.replace(/^www\./i, "").toLowerCase();
    if (host === "youtu.be" || host.endsWith(".youtube.com")) return "youtube.com";
    if (host === "steamcommunity.com") return "store.steampowered.com";
    if (host.endsWith(".wikipedia.org")) return "en.wikipedia.org";
    if (host.endsWith(".itch.io")) return "itch.io";
    return host;
}

function getFallbackSourceFaClass(host = "") {
    if (host.includes("youtube")) return "fa-brands fa-youtube source-pill-fa is-youtube";
    if (host.includes("steam")) return "fa-brands fa-steam source-pill-fa is-steam";
    if (host.includes("github")) return "fa-brands fa-github source-pill-fa";
    if (host.includes("wikipedia")) return "fa-brands fa-wikipedia-w source-pill-fa";
    if (host.includes("reddit")) return "fa-brands fa-reddit-alien source-pill-fa";
    if (host.includes("discord")) return "fa-brands fa-discord source-pill-fa";
    if (host.includes("itch.io")) return "fa-brands fa-itch-io source-pill-fa";
    return "fa-solid fa-globe source-pill-fa";
}

function createSourcePillIcon(href = "", source = null) {
    const iconHost = resolvePillIconHost(href, source);
    if (!iconHost) {
        const fallback = document.createElement("i");
        fallback.className = "fa-solid fa-globe source-pill-fa";
        fallback.setAttribute("aria-hidden", "true");
        return fallback;
    }
    const img = document.createElement("img");
    img.className = "source-pill-icon";
    img.src = `https://www.google.com/s2/favicons?domain=${encodeURIComponent(iconHost)}&sz=32`;
    img.alt = "";
    img.width = 14;
    img.height = 14;
    img.loading = "eager";
    img.decoding = "async";
    img.referrerPolicy = "no-referrer";
    img.setAttribute("aria-hidden", "true");
    img.addEventListener("error", () => {
        const fallback = document.createElement("i");
        fallback.className = getFallbackSourceFaClass(iconHost);
        fallback.setAttribute("aria-hidden", "true");
        img.replaceWith(fallback);
    }, { once: true });
    return img;
}

function createExternalLink(href, label, className = "message-link", title = "", { withIcon = false, source = null } = {}) {
    const link = document.createElement("a");
    link.href = href;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.className = className;
    if (title) link.title = title;
    const shouldRenderIcon = withIcon || /\b(?:citation-link|ag-drawer-meta-chip-link)\b/.test(className);
    if (shouldRenderIcon && label) {
        link.appendChild(createSourcePillIcon(href, source));
        const textSpan = document.createElement("span");
        textSpan.textContent = label;
        link.appendChild(textSpan);
    } else {
        link.textContent = label;
    }
    return link;
}

const KNOWN_SOURCE_PILL_LABELS = new Set([
    "steam", "steam community", "youtube", "wikipedia", "itch.io", "github", "reddit",
    "app store", "google play", "habr", "stopgame", "dtf", "playground", "speedrun.com", "discord"
]);

function trimPrecedingSpaceWhenSkipped(fragment, upcomingText) {
    const last = fragment.lastChild;
    if (!last || last.nodeType !== Node.TEXT_NODE) return;
    if (!upcomingText || /^[.,;:!?)\]\s]/.test(upcomingText)) {
        last.textContent = last.textContent.replace(/[ \t]+$/, "");
    }
}

function linkifyPlainUrlsAndCitations(block, sources = [], { maxInlineCitations = 3, seenUrls = null, inlineState = null } = {}) {
    const sourceList = Array.isArray(sources) ? sources : [];
    const globalSeen = seenUrls || new Set();
    const state = inlineState || { count: 0 };
    const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
    const textNodes = [];
    while (walker.nextNode()) {
        const node = walker.currentNode;
        const parentEl = node.parentElement;
        if (!parentEl) continue;
        if (parentEl.closest("a, code, pre, button, .code-card, .citation-link")) continue;
        if (/https:\/\/\S+|\[\s*\d+(?:\s*,\s*\d+)*\s*\]/.test(node.textContent || "")) {
            textNodes.push(node);
        }
    }

    textNodes.forEach((node) => {
        const text = node.textContent || "";
        const tokenRe = /(https:\/\/[^\s<>)"'.,;!?]+(?:[.,;!?]+[^\s<>)"']+)*)|\[(\s*\d+(?:\s*,\s*\d+)*\s*)\]/g;
        let lastIndex = 0;
        let changed = false;
        const frag = document.createDocumentFragment();
        let match;

        while ((match = tokenRe.exec(text)) !== null) {
            if (match.index > lastIndex) {
                frag.appendChild(document.createTextNode(text.slice(lastIndex, match.index)));
            }
            if (match[1]) {
                const rawUrl = match[1].replace(/[.,;!?)]+$/, "");
                const trailing = match[1].slice(rawUrl.length);
                const safeHref = safeExternalUrl(rawUrl);
                if (safeHref) {
                    frag.appendChild(createExternalLink(safeHref, rawUrl));
                    if (trailing) frag.appendChild(document.createTextNode(trailing));
                    changed = true;
                } else {
                    frag.appendChild(document.createTextNode(match[0]));
                }
            } else if (match[2] && sourceList.length) {
                const nums = match[2].split(",").map((s) => Number(s.trim()));
                const resolved = nums.map((n) => (Number.isInteger(n) && n >= 1 ? sourceList[n - 1] : null));
                if (resolved.some((src) => safeExternalUrl(src?.url))) {
                    const group = document.createElement("span");
                    group.className = "citation-group";
                    const isCompactCtx = Boolean(node.parentElement?.closest("table, td, th, li"));
                    let pillCount = 0;
                    nums.forEach((n) => {
                        if (state.count >= maxInlineCitations) return;
                        const src = Number.isInteger(n) && n >= 1 ? sourceList[n - 1] : null;
                        const safeHref = safeExternalUrl(src?.url || "");
                        if (!safeHref || globalSeen.has(safeHref)) return;
                        globalSeen.add(safeHref);
                        state.count += 1;
                        const displayLabel = formatCitationSourceLabel(src);
                        if (pillCount > 0) group.appendChild(document.createTextNode(" "));
                        const labelTitle = [src.title, src.domain].filter(Boolean).join(" — ");
                        group.appendChild(createExternalLink(safeHref, displayLabel, isCompactCtx ? "citation-link is-compact" : "citation-link", labelTitle, { withIcon: true, source: src }));
                        pillCount++;
                    });
                    if (pillCount > 0) {
                        const restAfter = text.slice(tokenRe.lastIndex);
                        const trailingPunctMatch = /^[ \t]*([.,;:!?]+)/.exec(restAfter);
                        if (trailingPunctMatch && group.lastElementChild) {
                            const punct = trailingPunctMatch[1];
                            const lastLink = group.lastElementChild;
                            const tail = document.createElement("span");
                            tail.className = "citation-tail";
                            tail.append(lastLink, document.createTextNode(punct));
                            group.appendChild(tail);
                            tokenRe.lastIndex += trailingPunctMatch[0].length;
                        }
                        frag.appendChild(group);
                    } else {
                        const restOfNode = text.slice(tokenRe.lastIndex);
                        const nextSibText = node.nextSibling?.textContent || "";
                        trimPrecedingSpaceWhenSkipped(frag, restOfNode || nextSibText);
                    }
                    changed = true;
                } else {
                    frag.appendChild(document.createTextNode(match[0]));
                }
            } else {
                frag.appendChild(document.createTextNode(match[0]));
            }
            lastIndex = tokenRe.lastIndex;
        }

        if (!changed) return;
        if (lastIndex < text.length) frag.appendChild(document.createTextNode(text.slice(lastIndex)));
        node.replaceWith(frag);
    });
}

function findClosingMath(src, start, delimiter) {
    let j = start;
    while (j < src.length) {
        if (src[j] === "\\") {
            if (delimiter !== "\\]" && delimiter !== "\\)") {
                j += 2;
                continue;
            }
        }
        if (src.startsWith(delimiter, j)) return j;
        j++;
    }
    return -1;
}

function findClosingInlineDollar(src, start) {
    let j = start;
    while (j < src.length) {
        const ch = src[j];
        if (ch === "\n") return -1;
        if (ch === "\\") {
            j += 2;
            continue;
        }
        if (ch === "`") return -1;
        if (ch === "$" && src[j + 1] !== "$" && j > start && !/\s/.test(src[j - 1])) {
            return j;
        }
        j++;
    }
    return -1;
}

function extractMathSegments(markdown) {
    const src = String(markdown || "")
        .split(/(```[\s\S]*?```)/g)
        .map((seg, idx) => (idx % 2 === 1
            ? seg
            : seg
                .replace(/\$\s*(?:\\|\r)?rightarrow\s*\$/gi, "→")
                .replace(/(?:\\|\r)rightarrow\b/gi, "→")
                .replace(/\$\s*(?:\\)?leftarrow\s*\$/gi, "←")
                .replace(/\$\s*(?:\\)?leftrightarrow\s*\$/gi, "↔")))
        .join("");
    const segments = [];
    let out = "";
    let i = 0;

    while (i < src.length) {
        if ((i === 0 || src[i - 1] === "\n") && (src.startsWith("```", i) || src.startsWith("~~~", i))) {
            const fence = src.slice(i, i + 3);
            const closeIdx = src.indexOf(`\n${fence}`, i + 3);
            const end = closeIdx >= 0 ? closeIdx + 4 : src.length;
            out += src.slice(i, end);
            i = end;
            continue;
        }
        if (src[i] === "`") {
            let tickLen = 1;
            while (src[i + tickLen] === "`") tickLen++;
            const closeFence = "`".repeat(tickLen);
            const closeIdx = src.indexOf(closeFence, i + tickLen);
            if (closeIdx >= 0) {
                const end = closeIdx + tickLen;
                out += src.slice(i, end);
                i = end;
                continue;
            }
        }
        if (src[i] === "\\" && i + 1 < src.length) {
            const next = src[i + 1];
            if (next === "[" || next === "(") {
                const display = next === "[";
                const closeDelimiter = display ? "\\]" : "\\)";
                const closeIdx = findClosingMath(src, i + 2, closeDelimiter);
                if (closeIdx >= 0) {
                    const expr = src.slice(i + 2, closeIdx).trim();
                    if (expr) {
                        const idx = segments.length;
                        segments.push({ expr, display });
                        out += `<span class="forma-math-slot" data-math-idx="${idx}"></span>`;
                        i = closeIdx + 2;
                        continue;
                    }
                }
            }
            out += src.slice(i, i + 2);
            i += 2;
            continue;
        }
        if (src.startsWith("$$", i)) {
            const closeIdx = findClosingMath(src, i + 2, "$$");
            if (closeIdx >= 0) {
                const expr = src.slice(i + 2, closeIdx).trim();
                if (expr) {
                    const idx = segments.length;
                    segments.push({ expr, display: true });
                    out += `<span class="forma-math-slot" data-math-idx="${idx}"></span>`;
                    i = closeIdx + 2;
                    continue;
                }
            }
        }
        if (src[i] === "$" && src[i + 1] !== "$") {
            const afterOpen = src[i + 1];
            if (afterOpen && !/\s/.test(afterOpen)) {
                const closeIdx = findClosingInlineDollar(src, i + 1);
                if (closeIdx >= 0) {
                    const expr = src.slice(i + 1, closeIdx);
                    const prev = i > 0 ? src[i - 1] : "";
                    const nextAfterClose = src[closeIdx + 1] || "";
                    const looksLikeCurrency = /\d/.test(nextAfterClose)
                        || /^\d[\d\s.,]*(?:[кkмm]|тыс|млн|млрд|трлн|million|billion)?(?:\s+[а-яА-ЯёЁa-zA-Z]{2,}|$)/iu.test(expr.trim());
                    const hasUnwrappedCyrillic = /[а-яА-ЯёЁ]/u.test(expr.replace(/\\(?:text|mathrm|textbf|textit)\s*\{[^}]*\}/g, ""));
                    const attachedToWord = /[A-Za-zА-Яа-яЁё0-9]/.test(prev) && !/[(\s.,:;!?—–-]/.test(prev);
                    if (!looksLikeCurrency && !hasUnwrappedCyrillic && !attachedToWord && expr.length <= 420) {
                        const idx = segments.length;
                        segments.push({ expr: expr.trim(), display: false });
                        out += `<span class="forma-math-slot" data-math-idx="${idx}"></span>`;
                        i = closeIdx + 1;
                        continue;
                    }
                }
            }
        }
        out += src[i];
        i++;
    }
    return { text: out, segments };
}

function renderMathElement(seg) {
    const wrapper = document.createElement("span");
    wrapper.className = seg.display ? "forma-math forma-math-display" : "forma-math forma-math-inline";
    if (window.katex?.renderToString) {
        try {
            const safeExpr = String(seg.expr || "").replace(/\r/g, "\\r");
            wrapper.innerHTML = window.katex.renderToString(safeExpr, {
                displayMode: Boolean(seg.display),
                throwOnError: true,
                strict: false
            });
        } catch {
            wrapper.textContent = seg.display ? `$$${seg.expr}$$` : `$${seg.expr}$`;
        }
    } else {
        wrapper.textContent = seg.display ? `$$${seg.expr}$$` : `$${seg.expr}$`;
    }
    return wrapper;
}

function upgradeMarkdownBlock(block, reusableFigures, sources = [], mathSegments = [], images = [], extraContext = null) {
    let root = block;
    const mathSlots = [
        ...(root.matches?.(".forma-math-slot") ? [root] : []),
        ...root.querySelectorAll(".forma-math-slot")
    ];
    mathSlots.forEach((slot) => {
        const idx = Number(slot.dataset.mathIdx);
        const seg = Number.isInteger(idx) ? mathSegments[idx] : null;
        if (!seg) {
            slot.remove();
            return;
        }
        const rendered = renderMathElement(seg);
        if (slot === root) root = rendered;
        slot.replaceWith(rendered);
    });
    const imgs = [...root.querySelectorAll("img")];
    imgs.forEach((img) => {
        if (img.closest(".web-results")) return;
        const safeSrc = safeExternalUrl(img.getAttribute("src") || "") || safeGeneratedImageUrl(img.getAttribute("src") || "");
        if (!safeSrc) {
            img.remove();
            return;
        }
        const rawAlt = (img.getAttribute("alt") || "").trim();
        const prefixSize = /^(mini|hero|large)\s*:\s*/i.exec(rawAlt);
        const suffixSize = /\s*\|\s*(mini|hero|large)$/i.exec(rawAlt);
        const imageSize = (prefixSize?.[1] || suffixSize?.[1] || "").toLowerCase();
        const alt = rawAlt.replace(/^(?:mini|hero|large)\s*:\s*/i, "").replace(/\s*\|\s*(?:mini|hero|large)$/i, "").trim();
        if (alt !== rawAlt) img.setAttribute("alt", alt);
        const figCtx = {
            sources,
            images,
            drawerArticle: extraContext?.drawerArticle || "",
            drawerExtras: extraContext?.drawerExtras || null,
            replyText: extraContext?.replyText || ""
        };
        const reused = takeInlineFigure(reusableFigures, safeSrc, alt, figCtx);
        if (reused) {
            img.replaceWith(reused);
        } else {
            buildInlineFigure(img, safeSrc, figCtx);
        }
        const figEl = reused || img.closest(".inline-response-figure");
        if (figEl && imageSize) {
            figEl.dataset.imageSize = imageSize;
            figEl.classList.toggle("is-hero", imageSize === "hero" || imageSize === "large");
            figEl.classList.toggle("is-mini", imageSize === "mini");
        }
    });

    const tables = block.tagName === "TABLE" ? [block] : [...block.querySelectorAll("table")];
    tables.forEach((table) => {
        if (table.closest(".rich-table-wrap")) return;
        const wrap = document.createElement("div");
        wrap.className = "rich-table-wrap";
        if (table === root) root = wrap;
        table.replaceWith(wrap);
        wrap.appendChild(table);
        const header = table.querySelector("tr:first-child th:last-child") || table.querySelector("tr:first-child td:last-child");
        const headActions = document.createElement("span");
        headActions.className = "table-head-actions";
        const zoomTableBtn = document.createElement("button");
        zoomTableBtn.type = "button";
        zoomTableBtn.className = "table-zoom-btn";
        zoomTableBtn.title = "На весь экран и поиск";
        zoomTableBtn.setAttribute("aria-label", "Открыть таблицу на весь экран");
        zoomTableBtn.innerHTML = '<i class="fa-solid fa-expand" aria-hidden="true"></i>';
        zoomTableBtn.addEventListener("click", (e) => {
            e.stopPropagation();
            window.formaOpenBlockZoom?.({ kind: "table", tableEl: table });
        });
        if (header && window.FormaDiagrams?.serializeTableToCsv) {
            const csvBtn = document.createElement("button");
            csvBtn.type = "button";
            csvBtn.className = "table-csv-btn";
            csvBtn.title = "Скачать таблицу как CSV (Excel)";
            csvBtn.innerHTML = '<i class="fa-solid fa-download" aria-hidden="true"></i><span>CSV</span>';
            csvBtn.addEventListener("click", (event) => {
                event.stopPropagation();
                const copy = table.cloneNode(true);
                copy.querySelectorAll(".table-head-actions, .table-csv-btn, .table-zoom-btn, .table-sort-arrow").forEach(el => el.remove());
                const csv = window.FormaDiagrams.serializeTableToCsv(copy);
                const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
                const url = URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = url;
                a.download = "forma-table.csv";
                a.click();
                setTimeout(() => URL.revokeObjectURL(url), 1000);
            });
            headActions.append(csvBtn, zoomTableBtn);
            const group = document.createElement("span");
            group.className = "table-header-export";
            const label = document.createElement("span");
            label.className = "table-header-label";
            label.append(...header.childNodes);
            group.append(label, headActions);
            header.appendChild(group);
        } else if (header) {
            headActions.appendChild(zoomTableBtn);
            const group = document.createElement("span");
            group.className = "table-header-export";
            const label = document.createElement("span");
            label.className = "table-header-label";
            label.append(...header.childNodes);
            group.append(label, headActions);
            header.appendChild(group);
        } else {
            wrap.appendChild(zoomTableBtn);
        }
    });

    const pres = block.tagName === "PRE" ? [block] : [...block.querySelectorAll("pre")];
    pres.forEach((pre) => {
        const code = pre.querySelector("code");
        if (!code) return;
        if (!code.textContent.trim()) {
            pre.remove();
            return;
        }
        const match = code.className.match(/language-([^\s]+)/);
        const language = match ? match[1] : "code";
        if (language.toLowerCase().startsWith("file:")) {
            const fileCard = createGeneratedFileCard(language.slice(5), code.textContent);
            if (fileCard) {
                if (pre === root) root = fileCard;
                pre.replaceWith(fileCard);
                return;
            }
        }
        if (!match || hljs.getLanguage(language)) hljs.highlightElement(code);

        const rich = renderRichBlock(language, code.textContent);
        if (rich) {
            if (pre === root) root = rich;
            pre.replaceWith(rich);
            return;
        }

        const card = document.createElement("section");
        card.className = "code-card";
        const header = document.createElement("div");
        header.className = "code-head";
        const label = document.createElement("span");
        label.textContent = language.toUpperCase();
        const runnableLanguages = new Set([
            "html", "htm", "css", "javascript", "js", "svg",
            "nodejs", "node", "typescript", "ts",
            "python", "py", "python3", "py3",
            "c", "c11", "c17", "cpp", "c++", "cc", "cxx",
            "c#", "csharp", "cs", "dotnet", "java", "rust", "rs",
            "go", "golang", "php", "ruby", "rb", "kotlin", "kt", "kts",
            "swift", "dart", "scala", "lua", "perl", "pl",
            "r", "rscript", "julia", "jl", "elixir", "ex", "exs",
            "haskell", "hs", "zig", "bash", "sh", "shell", "zsh",
            "powershell", "ps1", "pwsh", "sql", "sqlite", "sqlite3"
        ]);
        const isRunnable = runnableLanguages.has(language.toLowerCase());
        const runner = isRunnable ? createRunnerElements(language, code.textContent) : null;
        const copy = document.createElement("button");
        copy.type = "button";
        copy.className = "copy-code";
        copy.title = "Копировать код";
        copy.setAttribute("aria-label", "Копировать код");
        copy.innerHTML = '<i class="fa-regular fa-copy"></i> Копировать';
        copy.addEventListener("click", async () => {
            try {
                await navigator.clipboard.writeText(code.textContent);
                copy.innerHTML = '<i class="fa-solid fa-check"></i> Скопировано';
                setTimeout(() => { copy.innerHTML = '<i class="fa-regular fa-copy"></i> Копировать'; }, 1400);
            } catch {
                showToast("Браузер не разрешил копирование.");
            }
        });
        header.append(label, document.createElement("span"));
        const actions = header.lastElementChild;
        actions.className = "code-actions";
        const canvasBtn = document.createElement("button");
        canvasBtn.type = "button";
        canvasBtn.className = "canvas-code-btn";
        canvasBtn.title = "Открыть в Canvas";
        canvasBtn.setAttribute("aria-label", "Открыть в Canvas");
        canvasBtn.innerHTML = '<i class="fa-solid fa-table-columns"></i> Canvas';
        canvasBtn.addEventListener("click", () => {
            openCodeCanvas({
                button: canvasBtn, language,
                source: code.textContent,
                title: `Canvas · ${language.toUpperCase()}`
            });
        });
        const zoomCodeBtn = document.createElement("button");
        zoomCodeBtn.type = "button";
        zoomCodeBtn.className = "ag-block-zoom-btn";
        zoomCodeBtn.title = "На весь экран и поиск";
        zoomCodeBtn.setAttribute("aria-label", "Открыть код на весь экран");
        zoomCodeBtn.innerHTML = '<i class="fa-solid fa-expand"></i>';
        zoomCodeBtn.addEventListener("click", () => {
            window.formaOpenBlockZoom?.({ kind: "code", language, source: code.textContent });
        });
        actions.append(zoomCodeBtn, canvasBtn, copy);
        if (runner) {
            const run = document.createElement("button");
            run.type = "button";
            run.className = "run-code";
            run.innerHTML = '<i class="fa-solid fa-play"></i> Запустить';
            const stop = document.createElement("button");
            stop.type = "button";
            stop.className = "stop-code";
            stop.innerHTML = '<i class="fa-solid fa-stop"></i> Остановить';
            stop.hidden = true;
            stop.addEventListener("click", async () => {
                stop.disabled = true;
                try {
                    await runner.stop();
                } catch (error) {
                    runner.output.textContent += `\n${error.message}`;
                } finally {
                    stop.disabled = false;
                }
            });
            runner.panel.addEventListener("runnerstatechange", (event) => {
                const isRunning = Boolean(event.detail.active);
                card.classList.toggle("is-running", isRunning);
                stop.hidden = !isRunning;
            });
            run.addEventListener("click", async () => {
                runner.panel.hidden = false;
                runner.panel.classList.remove("is-opening");
                void runner.panel.offsetWidth;
                runner.panel.classList.add("is-opening");
                run.innerHTML = '<i class="fa-solid fa-rotate-right"></i> Перезапустить';
                run.disabled = true;
                try {
                    runner.panel.setActive(true);
                    await runner.run();
                } catch (error) {
                    runner.output.textContent = error.message;
                    runner.panel.setActive(false);
                } finally {
                    run.disabled = false;
                }
            });
            actions.append(run, stop);
        }
        if (pre === root) root = card;
        pre.replaceWith(card);
        card.append(header, pre);
        if (runner) card.appendChild(runner.panel);
        const lineCount = code.textContent ? code.textContent.split(/\r?\n/).length : 0;
        if (extraContext?.collapseLongCode && lineCount >= 36) {
            card.classList.add("is-collapsed");
            const collapseBtn = document.createElement("button");
            collapseBtn.type = "button";
            collapseBtn.className = "code-collapse-toggle";
            collapseBtn.setAttribute("aria-expanded", "false");
            const syncLabel = (collapsed) => {
                collapseBtn.innerHTML = collapsed
                    ? `<i class="fa-solid fa-chevron-down" aria-hidden="true"></i><span>Развернуть код (${lineCount} строк)</span>`
                    : `<i class="fa-solid fa-chevron-up" aria-hidden="true"></i><span>Свернуть</span>`;
            };
            syncLabel(true);
            collapseBtn.addEventListener("click", () => {
                const nextCollapsed = !card.classList.contains("is-collapsed");
                card.classList.toggle("is-collapsed", nextCollapsed);
                collapseBtn.setAttribute("aria-expanded", String(!nextCollapsed));
                syncLabel(nextCollapsed);
            });
            card.appendChild(collapseBtn);
        }
    });

    const citationContext = extraContext?.citationContext || { seenUrls: new Set(), count: 0, maxInlineCitations: 3 };
    const inlineSeenUrls = citationContext.seenUrls;
    const inlineCitationState = citationContext;
    const MAX_INLINE_CITATIONS = citationContext.maxInlineCitations || 10;
    [...root.querySelectorAll("a")].forEach((anchor) => {
        if (anchor.closest("pre, code, .code-card")) return;
        const rawHref = anchor.getAttribute("href") || anchor.href || "";
        const chatJumpMatch = /(?:^|#)(?:forma-chat|chat)[=:]([A-Za-z0-9_-]{3,80})/i.exec(rawHref);
        if (chatJumpMatch?.[1]) {
            const targetChatId = chatJumpMatch[1];
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "forma-chat-jump-link";
            btn.dataset.chatId = targetChatId;
            const icon = document.createElement("i");
            icon.className = "fa-regular fa-comments";
            icon.setAttribute("aria-hidden", "true");
            const txt = document.createElement("span");
            txt.textContent = (anchor.textContent || "").trim() || (window.formaT?.("Открыть чат") || "Открыть чат");
            const arrow = document.createElement("i");
            arrow.className = "fa-solid fa-arrow-up-right-from-square forma-chat-jump-arrow";
            arrow.setAttribute("aria-hidden", "true");
            btn.append(icon, txt, arrow);
            btn.addEventListener("click", () => {
                if (typeof openChat === "function") openChat(targetChatId);
            });
            anchor.replaceWith(btn);
            return;
        }
        const safeHref = safeExternalUrl(rawHref);
        if (!safeHref) {
            anchor.replaceWith(document.createTextNode(anchor.textContent || ""));
            return;
        }
        const labelText = (anchor.textContent || "").trim();
        const isSourceBadgeLink = KNOWN_SOURCE_PILL_LABELS.has(labelText.toLowerCase());
        if (isSourceBadgeLink) {
            if (inlineCitationState.count >= MAX_INLINE_CITATIONS || inlineSeenUrls.has(safeHref)) {
                const prev = anchor.previousSibling;
                const next = anchor.nextSibling;
                if (prev && prev.nodeType === Node.TEXT_NODE && next && next.nodeType === Node.TEXT_NODE && /^[.,;:!?)\]]/.test(next.textContent || "")) {
                    prev.textContent = prev.textContent.replace(/[ \t]+$/, "");
                }
                anchor.remove();
                return;
            }
            inlineSeenUrls.add(safeHref);
            inlineCitationState.count += 1;
            const styled = createExternalLink(safeHref, labelText, "citation-link", anchor.title || labelText, { withIcon: true });
            const nextSib = anchor.nextSibling;
            const nextPunctMatch = nextSib && nextSib.nodeType === Node.TEXT_NODE
                ? /^[ \t]*([.,;:!?]+)/.exec(nextSib.textContent || "")
                : null;
            if (nextPunctMatch) {
                nextSib.textContent = nextSib.textContent.slice(nextPunctMatch[0].length);
                const tail = document.createElement("span");
                tail.className = "citation-tail";
                tail.append(styled, document.createTextNode(nextPunctMatch[1]));
                anchor.replaceWith(tail);
            } else {
                anchor.replaceWith(styled);
            }
            return;
        }
        anchor.href = safeHref;
        anchor.target = "_blank";
        anchor.rel = "noopener noreferrer";
        anchor.classList.add("message-link");
    });
    // Merge standalone <p><figure class="is-mini"></figure></p> into an immediately following <li> or <p> so mini-cards never detach
    root.querySelectorAll("p").forEach((p) => {
        const fig = p.querySelector(":scope > .inline-response-figure.is-mini");
        if (!fig) return;
        const clone = p.cloneNode(true);
        clone.querySelectorAll(".inline-response-figure, img").forEach((n) => n.remove());
        if (clone.textContent.trim()) return;
        const next = p.nextElementSibling;
        if (!next) return;
        if ((next.tagName === "UL" || next.tagName === "OL") && next.firstElementChild?.tagName === "LI" && !next.firstElementChild.querySelector(".inline-response-figure, img")) {
            next.firstElementChild.insertBefore(fig, next.firstElementChild.firstChild);
            p.remove();
        } else if (next.tagName === "P" && !next.querySelector(".inline-response-figure, img") && next.textContent.trim()) {
            next.insertBefore(fig, next.firstChild);
            p.remove();
        }
    });
    root.querySelectorAll("li, p").forEach((container) => {
        const media = container.querySelector(":scope > .inline-response-figure, :scope > p > .inline-response-figure, :scope > img, :scope > p > img");
        if (!media) return;
        const fig = media.closest(".inline-response-figure") || media;
        const sizeHint = fig.dataset?.imageSize || "";
        if (sizeHint === "hero" || sizeHint === "large") return;
        if (container.tagName === "P" && sizeHint !== "mini") return;
        const clone = container.cloneNode(true);
        clone.querySelectorAll(".inline-response-figure, img").forEach((n) => n.remove());
        if (container.tagName === "P" && !clone.textContent.trim()) return;
        container.classList.add("entity-mini-row");
        fig.classList.add("entity-mini-thumb");
        if (fig.parentElement && fig.parentElement !== container) {
            container.insertBefore(fig, container.firstChild);
        } else if (fig !== container.firstChild) {
            container.insertBefore(fig, container.firstChild);
        }
        if (!container.querySelector(":scope > .entity-mini-body")) {
            const bodyWrap = document.createElement("div");
            bodyWrap.className = "entity-mini-body";
            while (fig.nextSibling) {
                bodyWrap.appendChild(fig.nextSibling);
            }
            container.appendChild(bodyWrap);
        }
    });
    linkifyPlainUrlsAndCitations(root, sources, {
        maxInlineCitations: MAX_INLINE_CITATIONS,
        seenUrls: inlineSeenUrls,
        inlineState: inlineCitationState
    });

    return root;
}

function createGeneratedFileCard(rawName, content) {
    const cleanName = String(rawName || "").trim().split(/[\\/]/).pop().replace(/[^\w.\-]+/g, "_") || "file.txt";
    const ext = cleanName.includes(".") ? cleanName.split(".").at(-1).toLowerCase() : "txt";
    const text = String(content || "");
    const linesCount = text ? text.split(/\r?\n/).length : 0;
    const bytesCount = new Blob([text]).size;
    const sizeLabel = bytesCount >= 1024 ? `${(bytesCount / 1024).toFixed(1)} KB` : `${bytesCount} B`;

    const card = document.createElement("div");
    card.className = "ag-generated-file-card";
    card.setAttribute("role", "button");
    card.tabIndex = 0;
    card.title = "Открыть файл";

    const isDoc = ["txt", "md", "doc", "docx", "rtf", "pdf", "csv"].includes(ext);
    const icon = document.createElement("span");
    icon.className = "ag-generated-file-icon";
    icon.innerHTML = `<i class="${isDoc ? "fa-regular fa-file-lines" : "fa-solid fa-file-code"}"></i>`;

    const meta = document.createElement("div");
    meta.className = "ag-generated-file-meta";
    const titleEl = document.createElement("strong");
    titleEl.textContent = cleanName;
    const subEl = document.createElement("small");
    subEl.textContent = `${ext.toUpperCase()} · ${linesCount} строк · ${sizeLabel}`;
    meta.append(titleEl, subEl);

    const downloadBtn = document.createElement("button");
    downloadBtn.type = "button";
    downloadBtn.className = "ag-file-download-btn";
    downloadBtn.innerHTML = '<i class="fa-solid fa-download"></i><span>Скачать</span>';
    downloadBtn.addEventListener("click", (event) => {
        event.stopPropagation();
        const blobContent = (ext === "doc" || ext === "docx")
            ? `<!doctype html><html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"></head><body><pre style="font-family:Calibri,Arial,sans-serif;font-size:11pt;white-space:pre-wrap;">${text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")}</pre></body></html>`
            : text;
        const mimeType = (ext === "doc" || ext === "docx") ? "application/msword;charset=utf-8" : "text/plain;charset=utf-8";
        const blob = new Blob([blobContent], { type: mimeType });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = cleanName;
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    });

    const openPreview = () => {
        openAttachmentViewer({ name: cleanName, kind: "code", language: ext || "text", text });
    };
    card.addEventListener("click", openPreview);
    card.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            openPreview();
        }
    });

    card.append(icon, meta, downloadBtn);
    return card;
}

function renderMarkdown(target, text, { preservedFigures = null, sources = [], images = [], drawerArticle = "", drawerExtras = null, replyText = "", collapseLongCode = false } = {}) {
    const cleanText = String(text || "").replace(/!\[[^\]]*\]\(forma-img:[^)\n]*\)?/gi, "");
    const extracted = extractMathSegments(cleanText);
    const staging = document.createElement("div");
    staging.innerHTML = DOMPurify.sanitize(marked.parse(extracted.text));

    [...staging.childNodes].forEach((node) => {
        if (node.nodeType === Node.COMMENT_NODE) {
            node.remove();
        } else if (node.nodeType === Node.TEXT_NODE) {
            if (!node.textContent.trim()) node.remove();
            else {
                const span = document.createElement("span");
                span.textContent = node.textContent;
                node.replaceWith(span);
            }
        }
    });

    const sourceSignature = Array.isArray(sources) ? sources.length : 0;
    const nextBlocks = [...staging.children];
    const nextHtmls = nextBlocks.map((el) => {
        const slotExprs = [
            ...(el.matches?.(".forma-math-slot") ? [el] : []),
            ...el.querySelectorAll(".forma-math-slot")
        ].map((slot) => extracted.segments[Number(slot.dataset.mathIdx)]?.expr || "").join("|");
        return `${sourceSignature}:${slotExprs}:${el.outerHTML}`;
    });
    const existingChildren = [...target.children];

    let matchedPrefix = 0;
    while (
        matchedPrefix < existingChildren.length &&
        matchedPrefix < nextHtmls.length &&
        existingChildren[matchedPrefix].dataset.rawBlockHtml === nextHtmls[matchedPrefix]
    ) {
        matchedPrefix++;
    }

    const reusableFigures = new Map();
    if (preservedFigures) {
        preservedFigures.forEach((list, src) => reusableFigures.set(src, [...list]));
    }
    for (let i = matchedPrefix; i < existingChildren.length; i++) {
        collectInlineFigures(existingChildren[i], reusableFigures);
    }

    const citationContext = { seenUrls: new Set(), count: 0, maxInlineCitations: 3 };
    for (let i = 0; i < matchedPrefix; i++) {
        existingChildren[i].querySelectorAll(".citation-link").forEach((el) => {
            const href = el.getAttribute("href") || el.href || "";
            if (href) citationContext.seenUrls.add(href);
            citationContext.count += 1;
        });
    }

    for (let i = matchedPrefix; i < nextBlocks.length; i++) {
        const upgraded = upgradeMarkdownBlock(nextBlocks[i], reusableFigures, sources, extracted.segments, images, { drawerArticle, drawerExtras, replyText, citationContext, collapseLongCode });
        upgraded.dataset.rawBlockHtml = nextHtmls[i];
        if (i < existingChildren.length) {
            target.replaceChild(upgraded, existingChildren[i]);
        } else {
            target.appendChild(upgraded);
        }
    }

    for (let i = existingChildren.length - 1; i >= nextBlocks.length; i--) {
        existingChildren[i].remove();
    }
}

function createRunnerElements(language, source) {
    const panel = document.createElement("section");
    panel.className = "code-runner";
    panel.hidden = true;
    const frame = document.createElement("iframe");
    frame.className = "code-preview";
    frame.title = "Результат выполнения кода";
    frame.setAttribute("sandbox", "allow-scripts allow-forms allow-modals allow-popups");
    frame.allowFullscreen = true;
    frame.hidden = !["html", "htm", "javascript", "js", "css", "svg"].includes(language.toLowerCase());
    const notice = document.createElement("p");
    notice.className = "code-runner-notice";
    notice.hidden = false;
    notice.textContent = frame.hidden
        ? "Запуск с правами текущего пользователя. Вводите ответы в консоль, когда программа их запросит."
        : "Предпросмотр изолирован от сети и DOM приложения.";
    const terminal = document.createElement("div");
    terminal.className = "code-terminal";
    const terminalHeader = document.createElement("div");
    terminalHeader.className = "code-terminal-head";
    const terminalLabel = document.createElement("span");
    terminalLabel.className = "code-terminal-label";
    terminalLabel.textContent = "КОНСОЛЬ";
    const status = document.createElement("span");
    status.className = "code-terminal-status";
    status.textContent = "Готово к запуску";
    const expand = document.createElement("button");
    expand.type = "button";
    expand.className = "code-terminal-expand";
    expand.setAttribute("aria-label", "Развернуть окно теста на весь экран");
    expand.title = "На весь экран";
    expand.innerHTML = '<i class="fa-solid fa-expand"></i>';
    const output = document.createElement("pre");
    output.className = "code-output";
    output.setAttribute("aria-live", "polite");
    const inputForm = document.createElement("form");
    inputForm.className = "code-terminal-input";
    const inputField = document.createElement("input");
    inputField.type = "text";
    inputField.autocomplete = "off";
    inputField.maxLength = 4000;
    inputField.setAttribute("aria-label", "Строка ввода для программы");
    inputField.placeholder = frame.hidden ? "Введите значение и нажмите Enter…" : "Ввод доступен для локальных программ";
    inputField.disabled = true;
    const inputButton = document.createElement("button");
    inputButton.type = "submit";
    inputButton.setAttribute("aria-label", "Отправить ввод программе");
    inputButton.title = "Отправить ввод";
    inputButton.innerHTML = '<i class="fa-solid fa-arrow-up"></i>';
    inputButton.disabled = true;
    inputForm.append(inputField, inputButton);
    terminalHeader.append(terminalLabel, status, expand);
    terminal.append(terminalHeader, output, inputForm);
    panel.append(frame, notice, terminal);

    let sessionId = null;
    let eventSource = null;
    let active = false;
    let activeBlobUrl = "";
    const revokePreviewUrl = () => {
        if (activeBlobUrl) {
            URL.revokeObjectURL(activeBlobUrl);
            activeBlobUrl = "";
        }
    };
    const appendOutput = (text) => {
        output.textContent = (output.textContent + text).slice(-24_000);
        output.scrollTop = output.scrollHeight;
    };
    const setInputEnabled = (enabled) => {
        inputField.disabled = !enabled;
        inputButton.disabled = !enabled;
    };
    const setActive = (nextActive) => {
        active = nextActive;
        panel.dispatchEvent(new CustomEvent("runnerstatechange", { detail: { active } }));
    };
    panel.setActive = setActive;
    expand.addEventListener("click", async () => {
        if (document.fullscreenElement === panel) {
            try {
                await document.exitFullscreen();
            } catch (error) {
                status.textContent = `Не удалось закрыть полный экран: ${error.message}`;
            }
            return;
        }
        try {
            await panel.requestFullscreen();
        } catch (error) {
            status.textContent = `Не удалось развернуть окно: ${error.message}`;
        }
    });
    inputForm.addEventListener("submit", async (event) => {
        event.preventDefault();
        if (!sessionId) return;
        const line = inputField.value;
        inputField.value = "";
        appendOutput(`${line}\n`);
        try {
            const response = await fetch(`/api/code/sessions/${sessionId}/input`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ line })
            });
            const result = await response.json().catch(() => ({}));
            if (!response.ok) throw new Error(result.error || "Не удалось передать ввод программе.");
            inputField.focus();
        } catch (error) {
            appendOutput(`${error.message}\n`);
        }
    });
    panel.stop = async () => {
        if (!active && !sessionId && frame.hidden) return;
        setInputEnabled(false);
        if (eventSource) {
            eventSource.close();
            eventSource = null;
        }
        if (sessionId) {
            const response = await fetch(`/api/code/sessions/${sessionId}`, { method: "DELETE" });
            if (!response.ok) {
                const result = await response.json().catch(() => ({}));
                throw new Error(result.error || "Не удалось остановить программу.");
            }
            sessionId = null;
        }
        if (!frame.hidden) {
            revokePreviewUrl();
            frame.removeAttribute("srcdoc");
            frame.src = "about:blank";
        }
        setActive(false);
        status.textContent = "Тест остановлен";
    };
    panel.run = async () => {
        output.textContent = "";
        status.textContent = "Подготовка…";
        setInputEnabled(false);
        if (eventSource) {
            eventSource.close();
            eventSource = null;
        }
        if (sessionId) {
            await fetch(`/api/code/sessions/${sessionId}`, { method: "DELETE" });
            sessionId = null;
        }
        if (!frame.hidden) {
            setActive(true);
            revokePreviewUrl();
            const docHtml = buildRunnerDocument(language, source);
            const previewResp = await fetch("/api/code/preview", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ html: docHtml })
            });
            const previewData = await previewResp.json().catch(() => ({}));
            if (!previewResp.ok || !previewData.url) {
                throw new Error(previewData.error || "Не удалось запустить HTML-предпросмотр.");
            }
            frame.removeAttribute("srcdoc");
            frame.src = previewData.url;
            status.textContent = "Предпросмотр запущен";
            return;
        }
        status.textContent = "Компиляция…";
        const response = await fetch("/api/code/sessions", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ language, source })
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(result.error || "Не удалось выполнить локальный тест.");
        if (typeof result.sessionId !== "string") throw new Error("Сервер не вернул идентификатор консоли.");
        sessionId = result.sessionId;
        const stream = new EventSource(`/api/code/sessions/${sessionId}/events`);
        eventSource = stream;
        stream.onmessage = (event) => {
            if (eventSource !== stream) return;
            const update = JSON.parse(event.data);
            if (update.type === "output") {
                appendOutput(update.text || "");
            } else if (update.type === "status") {
                status.textContent = update.status === "running" ? "Программа запущена" : "Компиляция…";
                setActive(true);
                setInputEnabled(update.status === "running");
            } else if (update.type === "done") {
                setActive(false);
                setInputEnabled(false);
                if (update.cancelled) {
                    status.textContent = "Выполнение остановлено";
                } else if (update.phase === "compile") {
                    status.textContent = update.error || (update.timedOut ? "Компиляция: превышено время ожидания." : `Ошибка компиляции (код ${update.exitCode ?? "—"}).`);
                    if (update.output || update.error) appendOutput(`${update.output || update.error}\n`);
                } else if (update.error) {
                    status.textContent = update.error;
                    appendOutput(`${update.output || update.error}\n`);
                } else if (update.timedOut) {
                    status.textContent = update.timeoutKind === "idle"
                        ? "Программа остановлена после 2 минут без активности."
                        : "Программа остановлена: превышен общий лимит в 5 минут.";
                } else if (update.outputLimitReached) {
                    status.textContent = "Вывод ограничен: достигнут лимит 24 КБ.";
                } else {
                    status.textContent = update.exitCode === 0
                        ? "Программа завершилась (код 0)"
                        : `Программа завершилась с ошибкой (код ${update.exitCode ?? "—"})`;
                }
                stream.close();
                eventSource = null;
            }
        };
        stream.onerror = () => {
            if (eventSource !== stream) return;
            stream.close();
            eventSource = null;
            setInputEnabled(false);
            status.textContent = "Соединение с консолью прервано. Нажмите «Перезапустить», чтобы запустить тест снова.";
        };
    };
    return { panel, output, run: panel.run, stop: panel.stop };
}

function buildRunnerDocument(language, source) {
    const policy = "<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' https:; style-src 'unsafe-inline' data: https:; img-src data: blob: https:; media-src data: blob: https:; font-src data: https:; connect-src 'none'; object-src 'none';\">";
    const bridge = `<script>(() => {
        let picking=false,marked,oldOutline;
        function unmark(){if(marked)marked.style.outline=oldOutline;marked=null}
        addEventListener("message",e=>{
            if(e.source!==parent||e.data?.type!=="forma-pick")return;
            picking=e.data.enabled===true;
            if(!picking)unmark();
        });
        addEventListener("pointerover",e=>{
            if(!picking||!e.target.style)return;
            unmark();marked=e.target;oldOutline=marked.style.outline;marked.style.outline="2px solid #648aff";
        },true);
        addEventListener("click",e=>{
            if(!picking||!e.isTrusted)return;
            e.preventDefault();e.stopImmediatePropagation();picking=false;unmark();
            const el=e.target.closest("button,a,input,select,textarea,[role=button]")||e.target;
            const path=[];
            for(let n=el;n&&n.nodeType===1&&path.length<7;n=n.parentElement){
                path.unshift(n.localName+(n.id?"#"+CSS.escape(n.id):":nth-child("+(Array.from(n.parentNode.children).indexOf(n)+1)+")"));
                if(n.id)break;
            }
            parent.postMessage({type:"forma-picked",path:path.join(" > ").slice(0,350),label:(el.getAttribute("aria-label")||el.textContent||"").trim().slice(0,65)},"*");
        },true);
        const reportLevel = (level, ...args) => parent.postMessage({
            type: "forma-code-output",
            level,
            text: args.map((value) => {
                try { return typeof value === "string" ? value : JSON.stringify(value); }
                catch { return String(value); }
            }).join(" ")
        }, "*");
        const report = (...args) => reportLevel("log", ...args);
        const memStore = () => {
            const map = new Map();
            return {
                getItem: (k) => (map.has(String(k)) ? map.get(String(k)) : null),
                setItem: (k, v) => map.set(String(k), String(v)),
                removeItem: (k) => map.delete(String(k)),
                clear: () => map.clear(),
                key: (i) => [...map.keys()][i] ?? null,
                get length() { return map.size; }
            };
        };
        try { void window.localStorage; } catch {
            Object.defineProperty(window, "localStorage", { value: memStore(), configurable: true });
        }
        try { void window.sessionStorage; } catch {
            Object.defineProperty(window, "sessionStorage", { value: memStore(), configurable: true });
        }
        console.log = (...args) => reportLevel("log", ...args);
        console.info = (...args) => reportLevel("log", ...args);
        console.warn = (...args) => reportLevel("warn", ...args);
        console.error = (...args) => reportLevel("error", ...args);
        const origAlert = window.alert ? window.alert.bind(window) : null;
        window.alert = (msg) => {
            report("Alert: " + msg);
            try { origAlert?.(msg); } catch {}
        };
        window.addEventListener("error", (e) => reportLevel("error", "Error: " + (e.message || "Script error") + (e.lineno ? " (line " + e.lineno + ")" : "")));
        window.addEventListener("unhandledrejection", (e) => reportLevel("error", "Promise Error: " + (e.reason?.message || e.reason || "Rejected")));
    })();</script>`;
    const normalized = language.toLowerCase();
    if (normalized === "html" || normalized === "htm") {
        const prefix = `<!doctype html><html><head>${policy}${bridge}</head>`;
        if (/<head\b[^>]*>/i.test(source)) {
            return source.replace(/<head\b[^>]*>/i, (head) => head + policy + bridge);
        }
        if (/<html\b[^>]*>/i.test(source)) {
            return source.replace(/<html\b[^>]*>/i, (htmlTag) => `${htmlTag}<head>${policy}${bridge}</head>`);
        }
        return prefix + source;
    }
    if (normalized === "svg") {
        return `<!doctype html><head>${policy}${bridge}<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#fff}</style></head><body>${source}</body>`;
    }
    if (normalized === "css") {
        return `<!doctype html>${policy}${bridge}<style>${source}</style><main><h2>CSS preview</h2><p>Проверочный текст</p><button>Кнопка</button></main>`;
    }
    const encoded = btoa(Array.from(new TextEncoder().encode(source), (byte) => String.fromCharCode(byte)).join(""));
    return `<!doctype html>${policy}${bridge}<body><main id="app"></main><script>try{new Function(new TextDecoder().decode(Uint8Array.from(atob("${encoded}"),c=>c.charCodeAt(0))))()}catch(error){console.error(error.stack||error.message)}</script></body>`;
}

function renderRichBlock(language, source) {
    const normalized = language.toLowerCase();
    if (window.FormaDiagrams?.renderCard) {
        const svgCard = window.FormaDiagrams.renderCard(normalized, source);
        if (svgCard) return svgCard;
    }
    const lines = source.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);

    if (normalized === "steps") {
        const card = document.createElement("div");
        card.className = "steps-list";
        lines.forEach((line, index) => {
            const divider = line.indexOf("|");
            const title = divider >= 0 ? line.slice(0, divider).trim() : "Шаг " + (index + 1);
            const copy = divider >= 0 ? line.slice(divider + 1).trim() : line;
            const step = document.createElement("div");
            step.className = "step-card";
            step.innerHTML = '<span class="step-number">' + String(index + 1).padStart(2, "0") + '</span><div><strong></strong><span></span></div>';
            step.querySelector("strong").textContent = title;
            step.querySelector("div span").textContent = copy;
            card.appendChild(step);
        });
        return card;
    }

    if (normalized === "timeline") {
        const card = document.createElement("div");
        card.className = "timeline-list";
        lines.forEach((line) => {
            const divider = line.indexOf("|");
            const item = document.createElement("div");
            item.className = "timeline-item";
            if (divider >= 0) {
                const time = document.createElement("strong");
                time.textContent = line.slice(0, divider).trim() + "  ";
                item.append(time, document.createTextNode(line.slice(divider + 1).trim()));
            } else item.textContent = line;
            card.appendChild(item);
        });
        return card;
    }

    if (["diagram", "flowchart", "graph"].includes(normalized)) {
        const card = document.createElement("section");
        card.className = "rich-diagram";
        card.innerHTML = '<div class="diagram-head"><span>Схема ответа</span><span>Связи</span></div><div class="diagram-grid"></div>';
        const grid = card.querySelector(".diagram-grid");
        grid.style.setProperty("--diagram-columns", Math.min(3, Math.max(1, lines.length)));
        lines.forEach((line) => {
            const node = document.createElement("div");
            node.className = "diagram-node";
            node.textContent = line.replace(/^[-*]+\s*/, "");
            grid.appendChild(node);
        });
        return card;
    }

    if (["metric", "metrics", "kpi"].includes(normalized)) {
        const card = document.createElement("div");
        card.className = "metrics-grid";
        card.style.setProperty("--metric-columns", Math.min(3, Math.max(1, lines.length)));
        lines.forEach((line) => {
            const divider = line.indexOf("|");
            const metric = document.createElement("div");
            metric.className = "metric-card";
            const value = document.createElement("strong");
            const label = document.createElement("span");
            value.textContent = divider >= 0 ? line.slice(0, divider).trim() : line;
            label.textContent = divider >= 0 ? line.slice(divider + 1).trim() : "Показатель";
            metric.append(value, label);
            card.appendChild(metric);
        });
        return card;
    }

    if (normalized === "chart") {
        const card = document.createElement("div");
        card.className = "rich-chart";
        let values = lines.map((line) => {
            const divider = line.indexOf("|");
            return { label: divider >= 0 ? line.slice(0, divider).trim() : line, value: divider >= 0 ? Number(line.slice(divider + 1)) : 50 };
        });
        const max = Math.max(...values.map((item) => Math.abs(item.value) || 1));
        values.forEach((item) => {
            const bar = document.createElement("div");
            bar.className = "chart-bar";
            bar.style.height = Math.max(8, (item.value / max) * 100) + "%";
            const label = document.createElement("span");
            label.textContent = item.label;
            bar.appendChild(label);
            card.appendChild(bar);
        });
        return card;
    }

    if (["formula", "math"].includes(normalized)) {
        const card = document.createElement("div");
        card.className = "formula-card";
        card.textContent = lines.join("  ");
        return card;
    }

    if (["callout", "note", "warning", "tip"].includes(normalized)) {
        const card = document.createElement("div");
        card.className = "callout-card";
        card.innerHTML = '<i class="fa-solid fa-lightbulb"></i><p></p>';
        card.querySelector("p").textContent = lines.join(" ");
        return card;
    }

    return null;
}

function safeExternalUrl(value) {
    if (typeof value !== "string" || value.length > 2048) return "";
    try {
        const url = new URL(value);
        return url.protocol === "https:" && !url.username && !url.password ? url.href : "";
    } catch {
        return "";
    }
}

function renderSearchCards(container, searchResults = {}, offers = []) {
    const sources = Array.isArray(searchResults.sources) ? searchResults.sources : [];
    const images = Array.isArray(searchResults.images) ? searchResults.images : [];
    if (!sources.length && !offers.length && !images.length) return;

    const section = document.createElement("section");
    section.className = "web-results";
    const heading = document.createElement("h3");
    heading.textContent = offers.length ? "Найденные предложения" : "Источники";
    section.appendChild(heading);

    if (offers.length) {
        const grid = document.createElement("div");
        grid.className = "web-result-grid";
        offers.forEach((offer) => {
            const url = safeExternalUrl(offer.url);
            if (!url) return;
            const card = document.createElement("article");
            card.className = "web-result-card product-result-card";
            const imageUrl = safeExternalUrl(offer.imageUrl);
            if (imageUrl) {
                const image = document.createElement("img");
                image.className = "web-result-image";
                image.src = imageUrl;
                image.alt = "";
                image.loading = "lazy";
                image.referrerPolicy = "no-referrer";
                card.appendChild(image);
            } else {
                const placeholder = document.createElement("span");
                placeholder.className = "web-result-image web-result-placeholder";
                placeholder.innerHTML = '<i class="fa-solid fa-image"></i>';
                card.appendChild(placeholder);
            }
            const details = document.createElement("div");
            details.className = "web-result-details";
            const title = document.createElement("h4");
            title.textContent = String(offer.title || "Предложение");
            const price = document.createElement("strong");
            price.className = "web-result-price";
            price.textContent = String(offer.price || "Цена не указана");
            details.append(title, price);
            if (offer.location) {
                const location = document.createElement("span");
                location.className = "web-result-location";
                location.textContent = String(offer.location);
                details.appendChild(location);
            }
            if (offer.description) {
                const description = document.createElement("p");
                description.textContent = String(offer.description);
                details.appendChild(description);
            }
            const link = document.createElement("a");
            link.href = url;
            link.target = "_blank";
            link.rel = "noopener noreferrer";
            link.textContent = "Открыть на площадке";
            link.className = "web-result-link";
            details.appendChild(link);
            card.appendChild(details);
            grid.appendChild(card);
        });
        if (grid.childElementCount) section.appendChild(grid);
    } else {
        const grid = document.createElement("div");
        grid.className = "web-result-grid source-result-grid";
        const sourceList = sources.length ? sources : images.map((image) => ({
            title: image.title,
            domain: image.domain,
            url: image.sourceUrl
        }));
        sourceList.slice(0, 8).forEach((source) => {
            const url = safeExternalUrl(source.url);
            if (!url) return;
            const card = document.createElement("a");
            card.className = "web-result-card source-result-card";
            card.href = url;
            card.target = "_blank";
            card.rel = "noopener noreferrer";
            const host = (() => { try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return ""; } })();
            const matchedPreview = images.find((image) => image?.sourceUrl === url) || images.find((image) => {
                const imageHost = (() => { try { return new URL(image.sourceUrl || image.url).hostname.replace(/^www\./, ""); } catch { return ""; } })();
                return imageHost && imageHost === host;
            });
            const primaryPhotoUrl = safeExternalUrl(source.imageUrl || matchedPreview?.url || "");
            const siteIconUrl = safeExternalUrl(source.iconUrl || "") ||
                (host ? `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=128` : "");
            const initialSrc = primaryPhotoUrl || siteIconUrl;
            if (initialSrc) {
                const image = document.createElement("img");
                image.className = "web-result-image" + (primaryPhotoUrl ? "" : " is-site-icon");
                image.src = initialSrc;
                image.alt = "";
                image.loading = "eager";
                image.decoding = "async";
                image.referrerPolicy = "no-referrer";
                image.addEventListener("error", () => {
                    if (!image.dataset.triedIcon && siteIconUrl && image.src !== siteIconUrl) {
                        image.dataset.triedIcon = "1";
                        image.classList.add("is-site-icon");
                        image.src = siteIconUrl;
                        return;
                    }
                    const placeholder = document.createElement("span");
                    placeholder.className = "web-result-image web-result-placeholder";
                    placeholder.innerHTML = '<i class="fa-solid fa-arrow-up-right-from-square"></i>';
                    image.replaceWith(placeholder);
                });
                card.appendChild(image);
            } else {
                const placeholder = document.createElement("span");
                placeholder.className = "web-result-image web-result-placeholder";
                placeholder.innerHTML = '<i class="fa-solid fa-arrow-up-right-from-square"></i>';
                card.appendChild(placeholder);
            }
            const details = document.createElement("span");
            details.className = "web-result-details";
            const title = document.createElement("strong");
            title.textContent = String(source.title || host).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim() || host;
            const domain = document.createElement("small");
            const dateIso = source.modifiedAt || source.publishedAt || "";
            const dateText = dateIso ? ` · ${String(dateIso).slice(0, 10)}` : "";
            domain.textContent = `${String(source.domain || host)}${dateText}`;
            details.append(title, domain);
            card.appendChild(details);
            grid.appendChild(card);
        });
        if (grid.childElementCount) section.appendChild(grid);
    }
    container.appendChild(section);
}

const GEMINI_SPARK_SVG = '<svg class="ag-gemini-avatar-svg" viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M12 1.5C12.35 7.45 16.55 11.65 22.5 12C16.55 12.35 12.35 16.55 12 22.5C11.65 16.55 7.45 12.35 1.5 12C7.45 11.65 11.65 7.45 12 1.5Z"/></svg>';

const VOICE_WAVE_SVG = `<svg class="message-voice-icon" width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M2.5 6.5v3M5.5 3.5v9M8.5 5v6M11.5 2.5v11M14.5 6v4"/></svg>`;

function renderMessage(role, text, { incomplete = false, chatId = activeId, attachments = [], searchResults = {}, offers = [], thoughts = "", thoughtDurationMs = 0, routedModel = "", routedStrength = "", preservedFigures = null, settled = false, messageIndex = null, variants = null, activeVariant = 0, compareMode = false, isLastMessage = false, voiceInput = false } = {}) {
    const item = document.createElement("article");
    item.className = "message " + role + (settled ? " is-settled" : "") + (role === "user" && voiceInput ? " is-voice-input" : "");
    item.dataset.chatId = chatId || "";
    if (incomplete) item.dataset.incomplete = "true";
    if (Number.isInteger(messageIndex)) item.dataset.messageIndex = String(messageIndex);
    const avatar = document.createElement("span");
    avatar.className = "avatar";
    if (role === "user") {
        const icon = document.createElement("i");
        icon.className = "fa-solid fa-user";
        avatar.append(icon);
        window.formaPhoto.paint(avatar,window.formaUser);
    } else {
        avatar.innerHTML = GEMINI_SPARK_SVG;
    }
    const content = document.createElement("div");
    content.className = "message-content";
    const label = document.createElement("p");
    label.className = "message-meta";
    label.textContent = role === "user"
        ? "Вы"
        : routedModel
            ? `Gemini · ${routedModel}${routedStrength ? ` · ${formatStrengthBadge(routedStrength)}` : ""}`
            : "Gemini";
    const body = document.createElement("div");
    body.className = "message-text";
    if (role === "assistant" && !window.formaUser?.isGuest) {
        const unifiedGallery = collectMessageGalleryImages(text, searchResults);
        renderMarkdown(body, text, {
            preservedFigures,
            sources: searchResults?.sources || [],
            images: unifiedGallery,
            drawerArticle: searchResults?.drawerArticle || "",
            drawerExtras: searchResults?.drawerExtras || null,
            replyText: text,
            collapseLongCode: Boolean(settled && !isLastMessage)
        });
    }
    else if (role === "assistant") {
        body.textContent = text;
        if (searchResults?.sources?.length) {
            linkifyPlainUrlsAndCitations(body, searchResults.sources, {maxInlineCitations:14});
        }
    }
    else {
        body.textContent = String(text || "").replace(/^\s*\n+|\n+\s*$/g, "");
        if (attachments.length) {
            const list = document.createElement("div");
            list.className = "message-attachments";
            attachments.forEach((attachment) => {
                const chip = document.createElement("button");
                chip.type = "button";
                const localImageUrl = safeGeneratedImageUrl(attachment.url || "") || (attachment._sourceFile && attachment.url?.startsWith("blob:") ? attachment.url : "");
                const hasImagePreview = attachment.kind === "image" && (
                    Boolean(localImageUrl) ||
                    (typeof attachment.previewData === "string" &&
                    /^data:image\/(?:jpeg|png|webp|gif);base64,[\da-z+/]+=*$/i.test(attachment.previewData))
                );
                chip.className = `message-attachment${hasImagePreview ? " image-only" : ""}`;
                chip.setAttribute("aria-label", attachment.kind === "image"
                    ? `Открыть изображение ${attachment.name}`
                    : `Открыть файл ${attachment.name}`);
                if (hasImagePreview) {
                    const image = document.createElement("img");
                    image.className = "message-image-attachment";
                    image.src = localImageUrl || attachment.previewData;
                    image.alt = "";
                    image.loading = "lazy";
                    chip.append(image);
                } else {
                    const icon = document.createElement("i");
                    const lowerName = (attachment.name || "").toLowerCase();
                    icon.className = attachment.kind === "image"
                        ? "fa-regular fa-image"
                        : attachment.kind === "pdf" || lowerName.endsWith(".pdf")
                            ? "fa-regular fa-file-pdf"
                            : /\.(?:xlsx|ods|csv|tsv)$/.test(lowerName)
                                ? "fa-regular fa-file-excel"
                                : /\.(?:docx|odt|rtf)$/.test(lowerName)
                                    ? "fa-regular fa-file-word"
                                    : "fa-solid fa-file-code";
                    const name = document.createElement("span");
                    name.textContent = attachment.name;
                    chip.append(icon, name);
                }
                chip.addEventListener("click", () => openMessageAttachmentPreview(attachment));
                list.appendChild(chip);
            });
            body.appendChild(list);
        }
        if (voiceInput) {
            const voiceBadge = document.createElement("span");
            voiceBadge.className = "message-voice-badge";
            const voiceLabel = typeof window.formaT === "function" ? window.formaT("Введено голосом") : "Введено голосом";
            voiceBadge.setAttribute("role", "img");
            voiceBadge.setAttribute("aria-label", voiceLabel);
            voiceBadge.innerHTML = VOICE_WAVE_SVG;
            body.appendChild(voiceBadge);
        }
    }
    if (role === "assistant" && typeof thoughts === "string" && thoughts.trim()) {
        const thoughtStream = document.createElement("details");
        thoughtStream.className = "ag-thought-stream";
        const summary = document.createElement("summary");
        summary.className = "ag-thought-stream-head";
        const tr = (s) => (typeof window.formaT === "function" ? window.formaT(s) : s);
        const sec = thoughtDurationMs ? ` · ${Math.max(1, Math.round(thoughtDurationMs / 1000))} сек` : "";
        summary.innerHTML = `<span class="ag-thought-dot"></span><span class="ag-thought-title">${tr(`Ход рассуждений${sec}`)}</span><i class="fa-solid fa-chevron-down ag-thought-chevron"></i>`;
        const thoughtBody = document.createElement("div");
        thoughtBody.className = "ag-thought-stream-body ag-thought-body";
        thoughtBody.textContent = thoughts.trim();
        thoughtStream.append(summary, thoughtBody);
        content.append(label, thoughtStream, body);
    } else {
        content.append(label, body);
    }
    if (role === "assistant" && compareMode && Array.isArray(variants) && variants.length >= 2 && !window.formaUser?.isGuest) {
        const arena = document.createElement("div");
        arena.className = "compare-arena";
        variants.slice(0, 2).forEach((v, vIdx) => {
            const col = document.createElement("div");
            col.className = "compare-col" + (vIdx === activeVariant ? " is-selected" : "");
            const head = document.createElement("div");
            head.className = "compare-col-head";
            const badge = document.createElement("span");
            badge.className = "compare-model-badge";
            badge.textContent = v.routedModel || `Модель ${vIdx + 1}`;
            const pickBtn = document.createElement("button");
            pickBtn.type = "button";
            pickBtn.className = "compare-pick-btn";
            pickBtn.innerHTML = '<i class="fa-solid fa-check"></i><span>Выбрать ответ</span>';
            pickBtn.addEventListener("click", () => switchMessageVariant(chatId, messageIndex, vIdx, { acceptCompare: true }));
            head.append(badge, pickBtn);
            const colBody = document.createElement("div");
            colBody.className = "compare-col-body message-text";
            renderMarkdown(colBody, v.text || "");
            col.append(head, colBody);
            arena.appendChild(col);
        });
        body.replaceChildren(arena);
    }
    if (role === "assistant" && !window.formaUser?.isGuest) {
        renderSearchCards(content, searchResults, offers);
    }
    if (role === "assistant" && incomplete) {
        const continueButton = document.createElement("button");
        continueButton.type = "button";
        continueButton.className = "continue-response";
        continueButton.innerHTML = '<i class="fa-solid fa-arrow-rotate-right"></i><span>Продолжить ответ</span>';
        continueButton.addEventListener("click", () => continueResponse(chatId));
        content.append(continueButton);
    }
    if (Number.isInteger(messageIndex) && (text.trim() || role === "user")) {
        const actionsBar = buildMessageActionsBar({
            role,
            text,
            chatId,
            messageIndex,
            variants,
            activeVariant,
            item,
            body
        });
        if (actionsBar) content.appendChild(actionsBar);
    }
    if (role === "assistant" && isLastMessage && !incomplete && !compareMode && text.trim()) {
        const ask=currentChat()?.messages?.[messageIndex-1]?.text || "";
        if(ask) suggestNext(content,chatId,ask,text);
    }
    if(role==="assistant"&&!incomplete)window.studio71?.enhance(body,searchResults);
    item.append(avatar, content);
    messages.appendChild(item);
}

const nextRequests=new Map();
function suggestNext(content,chatId,question,answer){
    const lang=window.formaGetLang?.()||"ru";
    const data={task:"follow",lang,question:question.slice(0,2200),answer:answer.slice(0,4200)};
    const key=JSON.stringify([chatId,data]);
    setTimeout(async()=>{
        if(!content.isConnected||activeId!==chatId)return;
        if(!nextRequests.has(key)){
            if(nextRequests.size>=48)nextRequests.delete(nextRequests.keys().next().value);
            nextRequests.set(key,api("/api/interface-ai",{method:"POST",body:JSON.stringify(data)}).catch(()=>[]));
        }
        const labels=await nextRequests.get(key);
        if(chatId==="incognito"||!labels?.length)nextRequests.delete(key);
        if(!content.isConnected||activeId!==chatId||!Array.isArray(labels)||!labels.length)return;
        const wrap=document.createElement("div");
        wrap.className="message-followups";
        wrap.translate=false;
        for(const label of labels){
            const button=document.createElement("button");
            button.type="button";
            button.className="followup-pill";
            const icon=document.createElement("i");
            icon.className="fa-solid fa-arrow-turn-up";
            icon.setAttribute("aria-hidden","true");
            const span=document.createElement("span");
            span.textContent=label;
            button.append(icon,span);
            button.onclick=()=>{if(activeId===chatId&&!isChatGenerating(chatId))sendMessage(label);};
            wrap.append(button);
        }
        const atEnd=messages.scrollHeight-messages.clientHeight-messages.scrollTop<55;
        content.append(wrap);
        if(atEnd)messages.scrollTop=messages.scrollHeight;
    },200);
}

let activeSpeechBtn = null;
function stopSpeechSynthesis() {
    try {
        window.formaStopAudio?.("read");
    } catch {}
    if (activeSpeechBtn) {
        activeSpeechBtn.classList.remove("is-active");
        activeSpeechBtn.innerHTML = '<i class="fa-solid fa-volume-high"></i><span>Озвучить</span>';
        activeSpeechBtn = null;
    }
}

function stripMarkdownForSpeech(rawText) {
    return String(rawText || "")
        .replace(/```[\s\S]*?```/g, " Блок кода опущен. ")
        .replace(/!\[[^\]]*\]\([^)]+\)/g, "")
        .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
        .replace(/[#>*_`~]/g, "")
        .replace(/\s+/g, " ")
        .trim();
}

function buildMessageActionsBar({ role, text, chatId, messageIndex, variants, activeVariant, item, body }) {
    const bar = document.createElement("div");
    bar.className = "message-footer-actions";

    const copyBtn = document.createElement("button");
    copyBtn.type = "button";
    copyBtn.className = "message-action-btn";
    copyBtn.innerHTML = '<i class="fa-regular fa-copy"></i><span>Копировать</span>';
    copyBtn.addEventListener("click", async () => {
        try {
            await navigator.clipboard.writeText(text);
            copyBtn.innerHTML = '<i class="fa-solid fa-check"></i><span>Скопировано</span>';
            setTimeout(() => {
                copyBtn.innerHTML = '<i class="fa-regular fa-copy"></i><span>Копировать</span>';
            }, 1400);
        } catch {
            showToast("Браузер не разрешил копирование.");
        }
    });

    if (role === "user") {
        const editBtn = document.createElement("button");
        editBtn.type = "button";
        editBtn.className = "message-action-btn";
        editBtn.innerHTML = '<i class="fa-regular fa-pen-to-square"></i><span>Изменить</span>';
        editBtn.addEventListener("click", () => {
            if (isChatGenerating(chatId)) {
                showToast("Дождитесь окончания генерации.");
                return;
            }
            if (item.querySelector(".message-inline-edit")) return;
            body.hidden = true;
            bar.hidden = true;
            const editor = document.createElement("div");
            editor.className = "message-inline-edit";
            const ta = document.createElement("textarea");
            ta.className = "message-inline-edit-input";
            ta.value = text;
            const controls = document.createElement("div");
            controls.className = "message-inline-edit-controls";
            const cancelBtn = document.createElement("button");
            cancelBtn.type = "button";
            cancelBtn.className = "message-action-btn";
            cancelBtn.textContent = "Отмена";
            const saveBtn = document.createElement("button");
            saveBtn.type = "button";
            saveBtn.className = "message-action-btn is-active";
            saveBtn.innerHTML = '<i class="fa-solid fa-paper-plane"></i><span>Сохранить и отправить</span>';
            cancelBtn.addEventListener("click", () => {
                editor.remove();
                body.hidden = false;
                bar.hidden = false;
            });
            saveBtn.addEventListener("click", async () => {
                const nextText = ta.value.trim();
                if (!nextText) return;
                saveBtn.disabled = true;
                try {
                    const truncated = await api(`/api/chats/${chatId}/truncate`, {
                        method: "POST",
                        body: JSON.stringify({ messageIndex })
                    });
                    if (truncated?.chat) {
                        const idx = chats.findIndex((c) => c.id === chatId);
                        if (idx >= 0) chats[idx] = truncated.chat;
                        cacheChats();
                        openChat(chatId, false, { skipRise: true });
                    }
                    await sendMessage(nextText);
                } catch (err) {
                    showToast(err?.message || "Не удалось изменить сообщение.");
                    saveBtn.disabled = false;
                }
            });
            controls.append(cancelBtn, saveBtn);
            editor.append(ta, controls);
            item.querySelector(".message-content")?.insertBefore(editor, body.nextSibling);
            ta.focus();
            ta.setSelectionRange?.(ta.value.length, ta.value.length);
        });
        bar.append(editBtn, copyBtn);
        return bar;
    }

    if (Array.isArray(variants) && variants.length > 1) {
        const nav = document.createElement("div");
        nav.className = "message-branch-nav";
        const prev = document.createElement("button");
        prev.type = "button";
        prev.className = "message-branch-btn";
        prev.disabled = activeVariant <= 0;
        prev.title = "Предыдущий вариант";
        prev.innerHTML = '<i class="fa-solid fa-chevron-left"></i>';
        const counter = document.createElement("span");
        counter.className = "message-branch-counter";
        counter.textContent = `${activeVariant + 1} / ${variants.length}`;
        const next = document.createElement("button");
        next.type = "button";
        next.className = "message-branch-btn";
        next.disabled = activeVariant >= variants.length - 1;
        next.title = "Следующий вариант";
        next.innerHTML = '<i class="fa-solid fa-chevron-right"></i>';
        prev.addEventListener("click", () => switchMessageVariant(chatId, messageIndex, activeVariant - 1));
        next.addEventListener("click", () => switchMessageVariant(chatId, messageIndex, activeVariant + 1));
        nav.append(prev, counter, next);
        bar.appendChild(nav);
    }

    if (!window.formaUser?.isGuest) {
        const regenBtn = document.createElement("button");
        regenBtn.type = "button";
        regenBtn.className = "message-action-btn";
        regenBtn.title = "Перегенерировать ответ (создать новую ветку)";
        regenBtn.innerHTML = '<i class="fa-solid fa-rotate-right"></i><span>Ещё вариант</span>';
        regenBtn.addEventListener("click", () => regenerateResponse(chatId, messageIndex));
        bar.appendChild(regenBtn);
    }

    if (typeof window !== "undefined" && ("AudioContext" in window || "speechSynthesis" in window)) {
        const speakBtn = document.createElement("button");
        speakBtn.type = "button";
        speakBtn.className = "message-action-btn";
        speakBtn.title = "Озвучить ответ";
        speakBtn.innerHTML = '<i class="fa-solid fa-volume-high"></i><span>Озвучить</span>';
        speakBtn.addEventListener("click", () => {
            if (activeSpeechBtn === speakBtn) {
                stopSpeechSynthesis();
                return;
            }
            const spoken = stripMarkdownForSpeech(text);
            if (!spoken) return;
            stopSpeechSynthesis();
            activeSpeechBtn = speakBtn;
            speakBtn.classList.add("is-active");
            speakBtn.innerHTML = '<i class="fa-solid fa-stop"></i><span>Стоп</span>';
            window.formaSpeak("read",spoken.slice(0,6000),window.formaGetLang?.() || "ru",()=>{
                if(activeSpeechBtn===speakBtn) stopSpeechSynthesis();
            });
        });
        bar.appendChild(speakBtn);
    }

    bar.appendChild(copyBtn);
    return bar;
}

const variantWrites=new Map();
function switchMessageVariant(chatId,messageIndex,variantIndex,{acceptCompare=false}={}){
    if(isChatGenerating(chatId))return;
    const chat=currentChat();
    if(chat?.id!==chatId)return;
    const msg=chat.messages[messageIndex], chosen=msg?.variants?.[variantIndex];
    if(!chosen)return;
    stopSpeechSynthesis();
    const key=chatId+":"+messageIndex;
    const queue=variantWrites.get(key)||{saved:{...msg},pending:Promise.resolve()};
    function paint(){
        if(activeId!==chatId||currentChat()?.messages[messageIndex]!==msg)return;
        const old=messages.querySelector('.message.assistant[data-message-index="'+messageIndex+'"]');
        if(!old)return;
        const top=messages.scrollTop;
        renderMessage("assistant",msg.text,{...msg,chatId,messageIndex,settled:true,isLastMessage:messageIndex===chat.messages.length-1});
        old.replaceWith(messages.lastElementChild);
        messages.scrollTop=top;
    }
    for(const k of ["text","incomplete","routedModel","routedStrength","thoughts","thoughtDurationMs","searchResults","offers"]) {
        if(chosen[k]===undefined)delete msg[k];else msg[k]=chosen[k];
    }
    msg.activeVariant=variantIndex;
    if(acceptCompare)msg.compareMode=false;
    paint();
    if(chatId==="incognito")return;
    const snapshot={...msg};
    const pending=queue.pending.then(async()=>{
        if(!acceptCompare && queue.pending!==pending)return;
        try{
            await api("/api/chats/"+chatId+"/variant",{method:"PATCH",body:JSON.stringify({messageIndex,variantIndex,acceptCompare})});
            queue.saved=snapshot;
        }catch(err){
            if(queue.pending===pending){
                for(const k of Object.keys(snapshot))if(!(k in queue.saved))delete msg[k];
                Object.assign(msg,queue.saved);
                paint();
                showToast(err.message||"Не удалось переключить вариант.");
            }
        }finally{
            if(queue.pending===pending){variantWrites.delete(key);cacheChats();}
        }
    });
    queue.pending=pending;
    variantWrites.set(key,queue);
}

async function regenerateResponse(chatId, targetMessageIndex) {
    if (isChatGenerating(chatId)) return;
    const chat = chats.find((c) => c.id === chatId);
    if (!chat || targetMessageIndex < 1 || chat.messages[targetMessageIndex]?.role !== "assistant") return;
    stopSpeechSynthesis();
    activeId = chatId;
    const targetMsgEl = messages.querySelector(`.message.assistant[data-chat-id="${chatId}"][data-message-index="${targetMessageIndex}"]`);
    if (targetMsgEl) {
        let sib = targetMsgEl.nextElementSibling;
        while (sib) {
            const next = sib.nextElementSibling;
            sib.remove();
            sib = next;
        }
        targetMsgEl.remove();
    }
    const regenJob = {
        chatId,
        controller: new AbortController(),
        continuation: false,
        regenerate: true,
        quiet: !chat.messages[targetMessageIndex-1]?.attachments?.length && chat.messages[targetMessageIndex-1]?.text?.length<=140,
        targetMessageIndex,
        task: "thinking",
        label: "Генерирую новый вариант…",
        domains: [],
        thoughts: "",
        thoughtDurationMs: 0,
        streamedReply: "",
        routedModel: "",
        routedStrength: ""
    };
    activeGenerations.set(chatId, regenJob);
    renderHistory();
    syncSendState();
    showTyping("thinking", regenJob.label);
    try {
        await requestChat(chatId, {
            regenerate: true,
            targetMessageIndex,
            job: regenJob
        });
    } catch (error) {
        activeGenerations.delete(chatId);
        renderHistory();
        syncSendState();
        if (activeId === chatId) openChat(chatId, false, { skipRise: true });
        if (error?.name !== "AbortError") {
            showToast(error?.message || "Не удалось перегенерировать ответ.");
        }
    }
}

function stopAttachmentViewerMedia() {
    if (!viewerVideoPanel) return;
    viewerVideoPanel.querySelectorAll("video").forEach((v) => {
        try { v.pause(); v.removeAttribute("src"); } catch {}
    });
    viewerVideoPanel.replaceChildren();
    viewerVideoPanel.hidden = true;
}

function buildEmbedPlayUrl(embedUrl, { autoplay = true } = {}) {
    try {
        const u = new URL(embedUrl);
        if (autoplay) u.searchParams.set("autoplay", "1");
        u.searchParams.set("rel", "0");
        u.searchParams.set("playsinline", "1");
        return u.href;
    } catch {
        return embedUrl;
    }
}

function openAttachmentViewer(attachment) {
    if(typeof File!=="undefined" && attachment instanceof File)return openPendingFilePreview(attachment);
    if(attachment.kind!=="image" && typeof attachment.text!=="string"){
        const payload=attachment.content ?? attachment.previewText;
        if(typeof payload==="string")attachment={...attachment,text:payload};
        else if(attachment.data && attachment.kind==="code"){
            try{attachment={...attachment,text:new TextDecoder().decode(Uint8Array.from(atob(attachment.data),c=>c.charCodeAt(0)))};}catch{}
        }
    }
    viewerTitle.textContent = attachment.name || "Предпросмотр";
    viewerImageViewport.hidden = true;
    viewerCodePanel.hidden = true;
    stopAttachmentViewerMedia();
    if (viewerImageZoomControls) viewerImageZoomControls.hidden = false;
    attachmentImageZoom = 1;
    viewerZoomLabel.textContent = "100%";

    const safeVideoUrl = safeExternalUrl(attachment.videoUrl || "");
    const safeEmbedUrl = safeExternalUrl(attachment.embedUrl || "");
    const isVideoAttachment = attachment.kind === "video" || Boolean(safeVideoUrl || safeEmbedUrl);

    if (isVideoAttachment && viewerVideoPanel) {
        if (viewerImageZoomControls) viewerImageZoomControls.hidden = true;
        if (safeVideoUrl) {
            const video = document.createElement("video");
            video.className = "attachment-viewer-video";
            video.src = safeVideoUrl;
            const poster = safeExternalUrl(attachment.url || "");
            if (poster) video.poster = poster;
            video.controls = true;
            video.autoplay = true;
            video.playsInline = true;
            video.preload = "metadata";
            viewerVideoPanel.appendChild(video);
        } else if (safeEmbedUrl) {
            const iframe = document.createElement("iframe");
            iframe.className = "attachment-viewer-iframe";
            iframe.src = buildEmbedPlayUrl(safeEmbedUrl, { autoplay: true });
            iframe.title = attachment.name || "Видео";
            iframe.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen";
            iframe.allowFullscreen = true;
            iframe.referrerPolicy = "strict-origin-when-cross-origin";
            viewerVideoPanel.appendChild(iframe);
        } else {
            showToast("Предпросмотр видео недоступен.");
            return;
        }
        viewerVideoPanel.hidden = false;
        if (!attachmentViewer.open) attachmentViewer.showModal();
        return;
    }

    const isImageAttachment = attachment.kind === "image" ||
        String(attachment.mimeType || "").startsWith("image/") ||
        /\.(?:png|jpe?g|jfif|webp|gif|bmp|avif)$/i.test(attachment.name || "");

    if (isImageAttachment) {
        const inlineRaw = attachment.data && attachment.mimeType
            ? `data:${attachment.mimeType};base64,${attachment.data}`
            : "";
        const imageSrc = safeGeneratedImageUrl(attachment.url || "") || safeDataImageUrl(attachment.previewData) ||
            safeDataImageUrl(attachment.url) ||
            safeDataImageUrl(inlineRaw) ||
            (attachment._sourceFile && attachment.url?.startsWith("blob:") ? attachment.url : "") ||
            safeGeneratedImageUrl(attachment.url || "") ||
            safeExternalUrl(attachment.url || "");
        if (!imageSrc) {
            showToast("Предпросмотр изображения недоступен.");
            return;
        }
        viewerImage.onerror = () => {
            viewerImage.onerror = null;
            if (attachmentViewer.open) attachmentViewer.close();
            showToast("Предпросмотр изображения недоступен.");
        };
        viewerImage.src = imageSrc;
        viewerImageViewport.hidden = false;
    } else if (typeof attachment.text === "string") {
        const code = viewerCode.querySelector("code") || viewerCode.appendChild(document.createElement("code"));
        const extension = attachment.name && attachment.name.includes(".") ? attachment.name.split(".").at(-1).toLowerCase() : "";
        const languageAliases = {
            py: "python", pyw: "python", cc: "cpp", cxx: "cpp", hpp: "cpp", hxx: "cpp",
            cs: "csharp", rs: "rust", js: "javascript", mjs: "javascript", cjs: "javascript",
            jsx: "javascript", ts: "typescript", tsx: "typescript", htm: "html", yml: "yaml",
            sh: "bash", bash: "bash", md: "markdown", kt: "kotlin", kts: "kotlin", ps1: "powershell"
        };
        const language = attachment.language?.toLowerCase() || extension;
        const highlightLanguage = languageAliases[language] || language;
        const safeText = attachment.text;
        let highlightedHtml = "";
        let resolvedLang = "";
        if (typeof hljs !== "undefined" && safeText.length <= 120_000) {
            try {
                const detectedLanguage = highlightLanguage && hljs.getLanguage(highlightLanguage) ? highlightLanguage : null;
                if (detectedLanguage) {
                    highlightedHtml = hljs.highlight(safeText, { language: detectedLanguage, ignoreIllegals: true }).value;
                    resolvedLang = detectedLanguage;
                } else {
                    const detected = hljs.highlightAuto(safeText);
                    highlightedHtml = detected.value;
                    resolvedLang = detected.language || "";
                }
            } catch {
                highlightedHtml = "";
            }
        }
        if (highlightedHtml) {
            code.className = `hljs${resolvedLang ? ` language-${resolvedLang}` : ""}`;
            code.innerHTML = highlightedHtml;
        } else {
            code.className = "hljs";
            code.textContent = safeText;
        }
        viewerCodePanel.hidden = false;
        viewerCodePanel.scrollTop=viewerCodePanel.scrollLeft=0;
    } else if (attachment._sourceFile) {
        openPendingFilePreview(attachment._sourceFile);
        return;
    } else {
        showToast("Содержимое файла недоступно.");
        return;
    }

    if (!attachmentViewer.open) attachmentViewer.showModal();
    if (isImageAttachment && viewerImage.complete) setAttachmentImageZoom(attachmentImageZoom);
    else if (typeof attachment.text === "string") setAttachmentImageZoom(attachmentImageZoom);
}

function openMessageAttachmentPreview(attachment) {
    if (!attachment) return;
    if (attachment._sourceFile && attachment.kind !== "image" && typeof attachment.text !== "string") {
        openPendingFilePreview(attachment._sourceFile);
        return;
    }
    openAttachmentViewer(attachment);
}

function setAttachmentImageZoom(nextZoom) {
    attachmentImageZoom = Math.min(3, Math.max(0.5, nextZoom));
    viewerZoomLabel.textContent = `${Math.round(attachmentImageZoom * 100)}%`;
    if (!viewerCodePanel.hidden) {
        viewerCode.style.fontSize = `${13 * attachmentImageZoom}px`;
        return;
    }
    if (!viewerImage.naturalWidth || !viewerImageViewport.clientWidth) return;
    const fitScale = Math.min(
        viewerImageViewport.clientWidth / viewerImage.naturalWidth,
        Math.max(1, viewerImageViewport.clientHeight - 24) / viewerImage.naturalHeight
    );
    viewerImage.style.width = `${Math.round(viewerImage.naturalWidth * fitScale * attachmentImageZoom)}px`;
    viewerImage.style.height = `${Math.round(viewerImage.naturalHeight * fitScale * attachmentImageZoom)}px`;
}

function closeAttachmentViewer() {
    stopAttachmentViewerMedia();
    if (attachmentViewer.open) attachmentViewer.close();
}

function toggleAttachmentViewerFullscreen() {
    const isFullscreen = attachmentViewer.classList.toggle("is-fullscreen");
    const button = document.getElementById("attachmentViewerExpand");
    button.setAttribute("aria-expanded", String(isFullscreen));
    button.setAttribute("aria-label", isFullscreen ? "Свернуть просмотр" : "На весь экран");
    button.title = isFullscreen ? "Свернуть" : "На весь экран";
    button.querySelector("i").className = `fa-solid ${isFullscreen ? "fa-compress" : "fa-expand"}`;
    if (!viewerImageViewport.hidden) requestAnimationFrame(() => setAttachmentImageZoom(attachmentImageZoom));
}

async function openPendingFilePreview(file) {
    if (!file) return;
    if (file.type.startsWith("image/") || /\.(?:png|jpe?g|jfif|webp|gif|bmp|avif|svg)$/i.test(file.name || "")) {
        try {
            const dataUrl = await new Promise((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = () => resolve(String(reader.result || ""));
                reader.onerror = () => reject(new Error("read failed"));
                reader.readAsDataURL(file);
            });
            if (dataUrl) {
                openAttachmentViewer({ name: file.name, kind: "image", previewData: /\.jfif$/i.test(file.name)?dataUrl.replace(/^data:[^;]*;/,"data:image/jpeg;"):dataUrl });
                return;
            }
        } catch {}
        const objectUrl = URL.createObjectURL(file);
        openAttachmentViewer({ name: file.name, kind: "image", url: objectUrl });
        return;
    }
    const ext = (file.name.split(".").at(-1) || "").toLowerCase();
    const binaryDocs = new Set(["pdf", "docx", "xlsx", "pptx", "odt", "ods", "odp", "epub", "rtf"]);
    if (binaryDocs.has(ext)) {
        try {
            const encoded = await encodeAttachment(file);
            const preview = await api("/api/attachments/preview", {
                method: "POST",
                body: JSON.stringify({ attachment: encoded })
            });
            openAttachmentViewer(preview);
        } catch (error) {
            showToast("Не удалось открыть предпросмотр: " + error.message);
        }
        return;
    }
    try {
        const text = await file.text();
        openAttachmentViewer({ name: file.name, kind: "code", language: ext || "text", text });
    } catch {
        showToast("Не удалось прочитать содержимое файла.");
    }
}

function renderPendingAttachments() {
    attachmentList.replaceChildren();
    attachmentList.hidden = pendingAttachments.length === 0;
    pendingAttachments.forEach((file, index) => {
        const chip = document.createElement("span");
        chip.className = "attachment-chip";
        const openBtn = document.createElement("button");
        openBtn.type = "button";
        openBtn.className = "attachment-chip-open";
        openBtn.title = "Открыть " + file.name;
        openBtn.setAttribute("aria-label", "Открыть файл " + file.name);
        const icon = document.createElement("i");
        icon.className = file.type.startsWith("image/") ? "fa-regular fa-image" : "fa-solid fa-file-code";
        const name = document.createElement("span");
        name.textContent = file.name;
        openBtn.append(icon, name);
        openBtn.addEventListener("click", (event) => {
            event.stopPropagation();
            openPendingFilePreview(file);
        });
        chip.addEventListener("click", (event) => {
            if (event.target.closest(".remove-attachment")) return;
            openPendingFilePreview(file);
        });
        const pendingAttRef = file;
        const annotateBtn = document.createElement("button");
        annotateBtn.type = "button";
        annotateBtn.className = "annotate-attachment";
        annotateBtn.title = typeof window.formaT === "function" ? window.formaT("Разметить") : "Разметить";
        annotateBtn.setAttribute("aria-label", annotateBtn.title);
        annotateBtn.innerHTML = '<i class="fa-solid fa-pen"></i>';
        annotateBtn.addEventListener("click", (event) => {
            event.stopPropagation();
            window.formaAnnotatePendingImage?.(index, pendingAttRef);
        });
        const remove = document.createElement("button");
        remove.type = "button";
        remove.className = "remove-attachment";
        remove.setAttribute("aria-label", "Убрать файл " + file.name);
        remove.innerHTML = '<i class="fa-solid fa-xmark"></i>';
        remove.addEventListener("click", (event) => {
            event.stopPropagation();
            pendingAttachments.splice(index, 1);
            renderPendingAttachments();
            syncSendState();
        });
        if (file.type.startsWith("image/")) chip.append(openBtn, annotateBtn, remove);
        else if (/\.txt$/i.test(file.name) && !incognitoMode) {
            const styleBtn = document.createElement("button");
            styleBtn.type="button";
            styleBtn.className="style-chip";
            styleBtn.textContent="Мой стиль";
            styleBtn.title="Настроить стиль общения по TXT";
            styleBtn.addEventListener("click",event=>{
                event.stopPropagation();
                if(!window.formaStyle.intent(input.value,true)) input.value=("Общайся как я по этой переписке. "+input.value).trim();
                input.dispatchEvent(new Event("input"));
                input.focus();
            });
            chip.append(openBtn,styleBtn,remove);
        } else chip.append(openBtn, remove);
        attachmentList.appendChild(chip);
    });
}

const ALL_FILE_ACCEPT = ".py,.pyw,.pyi,.c,.h,.cc,.cpp,.cxx,.hpp,.hxx,.hh,.cs,.fs,.vb,.java,.kt,.kts,.scala,.groovy,.rs,.go,.rb,.erb,.php,.phtml,.js,.mjs,.cjs,.jsx,.ts,.tsx,.mts,.cts,.html,.htm,.xhtml,.css,.scss,.sass,.less,.json,.jsonc,.json5,.jsonl,.ndjson,.md,.mdx,.rst,.txt,.log,.csv,.tsv,.sql,.sqlite,.sh,.bash,.zsh,.fish,.ps1,.bat,.cmd,.yml,.yaml,.xml,.svg,.toml,.ini,.cfg,.conf,.properties,.env,.swift,.dart,.vue,.svelte,.astro,.prisma,.graphql,.gql,.proto,.tf,.tfvars,.hcl,.lua,.r,.rmd,.jl,.pl,.ex,.exs,.erl,.hs,.clj,.zig,.nim,.srt,.vtt,.tex,.bib,.ics,.eml,.pdf,.docx,.xlsx,.pptx,.odt,.ods,.odp,.epub,.rtf,.ipynb";
const SUPPORTED_CODE_AND_DOC_EXTS = new Set(
    ALL_FILE_ACCEPT.split(",").map((s) => s.replace(/^\./, "").toLowerCase()).concat([
        "dockerfile", "containerfile", "makefile", "procfile", "readme", "license", "changelog",
        "env", "gitignore", "gitattributes", "editorconfig", "eslintrc", "prettierrc", "npmrc", "dockerignore", "lock"
    ])
);

function isSupportedAttachment(file) {
    const imageTypes = new Set(["image/png", "image/jpeg", "image/webp", "image/gif"]);
    const base = (file.name || "").split(/[\\/]/).at(-1).toLowerCase();
    const extension = base.includes(".") ? base.split(".").at(-1).toLowerCase() : base;
    return imageTypes.has(file.type) || extension==="jfif" ||
        SUPPORTED_CODE_AND_DOC_EXTS.has(extension) ||
        SUPPORTED_CODE_AND_DOC_EXTS.has(base) ||
        file.type === "application/pdf" ||
        file.type.startsWith("text/");
}

function addPendingAttachments(files) {
    const richExts = new Set(["pdf", "docx", "xlsx", "pptx", "odt", "ods", "odp", "epub", "rtf", "ipynb"]);
    for (const file of files) {
        if (!isSupportedAttachment(file)) {
            showToast(`Формат файла «${file.name}» не поддерживается.`);
            continue;
        }
        const maxMb = 8;
        const fileLimit = maxMb * 1024 * 1024;
        if (file.size === 0 || file.size > fileLimit) {
            showToast(`Файл «${file.name}» пуст или превышает ${maxMb} МБ.`);
            continue;
        }
        if (pendingAttachments.length >= 10) {
            showToast("Можно прикрепить не более 10 файлов.");
            break;
        }
        const totalBytes = [...pendingAttachments, file].reduce((total, attachment) => total + attachment.size, 0);
        if (totalBytes > 8 * 1024 * 1024) {
            showToast("Общий размер вложений превышает 8 МБ.");
            continue;
        }
        pendingAttachments.push(file);
    }
    renderPendingAttachments();
    syncSendState();
}

async function encodeAttachment(file) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    let binary = "";
    const chunkSize = 0x8000;
    for (let offset = 0; offset < bytes.length; offset += chunkSize) {
        binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
    }
    return {
        name: file.name,
        mimeType: /\.jfif$/i.test(file.name) ? "image/jpeg" : file.type || "text/plain",
        data: btoa(binary)
    };
}

async function createImagePreview(file) {
    return file;
}

async function blobToBase64(blob) {
    const bytes = new Uint8Array(await blob.arrayBuffer());
    let binary = "";
    for (let offset = 0; offset < bytes.length; offset += 0x8000) {
        binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
    }
    return btoa(binary);
}

function openChat(id, focusInput = true, { preservedFigures = null, skipRise = false } = {}) {
    const chat = chats.find((item) => item.id === id);
    if (!chat) return;
    stopSpeechSynthesis();
    explicitNew=false;
    activeId = chat.id;
    window.studio71?.read(chat.id);
    restoreDraft();
    messages.replaceChildren();
    welcome.hidden = chat.messages.length > 0;
    chat.messages.forEach((message, index) => {
        const isFinalAssistant = index === chat.messages.length - 1 && message.role === "assistant";
        renderMessage(message.role, message.text, {
            incomplete: message.incomplete === true,
            chatId: chat.id,
            attachments: message.attachments || [],
            searchResults: message.searchResults || {},
            offers: message.offers || [],
            thoughts: message.thoughts || "",
            thoughtDurationMs: message.thoughtDurationMs || 0,
            routedModel: message.routedModel || "",
            routedStrength: message.routedStrength || "",
            preservedFigures: isFinalAssistant ? preservedFigures : null,
            settled: skipRise,
            messageIndex: index,
            variants: message.variants || null,
            activeVariant: Number.isInteger(message.activeVariant) ? message.activeVariant : 0,
            compareMode: message.compareMode === true,
            isLastMessage: index === chat.messages.length - 1,
            voiceInput: message.voiceInput === true
        });
    });
    const activeJob = activeGenerations.get(chat.id);
    if (activeJob) {
        welcome.hidden = true;
        if (!activeJob.continuation && activeJob.optimisticUserMsg) {
            renderMessage("user", activeJob.optimisticUserMsg.text, {
                chatId: chat.id,
                attachments: activeJob.optimisticUserMsg.attachments || [],
                settled: true,
                voiceInput: activeJob.optimisticUserMsg.voiceInput === true
            });
        }
        showTyping(activeJob.task || "thinking", activeJob.label || "Анализирую запрос…", activeJob.domains || []);
        const typingMeta = document.querySelector("#typing .message-meta");
        if (typingMeta && activeJob.routedModel) {
            typingMeta.textContent = `Gemini · ${activeJob.routedModel}${activeJob.routedStrength ? ` · ${formatStrengthBadge(activeJob.routedStrength)}` : ""}`;
        }
        if (activeJob.thoughts) {
            const thoughtCard = document.querySelector("#typing .live-thought");
            const thoughtBody = thoughtCard?.querySelector(".ag-thought-body");
            const thoughtTitle = thoughtCard?.querySelector(".ag-thought-title");
            if (thoughtCard && thoughtBody) {
                thoughtCard.hidden = false;
                thoughtBody.textContent = activeJob.thoughts;
                thoughtBody.scrollTop = thoughtBody.scrollHeight;
                if (thoughtTitle && activeJob.thoughtDurationMs) {
                    const rawThink = `Думаю · ${Math.max(1, Math.round(activeJob.thoughtDurationMs / 1000))} сек`;
                    thoughtTitle.textContent = typeof window.formaT === "function" ? window.formaT(rawThink) : rawThink;
                }
            }
        }
        if (activeJob.streamedReply && !activeJob.continuation) {
            const preview = document.querySelector("#typing .live-response-preview");
            if (preview) {
                preview.hidden = false;
                renderMarkdown(preview, activeJob.streamedReply, { sources: activeJob.sources });
            }
        }
    } else if (!incognitoMode && chat.id !== "incognito") {
        void attachToLiveServerJob(chat.id);
    }
    cacheChats();
    renderHistory();
    syncSendState();
    conversation.scrollTop = (chat.messages.length || activeJob) ? conversation.scrollHeight : 0;
    syncScrollToBottomButton();
    if (focusInput) input.focus();
}

async function attachToLiveServerJob(chatId) {
    if(document.documentElement.dataset.inlineChat)return; // Worker streams end with their request.
    if (!chatId || chatId === "incognito" || activeGenerations.has(chatId)) return;
    let live;
    try {
        live = await api(`/api/chats/${encodeURIComponent(chatId)}/live`);
    } catch { return; }
    if (!live?.active || activeId !== chatId || activeGenerations.has(chatId)) return;
    if (drafts.get(chatId)) {
        drafts.set(chatId, "");
        if (input && input.value.trim()) { input.value = ""; input.style.height = "auto"; }
    }

    const jobState = {
        chatId,
        controller: new AbortController(),
        continuation: false,
        regenerate: false,
        task: live.task || "thinking",
        label: live.label || "Анализирую запрос…",
        domains: Array.isArray(live.domains) ? live.domains : [],
        thoughts: live.thoughts || "",
        thoughtDurationMs: live.thoughtDurationMs || 0,
        streamedReply: live.partialReply || "",
        routedModel: live.routedModel || "",
        routedStrength: live.routedStrength || ""
    };
    activeGenerations.set(chatId, jobState);
    if (activeId === chatId && welcome) welcome.hidden = true;
    renderHistory();
    syncSendState();
    showTyping(jobState.task, jobState.label, jobState.domains);
    if (jobState.routedModel) {
        const metaEl = document.querySelector("#typing .message-meta");
        if (metaEl) metaEl.textContent = `Gemini · ${jobState.routedModel}${jobState.routedStrength ? ` · ${formatStrengthBadge(jobState.routedStrength)}` : ""}`;
    }
    if (jobState.thoughts) {
        const tc = document.querySelector("#typing .live-thought");
        const tb = tc?.querySelector(".ag-thought-body");
        if (tc && tb) { tc.hidden = false; tb.textContent = jobState.thoughts; tb.scrollTop = tb.scrollHeight; }
    }
    if (jobState.streamedReply) {
        const pv = document.querySelector("#typing .live-response-preview");
        if (pv) { pv.hidden = false; renderMarkdown(pv, jobState.streamedReply); }
    }

    try {
        const resp = await fetch(`/api/chats/${encodeURIComponent(chatId)}/live/stream`, { signal: jobState.controller.signal });
        if (!resp.ok || !resp.body) throw new Error("live stream unavailable");
        const reader = resp.body.getReader();
        const decoder = new TextDecoder("utf-8");
        let buf = "";
        let finalData = null;
        while (true) {
            const { value, done } = await reader.read();
            if (done) break;
            buf += decoder.decode(value, { stream: true }).replace(/\r\n/g, "\n");
            let sep = buf.indexOf("\n\n");
            while (sep !== -1) {
                const rawEvent = buf.slice(0, sep);
                buf = buf.slice(sep + 2);
                sep = buf.indexOf("\n\n");
                let evName = "message";
                const dataLines = [];
                for (const line of rawEvent.split("\n")) {
                    if (line.startsWith("event:")) evName = line.slice(6).trim();
                    else if (line.startsWith("data:")) dataLines.push(line.slice(5).trimStart());
                }
                if (!dataLines.length) continue;
                let payload;
                try { payload = JSON.parse(dataLines.join("\n")); } catch { continue; }
                if (evName === "routing" && payload.model) {
                    jobState.routedModel = payload.model;
                    jobState.routedStrength = payload.thinkingStrength || "";
                    const metaEl = activeId === chatId ? document.querySelector("#typing .message-meta") : null;
                    if (metaEl) metaEl.textContent = `Gemini · ${payload.model}${payload.thinkingStrength ? ` · ${formatStrengthBadge(payload.thinkingStrength)}` : ""}`;
                } else if (evName === "status" && payload.task) {
                    const tLabel = typeof window.formaT === "function" ? window.formaT(payload.label || "") : (payload.label || "");
                    jobState.task = payload.task;
                    jobState.label = tLabel;
                    if (Array.isArray(payload.domains) && payload.domains.length) jobState.domains = payload.domains;
                    if (activeId === chatId) showTyping(payload.task, tLabel, jobState.domains);
                } else if (evName === "thought" && typeof payload.text === "string") {
                    jobState.thoughts = payload.text.startsWith(jobState.thoughts) ? payload.text : jobState.thoughts + payload.text;
                    if (payload.durationMs) jobState.thoughtDurationMs = payload.durationMs;
                    if (activeId === chatId) {
                        const tc = document.querySelector("#typing .live-thought");
                        const tb = tc?.querySelector(".ag-thought-body");
                        if (tc && tb) { tc.hidden = false; tb.textContent = jobState.thoughts; tb.scrollTop = tb.scrollHeight; }
                    }
                } else if (evName === "chunk" && typeof payload.text === "string") {
                    jobState.streamedReply = payload.text.startsWith(jobState.streamedReply) ? payload.text : jobState.streamedReply + payload.text;
                    if (activeId === chatId) {
                        const pv = document.querySelector("#typing .live-response-preview");
                        if (pv) { pv.hidden = false; renderMarkdown(pv, jobState.streamedReply); conversation.scrollTop = conversation.scrollHeight; }
                    }
                } else if (evName === "final") {
                    finalData = payload;
                } else if (evName === "error") {
                    throw new Error(payload.error || "Ошибка");
                }
            }
        }
        activeGenerations.delete(chatId);
        if (activeId === chatId) document.getElementById("typing")?.remove();
        if (finalData?.chat) {
            const idx = chats.findIndex((c) => c.id === chatId);
            if (idx >= 0) chats[idx] = finalData.chat;
            else chats.unshift(finalData.chat);
            cacheChats();
            renderHistory();
            syncSendState();
            if (activeId === chatId) openChat(chatId, false, { skipRise: true });
            window.dispatchEvent(new CustomEvent("forma:limits-updated", { detail: { userLimits: finalData.userLimits || null } }));
        }
    } catch {
        activeGenerations.delete(chatId);
        renderHistory();
        syncSendState();
        if (activeId === chatId) document.getElementById("typing")?.remove();
    }
}

function replayWelcomeAnimation() {
    if (!welcome) return;
    const targets = welcome.querySelectorAll("h1, .intro, .ag-mode-chips, .suggestions, .forma-3d-stage");
    targets.forEach((el) => {
        el.style.animation = "none";
        el.classList.remove("ag-hero-enter", "ag-hero-leaving");
    });
    void welcome.offsetWidth;
    targets.forEach((el) => {
        el.style.animation = "";
    });
    window.dispatchEvent(new CustomEvent("forma:welcome-replay"));
}

async function createChat() {
    explicitNew=true;
    showWelcome();
    renderHistory();
    syncScrollToBottomButton();
    replayWelcomeAnimation();
    input?.focus();
}

async function togglePinned(id) {
    if (window.formaUser?.isGuest) {
        showToast("Закрепление диалогов доступно после входа в аккаунт.");
        window.dispatchEvent(new CustomEvent("forma:require-account"));
        return;
    }
    const chat = chats.find((item) => item.id === id);
    if (!chat) return;
    try {
        const updated = await api("/api/chats/" + encodeURIComponent(id), {
            method: "PATCH",
            body: JSON.stringify({ pinned: !Boolean(chat.pinned) })
        });
        const index = chats.findIndex((item) => item.id === id);
        if (index >= 0) chats[index] = updated;
        cacheChats();
        renderHistory();
    } catch (error) {
        showToast("Не удалось изменить закрепление: " + error.message);
    }
}

async function renameChat(id) {
    if (window.formaUser?.isGuest) {
        showToast("Переименование диалогов доступно после входа в аккаунт.");
        window.dispatchEvent(new CustomEvent("forma:require-account"));
        return;
    }
    const chat = chats.find((item) => item.id === id);
    if (!chat) return;
    renameInput.value = chat.title;
    renameDialog.dataset.chatId = id;
    renameDialog.showModal();
    renameInput.focus();
    renameInput.select();
}

async function deleteChat(id) {
    if (window.formaUser?.isGuest) {
        showToast("Удаление диалогов доступно после входа в аккаунт.");
        window.dispatchEvent(new CustomEvent("forma:require-account"));
        return;
    }
    const chat = chats.find((item) => item.id === id);
    if (!chat) return;
    const owner = window.formaUser?.id;
    const row = historyList.querySelector(`.chat-row:has([data-id="${CSS.escape(id)}"])`);
    const wasActive = activeId === id;
    if (row) row.classList.add("is-pending-delete");
    if (wasActive) {
        const nextChat = [...chats].filter((c) => c.id !== id).sort((a, b) => Number(b.updatedAt || 0) - Number(a.updatedAt || 0))[0];
        if (nextChat) openChat(nextChat.id, false);
        else showWelcome();
    }
    const confirmed = await (window.studio71?.confirmRemoval ? window.studio71.confirmRemoval(id) : Promise.resolve(true));
    if (owner !== window.formaUser?.id) return;
    if (!confirmed) {
        if (row) row.classList.remove("is-pending-delete");
        if (wasActive && chats.some((c) => c.id === id)) openChat(id, false);
        return;
    }
    try {
        await api("/api/chats/" + encodeURIComponent(id), { method: "DELETE" });
        if (owner !== window.formaUser?.id) return;
        drafts.set(id, "");
        window.studioRevisions?.clear(id);
        chats = chats.filter((item) => item.id !== id);
        cacheChats();
        renderHistory();
    } catch (error) {
        if (row) row.classList.remove("is-pending-delete");
        showToast("Не удалось удалить диалог: " + error.message);
    }
}

async function confirmDeleteChat() {
    const id = deleteDialog.dataset.chatId;
    if (!id) return;
    try {
        const owner=window.formaUser?.id;
        deleteDialog.close();
        if(!await window.studio71.confirmRemoval(id)||owner!==window.formaUser?.id)return;
        await api("/api/chats/" + encodeURIComponent(id), { method: "DELETE" });
        if(owner!==window.formaUser?.id)return;
        drafts.set(id,"");
        window.studioRevisions?.clear(id);
        chats = chats.filter((item) => item.id !== id);
        if (activeId === id) {
            activeId = [...chats].sort((first, second) => second.updatedAt - first.updatedAt)[0]?.id || null;
            if (activeId) openChat(activeId, false);
            else showWelcome();
        }
        cacheChats();
        renderHistory();
    } catch (error) {
        showToast("Не удалось удалить диалог: " + error.message);
    }
}

function detectTask(text) {
    const value = text.toLowerCase();
    if (/\\b(code|javascript|typescript|python|html|css)\\b|код|программ|функци|ошибк/.test(value)) return "code";
    if (/\\bquote\\b|цитат|афоризм|высказыван/.test(value)) return "quote";
    if (/\\b(search|find)\\b|найд|поиск|поищи/.test(value)) return "search";
    return "chat";
}

let activeThinkingTask = "chat";
let thinkingStatusTimer = null;

function updateSearchFavicons(statusPill, task, domains = []) {
    if (!statusPill) return;
    let strip = statusPill.querySelector(".ag-search-favicons");
    const list = Array.isArray(domains) ? domains.filter(Boolean) : [];
    if (task !== "search" || !list.length) {
        if (strip?._cycleTimer) clearInterval(strip._cycleTimer);
        strip?.remove();
        return;
    }
    if (!strip) {
        strip = document.createElement("span");
        strip.className = "ag-search-favicons";
        strip.setAttribute("aria-hidden", "true");
        const trail = statusPill.querySelector(".task-trail");
        if (trail) statusPill.insertBefore(strip, trail);
        else statusPill.appendChild(strip);
    }
    if (strip._cycleTimer) clearInterval(strip._cycleTimer);
    let offset = 0;
    const renderWindow = () => {
        if (!document.body.contains(strip)) {
            clearInterval(strip._cycleTimer);
            return;
        }
        const visibleCount = Math.min(4, list.length);
        strip.replaceChildren();
        for (let i = 0; i < visibleCount; i++) {
            const domain = list[(offset + i) % list.length];
            const img = document.createElement("img");
            img.className = "ag-search-favicon";
            img.style.setProperty("--i", String(i));
            img.alt = "";
            img.loading = "eager";
            img.decoding = "async";
            img.referrerPolicy = "no-referrer";
            img.src = `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=32`;
            img.addEventListener("error", () => { img.style.display = "none"; });
            strip.appendChild(img);
        }
    };
    renderWindow();
    if (list.length > 1) {
        strip._cycleTimer = setInterval(() => {
            offset = (offset + 1) % list.length;
            renderWindow();
        }, 1100);
    }
}

function showTyping(task, labelOverride = "", domains = []) {
    if (welcome) welcome.hidden = true;
    const states = {
        code: ["fa-code", "Пишу код…"],
        quote: ["fa-quote-left", "Цитирую…"],
        search: ["fa-magnifying-glass", "Ищу в интернете…"],
        table: ["fa-table", "Строю таблицу…"],
        visual: ["fa-bezier-curve", "Строю визуальный блок…"],
        image: ["fa-image", "Вставляю изображение…"],
        writing: ["fa-pen-nib", "Заполняю ответ…"],
        routing: ["fa-microchip", "Подбираю модель и глубину…"],
        continuing: ["fa-arrow-rotate-right", "Продолжаю ответ…"],
        thinking: ["fa-brain", "Думаю…"],
        chat: ["fa-microchip", "Обдумываю ответ…"]
    };
    const normalizedTask = states[task] ? task : "chat";
    clearTimeout(thinkingStatusTimer);
    thinkingStatusTimer = null;
    activeThinkingTask = normalizedTask;
    const state = states[normalizedTask];
    let item = document.getElementById("typing");

    if (!item) {
        item = document.createElement("article");
        item.className = "message " + "thinking-" + normalizedTask;
        item.id = "typing";
        const thinkInitLabel = typeof window.formaT === "function" ? window.formaT("Думаю…") : "Думаю…";
        item.innerHTML = `<span class="avatar">${GEMINI_SPARK_SVG}</span><div class="message-content"><p class="message-meta">Gemini</p><div class="task-status"><span class="task-symbol"><i class="task-icon fa-solid"></i></span><span class="task-label"></span><span class="task-trail"><i></i><i></i><i></i></span></div><details class="ag-thought-stream live-thought" open hidden><summary class="ag-thought-stream-head"><span class="ag-thought-dot"></span><span class="ag-thought-title">${thinkInitLabel}</span><i class="fa-solid fa-chevron-down ag-thought-chevron"></i></summary><div class="ag-thought-stream-body ag-thought-body"></div></details><div class="live-response-preview message-text" hidden></div></div>`;
        messages.appendChild(item);
    } else {
        item.className = "message thinking-" + normalizedTask;
    }

    if(getActiveJob()?.quiet){
        item.classList.add("quiet-turn");
        return;
    }
    const statusPill = item.querySelector(".task-status");
    const icon = item.querySelector(".task-icon");
    updateSearchFavicons(statusPill, normalizedTask, domains);
    const label = item.querySelector(".task-label");
    const rawNextText = labelOverride || state[1];
    const nextText = typeof window.formaT === "function" ? window.formaT(rawNextText) : rawNextText;
    if (icon) icon.className = "task-icon fa-solid " + state[0];
    if (label && label.textContent !== nextText) {
        label.textContent = nextText;
        if (statusPill) {
            statusPill.classList.remove("is-updating");
            void statusPill.offsetWidth;
            statusPill.classList.add("is-updating");
        }
    }
    conversation.scrollTop = conversation.scrollHeight;
}

function normalizeMemoryValue(val) {
    const clean = String(val || "").trim();
    if (!clean || /^\*?\(\s*(?:пусто|empty|none|нет)\s*\)\*?$/i.test(clean)) return "";
    return clean;
}

const chatUndoStacks = new Map();

async function persistReplacedChatMessages(chatId, nextMessages) {
    const res = await api(`/api/chats/${encodeURIComponent(chatId)}/messages/replace`, {
        method: "POST",
        body: JSON.stringify({ messages: nextMessages })
    });
    if (res?.chat) {
        const idx = chats.findIndex((c) => c.id === chatId);
        if (idx >= 0) chats[idx] = res.chat;
        cacheChats();
        renderHistory();
        if (activeId === chatId) openChat(chatId, false, { skipRise: true });
    }
}

async function executeSlashAction(slash) {
    const cmd = String(slash || "").toLowerCase().trim();
    const chat = currentChat();
    if (cmd === "new") {
        startNewChat();
        return true;
    }
    if (cmd === "memory") {
        window.dispatchEvent(new CustomEvent("forma:open-memory"));
        return true;
    }
    if (cmd === "help") {
        showToast("Команды: /undo, /redo, /retry, /clear, /copy, /pin, /export, /memory, /new, /review, /fix, /tldr, /table");
        return true;
    }
    if (cmd === "undo") {
        if (!chat || !chat.messages?.length) { showToast("Нечего откатывать."); return true; }
        if (isChatGenerating(chat.id)) { showToast("Сначала остановите генерацию."); return true; }
        const snapshot = chat.messages.map((m) => ({ ...m }));
        const undoStack = chatUndoStacks.get(chat.id) || [];
        undoStack.push(snapshot);
        chatUndoStacks.set(chat.id, undoStack);
        const trimmed = [...chat.messages];
        if (trimmed.at(-1)?.role === "assistant") trimmed.pop();
        if (trimmed.at(-1)?.role === "user") trimmed.pop();
        if (incognitoMode && chat.id === "incognito") {
            chat.messages = trimmed;
            openChat("incognito", false, { skipRise: true });
        } else {
            await persistReplacedChatMessages(chat.id, trimmed);
        }
        showToast("Откат выполнен (в память не сохраняется).");
        return true;
    }
    if (cmd === "redo") {
        if (!chat) return true;
        const undoStack = chatUndoStacks.get(chat.id) || [];
        if (!undoStack.length) { showToast("Нет действий для возврата."); return true; }
        const redoTarget = undoStack.pop();
        chatUndoStacks.set(chat.id, undoStack);
        if (incognitoMode && chat.id === "incognito") {
            chat.messages = redoTarget;
            openChat("incognito", false, { skipRise: true });
        } else {
            await persistReplacedChatMessages(chat.id, redoTarget);
        }
        showToast("Сообщения возвращены.");
        return true;
    }
    if (cmd === "retry") {
        if (!chat || !chat.messages?.length) return true;
        const lastAstIdx = chat.messages.map((m) => m.role).lastIndexOf("assistant");
        if (lastAstIdx >= 1) regenerateResponse(chat.id, lastAstIdx);
        else showToast("Нет ответа для перегенерации.");
        return true;
    }
    if (cmd === "clear") {
        if (!chat || !chat.messages?.length) return true;
        const undoStack = chatUndoStacks.get(chat.id) || [];
        undoStack.push(chat.messages.map((m) => ({ ...m })));
        chatUndoStacks.set(chat.id, undoStack);
        if (incognitoMode && chat.id === "incognito") {
            chat.messages = [];
            openChat("incognito", false, { skipRise: true });
        } else {
            await persistReplacedChatMessages(chat.id, []);
        }
        showToast("Чат очищен. Можно вернуть через /undo.");
        return true;
    }
    if (cmd === "copy") {
        const lastAst = [...(chat?.messages || [])].reverse().find((m) => m.role === "assistant");
        if (!lastAst?.text) { showToast("Нет ответа для копирования."); return true; }
        navigator.clipboard?.writeText(lastAst.text).then(() => showToast("Ответ скопирован.")).catch(() => {});
        return true;
    }
    if (cmd === "pin") {
        if (!chat || chat.id === "incognito") return true;
        const rowPin = historyList.querySelector(`.chat-row[data-id="${CSS.escape(chat.id)}"] .chat-action[data-action="pin"]`);
        rowPin?.click();
        return true;
    }
    if (cmd === "export") {
        if (!chat || !chat.messages?.length) { showToast("Чат пуст."); return true; }
        const md = [`# ${chat.title || "Forma AI Studio"}\n`].concat(
            chat.messages.map((m) => `## ${m.role === "assistant" ? "Forma" : "Вы"}\n\n${m.text || ""}`)
        ).join("\n\n---\n\n");
        const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `${(chat.title || "forma-chat").replace(/[^\w\u0400-\u04FF-]+/g, "_")}.md`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        return true;
    }
    return false;
}

window.addEventListener("forma:slash-action", (e) => {
    void executeSlashAction(e?.detail?.slash);
});

async function sendMessage(raw) {
    const text = raw.trim();
    if (isChatGenerating(activeId)) return;
    if (window.formaUser?.isGuest && pendingAttachments.length) {
        showToast("В гостевом режиме нельзя прикреплять файлы или изображения. Войдите в аккаунт для этой функции.");
        return;
    }
    if (!text && pendingAttachments.length === 0) {
        showToast("Напиши сообщение или прикрепи файл.");
        input.focus();
        return;
    }

    const files = [...pendingAttachments];
    if (!files.length && /^\/(undo|redo|retry|clear|copy|pin|export|memory|new|help)$/i.test(text)) {
        input.value = "";
        rememberDraft();
        void executeSlashAction(text.slice(1).toLowerCase());
        return;
    }
    const txt = files.find(f=>/\.txt$/i.test(f.name));
    const styleType = window.formaStyle.intent(text,Boolean(txt));
    let writingStyle;
    if (styleType) {
        if (incognitoMode || window.formaUser?.isGuest) return showToast("Стиль можно настроить в обычном чате после входа.");
        if (files.length && (files.length !== 1 || !txt)) return showToast("Прикрепи один TXT для настройки стиля.");
        writingStyle = {type:styleType};
        if (styleType==="learn") {
            const before=activeId;
            try {
                const selection=await window.formaStyle.prepare(txt);
                if(!selection || activeId!==before || incognitoMode || isChatGenerating(activeId)) return;
                Object.assign(writingStyle,selection);
            } catch(err) {return showToast(err.message || "Не удалось прочитать TXT.");}
        }
    }
    const outgoingFiles = writingStyle ? [] : files;
    const isIncogSend = incognitoMode === true;
    const existingChat = currentChat();
    if (isIncogSend && !incognitoChat) {
        incognitoChat = { id: "incognito", title: "Инкогнито (временный чат)", messages: [], updatedAt: Date.now(), incognito: true };
        activeId = "incognito";
    }
    const visibleText = text || "Посмотри прикреплённые файлы";
    const binaryDocExts = new Set(["pdf", "docx", "xlsx", "pptx", "odt", "ods", "odp", "epub", "rtf"]);
    const optimisticAttachments = outgoingFiles.map((file) => {
        if (file.type.startsWith("image/") || /\.jfif$/i.test(file.name)) {
            const att = { name: file.name, size:file.size,attachedAt:Date.now(),kind: "image", url: URL.createObjectURL(file), _sourceFile: file };
            try {
                const reader = new FileReader();
                reader.onload = () => {
                    if (typeof reader.result === "string" && reader.result.startsWith("data:image/")) {
                        att.previewData = reader.result;
                    }
                };
                reader.readAsDataURL(file);
            } catch {}
            return att;
        }
        const ext = (file.name.split(".").at(-1) || "").toLowerCase();
        const att = { name: file.name, size:file.size,attachedAt:Date.now(),kind: ext === "pdf" ? "pdf" : "code", language: ext || "text", _sourceFile: file };
        if (!binaryDocExts.has(ext)) {
            file.text().then((content) => { att.text = content; }).catch(() => {});
        }
        return att;
    });

    const isVoiceInput = window.formaPendingVoiceInput === true;
    window.formaPendingVoiceInput = false;
    const tr = (s) => (typeof window.formaT === "function" ? window.formaT(s) : s);
    const job = {
        chatId: existingChat?.id || "",
        controller: new AbortController(),
        writingStyle,
        quiet: !writingStyle && !files.length && text.length<=140,
        optimisticUserMsg: { role: "user", text: visibleText, attachments: optimisticAttachments, ...(isVoiceInput ? { voiceInput: true } : {}) },
        continuation: false,
        task: "thinking",
        label: writingStyle ? "Анализирую стиль общения…" : tr("Анализирую запрос…"),
        domains: [],
        thoughts: "",
        thoughtDurationMs: 0,
        streamedReply: "",
        routedModel: "",
        routedStrength: ""
    };

    // Always clear draft for active chat when sending so page reload never restores sent prompt.
    drafts.set(activeId, "");
    drafts.set(existingChat?.id || null, "");
    drafts.set(null, "");
    if(input.value.trim()===text||!input.value.trim()){
        input.value = "";
        rememberDraft();
    }
    input.style.height = "auto";
    pendingAttachments = [];
    renderPendingAttachments();
    if (existingChat) {
        activeGenerations.set(existingChat.id, job);
        renderHistory();
    } else {
        pendingNewChatJob = job;
    }
    syncSendState();
    welcome.hidden = true;
    if (!existingChat) {
        messages.replaceChildren();
    }
    renderMessage("user", visibleText, {
        chatId: existingChat?.id || "",
        attachments: optimisticAttachments,
        voiceInput: isVoiceInput
    });
    showTyping(job.task, job.label);
    const greeting=job.quiet && !isVoiceInput && !window.formaUser?.preferences?.writingStyle &&
        window.formaSocialReply?.(text,window.formaGetLang?.() || document.documentElement.lang);
    if(greeting){
        // Paint the same deterministic social reply while the server saves the turn.
        const preview=document.querySelector("#typing .live-response-preview");
        if(preview){
            job.localReply=greeting;
            preview.textContent=greeting;
            preview.hidden=false;
            conversation.scrollTop=conversation.scrollHeight;
        }
    }

    let chatId = existingChat?.id || "";
    try {
        const activeFilter = window.formaGetProjectFilter?.() || "";
        job.createChat=Boolean(document.documentElement.dataset.inlineChat && !existingChat && !isIncogSend &&
            !activeFilter && !writingStyle && !files.length && crypto.randomUUID);
        const [createdChat, encodedAttachments] = await Promise.all([
            isIncogSend
                ? Promise.resolve(incognitoChat)
                : job.createChat ? {id:crypto.randomUUID(),pendingCreate:true,messages:[],createdAt:Date.now(),updatedAt:Date.now()}
                : (existingChat ? Promise.resolve(existingChat) : api("/api/chats", { method: "POST", body: "{}" })),
            outgoingFiles.length ? Promise.all(outgoingFiles.map(encodeAttachment)) : Promise.resolve([])
        ]);
        if (!isIncogSend && !existingChat && createdChat && activeFilter && !window.formaUser?.isGuest) {
            try {
                const assigned = await api("/api/chats/" + encodeURIComponent(createdChat.id), {
                    method: "PATCH",
                    body: JSON.stringify({ folderId: activeFilter })
                });
                Object.assign(createdChat, assigned);
            } catch {}
        }
        if (!isIncogSend && !existingChat && createdChat) {
            if (pendingNewChatJob === job) pendingNewChatJob = null;
            job.chatId = createdChat.id;
            chatId = createdChat.id;
            if (!chats.some((c) => c.id === createdChat.id)) {
                chats.unshift({ ...createdChat, title: createdChat.title || visibleText.slice(0, 32) });
            }
            activeGenerations.set(chatId, job);
            window.studio71?.adopt(job,chatId);
            const stillViewingPendingNew = activeId === null;
            if (stillViewingPendingNew) {
                activeId = chatId;
                drafts.set(null,"");
                drafts.set(chatId,"");
                if (!input.value.trim()) rememberDraft();
                const lastMsgEl = messages.lastElementChild?.previousElementSibling;
                if (lastMsgEl?.classList?.contains("user")) lastMsgEl.dataset.chatId = chatId;
            }
            cacheChats();
            renderHistory();
            syncSendState();
        }
        await requestChat(chatId, { message: text, attachments: encodedAttachments, job, incognito: isIncogSend, optimisticAttachments, voiceInput: isVoiceInput });
    } catch (error) {
        if (pendingNewChatJob === job) pendingNewChatJob = null;
        if (chatId) activeGenerations.delete(chatId);
        const pendingIndex=chats.findIndex(c=>c.id===chatId && c.pendingCreate);
        if(pendingIndex>=0){
            chats.splice(pendingIndex,1);
            if(activeId===chatId){
                activeId=null;
                chatId="";
                welcome.hidden=false;
                messages.replaceChildren();
                updateHeading();
            }
            cacheChats();
        }
        renderHistory();
        syncSendState();
        if (activeId === chatId || (!chatId && activeId === null)) {
            document.getElementById("typing")?.remove();
            if (error?.name === "AbortError") return;
            messages.replaceChildren();
            const originalChat = chatId ? chats.find((chat) => chat.id === chatId) : null;
            if (originalChat) {
                for (const item of originalChat.messages) {
                    renderMessage(item.role, item.text, {
                        incomplete: item.incomplete === true,
                        chatId,
                        attachments: item.attachments || [],
                        searchResults: item.searchResults || {},
                        offers: item.offers || []
                    });
                }
                welcome.hidden = originalChat.messages.length > 0;
            } else {
                welcome.hidden = false;
            }
            pendingAttachments = files;
            renderPendingAttachments();
            if (!input.value.trim()){ input.value = text; rememberDraft(); }
            input.style.height = "auto";
            input.style.height = input.scrollHeight + "px";
        }
        if (error?.name !== "AbortError") {
            window.dispatchEvent(new CustomEvent("forma:reply-error", { detail: { chatId, message: error?.message || "" } }));
            showToast(error?.message || "Ошибка");
        }
    } finally {
        if (pendingNewChatJob === job) pendingNewChatJob = null;
        window.studio71?.settled(job);
        syncSendState();
        if (activeId === chatId || !chatId) input.focus();
    }
}

async function handleChatAbortStop({ chatId, message = "", partialText = "", continuation = false, incognito = false, optimisticAttachments = [], voiceInput = false }) {
    if (activeId === chatId) document.getElementById("typing")?.remove();
    const createChat=!!getActiveJob(chatId)?.createChat;
    if (chatId) activeGenerations.delete(chatId);
    syncSendState();
    if (incognito || chatId === "incognito") {
        if (!incognitoChat) incognitoChat = { id: "incognito", title: "Инкогнито (временный чат)", messages: [], updatedAt: Date.now(), incognito: true };
        const cleanMsg = String(message || "").trim();
        const last = incognitoChat.messages.at(-1);
        if (!continuation && cleanMsg && !(last?.role === "user" && last.text === cleanMsg)) {
            incognitoChat.messages.push({ role: "user", text: cleanMsg, attachments: optimisticAttachments, ...(voiceInput ? { voiceInput: true } : {}) });
        }
        if (partialText && String(partialText).trim()) {
            if (continuation && last?.role === "assistant") {
                last.text += partialText;
                last.incomplete = true;
            } else {
                incognitoChat.messages.push({ role: "assistant", text: partialText, incomplete: true });
            }
        }
        incognitoChat.updatedAt = Date.now();
        if (activeId === "incognito") {
            messages.replaceChildren();
            for (const [messageIndex,item] of incognitoChat.messages.entries()) {
                renderMessage(item.role, item.text, {
                    messageIndex,
                    chatId: "incognito",
                    incomplete: item.incomplete === true,
                    attachments: item.attachments || [],
                    searchResults: item.searchResults || {},
                    offers: item.offers || [],
                    voiceInput: item.voiceInput === true
                });
            }
        }
    } else if (chatId) {
        try {
            const stopped = await api(`/api/chats/${chatId}/stop`, {
                method: "POST",
                body: JSON.stringify({ message, partialText, continuation, createChat, ...(voiceInput ? { voiceInput: true } : {}) })
            });
            if (stopped?.chat) {
                const idx = chats.findIndex((c) => c.id === chatId);
                if (idx >= 0) chats[idx] = stopped.chat;
                else chats.unshift(stopped.chat);
                cacheChats();
                renderHistory();
                if (activeId === chatId) openChat(chatId, false, { skipRise: true });
            }
        } catch {}
    }
    window.dispatchEvent(new CustomEvent("forma:reply-aborted", { detail: { chatId, incognito, partialText } }));
    const abortErr = new Error("Генерация остановлена.");
    abortErr.name = "AbortError";
    throw abortErr;
}

async function requestChat(chatId, { message = "", attachments = [], continuation = false, regenerate = false, targetMessageIndex = null, incognito = false, optimisticAttachments = [], voiceInput = false, onStatus, onChunk, job = null } = {}) {
    const previousPhoto=incognito&&!attachments.length&&/картин|изображен|фото|рисуно|морал|в ней|на ней|логотип|духовн|зображен|picture|image|photo|symbolism|screenshot|painting/i.test(message)?incognitoChat?.messages?.slice(-8).reverse().find(m=>m.attachments?.some(a=>a.kind==="image")):null;
    await Promise.all([...variantWrites].filter(([key])=>key.startsWith(chatId+":")).map(([,q])=>q.pending));
    const speechToken = {};
    const composerState = window.formaComposerState || {};
    const jobState = job || getActiveJob(chatId) || {
        chatId,
        controller: new AbortController(),
        continuation,
        regenerate,
        targetMessageIndex,
        task: "thinking",
        label: "",
        domains: [],
        thoughts: "",
        thoughtDurationMs: 0,
        streamedReply: "",
        routedModel: "",
        routedStrength: ""
    };
    if (!activeGenerations.has(chatId)) {
        activeGenerations.set(chatId, jobState);
        renderHistory();
        syncSendState();
    }
    const pendingVoiceLang = ["ru", "uk", "en"].includes(window.formaPendingVoiceLang) ? window.formaPendingVoiceLang : "";
    window.formaPendingVoiceLang = "";
    let response;
    try {
        response = await fetch("/api/chat", {
            method: "POST",
            signal: jobState.controller.signal,
            headers: { "Content-Type": "application/json", "Accept": "text/event-stream, application/json" },
            body: JSON.stringify({
                chatId,
                message,
                createChat: jobState.createChat,
                writingStyle: jobState.writingStyle,
                attachments,
                continuation,
                ...(incognito ? { incognito: true, history: (incognitoChat?.messages || []).slice(-20).map((m) => ({
                    role:m.role,text:m.text,attachments:m===previousPhoto?(m.attachments||[]).filter(a=>a.kind==="image"&&a.previewData).slice(-1).map(a=>({
                        name:a.name,kind:"image",mimeType:a.previewData.slice(5,a.previewData.indexOf(";")),data:a.previewData.split(",")[1]
                    })):[]
                })) } : {}),
                ...(regenerate ? { regenerate: true, targetMessageIndex } : {}),
                ...(composerState.model ? { model: composerState.model } : {}),
                ...(typeof composerState.webSearch === "boolean" ? { webSearch: composerState.webSearch } : {}),
                ...(jobState.quiet ? {showThinking:false} : typeof composerState.showThinking === "boolean" ? { showThinking: composerState.showThinking } : {}),
                ...(composerState.thinkingStrength ? { thinkingStrength: composerState.thinkingStrength } : {}),
                ...(pendingVoiceLang ? { voiceLanguage: pendingVoiceLang } : {}),
                ...(voiceInput ? { voiceInput: true } : {}),
                language: typeof window.formaGetLang === "function" ? window.formaGetLang() : (document.documentElement.lang || "ru"),
                memory: (window.formaUser?.isGuest || incognito) ? "" : localStorage.getItem(scopedStorageKey(memoryKey)) || ""
            })
        });
    } catch (err) {
        if (err?.name === "AbortError" && !jobState.writingStyle) {
            await handleChatAbortStop({
                chatId,
                message,
                partialText: continuation ? "" : jobState.streamedReply,
                continuation,
                incognito,
                optimisticAttachments,
                voiceInput
            });
        }
        throw err;
    }

    if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error || "Ошибка");
    }

    let responseData;
    if (response.headers.get("content-type")?.includes("text/event-stream") && response.body) {
        const reader = response.body.getReader();
        const decoder = new TextDecoder("utf-8");
        let streamBuffer = "";
        let finalData = null;
        let previewFrame = 0;
        const flushLivePreview = () => {
            if (activeId !== chatId) return;
            const preview = document.querySelector("#typing .live-response-preview");
            if (!preview || !jobState.streamedReply) return;
            const typingMessage = document.getElementById("typing");
            const codeIsStreaming = typingMessage?.classList.contains("thinking-code") ||
                /```(?:[^\r\n]*)\r?\n/.test(jobState.streamedReply);
            const shouldFollow = codeIsStreaming ||
                conversation.scrollHeight - conversation.scrollTop - conversation.clientHeight < 120;
            preview.hidden = false;
            if (preview.querySelector(".ag-generated-file-card:active, .code-card button:active, .message-attachment:active")) {
                return;
            }
            if(window.formaUser?.isGuest || (jobState.quiet && !/[#*_~<>|`$\\[\]()]/.test(jobState.streamedReply))){
                preview.textContent=jobState.streamedReply;
                preview.style.whiteSpace="pre-wrap";
            }else{
                preview.style.whiteSpace="";
                renderMarkdown(preview, jobState.streamedReply, {sources: jobState.sources});
            }
            if (shouldFollow) conversation.scrollTop = conversation.scrollHeight;
        };

        try {
            while (true) {
                const read = await reader.read();
                if (read.done) break;
                streamBuffer += decoder.decode(read.value, { stream: true });

                let separator = streamBuffer.indexOf("\n\n");
                while (separator >= 0) {
                    const packet = streamBuffer.slice(0, separator);
                    streamBuffer = streamBuffer.slice(separator + 2);
                    let eventName = "message";
                    let payload = {};
                    packet.split("\n").forEach((line) => {
                        if (line.startsWith("event:")) eventName = line.slice(6).trim();
                        if (line.startsWith("data:")) {
                            try { payload = JSON.parse(line.slice(5).trim()); } catch { payload = {}; }
                        }
                    });

                    if(eventName==="verified_preview" && !continuation && activeId===chatId && !jobState.streamedReply &&
                        typeof payload.reply==="string" && Array.isArray(payload.sources)){
                        const preview=document.querySelector("#typing .live-response-preview");
                        if(preview){
                            preview.hidden=false;
                            renderMarkdown(preview,payload.reply,{sources:payload.sources});
                        }
                    }
                    if (eventName === "sources" && Array.isArray(payload.sources)) {
                        jobState.sources = payload.sources;
                        if (activeId === chatId && jobState.streamedReply) {
                            if (continuation) onChunk?.("");
                            else flushLivePreview();
                        }
                    }
                    if (eventName === "routing" && payload.model) {
                        jobState.routedModel = payload.model;
                        jobState.routedStrength = payload.thinkingStrength || "";
                        if (activeId === chatId) {
                            window.dispatchEvent(new CustomEvent("forma:routing", { detail: payload }));
                            const metaEl = document.querySelector("#typing .message-meta");
                            if (metaEl) {
                                metaEl.textContent = `Gemini · ${payload.model}${payload.thinkingStrength ? ` · ${formatStrengthBadge(payload.thinkingStrength)}` : ""}`;
                            }
                        }
                    }
                    if (eventName === "status" && payload.task && !jobState.quiet) {
                        const rawLabel = payload.label || "";
                        const tLabel = typeof window.formaT === "function" ? window.formaT(rawLabel) : rawLabel;
                        jobState.task = payload.task;
                        jobState.label = tLabel;
                        if (Array.isArray(payload.domains) && payload.domains.length) jobState.domains = payload.domains;
                        if (continuation) {
                            if (activeId === chatId) onStatus?.(tLabel || (typeof window.formaT === "function" ? window.formaT("Продолжаю ответ…") : "Продолжаю ответ…"));
                        } else if (activeId === chatId) {
                            showTyping(payload.task, tLabel, jobState.domains);
                        }
                    }
                    if (eventName === "thought" && typeof payload.text === "string" && !continuation && !jobState.quiet) {
                        jobState.thoughts += payload.text;
                        if (payload.durationMs) jobState.thoughtDurationMs = payload.durationMs;
                        if (activeId === chatId) {
                            const thoughtCard = document.querySelector("#typing .live-thought");
                            const thoughtBody = thoughtCard?.querySelector(".ag-thought-body");
                            const thoughtTitle = thoughtCard?.querySelector(".ag-thought-title");
                            if (thoughtCard && thoughtBody) {
                                thoughtCard.hidden = false;
                                thoughtBody.textContent += payload.text;
                                thoughtBody.scrollTop = thoughtBody.scrollHeight;
                                if (thoughtTitle && payload.durationMs) {
                                    const rawThink = `Думаю · ${Math.max(1, Math.round(payload.durationMs / 1000))} сек`;
                                    thoughtTitle.textContent = typeof window.formaT === "function" ? window.formaT(rawThink) : rawThink;
                                }
                                conversation.scrollTop = conversation.scrollHeight;
                            }
                        }
                    }
                    if (eventName === "chunk" && typeof payload.text === "string") {
                        if (continuation) {
                            if (activeId === chatId) onChunk?.(payload.text);
                        } else {
                            jobState.streamedReply += payload.text;
                            if (activeId === chatId && !previewFrame) {
                                previewFrame = requestAnimationFrame(() => {
                                    previewFrame = 0;
                                    flushLivePreview();
                                });
                            }
                        }
                    }
                    if (eventName === "reply_ready" && typeof payload.reply === "string") {
                        if(!continuation && !jobState.streamedReply && payload.reply){
                            jobState.streamedReply=payload.reply;
                            flushLivePreview();
                        }
                        window.dispatchEvent(new CustomEvent("forma:reply-ready", { detail: { speechToken, text: payload.reply, chatId, incognito } }));
                    }
                    if (eventName === "final") finalData = payload;
                    if (eventName === "error") throw new Error(payload.error || "Ошибка");
                    separator = streamBuffer.indexOf("\n\n");
                }
            }
        } catch (streamErr) {
            if (previewFrame) cancelAnimationFrame(previewFrame);
            if (streamErr?.name === "AbortError") {
                await handleChatAbortStop({
                    chatId,
                    message,
                    partialText: continuation ? "" : jobState.streamedReply,
                    continuation,
                    incognito,
                    optimisticAttachments,
                    voiceInput
                });
            }
            throw streamErr;
        }

        if (previewFrame) cancelAnimationFrame(previewFrame);
        flushLivePreview();
        if (!finalData) throw new Error("Ответ Gemini завершился без финальных данных.");
        responseData = finalData;
    } else {
        responseData = await response.json();
    }

    if (!responseData.incognito && !responseData.chat) throw new Error("Сервер не вернул обновлённый диалог.");
    activeGenerations.delete(chatId);
    window.dispatchEvent(new CustomEvent("forma:limits-updated", { detail: { userLimits: responseData?.userLimits || null } }));
    const typingEl = activeId === chatId ? document.getElementById("typing") : null;
    const preservedFigures = typingEl ? collectInlineFigures(typingEl.querySelector(".live-response-preview")) : null;
    typingEl?.remove();
    if (responseData.incognito || incognito) {
        if (!incognitoChat) incognitoChat = { id: "incognito", title: "Инкогнито (временный чат)", messages: [], updatedAt: Date.now(), incognito: true };
        incognitoChat.messages.push(
            { role: "user", text: message || "Посмотри прикреплённые файлы", attachments: optimisticAttachments, ...(voiceInput ? { voiceInput: true } : {}) },
            {
                role: "assistant",
                text: responseData.reply || "",
                routedModel: responseData.model || "",
                routedStrength: responseData.thinkingStrength || "",
                searchResults: responseData.searchResults || { sources: [], images: [] },
                offers: responseData.offers || []
            }
        );
        syncSendState();
        if (activeId === "incognito") {
            messages.replaceChildren();
            for (const [messageIndex,item] of incognitoChat.messages.entries()) {
                renderMessage(item.role, item.text, {
                    messageIndex,
                    chatId: "incognito",
                    isLastMessage:messageIndex===incognitoChat.messages.length-1,
                    attachments: item.attachments || [],
                    searchResults: item.searchResults || {},
                    offers: item.offers || [],
                    routedModel: item.routedModel || "",
                    routedStrength: item.routedStrength || "",
                    voiceInput: item.voiceInput === true
                });
            }
            setMode(responseData.mode, responseData.model);
        }
        window.dispatchEvent(new CustomEvent("forma:reply-complete", { detail: { speechToken, text: responseData.reply || "", chatId: "incognito", incognito: true } }));
        return;
    }
    const index = chats.findIndex((chat) => chat.id === chatId);
    if (index >= 0) chats[index] = responseData.chat;
    else chats.unshift(responseData.chat);
    cacheChats();
    renderHistory();
    syncSendState();
    if (activeId === chatId) {
        openChat(chatId, false, { preservedFigures, skipRise: true });
        setMode(responseData.mode, responseData.model);
    }
    window.dispatchEvent(new CustomEvent("forma:reply-complete", { detail: { speechToken, text: responseData.reply || "", chatId, incognito: false } }));
    if (!jobState.localReply && !responseData.styleControl && !continuation && !window.formaUser?.isGuest && !incognito && message) {
        const currentMemory = localStorage.getItem(scopedStorageKey(memoryKey)) || "";
        fetch("/api/memory/synthesize", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                currentMemory,
                userMessage: message,
                assistantReply: responseData.reply || ""
            })
        })
            .then((r) => (r.ok ? r.json() : null))
            .then((data) => {
                if (data?.changed && typeof data.memory === "string") {
                    const cleanMem = normalizeMemoryValue(data.memory);
                    localStorage.setItem(scopedStorageKey(memoryKey), cleanMem);
                    window.dispatchEvent(new CustomEvent("forma:memory-updated", { detail: { memory: cleanMem } }));
                }
            })
            .catch(() => {});
    }
}

async function continueResponse(chatId) {
    if (isChatGenerating(chatId)) return;
    const chat = chats.find((item) => item.id === chatId);
    if (!chat?.messages.at(-1)?.incomplete) return;

    activeId = chatId;
    if (!messages.querySelector(`.message.assistant[data-chat-id="${chatId}"][data-incomplete="true"]`)) {
        openChat(chatId, false);
    }
    const assistantMessage = [...messages.querySelectorAll(".message.assistant")]
        .find((item) => item.dataset.chatId === chatId && item.dataset.incomplete === "true");
    const messageBody = assistantMessage?.querySelector(".message-text");
    if (!messageBody) {
        showToast("Не удалось найти оборванный ответ для продолжения.");
        return;
    }

    const continueButton = assistantMessage.querySelector(".continue-response");
    if (continueButton) {
        continueButton.disabled = true;
        continueButton.querySelector("span").textContent = "Продолжаю…";
    }

    const liveContinuation = document.createElement("div");
    liveContinuation.className = "continuation-live";
    const liveStatus = document.createElement("span");
    liveStatus.className = "continuation-label";
    liveStatus.textContent = typeof window.formaT === "function" ? window.formaT("Продолжаю ответ…") : "Продолжаю ответ…";
    const liveText = document.createElement("span");
    liveText.className = "continuation-chunks";
    liveContinuation.append(liveStatus, liveText);
    messageBody.appendChild(liveContinuation);

    const contJob = {
        chatId,
        controller: new AbortController(),
        continuation: true,
        task: "continuing",
        label: liveStatus.textContent,
        domains: [],
        thoughts: "",
        thoughtDurationMs: 0,
        streamedReply: "",
        routedModel: "",
        routedStrength: ""
    };
    activeGenerations.set(chatId, contJob);
    renderHistory();
    syncSendState();
    try {
        await requestChat(chatId, {
            continuation: true,
            job: contJob,
            onStatus: (label) => { liveStatus.textContent = label; },
            onChunk: (text) => {
                contJob.streamedReply += text;
                renderMarkdown(liveText, contJob.streamedReply, {sources: contJob.sources});
                conversation.scrollTop = conversation.scrollHeight;
            }
        });
    } catch (error) {
        activeGenerations.delete(chatId);
        renderHistory();
        liveContinuation.remove();
        if (activeId === chatId) openChat(chatId, false);
        if (error?.name !== "AbortError") {
            window.dispatchEvent(new CustomEvent("forma:reply-error", { detail: { chatId, message: error?.message || "" } }));
            showToast("Ошибка");
        }
    } finally {
        activeGenerations.delete(chatId);
        renderHistory();
        syncSendState();
    }
}

function setMode(mode, model) {
    const isGemini = mode === "gemini";
    document.getElementById("modeLabel").textContent = isGemini ? "Gemini подключён" : "Демо-режим";
    const modelLabel = document.getElementById("modelName");
    if (modelLabel && isGemini && model) modelLabel.textContent = "Модель " + model;
}

async function initialize() {
    const user = await window.formaAccountReady;
    if (!user) return;
    activeId = explicitNew ? null : localStorage.getItem(scopedStorageKey(activeChatKey));
    try {
        const health = await api("/api/health");
        setMode(health.mode, user.preferences?.model || health.model);
    } catch {
        document.getElementById("modeLabel").textContent = "Сервер недоступен";
    }
    if(user.id===window.formaUser?.id&&!historyRequest)await loadChats();
}

window.addEventListener("forma:account-ready", () => {
    incognitoChat = null;
    incognitoMode = false;
    document.body.classList.remove("incognito-active");
    if (window.formaUser && !window.formaUser.isGuest && typeof window.formaUser.preferences?.memory === "string") {
        const srvMem = normalizeMemoryValue(window.formaUser.preferences.memory);
        localStorage.setItem(scopedStorageKey(memoryKey), srvMem);
        window.dispatchEvent(new CustomEvent("forma:memory-updated", { detail: { memory: srvMem } }));
    }
    chats = [];
    activeId = explicitNew ? null : localStorage.getItem(scopedStorageKey(activeChatKey));
    loadChats();
});
window.addEventListener("forma:account-logout", () => {
    incognitoChat = null;
    incognitoMode = false;
    document.body.classList.remove("incognito-active");
    explicitNew=false;
    input.value="";
    startupMemorySyncKey = "";
    chats = [];
    activeId = null;
    activeGenerations.forEach((j) => j.controller?.abort());
    activeGenerations.clear();
    if (pendingNewChatJob) {
        pendingNewChatJob.controller?.abort();
        pendingNewChatJob = null;
    }
    document.getElementById("typing")?.remove();
    syncSendState();
    pendingAttachments = [];
    renderPendingAttachments();
    historyList.replaceChildren();
    const historyCountEl = document.getElementById("historyCount");
    if (historyCountEl) historyCountEl.textContent = "0";
    window.dispatchEvent(new CustomEvent("forma:chats-updated", { detail: { chats: [] } }));
    messages.replaceChildren();
    welcome.hidden = false;
    updateHeading();
});

document.getElementById("composer").addEventListener("submit", (event) => {
    event.preventDefault();
    const job = getActiveJob(activeId);
    if (job) {
        job.controller?.abort();
        return;
    }
    sendMessage(input.value);
});
const imageDrawer = document.getElementById("agImageDrawer");
const imageDrawerTitle = document.getElementById("agImageDrawerTitle");
const drawerTrack = document.getElementById("agDrawerTrack");
const imageDrawerCaption = document.getElementById("agImageDrawerCaption");
const imageDrawerMeta = document.getElementById("agImageDrawerMeta");
const imageDrawerArticle = document.getElementById("agImageDrawerArticle");
const imageDrawerRelated = document.getElementById("agImageDrawerRelated");
const imageDrawerClose = document.getElementById("agImageDrawerClose");
const drawerPrevBtn = document.getElementById("agDrawerPrev");
const drawerNextBtn = document.getElementById("agDrawerNext");
const drawerCounter = document.getElementById("agDrawerCounter");
const drawerThumbs = document.getElementById("agDrawerThumbs");
const drawerSlideCaption = document.getElementById("agDrawerSlideCaption");
let currentDrawerImage = null;
let currentDrawerGallery = [];
let currentDrawerIndex = 0;
let currentDrawerSources = [];
let drawerCleanupTimer = 0;
const drawerSlideDimensions = new Map();

function selectDrawerSlide(index, { instant = false } = {}) {
    if (!currentDrawerGallery.length) return;
    const total = currentDrawerGallery.length;
    const safeIdx = ((index % total) + total) % total;
    currentDrawerIndex = safeIdx;
    const slide = currentDrawerGallery[safeIdx];
    currentDrawerImage = {
        name: slide.title || (slide.mediaType === "video" ? "Видео" : "Изображение"),
        url: slide.url,
        videoUrl: slide.videoUrl || "",
        embedUrl: slide.embedUrl || "",
        mediaType: slide.mediaType || "image",
        sourceUrl: slide.sourceUrl || ""
    };

    if (drawerTrack) {
        [...drawerTrack.children].forEach((slideEl, idx) => {
            if (idx !== safeIdx && typeof slideEl._resetMedia === "function") {
                slideEl._resetMedia();
            }
        });
        if (instant) drawerTrack.style.transition = "none";
        drawerTrack.style.transform = `translate3d(-${safeIdx * 100}%, 0, 0)`;
        if (instant) {
            void drawerTrack.offsetWidth;
            drawerTrack.style.transition = "";
        }
    }
    if (drawerSlideCaption) {
        const cap = String(slide.title || "").trim();
        drawerSlideCaption.textContent = cap;
        drawerSlideCaption.hidden = !cap;
    }
    if (drawerCounter) {
        drawerCounter.textContent = `${safeIdx + 1} / ${total}`;
        drawerCounter.hidden = total <= 1;
    }
    if (drawerPrevBtn) drawerPrevBtn.hidden = total <= 1;
    if (drawerNextBtn) drawerNextBtn.hidden = total <= 1;

    if (drawerThumbs) {
        const thumbButtons = [...drawerThumbs.querySelectorAll(".ag-drawer-thumb")];
        thumbButtons.forEach((btn, idx) => {
            const active = idx === safeIdx;
            btn.classList.toggle("is-active", active);
            btn.setAttribute("aria-selected", active ? "true" : "false");
            if (active) {
                btn.scrollIntoView({ behavior: instant ? "auto" : "smooth", block: "nearest", inline: "nearest" });
            }
        });
    }
}

function pruneDrawerSlidesByQuality() {
    if (currentDrawerGallery.length <= 1) return false;
    const activeUrl = currentDrawerGallery[currentDrawerIndex]?.url;
    const hasConfirmedHd = currentDrawerGallery.some((s) => {
        const dim = drawerSlideDimensions.get(s.url);
        return dim && dim.w >= 960 && dim.h >= 500;
    });
    const toRemove = new Set();
    for (const s of currentDrawerGallery) {
        if (currentDrawerGallery.length - toRemove.size <= 1) break;
        if (s.mediaType === "video" || s.videoUrl || s.embedUrl) continue;
        const dim = drawerSlideDimensions.get(s.url);
        if (!dim || dim.w <= 0 || dim.h <= 0) continue;
        const ratio = dim.w / dim.h;
        if (dim.w < 480 || dim.h < 270 || ratio > 4.2 || ratio < 0.35) {
            toRemove.add(s.url);
            continue;
        }
        if (hasConfirmedHd && (dim.w < 900 || dim.h < 500)) {
            toRemove.add(s.url);
        }
    }
    if (!toRemove.size) return false;
    currentDrawerGallery = currentDrawerGallery.filter((s) => !toRemove.has(s.url));
    buildDrawerTrackAndThumbs();
    const nextIdx = activeUrl && !toRemove.has(activeUrl)
        ? Math.max(0, currentDrawerGallery.findIndex((s) => s.url === activeUrl))
        : Math.min(currentDrawerIndex, currentDrawerGallery.length - 1);
    selectDrawerSlide(nextIdx, { instant: true });
    return true;
}

function removeLowQualityDrawerSlide(badUrl) {
    if (currentDrawerGallery.length <= 1) return;
    const idxToRemove = currentDrawerGallery.findIndex((s) => s.url === badUrl);
    if (idxToRemove < 0) return;
    const activeUrl = currentDrawerGallery[currentDrawerIndex]?.url;
    currentDrawerGallery.splice(idxToRemove, 1);
    buildDrawerTrackAndThumbs();
    const nextIdx = activeUrl && activeUrl !== badUrl
        ? Math.max(0, currentDrawerGallery.findIndex((s) => s.url === activeUrl))
        : Math.min(idxToRemove, currentDrawerGallery.length - 1);
    selectDrawerSlide(nextIdx, { instant: true });
}

function buildDrawerTrackAndThumbs() {
    if (drawerTrack) {
        drawerTrack.replaceChildren();
        currentDrawerGallery.forEach((slide) => {
            const isVideo = slide.mediaType === "video" || Boolean(slide.videoUrl || slide.embedUrl);
            if (isVideo) {
                const container = document.createElement("div");
                container.className = "ag-drawer-slide ag-drawer-slide-video";
                const renderPosterState = () => {
                    container.replaceChildren();
                    const poster = document.createElement("img");
                    poster.src = slide.url;
                    poster.alt = slide.title || "Трейлер";
                    poster.loading = "eager";
                    poster.decoding = "async";
                    poster.referrerPolicy = "no-referrer";
                    let posterFallbackTried = false;
                    poster.addEventListener("error", () => {
                        if (!posterFallbackTried && /i\.ytimg\.com\/vi\/([^/]+)\/maxresdefault\.jpg/i.test(poster.src)) {
                            posterFallbackTried = true;
                            poster.src = poster.src.replace(/\/maxresdefault\.jpg/i, "/hqdefault.jpg");
                            return;
                        }
                        removeLowQualityDrawerSlide(slide.url);
                    });

                    const playOverlay = document.createElement("button");
                    playOverlay.type = "button";
                    playOverlay.className = "ag-video-play-overlay";
                    playOverlay.setAttribute("aria-label", slide.title ? `Воспроизвести: ${slide.title}` : "Воспроизвести видео");
                    playOverlay.innerHTML = '<span class="ag-video-play-circle"><i class="fa-solid fa-play"></i></span>';

                    const expandBtn = document.createElement("button");
                    expandBtn.type = "button";
                    expandBtn.className = "ag-slide-fullscreen-btn";
                    expandBtn.title = "Открыть в предпросмотре";
                    expandBtn.setAttribute("aria-label", "Открыть видео на весь экран");
                    expandBtn.innerHTML = '<i class="fa-solid fa-expand"></i>';
                    expandBtn.addEventListener("click", (e) => {
                        e.stopPropagation();
                        openAttachmentViewer({
                            name: slide.title || "Видео",
                            kind: "video",
                            url: slide.url,
                            videoUrl: slide.videoUrl || "",
                            embedUrl: slide.embedUrl || ""
                        });
                    });

                    playOverlay.addEventListener("click", () => {
                        container.replaceChildren();
                        if (slide.videoUrl) {
                            const video = document.createElement("video");
                            video.className = "ag-drawer-video";
                            video.src = slide.videoUrl;
                            video.poster = slide.url;
                            video.controls = true;
                            video.autoplay = true;
                            video.playsInline = true;
                            video.addEventListener("error", () => {
                                if (slide.embedUrl) {
                                    container.replaceChildren();
                                    const iframe = document.createElement("iframe");
                                    iframe.className = "ag-drawer-iframe";
                                    iframe.src = buildEmbedPlayUrl(slide.embedUrl, { autoplay: true });
                                    iframe.title = slide.title || "Видео";
                                    iframe.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen";
                                    iframe.allowFullscreen = true;
                                    iframe.referrerPolicy = "strict-origin-when-cross-origin";
                                    container.append(iframe, expandBtn);
                                } else {
                                    removeLowQualityDrawerSlide(slide.url);
                                }
                            }, { once: true });
                            container.appendChild(video);
                        } else if (slide.embedUrl) {
                            const iframe = document.createElement("iframe");
                            iframe.className = "ag-drawer-iframe";
                            iframe.src = buildEmbedPlayUrl(slide.embedUrl, { autoplay: true });
                            iframe.title = slide.title || "Видео";
                            iframe.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen";
                            iframe.allowFullscreen = true;
                            iframe.referrerPolicy = "strict-origin-when-cross-origin";
                            container.appendChild(iframe);
                        }
                        container.appendChild(expandBtn);
                    });

                    container.append(poster, playOverlay, expandBtn);
                };
                container._resetMedia = () => {
                    if (container.querySelector("video, iframe")) {
                        container.querySelectorAll("video").forEach((v) => { try { v.pause(); } catch {} });
                        renderPosterState();
                    }
                };
                renderPosterState();
                drawerTrack.appendChild(container);
                return;
            }

            const slideBtn = document.createElement("button");
            slideBtn.type = "button";
            slideBtn.className = "ag-drawer-slide";
            slideBtn.setAttribute("aria-label", slide.title ? `Открыть фото: ${slide.title}` : "Открыть фото на весь экран");
            const img = document.createElement("img");
            img.src = slide.url;
            img.alt = slide.title || "Изображение";
            img.loading = "eager";
            img.decoding = "async";
            img.referrerPolicy = "no-referrer";
            img.addEventListener("load", () => {
                if (img.naturalWidth > 0 && img.naturalHeight > 0) {
                    drawerSlideDimensions.set(slide.url, { w: img.naturalWidth, h: img.naturalHeight });
                    pruneDrawerSlidesByQuality();
                }
            }, { once: true });
            img.addEventListener("error", () => {
                removeLowQualityDrawerSlide(slide.url);
            }, { once: true });
            slideBtn.appendChild(img);
            slideBtn.addEventListener("click", () => {
                openAttachmentViewer({ name: slide.title || "Изображение", kind: "image", url: slide.url });
            });
            drawerTrack.appendChild(slideBtn);
        });
    }

    if (!drawerThumbs) return;
    drawerThumbs.replaceChildren();
    if (currentDrawerGallery.length <= 1) {
        drawerThumbs.hidden = true;
        return;
    }
    currentDrawerGallery.forEach((slide, idx) => {
        const isVideo = slide.mediaType === "video" || Boolean(slide.videoUrl || slide.embedUrl);
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "ag-drawer-thumb" + (isVideo ? " is-video" : "");
        btn.setAttribute("role", "tab");
        btn.setAttribute("aria-label", slide.title ? `Слайд ${idx + 1}: ${slide.title}` : `Слайд ${idx + 1}`);
        const img = document.createElement("img");
        img.src = slide.url;
        img.alt = "";
        img.loading = "lazy";
        img.decoding = "async";
        img.referrerPolicy = "no-referrer";
        img.addEventListener("error", () => { btn.style.display = "none"; });
        btn.appendChild(img);
        if (isVideo) {
            const playBadge = document.createElement("span");
            playBadge.className = "ag-drawer-thumb-play";
            playBadge.setAttribute("aria-hidden", "true");
            playBadge.innerHTML = '<i class="fa-solid fa-play"></i>';
            if (slide.videoUrl) {
                const probe = document.createElement("video");
                probe.preload = "metadata";
                probe.muted = true;
                probe.src = slide.videoUrl;
                probe.addEventListener("loadedmetadata", () => {
                    const sec = Math.round(Number(probe.duration || 0));
                    if (Number.isFinite(sec) && sec > 0 && sec < 7200) {
                        const mins = Math.floor(sec / 60);
                        const rem = String(sec % 60).padStart(2, "0");
                        const dur = document.createElement("span");
                        dur.className = "ag-drawer-thumb-dur";
                        dur.textContent = `${mins}:${rem}`;
                        playBadge.appendChild(dur);
                    }
                    probe.removeAttribute("src");
                    probe.load();
                }, { once: true });
                probe.addEventListener("error", () => {
                    probe.removeAttribute("src");
                }, { once: true });
            }
            btn.appendChild(playBadge);
        }
        btn.addEventListener("click", () => selectDrawerSlide(idx));
        drawerThumbs.appendChild(btn);
    });
    drawerThumbs.hidden = false;
}

function renderUnifiedDrawerArticle(attachment) {
    const sources = currentDrawerSources;
    const primarySource = sources[0] || null;
    const tr = (s) => (typeof window.formaT === "function" ? window.formaT(s) : s);
    const cleanedSourceTitle = primarySource?.title
        ? String(primarySource.title)
            .replace(/<[^>]+>/g, " ")
            .replace(/^(?:Save|Сэкономьте)\s+\d+%\s+(?:on|при\s+покупке)\s+/i, "")
            .replace(/\s+(?:on\s+Steam|в\s+Steam|—\s+Steam|—\s+itch\.io|—\s+App Store|-\s+YouTube)$/i, "")
            .replace(/\s+/g, " ")
            .trim()
        : "";
    const subjectTitle = cleanedSourceTitle || (attachment.name || tr("Обзор материала"));

    if (imageDrawerTitle) {
        const headerRaw = primarySource?.domain
            ? `${formatCitationSourceLabel(primarySource)} · Обзор`
            : "Обзор и галерея";
        imageDrawerTitle.textContent = tr(headerRaw);
    }
    if (imageDrawerCaption) {
        imageDrawerCaption.textContent = subjectTitle;
    }

    if (imageDrawerMeta) {
        imageDrawerMeta.replaceChildren();
        const uniqueChips = new Set();
        sources.slice(0, 4).forEach((s) => {
            const label = formatCitationSourceLabel(s);
            const safeUrl = safeExternalUrl(s.url || "");
            if (!label || !safeUrl || uniqueChips.has(label)) return;
            uniqueChips.add(label);
            const link = createExternalLink(safeUrl, label, "ag-drawer-meta-chip-link", s.title || s.domain || "", { withIcon: true, source: s });
            imageDrawerMeta.appendChild(link);
        });
        const firstDate = sources.find((s) => s.publishedAt || s.modifiedAt);
        if (firstDate) {
            const dateBadge = document.createElement("span");
            dateBadge.className = "ag-drawer-meta-date";
            dateBadge.textContent = String(firstDate.modifiedAt || firstDate.publishedAt).slice(0, 12);
            imageDrawerMeta.appendChild(dateBadge);
        }
        imageDrawerMeta.hidden = imageDrawerMeta.childElementCount === 0;
    }

    if (imageDrawerArticle) {
        imageDrawerArticle.replaceChildren();
        const cleanFallbackReply = String(attachment.replyText || "")
            .replace(/!\[[^\]]*\]\([^)]+\)/g, "")
            .replace(/\n{3,}/g, "\n\n")
            .trim();
        let articleSourceText = String(attachment.drawerArticle || "").trim() || cleanFallbackReply;
        // Strip leading heading if identical to caption so title never repeats twice
        const leadingHead = /^#{1,3}\s+([^\n]+)\n+/.exec(articleSourceText);
        if (leadingHead && leadingHead[1].trim().toLowerCase() === subjectTitle.toLowerCase()) {
            articleSourceText = articleSourceText.slice(leadingHead[0].length).trim();
        }
        if (articleSourceText) {
            renderMarkdown(imageDrawerArticle, articleSourceText, { sources });
            imageDrawerArticle.querySelectorAll(".inline-response-figure, img:not(.source-pill-icon)").forEach((el) => el.remove());
            imageDrawerArticle.querySelectorAll("h2, h3").forEach((heading) => {
                const copyBtn = document.createElement("button");
                copyBtn.type = "button";
                copyBtn.className = "ag-drawer-sec-copy";
                copyBtn.title = tr("Копировать раздел");
                copyBtn.setAttribute("aria-label", tr("Копировать раздел"));
                copyBtn.innerHTML = '<i class="fa-regular fa-copy" aria-hidden="true"></i>';
                copyBtn.addEventListener("click", async () => {
                    const level = Number(heading.tagName.slice(1)) || 3;
                    const parts = [heading.textContent.trim()];
                    let sib = heading.nextElementSibling;
                    while (sib) {
                        if (/^H[1-6]$/.test(sib.tagName) && Number(sib.tagName.slice(1)) <= level) break;
                        const txt = sib.innerText?.trim();
                        if (txt) parts.push(txt);
                        sib = sib.nextElementSibling;
                    }
                    try {
                        await navigator.clipboard.writeText(parts.join("\n\n"));
                        copyBtn.innerHTML = '<i class="fa-solid fa-check" aria-hidden="true"></i>';
                        setTimeout(() => { copyBtn.innerHTML = '<i class="fa-regular fa-copy" aria-hidden="true"></i>'; }, 1400);
                    } catch {
                        showToast(tr("Браузер не разрешил копирование."));
                    }
                });
                heading.classList.add("ag-drawer-copyable-head");
                heading.appendChild(copyBtn);
            });
        } else {
            const emptyP = document.createElement("p");
            emptyP.className = "ag-drawer-article-empty";
            emptyP.textContent = tr("Обзор материала");
            imageDrawerArticle.appendChild(emptyP);
        }
        window.formaRenderSidePanelExtras?.(imageDrawerArticle, attachment.drawerExtras, sources);
    }

    if (imageDrawerRelated) {
        imageDrawerRelated.replaceChildren();
        if (sources.length) {
            const heading = document.createElement("h4");
            heading.className = "ag-drawer-related-title";
            heading.textContent = tr("Проверенные источники");
            imageDrawerRelated.appendChild(heading);
            sources.forEach((src) => {
                const safeHref = safeExternalUrl(src.url || "");
                if (!safeHref) return;
                const cleanTitle = String(src.title || src.domain || "Источник").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
                const card = createExternalLink(safeHref, "", "ag-drawer-related-card ag-drawer-source-item");
                const top = document.createElement("div");
                top.className = "ag-drawer-related-head";
                const strong = document.createElement("strong");
                strong.textContent = cleanTitle;
                const badge = document.createElement("small");
                badge.className = "ag-drawer-related-badge";
                badge.appendChild(createSourcePillIcon(safeHref, src));
                const badgeText = document.createElement("span");
                badgeText.textContent = formatCitationSourceLabel(src);
                badge.appendChild(badgeText);
                top.append(strong, badge);
                card.appendChild(top);
                imageDrawerRelated.appendChild(card);
            });
            imageDrawerRelated.hidden = imageDrawerRelated.childElementCount <= 1;
        } else {
            imageDrawerRelated.hidden = true;
        }
    }
}

function openImageSidePanel(attachment) {
    if (!imageDrawer || !attachment?.url) return;
    closeCanvasDrawer();
    clearTimeout(drawerCleanupTimer);
    drawerSlideDimensions.clear();
    currentDrawerSources = Array.isArray(attachment.sources) ? attachment.sources : [];
    const baseGallery = Array.isArray(attachment.images) && attachment.images.length
        ? [...attachment.images]
        : [{ url: attachment.url, title: attachment.name || "Изображение", sourceUrl: "" }];
    currentDrawerGallery = baseGallery.some((x) => x.url === attachment.url)
        ? baseGallery
        : [{ url: attachment.url, title: attachment.name || "Изображение", sourceUrl: "" }, ...baseGallery];

    buildDrawerTrackAndThumbs();
    renderUnifiedDrawerArticle(attachment);

    const startIdx = Math.max(0, currentDrawerGallery.findIndex((x) => x.url === attachment.url));
    selectDrawerSlide(startIdx, { instant: true });

    imageDrawer.hidden = false;
    imageDrawer.setAttribute("aria-hidden", "false");
    requestAnimationFrame(() => {
        document.body.classList.add("image-drawer-open");
    });
}

function closeImageSidePanel() {
    if (!imageDrawer) return;
    document.body.classList.remove("image-drawer-open");
    imageDrawer.setAttribute("aria-hidden", "true");
    if (drawerTrack) {
        [...drawerTrack.children].forEach((slideEl) => {
            if (typeof slideEl._resetMedia === "function") slideEl._resetMedia();
        });
    }
    currentDrawerImage = null;
    clearTimeout(drawerCleanupTimer);
    drawerCleanupTimer = setTimeout(() => {
        if (!document.body.classList.contains("image-drawer-open") && drawerTrack) {
            drawerTrack.replaceChildren();
        }
    }, 450);
}

drawerPrevBtn?.addEventListener("click", (e) => {
    e.stopPropagation();
    selectDrawerSlide(currentDrawerIndex - 1);
});
drawerNextBtn?.addEventListener("click", (e) => {
    e.stopPropagation();
    selectDrawerSlide(currentDrawerIndex + 1);
});
document.addEventListener("keydown", (e) => {
    if (!document.body.classList.contains("image-drawer-open")) return;
    if (attachmentViewer?.open) return;
    if (e.key === "ArrowLeft") selectDrawerSlide(currentDrawerIndex - 1);
    else if (e.key === "ArrowRight") selectDrawerSlide(currentDrawerIndex + 1);
    else if (e.key === "Escape") closeImageSidePanel();
});

imageDrawerClose?.addEventListener("click", closeImageSidePanel);

// Interactive Side Canvas Drawer
const canvasDrawer = document.getElementById("agCanvasDrawer");
const canvasDrawerTitle = document.getElementById("agCanvasDrawerTitle");
const canvasLangBadge = document.getElementById("agCanvasLangBadge");
const canvasTabPreview = document.getElementById("agCanvasTabPreview");
const canvasTabCode = document.getElementById("agCanvasTabCode");
const canvasPreviewPane = document.getElementById("agCanvasPreviewPane");
const canvasCodePane = document.getElementById("agCanvasCodePane");
const canvasPreviewStatus = document.getElementById("agCanvasPreviewStatus");
const canvasFrame = document.getElementById("agCanvasFrame");
const canvasConsole = document.getElementById("agCanvasConsole");
const canvasEditor = document.getElementById("agCanvasEditor");
const canvasDrawerClose = document.getElementById("agCanvasDrawerClose");
let canvasState = { language: "html", source: "", title: "Canvas" };
let canvasEventSource = null;
let canvasSessionId = null;
const CANVAS_WEB_LANGS = new Set(["html", "htm", "css", "javascript", "js", "svg"]);

function setCanvasTab(mode) {
    const showPreview = mode === "preview";
    canvasTabPreview?.classList.toggle("is-active", showPreview);
    canvasTabPreview?.setAttribute("aria-selected", String(showPreview));
    canvasTabCode?.classList.toggle("is-active", !showPreview);
    canvasTabCode?.setAttribute("aria-selected", String(!showPreview));
    if (canvasPreviewPane) canvasPreviewPane.hidden = !showPreview;
    if (canvasCodePane) canvasCodePane.hidden = showPreview;
}

async function stopCanvasSession() {
    if (canvasEventSource) {
        canvasEventSource.close();
        canvasEventSource = null;
    }
    if (canvasSessionId) {
        const sid = canvasSessionId;
        canvasSessionId = null;
        fetch(`/api/code/sessions/${sid}`, { method: "DELETE" }).catch(() => {});
    }
}

async function runCanvasCode() {
    const lang = (canvasState.language || "html").toLowerCase();
    const source = canvasEditor ? canvasEditor.value : canvasState.source;
    canvasState.source = source;
    await stopCanvasSession();
    if (!canvasFrame || !canvasConsole || !canvasPreviewStatus) return;

    if (CANVAS_WEB_LANGS.has(lang)) {
        canvasConsole.hidden = true;
        canvasFrame.hidden = false;
        resetCanvasPreviewConsole?.();
        canvasPreviewStatus.textContent = "Запускаю предпросмотр…";
        try {
            const docHtml = buildRunnerDocument(lang, source);
            const resp = await fetch("/api/code/preview", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ html: docHtml })
            });
            const data = await resp.json().catch(() => ({}));
            if (!resp.ok || !data.url) throw new Error(data.error || "Ошибка запуска предпросмотра.");
            canvasFrame.src = data.url;
            canvasPreviewStatus.textContent = "Предпросмотр активен";
        } catch (err) {
            canvasPreviewStatus.textContent = err?.message || "Ошибка предпросмотра";
        }
        return;
    }

    canvasFrame.hidden = true;
    canvasConsole.hidden = false;
    canvasConsole.textContent = "";
    canvasPreviewStatus.textContent = "Выполнение…";
    try {
        const resp = await fetch("/api/code/sessions", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ language: lang, source })
        });
        const data = await resp.json().catch(() => ({}));
        if (!resp.ok || !data.sessionId) {
            canvasPreviewStatus.textContent = data.error || "Серверное выполнение недоступно (откройте вкладку Код)";
            return;
        }
        canvasSessionId = data.sessionId;
        const stream = new EventSource(`/api/code/sessions/${canvasSessionId}/events`);
        canvasEventSource = stream;
        stream.onmessage = (event) => {
            if (canvasEventSource !== stream) return;
            const upd = JSON.parse(event.data);
            if (upd.type === "output") canvasConsole.textContent += upd.text || "";
            else if (upd.type === "done") {
                canvasPreviewStatus.textContent = upd.error || `Готово (код ${upd.exitCode ?? 0})`;
                if (upd.error || upd.output) canvasConsole.textContent += upd.output || upd.error || "";
                stream.close();
                canvasEventSource = null;
            }
        };
    } catch (err) {
        canvasPreviewStatus.textContent = err?.message || "Ошибка выполнения";
    }
}

function canvasTarget(button) {
    const el = button?.closest(".message");
    const chat = currentChat();
    const index = Number(el?.dataset.messageIndex);
    const message = chat?.messages[index];
    const block = el ? [...el.querySelectorAll(".canvas-code-btn")].indexOf(button) : -1;
    if (!message || el.dataset.chatId !== chat.id || block < 0) return null;
    const variant = message.activeVariant || 0;
    const key = variant + "-" + block;
    const saved = message.canvasEdits?.[key];
    return { chatId: chat.id, index, block, variant, key, original: message.text, revision: saved?.revision || 0, code: saved?.code, message };
}

const canvasSaveLabel = document.getElementById("canvasSaveLabel");
async function persistCanvas(target, code) {
    if (!target) throw new Error("Откройте Canvas из готового сообщения.");
    const {chatId, index, block, variant, original, revision, key} = target;
    const temporary = chatId === "incognito";
    const previous=target.code??target.initial;
    const next = temporary ? revision + 1 : (await api("/api/canvas/save", {
        method: "POST", body: JSON.stringify({chatId,index,block,variant,original,revision,code})
    })).revision;
    window.studioRevisions?.remember(target,previous,revision);
    target.revision = next;
    target.code = code;
    const message = (temporary ? incognitoChat : chats.find(c=>c.id===chatId))?.messages[index];
    if (message?.text === original || message === target.message) {
        (message.canvasEdits ||= {})[key] = {code, revision:next};
        if (!temporary) cacheChats();
    }
    if (canvasState.target === target) canvasSaveLabel.textContent = temporary ? "До закрытия чата" : "Сохранено";
}

function openCodeCanvas({ button, language = "html", source = "", title = "Canvas" } = {}) {
    if (!canvasDrawer) return;
    closeImageSidePanel();
    const lang = String(language || "text").toLowerCase();
    const target = canvasTarget(button);
    if(target)target.initial=String(source||"");
    canvasState = { target, language: lang, source: target?.code ?? String(source || ""), title: title || "Canvas" };
    canvasSaveLabel.textContent = target?.revision ? (target.chatId==="incognito" ? "До закрытия чата" : "Сохранено") : "";
    window.dispatchEvent(new Event("forma:canvas-open"));
    if (canvasDrawerTitle) canvasDrawerTitle.textContent = canvasState.title;
    if (canvasLangBadge) canvasLangBadge.textContent = lang.toUpperCase();
    if (canvasEditor) {
        canvasEditor.value = canvasState.source;
        window.formaSyncCanvasCodeHighlight?.();
    }

    const isWeb = CANVAS_WEB_LANGS.has(lang);
    setCanvasTab(isWeb ? "preview" : "code");
    canvasDrawer.hidden = false;
    canvasDrawer.setAttribute("aria-hidden", "false");
    requestAnimationFrame(() => document.body.classList.add("canvas-drawer-open"));
    if (isWeb) runCanvasCode();
}

function closeCanvasDrawer() {
    window.dispatchEvent(new Event("forma:canvas-close"));
    if (!canvasDrawer) return;
    document.body.classList.remove("canvas-drawer-open");
    canvasDrawer.setAttribute("aria-hidden", "true");
    stopCanvasSession();
    if (canvasFrame) canvasFrame.src = "about:blank";
}

canvasDrawerClose?.addEventListener("click", closeCanvasDrawer);
canvasTabPreview?.addEventListener("click", () => {
    setCanvasTab("preview");
    runCanvasCode();
});
canvasTabCode?.addEventListener("click", () => setCanvasTab("code"));
document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && document.body.classList.contains("canvas-drawer-open")) {
        closeCanvasDrawer();
    }
});

// Voice Input Dictation (Browser SpeechRecognition)
const voiceInputBtn = document.getElementById("voiceInputBtn");
if (voiceInputBtn) {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    let recognition = null;
    let listening = false;
    let baseTextBeforeVoice = "";
    const setListeningUi = (active) => {
        listening = active;
        voiceInputBtn.classList.toggle("is-listening", active);
        voiceInputBtn.setAttribute("aria-pressed", String(active));
        voiceInputBtn.title = active ? "Остановить запись" : "Голосовой ввод";
        voiceInputBtn.innerHTML = `<i class="fa-solid ${active ? "fa-microphone-lines" : "fa-microphone"}"></i>`;
    };
    window.formaAbortDictation = () => {
        if (!recognition) return;
        const old = recognition;
        recognition = null;
        old.onresult = old.onend = old.onerror = null;
        try { old.abort(); } catch { try { old.stop(); } catch {} }
        setListeningUi(false);
    };
    voiceInputBtn.addEventListener("click", () => {
        if (window.formaMicBlocked?.()) {
            window.formaStopAudio?.();
            showToast("Озвучка остановлена. Нажмите микрофон ещё раз для записи.");
            return;
        }
        if (!SpeechRec) {
            showToast("Голосовой ввод поддерживается в Chrome, Edge и Safari.");
            return;
        }
        if (listening && recognition) {
            try { recognition.stop(); } catch {}
            setListeningUi(false);
            return;
        }
        window.formaAbortDictation();
        const session = recognition = new SpeechRec();
        const uiLang = typeof window.formaGetLang === "function" ? window.formaGetLang() : "ru";
        recognition.lang = uiLang === "en" ? "en-US" : uiLang === "uk" ? "uk-UA" : "ru-RU";
        recognition.interimResults = true;
        recognition.continuous = false;
        baseTextBeforeVoice = input.value ? `${input.value.replace(/\s+$/, "")} ` : "";
        recognition.onresult = (event) => {
            if (recognition !== session || window.formaMicBlocked?.()) return;
            let transcript = "";
            for (let i = 0; i < event.results.length; i++) {
                transcript += event.results[i][0].transcript;
            }
            input.value = `${baseTextBeforeVoice}${transcript.trimStart()}`.slice(0, 12000);
            if (transcript.trim()) window.formaPendingVoiceInput = true;
            input.dispatchEvent(new Event("input"));
        };
        recognition.onerror = () => setListeningUi(false);
        recognition.onend = () => setListeningUi(false);
        try {
            recognition.start();
            setListeningUi(true);
        } catch {
            setListeningUi(false);
        }
    });
}
attachmentViewer?.addEventListener("close", stopAttachmentViewerMedia);
const sidebarCollapseBtn = document.getElementById("sidebarCollapseBtn");
const sidebarExpandBtn = document.getElementById("sidebarExpandBtn");
const sidebarResizer = document.getElementById("sidebarResizer");
const SIDEBAR_COLLAPSE_KEY = "forma_sidebar_collapsed";
const SIDEBAR_WIDTH_KEY = "forma_sidebar_width";
const MIN_SIDEBAR_WIDTH = 272;

function clampSidebarWidth(raw) {
    const maxW = Math.max(MIN_SIDEBAR_WIDTH + 60, Math.min(540, Math.floor(window.innerWidth * 0.44)));
    return Math.max(MIN_SIDEBAR_WIDTH, Math.min(maxW, Math.round(Number(raw) || MIN_SIDEBAR_WIDTH)));
}

function applySidebarWidth(widthPx, { save = true } = {}) {
    const clamped = clampSidebarWidth(widthPx);
    document.documentElement.style.setProperty("--ag-sidebar-w", `${clamped}px`);
    if (save) {
        try { localStorage.setItem(SIDEBAR_WIDTH_KEY, String(clamped)); } catch {}
    }
    return clamped;
}

try {
    const savedWidth = localStorage.getItem(SIDEBAR_WIDTH_KEY);
    if (savedWidth) applySidebarWidth(savedWidth, { save: false });
} catch {}

if (sidebarResizer) {
    let startX = 0;
    let startW = MIN_SIDEBAR_WIDTH;
    const onPointerMove = (e) => {
        const nextW = startW + (e.clientX - startX);
        applySidebarWidth(nextW, { save: false });
    };
    const onPointerUp = (e) => {
        document.body.classList.remove("is-resizing-sidebar");
        window.removeEventListener("pointermove", onPointerMove);
        window.removeEventListener("pointerup", onPointerUp);
        window.removeEventListener("pointercancel", onPointerUp);
        applySidebarWidth(startW + (e.clientX - startX), { save: true });
    };
    sidebarResizer.addEventListener("pointerdown", (e) => {
        if (e.button !== 0 || document.body.classList.contains("sidebar-collapsed")) return;
        e.preventDefault();
        startX = e.clientX;
        const sidebarEl = sidebarResizer.closest(".sidebar");
        startW = sidebarEl ? Math.max(MIN_SIDEBAR_WIDTH, sidebarEl.getBoundingClientRect().width) : MIN_SIDEBAR_WIDTH;
        document.body.classList.add("is-resizing-sidebar");
        window.addEventListener("pointermove", onPointerMove);
        window.addEventListener("pointerup", onPointerUp);
        window.addEventListener("pointercancel", onPointerUp);
    });
    sidebarResizer.addEventListener("dblclick", () => {
        applySidebarWidth(MIN_SIDEBAR_WIDTH, { save: true });
    });
    window.addEventListener("resize", () => {
        const cur = parseInt(getComputedStyle(document.documentElement).getPropertyValue("--ag-sidebar-w"), 10);
        if (cur) applySidebarWidth(cur, { save: false });
    });
}

function applySidebarCollapsed(collapsed) {
    const isCollapsed = Boolean(collapsed);
    document.body.classList.toggle("sidebar-collapsed", isCollapsed);
    sidebarCollapseBtn?.setAttribute("aria-expanded", String(!isCollapsed));
    sidebarExpandBtn?.setAttribute("aria-expanded", String(isCollapsed));
    try {
        localStorage.setItem(SIDEBAR_COLLAPSE_KEY, isCollapsed ? "1" : "0");
    } catch {}
}

try {
    if (localStorage.getItem(SIDEBAR_COLLAPSE_KEY) === "1") {
        applySidebarCollapsed(true);
    }
} catch {}

sidebarCollapseBtn?.addEventListener("click", () => applySidebarCollapsed(true));
sidebarExpandBtn?.addEventListener("click", () => applySidebarCollapsed(false));

document.getElementById("attachmentViewerClose").addEventListener("click", closeAttachmentViewer);
document.getElementById("attachmentViewerExpand").addEventListener("click", toggleAttachmentViewerFullscreen);
document.getElementById("attachmentZoomOut").addEventListener("click", () => setAttachmentImageZoom(attachmentImageZoom - 0.25));
document.getElementById("attachmentZoomIn").addEventListener("click", () => setAttachmentImageZoom(attachmentImageZoom + 0.25));
viewerImage.addEventListener("load", () => setAttachmentImageZoom(attachmentImageZoom));
window.addEventListener("resize", () => {
    if (attachmentViewer.open && !viewerImageViewport.hidden) setAttachmentImageZoom(attachmentImageZoom);
});
viewerImageViewport.addEventListener("wheel", (event) => {
    if (!event.ctrlKey && !event.metaKey) return;
    event.preventDefault();
    setAttachmentImageZoom(attachmentImageZoom + (event.deltaY < 0 ? 0.1 : -0.1));
}, { passive: false });
viewerCodePanel.addEventListener("wheel", (event) => {
    if (!event.ctrlKey && !event.metaKey) return;
    event.preventDefault();
    setAttachmentImageZoom(attachmentImageZoom + (event.deltaY < 0 ? 0.1 : -0.1));
}, { passive: false });
attachmentViewer.addEventListener("click", (event) => {
    if (event.target === attachmentViewer) closeAttachmentViewer();
});
attachmentViewer.addEventListener("close", () => {
    attachmentViewer.classList.remove("is-fullscreen");
    const expandButton = document.getElementById("attachmentViewerExpand");
    expandButton.setAttribute("aria-expanded", "false");
    expandButton.setAttribute("aria-label", "На весь экран");
    expandButton.title = "На весь экран";
    expandButton.querySelector("i").className = "fa-solid fa-expand";
    viewerImage.removeAttribute("src");
    viewerImage.style.width = "";
    viewerImage.style.height = "";
    viewerCode.style.fontSize = "";
    const code = viewerCode.querySelector("code") || viewerCode.appendChild(document.createElement("code"));
    code.replaceChildren();
    code.removeAttribute("data-highlighted");
    code.className = "";
    attachmentImageZoom = 1;
});
attachButton.addEventListener("click", () => {
    const isOpen = !attachmentMenu.hidden;
    if (isOpen) {
        attachmentMenu.classList.remove("open");
        attachmentMenu.hidden = true;
    } else {
        attachmentMenu.hidden = false;
        void attachmentMenu.offsetWidth;
        attachmentMenu.classList.add("open");
    }
    attachButton.setAttribute("aria-expanded", String(!isOpen));
});
document.getElementById("attachFileOption").addEventListener("click", () => {
    attachmentMenu.classList.remove("open");
    attachmentMenu.hidden = true;
    attachButton.setAttribute("aria-expanded", "false");
    if (window.formaUser?.isGuest) {
        showToast("Прикрепление файлов доступно после входа в аккаунт.");
        window.dispatchEvent(new CustomEvent("forma:require-account"));
        return;
    }
    attachmentInput.accept = ALL_FILE_ACCEPT;
    attachmentInput.click();
});
document.getElementById("attachImageOption").addEventListener("click", () => {
    attachmentMenu.classList.remove("open");
    attachmentMenu.hidden = true;
    attachButton.setAttribute("aria-expanded", "false");
    if (window.formaUser?.isGuest) {
        showToast("Прикрепление изображений доступно после входа в аккаунт.");
        window.dispatchEvent(new CustomEvent("forma:require-account"));
        return;
    }
    attachmentInput.accept = "image/png,image/jpeg,image/webp,image/gif";
    attachmentInput.click();
});
document.addEventListener("click", (event) => {
    if (!attachmentMenu.hidden && !event.target.closest(".attachment-picker")) {
        attachmentMenu.classList.remove("open");
        attachmentMenu.hidden = true;
        attachButton.setAttribute("aria-expanded", "false");
    }
});
document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !attachmentMenu.hidden) {
        attachmentMenu.classList.remove("open");
        attachmentMenu.hidden = true;
        attachButton.setAttribute("aria-expanded", "false");
        attachButton.focus();
    }
});
attachmentInput.addEventListener("change", () => {
    const selected = [...attachmentInput.files];
    attachmentInput.value = "";
    if (!selected.length) return;
    if (window.formaUser?.isGuest) {
        showToast("В гостевом режиме вложения недоступны. Войдите в аккаунт.");
        return;
    }
    addPendingAttachments(selected);
});
// Shared by the conversation and Canvas; line breaks do not change this threshold.
const pasteAsTextFile = text => text.length >= 6000;
input.addEventListener("paste", (event) => {
    const clipboardItems = [...(event.clipboardData?.items || [])];
    const pastedImages = clipboardItems
        .filter((item) => item.kind === "file" && ["image/png", "image/jpeg", "image/webp"].includes(item.type))
        .map((item, index) => {
            const file = item.getAsFile();
            if (!file) return null;
            const extension = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
            return new File(
                [file],
                file.name || `pasted-image-${Date.now()}-${index + 1}.${extension}`,
                { type: file.type, lastModified: Date.now() }
            );
        })
        .filter(Boolean);
    if (!pastedImages.length) {
        const pastedText = event.clipboardData?.getData("text/plain") || "";
        if (pasteAsTextFile(pastedText) && !window.formaUser?.isGuest) {
            event.preventDefault();
            const count = pendingAttachments.filter((f) => f.name.startsWith("pasted-text-")).length + 1;
            const textFile = new File(
                [pastedText],
                `pasted-text-${count}.txt`,
                { type: "text/plain", lastModified: Date.now() }
            );
            addPendingAttachments([textFile]);
        } else if (input.value.length - (input.selectionEnd-input.selectionStart) + pastedText.length > input.maxLength) {
            event.preventDefault();
            showToast("В поле помещается до 12 000 символов. Раздели текст на части.");
        }
        return;
    }
    event.preventDefault();
    if (window.formaUser?.isGuest) {
        showToast("В гостевом режиме нельзя прикреплять изображения. Войдите в аккаунт.");
        return;
    }
    addPendingAttachments(pastedImages);
});

const dropOverlay = document.getElementById("agDropOverlay");
const composerBox = document.getElementById("composer");
let fileDragDepth = 0;

function hasDraggedFiles(event) {
    const types = event.dataTransfer?.types;
    if (!types) return false;
    return Array.from(types).includes("Files");
}

function setDropOverlayVisible(visible) {
    if (!dropOverlay) return;
    if (visible) {
        dropOverlay.hidden = false;
        requestAnimationFrame(() => dropOverlay.classList.add("is-visible"));
    } else {
        dropOverlay.classList.remove("is-visible");
        dropOverlay.hidden = true;
    }
    composerBox?.classList.toggle("is-dragover", visible);
}

document.addEventListener("dragenter", (event) => {
    if (!hasDraggedFiles(event)) return;
    event.preventDefault();
    fileDragDepth++;
    setDropOverlayVisible(true);
});

document.addEventListener("dragover", (event) => {
    if (!hasDraggedFiles(event)) return;
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = "copy";
});

document.addEventListener("dragleave", (event) => {
    if (!hasDraggedFiles(event)) return;
    fileDragDepth = Math.max(0, fileDragDepth - 1);
    if (fileDragDepth === 0) setDropOverlayVisible(false);
});

document.addEventListener("drop", async (event) => {
    if (!hasDraggedFiles(event)) return;
    event.preventDefault();
    fileDragDepth = 0;
    setDropOverlayVisible(false);
    if (window.formaUser?.isGuest) {
        showToast("В гостевом режиме вложения недоступны. Войдите в аккаунт.");
        return;
    }
    const items = event.dataTransfer?.items ? [...event.dataTransfer.items] : [];
    const hasDirectory = items.some((it) => it.webkitGetAsEntry?.()?.isDirectory);
    if (hasDirectory && typeof window.formaCollectDroppedFolderFiles === "function") {
        const collected = await window.formaCollectDroppedFolderFiles(items);
        if (collected.length) {
            addPendingAttachments(collected);
            return;
        }
    }
    const dropped = [...(event.dataTransfer?.files || [])];
    if (!dropped.length) return;
    addPendingAttachments(dropped);
});

window.formaIncognito = {
    isActive: () => incognitoMode,
    set: (next) => {
        incognitoMode = Boolean(next);
        document.body.classList.toggle("incognito-active", incognitoMode);
        if (incognitoMode) {
            incognitoChat = { id: "incognito", title: "Инкогнито (временный чат)", messages: [], updatedAt: Date.now(), incognito: true };
            activeId = "incognito";
            restoreDraft();
            messages.replaceChildren();
            welcome.hidden = false;
            updateHeading();
            renderHistory();
        } else {
            incognitoChat = null;
            if (activeId === "incognito") {
                activeId = chats[0]?.id || null;
                if (activeId) openChat(activeId, false);
                else showWelcome();
                renderHistory();
            }
        }
        window.dispatchEvent(new CustomEvent("forma:incognito-changed", { detail: { active: incognitoMode } }));
    }
};
window.formaAttachFiles = (files) => addPendingAttachments(files);
window.formaGetPendingAttachments = () => pendingAttachments;
window.formaReplacePendingAttachment = (idx, nextFile) => {
    if (idx >= 0 && idx < pendingAttachments.length && nextFile) {
        pendingAttachments[idx] = nextFile;
        renderPendingAttachments();
        syncSendState();
    }
};
window.formaRefreshChatsFromServer = () => loadChats();
window.formaCanvasBridge = {
    pasteAsTextFile,
    accept: ALL_FILE_ACCEPT+",.png,.jpg,.jpeg,.jfif,.webp,.gif",
    encode: encodeAttachment,
    clearDrop: () => { fileDragDepth = 0; setDropOverlayVisible(false); },
    persist: persistCanvas,
    getState: () => ({ ...canvasState, editorValue: canvasEditor?.value ?? canvasState.source }),
    setCode: (nextCode, { runPreview = true } = {}) => {
        canvasState.source = String(nextCode ?? "");
        if (canvasEditor) {
            canvasEditor.value = canvasState.source;
            window.formaSyncCanvasCodeHighlight?.();
        }
        if (runPreview && CANVAS_WEB_LANGS.has((canvasState.language || "").toLowerCase())) {
            runCanvasCode();
        }
    },
    getTabSwitchers: () => ({ setCanvasTab, runCanvasCode }),
    sendChatPrompt: (text) => sendMessage(text)
};
input.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
        event.preventDefault();
        if (!isChatGenerating(activeId)) sendMessage(input.value);
        else window.studio71?.enqueue();
    }
});
function syncSendState() {
    const tr = (s) => (typeof window.formaT === "function" ? window.formaT(s) : s);
    if (isChatGenerating(activeId)) {
        sendButton.disabled = false;
        sendButton.classList.add("is-stop");
        sendButton.setAttribute("aria-label", tr("Остановить генерацию"));
        sendButton.title = tr("Остановить генерацию");
        sendButton.innerHTML = '<i class="fa-solid fa-stop"></i>';
        return;
    }
    sendButton.classList.remove("is-stop");
    sendButton.setAttribute("aria-label", tr("Отправить"));
    sendButton.title = tr("Отправить");
    sendButton.innerHTML = '<i class="fa-solid fa-arrow-up"></i>';
    sendButton.disabled = input.value.trim().length === 0 && pendingAttachments.length === 0;
}
window.addEventListener("forma:language-changed", () => {
    syncSendState();
    updateHeading();
    const vBtn = document.getElementById("voiceInputBtn");
    if (vBtn) {
        const active = vBtn.classList.contains("is-listening");
        const label = window.formaT ? window.formaT(active ? "Остановить запись" : "Голосовой ввод") : (active ? "Остановить запись" : "Голосовой ввод");
        vBtn.title = label;
        vBtn.setAttribute("aria-label", label);
    }
});
input.addEventListener("input", () => {
    if (!input.value.trim()) window.formaPendingVoiceInput = false;
    input.style.height = "auto";
    input.style.height = Math.min(input.scrollHeight, 130) + "px";
    syncSendState();
});
syncSendState();
document.getElementById("newChat").addEventListener("click", createChat);
historyList.addEventListener("click", (event) => {
    const action = event.target.closest("[data-action]");
    if (!action) return;
    if (action.dataset.action === "open") {
        const row = action.closest(".chat-row");
        const matchedIdx = Number(row?.dataset.matchMsgIdx);
        openChat(action.dataset.id);
        if (Number.isInteger(matchedIdx) && matchedIdx >= 0) {
            requestAnimationFrame(() => {
                const msgEl = document.querySelector(`#messages .message[data-chat-id="${action.dataset.id}"][data-message-index="${matchedIdx}"]`);
                if (msgEl) {
                    msgEl.scrollIntoView({ behavior: "smooth", block: "center" });
                    msgEl.classList.add("is-search-hit");
                    setTimeout(() => msgEl.classList.remove("is-search-hit"), 1800);
                }
            });
        }
    }
    if (action.dataset.action === "rename") renameChat(action.dataset.id);
    if (action.dataset.action === "delete") deleteChat(action.dataset.id);
    if (action.dataset.action === "pin") togglePinned(action.dataset.id);
});
document.querySelectorAll("[data-prompt]").forEach((button) => {
    button.addEventListener("click", () => {
        const promptText = window.formaT ? window.formaT(button.dataset.prompt) : button.dataset.prompt;
        input.value = promptText;
        input.style.height = "auto";
        input.style.height = Math.min(input.scrollHeight, 130) + "px";
        syncSendState();
        input.focus();
        input.setSelectionRange?.(promptText.length, promptText.length);
    });
});
const themeButton = document.getElementById("themeButton");
const palette = document.createElement("div");
palette.className = "theme-palette";
themes.forEach((theme, index) => {
    const swatch = document.createElement("button");
    swatch.type = "button";
    swatch.className = "palette-swatch";
    swatch.title = theme.name;
    swatch.dataset.themeName = theme.name;
    swatch.setAttribute("aria-label", "Выбрать палитру " + theme.name);
    swatch.setAttribute("aria-pressed", "false");
    swatch.innerHTML = '<span class="palette-dots"><span style="background:' + theme.lime + '"></span><span style="background:' + theme.coral + '"></span><span style="background:' + theme.mint + '"></span></span><span class="palette-name">' + theme.name + '</span>';
    swatch.addEventListener("click", () => {
        themeIndex = index;
        applyTheme(theme);
        palette.classList.remove("open");
    });
    palette.appendChild(swatch);
});
if (themeButton && themeButton.parentElement) {
    themeButton.parentElement.appendChild(palette);
    themeButton.addEventListener("click", (event) => {
        event.stopPropagation();
        palette.classList.toggle("open");
    });
    document.addEventListener("click", (event) => {
        if (!palette.contains(event.target) && event.target !== themeButton) palette.classList.remove("open");
    });
}

function applyTheme(theme) {
    if (!theme) return;
    if (!theme.isDefault && theme.mode) {
        document.documentElement.dataset.theme = theme.mode;
        localStorage.setItem("forma-ai-color-mode", theme.mode);
    }
    const isDark = document.documentElement.dataset.theme === "dark";
    const surf = isDark ? (theme.dark || theme.light) : (theme.light || theme.dark);
    const isLightDefault = !isDark && theme.isDefault;
    const isDarkAccentText = !isDark && !theme.isDefault;
    const rootStyle = document.documentElement.style;

    rootStyle.setProperty("--lime", isLightDefault ? theme.lightLime : theme.lime);
    rootStyle.setProperty("--coral", isLightDefault ? theme.lightCoral : theme.coral);
    rootStyle.setProperty("--mint", isLightDefault ? theme.lightMint : theme.mint);
    rootStyle.setProperty("--on-accent", (isLightDefault || isDarkAccentText) ? "#ffffff" : "#111612");

    if (surf) {
        rootStyle.setProperty("--paper", surf.paper);
        rootStyle.setProperty("--white", surf.white);
        rootStyle.setProperty("--ink", surf.ink);
        rootStyle.setProperty("--muted", surf.muted);
        rootStyle.setProperty("--sidebar-bg", surf.sidebar);
        rootStyle.setProperty("--forest", surf.white);
        if (surf.line) rootStyle.setProperty("--line", surf.line);
    }
    document.documentElement.dataset.accent = theme.id || "custom";
    localStorage.setItem("forma-accent-theme", theme.name);
    palette.querySelectorAll(".palette-swatch").forEach((swatch) => {
        swatch.setAttribute("aria-pressed", String(swatch.dataset.themeName === theme.name));
    });
}
window.formaGetActiveAccent = () => themes[themeIndex] || themes[0];
window.formaSelectAccent = (name) => {
    const idx = themes.findIndex((t) => t.name === name);
    if (idx < 0) return null;
    themeIndex = idx;
    applyTheme(themes[idx]);
    return themes[idx];
};
window.formaCycleAccent = () => {
    themeIndex = (themeIndex + 1) % themes.length;
    applyTheme(themes[themeIndex]);
    showToast(`Акцент: ${themes[themeIndex].name}`);
};

const savedThemeName = localStorage.getItem("forma-accent-theme");
const savedIdx = themes.findIndex((theme) => theme.name === savedThemeName);
themeIndex = savedIdx >= 0 ? savedIdx : 0;

const colorModeKey = "forma-ai-color-mode";
const colorModeButton = document.getElementById("colorModeButton");

function applyColorMode(mode) {
    const normalized = mode === "dark" ? "dark" : "light";
    if (!themes[themeIndex]?.isDefault) {
        themeIndex = 0;
    }
    document.documentElement.dataset.theme = normalized;
    localStorage.setItem(colorModeKey, normalized);
    applyTheme(themes[0]);
    const icon = colorModeButton?.querySelector("i");
    if (icon) icon.className = normalized === "dark" ? "fa-solid fa-sun" : "fa-solid fa-moon";
    colorModeButton?.setAttribute("aria-label", normalized === "dark"
        ? "Переключить на светлую тему"
        : "Переключить на тёмную тему");
}

window.formaSetColorMode = applyColorMode;
const initialTheme = themes[themeIndex] || themes[0];
if (!initialTheme.isDefault && initialTheme.mode) {
    document.documentElement.dataset.theme = initialTheme.mode;
    applyTheme(initialTheme);
} else {
    applyColorMode(localStorage.getItem(colorModeKey) || "dark");
}
colorModeButton?.addEventListener("click", () => {
    applyColorMode(document.documentElement.dataset.theme === "dark" ? "light" : "dark");
});
async function rebuildMemoryFromAllChats({ silent = false } = {}) {
    if (window.formaUser?.isGuest) return;
    const btn = document.getElementById("rebuildMemoryButton");
    const inputEl = document.getElementById("memoryInput");
    const currentMemory = (inputEl?.value || localStorage.getItem(scopedStorageKey(memoryKey)) || "").trim();
    if (btn) {
        btn.disabled = true;
        btn.textContent = "Собираю из всех диалогов…";
    }
    try {
        const res = await fetch("/api/memory/rebuild", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ currentMemory })
        });
        const data = res.ok ? await res.json() : null;
        if (data && typeof data.memory === "string") {
            const nextMemory = normalizeMemoryValue(data.memory);
            localStorage.setItem(scopedStorageKey(memoryKey), nextMemory);
            localStorage.setItem(scopedStorageKey("forma-ai-memory-all-synced"), "1");
            if (inputEl) inputEl.value = nextMemory;
            if (nextMemory && !window.formaUser?.isGuest) {
                fetch("/api/memory/save", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ memory: nextMemory })
                }).catch(() => {});
            }
            window.dispatchEvent(new CustomEvent("forma:memory-updated", { detail: { memory: nextMemory } }));
            if (!silent) showToast(nextMemory ? `Память собрана из всех диалогов (${data.totalChats || chats.length}).` : "Личных фактов в диалогах пока нет.");
        } else if (!silent) {
            showToast("Не удалось обновить память из диалогов.");
        }
    } catch {
        if (!silent) showToast("Ошибка при сборе памяти из диалогов.");
    } finally {
        if (btn) {
            btn.disabled = false;
            btn.textContent = "Собрать из всех диалогов";
        }
    }
}

window.addEventListener("forma:open-memory", () => {
    if (window.formaUser?.isGuest) {
        window.dispatchEvent(new CustomEvent("forma:require-account"));
        return;
    }
    document.getElementById("memoryInput").value = normalizeMemoryValue(localStorage.getItem(scopedStorageKey(memoryKey)) || window.formaUser?.preferences?.memory || "");
    document.getElementById("memoryDialog").showModal();
    if (chats.length > 0 && !localStorage.getItem(scopedStorageKey("forma-ai-memory-all-synced"))) {
        rebuildMemoryFromAllChats({ silent: true });
    }
});
document.getElementById("rebuildMemoryButton")?.addEventListener("click", () => {
    rebuildMemoryFromAllChats({ silent: false });
});
document.getElementById("cancelMemory").addEventListener("click", () => document.getElementById("memoryDialog").close());
document.getElementById("memoryDialog").addEventListener("click", (event) => {
    if (event.target === event.currentTarget) event.currentTarget.close();
});
document.getElementById("memoryForm").addEventListener("submit", (event) => {
    event.preventDefault();
    const cleanMem = normalizeMemoryValue(document.getElementById("memoryInput").value);
    localStorage.setItem(scopedStorageKey(memoryKey), cleanMem);
    window.dispatchEvent(new CustomEvent("forma:memory-updated", { detail: { memory: cleanMem } }));
    if (window.formaUser && !window.formaUser.isGuest) {
        fetch("/api/memory/save", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ memory: cleanMem })
        }).catch(() => {});
    }
    document.getElementById("memoryDialog").close();
});
document.getElementById("renameForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    const id = renameDialog.dataset.chatId;
    try {
        const updated = await api("/api/chats/" + encodeURIComponent(id), {
            method: "PATCH",
            body: JSON.stringify({ title: renameInput.value.trim() })
        });
        const index = chats.findIndex((chat) => chat.id === id);
        if (index >= 0) chats[index] = updated;
        cacheChats();
        renderHistory();
        renameDialog.close();
    } catch (error) {
        showToast("Не удалось переименовать диалог: " + error.message);
    }
});
document.getElementById("cancelRename").addEventListener("click", () => renameDialog.close());
renameDialog.addEventListener("click", (event) => {
    if (event.target === renameDialog) renameDialog.close();
});
document.getElementById("cancelDelete").addEventListener("click", () => deleteDialog.close());
document.getElementById("confirmDelete").addEventListener("click", confirmDeleteChat);
deleteDialog.addEventListener("click", (event) => {
    if (event.target === deleteDialog) deleteDialog.close();
});

const mobileMenuButton = document.getElementById("mobileMenuButton");
const sidebarBackdrop = document.getElementById("sidebarBackdrop");
function setMobileNav(open) {
    document.body.classList.toggle("mobile-nav-open", open);
    mobileMenuButton?.setAttribute("aria-expanded", String(open));
}
mobileMenuButton?.addEventListener("click", () => {
    setMobileNav(!document.body.classList.contains("mobile-nav-open"));
});
sidebarBackdrop?.addEventListener("click", () => setMobileNav(false));
document.getElementById("newChat")?.addEventListener("click", () => setMobileNav(false));
historyList?.addEventListener("click", (event) => {
    if (event.target.closest("[data-action='open']")) setMobileNav(false);
});
document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && document.body.classList.contains("mobile-nav-open")) {
        setMobileNav(false);
    }
});
document.getElementById("accountDialogClose")?.addEventListener("click", () => {
    document.getElementById("accountDialog")?.close();
});

window.openCodeCanvas = openCodeCanvas;
window.formaRenderHistory = renderHistory;
window.formaGetChats = () => chats;
window.formaGetActiveChat = currentChat;
window.formaOpenChat = openChat;
window.formaShowToast = showToast;
window.formaOpenAttachment = openMessageAttachmentPreview;
window.formaClearAllChats = async () => {
    if (window.formaUser && !window.formaUser.isGuest) {
        await api("/api/chats", { method: "DELETE" });
    }
    for(const chat of chats){drafts.set(chat.id,"");window.studioRevisions?.clear(chat.id)}
    drafts.set(null,"");
    chats = [];
    activeId = null;
    localStorage.removeItem(scopedStorageKey(chatsKey));
    localStorage.removeItem(scopedStorageKey(activeChatKey));
    localStorage.removeItem(scopedStorageKey("forma-ai-memory-all-synced"));
    renderHistory();
    showWelcome();
};

function syncScrollToBottomButton() {
    if (!scrollToBottomButton || !conversation) return;
    const distanceFromBottom = conversation.scrollHeight - conversation.scrollTop - conversation.clientHeight;
    const hasMessages = Boolean(messages?.childElementCount);
    const visible = hasMessages && distanceFromBottom > 120;
    scrollToBottomButton.hidden = false;
    scrollToBottomButton.classList.toggle("is-visible", visible);
    scrollToBottomButton.setAttribute("aria-hidden", visible ? "false" : "true");
    scrollToBottomButton.tabIndex = visible ? 0 : -1;
}

conversation?.addEventListener("scroll", syncScrollToBottomButton, { passive: true });
scrollToBottomButton?.addEventListener("click", () => {
    scrollToBottomButton.classList.remove("is-clicking");
    void scrollToBottomButton.offsetWidth;
    scrollToBottomButton.classList.add("is-clicking");
    setTimeout(() => scrollToBottomButton.classList.remove("is-clicking"), 500);
    conversation?.scrollTo({ top: conversation.scrollHeight, behavior: "smooth" });
});
if (typeof ResizeObserver === "function" && messages) {
    new ResizeObserver(syncScrollToBottomButton).observe(messages);
}
window.addEventListener("forma:chats-updated", () => requestAnimationFrame(syncScrollToBottomButton));

// 1. Source Hover Popover Card for citations & drawer chips
(() => {
    let pop = null;
    let showTimer = 0;
    let activeAnchor = null;

    function ensurePop() {
        if (pop) return pop;
        pop = document.createElement("div");
        pop.className = "ag-source-hovercard";
        pop.hidden = true;
        document.body.appendChild(pop);
        return pop;
    }

    function hidePop() {
        clearTimeout(showTimer);
        activeAnchor = null;
        if (pop) pop.hidden = true;
    }

    function lookupSourceMeta(anchor) {
        const href = anchor.getAttribute("href") || "";
        const candidates = [...(currentDrawerSources || [])];
        const msgEl = anchor.closest(".message");
        const chat = currentChat?.();
        const msgIdx = Number(msgEl?.dataset?.messageIndex);
        if (chat && Number.isInteger(msgIdx) && chat.messages?.[msgIdx]) {
            const m = chat.messages[msgIdx];
            const activeVar = Array.isArray(m.variants) && m.variants.length
                ? (m.variants[m.activeVariant || 0] || m.variants[0])
                : m;
            if (Array.isArray(activeVar?.searchResults?.sources)) {
                candidates.push(...activeVar.searchResults.sources);
            }
        }
        return candidates.find((s) => s?.url && (s.url === href || s.url.replace(/\/$/, "") === href.replace(/\/$/, ""))) || null;
    }

    document.addEventListener("pointerenter", (e) => {
        if (e.pointerType && e.pointerType !== "mouse") return;
        const anchor = e.target?.closest?.(".citation-link[href], .ag-drawer-meta-chip-link[href]");
        if (!anchor || anchor === activeAnchor) return;
        activeAnchor = anchor;
        clearTimeout(showTimer);
        showTimer = setTimeout(() => {
            if (!anchor.isConnected || !anchor.matches(":hover")) return;
            const href = anchor.getAttribute("href") || "";
            const meta = lookupSourceMeta(anchor);
            let domain = meta?.domain || "";
            if (!domain) {
                try { domain = new URL(href).hostname.replace(/^www\./, ""); } catch {}
            }
            const p = ensurePop();
            p.replaceChildren();
            const head = document.createElement("div");
            head.className = "ag-source-hovercard-head";
            head.appendChild(createSourcePillIcon(href, meta));
            const domSpan = document.createElement("span");
            const dateStr = meta?.modifiedAt || meta?.publishedAt ? ` · ${String(meta.modifiedAt || meta.publishedAt).slice(0, 10)}` : "";
            domSpan.textContent = `${domain || "Источник"}${dateStr}`;
            head.appendChild(domSpan);
            const titleEl = document.createElement("p");
            titleEl.className = "ag-source-hovercard-title";
            titleEl.textContent = String(meta?.title || anchor.title || anchor.textContent || href).replace(/<[^>]+>/g, " ").trim().slice(0, 140);
            p.append(head, titleEl);
            const snip = String(meta?.snippet || meta?.pageExcerpt || "").replace(/\s+/g, " ").trim();
            if (snip) {
                const snipEl = document.createElement("p");
                snipEl.className = "ag-source-hovercard-snippet";
                snipEl.textContent = snip.slice(0, 220);
                p.appendChild(snipEl);
            }
            p.hidden = false;
            const rect = anchor.getBoundingClientRect();
            const pw = p.offsetWidth || 300;
            const ph = p.offsetHeight || 110;
            const left = Math.max(12, Math.min(window.innerWidth - pw - 12, rect.left));
            const top = rect.bottom + 8 + ph > window.innerHeight - 12
                ? Math.max(12, rect.top - ph - 8)
                : rect.bottom + 8;
            p.style.left = `${left}px`;
            p.style.top = `${top}px`;
        }, 260);
    }, true);

    document.addEventListener("pointerleave", (e) => {
        if (e.target?.closest?.(".citation-link[href], .ag-drawer-meta-chip-link[href]")) hidePop();
    }, true);
    document.addEventListener("scroll", hidePop, true);
    window.addEventListener("blur", hidePop);
})();

// 2. Canvas Preview Live JS Console / Errors + Fix with AI
const canvasErrBadge = document.getElementById("agCanvasErrBadge");
const canvasErrBadgeText = document.getElementById("agCanvasErrBadgeText");
const canvasPreviewConsoleWrap = document.getElementById("agCanvasPreviewConsoleWrap");
const canvasConsoleLog = document.getElementById("agCanvasConsoleLog");
const canvasFixErrorsBtn = document.getElementById("agCanvasFixErrorsBtn");
const canvasClearConsoleBtn = document.getElementById("agCanvasClearConsoleBtn");
const canvasCloseConsoleBtn = document.getElementById("agCanvasCloseConsoleBtn");
let canvasPreviewLogs = [];

function renderCanvasPreviewConsole() {
    if (!canvasErrBadge || !canvasErrBadgeText || !canvasConsoleLog) return;
    const tr = (s) => (typeof window.formaT === "function" ? window.formaT(s) : s);
    const errors = canvasPreviewLogs.filter((l) => l.level === "error");
    const total = canvasPreviewLogs.length;
    canvasErrBadge.hidden = total === 0;
    canvasErrBadge.classList.toggle("has-errors", errors.length > 0);
    canvasErrBadgeText.textContent = errors.length
        ? `${tr("Ошибки JS")} (${errors.length})`
        : `${tr("Консоль")} (${total})`;
    canvasConsoleLog.textContent = canvasPreviewLogs
        .map((l) => `${l.level === "error" ? "[ERR] " : l.level === "warn" ? "[WARN] " : ""}${l.text}`)
        .join("\n");
    if (canvasFixErrorsBtn) canvasFixErrorsBtn.hidden = errors.length === 0;
    if (total === 0 && canvasPreviewConsoleWrap) {
        canvasPreviewConsoleWrap.hidden = true;
        canvasErrBadge.setAttribute("aria-expanded", "false");
    }
}

function resetCanvasPreviewConsole() {
    canvasPreviewLogs = [];
    renderCanvasPreviewConsole();
}

canvasErrBadge?.addEventListener("click", () => {
    if (!canvasPreviewConsoleWrap) return;
    const nextOpen = canvasPreviewConsoleWrap.hidden;
    canvasPreviewConsoleWrap.hidden = !nextOpen;
    canvasErrBadge.setAttribute("aria-expanded", String(nextOpen));
});
canvasCloseConsoleBtn?.addEventListener("click", () => {
    if (canvasPreviewConsoleWrap) canvasPreviewConsoleWrap.hidden = true;
    canvasErrBadge?.setAttribute("aria-expanded", "false");
});
canvasClearConsoleBtn?.addEventListener("click", resetCanvasPreviewConsole);
canvasFixErrorsBtn?.addEventListener("click", () => {
    if (window.formaUser?.isGuest) {
        window.dispatchEvent(new CustomEvent("forma:require-account"));
        return;
    }
    const errText = canvasPreviewLogs
        .filter((l) => l.level === "error" || l.level === "warn")
        .slice(0, 8)
        .map((l) => l.text)
        .join("\n");
    if (!errText) return;
    const aiPane = document.getElementById("agCanvasAiPane");
    const aiBtn = document.getElementById("agCanvasAiBtn");
    const aiInput = document.getElementById("agCanvasAiInput");
    const aiForm = document.getElementById("agCanvasAiForm");
    if (aiPane?.hidden) aiBtn?.click();
    if (aiInput) {
        aiInput.value = `Исправь эти ошибки в коде, найденные в превью:\n${errText}`;
        aiInput.dispatchEvent(new Event("input", { bubbles: true }));
        aiForm?.requestSubmit();
    }
});

window.addEventListener("message", (event) => {
    if (!canvasFrame || event.source !== canvasFrame.contentWindow) return;
    if (event.data?.type !== "forma-code-output" || typeof event.data.text !== "string") return;
    const level = ["error", "warn", "log"].includes(event.data.level) ? event.data.level : "log";
    canvasPreviewLogs.push({ level, text: event.data.text.slice(0, 600) });
    if (canvasPreviewLogs.length > 80) canvasPreviewLogs.shift();
    renderCanvasPreviewConsole();
    if (level === "error" && canvasPreviewConsoleWrap?.hidden) {
        canvasPreviewConsoleWrap.hidden = false;
        canvasErrBadge?.setAttribute("aria-expanded", "true");
    }
});

// 3. Canvas Colorful Syntax Code IDE (hljs overlay + gutter + Tab/auto-close/search/save)
(() => {
    if (!canvasEditor) return;
    const gutter = document.getElementById("agCanvasCodeGutter");
    const highlightCode = document.getElementById("agCanvasCodeHighlight");
    const highlightWrap = document.getElementById("agCanvasCodeHighlightWrap");
    const codeStage = document.getElementById("agCanvasCodeStage");
    const cursorMeta = document.getElementById("agCanvasCursorMeta");
    const findBtn = document.getElementById("agCanvasFindBtn");
    const findBar = document.getElementById("agCanvasFindBar");
    const findInput = document.getElementById("agCanvasFindInput");
    const replaceInput = document.getElementById("agCanvasReplaceInput");
    const replaceBtn = document.getElementById("agCanvasReplaceBtn");
    const replaceAllBtn = document.getElementById("agCanvasReplaceAllBtn");
    const colorStrip = document.getElementById("agCanvasColorStrip");
    const popoutBtn = document.getElementById("agCanvasPopoutBtn");
    const findCount = document.getElementById("agCanvasFindCount");
    const findPrevBtn = document.getElementById("agCanvasFindPrevBtn");
    const findNextBtn = document.getElementById("agCanvasFindNextBtn");
    const findCloseBtn = document.getElementById("agCanvasFindCloseBtn");
    const wrapBtn = document.getElementById("agCanvasWrapBtn");
    const copyBtn = document.getElementById("agCanvasCopyCodeBtn");
    const runBtn = document.getElementById("agCanvasRunCodeBtn");
    const tr = (s) => (typeof window.formaT === "function" ? window.formaT(s) : s);

    const LANG_ALIASES = { htm: "xml", html: "xml", svg: "xml", js: "javascript", ts: "typescript", py: "python", py3: "python", sh: "bash", ps1: "powershell", pwsh: "powershell", cs: "csharp", rs: "rust", rb: "ruby" };
    let findCursor = -1;
    let lastRenderedCode = "";
    let lastRenderedLang = "";

    function syncHighlightAndGutter() {
        const val = canvasEditor.value || "";
        const langRaw = (canvasState?.language || "html").toLowerCase();
        const hlLang = LANG_ALIASES[langRaw] || langRaw;
        if (highlightCode && (val !== lastRenderedCode || hlLang !== lastRenderedLang)) {
            lastRenderedCode = val;
            lastRenderedLang = hlLang;
            // Trailing newline prevents last-line clipping between textarea and highlight pre
            const renderSrc = val.endsWith("\n") ? `${val} ` : val;
            try {
                if (typeof hljs !== "undefined") {
                    if (hlLang && hljs.getLanguage(hlLang)) {
                        highlightCode.innerHTML = hljs.highlight(renderSrc, { language: hlLang, ignoreIllegals: true }).value;
                    } else {
                        highlightCode.innerHTML = hljs.highlightAuto(renderSrc).value;
                    }
                } else {
                    highlightCode.textContent = renderSrc;
                }
            } catch {
                highlightCode.textContent = renderSrc;
            }
        }
        const caretPos = canvasEditor.selectionStart || 0;
        const lines = val.split("\n");
        const beforeCaret = val.slice(0, caretPos);
        const curLine = beforeCaret.split("\n").length;
        const lastNl = beforeCaret.lastIndexOf("\n");
        const curCol = caretPos - lastNl;
        if (cursorMeta) {
            cursorMeta.textContent = `Ln ${curLine}, Col ${curCol} · ${lines.length} ${tr("строк")}`;
        }
        if (gutter) {
            const count = Math.max(1, lines.length);
            if (gutter.childElementCount !== count) {
                const frag = document.createDocumentFragment();
                for (let i = 1; i <= count; i++) {
                    const sp = document.createElement("span");
                    sp.textContent = String(i);
                    frag.appendChild(sp);
                }
                gutter.replaceChildren(frag);
            }
            const prevActive = gutter.querySelector("span.is-active");
            if (prevActive) prevActive.classList.remove("is-active");
            gutter.children[curLine - 1]?.classList.add("is-active");
            gutter.scrollTop = canvasEditor.scrollTop;
        }
        renderColorSwatches();
    }

    let colorPreviewTimer = 0;
    let lastColorSignature = "";
    function toHex6(raw) {
        const s = String(raw || "").trim();
        if (/^#[0-9a-f]{6}$/i.test(s)) return s.toLowerCase();
        if (/^#[0-9a-f]{3}$/i.test(s)) {
            return `#${s[1]}${s[1]}${s[2]}${s[2]}${s[3]}${s[3]}`.toLowerCase();
        }
        const rgb = /^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})/i.exec(s);
        if (rgb) {
            const hex = [rgb[1], rgb[2], rgb[3]]
                .map((n) => Math.max(0, Math.min(255, Number(n))).toString(16).padStart(2, "0"))
                .join("");
            return `#${hex}`;
        }
        return "";
    }

    function renderColorSwatches() {
        if (!colorStrip) return;
        const val = canvasEditor.value || "";
        const matches = [...val.matchAll(/#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b|rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}(?:\s*,\s*[\d.]+)?\s*\)/g)]
            .map((m) => m[0]);
        const unique = [...new Set(matches)].slice(0, 12);
        const sig = unique.join("|");
        if (sig === lastColorSignature) return;
        lastColorSignature = sig;
        colorStrip.replaceChildren();
        if (!unique.length) {
            colorStrip.hidden = true;
            return;
        }
        const label = document.createElement("span");
        label.className = "ag-color-strip-label";
        label.textContent = tr("Цвета:");
        colorStrip.appendChild(label);
        unique.forEach((token) => {
            const hex6 = toHex6(token);
            if (!hex6) return;
            const chip = document.createElement("label");
            chip.className = "ag-color-chip";
            chip.title = `${token} — ${tr("нажмите, чтобы изменить цвет")}`;
            const dot = document.createElement("span");
            dot.className = "ag-color-chip-dot";
            dot.style.background = token;
            const picker = document.createElement("input");
            picker.type = "color";
            picker.value = hex6;
            picker.setAttribute("aria-label", token);
            const codeEl = document.createElement("code");
            codeEl.textContent = token;
            let activeToken = token;
            picker.addEventListener("input", () => {
                const nextHex = picker.value;
                dot.style.background = nextHex;
                codeEl.textContent = nextHex;
                const current = canvasEditor.value || "";
                if (!current.includes(activeToken)) return;
                const replaced = current.split(activeToken).join(nextHex);
                activeToken = nextHex;
                canvasEditor.value = replaced;
                canvasState.source = replaced;
                if (canvasSaveLabel && canvasState.target) canvasSaveLabel.textContent = tr("Не сохранено");
                lastRenderedCode = "";
                syncHighlightAndGutter();
                clearTimeout(colorPreviewTimer);
                colorPreviewTimer = setTimeout(() => {
                    if (CANVAS_WEB_LANGS.has((canvasState.language || "").toLowerCase())) {
                        runCanvasCode();
                    }
                }, 260);
            });
            chip.append(dot, picker, codeEl);
            colorStrip.appendChild(chip);
        });
        colorStrip.hidden = false;
    }

    window.formaSyncCanvasCodeHighlight = syncHighlightAndGutter;

    function syncScroll() {
        if (highlightWrap) {
            highlightWrap.scrollTop = canvasEditor.scrollTop;
            highlightWrap.scrollLeft = canvasEditor.scrollLeft;
        }
        if (gutter) gutter.scrollTop = canvasEditor.scrollTop;
    }

    canvasEditor.addEventListener("scroll", syncScroll, { passive: true });
    canvasEditor.addEventListener("input", () => {
        canvasState.source = canvasEditor.value;
        if (canvasSaveLabel && canvasState.target) canvasSaveLabel.textContent = tr("Не сохранено");
        syncHighlightAndGutter();
    });
    canvasEditor.addEventListener("click", syncHighlightAndGutter);
    canvasEditor.addEventListener("keyup", syncHighlightAndGutter);

    const CLOSE_PAIRS = { "(": ")", "[": "]", "{": "}", '"': '"', "'": "'", "`": "`" };
    const CLOSING_CHARS = new Set(Object.values(CLOSE_PAIRS));

    canvasEditor.addEventListener("keydown", async (e) => {
        const mod = e.ctrlKey || e.metaKey;
        if (mod && e.key.toLowerCase() === "s") {
            e.preventDefault();
            if (!canvasState.target) return showToast(tr("Откройте Canvas из готового сообщения."));
            try {
                await persistCanvas(canvasState.target, canvasEditor.value);
                showToast(tr("Сохранено"));
            } catch (err) {
                showToast(err?.message || tr("Ошибка сохранения"));
            }
            return;
        }
        if (mod && e.key === "Enter") {
            e.preventDefault();
            setCanvasTab("preview");
            runCanvasCode();
            return;
        }
        if (mod && (e.key.toLowerCase() === "f" || e.key.toLowerCase() === "h")) {
            e.preventDefault();
            if (findBar) {
                findBar.hidden = false;
                if (e.key.toLowerCase() === "h") {
                    replaceInput?.focus();
                    replaceInput?.select();
                } else {
                    findInput?.focus();
                    findInput?.select();
                }
            }
            return;
        }
        if (e.key === "Tab") {
            e.preventDefault();
            const start = canvasEditor.selectionStart;
            const end = canvasEditor.selectionEnd;
            const val = canvasEditor.value;
            if (start === end && !e.shiftKey) {
                canvasEditor.setRangeText("  ", start, end, "end");
            } else {
                const lineStart = val.lastIndexOf("\n", start - 1) + 1;
                const lineEndIdx = val.indexOf("\n", end);
                const blockEnd = lineEndIdx === -1 ? val.length : lineEndIdx;
                const lines = val.slice(lineStart, blockEnd).split("\n");
                const updated = lines.map((ln) => {
                    if (e.shiftKey) return ln.replace(/^(?: {1,2}|\t)/, "");
                    return `  ${ln}`;
                }).join("\n");
                canvasEditor.setRangeText(updated, lineStart, blockEnd, "select");
            }
            canvasEditor.dispatchEvent(new Event("input", { bubbles: true }));
            return;
        }
        if (e.key === "Enter" && !mod) {
            const start = canvasEditor.selectionStart;
            const end = canvasEditor.selectionEnd;
            const val = canvasEditor.value;
            const lineStart = val.lastIndexOf("\n", start - 1) + 1;
            const currentLine = val.slice(lineStart, start);
            const indent = /^[\t ]*/.exec(currentLine)?.[0] || "";
            const prevChar = start > 0 ? val[start - 1] : "";
            const nextChar = val[end] || "";
            if (prevChar === "{" && nextChar === "}") {
                e.preventDefault();
                const insertStr = `\n${indent}  \n${indent}`;
                canvasEditor.setRangeText(insertStr, start, end, "start");
                canvasEditor.selectionStart = canvasEditor.selectionEnd = start + 1 + indent.length + 2;
                canvasEditor.dispatchEvent(new Event("input", { bubbles: true }));
                return;
            }
            if (/[{(\[:]$/.test(currentLine.trimEnd()) || indent) {
                e.preventDefault();
                const extra = /[{(\[]$/.test(currentLine.trimEnd()) ? "  " : "";
                canvasEditor.setRangeText(`\n${indent}${extra}`, start, end, "end");
                canvasEditor.dispatchEvent(new Event("input", { bubbles: true }));
                return;
            }
        }
        if (!mod && !e.altKey && CLOSE_PAIRS[e.key]) {
            const start = canvasEditor.selectionStart;
            const end = canvasEditor.selectionEnd;
            if (start !== end) {
                e.preventDefault();
                const selected = canvasEditor.value.slice(start, end);
                canvasEditor.setRangeText(`${e.key}${selected}${CLOSE_PAIRS[e.key]}`, start, end, "select");
                canvasEditor.dispatchEvent(new Event("input", { bubbles: true }));
                return;
            }
            if (canvasEditor.value[start] === CLOSE_PAIRS[e.key] && CLOSING_CHARS.has(e.key)) {
                e.preventDefault();
                canvasEditor.selectionStart = canvasEditor.selectionEnd = start + 1;
                return;
            }
            if (e.key === "(" || e.key === "[" || e.key === "{") {
                e.preventDefault();
                canvasEditor.setRangeText(`${e.key}${CLOSE_PAIRS[e.key]}`, start, end, "start");
                canvasEditor.selectionStart = canvasEditor.selectionEnd = start + 1;
                canvasEditor.dispatchEvent(new Event("input", { bubbles: true }));
            }
        } else if (!mod && !e.altKey && CLOSING_CHARS.has(e.key)) {
            const start = canvasEditor.selectionStart;
            if (start === canvasEditor.selectionEnd && canvasEditor.value[start] === e.key) {
                e.preventDefault();
                canvasEditor.selectionStart = canvasEditor.selectionEnd = start + 1;
            }
        }
    });

    function runCodeSearch(step = 0) {
        if (!findInput || !findCount) return;
        const q = findInput.value;
        const hay = canvasEditor.value || "";
        if (!q) {
            findCount.textContent = "0";
            findCursor = -1;
            return;
        }
        const hayLower = hay.toLowerCase();
        const qLower = q.toLowerCase();
        const positions = [];
        let from = 0;
        while (true) {
            const idx = hayLower.indexOf(qLower, from);
            if (idx === -1) break;
            positions.push(idx);
            from = idx + Math.max(1, q.length);
        }
        if (!positions.length) {
            findCount.textContent = "0";
            findCursor = -1;
            return;
        }
        if (step > 0) findCursor = (findCursor + 1) % positions.length;
        else if (step < 0) findCursor = (findCursor - 1 + positions.length) % positions.length;
        else findCursor = 0;
        findCount.textContent = `${findCursor + 1}/${positions.length}`;
        const pos = positions[findCursor];
        canvasEditor.focus();
        canvasEditor.setSelectionRange(pos, pos + q.length);
        syncHighlightAndGutter();
    }

    findBtn?.addEventListener("click", () => {
        if (!findBar) return;
        findBar.hidden = !findBar.hidden;
        if (!findBar.hidden) {
            findInput?.focus();
            findInput?.select();
        }
    });
    findCloseBtn?.addEventListener("click", () => {
        if (findBar) findBar.hidden = true;
        canvasEditor.focus();
    });
    findInput?.addEventListener("input", () => runCodeSearch(0));
    findInput?.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
            e.preventDefault();
            runCodeSearch(e.shiftKey ? -1 : 1);
        } else if (e.key === "Escape") {
            if (findBar) findBar.hidden = true;
            canvasEditor.focus();
        }
    });
    findNextBtn?.addEventListener("click", () => runCodeSearch(1));
    findPrevBtn?.addEventListener("click", () => runCodeSearch(-1));

    const replaceCurrent = () => {
        const q = findInput?.value || "";
        const rep = replaceInput?.value ?? "";
        if (!q) return;
        const start = canvasEditor.selectionStart;
        const end = canvasEditor.selectionEnd;
        const selected = (canvasEditor.value || "").slice(start, end);
        if (selected.toLowerCase() === q.toLowerCase()) {
            canvasEditor.setRangeText(rep, start, end, "select");
            canvasEditor.dispatchEvent(new Event("input", { bubbles: true }));
        }
        runCodeSearch(1);
    };
    const replaceAll = () => {
        const q = findInput?.value || "";
        const rep = replaceInput?.value ?? "";
        if (!q) return;
        const val = canvasEditor.value || "";
        const re = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi");
        const count = (val.match(re) || []).length;
        if (!count) return;
        canvasEditor.value = val.replace(re, () => rep);
        canvasEditor.dispatchEvent(new Event("input", { bubbles: true }));
        runCodeSearch(0);
        showToast(`${tr("Заменено совпадений")}: ${count}`);
    };
    replaceBtn?.addEventListener("click", replaceCurrent);
    replaceAllBtn?.addEventListener("click", replaceAll);
    replaceInput?.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
            e.preventDefault();
            if (e.ctrlKey || e.metaKey || e.altKey) replaceAll();
            else replaceCurrent();
        } else if (e.key === "Escape") {
            if (findBar) findBar.hidden = true;
            canvasEditor.focus();
        }
    });

    popoutBtn?.addEventListener("click", async () => {
        try {
            const lang = canvasState?.language || "html";
            const src = canvasEditor.value || canvasState?.source || "";
            if (!CANVAS_WEB_LANGS.has(lang.toLowerCase())) {
                return showToast(tr("Отдельная вкладка доступна для HTML, CSS и JS."));
            }
            const docHtml = buildRunnerDocument(lang, src);
            const resp = await fetch("/api/code/preview", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ html: docHtml })
            });
            const data = await resp.json().catch(() => ({}));
            if (!resp.ok || !data?.url) throw new Error(data?.error || tr("Не удалось открыть предпросмотр."));
            window.open(data.url, "_blank", "noopener,noreferrer");
        } catch (err) {
            showToast(err?.message || tr("Не удалось открыть предпросмотр."));
        }
    });

    wrapBtn?.addEventListener("click", () => {
        const nextWrap = canvasEditor.getAttribute("wrap") === "off";
        canvasEditor.setAttribute("wrap", nextWrap ? "soft" : "off");
        codeStage?.classList.toggle("is-wrapped", nextWrap);
        wrapBtn.setAttribute("aria-pressed", String(nextWrap));
        syncScroll();
    });
    copyBtn?.addEventListener("click", async () => {
        try {
            await navigator.clipboard.writeText(canvasEditor.value || "");
            showToast(tr("Скопировано"));
        } catch {
            showToast(tr("Браузер не разрешил копирование."));
        }
    });
    runBtn?.addEventListener("click", () => {
        setCanvasTab("preview");
        runCanvasCode();
    });
    syncHighlightAndGutter();
})();

// 4. Zen Focus Mode (Alt+Z)
(() => {
    const exitPill = document.getElementById("agZenExitPill");
    const zenToggle = document.getElementById("zenFocusToggle");
    const ZEN_KEY = "forma_zen_mode";

    function setZenMode(enabled, { save = true } = {}) {
        const active = Boolean(enabled);
        document.body.classList.toggle("forma-zen-mode", active);
        if (exitPill) exitPill.hidden = !active;
        if (zenToggle) zenToggle.checked = active;
        if (save) {
            try { localStorage.setItem(ZEN_KEY, active ? "1" : "0"); } catch {}
        }
    }

    window.formaToggleZenMode = (next) => setZenMode(typeof next === "boolean" ? next : !document.body.classList.contains("forma-zen-mode"));
    exitPill?.addEventListener("click", () => setZenMode(false));
    zenToggle?.addEventListener("change", () => setZenMode(zenToggle.checked));

    document.addEventListener("keydown", (e) => {
        if (e.altKey && !e.ctrlKey && !e.metaKey && e.code === "KeyZ") {
            e.preventDefault();
            window.formaToggleZenMode();
        } else if (e.key === "Escape" && document.body.classList.contains("forma-zen-mode")
            && !document.body.classList.contains("canvas-drawer-open")
            && !document.body.classList.contains("image-drawer-open")
            && !attachmentViewer?.open) {
            setZenMode(false);
        }
    });

    try {
        if (localStorage.getItem(ZEN_KEY) === "1") setZenMode(true, { save: false });
    } catch {}
})();

// 5. Fullscreen Block Zoom & Search (Tables & Code) + Ctrl+/ Shortcuts Cheatsheet
(() => {
    const zoomDlg = document.getElementById("agBlockZoomDialog");
    const zoomTitle = document.getElementById("agBlockZoomTitle");
    const zoomSearch = document.getElementById("agBlockZoomSearch");
    const zoomCount = document.getElementById("agBlockZoomCount");
    const zoomBody = document.getElementById("agBlockZoomBody");
    const zoomCopy = document.getElementById("agBlockZoomCopy");
    const zoomClose = document.getElementById("agBlockZoomClose");
    const shortcutsDlg = document.getElementById("agShortcutsDialog");
    const shortcutsClose = document.getElementById("agShortcutsClose");
    const tr = (s) => (typeof window.formaT === "function" ? window.formaT(s) : s);

    let zoomPayload = null;

    function renderZoomFilter() {
        if (!zoomPayload || !zoomBody) return;
        const q = (zoomSearch?.value || "").trim().toLowerCase();
        if (zoomPayload.kind === "table") {
            const table = zoomBody.querySelector("table");
            if (!table) return;
            const rows = [...table.querySelectorAll("tbody tr")];
            let visible = 0;
            rows.forEach((trEl) => {
                const match = !q || trEl.textContent.toLowerCase().includes(q);
                trEl.hidden = !match;
                if (match) visible += 1;
            });
            if (zoomCount) zoomCount.textContent = q ? `${visible}/${rows.length}` : `${rows.length}`;
        } else {
            const lines = zoomBody.querySelectorAll(".ag-zoom-code-line");
            let hits = 0;
            let firstHit = null;
            lines.forEach((lnEl) => {
                const match = Boolean(q) && lnEl.textContent.toLowerCase().includes(q);
                lnEl.classList.toggle("is-match", match);
                if (match) {
                    hits += 1;
                    if (!firstHit) firstHit = lnEl;
                }
            });
            if (zoomCount) zoomCount.textContent = q ? `${hits}` : `${lines.length}`;
            firstHit?.scrollIntoView({ block: "nearest" });
        }
    }

    window.formaOpenBlockZoom = (payload) => {
        if (!zoomDlg || !zoomBody) return;
        zoomPayload = payload;
        if (zoomSearch) zoomSearch.value = "";
        zoomBody.replaceChildren();
        if (payload.kind === "table" && payload.tableEl) {
            if (zoomTitle) zoomTitle.textContent = tr("Таблица");
            const clone = payload.tableEl.cloneNode(true);
            clone.querySelectorAll(".table-csv-btn, .table-sort-arrow").forEach((el) => el.remove());
            zoomBody.appendChild(clone);
        } else if (payload.kind === "code") {
            const langLabel = String(payload.language || "code").toUpperCase();
            if (zoomTitle) zoomTitle.textContent = `${tr("Код")} · ${langLabel}`;
            const raw = String(payload.source || "");
            const pre = document.createElement("pre");
            pre.className = "ag-zoom-code-pre";
            const rawLines = raw.split(/\r?\n/);
            rawLines.forEach((lnText, idx) => {
                const row = document.createElement("div");
                row.className = "ag-zoom-code-line";
                const num = document.createElement("span");
                num.className = "ag-zoom-code-num";
                num.textContent = String(idx + 1);
                const codeSpan = document.createElement("code");
                try {
                    const hlLang = (payload.language || "").toLowerCase();
                    if (typeof hljs !== "undefined" && hlLang && hljs.getLanguage(hlLang)) {
                        codeSpan.innerHTML = hljs.highlight(lnText || " ", { language: hlLang, ignoreIllegals: true }).value;
                    } else {
                        codeSpan.textContent = lnText || " ";
                    }
                } catch {
                    codeSpan.textContent = lnText || " ";
                }
                row.append(num, codeSpan);
                pre.appendChild(row);
            });
            zoomBody.appendChild(pre);
        }
        renderZoomFilter();
        zoomDlg.showModal();
        zoomSearch?.focus();
    };

    zoomSearch?.addEventListener("input", renderZoomFilter);
    zoomClose?.addEventListener("click", () => zoomDlg?.close());
    zoomDlg?.addEventListener("click", (e) => { if (e.target === zoomDlg) zoomDlg.close(); });
    zoomCopy?.addEventListener("click", async () => {
        if (!zoomPayload) return;
        try {
            const copyText = zoomPayload.kind === "code"
                ? String(zoomPayload.source || "")
                : (window.FormaDiagrams?.serializeTableToCsv ? window.FormaDiagrams.serializeTableToCsv(zoomBody.querySelector("table")) : zoomBody.textContent || "");
            await navigator.clipboard.writeText(copyText);
            showToast(tr("Скопировано"));
        } catch {
            showToast(tr("Браузер не разрешил копирование."));
        }
    });

    shortcutsClose?.addEventListener("click", () => shortcutsDlg?.close());
    shortcutsDlg?.addEventListener("click", (e) => { if (e.target === shortcutsDlg) shortcutsDlg.close(); });
    document.addEventListener("keydown", (e) => {
        const modSlash = (e.ctrlKey || e.metaKey) && (e.key === "/" || e.code === "Slash");
        const activeTag = document.activeElement?.tagName;
        const isTyping = activeTag === "INPUT" || activeTag === "TEXTAREA" || document.activeElement?.isContentEditable;
        const questionKey = !e.ctrlKey && !e.metaKey && !e.altKey && e.key === "?" && !isTyping;
        if (modSlash || questionKey) {
            e.preventDefault();
            if (shortcutsDlg?.open) shortcutsDlg.close();
            else shortcutsDlg?.showModal();
        }
    });
})();

initialize();
