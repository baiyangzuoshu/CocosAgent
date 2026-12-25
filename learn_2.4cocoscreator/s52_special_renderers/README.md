# 第 52 课｜Mask、Graphics、Spine、Particle 的特殊渲染成本

Creator 2.4.15 · WebGL · Stage04<br>
[LevelUp L052 原课](https://notes.yoyoufun.cn/002-cocos/进阶课程/04_Renderer/L052-Mask_Graphics_Spine_Particle的特殊渲染成本.html) · [3.8.7 同课](../../learn_3.8cocoscreator/s52_special_renderers/README.md)

> **关键点**　节点数衡量不了遮罩、路径重建、骨骼求值和粒子覆盖。每次只打开一组，分别记录 CPU、几何和像素成本。

**本课目标：** 将四类组件分别放在 CPU 更新、几何生成、提交状态、片元覆盖四列中分析，做独立开关对照，不用节点数替代性能证据。

[源码精读](#reading) · [实验结果](#lab) · [练习](#practice) · [源码定位](#sources)

## 活动页只有 30 个节点，为什么比 300 个普通 Sprite 更慢？

活动页有圆头像 Mask、一条动态 Graphics 折线、两套 Spine 角色和全屏粒子，另一页只有同材质的静态四边形。

若只比较节点数，既看不到骨骼求值和路径三角化，也不知道有多少透明粒子同时覆盖一个像素。先给这四组各找一个可单独变化的量，再开性能工具。

![Mask 需要模板，Graphics 生成网格，Spine 按附件分段，粒子需要模拟和绘制。](../../docs/cocos-creator-levelup/52.svg)

## 1. Mask：深度和进入次数是两个计数

Mask 轮廓有矩形和椭圆等分支，椭圆分段会改变几何量。`MaskAssembler` 入栈后清位、写区域、启用比较，离开恢复父层或关闭。

启用和恢复可通过空 IA 改状态，不能把四步机械记成四次 GL 绘制。

列表中并排 100 个圆头像套在一个 View 里，即使最大嵌套深度只有 2，也可能在普通内容之间反复切换模板状态。

改变圆形分段影响轮廓数据，改变嵌套关系才改变深度，两者应分两轮测。

## 2. Graphics：`lineTo` 不是最终的三角形

线宽、连接方式、端点和曲线精度都会改变扩展出的网格。100 次路径命令不等于 100 个三角形。读 `stroke` 和 `_expandStroke`。

填充还有简单扇形与复杂三角化之分。保留静态形状能省重复扩展，不代表提交 IA 也停止。

如果折线静止，保存第一次绘制的结果就可能省去重复清空与构网；最终仍需把结果画出来。

## 3. Spine：动画与绘制准备分开看

时间线采样、骨骼变换、插槽和事件是一组工作；蒙皮、裁剪、附件纹理与混合顺序是另一组。

先读 `Skeleton.update` 的动画路径，再看 `SpineAssembler.fillBuffers` 如何选缓存与实时分支。

限定 Web 实时、无裁剪的普通附件，槽位材质受纹理、混合和着色影响；实时遍历遇到不同状态就可能收尾。缓存时间线并不保证减少材质切换。

做两个诊断组：保留最后姿态但停止时间推进；在能独立控制渲染的条件下保持动画求值而排除绘制。先验证两端函数确实分别停下或继续。

把整个节点停用会同时改变两条链，移出屏幕也不保证关闭动画。换装后若附件顺序从普通、普通、普通变成普通、加法、普通，即使贴图没换也可能多两个状态段。

## 4. Particle：同数粒子也可能差 1024 倍覆盖

这里是 `cc.ParticleSystem`。从 `lateUpdate` 跟到 `step`，步长先受帧间隔上限约束。申请缓冲按扣寿命前的数量，最后绘制索引数按幸存粒子更新。

`stopSystem` 停发不等于立刻清空。

比较 100 个 16×16 和 100 个 512×512 的半透明粒子。以每粒四顶点六索引估算，都要处理 400 顶点、600 索引。

若几何完整落在目标内，面积之比却是 `(512/16)² = 1024`。逐粒面积求和已经包含重复覆盖，不要再乘一次平均层数。

实际片元开销还要结合位置、裁剪、透明留白和程序。

<a name="reading"></a>

### 源码精读：同样一个节点，四种组件各自多做了什么？

**1. Mask：每次进入要做哪些准备？**<br>
[mask-assembler.js:169–179](../../engine/2.4.15engine/cocos2d/core/renderer/webgl/assemblers/mask-assembler.js#L169-L179)

```js
fillBuffers (mask, renderer) {
    // Invalid state
    if (mask._type !== Mask.Type.IMAGE_STENCIL || mask.spriteFrame) {
        // HACK: Must push mask after batch, so we can only put this logic in fillVertexBuffer or fillIndexBuffer
        pushMask(mask);

        applyClearMask(mask, renderer);
        applyAreaMask(mask, renderer);

        enableMask(renderer);
    }
```

满足轮廓条件才压栈，随后清当前位、写区域、启用内容测试。把每行一个遮罩改成成组遮罩，减少的是这些重复进入操作，最大嵌套深度仍可能是 2。

**2. Graphics：为什么不能只数 lineTo？**<br>
[index.js:205–215](../../engine/2.4.15engine/cocos2d/core/renderer/webgl/assemblers/graphics/index.js#L205-L215)

```js
_expandStroke (graphics) {
    let w = graphics.lineWidth * 0.5,
        lineCap = graphics.lineCap,
        lineJoin = graphics.lineJoin,
        miterLimit = graphics.miterLimit;

    let impl = graphics._impl;

    let ncap = curveDivs(w, PI, impl._tessTol);

    this._calculateJoins(impl, w, lineJoin, miterLimit);
```

描边展开还要读取线宽、端点、连接与斜接限制，按曲线容差求细分，再处理连接。把静态路径每帧重画，重复的不仅是脚本里那 100 次命令。

**3. Spine：换装怎么改变提交段数？**<br>
[spine-assembler.js:82–92](../../engine/2.4.15engine/extensions/spine/spine-assembler.js#L82-L92)

```js
function _getSlotMaterial (tex, blendMode) {
    let src, dst;
    switch (blendMode) {
        case spine.BlendMode.Additive:
            src = _premultipliedAlpha ? cc.macro.ONE : cc.macro.SRC_ALPHA;
            dst = cc.macro.ONE;
            break;
        case spine.BlendMode.Multiply:
            src = cc.macro.DST_COLOR;
            dst = cc.macro.ONE_MINUS_SRC_ALPHA;
            break;
```

槽位的混合模式会改变源、目标因子，加法还要看预乘设置。即使骨骼数相同，换装后若纹理或混合模式交错，连续状态段就可能由 2 变 6。

**4. Particle：放大粒子会改变哪个计数？**<br>
[particle-simulator.js:347–352](../../engine/2.4.15engine/cocos2d/particle/particle-simulator.js#L347-L352)

```js
buffer.request(particleCount * 4, particleCount * 6);

// Fill up uvs
if (particleCount > this._uvFilled) {
    this.updateUVs();
}
```

这里按粒子数乘 4 和乘 6 申请几何。100 个粒子对应 400 顶点、600 索引。边长放大 32 倍不必增加这两项，却能把未裁剪的候选覆盖放大 1024 倍。

## 工程实验：SpecialRenderProbe 与 GraphicsProbe

在编辑器创建 `MaskGroup`、`GraphicsGroup`、`SpineGroup`、`ParticleGroup`，`ControlPanel` 放在四组之外。

先全关，分别单开，再全开回归。Spine 仅使用项目已有且获准使用的测试资源；没有就标为未测，不造假资源或序列化文件。以下项目片段展示独立选择和折线绘制：

<details>
<summary>展开工程脚本 · TypeScript（12 行）</summary>

```ts
function setOnly(groups: cc.Node[], selected: number) {
    groups.forEach((node, i) => { node.active = i === selected; });
}
function redraw(g: cc.Graphics, seconds: number) {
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
<summary>按讲解顺序查阅 · 17 处源码</summary>

**1. Mask：深度和进入次数是两个计数**

- Mask 轮廓　[CCMask.js:391](../../engine/2.4.15engine/cocos2d/core/components/CCMask.js#L391)
- MaskAssembler　[mask-assembler.js:169](../../engine/2.4.15engine/cocos2d/core/renderer/webgl/assemblers/mask-assembler.js#L169)
- 离开　[mask-assembler.js:67](../../engine/2.4.15engine/cocos2d/core/renderer/webgl/assemblers/mask-assembler.js#L67)

**2. Graphics：`lineTo` 不是最终的三角形**

- stroke　[index.js:189](../../engine/2.4.15engine/cocos2d/core/renderer/webgl/assemblers/graphics/index.js#L189)
- _expandStroke　[index.js:205](../../engine/2.4.15engine/cocos2d/core/renderer/webgl/assemblers/graphics/index.js#L205)
- 填充　[index.js:334](../../engine/2.4.15engine/cocos2d/core/renderer/webgl/assemblers/graphics/index.js#L334)
- 提交 IA　[index.js:143](../../engine/2.4.15engine/cocos2d/core/renderer/webgl/assemblers/graphics/index.js#L143)

**3. Spine：动画与绘制准备分开看**

- Skeleton.update　[Skeleton.js:659](../../engine/2.4.15engine/extensions/spine/Skeleton.js#L659)
- SpineAssembler.fillBuffers　[spine-assembler.js:619](../../engine/2.4.15engine/extensions/spine/spine-assembler.js#L619)
- 槽位材质　[spine-assembler.js:82](../../engine/2.4.15engine/extensions/spine/spine-assembler.js#L82)
- 实时遍历　[spine-assembler.js:366](../../engine/2.4.15engine/extensions/spine/spine-assembler.js#L366)

**4. Particle：同数粒子也可能差 1024 倍覆盖**

- lateUpdate　[CCParticleSystem.js:936](../../engine/2.4.15engine/cocos2d/particle/CCParticleSystem.js#L936)
- step　[particle-simulator.js:302](../../engine/2.4.15engine/cocos2d/particle/particle-simulator.js#L302)
- 帧间隔上限　[CCGame.js:249](../../engine/2.4.15engine/cocos2d/core/CCGame.js#L249)
- 申请缓冲　[particle-simulator.js:347](../../engine/2.4.15engine/cocos2d/particle/particle-simulator.js#L347)
- 绘制索引数　[particle-simulator.js:450](../../engine/2.4.15engine/cocos2d/particle/particle-simulator.js#L450)
- stopSystem　[CCParticleSystem.js:962](../../engine/2.4.15engine/cocos2d/particle/CCParticleSystem.js#L962)

</details>

## 本课小结与验收

保留四轮开关和一次组合回归，每组写出最可能的成本及一条反例。第 53 课把大粒子与透明面板放到同一张覆盖预算里。

---

[上一课：51 动态合图](../s51_dynamic_atlas/README.md)　·　[下一课：53 填充率](../s53_overdraw/README.md)

[课程首页](../README.md)　·　[全部课次](../课程大纲.md)
