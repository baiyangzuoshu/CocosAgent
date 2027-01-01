"""Compile a small comparison executable from the supplied C++ client, without building its engine."""
from pathlib import Path
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys

game=Path(__file__).resolve().parents[1]
source=Path(sys.argv[1]).resolve()/'Client/Client/Looters_Box2d/Looters/Looters/Classes'
out=game/'.cocos/model'
out.mkdir(exist_ok=True,parents=True)
files={}
def original(name):
    path,=list(source.rglob(name))
    data=path.read_bytes()
    files[name]=hashlib.sha256(data).hexdigest()
    try:
        text=data.decode('utf-8-sig')
    except UnicodeDecodeError:
        text=data.decode('gb18030',errors='replace')
    return text.replace('\r','')
def function(body,signature):
    begin=body.index(signature)
    end=body.index('\n}',begin)+2
    return body[begin:end]+'\n'
def header(name):
    return re.sub('^#include.*$','',original(name),flags=re.M)

# Basic engine value types and fixture-controlled unit state.
prefix=r'''
#include <cmath>
#include <vector>
#include <cassert>
#include <iostream>
#include <algorithm>
#include <functional>
#include <limits>
#include <map>
#include <cstring>
#include <unordered_map>
using namespace std;
struct b2Vec2{
    float x,y;
    b2Vec2(float a=0,float b=0):x(a),y(b){}
    void operator-=(b2Vec2 a){x-=a.x;y-=a.y;}
    void operator+=(b2Vec2 a){x+=a.x;y+=a.y;}
    b2Vec2 operator-(b2Vec2 a)const{return {x-a.x,y-a.y};}
    float LengthSquared() const {return x*x+y*y;}
};
using CCPoint=b2Vec2;
float b2Cross(b2Vec2 a,b2Vec2 b){return a.x*b.y-a.y*b.x;}
int b2Abs(int x){return abs(x);}
b2Vec2 b2Abs(b2Vec2 a){return {fabsf(a.x),fabsf(a.y)};}
CCPoint CCPointMake(float x,float y){return {x,y};}
b2Vec2 to_b2Vec2(b2Vec2 v){return v;}
const int TITLE_NUM_X2=88;
const float BUILDINTBASEGRID_EDGE_LEN=17.888544f;
namespace GamePlatform {enum {S_MapGridNum=44,S_BuildingBaseGridWidth=32,S_BuildingBaseGridHeight=16};}
// ORIGINAL_TYPES
struct Attack;
struct Animation;
struct CCNode;
struct Unit {
    float blindRange=0,baseShift=0;
    int Damage=0,AttackSpeed=0;
    bool IsFlying=false,AirTargets=false;
    Unit* target=nullptr;
    Attack* attack=nullptr;
    Animation* ani_state_=nullptr;
    string action_;
    CCPoint direction_;
    vector<int> m_ai_path;
    int get_unit_state(){return unit_state_;}
    void face_to(Unit*);
    void change_direction(float,float);
    void _change_unit_state(int state){
        unit_state_=state;
        if(type==DEFENSE_MORTAR&&action_.find("attack_")==0)action_="idle_"+action_.substr(7);
    }
    int id=0,type=0,radius=0,hp=0,maxhp=0,cut=0,camp=0;
    int unit_state_=UNIT_STATE_STAND;
    float AttackRange=0,hp_showtime=0;
    bool hide_hpbar=false;
    b2Vec2 center,index;
    unit_type get_unit_type() const {return typid_to_unit_type(type);}
    int getTypeID(){return type;}
    b2Vec2 GetCenterPos(bool=false){return center;}
    CCPoint getMapIndex(){return index;}
    b2Vec2 getPosition(){return {center.x,center.y-baseShift};}
    float getPositionX(){return center.x;}
    float getPositionY(){return center.y-baseShift;}
    bool is_unit_type(unit_type t) const;
    bool is_build_type() const;
    bool does_hate(Unit*);
    // ORIGINAL_TARGETS
    bool cmd_hurt(int);
    void cmd_resource(int n){cut=n;}
    void IsShowBlood(bool){}
};
struct UnitList {
    vector<Unit> values;
    explicit UnitList(int n):values(n){}
    int count()const{return int(values.size());}
    Unit* objectAtIndex(int i){return &values[i];}
};
enum { MAPGRIDHEIGHT=44 };
struct MapGridLogicInfo { void* pBuilding=nullptr; unsigned int uuid=0; bool bIsBiulded=false; };
struct CentralLayer {
    UnitList* unit_list_;
    map<unsigned int,MapGridLogicInfo*>* m_mapMapGridLogicInfo;
    bool GetMapGridLogicInfo(unsigned int,MapGridLogicInfo*);
    void UpdataMapGridLogicInfo(unsigned int,MapGridLogicInfo*);
    void MarkGridBuildInfo(CCPoint,int,unsigned int,void*);
    Unit* on_tiltle_unit_type(CCPoint const&,unit_type);
    Unit* find_love_near_target(Unit*);
    Unit* enumAreaUnits(Unit*);
    Unit* enumCannonAreaUnits(Unit*);
    bool checkUnitInArea(int,Unit*,Unit*);
    void stand_ai(Unit*);
    void checkAttack(Unit*);
    void callBackAnim_Attack(CCNode*,void*);
    void callBackAnim_Steer(CCNode*,void*);
    Unit* findAttackTarget(Unit* u){return u->target=unit_list_->objectAtIndex(0);}
    void startmoveto(Unit*,Unit*){}
};
struct CentralShopUILayer { static int BuyResourceGem(int); };
'''
tool=original('some_tool.h')
road=original('FindRoad.cpp')
graph=original('NavGraph.cpp')
until=original('Until.h')
unit=original('Unit.cpp')
# Compile actual target preference and initial target choice, including the source wall-neighbour test.
types=original('GameData.h')
unit_h=original('Unit.h')
type_code=types[types.index('enum UNIT_TYPE'):types.index('class UserData')]
type_code+=unit_h[unit_h.index('enum unit_state'):unit_h.index('enum unit_upgrade')]
type_code+=function(unit,'unit_type typid_to_unit_type(')
targets=unit_h[unit_h.index('bool is_love_target('):unit_h.index('typedef std::vector<b2Vec2>',unit_h.index('bool is_love_target('))]
targets+=unit_h[unit_h.index('bool is_alive()'):unit_h.index('bool is_ghost()')]
prefix=prefix.replace('// ORIGINAL_TYPES',type_code).replace('// ORIGINAL_TARGETS',targets)
world=original('UnitWorld.cpp')
grid=original('CentralLogic.cpp')
parts=[prefix,function(unit,'bool Unit::is_unit_type('),function(unit,'bool Unit::is_build_type('),
       function(unit,'bool Unit::does_hate('),function(world,'Unit* CentralLayer::find_love_near_target('),
       function(tool,'inline unsigned int map_index_to_index('),
       function(world,'Unit* CentralLayer::on_tiltle_unit_type('),
       function(grid,'bool CentralLayer::GetMapGridLogicInfo('),function(grid,'void CentralLayer::UpdataMapGridLogicInfo('),
       header('iVec2.h'),'iVec2 to_iVec2(int x,int y){return iVec2(x,y);}',
       tool[tool.index('template<int NUM'):tool.index('inline iVec2 quad_title_left_top_index')],
       tool[tool.index('class Box45'):tool.index('#endif // some_tool_h__')],
       header('IndexedPriority.h'),header('NavGraph.h').replace('std::tr1::','std::'),
       graph[graph.index('NavGraph::NavGraph()'):graph.index('void NavGraph::DestoryUnit')],
       function(grid,'void CentralLayer::MarkGridBuildInfo('),
       # The original passes the cell count as each axis limit. Clamp to the real map for this adapter.
       header('FindRoad.h').replace('to_iVec2(maxNum-1, maxNum-1)','to_iVec2(87,87)'),
       *[function(road,s) for s in ('Unit* FindRoad::GetNewTarget','void FindRoad::GetPath(',
           'bool FindRoad::Search(','float FindRoad::CostToTarget','float FindRoad::CostToCurWithWall',
           'float FindRoad::CostToCur(','void FindRoad::Reset','bool FindRoad::IsCanWalk(','void FindRoad::LookNear(')],
       function(unit,'bool Unit::cmd_hurt('),function(original('CentralShopUILayer.cpp'),'int CentralShopUILayer::BuyResourceGem('),
       until[until.index('static int inellipse('):until.index('\n    }',until.index('static int inellipse('))+6]]
loot=re.search(r'cut_collect_count\s*=\s*(round\(cutHp.*?/maxhp\));',unit)[1]
parts.append('int loot(int cutHp,int maxhp,int amount){return '+loot.replace('userMapdata->collect_count','amount')+';}')
from fire_reference import fire_parts
parts.extend(fire_parts(original,function,source,files))
parts.append(r'''
b2Vec2 project(float x,float y){return {704.f+16*(x-y),704.f-8*(x+y)};}
int main(){
    char command;
    while(cin>>command){
        if(command=='T'){
            timeline();
        }else if(command=='P'){
            int n; cin>>n;cout<<CentralShopUILayer::BuyResourceGem(n);
        }else if(command=='H'){
            Unit u;int damage,amount;cin>>u.hp>>damage>>amount;
            u.maxhp=u.hp;u.type=202;
            bool dead=u.cmd_hurt(damage);
            cout<<u.hp<<" "<<dead<<" "<<loot(u.cut,u.maxhp,amount);
        }else if(command=='E'){
            float dx,dy,r; cin>>dx>>dy>>r;
            int rx=int(r*BUILDINTBASEGRID_EDGE_LEN),ry=rx*3/4;
            cout<<inellipse({float(-rx),float(ry)},{float(rx),float(-ry)},{0,0},{16*(dx-dy),8*(dx+dy)});
        }else if(command=='A'){
            int n,target,prefer; float x,y,range;cin>>n>>target>>x>>y>>range>>prefer;
            auto graph=NavGraph::sharedNavGraph();graph->Reset();
            Unit src,*dst=nullptr;UnitList units(n);
            vector<MapGridLogicInfo> cells(44*44);
            map<unsigned int,MapGridLogicInfo*> grid;
            for(unsigned j=0;j<cells.size();++j)grid[j]=&cells[j];
            CentralLayer layer{&units,&grid};
            src.camp=1;src.type=PEOPLE_Barbarian;src.m_PreferedTargetBuilding=prefer;
            src.center=project(x,y);src.AttackRange=range*BUILDINTBASEGRID_EDGE_LEN;
            for(Unit& b:units.values){
                cin>>b.id>>b.type>>b.radius>>x>>y;
                if(b.type==507)b.type=NPC_GOBLINHUT;
                if(b.type==504)b.type=NPC_COMMUNICATIONSMAST;
                // MarkGridBuildInfo takes the far corner, not the top left of a footprint.
                b.index={x+b.radius*.5f-1.f,y+b.radius*.5f-1.f};
                b.center=project(x,y);
                layer.MarkGridBuildInfo(b.index,b.radius,b.id,&b);
                if(b.id==target)dst=&b;
            }
            auto road=FindRoad::sharedFindRoad();
            if(!target){
                dst=layer.find_love_near_target(&src);
                if(!dst)return 3;
                target=dst->id;
                cout<<target<<" ";
            }
            if(!dst)return 2;
            if(!road->Search(&src,dst)){cout<<target<<endl;continue;}
            Unit* next=road->GetNewTarget();
            cout<<(next?next->id:target);
            vector<b2Vec2> path;road->GetPath(path);
            for(auto i=path.rbegin();i!=path.rend();++i){
                auto index=half_title_covert_t::pos_to_index(*i);
                int cell=half_title_covert_t::index_to_int(index);
                if(cell!=half_title_covert_t::index_to_int(half_title_covert_t::pos_to_index(src.center)))cout<<" "<<cell;
            }
        }else return 3;
        cout<<endl;
    }
}
''')
(out/'reference.cpp').write_text('\n'.join(parts),encoding='utf8')
(out/'reference-inputs.json').write_text(json.dumps(files,indent=2))
if os.name=='nt':
    if not shutil.which('cl.exe'):
        finder=Path(os.environ['ProgramFiles(x86)'])/'Microsoft Visual Studio/Installer/vswhere.exe'
        vs=subprocess.check_output([str(finder),'-latest','-products','*','-requires',
            'Microsoft.VisualStudio.Component.VC.Tools.x86.x64','-property','installationPath'],text=True).strip()
        tools=Path(vs)/'VC/Auxiliary/Build/vcvars64.bat'
        if not vs or not tools.is_file(): sys.exit('Use a VS x64 developer console')
        env=subprocess.check_output(f'cmd.exe /d /c call "{tools}" >nul && set',text=True)
        os.environ.update(dict(line.split('=',1) for line in env.splitlines() if '=' in line and not line.startswith('=')))
    subprocess.run(['cl.exe','/nologo','/EHsc','/std:c++14','/utf-8','/O2','reference.cpp'],cwd=out,check=True)
else:
    subprocess.run(['c++','-std=c++14','-O2','reference.cpp','-o','reference'],cwd=out,check=True)
subprocess.run(['node','tests/reference.cjs'],cwd=game,check=True)
