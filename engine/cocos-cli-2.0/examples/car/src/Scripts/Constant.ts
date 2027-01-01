//import { PlayerProfile } from "../sdk/hlddz-sdk";

import type { PlayerProfile } from '../sdk/hlddz-sdk';
import { cpConfig } from '../cp.config';

export const BundleName = `Bundle${cpConfig.cpName}`;

export const FSMNodeName = {
    Login: 'Login',
};

export const UIName = {
    UIMain: 'UIMain',
    UIGame: 'UIGame',
    UICollection: 'UICollection',
    UIFail: 'UIFail',
    UIRestart: 'UIRestart',
    UIWin: 'UIWin',
    UILogin: 'UILogin',
    UIShop: 'UIShop',
    UICarInfo: 'UICarInfo',
    UITip: 'UITip',
    UIRank: 'UIRank',
    UIGameRank: 'UIGameRank',
    UIUpgrade: 'UIUpgrade',
    UISet: 'UISet',
    UIBagTip: 'UIBagTip',
    UIADShareTip: 'UIADShareTip',
    UIEneryParkTip: 'UIEneryParkTip',
    UIRewardInfo: 'UIRewardInfo',
    UIRewardCommon: 'UIRewardCommon',
    UIEnd: 'UIEnd',
    UIGameGood: 'UIGameGood',
    UIShareTip: 'UIShareTip',
    UIDiamondTip: 'UIDiamondTip',
    UIDiamondBuy: 'UIDiamondBuy',
    UIBack: 'UIBack',
    UICommonTip: 'UICommonTip',
    UICommonTip2: 'UICommonTip2',
    UIPayTip: 'UIPayTip',
    UIPaySuccess: 'UIPaySuccess',
    UISign: 'UISign',
    UISignRewardInfo: 'UISignRewardInfo',
    UISignRewardShow: 'UISignRewardShow',

    UICardInfo: 'UICardInfo',
    UICardPay: 'UICardPay',
    UICardBuy: 'UICardBuy',
    UICardUpgrade: 'UICardUpgrade',
    UICardDiamond: 'UICardDiamond',

    UIEneryTip: 'UIEneryTip',
    UIParkTip: 'UIParkTip',
};

export const carSacle = 0.98;

export const WallType = {
    None: 0,
    Top: 1,
    Bottom: 2,
    Left: 3,
    Right: 4,
    Car: 5,
    Park: 6,
};

export const CarDirection = {
    None: 0,
    Top: 1,
    Bottom: 2,
    Left: 3,
    Right: 4,
};

export const CarState = {
    None: 0,
    Idle: 1,
    Run: 2,
    Park: 3,
    Dead: 4,
    Await: 5,
};

export const ParkState = {
    None: 0,
    Idle: 1,
    Busy: 2,
    Lock: 3,
    Used: 4,
};

export const PassType = {
    None: 0,
    xihongshi: 1,
    xiangjiao: 2,
    lanmei: 3,
    xilanhua: 4,
    qiezi: 5,
    taozi: 6,
    mihoutao: 7,
    pinggu: 8,
};

export const CarType = {
    None: 0,
    Sedan: 1,
    Truck: 2,
    Bus: 3,
    Van: 4,
    Garage: 5,
    Conveyor: 6,
    GarageMini: 7,
};

export const GameState = {
    None: 0,
    Start: 1,
    Pause: 2,
    Fail: 3,
    Win: 4,
    Over: 5,
    Restart: 6,
};

export const SDKState = {
    None: 0,
    Share: 1,
    Ad: 2,
    Pay: 3,
    Diamond: 4,
};

export const UIEventName = {
    UIGame_nextMap: 'UIGame_nextMap',
    UIGame_refreshPassNum: 'UIGame_refreshPassNum',
    UIGame_refreshGold: 'UIGame_refreshGold',
    UIShop_refreshUI: 'UIShop_refreshUI',
    UIGame_refreshPercent: 'UIGame_refreshPercent',
    UIGame_bagrightClickEvent: 'UIGame_bagrightClickEvent',
    UIGame_playBanyuna: 'UIGame_playBanyuna',
    UIGame_playBanyunb: 'UIGame_playBanyunb',
    UIGame_playBanyunlose: 'UIGame_playBanyunlose',
    UIGame_playBanyunwin: 'UIGame_playBanyunwin',
    UIGame_playLiveAction: 'UIGame_playLiveAction',
    UIGame_playNongmin: 'UIGame_playNongmin',
    UIGame_playTipAction: 'UIGame_playTipAction',
    UIGame_playOverTipAction: 'UIGame_playOverTipAction',
    UIGame_showFail: 'UIGame_showFail',
    UIGame_showWin: 'UIGame_showWin',
    UIGame_restartGame: 'UIGame_restartGame',
    UIGame_addCoin: 'UIGame_addCoin',
    UIGame_moneyAction: 'UIGame_moneyAction',
    UIGame_checkPass: 'UIGame_checkPass',
    UIGame_refreshBagUI: 'UIGame_refreshBagUI',
    UIGame_refreshAction: 'UIGame_refreshAction',
    UIGame_refreshSpecialGKTip: 'UIGame_refreshSpecialGKTip',
    UIGame_playTipWarn: 'UIGame_playTipWarn',
    UIGame_closeAllUI: 'UIGame_closeAllUI',
    UIGame_refreshGK: 'UIGame_refreshGK',
    UIGame_refreshAllCarColor: 'UIGame_refreshAllCarColor',
    UIGame_refreshModel: 'UIGame_refreshModel',
    UIGame_refreshCarPark: 'UIGame_refreshCarPark',
    UIGame_refreshShareCar: 'UIGame_refreshShareCar',
    UIGame_refreshEneryui: 'UIGame_refreshEneryui',

    UIMain_refreshOwnUI: 'UIMain_refreshOwnUI',

    UIGameGood_loadIcon: 'UIGameGood_loadIcon',

    UIBagTip_refreshUI: 'UIBagTip_refreshUI',

    UIRestart_refreshUI: 'UIRestart_refreshUI',

    UICardBuy_refreshUI: 'UICardBuy_refreshUI',
    UICardInfo_refreshUI: 'UICardInfo_refreshUI',
    UICardPay_refreshUI: 'UICardPay_refreshUI',

    UIRoot_getPlayerInfo: 'UIRoot_getPlayerInfo',
    UIRoot_doLogin: 'UIRoot_doLogin',

    Play_fail: 'Play_fail',
    Card_fail: 'Card_fail',
};

export const UIControllerName = {
    UIController_showFail: 'UIController_showFail',
    UIController_Upgrade: 'UIController_Upgrade',
    UIController_win: 'UIController_win',
    UIController_restart: 'UIController_restart',
    UIController_uiMain: 'UIController_uiMain',
    UIController_uiGame: 'UIController_uiGame',
    UIController_UIShareTip: 'UIController_UIShareTip',
    UIController_UIDiamondTip: 'UIController_UIDiamondTip',
    UIController_UIDiamondBuy: 'UIController_UIDiamondBuy',
    UIController_UICommonTip: 'UIController_UICommonTip',
    UIController_UICommonTip2: 'UIController_UICommonTip2',
    UIController_UICommonTipHot: 'UIController_UICommonTipHot',
    UIController_UIPayTip: 'UIController_UIPayTip',
    UIController_UIPaySuccess: 'UIController_UIPaySuccess',
    UIController_UITip: 'UIController_UITip',
    UIController_UICardInfo: 'UIController_UICardInfo',
    UIController_UIRewardCommon: 'UIController_UIRewardCommon',
};

export const CarColor = {
    None: 0,
    red: 1,
    yellow: 2,
    blue: 3,
    green: 4,
    purple: 5,
    pink: 6,
    brown: 7,
    hui: 8,
};

export const NetRequestCode = {
    Login: 'login',
    Play: 'stage/play',
    Game: 'stage/play2',
    Result: 'stage/result',
    Eliminate: 'stage/eliminate',
    UseMagic: 'stage/use',
    UseItem: 'role/use',
    Update: 'stage/update',
    SetHelp: 'stage/onoff',
    Stage: 'stage',
    Picture: 'picture',
    Buy: 'picture/buy',
    Show: 'picture/show',
    Rank: 'role/rank',
    Diamond: 'role/diamond',
    Report: 'role/report',
    Share: 'role/share',
    costdiamond: 'role/costdiamond',

    SignInfo: 'role/signinfo',
    SignPlay: 'role/signplay',
    SignResult: 'role/signresult',
    SignReward: 'role/signreward',

    VipInfo: 'role/vip',
    VipToken: 'role/vtoken',
    UseVip: 'stage/vip',
    BuyVip: 'role/buyvip',
    VipRed: 'role/vipred',

    UseEnergy: 'role/useenergy',
    RestoreEnergy: 'role/restoreenergy',

    RewardCommon: 'role/bufa',
};

export const TableName = {
    car_area: 'Tables/car-area',
    car_category: 'Tables/car-category',
    car_collection: 'Tables/car-collection',
    car_level: 'Tables/car-level',
    car_map: 'Tables/car-map',
    car_rank: 'Tables/car-rank',
    car_shop: 'Tables/car-shop',
    car_spriteone: 'Tables/car-spriteone',
};

export const ShopType = {
    Car: 1,
    Room: 2,
};

export interface HLDDZ_USER extends PlayerProfile {
    clientType: number;
    accountType: number;
    sessionKey: string;
    userid: string;
}

export const GameMagic = {
    refresh: 1,
    clean: 2,
    sort: 3,
};

export interface CBData {
    icon: string;
    title: string;
}

export const ColorCar: string[] = ['red', 'yellow', 'blue', 'green', 'purple', 'pink', 'brown', 'hui', 'black', 'ice'];

export const Gold = 88;

export const MaxMapID = 200;

export const MaxEnery = 10;

export const ShareType = {
    None: 0,
    First: 1,
    Unlock: 2,
    Rank: 3,
    Title: 4,
    Wealth: 5,
    Unlock2: 6,
    UnlockDay: 7,
};

export interface Titem {
    value: number;
    rank: number;
    name: string;
    pictur: string;
    house: string;
    house_total: number;
    pictur_total: number;
    coin: number;
    avatar: string;
    end_time: number;
    role_id: number;
}

export const MusicID = {
    main: 'game',
    game: 'game', //0、BGM【类斗地主欢快】轻快斗地主Norma【要处理一下循环的衔接】
};

export const SoundID = {
    point: 1, //1、点击音效
    carPoint: 1, //车点击
    carShake: 2, //2、车撞击
    carGo: 3, //3、车行驶（行驶期间持续循环播放）
    carPass: 4, //4、水果上车（每个水果上车播一次。后一个音效播放时，可以不截断前一个音效）
    carBack: 5, //5、车装满
    fail: 6, //6、闯关失败
    win: 7, //7、闯关成功
    coin: 8, //8、飞绿钞飞向农民（每开走一辆车，播一次）
    restart: 9, //9、复活
    rank: 10, //10、排行榜-定名次（我的名字最终落下插入时播一次）
};

export const TipText = {
    ad: '今日广告次数已用完。第二天0点可恢复次数，正常看广告',
    buySuccess: '购买成功！',
    bag: '次数已用完',
    stage1: '用户不存在！',
    stage2: '非法数据！',
    stage3: '未知错误！',
    cleanCar: '请稍等！',
    buyDiamond: '订单异常，稍后再试!',
    carParkError: '汽车行驶中，稍后再试!',
    RoleExist: '角色不存在',
    ParamExist: '参数不存在',
    ParamWinExist: 'win 不存在',
    ParamWinTypeErr: 'win 类型错误',
    notBag: '不可操作',
    appAd1: '地主哥正在准备广告，请稍后再来',
    appAd2: '真抱歉，当前暂无可观看的广告',
    appDiamond1: '钻石不足',
    appDiamond2: '扣钻失败，请重新尝试',
    carParkExit: '车辆行驶/装载中，请稍等',
    bag2: '道具冷却中',
};

export const DiamondSkipAD = 10;

export const MapMiddle = 100;
export const MapTopY = 260;
export const MapBottomY = -240;
export const MapLeftX = -600;
export const MapRightX = 600;
export const ADMaxCount = 30;
export const BagMAXCount = 3;
export const BagCooldownTime = 3;

export const ErrorCode = {
    MD5: 60002,
    RoleExist: 10006,
    ParamExist: 10007,
    ParamWinExist: 10008,
    ParamWinTypeErr: 10009,
};

export const NetType = {
    Test: 1,
    official: 0,
};

export const PassSpeed = 0.75;

export const StageType = {
    None: 0,
    Normal: 1,
    Day: 2,
};

export const CardType = {
    None: 0,
    High: 3,
    Middle: 2,
    Low: 1,
};

export const PayIDs = {
    'Bag': 10001001, //常规复活和道具购买10
    'Card1': 10001002, //初级月卡300
    'Card2': 10001003, //中级月卡600
    'Card3': 10001004, //高级月卡900
    'Card4': 10001005, //初级月卡升级中级300
    'Card5': 10001006, //中级月卡升级高级300
    'Card6': 10001007, //初级月卡升级高级600
};

export const SeverIPs = {
    Local: 'disabled-local',
    Test: 'https://hlddzcptest.huanle.qq.com',
    official: 'disabled-production',
};

export const ItemType = {
    'Gold': 10001,
    'Refresh': 10003,
    'Clean': 10004,
    'Sort': 10005,
};
