// 原创守卫头像。耳朵、花冠、纹样和配色分别对应图鉴中的八位成员。
const coats=[
 ['#ffcd54','#ef662a','#a73224'],['#ffffff','#b9e7ff','#629ada'],
 ['#e7f3d9','#465667','#232a40'],['#dcc2ff','#9467cc','#453978'],
 ['#b4f885','#70c664','#32807c'],['#ffe497','#f5a64a','#bc5226'],
 ['#ffd372','#bc6536','#783335'],['#fff57f','#f6aa2d','#783237']
]
function guard(id){
    const [a,b,c]=coats[id]
    at(100,105,1,()=>{
        oval(0,71,60,12,'#301c3545')
        for(const d of [-1,1]){
            at(d*44,0,d,()=>{
                if(id===1){
                    oval(0,-52,20,47,a,ink,5,.29)
                    oval(0,-52,10,35,'#fcadc6',null,0,.29)
                }else if(id===2||id===4||id===6){
                    dot(6,-38,24,b,ink,5);dot(7,-37,14,id===2?'#e59099':a)
                    if(id===6)path('M-13 -36L-18 -70L-9 -88M-19 -67L-34 -72L-36 -84',null,'#ffd237',10)
                }else if(id===7){
                    path('M-11 -43Q-15 -80 14 -83',null,ink,6);dot(14,-83,9,b,ink,4)
                    oval(14,32,29,48,'#c8fffb',ink,5,.76);oval(22,22,14,27,milk,null,0,.65)
                }else{
                    path('M-34 -35Q-26 -69 25 -86Q42 -51 21 -9Z',b,ink,5)
                    path('M-17 -40L19 -72L15 -28Z',id===3?a:'#ffad9c')
                }
            },0,1)
        }
        const scarf=['#599b3d','#389fff','#dd4044','#68449c','#4b9acb','#ef6689','#9b2543','#563266'][id]
        oval(0,51,47,34,scarf,ink,5)
        for(const j of [-1,1])oval(33*j,62,16,15,a,ink,4)
        path('M-67 -1Q-66 -60 0 -59Q66 -60 67 -1L77 19L65 19L72 32Q0 78 -72 32L-65 19L-77 19Z',grad(-55,111,id===2?'white':a,id===2?'#edf8f0':b,id===2?'#dedacb':c),ink,5)
        if(id===0||id===5||id===6||id===3){
            for(const j of [-1,1])oval(24*j,15,40,27,'#fff2d7',null,0,-.32*j)
        }else oval(0,25,48,22,'#fff7db')
        if(id===4)for(const j of [-1,1])dot(30*j,-7,25,milk,ink,3)
        if(id===7)for(const j of [-1,1])path('M'+j*51+' -32l'+(-j*17)+' 14',null,c,8)
        if(id===5)for(const j of [-1,0,1])line(16*j,-43,11*j,-25,c,6)
        for(const j of [-1,1]){
            if(id===2||id===3)oval(28*j,3,23,26,b,ink,3,.5*j)
            const x=j*(id===4?30:26),y=id===4?-5:3
            oval(x,y,13,16,'#342030',id===2?'#ffe2b4':ink,2)
            oval(x,y+8,9,5,'#9a5634')
            dot(x-4,y-7,5.6,'#fff');dot(x+4,y+3,2.5,'#ffeae2')
            oval(45*j,20,10,5,'#f47e79')
            line(23*j,-20,34*j,-22,id===2?milk:c,4)
        }
        if(id===3)poly([[-8,13],[8,13],[0,24]],'#ffb72e',ink,3)
        else{
            oval(0,12,6,4,ink)
            path('M-11 20Q-5 28 0 20Q5 28 11 20',null,ink,3)
        }
        path('M-38 44Q0 65 38 44L35 57Q0 77 -35 57Z',scarf,ink,4)
        star(0,60,15,'#ffdf29','#814238',3,5)
        if([0,2,4,6].includes(id)){
            leaf(3,-46,1.17,-.85,'#77be36','#d6f467');leaf(0,-46,1.04,.7,'#86c94d','#dbf667')
        }else if(id===7){
            poly([[-27,-51],[-32,-80],[-13,-71],[0,-95],[13,-71],[32,-80],[27,-51]],'#ffdf45',ink,4)
            dot(0,-66,7,'#ea335c',ink,2)
        }else if(id!==5)star(0,-42,19,'#a0ffff','#394891',3,5)
        if(id===5)petals(42,-41,2.6,'#fa547a')
    })
}
for(let id=0;id<8;id++)sheet('hero'+id,200,200,()=>guard(id),1.25)

function treasure(x,y,s){
    at(x,y,s,()=>{
        box(-39,-24,78,54,11,'#b14829',ink,6)
        box(-40,-33,80,37,11,'#ef8150',ink,5)
        for(const d of [-1,1])box(26*d-6,-31,12,59,4,'#ffda46',bark,3)
        box(-41,-6,82,11,4,'#ffc133',bark,3)
        star(0,0,20,'#fff57b',bark,3,5)
    })
}
function gem(x,y,s){
    at(x,y,s,()=>{
        poly([[-26,-9],[-14,-24],[14,-24],[26,-9],[0,24]],'#40daf8','#423349',4)
        poly([[-11,-8],[0,-21],[12,-8],[0,21]],'#1688df')
        line(-22,-10,22,-10,'#bef7ff',3);star(-7,-15,9,'#fff')
    })
}
function token(id){
    at(50,50,1,()=>{
        if(id==='pack'){
            box(-19,-40,38,26,10,null,ink,7);box(-35,-29,70,67,16,'#b7632c',ink,5)
            box(-37,-31,74,36,14,'#fca239',ink,5);box(-12,-4,24,18,6,'#ffcf33',ink,3)
            line(-20,24,20,24,'#733426',4)
        }else if(id==='gift'){
            box(-32,-15,64,52,6,'#e74444',ink,4)
            for(const i of [-1,1])oval(14*i,-25,18,10,null,'#ffc11f',9,-i*.46)
            box(-38,-18,76,19,5,'#ff5d4b',ink,4);box(-8,-19,16,55,2,'#ffdc4b',bark,3)
        }else if(id==='gacha'){
            path('M-34 -24H34V-13Q20 0 34 10V25H-34V10Q-20 0 -34 -13Z','#b489ff',ink,5)
            star(0,0,22,'#ffd83b','#6d335b',3,5)
        }else if(id==='book'||id==='quest'){
            box(-31,-34,62,73,7,'#fff4c5',ink,5);box(-29,-37,60,68,6,id==='book'?'#489a74':'#f4ae4e',ink,4)
            line(-20,-31,-20,23,'#904829',5)
            if(id==='book')leaf(0,10,.96,.47,'#9ee452','#e8fb96')
            else path('M-9 -1L0 9L20 -17',null,milk,8)
        }else if(id==='shop'){
            box(-31,-17,62,54,6,'#ef9e4b',ink,5);box(-14,6,28,31,4,bark,ink,4)
            for(let j=-2;j<=2;j++)poly([[j*13-6,-32],[j*13+6,-32],[j*16+9,-3],[j*16,4],[j*16-9,-3]],j%2?milk:'#f95449',ink,2.5)
        }else if(id==='smith'){
            at(0,0,1,()=>{
                box(-8,-25,16,72,5,'#c16c34',ink,5);box(-34,-30,68,34,6,'#94b1cc',ink,5)
                line(-23,-20,23,-20,'#e7fff5',5);box(-11,-34,22,43,5,'#f7b72e',ink,4)
            },.74)
            star(25,21,15,'#fff355','#a44d1a',2)
        }else if(id==='village')at(0,25,.42,()=>home(0,0))
        else if(id==='chest')treasure(0,0,1)
        else if(id==='gem')gem(0,0,1.35)
        else if(id==='coin')coin(0,0,1.9)
        else if(id==='leaf')leaf(-18,26,2.1,.61,'#81e24a','#e2fe89')
        else if(id==='blade'){
            at(0,0,1,()=>{
                box(-6,6,12,39,4,bark,ink,4)
                poly([[0,-45],[-12,-26],[-9,17],[9,17],[12,-26]],'#c7fbff',ink,4)
                line(0,-31,0,8,'#5eabc9',4)
                box(-22,10,44,10,3,'#ffcf21',ink,4)
            },.67)
        }else if(id==='chain'){
            dot(0,-10,29,null,bark,10);dot(0,-10,29,null,'#f7c23d',5);gem(0,16,.9)
        }else if(id==='pot'){
            box(-11,-40,22,26,5,'#af6239',ink,4);dot(0,7,31,'#ffb52c',ink,5)
            box(-19,-27,38,11,3,'#ffe69c',ink,4);star(0,8,20,milk,'#b56629',3,5)
        }else if(id==='compass'){
            dot(0,0,36,'#ffb339',ink,5);dot(0,0,29,'#fff2bb',ink,3)
            poly([[-17,22],[-6,-6],[17,-22],[7,7]],'#f35d45',ink,3)
        }
    })
}
for(const key of ['pack','gift','gacha','book','quest','shop','smith','village','chest','gem','coin','leaf','blade','chain','pot','compass'])
    sheet('icon'+key,100,100,()=>token(key),1.3)

// 蜂屋山谷，保留中景给可交互的出战小队。
sheet('grove',750,1334,()=>{
    const t=seasons[0]
    box(0,0,750,1334,0,grad(0,670,'#3599df','#70d4ff','#ffeeb3'))
    glow(506,288,295,'#fffde5')
    for(const [x,y,s] of [[71,220,1.1],[704,158,.8],[617,340,1.3],[209,375,.9]]){
        at(x,y,s,()=>{
            for(let j=-2;j<=2;j++)dot(42*j,Math.abs(j)*14,57-13*Math.abs(j),'#fffde7')
            oval(0,30,127,21,'#fff9dc')
        })
    }
    for(let i=0;i<2;i++)for(let x=-70;x<900;x+=115){
        const y=rnd(417,478)+i*89
        oval(x,660,140,660-y,grad(y,240,...(i?['#8ed68c','#349483']:['#98dade','#4cb1b9'])))
        for(let j=0;j<5;j++)oval(x+rnd(-54,54),y+rnd(31,90),7,rnd(10,25),'#ffffff42',null,0,.21)
    }
    path('M0 492 Q358 643 756 482V1334H0Z',grad(508,478,'#85bd42','#c8ed64','#67af43'))
    for(let x=-70;x<850;x+=43)tree(x,rnd(540,590),rnd(.36,.88),t)
    for(let x=-50;x<830;x+=34)bush(x,rnd(581,632),rnd(.88,1.3),t)
    path('M0 665 Q378 530 760 668V1334H0Z',grad(600,570,'#c9ef64','#a2d94d','#55963a'))
    const trail='M389 580Q491 647 328 696 T438 819 T393 1050 L564 1334'
    for(const [c,w] of [['#8ca142',108],['#fff399',96],['#f9d37d',85]])path(trail,null,c,w)
    oval(375,841,277,90,'#78ad39');oval(375,830,270,90,'#fdf298')
    oval(375,835,265,82,'#f7ce71')
    for(let i=0;i<960;i++){
        const x=rnd(0,750),y=rnd(629,1210)
        oval(x,y,rnd(1,8),rnd(.5,3),pick(['#fffad763','#fff6c752','#7333191f']))
        if(Math.abs(x-375)>216&&rnd()<.4)petals(x,y,rnd(.43,1.32),pick(['#fffdeb','#ff864c','#ffce32']))
    }
    for(const d of [-1,1]){
        for(let j=0;j<3;j++)tree(375+d*(208+79*j),621+j*24,1+j*.45,t)
        at(375+122*d,654,d,()=>{
            for(let i=0;i<4;i++){
                const x=i*38,y=i*8
                if(i)line(x-37,y-27,x,y-19,bark,13)
                if(i)line(x-37,y-28,x,y-20,'#eb9e4a',6)
                box(x-8,y-34,17,48,6,'#fcb853',bark,3);stud(x,y-17)
            }
        },0,1)
    }
    // 风车与小屋
    at(549,532,.92,()=>{
        poly([[-38,0],[-18,-119],[25,-119],[44,0]],'#ffefb4',bark,4)
        path('M-31 -97Q0 -176 34 -97Z','#f26d39',bark,4)
        for(let i=0;i<4;i++)at(1,-101,1,()=>{
            poly([[0,0],[1,-83],[-26,-83],[-20,-26]],'#fff5d3',bark,4)
            for(let y=-35;y>-80;y-=15)line(-18,y,-3,y,'#e3a958',4)
        },i*pi/2+.53)
        dot(1,-101,14,'#f99827',bark,4)
    })
    at(351,584,1.56,()=>home(0,0))
    for(const d of [-1,1]){
        bush(375+155*d,600,1.2,t);landmark(375+171*d,620,1.3,0,t)
        for(let j=0;j<5;j++){
            const x=d<0?rnd(0,76):rnd(681,750),y=693+105*j
            bush(x,y,rnd(1.55,2.55),t)
            fungi(x-d*61,y+5,rnd(.96,2.1),false)
        }
        for(let j=0;j<4;j++)landmark(375+d*(230+j*37),973+27*j,rnd(1.47,2.08),0,t)
        for(let j=0;j<6;j++)leaf(d<0?0:750,90+39*j,3.1,-d*rnd(.6,1.87),t[5],t[6])
    }
    for(let x=-40;x<830;x+=57)bush(x,rnd(1176,1230),rnd(1.3,2.4),t)
    for(let i=0;i<30;i++)star(rnd(82,668),rnd(330,1020),rnd(4,13),'#fffdd1')
    // 大厅木质货币条、底栏。
    plank(-9,-13,768,119,23)
    for(const x of [320,481,646])box(x-63,32,142,54,25,'#4e241c','#d18646',3)
    plank(-8,1183,766,165,24)
    for(let i=1;i<5;i++)line(150*i,1213,150*i,1313,'#522c1a',4)
    for(const x of [15,735])for(const y of [17,86,1207,1312])stud(x,y)
    // 手绘招牌
    at(375,224,1,()=>{
        for(const j of [-1,1]){
            at(j*180,9,j,()=>{
                poly([[0,-22],[98,-36],[78,6],[108,37],[1,43]],'#ff7240','#702e20',6)
                leaf(18,-4,2.1,.95,t[5],t[6]);leaf(4,-13,2.3,.41,t[5],t[6])
            },0,1)
        }
        plank(-192,-54,384,116,27)
        g.font='1000 81px "Microsoft YaHei", sans-serif'
        g.textAlign='center';g.textBaseline='middle'
        for(let j=0;j<4;j++)at((j-1.5)*81,Math.abs(1.5-j)*7,1,()=>{
            const ch='蜜林守卫'[j]
            for(const [color,width,y] of [['#482420',19,6],['#ed6b1f',11,3],['#ffffd7',5,-1]]){
                g.strokeStyle=color;g.lineWidth=width;g.strokeText(ch,0,y)
            }
            g.fillStyle=grad(-46,83,'#ffffc6','#ffdf3e','#ffac12');g.fillText(ch,0,-1)
        },(j-1.5)*.082)
        petals(-187,39,2.8,'#fffdea');honey(183,-38,2.5)
        star(99,-56,19,'#fffbd3')
    })
},1.25)
sheet('notice',34,34,()=>{
    dot(17,17,14,'#f3373b',bark,3);dot(17,17,12,null,'#ffb747',2);dot(13,12,4,milk)
})
sheet('seal',118,122,()=>{
    dot(59,64,54,'#7b3619',ink,5)
    dot(59,59,54,grad(5,108,'#fff276','#ed8f1a'),bark,4)
    dot(59,59,46,grad(12,92,'#fffbd4','#ffce5f'),'#b45514',3)
})
sheet('launch',432,121,()=>{
    box(5,13,422,102,44,'#9f4515',ink,6)
    box(5,3,422,102,46,grad(2,102,'#fff995','#ffd334','#f5980f'),bark,6)
    box(12,10,408,88,42,null,'#fff5a8',4)
    star(48,54,22,milk,'#dd7414',3,5);star(384,54,22,milk,'#dd7414',3,5)
})
