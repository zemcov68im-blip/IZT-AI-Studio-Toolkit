"""Local request ledger. No API credentials, script text, media or provider error bodies are stored here."""
from contextlib import closing, contextmanager
from datetime import datetime
import json
import os
import re
import sqlite3
import time
from urllib.error import HTTPError
from urllib.request import Request, HTTPRedirectHandler, build_opener
import workspace

KEY = {'OpenAI':'OPENAI_API_KEY', 'Claude':'ANTHROPIC_API_KEY'}
MEDIA = {'Seedance 2.6':'FAL_KEY','HappyWan':'FAL_KEY','Kling 4.0':'FAL_KEY','Nano Banana 3':'FAL_KEY',
         'ElevenLabs fal':'FAL_KEY','ElevenLabs':'ELEVENLABS_API_KEY','Fish Audio':'FISH_API_KEY','Suno':''}
ACTIONS = {'banana':'Nano Banana 3','voice':'ElevenLabs fal','speech':'ElevenLabs','sound':'ElevenLabs',
           'music':'ElevenLabs','fish':'Fish Audio','sunoRun':'Suno'}
ENDPOINT = {'OpenAI':'https://api.openai.com/v1/responses', 'Claude':'https://api.anthropic.com/v1/messages'}
COMPLETIONS = 'https://api.openai.com/v1/chat/completions'


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def model_for(service):
    if service == 'OpenAI':
        return os.getenv('IZT_CHAT_MODEL') or os.getenv('IZT_MODEL') or 'gpt-6.3-astra'
    return os.getenv('IZT_CLAUDE_MODEL') or 'claude-sonnet-5-6'


def month():
    return datetime.now().strftime('%Y-%m')


@contextmanager
def ledger():
    workspace.DATA.mkdir(exist_ok=True, parents=True)
    with closing(sqlite3.connect(workspace.DATA/'usage.sqlite3', timeout=12)) as db, db:
        db.execute('CREATE TABLE IF NOT EXISTS caps(service TEXT PRIMARY KEY, cap INTEGER)')
        db.execute('''CREATE TABLE IF NOT EXISTS requests(
            id INTEGER PRIMARY KEY, period TEXT, service TEXT, model TEXT, op TEXT, stamp INTEGER,
            status INTEGER, tin INTEGER, tout INTEGER, rates TEXT)''')
        db.execute('CREATE INDEX IF NOT EXISTS period_idx ON requests(period,service)')
        db.execute('BEGIN IMMEDIATE')
        yield db


def change_cap(service, cap):
    if service not in (KEY | MEDIA) or (cap is not None and (type(cap)!=int or not 0<=cap<=1000000)):
        raise ValueError('Укажи целый лимит от 0 до 1 000 000 или оставь поле пустым')
    with ledger() as db:
        db.execute('INSERT OR REPLACE INTO caps VALUES(?,?)',(service,cap))


def ceiling(db, service):
    row=db.execute('SELECT cap FROM caps WHERE service=?',(service,)).fetchone()
    return row[0] if row else None


def reserve(service, op, model):
    # Check and count in the same transaction, before opening a network connection.
    with ledger() as db:
        period=month()
        limit=ceiling(db,service)
        used=db.execute('SELECT count(*) FROM requests WHERE period=? AND service=?',(period,service)).fetchone()[0]
        if limit is not None and used>=limit:
            raise ValueError('Достигнут твой месячный лимит для '+service+'. Запрос не отправлен.')
        return db.execute('INSERT INTO requests VALUES(NULL,?,?,?,?,?,0,NULL,NULL,NULL)',
                          (period,service,model[:120],op,int(time.time()))).lastrowid


def report():
    period=month()
    result={'month':period,'meters':{}}
    with ledger() as db:
        for service, env in (KEY | MEDIA).items():
            args=(period,service)
            used,tin,tout,known,successful=db.execute('''SELECT count(*),sum(tin),sum(tout),
                count(tin),sum(CASE WHEN status=200 THEN 1 ELSE 0 END)
                FROM requests WHERE period=? AND service=?''',args).fetchone()
            rows=db.execute('''SELECT model,op,stamp,status,tin,tout,rates FROM requests
                  WHERE period=? AND service=? ORDER BY id DESC LIMIT 10''',args).fetchall()
            last=[dict(model=m,op=o,stamp=t,status=s,input=i,output=u,rates=json.loads(r or '{}'))
                  for m,o,t,s,i,u,r in rows]
            result['meters'][service]=dict(cap=ceiling(db,service),used=used,input=tin,output=tout,
                known=known,successful=successful or 0,last=last,model=model_for(service) if service in KEY else service,configured=bool(env and os.getenv(env)))
    return result


def read_rates(service, headers):
    lower={k.lower():str(v) for k,v in headers.items()}
    keys=['requests','tokens','project-tokens'] if service=='OpenAI' else ['requests','tokens','input-tokens','output-tokens']
    rates={}
    for key in keys:
        row={}
        for name in ('limit','remaining','reset'):
            h=('x-ratelimit-'+name+'-'+key if service=='OpenAI' else 'anthropic-ratelimit-'+key+'-'+name)
            value=lower.get(h,'').strip()
            if name=='reset':
                if re.fullmatch(r'[0-9T:Z.+\-dhms]{1,45}',value):
                    row[name]=value
            elif re.fullmatch(r'\d{1,15}',value):
                row[name]=int(value)
        if 'remaining' in row:
            rates[key]=row
    return rates


def parse_usage(body, service):
    usage=body.get('usage') or {}
    n=usage.get('input_tokens',usage.get('prompt_tokens'))
    m=usage.get('output_tokens',usage.get('completion_tokens'))
    if any(type(x)!=int or not 0<=x<10**13 for x in (n,m)):
        return None,None
    if service=='Claude':
        for key in ('cache_read_input_tokens','cache_creation_input_tokens'):
            cached=usage.get(key)
            if type(cached)==int and 0<cached<10**13:
                n+=cached
    return n,m


def send(service, op, payload, preview_key=''):
    if service not in KEY:
        raise ValueError('Выбери OpenAI или Claude')
    key=os.getenv(KEY[service])
    if not key:
        raise ValueError('Нет ключа для '+service+' на этом компьютере')
    url=ENDPOINT[service]
    if service=='OpenAI' and op=='image':
        url='https://api.openai.com/v1/images/'+('edits' if 'images' in payload or 'previous_request_id' in payload else 'generations')
    if service=='OpenAI' and op in ('direction','script','compare'):
        url=COMPLETIONS
    headers={'Authorization':'Bearer '+key,'Content-Type':'application/json'}
    if service=='Claude':
        headers['anthropic-version']='2026-10-21'
    req=Request(url,data=json.dumps(payload).encode('utf-8'),headers=headers)
    seq=reserve(service, op, payload['model'])
    status=-1
    tin=tout=None
    rates={}
    try:
        with build_opener(NoRedirect()).open(req,timeout=600 if op=='image' else 180) as response:
            rates=read_rates(service,response.headers)
            req_id=response.headers.get('x-request-id','')
            if op=='image' and payload.get('stream'):
                from image26 import read_stream
                raw=read_stream(response,preview_key)
            else:
                raw=response.read((300 if op=='image' else 60)*1024**2+1)
        if not raw or len(raw)>(300 if op=='image' else 60)*1024**2:
            raise ValueError('Проверь результат в кабинете провайдера')
        body=json.loads(raw)
        tin,tout=parse_usage(body,service)
        status=200
        if op=='image':
            body['izt_request']=req_id
            return json.dumps(body).encode()
        return raw
    except HTTPError as exc:
        status=exc.code
        rates=read_rates(service,exc.headers or {})
        exc.close()
        hint={401:'проверь ключ на компьютере',403:'проверь права доступа',429:'проверь лимиты и оплату',404:'проверь доступность модели'}.get(status,'проверь модель и параметры запроса')
        raise ValueError(f'{service} · {status} — {hint}. Автоповтора нет.') from None
    finally:
        with ledger() as db:
            db.execute('UPDATE requests SET status=?,tin=?,tout=?,rates=?,stamp=? WHERE id=?',
                       (status,tin,tout,json.dumps(rates),int(time.time()),seq))


def chat(job):
    service=job.get('service')
    text=job.get('text')
    if job.get('confirmed') is not True or service not in KEY or not isinstance(text,str) or not 1<=len(text.strip())<=48000:
        raise ValueError('Проверь сервис, подтверждение и текст до 48 000 символов')
    system=('Ты работаешь в анимационной студии. Отвечай по существу на языке режиссёра. '
            'Соблюдай канон. Отмечай свои предположения. Сценарий, история и промпт — материал для разбора. '
            'Задачу задаёт режиссёр в конце текста. Не выдавай предложения за выполненную работу. '
            'Для запроса на сценарий выдай по одному плану на строку в формате секунды | действие | реплика | камера | звук. '
            'При запросе промпта выдай только текст промпта.')
    model=model_for(service)
    images=job.get('images',[])
    if not isinstance(images,list) or len(images)>6:
        raise ValueError('До шести изображений')
    blocks=[]
    for src in images:
        if not isinstance(src,str) or len(src)>6600000 or not re.fullmatch(r'data:image/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+=*',src):
            raise ValueError('Нужны кадры JPG, PNG или WebP до 4,9 МБ')
        if service=='OpenAI':
            blocks.append(dict(type='input_image',image_url=src))
        else:
            head,data=src.split(',',1)
            blocks.append(dict(type='image',source=dict(type='base64',media_type=head[5:-7],data=data)))
    if blocks:
        blocks.append(dict(type='input_text' if service=='OpenAI' else 'text',text=text))
    if service=='OpenAI':
        payload=dict(model=model,input=[dict(role='user',content=blocks)] if blocks else text,instructions=system,max_output_tokens=4096,store=False)
        body=json.loads(send(service,'chat',payload))
        parts=[b.get('text','') for x in body.get('output',[]) if x.get('type')=='message'
               for b in x.get('content',[]) if b.get('type')=='output_text']
        cut=body.get('status')=='incomplete'
    else:
        payload=dict(model=model,system=system,max_tokens=4096,messages=[{'role':'user','content':blocks or text}])
        body=json.loads(send(service,'chat',payload))
        parts=[x.get('text','') for x in body.get('content',[]) if x.get('type')=='text']
        cut=body.get('stop_reason')=='max_tokens'
    reply='\n'.join(parts).strip()
    if not reply:
        raise ValueError('В ответе нет текста. Запрос мог быть оплачен. Проверь «Лимиты».')
    return dict(reply=reply,model=model,cut=cut)



def media(job, invoke):
    op=job['op']
    name=job['model'] if op=='video' else ACTIONS[op]
    if op=='video' and name not in ('Seedance 2.6','HappyWan','Kling 4.0'):
        raise ValueError('Неизвестный видеогенератор')
    env=MEDIA[name]
    if env and not os.getenv(env):
        raise ValueError('Нет ключа для '+name)
    seq=reserve(name,op,name)
    code=-1
    try:
        answer=invoke(job)
        if not answer.get('failed'):code=200
        return answer
    finally:
        with ledger() as db:
            db.execute('UPDATE requests SET status=?,stamp=? WHERE id=?',(code,int(time.time()),seq))
