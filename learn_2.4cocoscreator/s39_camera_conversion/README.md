# 第 39 课｜Local、World、View、Screen 坐标如何转换

Creator 2.4.15 · Web · Stage04<br>
[LevelUp L039 原课](https://notes.yoyoufun.cn/002-cocos/进阶课程/04_Renderer/L039-Local_World_View_Screen坐标如何转换.html) · [3.8.7 同课](../../learn_3.8cocoscreator/s39_coordinate_spaces/README.md)

> **关键点**　血条要对齐的是怪物头顶投到屏幕上的点。把这个点交给 UI 相机还原，再转到血条父节点的局部空间。

**本课目标：** 把怪物头顶的局部点依次表达在世界、观察、屏幕和血条父级空间，找出随镜头漂移、固定偏差及分辨率偏差的来源。

[源码精读](#reading) · [实验结果](#lab) · [练习](#practice) · [源码定位](#sources)

## MainCamera 一移动，怪物头上的血条为什么漂走？

`Monster` 在 `WorldRoot` 下，`HpBar` 在 `Canvas / HpLayer` 下。

把怪物的坐标直接赋给血条，镜头静止时勉强对齐，跟随角色或切到宽屏后就错了。第 28 课讨论把触点送回节点做命中，这次从反方向开始：一个世界物体应该投到屏幕上的哪里？

![怪物头顶先投影到屏幕，再由 UI 相机反投影，最后转成 HpLayer 的局部坐标。](../../docs/cocos-creator-levelup/39.svg)

## 四种空间，不能只记一对数

- **Local** 以某个节点为参照。节点位置指自身原点在父级下的位置，节点内部的头顶偏移则以 Monster 为参照。
- **World** 把同一局部点乘以节点世界矩阵。只移动相机，不会改动静止怪物的世界点。

- **View / Clip** 先换到相机观察空间，再经投影得到齐次裁剪坐标。相机不旋转时可以先减相机位置；有旋转不能只做减法。

- **Screen** 对正常可投影点除以齐次 `w` 得到 NDC，按视口映射到目标。标准横向位置是 `视口左边 + (ndcX + 1) × 视口宽 / 2`，不是任意节点的 x。

为什么触点与本地 `x` 不能直接比较？因为必须先以同一镜头和父级解释它们，还得统一适配单位。锚点也会造成固定偏移。

以宽高已知、水平居中的矩形为例，锚点上方还有 `height × (1 - anchorY)`；从原点投影只会让血条跟着锚点，不保证贴住头顶。

## 一次完整推导

假定 Monster 的世界锚点为 `(100,200)`，高 80，锚点居中，轴对齐且世界缩放为 1，头顶在 `(100,240)`。

试验窗口为 `960×640`，两相机全屏、正交、无旋转。MainCamera 观察中心 `(60,160)`，一个世界单位放大到 2 个屏幕单位。

头顶相对相机为 `(40,80)`，投影到 `(480+80,320+160) = (560,480)`。

换成 UICamera，中心 `(400,300)`，比例 `0.5`。这同一个屏幕点反算为 UI 世界 `(560,620)`。

HpLayer 的世界原点 `(480,320)`，横向放大 2 倍，因此血条局部点为 `((560-480)/2,620-320) = (40,300)`。

直接把屏幕点当 UI 世界点，纵坐标会算成 160。错误并不在怪物的世界矩阵。

<a name="reading"></a>

### 源码精读：把头顶的世界点送到血条父节点，哪一步不能跳？

**1. 先把局部头顶变成世界点**<br>
[CCNode.js:3224–3234](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L3224-L3234)

```js
convertToWorldSpaceAR (nodePoint, out) {
    this._updateWorldMatrix();
    if (nodePoint instanceof cc.Vec2) {
        out = out || new cc.Vec2();
        return Vec2.transformMat4(out, nodePoint, this._worldMatrix);
    }
    else {
        out = out || new cc.Vec3();
        return Vec3.transformMat4(out, nodePoint, this._worldMatrix);
    }
},
```

给 Monster 的转换函数传锚点上方的局部偏移，而不是再传一次节点位置。题中高 80 且锚点居中，局部 (0, 40) 经世界矩阵变成 (100, 240)。

**2. 用 MainCamera 投到屏幕**<br>
[CCCamera.js:654–669](../../engine/2.4.15engine/cocos2d/core/camera/CCCamera.js#L654-L669)

```js
getWorldToScreenMatrix2D (out) {
    this.node.getWorldRT(_mat4_temp_1);

    let zoomRatio = this.zoomRatio;
    let _mat4_temp_1m = _mat4_temp_1.m;
    _mat4_temp_1m[0] *= zoomRatio;
    _mat4_temp_1m[1] *= zoomRatio;
    _mat4_temp_1m[4] *= zoomRatio;
    _mat4_temp_1m[5] *= zoomRatio;

    let m12 = _mat4_temp_1m[12];
    let m13 = _mat4_temp_1m[13];

    let center = cc.visibleRect.center;
    _mat4_temp_1m[12] = center.x - (_mat4_temp_1m[0] * m12 + _mat4_temp_1m[4] * m13);
    _mat4_temp_1m[13] = center.y - (_mat4_temp_1m[1] * m12 + _mat4_temp_1m[5] * m13);
```

不旋转时看缩放后的基向量和末尾两项平移。可见中心减去放大后的相机位置，再加放大后的头顶，横坐标就是 `480 - 2×60 + 2×100 = 560`。镜头右移 20，屏幕 x 反而减 40。

**3. 换到 UI 相机再反算**<br>
[CCCamera.js:639–643](../../engine/2.4.15engine/cocos2d/core/camera/CCCamera.js#L639-L643)

```js
getScreenToWorldMatrix2D (out) {
    this.getWorldToScreenMatrix2D(out);
    Mat4.invert(out, out);
    return out;
},
```

这次的 `this` 必须是 UI 相机。它把自己的世界到屏幕矩阵求逆。用主相机求逆只会回到怪物所在世界；用 UI 相机的中心和 0.5 倍比例，才能得到 (560, 620)。

**4. 最后才对 HpLayer 求逆**<br>
[CCNode.js:3195–3207](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L3195-L3207)

```js
convertToNodeSpaceAR (worldPoint, out) {
    this._updateWorldMatrix();
    Mat4.invert(_mat4_temp, this._worldMatrix);

    if (worldPoint instanceof cc.Vec2) {
        out = out || new cc.Vec2();
        return Vec2.transformMat4(out, worldPoint, _mat4_temp);
    }
    else {
        out = out || new cc.Vec3();
        return Vec3.transformMat4(out, worldPoint, _mat4_temp);
    }
},
```

这里的逆矩阵来自血条的父节点，不是血条自身。代入 UI 世界点，横向减 480 再除 2，纵向减 320，得到 (40, 300)。若直接传屏幕点，纵向就只剩 160。

## CoordinateChainProbe：先投影，再换血条的父空间

用编辑器搭建两棵树，绑定 `monster`、`hpBar`、`hpLayer` 和 `mainCamera`、`uiCamera`。

以下为组件方法，限定 2D 且相机按屏幕对齐，坐标以 `cc.visibleRect` 的可见区域为准，数值例子假设无额外适配偏移。

<details>
<summary>展开工程脚本 · TypeScript（9 行）</summary>

```ts
lateUpdate() {
    const actor = this.monster;
    const top = cc.v2(0, actor.height * (1 - actor.anchorY));
    const at = actor.convertToWorldSpaceAR(top);
    const pixel = this.mainCamera.getWorldToScreenPoint(at, cc.v2());
    const ui = this.uiCamera.getScreenToWorldPoint(pixel, cc.v2());
    const p = this.hpLayer.convertToNodeSpaceAR(ui);
    this.hpBar.setPosition(p.x, p.y);
}
```

</details>

核对 AR 正变换和逆变换，不要混用额外处理锚点偏移的旧接口。Camera 组件按 `is3DNode` 分叉。

当前二维路径直接用带可见中心与 zoomRatio 的矩阵和逆矩阵。它没有自动替你补任意分屏矩形，结果也不是原始浏览器 CSS 坐标。

输入还要看 View 缩放，不要二次换算。

Web 中先移动怪物，再单独平移、缩放主相机，改宽窄屏适配和 HpLayer 的缩放。打印空间名、相机、单位、原点和数值。

故意绕过 UICamera 再测，观察两个镜头恰好等效时怎样掩盖错误。

<a name="lab"></a>

在本课目录运行[独立实验](src/main.ts)：

```powershell
deno run src/main.ts
```

**模型结果**　跟踪同一个头顶点

| 空间 | x | y |
| --- | --- | --- |
| 怪物头顶的世界空间 | 100 | 240 |
| 主相机投影到屏幕 | 560 | 480 |
| UI 相机还原到世界 | 560 | 620 |
| 血条父节点的局部空间 | 40 | 300 |
| 投回屏幕核验 | 560 | 480 |

<details>
<summary>展开完整运行日志</summary>

```text
Monster头顶 World: 100,240
MainCamera Screen: 560,480
UI World: 560,620
HpLayer Local: 40,300
跳过UI反投影: 40,160
投回屏幕: 560,480
镜头右移20: 520,480
```

</details>

模型把两个镜头限制在 XY 平面，不运行真实相机。把求出的血条局部位置沿反方向投回屏幕，必须与怪物头顶一致。

主镜头向右移动 20 后，怪物世界点不变，屏幕 x 减少 40；屏幕坐标和 UI 局部坐标不要求数值相同。

## 观察空间在哪里？

读渲染相机矩阵：世界旋转平移的逆给出 View，投影矩阵再左乘 View。底层坐标映射会按矩形视口计算输出。

不要把这条通用投影链误读为 `getWorldToScreenPoint` 的二维快捷分支实际逐项调用了它。

另一个常见错误是小地图旋转后，标记反向移动。

只减目标和玩家的世界位置只解决平移；应先用地图根的逆变换表达相对方向，按地图比例缩放，在圆或矩形边界内截取，再写入标记父空间。

<a name="practice"></a>

## 练习

1. **概念：** 两台相机看同一世界点，Screen 必须相同吗？
2. **应用：** 怪物换成脚底锚点，头顶偏移还用 40 吗？
3. **排错：** 偏差固定、随镜头变、随父级缩放变、只在部分分辨率出现，先查什么？

<details>
<summary>展开参考答案</summary>

1. 不必。观察方向、投影范围或视口任一变化都能带来差异。
2. 高度仍是 80 时应取 80，再经节点变换。
3. 依次查锚点与安全区、所选相机、最后一次父级逆变换、视口和设计单位。以第一处中间值异常为依据。

</details>

<a name="sources"></a>

## 源码定位

<details>
<summary>按讲解顺序查阅 · 8 处源码</summary>

**CoordinateChainProbe：先投影，再换血条的父空间**

- AR 正变换　[CCNode.js:3224](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L3224)
- 逆变换　[CCNode.js:3195](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L3195)
- Camera 组件　[CCCamera.js:687](../../engine/2.4.15engine/cocos2d/core/camera/CCCamera.js#L687)
- 带可见中心与 zoomRatio 的矩阵　[CCCamera.js:654](../../engine/2.4.15engine/cocos2d/core/camera/CCCamera.js#L654)
- 逆矩阵　[CCCamera.js:639](../../engine/2.4.15engine/cocos2d/core/camera/CCCamera.js#L639)
- View 缩放　[CCView.js:975](../../engine/2.4.15engine/cocos2d/core/platform/CCView.js#L975)

**观察空间在哪里？**

- 渲染相机矩阵　[camera.js:305](../../engine/2.4.15engine/cocos2d/renderer/scene/camera.js#L305)
- 底层坐标映射　[camera.js:464](../../engine/2.4.15engine/cocos2d/renderer/scene/camera.js#L464)

</details>

## 本课小结

血条要追的是屏幕上的同一点，不是复制坐标分量。下一课继续检查相机是否允许目标被画到这个位置。

---

[上一课：38 变换与顶点](../s38_world_vertices/README.md)　·　[下一课：40 相机与可见性](../s40_group_camera/README.md)

[课程首页](../README.md)　·　[全部课次](../课程大纲.md)
