// 仅用于本地验收和独立试玩服务。布局取自原客户端自带的本地关卡。
import { readFileSync } from 'node:fs'
import { mockPost } from '../../../tools/web-test.mjs'
import { api } from './session.mjs'

export function layout(id = 31) {
    return JSON.parse(readFileSync(new URL('../public/BundleHRD/Table/Map/' + id + '.json', import.meta.url)))
}

// 缩短通关回归，沿用 31 号布局的围墙、出口和一个红块。首关手势按原控制器寻找 0 号块。
export function tutorial() {
    const map = layout()
    const first = map.blockData.find(b=>b.id===300)
    map.blockData = map.blockData.filter(b=>b.name.startsWith('wall'))
    map.blockData.push({...first, id:0, flowerKeyColors:[]})
    return map
}

export async function intercept(page, options) {
    return mockPost(page, api, localResponses(options))
}

export function localResponses({ stage = 4, casual = false, art = 0, map = layout(), next = id=>id+1, supplies = false } = {}) {
    const role = { stage, max_stage:stage-1, casual_stage:stage, casual_max_stage:stage-1,
        mode_type:+casual, on_off:art, new_user:1, guide_new_role:1, role_id:1, share_game:0,
        guide:1, first_guide:1, cha_guide:1, stage_guide:51, guide2:1, guide3:1, guide4:1,
        guide5:1, guide6:1, guide7:1, guide11:1, unlock_other_mode_stage:50, last_win:0,
        power_time:0, casual_cake_time:0, reset_time:0, ad:0, friends:[], friend_items:[], item:0 }
    const items = [{id:10007,num:500},{id:10008,num:5},{id:10012,num:5}]
    if (supplies) {
        for (const id of [10001,10002,10003,10004,10005,10006,10015,10016,10017]) items.push({id,num:3})
    }
    const shop = Object.fromEntries(JSON.parse(readFileSync(new URL(
        '../public/BundleHRD/Table/json/tbshop.json', import.meta.url))).map(row=>[row.id,{...row, count:0,
            shop_id:row.id, show_reward:row.showReward, img:row.packageImg, end_time:0}]))
    return (key, {param}) => {
        const now = Math.floor(Date.now()/1000)
        let data = {}
        switch (key) {
            case 'login':
                data = {role, items, boxs:[], casual_boxs:[], token:'local-only'}
                break
            case 'role/vip': data = {level:0}; break
            case 'stage': data = {stage_list:[], max_stage:4600, wx_stage_max:4600}; break
            case 'stage/playtest': case 'stage/casual/playtest': case 'stage/casual/play':
                stage = Number(param.id)
                data = {stage, current_stage:param.id-1, max_stage:4600, map:JSON.stringify(typeof map === 'function' ? map(param.id) : map),
                    ad_count:0, ad_max:60, day_max:0, last_lose:0, end_time:now+900,
                    level:0, guide_level:0, start_time:0}
                break
            case 'stage/casual/restore': case 'role/heartbeat': data = {power:5, power_time:0,items}; break
            case 'stage/op': case 'stage/casual/op': data = {last_lose:0}; break
            case 'stage/use': case 'stage/use2': {
                const use = key==='stage/use' ? [[param.id,param.count]] :
                    [[param.id1,param.count1],[param.id2,param.count2]]
                for (const [id,num] of use) {
                    const item = items.find(v=>v.id===id)
                    if (!item || !Number.isInteger(num) || num<0 || num>item.num) return {code:1,msg:'道具不足'}
                }
                for (const [id,num] of use) items.find(v=>v.id===id).num -= num
                data = {items}
                break
            }
            case 'stage/dailyshow':
                data = {members:0, reset_time:0, start_stage:0, step:0, reward_tag:0}
                break
            case 'shop/show': data = shop; break
            case 'stage/result': case 'stage/casual/result':
                data = {stage_id:stage, next_id:param.win ? next(stage) : stage, items, show:[{id:10007,num:20}], item:0, win:param.win,
                    ad:0, auto_guide:0, auto_count:0, last_win:0, last_lose:0, pass_time:4, percent:80, boxs:[]}
                break
            case 'role/rank': case 'role/casual/rank': {
                const all = Array.from({length:24}, (_,i)=>({rank:i+1, name:'玩家'+(i+1), value:130-i, avatar:''}))
                data = {all,own:all[6],cheat:0}
                break
            }
            case 'role/mode':
                data = {mode_type:param.type}
                break
            case 'stage/onoff': case 'role/errorlog': case 'role/report': case 'stage/eliminate': case 'role/guild': break
            default: return
        }
        return {code:200,data,time:now,msg:''}
    }
}
