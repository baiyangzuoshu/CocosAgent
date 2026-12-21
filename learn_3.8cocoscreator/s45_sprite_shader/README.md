# 第 45 课｜Vertex Shader 和 Fragment Shader 分别做什么

Creator 3.8.7 · Web · Stage04<br>
[LevelUp L045 原课](https://notes.yoyoufun.cn/002-cocos/进阶课程/04_Renderer/L045-VertexShader和FragmentShader分别做什么.html) · [2.4.15 同课](../../learn_2.4cocoscreator/s45_sprite_program/README.md)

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

读 builtin-sprite.effect 的顶点程序，`a_position`、`a_texCoord`、`a_color` 是顶点输入。

只有开启 `USE_LOCAL` 才乘 `cc_matWorld`。Simple 组装器已能写出世界位置，普通分支再乘 `cc_matViewProj`。

开启像素对齐则先到 View 空间取整；采样 RenderTexture 时还要看 UV 翻转条件。

## 有了四个顶点，为什么会有上百万片元？

索引组织三角形。经过裁剪、透视除法和视口映射，光栅化根据屏幕覆盖产生候选片元，并给每处提供插值输入。片元程序可以采样纹理、结合颜色或丢弃片元。

深度、模板和混合等还会影响最后写入的颜色。同一个像素可以先后收到背景、半透明面板、文字和特效的贡献；重叠绘制会增加工作，不能把最终屏幕像素数当作精确着色次数。

跟到内置 Sprite 的 frag。当 `USE_TEXTURE` 开启，会读取纹理，可选灰度分支后再乘插值颜色，最后调用 `ALPHA_TEST`。

这展示了一个具体的片元程序及其宏条件，**它不是模糊 Shader**；下面九采样是另设的后处理负载。

## 哪些数据每个顶点不同，哪些是一整次绘制共用的？

- **Attribute** 可为每个顶点提供独立值。例如 100 个 Sprite 用不同顶点色，在其他状态相容时仍有机会合批。

- **Uniform** 是本次绘制共享的输入，如矩阵、采样器、偏移。如果只有一个普通颜色 Uniform 却要表达 100 种颜色，必须换数据组织方式或增加提交。

- **Varying** 是从顶点阶段传向片元阶段的跨阶段数据。本版 Effect 中可对照顶点的 `out` 与片元的 `in`，例如 `uv0` 和 `color`。

  在裁剪坐标 `w` 相同的三角形中，三个 UV 为 `(0,1)、(1,1)、(0,0)`，给定权重 `0.5、0.25、0.25`，插值结果为 `(0.25,0.75)`。

  透视下不能忽略 `w` 的差异。

顶点侧优先查网格量与变形；片元侧先看覆盖、采样、混合与中间目标带宽。保持几何只改覆盖，再保持覆盖只改几何，才有证据区分两者。

Shader 源码行数和绘制次数都不能替代计时。

<a name="reading"></a>

### 源码精读：沿一对 UV 读完内置 Sprite 的两个着色阶段

**1. 先核对顶点位置在哪个空间**<br>
[builtin-sprite.effect:38–51](../../engine/3.8.7engine/editor/assets/effects/for2d/builtin-sprite.effect#L38-L51)

```glsl
vec4 vert () {
  vec4 pos = vec4(a_position, 1);

  #if USE_LOCAL
    pos = cc_matWorld * pos;
  #endif

  #if USE_PIXEL_ALIGNMENT
    pos = cc_matView * pos;
    pos.xyz = floor(pos.xyz);
    pos = cc_matProj * pos;
  #else
    pos = cc_matViewProj * pos;
  #endif
```

只有 `USE_LOCAL` 才把局部位置变到世界。若组装器已经给出世界位置，就不应再重复乘世界矩阵。像素对齐分支还会在 View 空间取整。

**2. 把 UV 和颜色交给光栅化阶段**<br>
[builtin-sprite.effect:53–60](../../engine/3.8.7engine/editor/assets/effects/for2d/builtin-sprite.effect#L53-L60)

```glsl
  uv0 = a_texCoord;
  #if SAMPLE_FROM_RT
    CC_HANDLE_RT_SAMPLE_FLIP(uv0);
  #endif
  color = a_color;

  return pos;
}
```

`uv0` 接收顶点纹理坐标，采样渲染目标时还可能翻转；颜色来自顶点色。三角形内部的片元得到插值后的输入，不是只能从四个角中挑一个。

**3. 查清一次片元处理做了什么**<br>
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

启用纹理时调用采样函数，可选灰度转换之后再乘插值颜色并执行透明度测试。四个顶点没有限制片元数量，放大矩形会增加潜在覆盖。

**4. 一次函数调用一定只采样一次吗？**<br>
[embedded-alpha.chunk:3–9](../../engine/3.8.7engine/editor/assets/chunks/builtin/internal/embedded-alpha.chunk#L3-L9)

```glsl
vec4 CCSampleWithAlphaSeparated(sampler2D tex, vec2 uv) {
#if CC_USE_EMBEDDED_ALPHA
  return vec4(texture(tex, uv).rgb, texture(tex, uv + vec2(0.0, 0.5)).r);
#else
  return texture(tex, uv);
#endif
}
```

嵌入透明通道的分支分别读取 RGB 与另一处的红色通道，普通分支只有一次 `texture`。要数逻辑采样就要展开宏。这里是内置 Sprite，后面的双 Pass 九采样是另外设定的模糊负载。

## 把模糊的工作量算出来

开头的一次绘制是单次全屏处理，不能把它偷换成两个 Pass。现在另设可分离模糊：先横向、再纵向，两个 Pass 每个候选片元各取 9 个样点。

`1920 × 1080 × 2 × 9 = 37,324,800` 次理论纹理采样；宽高都减半后为 `9,331,200`。

这还没算场景重画、中间 RenderTexture 写入、最后放大合成。单层全屏约 207 万个位置，画四遍约 829 万个，输入的矩形仍然很简单。

## ShaderStageProbe：100 小图与 10 大图

用编辑器准备 `SmallSprites`（100 个 `32×32`）和 `LargeSprites`（10 个 `1000×1000` 半透明图），统一 SpriteFrame 与材质。

在 Web 预览中轮流只开小图、只开大图、两组同时开，记录 DrawCall 和帧时间。随后只改大图的非零透明度，再只缩小几何，最后换分辨率复验。

用 Sprite 的颜色 alpha 做非零透明度对照；设成 0 可能不再通过 UIRenderer 的可绘制检查，不能把它当作只改变混合值。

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
<summary>按讲解顺序查阅 · 6 处源码</summary>

**Vertex Shader 把什么交给下一阶段？**

- builtin-sprite.effect 的顶点程序　[builtin-sprite.effect:31](../../engine/3.8.7engine/editor/assets/effects/for2d/builtin-sprite.effect#L31)
- Simple 组装器　[simple.ts:68](../../engine/3.8.7engine/cocos/2d/assembler/sprite/simple.ts#L68)

**有了四个顶点，为什么会有上百万片元？**

- 内置 Sprite 的 frag　[builtin-sprite.effect:76](../../engine/3.8.7engine/editor/assets/effects/for2d/builtin-sprite.effect#L76)
- 读取纹理　[embedded-alpha.chunk:3](../../engine/3.8.7engine/editor/assets/chunks/builtin/internal/embedded-alpha.chunk#L3)
- ALPHA_TEST　[alpha-test.chunk:9](../../engine/3.8.7engine/editor/assets/chunks/builtin/internal/alpha-test.chunk#L9)

**ShaderStageProbe：100 小图与 10 大图**

- UIRenderer 的可绘制检查　[ui-renderer.ts:511](../../engine/3.8.7engine/cocos/2d/framework/ui-renderer.ts#L511)

</details>

## 本课小结

顶点决定几何如何进入裁剪空间，片元工作随覆盖与算法放大。下一课再拆纹理、采样器、格式和显存预算。

---

[上一课：44 材质与程序](../s44_material_instance/README.md)　·　[下一课：46 纹理预算](../s46_texture_sampler/README.md)

[课程首页](../README.md)　·　[全部课次](../课程大纲.md)
