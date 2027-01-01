"""Local production data, independent of the installed app."""
import json, mimetypes, os, re, secrets, shutil, sqlite3, subprocess, tempfile
from pathlib import Path
from contextlib import closing

DATA = Path(os.getenv('IZT_HOME') or Path.home() / 'IZT Studio').resolve()
VALID = r'[0-9A-Za-z_-]{1,80}'
MIMES = {'image/jpeg':'jpg','image/png':'png','image/webp':'webp','video/mp4':'mp4','video/quicktime':'mov','video/webm':'webm','audio/wav':'wav','audio/mpeg':'mp3','audio/mp4':'m4a','audio/ogg':'ogg','audio/flac':'flac','audio/aac':'aac','application/pdf':'pdf','text/plain':'txt','application/octet-stream':'bin'}
FORMATS={'jpg':'jpeg_pipe','png':'png_pipe','webp':'webp_pipe','mp4':'mov','webm':'matroska','mov':'mov','mp3':'mp3','wav':'wav','m4a':'mov','ogg':'ogg','flac':'flac','aac':'aac'}

def db(body=None):
    DATA.mkdir(parents=True,exist_ok=True)
    with closing(sqlite3.connect(DATA/'studio.sqlite3',timeout=12)) as con, con:
        con.execute('CREATE TABLE IF NOT EXISTS versions(rev INTEGER PRIMARY KEY, doc TEXT NOT NULL)')
        con.execute('BEGIN IMMEDIATE')
        row=con.execute('SELECT rev,doc FROM versions ORDER BY rev DESC LIMIT 1').fetchone()
        rev=row[0] if row else 0
        if body is None:
            return dict(revision=rev,state=json.loads(row[1]) if row else None,folder=str(DATA),
                        tools={**{k:bool(shutil.which(k)) for k in ('ffmpeg','ffprobe')},'blender':bool(os.getenv('IZT_BLENDER') or shutil.which('blender')),
                               **{k:bool(os.getenv(v)) for k,v in [('Fish Audio','FISH_API_KEY'),('OpenAI','OPENAI_API_KEY'),('Claude','ANTHROPIC_API_KEY'),('fal','FAL_KEY'),('ElevenLabs','ELEVENLABS_API_KEY')]}})
        if rev+1!=body.get('revision'):
            raise ValueError('Изменения в другой вкладке. Скачай резервную копию перед обновлением.')
        if body['state']['v']!=4:
            raise ValueError('Неверная версия')
        con.execute('INSERT INTO versions VALUES (?,?)',(rev+1,json.dumps(body['state'],ensure_ascii=False)))
        con.execute('DELETE FROM versions WHERE rev < ?',(rev-19,))
    return {'ok':True}

def asset_path(film,key,write_ext=None):
    if not all(re.fullmatch(VALID,v) and v not in ('.','..') for v in (film,key)):
        raise ValueError('Неверный ID')
    base=DATA/'Films'/film/'Originals'
    if write_ext is not None:
        if write_ext not in MIMES.values():
            raise ValueError('Неверный формат')
        base.mkdir(exist_ok=True,parents=True)
        return base/(key+'.'+write_ext)
    for p in base.glob(key+'.*'):
        if p.suffix[1:] in MIMES.values() and p.is_file():
            return p
    raise ValueError('Исходник не найден. Проверь папку фильма.')

def validate_header(mime,head):
    # Reject common file/extension mismatches before they reach a codec.
    signatures={
        'image/jpeg':(b'\xff\xd8\xff',),'image/png':(b'\x89PNG\r\n\x1a\n',),
        'audio/ogg':(b'OggS',),'audio/flac':(b'fLaC',),'video/webm':(b'\x1aE\xdf\xa3',),
        'application/pdf':(b'%PDF-',)
    }
    ok=True
    if mime in signatures:
        ok=head.startswith(signatures[mime])
    if mime in ('image/webp','audio/wav'):
        ok=head[:4] in (b'RIFF',b'RF64') and head[8:12]==(b'WEBP' if mime=='image/webp' else b'WAVE')
    if mime in ('video/mp4','video/quicktime','audio/mp4'):
        ok=head[4:8] in (b'ftyp',b'moov',b'mdat',b'wide',b'free',b'skip')
    if mime in ('audio/mpeg','audio/aac'):
        ok=head.startswith(b'ID3') or (len(head)>1 and head[0]==255 and head[1]&224==224)
    if not ok:
        raise ValueError('Содержимое файла не соответствует формату')

def upload(film,key,mime,stream,n):
    if not 0<n<=100*1024**2:
        raise ValueError('Лимит файла 100 МБ')
    path=asset_path(film,key,MIMES.get(mime,''))
    head=stream.read(min(16,n))
    validate_header(mime,head)
    n-=len(head)
    try:
        with path.open('xb') as f:
            f.write(head)
            while n:
                chunk=stream.read(min(n,1024*1024))
                if not chunk:
                    raise ValueError('Передача прервана')
                f.write(chunk)
                n-=len(chunk)
    except FileExistsError:
        raise ValueError('Идентификатор уже занят') from None
    except Exception:
        path.unlink(missing_ok=True)
        raise
    return {'ok':True}

def film_render(job):
    if not shutil.which('ffmpeg') or not shutil.which('ffprobe'):
        raise ValueError('Для сборки нужны FFmpeg и ffprobe в PATH')
    w,h={'16:9':(1280,720),'9:16':(720,1280),'1:1':(720,720),'4:3':(960,720)}[job['ratio']]
    fps=int(job['fps'])
    clips=job['clips']
    if not 1<=fps<=120 or not 1<=len(clips)<=300 or not all(isinstance(c['frames'],int) and c['frames']>0 for c in clips) or sum(c['frames'] for c in clips)>fps*1800:
        raise ValueError('До 300 планов и 30 минут за одну сборку.')
    def source(key):
        p=asset_path(job['film'],key)
        return ['-protocol_whitelist','file','-f',FORMATS[p.suffix[1:]],'-i',str(p)]
    with tempfile.TemporaryDirectory() as tmp:
        d=Path(tmp)
        def run(*args):
            r=subprocess.run(['ffmpeg','-hide_banner','-nostdin','-v','error','-y',*args],cwd=d,stdout=subprocess.DEVNULL,stderr=subprocess.PIPE,timeout=900)
            if r.returncode:
                print(r.stderr[-480:].decode(errors='replace'),flush=True)
                raise ValueError('Ошибка FFmpeg. Проверь исходники, кодеки и поддержку drawtext для титров.')
        names=[]
        for i,c in enumerate(clips):
            arg=source(c['src'])
            seconds=c['frames']/fps
            is_movie=arg[3] in ('mov','matroska')
            has_sound=False
            if is_movie:
                meta=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_entries','stream=codec_type:format=duration','-of','json',*arg],cwd=d,timeout=30))
                has_sound=any(x['codec_type']=='audio' for x in meta['streams']) and not c.get('mute')
                start=float(c.get('start',0))
                if not 0<=start<float(meta['format'].get('duration',86401)):
                    raise ValueError(f'Точка входа за концом видео. План {i+1}.')
                arg=['-ss',str(start)]+arg
            index=1
            effects={'warm':',colorbalance=rh=0.16:gh=0.03:bh=-0.13','cool':',colorbalance=bs=0.13:rs=-0.12','mono':',hue=s=0'}
            video=f'[0:v]scale={w}:{h}:force_original_aspect_ratio=decrease,pad={w}:{h}:(ow-iw)/2:(oh-ih)/2,setsar=1,tpad=stop_mode=clone:stop_duration={seconds},fps={fps}'+effects.get(c.get('grade'),'')
            adjustments=c.get('adjust',{})
            if not isinstance(adjustments,dict) or any(
                k not in ('light','contrast','saturation') or type(n) not in (int,float) or not -100<=n<=100
                for k,n in adjustments.items()
            ):
                raise ValueError('Проверь настройки цвета')
            bright,contrast,saturation=(1+adjustments.get(k,0)/100 for k in ('light','contrast','saturation'))
            if bright!=1 or contrast!=1:
                curve=f'clip((val*{bright}-127.5)*{contrast}+127.5,0,255)'
                video+=f",format=rgb24,lutrgb=r='{curve}':g='{curve}':b='{curve}'"
            if saturation!=1:
                video+=f',hue=s={saturation}'
            if c.get('overlay'):
                arg+=source(c['overlay'])
                video+=f'[base];[{index}:v]scale={int(w*.22)}:{int(h*.22)}:force_original_aspect_ratio=decrease[sticker];[base][sticker]overlay=W*0.74:H*0.05'
                index+=1
            if c.get('caption'):
                (d/'text.txt').write_text(str(c['caption'])[:500],encoding='utf-8')
                font='font=Sans'
                if os.name=='nt':
                    folder=Path(os.environ['WINDIR'])/'Fonts'
                    if (folder/'arial.ttf').exists():
                        shutil.copy(folder/'arial.ttf',d/'caption.ttf')
                        font='fontfile=caption.ttf'
                video+=",drawtext="+font+":textfile=text.txt:expansion=none:fontsize=32:fontcolor=white:borderw=2:bordercolor=black:x=(w-text_w)/2:y=h*0.9-text_h/2"
            if c.get('fade'):
                n=min(.18,seconds/2)
                video+=f',fade=t=in:d={n},fade=t=out:st={seconds-n}:d={n}'
            graphs=[video+',format=yuv420p[v]']
            sounds=[]
            volume=c.get('videoGain',1)
            if type(volume) not in (int,float) or not 0<=volume<=1:
                raise ValueError('Проверь уровень видео')
            if has_sound and volume>0:
                graphs.append(f'[0:a]volume={volume}[original]')
                sounds.append('[original]')
            for t in c.get('audio',[]):
                offset=float(t.get('offset',0))
                gain=float(t['gain'])
                if not 0<=gain<=2 or not -86400<offset<86400:
                    raise ValueError('Проверь уровень и задержку звука')
                if offset>=seconds:
                    continue
                arg+=source(t['asset'])
                graphs.append(f'[{index}:a]atrim=start={max(0,-offset)},asetpts=PTS-STARTPTS,volume={gain},adelay={round(max(0,offset)*1000)}:all=1[a{index}]')
                sounds.append(f'[a{index}]')
                index+=1
            if not sounds:
                arg+=['-f','lavfi','-i','anullsrc=r=48000:cl=stereo']
                sounds.append(f'[{index}:a]')
            graphs.append(''.join(sounds)+f'amix=inputs={len(sounds)}:normalize=0,apad,atrim=duration={seconds}[a]')
            name=f'part{i}.mkv'
            run(*arg,'-filter_complex_threads','2','-filter_complex',';'.join(graphs),'-map','[v]','-map','[a]','-t',str(seconds),'-c:v','libx264','-preset','veryfast','-c:a','pcm_s16le','-ar','48000','-ac','2',name)
            names.append('file '+name)
        (d/'list.txt').write_text('\n'.join(names))
        run('-f','concat','-safe','1','-i','list.txt','-c:v','copy','-c:a','aac','-movflags','+faststart','movie.mp4')
        return (d/'movie.mp4').read_bytes()

