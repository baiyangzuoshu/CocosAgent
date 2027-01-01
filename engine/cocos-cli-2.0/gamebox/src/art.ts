// 封面只使用本地矢量绘制。子游戏目录在点击之前无需下载。
type Draw = CanvasRenderingContext2D
const ink = '#292840'
export function panel(c:Draw,x:number,y:number,w:number,h:number,r:number,color:string) {
    c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=color;c.fill()
}
export function words(c:Draw,s:string,x:number,y:number,size:number,color:string,weight=700,width=1000) {
    c.fillStyle=color
    c.font=weight+' '+size+'px system-ui, "Microsoft YaHei", sans-serif'
    c.textBaseline='middle'
    c.fillText(s,x,y,width)
}
const palette:Record<string,string[]> = {
    'honey-guard':['#124742','#1d9b72','#a5df78'],'car':['#3265db','#47b3f5','#aceef5'],
    'color-block-jam':['#5441be','#9474f4','#e9b4ff'],'link-up':['#ff805a','#ffa066','#ffde92'],
    'happy-life':['#238bab','#62cccd','#ffeb9b']
}
export function art(c:Draw,id:string,x:number,y:number,w:number,h:number,wide:boolean) {
    const colors = palette[id] || ['#3d46a1','#676be4','#70dddf']
    c.save()
    c.translate(x,y)
    c.beginPath()
    c.roundRect(0,0,w,h,wide?21:16)
    c.clip()
    const grad = c.createLinearGradient(0,h,w,0)
    colors.forEach((color,i)=>grad.addColorStop(i*.5,color))
    c.fillStyle=grad;c.fillRect(0,0,w,h)
    const unit = Math.min(h/244,w/(wide?620:390))
    c.translate(w*(wide?.755:.5),h*.5);c.scale(unit,unit)
    const path = (d:string,color:string,stroke='',n=5)=>{
        const p=new Path2D(d)
        c.fillStyle=color;c.fill(p)
        if(stroke){c.strokeStyle=stroke;c.lineWidth=n;c.stroke(p)}
    }
    const dot = (x:number,y:number,a:number,b:number,color:string,r=0)=>{
        c.fillStyle=color;c.beginPath();c.ellipse(x,y,a,b,r,0,Math.PI*2);c.fill()
    }
    const at = (x:number,y:number,r:number,run:()=>void)=>{
        c.save();c.translate(x,y);c.rotate(r);run();c.restore()
    }
    c.lineJoin='round';c.lineCap='round'
    for(let j=0;j<19;j++) at(0,0,j*.331,()=>path('M0 0 L700 -17 L700 51Z','#fff2'))
    if(id==='honey-guard') {
        for(let side of [-1,1]) for(let i=0;i<13;i++) {
            dot(side*(280-i*18),129+23*Math.cos(i),34,67,['#115554','#1d7860','#60af64','#116453'][i%4],side*.65)
            dot(side*(230-i*9),-137-32*Math.cos(i),23,53,['#277854','#277f52','#88c55c'][i%3],side*.52)
        }
        for(let k of [-136,139,214,-210]) at(k,78+24*Math.cos(k),k,()=>{
            for(let j=0;j<6;j++)dot(Math.cos(j*1.047)*14,Math.sin(j*1.047)*14,10,10,'#fff7ce')
            dot(0,0,10,10,'#ffab39')
        })
        at(0,-6,-.13,()=>{
            path('M-24 50 Q-87 65 -116 39 L-104 70 L-137 82 Q-58 109 -4 62','#ed6446','#8d3e36',4)
            for(let sign of [-1,1]) {
                dot(sign*78,9,28,58,'#ddffff',sign*.95)
                dot(sign*90,44,35,18,'#9ee4ec',sign*.36)
                dot(sign*28,61,13,29,'#4d3434',-sign*.28)
            }
            dot(0,38,53,51,'#573835')
            dot(0,32,53,44,'#f6ab33')
            path('M-51 38Q0 70 51 38L48 57Q0 87 -48 57Z','#5b3833')
            dot(0,-15,75,76,'#523331')
            dot(0,-18,70,69,'#ffb833')
            dot(0,-8,59,51,'#ffe59b')
            for(let sign of [-1,1]){
                dot(28*sign,-10,9,15,'#4d3031');dot(28*sign-2,-15,3.3,4,'white')
                dot(43*sign,9,11,6,'#ff9375')
                dot(58*sign,50,15,19,'#513739',sign*.45)
                dot(51*sign,-80,7,23,'#483337',-sign*.45)
                dot(61*sign,-99,10,10,'#4a3432')
            }
            path('M-10 4Q0 19 11 4Q0 10 -10 4','#582e36','#582e36',3)
            path('M-30 -74L-42 -107L-16 -96L-3 -118L14 -96L37 -108L28 -74Z','#ffdc50','#9c5724',4)
            dot(-3,-90,6,8,'#f56454')
        })
    } else if(id==='car') {
        for(let k=-250;k<320;k+=72)dot(k,-10,52,35,'#ecfcffb5')
        path('M-500 12 L500 -15 V180 H-500Z','#405795')
        for(let k=-340;k<400;k+=116)panel(c,k,73,73,10,4,'#fffdd3')
        at(0,-1,-.095,()=>{
            path('M-134 33L-111 -11L-67 -21Q-34 -92 7 -82L63 -79Q94 -75 119 -8L142 11L142 54L-139 54Z','#ffab28',ink,7)
            path('M-54 -18Q-28 -69 0 -67H56Q81 -66 99 -21Z','#295394',ink)
            path('M-37 -26L5 -62H25L-14 -26Z','#a4ecff')
            panel(c,-135,31,270,28,9,'#ee6437')
            panel(c,-108,-9,143,31,14,'#ffdd57')
            for(let i of [-85,88]){dot(i,53,34,36,ink);dot(i,53,18,20,'#bbc5d5');dot(i,53,8,9,'#717498')}
            panel(c,-132,3,35,18,8,'#fffce2')
            panel(c,-20,34,47,13,6,ink)
            for(let i of [10,63]) {dot(i,-40,6,11,ink);dot(i,-43,2,3,'white')}
        })
    } else if(id==='happy-life') {
        dot(98,-50,43,43,'#fff597')
        dot(-108,113,250,117,'#73aa4c');dot(139,100,279,77,'#a3d858')
        path('M-178 160L28 52L70 53L-26 160Z','#ffdd89')
        for(let i of [-142,-92,118,150]) {
            panel(c,i,3,10,67,5,'#915139');dot(i+4,-5,33,48,'#2c9366');dot(i-2,-16,28,35,'#70be5a')
        }
        panel(c,-68,-23,145,97,5,'#fff2b5');panel(c,40,-82,23,64,2,'#a9593b')
        path('M-93 -21L2 -96L99 -21L90 -8L3 -72L-85 -7Z','#e45136','#914733')
        path('M-74 -18L2 -76L75 -19Z','#fff2b5')
        panel(c,-41,9,40,65,5,'#a35738');panel(c,18,6,40,40,4,'#61b3c9')
        panel(c,14,24,48,5,2,'white');panel(c,35,4,5,44,2,'white')
        for(let i=0;i<25;i++)dot(55+i*8,86+24*Math.sin(i*14),5,4,i%2?'#ffe561':'#fff')
    } else if(id==='link-up') {
        for(let i of [-1,1]) at(76*i,0,i*.19,()=>{
            panel(c,-65,-60,130,136,26,'#d86347')
            panel(c,-65,-70,130,135,26,'#fff5d2')
            const fur=i<0?'#74d2c4':'#ffb04f'
            path('M-45 3 L-41 -46 L-12 -29 H12 L41 -46 L45 3Z',fur)
            dot(0,6,46,38,fur)
            for(let q of [-1,1]) {dot(19*q,0,5,8,ink);dot(28*q,14,8,5,'#ff9078')}
            dot(0,8,6,5,ink)
            path('M-9 16Q0 25 9 16','#fff5d2',ink,3)
        })
    } else {
        at(0,0,-.2,()=>{
            for(const [x,y,w,h,col,shade] of [[-117,-80,64,129,'#ffbe35','#d77424'],[-45,-80,158,59,'#3ce0c0','#2999bb'],[-45,-11,70,94,'#ff707d','#c02c67'],[35,-11,78,94,'#72b7ff','#3263bc']] as [number,number,number,number,string,string][]) {
                panel(c,x,y+10,w,h,13,shade);panel(c,x,y,w,h,13,col);panel(c,x+7,y+5,w-14,8,4,'#ffffff64')
                const a=x+w/2,b=y+h/2
                at(a,b,h>w?-1.57:0,()=>path('M-17 -5H1V-14L18 0 1 14V5H-17Z','white'))
            }
        })
    }
    for(let j=0;j<12;j++) at((j%2?1:-1)*(126+(j*47)%160),Math.sin(j*9)*99,j*.23,()=>{
        const n=j%3?.74:1.4
        c.scale(n,n)
        path('M0 -13Q1 -1 10 0Q1 1 0 13Q-1 1 -10 0Q-1 -1 0 -13','#fffadd')
    })
    c.restore()
    if(wide) {
        c.save();c.beginPath();c.roundRect(x,y,w,h,21);c.clip()
        const fade=c.createLinearGradient(x,0,x+w*.64,0)
        fade.addColorStop(0,colors[0]);fade.addColorStop(.84,colors[0]+'d8');fade.addColorStop(1,colors[0]+'00')
        c.fillStyle=fade;c.fillRect(x,y,w,h);c.restore()
    }
}
