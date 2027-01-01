// Campaign landscapes over a shared forest floor. Stones and vegetation respect the actual build pads and road.
const seasons=[
 ['#72bc53','#a7d85e','#417f50','#183f39','#367f43','#72bc42','#b9e957','#ffdc4e','#2b6742'],
 ['#b4bc42','#edd264','#af7d38','#653839','#bc5430','#f68c28','#ffd854','#ffefe4','#975a36'],
 ['#336183','#459596','#253855','#1e234c','#3c4489','#477bc2','#65e6d4','#f998fa','#344270'],
 ['#45b988','#b0e981','#2c8567','#173e41','#1a7358','#40c27d','#b5ef74','#fff19c','#278372'],
 ['#f2b256','#ffe199','#d18a44','#703342','#b8442a','#e57337','#ffbb50','#ffeec2','#c57044'],
 ['#9eceef','#e2ffff','#87bed7','#293e77','#3a70a9','#88d5ed','#efffff','#b3f9fc','#5195c7'],
 ['#cf92ad','#ffdab0','#995988','#5c2852','#b24a73','#f4829d','#ffd2dc','#fff4cf','#ae6479'],
 ['#573899','#6a65bc','#372874','#201849','#362776','#7a50c4','#60ddd8','#fff580','#45337d']
]
function bush(x,y,s,t){
    at(x,y,s,()=>{
        oval(0,7,36,14,'#192e324d')
        for(const j of [-1,1,0]){
            const a=j*16,b=j?0:-11,r=j?16:21
            dot(a,b+3,r+1,t[4],t[3],3)
            oval(a-2,b-4,r*.86,r*.73,t[5])
            oval(a-5,b-r*.57,7,3.6,t[6],null,0,-.43)
        }
        for(let i=0;i<4;i++)dot(rnd(-18,22),rnd(-12,6),rnd(2,4),t[7])
    })
}
function tree(x,y,s,t){
    at(x,y,s,()=>{
        oval(4,24,77,47,'#122e392e')
        oval(0,18,60,40,'#1129343d')
        path('M-16 -25L-20 21L-34 41L-7 32L8 43L33 40L18 22L15 -28Z','#93543a','#472d29',4)
        path('M-13 0L-14 20L-22 31L-3 27L-4 9','#ce8543')
        for(let i=0;i<9;i++){
            const a=i*2*pi/9
            oval(Math.sin(a)*42,-32+Math.cos(a)*35,30,28,t[4],t[3],4)
        }
        oval(0,-34,61,53,t[4])
        for(let k=0;k<2;k++){
            for(let i=0;i<9-k*3;i++){
                const a=2*pi*i/(9-k*3)+k*.21,b=rnd(19,28)
                const dx=Math.sin(a)*(44-k*15),dy=-47+Math.cos(a)*(31-k*8)-k*18
                oval(dx,dy+5,b,b*.87,t[3]+'66')
                oval(dx,dy,b,b*.92,grad(dy-b,b*2,t[6],t[5],t[4]))
                path('M'+(dx-b*.8)+' '+(dy-3)+' q4 -16 19 -15',null,t[6],3)
                oval(dx+2,dy+3,5,2.5,t[4],null,0,.6)
            }
        }
        oval(-7,-75,30,21,t[5])
        for(let i=0;i<15;i++)oval(rnd(-38,32),rnd(-92,-68),rnd(4,10),3.5,t[6],null,0,rnd(-1,1))
        for(let i=0;i<7;i++){const a=rnd(-51,50),b=rnd(-51,-21);dot(a,b,4,t[3]+'77');dot(a-1,b-2,3,t[7])}
    })
}
function rock(x,y,s){
    at(x,y,s,()=>{
        oval(0,6,18,6,'#23442a47')
        poly([[-14,5],[-11,-6],[-4,-11],[8,-10],[15,3],[7,7],[-7,8]],'#849493','#505e56',2)
        poly([[-11,-4],[-4,-10],[7,-9],[3,-2],[-9,0]],'#d6d5ae')
        poly([[4,-1],[8,-7],[14,3],[6,5]],'#60726e')
    })
}
function petals(x,y,s,c){
    at(x,y,s,()=>{
        for(let n=0;n<5;n++){const a=n*pi*.4;dot(Math.cos(a)*4,Math.sin(a)*4,3.8,c)}
        dot(0,0,3.7,'#e29716');dot(-1,-1,2.8,'#ffda33')
    })
}
function fungi(x,y,s,night){
    at(x,y,s,()=>{
        oval(0,2,13,4,'#27393755')
        box(-5,-16,11,17,4,'#ffe4ae','#664430',2)
        path('M-14 -12 C-12 -32 11 -34 14 -14 Q13 -8 -14 -12Z',night?'#e495fe':'#f5613a','#67312b',2)
        dot(-4,-21,3,milk);dot(6,-16,2,milk)
    })
}
function pond(x,y,c){
    at(x,y,1,()=>{
        const d='M-121 -15C-74 -77 16 -63 58 -45C123 -14 94 20 57 38C22 60 -6 123 -120 81Z'
        path(d,c?'#4fa2d0':'#48cace','#417452',19)
        path(d,grad(-52,118,'#226c8e','#38bcd0','#7ee9cf'),'#ebda8a',10)
        path(d,null,'#246d77',3)
        for(let i=0;i<19;i++){const x=rnd(-100,53),y=rnd(-29,32);line(x,y,x+rnd(8,24),y,'#b5ffefaa',2.2)}
        for(const [a,b,s] of [[14,-21,1],[31,2,.6],[-41,40,.85],[-48,-6,.8]]){
            oval(a,b+3,s*21,s*12,'#1f7c68')
            oval(a,b,s*21,s*12,'#89ce55','#346a49',1.6)
            petals(a,b-4,s*1.25,'#ffaaca')
        }
        rock(51,38,1.1);rock(69,27,.75)
    })
}
function gate(x,y,t){
    at(x,y,1,()=>{
        oval(0,0,92,23,'#47332669')
        path('M-84 2 Q-85 -89 0 -100 Q87 -90 84 3 Q50 16 36 5 Q0 -4 -42 7Z',grad(-95,110,'#687b66','#453946'),ink,5)
        path('M-48 4 Q-45 -61 0 -63 Q44 -62 47 4Z',grad(-70,77,'#100e24','#352538','#985940'))
        for(let i=-3;i<=3;i++){
            const r=i*.48
            at(Math.sin(r)*65,-Math.cos(r)*75,1,()=>{
                path('M-16 17L-21 -9L-13 -17L17 -18L20 -7L14 17Z','#849085','#463d3d',3)
                path('M-19 -8L-12 -15L15 -16L14 -8L-6 -5L-12 8Z','#b8bb91')
                path('M-12 11L12 7L18 -4L13 16L-15 16Z','#616960')
            },r)
        }
        bush(-60,-69,.83,t);bush(46,-78,1.05,t);bush(6,-90,.8,t)
        for(const a of [-1,1]){
            const x=a*63
            line(x,-7,x,-86,bark,6)
            poly([[x,-82],[x+a*41,-69],[x+a*21,-63],[x+a*37,-51],[x,-56]],'#ee5442','#682928',2.5)
            dot(x,-88,5,'#f5c45b',bark,2)
            rock(x,5,1.4);rock(x+17*a,11,.85)
        }
        for(const dx of [-24,18]){
            oval(dx-6,-24,5,2.9,'#ffb231',null,0,.37);oval(dx+5,-24,5,2.9,'#ffb231',null,0,-.37)
        }
    })
}
function home(x,y){
    at(x,y,1,()=>{
        oval(0,4,102,33,'#343c3755');oval(0,-2,85,30,'#4026326b')
        path('M-78 4Q-62 -36 -70 -54L62 -53L78 0Q6 45 -78 4Z','#84532c',bark,5)
        for(let k=-2;k<=2;k++)line(k*27,-27,k*30,3,'#552e22',3)
        for(let i=0;i<4;i++){
            const w=74-i*i*4.5,y=-24-i*24
            box(-w,y-28,2*w,46,22,grad(y-24,42,'#fff082','#ffb613','#e4730d'),'#6d3416',4)
            line(-w+18,y-19,-w+35,y-19,'#fff7aa',5)
        }
        path('M-69 -66Q-35 -44 0 -69Q36 -45 69 -66',null,'#fdf78a',5)
        for(let i=-2;i<=2;i++)dot(i*24,i%2===0?-61:-54,4,'#fff99d','#e6961a',1.8)
        path('M-27 8V-15Q-27 -54 0 -54T27 -15V8Z','#6d361c','#673518',4)
        path('M-19 7V-14Q-19 -42 0 -42T19 -14V8Z',grad(-47,53,'#4f2030','#d16724','#ffe467'),'#ffc743',3)
        for(const i of [-1,1]){
            dot(i*48,-15,14,'#67422c',bark,3);dot(i*48,-15,11,'#fff099')
            line(i*48,-26,i*48,-4,'#b96c1a',3);line(i*48-11,-15,i*48+11,-15,'#b96c1a',3)
        }
        line(0,-115,0,-174,bark,6)
        path('M1 -174 Q33 -187 57 -165L43 -154L50 -143Q26 -157 1 -145Z','#ff6350','#812b29',3)
        star(20,-161,10,milk,null,0,5)
        leaf(-8,-114,1.24,-1.08,'#85ba2b','#d3ed55')
        leaf(1,-114,1,.98,'#70b134','#c5ea4b')
        for(const j of [-1,1])for(let k=0;k<3;k++)leaf(j*(60+k*10),10,.8,j*(1-k*.55),'#62ae42','#adcf35')
        for(const j of [-1,1])petals(65*j,0,1.5,'#fffbea')
        for(let i=0;i<3;i++)box(-29+i*3,4+i*9,58-i*6,10,4,'#e5983e',bark,2)
    })
}
// 章节植被与地标。大地标留在可通行范围外，路面色带与章节一致。
function landmark(x,y,s,biome,t){
    at(x,y,s,()=>{
        oval(0,3,27,9,'#15344352')
        if(biome===3){
            for(const k of [-1,1,0]){
                at(k*10,1,.98,()=>{
                    for(let j=0;j<3;j++){
                        box(-5,-22*(j+1),10,24,4,'#77c759','#205941',2)
                        line(-2,-22*j-3,-2,-22*j-18,'#d8fb7a',2)
                    }
                    leaf(2,-32,1.08,k<0?-1.2:1.29,t[4],t[6],t[3])
                    leaf(0,-57,.92,k===1?1.05:-.68,t[5],t[6],t[3])
                },k*.23)
            }
        }else if(biome===4){
            path('M-10 0 V-13 H-17 Q-30 -13 -30 -29 V-37 A6 6 0 0 1 -18 -37 V-28 Q-18 -24 -10 -24 V-49 A10 10 0 0 1 10 -49 V-37 Q18 -37 18 -42 V-47 A6 6 0 0 1 30 -47 V-39 Q30 -25 10 -25 V0Z','#429e75','#414537',3)
            line(-3,-49,-3,-9,'#a4da68',4);petals(4,-58,1.4,'#ff5670')
        }else if(biome===5||biome===7){
            for(const k of [-1,1,0])at(k*8,0,k?.68:1,()=>{
                poly([[-13,-42],[0,-64],[13,-42],[9,0],[-10,0]],t[5],t[3],3)
                poly([[-13,-42],[0,-64],[3,-37],[-5,-4]],t[6])
                poly([[3,-37],[13,-42],[9,-2]],t[4])
                star(0,-48,10,milk,null,0,4)
            },k*.39)
        }else if(biome===6){
            line(0,0,0,-64,'#8a4c4f',6)
            line(-24,-62,24,-62,'#682f42',6)
            oval(-14,-37,15,20,'#f34e62','#713247',3)
            oval(-17,-38,7,17,'#ffba66')
            for(const j of [-1,1])box(-21,-39+18*j,15,6,2,'#713247')
            line(-14,-15,-14,-7,'#ef4e58',4)
            petals(13,-62,1.35,'#ffbbd9')
        }else{
            line(0,0,0,-37,t[4],5)
            leaf(0,-15,.8,-1.3,t[5],t[6],t[3])
            petals(0,-43,2.75,'#ffef61')
            dot(0,-43,7,'#954e29')
        }
    })
}
function drawMap(spec,level){
    const index=spec.biome
    seed=28168+level*11317
    const t=seasons[index],{at:locate,curve,length}=data.road(spec.paths)
    const start=spec.paths[0],end=spec.paths.at(-1)
    const mark=[]
    for(let d=0;d<=length;d+=10)mark.push(locate(d))
    const near=(x,y,a,b)=>a.some(([u,v])=>(x-u)**2+(y-v)**2<b*b)
    const clear=(x,y,r)=>!near(x,y,mark,r+51)&&!near(x,y,spec.pads,r+49)&&!near(x,y,[start,end],r+80)
    box(0,0,750,1334,0,grad(80,1070,t[8],t[1],t[0],t[8]))
    for(let i=0;i<320;i++)glow(rnd(0,750),rnd(80,1140),rnd(45,128),pick([t[6],t[8],t[1]])+'73')
    for(let i=0;i<3900;i++){
        const x=rnd(0,750),y=rnd(80,1120),r=rnd(.7,5)
        oval(x,y,r*1.4,r*.78,pick([t[3]+'18',t[6]+'65','#ffee7736']),null,0,rnd(-1,1))
    }
    if(!level)pond(24,961,false)
    if(index===1)at(734,966,-1,()=>pond(0,0,false),0,1)
    if(index===2)pond(11,330,true)
    const trail='M'+curve.map(q=>q.join(' ')).join('L')
    const trailFill=['#f4c77a','#f4c77a','#f4c77a','#ffdd91','#ffda89','#e1f6fb','#ffe5ab','#dcafd1'][index]
    const trailBorder=['#90602f','#90602f','#90602f','#796048','#97472c','#3f7faf','#994855','#594283'][index]
    for(const [w,c] of [[121,t[8]+'55'],[111,trailBorder],[104,index>=3?t[4]:'#b88041'],[95,index===5?'#fff':'#ffe79b'],[84,trailFill]])path(trail,null,c,w)
    for(let i=0;i<1950;i++){
        const [x,y]=locate(rnd(0,length)),a=rnd(0,pi*2),b=rnd(0,41)
        oval(x+b*Math.cos(a),y+b*Math.sin(a),rnd(1,8),rnd(.5,3.3),pick(['#fff8c445','#b97b4036','#ffe5a152']),null,0,rnd(-.8,.8))
    }
    for(let d=8;d<length-18;d+=rnd(8,18)){
        const [x,y]=locate(d),[a,b]=locate(d+2),ang=Math.atan2(b-y,a-x)
        for(const sign of [-1,1]){
            const w=rnd(46,58)*sign,u=x-Math.sin(ang)*w,v=y+Math.cos(ang)*w
            if(rnd()<.63)oval(u,v,rnd(2,8),rnd(1.5,4.7),pick(['#ffda8c','#d89b54','#e3ab63']),null,0,ang)
            else {
                oval(u,v+3,7,4,t[8]+'93');oval(u,v,6,4,t[0])
                line(u-2,v,u-5,v-6,t[5],2);line(u+1,v,u+4,v-8,t[5],3)
            }
        }
    }
    for(let i=0;i<470;i++){
        const x=rnd(0,750),y=rnd(119,1040)
        if(!clear(x,y,3))continue
        for(let n=-1;n<2;n++)line(x+n*3,y,x+n*6,y-rnd(4,12),pick([t[8]+'7e',t[6],t[5]+'ad']),rnd(1.5,3.2))
        if(rnd()<.46)petals(x,y-6,rnd(.35,.88),pick([t[7],'#fff9b1','#f9f6d5','#f99e82']))
    }
    for(let i=0;i<170;i++){
        const x=rnd(0,750),y=rnd(115,1090)
        if(clear(x,y,21)&&!(y>866&&x<144&&index===0)){
            if(rnd()<.45)rock(x,y,rnd(.38,1.17))
            else if(rnd()<.36)fungi(x,y,rnd(.5,1.24),index===2)
            else bush(x,y,rnd(.38,.99),t)
        }
    }
    for(let x=-20;x<835;x+=83)tree(x,132,rnd(.81,1.24),t)
    for(let y=132;y<1160;y+=rnd(43,77)){
        for(const j of [-1,1]){
            const x=(j===1?750:0)+j*rnd(-14,27)
            if(clear(x,y-28,47))tree(x,y,rnd(.76,1.18),t)
            else if(clear(x,y,12))bush(x,y,rnd(.8,1.35),t)
        }
    }
    for(let x=0;x<815;x+=52)if(clear(x,1063,45))tree(x,1116,rnd(.66,1.1),t)
    for(let x=0;x<781;x+=42)bush(x,rnd(1050,1077),rnd(.65,1.34),t)
    if(index===2||index===7)box(0,0,750,1100,0,'#31286d44')
    if(level>=3){
        for(let i=0;i<20;i++){
            const x=i%2?721:29,y=205+i*40
            if(clear(x,y-25,12))landmark(x,y,rnd(.54,.92),index,t)
        }
        for(let i=0;i<8;i++)landmark(32+i*99,rnd(1043,1063),rnd(.68,1.06),index,t)
        for(let i=0;i<32;i++){
            const x=rnd(60,690),y=rnd(215,952)
            if(clear(x,y-24,41))landmark(x,y,.85,index,t)
        }
        at(start[0],start[1],.84,()=>gate(0,0,t))
    }else gate(...start,t)
    if(index===2||index===7)glow(end[0],end[1]-35,195,'#ffc03286')
    home(...end)
    for(let d=72;d<length-150;d+=153){
        const [x,y]=locate(d),[a,b]=locate(d+4)
        at(x,y,1,()=>path('M-11 -13 L5 0L-11 13',null,'#ffe9aeae',7),Math.atan2(b-y,a-x))
    }
    for(const j of [-1,1]){
        const x=j<0?0:750
        for(let i=0;i<17;i++){const y=144+i*55
            if(clear(x,y,18))leaf(x,y,rnd(1.1,2),-j*rnd(.4,1.55),t[5],t[6],t[3])
        }
    }
}
data.maps.forEach((map,i)=>sheet('field'+i,750,1334,()=>drawMap(map,i),i<3?1.48:1))
