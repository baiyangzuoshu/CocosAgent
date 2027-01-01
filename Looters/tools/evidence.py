"""Produce a compact, redacted evidence bundle from the matching local acceptance reports."""
from pathlib import Path
import hashlib
import json
import shutil
from PIL import Image,ImageOps

game=Path(__file__).resolve().parents[1]
cache=game/'.cocos'
out=game/'verification'
out.mkdir(exist_ok=True)
def read(path):
    return json.loads(path.read_bytes())
def write(name,data):
    (out/name).write_text(json.dumps(data,indent=2,ensure_ascii=False)+'\n',encoding='utf8')
def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

manifest=game/'dist/web/manifest.json'
build=sha(manifest)
files=read(manifest)['files']
for name,entry in files.items():
    assert sha(manifest.parent/name)==entry['sha256'],name
release=read(game/'dist/release.json')
assert release['web']==build[:16] and sha(game/'dist'/release['archive'])==release['sha256']
cli={}
for path in sorted(cache.glob('accept-*/acceptance.json'),key=lambda p:p.stat().st_mtime,reverse=True):
    a=read(path)
    if not a['pass'] or a.get('build')!=build:continue
    report=Path(a['browser'])
    b=read(report)
    assert b['pass']
    task=a['task']
    if task=='play':task+='-'+b['renderer']
    if task in cli:continue
    assert all(Path(image).is_file() for image in a['screenshots'])
    summary=dict(report=path.parent.name,passed=True,screenshots=len(a['screenshots']))
    if task in ('web','session'):
        summary.update(chromium=b['chromium'],runs=[])
        for run in b['runs']:
            assert run['pass'] and not run['errors']
            summary['runs'].append({k:run[k] for k in ['mode','pass','errors','observations']})
        if task=='web':
            for name in ['village','construction','training','campaign','raid','victory','replay','outpost','portrait']:
                with Image.open(report.parent/('webgl-'+name+'.png')) as im:
                    im.convert('RGB').save(out/(name+'.jpg'),quality=94)
    elif task.startswith('play-'):
        summary.update(steps=len(b['steps']),errors=b['errors'])
    cli[task]=summary
assert all(key in cli for key in ('web','session','play-webgl'))
for group,keys in [('online',{'login':'canvas-login','defense':'defense','clan':'canvas-clan','ranking':'ranking','ops':'ops',
                              'phone':'touch-village-1','tablet-defense':'touch-defense','scout':'touch-scout'}),
                   ('panels',{'shop':'Shop','settings':'Settings','choice':'PvpAndPve','unit':'Info'}),
                   ('tutorial',{'tutorial':'mission-1','upgrade':'upgrade','info':'info','achievements':'achievements',
                                'rename':'rename','wizards':'attack-0','forest':'attack-1'})]:
    for dest,src in keys.items():
        shutil.copyfile(cache/group/(src+'.jpg'),out/(dest+'.jpg'))
for name,src in [('comparison','model/comparison'),('reference','model/reference-result'),('simulation','model/simulation'),
                 ('load','load'),('load-prior','load-previous'),('growth','growth'),('tutorial','tutorial/report'),
                 ('operations','operations'),('deployment','deployment'),('panels','panels/report'),('archive','release-test')]:
    data=read(cache/(src+'.json'))
    assert data.get('pass',True) and not data.get('mismatch') if isinstance(data,dict) else bool(data)
    write(name+'.json',data)
    if name=='deployment':assert data['build']==build[:16] and data['health']['rules']==5
    if name=='archive':
        assert data['passed'] and data['build']==build[:16] and data['sha256']==release['sha256']
        assert data['gameSHA256']==files['game.js']['sha256'] and data['rules']==5
    if name=='reference':assert data['rules']==5 and data['cases']==dict(price=13,ellipse=6500,health=55,path=406,target=406,tower=752,soldier=25)
    if name=='comparison':assert data['rules']==5 and data['tests']==498 and data['latest']==data['fourth']['count']==data['legacy']['count']==166
    if name=='tutorial':assert data['steps']==list(range(14)) and data['lines']==28 and data['stars']=={'0':3,'1':3}
    if name.startswith('load'):
        assert data['health']['rules']==5 and data['users']==48 and data['rounds']==60
        assert not any(p['failed'] for p in data['phases'].values())
    if name=='panels':assert set(data['panels'])=={'Shop','Settings','PvpAndPve','Info'} and not data['errors']
network={}
for key in ['accounts','raids','online/canvas','online/webgl','online/pvp','online/touch-pvp','online/ops-web']:
    result=read(cache/(key+'.json'))
    assert result['pass'] and not result.get('errors')
    network[key]=result
assert network['raids']['search']==dict(noOpponentRollback=True,changedTarget=True,charge=10,lockedAfterOrder=True)
for key in ('online/pvp','online/touch-pvp'):
    assert network[key]['noOpponentRollback']
write('skynet.json',network)
standalone={}
for key in ['canvas','webgl']:
    report=read(cache/'offline'/(key+'.json'))
    assert report['pass'] and not report['errors']
    standalone[key]={k:report[k] for k in ('pass','stars','reloaded','replay','requests')}
dev=read(cache/'development/report.json')
assert dev['pass'] and not dev['errors']
write('checks.json',dict(build=build,standalone=files['standalone.html'],cli=cli,linux=release,offline=standalone,development=dev))
preview=Image.new('RGB',(1612,912),'#31271c')
for i,name in enumerate(['village','tutorial','forest','victory']):
    with Image.open(out/(name+'.jpg')) as img:
        image=ImageOps.pad(img.convert('RGB'),(800,450),color='#31271c')
        preview.paste(image,(4+(i%2)*804,4+(i//2)*454))
preview.save(game/'preview.jpg',quality=94)
print('Checked CLI build',build,list(cli),'and',len(files),'files')

def screen_index():
    docs=read(game/'reference/ccb.json')
    layouts=read(manifest.parent/'public/game.json')['screens']
    metadata=read(game/'import-report.json')['builder']
    captures={'Account_1':('命名','rename'),'Account_2':('登录','login'),'BattleReplay':('回放','replay'),
              'Info2':('建筑详情','info'),'Info':('兵种详情','unit'),'Mail':('战报','defense'),
              'Mail_Item':('战报条目','defense'),'Map':('村庄','village'),'Over':('结算','victory'),
              'PVP_Map':('战前查找','scout'),'PvpAndPve':('战斗选择','choice'),
              'Settings':('设置','settings'),'Shop':('商店','shop')}
    assert set(layouts)==set(captures)==set(metadata['screens'])
    rows=[]
    used=set()
    for path,doc in docs.items():
        filename=Path(path)
        screen=filename.stem.removeprefix('UI_').removesuffix('_hd')
        label='Looters_Box2d' if 'Looters_Box2d' in filename.parts else 'Looters'
        resolution=filename.parents[2].name.removeprefix('resource_')
        callbacks=[]
        for node in doc['nodes']:
            if 'ccControl' in node['properties']:
                callback=node['properties']['ccControl'][0]
                callbacks.append('`'+callback+'`' if callback else '未绑定')
        if doc['runtime']:
            title,shot=captures[screen]
            assert (out/(shot+'.jpg')).is_file() and screen not in used
            used.add(screen)
            result=f'选用 [{title}](../verification/{shot}.jpg)'
            for layer in layouts[screen]:
                node=doc['nodes'][layer['i']]
                assert node['properties'].get('ccControl',[''])[0]==layer['cb']
                assert node['parent']==layer['parent']
        elif screen=='HelloCocosBuilder':
            result='示例留档'
        elif screen=='Settlement':
            result='沿用高清 [Over](../verification/victory.jpg)'
        else:
            assert screen in captures
            result='采用 Box2d 高清版'
        controls='、'.join(callbacks) or '无'
        rows.append(f"| {label} | {resolution} | {filename.name} | {len(doc['nodes'])} | {controls} | {result} |")
    assert used==set(captures)
    count=sum(len(doc['nodes']) for doc in docs.values())
    assert count==metadata['nodes'] and len(rows)==metadata['files']
    publish=sum(bool(doc['binary']) for doc in docs.values())
    intro=f"""# CocosBuilder 界面对照

[解析器](../tools/builder.py) 逐一读取两套客户端的 CCB。共 {len(rows)} 份源文件、{count} 个节点、{publish} 份对应的 CCBI 文件摘要。表中 {len(used)} 个界面选用了 Looters_Box2d 的高清布局。截图来自 Web 构建 `{build[:16]}`，仅表示新版实际画面。

[原始节点索引](ccb.json) 按原工程相对路径保存。source、binary 分别是源文件和发布文件的 SHA-256。nodes 中 parent 为父节点索引，首节点为 -1。member 是成员名，properties 保留布局和控件属性，handlers 列出原 C++ 中匹配该回调名的文件。回调名可能在多个文件出现。runtime 标记所选布局。[运行时配置](../public/game.json) 中的 screens 通过 i 对应节点。表中回调按控件顺序列出，空绑定单独标记。

| 客户端 | 设计分辨率 | 源文件 | 节点数 | 原控件回调 | 当前使用情况 |
| --- | --- | --- | ---: | --- | --- |
"""
    notes="""

## 操作差异

- [界面适配](../src/builder.ts) 和 [交互层](../src/hud.ts) 使用原布局、帧、锚点与按钮。输入框、动态列表、引导和窄屏按钮有调整，未做原客户端逐像素对照。
- [本机账号](../src/online.ts) 支持注册、登录、重连。onSina 未接第三方服务。游戏内资源兑换使用已有宝石，不接支付。
- Mail_Item 可查看回放和普通复仇。原 C++ 的 onDepthRevenge 是空函数，未增加深度复仇规则。onNext 在普通匹配投兵前可用，换人失败时保留目标与金币。
- 触屏界面另见 [村庄](../verification/phone.jpg) 和 [防守战报](../verification/tablet-defense.jpg)。这些是带触控的 Chromium 视口。真机仍待验收。

[验收记录](../ACCEPTANCE.md) · [游戏说明](../README.md)
"""
    (game/'reference/README.md').write_text(intro+'\n'.join(rows)+notes,encoding='utf8')
    print('Checked',len(rows),'CCBs,',count,'nodes and',len(used),'current panels')

screen_index()

# Bundle just the frame references used in the browser art review, not the texture data.
catalog=read(manifest.parent/'public/catalog.json')['frames']
data=read(manifest.parent/'public/game.json')
art=read(game/'import-report.json')['art']
frames={}
def include(name):
    entry=catalog[name]
    texture=entry['file']
    if texture not in known:
        assert sha(game/texture)==files[texture]['sha256']
        known.add(texture)
    frames[name]=[texture,*entry['rect']]
known=set()
units=[]
clips={}
for t in (7,8,9,10):
    ranks=sorted((d for d in data['units'].values() if d['t']==t),key=lambda row:row['l'])
    units.append(dict(name=ranks[0]['name'],ranks=[d['anim'] for d in ranks]))
    for anim in dict.fromkeys(d['anim'] for d in ranks):
        for act in ('stand','run','attack1'):
            for direction in ('lefttop','left','leftbottom'):
                key=anim+'_'+act+'_'+direction
                timeline=data['anims'][key]
                clips[key]=timeline
                for name,_,_ in timeline:include(name)
assert len({json.dumps(v) for v in clips.values()})==len(art['clips'])==81
groups={}
for group,keys in [('adaptations',art['adaptations']),('buildings',art['buildings']),
                   ('obstacles',art['obstacles']),('extra',[data['defs'][str(t*100+1)]['img'] for t in [507,501,502,503]])]:
    rows=[]
    for key in keys:
        entry,=[d for d in data['defs'].values() if d['img']==key]
        include(key)
        source=keys[key] if isinstance(keys,dict) else key
        rows.append(dict(name=entry['name'],level=entry['l'],img=key,source=source))
    groups[group]=rows
info=dict(build=build[:16],units=units,frames=frames,clips=clips,groups=groups)
(out/'art-data.js').write_text('const art = '+json.dumps(info,ensure_ascii=False,separators=(',',':'))+'\n',encoding='utf8')
print('Indexed',len(clips),'actions including shared flight cycles and',len(frames),'sprites')
