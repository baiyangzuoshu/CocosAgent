export class ReportLog {
    mapID = 0; //关卡号
    pass = 0; //本次是否通关
    gkCount = 0; //本次是第几次该关卡结束
    shareCount = 0; //本关 总分享数
    adCount = 0; //本关总看广告数
    adOpen = 0; //本关打开广告弹窗数
    shareOpen = 0; //本关打开 分享弹窗数
    diamond = 0; //本关消耗钻石数
    restartPark = 0; //复活加解锁车位
    restart = 0; //纯复活未解锁车位
    lockPard = 0; //纯解锁车位
    refresh = 0; //刷新
    clean = 0; //消除
    sort = 0; //排序
    person = 0; //本关玩家成功运走蔬菜（小人）数
    time = 0; //本关玩家耗时数
    itemCont = 0; //消耗道具总数
    abnormal_status_type = 0; // 状态类型 0 是正常 1 就是重复 2就是卡关
}

export class ReportLogNew {
    mapID = 0; //关卡号
    pass = 0; //1结束且过关，2结束未过关，3未结束主动退出
    shareReward = 0; //本关分享成功获得奖励数
    trueShareCount = 0; //本关真分享数（通过真分享返回获得奖励）
    adReward = 0; //本关看广告成功获得奖励数
    trueAdCount = 0; //本关真实看广告数（月卡跳过不算）
    adOpen = 0; //本关打开广告弹窗数（无论是否获得广告奖励）
    shareOpen = 0; //本关打开 分享弹窗数（无论是否分享成功）
    diamond = 0; //本关消耗钻石数
    time = 0; //本关玩家耗时数
    restartPark = 0; //复活加解锁车位
    lockPard = 0; //纯解锁车位
    restart = 0; //纯复活未解锁车位
    refresh = 0; //刷新
    clean = 0; //消除
    sort = 0; //排序
    abnormal_status_type = 0; // 1：成功通关以及少于解锁三个车位的失败结算退出，2：重复通关，3：解锁三个车位后失败结算退出，4：解锁三个停车位后主动点返回退出，5：未解锁三个停车位但主动点返回退出
    gkCount = 0; //本次是第几次该关卡结束
    person = 0; //本关玩家成功运走蔬菜（小人）数
}

export interface NetPlay {
    change: number;
    odd: number;
    gold: number;
    diff: number;
    stage_id: number;
    map: string;
    stage: number;
}

export interface CarInfo {
    node: cc.Node;
    size: { width: number; height: number };
    angle: number;
    level: number; // 添加层级标记
    type: number;
    pos: { x: number; y: number; z: number };
}

export class WorldCar {
    nodePos: { x: number; y: number; z: number } | undefined;
    worldPos: { x: number; y: number; z: number } | undefined;
    type!: number;
    worldRotate = 0;
    color = 1;
    id = 0;
    level = 0;
    hideDir = false;
    hideColor = false;
    //传送带和停车场
    parentID = -1;
    frontID = -1;
    cars: number[] | undefined;
    //冰冻车
    iceState = false;
    iceLevel = 0;

    //
    state = 0;
}

export interface TableViewItem {
    scrollView: cc.ScrollView;
    itemPrefab: cc.Node;
    itemHeight: number;
    spacingY: number;
}

export interface TRole {
    bufa: number;
    sign_item: number;
    share_sign: number;
    max_stage: number;
    stage: number;
    no1: string;
    share_game: number;
    game_item: number;
    picture: number;
    on_off: number;
}

export class VipData {
    count = 0;
    end_time = 0;
    open = 0;
    start_time = 0;
    vip_level = 0;
    remain_time = 0;
    red = 0;
}

export interface TPlay {
    map: NetPlay[];
    ad_count: number;
    ad_max: number;
    stage: number;
    max_stage: number;
    current_stage: number;
    end_time: number;
}

export interface ItemUseResponse {
    items?: { id: number; num: number }[];
    share_game?: number;
    sign_item?: number;
}
