from pathlib import Path
from shutil import which
from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=which('chromium'))
    page = browser.new_page()
    page.goto(Path(__file__).with_name('index.html').as_uri())
    assert page.locator('article').count() == 3
    assert '240' in page.inner_text('output')
    page.click('#lang')
    assert 'On target' in page.inner_text('output')
    page.fill('#shots', '1,5 | Wide | =1 | Static | Boom\n0.5 | CU | Blink | Pan | "Click"')
    assert '00:00:02:00' in page.inner_text('output')
    for button, expected in [('#save', ['"36"', "'=1", '""Click""']), ('#txt', ['Blink', 'Sound'])]:
        with page.expect_download() as dl:
            page.click(button)
        data = dl.value.path().read_text(encoding='utf-8')
        assert all(x in data for x in expected)
    for bad in ['', '1 | missing', '0.1 | a | b | c | d', '-1 | a | b | c | d']:
        page.fill('#shots', bad)
        assert page.is_disabled('#save')
    browser.close()
