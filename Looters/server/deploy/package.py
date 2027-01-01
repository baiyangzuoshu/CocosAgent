"""Make a deterministic Linux source release from allowlisted files and the CLI manifest."""
from freeze import game, verified
from pathlib import Path
import gzip
import hashlib
import io
import json
import tarfile

def sha(data):
    return hashlib.sha256(data).hexdigest()

def collect():
    build,web=verified()
    parts={'Looters/dist/web/'+name:data for name,data in web.items()}
    def source(folder,key,relative):
        p=folder/relative
        if not p.is_file() or p.resolve()!=p or relative.is_absolute() or '..' in relative.parts:
            raise ValueError(str(p))
        parts[key+'/'+relative.as_posix()]=p.read_bytes().replace(b'\r\n',b'\n')
    server=game/'server'
    for name in ('storage.c','build-linux.sh','config','world.py','ops.py','ops.html',
                 'deploy/smoke.py','deploy/looters.service','deploy/realm.env.example','deploy/looters.nginx.conf',
                 'deploy/looters-backup.service','deploy/looters-backup.timer','deploy/README.md'):
        source(server,'Looters/server',Path(name))
    for directory in ('service','lualib'):
        for p in (server/directory).glob('*.lua'):
            source(server,'Looters/server',p.relative_to(server))
    skynet=game.parent/'skynet'
    for name in ('Makefile','platform.mk','LICENSE'):
        source(skynet,'skynet',Path(name))
    for directory in ('service','lualib','lualib-src','service-src','skynet-src','3rd/lua','3rd/lpeg','3rd/lua-md5'):
        for p in (skynet/directory).rglob('*'):
            if p.is_file() and (p.suffix in {'.lua','.c','.h','.hpp'} or p.name.lower() in {'makefile','license','copyright','readme'}):
                source(skynet,'skynet',p.relative_to(skynet))
    for name in ('skynet/3rd/lua/makefile','skynet/service/bootstrap.lua','skynet/lualib/loader.lua',
                 'Looters/server/service/realm.lua','Looters/dist/web/index.html'):
        if name not in parts: raise ValueError('Missing '+name)
    for name in parts:
        if any(part.startswith('.') or part in {'data','backups','tests'} for part in Path(name).parts):
            raise ValueError('Private path: '+name)
        if name.endswith(('.db','.sqlite','.log','.key','.pem','.env','.exe','.dll','.bak','.zip')):
            raise ValueError(name)
    parts['SHA256SUMS']=''.join(sha(parts[n])+'  '+n+'\n' for n in sorted(parts)).encode()
    return build,parts

def publish():
    build,parts=collect()
    release=sha(parts['SHA256SUMS'])[:16]
    target=game/'dist'/('looters-linux-'+release+'.tar.gz')
    buffer=io.BytesIO()
    with gzip.GzipFile(fileobj=buffer,mode='wb',mtime=0,compresslevel=6) as stream:
        with tarfile.open(fileobj=stream,mode='w') as tar:
            for name,data in sorted(parts.items()):
                item=tarfile.TarInfo(name)
                item.mode=0o755 if name.endswith('.sh') else 0o644
                item.size=len(data)
                tar.addfile(item,io.BytesIO(data))
    raw=buffer.getvalue()
    if target.exists():
        if target.read_bytes()!=raw: raise ValueError('Release differs from existing archive')
    else:
        with target.open('xb') as f: f.write(raw)
    with tarfile.open(target,'r:gz') as tar:
        if tar.getnames()!=sorted(parts): raise ValueError('Archive contents differ')
        for item in tar:
            if not item.isfile() or tar.extractfile(item).read()!=parts[item.name]:
                raise ValueError(item.name)
    result=dict(archive=target.name,sha256=sha(raw),files=len(parts),bytes=len(raw),web=build)
    (game/'dist/release.json').write_text(json.dumps(result,indent=2),encoding='utf8')
    print(json.dumps(result))

if __name__=='__main__':
    publish()
