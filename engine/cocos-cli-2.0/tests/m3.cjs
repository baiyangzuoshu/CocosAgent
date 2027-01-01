'use strict'
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { tool } = require('../tools/common.cjs')
const ts = tool('typescript')
const source = fs.readFileSync(path.join(__dirname, '../packages/runtime/signals.ts'), 'utf8')
const { outputText } = ts.transpileModule(source, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS }
})
const api = {}
new Function('exports', outputText)(api)
const { signal, computed, batch } = api
const a = signal(1), b = signal(5), flag = signal(true)
const selected = computed(() => flag.value ? a.value : b.value)
const sum = computed(() => selected.value + a.value)
const seen = []
const off = sum.subscribe(v => seen.push(v))
assert.equal(sum.value, 2)
a.value = 2
batch(() => { a.value++; b.value++; flag.value = false })
assert.deepEqual(seen, [4, 9])
batch(() => { a.value++; b.value-- })
assert.deepEqual(seen, [4, 9])
assert.deepEqual([a.subscribers, flag.subscribers, b.subscribers], [1, 1, 1])
batch(() => { a.value++; off(); off() })
assert.deepEqual(seen, [4, 9])
assert.deepEqual([a.subscribers, flag.subscribers, b.subscribers], [0, 0, 0])
assert.equal(sum.value, 10)
const cycle = computed(() => cycle.value)
assert.throws(() => cycle.subscribe(() => {}), /循环/)
assert.throws(() => computed(() => ++a.value).value, /禁止/)
const stopA = a.subscribe(() => { throw Error('listener') })
const stopB = a.subscribe(v => seen.push(v))
assert.throws(() => { a.value++ }, /listener/)
assert.equal(seen.at(-1), 6)
stopA()
stopB()
console.log('PASS M3 · 动态依赖、菱形传播、批处理、取消、循环和异常隔离')
