# 第 46 课｜Texture、Sampler、纹理格式与显存

Creator 3.8.7 · Web / WebGL2 · Stage04<br>
[LevelUp L046 原课](https://notes.yoyoufun.cn/002-cocos/进阶课程/04_Renderer/L046-Texture_Sampler_纹理格式与显存.html) · [2.4.15 同课](../../learn_2.4cocoscreator/s46_texture_budget/README.md)

> **关键点**　文件体积不能直接换算成显存。先按像素尺寸、设备格式和 mip 层级计算，再看切页时有几份数据同时存在。

**本课目标：** 分开记录文件、CPU 图像、运行时 Texture 与设备内存；从纹理格式、mipmap 和 Sampler 推导存储与读法，再定位切页峰值。

[源码精读](#reading) · [实验结果](#lab) · [练习](#practice) · [源码定位](#sources)

## 安装包只增加 8 MB，为什么运行内存会增加 60 MB？

新增几张高清 PNG 后，低端机第一次进页面还会停顿。压缩包的增量能否排除图片嫌疑？不能。

先画出时间线：源图经导入设置和构建选出目标文件，读取时有文件与缓冲，解码或转码得到像素数据，上传时还有暂存区和设备纹理。

SpriteFrame 描述纹理上的区域，运行时对象和实际像素也分属不同的账本。

**这些数据可能同时存在，却不一定同时释放。** 题中的两个增量不足以反推出具体分配。

在 3.8.7 不要从旧版 `getTexture()` 抄一个调用。

看 `spriteFrame.texture` 指向哪份纹理，再看 `SimpleTexture._assignImage`。

`ImageAsset` 有数据才调用 `uploadData`，还得有有效级别、GFX 纹理和设备。

数组视图交给 `copyBuffersToTexture`，图像源走 `copyTexImagesToTexture`；两者都不是把 PNG 文件名交给 Shader。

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

看 `FormatSize` 和 `FormatSurfaceSize`。

例如 ASTC 4×4 要沿两个轴分别按块进位，`ceil(w/4) × ceil(h/4) × 16`。即使只剩 1×1 的一层，也不能算成一个字节。

选择 GPU 压缩格式时还要查设备支持、画质与回退路径。传输大小、CPU 解码成本、设备占用、采样效率是四个目标。Web、Android、iOS 要分别构建验证。

## Texture 保存什么，Sampler 怎样读取？

用两个单通道纹素 0、200 做实验。它们的中心在 `u=0.25`、`0.75`。`u=0.375` 离第一个中心更近，Nearest 取 0，Linear 插值得 50。

`u=1.25` 在 Clamp 时停到末端，在 Repeat 时绕到 `0.25`。`min` 和 `mag` 对应缩小与放大；mip 过滤还涉及读取哪些级别。

像素风和普通 UI 的合适读法不同，Renderer 也未必能沿用同一状态。

**3.8.7 读法。** 读 `TextureBase.setFilters`、`setWrapMode`，它们改采样描述，有设备时再取 Sampler，不要把修改过滤等同于重新编码图像。

底层纹理创建还会结合 mip 过滤、格式与设备配置决定级数。创建前的设置和存量纹理上的一次 setter 不是同一件事。

<a name="reading"></a>

### 源码精读：从 GFX 的尺寸函数算到 WebGL2 的纹理统计

**1. 先判定按像素还是按块计算**<br>
[define.ts:2278–2287](../../engine/3.8.7engine/cocos/gfx/base/define.ts#L2278-L2287)

```ts
export function FormatSize (format: Format, width: number, height: number, depth: number): number {
    if (!FormatInfos[format].isCompressed) {
        return (width * height * depth * FormatInfos[format].size);
    } else {
        switch (format) {
        case Format.BC1:
        case Format.BC1_ALPHA:
        case Format.BC1_SRGB:
        case Format.BC1_SRGB_ALPHA:
            return ceil(width / 4) * ceil(height / 4) * 8 * depth;
```

未压缩时尺寸乘每像素字节数。普通二维 RGBA8 的深度为 1，1024² 乘 4 得 4 MiB。下面的 BC1 分支改数 4×4 块，说明不能把同一条像素公式套给全部格式。

**2. 把 2048² 代入 ASTC 4×4**<br>
[define.ts:2326–2328](../../engine/3.8.7engine/cocos/gfx/base/define.ts#L2326-L2328)

```ts
case Format.ASTC_RGBA_4X4:
case Format.ASTC_SRGBA_4X4:
    return ceil(width / 4) * ceil(height / 4) * 16 * depth;
```

横纵各 512 块，每块 16 字节，基础级共 4 MiB。边缘不够一块时仍向上取整。这个估算以设备实际选择了该压缩格式为前提，不是因为 PNG 很小。

**3. 算清完整 mip 链**<br>
[define.ts:2392–2401](../../engine/3.8.7engine/cocos/gfx/base/define.ts#L2392-L2401)

```ts
    let size = 0;

    for (let i = 0; i < mips; ++i) {
        size += FormatSize(format, width, height, depth);
        width = Math.max(width >> 1, 1);
        height = Math.max(height >> 1, 1);
    }

    return size;
}
```

每一层都重新调用 `FormatSize`，宽高分别减半并至少保留 1。2048² 的 RGBA8 若有 12 级，总数为 22369620 字节。块格式应逐级取整，不能简单乘固定比例。

**4. 查到创建时的加法**<br>
[webgl2-texture.ts:106–109](../../engine/3.8.7engine/cocos/gfx/webgl2/webgl2-texture.ts#L106-L109)

```ts
if (!self._gpuTexture.isSwapchainTexture) {
    WebGL2CmdFuncCreateTexture(instance, self._gpuTexture);
    instance.memoryStatus.textureSize += self._size;
}
```

这里排除了交换链纹理。创建后按 `_size` 累加到设备纹理统计，不是按 APK 增量记账，也不包含页面上所有解码和脚本对象。

**5. 再找销毁时的减法**<br>
[webgl2-texture.ts:145–153](../../engine/3.8.7engine/cocos/gfx/webgl2/webgl2-texture.ts#L145-L153)

```ts
public destroy (): void {
    const self = this;
    const { instance } = WebGL2DeviceManager;
    if (!self._isTextureView && self._gpuTexture) {
        WebGL2CmdFuncDestroyTexture(instance, self._gpuTexture);
        instance.memoryStatus.textureSize -= self._size;
        self._gpuTexture = null;
    }
}
```

不是纹理视图且仍有底层纹理时，才在这段销毁并扣减。多个视图不能当成多份同等像素存储；设备统计回落也不等于进程总内存立刻回落。

## 工程实验：TextureProbe 比较三张图

![两张尺寸相同的 PNG 压缩后相差十倍，解码为相同 RGBA8 格式时，基础级都为 4 MiB。](../../docs/cocos-creator-levelup/46.svg)

在编辑器中向 `assets/resources` 导入 `solid-1024.png`（纯色）、`noise-1024.png`（噪声）和 `photo-2048.png`（照片）。

前两张均为 1024×1024，第三张 2048×2048。先排除图集，逐张记录文件字节数、Inspector 格式、尺寸、Filter、Wrap、mip。

替换图片保留原 `.meta`，不要手改缓存或生成文件。以下为项目探针片段，等一组结束后再做下一组：

<details>
<summary>展开工程脚本 · TypeScript（11 行）</summary>

```ts
import { resources, Sprite, SpriteFrame, isValid } from 'cc';
function show(target: Sprite, name: string) {
    const start = performance.now();
    resources.load(`${name}/spriteFrame`, SpriteFrame, (error, frame) => {
        if (error || !frame || !isValid(target, true)) return;
        const { width, height } = frame.texture;
        console.log(name, width, height, performance.now() - start);
        target.spriteFrame = frame;
    });
}
// 例：show(target, 'solid-1024')，按实际子资源键核对。
```

</details>

分开记录“发起加载到回调”与“回调到首次有效绘制”。用帧捕获或时间线确认后者，给 `spriteFrame` 赋值不算已显示。

再测稳态纹理读数；只改一个导入格式，重导并构建，在同设备复查画质、包体和两段时间。

上传后检查加载状态不等于首帧已经呈现。用 Performance 核对上传调用、首次材质准备、运行时合图与集中提交的帧。

对比 WebGL2Texture 统计累加、销毁扣减及 Profiler 读数，它们并不覆盖整个进程或浏览器的解码副本。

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
同一数据换采样描述：0 / 50 / 200 / 0
ASTC 4×4：2048² 用 4 MiB，5×7 用 64 B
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
<summary>按讲解顺序查阅 · 12 处源码</summary>

**安装包只增加 8 MB，为什么运行内存会增加 60 MB？**

- SimpleTexture._assignImage　[simple-texture.ts:187](../../engine/3.8.7engine/cocos/asset/assets/simple-texture.ts#L187)
- uploadData　[simple-texture.ts:151](../../engine/3.8.7engine/cocos/asset/assets/simple-texture.ts#L151)

**先算一个数量级，再讨论能否压缩**

- FormatSize　[define.ts:2278](../../engine/3.8.7engine/cocos/gfx/base/define.ts#L2278)
- FormatSurfaceSize　[define.ts:2385](../../engine/3.8.7engine/cocos/gfx/base/define.ts#L2385)
- ASTC 4×4　[define.ts:2326](../../engine/3.8.7engine/cocos/gfx/base/define.ts#L2326)

**Texture 保存什么，Sampler 怎样读取？**

- TextureBase.setFilters　[texture-base.ts:226](../../engine/3.8.7engine/cocos/asset/assets/texture-base.ts#L226)
- setWrapMode　[texture-base.ts:205](../../engine/3.8.7engine/cocos/asset/assets/texture-base.ts#L205)
- 底层纹理创建　[simple-texture.ts:320](../../engine/3.8.7engine/cocos/asset/assets/simple-texture.ts#L320)

**工程实验：TextureProbe 比较三张图**

- 上传后检查加载状态　[simple-texture.ts:192](../../engine/3.8.7engine/cocos/asset/assets/simple-texture.ts#L192)
- WebGL2Texture 统计累加　[webgl2-texture.ts:106](../../engine/3.8.7engine/cocos/gfx/webgl2/webgl2-texture.ts#L106)
- 销毁扣减　[webgl2-texture.ts:145](../../engine/3.8.7engine/cocos/gfx/webgl2/webgl2-texture.ts#L145)
- Profiler 读数　[profiler.ts:587](../../engine/3.8.7engine/cocos/profiler/profiler.ts#L587)

</details>

## 本课小结与验收

能交出三张图的文件与像素两套记录，说明首开尖峰落在哪一步，并写明哪些数字还需真机确认。第 47 课接着看：采到同一种颜色，写入目标后为什么会一层比一层暗？

---

[上一课：45 顶点和片元](../s45_sprite_shader/README.md)　·　[下一课：47 渲染状态](../s47_blend_depth_stencil/README.md)

[课程首页](../README.md)　·　[全部课次](../课程大纲.md)
