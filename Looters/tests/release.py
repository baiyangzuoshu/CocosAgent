"""Rehearse the source archive on Windows using the existing native modules only."""
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tarfile
import tempfile

game=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(game/'server/deploy'))
from package import collect

if os.name!='nt':
    sys.exit('Run deploy/smoke.py after a clean Linux build on the target.')
build,parts=collect()
release=json.loads((game/'dist/release.json').read_bytes())
archive=game/'dist'/release['archive']
assert archive.parent.resolve()==(game/'dist').resolve() and release['web']==build
assert hashlib.sha256(archive.read_bytes()).hexdigest()==release['sha256']
with tempfile.TemporaryDirectory(prefix='looters-release-') as tmp:
    root=Path(tmp).resolve()
    with tarfile.open(archive,'r:gz') as tar:
        assert sorted(parts)==tar.getnames()
        for item in tar:
            dest=(root/item.name).resolve()
            assert dest.is_relative_to(root) and item.isfile()
            raw=tar.extractfile(item).read()
            assert raw==parts[item.name]
            dest.parent.mkdir(parents=True,exist_ok=True)
            with dest.open('xb') as f:
                f.write(raw)
    for row in (root/'SHA256SUMS').read_text('utf8').splitlines():
        digest,name=row.split('  ',1)
        assert name in parts and hashlib.sha256((root/name).read_bytes()).hexdigest()==digest
    server=root/'Looters/server'
    native=server/'.build'
    native.mkdir()
    for name in ('skynet.exe','skynet.dll','lua55.dll','snlua.dll','logger.dll','harbor.dll','storage.dll'):
        shutil.copyfile(game/'server/.build'/name,native/name)
    raw=subprocess.check_output([sys.executable,'-B','deploy/smoke.py'],cwd=server,timeout=120)
    result=json.loads(raw)
    assert result['passed'] and result['gameSHA256']==hashlib.sha256(parts['Looters/dist/web/game.js']).hexdigest()
    result.update(archive=archive.name,sha256=release['sha256'],files=len(parts),build=build,
                  native='local Windows x64 modules',linuxBuildTested=False)
    (game/'.cocos/release-test.json').write_text(json.dumps(result,indent=2),encoding='utf8')
    print(json.dumps(result))
