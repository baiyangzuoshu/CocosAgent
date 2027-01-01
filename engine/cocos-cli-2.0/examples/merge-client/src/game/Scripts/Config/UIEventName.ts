export const UIEventName = {
    BakingContest_openRequested: 'BakingContest_openRequested',
    BakingContest_stateChanged: 'BakingContest_stateChanged',
    BakingContest_changeTeammateRequested: 'BakingContest_changeTeammateRequested',
    BakingContest_rewardDetails: 'BakingContest_rewardDetails',
    BakingContest_winSignal: 'BakingContest_winSignal',
    BakingContest_winProgressFinished: 'BakingContest_winProgressFinished',
    BakingContest_rulesClosed: 'BakingContest_rulesClosed',
    BakingContest_rewardPresentationFinished: 'BakingContest_rewardPresentationFinished',
    StepPeak_stateChanged: 'StepPeak_stateChanged',
    StepPeak_confirmDraw: 'StepPeak_confirmDraw',
    MistPack_changed: 'MistPack_changed',
    MistPack_confirm: 'MistPack_confirm',
    MistPack_rewardClosed: 'MistPack_rewardClosed',
    TreasureDrift_stateChanged: 'TreasureDrift_stateChanged',
    TreasureDrift_rewardPresentationFinished: 'TreasureDrift_rewardPresentationFinished',
    TreasureDrift_endPresentationFinished: 'TreasureDrift_endPresentationFinished',
    UIView_Opened: 'UIView_Opened', // 界面挂载或恢复显示后通知
    UIView_Closed: 'UIView_Closed', // 界面实例关闭或临时隐藏后通知
    UIGiftFinish_rewardClosed: 'UIGiftFinish_rewardClosed',
    UIGiftDetail_openFinished: 'UIGiftDetail_openFinished',
    GuideTrigger_Available: 'GuideTrigger_Available', // 线性引导完成或触发引导结束，重新检查业务候选
    GuideTrigger_AreaUnlockNoticeFinished: 'GuideTrigger_AreaUnlockNoticeFinished', // 区域解锁引导45会话结束
    OnKeyCodeBackTransfer: 'OnKeyCodeBackTransfer',
    OnKeyCodeBackPop: 'OnKeyCodeBackPop',
    UIRoot_Log: 'UIRoot_Log',
    UIRoot_smartAntiStutterChanged: 'UIRoot_smartAntiStutterChanged',
    UIRoot_startGame: 'UIRoot_startGame',
    UIRoot_setAnimationInputLock: 'UIRoot_setAnimationInputLock',
    UIOpen_playOpenAnimation: 'UIOpen_playOpenAnimation',
    UIOpen_closed: 'UIOpen_closed', // 普通棋盘就绪并正常关闭转场时携带 OpenID.Game
    UIRoot_End: 'UIRoot_End',
    UIOpen_CommonLoadingChanged: 'UIOpen_CommonLoadingChanged',
    UIRoot_MainEntryProgress: 'UIRoot_MainEntryProgress',
    NetReconnect_StateChanged: 'NetReconnect_StateChanged',
    UICommonLoading_ResourceChanged: 'UICommonLoading_ResourceChanged',
    UICommonRewardFly_itemArrived: 'UICommonRewardFly_itemArrived',
    UICommonRewardFly_resourceFirstArrived: 'UICommonRewardFly_resourceFirstArrived', // 奖励资源首个飞行特效到达
    UICommonRewardFly_resourceFinished: 'UICommonRewardFly_resourceFinished', // 单组奖励资源飞行动画完成或中断
    UIGiftNewPlayer_rewardFlowEnd: 'UIGiftNewPlayer_rewardFlowEnd',
    UIGame_setItems: 'UIGame_setItems', //设置道具 数据
    UIGame_bakingMergeScore: 'UIGame_bakingMergeScore',
    UIGame_driftBoardScore: 'UIGame_driftBoardScore',
    UIGame_driftScoreFlight: 'UIGame_driftScoreFlight',
    Player_TopResourcesPushed: 'Player_TopResourcesPushed', //长连接顶部资源余额已落地
    GeneratorPower_Changed: 'GeneratorPower_Changed', //生成请求体力预扣及校准状态变化
    GeneratorPower_WaitFinished: 'GeneratorPower_WaitFinished', //体力请求等待结束，按实际体力恢复业务流程
    UIGame_setBottomDetail: 'UIGame_setBottomDetail', //设置底部详情
    UIGame_playBtnNodeEffect: 'UIGame_playBtnNodeEffect', //播放底部按钮特效
    UIGame_effectModeChanged: 'UIGame_effectModeChanged', //局内高/中/低特效模式切换
    itemEffect: 'itemEffect', //根据 itemid 从棋盘中心播放道具飞行动画
    UIGame_playNearestMergeHint: 'UIGame_playNearestMergeHint', //播放最近一组可合成棋子提示
    UIGame_revokeSelect: 'UIGame_revokeSelect', //撤销选中
    UIGame_rollbackBoardTransition: 'UIGame_rollbackBoardTransition', //接口失败回滚棋盘过渡
    UIGame_setEntryGuideLoading: 'UIGame_setEntryGuideLoading', //设置进场触发引导等待遮罩

    UIShopUI_buy: 'UIShopUI_buy',
    UIMistTask_confirmVipBuy: 'UIMistTask_confirmVipBuy',
    UIShopUI_buySuccess: 'UIShopUI_buySuccess',
    UIShopUI_goBuy: 'UIShopUI_goBuy',
    UIShop_Loaded: 'UIShop_Loaded',
    UIShopUI_rewardFlyEnd: 'UIShopUI_rewardFlyEnd',
    UITipDetail_buyShopItem: 'UITipDetail_buyShopItem',
    UIGame_shopBuyToBoardSuccess: 'UIGame_shopBuyToBoardSuccess',
    UIGiftPowerPro_claimSuccess: 'UIGiftPowerPro_claimSuccess',
    UIGiftPowerPro_claimFailed: 'UIGiftPowerPro_claimFailed',
    UIGiftPowerPro_buySuccess: 'UIGiftPowerPro_buySuccess',
    UIGiftPowerPro_buyFailed: 'UIGiftPowerPro_buyFailed',
    UIGiftPowerPro_rewardFlyEnd: 'UIGiftPowerPro_rewardFlyEnd',
    UIPowerBuy_Loaded: 'UIPowerBuy_Loaded',
    ordertoken: 'ordertoken',
    refreshUI: 'refreshUI',
    coinChange: 'coinChange',
    adUnavailable: 'adUnavailable', // 宿主可看广告次数归零
    diamondChange: 'diamondChange', //钻石余额变化，不触发奖励飞行动画
    GuideActive: 'GuideActive',
    GuideTrigger_RequestFinished: 'GuideTrigger_RequestFinished', //触发引导完成请求结果
    Guide_RequestFailed: 'Guide_RequestFailed', //新手/触发引导完成请求失败，局内重新同步棋盘和订单
    UIGameGuide_BubbleTargetReady: 'UIGameGuide_BubbleTargetReady', //Trigger 19 气泡合成表现完成
    UIGameGuide_AirDetailTargetReady: 'UIGameGuide_AirDetailTargetReady', //Trigger 16 空投鸟入场动画完成
    UIMain_Loaded: 'UIMain_Loaded',
    UIAreaUnlockDialogue_Completed: 'UIAreaUnlockDialogue_Completed',
    Map_BuildingsLoading: 'Map_BuildingsLoading',
    UIMain_MapLoaded: 'UIMain_MapLoaded',
    RedPointChanged: 'RedPointChanged',
    GuideClose: 'GuideClose',
    refreshCardTime: 'refreshCardTime',

    UIPowerBuyUI_buySuccess: 'UIPowerBuyUI_buySuccess',
    UIPowerBuyUI_goBuy: 'UIPowerBuyUI_goBuy',
    UIGiftPowerUI_get: 'UIGiftPowerUI_get',
    UIGiftPowerUI_refreshList: 'UIGiftPowerUI_refreshList',
    UILogin_againLogin: 'UILogin_againLogin',
    UILogin_requestStarted: 'UILogin_requestStarted',
    UILogin_responseReady: 'UILogin_responseReady',
    UILogin_retrySocketServer: 'UILogin_retrySocketServer',
    UILogin_retryCurrentAccount: 'UILogin_retryCurrentAccount',
    UIRoot_retryLogin: 'UIRoot_retryLogin',
    UIRoot_returnToHost: 'UIRoot_returnToHost',
    NetReconnect_Continue: 'NetReconnect_Continue',
    Net_ServerTimeChanged: 'Net_ServerTimeChanged',
    Net_DailyRefresh: 'Net_DailyRefresh',
    UINetMask_Close: 'UINetMask_Close', // 关闭网络等待遮罩（diamondBuy 接口返回）

    PieceCreate_privateEmit: 'PieceCreate_privateEmit',
    PieceCreate_pieveAdd: 'PieceCreate_pieveAdd',
    PieceCreate_pieveDel: 'PieceCreate_pieveDel',
    UIGame_showMask: 'UIGame_showMask', //显示全屏遮罩，传 false 关闭
    UIGame_playGuideSmileOrderFeed: 'UIGame_playGuideSmileOrderFeed', //居民推荐引导播放笑脸订单动画
    UIGame_setGuideSmileOrderRewardsHidden: 'UIGame_setGuideSmileOrderRewardsHidden', //居民推荐引导暂存或恢复订单笑脸奖励显示
    UIGame_gowarehouse: 'UIGame_gowarehouse', //棋子进入仓库
    UIGame_requestCollectFactoryGenerator: 'UIGame_requestCollectFactoryGenerator', // 点击收取或拖入仓库的工厂材料
    UIGame_factoryOpenChanged: 'UIGame_factoryOpenChanged', // 工厂开放状态变化
    UIGame_factoryInventoryChanged: 'UIGame_factoryInventoryChanged', // 合成时传源材料 ID，其他库存刷新不传
    UIGame_factoryMerged: 'UIGame_factoryMerged',
    UIGame_WarehouseReady: 'UIGame_WarehouseReady', // 仓库入场完成，可以定位工厂页签
    UIGame_WarehousePutSuccess: 'UIGame_WarehousePutSuccess',
    UIGame_WarehouseDataChanged: 'UIGame_WarehouseDataChanged', //仓库快照已更新
    UIGame_leavewarehouse: 'UIGame_leavewarehouse', //棋子离开仓库
    UIGame_setWarehouseButtonState: 'UIGame_setWarehouseButtonState', //设置仓库按钮打开状态

    UIGame_refreshOrder: 'UIGame_refreshOrder', //刷新订单界面
    UIGame_refreshFireReward: 'UIGame_refreshFireReward', //刷新火焰狂热订单奖励图标
    UIGame_flushOrderViewport: 'UIGame_flushOrderViewport',
    UIGame_goOrderReward: 'UIGame_goOrderReward', //订单界面点击奖励
    UIGame_orderRewardSuccess: 'UIGame_orderRewardSuccess', //订单领取成功
    UIGame_orderAvatarExitFinished: 'UIGame_orderAvatarExitFinished', //订单角色下台完成
    UIGame_orderCompletionPresentationFinished: 'UIGame_orderCompletionPresentationFinished', //订单完成表现全部结束
    UIGame_orderRenderFinished: 'UIGame_orderRenderFinished', //订单真实节点刷新完成
    UIGame_orderRewardFailed: 'UIGame_orderRewardFailed', //订单领取失败
    UIGame_timeOutShow: 'UIGame_timeOutShow', //订单界面点击奖励
    UIGame_requestSellBoardItem: 'UIGame_requestSellBoardItem', //卖出回调
    UIGame_requestBuildGenerator: 'UIGame_requestBuildGenerator', //生成器
    UIGame_powerTime: 'UIGame_powerTime', //体力倒计时回调
    UIGame_sellSkinHttp: 'UIGame_sellSkinHttp', //二次确认卖
    UIGame_buildCdSkinHttp: 'UIGame_buildCdSkinHttp', //二次确认cd
    UIGame_tearSkinHttp: 'UIGame_tearSkinHttp', //二次确认搓破
    UIGame_buySkinHttp: 'UIGame_buySkinHttp', //二次确认购买棋子
    UIGame_iceSkinHttp: 'UIGame_iceSkinHttp', //二次确认冰块删除
    UIGame_orderTime: 'UIGame_orderTime', //订单倒计时回调
    UIGame_clipperSkinHttp: 'UIGame_clipperSkinHttp', //剪刀回调
    UIGame_universalSkinHttp: 'UIGame_universalSkinHttp', //万能宝石
    UIGame_boxOpen: 'UIGame_boxOpen', //打开宝箱三选一
    UIGame_boxOpenSkinHttp: 'UIGame_boxOpenSkinHttp', //三选一回调服务器
    UIGame_UIFeedBackReward: 'UIGame_UIFeedBackReward', //好评入朝领取
    UIGame_feedbackRewardClaimStarted: 'UIGame_feedbackRewardClaimStarted', //好评入朝点击领取，立即隐藏订单笑脸奖励
    UIGameGuide_GuideTriggerNext: 'UIGameGuide_GuideTriggerNext', //新手引导触发下一步
    UIGameGuide_Closed: 'UIGameGuide_Closed', //局内引导界面销毁
    UIGameGuide_OpenFailed: 'UIGameGuide_OpenFailed', //局内触发引导资源或初始化失败
    UIGame_setFeedBack: 'UIGame_setFeedBack', //设置好评如潮
    UIGame_setSpeedBack: 'UIGame_setSpeedBack', //设置倍速回调
    UIGame_setSpeedFailed: 'UIGame_setSpeedFailed', //设置倍速失败
    UIGame_setAirTime: 'UIGame_setAirTime', //设置空投时间回调
    UIGame_setAir: 'UIGame_setAir', //设置空投时间回调
    UIGame_NoPower: 'UIGame_NoPower', //体力不足回调
    UIGame_airTime: 'UIGame_airTime', //空投倒计时回调
    UIGame_closeAir: 'UIGame_closeAir', //关闭空投界面
    UIGame_rewardAirDrop: 'UIGame_rewardAirDrop', //触发空投领取接口
    UIGame_setPower: 'UIGame_setPower', //设置体力回调
    UIGame_setCoin: 'UIGame_setCoin', //设置金币回调
    UIGame_fireTime: 'UIGame_fireTime', //火焰狂热倒计时回调
    UIGame_closeFire: 'UIGame_closeFire', //关闭火焰狂热
    UIGame_fireDetailCloseRequested: 'UIGame_fireDetailCloseRequested', //火焰升档详情请求关闭后播放订单奖励刷新动画
    UIGame_fireStageRewardRefreshFinished: 'UIGame_fireStageRewardRefreshFinished', //火焰升档订单奖励刷新动画结束
    UIFireDetail_FirstItemSelected: 'UIFireDetail_FirstItemSelected',
    UIFireDetail_Closed: 'UIFireDetail_Closed',
    UIFireChooseTip_Loaded: 'UIFireChooseTip_Loaded',
    UIFireChooseTip_OpenFailed: 'UIFireChooseTip_OpenFailed',
    UIFireChooseTip_Closed: 'UIFireChooseTip_Closed',
    UIChooseTip_OpenFailed: 'UIChooseTip_OpenFailed',
    UIChooseTip_Closed: 'UIChooseTip_Closed',
    UIGame_orderIconTipOpened: 'UIGame_orderIconTipOpened',
    UIGame_orderIconTipOpenFailed: 'UIGame_orderIconTipOpenFailed',
    UIGame_refreshEnterInfo: 'UIGame_refreshEnterInfo', //刷新局内进入信息
    UIGame_refreshBoard: 'UIGame_refreshBoard', //成功操作后的棋盘显示异常，补拉最新棋盘
    UIGame_setSaleBubbleTime: 'UIGame_setSaleBubbleTime', //气泡打折倒计时回调
    UIGame_ExpandWareHttp: 'UIGame_ExpandWareHttp', //二次确认升级仓库
    UIGame_fiveTime: 'UIGame_fiveTime', //浣熊订单时间回调
    UIGame_onBuyClick: 'UIGame_onBuyClick', //点击购买
    UIGame_onOpenClick: 'UIGame_onOpenClick', //点击打开宝箱
    UIGame_carnivalTime: 'UIGame_carnivalTime', //能量狂欢倒计时回调
    UIGame_cardCarnivalTime: 'UIGame_cardCarnivalTime', //卡包狂欢倒计时回调
    UIGame_onOrderRewardClick: 'UIGame_onOrderRewardClick', //点击完成订单
    UIGame_updataTask: 'UIGame_updataTask', //更新任务
    UIGame_taskDataReady: 'UIGame_taskDataReady', //每日任务数据已写入模型
    UIGame_taskRewardSuccess: 'UIGame_taskRewardSuccess', //每日任务领取成功
    UIGame_setGem: 'UIGame_setGem', //更新宝石
    UIGame_setDepositNum: 'UIGame_setDepositNum', //更新重置钻石
    UIGame_taskTime: 'UIGame_taskTime', //任务时间回调
    UIGame_TaskrewardEnd: 'UIGame_TaskrewardEnd', //任务领取回调
    UIGame_ClaimReward: 'UIGame_ClaimReward', //未领取奖励回调
    UIGame__ondayseasonrewardReward: 'UIGame__ondayseasonrewardReward', //未领取任务猫抓回调
    UIGame_setBag: 'UIGame_setBag', //设置背包
    UIGame_setMistBag: 'UIGame_setMistBag', //设置迷雾背包
    UIGame_activityTimeOutShow: 'UIGame_activityTimeOutShow', //活动时间到回调
    UIGame_setLineTask: 'UIGame_setLineTask', //长线任务回调
    UIGame_onBagLock: 'UIGame_onBagLock',
    GameData_applyStatePatch: 'GameData_applyStatePatch',
    GameData_orderMenuUpdated: 'GameData_orderMenuUpdated',
    GameData_testStaminaRestoredSubscribeResult: 'GameData_testStaminaRestoredSubscribeResult',
    GameMistData_applyStatePatch: 'GameMistData_applyStatePatch',
    //迷雾棋盘
    UIMistGame_quickMergeChanged: 'UIMistGame_quickMergeChanged',
    UIMistGame_fogboarddig: 'UIMistGame_fogboarddig', //挖沙快
    UIMistGame_playFogBagFly: 'UIMistGame_playFogBagFly', //迷雾棋子飞入背包
    UIGame_MistTimeOutShow: 'UIGame_MistTimeOutShow', //迷雾棋盘时间到回调
    UIMistGame_setMainUI: 'UIMistGame_setMainUI', //迷雾棋盘设置主界面回调
    UIMistGame_setBoardIndex: 'UIMistGame_setBoardIndex', //迷雾棋盘设置棋盘格子位置回调
    UIMistGame_closeGameMistCreate: 'UIMistGame_closeGameMistCreate', //关闭弹窗
    UIMistGame_requestRefresh: 'UIMistGame_requestRefresh', //迷雾操作失败后重新查询棋盘
    UIMistReward_flyFinished: 'UIMistReward_flyFinished',

    UIMistCollectionUICtrl_reward: 'UIMistCollectionUICtrl_reward',
    UIMistCollectionUICtrl_play: 'UIMistCollectionUICtrl_play',
    MistCollection_rewardFinished: 'MistCollection_rewardFinished',
    UIMistCollectionUICtrl_refreshUI: 'UIMistCollectionUICtrl_refreshUI',
    UIMistCollectionUICtrl_pointComplete: 'UIMistCollectionUICtrl_pointComplete',
    UIMistTaskUICtrl_refreshUI: 'UIMistTaskUICtrl_refreshUI',
    UIMistTaskUICtrl_rewardResult: 'UIMistTaskUICtrl_rewardResult',

    //新手引导
    refreshGuide: 'refreshGuide',
    GuideActionsChanged: 'GuideActionsChanged',
    UIGameGuide_MergeRequestStarted: 'UIGameGuide_MergeRequestStarted',
    UIGameGuide_MergeRequestFinished: 'UIGameGuide_MergeRequestFinished',
    UIGame_BoardTransitionFinished: 'UIGame_BoardTransitionFinished', //棋盘棋子过渡动画完成
    UIGeneratorUpgrade_Confirmed: 'UIGeneratorUpgrade_Confirmed',
    UIGeneratorUpgrade_ReturnFailed: 'UIGeneratorUpgrade_ReturnFailed',

    Map_DeleteBuild: 'Map_DeleteBuild',
    Map_UpdateBuild: 'Map_UpdateBuild',
    Map_UpdateBuildPosition: 'Map_UpdateBuildPosition',
    Map_BuildUpgradeFailed: 'Map_BuildUpgradeFailed',
    Map_BuildUpgradeFxStarted: 'Map_BuildUpgradeFxStarted',
    Map_BuildUpgradeFxReveal: 'Map_BuildUpgradeFxReveal',
    Map_BuildUpgradeFxFinished: 'Map_BuildUpgradeFxFinished',
    Map_BuildCreateFxFinished: 'Map_BuildCreateFxFinished',
    Map_BuildPreviewStarted: 'Map_BuildPreviewStarted',
    Map_BuildPreviewFinished: 'Map_BuildPreviewFinished',
    Map_BuildProgressStarted: 'Map_BuildProgressStarted',
    Map_BuildProgressRestoreRequested: 'Map_BuildProgressRestoreRequested',
    Map_BuildProgressRewardReady: 'Map_BuildProgressRewardReady',
    Map_BuildProgressRestoreStarted: 'Map_BuildProgressRestoreStarted',
    Map_BuildProgressFinished: 'Map_BuildProgressFinished',
    Map_AreaUnlockFxStarted: 'Map_AreaUnlockFxStarted',
    Map_AreaUnlockFxFinished: 'Map_AreaUnlockFxFinished',
    Map_MiniAreaOpened: 'Map_MiniAreaOpened',
    Map_CloudRevealFinished: 'Map_CloudRevealFinished',
    Map_MiniAreaSyncFinished: 'Map_MiniAreaSyncFinished',
    Map_AddBuilding: 'Map_AddBuilding',
    Map_BuyBuildingRequested: 'Map_BuyBuildingRequested',
    Map_MainTaskProgressChanged: 'Map_MainTaskProgressChanged',
    Map_BuyBuildingFailed: 'Map_BuyBuildingFailed',
    Map_SelectBuild: 'Map_SelectBuild',
    Map_SelectPlacedBuild: 'Map_SelectPlacedBuild',
    Map_BuildMoveStart: 'Map_BuildMoveStart',
    Map_BuildMoveFinished: 'Map_BuildMoveFinished',
    Map_ViewChanged: 'Map_ViewChanged',
    Map_ScaleChanged: 'Map_ScaleChanged',
    gotoGame: 'gotoGame',

    UIMain_FreeBuildPanelOpened: 'UIMain_FreeBuildPanelOpened',
    UIMain_FreeBuildPanelClicked: 'UIMain_FreeBuildPanelClicked',
    UIMain_FreeBuildFocusFinished: 'UIMain_FreeBuildFocusFinished',
    UIMain_FreeBuildModeChanged: 'UIMain_FreeBuildModeChanged',
    Build_ClickInfo: 'Build_ClickInfo',
    Build_ClickUpgrade: 'Build_ClickUpgrade',
    BuildInfo_ClickUse: 'BuildInfo_ClickUse',
    AreaLock_Click: 'AreaLock_Click',
    AreaLock_Confirm: 'AreaLock_Confirm',
    AreaLock_BuyFailed: 'AreaLock_BuyFailed',
    MainTaskGuide_Start: 'MainTaskGuide_Start',
    MainTaskGuide_AreaLoadingClicked: 'MainTaskGuide_AreaLoadingClicked',
    MainTaskGuide_LinearBuildConfirmClicked: 'MainTaskGuide_LinearBuildConfirmClicked',
    MainTaskGuide_Cancel: 'MainTaskGuide_Cancel',
    MainTaskGuide_ShowBuildPanel: 'MainTaskGuide_ShowBuildPanel',
    MainTaskGuide_CloseBuildPanel: 'MainTaskGuide_CloseBuildPanel',
    MainTaskGuide_SetBuildInfoCloseVisible: 'MainTaskGuide_SetBuildInfoCloseVisible',
    MainTaskGuide_BackMain: 'MainTaskGuide_BackMain',
    MainTaskGuide_DestroyView: 'MainTaskGuide_DestroyView',

    UIGift_refreshUI: 'UIGift_refreshUI',
    UIMain_refreshUI: 'UIMain_refreshUI',
    UIMain_ToggleEnvironment: 'UIMain_ToggleEnvironment',
    UIMain_setMask: 'UIMain_setMask',
    UIMain_showUpgradeTip: 'UIMain_showUpgradeTip',
    UIMain_refreshCardBtn: 'UIMain_refreshCardBtn',
    UIMain_refreshActivity: 'UIMain_refreshActivity',
    UIMain_onActivityTimer: 'UIMain_onActivityTimer',
    UIMainTaskUICtrl_refreshUI: 'UIMainTaskUICtrl_refreshUI',
    MainTaskInfo_Updated: 'MainTaskInfo_Updated',
    UIMainTaskUICtrl_rewardSuccess: 'UIMainTaskUICtrl_rewardSuccess',
    UIMainTaskUICtrl_rewardFailed: 'UIMainTaskUICtrl_rewardFailed',
    UIMainTask_goCompleteOrder: 'UIMainTask_goCompleteOrder',
    MainTaskGuide_RewardPresentationFinished: 'MainTaskGuide_RewardPresentationFinished',
    MainTaskGuide_RewardPresentationStarted: 'MainTaskGuide_RewardPresentationStarted',
    UIMainTask_Completed: 'UIMainTask_Completed',
    UILineOrder_ConfirmClosed: 'UILineOrder_ConfirmClosed',
    UISelectBuild_buyBuild: 'UISelectBuild_buyBuild',
    UIBuildTaskTip_gotoGame: 'UIBuildTaskTip_gotoGame',
    UIBuildTaskTip_Closed: 'UIBuildTaskTip_Closed',
    UIDaySignUICtrl_refreshUI: 'UIDaySignUICtrl_refreshUI',
    UIDaySignUICtrl_rewardSuccess: 'UIDaySignUICtrl_rewardSuccess',
    UIDaySignUICtrl_taskRewardSuccess: 'UIDaySignUICtrl_taskRewardSuccess',
    UIDaySignUICtrl_rewardFailed: 'UIDaySignUICtrl_rewardFailed',
    UIDaySignUICtrl_dailyRewardFlyEnd: 'UIDaySignUICtrl_dailyRewardFlyEnd',
    UIDaySignUICtrl_taskRewardPresentationFinished: 'UIDaySignUICtrl_taskRewardPresentationFinished',
    UIDaySign_Loaded: 'UIDaySign_Loaded',
    UIDaySign_Closed: 'UIDaySign_Closed',
    UISevenReward_DataChanged: 'UISevenReward_DataChanged',
    UISevenReward_ClaimSuccess: 'UISevenReward_ClaimSuccess',
    UISevenReward_ClaimFailed: 'UISevenReward_ClaimFailed',
    UISevenReward_ClaimFlyEnd: 'UISevenReward_ClaimFlyEnd',
    UISevenReward_TaskCompleted: 'UISevenReward_TaskCompleted',
    UIMainShareUICtrl_refreshUI: 'UIMainShareUICtrl_refreshUI',
    UIMainShareUICtrl_rewardSuccess: 'UIMainShareUICtrl_rewardSuccess',
    UIMainShareUICtrl_rewardFailed: 'UIMainShareUICtrl_rewardFailed',
    UIMainShareUICtrl_taskRewardSuccess: 'UIMainShareUICtrl_taskRewardSuccess',
    UIMainShareUICtrl_taskRewardFailed: 'UIMainShareUICtrl_taskRewardFailed',
    UIMainShareUICtrl_rewardFlyComplete: 'UIMainShareUICtrl_rewardFlyComplete',

    UILogin_getLoginData: 'UILogin_getLoginData', //获取登录数据
    LoginData_firstSubscribeRewardClaimed: 'LoginData_firstSubscribeRewardClaimed',

    UICommonTimer_updateTime: 'UICommonTimer_updateTime', //倒计时更新

    // 对对碰
    UIMatchPairs_waitPlayerAction: 'UIMatchPairs_waitPlayerAction', //等待玩家操作
    UIMatchPairs_buyCardPack: 'UIMatchPairs_buyCardPack', //购买卡包
    UIMatchPairs_confirmLuckyElement: 'UIMatchPairs_confirmLuckyElement', //确认选择幸运元素
    UIMatchPairs_goCompleteOrder: 'UIMatchPairs_goCompleteOrder', //积分不足时返回棋盘完成订单
    UIMatchPairs_roleLotterySuccess: 'UIMatchPairs_roleLotterySuccess', //对对碰成功
    UIMatchPairs_roleLotteryFailed: 'UIMatchPairs_roleLotteryFailed', //对对碰失败
    UIMatchPairs_getRoleLotteryInfoSuccess: 'UIMatchPairs_getRoleLotteryInfoSuccess', //获取对对碰信息成功
    UIMatchPairs_getRoleLotteryInfoFailed: 'UIMatchPairs_getRoleLotteryInfoFailed', //获取对对碰信息失败
    UIMatchPairs_manualEndGame: 'UIMatchPairs_manualEndGame', //手动结束游戏
    UIMatchPairs_buyCardPackSuccess: 'UIMatchPairs_buyCardPackSuccess', //购买卡包数据成功
    UIMatchPairs_sweepBuyClosed: 'UIMatchPairs_sweepBuyClosed', //扫荡补货成功且购买界面已关闭
    UIMatchPairs_continueGameSuccess: 'UIMatchPairs_continueGameSuccess', //继续游戏数据成功
    UIMatchPairs_continueGameFailed: 'UIMatchPairs_continueGameFailed', //继续游戏请求失败
    UIMatchPairs_playGameOverAnimation: 'UIMatchPairs_playGameOverAnimation', //播放结算动画
    UIMatchPairs_resultOpenFailed: 'UIMatchPairs_resultOpenFailed', //结果页打开失败，继续本次结算表现
    UIMatchPairs_updateRemoveNum: 'UIMatchPairs_updateRemoveNum', //更新移除数量
    UIMatchPairs_updateBallNum: 'UIMatchPairs_updateBallNum', //更新球数量
    UIMatchPairs_onActivityTimer: 'UIMatchPairs_onActivityTimer', //对对碰活动倒计时
    UIMatchPairs_buyBallResource: 'UIMatchPairs_buyBallResource', //购买补球资源
    UIMatchPairs_getLotteryCostSuccess: 'UIMatchPairs_getLotteryCostSuccess', //获取补球资源成功
    UIMatchPairs_getLotteryCostFailed: 'UIMatchPairs_getLotteryCostFailed', //补货或结束请求失败
    UIMatchPairs_clearBattlefield: 'UIMatchPairs_clearBattlefield', //清理战场
    UIMatchPairs_setLotteryScore: 'UIMatchPairs_setLotteryScore', //设置对对碰积分
    UIMatchPairs_setLotteryTag: 'UIMatchPairs_setLotteryTag', //设置对对碰领奖进度
    UIMatchPairs_roleLotteryRewardSuccess: 'UIMatchPairs_roleLotteryRewardSuccess', //对对碰领取奖励成功
    UIMatchPairs_endRewardFlowClaimDone: 'UIMatchPairs_endRewardFlowClaimDone', //对对碰结束领奖流程：补领奖励弹窗确认
    UIMatchPairs_endConvertRewardFinished: 'UIMatchPairs_endConvertRewardFinished', //对对碰结束积分转换体力飞行完成
    UIMatchPairs_activityEnd: 'UIMatchPairs_activityEnd', //对对碰活动结束
    UIMatchPairs_refreshScore: 'UIMatchPairs_refreshScore', // 刷新对对碰主界面积分
    UIMatchPairs_clickBox: 'UIMatchPairs_clickBox', // 对对碰点击宝箱
    UIMatchPairs_showReceived: 'UIMatchPairs_showReceived', // 对对碰点击宝箱
    UIMatchPairs_rewardPresentationFinished: 'UIMatchPairs_rewardPresentationFinished', // 对对碰结算奖励表现完成
    UIMatchPairs_descClosed: 'UIMatchPairs_descClosed', // 对对碰描述界面关闭
    UIMatchPairs_roundEndTipClosed: 'UIMatchPairs_roundEndTipClosed', // 对对碰轮次结束提示关闭
    UIMatchPairs_cancelRoundEndTip: 'UIMatchPairs_cancelRoundEndTip', // 取消对对碰轮次结束提示

    levelChanged: 'levelChanged', //等级改变回调

    UIMain_checkShowStartActivity: 'UIMain_checkShowStartActivity', //检测显示活动开始界面
    UIActivity_activityPreviewStart: 'UIActivity_activityPreviewStart', //活动预览开始
    UIActivity_activityEnd: 'UIActivity_activityEnd', //活动结束
    UIActivity_showActivityStartUI: 'UIActivity_showActivityStartUI', //显示活动开始界面
    UIActivity_getActivityData: 'UIActivity_getActivityData',
    UIActivity_getTbConf: 'UIActivity_getTbConf',
    UIActivity_getTbConfSuccess: 'UIActivity_getTbConfSuccess',

    UIGame_DestroyUIView: 'UIGame_DestroyUIView', //销毁UIView

    UIActivity_checkShowEndFlowPopups: 'UIActivity_checkShowEndFlowPopups', //检测显示活动未领取奖励
    UIActivity_openActivity: 'UIActivity_openActivity', //打开活动界面
    UIActivity_gameEntryUpdate: 'UIActivity_gameEntryUpdate',
    UIActivity_updateHint: 'UIActivity_updateHint',
    UICoinRaceMain_localProgressUpdate: 'UICoinRaceMain_localProgressUpdate',

    // 金币竞赛
    UICoinRaceMain_getWinInfoSuccess: 'UICoinRaceMain_getWinInfoSuccess', //获取金币竞赛信息成功
    UICoinRaceMain_getWinStartSuccess: 'UICoinRaceMain_getWinStartSuccess', //获取金币竞赛继续游戏成功
    UICoinRaceMain_openUI: 'UICoinRaceMain_openUI', //打开金币竞赛界面
    UICoinRaceCompleteTip_stateChanged: 'UICoinRaceCompleteTip_stateChanged',
    UICoinRaceResult_getReward: 'UICoinRaceResult_getReward', //获取金币竞赛奖励成功
    UICoinRaceMain_rewardUIEnd: 'UICoinRaceMain_rewardUIEnd', //奖励界面显示完毕
    UICoinRaceMain_closeAfterReward: 'UICoinRaceMain_closeAfterReward',
    UICoinRaceMain_closeForRewardResult: 'UICoinRaceMain_closeForRewardResult',
    UICoinRaceMain_closedForRewardResult: 'UICoinRaceMain_closedForRewardResult',
    UICoinRaceRound_extraRewardEnd: 'UICoinRaceRound_extraRewardEnd', // 轮次额外奖励表现完成
    UICoinRaceRound_finalPresentationEnd: 'UICoinRaceRound_finalPresentationEnd', // 最后一轮轮次界面关闭完成

    // 真人PK
    UIRealPersonPk_getRealInfoSuccess: 'UIRealPersonPk_getRealInfoSuccess',
    UIRealPersonPk_getRealStartSuccess: 'UIRealPersonPk_getRealStartSuccess',
    UIRealPersonPkMain_openUI: 'UIRealPersonPkMain_openUI', //打开真人PK界面
    UIRealPersonPkMain_startOpenUI: 'UIRealPersonPkMain_startOpenUI', //打开真人PK开始界面
    UIRealPersonPkMain_rewardUIEnd: 'UIRealPersonPkMain_rewardUIEnd', //奖励界面显示完毕
    UIRealPersonPkMain_closeForRewardResult: 'UIRealPersonPkMain_closeForRewardResult',
    UIRealPersonPkMain_closedForRewardResult: 'UIRealPersonPkMain_closedForRewardResult',
    UIRealPersonPkMain_closeAfterReward: 'UIRealPersonPkMain_closeAfterReward',
    UIRealPersonPk_updateProgress: 'UIRealPersonPk_updateProgress',
    UIRealPersonPk_closeStartUI: 'UIRealPersonPk_closeStartUI',
    UIRealPersonPk_closeRoundUI: 'UIRealPersonPk_closeRoundUI',
    UIRealPersonPk_startOpenFailed: 'UIRealPersonPk_startOpenFailed',

    // 卡牌收集
    UICardCollect_getCardResourceSuccess: 'UICardCollect_getCardResourceSuccess',
    UICardCollect_getCardCollectionInfoSuccess: 'UICardCollect_getCardCollectionInfoSuccess',
    UICardCollect_getCardCollectionRestartSuccess: 'UICardCollect_getCardCollectionRestartSuccess',
    UICardCollect_getCardCollectionRestartFailed: 'UICardCollect_getCardCollectionRestartFailed',
    UICardCollect_refreshAfterRestart: 'UICardCollect_refreshAfterRestart',
    UICardCollect_getCardCollectionOpenSuccess: 'UICardCollect_getCardCollectionOpenSuccess',
    UICardCollect_cardCollectionOpenComplete: 'UICardCollect_cardCollectionOpenComplete',
    UICardCollect_getCardCollectionOpenFailed: 'UICardCollect_getCardCollectionOpenFailed',
    UICardCollect_openUI: 'UICardCollect_openUI',
    UICardCollect_startOpenUI: 'UICardCollect_startOpenUI',
    UICardCollect_onClickCard: 'UICardCollect_onClickCard',
    UICardCollect_closeLookCard: 'UICardCollect_closeLookCard',
    UICardCollect_getCardCollectionStationSuccess: 'UICardCollect_getCardCollectionStationSuccess',
    UICardCollect_getCardCollectionReadSuccess: 'UICardCollect_getCardCollectionReadSuccess',
    UICardCollect_closeOpenUI: 'UICardCollect_closeOpenUI',
    UICardCollect_closeRewardUI: 'UICardCollect_closeRewardUI',
    UICardCollect_exchangeRewardClosed: 'UICardCollect_exchangeRewardClosed',
    UICardCollect_closeStartUI: 'UICardCollect_closeStartUI',
    UICardCollect_startOpenFailed: 'UICardCollect_startOpenFailed',

    Map_MoveBuildFailed: 'Map_MoveBuildFailed',
    UISeasonMain_FlyRewardComplete: 'UISeasonMain_FlyRewardComplete',
    UISeasonMain_PointFlyArrived: 'UISeasonMain_PointFlyArrived',
    UISeasonMain_RewardClaimed: 'UISeasonMain_RewardClaimed',
    UISeasonMain_BoxRewardFinished: 'UISeasonMain_BoxRewardFinished',
    UISeasonTask_Completed: 'UISeasonTask_Completed',
    UISeasonTask_RewardClaimed: 'UISeasonTask_RewardClaimed',
    UISeasonTask_Closed: 'UISeasonTask_Closed',
    UISeasonBack_confirmVipBuy: 'UISeasonBack_confirmVipBuy',
    UISeasonReward_Settled: 'UISeasonReward_Settled',
    UISeasonVip_SeasonInfoUpdated: 'UISeasonVip_SeasonInfoUpdated',
    UISeasonVip_SeasonInfoFailed: 'UISeasonVip_SeasonInfoFailed',
    UIShop_DiamondBuySuccess: 'UIShop_DiamondBuySuccess',
    UIShop_DiamondBuyFailed: 'UIShop_DiamondBuyFailed',
    UIShop_OrdertokenCreated: 'UIShop_OrdertokenCreated',
    UIShop_OrdertokenFailed: 'UIShop_OrdertokenFailed',
    UIShopUI_buyCancel: 'UIShopUI_buyCancel',

    UIGuideCommon_RequestGuideStep: 'UIGuideCommon_RequestGuideStep',
    UIGuideCommon_ActivateGuideStep: 'UIGuideCommon_ActivateGuideStep',
};

export const UIControllerName = {
    UIController_UIBakingContest: 'UIController_UIBakingContest',
    UIController_UIBakingContestWin: 'UIController_UIBakingContestWin',
    UIController_UIBakingContestStart: 'UIController_UIBakingContestStart',
    UIController_UIBakingContestEnded: 'UIController_UIBakingContestEnded',
    UIController_UIBakingContestDesc: 'UIController_UIBakingContestDesc',
    UIController_UITreasureDrift: 'UIController_UITreasureDrift',
    UIController_UIGiftStep: 'UIController_UIGiftStep',
    UIController_UIMistPack: 'UIController_UIMistPack',
    UIController_UIStepTip: 'UIController_UIStepTip',
    UIController_UITreasureDriftEnded: 'UIController_UITreasureDriftEnded',
    UIController_UIKeyExit: 'UIController_UIKeyExit',
    UIController_prepareSDKExit: 'UIController_prepareSDKExit',
    UIController_enterMain: 'UIController_enterMain',
    UIController_uiMain: 'UIController_uiMain',
    UIController_uiGame: 'UIController_uiGame',
    UIController_UIOpen: 'UIController_UIOpen',
    UIController_uiCommonTip: 'UIController_uiCommonTip',
    UIController_uiCommonGameTip: 'UIController_uiCommonGameTip',
    UIController_uiCommonGameIcon: 'UIController_uiCommonGameIcon',
    UIController_uiCommonGameMoreIcon: 'UIController_uiCommonGameMoreIcon',
    UIController_uiCommon: 'UIController_uiCommon',
    UIController_uiCommon1: 'UIController_uiCommon1',
    UIController_uiCommon2: 'UIController_uiCommon2',
    UIController_UINetReconnect: 'UIController_UINetReconnect',
    UIController_UINetKicked: 'UIController_UINetKicked',
    UIController_UINetMask: 'UIController_UINetMask',
    UIController_UICommonBox: 'UIController_UICommonBox',
    UIController_UICommonPop: 'UIController_UICommonPop',
    UIController_UICommonActionTip: 'UIController_UICommonActionTip', //通用双按钮行动提示

    UIController_UIDiamondTip: 'UIController_UIDiamondTip',
    UIController_UIDiamondBuy: 'UIController_UIDiamondBuy',
    UIController_UIPaySuccess: 'UIController_UIPaySuccess',
    UIController_uiNotCoinTip: 'UIController_uiNotCoinTip', //金币不足弹窗
    UIController_uiSet: 'UIController_uiSet',
    UIController_uiBack: 'UIController_uiBack',
    UIController_UIBuildDelete: 'UIController_UIBuildDelete',
    UIController_UIBuildInfo: 'UIController_UIBuildInfo',
    UIController_UIBuildUpgrade: 'UIController_UIBuildUpgrade',
    UIController_UIMainTask: 'UIController_UIMainTask',
    UIController_UIAreaUnlockDialogue: 'UIController_UIAreaUnlockDialogue',
    UIController_UIPowerBuy: 'UIController_UIPowerBuy',
    UIController_UIPowerTip: 'UIController_UIPowerTip',
    UIController_UICommonBuyTip: 'UIController_UICommonBuyTip',
    UIController_UIGiftPower: 'UIController_UIGiftPower',
    UIController_UIGiftBubble: 'UIController_UIGiftBubble',
    UIController_UIGiftGet: 'UIController_UIGiftGet',
    UIController_UIGiftLevel: 'UIController_UIGiftLevel',
    UIController_UIGiftNewPlayer: 'UIController_UIGiftNewPlayer',
    UIController_UIGiftLevelPro: 'UIController_UIGiftLevelPro',
    UIController_UIGiftPowerPro: 'UIController_UIGiftPowerPro',
    UIController_UIBuildTaskTip: 'UIController_UIBuildTaskTip',
    UIController_UIGeneratorUpgrade: 'UIController_UIGeneratorUpgrade',
    UIController_UIDaySign: 'UIController_UIDaySign',
    UIController_UISevenReward: 'UIController_UISevenReward',
    UIController_UIMainShare: 'UIController_UIMainShare',
    UIController_UISubscribe: 'UIController_UISubscribe',
    UIController_UIShop: 'UIController_UIShop',
    UIController_UIGiftMist: 'UIController_UIGiftMist',
    UIController_UIGiftSeason: 'UIController_UIGiftSeason',
    UIController_UIMainGuide: 'UIController_UIMainGuide',
    UIController_UIMainTriggerGuide: 'UIController_UIMainTriggerGuide',
    UIController_UILevel: 'UIController_UILevel',

    UIController_UIMistCollection: 'UIController_UIMistCollection',
    UIController_UIMistScore: 'UIController_UIMistScore',
    UIController_UIMistTask: 'UIController_UIMistTask',
    UIController_UIMistReward: 'UIController_UIMistReward',
    UIController_UIMistOver: 'UIController_UIMistOver',
    UIController_UIMistResult: 'UIController_UIMistResult',

    UIController_UICommonReward: 'UIController_UICommonReward', //公用奖励界面
    UIController_UICommonRewardFly: 'UIController_UICommonRewardFly', // 公用奖励飞行界面
    UIController_UICommonClaim: 'UIController_UICommonClaim', // 未领取奖励
    UIController_uiGameMist: 'UIController_uiGameMist', //迷雾棋盘游戏
    UIController_uiGameMining: 'UIController_uiGameMining',
    UIController_uiGameMist2: 'UIController_uiGameMist2',
    UIController_UIMistRule: 'UIController_UIMistRule', //迷雾棋盘规则

    UIController_UISeasonTask: 'UIController_UISeasonTask',
    UIController_UISeasonMain: 'UIController_UISeasonMain',
    UIController_UISeasonResult: 'UIController_UISeasonResult',
    UIController_UISeasonReward: 'UIController_UISeasonReward',
    UIController_UISeasonVip: 'UIController_UISeasonVip',
    UIController_UISeasonBack: 'UIController_UISeasonBack',
    //二合
    UIWarehouse: 'UIWarehouse', //仓库界面
    UITipDetail: 'UITipDetail', //棋子详情
    UIController_uiCommonSkin: 'UIController_uiCommonSkin', //二次确认棋子弹窗
    UIController_uiCommonSpecialSkin: 'UIController_uiCommonSpecialSkin', //剪刀和万能宝石二次
    UISpecialTipDetail: 'UISpecialTipDetail', //特殊详情
    UIChooseTip: 'UIChooseTip', //三选一弹窗
    UIFeedBack: 'UIFeedBack', //好评入朝
    UISpeedTip: 'UISpeedTip', //倍速tips
    UISpeedDetail: 'UISpeedDetail', //倍速tips
    UISpeedGuide: 'UISpeedGuide',
    UIAirDetail: 'UIAirDetail', //空气详情tips
    UIAirFinish: 'UIAirFinish',
    UIGiftFinish: 'UIGiftFinish',
    UIGiftDetail: 'UIGiftDetail',
    UIOrderTips: 'UIOrderTips', //订单提示
    UIFireDetail: 'UIFireDetail', //火焰详情
    UIFireChooseTip: 'UIFireChooseTip', //火焰chosse
    UICardTip: 'UICardTip', //订单卡包说明
    UIFiveStarDetail: 'UIFiveStarDetail', //浣熊订单 五星卡
    UICarnivalDetail: 'UICarnivalDetail', //能量狂欢 详情
    UIWalletFrenzyDeatil: 'UIWalletFrenzyDeatil', //卡包狂欢 详情

    UICarnivalGame: 'UICarnivalGame', //能量狂欢 局内
    UIWalletFrenzyGame: 'UIWalletFrenzyGame', //卡包狂欢 局内
    UILineOrder: 'UILineOrder', //线性订单
    UITaskDetail: 'UITaskDetail', //每日任务
    UIopenDetailTip: 'UIopenDetailTip', //提示详情
    UIWeekFailTip: 'UIWeekFailTip', //每周任务失败
    UIOpenCard: 'UIOpenCard', //打开卡包

    //新手引导
    UIGameGuide: 'UIGameGuide',
    UIGuideCommon: 'UIGuideCommon',

    // 对对碰
    UIController_UIMatchPairsStart: 'UIController_UIMatchPairsStart', //对对碰开始界面
    UIController_UIMatchPairsMain: 'UIController_UIMatchPairsMain', //对对碰主界面
    UIController_UIMatchPairsRule: 'UIController_UIMatchPairsRule', // 对对碰规则界面
    UIController_UIMatchPairsSelectLucky: 'UIController_UIMatchPairsSelectLucky', // 对对碰选择幸运元素界面
    UIController_UIMatchPairsResult: 'UIController_UIMatchPairsResult', // 对对碰结算界面
    UIController_UIMatchPairsBuy: 'UIController_UIMatchPairsBuy', // 对对碰购买界面
    UIController_UIMatchPairsBuyTip: 'UIController_UIMatchPairsBuyTip', // 对对碰购买提示界面
    UIController_UIMatchPairsEnded: 'UIController_UIMatchPairsEnded', // 对对碰转换界面
    UIController_UIMatchPairsDesc: 'UIController_UIMatchPairsDesc', // 对对碰描述界面

    // 金币竞赛
    UIController_UICoinRaceMain: 'UIController_UICoinRaceMain', // 金币竞赛主界面
    UIController_UICoinRaceRound: 'UIController_UICoinRaceRound', // 金币竞赛轮次界面
    UIController_UICoinRacePreview: 'UIController_UICoinRacePreview', // 金币竞赛预告界面
    UIController_UICoinRaceCompleteTip: 'UIController_UICoinRaceCompleteTip', // 金币竞赛本轮完成提示
    UIController_UICoinRaceResult: 'UIController_UICoinRaceResult', // 金币竞赛单轮结算界面
    UIController_UICoinRaceEnded: 'UIController_UICoinRaceEnded', // 金币竞赛整期活动结束

    // 真人PK
    UIController_UIRealPersonPkPreview: 'UIController_UIRealPersonPkPreview',
    UIController_UIRealPersonPkStart: 'UIController_UIRealPersonPkStart',
    UIController_UIRealPersonPkRound: 'UIController_UIRealPersonPkRound',
    UIController_UIRealPersonPkMain: 'UIController_UIRealPersonPkMain',
    UIController_UIRealPersonPkResult: 'UIController_UIRealPersonPkResult',
    UIController_UIRealPersonPkEnded: 'UIController_UIRealPersonPkEnded',
    UIController_UIRealPersonPkFail: 'UIController_UIRealPersonPkFail',
    UIController_UIRealPersonPkDesc: 'UIController_UIRealPersonPkDesc',

    // 卡牌收集
    UIController_UICardCollectMain: 'UIController_UICardCollectMain',
    UIController_UICardCollectDesc: 'UIController_UICardCollectDesc',
    UIController_UICardCollectOpen: 'UIController_UICardCollectOpen',
    UIController_UICardCollectShop: 'UIController_UICardCollectShop',
    UIController_UICardCollectGroup: 'UIController_UICardCollectGroup',
    UIController_UICardCollectStart: 'UIController_UICardCollectStart',
    UIController_UICardCollectEnded: 'UIController_UICardCollectEnded',
    UIController_UICardCollectReward: 'UIController_UICardCollectReward',
    UIController_UICardCollectReset: 'UIController_UICardCollectReset',
    UIController_UICardCollectResetTip: 'UIController_UICardCollectResetTip',
    UIController_UICardCollectResetSuccess: 'UIController_UICardCollectResetSuccess',
    UIController_UICardCollectExchange: 'UIController_UICardCollectExchange',
    UIController_UICardCollectLookCard: 'UIController_UICardCollectLookCard',
};
