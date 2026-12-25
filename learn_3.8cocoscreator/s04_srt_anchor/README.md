# 第 04 课｜Transform 为什么要分 position、rotation、scale

Creator 3.8.7 · Web · Stage01<br>
[LevelUp L004 原课](https://notes.yoyoufun.cn/002-cocos/进阶课程/01_Creator2x_Foundation/L004-Transform为什么要分position_rotation_scale.html) · [2.4.15 同课](../../learn_2.4cocoscreator/s04_angle_anchor/README.md)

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

### 3.8.7：三种分量的类型不同

```ts
panel.setPosition(100, 0, 0);
panel.setScale(2, 2, 1);
panel.angle = 0;
button.setPosition(30, 0, 0);
console.log(button.getWorldPosition());
```

![父级先把局部的 30 放大成 60，再平移 100；绕父原点旋转时，长度仍是 60。](../../docs/cocos-creator-levelup/04.svg)

位置和缩放都是向量，`rotation` 是四元数。二维绕 Z 轴可用 `angle`，它通过 `Quat.fromAngleZ` 构造旋转。

旧项目若用的是顺时针为正的数值接口，比较方向后再迁移，不要给四元数写数字。

沿 Node 的组合路径跟到 `Mat4.fromSRT`，看旋转所得的各基向量乘的是哪个分量，再看平移写到哪一列。不要把 setRTS 的传参顺序当成对点的运算顺序。

UI 的锚点决定矩形相对节点原点怎样摆放，题目求原点而非图像左下角。

<a name="reading"></a>

### 源码精读：从 `angle` 到矩阵的第一列和平移列

**1. 先把角度送进本地旋转**<br>
[node.ts:1839–1848](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L1839-L1848)

```ts
set angle (val: number) {
    Vec3.set(this._euler, 0, 0, val);
    Quat.fromAngleZ(this._lrot, val);
    this._eulerDirty = false;

    this.invalidateChildren(TransformBit.ROTATION);
    if (this._eventMask & TRANSFORM_ON) {
        this.emit(TRANSFORM_CHANGED, TransformBit.ROTATION);
    }
}
```

设置 `panel.angle = 90` 时，`_euler` 记下绕 Z 轴的度数，`_lrot` 存四元数。`invalidateChildren` 登记旋转变化；这几行没有把子节点的本地 x 改成别的值。

**2. 为什么传 90° 却要算半角？**<br>
[quat.ts:584–590](../../engine/3.8.7engine/cocos/core/math/quat.ts#L584-L590)

```ts
public static fromAngleZ<Out extends IQuatLike> (out: Out, z: number): Out {
    z *= halfToRad;
    out.x = out.y = 0;
    out.z = sin(z);
    out.w = cos(z);
    return out;
}
```

`halfToRad` 把度数换成一半角度的弧度。绕 Z 轴时 x、y 都是 0，z 和 w 分别是半角的正弦与余弦。90° 时二者约为 0.7071；它们还不是矩阵里的方向向量。

**3. `fromSRT` 将水平轴乘以 `sx`**<br>
[mat4.ts:975–987](../../engine/3.8.7engine/cocos/core/math/mat4.ts#L975-L987)

```ts
const zz = z * z2;
const wx = w * x2;
const wy = w * y2;
const wz = w * z2;
const sx = s.x;
const sy = s.y;
const sz = s.z;

out.m00 = (1 - (yy + zz)) * sx;
out.m01 = (xy + wz) * sx;
out.m02 = (xz - wy) * sx;
out.m03 = 0;
out.m04 = (xy - wz) * sy;
```

这里 `zz` 是两倍的 z 平方，`wz` 是两倍的 w 与 z 的乘积，`xy`、`yy` 都为零。代入上面的四元数和 `sx = 2`，得到 `(m00, m01) ≈ (0, 2)`。不旋转时则是 `(2, 0)`。

**4. 看平移是否也跟着放大**<br>
[mat4.ts:995–1000](../../engine/3.8.7engine/cocos/core/math/mat4.ts#L995-L1000)

```ts
out.m12 = v.x;
out.m13 = v.y;
out.m14 = v.z;
out.m15 = 1;

return out;
```

`v` 是位置，`m12` 直接接收 `v.x = 100`。在本题的单位祖先下，不旋转时世界 x 为 `2 × 30 + 100`，不是 `2 × (30 + 100)`。

**5. 读出局部点在父变换下的结果**<br>
[vec3.ts:474–482](../../engine/3.8.7engine/cocos/core/math/vec3.ts#L474-L482)

```ts
const x = a.x;
const y = a.y;
const z = a.z;
let rhw = m.m03 * x + m.m07 * y + m.m11 * z + m.m15;
rhw = rhw ? 1 / rhw : 1;
out.x = (m.m00 * x + m.m04 * y + m.m08 * z + m.m12) * rhw;
out.y = (m.m01 * x + m.m05 * y + m.m09 * z + m.m13) * rhw;
out.z = (m.m02 * x + m.m06 * y + m.m10 * z + m.m14) * rhw;
return out;
```

把 `(30, 0, 0)` 作为 Panel 内的点，普通仿射变换的 `rhw = 1`。逆时针 90° 后，x 只剩平移的 100，y 是 `2 × 30 = 60`。锚点决定矩形顶点相对原点的位置，不会再给这两个数加一个补偿量。

## 工程案例与三个误区

1. `ActivityPanel` 带有标题、列表、骨骼动画和特效。如果只想强调一个按钮，就对比“整页缩放”和“只缩放按钮”的变换范围。

   两组视觉不同，不能只看哪组帧率高就替换需求。

2. 转动 `WheelRoot`，偏离中心的子节点会绕它移动。若图标必须始终朝上，还得考虑图标自己的旋转；只保留本地角度并不能固定世界方向。

3. 把缩放设为 0 不能替代停用。脚本仍可能更新，一根轴压扁后也无法唯一反解坐标。只想淡出用 `UIOpacity`，整个分支暂时不用才考虑 `active`。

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
<summary>按讲解顺序查阅 · 9 处源码</summary>

**写分量，读矩阵**

- 位置　[node.ts:1679](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L1679)
- 缩放　[node.ts:1869](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L1869)
- rotation　[node.ts:1805](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L1805)
- angle　[node.ts:1839](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L1839)
- Quat.fromAngleZ　[quat.ts:584](../../engine/3.8.7engine/cocos/core/math/quat.ts#L584)
- Node 的组合路径　[node.ts:2347](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L2347)
- Mat4.fromSRT　[mat4.ts:964](../../engine/3.8.7engine/cocos/core/math/mat4.ts#L964)
- setRTS 的传参顺序　[node.ts:2875](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L2875)
- 锚点　[ui-transform.ts:151](../../engine/3.8.7engine/cocos/2d/framework/ui-transform.ts#L151)

</details>

## 本课小结

分量便于编辑，矩阵便于组合。下节课把这张纸放回场景树，看看为什么位置、层级和激活状态要由 Node 统一持有。

---

[上一课：03 世界矩阵](../s03_world_chain/README.md)　·　[下一课：05 Node 的职责](../s05_reparent/README.md)

[课程首页](../README.md)　·　[全部课次](../课程大纲.md)
