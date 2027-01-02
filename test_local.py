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
        for ratio in ['16:9','9:16','4:3','3:4','1:1','21:9']:
            assert studio.fal_args(dict(j,ratio=ratio))[1]['aspect_ratio']==ratio
        rejects(lambda:studio.fal_args({**j,'seconds':1}))
    assert studio.options(dict(j,model='Seedance 2.6',settings=dict(resolution='4k',audio='Выкл',bitrate='high',ignored=True)))==dict(resolution='4k',generate_audio=False,bitrate_mode='high')
    assert studio.fal_args(dict(j,model='HappyWan',settings=dict(audio='Вкл')))[1]['audio'] is True
    rejects(lambda:studio.fal_args(dict(j,model='Kling 4.0',settings=dict(resolution='720p',hdr='Вкл'))))
    rejects(lambda:studio.options(dict(op='speech',settings=dict(stability=101))))
    assert studio.options(dict(op='speech',settings=dict(stability=28)))==dict(voice_settings=dict(stability=.28))
    assert studio.options(dict(op='sound',settings=dict(influence=50)))==dict(prompt_influence=.5)
    assert studio.options(dict(op='image',settings=dict(size='auto',quality='high')))==dict(size='auto',quality='high')
    for model in ['HappyWan','Seedance 2.6']:
        anchors=dict(j,model=model,mode='ends',image=[],first=[data],last=[data])
        path,args=studio.fal_args(anchors)
        assert path.endswith('/image-to-video') and args['end_image_url']==data
        assert args['image_url' if model=='Seedance 2.6' else 'start_image_url']==data
        rejects(lambda:studio.fal_args(dict(anchors,middle=[data])))
        rejects(lambda:studio.fal_args(dict(anchors,first=[])))
        sound='data:audio/wav;base64,UklGRg=='
        video='data:video/mp4;base64,QUJD'
        _,args=studio.fal_args(dict(j,model=model,mode='guide',video=[video],audio=[sound]))
        prefix='' if model=='Seedance 2.6' else 'reference_'
        assert args[prefix+'audio_urls']==[sound] and args[prefix+'video_urls']==[video]
    second='data:image/png;base64,QUJD'
    moving=dict(j,model='Kling 4.0',mode='combined',first=[data],middle=[second,data],last=[second],video=[video],voiceId='voice-id')
    _,args=studio.fal_args(moving)
    assert args['middle_image_urls']==[second,data] and args['end_image_url']==second and args['voice_ids']==['voice-id']
    rejects(lambda:studio.fal_args(dict(moving,audio=[sound])))
    rejects(lambda:studio.fal_args(dict(moving,keepAudio=True)))
    rejects(lambda:studio.fal_args(dict(moving,middle=[data]*9)))
    rejects(lambda:studio.fal_args(dict(moving,middle=[data]*8)))
    rejects(lambda:studio.fal_args(dict(moving,first=[sound])))
    # Exercise the actual transport with an in-memory client. No outbound traffic.
    from unittest.mock import MagicMock
    client=MagicMock()
    client.upload.side_effect=lambda binary,mime:'https://mock.invalid/'+mime
    client.submit.return_value.request_id='test'
    client.submit.return_value.get.return_value={'video':{'url':'https://v1.fal.media/file.mp4'}}
    with patch.dict('sys.modules',{'fal_client':client}),patch.dict(os.environ,{'FAL_KEY':'test'}),patch.object(studio,'urlopen') as get:
        get.return_value.__enter__.return_value.read.return_value=b'local-test'
        studio.fal(moving)
        sent=client.submit.call_args.kwargs['arguments']
        assert sent['start_image_url']=='https://mock.invalid/image/webp' and sent['end_image_url']=='https://mock.invalid/image/png'
        assert sent['middle_image_urls']==['https://mock.invalid/image/png','https://mock.invalid/image/webp']
        assert sent['video_urls']==['https://mock.invalid/video/mp4'] and 'data:' not in str(sent)

    assert studio.fal_args(dict(op='banana',ratio='16:9',prompt='Test',image=[data]))[0].endswith('/edit')
    with patch.dict(os.environ,dict(ELEVENLABS_API_KEY='test',FISH_API_KEY='test',OPENAI_API_KEY='test')):
        with patch.object(providers,'post',return_value=b'sample') as mock:
            for op in ('fish','speech','music','sound'):
                assert providers.remote(dict(op=op,text='Test',voice='id',seconds=4))['data'].startswith('data:audio/')
            for vocal in (True,False):
                providers.remote(dict(op='music',text='Test',seconds=4,vocal=vocal))
                assert mock.call_args.args[2]['force_instrumental'] is not vocal
            import image26
            p=image26.payload(dict(prompt='Test',image=[data],settings=dict(engine='flare',format='webp',size='3840x2160',quality='max',complexity='medium',background='transparent')))
            assert p['model']=='gpt-image-2.6-flare' and p['images'][0]['image_url']==data and not p['store']
            rejects(lambda:image26.payload(dict(prompt='Test',settings=dict(format='jpeg',background='transparent'))))
            rejects(lambda:image26.payload(dict(prompt='Test',settings=dict(size='123x456'))))
            rejects(lambda:image26.payload(dict(prompt='Test',image=[data]*17)))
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
            data=providers.stage(dict(ext=ext,ratio='16:9',fps=24,frames=36,count=2,lens=40,move=5,size=1,objects=[[-2,1,1,3,2]],angle=20,depth=7))
            assert data.startswith(header)
    print('Local workspace tests passed')

