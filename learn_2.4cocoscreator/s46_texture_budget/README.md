# 第 46 课｜Texture、Sampler、纹理格式与显存

Creator 2.4.15 · WebGL · Stage04<br>
[LevelUp L046 原课](https://notes.yoyoufun.cn/002-cocos/进阶课程/04_Renderer/L046-Texture_Sampler_纹理格式与显存.html) · [3.8.7 同课](../../learn_3.8cocoscreator/s46_texture_sampler/README.md)

> **关键点**　文件体积不能直接换算成显存。先按像素尺寸、设备格式和 mip 层级计算，再看切页时有几份数据同时存在。

**本课目标：** 分开记录文件、CPU 图像、运行时 Texture 与设备内存；从纹理格式、mipmap 和 Sampler 推导存储与读法，再定位切页峰值。

[源码精读](#reading) · [实验结果](#lab) · [练习](#practice) · [源码定位](#sources)

## 安装包只增加 8 MB，为什么运行内存会增加 60 MB？

新增几张高清 PNG 后，低端机第一次进页面还会停顿。压缩包的增量能否排除图片嫌疑？不能。

先画出时间线：源图经导入设置和构建选出目标文件，读取时有文件与缓冲，解码或转码得到像素数据，上传时还有暂存区和设备纹理。

SpriteFrame 描述纹理上的区域，运行时对象和实际像素也分属不同的账本。

**这些数据可能同时存在，却不一定同时释放。** 题中的两个增量不足以反推出具体分配。

先看 `SpriteFrame.getTexture`，它取的是底层纹理，不是帧矩形大小的一张新图。

沿普通图像的 `handleLoadedTexture` 跟下去，宽高来自图像，像素格式与过滤等进入选项，随后创建或更新底层纹理。

上传入口里 `texImage2D` 和 `compressedTexImage2D` 是不同路径；PNG 压缩过不代表能走后者。

一张大背景和多个 UI 图标放在同一页，切换纹理的机会少了，首页只用一枚图标也可能带入整页。

另一页的 Prefab、常驻节点或资源缓存还握着帧时，销毁眼前的 Sprite 不能证明纹理已释放。

静态图集要按同屏时机、更新粒度和退出时间分组，不按“页数越少越好”分组。

## 先算一个数量级，再讨论能否压缩

`2048 × 2048 × 4 = 16,777,216 B = 16 MiB`。

这里 4 来自每个 RGBA 通道 8 位，`1 MiB = 1024² B`，不含对齐和副本。只改节点显示尺寸，式子里的宽高不会变。

| 2048×2048 的逻辑格式 | 字节/纹素 | 基础级 |
| --- | ---: | ---: |
| RGBA8888 | 4 | 16 MiB |
| RGB888 | 3 | 12 MiB |
| RGB565 或 RGBA4444 | 2 | 8 MiB |
| 单通道 8 位 | 1 | 4 MiB |

完整 mip 链把宽高逐级减半至 1，正方形每级面积只有上级的 `1/4`。`16 × (1 + 1/4 + 1/16 + …)` 约为 21.33 MiB。

代价是多存、多生成或多传一些数据，收益是缩小时可采用更合适的分辨率，减轻闪烁和某些访问压力。短链与细长纹理不能照乘 4/3。

`RGBA8888` 每通道 8 位，`RGBA4444` 则只有 4 位。枚举存在不保证目标采用它。选择 GPU 压缩格式时还要查设备支持、画质与回退路径。

传输大小、CPU 解码成本、设备占用、采样效率是四个目标。Web、Android、iOS 要分别构建验证。

## Texture 保存什么，Sampler 怎样读取？

用两个单通道纹素 0、200 做实验。它们的中心在 `u=0.25`、`0.75`。`u=0.375` 离第一个中心更近，Nearest 取 0，Linear 插值得 50。

`u=1.25` 在 Clamp 时停到末端，在 Repeat 时绕到 `0.25`。`min` 和 `mag` 对应缩小与放大；mip 过滤还涉及读取哪些级别。

像素风和普通 UI 的合适读法不同，Renderer 也未必能沿用同一状态。

**2.4.15 读法。** Sampler 在这里是读法的概念，不要求找到单独的 Sampler 资产。

跟 `setFilters`、`setWrapMode` 到 WebGL 纹理参数。规则落在绑定的纹理上，另一帧共享它时也可能受影响。

自动生成分支对已给多级数据和非二次幂尺寸另有限制。

<a name="reading"></a>

### 源码精读：两张 PNG 差十倍，为什么上传后的基础级一样大？

**1. 先找纹理尺寸和格式的来源**<br>
[CCTexture2D.js:805–818](../../engine/2.4.15engine/cocos2d/core/assets/CCTexture2D.js#L805-L818)

```js
handleLoadedTexture () {
    if (!this._image || !this._image.width || !this._image.height)
        return;

    this.width = this._image.width;
    this.height = this._image.height;
    let opts = _getSharedOptions();
    opts.image = this._image;
    // webgl texture 2d uses images
    opts.images = [opts.image];
    opts.width = this.width;
    opts.height = this.height;
    opts.genMipmaps = this._genMipmaps;
    opts.format = this._getGFXPixelFormat(this._format);
```

先检查图像存在且宽高非零，再把图像的宽高、是否生成 mip 和转换后的设备格式放入选项。没有用 PNG 的文件长度推导尺寸。两张 1024² 的 RGBA8888 图，基础级净载荷都按 4 MiB 算。

**2. 沿普通图像分支找到上传参数**<br>
[texture-2d.js:236–243](../../engine/2.4.15engine/cocos2d/renderer/gfx/texture-2d.js#L236-L243)

```js
gl.texImage2D(
  gl.TEXTURE_2D,
  options.level,
  glFmt.internalFormat,
  glFmt.format,
  glFmt.pixelType,
  img
);
```

`texImage2D` 收到层号、内部格式、输入格式、像素类型和图像。12 KiB 与 120 KiB 描述的是磁盘编码，不是这里要求的纹理存储量。压缩纹理还有另一条上传路径。

**3. 什么时候要把更小的层也算进去？**<br>
[texture-2d.js:95–110](../../engine/2.4.15engine/cocos2d/renderer/gfx/texture-2d.js#L95-L110)

```js
let pot = isPow2(this._width) && isPow2(this._height);
if (!pot) {
  genMipmaps = false;
}

gl.activeTexture(gl.TEXTURE0);
gl.bindTexture(gl.TEXTURE_2D, this._glID);
if (options.images !== undefined && options.images.length > 0) {
  this._setMipmap(options.images, options.flipY, options.premultiplyAlpha);
  if (options.images.length > 1) this._genMipmap = true;
}
if (genMipmaps) {
  gl.hint(gl.GENERATE_MIPMAP_HINT, gl.NICEST);
  gl.generateMipmap(gl.TEXTURE_2D);
  this._genMipmap = true;
}
```

这条 WebGL 路径对非二次幂尺寸关闭自动生成；已有多层输入和自动生成也要分开核对。2048² 从基础级一路减半到 1² 共 12 级，不能只按 16 MiB 预算完整链。

**4. 区分新建、更新与清理图像缓存**<br>
[CCTexture2D.js:826–842](../../engine/2.4.15engine/cocos2d/core/assets/CCTexture2D.js#L826-L842)

```js
if (!this._texture) {
    this._texture = new renderer.Texture2D(renderer.device, opts);
}
else {
    this._texture.update(opts);
}

this._updateFormat();
this._checkPackable();

//dispatch load event to listener.
this.loaded = true;
this.emit("load");

if (cc.macro.CLEANUP_IMAGE_CACHE) {
    this._cleanupImageCache();
}
```

有底层纹理就更新，否则创建。之后发出 `load`，图像缓存是否清理还要看宏。切页时旧纹理、新纹理和解码图像是否共存，要分别查，不能把成功回调当成旧存储已经退出。

## 工程实验：TextureProbe 比较三张图

![两张尺寸相同的 PNG 压缩后相差十倍，解码为相同 RGBA8 格式时，基础级都为 4 MiB。](../../docs/cocos-creator-levelup/46.svg)

在编辑器中向 `assets/resources` 导入 `solid-1024.png`（纯色）、`noise-1024.png`（噪声）和 `photo-2048.png`（照片）。

前两张均为 1024×1024，第三张 2048×2048。先排除图集，逐张记录文件字节数、Inspector 格式、尺寸、Filter、Wrap、mip。

替换图片保留原 `.meta`，不要手改缓存或生成文件。以下为项目探针片段，等一组结束后再做下一组：

<details>
<summary>展开工程脚本 · TypeScript（10 行）</summary>

```ts
function show(target: cc.Sprite, key: string) {
    const start = performance.now();
    cc.resources.load(key, cc.SpriteFrame, (err, frame: cc.SpriteFrame) => {
        if (err || !frame || !cc.isValid(target, true)) return;
        const tex = frame.getTexture();
        cc.log(key, tex.width, tex.height, performance.now() - start);
        target.spriteFrame = frame;
    });
}
// 例：show(target, 'solid-1024')
```

</details>

分开记录“发起加载到回调”与“回调到首次有效绘制”。用帧捕获或时间线确认后者，给 `spriteFrame` 赋值不算已显示。

再测稳态纹理读数；只改一个导入格式，重导并构建，在同设备复查画质、包体和两段时间。

本版普通图像分支在创建或更新纹理之后才派发 load，并按宏处理图像缓存。

资源回调后若还有尖峰，先把上传调用与时间线对上，再排查首次使用的着色程序、运行时合图和同帧集中提交。

不能凭尖峰位置断言设备刚开始上传，调用返回也不证明 GPU 已经完成。

## 独立推演：切页时哪几份数据共存？

旧页还有一张 4096² 立绘，新页同时请求三张同尺寸立绘。

假设均为 RGBA8、无 mip，旧页在转场结束前不释放，新页各保留一份设备像素；每批上传期间额外持有该批的解码副本，批次结束即归还。先预测并发三张与一次一张的峰值。

这里特意忽略文件、驱动开销和共享物理内存，只算模型净载荷。

<a name="lab"></a>

在本课目录运行[独立实验](src/main.ts)。文件大小是合成样本，不是实测；四种格式按表格顺序输出。

```powershell
deno run src/main.ts
```

**模型结果**　文件大小与 RGBA8 基础级

| 样本 | 文件 | 基础级 |
| --- | --- | --- |
| 纯色 1024² | 12 KiB | 4 MiB |
| 噪声 1024² | 120 KiB | 4 MiB |
| 照片 2048² | 800 KiB | 16 MiB |

<details>
<summary>展开完整运行日志</summary>

```text
solid-1024.png：12 KiB → 4 MiB
noise-1024.png：120 KiB → 4 MiB
photo-2048.png：800 KiB → 16 MiB
2048 各格式：16 / 12 / 8 / 4 MiB；RGBA 完整链：12 级 22369620 B
共享纹理的另一帧：0 / 50 / 200 / 0
立绘每张 64 MiB；三张并行 / 逐张峰值：448 / 320 MiB
```

</details>

并行峰值 `(1 + 3 + 3) × 64 = 448 MiB`；串行最重的一批是 `(1 + 3 + 1) × 64 = 320 MiB`。

最后旧图释放，两组都只剩 192 MiB。只看稳定值会错过退出前的危险时刻。可试过渡图、推迟非首屏立绘、限制并发或降低实际源尺寸，检查有没有把尖峰移到下一帧。

<a name="practice"></a>

## 练习

1. **概念：** 两张 1024 图的 PNG 差十倍，像素量呢？
2. **应用：** 一张 4096² RGBA8888 的基础级是多少？
3. **排错：** 图标模糊或边缘带入邻图，改 Wrap 就够吗？

<details>
<summary>展开参考答案</summary>

1. 同尺寸同 RGBA8 各为 4 MiB，PNG 压缩率没有进入公式。

2. `4096² × 4 / 1024² = 64 MiB`，完整 mip 链约 85.33 MiB。再查真实格式、级数与 CPU 副本。

3. 先核对分辨率与缩放，再查过滤、压缩和 mip。图集内两帧相邻处仍在整页以内，Clamp 管不到内部边界，要查 UV、留边与挤边。

   若内存仍对不上，另数重复键、RenderTexture 和常驻页。

</details>

<a name="sources"></a>

## 源码定位

<details>
<summary>按讲解顺序查阅 · 11 处源码</summary>

**安装包只增加 8 MB，为什么运行内存会增加 60 MB？**

- SpriteFrame.getTexture　[CCSpriteFrame.js:367](../../engine/2.4.15engine/cocos2d/core/assets/CCSpriteFrame.js#L367)
- handleLoadedTexture　[CCTexture2D.js:805](../../engine/2.4.15engine/cocos2d/core/assets/CCTexture2D.js#L805)
- 创建或更新底层纹理　[CCTexture2D.js:826](../../engine/2.4.15engine/cocos2d/core/assets/CCTexture2D.js#L826)
- 上传入口　[texture-2d.js:217](../../engine/2.4.15engine/cocos2d/renderer/gfx/texture-2d.js#L217)

**先算一个数量级，再讨论能否压缩**

- RGBA8888　[CCTexture2D.js:103](../../engine/2.4.15engine/cocos2d/core/assets/CCTexture2D.js#L103)
- RGBA4444　[CCTexture2D.js:89](../../engine/2.4.15engine/cocos2d/core/assets/CCTexture2D.js#L89)

**Texture 保存什么，Sampler 怎样读取？**

- setFilters　[CCTexture2D.js:902](../../engine/2.4.15engine/cocos2d/core/assets/CCTexture2D.js#L902)
- setWrapMode　[CCTexture2D.js:886](../../engine/2.4.15engine/cocos2d/core/assets/CCTexture2D.js#L886)
- WebGL 纹理参数　[texture-2d.js:303](../../engine/2.4.15engine/cocos2d/renderer/gfx/texture-2d.js#L303)
- 自动生成分支　[texture-2d.js:83](../../engine/2.4.15engine/cocos2d/renderer/gfx/texture-2d.js#L83)

**工程实验：TextureProbe 比较三张图**

- 派发 load，并按宏处理图像缓存　[CCTexture2D.js:838](../../engine/2.4.15engine/cocos2d/core/assets/CCTexture2D.js#L838)

</details>

## 本课小结与验收

能交出三张图的文件与像素两套记录，说明首开尖峰落在哪一步，并写明哪些数字还需真机确认。第 47 课接着看：采到同一种颜色，写入目标后为什么会一层比一层暗？

---

[上一课：45 顶点和片元](../s45_sprite_program/README.md)　·　[下一课：47 渲染状态](../s47_pixel_tests/README.md)

[课程首页](../README.md)　·　[全部课次](../课程大纲.md)
