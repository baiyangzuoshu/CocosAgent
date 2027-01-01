import { success, reject } from '../app/result.ts'
import type { Game } from '../app/game.ts'
import { give } from '../bag/stacks.ts'
import { recordPears } from '../trade/wharf.ts'
import { footprint } from './crops.ts'
import { bushAt, column, toolTarget, obstruction, valid,near } from './plots.ts'
import { capacityOf } from './soil.ts'

export type Work='water'|'fill'|'stake'|'cut'|'pull'|'clear'|'rack'|'road'|'annex'|'capacity'|'wide'|'focus'|
    'tree'|'rake'|'sweep'|'chop'|'prune'|'pick'|'bush'|'berry'|'shovel'|'fast'|'upper'|'lower'|'irrigate'

export function water(game:Game,id:number,automatic:boolean) {
    const l=game.data.land,bed=l.beds[id]
    if (!bed || game.pondAt(id)!==undefined || bed.water>=3 || (automatic?!l.upper:!l.can)) return false
    if (automatic) { l.upper--; l.used++ }
    else l.can--
    bed.water++
    return true
}

export function tend(g:Game,op:Work,id=g.selected,watered?:Set<number>) {
    const s=g.data,l=s.land,t=l.trees[id],bed=l.beds[id],p=s.crops[id],b=bushAt(g,id)
    if (!valid(id,l.extended)) return reject('田界外无法操作')
    const free=!p && !obstruction(g,id)
    const empty=free && !g.soil.has(id)
    const blocked=()=>reject('请选择空闲草地')
    const pay=(n:number)=>s.cash>=n && (s.cash-=n,true)
    switch(op) {
        case 'upper':case 'lower': {
            const v=op==='upper'?1:-1
            if (l.lower-v<0 || l.upper+v<0) return reject('今天已经没有可转的水')
            l.lower-=v
            l.upper+=v
            l.quota+=v
            return success('上渠 '+l.upper+'  ·  下渠 '+l.lower+'  ·  已用 '+l.used)
        }
        case 'fill':case 'water':case 'irrigate': {
            if (op==='fill' || op==='water' && (l.well===id || g.pondAt(id)!==undefined)) {
                if (l.can===capacityOf(l)) return reject('水壶是满的')
                l.can=capacityOf(l)
                l.trips++
                return success('浅井补满，共往返 '+l.trips+' 次')
            }
            const auto=op==='irrigate'
            let count=0
            for (const target of auto?[id]:toolTarget(g,id,'water').tiles) {
                if (!watered?.has(target) && water(g,target,auto)) {
                    watered?.add(target)
                    count++
                }
            }
            return count?success('浇水 '+count+' 份',true):reject('需有余水和未满的耕地')
        }
        case 'annex':
            if (l.extended || !pay(12)) return reject('地契已购或还差地款')
            l.extended=true
            return success('溪湾 I3–J5 已开放',true)
        case 'capacity':
            if (l.level===2 || !pay(3)) return reject('已满级或余额不足')
            l.level++
            return success('水壶容量 '+capacityOf(l))
        case 'wide':
            if (l.wide || !pay(5)) return reject('已装宽嘴或余额不足')
            l.wide=true
            return success('壶嘴已加宽')
        case 'fast':
            if (l.fast || !pay(3)) return reject('已升级或余额不足')
            l.fast=true
            return success('连续开垦耗时减半')
        case 'focus':
            if (!l.wide) return reject('先升级壶嘴')
            l.narrow=!l.narrow
            return success(l.narrow?'只浇一格':'恢复三格')
        case 'pull':case 'cut':
            if (!bed?.weeds) return reject('没有杂草')
            bed.weeds=op==='pull'?0:1
            return success(bed.weeds?'留根，清晨再长':'杂草已清根',true)
        case 'clear':
            if (!p || bed.health) return reject('只能移除枯株')
            delete s.crops[id]
            bed.health=100
            return success('清除了枯株',true)
        case 'stake':
            if (!empty || column(id)!==0) return reject('取水桩可移到 A 列空草地')
            l.well=id
            return success('取水桩已就位',true)
        case 'road':
            if (l.roads.includes(id)) l.roads=l.roads.filter(i=>i!==id)
            else if (empty) l.roads.push(id)
            else return blocked()
            return success('步道已更新',true)
        case 'rack':
            if (l.racks.includes(id)) l.racks=l.racks.filter(i=>i!==id)
            else if (bed && (!p || p.seed==='beanSeed') && !obstruction(g,id)) l.racks.push(id)
            else return reject('需要空耕地或藤豆')
            return success('藤架已更新',true)
        case 'bush': {
            const ids=footprint(id)
            if (ids.length!==4 || ids.some(i=>g.soil.has(i)||obstruction(g,i))) return reject('需要主田四格空草地')
            if (!pay(4)) return reject('还需攒够 4 枚')
            l.bushes.push({cell:id,ready:100})
            return success('已栽浆果丛',true)
        }
        case 'berry':
            if (!b || b.ready || !give(s.bag,'berry')) return reject('还没结果或背包已满')
            b.ready=100
            return success('浆果 +1',true)
        case 'shovel':
            if (!b) return reject('请选择浆果丛')
            l.bushes=l.bushes.filter(x=>x!==b)
            return success('已挖除整丛',true)
        case 'tree':
            if (!empty) return blocked()
            if (!pay(3)) return reject('树苗需要 3 枚')
            l.trees[id]={age:0,branches:0,fruit:0}
            return success('栽下一株山梨',true)
        case 'rake':case 'sweep': {
            const cells=op==='rake'?[id]:[id,...near(id,l.extended).filter(i=>i>=0)]
            const n=cells.reduce((sum,i)=>sum+(l.litter[i]??0),0)
            if (!n || !give(s.bag,'leaves',n)) return reject('范围内无落叶或背包已满')
            for (const i of cells) delete l.litter[i]
            return success('扫起落叶 × '+n,true)
        }
        case 'chop':case 'prune':case 'pick': {
            if (!t) return reject('请先选择果树')
            if (op==='prune') {
                if (!t.branches) return reject('尚无多余枝条')
                t.branches=0
                return success('枝条已剪，果实保留',true)
            }
            const n=op==='chop'?1:t.fruit
            if (!n || (op==='chop' && !give(s.bag,'wood',n))) return reject('暂无可取物或背包已满')
            if (op==='pick') recordPears(g,n)
            if (op==='chop') delete l.trees[id]
            else t.fruit=0
            return success((op==='pick'?'已放入品评篮 × ':'已收入背包 × ')+n,true)
        }
    }
}
