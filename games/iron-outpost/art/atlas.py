"""Rebuild the game's native 18-pixel sprite sheet and cockpit at 3x."""
from PIL import Image, ImageDraw
from pathlib import Path
from random import Random
import json
root=Path(__file__).resolve().parents[1]
frames={}
def save(name,img):
    w,h=img.size
    img.resize((w*3,h*3),Image.Resampling.NEAREST).save(root/'assets'/f'{name}.png',optimize=True)
    frames[name]={'file':f'assets/{name}.png'}

def init(w=18,h=18,c=None):
    global im,d
    im=Image.new('RGBA',(w,h),c)
    d=ImageDraw.Draw(im)

def block(x,y,w,h,c):
    d.rectangle([x,y,x+w-1,y+h-1],fill=c)
def poly(c,*p): d.polygon(p,fill=c)
def line(c,*p): d.line(p,fill=c)
def circle(x,y,r,c): d.ellipse((x-r,y-r,x+r,y+r),fill=c)
def bevel(x,y,w,h,a,b,c):
    block(x,y,w,h,c)
    block(x,y,w-1,h-1,a)
    block(x+1,y+1,w-2,h-2,b)
def cut(x,y,w,h,k,c):
    u=x+w-1; v=y+h-1
    poly(c,x+k,y,u-k,y,u,y+k,u,v-k,u-k,v,x+k,v,x,v-k,x,y+k)
black='#0b0c19'
ink='#121327'
dark='#21233b'
slate='#353951'
steel='#5b6481'
edge='#939cba'
cream='#fff0ba'
gold='#ffbe3b'
teal='#4af2da'
red='#ff5e48'
amber='#fa8536'
rng=Random(1001)
r=rng.randint
frames['outpost']={'file':'assets/outpost.png'}
# Console shell and inlaid bezel.
init(480,270,ink)
for y in range(270):
    for x in range(y%6,480,6): block(x,y,2,1,'#19192d')
for x in [4,418]:
    cut(x,7,58,256,4,black)
    cut(x+1,8,56,253,3,steel)
    cut(x+1,9,56,251,3,slate)
    cut(x+2,10,54,249,2,dark)
    for y in [12,255]:
        for u in [x+4,x+51]:
            block(u,y,3,3,ink); block(u,y,2,2,steel)
    for y,h in [(18,50),(72,37),(113,37),(155,80)]:
        cut(x+4,y,50,h,2,slate)
        cut(x+4,y-1,50,h,2,black)
        cut(x+5,y,48,h-2,2,ink)
    for v in [69,110,151]:
        for j in range(7): block(x+16+j*4,v,3,1,black)
cut(63,8,354,254,5,black)
cut(64,9,352,251,4,steel)
cut(64,10,352,249,4,slate)
cut(66,12,348,246,3,ink)
block(68,17,344,236,black)
for x in [69,377]:
    for y in [12,254]:
        for u in range(0,34,6): poly(gold,x+u,y+3,x+u+2,y,x+u+5,y,x+u+3,y+3)
for y in [12,255]:
    block(123,y,234,2,black)
    for u in range(124,357,5): block(u,y,3,1,steel)
save('cockpit',im)
# Embossed buttons and modal.
for name,w,h in [('focus',122,24),('plain',122,24),('panel',252,202),('keycap',50,18)]:
    init(w,h)
    a,b,c=(cream,gold,'#ae491e') if name=='focus' else (edge,slate,ink)
    if name=='panel': b=dark
    cut(0,0,w,h,3,black);cut(1,1,w-2,h-3,2,c);cut(1,1,w-2,h-5,2,a)
    cut(2,2,w-4,h-7,1,b)
    if name=='panel':
        cut(4,4,w-8,h-11,2,ink)
        for x in [10,w-34]:
            for k in range(4): poly(gold,x+6*k,9,x+6*k+2,6,x+6*k+5,6,x+6*k+3,9)
    elif name!='keycap':
        for x in (5,w-7): block(x,9,2,3,c)
        if name=='focus':
            for j in [12,16]: line(ink,j,7,j+3,10,j,13); line(ink,j+1,7,j+4,10,j+1,13)
            block(6,2,77,1,'#ffe487')
    save(name,im)

sheet=Image.new('RGBA',(16*60,8*60))
def finish(key):
    n=sum(1 for f in frames.values() if 'rect' in f)
    assert n<128
    x=n%16*60+3; y=n//16*60+3
    sheet.paste(im.resize((54,54),Image.Resampling.NEAREST),(x,y))
    frames[key]={'file':'assets/sprites.png','rect':[x,y,54,54]}

# Sandstone, river mud, moss, frost and ash. The road remains darker than armor.
for i,(base,a,b) in enumerate([
    ('#684640','#714f44','#563b39'),('#414752','#4b515d','#363b4a'),
    ('#39473e','#435246','#313a37'),('#586379','#646f82','#47536a'),('#57363c','#633b40','#482b36')]):
    for k in range(5):
        init(c=base)
        for j in range(16):
            x,y=r(0,17),r(0,17)
            block(x,y,r(1,3),1,rng.choice([a,b,base]))
        if k==3:
            for j in range(4):
                block(4+j*3,5+j*2,3,1,b); block(4+j*3,6+j*2,2,1,a)
        if k==4:
            for x in [3,12]:
                for y in range(1,18,3): block(x,y,3,1,b)
        finish(f'road{i}{k}')

init(c='#381f30')
for j in range(3):
    for x in ([-4,5,14] if j%2 else [0,9]):
        bevel(x,j*6,9,6,'#fbad5a','#c96336','#612b2d')
        block(x+2,j*6+1,5,1,'#e67a40')
        block(x+1,j*6+4,6,1,'#a54c31')
        block(x+r(2,6),j*6+3,1,1,'#a44e39')
finish('brick')
init(c=black)
bevel(0,0,18,18,'#bfceda','#727f96','#323447')
bevel(2,2,14,14,'#424760','#626b82','#a0aec3')
line('#76879e',4,4,13,13);line('#76879e',4,13,13,4)
for x in (2,13):
    for y in (2,13): bevel(x,y,3,3,'#e0e9ef','#76899c',dark)
finish('steel')
for k in range(4):
    init(c='#155578')
    for j in range(3):
        y=j*6
        line('#21799d',0,y+3,6,y+3,8,y+1,14,y+1,17,y+3)
        for offset in [0,-18]:
            x=(2+j*5+k*3)%18+offset
            line('#3cacc0',x,y+4,x+4,y+4,x+6,y+2,x+9,y+2)
            block(x+2,y+3,2,1,'#98dccc')
    finish('water'+str(k))
for k in range(3):
    init()
    for x,y in [(5,5),(13,5),(9,8),(4,12),(14,12),(9,14)]:
        circle(x,y,5,'#182935');circle(x,y-1,4,'#145042');circle(x-1,y-2,3,'#288053')
        line('#64af55',x-4,y-2,x-2,y-4,x,y-4)
        for i in range(4): block(r(x-3,x+1),r(y-3,y),2,1,rng.choice(['#46a95d','#a0c458','#1a644d']))
    finish('tree'+str(k))
# Independent tread frames. All turrets point north.
for char,(hi,mid,lo,shadow,eye) in {
    'p':('#fff6a4','#ffcb35','#ee8220','#934326',teal),
    'r':('#ffb789','#ff5941','#d53233','#802039','#fff298'),
    's':('#ffd0a2','#ff8655','#dd3142','#892042','#ffffae'),
    'h':('#ebcbff','#c477ea','#7845ad','#513665','#ff5646'),
    'b':('#fff6cb','#eeeeea','#8b96b0','#622359','#ff344b')
}.items():
    for phase in [0,1]:
        init()
        heavy=char in 'hb'
        for x in [0,13]:
            cut(x,2,5,16,1,black)
            for j in range(phase+3,17,3):
                block(x+1,j,3,2,slate)
                block(x+1,j,3,1,edge if char=='p' else steel)
            for j in [4,12]:
                block(x+1,j,3,3,lo)
                block(x+1,j,3,1,hi)
        cut(3,3,12,15,2,ink)
        cut(4,4,10,12,2,shadow)
        block(4,4,10,9,mid)
        for x in [4,12]:
            block(x,4,2,2,hi)
            block(x,14,2,1,red)
        block(6,14,6,2,ink);block(7,14,4,1,lo)
        cut(3 if heavy else 4,5,12 if heavy else 10,10,2,black)
        cut(4 if heavy else 5,6,10 if heavy else 8,8,1,lo)
        cut(4 if heavy else 5,6,10 if heavy else 8,6,1,mid)
        if heavy:
            for x in (3,12): bevel(x,7,3,6,hi,mid,shadow)
        line(hi,5,9,5,7,12,7)
        block(7,0,4,9,ink)
        block(8,1,2,7,lo);block(8,1,1,7,hi)
        block(7,1,4,2,shadow);block(7,1,4,1,hi)
        block(6,9,6,3,ink)
        block(7,9,4,2,eye);block(7,9,2,1,'#fff')
        if char=='s':
            for x in (2,13): block(x,15,3,2,hi)
        if char=='b':
            for x in (3,12): bevel(x,1,3,8,hi,red,shadow)
        finish(char+str(phase))

for k in range(2):
    init()
    cut(0,4,18,14,2,black);cut(1,5,16,12,1,'#236482')
    bevel(2,7,14,9,'#76cbc7',dark,'#153447')
    for x in [1,14]: bevel(x,5,3,11,cream,steel,dark)
    block(8,2,2,10,teal)
    cut(5,9,8,7,2,'#168e9c');cut(6,10,6,5,1,teal)
    block(8,10,2,4,'white')
    for x in [4,12]:
        block(x,1,2,4,teal)
        block(x+1,0,1,1,cream)
    if k:
        line('#9cfaff',2,0,1,2,1,4);line('#9cfaff',15,0,16,2,16,4)
    finish('base'+str(k))
for key,c in [('repair','#52eda3'),('rapid',gold),('emp',teal)]:
    init()
    cut(1,1,16,16,3,ink);cut(2,2,14,14,2,c);cut(3,3,12,12,2,dark)
    if key=='repair':
        block(7,5,4,8,c);block(5,7,8,4,c)
    elif key=='rapid':
        for j in (0,4):poly(c,4,8+j,8,4+j,9,4+j,13,8+j,11,8+j,9,7+j,8,7+j,6,8+j)
    else: poly(c,9,4,12,4,10,8,13,8,6,14,8,10,5,10)
    finish(key)
for key,c in [('ally',gold),('hostile',red)]:
    init()
    block(8,8,2,9,c+'7a');block(7,7,4,6,c);block(7,6,4,5,cream if key=='ally' else '#ff9c8a')
    block(8,6,2,5,'white')
    finish(key)
for key,c in [('ring',teal),('wave','#9affeb'),('target',red)]:
    init()
    if key=='target':
        for x in [1,13]:
            for y in [1,13]:
                block(x,y if y==1 else y+3,4,1,red)
                block(x if x==1 else x+3,y,1,4,red)
        poly(red,4,6,8,9,13,6,13,9,8,12,4,9)
    else:
        d.ellipse((0,0,17,17),fill=c+'22',outline=c)
        if key=='ring':
            for x in [4,12]: block(x,2,2,1,'white')
    finish(key)
for k in range(5):
    init()
    for j in range(10):
        x,y=r(5,12),r(5,12)
        circle(x,y,r(1,5),[cream,gold,red,slate,ink][k])
        circle(x,y,r(1,3),['white',cream,amber,'#c6663a',slate][k])
    for j in range(14): block(r(0,17),r(0,17),1,1,rng.choice([gold,red,cream]))
    finish('blast'+str(k))
for key in ['mute','sound','pause','move','star']:
    init()
    if key=='pause':
        for x in [4,10]: block(x,3,4,12,cream)
    elif key=='move':
        poly(cream,2,10,8,4,9,4,15,10,15,13,9,8,8,8,2,13)
    elif key=='star':
        poly(gold,8,0,11,5,17,6,13,11,14,16,8,13,3,16,4,10,0,6,6,5)
    else:
        poly(cream,1,6,4,6,8,2,8,15,4,11,1,11)
        if key=='mute':
            line(red,10,6,15,11);line(red,10,11,15,6)
        else:
            line(cream,10,6,12,8,12,9,10,11);line(cream,12,3,15,6,15,11,12,14)
    finish(key)

# Raised arcade controls.
for key,color,light,shadow in [('pad',slate,edge,dark),('fire', '#d84437','#ff9073','#841d34'),('skill','#127889',teal,'#143c5b')]:
    init()
    if key=='pad':
        for x,y,w,h in [(0,6,18,6),(6,0,6,18)]:
            block(x,y,w,h,black)
            bevel(x+1,y+1,w-2,h-2,light,color,shadow)
        block(6,6,6,6,color);block(8,8,2,2,dark)
        for x,y in [(2,8),(8,2),(14,8),(8,14)]: block(x,y,2,2,cream)
    else:
        d.ellipse((0,0,17,17),black)
        d.ellipse((1,1,16,16),shadow)
        d.ellipse((1,1,16,14),light)
        d.ellipse((2,2,15,14),color)
    save(key,im.resize((54,54),Image.Resampling.NEAREST))
n=sum(1 for f in frames.values() if 'rect' in f)
sheet.crop((0,0,960,60*((n+15)//16))).save(root/'assets'/'sprites.png',optimize=True)
atlas={name:name for name in frames if 'rect' in frames[name] or name in ('plain','focus')}
catalog={'frames':frames,'tables':{'levels':'public/levels.json'},'atlases':{'sheet':atlas}}
(root/'public'/'catalog.json').write_text(json.dumps(catalog,indent=2)+'\n',encoding='utf8')
