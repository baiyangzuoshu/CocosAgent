export const NetRequestCode = {
    Login: 'koigame/merge/login',
    Stage: 'koigame/merge/stage',
    Report: 'koigame/merge/role/report',
    CityResidentTap: 'koigame/merge/role/cityresidenttap',
    DayRefresh: 'koigame/merge/role/dayrefresh',
    RoleInfo: 'koigame/merge/role/info',
    ClientReport: 'koigame/merge/clientreport',
    Guide: 'koigame/merge/role/guide',
    GuideTrigger: 'koigame/merge/role/guidetrigger',
    StaminaRestoredSubscribe: 'koigame/merge/role/subscribemsg',
    FirstSubscribe: 'koigame/merge/role/firstsubscribe',
    Bufa: 'koigame/merge/role/bufa',
    //商城接口
    stageUse: 'koigame/merge/shop/use',
    ShopBuy: 'koigame/merge/shop/buy',
    ShopBuyToBoard: 'koigame/merge/shop/buytoboard',
    ShopInfo: 'koigame/merge/shop/show',
    Giftinfo: 'koigame/merge/shop/giftinfo',
    GiftRealInfo: 'koigame/merge/shop/giftrealinfo',
    GiftRealTrigger: 'koigame/merge/shop/giftrealtrigger',
    GiftRealBuy: 'koigame/merge/shop/giftrealbuy',
    GiftInfiniteInfo: 'koigame/merge/shop/giftinfiniteinfo',
    GiftInfiniteClaim: 'koigame/merge/shop/giftinfiniteclaim',
    Ordertoken: 'koigame/merge/shop/ordertoken',
    DiamondBuy: 'koigame/merge/shop/diamondBuy',
    //任务
    MainTaskInfo: 'koigame/merge/task/line',
    MainTaskReward: 'koigame/merge/task/linereward',
    //二合
    use: 'koigame/merge/stage/use', //道具使用 默认情况下是点击后
    move: 'koigame/merge/stage/move', //道具移动
    sell: 'koigame/merge/stage/sell', //出售
    build: 'koigame/merge/stage/build', //生成
    merge: 'koigame/merge/stage/merge', //合成
    recall: 'koigame/merge/stage/recall', //撤回

    fogboardinfo: 'koigame/merge/activity/fogboardinfo', //迷雾期盼信息
    fogboardbuild: 'koigame/merge/activity/fogboardbuild', //雾棋盘生成
    fogboardmove: 'koigame/merge/activity/fogboardmove', //迷雾棋盘道具移动
    fogboardautomerge: 'koigame/merge/activity/fogboardautomerge', // 迷雾一键合成
    fogboardmerge: 'koigame/merge/activity/fogboardmerge', //迷雾棋盘合成
    fogboarddig: 'koigame/merge/activity/fogboarddig', //挖沙子
    fogboardconsume: 'koigame/merge/activity/fogboardconsume', //迷雾棋盘出售
    fogboardput: 'koigame/merge/activity/fogboardput', //迷雾棋盘仓库放入棋盘
    fogboardreward: 'koigame/merge/activity/fogboardreward', //迷雾棋盘积分领奖
    fogboardshadecheck: 'koigame/merge/activity/fogboardshadecheck', //迷雾棋盘下降
    foghandbookInfo: 'koigame/merge/activity/foghandbookinfo', //迷雾棋盘图鉴信息
    foghandbookPoint: 'koigame/merge/activity/foghandbooknew',
    foghandbookReward: 'koigame/merge/activity/foghandbookreward',
    fogboardTaskinfo: 'koigame/merge/activity/fogboardtaskinfo',
    fogboardTaskreward: 'koigame/merge/activity/fogboardtaskreward',
    fogboardSeasonsettlement: 'koigame/merge/activity/fogboardseasonsettlement',

    Seasonpassinfo: 'koigame/merge/activity/seasonpassinfo',
    StepPeakInfo: 'koigame/merge/activity/steppeakinfo',
    StepPeakDraw: 'koigame/merge/activity/steppeakdraw',
    MistPackInfo: 'koigame/merge/activity/actgiftinfo',
    MistPackBuy: 'koigame/merge/activity/actgiftbuy',
    Seasonpassreward: 'koigame/merge/activity/seasonpassreward',
    Seasonpasssettlement: 'koigame/merge/activity/seasonpasssettlement',
    Seasonpasstaskreward: 'koigame/merge/activity/seasonpasstaskreward',

    gowarehouse: 'koigame/merge/role/putin', //放入仓库
    warehouse: 'koigame/merge/role/store', //仓库数据
    factoryCollect: 'FactoryCollect',
    factoryMerge: 'FactoryMerge',
    leavewarehouse: 'koigame/merge/role/pullout', //取出仓库
    expandwarehouse: 'koigame/merge/role/expand', //扩展仓库

    giftstackanimation: 'koigame/merge/activity/giftstackanimation', //礼物订单动画档位读取/保存
    orderShow: 'koigame/merge/task/menu', //订单显示
    menureward: 'koigame/merge/task/menureward', //订单显示
    times: 'koigame/merge/role/times', //修改倍速
    tear: 'koigame/merge/stage/tear', //撕碎订单
    buy: 'koigame/merge/stage/buy', //购买道具
    enterGame: 'koigame/merge/stage/enter', //进入游戏棋盘数据
    enterInfo: 'koigame/merge/stage/enterinfo', //进入游戏其他数据
    acquire: 'koigame/merge/stage/acquire', //获取道具
    buildauto: 'koigame/merge/stage/buildauto', //自动生成器接口
    heartbeat: 'koigame/merge/role/heartbeat', //体力接口
    buildCd: 'koigame/merge/stage/buildcd', //加速cd
    buildOpen: 'koigame/merge/stage/buildopen', //打开宝箱
    clipper: 'koigame/merge/stage/clipper', //剪刀接口
    gem: 'koigame/merge/stage/gem', //万能宝石
    boxinfo: 'koigame/merge/stage/boxinfo', //类型7宝箱打开
    basebox: 'koigame/merge/stage/basebox', //类型6宝箱传服务器
    boxopen: 'koigame/merge/stage/boxopen', //类型7宝箱传服务器
    feedback: 'koigame/merge/onhook/feedback', //笑脸获取
    feedbackreward: 'koigame/merge/onhook/feedbackreward', //笑脸奖励获取
    airdrop: 'koigame/merge/onhook/airdrop', //air奖励获取
    done: 'koigame/merge/role/done', //辅助引导
    sand: 'koigame/merge/stage/sand', //沙漏cd
    heatfire: 'koigame/merge/onhook/heatfire', //火焰狂热
    heatfireconfirm: 'koigame/merge/onhook/heatfireconfirm', //火焰狂热首次弹窗确认
    task: 'koigame/merge/task/info', //每日任务
    taskReward: 'koigame/merge/task/reward', //每日任务领取
    dayseasonreward: 'koigame/merge/task/dayseasonreward', //未领取道具领取

    //建筑
    buildInfo: 'koigame/merge/development/get',
    buyarea: 'koigame/merge/development/buyarea',
    buyBuilding: 'koigame/merge/development/buybuilding',
    deleteBuilding: 'koigame/merge/development/deletebuilding',
    buildUpgrade: 'koigame/merge/development/upgrade',
    CityModel: 'koigame/merge/development/pointmodel', //解锁城市
    moveBuilding: 'koigame/merge/development/savebuilding',
    startBuildTask: 'koigame/merge/development/long',
    //
    signInfo: 'koigame/merge/onhook/logincheckininfo',
    signDayReward: 'koigame/merge/onhook/logincheckindaily',
    signTaskReward: 'koigame/merge/onhook/logincheckinreward',
    newRewardInfo: 'koigame/merge/activity/newrewardinfo',
    newReward: 'koigame/merge/activity/newreward',

    ShareInfo: 'koigame/merge/onhook/dailyshareinfo',
    ShareReward: 'koigame/merge/onhook/dailysharedaily',
    ShareTaskReward: 'koigame/merge/onhook/dailysharereward',

    roleLotteryInfo: 'koigame/merge/role/lotteryinfo', //对对碰信息
    roleLottery: 'koigame/merge/role/lottery', //对对碰开始游戏
    roleLotteryDo: 'koigame/merge/role/lotterydo', //对对碰继续游戏
    roleLotteryCost: 'koigame/merge/role/lotterycost', //对对碰消耗

    // 活动
    activityGet: 'koigame/merge/activity/get', //活动数据

    // 金币竞赛
    WinInfo: 'koigame/merge/onhook/wininfo', //金币竞赛真实信息
    WinReward: 'koigame/merge/onhook/winreward', //金币竞赛奖励领取
    WinStart: 'koigame/merge/onhook/winstart', //金币竞赛继续游戏

    // 真人PK
    RealInfo: 'koigame/merge/onhook/realinfo',
    RealReward: 'koigame/merge/onhook/realreward',
    RealStart: 'koigame/merge/onhook/realstart',

    // 卡牌收集
    CardCollectionInfo: 'koigame/merge/onhook/cardcollectioninfo',
    CardCollectionOpen: 'koigame/merge/onhook/cardcollectionopen',
    CardCollectionRead: 'koigame/merge/onhook/cardcollectionread',
    CardCollectionStation: 'koigame/merge/onhook/cardcollectionstation',
    CardCollectionRestart: 'koigame/merge/onhook/cardcollectionrestart',

    // 宝藏漂流
    DriftInfo: 'koigame/merge/activity/driftinfo',
    DriftDisplay: 'koigame/merge/activity/driftdisplay',

    // 烘焙大赛
    bakingInfo: 'koigame/merge/activity/bakinginfo',
    bakingMatch: 'koigame/merge/activity/bakingmatch',
    bakingStart: 'koigame/merge/activity/bakingstart',
    bakingResultConfirm: 'koigame/merge/activity/bakingresultconfirm',
    bakingDisplay: 'koigame/merge/activity/bakingdisplay',

    //gm
    admin_login: 'koigame/merge/admin/login',
    admin_item: 'koigame/merge/admin/item/add',
    admin_fogbagadd: 'koigame/merge/admin/item/fogbagadd',
    admin_level: 'koigame/merge/admin/role/level',
    admin_delete: 'koigame/merge/admin/role/delete',
    admin_order: 'koigame/merge/admin/role/orderchess',

    role_effectmode: 'koigame/merge/role/effectmode',
};

export const NetRequestEvent = {
    enterGameSuccess: 'enterGameSuccess',
    _httpFailed: '_httpFailed',
    enterInfoSuccess: 'enterInfoSuccess',
    enterInfoRequestSuccess: 'enterInfoRequestSuccess',
    airdropSuccess: 'airdropSuccess',
    airdropFailed: 'airdropFailed',
    _onTimesSuccess: '_onTimesSuccess',
    _onRevokeSuccess: '_onRevokeSuccess',
    _onSandSuccess: '_onSandSuccess',
};
