<div align="center">

# Forma AI Studio

**Чат с Gemini, в котором можно проверить источник, поправить код и тут же запустить превью.**

[![Latest Release v2.6.0](https://img.shields.io/badge/release-v2.6.0-e5e7eb?style=flat-square&labelColor=111318)](https://github.com/MrLyney/Forma-AI-Studio/releases/tag/v2.6.0)
[![Node.js 22.5+](https://img.shields.io/badge/node-%3E%3D22.5-e5e7eb?style=flat-square&labelColor=111318)](https://nodejs.org/)
[![Express 5](https://img.shields.io/badge/express-5.x-e5e7eb?style=flat-square&labelColor=111318)](https://expressjs.com/)
[![Tests](https://img.shields.io/badge/tests-npm%20test-e5e7eb?style=flat-square&labelColor=111318)](#скрипты-и-проверки)
[![License](https://img.shields.io/badge/license-Proprietary-e5e7eb?style=flat-square&labelColor=111318)](LICENSE)

[**Открыть публичную бету**](https://forma-ai-studio.oakyak32.chatgpt.site/) &nbsp;·&nbsp;
[**Возможности**](#возможности) &nbsp;·&nbsp;
[**Быстрый старт**](#быстрый-старт) &nbsp;·&nbsp;
[**Архитектура**](#устройство-проекта) &nbsp;·&nbsp;
[**История изменений**](#история-изменений)

<br />

<img src="screenshots/01-home-dark.png" alt="Forma AI Studio — главный экран в тёмной теме" width="100%" />

</div>

Хочешь посмотреть, что получилось? [Открой Forma](https://forma-ai-studio.oakyak32.chatgpt.site/) и задай вопрос. В гостевом режиме доступен текстовый чат. Для файлов и Canvas понадобится аккаунт.

Если пришёл за кодом, [локальный сервер](src/server/app.js) и [версия сайта](hosted/) лежат рядом. Интерфейс у них общий, поиск и хранение данных устроены по-разному.

**[Что вошло в v2.6.0](CHANGELOG.md)** · [Все релизы](https://github.com/MrLyney/Forma-AI-Studio/releases)

<h2 id="быстрый-старт"><img src="assets/icons/quickstart.svg" width="22" height="22" align="absmiddle" alt="" /> Быстрый старт</h2>

Требуется **Node.js 22.5+** (для встроенного модуля `node:sqlite`).

1. **Клонируйте репозиторий и установите зависимости:**
   ```bash
   git clone https://github.com/MrLyney/Forma-AI-Studio.git
   cd Forma-AI-Studio
   npm ci
   ```

2. **Скопируйте пример настроек** (в PowerShell используйте `Copy-Item .env.example .env`)
   ```bash
   cp .env.example .env
   ```
   Получите API-ключ в [Google AI Studio](https://aistudio.google.com/apikey) и укажите в `.env`:
   ```env
   GEMINI_API_KEY=AIza...
   GEMINI_MODEL=gemini-3.5-flash-lite
   ```

3. **Запустите студию:**
   ```bash
   npm start
   ```
   После старта откройте в браузере [`http://127.0.0.1:4000`](http://127.0.0.1:4000).

<details>
<summary><b>Дополнительные параметры <code>.env</code> (пул ключей, Supabase, SMTP, внешние поисковики)</b></summary>

| Переменная | Назначение |
| :--- | :--- |
| `GEMINI_API_KEY_2`, `GEMINI_API_KEY_3`, `GEMINI_API_KEYS` | Дополнительные ключи Gemini для переключения между доступными ключами |
| `HOST`, `PORT` | Адрес и порт сервера (по умолчанию `127.0.0.1:4000`) |
| `FORMA_ENABLE_LOCAL_EXEC` | `true` для локального запуска кода на ПК, `false` для публичного хостинга |
| `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` | Подключение облачной базы Supabase (без них используется локальный SQLite/JSON) |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Отправка реальных писем с 6-значными кодами подтверждения |
| `GOOGLE_CSE_API_KEY` + `GOOGLE_CSE_CX`, `SERPER_API_KEY`, `TAVILY_API_KEY`, `EXA_API_KEY`, `BRAVE_SEARCH_API_KEY`, `SEARXNG_URL` | Опциональные провайдеры веб-поиска (базовый поиск работает и без них) |
| `FORMA_CHROME_PATH` | Путь к Chrome/Chromium для рендеринга динамических SPA-страниц через Playwright |

</details>

---


<h2 id="возможности"><img src="assets/icons/features.svg" width="22" height="22" align="absmiddle" alt="" /> Возможности</h2>

<h3><img src="assets/icons/forma-keys.svg" width="21" alt="" /> Как быстро освоиться</h3>

<table>
<tr><td width="44%" align="center"><img src="screenshots/18-history.jpg" alt="Поиск слова fetch внутри сообщения" /></td><td>

**Помнишь кусок сообщения, но забыл название чата?** Нажми <kbd>Ctrl</kbd> + <kbd>K</kbd> и введи пару слов. Под названием появится фрагмент с совпадением.

</td></tr>
<tr><td align="center"><img src="screenshots/15-models.jpg" alt="Выбор модели в гостевом режиме" /></td><td>

**Выбор модели** находится рядом со скрепкой. В гостевом режиме доступен Eco. Список моделей и уровней зависит от доступа.

Часто переключаешь вкладки? Открой мини-чат в шапке диалога. Если браузер поддерживает Picture-in-Picture, окно останется поверх остальных.

</td></tr></table>

После ответа Forma подбирает до трёх действий по содержанию разговора. Вот что она предложила после вопроса о `git fetch` и `git pull`. Кнопка отправляет продолжение в этот же чат. Подсказки приходят отдельным запросом, поэтому основной ответ их не ждёт.

![Варианты продолжения разговора о Git](screenshots/17-followups.jpg)

<details>
<summary>Сочетания клавиш и внешний вид</summary>

Нажми <kbd>Ctrl</kbd> + <kbd>/</kbd>, чтобы открыть эту шпаргалку. <kbd>Alt</kbd> + <kbd>Z</kbd> убирает лишние панели.

![Шпаргалка клавиш чата и Canvas](screenshots/16-shortcuts.jpg)

<p align="center">
  <img src="screenshots/04-settings-appearance.png" alt="Forma AI Studio — настройки внешнего вида, тем и языков" width="100%" />
  <br /><sub><i>Настройки внешнего вида: мгновенное переключение языков (RU / UK / EN), светлой/тёмной темы и цветовых палитр</i></sub>
</p>

</details>

<h3><img src="assets/icons/forma-lens.svg" width="21" alt="" /> Откуда взялся ответ</h3>

Попробуй спросить «Что изменилось в последнем релизе Node.js?» и открой ссылку рядом с утверждением. Для такого вопроса важны и номер версии, и дата. Если страница недоступна или данных мало, проверяй вывод по первоисточнику.

<table>
  <tr>
    <td width="50%" align="center">
      <img src="screenshots/06-chat-research-panel.jpg" alt="Живой веб-поиск, кликабельные источники и боковая панель обзора с галереей" />
      <br /><sub><b>Веб-поиск, бейджи площадок и обзорная панель с 1080p-каруселью</b></sub>
    </td>
    <td width="50%" align="center">
      <img src="screenshots/07-sources-and-followups.jpg" alt="Карточки источников, follow-up подсказки и список проверенных ссылок" />
      <br /><sub><b>Карточки источников, follow-up подсказки и реестр ссылок</b></sub>
    </td>
  </tr>
</table>

<details><summary>Настройки моделей</summary>

<p align="center">
  <img src="screenshots/03-settings-models.png" alt="Настройки моделей, живая проверка Gemini API и переключатель веб-поиска" width="100%" />
  <br /><sub><i>Модели и API: живая проверка доступных моделей Gemini и управление веб-поиском</i></sub>
</p>

</details>

<h3><img src="assets/icons/forma-tools.svg" width="21" alt="" /> От скриншота до работающего превью</h3>

Вставь скриншот в Canvas и напиши, что должно работать. Например, «Сверстай эту карточку. По клику на цену покажи разбивку по месяцам». Запусти превью через <kbd>Ctrl</kbd> + <kbd>Enter</kbd>. Если что-то сломалось, отправь ошибку из консоли ассистенту. Во вкладке изменений видно, какие строки он заменил. Патчи сохраняются автоматически.

<table>
  <tr>
    <td width="50%" align="center">
      <img src="screenshots/13-canvas-ai-preview.png" alt="Canvas · Превью и боковая панель Ассистента Canvas" />
      <br /><sub><b>Canvas · Превью + Ассистент ИИ: живой рендер и диалог</b></sub>
    </td>
    <td width="50%" align="center">
      <img src="screenshots/14-canvas-ai-diff.jpg" alt="Canvas · Изменения: построчный diff правок от Ассистента ИИ" />
      <br /><sub><b>Canvas · Изменения: построчный hunk-diff с принятием и откатом</b></sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="screenshots/10-mermaid-diagram.png" alt="Векторная SVG-диаграмма Mermaid в ответе ассистента" />
      <br /><sub><b>SVG-диаграммы Mermaid с открытием в Canvas и экспортом</b></sub>
    </td>
    <td width="50%" align="center">
      <img src="screenshots/11-comparison-table-csv.jpg" alt="Сравнительная таблица в ответе и экспорт в CSV" />
      <br /><sub><b>Сравнительные таблицы с выгрузкой в CSV (UTF-8 BOM)</b></sub>
    </td>
  </tr>
</table>

<h3><img src="assets/icons/forma-speech.svg" width="21" alt="" /> Голос и свой стиль</h3>

Наушники рядом с отправкой открывают голосовой диалог. Есть шесть профилей. Если синтез Gemini недоступен, звучание зависит от голосов в системе.

Чтобы настроить стиль, прикрепи TXT со своими сообщениями и попроси Forma перенять манеру общения. Перед загрузкой убери чужую переписку и личные данные. Вернуться к обычным ответам можно просьбой сбросить стиль.

<h3><img src="assets/icons/forma-layers.svg" width="21" alt="" /> Память и аккаунт</h3>

В настройках можно посмотреть, что Forma запомнила. Для разговора без сохранения истории открой временный чат рядом с кнопкой нового диалога.

<details><summary>Показать граф памяти и настройки профиля</summary>

<p align="center">
  <img src="screenshots/12-settings-neural-3d.png" alt="3D-граф долговременной памяти Нейросвязь на Three.js" width="100%" />
  <br /><sub><i>«Нейросвязь»: интерактивный 3D-граф диалогов и долговременной памяти на Three.js</i></sub>
</p>

<table>
  <tr>
    <td width="50%" align="center">
      <img src="screenshots/02-auth-login.png" alt="Окно авторизации, регистрации и гостевого режима Forma AI Studio" />
      <br /><sub><b>Авторизация, регистрация и гостевой вход</b></sub>
    </td>
    <td width="50%" align="center">
      <img src="screenshots/05-settings-account.png" alt="Настройки аккаунта, смена профиля, почты и пароля" />
      <br /><sub><b>Управление аккаунтом и безопасностью</b></sub>
    </td>
  </tr>
</table>

</details>

### Ещё 19 экранов Forma

Снимки сделаны на тестовом аккаунте. Нажми на картинку, чтобы рассмотреть детали.

<details>
<summary><b>Чат, файлы и голос</b></summary>

<table>
  <tr>
    <td width="33%" align="center"><a href="screenshots/studio-voice.jpg"><img src="screenshots/studio-voice.jpg" alt="Голосовой чат" /></a><br /><sub>Голосовой чат</sub></td>
    <td width="33%" align="center"><a href="screenshots/studio-models.jpg"><img src="screenshots/studio-models.jpg" alt="Выбор модели" /></a><br /><sub>Выбор модели</sub></td>
    <td width="33%" align="center"><a href="screenshots/studio-attach.jpg"><img src="screenshots/studio-attach.jpg" alt="Вложения" /></a><br /><sub>Вложения</sub></td>
  </tr>
  <tr>
    <td width="33%" align="center"><a href="screenshots/studio-files.jpg"><img src="screenshots/studio-files.jpg" alt="Файлы диалогов" /></a><br /><sub>Файлы диалогов</sub></td>
    <td width="33%" align="center"><a href="screenshots/studio-image.jpg"><img src="screenshots/studio-image.jpg" alt="Просмотр изображения" /></a><br /><sub>Просмотр изображения</sub></td>
    <td width="33%" align="center"><a href="screenshots/studio-private.jpg"><img src="screenshots/studio-private.jpg" alt="Инкогнито" /></a><br /><sub>Инкогнито</sub></td>
  </tr>
</table>
</details>

<details>
<summary><b>Canvas и код</b></summary>

<table>
  <tr>
    <td width="50%" align="center"><a href="screenshots/studio-code.jpg"><img src="screenshots/studio-code.jpg" alt="Редактор" /></a><br /><sub>Редактор</sub></td>
    <td width="50%" align="center"><a href="screenshots/studio-assistant.jpg"><img src="screenshots/studio-assistant.jpg" alt="Ассистент Canvas" /></a><br /><sub>Ассистент Canvas</sub></td>
  </tr>
  <tr>
    <td width="50%" align="center"><a href="screenshots/studio-preview.jpg"><img src="screenshots/studio-preview.jpg" alt="Предпросмотр" /></a><br /><sub>Предпросмотр</sub></td>
    <td width="50%" align="center"><a href="screenshots/studio-js.jpg"><img src="screenshots/studio-js.jpg" alt="JavaScript" /></a><br /><sub>JavaScript</sub></td>
  </tr>
</table>
</details>

<details>
<summary><b>Аккаунт, память и настройки</b></summary>

<table>
  <tr>
    <td width="33%" align="center"><a href="screenshots/studio-account.jpg"><img src="screenshots/studio-account.jpg" alt="Аккаунт" /></a><br /><sub>Аккаунт</sub></td>
    <td width="33%" align="center"><a href="screenshots/studio-avatar.jpg"><img src="screenshots/studio-avatar.jpg" alt="Аватар" /></a><br /><sub>Аватар</sub></td>
    <td width="33%" align="center"><a href="screenshots/studio-ai.jpg"><img src="screenshots/studio-ai.jpg" alt="Настройки ИИ" /></a><br /><sub>Настройки ИИ</sub></td>
  </tr>
  <tr>
    <td width="33%" align="center"><a href="screenshots/studio-memory.jpg"><img src="screenshots/studio-memory.jpg" alt="Память" /></a><br /><sub>Память</sub></td>
    <td width="33%" align="center"><a href="screenshots/studio-import.jpg"><img src="screenshots/studio-import.jpg" alt="Импорт" /></a><br /><sub>Импорт</sub></td>
    <td width="33%" align="center"><a href="screenshots/studio-appearance.jpg"><img src="screenshots/studio-appearance.jpg" alt="Внешний вид" /></a><br /><sub>Внешний вид</sub></td>
  </tr>
</table>
</details>

<details>
<summary><b>Светлая тема, фокус и мобильная версия</b></summary>

<table>
  <tr>
    <td width="33%" align="center"><a href="screenshots/studio-light.jpg"><img src="screenshots/studio-light.jpg" alt="Светлая тема" /></a><br /><sub>Светлая тема</sub></td>
    <td width="33%" align="center"><a href="screenshots/studio-zen.jpg"><img src="screenshots/studio-zen.jpg" alt="Фокус" /></a><br /><sub>Фокус</sub></td>
    <td width="33%" align="center"><a href="screenshots/studio-mobile.jpg"><img src="screenshots/studio-mobile.jpg" alt="На телефоне" /></a><br /><sub>На телефоне</sub></td>
  </tr>
</table>
</details>

<h2 id="устройство-проекта"><img src="assets/icons/structure.svg" width="22" height="22" align="absmiddle" alt="" /> Устройство проекта</h2>

| Задача | С чего начать |
| --- | --- |
| Изменить чат | [Скрипты](public/scripts/) и [стили](public/styles/) |
| Разобраться с поиском | [Node.js](src/utils/web-search.js) · [Сайт](hosted/web-search.js) |
| Изменить инструкции модели | [Локальный сервис](src/services/llm-service.js) · [Сервис сайта](hosted/services/llm-service.js) |
| Проверить правку Canvas | [Тесты Canvas](test/canvas-brief.test.js) |
| Перенести общие изменения в сайт | [Порядок синхронизации](AGENTS.md) |

### Что происходит при поиске

Если два одинаковых запроса приходят одновременно, Forma выполняет поиск один раз. Сравниваются полный запрос и параметры поиска. У вопросов про свежие события срок хранения результата короче.

В [веб-версии](hosted/services/retrieval.js) обычный поиск может закончиться раньше, если уже есть подходящие страницы с разных сайтов, включая профильный источник. Для свежих новостей и перепроверки после поправки пользователя это сокращение отключено. Разные числа в двух статьях сами по себе ещё ничего не доказывают. Перед ответом модель получает подсказку сверить даты, единицы измерения и предмет сравнения.

### <a id="скрипты-и-проверки"></a>Скрипты и проверки

| Команда | Назначение |
| :--- | :--- |
| `npm start` | Запуск продакшен-сервера (`node src/server/app.js`) |
| `npm run dev` / `npm run ai` | Режим разработки с автоперезагрузкой (`nodemon` + `browser-sync`) |
| `npm test` | Модульные и интеграционные тесты локального сервера |
| `npm run sync:check` | Показать расхождения интерфейса и голосовых профилей |
| `npm run sync:site` | Перенести общие файлы в hosted/ после проверки локальных изменений |

Для проверки сайта отдельно выполни команды из корня репозитория.


```sh
cd hosted
npm ci
npm run build
node tests/canvas.mjs
node tests/interface.mjs
node tests/search.mjs
```

Для развёртывания веб-версии нужны собственные настройки хостинга, хранилища и серверные ключи. Сборка сама по себе ничего не публикует.


### Документация

- [**Архитектура (ai-docs/architecture.md)**](ai-docs/architecture.md) — потоки данных `UI → Express → LLM → SSE`, изоляция песочницы и модель угроз.
- [**Справочник API (ai-docs/api.md)**](ai-docs/api.md) — REST-эндпоинты, SSE-события и контракты ошибок.
- [**Гайд по интеграции (ai-docs/integration.md)**](ai-docs/integration.md) — замена LLM-провайдера, подключение БД и быстрый деплой.

> Локальные секреты и временные файлы (`.env`, `/data/`, `/uploads/`, `node_modules/`) исключены через `.gitignore`.

---

<h2 id="история-изменений"><img src="assets/icons/changelog.svg" width="22" height="22" align="absmiddle" alt="" /> История изменений</h2>

[v2.6.0 и список коммитов](CHANGELOG.md)

<details><summary>Предыдущие версии до v2.2.0 включительно</summary>

### [`v2.2.0`](https://github.com/MrLyney/Forma-AI-Studio/releases/tag/v2.2.0) — Мультиязычный голосовой режим, перебивание (Barge-In) и 6 профилей ИИ

- **Живой голосовой диалог с перебиванием (Barge-In)**: теперь ассистента можно перебивать прямо во время зачитывания ответа — озвучивание (`speechSynthesis`) мгновенно прерывается, а новый вопрос сразу фиксируется и отправляется в чат. Поддерживаются и голосовые стоп-команды (*стоп, хватит, подожди, stop, досить*).
- **Автоматическое распознавание RU / UK / EN**: голосовой чат использует VAD + мультимодальное распознавание Gemini (`POST /api/voice/transcribe` с бесшовным fallback на Web `SpeechRecognition`), автоматически определяет русский, украинский или английский язык речи (включая бейдж `AUTO / RU / UA / EN`), и отвечает на том же языке.
- **6 виртуальных голосовых профилей в настройках**: во вкладке **Настройки → Голос ИИ** доступны персонажи **Аврора, Орион, Лира, Атлас, Солярис и Пульс** с уникальными монохромными SVG-аватарами, настройками тембра/скорости и кнопкой предпрослушивания **«Прослушать»** на активном языке.
- **Иконка голосовых сообщений и защита от дублирования при отмене**: у сообщений, отправленных голосом, справа скраю пузыря отображается иконка звуковой волны (`.message-voice-badge`), а при отмене генерации (`Stop`) исправлены двойные сообщения и зависание микрофона (добавлен `clientAborted`-контроль на сервере, дедупликация в `/api/chats/:id/stop` и автовосстановление слушателя). Версия подтверждена **62 из 62** автотестов.

### [`v2.1.0`](https://github.com/MrLyney/Forma-AI-Studio/releases/tag/v2.1.0) — Canvas AI Assistant, Incognito, Side Comparison, `#` Files & PWA

- **Режим инкогнито и защита лимитов гостя**: кнопка временного диалога рядом с *«Новый диалог»* (не сохраняется в историю и долговременную память), а для гостевого режима принудительно отключены размышление, глубокие циклы поиска и тяжёлые модели.
- **Продвинутый Canvas**: встроенный экономичный **Ассистент Canvas** (`POST /api/canvas/chat`), вкладка **Изменения (Diff)** с подсветкой `+`/`-` строк и кнопками *Принять / Откатить*, перетаскиваемый ресайзер ширины и **Split-режим** *Превью + Код* рядом.
- **Умная адаптация и боковая панель без лишних кнопок**: автоподстройка роли под запрос и тест персонализации (*Код-ревьюер*, *Наставник*, *Редактор*), режим **Сравнения 2 объектов** с автовыбором критериев и таблицей, вертикальная **Хронология (Timeline)** и **Пакетный факт-чек** текста.
- **Удобство работы и PWA**: живой голосовой диалог (hands-free STT → TTS), выбор файлов из чатов и проекта через `#`, разметка скриншотов кистью перед отправкой, перетаскивание папок, сортировка и фильтрация таблиц + экспорт схем в **PNG (`2×`)**, структурированные карточки памяти, импорт историй из ChatGPT/Claude/JSON и приоритетный порядок вкладок настроек (**Аккаунт** первым) + установка как **PWA** (**58 из 58** автотестов).

### [`v2.0.0`](https://github.com/MrLyney/Forma-AI-Studio/releases/tag/v2.0.0) — Full Multilingual UI, Media Showcase & Polish

- **Полная локализация всех новых интерфейсов (RU / UK / EN)**: адаптированы боковые панели *Canvas* (*Превью ↔ Код*, быстрые правки `data-refine-prompt`) и *Обзора*, карточки SVG-диаграмм и графиков (`DIAGRAM` / `CHART`), экспорт таблиц CSV, консоль выполнения кода, меню слэш-команд `/`, контекстные меню, модальные окна смены имени/почты/пароля, поповер лимитов API, follow-up подсказки, уведомления и счётчики 3D-графа «Нейросвязь» (включая живое обновление при смене языка без перезагрузки).
- **Обновлённая галерея документации**: добавлены полноэкранные скриншоты веб-поиска с обзорной боковой панелью и источниками, живого Canvas, Mermaid-схем, CSV-таблиц и 3D-графа «Нейросвязь», актуализирован список функций (**57 из 57** автотестов).

### [`v1.8.0`](https://github.com/MrLyney/Forma-AI-Studio/releases/tag/v1.8.0) — Interactive Canvas, Workspace & Research Suite

- **Интерактивный боковой Canvas**: вкладки *Превью ↔ Код*, редактирование на лету, кнопки быстрого рефакторинга (*Исправить*, *Улучшить UI*, *Адаптив*, *Сократить*), копирование и скачивание файлов.
- **Диаграммы, графики и CSV-экспорт**: векторная SVG-отрисовка **`mermaid`** (flowchart / sequenceDiagram) и **`chart`** (bar / line / pie / doughnut), кнопка скачивания **SVG**, экспорт любой таблицы ответа в **CSV** (UTF-8 BOM для Excel) и контекстные follow-up подсказки после ответа.
- **Ветки ответов и редактирование**: редактирование отправленных запросов с пересчётом истории, перегенерация ответов с переключением веток **`‹ 1 / N ›`**, кнопка озвучивания (TTS) и голосовой ввод.
- **Продуктивность рабочего пространства**: единый поиск **`Ctrl+K`** в сайдбаре сразу по названиям и тексту сообщений, **`/` слэш-команды** с быстрыми шаблонами и выгрузка полной копии диалога файлом по просьбе в чате.
- **Глубокое исследование и математика**: точный калькулятор `calculate_math` в изолированной VM-песочнице, авто-чтение вставленных ссылок (YouTube / GitHub / статьи), улучшенный разбор многовопросных промптов (до 14 подвопросов), приоритизация Markdown-таблиц и пул ротации API-ключей (**56 из 56** автотестов).
- **Удобство интерфейса и боковых панелей**: левая панель плавно сдвигает основной экран без перекрытия и меняет ширину перетаскиванием за правый край (`>= 272px`, сохранение в профиле); сгенерированные описания в боковой панели обзора свободно выделяются и копируются одной кнопкой.

### [`v1.7.0`](https://github.com/Glieb4ik/Forma-AI-Studio/releases/tag/v1.7.0) — Global Research & Chat Update

- **Grounded-пайплайн, свежесть дат и первоисточники**: двухэтапная схема (`FACT_EXTRACTION_SCHEMA` на `temperature: 0.0` → `0 ms` валидатор `validateClaims` → редактор на `temperature: 0.45`), жёсткий фильтр даты публикации и пометка *«Не верифицировано по актуальности»* без свежих источников, приоритет официальных доменов (`bank.gov.ua`, `developer.android.com`, `support.google.com`, `ai.google.dev`, `nodejs.org`), прямая загрузка релизов GitHub (`owner/repo`), курсов НБУ (с расчётом изменения за период) и графика LTS/EOL Node.js, дедупликация и изоляция похожих сущностей.
- **Умный веб-поиск и фильтрация шума**: автовыбор глубины (`Quick` / `Extended` / `Deep`) без ручного переключателя, Gemini Function Calling и URL Context, интеграция Steam Charts / Store / CoinGecko / arXiv / Crossref / Reddit / 55+ форумов, Playwright Chromium для SPA, отсев SEO-клонов, товарных карточек без обсуждений и нераскрытых редиректов `news.google.com`.
- **Медиакарусель и панель обзора**: единая боковая панель с пересказом на языке пользователя, кликабельными бейджами площадок (до 3 уникальных ссылок), каруселью 1080p/4K-кадров и видео-трейлерами Steam / YouTube / Google Play / App Store с полноэкранным просмотром.
- **Интерфейс, предпросмотр файлов и Supabase**: параллельная фоновая генерация в нескольких диалогах, остановка и продолжение ответа, сворачиваемый сайдбар, бесшумная конвертация длинной вставки (`Ctrl+V`) в файл, предпросмотр вложений на всех этапах (ввод, раздумья и стриминг), ротация 3+ ключей Gemini, поддержка Supabase и **52 из 52** пройденных автотестов.

### [`v1.6.0`](https://github.com/MrLyney/Forma-AI-Studio/releases/tag/v1.6.0) — Аккаунты, почта и плавность UI

- Добавлена вкладка **«Аккаунт»** с пошаговой сменой имени, почты и пароля через 6-значный код подтверждения (`mail-service.js` с поддержкой SMTP и локального режима).
- Плавные анимации модальных окон, вкладок, поповеров и кнопки быстрой прокрутки диалога вниз; увеличены отступы в ленте сообщений.
- Переработана долговременная память (хранит только ключевые факты о пользователе), логика Gemini вынесена в отдельный `llm-service.js`, добавлена документация по архитектуре, API и интеграции.

<details>
<summary><b>Ранние релизы: <code>v1.0.0</code> — <code>v1.5.1</code></b></summary>

- **[`v1.5.1`](https://github.com/MrLyney/Forma-AI-Studio/releases/tag/v1.5.1)** — Перенос интерактивного HTML-предпросмотра на изолированный маршрут `/sandbox/preview/:id` (исправлена работа скриптов, форм и консоли под CSP), прямое чтение открытых ссылок, статей и GitHub-репозиториев.
- **[`v1.5.0`](https://github.com/MrLyney/Forma-AI-Studio/releases/tag/v1.5.0)** — Актуальное время/дата и свежий прогноз погоды в ответах, авто-конвертация длинной вставки (`Ctrl+V`) в файл, чтение и сборка файлов до 100 МБ, расширение раннера кода до 25+ языков с облачным fallback.
- **[`v1.4.0`](https://github.com/MrLyney/Forma-AI-Studio/releases/tag/v1.4.0)** — Полная мультиязычность интерфейса (Русский / Українська / English) без перезагрузки страницы, нечёткий поиск по истории и файлам, пакетная очистка чатов.
- **[`v1.3.0`](https://github.com/MrLyney/Forma-AI-Studio/releases/tag/v1.3.0)** — Переход на обновлённую сборку Gemini и оптимизация стабильности.
- **[`v1.2.0`](https://github.com/MrLyney/Forma-AI-Studio/releases/tag/v1.2.0)** — Мобильная и планшетная адаптивность, long-press меню чатов, выбор модели по умолчанию (включая `Авто`), анализ истории для долговременной памяти.
- **[`v1.1.0`](https://github.com/MrLyney/Forma-AI-Studio/releases/tag/v1.1.0)** — Комплексное усиление безопасности: CSP, CSRF-защита, анти-prototype-pollution, многоуровневый rate limiting, изоляция `/uploads/`, WAL-режим SQLite и первые 20 автотестов безопасности.
- **[`v1.0.0`](https://github.com/MrLyney/Forma-AI-Studio/releases/tag/v1.0.0)** — Первый релиз: Express 5 + `node:sqlite`, потоковый вывод SSE, 7 уровней глубины мышления, 3D-визуализация нейронных связей и сцен на Three.js, вкладка «Файлы», 12+ тем и базовый раннер кода.

</details>

---


</details>

<h2 id="лицензия"><img src="assets/icons/license.svg" width="22" height="22" align="absmiddle" alt="" /> Лицензия</h2>

[Proprietary — All Rights Reserved](LICENSE)

