import type { Game } from './game'
import { cellName } from '../farm/field'
import { items } from '../content/items'

export type EventKind='开垦'|'播种'|'采收'|'卖菜'|'买种'|'停顿'|'求助'|'人工提示'
interface Entry { seconds:number,kind:EventKind,cell:string,item:string,cash:number,view:string,words:string }
const phases={first:'首次观察',retest:'修正后复测',practice:'记录工具演练'}
export const goal='请在五分钟里卖掉自己种的第一份菜，再补买一粒种子。'

// 仅带观察参数的自愿试玩局启用。记录保存在当前页面内存，导出由观察员主动触发。
export function observation(game:Game,context:()=>string) {
    const phase=new URLSearchParams(location.search).get('observe')
    if (phase!=='first' && phase!=='retest' && phase!=='practice') return
    const phaseName=phases[phase]
    const entries:Entry[]=[]
    let start=0,finished=0
    const elapsed=()=>Math.round((performance.now()-start)/100)/10
    const dialog=document.createElement('dialog')
    dialog.id='farm-observation'
    dialog.style.cssText='width:min(620px,82vw);max-height:80vh;overflow:auto;border:0;border-radius:18px;background:#fff8e8;color:#234938;font:16px/1.6 Microsoft YaHei,sans-serif;padding:24px'
    const title=document.createElement('h2')
    title.textContent=phases[phase]+' · 观察记录'
    const notice=document.createElement('p')
    notice.textContent='只记操作时间和匿名反馈。F7 停顿，F8 求助，F9 人工提示，F10 核对记录。关闭网页会丢失未导出内容。'
    function input(caption:string,placeholder:string) {
        const label=document.createElement('label'),field=document.createElement('textarea')
        label.textContent=caption
        field.placeholder=placeholder
        field.style.cssText='display:block;width:98%;min-height:50px;font:inherit;border:1px solid #a49b80;border-radius:7px;padding:4px'
        label.append(field)
        return {label,field}
    }
    const build=input('本次版本与输入方式','如构建摘要、键鼠或触屏，不记录姓名')
    const correction=input('引导修正与复测依据','先记录停顿的原因，再写具体改动和版本。没有依据时留空')
    const summary=document.createElement('p'),log=document.createElement('div')
    const save=document.createElement('button'),close=document.createElement('button')
    save.textContent='导出本地 JSON'
    close.textContent='返回'
    for(const button of [save,close]) button.style.cssText='background:#255e4a;color:white;border:0;padding:10px 18px;border-radius:12px;margin:12px 12px 0 0;font:inherit'
    dialog.append(title,notice,summary,build.label,log,correction.label,save,close)
    function record(kind:EventKind,item='') {
        const seconds=elapsed()
        if (finished || seconds>300) return
        const row:Entry={seconds,kind,cell:cellName(game.selected),item,cash:game.data.cash,view:context(),words:''}
        entries.push(row)
        const text=seconds+' 秒 · '+kind+' '+(items[item]?.name??'')+' · '+row.cell+' · '+row.cash+' 枚'
        if (['停顿','求助','人工提示'].includes(kind)) {
            const note=input(text,kind==='求助'?'逐字记录问题和当时画面，不补写猜测':'观察到的行为或实际说出的提示')
            note.field.oninput=()=>row.words=note.field.value
            log.append(note.label)
        } else {
            const line=document.createElement('div')
            line.textContent=text
            log.append(line)
        }
        if (kind==='买种' && entries.some((e,i)=>e.kind==='卖菜' && entries.slice(0,i).some(p=>p.kind==='采收' && p.item===e.item)))
            finished=seconds
    }
    function report() {
        return {phase:phaseName,goal,version:build.field.value,viewport:[innerWidth,innerHeight],
            duration:finished||Math.min(300,elapsed()),completionSeconds:finished||null,
            prompts:entries.filter(e=>e.kind==='人工提示').length,events:entries,
            correction:correction.field.value,review:phase==='practice'?'演练，不能用于真人验收':'需人工核对是否首次接触、是否独立完成'}
    }
    function show() {
        if (dialog.open) return
        const r=report()
        summary.textContent=(finished?'已完成':elapsed()>=300?'已到五分钟':'进行中')+' · '+r.duration+' 秒 · 人工提示 '+r.prompts+' 次'
        dialog.showModal()
    }
    save.onclick=()=>{
        const file=new Blob([JSON.stringify(report(),null,2)],{type:'application/json'})
        const a=document.createElement('a')
        a.href=URL.createObjectURL(file)
        a.download='valley-'+phase+'-'+Date.now()+'.json'
        a.click()
        window.setTimeout(()=>URL.revokeObjectURL(a.href),1000)
    }
    close.onclick=()=>dialog.close()
    function key(e:KeyboardEvent) {
        if (dialog.open) {e.stopImmediatePropagation();return}
        if (!['F7','F8','F9','F10'].includes(e.code)) return
        e.preventDefault()
        e.stopImmediatePropagation()
        if(e.repeat)return
        if(e.code==='F10')show()
        else record(e.code==='F7'?'停顿':e.code==='F8'?'求助':'人工提示')
    }
    return {show,get editing(){return dialog.open},
        start() {
            start=performance.now()
            document.body.append(dialog)
            game.onAction=record
            window.addEventListener('keydown',key,true)
        },
        dispose() {
            window.removeEventListener('keydown',key,true)
            game.onAction=undefined
            dialog.remove()
        }}
}
