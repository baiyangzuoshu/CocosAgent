import { readFileSync,writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { audit } from '../src/content/audit.ts'

import { base } from '../src/content/base.ts'

export function generate(input,used=Object.keys(base)) {
    const ids=new Set([...Object.keys(base),...used])
    const names=new Set(Object.values(base).map(x=>x.name))
    const table={}
    for (const {id,name,buy,sell,growth,model,icon} of Array.isArray(input)?input:[input]) {
        if (!/^[a-z][a-zA-Z]+$/.test(id) || id.endsWith('Seed') || Object.hasOwn(Object.prototype,id) ||
            typeof name!=='string' || !name.trim() || name.trim()!==name || names.has(name) || names.has(name+'种') ||
            ids.has(id) || ids.has(id+'Seed')) throw Error('重复编号或缺少作物定义 '+id)
        ids.add(id);ids.add(id+'Seed')
        names.add(name);names.add(name+'种')
        table[id+'Seed']={name:name+'种',buy,crop:{product:id,growth,model}}
        table[id]={name,sell,icon}
    }
    audit({...base,...table})
    return '// 由 tools/crops.mjs 从同目录作物 JSON 生成。\nexport const extra = '+JSON.stringify(table,null,4)+'\n'
}
export function sources() {
    return ['amaranth','radish'].map(id=>{
        const definition=JSON.parse(readFileSync(new URL(id+'.json',import.meta.url),'utf8'))
        if (definition.id!==id) throw Error('文件名与作物编号不符 '+id)
        return definition
    })
}
if (process.argv[1]===fileURLToPath(import.meta.url)) {
    const out=new URL('../src/content/extra.ts',import.meta.url)
    const code=generate(sources())
    if (process.argv[2]==='--check') {
        if (readFileSync(out,'utf8').replaceAll('\r\n','\n')!==code) throw Error('配置与源文件不一致')
    } else writeFileSync(process.argv[2]?resolve(process.argv[2]):out,code)
}
