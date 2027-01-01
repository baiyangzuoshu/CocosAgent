"""Build reproducible offline assets from a read-only Looters distribution. Requires Pillow."""
import sys, re, json, plistlib, shutil, csv
from pathlib import Path
from PIL import Image
from restore_art import restore
from builder import layouts
from growth import progression
from attack_timing import read_timings

project = Path(__file__).resolve().parents[1]
root = Path(sys.argv[1]).resolve(strict=True)
res = root / 'Client/Client/Looters_Box2d/Looters/Looters/Resources'
levels = root / 'res/Design/部落战争资源res/level'
art = root / 'res/Common/art/标准建筑尺寸/2倍'
hd = res / 'resource_960x640'
ui = hd / 'UI/UI'
dst = project / 'assets'
pub = project / 'public'
snd = pub / 'sound'
snd.mkdir(exist_ok=True)
def dump(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, separators=(',',':')),encoding='utf8')
def rows(name):
    data=(res/'csv'/f'{name}.csv').read_bytes()
    try: text=data.decode('utf-8-sig')
    except UnicodeDecodeError: text=data.decode('gb18030',errors='replace')
    return [l.split(';') for l in text.splitlines() if l.strip()]
def pic(path):
    return Image.open(path).convert('RGBA')
frames={}
pending={}
def pack(key,im,trim=False):
    if isinstance(im,Path): im=pic(im)
    if trim: im=im.crop(im.getbbox())
    if key.startswith(('build_', 'buildPVE')) and max(im.size)>310:
        im.thumbnail((310,310), Image.Resampling.LANCZOS)
    if key.startswith('soldiers_') and im.height>320:im.thumbnail((210,320))
    pending[key]=im
def copy(key,path):
    file='assets/'+key+'.png'
    shutil.copyfile(path,project/file)
    frames[key]={'file':file}
def sheet(path):
    src=pic(path.with_suffix('.png'))
    data=plistlib.loads(path.read_bytes())['frames']
    for name,item in data.items():
        x,y,w,h=map(int,re.findall(r'\d+',item['textureRect']))
        rot=item['textureRotated']
        im=src.crop((x,y,x+(h if rot else w),y+(w if rot else h)))
        if rot: im=im.transpose(Image.Transpose.ROTATE_90)
        yield Path(name).stem,im,list(map(int,re.findall(r'-?\d+',item['spriteOffset'])))
def atlas():
    # Four pixels of separation prevent sampling the neighboring sprite at fractional zoom.
    idx=0
    for name,im in sorted(pending.items(),key=lambda p:-p[1].height):
        w,h=im.size
        if idx and x+w+2>2048:
            y+=row+4
            x,row=2,0
        if not idx or y+h+2>2048:
            if idx: page.crop((0,0,2048,y+row+2)).save(project/file)
            idx+=1
            file=f'assets/sprites{idx}.png'
            page=Image.new('RGBA',(2048,2048))
            x,y,row=2,2,0
        page.paste(im,(x,y))
        frames[name]={'file':file,'rect':[x,y,w,h]}
        x+=w+4
        row=max(row,h)
    page.crop((0,0,2048,y+row+2)).save(project/file)

for i,path in enumerate(sorted((res/'image').glob('*.png'))):
    key='map'+str(i)
    out=pub/(key+'.jpg')
    Image.open(path).convert('RGB').save(out,quality=95,subsampling=0)
    frames[key]={'file':out.relative_to(project).as_posix()}
for path in sorted(ui.glob('*/*.png')):
    if path.stem.endswith('_hd') or path.stem in ['Untitled','ui_pvp_pve','ui_settings','ui_account','ui_union_mail']:continue
    if path.stem.startswith('ui_pve_map_'): copy(path.stem,path)
    else: pack(path.stem,path)
for path in (res/'resource_480x320/teach/原图').glob('*.png'):pack(path.stem,path,True)
for path in (hd/'common').glob('build_*_hd.png'):
    if 'num_num' not in path.name:pack(path.stem[:-3],path)
for path in (hd/'common/g1_9level').glob('*.png'):pack(path.stem[:-3],path,True)
for name,im,_ in sheet(hd/'common/ui_blood_hd.plist'):pack(name[:-3],im)
for path in sorted((hd/'building').glob('*.png')):
    pack(path.stem.removesuffix('_hd'),path,True)
for path in sorted(art.glob('build*.png')):
    key=path.stem.removesuffix('_hd').replace('build_build_','build_').replace('_setup','').replace('_level','_lvl')
    if key.startswith(('buildPVE','build_tesla','build_defense_wall','build_town','build_barracks','build_tower_turr','build_alliance','build_fireplace','build_elixir','build_goldmine','build_gold_storage')):
        pack(key,path,True)
for key,src in [('greenPanel','ui_public_btn_acceleration'),('goldPanel','ui_pve_attack')]:
    btn=pending[src]
    h=btn.height
    left=btn.crop((0,0,22,h))
    out=Image.new('RGBA',(156,h))
    out.paste(left,(0,0))
    out.paste(btn.crop((21,0,23,h)).resize((112,h)),(22,0))
    out.paste(left.transpose(Image.Transpose.FLIP_LEFT_RIGHT),(134,0))
    out.save(dst/(key+'.png'))
    frames[key]={'file':'assets/'+key+'.png'}
anims={}
extra=root/'res/Common/art/960X640/role/airship'
for path in sorted((hd/'Anim').glob('*.plist'))+sorted(extra.glob('*/*.plist')):
    if not path.stem.startswith(('character_', 'build_anim_', 'tower_effect_')):continue
    for name,im,off in sorted(sheet(path)):
        act,num=name.rsplit('_',1)
        if not num.isdigit():continue
        if 'specialstand' in act:continue
        pack(name,im)
        anims.setdefault(act,[]).append([name,*off])
art_report=restore(root,rows,pack,pending,anims)
def design(name):
    path=levels.parent/'csv'/(name+'.csv')
    with path.open(encoding='utf-8-sig',newline='') as file:
        reader=csv.DictReader(file)
        next(reader)
        return [row for row in reader if row['Name']]
special=root/'res/Common/art/2048x1024/special efficiency'
for name,folder,limit in [('upgrade','建筑升级/effect_shengji',178),('die','死亡特效',56),
                             ('destroy','破坏/破坏烟雾',116),('cannon','开炮',83),
                             ('coins','收集金币/向上转',39),('blast','爆破兵/爆破兵序列',125)]:
    for i,path in enumerate(sorted((special/folder).glob('*.png'))):
        im=pic(path)
        if not im.getbbox():continue
        im=im.crop(im.getbbox())
        im.thumbnail((limit,limit),Image.Resampling.LANCZOS)
        frame='fx_'+name+str(i)
        pack(frame,im)
        anims.setdefault(name,[]).append([frame,0,0])
atlas()
progress=progression(levels,design,rows,root)
sounds={}
for n in sorted({line['sound'] for m in progress['missions'] for line in m['lines']}):
    path=res/'sfx'/(n+'.wav')
    if path.is_file():
        shutil.copyfile(path,snd/path.name)
        sounds[n]='public/sound/'+path.name
for n in ['button_click','troop_housing_placing_06','barb_deploy_11','archer_deploy_09','goblin_deploy_14','giant_deploy_04',
          'deploy_skeleton_07','coins_collect_01','elixir_collect_02','building_finished_01','wall_place_01',
          'building_destroyed_01','cannon_fire3','barbarian_sword_swing_hit_14','xp_level_up_01','collect_diamonds_01',
          'home_music','combat_music','combat_planning_music','battle_lost_02','winwinwin']:
    path=res/'sfx'/(n+'.wav')
    if not path.exists():path=res/'music'/(n+'.mp3')
    shutil.copyfile(path,snd/path.name)
    sounds[n]='public/sound/'+path.name

defs={}; missing=[]
for a in rows('pro_buildings_level'):
    i,l,t=map(int,a[:3])
    img=a[5]
    assert img in pending,img
    defs[i]=dict(t=t,l=l,name=a[3],img=img,seconds=int(a[8])*86400+int(a[9])*3600+int(a[10])*60,
       currency={'Diamonds':'gems','Elixir':'food','Gold':'gold'}[a[11]],cost=int(a[12]),hall=int(a[13]),
       n=int(a[14]),gold=max(0,int(a[18])),food=max(0,int(a[19])),space=max(0,int(a[21])),
       rate=max(0,int(a[23])),cap=max(0,int(a[24])),queue=max(0,int(a[25])),hp=int(a[27]),
       radius=max(0,int(a[29]))/100,interval=int(a[30])/1000,damage=max(0,int(a[31])),
       min=max(0,int(a[43]))/100,splash=max(0,int(a[44]))/100,air=a[41]=='TRUE',ground=a[42]=='TRUE',
       destroyXP=max(0,int(a[52])),reveal=5 if t==305 else 0,flight={300:13,301:0,302:21,303:21,304:17,305:21}.get(t,0))
# Level JSON uses an ordinal independent from the client building type enum.
ids=[1,100,200,201,202,203,2,3,300,301,400,302,303,304,4,500,505,506,507,305,5]
for trap in design('traps'):
    t,title={'Mine':(503,'地雷'),'Ejector':(501,'弹簧陷阱'),'Superbomb':(502,'巨型炸弹')}[trap['Name']]
    defs[t*100+1]={**defs[40001],'t':t,'name':title,'n':int(trap['Width']),'hp':1,'img':trap['ExportName'],
            'currency':'gold','cost':int(trap['BuildCost']),'seconds':0,'trigger':int(trap['TriggerRadius'])/100,
            'blast':int(trap['DamageRadius'])/100,'power':int(trap['Damage']),'delay':round(int(trap['ActionFrame'])*20/24),
            'eject':int(trap['EjectHousingLimit']) if trap['EjectVictims']=='true' else 0}
defs[50401]={**defs[40001],'t':504,'name':'防御塔','n':3,'hp':1100,'img':'build_teslatower_lvl2','cost':2000}
defs[50701]={**defs[50001],'t':507,'name':'地精小屋','hp':250,'img':'goblin_hut_lvl1'}
for i,a in enumerate(rows('obstacles')):
    t=600+i
    name=['松树','巨石','岩石','岩石','灌木','大树','树桩','树桩','蘑菇','墓碑','倒木','岩石','岩石','大树','石柱','巨石'][i] if i<16 else '尖石'
    defs[t*100+1]={**defs[40001],'t':t,'hall':1,'name':name,'n':int(a[9]),'img':a[5],'hp':1,'cost':int(a[14]),
                    'currency':'gold' if a[13]=='Gold' else 'food','seconds':int(a[8]),
                    'loot':{'Diamonds':'gems','Elixir':'food'}.get(a[15],''),'amount':max(0,int(a[16]))}
def layout(file):
    doc=json.loads((levels/file).read_text(encoding='utf-8-sig'))
    def one(b,obs):
        t=600+b['data']-8000000 if obs else ids[b['data']-1000000]
        lv=b.get('lvl',0)+1
        while t*100+lv not in defs and lv>1:lv-=1
        assert t*100+lv in defs
        return [t,lv,b['x'],b['y'],b.get('res_time',0),int(b.get('locked',False)),*([v for pair in b.get('units',[]) for v in [pair[0]-4000000+1,pair[1]]] if t==507 else [])]
    traps=[[[503,501,502][b['data']-12000000],1,b['x'],b['y'],0,0] for b in doc.get('traps',[])]
    return [one(b,False) for b in doc['buildings']]+[one(b,True) for b in doc.get('obstacles',[])]+traps
txt={a[0]:a[2] for a in rows('texts') if len(a)>2}
campaign=[dict(name=['反击','地精森林'][i] if i<2 else txt.get(a[3]) or a[0],gold=int(a[8]),food=int(a[9]),
               layout=layout(Path(a[7]).name)) for i,a in enumerate(rows('npcs'))]
villages=[layout(f'{name}.json') for name in ['starting_home']+[f'townhall{i}' for i in range(1,9)]]
units={}
for a in rows('characters'):
    t,l=int(a[1])//1000,int(a[2])
    units[t*100+l]=dict(t=t,l=l,name=['野蛮人','弓箭手','哥布林','巨人','炸弹人','气球兵','法师','天使','飞龙','皮卡超人'][t-1],
        size=int(a[6]),level=int(a[7]),lab=int(a[8]),speed=int(a[9])/100,hp=int(a[10]),seconds=int(a[11]),cost=int(a[13]),
        research=int(a[14])*3600,upgrade=int(a[16]),radius=int(a[17])/100,interval=int(a[18])/1000,damage=int(a[19]),
        factor=int(a[20]),splash=max(0,int(a[21]))/100,anim='character_airship_lv'+str((l+1)//2) if t==6 else a[35],flying=t in (6,8,9),prefer=int(a[26]),air=a[31]=='TRUE',ground=a[32]=='TRUE')
for a in rows('spells'):
    t,l=10+int(a[1]),int(a[2])
    units[t*100+l]=dict(t=t,l=l,name=['雷电法术','治疗法术','狂暴法术','跳跃法术'][t-11],
        size=1,level=t-10,lab=int(a[7]),cost=int(a[9]),seconds=int(a[11]),research=int(a[16])*3600,upgrade=int(a[18]),
        damage=int(a[25]),radius=int(a[26])/100,hits=int(a[27]),interval=int(a[29])/1000,boost=int(a[24]))
# Extract only game setup numbers. No real player data or service settings.
with (root/'Server/Common/sql/lootesmanager.sql').open('rb') as sql:
    setup=next(line for line in sql if line.startswith(b'INSERT INTO `bw_init_user` VALUES '))
init=list(map(int,re.findall(rb"'([0-9]+)'",setup)))
assert len(init)==4
limits=[0,0,1,201,203,200,202,2,300,400,301,302,303,304,4,501,502,503,500,3,0,305,5]
hall=[dict(cost=int(r[1]),max={t:max(0,int(r[k])) for k,t in enumerate(limits) if t}) for r in rows('townhall_levels')]
for t in [501,502,503]:
    defs[t*100+1]['hall']=next(i for i,level in enumerate(hall,1) if level['max'][t])
timing=read_timings(res,rows,defs,units,anims)
screens,docs=layouts(root,frames,project)
(project/'reference').mkdir(exist_ok=True)
dump(project/'reference/ccb.json',docs)
data=dict(**progress,defs=defs,units=units,levels=campaign,villages=villages,init=init,hall=hall,screens=screens,
          xp=[int(a[1]) for a in rows('experience_levels')], shields=[[int(r[i]) for i in [4,5,8]] for r in rows('shields')],
          anims=anims,keys=list(frames),audio=list(sounds))
dump(pub/'game.json',data)
dump(pub/'catalog.json',dict(frames=frames,tables={'data':'public/game.json'},audio=sounds))
report=dict(builder=dict(files=len(docs),nodes=sum(len(e['nodes']) for e in docs.values()),screens=list(screens)),
    buildingRows=len(rows('pro_buildings_level')),substitutions=missing,characters=len(rows('characters')),
    spells=len(rows('spells')),levels=len(campaign),villages=len(villages),frames=len(frames),sounds=len(sounds),
    missions=len(progress['missions']),achievements=len(progress['achievements']),
    traps=sum(501<=b[0]<=503 for village in villages+[n['layout'] for n in campaign] for b in village),
    layoutObjects=sum(len(n['layout']) for n in campaign),initial=init,staticUnitIcons=[],art=art_report,timing=timing)
dump(project/'import-report.json',report)
print({k:v for k,v in report.items() if k not in ('art','timing')},'SC clips',len(art_report['clips']))

