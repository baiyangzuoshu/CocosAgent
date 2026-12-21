# Cocos Creator 3.8.7 源码进阶课

**[开始第 01 课](s01_platform_boundary/README.md)**　·　[全部课次与实验](课程大纲.md)　·　[两版对照](../docs/cocos-creator-levelup.md)

一份存档在 Web 能读回，原生包里却失败。为什么写 TypeScript 还要看 C++？

从这次存档开始，接着追踪 `this.node.x = 100`：脚本执行完了，矩阵、顶点和屏幕上的像素也都更新了吗？

跟随 [YoYouFun LevelUp](https://notes.yoyoufun.cn/002-cocos/进阶课程/LevelUp-课程总纲.html) 的前 55 讲学习。每讲有原文、另一版本的同号讲义和独立实验。沿用原讲的问题，调用路径按本版实现重新推导。

## 按阶段选课

<details>
<summary>第 01–10 课　节点与组件　·　10 讲</summary>

从存档跨平台失败开始，追到活动按钮的位置、显示与点击。

- [01　为什么 Cocos Creator 开发者必须理解 C++](s01_platform_boundary/README.md)
- [02　this.node.x = 100 到底发生了什么](s02_position_write/README.md)
- [03　什么是 World Matrix](s03_world_chain/README.md)
- [04　Transform 为什么要分 position、rotation、scale](s04_srt_anchor/README.md)
- [05　Node 到底是什么，为什么它是 Creator 的核心](s05_reparent/README.md)
- [06　Component 是什么，为什么逻辑要挂在组件上](s06_component_lookup/README.md)
- [07　Node 和 Component 为什么要分开](s07_claim_command/README.md)
- [08　onLoad、start、update 到底什么时候执行](s08_activation_callbacks/README.md)
- [09　active、enabled、destroy 的区别](s09_deferred_destroy/README.md)
- [10　阶段复习：从 API 到引擎数据流](s10_board_states/README.md)

**阶段复习**　ActivityButton · 比较收起、禁交互与销毁，推算两个子脚本的更新资格。

</details>

<details>
<summary>第 11–21 课　游戏启动与帧循环　·　11 讲</summary>

从首场景到帧尾，查清倒计时、移动和相机的先后关系。

- [11　game.init 与 game.run：启动后发生了什么](s11_pacer_startup/README.md)
- [12　Director.tick：一帧到底怎么跑](s12_director_tick/README.md)
- [13　Director 是什么，为什么它是引擎调度中心](s13_system_order/README.md)
- [14　Scene 是什么，加载和切换场景时发生了什么](s14_scene_handoff/README.md)
- [15　Scheduler 和 ComponentScheduler 分别负责什么](s15_timer_first_tick/README.md)
- [16　组件生命周期如何注册、启用和移出调度队列](s16_midframe_component/README.md)
- [17　update、lateUpdate 与 executionOrder](s17_execution_order/README.md)
- [18　active、activeInHierarchy、enabled 在当前帧如何改变调度](s18_disable_in_update/README.md)
- [19　schedule、Action、Tween、Animation 的时间由谁推进](s19_animation_writers/README.md)
- [20　dt、FPS、pause、resume 与 timeScale](s20_time_domains/README.md)
- [21　阶段复习：从游戏启动到一帧结束](s21_loop_lab/README.md)

**阶段复习**　EngineLoopLab · 重开十秒倒计时，回放移动、相机跟随、暂停与切场景。

</details>

<details>
<summary>第 22–36 课　运行时对象与资源　·　15 讲</summary>

让商城商品正确绑定图片，切换赛季时拒绝旧请求。

- [22　Scene 和 Prefab 的序列化数据如何还原成运行时对象](s22_scene_deserialization/README.md)
- [23　UUID、.meta、AssetDB 和属性引用是什么关系](s23_asset_identity/README.md)
- [24　instantiate 一个 Prefab 时发生了什么](s24_prefab_clone/README.md)
- [25　Prefab 实例、属性覆盖与组件引用](s25_prefab_overrides/README.md)
- [26　场景切换、常驻节点与对象生命周期](s26_persistent_roots/README.md)
- [27　节点事件的捕获、目标和冒泡](s27_event_propagation/README.md)
- [28　触摸命中、事件遮挡与坐标转换](s28_touch_cancel/README.md)
- [29　编辑器导入系统与运行时资源系统的区别](s29_asset_identity/README.md)
- [30　resources.load / loadRes 背后的加载流程](s30_load_pipeline/README.md)
- [31　异步加载、预加载、进度和回调竞态](s31_preload_race/README.md)
- [32　资源依赖图、缓存与引用关系](s32_asset_ownership/README.md)
- [33　Texture、SpriteFrame、Atlas 为什么不是同一个对象](s33_atlas_sampling/README.md)
- [34　Asset Bundle、远程资源、CDN 与版本管理](s34_bundle_version/README.md)
- [35　为什么 destroy 节点不等于释放资源](s35_release_timing/README.md)
- [36　阶段复习：从磁盘资源到运行时对象，再到安全释放](s36_board_teardown/README.md)

**阶段复习**　SeasonPanel · 切换赛季，检验乱序图标、监听次数和退出后的资源引用。

</details>

<details>
<summary>第 37–54 课　渲染与绘制　·　18 讲</summary>

从按钮改色追到一次绘制，区分几何、批次和像素。

- [37　Cocos Creator 3.8.7 渲染流程总览](s37_ui_render_flow/README.md)
- [38　Transform Dirty 如何在渲染阶段得到最终 World Matrix](s38_transform_vertices/README.md)
- [39　Local、World、View、Screen 坐标如何转换](s39_coordinate_spaces/README.md)
- [40　Camera、可见性判断与渲染顺序](s40_canvas_camera/README.md)
- [41　Sprite 从 SpriteFrame 到 RenderData 经历了什么](s41_sprite_frame/README.md)
- [42　Assembler 如何生成顶点、UV、颜色和索引数据](s42_sprite_assembler/README.md)
- [43　Label 为什么通常比 Sprite 更复杂](s43_label_cache/README.md)
- [44　Material、Effect、Technique、Pass、Shader 的关系](s44_material_instance/README.md)
- [45　Vertex Shader 和 Fragment Shader 分别做什么](s45_sprite_shader/README.md)
- [46　Texture、Sampler、纹理格式与显存](s46_texture_sampler/README.md)
- [47　Blend、Depth、Stencil 与 Render State](s47_blend_depth_stencil/README.md)
- [48　DrawCall 是什么，CPU 在提交什么](s48_draw_call/README.md)
- [49　两个 Sprite 在什么条件下可以合批](s49_sprite_batching/README.md)
- [50　哪些状态变化会打断合批](s50_batch_breaks/README.md)
- [51　Dynamic Atlas 如何降低 DrawCall](s51_dynamic_atlas/README.md)
- [52　Mask、Graphics、Spine、Particle 的特殊渲染成本](s52_special_renderers/README.md)
- [53　Overdraw 与 Fill Rate：DrawCall 不高为什么仍然会卡](s53_overdraw/README.md)
- [54　阶段复习：一次 UI 修改如何经过 Renderer 到达 GPU](s54_render_review/README.md)

**阶段复习**　RendererLab · 解释按钮变红，分别验证几何更新、批次与像素覆盖。

</details>

[第 55 课　性能诊断入门](s55_performance_evidence/README.md)　·　商城首开 800 ms，压图后为什么反而更慢？

## 怎么学一讲

每讲的**源码精读**直接展示本地 3.8.7 快照中的连续片段，只去掉公共缩进和行尾空白。窄屏可在代码块内左右滑动。点文件名和行号可查看前后文；要沿调用链继续追，翻到课末的**源码定位**。

先在纸上算一次。`Root` 的世界变换为单位矩阵，`Panel.x = 100`，子节点 `Button.x = 30`。先只把 Panel 移到 200，再把它放回 100 并水平放大两倍。Button 的本地 x 没改，世界 x 依次是多少？

<details>
<summary>展开推导：三次世界坐标分别是多少？</summary>

对照 [L003 世界矩阵](s03_world_chain/README.md) 和 [L004 变换分量](s04_srt_anchor/README.md)：先得 130，再是 230，最后是 `100 + 2 × 30 = 160`。

3.8.7 的纯平移模型里，移动 Panel 会让两个孩子的世界结果一起失效；先取 Button 的世界位置，并不要求把另一个孩子也算完。

回到两课的实验，试着解释为什么“标记失效”和“已经重算”不是同一件事。

</details>

## 运行与复验

讲义可以直接阅读。独立实验使用 Deno 2，不需要启动 Creator。

<details>
<summary>运行第一讲 · 命令与预期输出</summary>

阅读讲义无需安装依赖。实验使用本机已有的 Deno 2，本套以 2.9.4 校验。在**仓库根目录**先确认版本，再运行第 01 课：

```powershell
deno --version
```

```powershell
deno run .\learn_3.8cocoscreator\s01_platform_boundary\src\main.ts
```

```text
Web: 浏览器存储 / Java 0
无实例: 缺少绑定 / Java 0
空路径: 目录为空 / Java 1
有路径: 模拟写入失败 / Java 1
已指定目录: 模拟写入成功 / Java 0
```

右侧是模型询问 Java 的次数。缺少绑定和已有指定目录都可能是 0 次，不能靠次数判定写入是否成功。对照 [Android 的目录实现](../engine/3.8.7engine/native/cocos/platform/android/FileUtils-android.cpp#L220)再解释最后一行。这个实验不会读写真实存档。

进入**任一单课目录**后，类型检查和运行命令分别为：

```powershell
deno check --no-lock src/main.ts
```

```powershell
deno run src/main.ts
```

每讲的 `src/main.ts` 都是独立模型，不导入引擎，不要求上一课的输出、网络或额外权限。先用给定输入核对完整日志，再改一个条件。断言失败时回到源码解释差异。正文中使用 `import ... from 'cc'` 的脚本属于 Creator 工程，不能直接当成 Deno 入口。

</details>

<details>
<summary>在 Creator 中复验 · 场景准备与记录</summary>

另建与快照同版的 **3.8.7** 测试工程。按每讲的题目分别搭场景，不需要把所有实验放进一棵树。3.8.7 的 UI 尺寸与锚点在 `UITransform` 上。节点使用向量缩放和四元数旋转，二维角度可以用 `angle`。

- **坐标与启停：** 先用 `Root / Panel / Button`，让祖先变换可控，暂停会回写位置的 Widget、Layout 和动画。做到 [L010 阶段练习](s10_board_states/README.md) 时，在 Panel 下放 `StartButton` 与 `TimeLabel`，开关控制器留在 Panel 外。
- **调度与资源：** 用独立场景记录 Main 切到 MainB 的帧号与回调。再给 [L022 ShopItem](s22_scene_deserialization/README.md) 建两份实例，核对 Potion 和 Sword 的组件引用。由编辑器生成、移动和保存场景、Prefab 与 `.meta`，不手填 UUID。
- **渲染与性能：** 先固定同一相机、材质、数据量与绘制尺寸；每轮只改变一个条件。取调用栈时可用断点，正式采样时去掉断点和逐帧日志。

记录版本、平台、操作、实例、帧号、读写值和复测条件。读取世界位置本身可能触发更新，调试器里不要提前求值。

</details>

<details>
<summary>源码版本与验证边界</summary>

原讲以 2.x 为主。L011、L012、L037 分别跟到 [game.init 与 game.run](s11_pacer_startup/README.md)、[Director.tick](s12_director_tick/README.md) 和 [UI 渲染流程](s37_ui_render_flow/README.md)。

- **源码事实**来自[本地 3.8.7 版本标记](../engine/3.8.7engine/package.json#L3)和对应快照。Web 为主线，WebGL2、具体管线、原生绑定均按单课条件阅读。文中的 `#L` 是这份快照的行号，换版本先按类名、方法名和条件重新定位。带下划线的内部入口用于读源码和断点，不代表项目应直接调用。
- **实验结果**只证明所列输入与简化规则的关系。它们没有启动 Creator、访问服务器或发出 GPU 命令。第 55 课的时间和内存样本是教学数据，不是设备跑分。
- **Web 复验**是给读者的操作步骤。本次没有运行 Creator 编辑器、构建发布包、浏览器实测或真机验收。仓库现有的 [3.8NewProject 版本声明](../3.8NewProject/package.json#L7) 是 **3.8.8**，不能拿它替代本课程的 3.8.7 证据。预览与发布包也要分开记录。
- **课号范围**：原站以 Creator 2.x 为主，本版按同号问题重新推导，不要求两个引擎有相同 API。仓库的[引擎课程总纲](../docs/cocos-engine-course-master-outline.md)还保留历史专题编号，不能用旧编号推断本版内容。

</details>

## 按问题找课

<details>
<summary>按钮只点一次却有多个反应</summary>

- [重开与订阅身份](s08_activation_callbacks/README.md)
- [常驻根重复初始化](s26_persistent_roots/README.md)
- [购买与详情同时触发](s27_event_propagation/README.md)

</details>

<details>
<summary>位置对不上</summary>

- [相机慢一帧](s17_execution_order/README.md)
- [补间与剪辑争写](s19_animation_writers/README.md)
- [怪物头顶血条漂移](s39_coordinate_spaces/README.md)

</details>

<details>
<summary>图片迟到或丢失</summary>

- [同名重建和 UUID](s23_asset_identity/README.md)
- [换装项显示旧头像](s30_load_pipeline/README.md)
- [旧赛季覆盖新赛季](s31_preload_race/README.md)
- [背包与商城共用图集](s32_asset_ownership/README.md)

</details>

<details>
<summary>DrawCall 已经很少却仍然卡</summary>

- [倒计时改字](s43_label_cache/README.md)
- [提交与耗时](s48_draw_call/README.md)
- [透明层覆盖](s53_overdraw/README.md)
- [商城卡顿诊断](s55_performance_evidence/README.md)

</details>

---

[完整大纲](课程大纲.md)　·　[2.4.15 课程](../learn_2.4cocoscreator/README.md)　·　[返回仓库](../README.md)
