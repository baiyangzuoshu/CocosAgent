# 第 42 课｜Assembler 如何生成顶点、UV、颜色和索引数据

> Creator 3.8.7 · Web · Stage04 ｜ [LevelUp L042 原课](https://notes.yoyoufun.cn/002-cocos/进阶课程/04_Renderer/L042-Assembler如何生成顶点UV颜色和索引数据.html) · [2.4.15 同课](../../learn_2.4cocoscreator/s42_quad_buffer/README.md)

**本课目标：** 手算矩形的位置、UV、颜色和索引，按当前版本核对它们的组织方式，并比较父节点移动与逐个更新径向 Filled 的工作量。

## 同样数量的技能图标，为什么转动冷却扇区比平移可能更贵？

一组技能图标放在同一个父节点下，每帧只动父节点。另一组显示圆形冷却，在每个 Sprite 上改变 `fillRange`。两组材质相同，DrawCall 也接近，为什么第二组仍可能多做 CPU 工作？区别在于：前者可以保留原来的局部形状；后者连当前需要画出哪一部分都在变。

## 组装器收到什么，交出什么？

Assembler 将组件的类型、帧区域、尺寸、锚点、填充参数以及颜色等转换成 Renderer 能使用的几何。一个顶点不是屏幕上的一个像素，它需要说明三个问题：位置在哪里，纹理从哪里取样，颜色如何参与调制。索引另行记录三角形连接关系。组装器准备数据，不是用一次 JavaScript 调用“画一个像素”。

### 先手算一个 100×50 的矩形

不旋转、不缩放，锚点 `(ax,ay)`。左边是 `-100ax`，右边再加 100；下边是 `-50ay`，上边再加 50。锚点居中时，按绕边的纸面编号，四角依次为左下 `(-50,-25)`、右下 `(50,-25)`、右上 `(50,25)`、左上 `(-50,25)`。假定 UV 左下为零，完整区域可按 `(0,0)、(1,0)、(1,1)、(0,1)` 理解。用 `0,1,2` 和 `0,2,3` 画两三角形，只需四份顶点记录，因为对角线两端的数据全部相同。

**这不是照填引擎缓冲的顺序。** 在本版 Web 普通 Simple 中，按左下、右下、左上、右上排，连接方式也跟着变为 `0,1,2,1,3,2`。未翻转、未旋转、完整帧的左下 UV 在这个约定下是 `(0,1)`。换成图集后，需要使用帧本身的区域；移动图标不要求采样窗口一起移动。

### 源码跟读：数据片段和全局索引

[Sprite._flushAssembler](../../engine/3.8.7engine/cocos/2d/components/sprite.ts#L597)负责选择组装器，[Simple.createData](../../engine/3.8.7engine/cocos/2d/assembler/sprite/simple.ts#L37)申请四点六索引。[vfmtPosUvColor](../../engine/3.8.7engine/cocos/2d/renderer/vertex-format.ts#L64)把 xyz、uv、rgba 存为 9 个 Float32，共 36 字节。分别看[位置](../../engine/3.8.7engine/cocos/2d/assembler/sprite/simple.ts#L68)、[UV](../../engine/3.8.7engine/cocos/2d/assembler/sprite/simple.ts#L191)和[颜色](../../engine/3.8.7engine/cocos/2d/assembler/sprite/simple.ts#L206)的写入。这里的颜色是四个浮点分量，不能把旧版的一个打包整数当成红色槽。

[分配器](../../engine/3.8.7engine/cocos/2d/renderer/static-vb-accessor.ts#L200)为各自的顶点片段建立视图。[提交索引](../../engine/3.8.7engine/cocos/2d/assembler/sprite/simple.ts#L114)时编号要加全局 `vertexOffset`。假设前面刚好有一个矩形，本次从字节 144、顶点 4 开始。自己的数组下标仍能从 0 写，第二组索引却要写 `4,5,6,5,7,6`。

## 从一条 `fillRange` 追到几何变化

Simple 只需矩形，Sliced 要分出边角，Tiled 要处理重复单元。Filled 又分两类：水平条显示前一半时，右边界从 50 退到 0，U 也应由 1 缩到 0.5；径向进度则要找角度边界与矩形边的交点，决定哪些三角形被完整保留、裁掉或重新生成。改变颜色可能只改颜色槽，改变材质也不等于一定重建几何。

[fillRange setter](../../engine/3.8.7engine/cocos/2d/components/sprite.ts#L351)在 FILLED 且已有渲染数据时请求更新和刷新 UV。比较[水平条](../../engine/3.8.7engine/cocos/2d/assembler/sprite/bar-filled.ts#L68)与[径向组装器](../../engine/3.8.7engine/cocos/2d/assembler/sprite/radial-filled.ts#L261)：后者把起止范围换成角度，计算边界交点，再依据按角度生成的顶点数[调整缓冲范围](../../engine/3.8.7engine/cocos/2d/assembler/sprite/radial-filled.ts#L376)。

## AssemblerCostProbe：节点数不变，改变工作类型

在编辑器中建 `SimpleGroup`、`SlicedGroup`、`FilledGroup`，每组 100 个 Sprite，保持同一图集、材质与近似尺寸。先静止，接着只在父节点横轴上做振幅为 50 的正弦平移，再停下父级，只更新 100 个径向 Filled。最后把显示刷新率降到 20 Hz、10 Hz 比较。用公开组件调节，不直接改内部数组。

```ts
const wave = Math.sin(this.elapsed);
if (this.animateMove) this.movingRoot.setPosition(50 * wave, 0, 0);
if (this.animateFill) {
    for (const s of this.filledSprites) s.fillRange = (1 + wave) / 2;
}
```

这里 `elapsed` 是秒，移动根初始 y、z 为零。两开关分别测试。Web 中分列每轮的 CPU 时间、顶点和索引量、DrawCall 及视觉误差；比较前撤掉断点。

在本课目录运行[独立实验](src/main.ts)：

```powershell
deno run src/main.ts
```

```text
居中位置: -50,-25 | 50,-25 | -50,25 | 50,25
左下锚点范围: 0,0 → 100,50
首点UV=0,1 红=0.502 四顶点144字节
索引: 0,1,2,1,3,2 / 下一组4,5,6,5,7,6
平移父级写入: 60
100个冷却 60/20/10Hz: 6000/2000/1000
200个冷却 60/20/10Hz: 12000/4000/2000
```

前几行按本版格式组织顶点，颜色取红通道 128，归一化约 0.502。改为左下锚点后，几何分布从以原点居中变为 `[0,100] × [0,50]`。后半段假设 1 秒 60 帧，分别统计父级平移写入和每个冷却图标单独写入 `fillRange` 的次数。计数不是引擎耗时，也不是精确的顶点重建量；父级的一次写入仍然能使后代的世界顶点失效。

## 团战中 200 个技能一起冷却

计算仍按真实剩余时间，显示则先比较量化后的进度，仅更新重要、可见的单位。降到 10–20 Hz 能减少写入，但先检查接近零的最后一次展示和扇区跳动。若用 Shader 表达进度，要另测每个对象的参数是否拆批以及额外片元开销。不要通过永久缓存全部几何或直接修改私有数组规避失效条件。

## 练习与答案

- **概念：** 四个顶点为何用六个索引？**答案：** 每个三角形要三个编号，公共边的两个顶点被重复引用。
- **应用：** 不改坐标，只把四角设不同颜色，会发生什么？**答案：** 颜色是顶点输入；若程序传递并使用它，光栅化时插值可形成渐变，不必改变索引。
- **排错：** 减顶点后仍卡，能否排除 GPU？**答案：** 不能。还要核对覆盖面积、着色程序、采样、带宽与提交开销，先区分准备数据和绘制两段。

**小结：** 位置、UV、颜色和索引各有用途；进度变化可能重算几何，平移主要改变变换结果。下一课把固定图像换成文字，继续查几何从哪里来。

---

[课程首页](../README.md) · [全部课次](../课程大纲.md) · [上一课：41 精灵渲染数据](../s41_sprite_frame/README.md) · [下一课：43 文字刷新](../s43_label_cache/README.md)
