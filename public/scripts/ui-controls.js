/* Functional UI controllers: Unified Auto/Model picker with nested strength drawer, Visual Thinking, Files tab, Directional Mode chips */
(() => {
    const STORAGE_KEY = "forma-composer-state-v2";
    let savedState = {};
    try {
        savedState = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}") || {};
    } catch {
        savedState = {};
    }

    const composerState = {
        model: typeof savedState.model === "string" && savedState.model ? savedState.model : "auto",
        showThinking: savedState.showThinking !== false,
        thinkingStrength: typeof savedState.thinkingStrength === "string" && savedState.thinkingStrength ? savedState.thinkingStrength : "auto"
    };
    window.formaComposerState = composerState;

    function persistState() {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(composerState));
        } catch {}
    }

    function modelIconSvg(modelId = "") {
        const id = String(modelId).toLowerCase();
        if (id === "auto") {
            return `<svg class="ag-brand-svg ag-auto-star" viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" d="M4 7h10M4 12h16M4 17h7"/><circle cx="17" cy="7" r="2" fill="currentColor"/><circle cx="14" cy="17" r="2" fill="currentColor"/></svg>`;
        }
        if (id.includes("gemma")) {
            return `<svg class="ag-brand-svg" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2L4 9l8 13 8-13-8-7zm0 3.1L16.8 9 12 16.9 7.2 9 12 5.1z"/></svg>`;
        }
        if (id.includes("learnlm")) {
            return `<svg class="ag-brand-svg" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3" fill="currentColor"/><ellipse cx="12" cy="12" rx="9" ry="4" fill="none" stroke="currentColor" stroke-width="1.6" transform="rotate(30 12 12)"/><ellipse cx="12" cy="12" rx="9" ry="4" fill="none" stroke="currentColor" stroke-width="1.6" transform="rotate(-30 12 12)"/></svg>`;
        }
        return `<svg class="ag-brand-svg ag-gemini-star" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2.5C12.3 8 16 11.7 21.5 12C16 12.3 12.3 16 12 21.5C11.7 16 8 12.3 2.5 12C8 11.7 11.7 8 12 2.5Z"/></svg>`;
    }

    function shortModelLabel(name, id) {
        if (id === "auto") return "Авто";
        const raw = (name || id || "Gemini").replace(/^models\//, "");
        return raw.length > 26 ? raw.slice(0, 25) + "…" : raw;
    }

    // Outer Dropdown open/close manager
    const dropdowns = [...document.querySelectorAll(".ag-dropdown")];

    function closeAllDropdowns(except = null) {
        dropdowns.forEach((dd) => {
            if (dd === except) return;
            dd.querySelector(".ag-dropdown-menu")?.classList.remove("open");
            dd.querySelector("[data-ag-trigger]")?.setAttribute("aria-expanded", "false");
        });
    }

    dropdowns.forEach((dd) => {
        const trigger = dd.querySelector("[data-ag-trigger]");
        const menu = dd.querySelector(".ag-dropdown-menu");
        if (!trigger || !menu) return;
        trigger.addEventListener("click", (event) => {
            event.stopPropagation();
            const willOpen = !menu.classList.contains("open");
            closeAllDropdowns(dd);
            menu.classList.toggle("open", willOpen);
            trigger.setAttribute("aria-expanded", String(willOpen));
        });
    });

    document.addEventListener("click", (event) => {
        if (!event.target.closest(".ag-dropdown")) closeAllDropdowns();
    });
    document.addEventListener("keydown", (event) => {
        if (event.key === "Escape") closeAllDropdowns();
    });

    // Sticky Thinking Strength Slider Dock inside #agModelMenu
    const STRENGTH_STEPS = [
        { key: "auto", label: "Авто", desc: "Умный подбор под задачу" },
        { key: "eco", label: "Eco", desc: "Минимальный расход, мгновенно" },
        { key: "low", label: "Low", desc: "Лёгкое обдумывание" },
        { key: "medium", label: "Medium", desc: "Баланс скорости и глубины" },
        { key: "high", label: "High", desc: "Углублённый анализ" },
        { key: "extra_high", label: "Extra high", desc: "Сложная архитектура и код" },
        { key: "ultra", label: "Ultra", desc: "Максимальная глубина рассуждений" }
    ];
    const strengthDock = document.getElementById("agStrengthDock");
    const strengthSlider = document.getElementById("agStrengthSlider");
    const strengthTrackFill = document.getElementById("agStrengthTrackFill");
    const strengthDroplet = document.getElementById("agStrengthDroplet");
    const strengthTicks = document.getElementById("agStrengthTicks");
    const strengthLabel = document.getElementById("agStrengthLabel");
    const strengthDockBadge = document.getElementById("agStrengthDockBadge");
    const strengthDockDesc = document.getElementById("agStrengthDockDesc");

    let dropletPos = 0;
    let dropletTarget = 0;
    let dropletVel = 0;
    let dropletRaf = 0;
    let dropletInitialized = false;

    function renderDropletFrame() {
        const diff = dropletTarget - dropletPos;
        dropletVel = (dropletVel + diff * 0.24) * 0.6;
        dropletPos += dropletVel;

        const speed = Math.abs(dropletVel);
        const settled = Math.abs(diff) < 0.003 && speed < 0.003;
        if (settled) {
            dropletPos = dropletTarget;
            dropletVel = 0;
        }

        const ratio = Math.max(0, Math.min(1, dropletPos / (STRENGTH_STEPS.length - 1)));
        if (strengthTrackFill) strengthTrackFill.style.width = `${ratio * 100}%`;
        if (strengthDroplet) {
            const stretch = Math.min(0.72, speed * 2.1);
            const scaleX = 1 + stretch;
            const scaleY = 1 / Math.sqrt(1 + stretch * 0.85);
            const dir = dropletVel >= 0 ? 1 : -1;
            strengthDroplet.style.left = `calc(14px + (100% - 28px) * ${ratio})`;
            strengthDroplet.style.transform = `translate(-50%, -50%) scaleX(${scaleX.toFixed(3)}) scaleY(${scaleY.toFixed(3)})`;
            strengthDroplet.dataset.dir = speed > 0.012 ? (dir > 0 ? "right" : "left") : "rest";
            strengthDroplet.style.setProperty("--droplet-wake", Math.min(1, speed * 3.2).toFixed(3));
        }

        if (!settled) {
            dropletRaf = requestAnimationFrame(renderDropletFrame);
        } else {
            dropletRaf = 0;
        }
    }

    function applyStrength(strength) {
        const idx = Math.max(0, STRENGTH_STEPS.findIndex((s) => s.key === strength));
        const step = STRENGTH_STEPS[idx];
        composerState.thinkingStrength = step.key;
        persistState();

        const pct = (idx / (STRENGTH_STEPS.length - 1)) * 100;
        if (strengthSlider) strengthSlider.value = String(idx);
        dropletTarget = idx;
        if (!dropletInitialized) {
            dropletInitialized = true;
            dropletPos = idx;
            dropletVel = 0;
            renderDropletFrame();
        } else if (!dropletRaf) {
            dropletRaf = requestAnimationFrame(renderDropletFrame);
        }
        if (strengthDock) {
            strengthDock.dataset.strength = step.key;
            strengthDock.style.setProperty("--slider-pct", `${pct}%`);
        }
        if (strengthLabel) {
            strengthLabel.textContent = step.label;
            strengthLabel.dataset.strength = step.key;
        }
        if (strengthDockBadge) strengthDockBadge.textContent = step.label;
        if (strengthDockDesc) strengthDockDesc.textContent = step.desc;
        strengthTicks?.querySelectorAll("[data-ag-strength]").forEach((item) => {
            item.classList.toggle("active", item.dataset.agStrength === step.key);
        });
    }
    applyStrength(composerState.thinkingStrength);

    strengthDock?.addEventListener("click", (event) => event.stopPropagation());
    function enforceGuestComposerLimits() {
        const isGuest = window.formaUser?.isGuest === true;
        if (thinkingToggle) {
            thinkingToggle.disabled = isGuest;
            thinkingToggle.classList.toggle("is-guest-locked", isGuest);
            if (isGuest && composerState.showThinking) applyThinkingToggle(false);
        }
        if (strengthSlider) {
            strengthSlider.disabled = isGuest;
        }
        strengthTicks?.querySelectorAll("[data-ag-strength]").forEach((item) => {
            const lockedForGuest = isGuest && item.dataset.agStrength !== "eco";
            item.disabled = lockedForGuest;
            item.classList.toggle("is-guest-locked", lockedForGuest);
        });
        if (isGuest && composerState.thinkingStrength !== "eco") {
            applyStrength("eco");
        }
    }
    strengthSlider?.addEventListener("input", () => {
        if (window.formaUser?.isGuest) {
            applyStrength("eco");
            window.formaShowError?.("В гостевом режиме доступен только режим Eco. Войдите в аккаунт для глубокого анализа.");
            return;
        }
        const idx = Number(strengthSlider.value);
        const step = STRENGTH_STEPS[idx] || STRENGTH_STEPS[0];
        applyStrength(step.key);
    });
    strengthTicks?.querySelectorAll("[data-ag-strength]").forEach((item) => {
        item.addEventListener("click", (event) => {
            event.stopPropagation();
            if (window.formaUser?.isGuest && item.dataset.agStrength !== "eco") {
                window.formaShowError?.("В гостевом режиме доступен только режим Eco. Войдите в аккаунт для глубокого анализа.");
                window.dispatchEvent(new CustomEvent("forma:require-account"));
                return;
            }
            applyStrength(item.dataset.agStrength);
        });
    });

    // Visual Thinking Toggle
    const thinkingToggle = document.getElementById("agThinkingToggle");
    function applyThinkingToggle(enabled) {
        composerState.showThinking = window.formaUser?.isGuest ? false : Boolean(enabled);
        persistState();
        thinkingToggle?.setAttribute("aria-pressed", String(composerState.showThinking));
        thinkingToggle?.classList.toggle("active", composerState.showThinking);
    }
    applyThinkingToggle(composerState.showThinking);
    thinkingToggle?.addEventListener("click", () => {
        if (window.formaUser?.isGuest) {
            window.formaShowError?.("В гостевом режиме размышление отключено для экономии лимитов.");
            window.dispatchEvent(new CustomEvent("forma:require-account"));
            return;
        }
        applyThinkingToggle(!composerState.showThinking);
    });
    enforceGuestComposerLimits();
    window.addEventListener("forma:account-ready", enforceGuestComposerLimits);
    window.addEventListener("forma:profile-updated", enforceGuestComposerLimits);
    window.addEventListener("forma:account-logout", enforceGuestComposerLimits);

    // Model Selector (populated from /api/models + /api/health + Auto)
    const modelMenu = document.getElementById("agModelMenu");
    const modelList = document.getElementById("agModelList") || modelMenu;
    const modelLabel = document.getElementById("agModelLabel");
    const modelActiveIcon = document.getElementById("agModelActiveIcon");
    let availableModels = [];

    function selectModel(modelId, modelName, persistPref = false) {
        if (!modelId) return;
        composerState.model = modelId;
        persistState();
        if (modelLabel) modelLabel.textContent = shortModelLabel(modelName, modelId);
        if (modelActiveIcon) modelActiveIcon.innerHTML = modelIconSvg(modelId);
        modelList?.querySelectorAll(".ag-menu-item[data-model-id]").forEach((item) => {
            item.classList.toggle("active", item.dataset.modelId === modelId);
        });
        const settingsSelect = document.getElementById("settingsModelSelect");
        if (settingsSelect && [...settingsSelect.options].some((o) => o.value === modelId)) {
            settingsSelect.value = modelId;
            window.dispatchEvent(new CustomEvent("forma:settings-model-sync"));
        }
        if (persistPref && window.formaUser && !window.formaUser.isGuest) {
            window.formaUpdatePreferences?.({ model: modelId }).catch(() => {});
        }
    }

    function renderModelMenu(models) {
        if (!modelList) return;
        availableModels = models;
        modelList.innerHTML = "";
        const withAuto = [
            { id: "auto", name: "Авто", sub: "Умный выбор модели под задачу" },
            ...models.filter((m) => m.id !== "auto")
        ];
        withAuto.forEach((m, index) => {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "ag-menu-item" + (m.id === composerState.model ? " active" : "");
            btn.dataset.modelId = m.id;
            btn.style.setProperty("--ag-floor", String(index + 1));
            btn.innerHTML = `
                <span class="ag-menu-icon">${modelIconSvg(m.id)}</span>
                <span class="ag-menu-text"><strong>${shortModelLabel(m.name, m.id)}</strong><small>${m.sub || m.id}</small></span>
                <i class="fa-solid fa-check ag-menu-check"></i>
            `;
            btn.addEventListener("click", () => {
                selectModel(m.id, m.name, true);
                closeAllDropdowns();
            });
            modelList.appendChild(btn);
        });
        const active = withAuto.find((m) => m.id === composerState.model) || withAuto[0];
        if (active) selectModel(active.id, active.name, false);
    }

    async function loadComposerModels() {
        if (modelActiveIcon && !modelActiveIcon.innerHTML) {
            modelActiveIcon.innerHTML = modelIconSvg(composerState.model || "auto");
        }
        try {
            const healthRes = await fetch("/api/health");
            const health = await healthRes.json().catch(() => ({}));
            const defaultModel = health.model || "gemini-3.5-flash-lite";
            renderModelMenu([{ id: defaultModel, name: defaultModel }]);

            if (window.formaUser && !window.formaUser.isGuest) {
                const res = await fetch("/api/models");
                if (res.ok) {
                    const data = await res.json();
                    if (Array.isArray(data.models) && data.models.length) {
                        renderModelMenu(data.models);
                    }
                }
            }
        } catch {
            renderModelMenu([{ id: "gemini-3.5-flash-lite", name: "Gemini 3.5 Flash Lite" }]);
        }
    }

    window.addEventListener("forma:user-updated", () => {
        loadComposerModels();
    });
    window.addEventListener("forma:models-verified", (event) => {
        if (Array.isArray(event.detail?.models) && event.detail.models.length) {
            const prefModel = window.formaUser?.preferences?.model;
            if (prefModel && (prefModel === "auto" || event.detail.models.some((m) => m.id === prefModel))) {
                composerState.model = prefModel;
            }
            renderModelMenu(event.detail.models);
        }
    });
    window.addEventListener("forma:composer-model-sync", (event) => {
        const id = event.detail?.model;
        if (!id) return;
        const found = id === "auto" ? { id: "auto", name: "Авто" } : availableModels.find((m) => m.id === id);
        if (composerState.model !== id || modelLabel?.textContent !== shortModelLabel(found?.name || id, id)) {
            selectModel(id, found?.name || id, false);
        }
    });
    window.addEventListener("forma:routing", (event) => {
        const detail = event.detail || {};
        const btn = document.getElementById("agModelButton");
        if (btn && detail.model) {
            const raw = `Модель: ${detail.model} · Режим: ${detail.thinkingStrength || "medium"}${detail.reason ? ` (${detail.reason})` : ""}`;
            btn.title = typeof window.formaT === "function" ? window.formaT(raw) : raw;
        }
    });
    document.getElementById("settingsModelSelect")?.addEventListener("change", (event) => {
        const id = event.target.value;
        const found = availableModels.find((m) => m.id === id);
        if (id) selectModel(id, found?.name || id, false);
    });
    loadComposerModels();

    // Quick settings gear in topbar
    document.getElementById("agQuickSettings")?.addEventListener("click", () => {
        const settingsBtn = document.querySelector('[data-account-action="settings"]');
        if (settingsBtn) {
            settingsBtn.click();
        } else {
            window.dispatchEvent(new CustomEvent("forma:open-settings"));
        }
    });

    // Sidebar Tabs (Чаты / Файлы) + Live Search Filter
    const sidebarTabs = [...document.querySelectorAll(".sidebar-tab[data-sidebar-tab]")];
    const historyEl = document.getElementById("history");
    const filesEl = document.getElementById("sidebarFiles");
    const sidebarSearch = document.getElementById("sidebarSearchInput");
    const sidebarSearchClear = document.getElementById("sidebarSearchClear");
    let activeSidebarTab = "chats";

    function normalizeSearchText(str) {
        return String(str || "")
            .toLowerCase()
            .replace(/ё/g, "е")
            .replace(/[^\p{L}\p{N}\s]+/gu, " ")
            .replace(/\s+/g, " ")
            .trim();
    }

    function editDistance(a, b) {
        if (a === b) return 0;
        const m = a.length;
        const n = b.length;
        if (!m) return n;
        if (!n) return m;
        let prev = Array.from({ length: n + 1 }, (_, j) => j);
        for (let i = 1; i <= m; i++) {
            const curr = [i];
            for (let j = 1; j <= n; j++) {
                const cost = a[i - 1] === b[j - 1] ? 0 : 1;
                curr[j] = Math.min(curr[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost);
            }
            prev = curr;
        }
        return prev[n];
    }

    function isSubsequence(needle, haystack) {
        let i = 0;
        for (let j = 0; j < haystack.length && i < needle.length; j++) {
            if (haystack[j] === needle[i]) i++;
        }
        return i === needle.length;
    }

    function tokenMatchesText(token, normText, words) {
        if (!token) return true;
        if (normText.includes(token)) return true;
        if (token.length >= 2 && words.some((w) => isSubsequence(token, w))) return true;
        if (token.length >= 3 && isSubsequence(token, normText.replace(/\s+/g, ""))) return true;
        const maxDist = token.length >= 7 ? 2 : token.length >= 4 ? 1 : 0;
        if (maxDist > 0) {
            for (const w of words) {
                if (Math.abs(w.length - token.length) <= maxDist && editDistance(token, w) <= maxDist) {
                    return true;
                }
                if (w.length > token.length && w.startsWith(token.slice(0, 2))) {
                    const prefix = w.slice(0, token.length);
                    if (editDistance(token, prefix) <= maxDist) return true;
                }
            }
        }
        return false;
    }

    function fuzzyMatches(text, rawQuery) {
        const normQuery = normalizeSearchText(rawQuery);
        if (!normQuery) return true;
        const normText = normalizeSearchText(text);
        if (!normText) return false;
        if (normText.includes(normQuery)) return true;
        const tokens = normQuery.split(" ").filter(Boolean);
        const words = normText.split(" ").filter(Boolean);
        return tokens.every((token) => tokenMatchesText(token, normText, words));
    }

    const sidebarFileMetaMap = new WeakMap();
    const fileHeaders=new Map();

    function renderSidebarFiles() {
        if (!filesEl) return;
        const chats = window.formaGetChats ? window.formaGetChats() : [];
        const query = (sidebarSearch?.value || "").trim().toLowerCase();
        const items = [];
        chats.forEach((chat) => {
            (chat.messages || []).forEach((msg) => {
                (msg.attachments || []).forEach((att) => {
                    if (!att?.name) return;
                    if (query && !fuzzyMatches(`${att.name} ${chat.title || ""}`, query)) return;
                    items.push({ chatId: chat.id, chatTitle: chat.title || "Диалог", attachment: att });
                });
            });
        });

        filesEl.replaceChildren();
        if (!items.length) {
            const empty = document.createElement("p");
            empty.className = "history-empty";
            empty.textContent = query ? "Файлы по запросу не найдены." : "Прикреплённых файлов пока нет.";
            filesEl.appendChild(empty);
            return;
        }

        items.forEach(({ chatId, chatTitle, attachment }, idx) => {
            const row = document.createElement("button");
            row.type = "button";
            row.className = "sidebar-file-item";
            row.style.setProperty("--ag-floor", String(Math.min(idx + 1, 10)));
            const iconClass = attachment.kind === "image"
                ? "fa-regular fa-image"
                : attachment.kind === "pdf"
                    ? "fa-regular fa-file-pdf"
                    : "fa-solid fa-file-code";
            const imgSrc = attachment.kind === "image" ? (attachment.url || attachment.previewData || "") : "";
            const isSafeImg = /^\/uploads\/[a-f0-9-]{36}(?:\.(?:png|jpeg|jpg|webp|gif))?$/i.test(imgSrc) || /^(?:https?:\/\/|blob:|data:image\/)/i.test(imgSrc);
            row.innerHTML = isSafeImg
                ? `<img class="sidebar-file-thumb" alt="" loading="lazy"><span class="sidebar-file-meta"><strong></strong><small></small></span>`
                : `<i class="${iconClass}"></i><span class="sidebar-file-meta"><strong></strong><small></small></span>`;
            if (isSafeImg) row.querySelector(".sidebar-file-thumb").src = imgSrc;
            row.querySelector("strong").textContent = attachment.name;
            const meta=row.querySelector("small");
            const date=attachment.attachedAt;
            const bytes=attachment.size ?? attachment._sourceFile?.size ??
                (typeof attachment.text==="string"?new Blob([attachment.text]).size:undefined);
            function describe(size,time){
                const lang=window.formaGetLang?.()||"ru";
                const labels=[];
                if(time && Number.isFinite(+new Date(time)))labels.push(new Date(time).toLocaleDateString(lang,{day:"numeric",month:"short",year:"numeric"}));
                if(Number.isFinite(size))labels.push(new Intl.NumberFormat(lang,{style:"unit",unit:size>=1048576?"megabyte":size>=1024?"kilobyte":"byte",maximumFractionDigits:1}).format(size/(size>=1048576?1048576:size>=1024?1024:1)));
                meta.textContent=labels.join(" · ")||attachment.name.split(".").pop().toUpperCase();
            }
            describe(bytes,date);
            if(attachment.kind==="image" && (!bytes||!date) && /^\/uploads\/[a-f0-9-]{36}$/i.test(imgSrc)){
                const load=()=>{
                    if(!fileHeaders.has(imgSrc))fileHeaders.set(imgSrc,fetch(imgSrc,{method:"HEAD"}).then(r=>r.ok?r.headers:null).catch(()=>null));
                    fileHeaders.get(imgSrc).then(h=>{if(h)describe(bytes??(Number(h.get("Content-Length"))||undefined),date||h.get("Last-Modified"));});
                };
                const observer=new IntersectionObserver(([entry])=>{if(entry.isIntersecting){observer.disconnect();load();}});
                observer.observe(row);
            }
            sidebarFileMetaMap.set(row, { chatId, chatTitle, attachment });
            row.addEventListener("click", () => {
                if (window.formaOpenAttachment) window.formaOpenAttachment(attachment);
                document.body.classList.remove("mobile-nav-open");
            });
            filesEl.appendChild(row);
        });
    }

    function applySidebarFilter() {
        const raw = sidebarSearch?.value || "";
        const q = raw.trim();
        const kbdHint = document.getElementById("sidebarSearchKbd");
        if (sidebarSearchClear) sidebarSearchClear.hidden = raw.length === 0;
        if (kbdHint) kbdHint.hidden = raw.length > 0;
        if (activeSidebarTab === "chats" && historyEl) {
            const allChats = window.formaGetChats ? window.formaGetChats() : [];
            const chatMap = new Map(allChats.map((c) => [c.id, c]));
            const normQ = q.toLowerCase();
            historyEl.querySelectorAll(".chat-row").forEach((row) => {
                const chatId = row.querySelector("[data-action='open']")?.dataset.id || "";
                const chat = chatMap.get(chatId);
                const titleEl = row.querySelector(".chat-title");
                const title = titleEl?.textContent || row.textContent || "";
                row.querySelector(".chat-match-snippet")?.remove();
                delete row.dataset.matchMsgIdx;

                if (!q) {
                    row.style.display = "";
                    return;
                }

                const titleMatched = fuzzyMatches(title, q);
                let matchedMsgIdx = -1;
                let snippetText = "";
                if (chat && Array.isArray(chat.messages)) {
                    for (let i = 0; i < chat.messages.length; i++) {
                        const msgTxt = String(chat.messages[i]?.text || "");
                        const lower = msgTxt.toLowerCase();
                        const pos = lower.indexOf(normQ);
                        if (pos >= 0 || fuzzyMatches(msgTxt.slice(0, 600), q)) {
                            matchedMsgIdx = i;
                            const start = pos >= 0 ? Math.max(0, pos - 24) : 0;
                            snippetText = (start > 0 ? "…" : "") + msgTxt.slice(start, start + 64).replace(/\s+/g, " ").trim();
                            break;
                        }
                    }
                }

                if (titleMatched || matchedMsgIdx >= 0) {
                    row.style.display = "";
                    if (matchedMsgIdx >= 0) {
                        row.dataset.matchMsgIdx = String(matchedMsgIdx);
                        if (!titleMatched && snippetText) {
                            const snip = document.createElement("span");
                            snip.className = "chat-match-snippet";
                            snip.textContent = snippetText;
                            row.querySelector(".chat-item")?.appendChild(snip);
                        }
                    }
                } else {
                    row.style.display = "none";
                }
            });
        } else if (activeSidebarTab === "files") {
            renderSidebarFiles();
        }
    }

    sidebarSearchClear?.addEventListener("click", () => {
        if (!sidebarSearch) return;
        sidebarSearch.value = "";
        applySidebarFilter();
        sidebarSearch.focus();
    });

    const sidebarTabBar = document.querySelector(".sidebar-tabs");
    sidebarTabBar?.setAttribute("data-active-tab", activeSidebarTab);

    function switchSidebarTab(tabKey) {
        activeSidebarTab = tabKey || "chats";
        sidebarTabBar?.setAttribute("data-active-tab", activeSidebarTab);
        sidebarTabs.forEach((t) => t.classList.toggle("active", (t.dataset.sidebarTab || "chats") === activeSidebarTab));
        if (historyEl) historyEl.hidden = activeSidebarTab !== "chats";
        if (filesEl) filesEl.hidden = activeSidebarTab !== "files";
        if (activeSidebarTab === "files") renderSidebarFiles();
        else applySidebarFilter();
    }

    sidebarTabs.forEach((tab) => {
        tab.addEventListener("click", () => {
            switchSidebarTab(tab.dataset.sidebarTab || "chats");
        });
    });

    document.getElementById("newChat")?.addEventListener("click", () => {
        if (activeSidebarTab !== "chats") switchSidebarTab("chats");
    });

    sidebarSearch?.addEventListener("input", applySidebarFilter);
    window.addEventListener("forma:chats-updated", () => {
        if (activeSidebarTab === "files") renderSidebarFiles();
        else applySidebarFilter();
    });

    // Welcome Mode Chips with Android-style directional slide transitions
    const modePresets = {
        everyday: [
            { icon: "fa-utensils", cat: "Кухня", title: "Идея ужина из того, что есть", desc: "Напишите, какие продукты остались в холодильнике — подберу простой и вкусный рецепт на 20 минут без лишней суеты.", prompt: "У меня дома есть только базовые продукты (яйца, сыр, овощи, макароны). Предложи 3 простых и вкусных варианта ужина за 20 минут." },
            { icon: "fa-suitcase-rolling", cat: "Отдых", title: "План поездки или выходных", desc: "Помогу составить удобный маршрут на пару дней: что посмотреть, где перекусить и что обязательно взять с собой.", prompt: "Составь простой и насыщенный план на выходные в новом городе: что посмотреть утром, днём и вечером, плюс короткий чек-лист вещей." },
            { icon: "fa-heart-pulse", cat: "Привычки", title: "Лёгкий распорядок дня", desc: "Разберём, как высыпаться, успевать важные дела и находить время на отдых без жёстких рамок и выгорания.", prompt: "Помоги составить мягкий и реалистичный распорядок дня, чтобы больше успевать, меньше уставать и нормально высыпаться." }
        ],
        study: [
            { icon: "fa-comments", cat: "Просто", title: "Объяснить сложную тему просто", desc: "Переведу любой непонятный термин, закон или явление на обычный язык с понятными примерами из жизни.", prompt: "Объясни простыми словами, как работает инфляция и почему меняются цены — без сложных терминов, на бытовых примерах." },
            { icon: "fa-book-open", cat: "Конспект", title: "Сделать выжимку из текста", desc: "Вставьте длинную статью, лекцию или главу — выделю главное в виде короткого списка и ключевых мыслей.", prompt: "Я сейчас пришлю текст или конспект. Сделай из него короткую выжимку: 5 главных мыслей и простые выводы." },
            { icon: "fa-language", cat: "Языки", title: "Практика иностранного языка", desc: "Потренируем живые диалоги, разберём частые ошибки и подберём полезные фразы для общения или путешествий.", prompt: "Давай потренируем английский для повседневного общения: предложи 10 живых фраз для кафе и магазина и проверь мой небольшой диалог." }
        ],
        writing: [
            { icon: "fa-envelope", cat: "Письмо", title: "Написать вежливое сообщение", desc: "Помогу сформулировать просьбу, отказ, благодарность или деловое письмо так, чтобы звучало естественно и уважительно.", prompt: "Помоги написать вежливое и чёткое письмо: нужно перенести встречу на следующую неделю и предложить два удобных варианта времени." },
            { icon: "fa-spell-check", cat: "Редактура", title: "Проверить и улучшить текст", desc: "Уберу лишнюю воду, исправлю ошибки и сделаю текст более лёгким для чтения, сохранив ваш смысл и стиль.", prompt: "Проверь мой текст на ошибки, убери повторы и сделай его более понятным и живым, но сохрани смысл." },
            { icon: "fa-file-lines", cat: "Резюме", title: "Оформить резюме или о себе", desc: "Помогу красиво описать ваш опыт, сильные стороны и достижения для отклика на вакансию или личной страницы.", prompt: "Помоги составить понятное и сильное описание опыта для резюме: я расскажу, чем занимался, а ты оформишь это в аккуратные пункты." }
        ],
        work: [
            { icon: "fa-calendar-check", cat: "План", title: "Разбить задачу на шаги", desc: "Если дело кажется слишком большим и непонятным, разложим его на простые шаги, с которых легко начать уже сегодня.", prompt: "У меня есть большая задача, и я не знаю, с чего начать. Помоги разбить её на 5–7 простых и понятных шагов." },
            { icon: "fa-scale-balanced", cat: "Выбор", title: "Взвесить за и против", desc: "Разберём сложный выбор спокойно и по полочкам: сравним плюсы, минусы, риски и возможные последствия.", prompt: "Помоги принять решение: разложи два варианта в удобную таблицу с плюсами, минусами и скрытыми рисками." },
            { icon: "fa-handshake", cat: "Встреча", title: "Подготовиться к разговору", desc: "Составим план выступления, список важных вопросов и аргументы, чтобы вы чувствовали себя уверенно на созвоне или встрече.", prompt: "Помоги подготовиться к важному разговору или собеседованию: составь список ключевых вопросов и уверенных ответов." }
        ],
        search: [
            { icon: "fa-magnifying-glass", cat: "Факты", title: "Найти свежую информацию", desc: "Быстро соберу актуальные новости, факты, даты или ответы на вопросы с понятным кратким пересказом.", prompt: "Найди актуальную информацию по интересующей меня теме и кратко перескажи самое важное простыми словами." },
            { icon: "fa-bag-shopping", cat: "Покупки", title: "Сравнить товары или сервисы", desc: "Помогу выбрать технику, подписку или услугу: на что смотреть при покупке, какие есть аналоги и где можно сэкономить.", prompt: "Помоги сравнить два варианта перед покупкой: на какие характеристики обратить внимание и какой вариант выгоднее по цене и качеству." },
            { icon: "fa-circle-question", cat: "Разбор", title: "Проверить миф или слух", desc: "Разберёмся, где правда, а где преувеличение — приведу понятные аргументы и реальные факты.", prompt: "Проверь популярное утверждение из интернета: объясни простыми словами, что в нём правда, а что миф." }
        ],
        code: [
            { icon: "fa-bug", cat: "Помощь", title: "Найти и объяснить ошибку", desc: "Вставьте сообщение об ошибке или кусок кода — покажу, что именно пошло не так и как это исправить.", prompt: "Я пришлю текст ошибки или фрагмент кода. Объясни простыми словами, почему она возникла и как её быстро исправить." },
            { icon: "fa-laptop-code", cat: "Создание", title: "Написать простой скрипт или сайт", desc: "Соберём рабочий шаблон страницы, форму, калькулятор или небольшой скрипт для автоматизации рутины.", prompt: "Помоги написать простую и аккуратную веб-страницу или небольшой скрипт, который автоматизирует рутинную задачу." },
            { icon: "fa-shield-halved", cat: "Совет", title: "Улучшить и упростить решение", desc: "Посмотрю ваш код или настройку, подскажу, как сделать надёжнее, понятнее и без лишней сложности.", prompt: "Посмотри на моё решение и подскажи, как сделать его проще, надёжнее и понятнее." }
        ]
    };

    const modeHeaders = {
        everyday: {
            title: "На каждый день.<br><em>Рецепты и планы</em>",
            intro: "Быстрые идеи для ужина, маршруты на выходные и мягкий распорядок дня без лишней суеты"
        },
        study: {
            title: "Учёба и разбор.<br><em>Конспекты и темы</em>",
            intro: "Объясню сложные вещи простыми словами, соберу выжимку из текста и помогу с практикой"
        },
        writing: {
            title: "Тексты и письма.<br><em>Редактура и стиль</em>",
            intro: "Сформулирую вежливое сообщение, почищу текст от воды и помогу уверенно описать опыт"
        },
        work: {
            title: "Работа и планы.<br><em>Шаги и решения</em>",
            intro: "Разберём большую задачу на понятные этапы, взвесим варианты и подготовимся к разговору"
        },
        search: {
            title: "Поиск и выбор.<br><em>Факты и сравнения</em>",
            intro: "Соберу свежую информацию из сети, сравню товары и помогу отделить факты от мифов"
        },
        code: {
            title: "Инструмент для кода.<br><em>Скрипты и файлы</em>",
            intro: "Локальная студия для разработки, разбора ошибок, скриптов и работы с документами"
        }
    };

    const modeChips = [...document.querySelectorAll(".ag-chip[data-ag-mode]")];
    const heroTitleEl = document.getElementById("agHeroTitle") || document.querySelector(".welcome-copy h1");
    const heroIntroEl = document.getElementById("agHeroIntro") || document.querySelector(".welcome-copy .intro");
    const suggestionsViewport = document.getElementById("agSuggestionsViewport");
    const suggestionsContainer = document.getElementById("agSuggestions");
    let activeModeIndex = Math.max(0, modeChips.findIndex((c) => c.classList.contains("active")));
    let slideCleanupTimer = null;
    let heroSwapTimer = null;

    function updateHeroCopy(mode, animate = true) {
        const copy = modeHeaders[mode];
        if (!copy) return;
        clearTimeout(heroSwapTimer);
        if (!animate) {
            if (heroTitleEl) heroTitleEl.innerHTML = copy.title;
            if (heroIntroEl) heroIntroEl.textContent = copy.intro;
            return;
        }
        [heroTitleEl, heroIntroEl].forEach((el) => {
            if (!el) return;
            el.classList.remove("ag-hero-swap", "ag-hero-enter");
            el.classList.add("ag-hero-leaving");
        });
        heroSwapTimer = setTimeout(() => {
            if (heroTitleEl) heroTitleEl.innerHTML = copy.title;
            if (heroIntroEl) heroIntroEl.textContent = copy.intro;
            [heroTitleEl, heroIntroEl].forEach((el) => {
                if (!el) return;
                el.classList.remove("ag-hero-leaving", "ag-hero-enter");
                void el.offsetWidth;
                el.classList.add("ag-hero-enter");
            });
        }, 135);
    }

    function bindSuggestionCardTilt(btn) {
        if (!btn) return;
        btn.addEventListener("pointermove", (event) => {
            const rect = btn.getBoundingClientRect();
            const px = (event.clientX - rect.left) / Math.max(1, rect.width);
            const py = (event.clientY - rect.top) / Math.max(1, rect.height);
            btn.style.setProperty("--mx", `${(px * 100).toFixed(1)}%`);
            btn.style.setProperty("--my", `${(py * 100).toFixed(1)}%`);
            btn.style.setProperty("--tilt-y", `${((px - 0.5) * 4.4).toFixed(2)}deg`);
            btn.style.setProperty("--tilt-x", `${((0.5 - py) * 3.6).toFixed(2)}deg`);
        });
        btn.addEventListener("pointerleave", () => {
            btn.style.removeProperty("--tilt-x");
            btn.style.removeProperty("--tilt-y");
        });
    }

    suggestionsContainer?.querySelectorAll(".suggestion").forEach(bindSuggestionCardTilt);

    function buildSuggestionCards(cards) {
        if (!suggestionsContainer) return;
        suggestionsContainer.replaceChildren();
        cards.forEach((card) => {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "suggestion";
            btn.dataset.prompt = card.prompt;
            btn.innerHTML = `<span class="suggestion-heading"><i class="fa-solid ${card.icon}" aria-hidden="true"></i><span class="suggestion-category">${card.cat}</span><i class="fa-solid fa-arrow-right suggestion-arrow" aria-hidden="true"></i></span><span class="suggestion-title">${card.title}</span><span class="suggestion-description">${card.desc}</span>`;
            bindSuggestionCardTilt(btn);
            btn.addEventListener("click", () => {
                const inputEl = document.getElementById("messageInput");
                if (inputEl) {
                    const text = window.formaT ? window.formaT(card.prompt) : card.prompt;
                    inputEl.value = text;
                    inputEl.dispatchEvent(new Event("input"));
                    inputEl.focus();
                    inputEl.setSelectionRange?.(text.length, text.length);
                }
            });
            suggestionsContainer.appendChild(btn);
        });
    }

    window.addEventListener("forma:incognito-changed", (event) => {
        const tr = (s) => (typeof window.formaT === "function" ? window.formaT(s) : s);
        if (event.detail?.active) {
            clearTimeout(heroSwapTimer);
            if (heroTitleEl) heroTitleEl.innerHTML = `${tr("Приватный режим.")}<br><em>${tr("Диалог инкогнито")}</em>`;
            if (heroIntroEl) heroIntroEl.textContent = tr("Переписка не сохраняется в историю, не попадает в память и видна только в этой вкладке.");
        } else {
            const mode = modeChips[activeModeIndex]?.dataset?.agMode || "everyday";
            updateHeroCopy(mode, false);
        }
    });

    modeChips.forEach((chip, nextIndex) => {
        chip.addEventListener("click", () => {
            const cards = modePresets[chip.dataset.agMode];
            if (!cards || !suggestionsContainer) return;
            modeChips.forEach((c) => c.classList.remove("active"));
            chip.classList.add("active");
            window.dispatchEvent(new CustomEvent("forma:mode-changed", { detail: { mode: chip.dataset.agMode } }));
            if (nextIndex === activeModeIndex) return;

            updateHeroCopy(chip.dataset.agMode, true);

            const goingRight = nextIndex > activeModeIndex;
            activeModeIndex = nextIndex;
            clearTimeout(slideCleanupTimer);

            suggestionsViewport?.querySelectorAll(".ag-suggestions-leaving").forEach((el) => el.remove());

            if (suggestionsViewport) {
                const leaving = suggestionsContainer.cloneNode(true);
                leaving.removeAttribute("id");
                leaving.setAttribute("aria-hidden", "true");
                leaving.classList.remove("ag-slide-in-from-right", "ag-slide-in-from-left", "ag-slide-out-left", "ag-slide-out-right");
                leaving.classList.add("ag-suggestions-leaving", goingRight ? "ag-slide-out-left" : "ag-slide-out-right");
                suggestionsViewport.appendChild(leaving);
                leaving.addEventListener("animationend", () => leaving.remove(), { once: true });
                slideCleanupTimer = setTimeout(() => leaving.remove(), 380);
            }

            buildSuggestionCards(cards);
            suggestionsContainer.classList.remove(
                "ag-slide-out-left",
                "ag-slide-out-right",
                "ag-slide-in-from-right",
                "ag-slide-in-from-left"
            );
            void suggestionsContainer.offsetWidth;
            suggestionsContainer.classList.add(goingRight ? "ag-slide-in-from-right" : "ag-slide-in-from-left");
        });
    });

    // Custom Right-Click Context Menu for Chats & Files
    const ctxMenu = document.createElement("div");
    ctxMenu.id = "agContextMenu";
    ctxMenu.className = "ag-context-menu";
    ctxMenu.setAttribute("role", "menu");
    ctxMenu.hidden = true;
    document.body.appendChild(ctxMenu);

    function closeContextMenu() {
        ctxMenu.hidden = true;
        ctxMenu.replaceChildren();
    }

    function openContextMenu(x, y, title, items) {
        ctxMenu.replaceChildren();
        if (title) {
            const head = document.createElement("div");
            head.className = "ag-context-head";
            head.textContent = title;
            ctxMenu.appendChild(head);
        }
        items.forEach((item) => {
            if (item.divider) {
                const div = document.createElement("div");
                div.className = "ag-context-divider";
                ctxMenu.appendChild(div);
                return;
            }
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = `ag-context-item${item.danger ? " is-danger" : ""}`;
            btn.setAttribute("role", "menuitem");
            btn.innerHTML = `<i class="${item.icon}" aria-hidden="true"></i><span></span>`;
            const localizedLabel = typeof window.formaT === "function" ? window.formaT(item.label) : item.label;
            btn.querySelector("span").textContent = localizedLabel;
            btn.addEventListener("click", (ev) => {
                ev.stopPropagation();
                closeContextMenu();
                item.onClick?.();
            });
            ctxMenu.appendChild(btn);
        });

        ctxMenu.hidden = false;
        ctxMenu.style.left = "0px";
        ctxMenu.style.top = "0px";
        const rect = ctxMenu.getBoundingClientRect();
        const pad = 10;
        const left = Math.min(x, window.innerWidth - rect.width - pad);
        const top = Math.min(y, window.innerHeight - rect.height - pad);
        ctxMenu.style.left = `${Math.max(pad, left)}px`;
        ctxMenu.style.top = `${Math.max(pad, top)}px`;
    }

    function triggerDownloadAttachment(attachment) {
        const href = attachment.url || attachment.previewData || "";
        if (href) {
            const a = document.createElement("a");
            a.href = href;
            a.download = attachment.name || "file";
            document.body.appendChild(a);
            a.click();
            a.remove();
            return;
        }
        if (typeof attachment.text === "string") {
            const blob = new Blob([attachment.text], { type: "text/plain;charset=utf-8" });
            const url = URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = attachment.name || "file.txt";
            document.body.appendChild(a);
            a.click();
            a.remove();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
        }
    }

    function openContextForElement(target, x, y) {
        const tr = typeof window.formaT === "function" ? window.formaT : (s) => s;
        const chatRow = target.closest?.(".chat-row");
        if (chatRow) {
            const title = chatRow.querySelector(".chat-title")?.textContent?.trim() || tr("Диалог");
            const pinBtn = chatRow.querySelector('.chat-action[data-action="pin"]');
            const isPinned = Boolean(pinBtn?.querySelector(".fa-thumbtack-slash"));
            openContextMenu(x, y, title, [
                { icon: "fa-regular fa-message", label: "Открыть диалог", onClick: () => chatRow.querySelector('[data-action="open"]')?.click() },
                { icon: isPinned ? "fa-solid fa-thumbtack-slash" : "fa-solid fa-thumbtack", label: isPinned ? "Открепить" : "Закрепить", onClick: () => pinBtn?.click() },
                { icon: "fa-solid fa-pen", label: "Переименовать", onClick: () => chatRow.querySelector('.chat-action[data-action="rename"]')?.click() },
                { divider: true },
                { icon: "fa-regular fa-trash-can", label: "Удалить", danger: true, onClick: () => chatRow.querySelector('.chat-action[data-action="delete"]')?.click() }
            ]);
            return true;
        }

        const fileItem = target.closest?.(".sidebar-file-item");
        if (fileItem) {
            const meta = sidebarFileMetaMap.get(fileItem);
            if (!meta?.attachment) return false;
            const { chatId, attachment } = meta;
            const actions = [
                { icon: "fa-solid fa-expand", label: "Открыть файл", onClick: () => window.formaOpenAttachment?.(attachment) },
                { icon: "fa-regular fa-comments", label: "Перейти к диалогу", onClick: () => { window.formaOpenChat?.(chatId, false); document.body.classList.remove("mobile-nav-open"); } }
            ];
            if (attachment.url || attachment.previewData || typeof attachment.text === "string") {
                actions.push({ icon: "fa-solid fa-download", label: "Скачать", onClick: () => triggerDownloadAttachment(attachment) });
            }
            actions.push({ divider: true });
            actions.push({ icon: "fa-regular fa-copy", label: "Копировать имя", onClick: () => navigator.clipboard?.writeText(attachment.name || "").catch(() => {}) });
            openContextMenu(x, y, attachment.name || "Файл", actions);
            return true;
        }
        return false;
    }

    document.addEventListener("contextmenu", (event) => {
        if (openContextForElement(event.target, event.clientX, event.clientY)) {
            event.preventDefault();
            return;
        }
        closeContextMenu();
    });

    // Long-press support for mobile & tablets on chats and files
    let longPressTimer = 0;
    let longPressStart = null;
    let suppressNextClickUntil = 0;

    function clearLongPress() {
        if (longPressTimer) {
            clearTimeout(longPressTimer);
            longPressTimer = 0;
        }
        longPressStart = null;
    }

    document.addEventListener("touchstart", (event) => {
        clearLongPress();
        if (event.touches.length !== 1) return;
        const target = event.target.closest?.(".chat-row, .sidebar-file-item");
        if (!target) return;
        const touch = event.touches[0];
        longPressStart = { x: touch.clientX, y: touch.clientY, target };
        longPressTimer = setTimeout(() => {
            if (!longPressStart) return;
            const opened = openContextForElement(longPressStart.target, longPressStart.x, longPressStart.y);
            if (opened) {
                suppressNextClickUntil = Date.now() + 650;
                navigator.vibrate?.(12);
            }
            clearLongPress();
        }, 480);
    }, { passive: true });

    document.addEventListener("touchmove", (event) => {
        if (!longPressStart || event.touches.length !== 1) {
            clearLongPress();
            return;
        }
        const touch = event.touches[0];
        if (Math.hypot(touch.clientX - longPressStart.x, touch.clientY - longPressStart.y) > 10) {
            clearLongPress();
        }
    }, { passive: true });

    document.addEventListener("touchend", clearLongPress, { passive: true });
    document.addEventListener("touchcancel", clearLongPress, { passive: true });

    document.addEventListener("click", (event) => {
        if (Date.now() < suppressNextClickUntil) {
            event.preventDefault();
            event.stopPropagation();
            return;
        }
        if (!ctxMenu.hidden && !ctxMenu.contains(event.target)) closeContextMenu();
    }, true);
    document.addEventListener("keydown", (event) => {
        if (event.key === "Escape" && !ctxMenu.hidden) closeContextMenu();
    });
    window.addEventListener("blur", closeContextMenu);
    window.addEventListener("scroll", closeContextMenu, true);

    // API Usage Limits Popover (Minute / Daily quotas matching reference UI)
    const usageWrap = document.getElementById("agUsageWrap");
    const usageBtn = document.getElementById("agUsageBtn");
    const usagePopover = document.getElementById("agUsagePopover");
    const usageBtnRing = document.getElementById("agUsageBtnRing");
    const usageKeysPill = document.getElementById("agUsageKeysPill");
    const usageDailyPct = document.getElementById("agUsageDailyPct");
    const usageDailyReset = document.getElementById("agUsageDailyReset");
    const usageDailyRing = document.getElementById("agUsageDailyRing");
    const usageMinutePct = document.getElementById("agUsageMinutePct");
    const usageMinuteReset = document.getElementById("agUsageMinuteReset");
    const usageMinuteRing = document.getElementById("agUsageMinuteRing");
    let usageSnapshot = null;
    let usageTimer = 0;

    function formatResetCountdown(secTotal, lang = "ru") {
        const s = Math.max(0, Math.round(Number(secTotal) || 0));
        const units = lang === "en"
            ? { d: "d", h: "h", m: "m", s: "s" }
            : lang === "uk"
                ? { d: "д", h: "г", m: "хв", s: "с" }
                : { d: "д", h: "ч", m: "м", s: "с" };
        if (s >= 86400) {
            const d = Math.floor(s / 86400);
            const h = Math.floor((s % 86400) / 3600);
            return `${d}${units.d} ${h}${units.h}`;
        }
        if (s >= 3600) {
            const h = Math.floor(s / 3600);
            const m = Math.floor((s % 3600) / 60);
            return `${h}${units.h} ${m}${units.m}`;
        }
        if (s >= 60) {
            const m = Math.floor(s / 60);
            const sec = s % 60;
            return `${m}${units.m} ${sec}${units.s}`;
        }
        return `${s}${units.s}`;
    }

    function applyRingProgress(circleEl, pct, circumference) {
        if (!circleEl) return;
        const clamped = Math.max(0, Math.min(100, Number(pct) || 0));
        const offset = circumference * (1 - clamped / 100);
        circleEl.style.strokeDasharray = String(circumference);
        circleEl.style.strokeDashoffset = String(offset.toFixed(2));
        circleEl.classList.toggle("is-warn", clamped <= 35 && clamped > 15);
        circleEl.classList.toggle("is-low", clamped <= 15);
    }

    function renderUsageSnapshot(data) {
        if (!data) return;
        const elapsedSec = Math.max(0, Math.floor((Date.now() - (data.updatedAt || Date.now())) / 1000));
        const minPct = data.minute?.remainingPct ?? 100;
        const dayPct = data.daily?.remainingPct ?? 100;
        const minReset = Math.max(0, (data.minute?.resetInSec ?? 60) - elapsedSec);
        const dayReset = Math.max(0, (data.daily?.resetInSec ?? 86400) - elapsedSec);

        const lang = typeof window.formaGetLang === "function" ? window.formaGetLang() : (document.documentElement.lang || "ru");
        const isEn = lang === "en";
        const isUk = lang === "uk";
        const leftWord = isEn ? "left" : isUk ? "залишилось" : "осталось";
        const resetPrefix = isEn ? "Resets in " : isUk ? "Скидання через " : "Сброс через ";

        const btnTextEl = document.getElementById("agUsageBtnText");
        const capEl = document.getElementById("agUsageCap");
        const dailyLabelEl = document.getElementById("agUsageDailyLabel");
        const minuteLabelEl = document.getElementById("agUsageMinuteLabel");
        if (btnTextEl) btnTextEl.textContent = isEn ? "Limits" : isUk ? "Ліміти" : "Лимиты";
        if (capEl) capEl.textContent = isEn ? "Usage · Beta" : isUk ? "Використання · Бета" : "Использование · Бета";
        if (dailyLabelEl) dailyLabelEl.textContent = isEn ? "Daily limit" : isUk ? "Денний ліміт" : "Дневной лимит";
        if (minuteLabelEl) minuteLabelEl.textContent = isEn ? "Minute limit" : isUk ? "Хвилинний ліміт" : "Минутный лимит";

        if (usageKeysPill) {
            const n = Number(data.keyCount || 1);
            usageKeysPill.textContent = isEn
                ? `${n} ${n === 1 ? "key" : "keys"}`
                : isUk
                    ? `${n} ${n === 1 ? "ключ" : n < 5 ? "ключі" : "ключів"}`
                    : `${n} ${n === 1 ? "ключ" : n < 5 ? "ключа" : "ключей"}`;
        }
        if (usageDailyPct) usageDailyPct.textContent = `${dayPct}% ${leftWord}`;
        if (usageMinutePct) usageMinutePct.textContent = `${minPct}% ${leftWord}`;
        if (usageDailyReset) usageDailyReset.textContent = `${resetPrefix}${formatResetCountdown(dayReset, lang)}`;
        if (usageMinuteReset) usageMinuteReset.textContent = `${resetPrefix}${formatResetCountdown(minReset, lang)}`;

        applyRingProgress(usageDailyRing, dayPct, 56.55);
        applyRingProgress(usageMinuteRing, minPct, 56.55);
        applyRingProgress(usageBtnRing, Math.min(minPct, dayPct), 43.98);
    }

    async function refreshUsageLimits() {
        try {
            const res = await fetch("/api/limits");
            if (!res.ok) return;
            const json = await res.json();
            usageSnapshot = { ...json, updatedAt: Date.now() };
            renderUsageSnapshot(usageSnapshot);
        } catch {}
    }

    function setUsagePopoverOpen(open) {
        if (!usagePopover || !usageBtn) return;
        usagePopover.hidden = !open;
        usageBtn.setAttribute("aria-expanded", String(open));
        if (usageTimer) {
            clearInterval(usageTimer);
            usageTimer = 0;
        }
        if (open) {
            refreshUsageLimits();
            usageTimer = setInterval(() => {
                if (usageSnapshot) renderUsageSnapshot(usageSnapshot);
            }, 1000);
        }
    }

    usageBtn?.addEventListener("click", (event) => {
        event.stopPropagation();
        setUsagePopoverOpen(Boolean(usagePopover?.hidden));
    });

    document.addEventListener("click", (event) => {
        if (usagePopover && !usagePopover.hidden && usageWrap && !usageWrap.contains(event.target)) {
            setUsagePopoverOpen(false);
        }
    });

    document.addEventListener("keydown", (event) => {
        if (event.key === "Escape" && usagePopover && !usagePopover.hidden) {
            setUsagePopoverOpen(false);
        }
    });

    window.addEventListener("forma:usage-updated", refreshUsageLimits);
    window.addEventListener("forma:language-changed", () => { if (usageSnapshot) renderUsageSnapshot(usageSnapshot); });
    window.addEventListener("forma:lang-changed", () => { if (usageSnapshot) renderUsageSnapshot(usageSnapshot); });

    // Initial background sync for the mini top-right ring
    refreshUsageLimits();
})();
