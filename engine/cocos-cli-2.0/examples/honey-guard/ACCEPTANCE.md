# 蜜林守卫 · 大厅、养成与六章战役验收

Windows 本机，Cocos 2.4.15 Web，cocos-cli-2.0，Chromium 159.0.8154.6。发布包清单 SHA-256 为 `bea9415691457998fe701898754b8d10785e06e76a07de0fef22bee4c4a04642`。以下报告均位于本机 `.cocos/`，测试使用隔离浏览器上下文，未读取玩家的试玩存档。

## 从大厅到首胜

[触控流程与 24 张截图清单](.cocos/village-PbljtO/report.json) · [大厅](.cocos/village-PbljtO/01-lobby.png) · [结算](.cocos/village-PbljtO/24-stats.png)

| 阶段 | 经过界面验证的行为 | 现场记录 |
| --- | --- | --- |
| M1 大厅 | 修改昵称与头像，查看体力，打开宝箱、使用花露饮，切换页面并重载 | [资料](.cocos/village-PbljtO/02-profile.png) · [背包](.cocos/village-PbljtO/05-bag.png) |
| M2 英雄 | 一次单抽、一次十连，核对券数、传奇、碎片与新英雄。交换阵容后培养栗栗，等级、技能、星级均提升至 2 | [十连](.cocos/village-PbljtO/08-draw.png) · [阵容](.cocos/village-PbljtO/09-heroes.png) · [培养](.cocos/village-PbljtO/10-training.png) |
| M3 战斗 | 首关召唤三位英雄，合成一次，激活蒸汽爆裂，强化伤害。准备阶段和首波中分别刷新，核对花粉、阶数、体力。第一关满血击退 52 只 | [召唤](.cocos/village-PbljtO/22-summon.png) · [战场](.cocos/village-PbljtO/23-battle.png) |
| M4 工坊 | 查看词条，强化、穿戴和卸下，核对朝阳套装生效，二次确认分解，锻造月露饰品，升一级琥珀圣杯 | [装备](.cocos/village-PbljtO/11-gear.png) · [套装](.cocos/village-PbljtO/12-smith.png) · [圣物](.cocos/village-PbljtO/13-relic.png) |
| M5 经济 | 签到一次后禁用按钮，购买花蜜直至售罄。领取每日和长期奖励。首波扣体力后刷新，未重复扣除，首胜返还 | [签到](.cocos/village-PbljtO/04-calendar.png) · [商店](.cocos/village-PbljtO/14-shop.png) · [任务](.cocos/village-PbljtO/15-jobs.png) |
| M6 产品 | 跳过和重启指引、推进教学，红点跟随领取状态变化，查看图鉴、切换音效和检查存档，重载后查看首关战报并进入第二关 | [引导](.cocos/village-PbljtO/03-guide.png) · [图鉴](.cocos/village-PbljtO/16-book.png) · [战报](.cocos/village-PbljtO/24-stats.png) |
| M7 本机 SDK | 免费礼包、模拟支付确认、取消、失败、刷新取消待处理订单，模拟广告取消及观看完毕发奖 | [礼包](.cocos/village-PbljtO/18-gift.png) · [支付](.cocos/village-PbljtO/19-payment.png) · [广告](.cocos/village-PbljtO/20-ad.png) · [订单](.cocos/village-PbljtO/21-orders.png) |

本次模拟广告从触发到领取共 6.84 秒，5 秒前领取按钮禁用。取消广告不增加领取次数。萌芽礼包成功发放 120 蜜晶，取消、失败和刷新中断未增加余额。测试拦截外部请求，未接真实广告与支付，不产生扣款。

[玩家规则测试](tests/player.cjs)单独检查八日签到循环、体力自然恢复和上限、限购与每日刷新、保底与重复碎片、三套装备、四种合击、重复通关收益、订单校验以及切到后台暂停计时。跨日、后台计时和异常回执采用纯逻辑参数验证，未更改浏览器时钟。测试覆盖音效设置和存档，未作人工听感验证。

## 六章战役

[逐关报告](.cocos/rounds-8GwExW/report.md) · [完整回执](.cocos/rounds-8GwExW/report.json) · [工作流验收](.cocos/accept-9KnQnQ/acceptance.json)

同一 WebGL 页面从大厅出发，使用游戏内 12 倍速，按原有防御塔布防依次通过 60 关，全程不依赖抽卡、英雄或礼包。每波校验金币、布防、战斗按钮和存档。开战前设置观察条件，同一帧核对首领贴图和血条。每关核对关名、波数、击退、生命、星数、战报、首胜计数、体力和进度。

| 章节 | 关卡 | 波次 | 击退 | 星级 | 现场截图 |
| --- | --- | ---: | ---: | ---: | --- |
| 春芽林地 | 01–10 | 63 | 867 | 30 / 30 | [开局](.cocos/rounds-8GwExW/01-start.png) · [首领](.cocos/rounds-8GwExW/10-extra-boss.png) · [结算](.cocos/rounds-8GwExW/10-win.png) |
| 翡翠竹海 | 11–20 | 62 | 848 | 30 / 30 | [开局](.cocos/rounds-8GwExW/11-start.png) · [首领](.cocos/rounds-8GwExW/20-extra-boss.png) · [结算](.cocos/rounds-8GwExW/20-win.png) |
| 赤沙古道 | 21–30 | 62 | 915 | 30 / 30 | [开局](.cocos/rounds-8GwExW/21-start.png) · [首领](.cocos/rounds-8GwExW/30-extra-boss.png) · [结算](.cocos/rounds-8GwExW/30-win.png) |
| 极光雪岭 | 31–40 | 72 | 1175 | 30 / 30 | [开局](.cocos/rounds-8GwExW/31-start.png) · [首领](.cocos/rounds-8GwExW/40-extra-boss.png) · [结算](.cocos/rounds-8GwExW/40-win.png) |
| 樱雨花乡 | 41–50 | 72 | 1253 | 30 / 30 | [开局](.cocos/rounds-8GwExW/41-start.png) · [首领](.cocos/rounds-8GwExW/50-extra-boss.png) · [结算](.cocos/rounds-8GwExW/50-win.png) |
| 永夜星谷 | 51–60 | 73 | 1271 | 30 / 30 | [开局](.cocos/rounds-8GwExW/51-start.png) · [首领](.cocos/rounds-8GwExW/60-extra-boss.png) · [结算](.cocos/rounds-8GwExW/60-win.png) |
| 合计 | 60 | 404 | 6329 | 180 / 180 | [终关战场](.cocos/rounds-8GwExW/60-start.png) |

60 关均以 10 点生命通关，留存 186 张战役截图。最终进度游标 61 代表战役全部完成。[战斗规则测试](tests/rules.cjs)另行检查 60 条路线、66 次首领出场、破甲、冲刺、减速、治疗、三关旧存档迁移和 404 波的逐波读档结果。

## 多模式与输入

- [开发版](.cocos/run-K2WUkL/report.json)在 WebGL 下通过 17 步点击、状态、像素及对照页验证，另检查输入遮挡。[工作流验收](.cocos/accept-80ZZhH/acceptance.json)
- [发布包](.cocos/test-GZnkyb/report.json)在 Canvas、WebGL 和断网单文件中验证英雄详情、模拟支付失败、建塔/升级/出售、暂停、闪电、首尾章切换、第 60 关演练和返回战役。断网模式下主页面和对照页面各只读取了本机 HTML 一次。[离线英雄](.cocos/test-GZnkyb/offline-hero.png) · [离线演练](.cocos/test-GZnkyb/offline-practice.png) · [工作流验收](.cocos/accept-i7eQpg/acceptance.json)
- WebGL 还检查首波中途刷新、[剩余三点生命的波末存档](.cocos/test-GZnkyb/webgl-checkpoint.png)、[失守](.cocos/test-GZnkyb/webgl-lost.png)和重新挑战。
- [触控模拟](.cocos/touch-6rY2f9/report.json)另测第六章直达、触摸布防、交战中演练、返回原战役和横竖屏切换。

全战役连续回归使用 Chromium WebGL，含英雄的实战流程覆盖首关。未在手机真机、微信小游戏、其他浏览器或真实商业平台验收。复跑方法见[运行说明](README.md)。
