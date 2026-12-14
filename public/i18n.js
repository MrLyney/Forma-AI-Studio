/**
 * Full-app runtime UI localization (Russian / Ukrainian / English) for Forma AI Studio.
 * Uses WeakMaps + MutationObserver so switching languages translates every static and
 * dynamic UI element reversibly without touching user messages, AI replies, or file names.
 */
(() => {
    const LANG_KEY = "forma-ai-lang-v1";
    const SUPPORTED = ["ru", "uk", "en"];

    const PHRASES = {
        // Sidebar & Topbar
        "Новый диалог": { uk: "Новий діалог", en: "New chat" },
        "Поиск": { uk: "Пошук", en: "Search" },
        "Поиск по диалогам и файлам": { uk: "Пошук по діалогах і файлах", en: "Search chats and files" },
        "Очистить поиск": { uk: "Очистити пошук", en: "Clear search" },
        "Чаты": { uk: "Чати", en: "Chats" },
        "Файлы": { uk: "Файли", en: "Files" },
        "Закреплённые": { uk: "Закріплені", en: "Pinned" },
        "Сохранённых диалогов пока нет.": { uk: "Збережених діалогів поки немає.", en: "No saved chats yet." },
        "Прикреплённых файлов пока нет.": { uk: "Прикріплених файлів поки немає.", en: "No attached files yet." },
        "Файлы по запросу не найдены.": { uk: "Файли за запитом не знайдено.", en: "No matching files found." },
        "Войти": { uk: "Увійти", en: "Sign in" },
        "Войти в аккаунт": { uk: "Увійти в акаунт", en: "Sign in to account" },
        "Персонализация": { uk: "Персоналізація", en: "Personalization" },
        "Сменить аккаунт": { uk: "Змінити акаунт", en: "Switch account" },
        "Аккаунт": { uk: "Акаунт", en: "Account" },
        "Аккаунт Forma": { uk: "Акаунт Forma", en: "Forma Account" },
        "Не указана": { uk: "Не вказана", en: "Not specified" },
        "Войди, чтобы сохранить историю": { uk: "Увійди, щоб зберегти історію", en: "Sign in to save history" },
        "Локальный профиль": { uk: "Локальний профіль", en: "Local profile" },
        "Информация о профиле": { uk: "Інформація про профіль", en: "Profile info" },
        "Управление аккаунтом": { uk: "Керування акаунтом", en: "Account settings" },
        "Меню": { uk: "Меню", en: "Menu" },
        "Открыть меню": { uk: "Відкрити меню", en: "Open menu" },
        "Настройки": { uk: "Налаштування", en: "Settings" },
        "Выйти": { uk: "Вийти", en: "Sign out" },
        "Гость": { uk: "Гість", en: "Guest" },
        "Гостевой режим": { uk: "Гостьовий режим", en: "Guest mode" },

        // Context menus
        "Закрепить диалог": { uk: "Закріпити діалог", en: "Pin chat" },
        "Открепить диалог": { uk: "Відкріпити діалог", en: "Unpin chat" },
        "Открыть диалог": { uk: "Відкрити діалог", en: "Open chat" },
        "Открыть файл": { uk: "Відкрити файл", en: "Open file" },
        "Перейти к диалогу": { uk: "Перейти до діалогу", en: "Go to chat" },
        "Копировать имя": { uk: "Копіювати ім’я", en: "Copy name" },
        "Закрепить": { uk: "Закріпити", en: "Pin" },
        "Открепить": { uk: "Відкріпити", en: "Unpin" },
        "Переименовать": { uk: "Перейменувати", en: "Rename" },
        "Удалить": { uk: "Видалити", en: "Delete" },
        "Открыть чат": { uk: "Відкрити чат", en: "Open chat" },
        "Открыть просмотр": { uk: "Відкрити перегляд", en: "Open preview" },
        "Скачать": { uk: "Завантажити", en: "Download" },

        // Composer & Model Menu
        "Опиши задачу, вставь код или задай вопрос": { uk: "Опиши задачу, встав код або постав запитання", en: "Describe a task, paste code, or ask a question" },
        "Сообщение": { uk: "Повідомлення", en: "Message" },
        "Прикрепить файл или изображение": { uk: "Прикріпити файл або зображення", en: "Attach file or image" },
        "Тип вложения": { uk: "Тип вкладення", en: "Attachment type" },
        "Файл": { uk: "Файл", en: "File" },
        "Изображение": { uk: "Зображення", en: "Image" },
        "Модель и уровень мышления": { uk: "Модель і рівень мислення", en: "Model & thinking level" },
        "Доступные модели": { uk: "Доступні моделі", en: "Available models" },
        "Авто": { uk: "Авто", en: "Auto" },
        "Умный выбор модели под задачу": { uk: "Розумний вибір моделі під задачу", en: "Smart model selection for the task" },
        "Авто (умный подбор)": { uk: "Авто (розумний підбір)", en: "Auto (smart routing)" },
        "Уровень мышления": { uk: "Рівень мислення", en: "Thinking level" },
        "Умный подбор под задачу": { uk: "Розумний підбір під задачу", en: "Smart depth for the task" },
        "Минимальный расход, мгновенно": { uk: "Мінімальна витрата, миттєво", en: "Minimal usage, instant" },
        "Лёгкое обдумывание": { uk: "Легке обмірковування", en: "Light reasoning" },
        "Баланс скорости и глубины": { uk: "Баланс швидкості та глибини", en: "Balanced speed & depth" },
        "Углублённый анализ": { uk: "Поглиблений аналіз", en: "Deep analysis" },
        "Сложная архитектура и код": { uk: "Складна архітектура і код", en: "Complex architecture & code" },
        "Максимальная глубина рассуждений": { uk: "Максимальна глибина міркувань", en: "Maximum reasoning depth" },
        "Авто — умный подбор": { uk: "Авто — розумний підбір", en: "Auto — smart" },
        "Eco — мгновенно": { uk: "Eco — миттєво", en: "Eco — instant" },
        "Low — лёгкий": { uk: "Low — легкий", en: "Low — light" },
        "Medium — баланс": { uk: "Medium — баланс", en: "Medium — balanced" },
        "High — глубокий": { uk: "High — глибокий", en: "High — deep" },
        "Extra high — сложный": { uk: "Extra high — складний", en: "Extra high — complex" },
        "Ultra — максимум": { uk: "Ultra — максимум", en: "Ultra — maximum" },
        "Мышление": { uk: "Мислення", en: "Thinking" },
        "Показывать ход рассуждений модели": { uk: "Показувати хід міркувань моделі", en: "Show model reasoning stream" },
        "Отправить": { uk: "Надіслати", en: "Send" },
        "Остановить": { uk: "Зупинити", en: "Stop" },
        "Прокрутить к последнему сообщению": { uk: "Прокрутити до останнього повідомлення", en: "Scroll to latest message" },
        "В конец диалога": { uk: "У кінець діалогу", en: "Jump to bottom" },
        "Подключение…": { uk: "Підключення…", en: "Connecting…" },
        "Gemini подключён": { uk: "Gemini підключено", en: "Gemini connected" },
        "Демо-режим": { uk: "Демо-режим", en: "Demo mode" },

        // Messages & Code cards
        "Вы": { uk: "Ви", en: "You" },
        "Думаю…": { uk: "Думаю…", en: "Thinking…" },
        "Ход рассуждений": { uk: "Хід міркувань", en: "Reasoning process" },
        "Копировать": { uk: "Копіювати", en: "Copy" },
        "Скопировано": { uk: "Скопійовано", en: "Copied" },
        "Выйти из полноэкранного режима": { uk: "Вийти з повноекранного режиму", en: "Exit fullscreen" },
        "Выйти из полного экрана": { uk: "Вийти з повного екрана", en: "Exit fullscreen" },
        "Развернуть окно теста на весь экран": { uk: "Розгорнути вікно тесту на весь екран", en: "Expand runner to fullscreen" },
        "Запустить": { uk: "Запустити", en: "Run" },

        // Welcome & Mode chips
        "Темы запросов": { uk: "Теми запитів", en: "Prompt topics" },
        "Повседневное": { uk: "Повсякденне", en: "Everyday" },
        "Учёба и разбор": { uk: "Навчання і розбір", en: "Study & Dive" },
        "Тексты и письма": { uk: "Тексти й листи", en: "Writing" },
        "Работа и планы": { uk: "Робота і плани", en: "Work & Plans" },
        "Идеи и досуг": { uk: "Ідеї та дозвілля", en: "Ideas" },
        "Поиск и выбор": { uk: "Пошук і вибір", en: "Search" },
        "Код и технологии": { uk: "Код і технології", en: "Code & Tech" },
        "Отправные точки": { uk: "Відправні точки", en: "Starting points" },
        "Гостевой режим: текстовый диалог. Для кода, таблиц и вложений войдите в аккаунт": { uk: "Гостьовий режим: текстовий діалог. Для коду, таблиць і вкладень увійдіть в акаунт", en: "Guest mode: text chat only. Sign in for code, tables, and attachments" },

        // Mode hero titles & intros
        "На каждый день.": { uk: "На кожен день.", en: "For every day." },
        "Рецепты и планы": { uk: "Рецепти й плани", en: "Recipes & plans" },
        "Быстрые идеи для ужина, маршруты на выходные и мягкий распорядок дня без лишней суеты": { uk: "Швидкі ідеї для вечері, маршрути на вихідні та м’який розпорядок дня без зайвої метушні", en: "Quick dinner ideas, weekend routes, and a calm daily routine without the clutter" },
        "Учёба и разбор.": { uk: "Навчання і розбір.", en: "Study & deep dive." },
        "Конспекты и темы": { uk: "Конспекти й теми", en: "Notes & topics" },
        "Объясню сложные вещи простыми словами, соберу выжимку из текста и помогу с практикой": { uk: "Поясню складні речі простими словами, зроблю вижимку з тексту й допоможу з практикою", en: "Explain complex concepts simply, summarize long texts, and help you practice" },
        "Тексты и письма.": { uk: "Тексти й листи.", en: "Writing & emails." },
        "Редактура и стиль": { uk: "Редактура і стиль", en: "Editing & style" },
        "Сформулирую вежливое сообщение, почищу текст от воды и помогу уверенно описать опыт": { uk: "Сформулюю ввічливе повідомлення, приберу зайву воду і допоможу впевнено описати досвід", en: "Draft polite messages, trim fluff, and present your experience clearly" },
        "Работа и планы.": { uk: "Робота і плани.", en: "Work & planning." },
        "Шаги и решения": { uk: "Кроки й рішення", en: "Steps & decisions" },
        "Разберём большую задачу на понятные этапы, взвесим варианты и подготовимся к разговору": { uk: "Розберемо велику задачу на зрозумілі етапи, зважимо варіанти й підготуємося до розмови", en: "Break big tasks into clear steps, weigh trade-offs, and prepare for meetings" },
        "Идеи и досуг.": { uk: "Ідеї та дозвілля.", en: "Ideas & leisure." },
        "Подарки и хобби": { uk: "Подарунки й хобі", en: "Gifts & hobbies" },
        "Придумаю оригинальный подарок, сценарий для истории или интересное занятие на свободный вечер": { uk: "Придумаю оригінальний подарунок, сценарій для історії або цікаве заняття на вільний вечір", en: "Brainstorm thoughtful gifts, story plots, or fun ways to spend an evening" },
        "Поиск и выбор.": { uk: "Пошук і вибір.", en: "Search & compare." },
        "Факты и сравнения": { uk: "Факти й порівняння", en: "Facts & comparisons" },
        "Соберу свежую информацию из сети, сравню товары и помогу отделить факты от мифов": { uk: "Зберу свіжу інформацію з мережі, порівняю товари й допоможу відокремити факти від міфів", en: "Gather fresh web facts, compare products, and separate truth from hype" },
        "Инструмент для кода.": { uk: "Інструмент для коду.", en: "Code workspace." },
        "Скрипты и файлы": { uk: "Скрипти й файли", en: "Scripts & files" },
        "Локальная студия для разработки, разбора ошибок, скриптов и работы с документами": { uk: "Локальна студія для розробки, розбору помилок, скриптів і роботи з документами", en: "Workspace for coding, debugging errors, scripting, and working with documents" },

        // Suggestion cards
        "Кухня": { uk: "Кухня", en: "Kitchen" },
        "Идея ужина из того, что есть": { uk: "Ідея вечері з того, що є", en: "Dinner from what's in the fridge" },
        "Напишите, какие продукты остались в холодильнике — подберу простой и вкусный рецепт на 20 минут без лишней суеты.": { uk: "Напишіть, які продукти залишилися в холодильнику — підберу простий і смачний рецепт на 20 хвилин.", en: "List the ingredients you have on hand for a quick, tasty 20-minute recipe." },
        "Отдых": { uk: "Відпочинок", en: "Travel" },
        "План поездки или выходных": { uk: "План поїздки або вихідних", en: "Weekend trip itinerary" },
        "Помогу составить удобный маршрут на пару дней: что посмотреть, где перекусить и что обязательно взять с собой.": { uk: "Допоможу скласти зручний маршрут на пару днів: що подивитися, де перекусити й що взяти з собою.", en: "Plan a balanced 2-day route with sights, food spots, and packing tips." },
        "Привычки": { uk: "Звички", en: "Habits" },
        "Лёгкий распорядок дня": { uk: "Легкий розпорядок дня", en: "Balanced daily routine" },
        "Разберём, как высыпаться, успевать важные дела и находить время на отдых без жёстких рамок и выгорания.": { uk: "Розберемо, як висипатися, встигати важливі справи й знаходити час на відпочинок без вигорання.", en: "Build a realistic routine for sleep, focus, and rest without burnout." },
        "Просто": { uk: "Просто", en: "Simple" },
        "Объяснить сложную тему просто": { uk: "Пояснити складну тему просто", en: "Explain a complex topic simply" },
        "Переведу любой непонятный термин, закон или явление на обычный язык с понятными примерами из жизни.": { uk: "Перекладу будь-який незрозумілий термін або явище звичайною мовою з життєвими прикладами.", en: "Turn any tricky term or concept into plain language with everyday examples." },
        "Конспект": { uk: "Конспект", en: "Summary" },
        "Сделать выжимку из текста": { uk: "Зробити вижимку з тексту", en: "Summarize a long text" },
        "Вставьте длинную статью, лекцию или главу — выделю главное в виде короткого списка и ключевых мыслей.": { uk: "Вставте довгу статтю, лекцію чи розділ — виділю головне у вигляді короткого списку.", en: "Paste an article or lecture to extract key takeaways in bullet points." },
        "Языки": { uk: "Мови", en: "Languages" },
        "Практика иностранного языка": { uk: "Практика іноземної мови", en: "Foreign language practice" },
        "Потренируем живые диалоги, разберём частые ошибки и подберём полезные фразы для общения или путешествий.": { uk: "Потренуємо живі діалоги, розберемо часті помилки й підберемо корисні фрази.", en: "Practice natural dialogues, fix common mistakes, and learn travel phrases." },
        "Письмо": { uk: "Лист", en: "Email" },
        "Написать вежливое сообщение": { uk: "Написати ввічливе повідомлення", en: "Write a polite message" },
        "Помогу сформулировать просьбу, отказ, благодарность или деловое письмо так, чтобы звучало естественно и уважительно.": { uk: "Допоможу сформулювати прохання, відмову, подяку чи діловий лист природно та ввічливо.", en: "Craft natural, respectful requests, declines, thank-yous, or business emails." },
        "Редактура": { uk: "Редактура", en: "Editing" },
        "Проверить и улучшить текст": { uk: "Перевірити й покращити текст", en: "Proofread and polish text" },
        "Уберу лишнюю воду, исправлю ошибки и сделаю текст более лёгким для чтения, сохранив ваш смысл и стиль.": { uk: "Приберу зайву воду, виправлю помилки й зроблю текст легшим для читання.", en: "Cut fluff, fix grammar, and improve clarity while keeping your voice." },
        "Резюме": { uk: "Резюме", en: "Resume" },
        "Оформить резюме или о себе": { uk: "Оформити резюме або про себе", en: "Polish a resume or bio" },
        "Помогу красиво описать ваш опыт, сильные стороны и достижения для отклика на вакансию или личной страницы.": { uk: "Допоможу гарно описати ваш досвід, сильні сторони й досягнення для вакансії.", en: "Highlight your experience, strengths, and wins for job applications." },
        "План": { uk: "План", en: "Plan" },
        "Разбить задачу на шаги": { uk: "Розбити задачу на кроки", en: "Break a task into steps" },
        "Если дело кажется слишком большим и непонятным, разложим его на простые шаги, с которых легко начать уже сегодня.": { uk: "Якщо справа здається занадто великою, розкладемо її на прості кроки для старту.", en: "Turn an overwhelming project into clear, actionable steps you can start today." },
        "Выбор": { uk: "Вибір", en: "Decision" },
        "Взвесить за и против": { uk: "Зважити за і проти", en: "Weigh pros and cons" },
        "Разберём сложный выбор спокойно и по полочкам: сравним плюсы, минусы, риски и возможные последствия.": { uk: "Розберемо складний вибір спокійно: порівняємо плюси, мінуси, ризики та наслідки.", en: "Compare options, trade-offs, and hidden risks calmly and clearly." },
        "Встреча": { uk: "Зустріч", en: "Meeting" },
        "Подготовиться к разговору": { uk: "Підготуватися до розмови", en: "Prepare for a meeting" },
        "Составим план выступления, список важных вопросов и аргументы, чтобы вы чувствовали себя уверенно на созвоне или встрече.": { uk: "Складемо план виступу, список важливих запитань і аргументи для впевненої зустрічі.", en: "Outline talking points, key questions, and strong arguments before a call." },
        "Подарок": { uk: "Подарунок", en: "Gift" },
        "Придумать подарок близкому": { uk: "Придумати подарунок близькому", en: "Gift ideas for someone special" },
        "Подберём оригинальные и душевные идеи подарков под интересы человека, повод и любой бюджет.": { uk: "Підберемо оригінальні та душевні ідеї подарунків під інтереси людини й бюджет.", en: "Find thoughtful, original gift ideas tailored to their hobbies and budget." },
        "Творчество": { uk: "Творчість", en: "Creative" },
        "Сюжет, история или сценарий": { uk: "Сюжет, історія або сценарій", en: "Story plot or script" },
        "Придумаем героев, неожиданный поворот, поздравление в стихах или сценарий для видео и праздника.": { uk: "Придумаємо героїв, несподіваний поворот, привітання або сценарій для відео.", en: "Create characters, plot twists, or engaging scripts for videos and events." },
        "Хобби": { uk: "Хобі", en: "Hobbies" },
        "Чем заняться в свободное время": { uk: "Чим зайнятися у вільний час", en: "Free-time activity ideas" },
        "Предложу свежие идеи для хобби, домашних проектов или совместного досуга с друзьями и семьёй.": { uk: "Запропоную свіжі ідеї для хобі, домашніх проєктів або дозвілля з друзями.", en: "Discover fresh hobbies, weekend projects, or activities with friends." },
        "Факты": { uk: "Факти", en: "Facts" },
        "Найти свежую информацию": { uk: "Знайти свіжу інформацію", en: "Find up-to-date info" },
        "Быстро соберу актуальные новости, факты, даты или ответы на вопросы с понятным кратким пересказом.": { uk: "Швидко зберу актуальні новини, факти, дати чи відповіді зі стислим переказом.", en: "Gather current news, dates, and verified facts in a clear summary." },
        "Покупки": { uk: "Покупки", en: "Shopping" },
        "Сравнить товары или сервисы": { uk: "Порівняти товари або сервіси", en: "Compare products or tools" },
        "Помогу выбрать технику, подписку или услугу: на что смотреть при покупке, какие есть аналоги и где можно сэкономить.": { uk: "Допоможу вибрати техніку чи сервіс: на що дивитися, які є аналоги та де зекономити.", en: "Compare specs, alternatives, and value before you buy." },
        "Разбор": { uk: "Розбір", en: "Fact-check" },
        "Проверить миф или слух": { uk: "Перевірити міф або чутку", en: "Fact-check a claim or myth" },
        "Разберёмся, где правда, а где преувеличение — приведу понятные аргументы и реальные факты.": { uk: "Розберемося, де правда, а де перебільшення — наведу зрозумілі аргументи й факти.", en: "Separate facts from hype with clear, grounded evidence." },
        "Помощь": { uk: "Допомога", en: "Debug" },
        "Найти и объяснить ошибку": { uk: "Знайти й пояснити помилку", en: "Find & explain a bug" },
        "Вставьте сообщение об ошибке или кусок кода — покажу, что именно пошло не так и как это исправить.": { uk: "Вставте повідомлення про помилку чи фрагмент коду — покажу, що пішло не так і як виправити.", en: "Paste an error or snippet to see what broke and how to fix it." },
        "Создание": { uk: "Створення", en: "Build" },
        "Написать простой скрипт или сайт": { uk: "Написати простий скрипт або сайт", en: "Write a script or web page" },
        "Соберём рабочий шаблон страницы, форму, калькулятор или небольшой скрипт для автоматизации рутины.": { uk: "Зберемо робочий шаблон сторінки, форму, калькулятор або скрипт для автоматизації.", en: "Build a clean page template, form, or automation script." },
        "Совет": { uk: "Порада", en: "Refactor" },
        "Улучшить и упростить решение": { uk: "Покращити й спростити рішення", en: "Improve & simplify code" },
        "Посмотрю ваш код или настройку, подскажу, как сделать надёжнее, понятнее и без лишней сложности.": { uk: "Подивлюся ваш код або налаштування, підкажу, як зробити надійніше та простіше.", en: "Review your code or config for cleaner, more reliable patterns." },

        // Settings Modal
        "Разделы настроек": { uk: "Розділи налаштувань", en: "Settings sections" },
        "Нейросвязь": { uk: "Нейрозв’язок", en: "Neural Link" },
        "Модели и API": { uk: "Моделі та API", en: "Models & API" },
        "Память": { uk: "Пам’ять", en: "Memory" },
        "Оформление": { uk: "Оформлення", en: "Appearance" },
        "Внешний вид": { uk: "Зовнішній вигляд", en: "Appearance" },
        "Интерактивная 3D-топология активной модели и памяти": { uk: "Інтерактивна 3D-топологія активної моделі та пам’яті", en: "Interactive 3D topology of the active model and memory" },
        "Живая проверка рабочих моделей на вашем API-ключе": { uk: "Жива перевірка робочих моделей на вашому API-ключі", en: "Live check of working models on your API key" },
        "Контекст диалогов и постоянные предпочтения": { uk: "Контекст діалогів і постійні вподобання", en: "Chat context and long-term preferences" },
        "Тема оформления и цветовой акцент студии": { uk: "Тема оформлення та кольоровий акцент студії", en: "Studio theme and color accent" },
        "Модель": { uk: "Модель", en: "Model" },
        "Слой рассуждений": { uk: "Шар міркувань", en: "Reasoning layer" },
        "Логический вывод и пошаговый анализ": { uk: "Логічний висновок і покроковий аналіз", en: "Logical inference and step-by-step analysis" },
        "Механизм внимания": { uk: "Механізм уваги", en: "Attention mechanism" },
        "Связывание контекста и ключевых токенов": { uk: "Зв’язування контексту та ключових токенів", en: "Context and key-token binding" },
        "Синтаксис и код": { uk: "Синтаксис і код", en: "Syntax & code" },
        "Структурирование кода, таблиц и форматов": { uk: "Структурування коду, таблиць і форматів", en: "Structuring code, tables, and formats" },
        "Веб-граундинг": { uk: "Веб-граундинг", en: "Web grounding" },
        "Проверка фактов и источников в сети": { uk: "Перевірка фактів і джерел у мережі", en: "Verifying facts and web sources" },
        "Дефолт": { uk: "Дефолт", en: "Default" },
        "Лайм · Тёмная": { uk: "Лайм · Темна", en: "Lime · Dark" },
        "Лайм · Светлая": { uk: "Лайм · Світла", en: "Lime · Light" },
        "Мята · Тёмная": { uk: "М’ята · Темна", en: "Mint · Dark" },
        "Мята · Светлая": { uk: "М’ята · Світла", en: "Mint · Light" },
        "Янтарь · Тёмная": { uk: "Бурштин · Темна", en: "Amber · Dark" },
        "Янтарь · Светлая": { uk: "Бурштин · Світла", en: "Amber · Light" },
        "Лаванда · Тёмная": { uk: "Лаванда · Темна", en: "Lavender · Dark" },
        "Лаванда · Светлая": { uk: "Лаванда · Світла", en: "Lavender · Light" },
        "Кобальт · Тёмная": { uk: "Кобальт · Темна", en: "Cobalt · Dark" },
        "Кобальт · Светлая": { uk: "Кобальт · Світла", en: "Cobalt · Light" },
        "Коралл · Тёмная": { uk: "Корал · Темна", en: "Coral · Dark" },
        "Коралл · Светлая": { uk: "Корал · Світла", en: "Coral · Light" },
        "Активный режим: Авто (умный подбор модели)": { uk: "Активний режим: Авто (розумний підбір моделі)", en: "Active mode: Auto (smart model routing)" },
        "Проверяю доступность моделей на вашем API-ключе…": { uk: "Перевіряю доступність моделей на вашому API-ключі…", en: "Checking model availability on your API key…" },
        "Не удалось проверить модели.": { uk: "Не вдалося перевірити моделі.", en: "Failed to check models." },
        "На этом API-ключе не найдено доступных рабочих моделей.": { uk: "На цьому API-ключі не знайдено доступних робочих моделей.", en: "No working models found on this API key." },
        "Визуальное мышление доступно после входа в аккаунт.": { uk: "Візуальне мислення доступне після входу в акаунт.", en: "Visual reasoning is available after signing in." },
        "Язык интерфейса": { uk: "Мова інтерфейсу", en: "Interface language" },
        "Мгновенное переключение языка меню и настроек": { uk: "Миттєве перемикання мови меню та налаштувань", en: "Instantly switch UI language across the app" },
        "Тема оформления": { uk: "Тема оформлення", en: "Appearance theme" },
        "Переключайте светлый или тёмный режим студии": { uk: "Перемикайте світлий або темний режим студії", en: "Switch between light and dark studio modes" },
        "Светлая тема": { uk: "Світла тема", en: "Light theme" },
        "Тёмная тема": { uk: "Темна тема", en: "Dark theme" },
        "Цветовые темы": { uk: "Кольорові теми", en: "Color themes" },
        "Выберите цветовую палитру студии": { uk: "Виберіть кольорову палітру студії", en: "Choose your studio color palette" },
        "Живая проверка API": { uk: "Жива перевірка API", en: "Live API check" },
        "Проверить API": { uk: "Перевірити API", en: "Check API" },
        "Активная модель по умолчанию": { uk: "Активна модель за замовчуванням", en: "Default active model" },
        "Проверка моделей…": { uk: "Перевірка моделей…", en: "Checking models…" },
        "Веб-поиск": { uk: "Веб-пошук", en: "Web search" },
        "Автоматически искать свежую информацию, форумы и источники в интернете.": { uk: "Автоматично шукати свіжу інформацію, форуми та джерела в інтернеті.", en: "Automatically search fresh web sources, forums, and references." },
        "Память других диалогов": { uk: "Пам’ять інших діалогів", en: "Cross-chat memory" },
        "Передавать модели контекст до трёх недавних чатов для связности ответов.": { uk: "Передавати моделі контекст до трьох недавніх чатів для зв’язності відповідей.", en: "Share context from up to three recent chats for continuity." },
        "Постоянная заметка памяти": { uk: "Постійна нотатка пам’яті", en: "Long-term memory note" },
        "Персональные инструкции, имя и предпочтения, которые модель помнит всегда.": { uk: "Персональні інструкції, ім’я та вподобання, які модель пам’ятає завжди.", en: "Personal instructions, name, and preferences the model always remembers." },
        "Контекст из прошлых диалогов": { uk: "Контекст із минулих діалогів", en: "Cross-chat context" },
        "Использовать факты из других чатов для более точных ответов.": { uk: "Використовувати факти з інших чатів для точніших відповідей.", en: "Use context from past chats for more accurate answers." },
        "Постоянная память": { uk: "Постійна пам’ять", en: "Long-term memory" },
        "Заметка, которую Forma помнит в каждом диалоге.": { uk: "Нотатка, яку Forma пам’ятає в кожному діалозі.", en: "Personal note that Forma remembers across every chat." },
        "Открыть": { uk: "Відкрити", en: "Open" },
        "Очистить все диалоги и файлы": { uk: "Очистити всі діалоги та файли", en: "Clear all chats and files" },
        "Удалить всю историю чатов и прикреплённые файлы из этого аккаунта.": { uk: "Видалити всю історію чатів і прикріплені файли з цього акаунта.", en: "Delete all chat history and attached files from this account." },
        "Очистить": { uk: "Очистити", en: "Clear" },
        "Импульс": { uk: "Імпульс", en: "Pulse" },
        "Сброс вида": { uk: "Скинути вигляд", en: "Reset view" },
        "Вращай мышкой · Колёсико — зум · Клик — импульс": { uk: "Обертай мишею · Коліщатко — зум · Клік — імпульс", en: "Drag to rotate · Scroll to zoom · Click to pulse" },
        "Вращайте мышью · Наведите или нажмите на узел для просмотра памяти": { uk: "Обертайте мишею · Наведіть або натисніть на вузол для перегляду пам’яті", en: "Drag to rotate · Hover or tap a node to inspect memory" },

        // Dialogs (Memory, Rename, Delete, Account, Attachment)
        "Память Forma": { uk: "Пам’ять Forma", en: "Forma Memory" },
        "ИИ автоматически записывает сюда свои наблюдения о тебе, твоих интересах и предпочтениях. Ты можешь в любой момент дополнить или отредактировать этот текст.": { uk: "ШІ автоматично записує сюди свої спостереження про тебе, твої інтереси та вподобання. Ти можеш у будь-який момент доповнити або відредагувати цей текст.", en: "AI automatically records observations about your interests and preferences here. You can edit or add to this note anytime." },
        "Пока пусто — по мере общения Forma сама опишет твои интересы, проекты и стиль, а ты сможешь всё подправить.": { uk: "Поки порожньо — під час спілкування Forma сама опише твої інтереси, проєкти й стиль, а ти зможеш усе підправити.", en: "Empty for now — as you chat, Forma will describe your interests, projects, and style here." },
        "Собрать из всех диалогов": { uk: "Зібрати з усіх діалогів", en: "Rebuild from all chats" },
        "Отмена": { uk: "Скасувати", en: "Cancel" },
        "Сохранить": { uk: "Зберегти", en: "Save" },
        "Переименовать диалог": { uk: "Перейменувати діалог", en: "Rename chat" },
        "Название диалога": { uk: "Назва діалогу", en: "Chat title" },
        "Удалить диалог?": { uk: "Видалити діалог?", en: "Delete chat?" },
        "Это действие невозможно отменить.": { uk: "Цю дію неможливо скасувати.", en: "This action cannot be undone." },
        "С возвращением": { uk: "З поверненням", en: "Welcome back" },
        "Войдите, чтобы открыть свои диалоги и настройки.": { uk: "Увійдіть, щоб відкрити свої діалоги та налаштування.", en: "Sign in to access your chats and settings." },
        "Создай аккаунт": { uk: "Створи акаунт", en: "Create your account" },
        "Аккаунт и данные Forma хранятся локально на этом компьютере.": { uk: "Акаунт і дані Forma зберігаються локально на цьому комп’ютері.", en: "Your Forma account and data are stored locally on this computer." },
        "Нажми, чтобы войти": { uk: "Натисни, щоб увійти", en: "Click to sign in" },
        "Гостевой режим — войти в аккаунт": { uk: "Гостьовий режим — увійти в акаунт", en: "Guest mode — sign in" },
        "Электронная почта": { uk: "Електронна пошта", en: "Email" },
        "Пароль": { uk: "Пароль", en: "Password" },
        "не менее 10 символов": { uk: "не менше 10 символів", en: "at least 10 characters" },
        "Показать пароль": { uk: "Показати пароль", en: "Show password" },
        "Скрыть пароль": { uk: "Приховати пароль", en: "Hide password" },
        "Впервые здесь?": { uk: "Вперше тут?", en: "New here?" },
        "Создать аккаунт": { uk: "Створити акаунт", en: "Create account" },
        "Имя пользователя": { uk: "Ім’я користувача", en: "Username" },
        "Дата рождения": { uk: "Дата народження", en: "Date of birth" },
        "Данные хранятся локально на этом компьютере. Пароль сохраняется только в виде криптографического хеша.": { uk: "Дані зберігаються локально на цьому комп’ютері. Пароль зберігається лише у вигляді криптографічного хешу.", en: "Data is stored locally on this machine. Your password is stored only as a cryptographic hash." },
        "Уже есть аккаунт?": { uk: "Вже є акаунт?", en: "Already have an account?" },
        "Продолжить без аккаунта": { uk: "Продовжити без акаунта", en: "Continue as guest" },
        "Только обычный текстовый чат. Без кода, таблиц, файлов и изображений.": { uk: "Лише звичайний текстовий чат. Без коду, таблиць, файлів і зображень.", en: "Text chat only. No code execution, tables, files, or images." },
        "Закрыть окно входа": { uk: "Закрити вікно входу", en: "Close sign-in dialog" },
        "Настроим Forma": { uk: "Налаштуємо Forma", en: "Set up Forma" },
        "Ответь на несколько вопросов — и Forma подстроится под тебя.": { uk: "Дай відповідь на кілька запитань — і Forma підлаштується під тебе.", en: "Answer a few quick questions so Forma can adapt to you." },
        "Прогресс опроса": { uk: "Прогрес опитування", en: "Onboarding progress" },
        "Как тебе удобнее получать ответы?": { uk: "Як тобі зручніше отримувати відповіді?", en: "How do you prefer responses?" },
        "Коротко и по делу": { uk: "Коротко й по суті", en: "Concise & direct" },
        "Только главное, без лишних деталей": { uk: "Тільки головне, без зайвих деталей", en: "Key points only, no fluff" },
        "Подробно": { uk: "Детально", en: "Detailed" },
        "С объяснениями и примерами": { uk: "З поясненнями та прикладами", en: "With explanations & examples" },
        "Что тебе интереснее всего?": { uk: "Що тобі найцікавіше?", en: "What interests you most?" },
        "Разработка": { uk: "Розробка", en: "Development" },
        "Код, технологии и проекты": { uk: "Код, технології та проєкти", en: "Code, tech, and projects" },
        "Обучение": { uk: "Навчання", en: "Learning" },
        "Разбираться в новых темах": { uk: "Розбиратися в нових темах", en: "Exploring new topics" },
        "Творчество": { uk: "Творчість", en: "Creative" },
        "Идеи и вдохновение": { uk: "Ідеї та натхнення", en: "Ideas & inspiration" },
        "Работа": { uk: "Робота", en: "Work" },
        "Задачи и продуктивность": { uk: "Задачі та продуктивність", en: "Tasks & productivity" },
        "Какой у тебя опыт в технических темах?": { uk: "Який у тебе досвід у технічних темах?", en: "What is your technical experience?" },
        "Пока начинаю": { uk: "Поки починаю", en: "Beginner" },
        "Объясняй простыми словами": { uk: "Пояснюй простими словами", en: "Explain in simple terms" },
        "Уже есть опыт": { uk: "Вже є досвід", en: "Intermediate" },
        "Знаю основы, хочу двигаться дальше": { uk: "Знаю основи, хочу рухатися далі", en: "Know the basics, ready for more" },
        "Уверенный уровень": { uk: "Впевнений рівень", en: "Advanced" },
        "Можно глубже и технически точнее": { uk: "Можна глибше й технічно точніше", en: "Go deeper and stay technical" },
        "На каком языке общаться?": { uk: "Якою мовою спілкуватися?", en: "Which language should Forma use?" },
        "Отвечай по-русски": { uk: "Відповідай російською", en: "Reply in Russian" },
        "Как я пишу": { uk: "Як я пишу", en: "Match my language" },
        "Подстраивайся под язык сообщения": { uk: "Підлаштовуйся під мову повідомлення", en: "Match the language of my message" },
        "Назад": { uk: "Назад", en: "Back" },
        "Пропустить": { uk: "Пропустити", en: "Skip" },
        "Завершить": { uk: "Завершити", en: "Finish" },
        "Не удалось выполнить запрос.": { uk: "Не вдалося виконати запит.", en: "Request failed." },
        "Закрыть": { uk: "Закрити", en: "Close" },
        "На весь экран": { uk: "На весь екран", en: "Fullscreen" },
        "Уменьшить": { uk: "Зменшити", en: "Zoom out" },
        "Увеличить": { uk: "Збільшити", en: "Zoom in" },
        "Предпросмотр изображения недоступен.": { uk: "Попередній перегляд зображення недоступний.", en: "Image preview unavailable." }
    };

    const DYNAMIC_PATTERNS = [
        {
            re: /^Вопрос (\d+) из (\d+)$/,
            uk: (_, a, b) => `Питання ${a} з ${b}`,
            en: (_, a, b) => `Question ${a} of ${b}`
        },
        {
            re: /^(\d+) узлов · (\d+) связей · (\d+) импульсов$/,
            uk: (_, a, b, c) => `${a} вузлів · ${b} зв’язків · ${c} імпульсів`,
            en: (_, a, b, c) => `${a} nodes · ${b} links · ${c} pulses`
        },
        {
            re: /^Доступно и проверено: (\d+)(?: из (\d+))? рабочих моделей\.$/,
            uk: (_, a, b) => `Доступно і перевірено: ${a}${b ? ` з ${b}` : ""} робочих моделей.`,
            en: (_, a, b) => `Available & verified: ${a}${b ? ` of ${b}` : ""} working models.`
        },
        {
            re: /^Активная модель: (.+) \(проверено API\)$/,
            uk: (_, m) => `Активна модель: ${m} (перевірено API)`,
            en: (_, m) => `Active model: ${m} (API verified)`
        },
        {
            re: /^Переключаю на (.+)…$/,
            uk: (_, m) => `Перемикаю на ${m}…`,
            en: (_, m) => `Switching to ${m}…`
        },
        {
            re: /^Модель: (.+) · Режим: (.+)$/,
            uk: (_, m, s) => `Модель: ${m} · Режим: ${s}`,
            en: (_, m, s) => `Model: ${m} · Mode: ${s}`
        },
        {
            re: /^Диалог (\d+)$/,
            uk: (_, n) => `Діалог ${n}`,
            en: (_, n) => `Chat ${n}`
        },
        {
            re: /^(\d+) мс$/,
            uk: (_, n) => `${n} мс`,
            en: (_, n) => `${n} ms`
        }
    ];

    function translateDynamic(trimmed, lang) {
        if (lang === "ru") return trimmed;
        for (const item of DYNAMIC_PATTERNS) {
            const match = trimmed.match(item.re);
            if (match) return item[lang](...match);
        }
        return null;
    }

    const nodeOriginalMap = new WeakMap();
    const attrOriginalMap = new WeakMap();
    const ATTRS = ["placeholder", "title", "aria-label"];
    let observer = null;
    let scheduled = false;

    function getSavedLang() {
        const raw = localStorage.getItem(LANG_KEY);
        return SUPPORTED.includes(raw) ? raw : "ru";
    }

    function isProtectedElement(el) {
        if (!el) return true;
        return Boolean(el.closest(
            ".message-text, .ag-thought-body, .chat-title, .sidebar-file-meta strong, .sidebar-file-meta small, pre, code, textarea, input, script, style"
        ));
    }

    function translateTextNode(node, lang) {
        if (!node || node.nodeType !== Node.TEXT_NODE) return;
        const parent = node.parentElement;
        if (!parent || isProtectedElement(parent)) return;

        let originalRu = nodeOriginalMap.get(node);
        if (originalRu === undefined) {
            const raw = node.nodeValue || "";
            const trimmed = raw.trim();
            if (!trimmed || (!PHRASES[trimmed] && !translateDynamic(trimmed, "en"))) return;
            originalRu = raw;
            nodeOriginalMap.set(node, originalRu);
        }

        const trimmedRu = originalRu.trim();
        const entry = PHRASES[trimmedRu];
        const target = lang === "ru"
            ? trimmedRu
            : (entry ? (entry[lang] || trimmedRu) : (translateDynamic(trimmedRu, lang) || trimmedRu));
        const leading = originalRu.match(/^\s*/)?.[0] || "";
        const trailing = originalRu.match(/\s*$/)?.[0] || "";
        const nextVal = leading + target + trailing;
        if (node.nodeValue !== nextVal) {
            node.nodeValue = nextVal;
        }
    }

    function translateElementAttrs(el, lang) {
        if (!el || el.nodeType !== Node.ELEMENT_NODE) return;
        if (el.closest(".message-text, pre, code, script, style")) return;
        let origAttrs = attrOriginalMap.get(el);
        for (const attr of ATTRS) {
            if (!el.hasAttribute(attr)) continue;
            let orig = origAttrs?.[attr];
            if (orig === undefined) {
                const val = (el.getAttribute(attr) || "").trim();
                if (!val || !PHRASES[val]) continue;
                if (!origAttrs) {
                    origAttrs = {};
                    attrOriginalMap.set(el, origAttrs);
                }
                orig = val;
                origAttrs[attr] = orig;
            }
            const entry = PHRASES[orig];
            if (!entry) continue;
            const next = lang === "ru" ? orig : (entry[lang] || orig);
            if (el.getAttribute(attr) !== next) el.setAttribute(attr, next);
        }
    }

    function translateTree(root, lang) {
        if (!root) return;
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
        let cur = root;
        while (cur) {
            if (cur.nodeType === Node.TEXT_NODE) translateTextNode(cur, lang);
            else if (cur.nodeType === Node.ELEMENT_NODE) translateElementAttrs(cur, lang);
            cur = walker.nextNode();
        }
    }

    function applyLanguage(lang) {
        const safeLang = SUPPORTED.includes(lang) ? lang : "ru";
        document.documentElement.lang = safeLang;
        localStorage.setItem(LANG_KEY, safeLang);

        if (observer) observer.disconnect();
        translateTree(document.body, safeLang);
        document.querySelectorAll("[data-lang-choice]").forEach((btn) => {
            btn.classList.toggle("active", btn.dataset.langChoice === safeLang);
        });
        if (observer) {
            observer.observe(document.body, { childList: true, subtree: true, characterData: true });
        }
        window.dispatchEvent(new CustomEvent("forma:language-changed", { detail: { lang: safeLang } }));
    }

    function scheduleTranslate() {
        if (scheduled) return;
        scheduled = true;
        requestAnimationFrame(() => {
            scheduled = false;
            const lang = getSavedLang();
            if (observer) observer.disconnect();
            translateTree(document.body, lang);
            if (observer) {
                observer.observe(document.body, { childList: true, subtree: true, characterData: true });
            }
        });
    }

    observer = new MutationObserver(scheduleTranslate);

    document.querySelectorAll("[data-lang-choice]").forEach((btn) => {
        btn.addEventListener("click", () => applyLanguage(btn.dataset.langChoice));
    });

    window.formaGetLang = getSavedLang;
    window.formaSetLang = applyLanguage;
    window.formaT = (ruText) => {
        const lang = getSavedLang();
        if (lang === "ru") return ruText;
        return PHRASES[ruText]?.[lang] || ruText;
    };

    applyLanguage(getSavedLang());
})();
