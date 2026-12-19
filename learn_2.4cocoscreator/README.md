# Cocos Creator 2.4.15 源码进阶课｜LevelUp 前 55 讲

**[从 L001 开始](s01_frame_boundary/README.md) · [逐讲大纲与实验](课程大纲.md) · [原课与两版对照](../docs/cocos-creator-levelup.md) · [源码精读 5 篇](../learn_cocoscreator/README.md) · [返回仓库](../README.md)**

一份存档在 Web 能读回，原生包里却失败。为什么写 TypeScript 还要看 C++？从这次存档开始，接着追踪 `this.node.x = 100`：脚本执行完了，矩阵、顶点和屏幕上的像素也都更新了吗？

本套课逐讲参考 [YoYouFun LevelUp 课程总纲](https://notes.yoyoufun.cn/002-cocos/进阶课程/LevelUp-课程总纲.html) 的 **L001–L055**，保留各讲的教学问题、场景、例题和练习方向，用本地 **2.4.15** 源码推导实现。每篇开头都有原文和另一个版本的同号入口。前四阶段各有一次综合复习，性能阶段只收录第一讲。 旧工程里的 `rotation`、`cc.loader.loadRes` 等写法，会和本版实际接收调用的入口一起说明。另有[五篇配套精读](../learn_cocoscreator/README.md)，单独编号。

## 怎么学一讲

先在纸上算一次。`Root` 的世界变换为单位矩阵，`Panel.x = 100`，子节点 `Button.x = 30`。先只把 Panel 移到 200，再把它放回 100 并水平放大两倍。Button 的本地 x 没改，世界 x 依次是多少？

对照 [L003 世界矩阵](s03_world_matrix/README.md) 和 [L004 变换分量](s04_angle_anchor/README.md)：先得 130，再是 230，最后是 `100 + 2 × 30 = 160`。2.4.15 的纯平移模型里，刚移动父级时只有 Panel 标记为待更新。沿显式读取路径先补父级，再看直接孩子何时失效。 回到两课的实验，试着解释为什么“标记失效”和“已经重算”不是同一件事。

| 阶段 | 从这里开始 | 综合练习 |
| --- | --- | --- |
| Stage01 · 节点与组件 | [L001 C++、脚本与 JSB](s01_frame_boundary/README.md) | [L010 ActivityButton](s10_invisible_row/README.md)：比较收起、禁交互与销毁，推算两个子脚本的更新资格。 |
| Stage02 · 游戏启动与帧循环 | [L011 cc.game 启动](s11_game_boot/README.md) | [L021 EngineLoopLab](s21_countdown_lab/README.md)：重开十秒倒计时，回放移动、相机跟随、暂停与切场景。 |
| Stage03 · 对象、事件与资源 | [L022 场景和 Prefab 还原](s22_scene_records/README.md) | [L036 SeasonPanel](s36_board_recycle/README.md)：切换赛季，检验乱序图标、监听次数和退出后的资源引用。 |
| Stage04 · 渲染器与 GPU | [L037 渲染流程](s37_render_flow/README.md) | [L054 RendererLab](s54_claim_render_lab/README.md)：解释按钮变红，分别验证几何更新、批次与像素覆盖。 |
| Stage05 · 性能诊断入门 | [L055 CPU、GPU、Memory、IO](s55_performance_lab/README.md) | 用 PerformanceDimensionLab 排查商城首开 800 ms 和压图后反而更慢的原因。 |

## 运行第一讲

阅读讲义无需安装依赖。实验使用本机已有的 Deno 2，本套以 2.9.4 校验。在**仓库根目录**先确认版本，再运行第 01 课：

```powershell
deno --version
```

```powershell
deno run .\learn_2.4cocoscreator\s01_frame_boundary\src\main.ts
```

```text
Web 读回成功 / 0
Web 读回失败 / 0
未接入文件绑定 / 0
目录为空 / 1
模拟写入失败 / 1
模拟写入成功 / 1
```

右侧是模型查询原生文件路径的次数。前两行的 Web 读回实验根本没有请求文件目录。即便查询过一次，仍要分别验证路径和写入是否成功。 这个实验不会读写真实存档。

进入**任一单课目录**后，类型检查和运行命令分别为：

```powershell
deno check --no-lock src/main.ts
```

```powershell
deno run src/main.ts
```

每讲的 `src/main.ts` 都是独立模型，不导入引擎，不要求上一课的输出、网络或额外权限。先用给定输入核对完整日志，再改一个条件。断言失败时回到源码解释差异。正文中使用 `cc.Class、cc.Node` 的脚本属于 Creator 工程，不能直接当成 Deno 入口。

## 在 Creator 中复验

另建与快照同版的 **2.4.15** 测试工程。按每讲的题目分别搭场景，不需要把所有实验放进一棵树。2.4.15 中节点本身保存尺寸和锚点，旧式数值 `rotation` 的正方向与 `angle` 相反。

- **坐标与启停：** 先用 `Root / Panel / Button`，让祖先变换可控，暂停会回写位置的 Widget、Layout 和动画。做到 [L010 阶段练习](s10_invisible_row/README.md) 时，在 Panel 下放 `StartButton` 与 `TimeLabel`，开关控制器留在 Panel 外。
- **调度与资源：** 用独立场景记录 Main 切到 MainB 的帧号与回调。再给 [L022 ShopItem](s22_scene_records/README.md) 建两份实例，核对 Potion 和 Sword 的组件引用。由编辑器生成、移动和保存场景、Prefab 与 `.meta`，不手填 UUID。
- **渲染与性能：** 先固定同一相机、材质、数据量与绘制尺寸；每轮只改变一个条件。取调用栈时可用断点，正式采样时去掉断点和逐帧日志。

记录版本、平台、操作、实例、帧号、读写值和复测条件。读取世界位置本身可能触发更新，调试器里不要提前求值。

## 源码与验证边界

[引擎版本](../engine/2.4.15engine/package.json#L3)与[示例工程版本](../2.4NewProject/project.json#L4)都是 2.4.15。现有工程只提供序列化文件和元数据作静态对照。默认看非编辑器 Web 分支，涉及 WebGL 或原生绑定时以单课条件为准。脚本侧存在 JSB 调用不等于已经验证平台实现。

独立模型的断言只验证所列规则与输入；Web 操作是复验方法，不代表运行过 Creator、Web 构建或真机。性能课的时间和内存数字是教学输入。

## 想看更长的源码调用链

原有五篇精读使用单独编号，保留了流程图、源码摘录和第一篇的多文件实现与测试：

- [场景激活与逐帧遍历](../learn_cocoscreator/s01_game_startup/README.md)：接 L008、L011–L014 和 L037。
- [节点销毁](../learn_cocoscreator/s02_node_destruction/README.md)：接 L009、L035。
- [组件调度](../learn_cocoscreator/s03_component_scheduler/README.md)：接 L015–L018 和 L021。
- [渲染提交](../learn_cocoscreator/s04_rendering_flow/README.md)：接 L037–L054。
- [资源加载管线](../learn_cocoscreator/s05_asset_loading_pipeline/README.md)：接 L029–L036。

## 从故障找入口

- **按钮只点一次却有多个反应：** [重开与订阅身份](s08_enable_lifetime/README.md)、[常驻根重复初始化](s26_scene_subscriptions/README.md)、[购买与详情同时触发](s27_event_routes/README.md)。
- **位置对不上：** [相机慢一帧](s17_execution_order/README.md)、[补间与剪辑争写](s19_action_animation/README.md)、[怪物头顶血条漂移](s39_camera_conversion/README.md)。
- **图片迟到或丢失：** [同名重建和 UUID](s23_frame_identity/README.md)、[换装项显示旧头像](s30_asset_tasks/README.md)、[旧赛季覆盖新赛季](s31_preload_ticket/README.md)、[背包与商城共用图集](s32_ref_ownership/README.md)。
- **DrawCall 已经很少却仍然卡：** [倒计时改字](s43_label_refresh/README.md)、[提交与耗时](s48_webgl_draw/README.md)、[透明层覆盖](s53_overdraw/README.md)、[商城卡顿诊断](s55_performance_lab/README.md)。

[课程大纲](课程大纲.md)列出全部原讲、讲义、独立实验和练习问题。

## 逐课直达

- [01 C++ 与 JSB](s01_frame_boundary/README.md) · [02 位置赋值](s02_position_copy/README.md) · [03 世界矩阵](s03_world_matrix/README.md) · [04 Transform 分量](s04_angle_anchor/README.md) · [05 Node 的职责](s05_flight_parent/README.md)
- [06 组件与脚本](s06_label_lookup/README.md) · [07 组合设计](s07_button_routes/README.md) · [08 生命周期](s08_enable_lifetime/README.md) · [09 启停和销毁](s09_destroy_boundary/README.md) · [10 活动按钮复盘](s10_invisible_row/README.md)

- [11 游戏启动](s11_game_boot/README.md) · [12 一帧的顺序](s12_director_loop/README.md) · [13 Director 分工](s13_manager_priority/README.md) · [14 场景接管](s14_scene_handoff/README.md) · [15 两套调度器](s15_callback_timer/README.md)
- [16 登记与移除](s16_runtime_attach/README.md) · [17 执行顺序](s17_execution_order/README.md) · [18 帧中开关](s18_disable_during_update/README.md) · [19 四种时间任务](s19_action_animation/README.md) · [20 游戏时间](s20_clock_sources/README.md) · [21 主循环复盘](s21_countdown_lab/README.md)

- [22 还原对象图](s22_scene_records/README.md) · [23 资源身份](s23_frame_identity/README.md) · [24 实例化](s24_instantiate_graph/README.md) · [25 预制体覆盖](s25_prefab_sync/README.md) · [26 常驻与退出](s26_scene_subscriptions/README.md) · [27 事件传播](s27_event_routes/README.md) · [28 触摸与遮挡](s28_scroll_gesture/README.md)
- [29 导入与寻址](s29_bundle_lookup/README.md) · [30 资源加载](s30_asset_tasks/README.md) · [31 异步交付](s31_preload_ticket/README.md) · [32 依赖与持有](s32_ref_ownership/README.md) · [33 图集与帧](s33_frame_coordinates/README.md) · [34 发布与回滚](s34_bundle_versions/README.md) · [35 节点与资源释放](s35_release_queues/README.md) · [36 资源全程复盘](s36_board_recycle/README.md)

- [37 渲染全程](s37_render_flow/README.md) · [38 变换与顶点](s38_world_vertices/README.md) · [39 坐标空间](s39_camera_conversion/README.md) · [40 相机与可见性](s40_group_camera/README.md) · [41 精灵渲染数据](s41_sprite_size/README.md)
- [42 几何组装](s42_quad_buffer/README.md) · [43 文字刷新](s43_label_refresh/README.md) · [44 材质与程序](s44_material_variant/README.md) · [45 顶点和片元](s45_sprite_program/README.md)
- [46 纹理预算](s46_texture_budget/README.md) · [47 渲染状态](s47_pixel_tests/README.md) · [48 绘制命令](s48_webgl_draw/README.md) · [49 相邻合批](s49_mesh_batches/README.md) · [50 拆批定位](s50_batch_diagnosis/README.md)
- [51 动态合图](s51_dynamic_atlas/README.md) · [52 特殊渲染](s52_special_renderers/README.md) · [53 填充率](s53_overdraw/README.md) · [54 渲染复盘](s54_claim_render_lab/README.md) · [55 四维性能诊断](s55_performance_lab/README.md)
