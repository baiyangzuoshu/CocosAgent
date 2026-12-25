# 第 02 课｜this.node.x = 100 到底发生了什么

Creator 3.8.7 · Web · Stage01<br>
[LevelUp L002 原课](https://notes.yoyoufun.cn/002-cocos/进阶课程/01_Creator2x_Foundation/L002-this.node.x到底发生了什么.html) · [2.4.15 同课](../../learn_2.4cocoscreator/s02_position_copy/README.md)

> **关键点**　写入 `x` 先改变本地状态。何时读世界位置决定了何时补算；绘制次数还取决于相机、材质和批次。

**本课目标：** 同一帧先改 x、再改 y、角度和缩放，屏幕会出现四次变化吗？

从 `this.node.x = 100` 这一行开始，把本地数据、脏标记、世界结果、渲染数据与绘制分开计数。

[源码精读](#reading) · [实验结果](#lab) · [练习](#practice) · [源码定位](#sources)

## 一行代码返回了，谁还没工作？

上一课先问“在哪个平台”。这次固定为 Web，脚本挂在 `Icon` 节点上。执行前它的本地 x 是 0。

赋值返回后，在没有其他写入者的情况下，下一行读取 x 就能得到 100。此刻暂停脚本，并不能证明屏幕上已经多出一幅图。

可以把引擎里的事分成两段。**写入者**记录新姿态，并指出哪些旧结果失效。**读取者**在需要世界位置、更新几何或提交图元时取得新结果。

Dirty Flag 记录“哪部分旧结果不能再信任”，不是把历史上的每一个 x 都排队送去绘制。这也是为什么合并计算有可能，而中间读取仍可能让成本上升。

![同一帧的四个写入可以先标记失效，读取世界坐标或绘制时再重算。](../../docs/cocos-creator-levelup/02.svg)

## 第一步：同一帧写四个属性

```ts
const icon = this.node;
icon.x = 100;
icon.y = 200;
icon.angle = -45;
icon.setScale(2, 2, 1);
```

这里还原原讲的二维姿态。旧接口的顺时针 45° 用本版 Z 轴 `angle = -45` 表示。

`rotation` 在本版是四元数，`scale` 是向量；不要把旧式数字直接赋给这两个字段。这里只缩放 XY，Z 保留 1。

- `x` 和 `y` 会把另外两个分量带入 `setPosition`。写 `_lpos` 后调用 `invalidateChildren`；有对应事件掩码时才通知。

  这个 Web 分支没有同值早退。

- `angle` 更新旋转表示，`setScale` 写缩放。三种变化用各自的位告诉后续读取者哪些结果已经失效。

- `position` 返回只读视图，并非数值快照。要比较改变前后，可用 `getPosition` 复制。绕过类型限制去改向量字段，会漏掉节点入口的失效传播和通知。

## 第二步：把 Icon 放到 Panel 下面

Panel 只向右平移 40，Icon 的本地 x 是 100。

把 Panel 移到 80，Icon 没有执行自己的 setter，世界 x 却从 140 变为 180。失效传播和按需更新是两件事。

若在改 x 后立刻读取 `worldPosition`，再改 y、旋转与缩放，就给了引擎两次处理机会。

<a name="reading"></a>

### 源码精读：从 x 的 setter 到 Sprite 的顶点更新

**1. 只写 x，为什么会传三个数？**<br>
[node.ts:1699–1701](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L1699-L1701)

```ts
set x (val: number) {
    this.setPosition(val, this._lpos.y, this._lpos.z);
}
```

`val` 是新的 100，另外两个数取自当前本地位置 `_lpos`。因此这次调用进入 `setPosition` 的数值分支，既不会清空 y、z，也不会把 100 当作世界坐标。

**2. 写入、标记和通知是三个动作**<br>
[node.ts:2422–2439](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L2422-L2439)

```ts
public setPosition (val: Readonly<Vec3> | number, y?: number, z?: number): void {
    const localPosition = this._lpos;

    if (y === undefined) {
        Vec3.copy(localPosition, val as Vec3);
    } else {
        if (z === undefined) {
            z = localPosition.z;
        }

        Vec3.set(localPosition, val as number, y, z);
    }

    this.invalidateChildren(TransformBit.POSITION);
    if (this._eventMask & TRANSFORM_ON) {
        this.emit(TRANSFORM_CHANGED, TransformBit.POSITION);
    }
}
```

`localPosition` 和 `_lpos` 指向同一向量。这里已经传入 y、z，执行的是 `Vec3.set`。再写一次相同的 100 也会走到 `invalidateChildren`，没有按旧 x 值提前返回。只有事件通知受 `TRANSFORM_ON` 掩码约束。

**3. 调用失效函数，不等于每次重算**<br>
[node.ts:2288–2295](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L2288-L2295)

```ts
dirtyNodes[0] = this;

while (i >= 0) {
    cur = dirtyNodes[i--];
    hasChangedFlags = cur.hasChangedFlags;
    if (cur.isValid && !cur.isSkipTransformUpdate && (cur._transformFlags & hasChangedFlags & dirtyBit) !== dirtyBit) {
        cur._transformFlags |= dirtyBit;
        cur.hasChangedFlags = hasChangedFlags | dirtyBit;
```

待处理数组的第一项就是 Icon 自己。对有效、允许更新的节点，只有两组标志尚未共同覆盖所需位，才进入这里登记变化。实验最后一列统计的是请求次数，不是矩阵乘法次数。

**4. 绘制端另有一道判断**<br>
[simple.ts:103–111](../../engine/3.8.7engine/cocos/2d/assembler/sprite/simple.ts#L103-L111)

```ts
const renderData = sprite.renderData;
if (!renderData) return;
const chunk = renderData.chunk;
if (sprite._flagChangedVersion !== sprite.node.flagChangedVersion || renderData.vertDirty) {
    // const vb = chunk.vertexAccessor.getVertexBuffer(chunk.bufferId);
    this.updateWorldVerts(sprite, chunk);
    renderData.vertDirty = false;
    sprite._flagChangedVersion = sprite.node.flagChangedVersion;
}
```

普通 Simple Sprite 已有渲染数据时，节点变化版本不同或顶点自身变脏，才会调用 `updateWorldVerts`。写完会记下版本并清除 `vertDirty`，不是把此前的四次属性赋值逐条回放。

**5. 顶点更新在哪里取世界矩阵？**<br>
[simple.ts:68–75](../../engine/3.8.7engine/cocos/2d/assembler/sprite/simple.ts#L68-L75)

```ts
private updateWorldVerts (sprite: Sprite, chunk: StaticVBChunk): void {
    const renderData = sprite.renderData;
    if (!renderData) return;
    const vData = chunk.vb;

    const dataList: IRenderData[] = renderData.data;
    const node = sprite.node;
    const m = node.worldMatrix;
```

`chunk.vb` 是待填的顶点缓冲，`dataList` 保存几何数据。读取 `node.worldMatrix` 会进入 `updateWorldTransform`；若此前已经同步且没有新变化，就能复用结果。下一课沿这次读取继续追父链。

## 第三步：加入显示条件

没有渲染组件的空叶子也会改变位置。给 Icon 加 Simple Sprite，沿填充入口看，变换版本变化或顶点脏时才需要刷新世界顶点。

`Batcher2D` 组织提交，后续管线再按相机可见性与 Pass 选择绘制。只改姿态、换帧改 UV、换材质改变批次、加相机增加观察次数，各有自己的证据。

## 实验：什么时候需要第二次计算？

<a name="lab"></a>

在本课目录运行[独立实验](src/main.ts)：

```powershell
deno run src/main.ts
```

**模型结果**　移动父级前的重算次数

| 读取时机 | 重算 | 最终局部 x |
| --- | --- | --- |
| 写完再读 | 1 次 | 100 |
| 中途和末态各读一次 | 2 次 | 100 |

两组实验最后都重写相同的 x。3.8.7 仍发出一次失效请求，不代表一定重算。

<details>
<summary>展开完整运行日志</summary>

```text
只读末态: 100,200,-45,2,140,180,1,1
中间读取: 100,200,-45,2,140,180,2,1
空节点 / 单相机 / 双相机 / 双 Pass: 0,1,2,2
```

</details>

**日志读法：** 前四项是四次写入后的本地参数，接着是 Panel 在 40、80 时的世界 x。

倒数第二项**只数第一次移动父级之前**的姿态重算，最后一项是在实验末尾重写相同 x 时走到标脏请求的次数。

再次设置相同的 x 也走到失效入口；这并不保证每个后代又被重算一遍。模型用一个脏位代表整份姿态，只求原点的世界 x，下一讲再展开矩阵。

末行另设只有一个独立绘制对象、每个组合均有效且不与其他对象合批，不能拿乘法代替设备实测。

**Web 复验：** 在相同初始场景各跑一次。第一组连续改完再读世界位置，第二组在 x 后插一次读取。

记录写入口、实际重算分支和目标绘制；不要在第一组的监听器或调试表达式里偷偷取世界位置。若画面不动，先核对局部值，再查后写入者、父级和相机。

<a name="practice"></a>

## 练习

1. 四次写入是否必有四幅画面？
2. 能否保证世界矩阵只算一次？
3. 只改一次 x，绘制却变多，该盯住 x 吗？

<details>
<summary>展开参考答案</summary>

1. 没有。同步赋值没有将四个中间状态各呈现一次。
2. 不能。读点、父级变化以及后续写入都会影响重算。实验中两个结果相同，但中途读取组多了一次消费。
3. 先确认是否新增可见对象、相机或 Pass，以及材质、纹理和遮罩是否打断合批。若仅覆盖面积变化，绘制次数也可能不变。

</details>

<a name="sources"></a>

## 源码定位

<details>
<summary>按讲解顺序查阅 · 12 处源码</summary>

**第一步：同一帧写四个属性**

- x　[node.ts:1699](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L1699)
- y　[node.ts:1715](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L1715)
- setPosition　[node.ts:2422](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L2422)
- angle　[node.ts:1839](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L1839)
- setScale　[node.ts:2550](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L2550)
- position　[node.ts:1679](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L1679)
- getPosition　[node.ts:2447](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L2447)

**第二步：把 Icon 放到 Panel 下面**

- 失效传播　[node.ts:2279](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L2279)
- 按需更新　[node.ts:2311](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L2311)

**第三步：加入显示条件**

- 填充入口　[simple.ts:98](../../engine/3.8.7engine/cocos/2d/assembler/sprite/simple.ts#L98)
- 刷新世界顶点　[simple.ts:68](../../engine/3.8.7engine/cocos/2d/assembler/sprite/simple.ts#L68)
- Batcher2D　[batcher-2d.ts:429](../../engine/3.8.7engine/cocos/2d/renderer/batcher-2d.ts#L429)

</details>

## 本课小结

属性写入决定本地状态，读取时机决定何时补算，渲染条件决定有没有绘制。

下节课把 `Panel / Icon` 展开，看看为什么一个父级就能改变整组孩子的世界位置。

---

[上一课：01 C++ 与 JSB](../s01_platform_boundary/README.md)　·　[下一课：03 世界矩阵](../s03_world_chain/README.md)

[课程首页](../README.md)　·　[全部课次](../课程大纲.md)
