// 统一正交相机下的微型三维模型。输出透明像素，可同时交给 Canvas 和离线导出工具。
type Point=[number,number,number]
type Triangle={v:Point[],rgb:number,part:string}
export function canIcon(level:number,wide:boolean,size=96) {
    if (![0,1,2].includes(level) || size<32) throw Error('水壶型号或画框无效')
    const faces:Triangle[]=[]
    const body=[0x29917a,0x2677a8,0x65519d][level],trim=0xe9a63f
    const h=.95+level*.19
    function tube(a:Point,b:Point,r:number,r2:number,color:number,part:string) {
        // 每段轴线位于 XY 平面，用其垂线和 Z 轴生成两圈截面。
        const dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy)
        function ring([x,y,z]:Point,radius:number,i:number):Point {
            const angle=i*Math.PI/8,u=Math.cos(angle)*radius
            return [x-u*dy/len,y+u*dx/len,z+radius*Math.sin(angle)]
        }
        for(let i=0;i<16;i++) {
            const p=ring(a,r,i),q=ring(a,r,i+1),s=ring(b,r2,i),t=ring(b,r2,i+1)
            const k=.82+.23*Math.cos(i*Math.PI/8-1.05)
            const channel=(v:number)=>Math.min(255,Math.round((v&255)*k))
            const rgb=channel(color>>16)*65536+channel(color>>8)*256+channel(color)
            for(const v of [[p,q,t],[p,t,s],[a,p,q],[b,s,t]]) faces.push({v,rgb,part})
        }
    }
    tube([0,0,0],[0,h,0],.61,.56,body,'壶身')
    tube([0,.03,0],[0,.11,0],.63,.63,0x214c4b,'底座')
    tube([0,h-.08,0],[0,h+.04,0],.6,.6,trim,'包边')
    tube([0,h+.04,0],[0,h+.05,0],.47,.47,0x203c45,'开口')
    for (let j=0;j<2;j++) {
        function arc(i:number):Point {
            const t=i*Math.PI/10
            return j?[-.46-.54*Math.sin(t),h*(.51+.34*Math.cos(t)),0]:
                [.43*Math.cos(t),h+.44*Math.sin(t),0]
        }
        for(let i=0;i<10;i++)tube(arc(i),arc(i+1),.075,.075,j?body:trim,'提手')
    }
    tube([.42,.24,0],[1.25,1.14,0],.19,.096,body,'壶颈')
    tube([1.22,1.11,0],[1.38,1.28,0],.1,wide?.31:.138,trim,'壶嘴')
    tube([1.38,1.28,0],[1.41,1.31,0],wide?.28:.115,wide?.28:.115,0xffe199,'筛面')
    const min=[Infinity,Infinity],max=[-Infinity,-Infinity]
    for(const v of new Set(faces.flatMap(f=>f.v))) {
        const [x,y,z]=v,u=.88*x-.475*z,w=.475*x+.88*z
        v[0]=u;v[1]=-.94*y+.341*w;v[2]=.341*y+.94*w
        for(let i=0;i<2;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i])}
    }
    const scale=.84*size/Math.max(max[0]-min[0],max[1]-min[1])
    const pixels=new Uint8ClampedArray(size*size*4),depth=new Float64Array(size*size).fill(-Infinity)
    const owners=new Array<string>(size*size)
    for(const {v,rgb,part} of faces) {
        const [a,b,c]=v.map(p=>[(p[0]-(min[0]+max[0])/2)*scale+size/2,
            (p[1]-(min[1]+max[1])/2)*scale+size/2,p[2]])
        const det=(b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1])
        if(Math.abs(det)<1e-9) continue
        for(let y=Math.floor(Math.min(a[1],b[1],c[1]));y<Math.max(a[1],b[1],c[1]);y++)
            for(let x=Math.floor(Math.min(a[0],b[0],c[0]));x<Math.max(a[0],b[0],c[0]);x++) {
                const dx=x+.5-a[0],dy=y+.5-a[1],index=y*size+x
                const s=(dx*(c[1]-a[1])-dy*(c[0]-a[0]))/det
                const t=(dy*(b[0]-a[0])-dx*(b[1]-a[1]))/det
                if (s<0 || t<0 || s+t>1) continue
                const z=(1-s-t)*a[2]+s*b[2]+t*c[2]
                if(z<=depth[index]) continue
                depth[index]=z
                owners[index]=part
                pixels.set([rgb>>16,rgb>>8&255,rgb&255,255],4*index)
            }
    }
    return {pixels,owners}
}
