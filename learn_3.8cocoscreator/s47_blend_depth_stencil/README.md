# 第 47 课｜Blend、Depth、Stencil 与 Render State

Creator 3.8.7 · Web / WebGL2 · Stage04<br>
[LevelUp L047 原课](https://notes.yoyoufun.cn/002-cocos/进阶课程/04_Renderer/L047-Blend_Depth_Stencil与RenderState.html) · [2.4.15 同课](../../learn_2.4cocoscreator/s47_pixel_tests/README.md)

> **关键点**　混合决定颜色如何叠加，深度与模板决定哪些片元能通过。两张半透明图交换顺序，结果就可能不同。

**本课目标：** 用同一个像素解释 Blend、Depth Test、Depth Write 与 Stencil；从三个可重复的界面问题找出渲染状态与分批的关系。

[源码精读](#reading) · [实验结果](#lab) · [练习](#practice) · [源码定位](#sources)

## 弹窗的兄弟顺序没错，三层半透明黑幕为什么越叠越暗？

背景、暗幕、面板、按钮、文字和图标依次出现。检查了层级，没有谁丢失，绘制次数也不多。先别换节点顺序：如果三层都是黑色，交换它们能够恢复背景亮度吗？

### Blend：目标颜色每画一层都变了

把片元 RGB 记作 S、目标已有颜色记作 D。加法方程按源、目标两个因子组合输入。非预乘颜色的普通透明混合可写成 `S × a + D × (1 - a)`。

白底亮度为 1，黑色 S 为 0，每层 a 为 0.5。第一层后为 0.5，下一层读取的是 0.5 而不是白底，因此只剩 0.25，第三层是 **0.125**。

三层间若无其他内容，等效单层黑幕 Alpha 为 0.875；若中间夹了文字，不能这样合并。

换成红绿两色就要管顺序了。黑底上先红后绿，得到 `(0.25,0.5,0)`，反过来则为 `(0.5,0.25,0)`。先画远处再混近处，才能让后方颜色按正确透过率留下。

以上只算 RGB，不含颜色空间变换和量化。

从 builtin-sprite.effect 的 Pass 读 `src_alpha` 与 `one_minus_src_alpha`。

本版片元程序采样并乘顶点色后才进入 Alpha Test 宏；WebGL2 后端对 RGB 与 Alpha 分别设混合因子。

如果纹理 RGB 已预乘 Alpha，而输入混合时又乘一次，边缘会被压暗；反向配错也可能发白。排查时连同目标是否保留 Alpha、底色和图集留边一起记录。

### Depth：比较和写回并非一个开关

假定深度初值 1，比较为 LESS，近红 z=0.2，远绿 z=0.8。红先通过并写入 0.2，绿就进不了混合；红只测试不写，绿仍能与 1 比较。

透明本身不等于丢弃片元，透明洞也可能写深度。多相机时还要看两次绘制是否共用深度附件、有无清除。

本版内建 Sprite Pass 关闭深度测试和写入。要制造下述现象，得使用明确启用深度比较的测试材质。

核对 WebGL2 深度状态和 depthMask，不要用 2D 默认值推断 3D 场景。

### Stencil：每个采样点另有一个整数条件

把普通外层 Mask 用低位 `01`、内层用 `10` 表示。先写区域，再画受限子树，退出时收窄比较范围。嵌套内容要求两位都是 1；仅在外层的点可以在内层退出后重新通过。

![先通过外层模板，再通过内层模板，只有交集通过双层测试。退出内层后只检查外层。](../../docs/cocos-creator-levelup/47.svg)

这个条件不等于把几何裁成圆，也不承诺每个被拒绝的片元都免执行。

3.8.7 从 Batcher2D 插入 Mask 批次追到 StencilManager 写入掩码。

按阶段设置状态时清理和进入阶段的 `NEVER` 有意让比较失败，用 ZERO 或 REPLACE 修改当前位；反向遮罩调换操作。内容阶段才用 EQUAL。

退出内层仍要保留外层，最后一层退出才回到禁用。

### Render State：为什么同一张纹理也会被拆开？

普通混合与加法发光分别要求 `SRC_ALPHA / ONE_MINUS_SRC_ALPHA` 和 `ONE / ONE`。

普通固定状态的一次绘制不能给另一半三角形临时换因子。还要检查剔除、颜色写掩码、深度比较与模板操作。

在 `commitComp` 观察材质引用、哈希和模板阶段，再核对 `DrawBatch2D.fillPasses` 及实际绑定的管线状态。

普通 UI 不在这行直接比较每个 Blend 字段，不能拿文件名或旧版材质哈希替代这里的判断。

<a name="reading"></a>

### 源码精读：透明混合与嵌套 Mask 在哪里分道？

**1. 先查内置 Sprite 的 Pass 默认值**<br>
[builtin-sprite.effect:7–15](../../engine/3.8.7engine/editor/assets/effects/for2d/builtin-sprite.effect#L7-L15)

```glsl
depthStencilState:
  depthTest: false
  depthWrite: false
blendState:
  targets:
  - blend: true
    blendSrc: src_alpha
    blendDst: one_minus_src_alpha
    blendDstAlpha: one_minus_src_alpha
```

这里关闭深度测试和深度写入，开启混合，颜色因子是源 Alpha 与一减源 Alpha。半透明黑色每画一次就留下原亮度的一半，白底连续三次剩 0.125。

**2. 确认设备端收到的是四个因子**<br>
[webgl2-commands.ts:2228–2239](../../engine/3.8.7engine/cocos/gfx/webgl2/webgl2-commands.ts#L2228-L2239)

```ts
    gl.blendFuncSeparate(
        WebGLBlendFactors[target0.blendSrc],
        WebGLBlendFactors[target0.blendDst],
        WebGLBlendFactors[target0.blendSrcAlpha],
        WebGLBlendFactors[target0.blendDstAlpha],
    );

    target0Cache.blendSrc = target0.blendSrc;
    target0Cache.blendDst = target0.blendDst;
    target0Cache.blendSrcAlpha = target0.blendSrcAlpha;
    target0Cache.blendDstAlpha = target0.blendDstAlpha;
}
```

`blendFuncSeparate` 分别接收颜色和 Alpha 的源、目标因子。第二张图读到第一张留下的目标色，所以红绿互换顺序会改变结果。后四行缓存的是状态，不是混合后的像素。

**3. 从栈深度算出写位和参考值**<br>
[stencil-manager.ts:182–201](../../engine/3.8.7engine/cocos/2d/renderer/stencil-manager.ts#L182-L201)

```ts
public getWriteMask (): number {
    return 1 << (this._maskStack.length - 1);
}

/**
 * @en Get write mask count when exit.
 * @zh 获取退出时模板缓冲的位数。
 * @deprecated since v3.7.0, this is an engine private interface that will be removed in the future.
 */
public getExitWriteMask (): number {
    return 1 << this._maskStack.length;
}

private getStencilRef (): number {
    let result = 0;
    for (let i = 0; i < this._maskStack.length; ++i) {
        result += (0x00000001 << i);
    }
    return result;
}
```

两级遮罩时，当前层写位是 2，累计参考值为 3。不要拿用于把轮廓写进模板的单独一位，代替内容阶段所需的全部位。

**4. 区分清位、写轮廓和画内容**<br>
[stencil-manager.ts:308–325](../../engine/3.8.7engine/cocos/2d/renderer/stencil-manager.ts#L308-L325)

```ts
pattern.stencilTest = true;
if (stage === Stage.ENABLED) {
    pattern.func = ComparisonFunc.EQUAL;
    pattern.failOp = StencilOp.KEEP;
    pattern.stencilMask = pattern.ref = this.getStencilRef();
    pattern.writeMask = this.getWriteMask();
} else if (stage === Stage.CLEAR) {
    pattern.func = ComparisonFunc.NEVER;
    pattern.failOp = StencilOp.ZERO;
    pattern.writeMask = pattern.stencilMask = pattern.ref = this.getWriteMask();
} else if (stage === Stage.CLEAR_INVERTED) {
    pattern.func = ComparisonFunc.NEVER;
    pattern.failOp = StencilOp.REPLACE;
    pattern.writeMask = pattern.stencilMask = pattern.ref = this.getWriteMask();
} else if (stage === Stage.ENTER_LEVEL) {
    pattern.func = ComparisonFunc.NEVER;
    pattern.failOp = StencilOp.REPLACE;
    pattern.writeMask = pattern.stencilMask = pattern.ref = this.getWriteMask();
```

普通 CLEAR 用失败操作清当前位，ENTER_LEVEL 用失败操作替换当前位，ENABLED 才按累计参考值做相等比较。模板值依次为 1、3、2、0 时，内层内容只通过第二个位置。

**5. 离开内层不一定关闭模板测试**<br>
[stencil-manager.ts:164–175](../../engine/3.8.7engine/cocos/2d/renderer/stencil-manager.ts#L164-L175)

```ts
public exitMask (): void {
    if (this._maskStack.length === 0) {
        // cc.errorID(9001);
        return;
    }
    this._maskStack.pop();
    if (this._maskStack.length === 0) {
        this.stage = Stage.DISABLED;
    } else {
        this.stage = Stage.ENABLED;
    }
}
```

弹出一层后若栈仍非空，阶段回到 ENABLED。只剩外层时比较最低位，1 与 3 都满足，模型结果由 `0100` 变为 `1100`。

## 工程实验：RenderStateProbe 的三组开关

通过编辑器绑定 Sprite、Mask 和材质。固定同一相机、纯色背景，按组恢复基线。下列项目片段假定两个图案是同一父级仅有的两个孩子，开关脚本挂在它们之外。

`Node` 和 `Color` 从 `cc` 导入。

```ts
function toggleOverlay(layer: Node) {
    layer.active = !layer.active;
}
function swapPair(first: Node) {
    first.setSiblingIndex(1);
}
```

- **A：叠加。** 三个黑色 800×800 Sprite，左边依次相差 200，纵向对齐。

  设置 `sprite.color = new Color(0, 0, 0, 100)`，保持父级不透明。

  在背景、单层、双层、三层区域各取一点；注意 `100/255` 不等于 0.5。

- **B：排序。** 单独建红、绿两个半透明 Sprite，交换兄弟顺序。层级排序无额外覆盖时只应改变交叠处。另以自定义 Pass 做深度写入对照。

- **C：裁剪。** `MaskNode` 挂 `Mask`，孩子 `LargeContent` 挂超出其边界的 Sprite。

  切换 **Mask 组件**的 enabled，再套第二层，记录可见边界、模板状态和 DrawCall。

  把 MaskNode 直接设为 inactive 会连孩子也关闭，不能拿来当“无裁剪”对照。

## 独立实验：先预测，再复算

<a name="lab"></a>

在本课目录运行[独立实验](src/main.ts)。A 组采样 x=100、300、500；B 组 Alpha 取 0.5；C 组四个点依次只在外层、在交集、只在内层、都不在。1 表示通过。

```powershell
deno run src/main.ts
```

**模型结果**　同一像素，改变绘制顺序或深度写入

| 操作 | 红通道 | 绿通道 | 蓝通道 |
| --- | --- | --- | --- |
| 先红后绿 | 0.25 | 0.5 | 0 |
| 先绿后红 | 0.5 | 0.25 | 0 |
| 红先写深度 | 0.5 | 0 | 0 |

<details>
<summary>展开完整运行日志</summary>

```text
白底三层半黑：0.5 → 0.25 → 0.125
800×800 交叠亮度：0.608 / 0.369 / 0.225
红绿 / 绿红 / 红先写深度：0.25,0.5,0 / 0.5,0.25,0 / 0.5,0,0
Stencil 阶段：1,3,2,0 → 0100 → 1100
同纹理的混合状态段：1 → 2
```

</details>

**日志读法：** 末行只统计两项普通提交需几段混合状态，不计额外模板几何。模型不模拟多重采样、硬件提前拒绝或真实附件。

源码限定 3.8.7 WebGL2，具体自定义 Pass 以目标构建为准。

## 项目排错：给 ScrollView 外面的弹窗再加 Mask，部分内容消失

分开只开外层、只开内层，再开两层，检查列表内容是否确实在目标子树内。若默认材质正常，换回定制材质才漏出边界，查它是否覆盖了模板参考值、比较函数或恢复协议。

若只有贴图边缘发黑则先查预乘与采样；若整片前后颠倒则查相机、深度写入与顺序。

<a name="practice"></a>

## 练习

1. **概念：** 相同纹理配不同 Blend 能否继续一次普通绘制？
2. **应用：** 为什么矩形裁剪不能代表整个模板系统？
3. **排错：** 退出内层后，某点保留 `11`，外层会拒绝吗？

<details>
<summary>展开参考答案</summary>

1. 不能同时使用相互矛盾的固定因子。相同着色程序也不能消除状态差异。
2. 矩形按范围限制，模板可表达任意形状和嵌套条件，但须管理写入、测试和恢复。
3. 只检查 `01` 时，`11 & 01` 仍为 `01`，可以通过。反复用内层位之前则必须清理旧内容。

</details>

<a name="sources"></a>

## 源码定位

<details>
<summary>按讲解顺序查阅 · 10 处源码</summary>

**弹窗的兄弟顺序没错，三层半透明黑幕为什么越叠越暗？**

- builtin-sprite.effect 的 Pass　[builtin-sprite.effect:4](../../engine/3.8.7engine/editor/assets/effects/for2d/builtin-sprite.effect#L4)
- 片元程序　[builtin-sprite.effect:76](../../engine/3.8.7engine/editor/assets/effects/for2d/builtin-sprite.effect#L76)
- WebGL2 后端　[webgl2-commands.ts:2228](../../engine/3.8.7engine/cocos/gfx/webgl2/webgl2-commands.ts#L2228)
- WebGL2 深度状态和 depthMask　[webgl2-commands.ts:2075](../../engine/3.8.7engine/cocos/gfx/webgl2/webgl2-commands.ts#L2075)
- Batcher2D 插入 Mask 批次　[batcher-2d.ts:1034](../../engine/3.8.7engine/cocos/2d/renderer/batcher-2d.ts#L1034)
- StencilManager 写入掩码　[stencil-manager.ts:182](../../engine/3.8.7engine/cocos/2d/renderer/stencil-manager.ts#L182)
- 按阶段设置状态　[stencil-manager.ts:299](../../engine/3.8.7engine/cocos/2d/renderer/stencil-manager.ts#L299)
- 退出内层　[stencil-manager.ts:164](../../engine/3.8.7engine/cocos/2d/renderer/stencil-manager.ts#L164)
- commitComp　[batcher-2d.ts:453](../../engine/3.8.7engine/cocos/2d/renderer/batcher-2d.ts#L453)
- DrawBatch2D.fillPasses　[draw-batch.ts:85](../../engine/3.8.7engine/cocos/2d/renderer/draw-batch.ts#L85)

</details>

## 本课小结与验收

会推导三层亮度，能指出一次写深度怎样阻断后续混合，还能按进入、内容、退出检查模板。第 48 课把这些状态放回 CPU 发出的一次绘制命令。

---

[上一课：46 纹理预算](../s46_texture_sampler/README.md)　·　[下一课：48 绘制命令](../s48_draw_call/README.md)

[课程首页](../README.md)　·　[全部课次](../课程大纲.md)
