import { ArtPath } from './ArtPath';

export const UIName = {
    UIBakingContest: 'GUI/BakingContest/UIBakingContest',
    UIBakingContestWin: 'GUI/BakingContest/UIBakingContestWin',
    UIBakingContestStart: 'GUI/BakingContest/UIBakingContestStart',
    UIBakingContestEnded: 'GUI/BakingContest/UIBakingContestEnded',
    UIBakingContestRewardNode: 'GUI/BakingContest/UIBakingContestRewardNode',
    UIBakingContestMedalReward: 'GUI/BakingContest/UIBakingContestMedalReward',
    UIBakingContestPlayer: 'GUI/BakingContest/UIBakingContestPlayer',
    UIBakingContestBaguette: 'GUI/BakingContest/UIBakingContestBaguette',
    UIBakingContestDesc: 'GUI/BakingContest/UIBakingContestDesc',
    UIMain: 'GUI/UIMain',
    UIGame: 'GUI/UIGame',
    UIOpen: 'GUI/UIOpen',
    UILogin: 'GUI/UILogin',
    UISet: 'GUI/Main/UISet',
    UISubscribe: 'GUI/Main/UISubscribe',
    UIBack: 'GUI/Main/UIBack',
    UIDaySign: 'GUI/Main/UIDaySign',
    UISevenReward: 'GUI/Main/UISevenReward',
    UIMainShare: 'GUI/Main/UIMainShare',
    UIAreaUnlockDialogue: 'GUI/AreaUnlockDialogue/UIAreaUnlockDialogue',
    UIAreaUnlockDialogueItem: 'GUI/AreaUnlockDialogue/UIAreaUnlockDialogueItem',
    UIAreaUnlockDialogueBubble: 'GUI/AreaUnlockDialogue/UIAreaUnlockDialogueBubble',
    UIShop: 'GUI/Main/UIShop',
    UIAdmin: 'GUI/UIAdmin',
    //
    UIGameMist: 'GUI/Mist/UIGameMist', //迷雾棋盘
    UIGameMist2: 'GUI/Mist2/UIGameMist',
    UIGameMining: 'GUI/UIMining/UIGameMining',
    UIMistCollection: 'GUI/Mist/UIMistCollection',
    UIMistScore: 'GUI/Mist/UIMistScore',
    UIMistTask: 'GUI/Mist/UIMistTask',
    UIMistReward: 'GUI/Mist/UIMistReward',
    UIMistOver: 'GUI/Mist/UIMistOver',
    UIMistResult: 'GUI/Mist/UIMistResult',
    UIMistRule: 'GUI/Mist/UIMistRule',
    UIMist2Collection: 'GUI/Mist2/UIMistCollection',
    UIMist2Score: 'GUI/Mist2/UIMistScore',
    UIMist2Task: 'GUI/Mist2/UIMistTask',
    UIMist2Reward: 'GUI/Mist2/UIMistReward',
    UIMist2Over: 'GUI/Mist2/UIMistOver',
    UIMist2Result: 'GUI/Mist2/UIMistResult',
    UIMist2Rule: 'GUI/Mist2/UIMistRule',
    //
    UISeasonTask: 'GUI/Season/UISeasonTask',
    UISeasonMain: 'GUI/Season/UISeasonMain',
    UISeasonResult: 'GUI/Season/UISeasonResult',
    UISeasonReward: 'GUI/Season/UISeasonReward',
    UISeasonVip: 'GUI/Season/UISeasonVip',
    UISeasonBack: 'GUI/Season/UISeasonBack',
    //
    UICommonSkin: 'GUI/UICommonSkin',
    UINotCoinTip: 'GUI/UINotCoinTip',
    UICommonGameTip: 'GUI/Game/UICommonGameTip',
    UICommonGameIcon: 'GUI/Game/UICommonGameIcon',
    UICommonGameMoreIcon: 'GUI/Game/UICommonGameMoreIcon',
    UICommonSpecialSkin: 'GUI/Game/UICommonSpecialSkin', //剪刀和万能宝石二次
    UISpeedTip: 'GUI/Game/UISpeedTip', // 倍速tips
    UISpeedDetail: 'GUI/Game/UISpeedDetail',
    UISpeedGuide: 'GUI/Game/UISpeedGuide',
    UIAirDetail: 'GUI/Game/UIAirDetail', // 空投详情
    UIAirFinish: 'GUI/Game/UIAirFinish',
    UIGiftFinish: 'GUI/Game/UIGiftFinish',
    UIGiftDetail: 'GUI/Game/UIGiftDetail',
    UIOrderTips: 'GUI/Game/UIOrderTips', // 订单提示
    UIBakingScoreBanner: 'GUI/Game/UIBakingScoreBanner',
    UIFireDetail: 'GUI/Game/UIFireDetail', //火焰狂热
    UIFireChooseTip: 'GUI/Game/UIFireChooseTip', //火焰狂热
    UICardTip: 'GUI/Game/UICardTip', //订单卡包说明
    UIFiveStarDetail: 'GUI/Game/UIFiveStarDetail', //浣熊订单 五星卡
    UICarnivalDetail: 'GUI/Game/UICarnivalDetail', //能量狂欢
    UIWalletFrenzyDeatil: 'GUI/Game/UIWalletFrenzyDeatil', //能量狂欢
    UICarnivalGame: 'GUI/Game/UICarnivalGame', //能量狂欢 局内
    UIWalletFrenzyGame: 'GUI/Game/UIWalletFrenzyGame', //能量狂欢 局内
    UITaskDetail: 'GUI/Game/UITaskDetail', //每日任务详情
    //
    UIBuildTaskTip: 'GUI/Tip/UIBuildTaskTip',
    UIStepTip: 'GUI/Tip/UIStepTip',
    UIGeneratorUpgrade: 'GUI/Tip/UIGeneratorUpgrade',
    // 公用奖励界面
    UICommonReward: 'GUI/Common/UICommonReward', //公用奖励界面
    UICommonLoading: 'GUI/Common/UICommonLoading', // 网络重连与弹窗资源加载的通用转圈等待
    UINetLoading: 'GUI/Net/UINetLoading', // 网络龙门阵，点击任意位置重连
    UICommonRewardFly: 'GUI/Common/UICommonRewardFly', // 公用奖励飞行界面
    UICommonClaim: 'GUI/Common/UICommonClaim', // 未领取奖励（补领）
    UIRewardBubble: 'GUI/Common/UIRewardBubble', // 奖励气泡
    UIActivityEntry: 'GUI/Common/UIActivityEntry', // 活动入口
    UICommonBubble: 'GUI/Common/UICommonBubble', // 主界面新手礼包提示气泡 prefab
    UICommonResBar: 'GUI/Common/UICommonResBar',
    UICommonResItem: 'GUI/Common/UICommonResItem',

    UIWarehouse: 'GUI/Game/UIWarehouse', //仓库界面
    UITipDetail: 'GUI/Game/UITipDetail',
    UISpecialTipDetail: 'GUI/Game/UISpecialTipDetail', //特殊详情介绍
    UIChooseTip: 'GUI/Game/UIChooseTip',
    UIFeedBack: 'GUI/Game/UIFeedBack',
    UILineOrder: 'GUI/Game/UILineOrder',
    UIWeekFailTip: 'GUI/Game/UIWeekFailTip',

    //
    UIBuildDelete: 'GUI/Main/UIBuildDelete',
    UIBuildUpgrade: 'GUI/Main/UIBuildUpgrade',
    UIBuildInfo: 'GUI/Main/UIBuildInfo',
    UIMainTask: 'GUI/Main/UIMainTask',
    UIGuideTask: 'GUI/Guide/UIGuideTask',
    UIMainGuide: 'GUI/Guide/UIMainGuide',
    UIPowerBuy: 'GUI/Main/UIPowerBuy',
    UILevel: 'GUI/Main/UILevel',

    //
    UIGiftPower: 'GUI/Gift/UIGiftPower',
    UIGiftBubble: 'GUI/Gift/UIGiftBubble',
    UIGiftMist: 'GUI/Gift/UIGiftMist',
    UIGiftMist2: 'GUI/Mist2/UIGiftMist',
    UIGiftSeason: 'GUI/Gift/UIGiftSeason',
    UIGiftGet: 'GUI/Gift/UIGiftGet',
    UIGiftLevel: 'GUI/Gift/UIGiftLevel',
    UIGiftNewPlayer: 'GUI/Gift/UIGiftNewPlayer',
    UIGiftLevelPro: 'GUI/Gift/UIGiftLevelPro',
    UIGiftPowerPro: 'GUI/Gift/UIGiftPowerPro',
    UIGiftStep: 'GUI/Gift/UIGiftStep',
    UIMistPack: 'GUI/Gift/UIMistPack',
    //
    UICommonBuyTip: 'GUI/Common/UICommonBuyTip',
    UICommon: 'GUI/Common/UICommon',
    UICommonPop: 'GUI/Common/UICommonPop',
    UICommonActionTip: 'GUI/Common/UICommonActionTip',
    UICommonBox: 'GUI/Common/UICommonBox',
    UICommonTip: 'GUI/Common/UICommonTip',
    UIDiamondBuy: 'GUI/Common/UIDiamondBuy',
    UIPaySuccess: 'GUI/Common/UIPaySuccess',
    UIDiamondTip: 'GUI/Common/UIDiamondTip',
    UIPowerTip: 'GUI/Common/UIPowerTip',

    // 网络
    UINetReconnect: 'GUI/Net/UINetReconnect',
    UINetKicked: 'GUI/Net/UINetKicked',
    UINetMask: 'GUI/Net/UINetMask', // 网络等待遮罩（diamondBuy 接口）

    // 对对碰
    UIMatchPairsStart: 'GUI/Match/UIMatchPairsStart', // 对对碰开始界面
    UIMatchPairsMain: 'GUI/Match/UIMatchPairsMain', // 对对碰主界面
    UIMatchPairsRule: 'GUI/Match/UIMatchPairsRule', // 对对碰规则界面
    UIMatchPairsSelectLucky: 'GUI/Match/UIMatchPairsSelectLucky', // 对对碰选择幸运元素界面
    UIMatchPairsBuy: 'GUI/Match/UIMatchPairsBuy', // 对对碰购买界面
    UIMatchPairsBuyTip: 'GUI/Match/UIMatchPairsBuyTip', // 对对碰购买确认界面
    UIMatchPairsResult: 'GUI/Match/UIMatchPairsResult', // 对对碰结算界面
    UIMatchPairsEnded: 'GUI/Match/UIMatchPairsEnded', // 对对碰结束界面
    UIMatchPairsDesc: 'GUI/Match/UIMatchPairsDesc', // 对对碰描述界面
    UIMatchPairsRuleCell: 'GUI/Match/UIMatchPairsRuleCell', // 对对碰规则单元格
    UIMatchPairsElementNode: 'GUI/Match/UIMatchPairsElementNode', // 对对碰元素节点
    UIMatchPairsRuleNode: 'GUI/Match/UIMatchPairsRuleNode', // 对对碰规则节点
    UIMatchPairsBoxNode: 'GUI/Match/UIMatchPairsBoxNode', // 对对碰宝箱节点

    // 金币竞赛
    UICoinRaceMain: 'GUI/CoinRace/UICoinRaceMain', // 金币竞赛主界面
    UICoinRaceRound: 'GUI/CoinRace/UICoinRaceRound', // 金币竞赛轮次界面
    UICoinRacePreview: 'GUI/CoinRace/UICoinRacePreview', // 金币竞赛预告界面
    UICoinRaceCompleteTip: 'GUI/CoinRace/UICoinRaceCompleteTip', // 金币竞赛本轮完成提示
    UICoinRaceResult: 'GUI/CoinRace/UICoinRaceResult', // 金币竞赛单轮结算界面
    UICoinRaceEnded: 'GUI/CoinRace/UICoinRaceEnded', // 金币竞赛整期活动结束
    UICoinRaceRoadNode: 'GUI/CoinRace/UICoinRaceRoadNode', // 金币竞赛道路节点
    UICoinRaceBoxNode: 'GUI/CoinRace/UICoinRaceBoxNode', // 金币竞赛宝箱节点

    // 真人PK
    UIRealPersonPkStart: 'GUI/RealPersonPk/UIRealPersonPkStart',
    UIRealPersonPkMain: 'GUI/RealPersonPk/UIRealPersonPkMain',
    UIRealPersonPkRound: 'GUI/RealPersonPk/UIRealPersonPkRound',
    UIRealPersonPkPreview: 'GUI/RealPersonPk/UIRealPersonPkPreview',
    UIRealPersonPkResult: 'GUI/RealPersonPk/UIRealPersonPkResult',
    UIRealPersonPkEnded: 'GUI/RealPersonPk/UIRealPersonPkEnded',
    UIRealPersonPkFail: 'GUI/RealPersonPk/UIRealPersonPkFail',
    UIRealPersonPkDesc: 'GUI/RealPersonPk/UIRealPersonPkDesc',
    UIRealPersonPkShipNode: 'GUI/RealPersonPk/UIRealPersonPkShipNode', // 真人PK船节点

    // 卡牌收集
    UICardCollectMain: 'GUI/CardCollect/UICardCollectMain',
    UICardCollectDesc: 'GUI/CardCollect/UICardCollectDesc',
    UICardCollectOpen: 'GUI/CardCollect/UICardCollectOpen',
    UICardCollectShop: 'GUI/CardCollect/UICardCollectShop',
    UICardCollectGroup: 'GUI/CardCollect/UICardCollectGroup',
    UICardCollectStart: 'GUI/CardCollect/UICardCollectStart',
    UICardCollectEnded: 'GUI/CardCollect/UICardCollectEnded',
    UICardCollectReward: 'GUI/CardCollect/UICardCollectReward',
    UICardCollectReset: 'GUI/CardCollect/UICardCollectReset',
    UICardCollectResetTip: 'GUI/CardCollect/UICardCollectResetTip',
    UICardCollectResetSuccess: 'GUI/CardCollect/UICardCollectResetSuccess',
    UICardCollectExchange: 'GUI/CardCollect/UICardCollectExchange',
    UICardCollectLookCard: 'GUI/CardCollect/UICardCollectLookCard',
    UICardPageNode: 'GUI/CardCollect/UICardPageNode',
    UICardBagDescNode: 'GUI/CardCollect/UICardBagDescNode',
    UICardItemNode: 'GUI/CardCollect/UICardItemNode',
    UICardGroupCell: 'GUI/CardCollect/UICardGroupCell',

    // 宝藏漂流
    UITreasureDrift: 'GUI/TreasureDrift/UITreasureDrift',
    UITreasureDriftCard: 'GUI/TreasureDrift/UITreasureDriftCard',
    UITreasureDriftGlow: 'GUI/TreasureDrift/UITreasureDriftGlow',
    UITreasureDriftReward: 'GUI/TreasureDrift/UITreasureDriftReward',
    UITreasureDriftEnded: 'GUI/TreasureDrift/UITreasureDriftEnded',

    //新手引导
    UIGameGuide: 'GUI/Guide/UIGameGuide',
    UIGuideCommon: 'GUI/Guide/UIGuideCommon',

    UICommonItem: 'GUI/Common/UICommonItem',
    UICommonTimer: 'GUI/Common/UICommonTimer',
    UICommonTimer2: 'GUI/Common/UICommonTimer2',
    UICommonHint: 'GUI/Common/UICommonHint',
    UICommonNew: 'GUI/Common/UICommonNew',
};
/** 数值越小，展示优先级越高 */
export const PopupModulePriority = {
    Level: 0,
    Main: 1,
    MainTask: 2,
    Activity: 100,
    Gift: 300,
    Normal: 500,
    UIgame599: 599,
    UIgame600: 600,
    UIgame601: 601,
    UIgame602: 602,
    UIgame603: 603,
    UIgame604: 604,
    UIgame605: 605, //火焰狂热
    UIgame606: 606,
    UIgame607: 607,
    UIgame608: 608,
    UIgame609: 699, //大鹅飞行弹窗
    UIgame610: 700, //礼物订单详情在其他局内弹窗之后展示
};

export interface PopupQueueConfig {
    modulePriority: number;
    itemPriority?: number;
    groupKey?: string;
    groupPriority?: number;
    activityType?: number;
    allowMultiple?: boolean;
}

export interface PopupInstanceConfig {
    modulePriority?: number;
    itemPriority?: number;
    groupKey?: string;
    activityType?: number;
}

export const PopupGroupKey = {
    Level: 'level',
    Main: 'main',
    MainTask: 'main_task',
    DaySign: 'day_sign',
    SevenReward: 'seven_reward',
    Season: 'season',
    Gift: 'gift',
    UIGame: 'uigame',

    // 动态活动分组未传入时的默认值
    Activity: 'activity',
};

export const PopupGroupKeyBuilder = {
    activity(activityType: number): string {
        return `${PopupGroupKey.Activity}_${activityType}`;
    },
};

export function createActivityPopupInstanceConfig(activityType: number, itemPriority: number): PopupInstanceConfig {
    return {
        modulePriority: PopupModulePriority.Activity,
        itemPriority,
        activityType,
        groupKey: PopupGroupKeyBuilder.activity(activityType),
    };
}

const createActivityPopupConfig = (activityType: number, itemPriority: number): PopupQueueConfig => ({
    modulePriority: PopupModulePriority.Activity,
    itemPriority,
    activityType,
    groupKey: PopupGroupKeyBuilder.activity(activityType),
});

export const ActivityType = {
    base: 500, //基础活动类型
    WalletFrenzy: 4, //卡包狂欢
    EnergyCarnival: 5, //能量狂欢
    GiftBubble: 6, //泡泡大放价
    GiftPower: 7, //无限体力
    MistBoard: 8, //迷雾棋盘
    CardCollect: 9, //卡牌收集
    CoinRace: 10, //金币竞赛
    RealPersonPk: 11, //真人PK
    MatchPairs: 12, //对对碰
    Season: 15, //赛季通行证
    TreasureDrift: 17, //漂流宝藏
    StepPeak: 18, //步步巅峰
    BakingContest: 19, // 法棍大赛，与服务端活动编号一致。
    MistBoard2: 20, //地脉探宝
    MistPack: 21, // 迷雾 1+1 礼包

    GiftNewPlayer: 10000, //新手礼包
    GiftLevel: 10006, //启程礼包
    GiftLevelPro1: 10007, //5-54级超值礼包（红箱子）
    GiftLevelPro2: 10008, //5-54级超值礼包（绿箱子）
    GiftLevelPro3: 10009, //55级超值礼包
    GiftGet1: 10010, //活力补给1
    GiftGet2: 10011, //活力补给2
    GiftGet3: 10020, //活力补给3
    GiftPowerPro12: 10012, //无尽体力
    GiftPowerPro13: 10013, //无尽体力
    GiftPowerPro14: 10014, //无尽体力
    GiftPowerPro15: 10015, //无尽体力
    GiftPowerPro16: 10016, //无尽体力
    GiftPowerPro17: 10017, //无尽体力
    GiftPowerPro18: 10018, //无尽体力
    GiftPowerPro19: 10019, //无尽体力2
};

export const OpenUISoundPrefabName = [
    UIName.UIBakingContest,
    UIName.UIBakingContestStart,
    UIName.UIBakingContestEnded,
    // 宝藏漂流主页面沿用轻开窗音，结束页由控制器播放专用成败音。
    UIName.UITreasureDrift,
    UIName.UIGiftStep,
    UIName.UIMistPack,
    'GUI/Main/UISet',
    'GUI/Main/UIBack',
    'GUI/Main/UIDaySign',
    'GUI/Main/UIMainShare',
    'GUI/Mist/UIMistCollection',
    'GUI/Mist/UIMistScore',
    'GUI/Mist/UIMistTask',
    'GUI/Mist/UIMistOver',
    // 赶海领奖和结算页使用业务音效，不叠加通用 openUI。
    'GUI/Mist/UIMistRule',
    UIName.UIMist2Collection,
    UIName.UIMist2Score,
    UIName.UIMist2Task,
    UIName.UIMist2Over,
    UIName.UIMist2Rule,
    //
    // 通行证任务领奖弹窗保留业务反馈音，不叠加通用 openUI。
    'GUI/Season/UISeasonMain',
    'GUI/Season/UISeasonResult',
    'GUI/Season/UISeasonReward',
    'GUI/Season/UISeasonVip',
    'GUI/Season/UISeasonBack',
    //
    'GUI/UICommonSkin',
    'GUI/Game/UICommonSpecialSkin', //剪刀和万能宝石二次
    'GUI/Game/UISpeedDetail',
    'GUI/Game/UIAirDetail', // 空投详情
    'GUI/Game/UIAirFinish',
    'GUI/Game/UIFireDetail', //火焰狂热
    'GUI/Game/UIFireChooseTip', //火焰狂热
    'GUI/Game/UICardTip', //订单卡包说明
    'GUI/Game/UIFiveStarDetail', //浣熊订单 五星卡
    'GUI/Game/UICarnivalDetail', //能量狂欢
    'GUI/Game/UIWalletFrenzyDeatil', //能量狂欢
    'GUI/Game/UICarnivalGame', //能量狂欢 局内
    'GUI/Game/UIWalletFrenzyGame', //能量狂欢 局内
    'GUI/Game/UITaskDetail', //每日任务详情
    'GUI/Tip/UIBuildTaskTip',
    'GUI/Tip/UIGeneratorUpgrade',
    // 公用奖励界面
    'GUI/Common/UICommonClaim', // 未领取奖励（补领）

    'GUI/Game/UIWarehouse', //仓库界面
    'GUI/Game/UITipDetail',
    'GUI/Game/UISpecialTipDetail', //特殊详情介绍
    'GUI/Game/UIChooseTip',
    'GUI/Game/UIFeedBack',
    'GUI/Game/UILineOrder',
    'GUI/Game/UIWeekFailTip',

    //
    'GUI/Main/UIBuildDelete',
    'GUI/Main/UIBuildUpgrade',
    'GUI/Main/UIBuildInfo',
    'GUI/Main/UIMainTask',
    'GUI/Main/UIPowerBuy',

    //
    'GUI/Gift/UIGiftPower',
    'GUI/Gift/UIGiftBubble',
    'GUI/Gift/UIGiftMist',
    UIName.UIGiftMist2,
    'GUI/Gift/UIGiftSeason',
    'GUI/Gift/UIGiftGet',
    //
    // 扣钻确认框只保留按钮点击音，不叠加通用 openUI。
    'GUI/Common/UICommon',
    'GUI/Common/UICommonPop',
    'GUI/Common/UICommonActionTip',
    'GUI/Common/UICommonBox',
    'GUI/Common/UIDiamondBuy',
    'GUI/Common/UIPaySuccess',
    'GUI/Common/UIDiamondTip',
    'GUI/Common/UIPowerTip',
    // 网络
    'GUI/Net/UINetKicked',
    // 对对碰
    'GUI/Match/UIMatchPairsStart', // 对对碰开始界面
    'GUI/Match/UIMatchPairsMain', // 对对碰主界面
    'GUI/Match/UIMatchPairsRule', // 对对碰规则界面
    'GUI/Match/UIMatchPairsSelectLucky', // 对对碰选择幸运元素界面
    'GUI/Match/UIMatchPairsBuy', // 对对碰购买界面
    'GUI/Match/UIMatchPairsBuyTip', // 对对碰购买确认界面
    // 对对碰结算由实际入场播放 activityCelebrate，避免叠加通用开窗音。
    'GUI/Match/UIMatchPairsEnded', // 对对碰结束界面
    'GUI/Match/UIMatchPairsDesc', // 对对碰描述界面

    // 金币竞赛
    'GUI/CoinRace/UICoinRaceMain', // 金币竞赛主界面
    'GUI/CoinRace/UICoinRaceRound', // 金币竞赛轮次界面
    'GUI/CoinRace/UICoinRacePreview', // 金币竞赛预告界面
    'GUI/CoinRace/UICoinRaceCompleteTip', // 金币竞赛本轮完成提示
    'GUI/CoinRace/UICoinRaceResult', // 金币竞赛单轮结算界面
    'GUI/CoinRace/UICoinRaceEnded', // 金币竞赛整期活动结束

    // 真人PK
    'GUI/RealPersonPk/UIRealPersonPkStart',
    'GUI/RealPersonPk/UIRealPersonPkMain',
    'GUI/RealPersonPk/UIRealPersonPkRound',
    'GUI/RealPersonPk/UIRealPersonPkPreview',
    // 水道结算由实际入场播放 activityCelebrate。
    'GUI/RealPersonPk/UIRealPersonPkEnded',
    'GUI/RealPersonPk/UIRealPersonPkFail',
    'GUI/RealPersonPk/UIRealPersonPkDesc',

    // 卡牌收集
    'GUI/CardCollect/UICardCollectMain',
    'GUI/CardCollect/UICardCollectDesc',
    'GUI/CardCollect/UICardCollectShop',
    'GUI/CardCollect/UICardCollectGroup',
    'GUI/CardCollect/UICardCollectStart',
    'GUI/CardCollect/UICardCollectEnded',
    'GUI/CardCollect/UICardCollectReward',
    'GUI/CardCollect/UICardCollectReset',
    'GUI/CardCollect/UICardCollectResetTip',
    'GUI/CardCollect/UICardCollectResetSuccess',
    'GUI/CardCollect/UICardCollectExchange',
];
/** 数值越小越先展示 */
export const ActivityPopupItemPriority = {
    Ended: 0,
    ClaimedReward: 1,
    Start: 2,
    Default: 3,
};
export const UIPopConfig: { [key: string]: PopupQueueConfig } = {
    [UIName.UIBakingContest]: createActivityPopupConfig(ActivityType.BakingContest, ActivityPopupItemPriority.Default),
    [UIName.UIBakingContestStart]: createActivityPopupConfig(
        ActivityType.BakingContest,
        ActivityPopupItemPriority.Start,
    ),
    [UIName.UIBakingContestEnded]: createActivityPopupConfig(
        ActivityType.BakingContest,
        ActivityPopupItemPriority.Ended,
    ),
    [UIName.UITreasureDrift]: createActivityPopupConfig(ActivityType.TreasureDrift, ActivityPopupItemPriority.Default),
    [UIName.UIGiftStep]: createActivityPopupConfig(ActivityType.StepPeak, ActivityPopupItemPriority.Default),
    [UIName.UITreasureDriftEnded]: createActivityPopupConfig(
        ActivityType.TreasureDrift,
        ActivityPopupItemPriority.Ended,
    ),
    [UIName.UIGeneratorUpgrade]: {
        modulePriority: PopupModulePriority.Normal,
        allowMultiple: true,
    },
    [UIName.UILevel]: {
        modulePriority: PopupModulePriority.Level,
        groupKey: PopupGroupKey.Level,
    },
    [UIName.UIDaySign]: {
        modulePriority: PopupModulePriority.Main,
        groupKey: PopupGroupKey.DaySign,
    },
    [UIName.UISevenReward]: {
        modulePriority: PopupModulePriority.Level,
        groupKey: PopupGroupKey.SevenReward,
    },
    [UIName.UICommonClaim]: {
        modulePriority: PopupModulePriority.Normal,
        allowMultiple: true,
    },
    [UIName.UIGiftNewPlayer]: {
        modulePriority: PopupModulePriority.MainTask,
        groupKey: PopupGroupKey.Gift,
    },
    [UIName.UIMainTask]: {
        modulePriority: PopupModulePriority.MainTask,
        groupKey: PopupGroupKey.MainTask,
    },
    [UIName.UIAreaUnlockDialogue]: {
        modulePriority: PopupModulePriority.MainTask,
        groupKey: PopupGroupKey.MainTask,
    },

    [UIName.UIFiveStarDetail]: {
        modulePriority: PopupModulePriority.UIgame600,
        groupKey: PopupGroupKey.UIGame,
    },
    [UIName.UICarnivalGame]: {
        modulePriority: PopupModulePriority.UIgame601,
        groupKey: PopupGroupKey.UIGame,
    },
    [UIName.UIWalletFrenzyGame]: {
        modulePriority: PopupModulePriority.UIgame602,
        groupKey: PopupGroupKey.UIGame,
    },
    [UIName.UIAirFinish]: {
        modulePriority: PopupModulePriority.UIgame603,
        groupKey: PopupGroupKey.UIGame,
    },
    [UIName.UIGiftFinish]: {
        modulePriority: PopupModulePriority.UIgame603,
        groupKey: PopupGroupKey.UIGame,
    },
    [UIName.UIGiftDetail]: {
        modulePriority: PopupModulePriority.UIgame610,
        groupKey: PopupGroupKey.UIGame,
    },

    [UIName.UIFeedBack]: {
        modulePriority: PopupModulePriority.UIgame604,
        groupKey: PopupGroupKey.UIGame,
    },

    [UIName.UIFireDetail]: {
        modulePriority: PopupModulePriority.UIgame605,
        groupKey: PopupGroupKey.UIGame,
    },

    [UIName.UISpeedDetail]: {
        modulePriority: PopupModulePriority.UIgame606,
        groupKey: PopupGroupKey.UIGame,
    },
    [UIName.UISpeedGuide]: {
        modulePriority: PopupModulePriority.UIgame607,
        groupKey: PopupGroupKey.UIGame,
    },
    [UIName.UIWeekFailTip]: {
        modulePriority: PopupModulePriority.UIgame608,
        itemPriority: -1,
        groupKey: PopupGroupKey.UIGame,
    },
    [UIName.UITaskDetail]: {
        modulePriority: PopupModulePriority.UIgame608,
        groupKey: PopupGroupKey.UIGame,
    },
    [UIName.UIAirDetail]: {
        modulePriority: PopupModulePriority.UIgame609,
        groupKey: PopupGroupKey.UIGame,
    },

    [UIName.UIWalletFrenzyDeatil]: createActivityPopupConfig(
        ActivityType.WalletFrenzy,
        ActivityPopupItemPriority.Start,
    ),
    [UIName.UICarnivalDetail]: createActivityPopupConfig(ActivityType.EnergyCarnival, ActivityPopupItemPriority.Start),
    [UIName.UIGiftBubble]: createActivityPopupConfig(ActivityType.GiftBubble, ActivityPopupItemPriority.Start),
    [UIName.UIGiftPower]: createActivityPopupConfig(ActivityType.GiftPower, ActivityPopupItemPriority.Start),
    [UIName.UIGiftLevel]: createActivityPopupConfig(ActivityType.GiftLevel, ActivityPopupItemPriority.Start),
    [UIName.UIGiftPowerPro]: createActivityPopupConfig(ActivityType.GiftPowerPro12, ActivityPopupItemPriority.Start),
    [UIName.UIGiftGet]: createActivityPopupConfig(ActivityType.GiftGet1, ActivityPopupItemPriority.Start),
    [UIName.UIGiftLevelPro]: createActivityPopupConfig(ActivityType.GiftLevelPro1, ActivityPopupItemPriority.Start),

    [UIName.UIGiftMist]: {
        ...createActivityPopupConfig(ActivityType.MistBoard, ActivityPopupItemPriority.Start),
        allowMultiple: true,
    },
    [UIName.UIGiftMist2]: {
        ...createActivityPopupConfig(ActivityType.MistBoard2, ActivityPopupItemPriority.Start),
        allowMultiple: true,
    },
    [UIName.UIMistResult]: createActivityPopupConfig(ActivityType.MistBoard, ActivityPopupItemPriority.Ended),
    [UIName.UIMistOver]: createActivityPopupConfig(ActivityType.MistBoard, ActivityPopupItemPriority.Ended),
    [UIName.UIMistReward]: createActivityPopupConfig(ActivityType.MistBoard, ActivityPopupItemPriority.Ended),
    [UIName.UIMist2Result]: createActivityPopupConfig(ActivityType.MistBoard2, ActivityPopupItemPriority.Ended),
    [UIName.UIMist2Over]: createActivityPopupConfig(ActivityType.MistBoard2, ActivityPopupItemPriority.Ended),
    [UIName.UIMist2Reward]: createActivityPopupConfig(ActivityType.MistBoard2, ActivityPopupItemPriority.Ended),
    [UIName.UIGiftSeason]: createActivityPopupConfig(ActivityType.Season, ActivityPopupItemPriority.Start),
    [UIName.UISeasonMain]: createActivityPopupConfig(ActivityType.Season, ActivityPopupItemPriority.Default),
    [UIName.UISeasonResult]: createActivityPopupConfig(ActivityType.Season, ActivityPopupItemPriority.Ended),
    [UIName.UISeasonReward]: createActivityPopupConfig(ActivityType.Season, ActivityPopupItemPriority.Ended),
    [UIName.UISeasonBack]: createActivityPopupConfig(ActivityType.Season, ActivityPopupItemPriority.Ended),

    [UIName.UICardCollectStart]: createActivityPopupConfig(ActivityType.CardCollect, ActivityPopupItemPriority.Start),
    [UIName.UICardCollectMain]: createActivityPopupConfig(ActivityType.CardCollect, ActivityPopupItemPriority.Default),
    [UIName.UICardCollectEnded]: createActivityPopupConfig(
        ActivityType.CardCollect,
        ActivityPopupItemPriority.ClaimedReward,
    ),

    [UIName.UICoinRaceMain]: createActivityPopupConfig(ActivityType.CoinRace, ActivityPopupItemPriority.Default),
    [UIName.UICoinRaceCompleteTip]: createActivityPopupConfig(ActivityType.CoinRace, ActivityPopupItemPriority.Default),
    [UIName.UICoinRaceRound]: createActivityPopupConfig(ActivityType.CoinRace, ActivityPopupItemPriority.Default),
    [UIName.UICoinRaceEnded]: createActivityPopupConfig(ActivityType.CoinRace, ActivityPopupItemPriority.Ended),

    [UIName.UIRealPersonPkStart]: createActivityPopupConfig(ActivityType.RealPersonPk, ActivityPopupItemPriority.Start),
    [UIName.UIRealPersonPkMain]: createActivityPopupConfig(
        ActivityType.RealPersonPk,
        ActivityPopupItemPriority.Default,
    ),
    [UIName.UIRealPersonPkRound]: createActivityPopupConfig(
        ActivityType.RealPersonPk,
        ActivityPopupItemPriority.Default,
    ),
    [UIName.UIRealPersonPkFail]: createActivityPopupConfig(
        ActivityType.RealPersonPk,
        ActivityPopupItemPriority.Default,
    ),
    [UIName.UIRealPersonPkEnded]: createActivityPopupConfig(ActivityType.RealPersonPk, ActivityPopupItemPriority.Ended),

    [UIName.UIMatchPairsStart]: createActivityPopupConfig(ActivityType.MatchPairs, ActivityPopupItemPriority.Start),
    [UIName.UIMatchPairsMain]: createActivityPopupConfig(ActivityType.MatchPairs, ActivityPopupItemPriority.Default),
    [UIName.UIMatchPairsEnded]: createActivityPopupConfig(ActivityType.MatchPairs, ActivityPopupItemPriority.Ended),
};

export const ModelUIPreload = [
    { path: UIName.UICommonRewardFly, level: 0 }, //主线任务奖励飞行
    { path: UIName.UICommonGameMoreIcon, level: 0 }, //奖励飞行图标特效
    { path: UIName.UIShop, level: 3 }, //商店（道具页）
    { path: UIName.UIWarehouse, level: 3 }, //仓库
    { path: UIName.UIMainShare, level: 3 }, //地主的礼物
    { path: UIName.UIGiftBubble, level: 4 }, //泡泡大放价
    { path: UIName.UILineOrder, level: 5 }, //长线订单
    { path: UIName.UITaskDetail, level: 6 }, //每日任务详情
    { path: UIName.UIDaySign, level: 7 }, //每日签到
    { path: UIName.UIRewardBubble, level: 7 }, //签到奖励气泡
    { path: ArtPath['FX_mrjl_sk1'].path, level: 7 }, //签到撕标签动画
    { path: ArtPath['FX_mrjl_sk2'].path, level: 7 }, //签到撕标签动画
    { path: ArtPath['FX_mrjl_gqx'].path, level: 7 }, //签到奖励可领取动画
    { path: ArtPath['FX_mrjl_gqd'].path, level: 7 }, //签到奖励已领取动画
    { path: ArtPath['FX_mrqd_lihe1'].path, level: 7 }, //任务奖励动画
    { path: ArtPath['FX_mrqd_lihe2'].path, level: 7 }, //任务奖励动画
    { path: ArtPath['FX_mrqd_lihe3'].path, level: 7 }, //任务奖励动画
    { path: ArtPath['FX_mrqd_lihe4'].path, level: 7 }, //任务奖励动画
    { path: UIName.UISeasonMain, level: 8 }, //新赛季（通行证）
    { path: UIName.UIPowerBuy, level: 9 }, //无尽体力
    { path: UIName.UIGiftPower, level: 13 }, //体力狂欢
    { path: UIName.UIGameMist, level: 17 }, //潮汐觅宝
];
