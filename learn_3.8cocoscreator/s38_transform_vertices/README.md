# 第 38 课｜只滑动榜单父节点，奖章的四个顶点是谁改的？

> Creator 3.8.7 · Web ｜ TransformBit、变化版本、Simple Sprite ｜ 世界顶点

悬赏榜向右平移 10，卡片上的奖章跟着走了。你在奖章的 `Sprite.spriteFrame` 和 `UITransform.width` 上打断点，一次也没有命中。更奇怪的是，业务脚本先读了一次奖章的 `worldMatrix`，到绘制时节点的矩阵已经不脏了。那组装器怎么知道缓存里的顶点还是旧的？

本课只追一个正常参与提交的 `SIMPLE` 类型 Sprite。没有旋转、斜切、遮罩和额外布局，初始世界原点 `(100,50)`，大小 `40×20`，锚点居中，`trim=true`。先写下两个答案：它的左下角在**局部空间**和**世界空间**各是多少？

## 同一份移动，留下两种记录

沿 [Node.setPosition](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L2422) 进入 [invalidateChildren](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L2279)。父节点的本地位置被改写，子节点自己的位置数值不必动，子树的世界结果却可能失效。这段代码用待处理节点数组向下传播，后代接收的位还会并入 `POSITION`，因为父级缩放或旋转同样可能让孩子的世界位置改变。已经标记过的部分有短路条件。

这里有两个不同的问题，不要都叫「脏了」。

- `_transformFlags` 回答「重新求世界变换还缺哪些计算」。读 [worldMatrix](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L1909) 会进入 [updateWorldTransform](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L2311)，从脏的祖先向下求值。只改平移时有专门分支。更新完的矩阵可以再读，不需要每次重算。
- [hasChangedFlags 与 flagChangedVersion](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L1991) 记录变化发生的版本。前者只在当前全局版本下返回相应位，后者能读出节点最近记录的版本。帧末 [resetHasChangedFlags](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L2947) 推进全局版本，不是把所有节点的矩阵都弄脏一次。版本也不是每次 setter 都自增一次的计数器。

因此，业务脚本把矩阵算好了，不等于消费这份矩阵的每个系统都同步过自己的缓存。

## 找到真正的写入点

[Simple.updateVertexData](../../engine/3.8.7engine/cocos/2d/assembler/sprite/simple.ts#L141) 保存的是局部矩形，本例左下角一直是 `(-20,-10)`。打开 [Simple.fillBuffers](../../engine/3.8.7engine/cocos/2d/assembler/sprite/simple.ts#L98)，注意它用的是一个「或」：

```ts
sprite._flagChangedVersion !== sprite.node.flagChangedVersion || renderData.vertDirty
```

节点的变化版本与 Sprite 上次写入时不同，**或者**几何数据被标脏，都要进入 [updateWorldVerts](../../engine/3.8.7engine/cocos/2d/assembler/sprite/simple.ts#L68)。它读世界矩阵，把四个局部点变换后写入 `chunk.vb` 的位置槽。本例是普通仿射变换，齐次分量为 1，原先的世界左下角 `(80,40)` 变成 `(90,40)`。随后清几何脏位、同步版本。条件不成立时位置可复用，但后面的六个索引仍要追加。

反方向也能证明两个条件缺一不可。保持节点不动，只把锚点从中心改到左下角。矩阵没变，局部左下角却成了 `(0,0)`。这次依靠 [尺寸和锚点监听](../../engine/3.8.7engine/cocos/2d/framework/ui-renderer.ts#L367) 触发几何更新，世界左下角应为 `(110,50)`。

## 再问一次：为什么不只看本帧变化位？

假设前一轮奖章留在活动树上，但因祖先透明而跳过收集。那一轮父级移动了，节点记录的版本从 7 变成 8，Sprite 却没机会把自己记下的 7 改掉。到下一轮重新可见，节点这一轮没有移动，读本帧变化位可能得到零。此时比较 7 和 8，仍能发现上次写入之后发生过变化。这才是从缓存使用者的角度提出问题。

## 实验：故意提前读矩阵

在本课目录运行[独立实验](src/main.ts)：

```powershell
deno run src/main.ts
```

```text
initial: matrixDirty=true rewrite=true corner=80,40 indices=6
move+read: matrixDirty=false rewrite=true corner=90,40 indices=6
still: matrixDirty=false rewrite=false corner=90,40 indices=6
anchor: matrixDirty=false rewrite=true corner=110,50 indices=6
returnAfterSkip: matrixDirty=true rewrite=true corner=115,50 indices=6
```

看 `move+read` 那一行：进入提交时 `matrixDirty=false`，但 `rewrite=true`。下一轮静止时 `rewrite=false`，索引数仍为 6；只改锚点又重写。最后再平移 5 并跳过一轮收集，`returnAfterSkip` 应在恢复提交时将左下角更新为 `(115,50)`。练习：把判断改成只检查矩阵脏位与 `vertDirty`，保留提前读取；断言应在平移后失败。删掉提前读取反而可能掩盖错误。

模型把祖先链压成一个平移量，每轮只收集一次，不模拟引擎完整脏位传播或真实显存。**Web 复验**时让榜单在 `update` 中移动并立即读取奖章世界位置。在 `fillBuffers` 设置条件断点，记录节点版本、Sprite 缓存版本和 `vertDirty`，再看写入前后的前三个浮点数。不要为观察「读取前」而在调试器里提前展开 `worldMatrix` getter。

**面试追问：奖章局部坐标没变，能否认定这一帧它的顶点无需更新？** 不能。局部坐标只说明第一份数据没变。这里缓存的是世界空间顶点，祖先变换也是输入；换成把局部顶点交给着色器的路径，还要重新确认缓存所处的空间。

---

[课程首页](../README.md) · [全部课次](../课程大纲.md) · [上一课：37 渲染入口](../s37_ui_render_flow/README.md) · [下一课：39 跨相机换算](../s39_coordinate_spaces/README.md)
