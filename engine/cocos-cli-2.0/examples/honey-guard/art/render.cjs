'use strict'
// 在隔离的空白页离线烘焙原创插画。只依赖本机 CLI 工具链与本工程源码。
const {tool}=require('../../../tools/common.cjs')
const fs=require('node:fs'),path=require('node:path')
const root=path.resolve(__dirname,'..')
async function render(){
    const ts=tool('typescript')
    const source=fs.readFileSync(path.join(root,'src/maps.ts'),'utf8')
    const maps=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText
    const browser=await tool('playwright').chromium.launch({args:['--disable-background-networking']})
    try{
        const page=await browser.newPage({offline:true})
        await page.addScriptTag({content:'var exports={};'+maps+';window.data=exports'})
        for(const k of ['brush','field','sprites']) await page.addScriptTag({path:path.join(__dirname,k+'.js')})
        const partial=process.argv.includes('--village')
        const skip=partial?await page.evaluate(()=>Object.keys(drawings)):[]
        await page.addScriptTag({path:path.join(__dirname,'village.js')})
        const keys=(await page.evaluate(()=>Object.keys(drawings))).filter(k=>!skip.includes(k))
        const frames=partial?JSON.parse(fs.readFileSync(path.join(root,'public/catalog.json'),'utf8')).frames:{}
        fs.mkdirSync(path.join(root,'public','fields'),{recursive:true})
        for(const key of keys){
            if(!/^[a-z][A-Za-z0-9]*$/.test(key))throw Error(key)
            const stage=/^field(\d+)$/.exec(key)
            // 新地图由游戏单独加载，避免启动时解码六十张大图。
            const lazy=stage&&Number(stage[1])>=3
            const file=lazy?'public/fields/'+String(Number(stage[1])+1).padStart(2,'0')+'.jpg':'assets/'+key+'.png'
            const url=await page.evaluate(k=>bake(k),key)
            fs.writeFileSync(path.join(root,file),Buffer.from(url.split(',')[1],'base64'))
            if(key==='routes'){
                for(let i=0;i<60;i++)frames['route'+i]={file,rect:[i%10*100,Math.floor(i/10)*100,100,100]}
            }else if(!lazy)frames[key]={file}
        }
        fs.writeFileSync(path.join(root,'public/catalog.json'),JSON.stringify({frames},null,2)+'\n')
        console.log('绘制完成',keys.length,'张游戏插画，常驻资源',Object.keys(frames).length)
    }finally{await browser.close()}
}
render().catch(e=>{console.error(e);process.exitCode=1})
