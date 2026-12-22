/* Workspace productivity tools: Ctrl+K search, Projects/Folders, Slash / commands, Compare toggle, Share & Export */
(() => {
    const BUILTIN_SLASH_COMMANDS = [
        { slash: "review", title: "Код-ревью", prompt: "Проведи тщательное ревью этого кода: найди баги, узкие места и предложи улучшения:\n\n" },
        { slash: "fix", title: "Исправить ошибки", prompt: "Найди причину ошибки и выдай рабочий исправленный вариант:\n\n" },
        { slash: "tldr", title: "Краткая выжимка", prompt: "Сожми этот текст до 3–5 главных тезисов без воды:\n\n" },
        { slash: "table", title: "Сравнительная таблица", prompt: "Сравни ключевые параметры в виде аккуратной Markdown-таблицы:\n\n" },
        { slash: "diagram", title: "Блок-схема (Mermaid)", prompt: "Построй наглядную mermaid-диаграмму процесса или архитектуры для:\n\n" },
        { slash: "chart", title: "График (Chart SVG)", prompt: "Визуализируй следующие данные в виде графика (блок chart JSON):\n\n" },
        { slash: "translate", title: "Перевод (RU ↔ EN)", prompt: "Сделай точный естественный перевод текста с сохранением смысла и стиля:\n\n" }
    ];

    let activeProjectFilter = "";
    window.formaGetProjectFilter = () => activeProjectFilter;

    // 1. Compare Mode Toggle
    const compareToggle = document.getElementById("agCompareToggle");
    compareToggle?.addEventListener("click", () => {
        if (window.formaUser?.isGuest) {
            window.formaShowToast?.("Сравнение двух моделей доступно после входа в аккаунт.");
            window.dispatchEvent(new CustomEvent("forma:require-account"));
            return;
        }
        const next = !compareToggle.classList.contains("active");
        compareToggle.classList.toggle("active", next);
        compareToggle.setAttribute("aria-pressed", String(next));
    });

    // 2. Projects / Folders Strip & Modal
    const projectPills = document.getElementById("agProjectPills");
    const manageProjectsBtn = document.getElementById("agManageProjectsBtn");
    const projectsDialog = document.getElementById("projectsDialog");
    const projectsDialogClose = document.getElementById("projectsDialogClose");
    const saveProjectBtn = document.getElementById("agSaveProjectBtn");
    const projectsListEl = document.getElementById("agProjectsList");
    const saveSlashBtn = document.getElementById("agSaveSlashBtn");
    const savedPromptsListEl = document.getElementById("agSavedPromptsList");

    async function saveUserPreferencesPatch(patch) {
        const resp = await fetch("/api/auth/profile", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ preferences: patch })
        });
        const data = await resp.json().catch(() => ({}));
        if (!resp.ok) throw new Error(data.error || "Не удалось сохранить настройки.");
        if (data.user && window.formaUser) {
            window.formaUser.preferences = data.user.preferences || { ...window.formaUser.preferences, ...patch };
        }
        renderProjectStrip();
        renderProjectsAndPromptsModal();
        window.formaRenderHistory?.();
    }

    function renderProjectStrip() {
        if (!projectPills) return;
        const projects = window.formaUser?.preferences?.projects || [];
        projectPills.replaceChildren();
        const strip = document.getElementById("agProjectStrip");
        if (strip) strip.hidden = Boolean(window.formaUser?.isGuest);

        const allBtn = document.createElement("button");
        allBtn.type = "button";
        allBtn.className = "ag-project-pill" + (activeProjectFilter === "" ? " is-active" : "");
        allBtn.textContent = "Все";
        allBtn.addEventListener("click", () => {
            activeProjectFilter = "";
            renderProjectStrip();
            window.formaRenderHistory?.();
        });
        projectPills.appendChild(allBtn);

        for (const proj of projects) {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "ag-project-pill" + (activeProjectFilter === proj.id ? " is-active" : "");
            btn.textContent = proj.name;
            btn.title = proj.systemPrompt ? `Инструкция: ${proj.systemPrompt.slice(0, 80)}` : proj.name;
            btn.addEventListener("click", () => {
                activeProjectFilter = activeProjectFilter === proj.id ? "" : proj.id;
                renderProjectStrip();
                window.formaRenderHistory?.();
            });
            projectPills.appendChild(btn);
        }
    }

    function renderProjectsAndPromptsModal() {
        const prefs = window.formaUser?.preferences || {};
        const projects = Array.isArray(prefs.projects) ? prefs.projects : [];
        const savedPrompts = Array.isArray(prefs.savedPrompts) ? prefs.savedPrompts : [];

        if (projectsListEl) {
            projectsListEl.replaceChildren();
            projects.forEach((p) => {
                const row = document.createElement("div");
                row.className = "ag-pm-item";
                const info = document.createElement("div");
                info.className = "ag-pm-item-info";
                const strong = document.createElement("strong");
                strong.textContent = p.name;
                const sub = document.createElement("small");
                sub.textContent = p.systemPrompt || "Без системной инструкции";
                info.append(strong, sub);
                const del = document.createElement("button");
                del.type = "button";
                del.className = "ag-pm-del";
                del.innerHTML = '<i class="fa-solid fa-trash"></i>';
                del.addEventListener("click", async () => {
                    const next = projects.filter((x) => x.id !== p.id);
                    if (activeProjectFilter === p.id) activeProjectFilter = "";
                    await saveUserPreferencesPatch({ projects: next });
                });
                row.append(info, del);
                projectsListEl.appendChild(row);
            });
        }

        if (savedPromptsListEl) {
            savedPromptsListEl.replaceChildren();
            savedPrompts.forEach((sp) => {
                const row = document.createElement("div");
                row.className = "ag-pm-item";
                const info = document.createElement("div");
                info.className = "ag-pm-item-info";
                const strong = document.createElement("strong");
                strong.textContent = `/${sp.slash} · ${sp.title}`;
                const sub = document.createElement("small");
                sub.textContent = sp.prompt.slice(0, 90);
                info.append(strong, sub);
                const del = document.createElement("button");
                del.type = "button";
                del.className = "ag-pm-del";
                del.innerHTML = '<i class="fa-solid fa-trash"></i>';
                del.addEventListener("click", async () => {
                    const next = savedPrompts.filter((x) => x.id !== sp.id);
                    await saveUserPreferencesPatch({ savedPrompts: next });
                });
                row.append(info, del);
                savedPromptsListEl.appendChild(row);
            });
        }
    }

    manageProjectsBtn?.addEventListener("click", () => {
        if (window.formaUser?.isGuest) {
            window.formaShowToast?.("Проекты и шаблоны доступны после входа в аккаунт.");
            window.dispatchEvent(new CustomEvent("forma:require-account"));
            return;
        }
        renderProjectsAndPromptsModal();
        if (projectsDialog && !projectsDialog.open) projectsDialog.showModal();
    });
    projectsDialogClose?.addEventListener("click", () => projectsDialog?.close());
    projectsDialog?.addEventListener("click", (e) => { if (e.target === projectsDialog) projectsDialog.close(); });

    saveProjectBtn?.addEventListener("click", async () => {
        const nameInput = document.getElementById("agNewProjectName");
        const promptInput = document.getElementById("agNewProjectPrompt");
        const name = (nameInput?.value || "").trim().slice(0, 48);
        const systemPrompt = (promptInput?.value || "").trim().slice(0, 2000);
        if (!name) return;
        const current = window.formaUser?.preferences?.projects || [];
        const id = (crypto.randomUUID?.() || `proj-${Date.now()}`).slice(0, 36);
        try {
            await saveUserPreferencesPatch({ projects: [...current, { id, name, systemPrompt }].slice(0, 20) });
            if (nameInput) nameInput.value = "";
            if (promptInput) promptInput.value = "";
            window.formaShowToast?.(`Проект «${name}» создан.`);
        } catch (err) {
            window.formaShowToast?.(err?.message || "Ошибка сохранения проекта.");
        }
    });

    saveSlashBtn?.addEventListener("click", async () => {
        const cmdEl = document.getElementById("agNewSlashCmd");
        const titleEl = document.getElementById("agNewSlashTitle");
        const promptEl = document.getElementById("agNewSlashPrompt");
        const slash = (cmdEl?.value || "").replace(/^\/+/, "").replace(/[^a-zA-Z0-9а-яА-ЯёЁ_-]/g, "").toLowerCase().slice(0, 24);
        const title = (titleEl?.value || "").trim().slice(0, 60) || slash;
        const prompt = (promptEl?.value || "").trim().slice(0, 2000);
        if (!slash || !prompt) {
            window.formaShowToast?.("Укажите команду и текст шаблона.");
            return;
        }
        const current = window.formaUser?.preferences?.savedPrompts || [];
        const id = (crypto.randomUUID?.() || `sp-${Date.now()}`).slice(0, 36);
        try {
            await saveUserPreferencesPatch({ savedPrompts: [...current, { id, slash, title, prompt }].slice(0, 40) });
            if (cmdEl) cmdEl.value = "";
            if (titleEl) titleEl.value = "";
            if (promptEl) promptEl.value = "";
            window.formaShowToast?.(`Команда /${slash} сохранена.`);
        } catch (err) {
            window.formaShowToast?.(err?.message || "Ошибка сохранения шаблона.");
        }
    });

    // 3. Ctrl+K Global Chat Search Modal
    const searchBtn = document.getElementById("agOpenGlobalSearch");
    const searchDialog = document.getElementById("searchChatsDialog");
    const searchInput = document.getElementById("searchChatsInput");
    const searchResults = document.getElementById("searchChatsResults");

    function renderGlobalSearchResults(query) {
        if (!searchResults) return;
        const q = String(query || "").trim().toLowerCase();
        const allChats = typeof window.formaGetChats === "function" ? window.formaGetChats() : [];
        searchResults.replaceChildren();

        const hits = [];
        for (const chat of allChats) {
            const titleMatch = (chat.title || "").toLowerCase().includes(q);
            const msgs = Array.isArray(chat.messages) ? chat.messages : [];
            let matchedMsgIdx = -1;
            let snippet = "";
            for (let i = 0; i < msgs.length; i++) {
                const txt = String(msgs[i]?.text || "");
                const pos = q ? txt.toLowerCase().indexOf(q) : 0;
                if (pos >= 0 && (q || i === msgs.length - 1)) {
                    matchedMsgIdx = i;
                    const start = Math.max(0, pos - 38);
                    snippet = (start > 0 ? "…" : "") + txt.slice(start, pos + 96).replace(/\s+/g, " ") + (pos + 96 < txt.length ? "…" : "");
                    break;
                }
            }
            if (!q || titleMatch || matchedMsgIdx >= 0) {
                hits.push({
                    chatId: chat.id,
                    title: chat.title || "Без названия",
                    matchedMsgIdx,
                    snippet: snippet || (msgs.at(-1)?.text || "Пустой диалог").slice(0, 90),
                    updatedAt: chat.updatedAt || 0
                });
            }
        }
        hits.sort((a, b) => b.updatedAt - a.updatedAt);

        if (!hits.length) {
            const empty = document.createElement("div");
            empty.className = "ag-cmdk-empty";
            empty.textContent = "Ничего не найдено";
            searchResults.appendChild(empty);
            return;
        }

        hits.slice(0, 24).forEach((hit) => {
            const item = document.createElement("button");
            item.type = "button";
            item.className = "ag-cmdk-item";
            const t = document.createElement("strong");
            t.textContent = hit.title;
            const s = document.createElement("small");
            s.textContent = hit.snippet;
            item.append(t, s);
            item.addEventListener("click", () => {
                searchDialog?.close();
                window.formaOpenChat?.(hit.chatId, false);
                if (hit.matchedMsgIdx >= 0) {
                    requestAnimationFrame(() => {
                        const targetEl = document.querySelector(`#messages .message[data-chat-id="${hit.chatId}"][data-message-index="${hit.matchedMsgIdx}"]`);
                        if (targetEl) {
                            targetEl.scrollIntoView({ behavior: "smooth", block: "center" });
                            targetEl.classList.add("is-search-hit");
                            setTimeout(() => targetEl.classList.remove("is-search-hit"), 1800);
                        }
                    });
                }
            });
            searchResults.appendChild(item);
        });
    }

    function openGlobalSearch() {
        if (!searchDialog) return;
        renderGlobalSearchResults(searchInput?.value || "");
        if (!searchDialog.open) searchDialog.showModal();
        searchInput?.focus();
        searchInput?.select();
    }

    searchBtn?.addEventListener("click", openGlobalSearch);
    searchInput?.addEventListener("input", () => renderGlobalSearchResults(searchInput.value));
    searchDialog?.addEventListener("click", (e) => { if (e.target === searchDialog) searchDialog.close(); });
    document.addEventListener("keydown", (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
            e.preventDefault();
            openGlobalSearch();
        }
    });

    // 4. Slash `/` Commands Autocomplete Menu
    const messageInput = document.getElementById("messageInput");
    const slashMenu = document.getElementById("slashCommandMenu");
    let slashActiveIdx = 0;
    let slashFiltered = [];

    function getAllSlashCommands() {
        const custom = window.formaUser?.preferences?.savedPrompts || [];
        return [...custom, ...BUILTIN_SLASH_COMMANDS];
    }

    function closeSlashMenu() {
        if (slashMenu) slashMenu.hidden = true;
        slashFiltered = [];
    }

    function applySlashCommand(cmd) {
        if (!messageInput || !cmd) return;
        messageInput.value = cmd.prompt;
        closeSlashMenu();
        messageInput.dispatchEvent(new Event("input"));
        messageInput.focus();
        messageInput.setSelectionRange?.(cmd.prompt.length, cmd.prompt.length);
    }

    function renderSlashMenu(prefix) {
        if (!slashMenu) return;
        const q = prefix.toLowerCase();
        slashFiltered = getAllSlashCommands().filter((c) =>
            c.slash.toLowerCase().startsWith(q) || c.title.toLowerCase().includes(q)
        ).slice(0, 8);
        if (!slashFiltered.length) {
            closeSlashMenu();
            return;
        }
        slashActiveIdx = Math.min(slashActiveIdx, slashFiltered.length - 1);
        slashMenu.replaceChildren();
        slashFiltered.forEach((cmd, idx) => {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "slash-item" + (idx === slashActiveIdx ? " is-active" : "");
            btn.setAttribute("role", "option");
            const codeEl = document.createElement("code");
            codeEl.textContent = `/${cmd.slash}`;
            const titleEl = document.createElement("span");
            titleEl.textContent = cmd.title;
            btn.append(codeEl, titleEl);
            btn.addEventListener("mousedown", (e) => {
                e.preventDefault();
                applySlashCommand(cmd);
            });
            slashMenu.appendChild(btn);
        });
        slashMenu.hidden = false;
    }

    messageInput?.addEventListener("input", () => {
        const val = messageInput.value;
        const m = val.match(/^\/([a-zA-Z0-9а-яА-ЯёЁ_-]{0,24})$/);
        if (m) {
            renderSlashMenu(m[1]);
        } else {
            closeSlashMenu();
        }
    });

    messageInput?.addEventListener("keydown", (e) => {
        if (!slashMenu || slashMenu.hidden || !slashFiltered.length) return;
        if (e.key === "ArrowDown") {
            e.preventDefault();
            slashActiveIdx = (slashActiveIdx + 1) % slashFiltered.length;
            renderSlashMenu(messageInput.value.slice(1));
        } else if (e.key === "ArrowUp") {
            e.preventDefault();
            slashActiveIdx = (slashActiveIdx - 1 + slashFiltered.length) % slashFiltered.length;
            renderSlashMenu(messageInput.value.slice(1));
        } else if (e.key === "Tab" || (e.key === "Enter" && !e.shiftKey)) {
            e.preventDefault();
            e.stopPropagation();
            applySlashCommand(slashFiltered[slashActiveIdx]);
        } else if (e.key === "Escape") {
            closeSlashMenu();
        }
    }, true);

    document.addEventListener("click", (e) => {
        if (slashMenu && !slashMenu.hidden && !e.target.closest("#composer")) closeSlashMenu();
    });

    // 5. Public Chat Sharing & Export (.md / Print PDF)
    const shareBtn = document.getElementById("agShareChatBtn");
    const exportBtn = document.getElementById("agExportChatBtn");
    const exportMenu = document.getElementById("agExportMenu");
    const exportMdBtn = document.getElementById("agExportMdOption");
    const exportPdfBtn = document.getElementById("agExportPdfOption");

    function syncTopExportVisibility() {
        const wrap = document.getElementById("agChatExportWrap");
        const chat = typeof window.formaGetActiveChat === "function" ? window.formaGetActiveChat() : null;
        if (wrap) wrap.hidden = !(chat && Array.isArray(chat.messages) && chat.messages.length > 0);
    }

    shareBtn?.addEventListener("click", async () => {
        const chat = window.formaGetActiveChat?.();
        if (!chat?.id || !chat.messages?.length) {
            window.formaShowToast?.("Сначала откройте непустой диалог.");
            return;
        }
        shareBtn.disabled = true;
        try {
            const resp = await fetch(`/api/chats/${encodeURIComponent(chat.id)}/share`, { method: "POST" });
            const data = await resp.json().catch(() => ({}));
            if (!resp.ok || !data.url) throw new Error(data.error || "Не удалось создать ссылку.");
            const fullUrl = `${window.location.origin}${data.url}`;
            try { await navigator.clipboard.writeText(fullUrl); } catch {}
            window.formaShowToast?.("Публичная ссылка скопирована в буфер обмена!");
        } catch (err) {
            window.formaShowToast?.(err?.message || "Ошибка создания ссылки.");
        } finally {
            shareBtn.disabled = false;
        }
    });

    exportBtn?.addEventListener("click", (e) => {
        e.stopPropagation();
        if (!exportMenu) return;
        const willOpen = exportMenu.hidden;
        exportMenu.hidden = !willOpen;
        exportBtn.setAttribute("aria-expanded", String(willOpen));
    });
    document.addEventListener("click", () => {
        if (exportMenu && !exportMenu.hidden) {
            exportMenu.hidden = true;
            exportBtn?.setAttribute("aria-expanded", "false");
        }
    });

    exportMdBtn?.addEventListener("click", () => {
        exportMenu.hidden = true;
        const chat = window.formaGetActiveChat?.();
        if (!chat?.messages?.length) return;
        const lines = [`# ${chat.title || "Forma AI Studio"}\n`];
        for (const m of chat.messages) {
            lines.push(`## ${m.role === "assistant" ? (m.routedModel ? `Gemini (${m.routedModel})` : "Gemini") : "Пользователь"}\n\n${m.text || ""}\n`);
        }
        const blob = new Blob([lines.join("\n---\n\n")], { type: "text/markdown;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `${(chat.title || "forma-chat").replace(/[^\wа-яА-ЯёЁ _-]+/g, "_")}.md`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    });

    exportPdfBtn?.addEventListener("click", () => {
        exportMenu.hidden = true;
        window.print();
    });

    window.addEventListener("forma:chats-updated", () => {
        renderProjectStrip();
        syncTopExportVisibility();
    });
    window.addEventListener("forma:user-loaded", renderProjectStrip);
    setTimeout(() => {
        renderProjectStrip();
        syncTopExportVisibility();
    }, 300);
})();
