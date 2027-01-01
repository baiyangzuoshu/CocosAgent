// Keep the historical launch command working. No Node HTTP or game server.
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
const run=fileURLToPath(new URL('../server/run.py',import.meta.url))
const result=spawnSync(process.platform==='win32'?'python':'python3',
    ['-B',run,...process.argv.slice(2)],{stdio:'inherit',windowsHide:true})
if(result.error) throw result.error
process.exitCode=result.status??1
