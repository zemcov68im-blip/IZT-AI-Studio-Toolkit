"""Protocol contract test with no network or credit use."""
from types import SimpleNamespace
from unittest.mock import patch
from contextlib import asynccontextmanager
import suno_bridge as suno
from mcp.client.streamable_http import streamable_http_client

@asynccontextmanager
async def mock_http(url,http_client):
    assert url==suno.URL
    yield (1,2,None)

class MockSession:
    def __init__(self,*args):pass
    async def __aenter__(self):return self
    async def __aexit__(self,*args):pass
    async def initialize(self):pass
    async def list_tools(self):
        return SimpleNamespace(tools=[SimpleNamespace(name=name,inputSchema=dict(type='object',required=['prompt']),annotations=None)
                 for name in ['create_song','delete_song','publish','create_playlist']])
    async def call_tool(self,name,arguments):
        assert name=='create_song' and arguments==dict(prompt='test')
        return SimpleNamespace(content=[SimpleNamespace(type='text',text='received')],isError=False)

with patch('mcp.client.streamable_http.streamable_http_client',mock_http),patch('mcp.ClientSession',MockSession):
    actions=suno.run(dict(op='sunoConnect',confirmed=True))
    assert [a['name'] for a in actions['tools']]==['create_song']
    assert suno.run(dict(op='sunoRun',confirmed=True,tool='create_song',args=dict(prompt='test')))['result']=='received'
    for tool,approved in [('delete_song',True),('create_song',False)]:
        try:suno.run(dict(op='sunoRun',confirmed=approved,tool=tool,args={}))
        except ValueError:pass
        else:raise AssertionError
    suno.run(dict(op='sunoDisconnect',confirmed=True))
    assert not suno.catalog
print('Suno SDK, session, allowed tools and confirmation checked with local transport')
