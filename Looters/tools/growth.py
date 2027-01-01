"""Localize the mission prompts and keep the original table identifiers and rewards."""
import csv, re
from pathlib import Path

BUILDINGS={'Cannon':300,'Worker Building':500,'Elixir Pump':200,'Elixir Storage':201,
           'Gold Storage':203,'Barrack':2,'Town Hall':100,'Alliance Castle':4,'Wall':400}
TITLES=['建造加农炮','保卫村庄','反击地精','雇用第二名工人','建造农场','建造谷仓','建造金库',
        '建造兵营','训练部队','地精森林','为村庄命名','升级城镇大厅','查看成就']
DIALOGUE=[
    '指挥官，欢迎回来！村民们一直在等你。','看看我们的新家吧。要是没有地精就好了……',
    '哈哈，又来了一个弱小的人类！','地精来了！快建一门加农炮保护村庄。',
    '把加农炮放在城镇大厅附近，点对勾确认。','时间紧迫，可以用宝石立即完成建造。',
    '地精军团，进攻！','好险！谢谢你，指挥官。','守住了！战斗结束后，建筑会恢复原状。',
    '五名法师前来支援。在敌方加农炮附近投放他们。',
    '接下来，我们要为村庄做好长期作战的准备。','再建一座工人房，就能同时修建两座建筑。',
    '训练士兵和修建部分建筑都需要粮食。','建造农场，定期收取产出的粮食。',
    '农场只能暂存少量粮食。','建一座谷仓。完成后可获得 1,500 粮食。',
    '还要为金币找个安全的地方。','建一座金库。完成后可获得 1,500 金币。',
    '嘿，金币！我们地精最喜欢金币！','我们需要自己的军队。先建造一座兵营。',
    '接下来训练 15 名士兵。','点击兵营，选择训练。队列训练完成后士兵会进驻营地。',
    '部队准备好了！进入战役地图，进攻地精森林。',
    '战斗打得漂亮！我们的村庄应该叫什么名字？','用缴获的金币，把城镇大厅升到 2 级。',
    '大厅升级后，我们就能修建新的建筑了。','打开成就，看看下一项挑战。','全村人都指望你了，指挥官！']
GOALS=['金库等级','战役星数','城镇大厅等级','清除障碍','解锁兵种','掠夺金币','掠夺粮食','最高奖杯',
       '联邦城堡等级','摧毁城墙','摧毁大厅','摧毁工人房','进攻获胜','防守获胜','捐赠士兵']


def progression(levels,design,rows,root):
    missions=[]
    with (levels.parent/'csv/missions.csv').open(encoding='utf-8-sig',newline='') as data:
        table=csv.DictReader(data)
        next(table)
        for i,r in enumerate(table):
            if r['Name']:
                missions.append(dict(id=r['Name'],name=TITLES[len(missions)],lines=[],
                    t=BUILDINGS.get(r['BuildBuilding'],0),level=int(r['BuildBuildingLevel'] or 0),
                    count=int(r['BuildBuildingCount'] or 0),train=int(r['TrainTroops'] or 0),
                    npc=r['AttackNPC'] or r['DefendNPC'],stage=int(r['CustomData'] or 0),
                    reward={'Elixir':'food','Gold':'gold'}.get(r['RewardResource'],''),
                    amount=int(r['RewardResourceCount'] or 0),xp=int(r['RewardXP'] or 0),
                    troops=int(r['RewardTroopCount'] or 0),unit=7 if r['RewardTroop']=='Wizard' else 0))
            missions[-1]['lines'].append(dict(tid=r['TutorialText'],text=DIALOGUE[i],
                enemy=r['RightAlignTextBox']=='true',delay=int(r['Delay'] or 0),step=int(r['TutorialStep'] or 0),
                sound=Path(r['TutorialSound']).stem))
    achievements=[]
    for i,r in enumerate(design('achievements')):
        obj=r['ActionData']
        t=BUILDINGS.get(obj,{'Archer':2,'Wall Breaker':5,'Dragon':9}.get(obj,0))
        title=GOALS[i//3]
        if r['Action']=='unit_unlock':
            title='解锁'+{2:'弓箭手',5:'炸弹人',9:'飞龙'}[t]
        achievements.append(dict(key=r['Name'].split('.')[-1],title=title,t=t,action=r['Action'],
            target=int(r['ActionCount']),resource={'Gold':'gold','Elixir':'food'}.get(obj,''),
            rank=int(r['Level']),xp=int(r['ExpReward']),gems=int(r['DiamondReward'])))
    assert len(missions)==13 and sum(len(m['lines']) for m in missions)==28 and len(achievements)==45
    prices=sorted([int(row['Name'].split('_')[-1]),int(row['NumberValue'])]
                  for row in design('globals') if row['Name'].startswith('RESOURCE_DIAMOND_COST_'))
    # Keep only the public numeric hall rule table. No account or save data is imported.
    rates={}
    with (root/'Server/Common/sql/lootesmanager.sql').open('rb') as sql:
        for line in sql:
            if line.startswith(b'INSERT INTO `bw_hall_builds_relation` VALUES '):
                for row in re.findall(rb'\(([\d,-]+)\)',line):
                    values=list(map(int,row.split(b',')))
                    rates[values[0]]=values[-2:]
    assert len(prices)==6 and sorted(rates)==list(range(1,9))
    return dict(missions=missions,achievements=achievements,invaders=int(rows('npcs')[0][6]),
                prices=prices,plunderRates=[rates[i] for i in sorted(rates)])
