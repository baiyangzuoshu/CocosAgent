# 第 49 课｜两个 Sprite 在什么条件下可以合批

Creator 3.8.7 · Web · Stage04<br>
[LevelUp L049 原课](https://notes.yoyoufun.cn/002-cocos/进阶课程/04_Renderer/L049-两个Sprite在什么条件下可以合批.html) · [2.4.15 同课](../../learn_2.4cocoscreator/s49_mesh_batches/README.md)

> **关键点**　共用图集只解决了部分条件。先看两项是否相邻，再看材质、模板和缓冲能否继续追加。

**本课目标：** 从两个 Sprite 的实际提交顺序、状态和索引范围判断是否能合批，解释同图集为何不构成保证，并用单变量实验找到边界。

[源码精读](#reading) · [实验结果](#lab) · [练习](#practice) · [源码定位](#sources)

## 成就墙上 200 个图标都在同一图集，为什么仍画了几十次？

先展开一个成就项。图标后面有文字 Label，再后面是独立材质的进度圈 Ring。下一项又从 Icon 开始。

即使去掉所有图标名，只留下“图标页、文字页、进度圈程序”，连续区间还能合在一起吗？先从相邻两枚图标开始回答，不要拿 200 个节点直接推导 DrawCall。

![A 和 B 在同一图集。独立字形页的 Label 插在中间会切成三段，移到末尾可变为两段。](../../docs/cocos-creator-levelup/49.svg)

## 判断兼容：先看底层状态，再看能否连续追加

合批共享的是一段绘制需要的条件。两帧可以有不同 UV、变换和颜色，只要能写进各自顶点。

同页使它们有机会复用同一 Texture；但程序、Pass、采样规则、混合、深度、模板、层、顶点格式与缓冲都要能共用。相机、目标与排序还决定最终能否按预期呈现。

把这些列写成一份“批次指纹”用于排查，**不是说本版存在一个拼齐所有字段的哈希**。

限定 3.8.7 Web 的普通 Simple Sprite。`Sprite._render` 进入 `Batcher2D.commitComp`。

`dataHash` 变化、新值为零、材质对象不同或模板阶段变化，都会尝试结束旧段。

`RenderData.updateHash` 组合缓冲编号、层和纹理哈希，帧的哈希来自底层纹理。切换时还取得 Sampler，却没有在这一行单独比较它。

别用旧版“材质内容相同”代替本版的对象身份判断。

## 画两个四边形：索引为什么要加 4？

在纸上令 A 的四个顶点按轮廓编号，三角形用 `0,1,2,0,2,3`。B 的顶点追加在后面，从 4 起算，索引变成 `4,5,6,4,6,7`。

总计 8 个顶点、12 个索引，可以放进一个范围。编号顺序不同，连三角形的方式也要相应改变。

本版 `Simple.fillBuffers` 实际按 `0,1,2,1,3,2` 加 `chunk.vertexOffset`。

若基址为 0 和 4，B 的结果是 `4,5,6,5,7,6`。旧节点回收后，A、B 的基址也可能是 8、0。索引能顺序引用不同的顶点块，不要求顶点地址按本帧顺序递增。

`autoMergeBatches` 按索引尾部与本段起点之差生成非空 IA。换缓冲后，起点来自目标缓冲的游标。

把 A 和 B 中间插入一项不能共享状态的 Label。遍历从 A 切到文字时前段已封口；即使 B 又回到 A 的状态，也要重新开段。

这是按允许顺序不断追加与收尾的过程，不是把全场相同图片重新排序。

100 个静止对象与 100 个逐帧移动或修改 Filled 范围的对象，批次可能一样，CPU 生成数据和上传的代价却不同。

<a name="reading"></a>

### 源码精读：同页图标怎样从一条条提交变成一段索引？

**1. 先确认帧哈希来自谁**<br>
[sprite-frame.ts:796–798](../../engine/3.8.7engine/cocos/2d/assets/sprite-frame.ts#L796-L798)

```ts
public getHash (): number {
    return this._texture.getHash();
}
```

SpriteFrame 返回底层纹理的哈希。两个不同矩形即便 UV 不同，仍可来自同一页；单凭帧对象不相等不能判定一定拆批。

**2. 同页仍可能算出不同的数据哈希**<br>
[render-data.ts:455–460](../../engine/3.8.7engine/cocos/2d/renderer/render-data.ts#L455-L460)

```ts
public updateHash (): void {
    const bid = this.chunk ? this.chunk.bufferId : -1;
    const hashString = `${bid}${this.layer} ${this.textureHash}`;
    this.dataHash = murmurhash2_32_gc(hashString, 666);
    this.hashDirty = false;
}
```

哈希输入还有 `bufferId` 和层。即便素材在同一图集，分配到不同缓冲或属于不同层，提交时看到的 `dataHash` 也可能不同。

**3. 读完全部切分条件**<br>
[batcher-2d.ts:439–456](../../engine/3.8.7engine/cocos/2d/renderer/batcher-2d.ts#L439-L456)

```ts
if (renderData && renderData.chunk) {
    if (!renderData.isValid()) return;
    dataHash = renderData.dataHash;
    mat = renderData.material;
    bufferID = renderData.chunk.bufferId;
}
// Notice: A little hack, if it is for mask, not need update here, while control by stencilManger
if (comp.stencilStage === Stage.ENTER_LEVEL || comp.stencilStage === Stage.ENTER_LEVEL_INVERTED) {
    this._insertMaskBatch(comp);
} else {
    comp.stencilStage = StencilManager.sharedManager!.stage;
}
const depthStencilStateStage = comp.stencilStage;

if (this._currHash !== dataHash || dataHash === 0 || this._currMaterial !== mat
    || this._currDepthStencilStateStage !== depthStencilStateStage) {
    // Merge all previous data to a render batch, and update buffer for next render data
    this.autoMergeBatches(this._currComponent!);
```

先取数据哈希、材质和缓冲编号，遇到遮罩入口还要插入模板批次。哈希不同、哈希为零、材质引用不同、模板阶段不同，任一成立都会要求处理前一段。

**4. 换缓冲就从该缓冲的当前游标起算**<br>
[batcher-2d.ts:404–411](../../engine/3.8.7engine/cocos/2d/renderer/batcher-2d.ts#L404-L411)

```ts
public updateBuffer (attributes: Attribute[], bid: number): void {
    const accessor = this.switchBufferAccessor(attributes);
    // If accessor changed, then current bid will be reset to -1, this check will pass too
    if (this._currBID !== bid) {
        this._currBID = bid;
        this._indexStart = accessor.getMeshBuffer(bid).indexOffset;
    }
}
```

`_indexStart` 取的是目标缓冲当前的索引游标。它不是第一张图的顶点编号。即便复用的顶点块先从 8 开始、后从 0 开始，索引仍可按显示顺序连续写入。

**5. 算出两个矩形的有效范围**<br>
[batcher-2d.ts:703–712](../../engine/3.8.7engine/cocos/2d/renderer/batcher-2d.ts#L703-L712)

```ts
const indexCount = buf.indexOffset - this._indexStart;
if (indexCount <= 0) return;
assertIsTrue(this._indexStart < buf.indexOffset);
buf.setDirty();
// Request ia
ia = buf.requireFreeIA(this.device);
ia.firstIndex = this._indexStart;
ia.indexCount = indexCount;
// Update index tracker and bid
this._indexStart = buf.indexOffset;
```

末尾索引游标减起点才是数量。两张图各追加 6 项，得到 12；没有新增就返回。写入 IA 后推进 `_indexStart`，下一段不会重复画前一段。

## 工程实验：BatchingProbe 逐项破坏兼容条件

在编辑器中让 100 个 Simple Sprite 处于同一父级、相同颜色和默认材质，连续排列；先关动态合图、遮罩与额外排序。准备同一图集两帧和一张独立图。

项目片段假设所有引用已绑定：

```ts
import { Sprite, SpriteFrame } from 'cc';
function apply(items: Sprite[], frames: SpriteFrame[]) {
    console.log('同页', frames[0].texture === frames[1].texture);
    items.forEach((s, i) => { s.spriteFrame = frames[i % frames.length]; });
}
```

1. 先给全部对象同一帧，记实际帧耗时、DrawCall、纹理与材质；再交替给同页两帧，查 UV 与纹理身份。

2. 恢复基线，分别只给第 50 个换独立纹理、换另一种程序的材质、包一层 Mask。每轮恢复，记录前后两条边界。真实 Mask 要另计模板绘制。

3. 在第 50 与第 51 个之间插入一项带独立字形页的 Label，再移到队尾。比较遮挡、截图、提交序列和 CPU。不要在透明叠放受影响时保留重排。

<a name="lab"></a>

在本课目录运行[独立实验](src/main.ts)。完整日志的第二行依次为基线、同页不同帧、异页、特殊程序、模板上下文、切换缓冲、相同字段的新材质对象。

只模拟普通连续段，假定哈希非零且无碰撞；模板一组不构造真实遮罩。

```powershell
deno run src/main.ts
```

**模型结果**　100 个 Sprite，每次只改一项

| 提交条件 | 连续段数 |
| --- | --- |
| 基线或换同页帧 | 1 |
| 换页或特殊程序 | 3 |
| 模板变化或切缓冲 | 3 |
| 换同值新材质 | 3 |
| 独立 Label 从中间移到末尾 | 3 → 2 |

<details>
<summary>展开完整运行日志</summary>

```text
同缓冲两图：0,1,2,1,3,2,4,5,6,5,7,6；复用块：8,9,10,9,11,10,0,1,2,1,3,2
100 个 Sprite：1 / 1 / 3 / 3 / 3 / 3 / 3
Label 居中 / 移到末尾：3 / 2
200 项：逐项 600 段，按层 3 段
```

</details>

**日志读法：** 末行是刻意取的极端：所有图标共用一组状态，全部文字共用第二组，所有进度圈共用第三组，三组彼此不兼容。逐项排列产生 `200 × 3` 段，按层连续只剩三段。

这不是对开头页面的跑分，真实字体页、相机、开关与缓冲都会改变数字。

## 状态没变也会拆开吗？

`StaticVBAccessor.allocateChunk` 先找可用的连续空闲区，找不到再尝试分配缓冲；单次请求过大也可能失败。

新缓冲编号参与哈希，故同页也可能分段。不能照搬另一个版本的固定四边形上限。检查时把缓冲身份、顶点基址、索引起点和数量分栏，避免把项数看成字节偏移。

回到列表的 `Background、Icon、NameLabel、Badge`。先统一背景和图标可共用的图集，合并固定边框；高亮、裁剪等另做局部试验。

如果把所有背景搬到一个全局层会破坏 Item 复用、滚动裁剪和点击关系，不能为了少几次绘制就照做。

<a name="practice"></a>

## 练习

1. **概念：** 为什么要比较实际 Texture？
2. **应用：** 中间插入 Label 一定三段吗？
3. **排错：** 同页同材质还是分批？

<details>
<summary>展开参考答案</summary>

1. 不同帧名可能共享一页，视觉完全相同的两张图也可能是两个设备资源。
2. 只有它与前后都不兼容、两侧有内容且没有其他边界时才是三段。
3. 按条件记录实际 Pass、混合与模板、中间提交、几何格式及容量，再核对相机和目标。若重排后颜色不对，先恢复透明顺序。

</details>

<a name="sources"></a>

## 源码定位

<details>
<summary>按讲解顺序查阅 · 8 处源码</summary>

**判断兼容：先看底层状态，再看能否连续追加**

- Sprite._render　[sprite.ts:580](../../engine/3.8.7engine/cocos/2d/components/sprite.ts#L580)
- Batcher2D.commitComp　[batcher-2d.ts:429](../../engine/3.8.7engine/cocos/2d/renderer/batcher-2d.ts#L429)
- RenderData.updateHash　[render-data.ts:455](../../engine/3.8.7engine/cocos/2d/renderer/render-data.ts#L455)
- 帧的哈希　[sprite-frame.ts:796](../../engine/3.8.7engine/cocos/2d/assets/sprite-frame.ts#L796)

**画两个四边形：索引为什么要加 4？**

- Simple.fillBuffers　[simple.ts:98](../../engine/3.8.7engine/cocos/2d/assembler/sprite/simple.ts#L98)
- autoMergeBatches　[batcher-2d.ts:696](../../engine/3.8.7engine/cocos/2d/renderer/batcher-2d.ts#L696)
- 起点来自目标缓冲的游标　[batcher-2d.ts:404](../../engine/3.8.7engine/cocos/2d/renderer/batcher-2d.ts#L404)

**状态没变也会拆开吗？**

- StaticVBAccessor.allocateChunk　[static-vb-accessor.ts:162](../../engine/3.8.7engine/cocos/2d/renderer/static-vb-accessor.ts#L162)

</details>

## 本课小结与验收

给出一对相邻提交，证明打破哪一项会产生首个边界，并验证恢复后边界消失。第 50 课把同一个特殊对象从头移到尾，定位是哪一次切换拆开了队列。

---

[上一课：48 绘制命令](../s48_draw_call/README.md)　·　[下一课：50 拆批定位](../s50_batch_breaks/README.md)

[课程首页](../README.md)　·　[全部课次](../课程大纲.md)
