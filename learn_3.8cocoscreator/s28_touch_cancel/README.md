# 第 28 课｜触摸命中、事件遮挡与坐标转换

Creator 3.8.7 · Web · Stage03<br>
[LevelUp L028 原课](https://notes.yoyoufun.cn/002-cocos/进阶课程/03_Runtime_Assets/L028-触摸命中事件遮挡与坐标转换.html) · [2.4.15 同课](../../learn_2.4cocoscreator/s28_scroll_gesture/README.md)

> **关键点**　命中看坐标、矩形与遮挡顺序，不能只看透明度。地图的独立输入还要检查当前是不是弹窗模式。

**本课目标：** 从购买弹窗的三个故障出发，验证屏幕、世界与父子局部坐标的换算，追踪矩形命中和上层遮挡，给地图建立独立的业务输入边界。

[源码精读](#reading) · [实验结果](#lab) · [练习](#practice) · [源码定位](#sources)

## 1. ConfirmButton 看得见却点不到，地图为什么反而动了？

Canvas 下有 `GameLayer/Map` 和 `ModalLayer`。弹窗层包含遮板 `Mask` 和 `Dialog/ConfirmButton`。

测试带来三条线索：按钮没有反馈；点半透明遮板，下面的地图也响应；调试标记始终偏离手指。先把它们拆开。

标记偏移先看坐标，目标错了先看候选和遮挡，目标正确再看第 27 课的传播、手势和命令处理。

![弹窗、遮板和地图的层级示意。确认按钮需在遮板上方，地图的业务输入要单独关闭。](../../docs/cocos-creator-levelup/28.svg)

## 2. 比较两个数之前，写出各自的坐标系

`event.getLocation()` 给出屏幕点，而 `getUILocation` 通过 View 的视口与缩放换到 UI 坐标。

UI 点既不自动等于目标节点的局部点，也不能作为屏幕点再交给 `hitTest`。要拿到世界坐标，先确定相机和窗口，使用 `Camera.screenToWorld`。

`node.position.x` 是节点相对父级的横坐标。

迁移到本版，找 `UITransform` 上的 `convertToNodeSpaceAR`，对父级和目标分别传入同一世界点，得到两个不同的局部点；再用 `convertToWorldSpaceAR` 检查往返。

若调试标记挂在另一个 UI 层下，最后一次转换要使用标记父级的 UITransform。

假设父级平移 `(300,100)`、统一缩放 1.5、没有旋转，子节点的局部 x 是 50。它的锚点世界 x 是 `300 + 1.5 × 50 = 375`，不是 50。

加上旋转后，仅减平移也不够。不要拿输入的横坐标和子节点位置直接比较。

## 3. 锚点会改变哪个判断？

`AR` 表示局部原点在锚点。宽高为 `w、h`，锚点比例为 `ax、ay`，局部点 `(x,y)` 落在矩形内的条件是 `0 ≤ x + ax × w ≤ w` 且 `0 ≤ y + ay × h ≤ h`。

一个 `200×100` 的控件，中心锚点的范围是 `[-100,100] × [-50,50]`，左下锚点则是 `[0,200] × [0,100]`。

如果只改锚点不改位置，图案本身也会相对锚点移动；要比较同一视觉位置，应先对齐控件的外框。

按下处理把**屏幕点**和窗口编号交给 `UITransform.hitTest`。

它先筛可见层与窗口，再用相机投到世界，逆世界矩阵换到局部，加上锚点乘尺寸，最后检查矩形和祖先遮罩。

PNG 的星形透明角落仍可能在这个矩形里；图片裁剪区域、内容尺寸、可见像素和物理 Collider 是不同概念。

没有命中时先核对尺寸、可逆变换和实际相机，别靠加一个碰撞体修普通 UI 输入。

## 4. 透明遮板为什么还能挡？

指针派发器按相机优先级与层级顺序检查候选。按下时命中并保持启用的处理器会认领触点 ID，默认不再尝试后方节点。

`preventSwallow` 能影响后续候选，`propagationStopped` 则管当前父链；UI 已处理触点后，全局派发循环也未必还继续。

同一窗口下碰巧只有一个回调，不能证明所有输入来源都被禁用了。

`BlockInputEvents` 启用时登记、停用时注销，回调停止当前事件传播。`UIOpacity` 变成 0 并不会因此移除触摸监听。

只画一张半透明图，也不会自动建立拦截。

把 `Mask` 当成全屏输入节点的**名字**，不要把它和裁剪用的 Mask 组件混淆。

在同一相机和普通 UI 层级下，先排地图，再排 ModalLayer；其中遮板在对话框下方，按钮先有机会响应，余下的空白由遮板接管。

交换遮板与对话框的顺序，检查遮板是否连按钮也拦住。弹窗开启时，地图命令还要检查独立的输入模式；关闭时避免让同一手势又触发地图，不能只依靠透明度或停止冒泡。

<a name="reading"></a>

### 源码精读：透明遮板怎样通过命中检查并截住触点？

**1. 从当前相机得到世界点**<br>
[ui-transform.ts:467–478](../../engine/3.8.7engine/cocos/2d/framework/ui-transform.ts#L467-L478)

```ts
const cameras = this._getRenderScene().cameras;
for (let i = 0; i < cameras.length; i++) {
    const camera = cameras[i];
    if (!(camera.visibility & this.node.layer) || (camera.window && !camera.window.swapchain)) { continue; }
    if (camera.systemWindowId !== windowId) {
        continue;
    }

    // Convert Screen Space into World Space.
    Vec3.set(v3WorldPt, screenPoint.x, screenPoint.y, 0);  // vec3 screen pos
    camera.screenToWorld(v3WorldPt, v3WorldPt);
    Vec2.set(v2WorldPt, v3WorldPt.x, v3WorldPt.y);
```

候选相机要通过层、渲染目标和窗口检查，再将屏幕点投到世界。传给 `hitTest` 的若已经是按钮的局部坐标，就会重复换算，父级旋转后误差尤其明显。

**2. 把锚点坐标换成从左下角量起的坐标**<br>
[ui-transform.ts:481–495](../../engine/3.8.7engine/cocos/2d/framework/ui-transform.ts#L481-L495)

```ts
this.node.getWorldMatrix(_worldMatrix);
Mat4.invert(_mat4_temp, _worldMatrix);
if (Mat4.strictEquals(_mat4_temp, _zeroMatrix)) {
    continue;
}
Vec2.transformMat4(testPt, v2WorldPt, _mat4_temp);
testPt.x += this._anchorPoint.x * w;
testPt.y += this._anchorPoint.y * h;
let hit = false;
if (testPt.x >= 0 && testPt.y >= 0 && testPt.x <= w && testPt.y <= h) {
    hit = this._maskTest(v2WorldPt);
}
if (hit) {
    return true;
}
```

先求逆变换得到局部点，再加上锚点乘尺寸。以 200×100、中心锚点为例，局部 (−75, 0) 变成 (25, 50)，通过矩形检查。还要考虑祖先遮罩；这里没有逐像素读取 PNG 的透明度。

**3. 命中后同时发生两件事**<br>
[node-event-processor.ts:645–653](../../engine/3.8.7engine/cocos/scene-graph/node-event-processor.ts#L645-L653)

```ts
event.getLocation(pos);

if (uiTransformComp.hitTest(pos, event.windowId)) {
    event.type = NodeEventType.TOUCH_START;
    event.bubbles = true;
    this._dispatchingTouch = event.touch;
    node.dispatchEvent(event);
    return true;
}
```

节点派发允许冒泡的按下事件，处理函数还返回 `true`。前者决定沿这条父链通知谁，后者让上层输入分发器知道这个候选已处理。改遮板透明度并没有撤下这份监听。

**4. 再看后方按钮还有没有机会**<br>
[pointer-event-dispatcher.ts:134–153](../../engine/3.8.7engine/cocos/2d/event/pointer-event-dispatcher.ts#L134-L153)

```ts
if (pointerEventProcessor.isEnabled && pointerEventProcessor.shouldHandleEventTouch) {
    if (eventTouch.type === InputEventType.TOUCH_START as string) {
        if (pointerEventProcessor._handleEventTouch(eventTouch)) {
            // pointerEventProcessor may be disabled in handling touch event above.
            if (pointerEventProcessor.isEnabled) {
                pointerEventProcessor.claimedTouchIdList.push(touch.getID());
            } else {
                const cancelEvent = new EventTouch([eventTouch.touch!], true, InputEventType.TOUCH_CANCEL);
                cancelEvent.touch = eventTouch.touch!;
                pointerEventProcessor.dispatchEvent(cancelEvent);
                pointerEventProcessor.claimedTouchIdList.length = 0;
            }

            dispatchToNextEventDispatcher = false;
            if (!eventTouch.preventSwallow) {
                break;
            } else {
                eventTouch.preventSwallow = false;  // reset swallow state
            }
        }
```

命中且保持启用时记录触点 ID，默认在 `!eventTouch.preventSwallow` 处中断后续候选。这里检查的不是 `propagationStopped`。地图若另有输入来源，仍要独立检查弹窗状态。

## 5. CoordinateProbe：三种几何条件和一次遮挡对照

在独立场景里给 `BottomButton` 设置 `300×100`，`CoordinatePanel` 设置 `300×200`，`TransparentCover` 正好盖住 BottomButton。

让测坐标的面板与按钮分开摆，避免探针本身拦住按钮。

给面板挂 `CoordinateProbe`，在 `onEnable` 用 `Node.EventType.TOUCH_END` 注册 `this.inspect`，在 `onDisable` 按同一函数和目标注销。

以下是普通二维正交相机、无倾斜面板下的组件片段。

从 `cc` 导入 `EventTouch`、`Vec3`、`UITransform`，并把正确的界面 Camera 绑定给 `this.camera`。

屏幕深度取 0 只用于本题的二维 x、y 投影，不用于任意三维拾取。

<details>
<summary>展开工程脚本 · TypeScript（11 行）</summary>

```ts
private inspect(event: EventTouch) {
    const screen = event.getLocation();
    const world = this.camera.screenToWorld(new Vec3(screen.x, screen.y, 0));
    const ui = this.node.getComponent(UITransform)!;
    const local = ui.convertToNodeSpaceAR(world);
    const anchorWorld = ui.convertToWorldSpaceAR(new Vec3());
    const x = local.x + ui.anchorX * ui.width;
    const y = local.y + ui.anchorY * ui.height;
    const inside = x >= 0 && y >= 0 && x <= ui.width && y <= ui.height;
    console.log(screen, event.getUILocation(), world, local, anchorWorld, inside);
}
```

</details>

1. 锚点 `(0.5,0.5)`，点中心和四边，记录输入、锚点世界位置、局部坐标与 `inside`。左半边局部 x 应为负。

2. 改成 `(0,0)` 并对齐原外框，点同一个图案。局部横向区间变成 `0…300`，纵向变成 `0…200`。

3. 给父级增加平移、缩放和旋转，跟随图案点同一位置。输入数值变了，正确的局部描述应保持稳定。若测框外区域，没有 END 需先查是否被取消。

4. 给 Cover 挂 BlockInputEvents，先让`UIOpacity.opacity`为 80，再设成 0。

   记录触摸目标和 BottomButton 的本地点击计数。若它仍挡住按钮，禁用该组件或退出整层后再测，确保没有其他监听。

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
中心 输入190,220 世界75,100 局部-75,0 true 自己
左下 输入190,220 世界75,100 局部75,100 true 自己
父级旋转 输入440,420 世界200,200 局部-75,0 true 自己
遮板 80 true 目标 TransparentCover
遮板 0 true 目标 TransparentCover
遮板 0 false 目标 BottomButton
```

</details>

**日志读法：** 模型的 `输入` 是屏幕坐标，视口左下角 `(40,20)`，两个方向缩放均为 2，选定正交相机下 UI 坐标与世界坐标重合。

例如 `((190-40)/2,(220-20)/2)=(75,100)`。这是模型的相机条件，并非所有项目的直接换算式。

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

   结束处理会再次判断命中；框外松手和列表内 ScrollView 的模拟取消都可能使按下不再构成点击。

4. 状态栏、安全区、视口、设备像素比和父级变换不共享一个固定差值。先比较两种宽高比下的起始坐标及相机，再转入标记父级；安全区由布局处理，避免重复扣减。

</details>

<a name="sources"></a>

## 源码定位

<details>
<summary>按讲解顺序查阅 · 15 处源码</summary>

**2. 比较两个数之前，写出各自的坐标系**

- getUILocation　[touch.ts:90](../../engine/3.8.7engine/cocos/input/types/touch.ts#L90)
- View 的视口与缩放　[view.ts:586](../../engine/3.8.7engine/cocos/ui/view.ts#L586)
- Camera.screenToWorld　[camera-component.ts:655](../../engine/3.8.7engine/cocos/misc/camera-component.ts#L655)
- convertToNodeSpaceAR　[ui-transform.ts:550](../../engine/3.8.7engine/cocos/2d/framework/ui-transform.ts#L550)
- convertToWorldSpaceAR　[ui-transform.ts:578](../../engine/3.8.7engine/cocos/2d/framework/ui-transform.ts#L578)

**3. 锚点会改变哪个判断？**

- 按下处理　[node-event-processor.ts:638](../../engine/3.8.7engine/cocos/scene-graph/node-event-processor.ts#L638)
- UITransform.hitTest　[ui-transform.ts:460](../../engine/3.8.7engine/cocos/2d/framework/ui-transform.ts#L460)
- 祖先遮罩　[ui-transform.ts:500](../../engine/3.8.7engine/cocos/2d/framework/ui-transform.ts#L500)

**4. 透明遮板为什么还能挡？**

- 指针派发器　[pointer-event-dispatcher.ts:125](../../engine/3.8.7engine/cocos/2d/event/pointer-event-dispatcher.ts#L125)
- 相机优先级与层级顺序　[pointer-event-dispatcher.ts:227](../../engine/3.8.7engine/cocos/2d/event/pointer-event-dispatcher.ts#L227)
- 全局派发循环　[input.ts:345](../../engine/3.8.7engine/cocos/input/input.ts#L345)
- 启用时登记、停用时注销　[block-input-events.ts:52](../../engine/3.8.7engine/cocos/ui/block-input-events.ts#L52)
- 停止当前事件传播　[block-input-events.ts:35](../../engine/3.8.7engine/cocos/ui/block-input-events.ts#L35)

**6. 练习与答案**

- 结束处理　[node-event-processor.ts:671](../../engine/3.8.7engine/cocos/scene-graph/node-event-processor.ts#L671)
- ScrollView 的模拟取消　[scroll-view.ts:1060](../../engine/3.8.7engine/cocos/ui/scroll-view.ts#L1060)

</details>

## 本课小结

几何决定是否在范围内，输入顺序决定谁先处理，业务状态决定命令是否执行。

下一课跟随一张 PNG 从编辑器导入到运行时查找，区分文件存在和资源可加载。

---

[上一课：27 事件传播](../s27_event_propagation/README.md)　·　[下一课：29 导入与寻址](../s29_asset_identity/README.md)

[课程首页](../README.md)　·　[全部课次](../课程大纲.md)
