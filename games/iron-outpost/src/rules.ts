import { W,H, type Point } from './navigation.ts'

export const chapters=['边境防线','渡河行动','丛林危机','极寒战场','钢铁都市','废土矿区','沙漠风暴','黑夜突袭','机械军团','最终要塞']
export const bosses=['铁甲巨兽','深水猎手','丛林幽灵','极地堡垒','钢铁城主','爆破之王','沙漠巨蝎','暗夜统领','机械母舰','战争机器']
export const modes={hold:'电台防守',survive:'限时生存',strike:'摧毁炮塔',escort:'护送车队',rescue:'营救友军',trial:'极限挑战',boss:'首领决战'}
export const trials={blitz:'限时歼灭',glass:'单甲出击',turbo:'火力全开',dark:'暗夜突围'}
export const awards={armor:'满甲过关',clock:'限时过关',quiet:'不用脉冲',loot:'拾取补给'}
export type Mission=keyof typeof modes
export type Medal=keyof typeof awards
export type Trial=keyof typeof trials
export type Level={
    title:string, hint:string, map:string[], gap:number, limit:number, wave:string,
    chapter?:number, mode?:Mission, trial?:Trial, duration?:number, boss?:number,
    tier?:number, par?:number, medal?:Medal, layout?:string, startGun?:number
}
export const terrain={
    '.':'道路','#':'砖墙',X:'钢墙','~':'河流','+':'树丛',i:'冰面',':':'流沙','!':'地雷',o:'油桶','=':'浮桥',
    '%':'合金',O:'跃迁门',R:'维修站'
}
export const markers={p:'玩家','@':'电台','1':'入口一','2':'入口二','3':'入口三',T:'炮塔',Q:'友军',V:'车队',G:'终点'}
export const supplies={
    '$':'升级',A:'速射',B:'维修',S:'护盾',F:'冻结','*':'清场',M:'火箭',L:'备用车'
}
export type Supply=keyof typeof supplies
export const tiles:Record<string,string>={...terrain,...markers,...supplies}
export const units={r:'普通',s:'快速',h:'重装',n:'狙击',a:'突击',g:'攻城',w:'水陆',v:'潜伏',m:'维修',d:'护盾',f:'火箭',c:'指挥',b:'首领'}
export type Kind='p' | keyof typeof units
export const vehicleRoad='.+i:!=OR'
export const isRoad=(ch:string)=>vehicleRoad.includes(ch)
export const mapOf=(l:Level)=>l.map.map(row=>[...row].map(c=>c in terrain || '@T'.includes(c)?c:'.'))
export const points=(rows:string[],mark:string):Point[]=>rows.flatMap((row,y)=>[...row].flatMap((v,x)=>v===mark?[{x,y}]:[]))
export const medalName=(l:Level)=>(l.medal==='clock'?l.par+' 秒内过关':awards[l.medal??'armor'])
export const missionName=(l:Level)=>l.mode==='trial'?trials[l.trial??'blitz']:l.mode==='boss'?bosses[(l.boss??1)-1]:modes[l.mode??'hold']

// 静态线路检查也用于工坊预览。护送车不能自己拆墙，要求存在一条不含可破坏桥的完整通道。
export function findPath(rows:string[],from:Point,to:Point,convoy=false, water=false) {
    const start=from.y*W+from.x, end=to.y*W+to.x
    const via=new Int16Array(W*H).fill(-1)
    const queue=[start]
    via[start]=start
    for(let i=0;i<queue.length;i++) {
        const id=queue[i]
        if (id===end) break
        for(const n of [id-W,id+1,id-1,id+W]) {
            if (n<0 || n>=via.length || via[n]!==-1 || Math.abs(n%W-id%W)>1) continue
            const tile=rows[Math.floor(n/W)][n%W]
            if ((convoy?'X~@To#%=!O':water?'X@T%':'X~@T%=').includes(tile) && n!==end) continue
            via[n]=id
            queue.push(n)
        }
    }
    if (via[end]===-1) return []
    const route:Point[]=[]
    for(let n=end;n!==start;n=via[n]) route.push({x:n%W,y:Math.floor(n/W)})
    return route.reverse()
}

export function validate(l:Level):string {
    if (!l || typeof l!=='object' || typeof l.title!=='string' || !l.title.trim() || l.title.length>6 ||
        typeof l.hint!=='string' || l.hint.length>32) return '关名需 1～6 字，提示不超过 32 字'
    if (!Array.isArray(l.map) || l.map.length!==H || l.map.some(row=>typeof row!=='string'||row.length!==W||[...row].some(ch=>!Object.hasOwn(tiles,ch)))) return '地图应为 19 × 13 格，含有未知地形或长度错误'
    if (!Number.isFinite(l.gap)|| l.gap<1 || l.gap>10 || !Number.isInteger(l.limit) || l.limit<1 || l.limit>8) return '出兵间隔 1～10 秒，同时在场 1～8 辆'
    const mode=l.mode??'hold'
    if (!Object.hasOwn(modes,mode) || l.trial!==undefined && !Object.hasOwn(trials,l.trial) || l.medal!==undefined && !Object.hasOwn(awards,l.medal)) return '未知任务或勋章'
    const check=(n:number|undefined,min:number,max:number)=>n===undefined || Number.isInteger(n) && n>=min && n<=max
    if (!check(l.chapter,1,10)||!check(l.tier,1,10)||!check(l.boss,1,10)||!check(l.duration,10,300)||!check(l.startGun,1,4)||!check(l.par,10,360)) return '战役、难度、首领、火力或时间超出范围'
    if (l.medal==='clock' && !l.par) return '限时勋章需要设置目标时间'
    const wave=typeof l.wave==='string'?l.wave.trim().split(/ +/):[]
    if (!wave.length || wave.length>60 || wave.some(code=>code.length!==2 || !'123'.includes(code[0]) || !Object.hasOwn(units,code[1]))) return '波次应为 1～60 个入口与兵种组合，例如 1r 2s 3h'
    if (mode==='boss' && (!l.boss || wave.at(-1)?.[1]!=='b' || wave.filter(s=>s[1]==='b').length!==1)) return '决战必须指定首领，且仅末辆为 b'
    const at=(mark:string)=>points(l.map,mark)
    for (const ch of 'p@123') if (at(ch).length!==1) return '需要一个'+tiles[ch]
    const start=at('p')[0]
    if (![0,2].includes(at('O').length)) return '跃迁门需成对放置'
    if (mode==='escort' && (at('V').length!==1 || at('G').length!==1 || !findPath(l.map,at('V')[0],at('G')[0],true).length)) return '车队和终点各需一个，且须有不经墙、雷、门或浮桥的通路'
    if (mode==='rescue' && !at('Q').length) return '至少放置一名友军'
    if ((mode==='strike'||mode==='boss'&&l.boss===10) && !at('T').length) return '至少放置一座炮塔'
    for (const mark of '123@TQVGO') for (const q of at(mark)) {
        if (!findPath(l.map,start,q).length) return tiles[mark]+'与玩家之间没有稳定通路'
    }
    return ''
}
