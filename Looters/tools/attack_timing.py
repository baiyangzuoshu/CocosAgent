"""Recover animation-completion and missile timing from the Box2d source and its tables."""
import math
import re

def read_timings(res,rows,defs,units,anims):
    def cpp(name):
        path,=(res.parent/'Classes').rglob(name)
        return path.read_bytes().decode('utf8',errors='replace')
    manager=cpp('LAnimManage.cpp')
    frame_seconds=float(re.search(r'createWithSpriteFrames\(frames,\s*([\d.]+)',manager)[1])
    # Missle::update passes a constant for this orbit, even for ID 1 with Speed 1.0.
    ballistic=float(re.search(r'parabolaTrackNoFollowTM\(([\d.]+)',cpp('Missle.cpp'))[1])
    missiles={int(r[0]):r for r in rows('missles')}
    attacks={r[0]:r for r in rows('attacks')}
    frames={}
    for row in rows('animations'):
        if row[0]:
            group=row[0]
        elif row[1].startswith(('attack_','steer_')):
            frames[group,row[1]]=int(row[3])
    def duration(n):return round(n*frame_seconds*20)
    tower={}
    for item in defs.values():
        t,l=item['t'],item['l']
        if t not in range(300,306):continue
        attack=attacks[{300:'build_cannon',301:'build_archertower',304:'build_mortar'}.get(t,'build_default')]
        windup=turn=travel=0
        if attack[3]=='TRUE':
            group=('build_anim_basic_turret_lvl'+str(min(7,l)) if t==300 else 'build_anim_mortar_lvl'+str(min(4,l)))
            windup=duration(frames[group,'attack_1'])
            if t==304:turn=duration(frames[group,'steer_leftmiddle_preattack'])
        if attack[5]=='TRUE' and int(attack[6])>=0:
            m=missiles[int(attack[6])]
            assert m[6] in ('0','2')
            speed=ballistic if m[6]=='2' else float(m[7])
            # Missle::defaultTrackTM and parabola use strict t > 1.
            travel=math.floor(20/speed)+1
            item.update(arc=m[6]=='2',missileSpeed=speed)
        item.update(windup=windup,turn=turn,travel=travel)
        tower[t]=[windup,turn,travel]
    actions={}
    for unit in units.values():
        if unit['t']>10:continue
        name=unit['anim']
        count=frames.get((name,'attack_1'))
        if count is not None:
            unit['windup']=duration(count)
            unit['attackFrames']=count
            basis='animations.csv'
        else:
            clip=anims[name+'_attack1_left']
            # The later troops have no CocosBuilder attack callback in this snapshot.
            unit['attackFrames']=len(clip)
            unit['windup']=math.ceil(len(clip)*20/(24 if clip[0][0].startswith('sc_') else 10))
            basis='clip'
        actions[name]=[unit['windup'],basis]
    return dict(tickRate=20,frameSeconds=frame_seconds,ballisticSpeed=ballistic,
                towerWindupTurnTravel=tower,unitWindupSource=actions)
