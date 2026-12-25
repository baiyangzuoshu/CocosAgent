# 第 04 课｜Transform 为什么要分 position、rotation、scale

Creator 2.4.15 · Web · Stage01<br>
[LevelUp L004 原课](https://notes.yoyoufun.cn/002-cocos/进阶课程/01_Creator2x_Foundation/L004-Transform为什么要分position_rotation_scale.html) · [3.8.7 同课](../../learn_3.8cocoscreator/s04_srt_anchor/README.md)

> **关键点**　父级的缩放会改变孩子离父原点的距离，不会把父级自己的平移量也放大。

**本课目标：** 沿用 `Root / Panel / Button`。Root 在 0，Panel 在 100，Button 在 30。

Panel 放大两倍以后，Button 的世界 x 是 130、160 还是 260？为什么只记一对世界坐标解决不了这道题？

[源码精读](#reading) · [实验结果](#lab) · [练习](#practice) · [源码定位](#sources)

## Transform 描述了哪三件事

上节课只允许平移，父级的一格等于世界里的一格。现在把 Panel 当作一张透明纸，纸上标出自己的原点，并画一根长 30 的箭头指向 Button。

- **position** 放置纸的原点。把原点平移到 `(100,50)`，纸上的标记一起过去，纸内记录的距离不变。

- **scale** 改变纸上刻度的长度。一幅 100×100 的图在不受其他变换影响时，缩放 2 会占 200×200 的世界范围。

  离纸原点 30 的标记也会离它 60，而不只是图片变大。

- **rotation** 改变纸上坐标轴的方向。围绕纸原点转四分之一圈，原来沿 x 的距离会落到 y 轴；顺时针与逆时针要分清。

给 UI 排位置、做放大动画、让转盘旋转是三种独立操作。让脚本改其中一个分量很方便；让引擎把这些分量组合成一个矩阵，同样的规则就可以重复用在子节点和顶点上。

分量分开保存并不意味着对最终结果的影响能分开计算。

## 写分量，读矩阵

假设没有斜切，XY 平面使用列向量，`p父 = T × R × S × p局部`。先按本地轴缩放，再旋转，最后加上平移。以正向逆时针角 θ 为例：

```text
u = sx × x,  v = sy × y
x父 = tx + u × cosθ − v × sinθ
y父 = ty + u × sinθ + v × cosθ
```

父级在上一级中的平移量 `tx` 在最后加入，不受它自己的 `sx` 缩放。更上层如果还有变换，才继续应用上层的矩阵。

### 2.4.15：从旧 rotation 跟到二维矩阵

```js
panel.setPosition(100, 0);
panel.scale = 2;
panel.angle = 0;
button.setPosition(30, 0);
cc.log(button.convertToWorldSpaceAR(cc.v2(0, 0)));
```

![父级先把局部的 30 放大成 60，再平移 100；绕父原点旋转时，长度仍是 60。](../../docs/cocos-creator-levelup/04.svg)

`scale` 写单一数字会委托 `setScale`。若要各轴不同，分开指定 `scaleX` 和 `scaleY`。

旧 `rotation` 已弃用，`rotation = 90` 实际相当于 `angle = -90`，新 `angle` 正值是逆时针。

在 `updateLocalMatrix2D` 能看到局部角度带负号。

不要再额外反一次，接着看缩放后的矩阵列和 `Vec2.transformMat4` 如何相乘，最终效果符合上面的式子。

题目取的是节点锚点，使用 AR 转换的局部零点；锚点改变会影响矩形相对原点的偏移，不是给世界位置多加一个固定常量。

<a name="reading"></a>

### 源码精读：把缩放、旋转和平移代回同一个点

**1. 写 `angle` 时保留角度和旋转表示**<br>
[CCNode.js:1076–1084](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L1076-L1084)

```js
set (value) {
    Vec3.set(this._eulerAngles, 0, 0, value);
    Trs.fromAngleZ(this._trs, value);
    this.setLocalDirty(LocalDirtyFlag.ALL_ROTATION);

    if (this._eventMask & ROTATION_ON) {
        this.emit(EventType.ROTATION_CHANGED);
    }
}
```

`_eulerAngles.z` 留下角度，`Trs.fromAngleZ` 更新旋转数据，`ALL_ROTATION` 让后续步骤重建矩阵。用旧 `rotation = 90` 测试时，进入这里的 `value` 是 −90；用 `angle = 90` 时则是正 90。

**2. 检查旋转符号和缩放落在哪一列**<br>
[CCNode.js:719–738](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L719-L738)

```js
if (dirtyFlag & (LocalDirtyFlag.RS | LocalDirtyFlag.SKEW)) {
    let rotation = -this._eulerAngles.z;
    let hasSkew = this._skewX || this._skewY;
    let sx = trs[7], sy = trs[8];

    if (rotation || hasSkew) {
        let a = 1, b = 0, c = 0, d = 1;
        // rotation
        if (rotation) {
            let rotationRadians = rotation * ONE_DEGREE;
            c = Math.sin(rotationRadians);
            d = Math.cos(rotationRadians);
            a = d;
            b = -c;
        }
        // scale
        tm[0] = a *= sx;
        tm[1] = b *= sx;
        tm[4] = c *= sy;
        tm[5] = d *= sy;
```

在无斜切的旋转分支里，代码先取负角，又令 `b = -c`。`angle = 90` 时，`c ≈ -1`，`b ≈ 1`。水平轴的两个分量都乘 `sx`，所以放大两倍后的第一列约为 `(0, 2)`。

**3. 平移单独写入**<br>
[CCNode.js:762–768](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L762-L768)

```js
// position
tm[12] = trs[0];
tm[13] = trs[1];

this._localMatDirty &= ~LocalDirtyFlag.TRSS;
// Register dirty status of world matrix so that it can be recalculated
this._worldMatDirty = true;
```

位置直接来自 `trs[0]`、`trs[1]`，没有乘 `sx` 或 `sy`。Panel 自己放大两倍，原点仍在 `(100, 0)`；缩放的是从这个原点量起的距离。

**4. 将 Button 的局部位置作为 Panel 中的点**<br>
[vec2.ts:650–655](../../engine/2.4.15engine/cocos2d/core/value-types/vec2.ts#L650-L655)

```ts
_x = a.x;
_y = a.y;
let m = mat.m;
out.x = m[0] * _x + m[4] * _y + m[12];
out.y = m[1] * _x + m[5] * _y + m[13];
return out;
```

把 `(30, 0)` 代入 Panel 的矩阵：不转时 `out.x = 2 × 30 + 100 = 160`；逆时针 90° 时第一列约为 `(0, 2)`，结果约为 `(100, 60)`。这与用 Button 自己的世界矩阵变换局部零点是同一个落点。

## 工程案例与三个误区

1. `ActivityPanel` 带有标题、列表、骨骼动画和特效。如果只想强调一个按钮，就对比“整页缩放”和“只缩放按钮”的变换范围。

   两组视觉不同，不能只看哪组帧率高就替换需求。

2. 转动 `WheelRoot`，偏离中心的子节点会绕它移动。若图标必须始终朝上，还得考虑图标自己的旋转；只保留本地角度并不能固定世界方向。

3. 把缩放设为 0 不能替代停用。脚本仍可能更新，一根轴压扁后也无法唯一反解坐标。只想淡出用 `node.opacity`，整个分支暂时不用才考虑 `active`。

## 实验与练习：先写出按钮的局部值

<a name="lab"></a>

在本课目录运行[独立实验](src/main.ts)：

```powershell
deno run src/main.ts
```

**模型结果**　Button 的本地 x 始终为 30

| 父级操作 | 世界 x | 世界 y |
| --- | --- | --- |
| 原尺度 | 130 | 0 |
| 放大两倍 | 160 | 0 |
| 再顺时针转 90° | 100 | −60 |
| 改为逆时针 90° | 100 | 60 |

<details>
<summary>展开完整运行日志</summary>

```text
原尺度: 130,0
放大两倍: 160,0
顺时针 90 度: 100,-60
逆时针 90 度: 100,60
子节点本地 x: 30
```

</details>

后两轮都保留两倍缩放，只有方向不同。模型取整消去三角函数的浮点尾差。

**Web 复验：** 用上面的节点片段，依次设缩放 1、2，再把角度改为 -90 和 90。

上方祖先不为恒等变换时先移入无额外变换的测试父级；检查是否有 Widget 或动画随后改值。输出是数学模型结果，不是屏幕像素。

<a name="practice"></a>

## 练习与面试

1. Panel 放大两倍时，为什么不能选 130 或 260？如果只放大 Button 呢？
2. **面试追问：** 怎样证明先缩放和先旋转真的不同？

<details>
<summary>展开参考答案</summary>

1. 130 漏掉父级缩放，260 把父原点到世界原点的距离也放大了。正确答案是 `100 + 2×30 = 160`。顺时针时那段长度 60 指向下方，x 回到 100。

   若只有 Button 自己放大，父级保持单位刻度，原点仍在 130，变化的是它自己的图形和后代。

2. 把局部点改为 `(30,0)`，只沿 x 放大两倍，再转正 90°，结果的 y 为 60；先转再沿父 x 放大，y 只有 30。均匀缩放时这两种顺序恰好难以区分。

</details>

<a name="sources"></a>

## 源码定位

<details>
<summary>按讲解顺序查阅 · 11 处源码</summary>

**写分量，读矩阵**

- scale　[CCNode.js:1220](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L1220)
- setScale　[CCNode.js:2658](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L2658)
- scaleX　[CCNode.js:1238](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L1238)
- scaleY　[CCNode.js:1263](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L1263)
- rotation　[CCNode.js:1049](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L1049)
- angle　[CCNode.js:1072](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L1072)
- updateLocalMatrix2D　[CCNode.js:710](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L710)
- 缩放后的矩阵列　[CCNode.js:735](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L735)
- Vec2.transformMat4　[vec2.ts:649](../../engine/2.4.15engine/cocos2d/core/value-types/vec2.ts#L649)
- AR 转换　[CCNode.js:3224](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L3224)
- 锚点　[CCNode.js:2866](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L2866)

</details>

## 本课小结

分量便于编辑，矩阵便于组合。下节课把这张纸放回场景树，看看为什么位置、层级和激活状态要由 Node 统一持有。

---

[上一课：03 世界矩阵](../s03_world_matrix/README.md)　·　[下一课：05 Node 的职责](../s05_flight_parent/README.md)

[课程首页](../README.md)　·　[全部课次](../课程大纲.md)
