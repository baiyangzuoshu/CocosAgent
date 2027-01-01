// 仅供 Playwright 断网验收。客户端构建不会编入此文件。
import { readFileSync } from 'node:fs'
import { mockPost } from '../../../tools/web-test.mjs'
import { endpoint } from './session.mjs'

function table(key) {
    return JSON.parse(readFileSync(new URL('../public/BundleLLK/Tables/' + key + '.json', import.meta.url), 'utf8'))
}
export function playData(id) {
    const plan = table('json/tbplan').find(item => item.id === id)
    return { ad_count: 0, ad_max: 3, current_stage: id, stage: id, max_stage: 500, day_max: 3, friends: 0,
        link_count: plan.linkCount, end_time: 123456, map: JSON.stringify(table('map/' + id)),
        plan: { ...plan, tile_types: plan.tileTypes, flesh_rate1: plan.fleshRate1, flesh_rate2: plan.fleshRate2 } }
}
export async function intercept(page, stage = 1) {
    const role = { stage, max_stage: stage - 1, role_id: 1, share_game: 0, item: 0, friends: 0,
        friend_items: 0, guide: '', rank_app: 0, arena_app: 0, rank_reward: 0 }
    const own = { name: '测试', avatar: '', rank: 1, value: stage }
    return mockPost(page, endpoint, (path, body) => {
        let code = 200, data = {}
        switch (path) {
            case 'login': data = { role, token: 'fixture', items: [], reward_items: [] }; break
            case 'role/vip': data = { level: 0 }; break
            case 'stage': data = { max_stage: 500 }; break
            case 'stage/playtest':
                stage = body.param.id
                data = playData(stage)
                break
            case 'stage/result':
                data = { stage_id: stage, next_id: stage + 1, items: [], show: [], win: 1, stage_time: 10, rank_reward: 0 }
                break
            case 'role/rank': data = { own, all: [own] }; break
            case 'stage/friendreward': code = 30008; break
            case 'role/report': case 'role/guild': break
            default: return
        }
        return { code, data, time: 0, msg: '' }
    })
}
