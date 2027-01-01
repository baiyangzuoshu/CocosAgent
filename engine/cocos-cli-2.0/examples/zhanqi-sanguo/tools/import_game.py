"""Convert the supplied simulator and server data using Python 3 and Pillow."""
from pathlib import Path
from collections import Counter,defaultdict
import json,re,zipfile,struct,sys,plistlib
from PIL import Image
BASE=Path(__file__).resolve().parents[1]
D=BASE.parents[1]/'.local/zqsg'
def unpack(home):
    for archive,pairs in [('客户端',[('simulator/zqsg/','zqsg'),('simulator/globalres/','globalres'),
                                      ('UI_Main/cocosstudio/','cocosstudio'),
                                      ('TRGameNew-master/frameworks/runtime-src/Classes/scripts/','cpp/scripts')]),
                          ('服务器',[('zqsg_server_child/res/','data')])]:
        with zipfile.ZipFile(home/('战棋三国'+archive+'.zip')) as z:
            for item in z.infolist():
                for prefix,folder in pairs:
                    if not item.filename.startswith(prefix) or item.is_dir():continue
                    f=(D/folder/item.filename[len(prefix):]).resolve()
                    if not f.is_relative_to((D/folder).resolve()) or ':' in item.filename:raise ValueError(item.filename)
                    if f.suffix.lower() not in ('.json','.png','.jpg','.csd','.cpp','.h','.eex_new','.ttf','.plist','.mp3','.exportjson','.bmp'):continue
                    f.parent.mkdir(parents=True,exist_ok=True)
                    f.write_bytes(z.read(item))
def read(p):
    b=(D/p).read_bytes()
    try:return b.decode('utf-8-sig')
    except UnicodeDecodeError:return b.decode('gb18030','replace')
def table(key):return json.loads(read('data/'+key+'.json'))
def write(path,obj):
    path.parent.mkdir(exist_ok=True,parents=True)
    path.write_text(json.dumps(obj,ensure_ascii=False,separators=(',',':')),encoding='utf-8')
# Parameter types and offsets follow ScriptPara::initPara. In some cases a short occupies four bytes.
def formats():
    result={}
    for f in (D/'cpp/scripts/ScriptPara').glob('Script*.cpp'):
        match=re.match(r'Script(\d+)_',f.name)
        if not match and 'DispatchOne' not in f.name:continue
        s=read(f).split('::initPara(')
        if len(s)<2:continue
        block=re.sub(r'//[^\n]*','',s[1].split('return index;')[0])
        fields=re.findall(r'([\w\[\].]+)\s*=\s*bytesTo(Short|Int|String)\s*\(',block)
        steps=re.findall(r'index\s*\+=\s*(.*?);',block)
        assert len(fields)==len(steps),(f.name,fields,steps)
        result[int(match.group(1)) if match else f.stem]=[
            (name,{'Short':'h','Int':'i','String':'s'}[kind],4 if 'INT_NUM_LEN' in step else 2)
            for (name,kind),step in zip(fields,steps)]
    for i in (23,24,25,26,105):result[i]=result[22]
    return result
class Scene:
    def __init__(self,name,fmt):
        self.data=(D/'zqsg/Scenes'/(name+'.eex_new')).read_bytes()
        self.fmt=fmt
        self.suites=[]
    def number(self,size=2):
        v=struct.unpack_from('<h' if size==2 else '<i',self.data,self.i)[0]
        self.i+=size
        return v
    def record(self,cmd):
        if cmd==5:
            def flags():
                self.number()
                return [self.number() for _ in range(self.number())]
            return dict(yes=flags(),no=flags())
        if cmd in (70,71):
            entries=[self.record('ScriptDispatchOne'+('Enemy' if cmd==71 else 'Friend')) for _ in range(80 if cmd==71 else 20)]
            return [x for x in entries if x['actor_id']!=-1]
        r={}
        for key,kind,size in self.fmt.get(cmd,[]):
            if kind=='s':
                end=self.data.index(0,self.i)
                val=self.data[self.i:end].decode('utf-8','replace')
                self.i=end+1
            else:
                val=struct.unpack_from('<'+kind,self.data,self.i)[0]
                self.i+=size
            if not key.startswith(('unk','nous')):r[key]=val
        return r
    def parse(self):
        assert self.data[:3]==b'EEX'
        self.i=10
        total=(self.number(4)-10)//4
        self.i=10
        offsets=[self.number(4) for _ in range(total)]
        for si,off in enumerate(offsets):
            self.i=off
            count=self.number()
            suite=[]
            self.suites.append(suite)
            for section in range(count):
                self.number()
                cmds=[]
                suite.append(cmds)
                depth=1
                child=extra=False
                while depth>0:
                    cmd=self.number()
                    if cmd==0:
                        if extra:
                            self.number()
                            extra=False
                            continue
                        depth-=1
                    if cmd==1:
                        child=True
                        extra=False
                        depth+=1
                    if cmd==2 and not child:extra=True
                    if not 0<=cmd<=122:raise ValueError('cmd',cmd,self.i-2,si,section,[k for k,r in cmds[-5:]])
                    cmds.append((cmd,self.record(cmd)))
                    if child and cmd!=1:
                        self.number()
                        child=False
            if si+1<len(offsets) and self.i>offsets[si+1]:raise ValueError('suite overlap',si,self.i,offsets[si+1])
        return self.suites
if __name__=='__main__' and '--unpack' in sys.argv:
    unpack(Path(sys.argv[sys.argv.index('--unpack')+1]))

import io,base64,math
OUT=BASE/'public'
def dataurl(b,typ):
    return 'data:'+typ+';base64,'+base64.b64encode(b).decode('ascii')
def picture(p,width=None,quality=86):
    with Image.open(p) as image:
        if width and image.width>width:
            image=image.resize((width,round(image.height*width/image.width)),Image.Resampling.LANCZOS)
        b=io.BytesIO()
        image.save(b,'WEBP',quality=quality,method=3)
        return dataurl(b.getvalue(),'image/webp')
def art():
    images=D/'zqsg/img'
    folders={'portraits':('Face',228),'heads':('Face_s',96),'items':('Items',60),'skills':('Skill',64),
             'world':('map_china',768),'cities':('map',None)}
    for group,(folder,width) in folders.items():
        pack={p.stem:picture(p,width,81) for p in sorted((images/folder).glob('*')) if p.suffix.lower() in ('.jpg','.png')}
        write(OUT/(group+'.json'),pack)
        print(group,len(pack),flush=True)
    ui={}
    for folder in ['Login','Main','Main_icon','Result','Stage','Dungeon','Public','Hero','Battle','Task','Shop','Sign','Head','Scene','Weapon']:
        for p in (D/'cocosstudio'/('.UI_'+folder+'_PList.Dir')).glob('*.png'):
            if not p.stem.endswith(('_hl','_dis')):ui[p.stem.replace('_ ','_')]=picture(p,None,94)
    for folder in ['new_ui/battle','zqsg_ui/icon/city_lock','zqsg_ui/dynamic_effect/selected']:
        for p in (D/'globalres'/folder).glob('*.png'):ui[p.stem]=picture(p)
    for name,file in [('court','zqsg_ui/backdrop/bg01.jpg'),('riders','zqsg_ui/UI_Public/city_case_01.jpg'),('siege','new_ui/main/logo_bg1.jpg')]:
        ui[name]=picture(D/'globalres'/file,None,91)
    for name in ['Se00','Se01','Se02','Se05','Se10','Se16','Se18','Se29']:
        ui[name]=dataurl((D/'zqsg/Sounds'/(name+'.mp3')).read_bytes(),'audio/mpeg')
    for name in ['bg2','bg3','bg4','skill_1','skill_26']:
        ui[name]=dataurl((D/'zqsg/Musics'/(name+'.mp3')).read_bytes(),'audio/mpeg')
    write(OUT/'interface.json',ui)
    print('interface',len(ui),flush=True)
    units={}
    for p in sorted((images/'UnitS').glob('*.png')):
        if not p.stem.endswith(('_mov','_atk')):continue
        units[p.stem]=picture(p,None,94)
    write(OUT/'units.json',units)
    print('units',len(units),flush=True)
    backgrounds={}
    paths=sorted((images/'HM').glob('*.jpg'))
    for start in range(0,len(paths),16):
        pack={}
        for p in paths[start:start+16]:
            with Image.open(p) as im:
                w=im.width if p.stem in ['99','100','101','102','103','104'] else min(1380,round(im.width*.60))
            pack[p.stem]=picture(p,w,77)
            backgrounds[p.stem]='land'+str(start//16)
        write(OUT/('land'+str(start//16)+'.json'),pack)
    write(OUT/'fields.json',backgrounds)
    print('backgrounds',len(backgrounds),flush=True)
if __name__=='__main__' and '--art' in sys.argv:art()

def effects(skills):
    # Keep the original Cocos Studio display order, frame ticks and trimmed sprite offsets.
    root=D/'globalres/skill_effect'
    pack={}
    clips=[]
    def encode(im):
        b=io.BytesIO()
        im.save(b,'WEBP',quality=90,method=2)
        return dataurl(b.getvalue(),'image/webp')
    for n in sorted({int(r['animation'].split('&')[1]) for r in skills}):
        name='skill_'+str(n)
        info=json.loads((root/(name+'.ExportJson')).read_bytes())
        frames=plistlib.loads((root/(name+'0.plist')).read_bytes())['frames']
        mov=info['animation_data'][0]['mov_data'][0]
        bones={r['name']:r for r in info['armature_data'][0]['bone_data']}
        layers=[]
        with Image.open(root/(name+'0.png')) as atlas:
            for layer in mov['mov_bone_data']:
                bone=bones[layer['name']]
                cues=[]
                for frame in layer['frame_data']:
                    pos=frame['dI']
                    if pos<0:
                        cues.append([frame['fi']])
                        continue
                    sprite=bone['display_data'][pos]['name']
                    r=frames[sprite]
                    key=Path(sprite).stem
                    if key not in pack:
                        x,y=r['x'],r['y']
                        pack[key]=encode(atlas.crop((x,y,x+r['width'],y+r['height'])))
                    cues.append([frame['fi'],key,bone['x']+frame['x']+r['offsetX'],bone['y']+frame['y']+r['offsetY'],
                                 r['width']*frame['cX'],r['height']*frame['cY']])
                layers.append(dict(z=bone['z'],cues=cues))
        clips.append(dict(id=n,ticks=mov['dr'],layers=sorted(layers,key=lambda l:l['z'])))
    for i in range(25,29):
        with Image.open(D/('globalres/Mark/%d.bmp'%i)) as im:
            im=im.convert('RGBA')
            pixels=im.get_flattened_data() if hasattr(im,'get_flattened_data') else im.getdata()
            im.putdata([(0,0,0,0) if r>235 and g<10 and b>240 else (r,g,b,a) for r,g,b,a in pixels])
            pack['fire'+str(i-25)]=encode(im)
    for n in {s['mp3'] for s in skills}:
        file=D/('zqsg/Musics/skill_%s.mp3'%n)
        if file.is_file():pack['sound'+str(n)]=dataurl(file.read_bytes(),'audio/mpeg')
    write(OUT/'effects.json',pack)
    print('effects',len(clips),len(pack),flush=True)
    return clips

modes={'net_map_war':'征战天下','cg_war':'闯关','hard_war':'精英战役','treasure_war':'宝物列传',
    'net_random_war':'日常副本','limit_war':'限时战役','net_proving_war':'试炼','net_melee_war':'乱斗',
    'group_war_normal':'军团副本','cz_npc_war':'城战','group_war_boss':'军团首领'}
def game():
    fmt=formats()
    base=['dic_hero','dic_job','dic_skill','dic_item','net_hero_skill','net_hero_list','net_hero_grown',
          'net_hero_exp','net_user_lv','net_hero_quality','net_war_conditions','net_war_good','net_war_hero',
          'net_war_premise','net_task_main','net_task_case','net_map_city','map_terrain','dic_jobWalk',
          'dic_jobTerrain','dic_atk_se','dic_mp_se','dic_jobItem','yindao_txt','net_task_day','dic_job_pk',
          'net_item_compose','zzz_openGoods','net_task_lively','draw_hero_sys','zzz_net_draw_gold_hero',
          'zzz_net_draw_yb_hero','zzz_net_draw_gold_goods','zzz_net_war_good']
    data={k:table(k) for k in base}
    data['calendar']=[dict(month=m,**r) for m in range(1,13) for r in table('zzz_net_sign_%02d'%m)]
    data['effects']=effects(data['dic_skill'])
    for k in ['dic_atk_se','dic_mp_se']:
        for row in data[k]:
            text=row.pop('json')
            try:values=json.loads(text)
            except json.JSONDecodeError:
                # One truncated entry in the server snapshot. Prefer the client table when available.
                source=json.loads(read('zqsg/json/'+k+'.json'))
                alt=next((v['json'] for v in source if v['name']==row['name']),text)
                try:values=json.loads(alt)
                except json.JSONDecodeError:values=[json.loads(t) for t in re.findall(r'\{[^}]+\}',text)]
            row['range']=[[p['x'],p['y']] for p in values]
    maps={}
    wars=[]
    missing=[]
    for group,name in modes.items():
        n=0
        for row in table(group):
            if 'scenes' not in row or 'map' not in row:continue
            scene=row['scenes'].split('&')[-1]
            mid=str(row['map'])
            try:
                script=Scene(scene,fmt).parse()
                if not (D/'zqsg/img/HM'/(mid+'.jpg')).is_file():raise FileNotFoundError('HM/'+mid)
                if mid not in maps:
                    m=json.loads(read('zqsg/mape5/'+mid+'.json'))
                    rows=[[next(iter(e.values())) for e in next(iter(y.values()))] for y in m['mapList']]
                    assert len(rows)==m['height'] and all(len(r)==m['width'] for r in rows)
                    maps[mid]=rows
            except Exception as e:
                missing.append([group,scene,'missing resource' if isinstance(e,FileNotFoundError) else str(e).replace(str(D),'')[:160]])
                continue
            # Keep section boundaries, conditionals and command parameters. Discard empty dispatch slots.
            for suite in script:
                for sec in suite:
                    for op,r in sec:
                        if op in (70,71):
                            for unit in r:
                                for key in ['isAssist','occu_limit','oppo_actor_id','dest_x','dest_y']:
                                    if unit.get(key) in (0,-1,None):unit.pop(key,None)
            w={k:row.get(k) for k in ('warid','city_id','order','map','premise','name','name_part','round','number_battle',
                'vitality','gk_lv','enemy_lv','gold','hExp','user_exp','enemy_num','describe','img','openWarID','open_hid','star_limit','boss',
                'reward','war_type','hardest_goodsid','sweep_good_id','sweep_num','pay_sweep','number_limit','proving_id','floor')}
            wars.append({**w,'scene':scene,'mode':name,'script':script})
            n+=1
        print(name,n,len(table(group)),flush=True)
    assert sum(w['mode']=='征战天下' for w in wars)==395
    data['maps']=maps
    data['wars']=wars
    write(OUT/'campaign.json',data)
    counts=Counter(w['mode'] for w in wars)
    write(BASE/'inventory.json',{'levels':counts,'maps':len(maps),'tables':{k:len(data[k]) for k in base+['calendar','effects']},'missing':missing})
    print('maps',len(maps),'missing',len(missing),missing[:3],flush=True)
    print('unique war IDs',len(set(w['warid'] for w in wars)),len(wars))
def catalog():
    # Leave the large map and script tables out of the title screen.
    keys=['Login_bg','Login_bg01','UI_Public_btn_01','Public_title_bg_01','Hero_card02',
          'Hero_card03','Hero_card04','Public_icon_select','siege','Se00','Se01']
    ui=json.loads((OUT/'interface.json').read_bytes())
    portraits=json.loads((OUT/'portraits.json').read_bytes())
    lords={v['hid']:v for v in table('dic_hero') if v['hid'] in (7,8,9)}
    write(OUT/'entry.json',{'heroes':lords,'interface':{k:ui[k] for k in keys},
                            'portraits':{str(v['face_id']):portraits[str(v['face_id'])] for v in lords.values()}})
    tables={f.stem:'public/'+f.name for f in sorted(OUT.glob('*.json')) if f.stem not in ('catalog','messages')}
    title=BASE/'assets/title.png'
    title.parent.mkdir(parents=True,exist_ok=True)
    title.write_bytes((D/'cocosstudio/.UI_Login_PList.Dir/logo.png').read_bytes())
    write(OUT/'catalog.json',dict(frames={'titleMark':dict(file='assets/title.png')},tables=tables))
if __name__=='__main__':
    if '--data' in sys.argv:game()
    if '--catalog' in sys.argv:catalog()
