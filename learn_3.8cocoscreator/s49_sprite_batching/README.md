# 第 49 课｜三枚奖章的顶点不挨着，为什么还能合成一批？

> Creator 3.8.7 · Web ｜ Simple Sprite、静态顶点块、索引与 Batcher2D

公会悬赏榜复用旧卡片，金、银、铜三个图标在顶点缓冲里的起点依次是 8、0、12。有人判断：“地址都不连续，肯定要画三次。”先把这个判断写在纸上，再问：图形设备到底是按顶点地址递增画，还是按给它的**索引序列**画？

本课只讨论同一 UI 根内、同一顶点格式、有效的 Simple Sprite，先固定相机、材质、层和模板阶段。不把 Graphics、Spine 或真实 Mask 的额外提交混进来。我们要解释的结果是普通批次的数量与范围，不是整帧 DrawCall。

## 一块顶点数据，两种顺序

[Simple 创建渲染数据](../../engine/3.8.7engine/cocos/2d/assembler/sprite/simple.ts#L46)时给一个四边形准备四个顶点、六个索引。[StaticVBAccessor.allocateChunk](../../engine/3.8.7engine/cocos/2d/renderer/static-vb-accessor.ts#L162) 先搜索缓冲的空闲区，找不到合适空间才尝试分配新缓冲。拿到的 `chunk` 同时记录缓冲编号和顶点偏移。节点先后创建、回收、再利用，物理位置没有理由总和本帧绘制顺序一致。

现在读 [Simple.fillBuffers](../../engine/3.8.7engine/cocos/2d/assembler/sprite/simple.ts#L98)。每次拿本图标的 `chunk.vertexOffset` 作为基数，向所在 `meshBuffer.iData` 的当前尾部写入两个三角形：

```text
名称   顶点基数     本次顺次追加的六个索引
金        8        8,9,10, 9,11,10
银        0        0,1,2,  1,3,2
```

第二组索引可以指回较小的顶点地址。只要在同一可用缓冲里，两次写入就能构成一段连续的 12 项索引。顶点块可复用，不等于每帧都不用写索引，也不等于不再上传数据。

## 连续还不够，谁允许它们共用状态？

沿 [Sprite._render](../../engine/3.8.7engine/cocos/2d/components/sprite.ts#L580) 进入 [Batcher2D.commitComp](../../engine/3.8.7engine/cocos/2d/renderer/batcher-2d.ts#L429)。先看要不要结束上一段，再让本次 assembler 填缓冲。把第 453 行的判断按原意抄成四个问题：

- 当前段的哈希与新数据 `dataHash` 不同吗？
- 即使相同，新哈希是否为零？
- 当前渲染材质与新 `renderData.material` 是不同对象吗？
- 模板阶段不同吗？

任一为真就尝试收尾，建立新的当前状态。这里比较的不是两张图片的文件名。[RenderData.updateHash](../../engine/3.8.7engine/cocos/2d/renderer/render-data.ts#L455) 组合 `chunk.bufferId`、`layer` 和 `textureHash`，而 [SpriteFrame.getHash](../../engine/3.8.7engine/cocos/2d/assets/sprite-frame.ts#L796) 返回底层纹理的哈希。图集里的金银两个矩形 UV 不同，底层纹理却可以相同。源码在切换状态时还会取 Sampler，但没有把 Sampler 哈希列为这里的第五项直接比较。

到 [autoMergeBatches 的静态缓冲分支](../../engine/3.8.7engine/cocos/2d/renderer/batcher-2d.ts#L696)，`indexOffset - _indexStart` 是累积的索引数。空段直接返回；非空段申请 IA，写入 `firstIndex` 和 `indexCount`，再检查纹理等条件，形成 DrawBatch。新段若换缓冲，[起点取自目标缓冲自己的游标](../../engine/3.8.7engine/cocos/2d/renderer/batcher-2d.ts#L404)，不是全局计数。

## 把两种“换”分开推演

第一种，只换纹理，不换缓冲。假设前面已经写了金银两个四边形，当前索引游标为十二。接下来一张不同纹理的光晕使前一段结束，新段从十二开始。再遇到铜章时，光晕的六个索引也已写完，下一段自然从十八开始。三段共用一个索引数组，拆批并不意味着必须重新分配一块顶点内存。

第二种，只换缓冲，不换纹理。设想铜章顶点被分到了另一个尚未写入索引的缓冲。即使图案仍来自同一页，缓冲编号也会参与哈希计算。新缓冲里的起点可以重新从零开始；两个批次都从零开始不是覆盖了彼此的数据。若后面又切回第一个缓冲，则应该沿用它自己的尾部位置。

这两次推演也能暴露一个常见的手算错误：把顶点数量、索引数量和字节偏移写在同一列。一个简单四边形占四个顶点，却会推动六项索引；使用十六位索引时，六项才对应十二个字节。记录任何一个偏移量时都把单位和所属缓冲写上。

## 实验：插进一张独立的发光贴图

在本课目录运行[独立实验](src/main.ts)：

```powershell
deno run src/main.ts
```

```text
金 银 铜：A@0+18
金 银 光 铜：A@0+12 | B@12+6 | A@18+6
金 银 铜 光：A@0+18 | B@18+6
```

`A@起点+数量` 的单位是索引项。第二行的铜章再用 A 时，前一段 A 已结束，普通路径不会跨过 B 把它捞回来。第三行只让光晕最后提交，批次从三变二，四个四边形仍有 24 个索引。模型用可读元组代替非零哈希，假设无碰撞且材质已更新，不模拟模板入栈、真实分配器与 GPU 上传。

**Web 复验。** 用三个同图集图标、一张独立图片，排除动态合图、额外排序与遮罩。在 `commitComp` 记实际提交次序，在 `autoMergeBatches` 记录 `bufferId`、起点与数量。若第二行只有一批，先看 B 是否已被合进 A；若第一行超过一批，先比材质引用和缓冲编号。调顺序前要确认透明重叠与交互层级都允许。

**面试追问：** 合批是不是把几张图的顶点重新拷成一大块？本路径可以保留原顶点块，靠连续写入的索引引用它们。

**练习：** 删掉实验最后一次 `flush()` 会怎样？第一行一批都没有，第二行少最后的铜章。换状态才能触发的收尾逻辑，必须在遍历结束时再执行一次。

---

[课程首页](../README.md) · [全部课次](../课程大纲.md) · [上一课：48 绘制命令](../s48_draw_call/README.md) · [下一课：50 拆批定位](../s50_batch_breaks/README.md)
