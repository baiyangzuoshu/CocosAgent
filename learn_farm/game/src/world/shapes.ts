import { Geometry, tone, type P } from './mesh'
import { illuminate,projectShade } from './light'

export interface Style {smooth:boolean,projected:boolean,shadow:boolean}

// 用完整模型的平行投影求外轮廓。静态平面接收阴影，和接触椭圆使用同一批次。
export function silhouette(g:Geometry,start:number,floor:number,color:number) {
    const points:P[]=[]
    for(let i=start;i<g.positions.length;i+=3)
        points.push(projectShade([g.positions[i],g.positions[i+1],g.positions[i+2]],floor))
    points.sort((a,b)=>a[0]-b[0] || a[2]-b[2])
    function side() {
        const edge:P[]=[]
        for(const p of points) {
            while(edge.length>1) {
                const [a,b]=edge.slice(-2)
                if ((b[0]-a[0])*(p[2]-a[2])>(b[2]-a[2])*(p[0]-a[0])) break
                edge.pop()
            }
            edge.push(p)
        }
        edge.pop()
        return edge
    }
    const lower=side()
    points.reverse()
    g.face(color,...lower,...side())
}

// 造景只用局部随机流，重绘一块田不会改变其它地块的草叶，也不会消耗经营层的随机数。
export function noise(seed: number) {
    return () => {
        seed = (Math.imul(1664525,seed) + 1013904223) >>> 0
        return seed / 4294967296
    }
}
export const tau = Math.PI * 2
export function oval(x:number, y:number, z:number, w:number, d:number, count=9, offset=0): P[] {
    return Array.from({length:count},(_,i) => {
        const a = i*tau/count + offset
        return [x+w*Math.cos(a),y,z+d*Math.sin(a)]
    })
}
export function join(g:Geometry, low:P[], high:P[], c:number, light=.15) {
    for (let i=0;i<low.length;i++) {
        const j=(i+1)%low.length
        const dx=low[j][0]-low[i][0], dz=low[j][2]-low[i][2]
        const k = (-dz*.83-dx*.56) / (Math.hypot(dx,dz)||1)
        g.face(tone(c,1-light+light*k), low[i],low[j],high[j],high[i])
    }
}

export function post(g:Geometry, x:number,y:number,z:number,r:number,h:number,c:number, top=r, n=8) {
    const a=oval(x,y,z,r,r,n), b=oval(x,y+h,z,top,top,n)
    join(g,a,b,c,.18)
    g.face(tone(c,1.1), ...b)
}

// 椭球由三圈错开的切面组成。叶冠、石块和鹅卵石共用此几何。
export function blob(g:Geometry,x:number,y:number,z:number,w:number,h:number,d:number,c:number,n=7) {
    const start=g.positions.length/3,first=g.indices.length
    const phase = x*31+z*5
    const a=oval(x,y-.72*h,z,w*.68,d*.68,n,phase)
    const b=oval(x,y-.03*h,z,w,d,n,phase+.21)
    const e=oval(x-.06*w,y+.69*h,z+.04*d,w*.71,d*.71,n,phase+.35)
    join(g,a,b,tone(c,.85),.2)
    join(g,b,e,c,.14)
    g.face(tone(c,.64), ...a)
    for(let i=0;i<n;i++) {
        const k=.5-.5*Math.cos(phase+.35+(i+.5)*tau/n)
        g.face(tone(c,1+.10*k),e[i], e[(i+1)%n],[x-.14*w,y+h,z])
    }
    if (g.smooth) illuminate(g,start,first,[x,y,z])
}

export function beam(g:Geometry,a:P,b:P,r:number,c:number) {
    const len=Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2])
    if (!len) return
    const x=(b[0]-a[0])/len,y=(b[1]-a[1])/len,z=(b[2]-a[2])/len
    const q=Math.hypot(x,z)
    const u=q?z/q:1, v=q?-x/q:0
    function edge([x0,y0,z0]:P): P[] {
        return [[1,1],[1,-1],[-1,-1],[-1,1]].map(([i,j])=>
            [x0+r*(u*i+v*y*j),y0+r*q*j,z0+r*(v*i-u*y*j)])
    }
    const s=edge(a), t=edge(b)
    for(let i=0;i<4;i++){
        const j=(i+1)%4
        g.face(tone(c,[.76,.59,.87,1][i]),s[i],s[j],t[j],t[i])
    }
    g.face(c,...s)
    g.face(c,...t)
}

export function tuft(g:Geometry,x:number,y:number,z:number,s:number,c:number) {
    for (const k of [-1,0,1]) {
        const a=x+k*s*.29, b=z+Math.cos(x*6+k*3)*s*.19
        g.face(tone(c,.90+k*.09),[a-.20*s,y,b],[a+.20*s,y,b+.11*s],
            [a+(.18+k*.45)*s,y+s*(1-.24*Math.abs(k)),b-.23*s])
    }
}
