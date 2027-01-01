import { Game } from '../app/game'
import { locations, type Slot, type Slots } from '../save/slots'
import type { Hud, Choice } from './hud'

export function storageMenu(game:Game,slots:Slots,ui:Hud,refresh:()=>void,trial:()=>void) {
    function load(id:Slot) {
        const r=slots.switchTo(id)
        if (r.error || !r.state) { menu(r.error??'没有可读取的存档'); return }
        game.load(r.state)
        refresh()
        ui.close()
        ui.note('已进入'+locations[id]+'农场')
    }
    function create(id:Slot) {
        if (slots.inspect(id).state) { menu('该槽位已有存档');return }
        const error=slots.save(new Game().snapshot(),id)
        if (error) { menu(error);return }
        load(id)
    }
    function recover(id:Slot) {
        const r=slots.inspect(id)
        if (!r.fallback || !r.state) { menu('未找到可用备份'); return }
        ui.show({title:'从上一代恢复',subtitle:'确认后，完整备份会替代损坏的一代。',back:()=>menu(),system:true,rows:[
            {text:'恢复'+locations[id],detail:'余额 '+r.state.cash+' 枚',accent:true,act:()=>{
                const error=slots.save(r.state!,id,true)
                if (error) menu(error)
                else load(id)
            }}
        ]})
    }
    function menu(message='') {
        const rows:Choice[]=[{text:'立即保存',detail:locations[slots.id]+'   ·   本机存档',act:()=>{
            const error=slots.save(game.snapshot())
            menu(error || '已保存到'+locations[slots.id]+'农场')
        }}]
        for (const r of slots.list()) {
            const id=r.id, active=id===slots.id
            const label=locations[id]+(active?'  ·  当前':'')
            const text=r.state ? '读取'+label : '新建'+label
            const detail=r.state?r.state.cash+' 枚  ·  '+r.state.soil.length+' 格':'独立开局'
            if (r.missing?.length) {
                const missing=r.missing
                rows.push({text:label,detail:'缺 '+missing.length+' 项 · 查看清单',act:()=>ui.show({
                    title:locations[id]+' · 缺少内容',subtitle:'已保留原档，补齐这些物品后再读取',system:true,back:()=>menu(),
                    rows:missing.map((key,i)=>({text:'物品 '+(i+1),detail:key.slice(0,24)}))
                })})
                if (r.fallback) rows.push({text:'恢复'+label,detail:'从上一代恢复',act:()=>recover(id)})
            }
            else if (r.fallback) rows.push({text:'恢复'+label,detail:r.error?.slice(0,13)??'当前代损坏，查看备份',act:()=>recover(id)})
            else if(r.error) rows.push({text:label,detail:r.error})
            else rows.push({text,detail,accent:active,act:r.state?()=>load(id):()=>create(id)})
        }
        rows.push({text:'进入试玩',detail:'预置农场 · 不写个人档',act:trial})
        rows.push({text:'自动保存',detail:'操作后、每 5 秒和离开时'})
        ui.show({title:'农场存档',subtitle:message || '已暂停  ·  重开时从上次的农场继续',rows,system:true})
    }
    return menu
}
