# 战棋三国 · 本地验收

[直接打开离线单文件](dist/web/standalone.html) · [运行与重建](README.md) · [原始配置覆盖统计](inventory.json)

本机使用 Windows、Node 24.15、cocos-cli-2.0 本地版 0.12.0、Cocos Creator 2.4.15 Web 和 Playwright 1.65.2 自带的 Chromium 159。浏览器使用独立存储，未连接原服。下列报告与截图保存在工程的 `.cocos` 目录。

## 浏览器

| 检查 | 实测结果 | 证据 |
| --- | --- | --- |
| 开发版选主公 | 两个独立页面启动。操作页从登录切换到选主公，对照页保持未点击状态，遮挡检查通过。 | [CLI 验收](.cocos/accept-78eKK6/acceptance.json) · [选主公](.cocos/run-2Qsyu9/0-after.png) |
| 发布版三种运行方式 | Canvas、WebGL 和断网单文件分别从新档开始。手动点击刘备和拦路贼，首战三星，卢植入队，下一战为 101。铜钱从 1500 增至 1520，商店购买后为 1470。断网模式只请求两个页面各自的本地 HTML。 | [CLI 验收](.cocos/accept-pwWhEA/acceptance.json) · [逐模式报告](.cocos/test-QIaW4l/report.json) · [离线战场](.cocos/test-QIaW4l/offline-selection.png) |
| 城内操作 | Canvas 额外检查签到后重复领取无效、每日任务发奖、经验池升级、穿戴武器、强化、免费聚将、购买补给和扫荡。 | [签到](.cocos/test-QIaW4l/canvas-calendar.png) · [每日任务](.cocos/test-QIaW4l/canvas-daily.png) · [锻造](.cocos/test-QIaW4l/canvas-forge.png) |
| 连续六战 | 刘备新档，使用自动战斗，依次通过 100、101、213、217、105、106。第二战出征后刷新，核对部队、回合及粮草。第六战结算后刷新，核对关卡、胜场、货币、武将、星数和背包。 | [六战报告](.cocos/rounds-tvxmOs/report.md) · [第二战结算](.cocos/rounds-tvxmOs/02-win.png) |
| 典韦入队 | 从新档连过前六战，再从商店买肉干。第七战 112 用 10 次移动待命、5 次用药、7 次策略、7 次攻击和一次自动战斗完成。两星通关，典韦入队，读档后下一战为 104。 | [七战报告](.cocos/rounds-0UT16L/report.md) · [战场使用道具](.cocos/rounds-0UT16L/07-extra-provisions.png) · [护送操作](tests/escort.mjs) |
| 八战连续回归 | 重新从刘备新档打到第八战。第 112 战在结算前核对肉干消耗，第 104 战三星获胜。刷新后确认下一战 116，典韦和此前入队的武将均保留。 | [八战报告](.cocos/rounds-mWqyNx/report.md) · [典韦入队](.cocos/rounds-mWqyNx/07-win.png) · [最终读档](.cocos/rounds-mWqyNx/08-win.png) |

用 `node tools/cli.cjs test --project examples/zhanqi-sanguo --rounds 8 --renderer webgl` 复跑上述八战。生成的 [Web 清单](dist/web/manifest.json) 与以上五份报告对应同一构建，清单文件 SHA-256 为 `85be5bc91a8452e5f63c2ed87c569a2f2cc5507e2be9486f7e50cdf63efa6b4a`。

## 逻辑与资源

- [模拟报告](.cocos/simulation/report.json) 记录 918 个战役开局的地图、存活单位、生命值和移动检查。为覆盖出阵条件，遍历开局使用内存中的扩展阵容。912 个开局还进行了战场快照往返比对。另有 6 个开局正在等待剧情选择，未保存未决选项。第 442 战两项选择会得到不同的胜利目标。
- 通过 141 条策略配置校验了引用的 105 组动画时间线和帧资源。未逐帧对照原客户端。
- 三位主公分别从新档开始的纯逻辑自动战斗都通过了前六战。第七战全自动时三条路线均因典韦撤退而失败。浏览器验证的刘备路线使用了布阵、站位和补给，具体步骤见 [典韦一战的打法](README.md#典韦一战的打法)。
- 原表共 923 条战役配置，其中 395 条主线全数导入。两份原始 ZIP 缺少试炼的 S72019 和 S72020、军团的 S1100 和 S1101。受影响的战役号为 72091、72096、72098、1100、1101。已导入的 918 条配置共用 258 张地形。

## 尚未覆盖

其余关卡没有逐关通关。部分战役的脚本可能需要原服动态派兵，开局可以创建部队不代表所有后续事件可达。自动战斗、数值和界面同原版仍有差异。军团、城战等入口为本地场景。未做生产账号、实时对战、充值、原生包和真机验收。
