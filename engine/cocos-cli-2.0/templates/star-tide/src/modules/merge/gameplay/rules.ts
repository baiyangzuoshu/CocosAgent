// 游戏规则只使用 ES 标准库。所有时间和随机状态都包含在输入中。
export type Move = { type: 'merge', from: number, to: number }
export type Recording = {
    rules: 1, config: 1, seed: number, clock: number, initial: number[], responses: never[], commands: Move[]
}
export type State = { cells: number[], score: number, seed: number, clock: number }
export type Event =
    | { type: 'Rejected', reason: 'position' | 'different' | 'limit' }
    | { type: 'ItemMerged', from: number, to: number, level: number, points: number }
    | { type: 'StarArrived', at: number, level: number }

export function initial(): Recording {
    return { rules: 1, config: 1, seed: 24, clock: 0, initial: [1, 1, 2, 2], responses: [], commands: [] }
}
export function start(input: Recording): State {
    if (!input || input.rules !== 1 || input.config !== 1 || !Array.isArray(input.responses) ||
        input.responses.length || !Number.isInteger(input.seed) || input.seed < 0 || input.seed > 0xffffffff ||
        !Number.isSafeInteger(input.clock) || input.clock < 0 || input.clock > Number.MAX_SAFE_INTEGER - 10000 ||
        !Array.isArray(input.initial) || input.initial.length !== 4 ||
        !input.initial.every(v => Number.isInteger(v) && v >= 1 && v <= 10) ||
        !Array.isArray(input.commands) || input.commands.length > 10000) throw new Error('回放版本或初始状态无效')
    return { cells: [...input.initial], score: 0, seed: input.seed, clock: input.clock }
}

export function step(state: State, move: Move): { state: State, events: Event[] } {
    if (move?.type !== 'merge') throw new Error('未知指令')
    const { from, to } = move
    const reject = (reason: 'position' | 'different' | 'limit') =>
        ({ state, events: [{ type: 'Rejected' as const, reason }] })
    if (from === to || ![from, to].every(i => Number.isInteger(i) && i >= 0 && i < 4)) return reject('position')
    if (state.cells[from] !== state.cells[to]) return reject('different')
    if (state.cells[to] === 10) return reject('limit')
    const seed = (Math.imul(state.seed, 1664525) + 1013904223) >>> 0
    const cells = [...state.cells]
    const level = ++cells[to], points = 2 ** level
    cells[from] = (seed >>> 31) + 1
    return { state: { cells, seed, score: state.score + points, clock: state.clock + 1 },
        events: [{ type: 'ItemMerged', from, to, level, points },
            { type: 'StarArrived', at: from, level: cells[from] }] }
}

export function replay(input: Recording) {
    let state = start(input)
    const events: Event[] = []
    for (const move of input.commands) {
        const result = step(state, move)
        state = result.state
        events.push(...result.events)
    }
    return { state, events }
}
