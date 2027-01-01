
/** 游戏视频开关 */
export class VideoSwitch {

    private static _instance: VideoSwitch;
    public static get instance() {
        if (null == this._instance) {
            this._instance = new VideoSwitch();
        }
        return this._instance;
    }

    /** 视频充值  宝石 开关 👌🏻  */
    RechargeControl_Gem: boolean = true;
    /** 视频充值  钞票 开关 👌🏻  */
    RechargeControl_Cash: boolean = true;
    /** 视频充值  材料 开关 👌🏻  */
    RechargeControl_material: boolean = true;

    /** 视频充值 气球 开关  👌🏻  */
    balloonControl: boolean = true;

    /** 耕田 双倍领取  👌🏻*/
    farmingDouble: boolean = true;

    /** 果园 双倍领取 👌🏻 */
    orchardDouble: boolean = true;

    /** 花园 双倍领取 👌🏻 */
    flowersDouble: boolean = true;


    /** 养殖 双倍领取 👌🏻 */
    farmDouble: boolean = true;
    /** 养殖 快速完成 👌🏻 */
    farmFast: boolean = true;


    /** 水产 双倍领取 👌🏻 */
    fishDouble: boolean = true;
    /** 水产 快速完成 👌🏻 */
    fishFast: boolean = true;


    /** 厨房 一键双倍领取 👌🏻 */
    kitchenRoomOnekeyDouble: boolean = true;


    /** 库房 一键双倍出售 👌🏻 */
    StorageRoomOnekeyDouble: boolean = true;


    /** 小卖部 双倍领取 👌🏻 */
    canteenDouble: boolean = true;


    /** 货运站 订单 立即抵达 👌🏻 */
    freightStationCome: boolean = true;
    /** 货运站 送货 快速完成 👌🏻 */
    freightStationFast: boolean = true;
    /** 货运站 奖励 双倍领取 👌🏻 */
    freightStationDouble: boolean = true;


    /** 食堂 双倍领取 👌🏻 */
    MessHallDouble: boolean = true;

    /** 物流中心 双倍领取 👌🏻 */
    DeliverGoodsDouble: boolean = true;
    /** 物流中心 刷新  👌🏻*/
    DeliverGoodsRefresh: boolean = true;
    /** 物流中心 立即到站  👌🏻*/
    DeliverGoodsImmediately: boolean = true;


    /** 垃圾站 立即获取  👌🏻 */
    RarbageStationCome: boolean = true;


    /** 外出 刷新携带物品  👌🏻 */
    goOutGoodsRefresh: boolean = true;
    /** 外出 刷新 0文具 1食品 2生活    👌🏻*/
    goOutRefreshOrder: boolean = true;
    /** 外出 双倍出售   👌🏻*/
    goOutDoubleSell: boolean = true;
    /** 外出 双倍卸货   👌🏻*/
    goOutDoubleUnloading: boolean = true;


    /** 每日任务 立即完成  👌🏻 */
    EveryDayTaskComplete: boolean = true;
    /** 每日任务 奖励 双倍领取 👌🏻*/
    EveryDayTask_RewardDouble: boolean = true;
    /** 每日任务 总奖励 双倍领取  👌🏻 */
    EveryDayTaskTotal_RewardDouble: boolean = true;

    /** 支线任务 刷新  👌🏻 */
    BranchLineTaskRefresh: boolean = true;
    /** 支线任务 双倍领取  👌🏻 */
    BranchLineTaskDouble: boolean = true;


    /** 主线任务 双倍领取  👌🏻 */
    ThreadaskDouble: boolean = true;

    /** 成就 双倍领取  👌🏻*/
    AchievementDouble: boolean = true;

    /** 签到 双倍领取 👌🏻 */
    SignInDouble: boolean = true;


}
