import { cpConfig } from '../cp.config';

export const BundleName = {
    BundleMain: `Bundle${cpConfig.cpName}`,
};

export const BLOCK_SIZE = 118;
export const TANGLE_CUT_INTERVAL = 1.12; // 每剪一根绳子之间的间隔（秒），按你绳子动画时长调整

export const UIName = {
    UICake: 'GUI/Main/UICake',
    UICakeInfo: 'GUI/Main/UICakeInfo',
    UIMain: 'GUI/UIMain',
    UIGame: 'GUI/Game/UIGame',
    UIRestart: 'GUI/Game/UIRestart',
    UIWin: 'GUI/Game/UIWin',
    UIStageWin: 'GUI/Stage/UIStageWin',
    UIStageRestart: 'GUI/Stage/UIStageRestart',
    UIFail: 'GUI/Game/UIFail',
    UIStageFail: 'GUI/Stage/UIStageFail',
    UILogin: 'GUI/UILogin',
    UITip: 'GUI/UITip',
    UIRank: 'GUI/Main/UIRank',
    UIBoxInfo: 'GUI/Main/UIBoxInfo',
    UIShop: 'GUI/Shop/UIShop',
    UISet: 'GUI/Main/UISet',
    UIBagTip: 'GUI/Game/UIBagTip',
    UIADShareTip: 'GUI/UIADShareTip',
    UIEnd: 'GUI/UIEnd',
    UIDiamondTip: 'GUI/Pay/UIDiamondTip',
    UIDiamondBuy: 'GUI/Pay/UIDiamondBuy',
    UIBack: 'GUI/Main/UIBack',
    UICommon: 'GUI/Common/UICommon',
    UICommonSkin: 'GUI/Common/UICommonSkin',
    UICommonTip: 'GUI/Common/UICommonTip',
    UIPayTip: 'GUI/Pay/UIPayTip',
    UIPaySuccess: 'GUI/Pay/UIPaySuccess',
    UIRewardInfo: 'GUI/Main/UIRewardInfo',
    UIRewardCommon: 'GUI/Main/UIRewardCommon',
    UIShareReward: 'GUI/UIShareReward',
    UICakeReward: 'GUI/UICakeReward',
    UIShareWin: 'GUI/UIShareWin',
    UIShareTip: 'GUI/UIShareTip',
    UIFirst: 'GUI/Main/UIFirst',
    UIPowerTip: 'GUI/UIPowerTip',
    UINotCoinTip: 'GUI/UINotCoinTip',
    UIShopLayer: 'GUI/Shop/UIShopLayer',
    UIShopPrefab: 'GUI/Shop/UIShopPrefab',
    UIChallenge: 'GUI/Challenge/UIChallenge',
    UIChallengeReg: 'GUI/Challenge/UIChallengeReg',
    UIChallengeFail: 'GUI/Challenge/UIChallengeFail',
    UIChallengeLoading: 'GUI/Challenge/UIChallengeLoading',
    UIGameBagSelect: 'GUI/Game/UIGameBagSelect',
    UIGameBagBuy: 'GUI/Game/UIGameBagBuy',
    UIGameUnlock: 'GUI/Game/UIGameUnlock',
    UIChallengeFailMain: 'GUI/Challenge/UIChallengeFailMain',
    UIChallengeReward: 'GUI/Challenge/UIChallengeReward',
    UIclickItemTips: 'GUI/Common/UIclickItemTips',
    UIpowerBuy: 'GUI/UIPowerBuy',
    UIGameJIZHIUnlock: 'GUI/Game/UIGameJIZHIUnlock',
    UIChallengeRule: 'GUI/Challenge/UIChallengeRule',
    UIGameBlockUnlock: 'GUI/Game/UIGameBlockUnlock',
    UIShopRewardGold: 'GUI/Shop/UIShopRewardGold',
    UIGameFailTip: 'GUI/Game/UIGameFailTip',
    UIGameAmazingTip: 'GUI/Game/UIGameAmazingTip',
    UIGiftPower: 'GUI/UIGiftPower',
    UILianshengRuleUI: 'GUI/UILianShengRule',
    UIGodRule: 'GUI/UIGodRule',
    UIGodMain: 'GUI/UIGodMain',
    UINotice: 'GUI/Main/UINotice',
    UINetMask: 'GUI/UINetMask',
    UISwitch: 'GUI/Main/UISwitch',
    UIStageSkill: 'GUI/Stage/UIStageSkill',
    UIStage: 'GUI/Main/UIStage',
    UIOpenStage: 'GUI/Main/UIOpenStage',
    UIStageBack: 'GUI/Stage/UIStageBack',
    UIBattleRule: 'GUI/UIBattleRule',
    UIStageRule: 'GUI/UIStageRule',
};

export const GameState = {
    None: 0,
    Start: 1,
    Pause: 2,
    Fail: 3,
    Win: 4,
    Over: 5,
    Restart: 6,
    Auto: 7,
    Await: 8,
    Shop: 9,
};

export const SDKState = {
    None: 0,
    Share: 1,
    Ad: 2,
    Pay: 3,
    Diamond: 4,
};

export const UIEventName = {
    SortBlock: 'SortBlock',
    UIGame_restart: 'UIGame_restart',
    UIGame_exit: 'UIGame_exit',
    UIWin_nextMap: 'UIWin_nextMap',
    UIWin_god: 'UIWin_god',
    startGuide: 'startGuide',
    start35Guide: 'start35Guide',
    UIGame_clearBagState: 'UIGame_clearBagState',
    UIGame_nextMap: 'UIGame_nextMap',
    UIRoot_getPlayerInfo: 'UIRoot_getPlayerInfo',
    UIRoot_doLogin: 'UIRoot_doLogin',
    UIRoot_Log: 'UIRoot_Log',
    UIGame_checkGameState: 'UIGame_checkGameState',
    UIGame_refreshBagUI: 'UIGame_refreshBagUI',
    UIGame_netUseSkill: 'UIGame_netUseSkill',
    UIGame_resetSelectTitle: 'UIGame_resetSelectTitle',
    UIGame_refreshBagTip: 'UIGame_refreshBagTip',
    UIGame_linkupAction: 'UIGame_linkupAction',
    UIBagTip_refreshUI: 'UIBagTip_refreshUI',
    UIRestart_refreshUI: 'UIRestart_refreshUI',
    UIGame_refreshBagVisible: 'UIGame_refreshBagVisible',
    UIGame_useBagEffect: 'UIGame_useBagEffect',
    UIGame_onTileClick: 'UIGame_onTileClick',
    UIGame_onRefreshClick: 'UIGame_onRefreshClick',
    UIGame_operation: 'UIGame_operation',
    UIGame_netRefresh: 'UIGame_netRefresh',
    UIGame_resetCollapse: 'UIGame_resetCollapse',
    WorkFlow_useRefresh: 'WorkFlow_useRefresh',
    UIGame_testShare: 'UIGame_testShare',
    UIGame_onBagClick: 'UIGame_onBagClick',
    UIMain_refreshShareBtn: 'UIMain_refreshShareBtn',
    UIGame_hideRefreshBagTip: 'UIGame_hideRefreshBagTip',
    UIGame_touchStart: 'UIGame_touchStart',
    UIGame_refreshPercentUI: 'UIGame_refreshPercentUI',
    GameCheck: 'GameCheck',
    UIGame_tip: 'UIGame_tip',
    UIGame_guide: 'UIGame_guide',
    UIGame_showGuideCut: 'UIGame_backBtnClick',
    UIGame_showFail: 'UIGame_showFail',
    GameGuide_touchCancel: 'GameGuide_touchCancel',
    UIMain_setPower: 'UIMain_setPower', //设置体力
    UIPowerTip_buyPower: 'UIPowerTip_buyPower', //购买体力回调
    UIShop_successBuy: 'UIShop_successBuy', //商城购买成功回调
    UIRestart_genBuy: 'UIRestart_genBuy', //商城购买成功回调
    UIRestart_genBuy2: 'UIRestart_genBuy2', //商城购买成功回调2
    RefreshGold: 'RefreshGold', //刷新金币
    GoldRestart: 'GoldRestart', //金币重新开始
    UIShop_setMenu: 'UIShop_setMenu', //设置商城菜单数据
    UIMain_setMenu: 'UIMain_setMenu', //设置首页菜单数据
    UIShopLayer_setMenu: 'UIShopLayer_setMenu', //设置商城菜单数据
    UIGameBagSelectUICtrl_refreshUI: 'UIGameBagSelectUICtrl_refreshUI',
    UIMain_setChallenge: 'UIMain_setChallenge', //设置连胜挑战
    closeItemsTips: 'closeItemsTips', //关闭tips
    UIPowerTip__setPowerSuccess: 'UIPowerTip__setPowerSuccess',
    removeShopHot: 'removeShopHot',
    GameRestart: 'GameRestart', //重新开始游戏
    clearSelectBlocks: 'clearSelectBlocks', //清除所有选中的块
    UIGame_kongtou: 'UIGame_kongtou', //空投
    refreshBagTip: 'refreshBagTip', //刷新背包提示
    UIShop_successBuy2: 'UIShop_successBuy2',
    UIStageSkill_confirmDiamond: 'UIStageSkill_confirmDiamond',
    UIGame_AmazingTip: 'UIGame_AmazingTip',
    UISet_deleteRole: 'UISet_deleteRole', //设置页确认删除账号
    UIMain_switchGameType: 'UIMain_switchGameType', //主界面切换 GameType 后刷新
    UIMain_showStartGuide: 'UIMain_showStartGuide', //主界面开始按钮引导
};

export const UIControllerName = {
    UIController_uiMain: 'UIController_uiMain',
    UIController_uiGame: 'UIController_uiGame',
    UIController_uiSet: 'UIController_uiSet',
    UIController_uiWin: 'UIController_uiWin',
    UIController_uiStageWin: 'UIController_uiStageWin',
    UIController_uiFail: 'UIController_uiFail',
    UIController_uiStageFail: 'UIController_uiStageFail',
    UIController_uiShareWin: 'UIController_uiShareWin',
    UIController_uiBag: 'UIController_uiBag',
    UIController_uiRestart: 'UIController_uiRestart',
    UIController_uiStageRestart: 'UIController_uiStageRestart',
    UIController_uiCommonTip: 'UIController_uiCommonTip',
    UIController_uiCommon: 'UIController_uiCommon',
    UIController_uiRank: 'UIController_uiRank',
    UIController_uiShop: 'UIController_uiShop', //商城UI
    UIController_UIDiamondTip: 'UIController_UIDiamondTip',
    UIController_UIDiamondBuy: 'UIController_UIDiamondBuy',
    UIController_UIPayTip: 'UIController_UIPayTip',
    UIController_UIPaySuccess: 'UIController_UIPaySuccess',
    UIController_UIRewardInfo: 'UIController_UIRewardInfo',
    UIController_uiShareReward: 'UIController_uiShareReward',
    UIController_uiShareTip: 'UIController_uiShareTip',
    UIController_uiFirst: 'UIController_uiFirst',
    UIController_UIGameBagSelect: 'UIController_UIGameBagSelect',
    UIController_UIGameBagBuy: 'UIController_UIGameBagBuy',
    UIController_UIBoxInfo: 'UIController_UIBoxInfo', //宝箱弹窗
    UIController_UICake: 'UIController_UICake', //蛋糕弹窗
    UIController_UICakeInfo: 'UIController_UICakeInfo', //蛋糕说明弹窗
    UIController_UIGameUnlock: 'UIController_UIGameUnlock', //游戏解锁弹窗
    UIController_uiPowerTip: 'UIController_uiPowerTip', //体力增加弹窗
    UIController_uiNotCoinTip: 'UIController_uiNotCoinTip', //金币不足弹窗
    UIController_uiShopLayer: 'UIController_uiShopLayer', //商城弹窗
    UIController_uiCommonSkin: 'UIController_uiCommonSkin', //公用提示弹窗
    UIController_uiChallenge: 'UIController_uiChallenge', //连胜挑战UI
    UIController_uiChallengeReg: 'UIController_uiChallengeReg', //连胜挑战报名UI
    UIController_uiChallengeFail: 'UIController_uiChallengeFail', //连胜挑战失败UI
    UIController_uiChallengeLoading: 'UIController_uiChallengeLoading', //连胜挑战加载UI
    UIController_uiChallengeFailMain: 'UIController_uiChallengeFailMain', //连胜挑战失败详情
    UIController_uiChallengeReward: 'UIController_uiChallengeReward', //连胜成功领取
    UIController_uiPowerBuy: 'UIController_uiPowerBuy', //钻石购买体力
    UIController_uiJIZHIUnlock: 'UIController_uiJIZHIUnlock', //机制页面
    UIController_uiChallageRule: 'UIController_uiChallageRule', //连胜规则
    UIController_UIGameBlockUnlock: 'UIController_UIGameBlockUnlock', //游戏解锁弹窗
    UIController_UIShopRewardGold: 'UIController_UIShopRewardGold', //金币获取
    UIController_UIGameFailTip: 'UIController_UIGameFailTip', //游戏失败提示
    UIController_UIGameAmazingTip: 'UIController_UIGameAmazingTip', //惊喜获得
    UIController_UIGiftPower: 'UIController_UIGiftPower', //礼物体力
    UIController_UITipPower: 'UIController_UITipPower', //体力增加弹窗
    UIController_UILianshengRule: 'UIController_UILianshengRule', //连胜规则
    UIController_UIGodRule: 'UIController_UIGodRule',
    UIController_UIGodMain: 'UIController_UIGodMain',
    UIController_UINotice: 'UIController_UINotice',
    UIController_UIKeyExit: 'UIController_UIKeyExit',
    UIController_UIRewardCommon: 'UIController_UIRewardCommon',
    UIController_UICakeReward: 'UIController_UICakeReward',
    UIController_UINetMaskShow: 'UIController_UINetMaskShow', //costdiamond 请求遮罩显示
    UIController_UINetMaskHide: 'UIController_UINetMaskHide', //costdiamond 请求遮罩隐藏
    UIController_UISwitch: 'UIController_UISwitch', //模式切换弹窗
    UIController_UIStageSkill: 'UIController_UIStageSkill', //休闲模式道具弹窗
    UIController_UIStageBack: 'UIController_UIStageBack', //休闲模式退出确认
    UIController_UIBattleRule: 'UIController_UIBattleRule',
    UIController_UIStageRule: 'UIController_UIStageRule',
};

export const NetRequestCode = {
    Login: 'koigame/colorblockjam/login',
    Play: 'koigame/colorblockjam/stage/play',
    stageEliminate: 'koigame/colorblockjam/stage/eliminate',
    PlayTest: 'koigame/colorblockjam/stage/playtest',
    Win: 'koigame/colorblockjam/stage/result',
    MapPlay: 'koigame/colorblockjam/stage/friendplay',
    MapPlayReward: 'koigame/colorblockjam/stage/friendreward',
    MapPlayResult: 'koigame/colorblockjam/stage/friendresult',
    Report: 'koigame/colorblockjam/role/report',
    ErrorLog: 'koigame/colorblockjam/role/errorlog',
    Rank: 'koigame/colorblockjam/role/rank',
    RankStage: 'koigame/colorblockjam/stage/rank',
    Share: 'koigame/colorblockjam/role/share',
    ItemBuy: 'koigame/colorblockjam/stage/buy',
    ItemUse: 'koigame/colorblockjam/stage/use',

    Stage: 'koigame/colorblockjam/stage',
    Guild: 'koigame/colorblockjam/role/guild',

    //获取体力接口
    SetPower: 'koigame/colorblockjam/role/heartbeat',
    AddPower: 'koigame/colorblockjam/role/ad',
    adCooldown: 'koigame/colorblockjam/role/adcooldown',

    //商城接口
    stageUse: 'koigame/colorblockjam/stage/use',
    shopBuy: 'koigame/colorblockjam/shop/buy',
    costdiamond: 'koigame/colorblockjam/shop/costdiamond',
    //商城接口
    shopShow: 'koigame/colorblockjam/shop/show',
    ordertoken: 'koigame/colorblockjam/role/ordertoken',

    //宝箱领取
    BoxGet: 'koigame/colorblockjam/role/box',
    //连胜挑战报名
    dailyplay: 'koigame/colorblockjam/stage/dailyplay ',
    //连胜挑战查询
    dailyshow: 'koigame/colorblockjam/stage/dailyshow',
    //连胜挑战结算
    dailyresult: 'koigame/colorblockjam/stage/dailyresult',

    //扣体力
    stageOp: 'koigame/colorblockjam/stage/op',
    roleInfo: 'koigame/colorblockjam/role/info', //角色信息

    Vip: 'koigame/colorblockjam/role/vip',
    Onoff: 'koigame/colorblockjam/stage/onoff',
    DailyAD: 'koigame/colorblockjam/stage/dailyad',

    RewardCommon: 'koigame/colorblockjam/role/bufa',
    stageKongtou: 'koigame/colorblockjam/stage/use2',

    //休闲模式看广告领取补给
    stageAd: 'koigame/colorblockjam/role/casual/ad',
    //休闲模式打开宝箱
    stageBox: 'koigame/colorblockjam/role/casual/box',
    //休闲模式排行榜
    stageRank: 'koigame/colorblockjam/role/casual/rank',
    //休闲模式分享奖励
    stageShare: 'koigame/colorblockjam/role/casual/share',
    //休闲模式关卡展示
    stageMap: 'koigame/colorblockjam/stage/casual',
    //休闲模式开始操作
    casualOp: 'koigame/colorblockjam/stage/casual/op',
    //进入休闲模式关卡
    stagePlay: 'koigame/colorblockjam/stage/casual/play',
    stagePlayTest: 'koigame/colorblockjam/stage/casual/playtest',
    //休闲模式关卡结算
    stageResult: 'koigame/colorblockjam/stage/casual/result',
    //休闲模式蛋糕恢复
    stageRestore: 'koigame/colorblockjam/stage/casual/restore',
    //切换挑战模式和休闲模式
    stageMode: 'koigame/colorblockjam/role/mode',
    //删除当前账号
    deleteRole: 'koigame/colorblockjam/role/delete',
    //切换当前角色
    changeRole: 'koigame/colorblockjam/role/change',
};

export const Items = {
    Freeze: 10001, //冻结
    Rocket: 10002, //火箭
    Hammer: 10003, //锤子
    Vacuum: 10004, //吸尘器
    Clock: 10005, //局外时钟
    OutRocket: 10006, //局外火箭
    Coin: 10007, //金币
    Power: 10008, //体力
    Gem: 10009, //钻石
    PowerM: 10010, //无限体力（分钟）
    PowerH: 10011, //无限体力（小时）
    Cake: 10012, //蛋糕
    CakeM: 10013, //无限体力（分钟）
    CakeH: 10014, //无限体力（小时）
};

export const UIStateID = {
    Main: 'Main',
};

export const GameMagic = {
    Rocket: 1, //火箭
    Time: 2, //冻结时间
    Clean: 3, //锤子
    Color: 4, //吸尘器
    StageRocket: 5, //火箭
    StageClean: 6, //锤子
    StageColor: 7, //吸尘器
};

export const StageSkillShopID: Record<number, number> = {
    [GameMagic.StageRocket]: 10032,
    [GameMagic.StageClean]: 10005020,
    [GameMagic.StageColor]: 10005019,
};

export const StageSkillItemID: Record<number, number> = {
    [GameMagic.Rocket]: 10015,
    [GameMagic.Clean]: 10017,
    [GameMagic.Color]: 10016,
};

export const ShareType = {
    None: 0,
    First: 1, //主页分享
    Rank: 2, //排名分享
    Win: 3, //过关分享
    Fail: 4, //过关失败分享
    Share: 5, //残局分享
    Union: 6, //群排行
};

export const MusicID = {
    main: 'Music/main1',
    main2: 'Music/main2',
};
export const ColorName = {
    'color1': new cc.Color(0xd3, 0x21, 0x13, 255), //#d32113
    'color2': new cc.Color(0xff, 0x91, 0x00, 255), //#ff9100
    'color3': new cc.Color(0xff, 0xcc, 0x00, 255), //#ffcc00
    'color4': new cc.Color(0x19, 0x5c, 0x15, 255), //#195c15
    'color5': new cc.Color(0x68, 0xbf, 0x3c, 255), //#68bf3c
    'color6': new cc.Color(0x6b, 0xea, 0xea, 255), //#6beaea
    'color7': new cc.Color(0x00, 0xbb, 0xff, 255), //#00bbff
    'color8': new cc.Color(0x2d, 0x5b, 0xc5, 255), //#2d5bc5
    'color9': new cc.Color(0x9c, 0x4f, 0xcf, 255), //#9c4fcf
    'color10': new cc.Color(0xf1, 0x76, 0xff, 255), //#f176ff
    'color11': new cc.Color(0x90, 0x90, 0x90, 255), //#909090
};
export const SoundID = {
    point: 'point', //点击音效
    pointBlock: 'pointBlock', //点块音效
    endBlock: 'endBlock', //松开方块
    cleanBlock: 'cleanBlock', //图块消除
    cleanBlock2: 'cleanBlock2', //图块消除
    win: 'win', //8、胜利音效
    fail: 'fail', //8、失败音效
    ice: 'ice', //冰块解锁
    move: 'move', //图块移动音效
    main2: 'main2', //主界面音效
    getGoldBag: 'getGoldBag', //成功获取金币&道具
    buyGoldBag: 'buyGoldBag', //成功使用金币购买道具
    chuizi: 'chuizi', //锤子
    chuizi2: 'chuizi2', //锤子2
    iceClock: 'iceClock', //冻结时间
    rocketBomb: 'rocketBomb', //火箭爆炸
    muBox: 'muBox', //纸箱子炸开
    jiandao: 'jiandao', //绳子解开
    unLock: 'unLock', //锁块解开
    key: 'key', //钥匙转
    xichengqi: 'xichengqi', //吸尘器
    jump: 'jump', //下落音效,
    jump2: 'jump2', //下落音效2,
    clean: 'clean', //特殊机制块消失(2)
    time10s: 'time10s', //10秒倒计时
    cover: 'cover', //复活音效
    bomb: 'bomb', //炸弹爆炸
    god: 'god', //彩虹块
    godAdd: 'godAdd', //彩虹块2
    repeatAd: 'repeatAd', //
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
};

export const DiamondSkipAD = 10;
export const MaxPowerValue = 5;
export const BloackScale = 0.925;
export const D2Path = 'CBJ/';
export const D3Path = 'CBJ3D/';

export const NetType = {
    Test: 1,
    official: 0,
};

export const PayIDs = {
    Bag: 10004001, //常规复活和道具购买30
    RocketBag: 10004001, //道具购买30
    TimeBag: 10004002, //道具购买30
    CleanBag: 10004003, //道具购买30
    ColorBag: 10004003, //道具购买30
    Card1: 10001002, //初级月卡300
    Card2: 10001003, //中级月卡600
    Card3: 10001004, //高级月卡900
    Card4: 10001005, //初级月卡升级中级300
    Card5: 10001006, //中级月卡升级高级300
    Card6: 10001007, //初级月卡升级高级600
};

export const SeverIPs = {
    Local: 'disabled-local',
    Test: 'https://hlddzcptest.huanle.qq.com',
    official: 'disabled-production',
};

export const ArtPath = {
    FX_duosejiehuan_heng1: 'Art/prefab/FX_duosejiehuan_heng1',
    FX_duosejiehuan_heng2: 'Art/prefab/FX_duosejiehuan_heng2',
    FX_duosejiehuan_heng3: 'Art/prefab/FX_duosejiehuan_heng3',
    FX_duosejiehuan_shu1: 'Art/prefab/FX_duosejiehuan_shu1',
    FX_duosejiehuan_shu2: 'Art/prefab/FX_duosejiehuan_shu2',
    FX_duosejiehuan_shu3: 'Art/prefab/FX_duosejiehuan_shu3',
    FX_chukousaoguangshu1: 'Art/prefab/FX_chukousaoguangshu1',
    FX_chukousaoguangshu2: 'Art/prefab/FX_chukousaoguangshu2',
    FX_chukousaoguangshu3: 'Art/prefab/FX_chukousaoguangshu3',
    FX_chukousaoguang1: 'Art/prefab/FX_chukousaoguang1',
    FX_chukousaoguang2: 'Art/prefab/FX_chukousaoguang2',
    FX_chukousaoguang3: 'Art/prefab/FX_chukousaoguang3',
    FX_luosi: 'Art/prefab/FX_luosi',
    FX_chongwan: 'Art/prefab/FX_chongwan',
    FX_ui_jiashi_20: 'Art/prefab/FX_ui_jiashi_20',
    FX_ui_jiashi_5: 'Art/prefab/FX_ui_jiashi_5',
    FX_ui_jiashi_10: 'Art/prefab/FX_ui_jiashi_10',
    FX_ui_jiashi_15: 'Art/prefab/FX_ui_jiashi_15',
    FX_feijinbi: 'Art/prefab/FX_feijinbi',
    FX_guanka: 'Art/prefab/FX_guanka',
    FX_guankakaishi: 'Art/prefab/FX_guankakaishi',
    FX_ui_jiesuo: 'Art/prefab/FX_ui_jiesuo',
    nongmin: 'Art/prefab/nongmin',
    nongmincahan: 'Art/prefab/nongmincahan',
    nongminloding: 'Art/prefab/nongminloding',
    nongmintiao: 'Art/prefab/nongmintiao',
    FX_fensui_1: 'Art/prefab/FX_fensui_1',
    FX_fensuicai_1: 'Art/prefab/FX_fensui_cai1',
    FX_fensui_2: 'Art/prefab/FX_fensui_2',
    FX_fensuicai_2: 'Art/prefab/FX_fensui_cai2',
    FX_fensui_3: 'Art/prefab/FX_fensui_3',
    FX_fensuicai_3: 'Art/prefab/FX_fensui_cai3',
    FX_zhabingkuai: 'Art/prefab/FX_zhabingkuai',
    FX_wenhaokuai: 'Art/prefab/FX_wenhaokuai',
    FX_daoju_chuizi: 'Art/prefab/FX_daoju_chuizi',
    FX_daoju_chuizi2: 'Art/prefab/FX_daoju_chuizi2',
    FX_ui_jiashibao: 'Art/prefab/FX_ui_jiashibao',
    FX_ui_jiashilizi: 'Art/prefab/FX_ui_jiashilizi',
    FX_ui_caidai: 'Art/prefab/FX_ui_caidai',
    FX_ui_shouzhi: 'Art/prefab/FX_ui_shouzhi',
    FX_ui_shuziguang: 'Art/prefab/FX_ui_shuziguang',
    FX_zhamuxiang: 'Art/prefab/FX_zhamuxiang',
    FX_zhabread: 'Art/prefab/FX_zhaqiakeli',
    FX_zhasuolian: 'Art/prefab/FX_zhasuolian',
    FX_zhaji1_heng: 'Art/prefab/FX_zhaji1_heng',
    FX_zhaji1_shu: 'Art/prefab/FX_zhaji1_shu',
    FX_zhaji2_heng: 'Art/prefab/FX_zhaji2_heng',
    FX_zhaji2_shu: 'Art/prefab/FX_zhaji2_shu',
    FX_zhaji3_heng: 'Art/prefab/FX_zhaji3_heng',
    FX_zhaji3_shu: 'Art/prefab/FX_zhaji3_shu',
    FX_ui_baozha: 'Art/prefab/FX_ui_baozha',
    FX_baozhayin: 'Art/prefab/FX_baozhayin',
    FX_ui_yaoshi: 'Art/prefab/FX_ui_yaoshi',
    FX_xuehua: 'Art/prefab/FX_xuehua',
    FX_ui_baoxiang: 'Art/prefab/FX_ui_baoxiang',
    FX_ui_qizhi: 'Art/prefab/FX_ui_qizhi',
    FX_ui_yq: 'Art/prefab/FX_ui_yq',
    FX_daoju_xichenqi: 'Art/prefab/FX_daoju_xichenqi',
    FX_daoju_xichenqi2: 'Art/prefab/FX_daoju_xichenqi2',
    FX_huojian: 'Art/prefab/FX_huojian',
    FX_huojian2: 'Art/prefab/FX_huojian2',
    FX_huojian3: 'Art/prefab/FX_huojian3',
    FX_luobodao: 'Art/prefab/FX_luobodao',
    FX_loding: 'Art/prefab/FX_loding',
    FX_tongyong_gang: 'Art/prefab/FX_tongyong_gang',
    FX_tongyong_xingxing: 'Art/prefab/FX_tongyong_xingxing',
    FX_kongtou_1: 'Art/prefab/FX_kongtou_1',
    FX_kongtou_2: 'Art/prefab/FX_kongtou_2',
    FX_kongtou_3: 'Art/prefab/FX_kongtou_3',
    FX_kongtouTip: 'Art/prefab/FX_kongtouTip',
    FX_naozhong: 'Art/prefab/FX_naozhong',
    FX_nianhekuai: 'Art/prefab/FX_nianhekuai',
    FX_lodjimu: 'Art/prefab/FX_lodjimu',
    FX_tuoweicaiyan: 'Art/prefab/FX_tuoweicaiyan',
    FX_baocaiyan: 'Art/prefab/FX_baocaiyan',
    FX_baociayanda: 'Art/prefab/FX_baociayanda',
    FX_caiping: 'Art/prefab/FX_caiping',
    FX_caikuai: 'Art/prefab/FX_caikuai',
    FX_god: 'Art/prefab/FX_god',
    FX_xuanzhong: 'Art/prefab/FX_xuanzhong',
    FX_kebianchukou_heng1: 'Art/prefab/FX_kebianchukou_heng1',
    FX_kebianchukou_heng1x: 'Art/prefab/FX_kebianchukou_heng1x',
    FX_kebianchukou_heng2: 'Art/prefab/FX_kebianchukou_heng2',
    FX_kebianchukou_heng2x: 'Art/prefab/FX_kebianchukou_heng2x',
    FX_kebianchukou_shu1: 'Art/prefab/FX_kebianchukou_shu1',
    FX_kebianchukou_shu1x: 'Art/prefab/FX_kebianchukou_shu1x',
    FX_kebianchukou_shu2: 'Art/prefab/FX_kebianchukou_shu2',
    FX_kebianchukou_shu2x: 'Art/prefab/FX_kebianchukou_shu2x',
    FX_biansejimu: 'Art/prefab/FX_biansejimu',
    barrier1: { path: 'Art/prefab/langan/FX_langanL1', open: 'LRsuo1', close: 'LRshen1', diffX: -118 + 30, diffY: 0 },
    barrier2: { path: 'Art/prefab/langan/FX_langanR1', open: 'LRsuo1', close: 'LRshen1', diffX: 118 - 30, diffY: 0 },
    barrier3: { path: 'Art/prefab/langan/FX_langanD1', open: 'Dsuo1', close: 'Dshen1', diffX: 0, diffY: -118 + 40 },
    barrier4: { path: 'Art/prefab/langan/FX_langanUP1', open: 'UPsuo1', close: 'UPshen1', diffX: 0, diffY: 118 - 30 },

    barrier5: { path: 'Art/prefab/langan/FX_langanL2', open: 'LRsuo2', close: 'LRshen2', diffX: -118 - 40, diffY: 20 },
    barrier6: { path: 'Art/prefab/langan/FX_langanR2', open: 'LRsuo2', close: 'LRshen2', diffX: 118 + 30, diffY: 0 },
    barrier7: { path: 'Art/prefab/langan/FX_langanD2', open: 'Dsuo2', close: 'Dshen2', diffX: 0, diffY: -118 - 10 },
    barrier8: { path: 'Art/prefab/langan/FX_langanUP2', open: 'UPsuo2', close: 'UPshen2', diffX: 0, diffY: 118 + 30 },

    barrier9: { path: 'Art/prefab/langan/FX_langanL3', open: 'LRsuo', close: 'LRshen', diffX: -30, diffY: 0 },
    barrier10: { path: 'Art/prefab/langan/FX_langanR3', open: 'LRsuo', close: 'LRshen', diffX: 118 * 2 - 30, diffY: 0 },
    barrier11: { path: 'Art/prefab/langan/FX_langanD', open: 'Dsuo', close: 'Dshen', diffX: 0, diffY: -118 - 60 },
    barrier12: { path: 'Art/prefab/langan/FX_langanUP', open: 'UPsuo', close: 'UPshen', diffX: 0, diffY: 118 + 80 },
};

export const BarrierOff = {
    barrier1: { diffX: 0, diffY: 0 },
    barrier2: { diffX: 0, diffY: 30 },
    barrier3: { diffX: 0, diffY: 0 },
    barrier4: { diffX: 0, diffY: 0 },

    barrier5: { diffX: 0, diffY: 0 },
    barrier6: { diffX: 0, diffY: 0 },
    barrier7: { diffX: 0, diffY: 0 },
    barrier8: { diffX: 0, diffY: 0 },

    barrier9: { diffX: 0, diffY: 0 },
    barrier10: { diffX: 0, diffY: 0 },
    barrier11: { diffX: 0, diffY: 0 },
    barrier12: { diffX: 0, diffY: 20 },
};

export const ModelLevel = {
    SkillTime: 8,
    SkillRocket: 10,
    SkillClean: 12,
    SKillColor: 16,
    OutTime: 18,
    OutRocket: 22,
    Rank: 51,
    Actity: 66,
    OutBag: 24,
    God: 49,
};

export const ModeSwitchRuleStage = 50;
export const ModeSwitchRuleShownKey = 'colorblockjam_ModeSwitchRuleShownKey121121';
export const CasualFreePowerTipEnteredKey = 'colorblockjam_casual_free_power_tip_entered';

export const FailType = {
    TimeUp: 1,
    BombUp: 2,
    DoorStuck: 3,
    DoorColors: 7,
    DoorBianck: 8,
    StepCount: 9,
    LightClose: 20,
    SwapColor: 21,
    ShiftColor: 22,
    TFColor: 23,
    DoorBarrier: 24,
    DoorJump: 25,
    GridDoor: 26,
    NarrowDoor: 27, // 变窄出口
};
// 引导类型
export const GuideType = {
    BagCool: 2,
    BagRocket: 3,
    BagClean: 4,
    BagColor: 5,
    FirstPower: 6,
    FirstDayPower: 7,
    Rank: 8,
    OutRocket: 9,
    OutTime: 10,
    OldPlayerModeSwitch: 11,
};

/*
拖动块到关闭的闸机出口时	      闸机出口关闭中，需要消除1个方块才能打开！
拖动块到冰冻出口时	               需要移除指定数量的方块来打破冰冻出口
拖动块到关闭的顺逆出口时	       出口会按箭头指向顺序关闭，请注意时机
拖动双层方块到出口未消除	       双层方块需消除2次，优先消除外层块！
拖动星星方块到非星星出口            星星方块只能从星星出口移除！

3次点击钥匙块	                       请先移除绑有钥匙的方块，获得钥匙解开锁链
3次点击缠线块	                       移除有美工刀的方块，可割开同色缠线
3次点击冰冻块	                       移除指定数量的方块来打破冰冻方块！
3次点击纸箱块	                       移除指定数量的方块来打开纸箱方块！
3次点击无色块	                       可移动但不可被移除，使用道具可以消除它！
3次点击带钉无色块	                       不可被移动，使用道具可以消除它
*/

export const BlockWarnTip = {
    gateClose: '闸机出口关闭中，需要消除1个方块才能打开！',
    iceClose: '需要移除指定数量的方块来打破冰冻出口',
    dirClose: '出口会按箭头指向顺序关闭，请注意时机',
    doubleClose: '双层方块需消除2次，优先消除外层块！',
    starClose: '星星方块只能从星星出口移除！',

    keyClose: '请先移除有钥匙的方块，获得钥匙解开锁链',
    scissorsClose: '移除有美工刀的方块，可割开同色缠线',
    iceBlock: '移除指定数量的方块来打破冰冻方块！',
    boxBlock: '移除指定数量的方块来打开纸箱方块！',
    breadBlock: '移除指定数量的方块来打开面包方块！',
    noColorBlock: '可移动但不可被移除，使用道具可以消除它！',
    noColorBlock2: '不可被移动，使用道具可以消除它',
};

export const GamePlayType = {
    PlayFence: 1, //闸机,sort-7,61
    PlayICEDoor: 2, //冰块出口,sort-11,170
    PlayDirDoor: 3, //顺逆出口,sort-12,220
    PlayLock: 4, //锁链块,sort-5,44
    PlayBomb: 5, //炸弹块,sort-8,70
    PlayTangle: 6, //缠线块,sort-9,85
    PlayDirBlock: 7, //方向块,sort-1,7
    PlayColor2: 8, //双层块,sort-2,15
    PlayIce: 9, //冰块,sort-3,25
    PlayStar: 10, //星星块,sort-4,35
    PlayMerge: 11, //粘合块,sort-6,52
    PlayWood: 12, //纸箱,sort-13,270
    PlayColor11: 13, //无色块,sort-14,272
    PlayPin: 14, //带钉无色块,sort-15,323
    PlayPass: 15, //颜色通道,sort-10,120
    PlayDoorColors: 16, //多色出口,sort-16,710
    PlayDoorLock: 17, //锁出口,sort-17,892
    PlayBlackLevel: 18, //问号图块，冰块的升级版本，可以移动，不可消除
    PlayBianck: 19, //状态出口
    PlayBlackUnion: 20, //联合图块
    PlayStepCount: 21, //炸药步数
    PlayLightState: 22, //开闭灯
    PlayBread: 23, //面包块
    PlaySwapColor: 24, //颜色交替出口
    PlayClockTime: 25, //加时
    PlayShiftColor: 26, //可变双色块
    PlayTFColor: 27, //位置转换块
    PlayBarrier: 28, //挡板
    PlayGridDoor: 30, //旋转出口
    PlayNarrowDoor: 32, // 变窄出口
};

export const GAMEPLAY_SORT_WEIGHT: Record<number, number> = {
    [GamePlayType.PlayDirBlock]: 1, // sort-1
    [GamePlayType.PlayColor2]: 2, // sort-2
    [GamePlayType.PlayIce]: 3, // sort-3
    [GamePlayType.PlayStar]: 4, // sort-4
    [GamePlayType.PlayLock]: 5, // sort-5
    [GamePlayType.PlayMerge]: 6, // sort-6
    [GamePlayType.PlayFence]: 7, // sort-7
    [GamePlayType.PlayBomb]: 8, // sort-8
    [GamePlayType.PlayTangle]: 9, // sort-9
    [GamePlayType.PlayPass]: 10, // sort-10
    [GamePlayType.PlayICEDoor]: 11, // sort-11
    [GamePlayType.PlayDirDoor]: 12, // sort-12
    [GamePlayType.PlayWood]: 13, // sort-13
    [GamePlayType.PlayColor11]: 14, // sort-14
    [GamePlayType.PlayPin]: 15, // sort-15
    [GamePlayType.PlayDoorColors]: 16, // sort-16
    [GamePlayType.PlayDoorLock]: 17, // sort-17
    [GamePlayType.PlayBlackLevel]: 18, // sort-18
    [GamePlayType.PlayBianck]: 19, // sort-19
    [GamePlayType.PlayBlackUnion]: 20, // sort-20
    [GamePlayType.PlayStepCount]: 21, // sort-21
    [GamePlayType.PlayLightState]: 22, // sort-22
    [GamePlayType.PlayBread]: 23, // sort-23
    [GamePlayType.PlaySwapColor]: 24, // sort-24
    [GamePlayType.PlayClockTime]: 25, // sort-25
    [GamePlayType.PlayShiftColor]: 26, // sort-26
    [GamePlayType.PlayTFColor]: 27, // sort-27
    [GamePlayType.PlayBarrier]: 28, // sort-28
    [GamePlayType.PlayGridDoor]: 29, // sort-29
    [GamePlayType.PlayNarrowDoor]: 30,
};

export const RestartDiamondID = [0, 10005011, 10005012, 10005013];
export const PowerDiamondID = [10005018, 10005014, 10005015, 10005016];
export const PowerDiamondIDNum = {
    10005018: 20,
    10005014: 128,
    10005015: 266,
    10005016: 499,
    10005011: 10,
    10005012: 20,
    10005013: 30,
    10005017: 128,
    10005019: 30,
    10005020: 20,
    10005027: 40,
    10005031: 10,
    10005001: 30,
    10005002: 60,
    10005003: 180,
    10005004: 300,
    10005005: 680,
    10005006: 1680,
    10005007: 3280,
    10005008: 6480,
    10005009: 10,
};

export const ClientTypes = {
    App: 1,
    WX: 0,
};

export const AccountType = {
    QQ: 0,
    WeChat: 1,
};

export const BlockPropertyName = {
    Rect: 'rect', //瞄准点、钉子点
    Tangle: 'tangle', //绳子
    Bomb: 'bomb', //炸弹
    Key: 'key', //钥匙
    Scissors: 'scissors', //
    Lock: 'lock', //锁
    Box: 'box', //双色块点
    DirDoor: 'dirDoor', //开闭出口
    Ice: 'ice', //冰块
    Black: 'black', //问号
    Star: 'star', //星星
    Indoor: 'indoor', //消除时出口
    DirRoot: 'dirRoot', //方向点
    Point: 'point', //选中点
    Select: 'select', //选择白边
    Select11: 'select11', //无色块白边
    Fence: 'fence', //旋转出口
    Yingzi: 'yingzi', //影子
    DoorSwap: 'swap', //出口交换颜色
};

export const ModelName = {
    BoxData: 'BoxData',
    GameData: 'GameData',
    CasualData: 'CasualData',
    SetData: 'SetData',
    ChallengeData: 'ChallengeData',
    ShopData: 'ShopData',
};

export const ModelEvent = {
    BoxNetSuccess: 'BoxNetSuccess',
    BoxNetFail: 'BoxNetFail',
    StageModeSuccess: 'StageModeSuccess',
    ChallengeAdFail: 'ChallengeAdFail',
    ChallengeAdSuccess: 'ChallengeAdSuccess',
    CasualShareFail: 'CasualShareFail',
    CasualShareSuccess: 'CasualShareSuccess',
    CasualResultFail: 'CasualResultFail',
    CasualResultSuccess: 'CasualResultSuccess',
    CasualPlayFail: 'CasualPlayFail',
    CasualPlaySuccess: 'CasualPlaySuccess',
    CasualAdFail: 'CasualAdFail',
    CasualAdSuccess: 'CasualAdSuccess',
    ShopNetSuccess: 'ShopNetSuccess', //商城数据获取成功
    ShopNetFail: 'ShopNetFail', //商城数据获取失败
    ShopBuySuccess: 'ShopBuySuccess', //商城购买成功
    ShopBuyFail: 'ShopBuyFail', //商城购买失败
    ShopPayCancel: 'ShopPayCancel', //钻石支付取消/失败
};
export const GKIDs = [11, 69, 58, 59, 28, 78, 81];
export const WALLs = [16, 20, 23, 37, 71, 91, 110, 152];

export const GameType = {
    Battle: 0, //挑战模式
    Stage: 1, //休闲模式
};

export const GridOffset = {
    'door1': { x: 0, y: -25 },
    'door2': { x: 0, y: -25 },
    'door3': { x: 0, y: -25 },
    'door4': { x: 30, y: 10 },
    'door5': { x: 30, y: 10 },
    'door6': { x: 30, y: 5 },
    'door7': { x: 0, y: 30 },
    'door8': { x: 0, y: 30 },
    'door9': { x: 0, y: 30 },
    'door10': { x: -25, y: 10 },
    'door11': { x: -25, y: 10 },
    'door12': { x: -25, y: 5 },
};

export const LLKVersion = '12.29 11:30';
