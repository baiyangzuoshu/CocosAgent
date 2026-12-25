# 第 03 课｜什么是 World Matrix

Creator 2.4.15 · Web · Stage01<br>
[LevelUp L003 原课](https://notes.yoyoufun.cn/002-cocos/进阶课程/01_Creator2x_Foundation/L003-什么是WorldMatrix.html) · [3.8.7 同课](../../learn_3.8cocoscreator/s03_world_chain/README.md)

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

## 读 2.4.15：为什么孩子的标志还没变？

先看 `calculWorldMatrix2D`。需要时先补本地矩阵；有父级时把它的世界矩阵和当前本地矩阵交给二维乘法，无父级才直接复制。

这里有个关键前提：父级的结果已经正确。谁来保证？

给活动面板赋 `panel.x = 200`，经 x 写入到 `setLocalDirty`。

这里只改 Panel 的本地脏位、世界脏位和渲染标志，没有立即把全部后代的 `_worldMatDirty` 写成 true。若孩子的缓存此前有效，它这时看起来仍干净。

用 `button.convertToWorldSpaceAR(cc.v2(0, 0))` 取锚点世界位置。转换入口会先执行 `_updateWorldMatrix`。

它**先问父节点，再判断自己**。Panel 补算后才标记直接孩子，调用返回到 Button 时就能看见这个新标记。再次读取仍会询问父链，不一定重算。

绘制时另有 RenderFlow 的变换处理与向可见子树传递的标志，不能拿一个缓存位代表每条路径。

<a name="reading"></a>

### 源码精读：Button 还没标脏，第一次读取怎么得到 230？

**1. 用局部零点进入坐标转换**<br>
[CCNode.js:3224–3229](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L3224-L3229)

```js
convertToWorldSpaceAR (nodePoint, out) {
    this._updateWorldMatrix();
    if (nodePoint instanceof cc.Vec2) {
        out = out || new cc.Vec2();
        return Vec2.transformMat4(out, nodePoint, this._worldMatrix);
    }
```

传入 `cc.v2(0, 0)` 时，变换的是按钮锚点。先调用 `_updateWorldMatrix()`，然后才把点交给 `Vec2.transformMat4`。因此读取本身就可能改变你想观察的缓存状态。

**2. 先追到父级，返回时才检查自己**<br>
[CCNode.js:3118–3130](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L3118-L3130)

```js
_updateWorldMatrix () {
    if (this._parent) {
        this._parent._updateWorldMatrix();
    }
    if (this._worldMatDirty) {
        this._calculWorldMatrix();
        // Sync dirty to children
        let children = this._children;
        for (let i = 0, l = children.length; i < l; i++) {
            children[i]._worldMatDirty = true;
        }
    }
},
```

先停在 Button 的第一行：此时只有 Panel 的世界缓存过期。Panel 重算后循环标记直接孩子，Button 和 Title 都在其中。返回 Button 时才检查 `_worldMatDirty`，所以不会漏算；Title 只被标记，并没有在这个循环里求值。

**3. 组合时只信任已同步的父矩阵**<br>
[CCNode.js:793–802](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L793-L802)

```js
    // Assume parent world matrix is correct
    let parent = this._parent;
    if (parent) {
        this._mulMat(this._worldMatrix, parent._worldMatrix, this._matrix);
    }
    else {
        Mat4.copy(this._worldMatrix, this._matrix);
    }
    this._worldMatDirty = false;
}
```

本地矩阵准备好后，有父级就组合 `parent._worldMatrix` 与 `this._matrix`，根节点才直接复制。最后清掉自身世界脏位。这解释了第二次读 Button 时即使还要走父链，也没有新的重算。

**4. 把实验的三个数代入二维乘法**<br>
[CCNode.js:804–824](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L804-L824)

```js
function mulMat2D (out, a, b) {
    let am = a.m, bm = b.m, outm = out.m;
    let aa=am[0], ab=am[1], ac=am[4], ad=am[5], atx=am[12], aty=am[13];
    let ba=bm[0], bb=bm[1], bc=bm[4], bd=bm[5], btx=bm[12], bty=bm[13];
    if (ab !== 0 || ac !== 0) {
        outm[0] = ba * aa + bb * ac;
        outm[1] = ba * ab + bb * ad;
        outm[4] = bc * aa + bd * ac;
        outm[5] = bc * ab + bd * ad;
        outm[12] = aa * btx + ac * bty + atx;
        outm[13] = ab * btx + ad * bty + aty;
    }
    else {
        outm[0] = ba * aa;
        outm[1] = bb * ad;
        outm[4] = bc * aa;
        outm[5] = bd * ad;
        outm[12] = aa * btx + atx;
        outm[13] = ad * bty + aty;
    }
}
```

纯平移时 `ab` 和 `ac` 都是零，走下面没有交叉项的 `else` 分支。父级水平方向系数 `aa = 1`，子级平移 `btx = 30`，父级平移 `atx` 从 100 变为 200，所以输出的第 12 项从 130 变成 230。整个过程不需要修改 `Button.x`。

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

**移动后、首次读取前**，只有 Panel 标为失效（`0100`）。

<details>
<summary>展开完整运行日志</summary>

```text
初始世界 x: 130
移动后待更新: 0100
Button: 230 / Panel,Button
Button: 230 / -
Title: 200 / Title
```

</details>

**日志读法：** 四位分别代表 Root、Panel、Button、Title 在移动后、第一次读取前的世界变换失效状态。此时只有 Panel 自身标脏，向下的传播出现在补算过程中。

斜线右边只列实际重算者。模型限定纯平移和显式读取，不模拟相机、渲染遍历或布局。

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
<summary>按讲解顺序查阅 · 8 处源码</summary>

**读 2.4.15：为什么孩子的标志还没变？**

- calculWorldMatrix2D　[CCNode.js:787](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L787)
- 二维乘法　[CCNode.js:804](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L804)
- x 写入　[CCNode.js:937](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L937)
- setLocalDirty　[CCNode.js:3132](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L3132)
- 转换入口　[CCNode.js:3224](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L3224)
- _updateWorldMatrix　[CCNode.js:3118](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L3118)
- RenderFlow 的变换处理　[render-flow.js:35](../../engine/2.4.15engine/cocos2d/core/renderer/render-flow.js#L35)
- 向可见子树传递的标志　[render-flow.js:92](../../engine/2.4.15engine/cocos2d/core/renderer/render-flow.js#L92)

</details>

## 本课小结

父子关系让局部数据可以保持稳定，世界结果则依赖整条变换链。

下一课只增加一个条件：把 Panel 放大两倍，看为什么不能把刚才的 130 整体乘二。

---

[上一课：02 位置赋值](../s02_position_copy/README.md)　·　[下一课：04 Transform 分量](../s04_angle_anchor/README.md)

[课程首页](../README.md)　·　[全部课次](../课程大纲.md)
