/**
 * Lightweight runtime UI localization (Russian / Ukrainian / English) for Forma AI Studio.
 */
(() => {
    const LANG_KEY = "forma-ai-lang-v1";
    const SUPPORTED = ["ru", "uk", "en"];

    const DICT = {
        ru: {
            newChat: "Новый диалог",
            searchPlaceholder: "Поиск",
            tabChats: "Чаты",
            tabFiles: "Файлы",
            pinned: "Закреплённые",
            chats: "Чаты",
            promptPlaceholder: "Опиши задачу, вставь код или задай вопрос",
            thinking: "Мышление",
            send: "Отправить",
            startingPoints: "Отправные точки",
            navNeural: "Нейросвязь",
            navModels: "Модели и API",
            navMemory: "Память",
            navAppearance: "Оформление",
            langTitle: "Язык интерфейса",
            langDesc: "Мгновенное переключение языка меню и настроек",
            themeTitle: "Тема оформления",
            themeDesc: "Переключайте светлый или тёмный режим студии",
            themeLight: "Светлая тема",
            themeDark: "Тёмная тема",
            accentTitle: "Цветовая тема",
            accentDesc: "Палитры интерфейса с живыми примерами",
            apiCheckTitle: "Живая проверка API",
            apiCheckBtn: "Проверить API",
            defaultModelLabel: "Активная модель по умолчанию",
            webSearchTitle: "Веб-поиск",
            webSearchDesc: "Автоматически искать свежую информацию, форумы и источники в интернете.",
            crossMemoryTitle: "Контекст из прошлых диалогов",
            crossMemoryDesc: "Использовать факты из других чатов для более точных ответов.",
            personalMemoryTitle: "Постоянная память",
            personalMemoryDesc: "Заметка, которую Forma помнит в каждом диалоге.",
            openBtn: "Открыть",
            memoryTitle: "Память Forma",
            memoryRebuild: "Собрать из всех диалогов",
            cancel: "Отмена",
            save: "Сохранить",
            chips: {
                daily: "Повседневное",
                study: "Учёба и разбор",
                writing: "Тексты и письма",
                work: "Работа и планы",
                ideas: "Идеи и досуг",
                search: "Поиск и выбор",
                code: "Код и технологии"
            }
        },
        uk: {
            newChat: "Новий діалог",
            searchPlaceholder: "Пошук",
            tabChats: "Чати",
            tabFiles: "Файли",
            pinned: "Закріплені",
            chats: "Чати",
            promptPlaceholder: "Опиши задачу, встав код або постав запитання",
            thinking: "Мислення",
            send: "Надіслати",
            startingPoints: "Відправні точки",
            navNeural: "Нейрозв’язок",
            navModels: "Моделі та API",
            navMemory: "Пам’ять",
            navAppearance: "Оформлення",
            langTitle: "Мова інтерфейсу",
            langDesc: "Миттєве перемикання мови меню та налаштувань",
            themeTitle: "Тема оформлення",
            themeDesc: "Перемикайте світлий або темний режим студії",
            themeLight: "Світла тема",
            themeDark: "Темна тема",
            accentTitle: "Кольорова тема",
            accentDesc: "Палітри інтерфейсу з живими прикладами",
            apiCheckTitle: "Жива перевірка API",
            apiCheckBtn: "Перевірити API",
            defaultModelLabel: "Активна модель за замовчуванням",
            webSearchTitle: "Веб-пошук",
            webSearchDesc: "Автоматично шукати свіжу інформацію, форуми та джерела в інтернеті.",
            crossMemoryTitle: "Контекст із минулих діалогів",
            crossMemoryDesc: "Використовувати факти з інших чатів для точніших відповідей.",
            personalMemoryTitle: "Постійна пам’ять",
            personalMemoryDesc: "Нотатка, яку Forma пам’ятає в кожному діалозі.",
            openBtn: "Відкрити",
            memoryTitle: "Пам’ять Forma",
            memoryRebuild: "Зібрати з усіх діалогів",
            cancel: "Скасувати",
            save: "Зберегти",
            chips: {
                daily: "Повсякденне",
                study: "Навчання і розбір",
                writing: "Тексти й листи",
                work: "Робота і плани",
                ideas: "Ідеї та дозвілля",
                search: "Пошук і вибір",
                code: "Код і технології"
            }
        },
        en: {
            newChat: "New chat",
            searchPlaceholder: "Search",
            tabChats: "Chats",
            tabFiles: "Files",
            pinned: "Pinned",
            chats: "Chats",
            promptPlaceholder: "Describe a task, paste code, or ask a question",
            thinking: "Thinking",
            send: "Send",
            startingPoints: "Starting points",
            navNeural: "Neural Link",
            navModels: "Models & API",
            navMemory: "Memory",
            navAppearance: "Appearance",
            langTitle: "Interface language",
            langDesc: "Instantly switch menu and settings language",
            themeTitle: "Appearance theme",
            themeDesc: "Switch between light and dark studio modes",
            themeLight: "Light theme",
            themeDark: "Dark theme",
            accentTitle: "Color theme",
            accentDesc: "Interface palettes with live previews",
            apiCheckTitle: "Live API check",
            apiCheckBtn: "Check API",
            defaultModelLabel: "Default active model",
            webSearchTitle: "Web search",
            webSearchDesc: "Automatically search fresh web sources, forums, and references.",
            crossMemoryTitle: "Cross-chat context",
            crossMemoryDesc: "Use context from past chats for more accurate answers.",
            personalMemoryTitle: "Long-term memory",
            personalMemoryDesc: "Personal note that Forma remembers across every conversation.",
            openBtn: "Open",
            memoryTitle: "Forma Memory",
            memoryRebuild: "Rebuild from all chats",
            cancel: "Cancel",
            save: "Save",
            chips: {
                daily: "Everyday",
                study: "Study & Deep Dive",
                writing: "Writing & Emails",
                work: "Work & Plans",
                ideas: "Ideas & Leisure",
                search: "Search & Compare",
                code: "Code & Tech"
            }
        }
    };

    function getSavedLang() {
        const raw = localStorage.getItem(LANG_KEY);
        return SUPPORTED.includes(raw) ? raw : "ru";
    }

    function setText(el, value) {
        if (el && typeof value === "string") el.textContent = value;
    }

    function applyLanguage(lang) {
        const safeLang = SUPPORTED.includes(lang) ? lang : "ru";
        const t = DICT[safeLang];
        document.documentElement.lang = safeLang;
        localStorage.setItem(LANG_KEY, safeLang);

        setText(document.querySelector("#newChat span"), t.newChat);
        const searchInput = document.getElementById("sidebarSearchInput");
        if (searchInput) searchInput.placeholder = t.searchPlaceholder;
        setText(document.querySelector('#sidebarTabChats span'), t.tabChats);
        setText(document.querySelector('#sidebarTabFiles span'), t.tabFiles);
        setText(document.querySelector('.history-section-head[data-section="pinned"] span:last-child'), t.pinned);
        setText(document.querySelector('.history-section-head[data-section="chats"] span:last-child'), t.chats);

        const promptEl = document.getElementById("prompt");
        if (promptEl) promptEl.placeholder = t.promptPlaceholder;
        setText(document.querySelector("#agThinkingBtn span"), t.thinking);
        const sendBtn = document.getElementById("sendButton");
        if (sendBtn) {
            sendBtn.title = t.send;
            sendBtn.setAttribute("aria-label", t.send);
        }
        setText(document.querySelector(".ag-suggestions-title"), t.startingPoints);

        document.querySelectorAll(".ag-chip[data-mode]").forEach((chip) => {
            const label = t.chips[chip.dataset.mode];
            if (label) {
                const span = chip.querySelector("span") || chip;
                span.textContent = label;
            }
        });

        setText(document.querySelector('.settings-tab[data-tab="neural"] span'), t.navNeural);
        setText(document.querySelector('.settings-tab[data-tab="ai"] span'), t.navModels);
        setText(document.querySelector('.settings-tab[data-tab="memory"] span'), t.navMemory);
        setText(document.querySelector('.settings-tab[data-tab="appearance"] span'), t.navAppearance);

        setText(document.getElementById("settingsLangTitle"), t.langTitle);
        setText(document.getElementById("settingsLangDesc"), t.langDesc);
        setText(document.getElementById("settingsThemeTitle"), t.themeTitle);
        setText(document.getElementById("settingsThemeDesc"), t.themeDesc);
        setText(document.querySelector("#settingsLightBtn .settings-choice-label"), t.themeLight);
        setText(document.querySelector("#settingsDarkBtn .settings-choice-label"), t.themeDark);
        setText(document.getElementById("settingsAccentTitle"), t.accentTitle);
        setText(document.getElementById("settingsAccentDesc"), t.accentDesc);

        setText(document.querySelector('label[for="settingsModelDropdownBtn"]'), t.defaultModelLabel);
        setText(document.querySelector("#settingsModelsRetry span"), t.apiCheckBtn);
        setText(document.querySelector('#settingsWebSearch')?.closest(".settings-row")?.querySelector("strong"), t.webSearchTitle);
        setText(document.querySelector('#settingsWebSearch')?.closest(".settings-row")?.querySelector("small"), t.webSearchDesc);
        setText(document.querySelector('#settingsCrossMemory')?.closest(".settings-row")?.querySelector("strong"), t.crossMemoryTitle);
        setText(document.querySelector('#settingsCrossMemory')?.closest(".settings-row")?.querySelector("small"), t.crossMemoryDesc);
        setText(document.querySelector('#openMemoryFromSettings span'), t.openBtn);
        setText(document.getElementById("memoryTitle"), t.memoryTitle);
        setText(document.getElementById("rebuildMemoryButton"), t.memoryRebuild);
        setText(document.getElementById("cancelMemory"), t.cancel);
        setText(document.querySelector("#memoryForm .memory-save"), t.save);

        document.querySelectorAll("[data-lang-choice]").forEach((btn) => {
            btn.classList.toggle("active", btn.dataset.langChoice === safeLang);
        });

        window.dispatchEvent(new CustomEvent("forma:language-changed", { detail: { lang: safeLang } }));
    }

    document.querySelectorAll("[data-lang-choice]").forEach((btn) => {
        btn.addEventListener("click", () => applyLanguage(btn.dataset.langChoice));
    });

    window.formaGetLang = getSavedLang;
    window.formaSetLang = applyLanguage;
    applyLanguage(getSavedLang());
})();
