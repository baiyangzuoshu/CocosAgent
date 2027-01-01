# M3 场景、Prefab 与脚本

[开发计划](../开发计划.md) · [Node 测试](../tests/scripts.test.js) · [浏览器测试](../tools/trace-scripts.js) · [实测 JSON](benchmarks/m3-scripts.json)

## 首次有效绘制

ECS 0.4.0，Windows x64，Node.js 24.15.0，Chromium 159.0.8154.6，WebGL 1 / SwiftShader，960×640。原始 [helloworld.fire](../../2.4NewProject/assets/Scene/helloworld.fire)、[HelloWorld.js](../../2.4NewProject/assets/Script/HelloWorld.js) 和 [.meta](../../2.4NewProject/assets/Script/HelloWorld.js.meta) 由 M0 输入清单校验。测试变体只改内存中的对象数组。

| 输入 | ECS 文字 | 首帧 GL 绘制 | 文字覆盖像素 | 相对独立文字画布的不同字节 |
| --- | --- | --- | --- | --- |
| 注册原脚本 | Hello, World! | 3 | 6,353 | 0 |
| 仅改脚本的 text 字段 | ECS 2.4.15 | 3 | 4,825 | 0 |
| 未注册 | Label | 3 | 2,728 | 0 |
| 引用越界 | 导入中止 | 未绘制 | 无 | 无 |

已注册时 `onLoad` 各运行一次，`this.label` 指向序列化对象 11 的 Label，赋值直接更新 ECS。对照程序读取首帧，再用独立 Canvas 2D 将期望字符串画到同一位置，比较整幅 RGBA，最后移除文字并统计红通道变化的像素。两条已注册路径的矩形宽度分别为 343 和 307 像素，均足以显示完整的单行文字。损坏输入报 `assets/Scene/helloworld.fire[14].label`，没有调用脚本，剩余节点、纹理均为零。

像素结果验证的是这个浏览器内的 ECS 文字绘制，未证明整幅画面与 Creator 完全相同。M0 保留[未注册对照](benchmarks/m3-diff.json)，Creator 与 ECS 各 11 帧，hello 的 19 处字段差异不变，其余两个样例无差异。M2 的三帧生命周期探针和示例浏览器测试也通过。首次示例复测在点击播放按钮时超过 9 秒，等待上限改为 30 秒后重新运行通过，保留全部交互和绘制断言。

## 使用

[示例工程](../demo/scenes.js)显式选择可信模块。[预览服务](../tools/serve.js)在返回原 JavaScript 文件时加一层[函数包装](../tools/script-module.js)，以参数传入 `cc`。场景数据不执行任意脚本字符串，工程代码与页面自身拥有相同权限。

```js
import { importCreator, saveCreator, restoreCreator } from '../src/creator.js';

const Type = engine.scripts.register(meta, install);
const scene = importCreator(engine, records, { frames, path });
const instance = scene.nodes.get(2).getComponent(Type);
console.log(instance.label.string, scene.diagnostics);
const saved = JSON.parse(JSON.stringify(saveCreator(scene)));
scene.root.destroy();
engine.stepOnce();
const restored = restoreCreator(engine, saved, { frames });
```

- [注册表](../src/scripts.js)接受 `cc.Class({ extends: cc.Component, properties, editor: { executionOrder }, ... })` 子集。用 JavaScript 元数据 UUID 生成保留 5 或 2 位前缀的压缩形式。显式注册表属于 Engine，实例归所属实体的 `ScriptInstances` 组件。脚本动态挂载用 `node.addComponent(Type, fields, enabled)`。
- [导入](../src/creator.js)检查树和组件归属，为每个实例分配独立索引表，解析节点、Label、脚本之间的前向引用、数组和传入的资源 UUID。未知类型保留原警告，另给出带路径、对象索引和字段的诊断。解析失败时释放本次新节点和新纹理，恢复共享引用和视口，不冲掉其他实例的命令。脚本自行产生的外部副作用无法自动撤销。
- [生命周期](../src/lifecycle.js)按同一激活批次的执行顺序先 onLoad 再 onEnable。活跃节点上初始禁用的脚本也运行 onLoad。start 首次启用时执行一次。update 和 lateUpdate 分别排序。更新中新增组件在尾部 start，下步参与更新。禁用立即停止后续更新，销毁时仅对加载过的组件调用 onDestroy。参照 [node-activator](../../engine/2.4.15engine/cocos2d/core/node-activator.js#L219)、[组件调度](../../engine/2.4.15engine/cocos2d/core/component-scheduler.js#L451)和[执行顺序专题](../../learn_2.4cocoscreator/s17_execution_order/README.md)。
- [快照](../src/scene-data.js)保存导入对象表、实例命名空间、原有节点的父子顺序、位置、缩放、角度、锚点、大小、激活、分组、透明度、Label 和声明的脚本属性。支持原节点上的动态脚本，拒绝外部节点或组件引用。加载时需提供脚本注册表和资源映射。多实例共享纹理，内部引用独立，克隆同一个快照到仍在运行的 World 时传入新的 `instanceId`。

范围限定为上述未编译场景和 Prefab 子集。没有实现完整的 Creator 类库、任意原生组件代理、脚本依赖打包或编辑器回写。快照保留未修改的原始记录，暂不保存任意新增节点、已销毁的原节点和完整 GPU 状态。Node 的代用图像与文字绘制器只用于无窗口测试。

## 复跑

在 `ecs-engine` 目录，按[运行说明](../README.md)设置已有 Playwright 和 Chromium。双端对照使用 M0 的参考构建。Node 共 67 项，其中脚本与往返 9 项。

```powershell
npm.cmd test
npm.cmd run trace:scripts
npm.cmd run trace:lifecycle
npm.cmd run trace
npm.cmd run test:web
```
