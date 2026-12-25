# 第 53 课｜Overdraw 与 Fill Rate：DrawCall 不高为什么仍然会卡

Creator 3.8.7 · Web · Stage04<br>
[LevelUp L053 原课](https://notes.yoyoufun.cn/002-cocos/进阶课程/04_Renderer/L053-Overdraw与FillRateDrawCall不高为什么仍然会卡.html) · [2.4.15 同课](../../learn_2.4cocoscreator/s53_overdraw/README.md)

> **关键点**　合成一批不等于只覆盖一次。用绘制尺寸、重叠层数和每个位置的采样次数估算像素工作量。

**本课目标：** 从实际分辨率和重复覆盖估算填充需求，用层数、几何面积和片元程序的独立对照判断低 DrawCall 下的 GPU 压力。

[源码精读](#reading) · [实验结果](#lab) · [练习](#practice) · [源码定位](#sources)

## 全屏弹窗只有 6 个 DrawCall，为什么低端机掉到 20 FPS？

背景已经画过一遍，再铺模糊截图、半透明黑幕、Dialog 阴影、发光粒子和 UI 内容。中心一点最后只留下一个颜色，却可能先后经历五六次覆盖。

就算最后有不透明面板挡住底图，之前的绘制工作也未必能收回。先把“发出几次命令”与“每次覆盖多少位置、每处读几次纹理”分开。

![多个半透明全屏矩形能在一个批次中覆盖同一个点多次。减小实际几何面积可减少覆盖。](../../docs/cocos-creator-levelup/53.svg)

## Overdraw 与 Fill Rate 各量什么？

Overdraw 描述同一位置的重复处理。下面按几何计算候选覆盖，包含第一层；除以目标总像素就得到含底图的平均层数。

Fill Rate 是单位时间能处理或写入的像素量。能达到的速率还受目标格式、Shader、采样、混合带宽、缓存和 GPU 架构影响。

不是每个候选点都一定执行一次完整片元程序。

| 实际目标 | 一层像素 | 六层候选点次 |
| --- | ---: | ---: |
| 1280×720 | 921,600 | 5,529,600 |
| 1920×1080 | 2,073,600 | 12,441,600 |
| 2560×1440 | 3,686,400 | 22,118,400 |

720p 到 1440p，宽高各翻倍，一帧需求变为四倍，命令数可以不动。

另一种情况：1080p 平均四层，则 `1920 × 1080 × 4 = 8,294,400` 点次，按 60 帧约每秒 4.98 亿点次。

若每点取四个样本，采样请求再乘四，不能据此直接换算带宽或毫秒。在 Root 收集相机并进入管线的位置核实真正的绘制目标、视口和离屏 Pass。

不要拿设计分辨率或 CSS 大小代替实际像素尺寸。

## 为什么只是 2D 界面也会吃掉预算？

九宫格边框、透明阴影、文字和特效可能都覆盖面板中央。多张小图拆成很多状态，容易先压到 CPU 提交；几个整屏多采样 Pass，反而更值得先查 GPU。

大量动态 Label 还要看文字排版。不要用 Overdraw 热图替代设备耗时。

把黑幕的 `Sprite.color.a` 从 150 改为 50，外框并未缩小。实际项目要给组件赋回新的颜色，不要直接改只读对象。

若变为 **0**，要区分 `UIRenderer._canRender` 的组件 Alpha 判断与 `Batcher2D.walk` 的层级透明度。

后者还乘父级和本地不透明度，近似零时不再走普通可见子树分支。这个 CPU 判断读不到纹理内部哪些区域透明。

<a name="reading"></a>

### 源码精读：调淡一层、去掉一层、缩小一层，省下的工作一样吗？

**1. 先查组件颜色是否允许绘制**<br>
[ui-renderer.ts:511–518](../../engine/3.8.7engine/cocos/2d/framework/ui-renderer.ts#L511-L518)

```ts
protected _canRender (): boolean {
    if (DEBUG) {
        assert(this.isValid, 'this component should not be invalid!');
    }
    return this.getSharedMaterial(0) !== null
        && this._enabled
        && this._color.a > 0;
}
```

基础资格检查包含共享材质、启用和颜色 Alpha 大于零。150 与 50 都满足最后一个条件。把图像文件里某些像素画成透明，并没有把组件整体的 Alpha 设为零。

**2. 再查父链合成的透明度**<br>
[batcher-2d.ts:915–928](../../engine/3.8.7engine/cocos/2d/renderer/batcher-2d.ts#L915-L928)

```ts
const parentOpacity = this._pOpacity;
let opacity = parentOpacity;
// TODO Always cascade ui property's local opacity before remove it
const selfOpacity = render && render.color ? render.color.a / 255 : 1;
this._pOpacity = opacity *= selfOpacity * uiProps.localOpacity;
// TODO Set opacity to ui property's opacity before remove it
uiProps.setOpacity(opacity);

const visable = !approx(opacity, 0, EPSILON);
if (visable) {
    if (uiProps.colorDirty) {
        // Cascade color dirty state
        this._opacityDirty++;
    }
```

父级透明度还要乘组件颜色 Alpha 和 `localOpacity`。合成值接近零就不会进入可见分支，否则还要看是否向下传递颜色变化。关掉一整层与把它调淡，可能从遍历阶段就走了不同的路。

**3. 从局部四角估算覆盖**<br>
[simple.ts:147–161](../../engine/3.8.7engine/cocos/2d/assembler/sprite/simple.ts#L147-L161)

```ts
const uiTrans = sprite.node._getUITransformComp()!;
const dataList: IRenderData[] = renderData.data;
const cw = uiTrans.width;
const ch = uiTrans.height;
const appX = uiTrans.anchorX * cw;
const appY = uiTrans.anchorY * ch;
let l = 0;
let b = 0;
let r = 0;
let t = 0;
if (sprite.trim) {
    l = -appX;
    b = -appY;
    r = cw - appX;
    t = ch - appY;
```

在这里的 `trim` 分支，左右和上下差就是 UITransform 的宽高。保持投影比例且不裁剪时，两边都缩小一半，面积才变成四分之一。8 层 1080p 从 16588800 降为 4147200 个候选点次。

**4. Alpha Test 能不能省掉前面的采样？**<br>
[builtin-sprite.effect:79–89](../../engine/3.8.7engine/editor/assets/effects/for2d/builtin-sprite.effect#L79-L89)

```glsl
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
```

在内置片元程序的源码顺序里，启用纹理后先采样，再乘插值颜色，最后才调用透明度测试。不能仅凭最后丢弃片元就认定前面的纹理工作全省了；具体硬件开销仍需测量。

## 工程实验：OverdrawProbe 逐层开关

在编辑器建 8 张不同调色的半透明全屏 Sprite，保持同一纹理与材质、居中锚点、无额外裁剪。关闭会自动把缩放后几何重新拉满的控制逻辑。用独立控制面板运行以下片段：

```ts
import { Node } from 'cc';
function configure(layers: Node[], count: number, scale: number) {
    layers.forEach((node, i) => {
        node.active = i < count;
        node.setScale(scale, scale, 1);
    });
}
```

1. 依次显示 1、4、8 层，保持缩放为 1。记同一设备、构建、相机、实际分辨率、DrawCall、主线程与 GPU 计时。

2. 固定 8 层，只把等比缩放改为 0.5；再恢复缩放、只把目标宽高各减半。两组覆盖可同样减少到四分之一，但前者改变屏幕覆盖范围，后者改变画面精度。

3. 恢复面积和目标，单独换成采样次数更少的诊断程序。检查批次数与 Pass 是否仍一致。若有平台工具，核对帧捕获和热点区。只要测量条件允许，重复几轮再判断。

<a name="lab"></a>

在本课目录运行[独立实验](src/main.ts)。这里把普通绘制约束为相邻兼容、只看这 8 层，不计控制区和其他对象；不执行真正的 Shader、驱动或热稳定测试。

```powershell
deno run src/main.ts
```

**模型结果**　1080p 上，同一段中的重复覆盖

| 全屏层数 | 连续段 | 候选点次 |
| --- | --- | --- |
| 1 | 1 | 2,073,600 |
| 4 | 1 | 8,294,400 |
| 8 | 1 | 16,588,800 |

<details>
<summary>展开完整运行日志</summary>

```text
六层 720p / 1080p / 1440p：5529600 / 12441600 / 22118400
1080p 段/覆盖：1/2073600 1/8294400 1/16588800
八层半边长 / 半宽高目标：4147200 / 4147200
整层 150 / 50 / 0：2073600 / 2073600 / 0
透明留边：1048576 → 10000；四层一次 / 四次采样：8294400 / 33177600
```

</details>

## 1024×1024 的粒子只有中间 100×100 发光

若一个纹素对应一个目标点，四边形完整落在屏内，收紧几何与 UV 后可少覆盖 `1,048,576 - 10,000 = 1,038,576` 点次。

只改贴图而不改实际几何，不能直接引用这笔收益。Simple 计算四角读 UITransform 和帧裁剪数据，不扫描图像。

沿内建片元程序跟到 Alpha Test，启用纹理和相应宏时先采样、再乘色、再按小于阈值丢弃。分离 Alpha 的采样分支还可能需要两次纹理读取。

即使丢弃后不写颜色，也不表示前面的 UV 插值与 Alpha 采样没有成本。

## 设备故障：只有 12 次绘制，几分钟后开始发热掉帧

首页同时有三层全屏渐变、实时模糊、透明视频和粒子。

固定操作轨迹做 10～20 分钟温升对照，分别试合成静态层、低分辨率按需刷新模糊、暂停不可见视频与粒子、减少低端档位的覆盖。

若 CPU 稳定而 GPU 时间随面积明显下降，支持像素压力解释；没有设备计时就标作间接证据。离线合成还可能增加包体或常驻纹理、丢掉动态性，要回查画质和内存。

<a name="practice"></a>

## 练习

1. **概念：** 一批能否覆盖同一个点八次？
2. **应用：** 八层从满屏缩到半宽高，平均覆盖多少？
3. **排错：** 降低黑幕 Alpha 没改善怎么办？

<details>
<summary>展开参考答案</summary>

1. 可以，一个索引范围可以包含多个重叠四边形。
2. 按整屏像素作分母为 `8 × 0.25 = 2`。中心重叠区仍可能是八层。
3. 先看几何是否还是满屏，再分别改变分辨率、覆盖区域和程序复杂度。注意同一背景是否被多相机重复绘制。

</details>

<a name="sources"></a>

## 源码定位

<details>
<summary>按讲解顺序查阅 · 7 处源码</summary>

**Overdraw 与 Fill Rate 各量什么？**

- Root 收集相机并进入管线的位置　[root.ts:779](../../engine/3.8.7engine/cocos/root.ts#L779)

**为什么只是 2D 界面也会吃掉预算？**

- UIRenderer._canRender　[ui-renderer.ts:511](../../engine/3.8.7engine/cocos/2d/framework/ui-renderer.ts#L511)
- Batcher2D.walk　[batcher-2d.ts:906](../../engine/3.8.7engine/cocos/2d/renderer/batcher-2d.ts#L906)

**1024×1024 的粒子只有中间 100×100 发光**

- Simple 计算四角　[simple.ts:141](../../engine/3.8.7engine/cocos/2d/assembler/sprite/simple.ts#L141)
- 内建片元程序　[builtin-sprite.effect:76](../../engine/3.8.7engine/editor/assets/effects/for2d/builtin-sprite.effect#L76)
- Alpha Test　[alpha-test.chunk:9](../../engine/3.8.7engine/editor/assets/chunks/builtin/internal/alpha-test.chunk#L9)
- 分离 Alpha 的采样分支　[embedded-alpha.chunk:3](../../engine/3.8.7engine/editor/assets/chunks/builtin/internal/embedded-alpha.chunk#L3)

</details>

## 本课小结与验收

先交覆盖估算，再交同一设备上的可反驳对照，不能用 DrawCall 或单次 FPS 代替二者。

第 54 课用 RendererLab 把属性写入、提交与像素结果串起来。

---

[上一课：52 特殊渲染](../s52_special_renderers/README.md)　·　[下一课：54 渲染复盘](../s54_render_review/README.md)

[课程首页](../README.md)　·　[全部课次](../课程大纲.md)
