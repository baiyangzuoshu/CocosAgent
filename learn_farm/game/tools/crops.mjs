import { readFileSync,writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { audit } from '../src/content/audit.ts'

export function generate({id,name,buy,sell,growth,model,icon},used=[]) {
    if (!/^[a-z][a-zA-Z]+$/.test(id) || !name || !icon || !/^#[a-f0-9]{6}$/i.test(icon) ||
        used.includes(id) || used.includes(id+'Seed')) throw Error('重复编号或缺少作物定义')
    const table={
        [id+'Seed']:{name:name+'种',buy,crop:{product:id,growth,model}},
        [id]:{name,sell,icon}
    }
    audit(table)
    return '// 由 tools/crops.mjs 生成，修改 tools/amaranth.json 后重新运行。\nexport const extra = '+JSON.stringify(table,null,4)+'\n'
}
if (process.argv[1]===fileURLToPath(import.meta.url)) {
    const input=JSON.parse(readFileSync(new URL('amaranth.json',import.meta.url),'utf8'))
    const out=new URL('../src/content/extra.ts',import.meta.url)
    const code=generate(input,['greens','bean','pond','oilseed','honey','oil','berry','leaves','wood','ash','peat','compost'])
    if (process.argv[2]==='--check') {
        if (readFileSync(out,'utf8')!==code) throw Error('配置与源文件不一致')
    } else writeFileSync(process.argv[2]?resolve(process.argv[2]):out,code)
}
