<img src="logo.svg" width="56" alt="IZT">

# IZT AI Studio Toolkit · 1.0

**Plan shots, check timing and prepare video prompts in one local workspace.**  
Developed by IZT Studio · English / Русский · MIT

**[Открыть приложение / Launch Studio](https://zemcov68im-blip.github.io/IZT-AI-Studio-Toolkit/)** · [Release 1.0.0](https://github.com/zemcov68im-blip/IZT-AI-Studio-Toolkit/releases/tag/v1.0.0) · [Download ZIP](https://github.com/zemcov68im-blip/IZT-AI-Studio-Toolkit/archive/refs/heads/main.zip) · [Что нового / Release notes](CHANGELOG.md) · [Пример / Example](example.json)

## Быстрый старт

1. Скачай ZIP, распакуй и открой **index.html** в Chrome или Edge. Встроенный пример «Маяк на рассвете» занимает 15 секунд при 24 кадрах/с.
2. Выбери план на шкале или карточке. Меняй длительность, сцену, крупность, движение камеры, действие и звук в панели плана. Стрелки меняют порядок планов. «Копия» создаёт черновик.
3. В «Персонажах» задай постоянные признаки героя. Отметь героя в нужных планах. Вкладка «Промпты» соединит его описание со стилем проекта и действием. Проверь текст и скопируй его в свой видеосервис.
4. Нажми «＋ Референс», чтобы добавить рисунок. Выбери «Печать» в раскадровке для печати или сохранения в PDF средствами браузера.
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

One project is autosaved locally when browser storage is available. Export **JSON** before closing, clearing storage or opening another file. Imported images become JPEG previews up to 1280 px on the longest side. Retain your originals. JSON may contain private material. Never commit production projects to this public repository.

Браузер хранит один текущий проект. При превышении лимита памяти появится предупреждение. Сохраняй каждый проект отдельно в JSON. Внутри есть текст и уменьшенные копии рисунков. Храни исходники отдельно. Приложение не загружает проекты на сервер.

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
