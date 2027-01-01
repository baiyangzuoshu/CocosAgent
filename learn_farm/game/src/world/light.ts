type Point=[number,number,number]
type Surface={positions:number[],colors:number[],indices:number[]}
const dot=(a:Point,b:Point)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
function unit(p:Point):Point {
    const n=Math.hypot(...p)||1
    return [p[0]/n,p[1]/n,p[2]/n]
}
const sun=unit([-.58,1,.36])
// 定向光平行投到地面，世界坐标与观察镜头独立。
export function projectShade([x,y,z]:Point,floor:number):Point {
    const length=(y-floor)/sun[1]
    return [x-length*sun[0],floor,z-length*sun[2]]
}
export function swayVertices(positions:number[],phase:number|undefined) {
    if (phase===undefined) return positions
    const v=positions.slice()
    for(let i=0;i<v.length;i+=3) {
        const weight=Math.max(0,v[i+1]-.12)
        v[i]+=Math.sin(phase+v[i+2]*.87+v[i]*.43)*weight*.056
    }
    return v
}
// 只对单片叶子或单个树冠共享法线。双面叶片统一朝上，树冠法线朝外。
export function illuminate(g:Surface,start:number,first:number,center?:Point) {
    const v=g.positions,c=g.colors,tri=g.indices
    const groups=new Map<string,Point>(),normals:Point[]=[]
    for(let i=start;i<v.length/3;i++) {
        const key=v.slice(i*3,i*3+3).join(',')
        const n=groups.get(key)??[0,0,0]
        groups.set(key,n)
        normals[i-start]=n
    }
    for(let i=first;i<tri.length;i+=3) {
        const a=tri[i]*3,b=tri[i+1]*3,d=tri[i+2]*3
        const x=v[b]-v[a],y=v[b+1]-v[a+1],z=v[b+2]-v[a+2]
        const u=v[d]-v[a],w=v[d+1]-v[a+1],h=v[d+2]-v[a+2]
        const n:Point=[y*h-z*w,z*u-x*h,x*w-y*u]
        const sign=(center?dot(n,[v[a]-center[0],v[a+1]-center[1],v[a+2]-center[2]]):n[1])<0?-1:1
        for (let k=0;k<3;k++) {
            const q=normals[tri[i+k]-start]
            for(let j=0;j<3;j++) q[j]+=n[j]*sign
        }
    }
    // 同一点原来各面的色差会使法线插值失效，先以共享的基色计算漫反射。
    const colors=new Map<Point,number[]>()
    normals.forEach((n,i)=>{
        const sum=colors.get(n)??[0,0,0,0]
        for(let k=0;k<3;k++)sum[k]+=c[4*(i+start)+k]
        sum[3]++
        colors.set(n,sum)
    })
    normals.forEach((n,i)=>{
        const sum=colors.get(n)!,light=.77+.48*Math.max(0,dot(unit(n),sun))
        for(let k=0;k<3;k++) c[4*(i+start)+k]=Math.min(255,Math.round(sum[k]*light/sum[3]))
    })
}
