"""Tests run only with temporary production data and mocked providers."""
import tempfile, io, base64, json, shutil, wave, math, struct, os, subprocess
from pathlib import Path
from unittest.mock import patch
import studio, providers, workspace

def rejects(test):
    try:
        test()
    except ValueError:
        return
    raise AssertionError('Expected validation to fail')

with tempfile.TemporaryDirectory() as d:
    workspace.DATA=Path(d)
    f='Film01'
    assert workspace.db()['revision']==0
    workspace.db(dict(revision=1,state=dict(v=4)))
    rejects(lambda:workspace.db(dict(revision=1,state=dict(v=4))))
    for n in range(2,26):
        workspace.db(dict(revision=n,state=dict(v=4,season=n)))
    assert workspace.db()['state']['season']==25
    rejects(lambda:workspace.asset_path('../home','bad'))
    def add(key,mime,buf):
        workspace.upload(f,key,mime,io.BytesIO(buf),len(buf))
    img=Path('demo.webp').read_bytes()
    add('image','image/webp',img)
    rejects(lambda:add('image','image/webp',b'oops'))
    rejects(lambda:workspace.asset_path('Film02','image'))
    rejects(lambda:add('wrong','image/webp',b'<html>'))
    rejects(lambda:add('wrong','audio/wav',b'ID3bad'))
    rejects(lambda:add('wrong','video/mp4',b'GIF89a'))
    rejects(lambda:add('wrong','application/javascript',b'bad'))
    data='data:image/webp;base64,'+base64.b64encode(img).decode()
    for model,(url,*limits) in studio.MODELS.items():
        j=dict(op='video',model=model,seconds=5,ratio='16:9',prompt='@Image1',image=[data],audio=[],video=[])
        assert studio.fal_args(j)[0]==url
        rejects(lambda:studio.fal_args({**j,'seconds':1}))
    assert studio.fal_args(dict(op='banana',ratio='16:9',prompt='Test',image=[data]))[0].endswith('/edit')
    with patch.dict(os.environ,dict(ELEVENLABS_API_KEY='test',FISH_API_KEY='test',OPENAI_API_KEY='test')):
        with patch.object(providers,'post',return_value=b'sample') as mock:
            for op in ('fish','speech','music','sound'):
                assert providers.remote(dict(op=op,text='Test',voice='id',seconds=4))['data'].startswith('data:audio/')
            mock.return_value=b'{"output":[{"type":"image_generation_call","result":"AA=="}]}'
            assert providers.remote(dict(op='image',prompt='Test',image=[data]))['data'].endswith('AA==')
    if shutil.which('ffmpeg') and shutil.which('ffprobe'):
        def tone(freq):
            b=io.BytesIO()
            with wave.open(b,'wb') as fp:
                fp.setparams((1,2,48000,0,'NONE',''))
                fp.writeframes(b''.join(struct.pack('<h',int(2000*math.sin(2*math.pi*freq*n/48000))) for n in range(48000)))
            return b.getvalue()
        for i,k in enumerate(['speech','fx','atmosphere']):
            add(k,'audio/wav',tone((i+1)*300))
        mix=[dict(asset=k,gain=.7,offset=z) for k,z in zip(['speech','fx','atmosphere'],[-.1,0,.1])]
        args=dict(film=f,fps=24,ratio='16:9')
        clip=dict(src='image',frames=18,grade='warm',fade=True,caption='Тест 100%',overlay='image',audio=mix)
        add('movie','video/mp4',workspace.film_render(dict(**args,clips=[clip])))
        p=workspace.asset_path(f,'movie')
        mixed=subprocess.check_output(['ffmpeg','-loglevel','error','-i',str(p),'-f','s16le','-ac','1','-ar','48000','-'])
        pcm=struct.unpack('<%dh'%(len(mixed)//2),mixed)
        for freq in [300,600,900]:
            assert abs(sum(v*math.sin(2*math.pi*freq*n/48000) for n,v in enumerate(pcm[9600:24000]))/14400)>120
        for bad in [dict(adjust={'light':101}),dict(adjust={'contrast':'10'}),dict(adjust={'saturation':float('nan')}),dict(videoGain=-1)]:
            rejects(lambda:workspace.film_render(dict(**args,clips=[dict(src='image',frames=3,**bad)])))
        result=workspace.film_render(dict(**args,clips=[dict(src='movie',start=.25,frames=12,videoGain=0),dict(src='image',frames=24,adjust=dict(light=10,contrast=25,saturation=-40)),dict(src='image',frames=12)]))
        out=Path(d)/'assembly.mp4'
        out.write_bytes(result)
        assert not any(subprocess.check_output(['ffmpeg','-loglevel','error','-i',str(out),'-f','s16le','-ac','1','-ar','48000','-']))
        streams=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_streams','-of','json',str(out)]))['streams']
        vid=next(i for i in streams if i['codec_type']=='video')
        assert int(vid['nb_frames'])==48 and abs(float(vid['duration'])-2)<.01,vid
        assert any(i['codec_type']=='audio' for i in streams)
        print('MP4 test passed, 48 frames, three distinct audio signals present')
    if shutil.which('blender'):
        for ext,header in [('blend',b'BLENDER'),('fbx',b'Kaydara')]:
            data=providers.stage(dict(ext=ext,ratio='16:9',fps=24,frames=36,count=2,lens=40,move=5,size=1))
            assert data.startswith(header)
    print('Local workspace tests passed')

