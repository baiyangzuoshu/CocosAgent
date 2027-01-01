// 只有开启连续作业后才占用世界拖动。新格从零计时，不把上一格的余量转给下一格。
export class Stroke {
    cell=-1
    private started=0
    private done=new Set<number>()
    readonly watered=new Set<number>()
    get pending() { return this.cell>=0 && !this.done.has(this.cell) }
    progress(now:number,delay:number) {
        return this.cell<0 || this.done.has(this.cell)?0:Math.max(0,Math.min(1,(now-this.started)/delay))
    }
    visit(id:number,now:number) {
        if (this.cell!==id) { this.cell=id;this.started=now }
    }
    due(now:number,delay:number) {
        if (this.cell<0 || this.done.has(this.cell) || now-this.started<delay) return -1
        this.done.add(this.cell)
        return this.cell
    }
    cancel() { this.cell=-1;this.done.clear();this.watered.clear() }
}
