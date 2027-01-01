import type {Point} from './model'

// IndexedPriority.h keeps a reverse index for decrease-key. Equal scores stay in place.
export class OpenTiles {
    private heap:number[]=[0]
    private index=new Map<number,number>()
    constructor(private scores:Map<number,number>){}
    get size(){return this.heap.length-1}
    private greater(i:number,j:number){return this.scores.get(this.heap[i])!>this.scores.get(this.heap[j])!}
    private swap(i:number,j:number){
        const a=this.heap[i],b=this.heap[j]
        this.heap[i]=b;this.heap[j]=a
        this.index.set(b,i);this.index.set(a,j)
    }
    insertOrDecrease(cell:number){
        let i=this.index.get(cell)
        if(i===undefined){
            i=this.heap.push(cell)-1
            this.index.set(cell,i)
        }
        while(i>1&&this.greater(i>>1,i)){
            this.swap(i>>1,i)
            i>>=1
        }
    }
    pop(){
        this.swap(1,this.size)
        const cell=this.heap.pop()!
        this.index.delete(cell)
        let i=1
        while(2*i<=this.size){
            let j=2*i
            if(j<this.size&&this.greater(j,j+1))j++
            if(!this.greater(i,j))break
            this.swap(i,j);i=j
        }
        return cell
    }
}
// GamePlatform.cpp grid edge, UnitWorld.cpp target metric, some_tool.h Box45 and Until.h ellipse.
const edge=17.888544
export function targetDistance(a:Point,b:Point,n:number){
    const x=a.x-b.x,y=a.y-b.y,r=n*edge*.5
    const dx=Math.abs(x-y)*16-r,dy=Math.abs(x+y)*8-r
    return dx*dx+dy*dy
}
export function inBox(a:Point,b:Point,n:number,range:number){
    return Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y))<=n*.5+range
}
export function inEllipse(a:Point,b:Point,range:number){
    const rx=Math.floor(range*edge),ry=Math.floor(rx*3/4)
    if(!ry)return false
    const x=a.x-b.x,y=a.y-b.y,dx=(x-y)*16,dy=(x+y)*8
    const ratio=Math.fround(rx/ry)
    return dx*dx+dy*dy*ratio*ratio<=rx*rx
}
