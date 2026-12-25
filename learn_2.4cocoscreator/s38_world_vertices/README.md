# 第 38 课｜Transform Dirty 如何在渲染阶段得到最终 World Matrix

Creator 2.4.15 · Web · Stage04<br>
[LevelUp L038 原课](https://notes.yoyoufun.cn/002-cocos/进阶课程/04_Renderer/L038-TransformDirty如何在渲染阶段得到最终WorldMatrix.html) · [3.8.7 同课](../../learn_3.8cocoscreator/s38_transform_vertices/README.md)

> **关键点**　一次父级写入可能改变许多后代的世界顶点。标记失效、重算矩阵、改写顶点要分别计数。

**本课目标：** 从父子矩阵关系解释 Dirty，区分写状态、传播、读取和世界顶点更新，比较层级与查询频率对工作的影响。

[源码精读](#reading) · [实验结果](#lab) · [练习](#practice) · [源码定位](#sources)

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

1. `Node.setScale` 和 `setPosition` 修改本地输入；`setLocalDirty` 先标记**本节点**。

   缩放需更新本地和世界变换；纯位置写入有只设世界变换流程位的路径。这里没有遍历 300 个后代逐个改布尔值。

2. 若业务用 `getWorldMatrix`，`_updateWorldMatrix` 先递归到父级，再按需计算世界矩阵，计算后把直接孩子标为待算。

   读取 Icon 可能让这条链先完成，未读取的兄弟仍可延后。

3. 若进入 WebGL 绘制，RenderFlow 在本地与世界变换步骤处理需要的矩阵。

   非根节点的世界步骤进入时增加 `worldMatDirty`，直到后续流程返回才减回去。子节点遍历把要求向下传。

   外层计数仍然有效时，`Assembler2D.fillBuffers` 会更新世界顶点。业务提前读完矩阵并不会清除这条渲染通知。

### 为什么读到正确位置后还要动顶点？

取一个中心锚点、宽 `w` 高 `h` 的矩形。左下角的局部值仍是 `(-w/2,-h/2)`，但顶点缓冲中的世界坐标也依赖祖先。

平移不要求重新计算纹理 UV，更新矩阵也不会自动抹掉所有消费者自己的缓存。这里讨论普通 Web Simple Sprite；保留局部顶点交给着色器的实现要另查。

<a name="reading"></a>

### 源码精读：父级 scale 的变化怎样传到 Icon 的四个角？

**1. 先看输入有没有实际改变**<br>
[CCNode.js:2683–2693](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L2683-L2693)

```js
if (trs[7] !== x || trs[8] !== y || trs[9] !== z) {
    trs[7] = x;
    trs[8] = y;
    trs[9] = z;
    this.setLocalDirty(LocalDirtyFlag.ALL_SCALE);
    !CC_NATIVERENDERER && (this._renderFlag |= RenderFlow.FLAG_TRANSFORM);

    if (this._eventMask & SCALE_ON) {
        this.emit(EventType.SCALE_CHANGED);
    }
}
```

把 Panel 的缩放从 1 改到 2，分量比较命中，写入 `_trs` 并标记缩放失效。再写相同的三项不会进入这个分支。此时还没有逐个改写 300 个后代的顶点。

**2. 看计数器包住了哪一段遍历**<br>
[render-flow.js:35–50](../../engine/2.4.15engine/cocos2d/core/renderer/render-flow.js#L35-L50)

```js
_proto._worldTransform = function (node) {
    _batcher.worldMatDirty ++;

    let t = node._matrix;
    let trs = node._trs;
    let tm = t.m;
    tm[12] = trs[0];
    tm[13] = trs[1];
    tm[14] = trs[2];

    node._mulMat(node._worldMatrix, node._parent._worldMatrix, t);
    node._renderFlag &= ~WORLD_TRANSFORM;
    this._next._func(node);

    _batcher.worldMatDirty --;
};
```

进入世界变换步骤时加一，合成父子矩阵、清节点标志，再继续后面的流程，返回后才减一。因此处理后代时仍可通过计数器知道祖先发生过变换。

**3. 检查孩子即使没改局部坐标也能收到的标志**<br>
[render-flow.js:92–102](../../engine/2.4.15engine/cocos2d/core/renderer/render-flow.js#L92-L102)

```js
let worldTransformFlag = batcher.worldMatDirty ? WORLD_TRANSFORM : 0;
let worldOpacityFlag = batcher.parentOpacityDirty ? OPACITY_COLOR : 0;
let worldDirtyFlag = worldTransformFlag | worldOpacityFlag;

let children = node._children;
for (let i = 0, l = children.length; i < l; i++) {
    let c = children[i];

    // Advance the modification of the flag to avoid node attribute modification is invalid when opacity === 0.
    c._renderFlag |= worldDirtyFlag;
    if (!c._activeInHierarchy || c._opacity === 0) continue;
```

计数器非零就把 `WORLD_TRANSFORM` 混入子节点的标志。标记之后还会跳过层级未激活或透明度为零的孩子，所以标记数量不是本轮实际填充的顶点数量。

**4. 从填缓冲的入口进入世界顶点更新**<br>
[assembler-2d.js:100–110](../../engine/2.4.15engine/cocos2d/core/renderer/assembler-2d.js#L100-L110)

```js
fillBuffers (comp, renderer) {
    if (renderer.worldMatDirty) {
        this.updateWorldVerts(comp);
    }

    let renderData = this._renderData;
    let vData = renderData.vDatas[0];
    let iData = renderData.iDatas[0];

    let buffer = this.getBuffer(renderer);
    let offsetInfo = buffer.request(this.verticesCount, this.indicesCount);
```

条件检查的是渲染器当前的 `worldMatDirty`。脚本曾经读到正确世界矩阵，不表示组装器中缓存的四个角也已经改写。

**5. 把左下角代入非纯平移分支**<br>
[assembler-2d.js:77–85](../../engine/2.4.15engine/cocos2d/core/renderer/assembler-2d.js#L77-L85)

```js
let al = a * vl, ar = a * vr,
bl = b * vl, br = b * vr,
cb = c * vb, ct = c * vt,
db = d * vb, dt = d * vt;

// left bottom
verts[vertexOffset] = al + cb + tx;
verts[vertexOffset + 1] = bl + db + ty;
vertexOffset += floatsPerVert;
```

`al + cb + tx` 把局部横纵分量经过线性变换，再加世界平移。题中 Icon 原点已随父级到达 (240, 70)；若左下角不在原点，顶点还要叠加缩放后的局部偏移。

## TransformProbe：分别改根、路径长度和读取频率

用编辑器搭 `Canvas / Root / Level1 / Level2 / Marker`，Marker 放显眼的 Sprite，每级设置不同的位移、角度和缩放。

先只改 Root、再改 Level1、再只动 Marker，短时间采样世界锚点。

随后让 Root 的角度在 ±20° 摆动，对比同等数量的平铺和深链，记录移动根与叶子的差别。最后再增加每次写后的读取，比较变换调用栈。

测耗时前移除打印和 Watch 表达式。

```ts
// Creator 2.4.15 组件方法片段，root、marker 已绑定。
update() { this.root.angle = 20 * Math.sin(++this.tick * 0.02); }
lateUpdate() { this.marker.convertToWorldSpaceAR(cc.v2(), this.sample); }
```

`tick` 从 0 开始，`sample` 预先分配为`cc.Vec2`。先用下面的数值模型检验哪些工作可以合并。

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

本版在父级重算时才标记子级，读取结束后世界矩阵已干净，渲染变换要求仍可保留。

末行把 300 个后代抽象成平铺或深链，统计访问一个末端节点所需的失效路径长度；不代表所有节点总共只算这几次，也不模拟真实帧耗时。

## 两个容易漏掉的放大器

先看布局：文字宽度变化，父 Layout 重排兄弟，兄弟本地位置变化，又使其世界结果失效。

把动画只放在确实需要缩放的容器上，静止的 Header 或 Footer 可以独立；先分开录制列表换字和整体缩放，再检查是否互相触发。

再看 ScrollView：500 个等高 Item，每帧逐个调 `Node.getBoundingBoxToWorld` 还可能递归合并活动后代的矩形。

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
<summary>按讲解顺序查阅 · 10 处源码</summary>

**结算面板只改了 scale，为什么 300 个后代都可能受影响？**

- Node.setScale　[CCNode.js:2658](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L2658)
- setPosition　[CCNode.js:2574](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L2574)
- setLocalDirty　[CCNode.js:3132](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L3132)
- getWorldMatrix　[CCNode.js:3175](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L3175)
- _updateWorldMatrix　[CCNode.js:3118](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L3118)
- 计算世界矩阵　[CCNode.js:787](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L787)
- 本地与世界变换步骤　[render-flow.js:29](../../engine/2.4.15engine/cocos2d/core/renderer/render-flow.js#L29)
- 子节点遍历　[render-flow.js:92](../../engine/2.4.15engine/cocos2d/core/renderer/render-flow.js#L92)
- Assembler2D.fillBuffers　[assembler-2d.js:100](../../engine/2.4.15engine/cocos2d/core/renderer/assembler-2d.js#L100)

**两个容易漏掉的放大器**

- Node.getBoundingBoxToWorld　[CCNode.js:3491](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L3491)

</details>

## 本课小结

父级决定世界结果，Dirty 决定何时再算，读取会改变计算时机。下一课从算出的世界点出发，跨过相机投影找到屏幕位置。

---

[上一课：37 渲染全程](../s37_render_flow/README.md)　·　[下一课：39 坐标空间](../s39_camera_conversion/README.md)

[课程首页](../README.md)　·　[全部课次](../课程大纲.md)
