export { NetRequestCode } from '../ServerProxy/NetRequestCode';

import { cpConfig } from '../../cp.config';

export const BundleName = {
    BundleMain: `Bundle${cpConfig.cpName}`,
};

export const UIEventNameM = {
    GAMECHANGE: '1',
};

export const LevelLock = {
    ice: 1, //冰冻棋子
    login: 2, //每日登录奖励
    task: 3, //	每日任务
    share: 4, //礼物分享
    shop: 5, //商店
    warehouse: 6, //仓库
};

export const MainBuildEditType = {
    Build: 'build',
    Upgrade: 'upgrade',
    Delete: 'delete',
    Move: 'move',
};

export const MainPrefabPath = {
    MainAreaLock: 'Prefab/areaLock',
    MainMiniAreaLock: 'Prefab/miniLock',
    MainMapWorld: 'Prefab/MapWorld',
    MainItem: 'Prefab/item',
    MainPath: 'Prefab/path',
    MainBuild: 'Prefab/build',
    MainBuildTask: 'Prefab/buildTask',
    MainGrid: 'Prefab/grid',
    MainRoleDialogue: 'Prefab/role',
    UIGuideTask: 'GUI/Guide/UIGuideTask',
};

export const FogEffectPath = {
    CloudFog: 'shader/CloudFog',
};

export const FogArtPath = {
    BaseOval: 'Fog/CloudFogBaseOval',
    Interior: 'Fog/CloudFogInterior',
    Pixels: 'Fog/CloudFogPixels',
};

export const MainTaskEventName = {
    MainTaskGuide_Start: 'MainTaskGuide_Start',
    Map_AddBuilding: 'Map_AddBuilding',
    Map_UpdateBuild: 'Map_UpdateBuild',
    Map_BuildCreateFxFinished: 'Map_BuildCreateFxFinished',
    Map_BuyBuildingFailed: 'Map_BuyBuildingFailed',
    Map_DeleteBuild: 'Map_DeleteBuild',
    Map_SelectBuild: 'Map_SelectBuild',
    Map_SelectPlacedBuild: 'Map_SelectPlacedBuild',
    Map_BuildMoveStart: 'Map_BuildMoveStart',
    Build_ClickInfo: 'Build_ClickInfo',
    Build_ClickUpgrade: 'Build_ClickUpgrade',
    BuildInfo_ClickUse: 'BuildInfo_ClickUse',
    AreaLock_Click: 'AreaLock_Click',
    AreaLock_Confirm: 'AreaLock_Confirm',
    AreaLock_BuyFailed: 'AreaLock_BuyFailed',
    MainTaskGuide_Cancel: 'MainTaskGuide_Cancel',
    UIMain_refreshUI: 'UIMain_refreshUI',
};

export const Items = {
    Order: -1, //订单局内用
    Air: -2, //空投
    Fire: -3, //火焰狂热
    SaleBubble: -4, //气泡打折
    FiveStar: -5, //浣熊订单
    Carnival: -6, //能量狂欢订单
    Task: -7, //任务局内用
    CardCarnival: -8, //卡包狂欢
    Coin: 10002, //金币
    Power: 10003, //体力
    Gem: 10001, //晶石
    Exp: 10004,
    RealPersonPkScore: 10006, //真人Pk积分
    Change: 10007, //建筑券
    Star: 10008, //每日任务星
    Diamond: 10009, //斗地主钻石
    Shovel: 10010, //铲子
    SeasonPoint: 10011, //通行证积分
    DriftScore: 10012, //漂流宝藏积分
    BakingScore: 10013, //法棍积分
    MistFeed: 370001, //迷雾棋盘投喂道具
    shears: 45001, //剪刀
    universal: 46001, //合成箭头

    LotteryTicket: 10005, //对对碰券
};

export const ItemCate = {
    Prop: 1, // 道具
    Generator: 2, // 生成器
    Chess: 3, // 棋子
    SynthesisProp: 4, // 可合成道具
    Shears: 5, // 剪刀
    UniversalGem: 6, // 万能宝石
    Bubble: 7, // 气泡
    Ice: 8, // 冰块
    Sand: 9, // 沙漏
    Card: 10, // 卡包
    eatGen: 11, //需要被喂食才能变成生成器，且会提高一个等级
    BubbleProp: 12, //气泡里包着道具飞到主棋盘暂存；
    eaten: 13, //被11和14吃
    eatChess: 14, //要被喂食才提高一个等级
};

export const Tasks = {
    task1: 1, //每日登录
    task2: 2, //收集x个金币
    task3: 3, //获得x个好评
    task4: 4, //进行x次合成
    task5: 5, //花费x个宝石
    task6: 6, //完成x个订单
    task7: 7, //进行1次游戏内的充值
    task8: 8, //使用x个道具	迷雾棋盘
    task9: 9, //获得x张5星卡	卡牌
    task10: 10, //获得x张4星卡	卡牌
    task11: 11, //获得x张卡牌	卡牌
};

export const UIStateID = {
    Main: 'Main',
};

export const ShareType = {
    None: 0,
    First: 1, //主页分享
    Rank: 2, //排名分享
    Win: 3, //过关分享
    Fail: 4, //过关失败分享
    Share: 5, //残局分享
    Union: 6, //排行榜分享
};

export const ShareID = {
    ['App']: [1000601, 1000602],
    ['Mina']: ['10006MinaShare01', '10006MinaShare02', '10006MinaShare03', '10006MinaShare04'],
};

export const MusicID = {
    'main': 'Music/main',
    'game': 'Music/game',
};

export const HapticStyle = {
    Light: 'light',
    Medium: 'medium',
    Heavy: 'heavy',
} as const;

export type HapticStyle = (typeof HapticStyle)[keyof typeof HapticStyle];

export const RedChestItemIds = [47015, 47016] as const;

export function isRedChestItemId(itemId: number) {
    return itemId === RedChestItemIds[0] || itemId === RedChestItemIds[1];
}

export function isGreenChestItemId(itemId: number) {
    return itemId === 47017 || itemId === 47018;
}

export const SoundID = {
    point: 'click', //点击音效
    level1: '1',
    level2: '2',
    level3: '3',
    level4: '4',
    level5: '5',
    level6: '6',
    level7: '7',
    level8: '8',
    orderAll: 'orderAll', //凑齐订单的棋子
    initCoin: 'initCoin', //使用金币
    tearB: 'tearB', //打破气泡棋子
    build: 'build', //点击生成器，能生成棋子的音效
    notBuild: 'notBuild', //点击生成器，不能生成棋子/未解锁的音效
    initGem: 'initGem', //使用钻石棋子及非红色宝箱的钻石/广告加速
    redChestSpeedComplete: 'redChestSpeedComplete', //红色宝箱加速成功并切换到已开启状态
    openBaoxiang: 'openBaoxiang', //打开宝箱（解锁音效）
    orderFinish: 'orderFinish', //订单完成
    shouqian: 'shouqian', //收钱 //获得体力 //获得金币 //获得钻石（同获取金币） //获取经验值（同获取金币） 获得道具奖励
    tiliChess: 'tiliChess', //使用体力棋子
    coinChess: 'initCoin', //使用金币棋子
    taskPer: 'taskPer', //获取任务进度
    levelUp: 'levelUp', //升级
    stepPeakRoll: 'stepPeakRoll', //步步登巅换格短音，真实换格限频播放
    stepPeakUpgrade: 'stepPeakDing', //步步登巅上行提示：单声叮
    goHouse: 'goHouse', //放入仓库
    openUI: 'openUI', //弹出弹窗
    storyDialogOpen: 'storyDialogOpen', //剧情对话气泡弹出
    buildMap: 'buildMap', //建造建筑
    area: 'area', //解锁新区域
    buildUpgrade: 'buildUpgrade', //升级建筑
    shopBuy: 'shopBuy', //商店购买
    superLucky: 'superLucky', //超级幸运
    transition: 'transition', //转场
    ice: 'ice', //冰块音效
    reward: 'reward', // 通用奖励弹窗弹出
    getReward: 'getreward', // 奖励棋子飞行
    residentLandB: 'residentLandB', // 居民推荐：已选 7 号气泡短音，每枚奖励棋子落稳
    residentApproveB: 'residentApproveB', // 居民推荐 B：中央点赞
    residentFlyB: 'residentFlyB', // 居民推荐 B：笑脸飞向订单
    cardPackOpenShort: 'cardPackOpenShort', // 已选短开包音
    cardReveal: 'cardReveal', // 单张卡牌到位
    matchLuckyShort: 'matchLuckyShort', // 羊驼幸运色
    matchPairShort: 'matchPairShort', // 羊驼配对/三连
    bakingDrop: 'bakingDrop', // 法棍下落短风声
    bakingStartBell: 'bakingStartBell', // 烘焙大赛开始铃声
    bakingScoreRoll: 'bakingScoreRoll', // 烘焙大赛队伍积分滚动
    bakingNibble: 'bakingNibble', // 棋盘合成、交单积分到达活动入口
    coinRaceBoxShort: 'coinRaceBoxShort', // 旅行大赢家开箱
    activityCelebrate: 'activityCelebrate', // 华容道/解螺丝胜利原音
    waterMove: 'waterMove', // 水道本船移动
    waterSplash: 'waterSplash', // 水道本船冲线水花
    waterFinishShort: 'waterFinishShort', // 水道本船冲线奖励
    airdropEnterD: 'airdropEnterD', // 候鸟飞入：已选 D 试听 MP3 原文件
    sandUse: 'sandUse', // 局内沙漏成功生效：时间加速音效
    mistPickHit: 'mistPickHit', // 地脉探宝挖矿
    giftStackFinishSuccess: 'giftStackFinishSuccess', // 礼物叠叠成功：完整庆祝音，独立响度校准
    giftStackFinishTimeout: 'giftStackFinishTimeout', // 礼物叠叠超时：已选C版，独立响度校准
};

/** 未发送的 HTTP 请求因断线恢复被拦截；仅本地失败回调使用，不展示或上报。 */
export const HttpRequestBlockedMessage = 'msg.net_reconnecting';

export const TipText = {
    ad: '今日广告次数已用完。第二天0点可恢复次数，正常看广告',
    buySuccess: '购买成功！',
    bag: '次数已用完',
    stage1: '用户不存在！',
    stage2: '非法数据！',
    stage3: '未知错误！',
    cleanCar: '请稍等！',
    buyDiamond: '订单异常，稍后再试!',
    RoleExist: '角色不存在',
    ParamExist: '参数不存在',
    ParamWinExist: 'win 不存在',
    ParamWinTypeErr: 'win 类型错误',
    notBag: '不可操作',
    appAd1: '地主哥正在准备广告，请稍后再来',
    appAd2: '真抱歉，当前暂无可观看的广告',
    appDiamond1: '钻石不足',
    appDiamond2: '扣钻失败，请重新尝试',
    bag2: '道具冷却中',
    lotteryTicketNotEnough: '活动积分不足~',
    matchPairsPointGetByOrder: '完成订单可以获取活动积分。',
    matchPairsNoSettleAlpaca: '没有可结算的羊驼啦！',
    mainTaskCoinGetByOrder: '动物币不足，\n是否去完成订单赚取？',
    mainBuildCannotCreate: '此处不可创建',
    mainBuildAreaTaskIncomplete: '只有当该社区的主线任务全部完成才能自由建造哦！',
    activityEnd: '活动已结束',
    networkTimeout: '网络请求超时',
    networkReconnect: '网络不稳定，是否继续重连？',
};
export const DiamondSkipAD = 10;

export const NetType = {
    Test: 1,
    official: 0,
};

export const SeverIPs = {
    Local: 'http://127.0.0.1:19837',
    Local18887: 'http://127.0.0.1:19837',
    LocalTest: 'http://127.0.0.1:19837',
    Test: 'http://127.0.0.1:19837',
    official: 'http://127.0.0.1:19837',
};

export const GameType = {
    None: 0,
    Normal: 1,
    Share: 2,
};

export const SpriteAtlasRoot = 'pList';

export const GameNextTimes = {
    1: 2,
    2: 4,
    4: 8,
    8: 1,
};

export const ModelName = {
    BakingContestData: 'BakingContestData',
    TreasureDriftData: 'TreasureDriftData',
    ShopData: 'ShopData',
    MapData: 'MapData',
    LoginData: 'LoginData',
    TaskData: 'TaskData',
    MatchPairsData: 'MatchPairsData',
    CoinRaceData: 'CoinRaceData',
    GiftBubbleData: 'GiftBubbleData',
    RealPersonPkData: 'RealPersonPkData',
    CardCollectData: 'CardCollectData',
    GameData: 'GameData',
    GameMistData: 'GameMistData',
    ActivityData: 'ActivityData',
    SignData: 'SignData',
    ShareData: 'ShareData',
    MistData: 'MistData',
    MistPackData: 'MistPackData',
    Mist2Data: 'Mist2Data',
    GiftData: 'GiftData',
    SevenData: 'SevenData',
    GiftRealData: 'GiftRealData',
    SeasonData: 'SeasonData',
    GuideData: 'GuideData',
    WalletFrenzy: 'WalletFrenzyData',
    EnergyCarnival: 'EnergyCarnivalData',
    CommonNotifyDataModel: 'CommonNotifyDataModel',
    StepPeakData: 'StepPeakData',
};

//地块宽高
export const GridScale = 0.5;
export const BuildScale = 0.5;
export const GridWidth = 284;
export const GridHeight = 151;
export const TitleDiffX = 20;
export const TitleDiffY = 2000 - 60;
export const AreaIDMax = 99;
/**
 * 建筑类型（1生成器建筑等级和局内生成器绑定不能移动/2普通建筑/3特殊建筑只能放在固定区域/4能升级的建筑/5道路）
 */
export const BuildType = {
    None: 0,
    Generator: 1,
    Normal: 2,
    Speical: 3,
    Upgrade: 4,
    Load: 5,
};
//
export const TaskMain = {
    AnimationTimeout: 3000,
    BuildCreateFxMaskReleaseDelay: 2,
    UpgradeRewardMaskReleaseDelay: 2,
    UpgradeFxOldBuildScaleDelay: 1,
    UpgradeFxOldBuildScaleTime: 0.35,
};
//
export const MainTaskType = {
    None: 0,
    BuyBuild: 1, //建造一个建筑
    UpgradeBuild: 2, //升级一个建筑
    BuyArea: 3, //解锁一个新区域
    HaveBuild: 4, //拥有的x个y等级建筑
};

export const LayerZIndex = {
    MapBgLayer: -100,
    MapGridLayer: 0,
    MapWorldLayer: 350,
    MapWorldBuildTask: 1,
    BuildLayer: 300,
    MapBuildFx: 353,
    ResidentDialogue: 354,
    GuideView: 400,
    AreaLock: 400,
    BuildPreview: cc.macro.MAX_ZINDEX - 2,

    Max: cc.macro.MAX_ZINDEX,
    // 重连提示高于通用加载，资源等待未结束时仍可点击重连。
    NetReconnect: cc.macro.MAX_ZINDEX,
    NetLoading: cc.macro.MAX_ZINDEX - 1,
    CommonLoading: cc.macro.MAX_ZINDEX - 2,
    UIOpen: cc.macro.MAX_ZINDEX - 1,
    TopOverlay: cc.macro.MAX_ZINDEX - 2,
    Popup: cc.macro.MAX_ZINDEX - 3,

    DynamicUIBase: 10000,
    UIStackBase: 10,
    UIRoot: 1,
    UIMain: 2,
    UIGame: 3,
    UIGameMist: 3,
    EffectFly: 9999,
    GuideContainer: 10000,
    GuideClick: 10001,
    GuideClickBlock: 10002,

    MainGuideMask: 0,
    MainGuideOverlay: 1,
    MainGuideFinger: 2,
    MainGuideTargetClone: 5,
    MainGuideOverlayTop: 10,
    MainGuideMaskBlockerOffset: -1,

    GameDragLayer: 9999,
    GameDragItem: 1,
    GameDragShadow: 0,
    GameDragTopShadow: 2,
    GameTransitionShadow: 2,
    GameTransitionTopShadow: 3,
    GameMergeExtraItem: 4,
    GameMergeExtraTop: 5,
    GameIceBreakEffect: 6,
    GameSwapShadow: 0,
    GameSwapTopShadow: 1,
    GameOverlay: 999,
    GameProxy: 10000,
    GameEffectBase: 0,

    BubblePunctureEffect: 10000,
    BubblePuncturePiece: 10,
    BubblePunctureBubble: 20,
    BubblePuncturePieceTop: 30,
    BoardItemEffectBase: 100,

    MatchPairsTouch: 1,
    MatchPairsTouchBlock: 100,
    MatchPairsInteractive: 2,
    MatchPairsRewardBubble: 9,
    MatchPairsRule: 10,
    MatchPairsElementBase: 1000,
    MatchPairsEffect: 9999,
    MatchPairsRoleInteractive: 2,
    MatchPairsRemoveBase: 1000,

    SeasonGuideTargetBehind: -10,

    BoardCellRowStep: 1000,
    FeedEffect: 9999,
};

export const MainMapDepth = {
    /** 等距地图 x + y 的主排序倍数。 */
    DepthScale: 1,
    /** 同一 x + y 深度内，y 坐标的小数次级排序偏移，始终小于一个主深度单位。 */
    DepthYScale: 0.001,
    /** 角色与建筑或装饰发生视觉重叠时，放到目标对象前后所使用的深度间隔。 */
    RoleObjectDepthOffset: 2,
};

export const MainLayerName = {
    MapBgLayer: 'mapBgLayer',
    TileLayer: 'tileLayer',
    AreaLayer: 'areaLayer',
    BuildLayer: 'buildLayer',
};

export const MainMapBg = {
    Path: 'Map',
    TileSize: 1024,
    Row: 9,
    Col: 6,
    Width: 6144,
    Height: 9216,
    ContentWidth: 7168,
    ContentHeight: 12288,
    MapX: 0,
    MapY: -1536,
    EdgeLeftWidth: 512,
    EdgeLeftHeight: 9216,
    EdgeRightWidth: 512,
    EdgeRightHeight: 9216,
    EdgeTopWidth: 7168,
    EdgeTopHeight: 512,
    EdgeBottomWidth: 7168,
    EdgeBottomHeight: 512,
    EdgeLeftX: -3328,
    EdgeLeftY: -6144,
    EdgeRightX: 3328,
    EdgeRightY: -6144,
    EdgeTopX: 0,
    EdgeTopY: -1280,
    EdgeBottomX: 0,
    EdgeBottomY: -11008,
    FogPaddingY: 1536, // 云层在地图顶部和底部各扩展的高度
    CenterY: -4606,
    PreloadViewWidth: 750,
    PreloadViewHeight: 1624,
    DefaultTileKeys: [
        '2_1',
        '2_2',
        '2_3',
        '2_4',
        '3_1',
        '3_2',
        '3_3',
        '3_4',
        '4_1',
        '4_2',
        '4_3',
        '4_4',
        '5_1',
        '5_2',
        '5_3',
        '5_4',
        '6_1',
        '6_2',
        '6_3',
        '6_4',
    ],
    Buffer: 0,
};
//操作类型
export const PieceActionType = {
    Move: 0, //拖动
    Merge: 1, //合成
    Create: 2, //创建/生成
    Del: 3, //删除
};

export const MergeHintDelay = {
    BoardChange: 3,
};

export const UIGameGuideTable = {
    TBGuide: 'tbguide',
    TBGuideTrigger: 'tbguidetrigger',
} as const;
export type UIGameGuideTableType = (typeof UIGameGuideTable)[keyof typeof UIGameGuideTable];

/**
 * 新手引导棋盘交互白名单：clickCells 只允许点击，dragCells 只允许拖动。
 */
export type GameGuideBoardCell = { y: number; x: number };
export type GameGuideInteractionRule = {
    clickCells: GameGuideBoardCell[];
    dragCells: GameGuideBoardCell[];
    dragWorldBounds?: { left: number; right: number; bottom: number; top: number };
    mergeOnly?: boolean;
    guideTriggerId?: number;
    warehouseEnabled?: boolean;
    selectionOnly?: boolean;
};

/**
 * 订单类型（0普通订单/1隐藏订单/2笑脸订单/3木订单/4铜订单/5银订单/6宝石订单）
 */
export const OrderType = {
    Common: 0, //普通
    Hide: 1, //隐藏
    Smile: 2, //笑脸
    Gift: 9, //礼物叠叠订单
};
export const OrderTypeAvatar = {
    Sloth: 15, //树懒宝箱订单
    Wood: 16, //浣熊宝箱木订单
    Copper: 17, //浣熊宝箱铜订单
    Silver: 18, //浣熊宝箱银订单
    Gem: 19, //浣熊宝箱宝石订单
    FIve: 20, //五星卡树懒订单
};

export const ChessType = {
    Common: 0, //棋子，生成器
    bubble: 1, //气泡
    ice: 2, //冰冻
    luck: 9, //幸运元素
    superLuck: 10, //超级幸运元素
};
// 消除类型 1 三连 2 成对 3 全家福（棋盘上9个棋子各不相同）
export const RoleLotteryEliminateType = {
    ThreeMatch: 1, // 三连
    Pair: 2, // 成对
    Family: 3, // 全家福
    Clear: 4, // 清台
    LuckyColor: 5, // 幸运色
};

// 1 购买3个 2 购买10个 3 结束
export const RoleLotteryCostType = {
    None: -1, // 无
    Buy3: 0, // 购买3个
    Buy10: 1, // 购买10个
    End: 2, // 结束
};

// 哪个阶段 1 开始游戏阶段 2 补球游戏阶段
export const RoleLotteryStageType = {
    None: 0, // 无
    StartGame: 1, // 开始游戏阶段
    BuyPackage: 2, // 已经购买卡包阶段
};

// 继续游戏分类 0 继续1 退出
export const RoleLotteryDoCate = {
    None: -1, // 无
    Continue: 0, // 继续
    Exit: 1, // 退出
};

export const MatchPairsAutoClaimRewardType = {
    // 门票转化
    TicketConvert: 1,
    // 进度宝箱
    ProgressBox: 2,
};

export const MistAutoClaimRewardType = {
    Settlement: 1,
    ClaimedReward: 2,
};

export const MatchPairsPlayState = {
    Idle: 'Idle',
    PlayingRound: 'PlayingRound',
    WaitAction: 'WaitAction',
    Ended: 'Ended',
};

export const MatchPairsRoundStep = {
    None: 'None',
    BuyBall: 'BuyBall',
    PutBall: 'PutBall',
    LuckyColor: 'LuckyColor',
    Eliminate: 'Eliminate',
    Clear: 'Clear',
};

export const MatchPairsBoxState = {
    // 未完成（积分未达标）
    Locked: 0,
    // 已领取
    Claimed: 1,
    // 可领取
    Claimable: 2,
};

export const WinRoundState = {
    InProgress: 1,
    RoundEnd: 2,
};

export const WinRewardState = {
    // 未领取
    Unclaimed: 0,
    // 已领取
    Claimed: 1,
};

export const RealRoundState = {
    None: 0,
    InProgress: 1,
    RoundEnd: 2,
};

export const RealRewardState = {
    // 未领取
    Unclaimed: 0,
    // 已领取
    Claimed: 1,
};

// 每个活动主题的卡组配置行数，包含 15 个卡组和 1 个整册奖励
export const CardCollectGroupConfigCountPerSeason = 16;

// 卡册升级及重集功能开放开关，关闭时保留升级前的主界面展示
export const CardCollectAlbumUpgradeEnabled: boolean = true;

// 卡牌组奖励类型
export const CardGroupRewardType = {
    None: 0,
    // 卡组奖励
    GroupReward: 1,
    // 整套奖励
    WholeReward: 2,
};

// 卡牌打开状态
export const CardCollectOpenState = {
    // 未开包
    Idle: 0,
    // 开包动画中
    Opening: 1,
    // 已开包展示
    Open: 2,
    // 收包动画中
    Closing: 3,
    // 请求下一包
    LoadingNext: 4,
};

export const CardCollectRewardType = {
    None: 0,
    // 卡牌收集奖励
    CardCollectReward: 1,
    // 整套奖励
    WholeReward: 2,
};

// 卡牌收集未领取奖励类型
export const CardCollectUnclaimedRewardType = {
    // 卡牌数量
    CardNum: 1,
};

export const ActivityLocation = {
    None: 0, // 局外不显示
    Left: 1, // 显示在左边
    Right: 2, // 显示在右边
    Bottom: 3, // 显示在底部
};

export const ActivityEndTag = {
    None: 0,
    Ended: 1,
};

export const ActivityState = {
    // 未开始
    NotStarted: 0,
    // 预览中
    Preview: 1,
    // 进行中
    InProgress: 2,
    // 已结束
    Ended: 3,
};

// 活动弹窗类型
export const ActivityPopupType = {
    None: 0,
    Start: 1, // 开启有弹窗
    StartEnd: 2, // 开启和结束都有弹窗
};

// 开始弹窗标记 对应season_begin字段
export const ActivityStartPopupTag = {
    Show: 0, // 显示
    Hide: 1, // 隐藏
};

// 结束弹窗标记 对应season_end字段
export const ActivityEndPopupTag = {
    Show: 0, // 显示
    Hide: 1, // 隐藏
};

export const AniType = {
    Title: 'title',
    Desc: 'desc',
    Arrow: 'arrow',
    Text: 'text',
};

export const GuideType = {
    BakingContest: 46,
    CardCollect: 5,
    CoinRace: 6,
    RealPersonPk: 7,
    MatchPairs: 8,
    MatchPairs1: 9,
    MatchPairs2: 10,
};

export const GuideActivityOrderActions: { readonly [id: number]: number } = {
    26: GuideType.CoinRace,
    27: GuideType.RealPersonPk,
    40: 3,
};

export const HintType = {
    Sprite: 1,
    Number: 2,
};

export const GuideTargetResolverKey = {};

/** 单格 UI 尺寸（UIPieceItem/UIPieceBottom/UIPieceTop） */
export const PieceWidth = 102;
export const PieceHigh = 102;
/** itemC（图标渲染节点）尺寸（目前未单独使用，保留以便后续调整） */
export const itemW = 99;
export const itemH = 99;
//商品购买类型 1宝石 2斗地主钻石 3广告 4免费
export const ShopCate = {
    None: 0,
    Baoshi: 1,
    Diamond: 2,
};
//0体力弹窗 1无尽体力限时赠品 2商店-限时礼包 3商店-宝石购买 4商店-每日特价 5商店-棋子 6商店-稀有棋子 7商店-刷新棋子
export const ShopType = {
    NonePower: 0,
    ActivityPower: 1,
    LimitGift: 2,
    DiamondBuy: 3,
    DayBuy: 4,
    NormalPiece: 5,
    SpecialPiece: 6,
    RefreshPiece: 7,
};

export const ShopItemId = {
    AdPower: 10018,
    PcAdPower: 80002,
    AdPowerBox: 20002,
    PcPowerBox: 80001,
};

//礼包类型：1根据等级触发 2根据活动时间开启 3.体力用尽触发 4.迷雾棋盘vip礼包5.通行证礼包6.商店普通礼包
export const GiftType = {
    None: 0,
    LimitGift: 6,
    Mist: 4,
    Season: 5, //赛季礼包
};

//模块ID
export const ModelIds = {
    IcePiece: 1,
    Login: 2,
    Task: 3,
    Share: 4,
    Shop: 5,
};
//
export const MapScaleConfig = {
    InitialScale: 0.9,
    MaxScale: 1.2,
    MaxScaleToMinRatio: 3.5,
    MinScaleFloor: 0.35,
    MouseWheelScalePerNotch: 0.1,
    MainTaskHintScaleRatio: 0.8,
    MainTaskCursorScaleRatio: 0.7,
    MainTaskCursorEdgePadding: 12,
    MainTaskCursorFadeDistance: 100,
    TestScaleStep: 0.1,
    AreaUnlockRegionFillRatio: 0.8,
    BuildFocusDuration: 0.1,
    BuildZoomDuration: 0.5,
    MainTaskFocusDuration: 0.75,
};
// 主界面随机居民运行参数。区域人数以 tbarea.juese 为上限，并按 areaArr 占地格数缩放。
export const MapResidentConfig = {
    /** 居民种类数量，对应 CSDW_1 至 CSDW_16。 */
    SpeciesCount: 16,
    /** 首屏和视野内居民保底数量；实际数量还会受当前开放路网与各区域人口上限约束。 */
    InitialResidentCountMin: 5,
    InitialResidentCountMax: 8,
    /** 区域 1 的居民人数基准；其他区域按占地格数比例缩放，且至少保留此容量。 */
    MinimumAreaResidentLimit: 10,
    /** 拖动或缩放结束后，等待视野稳定再分散补人，单位：秒。 */
    ViewSeedDelay: 0.3,
    /** 出生点与其他居民脚底之间的最小距离，使用建筑层坐标。 */
    MinSpawnSpacing: 100,
    /** 镜头停止后，常规补人和离屏回收的稳定时间，单位：秒。 */
    CameraStableDelay: 2,
    /** 居民数量补充检查的时间间隔，单位：秒。 */
    PopulationCheckInterval: 0.5,
    /** 同一入口连续生成居民的冷却时间，单位：秒。 */
    EntranceSpawnCooldown: 3,
    /** 居民离开镜头外持续多久后，允许触发离场，单位：秒。 */
    OffscreenRecycleDelay: 10,
    /** 点击和自主对话共用的停留时间，单位：秒。 */
    DialogueDuration: 5,
    /** 视野稳定且无人说话时，下一次居民自主对话的随机等待时间，单位：秒。 */
    AutoDialogueIntervalMin: 5,
    AutoDialogueIntervalMax: 10,
    /** 普通行走终点 pathPoints 的首选最短路径距离，单位：格。 */
    NormalDistanceMin: 8,
    /** 普通行走终点 pathPoints 的首选最长路径距离，单位：格。 */
    NormalDistanceMax: 20,
    /** 长距离行走终点 pathPoints 的首选最短路径距离，单位：格。 */
    LongDistanceMin: 21,
    /** 长距离行走终点 pathPoints 的首选最长路径距离，单位：格。 */
    LongDistanceMax: 30,
    /** 常规选点失败后，候选 pathPoints 允许使用的最短路径距离，单位：格。 */
    FallbackDistanceMin: 5,
    /** 优先选择长距离 pathPoints 终点的概率。 */
    LongDistanceProbability: 0.15,
    /** 单次从同一连通块的 pathPoints 中最多检查的终点数量。 */
    DestinationRetryLimit: 12,
    /** 目的地周围检查居民拥挤程度的半径，单位：格。 */
    DestinationCheckRadius: 1,
    /** 单个象限人数超过同屏人数的该比例时，暂停继续向该象限选点。 */
    QuadrantHardRatio: 0.5,
    /** 同一种动物在可视范围内允许同时出现的最多数量。 */
    SameSpeciesVisibleLimit: 2,
};
//
export const OpenID = {
    Normal: 0,
    Main: 1, //主界面
    Game: 2, //局内
    Mist: 3, //迷雾棋盘
    Mining: 4, //挖矿棋盘
    Mist2: 5, //反向迷雾棋盘
};
//
export const RedPointName = {
    MainTask: 'main.task',
    ShopFreeChest: 'shop.freeChest',
    ShareReward: 'share.reward',
    MistCollection: 'mist.collection',
    MistTask: 'mist.task',
    Mist2Collection: 'mist2.collection',
    Mist2Task: 'mist2.task',
};
//
export const ServiceName = {
    FogResources: 'CloudFogResources',
    Player: 'PlayerManager',
    RedPoint: 'RedPointManager',
    ResHelp: 'ResHelpService',
    Map: 'MapService',
    SpriteAtlas: 'SpriteAtlasService',
    Json: 'JsonService',
    Time: 'TimeService',
};
/** 商店开启及免费宝箱介绍引导 ID，对应 tbguidetrigger.id。 */
export const GuideTriggerShopID = 4;
/** 体力不足时打开体力购买入口的引导 ID。 */
export const GuideTriggerPowerBuyID = 3;
/** 赛季通行证及 VIP 奖励介绍引导 ID。 */
export const GuideTriggerSeasonID = 11;
/** 赛季基础任务完成后的特殊任务介绍引导 ID。 */
export const GuideTriggerSeasonSpecialTaskID = 21;
/** 每日任务及活跃印章奖励介绍引导 ID。 */
export const GuideTriggerDailyTaskID = 12;
/** 入场引导加载超时基准，单位：秒；当前棋盘加载兜底使用该值的两倍。 */
export const GuideTriggerDailyTaskReadyTimeout = 15;
/** 每日签到领奖引导 ID。 */
export const GuideTriggerDaySignID = 13;
/** 签到额外奖励介绍及领取引导 ID。 */
export const GuideTriggerDaySignExtraID = 14;
/** 树懒快递订单介绍及查看详情引导 ID。 */
export const GuideTriggerSlothOrderID = 15;
/** 树懒快递活动表 ID，引导开放等级读取 tbactivity 中该行的 level。 */
export const GuideTriggerSlothOrderActivityID = 14;
/** 树懒快递引导可匹配的订单头像类型，包含树懒和木箱订单。 */
export const GuideTriggerSlothOrderAvatarIDs = [OrderTypeAvatar.Sloth, OrderTypeAvatar.Wood];
/** 候鸟空投礼物详情介绍引导 ID。 */
export const GuideTriggerAirDetailID = 16;
/** 体力助力开启及倍率切换引导 ID，开放等级读取 tbspeed[id=2].level。 */
export const GuideTriggerSpeedDetailID = 17;
/** 四倍体力助力介绍引导 ID，开放等级读取 tbspeed[id=4].level。 */
export const GuideTriggerSpeedBoost4ID = 18;
/** 泡泡棋子解锁及泡泡详情介绍引导 ID。 */
export const GuideTriggerBubbleID = 19;
/** 冰块棋子限时合成解锁引导 ID。 */
export const GuideTriggerIceID = 20;
/** 生成器产物及底部信息按钮详情引导 ID。 */
export const GuideTriggerGeneratorDetailID = 22;
/** 棋子存入仓库及从仓库取出引导 ID。 */
export const GuideTriggerWarehouseID = 23;
/** 袋鼠外卖助力详情介绍引导 ID，对应火焰功能。 */
export const GuideTriggerFireDetailID = 24;
/** 订单外卖助力奖励介绍引导 ID，对应订单火焰奖励入口。 */
export const GuideTriggerOrderFireRewardID = 25;
/** 金币竞赛活动在棋盘订单区的提示引导 ID。 */
export const GuideTriggerCoinRaceGameID = 26;
/** 真人 PK 活动在棋盘订单区的提示引导 ID。 */
export const GuideTriggerRealPersonPkGameID = 27;
/** 主界面自由建造、装饰及建筑编辑功能引导 ID。 */
export const GuideTriggerFreeBuildID = 28;
/** 主界面长线建筑订单介绍引导 ID。 */
export const GuideTriggerLongOrderID = 29;
/** 订单首个需求棋子的物品详情引导 ID。 */
export const GuideTriggerOrderItemDetailID = 30;
/** 服务器 guide_action 中触发引导 30 的动作值，与长线订单引导 ID 29 不同。 */
export const GuideTriggerOrderItemDetailActionID = 29;
/** 从背包领取配置餐车棋子到棋盘的引导 ID。 */
export const GuideTriggerCartBagID = 31;
/** 合成两个配置餐车棋子的引导 ID。 */
export const GuideTriggerCartMergeID = 32;
/** 点击能产出配置食物的生成器引导 ID，生成器由目标产物反查。 */
export const GuideTriggerFoodGeneratorID = 33;
/** 将配置食物与同种半遮罩棋子合成的引导 ID。 */
export const GuideTriggerFoodMergeID = 34;
/** 从背包领取配置礼物箱到棋盘的引导 ID。 */
export const GuideTriggerGiftBagID = 35;
/** 选中礼物箱并点击底部打开按钮，开始解锁倒计时的引导 ID。 */
export const GuideTriggerGiftOpenID = 36;
/** 点击底部加速按钮，免费跳过礼物箱解锁倒计时的引导 ID。 */
export const GuideTriggerGiftSpeedID = 37;
/** 点击已解锁的礼物箱生成奖励棋子的引导 ID。 */
export const GuideTriggerGiftGeneratorID = 38;
/** 动物币棋子与半遮罩棋子合成，并双击收取动物币的引导 ID。 */
export const GuideTriggerAnimalCoinMergeID = 39;
/** 订单列表说明引导 ID，由服务器 guide_action 中的动作 3 触发。 */
export const GuideTriggerOrderListActionID = 40;
/** 暖心餐车升级完成后返回主界面的引导 ID。 */
export const GuideTriggerGeneratorUpgradeID = 41;
/** 出现配置订单 guid 时，介绍新需求与获取新商店棋子的引导 ID。 */
export const GuideTriggerOrderNoticeID = 43;
/** 棋盘出现配置的满级体力棋子时，提示双击收取的引导 ID。 */
export const GuideTriggerMaxEnergyID = 44;
/** 主界面完成线性任务解锁新区域的提示引导 ID。 */
export const GuideTriggerAreaUnlockNoticeID = 45;
/** 商店棋子工厂首次开放。 */
export const GuideTriggerFactoryID = 47;
/** 小卖部升级完成后返回主界面的引导 ID。 */
export const GuideTriggerGeneratorUpgrade2ID = 42;
/** 统一识别和处理生成器升级引导的 ID 集合。 */
export const GuideTriggerGeneratorUpgradeIDs = [GuideTriggerGeneratorUpgradeID, GuideTriggerGeneratorUpgrade2ID];
//
export const AppLevel = {
    High: 0,
    Middle: 1,
    Low: 2,
};
export const Tips = [
    '剪刀可以合并哦~',
    '获得的奖励会暂存在棋盘左上方~',
    '棋盘满了？试试把棋子放进仓库吧~',
    '相同的棋子可以合成哦~',
    '体力回满就不会再增加啦~',
];
export const AccountType = {
    QQ: 0,
    WeChat: 1,
};
//
export const GameVersion = '1.1.6.1';
export const GAME_TARGET_FRAME_RATE = 60;
/** 每日刷新小时（0～23，本地日历时区），每日任务解锁和 DayRefresh 跨日刷新共用。 */
export const BoardDailyRefreshHour = 0;
/** 局内每日刷新分钟（0～59），与小时配置共同确定刷新时间。 */
export const BoardDailyRefreshMinute = 0;
/** 每日任务解锁动画已播放或已在线刷新处理的记录。 */
export const TaskUnlockOpenDateKey = 'UITaskDetailUnlockOpenDateV2';
export const ISShowFPS = false;
