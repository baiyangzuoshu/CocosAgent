# 第 48 课｜DrawCall 是什么，CPU 在提交什么

Creator 3.8.7 · WebPipeline / WebGL2 · Stage04<br>
[LevelUp L048 原课](https://notes.yoyoufun.cn/002-cocos/进阶课程/04_Renderer/L048-DrawCall是什么CPU在提交什么.html) · [2.4.15 同课](../../learn_2.4cocoscreator/s48_webgl_draw/README.md)

> **关键点**　DrawCall 记录绘制命令，不记录这条命令花了多久。减少提交能否提速，取决于原先最慢的是哪一段。

**本课目标：** 从一次 DrawCall 反推 CPU 需要的状态、资源和范围，区分 UI 批次、GFX 命令、WebGL 调用与 GPU 工作量。

[源码精读](#reading) · [实验结果](#lab) · [练习](#practice) · [源码定位](#sources)

## 合并图集把 DrawCall 从 80 降到 20，低端机为什么仍是 30 FPS？

先排除目标帧率和显示节拍的限制，再单独关掉全屏半透明动画。若像素计算与混合才是慢端，合并提交并不能减少透明层数；若主线程忙于绑定大量小对象，则同样的优化可能非常有效。怎么区分？

![CPU 为一次绘制准备资源、程序状态和索引范围，图形设备执行绘制命令。](../../docs/cocos-creator-levelup/48.svg)

## 给“提交 600 个索引”补全上下文

图形设备不知道 `Icon` 是哪个 Prefab 的孩子。

它需要目标、视口、Pass 和 Shader 变体，纹理与 Sampler、变换等 uniform，Blend、Depth 和 Stencil 状态，再加上顶点格式、缓冲、图元类型和起始范围。

Renderer 把场景表达转换成这些输入。

1. Root 的帧内顺序包含 UI 收集与上传。

   `Batcher2D.update` 把批次送进渲染场景，`DrawBatch2D.fillPasses` 为各 Pass 准备程序。

   IA 即 InputAssembler，描述几何输入和范围。

2. 这里只跟有 UI 队列的 WebPipeline。执行器 _recordUI 先比较相机可见层与 `batch.visFlags`，再看 Pass 的 `phaseID`。

   一批可以不画，也可能被多个相机或 Pass 使用。

3. `recordCommand` 确认 Shader 与 IA 有效，获取管线状态，绑定材质与局部描述符集、IA，再发出 GFX `draw`。

   把一次 `scene.addBatch` 当作一次设备调用会漏掉筛选过程。

4. WebGL2 主命令缓冲在有效渲染阶段可以直接走普通索引绘制。若 `firstIndex=6`，索引步长为 2，则 GL 字节偏移是 12。

   零长度时可能计一次 GFX 请求却没有普通 `drawElements`；正常 Sprite 在批次收尾已排除空段，不能用这个反例解释所有计数差异。

## 提交返回不是 GPU 完成

CPU 需要筛选、准备和切换状态，驱动可能做校验，部分绑定也可复用。不同后端的跨语言与线程成本不同，没有固定的每条调用毫秒数。

本版 `queue.submit` 还会汇总计数，`present` 再把统计交给设备；并非到此才发出全部 GL 调用。

CPU 准备下一帧时 GPU 可能仍在执行上一帧，队列拥塞时 CPU 又可能等待同步。

两组教学数据都从 80 次降到 20 次。

第一组 CPU 由 12 ms 降到 7 ms，GPU 保持 5 ms；第二组 CPU 由 4 ms 降到 3 ms，GPU 仍为 18 ms。

假定理想重叠，用慢端估计吞吐时间，前者由 12 变 7，后者仍是 18。这不是开头设备的实测数据，也不能推算出它的 30 FPS。

提交、三角形、片元是三个尺度。1000 次独立小绘制各两个三角形，合计 2000 个；一次大网格绘制却可以有几十万个三角形。

只有两个三角形的全屏特效还可能反复采样和混合。

<a name="reading"></a>

### 源码精读：为什么批次数、命令缓冲计数和实际绘制数可能不同？

**1. 一批要经过哪些筛选？**<br>
[executor.ts:1197–1207](../../engine/3.8.7engine/cocos/rendering/custom/executor.ts#L1197-L1207)

```ts
if (!visible) continue;
// shaders.length always equals actual used passes.length
const count = batch.shaders.length;
for (let j = 0; j < count; j++) {
    const pass = batch.passes[j];
    if (pass.phaseID !== this._currentQueue.phaseID) continue;
    const shader = batch.shaders[j];
    const ia: InputAssembler = batch.inputAssembler!;
    const ds = batch.descriptorSet!;
    recordCommand(context.commandBuffer, this._renderPass, pass, ds, shader, ia);
}
```

可见批次按着色器列表逐项检查 Pass，阶段不匹配就跳过。两个匹配的 Pass 可以复用同一段 IA，因此 600 个索引既不代表 600 次调用，也不保证只画一次。

**2. 从记录函数进入 GFX draw**<br>
[web-pipeline-types.ts:1043–1050](../../engine/3.8.7engine/cocos/rendering/custom/web-pipeline-types.ts#L1043-L1050)

```ts
if (pso) {
    const _ia = ia!;
    cmdBuffer.bindPipelineState(pso);
    cmdBuffer.bindDescriptorSet(SetIndex.MATERIAL, pass.descriptorSet);
    cmdBuffer.bindDescriptorSet(SetIndex.LOCAL, localDesc);
    cmdBuffer.bindInputAssembler(_ia);
    cmdBuffer.draw(_ia);
}
```

具备管线状态后还要绑定材质与局部描述符集、输入装配器，最后才调用 `draw`。这解释了为什么降低提交数可能减少 CPU 工作，却不必然降低覆盖点数。

**3. 命令缓冲的计数点在这里**<br>
[webgl2-primary-command-buffer.ts:69–80](../../engine/3.8.7engine/cocos/gfx/webgl2/webgl2-primary-command-buffer.ts#L69-L80)

```ts
public draw (infoOrAssembler: Readonly<DrawInfo> | Readonly<InputAssembler>): void {
    if (this._isInRenderPass) {
        if (this._isStateInvalid) {
            this.bindStates();
        }

        const info = 'drawInfo' in infoOrAssembler ? infoOrAssembler.drawInfo : infoOrAssembler;

        WebGL2CmdFuncDraw(WebGL2DeviceManager.instance, info as DrawInfo);

        ++this._numDrawCalls;
        this._numInstances += info.instanceCount;
```

在渲染通道内，必要时先绑定状态，再执行 `WebGL2CmdFuncDraw`。函数返回就增加 `_numDrawCalls`，不能直接把这个入口计数当成非空索引绘制的数量。

**4. 再查普通 WebGL2 索引分支**<br>
[webgl2-commands.ts:2631–2638](../../engine/3.8.7engine/cocos/gfx/webgl2/webgl2-commands.ts#L2631-L2638)

```ts
} else if (indexBuffer) {
    if (drawInfo.indexCount > 0) {
        const offset = drawInfo.firstIndex * indexBuffer.stride;
        gl.drawElements(glPrimitive, drawInfo.indexCount, gpuInputAssembler.glIndexType, offset);
    }
} else if (drawInfo.vertexCount > 0) {
    gl.drawArrays(glPrimitive, drawInfo.firstVertex, drawInfo.vertexCount);
}
```

后端还判断 `indexCount > 0`。空范围可能进入上层却没有执行 `gl.drawElements`。非空时起点 6 乘 2 字节步长得到 12；多 Pass 复用同一段时，偏移仍是 12。

## 从 100 个 Sprite 推到 200 个的工程对照

100 个 Simple Sprite 总计 400 顶点、600 索引。连续兼容时可能只需一段，逐个换状态则可能接近 100 次。合批没有自动缩减几何量。

在编辑器中用同一相机、同一容器放置 200 个等大 Sprite，关闭动态合图。DrawCallProbe 使用有序的组件数组和两个已就绪的帧。项目片段：

```ts
import { Sprite, SpriteFrame } from 'cc';
function display(items: Sprite[], frames: SpriteFrame[], alternate: boolean) {
    console.log('是否同纹理', frames[0].texture === frames[1].texture);
    items.forEach((s, i) => { s.spriteFrame = frames[alternate ? i % 2 : 0]; });
}
```

- **A 组**　同页、同材质、连续提交。

  Profiler 的 DrawCall、Frame Time 和主线程提交区间。

- **B 组**　仅改成交替使用两张独立纹理。

  先确认两帧底层纹理不同，再数实际范围。

- **C 组**　恢复同页，每隔一个使用另一材质。

  记引用与 Pass，再另做 Mask 组观察模板操作。

保持相机、窗口、对象数量、遮挡和统计开关一致。统计面板也可能走命令录制，不要拿整帧数字与一个容器的批次数直接对账。

## 独立实验：同样的几何，几次提交？

<a name="lab"></a>

在本课目录运行[独立实验](src/main.ts)。限定单相机、一个匹配 Pass、同层、同模板阶段、缓冲充足。A/B/C 取前面三组的材质版；再试双 Pass 和直接送给后端模型的空范围。

```powershell
deno run src/main.ts
```

**模型结果**　几何数量相同，提交次数不同

| 提交条件 | 100 张图 | 200 张图 |
| --- | --- | --- |
| 连续同状态 | 1 | 1 |
| 交替纹理 | 100 | 200 |
| 交替材质程序 | 100 | 200 |

<details>
<summary>展开完整运行日志</summary>

```text
80→20 次提交，两组慢端：12→7 / 18→18 ms
100 个 Sprite：600 索引，A/B/C 1/100/100
200 个 Sprite：1200 索引，A/B/C 1/200/200
双 Pass 偏移：12,12 B；空范围入口/绘制：1/0
提交/三角形/候选点次：1000/2000/64000 对 1/2/2073600
```

</details>

**日志读法：** 最后一行以 1000 个 8×8 的小图对照 1920×1080 的单次全屏绘制。前者调用多，覆盖反而少。

模型不运行 WebGL 或测量耗时，换用其他管线、WebGL1 或原生后端要重新确认实际提交点。

## 红点节点为什么能打断列表？

按每个 Item 的 `Background、Icon、Label、RedDot` 顺序记录一帧。假定背景与图标在同页，Label 换字形页，红点再回普通页。

下一项或许能接到红点之后，却不能跨过上一项文字。若背景、角色、伤害蒙层和前景相互叠加，按纹理排序会改变颜色。只在可交换的局部重排或合并固定装饰，再复查复用与遮挡。

<a name="practice"></a>

## 练习

1. **概念：** 索引步长改到 4，调用翻倍吗？
2. **应用：** 如何证明 80 降到 20 有价值？
3. **排错：** 红点出现后数值突增，先重做图集吗？

<details>
<summary>展开参考答案</summary>

1. 从第 6 项开始时偏移改成 24 字节，索引数量与绘制次数不自动变化。
2. 记录同设备同画面的 CPU/GPU 时间、长帧、纹理内存和视觉对照。锁帧下节省 CPU 时间也可能有收益。
3. 先核定相机与统计范围，再定位相邻提交，对比纹理、材质、Pass、混合、模板、特殊组件与顺序；一次恢复一个变量。

</details>

<a name="sources"></a>

## 源码定位

<details>
<summary>按讲解顺序查阅 · 12 处源码</summary>

**给“提交 600 个索引”补全上下文**

- Root 的帧内顺序　[root.ts:779](../../engine/3.8.7engine/cocos/root.ts#L779)
- Batcher2D.update　[batcher-2d.ts:273](../../engine/3.8.7engine/cocos/2d/renderer/batcher-2d.ts#L273)
- DrawBatch2D.fillPasses　[draw-batch.ts:85](../../engine/3.8.7engine/cocos/2d/renderer/draw-batch.ts#L85)
- UI 队列　[web-pipeline.ts:284](../../engine/3.8.7engine/cocos/rendering/custom/web-pipeline.ts#L284)
- 执行器 _recordUI　[executor.ts:1188](../../engine/3.8.7engine/cocos/rendering/custom/executor.ts#L1188)
- recordCommand　[web-pipeline-types.ts:1025](../../engine/3.8.7engine/cocos/rendering/custom/web-pipeline-types.ts#L1025)
- WebGL2 主命令缓冲　[webgl2-primary-command-buffer.ts:69](../../engine/3.8.7engine/cocos/gfx/webgl2/webgl2-primary-command-buffer.ts#L69)
- 普通索引绘制　[webgl2-commands.ts:2631](../../engine/3.8.7engine/cocos/gfx/webgl2/webgl2-commands.ts#L2631)
- 批次收尾　[batcher-2d.ts:703](../../engine/3.8.7engine/cocos/2d/renderer/batcher-2d.ts#L703)

**提交返回不是 GPU 完成**

- queue.submit　[webgl2-queue.ts:47](../../engine/3.8.7engine/cocos/gfx/webgl2/webgl2-queue.ts#L47)
- present　[webgl2-device.ts:288](../../engine/3.8.7engine/cocos/gfx/webgl2/webgl2-device.ts#L288)

**从 100 个 Sprite 推到 200 个的工程对照**

- 也可能走命令录制　[executor.ts:1211](../../engine/3.8.7engine/cocos/rendering/custom/executor.ts#L1211)

</details>

## 本课小结与验收

能给一条指令列出资源、状态与范围，并给出高提交低覆盖、低提交高覆盖的反例。第 49 课把范围缩到相邻两个 Sprite，检查它们何时可以合为一段。

---

[上一课：47 渲染状态](../s47_blend_depth_stencil/README.md)　·　[下一课：49 相邻合批](../s49_sprite_batching/README.md)

[课程首页](../README.md)　·　[全部课次](../课程大纲.md)
