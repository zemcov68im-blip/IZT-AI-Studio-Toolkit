"""Browser smoke test, offline once Chromium and Playwright are installed."""
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROME_BIN"))
    page = browser.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("dialog", lambda d: d.accept())
    page.goto(Path(__file__).resolve().with_name("classic.html").as_uri())
    assert page.locator(".card").count() == 4
    assert "360" in page.inner_text("#timeline")

    def click(cmd):
        page.locator(f'[data-do="{cmd}"]:visible').first.click()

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
    expect(page.locator(".card")).to_have_count(1)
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
    click("help")
    click("jump1")
    assert page.locator('[data-do="attach"]').is_visible()
    # Record a synthetic canvas so the test uses no external or private files.
    import base64
    import io
    import wave
    import zipfile
    clip = base64.b64decode(page.evaluate("""async () => {
        const c = document.createElement('canvas'), ctx=c.getContext('2d')
        c.width=64;c.height=64
        const stream=c.captureStream(15), rec=new MediaRecorder(stream,{mimeType:'video/webm;codecs=vp8'})
        const chunks=[]
        rec.ondataavailable=e=>chunks.push(e.data)
        const done=new Promise(resolve=>rec.onstop=resolve)
        rec.start()
        for(let i=0;i<8;i++){
            ctx.fillRect(i*4,0,4,50)
            await new Promise(resolve=>setTimeout(resolve,80))
        }
        rec.stop(); await done
        stream.getTracks().forEach(t=>t.stop())
        return btoa(String.fromCharCode(...new Uint8Array(await new Blob(chunks).arrayBuffer())))
    }"""))
    raw = io.BytesIO()
    with wave.open(raw, "wb") as w:
        w.setparams((1, 2, 8000, 0, "NONE", "NONE"))
        w.writeframes(bytes(8000))
    for k, body, name, mime in [
        ("video", clip, "cam.webm", "video/webm"),
        ("audio", raw.getvalue(), "sample.wav", "audio/wav")
    ]:
        click("tab6" if k == "video" else "tab7")
        with page.expect_file_chooser() as picker:
            click("attach")
        picker.value.set_files({"name":name, "mimeType":mime,"buffer":body})
        page.locator(k).evaluate("async el=>{await el.play(); el.pause()}")
        page.fill("#mediaNote", k+" sample note")
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    click("detach")
    assert page.locator("audio").count() == 0
    click("undo")
    assert page.input_value("#mediaNote") == "audio sample note"
    page.keyboard.press("Control+y")
    assert not page.locator("audio").count()
    page.keyboard.press("Control+z")
    expect(page.locator("#state")).to_have_text("Сохранено в браузере")
    page.reload()
    page.wait_for_selector(".card")
    click("tab6")
    assert page.input_value("#mediaNote") == "video sample note"
    click("tab7")
    assert page.input_value("#mediaNote") == "audio sample note"
    click("tab4")
    for model in ["Seedance 2.6","HappyWan","Kling 4.0"]:
        page.select_option("#model",model)
        with page.expect_download() as grab:
            click("bundle")
        with zipfile.ZipFile(grab.value.path()) as z:
            assert z.testzip() is None
            assert z.read("audio-001-shot-01.wav") == raw.getvalue()
            assert z.read("video-001-shot-01.webm") == clip
            assert json.loads(z.read("job.json"))["model"] == model
            text=z.read("prompt.txt").decode().lower()
            assert all(x in text for x in ["@audio1","@video1","@image1","audio sample note","video sample note"])
    with page.expect_download() as grab:
        click("save")
    saved=grab.value.path().read_bytes()
    click("new")
    page.set_input_files("#open", {"name":"demo.json","mimeType":"application/json","buffer":saved})
    page.wait_for_selector(".card:nth-child(4)")
    click("tab7")
    assert page.input_value("#mediaNote") == "audio sample note"
    click("tab0")
    click("del")
    click("undo")
    assert page.locator(".card").count() == 4
    click("redo")
    assert page.locator(".card").count() == 3
    expect(page.locator("#state")).to_have_text("Сохранено в браузере")
    # Shared reference library: upload once, reuse across shots and projects.
    click("tab8")
    expect(page.locator("#libResults")).not_to_contain_text("Хранилище пока недоступно")
    click("refnew")
    pic = page.screenshot()
    page.set_input_files("#refFiles", {"name":"synthetic.png","mimeType":"image/png","buffer":pic})
    page.fill("#refTitle","Test character")
    page.fill("#refWorld","Test universe")
    page.fill("#refNote","Preserve costume")
    click("refsave")
    expect(page.locator(".refcard")).to_have_count(1)
    page.select_option("#libCategory","location")
    expect(page.locator(".refcard")).to_have_count(0)
    page.select_option("#libCategory","")
    page.fill("#libSearch","Test character")
    expect(page.locator(".refcard")).to_have_count(1)
    click("refview0")
    click("refall0")
    click("close")
    click("tab4")
    page.select_option("#model","HappyWan")
    page.select_option("#scope","all")
    assert "Preserve costume" in page.inner_text("#combined")
    with page.expect_download() as grab:
        click("bundle")
    with zipfile.ZipFile(grab.value.path()) as z:
        j=json.loads(z.read("job.json"))
        assert len(j["library"]) == 1
        assert j["library"][0]["shots"] == [1,2,3]
        assert z.read(j["library"][0]["path"]) == pic
    with page.expect_download() as grab:
        click("save")
    portable=grab.value.path().read_bytes()
    expect(page.locator("#state")).to_have_text("Сохранено в браузере")
    page.reload()
    page.wait_for_selector(".card")
    click("tab8")
    expect(page.locator(".refcard")).to_have_count(1)
    with page.expect_download() as grab:
        click("libexport")
    backup=grab.value.path().read_bytes()
    click("tab9")
    click("shelfsave")
    expect(page.locator('[data-do="shelfopen0"]')).to_be_visible()
    click("new")
    expect(page.locator(".card")).to_have_count(1)
    click("tab8")
    expect(page.locator(".refcard")).to_have_count(1)
    click("refadd0")
    click("tab4")
    assert "Preserve costume" in page.inner_text("#combined")
    page.set_input_files("#open", {"name":"portable.json","mimeType":"application/json","buffer":portable})
    expect(page.locator(".card")).to_have_count(3)
    click("tab4")
    assert "Preserve costume" in page.inner_text("#combined")
    click("tab8")
    click("refview0")
    click("refdelete0")
    expect(page.locator(".refcard")).to_have_count(0)
    click("tab4")
    assert "Preserve costume" in page.inner_text("#combined")
    click("tab8")
    page.set_input_files("#libFile",{"name":"library.json","mimeType":"application/json","buffer":backup})
    expect(page.locator(".refcard")).to_have_count(1)
    page.set_input_files("#libFile",{"name":"library.json","mimeType":"application/json","buffer":backup})
    expect(page.locator(".refcard")).to_have_count(1)
    click("tab10")
    expect(page.locator("#frameChoices .chooseFrame")).to_have_count(1)
    click("pick0")
    pic1 = page.screenshot()
    page.fill("#frameQuery","zz_no_match")
    pic2 = page.screenshot()
    page.set_input_files("#frameFiles", [
        {"name":"angle.png","mimeType":"image/png","buffer":pic1},
        {"name":"light.png","mimeType":"image/png","buffer":pic2}])
    expect(page.locator("[data-frame-note]")).to_have_count(3)
    click("zoomref1")
    click("close")
    page.fill('[data-frame-note="1"]',"Camera angle only")
    click("tab4")
    assert "Camera angle only" in page.inner_text("#combined")
    with page.expect_download() as grab:
        click("bundle")
    with zipfile.ZipFile(grab.value.path()) as z:
        assert len(json.loads(z.read("job.json"))["library"]) == 3
    expect(page.locator("#state")).to_have_text("Сохранено в браузере")
    page.reload()
    click("tab10")
    expect(page.locator('[data-frame-note="1"]')).to_have_value("Camera angle only")
    click("refremove1")
    expect(page.locator("[data-frame-note]")).to_have_count(2)
    click("undo")
    expect(page.locator("[data-frame-note]")).to_have_count(3)
    click("tab11")
    page.fill("#scriptText","1.5 | Test\n2 | Pilot: Hello\n1.5 | End")
    click("parse")
    expect(page.locator("#breakdown")).to_contain_text("5.00")
    click("replacescript")
    click("tab12")
    page.set_input_files("#takeUpload", {"name":"demo.webm","mimeType":"video/webm","buffer":clip})
    expect(page.locator("#take0")).to_have_count(1)
    page.fill('[data-cost="0"]',"0.25")
    click("reject0")
    expect(page.locator("#costTotal")).to_have_text("0.25")
    click("use0")
    page.set_input_files("#takeUpload", {"name":"demo.wav","mimeType":"audio/wav","buffer":raw.getvalue()})
    expect(page.locator("#take1")).to_have_count(1)
    expect(page.locator("#state")).to_have_text("Сохранено в браузере")
    page.reload()
    click("tab13")
    expect(page.locator("#view")).to_contain_text("demo.webm")
    expect(page.locator("#view")).to_contain_text("demo.wav")
    click("tab12")
    expect(page.locator("#costTotal")).to_have_text("0.25")
    assert not errors, errors
    browser.close()
