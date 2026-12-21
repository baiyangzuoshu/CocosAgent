# 第 53 课｜Overdraw 与 Fill Rate：DrawCall 不高为什么仍然会卡

Creator 2.4.15 · WebGL · Stage04<br>
[LevelUp L053 原课](https://notes.yoyoufun.cn/002-cocos/进阶课程/04_Renderer/L053-Overdraw与FillRateDrawCall不高为什么仍然会卡.html) · [3.8.7 同课](../../learn_3.8cocoscreator/s53_overdraw/README.md)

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

若每点取四个样本，采样请求再乘四，不能据此直接换算带宽或毫秒。

在 `View._setupContainer` 看 Retina 倍率，CSS 尺寸可以没变，绘制缓冲却已放大。继续核对有效视口和离屏目标。

## 为什么只是 2D 界面也会吃掉预算？

九宫格边框、透明阴影、文字和特效可能都覆盖面板中央。多张小图拆成很多状态，容易先压到 CPU 提交；几个整屏多采样 Pass，反而更值得先查 GPU。

大量动态 Label 还要看文字排版。不要用 Overdraw 热图替代设备耗时。

把黑幕的 `node.opacity` 从 150 改到 50，只改合成颜色，没有缩小外框。

节点透明度入口会标脏；但从非零改为 **0** 有个关键边界：RenderFlow 子树遍历对普通孩子会跳过 `_opacity === 0` 或不在活动层级的节点。

不能把这条 CPU 跳过规则套到纹理内部的透明像素。

<a name="reading"></a>

### 源码精读：为什么半透明从 150 调到 50，覆盖估算还没变？

**1. 先拿到真实绘制尺寸**<br>
[CCView.js:1059–1073](../../engine/2.4.15engine/cocos2d/core/platform/CCView.js#L1059-L1073)

```js
    var devicePixelRatio = view._devicePixelRatio = 1;
    if(CC_JSB){
        // view.isRetinaEnabled only work on web.
        if(globalThis.oh) {
            devicePixelRatio = view._devicePixelRatio = globalThis.oh.devicePixelRatio;
        } else {
            devicePixelRatio = view._devicePixelRatio = window.devicePixelRatio;
        }
    }else if (view.isRetinaEnabled()) {
        devicePixelRatio = view._devicePixelRatio = Math.min(view._maxPixelRatio, window.devicePixelRatio || 1);
    }
    // Setup canvas
    locCanvas.width = w * devicePixelRatio;
    locCanvas.height = h * devicePixelRatio;
},
```

Web 开启 Retina 时，实际倍率还受上限约束。画布宽高都乘有效倍率，同一 CSS 尺寸下若倍率从 1 到 2，基础绘制面积变成四倍。估算时还要核对视口是否铺满。

**2. 找遍历直接跳过子节点的条件**<br>
[render-flow.js:96–104](../../engine/2.4.15engine/cocos2d/core/renderer/render-flow.js#L96-L104)

```js
let children = node._children;
for (let i = 0, l = children.length; i < l; i++) {
    let c = children[i];

    // Advance the modification of the flag to avoid node attribute modification is invalid when opacity === 0.
    c._renderFlag |= worldDirtyFlag;
    if (!c._activeInHierarchy || c._opacity === 0) continue;

    _cullingMask = c._cullingMask = c.groupIndex === 0 ? cullingMask : 1 << c.groupIndex;
```

这条路径跳过未在活动层级中的节点和 `_opacity === 0` 的孩子。150 与 50 都不等于零。把黑幕调淡不等于撤掉一张全屏矩形，逐像素透明也不等于整个节点透明度为零。

**3. 把裁剪模式下的四边形宽度算出来**<br>
[simple.js:52–62](../../engine/2.4.15engine/cocos2d/core/renderer/webgl/assemblers/sprite/2d/simple.js#L52-L62)

```js
updateVerts (sprite) {
    let node = sprite.node,
        cw = node.width, ch = node.height,
        appx = node.anchorX * cw, appy = node.anchorY * ch,
        l, b, r, t;
    if (sprite.trim) {
        l = -appx;
        b = -appy;
        r = cw - appx;
        t = ch - appy;
    }
```

看 `trim` 为真的分支，右边减左边仍是 `cw`，上下差仍为 `ch`。改变锚点可以平移四边形，不能自动缩小面积。若 8 张图都完整覆盖 1080p，候选点次仍是 16588800。

**4. 给覆盖估算标出适用范围**<br>
[base-renderer.js:377–386](../../engine/2.4.15engine/cocos2d/renderer/core/base-renderer.js#L377-L386)

```js
if (pass._depthTest) {
  device.enableDepthTest();
  device.setDepthFunc(pass._depthFunc);
}
if (pass._depthWrite) {
  device.enableDepthWrite();
}

// stencil
device.setStencilTest(pass._stencilTest);
```

深度测试、写入和模板状态还会改变通过条件。上面的数是按几何面积累加，不是设备端实际着色次数，也不能用它直接断言 20 FPS 的唯一原因。

## 工程实验：OverdrawProbe 逐层开关

在编辑器建 8 张不同调色的半透明全屏 Sprite，保持同一纹理与材质、居中锚点、无额外裁剪。关闭会自动把缩放后几何重新拉满的控制逻辑。用独立控制面板运行以下片段：

```ts
function configure(layers: cc.Node[], count: number, scale: number) {
    layers.forEach((node, i) => {
        node.active = i < count;
        node.scale = scale;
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

只改贴图而不改实际几何，不能直接引用这笔收益。Simple Sprite 构造矩形参考尺寸、锚点、裁剪信息，随后 `Assembler2D` 变换四角，不扫描纹理轮廓。

检查实际程序变体和深度模板设置后才能判断哪些步骤可提前拒绝。即使丢弃后不写颜色，也不表示前面的 UV 插值与 Alpha 采样没有成本。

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
<summary>按讲解顺序查阅 · 9 处源码</summary>

**Overdraw 与 Fill Rate 各量什么？**

- View._setupContainer　[CCView.js:1053](../../engine/2.4.15engine/cocos2d/core/platform/CCView.js#L1053)
- CSS 尺寸　[CCView.js:1083](../../engine/2.4.15engine/cocos2d/core/platform/CCView.js#L1083)
- 有效视口　[base-renderer.js:164](../../engine/2.4.15engine/cocos2d/renderer/core/base-renderer.js#L164)

**为什么只是 2D 界面也会吃掉预算？**

- 节点透明度入口　[CCNode.js:1360](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L1360)
- RenderFlow 子树遍历　[render-flow.js:96](../../engine/2.4.15engine/cocos2d/core/renderer/render-flow.js#L96)

**1024×1024 的粒子只有中间 100×100 发光**

- Simple Sprite 构造矩形　[simple.js:52](../../engine/2.4.15engine/cocos2d/core/renderer/webgl/assemblers/sprite/2d/simple.js#L52)
- Assembler2D　[assembler-2d.js:44](../../engine/2.4.15engine/cocos2d/core/renderer/assembler-2d.js#L44)
- 实际程序变体　[program-lib.js:200](../../engine/2.4.15engine/cocos2d/renderer/core/program-lib.js#L200)
- 深度模板设置　[base-renderer.js:377](../../engine/2.4.15engine/cocos2d/renderer/core/base-renderer.js#L377)

</details>

## 本课小结与验收

先交覆盖估算，再交同一设备上的可反驳对照，不能用 DrawCall 或单次 FPS 代替二者。

第 54 课用 RendererLab 把属性写入、提交与像素结果串起来。

---

[上一课：52 特殊渲染](../s52_special_renderers/README.md)　·　[下一课：54 渲染复盘](../s54_claim_render_lab/README.md)

[课程首页](../README.md)　·　[全部课次](../课程大纲.md)
