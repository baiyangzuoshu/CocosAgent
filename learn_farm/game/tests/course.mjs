import { existsSync,readFileSync,readdirSync } from 'node:fs'
import { dirname,resolve,join } from 'node:path'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'

const base=fileURLToPath(new URL('../../',import.meta.url))
function list(dir) {
    return readdirSync(dir,{withFileTypes:true}).flatMap(x=>{
        const path=join(dir,x.name)
        if (x.isDirectory()) return ['.cocos','dist','.git','node_modules'].includes(x.name)?[]:list(path)
        return path.endsWith('.md')?[path]:[]
    })
}
const files=list(base)
const read=path=>readFileSync(path,'utf8')
let count=0
for (const file of files) {
    for (const [,raw] of read(file).matchAll(/\]\(([^)]+)\)/g)) {
        if (/^\w+:/.test(raw)) continue
        const [href,id]=raw.split('#')
        const path=href?resolve(dirname(file),decodeURIComponent(href)):file
        assert.ok(existsSync(path),file+' -> '+href)
        if (id && /^[a-z0-9-]+$/.test(id) && path.endsWith('.md')) {
            const md=read(path)
            assert.ok(md.includes('id="'+id+'"') || md.split('\n').some(l=>l.startsWith('#') &&
                l.replace(/^#+\s*/,'').trim().toLowerCase().replaceAll(' ','-')===id),file+' -> '+raw)
        }
        count++
    }
}
const outline=read(join(base,'课程大纲.md'))
for(let i=1;i<=50;i++) {
    const id=String(i).padStart(2,'0')
    assert.ok(existsSync(join(base,'research',id+'.md')))
    assert.ok(outline.includes('id="lesson-'+id+'"'))
}
for(let i=0;i<=7;i++) assert.ok(existsSync(join(base,'game','guide','M'+i+'.md')))
console.log('课程导航通过 · '+files.length+' 篇 Markdown、'+count+' 个本地链接、50 集、M0–M7')
