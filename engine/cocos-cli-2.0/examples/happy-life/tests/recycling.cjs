'use strict'
// 只在本测试进程编译原版脚本。用内存对象替代 UI 和存储，不接触游戏页面或浏览器存档。
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { compileFunction } = require('node:vm')
const ts = require('../../../tools/common.cjs').tool('typescript')
const expected = [
    ['YuGu', 'BingQiLinQianTong', 'XiangJiaoPi', 'JuZiPi', 'PingGuoHe', 'GuTou'],
    ['WeiShangZhi', 'YanDi', 'YiCiXingKuaiZi', 'YongGuoCanJinZhi', 'YiCiXingZhiBei', 'FeiQiKouZhao'],
    ['YiLaGuan', 'KuangQuanShuiPing', 'JiuShouJi', 'FeiZhi', 'WanJu', 'PiJiuPing'],
    ['DianChi', 'QianBi', 'DaHuoJi', 'JiaoNang', 'FeiQiYouTong', 'DianDengPao']
].map(row => row.map(name => 'Waste_' + name))

let cash = 0, saved, warnings = 0
const awards = []
const noop = () => {}
const modules = {
    CommonFun: { FuncCommon: { setStorage(k, data) {
        assert.equal(k, 'rarbageStation_Data')
        saved = structuredClone(data)
    }, Func_Array_shuffle: a => a.slice(), random: low => low } },
    GameData: { GameData: { instance: { TimeServer: 1000, setGameCash: n => { cash += n } } } },
    DMC_Task: { DMC_Task: { instance: { addTaskEveryDay: noop, addTaskBranchLine: noop } } },
    DMC_Achievement: { DMC_Achievement: { instance: { progressAddAchievement: noop } } },
    DMA_StorageRoom: { DMA_StorageRoom: { instance: { ModifyNum: (id,n) => awards.push([id,n]) } } },
    UI_Ctrl: { __esModule: true, default: class {} },
    UI_PlayMS: { UI_PlayMS: { instance: { playSound: noop } } },
    UI_Manager: { UI_Manager: { instance: { AddFloatSprite: noop, AddFloatLabel: () => { warnings++ } } } },
    i18nMgr: { i18nMgr: { _getString: name => name } }
}
function load(file) {
    const filename = path.join(__dirname, '../src/game/TypeScripr', file + '.ts')
    const { outputText } = ts.transpileModule(fs.readFileSync(filename,'utf8'), { compilerOptions: {
        module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, experimentalDecorators: true
    } })
    const exports = {}
    const execute = compileFunction(outputText, ['exports','require','cc'], { filename })
    execute(exports, id => modules[path.basename(id)] ?? {}, { _decorator: { ccclass: () => cls => cls } })
    return modules[path.basename(file)] = exports
}

const { BasicsConfig } = load('Model/M_config/BasicsConfig')
const { DMA_RarbageStation } = load('Model/M_instance/DMA_RarbageStation')
const Panel = load('View/infrastructure/V_RarbageStationPre').default
const model = DMA_RarbageStation.instance
const panel = new Panel()
const data = model.rarbageStation_Data
const empty = () => ({ progress: 0, reward: 0 })
data.collect = { capacity: 20, data: expected.map(empty) }
data.stock = Array(16).fill(null)
const nodes = rows => ({ children: rows.map(() => ({ getChildByName: () => ({ active: false }) })) })
panel.RarbageList = nodes(data.stock)
panel.TrashCanList = nodes(data.collect.data)
panel.RefreshTrashCanList = panel.RefreshOrderList = panel.RefreshRarbageList = noop
const tap = tagid => panel.SelectedEvent({ target: { tagid } })
const collect = id => assert.equal(model.PickingGarbage(id), 0)
assert.deepEqual(Object.keys(BasicsConfig.rubbish_config).sort(), expected.flat().sort())

// 先点同一格，再切换成不同物品。两种操作都不能合成或入桶。
collect(expected[0][0])
collect(expected[1][0])
const untouched = structuredClone(data)
tap(0)
tap(0)
tap(1)
assert.deepEqual(data, untouched)
assert.equal(panel.selectPos, 1)
data.stock.fill(null)
panel.selectPos = -1

for (const [type, ids] of expected.entries()) {
    let reward = 0
    for (let i = 0; i < 10; i++) {
        const slot = i % ids.length, id = ids[slot]
        assert.equal(BasicsConfig.rubbish_config[id].unlock, [0,2,5,8][type])
        const before = structuredClone(data.collect.data)
        collect(id)
        collect(id)
        tap(0)
        tap(1)
        reward += 2 * (type + 1) * (5 + slot)
        before[type] = { progress: 2 * (i + 1), reward }
        assert.deepEqual(data.collect.data, before)
        assert.ok(data.stock.every(v => v === null))
        assert.deepEqual(saved, data)
        if (i < 9) assert.equal(model.ReceiveRewards(type), 1)
    }
    collect(ids[0])
    collect(ids[0])
    const full = structuredClone(data)
    tap(0)
    tap(1)
    assert.deepEqual(data, full)
    assert.equal(warnings, type + 1)
    const previous = cash
    assert.equal(model.ReceiveRewards(type), 0)
    assert.equal(model.ReceiveRewards(type), 1)
    assert.equal(cash, previous + reward)
    assert.deepEqual(data.collect.data[type], empty())
    assert.deepEqual(saved, data)
    data.stock.fill(null)
}

// 三种材料来自不同分类，先验证缺货不会被扣除，再检查一次足量兑换。
const keys = expected.slice(0, 3).map(ids => ids[0])
model.UnlockedItem = expected.flat()
modules.GameData.GameData.instance.MasterData = { rarbageStationLevel: 8 }
data.order = [{ Material: 'material_MuCai', endTime: -1, data: Object.fromEntries(keys.map(id => [id, 2])) }]
for (const id of keys) collect(id)
const short = structuredClone(data)
assert.equal(model.OrderExchange(0), 1)
assert.deepEqual(data, short)
assert.deepEqual(awards, [])
for (const id of keys) collect(id)
assert.equal(model.OrderExchange(0), 0)
assert.deepEqual(awards, [['material_MuCai', 3]])
assert.ok(data.stock.every(v => v === null))
assert.equal(data.order[0].endTime, 121000)
assert.deepEqual(saved, data)
console.log('PASS 原版选择与回收逻辑 · 4 类 24 种、40 次入桶、错配、满桶、重复领奖和跨类订单')
