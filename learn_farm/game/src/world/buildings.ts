import { edges } from '../farm/plots'
import { Geometry, tone, type P } from './mesh'
import { beam, blob, oval, post, tau, tuft } from './shapes'

const ground = -.125
export function boundary(extended:boolean) {
    const g=new Geometry(),posts=new Set<string>()
    for(const {x,z,dx,dz,gate} of edges(extended)) {
        if (gate) continue
        for(const h of [.16,.43]) g.box(x+dx/2,ground+h,z+dz/2,dx||.086,.118,dz||.086,0xe6ab60)
        for(let i=0;i<=1;i++) {
            const a=x+i*dx,b=z+i*dz,key=a+','+b
            if (posts.has(key)) continue
            posts.add(key)
            g.box(a,ground,b,.147,.72,.147,0xb57941)
            g.box(a,ground+.67,b,.17,.074,.17,0xfac682)
        }
    }
    return g
}
export function deedSign() {
    const g=new Geometry()
    const x=9.09,z=3.45
    post(g,x,ground,z,.067,1.23,0x9c5831)
    g.box(x,.54,z,1.04,.66,.11,0xad6129)
    g.box(x,.59,z,.95,.56,.128,0xffeaad)
    for(let i=0;i<6;i++) g.box(x-.22+(i%2)*.15,.66+Math.floor(i/2)*.14,z+.07,.125,.113,.012,0x78ab55)
    for(const dir of [-1,1]) g.box(x+.2,.85+(dir>0?-.12:0),z+.08,dir>0?.068:.3,dir>0?.3:.067,.02,0xa35426)
    return g
}

function cabin(g:Geometry,x:number,z:number) {
    g.face(0x75984c,...oval(x+.29,ground+.026,z-.18,2.25,1.47))
    g.box(x,ground,z,2.95,.24,2.15,0x9b9e85)
    g.box(x,.08,z,2.80,1.39,2.04,0xffe2aa)
    for(const i of [-1,1]){
        g.face(0xffd991,[x-1.4,1.46,z+i*1.02],[x+1.4,1.46,z+i*1.02],[x,2.64,z+i*1.02])
        for(const j of [-1,1])g.box(x+i*1.34,.06,z+j*1.005,.154,1.47,.14,0xb26b39)
        const u=x+i*.905,v=z+1.03
        g.box(u,.47,v,.58,.71,.12,0xb26234)
        g.box(u,.54,v+.065,.445,.56,.03,0x477576)
        g.box(u,.54,v+.09,.05,.56,.043,0xffeabe)
        g.box(u,.80,v+.09,.45,.047,.04,0xffeabe)
        g.box(u,.45,v+.09,.67,.09,.19,0xe5a358)
        g.box(u,.28,v+.13,.62,.19,.20,0xad5b2e)
        for(let j=0;j<4;j++) {
            const t=u-.22+j*.15
            tuft(g,t,.42,v+.155,.18,0x6cb334)
            blob(g,t,.58,v+.18,.072,.071,.066,j%2?0xff8666:0xffc225,5)
        }
        const q=x+1.418
        g.box(q,.53,z+i*.45,.09,.65,.57,0x914530)
        g.box(q+.05,.59,z+i*.45,.02,.53,.44,0x518288)
        g.box(q+.07,.82,z+i*.45,.02,.04,.44,0xffdeab)
        g.box(q+.07,.59,z+i*.45,.02,.53,.046,0xffdeab)
    }
    g.box(x,.07,z+1.034,.83,1.28,.12,0x854633)
    for(let i=-2;i<=2;i++) g.box(x+i*.131,.1,z+1.117,.122,1.13,.042,0x459e91)
    g.box(x,.88,z+1.144,.52,.24,.034,0xffe19b)
    blob(g,x+.21,.57,z+1.172,.055,.055,.044,0xf1b638,6)
    for(let i=0;i<2;i++)g.box(x,ground,z+1.23+i*.23,1.02,.26-i*.12,.24,0xdeaa71)
    g.box(x,1.411,z+1.038,2.84,.145,.14,0xb96d40)
    post(g,x-.27,1.52,z-.55,.215,1.28,0x847563,.21,4)
    post(g,x-.27,2.76,z-.55,.26,.16,0xb19980,.26,4)
    post(g,x-.27,2.925,z-.55,.16,.008,0x695142,.16,4)
    // 每层瓦片沿坡面错开，檐口在墙面之外。
    for(const sign of [-1,1]){
        const corner=(t:number,k:number,h:number):P=>[x+t*1.68*sign,2.63-t*1.28+h,z+k]
        g.face(0x853827,corner(0,-1.29,0),corner(0,1.29,0),corner(1,1.29,0),corner(1,-1.29,0))
        for(let i=0;i<6;i++)for(let j=0;j<9;j++) {
            const l=-1.30+j*.29, r=l+.292, u=i/6, v=(i+1)/6+.015
            const c=tone(sign===1?0xd95b36:0xf68043,.95+.032*((i*3+j*7)%4))
            g.face(c,corner(u,l,.04),corner(u,r,.04),corner(v,r,.118),corner(v,l,.118))
            g.face(tone(c,.73),corner(v,l,.118),corner(v,r,.118),corner(v,r,0),corner(v,l,0))
        }
        for (const j of [-1,1])beam(g,corner(0,1.31*j,.035),corner(1.035,1.31*j,.035),.073,0xffb666)
    }
    g.box(x,2.65,z,.22,.14,2.79,0xff9653)
    const v=z+1.083
    g.box(x,1.68,v,.45,.46,.059,0x9c4c2c)
    g.box(x,1.75,v+.045,.309,.31,.052,0xffe293)
    g.box(x,1.74,v+.072,.05,.32,.02,0xb2613c)
}

export function features() {
    const g=new Geometry()
    cabin(g,-3.42,3.32)
    // 测深立柱与燕尾风旗
    const x=10.08,z=5.96
    g.face(0x7fa451,...oval(x+.23,ground+.026,z-.16,.41,.2))
    post(g,x,ground,z,.173,.3,0x979583)
    post(g,x,.1,z,.074,1.73,0xa46434,.062)
    post(g,x,1.73,z,.096,.10,0xf6c157)
    for (const h of [.25,.45,.65,.85])post(g,x,h,z,.077,.065,0xffefb2)
    g.face(0xffad3c,[x,1.22,z],[x,1.68,z],[x+.39,1.66,z+.10],[x+.39,1.23,z+.1])
    g.face(0xf16b3b,[x+.39,1.23,z+.1],[x+.39,1.66,z+.1],[x+.87,1.55,z-.02],[x+.68,1.38,z])
    g.face(0xf16b3b,[x+.39,1.23,z+.1],[x+.68,1.38,z],[x+.86,1.16,z-.01])
    // 井栏、木绞架和水桶
    const a=11.19,b=4.00
    g.face(0x86a450,...oval(a+.24,ground+.023,b-.22,1.06,.78))
    post(g,a,ground,b,.62,.46,0x8c8d80,.62,12)
    post(g,a,.334,b,.56,.014,0x418c94,.56,16)
    for(let i=0;i<12;i++) {
        const angle=i*tau/12
        post(g,a+Math.cos(angle)*.595,.3,b+Math.sin(angle)*.595,.175,.19,i%3?0xbec3ad:0xd6cfb6,.194,7)
    }
    for (const i of [-1,1]){
        g.box(a+i*.63,.33,b,.116,1.28,.15,0xad6338)
        g.face(0x327a79,[a-.94,1.95,b],[a+.94,1.95,b],[a+.94,1.52,b+i*.68],[a-.94,1.52,b+i*.68])
        beam(g,[a+.94,1.95,b],[a+.94,1.52,b+i*.68],.055,0x885239)
        g.box(a,1.495,b+i*.68,1.96,.108,.104,0x51a294)
    }
    g.box(a,1.94,b,1.99,.09,.11,0x67b49c)
    g.box(a,1.05,b,1.73,.12,.12,0x815437)
    post(g,a,.61,b,.022,.47,0xecd09a)
    post(g,a,.46,b,.14,.22,0xd08a49,.18)
    post(g,a,.67,b,.18,.031,0x695d50)
    return g
}
