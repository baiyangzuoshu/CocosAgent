// 三种容量和两种壶嘴共用一个 96 × 96 取景框。尺寸只依赖配件编号。
import { writeFileSync,readFileSync } from 'node:fs'
const shapes=[]
for(let level=0;level<3;level++) for (const wide of [false,true]) {
    const y=45-level*6
    const color=['#4d9d8d','#3d87ab','#5163a1'][level]
    shapes.push('<g transform="translate('+((level*2+Number(wide))%3*96)+' '+(level*2+Number(wide)>=3?96:0)+')">'+
        '<rect x="4" y="4" width="88" height="88" rx="17" fill="#fff6d9"/>'+
        '<path d="M32 60 C3 72 5 22 35 47 M31 '+(y+5)+' Q41 7 55 '+(y+6)+' M49 68 L76 36" fill="none" stroke="#286256" stroke-width="8"/>'+
        '<rect x="25" y="'+y+'" width="36" height="'+(78-y)+'" rx="8" fill="'+color+'"/>'+
        '<rect x="24" y="'+(y-1)+'" width="38" height="6" rx="3" fill="#71c6a5"/>'+
        '<path d="M32 '+(y+10)+' V69" stroke="#bdf5dd" stroke-linecap="round" stroke-width="4"/>'+
        '<path d="'+(wide?'M61 30 L70 43 L79 48 L86 39 L70 23Z':'M68 31 L78 41 L84 35 L74 25Z')+'" fill="#efaa32"/>'+
        '</g>')
}
const text='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 288 192">\n'+shapes.join('\n')+'\n</svg>\n'
const output=new URL('../guide/cans.svg',import.meta.url)
if(process.argv[2]==='--check') {
    if (readFileSync(output,'utf8')!==text) throw Error('水壶图标需重新生成')
} else writeFileSync(output,text)
