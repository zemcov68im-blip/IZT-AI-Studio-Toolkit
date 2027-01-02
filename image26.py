"""Typed GPT Image 2.6 requests. Private media travels only in the reviewed request."""
import json,re,time
import metering

previews={}
def read_stream(response,job):
    done=[]
    usage={}
    for line in response:
        if not line.startswith(b'data:') or line[5:].strip()==b'[DONE]':continue
        event=json.loads(line[5:])
        typ=event.get('type','')
        if typ.endswith('partial_image') and job:
            previews[job]=(time.time(),event['b64_json'])
        elif typ.endswith('completed'):
            done.append(dict(b64_json=event['b64_json']))
            usage=event.get('usage') or {}
        elif 'error' in event:raise ValueError('Ошибка в потоке изображений')
    return json.dumps(dict(data=done,usage=usage)).encode()

def preview(key):
    for k,(stamp,_) in list(previews.items()):
        if time.time()-stamp>600:previews.pop(k,None)
    return dict(data=previews.pop(key,(0,''))[1])

def payload(j):
    cfg=j.get('settings',{})
    def choose(key,choices):
        value=cfg.get(key,choices[0])
        if value not in choices:raise ValueError('Проверь '+key)
        return value
    def number(key,val,lo,hi):
        raw=cfg.get(key,val)
        if not re.fullmatch('[0-9]{1,6}',str(raw)) or not lo<=int(raw)<=hi:raise ValueError('Проверь '+key)
        return int(raw)
    model='gpt-image-2.6-'+choose('engine',['sunburst','flare'])
    fmt=choose('format',['png','jpeg','webp','gif','svg'])
    size=cfg.get('size','auto')
    if size=='custom':size=cfg.get('custom','')
    if size!='auto':
        if not re.fullmatch('[0-9]{2,4}x[0-9]{2,4}',size):raise ValueError('Проверь размеры')
        w,h=map(int,size.split('x'))
        if min(w,h)<16 or w%16 or h%16 or max(w,h)>3840 or max(w,h)>3*min(w,h) or (fmt!='gif' and not 655360<=w*h<=8294400):
            raise ValueError('Обе стороны кратны 16, до 3840, пропорция до 3:1. От 655 360 до 8 294 400 пикселей для кадра.')
    p=dict(model=model,prompt=j['prompt'],size=size,quality=choose('quality',['auto','low','medium','high','xhigh','max']),
           complexity=choose('complexity',['high','medium','low']),output_format=fmt,n=number('variants',1,1,10),
           background=choose('background',['auto','opaque','transparent']),moderation=choose('moderation',['auto','low']))
    if p['background']=='transparent' and fmt not in ['png','webp']:raise ValueError('Для прозрачности выбери PNG или WebP')
    if fmt in ['jpeg','webp']:p['output_compression']=number('compression',100,0,100)
    if fmt=='gif':
        p.update(frame_count=number('frames',9,2,16),frame_duration_ms=number('delay',200,20,2000))
    if fmt=='svg':
        if p['n']!=1:raise ValueError('Для SVG выбери один результат')
        if cfg.get('author'):
            if not re.fullmatch('[a-zA-Z0-9._-]{1,90}',cfg['author']):raise ValueError('Проверь модель SVG')
            p['svg']=dict(model=cfg['author'])
            if cfg.get('effort'):p['svg']['reasoning']=dict(effort=choose('effort',['none','minimal','low','medium','high','xhigh','max']))
    partial=number('partials',0,0,3)
    if partial:
        if fmt in ('svg','gif') or p['n']!=1:raise ValueError('Потоковый просмотр доступен для одного растрового кадра')
        p.update(stream=True,partial_images=partial)
    images=j.get('image',[])
    if not isinstance(images,list) or len(images)>16:raise ValueError('Допустимо до 16 изображений')
    if any(len(x)>20971520 or not re.fullmatch('data:image/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+=*',x) for x in images):
        raise ValueError('Нужны PNG, JPG или WebP до 15 МБ')
    if images:p['images']=[dict(image_url=x) for x in images]
    if j.get('previous'):
        if images or not re.fullmatch('[a-zA-Z0-9_-]{1,128}',j['previous']):raise ValueError('Проверь номер продолжения правки')
        p['previous_request_id']=j['previous']
    if images or j.get('previous'):p['store']=cfg.get('saveEdit')=='yes'
    if j.get('editState') and images:p['encrypted_edit_state']=j['editState']
    if j.get('layer'):
        layer=j['layer']
        field=j.get('layerKind')
        if not images or field not in ('markup','mask') or (fmt=='gif' and field=='mask') or not re.fullmatch('data:image/png;base64,[A-Za-z0-9+/]+=*',layer) or len(layer)>20971520:
            raise ValueError('Проверь слой разметки или маску.')
        p[field]=dict(image_url=layer)
    return p

def run(j):
    p=payload(j)
    key=j.get('previewKey','')
    if not re.fullmatch('[a-zA-Z0-9_-]{0,80}',key):raise ValueError('Проверь идентификатор просмотра')
    try:
        body=json.loads(metering.send('OpenAI','image',p,key))
    finally:previews.pop(key,None)
    rows=body.get('data',[])
    if not rows:raise ValueError('Изображение не получено. Проверь историю запросов.')
    return dict(items=[r['b64_json'] for r in rows],states=[r.get('encrypted_edit_state') for r in rows],
                fmt=p['output_format'],request=body.get('izt_request',''),model=p['model'])

