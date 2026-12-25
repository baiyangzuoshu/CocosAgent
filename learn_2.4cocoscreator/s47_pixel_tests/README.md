# 第 47 课｜Blend、Depth、Stencil 与 Render State

Creator 2.4.15 · WebGL · Stage04<br>
[LevelUp L047 原课](https://notes.yoyoufun.cn/002-cocos/进阶课程/04_Renderer/L047-Blend_Depth_Stencil与RenderState.html) · [3.8.7 同课](../../learn_3.8cocoscreator/s47_blend_depth_stencil/README.md)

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

从 BlendFunc 默认字段到更新条件，默认值可能不触发覆写。最终要看 BaseRenderer 对 Pass 的混合设置，RGB 和 Alpha 可以分别配置。

如果纹理 RGB 已预乘 Alpha，而输入混合时又乘一次，边缘会被压暗；反向配错也可能发白。排查时连同目标是否保留 Alpha、底色和图集留边一起记录。

### Depth：比较和写回并非一个开关

假定深度初值 1，比较为 LESS，近红 z=0.2，远绿 z=0.8。红先通过并写入 0.2，绿就进不了混合；红只测试不写，绿仍能与 1 比较。

透明本身不等于丢弃片元，透明洞也可能写深度。多相机时还要看两次绘制是否共用深度附件、有无清除。

在 BaseRenderer 的深度分支看测试与写入，再到 Device 提交核对比较函数和写掩码。

### Stencil：每个采样点另有一个整数条件

把普通外层 Mask 用低位 `01`、内层用 `10` 表示。先写区域，再画受限子树，退出时收窄比较范围。嵌套内容要求两位都是 1；仅在外层的点可以在内层退出后重新通过。

![先通过外层模板，再通过内层模板，只有交集通过双层测试。退出内层后只检查外层。](../../docs/cocos-creator-levelup/47.svg)

这个条件不等于把几何裁成圆，也不承诺每个被拒绝的片元都免执行。

`MaskAssembler.fillBuffers` 入栈后先清当前位，再写入轮廓。

普通 Mask 的这两步都使用 `NEVER`，恰好是为了执行失败操作 ZERO 与 REPLACE。反向裁剪时要交换它们。

绘制内容才要求 EQUAL，离开子树时恢复外层或结束测试。

### Render State：为什么同一张纹理也会被拆开？

普通混合与加法发光分别要求 `SRC_ALPHA / ONE_MINUS_SRC_ALPHA` 和 `ONE / ONE`。

普通固定状态的一次绘制不能给另一半三角形临时换因子。还要检查剔除、颜色写掩码、深度比较与模板操作。

在普通 Sprite 的 `_checkBacth` 核对材质哈希、剔除掩码；在 Pass 序列化检查启用的状态。

模板还可能经额外的状态 Model 提交，不能把所有状态变动都当作一次非空绘制。

<a name="reading"></a>

### 源码精读：三层黑幕和两层 Mask，分别在比较什么？

**1. 把默认因子代回第一层黑幕**<br>
[blend-func.js:15–16](../../engine/2.4.15engine/cocos2d/core/utils/blend-func.js#L15-L16)

```js
_srcBlendFactor: BlendFactor.SRC_ALPHA,
_dstBlendFactor: BlendFactor.ONE_MINUS_SRC_ALPHA,
```

按本题普通透明混合，源黑色乘 0.5，原白色乘 0.5，结果是 0.5。第二层看到的目标已经是 0.5，所以依次变为 0.25 和 0.125。实际材质仍需核对 Pass。

**2. 分开看颜色、透明度和深度**<br>
[base-renderer.js:361–383](../../engine/2.4.15engine/cocos2d/renderer/core/base-renderer.js#L361-L383)

```js
if (pass._blend) {
  device.enableBlend();
  device.setBlendFuncSep(
    pass._blendSrc,
    pass._blendDst,
    pass._blendSrcAlpha,
    pass._blendDstAlpha
  );
  device.setBlendEqSep(
    pass._blendEq,
    pass._blendAlphaEq
  );
  device.setBlendColor32(pass._blendColor);
}

// depth test & write
if (pass._depthTest) {
  device.enableDepthTest();
  device.setDepthFunc(pass._depthFunc);
}
if (pass._depthWrite) {
  device.enableDepthWrite();
}
```

颜色与 Alpha 各有源、目标因子和方程。深度测试与写深度又是两处独立条件。红色先写深度而绿色未通过测试时，不能再用两次成功混合的公式预测结果。

**3. 为什么内层写 2，内容却比较 3？**<br>
[mask-assembler.js:40–50](../../engine/2.4.15engine/cocos2d/core/renderer/webgl/assemblers/mask-assembler.js#L40-L50)

```js
function getWriteMask () {
    return 0x01 << (_maskStack.length - 1);
}

function getStencilRef () {
    let result = 0;
    for (let i = 0; i < _maskStack.length; ++i) {
        result += (0x01 << i);
    }
    return result;
}
```

嵌套两层时，当前写位是 `1 << 1`，即 2；累计参考值却是 `1 + 2`，即 3。只在内层中的位置有数值为 2 的那一位还不够，还要满足外层条件。

**4. 把四个位置的值逐个比较**<br>
[mask-assembler.js:141–151](../../engine/2.4.15engine/cocos2d/core/renderer/webgl/assemblers/mask-assembler.js#L141-L151)

```js
function enableMask (renderer) {
    let func = gfx.DS_FUNC_EQUAL;
    let failOp = gfx.STENCIL_OP_KEEP;
    let ref = getStencilRef();
    let stencilMask = ref;
    let writeMask = getWriteMask();

    let mask = _maskStack[_maskStack.length - 1];
    applyStencil(mask._enableMaterial, func, failOp, ref, stencilMask, writeMask);
    renderer._flushMaterial(mask._enableMaterial);
}
```

普通内容阶段用相等测试，参考值也作为读取掩码。对本题的 1、3、2、0，嵌套时只有 3 满足两位；退出内层恢复外层位后，1 与 3 都能通过。

## 工程实验：RenderStateProbe 的三组开关

通过编辑器绑定 Sprite、Mask 和材质。固定同一相机、纯色背景，按组恢复基线。下列项目片段假定两个图案是同一父级仅有的两个孩子，开关脚本挂在它们之外。

```ts
function toggleOverlay(layer: cc.Node) {
    layer.active = !layer.active;
}
function swapPair(first: cc.Node) {
    first.setSiblingIndex(1);
}
```

- **A：叠加。** 三个黑色 800×800 Sprite，左边依次相差 200，纵向对齐。设置 `node.opacity = 100`。

  在背景、单层、双层、三层区域各取一点；注意 `100/255` 不等于 0.5。

- **B：排序。** 单独建红、绿两个半透明 Sprite，交换兄弟顺序。层级排序无额外覆盖时只应改变交叠处。另以自定义 Pass 做深度写入对照。

- **C：裁剪。** `MaskNode` 挂 `cc.Mask`，孩子 `LargeContent` 挂超出其边界的 Sprite。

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
Mask 栈：1,3,2,0 → 0100 → 1100
同纹理的混合状态段：1 → 2
```

</details>

**日志读法：** 末行只统计两项普通提交需几段混合状态，不计额外模板几何。模型不模拟多重采样、硬件提前拒绝或真实附件。

源码限定 2.4.15 WebGL，具体自定义 Pass 以目标构建为准。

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
<summary>按讲解顺序查阅 · 12 处源码</summary>

**弹窗的兄弟顺序没错，三层半透明黑幕为什么越叠越暗？**

- BlendFunc 默认字段　[blend-func.js:15](../../engine/2.4.15engine/cocos2d/core/utils/blend-func.js#L15)
- 更新条件　[blend-func.js:80](../../engine/2.4.15engine/cocos2d/core/utils/blend-func.js#L80)
- BaseRenderer 对 Pass 的混合设置　[base-renderer.js:363](../../engine/2.4.15engine/cocos2d/renderer/core/base-renderer.js#L363)
- BaseRenderer 的深度分支　[base-renderer.js:377](../../engine/2.4.15engine/cocos2d/renderer/core/base-renderer.js#L377)
- Device 提交　[device.js:274](../../engine/2.4.15engine/cocos2d/renderer/gfx/device.js#L274)
- MaskAssembler.fillBuffers　[mask-assembler.js:169](../../engine/2.4.15engine/cocos2d/core/renderer/webgl/assemblers/mask-assembler.js#L169)
- 清当前位　[mask-assembler.js:80](../../engine/2.4.15engine/cocos2d/core/renderer/webgl/assemblers/mask-assembler.js#L80)
- 写入轮廓　[mask-assembler.js:118](../../engine/2.4.15engine/cocos2d/core/renderer/webgl/assemblers/mask-assembler.js#L118)
- 绘制内容　[mask-assembler.js:141](../../engine/2.4.15engine/cocos2d/core/renderer/webgl/assemblers/mask-assembler.js#L141)
- 离开子树　[mask-assembler.js:184](../../engine/2.4.15engine/cocos2d/core/renderer/webgl/assemblers/mask-assembler.js#L184)
- _checkBacth　[CCRenderComponent.js:245](../../engine/2.4.15engine/cocos2d/core/components/CCRenderComponent.js#L245)
- Pass 序列化　[utils.js:30](../../engine/2.4.15engine/cocos2d/core/assets/material/utils.js#L30)

</details>

## 本课小结与验收

会推导三层亮度，能指出一次写深度怎样阻断后续混合，还能按进入、内容、退出检查模板。第 48 课把这些状态放回 CPU 发出的一次绘制命令。

---

[上一课：46 纹理预算](../s46_texture_budget/README.md)　·　[下一课：48 绘制命令](../s48_webgl_draw/README.md)

[课程首页](../README.md)　·　[全部课次](../课程大纲.md)
