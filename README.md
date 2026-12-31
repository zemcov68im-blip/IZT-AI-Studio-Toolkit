<img src="logo.svg" width="56" alt="IZT">

# IZT AI Studio Toolkit · 3.0

**Plan shots, check timing and prepare video prompts in one local workspace.**  
Developed by IZT Studio · English / Русский · MIT

**[Открыть приложение / Launch Studio](https://zemcov68im-blip.github.io/IZT-AI-Studio-Toolkit/)** · [Release 3.0.0](https://github.com/zemcov68im-blip/IZT-AI-Studio-Toolkit/releases/tag/v3.0.0) · [Download ZIP](https://github.com/zemcov68im-blip/IZT-AI-Studio-Toolkit/archive/refs/heads/main.zip) · [Что нового / Release notes](CHANGELOG.md) · [Пример / Example](example.json)

## 3.0 · От сценария до MP4

1. Сохрани текущий проект в JSON и отдельно экспортируй библиотеку. При смене адреса студии импортируй их заново. Паспорта из раздела «Персонажи» сохраняются в общей базе этого браузера для текущего адреса. Для переноса добавь героев в проект и сохрани его JSON.
2. Во вкладке «Сценарий» введи по плану на строку, например `2 | Пилот: Поехали!`. Проверь разбор и добавь планы. Подбор референсов сравнивает слова в именах файлов или карточек с текстом выбранного плана и героями. Нажми на совпадение для привязки.
3. В «Дублях и озвучке» импортируй файлы (до 50 МБ каждый, до 120 МБ дублей суммарно). Отметь по одному видео и голосу на план. Цену вводи вручную. Сумма учитывает отклонённые дубли, удаление плана убирает его расходы. Системный голос служит для прослушивания.
4. В «Монтаже» выставь порядок планов, начало видео и длительность. Выбранная озвучка заменяет звук видео. Просмотр приблизительный. Для MP4 установи FFmpeg с libx264 и ffprobe в PATH. Предел 300 планов и 30 минут. Сначала проверь короткий фрагмент.

### Запуск на компьютере

Распакуй ZIP. Установи Python 3.10+ и открой start.bat или выполни `python studio.py`. Оставь окно открытым. Адрес http://127.0.0.1:8765. Без ключей доступны монтаж и импорт.

Для платных функций задай переменные среды до запуска. OPENAI_API_KEY нужен для анализа текста и проверки одного остановленного кадра выбранного видео по первым четырём прикреплённым изображениям. Ответ добавится к заметкам дубля. Модель можно изменить через IZT_MODEL. Для видео и озвучки установи `py -3 -m pip install fal-client` и задай FAL_KEY. Проверь тариф и права на передачу данных. После подтверждения материалы отправляются провайдеру. Перед повтором проверь историю запросов. Не добавляй ключи в исходники или проект.

**English.** Save project JSON and export your library separately before changing origins. Script splits lines into shots and suggests references by keyword. Store character profiles in Characters. Import takes, select video and replacement audio, record costs manually and preview cuts. Run Python 3.10+ via start.bat or `python studio.py` for local FFmpeg/ffprobe MP4 export. Optional experimental paid actions use OPENAI_API_KEY for breakdown and single-frame review, FAL_KEY and fal-client for video and speech. Confirm only if you agree to transmit the selected content. Live paid calls have not been tested.

## Новое в 2.0 / New in 2.0

- **Библиотека референсов** общая для всех проектов и хранится в IndexedDB этого браузера. Добавь один раз изображения, видео и аудио. Укажи мир, категорию и назначение. Можно выбрать один файл, несколько файлов, импортировать готовый JSON или сохранить текущий референс плана.
- В библиотеке выбери номер плана и «В план». В карточке файла есть «Во все планы». В редакторе плана можно отсоединить файл или открыть библиотеку.
- Проект хранит независимые копии подключённых файлов; изменения и удаления в общей библиотеке не затрагивают старые проекты. Один и тот же файл, подключённый к нескольким планам, включается в ZIP один раз; его номер указан в промпте и в job.json.
- В «Мои проекты» архивируй текущий проект. При переключении студия сохраняет предыдущий проект в архиве, если IndexedDB доступна. Скачай отдельный JSON и резервную копию библиотеки для переноса или восстановления.
- Ограничения: 256 МБ на библиотеку, 50 МБ на один файл, 128 МБ на библиотечные референсы одного проекта, до 100 архивных проектов. Свободное место зависит от браузера. Нет общей синхронизации между устройствами. Не публикуй свои производственные JSON и ZIP.

Shared reference library, world/category filters, per-shot or all-shot attachment, project shelf, private browser storage and portable backups. Asset snapshots are immutable for existing projects. ZIP includes shared files once, with numbered references and manifest. Size limits: 256 MB library, 50 MB each file, 128 MB library refs per project, 100 archived projects. Browser storage quotas may be lower. No automatic AI generation or cloud sync.

## 1.2 / Existing features

Открой «Как создать видео?» для навигации. Выбери план на шкале и добавь по желанию один видеореференс и один аудиореференс. На каждой вкладке можно воспроизвести файл и уточнить, что из него взять. Лимит проекта на видео и аудио вместе составляет 60 МБ. Для больших проектов автосохранение использует IndexedDB. При ошибке сохранения скачай JSON до закрытия страницы. История отмены действует до перезагрузки, до 40 действий, меньше при больших файлах. Ctrl/Cmd+Z отменяет изменение, Ctrl/Cmd+Shift+Z или Ctrl+Y повторяет его.

В «Промптах» выбери Seedance 2.6, HappyWan или Kling 4.0. Эти профили готовят текст и ZIP для ручной загрузки. Нумерация по типу файла начинается с единицы в пределах выбранных планов. Распакуй ZIP, проверь ограничения сервиса и привязки через @ после загрузки. Видео и аудио включаются в оригинальном виде. Совместимость кодеков зависит от браузера. JSON и ZIP могут содержать личные материалы.

Select a shot and attach one optional video and audio sample each. Play the files, add notes and export the selected shots. The total audio/video limit is 60 MB per project. Original clips go into JSON and ZIP. Browser codec support varies. Larger projects use IndexedDB. Undo and redo are session-only. New profiles are manual prompt templates. Verify attachment names and supported inputs in your generator before submission.

## Быстрый старт

1. Скачай ZIP, распакуй и открой **index.html** в Chrome или Edge. Встроенный пример «Маяк на рассвете» занимает 15 секунд при 24 кадрах/с.
2. Выбери план на шкале или карточке. Меняй длительность, сцену, крупность, движение камеры, действие и звук в панели плана. Стрелки меняют порядок планов. «Копия» создаёт черновик.
3. В «Персонажах» задай постоянные признаки героя. Отметь героя в нужных планах. Вкладка «Промпты» соединит его описание со стилем проекта и действием. Проверь текст и скопируй его в свой видеосервис.
4. Нажми «＋ Картинка плана», чтобы добавить рисунок. Выбери «Печать» в раскадровке для печати или сохранения в PDF средствами браузера.
5. Во вкладке «Производство» контролируй статус и исполнителя. CSV содержит монтажный лист, TXT — промпты, JSON — редактируемый проект с рисунками.

**Проверка на примере.** Поменяй 24 на 30 FPS. Четыре плана по 4, 3, 3 и 5 секунд займут 450 кадров. Укороти первый план до 3,5 секунды. В итоге получится 435 кадров и отклонение −15 кадров от цели.

## Quick start

Extract the ZIP and open **index.html** in a modern browser. Choose **English**, then **Demo** for an English sample. Changing language keeps existing project text intact. Save important edits to JSON before switching projects.

| View | What to do |
| --- | --- |
| Storyboard | Select a shot, attach a drawing, set duration, clone and reorder with arrows. Print to PDF using your browser. |
| Characters | Define consistent features, then tick the cast in the inspector. |
| Camera | Review framing, motion and lens notes across cuts. |
| Audio | Review dialogue and cues against shot boundaries. |
| Prompts | Copy each draft or export all shots as TXT. No model calls or media generation. |
| Production | Track owners and status from draft through review to completion. |

## Storage and timing / Хранение и хронометраж

The active project is autosaved locally when browser storage is available; the other projects are archived in the shelf. Export **JSON** before closing, clearing storage or opening another file. Imported images become JPEG previews up to 1280 px on the longest side. Retain your originals. JSON may contain private material. Never commit production projects to this public repository.

Браузер хранит текущий проект и архив проектов. При превышении лимита памяти появится предупреждение. Сохраняй каждый проект отдельно в JSON. Внутри есть текст и уменьшенные копии рисунков. Храни исходники отдельно. Приложение не загружает проекты на сервер.

Integer 1–120 fps. Durations round to the nearest frame, minimum one frame. Changing FPS retimes each shot independently. Out points are exclusive. Up to 1,000 shots and 200 characters. Images accepted per shot are JPEG, PNG or WebP up to 25 MB. The sound view holds text cues only.

## Development

Run `node test_core.cjs` with Node 18 or newer. For browser tests install Python 3 and run

```sh
python -m pip install playwright
python -m playwright install chromium
python test_ui.py
```

For bug reports, provide a minimal fictional project, browser version, expected timing and actual results. Contributions should include a regression test and both UI languages.

[MIT](LICENSE)

## 1.2 · От раскадровки к ролику

1. Сохрани текущий проект в JSON. Открой файл версии 1.0 или создай новый.
2. «Просмотр» воспроизводит статичные рисунки по таймкодам. Ползунок останавливает воспроизведение на выбранном кадре. Реплики и звуки отображаются текстом.
3. Открой «Собрать промпт». Выбери весь проект или номер сцены текущего плана. Одинаковые номера объединяются в порядке монтажа. Таймкоды отсчитываются от нуля. Здесь «Просмотр» учитывает выбор.
4. Выбери профиль, скопируй единый текст либо нажми «Скачать ZIP с промптом и файлами». Архив содержит prompt.txt, job.json и JPEG из проекта. Встроенные схематические рисунки демонстрации в архив не входят.
5. Seedance использует нумерацию @Image по порядку загруженных рисунков. Для Kling 3.0 нужен рисунок первого плана. Остальные указания передаются в тексте. Точное соблюдение склеек и частоты кадров моделью не гарантируется.

## Optional fal API / Дополнительная генерация

Only Seedance 2.0 and Kling 3.0 bundles without audio/video or library attachments are supported by this script. The website sends nothing to fal. Use Python 3.10+ and the local generate.py script from the release. Use only material you are allowed to share. Keep credentials outside the browser, repository and project files.

Проверка ZIP локальная и бесплатная. Замени scene.zip именем скачанного архива.

```sh
python generate.py scene.zip
```

Paid submission requires a separate fal account, a local FAL_KEY environment variable and the fal-client package. Review the provider price and data policy first. The script sends the prompt and relevant JPEGs with audio generation enabled only after --submit and explicit YES. It prints a request ID and the resulting video URL. Check the provider dashboard before retrying an interrupted request.

Для платного запуска установи fal-client и задай FAL_KEY локально. Только команда с --submit и ввод YES передают текст и выбранные изображения внешнему сервису и могут списать средства. Сначала проверь тариф. Ключ в JSON не записывай.

```sh
python -m pip install fal-client
python generate.py scene.zip --submit
```

[Seedance reference API](https://fal.ai/models/bytedance/seedance-2.0/reference-to-video/api) · [Kling image API](https://fal.ai/models/fal-ai/kling-video/v3/standard/image-to-video/api)
