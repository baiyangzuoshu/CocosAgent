# 第 38 课｜Transform Dirty 如何在渲染阶段得到最终 World Matrix

Creator 3.8.7 · Web · Stage04<br>
[LevelUp L038 原课](https://notes.yoyoufun.cn/002-cocos/进阶课程/04_Renderer/L038-TransformDirty如何在渲染阶段得到最终WorldMatrix.html) · [2.4.15 同课](../../learn_2.4cocoscreator/s38_world_vertices/README.md)

> **关键点**　一次父级写入可能改变许多后代的世界顶点。标记失效、重算矩阵、改写顶点要分别计数。

**本课目标：** 从父子矩阵关系解释 Dirty，区分写状态、传播、读取和世界顶点更新，比较层级与查询频率对工作的影响。

[实验结果](#lab)　·　[练习](#practice)　·　[源码定位](#sources)

## 结算面板只改了 scale，为什么 300 个后代都可能受影响？

一个 `Panel` 包含 `Header`、`List` 和 `Footer`，连同装饰、列表项共 300 个后代。

弹出动画只缩放 Panel，脚本并未逐个移动 Item，Profiler 却显示变换工作增加。先问：缓存里保存的到底是相对于父级的位置，还是放进场景后的位置？

![结算面板只有一次缩放，Header、List 和 Footer 的后代都可能需要不同的世界坐标。](../../docs/cocos-creator-levelup/38.svg)

### 从 Local 到 World

把节点的平移、旋转、缩放合成本地矩阵 `L`。按列向量约定，`W子 = W父 × L子`，点 `p` 的世界位置是 `W子 × p`。

只看平移，Panel 在 `(100,50)`，Icon 相对 Panel 在 `(20,10)`，原点就是 `(120,60)`。

只把 Panel 的 x 改到 200，Icon 的局部输入一字不动，世界原点却变成 `(220,60)`。

在这个新位置把父缩放设为 2，得到 `(240,70)`，不是把 `(220,60)` 整体乘 2。

### 哪个结果需要重算，由谁来算？

Dirty 表示旧的派生值已不可靠，不表示图像立刻刷新。静止分支可以沿用结果；连续写 `100、120、150` 时，如果中间无人读取，最后一次求值就能拿到所需位置。

每次写后都查坐标，可能把本可跳过的两次中间计算变成必须完成的工作。

1. `Node.setScale` 和 `setPosition` 修改本地输入，`invalidateChildren` 用待处理数组向下传播变换位。

   祖先缩放也会影响子级世界位置，所以传给后代时还并入 `POSITION`。已标记的节点有短路条件。此处不能照搬旧版 RenderFlow 的计数器。

2. 读取 `worldMatrix` 时，`updateWorldTransform` 沿连续的脏祖先向上收集，再逐级向下算。

   纯平移可以只重算位置；无斜切的旋转缩放路径用 `Mat4.fromSRT` 生成局部矩阵，再左乘父矩阵。

3. 即使矩阵已经算完，`Simple.fillBuffers` 仍比较节点和组件保存的变化版本，也检查 `vertDirty`。

   命中任一条件就把局部四角乘最新世界矩阵，写入顶点块。变化版本并非每次赋值加一：帧末操作推进全局版本，组件则保留自己上次消费的版本。

### 为什么读到正确位置后还要动顶点？

取一个中心锚点、宽 `w` 高 `h` 的矩形。左下角的局部值仍是 `(-w/2,-h/2)`，但顶点缓冲中的世界坐标也依赖祖先。

平移不要求重新计算纹理 UV，更新矩阵也不会自动抹掉所有消费者自己的缓存。这里讨论普通 Web Simple Sprite；保留局部顶点交给着色器的实现要另查。

## TransformProbe：分别改根、路径长度和读取频率

用编辑器搭 `Canvas / Root / Level1 / Level2 / Marker`，Marker 放显眼的 Sprite，每级设置不同的位移、角度和缩放。

先只改 Root、再改 Level1、再只动 Marker，短时间采样世界锚点。

随后让 Root 的角度在 ±20° 摆动，对比同等数量的平铺和深链，记录移动根与叶子的差别。最后再增加每次写后的读取，比较变换调用栈。

测耗时前移除打印和 Watch 表达式。

```ts
// Creator 3.8.7 组件方法片段，root、marker 已绑定。
update() { this.root.angle = 20 * Math.sin(++this.tick * 0.02); }
lateUpdate() { this.marker.getWorldPosition(this.sample); }
```

`tick` 从 0 开始，`sample` 预先分配为`Vec3`。先用下面的数值模型检验哪些工作可以合并。

<a name="lab"></a>

在本课目录运行[独立实验](src/main.ts)：

```powershell
deno run src/main.ts
```

**模型结果**　相同的最终位置，不同的计算次数

| 读取方式 | 最终 x | 矩阵重算 | 顶点待更新 |
| --- | --- | --- | --- |
| 合并读 | 170 | 2 | 是 |
| 边写边读 | 170 | 6 | 是 |

<details>
<summary>展开完整运行日志</summary>

```text
初始: 120,60
移动父级: 220,60
再缩放: 240,70
合并读取: x=170 重算2 顶点待更新true
边写边读: x=170 重算6 顶点待更新true
失效路径: 平铺改根2 深链改根301 深链改叶1
```

</details>

**日志读法：** 前三行计算 Icon 的世界位置。三写测试从已缓存状态开始，统计父、子两份世界变换的重算次数：最后读一次为 2，每写就读为 6。

本版写入先标记子级，求值会清掉相应的求值需求，节点变化版本仍可与上次提交的版本不同。

末行把 300 个后代抽象成平铺或深链，统计访问一个末端节点所需的失效路径长度；不代表所有节点总共只算这几次，也不模拟真实帧耗时。

## 两个容易漏掉的放大器

先看布局：文字宽度变化，父 Layout 重排兄弟，兄弟本地位置变化，又使其世界结果失效。

把动画只放在确实需要缩放的容器上，静止的 Header 或 Footer 可以独立；先分开录制列表换字和整体缩放，再检查是否互相触发。

再看 ScrollView：500 个等高 Item，每帧逐个调 `UITransform.getBoundingBoxToWorld` 还会检查满足条件的直接子节点，用其世界矩阵变换矩形。

若只有十几个可见，可按滚动偏移与行高先算首尾索引，预留少量缓冲并复用节点。固定同一份 500 条数据，先数查询次数，再比较滚动帧耗时。

<a name="practice"></a>

## 练习

1. **概念：** 父级缩放后必须修改 Icon 的本地坐标吗？
2. **应用：** 只有 List 要缩放，改哪一层？
3. **排错：** Marker 看起来落后一帧怎么办？

<details>
<summary>展开参考答案</summary>

1. 不必。改变的是解释原坐标的父空间。
2. 改 List 或更小的视觉容器，而不是整个 Panel，以免无关分支一起失效。

3. 记录写入、查询和绘制的先后，查 Tween、动画、Layout 是否在查询之后又写了位置；若静止仍忙，再查浮点抖动与反复求包围盒。

</details>

<a name="sources"></a>

## 源码定位

<details>
<summary>按讲解顺序查阅 · 9 处源码</summary>

**结算面板只改了 scale，为什么 300 个后代都可能受影响？**

- Node.setScale　[node.ts:2550](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L2550)
- setPosition　[node.ts:2422](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L2422)
- invalidateChildren　[node.ts:2279](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L2279)
- worldMatrix　[node.ts:1909](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L1909)
- updateWorldTransform　[node.ts:2311](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L2311)
- Simple.fillBuffers　[simple.ts:98](../../engine/3.8.7engine/cocos/2d/assembler/sprite/simple.ts#L98)
- 最新世界矩阵　[simple.ts:68](../../engine/3.8.7engine/cocos/2d/assembler/sprite/simple.ts#L68)
- 帧末操作　[node.ts:2947](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L2947)

**两个容易漏掉的放大器**

- UITransform.getBoundingBoxToWorld　[ui-transform.ts:625](../../engine/3.8.7engine/cocos/2d/framework/ui-transform.ts#L625)

</details>

## 本课小结

父级决定世界结果，Dirty 决定何时再算，读取会改变计算时机。下一课从算出的世界点出发，跨过相机投影找到屏幕位置。

---

[上一课：37 渲染全程](../s37_ui_render_flow/README.md)　·　[下一课：39 坐标空间](../s39_coordinate_spaces/README.md)

[课程首页](../README.md)　·　[全部课次](../课程大纲.md)
