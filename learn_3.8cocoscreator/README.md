# Cocos Creator 3.8.7 源码进阶课：公会悬赏榜

**[从第 01 课开始](s01_platform_boundary/README.md) · [55 课大纲与实验目标](课程大纲.md) · [返回仓库](../README.md)**

只点一次，为什么发了两条领取命令？改动的是奖章颜色，为什么多出两批绘制？榜单从屏幕消失，为什么资源还不能释放？

这套课用一个公会悬赏榜贯穿 55 个问题。你会反复遇到同一张悬赏卡：打开它、滚动它、领取奖励、复用节点、关掉页面，再从一次卡顿倒查回来。每课先给一个可复现的现象，再定位本地引擎代码，用一个独立的 TypeScript 实验检验预测，最后回到真实 Web 项目说明怎样排错。

## 适合谁，从哪里读

熟悉 TypeScript 的类、数组、回调，能在 Creator 里挂脚本、建节点和使用 Inspector 即可开始。不需要先会 C++ 或写 Shader。第一次按顺序读；已经在排查问题，可以从对应的阶段复盘反查前面的单课。

| 阶段 | 入口 | 要交出的证据 |
| --- | --- | --- |
| 一 · 节点和组件 | [01 平台分支](s01_platform_boundary/README.md) 至 [10 透明面板](s10_board_states/README.md) | 一张区分可见、更新、可点、可提交的记录 |
| 二 · 引擎循环 | [11 启动](s11_pacer_startup/README.md) 至 [21 倒计时](s21_loop_lab/README.md) | 一段带帧号、阶段、实例和时间来源的日志 |
| 三 · 对象、输入和资源 | [22 场景还原](s22_scene_deserialization/README.md) 至 [36 安全退出](s36_board_teardown/README.md) | 一次迟到请求的归属判断和一份引用收支记录 |
| 四 · UI 渲染 | [37 UI 更新](s37_ui_render_flow/README.md) 至 [54 领取变色](s54_render_review/README.md) | 一条从属性写入到像素的路径，标明第一次分批在哪里 |
| 五 · 性能诊断 | [55 四种瓶颈](s55_performance_evidence/README.md) | 有基线、单变量对照、反例和证据边界的结论 |

## 五分钟跑通第一个实验

只读课文和快照不需要安装依赖。运行实验需要本地已有 Deno 2，本套使用 Deno 2.9.4 检查。先确认命令可用：

```powershell
deno --version
```

在**仓库根目录**运行第 01 课：

```powershell
deno run .\learn_3.8cocoscreator\s01_platform_boundary\src\main.ts
```

第一行应为 `30 Hz: 12@0 36@1 109@3`。先猜第 48 毫秒为什么没被接受，再看[节拍筛选](../engine/3.8.7engine/pal/pacer/pacer-web.ts#L113)。改一处输入、重新推算时，原断言可能故意失败；先解释差异，再改期望值。

进入**任一单课目录**后，以下两个命令分别检查和执行该课：

```powershell
deno check --no-lock src/main.ts
```

```powershell
deno run src/main.ts
```

各课互不依赖，没有第三方导入，不需要网络或额外权限。每个实验都会打印观察值，偏离预期时会抛出错误。正文里的 `import ... from 'cc'` 和生命周期方法是 Creator 项目里的片段，不是 Deno 入口。这里没有把 55 个模型拼成一个可导入的游戏工程。

## 如果准备在 Creator 中复验

使用单独的 **Creator 3.8.7** 测试工程。先用编辑器创建一个 2D 场景和普通 UI 节点，按需要逐课加组件，不必一开始准备好所有资源。下面是贯穿案例的命名约定，`Clock`、`ClaimPresenter`、`Controls` 是业务逻辑角色，不是引擎内置组件。

```text
Canvas
├─ Controls                 记录帧号和开关，留在 Board 外
├─ Board [UIOpacity]
│  └─ BountyCard [Clock]
│     ├─ Decor / Rank [Label]
│     ├─ Medal [Sprite]
│     ├─ Amount [Label]
│     └─ Claim [Button, ClaimPresenter]
├─ Overlay                  飞行奖章、领取特效
└─ Popup                    可在关榜后独立存在
```

一开始让一次轻点只记一次本地计数，不接发奖接口。第 10 课先建最小层级，第 22–28 课再加入 Prefab、滚动和事件传播，第 29–36 课引入异步资源，第 37 课起固定相机、材质与可见性做渲染对照。每轮只动一个条件，确认基线能复现后再判断改动是否有效。

**建议记录格式：** `版本/平台、动作、实例与任务 ID、帧号和回调、变更前后、下一位读取者、哪条现象会推翻猜测`。调试时先查调用栈，测耗时时撤掉断点和逐帧打印。读取 `worldPosition` 或取得某些材质实例的动作本身也可能改变观察对象，见[第 03 课](s03_world_chain/README.md)和[第 50 课](s50_batch_breaks/README.md)。

## 源码与验证边界

- **源码事实**来自[本地 3.8.7 版本标记](../engine/3.8.7engine/package.json#L3)和对应快照。Web 为主线，WebGL2、具体管线、原生绑定均按单课条件阅读。文中的 `#L` 是这份快照的行号，换版本先按类名、方法名和条件重新定位。带下划线的内部入口用于读源码和断点，不代表项目应直接调用。
- **实验结果**只证明所列输入与简化规则的关系。它们没有启动 Creator、访问服务器或发出 GPU 命令。第 55 课的时间和内存样本是教学数据，不是设备跑分。
- **Web 复验**是给读者的操作步骤。本次没有运行 Creator 编辑器、构建发布包、浏览器实测或真机验收。仓库现有的 [3.8NewProject 版本声明](../3.8NewProject/package.json#L7) 是 **3.8.8**，不能拿它替代本课程的 3.8.7 证据。预览与发布包也要分开记录。
- **阅读背景**：教学组织参考 [YoYouFun LevelUp 课程总纲](https://notes.yoyoufun.cn/002-cocos/进阶课程/LevelUp-课程总纲.html)前 55 讲的问题式讲法；本课的案例、课次和实验按 3.8.7 重写。仓库[跨版本总纲](../docs/cocos-engine-course-master-outline.md)另保留历史编号，当前目录只按本套第 01–55 课检索。

## 从故障找入口

- **领奖重复或点不动**：[一次触摸两条业务路径](s07_claim_command/README.md)、[常驻根重复订阅](s26_persistent_roots/README.md)、[滚动取消点击](s28_touch_cancel/README.md)。
- **飞行跳动、错位**：[换父](s05_reparent/README.md)、[动画和补间争写](s19_animation_writers/README.md)、[跨相机换算](s39_coordinate_spaces/README.md)。
- **加载成功却串图**：[预加载与迟到请求](s31_preload_race/README.md)、[共享资源归属](s32_asset_ownership/README.md)、[关榜回收](s36_board_teardown/README.md)。
- **DrawCall 不多却卡顿**：[文字是否重排](s43_label_cache/README.md)、[合批要检查哪些条件](s49_sprite_batching/README.md)、[透明覆盖](s53_overdraw/README.md)、[性能证据](s55_performance_evidence/README.md)。

完整的 55 个问题、实验入口与过关标准见[课程大纲](课程大纲.md)。

## 逐课直达

- [01 平台分支](s01_platform_boundary/README.md) · [02 位置赋值](s02_position_write/README.md) · [03 世界变换](s03_world_chain/README.md) · [04 SRT 与锚点](s04_srt_anchor/README.md) · [05 换父](s05_reparent/README.md)
- [06 组件查找](s06_component_lookup/README.md) · [07 重复点击](s07_claim_command/README.md) · [08 激活与启停](s08_activation_callbacks/README.md) · [09 延迟销毁](s09_deferred_destroy/README.md) · [10 透明面板](s10_board_states/README.md)
- [11 启动节拍](s11_pacer_startup/README.md) · [12 帧内顺序](s12_director_tick/README.md) · [13 系统优先级](s13_system_order/README.md) · [14 场景接管](s14_scene_handoff/README.md) · [15 定时器](s15_timer_first_tick/README.md)
- [16 帧中添加](s16_midframe_component/README.md) · [17 组件次序](s17_execution_order/README.md) · [18 帧中停用](s18_disable_in_update/README.md) · [19 动画争写](s19_animation_writers/README.md) · [20 时间来源](s20_time_domains/README.md) · [21 倒计时复盘](s21_loop_lab/README.md)
- [22 场景还原](s22_scene_deserialization/README.md) · [23 资源身份](s23_asset_identity/README.md) · [24 实例化](s24_prefab_clone/README.md) · [25 嵌套覆盖](s25_prefab_overrides/README.md) · [26 常驻根](s26_persistent_roots/README.md) · [27 事件传播](s27_event_propagation/README.md) · [28 触摸取消](s28_touch_cancel/README.md)
- [29 资源路径](s29_asset_identity/README.md) · [30 加载管线](s30_load_pipeline/README.md) · [31 预加载](s31_preload_race/README.md) · [32 依赖与持有](s32_asset_ownership/README.md) · [33 图集采样](s33_atlas_sampling/README.md) · [34 发布版本](s34_bundle_version/README.md) · [35 释放时机](s35_release_timing/README.md) · [36 安全退出](s36_board_teardown/README.md)
- [37 渲染入口](s37_ui_render_flow/README.md) · [38 世界顶点](s38_transform_vertices/README.md) · [39 跨相机换算](s39_coordinate_spaces/README.md) · [40 可见性](s40_canvas_camera/README.md) · [41 换帧尺寸](s41_sprite_frame/README.md)
- [42 四边形组装](s42_sprite_assembler/README.md) · [43 文字缓存](s43_label_cache/README.md) · [44 材质实例](s44_material_instance/README.md) · [45 片元颜色](s45_sprite_shader/README.md)
- [46 纹理预算](s46_texture_sampler/README.md) · [47 混合与测试](s47_blend_depth_stencil/README.md) · [48 绘制命令](s48_draw_call/README.md) · [49 相邻合批](s49_sprite_batching/README.md) · [50 拆批定位](s50_batch_breaks/README.md)
- [51 动态合图](s51_dynamic_atlas/README.md) · [52 特殊组件](s52_special_renderers/README.md) · [53 透明覆盖](s53_overdraw/README.md) · [54 领取变色](s54_render_review/README.md) · [55 性能诊断](s55_performance_evidence/README.md)
