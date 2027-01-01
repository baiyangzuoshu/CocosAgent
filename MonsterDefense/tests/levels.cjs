// 独立测试关卡表读取、寻路与结算边界。只在 Node 进程的内存中运行，不访问游戏页面和玩家存档。
const { readFileSync } = require('node:fs')
const { basename, join } = require('node:path')
const { compileFunction } = require('node:vm')
const assert = require('node:assert/strict')
const ts = require('../../engine/cocos-cli-2.0/tools/common.cjs').tool('typescript')
const modules = new Map()
const values = new Map()
const notices = []
const cc = {
    sys: {localStorage: {
        getItem: key => values.get(key) ?? null,
        setItem(key,value) { assert.ok(key.startsWith('monster-defense:')); values.set(key,value) }
    }},
    director: {emit: (name,message) => notices.push(message)}
}
function load(id) {
    const filename = join(__dirname,'../src/game/Script',id+'.ts')
    const { outputText } = ts.transpileModule(readFileSync(filename,'utf8'),{compilerOptions:{
        target:ts.ScriptTarget.ES2020, module:ts.ModuleKind.CommonJS, esModuleInterop:false
    }})
    const exports = modules.get(basename(id)) || {}
    modules.set(basename(id),exports)
    const run = compileFunction(outputText,['exports','require','cc','console'],{filename})
    run(exports, name=>modules.get(basename(name)) ?? {}, cc, {log(){},error:console.error})
    return exports.default
}
// 预先声明循环引用。未用到的 UI、特效与统计模块无需实例化。
modules.set('util',{})
load('common/faceTs')
const names = load('common/NameTs')
load('util/tool')
load('server/UrlConst')
load('server/ServerMgr/Ajax')
load('server/xmsdk_cocos/XMSDK')
const tables = load('base/jsonSingleton').singleton.jsonData
const AStar = load('base/AStart')
const game = load('util/util')
for(const name of game.jsonArr) {
    tables[name] = JSON.parse(readFileSync(join(__dirname,'../public/resources/data',name+'.json'),'utf8').replace(/^\uFEFF/,''))
}
game.inidata()
const board = game.GetCustomsMap()
assert.equal(board.map.flat().filter(n=>n===1).length,game.userData.pool.length)
const finder = new AStar()
finder.init(board.map,board.xLen,board.yLen)
let path
finder.FindPoint(result=>path=result)
assert.ok(path?.length)
path.forEach(({x,y},i)=>{
    assert.equal(board.map[x][y],!i ? 2 : i===path.length-1 ? 3 : 4)
    if(i) assert.equal(Math.abs(path[i-1].x-x)+Math.abs(path[i-1].y-y),1)
})
const waves = tables[names.gkData]
let completed = 0, total = 0
for (const [i,row] of waves.entries()) {
    const {big,small} = game.userData.customs
    assert.equal(big+'-'+small,row.levelName)
    game.getnowmapdata()
    const group = game.GetCustomsMonsterInfo()
    const expected = row.levelConfig.split('+').flatMap(item=>{
        const [id,count]=item.split('-')
        return Array(Number(count)).fill(id)
    })
    assert.deepEqual(group,expected,row.levelName)
    for (const id of new Set(group)) {
        const monster = game.GetMonsterIdData(id)
        assert.equal(monster.id,id)
        if (+monster.level<=16) assert.ok(game.GetMonsterData(monster.level)?.armature)
    }
    total+=group.length
    const last = waves[i+1]?.levelNo !== big
    const result = game.saveCustomLevel()
    assert.equal(result,last)
    if(result) completed++
    assert.equal(game.getInt('customsbig',0), game.userData.customs.big)
    assert.equal(game.getInt('customssmall',0), game.userData.customs.small)
}
assert.equal(completed,45)
assert.equal(waves.length,300)
assert.deepEqual(game.userData.customs,{big:45,small:1})
assert.equal(game.getInt('cleared',0),1)
assert.equal(notices.length,1)
for (let level=1;level<=38;level++) {
    assert.ok(game.checkUpdateLevel(level))
    const turret = game.GetTurretData(level)
    assert.equal(+turret.level,level)
    assert.equal(game.GetBulletData(turret.bulletType).type,turret.bulletType)
}
assert.equal(game.checkUpdateLevel(39),false)
console.log({stages:completed,waves:waves.length,spawns:total,pathTiles:path.length,slots:game.userData.pool.length,
    turrets:38,afterLast:game.userData.customs})
