# 第 03 课｜什么是 World Matrix

Creator 3.8.7 · Web · Stage01<br>
[LevelUp L003 原课](https://notes.yoyoufun.cn/002-cocos/进阶课程/01_Creator2x_Foundation/L003-什么是WorldMatrix.html) · [2.4.15 同课](../../learn_2.4cocoscreator/s03_world_matrix/README.md)

> **关键点**　父级移动后，孩子的本地位置可以不变。世界矩阵把孩子自己的变换与整条父链组合起来。

**本课目标：** 只移动父节点，子节点的 `x` 没改，为什么画面上的位置却变了？先算一个点，再把同一条规律用于整个面板，最后检查矩阵究竟在什么时候更新。

[源码精读](#reading) · [实验结果](#lab) · [练习](#practice) · [源码定位](#sources)

## 为什么还需要一个世界坐标？

上一课，`Icon.x` 只描述它和 `Panel` 的关系。现在先去掉缩放、旋转和布局。把 `Parent.x` 设为 100，`Child.x` 设为 50。

子节点相对父原点向右 50，父原点离世界原点又有 100，所以子原点在世界 x=150。若父级向右再挪 10，子级的本地读数仍是 50。

假如把世界 x=150 直接写回 `Child.x` 呢？父级会再加一次 100，结果变成 250。这里已经有三个不同的问题：

| 问题 | 应该读什么 |
| --- | --- |
| 按钮离面板原点多远 | 相对于直接父级的 Local 坐标 |
| 按钮原点落在场景哪儿 | 沿父链组合后的 World 坐标 |
| 屏幕哪一处能看到它 | 还要经过相机、投影和视口转换的 Screen 坐标 |

## Matrix 为什么不只保存一个点

物体有宽度和方向。知道一个角落的位置，并不知道另一个角落在哪里。只看 XY 平面，可把一次仿射变换写成下面的计算。

`(tx,ty)` 是局部原点的去向，`(a,b)` 和 `(c,d)` 是两根局部单位轴变换后的向量。

```text
x' = a × x + c × y + tx
y' = b × x + d × y + ty
```

**本地矩阵 L** 把点从节点空间送到父空间，**世界矩阵 W** 把点从节点空间送到世界空间。列向量写法下，`W子 = W父 × L子`。一组系数能重复用在四个顶点上。

父级只有平移时可直接把坐标相加；轴的长度或方向改变，就不能再用这个捷径。

## 读 3.8.7：标记失效和乘矩阵是同一趟遍历吗？

先看 `Node.worldMatrix`。访问属性会请求同步世界变换。完整组合路径用 `Mat4.fromSRT` 组本地矩阵，再乘父级矩阵。

若只变了平移，短路径直接变换局部位置并改写世界矩阵的平移列，不能因没命中完整矩阵乘法就推断位置没算。

给活动面板赋 `panel.x = 200`，经 `setPosition` 到 `invalidateChildren`。

它从当前节点开始向下登记失效，跳过不符合更新条件或已有充分标志的分支。只转动父级也可能改变子原点的位置，所以不能把子级的位置标志解读成“有人直接写了它的 x”。

等到读 `button.worldPosition.x`，世界位置入口请求 `updateWorldTransform`。

从目标向上收集连续待更新的祖先，遇到可复用的祖先结果就停，再按相反的顺序计算。没读到的兄弟还可以等待。

`hasChangedFlags` 另有帧尾重置点，不等同于这个缓存是否已求值。

<a name="reading"></a>

### 源码精读：三个节点失效，为什么首读只计算两个？

**1. 写入端：从 Panel 向下登记变化**<br>
[node.ts:2286–2305](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L2286-L2305)

```ts
    const childDirtyBit = dirtyBit | TransformBit.POSITION;

    dirtyNodes[0] = this;

    while (i >= 0) {
        cur = dirtyNodes[i--];
        hasChangedFlags = cur.hasChangedFlags;
        if (cur.isValid && !cur.isSkipTransformUpdate && (cur._transformFlags & hasChangedFlags & dirtyBit) !== dirtyBit) {
            cur._transformFlags |= dirtyBit;
            cur.hasChangedFlags = hasChangedFlags | dirtyBit;

            children = cur._children;
            l = children.length;
            for (j = 0; j < l; j++) {
                dirtyNodes[++i] = children[j];
            }
        }
        dirtyBit = childDirtyBit;
    }
}
```

`dirtyNodes[0]` 从 Panel 开始。通过有效性和标志检查后，两个孩子都被压入数组。`childDirtyBit` 还会带上位置位，因为父级的旋转或缩放也能移动子原点。这里改变的是标志，尚未求出 230。

**2. 读取端：先同步，再交出世界位置**<br>
[node.ts:1740–1743](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L1740-L1743)

```ts
public get worldPosition (): Readonly<Vec3> {
    this.updateWorldTransform();
    return this._pos;
}
```

读 `button.worldPosition.x` 时，属性访问先调用 `updateWorldTransform`。它返回以后，getter 交出的是世界位置 `_pos`，不是仍为 30 的本地位置 `_lpos`。

**3. 从 Button 向上收集过期节点**<br>
[node.ts:2311–2321](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L2311-L2321)

```ts
public updateWorldTransform (): void {
    if (!this._transformFlags) { return; }
    // we need to recursively iterate this
    // eslint-disable-next-line @typescript-eslint/no-this-alias
    let cur: Node | null = this;
    let i = 0;
    while (cur && cur._transformFlags) {
        // top level node
        dirtyNodes[i++] = cur;
        cur = cur._parent;
    }
```

`_transformFlags` 为空就直接返回。第一次读取会依次放入 Button、Panel，遇到缓存有效的 Root 停下。这个循环只读 `_parent`，不会横向找到 Title。

**4. 反向取出，先算 Panel 再算 Button**<br>
[node.ts:2331–2344](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L2331-L2344)

```ts
while (i) {
    child = dirtyNodes[--i];
    childMat = child._mat;
    childPos = child._pos;
    dirtyBits |= child._transformFlags;
    positionDirty = dirtyBits & TransformBit.POSITION;
    rotationScaleSkewDirty = dirtyBits & TransformBit.RSS;
    if (cur) {
        if (positionDirty && !rotationScaleSkewDirty) {
            Vec3.transformMat4(childPos, child._lpos, cur._mat);
            childMat.m12 = childPos.x;
            childMat.m13 = childPos.y;
            childMat.m14 = childPos.z;
        }
```

`--i` 先取出最后放入的 Panel。只改了平移，`positionDirty` 为真而 `rotationScaleSkewDirty` 为零，走 `Vec3.transformMat4` 的短路径。轮到 Button 时，父级已在 200，自己的 30 变为 230，并写回世界矩阵的平移列。

**5. 循环末尾只清已经处理的节点**<br>
[node.ts:2397–2399](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L2397-L2399)

```ts
    child._transformFlags = TransformBit.NONE;
    cur = child;
}
```

`cur = child` 把本轮结果变成下一轮的父级。Button 的位已清，第二次读取能直接返回。Title 没进本次求值列表，仍要等自己的第一次读取。

## 工程案例：移动 ActivityPanel 时，为什么只写一行也可能卡？

面板里有背景、标题、关闭按钮、奖励列表和特效。先固定相机，只把面板向右平移。业务只有一个写入者，但可见后代的世界顶点可能都变了。

再滚动 ScrollView，只让内容节点移动；最后单独启用 Layout 或 Widget，观察它们是否又回写多个孩子的本地位置。

分别数写入、矩阵重算和几何更新，别用节点个数直接推算耗时。

## 实验：Root、Panel、Button

按课后题设定 `Root.x = 0`、`Panel.x = 100`、`Button.x = 30`。额外放一个本地 x 为 0 的 `Title` 作为同级对照。

先把两条分支读热，清空重算记录，再把 Panel 移到 200，先读两次 Button，最后才读 Title。

![Panel 从 100 移至 200，Button 与父级仍相距 30，世界 x 从 130 变到 230。](../../docs/cocos-creator-levelup/03.svg)

<a name="lab"></a>

在本课目录运行[独立实验](src/main.ts)：

```powershell
deno run src/main.ts
```

**模型结果**　父级移动后，按读取顺序核对

| 读取对象 | 世界 x | 本次重算 |
| --- | --- | --- |
| 初始 Button | 130 | 作为基线 |
| 首读 Button | 230 | Panel、Button |
| 再读 Button | 230 | 无 |
| 再读 Title | 200 | Title |

**移动后、首次读取前**，Panel、Button 和 Title 都已失效（`0111`）。

<details>
<summary>展开完整运行日志</summary>

```text
初始世界 x: 130
移动后待更新: 0111
Button: 230 / Panel,Button
Button: 230 / -
Title: 200 / Title
```

</details>

**日志读法：** 四位分别代表 Root、Panel、Button、Title 在移动后、第一次读取前的世界变换失效状态。

Panel 和两个孩子都已失效，但首次读取 Button 不会顺带求出 Title。斜线右边只列实际重算者。模型限定纯平移和显式读取，不模拟相机、渲染遍历或布局。

**Web 复验：** 禁止自动布局改变测试坐标，先记本地数值，然后在写入后、首次取世界位置时分别停住。

调试器求值也会触发 getter；若“第一次”读取没有重算，先移除监视表达式重新试。

<a name="practice"></a>

## 面试与练习

1. 本地 x 是 30，父级从 100 移到 200。按钮两次世界 x 各是多少？本地 x 呢？
2. 移动列表时每个 Item 的位置 setter 都没命中，能排除变换开销吗？
3. 如果世界位置保持不变，画面上还有可能移动吗？

<details>
<summary>展开参考答案</summary>

1. 初始 `0 + 100 + 30 = 130`，移动后 `0 + 200 + 30 = 230`，孩子仍为 30。
2. 只动列表父级就能让后代失去旧的世界结果，不必逐个写入。
3. 相机或视口变化也会改变最终屏幕位置，不能拿屏幕截图倒推谁修改了本地字段。

</details>

<a name="sources"></a>

## 源码定位

<details>
<summary>按讲解顺序查阅 · 10 处源码</summary>

**读 3.8.7：标记失效和乘矩阵是同一趟遍历吗？**

- Node.worldMatrix　[node.ts:1909](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L1909)
- 完整组合路径　[node.ts:2347](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L2347)
- 乘父级矩阵　[node.ts:2361](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L2361)
- 短路径　[node.ts:2339](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L2339)
- setPosition　[node.ts:2435](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L2435)
- invalidateChildren　[node.ts:2279](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L2279)
- 世界位置入口　[node.ts:1740](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L1740)
- updateWorldTransform　[node.ts:2311](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L2311)
- 按相反的顺序计算　[node.ts:2331](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L2331)
- 帧尾重置点　[director.ts:803](../../engine/3.8.7engine/cocos/game/director.ts#L803)

</details>

## 本课小结

父子关系让局部数据可以保持稳定，世界结果则依赖整条变换链。

下一课只增加一个条件：把 Panel 放大两倍，看为什么不能把刚才的 130 整体乘二。

---

[上一课：02 位置赋值](../s02_position_write/README.md)　·　[下一课：04 Transform 分量](../s04_srt_anchor/README.md)

[课程首页](../README.md)　·　[全部课次](../课程大纲.md)
