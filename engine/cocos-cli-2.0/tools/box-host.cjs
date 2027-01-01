'use strict'
const fs = require('node:fs')
const path = require('node:path')
const {home,walk,directory,sha,check}=require('./common.cjs')
const {compile}=require('./compiler.cjs')
const {serve}=require('./server.cjs')
const read=name=>fs.readFileSync(path.join(home,name))
async function lobby() {
    const tmp=directory(path.join(home,'.local'))
    const root=fs.mkdtempSync(path.join(tmp,'lobby-'))
    try{
        fs.mkdirSync(path.join(root,'src'))
        for(const file of walk(path.join(home,'gamebox/src')))fs.writeFileSync(path.join(root,'src',file),read('gamebox/src/'+file))
        fs.writeFileSync(path.join(root,'src/engine.d.ts'),read('packages/runtime/engine.d.ts'))
        fs.writeFileSync(path.join(root,'tsconfig.json'),read('templates/portrait/tsconfig.json'))
        fs.writeFileSync(path.join(root,'cocos.json'),JSON.stringify({runtime:'builtin-web'}))
        return (await compile(root,false,new Map())).code
    }finally{
        check(path.dirname(root)===tmp && /^lobby-[a-zA-Z0-9]{6}$/.test(path.basename(root)),'UNSAFE_PATH','临时路径异常')
        fs.rmSync(root,{recursive:true,force:true,maxRetries:3})
    }
}
async function host(snapshot,engine) {
    const games=[], files=new Map()
    for(const [id,item] of snapshot.packages){
        games.push(item.game)
        for(const [name,bytes] of item.files)files.set('games/'+item.game.sha256+'/'+id+'/'+name,bytes)
    }
    games.sort((a,b)=>['honey-guard','car','link-up','color-block-jam','happy-life'].indexOf(a.id)-
        ['honey-guard','car','link-up','color-block-jam','happy-life'].indexOf(b.id))
    const index={schema:1,revision:snapshot.revision,engine:{version:engine.version,sha256:engine.sha256},games}
    files.set('cocos2d-js.js',engine.bytes)
    files.set('games.json',Buffer.from(JSON.stringify(index,null,2)+'\n'))
    files.set('runtime.js',read('packages/gamebox-core/runtime.js'))
    files.set('loader.js',read('packages/gamebox-core/loader.js'))
    files.set('services.js',read('packages/gamebox-sdk/services.js'))
    files.set('index.html',read('gamebox/index.html'))
    files.set('lobby.js',Buffer.from(await lobby()))
    const hashes=Object.fromEntries([...files].map(([key,value])=>[key,{sha256:sha(value),bytes:value.length}]))
    files.set('manifest.json',Buffer.from(JSON.stringify({target:'gamebox',schema:1,files:hashes},null,2)+'\n'))
    return {files,index,sha256:sha(files.get('manifest.json'))}
}
function openBox(build,port=0,intercept){
    return serve(port,(name,res)=>{
        // The local gateway only exposes files verified at activation. No external connections.
        res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; media-src 'self' blob: data:; font-src 'self' data:; connect-src 'self' blob: data:; object-src 'none'; frame-src 'none'; base-uri 'none'")
        if(intercept && intercept(name,res)===false)return
        return build.files.get(name)
    })
}
module.exports={host,openBox}
