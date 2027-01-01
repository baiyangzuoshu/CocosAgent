'use strict'
const path=require('node:path')
const fs=require('node:fs')
const {home,directory,check,entry,walk,sha}=require('./common.cjs')
const {engine,projectRoot}=require('./project.cjs')
const {descriptor}=require('./bundle.cjs')
const {createStore}=require('./box-store.cjs')
const {host,openBox}=require('./box-host.cjs')
const {randomUUID}=require('node:crypto')

function scan(folder) {
    const dir=path.resolve(folder || path.join(home,'examples'))
    check(entry(dir)?.isDirectory(),'BOX_DIRECTORY','请指定工程目录或工程父目录')
    const candidates=entry(path.join(dir,'game.json'))?[dir]:fs.readdirSync(dir).sort().map(name=>path.join(dir,name))
    const games=[], seen=new Set()
    for (const file of candidates) {
        if(!entry(file)?.isDirectory() || !entry(path.join(file,'game.json'))) continue
        const project=projectRoot(file)
        const game=descriptor(project)
        check(!seen.has(game.id),'BOX_DUPLICATE','工程标识重复 '+game.id)
        seen.add(game.id)
        games.push({project,...game})
    }
    return games
}
function pack(folder,build) {
    const parent=directory(path.join(folder,'releases'))
    const out=path.join(parent,build.sha256)
    function verify(dir) {
        const names=walk(dir)
        check(names.length===build.files.size && names.every(name=>build.files.has(name) &&
            sha(fs.readFileSync(path.join(dir,name)))===sha(build.files.get(name))),'OUTPUT_CONFLICT','盒子输出被修改，已保留 '+dir)
    }
    if(!entry(out)) {
        const temp=path.join(parent,'.build-'+randomUUID())
        fs.mkdirSync(temp)
        for (const [name,data] of build.files) {
            const file=path.join(temp,name)
            fs.mkdirSync(path.dirname(file),{recursive:true})
            fs.writeFileSync(file,data,{flag:'wx'})
        }
        verify(temp)
        fs.renameSync(temp,out)
    }
    verify(out)
    return {output:out,files:build.files.size,sha256:build.sha256,message:'已构建本机 GameBox · '+out}
}
async function box(options,log) {
    const {target,id,signal}=options
    const local=directory(path.join(home,'.local'))
    const root=directory(path.join(local,'gamebox'))
    check(!options.mcp,'USAGE','GameBox 安装、验收和服务仅由本机 CLI 启动')
    if(target==='scan') {
        const games=scan(options.project)
        return {games,message:games.map(g=>g.id+'@'+g.version+' · '+g.name+(g.enabled===false?' · 已禁用':'')+' · '+g.project).join('\n') || '没有发现游戏'}
    }
    const core=engine(options)
    const store=createStore(root,core)
    if(target==='list'){
        const data=store.registry()
        const games=[...store.snapshot(data).packages.values()].map(p=>p.game)
        return {games,revision:data.revision,versions:data.versions,message:games.map(g=>g.id+'@'+g.version+' · '+g.name).join('\n') || '尚未安装游戏'}
    }
    if(target==='uninstall'){
        await store.uninstall(id)
        return {id,message:'已下架 '+id+'，保留本机缓存和玩家存档'}
    }
    if(target==='rollback'){
        const game=await store.rollback(id,options.tag)
        return {game,message:'已回滚 '+id+'@'+game.version}
    }
    const verify=async(snapshot,id,cycles=1,faults=false)=>{
        const {checkBox}=await import('./box-test.mjs')
        return checkBox(await host(snapshot,core),{id,cycles,signal,faults})
    }
    if(target==='install'||target==='update'){
        const project=projectRoot(options.project)
        const game=descriptor(project)
        check(game.enabled!==false,'BOX_DISABLED','游戏已禁用')
        const result=await require('./core.cjs').execute('build',{project,target:'bundle',engine:core.file,signal})
        const accepted=await store.install(result.output,{expected:result.sha256,update:target==='update',verify})
        return {...accepted,report:accepted.proof.report,message:'已验收并启用 '+game.id+'@'+game.version+' · '+accepted.proof.report}
    }
    const snapshot=store.snapshot()
    check(snapshot.packages.size,'BOX_EMPTY','请先运行 cocos box install --project <工程>')
    if(target==='test') {
        check(!id || snapshot.packages.has(id),'BOX_MISSING','游戏未安装')
        check(!options.rounds || /^[1-9]\d{0,2}$/.test(options.rounds),'USAGE','--rounds 取值为 1 到 999')
        const proof=await verify(snapshot,id,Number(options.rounds||1),true)
        return {...proof,message:'GameBox 联合验收通过 · '+proof.entries+' 次 · '+proof.report}
    }
    const build=await host(snapshot,core)
    if(target==='build')return pack(root,build)
    check(target==='dev','USAGE','未知 GameBox 操作')
    const server=await openBox(build,options.port??7460)
    try{
        log({ok:true,url:server.url,revision:snapshot.revision,message:'GameBox 本机预览 · '+server.url+' · Ctrl+C 停止'})
        if(!signal?.aborted)await new Promise(done=>signal.addEventListener('abort',done,{once:true}))
    }finally{await server.close()}
    return {message:'已停止 GameBox'}
}
module.exports={box,scan,pack}
