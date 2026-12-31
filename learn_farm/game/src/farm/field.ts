export const side = 8
export const cellName = (id: number) => id>=64 ? 'IJ'[(id-64)%2]+(3+Math.floor((id-64)/2)) : String.fromCharCode(65 + id % side) + (1 + Math.floor(id / side))
export function cellAt(x: number, z: number) {
    return x >= 0 && z >= 0 && x < side && z < side ? Math.floor(z)*side + Math.floor(x) : -1
}

// 经营状态不依赖 cc。选中、开垦与撤销是三个独立的意图。
export class Field {
    get limit() { return side*side }
    selected = 27
    readonly soil = new Set<number>()
    private history: {id:number, restore?:()=>void}[] = []
    clearHistory() { this.history.length = 0 }
    restoreGround(selected:number, tiles:number[]) {
        this.select(selected)
        this.soil.clear()
        for (const id of tiles) this.soil.add(id)
        this.clearHistory()
    }
    get canUndo() { return this.history.length > 0 }
    select(id: number) {
        if (Number.isInteger(id) && id >= 0 && id < this.limit) this.selected = id
    }
    private flip() {
        if (!this.soil.delete(this.selected)) this.soil.add(this.selected)
    }
    edit(restore?:()=>void) {
        this.history.push({id:this.selected,restore})
        if (this.history.length > 128) this.history.shift()
        this.flip()
    }
    undo() {
        const edit = this.history.pop()
        if (!edit) return false
        this.selected = edit.id
        this.flip()
        edit.restore?.()
        return true
    }
}
