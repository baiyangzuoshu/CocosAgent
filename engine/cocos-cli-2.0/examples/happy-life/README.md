# 王大爷的幸福生活 · 无编辑器 Web 版

从游戏开始页点「开始游戏」，跟随王大爷建田、种植、收麦、做馒头、送货和升级主房。游戏从本地资源启动，用浏览器本地存储保存进度。切换浏览器配置、域名或端口会使用另一份存档。自动化测试使用独立浏览器环境。

## 试玩

在 `engine/cocos-cli-2.0` 下执行。已构建时可跳过第一条命令。

```powershell
.\cocos.cmd build web --project examples/happy-life
node examples/happy-life/tests/preview.mjs
```

打开 [本机试玩](http://127.0.0.1:7479/)。[试玩服务](tests/preview.mjs)仅读取构建清单中的文件，按 Ctrl+C 停止。也可双击 `examples/happy-life/dist/web/standalone.html` 断网运行。多文件包应通过 HTTP 打开。默认优先 WebGL，Canvas 可在地址后追加 `?renderer=canvas`。

## 开发与验收

```powershell
.\cocos.cmd doctor --project examples/happy-life
.\cocos.cmd scene validate --project examples/happy-life
.\cocos.cmd asset analyze --project examples/happy-life
.\cocos.cmd dev --project examples/happy-life --port 0
```

[入口](src/main.ts)注册场景和组件。[启动适配](src/launch.ts)提供场景切换和资源加载。修改 [TSX 场景](src/views/scene) 与[游戏脚本](src/game/TypeScripr)即可迭代，不依赖原工程路径、编辑器或导入缓存。构建仍需 CLI 和 2.4.15 本地 Web 引擎。

```powershell
.\cocos.cmd test --project examples/happy-life
.\cocos.cmd test --project examples/happy-life --rounds 1 --renderer webgl
.\cocos.cmd test --project examples/happy-life --rounds 8 --renderer webgl
.\cocos.cmd test --project examples/happy-life --rounds 16 --renderer webgl
.\cocos.cmd test --project examples/happy-life --rounds 21 --renderer webgl
```

[启动测试](tests/play.mjs)检查三种运行方式、独立页面和预制件实例。每次调用都使用隔离的新档。

- `--rounds 1` 跑[新手引导](tests/rounds.mjs)，核对库存、奖励、成就、主房首次升级与刷新存档。
- `--rounds 8` 在同一新档完成引导和[连续经营](tests/progression.mjs)，每次主房升级记作一轮。从存档等级 0 升到 8，界面显示从 Lv.1 到 Lv.9。验证母鸡场、公交站、小卖部、物流中心、果园及外出交易。城市事件和报价由游戏随机生成，测试会离开缺货的出售事件，遇到第一笔可采购的订单后买入、回家、普通卸货，并在卸货前后各刷新一次。
- `--rounds 16` 继续建垃圾站、刷新回收订单、养鲫鱼、种玫瑰并普通收获。主房存档等级 16（界面 Lv.17）时确认食堂仍锁定，刷新重进核对建筑、订单与库存。
- `--rounds 21` 包含前 16 轮，随后收取鸡蛋和西红柿。主房存档等级 21（界面 Lv.22）时建食堂，按[原版配方](src/game/TypeScripr/Model/M_config/BasicsConfig.ts)做西红柿鸡蛋汤，等待自然出餐并检查读档。

查看测试输出的 `.cocos/rounds-*/report.md` 可按轮查看截图、现金、建造开销、订单金额与车载数量。[生产测试](tests/production.mjs)通过鼠标点击、拖动和游戏内宝石加速推进。测试只读存档作断言，不调整时钟，也不领取广告奖励。结果见[验收记录](ACCEPTANCE.md)。

## 经营闭环与长测

在 CLI 根目录用以下命令运行。每次启动单独的浏览器环境，试玩存档不受影响。运行期间保持机器唤醒，尽量避免同时运行其他浏览器测试。

```powershell
$game = 'examples/happy-life'
.\cocos.cmd agent list --project $game
.\cocos.cmd agent verify --project $game --task market --json
.\cocos.cmd agent verify --project $game --task soak --json
```

- [外出买卖](tests/market.mjs)对应 `test --rounds 8 --scenario market`。按需求种植四种作物，允许按游戏提示少带货出发。对照报价核算买卖双方的现金及货物变化，走到第 13 段等待自动返程，普通卸货并刷新核对。随机路线可能需要多趟。
- [持续经营](tests/operations.mjs)对应 `test --rounds 21 --soak 30`。先完成 21 轮升级和出餐，再按实际时间另跑至少 30 分钟。升级公交站、待顾客用餐、领取食堂收入、养鱼、收垃圾、同类配对入桶及兑换建材。每分钟左右核对关键存档，结束后刷新并检查仓库、建筑、垃圾站和食堂。
- [项目工作流](.agents/hooks/workflow.json)还提供 `migrate`、`web`、`rounds` 和 `saves`。成功后查看 `.cocos/accept-*/acceptance.json` 中的 `browser` 路径。连续测试报告旁的 `soak.svg` 展示帧率和 JS 堆曲线。长测和外出实测数据见[经营验收记录](ACCEPTANCE.md#经营闭环与-30-分钟长测)。

可另用 `node examples/happy-life/tests/recycling.cjs` 快速核对原始回收脚本对四类、24 种垃圾的处理。这个隔离测试不启动浏览器，不修改游戏存档。

## 迁移来源

工程由 [Creator 2.4 迁移器](../../docs/11-creator2-migration.md)生成，另补充本示例的测试和试玩脚本。源目录标注 2.4.13，实际 `project.json` 写的是 2.4.15。[迁移清单](inventory.json)列出了各视图、组件、资源和重名警告。原脚本 `V_StorageRoomPre`、`V_ChengJiuPre` 各有一份 ` - 001` 副本，迁移时分开注册，避免旧副本占用正式类名。

本地 Web 验证使用原工程提供的素材、脚本和音频。未接入原生平台 SDK、广告服务和热更新，也没有对外发布。
