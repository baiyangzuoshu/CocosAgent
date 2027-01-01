'use strict'
// Order numbers below are the zero-based original SDrama file numbers.
// These are player inputs shared between the independent model and browser.
const orders={
    13:require('./xuzhou.json'),
    22:{
        buy:[[2,1,6],[2,4,1]],
        gear:[[6,2,1],[8,2,1],[10,2,1],[11,2,1],[5,2,1],[12,2,1],[22,2,4],
            [0,3,3],[1,3,1],[8,3,2],[22,3,14],[5,1,27],[18,1,32],[18,3,6]],
        formation:[0,22,8,1,10,12,14,15,18,13,25],
        money:2500
    },
    26:{
        gear:[[0,0,10],[0,0,10],[1,0,10],[1,0,10]],
        formation:[0,1,7,10,11,12,15,14,18,25]
    },
    30:{formation:[2,10,11,1,15,18,25]},
    34:{
        buy:[[1,2,2],[1,5,1]],
        gear:[[10,1,2],[1,1,5],[11,1,2],[2,1,4],[2,2,7],[2,3,5],[19,2,13]],
        formation:[0,19,2,11,10,9,1,5,12,15,25,13,17,23,18],
        money:4500
    },
    37:{formation:[0,1,10,11,25,13,17,23]},
    38:{
        buy:[[2,2,2]],
        gear:[[9,1,1],[9,2,8],[5,2,9],[5,1,26],[10,2,2],[11,2,2]],
        formation:[0,5,25,9,14,1,10,11,15,13,17,23,2,18,7],
        money:2500
    },
    40:{formation:[0,19,1,10,11,15,13,17,23,2,18,7,8,14,25]},
    41:{
        gear:[[4,1,27],[4,2,1]],
        formation:[0,1,4,5,12,8,10,11,6,15,13,17,2,14,25]
    },
    42:{
        sell:[[1,0,5],[2,0,12],[1,3,4],[1,6,3],[2,3,4],[3,12,1],[3,18,2],[3,15,1],[3,17,1],[3,1,1],[3,4,1]],
        buy:[[1,17,1],[1,8,3],[1,11,1],[1,5,1],[2,5,4]],
        gear:[[19,1,17],[19,2,5],[14,1,8],[13,1,8],[7,1,8],[17,1,11],[17,2,5],
            [2,1,5],[7,2,1],[13,2,1],[23,2,5],[25,2,5],[19,3,25],[0,2,6]],
        formation:[0,19,2,1,7,13,17,14,23,25],
        money:2500
    },
    44:{
        buy:[[2,2,1]],
        gear:[[15,3,19],[6,2,7],[23,3,32],[1,3,22],[0,2,2]],
        formation:[0,25,13,6,23,2,15,14,10,17,1,7],
        money:1500, choice:2
    },
    45:{
        gear:[[0,2,6],[14,2,9],[15,1,1],[15,2,13],[7,3,1],[14,3,0]],
        formation:[0,14,17,23,2,15,7,10,1,21,24,11]
    }
}

function toggles(s,plan) {
    // Keep the common prefix in place, then recruit in the desired order.
    let k=0
    while(k<s.selected.length && s.selected[k]===plan.formation[k]) k++
    return [...s.selected.slice(k),...plan.formation.slice(k)]
}

// RDrama27 redirects to RDrama28 when flag 724 isn't set. The first
// Chibi variant is therefore not a separate battle on this route.
const route=Array.from({length:46},(_,i)=>i).filter(i=>i!==27)
const alternate=route.filter(i=>i<32).concat(Array.from({length:12},(_,i)=>46+i))
const secondReplies=new Set(['似乎言之过早','请恕我难当此任','没什么特别的','不，再看看吧。','斩杀不知忠义之徒',
    '无须劳烦刘备','……','不挂避客牌','停止攻击','原谅曹丕','不造铜雀台','败军之将罪当处死，绝对不能轻饶。','让马腾下狱'])
const reply=m=>secondReplies.has(m?.Word2)?2:1
orders[47]={
    buy:[[1,2,1],[1,5,1]],
    gear:[[10,1,2],[1,1,5],[15,3,19],[1,3,22],[0,2,6]],
    money:6500,formation:[0,11,10,23,15,18,19,17,4,1],choice:2
}
orders[53]={
    sell:[[1,0,4],[2,0,9],[1,3,2],[1,6,3],[2,3,3],[3,1,2],[3,18,2],[3,15,1],[3,17,1],[3,4,1],[1,4,2],[3,5,1]],
    buy:[[2,2,5],[1,8,3],[2,5,1],[1,5,2],[1,14,1]],
    gear:[[2,2,7],[1,2,2],[14,1,8],[13,1,8],[7,1,8],[17,2,5],[2,1,5],
        [5,1,5],[18,1,14],[18,2,2],[7,2,2],[13,2,2],[14,2,2]],
    money:3000,formation:[0,1,18,5,23,14,13,7,2,17]
}
orders[56]={
    buy:[[1,17,1],[2,2,1]],
    gear:[[19,1,17],[15,2,11],[14,3,0],[10,2,2]],
    money:0,formation:[0,1,15,7,2,18,17,14,19,10,6,11,23,3,13]
}
orders[57]={
    gear:[[4,1,26],[15,1,1]],
    formation:[0,10,2,15,23,6,21,17,4,24,25,1,20,14]
}
// Both original Baidicheng scripts set 642, even though the alternate
// campaign loads SDrama53. Verify the authored flag in that file.
const victoryFlag=stage=>stage===53?642:600+stage
module.exports={route,alternate,orders,toggles,reply,victoryFlag}
