// 美术生成器和战斗逻辑共用同一条折线。坐标从设计画布左上角起算。
export type Point = [number, number]
export const W = 750, H = 1334
export const perChapter=10
export const chapters=['春芽林地','翡翠竹海','赤沙古道','极光雪岭','樱雨花乡','永夜星谷']
export const chapterOf=(level:number)=>Math.floor(level/perChapter)
export const stageNo=(level:number)=>String(level+1).padStart(2,'0')
export const fieldFile=(level:number)=>'public/fields/'+stageNo(level)+'.jpg'

export type MapSpec = {
    title:string, paths:Point[], pads:Point[], waves:number, gold:number, starter:number,
    biome:number, squad:number
}
const opening:MapSpec[] = [
    {
        title: '晴露林地', waves: 5, gold: 205, starter: 2, biome:0, squad:0,
        paths: [[110,207],[110,350],[597,350],[620,568],[125,575],[119,798],[580,798],[615,956]],
        pads: [[257,238],[497,240],[272,462],[480,462],[283,686],[505,684],[251,919],[442,925]]
    },
    {
        title: '琥珀溪谷', waves: 6, gold: 225, starter: 3, biome:1, squad:1,
        paths: [[625,205],[620,368],[417,368],[417,261],[105,261],[118,582],[604,575],[620,802],[159,797],[128,952]],
        pads: [[258,403],[517,247],[269,691],[462,465],[607,465],[476,687],[319,925],[526,928]]
    },
    {
        title: '萤火深林', waves: 7, gold: 255, starter: 3, biome:2, squad:2,
        paths: [[100,212],[108,515],[356,518],[361,262],[637,267],[633,722],[129,718],[140,938],[602,943]],
        pads: [[236,390],[240,613],[490,376],[496,569],[257,826],[451,828],[227,232],[96,620]]
    }
]

// 设计网格从左到右、从上到下编码。每关固定一条道路和八个塔位。
// ABCDE / FGHIJ / KLMNO / PQRST / UVWXY / Zabcd
// 名称、依次经过的格子、塔位、入口在右、波数、金币、初始塔位、主力兵种。
type Stage = [string,string,string,0|1,number,number,number,number]
const stages:Stage[]=[
    // 春芽林地
    ['花铃山道','AFGHCDEJONSRQPUZab','IVMBKTXL',1,6,250,2,0],
    ['青藤三岔','AFKLMNOTYdcXWVaZ','SbGQIRPJ',0,5,270,0,2],
    ['风车小径','AFGHIJOTSRQVWbcd','NXLaBPDM',1,7,255,1,1],
    ['山雀回廊','AFGHCDEJONMRWXcd','ISBLbVTK',1,6,250,2,2],
    ['橡果斜坡','AFKLGHINSRWVaZ','MQXbBODP',0,6,270,1,0],
    ['溪畔牧场','AFKPQRMHIJOTYXcbaZ','LNWdVBDE',1,7,265,0,1],
    ['春芽隘口','AFGHCDINMRSTYdcbaZ','XBLOVEWK',1,8,285,1,2],
    // 翡翠竹海
    ['竹影渡口','AFKLGHCDEJOTYXWbaZ','IBSVcMPd',0,6,260,0,3],
    ['雾溪码头','AFGHMLQPUVWXcd','RKbBIZSa',1,5,245,2,0],
    ['苔石栈道','AFGLMNSRQPUZabcd','VKXHBOWI',0,6,270,1,2],
    ['沉香溪谷','AFGHCDINOTYXWRQVaZ','SMBJbLPd',0,6,255,2,3],
    ['涧边竹楼','AFGLQRSTYXWbaZ','VMKcBOdN',1,5,275,0,1],
    ['翡翠山湾','AFGHIJOTSRMLKPUVab','NQZBXDYE',0,7,260,1,0],
    ['林间石阵','AFGLMHIJOTSXWbaZ','NRVKYcBD',0,6,255,2,3],
    ['细雨长堤','AFKLGHINOTYXcb','MSJdBPDQ',1,6,275,1,1],
    ['青岚高地','AFKPUVWRMNIJOTSXcd','QbHZBDEa',0,7,270,0,2],
    ['竹海雄关','AFGLQRSNIJOTYdcbaZ','MXVKBDWE',0,8,290,1,3],
    // 赤沙古道
    ['流沙驿站','AFKLMHCDIJOTSRWVaZ','NGQXbEPY',1,6,265,0,4],
    ['落日峡湾','AFGHINMRQVabcd','LWSBUJDK',0,5,250,2,2],
    ['半月沙丘','AFKLGHCDINSXcbaZ','MBWJTPdV',1,6,275,1,1],
    ['赤岩古桥','AFGLMNIDEJOTYXWVaZ','SHQbKBdR',1,6,260,2,3],
    ['鸣砂坡道','AFGLMNOTSRWVabcd','XQHKBJUI',0,5,280,0,4],
    ['旅人绿洲','AFKLGHIJOTYXSRQVaZ','MWNPBcDd',1,7,265,1,0],
    ['风蚀长廊','AFKPQLGHIJONSXcd','MTBWUDEV',1,6,260,2,1],
    ['琥珀裂谷','AFKPQLMNSTYdcb','XRGOVIUH',0,6,280,1,2],
    ['烈阳哨所','AFGHINOTYXSRQPUZab','MVKJBdDL',1,7,275,0,4],
    ['沙海王庭','AFGHCDIJONMLQVWbcd','RBKXaETU',1,8,295,1,4],
    // 极光雪岭
    ['初雪前哨','AFKLGHCDEJONSRWbcd','IMXBQTaP',0,7,270,0,3],
    ['冰晶浅湾','AFGHMNSTYXWVaZ','RLbIOBdK',1,6,255,2,2],
    ['雪松坡地','AFGHCDEJONSRWVaZ','IMBQTXbK',0,7,280,1,4],
    ['寒风长桥','AFGHIJONMRWXYdcbaZ','SLVBTDKE',0,7,265,2,1],
    ['雾凇回旋','AFGHIDEJOTYdcbaZ','NXBLVKMW',1,6,285,0,3],
    ['蓝冰矿井','AFGHIJOTSRQPUZabcd','NVLXBKDM',0,8,270,1,4],
    ['飞雪环道','AFGLQRMNIJOTYXcb','SHKdBVDE',0,7,265,2,0],
    ['银霜山脊','AFKLMNOTSRQVaZ','GWPIYJHX',1,7,285,1,2],
    ['极光峡谷','AFGHCDINOTSRQVabcd','MWBJXLUK',0,8,280,0,1],
    ['霜峰要塞','AFGHMNOTSRQPUVabcd','LWIZBXKJ',0,9,300,1,3],
    // 樱雨花乡
    ['樱雨小径','AFKPQLMHINOTYXWbaZ','SGVRcJDd',1,7,275,0,5],
    ['落英花溪','AFGHIJONSRWbaZ','MVXTBKDE',0,6,260,2,0],
    ['花灯小巷','AFGHINOTYdcXWVaZ','SbMJBKQD',1,7,285,1,2],
    ['紫藤山路','AFGHCDIJOTSRQVUZab','NBLPEXMY',1,7,270,2,4],
    ['晨雾花田','AFKLQRMNSTYXcbaZ','WGOPdVIH',0,6,290,0,3],
    ['双桥庭院','AFGHCDEJONSTYXcbaZ','IBWMdKVL',1,8,275,1,5],
    ['花语回廊','AFGHIJONMLQRWXcd','SKVbBDTE',1,7,270,2,2],
    ['霞光溪岸','AFGLMRSTYdcbaZ','XNHKQBWO',0,7,290,1,1],
    ['绯红坡地','AFGHCDIJOTSRWXcbaZ','NBVYELMK',1,8,285,0,4],
    ['千樱之门','AFKLMHIJOTYXcbWVaZ','GNQdRDPE',1,9,305,1,5],
    // 永夜星谷
    ['暮色山口','AFKPQLMHIJOTSXWVaZ','NRGbYDcE',0,7,280,0,4],
    ['星辉浅滩','AFGLMHIJOTSXcd','NRKBbDQE',1,6,265,2,5],
    ['夜光石阵','AFGLKPUVWRMNSXcd','QHbBTZIa',0,7,390,1,3],
    ['月影栈道','AFGHIDEJOTYXSRWVaZ','NbQBMKdc',0,7,275,2,2],
    ['幽蓝断崖','AFGHINSXYdcbaZ','MWTBJKDV',1,6,295,0,1],
    ['星屑谷地','AFKLGHIJONSRWVabcd','MXQTBUDE',0,8,280,1,5],
    ['流萤林场','AFGHIJOTSNMLQVab','RKBUXDYE',0,7,275,2,4],
    ['残月古道','AFGHINOTSXWVaZ','MbJYBKQD',1,7,295,1,3],
    ['长夜高塔','AFGHCDINMRQPUVWXcd','LSBbJKZa',0,8,290,0,5],
    ['蜜林之心','AFKPUVQRMNIJOTYXcb','SLHdZBDE',0,10,390,1,5],
]

function makeStage([title,path,pads,right,waves,gold,starter,squad]:Stage,level:number):MapSpec {
    function point(letter:string):Point {
        const cell='ABCDEFGHIJKLMNOPQRSTUVWXYZabcd'.indexOf(letter)
        if(cell<0)throw Error(title+' 的格子无效')
        const col=cell%5,row=Math.floor(cell/5)
        const x=[101,238,375,512,649][col]
        return [right?W-x:x,[237,378,520,662,804,948][row]]
    }
    const paths=Array.from(path,point)
    paths[0][1]=212
    // 连续直线仅保留端点，方便弯角圆滑处理。
    const turns=paths.filter(([x,y],i)=>!i||i===paths.length-1||
        !(paths[i-1][0]===x&&paths[i+1][0]===x||paths[i-1][1]===y&&paths[i+1][1]===y))
    const biome=[0,3,4,5,6,7][chapterOf(level)]
    return {title,paths:turns,pads:Array.from(pads,point),waves,gold,starter,biome,squad}
}
export const maps:MapSpec[]=[...opening,...stages.map((row,i)=>makeStage(row,i+opening.length))]
export function unlocked(level:number,stars:number[]){
    return level>=0&&level<maps.length&&(level===0||stars[level-1]>0)
}

export function road(points: Point[]) {
    const curve: Point[] = [points[0]]
    function trim(a: Point,b: Point): Point {
        const k=Math.min(.47,83/Math.hypot(b[0]-a[0],b[1]-a[1]))
        return [a[0]+k*(b[0]-a[0]),a[1]+k*(b[1]-a[1])]
    }
    for(let i=1;i<points.length-1;i++){
        const b=points[i],a=trim(b,points[i-1]),c=trim(b,points[i+1])
        for(let j=0;j<=20;j++){
            const t=j/20,u=1-t
            curve.push([u*u*a[0]+2*t*u*b[0]+t*t*c[0],u*u*a[1]+2*t*u*b[1]+t*t*c[1]])
        }
    }
    curve.push(points[points.length-1])
    let length=0
    const spans=curve.map(([x,y],i)=>{
        if(i)length+=Math.hypot(x-curve[i-1][0],y-curve[i-1][1])
        return length
    })
    function at(d:number):Point {
        if(d<=0)return curve[0]
        if(d>=length)return curve[curve.length-1]
        let lo=0,hi=spans.length-1
        while(hi>lo+1){const mid=(lo+hi)>>1;if(d<spans[mid])hi=mid;else lo=mid}
        const k=(d-spans[lo])/(spans[hi]-spans[lo])
        return [curve[lo][0]*(1-k)+curve[hi][0]*k,curve[lo][1]*(1-k)+curve[hi][1]*k]
    }
    return {curve,length,at}
}
