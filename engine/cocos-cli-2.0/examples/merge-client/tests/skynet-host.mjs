// Isolated native server for local tests. No HTTP handlers or protocol mocks.
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {createInterface} from 'node:readline'
import {mkdtempSync, mkdirSync, writeFileSync} from 'node:fs'
import {dirname, join, relative} from 'node:path'
import {fileURLToPath} from 'node:url'
import {setTimeout as sleep} from 'node:timers/promises'
const cwd = fileURLToPath(new URL('../server/',import.meta.url))
const separate=process.argv.includes('--spare-port')
export const endpoint = 'http://127.0.0.1:'+(separate?19838:19837)
export const socketUrl = endpoint.replace('http:', 'ws:') + '/ws'

export async function listen(folder) {
    if (process.env.CREATOR_SERVER_ENV !== 'local' || process.env.CREATOR_ALLOW_GAME_ACTIONS !== '1')
        throw Error('Only for local tests')
    if (!folder) {
        const dir = join(dirname(cwd),'.cocos')
        mkdirSync(dir,{recursive:true})
        folder = mkdtempSync(join(dir,'sky-data-'))
    }
    const windows = process.platform === 'win32'
    const bin = windows ? join(cwd,'.build/skynet.exe') : join(cwd,'../../../../../skynet/skynet')
    let config=windows?'config':'config.linux'
    if(separate){
        const tmp=join(folder,'protocol.config')
        writeFileSync(tmp,'include "../../server/'+config+'"\nport = 19838\n')
        config=relative(cwd,tmp)
    }
    const child = spawn(bin,[config],{
        cwd, env:{...process.env,MERGE_SAVE_DIR:relative(cwd,folder)},windowsHide:true,
        stdio:['ignore','pipe','pipe']
    })
    let ready = false, started = false, exited = false, failure
    child.once('error',e=>{failure=e})
    child.once('exit',()=>{exited=true})
    const log=[]
    for(const stream of [child.stdout, child.stderr]){
        createInterface({input:stream}).on('line',line=>{
            if(line.includes('MERGE_SKYNET_READY')) ready=true
            if(line.includes('LAUNCH snlua merge_main')) started=true
            if(line.includes('Skynet startup error')) failure=Error('Skynet failed to bind '+endpoint)
            if(line.includes('LAUNCH ')||line.includes('MERGE_SKYNET_READY')) log.push(line)
            if(process.env.SKY_TRACE==='1') console.log(line)
        })
    }
    async function close(){
        if(!exited && child.pid){
            const done=once(child,'exit')
            child.kill()
            await done
        }
    }
    try {
        const deadline = Date.now()+30000
        while(!ready && !failure && !exited && Date.now()<deadline) await sleep(50)
        if(failure) throw failure
        if(!started || !ready || exited) throw Error('Native Skynet did not start, retry with SKY_TRACE=1')
        const res = await fetch(endpoint+'/',{signal:AbortSignal.timeout(10000)})
        if(res.headers.get('server')!=='Merge-Skynet' || !res.ok) throw Error('Wrong server')
        await res.arrayBuffer()
        return {close,folder,log}
    } catch (e) {
        await close()
        throw e
    }
}
