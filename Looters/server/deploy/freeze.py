"""Verify the CLI build and freeze its HTTP assets before starting a realm."""
import hashlib
import json
from pathlib import Path

game=Path(__file__).resolve().parents[2]
web=game/'dist/web'

def verified():
    data=(web/'manifest.json').read_bytes()
    manifest=json.loads(data)
    if manifest['engine']['version']!='2.4.15' or manifest['target']!='web':
        raise ValueError('Unexpected CLI build')
    files={}
    for name,desc in sorted(manifest['files'].items()):
        path=(web/name).resolve()
        if not path.is_relative_to(web) or name!=path.relative_to(web).as_posix():
            raise ValueError('Invalid web path')
        raw=path.read_bytes()
        if len(raw)!=desc['bytes'] or hashlib.sha256(raw).hexdigest()!=desc['sha256']:
            raise ValueError('Rebuild the web target: '+name)
        if name=='standalone.html':
            continue
        if name not in ('index.html','cocos2d-js.js','game.js') and not name.startswith(('assets/','public/','licenses/')):
            raise ValueError('Unexpected web asset: '+name)
        files[name]=raw
    if files['public/game.json']!=(game/'public/game.json').read_bytes():
        raise ValueError('Server and client configuration differ')
    return hashlib.sha256(data).hexdigest()[:16],files

def freeze():
    name,files=verified()
    base=game/'dist/realms'/name
    for filename,data in files.items():
        path=base/filename
        path.parent.mkdir(parents=True,exist_ok=True)
        if path.exists():
            if data!=path.read_bytes():
                raise ValueError('Frozen asset changed: '+filename)
        else:
            with path.open('xb') as f:
                f.write(data)
    return base

if __name__=='__main__':
    print(freeze())
