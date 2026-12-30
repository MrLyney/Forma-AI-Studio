## Forma AI Studio v2.6.0

[Открыть Forma](https://forma-ai-studio.oakyak32.chatgpt.site) · [Все изменения с v2.5.0](https://github.com/MrLyney/Forma-AI-Studio/compare/v2.5.0...v2.6.0)

### Когнитивные рассуждения и самопроверка ИИ

- **Параллельные гипотезы (`generateParallelHypotheses` в `src/services/llm-service.js`)**: сложные вопросы анализируются сразу двумя независимыми ветками рассуждений (`ВЕТКА А` и `ВЕТКА Б`) с распределением вызовов по разным слотам пула API-ключей (`runWithKeyPool(..., { slotOffset })`), чтобы находить альтернативные подходы и слабые места без лишних задержек.
- **Скрытый редактор-критик (`critiqueAndReviseDraft`)**: перед финальной выдачей черновой ответ при необходимости сверяется с подтверждёнными источниками на критические неточности (`hasCriticalIssue`, `flawSummary`) и автоматически корректируется.
- **Автоматические вычисления после поиска (`needsPostSearchMath` в `src/server/app.js`)**: при сравнении цифр, процентов, курсов и разницы показателей модель автоматически вызывает песочницу `calculate_math` вместо приблизительного подсчёта в тексте.

### Глубокое исследование, 2-hop переходы и визуальный OCR

- **2-hop переход по первоисточникам (`src/services/deep-research.js`)**: пайплайн распознаёт ссылки на официальные релизы и списки изменений внутри новостных/обзорных страниц и дооткрывает первоисточник.
- **Кросс-язычное сопровождение кириллических запросов**: для чисто русскоязычных и украиноязычных запросов формируется англоязычный запрос-компаньон (релизы, характеристики, системные требования, обзоры), чтобы не терять официальную документацию.
- **Детектор конфликтов источников (`detectSourceConflicts`, `src/services/citation-engine.js`)**: сопоставляет даты и доверие источников, добавляет в контекст блок `[CONFLICT_ANALYSIS]` и поле `conflicts` (`topic`, `older_or_weak`, `newer_or_strong`, `winner_source_id`) в `FACT_EXTRACTION_SCHEMA`, явно объясняя расхождения между старыми и актуальными публикациями.
- **Визуальный OCR по найденным материалам (`inspectSearchVisualEvidence`)**: умеет извлекать данные из таблиц и инфографики со скриншотов в поисковой выдаче.

### Долгая память и кросс-чатный индекс (Mini-RAG)

- **Индексация сути диалогов (`indexChatMemorySummary`)**: для чатов строится компактный индекс `memoryIndex` (`summary`, `tags`, `entities`), который ускоряет и уточняет кросс-чатный поиск и генерацию кликабельных ссылок на прошлые диалоги (`#forma-chat=...`).
- **Тихое сжатие длинных переписок (`compactConversationHistory`)**: когда число сообщений в диалоге превышает `16`, ранняя часть автоматически сжимается в скрытый рабочий конспект (`compactedSummary`), сохраняя принятые решения и факты без переполнения контекста.

### Тесты, синхронизация и инфраструктура релиза

- **Расширенное тестирование (`test/research-engine.test.js`)**: добавлен комплексный тест `53` на все 9 когнитивных и исследовательских подсистем (`generateParallelHypotheses`, `critiqueAndReviseDraft`, `needsPostSearchMath`, 2-hop ссылки, кросс-язычный поиск, `detectSourceConflicts`, `inspectSearchVisualEvidence`, `indexChatMemorySummary`, `compactConversationHistory`).
- **Сверка с `hosted/`**: общие UI-скрипты, стили, диалоги и профили голосов проверяются через `npm run sync:check`, поисковые движки Node.js и `hosted/` остаются разделёнными в соответствии с [AGENTS.md](AGENTS.md).
- **Обновление версий и релиза**: обновлены версии пакетов и lock-файлов (`package.json`, `package-lock.json`, `hosted/package.json`, `hosted/package-lock.json`) до `2.6.0`.

### Включённый коммит

- [`c04a395`](https://github.com/MrLyney/Forma-AI-Studio/commit/c04a3957316e81830c070171ad398f3742cb53fa) feat: cognitive reasoning, 2-hop cross-lingual search, conflict detection, visual OCR, and silent memory

---

## Forma AI Studio v2.5.0

[Открыть Forma](https://forma-ai-studio.oakyak32.chatgpt.site) · [Все изменения с v2.2.0](https://github.com/MrLyney/Forma-AI-Studio/compare/v2.2.0...v2.5.0)

### Голос и персонализация

- Локальный сервер и сайт используют шесть общих голосовых профилей. Для каждого задан свой голос и манера речи. Маршрут `/api/voice/speak` проверяет доступ и ограничивает частоту запросов. При недоступности синтеза Gemini используется голос браузера. Его звучание зависит от системы.
- Исправлены распознавание русской, украинской и английской речи, запуск озвучки по событию `reply_ready`, перебивание и защита от повторного захвата звука микрофоном.
- Добавлены аватары ассистентов и круговая обрезка собственной фотографии с перетаскиванием, масштабированием и поворотом.
- Из TXT с собственными сообщениями можно создать профиль стиля для следующих диалогов и вернуть обычный стиль по просьбе. На сайте вход через Google, GitHub и Discord зависит от настройки провайдеров.

### Диалоги и файлы

- Мини-чат показывает переписку, поле ввода, начало нового диалога и ход поиска. Для плавающего окна нужен Document Picture-in-Picture или разрешение открыть отдельное окно. Автоматический показ зависит от браузера.
- У обычных чатов отдельные черновики. Обновлены оформление инкогнито, группировка истории по времени и отмена удаления в течение шести секунд.
- Поиск по доступной переписке возвращает ссылки на прошлые чаты. На боковой панели можно посмотреть ключевые факты диалога, скопировать их и открыть краткий обзор при наведении.
- Gemini предлагает до трёх продолжений по вопросу и ответу. Варианты ответа меняются до завершения сохранения. Исправлены ширина сообщения пользователя и отступы после повторной генерации.
- Восстановлен просмотр изображений, кода и текста. В списке вложений видны дата и размер, когда они известны. Сохранён визуальный контекст уточнений, изображения в ответах приближаются внутри рамки.
- Длинные блоки кода в старых ответах сворачиваются. Для кода и таблиц доступны поиск и масштабирование. Добавлены длительность роликов, подсветка фоновых точек у курсора и автоматический перевод элементов интерфейса.
- `Alt+Z` включает режим фокусировки, `Ctrl+/` открывает подсказки по клавишам, `Ctrl+K` запускает поиск.

### Canvas

- Ассистент учитывает выбранную модель, задачу, файлы и вставленные снимки экрана. Большие вставки превращаются в TXT при повышенном пороге. Итог работы содержит сводку правок и уточнения при необходимости.
- Точечные многострочные правки показывают удалённые и добавленные строки вместе. Изменения автоматически сохраняются после патча, доступны предыдущие редакции.
- В редакторе появились подсветка синтаксиса, номера строк, образцы цветов, поиск и замена, отдельное окно и изменение ширины за край панели. Ошибки консоли предпросмотра можно передать ассистенту для исправления.

### Поиск и проверка источников

- Локальная версия сохраняет поисковый движок Antigravity. Уточнены выбор сущности по контексту, поиск игр в Steam, Google Play и App Store, отбор официальных трейлеров и фильтрация посторонних иллюстраций и недоступных видео.
- В обеих версиях ограничено время ожидания поиска и проверки. Сайт сохраняет свою маршрутизацию запросов, проверку дат, чисел и цитат по страницам, работу со списками и уточнениями. Ссылки на источники доступны по ходу ответа. Проверка снижает риск ошибок, но не гарантирует точность.

### Сборка и совместная работа

- Общие скрипты, стили, диалоги и профили голосов сверяются командой `npm run sync:check`. Для переноса из корня проекта в `hosted/` служит `npm run sync:site`. Сначала проверьте локальные изменения. Команда останавливается при конфликте с несохранёнными в Git правками целевых файлов.
- В `AGENTS.md` и `GEMINI.md` описан порядок совместной работы через main. Серверные маршруты, авторизация и поисковые движки остаются раздельными. Для сайта сохраняйте настройки существующего проекта и секреты вне Git.
- Обновлены версии пакета и lock-файла, проверка доступности Chromium и тесты. Запускайте `npm test` из корня, проверки сайта выполняйте отдельно в `hosted/`. Тест голосов проверяет выбор профиля и запросы к синтезатору. Для оценки звучания нужен работающий провайдер.

### Коммиты до объединения

- [`d175c02`](https://github.com/MrLyney/Forma-AI-Studio/commit/d175c0211608b9ea4f85baa83ed8f958f9145d22) fix: restore reliable 3-lang SpeechRecognition, 3F/3M human voices, and 3D incognito UI
- [`716d5ad`](https://github.com/MrLyney/Forma-AI-Studio/commit/716d5ad574f3068d4fca5f5091bb19fea78ae13a) fix: instant reply_ready TTS, clean Canvas UI, chat-model Canvas AI, and edge resizer
- [`bc5aa66`](https://github.com/MrLyney/Forma-AI-Studio/commit/bc5aa6678e3938502e23319ecc2e616701a7933d) feat: surgical multi-line Canvas edits and interleaved hunk diff view
- [`f48bce7`](https://github.com/MrLyney/Forma-AI-Studio/commit/f48bce76bcd612e99b7dbee2153a70a4bd2e0b41) feat: smarter creative Canvas AI with reasoning & showcase screenshots
- [`6a6391d`](https://github.com/MrLyney/Forma-AI-Studio/commit/6a6391df84bca45fc587ed5ac5ebc61c41588c9a) Upgrade Canvas AI and main assistant intelligence, routing, and strict instruction compliance
- [`f472a27`](https://github.com/MrLyney/Forma-AI-Studio/commit/f472a27c6d9208377f03d285450bc5d435b13614) Sync hosted Forma, improve Canvas task planning and structured replies, document both setups
- [`72dca81`](https://github.com/MrLyney/Forma-AI-Studio/commit/72dca8129a8f008388644bc376ab3e076eaff2b0) Generate contextual follow-ups, retain image context, fix previews and streamline the chat UI
- [`4ded91f`](https://github.com/MrLyney/Forma-AI-Studio/commit/4ded91f8db45d2e79333a79605e6f8ccd5c2f21a) Overhaul web search engine, Google Play/App Store/game grounding, follow-up context, and Canvas code sync
- [`5969a1e`](https://github.com/MrLyney/Forma-AI-Studio/commit/5969a1ea50644d32a8079bee7b00cbc58cde6f2e) Restore exact 72dca81 UI and keep backend-only search and model fixes
- [`357d39a`](https://github.com/MrLyney/Forma-AI-Studio/commit/357d39abcbd2071deffa4aeb62dae98248f452ad) Sync local Forma UI to latest ChatGPT Studio v72 interface and backend hooks
- [`1d14c96`](https://github.com/MrLyney/Forma-AI-Studio/commit/1d14c9690fa0eaa68e54fbdba9d3c667ca4b5747) Fix mini-chat composer layout and add new-dialog welcome preview
- [`d8ff3d1`](https://github.com/MrLyney/Forma-AI-Studio/commit/d8ff3d1b1687e6cc1818053ef8cfcaf55798b548) Add mini-chat header, animated search pills, larger stop icon, and strict research/fact-check deadlines
- [`fd018be`](https://github.com/MrLyney/Forma-AI-Studio/commit/fd018be5a33bab3534454da0e89051ed041f3c36) Port authentic Forma UI into mini-chat without slop/green dot and fix search model timeouts
- [`033c1f3`](https://github.com/MrLyney/Forma-AI-Studio/commit/033c1f35f2648c3737ada9e5a70dd230bbe006d4) Prioritize official Google Play & App Store trailers and filter broken videos and off-topic server images
- [`772ae59`](https://github.com/MrLyney/Forma-AI-Studio/commit/772ae591601a0e8178724f9edb1efadc15d6e4ac) Add cross-chat recall links, side-panel passport/copy/hovercard, Canvas console AI fix + colorful code IDE, and Zen mode
- [`8c31331`](https://github.com/MrLyney/Forma-AI-Studio/commit/8c3133157427ea4d299d1fe16ab90570700c9ccf) Add interactive circular avatar cropper with drag, zoom, and rotation
- [`6bdbe3b`](https://github.com/MrLyney/Forma-AI-Studio/commit/6bdbe3b1e219405e42644c1e03f6c598aa28dbdb) Add collapsible old code blocks, table/code zoom search, undo delete, temporal chat groups, Canvas colors/replace/popout, video durations, and Ctrl+/ shortcuts
- [`0244d40`](https://github.com/MrLyney/Forma-AI-Studio/commit/0244d40a7fbfb4454ce04248bcfb6dcf8cfd383a) Fix user message bubble sizing and newline padding after response regeneration
