# 第 52 课｜Mask、Graphics、Spine、Particle 的特殊渲染成本

Creator 3.8.7 · Web · Stage04<br>
[LevelUp L052 原课](https://notes.yoyoufun.cn/002-cocos/进阶课程/04_Renderer/L052-Mask_Graphics_Spine_Particle的特殊渲染成本.html) · [2.4.15 同课](../../learn_2.4cocoscreator/s52_special_renderers/README.md)

> **关键点**　节点数衡量不了遮罩、路径重建、骨骼求值和粒子覆盖。每次只打开一组，分别记录 CPU、几何和像素成本。

**本课目标：** 将四类组件分别放在 CPU 更新、几何生成、提交状态、片元覆盖四列中分析，做独立开关对照，不用节点数替代性能证据。

[源码精读](#reading) · [实验结果](#lab) · [练习](#practice) · [源码定位](#sources)

## 活动页只有 30 个节点，为什么比 300 个普通 Sprite 更慢？

活动页有圆头像 Mask、一条动态 Graphics 折线、两套 Spine 角色和全屏粒子，另一页只有同材质的静态四边形。

若只比较节点数，既看不到骨骼求值和路径三角化，也不知道有多少透明粒子同时覆盖一个像素。先给这四组各找一个可单独变化的量，再开性能工具。

![Mask 需要模板，Graphics 生成网格，Spine 按附件分段，粒子需要模拟和绘制。](../../docs/cocos-creator-levelup/52.svg)

## 1. Mask：深度和进入次数是两个计数

Mask 选择承载组件，图片模板用 Sprite，其余形状可用 Graphics 构轮廓。沿 Batcher2D 插入遮罩批次追到子树结束时恢复。

先收尾、清理模板位、写区域、测试内容，再回到父层；不能只数最深同时使用了几位。

列表中并排 100 个圆头像套在一个 View 里，即使最大嵌套深度只有 2，也可能在普通内容之间反复切换模板状态。

改变圆形分段影响轮廓数据，改变嵌套关系才改变深度，两者应分两轮测。

## 2. Graphics：`lineTo` 不是最终的三角形

线宽、连接方式、端点和曲线精度都会改变扩展出的网格。100 次路径命令不等于 100 个三角形。看 `Graphics.stroke`、Web 描边扩展。

填充另有简单扇形与复杂路径三角化。`Graphics._render` 按需上传后走 `commitModel`，不要套用普通 Sprite 的提交规则。

如果折线静止，保存第一次绘制的结果就可能省去重复清空与构网；最终仍需把结果画出来。

## 3. Spine：动画与绘制准备分开看

时间线采样、骨骼变换、插槽和事件是一组工作；蒙皮、裁剪、附件纹理与混合顺序是另一组。分开跟 `updateAnimation`、准备网格和遍历绘制列表。

`commitMiddleware` 还检查是否允许合并、MeshBuffer、纹理、材质哈希、索引连续性和层。

这里比的是材质哈希，不能用第 49 课普通 Sprite 的对象引用判断取代。

做两个诊断组：保留最后姿态但停止时间推进；在能独立控制渲染的条件下保持动画求值而排除绘制。先验证两端函数确实分别停下或继续。

把整个节点停用会同时改变两条链，移出屏幕也不保证关闭动画。换装后若附件顺序从普通、普通、普通变成普通、加法、普通，即使贴图没换也可能多两个状态段。

## 4. Particle：同数粒子也可能差 1024 倍覆盖

本课对照的是 `ParticleSystem2D`，不是同名于旧版的三维 `ParticleSystem`。

从 `lateUpdate` 到 `Simulator.step`，步长先被限制，再发射和申请几何；死亡交换移除会缩小数据范围。

停止发射后仍有旧粒子，实际提交还得查可绘制条件。

比较 100 个 16×16 和 100 个 512×512 的半透明粒子。以每粒四顶点六索引估算，都要处理 400 顶点、600 索引。

若几何完整落在目标内，面积之比却是 `(512/16)² = 1024`。逐粒面积求和已经包含重复覆盖，不要再乘一次平均层数。

实际片元开销还要结合位置、裁剪、透明留白和程序。

<a name="reading"></a>

### 源码精读：同样一个节点，四种组件各自多做了什么？

**1. Mask：每次进入要做哪些准备？**<br>
[batcher-2d.ts:1034–1041](../../engine/3.8.7engine/cocos/2d/renderer/batcher-2d.ts#L1034-L1041)

```ts
private _insertMaskBatch (comp: UIRenderer | UIMeshRenderer): void {
    this.autoMergeBatches(this._currComponent!);
    this.resetRenderStates();
    this._createClearModel();
    this._maskClearModel!.node = this._maskClearModel!.transform = comp.node;
    const stencilManager = StencilManager.sharedManager!;
    stencilManager.pushMask(1);//not need object，only use length
    const stage =  stencilManager.clear(comp); //invert
```

进入遮罩先结算已有批次、重置状态、准备清理模型，再压栈并选择清理阶段。101 次进入改成 13 次，哪怕最大深度都为 2，重复准备的次数也不同。

**2. Graphics：为什么不能只数 lineTo？**<br>
[graphics-assembler.ts:161–177](../../engine/3.8.7engine/cocos/2d/assembler/graphics/webgl/graphics-assembler.ts#L161-L177)

```ts
const nCap = curveDivs(w, PI, _impl.tessTol);

this._calculateJoins(_impl, w, lineJoin, miterLimit);

const paths = _impl.paths;

// Calculate max vertex usage.
let vertexCount = 0;
for (let i = _impl.pathOffset, l = _impl.pathLength; i < l; i++) {
    const path = paths[i];
    const pointsLength = path.points.length;

    if (lineJoin === LineJoin.ROUND) {
        vertexCount += (pointsLength + path.bevel * (nCap + 2) + 1) * 2;
    } else {
        vertexCount += (pointsLength + path.bevel * 5 + 1) * 2;
    } // plus one for loop
```

连接计算后才遍历路径估算顶点。圆角分支还依赖细分数与转角数量。实验的 100 和 6000 是路径命令数，不是 GPU 最后收到的顶点数。

**3. Spine：换装怎么改变提交段数？**<br>
[batcher-2d.ts:556–565](../../engine/3.8.7engine/cocos/2d/renderer/batcher-2d.ts#L556-L565)

```ts
const texture = tex.getGFXTexture();
if (enableBatch && this._middlewareEnableBatch && this._middlewareBuffer === meshBuffer
    && this._currTexture === texture
    && this._currMaterial.hash === mat.hash
    && this._middlewareIndexStart + this._middlewareIndexCount === indexOffset
    && this._currLayer === comp.node.layer) {
    this._middlewareIndexCount += indexCount;
} else {
    this.autoMergeBatches(this._currComponent!);
    this.resetRenderStates();
```

中间件要两边允许合批，缓冲、纹理、材质哈希、层一致，索引范围还必须连续。换装后逐个对照绘制列表的相邻条目，不能照搬普通 Sprite 的材质引用比较。

**4. Particle：放大粒子会改变哪个计数？**<br>
[particle-simulator-2d.ts:371–375](../../engine/3.8.7engine/cocos/particle-2d/particle-simulator-2d.ts#L371-L375)

```ts
const renderData = this.renderData;
if (!renderData) return;
const particleCount = particles.length;
renderData.reset();
this.requestData(particleCount * 4, particleCount * 6);
```

这里按粒子数乘 4 和乘 6 申请几何。100 个粒子对应 400 顶点、600 索引。边长放大 32 倍不必增加这两项，却能把未裁剪的候选覆盖放大 1024 倍。

## 工程实验：SpecialRenderProbe 与 GraphicsProbe

在编辑器创建 `MaskGroup`、`GraphicsGroup`、`SpineGroup`、`ParticleGroup`，`ControlPanel` 放在四组之外。

先全关，分别单开，再全开回归。Spine 仅使用项目已有且获准使用的测试资源；没有就标为未测，不造假资源或序列化文件。以下项目片段展示独立选择和折线绘制：

<details>
<summary>展开工程脚本 · TypeScript（13 行）</summary>

```ts
import { Graphics, Node } from 'cc';
function setOnly(groups: Node[], selected: number) {
    groups.forEach((node, i) => { node.active = i === selected; });
}
function redraw(g: Graphics, seconds: number) {
    g.clear();
    g.moveTo(-300, 0);
    for (let n = 0; n !== 100; ++n) {
        const phase = 0.2 * n + 3 * seconds;
        g.lineTo(6 * n - 300, 80 * Math.sin(phase));
    }
    g.stroke();
}
```

</details>

先只调一次 `redraw`，再在 `update(dt)` 累加时间逐帧调用。另做一轮固定 `seconds` 却仍每帧调用以隔离重建代价。

保持窗口、相机、路径样式和播放区间一致，逐组填 CPU Frame、DrawCall、画面面积和下列指标。

- **Mask**　CPU 与几何：形状更新、分段数。提交与片元：入栈次数、最大深度、裁剪范围。
- **Graphics**　CPU 与几何：每秒重建次数与实际索引量。提交与片元：几何提交、描边或填充覆盖。
- **Spine**　CPU 与几何：求值次数、网格顶点、裁剪。提交与片元：记录每段的纹理、混合和重叠区域。
- **Particle**　CPU 与几何：活跃粒子、有效时间步与顶点数。提交与片元：透明混合、单粒尺寸与总覆盖。

<a name="lab"></a>

在本课目录运行[独立实验](src/main.ts)。列表按外层一个 Mask 加每项一个头像 Mask 计算；折线对照 60 帧；两套骨架按各自三个可合并附件计算，不跨角色合批。

```powershell
deno run src/main.ts
```

**模型结果**　四个开关，各自只比较同一行

| 观察项 | 基线 | 对照 |
| --- | --- | --- |
| Mask 进入次数 | 101 | 13 |
| 折线命令数 | 100 | 6,000 |
| 骨骼状态段 | 2 | 6 |
| 粒子覆盖点次 | 25,600 | 26,214,400 |

<details>
<summary>展开完整运行日志</summary>

```text
MaskGroup 进入/深度：101/2 → 13/2
GraphicsGroup 静态/逐帧 lineTo：100/6000
SpineGroup 两套角色换装前后状态段：2 → 6
ParticleGroup 400 顶点 600 索引，覆盖 25600 → 26214400，倍率 1024
```

</details>

这些是条件明确的计数，不是实测 CPU/GPU 时间。模型没有真正三角化、蒙皮、写模板或发射粒子。Web 快照的条件也不能充当原生中间件的测试结果。

## 两个项目排错题

**100 个 Item 只有 12 个可见，为什么还要管理那么多 Mask？** `ScrollView/View/Content` 下保留全部节点并不会自动变成虚拟列表。

先记录实际遍历，再试只保留可见项与少量预备项。第一行的 13 是不设预备项的理想模型。预裁圆图能省模板，但会改变透明角、纹理内存和边缘质量。

**Spine 换装后 DrawCall 激增怎么办？** 按绘制顺序列出插槽、附件、图集页、混合与裁剪，找第一处差异。

若状态段没变而 CPU 增高，检查网格复杂度、活跃实例、事件回调和更新频率，不要盲目合图。

<a name="practice"></a>

## 练习

1. **概念：** 同样一个节点，为什么工作量不同？
2. **应用：** 静态折线改成画一次，提交次数不变，是不是无效？
3. **排错：** 粒子 DrawCall 不高却掉帧，先动什么？

<details>
<summary>展开参考答案</summary>

1. 固定四边形、反复三角化的路径和多附件动画都可能只占一个节点。
2. 检查路径扩展和 CPU 时间，减少的可能是构网而非绘制。
3. 锁定数量只减边长，再单独减少活跃数。前者主要检验面积与混合压力，后者还会改变模拟和几何。

</details>

<a name="sources"></a>

## 源码定位

<details>
<summary>按讲解顺序查阅 · 16 处源码</summary>

**1. Mask：深度和进入次数是两个计数**

- Mask 选择承载组件　[mask.ts:374](../../engine/3.8.7engine/cocos/2d/components/mask.ts#L374)
- Graphics 构轮廓　[mask.ts:410](../../engine/3.8.7engine/cocos/2d/components/mask.ts#L410)
- Batcher2D 插入遮罩批次　[batcher-2d.ts:1034](../../engine/3.8.7engine/cocos/2d/renderer/batcher-2d.ts#L1034)
- 子树结束时恢复　[batcher-2d.ts:966](../../engine/3.8.7engine/cocos/2d/renderer/batcher-2d.ts#L966)

**2. Graphics：`lineTo` 不是最终的三角形**

- Graphics.stroke　[graphics.ts:587](../../engine/3.8.7engine/cocos/2d/components/graphics.ts#L587)
- Web 描边扩展　[graphics-assembler.ts:149](../../engine/3.8.7engine/cocos/2d/assembler/graphics/webgl/graphics-assembler.ts#L149)
- 填充　[graphics-assembler.ts:336](../../engine/3.8.7engine/cocos/2d/assembler/graphics/webgl/graphics-assembler.ts#L336)
- Graphics._render　[graphics.ts:690](../../engine/3.8.7engine/cocos/2d/components/graphics.ts#L690)

**3. Spine：动画与绘制准备分开看**

- updateAnimation　[skeleton.ts:1077](../../engine/3.8.7engine/cocos/spine/skeleton.ts#L1077)
- 准备网格　[skeleton.ts:1163](../../engine/3.8.7engine/cocos/spine/skeleton.ts#L1163)
- 遍历绘制列表　[skeleton.ts:1186](../../engine/3.8.7engine/cocos/spine/skeleton.ts#L1186)
- commitMiddleware　[batcher-2d.ts:546](../../engine/3.8.7engine/cocos/2d/renderer/batcher-2d.ts#L546)

**4. Particle：同数粒子也可能差 1024 倍覆盖**

- lateUpdate　[particle-system-2d.ts:868](../../engine/3.8.7engine/cocos/particle-2d/particle-system-2d.ts#L868)
- Simulator.step　[particle-simulator-2d.ts:332](../../engine/3.8.7engine/cocos/particle-2d/particle-simulator-2d.ts#L332)
- 死亡交换移除　[particle-simulator-2d.ts:460](../../engine/3.8.7engine/cocos/particle-2d/particle-simulator-2d.ts#L460)
- 可绘制条件　[particle-system-2d.ts:1227](../../engine/3.8.7engine/cocos/particle-2d/particle-system-2d.ts#L1227)

</details>

## 本课小结与验收

保留四轮开关和一次组合回归，每组写出最可能的成本及一条反例。第 53 课把大粒子与透明面板放到同一张覆盖预算里。

---

[上一课：51 动态合图](../s51_dynamic_atlas/README.md)　·　[下一课：53 填充率](../s53_overdraw/README.md)

[课程首页](../README.md)　·　[全部课次](../课程大纲.md)
