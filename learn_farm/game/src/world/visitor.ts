// 世界里的往返路线与观察哪一站无关。每段停留两秒，再用五秒走到下一站。
export function visitorAt(seconds:number) {
    const stops=[0,5,10,5]
    const leg=Math.floor(seconds/7)%stops.length
    const t=Math.max(0,(seconds%7-2)/5)
    const from=stops[leg],to=stops[(leg+1)%stops.length]
    const x=from+(to-from)*t*t*(3-2*t)
    return {x,z:4.45+.55*Math.sin(.7*x)}
}
