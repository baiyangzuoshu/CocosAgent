# 第 42 课｜Assembler 如何生成顶点、UV、颜色和索引数据

Creator 2.4.15 · Web · Stage04<br>
[LevelUp L042 原课](https://notes.yoyoufun.cn/002-cocos/进阶课程/04_Renderer/L042-Assembler如何生成顶点UV颜色和索引数据.html) · [3.8.7 同课](../../learn_3.8cocoscreator/s42_sprite_assembler/README.md)

> **关键点**　四个顶点用六个索引组成两个三角形。追加下一张图时，索引加的是顶点基址，不是字节偏移。

**本课目标：** 手算矩形的位置、UV、颜色和索引，按当前版本核对它们的组织方式，并比较父节点移动与逐个更新径向 Filled 的工作量。

[源码精读](#reading) · [实验结果](#lab) · [练习](#practice) · [源码定位](#sources)

## 同样数量的技能图标，为什么转动冷却扇区比平移可能更贵？

一组技能图标放在同一个父节点下，每帧只动父节点。另一组显示圆形冷却，在每个 Sprite 上改变 `fillRange`。

两组材质相同，DrawCall 也接近，为什么第二组仍可能多做 CPU 工作？区别在于：前者可以保留原来的局部形状；后者连当前需要画出哪一部分都在变。

## 组装器收到什么，交出什么？

Assembler 将组件的类型、帧区域、尺寸、锚点、填充参数以及颜色等转换成 Renderer 能使用的几何。

一个顶点不是屏幕上的一个像素，它需要说明三个问题：位置在哪里，纹理从哪里取样，颜色如何参与调制。索引另行记录三角形连接关系。

组装器准备数据，不是用一次 JavaScript 调用“画一个像素”。

### 先手算一个 100×50 的矩形

不旋转、不缩放，锚点 `(ax,ay)`。左边是 `-100ax`，右边再加 100；下边是 `-50ay`，上边再加 50。

锚点居中时，按绕边的纸面编号，四角依次为左下 `(-50,-25)`、右下 `(50,-25)`、右上 `(50,25)`、左上 `(-50,25)`。

假定 UV 左下为零，完整区域可按 `(0,0)、(1,0)、(1,1)、(0,1)` 理解。

用 `0,1,2` 和 `0,2,3` 画两三角形，只需四份顶点记录，因为对角线两端的数据全部相同。

**这不是照填引擎缓冲的顺序。** 在本版 Web 普通 Simple 中，按左下、右下、左上、右上排，连接方式也跟着变为 `0,1,2,1,3,2`。

![四个顶点编号：左下 0、右下 1、左上 2、右上 3。两个三角形共享连接 1 和 2 的边。](../../docs/cocos-creator-levelup/42.svg)

未翻转、未旋转、完整帧的左下 UV 在这个约定下是 `(0,1)`。换成图集后，需要使用帧本身的区域；移动图标不要求采样窗口一起移动。

### 源码跟读：一条记录不是五个任意浮点数

Assembler2D 的步长与顶点格式配合看：x、y、u、v 各占四字节，最后四个字节打包 RGBA，共 20 字节。

`RenderData` 为同一内存提供浮点与整数视图。对照 `Simple.updateUVs`、颜色更新和四边形索引初始化。

`fillBuffers` 复制顶点并补上基址。若前面正好有一个矩形，本次从顶点 4、字节 80 开始，后六个索引要写成 `4,5,6,5,7,6`。

第 5 个四字节槽用浮点视图看可能很怪，不能据此断言颜色错误。图形接口按属性格式读取归一化字节。

## 从一条 `fillRange` 追到几何变化

Simple 只需矩形，Sliced 要分出边角，Tiled 要处理重复单元。

Filled 又分两类：水平条显示前一半时，右边界从 50 退到 0，U 也应由 1 缩到 0.5；径向进度则要找角度边界与矩形边的交点，决定哪些三角形被完整保留、裁掉或重新生成。

改变颜色可能只改颜色槽，改变材质也不等于一定重建几何。

fillRange setter 在 FILLED 时标脏顶点。

对照水平条与径向组装器：后者归一化范围、换算弧度、更新边界与 UV，求起止射线交点，然后逐块生成三角形。

<a name="reading"></a>

### 源码精读：第二个图标的第一个索引，为什么是 4 而不是字节数？

**1. 先从格式算出四个顶点的字节数**<br>
[vertex-format.js:36–40](../../engine/2.4.15engine/cocos2d/core/renderer/webgl/vertex-format.js#L36-L40)

```js
var vfmtPosUvColor = new gfx.VertexFormat([
    { name: gfx.ATTR_POSITION, type: gfx.ATTR_TYPE_FLOAT32, num: 2 },
    { name: gfx.ATTR_UV0, type: gfx.ATTR_TYPE_FLOAT32, num: 2 },
    { name: gfx.ATTR_COLOR, type: gfx.ATTR_TYPE_UINT8, num: 4, normalize: true },
]);
```

位置和 UV 各有两个 Float32，颜色是四个归一化字节。一个顶点 `8 + 8 + 4 = 20` 字节，四个就是 80 字节。这个数只表示顶点数据的长度。

**2. 把矩形拆成两个三角形**<br>
[render-data.js:57–68](../../engine/2.4.15engine/cocos2d/core/renderer/webgl/render-data.js#L57-L68)

```js
initQuadIndices(indices) {
    let count = indices.length / 6;
    for (let i = 0, idx = 0; i < count; i++) {
        let vertextID = i * 4;
        indices[idx++] = vertextID;
        indices[idx++] = vertextID+1;
        indices[idx++] = vertextID+2;
        indices[idx++] = vertextID+1;
        indices[idx++] = vertextID+3;
        indices[idx++] = vertextID+2;
    }
}
```

代入 `i = 0`，得到 `0,1,2` 和 `1,3,2`。第二个三角形复用了 1 与 2。若同一份索引数据里还有下一个四边形，它的相对编号从 `i × 4` 开始。

**3. 区分索引写在哪和里面写什么**<br>
[assembler-2d.js:125–133](../../engine/2.4.15engine/cocos2d/core/renderer/assembler-2d.js#L125-L133)

```js
let ibuf = buffer._iData,
    indiceOffset = offsetInfo.indiceOffset,
    vertexId = offsetInfo.vertexOffset;
/** Since the update of indicesCout may occur before the update of iData.length, indicesCout does not always equal iData.length.
  * It may be greater than or less than iData.length.
  */
for (let i = 0, l = Math.min(this.indicesCount, iData.length); i < l; i++) {
    ibuf[indiceOffset++] = vertexId + iData[i];
}
```

索引游标决定写到索引数组的哪一格，顶点基址决定那一格引用哪个顶点。前面恰有一个矩形时，游标从 6 开始，基址却是 4，所以追加 `4,5,6,5,7,6`。

**4. 对照径向冷却为什么不能只搬四个角**<br>
[radial-filled.js:213–232](../../engine/2.4.15engine/cocos2d/core/renderer/webgl/assemblers/sprite/2d/radial-filled.js#L213-L232)

```js
updateVerts (sprite, fillStart, fillRange) {
    let fillEnd = fillStart + fillRange;

    let local = this._local;
    local.length = 0;

    let offset = 0;
    let floatsPerTriangle = 3 * this.floatsPerVert;
    for (let triangleIndex = 0; triangleIndex < 4; ++triangleIndex) {
        let triangle = _triangles[triangleIndex];
        if (!triangle) {
            continue;
        }
        //all in
        if (fillRange >= PI_2) {
            local.length = offset + floatsPerTriangle;
            this._generateTriangle(local, offset, _center, _vertPos[triangle[0]], _vertPos[triangle[1]]);
            offset += floatsPerTriangle;
            continue;
        }
```

径向路径重置临时几何，遍历四个候选三角区。即使填满整圈，也要对有效区生成三角形，未填满时还要比较起止角。改变 `fillRange` 与只改父平移不是同一种工作。

## AssemblerCostProbe：节点数不变，改变工作类型

在编辑器中建 `SimpleGroup`、`SlicedGroup`、`FilledGroup`，每组 100 个 Sprite，保持同一图集、材质与近似尺寸。

先静止，接着只在父节点横轴上做振幅为 50 的正弦平移，再停下父级，只更新 100 个径向 Filled。最后把显示刷新率降到 20 Hz、10 Hz 比较。

用公开组件调节，不直接改内部数组。

```ts
const wave = Math.sin(this.elapsed);
if (this.animateMove) this.movingRoot.x = 50 * wave;
if (this.animateFill) {
    for (const s of this.filledSprites) s.fillRange = (1 + wave) / 2;
}
```

这里 `elapsed` 是秒，移动根初始 y、z 为零。两开关分别测试。Web 中分列每轮的 CPU 时间、顶点和索引量、DrawCall 及视觉误差；比较前撤掉断点。

<a name="lab"></a>

在本课目录运行[独立实验](src/main.ts)：

```powershell
deno run src/main.ts
```

**模型结果**　每秒写入冷却进度的次数

| 图标数 | 60 Hz | 20 Hz | 10 Hz |
| --- | --- | --- | --- |
| 100 | 6,000 | 2,000 | 1,000 |
| 200 | 12,000 | 4,000 | 2,000 |

在本版模型中，四个顶点共占 80 字节，索引另计。

<details>
<summary>展开完整运行日志</summary>

```text
居中位置: -50,-25 | 50,-25 | -50,25 | 50,25
左下锚点范围: 0,0 → 100,50
首点UV=0,1 红=0.502 四顶点80字节
索引: 0,1,2,1,3,2 / 下一组4,5,6,5,7,6
平移父级写入: 60
100个冷却 60/20/10Hz: 6000/2000/1000
200个冷却 60/20/10Hz: 12000/4000/2000
```

</details>

**日志读法：** 前几行按本版格式组织顶点，颜色取红通道 128，归一化约 0.502。改为左下锚点后，几何分布从以原点居中变为 `[0,100] × [0,50]`。

后半段假设 1 秒 60 帧，分别统计父级平移写入和每个冷却图标单独写入 `fillRange` 的次数。

计数不是引擎耗时，也不是精确的顶点重建量；父级的一次写入仍然能使后代的世界顶点失效。

## 团战中 200 个技能一起冷却

计算仍按真实剩余时间，显示则先比较量化后的进度，仅更新重要、可见的单位。降到 10–20 Hz 能减少写入，但先检查接近零的最后一次展示和扇区跳动。

若用 Shader 表达进度，要另测每个对象的参数是否拆批以及额外片元开销。不要通过永久缓存全部几何或直接修改私有数组规避失效条件。

<a name="practice"></a>

## 练习

1. **概念：** 四个顶点为何用六个索引？
2. **应用：** 不改坐标，只把四角设不同颜色，会发生什么？
3. **排错：** 减顶点后仍卡，能否排除 GPU？

<details>
<summary>展开参考答案</summary>

1. 每个三角形要三个编号，公共边的两个顶点被重复引用。
2. 颜色是顶点输入；若程序传递并使用它，光栅化时插值可形成渐变，不必改变索引。
3. 不能。还要核对覆盖面积、着色程序、采样、带宽与提交开销，先区分准备数据和绘制两段。

</details>

<a name="sources"></a>

## 源码定位

<details>
<summary>按讲解顺序查阅 · 12 处源码</summary>

**组装器收到什么，交出什么？**

- Assembler2D 的步长　[assembler-2d.js:156](../../engine/2.4.15engine/cocos2d/core/renderer/assembler-2d.js#L156)
- 顶点格式　[vertex-format.js:36](../../engine/2.4.15engine/cocos2d/core/renderer/webgl/vertex-format.js#L36)
- RenderData　[render-data.js:30](../../engine/2.4.15engine/cocos2d/core/renderer/webgl/render-data.js#L30)
- Simple.updateUVs　[simple.js:39](../../engine/2.4.15engine/cocos2d/core/renderer/webgl/assemblers/sprite/2d/simple.js#L39)
- 颜色更新　[assembler-2d.js:29](../../engine/2.4.15engine/cocos2d/core/renderer/assembler-2d.js#L29)
- 四边形索引初始化　[render-data.js:57](../../engine/2.4.15engine/cocos2d/core/renderer/webgl/render-data.js#L57)
- fillBuffers　[assembler-2d.js:100](../../engine/2.4.15engine/cocos2d/core/renderer/assembler-2d.js#L100)
- 图形接口　[device.js:500](../../engine/2.4.15engine/cocos2d/renderer/gfx/device.js#L500)

**从一条 `fillRange` 追到几何变化**

- fillRange setter　[CCSprite.js:328](../../engine/2.4.15engine/cocos2d/core/components/CCSprite.js#L328)
- 水平条　[bar-filled.js:58](../../engine/2.4.15engine/cocos2d/core/renderer/webgl/assemblers/sprite/2d/bar-filled.js#L58)
- 径向组装器　[radial-filled.js:178](../../engine/2.4.15engine/cocos2d/core/renderer/webgl/assemblers/sprite/2d/radial-filled.js#L178)
- 逐块生成三角形　[radial-filled.js:213](../../engine/2.4.15engine/cocos2d/core/renderer/webgl/assemblers/sprite/2d/radial-filled.js#L213)

</details>

## 本课小结

位置、UV、颜色和索引各有用途；进度变化可能重算几何，平移主要改变变换结果。下一课把固定图像换成文字，继续查几何从哪里来。

---

[上一课：41 精灵渲染数据](../s41_sprite_size/README.md)　·　[下一课：43 文字刷新](../s43_label_refresh/README.md)

[课程首页](../README.md)　·　[全部课次](../课程大纲.md)
