"""Title scene for Iron Outpost. Draw on a 480x270 pixel grid, then scale once."""
from pathlib import Path
from random import Random
from math import sin, cos, pi
from PIL import Image, ImageDraw, ImageFont, ImageFilter

out = Path(__file__).resolve().parents[1] / 'assets'
rng = Random(251)
r = rng.randint
im = Image.new('RGB', (480, 270))
d = ImageDraw.Draw(im)
ink, dark, blue, edge = '#100f24', '#22223e', '#424460', '#777492'
gold, orange, red, shade, hot = '#ffc348', '#e87926', '#a13b24', '#542036', '#fff2a3'

def box(x, y, w, h, c):
    d.rectangle((x,y,x+w-1,y+h-1), fill=c)

def poly(c, *pts):
    d.polygon(pts, fill=c)

def line(c, *pts, w=1):
    d.line(pts, c, w)

def oval(c,x,y,rx,ry):
    d.ellipse((x-rx,y-ry,x+rx,y+ry), c)

# Sunset, drifting ribbons of cloud, and layers of sandstone.
colors = ['#282253','#54316a','#973e66','#c64456','#ec5847','#ff843c','#ffb241','#ffdc73']
for y in range(157):
    i = min(6, y//22)
    a,b = [bytes.fromhex(c[1:]) for c in colors[i:i+2]]
    box(0,y,480,1,tuple(int(x+(z-x)*(y%22//3*3/22)) for x,z in zip(a,b)))
for i in range(110):
    x,y = r(0,479),r(0,84)
    box(x,y,1,1,rng.choice(['#cf7a87','#fcb486','#ac5980']))
for y in range(18,150):
    half = int((66**2-(y-84)**2)**.5)
    if y not in [96,103,104,114,115,116,123,124,125,126,133,134,135,136,137]:
        box(366-half,y,2*half+1,1,'#fff9bf' if y<97 else '#ffdd79')
for x,y,w,h,c,l in [(28,20,118,22,'#342553','#865183'),(144,33,65,11,'#59316a','#b35879'),
    (190,15,90,7,'#553369','#92507d'),(290,58,52,7,'#ca4858','#ffac61'),
    (465,38,84,22,'#80365d','#e67466'),(428,52,60,9,'#af3c59','#ff8b57'),
    (240,89,92,13,'#bf4956','#ffad52'),(181,103,85,9,'#e4614d','#ffb153'),
    (351,78,66,3,'#f68045','#ffcd70'),(45,83,130,18,'#b1475e','#ff9253')]:
    for j in range(8):
        dx,ht=r(-w//2,w//2),r(1,h)
        for k in range(ht):
            a=int((ht-k)**.5*(w//5)/(ht**.5))
            box(x+dx-a*2,y-k,a*4+1,1,c)
    box(x-w,y,w*2,1,l)
    for j in range(6): box(x+r(-w,w),y+r(1,4),r(3,w//2),1,l)
for y,c,light in [(134,'#c34b4b','#ff9750'),(151,'#963553','#de5b4c'),(178,'#57254b','#af4246'),(209,'#2c1d3a','#632746')]:
    box(0,y,480,270-y,c)
    x=-10
    while x<480:
        w,h = r(8,46),r(4,38)
        if x<180: h+=r(15,56)
        poly(c,x-18,y,x-2,y-h//2,x,y-h,x+w//2,y-h,x+w//2+2,y-h//3,x+w,y)
        line(light,x+w//2-2,y-h,x+w//2,y-h,x+w//2+2,y-h//3,x+w,y)
        for j in range(12): box(x+r(0,w//2),y-r(1,h),1,r(1,5),c)
        x+=w+r(1,26)
for x,y,s in [(231,165,2),(257,146,1),(473,114,2),(283,168,1)]:
    for i in (-1,1): line('#482044',x,y-24*s,x+i*5*s,y)
    for j in range(4):
        yy=y-6*s*j
        line('#482044',x-(5-j)*s,yy,x+(5-j)*s,yy)
        line('#482044',x-(5-j)*s,yy,x+(4-j)*s,yy-s*6)
    box(x,y-s*31,1,s*27,'#482044')
    box(x-1,y-s*31,2,2,'#ffe19d')
for i in range(10):
    x,y=r(198,286),r(38,103)
    line('#6c3654',x-3,y-1,x,y+1,x+3,y-1)

# Foreground ridge.
poly(ink,0,187,126,211,225,214,280,198,396,178,479,158,479,270,0,270)
for j in range(300):
    x=r(0,480)
    y=int(226-max(0,x-184)*.196)+r(-6,81)
    w,h=r(3,32),r(1,12)
    c=rng.choice([dark,'#382037','#4b243c',ink])
    poly(c,x-w,y+h,x-w//2,y,x,y-2,x+w//2,y+h)
    line(rng.choice(['#b74830','#72263a','#7d2e2b',dark]),x-w,y+h,x-w//2,y,x,y-2)
for i in range(40):
    x,y=r(238,475),r(204,252)
    box(x,y,r(1,5),1,rng.choice([orange,red,shade]))
# A steel hull seen from below. The two tracks recede towards the right.
def wheel(x,y,k):
    for i,c in enumerate([ink,blue,'#84646a',dark,ink,blue,dark,edge]):
        rad=max(1,k-i*2)
        oval(c,x,y,rad,int(rad*1.12))
    for i in range(6):
        a=i*pi/3
        box(x+int(cos(a)*k*.6),y+int(sin(a)*k*.66),2,2,edge)

def track(x,y,w,h):
    poly(ink,x,y,x+w,y-18,x+w-9,y+h-24,x+w-25,y+h-14,x+22,y+h,x,y+h-21)
    for i in range(0,w-5,8):
        yy = y+h-int(i/w*14)
        if 22<=i<=w-20:
            box(x+i,yy-4,7,3,blue)
            box(x+i,yy-4,5,1,edge)
    for i in range((w-18)//24):
        wheel(x+19+i*24,y+h-22-int((i*24)/w*14),15 if i<2 else 13)
    poly(dark,x-29,y-6,x+6,y,x+22,y+h-8,x-8,y+h-13,x-30,y+21)
    for i in range(7):
        u,v=x-29+i*i//2,y-3+i*7
        poly(ink,u,v,u+33,v+6,u+35,v+10,u+1,v+4)
        line(blue,u+1,v,u+32,v+6,u+34,v+8,u+1,v+2)
        box(u+1,v,4,2,orange if i<4 else red)

track(281,166,122,54)
poly(ink,252,151,334,124,451,136,415,189,310,213,260,189)
track(352,166,119,57)
# Upper hull, glacis and side armor.
poly(ink,230,161,253,132,374,115,472,129,478,144,466,169,347,193,235,174)
poly(red,237,162,350,175,347,187,244,172)
poly(orange,237,159,257,136,357,145,342,173)
poly(gold,237,159,257,136,273,136,254,162)
poly(gold,248,157,268,138,340,145,332,162)
poly(hot,237,158,258,135,266,135,244,158)
poly(ink,263,146,317,151,312,159,257,154)
for x in range(265,314,6):
    line(blue,x,148+(x-265)//10,x-3,153+(x-265)//10,w=2)
poly('#ffcc54',251,134,364,119,471,130,352,151)
poly(ink,270,135,348,124,442,132,354,147)
poly(orange,350,150,468,131,475,142,347,166)
for i in range(5):
    x=350+24*i
    y=151-4*i
    poly(ink,x,y,x+23,y-4,x+21,y+17,x+16,y+23,x-7,y+27)
    poly(red,x+1,y+2,x+20,y-2,x+18,y+15,x+14,y+20,x-4,y+24)
    poly(orange,x+1,y+2,x+20,y-2,x+19,y+5,x-1,y+10)
    line(gold,x+1,y+1,x+20,y-2)
    for k in [2,15]: box(x+k,y+4,2,2,shade)
# Angular track covers, bumper and headlights.
for x,y,k in [(229,150,38),(310,162,47)]:
    poly(ink,x,y+12,x+9,y-5,x+k,y-2,x+k+4,y+12,x+k-4,y+23,x,y+17)
    poly(gold,x+3,y+11,x+11,y-3,x+k-2,y-1,x+k-7,y+12)
    poly(hot,x+4,y+8,x+11,y-3,x+k-2,y-1,x+k-4,y+1,x+13,y)
    poly(red,x+4,y+12,x+k-6,y+14,x+k-6,y+17,x+4,y+15)
    box(x+13,y+1,14,9,ink)
    box(x+15,y+3,10,5,'#4ce5da')
    box(x+16,y+3,7,3,'#edffff')
    line(shade,x+k-7,y+1,x+k-12,y+9,w=2)
for i in range(2):
    x=277+24*i
    oval(ink,x,167+3*i,5,4)
    oval(blue,x,167+3*i,3,2)
# Aerial and wind pennant.
line(ink,408,106,428,25,w=2)
poly(ink,426,30,441,32,458,29,478,37,465,38,475,51,456,46,435,50,421,46)
poly('#067480',427,32,443,34,459,31,470,35,460,37,470,47,455,44,436,48,424,44)
poly('#40ead3',427,32,443,34,459,31,470,35,458,34,439,40,425,38)
line('#ecffdf',434,34,438,39,431,43,w=2)
line('#ecffdf',439,34,443,39,436,43,w=2)
line(ink,400,114,405,45)
box(404,44,3,4,ink)
# Turret and periscope.
poly(ink,301,129,311,92,367,83,427,93,451,121,431,136,355,146,301,139)
poly(red,311,128,323,99,422,96,444,119,428,132,354,142)
poly(orange,349,113,420,97,437,117,350,131)
poly(gold,337,104,412,93,418,104,344,119)
poly(gold,302,129,315,94,351,104,359,137)
poly(orange,302,129,306,119,352,127,359,138)
poly('#ffe687',315,94,366,86,416,94,350,105)
line(hot,303,119,315,94,350,105,355,121,w=2)
poly(ink,360,98,368,89,391,92,392,100,378,104)
box(367,94,19,5,'#0b8596')
box(369,94,14,3,'#abffff')
for x in [372,382]:
    poly('#fff8ca',x,111,x+6,110,x+1,117,x+8,123,x+2,124,x-5,118)
poly(ink,409,110,435,106,444,121,418,127)
for k in range(4): line(blue,412+k*2,111+k*4,433+k*2,108+k*4,w=2)
poly(ink,330,93,335,81,368,77,391,82,392,91,365,94)
poly(orange,333,91,337,84,370,80,386,84,386,88,359,93)
line(hot,337,84,373,80,384,84,w=2)
box(348,73,15,9,ink)
box(350,74,11,3,blue)
box(351,74,6,2,'#7bfcf6')
# Barrel with muzzle brake and locking collars.
poly(ink,299,100,324,102,336,115,331,136,304,133,291,119)
poly(blue,302,102,320,106,327,115,320,129,303,126,296,117)
poly(ink,216,49,317,104,307,124,205,69)
poly(orange,217,53,314,105,306,120,208,68)
poly(gold,217,53,314,105,311,110,214,58)
poly(shade,210,64,309,115,306,120,208,68)
line(hot,216,53,312,104,w=2)
for j in [0,12,61,75,86]:
    x,y=218+j,49+round(j*.535)
    poly(ink,x,y,x+7,y+3,x-6,y+26,x-13,y+22)
    line(blue,x+1,y+3,x-9,y+21,w=3)
    line(edge,x+1,y+3,x-2,y+9,w=3)
poly(ink,209,39,241,55,224,84,193,67,192,56,200,43)
poly(blue,211,43,237,56,224,80,201,68)
poly(edge,211,43,237,56,233,61,207,49)
poly(gold,211,43,237,56,236,58,210,46)
poly(dark,218,63,230,70,224,80,211,73)
for i in [0,7]: line(ink,220+i,54+i//2,214+i,66+i//2,w=4)
poly(edge,198,47,209,40,216,47,214,58,205,70,196,67,193,58)
poly(ink,201,48,209,44,213,48,211,57,204,66,198,65,196,58)
line(orange,201,48,209,44,213,48)
# Dust, fragments and close foreground.
for i in range(140):
    x,y=r(217,477),r(185,264)
    if y<226 and 254<x<452: continue
    box(x,y,r(1,3),1,rng.choice([gold,red,orange,hot]))
for x in range(0,480,3):
    h=max(1,int(11+9*sin(x/24)+6*cos(x/14)+r(0,4)))
    box(x,270-h,4,h,ink)
for i in range(65):
    x,y=r(270,449),r(95,162)
    if im.getpixel((x,y)) in [(255,195,72),(232,121,38)]:
        box(x,y,r(1,3),1,rng.choice([red,hot]))

# Title lettering. Rasterized once at the same resolution as the illustration.
def logo():
    f=ImageFont.truetype('C:/Windows/Fonts/NotoSansSC-VF.ttf',40)
    f.set_variation_by_axes([900])
    mask=Image.new('L',(186,50))
    for i,ch in enumerate('铁甲防线'):
        ImageDraw.Draw(mask).text((6+43*i,-2),ch,font=f,fill=255,stroke_width=0)
    mask=mask.transform(mask.size,Image.Transform.AFFINE,(1,.12,-4,0,1,0))
    mask=mask.point(lambda v: 255 if v>=106 else 0)
    l,t,r,b=mask.getbbox()
    mask=mask.crop((l-3,t-3,r+3,b+3))
    x=102-mask.width//2
    y=47
    for j in range(8,-1,-1):
        im.paste(ink,(x,y+j,x+mask.width,y+j+mask.height),mask.filter(ImageFilter.MaxFilter(7)))
    for j in range(5,0,-1):
        im.paste('#922932',(x,y+j,x+mask.width,y+j+mask.height),mask)
    for v in range(mask.height):
        for u in range(mask.width):
            if mask.getpixel((u,v)):
                c='#fff8da' if v<18 else '#ffedaf' if v<22 else '#ffcc61' if v<32 else '#ff9f35'
                if not mask.getpixel((u,v+1)): c=orange if v>20 else '#e8a448'
                if not mask.getpixel((u,v-1)): c='#fffde3'
                im.putpixel((x+u,y+v),tuple(bytes.fromhex(c[1:])))
    # Pixel alphabet for the English imprint.
    letters={'I':'7222227','R':'6556555','O':'7555557','N':'5577755','U':'5555557',
             'T':'7222222','P':'6556444','S':'7447117',' ':'0000000'}
    for i,c in enumerate('IRON OUTPOST'):
        for j,row in enumerate(letters[c]):
            for k in range(3):
                if int(row)&(4>>k):
                    box(55+i*8+k*2,105+j+1,2,1,ink)
                    box(55+i*8+k*2,105+j,2,1,'#fff2c3')
    for x in [28,155]:
        box(x,107,21,2,gold)
        for k in range(3): line(orange,x+k*4,106,x+k*4-2,110)
# Backlight behind menu is subdued to keep silhouettes distinct.
for x in range(0,230):
    for y in range(265):
        k=max(0,min(1,(233-x)/55))*(.35 + .43*min(1,max(0,(y-76)/72)))
        col=im.getpixel((x,y))
        im.putpixel((x,y),tuple(round(a*(1-k)+b*k) for a,b in zip(col,(18,15,40))))
logo()
im.resize((1440,810),Image.Resampling.NEAREST).save(out/'outpost.png',optimize=True)
