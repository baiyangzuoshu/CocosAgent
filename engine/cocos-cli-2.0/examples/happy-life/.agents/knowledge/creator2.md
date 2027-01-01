# Creator 2.4 工程迁移

输入的 project.json 决定来源版本，运行基线是 2.4.15。迁移器以 assets 下的 .meta UUID 关联资源，以 settings/builder.json 的 startScene 或 settings/project.json 的 start-scene 选择首场景。没有设置时会采用首个场景，请核对 inventory.json 的 start。

- src/main.ts 注册视图、脚本、别名和入口。src/launch.ts 负责场景与资源加载。控制器在 src/game，布局在 src/views，同一文件内的 slot 供节点和组件交叉引用。
- .fire 的声明树包含场景容器，清单 count 只统计 cc.Node。校验时每个场景多计一个节点，Prefab 不加。组件和按钮事件需分别核对。
- 动画、Spine、材质和动态加载需在浏览器复验。静态检查无法证明动态绑定或输入有效。tests/play.mjs 默认启动场景并实例化 resources 下的 Prefab，项目业务需要单独补测试。
