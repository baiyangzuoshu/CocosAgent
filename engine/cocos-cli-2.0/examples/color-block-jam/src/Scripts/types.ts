//import type { PlayerProfile } from 'hlddz-sdk';
import { PlayerProfile } from "../sdk/hlddz-sdk";

export interface HLDDZ_USER extends PlayerProfile {
    clientType: number;
    accountType: number;
    sessionKey: string;
    userid: string;
}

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
    match = 0; //匹配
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
    match = 0; //匹配
    refresh = 0; //刷新
    clean = 0; //消除
    Field1 = 0; // 开始前使用  局外道具-加时间    次数
    Field2 = 0; // 开始前使用  局外道具-火箭    次数
    Field3 = 0; // 使用  局内道具-冻结时间    次数
    Field4 = 0; // 使用  局内道具-火箭    次数
    Field5 = 0; // 使用  局内道具-锤子    次数
    Field6 = 0; // 使用  局内道具-吸尘器    次数
    Field7 = 0; // 使用  复活道具-加20秒    次数
    Field8 = 0; // 使用  复活道具-特殊门禁打开    次数
    Field9 = 0; // 使用  复活道具-其他机制锁死  次数
    Resulte1 = 0; // 本关卡ID是第几次尝试 （这个玩法同一关会失败多次，所以需要新增这个上报）次数数值由后台存储【当前关卡累计尝试次数】
    Resulte2 = 0; // 本关开始前 连胜buff  （以实际获得的连胜奖励等级为准，是几就上报几）上报数值枚举：0-无连胜，1-连胜1次，2-连胜2次，……5-连胜5次
    Resulte3 = 0; // 开始前 万能变色buff。 上报数值枚举：0-没有方块变万能色1-本局1个方块变万能色， 2-2个方块，3-3个方块（几个方块指的是变色的方块占几个格子）
    Resulte4 = 0; //移动次数
    Resulte5 = 0; //0没作弊，1作弊,如果 本关移动次数<方块数且未使用任何锤子/吸尘器/火箭（这里数值非常保守了），则判定为作弊。该玩家数据不上排行榜，也不上关卡榜
    Resulte6 = 0; //分组id
}
export interface ResponseData {
    code: number;
    data: unknown;
    msg: string;
    time: number;
}

export interface RequestResult {
    ok: boolean;
    status: number;
    statusText: string;
    data: string;
    text: <T>() => T;
    headers: string;
}
export const DEFAULT_REQUEST_OPTIONS = {
    ignoreCache: false,
    headers: {
        // 'Accept': 'application/json, text/javascript, text/plain',
    },
    timeout: 5000,
};

export interface TableViewItem {
    scrollView: cc.ScrollView;
    itemPrefab: cc.Node;
    itemHeight: number;
    spacingY: number;
    spacingX: number;
    diffY: number;
}

export type CaseMode = 'preserve' | 'upper' | 'lower';

export interface RoleData {
    auto_guide: number;
    auto_count: number;
    auto_open: number;
    stage: number;
    casual_stage?: number;
    max_stage: number;
    casual_max_stage?: number;
    role_id: number;
    share_game: number;
    casual_share_game?: number;
    item: number;
    friends: number;
    friend_items: number;
    guide: string;
    items: { id: number; num: number }[];
    powerNum: number;
    power_time: number;
    casual_cake_time?: number;
    order: string;
    order_id: number;
    reset_time: number;
    ad: number;
    last_win: number;
    cha_guide: number;
    stage_guide: number; //关卡引导
    guide2: number;
    guide3: number;
    guide4: number;
    guide5: number;
    guide6: number;
    guide7: number;
    guide11?: number;
    first_guide: number;
    ad_level: number;
    on_off: number;
    bufa: number;
    diamon_type: number;
    mode_type: number;
    ad_cooldown_time: number;
    new_user?: number;
    guide_new_role?: number;
    unlock_other_mode_stage: number;
}

export interface LoginResponse {
    items: [];
    boxs: { stage_id: number }[];
    casual_boxs: { stage_id: number }[];
    role: RoleData;
    token: string;
    new_user?: number;
}

export interface LoginRequest {
    session: string;
    name: string;
    openid: string;
    avatar: string;
    report: string;
    mode_type: number;
    ab_test: string;
}

export interface StageResponse {
    max_stage: number;
    wx_stage_max: number;
    stage_list: string[];
}

export interface StageRequest {
    pl: number;
}

export interface PlayTestRequest {
    id: number;
}

export interface StageModeRequest {
    type: number;
}

export interface RankRequest {
    cate: number;
}

export interface PlayResponse {
    ad_count: number;
    ad_max: number;
    current_stage: number;
    end_time: number;
    link_count: number;
    max_stage: number;
    stage: number;
    map: string;
    plan: TPlan;
    friends: number;
    day_max: number;
    map_plan: string;
    last_lose: number;
    start_time: number;
    level: number;
    guide_level: number;
}
export interface StageBuyResponse {
    id: number;
    count: number;
}
export interface StagUseResponse {
    id1: number;
    count1: number;
    id2: number;
    count2: number;
}
export interface ShopBuyResponse {
    id: number;
    num: number;
}
export interface ShopOrderResponse {
    id: number;
    cate: number;
}

export interface RoleInfoRespose {
    id: number;
}

export interface ShopBuyRequest {
    id: number;
    count: number;
    left: number;
    items: { id: number; num: number }[];
    show: { id: number; num: number }[];
}

export interface ShopBuyPowerRequest {
    items: { id: number; num: number }[];
    show: { id: number; num: number }[];
    id: number;
    count: number;
    guide7: number;
    guide6: number;
    left: number;
}
export interface ShopOrderRequest {
    token: string;
}

export interface ShopItem {
    items: { id: number; num: number }[];
    show: { id: number; num: number }[];
}

export interface AdCooldownResponse {
    ad_cooldown_time: number;
}

export interface GuildRequest {
    guild: string;
}

export interface GuildResponse {
    guild: string;
}

export interface MapPlayRequest {
    id: number;
}

export interface MapPlayResponse {
    ad_count: number;
    ad_max: number;
    current_stage: number;
    end_time: number;
    max_stage: number;
    stage: number;
    map: string;
}

export interface MapPlayResultRequest {
    win: number;
    stage: number;
    id: number;
}

export interface MapPlayResultResponse {
    friends: number;
    friend_items: number;
}

export interface MapRequest {
    map: string;
}

export interface MapResponse {
    max_count: number;
}

export interface MapPlayRewardRequest {
    id: number;
    role_id: number;
}

export interface RankStageRequest {
    id: number;
}

export interface RankStageResponse {
    ranks: {
        avatar: string;
        name: string;
        stage_time: number;
    }[];
}

export interface MapPlayRewardResponse {
    friend_name: string[];
    friend_items: number;
    friends: number;
    power_time: number;
    casual_cake_time?: number;
    items: itemsData[];
    item: number;
    all_item: number;
    end_time: number;
    last_win: number; //连胜纪录
    start_stage: number;
    remain_item: number;
    last_lose: number;
    show: [];
}

export interface ErrorResponse {
    msgId: string;
    msg: string;
    code: number;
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

export interface BoxRequest {
    id: number;
}

export interface WinRequest {
    win: number;
    token: string;
    move: number;
    count: number;
    item1: number;
    item2: number;
    item3: number;
    item4: number;
}

export interface AdRequest {
    id: number;
    token: string;
}

export interface WinResponse {
    cheat?: number;
    stage_id: number;
    next_id: number;
    items: itemsData[];
    show: itemsData[];
    item: number;
    win: number;
    ad: number;
    auto_guide: number;
    auto_count: number;
    last_win: number; //连胜纪录
    last_lose: number;
    pass_time: number; //通关时间
    percent: number; //通关百分比
    boxs: { stage_id: number }[];
}

export interface ShareResponse {
    items: itemsData[];
    item: number;
    show: itemsData[];
    share_game: number;
    casual_share_game?: number;
    remain_item: number;
}

export interface ShareRequest {
    cate: number;
}

export interface ItemBuyResponse {
    items: itemsData[];
}

export interface shopData {
    items: itemsData[];
}

export interface itemsData {
    id: number;
    num: number;
}

export interface ItemBuyRequest {
    id: number;
    token: string;
}

export interface ItemUseResponse {
    id: number;
}

export interface ItemUseRequest {
    item: number;
    friend_items: number;
    items: { id: number; num: number }[];
}

export class Pos {
    public x = 0;
    public y = 0;
}

export interface MoveInfo {
    from: { w: number; h: number };
    to: { w: number; h: number };
}

export interface MoveAction {
    pos: Pos;
    step: number;
}

export type MoveInfoList = MoveInfo[];

export class TMap {
    id = 0;
    randomID = '';
}

export class TPlan {
    block1 = 0;
    block2 = 0;
    block3 = 0;
    block4 = 0;
    block5 = 0;
    block6 = 0;
    block7 = 0;
    block8 = 0;
    id = 0;
    tileTypes = 0;
    fleshRate1 = 0;
    fleshRate2 = 0;
    tile_types = 0;
    flesh_rate1 = 0;
    flesh_rate2 = 0;
    linkCount = 0;
}

export interface IUIState {
    enter(params?: unknown): Promise<void>;
    execute(dt: number): void;
    exit(): Promise<void>;
}

export interface Titem {
    rank: number;
    name: string;
    score: number;
    score1: number;
    avatar: string;
    value: number;
    stage_time: number;
}

export class ShareMapData {
    public role_id = 0;
    public name = '';
    public data: MapData = new MapData();
    public plan: TPlan = new TPlan();
}

export class UnionLinks {
    public a = 0;
    public b = 0;
    public count = 0;
    public id = 0;
}

export class BlockData {
    public id = 0; //图块id
    public name = '';
    public pos = { x: 0, y: 0 }; //位置
    public color = 0; //颜色
    public color2 = 0; //双色的颜色2
    public dir = 0; //方向

    public starTag = 0; //星星标签

    public lockNum = 0; //锁数量
    public keyTag = 0; //钥匙标签

    public bombTime = 0; //炸弹时间

    public tangleNum = 0; //缠线数量
    public tangleLevel = 0; //缠线优先级，优先选择消除图块的线
    public tangleColors: number[] = []; //缠线颜色

    public scissorsTag = 0; //剪刀标准

    public channelTag = 0; //通道标志

    public iceLevel = 0; //冰块冷却等级
    public blackLevel = 0; //问号图块，冰块的升级版本，可以移动，不可消除

    public fenceTag = 0; //围栏标签

    /** 合并组 id，0 表示未合并；>0 表示属于某个合并组（两个 box 同一个 id 表示一组） */
    public mergeId = 0;
    /** 联合组 id，0 表示未合并；>0 表示属于某个联合组（两个 box 同一个 id 表示一组） */
    public unionId = 0;
    public unionCount = 0; //联合消除倒计时，必须减到0才可以消除

    /** ★ 新增：木块血量（仅木块用，其它块为 0 即可） */
    public woodHp = 0;
    public dirDoor = 0; //方向标签,1顺时针,2逆时针

    public noColor = 0;
    public pinTag = 0;
    public path: string[] = [];

    public woodID = 0; //木头id,如果上方是木头，则不减少冰块数量
    public doorCoors: string[] = []; //多色出口

    public godTag = 0; //万能标志

    public bianckTag = 0; //状态出口 0无  1下 2上 3左 4右
    public bianckState = 0; //状态出口初始化状态 0无 1展示

    public c4Step = 0; //炸药步数 每次消除图块，减少1；当减少为0时，还没有被消除，则游戏失败；
    public lightState = 0; //0正常 1开灯可消除 2关灯不可消除，每次消除图块更改状态 1变成2；2变成1；如果是0的，则不改变
    public clockTime = 0; //加时时间,当消除此图块时，可以加对应的时间

    public swapColor = 0; //出口交换颜色,大于0时，每次出口消除图块后，就和color交换
    /** 面包耐久：>0 ，每次消除其他块 -1，减到 0 自己消失 */
    public breadHp = 0;
    public breadID = 0; //面包id,如果上方是面包，则不减少冰块数量

    public shiftColor = 0; //图块的第二颜色，每次消除图块，shiftColor大于0时，就和color交换

    public unionLinks: number[] = [];

    public tfColor = 0; //位置转换块:此机制是成对出现，也就是tfColor大于0，一定存在另外一个图块color与之对应；每当消除图块后，都会交换tfColor与color，当具有tfColor机制被消除时，成对的图块机制也被消失。
    public barrierState = 0; //0不是挡板，1挡板开 2挡板关
    public tfColor90 = 0; //90度位置转换块:此机制是成对出现，也就是tfColor90大于0，一定存在另外一个图块color与之对应；每当消除图块后，都会交换tfColor90与color，当具有tfColor90机制被消除时，成对的图块机制也被消失。

    public doorGridMode = 0; //出口格特性：0未选择，1顺势，2逆势
    public oppositeGirdData: number[] = []; //顺势出口格状态：1可通过，0阻挡
    public invertGirdData: number[] = []; //逆势出口格状态：1可通过，0阻挡

    public flowerKeyColors: number[] = []; //花钥匙颜色数组
    public flowerLockColor = 0; //花盆颜色
    public flowerLockHp = 0; //花盆耐久
    public flowerLockID: number = 0; //花盆id

    public narrowDoorColor=0;//1-10颜色
    public narrowDoorState=0;//0不存在 1open 2close
    public narrowDir = 0; // 缩口后保留端：0=按旧规则（横门留右、竖门留下），1=左，2=右，3=上，4=下
}

export class MapData {
    public id = 0;
    public time = 0;
    public rows = 0;
    public cols = 0;
    public type = 0;
    public gridData: number[][] = [];
    public blockData: BlockData[] = [];
    public doorData: BlockData[] = [];
    public woodData: BlockData[] = [];
    public doorIDs: string[] = []; //旋转出口机制
    public doorIDsGrid: string[] = []; //旋转单边出口阻挡块（顺时针半格一跳）可能存在一个块上出现多个阻挡，比如101,110,011,0表示无法消除
    public breadData: BlockData[] = [];
    public unionLinks: UnionLinks[] = [];

    public jumpDoorIDs: JumpDoor = new JumpDoor(); //颜色跳跃门
    public flowerData: BlockData[] = [];
}

export class JumpDoorColor {
    public color = 1;
    public doorID = 1; //出自doorsIDs
    public dir = 1; //1顺2逆
}

export class JumpDoor {
    public colors: JumpDoorColor[] = [];
    public doorIDs: string[] = [];
}

export type Grid = number[][];

export interface Cell {
    row: number;
    col: number;
}

export interface DoorInfo {
    node: cc.Node;
    cells: Cell[];
    color: number;
}

export interface Pt {
    x: number;
    y: number;
}

export class Shop {
    id = 0;
    name = '';
    price = [] as itemsData[];
    count = 0;
    max?: number;
    cate = 0;
    desc = '';
    packageImg = 0;
}

export interface GlobalData {
    on_hook_time: number;
    on_hook_max: number;
    ad_max: number;
    coins: number;
    unlock_other_mode_free_stage: number;
}
export interface shopItemRequest {
    cate: number;
    count: number;
    desc: string;
    end_time: number;
    img: string;
    max: number;
    name: string;
    order: number;
    price: itemsData[];
    shop_id: number;
    show: number;
    show_reward: itemsData[];
    reward: itemsData[];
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

export interface tableItems {
    id: number;
    name: string;
    type: number;
    value: number;
    res: string;
    desc: string;
    descD: string;
}

export interface tableMapReward {
    id: number;
    num: number;
}

export interface tableMap {
    id: number;
    reward1: tableMapReward[];
}

export interface dailyresult {
    items: itemsData[];
    member: number;
    show: itemsData[];
}

export interface TXimage {
    id: number;
    name: string;
}

export interface chaGuild {
    guild: number;
    value: number;
}

export interface Snap {
    node: cc.Node;
    id: number;
    oldPos: cc.Vec3;
    placement?: {
        boxKey: string;
        rot: number;
        anchorRow: number;
        anchorCol: number;
        cells: Cell[];
    };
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
export interface VipResponse {
    level: number;
}

export interface VipRequest {
    level: number;
    platid: number;
}
