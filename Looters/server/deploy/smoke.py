"""Exercise the unpacked release with a private process, throwaway accounts and an empty DB."""
from contextlib import contextmanager
import hashlib
import http.client
import json
import os
from pathlib import Path
import secrets
import socket
import sqlite3
import subprocess
import sys
import tempfile
import time

server = Path(__file__).resolve().parents[1]
web = server.parent/'dist/web'
exe = server/('.build/skynet.exe' if os.name == 'nt' else '.build/skynet/skynet')

def check(condition, label):
    if not condition:
        raise RuntimeError(label)

def request(port, path, payload=None, token=None):
    connection = http.client.HTTPConnection('127.0.0.1', port, timeout=10)
    headers = {'Content-Type':'application/json', 'Origin':f'http://127.0.0.1:{port}'}
    if token:
        headers['Authorization'] = 'Bearer '+token
    try:
        body = json.dumps(payload).encode() if payload is not None else None
        connection.request('POST' if body else 'GET', path, body, headers)
        reply = connection.getresponse()
        check(reply.status==200, f'HTTP {reply.status} at {path}')
        return reply.read()
    finally:
        connection.close()

@contextmanager
def realm(db):
    with socket.socket() as reserve:
        reserve.bind(('127.0.0.1',0))
        port = reserve.getsockname()[1]
    env = {k:v for k,v in os.environ.items() if not k.upper().startswith('LOOTERS_')}
    env.update(LOOTERS_DB=str(db),LOOTERS_PORT=str(port),LOOTERS_WEB=str(web))
    with subprocess.Popen([str(exe),'config'],cwd=server,env=env,stdout=sys.stderr) as proc:
        try:
            deadline = time.monotonic()+30
            while time.monotonic()<deadline:
                check(proc.poll() is None,'Skynet exited before startup')
                if not db.is_file():
                    time.sleep(.1)
                    continue
                try:
                    health = json.loads(request(port,'/health'))
                    check(health==dict(engine='skynet',version=2,rules=5),'Unexpected server or rules')
                    break
                except (OSError,http.client.HTTPException):
                    time.sleep(.1)
            else:
                raise RuntimeError('No healthy Skynet listener')
            check(proc.poll() is None,'Skynet failed to bind')
            yield port
        finally:
            if proc.poll() is None:
                proc.terminate()
                try:
                    proc.wait(8)
                except subprocess.TimeoutExpired:
                    proc.kill()
                    proc.wait()

class Client:
    def __init__(self,port):
        self.port = port
        self.rev = 0
        self.token = None
        self.identity = dict(account=secrets.token_hex(8),password=secrets.token_hex(16))

    def call(self,op,**params):
        body = dict(op=op,rev=self.rev,**params)
        reply = json.loads(request(self.port,'/api/game',body,self.token))
        check('error' not in reply,'Game command failed: '+op)
        self.token = reply.get('token',self.token)
        self.rev = reply['rev']
        return reply

def smoke():
    check(exe.is_file() and (web/'game.js').is_file(),'Build Skynet and Web assets first')
    with tempfile.TemporaryDirectory(prefix='looters-smoke-') as tmp:
        db = Path(tmp)/'test.sqlite'
        with realm(db) as port:
            check(b'looters-server' in request(port,'/'),'Missing online page')
            for name in ('game.js','public/game.json','cocos2d-js.js'):
                check(request(port,'/'+name)==(web/name).read_bytes(),'Asset mismatch: '+name)
            a,b = Client(port),Client(port)
            first = a.call('register',name='松林',**a.identity)
            second = b.call('register',name='山谷',**b.identity)
            check(first['id']!=second['id'],'Account isolation')
            old = a.token
            a.call('login',**a.identity)
            check(json.loads(request(port,'/api/game',dict(op='sync'),old)).get('signedOut'),'Old session retained')
            a.call('collect',t=202)
            tower = a.call('place',t=300,x=20,y=24)['player']['uid']
            a.call('hurry',id=tower)
            a.call('drill')
            fight = a.call('start',level=0)['player']['active']
            check(fight['rules']==5,'Wrong new battle version')
            orders = [[0,7,16.5,19.5] for _ in range(5)]
            report = a.call('finish',orders=orders,ticks=3600)['player']['reports'][0]
            check(report['stars']==3 and report['percent']==100,'Campaign failed')
            check(not b.call('sync')['player']['reports'],'Campaign crossed accounts')
        with realm(db) as port:
            a.port = port
            a.token = None
            restored = a.call('login',**a.identity)
            check(restored['id']==first['id'] and restored['player']['reports'][0]==report,'Restart lost progress')
        conn = sqlite3.connect(db.as_uri()+'?mode=ro',uri=True)
        try:
            check(conn.execute('PRAGMA integrity_check').fetchone()==('ok',),'Invalid test database')
            check(conn.execute('PRAGMA user_version').fetchone()==(2,),'Database revision')
            check(conn.execute('SELECT count(*) FROM players').fetchone()==(2,),'Unexpected player count')
        finally:
            conn.close()
    print(json.dumps(dict(passed=True,platform=os.name,players=2,oldSessionRejected=True,stars=3,
                         restart=True,integrity='ok',rules=5,gameSHA256=hashlib.sha256((web/'game.js').read_bytes()).hexdigest())))

if __name__=='__main__':
    smoke()
