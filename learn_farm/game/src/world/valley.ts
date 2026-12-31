import { Geometry, tone, type P } from './mesh'
import { beam, blob, join, noise, oval, post, tau, tuft } from './shapes'

const grass = -.125
const water = -.445
const creek = (x:number) => 10.1 + Math.sin(x*.56)*.54 + Math.sin(x*.09)*1.25
const shore = (x:number) => creek(x) - 1.12
const away = (x:number,z:number) => x<-.3 || z<-.3 || x>10.26 || z>8.3

function patch(g:Geometry, x:number,z:number,w:number,d:number,c:number,y=grass+.006) {
    g.face(c,...oval(x,y,z,w,d,9,x+z))
}
function shadow(g:Geometry,x:number,z:number,w:number,d:number) {
    patch(g,x+.18*w,z-.11*d,w,d,0x85b457,grass+.012)
    patch(g,x+.08*w,z-.08*d,w*.71,d*.76,0x729c50,grass+.017)
}

export function banks() {
    const g=new Geometry(), rng=noise(820)
    // 同一组折线定义河岸与水面边界。加一层浅色河滩，再向中央过渡到蓝绿深水。
    for(let i=-48;i<64;i++) {
        const a=i*.5,b=a+.5
        const strip=(u:number,v:number,h:number,t:number,c:number)=>{
            g.face(c,[a,h,creek(a)+u],[b,h,creek(b)+u],[b,t,creek(b)+v],[a,t,creek(a)+v])
        }
        g.face(0x9fca63,[a,grass,-32],[b,grass,-32],[b,grass,shore(b)],[a,grass,shore(a)])
        g.face(0x96c65c,[a,grass,creek(a)+1.12],[b,grass,creek(b)+1.12],[b,grass,32],[a,grass,32])
        for(const k of [-1,1]) {
            strip(1.12*k,1.05*k,grass,grass-.085,0x82ac4a)
            strip(1.05*k,.99*k,grass-.085,water,0xb88854)
            strip(.99*k,.91*k,water,water,0x9fe5c1)
            strip(.91*k,.70*k,water,water,0x65d6c4)
        }
        strip(-.70,.70,water,water,0x3ec3c5)
        if(Math.abs(a)<13) for(let j=0;j<4;j++) {
            const x=a+rng()*.5, z=creek(x)+(rng()-.5)*1.84
            patch(g,x,z,.03+rng()*.19,.009+rng()*.018,j===0?0xd0ffea:0x78ded5,water+.008)
        }
    }
    // 阴影略偏向东，日照固定在世界坐标里，不随相机转动。
    for(let i=0;i<500;i++){
        const x=rng()*26-9,z=rng()*22-7
        if(!away(x,z) || Math.abs(z-creek(x))<1.76)continue
        const size=.16+rng()*.73
        patch(g,x,z,size,size*.61,i%2?0xa6cf67:0x98c45c)
    }
    for(let i=0;i<540;i++){
        const x=rng()*23-7,z=rng()*20-6
        if(away(x,z)&&Math.abs(z-creek(x))>1.32) tuft(g,x,grass+.01,z,.11+.20*rng(),i%2?0x89bc4a:0xbadf69)
    }
    for(let i=0;i<65;i++) {
        const x=rng()*20-7
        if(Math.abs(x+1.4)<1.0) continue
        const k=i%3?1:-1
        const z=creek(x)+k*(.86+rng()*.32)
        const s=.11+rng()*.28
        blob(g,x,water+.05,z,s,s*.86,s*.8,i%2?0xb4b9a2:0x97a9a2,6)
        if(i%2===0) for(let j=0;j<4;j++) {
            const u=x+rng()*.28, t=z-k*.13, h=.32+.46*rng()
            post(g,u,water,t,.023,h,0x7cb74a,.013,4)
            if(j===1)post(g,u,water+h-.035,t,.046,.16,0xab6b31,.047,5)
        }
    }
    for(const x of [-4.65,.2,2.7,5.1,7.6,11.2]) {
        for(let i=0;i<3;i++){
            const u=x+i*.26,z=creek(u)+(i-1)*.19+.15
            patch(g,u,z,.15,.12,0x56a35e,water+.021)
            if(i===1)blob(g,u,water+.059,z,.058,.069,.06,0xffb3a8,5)
        }
    }
    // 短木桥
    const bx=-1.40,bz=creek(bx)
    for(let j=-7;j<=7;j++){
        const y=grass+.07+.12*Math.cos(j/7*Math.PI/2)
        g.box(bx,y,bz+j*.222,1.56,.1,.211,j%2?0xd59451:0xe6ae66)
    }
    for(const sign of [-1,1]){
        const x=bx+sign*.66
        for(let j=-1;j<=1;j++)post(g,x,water,bz+j*1.37,.075,.98,0xa96938,.074,6)
        beam(g,[x,grass+.52,bz-1.37],[x,grass+.6,bz],.052,0xda9d58)
        beam(g,[x,grass+.60,bz],[x,grass+.52,bz+1.37],.052,0xda9d58)
    }
    return g
}

function tree(g:Geometry,x:number,z:number,k:number,c:number,pine:boolean) {
    const y=grass
    shadow(g,x,z,1.12*k,.84*k)
    post(g,x,y,z,.145*k,k*1.53,0xa6653e,.083*k,7)
    if(pine){
        for(let i=0;i<3;i++){
            const r=k*(.88-i*.16), b=y+k*(.55+i*.55)
            const base=oval(x,b,z,r,r,8,i)
            const mid=oval(x,b+.18*k,z,r*.99,r*.99,8,i)
            join(g,base,mid,tone(c,.69))
            join(g,mid,oval(x,b+1.3*k,z,.04,.04,8,i),tone(c,.94+i*.12))
        }
    } else {
        beam(g,[x,y+.62*k,z],[x+.52*k,y+1.42*k,z-.1],.07*k,0x9a6036)
        blob(g,x,y+1.94*k,z,.97*k,1.03*k,.9*k,c)
        blob(g,x-.54*k,y+1.62*k,z+.17*k,.68*k,.67*k,.68*k,tone(c,.96))
        blob(g,x+.56*k,y+1.58*k,z-.16*k,.63*k,.65*k,.63*k,tone(c,.87))
        blob(g,x+.1*k,y+1.92*k,z+.53*k,.65*k,.76*k,.69*k,tone(c,1.03))
    }
}

function flower(g:Geometry,x:number,z:number,s:number,c:number) {
    const y=grass+s
    tuft(g,x,grass,z,s*.85,0x499653)
    post(g,x,grass,z,.012,s,0x548f45,.011,3)
    for(let i=0;i<5;i++) {
        const a=i*tau/5
        patch(g,x+.048*Math.cos(a),z+.048*Math.sin(a),.043,.043,c,y)
    }
    post(g,x,y-.001,z,.036,.03,0xffbd25,.029,6)
}

export function woodland(blocks:Geometry[]) {
    const g=new Geometry(),rng=noise(7121)
    const palette=[0x5bb45f,0x91c641,0x419d65,0x287f62,0x70ba46,0x38885e]
    const row=(x:number,z:number,k:number,i:number,target=g)=>{
        // 限制靠近田边的树高。按 38° 最低俯角为树冠和树梢留出投影距离。
        const reach=Math.hypot(Math.max(-x,0,x-8),Math.max(-z,0,z-8))
        const pine=i%6===3 || i%6===5
        tree(target,x,z,Math.min(k,reach/(pine?3.2:4.2)),palette[i%6],pine)
    }
    // 编辑区域附近留出低矮的植被带，避免旋转到背面时整排树冠挡住可操作格。
    const nearby=[[-4.45,6.5,1.06],[-5.3,5.8,.82],[-3.25,1.2,1.2],[-1.1,-2.35,1],
        [-.7,-3.6,.92],[.6,-3.55,.86],[3.9,-3.95,1.18],[4.9,-3.75,.83],
        [7.6,-3.67,1.04],[9,-2.15,1.2],[10.7,.24,.99],[11.6,1.44,.72],
        [12.57,6.75,.87],[11.82,7.25,.72],[11.18,9.13,.9],[9.27,9.37,.78],
        [7,12.66,1.23],[2.7,13.2,1.12],[-.25,12.52,1.04],[-3.5,11.38,.86]]
    nearby.forEach(([x,z,k],i)=>row(x,z,k,i))
    const sectors=new Map<number,Geometry>()
    for(let i=0;i<50;i++){
        const a=tau*i/50,k=10+rng()*3.7
        const x=4+Math.cos(a)*k,z=4+Math.sin(a)*k
        if(Math.abs(z-creek(x))>1.5) {
            const key=Math.floor(i/5)
            const group=sectors.get(key)??new Geometry()
            row(x,z,.8+.74*rng(),i+3,group)
            sectors.set(key,group)
        }
    }
    blocks.push(...sectors.values())
    for(let i=0;i<74;i++){
        const x=rng()*18-5,z=rng()*14-3
        if(x>-.72&&x<10.27&&z>-.76&&z<8.7 || Math.abs(z-creek(x))<1.64 || Math.abs(x+1.4)<.88&&z>2)continue
        const r=.16+.4*rng()
        shadow(g,x,z,r*1.3,r)
        blob(g,x,grass+.33*r,z,r,.87*r,.86*r,i%3===0?0xb6bba7:i%2===0?0x4ea553:0x78b83e)
    }
    return g
}

export function meadow() {
    const g=new Geometry(), rng=noise(99)
    for(const [x,z] of [[-1.8,5.7],[-.57,7],[.47,8.46],[3.6,8.53],[6.8,8.51],[9.1,7.9],
        [8.8,2.8],[8.9,1.39],[7,-.79],[2,-.95],[-.7,1.2],[-3,7.6],[-.4,11.3],[11.25,5.9]]) {
        for(let i=0;i<8;i++) {
            const u=x+(rng()-.5)*1.4,v=z+(rng()-.5)*.81
            if(away(u,v)&&Math.abs(v-creek(u))>1.23) flower(g,u,v,.17+rng()*.26,[0xfffbdf,0xffcd44,0xf56f56][Math.floor(rng()*3)])
        }
    }
    for(let i=0;i<6;i++) {
        const z=4.82+i*.47,x=-3.42+i*.35
        patch(g,x,z,.46,.35,0xe3c781,grass+.021)
        patch(g,x+.13,z+.07,.29,.21,0xf1d590,grass+.023)
    }
    for(let i=0;i<7;i++) {
        const x=8.65+i*.25,z=5.34-i*.20
        patch(g,x,z,.27,.2,0xdacf9c,grass+.02)
    }
    return g
}
