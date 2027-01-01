import path from 'node:path'
import {home} from '../tools/common.cjs'
import {engine} from '../tools/project.cjs'
import {inspect,createStore} from '../tools/box-store.cjs'
import {host} from '../tools/box-host.cjs'
import {checkBox} from '../tools/box-test.mjs'
const core=engine({})
const installed=process.argv[2]==='--installed'
const ids=process.argv.slice(installed?3:2)
if(installed && ids.length)throw Error('已安装版验收需遍历完整大厅，请省略游戏 ID')
const games=['honey-guard','car','link-up','color-block-jam','happy-life']
if(!ids.length)ids.push(...games)
if(ids.some(id=>!games.includes(id))||new Set(ids).size!==ids.length)throw Error('请指定不重复的示例游戏 ID')
const cycles=Number(process.env.BOX_CYCLES||1)
if(![1,2].includes(cycles)&&!(cycles===3&&ids.length===1&&ids[0]==='car'))throw Error('实际玩法脚本支持 1 或 2 轮，单独 car 最多 3 轮，长循环请使用 box test --rounds')
const snapshot=installed ? createStore(path.join(home,'.local/gamebox'),core).snapshot() :
    {revision:1,packages:new Map(ids.map(id=>[id,inspect(path.join(home,'examples',id,'dist/bundle'),core)]))}
if(installed && (ids.some(id=>!snapshot.packages.has(id))||snapshot.packages.size!==ids.length))
    throw Error('五款示例与当前版本库不一致。可使用 box test 验收自定义游戏目录。')
const build=await host(snapshot,core)
const adapters={}
for(const id of ids) adapters[id]=(await import('../examples/'+id+'/tests/gamebox.mjs')).play
const result=await checkBox(build,{adapters,cycles,log:console.log,faults:installed})
console.log(result)
