# CocosBuilder 界面对照

[解析器](../tools/builder.py) 逐一读取两套客户端的 CCB。共 29 份源文件、403 个节点、29 份对应的 CCBI 文件摘要。表中 13 个界面选用了 Looters_Box2d 的高清布局。截图来自 Web 构建 `763b78743dbfed4f`，仅表示新版实际画面。

[原始节点索引](ccb.json) 按原工程相对路径保存。source、binary 分别是源文件和发布文件的 SHA-256。nodes 中 parent 为父节点索引，首节点为 -1。member 是成员名，properties 保留布局和控件属性，handlers 列出原 C++ 中匹配该回调名的文件。回调名可能在多个文件出现。runtime 标记所选布局。[运行时配置](../public/game.json) 中的 screens 通过 i 对应节点。表中回调按控件顺序列出，空绑定单独标记。

| 客户端 | 设计分辨率 | 源文件 | 节点数 | 原控件回调 | 当前使用情况 |
| --- | --- | --- | ---: | --- | --- |
| Looters_Box2d | 480x320 | HelloCocosBuilder.ccb | 2 | 无 | 示例留档 |
| Looters_Box2d | 480x320 | UI_Info.ccb | 5 | `onBtnInfoCancel` | 采用 Box2d 高清版 |
| Looters_Box2d | 480x320 | UI_Map.ccb | 4 | `onBtnShop`、`onBtnInfo`、`onBtnUpdate` | 采用 Box2d 高清版 |
| Looters_Box2d | 480x320 | UI_Shop.ccb | 4 | `onBtnClosedShop`、`onBtnNextShop` | 采用 Box2d 高清版 |
| Looters_Box2d | 960x640 | HelloCocosBuilder.ccb | 2 | 无 | 示例留档 |
| Looters_Box2d | 960x640 | UI_Account_1_hd.ccb | 8 | `onOk` | 选用 [命名](../verification/rename.jpg) |
| Looters_Box2d | 960x640 | UI_Account_2_hd.ccb | 10 | `onOk`、`onSina` | 选用 [登录](../verification/login.jpg) |
| Looters_Box2d | 960x640 | UI_BattleReplay_hd.ccb | 7 | `onReturnHome` | 选用 [回放](../verification/replay.jpg) |
| Looters_Box2d | 960x640 | UI_Info2_hd.ccb | 39 | `onClose`、`onUpDataLevel` | 选用 [建筑详情](../verification/info.jpg) |
| Looters_Box2d | 960x640 | UI_Info_hd.ccb | 42 | `onBtnInfoCancel`、`onnextBtn`、`onUpDataLevel` | 选用 [兵种详情](../verification/unit.jpg) |
| Looters_Box2d | 960x640 | UI_Mail_hd.ccb | 9 | `onDemolitionsDark`、`onDemolitionsLight`、`onJournalLight`、`onJournalDark`、`onClose` | 选用 [战报](../verification/defense.jpg) |
| Looters_Box2d | 960x640 | UI_Mail_Item_hd.ccb | 31 | `onReplay`、`onNormalRevenge`、`onDepthRevenge`、`onRefresh` | 选用 [战报条目](../verification/defense.jpg) |
| Looters_Box2d | 960x640 | UI_Map_hd.ccb | 48 | `onBtnShop`、`onBtnPVP`、`onNAdd`、`onGAdd`、`onFAdd`、`onBtnUpdate`、`onBtnInfo`、`onBtnRecruiting`、`onUpSoldiers`、`onMagic`、`onBuildGem`、`onBuiltToCancel`、`onMail`、`onSettings`、`onCollectG`、`onCollectP` | 选用 [村庄](../verification/village.jpg) |
| Looters_Box2d | 960x640 | UI_Over_hd.ccb | 20 | `onHome` | 选用 [结算](../verification/victory.jpg) |
| Looters_Box2d | 960x640 | UI_PVP_Map_hd.ccb | 39 | `onCancel`、`onEnd`、`onNext` | 选用 [战前查找](../verification/scout.jpg) |
| Looters_Box2d | 960x640 | UI_PvpAndPve_hd.ccb | 12 | `onBtuPVP`、`onDirection`、`onBtnPVPCancel` | 选用 [战斗选择](../verification/choice.jpg) |
| Looters_Box2d | 960x640 | UI_Settings_hd.ccb | 16 | `onMusicOn`、`onMusicOff`、`onWavOn`、`onWavOff`、`onLogin`、`onAbout`、`onHelp`、`onClose` | 选用 [设置](../verification/settings.jpg) |
| Looters_Box2d | 960x640 | UI_Shop_hd.ccb | 13 | `onBtnNextShop`、`onBtnClosedShop`、`onBox1`、`onBox2`、`onBox3`、`onBox4`、`onBox5`、`onBox6` | 选用 [商店](../verification/shop.jpg) |
| Looters | 480x320 | HelloCocosBuilder.ccb | 2 | 无 | 示例留档 |
| Looters | 480x320 | UI_Info.ccb | 5 | `onBtnInfoCancel` | 采用 Box2d 高清版 |
| Looters | 480x320 | UI_Map.ccb | 4 | `onBtnShop`、`onBtnInfo`、`onBtnUpdate` | 采用 Box2d 高清版 |
| Looters | 480x320 | UI_Shop.ccb | 4 | `onBtnClosedShop`、`onBtnNextShop` | 采用 Box2d 高清版 |
| Looters | 960x640 | HelloCocosBuilder.ccb | 2 | 无 | 示例留档 |
| Looters | 960x640 | UI_Info_hd.ccb | 4 | `onBtnInfoCancel` | 采用 Box2d 高清版 |
| Looters | 960x640 | UI_Map_hd.ccb | 30 | `onBtnShop`、`onBtnPVP`、未绑定、未绑定、未绑定、`onBtnUpdate`、`onBtnInfo`、`onBtnRecruiting`、`onUpSoldiers`、`onMagic` | 采用 Box2d 高清版 |
| Looters | 960x640 | UI_PVP_Map_hd.ccb | 29 | `onEnd`、`onNext`、`onHome` | 采用 Box2d 高清版 |
| Looters | 960x640 | UI_PvpAndPve_hd.ccb | 5 | `onBtuPVP`、`onBtnPVE`、`onBtnPVPCancel` | 采用 Box2d 高清版 |
| Looters | 960x640 | UI_Settlement_hd.ccb | 3 | `onHome` | 沿用高清 [Over](../verification/victory.jpg) |
| Looters | 960x640 | UI_Shop_hd.ccb | 4 | `onBtnNextShop`、`onBtnClosedShop` | 采用 Box2d 高清版 |

## 操作差异

- [界面适配](../src/builder.ts) 和 [交互层](../src/hud.ts) 使用原布局、帧、锚点与按钮。输入框、动态列表、引导和窄屏按钮有调整，未做原客户端逐像素对照。
- [本机账号](../src/online.ts) 支持注册、登录、重连。onSina 未接第三方服务。游戏内资源兑换使用已有宝石，不接支付。
- Mail_Item 可查看回放和普通复仇。原 C++ 的 onDepthRevenge 是空函数，未增加深度复仇规则。onNext 在普通匹配投兵前可用，换人失败时保留目标与金币。
- 触屏界面另见 [村庄](../verification/phone.jpg) 和 [防守战报](../verification/tablet-defense.jpg)。这些是带触控的 Chromium 视口。真机仍待验收。

[验收记录](../ACCEPTANCE.md) · [游戏说明](../README.md)
