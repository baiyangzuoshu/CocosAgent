# 第 28 课｜触摸命中、事件遮挡与坐标转换

Creator 2.4.15 · Web · Stage03<br>
[LevelUp L028 原课](https://notes.yoyoufun.cn/002-cocos/进阶课程/03_Runtime_Assets/L028-触摸命中事件遮挡与坐标转换.html) · [3.8.7 同课](../../learn_3.8cocoscreator/s28_touch_cancel/README.md)

> **关键点**　命中看坐标、矩形与遮挡顺序，不能只看透明度。地图的独立输入还要检查当前是不是弹窗模式。

**本课目标：** 从购买弹窗的三个故障出发，验证屏幕、世界与父子局部坐标的换算，追踪矩形命中和上层遮挡，给地图建立独立的业务输入边界。

[源码精读](#reading) · [实验结果](#lab) · [练习](#practice) · [源码定位](#sources)

## 1. ConfirmButton 看得见却点不到，地图为什么反而动了？

Canvas 下有 `GameLayer/Map` 和 `ModalLayer`。弹窗层包含遮板 `Mask` 和 `Dialog/ConfirmButton`。

测试带来三条线索：按钮没有反馈；点半透明遮板，下面的地图也响应；调试标记始终偏离手指。先把它们拆开。

标记偏移先看坐标，目标错了先看候选和遮挡，目标正确再看第 27 课的传播、手势和命令处理。

![弹窗、遮板和地图的层级示意。确认按钮需在遮板上方，地图的业务输入要单独关闭。](../../docs/cocos-creator-levelup/28.svg)

## 2. 比较两个数之前，写出各自的坐标系

`event.getLocation()` 读到的是引擎处理过的视图坐标，并非浏览器原始 `clientX`、`clientY`。

Web 输入入口通过 View 变换处理画布位置和像素比，随后还有视口偏移和缩放。再用对应相机的 `getScreenToWorldPoint` 得到世界点。

若没有相机，普通二维命中路径直接以输入点继续。不要对已经换算过的点再除一次缩放。

`node.x` 是本节点锚点在父级中的横坐标。

用 `convertToNodeSpaceAR` 将同一世界点分别转到父节点和目标上，得到两个不同的局部点；把后者用 `convertToWorldSpaceAR` 转回去，应在容差内回到原世界点。

要给另一层的调试标记赋位置，最后应该转入标记**父级**的坐标系。

假设父级平移 `(300,100)`、统一缩放 1.5、没有旋转，子节点的局部 x 是 50。它的锚点世界 x 是 `300 + 1.5 × 50 = 375`，不是 50。

加上旋转后，仅减平移也不够。不要拿输入的横坐标和子节点位置直接比较。

## 3. 锚点会改变哪个判断？

`AR` 表示局部原点在锚点。宽高为 `w、h`，锚点比例为 `ax、ay`，局部点 `(x,y)` 落在矩形内的条件是 `0 ≤ x + ax × w ≤ w` 且 `0 ≤ y + ay × h ≤ h`。

一个 `200×100` 的控件，中心锚点的范围是 `[-100,100] × [-50,50]`，左下锚点则是 `[0,200] × [0,100]`。

如果只改锚点不改位置，图案本身也会相对锚点移动；要比较同一视觉位置，应先对齐控件的外框。

看 `Node._hitTest`：经过相机后要更新并求逆世界矩阵，不可逆时失败。

它将点换到局部，再加上锚点乘宽高，用 `[0,w] × [0,h]` 的矩形判断；还要通过可能存在的祖先 Mask。

PNG 的星形透明角落仍可能在这个矩形里；图片裁剪区域、内容尺寸、可见像素和物理 Collider 是不同概念。

没有命中时先核对尺寸、可逆变换和实际相机，别靠加一个碰撞体修普通 UI 输入。

## 4. 透明遮板为什么还能挡？

首次注册内置触摸时，节点建立逐点监听器，默认会吞噬触点。

看 EventManager 场景图排序和触点认领：同父级下要检查实际局部排序，优先候选按下命中后，可能挡住后面的监听器。

这是兄弟之间的选择，不等于同一条父链上的冒泡。

`cc.BlockInputEvents` 启用时注册、停用时注销，回调用 `stopPropagation` 截断当前事件。透明度 `node.opacity` 不是触摸资格。

只画一张半透明图，也不会自动建立拦截。

把 `Mask` 当成全屏输入节点的**名字**，不要把它和裁剪用的 Mask 组件混淆。

在同一相机和普通 UI 层级下，先排地图，再排 ModalLayer；其中遮板在对话框下方，按钮先有机会响应，余下的空白由遮板接管。

交换遮板与对话框的顺序，检查遮板是否连按钮也拦住。弹窗开启时，地图命令还要检查独立的输入模式；关闭时避免让同一手势又触发地图，不能只依靠透明度或停止冒泡。

<a name="reading"></a>

### 源码精读：透明遮板怎样通过命中检查并截住触点？

**1. 从当前相机得到世界点**<br>
[CCNode.js:2299–2305](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L2299-L2305)

```js
let camera = cc.Camera.findCamera(this);
if (camera) {
    camera.getScreenToWorldPoint(point, cameraPt);
}
else {
    cameraPt.set(point);
}
```

找到相机才调用 `getScreenToWorldPoint`，否则直接采用传入点。必须先确认输入已经过哪一层换算，不能把浏览器原始坐标直接减去按钮的局部位置。

**2. 把锚点坐标换成从左下角量起的坐标**<br>
[CCNode.js:2309–2332](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L2309-L2332)

```js
if (!Mat4.invert(_mat4_temp, this._worldMatrix)) {
    return false;
}
Vec2.transformMat4(testPt, cameraPt, _mat4_temp);
testPt.x += this._anchorPoint.x * w;
testPt.y += this._anchorPoint.y * h;

let hit = false;
if (testPt.x >= 0 && testPt.y >= 0 && testPt.x <= w && testPt.y <= h) {
    hit = true;
    if (listener && listener.mask) {
        let mask = listener.mask;
        let parent = this;
        let length = mask ? mask.length : 0;
        // find mask parent, should hit test it
        for (let i = 0, j = 0; parent && j < length; ++i, parent = parent.parent) {
            let temp = mask[j];
            if (i === temp.index) {
                if (parent === temp.node) {
                    let comp = parent.getComponent(cc.Mask);
                    if (comp && comp._enabled && !comp._hitTest(cameraPt)) {
                        hit = false;
                        break
                    }
```

先求逆变换得到局部点，再加上锚点乘尺寸。以 200×100、中心锚点为例，局部 (−75, 0) 变成 (25, 50)，通过矩形检查。还要考虑祖先遮罩；这里没有逐像素读取 PNG 的透明度。

**3. 命中后同时发生两件事**<br>
[CCNode.js:447–457](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L447-L457)

```js
var _touchStartHandler = function (touch, event) {
    var pos = touch.getLocation();
    var node = this.owner;

    if (node._hitTest(pos, this)) {
        event.type = EventType.TOUCH_START;
        event.touch = touch;
        event.bubbles = true;
        node.dispatchEvent(event);
        return true;
    }
```

节点派发允许冒泡的按下事件，处理函数还返回 `true`。前者决定沿这条父链通知谁，后者让上层输入分发器知道这个候选已处理。改遮板透明度并没有撤下这份监听。

**4. 再看后方按钮还有没有机会**<br>
[CCEventManager.js:513–518](../../engine/2.4.15engine/cocos2d/core/event-manager/CCEventManager.js#L513-L518)

```js
if (isClaimed && listener.swallowTouches) {
    if (argsObj.needsMutableSet)
        argsObj.touches.splice(selTouch, 1);
    return true;
}
return false;
```

已经认领且设置吞噬，分发器就返回拦截结果。它与沿父链的 `stopPropagation` 不是同一处判断。透明遮板若排在按钮前仍可拦住它；地图的其他输入还要检查弹窗状态。

## 5. CoordinateProbe：三种几何条件和一次遮挡对照

在独立场景里给 `BottomButton` 设置 `300×100`，`CoordinatePanel` 设置 `300×200`，`TransparentCover` 正好盖住 BottomButton。

让测坐标的面板与按钮分开摆，避免探针本身拦住按钮。

给面板挂 `CoordinateProbe`，在 `onEnable` 用 `cc.Node.EventType.TOUCH_END` 注册 `this.inspect`，在 `onDisable` 按同一函数和目标注销。

以下是普通二维正交相机、无倾斜面板下的组件片段。

<details>
<summary>展开工程脚本 · TypeScript（11 行）</summary>

```ts
private inspect(event: cc.Event.EventTouch) {
    const point = event.getLocation();
    const camera = cc.Camera.findCamera(this.node);
    const world = camera ? camera.getScreenToWorldPoint(point) : point;
    const local = this.node.convertToNodeSpaceAR(world);
    const anchorWorld = this.node.convertToWorldSpaceAR(cc.v2());
    const x = local.x + this.node.anchorX * this.node.width;
    const y = local.y + this.node.anchorY * this.node.height;
    const inside = x >= 0 && y >= 0 && x <= this.node.width && y <= this.node.height;
    cc.log(point, world, local, anchorWorld, inside);
}
```

</details>

1. 锚点 `(0.5,0.5)`，点中心和四边，记录输入、锚点世界位置、局部坐标与 `inside`。左半边局部 x 应为负。

2. 改成 `(0,0)` 并对齐原外框，点同一个图案。局部横向区间变成 `0…300`，纵向变成 `0…200`。

3. 给父级增加平移、缩放和旋转，跟随图案点同一位置。输入数值变了，正确的局部描述应保持稳定。若测框外区域，没有 END 需先查是否被取消。

4. 给 Cover 挂 BlockInputEvents，先让节点 `opacity`为 80，再设成 0。记录触摸目标和 BottomButton 的本地点击计数。

   若它仍挡住按钮，禁用该组件或退出整层后再测，确保没有其他监听。

<a name="lab"></a>

在本课目录运行[独立实验](src/main.ts)：

```powershell
deno run src/main.ts
```

**模型结果**　同一落点，遮板是否接收输入

| 遮板透明度值 | 参与命中 | 实际目标 |
| --- | --- | --- |
| 80 | 是 | 遮板 |
| 0 | 是 | 遮板 |
| 0 | 否 | 下层按钮 |

<details>
<summary>展开完整运行日志</summary>

```text
中心 输入132.5,175 世界75,100 局部-75,0 true 自己
左下 输入132.5,175 世界75,100 局部75,100 true 自己
父级旋转 输入320,325 世界200,200 局部-75,0 true 自己
遮板 80 true 目标 TransparentCover
遮板 0 true 目标 TransparentCover
遮板 0 false 目标 BottomButton
```

</details>

**日志读法：** 前两列的 `输入` 是自画布左下角基准量起的一组模拟 CSS 位置，画布偏移 `(10,5)`、设备像素比 2、视口偏移 `(20,40)`、比例 3，相机与设计空间对齐。

例如 `((132.5-10)×2-20)/3=75`。这不是让项目代码把 `getLocation()` 再换算一次。

前三行点的是相对面板左下角 `(75,100)` 的位置；第三组的父级把点 `(x,y)` 变换成 `(400-2y,50+2x)`。

后半组按从上到下的固定顺序选第一个合格目标，未运行真实分发器、滚动或 Mask 裁剪。仅用几何 `inside` 不能决定哪个候选最终接收触摸。

<a name="practice"></a>

## 6. 练习

1. **概念：** 透明处是否必然点穿？
2. **应用：** 点击血条左侧选自己、右侧选敌人。怎样判断落点？
3. **排错：** ConfirmButton 画出来却不响应。先查哪里？
4. **反例：** 部分全面屏设备上技能指示器偏高，要统一写 `touchY - 80` 吗？

<details>
<summary>展开参考答案</summary>

1. 先看该节点有没有输入资格、尺寸和遮挡顺序。测试的不是纹理每个像素，也不是物理世界的碰撞范围。

2. 先转到血条局部，令 `u = local.x + anchorX × width`，确认点在矩形内，再以 `u < width / 2` 分左、右；恰好中线归右。

   只比较 `local.x < 0` 会在左下锚点时失效。

3. 依次查几何与相机、上层监听与实际目标、层级活动和 Button 的 `enabled`、`interactable`、传播阶段及取消、Click Events 和业务模式。

   在结束回调还要重新命中，框外松手会转成取消；列表内还可能有 ScrollView 的模拟取消。

4. 状态栏、安全区、视口、设备像素比和父级变换不共享一个固定差值。先比较两种宽高比下的起始坐标及相机，再转入标记父级；安全区由布局处理，避免重复扣减。

</details>

<a name="sources"></a>

## 源码定位

<details>
<summary>按讲解顺序查阅 · 18 处源码</summary>

**2. 比较两个数之前，写出各自的坐标系**

- Web 输入入口　[CCInputManager.js:423](../../engine/2.4.15engine/cocos2d/core/platform/CCInputManager.js#L423)
- View 变换　[CCView.js:952](../../engine/2.4.15engine/cocos2d/core/platform/CCView.js#L952)
- 视口偏移和缩放　[CCView.js:981](../../engine/2.4.15engine/cocos2d/core/platform/CCView.js#L981)
- 对应相机　[CCCamera.js:473](../../engine/2.4.15engine/cocos2d/core/camera/CCCamera.js#L473)
- getScreenToWorldPoint　[CCCamera.js:687](../../engine/2.4.15engine/cocos2d/core/camera/CCCamera.js#L687)
- convertToNodeSpaceAR　[CCNode.js:3195](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L3195)
- convertToWorldSpaceAR　[CCNode.js:3224](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L3224)

**3. 锚点会改变哪个判断？**

- Node._hitTest　[CCNode.js:2293](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L2293)
- 祖先 Mask　[CCNode.js:2319](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L2319)

**4. 透明遮板为什么还能挡？**

- 内置触摸　[CCNode.js:1937](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L1937)
- EventManager 场景图排序　[CCEventManager.js:289](../../engine/2.4.15engine/cocos2d/core/event-manager/CCEventManager.js#L289)
- 触点认领　[CCEventManager.js:474](../../engine/2.4.15engine/cocos2d/core/event-manager/CCEventManager.js#L474)
- 按下命中　[CCNode.js:447](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L447)
- 挡住后面的监听器　[CCEventManager.js:513](../../engine/2.4.15engine/cocos2d/core/event-manager/CCEventManager.js#L513)
- 启用时注册、停用时注销　[CCBlockInputEvents.js:55](../../engine/2.4.15engine/cocos2d/core/components/CCBlockInputEvents.js#L55)
- stopPropagation　[CCBlockInputEvents.js:31](../../engine/2.4.15engine/cocos2d/core/components/CCBlockInputEvents.js#L31)

**6. 练习与答案**

- 结束回调　[CCNode.js:467](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L467)
- ScrollView 的模拟取消　[CCScrollView.js:961](../../engine/2.4.15engine/cocos2d/core/components/CCScrollView.js#L961)

</details>

## 本课小结

几何决定是否在范围内，输入顺序决定谁先处理，业务状态决定命令是否执行。

下一课跟随一张 PNG 从编辑器导入到运行时查找，区分文件存在和资源可加载。

---

[上一课：27 事件传播](../s27_event_routes/README.md)　·　[下一课：29 导入与寻址](../s29_bundle_lookup/README.md)

[课程首页](../README.md)　·　[全部课次](../课程大纲.md)
