# Cocos Creator 2.4.15 源码精读（5 篇）

按 LevelUp 课号学习，请从 [2.4.15 课程首页](../learn_2.4cocoscreator/README.md)或[逐讲大纲](../learn_2.4cocoscreator/课程大纲.md)进入。下面 01–05 是五篇独立的调用链精读，不对应 L001–L005。第一篇提供可运行模型与测试，后四篇的 `src/` 是分步摘录，配合流程图阅读，不要单独执行。

以仓库中的 Creator **2.4.15** 源码为依据，沿 Web 运行时的真实调用链学习引擎。课程以源码位置和源码片段为主；是否需要独立实现或运行验证按课题决定，并说明证据边界。

- [第 01 课：场景激活、逐帧更新与场景树遍历](s01_game_startup/README.md)
- [第 02 课：节点销毁，从 `destroy()` 到延迟清理](s02_node_destruction/README.md)
- [第 03 课：组件调度，注册、排序与帧内变更](s03_component_scheduler/README.md)
- [第 04 课：渲染流程，从场景节点到 WebGL draw call](s04_rendering_flow/README.md)
- [第 05 课：资源加载管线，从 `cc.loader` 到 AssetManager Task](s05_asset_loading_pipeline/README.md)
