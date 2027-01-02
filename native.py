import time,threading,uuid
import IZT_Link as link
gate=threading.Lock()
cad=None

def exchange(j):
    global cad
    host=j.get('host')
    if host not in link.HOSTS or j.get('action') not in ('inspect','place') or j.get('confirmed') is not True:
        raise ValueError('Проверь программу и действие')
    if not gate.acquire(False):raise ValueError('Есть незавершённое подключение')
    try:
        job=dict(id=uuid.uuid4().hex,action=j['action'],stamp=time.time(),ticket=j.get('ticket',''),objects=j.get('objects',[]),count=j.get('count',0))
        if job['action']=='place':link.blocks(job)
        if host=='AutoCAD':
            try:
                import pythoncom
                pythoncom.CoInitialize()
                try:
                    if cad is None or j['action']=='inspect':cad=link.Listener(host)
                    job['session']=cad.session
                    link.write(host,'request',job)
                    cad.next=0
                    cad.tick()
                finally:pythoncom.CoUninitialize()
            except Exception:
                raise ValueError('Открой чертёж в AutoCAD для Windows и проверь модуль pywin32.') from None
        else:
            live=link.read(host,'live')
            if not live.get('session') or abs(time.time()-live.get('stamp',0))>4:
                raise ValueError('Запусти IZT_Link.py в открытой программе и повтори чтение выделения.')
            job['session']=live['session']
            link.write(host,'request',job)
        for i in range(90):
            r=link.read(host,'reply')
            if r.get('id')==job['id']:
                if r.get('error')=='INSUNITS':raise ValueError('Задай единицы чертежа INSUNITS (мм, см, м, км, дюймы или футы).')
                if r.get('error'):raise ValueError('Проверь открытую сцену и перечитай выделение. Перед повтором проверь созданные объекты.')
                return r
            time.sleep(.1)
        raise ValueError('Нет ответа. Проверь сцену до повтора.')
    finally:
        for kind in ('request','reply'):
            try:link.path(host,kind).unlink()
            except OSError:pass
        gate.release()
