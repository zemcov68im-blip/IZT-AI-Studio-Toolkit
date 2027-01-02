"""Fixed service endpoints. No external request is made at app startup."""
from pathlib import Path
import metering
import base64, json, os, re, shutil, tempfile, subprocess
from urllib.request import Request, urlopen

def stage(j):
    binary=os.getenv('IZT_BLENDER') or shutil.which('blender')
    if not binary:
        raise ValueError('Установи Blender и укажи путь в IZT_BLENDER')
    for k,lo,hi in [('frames',1,12000),('fps',1,120),('lens',8,300),('count',1,12),('move',0,5),('size',0,4)]:
        if not isinstance(j[k],int) or not lo<=j[k]<=hi:
            raise ValueError('Проверь параметры сцены. Максимум 12 000 кадров.')
    ext=j['ext']
    if ext not in ('fbx','blend'):
        raise ValueError('Неверный формат')
    with tempfile.TemporaryDirectory() as d:
        path=Path(d)/('Layout.'+ext)
        inp=Path(d)/'parameters.json'
        resolution={'16:9':[1920,1080],'9:16':[1080,1920],'4:3':[1440,1080],'1:1':[1080,1080]}[j['ratio']]
        inp.write_text(json.dumps({**j,'resolution':resolution,'out':str(path)}),encoding='utf-8')
        script=Path(__file__).with_name('stage.py').resolve()
        subprocess.run([binary,'--background','--factory-startup','--disable-autoexec','--python-exit-code','1',
                        '--python',str(script),'--',str(inp)],cwd=d,timeout=240,check=True)
        return path.read_bytes()

def key(name):
    value=os.getenv(name)
    if not value:
        raise ValueError('Задай '+name+' и перезапусти студию')
    return value

def post(url,headers,payload):
    if url==metering.ENDPOINT['OpenAI']:
        return metering.send('OpenAI','image',payload)
    req=Request(url,data=json.dumps(payload).encode('utf-8'),headers={**headers,'Content-Type':'application/json'})
    with urlopen(req,timeout=600) as response:
        raw=response.read(60*1024**2+1)
    if not 0<len(raw)<=60*1024**2:
        raise ValueError('Проверь результат в кабинете провайдера')
    return raw

# Accept only known controls. Old projects can omit settings entirely.
def options(j):
    opt=j.get('settings',{})
    if not isinstance(opt,dict):
        raise ValueError('Неверные настройки')
    result={}
    def choice(k,allowed,field=None):
        if k not in opt:
            return
        if opt[k] not in allowed:
            raise ValueError('Проверь параметр '+k)
        result[field or k]=opt[k]
    def flag(k,field):
        choice(k,['Вкл','Выкл'],field)
        if field in result:
            result[field]=result[field]=='Вкл'
    def level(k,field):
        if k in opt:
            if type(opt[k]) is not int or not 0<=opt[k]<=100:
                raise ValueError('Проверь значение '+k)
            result[field]=opt[k]/100
    op=j['op']
    if op=='video':
        name=j['model']
        choice('resolution',['480p','720p','1080p'] if name=='HappyWan' else ['720p','1080p','4k'])
        if name=='Seedance 2.6':
            flag('audio','generate_audio')
            choice('bitrate',['standard','high'],'bitrate_mode')
        elif name=='HappyWan':
            flag('audio','audio')
        elif name=='Kling 4.0':
            flag('hdr','hdr')
            if result.get('hdr') and result.get('resolution')=='720p':
                raise ValueError('HDR требует 1080p или 4K')
    elif op=='banana':
        choice('resolution',['1K','2K','4K','8K'])
        choice('format',['jpeg','png','webp'],'output_format')
    elif op=='image':
        choice('size',['auto','1536x1024','1024x1024','1024x1536'])
        choice('quality',['auto','high','medium','low'])
    elif op in ('speech','voice'):
        level('stability','stability')
        level('similarity','similarity_boost')
        if op=='speech' and result:
            return {'voice_settings':result}
    elif op=='fish':
        level('temperature','temperature')
    elif op=='music':
        choice('engine',['music_v1','music_v2','music_v2_5'],'model_id')
    elif op=='sound':
        level('influence','prompt_influence')
    return result

def remote(j):
    op=j['op']
    if op=='image':
        content=[{'type':'input_text','text':j['prompt']}]
        for src in j['image']:
            if not re.match(r'^data:image/(png|jpeg|webp);base64,',src):
                raise ValueError('Нужны PNG, JPG или WebP')
            content.append({'type':'input_image','image_url':src})
        payload={'model':os.getenv('IZT_IMAGE_HOST','gpt-4.1'),
                 'input':[{'role':'user','content':content}],
                 'tools':[{'type':'image_generation','output_format':'png',**options(j)}],
                 'tool_choice':{'type':'image_generation'},'store':False}
        body=post('https://api.openai.com/v1/responses',{'Authorization':'Bearer '+key('OPENAI_API_KEY')},payload)
        result=next((x.get('result') for x in json.loads(body)['output'] if x['type']=='image_generation_call'),None)
        if not result:
            raise ValueError('OpenAI не вернул изображение. Проверь запрос.')
        return {'data':'data:image/png;base64,'+result}
    text=j['text'].strip()
    if not 1<=len(text)<=4100:
        raise ValueError('Укажи от 1 до 4100 символов')
    if op=='fish':
        raw=post('https://api.fish.audio/v1/tts',{'Authorization':'Bearer '+key('FISH_API_KEY'),'model':'s3-pro'},
                 {'text':text,'format':'mp3','reference_id':j['voice'],**options(j)})
    else:
        if op=='speech':
            if not re.fullmatch('[a-zA-Z0-9_-]{1,100}',j['voice']):
                raise ValueError('Проверь ID голоса')
            endpoint='text-to-speech/'+j['voice']
            payload={'text':text,'model_id':'eleven_multilingual_v2'}
        elif op=='sound' and .5<=j['seconds']<=30:
            endpoint='sound-generation'
            payload={'text':text,'duration_seconds':j['seconds']}
        elif op=='music' and 3<=j['seconds']<=600:
            endpoint='music'
            payload={'prompt':text,'music_length_ms':int(j['seconds']*1000),'force_instrumental':j.get('vocal') is not True}
        else:
            raise ValueError('Длина музыки от 3 до 600 секунд, шумов от 0,5 до 30 секунд.')
        payload.update(options(j))
        raw=post('https://api.elevenlabs.io/v1/'+endpoint+'?output_format=mp3_44100_128',
                 {'xi-api-key':key('ELEVENLABS_API_KEY')},payload)
    return dict(data='data:audio/mpeg;base64,'+base64.b64encode(raw).decode('ascii'))

