import type { PlayerProfile } from '../../sdk/hlddz-sdk';
import type { BakingContestEntryData } from '../DataModel/BakingContestTypes';
import type { FogAutoMergeRule } from '../ServerProxy/Protocol';

export interface HLDDZ_USER extends PlayerProfile {
    clientType: number;
    accountType: number;
    diamondCount: number;
    sessionKey: string;
    userid: string;
}

export const DEFAULT_REQUEST_OPTIONS = {
    ignoreCache: false,
    headers: {
        // 'Accept': 'application/json, text/javascript, text/plain',
    },
    timeout: 5000,
};

export interface ResponseData {
    code: number;
    data: unknown;
    msg: string;
    time: number;
}

export interface GameStatePatch {
    menus?: orderData[];
    bagCount?: number;
    bagId?: number;
    maps?: mapData[];
}

export interface GameMistStatePatch {
    bagCount?: number;
    bagId?: number;
    maps?: mapData[];
}

export interface TableViewItem {
    scrollView: cc.ScrollView;
    itemPrefab: cc.Node;
    itemHeight: number;
    spacingX?: number;
    spacingY: number;
    diffY: number;
    viewportCulling?: boolean;
    bufferRows?: number;
}

export interface PageViewItem {
    scrollView: cc.ScrollView;
    itemPrefab: cc.Node;
    itemParent?: cc.Node;
    itemHeight: number;
    spacingY: number;
    diffY: number;
    dynamicHeight?: boolean;
}

export interface PageViewProItem extends PageViewItem {
    columnCount?: number;
}

export type CaseMode = 'preserve' | 'upper' | 'lower';

export interface RoleData {
    bufa?: number;
    stage: number;
    max_stage: number;
    role_id: number;
    share_game: number;
    item: number;
    friends: number;
    friend_items: number;
    guide: string;
    items: { id: number; num: number }[];
    powerNum: number;
    power_time: number;
    order: string;
    order_id: number;
    maps: string;
    times: number;
    grids: string;
    store_count: number;
    store: string;
    orderData: string;
    taskReward: string;
    level: number;
    new_role: number;
    sudoku_reason: number;
    reason_time: number;
    sudoku_tag: number;
    ad: number;
    login: number;
    guide_trigger: number[];
    guide_action: string;
    effect_mode: number;
    tfversion: string;
    line_task_version: number;
}

export interface TcpServer {
    url: string;
    load: number;
}

export interface LoginResponse {
    items: [];
    boxs: [];
    line?: LinkTaskData[];
    role: RoleData;
    token: string;
    generators: genData[];
    maps: mapData[];
    servers: TcpServer[];
    first_subscribed_at?: number;
    new_reward: number;
}

export class ItemInfo {
    gitemid = 0;
    guid = 0;
    id = 0;
    num = 0;
}

export class ShopItem {
    cate = 0;
    count = 0;
    next = 0;
    desc = '';
    end_time = 0;
    img = '';
    max = 0;
    name = '';
    order = 0;
    type = 0;
    price: ItemInfo[] = [];
    shop_id = 0;
    show = 0;
    show_reward: ItemInfo[] = [];
}

export interface LoginRequest {
    session: string;
    name: string;
    openid: string;
    avatar: string;
    report: string;
    ab_test: string;
    platform: 0 | 1 | 2 | 3;
}

export interface ShopResponse {
    shop_conf: ShopItem[];
    shop: ShopItem[];
}

export class LinkTaskData {
    task_id = 0;
    count = 0;
    status = 0;
}

export interface LinkTaskRes {
    task: LinkTaskData[];
    level: number;
    bag_count: number;
    item_id: number;
    level_reward: Item[];
    new_reward?: Item[];
    mini_area_id?: number;
}

export interface EmptyRequest {}

export interface StageResponse {
    max_stage: number;
}

export interface ShopBuyResponse {
    id: number;
    num: number;
    guide?: number;
}
export interface ShopOrderResponse {
    token: string;
}

export interface ShopBuyRequest {
    items: { id: number; num: number }[];
    show: { id: number; num: number }[];
    id: number;
    count: number;
    ad: number;
    shop: ShopItem[];
    set_shop: ShopItem[];

    bag_count: number; //背包棋子数量
    item_id: number; //背包棋子id

    diamondcount: number; //本次扣除钻石数量
    leftdiamondcount: number; //剩余钻石数量
}
export interface ShopOrderRequest {
    id: number;
    cate: number;
}

export type ShopBuyToBoardResponse = Partial<ShopBuyRequest> & {
    maps?: mapData[];
    show_maps?: mapData[];
};

export interface ShopBuyToBoardSuccessData {
    response: ShopBuyToBoardResponse;
    sourceWorldPos: { x: number; y: number };
    guid: number;
}

export interface ReportRequest {
    data: string;
    type: number;
}
export interface ReportResponse {
    code: number;
    data: unknown;
    msg: string;
    time: number;
}

export interface shopData {
    items: itemsData[];
}

export class GlobalData {
    on_hook_time = 0;
    on_hook_max_energy = 0;
    lottery_cost = [];
    lottery_count = 0;
    lottery_buy = 0;
}

export interface uiCommonSkin {
    type: number;
    shop_id: number;
    texts: string[];
    callBack: string;
}

export interface dailyshowResponse {
    members: number; //剩余人数
    reset_time: number;
    start_stage: number; //报名初始值
    step: number; //当前连胜步数 若等于当前关卡为不跳。不等于就跳
    reward_tag: number; //0：不可领取， 1：可领取： 2是已领取
}
export interface itemsTxData {
    id: number;
    num: number;
    name: string;
    price: number;
}
export interface TXitems {
    id: number;
    item: itemsTxData[];
}

//二合
export interface PieceJson {
    item: number; //id
    mask: number; //0:没有遮罩 ，1：完全遮罩
    guid: number; //棋盘id
    end_time: number; //生成器截至事件
    gitemid: number; //唯一id
    num: number; //生成器数量
    state: number; //生成器状态
    type: number; //1是气泡，0是棋子 生成器
    shade?: number; //0:没有遮罩 ，1：半遮罩 ， 2：完全遮罩
}
export interface warehousePieceJson {
    item: number; //id
    guid: number; //唯一id
}

export interface effectRequest {
    id: number; //id
}

export interface PieceJsonPos {
    y: number;
    x: number;
    item: number;
    mask: number;
    guid: number;
    gitemid: number;
    end_time: number; //生成器截至事件
    state: number; //生成器状态
    num: number; //生成器数量
    type: number; //1是气泡，0是棋子 生成器
    airNumChange?: number; //气球数量变化（仅生成器增加时有值，增加的数量=新值-旧值，可能为负数）
    playCreateRevealTween?: boolean;
    playRevokeCreateTween?: boolean;
    skipIceBreakEffect?: boolean;
    shade?: number;
}

export interface tbBoard {
    pos: string;
    itemid: number;
    mask: number; //0:没有遮罩 ，1：半遮罩 ， 2：完全遮罩
}

export interface itemData {
    cate: number; //类型1货币2生成器3棋子4道具
    desc: string;
    id: number;
    name: string;
    res: number;
    level: number;
    update: number; //合成规则
    price: itemsData[]; //出售
    document: string; //图集
}

export interface currClickPos {
    y: number;
    x: number;
}

export interface mapData {
    end_time: number; //生成器截至事件
    gitemid: number; //唯一id
    guid: number; //棋盘id
    board_id?: number;
    id: number; //道具id
    num: number; //生成器数量
    state: number; //生成器状态
    index: number; //仓库格子位置
    choose?: boolean; //是否选中
    type: number; //1是气泡，0是棋子 生成器
    mask?: number; //只有迷雾棋盘才有。 0：没有遮罩 1：遮罩
    shade?: number; //0：没有没有 1：半遮罩  2：有信息的遮罩
}

export interface GiftOrderDetailOpenData {
    orderGuid: number;
    endTime: number;
    isCurrent: () => boolean;
}

export interface orderData {
    id?: number;
    guid: number;
    bills: billId[];
    show_reward: itemsData[];
    state: number; //订单状态 0:当前任务
    type: number; //0:普通订单
    end_time?: number; //类型9礼物订单的截止时间（服务端秒级时间戳）
    smile: number; //笑脸个数
    avatar: number; //订单头像
    chess_reward: number[]; //火焰狂热奖励
}
export interface billId {
    bill_id: number;
}
export interface successResponse {
    factory_open?: number;
    factory_items?: FactoryItem[];
    air_drop: number | null;
    air_drop_time: number | null;
    code: number;
    items: itemsData[] | null;
    show: itemsData[] | null;
    maps: mapData[] | null;
    left_time: number | null;
    store: mapData[] | null;
    store_count: number | null;
    menus: orderData[];
    msg: string;
    show_maps: mapData[] | null;
    heat_fire_gitemids?: number[] | null;
    fog_maps: mapData[] | null;
    pvp_count: number | null;
    item_id: number | null;
    show_items: itemsData[] | null;
    show_bag: mapData[] | null;
    fog_bag_count?: number;
    fog_bag_id?: number;
    fog_bag_array?: number[] | null;
    guide: number | null;
    new_max_generator_series?: number;
    new_max_generator_anime?: number;
    mini_area_id?: number;
    cake_notify?: number;
}

export interface GeneratorUpgradePopupData {
    series: number;
    itemId: number;
    anime?: number;
    guideID?: number;
    guideTriggerID?: number;
}

export interface PendingGeneratorUpgradePresentation {
    buildData: BuildData;
    previousLevel?: number;
}

export interface mistBroadResponse {
    season?: number;
    task_point?: number;
    auto_merge_open?: number;
    auto_merge_level?: number;
    auto_merge_rules?: FogAutoMergeRule[];
    upgrade_need?: number;
    entered?: number; //1 未进入，需要展示规则；0 或缺失沿用原流程
    fog_bag_count: number;
    items?: itemsData[] | null;
    fog_bag_id: number; //背包id
    fog_maps: mapData[] | null;
    end_time: number;
    bag: mapData[];
    point: number;
    reward: number[];
    show_items: itemsData[] | null;
    fog_bag_array?: number[] | null;
    board_index?: string; //服务端棋盘进度；在 DataModel 转为数值，字符串 "0" 也需保存
}

export interface taskResponse {
    show?: Item[];
    task: task[];
    task_point: task_point;
    task_level?: number; //任务档位等级；缺失或为 0 时使用用户当前等级
}

export interface task {
    count: number; //当前数量
    status: number; //任务状态：0未完成。1已完成 .2已领取
    task_id: number; //任务id
}

export interface task_point {
    grand_count: 0;
    point: number;
    reward: null; //领取
    season: number; //结束时间
    start_time?: number; //任务开启时间，秒级时间戳；兼容旧回包缺失
    star_count: number; //星星数量
    last_star?: number; //上赛季扣星通知，0:不弹，1:弹
}

export interface clipperRequest {
    dests: string; //guid 字符串
    gitemid: number; //gitemid
}

export interface StageResponse {
    max_level: number;
}

export interface powerResponse {
    items: itemsData[] | null; //变化道具
    power_time: number; //截至时间
}

export interface speedResponse {
    items: itemsData[] | null; //变化道具
    level: number; //等级
}

export interface acquireRequest {
    dest: number; //目的地格子id
}

export interface acquireResponse {
    bag_count: number;
    bag_id: number; //背包id
    maps: mapData[];
    show_maps: mapData[];
}

export interface enterResponse {
    grids?: string | boardMaskData[] | null;
    card_bag_count: number;
    card_id: number;
    air_drop: number;
    air_end_time: number;
    air_tag: number; //领取的数量tag
    items: itemsData[] | null;
    maps: mapData[] | null;
    good_feedback: number;
    show_bag: mapData[] | null;
    bag_count: number;
    bag_id: number;
    menus: orderData[] | null;
    msg: string;
    show_maps: mapData[] | null;
    super_times: number; //每周首次八倍速
    heatfire_end_time: number; //火焰狂热截至时间
    heatfire_count: number; //火焰狂热领取的数量
    heatfire_tag: number; //火焰狂热领取挡位 1-3
    fivestar_end_time: number; //浣熊订单 五星卡截至时间
    fivestar_tag: number; //浣熊订单 五星卡是否弹出 0：没有
    carnival_tag: number; //能量狂欢是否弹出 0：没有
    carnival_end_time: number; //能量狂欢时间
    card_carnival_tag: number; //卡包狂欢是否弹出 0：没有
    card_carnival_end_time: number; //卡包狂欢时间
    bubble_count: number; //看广告气泡次数
    build_count: number; //看广告生成器次数
    pending: number[]; //未领取的宝箱id
    task_reward: Item[]; //未领取奖励显示
    last_star: number; //上赛季扣心通知
    heatfire_first_tag: number; //火焰狂热首次弹窗 0：没有
    gift_stack_first_tag?: number; //礼物叠叠首次弹窗 1：显示，0/缺失：不显示
    first_enter: number; //首次进入游戏 0：没有 1:有
    max_good_feedback: number; //最大笑脸数
}

export class GiftData {
    type = 0;
    id = 0;
    price: Item[] = [];
    reward: Item[] = [];
    name = '';
    res = '';
    count = 0;
    gift_id = 0;
    max = 0;
    value: number[] = [];
    refresh_time = 0;
}

export interface GiftEntryData {
    giftId: number; // tbgift.gift_id，主界面入口和打开礼包使用
    endTime: number;
    displayName?: string;
    iconName?: string;
    showCountdown?: boolean;
}

export interface GiftConf {
    type: number;
    id: number;
    name: string;
    price: { Id: number; Num: number }[];
    reward: { Id: number; Num: number }[];
    value: number[];
}

export interface daily_reward {
    id: number;
    point: number;
    reward: httpItem[];
    show_number: number;
    show_reward: number;
    type: number;
}
export interface bubbleConf {
    discount: httpItem[];
    id: number;
    price: httpItem[];
}
export interface globalConf {
    id: string;
    price: httpItem[];
}
export interface taskConf {
    id: number;
    sneed: number;
    need: number;
    cate: number;
    name: string;
    desc: string;
    reward_daily: number;
    point: number;
    rewards: httpItem[];
    res: string;
    rank: number;
}
export interface httpItem {
    Id: number;
    Num: number;
}

export interface boxResponse {
    box_info: number[];
}

export interface ErrorResponse {
    msgId: string;
    msg: string;
    code?: number;
    /** 本地来源标记，仅真实 HTTP 业务错误回包设置。 */
    isHttpError?: boolean;
    /** 本地展示标记，不发送给服务器。 */
    suppressTip?: boolean;
}

export interface sellRequest {
    source: number;
    id: number;
    type: number;
}

export interface openRequest {
    source: number;
}

export interface tearRequest {
    gitemlist: string; //逗号分隔的gitemid列表
}

export interface buyRequest {
    id: number;
    cate?: number;
}

export interface gowarehouseRequest {
    source: number; //棋盘id guid
    item: number; //gitemid
}

export interface leavewarehouseRequest {
    dest: number; //棋盘id guid
    item: number; //gitemid
}

export interface PendingWarehouseRequest {
    gitemid: number;
    dest: number;
    x: number;
    y: number;
}

/** Protobuf 省略的 num 表示该材料库存归零。 */
export interface FactoryItem {
    id?: number;
    num?: number;
}

export interface FactoryMergeResult {
    targetId: number;
    rewards: Item[];
}

/** 工厂收取时的棋盘快照，独立于普通仓位和服务端协议。 */
export interface FactoryCollectRequest {
    x: number;
    y: number;
    guid: number;
    gitemid: number;
    itemId: number;
    fromWarehouseDrop?: boolean; // 拖入时已吸附到仓库，跳过重复飞行，成功后通知仓库引导。
}

export interface PendingMistBagRequest {
    dest: number;
    x: number;
    y: number;
    owner: object;
}

export interface PendingMistSellRequest {
    x: number;
    y: number;
    gitemid: number;
    itemId: number;
}

export interface mergeRequest {
    source: number; //来源棋盘id 拖动X
    dest: number; //目标棋盘id 拖动到x
}

export interface buildRequest {
    id: number;
    dest?: number; //客户端算出来的格子位子
    source: number; //生成器 guid
    cate?: number; //是否是广告
}

export interface buildAutoRequest {
    id: number;
    dest: string; //客户端算出来的格子位子
    source: number; //生成器 guid
}

export interface tbSpecial {
    id: number;
    chessid: number;
    name: string;
    desc: string;
    price: itemsData[];
    reward: number;
    time: number;
}

export interface tbGem_cost {
    time: number; //最大时间区间(秒）
    gem: number; //宝石
}

export interface tbIce {
    id: number;
    fromid: itemsData[];
    desc: string;
    time: number;
}

export interface tbspeed {
    id: number; //倍速
    next: number; //下一级
    level: number; //开放等级
    energy: number; //所需体力
    lucky: number; //幸运道具索引
}

export interface tblevel {
    id: number; //等级
    order_count: number; //笑脸个数
    exp: ItemInfo[]; //经验
    smile_reward: ItemInfo[]; //笑脸奖励规则（体力:等级）
    reward: ItemInfo[]; //奖励
    lock: ItemInfo[]; //解锁功能
    action: ItemInfo[]; //提示
}

export interface tbchess {
    id: number; //倍速
    series: number; //生成器类型
    subseries: number; //棋子类型
    name: string; //名字
    level: number; //等级
}

export interface tbLottery {
    id: number;
    name: string; // 名字
    res: number; // 资源
    pro: number; // 概率
}

export interface tbLotteryRule {
    id: number;
    name: string; // 名字
    rule: number; // 送球数量
}

export interface tbLotteryReward {
    id: number;
    name: string; // 名字
    res: number; // 资源
    points: number; // 积分
}

export interface PlayTestRequest {
    dest: number;
}

export interface genData {
    end_time: number;
    guid: number;
    id: number;
    num: number;
    state: number;
    isUse: boolean;
}

export interface boardData {
    item: number;
    mask: number;
    guid: number;
}

export interface boardMaskData {
    guid: number;
    mask: number;
}

export interface itemsData {
    end_time?: number;
    guid?: number;
    id: number;
    num: number;
    state?: number;
    gitemid: number; //唯一id
    type: number; //1是气泡，0是棋子 生成器
}

/**
 * 根据需要的钻石数，获取推荐的购买档位配置
 */
export interface CPBuyResult {
    // 推荐的购钻id（充值时调用接口需要）
    shopid: number;
    // 缺少的钻石
    lacknum: number;
    //需要的金额
    chargePrice: number;
    // 充值的钻石数
    getDiamondNum: number;
}

export class BuildData {
    area = 0;
    gitemid = 0;
    id = 0;
    level = 0;
    upgrade_end_time = 0;
    x = 0;
    y = 0;
}

export interface BuildRequest {
    building_id: number;
    x: number;
    y: number;
    area: number;
    id: number;
    task_id?: number;
}

export interface BuildInfoResponse {
    area: number;
    model: number;
    show: BuildData[];
    long_id: number;
    long_tag: number;
    mini_area?: number[];
}

export interface BuildTaskGotoGameEventData {
    waitForGuideCompletion?: boolean;
    guideCompletionFinished?: boolean;
}

export interface BuildModelRequest {
    id: number;
}

export class SignDay {
    day = 1;
    tag = 0;
    reward: ItemInfo[] = [];
}

export class SignTaskReward {
    id = 1;
    tag = 0;
    days = 7;
    reward: ItemInfo[] = [];
}

export interface SignInfoResponse {
    count: number;
    roundCount: number;
    daily: SignDay[];
    login_tag: number;
    reward: SignTaskReward[];
    total_day: number;
}

export interface NewRewardProgressResponse {
    id: number;
    days: number;
    reward: ItemInfo[];
    tag: number;
}

export interface NewRewardInfoResponse {
    active: number;
    start_time: number;
    end_time: number;
    count: number;
    login_count: number;
    can_reward: number;
    reward: NewRewardProgressResponse[];
}

export interface NewRewardClaimResponse extends NewRewardInfoResponse {
    show: ItemInfo[];
    items: unknown[];
}

export interface SevenRewardDayData {
    id: number;
    day: number;
    reward: ItemInfo[];
    claimed: boolean;
}

export interface SevenRewardDataChangedEvent {
    autoOpen: boolean;
}

export interface SevenRewardTaskCompletedEvent {
    taskId: number;
}

export class ShareData {
    day = 1;
    role_id = 1;
    avatar = '';
    tag = 0;
    reward: ItemInfo[] = [];
}

export class ShareTaskData {
    id = 1;
    tag = 0;
    days = 7;
    reward: ItemInfo[] = [];
}

export interface ShareInfoResponse {
    count: number;
    daily: ShareData[];
    share_tag: number;
    reward: ShareTaskData[];
    total_day: number;
    share_role_id: number;
    owner_role_id: number;
    reward_count: number;
    share_name: string;
}

export interface ShareRewardResponse {
    count: number;
    reward_count?: number;
    daily?: ShareData[];
    show?: Array<{ id: number; num: number }>;
}

export interface ShareTaskRewardResponse {
    count: number;
    reward?: ShareTaskData[];
    show?: Array<{ id: number; num: number }>;
}

export class AreaData {
    public id = 1; //所属区域ID
    public x = 0;
    public y = 0;
}

export class OrnamentData {
    public uid = 0;
    public itemid = '';
    public x = 0; //地图格子坐标
    public y = 0; //地图格子坐标
}

export class AreaMini {
    public id = 0;
    public x = 0;
    public y = 0;
}

export interface MapData {
    id: number;
    version: string;
    width: number;
    height: number;
    builds: Array<{ id: number; uid: number; x: number; y: number }>;
    paths: PathData[];
    pathPoints: PathData[];
    ornaments: OrnamentData[];
    areaArr: number[];
}

export class PathData {
    public id = 1;
    public sort = 1;
    public x = 0;
    public y = 0;
}

export interface Item {
    id: number;
    num: number;
}

export interface LineTask {
    id: number;
    next: number;
    cate: number;
    value: number;
    need: number;
    Building: number[];
    pos: string;
    name: string;
    chess_rewards: Item[];
    exp_rewards: Item[];
    level: number;
    show: string;
}

export interface roleLotteryMapData {
    position: number; // 位置
    color_item: number; // 颜色
}

export interface roleLotteryRemoveData {
    number: number; // 获得卡包数量
    remove_type: number; // 消除类型
    remove: number[]; // 消除位置
}

export interface roleLotteryData {
    round: number; // 轮次
    number: number; // 消除获得卡包数量
    main_pos: number[]; // 幸运色位置
    map: roleLotteryMapData[]; // 地图数据
    new_put: number[]; // 新放入的元素
    remove: roleLotteryRemoveData[]; // 消除数据
    init_number: number; // 初始卡包数量
}

export interface roleLotteryRewardConfig {
    id: number;
    name: string;
    res: number;
    document: string;
    points: number;
    reward: Array<{ id: number; num: number }>;
}

// 对对碰信息
export interface roleLotteryInfoResponse {
    match_count?: number; // 本期已开始的对局次数
    match_skip?: number; // 开放跳过动画所需的对局次数
    reward_config?: roleLotteryRewardConfig[] | null; // 本期进度奖励配置
    main: number; // 幸运色
    round: number; // 播放轮次
    type: number; // 阶段
    sweep?: number; // 本局展示模式：0 普通，1 扫荡；旧对局默认普通
    data: roleLotteryData[]; // 轮次数据
}

// 对对碰开始游戏
export type roleLotteryRequest =
    | { id: number; sweep?: 0 } // 普通模式指定幸运色
    | { sweep: 1 }; // 扫荡模式由服务端沿用上次幸运色，不传 id

export interface roleLotteryResponse {
    match_count?: number; // 包含本局的本期对局次数
    main: number; // 幸运色
    round: number; // 播放轮次
    type: number; // 阶段
    sweep?: number;
    data: roleLotteryData[];
    show: itemsData[];
}

// 对对碰继续游戏
// cate 0 继续1 退出
export interface roleLotteryDoRequest {
    cate: number; // 分类
    count: number; // 播放轮次
}

export interface roleLotteryDoResponse {
    main: number; // 幸运色
    round: number; // 播放轮次
    data: roleLotteryData[];
    sudoku_reason: number; // 积分
    tag: number; // 奖励领取进度
    show_items: ItemInfo[]; // 要显示的奖励
}

// 对对碰补充卡包
export interface roleLotteryCostRequest {
    type: number;
}

export interface roleLotteryCostResponse {
    main: number; // 幸运色
    round: number; // 播放轮次
    type: number; // 阶段
    data: roleLotteryData[];
    sudoku_reason: number; // 积分
    tag: number; // 奖励领取进度
    show_items: ItemInfo[]; // 要显示的奖励
}

export interface roleLotteryRewardResponse {}

export interface activityItemData {
    id: number; // 活动id
    season: number; // 排期id
    start_time: number;
    end_time: number;
    state: number; // 活动状态
    group: number; // 活动组
}

export interface ActivityRewardInfo {
    type: number; // 奖励类型
    show: Item[]; // 奖励
    values: number[]; // 其他数据
}

export interface ActivityInfo {
    id: number; // 活动id
    season: number; // 排期id
    season_begin: number; // 赛季开始标记
    season_end: number; // 赛季结束标记
    end_tag: number; // 结束标签
    reward_info: ActivityRewardInfo[]; // 奖励
}

export interface activityGetResponse {
    show: activityItemData[];
    activity_info: ActivityInfo[];
}

export interface CardCollectCardInfo {
    id: number;
    num: number;
    new: number;
}

export interface CardCollectGroupReward {
    id: number;
    reward: Item[];
}

export interface CardCollectExchangeInfo {
    cardId: number;
    exchangeNum: number;
    star: number;
}

export interface CardCollectStationSuccessData {
    id: number;
    rewards: Item[];
}

export interface CardCollectionOpenShow {
    id: number;
    num: number;
    new: number;
}

export interface CardCollectionOpenDiagnosticContext {
    readonly response: string;
    readonly receivedAtMs: number;
    readonly serverTimeSeconds: number;
    readonly originalId: string;
    readonly originalIdType: string;
}

export interface CardCollectionOpenData {
    id: number;
    cardInfos: CardCollectionOpenShow[];
    diagnosticContext?: CardCollectionOpenDiagnosticContext;
}

export interface CardCollectionTaskInfo {
    cate: number;
    num: number;
}

export interface CardCollectionInfoResponse {
    cards: CardCollectCardInfo[];
    album_tier: number; // 0 普通卡册，1 升级卡册
    can_restart: boolean; // 当前是否允许升级或重置
    album_round: number; // 服务端卡册轮次
}

export interface CardCollectionOpenResponse {
    card_bag_count: number;
    card_id: number;
    original_id: number;
    can_restart: boolean; // 本次开包后是否允许升级或重置
    cards: CardCollectCardInfo[];
    show: CardCollectionOpenShow[];
    big_reward: Item[] | null;
    rewards: CardCollectGroupReward[] | null;
}

export interface CardCollectionReadRequest {
    id: number;
}

export interface CardCollectionRestartRequest {
    season: number;
    expected_round: number;
}

export interface CardCollectionRestartResponse extends CardCollectionInfoResponse {
    show: ItemInfo[];
}

export interface CardCollectRestartSuccessData {
    reward?: Item;
}

export interface CardCollectionReadResponse {
    cards: CardCollectCardInfo[];
}

export interface CardCollectionStationRequest {
    id: number;
    card: string;
}

export interface CardCollectionStationResponse {
    show: ItemInfo[];
    cards: CardCollectCardInfo[];
}

export interface WinRobotData {
    id: number; //机器人id
    random: number; //随机值
    inc_dec: number; //增加减少
}

export interface WinRoundData {
    count: number; //金币数量
    show_tag: number; // 完成提示：0 不弹，1 待展示确认
    reward_tag: number; // 是否领取奖励
    robot: string; //机器人数据
    round: number; //轮次
    season: number; //赛季
    start_time: number; //开始时间
    end_time: number; //结束时间
    state: number; //轮次状态
    rank: number; //排名
}

export interface CoinRaceCompleteTipData {
    season: number;
    round: number;
}

export interface WinInfoResponse {
    end_tag: number; //
    show: WinRoundData[]; // 轮次数据
}

export interface WinRewardResponse {
    end_tag: number; //
    show_reward: ItemInfo[]; // 要显示的奖励
    show_extra: ItemInfo[]; // 要显示的附加奖励
    rank: number; // 排名
}

export interface WinStartResponse {
    end_tag: number; //
    show: WinRoundData[]; // 轮次数据
}

export interface WinProgressData {
    id: number; // 玩家id
    index: number; // 节点索引
    time: number; // 时间
    boxRank?: number; // 已播放宝箱动画的名次
}

export interface WinAniData {
    round: number; // 轮次
    progress: WinProgressData[]; // 进度数据
    season: number; // 排期id
}

export interface RealPlayerInfo {
    avatar: string; // 玩家头像
    count: number; // 数量
    end_time: number; // 数量修改时间
    name: string; // 玩家名字
    rank: number; // 排名
    reward_tag: number; // 奖励标记
    role_id: number; // 玩家id
    room_id: string; // 房间id
    round: number; // 轮次
    season: number; // 排期id
    start_time: number; // 开始时间
    state: number; // 状态
}

export interface RealRobotPlayerInfo {
    id: number; // 玩家id
    inc_dec: number; // 增加减少
    random: number; // 随机值
    rank: number; // 排名
    robot: number; // 机器人头像id
    start_time: number; // 开始时间
}

export interface RealHistoryInfo {
    round: number; // 轮次
    rank: number; // 排名
}

export interface RealInfoResponse {
    end_tag: number; //结束标记
    history: RealHistoryInfo[];
    role_info: RealPlayerInfo[]; // 展示信息
    robot_info: RealRobotPlayerInfo[]; // 机器人信息
}

export interface RealRewardResponse {
    end_tag: number; //结束标记
    history: RealHistoryInfo[];
    items: ItemInfo[]; // 奖励
    show_reward: ItemInfo[]; // 要显示的奖励
}

export interface RealStartResponse {
    end_tag: number; //结束标记
    history: RealHistoryInfo[];
    role_info: RealPlayerInfo[]; // 展示信息
    robot_info: RealRobotPlayerInfo[]; // 机器人信息
}

export interface RealProgressInfo {
    role_id: number; // 玩家id
    count: number; // 数量
    end_time: number; // 分数到达时间
}

export interface RealAniData {
    round: number; // 轮次
    season: number; // 排期id
    progress: RealProgressInfo[]; // 进度数据
}

export interface GameActivityEntryData {
    activityId: number; // 活动id
    visible: boolean; // 是否可见
    progress: number; // 当前数量
    max: number; // 最大数量
    rank: number; // 排名
    hasStart?: boolean; // 真人pk是否开局
    end_time?: number; // 真人pk结束时间
    hint?: number; // 红点数量
    bakingContest?: BakingContestEntryData; // 烘焙大赛状态与玩家积分
}

export interface CommonRewardFlyItemData {
    id: number; // 物品id
    num: number; // 物品数量
    worldPos: cc.Vec2; // 世界坐标位置
    size?: cc.Size; // 世界坐标尺寸
    sourceSpriteFrame?: cc.SpriteFrame; // 兑换前后图标不同时，沿用起点的图标
    destNode?: cc.Node;
    arrived?: boolean;
}

export interface CommonRewardFlyTarget {
    itemId: number;
    destNodes: cc.Node[];
}

export interface CommonRewardFlyItemArrivedData {
    itemId: number;
    destNode: cc.Node;
}

export interface CommonRewardFlyData {
    items: CommonRewardFlyItemData[];
}

export interface CommonRewardFlyRequestData {
    flyData: CommonRewardFlyData;
    callBack?: string;
    blockInput?: boolean;
    managedByUIManager?: boolean;
    skipStartIcon?: boolean;
    skipGetRewardSound?: boolean;
}

export interface CommonRewardFlyResourceFirstArrivedData {
    itemId: number; // 到达的资源 id
    duration: number; // 首个飞行特效到最后一个飞行特效到达的时间（秒）
    destNode?: cc.Node; // 实际到达节点，仅拥有该节点的资源条刷新
}

export interface CommonRewardFlyResourceFinishedData {
    itemId: number; // 完成飞行的资源 id
    destNode: cc.Node; // 实际到达节点，仅拥有该节点的资源条停止反馈
}

export interface GuideCommonTargetConfig {
    /** 相对 hostUI 的静态节点路径。 */
    paths?: string[];
    /** 动态节点解析器标识。 */
    resolverKey?: string;
}

export type GuideCommonCutoutShape = 'rect' | 'ellipse';

export type GuideCommonCutoutBoundsConfig =
    | {
          /** 相对 hostUI 的区域节点路径，读取节点自身的矩形范围。 */
          targetPath: string;
          center?: never;
          size?: never;
      }
    | {
          targetPath?: never;
          /** 遮罩坐标系中的固定中心点。 */
          center: cc.Vec2;
          /** 镂空区域大小；椭圆使用此矩形作为外接矩形。 */
          size: cc.Size;
      };

export type GuideCommonRectCutoutConfig = GuideCommonCutoutBoundsConfig & {
    shape: 'rect';
    /** 遮罩坐标系中的可选圆角半径。 */
    radius?: number;
};

export type GuideCommonEllipseCutoutConfig = GuideCommonCutoutBoundsConfig & {
    shape: 'ellipse';
};

export type GuideCommonCutoutConfig = GuideCommonRectCutoutConfig | GuideCommonEllipseCutoutConfig;

export interface GuideCommonMaskConfig {
    show?: boolean;
    cutouts?: GuideCommonCutoutConfig[];
}

export interface GuideCommonHighlightConfig {
    blockTarget?: GuideCommonTargetConfig;
    passTarget?: GuideCommonTargetConfig;
}

export type GuideCommonFingerType = 'target' | 'move';

export interface GuideCommonFingerConfig {
    /** 相对 hostUI 的目标路径；显示步骤时优先按目标实际位置定位。 */
    targetPath?: string;

    /** 起点，配置在引导层坐标系 */
    startPos?: cc.Vec2;

    /** 终点，配置在引导层坐标系 */
    endPos?: cc.Vec2;
}

export interface GuideCommonConfig {
    /** 当前步骤依赖的业务 UI。 */
    hostUI: string;
    /** 目标输入只执行业务，由宿主在真实完成后切换子步骤。 */
    waitForHost?: boolean;
    /** 最后一步等待完成上报成功，失败时保留当前步骤重试。 */
    waitForFinishRequest?: boolean;
    mask: GuideCommonMaskConfig;
    highlight?: GuideCommonHighlightConfig;
    finger?: GuideCommonFingerConfig;
}

export interface GuideCommonOpenData {
    id: number;
    subId: number;

    /** 默认 true；false 时只创建并准备引导。 */
    showImmediately?: boolean;
}

export interface GuideCommonResolverConfig {
    key: string;
    resolver: () => cc.Node[] | null | undefined;
}

export interface GuideCommonPrepareOptions extends GuideCommonOpenData {
    /** 加载失败保留服务端进度，由宿主提供显式重试。 */
    preserveProgressOnFailure?: boolean;
    resolvers?: GuideCommonResolverConfig[];
}

export interface CommonHintData {
    type: number;
    num: number;
    isJump: boolean;
}

export type GuideCommonCloseReason = 'finished' | 'ui-transition';
export type GuideCommonCloseHandler = (reason: GuideCommonCloseReason) => void;

export interface Pos {
    x: number;
    y: number;
}

export type QuickSellRequest = {
    x: number;
    y: number;
    showRevoke?: boolean;
};

export type BuildGeneratorRequest = {
    sourceX: number;
    sourceY: number;
    targetX: number;
    targetY: number;
    itemId: number;
    sourceGuid: number;
    sourceItemPos: cc.Vec2;
    sourceTopPos: cc.Vec2;
    generatorPieceFlightReadyAt?: number;
    guideTriggerId?: number;
};

export type PendingSandRequest = {
    x: number;
    y: number;
    gitemid: number;
    sourceItemId: number;
    owner?: object;
};

export type PendingBuildRequest = BuildGeneratorRequest & {
    requestId: number;
    targetKey: string;
    sourceGitemid?: number;
    localSourceNumBase?: number;
    localSourceNumCost?: number;
    localSourceNumExhausted?: boolean;
    powerRequest?: buildRequest;
};

export type GeneratorPowerState = {
    owner: object;
    pending: boolean;
    availablePower: number;
    requiredPower?: number;
};

export type BubbleBreathNode = cc.Node & {
    __bubbleBreathBaseScaleX?: number;
    __bubbleBreathBaseScaleY?: number;
    __bubbleBreathBaseY?: number;
    __bubbleBreathTween?: cc.Tween;
};

export type BoardBuildTransition = {
    sourceX: number;
    sourceY: number;
    targetX: number;
    targetY: number;
};

export interface PieceEmitType {
    dataPrivate: {
        newj: PieceJsonPos;
        oldj: PieceJsonPos | null;
        newX: number | undefined;
        newY: number | undefined;
        cate: number;
        pvpAddCount?: number;
        optimisticMove?: boolean;
        skipMoveSideEffects?: boolean;
        onBoardTransitionFinished?: () => void;
        mergeRequestId?: number;
        generatorUpgrade?: GeneratorUpgradePopupData;
        autoGeneratorGitemids?: number[];
        bubbleGuideTargetGitemid?: number;
    };
    auto: boolean;
    userOperation?: boolean;
    mergeBuildTransition?: BoardBuildTransition;
    mergeBuildTransitions?: BoardBuildTransition[];
}

export class FogItemReward {
    series = 0;
    id = 0;
    new = 0;
}

export interface CollectionResponse {
    items?: FogItemReward[];
    collectionItems?: FogItemReward[];
    reward?: number[];
}

export interface FogTaskResponse {
    auto_merge_open?: number;
    task_point: number;
    task_vip: number;
    task_reward: number[];
    task_vip_reward: number[];
    show_items: ItemInfo[];
}

export class SeasonTask {
    task_id = 0;
    count = 0;
    status = 0;
    cate = 1;
    show_need = 0;
    show_reward: Item[] = [];
}

export interface SeasonResponse {
    vip: number;
    reward: number[];
    vip_reward: number[];
    show_items: ItemInfo[];
    task: SeasonTask[];
    point: number;

    infinite: number;
}

export interface FogCollectionReward {
    handbook: { items: FogItemReward[]; reward: number[] };
    show_items: ItemInfo[];
}

export interface GiftResponse {
    gift: GiftData[];
    bag_count: number; //背包棋子数量
    item_id: number; //背包棋子id
    show: { id: number; num: number }[];
}

export class ClientEvent {
    private constructor() {}
    static readonly JsonSocketMessage = 'JsonSocketMessage';
    static readonly JsonSocketError = 'JsonSocketError';
    static readonly JsonSocketClose = 'JsonSocketClose';
    static readonly JsonSocketOpen = 'JsonSocketOpen';
    static readonly BinSocketError = 'BinSocketError';
    static readonly BinSocketClose = 'BinSocketClose';
    static readonly BinSocketOpen = 'BinSocketOpen';
    static readonly BinSocketReady = 'BinSocketReady';
    static readonly BinSocketVerified = 'BinSocketVerified';
    static readonly ApiRequestSucceeded = 'ApiRequestSucceeded';
    static readonly ApiResponseApplied = 'ApiResponseApplied';
    static readonly RuntimeError = 'RuntimeError';

    static readonly RenderCurrency = 'UpdateCurrency';
}

export type TouchNodeWithListener = cc.Node & {
    _touchListener?: { setSwallowTouches(swallow: boolean): void };
};

export interface UIViewLoadingData {
    owner: object;
    loading: boolean;
    failed?: boolean;
}

export interface ApiRequestSucceeded {
    requestId: string;
    msgId: string;
    param: unknown;
    response: unknown;
}

export interface ApiResponseApplied {
    msgId: string;
    data: object;
}

export interface DriftBoardScoreSource {
    response: object;
    x: number;
    y: number;
}

export interface DriftScoreFlight {
    requestId: string;
    planId: number;
    score: number;
    kind: 'board' | 'order';
    worldPos: { x: number; y: number };
}
