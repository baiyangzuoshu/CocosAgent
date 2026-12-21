# 第 56 课｜渲染过程：节点树遍历与 Sprite 顺序提交

Creator 2.4.15 · WebGL · 本地补充课 · [独立实验](src/main.ts)

> **关键点**　五个 Sprite 分成三批。A2 和 B 可以跨父节点合批；轮到同样用 H1 的 B1 时，第一批已结束。

**本课目标：** 给你一棵节点树，先写出 Sprite 的收集顺序，再算出每批从哪个索引开始、画多少个三角形，最后用 WebGL 的绘制参数核对。

第 55 课提醒我们，面板上的 DrawCall 不是节点数。这一课要把三次绘制追溯到五个具体的 Sprite。

[遍历顺序](#order)　·　[拆批过程](#batch)　·　[绘制参数](#draw)

[源码精读](#reading) · [实验结果](#lab) · [练习](#practice) · [源码定位](#sources)

先看已经排好序的树。`H1`、`H2` 表示两种不同的材质哈希，区别来自最终绑定的两张纹理。

**A2 和 B 不在同一个父节点下，能合批吗？B1 和 A 使用同一张纹理，能回到第一批吗？**

![Canvas 先访问 A 及其子节点 A1、A2，再到 B 和 B1。依次是三批：A 与 A1，A2 与 B，B1 单独一批。](../../docs/cocos-creator-levelup/56.svg)

<details>
<summary>展开节点树、材质哈希与 zIndex</summary>

```text
Scene
└── Canvas                 不画自身
    ├── A     H1  zIndex = 0
    │   ├── A1  H1  zIndex = -100
    │   └── A2  H2  zIndex = 100
    └── B     H2  zIndex = 1
        └── B1  H1  zIndex = 0
```

</details>

**基线条件：** 非编辑器 WebGL，五个已激活的普通 2D `Sprite.Type.SIMPLE`，贴图已就绪，关闭动态合图。除指定差异外，分组、渲染状态和顶点格式相同。

只用同一台可见相机、一个匹配 `opaque` 阶段的 Pass、同一对未换页的顶点与索引缓冲；没有额外绘制、遮罩或深度遮挡。下文的数量只算这五个 Sprite。

第十三节单独加入 Mask。

## 一、渲染入口：从哪棵树开始？

从 `Director.mainLoop` 的 `EVENT_AFTER_UPDATE` 往下看。

正常帧完成延迟销毁后，发出 `EVENT_BEFORE_DRAW`，调用 `renderer.render(this._scene, deltaTime)`，返回后才发 `EVENT_AFTER_DRAW`。

`renderer.render` 重置绘制计数，有场景时进入 `RenderFlow.render`：

```js
_batcher.reset();
_batcher.walking = true;
RenderFlow.visitRootNode(rootNode);
_batcher.terminate();
_batcher.walking = false;
_forward.render(_batcher._renderScene, dt);
```

这里有两个不同的场景对象。传给 `visitRootNode` 的是 **`cc.Scene` 节点树**，节点上挂着 Sprite 等组件。

交给 `_forward.render` 的是底层渲染场景，里面有 Model、Camera 和 Light。中间的工作是把前者的一次遍历转换为后者能绘制的一组数据。

`reset` 移除上帧由批处理器生成的 Model，复位池、缓冲区偏移和当前材质。遍历时收集数据，`terminate` 收最后一批并上传，最后才按相机绘制。

**走到一个 Sprite、结束一个批次、发出一次绘制是三个不同的时刻。**

## 二、遍历之前，兄弟节点如何排序？

### 2.1 添加和移动节点

`parent.addChild(child)` 最终设置 `child.parent`。父节点的 children 数组追加孩子，并给父节点置 `FLAG_CHILDREN`。

移走最后一个孩子会清除此位。调用 `setSiblingIndex` 会直接挪动数组里的元素，并通知父节点需要重新排序。

### 2.2 zIndex 与 arrivalOrder

看 zIndex 的读写和 `_updateOrderOfArrival`。

`_localZOrder` 高 16 位放 `zIndex`，低 16 位放 `arrivalOrder`。父节点排序前按当前数组顺序重新给孩子编号。

因此 `zIndex` 小的在前；相同时保持当前兄弟顺序，而不是永远按对象创建时间排列。

### 2.3 为什么修改后不一定立刻看到新顺序？

改变 `zIndex` 会经 `_onSiblingIndexChanged` 通知父节点。

`_delaySort` 用 `_reorderChildDirty` 避免重复登记，并在 `EVENT_AFTER_UPDATE` 调用 `sortAllChildren`。

在普通 `update` 里连续改三次，同一父节点只需登记一次。若本帧的事件已经过去，不应假定绘制前还有一次排序。

### 2.4 排的是一层，不是整棵树

`sortAllChildren` 对当前父节点的 `_children` 做插入排序：取出一个孩子，把左边 `_localZOrder` 更大的兄弟向右挪，再把它放进空位。

比如 `[A(2), B(0), C(1)]` 排成 `[B, C, A]`。渲染时直接读这个数组，不再把全场 Sprite 按 `zIndex` 排一遍。

回到开头：实验故意先添加 B 再添加 A，先添加 A2 再添加 A1。两层各自排序后，Canvas 的孩子是 `[A, B]`，A 的孩子是 `[A1, A2]`。

## 三、RenderFlow 如何选择当前节点要做的事？

### 3.1 `_renderFlag` 是一组位标记

打开 render-flow.js 的常量表。这里的数字是该快照的内部实现，业务代码不应手写这些值。

- **`DONOTHING` / `BREAK_FLOW`**（1 / 2）：返回空流程、中断后续步骤。
- **`LOCAL_TRANSFORM`**（4）：更新本地矩阵。
- **`WORLD_TRANSFORM`**（8）：合成世界矩阵。
- **`UPDATE_RENDER_DATA`**（16）：要求 Assembler 更新渲染数据。
- **`OPACITY` / `COLOR`**（32 / 64）：传递透明度变化、更新顶点颜色。
- **`RENDER`**（128）：检查批次并写入当前组件数据。
- **`CHILDREN`**（256）：遍历孩子。
- **`POST_RENDER`**（512）：子树结束后执行收尾操作。

一个已准备好的叶子 Sprite 如果只剩 `128`，仍会执行 `_render`。带孩子的 Sprite 可以是 `128 + 256 = 384`。

再加上世界矩阵待更新位就是 `392`。这三个例子描述的是某次访问，不是三种固定节点类型。

### 3.2 为什么先画自己，再访问孩子？

`RenderFlow` 只有两个关键字段：`_func` 是当前步骤，`_next` 指向下一步。

`getFlow` 从高位向低位扫描，每次用 `createFlow` 把新步骤接在链头。以 `392` 为例：

```text
先找到 256：_children → EMPTY_FLOW
再找到 128：_render → _children → EMPTY_FLOW
最后找到 8：_worldTransform → _render → _children → EMPTY_FLOW
```

所以扫描从高位到低位，执行却从低位到高位。第一次遇到某种组合时，`init` 把生成的链缓存到 `flows[flag]`。

其他同标记节点复用的是处理步骤，各自的顶点和纹理仍由各自的组件提供。

世界矩阵和渲染数据等脏位处理后会清除。`RENDER` 不会因为本帧已经写入过就自动清除。**静止的 Sprite 可以复用几何计算结果，但仍要进入本帧的缓冲区。**

## 四、真正的节点树递归在哪里？

`visitRootNode` 先校验待检查的渲染组件，必要时补算场景根的世界矩阵，再调用 `flows[rootNode._renderFlag]._func(rootNode)`。

继续跟进 `_children`，找下面两行的区别：

```js
flows[c._renderFlag]._func(c);
this._next._func(node);
```

第一行在循环**里面**，进入孩子 `c` 自己的流程。如果它也有 `CHILDREN` 位，就间接再次调用 `_children`。

等它和整棵子树处理完，父节点的循环才会访问下一个兄弟。第二行在循环**之后**，继续当前父节点 `node` 剩余的步骤，例如 Mask 的 `_postRender`。

把函数链还原成便于单步推演的伪代码，省略根节点特例和部分状态恢复：

<details>
<summary>展开工程脚本 · JavaScript（12 行）</summary>

```js
function visit(node) {
    updateTransformAndDataIfNeeded(node);
    if (node._renderFlag & RENDER) render(node);
    if (node._renderFlag & CHILDREN) {
        for (const child of node._children) {
            propagateDirtyFlags(node, child);
            if (!child._activeInHierarchy || child._opacity === 0) continue;
            visit(child);
        }
    }
    if (node._renderFlag & POST_RENDER) postRender(node);
}
```

</details>

实际循环还会传递世界矩阵及透明度脏位、累乘父级透明度，按 `groupIndex` 继承或覆盖剔除掩码。它在跳过不可见孩子**之前**先传播脏位，避免以后恢复显示时丢掉父级变化。

递归返回后恢复孩子原来的颜色值，离开这一层时恢复父级透明度。

<a name="order"></a>

## 五、在纸上写出 Sprite 的实际顺序

先把树扩成七个 Sprite。这里的数字只表示进入 `_render` 的次序，不是 DrawCall 编号。

```text
Canvas
├── A      ①
│   ├── A1 ②
│   └── A2 ③
├── B      ④
│   ├── B1 ⑤
│   └── B2 ⑥
└── C      ⑦
```

先序深度优先的结果是 `A → A1 → A2 → B → B1 → B2 → C`，不是先把同层的 `A、B、C` 全部处理完。

没有渲染组件的容器仍可通过 `CHILDREN` 进入子树，只是不为自己写顶点。

回到开头五个 Sprite，删去这张图里的 B2、C。

**A1 的 `zIndex = -100` 不能让它跑到父节点 A 前面；A2 的 `zIndex = 100` 也不能让它越过 B。** 前者由 `RENDER` 早于 `CHILDREN` 决定，后者由进入 B 之前必须走完 A 的子树决定。

## 六、遇到 Sprite 时先检查什么？

`RenderComponent.onEnable` 将组件登记到 `node._renderComponent`。

遍历时不必在每个节点上搜索 `getComponent(cc.Sprite)`。

若材质、SpriteFrame 或已加载纹理不满足条件，`Sprite._validateRender` 会关闭该组件的渲染标记。

`_render` 的函数体只有四行：

```js
let comp = node._renderComponent;
comp._checkBacth(_batcher, node._cullingMask);
comp._assembler.fillBuffers(comp, _batcher);
this._next._func(node);
```

`_checkBacth` 是源码中的拼写。先检查是否要结束**上一批**，再把**当前 Sprite** 写进去。顺序一旦反过来，切换纹理的第一张图就会算进旧材质的范围。

最后一行才继续处理这个节点的孩子或收尾步骤。

## 七、Assembler 怎样把一张图变成两个三角形？

本课只看 2D Simple 分支。

当 `UPDATE_RENDER_DATA` 置位，`SimpleSpriteAssembler.updateRenderData` 先尝试动态合图，顶点脏时更新 UV、按尺寸和锚点计算矩形，再用世界矩阵变换四个角。

颜色更新写到每个顶点的颜色槽。

```text
2 左上 ┌─────────┐ 3 右上
       │╲        │
       │    ╲    │
       │        ╲│
0 左下 └─────────┘ 1 右下
```

四边形索引是 `0,1,2` 和 `1,3,2`，共享边 `1–2`。

对照 Assembler2D 的布局和 WebGL 顶点格式：每个顶点的 `x、y、u、v` 各占 4 字节，另一个 4 字节槽打包 RGBA 四个颜色通道。

四个顶点共 `4 × 20 = 80` 字节，六个 `Uint16` 索引共 `6 × 2 = 12` 字节。这是几何数据量，不含纹理和对象开销。

到这里的数据还在每个组件自己的 `RenderData` 中，三张图的局部索引都可以从 0 开始。放进同一份缓冲区后就不能都从 0 开始了。

## 八、Sprite 怎样依次写入 MeshBuffer？

先做一个更小的实验：A、B、C 三张图连续且完全兼容。

`fillBuffers` 在世界矩阵变化时更新世界顶点，然后用 buffer.request(4, 6) 申请空间。

`_updateOffset` 先记下本次写入的起点，再把三个偏移量推进到下一张图的位置。

| Sprite | 顶点基址 | 顶点字节起点 | 索引起点 |
| --- | ---: | ---: | ---: |
| A | 0 | 0 | 0 |
| B | 4 | 80 | 6 |
| C | 8 | 160 | 12 |

这三列偏移依次对应 `vertexOffset`、`byteOffset`、`indiceOffset`。按顺序写入的索引如下：

| Sprite | 写入的索引 |
| --- | --- |
| A | `0,1,2,1,3,2` |
| B | `4,5,6,5,7,6` |
| C | `8,9,10,9,11,10` |

以下摘出写入逻辑，省略边界保护。申请空间可能让底层数组扩容，所以先 `request`，再取数组引用。

```js
const offset = buffer.request(4, 6);
buffer._vData.set(vData, offset.byteOffset >> 2);
for (let i = 0; i < 6; i++) {
    buffer._iData[offset.indiceOffset + i] = offset.vertexOffset + iData[i];
}
```

`byteOffset >> 2` 把顶点字节数换成 `Float32Array` 的槽位。索引加的是**顶点基址**，不是字节数。

若忘记给 B 加 4，第二组六个索引还在重复引用 A 的顶点。

三张图合计 12 个顶点、18 个索引。

一次 `gl.drawElements(gl.TRIANGLES, 18, gl.UNSIGNED_SHORT, 0)` 就能按 A、B、C 对应的三角形顺序绘制。

**合成一次调用没有把三个四边形的索引打乱。**

<a name="batch"></a>

## 九、遇到不同材质，谁决定在哪一张图之前拆批？

回到五个 Sprite。`A、A1、A2、B、B1` 的哈希依次是 `H1、H1、H2、H2、H1`。

`RenderComponent._checkBacth` 比较材质 `getHash()` 和 `cullingMask`。

不匹配时先 `_flush()`，再更新批处理器的材质、节点和掩码。它不比较父节点身份，也不是只比较材质对象引用。Pass 序列化还涉及程序、渲染状态、宏和参数。

| 到达位置 | 写入前 | 当前批次 |
| --- | --- | --- |
| A | 初始化为 H1，旧范围为空 | A |
| A1 | 哈希和掩码相同 | A、A1 |
| A2 | H1 换 H2，结束 A、A1 | A2 |
| B | 虽然已离开 A 的子树，状态仍兼容 | A2、B |
| B1 | H2 换 H1，结束 A2、B | B1 |
| 遍历结束 | `terminate()` 结束 B1 | 空 |

**A2 和 B 能跨父节点合批，B1 不能并回第一批。** 普通批处理器只向当前连续范围追加数据。若把 B1 挪到 A1 后面，重叠处的混合顺序可能改变。

图集能减少纹理切换，但不能授权引擎按纹理对全场重新排序。

## 十、`_flush()` 究竟提交了什么？

在 `ModelBatcher._flush` 下断点，先看 `indiceCount = buffer.indiceOffset - buffer.indiceStart`。

没有有效范围时直接返回，所以进入 `_flush()` 的次数不能当成批次数。

对非空的有效范围，批处理器从池中取出 `InputAssembler`（IA），记录顶点缓冲、索引缓冲、`_start`、`_count`。

随后取出 `Model`，设置节点、掩码、Effect 和 IA，调用 `this._renderScene.addModel(model)`。

最后把下一批起点移到当前索引末尾。

<a name="reading"></a>

### 源码精读：B1 到来时，被提交的为什么是 A2 和 B？

**1. 用旧状态结算，再换成新状态**<br>
[CCRenderComponent.js:245–255](../../engine/2.4.15engine/cocos2d/core/components/CCRenderComponent.js#L245-L255)

```js
_checkBacth (renderer, cullingMask) {
    let material = this._materials[0];
    if ((material && material.getHash() !== renderer.material.getHash()) ||
        renderer.cullingMask !== cullingMask) {
        renderer._flush();

        renderer.node = material.getDefine('CC_USE_MODEL') ? this.node : renderer._dummyNode;
        renderer.material = material;
        renderer.cullingMask = cullingMask;
    }
}
```

注意函数名在快照里确实拼作 `_checkBacth`。A2 和 B 连续使用 H2，且掩码相同，换父节点不触发这里的条件。轮到 B1 时材质哈希变回 H1。先调用 `_flush()`，返回后才改 `renderer.material`，所以收下的仍是 H2。

**2. 用两个游标判断有没有工作**<br>
[model-batcher.js:135–144](../../engine/2.4.15engine/cocos2d/core/renderer/webgl/model-batcher.js#L135-L144)

```js
_flush () {
    let material = this.material,
        buffer = this._buffer,
        indiceCount = buffer.indiceOffset - buffer.indiceStart;
    if (!this.walking || !material || indiceCount <= 0) {
        return;
    }

    let effect = material.effect;
    if (!effect) return;
```

B1 还未写入，`indiceOffset` 为 24，`indiceStart` 为 12，差值是 12。反过来看第一张 A：即使初始化状态时调用了 `_flush`，空范围也会直接返回，不能把函数调用次数当成绘制次数。

**3. 保存旧范围，然后推进起点**<br>
[model-batcher.js:147–163](../../engine/2.4.15engine/cocos2d/core/renderer/webgl/model-batcher.js#L147-L163)

```js
let ia = this._iaPool.add();
ia._vertexBuffer = buffer._vb;
ia._indexBuffer = buffer._ib;
ia._start = buffer.indiceStart;
ia._count = indiceCount;

// Generate model
let model = this._modelPool.add();
this._batchedModels.push(model);
model.sortKey = this._sortKey++;
model._cullingMask = this.cullingMask;
model.setNode(this.node);
model.setEffect(effect);
model.setInputAssembler(ia);

this._renderScene.addModel(model);
buffer.forwardIndiceStartToOffset();
```

`ia._start` 保存 12，`ia._count` 保存 12。IA 引用现有的顶点和索引缓冲，Model 另存排序键、掩码与 Effect。加入渲染场景之后才推进游标；B1 从第 24 个索引位置开始写，不能再延长已登记的第一批。

**4. 推进起点不等于清空缓冲**<br>
[mesh-buffer.js:262–264](../../engine/2.4.15engine/cocos2d/core/renderer/webgl/mesh-buffer.js#L262-L264)

```js
forwardIndiceStartToOffset () {
    this.indiceStart = this.indiceOffset;
}
```

这里只有一次赋值，没有把 `indiceOffset` 清零，也没有复制前面的数据。写完 B1 后两个游标分别为 24、30，遍历结尾再收下最后 6 个索引。

**5. 到 WebGL 边界才把起点换成字节**<br>
[device.js:1365–1373](../../engine/2.4.15engine/cocos2d/renderer/gfx/device.js#L1365-L1373)

```js
if (count) {
  // drawPrimitives
  if (next.indexBuffer) {
    gl.drawElements(
      this._next.primitiveType,
      count,
      next.indexBuffer._format,
      base * next.indexBuffer._bytesPerIndex
    );
```

在有索引缓冲的分支中，乘 `_bytesPerIndex` 的是 `base`，不是 `count`。H2 这一批的 `base = 12`，用 Uint16 就从第 24 字节读 12 个索引；最后一批则从第 48 字节读 6 个。

| Model | Sprite | 起点 | 索引数 |
| --- | --- | ---: | ---: |
| 0 · H1 | A、A1 | 0 | 12 |
| 1 · H2 | A2、B | 12 | 12 |
| 2 · H1 | B1 | 24 | 6 |

起点是 `ia._start`，索引数是 `ia._count`。以下区间不含右端点，每三个索引构成一个三角形。

| Model | 索引范围 | 三角形数 |
| --- | --- | ---: |
| 0 | `[0, 12)` | 4 |
| 1 | `[12, 24)` | 4 |
| 2 | `[24, 30)` | 2 |

例如遇到 B1 时，前四张已写了 `4 × 6 = 24` 个索引。上一批结束在 12，所以此时收下的是 `24 − 12 = 12` 个索引。

B1 还没写入，刚好不在这个范围里。**三个 Model 可以共享一对缓冲区，只是索引范围不同。** 这里还没调用 `gl.drawElements`。

## 十一、遍历结束后，几何数据何时上传？

`ModelBatcher.terminate` 在启用动态图集时先更新图集，再 `_flush()` 收最后一段，最后调用各缓冲区的 `uploadData`。

没有写入或没有变脏的缓冲区会跳过。

其余缓冲区按已用范围取 `Float32Array` 和 `Uint16Array` 视图，分别调用 `vb.update` 和 `ib.update`。

基线中五张图共写入 `5 × 80 = 400` 字节顶点、`5 × 12 = 60` 字节索引。三批不等于三次完整上传。

反过来，上传也不一定都发生在遍历之后：普通 MeshBuffer 换页检查发现顶点累计将超过 65535 时会提前上传、收批并切换缓冲。

仅 CPU 数组空间不足则可以扩容。另有平台专用分支，本课的连续偏移不适用于已换页的情况。

## 十二、ForwardRenderer 如何把 Model 变成 WebGL 调用？

### 12.1 先选相机，再选 Model

`Camera.depth` 传给底层相机的 priority。`ForwardRenderer.render` 为各相机提取 View，按优先级从小到大处理。

每个 View 都会在 `BaseRenderer._render` 中遍历 Model，若 `(model._cullingMask & view._cullingMask) === 0` 就跳过。

剩下的绘制项再按 `effect.stagePasses[stage]` 选取匹配的 Pass。

### 12.2 是 `model.sortKey` 保证了顺序吗？

不是。`_flush` 虽然写了 `model.sortKey = this._sortKey++`，但 `Model.extractDrawItem` 不复制这个字段，阶段项的 sortKey 另行初始化。看实际消费它的代码：

- 默认相机的 `_renderStages = 1`，对应 `OPAQUE`。Model 依次追加，本版 opaque 阶段直接 `_drawItems`，没有再按材质排序。

  阶段名叫 `opaque`，并不能据此断定 Pass 禁用了 Alpha 混合。

- 若相机启用了 transparent 阶段且 Pass 匹配，该阶段根据节点世界位置与相机朝向重算深度键，排序函数先比较 Pass 数，再比较深度键。

  多相机、多阶段、深度和模板测试都可能改变最终可见结果。

<a name="draw"></a>

### 12.3 索引起点为什么从 12 变成了 24？

`BaseRenderer._draw` 逐 Pass 设置缓冲区、程序、纹理、Uniform 和渲染状态，再调用 device.draw(ia._start, count)。

WebGL Device 将起点乘以 `bytesPerIndex`。IA 的起点按**索引个数**计，WebGL 最后一个参数按**字节**计；`count` 仍按索引个数计。

本例用 `Uint16`，每个索引 2 字节。省略状态绑定后，三个调用等价于：

```js
gl.drawElements(gl.TRIANGLES, 12, gl.UNSIGNED_SHORT, 0);
gl.drawElements(gl.TRIANGLES, 12, gl.UNSIGNED_SHORT, 24);
gl.drawElements(gl.TRIANGLES,  6, gl.UNSIGNED_SHORT, 48);
```

最后一段从第 48 字节开始，读 `6 × 2 = 12` 字节，正好用到 60 字节的末尾。这个反算能同时检查有没有漏掉 B1，以及有没有把顶点字节偏移误传给索引缓冲。

## 十三、为什么还需要 `POST_RENDER`？

换一个场景：A、Mask、D 是兄弟，Mask 下面只有 B、C。若只处理当前节点再进入孩子，谁负责在 D 之前退出遮罩？

```text
A._render
Mask._render          建立并启用模板遮罩
    B._render
    C._render
Mask._postRender      退出这一层遮罩
D._render
```

Mask 的渲染标记包含 `POST_RENDER`。`MaskAssembler.fillBuffers` 在有效分支压入遮罩、清理和写入区域，再启用模板测试。

孩子全部返回后，`_postRender` 调用 `postFillBuffers` 退出当前遮罩。这样 B、C 受这一层约束，D 不受它影响。

嵌套时退出内层还要恢复外层状态。这些操作会引入额外的状态和批次边界，不能沿用上一例的三次绘制结论。

## 十四、完整调用链：沿一帧设置断点

<details>
<summary>展开完整调用树 · 从 mainLoop 到 drawElements</summary>

```text
Director.mainLoop
├─ EVENT_AFTER_UPDATE → 有排序请求的父节点执行 sortAllChildren
├─ 延迟销毁 → EVENT_BEFORE_DRAW
├─ renderer.render(cc.Scene, dt)
│  └─ RenderFlow.render
│     ├─ ModelBatcher.reset
│     ├─ visitRootNode → validateRenderers → flows[根标记]._func
│     │  ├─ 按位更新本地矩阵、世界矩阵、RenderData、透明度和颜色
│     │  ├─ _render
│     │  │  ├─ _checkBacth → 必要时 _flush 上一批 → addModel
│     │  │  └─ fillBuffers → MeshBuffer.request → 写顶点和偏移后的索引
│     │  ├─ _children → 逐个执行 flows[孩子标记]._func，递归返回
│     │  └─ _postRender → 有此标记时调用 postFillBuffers
│     ├─ terminate → _flush 最后一批 → uploadData
│     └─ ForwardRenderer.render(renderer.Scene, dt)
│        └─ View 排序 → 掩码筛选 → 匹配阶段 → 逐项、逐 Pass 绘制
│           └─ Device.draw → gl.drawElements（本例）
└─ EVENT_AFTER_DRAW
```

</details>

### Creator 2.4.15 浏览器复验

另建同版本 WebGL 测试场景，按开头配置五个 Simple Sprite，使用两张独立纹理和相同的普通材质配置。

让图部分重叠以便检查遮挡；关掉动态图集、统计面板和其他渲染组件，确认相机掩码包含测试组。等纹理就绪，选同一稳定帧记录：

- **`_children` 的递归入口**　记录当前父节点和 `c.name`，包括容器。

  基线预测：A 的两个孩子都返回后才到 B。

- **`_render`**　记录 `node.name`、材质哈希、`node._cullingMask`。

  基线预测：`A,A1,A2,B,B1`，哈希为两段 H1 夹一段 H2。

- **写入 IA**　记录 `buffer.indiceStart` 和 `indiceCount`。

  基线预测：`0/12、12/12、24/6`。

- **`drawElements`**　记录 `count` 和 `base * next.indexBuffer._bytesPerIndex`。

  基线预测：`12/0、12/24、6/48`。

若 `_render` 顺序就不对，先查兄弟排序和子树是否被跳过。顺序正确而 IA 数量不同，查首次发生变化的哈希、掩码或缓冲。

IA 正确而绘制数不同，再查相机与 Pass。断点只用于核对次序，不用于性能计时。

## 十五、最核心的理解与独立实验

延伸阅读：[相邻合批](../s49_mesh_batches/README.md) · [渲染提交精读](../../learn_cocoscreator/s04_rendering_flow/README.md)

**节点树决定谁先写入，索引缓冲记录一批内部的三角形顺序，Model 记录各批的范围。** 相机再决定哪些范围进入哪些渲染阶段。

判断两个 Sprite 能否合批，先在先序序列里找它们是否相邻，再查状态和缓冲是否兼容。

### 运行并核对预测

<a name="lab"></a>

在本课目录用 Deno 2 检查并运行[独立 TypeScript 实验](src/main.ts)：

```powershell
deno check --no-lock src/main.ts
```

```powershell
deno run src/main.ts
```

**模型结果**　从索引起点到 WebGL 字节偏移

| Sprite | 起点 | 索引数 | 字节偏移 |
| --- | --- | --- | --- |
| A、A1 | 0 | 12 | 0 |
| A2、B | 12 | 12 | 24 |
| B1 | 24 | 6 | 48 |

<details>
<summary>展开完整运行日志</summary>

```text
同批索引：0,1,2,1,3,2,4,5,6,5,7,6,8,9,10,9,11,10
同批绘制数/索引数：1/18
先序：A,A1,A2,B,B1
批次 hash/start/count：H1/0/12 | H2/12/12 | H1/24/6
绘制 count/字节偏移：12/0 | 12/24 | 6/48
同级同 zIndex：B,B1,A,A1,A2
A 透明度为零：B,B1
A 未激活：B,B1
只去掉 A 的 Sprite：A1,A2,B,B1
B 换组后模型数/可见绘制数：4/2
```

</details>

**日志读法：** 前两行对应第八节的三个同批四边形。其余各组从开头五个 Sprite 的树重新开始，每次只改一项。

模型用稳定排序表示已完成的兄弟排序，用 `H1/H2` 代替实际哈希，只模拟单缓冲、单相机、单匹配 Pass 的索引和范围。

它不加载引擎、不上传纹理、不执行 WebGL，也不模拟 Mask 的模板操作。以上输出不能当成设备截帧。

<a name="practice"></a>

### 练习与验收

1. A 的 `zIndex` 从 0 改为 1，为什么 B 和 B1 都跑到 A 前面？
2. 把 A 设为透明、关闭 A 节点、只移除 A 的 Sprite，为什么第三组仍然有 A1 和 A2？

3. 只给 B 设置 `groupIndex = 1`，B1 保持 0。相机 `cullingMask = 1` 时为什么模型数量增加，绘制却减少？

4. 保持基线不动，只把 B1 换成 H2，最后一批的 `start/count` 和 WebGL 字节偏移是多少？

<details>
<summary>展开参考答案</summary>

1. 实验的初始兄弟数组为 `[B, A]`，同 `zIndex` 时保持这个顺序。先走完 B 的子树再访问 A。若改的是已经重新排序过的运行时数组，应以当时的兄弟顺序为准。

2. 前两组在 Canvas 的循环中跳过 A 的整棵子树。第三组没有 A 自己的 `RENDER` 工作，`CHILDREN` 仍然有效。

3. B 的掩码变成 `1 << 1 = 2`，B1 继承 2。A2 和 B 虽同为 H2，却因掩码不同拆开，得到 `[A,A1] [A2] [B] [B1]`。

   之后相机只选中前两段。**收集阶段的拆批和 View 阶段的剔除是两次判断。**

4. 只剩 `[A,A1] [A2,B,B1]`。末批从索引 12 开始，共 18 个索引，WebGL 字节偏移为 24；总索引数仍是 30。

</details>

**验收：** 不看输出，能从树推导出三段索引范围，并倒过来从 `count=12、offset=24` 找到 A2 和 B。

再举出一个改变遍历顺序的条件和一个不改遍历顺序、只改变可见绘制数的条件。

<a name="sources"></a>

## 源码定位

<details>
<summary>一、渲染入口：从哪棵树开始？ · 5 处</summary>

- Director.mainLoop　[CCDirector.js:131](../../engine/2.4.15engine/cocos2d/core/CCDirector.js#L131)
- renderer.render　[index.js:126](../../engine/2.4.15engine/cocos2d/core/renderer/index.js#L126)
- RenderFlow.render　[render-flow.js:241](../../engine/2.4.15engine/cocos2d/core/renderer/render-flow.js#L241)
- 底层渲染场景　[scene.js:12](../../engine/2.4.15engine/cocos2d/renderer/scene/scene.js#L12)
- reset　[model-batcher.js:81](../../engine/2.4.15engine/cocos2d/core/renderer/webgl/model-batcher.js#L81)

</details>

<details>
<summary>二、遍历之前，兄弟节点如何排序？ · 7 处</summary>

- 父节点的 children 数组　[base-node.js:357](../../engine/2.4.15engine/cocos2d/core/utils/base-node.js#L357)
- setSiblingIndex　[base-node.js:507](../../engine/2.4.15engine/cocos2d/core/utils/base-node.js#L507)
- zIndex 的读写　[CCNode.js:1528](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L1528)
- _updateOrderOfArrival　[CCNode.js:3529](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L3529)
- _onSiblingIndexChanged　[CCNode.js:1660](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L1660)
- `_delaySort`　[CCNode.js:3651](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L3651)
- sortAllChildren　[CCNode.js:3614](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L3614)

</details>

<details>
<summary>三、RenderFlow 如何选择当前节点要做的事？ · 7 处</summary>

- render-flow.js 的常量表　[render-flow.js:1](../../engine/2.4.15engine/cocos2d/core/renderer/render-flow.js#L1)
- RenderFlow　[render-flow.js:20](../../engine/2.4.15engine/cocos2d/core/renderer/render-flow.js#L20)
- getFlow　[render-flow.js:174](../../engine/2.4.15engine/cocos2d/core/renderer/render-flow.js#L174)
- createFlow　[render-flow.js:136](../../engine/2.4.15engine/cocos2d/core/renderer/render-flow.js#L136)
- init　[render-flow.js:186](../../engine/2.4.15engine/cocos2d/core/renderer/render-flow.js#L186)
- 世界矩阵　[render-flow.js:35](../../engine/2.4.15engine/cocos2d/core/renderer/render-flow.js#L35)
- 渲染数据　[render-flow.js:52](../../engine/2.4.15engine/cocos2d/core/renderer/render-flow.js#L52)

</details>

<details>
<summary>四、真正的节点树递归在哪里？ · 2 处</summary>

- visitRootNode　[render-flow.js:219](../../engine/2.4.15engine/cocos2d/core/renderer/render-flow.js#L219)
- _children　[render-flow.js:85](../../engine/2.4.15engine/cocos2d/core/renderer/render-flow.js#L85)

</details>

<details>
<summary>六、遇到 Sprite 时先检查什么？ · 3 处</summary>

- RenderComponent.onEnable　[CCRenderComponent.js:95](../../engine/2.4.15engine/cocos2d/core/components/CCRenderComponent.js#L95)
- Sprite._validateRender　[CCSprite.js:491](../../engine/2.4.15engine/cocos2d/core/components/CCSprite.js#L491)
- _render　[render-flow.js:78](../../engine/2.4.15engine/cocos2d/core/renderer/render-flow.js#L78)

</details>

<details>
<summary>七、Assembler 怎样把一张图变成两个三角形？ · 7 处</summary>

- 2D Simple 分支　[index.js:19](../../engine/2.4.15engine/cocos2d/core/renderer/webgl/assemblers/sprite/index.js#L19)
- SimpleSpriteAssembler.updateRenderData　[simple.js:29](../../engine/2.4.15engine/cocos2d/core/renderer/webgl/assemblers/sprite/2d/simple.js#L29)
- 世界矩阵变换四个角　[assembler-2d.js:44](../../engine/2.4.15engine/cocos2d/core/renderer/assembler-2d.js#L44)
- 颜色更新　[assembler-2d.js:29](../../engine/2.4.15engine/cocos2d/core/renderer/assembler-2d.js#L29)
- 四边形索引　[render-data.js:57](../../engine/2.4.15engine/cocos2d/core/renderer/webgl/render-data.js#L57)
- Assembler2D 的布局　[assembler-2d.js:156](../../engine/2.4.15engine/cocos2d/core/renderer/assembler-2d.js#L156)
- WebGL 顶点格式　[vertex-format.js:36](../../engine/2.4.15engine/cocos2d/core/renderer/webgl/vertex-format.js#L36)

</details>

<details>
<summary>八、Sprite 怎样依次写入 MeshBuffer？ · 3 处</summary>

- fillBuffers　[assembler-2d.js:100](../../engine/2.4.15engine/cocos2d/core/renderer/assembler-2d.js#L100)
- buffer.request(4, 6)　[mesh-buffer.js:185](../../engine/2.4.15engine/cocos2d/core/renderer/webgl/mesh-buffer.js#L185)
- _updateOffset　[mesh-buffer.js:171](../../engine/2.4.15engine/cocos2d/core/renderer/webgl/mesh-buffer.js#L171)

</details>

<details>
<summary>九、遇到不同材质，谁决定在哪一张图之前拆批？ · 2 处</summary>

- RenderComponent._checkBacth　[CCRenderComponent.js:245](../../engine/2.4.15engine/cocos2d/core/components/CCRenderComponent.js#L245)
- Pass 序列化　[utils.js:30](../../engine/2.4.15engine/cocos2d/core/assets/material/utils.js#L30)

</details>

<details>
<summary>十、_flush() 究竟提交了什么？ · 2 处</summary>

- ModelBatcher._flush　[model-batcher.js:135](../../engine/2.4.15engine/cocos2d/core/renderer/webgl/model-batcher.js#L135)
- 下一批起点移到当前索引末尾　[mesh-buffer.js:262](../../engine/2.4.15engine/cocos2d/core/renderer/webgl/mesh-buffer.js#L262)

</details>

<details>
<summary>十一、遍历结束后，几何数据何时上传？ · 4 处</summary>

- ModelBatcher.terminate　[model-batcher.js:187](../../engine/2.4.15engine/cocos2d/core/renderer/webgl/model-batcher.js#L187)
- uploadData　[mesh-buffer.js:89](../../engine/2.4.15engine/cocos2d/core/renderer/webgl/mesh-buffer.js#L89)
- MeshBuffer 换页检查　[mesh-buffer.js:140](../../engine/2.4.15engine/cocos2d/core/renderer/webgl/mesh-buffer.js#L140)
- 平台专用分支　[mesh-buffer.js:269](../../engine/2.4.15engine/cocos2d/core/renderer/webgl/mesh-buffer.js#L269)

</details>

<details>
<summary>十二、ForwardRenderer 如何把 Model 变成 WebGL 调用？ · 14 处</summary>

- Camera.depth　[CCCamera.js:359](../../engine/2.4.15engine/cocos2d/core/camera/CCCamera.js#L359)
- ForwardRenderer.render　[forward-renderer.js:71](../../engine/2.4.15engine/cocos2d/renderer/renderers/forward-renderer.js#L71)
- BaseRenderer._render　[base-renderer.js:187](../../engine/2.4.15engine/cocos2d/renderer/core/base-renderer.js#L187)
- Model.extractDrawItem　[model.js:59](../../engine/2.4.15engine/cocos2d/renderer/scene/model.js#L59)
- 阶段项的 sortKey　[base-renderer.js:219](../../engine/2.4.15engine/cocos2d/renderer/core/base-renderer.js#L219)
- 默认相机　[CCCamera.js:162](../../engine/2.4.15engine/cocos2d/core/camera/CCCamera.js#L162)
- OPAQUE　[CCCamera.js:105](../../engine/2.4.15engine/cocos2d/core/camera/CCCamera.js#L105)
- 依次追加　[scene.js:23](../../engine/2.4.15engine/cocos2d/renderer/scene/scene.js#L23)
- opaque 阶段　[forward-renderer.js:291](../../engine/2.4.15engine/cocos2d/renderer/renderers/forward-renderer.js#L291)
- transparent 阶段　[forward-renderer.js:308](../../engine/2.4.15engine/cocos2d/renderer/renderers/forward-renderer.js#L308)
- 排序函数　[forward-renderer.js:240](../../engine/2.4.15engine/cocos2d/renderer/renderers/forward-renderer.js#L240)
- BaseRenderer._draw　[base-renderer.js:316](../../engine/2.4.15engine/cocos2d/renderer/core/base-renderer.js#L316)
- device.draw(ia._start, count)　[base-renderer.js:418](../../engine/2.4.15engine/cocos2d/renderer/core/base-renderer.js#L418)
- WebGL Device　[device.js:1365](../../engine/2.4.15engine/cocos2d/renderer/gfx/device.js#L1365)

</details>

<details>
<summary>十三、为什么还需要 POST_RENDER？ · 4 处</summary>

- Mask 的渲染标记　[CCMask.js:471](../../engine/2.4.15engine/cocos2d/core/components/CCMask.js#L471)
- MaskAssembler.fillBuffers　[mask-assembler.js:169](../../engine/2.4.15engine/cocos2d/core/renderer/webgl/assemblers/mask-assembler.js#L169)
- _postRender　[render-flow.js:123](../../engine/2.4.15engine/cocos2d/core/renderer/render-flow.js#L123)
- postFillBuffers　[mask-assembler.js:184](../../engine/2.4.15engine/cocos2d/core/renderer/webgl/assemblers/mask-assembler.js#L184)

</details>

<details>
<summary>十四、完整调用链：沿一帧设置断点 · 4 处</summary>

- _children 的递归入口　[render-flow.js:114](../../engine/2.4.15engine/cocos2d/core/renderer/render-flow.js#L114)
- _render　[render-flow.js:78](../../engine/2.4.15engine/cocos2d/core/renderer/render-flow.js#L78)
- 写入 IA　[model-batcher.js:150](../../engine/2.4.15engine/cocos2d/core/renderer/webgl/model-batcher.js#L150)
- drawElements　[device.js:1368](../../engine/2.4.15engine/cocos2d/renderer/gfx/device.js#L1368)

</details>

---

[上一课：55 四维性能诊断](../s55_performance_lab/README.md)

[课程首页](../README.md)　·　[全部课次](../课程大纲.md)
