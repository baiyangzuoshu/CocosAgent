import { readFileSync,writeFileSync } from 'node:fs'
import { canIcon } from '../src/content/watercan.ts'
import assert from 'node:assert/strict'

// 逐行合并同色像素，保留透明外缘。深度测试发生在投影之后、导出之前。
const shapes=[]
const unique=new Set()
for(let i=0;i<6;i++) {
    const {pixels,owners}=canIcon(i>>1,!!(i%2))
    for(const key of ['壶身','提手','壶颈','壶嘴','筛面']) assert.ok(owners.includes(key),i+' 缺少 '+key)
    const paths=new Map()
    const data=new Uint32Array(pixels.buffer)
    for(let y=0;y<96;y++) for(let x=0;x<96;) {
        const offset=96*y+x,v=data[offset]
        if(!v) {x++;continue}
        assert.ok(x>=7 && y>=7 && x<89 && y<89)
        let width=1
        while(x+width<96 && data[offset+width]===v) width++
        assert.ok(x+width<=89)
        const fill=Buffer.from(pixels.slice(offset*4,offset*4+3)).toString('hex')
        paths.set(fill,(paths.get(fill)||'')+'M'+x+' '+y+'h'+width+'v1h-'+width+'z')
        x+=width
    }
    const body=Array.from(paths,([k,d])=>'<path fill="#'+k+'" d="'+d+'"/>').join('')
    unique.add(body)
    shapes.push('<g transform="translate('+i%3*96+' '+Math.floor(i/3)*96+')">'+body+'</g>')
}
assert.equal(unique.size,6)
const text='<svg shape-rendering="crispEdges" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 288 192">\n'+shapes.join('\n')+'\n</svg>\n'
const output=new URL('../guide/cans.svg',import.meta.url)
if(process.argv[2]==='--check') {
    if (readFileSync(output,'utf8')!==text) throw Error('水壶图标需重新生成')
} else writeFileSync(output,text)
