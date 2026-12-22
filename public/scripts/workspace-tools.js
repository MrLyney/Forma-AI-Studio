/* Composer Compare toggle, Slash / commands, and Ctrl+K search focus */
(() => {
    const BUILTIN_SLASH_COMMANDS = [
        { slash: "review", title: "Код-ревью", prompt: "Проведи тщательное ревью этого кода: найди баги, узкие места и предложи улучшения:\n\n" },
        { slash: "fix", title: "Исправить ошибки", prompt: "Найди причину ошибки и выдай рабочий исправленный вариант:\n\n" },
        { slash: "tldr", title: "Краткая выжимка", prompt: "Сожми этот текст до 3–5 главных тезисов без воды:\n\n" },
        { slash: "table", title: "Сравнительная таблица", prompt: "Сравни ключевые параметры в виде аккуратной Markdown-таблицы:\n\n" },
        { slash: "diagram", title: "Блок-схема (Mermaid)", prompt: "Построй наглядную mermaid-диаграмму процесса или архитектуры для:\n\n" },
        { slash: "chart", title: "График (Chart SVG)", prompt: "Визуализируй следующие данные в виде графика (блок chart JSON):\n\n" },
        { slash: "copychat", title: "Копия диалога файлом", prompt: "Сделай полную копию этого диалога и выдай готовый файл для скачивания." },
        { slash: "translate", title: "Перевод (RU ↔ EN)", prompt: "Сделай точный естественный перевод текста с сохранением смысла и стиля:\n\n" }
    ];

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

    // 2. Ctrl+K / Cmd+K focuses the single unified sidebar search input
    document.addEventListener("keydown", (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
            e.preventDefault();
            if (document.body.classList.contains("sidebar-collapsed")) {
                document.getElementById("sidebarExpandBtn")?.click();
            }
            const searchInput = document.getElementById("sidebarSearchInput");
            if (searchInput) {
                searchInput.focus();
                searchInput.select();
            }
        }
    });

    // 3. Slash `/` Commands Autocomplete Menu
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
        if (m) renderSlashMenu(m[1]);
        else closeSlashMenu();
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
})();
