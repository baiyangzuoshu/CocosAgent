# ECS 2D 引擎架构

[返回引擎首页](../README.md) · [放大架构图](architecture.svg) · [放大系统依赖图](frame-schedule.svg)

两张图对应 [ECS 2D 0.9.1](../package.json) 的默认 Web 运行时。Creator 2.4.15 提供工程格式与行为参照。发布后的网页使用自己的 [Engine](../src/index.js)、[World](../src/ecs.js) 和 [WebGL 设备](../src/device.js)，可以单独启动。

![从 Creator 工程到 Web 播放器，运行时以 World 为共享数据核心，时钟与调度器驱动模拟、渲染和输出。](architecture.svg)

## 一个精灵怎样出现在屏幕上

以 `node.setPosition(x, y)` 移动带有 Sprite 的节点为例。

1. **写入局部坐标。** [Node](../src/index.js) 只持有引擎与实体句柄。已有的 `Local` 字段直接写入 [World 的组件池](../src/storage.js)。查询期间需要增删组件或销毁实体时，使用[命令缓冲](../src/commands.js)，在 `Commit` 处理。
2. **求出世界坐标。** [Transform](../src/scene.js) 按父节点优先的顺序传播矩阵。若精灵绑定了动态刚体，[Collision](../src/physics.js) 还可能在渲染前回写位置。
3. **按相机筛选。** [Geometry](../src/scene.js) 更新精灵四边形。[Views 和 Cull](../src/render.js) 使用相机、继承状态、纹理就绪状态和绘制顺序确定可见列表。组件池的行号不决定屏幕遮挡顺序。
4. **提交绘制。** [Batch](../src/render.js) 在 `RenderFrame` 中记录批次、顶点与变化区间。`VertexUpload` 只上传需要改写的区间。`Submit` 交给[设备后端](../src/device.js)，一次提交可以产生多次 `drawElements`。

## 一帧中的依赖

![默认 17 个系统的执行编号和阶段依赖。浅蓝色标出的 6 个系统会在没有模拟步时运行，随后执行所有 6 个渲染系统。](frame-schedule.svg)

[系统声明](../src/systems.js)中的 `reads` 和 `writes` 连接阶段产物，`access` 描述所访问的组件、资源和外部操作。[调度器](../src/schedule.js)先验证依赖和访问冲突，再按编号顺序在单线程执行。图中分支代表数据依赖。

| 默认主循环 | 模拟或准备 | 渲染 |
| --- | --- | --- |
| 时间不足一个固定步，或暂停模拟 | 仅执行 04、05、06、08、09、10。08 可上传已解码的纹理，队列中的异步结果留到模拟步处理 | 12–17 执行一次 |
| 累积了 1–5 个固定步 | 每步依次执行 01–11。已交付的输入不会重复消费 | 全部模拟步结束后，12–17 执行一次 |
| 积压超过 5 个固定步 | 最多执行 5 步，用 `clock.dropped` 记录舍弃的完整步，保留小数余量 | 12–17 执行一次 |

以上时序适用于 [Engine.advance](../src/index.js) 驱动的正常显示帧。手动执行 `step(0)` 仍会推进一次模拟。[时钟与事件](../src/timeline.js)和[调度验证记录](runtime.md)给出了暂停、恢复与延迟销毁的细节。

在 `ecs-engine` 目录可直接查看本地版本编译后的执行顺序与依赖。

```sh
node --input-type=module -e "import {systems} from './src/systems.js'; console.table(systems().describe().map(({name,phase,idle,reads,writes})=>({name,phase,idle,reads:reads.join(' + '),writes:writes.join(' + ')})))"
```
