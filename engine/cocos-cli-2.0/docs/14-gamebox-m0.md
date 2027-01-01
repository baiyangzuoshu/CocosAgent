# GameBox M0 共享引擎与动态 Bundle 加载

[返回总体架构设计](13-gamebox-architecture.md) · [编译实验](../research/gamebox-m0/build.mjs) · [TSX 大厅](../research/gamebox-m0/lobby.tsx) · [实验宿主](../research/gamebox-m0/host.js) · [浏览器验收](../research/gamebox-m0/verify.mjs) · [本轮数据摘要](../research/gamebox-m0/baseline.json)

**结论　可以进入 M1 的双目标编译开发。** 在 Windows 桌面 Chromium 的 WebGL 路径上，一个 Cocos 2.4.15 引擎可以持续持有画布和渲染上下文，按需装入两款游戏的入口、清单和业务纹理，切换场景并回收会话。必须把引擎启动、代码注册、实例创建和资源销毁分开。首版可继续采用 GB-01 至 GB-04 的路线。

这项结论适用于本机可信包。两个示例已通过临时适配，现有独立版仍按原流程编译。M0 没有向 CLI 添加 `build bundle` 或 `box` 命令，也没有完成面向任意工程的迁移器。当前命令见 [CLI 入口](../tools/cli.cjs)。

> **M1 更新**　本文保留 M0 当时的代码路径、行号、临时适配与测量结果，`baseline.json` 仍是 M0 的记录。现有研究宿主已改为消费 [M1 正式构建目标](15-gamebox-m1.md)。下方命令现在直接调用编译器，输出在 `.local/gamebox-m1/`。追加 `--dist` 可从两个示例的磁盘产物复验。重新生成 M0 时的源码副本与文本替换不再属于复验步骤。

## 1. 复验入口与范围

在 `engine/cocos-cli-2.0` 目录运行。需要本机已有的 2.4.15 引擎文件、TypeScript、Rollup、Playwright 与对应 Chromium。先核对开发环境，任一项目的版本或引擎摘要不符都应停止。

```powershell
node tools/cli.cjs doctor --project examples/honey-guard
node tools/cli.cjs doctor --project examples/car
node research/gamebox-m0/verify.mjs
node research/gamebox-m0/verify.mjs --cycles 100
```

- 默认执行故障验证和三次成功进入。`--cycles 100` 在同一页面追加 100 次真实游戏首屏往返。完成两项环境检查后可直接运行完整命令。
- `.local/gamebox-m0/smoke/` 存短测试，`.local/gamebox-m0/full/` 存 100 次回归。成功生成 `report.json`，运行期失败生成 `failed.json` 并返回非零退出码。以本次命令退出状态和输出的报告路径为准。保留大厅、失败重试、战斗、发车、胜利、恢复六张截图。
- 使用 [CLI 环回服务](../tools/server.cjs) 的随机端口和全新浏览器上下文。浏览器只允许连接本次本机服务。复用[菜王测试回包](../examples/car/tests/fixtures.mjs)在 Playwright 进程内应答指定接口，阻止其余外联。测试不写进度、不修改引擎时钟、不跳过战斗或结算。
- 浏览器以 SwiftShader 执行 WebGL。源码证据来自 [2.4.15 快照](../../2.4.15engine/package.json)，运行证据来自两个项目共同锁定的本地 `m0/dist/cocos2d-js.js`。本轮没有从快照重建引擎。SHA-256 为 `5b82ce1f569ac46b554e1e05ddee81dda7a2128c5eaf591323182d3c9da2574c`。
- 现场版本为 CLI 0.12.0、Node.js 24.15.0、TypeScript 6.0.3、Rollup 4.60.2、Playwright 1.65.2、Chromium 159.0.8154.6。许可与再分发范围见 [README](../README.md)。

## 2. 2.4.15 的加载和缓存

```text
卡片点击 → 锁定 id、版本和会话号 → loadBundle(绝对包 URL)
  ├─ bundles 命中末段名称 → 异步返回现有包
  └─ 未命中 → loadRemote → downloader 同时请求 config.json 与 index.js
                ├─ 配置 → 解析 UUID、类型、路径、版本与依赖
                └─ 脚本 → 按 (id, version) 注册工厂
            → 两路均结束且成功 → factory 初始化 Bundle
            → 校验包名与工厂 → bundle.load('game', cc.JsonAsset)
            → 核对描述与会话 → 每次创建实例 → 加载纹理 → 运行场景
```

| 源码依据 | 可观察行为 | GameBox 约束 |
| --- | --- | --- |
| [CCAssetManager.js L694–706](../../2.4.15engine/cocos2d/core/asset-manager/CCAssetManager.js#L694) | 先用 `cc.path.basename(nameOrUrl)` 查 `bundles`，命中直接返回 | 路径末段等于包名。现有同名包仍在时，即使换目录或传新版本也不能保证换包 |
| [downloader.js L79–109](../../2.4.15engine/cocos2d/core/asset-manager/downloader.js#L79) | 不符合 URL 规则时改写为 `assets/<包名>`。版本参数改变配置和脚本文件名。两路并发，计数到 2 再回调 | 本机使用 `location.origin + '/v1/' + id`。版本放父目录。任一请求失败都不得创建会话 |
| [download-script.js L28–66](../../2.4.15engine/cocos2d/core/asset-manager/download-script.js#L28) | 成功后删除脚本元素并记录 `downloaded[url]`。以后同 URL 可直接成功返回 | `removeBundle` 不清除脚本执行记录。正常进出保留工厂、销毁实例。版本内容有变必须换入口 URL |
| [factory.js L69–112](../../2.4.15engine/cocos2d/core/asset-manager/factory.js#L69) | 用配置中的 `data.name` 查询和创建 Bundle。工厂的通用资产缓存只接收 `cc.Asset` 实例 | 包名、目录末段、工厂键与游戏描述必须对应。构建前拒绝伪装成已有包的配置，避免清理时误伤宿主 |
| [utilities.js L34–99](../../2.4.15engine/cocos2d/core/asset-manager/utilities.js#L34) 与 [config.js L53–99](../../2.4.15engine/cocos2d/core/asset-manager/config.js#L53) | `debug === false` 时路径表使用 UUID 与类型的数字索引。另一分支按 UUID 字符串映射 | 不混用两种表结构。配置经解析会原地修改，重试需使用新读取的配置 |
| [bundle.js L189–191](../../2.4.15engine/cocos2d/core/asset-manager/bundle.js#L189) 与 [urlTransformer.js L143–180](../../2.4.15engine/cocos2d/core/asset-manager/urlTransformer.js#L143) | 按包名、路径、类型定位 UUID，组装 `import` 或 `native` 地址，前两位作子目录 | 每个游戏的 UUID 独立。包入口版本和单项资源版本是不同字段，必须由同一份构建清单约束 |

**关键故障已经复现。** 首次点击《蜜林守卫》时，让真实配置请求返回一次 404，并对 Bundle 请求设置 `maxRetryCount:0`。脚本成功执行一次，包表仍为空，工厂没有启动游戏。大厅显示重试提示。再次点击后配置读取成功，入口脚本无需重跑。平台应该把注册视为候选状态，直到配置和清单均通过才允许实例化。对未来的远端包，执行前的来源和完整性核验必须位于 `loadBundle` 之前。

**同名和迟到回调使用独立小包验证。** 保留 `/v1/check` 时加载 `/v2/check` 返回同一个对象。释放旧包后再加载，才得到新对象和新工厂。另一次在异步返回前递增会话号，过期结果只被回收。这里的切换被串行化。生产实现需要按加载请求记录所有者，禁止过期回调卸载新会话已经接管的同名包。

## 3. 从现有编译器到实验包

| 层次 | 现有实现 | M0 的处理 |
| --- | --- | --- |
| 类型与入口 | [compiler.cjs L25–102](../tools/compiler.cjs#L25) 限定单个 `src/main.ts(x)`，建立项目内模块表并映射 TSX 运行时 | 用每个示例的原配置和类型声明，在唯一临时目录中复制源码和同版运行时。重新执行类型检查 |
| 打包 | [compiler.cjs L104–177](../tools/compiler.cjs#L104) 默认生成 Rollup IIFE，`split` 分支输出保留模块的 ES 文件 | [build.mjs](../research/gamebox-m0/build.mjs) 使用原 `compile` 生成发布 IIFE，封装进带版本工厂。拒绝二次启动与开发桥。`split` 本身不生成原生配置 |
| 完整性 | [build.cjs L30–94](../tools/build.cjs#L30) 的 `prepare` 输出独立页、引擎、脚本、媒体、单文件与摘要 | 先在内存独立构建两份 Web 版并对比引擎字节。只把一份引擎挂在宿主页。目录和媒体从已有构建获取 |
| 渲染 | [start.ts L54–129](../packages/runtime/web/start.ts#L54) 将一次性引擎启动和逐场景创建相连 | 启动器只执行一次。宿主复用 `enter`，只安装一次公共 WebGL 材质。子游戏只上交场景、适配选项和挂载方法 |
| 业务 UI | [view-game.ts L16–44](../packages/runtime/web/view-game.ts#L16) 调用资源准备、实例化、控制器、`setup` | 保留两款游戏的真实控制器和玩法。每次执行新实例的 IIFE，隔离模块单例。共用的是引擎，部分 TSX 和目录代码仍分别编译进游戏 |

适配采用有匹配断言的临时源码替换，完成后清理副本。正式 M1 应在编译器提供显式目标和导出契约。生产构建不能依赖查找函数文本或覆盖原项目的 `main.tsx`。

### 3.1 原生导入格式

实验首次把普通 `{ "__type__": "cc.JsonAsset", ... }` 写到导入目录，浏览器在 `lookupClasses` 读取类表时失败。查阅 [deserialize.js L14–34](../../2.4.15engine/cocos2d/core/platform/deserialize.js#L14) 后确认，`CC_BUILD` 直接使用编译格式。`config.json` 的 `debug` 选项与导入数据格式是两个问题。

- [deserialize-compiled.ts L407–457](../../2.4.15engine/cocos2d/core/platform/deserialize-compiled.ts#L407) 定义 v1 文件的 11 个槽位。[普通对象反序列化](../../2.4.15engine/cocos2d/core/platform/deserialize-compiled.ts#L593)按类表、属性掩码和实例数据恢复 `cc.JsonAsset`。本实验的 `game` 是含 ID、版本、设计分辨率与纹理映射的真实资产。
- [自定义对象布局](../../2.4.15engine/cocos2d/core/platform/deserialize-compiled.ts#L997)中，根编号 `~0` 为 `-1`，表示存在原生文件。[CCTexture2D.js L1045–1076](../../2.4.15engine/cocos2d/core/assets/CCTexture2D.js#L1045) 读取扩展名编号，PNG 用 `"0"`，JPG 用 `"1"`。本实验沿用默认采样参数。
- 对 `catalog.frames` 和 `catalog.fonts` 按文件路径去重，用游戏 ID 与路径生成稳定 UUIDv8，构建时检查全局唯一性。`bundle.load` 加载实物纹理，原 [resources.ts](../packages/runtime/web/resources.ts) 继续按裁切、旋转、偏移、原始尺寸和九宫格信息组装精灵帧。进入游戏后检查实际资产表数量、纹理尺寸和对象身份。
- 原生路径覆盖两款游戏的 464 张目录图片。字体文件、声音、配置表、DOM 图片和后续地图仍可走带游戏根地址的 CLI 资源路径。工程的 TSX 视图仍在运行期生成。通用场景、Prefab、Spine 导入、压缩纹理和跨包重定向未验证。

```text
/v1/<id>/
  index.js                         注册工厂，无引擎启动
  config.json                      两种类型、路径与 UUID 表
  import/<前两位>/<uuid>.json      game 或 Texture2D 的编译数据
  native/<前两位>/<uuid>.png|jpg   真实游戏图片
  public/、assets/                  兼容原目录和 Web 面板
```

### 3.2 退出顺序与隔离

[CCDirector.js L401–489](../../2.4.15engine/cocos2d/core/CCDirector.js#L401) 在帧末切换场景。引擎先迁移常驻节点、处理自动释放，再销毁旧场景并执行延迟销毁，随后通知切换、激活新场景、调用完成回调。宿主使用这个回调作为清理旧场景资源的时序依据。原生共享画布和场景内 `cc.Canvas` 组件的寿命不同。

1. 锁定导航并使旧会话号失效。实验沿用游戏自己的准备期检查点，未实现任意游戏的退出保存事务。
2. 恢复大厅屏幕布局，等待大厅场景启动完成，确认旧场景失效。每次返回都核对场景节点数、常驻节点、引擎订阅和调度器。
3. 取消托管计时器和文档事件，停止已登记的音效或音乐，关闭独立 AudioContext，释放当前游戏资源目录和字体。清理只针对所属游戏。
4. [CCAsset.js L311–314](../../2.4.15engine/cocos2d/core/assets/CCAsset.js#L311) 的 `decRef(false)` 只减引用。包纹理先由目录减引用，断言使用者归零。CLI 手工创建的控件纹理和无 UUID 对象另行记录归属。仅对独占且零引用的对象补充销毁。[releaseManager.js L199–235](../../2.4.15engine/cocos2d/core/asset-manager/releaseManager.js#L199) 的延迟回收队列按 UUID 索引，多个空 UUID 对象不能靠这个键区分。
5. [bundle.releaseAll()](../../2.4.15engine/cocos2d/core/asset-manager/bundle.js#L270) 对表内无重定向的资产执行强制释放。[removeBundle()](../../2.4.15engine/cocos2d/core/asset-manager/CCAssetManager.js#L410) 仅销毁配置并移除包。顺序固定，先核对独占权，再释放，再移除。等待两个浏览器动画帧后检查 UUID 缓存和对象有效性，最后解锁导航。

实验仅允许一个前台会话。存档放入 `m0/local/guest/<id>/`，不会读取独立版的原键。DOM 样式随会话移除，平台按钮占用独立的 46 个 CSS 像素顶栏，测试检查按钮底边不超过游戏画布顶边。该实验覆盖两种桌面视口，尚未验证真机异形屏、横竖屏旋转和软键盘行为。

## 4. 浏览器实测

### 4.1 一次完整跨游戏流程

| 操作 | 观测与判定 |
| --- | --- |
| 启动大厅 | 设计尺寸 750 × 1000，初始场景 9 个节点。未点击前没有请求子游戏。大厅使用 TSX 和真实 Cocos 按钮 |
| 版本、取消、加载失败 | 先用 `check` 小包核对同名缓存、换包、过期回调。再对真实游戏注入 1 次配置 404，保留大厅，点同一卡片恢复 |
| 进入[蜜林守卫](../examples/honey-guard/src/main.tsx#L38) | 420 × 747 视口，设计尺寸 750 × 1334。初始 205 金币，在 `Pad4` 放置火菇炮，余 85。点迎战进入 1 / 5，等待敌人出现后点平台返回。存档为已付体力、体力 18、已过 0 波 |
| 进入[谁是菜王](../examples/car/src/main.tsx) | 1067 × 600 视口，设计基准 1334 × 750，实际适配高度约 750.29。通过界面登录，按引导点击四辆车。出现 `UIWin`，本地捕获 `login → stage/play → stage/result`，唯一一次结算为 `win=1` |
| 重进蜜林守卫 | 从游戏自身主页进入战斗，显示 0 / 5，火菇炮存在，金币 85。再次迎战进入第一波，游戏关卡、塔位、金币、体力、已付标志与原检查点一致 |
| 退出到大厅 | 全程 1 次主文档导航、1 份引擎文件、1 次 `assetManager.init`、1 次 `cc.game.run`、1 个主 Canvas、同一 WebGL 对象，未使用 iframe。浏览器未发生意外外联或未处理错误 |
| 独立 Web 对照 | 另用全新浏览器上下文运行未适配的两份 `prepare` 输出。蜜林点击出发后金币显示 205，菜王到登录按钮。两页均无 `boxM0`，引擎版本与对应脚本摘要一致。该对照在盒子回归之外单独执行 |

平台返回与游戏自带的“回大厅”分离。这里恢复到波次开始前的准备状态，不保留波内敌人和投射物。菜王仅验证本地模拟的第 1 关，未实现本地游客自动登录、跨局续玩或真实服务端结算。

### 4.2 100 次交替进出

完整流程包含 3 次成功进入。随后在原页面交替加载菜王登录页与蜜林主页各 50 次，逐次等待首个可操作节点并点击平台返回。合计蜜林 52 次、菜王 51 次。100 次循环只做进出，完整菜王对局为 1 局。

| 指标 | 本轮数据 | 验收含义 |
| --- | --- | --- |
| 业务包入口 | 蜜林和菜王分别注册 1 次，分别创建 52、51 个实例 | 注册频率与会话次数独立 |
| 包配置 | 蜜林 53 次，包含预期的 404。菜王 51 次 | 移除后重进重新读取配置，入口脚本仍复用 |
| 原生资产 | 103 份 JsonAsset。蜜林每次 84 张、菜王每次 380 张 Texture2D。累计 23,748 张纹理加载与释放逐项匹配 | `52 × 84 + 51 × 380 = 23748`。每次均验证包与资产表回到启动基线 |
| 网络请求 | 23,851 次 import，23,748 次 native | 两条路径独立计数，当前本机服务使用 no-store，未验证持久缓存命中 |
| 自建资源 | 1,133 张 CLI 控件纹理，离场后仍有效的数量为 0 | 与原生业务纹理分账，按实例归属回收 |
| 场景和订阅 | 每次返回 9 个节点、0 个常驻节点、5 个游戏订阅、2 个导演订阅 | 引擎定时器目标、活动音频 ID、已挂载游戏字体和资产表均回到 0 |
| 计时和声音 | 托管的未完成超时任务为 0。蜜林创建的 2 个 AudioContext 均已关闭 | 仅覆盖经过研究适配的调用与已跑路径 |
| WebGL | 启动后记录 27,426 次纹理创建、27,421 次显式删除，差值 5 | 各次回大厅采样中，仍有效的这 5 个句柄与当前大厅 5 个 `cc.Label` 的底层纹理逐一对应 |
| 进入耗时 | 蜜林中位数 578 ms、P95 597 ms。菜王中位数 2520 ms、P95 2576 ms | 每款各取 50 次，P95 取升序第 48 个值。从自动化定位卡片开始，到首屏节点和断言检查结束。含本机请求、转译后代码执行、渲染和测试通信开销 |

**内存采样**　使用 Chromium DevTools Protocol 的 `HeapProfiler.collectGarbage` 主动回收后读取 `JSHeapUsedSize` 和 DOM 计数。单位为 MiB。使用弱引用检查已退出会话和场景。纹理计数从初次大厅启动后开始，观察 `createTexture` 与 `deleteTexture`，不持有纹理强引用。通过 [CCLabel.js](../../2.4.15engine/cocos2d/core/components/CCLabel.js#L765) 中的文字贴图与 [WebGL 纹理对象](../../2.4.15engine/cocos2d/renderer/gfx/texture-2d.js#L24) 比较身份。

| 采样点 | JS 堆 | DOM 节点 | JS 监听器 | 存活旧会话 / 旧场景 | 新建后仍有效 GL 纹理 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 刚启动 | 7.35 | 40 | 37 | 0 / 0 | 0 |
| 首次失败 | 8.25 | 43 | 50 | 0 / 0 | 0 |
| 首次退出蜜林 | 9.72 | 70 | 50 | 0 / 0 | 5 |
| 首次退出菜王 | 13.67 | 90 | 51 | 0 / 0 | 5 |
| 完成跨游戏流程 | 13.93 | 90 | 51 | 0 / 0 | 5 |
| 循环 1 | 14.73 | 90 | 51 | 0 / 0 | 5 |
| 循环 10 | 15.26 | 90 | 51 | 0 / 0 | 5 |
| 循环 20 | 17.55 | 90 | 51 | 0 / 0 | 5 |
| 循环 50 | 17.70 | 90 | 51 | 0 / 0 | 5 |
| 循环 100 | 17.97 | 90 | 51 | 0 / 0 | 5 |

首次进入各游戏后浏览器和应用都会保留部分对象，工厂注册表与测试弱引用记录也在页面上。第 20 到 100 次回收后的堆增加约 0.42 MiB。已监控的场景、会话和原生纹理没有按进出次数积累，剩余堆变化尚未完整归因。JS 堆数据不代表进程总内存或真实设备显存。对真实设备、数小时会话、多版本更新和异常中断仍需独立验证。

## 5. 对后续 AI 开发的约束

**M1 先做最小可发布的编译目标。** 按以下顺序实现并逐项对照[决策表](13-gamebox-architecture.md)。

1. 在 [compiler.cjs](../tools/compiler.cjs) 的入口解析处区分 Web 启动器和 Bundle 工厂，提取共享的类型检查与 TSX 转译。以同一份业务源码同时产出两种目标。避免继续使用研究副本中的文本替换，禁止把临时 `sessionM0`、诊断按钮和测试回包带入发布。
2. 独立实现 2.4.15 Bundle 配置、JsonAsset 和 Texture2D 写入器。锁定格式样本，校验路径、重复 UUID、保留包名、依赖关系、脚本内容及引擎版本。构建结果包含尺寸与逐文件摘要，复验必须经真实 `bundle.load`。
3. 将 [start.ts](../packages/runtime/web/start.ts) 拆成宿主一次性启动与可重复场景挂载。让目录使用显式的 URL 与纹理提供方，分离共享、会话独占和外部借用资源。把 `build web` 作为回归目标，留住原有单文件能力。
4. 将本实验作为对照。先替换实验构建器，保留同样的游戏流程、故障注入和资源断言。双构建通过后再收敛 M2 的 `GameContext`、异步取消、声音和存档服务。

**仍需专门验证的风险**

- `index.js` 脚本缓存可能跨多个版本常驻。不能靠 `removeBundle` 回收代码。后续测试应覆盖大量版本、脚本求值异常、清单和入口不匹配及会话排空后的版本淘汰。
- 同页的全局类表、常驻节点、Web 监听器和 SDK 单例会跨游戏。当前样例未穷尽同名 `ccclass`、共享依赖、子游戏内部切场景、并发取消或资源半加载失败。需要在 M2 增加故障注入和按对象归属的审计。
- 每张图片目前有独立导入文件和原生请求。后续对比合并导入、按视图加载和带版本的本地缓存时，应保留首屏、释放及错误回退指标。远端增量升级、签发、回滚和来源校验另行设计。
- 尚未验收另外三款游戏、完整响应式大厅、自动发现发布、真机、小游戏、原生平台、生产账号与在线服务。开发和发布授权仍按 CLI 说明单独核实。
