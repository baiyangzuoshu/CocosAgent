// 本地测试使用最小可重复布局。真实 Web 游戏从原测试服取车辆列表。
import { mockPost } from '../../../tools/web-test.mjs'
import { endpoint } from './session.mjs'

const vehicle = (id, x, y, color, type = 1, worldRotate = 0) => ({
    id, type, nodePos: { x, y, z: 0 }, worldRotate, level: id, color, parentID: -1, frontID: -1,
    hideColor: false, hideDir: false, iceState: false, iceLevel: 0, state: 0
})
export function tutorial() {
    return [vehicle(1,-270,0,1), vehicle(2,-90,0,2), vehicle(3,90,0,3), vehicle(4,270,0,4)]
}
// 第二关使用六辆颜色不同、前方无障碍的车，可避开队首颜色直至四个车位停满。
export function rounds(stage) {
    if (stage === 1) return tutorial()
    return Array.from({length:6}, (_,i) => vehicle(i+1, -375+i*150, 0, i+1))
}
export function blocked() {
    return [vehicle(1,-220,90,2,2), vehicle(2,-220,-110,1), vehicle(3,0,0,3,3),
        vehicle(4,225,15,4,1,180), { ...vehicle(5,375,0,1), iceState:true, iceLevel:1 }]
}

export async function intercept(page, stage = 1, layout = stage === 1 ? rounds : blocked) {
    const role = { stage, max_stage:stage-1, share_game:0, share_sign:0, sign_item:0, game_item:1,
        picture:50010, on_off:0, bufa:0, role_id:1 }
    const own = { avatar:'', rank:1, pictur:1, pictur_total:500, house:0, house_total:0,
        coin:500, end_time:0, name:'测试' }
    return mockPost(page, endpoint, (key, { param }) => {
        let data = {}
        switch (key) {
            case 'login':
                data = { role, items:[{id:10001,num:500}],token:'local-only' }
                break
            case 'stage':
                data = { map:[], max_stage:10000 }
                break
            case 'role/vip':
                data = { count:0,open:0,red:1,vip_level:0,remain_time:0,start_time:0,end_time:0 }
                break
            case 'role/restoreenergy':
                data = { energy:10, power_time:0 }
                break
            case 'role/rank':
                data = { own, all:Array.from({length:24},(_,i)=>({...own,rank:i+1,name:'测试'+(i+1)})) }
                break
            case 'picture':
                data = { picture:50010, items:[{id:50010}], house:[] }
                break
            case 'role/signinfo':
                data = { show:[{day:1},{day:2}], state:0, max_day:15, item_id:2503, time:1700000000 }
                break
            case 'stage/play':
                stage = param.id
                data = { stage, current_stage:stage-1, max_stage:10000, end_time:123456,
                    map:[{ stage_id:stage, map:JSON.stringify(layout(stage)), gold:2288, diff:0, change:0, odd:0 }] }
                break
            case 'stage/result':
                data = { stage_id:stage, next_id:stage+param.win, items:[{id:10001,num:2788}], show:[], win:param.win }
                break
            case 'role/report': case 'stage/eliminate': break
            default: return
        }
        return {code:200,data,time:1700000000,msg:''}
    })
}

export function special() {
    return [
        vehicle(1, -70, 0, 1), vehicle(2, 100, 0, 2, 2),
        vehicle(3, 275, 0, 3, 3), vehicle(4, 420, 0, 2, 1, 180),
        vehicle(5,-255,-95,1,5), { ...vehicle(6,-255,-95,2),parentID:5 },
        { ...vehicle(7,-255,-95,4),parentID:5 },
        vehicle(8,-460,0,1,6),
        ...Array.from({length:10},(_,i)=>({...vehicle(i+9,-460,0,i%4+1),parentID:8}))
    ]
}
