"""Provider responses and errors are entirely synthetic. No external traffic."""
from concurrent.futures import ThreadPoolExecutor
from tempfile import TemporaryDirectory
from unittest.mock import patch, MagicMock
from pathlib import Path
from urllib.error import HTTPError
import os,json
import studio, workspace, metering as met,providers

def reject(f):
    try:
        f()
    except ValueError:
        return
    raise AssertionError('Expected request rejection')

with TemporaryDirectory() as d,patch.dict(os.environ,OPENAI_API_KEY='test_value',ANTHROPIC_API_KEY='test_value'),patch.object(met,'build_opener') as opener:
    workspace.DATA=Path(d)
    send=opener.return_value.open
    response=send.return_value.__enter__.return_value
    response.headers={'X-Ratelimit-Remaining-Requests':'7','x-ratelimit-limit-requests':'8','x-ratelimit-reset-requests':'2s','bad':'secret'}
    response.read.return_value=json.dumps(dict(output=[dict(type='message',content=[dict(type='output_text',text='Reply')])],usage=dict(input_tokens=12,output_tokens=17))).encode()
    ask=lambda k:met.chat(dict(service=k,confirmed=True,text='private_test_scene'))
    reject(lambda:met.chat(dict(service='Claude',text='denied')))
    assert not send.called
    met.change_cap('OpenAI',1)
    assert ask('OpenAI')['reply']=='Reply'
    reject(lambda:ask('OpenAI'))
    assert send.call_count==1
    row=met.report()['meters']['OpenAI']
    assert row['used']==row['cap']==1 and row['input']==12 and row['output']==17
    assert row['last'][0]['rates']=={'requests':dict(remaining=7,limit=8,reset='2s')}
    assert 'private_test_scene' not in json.dumps(row) and 'test_value' not in json.dumps(row)
    met.change_cap('OpenAI',None)
    response.read.return_value=json.dumps(dict(choices=[dict(message=dict(content='{"report":"test"}'))],usage=dict(prompt_tokens=20,completion_tokens=13))).encode()
    assert studio.ai(dict(op='direction',count=1,text='test'))['report']=='test'
    response.read.return_value=json.dumps(dict(data=[dict(b64_json='AA==')])).encode()
    assert providers.remote(dict(op='image',prompt='test',image=[]))['items']==['AA==']
    assert send.call_args.args[0].full_url.endswith('/images/generations')
    row=met.report()['meters']['OpenAI']
    assert row['used']==3 and row['known']==2 and row['input']==32 and row['output']==30
    response.headers={'anthropic-ratelimit-input-tokens-remaining':'1200','anthropic-ratelimit-input-tokens-reset':'2027-01-01T10:00:00Z'}
    response.read.return_value=json.dumps(dict(content=[dict(type='text',text='OK')],usage=dict(input_tokens=5,output_tokens=7,cache_read_input_tokens=20))).encode()
    assert ask('Claude')['reply']=='OK'
    row=met.report()['meters']['Claude']
    assert row['input']==25 and row['last'][0]['rates']['input-tokens']['remaining']==1200
    send.side_effect=HTTPError('https://api.anthropic.com',429,'wait',{'anthropic-ratelimit-requests-remaining':'0'},None)
    reject(lambda:ask('Claude'))
    row=met.report()['meters']['Claude']
    assert row['used']==2 and row['successful']==1 and row['last'][0]['rates']['requests']['remaining']==0
    met.change_cap('Claude',0)
    reject(lambda:ask('Claude'))
    reject(lambda:met.change_cap('Claude',-1))
    reject(lambda:met.change_cap('Claude',False))
    with patch.object(met,'month',return_value='2040-04'):
        met.change_cap('OpenAI',1)
        def attempt(_):
            try:
                met.reserve('OpenAI','chat','test')
                return 1
            except ValueError:
                return 0
        with ThreadPoolExecutor(max_workers=6) as pool:
            assert sum(pool.map(attempt,range(12)))==1
        assert met.report()['meters']['Claude']['used']==0
    assert met.report()['meters']['OpenAI']['used']==3
print('Metering, rate headers, month boundary, concurrent caps, provider mocks passed')

with patch.object(met,'send') as send:
    src='data:image/png;base64,AAAA'
    for service in ('OpenAI','Claude'):
        send.return_value=json.dumps(dict(output=[dict(type='message',content=[dict(type='output_text',text='ok')])],content=[dict(type='text',text='ok')]))
        assert met.chat(dict(confirmed=True,service=service,text='3D',images=[src]))['reply']=='ok'
        payload=send.call_args.args[2]
        if service=='Claude':assert payload['messages'][0]['content'][0]['source']==dict(type='base64',media_type='image/png',data='AAAA')
        else:assert payload['input'][0]['content'][0]['image_url']==src
    reject(lambda:met.chat(dict(confirmed=True,service='OpenAI',text='3D',images=['https://invalid'])))
    assert send.call_count==2

with TemporaryDirectory() as d,patch.dict(os.environ,FAL_KEY='test_value',ELEVENLABS_API_KEY='test_value'):
    workspace.DATA=Path(d)
    send=MagicMock(return_value={'data':'ok'})
    met.change_cap('HappyWan',1)
    job={'op':'video','model':'HappyWan'}
    met.media(job,send)
    reject(lambda:met.media(job,send))
    assert send.call_count==1
    met.media({'op':'music'},send)
    met.media({'op':'sunoRun'},lambda j:{'failed':True})
    counts=met.report()['meters']
    assert counts['HappyWan']['used']==counts['ElevenLabs']['successful']==1
    assert counts['Kling 4.0']['used']==0 and counts['Suno']['successful']==0 and counts['Suno']['used']==1

