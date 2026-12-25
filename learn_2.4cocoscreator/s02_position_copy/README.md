# 第 02 课｜this.node.x = 100 到底发生了什么

Creator 2.4.15 · Web · Stage01<br>
[LevelUp L002 原课](https://notes.yoyoufun.cn/002-cocos/进阶课程/01_Creator2x_Foundation/L002-this.node.x到底发生了什么.html) · [3.8.7 同课](../../learn_3.8cocoscreator/s02_position_write/README.md)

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

```js
const icon = this.node;
icon.x = 100;
icon.y = 200;
icon.rotation = 45;
icon.scale = 2;
```

这段保留旧工程的 `rotation` 写法来解释方向；在 2.4.15 新代码里用 `icon.angle = -45` 表示这里相同的二维旋转。

- x 的 setter 比较并写 `_trs[0]`，`y` 操作对应分量。x 不需要先绕进 `setPosition`。同值会提前返回，有监听掩码时才发位置变化事件。

- 旧 rotation 把符号翻转后交给 `angle`。`scale` 交给 `setScale`，单一数字会扩展到三个轴。

- `setLocalDirty` 累积本地变化，设置当前世界矩阵失效，并根据变换类型写渲染标志。位置写入和旋转、缩放写入设置的渲染位并不完全相同。

**容易写错的对照：** `icon.position.x = 100` 左侧的接收者是向量。position 的接线指向 `getPosition`，默认返回副本。

给副本改分量没有经过节点的写入入口。

## 第二步：把 Icon 放到 Panel 下面

设 Panel 仅平移 40，Icon 原点的世界 x 为 140。把 Panel 单独移到 80，Icon 本地 x 还是 100，世界 x 却应变为 180。

此时不能只在 Icon 的 setter 上打断点。沿显式求世界矩阵看，先向上同步父级，返回后才检查当前节点。绘制阶段还可沿 RenderFlow 的变换位更新。

<a name="reading"></a>

### 源码精读：把 `icon.x = 100` 跟到绘制时的矩阵写入

**1. 赋值时，哪一行真的改变了 x？**<br>
[CCNode.js:928–938](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L928-L938)

```js
set (value) {
    let trs = this._trs;
    if (value !== trs[0]) {
        if (!CC_EDITOR || isFinite(value)) {
            let oldValue;
            if (CC_EDITOR) {
                oldValue = trs[0];
            }

            trs[0] = value;
            this.setLocalDirty(LocalDirtyFlag.ALL_POSITION);
```

这里截到第一次标脏。`trs` 指向节点的 `_trs`，不是副本。第一次把 0 改成 100 会写进第 0 项；已有 100 时再赋 100，外层比较就挡住了后面的写入和标脏。非编辑器分支的 `!CC_EDITOR` 为真，不能把这里读成每次都检查数值。

**2. 一个位置写入留下三种记录**<br>
[CCNode.js:3132–3142](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L3132-L3142)

```js
setLocalDirty (flag) {
    this._localMatDirty |= flag;
    this._worldMatDirty = true;

    if (flag === LocalDirtyFlag.ALL_POSITION || flag === LocalDirtyFlag.POSITION) {
        this._renderFlag |= RenderFlow.FLAG_WORLD_TRANSFORM;
    }
    else {
        this._renderFlag |= RenderFlow.FLAG_TRANSFORM;
    }
},
```

`|=` 保留尚未处理的其他变化。`_localMatDirty` 指明本地哪部分过期，`_worldMatDirty` 让世界坐标读取者知道要补算，`_renderFlag` 则给绘制遍历用。这里只收到 `ALL_POSITION`，因此加的是 `FLAG_WORLD_TRANSFORM`。

**3. 如果脚本先读世界坐标**<br>
[CCNode.js:3118–3123](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L3118-L3123)

```js
_updateWorldMatrix () {
    if (this._parent) {
        this._parent._updateWorldMatrix();
    }
    if (this._worldMatDirty) {
        this._calculWorldMatrix();
```

`_updateWorldMatrix` 先让父节点同步，再检查自己的世界脏位。改完 x 就读，会在这里提前消费第一次变化。之后再改 y、旋转和缩放，末态又需要一次计算；只读末态则可以一起处理。

**4. 如果由 RenderFlow 处理世界变换**<br>
[render-flow.js:38–47](../../engine/2.4.15engine/cocos2d/core/renderer/render-flow.js#L38-L47)

```js
let t = node._matrix;
let trs = node._trs;
let tm = t.m;
tm[12] = trs[0];
tm[13] = trs[1];
tm[14] = trs[2];

node._mulMat(node._worldMatrix, node._parent._worldMatrix, t);
node._renderFlag &= ~WORLD_TRANSFORM;
this._next._func(node);
```

`tm[12..14]` 接收本地平移。`_mulMat` 用父级世界矩阵和本地矩阵生成结果，随后清除本次绘制用的世界变换位，继续下一个处理函数。这里既没有为每个 setter 单独画图，也没有用这个渲染位代替前面的世界缓存检查。

## 第三步：加入显示条件

空节点仍有变换，却没有自己的 Sprite 图元。

给 Icon 加普通 Sprite，沿 `RenderFlow`、`Assembler2D` 到 `Device.draw`，还需要有效几何、相机可见、材质 Pass 匹配和非空绘制范围。

即使世界矩阵没有变，换图也可能要改 UV；即使调用数没变，放大图案也可能覆盖更多像素。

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

两组实验最后都重写相同的 x。2.4.15 的 setter 提前返回，标脏请求为 0 次。

<details>
<summary>展开完整运行日志</summary>

```text
只读末态: 100,200,-45,2,140,180,1,0
中间读取: 100,200,-45,2,140,180,2,0
空节点 / 单相机 / 双相机 / 双 Pass: 0,1,2,2
```

</details>

**日志读法：** 前四项是四次写入后的本地参数，接着是 Panel 在 40、80 时的世界 x。

倒数第二项**只数第一次移动父级之前**的姿态重算，最后一项是在实验末尾重写相同 x 时走到标脏请求的次数。相同 x 被 setter 挡住，所以该列为 0。

模型用一个脏位代表整份姿态，只求原点的世界 x，下一讲再展开矩阵。末行另设只有一个独立绘制对象、每个组合均有效且不与其他对象合批，不能拿乘法代替设备实测。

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
<summary>按讲解顺序查阅 · 14 处源码</summary>

**第一步：同一帧写四个属性**

- x 的 setter　[CCNode.js:928](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L928)
- y　[CCNode.js:967](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L967)
- 旧 rotation　[CCNode.js:1056](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L1056)
- angle　[CCNode.js:1076](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L1076)
- scale　[CCNode.js:1224](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L1224)
- setScale　[CCNode.js:2658](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L2658)
- setLocalDirty　[CCNode.js:3132](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L3132)
- position 的接线　[CCNode.js:3880](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L3880)
- getPosition　[CCNode.js:2550](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L2550)

**第二步：把 Icon 放到 Panel 下面**

- 显式求世界矩阵　[CCNode.js:3118](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L3118)
- RenderFlow 的变换位　[render-flow.js:35](../../engine/2.4.15engine/cocos2d/core/renderer/render-flow.js#L35)

**第三步：加入显示条件**

- RenderFlow　[render-flow.js:78](../../engine/2.4.15engine/cocos2d/core/renderer/render-flow.js#L78)
- Assembler2D　[assembler-2d.js:100](../../engine/2.4.15engine/cocos2d/core/renderer/assembler-2d.js#L100)
- Device.draw　[device.js:1365](../../engine/2.4.15engine/cocos2d/renderer/gfx/device.js#L1365)

</details>

## 本课小结

属性写入决定本地状态，读取时机决定何时补算，渲染条件决定有没有绘制。

下节课把 `Panel / Icon` 展开，看看为什么一个父级就能改变整组孩子的世界位置。

---

[上一课：01 C++ 与 JSB](../s01_frame_boundary/README.md)　·　[下一课：03 世界矩阵](../s03_world_matrix/README.md)

[课程首页](../README.md)　·　[全部课次](../课程大纲.md)
