// All actors pivot around the center of the sprite. Shadow and weapon effects are separate nodes.
sheet('hud',750,112,()=>{
    plank(-10,-12,770,115,18)
    line(0,100,750,100,'#eda54a',4)
    for(const [i,x] of [19,181,357].entries()){
        const w=[146,162,165][i]
        box(x,21,w,61,29,'#ffc461',bark,3)
        box(x,20,w,58,27,grad(20,56,'#2c201c','#65311d'),'#361b1c',3)
    }
    at(50,50,1,()=>{
        path('M0 24 C-5 19 -32 1 -24 -14 Q-12 -31 0 -15 Q13 -32 24 -14 C33 1 9 19 0 24Z',grad(-20,39,'#ff9d8d','#fd3938','#c91a3d'),'#371d25',4)
        oval(-14,-11,6,3,'#fff3d2',null,0,-.7)
    })
    coin(215,50,1.18)
    at(393,50,.87,()=>{
        for(const d of [-1,1])at(0,0,1,()=>{
            box(-5,7,10,28,3,'#d06e2e','#411c16',3)
            path('M-7 10L-8 -20L0 -35L8 -20L7 10Z','#d4f2fc',ink,3)
            path('M0 8L0 -29L7 -19L6 8Z','#72aec1')
            box(-15,7,30,7,3,'#ffca4a',ink,2)
        },d*.8)
    })
    for(const x of [3,539,740])stud(x,91)
})
sheet('small',88,84,()=>plank(3,3,82,74,21,['#e7a85d','#ac6032','#884126']))
sheet('pause',52,52,()=>{for(const x of [8,30])box(x,5,14,42,5,'#fff3be','#572e1f',3)})
sheet('banner',290,64,()=>{
    for(const i of [-1,1])at(145,29,i,()=>{
        path('M77 -20L142 -18L124 1L139 24L80 18Z','#a83a22','#662e1f',3)
    },0,1)
    box(24,4,242,52,15,grad(6,54,'#aa5027','#79391d'),bark,4)
    box(28,7,234,45,13,null,'#ffcc63',2.3)
    stud(41,28);stud(249,28)
})
sheet('dock',750,292,()=>{
    plank(-12,4,774,298,28,['#b97139','#874529','#60301d'])
    line(0,13,750,13,'#fdc066',4)
    box(24,21,702,52,21,grad(15,55,'#3c221b','#6d3823'),'#b86c3e',2)
    for(const x of [44,705])star(x,47,9,'#ffcd61')
    for(const x of [13,737])for(const y of [33,276])stud(x,y)
})
function keycap(w,h,c){
    box(3,8,w-6,h-12,24,c[2],ink,5)
    box(3,3,w-6,h-17,23,grad(2,h-18,c[0],c[1]),'#5a321d',4)
    box(8,8,w-16,h-27,19,null,'#fff4a898',3.6)
    path('M20 12H'+(w-24)+'Q'+(w-10)+' 12 '+(w-11)+' 34Q'+w/2+' 17 12 47Q9 19 20 12','#ffffff22')
}
const swatches={card:['#fff2bc','#e6b16a','#935127'],action:['#ffe871','#ff9824','#cd5b14'],jade:['#c7f476','#78be30','#4a8529'],blue:['#b3f4fc','#6ecde8','#367794'],red:['#ffbb80','#ee7956','#ae4729']}
for(const [key,c] of Object.entries(swatches))sheet(key,168,196,(w,h)=>{
    keycap(w,h,c)
    if(key==='card'){
        box(17,136,w-34,42,19,'#734325','#b46a2c',2)
        coin(45,156,.78)
    }
})
sheet('focus',180,208,()=>{
    box(6,6,168,196,27,null,'#f78909',10)
    box(6,6,168,196,27,null,'#fff994',6)
    star(154,10,15,'#ffffc6')
})
sheet('play',100,92,()=>path('M23 13 Q22 3 33 8 L86 40 Q96 46 86 53 L33 84Q23 89 23 77 Z',grad(10,78,'#ffffe2','#ffef99'),'#8e4216',6))
sheet('bolt',100,96,()=>{
    glow(51,49,47,'#fff5ae')
    poly([[48,6],[78,6],[58,34],[83,34],[25,90],[36,56],[15,56]],grad(10,64,'#fffec4','#ffd91b'),'#804112',5)
})
sheet('pad',137,104,()=>{
    oval(68,61,64,39,'#1f401d51')
    oval(68,55,59,38,'#925331','#503720',4)
    for(let i=-3;i<=3;i++)line(68+i*14,76,68+i*14,90-1.2*i*i,'#653421',3)
    oval(68,44,59,37,grad(10,62,'#ffe7a2','#dda45d'),'#613b26',4)
    oval(68,44,46,28,grad(10,70,'#a76331','#d99748'),'#ffde8b',3)
    for(const i of [-1,1]){leaf(68+i*46,84,.53,i*.61,'#61a842','#b3df49');leaf(68+i*47,83,.58,i*1.49,'#a1ca43','#e7ed59')}
    path('M49 45H87M68 26V64',null,'#8a461d',16)
    path('M49 42H87M68 23V61',null,'#fff3b1',11)
})
sheet('range',440,440,()=>{
    dot(220,220,216,'#d5ff9e44','#234b39a0',4)
    g.setLineDash([12,10]);dot(220,220,216,null,'#f8ffba',4)
})
sheet('select',154,120,()=>{
    oval(77,60,69,48,null,'#a15c1b',10)
    oval(77,60,69,48,null,'#fff447',7)
    star(19,34,12,'#ffffcd');star(131,88,13,'#ffffd7')
})
sheet('base',142,108,()=>{
    oval(71,64,65,40,'#25312665')
    oval(71,54,59,39,'#6f5133',bark,5)
    for(let i=-3;i<=3;i++)line(71+i*14,72,71+i*15,91-1.7*i*i,'#4b3730',4)
    oval(71,44,59,37,'#f5ca78',bark,4)
    oval(71,41,51,31,grad(10,70,'#7a4e3f','#995932'),'#9c683c',3)
    for(const i of [-1,1])leaf(71+i*46,88,.77,i,'#77ad28','#bbe33f')
})
function tower(id){
    at(75,77,1,()=>{
        oval(0,48,49,20,'#301c2b66')
        if(id===0){
            for(const i of [-1,1]){leaf(i*20,28,1.65,i*1.37,'#5cad37','#cce74f')
                leaf(i*9,47,1.23,i*1.87,'#81c52e','#eaf664')}
            path('M-32 27L-24 -9H24L32 27Q33 50 0 52T-32 27',grad(0,49,'#d37b29','#ffe191'),bark,4)
            oval(0,1,42,35,'#6eaa25','#3d4820',4)
            oval(0,-6,44,35,grad(-38,65,'#e6f861','#77c022','#399437'),'#26431e',4)
            leaf(1,-34,1.28,.93,'#56b42c','#ebff63');leaf(1,-34,1.14,-.88,'#6cc63b','#d4f76a')
            for(const i of [-1,1]){oval(i*25,-7,7,11,ink);dot(i*25-2,-11,2.85,'white');oval(i*30,7,6,3,'#ffa563')}
            path('M-13 2L-21 29H21L13 2Z','#7cab24','#364619',4)
            oval(0,29,25,19,'#bbdf38','#35491c',4)
            oval(0,29,16,12,'#213326','#e4fd67',3)
            oval(-12,-29,14,5,'#f0ffad',null,0,-.27)
        }else if(id===1){
            for(let i=-1;i<=1;i+=2){
                poly([[i*16,45],[i*50,11],[i*46,-22],[i*13,1]],'#68e7ee','#283954',4)
                poly([[i*46,-18],[i*22,27],[i*48,10]],'#439beb')
            }
            box(-32,12,64,40,13,grad(14,37,'#457fca','#d9ffff'),'#354071',4)
            oval(0,21,42,17,'#82ffff','#2a4973',4);oval(0,16,33,12,'#4270c9')
            poly([[0,-66],[32,-20],[23,3],[0,25],[-24,4],[-32,-20]],'#c9ffff','#22385c',4)
            poly([[0,-60],[12,-16],[0,20],[-11,-15]],'#60ecff')
            poly([[-28,-17],[-10,-11],[0,20],[-22,1]],'#54bdeb')
            poly([[1,20],[12,-16],[28,-19],[20,1]],'#196fba')
            poly([[0,-61],[29,-21],[13,-15]],'#70d9fe')
            star(-19,-29,14,'#fff');star(40,-41,12,'#e8ffff','#3667a4',1.5)
            eyes(0,35,.75)
        }else{
            for(const i of [-1,1])leaf(i*26,46,1.16,i*1.45,'#ff8034','#ffed78',bark)
            box(-31,7,62,48,19,grad(8,44,'#bb5a2f','#ffdd9b'),bark,4)
            path('M12 -27Q39 -45 20 -56',null,bark,7);star(21,-56,17,'#ffde19','#973319',3,6)
            path('M-55 3C-53 -49 -9 -57 22 -43Q48 -34 55 3C53 33 -49 34 -55 3',grad(-52,75,'#ffac48','#f34227','#b32021'),bark,4)
            oval(-19,-32,13,7,'#fff6bf',null,0,-.38)
            oval(32,-11,8,12,'#fff1bd',null,0,-.41)
            oval(-39,-6,8,10,'#ffe484',null,0,.41)
            oval(0,7,25,22,'#ffa128',bark,4)
            oval(0,5,21,18,'#5a485e',ink,4)
            oval(0,7,14,12,'#221e2e');oval(1,11,9,6,'#ff6224')
            eyes(0,37,.91)
        }
    })
}
for(let i=0;i<3;i++)sheet('tower'+i,150,150,()=>tower(i))
sheet('shade',96,42,()=>oval(48,21,44,17,'#3c2d295e'))
function bug(k){
    at(50,53,k===3?.99:.9,()=>{
        const base=['#dc2638','#ed8712','#6737b3','#29274e'][k]
        const top=['#ff8860','#ffda3e','#c886ff','#af5ffc'][k]
        for(const d of [-1,1]){
            for(let j=-1;j<=1;j++)path('M'+(d*20)+' '+j*12+'l'+d*13+' -5l'+d*6+' 11',null,ink,5)
            path('M'+(d*12)+' 6l'+d*20+' -6',null,ink,3)
            dot(d*32,0,4,ink)
            if(k===1)oval(d*26,-19,15,29,'#e4ffffd9','#36403e',3,d*.68)
        }
        oval(0,-6,k===1?22:33,32,grad(-38,64,top,base),ink,4)
        if(k===0||k===1){
            if(k===0){
                path('M0 -35V8',null,ink,3)
                for(const d of [-1,1]){dot(d*14,-21,6,ink);dot(d*22,-6,5,ink)}
            }else{path('M-19 -18Q0 -7 19 -18M-20 -4Q0 7 20 -4',null,'#743129',7)}
            oval(-14,-29,10,4,'#fff4c3c4',null,0,-.5)
        }else{
            for(const d of [-1,1]){
                poly([[0,-28],[d*15,-42],[d*34,-23],[d*27,2],[0,14]],base,ink,3)
                poly([[d*15,-38],[d*30,-23],[d*20,-18],[d*6,-26]],top)
                line(0,-16,d*29,-2,'#e0c6ff',3)
            }
        }
        oval(0,19,29,20,'#34273e',ink,3)
        for(const d of [-1,1]){
            oval(d*12,18,9,11,k===3?'#ffce44':'#fff8df',ink,1.6)
            dot(d*10,20,4.5,ink);dot(d*10-1,18,1.7,'#fff')
            if(k>=2)line(d*5,12,d*23,3,ink,5)
            if(k===3)path('M'+d*25+' 7 q'+d*20+' 20 0 33l'+(-d*6)+' -6q'+d*11+' -10 3 -26Z','#ffd24b',ink,3)
        }
        if(k===3){
            poly([[-25,-6],[-35,-34],[-14,-26],[0,-48],[14,-26],[35,-34],[25,-6]],grad(-43,37,'#fff9a2','#ff9c0b'),bark,4)
            poly([[0,-33],[8,-19],[0,-10],[-8,-19]],'#f53959','#9a3827',2)
        }
    })
}
for(let i=0;i<4;i++)sheet('bug'+i,100,100,()=>bug(i))
for(const [i,c] of ['#baff27','#63ecff','#ff722b'].entries()){
    sheet('shot'+i,40,40,()=>{
        glow(20,20,20,c)
        dot(20,20,11,c,ink,2)
        dot(17,16,4,'#fff')
    })
}
sheet('spark',34,34,()=>star(17,17,16,'#fff5ab','#fb9e23',1.4))
sheet('bee',44,40,()=>honey(21,21,1.22))
sheet('medal',88,88,()=>star(44,44,42,grad(8,65,'#fff997','#ffb426'),'#a44b16',4,5))
sheet('window',582,624,()=>{
    plank(4,7,574,604,47)
    box(20,24,542,568,38,grad(20,553,'#fff2c4','#f4d398'),'#4a2619',5)
    box(29,32,524,550,32,null,'#dca44b',3)
    for(const x of [54,528])for(const y of [62,555])stud(x,y)
    for(const d of [-1,1])leaf(291+226*d,26,1.4,d*1.18,'#73b840','#e6f880')
    honey(291,36,1.62)
})
sheet('wide',436,90,(w,h)=>keycap(w,h,swatches.jade))
sheet('row',436,90,(w,h)=>keycap(w,h,swatches.card))
sheet('cross',76,76,()=>{dot(38,38,34,'#f47843',bark,5);path('M25 25L51 51M25 51L51 25',null,milk,9)})
// 章节地图。缩略图的每个折点均来自实战路径。
sheet('atlas',686,1064,()=>{
    plank(5,5,676,1048,50)
    box(18,16,650,1026,38,grad(20,1012,'#fff6cf','#ffdf99','#f2c485'),bark,5)
    box(27,26,632,1006,32,null,'#dd9856',3)
    for(const x of [47,639])for(const y of [212,1014])stud(x,y)
},1.2)
const mapColors=[0,3,4,5,6,7]
for(const [i,b] of mapColors.entries())sheet('chapter'+i,644,172,()=>{
    const t=seasons[b]
    g.save()
    const clip=box(2,2,640,165,29,grad(0,168,t[4],t[8],t[3]),bark,4)
    g.clip(clip)
    for(let j=0;j<16;j++)tree(j*50,91,rnd(.56,1.06),t)
    for(let x=0;x<720;x+=42)bush(x,141,1.34,t)
    for(const side of [1,-1])at(side>0?12:632,0,side,()=>{
        landmark(35,141,1.25,b,t);landmark(89,120,.85,b,t)
    },0,1)
    box(67,23,510,116,36,'#29182ecc')
    box(71,27,502,108,33,null,'#ffe59492',2)
    for(let j=0;j<9;j++)star(rnd(10,630),rnd(3,24),rnd(2,9),'#ffeda6')
    g.restore()
})
for(const [id,c] of [['clear',swatches.card],['open',swatches.jade],['here',swatches.action],['locked',['#e5d5af','#b89c80','#90725f']]]){
    sheet('tile'+id,301,125,(w,h)=>keycap(w,h,c),1.35)
}
sheet('lock',38,44,()=>{
    path('M10 23V14A9 9 0 0 1 28 14V23',null,'#704931',5)
    box(3,18,32,23,6,'#a9784d','#613d28',3)
    dot(19,28,4,'#ffecac');line(19,27,19,34,'#ffecac',3)
})
sheet('page',168,83,(w,h)=>keycap(w,h,swatches.card))
sheet('mapIcon',57,54,()=>{
    poly([[3,12],[19,5],[37,11],[53,4],[53,41],[37,48],[19,42],[3,49]],'#ffeabc','#50261c',4)
    poly([[19,7],[37,13],[37,46],[19,40]],'#d49f53')
    path('M10 35L15 22L29 30L44 15',null,'#905124',3)
    dot(42,17,7,'#fc5b43','#97301f',2)
})
// A transparent atlas holds all sixty route previews.
sheet('routes',1000,600,()=>{
    data.maps.forEach((m,i)=>{
        at(i%10*100+50,Math.floor(i/10)*100+50,1,()=>{
            const t=seasons[m.biome]
            box(-46,-46,92,92,21,t[4],bark,3)
            box(-43,-43,86,86,19,null,t[6],2)
            const pts=m.paths.map(([x,y])=>[(x-375)/8,(y-580)/10])
            const d='M'+pts.map(p=>p.join(' ')).join('L')
            path(d,null,t[3],10);path(d,null,'#ffe4a3',6)
            dot(...pts[0],6,'#ff6351','#853729',2)
            star(...pts.at(-1),10,'#fff435','#84402d',1.8,5)
        })
    })
},1)
for(const i of [4,5,6])sheet('bug'+i,100,100,()=>{
    at(50,51,1,()=>{
        if(i===6)glow(0,-7,48,'#c4ff70')
        for(const s of [-1,1]){
            for(const y of [-15,1,15])path('M'+(s*21)+' '+y+'l'+(s*17)+' 5',null,ink,6)
            if(i===5){
                oval(29*s,-10,15,32,'#ffdc58',ink,3,s*.58)
                oval(27*s,-9,7,21,'#f06930',null,0,s*.65)
                oval(29*s,12,13,15,'#f89821',ink,3)
            }
            if(i===6)oval(29*s,0,14,26,'#a0ffe8',ink,3,s*.28)
        }
        const c=i===4?'#90adbb':i===5?'#fc7138':'#73dd88'
        oval(0,-5,i===4?34:24,34,c,ink,4)
        if(i===4){
            for(let j=-1;j<=1;j++)poly([[-32,15*j-17],[0,15*j-27],[32,15*j-17],[27,15*j-6],[0,15*j+5],[-27,15*j-6]],grad(15*j-25,25,'#daeffe','#458598'),ink,3)
            dot(0,-16,7,'#ffd200',ink,2)
        }else if(i===5){
            path('M-15 -19L0 -5L15 -19M-15 -4L0 10L15 -4',null,'#ffe16c',6)
        }else{
            dot(0,-14,19,'#216d5a',ink,2)
            line(-11,-14,11,-14,'#bcff75',7);line(0,-25,0,-3,'#bcff75',7)
        }
        oval(0,22,25,18,'#392941',ink,3)
        for(const d of [-1,1]){oval(d*10,21,7,10,'#fff8cc');dot(d*9,23,4,ink)}
    })
})
