// Compile the client's own encoder and decoder, independent of the Lua codec.
import { readFileSync } from 'node:fs'
import { tool } from '../../../tools/common.cjs'

async function protocol(name) {
    const ts=tool('typescript')
    const src=readFileSync(new URL('../src/game/Scripts/ServerProxy/'+name+'.ts',import.meta.url),'utf8')
    const js=ts.transpileModule(src,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2020}}).outputText
    return import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'))
}

export const P=await protocol('Protocol')
export const {convertLongToNumber:numbers,convertNumberToLong:longs,numberToLong:long}=await protocol('ProtoLongUtil')
export function packet(bytes) {
    const data=Buffer.from(bytes)
    let pos=0
    const fields=[]
    for(let i=0;i<6;i++) {
        const end=data.indexOf(59,pos)
        if(end<0||end>256) throw Error('Invalid packet')
        fields.push(data.toString('ascii',pos,end))
        pos=end+1
    }
    const decoded=P.decodeSocketPacket(data.subarray(pos))
    return {...decoded,prefix:fields[0],route:fields[3],code:decoded.code?numbers(decoded.code):0,body:decoded.body||new Uint8Array()}
}
