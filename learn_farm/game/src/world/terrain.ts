import type { Game } from '../app/game'
import { column,row } from '../farm/plots'
import { fixtures } from './fixtures'
import { Geometry, tone, type P } from './mesh'
import { join, noise, tuft } from './shapes'

function corners(x:number,y:number,z:number,r:number,cut:number):P[] {
    const d=r-cut
    return [[x+d,y,z+r],[x-d,y,z+r],[x-r,y,z+d],[x-r,y,z-d],
        [x-d,y,z-r],[x+d,y,z-r],[x+r,y,z-d],[x+r,y,z+d]]
}

// 连续底面封住倒角。草地和耕地的逻辑面都在 y=0，犁沟仅用于表现。
export function terrain(field:Game) {
    const g=new Geometry()
    g.box(4,-.17,4,8.04,.105,8.04,0x6a9144)
    if (field.data.land.extended) g.box(9,-.17,3.5,2.04,.105,3.04,0x769449)
    for(let i=0;i<field.limit;i++) {
        const x=column(i)+.5,z=row(i)+.5
        const wet=1-.09*(field.data.land.beds[i]?.water??0)
        fixtures(g,field,i)
        const soil=field.soil.has(i),rand=noise(541+i*321)
        const c=soil ? 0x9d5b36 : tone((i+row(i))%2 ? 0xb2d856 : 0xa9d052, .98+.04*rand())
        const a=corners(x,-.085,z,.5,.017), b=corners(x,-.025,z,.498,.026), t=corners(x,0,z,.468,.048)
        join(g,a,b,soil?0x894627:0x7dab43)
        join(g,b,t,c,.095)
        g.face(c,...t)
        if (soil) {
            for (let j=0;j<4;j++) {
                const u=x+(j-1.5)*.224
                const ridge=corners(u,.014,z,.1,.035)
                for (const p of ridge) p[2]=z+(p[2]-z)*4.22
                const top=ridge.map(([a,_,b]):P=>[u+(a-u)*.53,.063,z+(b-z)*.91])
                join(g,ridge,top,tone(0xc37740,wet),.21)
                g.face(tone(0xd78c52,wet*(.90+.1*rand())),...top)
                for (let n=0;n<4;n++) {
                    const v=z+(rand()-.5)*.61
                    g.box(u+(rand()-.5)*.05,.063,v,.03,.013,.03,n%2?0xb66539:0xe29b59)
                }
            }
        } else {
            for(let j=0;j<5;j++) {
                const u=x+(rand()-.5)*.81,v=z+(rand()-.5)*.81
                g.face(tone(c,j%2?1.07:.94),[u-.05,.003,v],[u+.05,.003,v+.02],[u,.003,v+.055])
                if(j===0 || (j===1 && rand()>.46)) tuft(g,u,.002,v,.07+rand()*.08,0x97c947)
            }
        }
    }
    return g
}

export function rim(hover=false) {
    const g=new Geometry(), y=hover?.078:.085
    const ring=(r:number,dy:number)=>corners(0,y+dy,0,r,.075)
    const outer=ring(.508,0), inner=ring(hover?.482:.448,0)
    join(g,ring(.508,-.052),outer,hover?0xc9e684:0xd88f24,0)
    join(g,outer,inner,hover?0xfaffbd:0xfff47a,0)
    if(!hover){
        for(const x of [-1,1])for(const z of [-1,1]){
            g.box(x*.392,y,z*.491,.215,.035,.078,0xffffec)
            g.box(x*.491,y,z*.392,.078,.035,.215,0xffffec)
        }
    }
    return g
}
