/* Composer Compare toggle, Slash / commands, and Ctrl+K search focus */
(() => {
    const BUILTIN_SLASH_COMMANDS = [
        {
            slash: "undo",
            action: true,
            titles: { ru: "Откатить последний запрос и ответ", uk: "Відкотити останній запит і відповідь", en: "Undo last message & reply" }
        },
        {
            slash: "redo",
            action: true,
            titles: { ru: "Вернуть отменённое сообщение", uk: "Повернути скасоване повідомлення", en: "Redo undone message" }
        },
        {
            slash: "retry",
            action: true,
            titles: { ru: "Перегенерировать последний ответ", uk: "Перегенерувати останню відповідь", en: "Retry last response" }
        },
        {
            slash: "clear",
            action: true,
            titles: { ru: "Очистить текущий чат", uk: "Очистити поточний чат", en: "Clear current chat" }
        },
        {
            slash: "copy",
            action: true,
            titles: { ru: "Копировать последний ответ", uk: "Копіювати останню відповідь", en: "Copy last reply" }
        },
        {
            slash: "pin",
            action: true,
            titles: { ru: "Закрепить / открепить чат", uk: "Закріпити / відкріпити чат", en: "Pin / unpin chat" }
        },
        {
            slash: "export",
            action: true,
            titles: { ru: "Скачать чат (.md)", uk: "Завантажити чат (.md)", en: "Export chat (.md)" }
        },
        {
            slash: "memory",
            action: true,
            titles: { ru: "Открыть память Forma", uk: "Відкрити пам’ять Forma", en: "Open Forma memory" }
        },
        {
            slash: "new",
            action: true,
            titles: { ru: "Новый диалог", uk: "Новий діалог", en: "New chat" }
        },
        {
            slash: "help",
            action: true,
            titles: { ru: "Список всех команд", uk: "Список усіх команд", en: "List all commands" }
        },
        {
            slash: "review",
            titles: { ru: "Код-ревью", uk: "Код-рев’ю", en: "Code review" },
            prompts: {
                ru: "Проведи тщательное ревью этого кода: найди баги, узкие места и предложи улучшения:\n\n",
                uk: "Проведи ретельне рев’ю цього коду: знайди баги, вузькі місця та запропонуй покращення:\n\n",
                en: "Conduct a thorough code review: find bugs, bottlenecks, and suggest improvements:\n\n"
            }
        },
        {
            slash: "fix",
            titles: { ru: "Исправить ошибки", uk: "Виправити помилки", en: "Fix bugs" },
            prompts: {
                ru: "Найди причину ошибки и выдай рабочий исправленный вариант:\n\n",
                uk: "Знайди причину помилки та надай робочий виправлений варіант:\n\n",
                en: "Find the root cause of this bug and provide a working fix:\n\n"
            }
        },
        {
            slash: "tldr",
            titles: { ru: "Краткая выжимка", uk: "Коротка вижимка", en: "Summarize (TL;DR)" },
            prompts: {
                ru: "Сожми этот текст до 3–5 главных тезисов без воды:\n\n",
                uk: "Стисни цей текст до 3–5 головних тез без води:\n\n",
                en: "Distill this text into 3–5 crisp key takeaways with no fluff:\n\n"
            }
        },
        {
            slash: "table",
            titles: { ru: "Сравнительная таблица", uk: "Порівняльна таблиця", en: "Comparison table" },
            prompts: {
                ru: "Сравни ключевые параметры в виде аккуратной Markdown-таблицы:\n\n",
                uk: "Порівняй ключові параметри у вигляді охайної Markdown-таблиці:\n\n",
                en: "Compare the key specs and options in a clean Markdown table:\n\n"
            }
        },
        {
            slash: "diagram",
            titles: { ru: "Блок-схема (Mermaid)", uk: "Блок-схема (Mermaid)", en: "Flowchart (Mermaid)" },
            prompts: {
                ru: "Построй наглядную mermaid-диаграмму процесса или архитектуры для:\n\n",
                uk: "Побудуй наочну mermaid-діаграму процесу або архітектури для:\n\n",
                en: "Build a clear Mermaid flowchart or architecture diagram for:\n\n"
            }
        },
        {
            slash: "chart",
            titles: { ru: "График (Chart SVG)", uk: "Графік (Chart SVG)", en: "Chart (Chart SVG)" },
            prompts: {
                ru: "Визуализируй следующие данные в виде графика (блок chart JSON):\n\n",
                uk: "Візуалізуй наведені дані у вигляді графіка (блок chart JSON):\n\n",
                en: "Visualize the following data as a chart (chart JSON block):\n\n"
            }
        },
        {
            slash: "copychat",
            titles: { ru: "Копия диалога файлом", uk: "Копія діалогу файлом", en: "Export chat copy" },
            prompts: {
                ru: "Сделай полную копию этого диалога и выдай готовый файл для скачивания.",
                uk: "Зроби повну копію цього діалогу та надай готовий файл для завантаження.",
                en: "Create a full copy of this chat and provide it as a downloadable file."
            }
        },
        {
            slash: "translate",
            titles: { ru: "Перевод (RU ↔ EN)", uk: "Переклад (UK ↔ EN)", en: "Translate" },
            prompts: {
                ru: "Сделай точный естественный перевод текста с сохранением смысла и стиля:\n\n",
                uk: "Зроби точний природний переклад тексту зі збереженням змісту й стилю:\n\n",
                en: "Translate this text accurately and naturally while preserving meaning and tone:\n\n"
            }
        }
    ];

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
        const lang = typeof window.formaGetLang === "function" ? window.formaGetLang() : "ru";
        const localizedBuiltins = BUILTIN_SLASH_COMMANDS.map((c) => ({
            slash: c.slash,
            action: c.action === true,
            title: c.titles[lang] || c.titles.ru,
            prompt: c.prompts ? (c.prompts[lang] || c.prompts.ru) : ""
        }));
        const custom = window.formaUser?.preferences?.savedPrompts || [];
        return [...custom, ...localizedBuiltins];
    }

    function closeSlashMenu() {
        if (slashMenu) slashMenu.hidden = true;
        slashFiltered = [];
    }

    function applySlashCommand(cmd) {
        if (!messageInput || !cmd) return;
        closeSlashMenu();
        if (cmd.action) {
            messageInput.value = "";
            messageInput.dispatchEvent(new Event("input"));
            messageInput.focus();
            window.dispatchEvent(new CustomEvent("forma:slash-action", { detail: { slash: cmd.slash } }));
            return;
        }
        messageInput.value = cmd.prompt;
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

    window.addEventListener("forma:language-changed", () => {
        if (slashMenu && !slashMenu.hidden && messageInput) {
            const m = messageInput.value.match(/^\/([a-zA-Z0-9а-яА-ЯёЁ_-]{0,24})$/);
            if (m) renderSlashMenu(m[1]);
        }
    });
})();
