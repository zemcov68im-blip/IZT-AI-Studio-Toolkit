# IZT AI Studio Toolkit

Developed by IZT Studio.

An offline bilingual shot planner for animation and AI video preproduction.
Open index.html in a modern browser. No installation, accounts or network calls.
Switch the UI to English with the top button. Your text stays in its original language.

Enter one shot per line, for example

    1.5 | Wide | Fog rolls over the pier | Slow push | Waves
    0.5 | Close-up | The beacon flashes | Locked | Click

At 24 fps the two shots occupy 36 and 12 frames. Set the target to 2 seconds.
The timecode ends at 00:00:02:00. Out points are exclusive.
Export CSV for a spreadsheet or TXT for prompt drafts. No model is called.
Use integer 1–120 fps and whole-frame durations up to 24 hours per shot.
Use a dot or comma for decimals. The pipe separator is reserved.
Edits are in memory only. Export before closing or reloading.

## Быстрый старт

Открой index.html в браузере. Замени пример своими планами.
В каждой строке укажи длительность в секундах, крупность, действие,
движение камеры и звук через |. Для тишины напиши «тишина».
При 24 кадрах/с 1,5 секунды дают 36 кадров. Конечный таймкод
совпадает с началом следующего плана. Перед закрытием скачай CSV или TXT.
Программа не отправляет данные в сеть и не генерирует видео.

## Contributing

Run python test_ui.py with Python 3, Playwright and Chromium installed.
Include a minimal fictional shot list and expected frame counts in bug reports.
Keep private production assets out of issues and pull requests.

MIT license.
