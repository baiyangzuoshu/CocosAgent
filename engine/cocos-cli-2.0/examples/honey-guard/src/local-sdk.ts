import { type Keeper, type Loot, type Receipt } from './player'

export const offers:{sku:string,title:string,type:'video'|'pay',amount:number,items:Loot}[]=[
    {sku:'honey-clip',title:'花田补给',type:'video',amount:0,items:{energy:4,gems:10}},
    {sku:'seed-pack',title:'萌芽礼包',type:'pay',amount:6,items:{gems:120,ticket:3,box:1}},
    {sku:'crown-pack',title:'蜂王宝箱',type:'pay',amount:18,items:{gems:400,box:3,wild:15,rune:12}}
]
export type Reply={serial:number,sku:string,status:'paid'|'cancelled'|'failed'}
export interface Platform {
    begin(sku:string):Receipt
    visibility(visible:boolean):void
    seconds():number
    finish(reply:Reply):string
}

// 单机测试渠道。无网络、真实广告位、账号或支付凭证。奖励只能从订单商品表读取。
export class LocalSDK implements Platform {
    private ready=0
    private hiddenAt?:number
    constructor(private keeper:Keeper,private clock=()=>performance.now()){}
    freeGift(){
        if(this.keeper.p.day.gift)throw Error('今日免费礼包已领取')
        this.keeper.p.day.gift=true
        return this.keeper.gain({gold:80,juice:1})
    }
    begin(sku:string):Receipt{
        const product=offers.find(p=>p.sku===sku),p=this.keeper.p
        if(!product||p.orders.some(o=>o.status==='pending'))throw Error('商品无效或存在待处理订单')
        if(product.type==='video'&&p.day.ads>=3)throw Error('今日模拟广告已达上限')
        const order:Receipt={serial:++p.serial,sku,status:'pending',day:p.day.date}
        p.orders.unshift(order)
        p.orders.length=Math.min(30,p.orders.length)
        this.hiddenAt=undefined
        this.ready=this.clock()+(product.type==='video'?5000:0)
        return {...order}
    }
    // 切到后台时暂停模拟广告，只累计页面可见时间。
    visibility(visible:boolean){
        if(!visible&&this.hiddenAt===undefined)this.hiddenAt=this.clock()
        else if(visible&&this.hiddenAt!==undefined){
            this.ready+=this.clock()-this.hiddenAt
            this.hiddenAt=undefined
        }
    }
    seconds(){return Math.max(0,Math.ceil((this.ready-(this.hiddenAt??this.clock()))/1000))}
    finish(reply:Reply){
        const p=this.keeper.p,order=p.orders.find(o=>o.serial===reply.serial)
        const product=offers.find(o=>o.sku===reply.sku)
        if(!order||!product||order.sku!==product.sku||order.status!=='pending'||
            !['cancelled','paid','failed'].includes(reply.status))throw Error('无效或已处理的回执')
        if(reply.status==='paid'&&this.seconds()>0)throw Error('播放未完成')
        if(reply.status==='paid'&&product.type==='video'&&(order.day!==p.day.date||p.day.ads>=3)){
            order.status='failed'
            return '跨日或次数用尽，请重新领取'
        }
        order.status=reply.status
        if(reply.status!=='paid')return reply.status==='cancelled'?'已取消，未发奖':'模拟失败，未发奖'
        if(product.type==='video')p.day.ads++
        return this.keeper.gain(product.items)
    }
}
