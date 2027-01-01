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
const review=read(join(base,'逐集复核.md'))
const rows=review.split('\n').filter(l=>l.startsWith('| <a id="review-'))
const statuses=new Map(['已验','部分','待做','待观察'].map(k=>[k,0]))
const videos=new Set()
const followups=new Map([[8,[9,13,18,24,25,34,40]],[9,[10,11,12,14,15,21,22,39]],
    [10,[16,28,32,33,47,48,50]],[11,[42]]])
assert.equal(rows.length,50)
for(let i=1;i<=50;i++) {
    const id=String(i).padStart(2,'0')
    assert.ok(existsSync(join(base,'research',id+'.md')))
    assert.ok(outline.includes('id="lesson-'+id+'"'))
    const row=rows[i-1],notes=read(join(base,'research',id+'.md'))
    assert.ok(row.includes('id="review-'+id+'"') && row.includes('](research/'+id+'.md)'),row)
    const [,url,video,seconds]=row.match(/\((https:\/\/www\.youtube\.com\/watch\?v=([\w-]+)&t=(\d+)s)\)/)??[]
    assert.ok(url && notes.includes('('+url+')'),id+' 复核时间点未对应原笔记')
    const time=[Math.floor(+seconds/60),+seconds%60].map(n=>String(n).padStart(2,'0')).join(':')
    assert.ok(row.includes('['+time+']('+url+')'))
    videos.add(video)
    const status=row.match(/\*\*([^*]+)\*\*/)?.[1]
    assert.ok(statuses.has(status))
    statuses.set(status,statuses.get(status)+1)
    const lesson=outline.split('\n').find(l=>l.includes('id="lesson-'+id+'"'))
    for (const [n,ids] of followups) if (ids.includes(i)) {
        assert.ok(lesson.includes('](#m'+n+')') && row.includes('[M'+n+' '),id+' 缺少深化阶段')
    }
    assert.ok(lesson.includes('['+status+'](逐集复核.md#review-'+id+')'))
    const source=row.match(/\((game\/(?:src|tools)\/[^)]+)\)/)?.[1]
    assert.ok(source && lesson.includes('('+source+')'),id+' 大纲应指向当前源码')
}
assert.equal(videos.size,50)
for (const [status,n] of statuses) assert.ok(review.includes('| '+status+' | '+n+' |'),status+' 讲数应为 '+n)
console.log('原片时间点与工程入口通过',Object.fromEntries(statuses))
for(let i=0;i<=11;i++) {
    assert.ok(existsSync(join(base,'game','guide','M'+i+'.md')))
    assert.ok(outline.includes('id="m'+i+'"'))
}
console.log('课程导航通过 · '+files.length+' 篇 Markdown、'+count+' 个本地链接、50 集、M0–M11')
