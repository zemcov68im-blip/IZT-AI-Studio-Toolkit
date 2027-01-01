import os, threading, functools
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright,expect
from pathlib import Path
import json
server=ThreadingHTTPServer(('127.0.0.1',0),SimpleHTTPRequestHandler)
threading.Thread(target=server.serve_forever,daemon=True).start()
errors=[]
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROME_BIN'))
    page=browser.new_page(viewport=dict(width=1440,height=900))
    page.set_default_timeout(6000)
    page.on('pageerror',lambda e: (errors.append(str(e)),print('JS error',e)))
    page.on('dialog',lambda d:d.accept())
    page.goto('http://127.0.0.1:%s/'%server.server_port)
    def click(k):page.locator('[data-op="'+k+'"]:visible').last.click()
    expect(page.locator('.reelClip')).to_have_count(6)
    page.wait_for_timeout(500)
    page.screenshot(type='jpeg',path='desk.jpg',quality=90)
    for width,height in [(390,844),(1280,720),(1920,1080)]:
        page.set_viewport_size(dict(width=width,height=height))
        page.screenshot(type='jpeg',path='s'+str(width)+'.jpg',quality=84)
        assert page.evaluate('document.body.scrollWidth <= innerWidth')
    page.set_viewport_size(dict(width=1440,height=900))
    click('step:1')
    expect(page.locator('#deckTime')).to_have_text('00:00:00:01')
    click('clip:1')
    expect(page.locator('#deckTime')).to_have_text('00:00:04:00')
    click('clip:0')
    page.locator('#dial-light').press('ArrowUp')
    expect(page.locator('.program img')).to_have_css('filter','brightness(1.01) contrast(1) saturate(1)')
    click('compareRaw')
    expect(page.locator('.program img')).to_have_css('filter','none')
    click('resetLight')
    page.locator('#fader-sound').press('ArrowDown')
    assert page.evaluate('s.levels.sound')==63
    click('togglePlay')
    page.wait_for_function('deck.running && deck.frame>2 && deck.active[0].level.gain.value>.6')
    click('togglePlay')
    click('silence:sound')
    assert page.evaluate('deck.active[0].level.gain.value')==0
    click('silence:sound')
    click('guides')
    expect(page.locator('.framed')).to_have_count(1)
    click('guides')
    click('watch')
    expect(page.locator('.screen')).to_be_visible()
    click('close')
    page.wait_for_function('deck && !deck.big')
    click('brief')
    page.fill('#directionNote','Проверить паузу')
    click('submit')
    expect(page.locator('.job')).to_have_count(30)
    expect(page.locator('.job').last).to_contain_text('Проверить паузу')
    click('tab:board')
    expect(page.locator('.shot')).to_have_count(6)
    def check_brand():
        expect(page.locator('.brandMark use')).to_have_count(2)
        assert page.locator('.brandMark use').evaluate_all('(parts) => parts.every(x => x.getBBox().width > 280)')
        icon=page.request.get(page.locator('link[rel=icon]').evaluate('(icon) => icon.href'))
        assert icon.ok and icon.body()[:6]==bytes((0,0,1,0,10,0))
    check_brand()
    page.locator('.brand').hover()
    expect(page.locator('.clapper')).to_have_css('animation-name','iztClap')
    page.emulate_media(reduced_motion='reduce')
    expect(page.locator('.clapper')).to_have_css('animation-name','none')
    page.mouse.move(800,800)
    page.emulate_media(reduced_motion='no-preference')
    page.screenshot(type='jpeg',path='board.jpg',quality=84)
    for width,height in [(390,844),(1280,720),(1920,1080)]:
        page.set_viewport_size(dict(width=width,height=height))
        page.screenshot(type='jpeg',path='board'+str(width)+'.jpg',quality=80)
        assert page.evaluate('document.body.scrollWidth <= innerWidth')
    page.set_viewport_size(dict(width=1440,height=900))
    click('select:1')
    page.fill('#action','Мира берёт фонарь')
    click('tab:team')
    click('dispatch')
    click('tasks')
    expect(page.locator('.job')).to_have_count(30)
    click('tab:archive')
    click('tab:people')
    click('tab:edit')
    click('tab:takes')
    click('tab:memory')
    click('films')
    click('studio')
    page.fill('#sn','North')
    page.fill('#fn','Test')
    page.fill('#idea','1.5 | Frost\n2 | Hello\n1.5 | End')
    click('submit')
    click('parse')
    click('submit')
    expect(page.locator('.shot')).to_have_count(3)
    assert page.evaluate('duration()')==120
    click('tab:team')
    expect(page.locator('.job')).to_have_count(15)
    page.locator('#job0').check()
    expect(page.locator('#jobProgress')).to_have_text('Выполнено 1 из 15')
    click('tab:archive')
    assert page.locator('.gallery article').count()==0
    click('addFile')
    page.set_input_files('#files','demo.webp')
    page.fill('#aname','Frost')
    click('submit')
    click('tab:board')
    click('select:0')
    expect(page.locator('#auto .ref')).to_have_count(1)
    click('frame')
    page.locator('.choice').first.click()
    click('scene')
    page.fill('#sceneName','Second')
    click('submit')
    click('tab:script')
    page.fill('#script','1 | Frost')
    click('parse')
    expect(page.locator('#defaultFrames')).to_be_checked()
    click('submit')
    expect(page.locator('.shot img')).to_have_count(1)
    click('prevscene')
    click('options')
    click('duplicate')
    click('undo')
    expect(page.locator('.shot')).to_have_count(3)
    page.wait_for_timeout(700)
    page.reload()
    click('tab:board')
    expect(page.locator('.shot')).to_have_count(3)
    assert page.evaluate('s.image && f.assets.length')==1
    click('export')
    with page.expect_download() as grab:
        click('backup')
    saved=json.loads(grab.value.path().read_text())
    assert len(saved['files'])==1
    click('close')
    click('films')
    click('film:0:0')
    click('tab:board')
    expect(page.locator('.shot')).to_have_count(6)
    assert page.evaluate('f.assets.length')==7
    click('tab:director')
    click('clip:2')
    click('attach:voice')
    click('diskTrack:voice')
    import wave,io
    sample=io.BytesIO()
    with wave.open(sample,'wb') as sound:
        sound.setparams((1,2,22050,0,'NONE',''))
        sound.writeframes(bytes(44100))
    page.set_input_files('#files',dict(name='voice.wav',mimeType='audio/wav',buffer=sample.getvalue()))
    click('submit')
    expect(page.locator('.channel.loaded')).to_have_count(2)
    assert page.evaluate('showAssets().length===8 && chosen(s,"voice")!==undefined')
    click('episodes')
    click('episode')
    page.fill('#episodeName','Other')
    page.fill('#sceneName','Other scene')
    click('submit')
    assert page.evaluate('ep.name==="Other" && showAssets().length===7 && f.people.length===2 && !sc.script && s.takes.length===0 && undo.length===0')
    click('tab:script')
    page.fill('#script','1 | Мира и лис')
    click('parse')
    click('submit')
    assert page.evaluate('references(f,s).length>=2 && !chosen(s,"voice")')
    click('episodes')
    page.screenshot(type='jpeg',path='episodes.jpg',quality=86)
    click('episodeOpen:0')
    expect(page.locator('.reelClip')).to_have_count(6)
    assert page.evaluate('idx()===2 && !!chosen(s,"voice") && undo.length===0 && sc.tasks.length===30')
    assert page.evaluate('checkFilm(f)===f')
    assert page.evaluate('''() => {
        let copy=jsonCopy(f);
        copy.episodes[0].scenes[0].shots[0].adjust={light:999};
        try{checkFilm(copy);return false}catch{}
        copy=jsonCopy(f);copy.assets.at(-1).episode=copy.episodes[1].id;
        try{checkFilm(copy);return false}catch{}
        return true
    }''')
    click('tab:board')
    click('play:all')
    expect(page.locator('.screen')).to_be_visible()
    click('close')
    assert not errors,errors
    browser.close()
server.shutdown()

# Exercise the actual disk-backed server in a fresh profile. Only test doubles
# supply AI results. The HTTP handler still checks origin and session token.
import tempfile, studio, workspace, shutil, urllib.request, urllib.error
with tempfile.TemporaryDirectory() as tmp,sync_playwright() as pw:
    workspace.DATA=Path(tmp)
    os.environ['OPENAI_API_KEY']='test'
    def fake_ai(j):
        assert j['confirmed'] and j['op']=='direction'
        return dict(report='test',shots=[dict(action='Тест',dialogue='',camera='40 мм',sound='',seconds=3)])
    studio.ai=fake_ai
    local=ThreadingHTTPServer(('127.0.0.1',0),studio.Handler)
    studio.HOST='127.0.0.1:%s'%local.server_port
    url='http://'+studio.HOST+'/'
    threading.Thread(target=local.serve_forever,daemon=True).start()
    try:
        urllib.request.urlopen(url+'db')
        raise AssertionError('Expected auth failure')
    except urllib.error.HTTPError as error:
        assert error.code in (403,404)
    browser=pw.chromium.launch(executable_path=os.getenv('CHROME_BIN'))
    page=browser.new_page(viewport=dict(width=1366,height=768))
    page.on('dialog',lambda d:d.accept())
    page.on('pageerror',lambda e: errors.append(str(e)))
    page.set_default_timeout(10000)
    page.goto(url)
    expect(page.locator('.reelClip')).to_have_count(6)
    expect(page.locator('.program img')).to_have_js_property('complete',True)
    media_url=page.locator('.program img').evaluate('el=>el.src')
    for address,headers in [(media_url,{}),(media_url,{'Sec-Fetch-Site':'cross-site'})]:
        try:
            urllib.request.urlopen(urllib.request.Request(address,headers=headers))
            raise AssertionError('Expected auth failure for media')
        except urllib.error.HTTPError as error:
            assert error.code==403
    for origin,code in [('https://example.org',403),(url.rstrip('/'),400)]:
        try:
            urllib.request.urlopen(urllib.request.Request(url+'run',data=b'{"op":"direction"}',headers={'X-IZT':studio.TOKEN,'Origin':origin}))
            raise AssertionError('Missing confirmation')
        except urllib.error.HTTPError as error:
            assert error.code==code
    click('tab:board')
    expect(page.locator('.shot')).to_have_count(6)
    expect(page.locator('.shot img').last).to_have_js_property('naturalWidth',586)
    page.wait_for_timeout(450)
    page.reload()
    click('tab:board')
    expect(page.locator('.shot')).to_have_count(6)
    check_brand()
    assert page.evaluate('token && !!cloud.tools.OpenAI')
    click('generate')
    for key in ['music','speech','sound','fish','image','banana','video']:
        page.select_option('#generator',key)
        expect(page.locator('#genText')).to_be_visible()
    click('close')
    click('ins:ai')
    click('stage')
    expect(page.locator('#lens')).to_be_visible()
    click('close')
    page.fill('#task','Уточни положение камеры')
    click('direct')
    click('submit')
    expect(page.locator('#modal h2')).to_contain_text('Предложенная постановка')
    click('submit')
    assert page.evaluate('s.action')=='Тест'
    click('undo')
    expect(page.locator('.shot')).to_have_count(6)
    assert page.evaluate('s.action')!='Тест'
    click('tab:edit')
    click('cut')
    click('submit')
    assert page.evaluate('sc.shots.length===7 && duration()===480')
    click('undo')
    expect(page.locator('.mixline.video button')).to_have_count(6)
    click('tab:board')
    click('add')
    page.fill('#action','Тестовый план')
    click('frame')
    page.locator('.choice').first.click()
    page.wait_for_timeout(650)
    page.reload()
    click('tab:board')
    expect(page.locator('.shot')).to_have_count(7)
    assert page.evaluate('s.action')=='Тестовый план'
    click('export')
    with page.expect_download() as grab:
        click('backup')
    saved=json.loads(grab.value.path().read_text())
    assert len(saved['files'])==7
    click('close')
    click('films')
    click('import')
    page.set_input_files('#files',dict(name='test.json',mimeType='application/json',buffer=json.dumps(saved).encode()))
    expect(page.locator('.topbar .crumb').first).to_contain_text('Копия')
    click('tab:board')
    expect(page.locator('.shot')).to_have_count(7)
    assert not errors,errors
    browser.close()
    local.shutdown()
