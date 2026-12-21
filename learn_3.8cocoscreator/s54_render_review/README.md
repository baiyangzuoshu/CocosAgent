# 第 54 课｜阶段复习：一次 UI 修改如何经过 Renderer 到达 GPU

Creator 3.8.7 · Web / WebGL2 · Stage04<br>
[LevelUp L054 原课](https://notes.yoyoufun.cn/002-cocos/进阶课程/04_Renderer/L054-Stage04阶段复习一次UI修改如何经过Renderer到达GPU.html) · [2.4.15 同课](../../learn_2.4cocoscreator/s54_claim_render_lab/README.md)

> **复习要点**　先追按钮的颜色如何写入顶点，再看批次、相机与混合。没看到新颜色，不一定是点击没有触发。

**本课目标：** 复盘第 37–53 课。先解释点击按钮后变红的完整数据流，再用 RendererLab 分离几何更新、提交与像素开销，交出能用反例检验的阶段报告。

[源码精读](#reading) · [实验结果](#lab) · [练习](#practice) · [源码定位](#sources)

## 点击按钮后变红，从回调到屏幕之间究竟发生了什么？

先让白色按钮背景变红，再只把按钮标题变红。为什么它们可能走不同的更新路径？同一帧连写三次会不会多画三次？

若屏幕没变，是点击没触发、顶点没更新、相机没选中，还是程序没有消费颜色？先把断点分成四层，不要一上来就改 Shader。

![点击改变按钮颜色后，颜色进入顶点，只有通过相机和渲染状态筛选的绘制才可能改变像素。](../../docs/cocos-creator-levelup/54-38.svg)

## 阶段知识树：每层该留下什么证据

- **场景与变换（37–40）**：节点和组件状态、本地与世界矩阵、相机、可见范围、视口和顺序。

- **CPU 渲染数据（41–43）**：SpriteFrame 的纹理区域、Label 的文字来源、RenderData 与 Assembler，最终检查位置、UV、颜色和索引。

- **材质与提交（44–51）**：Effect、Technique、Pass、程序变体、Sampler、纹理格式、混合和深度模板、批次边界与设备绘制。

- **特殊组件与像素（52–53）**：特殊几何与模板、动画模拟、光栅化后覆盖的点数、采样和混合带宽。

## 四个贯穿问题

### 一、改色之后，谁真正写入像素？

1. 在 Button 抬起确认按压有效，只接一个业务入口。

   本版写背景组件 `background.color = new Color(255, 0, 0, 255)`，不是写 Node 颜色。

   `UIRenderer.color` 相等直接返回，不同才复制并触发更新。

2. `_updateColor` 标记级联颜色并通知已有组装器；`Simple.updateColor` 向四个顶点写浮点 RGBA。

   若当前已初始化，**同帧从白色依次写红、绿、蓝**就可能发生 12 次顶点颜色写入，即使最终只画蓝色。不要按旧版一次 RenderFlow 消费标志来估算。

   再试黄色，核对纹理调制是否保留了所需通道。

3. 普通 commitComp 比较数据哈希、零值、材质引用和模板阶段，再让组装器追加索引。

   非空范围收尾后，含 UI 队列的 WebPipeline 由执行器按可见层与 Pass 阶段筛选，绑定状态、描述符和 IA 才发出命令。

   WebGL2 主命令缓冲的普通索引分支按步长转字节偏移。

4. 看内建顶点程序，对于已写世界位置、不启用 `USE_LOCAL` 的普通路径，只需视图投影，不要重复乘世界矩阵。

   光栅化插值 UV 和颜色，片元程序按宏采样、变灰、乘色和测试；满足模板深度条件后按 Pass 混合规则写目标。

标题属于另一个渲染组件。改它的 `Label.color` 时，`Label._updateColor` 调用基类后还请求渲染数据更新；换文字也可能影响测量、缓存和布局。

不能给所有文字套用 Simple 的四顶点模型。

<a name="reading"></a>

### 源码精读：同帧红、绿、蓝三次写入，为什么只画一次却改了十二个顶点颜色？

**1. 从背景组件的 setter 进入**<br>
[ui-renderer.ts:194–204](../../engine/3.8.7engine/cocos/2d/framework/ui-renderer.ts#L194-L204)

```ts
set color (value) {
    if (this._color.equals(value)) {
        return;
    }
    this._color.set(value);
    this._updateColor();
    if (EDITOR) {
        const clone = this._color.clone();
        this.node.emit(NodeEventType.COLOR_CHANGED, clone);
    }
}
```

写的是背景 Sprite 的颜色。只有相等才早退，从白到红、到绿、到蓝，每次都先复制新颜色，再直接调用 `_updateColor`。

**2. 标脏之外还有一次直接调用**<br>
[ui-renderer.ts:546–559](../../engine/3.8.7engine/cocos/2d/framework/ui-renderer.ts#L546-L559)

```ts
protected _updateColor (): void {
    this.node._uiProps.colorDirty = true;
    this.setEntityColorDirty(true);
    this.setEntityColor(this._color);

    const assembler = this._assembler;
    if (assembler) {
        if (assembler.updateColor) {
            assembler.updateColor(this);
        }
        // Need update rendFlag when opacity changes from 0 to !0 or 0 to !0
        const renderFlag = this._renderFlag;
        this._renderFlag = this._canRender();
        this.setEntityEnabled(this._renderFlag);
```

这里既设置级联颜色标志，也会在已有组装器且支持更新时直接调用 `assembler.updateColor(this)`。若只看到第一行的脏标记，就会误判三次修改都推迟到绘制前才处理。

**3. 按循环次数而不是分量数记账**<br>
[simple.ts:206–222](../../engine/3.8.7engine/cocos/2d/assembler/sprite/simple.ts#L206-L222)

```ts
updateColor (sprite: Sprite): void {
    const renderData = sprite.renderData;
    if (!renderData) return;
    const vData = renderData.chunk.vb;
    let colorOffset = 5;
    const color = sprite.color;
    const colorR = color.r / 255;
    const colorG = color.g / 255;
    const colorB = color.b / 255;
    const colorA = color.a / 255;
    for (let i = 0; i < 4; i++, colorOffset += renderData.floatStride) {
        vData[colorOffset] = colorR;
        vData[colorOffset + 1] = colorG;
        vData[colorOffset + 2] = colorB;
        vData[colorOffset + 3] = colorA;
    }
}
```

已有渲染数据时，从偏移 5 起写归一化 RGBA，每轮跨一个顶点步长。一次处理四个角，三次就是 12 次顶点颜色写入；四个分量不是四条绘制命令。

**4. 为什么颜色有效，背景却没变？**<br>
[executor.ts:1190–1197](../../engine/3.8.7engine/cocos/rendering/custom/executor.ts#L1190-L1197)

```ts
for (let i = 0; i < batches.length; i++) {
    const batch = batches[i];
    let visible = false;
    if (this.camera!.visibility & batch.visFlags) {
        visible = true;
    }

    if (!visible) continue;
```

提交的批次还要通过相机可见位检查。若两者没有交集，后续记录命令的部分就被跳过。已写顶点不能保证屏幕上一定出现按钮。

**5. 最后的蓝色如何参与片元结果？**<br>
[builtin-sprite.effect:76–90](../../engine/3.8.7engine/editor/assets/effects/for2d/builtin-sprite.effect#L76-L90)

```glsl
vec4 frag () {
  vec4 o = vec4(1, 1, 1, 1);

  #if USE_TEXTURE
    o *= CCSampleWithAlphaSeparated(cc_spriteTexture, uv0);
    #if IS_GRAY
      float gray  = 0.2126 * o.r + 0.7152 * o.g + 0.0722 * o.b;
      o.r = o.g = o.b = gray;
    #endif
  #endif

  o *= color;
  ALPHA_TEST(o);
  return o;
}
```

普通纹理路径先取样，再把输出乘插值颜色。最终只提交末态，就只看到蓝色参与这一轮调制；后面还要经过测试和混合。模型里的像素结果不等于把背景无条件改成纯蓝。

### 二、按钮向右移动 10，哪些数据跟着变？

取出 `const p = button.node.position` 后用 `button.node.setPosition(p.x + 10, p.y, p.z)`。

从 `setPosition` 看后代失效与更新世界矩阵，再到 `Simple.fillBuffers` 核对变换版本和脏位。

父级旋转与缩放会改变这 10 个局部单位的世界方向与长度。

用 `UITransform.convertToWorldSpaceAR` 转到世界，源相机转屏幕，再按目标 UI 相机与父级算局部坐标；不要把屏幕像素直接交给 `setPosition`。

若父级是 Dialog，孩子的本地坐标没改，世界位置照样可能整体移动；再查有无 Layout 在之后写回。

### 三、改了按钮，DrawCall 为什么上升？

先找第一对本来连续、现在分开的提交。分别核实换帧是否换了纹理、是否引入材质实例或变体、是否进入模板、顺序和缓冲是否改变。再比较相机和匹配 Pass 数。

不要把同一次点击引起的切图、改色和特效同时算在颜色头上。

### 四、DrawCall 不高，为什么仍然卡？

分开看 CPU 主线程和设备端。先保持脚本和提交顺序，缩小透明矩形；恢复后降低实际目标尺寸；再单独简化片元程序。

若只有这些条件能改变曲线，优先查 Overdraw、Fill Rate、采样和带宽。没有 GPU 工具就写成待验证解释。

## 闭卷自测：给 Dialog 找五处断点

在 `Canvas/Dialog` 下排列 `SemiTransparentMask`、`PanelBackground`、`Icon`、`MessageLabel`、`ConfirmButton`。

遮暗用的黑色 Sprite 与写 Stencil 的 Mask 不是同一种东西。

1. `MessageLabel.string` 改动后除了写字符串还有什么？
2. 只移动 Dialog，Icon 需不需要新的世界位置？
3. 真正的 Mask 为什么可能增加批次？
4. 命令不多而 GPU 很慢，先改哪个变量？
5. ConfirmButton 切到另一页图集，哪些量可能变？

<details>
<summary>展开参考答案</summary>

1. 查文字测量、排版、字形缓存、渲染数据，字体页变化时还会牵涉分批。
2. 需要。子级依赖父级的世界矩阵；先区分脏标记与实际重算。
3. 清理、写入、测试和恢复模板会改变上下文，有时还要绘制额外几何。
4. 固定逻辑先缩小覆盖区域，再分别测分辨率和程序复杂度。
5. 纹理绑定和 UV 会变，尺寸策略也可能引起布局；是否多画取决于前后提交。

</details>

## 阶段综合实验：RendererLab

在编辑器中创建测试场景，资源、材质和组件都由编辑器配置。不要手改场景、Prefab、`.meta` 或生成文件。

控制面板放在被测树之外，先关所有测试层，单独记录控制区的基准开销。

- **`StaticLayer`**　100 个同 Atlas Sprite。统一材质、层、缓冲条件，无遮挡。

- **`DynamicLayer`**　100 个 Filled Sprite 和 50 个 Dynamic Label。静止、仅填充、每秒改字、每帧改字。

- **`SpecialLayer`**　Mask、Graphics、Particle。三个子组分别可开关。

- **`OverdrawLayer`**　6 个全屏半透明 Sprite。同页同材质，可切 1、3、6 层。

- **`ControlPanel`**　选择测试层、刷新模式和特效。不随被测节点关闭。

**项目探针。** 在同版本测试工程里创建 `RendererLab.ts` 并挂在 `ControlPanel`，按上面列出的顺序绑定四层。

再绑定 DynamicLayer 的 100 个进度条和 50 个标题、OverdrawLayer 的六张图。

控制按钮用 Inspector 事件的自定义参数传入 `层号:模式`，都从 0 起算；例如 `1:2` 是逐帧填充与逐秒改字，`3:6` 是六个全屏层，`-1:0` 只留控制区。

切换时重置输入，记录时排除重置帧。下面是 Creator 工程代码，不是 Deno 主程序。

<details>
<summary>展开工程脚本 · TypeScript（41 行）</summary>

```ts
import { _decorator, Component, Node, Sprite, Label } from 'cc';
const { ccclass, property } = _decorator;

@ccclass('RendererLab')
export class RendererLab extends Component {
    @property([Node]) layers: Node[] = [];
    @property([Sprite]) bars: Sprite[] = [];
    @property([Label]) labels: Label[] = [];
    @property([Node]) covers: Node[] = [];
    private mode = 0;
    private elapsed = 0;
    private frame = 0;

    select(_event: unknown, command: string) {
        const [index, value] = command.split(':').map(Number);
        this.layers.forEach((node, i) => { node.active = index === i; });
        this.mode = index === 1 ? value : 0;
        this.elapsed = this.frame = 0;
        if (index === 1) {
            for (const bar of this.bars) bar.fillRange = 0.5;
            for (const label of this.labels) label.string = '-';
        }
        if (index === 3) {
            this.covers.forEach((node, i) => { node.active = i < value; });
        }
    }

    update(dt: number) {
        if (!this.mode) return;
        const t = this.elapsed;
        this.elapsed += dt;
        const n = this.frame++;
        const range = 0.5 + Math.sin(t) * 0.5;
        for (const bar of this.bars) bar.fillRange = range;
        if (this.mode === 1) return;
        const word = String(this.mode === 2 ? Math.floor(t) : n);
        for (const label of this.labels) {
            if (label.string !== word) label.string = word;
        }
    }
}
```

</details>

沿 Filled 的 fillRange 确认类型为 FILLED 且存在渲染数据时请求更新并刷新 UV。把赋值次数、数据更新和缓冲上传分别计数。

### 六轮实验：每次恢复基线

- **1. 基线**　只开 StaticLayer，保存截图和实际纹理、材质。

  记设备、目标尺寸、FPS、Frame Time、DrawCall，并分开冷帧和热帧。

- **2. Transform**　父节点平移 10；恢复后给每个孩子分别加 10。

  比较脚本写入数、世界矩阵与顶点变化范围，确认最终位置等价。

- **3. RenderData**　只开 DynamicLayer，依次跑模式 0、1、2、3。

  在节点数不变时，分开记填充写入、真实改字、排版与上传。

- **4. 批次**　第 50 个普通图标改用独立纹理，分别移到首、中、尾，再恢复。

  数前后状态边界；另做独立材质对照，不要同时换两项。

- **5. 特殊组件**　各自启用一层 Mask、动态折线、粒子。

  分别查状态恢复、路径扩展和模拟及覆盖，不用节点数排名。

- **6. Overdraw**　1080p 下启用 1、3、6 层，再试半宽高或缩小覆盖。

  检查提交近似不变时，帧间隔是否跟像素量改变。

### 可运行的缩小模型

<a name="lab"></a>

在本课目录运行[独立实验](src/main.ts)。按钮取同色四顶点，固定纹理样点 `(200,100,80)`、Alpha 0.5、背景 `(20,20,20)`。

普通单相机单 Pass，无遮挡且保持其他状态一致。模型中的“画”是通过筛选的模拟绘制数，不是设备实测。

```powershell
deno run src/main.ts
```

**模型结果**　同一帧中写入颜色和最终出图的关系

| 操作 | 顶点写入 | 模拟绘制 |
| --- | --- | --- |
| 只写红 | 4 | 1 |
| 连续红绿蓝 | 12 | 1 |
| 写红但相机排除 | 4 | 0 |

<details>
<summary>展开完整运行日志</summary>

```text
按钮写顶点/画/像素：4/1/110,10,10 | 12/1/10,10,50 | 4/0/20,20,20
StaticLayer：100 图 / 600 索引 / 1 段
Transform 写入/世界位置变化：1/100 对 100/100
DynamicLayer 填充写入/改字：0/0 12000/0 12000/100 12000/6000
第 50 张独立图首/中/尾：2/3/2
SpecialLayer 进出/线段命令/粒子覆盖：2/100/25600
OverdrawLayer 一/三/六层/六层半边长：2073600/6220800/12441600/3110400
```

</details>

**日志读法**

- 第一行依次是只写红、连续红绿蓝、只写红却被相机排除。第一组混合红通道为 `200 × 0.5 + 20 × 0.5 = 110`，最后一组即使写了顶点也只剩背景。

- 模型只做平移。两次实验的最终世界位置逐项相同，一次写父节点不代表只有一项世界位置更新。

- 模拟 60 Hz 的 120 帧，时间从 0 到不足 2 秒，50 个 Label 初始为空。

  模式 2 先显示 0 再显示 1，各改 50 次；模式 3 每帧换成新帧号。只计赋值与改字，不假装进行了文字栅格化。

- 特殊组件三列分别为一次进入加退出、100 个 `lineTo`、100 粒 16×16 四边形的总面积。最后一行只算测试层覆盖，不代表执行了真实 GPU 采样。

## 真实故障推演：排行榜打开卡一帧，滚动时又一直掉帧

把录制拆成两个窗口。**打开时**找图集读取与首次上传、200 个 Item 的 `instantiate`、首次字形及全量 Layout。

先只创建首屏、分批补齐，再分别预热实际需要的字形和纹理，检查尖峰是否只是后移。

**滚动时**看常驻 200 项是否都跟着 Content 改变世界位置，有没有每帧查询世界包围盒、排名文字动画和每项圆形裁剪。

比较虚拟列表、固定尺寸、降低更新频率和替代裁剪方案。两次验收分开报告，不能用一个平均 FPS 遮住首帧。

## 故障定位与易错清单

- **不显示**　先查活动层级、组件、帧、世界位置、视口、`Node.layer` 与相机 `visibility`。

  常见误判：看到颜色变化就认为已提交。

- **顺序或边缘异常**　先查兄弟顺序、相机清除、透明与深度、模板、预乘、过滤和 UV。

  常见误判：把所有问题都归给着色器。

- **主线程高**　先查Transform、Label、Layout、动态路径、骨骼和粒子。

  常见误判：一次脚本写入只影响一个顶点。

- **绘制请求多**　先查相邻状态、模板、程序、缓冲和相机。

  常见误判：图集相同就能任意重排。

- **GPU 慢**　先查实际覆盖、采样、片元复杂度和目标带宽。

  常见误判：DrawCall 低就能排除渲染。

<a name="practice"></a>

## 面试追问与综合练习

1. **概念：** Node 为什么不是一次绘制？
2. **应用：** 100 个同页图标之间各插动态 Label，值得重排吗？
3. **应用：** 两个三角形为什么可能拖慢 GPU？
4. **排错：** 父动画引发大量更新，要全拆成独立世界节点吗？
5. **排错：** 动态合图降低稳定绘制却让首开更慢，如何决策？

<details>
<summary>展开参考答案</summary>

1. 它组织层级和变换，组件提供显示语义，SpriteFrame 描述纹理区域，Assembler 把数据组织成几何，材质的 Pass 选择程序与状态。

   可见命令与节点没有一一对应关系。

2. 先核实字体页和实际边界；只在遮挡、复用和绑定不被破坏的范围合并连续区间，再比较 CPU 排版、绘制与截图。
3. 整屏覆盖叠加多次采样与混合，三角形少不代表片元少。先做第六轮。
4. 先缩小动态子树和世界查询范围，扁平化可能引入更多同步与布局成本。

5. 用用户停留时间、首开峰值和驻留内存对比静态页与分帧预热。UI 根本不出现时则先按“不显示”一项检查可见性，不能只换 Shader。

</details>

## 阶段验收与版本边界

合格记录含四件事：① 从点击到目标像素的一条调用链，含更新时点；② 一个本地、世界、屏幕、UI 本地的换算例和相机排除证据；③ 一份纹理预算（例如 2048² RGBA8 基础级 16 MiB）及一次能复原的拆批对照；④ 六轮实验的记录，说明特殊组件与低提交高覆盖分别压在哪一端。

写清哪些是静态源码、哪些是模型、哪些来自设备。仅跑 Deno 不能宣称完成真机验收。

<a name="sources"></a>

## 源码定位

<details>
<summary>按讲解顺序查阅 · 20 处源码</summary>

**四个贯穿问题**

- Button 抬起　[button.ts:888](../../engine/3.8.7engine/cocos/ui/button.ts#L888)
- UIRenderer.color　[ui-renderer.ts:194](../../engine/3.8.7engine/cocos/2d/framework/ui-renderer.ts#L194)
- _updateColor　[ui-renderer.ts:546](../../engine/3.8.7engine/cocos/2d/framework/ui-renderer.ts#L546)
- Simple.updateColor　[simple.ts:206](../../engine/3.8.7engine/cocos/2d/assembler/sprite/simple.ts#L206)
- 普通 commitComp　[batcher-2d.ts:453](../../engine/3.8.7engine/cocos/2d/renderer/batcher-2d.ts#L453)
- 非空范围收尾　[batcher-2d.ts:703](../../engine/3.8.7engine/cocos/2d/renderer/batcher-2d.ts#L703)
- 执行器　[executor.ts:1188](../../engine/3.8.7engine/cocos/rendering/custom/executor.ts#L1188)
- 绑定状态、描述符和 IA　[web-pipeline-types.ts:1034](../../engine/3.8.7engine/cocos/rendering/custom/web-pipeline-types.ts#L1034)
- 普通索引分支　[webgl2-commands.ts:2631](../../engine/3.8.7engine/cocos/gfx/webgl2/webgl2-commands.ts#L2631)
- 内建顶点程序　[builtin-sprite.effect:38](../../engine/3.8.7engine/editor/assets/effects/for2d/builtin-sprite.effect#L38)
- 片元程序　[builtin-sprite.effect:76](../../engine/3.8.7engine/editor/assets/effects/for2d/builtin-sprite.effect#L76)
- Pass 混合规则　[builtin-sprite.effect:7](../../engine/3.8.7engine/editor/assets/effects/for2d/builtin-sprite.effect#L7)
- Label._updateColor　[label.ts:979](../../engine/3.8.7engine/cocos/2d/components/label.ts#L979)
- 换文字　[label.ts:222](../../engine/3.8.7engine/cocos/2d/components/label.ts#L222)
- setPosition　[node.ts:2422](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L2422)
- 后代失效　[node.ts:2279](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L2279)
- 更新世界矩阵　[node.ts:2311](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L2311)
- Simple.fillBuffers　[simple.ts:98](../../engine/3.8.7engine/cocos/2d/assembler/sprite/simple.ts#L98)

**阶段综合实验：RendererLab**

- Filled 的 fillRange　[sprite.ts:351](../../engine/3.8.7engine/cocos/2d/components/sprite.ts#L351)
- 缓冲上传　[mesh-buffer.ts:368](../../engine/3.8.7engine/cocos/2d/renderer/mesh-buffer.ts#L368)

</details>

## 本课小结

此处跟读的是 3.8.7 Web、含 UI 队列的 WebPipeline 和 WebGL2 主命令缓冲；其他管线和原生需另查。

改属性、生成数据、提交绘制、完成像素是不同的观察点。第 55 课转到 Stage05，用 CPU、GPU、Memory、I/O 四种假设解释性能报告。

---

[上一课：53 填充率](../s53_overdraw/README.md)　·　[下一课：55 四维性能诊断](../s55_performance_evidence/README.md)

[课程首页](../README.md)　·　[全部课次](../课程大纲.md)
