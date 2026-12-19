# LevelUp 前 55 讲｜Creator 2.4.15 与 3.8.7 逐课对照

[YoYouFun 课程总纲](https://notes.yoyoufun.cn/002-cocos/进阶课程/LevelUp-课程总纲.html) · [仓库课程入口](../README.md)<br>
[2.4.15 大纲](../learn_2.4cocoscreator/课程大纲.md) · [3.8.7 大纲](../learn_3.8cocoscreator/课程大纲.md)

先看同一道例题，再选版本查实现。课号标题直达 YoYouFun 原文；需要运行实验时，从相应版本的大纲进入。

[节点与组件](#stage-1) · [帧循环](#stage-2) · [对象与资源](#stage-3)<br>
[渲染与绘制](#stage-4) · [性能入门](#stage-5)

> **同题不等于同实现。** 第 09 课里，节点首次请求销毁，2.4.15 返回 `undefined`，3.8.7 返回 `true`。两版都要区分受理和实际清理。

原课以 Creator 2.x 为主。3.8.7 的 L011、L012、L037 分别跟到本版启动入口、`Director.tick` 和 UI 渲染管线。

<a name="stage-1"></a>

## 节点与组件

**01–10**　·　Creator2x Foundation

### [L001 · 为什么 Cocos Creator 开发者必须理解 C++](https://notes.yoyoufun.cn/002-cocos/进阶课程/01_Creator2x_Foundation/L001-为什么CocosCreator开发者必须理解C++.html)

Web 存档能读回，原生包却保存失败，应从哪一层开始查？

- **2.4.15**　[cc.sys 与 jsb.fileUtils 的边界](../learn_2.4cocoscreator/s01_frame_boundary/README.md)
- **3.8.7**　[native.fileUtils 到 Android 的 getFilesDir](../learn_3.8cocoscreator/s01_platform_boundary/README.md)

### [L002 · this.node.x = 100 到底发生了什么](https://notes.yoyoufun.cn/002-cocos/进阶课程/01_Creator2x_Foundation/L002-this.node.x到底发生了什么.html)

同帧改 x、y、旋转和缩放，矩阵算几次？会画四次吗？

- **2.4.15**　[x 直接写入，同值早退](../learn_2.4cocoscreator/s02_position_copy/README.md)
- **3.8.7**　[x 进入 setPosition，向下标记失效](../learn_3.8cocoscreator/s02_position_write/README.md)

### [L003 · 什么是 World Matrix](https://notes.yoyoufun.cn/002-cocos/进阶课程/01_Creator2x_Foundation/L003-什么是WorldMatrix.html)

Panel 的 x 从 100 改成 200，为什么 Button 仍是 30，世界 x 却从 130 变成 230？

- **2.4.15**　[读取时先更新父链，再标记孩子](../learn_2.4cocoscreator/s03_world_matrix/README.md)
- **3.8.7**　[先使后代失效，读取时补算父链](../learn_3.8cocoscreator/s03_world_chain/README.md)

### [L004 · Transform 为什么要分 position、rotation、scale](https://notes.yoyoufun.cn/002-cocos/进阶课程/01_Creator2x_Foundation/L004-Transform为什么要分position_rotation_scale.html)

Panel 在 100，放大两倍，Button 在 30，结果是 130、160 还是 260？

- **2.4.15**　[rotation 的负号、angle 与节点锚点](../learn_2.4cocoscreator/s04_angle_anchor/README.md)
- **3.8.7**　[四元数、setScale 与 UITransform](../learn_3.8cocoscreator/s04_srt_anchor/README.md)

### [L005 · Node 到底是什么，为什么它是 Creator 的核心](https://notes.yoyoufun.cn/002-cocos/进阶课程/01_Creator2x_Foundation/L005-Node到底是什么为什么它是Creator的核心.html)

StartButton 上的 Sprite、Button、脚本与子节点 Icon 分别归谁管理？

- **2.4.15**　[BaseNode 的孩子和组件列表](../learn_2.4cocoscreator/s05_flight_parent/README.md)
- **3.8.7**　[Node 的层级与同节点组件依赖](../learn_3.8cocoscreator/s05_reparent/README.md)

### [L006 · Component 是什么，为什么逻辑要挂在组件上](https://notes.yoyoufun.cn/002-cocos/进阶课程/01_Creator2x_Foundation/L006-Component是什么为什么逻辑要挂在组件上.html)

AvatarNode 必须可见、可点，怎样只停掉旋转？

- **2.4.15**　[cc.Component.enabled 与空 update](../learn_2.4cocoscreator/s06_label_lookup/README.md)
- **3.8.7**　[组件开关与 internalUpdate 登记](../learn_3.8cocoscreator/s06_component_lookup/README.md)

### [L007 · Node 和 Component 为什么要分开](https://notes.yoyoufun.cn/002-cocos/进阶课程/01_Creator2x_Foundation/L007-Node和Component为什么要分开.html)

ShopItem 要显示价格、红点并支持购买，为什么不为每种组合创建子类？

- **2.4.15**　[cc.Class 属性与按钮事件](../learn_2.4cocoscreator/s07_button_routes/README.md)
- **3.8.7**　[装饰器属性与组件组合](../learn_3.8cocoscreator/s07_claim_command/README.md)

### [L008 · onLoad、start、update 到底什么时候执行](https://notes.yoyoufun.cn/002-cocos/进阶课程/01_Creator2x_Foundation/L008-onLoad_start_update到底什么时候执行.html)

面板打开三次，为什么点一次可能触发三次，甚至一次也没有？

- **2.4.15**　[首次加载、启动与事件表查重](../learn_2.4cocoscreator/s08_enable_lifetime/README.md)
- **3.8.7**　[启停、启动标志与回调身份](../learn_3.8cocoscreator/s08_activation_callbacks/README.md)

### [L009 · active、enabled、destroy 的区别](https://notes.yoyoufun.cn/002-cocos/进阶课程/01_Creator2x_Foundation/L009-active_enabled_destroy的区别.html)

ActivityPanel 要收起、停倒计时、禁点击或永久移除，分别改谁？

- **2.4.15**　[节点 destroy 无返回值，子树延迟清理](../learn_2.4cocoscreator/s09_destroy_boundary/README.md)
- **3.8.7**　[节点返回受理结果，区分两种有效性](../learn_3.8cocoscreator/s09_deferred_destroy/README.md)

### [L010 · 阶段复习：从 API 到引擎数据流](https://notes.yoyoufun.cn/002-cocos/进阶课程/01_Creator2x_Foundation/L010-Stage01阶段复习从API到引擎数据流.html)

ActivityButton 禁交互与隐藏有何区别？Panel 关闭时两个脚本还能更新吗？

- **2.4.15**　[从 Node.x 到 RenderFlow，复盘启停](../learn_2.4cocoscreator/s10_invisible_row/README.md)
- **3.8.7**　[从 setPosition 到世界顶点，复盘点击资格](../learn_3.8cocoscreator/s10_board_states/README.md)

<a name="stage-2"></a>

## 游戏启动与帧循环

**11–21**　·　Engine Loop

### [L011 · cc.game 启动后发生了什么](https://notes.yoyoufun.cn/002-cocos/进阶课程/02_Egine_Loop/L011-cc_game_startup.html)

谁让 Child 的 MyScript 每帧把 x 加 10？关闭 Parent 后为何不再移动？

- **2.4.15**　[cc.game.run、prepare 与首场景](../learn_2.4cocoscreator/s11_game_boot/README.md)
- **3.8.7**　[启动模板、game.init、run 与 Pacer](../learn_3.8cocoscreator/s11_pacer_startup/README.md)

### [L012 · Director.mainLoop：一帧到底怎么跑](https://notes.yoyoufun.cn/002-cocos/进阶课程/02_Egine_Loop/L012-Director.mainLoop一帧到底怎么跑.html)

PlayerMove 写位置，FollowCamera 在 lateUpdate 读取，这帧何时清理和绘制？

- **2.4.15**　[mainLoop、Scheduler 与 AFTER_DRAW](../learn_2.4cocoscreator/s12_director_loop/README.md)
- **3.8.7**　[tick、系统后处理与 END_FRAME](../learn_3.8cocoscreator/s12_director_tick/README.md)

### [L013 · Director 是什么，为什么它是引擎调度中心](https://notes.yoyoufun.cn/002-cocos/进阶课程/02_Egine_Loop/L013-Director是什么为什么它是引擎调度中心.html)

点击进入 Battle，为什么 loadScene 返回后还不能使用新场景？

- **2.4.15**　[cc.director 的在途请求与接管](../learn_2.4cocoscreator/s13_manager_priority/README.md)
- **3.8.7**　[director 的受理、回调与当前树](../learn_3.8cocoscreator/s13_system_order/README.md)

### [L014 · Scene 是什么，加载和切换场景时发生了什么](https://notes.yoyoufun.cn/002-cocos/进阶课程/02_Egine_Loop/L014-Scene是什么加载和切换场景时发生了什么.html)

从 SceneA 切到 SceneB，常驻根、旧树、资源检查与首帧的次序是什么？

- **2.4.15**　[常驻迁移后先检查释放再停旧树](../learn_2.4cocoscreator/s14_scene_handoff/README.md)
- **3.8.7**　[常驻迁移后先停旧树再检查释放](../learn_3.8cocoscreator/s14_scene_handoff/README.md)

### [L015 · Scheduler 和 ComponentScheduler 分别负责什么](https://notes.yoyoufun.cn/002-cocos/进阶课程/02_Egine_Loop/L015-Scheduler和ComponentScheduler分别负责什么.html)

100 个倒计时都要写 update 吗？停掉组件，独立心跳还会响吗？

- **2.4.15**　[组件队列和 Scheduler 目标](../learn_2.4cocoscreator/s15_callback_timer/README.md)
- **3.8.7**　[组件回调与 Scheduler 系统](../learn_3.8cocoscreator/s15_timer_first_tick/README.md)

### [L016 · 组件生命周期如何注册、启用和移出调度队列](https://notes.yoyoufun.cn/002-cocos/进阶课程/02_Egine_Loop/L016-组件生命周期如何注册和调用.html)

LifecycleProbe 在 update 中自停，重开弹窗会恢复哪些回调？

- **2.4.15**　[激活、补登记与暂停目标](../learn_2.4cocoscreator/s16_runtime_attach/README.md)
- **3.8.7**　[启用标志、待启动项与更新队列](../learn_3.8cocoscreator/s16_midframe_component/README.md)

### [L017 · update、lateUpdate 与 executionOrder](https://notes.yoyoufun.cn/002-cocos/进阶课程/02_Egine_Loop/L017-update_lateUpdate与executionOrder.html)

Player 每次移动 10，为什么相机和 HUD 仍慢一帧？

- **2.4.15**　[同阶段排序与晚更新](../learn_2.4cocoscreator/s17_execution_order/README.md)
- **3.8.7**　[装饰器次序与系统写入时机](../learn_3.8cocoscreator/s17_execution_order/README.md)

### [L018 · active、activeInHierarchy、enabled 在当前帧如何改变调度](https://notes.yoyoufun.cn/002-cocos/进阶课程/02_Egine_Loop/L018-active_activeInHierarchy_enabled如何影响调度.html)

依次开关 Panel、Button 和 ButtonScript，当前函数和下一帧分别怎样变化？

- **2.4.15**　[层级活动与更新队列移除](../learn_2.4cocoscreator/s18_disable_during_update/README.md)
- **3.8.7**　[尾项补位、游标和重新启用](../learn_3.8cocoscreator/s18_disable_in_update/README.md)

### [L019 · schedule、Action、Tween、Animation 的时间由谁推进](https://notes.yoyoufun.cn/002-cocos/进阶课程/02_Egine_Loop/L019-schedule_Action_Tween_Animation的时间由谁推进.html)

三秒后放大 0.3 秒再还原 0.2 秒，定时、动作、补间和动画用的是同一只钟吗？

- **2.4.15**　[动作与动画管理器接入 Scheduler](../learn_2.4cocoscreator/s19_action_animation/README.md)
- **3.8.7**　[AnimationManager 与 TweenSystem 分别推进](../learn_3.8cocoscreator/s19_animation_writers/README.md)

### [L020 · dt、FPS、pause、resume 与 timeScale](https://notes.yoyoufun.cn/002-cocos/进阶课程/02_Egine_Loop/L020-dt_FPS_pause_resume_timeScale与游戏时间.html)

30 和 60 FPS 下怎样走得一样远？回后台五秒后应该补多少时间？

- **2.4.15**　[调试长间隔回退与局部缩放](../learn_2.4cocoscreator/s20_clock_sources/README.md)
- **3.8.7**　[目标帧间隔、恢复与系统时间](../learn_3.8cocoscreator/s20_time_domains/README.md)

### [L021 · 阶段复习：从游戏启动到一帧结束](https://notes.yoyoufun.cn/002-cocos/进阶课程/02_Egine_Loop/L021-Stage02阶段复习从启动到一帧结束.html)

Panel 重开时十秒倒计时怎样重置？谁最后写入 MovingNode 的位置？

- **2.4.15**　[EngineLoopLab：预约到绘制后](../learn_2.4cocoscreator/s21_countdown_lab/README.md)
- **3.8.7**　[EngineLoopLab：Pacer 到帧尾](../learn_3.8cocoscreator/s21_loop_lab/README.md)

<a name="stage-3"></a>

## 运行时对象与资源

**22–36**　·　Runtime Objects & Assets

### [L022 · Scene 和 Prefab 的序列化数据如何还原成运行时对象](https://notes.yoyoufun.cn/002-cocos/进阶课程/03_Runtime_Assets/L022-Scene和Prefab序列化数据如何还原成运行时对象.html)

两份 ShopItem 分别显示 Potion 和 Sword，为什么 Label 独立而图片共享？

- **2.4.15**　[.fire 对象表与内部引用回填](../learn_2.4cocoscreator/s22_scene_records/README.md)
- **3.8.7**　[.scene、递归构造与外部依赖](../learn_3.8cocoscreator/s22_scene_deserialization/README.md)

### [L023 · UUID、.meta、AssetDB 和属性引用是什么关系](https://notes.yoyoufun.cn/002-cocos/进阶课程/03_Runtime_Assets/L023-UUID_meta_AssetDB和属性引用是什么关系.html)

移动 coin.png 后引用还在，为什么同名重建反而丢图？

- **2.4.15**　[源图与帧的 UUID](../learn_2.4cocoscreator/s23_frame_identity/README.md)
- **3.8.7**　[.meta 里的纹理与精灵帧子项](../learn_3.8cocoscreator/s23_asset_identity/README.md)

### [L024 · instantiate 一个 Prefab 时发生了什么](https://notes.yoyoufun.cn/002-cocos/进阶课程/03_Runtime_Assets/L024-instantiate一个Prefab时发生了什么.html)

一帧生成 300 颗 Bullet，怎样分开克隆、激活和首绘成本？

- **2.4.15**　[cc.instantiate 与池的展开参数](../learn_2.4cocoscreator/s24_instantiate_graph/README.md)
- **3.8.7**　[内部引用重映射与 NodePool 复用](../learn_3.8cocoscreator/s24_prefab_clone/README.md)

### [L025 · Prefab 实例、属性覆盖与组件引用](https://notes.yoyoufun.cn/002-cocos/进阶课程/03_Runtime_Assets/L025-Prefab实例属性覆盖与组件引用.html)

CommonButton 模板改绿，为什么购买、出售和关闭按钮结果不同？

- **2.4.15**　[PrefabInfo.sync 和根保留字段](../learn_2.4cocoscreator/s25_prefab_sync/README.md)
- **3.8.7**　[PrefabInstance 的属性与引用覆盖](../learn_3.8cocoscreator/s25_prefab_overrides/README.md)

### [L026 · 场景切换、常驻节点与对象生命周期](https://notes.yoyoufun.cn/002-cocos/进阶课程/03_Runtime_Assets/L026-场景切换常驻节点与对象生命周期.html)

Boot、Lobby、Battle 往返后，GameRoot 的音乐和消息为什么重复？

- **2.4.15**　[cc.game 常驻根与页面退订](../learn_2.4cocoscreator/s26_scene_subscriptions/README.md)
- **3.8.7**　[director 迁移常驻根与服务寿命](../learn_3.8cocoscreator/s26_persistent_roots/README.md)

### [L027 · 节点事件的捕获、目标和冒泡](https://notes.yoyoufun.cn/002-cocos/进阶课程/03_Runtime_Assets/L027-节点事件的捕获目标和冒泡.html)

点 ShopList 中的 BuyButton，为什么还会打开商品详情？

- **2.4.15**　[系统触摸与自定义事件监听表](../learn_2.4cocoscreator/s27_event_routes/README.md)
- **3.8.7**　[NodeEventProcessor 与捕获选项](../learn_3.8cocoscreator/s27_event_propagation/README.md)

### [L028 · 触摸命中、事件遮挡与坐标转换](https://notes.yoyoufun.cn/002-cocos/进阶课程/03_Runtime_Assets/L028-触摸命中事件遮挡与坐标转换.html)

购买确认按钮点不动，为什么弹窗下的地图仍能响应？

- **2.4.15**　[Node 命中、相机和触点认领](../learn_2.4cocoscreator/s28_scroll_gesture/README.md)
- **3.8.7**　[UITransform、指针派发与遮挡](../learn_3.8cocoscreator/s28_touch_cancel/README.md)

### [L029 · 编辑器导入系统与运行时资源系统的区别](https://notes.yoyoufun.cn/002-cocos/进阶课程/03_Runtime_Assets/L029-编辑器导入系统与运行时资源系统的区别.html)

player-01.png 能拖到 Sprite 上，为什么动态加载却失败？

- **2.4.15**　[导入、构建与包内路径和类型](../learn_2.4cocoscreator/s29_bundle_lookup/README.md)
- **3.8.7**　[Bundle 与 spriteFrame 子资源路径](../learn_3.8cocoscreator/s29_asset_identity/README.md)

### [L030 · resources.load / loadRes 背后的加载流程](https://notes.yoyoufun.cn/002-cocos/进阶课程/03_Runtime_Assets/L030-resources.load和loadRes背后的加载流程.html)

换装页 30 个 Item 首次空白，为什么第 7 项还可能显示旧头像？

- **2.4.15**　[cc.loader 兼容入口与 Task 管线](../learn_2.4cocoscreator/s30_asset_tasks/README.md)
- **3.8.7**　[resources.load、兼容委托与热缓存](../learn_3.8cocoscreator/s30_load_pipeline/README.md)

### [L031 · 异步加载、预加载、进度和回调竞态](https://notes.yoyoufun.cn/002-cocos/进阶课程/03_Runtime_Assets/L031-异步加载预加载进度和回调竞态.html)

预加载到 100% 后为何还等两秒？赛季 12 的结果为什么会覆盖赛季 13？

- **2.4.15**　[预取依赖、进度分母与请求代次](../learn_2.4cocoscreator/s31_preload_ticket/README.md)
- **3.8.7**　[缓存命中、正式装配与过期回调](../learn_3.8cocoscreator/s31_preload_race/README.md)

### [L032 · 资源依赖图、缓存与引用关系](https://notes.yoyoufun.cn/002-cocos/进阶课程/03_Runtime_Assets/L032-资源依赖图缓存与引用关系.html)

背包和商城共用 ui-common.plist，关背包后商城按钮为什么变黑？

- **2.4.15**　[依赖回填与手动持有](../learn_2.4cocoscreator/s32_ref_ownership/README.md)
- **3.8.7**　[静态依赖和页面动态引用](../learn_3.8cocoscreator/s32_asset_ownership/README.md)

### [L033 · Texture、SpriteFrame、Atlas 为什么不是同一个对象](https://notes.yoyoufun.cn/002-cocos/进阶课程/03_Runtime_Assets/L033-Texture_SpriteFrame_Atlas为什么不是同一个对象.html)

items.plist 有 100 枚图标，只显示 10 枚为什么仍占整页纹理？

- **2.4.15**　[图集取帧与共用底图](../learn_2.4cocoscreator/s33_frame_coordinates/README.md)
- **3.8.7**　[帧对象、区域与纹理存储](../learn_3.8cocoscreator/s33_atlas_sampling/README.md)

### [L034 · Asset Bundle、远程资源、CDN 与版本管理](https://notes.yoyoufun.cn/002-cocos/进阶课程/03_Runtime_Assets/L034-AssetBundle远程资源CDN与版本管理.html)

summer 活动包更新后，为什么有人看旧图，有人遇到 404？

- **2.4.15**　[包配置、文件版本与 CDN 缺件](../learn_2.4cocoscreator/s34_bundle_versions/README.md)
- **3.8.7**　[进程缓存、远程路径和回滚](../learn_3.8cocoscreator/s34_bundle_version/README.md)

### [L035 · 为什么 destroy 节点不等于释放资源](https://notes.yoyoufun.cn/002-cocos/进阶课程/03_Runtime_Assets/L035-为什么destroy节点不等于释放资源.html)

销毁包含 300 个节点和 6 张大图的活动页，为什么内存没降？

- **2.4.15**　[节点清理、释放检查与缓存](../learn_2.4cocoscreator/s35_release_queues/README.md)
- **3.8.7**　[实例、Asset 与设备资源的寿命](../learn_3.8cocoscreator/s35_release_timing/README.md)

### [L036 · 阶段复习：从磁盘资源到运行时对象，再到安全释放](https://notes.yoyoufun.cn/002-cocos/进阶课程/03_Runtime_Assets/L036-Stage03阶段复习从磁盘资源到安全释放.html)

SeasonPanel 切换赛季后，怎样拦住旧图标、撤销订阅并归还资源？

- **2.4.15**　[模板持有与动态图标交付](../learn_2.4cocoscreator/s36_board_recycle/README.md)
- **3.8.7**　[子资源、实例代次与模块退出](../learn_3.8cocoscreator/s36_board_teardown/README.md)

<a name="stage-4"></a>

## 渲染与绘制

**37–54**　·　Renderer

### [L037 · Cocos 2.x 渲染流程总览](https://notes.yoyoufun.cn/002-cocos/进阶课程/04_Renderer/L037-Cocos2x渲染流程总览.html)

排行榜更新 100 个 Item 的战力，为什么只改文字也会卡一帧？

- **2.4.15**　[RenderFlow、ModelBatcher 和 WebGL](../learn_2.4cocoscreator/s37_render_flow/README.md)
- **3.8.7**　[Root、Batcher2D 和 WebGL2](../learn_3.8cocoscreator/s37_ui_render_flow/README.md)

### [L038 · Transform Dirty 如何在渲染阶段得到最终 World Matrix](https://notes.yoyoufun.cn/002-cocos/进阶课程/04_Renderer/L038-TransformDirty如何在渲染阶段得到最终WorldMatrix.html)

只缩放结算面板，为什么 300 个后代都可能受影响？

- **2.4.15**　[矩阵缓存与渲染标志](../learn_2.4cocoscreator/s38_world_vertices/README.md)
- **3.8.7**　[变换版本与世界顶点写回](../learn_3.8cocoscreator/s38_transform_vertices/README.md)

### [L039 · Local、World、View、Screen 坐标如何转换](https://notes.yoyoufun.cn/002-cocos/进阶课程/04_Renderer/L039-Local_World_View_Screen坐标如何转换.html)

主相机移动后，怪物头顶的血条为什么漂走？

- **2.4.15**　[两台 2D 相机与锚点空间](../learn_2.4cocoscreator/s39_camera_conversion/README.md)
- **3.8.7**　[投影、视口和 UI 父空间](../learn_3.8cocoscreator/s39_coordinate_spaces/README.md)

### [L040 · Camera、可见性判断与渲染顺序](https://notes.yoyoufun.cn/002-cocos/进阶课程/04_Renderer/L040-Camera可见性判断与渲染顺序.html)

技能特效已激活且不透明，为什么 SkillCamera 看不见？

- **2.4.15**　[分组、剔除掩码与清屏](../learn_2.4cocoscreator/s40_group_camera/README.md)
- **3.8.7**　[渲染根、Layer 与可见层](../learn_3.8cocoscreator/s40_canvas_camera/README.md)

### [L041 · Sprite 从 SpriteFrame 到 RenderData 经历了什么](https://notes.yoyoufun.cn/002-cocos/进阶课程/04_Renderer/L041-Sprite从SpriteFrame到RenderData经历了什么.html)

图标由 100×100 裁成 60×80，为什么异步换图会挤动列表按钮？

- **2.4.15**　[节点尺寸、裁边和 Layout](../learn_2.4cocoscreator/s41_sprite_size/README.md)
- **3.8.7**　[UITransform、帧尺寸与布局](../learn_3.8cocoscreator/s41_sprite_frame/README.md)

### [L042 · Assembler 如何生成顶点、UV、颜色和索引数据](https://notes.yoyoufun.cn/002-cocos/进阶课程/04_Renderer/L042-Assembler如何生成顶点UV颜色和索引数据.html)

更新 100 个圆形冷却进度，与平移父节点相比要准备哪些几何数据？

- **2.4.15**　[四边形、径向填充与 MeshBuffer](../learn_2.4cocoscreator/s42_quad_buffer/README.md)
- **3.8.7**　[顶点块、径向几何与索引范围](../learn_3.8cocoscreator/s42_sprite_assembler/README.md)

### [L043 · Label 为什么通常比 Sprite 更复杂](https://notes.yoyoufun.cn/002-cocos/进阶课程/04_Renderer/L043-Label为什么通常比Sprite更复杂.html)

活动倒计时每帧刷新两位小数，为什么可能拖慢整页？

- **2.4.15**　[字符串写入、排版和字形缓存](../learn_2.4cocoscreator/s43_label_refresh/README.md)
- **3.8.7**　[相同字符串早退与尺寸传播](../learn_3.8cocoscreator/s43_label_cache/README.md)

### [L044 · Material、Effect、Technique、Pass、Shader 的关系](https://notes.yoyoufun.cn/002-cocos/进阶课程/04_Renderer/L044-Material_Effect_Technique_Pass_Shader的关系.html)

只打中一个敌人，为什么 20 个一起闪白？单独改材质会拆批吗？

- **2.4.15**　[MaterialVariant 与属性哈希](../learn_2.4cocoscreator/s44_material_variant/README.md)
- **3.8.7**　[共享材质、材质实例与 Pass](../learn_3.8cocoscreator/s44_material_instance/README.md)

### [L045 · Vertex Shader 和 Fragment Shader 分别做什么](https://notes.yoyoufun.cn/002-cocos/进阶课程/04_Renderer/L045-VertexShader和FragmentShader分别做什么.html)

全屏模糊只多一次绘制，为什么仍会卡？两个 Pass 各采样九次要读多少次？

- **2.4.15**　[程序编译、插值与采样估算](../learn_2.4cocoscreator/s45_sprite_program/README.md)
- **3.8.7**　[内置 Sprite Effect 与片元工作量](../learn_3.8cocoscreator/s45_sprite_shader/README.md)

### [L046 · Texture、Sampler、纹理格式与显存](https://notes.yoyoufun.cn/002-cocos/进阶课程/04_Renderer/L046-Texture_Sampler_纹理格式与显存.html)

安装包只增加 8 MB，运行内存为什么能涨 60 MB？

- **2.4.15**　[三张 PNG、mipmap 与换页峰值](../learn_2.4cocoscreator/s46_texture_budget/README.md)
- **3.8.7**　[ImageAsset、GFX 纹理与块压缩](../learn_3.8cocoscreator/s46_texture_sampler/README.md)

### [L047 · Blend、Depth、Stencil 与 Render State](https://notes.yoyoufun.cn/002-cocos/进阶课程/04_Renderer/L047-Blend_Depth_Stencil与RenderState.html)

三层半透明黑幕为什么越叠越暗？交换红绿 Sprite 会怎样？

- **2.4.15**　[混合、深度与 Mask 栈](../learn_2.4cocoscreator/s47_pixel_tests/README.md)
- **3.8.7**　[Pass 状态和模板阶段](../learn_3.8cocoscreator/s47_blend_depth_stencil/README.md)

### [L048 · DrawCall 是什么，CPU 在提交什么](https://notes.yoyoufun.cn/002-cocos/进阶课程/04_Renderer/L048-DrawCall是什么CPU在提交什么.html)

DrawCall 从 80 降到 20，为什么仍只有 30 FPS？

- **2.4.15**　[Model、View、Pass 到 Device.draw](../learn_2.4cocoscreator/s48_webgl_draw/README.md)
- **3.8.7**　[DrawBatch、管线、GFX 到 WebGL2](../learn_3.8cocoscreator/s48_draw_call/README.md)

### [L049 · 两个 Sprite 在什么条件下可以合批](https://notes.yoyoufun.cn/002-cocos/进阶课程/04_Renderer/L049-两个Sprite在什么条件下可以合批.html)

200 个成就图标共用图集，为什么不能合成一批？

- **2.4.15**　[相邻提交、材质哈希和缓冲容量](../learn_2.4cocoscreator/s49_mesh_batches/README.md)
- **3.8.7**　[数据哈希、材质、模板和索引段](../learn_3.8cocoscreator/s49_sprite_batching/README.md)

### [L050 · 哪些状态变化会打断合批](https://notes.yoyoufun.cn/002-cocos/进阶课程/04_Renderer/L050-哪些状态变化会打断合批.html)

高亮第 20 个按钮，为什么前后的普通按钮也分开了？

- **2.4.15**　[材质哈希、掩码与缓冲边界](../learn_2.4cocoscreator/s50_batch_diagnosis/README.md)
- **3.8.7**　[材质实例和首个分批点](../learn_3.8cocoscreator/s50_batch_breaks/README.md)

### [L051 · Dynamic Atlas 如何降低 DrawCall](https://notes.yoyoufun.cn/002-cocos/进阶课程/04_Renderer/L051-DynamicAtlas如何降低DrawCall.html)

商城有 50 张小图，为什么启用 Dynamic Atlas 后绘制次数没降？

- **2.4.15**　[入页条件、UV 改写与恢复](../learn_2.4cocoscreator/s51_dynamic_atlas/README.md)
- **3.8.7**　[共享页、排列次序和额外页成本](../learn_3.8cocoscreator/s51_dynamic_atlas/README.md)

### [L052 · Mask、Graphics、Spine、Particle 的特殊渲染成本](https://notes.yoyoufun.cn/002-cocos/进阶课程/04_Renderer/L052-Mask_Graphics_Spine_Particle的特殊渲染成本.html)

为什么活动页的 30 个节点可能比 300 个普通 Sprite 更慢？

- **2.4.15**　[遮罩、路径、骨骼分段与粒子](../learn_2.4cocoscreator/s52_special_renderers/README.md)
- **3.8.7**　[模板阶段、网格重建和覆盖面积](../learn_3.8cocoscreator/s52_special_renderers/README.md)

### [L053 · Overdraw 与 Fill Rate：DrawCall 不高为什么仍然会卡](https://notes.yoyoufun.cn/002-cocos/进阶课程/04_Renderer/L053-Overdraw与FillRateDrawCall不高为什么仍然会卡.html)

弹窗只有 6 次绘制却掉到 20 FPS，怎样用 8 个透明层找原因？

- **2.4.15**　[面积、层数和填充需求](../learn_2.4cocoscreator/s53_overdraw/README.md)
- **3.8.7**　[实际像素、重复覆盖与采样](../learn_3.8cocoscreator/s53_overdraw/README.md)

### [L054 · 阶段复习：一次 UI 修改如何经过 Renderer 到达 GPU](https://notes.yoyoufun.cn/002-cocos/进阶课程/04_Renderer/L054-Stage04阶段复习一次UI修改如何经过Renderer到达GPU.html)

点击按钮变红，从属性赋值到写入像素，RendererLab 要检查哪几步？

- **2.4.15**　[Node.color 与 RenderFlow 消费](../learn_2.4cocoscreator/s54_claim_render_lab/README.md)
- **3.8.7**　[Sprite.color 与顶点颜色写回](../learn_3.8cocoscreator/s54_render_review/README.md)

<a name="stage-5"></a>

## 性能诊断入门

**55**　·　Performance

### [L055 · 性能问题的四个维度：CPU、GPU、Memory、IO](https://notes.yoyoufun.cn/002-cocos/进阶课程/05_Performance/L055-性能问题的四个维度CPU_GPU_Memory_IO.html)

商城首次打开停顿 800 ms，为什么压小图片反而更慢？

- **2.4.15**　[四类开关与 AFTER_UPDATE 起表](../learn_2.4cocoscreator/s55_performance_lab/README.md)
- **3.8.7**　[四类开关与 Renderer、Present 分段](../learn_3.8cocoscreator/s55_performance_evidence/README.md)

---

四次阶段复习是 L010、L021、L036、L054。L055 是下一阶段的开篇，不代表已覆盖整个性能阶段。各讲的独立 TypeScript 实验只验证模型。编辑器、Web 包和设备上的运行结论需另行取证。
