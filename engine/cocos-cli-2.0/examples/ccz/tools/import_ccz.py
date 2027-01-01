"""Read the supplied iOS project only. No Xcode, editor or binary from the archive is executed."""
import sys, json, re, base64, struct, zlib, plistlib, shutil, collections
from pathlib import Path
from xml.etree import ElementTree
from PIL import Image, ImageChops

ROOT = Path(__file__).resolve().parents[1]
MW = next(Path(sys.argv[1]).resolve().rglob("MagicalWars/DataFiles/HeroData.plist")).parents[1]
DATA = MW / "DataFiles"
IMG = MW / "Resources/Image"
MUSIC = MW / "Resources/Music"
catalog = dict(frames={}, audio={}, tables={})
index = dict()
stats = collections.Counter()

def read(file):
    return plistlib.loads(file.read_bytes())

def output(name):
    path = ROOT / name
    path.parent.mkdir(parents=True, exist_ok=True)
    return path

def save(name, obj, indent=None):
    output(name).write_text(json.dumps(obj, ensure_ascii=False, indent=indent,
                                      separators=(',', ':') if not indent else None), encoding='utf-8')

def table(name, obj):
    path = f'public/{name}.json'
    catalog['tables'][name] = path
    save(path, obj)

def pvr(path):
    # TexturePacker CCZ, unencrypted PVR v2. Only 4444, 5551, 8888 are used.
    packet = path.read_bytes()
    assert packet[:4] == b'CCZ!' and packet[4:6] == b'\0\0', path
    raw = zlib.decompress(packet[16:])
    header,h,w,_,fmt,n,bpp,r,g,b,a,tag,surfaces = struct.unpack_from('<13I', raw)
    assert header == 52 and tag == 0x21525650 and surfaces == 1 and len(raw) == n+52, path
    pixels = raw[52:]
    if bpp == 32:
        assert [r,g,b,a] == [255,65280,16711680,4278190080]
        return Image.frombytes('RGBa', (w,h), pixels).convert('RGBA')
    assert bpp == 16 and fmt & 255 in [16, 17]
    lo,hi = Image.frombytes('LA', (w,h), pixels).split()
    def channel(mask):
        shift = (mask & -mask).bit_length()-1
        value = mask >> shift
        def lift(plane, bits):
            return plane.point([((i<<bits & mask)>>shift)*255//value for i in range(256)])
        if shift >= 8: return lift(hi,8)
        if mask < 256: return lift(lo,0)
        return ImageChops.add(lift(lo,0), lift(hi,8))
    return Image.merge('RGBa',(channel(r),channel(g),channel(b),channel(a))).convert('RGBA')

def unpack(path):
    def nums(s): return list(map(int,re.findall(r'-?\d+',s)))
    atlas = pvr(path.with_suffix('.pvr.ccz'))
    for name,meta in read(path)['frames'].items():
        x,y,w,h = nums(meta['frame'])
        rot = meta['rotated']
        rect = x,y,x+(h if rot else w),y+(w if rot else h)
        bit = atlas.crop(rect)
        if rot: bit = bit.transpose(Image.Transpose.ROTATE_90)
        yield Path(name).stem,bit,nums(meta['sourceColorRect'])[:2]+nums(meta['sourceSize'])

class Sheet:
    """Keep original trim coordinates, unrotate at import, restrict textures to 2048."""
    def __init__(self, name):
        self.name, self.num = name, 0
        self.reset()

    def reset(self):
        self.file = f'assets/{self.name}{self.num}.png'
        self.page = Image.new('RGBA',(2048,2048))
        self.x,self.y,self.bottom,self.right = 1,1,0,0

    def flush(self):
        if self.right:
            self.page.crop((0,0,self.right,self.bottom)).save(output(self.file), compress_level=5)
            self.num += 1
            self.reset()

    def add(self,name,bit,trim):
        w,h = bit.size
        if self.x + w + 1 > 2048:
            self.x,self.y = 1,self.bottom+1
        if self.y + h + 1 > 2048: self.flush()
        assert self.x+w+1<=2048 and self.y+h+1<=2048 and name not in index, name
        self.page.paste(bit,(self.x,self.y))
        index[name] = [self.file,self.x,self.y,w,h,*trim]
        self.x += w+2
        self.right = max(self.right,self.x-1)
        self.bottom = max(self.bottom,self.y+h+1)
        stats[self.name] += 1

def picture(key,bit):
    path = f'public/art/{key}.jpg'
    bit.convert('RGB').save(output(path),quality=85,subsampling=2,optimize=True)
    index[key] = [path,0,0,*bit.size,0,0,*bit.size]

def art():
    for group,hd in [('Others',True),('ccbResources',True),('Mark',True),('UnitAnim',True),
                     ('PMapObj',False),('Meff',False),('Mcall',False),('SmlMap',True),('PMap',True)]:
        sheet = Sheet(group)
        for path in sorted(IMG.rglob('*.plist')):
            if path.parent.name != group or ('-hd' in path.stem) != hd: continue
            for key,bit,trim in unpack(path):
                if group == 'PMap':
                    canvas = Image.new('RGBA',tuple(trim[2:]))
                    canvas.paste(bit,tuple(trim[:2]))
                    picture(key,canvas)
                    stats[group] += 1
                elif key not in index: sheet.add(key,bit,trim)
        sheet.flush()
        print(group, stats[group],flush=True)
    sheet = Sheet('Interface')
    for f in sorted(IMG.rglob('*-hd.png')):
        key = f.stem[:-3]
        if f.parent.name == 'Map': continue
        bit = Image.open(f).convert('RGBA')
        if key in ('StartGameBtn','LoadGameBtn','WelcomeBg'):
            name = 'assets/'+key+'.png'
            bit.save(output(name))
            index[key] = [name,0,0,*bit.size,0,0,*bit.size]
        elif key not in index:
            sheet.add(key,bit,[0,0,*bit.size])
    sheet.add('White',Image.new('RGBA',(8,8),'white'),[0,0,8,8])
    sheet.flush()
    for f in sorted((IMG/'Tiles/Map').glob('Map*.png')):
        if '-hd' not in f.name:
            picture(f.stem, Image.open(f))
            stats['Map'] += 1
    table('artwork',index)

def terrain(f):
    xml=ElementTree.parse(f).getroot()
    w,h=int(xml.get('width')),int(xml.get('height'))
    types={int(t.get('id'))+1:int(t.find('properties/property').get('value')) for t in xml.findall('tileset/tile')}
    layers={}
    for layer in xml.findall('layer'):
        body=layer.find('data')
        raw=base64.b64decode(body.text)
        assert body.get('compression')=='zlib'
        layer_data=struct.unpack('<%dI'%(w*h),zlib.decompress(raw))
        layers[layer.get('name')]=[types.get(i,i-1) for i in layer_data]
    return dict(w=w,h=h,tiles=layers['Background'],foreground=layers.get('Foreground',[]))

def by_num(obj): return {v['Num']:v for v in obj.values()}

def scripts():
    db={f.stem:read(f) for f in DATA.glob('*.plist')}
    db['HeroData']=by_num(db['HeroData']['Heros'])
    db['TeamData']=by_num(db['TeamData']['Teams'])
    db['MagicData']=by_num(db['MagicData']['Magics'])
    db['MagicMusic']=read(MUSIC/'MagicMusicData.plist')
    db['ShopData']=by_num(db['ShopData'])
    db['ItemData']=[by_num(db['ItemData'][t]) for t in ['Sundry','Weapon','Armor','Assist']]
    db['maps']={i:terrain(IMG/f'Tiles/TMX/Map{i}.tmx') for i in range(58)}
    db['R']=[read(DATA/f'Dramas/RDrama{i}.plist') for i in range(59)]
    db['S']=[read(DATA/f'Dramas/SDrama{i}.plist') for i in range(58)]
    table('campaign',db)
    if '--data' in sys.argv: return
    commands=collections.Counter()
    music=set()
    def visit(obj):
        if isinstance(obj,dict):
            if 'InstructType' in obj:
                commands[obj['InstructType']]+=1
                if obj['InstructType'] in [13,14] and not obj.get('IsEnd'): music.add(obj['FileName'])
            for child in obj.values(): visit(child)
        elif isinstance(obj,list):
            for child in obj: visit(child)
    visit(db['R']+db['S'])
    stages=[]
    for i,stage in enumerate(db['S']):
        pre={c['InstructType']:c for c in stage['PreSetting']}
        map_id=pre[46]['MapIndex']
        m=db['maps'][map_id]
        assert index['Map'+str(map_id)][3:5]==[m['w']*48,m['h']*48]
        stages.append(dict(id=i,name=pre[6]['PlaceName'],map=map_id,width=m['w'],height=m['h'],
                           enemies=len(pre[48]['DataDic']),friends=len(pre[47]['DataDic']),
                           triggers=len(stage['Trigger']),turns=pre[46]['MaxTurns']))
    save('inventory.json',dict(source='MagicalWars / cocos2d v2.1-beta',story=len(db['R']),battles=len(db['S']),
          heroes=len(db['HeroData']),teams=len(db['TeamData']),magic=len(db['MagicData']),
          items=[len(d) for d in db['ItemData']],shops=len(db['ShopData']),images=stats,frames=len(index),
          sounds=len(catalog['audio']),missingAudio=sorted(music-set(catalog['audio'])),
          commands=dict(sorted(commands.items())),stages=stages),2)

if __name__ == '__main__':
    if '--data' not in sys.argv:
        art()
        for key,frame in index.items():
            catalog['frames'][key]=dict(file=frame[0],rect=frame[1:5],size=frame[7:9])
        for f in sorted(MUSIC.rglob('*')):
            if f.suffix.lower() not in ('.wav','.mp3'):continue
            path = 'public/sound/'+f.name
            shutil.copyfile(f,output(path))
            catalog['audio'][f.name]=path
    scripts()
    if '--data' not in sys.argv: save('public/catalog.json',catalog)

