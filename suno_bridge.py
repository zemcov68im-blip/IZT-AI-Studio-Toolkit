"""One local, in-memory OAuth session. Only an explicitly reviewed creation tool can run."""
import asyncio
import json
import re
import threading
import webbrowser
from urllib.parse import urlparse, parse_qs

URL='https://api.suno.com/mcp'
lock=threading.Lock()
catalog={}

class Vault:
    tokens=client=None
    async def get_tokens(self):return self.tokens
    async def set_tokens(self,tokens):self.tokens=tokens
    async def get_client_info(self):return self.client
    async def set_client_info(self,client):self.client=client

vault=Vault()

def creation(name):
    return bool(re.fullmatch('[a-zA-Z0-9._-]{1,100}',name) and
                re.search('create|generate|compose|make_song|write_song',name,re.I) and
                not re.search('delete|remove|publish|upload|playlist|profile|share|voice|persona|video|image|cover|lyrics_only',name,re.I))

async def exchange(job):
    from mcp import ClientSession
    from mcp.client.auth import OAuthClientProvider
    from mcp.shared.auth import OAuthClientMetadata
    from mcp.client.streamable_http import streamable_http_client
    import httpx
    import jsonschema
    from pydantic import AnyUrl
    pending=asyncio.get_running_loop().create_future()
    async def callback(reader,writer):
        try:
            line=(await asyncio.wait_for(reader.readline(),5)).decode('ascii').split()
            if len(line)!=3 or line[0]!='GET':return
            parsed=urlparse(line[1])
            parts=parse_qs(parsed.query)
            if parsed.path!='/callback' or pending.done() or not parts.get('state'):return
            pending.set_result((parts.get('code',[''])[0],parts['state'][0]))
            writer.write(b'HTTP/1.1 200 OK\r\nCache-Control: no-store\r\nContent-Type: text/plain\r\nReferrer-Policy: no-referrer\r\nConnection: close\r\n\r\nReturn to IZT Studio and check connection status.')
            await writer.drain()
        finally:
            writer.close()
    async def redirect(url):
        parsed=urlparse(url)
        if parsed.scheme!='https' or not (parsed.hostname=='suno.com' or (parsed.hostname or '').endswith('.suno.com')):
            raise ValueError('Unexpected OAuth origin')
        if not webbrowser.open(str(url)):
            raise ValueError('Browser unavailable')
    async def receive():
        return await asyncio.wait_for(pending,180)
    async with await asyncio.start_server(callback,'127.0.0.1',0) as server:
        port=server.sockets[0].getsockname()[1]
        meta=OAuthClientMetadata(client_name='IZT AI Studio',redirect_uris=[AnyUrl(f'http://127.0.0.1:{port}/callback')],
              grant_types=['authorization_code','refresh_token'],response_types=['code'],token_endpoint_auth_method='none')
        auth=OAuthClientProvider(server_url=URL,client_metadata=meta,storage=vault,redirect_handler=redirect,callback_handler=receive)
        async with httpx.AsyncClient(auth=auth,timeout=httpx.Timeout(240,connect=15)) as http:
            async with streamable_http_client(URL,http_client=http) as (read,write,_):
                async with ClientSession(read,write) as session:
                    await session.initialize()
                    if job['op']=='sunoConnect':
                        tools=(await session.list_tools()).tools
                        catalog.clear()
                        for t in tools:
                            if creation(t.name) and not getattr(t.annotations,'destructiveHint',False):
                                schema=t.inputSchema
                                if len(json.dumps(schema))<64000 and not re.search(r'"\$ref"\s*:\s*"(?!#)',json.dumps(schema)):
                                    catalog[t.name]=schema
                        return dict(tools=[dict(name=k,schema=v) for k,v in catalog.items()])
                    name=job['tool']
                    args=job['args']
                    jsonschema.validate(args,catalog[name])
                    result=await session.call_tool(name,arguments=args)
                    text='\n'.join(c.text for c in result.content if c.type=='text')
                    if not text and result.structuredContent:
                        text=json.dumps(result.structuredContent,ensure_ascii=False)
                    return dict(result=text[:8000],failed=bool(result.isError))

def run(job):
    global vault
    if not lock.acquire(False):
        raise ValueError('Дождись завершения запроса Suno')
    try:
        if job.get('confirmed') is not True:raise ValueError('Подтверди запрос')
        if job['op']=='sunoDisconnect':
            vault=Vault()
            catalog.clear()
            return dict(tools=[])
        if job['op']=='sunoConnect':
            vault=Vault()
            catalog.clear()
        elif job['op']!='sunoRun' or job.get('tool') not in catalog or not isinstance(job.get('args'),dict) or len(json.dumps(job['args']))>100000:
            raise ValueError('Подключись к Suno и проверь параметры')
        try:
            return asyncio.run(exchange(job))
        except ImportError:
            raise ValueError('Для запуска из исходников установи зависимости MCP из README.') from None
        except Exception:
            raise ValueError('Suno не подтвердил операцию. Проверь вход, поддержку подключения и поля. Перед повтором загляни в библиотеку Suno.') from None
    finally:
        lock.release()
