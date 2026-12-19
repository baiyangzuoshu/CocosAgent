# 第 37 课｜Cocos Creator 3.8.7 渲染流程总览

> Creator 3.8.7 · Web · Stage04 ｜ [LevelUp L037 原课：Cocos 2.x 渲染流程总览](https://notes.yoyoufun.cn/002-cocos/进阶课程/04_Renderer/L037-Cocos2x渲染流程总览.html) · [2.4.15 同课](../../learn_2.4cocoscreator/s37_render_flow/README.md)

**本课目标：** 从排行榜的 100 次文字赋值追到像素，分别找出 CPU 更新、绘制提交和 GPU 执行的证据。

## 只更新战力数字，为什么排行榜卡了一帧？

服务器推送了一批战力。排行榜已经打开，100 个 Item 的头像、排名和位置都没动，脚本只把每个 `player.power` 转成字符串交给 `powerLabel`。这段循环很快结束，画面却顿了一下。要是把计时器只放在循环两端，漏掉了什么？

先接上前三阶段：Node 和组件持有状态，帧循环决定消费时机，加载系统交付纹理、字体与帧。现在再看一次绘制的五层工作：**场景状态 → 渲染组件 → 组装器与 RenderData → 批次和绘制 → GPU 与目标像素**。若 UI 最终没有绘制，也不能据此抹掉前面已经做完的工作。

## 哪一层知道要画什么？

拿 `StartButton` 作对照。空节点可以移动，挂上 Button 可以负责交互，业务脚本决定何时开始游戏；这些都不能替 Sprite 指定采样区域。Sprite 消费帧、尺寸、颜色等信息。Label 还要解释文字、样式和可用宽度。对排行榜而言，改成更宽的数字可能先要求重新排版、产生新字形，再因尺寸改变触发父 Layout。一百次赋值不一定要做一百次这些工作，但下游不在业务循环中结束。

沿 [Label.string](../../engine/3.8.7engine/cocos/2d/components/label.ts#L222) 查看：规范化后的文本与旧值相同就返回，不同才继续标脏。[UIRendererManager](../../engine/3.8.7engine/cocos/2d/framework/ui-renderer-manager.ts#L58) 按当前处理版本去重。同一帧连续写几次战力，可能只准备最后一种结果，但每次写前的 `String(...)` 都已执行。普通 Web 的 [TTF 路径](../../engine/3.8.7engine/cocos/2d/assembler/label/ttfUtils.ts#L114)才处理字体、尺寸与绘制输入。

## 数据为什么不是写一次就画一次？

不要照搬 RenderFlow 的节点位。读 [Director.tick](../../engine/3.8.7engine/cocos/game/director.ts#L767)，绘制前先让管理器处理脏组件，再进 [Root.frameMove 的内部步骤](../../engine/3.8.7engine/cocos/root.ts#L756)。[组件更新](../../engine/3.8.7engine/cocos/2d/framework/ui-renderer.ts#L471)让组装器准备数据、保存是否可绘制；有管线和相机时，[Batcher2D](../../engine/3.8.7engine/cocos/2d/renderer/batcher-2d.ts#L273)仍然沿登记的渲染根遍历。静止组件也能提交，不是只画这帧变脏的那几项。

[Simple](../../engine/3.8.7engine/cocos/2d/assembler/sprite/simple.ts#L52) 准备 UV 与局部矩形，提交时还可能改写世界位置、追加索引。[commitComp](../../engine/3.8.7engine/cocos/2d/renderer/batcher-2d.ts#L429)组织连续几何。选用带 UI 阶段的 WebPipeline，[执行器](../../engine/3.8.7engine/cocos/rendering/custom/executor.ts#L1188)检查层和 Pass 阶段；沿[记录命令](../../engine/3.8.7engine/cocos/rendering/custom/web-pipeline-types.ts#L1025)到[普通 WebGL2 索引绘制](../../engine/3.8.7engine/cocos/gfx/webgl2/webgl2-commands.ts#L2631)。其他管线或原生后端需另查。

| 单独改变 | 先核对什么 | 反例 |
| --- | --- | --- |
| `node.setPosition` | 局部位置与世界顶点 | 不需换纹理 |
| `sprite.color` | [组件调色](../../engine/3.8.7engine/cocos/2d/framework/ui-renderer.ts#L546)与颜色槽 | 本版不靠旧的 `node.color` |
| `sprite.spriteFrame` | 帧、UV、UI 尺寸及底层纹理 | 同页切图未必拆批 |
| `label.string` | 内容、字体缓存、排版、布局与几何 | 相同文本可早退，但业务拼接已完成 |

## 提交了，还缺哪一步？

顶点程序先输出裁剪空间位置，三角形经光栅化产生候选片元。片元程序采样、计算颜色，测试和混合决定最终写进目标的值；后续绘制还可能覆盖它。因而要分开量：CPU 准备数据看矩阵、文字、布局与几何调用栈；CPU 与驱动提交看缓冲、材质切换、DrawCall；GPU 执行另看覆盖、采样、带宽和设备计时。提交函数返回并不证明屏幕已经更新。

## RenderFlowProbe：每次只动一种输入

在编辑器里给 `Canvas` 添加 `MoveGroup`、`ColorGroup`、`LabelGroup` 和组外的 `ControlPanel`。前两组各放 100 个同图集 Sprite，末组放 100 个同样式 Label。每轮只激活待测组，先记该组静止基线；在同一包、分辨率和设备各重复三次，记录 CPU Frame、DrawCall、帧时间与可用的 GPU 计时。模式 1 用 `100 × sin(t)` 移父级，模式 2 把绿色和蓝色通道设为 `floor(127 × (1 + sin(t)))`，模式 3 逐帧显示累计时间，模式 4 仅在整数秒变化时写。移动用 `moveGroup.setPosition(x, y, z)` 保留原 y、z；调色给每个 Sprite 的 `color` 赋 `new Color(255, g, g)`。

在本课目录运行[独立实验](src/main.ts)：

```powershell
deno run src/main.ts
```

```text
0: 0 / 0 / 0 / 0 / 120
1: 120 / 11900 / 0 / 0 / 120
2: 12000 / 0 / 9000 / 0 / 120
3: 12000 / 0 / 0 / 12000 / 120
4: 200 / 0 / 0 / 200 / 120
```

实验用 `0 ≤ t < 2` 的 120 个等距样本，不计初始化。列依次是业务写入、受移动影响的 Sprite 次数、实际调色差异、文字差异和简化绘制次数。计时组初始空串，调色组从白色开始。把同组组件按一个非空批次、一个可见相机和一个匹配 Pass 计。这是故意固定提交条件的反例，不是对真实字体纹理、批次或帧耗时的预测。

## 战力滚动一秒，先改哪里？

如果 DrawCall 平稳但 CPU 上升，先冻结数字动画，保留相同的可见列表；再分别固定数字栏宽度、减少显示刷新、只刷新视口附近 Item，观察文字与布局调用。插值仍可高频计算，动画结束立即停止无用更新。画面不变先核对写入、激活和相机；批次变化先比较边界两侧的纹理、材质与遮罩。

## 练习与答案

- **概念：** 100 节点能推导出 100 次绘制吗？**答案：** 空节点可以没有绘制，连续图元可能合批，多 Pass 或多镜头又可能重复绘制。
- **应用：** 同帧改位置、调色、换图，只查位置脏标记够吗？**答案：** 不够，还要核对颜色、UV、尺寸和绑定的纹理。
- **排错：** DrawCall 从 50 降到 10，帧时间没变怎么办？**答案：** 分三轮分别冻结文字与 Layout、缩小透明覆盖、预热纹理解码和上传。只在某一轮改善，就沿对应的时间线再验证，不凭次数给 GPU 定责。

**小结：** 先找谁使缓存失效，再查谁准备数据、谁提交、谁处理像素。下一课只动一个父节点，追踪 Transform Dirty 如何改变后代的世界矩阵。

---

[课程首页](../README.md) · [全部课次](../课程大纲.md) · [上一课：36 资源全程复盘](../s36_board_teardown/README.md) · [下一课：38 变换与顶点](../s38_transform_vertices/README.md)
