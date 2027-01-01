"""Optional: regenerate the original PNGs. The game build consumes PNGs directly."""
from pathlib import Path
from math import sin, cos, pi, exp
from random import Random
from PIL import Image, ImageDraw, ImageFilter, ImageColor

out = Path(__file__).parent / "game" / "assets"
out.mkdir(exist_ok=True, parents=True)
rng = Random(215)
S = 3

def start(w, h):
    global im, pen
    im = Image.new("RGBA", (w*S, h*S))
    pen = ImageDraw.Draw(im)

def save(name, ratio=1):
    size = tuple(int(p*ratio/S) for p in im.size)
    im.resize(size, Image.Resampling.LANCZOS).save(out / (name+".png"), optimize=True)

def points(pairs):
    return [(round(x*S), round(y*S)) for x,y in pairs]

def poly(col, *ps):
    pen.polygon(points(ps), fill=col)

def line(col, width, *ps):
    pen.line(points(ps), fill=col, width=max(1,round(width*S)), joint="curve")

def disc(x,y,r,col,ry=None):
    ry = ry or r
    pen.ellipse(points([(x-r,y-ry),(x+r,y+ry)]), fill=col)

def box(x,y,w,h,r,color,edge=None,stroke=1):
    pen.rounded_rectangle(points([(x,y),(x+w,y+h)]), radius=round(r*S), fill=color,
                          outline=edge,width=round(stroke*S))

def glow(x,y,r,col,opacity):
    layer = Image.new("RGBA", im.size)
    c = ImageColor.getrgb(col)
    ImageDraw.Draw(layer).ellipse(points([(x-r,y-r),(x+r,y+r)]), fill=(*c,opacity))
    im.alpha_composite(layer.filter(ImageFilter.GaussianBlur(r*S*0.57)))

def gradient(stops,w):
    for (a,ca),(b,cb) in zip(stops,stops[1:]):
        for y in range(a*S, b*S):
            t=(y-a*S)/((b-a)*S)
            c=tuple(round(x*(1-t)+z*t) for x,z in zip(ImageColor.getrgb(ca),ImageColor.getrgb(cb)))
            pen.line([(0,y),(w*S,y)],c)

def shine(x,y,r,c):
    poly(c,(x,y-r),(x+.18*r,y-.19*r),(x+.72*r,y),(x+.18*r,y+.19*r),
         (x,y+r),(x-.18*r,y+.19*r),(x-.72*r,y),(x-.18*r,y-.19*r))

def pine(x,y,h,col):
    line(col,h*.038,(x,y),(x,y-h))
    for j in range(1,7):
        cy=y-h*(1-.138*j)
        r=h*(.02+.025*j)
        poly(col,(x-r,cy),(x,cy-h*.29),(x+r,cy),(x+r*.43,cy-h*.035),
             (x+r*.5,cy+h*.03),(x,cy),(x-r*.68,cy+h*.03))

start(960,640)
gradient([(0,'#101c47'),(100,'#254377'),(205,'#6069a2'),(278,'#ca849e'),
          (326,'#ffc089'),(350,'#ffda9c'),(351,'#657eab'),(373,'#396391'),
          (463,'#194575'),(541,'#102951'),(640,'#091834')],960)
glow(318,275,120,'#ffb091',115)
for _ in range(235):
    x=rng.uniform(0,960)
    y=rng.uniform(0,245)
    disc(x,y,rng.uniform(.28,.97),rng.choice(['#b6d1f1','#fdf0d4','#8698c2']))
for a,b,c in [(214,147,5),(440,52,4),(574,166,6),(815,83,4),(674,71,3),(56,199,4),(387,135,3),(910,192,5)]:
    shine(a,b,c,'#ffeec2')
for x,y in [(520,114),(130,188),(760,63)]:
    poly('#a5bbd8',(x-42,y+18),(x,y),(x-1,y+2))
    disc(x-42,y+18,1.5,'#fff9d7')
glow(320,231,74,'#ffba83',175)
disc(320,231,53,'#ffdaa2')
disc(320,229,50,'#fff1bf')
for x,y,r in [(0,249,180),(467,274,113),(815,226,82),(397,302,92),(245,264,99),(551,201,72),(77,219,62)]:
    col='#8a72a2' if y<252 else '#e69899'
    for j in range(5):
        d=rng.random()*10
        disc(x+rng.uniform(-.7,.7)*r,y+d,r*rng.uniform(.34,.92),col,1+rng.random()*2)
    line('#ffd3a4',.8,(x-r*.67,y+11),(x+r*.84,y+11))
for i,(x,y) in enumerate([(414,235),(434,225),(457,241),(483,227),(469,217)]):
    w=8-i
    line('#343662',1.5,(x-w,y-2),(x-3,y-1),(x,y+2),(x+2,y-1),(x+w,y-4))

def ridge(y,amp,col,phase,gaps):
    contour=[]
    for x in range(-8,978,7):
        band=.43+.29*sin(x*.018+phase)+.13*sin(x*.059)+.09*sin(x*.11)
        g=1-.9*exp(-((x-gaps)/112)**2)
        contour.append((x,y-amp*g*band-rng.random()*4))
    poly(col,*contour,(980,y+4),(-8,y+4))
ridge(347,93,'#a06a90',.5,278)
ridge(350,69,'#675f93',1.65,351)
ridge(351,47,'#494f82',.46,320)
for x in range(500,636,11):
    pine(x,348,rng.randint(8,22),'#494f82')
for _ in range(520):
    y=rng.uniform(353,606)
    x=rng.uniform(-8,965)
    c=rng.choice(['#6083ac','#8096b7','#446b95']) if y<394 else rng.choice(['#1d4675','#254e80','#174170'])
    if y>513:c='#15305a'
    line(c,rng.uniform(.4,1.4),(x,y),(x+rng.uniform(5,51),y))
for i in range(116):
    y=352+rng.random()**1.6*147
    w=65+.67*(y-352)
    x=rng.gauss(321,w*.42)
    c=rng.choice(['#fbb988','#f6a792','#ffd699','#ffe3aa']) if y<395 else rng.choice(['#ca8392','#ab7499','#f9b686'])
    line(c,rng.uniform(.7,2.7),(x,y),(x+rng.uniform(3,35),y))
for x,y in [(174,372),(153,390),(411,384),(357,424),(253,448),(534,408),(109,468)]:
    shine(x,y,5,'#ffe9ab')
# Islands, faceted cliff faces, distant windows.
poly('#1b345d',(0,251),(32,261),(113,324),(164,335),(191,356),(0,361))
for i in range(38):
    x=rng.uniform(-25,155)
    pine(x,281+x*.42,rng.randint(21,70)*(1-x/214),'#1b345d')
for x in [56,65,117,129,139]:
    box(x,342,3,2,0,'#ffcc7f')

poly('#172849',(495,412),(561,387),(590,338),(614,311),(672,289),(810,292),
     (851,317),(954,233),(970,235),(970,417))
poly('#354471',(506,407),(552,383),(592,332),(615,309),(673,286),(821,290),(758,313),(692,320),(662,371),(628,392))
poly('#5e587e',(578,376),(592,329),(616,309),(673,286),(717,286),(660,315),(627,337))
poly('#293863',(607,385),(629,333),(655,317),(705,307),(643,371))
poly('#16294b',(673,401),(714,321),(780,302),(766,355),(854,401))
poly('#263761',(700,397),(729,319),(777,303),(749,355))
poly('#101f40',(555,409),(639,383),(752,359),(854,309),(965,375),(970,423))
for i in range(24):
    x=rng.uniform(720,1000)
    pine(x,295+(960-x)*.34,rng.uniform(55,160),'#16274d')
for x,y,h in [(623,307,48),(638,299,74),(658,299,56),(775,303,62),(794,306,103),(822,315,87)]:
    pine(x,y,h,'#202d50')
for x,y,r in [(567,403,45),(493,417,24),(690,417,29),(822,414,62),(855,439,28),(90,477,44)]:
    poly('#0b2346',(x-r,y),(x-r*.4,y-r*.39),(x+r*.36,y-r*.51),(x+r,y))
    line('#6780a0',1,(x-r-8,y+2),(x+r+12,y+2))

# Striped lighthouse and glazed lantern.
poly('#273055',(669,290),(687,146),(720,146),(739,290))
poly('#eec397',(674,287),(690,149),(717,149),(734,287))
poly('#fff0c6',(674,287),(690,149),(704,149),(697,287))
poly('#a18da0',(718,285),(710,150),(717,150),(734,285))
for y in [166,214,262]:
    a=689-(y-149)*.119
    b=717+(y-149)*.122
    poly('#bc4e57',(a,y),(b,y),(b+2.7,y+22),(a-2.7,y+22))
    poly('#ef755a',(a,y),(700,y),(699,y+22),(a-2.7,y+22))
    poly('#794262',(b-8,y),(b,y),(b+2.7,y+22),(b-7,y+22))
for y in [193,241]:
    box(696,y,8,15,3,'#384365')
    box(697,y+1,4,12,2,'#ffe296')
box(693,265,15,23,5,'#263052')
box(673,284,65,7,2,'#1e2b4f')
box(675,144,56,7,2,'#263153')
box(687,109,32,32,2,'#283557')
box(691,111,24,26,1,'#ffc870')
for x in [697,709]:line('#9d6042',1,(x,112),(x,135))
poly('#293052',(678,111),(701,93),(705,93),(728,111))
poly('#f17a58',(681,108),(703,93),(699,108))
line('#1a294c',2,(703,95),(703,76))
disc(703,86,3,'#f2b67d')
poly('#e76b55',(702,77),(685,80),(702,84))
line('#273153',2,(675,144),(675,132),(731,132),(731,144))
for x in range(675,733,7):line('#273153',1.3,(x,132),(x,145))
beam = Image.new('RGBA',im.size)
ImageDraw.Draw(beam).polygon(points([(697,119),(251,83),(180,161),(697,130)]), fill=(255,211,108,39))
im.alpha_composite(beam.filter(ImageFilter.GaussianBlur(4*S)))
glow(702,123,26,'#ffb054',197)
disc(702,123,7,'#fffbd0')
shine(702,123,16,'#fffac7')
# Keeper's cabin.
box(727,266,49,30,1,'#ba776d')
poly('#fcd198',(726,268),(738,253),(749,267),(749,297),(726,296))
poly('#2b284c',(720,269),(738,249),(779,249),(789,269),(751,269),(738,255),(725,269))
poly('#ac454c',(742,251),(777,251),(786,265),(753,265))
box(768,241,6,14,0,'#28365c')
for x in [730,753,765]:box(x,274,6,9,1,'#ffef99')
for x in range(598,704,12):
    y=307-(x-598)*.19
    line('#273656',2,(x,y-9),(x,y+5))
    line('#273656',1.5,(x,y-8),(x+12,y-10))
for i in range(15):
    x=rng.uniform(588,728)
    disc(x,313-(x-588)*.17,rng.randrange(5,20),'#182c4f',rng.randrange(2,8))
# Bottom foreground.
for x,y,r in [(6,550,126),(84,597,104),(177,623,91),(938,513,139),(836,593,121),(732,640,58)]:
    poly('#071a35',(x-r,y+45),(x-r*.57,y-21),(x+r*.15,y-42),(x+r,y+23),(x+r,650),(x-r,650))
for x,y,h in [(-6,556,215),(31,582,169),(82,584,93),(103,612,128),(168,633,76),(943,530,210),(895,561,152),(853,617,178),(801,617,87)]:
    pine(x,y,h,'#081931')
for i in range(45):
    x=rng.choice([rng.uniform(-10,220),rng.uniform(751,967)])
    disc(x,rng.uniform(486,640),rng.uniform(.5,1.85),rng.choice(['#ffa65c','#ffe396','#57adbd']))
save('harbor',1.5)

# Large readable silhouettes at small scale, all labels are live cc.Label text.
start(144,118)
poly('#182142',(11,89),(137,89),(112,109),(31,108))
poly('#ab5755',(15,91),(126,92),(115,99),(26,99))
line('#ffd69b',3,(10,88),(137,88))
line('#402744',3,(76,95),(76,6))
poly('#ef6f57',(77,6),(103,10),(77,16))
poly('#f39e6b',(72,15),(71,82),(13,82),(42,57))
poly('#fff2ca',(71,16),(58,48),(56,81),(15,81),(41,57))
poly('#ffc976',(80,24),(129,80),(80,80))
poly('#fff5c7',(80,25),(116,79),(92,79))
for x in [46,64,81,98]:disc(x,93,1.8,'#ffde90')
save('boat',2)

start(72,72)
poly('#bd5428',(36,3),(44,26),(68,36),(44,46),(36,70),(26,46),(3,36),(26,25))
poly('#ffb744',(36,1),(45,25),(69,34),(45,44),(36,68),(26,44),(2,34),(26,25))
poly('#fff4b1',(36,1),(36,34),(2,34),(26,25))
poly('#ffe788',(36,34),(69,34),(45,44),(36,68))
shine(36,34,16,'#fffbd0')
save('star',2)

for name,w,h,r,col,hi,base,rim in [
    ('sun',238,66,22,'#ffc04c','#ffe99b','#b05230','#ffde91'),
    ('sea',182,66,22,'#19365b','#315079','#071a35','#7194aa'),
    ('balance',134,46,23,'#10254b','#19365f','#0d2043','#506893'),
    ('paper',448,328,30,'#fff2d4','#fff9e4','#ab7061','#f0b973')]:
    start(w,h)
    box(0,4,w-1,h-5,r,base)
    box(0,0,w-1,h-6,r,hi,rim,1.4)
    box(2,4,w-5,h-12,r-2,col)
    if name=='paper':
        box(12,12,w-25,h-30,r-10,None,'#d6ad76',1)
        for xx in [61,w-61]:
            shine(xx,63,6,'#de9953')
        line('#e6c597',1,(57,98),(w-57,98))
    save(name,2)
start(8,8)
box(0,0,8,8,0,'#0d1841')
save('shade')
