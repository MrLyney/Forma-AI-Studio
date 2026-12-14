# Forma AI Studio

![Скриншот проект](https://github.com/MrLyney/Forma-AI-Studio/blob/c2f5a6d266881e872714fcefdeeccede44fa2575/%D0%91%D0%B5%D0%B7%D1%8B%D0%BC%D1%8F%D0%BD%D0%BD%D1%8B%D0%B9.png?raw=true)

Локальный веб-клиент и Express-сервер для работы с Google Gemini API. Написан на Node.js (ESM), Express 5, SQLite (`node:sqlite`) и обычном JS без фронтенд-сборщиков.

## Что умеет

- Потоковые ответы через SSE с отображением хода рассуждений модели.
- Настройка глубины мышления (от `Авто` до `Ultra`) и автопроверка доступных моделей по вашему ключу.
- Интерактивные 3D-фигуры на стартовом экране и 3D-граф моделей в настройках (Three.js).
- Прикрепление файлов и картинок в оригинальном качестве (PDF, DOCX, XLSX, код, изображения), вкладка «Файлы» и контекстное меню по ПКМ.
- Светлые, тёмные и цветные темы оформления.
- Долговременная память ассистента с автообновлением и сбором фактов по истории диалогов.
- Встроенный запуск кода и терминал прямо внутри ответов.
- Локальные аккаунты (пароли на `scrypt`, БД в SQLite) и гостевой режим.

## Быстрый старт

Понадобится **Node.js 22.5+** (из-за встроенного `node:sqlite`).

1. Склонируй репозиторий и поставь пакеты:
   ```bash
   git clone https://github.com/Glieb4ik/Forma-AI-Studio.git
   cd Forma-AI-Studio
   npm install
   ```

2. Получи API-ключ в [Google AI Studio](https://aistudio.google.com/apikey) (`Create API key`), скопируй `.env.example` в `.env` и вставь ключ:
   ```bash
   cp .env.example .env
   ```
   ```env
   GEMINI_API_KEY=AIza...
   GEMINI_MODEL=gemini-3.5-flash-lite
   ```
   При необходимости в `.env` можно также переопределить `HOST` (по умолчанию `127.0.0.1`), `PORT` (по умолчанию `4000`) и `FORMA_ENABLE_LOCAL_EXEC` (при `NODE_ENV=production` локальный запуск кода отключён по умолчанию; для локального режима можно явно задать `true`).

3. Запусти сервер:
   ```bash
   npm start
   ```
   После запуска открой `http://127.0.0.1:4000`. Статус подключения API можно посмотреть в настройках или по адресу `/api/health`.

## Скрипты

- `npm start` — запуск сервера (`node gemini-studio.js`)
- `npm run dev` (или `npm run ai`) — режим разработки с `nodemon` и `browser-sync`
- `npm test` — прогон тестов (`node --test`)

## Основные файлы

- `gemini-studio.js` — сервер на Express, маршруты API, SSE-стриминг и раздача статики
- `file-extractor.js` — парсинг текста и таблиц из документов (PDF, DOCX, XLSX, IPYNB и др.)
- `web-search.js` — роутинг поисковых запросов и проверка ссылок
- `public/` — клиентские скрипты (`gemini-client.js`, `ag-ui.js`, `forma-3d.js`, `settings.js`, `accounts.js`) и стили
- `test/` — модульные тесты

> Файлы `.env`, `/data/` (аккаунты, SQLite и история чатов) и `/uploads/` находятся в `.gitignore` и в репозиторий не попадают.

## Лицензия

[Proprietary — All Rights Reserved](LICENSE)

## Позиционирование продукта

Forma AI Studio
White-label AI Interface
Your AI. Your Brand. Your Platform.

Готовая программная основа для запуска собственного AI-продукта. Подключите свою нейросеть или API, настройте интерфейс под бренд компании и сосредоточьтесь на развитии собственного продукта.

- Custom AI API integration
- Modern conversational interface
- Interactive 3D visualization
- Streaming responses
- Configurable AI experience
- Customizable branding

AI engine is not included. The buyer provides their own model or API.
