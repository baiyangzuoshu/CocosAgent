// 静态核对资源和可变关卡配置。传入原项目时再逐文件核对原始媒体、场景和预制件。
import { readFileSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join, relative } from 'node:path'
import assert from 'node:assert/strict'
const root = fileURLToPath(new URL('..',import.meta.url))
const read = name => readFileSync(join(root,name))
const json = name => JSON.parse(read(name).toString().replace(/^\uFEFF/,''))
const data = name => json('public/resources/data/'+name+'.json')
const catalog = json('public/catalog.json')
const inventory = json('inventory.json')
const waves = data('gk'), monsters = data('monsterIdData'), roster = data('monsterData')
const turrets = data('turretData2'), bullets = data('bulletData')
const byId = new Map(monsters.map(row=>[row.id,row]))
const used = new Set()
const stages = new Map()
assert.equal(byId.size, monsters.length)
for (const [index, wave] of waves.entries()) {
    const number = 1 + (stages.get(wave.levelNo) || 0)
    stages.set(wave.levelNo,number)
    assert.equal(Number(wave.id), index+1)
    assert.equal(wave.levelName, wave.levelNo+'-'+number)
    for (const entry of wave.levelConfig.split('+')) {
        assert.match(entry,/^\d+-[1-9]\d*$/)
        const id = entry.split('-')[0]
        const monster = byId.get(id)
        assert.ok(monster?.hp>0 && monster.speed>0 && monster.level>0, wave.levelName + ' ' + id)
        used.add(id)
    }
}
assert.deepEqual([...stages.keys()],Array.from({length:45},(_,i)=>i+1))
assert.equal(waves.length,300)

const armatures = json('public/resources/spine/monster/monster_ske.json').armature
const frame = name=>assert.ok(catalog.frames['resources/'+name+'.png'],name)
for (const row of roster) {
    frame('texture/monster/monster'+Number(row.sprite))
    const armature = armatures.find(a=>a.name===row.armature)
    assert.ok(armature?.animation.some(a=>a.name===row.animation),row.name)
}
// 原脚本在怪物等级超过 16 时随机选择前 16 种外观。
for (let i=1;i<=16;i++) assert.ok(roster.some(m=>Number(m.no)===i))
const animation = (key, name='animation') => {
    const file = catalog.spines['resources/spine/turret/'+key+'.json']?.file
    assert.ok(file && json(file).animations[name],key+' '+name)
}
assert.equal(turrets.length,38)
for (const [index,turret] of turrets.entries()) {
    assert.equal(Number(turret.level),index+1)
    assert.ok(turret.atk>0 && turret.speed>0)
    frame(turret.body)
    frame(turret.foot)
    const dir = turret.DynamicResources + '/'
    animation(dir+'pao/'+turret.spineName)
    if (Number(turret.mouth)) animation(dir+'mouth/'+turret.mouthName)
    const bullet = bullets.find(b=>b.type===turret.bulletType)
    assert.ok(bullet)
    if (Number(bullet.bulletSpine)) animation(bullet.type+'/bullet/'+bullet.name, bullet.animationName)
    else frame('spine/turret/'+bullet.type+'/bullet/paodan')
    animation(bullet.type+'/boom/'+bullet.boom)
}
for (const [index,buy] of data('buyData3').entries()) {
    assert.equal(Number(buy.level),index+1)
    const options = JSON.parse(buy.arr)
    assert.ok(options.every(o=>o.weigth>0 && turrets[o.id-1]))
    assert.equal(options.reduce((sum,o)=>sum+o.weigth,0),100)
}
const summary = { stages:stages.size, waves:waves.length, referencedMonsterIds:used.size, monsterEntries:monsters.length,
    monsterAppearances:roster.length, turretLevels:turrets.length, bulletTypes:bullets.length, dragonBones:inventory.dragonBones,
    spines:Object.keys(catalog.spines).length }
if (process.argv[2]) {
    const dir = join(process.argv[2],'assets')
    const files = readdirSync(dir,{recursive:true}).map(f=>f.replaceAll('\\','/'))
    let media=0, trees=0, atlases=0
    for (const file of files) {
        const source = join(dir,file)
        if (/\.(mp3|png|json|ttf)$/i.test(file)) {
            const target = join(root,file.endsWith('.png')?'assets':'public',file)
            assert.ok(readFileSync(source).equals(readFileSync(target)),relative(root,target))
            media++
        } else if (/\.(fire|prefab)$/.test(file)) {
            const view = inventory.views.find(v=>v.key===file)
            const parts = JSON.parse(readFileSync(source,'utf8').replace(/^\uFEFF/,''))
            assert.equal(view.count,parts.filter(p=>p.__type__==='cc.Node').length,file)
            assert.equal(view.clicks,parts.filter(p=>p.__type__==='cc.ClickEvent').length,file)
            trees++
        } else if (file.endsWith('.atlas')) {
            const spine = catalog.spines[file.replace(/\.atlas$/,'.json')]
            assert.equal(spine.atlas,readFileSync(source,'utf8').replace(/^\uFEFF/,''),file)
            atlases++
        }
    }
    assert.equal(media,858)
    assert.equal(trees,inventory.views.length)
    assert.equal(atlases,summary.spines)
    Object.assign(summary,{mediaCompared:media, treesCompared:trees, atlasesCompared:atlases})
}
console.log(JSON.stringify(summary,null,2))
