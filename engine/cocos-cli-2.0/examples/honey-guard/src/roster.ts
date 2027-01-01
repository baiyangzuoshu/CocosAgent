// 同一元素的守卫共享合击规则，各自有不同的攻击间隔、伤害与范围。
export const heroes = [
    {name:'栗栗', animal:'焰尾狐', skill:'火花弹', color:0, tier:0, power:22, delay:1.8, area:57},
    {name:'露娜', animal:'霜羽兔', skill:'冰花', color:1, tier:0, power:15, delay:2, area:66},
    {name:'团子', animal:'青竹熊', skill:'竹叶斩', color:2, tier:0, power:12, delay:.85, area:0},
    {name:'星眸', animal:'雷羽鸮', skill:'惊雷', color:3, tier:1, power:29, delay:2.1, area:46},
    {name:'泡泡', animal:'溪流蛙', skill:'潮汐', color:1, tier:1, power:19, delay:1.9, area:92},
    {name:'麦芽', animal:'花田猫', skill:'风刃', color:2, tier:1, power:18, delay:.92, area:0},
    {name:'曜角', animal:'赤金鹿', skill:'陨星雨', color:0, tier:2, power:47, delay:2.2, area:105},
    {name:'小葵', animal:'蜂后', skill:'星落', color:3, tier:2, power:32, delay:1.55, area:70}
]
export const skillText=['爆炸破甲，波及周围敌人','范围减速，压制疾风蛾冲刺','快速连击，对首领伤害翻倍','群体眩晕，中断虫群前进']
export const elements=['火','冰','风','雷']
export const qualities=['精锐','稀有','传奇']
export const sets=['朝阳','飞羽','月露']
export const bonuses=['攻击 +20%','攻速 +20%','射程 +48']
export const relics=['琥珀圣杯','风鸣铃','星象仪']
export const relicBonus=['英雄伤害 +5%','英雄攻速 +4%','英雄射程 +12']
export const affixes=['锋芒','轻盈','鹰眼']
export const gearNames=[['焰心杖','朝霞坠'],['羽纹弩','疾风叶'],['月牙刃','露珠链']]
export const combos=[
    [0,1,'蒸汽爆裂','火与冰同时出战，火弹和冰弹扩大 35 点范围'],
    [2,3,'风暴回响','风与雷同时出战，风雷攻速提高 25%'],
    [0,2,'烈风','火与风同时出战，火风伤害提高 20%'],
    [1,3,'霜雷','冰与雷同时出战，冰雷伤害提高 20%']
] as const
export type Hero={lv:number,stars:number,chips:number,skill:number}
export type Gear={id:number,set:number,slot:number,owner:number,lv:number,quality:number,affix:number}
export type Fighter={id:number,color:number,power:number,delay:number,area:number,range:number}
export function fighter(id:number,h:Hero,items:Gear[],relic:number[]):Fighter {
    const hero=heroes[id],gear=items.filter(v=>v.owner===id)
    let attack=1+.05*relic[0], haste=1+.04*relic[1], range=228+12*relic[2]
    if(gear.length===2&&gear[0].set===gear[1].set){
        const set=gear[0].set
        if(!set)attack+=.2
        if(set===1)haste+=.2
        if(set===2)range+=48
    }
    for(const item of gear){
        const mult=item.quality+item.lv
        attack+=.035*mult
        if(item.affix===0)attack+=.025*mult
        if(item.affix===1)haste+=.025*mult
        if(item.affix===2)range+=6*mult
    }
    const scale=1+.08*(h.lv-1)+.24*(h.stars-1)+.14*(h.skill-1)
    return {id,color:hero.color,power:Math.round(hero.power*attack*scale),delay:hero.delay/haste,range,area:hero.area}
}
export function combined(unit:Fighter,line:Fighter[]){
    const colors=line.map(u=>u.color)
    const paired=(a:number,b:number)=>colors.includes(a)&&colors.includes(b)&&(unit.color===a||unit.color===b)
    return {...unit,area:unit.area+(paired(0,1)?35:0),delay:unit.delay/(paired(2,3)?1.25:1),
        power:Math.round(unit.power*(paired(0,2)||paired(1,3)?1.2:1))}
}
