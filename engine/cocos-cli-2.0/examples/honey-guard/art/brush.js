// Painter units are logical pixels. Every stamp, including its rim lighting, is built from paths.
const drawings={},pi=Math.PI,ink='#412736',bark='#552e22',gold='#ffba25',milk='#fff7c7'
let g,seed
function sheet(key,w,h,paint,scale=2){drawings[key]={w,h,paint,scale}}
function bake(key){
    const {w,h,paint,scale}=drawings[key],canvas=document.createElement('canvas')
    canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale)
    g=canvas.getContext('2d');g.scale(canvas.width/w,canvas.height/h);g.lineJoin=g.lineCap='round'
    seed=879671+key.length*31
    paint(w,h)
    return /^field\d+$/.test(key)&&Number(key.slice(5))>=3
        ?canvas.toDataURL('image/jpeg',.91):canvas.toDataURL()
}
function rnd(a=0,b=1){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return a+(seed/4294967296)*(b-a)}
function pick(list){return list[Math.floor(rnd()*list.length)]}
function at(x,y,s,fn,r=0,sy=s){g.save();g.translate(x,y);g.rotate(r);g.scale(s,sy);fn();g.restore()}
function grad(y,h,...colors){
    const f=g.createLinearGradient(0,y,0,y+h)
    colors.forEach((c,i)=>f.addColorStop(i/(colors.length-1),c))
    return f
}
function glow(x,y,r,c,b='transparent'){
    const f=g.createRadialGradient(x,y,0,x,y,r);f.addColorStop(0,c);f.addColorStop(1,b)
    oval(x,y,r,r,f)
}
function shape(p,c,l,w=3){
    if(c){g.fillStyle=c;g.fill(p)}
    if(l&&w){g.strokeStyle=l;g.lineWidth=w;g.stroke(p)}
    return p
}
function path(d,c,l,w){return shape(new Path2D(d),c,l,w)}
function oval(x,y,a,b,c,l,w,r=0){const p=new Path2D();p.ellipse(x,y,a,b,r,0,2*pi);return shape(p,c,l,w)}
function dot(x,y,a,c,l,w){return oval(x,y,a,a,c,l,w)}
function box(x,y,a,b,r,c,l,w){const p=new Path2D();p.roundRect(x,y,a,b,r);return shape(p,c,l,w)}
function line(x,y,a,b,c,w){return path('M'+x+' '+y+'L'+a+' '+b,null,c,w)}
function poly(pts,c,l,w){return path('M'+pts.map(pt=>pt.join(' ')).join('L')+'Z',c,l,w)}
function star(x,y,r,c=milk,stroke,width,n=4){
    poly(Array.from({length:n*2},(_,i)=>{const a=pi*i/n-pi/2,s=i%2?r*(n===4?.27:.5):r;return [x+Math.cos(a)*s,y+Math.sin(a)*s]}),c,stroke,width)
}
function leaf(x,y,s,r,c,h,l='#295033'){
    at(x,y,s,()=>{
        path('M0 1Q-27 -5 -4 -34 Q17 -11 0 1Z',c,l,2)
        path('M-1 -1Q-15 -8 -5 -30 Q-7 -10 -1 -1',h)
        path('M0 1L-3 -21',null,l,1.4)
    },r)
}
function eyes(x,y,s=1){
    at(x,y,s,()=>{
        for(const i of [-1,1]){
            oval(10*i,0,3.7,5.4,'#321f29')
            dot(10*i-1,-2,1.35,'white')
            oval(15*i,6,4,2.3,'#fe746d')
        }
        path('M-3 3Q0 7 3 3',null,ink,1.8)
    })
}
function coin(x,y,s=1){
    at(x,y,s,()=>{
        dot(0,2,19,'#be660a','#542c1d',3)
        dot(0,-1,18,grad(-18,34,'#fff899','#ffb00f'),'#7b340b',2)
        dot(0,-1,12,'#f19212','#ffe161',2)
        poly([[0,-11],[7,-1],[0,9],[-7,-1]],'#fff375','#dc7605',1.5)
        path('M-14 -6 Q-10 -16 -2 -15',null,'#ffffdb',2.8)
    })
}
function plank(x,y,w,h,r,colors=['#ae683a','#804224','#582817'],l='#381f1c'){
    box(x,y+3,w,h,r,'#462419',l,4)
    const p=box(x,y,w,h-3,r,grad(y,h,...colors),l,4)
    g.save();g.clip(p)
    for(let i=0;i<h/6;i++){
        const a=rnd(x-15,x+w),b=rnd(y,y+h)
        path('M'+a+' '+b+' q38 -5 75 0t85 0',null,'#38160430',rnd(1,3))
    }
    g.restore()
    box(x+3,y+3,w-6,h-10,r-2,null,'#ffdf885e',2.6)
}
function stud(x,y){dot(x,y+1,5,'#522817');dot(x,y,3.7,'#d09048');dot(x-1,y-1,1.6,'#ffe593')}
function honey(x,y,s){
    at(x,y,s,()=>{
        for(const j of [-1,1])oval(j*7,-8,5.8,8,'#d5ffff','#38403e',1.5,j*.7)
        oval(0,0,14,10,'#ffbd28','#412737',2.3)
        path('M-5 -8 Q-9 0 -4 8 M1 -9 Q-1 0 3 8',null,'#5a3223',4)
        dot(9,-2,1.7,ink)
    })
}
