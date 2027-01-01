# 本地服务接口对照

按原客户端 NetRequestCode 中的请求名称列出，已注册 WebSocket 的请求显示实际消息名。来源包含旧入口和别名，不按行数推算游戏完成度。握手、心跳与服务器主动推送另由连接层处理。

“有本地处理”表示可以找到对应的 Lua 入口，具体限制见[服务端说明](../../server/README.md)。“浏览器记录”仅指[这次引导复验](tutorial.json)中出现过请求，未记录的操作可能另有[协议测试](protocol.json)或[规则测试](rules.txt)。

## 有本地处理（40）

| 客户端名称 | 路径或消息 | 浏览器记录 |
| --- | --- | --- |
| Login | login | 出现 |
| Stage | stage | 出现 |
| Guide | role/guide | 出现 |
| GuideTrigger | role/guidetrigger | 出现 |
| MainTaskInfo | task/line | 出现 |
| MainTaskReward | ws/LineReward | 出现 |
| move | ws/Move |  |
| sell | ws/Sell |  |
| build | ws/Build | 出现 |
| merge | ws/Merge | 出现 |
| recall | ws/Recall |  |
| gowarehouse | ws/PutIn |  |
| warehouse | role/store | 出现 |
| leavewarehouse | ws/PullOut |  |
| expandwarehouse | role/expand |  |
| orderShow | task/menu | 出现 |
| menureward | ws/MenuReward | 出现 |
| times | role/times |  |
| enterGame | stage/enter | 出现 |
| enterInfo | stage/enterinfo | 出现 |
| acquire | ws/Acquire | 出现 |
| buildauto | ws/BuildAuto |  |
| heartbeat | role/heartbeat | 出现 |
| buildCd | ws/BuildCd | 出现 |
| buildOpen | ws/BuildItemOpen | 出现 |
| clipper | ws/Clipper |  |
| gem | ws/Gem |  |
| boxinfo | stage/boxinfo |  |
| basebox | ws/BaseBox |  |
| boxopen | ws/BoxOpen |  |
| sand | ws/Sand |  |
| task | task/info |  |
| taskReward | task/reward |  |
| dayseasonreward | task/dayseasonreward |  |
| buildInfo | development/get | 出现 |
| buyarea | development/buyarea |  |
| buyBuilding | development/buybuilding | 出现 |
| buildUpgrade | development/upgrade |  |
| moveBuilding | development/savebuilding |  |
| role_effectmode | role/effectmode |  |

## 固定或空响应（13）

| 客户端名称 | 路径或消息 | 浏览器记录 |
| --- | --- | --- |
| Report | role/report |  |
| CityResidentTap | role/cityresidenttap |  |
| DayRefresh | role/dayrefresh |  |
| ClientReport | clientreport |  |
| StaminaRestoredSubscribe | role/subscribemsg | 出现 |
| ShopInfo | shop/show | 出现 |
| Giftinfo | shop/giftinfo | 出现 |
| GiftRealInfo | ws/GiftInfo | 出现 |
| GiftRealTrigger | ws/GiftTrigger | 出现 |
| GiftInfiniteInfo | ws/GiftInfiniteInfo | 出现 |
| done | role/done |  |
| ShareInfo | onhook/dailyshareinfo | 出现 |
| activityGet | ws/ActivityGet | 出现 |

## 未实现（83）

| 客户端名称 | 路径或消息 | 浏览器记录 |
| --- | --- | --- |
| RoleInfo | role/info |  |
| FirstSubscribe | role/firstsubscribe |  |
| Bufa | role/bufa |  |
| stageUse | shop/use |  |
| ShopBuy | shop/buy |  |
| ShopBuyToBoard | ws/ShopBuyToBoard |  |
| GiftRealBuy | ws/CostDiamond |  |
| GiftInfiniteClaim | ws/GiftInfiniteClaim |  |
| Ordertoken | shop/ordertoken |  |
| DiamondBuy | ws/CostDiamond |  |
| use | stage/use |  |
| fogboardinfo | ws/FogBoardInfo |  |
| fogboardbuild | ws/FogBoardBuild |  |
| fogboardmove | ws/FogBoardMove |  |
| fogboardautomerge | ws/FogBoardAutoMerge |  |
| fogboardmerge | ws/FogBoardMerge |  |
| fogboarddig | ws/FogBoardDig |  |
| fogboardconsume | ws/FogBoardConsume |  |
| fogboardput | ws/FogBoardPut |  |
| fogboardreward | ws/FogBoardReward |  |
| fogboardshadecheck | ws/FogBoardShadeCheck |  |
| foghandbookInfo | ws/FogHandbookInfo |  |
| foghandbookPoint | ws/FogHandbookNew |  |
| foghandbookReward | ws/FogHandbookReward |  |
| fogboardTaskinfo | ws/FogBoardTaskInfo |  |
| fogboardTaskreward | ws/FogBoardTaskReward |  |
| fogboardSeasonsettlement | ws/FogBoardSeasonSettlement |  |
| Seasonpassinfo | activity/seasonpassinfo |  |
| StepPeakInfo | activity/steppeakinfo |  |
| StepPeakDraw | activity/steppeakdraw |  |
| MistPackInfo | activity/actgiftinfo |  |
| MistPackBuy | activity/actgiftbuy |  |
| Seasonpassreward | activity/seasonpassreward |  |
| Seasonpasssettlement | activity/seasonpasssettlement |  |
| Seasonpasstaskreward | activity/seasonpasstaskreward |  |
| factoryCollect | ws/FactoryCollect |  |
| factoryMerge | ws/FactoryMerge |  |
| giftstackanimation | activity/giftstackanimation |  |
| tear | ws/Tear |  |
| buy | ws/Buy |  |
| feedback | onhook/feedback |  |
| feedbackreward | onhook/feedbackreward |  |
| airdrop | onhook/airdrop |  |
| heatfire | onhook/heatfire |  |
| heatfireconfirm | onhook/heatfireconfirm |  |
| deleteBuilding | development/deletebuilding |  |
| CityModel | development/pointmodel |  |
| startBuildTask | development/long |  |
| signInfo | onhook/logincheckininfo |  |
| signDayReward | onhook/logincheckindaily |  |
| signTaskReward | onhook/logincheckinreward |  |
| newRewardInfo | activity/newrewardinfo |  |
| newReward | activity/newreward |  |
| ShareReward | onhook/dailysharedaily |  |
| ShareTaskReward | onhook/dailysharereward |  |
| roleLotteryInfo | role/lotteryinfo |  |
| roleLottery | role/lottery |  |
| roleLotteryDo | role/lotterydo |  |
| roleLotteryCost | role/lotterycost |  |
| WinInfo | onhook/wininfo |  |
| WinReward | onhook/winreward |  |
| WinStart | onhook/winstart |  |
| RealInfo | onhook/realinfo |  |
| RealReward | onhook/realreward |  |
| RealStart | onhook/realstart |  |
| CardCollectionInfo | onhook/cardcollectioninfo |  |
| CardCollectionOpen | onhook/cardcollectionopen |  |
| CardCollectionRead | onhook/cardcollectionread |  |
| CardCollectionStation | onhook/cardcollectionstation |  |
| CardCollectionRestart | onhook/cardcollectionrestart |  |
| DriftInfo | ws/DriftInfo |  |
| DriftDisplay | ws/DriftDisplay |  |
| bakingInfo | ws/CakeInfo |  |
| bakingMatch | ws/CakeMatch |  |
| bakingStart | ws/CakeStart |  |
| bakingResultConfirm | ws/CakeResultConfirm |  |
| bakingDisplay | ws/CakeDisplay |  |
| admin_login | admin/login |  |
| admin_item | admin/item/add |  |
| admin_fogbagadd | admin/item/fogbagadd |  |
| admin_level | admin/role/level |  |
| admin_delete | admin/role/delete |  |
| admin_order | admin/role/orderchess |  |
