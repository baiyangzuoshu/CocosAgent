# 第 42 课｜两枚奖章共用一块缓冲区，第二枚为何画到了第一枚上？

> Creator 3.8.7 · Web ｜ Simple Assembler、顶点格式、索引偏移 ｜ 手算两个四边形

你在学习自定义组装器时，给公会悬赏卡画了两枚并排的奖章。单独放哪一枚都对，一起放时右边消失，左边像被重复画了两遍。检查第二枚的顶点，位置和 UV 明明都正确。先别改着色器：**这次绘制的索引究竟指向哪四个点？**

这节只拆内置 `SIMPLE` Sprite 的普通 Web 路径。让两个矩形大小都为 `20×20`，世界左下角分别在 `(0,0)` 和 `(40,0)`，假设恰好分到同一缓冲区的相邻空间。目标是能拿着一串数字，判断它表示顶点序号、浮点槽号、字节地址，还是索引表中的写入位置。

## 先读每个顶点的记录格式

[Sprite._flushAssembler](../../engine/3.8.7engine/cocos/2d/components/sprite.ts#L597) 取得适合当前类型的组装器。组装器发生变化时会销毁旧渲染数据。看 [Simple.createData](../../engine/3.8.7engine/cocos/2d/assembler/sprite/simple.ts#L37)，申请四个点和六个索引。四个点依次是左下、右下、左上、右上，两个三角形的局部编号为 `0,1,2` 和 `1,3,2`，共享右下到左上这条边。

再看 [vfmtPosUvColor](../../engine/3.8.7engine/cocos/2d/renderer/vertex-format.ts#L64)。这里位置是三个 32 位浮点数，纹理坐标两个，颜色四个。一个顶点九个浮点数，即 36 字节。按这个格式，一个四边形的位置、UV、颜色合计 144 字节，未计索引和其他开销。实现用 `floatStride` 跨到下一条记录，不建议把 9 当成所有格式的常数。

```text
相对浮点槽   0  1  2  3  4  5  6  7  8
记录内容     x  y  z  u  v  r  g  b  a
```

[世界位置写入](../../engine/3.8.7engine/cocos/2d/assembler/sprite/simple.ts#L68) 来自局部点乘世界矩阵；[UV 与颜色写入](../../engine/3.8.7engine/cocos/2d/assembler/sprite/simple.ts#L191) 分别从偏移 3 和 5 开始。UV 读取帧已有的数组，并非永远从 0 到 1；颜色通道除以 255，例如 128 对应约 `0.502`。这几类数据写入时机不同，颜色之后还可能受级联透明度影响。

## 为什么第二枚可以写 vb[0]，却不能写索引 0？

先分清两处分配。[dataLength](../../engine/3.8.7engine/cocos/2d/renderer/render-data.ts#L249) 管理组装器使用的点记录；[resize](../../engine/3.8.7engine/cocos/2d/renderer/render-data.ts#L332) 根据顶点数和索引数申请缓冲片段。已经有片段且数量都相同时，后者会提前返回；需要重分配时可能先回收旧片段。因而不能长期记住某一次取得的数组视图，指望它在切换组装器后仍然有效。

关键在 [StaticVBAccessor.allocateChunk](../../engine/3.8.7engine/cocos/2d/renderer/static-vb-accessor.ts#L200)。分配器用底层 `ArrayBuffer` 加上字节偏移创建 `Float32Array` 视图。第二枚的 `chunk.vb[0]` 已经从它自己的片段开头算起，不会覆盖第一枚。与此同时，`vertexOffset` 是该片段在整个缓冲中的起始顶点号，等于字节偏移除以每顶点字节数。

本例第二枚从字节 144、浮点槽 36、顶点 4 开始。这三个数指向同一个起点，单位却不同。看 [Simple.fillBuffers](../../engine/3.8.7engine/cocos/2d/assembler/sprite/simple.ts#L114)：索引写入共享的 `meshBuffer.iData`。`indexOffset` 告诉你从索引表第几个槽开始写，`vertexOffset` 告诉你要给局部编号加多少。第一枚写完后，第二枚从索引槽 6 开始，写入 `4,5,6,5,7,6`。如果写成 `0,1,2,1,3,2`，即使第二枚坐标完全正确，绘制也根本没引用它。

## 实验：故意把第二组基址归零

在本课目录运行[独立实验](src/main.ts)：

```powershell
deno run src/main.ts
```

```text
second: byte=144 x=40 u=0.5 green=0.502
correct: 4,5,6,5,7,6 x=40..60
missingBase: 0,1,2,1,3,2 x=0..20
```

程序建立共享的顶点数组与两段视图，按索引反查三角形的横向范围。正确路径的第二枚为 `40..60`；错误路径只漏加基址，范围就回到 `0..20`。还会打印第二枚首点的 UV 和颜色，证明顶点本身没有被擦掉。这里模拟数据寻址，不运行 GPU，也没有实现真实的空闲块分配器。

**Web 复验与练习。** 在 `fillBuffers` 观察两枚 Sprite 的 `bufferId`、`vertexOffset`、`indexOffset`。真实分配可能不连续；若第二枚从顶点 12 开始，索引槽仍从 6 开始，应该写什么？答案是 `12,13,14,13,15,14`，不是从 6 或 108 开始。只读数据，不要在业务脚本里依赖这些私有字段。

**面试追问：共享了缓冲区就一定合批吗？** 不一定。[commitComp](../../engine/3.8.7engine/cocos/2d/renderer/batcher-2d.ts#L429) 还比较数据哈希、材质对象和模板阶段等条件。共享存储解决的是地址与复用问题，能否连续提交还取决于渲染状态。

---

[课程首页](../README.md) · [全部课次](../课程大纲.md) · [上一课：41 换帧尺寸](../s41_sprite_frame/README.md) · [下一课：43 文字缓存](../s43_label_cache/README.md)
