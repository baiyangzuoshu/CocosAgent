// 浏览器与逻辑测试共用的防守策略，只给出方向、刹车和脉冲按键。
export function command(p, enemies, walls, ready) {
    const dx = e=>Math.abs(e.x-p.x)
    const dy = e=>Math.abs(e.y-p.y)
    const below = e=>e.y>10.5
    const priority = e=>Math.abs(10-e.y)*1.5+Math.abs(9-e.x)*.3+dx(e)*.3-(below(e)?3:0)
    const target = enemies.sort((a,b)=>priority(a)-priority(b))[0]
    const pulse = ready && enemies.some(e=>dx(e)+dy(e)<3.5 || e.y>10.5)
    const move = dir=>({dir,pulse,tap:false})
    const face = dir=>({dir,pulse,tap:p.dir!==dir})
    const aim = dir=>face(p.dir===dir?-1:dir)
    if (!target) return Math.abs(p.x-9)>.39 ? move(p.x>9?3:1):aim(0)
    const x = Math.round(target.x), y = Math.round(target.y)
    const horizontal = target.x>p.x?1:3
    if (dy(target)<.41 && dx(target)>.65) return aim(horizontal)
    if (dx(target)<.41 && dy(target)>.5) {
        if (!walls.some(w=>w.x===x && w.y>Math.min(y,p.y) && w.y<Math.max(y,p.y))) {
            return aim(target.y<p.y?0:2)
        }
    }
    if (Math.abs(p.y-10)>.53) return move(p.y>10?0:2)
    if (Math.abs(x-p.x)>.37 && Math.abs(9-x)<=7) return move(horizontal)
    if (Math.abs(9-x)>7) return aim(horizontal)
    return aim(target.y>p.y?2:0)
}
