"""Browser smoke test, offline once Chromium and Playwright are installed."""
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROME_BIN"))
    page = browser.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("dialog", lambda d: d.accept())
    page.goto(Path(__file__).resolve().with_name("index.html").as_uri())
    assert page.locator(".card").count() == 4
    assert "360" in page.inner_text("#timeline")

    def click(cmd):
        page.locator(f'[data-do="{cmd}"]').first.click()

    click("lang")
    assert "On target" in page.inner_text("output")
    page.fill("#fps", "30")
    page.press("#fps", "Tab")
    assert "450" in page.inner_text("#timeline")
    page.fill("#duration", "1.5")
    page.press("#duration", "Tab")
    assert "00:00:01:15" in page.inner_text("#timeline")
    page.fill('[data-key="action"]', 'Fog, "waves"')
    for i in range(1, 6):
        click(f"tab{i}")
        assert page.inner_text("#view").strip()
    click("tab0")
    click("dup")
    assert page.locator(".card").count() == 5
    click("del")
    assert page.locator(".card").count() == 4
    for cmd in ["csv", "txt", "save"]:
        with page.expect_download() as grab:
            click(cmd)
        data = grab.value.path().read_text(encoding="utf-8-sig")
        assert "Fog" in data
    assert json.loads(data)["shots"][0]["frames"] == 45
    click("new")
    assert page.locator(".card").count() == 1
    page.set_input_files("#open", {"name":"demo.json","mimeType":"application/json","buffer":data.encode()})
    page.wait_for_selector(".card:nth-child(4)")
    page.reload()
    assert "Fog" in page.inner_text("#view")
    page.set_viewport_size({"width":390,"height":844})
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    click("tab4")
    page.select_option("#scope", "scene")
    page.select_option("#model", "Seedance 2.0")
    assert "4.5 s" in page.inner_text("#combined")
    click("preview")
    page.wait_for_selector("#player[open]")
    page.click("#pause")
    page.locator("#seek").press("End")
    assert "00:00:04:15" in page.inner_text("#clock")
    page.click("#closeplay")
    click("tab0")
    page.set_input_files("#photo", {"name":"demo.png", "mimeType":"image/png",
                                     "buffer":page.screenshot()})
    page.wait_for_selector(".card img")
    click("tab4")
    assert "@Image1" in page.inner_text("#combined")
    from generate import prepare
    for model in ["Seedance 2.0", "Kling 3.0"]:
        page.select_option("#model", model)
        page.fill("#duration", "2")
        page.press("#duration", "Tab")
        with page.expect_download() as grab:
            click("bundle")
        endpoint, args = prepare(grab.value.path())
        assert args["duration"] == "5"
        assert ("image_urls" in args) == model.startswith("Seedance")
    assert not errors, errors
    browser.close()
