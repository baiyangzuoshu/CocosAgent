"""Adapters for exercising the supplied C++ combat code on a controlled 50 ms test clock."""
import hashlib
import re

def fire_parts(original, function, source, files):
    def table(name):
        raw=(source.parent/'Resources/csv'/(name+'.csv')).read_bytes()
        files[name+'.csv']=hashlib.sha256(raw).hexdigest()
        return [s.split(';') for s in raw.decode('utf8',errors='replace').splitlines() if s.strip()]
    attack=original('Attack.cpp')
    world=original('UnitWorld.cpp')
    miss=original('Missle.cpp')
    ai=original('AI.cpp')
    animation=original('LAnimManage.cpp')
    declarations=original('Attack.h')
    commands=declarations[declarations.index('enum Attack_Cmd'):declarations.index('class Attack :')]
    attackdecl=declarations[declarations.index('class Attack :'):].replace(' : public CCNode','')
    mh=original('Missle.h')
    orbit=mh[mh.index('enum Orbit_Type'):mh.index('class Missle :')]
    def actor(f):
        return function(attack,f).replace('SceneManage::GetSceneManageHendle()->m_pCentralScene->m_pCentralLayer','scene')
    def loop(f):
        return function(world,f)
    # Use the actual client data, independently of game.json and the Web importer.
    counts={}
    for r in table('animations'):
        if r[0]:name=r[0]
        elif r[1] in ('attack_1','steer_leftmiddle_preattack'):counts[name,r[1]]=int(r[3])
    seconds=float(re.search(r'createWithSpriteFrames\(frames,\s*([\d.]+)',animation)[1])
    def frames(group,kind='attack_1'):
        return int(round(counts[group,kind]*seconds*1000))
    attacks={a[0]:a for a in table('attacks')}
    missiles={int(m[0]):m for m in table('missles')}
    db=[]
    def row(unit,level,damage,interval,radius,minimum,n,attackName,group,air):
        r=attacks[attackName]
        m=missiles.get(int(r[6]))
        ani=r[3]=='TRUE'
        attackTime=frames(group) if ani else 0
        turnTime=frames(group,'steer_leftmiddle_preattack') if unit==304 else 0
        values=[unit,damage,interval,radius,minimum,n,attackTime,turnTime,r[1],int(ani),r[4],int(r[5]=='TRUE'),
                r[6],m[6] if m else -1,m[7] if m else 0,int(air)]
        db.append('case '+str(unit*100+level)+': stats={'+','.join(map(str,values))+'}; break;')
    for r in table('pro_buildings_level'):
        t,l=int(r[2]),int(r[1])
        if t not in range(300,306):continue
        group=('build_anim_basic_turret_lvl'+str(min(l,7)) if t==300 else 'build_anim_mortar_lvl'+str(min(l,4)))
        row(t,l,r[31],r[30],r[29],max(0,int(r[43])),r[14],
            {300:'build_cannon',301:'build_archertower',304:'build_mortar'}.get(t,'build_default'),group,r[41]=='TRUE')
    for r in table('characters'):
        if int(r[1])>5000:continue
        row(int(r[1]),int(r[2]),r[19],r[18],r[17],0,0,'role_default',r[35],r[31]=='TRUE')
    defs=r'''
struct CCNode {};
CCPoint to_CCPoint(b2Vec2 v){return v;}
CCPoint ccp(float x,float y){return {x,y};}
CCPoint ccpSub(CCPoint a,CCPoint b){return a-b;}
CCPoint CCPointZero;
static long long nowMs;
namespace Until {
    using ::inellipse;
    long long millisecondNow(){return nowMs;}
}
struct AttackData {int UnitType;bool AtackAni;int DmgType;bool IsMissle;int MissleID;};
struct Params {int t,damage,interval,radius,minimum,n,animtime,turntime,blocked,animated,direct,missile,missileid,orbit; double speed;int air;};
static Params stats;
static CentralLayer* scene;
struct DummySprite {void setRotation(float){} void setScaleX(float){}};
#define MAX(a,b) max<float>(a,b)
#define PI 3.141592653
#define CC_RADIANS_TO_DEGREES(x) ((x)*180.0/PI)
'''
    physics=r'''
struct Missle {
    Orbit_Type orbit_Type_;
    long long startt=0;
    Unit *src,*dest;
    float speed=0,s[3]={},d[3]={},offsety=0;
    DummySprite* sprite_;
    bool arrived=false;
    void force_position(float,float){}
    static float inter(float x,float y,float p){return x*(1-p)+y*p;}
    bool defaultTrackTM(float);
    bool accelerateTrackTM(float,float);
    bool parabola(float,float,int);
    bool parabolaTrackNoFollowTM(float,float,int);
    void update(float);
    void dealDmg(Unit*,Unit*,int);
    void onarrive(){arrived=true;dealDmg(dest,src,src->Damage);}
};
static DummySprite sprite;
static vector<Missle> shots;
static int callback=-1;
struct Animation {
    void run_action(const string& name,CCPoint){
        callback=int(nowMs)+(name.find("steer_")==0?stats.turntime:stats.animtime);
    }
};
static Animation playback;
bool Attack::misslePhaseTM(){
    if(attackData->IsMissle && src->getTypeID()!=DEFENSE_ARCHERTOWER){
        Missle m;
        m.src=src;m.dest=dest;m.startt=nowMs;
        m.orbit_Type_=Orbit_Type(stats.orbit);m.speed=float(stats.speed);m.sprite_=&sprite;
        m.d[0]=5;m.d[1]=10;shots.push_back(m);
    }
    curAttack_Cmd=Attack_Cmd_End;
    toDoCmd(curAttack_Cmd);
    return true;
}
'''
    # Keep the source mortar aiming decision and its steering callbacks. Only sprites,
    # particles, sounds and action completion are substituted by a clock and an event.
    cast=actor('bool Attack::aniPhaseTM(')
    cast=cast[:cast.index('if (src->getTypeID() == DEFENSE_ARCHERTOWER)')]+'toDoCmd(curAttack_Cmd);\n    }\n    return true;\n}\n'
    extra=[defs,commands,attackdecl,orbit,physics,
           function(original('Unit.cpp'),'void Unit::face_to('),
           function(original('Unit.cpp'),'void Unit::change_direction('),
           loop('Unit* CentralLayer::enumAreaUnits('),loop('Unit* CentralLayer::enumCannonAreaUnits('),
           loop('bool CentralLayer::checkUnitInArea('),loop('void CentralLayer::callBackAnim_Attack('),
           loop('void CentralLayer::callBackAnim_Steer('),
           function(ai,'void CentralLayer::stand_ai('),function(ai,'void CentralLayer::checkAttack('),cast]
    for s in ('Attack::Attack()','Attack::~Attack()','bool Attack::useable(','void Attack::use(',
              'void Attack::resetCD(','void Attack::attack_update(','bool Attack::skillBeginPhaseTM(',
              'void Attack::skillEndPhaseTM(','void Attack::force_end_skill(','bool Attack::playSoundTM(',
              'bool Attack::addDmgTM(','bool Attack::checkRangeTM(','bool Attack::checkUnitTypeTM(','void Attack::toDoCmd('):
        extra.append(actor(s))
    for s in ('void Missle::dealDmg(','void Missle::update(','bool Missle::defaultTrackTM(',
              'bool Missle::accelerateTrackTM(','bool Missle::parabola(','bool Missle::parabolaTrackNoFollowTM('):
        extra.append(function(miss,s))
    extra.append(r'''
void timeline(){
    int key,ticks;float dx,dy;
    cin>>key>>dx>>dy>>ticks;
    switch(key){
        // VALUES
        default:exit(6);
    }
    callback=-1;shots.clear();
    UnitList list(1);
    CentralLayer layer{&list,nullptr};
    scene=&layer;
    Unit src;
    Unit& victim=list.values[0];
    src.type=stats.t;src.radius=stats.n;src.Damage=stats.damage;
    src.AttackRange=stats.radius/100.f*BUILDINTBASEGRID_EDGE_LEN;
    src.blindRange=stats.minimum/100.f*BUILDINTBASEGRID_EDGE_LEN;
    src.AttackSpeed=stats.interval;src.AirTargets=stats.air;
    src.center={704,704};src.baseShift=stats.n*8.f;
    src.ani_state_=&playback;src.action_="idle_1";
    victim.center={704.f+(dx-dy)*16,704.f-(dx+dy)*8};victim.camp=1;
    victim.type=stats.t>=1000?BUILDINGTYPE_TOWNHALL:PEOPLE_Barbarian;
    victim.radius=4;victim.IsFlying=stats.t==303;
    victim.hp=victim.maxhp=10000000;
    Attack atk;
    src.attack=&atk;
    AttackData data{stats.blocked,stats.animated!=0,stats.direct,stats.missile!=0,stats.missileid};
    atk.src=&src;atk.attackData=&data;atk.cdt=stats.interval;atk.cddt=stats.interval;atk.begin=true;
    int hp=victim.hp;
    cout<<0;
    for(int tick=0;tick<ticks;tick++){
        nowMs=tick*50;
        layer.stand_ai(&src);
        atk.attack_update(.05f);
        if(callback==nowMs){
            callback=-1;
            if(src.action_.find("steer_")==0)layer.callBackAnim_Steer(nullptr,&src);
            else layer.callBackAnim_Attack(nullptr,&src);
        }
        for(auto& m:shots)if(!m.arrived)m.update(.05f);
        if(victim.hp!=hp){cout<<" "<<tick<<" "<<(hp-victim.hp);hp=victim.hp;}
    }
}
'''.replace('// VALUES','\n'.join(db)))
    return extra
