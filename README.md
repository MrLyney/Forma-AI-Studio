<div align="center">

# Forma AI Studio

**От первого вопроса до работающего прототипа в одном диалоге**

Чат с Gemini, веб-поиск с источниками, голосовой режим и редактор кода с живым превью.

[![Версия 2.6.0](https://img.shields.io/badge/version-2.6.0-28334a?style=flat-square&labelColor=101217)](CHANGELOG.md)
[![Node.js](https://img.shields.io/badge/Node.js-24-28334a?style=flat-square&labelColor=101217)](#start)
[![Express](https://img.shields.io/badge/Express-5-28334a?style=flat-square&labelColor=101217)](#architecture)
[![Лицензия](https://img.shields.io/badge/license-proprietary-28334a?style=flat-square&labelColor=101217)](#license)

[**Открыть Forma**](https://forma-ai-studio.oakyak32.chatgpt.site/) · [Галерея](#gallery) · [Запустить у себя](#start) · [Оценить внедрение](#handover)

</div>

Представь, что у тебя в почте лежит файл с продажами за квартал. К встрече нужна таблица, объяснение для команды и страница с результатами. В Forma можно прикрепить файл, проверить расчёт, попросить собрать страницу и открыть её рядом с перепиской. Если на телефоне съехал заголовок, поправь его прямо в превью через ассистента.

[Публичная бета](https://forma-ai-studio.oakyak32.chatgpt.site/) открывается в браузере. Для первого текстового вопроса хватит гостевого режима. Для вложений, Canvas и персональных настроек войди в аккаунт.

<table>
<tr><td width="50%" valign="top">

**Хочу посмотреть продукт**

[Демонстрация](#demo) · [Чат и файлы](#features) · [Canvas](#canvas) · [Поиск](#research) · [Голос и память](#personal) · [Экраны](#gallery)

</td><td width="50%" valign="top">

**Хочу развернуть свою версию**

[Две сборки](#editions) · [Настройка](#config) · [Архитектура](#architecture) · [Данные](#data) · [API](#api) · [Тесты](#tests) · [Передача проекта](#handover)

</td></tr>
</table>

<a id="demo"></a>

## Один файл, три результата

Для демонстрации хватит трёх строк данных. Сохрани их вместе с заголовком в `report.csv` или скопируй прямо в сообщение.

```csv
month,subscriptions
January,240
February,300
March,360
```

### 1. Получить ответ, который легко проверить

> Посчитай прирост подписок в штуках и процентах к предыдущему месяцу. Покажи таблицу и одним предложением объясни, почему в марте процент ниже.

В феврале и марте прибавилось по 60 подписок. В феврале это 60 из 240, или 25%. В марте это 60 из 300, или 20%. Между январём и мартом рост составил 50%. Так за минуту можно проверить и арифметику, и то, как ассистент объясняет разницу между абсолютным и относительным ростом.

![Ответ с расчётом, таблицей и примером JavaScript](screenshots/tour-analysis.jpg)

### 2. Передать цифры коллегам

Таблицу можно скачать в CSV. Если на узком экране неудобно сравнивать строки, переключи таблицу в карточки. Для поиска конкретного месяца разверни таблицу и введи его название в фильтр.

<table>
<tr>
<td width="50%" align="center" valign="top"><a href="screenshots/tour-cards.jpg"><img src="screenshots/tour-cards.jpg" alt="Показатели в карточках" width="100%"></a><br><sub>Показатели в карточках</sub></td>
<td width="50%" align="center" valign="top"><a href="screenshots/tour-filter.jpg"><img src="screenshots/tour-filter.jpg" alt="Фильтр по строкам таблицы" width="100%"></a><br><sub>Фильтр по строкам таблицы</sub></td>
</tr>
</table>

### 3. Превратить отчёт в страницу

> Собери в одном HTML-файле отчёт за квартал. Покажи три значения и процент роста. Без внешних библиотек. На узком экране расположи карточки в один столбец.

Открой HTML-блок кнопкой **Canvas**, переключись на ширину телефона и проверь переносы. Затем выдели элемент в превью или опиши правку в панели ассистента. Перед передачей проверь изменения и исходные числа.

Ниже показан ещё один пример, страница о Марсе. Слева виден результат в браузере, справа тот же проект с запросом к ассистенту и вложенным файлом.

<table>
<tr>
<td width="50%" align="center" valign="top"><a href="screenshots/studio-preview.jpg"><img src="screenshots/studio-preview.jpg" alt="Превью страницы" width="100%"></a><br><sub>Превью страницы</sub></td>
<td width="50%" align="center" valign="top"><a href="screenshots/tour-reference.jpg"><img src="screenshots/tour-reference.jpg" alt="Ассистент с вложением" width="100%"></a><br><sub>Ассистент с вложением</sub></td>
</tr>
</table>

### Что ещё стоит попробовать

| Задача | Пример запроса | Что проверить |
| --- | --- | --- |
| Сравнить технологии | «SQLite или PostgreSQL для приложения на одном компьютере с одним пользователем?» | Рекомендация учитывает нагрузку, резервные копии и простоту установки |
| Проверить свежие данные | «Найди последний стабильный выпуск Python. Укажи дату и ссылку на страницу релиза» | Номер и дата совпадают с сайтом проекта, предварительные сборки отделены |
| Разобрать скриншот | «Опиши видимые элементы. Отдельно перечисли, что по этому кадру установить нельзя» | Наблюдения можно проверить глазами, догадки обозначены |
| Исправить код | «Что произойдёт в функции роста при нулевом начальном значении? Исправь и добавь два теста» | Обработан ноль и сохранился обычный расчёт |

<a id="features"></a>

## Чат, в который можно вернуться

- **История.** Поиск по названиям и сообщениям показывает фрагмент совпадения. Диалоги можно закреплять и переименовывать. Когда список мешает, сверни его в узкую панель.
- **Черновики.** Начни писать, перейди в другой диалог и вернись. Незаконченный текст привязан к чату в браузере. Длинный запрос удобно открыть в отдельном редакторе.
- **Быстрые команды.** Введи `/` в поле сообщения, чтобы увидеть меню. Для обращения к доступным файлам используй `#`.
- **Несколько ответов.** Можно отредактировать вопрос, запросить ещё один вариант и переключаться между сохранёнными версиями. Для выбора готового варианта повторная генерация не нужна.
- **Продолжения по смыслу.** После основного ответа отдельный запрос подбирает до трёх следующих действий. Для поздравления это может быть сокращение до одной фразы, для Git — пример команды. Нажатие отправляет продолжение в тот же диалог. Если подходящих действий нет, ряд может не появиться.
- **Мини-чат.** Кнопка в шапке открывает компактное окно. В браузерах с Document Picture-in-Picture оно может оставаться поверх других вкладок. Запасной вариант использует отдельное окно, поэтому важны разрешения на всплывающие окна.
- **Временный чат.** Значок рядом с новым диалогом открывает разговор без записи в обычную историю. Контекст сохраняется в течение беседы. Сервер и провайдер модели продолжают обрабатывать запросы.

![Контекстные действия после объяснения разницы между git fetch и git pull](screenshots/17-followups.jpg)

### Файлы и изображения

Вложения можно выбрать через скрепку, перетащить или вставить из буфера. Вкладка файлов помогает вернуться к материалам из переписки. Перед отправкой нажми на название файла, чтобы проверить содержимое. На изображении можно отметить интересующий участок.

| Материал | Что с ним делать | Что учитывать |
| --- | --- | --- |
| PNG, JPEG, JFIF, WebP, GIF | Разобрать скриншот, показать ошибку, передать референс | Мелкие надписи лучше прислать отдельным фрагментом |
| TXT, Markdown, CSV, JSON, исходный код | Сравнить версии, извлечь строки, найти ошибку | Удали токены, пароли и персональные данные |
| PDF, DOCX, XLSX, PPTX | Получить сводку и задать вопросы по содержимому | Извлечение текста может потерять макет, формулы и рисунки |
| ODT, ODS, ODP, EPUB, RTF, IPYNB | Передать текст документа или блокнота | Для проверки сложной вёрстки приложи снимок страницы |

**Лимиты интерфейса.** До 10 файлов общим объёмом до 8 МБ на одно сообщение. В Canvas действует такой же общий предел, отдельное изображение ограничено 4 МБ. Вставка от 6 000 символов в аккаунте превращается в TXT. Это порог для буфера обмена. Ограничения самого поля ввода зависят от [сборки](#editions).

<a id="canvas"></a>

## Canvas для кода и прототипов

1. **Открой код.** Кнопка над блоком кода переносит его в боковой редактор. Диалог остаётся рядом.
2. **Проверь результат.** У HTML есть превью на всю ширину, под планшет 768 px и телефон 390 px. Полноценная проверка на реальном устройстве всё равно нужна.
3. **Покажи, где править.** Выбери элемент на странице или приложи референс в поле ассистента. Для точечной замены открой поиск в коде.
4. **Сверь изменения.** Вкладка изменений показывает разницу по строкам. После правки ассистент пытается сохранить блок автоматически. Проверь статус сохранения. При необходимости верни предыдущий вариант.
5. **Разбери ошибку.** Для страницы доступна консоль. Для запуска программ вне браузерного превью действуют отдельные ограничения сервера.

В браузере сохраняется до восьми предыдущих редакций блока, если хватает места. Для временного чата такой архив не ведётся. Важные версии кода стоит хранить в Git.

![Пример построчной правки в Canvas](screenshots/14-canvas-ai-diff.jpg)

<a id="research"></a>

<h2><img src="assets/icons/forma-lens.svg" width="22" height="22" alt=""> Как Forma ищет и проверяет информацию</h2>

На вопрос «Чем отличается fetch от pull?» обычно достаточно объяснения. Для вопроса «Что изменилось в последнем релизе Git?» нужны версия, дата и конкретная запись в истории выпусков. От этого различия зависит, какие запросы уйдут в сеть.

![Поиск с панелью источников](screenshots/06-chat-research-panel.jpg)

| Этап | Что делает приложение | Что проверяет человек |
| --- | --- | --- |
| Контекст | Учитывает последнее сообщение, предыдущую тему, уточнения и вложения | Вопрос «А что у второго?» относится к нужному объекту |
| Решение о поиске | Учитывает настройку веб-поиска, признаки актуальности и тип задачи | Для свежих сведений поиск разрешён |
| Запросы | Уточняет предмет, при необходимости разделяет составной вопрос и добавляет варианты на другом языке | Сохранены название продукта, регион, период и версия |
| Отбор | Оценивает релевантность страниц, отдаёт приоритет профильным доменам, убирает повторы | Несколько сайтов не пересказывают одну и ту же новость |
| Чтение | Извлекает доступный текст, фрагменты таблиц и ссылки. В расширенном исследовании может открыть связанный первоисточник | На странице действительно есть нужный факт |
| Проверка | Сопоставляет даты и цифры, отмечает возможные противоречия | Сравниваются одинаковые единицы, периоды и объекты |
| Выдача | Показывает текст, ссылки и доступные материалы к ответу | Открой источник рядом с ключевым тезисом и проверь формулировку |

**Что влияет на скорость.** Одинаковые одновременные запросы с тем же контекстом могут разделить один поиск. Кэш учитывает полное содержание запроса и параметры. Для информации, которая быстро устаревает, срок хранения короче. На сайте обычный поиск может завершить сбор кандидатов, когда уже есть релевантные страницы с нескольких доменов, включая профильный. При проверке свежих данных и в строгом режиме этот быстрый выход отключён.

**Где возможны ошибки.** Страница может быть закрыта, устареть или содержать только часть ответа. Попроси отдельно показать подтверждённое, расчёты и допущения. Если точного реестра нет, попроси перечислить известные примеры с указанием охвата. Для цены уточни страну, валюту и дату. Наличие ссылки само по себе не гарантирует верный вывод.

<details>
<summary><b>Три разные настройки, которые легко перепутать</b></summary>

| Настройка | Значения | За что отвечает |
| --- | --- | --- |
| Веб-поиск | `auto`, `on`, `off` | Нужно ли искать сведения во внешних источниках |
| Исследование | `auto`, `quick`, `extended`, `deep` | Сколько материала собирать и нужны ли дополнительные проходы |
| Уровень рассуждения | Авто, Eco, Low, Medium, High, Extra high, Ultra | Какой объём обработки выделить модели, если она поддерживает выбранный режим |

В локальном движке начальные бюджеты исследования составляют 4, 6 и 20 страниц для Quick, Extended и Deep. Составной запрос может изменить эти значения. По ним нельзя предсказать точное время ответа. У сайта свои бюджеты.

На сайте при Extra high и Ultra для достаточно длинной текстовой задачи с несколькими доступными ключами возможны два параллельных черновых подхода и дополнительная проверка ответа. Для запросов с веб-источниками предусмотрена отдельная проверка. Повышение уровня расходует больше ресурсов и не заменяет сверку фактов.

</details>

<a id="personal"></a>

<h2><img src="assets/icons/forma-speech.svg" width="22" height="22" alt=""> Голос, память и персонализация</h2>

<table><tr><td width="52%"><img src="screenshots/studio-voice.jpg" alt="Выбор из шести голосовых профилей"></td><td valign="top">

**Три способа работать со звуком**

Микрофон заполняет поле сообщения. Наушники открывают голосовой диалог. Кнопка под ответом читает уже готовый текст.

Поддерживаются русский, украинский и английский. При первом запуске браузер попросит доступ к микрофону. За пределами localhost используй HTTPS.

</td></tr></table>

| Профиль | Характер подачи | Голос синтеза |
| --- | --- | --- |
| Алиса | Тёплая, с короткими паузами | Sulafat |
| София | Живая, с любопытством в интонации | Zephyr |
| Полина | Спокойная, с чёткими смысловыми акцентами | Kore |
| Дмитрий | Низкий тембр, размеренный ритм | Algenib |
| Максим | Ровный разговорный голос | Charon |
| Артём | Энергичная и быстрая речь | Fenrir |

Звучание зависит от доступности синтеза Gemini. При переходе на системное озвучивание браузер выбирает из голосов устройства. На некоторых устройствах несколько профилей могут звучать похоже.

### Что Forma запоминает

| Механизм | Для чего нужен | Как управлять |
| --- | --- | --- |
| История разговора | Задать короткий уточняющий вопрос в том же чате | Вернись в диалог или начни новый |
| Память профиля | Сохранить предпочтение вроде «в примерах используй TypeScript» | Открой память, проверь текст и отредактируй его |
| Контекст других чатов | Найти прошлое обсуждение по теме | Проверь настройку доступа к недавним чатам |
| Нейросвязь | Посмотреть связи диалогов на интерактивном графе | Открой соответствующую вкладку настроек |
| Стиль переписки | Подстроить лексику, длину сообщений и тон | Дай примеры, внеси поправки или попроси сбросить стиль |

### Как перенести свою манеру общения

Подготовь TXT с собственными сообщениями. Убери телефоны, пароли и чужую переписку. Прикрепи файл в обычном чате и напиши «Изучи, как я пишу. Сохрани мой стиль для разговоров, а технические инструкции оставляй подробными».

В окне проверки выбери автора и прочитай отобранные фразы. Нужно хотя бы пять текстовых сообщений. Браузер подсчитывает типичную длину, частоту коротких ответов, слов и знаков препинания. Перед подтверждением можно отредактировать выборку. В неё входит до 90 примеров по 180 символов.

Forma создаёт текстовые правила профиля. Веса Gemini при этом не меняются. Проверь короткую реакцию и подробное объяснение. Если результат слишком разговорный, уточни, где это уместно. Для возврата попроси «Сбрось мой стиль общения и отвечай как обычно». Сброс стиля и удаление исходного разговора — разные действия.

**Импорт переписки.** В настройках импорта выбери JSON с диалогами Forma, ChatGPT или Claude. Сначала проверь небольшой файл. Локальный импортёр обрабатывает до 200 записей за проход, а в дереве сообщений ChatGPT идёт по последней дочерней ветке. Ответвления, исходные вложения и оформление могут перенестись не полностью. Сохрани исходный экспорт до проверки результата.

<a id="gallery"></a>

<h2><img src="assets/icons/forma-layers.svg" width="22" height="22" alt=""> Галерея интерфейса</h2>

Нажми на снимок, чтобы открыть его в полном размере. Для новых кадров использованы тестовый профиль, пример отчёта и демонстрационные файлы. В галерее есть снимки нескольких версий, поэтому расположение отдельных кнопок может различаться. Мобильные кадры сделаны в узком окне браузера.

<details>
<summary><b>Первый вход и настройка профиля</b> · 6 снимков</summary>

<table>
<tr>
<td width="33%" align="center" valign="top"><a href="screenshots/auth-login.png"><img src="screenshots/auth-login.png" alt="Вход по почте" width="100%"></a><br><sub>Вход по почте</sub></td>
<td width="33%" align="center" valign="top"><a href="screenshots/auth-signup.png"><img src="screenshots/auth-signup.png" alt="Регистрация и код подтверждения" width="100%"></a><br><sub>Регистрация и код подтверждения</sub></td>
<td width="33%" align="center" valign="top"><a href="screenshots/tour-preferences.jpg"><img src="screenshots/tour-preferences.jpg" alt="Выбор подробности ответов" width="100%"></a><br><sub>Выбор подробности ответов</sub></td>
</tr>
<tr>
<td width="33%" align="center" valign="top"><a href="screenshots/tour-profile.jpg"><img src="screenshots/tour-profile.jpg" alt="Меню профиля" width="100%"></a><br><sub>Меню профиля</sub></td>
<td width="33%" align="center" valign="top"><a href="screenshots/studio-account.jpg"><img src="screenshots/studio-account.jpg" alt="Учётная запись" width="100%"></a><br><sub>Учётная запись</sub></td>
<td width="33%" align="center" valign="top"><a href="screenshots/studio-avatar.jpg"><img src="screenshots/studio-avatar.jpg" alt="Обрезка аватара" width="100%"></a><br><sub>Обрезка аватара</sub></td>
</tr>
</table>

</details>

<details>
<summary><b>Безопасность аккаунта</b> · 3 снимка</summary>

<table>
<tr>
<td width="33%" align="center" valign="top"><a href="screenshots/tour-name.jpg"><img src="screenshots/tour-name.jpg" alt="Изменение имени" width="100%"></a><br><sub>Изменение имени</sub></td>
<td width="33%" align="center" valign="top"><a href="screenshots/tour-email.jpg"><img src="screenshots/tour-email.jpg" alt="Смена почты" width="100%"></a><br><sub>Смена почты</sub></td>
<td width="33%" align="center" valign="top"><a href="screenshots/tour-pass.jpg"><img src="screenshots/tour-pass.jpg" alt="Смена пароля" width="100%"></a><br><sub>Смена пароля</sub></td>
</tr>
</table>

</details>

<details>
<summary><b>Диалоги и поиск по истории</b> · 6 снимков</summary>

<table>
<tr>
<td width="50%" align="center" valign="top"><a href="screenshots/18-history.jpg"><img src="screenshots/18-history.jpg" alt="Поиск по фрагменту сообщения" width="100%"></a><br><sub>Поиск по фрагменту сообщения</sub></td>
<td width="50%" align="center" valign="top"><a href="screenshots/tour-peek.jpg"><img src="screenshots/tour-peek.jpg" alt="Просмотр содержимого при наведении" width="100%"></a><br><sub>Просмотр содержимого при наведении</sub></td>
</tr>
<tr>
<td width="50%" align="center" valign="top"><a href="screenshots/tour-context.jpg"><img src="screenshots/tour-context.jpg" alt="Действия с диалогом" width="100%"></a><br><sub>Действия с диалогом</sub></td>
<td width="50%" align="center" valign="top"><a href="screenshots/tour-rename.jpg"><img src="screenshots/tour-rename.jpg" alt="Переименование" width="100%"></a><br><sub>Переименование</sub></td>
</tr>
<tr>
<td width="50%" align="center" valign="top"><a href="screenshots/tour-focus.jpg"><img src="screenshots/tour-focus.jpg" alt="Свёрнутая панель" width="100%"></a><br><sub>Свёрнутая панель</sub></td>
<td width="50%" align="center" valign="top"><a href="screenshots/studio-private.jpg"><img src="screenshots/studio-private.jpg" alt="Временный чат" width="100%"></a><br><sub>Временный чат</sub></td>
</tr>
</table>

</details>

<details>
<summary><b>От черновика до повторной генерации</b> · 6 снимков</summary>

<table>
<tr>
<td width="50%" align="center" valign="top"><a href="screenshots/tour-compose.jpg"><img src="screenshots/tour-compose.jpg" alt="Новый вопрос" width="100%"></a><br><sub>Новый вопрос</sub></td>
<td width="50%" align="center" valign="top"><a href="screenshots/tour-slash.jpg"><img src="screenshots/tour-slash.jpg" alt="Команды через косую черту" width="100%"></a><br><sub>Команды через косую черту</sub></td>
</tr>
<tr>
<td width="50%" align="center" valign="top"><a href="screenshots/tour-prompt.jpg"><img src="screenshots/tour-prompt.jpg" alt="Многострочный черновик" width="100%"></a><br><sub>Многострочный черновик</sub></td>
<td width="50%" align="center" valign="top"><a href="screenshots/tour-editor.jpg"><img src="screenshots/tour-editor.jpg" alt="Развёрнутый редактор" width="100%"></a><br><sub>Развёрнутый редактор</sub></td>
</tr>
<tr>
<td width="50%" align="center" valign="top"><a href="screenshots/tour-edit.jpg"><img src="screenshots/tour-edit.jpg" alt="Изменение отправленного вопроса" width="100%"></a><br><sub>Изменение отправленного вопроса</sub></td>
<td width="50%" align="center" valign="top"><a href="screenshots/tour-variants.jpg"><img src="screenshots/tour-variants.jpg" alt="Выбор варианта ответа" width="100%"></a><br><sub>Выбор варианта ответа</sub></td>
</tr>
</table>

</details>

<details>
<summary><b>Модели и глубина рассуждения</b> · 4 снимка</summary>

<table>
<tr>
<td width="50%" align="center" valign="top"><a href="screenshots/15-models.jpg"><img src="screenshots/15-models.jpg" alt="Гостевой режим" width="100%"></a><br><sub>Гостевой режим</sub></td>
<td width="50%" align="center" valign="top"><a href="screenshots/studio-models.jpg"><img src="screenshots/studio-models.jpg" alt="Автоматический выбор" width="100%"></a><br><sub>Автоматический выбор</sub></td>
</tr>
<tr>
<td width="50%" align="center" valign="top"><a href="screenshots/tour-high.jpg"><img src="screenshots/tour-high.jpg" alt="Уровень High" width="100%"></a><br><sub>Уровень High</sub></td>
<td width="50%" align="center" valign="top"><a href="screenshots/studio-ai.jpg"><img src="screenshots/studio-ai.jpg" alt="Настройки модели" width="100%"></a><br><sub>Настройки модели</sub></td>
</tr>
</table>

</details>

<details>
<summary><b>Вложения и просмотр файлов</b> · 6 снимков</summary>

<table>
<tr>
<td width="33%" align="center" valign="top"><a href="screenshots/studio-attach.jpg"><img src="screenshots/studio-attach.jpg" alt="Меню вложений" width="100%"></a><br><sub>Меню вложений</sub></td>
<td width="33%" align="center" valign="top"><a href="screenshots/tour-bundle.jpg"><img src="screenshots/tour-bundle.jpg" alt="CSV и TXT в одном сообщении" width="100%"></a><br><sub>CSV и TXT в одном сообщении</sub></td>
<td width="33%" align="center" valign="top"><a href="screenshots/studio-files.jpg"><img src="screenshots/studio-files.jpg" alt="Вложение с исходным кодом" width="100%"></a><br><sub>Вложение с исходным кодом</sub></td>
</tr>
<tr>
<td width="33%" align="center" valign="top"><a href="screenshots/tour-filecode.jpg"><img src="screenshots/tour-filecode.jpg" alt="Просмотр JavaScript" width="100%"></a><br><sub>Просмотр JavaScript</sub></td>
<td width="33%" align="center" valign="top"><a href="screenshots/studio-image.jpg"><img src="screenshots/studio-image.jpg" alt="Просмотр иллюстрации" width="100%"></a><br><sub>Просмотр иллюстрации</sub></td>
<td width="33%" align="center" valign="top"><a href="screenshots/tour-annotate.jpg"><img src="screenshots/tour-annotate.jpg" alt="Разметка изображения" width="100%"></a><br><sub>Разметка изображения</sub></td>
</tr>
</table>

</details>

<details>
<summary><b>Источники, диаграммы и данные</b> · 4 снимка</summary>

<table>
<tr>
<td width="50%" align="center" valign="top"><a href="screenshots/07-sources-and-followups.jpg"><img src="screenshots/07-sources-and-followups.jpg" alt="Подборка ссылок под ответом" width="100%"></a><br><sub>Подборка ссылок под ответом</sub></td>
<td width="50%" align="center" valign="top"><a href="screenshots/10-mermaid-diagram.png"><img src="screenshots/10-mermaid-diagram.png" alt="Схема Mermaid" width="100%"></a><br><sub>Схема Mermaid</sub></td>
</tr>
<tr>
<td width="50%" align="center" valign="top"><a href="screenshots/11-comparison-table-csv.jpg"><img src="screenshots/11-comparison-table-csv.jpg" alt="Сравнение и выгрузка в CSV" width="100%"></a><br><sub>Сравнение и выгрузка в CSV</sub></td>
<td width="50%" align="center" valign="top"><a href="screenshots/tour-syntax.jpg"><img src="screenshots/tour-syntax.jpg" alt="Поиск внутри блока кода" width="100%"></a><br><sub>Поиск внутри блока кода</sub></td>
</tr>
</table>

</details>

<details>
<summary><b>Canvas на разных экранах</b> · 4 снимка</summary>

<table>
<tr>
<td width="50%" align="center" valign="top"><a href="screenshots/tour-narrow.jpg"><img src="screenshots/tour-narrow.jpg" alt="Превью при ширине 390 px" width="100%"></a><br><sub>Превью при ширине 390 px</sub></td>
<td width="50%" align="center" valign="top"><a href="screenshots/tour-tablet.jpg"><img src="screenshots/tour-tablet.jpg" alt="Превью при ширине 768 px" width="100%"></a><br><sub>Превью при ширине 768 px</sub></td>
</tr>
<tr>
<td width="50%" align="center" valign="top"><a href="screenshots/13-canvas-ai-preview.png"><img src="screenshots/13-canvas-ai-preview.png" alt="Редактор с предпросмотром" width="100%"></a><br><sub>Редактор с предпросмотром</sub></td>
<td width="50%" align="center" valign="top"><a href="screenshots/studio-assistant.jpg"><img src="screenshots/studio-assistant.jpg" alt="Диалог с ассистентом" width="100%"></a><br><sub>Диалог с ассистентом</sub></td>
</tr>
</table>

</details>

<details>
<summary><b>Исходники в Canvas</b> · 4 снимка</summary>

<table>
<tr>
<td width="50%" align="center" valign="top"><a href="screenshots/studio-code.jpg"><img src="screenshots/studio-code.jpg" alt="Разметка страницы" width="100%"></a><br><sub>Разметка страницы</sub></td>
<td width="50%" align="center" valign="top"><a href="screenshots/tour-html.jpg"><img src="screenshots/tour-html.jpg" alt="Поиск по HTML и CSS" width="100%"></a><br><sub>Поиск по HTML и CSS</sub></td>
</tr>
<tr>
<td width="50%" align="center" valign="top"><a href="screenshots/studio-js.jpg"><img src="screenshots/studio-js.jpg" alt="Код JavaScript" width="100%"></a><br><sub>Код JavaScript</sub></td>
<td width="50%" align="center" valign="top"><a href="screenshots/tour-find.jpg"><img src="screenshots/tour-find.jpg" alt="Замена имени функции" width="100%"></a><br><sub>Замена имени функции</sub></td>
</tr>
</table>

</details>

<details>
<summary><b>Память, стиль и перенос истории</b> · 6 снимков</summary>

<table>
<tr>
<td width="50%" align="center" valign="top"><a href="screenshots/studio-memory.jpg"><img src="screenshots/studio-memory.jpg" alt="Настройки памяти" width="100%"></a><br><sub>Настройки памяти</sub></td>
<td width="50%" align="center" valign="top"><a href="screenshots/tour-notes.jpg"><img src="screenshots/tour-notes.jpg" alt="Редактирование заметок" width="100%"></a><br><sub>Редактирование заметок</sub></td>
</tr>
<tr>
<td width="50%" align="center" valign="top"><a href="screenshots/tour-style.jpg"><img src="screenshots/tour-style.jpg" alt="Проверка примеров личного стиля" width="100%"></a><br><sub>Проверка примеров личного стиля</sub></td>
<td width="50%" align="center" valign="top"><a href="screenshots/studio-import.jpg"><img src="screenshots/studio-import.jpg" alt="Импорт диалогов" width="100%"></a><br><sub>Импорт диалогов</sub></td>
</tr>
<tr>
<td width="50%" align="center" valign="top"><a href="screenshots/12-settings-neural-3d.png"><img src="screenshots/12-settings-neural-3d.png" alt="Граф связей" width="100%"></a><br><sub>Граф связей</sub></td>
<td width="50%" align="center" valign="top"><a href="screenshots/16-shortcuts.jpg"><img src="screenshots/16-shortcuts.jpg" alt="Справочник сочетаний клавиш" width="100%"></a><br><sub>Справочник сочетаний клавиш</sub></td>
</tr>
</table>

</details>

<details>
<summary><b>Внешний вид и рабочее пространство</b> · 4 снимка</summary>

<table>
<tr>
<td width="50%" align="center" valign="top"><a href="screenshots/studio-appearance.jpg"><img src="screenshots/studio-appearance.jpg" alt="Параметры оформления" width="100%"></a><br><sub>Параметры оформления</sub></td>
<td width="50%" align="center" valign="top"><a href="screenshots/04-settings-appearance.png"><img src="screenshots/04-settings-appearance.png" alt="Выбор оформления в ранней версии" width="100%"></a><br><sub>Выбор оформления в ранней версии</sub></td>
</tr>
<tr>
<td width="50%" align="center" valign="top"><a href="screenshots/studio-light.jpg"><img src="screenshots/studio-light.jpg" alt="Светлая тема" width="100%"></a><br><sub>Светлая тема</sub></td>
<td width="50%" align="center" valign="top"><a href="screenshots/studio-zen.jpg"><img src="screenshots/studio-zen.jpg" alt="Режим фокуса" width="100%"></a><br><sub>Режим фокуса</sub></td>
</tr>
</table>

</details>

<details>
<summary><b>Телефон и компактное окно</b> · 6 снимков</summary>

<table>
<tr>
<td width="33%" align="center" valign="top"><a href="screenshots/studio-mobile.jpg"><img src="screenshots/studio-mobile.jpg" alt="Вложение на телефоне" width="100%"></a><br><sub>Вложение на телефоне</sub></td>
<td width="33%" align="center" valign="top"><a href="screenshots/tour-phone.jpg"><img src="screenshots/tour-phone.jpg" alt="Диалог с таблицей" width="100%"></a><br><sub>Диалог с таблицей</sub></td>
<td width="33%" align="center" valign="top"><a href="screenshots/tour-nav.jpg"><img src="screenshots/tour-nav.jpg" alt="Навигация" width="100%"></a><br><sub>Навигация</sub></td>
</tr>
<tr>
<td width="33%" align="center" valign="top"><a href="screenshots/tour-level.jpg"><img src="screenshots/tour-level.jpg" alt="Выбор модели" width="100%"></a><br><sub>Выбор модели</sub></td>
<td width="33%" align="center" valign="top"><a href="screenshots/tour-theme.jpg"><img src="screenshots/tour-theme.jpg" alt="Параметры темы" width="100%"></a><br><sub>Параметры темы</sub></td>
<td width="33%" align="center" valign="top"><a href="screenshots/tour-small.jpg"><img src="screenshots/tour-small.jpg" alt="Мини-чат" width="100%"></a><br><sub>Мини-чат</sub></td>
</tr>
</table>

</details>

<details>
<summary><b>Как менялся интерфейс</b> · 3 снимка</summary>

<table>
<tr>
<td width="33%" align="center" valign="top"><a href="screenshots/02-auth-login.png"><img src="screenshots/02-auth-login.png" alt="Раннее окно авторизации" width="100%"></a><br><sub>Раннее окно авторизации</sub></td>
<td width="33%" align="center" valign="top"><a href="screenshots/05-settings-account.png"><img src="screenshots/05-settings-account.png" alt="Прежняя панель аккаунта" width="100%"></a><br><sub>Прежняя панель аккаунта</sub></td>
<td width="33%" align="center" valign="top"><a href="screenshots/03-settings-models.png"><img src="screenshots/03-settings-models.png" alt="Прежняя панель моделей" width="100%"></a><br><sub>Прежняя панель моделей</sub></td>
</tr>
</table>

</details>


<h2><img src="assets/icons/forma-keys.svg" width="22" height="22" alt=""> Горячие клавиши</h2>

| Сочетание | Действие |
| --- | --- |
| <kbd>Ctrl</kbd> + <kbd>K</kbd> | Искать в названиях и сообщениях |
| <kbd>Ctrl</kbd> + <kbd>/</kbd> | Показать список сочетаний |
| <kbd>Alt</kbd> + <kbd>Z</kbd> | Переключить режим фокуса |
| <kbd>←</kbd> и <kbd>→</kbd> | Листать материалы боковой панели |
| <kbd>Ctrl</kbd> + <kbd>S</kbd> | Сохранить код в Canvas |
| <kbd>Ctrl</kbd> + <kbd>F</kbd> или <kbd>H</kbd> | Найти или заменить текст в редакторе |
| <kbd>Ctrl</kbd> + <kbd>Enter</kbd> | Запустить превью Canvas |
| <kbd>Tab</kbd> и <kbd>Shift</kbd> + <kbd>Tab</kbd> | Изменить отступ выделенного кода |

<a id="editions"></a>

## Какую версию выбрать

| Параметр | Локальное приложение | Версия для хостинга |
| --- | --- | --- |
| Точка входа | [Express](src/server/app.js) | [Worker](hosted/runtime/worker.js) |
| Когда выбирать | Разработка, внутренняя проверка, контролируемое окружение | Публичный сервис с отдельным хранилищем и собственными лимитами |
| Интерфейс | Скрипты и стили в `public/`, HTML на сервере | Синхронизируемые ресурсы в `hosted/public/` и шаблон в `hosted/views/` |
| Аккаунты | SQLite или настроенный Supabase, вход по почте | Supabase, почта, подключаемые социальные провайдеры |
| Файлы | Локальный каталог данных для загрузок | Объектное хранилище `BUCKET` |
| Поиск | Node.js, дополнительные поисковики и при наличии Chrome рендеринг через Playwright | Собственные маршруты, отбор источников и проверка доказательств |
| Основной чат | До 4 000 символов на маршруте `/api/chat` | До 12 000 символов на маршруте `/api/chat` |
| Выполнение кода | Опциональный запуск программ на локальной машине | Превью HTML, запуск произвольных программ на сервере отключён |
| Обновление | Обновить файлы, установить зависимости и перезапустить процесс | Собрать и отдельно опубликовать проверенную версию |

Порог автоматического TXT выше предела локального маршрута. Если локально текст длиной от 4 001 до 5 999 символов не отправляется, прикрепи его как файл вручную.

### Несколько аккаунтов в одном браузере

Открой меню профиля и выбери **Сменить аккаунт → Добавить аккаунт**. Введи почту и пароль, затем шестизначный код из письма. Код действует 10 минут. При входе в существующий профиль через Google, GitHub или Discord тоже понадобится код Forma.

<table><tr>
<td width="33%" valign="top"><img src="screenshots/auth-picker.png" alt="Выбор активного аккаунта"><br><sub>Два активных профиля</sub></td>
<td width="33%" valign="top"><img src="screenshots/auth-picker2.png" alt="Выход из одного профиля"><br><sub>Повторный вход после выхода</sub></td>
<td width="33%" valign="top"><img src="screenshots/auth-mobilepicker.png" alt="Переключение с телефона"><br><sub>Мобильное окно</sub></td>
</tr></table>

- **Перейти** открывает действующую сессию без нового пароля. Переключение действует во вкладках этого браузера.
- **Выйти** завершает текущую сессию. Имя остаётся в списке на устройстве, его можно убрать крестиком. Чтобы войти заново, понадобится новый код.
- **Выйти из всех аккаунтов** завершает сохранённые сессии в этом браузере. На чужом компьютере выбирай именно этот пункт.
- **Общий срок входа составляет 30 дней** с первого входа в группе. Добавление профиля и переключения не продлевают его. Если завершить все сессии, следующий вход начнёт новый период.

**Гостевой доступ.** Подходит для знакомства с обычным текстовым диалогом. Гость работает в Eco с ограничениями на генерацию кода и структурированных ответов. Для полной демонстрации создай тестовый аккаунт. Вход через Google, GitHub или Discord зависит от настройки конкретного сайта.

<a id="start"></a>

<h2><img src="assets/icons/quickstart.svg" width="22" height="22" alt=""> Запуск на своём компьютере</h2>

Понадобятся Git и Node.js с npm. Для воспроизводимого старта используй **Node.js 24**. Встроенный модуль `node:sqlite` нужен для локальных учётных записей. Отдельный сервер базы для первого запуска не требуется.

### Шаг 1. Установи приложение

```sh
git clone https://github.com/MrLyney/Forma-AI-Studio.git
cd Forma-AI-Studio
node --version
npm ci
```

Для воспроизведения конкретной сборки после клонирования переключись на согласованный коммит и повтори `npm ci`. Если приложение уже настроено, сохрани существующий файл окружения.

### Шаг 2. Создай файл настроек

В PowerShell из корня проекта

```powershell
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
```

В macOS или Linux

```sh
test -f .env || cp .env.example .env
```

Для знакомства с интерфейсом можно запустить сервер без ключа в режиме `demo`. Для настоящих запросов создай ключ в [Google AI Studio](https://aistudio.google.com/apikey), помести его в `.env` и укажи доступную для своего проекта модель. В примере ключ оставлен пустым.

```dotenv
FORMA_HOST=127.0.0.1
FORMA_PORT=4000
FORMA_ENABLE_LOCAL_EXEC=false
GEMINI_API_KEY=
GEMINI_MODEL=gemini-3.5-flash-lite
```

### Шаг 3. Проверь сервер и первый диалог

```sh
npm start
```

1. Открой [локальную Forma](http://127.0.0.1:4000/) и [состояние сервера](http://127.0.0.1:4000/api/health).
2. Проверь `status`, `mode`, `model` и `localCodeExec`. Режим `gemini` говорит о наличии конфигурации. Для проверки самого ключа отправь короткий вопрос.
3. Создай учётную запись. В локальной сборке без SMTP шестизначный код выводится в терминал сервера. Используй этот режим только для разработки.
4. Создай чат, отправь сообщение и обнови страницу. Проверь, что разговор открывается снова.
5. Прикрепи CSV из [демонстрации](#demo). Проверь таблицу, скачивание и запуск HTML-превью.

Если меняешь `.env`, перезапусти сервер. Для режима разработки есть `npm run dev` и его синоним `npm run ai`. Со стандартными портами приложение работает на 4000, прокси BrowserSync на 4001, панель BrowserSync на 4002.

<a id="config"></a>

## Настройки и внешние сервисы

Для обычного локального чата с моделью достаточно ключа Gemini и доступной модели. Остальные подключения выбирай по задаче. Переменные ниже относятся к процессу Node.js, настройки Worker приведены отдельно.

<details open>
<summary><b>Приложение, модель и ограничения</b></summary>

| Переменная | Что меняет |
| --- | --- |
| `FORMA_HOST`, `FORMA_PORT` | Адрес и порт. По умолчанию `127.0.0.1` и `4000` |
| `FORMA_DATA_DIR` | Папка данных. Если задана, локальный сервер выбирает файловое хранение и SQLite даже при наличии настроек Supabase |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | Основной ключ и модель по умолчанию |
| `GEMINI_API_KEYS` | Дополнительные ключи через запятую, пробел или точку с запятой |
| `GEMINI_API_KEY_1` … `GEMINI_API_KEY_10` | Отдельные переменные для того же пула. Повторяющиеся значения удаляются |
| `FORMA_RPM_PER_KEY`, `FORMA_RPD_PER_KEY` | Расчётные значения для локального счётчика запросов. Фактические квоты зависят от проекта провайдера |
| `NODE_ENV` | При `production` локальный запуск программ по умолчанию выключен |
| `FORMA_ENABLE_LOCAL_EXEC` | Явное `true` или `false` имеет приоритет. Для публичного сервера оставь `false` |

</details>

<details>
<summary><b>Почта, Supabase и поиск</b></summary>

| Подключение | Переменные и условия |
| --- | --- |
| Supabase | `SUPABASE_URL` и `SUPABASE_SECRET_KEY`. Для серверного ключа также поддерживается `SUPABASE_SERVICE_ROLE_KEY` |
| SMTP | `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS`. Порт `SMTP_PORT` по умолчанию 587. Адрес `SMTP_FROM` по умолчанию берётся из логина |
| Google Custom Search | `GOOGLE_CSE_API_KEY` и `GOOGLE_CSE_CX`. Альтернативные имена — `GOOGLE_SEARCH_API_KEY` и `GOOGLE_SEARCH_CX` |
| Дополнительные поисковики | `SERPER_API_KEY`, `TAVILY_API_KEY`, `EXA_API_KEY`, `BRAVE_SEARCH_API_KEY`. Подключаются независимо |
| Собственный поисковый сервис | `SEARXNG_URL` для доступного экземпляра SearXNG |
| Динамические страницы | Локальный Chrome или Chromium и при необходимости `FORMA_CHROME_PATH` либо `CHROME_PATH`. В зависимостях используется `playwright-core` |
| Извлечение текста | Для установленной утилиты Trafilatura задай `FORMA_ENABLE_TRAFILATURA=1` и при необходимости `FORMA_TRAFILATURA_CMD`. Для отключения убери флаг |

</details>

### Из чего складываются расходы

| Статья | Когда возникает | Как оценить до запуска |
| --- | --- | --- |
| Генерация текста | Основные ответы, продолжения, проверка черновиков, персонализация | Прогони одинаковую подборку коротких и длинных вопросов, сверь фактическое использование у провайдера |
| Визуальный анализ и голос | Вложения, чтение изображений, распознавание и озвучивание | Замерь отдельно сессии с изображениями и минуты голосовой работы |
| Поиск | Внешние API, чтение страниц, дополнительные проходы | Сравни обычные вопросы и глубокое исследование по числу обращений |
| Инфраструктура | Вычисления, почта, хранение чатов и файлов, исходящий трафик | Учитывай срок хранения, размер вложений и резервные копии |

Один вопрос может вызвать несколько обращений к сервисам. Для расчёта себестоимости раздели фактические расходы за тестовый период на количество завершённых пользовательских задач. Отдельно посмотри задержку до первого текста и до окончательного ответа. Среднее значение скрывает самые долгие запросы, поэтому полезно сравнить медиану и 95-й процентиль.

<a id="architecture"></a>

<h2><img src="assets/icons/structure.svg" width="22" height="22" alt=""> Устройство проекта</h2>

Обе версии используют общий интерфейс. Запрос принимает либо приложение Express, либо обработчик Worker. Сервер выбирает режим, подготавливает контекст и отправляет обновления в браузер по мере готовности.

```mermaid
flowchart TD
    UI["Чат, голос, Canvas"] --> N["Локальный Express"]
    UI --> W["Публичный Worker"]
    N --> NS["Поиск Node.js"]
    W --> WS["Поиск веб-версии"]
    NS --> E["Материалы и источники"]
    WS --> E
    E --> M["Модель и проверка ответа"]
    N --> M
    W --> M
    M --> R["Поток ответа и итоговая версия"]
    N --> L["SQLite и файлы или Supabase"]
    W --> H["Supabase, DB и BUCKET"]
```

### Где менять поведение

| Область | За что отвечает код | Где смотреть |
| --- | --- | --- |
| Поле ввода и выдача | Вложения, поток текста, варианты, действия под сообщением | [gemini-client.js](public/scripts/gemini-client.js), [studio.js](public/scripts/studio.js) |
| Структура страницы | Разметка приложения, окна и панели | [app.js](src/server/app.js), [шаблон сайта](hosted/views/index.html), [стили](public/styles/) |
| Мини-чат | Черновик, Picture-in-Picture, синхронизация окна | [mini-chat.js](public/scripts/mini-chat.js) |
| Редактор | Панель ИИ, вкладки, версии и размеры превью | [canvas-ai.js](public/scripts/canvas-ai.js), [revisions.js](public/scripts/revisions.js), [canvas-brief.js](src/services/canvas-brief.js) |
| Голос | Профили, темп и параметры синтеза | [voice.js](src/services/voice.js), [версия Worker](hosted/runtime/voice.js) |
| Персонализация | Разбор переписки в браузере и правила профиля | [клиент](public/scripts/writing-style.js), [сервер](src/services/writing-style.js) |
| Импорт и файлы | Восстановление диалогов и извлечение содержимого | [chat-importer.js](src/services/chat-importer.js), [file-extractor.js](src/utils/file-extractor.js) |
| Модели | Клиент Gemini, выбор модели, генерация и обработка ошибок | [llm-service.js](src/services/llm-service.js), [Worker](hosted/runtime/worker.js) |
| Локальный поиск | Провайдеры, исследование, чтение и ссылки | [web-search.js](src/utils/web-search.js), [deep-research.js](src/services/deep-research.js), [browser-engine.js](src/services/browser-engine.js), [citation-engine.js](src/services/citation-engine.js) |
| Поиск сайта | Приоритеты, сбор страниц, проверка ответов | [research-policy.js](hosted/services/research-policy.js), [retrieval.js](hosted/services/retrieval.js), [evidence.js](hosted/services/evidence.js) |
| Учётные записи | Авторизация, пользовательские данные и почта | [Supabase](src/services/supabase-store.js), [SMTP](src/services/mail-service.js), [аккаунты сайта](hosted/runtime/accounts.js) |
| Перевод интерфейса | Язык, каталог подписей, дополнительные действия | [i18n.js](public/scripts/i18n.js), [ui-catalog.js](src/services/ui-catalog.js), [interface-ai.js](src/services/interface-ai.js) |

**Собственный бренд.** В веб-сборке начни с [brand.json](hosted/config/brand.json). Там собраны имя, подпись ассистента, логотип, акцент, язык и начальные настройки. Проверь также шаблон, значок вкладки, манифест, почтовые шаблоны и тексты входа. Перед показом клиенту пройди их в чистом профиле браузера.

**Другая модель.** В [hosted/providers/](hosted/providers/) есть адаптеры для нескольких форматов API. Публичный обработчик этой версии создаёт клиент Gemini напрямую. Чтобы заменить его, нужно подключить адаптер к маршруту, проверить потоковую выдачу, вложения, структурированные ответы, обработку ошибок и голос. Одного изменения имени модели недостаточно.


<a id="data"></a>

## Данные, приватность и резервные копии

| Данные | Где находятся | Что проверить при переносе |
| --- | --- | --- |
| Аккаунты локального сервера | `data/accounts.sqlite` при локальном хранении | Остановить запись перед копированием или использовать согласованную резервную копию SQLite |
| Диалоги | `data/accounts/<id>/chats.json` и `data/guests/<id>/chats.json` | Сохранить идентификаторы владельцев и структуру каталогов |
| Локальные загрузки | `data/uploads/` | Перенести файлы вместе с историями, проверить доступ из нужного аккаунта |
| Облачные аккаунты и история | Таблицы Supabase `forma_users`, `forma_sessions`, `forma_codes`, `forma_histories` | Сверить схему, роли и версионирование историй. Для сайта нужна также функция `forma_cleanup` |
| Служебные данные сайта | Привязка `DB`, включая счётчики использования и сведения для миграции | Применить совместимые миграции в отдельном окружении |
| Изображения сайта | Хранилище `BUCKET`, объекты привязаны к владельцу | Восстановить вместе с данными владельцев, проверить открытие после перезагрузки |
| Черновики и локальные версии Canvas | Хранилище браузера | Не рассчитывать на их появление на другом устройстве после входа |

По умолчанию `data/` находится в корне проекта. При использовании `FORMA_DATA_DIR` замени этот префикс на свой путь. Включение Supabase для локального сервера само по себе не загружает старые файлы в облако.

**Что выходит за пределы компьютера.** При использовании Gemini содержимое запроса и нужный для ответа контекст обрабатываются внешним сервисом. Веб-поиск обращается к поисковикам и открывает найденные страницы. Голосовой режим может передавать аудио на распознавание. Перед работой с закрытыми документами согласуй допустимые данные, поставщиков и сроки хранения.

**Выполнение программ.** У редактора есть HTML-превью в ограниченном iframe. Локальный сервер дополнительно умеет запускать программы с помощью доступных интерпретаторов и компиляторов. В отдельных сценариях при отсутствии локального инструмента код может уйти на Wandbox. Для закрытого исходного кода отключи выполнение через `FORMA_ENABLE_LOCAL_EXEC=false` и проверь сетевую политику. Локальный процесс работает с правами своего пользователя.

**Как проверить восстановление.** Сделай копию базы и загрузок, разверни её в отдельном окружении и открой один старый диалог с изображением. Затем проверь сохранение нового сообщения и убедись со второго тестового аккаунта, что ему недоступно первое вложение. Для передачи покупателю используй чистые демонстрационные данные.

<a id="api"></a>

## API и поток ответа

Встроенный клиент работает с сессией браузера. Запросы изменения данных отправляются с того же источника. Это внутреннее API приложения. Для внешней интеграции заранее определи способ авторизации, лимиты и правила доступа к истории.

### Проверка без интерфейса

Пример для Bash создаёт пустой гостевой диалог на локальном сервере. Временный файл cookie удаляется при выходе из подоболочки. Запросов к модели здесь нет.

```bash
(
  set -eu
  base=http://127.0.0.1:4000
  jar=$(mktemp)
  trap 'rm -f "$jar"' EXIT
  curl -fsS "$base/api/health"
  curl -fsS -c "$jar" "$base/api/guest/session" >/dev/null
  curl -fsS -b "$jar" -H "Origin: $base" \
    -H "Content-Type: application/json" \
    -d '{}' "$base/api/chats"
)
```

При успешном создании сервер возвращает объект диалога с `id`, `title`, массивом `messages` и временем создания и обновления. Следующий пример показывает тело `POST /api/chat` для сессии с аккаунтом. Подставь идентификатор чата, созданного в той же сессии.

```json
{
  "chatId": "<id>",
  "message": "Что изменилось в последнем стабильном выпуске Python?",
  "language": "ru",
  "model": "auto",
  "webSearch": "on",
  "researchMode": "quick",
  "thinkingStrength": "medium"
}
```

Поток читается из тела ответа на POST. Событие состоит из строки `event`, JSON в поле `data` и пустой строки. Одна порция сетевых данных может содержать часть события или несколько событий сразу.

| Событие | Как обрабатывать |
| --- | --- |
| `status`, `routing` | Обновить этап работы и сведения о выбранной модели |
| `sources` | Сохранить доступные ссылки для текущего ответа |
| `chunk` | Добавить полученный текст к предварительной версии |
| `reply_ready` | Если пришло, показать подготовленный текст до завершения оформления |
| `final` | Заменить предварительный текст итоговым `reply`, обновить метаданные и историю |
| `error` | Завершить индикатор загрузки, показать ошибку, сохранить введённый текст для повтора |

Часть событий необязательна. Для некоторых режимов текст приходит целиком после проверки. Если дописать `final.reply` в конец собранных фрагментов, ответ продублируется.

<details>
<summary><b>Справочник маршрутов по функциям</b></summary>

Пути ниже указаны относительно `/api`. Основой служит Node.js. Наличие обработчика на сайте зависит от [маршрутов Worker](hosted/runtime/worker.js) и разрешений пользователя.

| Область | Метод и путь | Назначение |
| --- | --- | --- |
| Состояние | `GET /health`, `GET /models`, `GET /limits` | Проверка конфигурации, доступных моделей и локальной оценки использования |
| Гость | `GET /guest/session` | Получить гостевую сессию |
| Вход | `POST /auth/send-code`, `POST /auth/register`, `POST /auth/login` | Подтвердить регистрацию или войти в два шага. После проверки пароля повтори POST /auth/login с полями email, challenge и verificationCode |
| Переключение | GET /auth/accounts, POST /auth/switch | Получить список и выбрать действующую сессию по id. POST /auth/logout с полем all=true завершает все сессии этого браузера |
| Сессия | `GET /auth/me`, `POST /auth/logout` | Прочитать пользователя или завершить сеанс |
| Профиль | `PATCH /auth/profile`, `PATCH /auth/account/username`, `PATCH /auth/account/email`, `PATCH /auth/account/password` | Изменить предпочтения и реквизиты |
| Диалоги | `GET /chats`, `POST /chats`, `PATCH /chats/:id` | Получить список, создать чат и изменить его данные |
| Перенос | `POST /chats/import` | Импортировать поддерживаемый JSON |
| Удаление | `DELETE /chats/:id`, `DELETE /chats` | Удалить один диалог или очистить историю |
| Ответ | `POST /chat`, `POST /chats/:id/stop` | Запросить ответ или остановить генерацию |
| Варианты | `PATCH /chats/:id/variant`, `POST /chats/:id/truncate` | Изменить активный вариант или отсечь продолжение истории |
| Память | `POST /memory/synthesize`, `POST /memory/rebuild` | Сформировать и пересобрать память |
| Файлы | `GET /files/index`, `GET /files/read`, `POST /attachments/preview` | Получить индекс и доступное содержимое, подготовить просмотр |
| Интерфейс | `POST /interface-ai` | Вспомогательные задачи, включая подсказки и перевод подписей |
| Canvas | `POST /canvas/chat`, `POST /canvas/save`, `POST /code/preview` | Запросить правку, сохранить блок, создать превью |
| Голос | `POST /voice/transcribe`, `POST /voice/speak` | Распознать речь или озвучить текст |
| Локальный запуск | `POST /code/run`, `POST /code/sessions` | Выполнить код или открыть интерактивную сессию |
| Управление процессом | `GET /code/sessions/:id/events`, `POST /code/sessions/:id/input`, `DELETE /code/sessions/:id` | Читать вывод, передавать ввод, завершать процесс |

</details>

<a id="tests"></a>

<h2><img src="assets/icons/forma-tools.svg" width="22" height="22" alt=""> Разработка и проверка изменений</h2>

| Команда из корня | Что проверяет или изменяет |
| --- | --- |
| `npm ci` | Ставит зафиксированные зависимости приложения |
| `npm start` | Запускает Express с текущим окружением |
| `npm run dev`, `npm run ai` | Запускает сервер с перезагрузкой при изменениях |
| `npm test` | Выполняет тесты из [test/](test/) |
| `npm run sync:check` | Сравнивает общие ресурсы и голосовые профили двух сборок |
| `npm run sync:site` | Переносит согласованный набор общих файлов и участков разметки в `hosted/` |

**Порядок для общей правки.** Сначала запусти `sync:check`. Если есть расхождения, сравни изменения обеих сторон. Затем внеси правку, запусти `sync:site`, проверь `git diff` и повтори `sync:check`. Поисковые движки проверяются отдельно. Синхронизация интерфейса их не заменяет.

Проверка обеих сборок в Bash из корня репозитория

```bash
(
  set -e
  npm run sync:check
  npm test
  cd hosted
  npm ci
  for suite in tests/*.mjs; do node "$suite"; done
  npm run build
)
```

Для PowerShell в каталоге `hosted` после `npm ci`

```powershell
Get-ChildItem tests -Filter *.mjs | ForEach-Object {
    node $_.FullName
    if ($LASTEXITCODE -ne 0) { throw "Ошибка в $($_.Name)" }
}
npm run build
```

[Проверки сайта](hosted/tests/) охватывают поиск и ранжирование, актуальность, поведение при сбоях, обработку изображений, функции чата, голосовые профили и Canvas. Часть тестов использует подготовленные ответы. Реальные квоты, качество речи и доступность внешних сервисов проверяй отдельно.

### Что делать, если что-то не работает

| Симптом | С чего начать |
| --- | --- |
| Ошибка импорта `node:sqlite` | Проверь версию Node в том же терминале, где запускаешь проект. После смены версии переустанови зависимости через `npm ci` |
| Открывается интерфейс, но нет генерации | Проверь `/api/health`, расположение `.env`, доступность модели и перезапуск процесса |
| Письмо не пришло | Локально проверь терминал и SMTP. На сайте проверь настройки почтового сервиса и секреты Worker |
| Пришёл 401 или 403 | Проверь сессию, ограничения гостя и совпадение адреса страницы с адресом API |
| Пришёл 413 | Проверь размер сообщения и вложений, затем ограничения прокси. Длинный текст передай в TXT |
| Пришёл 429 | Проверь, чей лимит сработал. Счётчики Forma и квота провайдера могут различаться |
| Страница долго ждёт, потом показывает весь ответ | Сравни прямое подключение и работу через прокси. Проверь буферизацию потока и тайм-аут чтения |
| В браузере сайт виден, а Forma не получает текст | Проверь, нужна ли авторизация или отрисовка JavaScript. Локально проверь путь к Chrome |
| Пропала история после смены окружения | Сверь учётную запись, `FORMA_DATA_DIR` и текущую базу. Сохрани старое хранилище до проверки |
| Canvas не сохраняет правку | Убедись, что это сохранённый диалог и открыт тот же вариант ответа. Скопируй код перед перезагрузкой при конфликте версий |
| Не открывается мини-чат или микрофон | Проверь HTTPS, разрешения браузера, всплывающие окна и поддержку Picture-in-Picture |

<a id="handover"></a>

<h2><img src="assets/icons/license.svg" width="22" height="22" alt=""> Передача проекта</h2>

При оценке Forma раздели исходники, инфраструктуру и права использования. В репозитории есть интерфейс, два серверных варианта, тесты и сборочные сценарии. Доступ к действующему сайту, чужие ключи, почтовый ящик и база пользователей не передаются вместе с клоном репозитория.

### Как перенести публичную версию

1. **Зафиксируй сборку.** Согласуй SHA коммита. Сделай резервную копию используемых данных. Сначала разверни проект в отдельном тестовом окружении.
2. **Подготовь среду Worker.** Сборка `hosted/` создаёт `dist/server/index.js`. Нужны совместимый обработчик запросов, SQL-привязка `DB` и объектное хранилище `BUCKET`. Для SMTP используется модуль `cloudflare:sockets`. Размещения одних статических файлов недостаточно.
3. **Раздели две базы.** [Миграции в drizzle](hosted/drizzle/) относятся к SQL-привязке. Отдельно получи схему Supabase с таблицами и функцией очистки. В [database.js](hosted/runtime/database.js) и [social.js](hosted/runtime/social.js) указан адрес конкретного проекта. Перед первым запросом переведи оба адреса на собственный проект и задай соответствующий `SUPABASE_SECRET_KEY`. Даже проверка здоровья сайта может запускать инициализацию.
4. **Подключи модель.** Рабочей версии нужны `GEMINI_API_KEY` и `GEMINI_MODEL`. Дополнительные ключи сайта задаются в `GEMINI_API_KEY_2` и `GEMINI_API_KEY_3`. Установи бюджеты и оповещения в кабинетах провайдеров.
5. **Настрой вход.** Встроенная [почта сайта](hosted/runtime/smtp.js) использует Gmail SMTP. Проверь `SMTP_USER`, `SMTP_PASS` и `SMTP_PORT`. Для социальных кнопок включи нужных провайдеров в Supabase Auth и настрой адреса возврата на собственный домен. Вход требует подтверждённый адрес почты.
6. **Собери и опубликуй.** Выполни проверки выше, сохрани предыдущую рабочую версию и опубликуй новую сборку через выбранный хостинг. У текущего сайта ChatGPT Sites публикация выполняется отдельно от отправки коммита в GitHub.
7. **Проверь откат.** Если новая версия ломает вход или запись истории, верни предыдущую совместимую сборку. Восстановление базы планируй отдельно, чтобы не потерять сообщения, созданные после обновления.

### Приёмка перед запуском

| Проверка | Ожидаемый результат |
| --- | --- |
| Регистрация и повторный вход | Код приходит на тестовую почту, история возвращается после входа |
| Два разных аккаунта | Чаты и изображения первого недоступны второму |
| Текст и поиск | Короткий вопрос даёт ответ, свежий запрос возвращает проверяемую ссылку и дату |
| Файлы | Изображение и код открываются в просмотре, CSV можно разобрать |
| Canvas | HTML открывается в превью, правка видна в сравнении и сохраняется после перезагрузки |
| Голос | Два выбранных профиля звучат различимо, воспроизведение можно остановить |
| Сбой провайдера | Пользователь видит ошибку, интерфейс разрешает повторную отправку |
| Восстановление | Из резервной копии открываются сообщения, файлы и настройки тестового профиля |

<a id="license"></a>

## Права и условия использования

В [LICENSE](LICENSE) и [лицензии веб-версии](hosted/LICENSE) указан режим Proprietary / All Rights Reserved. В [package.json](package.json) при этом стоит метка `ISC`. Перед коммерческой передачей согласуй с правообладателем расхождение и зафиксируй письменно разрешённые способы использования, модификации, распространения и смены бренда.

Отдельно оговори, входят ли в сделку права на графику и название, перенос действующего сайта, поддержка после передачи и будущие обновления. Сторонние компоненты сохраняют [собственные лицензии](hosted/THIRD_PARTY.md).

## Версии и дополнительная документация

- [История изменений и состав v2.6.0](CHANGELOG.md) · [Все релизы на GitHub](https://github.com/MrLyney/Forma-AI-Studio/releases)
- [Архитектура](ai-docs/architecture.md) · [Справочник API](ai-docs/api.md) · [Интеграция](ai-docs/integration.md)
- [Порядок совместной разработки](AGENTS.md) · [Проверки локального сервера](test/) · [Проверки сайта](hosted/tests/)

[Открыть Forma](https://forma-ai-studio.oakyak32.chatgpt.site/) · [Вернуться к демонстрации](#demo) · [Перейти к установке](#start)
