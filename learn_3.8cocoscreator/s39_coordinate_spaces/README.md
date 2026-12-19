# 第 39 课｜奖励飞向头像时，为什么换个分辨率就偏了？

> Creator 3.8.7 · Web ｜ 局部、世界、屏幕、UI 坐标 ｜ 相机投影

公会悬赏榜右半屏有个角色预览，领奖时金币要从角色手里飞向头像。美术已把 `Hand` 节点摆准，你把它的 `worldPosition` 直接传给金币的 `setPosition`，金币却从左下角飞出。改用 `worldToScreen` 后，设计分辨率下似乎对了，放大窗口又错。两次尝试都拿到了合法的 `Vec3`，错的是把它交给了谁。

本课要能替每个点说出三件事：**以谁为原点，用什么单位，由哪台相机解释**。假设两个视图绘到同一个窗口，角色相机只占右半屏，UI 相机正交、全屏且跟随画布，金币放在有缩放的 `FlyLayer` 下。先不考虑渲染到贴图再贴进小窗的情况。

## 先把四个空间拆开

取手部原点，`hand.worldPosition` 就是源世界点。若奖励从手部局部偏移发出，要先乘手部的世界变换；对于带 UITransform 的源节点，可看 [convertToWorldSpaceAR](../../engine/3.8.7engine/cocos/2d/framework/ui-transform.ts#L578)。它不会帮你投影到相机。

[Camera 组件的 worldToScreen](../../engine/3.8.7engine/cocos/misc/camera-component.ts#L642) 收世界点、可选输出参数，返回以左下角为原点的屏幕点。继续跟到 [底层 Camera](../../engine/3.8.7engine/cocos/render-scene/scene/camera.ts#L1324)，注意这里输出参数反而在前。它应用视图投影矩阵、设备方向处理和视口映射。若横向标准化设备坐标为 `n`，视口左边界为 `cx`、宽度为 `cw`，则 `x = cx + (n + 1) × cw / 2`。忽略 `cx` 恰好能在全屏测试里蒙混过关。

屏幕点仍不是金币的局部位置。常规屏幕适配下看 [convertToUINode](../../engine/3.8.7engine/cocos/misc/camera-component.ts#L675)：先用调用它的相机投影，减去窗口中心，分别除以 `view` 的横纵缩放，再加可见尺寸的一半，最后用目标节点的 [convertToNodeSpaceAR](../../engine/3.8.7engine/cocos/2d/framework/ui-transform.ts#L550) 乘世界矩阵的逆。目标参数是要把点表达在哪个节点下，所以这里传**金币的父节点**，它要有 UITransform。

```ts
import { Camera, Node, Vec3 } from 'cc';

function locate(source: Camera, hand: Node, coin: Node, out: Vec3) {
    source.convertToUINode(hand.worldPosition, coin.parent!, out);
    coin.setPosition(out.x, out.y);
}
```

这段用于已经挂好父节点、相机已就绪的平面 UI。保留 UI 自己的平面深度，不把投影深度拿来当金币的局部 z。起点和终点还要统一到同一个 `FlyLayer` 局部空间，才能直接插值。

## 拿纸笔先走一遍

窗口 `1280×720`，右侧视口从 x=640 开始，宽 640。源正交相机中心在世界原点，一个世界单位映到一个像素，手在 `(100,-50)`。先加右视口中心 `(960,360)`，得屏幕点 `(1060,310)`。UI 可见尺寸 `640×360`，两轴缩放都是 2，对应 UI 世界点 `(530,155)`。父层原点在 `(320,180)`，仅横向放大两倍，减去原点、逆缩放，才得到 `(105,-25)`。

在本课目录运行[独立实验](src/main.ts)：

```powershell
deno run src/main.ts
```

```text
screen: 1060,310
uiWorld: 530,155
local: 105,-25
withoutViewportOffset: -55,-25
doubleDensity: 105,-25
```

看 `screen`、`uiWorld`、`local` 三行，再看 `withoutViewportOffset`：漏掉视口偏移会算出 `(-55,-25)`。模型再把窗口和像素密度等比放大，保持视野与 UI 设计不变，断言局部终点不变。它只算二维正交和平移缩放，不替代完整投影实现。

还有一个不靠肉眼的自检办法。把算出的局部点再乘父层的世界变换，得到 `(320+105×2,180-25)`；再按全屏适配换回像素，应该等于最初的 `(1060,310)`。如果错把金币自己当成目标空间，计算时就会包含金币上一次的位置；即使手不动，重复调用也可能让结果来回跳。若父层某轴缩放为零，逆变换没有唯一解，先查父层是不是正处在缩放入场动画的起点。

## 为什么不总用 screenToWorld？

`convertToUINode` 没有第二台相机参数，不会反投影任意自定义 UI 镜头。若目标相机独立移动、旋转或有不同视口，必须按目标镜头和已知 UI 平面求交，再转父空间。读 [screenToWorld](../../engine/3.8.7engine/cocos/render-scene/scene/camera.ts#L1270)：正交分支与透视分支对深度的处理不同，后者会沿到远平面的方向插值。屏幕 x、y 本身不能指定唯一世界点。

**Web 复验与面试题。** 固定手部，依次只改视口、窗口倍率、父层缩放，记录三个中间点。若屏幕点对而局部点错，第一步查什么？先核对目标父节点、适配和相机假设；若 `Hand` 实际来自离屏贴图，还要先映射到显示那张贴图的矩形，不能直接把纹理像素当窗口像素。

---

[课程首页](../README.md) · [全部课次](../课程大纲.md) · [上一课：38 世界顶点](../s38_transform_vertices/README.md) · [下一课：40 可见性](../s40_canvas_camera/README.md)
