"""Loopback-only operator console, with a separate secret. Never proxy this port."""
import argparse
from contextlib import closing
import datetime
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import re
import secrets
import sqlite3
import time

base = Path(__file__).resolve().parent


def backup(db, path):
    folder = path.parent/'backups'
    folder.mkdir(mode=0o700,exist_ok=True)
    dest = folder/datetime.datetime.now(datetime.timezone.utc).strftime("world-%Y%m%d-%H%M%S-%f.sqlite")
    dest.touch(mode=0o600,exist_ok=False)
    with closing(sqlite3.connect(dest)) as out:
        db.backup(out)
        if out.execute('PRAGMA integrity_check').fetchone()[0]!='ok':
            raise ValueError('备份完整性检查失败')
    return dest.name


def execute(path, action, params, operator):
    with closing(sqlite3.connect(path.as_uri()+'?mode=rw',uri=True,timeout=3)) as db:
        db.row_factory=sqlite3.Row
        db.execute("PRAGMA foreign_keys=ON")
        if db.execute("PRAGMA user_version").fetchone()[0]!=2:
            raise ValueError('请先运行新版游戏服务完成迁移')
        if action=='status':
            db.execute("PRAGMA query_only=ON")
            db.execute("BEGIN")
            counts={k:db.execute("SELECT count(*) FROM "+k).fetchone()[0]
                    for k in ('players','clans','members','messages','support_grants')}
            counts['raids']=db.execute("SELECT count(*) FROM targets WHERE expires>?",(int(time.time()),)).fetchone()[0]
            start=params.get('after',0)
            if type(start)!=int or not 0<=start<2**63:
                raise ValueError('村庄编号格式有误')
            players=[]
            for row in db.execute("SELECT id,name,version,cups,village FROM players WHERE id>? ORDER BY id LIMIT 30",(start,)):
                p=json.loads(row['village'])
                players.append([row['id'],row['name'],p['level'],row['cups'],p.get('tutorial','—'),len(p['reports']),row['version']])
            changes=[list(r) for r in db.execute(
                "SELECT datetime(created,'unixepoch'),operator,action,player,ticket,details FROM operations ORDER BY id DESC LIMIT 20")]
            return dict(counts=counts,players=players,changes=changes)
        now=int(time.time())
        ticket=player=None
        if action=='backup':
            details=backup(db,path)
        elif action=='grant':
            amount,player,ticket=params.get('amount'),params.get('player'),params.get('ticket')
            if type(amount)!=int or not 1<=amount<=500 or type(player)!=int or not 1<=player<2**63:
                raise ValueError('村庄编号或补偿数量有误')
            if not isinstance(ticket,str) or not re.fullmatch(r'[a-zA-Z0-9_-]{4,48}',ticket):
                raise ValueError('工单号需要 4 至 48 个字母、数字、下划线或短横线')
            details=f'{amount} 宝石'
            db.execute("BEGIN IMMEDIATE")
            if not db.execute("SELECT 1 FROM players WHERE id=?",(player,)).fetchone():
                raise ValueError('找不到村庄')
            db.execute("INSERT INTO support_grants(ticket,player,amount,created) VALUES(?,?,?,?)",(ticket,player,amount,now))
        else:
            raise ValueError('未知操作')
        db.execute("INSERT INTO operations(created,operator,action,player,ticket,details) VALUES(?,?,?,?,?,?)",
                   (now,operator,action,player,ticket,details))
        db.commit()
        return dict(ok=True,details=details)


class Console(BaseHTTPRequestHandler):
    def log_message(self,*args):
        pass

    def reply(self,status,data):
        html=isinstance(data,bytes)
        payload=data if html else json.dumps(data,ensure_ascii=False).encode()
        self.send_response(status)
        self.send_header("Content-Type",("text/html" if html else "application/json")+"; charset=utf-8")
        self.send_header("Content-Length",str(len(payload)))
        self.send_header("Cache-Control","no-store")
        self.send_header("Content-Security-Policy","default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'")
        self.send_header("X-Content-Type-Options","nosniff")
        self.end_headers()
        self.wfile.write(payload)

    def do_GET(self):
        if self.path!='/' or self.headers.get('Host')!=self.server.host:
            return self.reply(404,{})
        self.reply(200,(base/'ops.html').read_bytes())

    def do_POST(self):
        if self.headers.get('Host')!=self.server.host or self.headers.get('Origin')!='http://'+self.server.host:
            return self.reply(403,{})
        auth=self.headers.get('Authorization','')
        if not auth.isascii() or not secrets.compare_digest(auth,'Bearer '+self.server.key):
            return self.reply(401,{'error':'管理口令无效'})
        try:
            n=int(self.headers.get('Content-Length',0))
            if not 1<=n<=2048 or self.headers.get('Content-Type')!='application/json':
                return self.reply(400,{})
            data=json.loads(self.rfile.read(n))
            if not isinstance(data,dict):
                return self.reply(400,{})
            result=execute(self.server.path,self.path[1:],data,self.server.operator)
        except sqlite3.IntegrityError:
            return self.reply(409,{'error':'工单号已存在'})
        except (ValueError,RecursionError) as e:
            return self.reply(400,{'error':str(e)[:120]})
        except (sqlite3.Error,OSError):
            return self.reply(503,{'error':'请检查数据库、备份目录和磁盘空间'})
        self.reply(200,result)


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--db',type=Path,default=Path(os.getenv('LOOTERS_DB','data/world.sqlite')))
    parser.add_argument('--port',type=int,default=7590)
    parser.add_argument('--operator',default=os.getenv('USERNAME') or os.getenv('USER') or 'local')
    args=parser.parse_args()
    db=(base/args.db).resolve(strict=True)
    key=os.environ.get('LOOTERS_ADMIN_KEY')
    if not key or not re.fullmatch('[A-Za-z0-9_-]{32,128}',key):
        parser.error('Set LOOTERS_ADMIN_KEY to an independent random 32 to 128 character secret')
    with ThreadingHTTPServer(('127.0.0.1',args.port),Console) as srv:
        srv.host='127.0.0.1:'+str(srv.server_port)
        srv.path=db
        srv.key=key
        srv.operator=args.operator
        print('http://'+srv.host+'/',flush=True)
        srv.serve_forever()


if __name__=='__main__':
    main()
