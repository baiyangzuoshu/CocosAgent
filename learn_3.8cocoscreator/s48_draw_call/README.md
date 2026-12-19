# 第 48 课｜看见一个 DrawBatch，为什么还不能说画了一次？

> Creator 3.8.7 · WebPipeline / WebGL2 ｜ 从 UI 场景批次追到图形接口

悬赏榜中两枚奖章合成了一批。你在 `Batcher2D` 里数到一次入队，却在捕获里看见同一段索引画了两次。先别判定引擎重复绘制。一个批次描述**有什么可以画**，管线还要决定**由谁画、用哪个 Pass 画**。反过来，一批也可能一次都没画。

本课限定为 Web 自定义管线中带 UI 队列的路径、WebGL2 主命令缓冲、普通非实例化索引绘制。先在自己的运行环境确认管线和设备类型；换成其他管线、WebGL1 或原生后端，入口和计数位置要重新找。

## 第一站：把数据交给场景

从 [Root 的帧内顺序](../../engine/3.8.7engine/cocos/root.ts#L779) 倒着读：管线 `render(cameraList)` 之前已经调用了 Batcher 的 `update` 与 `uploadBuffers`。在 [Batcher2D.update](../../engine/3.8.7engine/cocos/2d/renderer/batcher-2d.ts#L273) 里，一棵 UI 根遍历结束后会收尾，普通批次配好描述符集，再经 `scene.addBatch(batch)` 放入渲染场景。上传缓冲与发出绘制请求不是同一件事。

点开 [DrawBatch2D.fillPasses](../../engine/3.8.7engine/cocos/2d/renderer/draw-batch.ts#L85)，注意内部遍历材质的多个 Pass，并为它们准备 Shader 变体。批次携带的 IA（InputAssembler）说明沿着哪组顶点、索引和范围取数据。比如 `firstIndex=6, indexCount=12`，是从第 6 个索引位置开始读 12 项，位置从 0 算起，不是从第 6 个字节开始。

## 第二站：相机和队列各筛一次

[场景标志包含 UI](../../engine/3.8.7engine/cocos/rendering/custom/web-pipeline.ts#L284)时，渲染图中会加入 `DRAW_2D` 节点。[执行器的分支](../../engine/3.8.7engine/cocos/rendering/custom/executor.ts#L1303) 将它交给 [_recordUI](../../engine/3.8.7engine/cocos/rendering/custom/executor.ts#L1188)。在这里停下来，给两层循环各记一个计数：

1. 外层取当前相机场景里的批次。若 `camera.visibility & batch.visFlags` 为零，跳过整批。
2. 内层按 `batch.shaders.length` 遍历，只有 `pass.phaseID` 与当前队列一致才继续。一个 UI Pass 加一个其他阶段的 Pass，不等于这里会画两次。

[recordCommand](../../engine/3.8.7engine/cocos/rendering/custom/web-pipeline-types.ts#L1025) 需要可用的 Shader 和 IA。取得管线状态对象后，它绑定状态、材质与局部描述符集、IA，最后才是 GFX 的 `cmdBuffer.draw(ia)`。同一批次若被不同相机各自的 UI 队列选中，还可能走多轮这样的筛选。

## 第三站：谁真正调用了 WebGL？

[WebGL2Device 选择命令缓冲实现](../../engine/3.8.7engine/cocos/gfx/webgl2/webgl2-device.ts#L537)。在 [WebGL2PrimaryCommandBuffer.draw](../../engine/3.8.7engine/cocos/gfx/webgl2/webgl2-primary-command-buffer.ts#L69) 的有效 RenderPass 内，必要时先绑定状态，再直接调用 `WebGL2CmdFuncDraw`，随后递增 `_numDrawCalls`。跟到[普通索引分支](../../engine/3.8.7engine/cocos/gfx/webgl2/webgl2-commands.ts#L2631)：索引数大于零时调用 `gl.drawElements`，字节偏移为 `firstIndex × indexBuffer.stride`。若是间接绘制、实例化或非索引数据，则是旁边的其他分支。

因此这里并非等到 [queue.submit](../../engine/3.8.7engine/cocos/gfx/webgl2/webgl2-queue.ts#L47) 才第一次执行这些 GL 调用。这个队列实现主要累计计数，[present](../../engine/3.8.7engine/cocos/gfx/webgl2/webgl2-device.ts#L288) 再把统计交给设备并清空队列计数。调用返回也不是 GPU 已完成绘制的证明。

## 遇到重复绘制，先排除两种假象

第一种假象来自索引偏移。捕获工具里两条记录都是从第十二个字节开始，并不证明它们指向同一批几何。不同索引缓冲的起点都可以是零，相同偏移落到不同对象上就是不同数据。至少把当前索引缓冲、索引类型、偏移和数量成组核对。即便这四项都相同，也要继续看顶点缓冲与渲染目标：一份数据可能先用于离屏纹理，再用于主画面。

第二种假象来自把不同相机的记录排成一列。假设主相机和小地图相机都能看到奖章层，两边各有一个匹配的绘制阶段。先保持材质不变，只在小地图相机的可见层里排除奖章。若第二次绘制消失，差异来自相机覆盖范围；若仍在，就回到同一相机的队列里核对每个 Pass 和阶段。这个测试比直接删掉一个材质 Pass 更容易解释，因为它没有同时改变主画面的效果。

最后，定位时可以打开统计面板，精确对数时应记录面板是否开启。[执行器绘制统计信息](../../engine/3.8.7engine/cocos/rendering/custom/executor.ts#L1211)也可能调用相同的命令录制函数。只按函数名称计数，连观察工具自己画的内容都会算进来。

## 实验：同一个输入，改一个条件

在本课目录运行[独立实验](src/main.ts)。每行依次为批次数、GFX draw 计数、普通 GL 索引调用数、各次字节偏移：

```powershell
deno run src/main.ts
```

```text
1 / 0 / 0 / -
1 / 1 / 1 / 12
1 / 2 / 2 / 12,12
1 / 1 / 0 / -
```

首行相机看不到这一层；第二行看得到，但只有一个 Pass 匹配；第三行两个都匹配。最后一行直接给后端模型喂空范围，展示两个计数的位置差异。正常 Sprite 的[批次收尾](../../engine/3.8.7engine/cocos/2d/renderer/batcher-2d.ts#L703)会先排除空范围，不能拿第四行解释一般场景的差值。模型假设状态有效，没有创建真实 WebGL 上下文。

**复验与排错。** 在同一帧记录相机、队列、批次序号和 IA 范围，沿以上三站核对。少画先查可见层和阶段，多画先查相机、Pass 与统计面板自己的绘制。不要拿全帧设备总数与某一个 UI 根的批次数硬对账。

**面试追问：** 两次绘制是否一定要上传两份顶点？不用。第三行两次请求引用同一段数据，变化的是 Pass。

**练习：** 将第二行的索引步长从 2 改为 4。参考答案：字节偏移变为 `6 × 4 = 24`，索引数量仍是 12，普通绘制次数仍是 1。

---

[课程首页](../README.md) · [全部课次](../课程大纲.md) · [上一课：47 混合与测试](../s47_blend_depth_stencil/README.md) · [下一课：49 相邻合批](../s49_sprite_batching/README.md)
