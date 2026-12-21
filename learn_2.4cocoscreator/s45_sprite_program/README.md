# 第 45 课｜Vertex Shader 和 Fragment Shader 分别做什么

Creator 2.4.15 · Web · Stage04<br>
[LevelUp L045 原课](https://notes.yoyoufun.cn/002-cocos/进阶课程/04_Renderer/L045-VertexShader和FragmentShader分别做什么.html) · [3.8.7 同课](../../learn_3.8cocoscreator/s45_sprite_shader/README.md)

> **关键点**　顶点程序决定几何位置，片元程序处理覆盖区域。只有两个三角形的全屏效果，也可能需要数千万次采样。

**本课目标：** 沿顶点输入、裁剪、光栅化、插值和片元输出解释 GPU 工作量，用全屏模糊和大小 Sprite 对照分辨瓶颈。

[源码精读](#reading) · [实验结果](#lab) · [练习](#practice) · [源码定位](#sources)

## 全屏模糊只增加一个 DrawCall，低端设备为什么明显变慢？

弹窗打开后，背景用一个铺满窗口的四边形模糊。Profiler 中绘制次数只多一次，帧时间却上升。

四个顶点看起来微不足道，但覆盖 `1920×1080` 的矩形里有多少可能被处理的位置？如果每个位置还要多次读取附近的纹理，数顶点能看出代价吗？

![顶点阶段决定覆盖范围。在一次九采样模糊里，一个输出位置需要读取九个输入样本。](../../docs/cocos-creator-levelup/45.svg)

## Vertex Shader 把什么交给下一阶段？

它读取位置、纹理坐标和颜色等顶点属性。位置不是直接写成最终像素，而要输出裁剪空间坐标；可以同时计算变形，传出 UV、颜色等供后续插值。

若输入仍在局部空间，常见形式是 `P × V × W × position`。若 CPU 已经给出世界位置，则通常只剩 `P × V`。重复乘世界矩阵会把物体移错位置。

在本版 WebGL 中，Simple 的世界顶点由 CPU 准备，顶点属性绑定告诉图形接口如何拆解缓冲；可在 `ForwardRenderer` 找到视图与投影 Uniform。

选定 Pass 后，`BaseRenderer` 按宏选择程序并匹配活跃 Uniform。这些是引擎侧证据，不能仅凭名字推断自定义后处理的完整公式。

## 有了四个顶点，为什么会有上百万片元？

索引组织三角形。经过裁剪、透视除法和视口映射，光栅化根据屏幕覆盖产生候选片元，并给每处提供插值输入。片元程序可以采样纹理、结合颜色或丢弃片元。

深度、模板和混合等还会影响最后写入的颜色。同一个像素可以先后收到背景、半透明面板、文字和特效的贡献；重叠绘制会增加工作，不能把最终屏幕像素数当作精确着色次数。

要验证某个目标包实际运行哪两段程序，依次找 EffectAsset 注册、程序模板、按宏与缓存取程序和 `Program.link`。

捕获首次 shaderSource 与编译核对最终顶点、片元源码。快照中的装配流程并不能证明某个项目有哪种内置模糊核，以下九采样是给定试验条件。

## 哪些数据每个顶点不同，哪些是一整次绘制共用的？

- **Attribute** 可为每个顶点提供独立值。例如 100 个 Sprite 用不同顶点色，在其他状态相容时仍有机会合批。

- **Uniform** 是本次绘制共享的输入，如矩阵、采样器、偏移。如果只有一个普通颜色 Uniform 却要表达 100 种颜色，必须换数据组织方式或增加提交。

- **Varying** 是从顶点阶段传向片元阶段的跨阶段数据。用实际 WebGL 程序确认变量及插值规则。

  在裁剪坐标 `w` 相同的三角形中，三个 UV 为 `(0,1)、(1,1)、(0,0)`，给定权重 `0.5、0.25、0.25`，插值结果为 `(0.25,0.75)`。

  透视下不能忽略 `w` 的差异。

顶点侧优先查网格量与变形；片元侧先看覆盖、采样、混合与中间目标带宽。保持几何只改覆盖，再保持覆盖只改几何，才有证据区分两者。

Shader 源码行数和绘制次数都不能替代计时。

<a name="reading"></a>

### 源码精读：怎样从 WebGL 提交处区分顶点输入和片元程序？

**1. 先确定顶点数据怎样被读取**<br>
[device.js:500–507](../../engine/2.4.15engine/cocos2d/renderer/gfx/device.js#L500-L507)

```js
gl.vertexAttribPointer(
  attr.location,
  el.num,
  el.type,
  el.normalize,
  el.stride,
  el.offset + vbOffset * el.stride
);
```

`num`、`type`、`normalize` 定义分量解释方式，`stride` 和偏移决定去哪里取。它们解释四个角的位置、UV 和颜色怎样进入程序，不规定矩形覆盖多少像素。

**2. 先确认是不是复用了已有程序**<br>
[program-lib.js:200–205](../../engine/2.4.15engine/cocos2d/renderer/core/program-lib.js#L200-L205)

```js
getProgram(pass, defines, errPrefix) {
  let key = pass._programKey = pass._programKey || this.getKey(pass._programName, defines);
  let program = this._cache[key];
  if (program) {
    return program;
  }
```

缓存命中会直接返回。要观察实际编译的着色器，需在首次创建对应宏组合时检查；抓到大量绘制却没见到再次编译并不矛盾。

**3. 从模板分出 vert 与 frag**<br>
[program-lib.js:208–220](../../engine/2.4.15engine/cocos2d/renderer/core/program-lib.js#L208-L220)

```js
let tmpl = this._templates[pass._programName];
let customDef = _generateDefines(tmpl.defines, defines);
let vert = _replaceMacroNums(tmpl.vert, tmpl.defines, defines);
vert = customDef + _unrollLoops(vert);
if (!this._highpSupported) {
  vert = _replaceHighp(vert);
}

let frag = _replaceMacroNums(tmpl.frag, tmpl.defines, defines);
frag = customDef + _unrollLoops(frag);
if (!this._highpSupported) {
  frag = _replaceHighp(frag);
}
```

两份源码分别替换宏、展开循环，并按精度能力处理。判断某个模糊效果实际采样多少次，要核对处理后的片元源码，不能只数顶点或凭模板名猜测。

**4. 两个着色阶段怎样成为一次可用的程序**<br>
[program.js:77–85](../../engine/2.4.15engine/cocos2d/renderer/gfx/program.js#L77-L85)

```js
let gl = this._device._gl;

let vertShader = _createShader(gl, gl.VERTEX_SHADER, this._vertSource);
let fragShader = _createShader(gl, gl.FRAGMENT_SHADER, this._fragSource);

let program = gl.createProgram();
gl.attachShader(program, vertShader);
gl.attachShader(program, fragShader);
gl.linkProgram(program);
```

顶点和片元分别以不同着色器类型创建，再挂到同一个 Program 上链接。一次绘制可以在大量覆盖位置执行片元工作。这里证明的是装配方式，不是引擎自带九采样模糊；下文的九次是实验输入。

## 把模糊的工作量算出来

开头的一次绘制是单次全屏处理，不能把它偷换成两个 Pass。现在另设可分离模糊：先横向、再纵向，两个 Pass 每个候选片元各取 9 个样点。

`1920 × 1080 × 2 × 9 = 37,324,800` 次理论纹理采样；宽高都减半后为 `9,331,200`。

这还没算场景重画、中间 RenderTexture 写入、最后放大合成。单层全屏约 207 万个位置，画四遍约 829 万个，输入的矩形仍然很简单。

## ShaderStageProbe：100 小图与 10 大图

用编辑器准备 `SmallSprites`（100 个 `32×32`）和 `LargeSprites`（10 个 `1000×1000` 半透明图），统一 SpriteFrame 与材质。

在 Web 预览中轮流只开小图、只开大图、两组同时开，记录 DrawCall 和帧时间。随后只改大图的非零透明度，再只缩小几何，最后换分辨率复验。

用 `node.opacity` 做非零透明度对照；若直接设 0，遍历可能跳过节点，就不再是保持提交的试验。

<a name="lab"></a>

在本课目录运行[独立实验](src/main.ts)：

```powershell
deno run src/main.ts
```

**模型结果**　九次采样的全屏模糊

| 分辨率 | Pass 数 | 采样次数 |
| --- | --- | --- |
| 原尺寸 | 1 | 18,662,400 |
| 原尺寸 | 2 | 37,324,800 |
| 宽高各减半 | 2 | 9,331,200 |

<details>
<summary>展开完整运行日志</summary>

```text
插值UV: 0.25,0.75
全屏位置2073600 四层8294400
九采样 单次18662400 双Pass37324800 半宽半高双Pass9331200
SmallSprites: 顶点400 覆盖102400
LargeSprites: 顶点40 覆盖10000000
同时启用: 顶点440 覆盖10102400
```

</details>

小图数量更多，却只覆盖 102400 点次；大图假定各自完整落在窗口内，重叠也重复计数。估算未模拟裁剪、早期测试、缓存、辅助片元或多重采样。

透明纹理中 alpha 为零的像素，可能需要先采样才知道透明，不能与引擎在 CPU 端整节点跳过混为一谈。

## 弹窗背景的优化与排错

静态背景先测试只在弹窗打开时捕获一次；动态背景则要核对允许的刷新频率。单独试降采样、减小采样核、限定模糊区域，每次同时检查清晰度、边缘、合成和目标设备帧时间。

原生平台黑屏先查目标后端的编译日志、宏、精度和资源绑定；图集缝隙先核对 UV、过滤、寻址与留边。当前课程只给出 Web 静态路径与预算模型。

<a name="practice"></a>

## 练习

1. **概念：** 顶点程序必须输出最终屏幕坐标吗？
2. **应用：** 两个九采样 Pass 都只用一半宽高，采样工作只减半吗？
3. **排错：** 一个 DrawCall 仍慢，先查哪里？

<details>
<summary>展开参考答案</summary>

1. 需要的是裁剪空间位置，之后还有除法、视口变换和光栅化。
2. 理论上降到四分之一，不能据此声称整帧快四倍。
3. 对比覆盖面积、采样次数和目标分辨率，同时检查 CPU 时间。有 GPU 计时再判断具体瓶颈，不能仅据帧间隔定责。

</details>

<a name="sources"></a>

## 源码定位

<details>
<summary>按讲解顺序查阅 · 10 处源码</summary>

**Vertex Shader 把什么交给下一阶段？**

- Simple 的世界顶点　[assembler-2d.js:44](../../engine/2.4.15engine/cocos2d/core/renderer/assembler-2d.js#L44)
- 顶点属性绑定　[device.js:500](../../engine/2.4.15engine/cocos2d/renderer/gfx/device.js#L500)
- ForwardRenderer　[forward-renderer.js:313](../../engine/2.4.15engine/cocos2d/renderer/renderers/forward-renderer.js#L313)
- BaseRenderer　[base-renderer.js:341](../../engine/2.4.15engine/cocos2d/renderer/core/base-renderer.js#L341)

**有了四个顶点，为什么会有上百万片元？**

- EffectAsset 注册　[CCEffectAsset.js:24](../../engine/2.4.15engine/cocos2d/core/assets/material/CCEffectAsset.js#L24)
- 程序模板　[program-lib.js:96](../../engine/2.4.15engine/cocos2d/renderer/core/program-lib.js#L96)
- 按宏与缓存取程序　[program-lib.js:200](../../engine/2.4.15engine/cocos2d/renderer/core/program-lib.js#L200)
- Program.link　[program.js:72](../../engine/2.4.15engine/cocos2d/renderer/gfx/program.js#L72)
- shaderSource 与编译　[program.js:168](../../engine/2.4.15engine/cocos2d/renderer/gfx/program.js#L168)

**ShaderStageProbe：100 小图与 10 大图**

- 遍历可能跳过节点　[render-flow.js:101](../../engine/2.4.15engine/cocos2d/core/renderer/render-flow.js#L101)

</details>

## 本课小结

顶点决定几何如何进入裁剪空间，片元工作随覆盖与算法放大。下一课再拆纹理、采样器、格式和显存预算。

---

[上一课：44 材质与程序](../s44_material_variant/README.md)　·　[下一课：46 纹理预算](../s46_texture_budget/README.md)

[课程首页](../README.md)　·　[全部课次](../课程大纲.md)
