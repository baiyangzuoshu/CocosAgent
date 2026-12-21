# 第 48 课｜DrawCall 是什么，CPU 在提交什么

Creator 2.4.15 · WebGL · Stage04<br>
[LevelUp L048 原课](https://notes.yoyoufun.cn/002-cocos/进阶课程/04_Renderer/L048-DrawCall是什么CPU在提交什么.html) · [3.8.7 同课](../../learn_3.8cocoscreator/s48_draw_call/README.md)

> **关键点**　DrawCall 记录绘制命令，不记录这条命令花了多久。减少提交能否提速，取决于原先最慢的是哪一段。

**本课目标：** 从一次 DrawCall 还原 CPU 准备的状态、资源与范围，把绘制命令、几何数量、像素工作和帧时间分别取证。

[源码精读](#reading) · [实验结果](#lab) · [练习](#practice) · [源码定位](#sources)

## 合并图集把 DrawCall 从 80 降到 20，低端机为什么仍是 30 FPS？

先确认是否锁帧，再给全屏半透明动画单设开关。若它的覆盖和多次混合才是最慢环节，提交再少也不解决像素压力。

反过来，如果主线程忙于成百上千个小对象的状态准备，减少提交就可能有价值。怎样给这两种解释找证据？

![CPU 为一次绘制准备资源、程序状态和索引范围，图形设备执行绘制命令。](../../docs/cocos-creator-levelup/48.svg)

## 把“画 600 个索引”补成一份完整指令

只有数量，设备不知道从哪里取数据。

还要确定目标和视口、Pass 与 Shader 变体、纹理及 Sampler、变换等 uniform、Blend/Depth/Stencil、顶点格式、顶点与索引缓冲、图元类型、起点和范围。

Renderer 将高级对象翻译成这些输入，GPU 不需要知道哪个 Sprite 叫 `Icon`、属于哪个 Prefab。

1. `RenderFlow.render` 完成场景树遍历与批次收尾，然后进入 ForwardRenderer。

   `ModelBatcher._flush` 从索引游标差取得非空范围，把顶点缓冲、索引缓冲、起点与数量装进 IA，再把 IA、Effect 和可见掩码放入 Model。

2. 相机提取 View，`BaseRenderer._render` 筛掩码和阶段。一个 Model 对零台、一台或多台相机可见；只有对应阶段的 Pass 才参与。

3. 逐 Pass 准备几何，按宏选程序、绑定参数，设置剔除、混合与深度模板，最后 `device.draw(start, count)`。

   着色程序和纹理绑定决定同一组顶点会怎样解释。

4. `Device.draw` 先处理状态，数量非零才走 `drawElements` 或 `drawArrays` 并增加计数。16 位索引从第 6 项开始，字节偏移为 12。

   Mask 用的空 IA 可以设置状态而不画三角形。

## 提交完成不等于 GPU 完成

CPU 需要筛选、验证、绑定并调用图形接口，后端可能缓存部分状态，跨语言或跨线程的代价也依平台而变，没有统一的每次提交耗时。

CPU 准备下一帧时 GPU 可能还在处理上一帧；若队列持续积压，CPU 也可能在同步点等待。

本版 `renderer.render` 重置并读取的是设备绘制计数，不是进入 `fillBuffers` 的次数。

两组人工样本都把 80 次降到 20 次。

第一组 CPU 从 12 ms 降到 7 ms，GPU 保持 5 ms；第二组 CPU 从 4 ms 降到 3 ms，GPU 仍为 18 ms。

假定能理想重叠且没有额外等待，用慢端作吞吐时间的粗估，前者由 12 变 7，后者始终是 18。

**这些输入不用于推导开头的 30 FPS**，只是说明提交变少与瓶颈被消除不是一回事。

提交、三角形和片元是三列。1000 个小批次若每次只有两个三角形，几何合计 2000 个；一份巨大网格可以一次提交几十万个三角形。

另一极端是只有两个三角形的全屏特效，每点却可能反复采样。

<a name="reading"></a>

### 源码精读：600 个索引到了设备端，DrawCall 在哪里加一？

**1. 循环单位是 Pass，不是 Sprite**<br>
[base-renderer.js:316–336](../../engine/2.4.15engine/cocos2d/renderer/core/base-renderer.js#L316-L336)

```js
for (let i = 0; i < passes.length; ++i) {
  let pass = passes[i];

  if (this._definesChanged) {
    pass._programKey = null;
  }

  let count = ia.count;

  // set vertex buffer
  if (ia._vertexBuffer) {
    device.setVertexBuffer(0, ia._vertexBuffer);
  }

  // set index buffer
  if (ia._indexBuffer) {
    device.setIndexBuffer(ia._indexBuffer);
  }

  // set primitive type
  device.setPrimitiveType(ia._primitiveType);
```

同一个 IA 的数量、顶点缓冲、索引缓冲和图元类型在 Pass 循环里使用。100 张四边形图合出 600 个索引，若两个有效 Pass 都用这段范围，就会用两次。

**2. 保留索引单位传给设备**<br>
[base-renderer.js:418–421](../../engine/2.4.15engine/cocos2d/renderer/core/base-renderer.js#L418-L421)

```js
  device.draw(ia._start, count);

  this._resetTextuerUnit();
}
```

调用传递的是 IA 的起点和数量。第二个 Pass 再画同一范围时，不会把第一遍用过的起点再往后推一次。

**3. 对照非零判断和统计位置**<br>
[device.js:1365–1384](../../engine/2.4.15engine/cocos2d/renderer/gfx/device.js#L1365-L1384)

```js
if (count) {
  // drawPrimitives
  if (next.indexBuffer) {
    gl.drawElements(
      this._next.primitiveType,
      count,
      next.indexBuffer._format,
      base * next.indexBuffer._bytesPerIndex
    );
  } else {
    gl.drawArrays(
      this._next.primitiveType,
      base,
      count
    );
  }

  // update stats
  this._stats.drawcalls++;
}
```

索引路径在这里才把起点乘每项字节数。起点为 6、每项 2 字节，两次都从 12 字节处读取。`count` 为 0 时，既不发出这两种绘制，也不增加这里的计数。计数没有记录每次覆盖多大面积。

## 从 100 个 Sprite 推到 200 个的工程对照

100 个 Simple Sprite 各 4 顶点、6 索引，合计 400 顶点、600 索引。

连续兼容时这 600 项可以一起提交；逐个切换状态则可能拆成 100 次。**顶点量并没有按相同比例减少。**

在编辑器使用同一容器和相机建 200 个同尺寸 Sprite，关掉动态合图以隔离变量。

用 DrawCallProbe 做三个状态，保持位置、颜色、可见数量和采样窗口不变。以下片段假设已在 Inspector 绑定两个有效帧和有序的组件数组。

```ts
function display(items: cc.Sprite[], frames: cc.SpriteFrame[], alternate: boolean) {
    cc.log('是否同纹理', frames[0].getTexture() === frames[1].getTexture());
    items.forEach((s, i) => { s.spriteFrame = frames[alternate ? i % 2 : 0]; });
}
```

- **A 组**　统一帧、材质并连续提交。

  帧捕获和 Profiler 的 DrawCall、Frame Time、CPU 提交区间。

- **B 组**　只在两张独立纹理间交替。

  先核对两帧的实际纹理身份，再与 A 比较。

- **C 组**　恢复同页，隔一个改不同程序的材质。

  记录 Pass、状态和相邻边界；另轮改用 Mask 比较模板开销。

测试时统计面板本身也可能产生绘制。保持面板开关、相机数与目标一致，另留一轮去掉探针的样本。不要把不同后端的整帧计数当作某一棵 UI 子树的实测值。

## 独立实验：同样的几何，几次提交？

<a name="lab"></a>

在本课目录运行[独立实验](src/main.ts)。限定普通二维单相机、一个匹配 Pass、缓冲充足，A/B/C 对应前面三组的材质版，不含真实 Mask。

另把同一范围交给两个 Pass，再人工送入一个空范围。

```powershell
deno run src/main.ts
```

**模型结果**　几何数量相同，提交次数不同

| 提交条件 | 100 张图 | 200 张图 |
| --- | --- | --- |
| 连续同状态 | 1 | 1 |
| 交替纹理 | 100 | 200 |
| 交替材质程序 | 100 | 200 |

<details>
<summary>展开完整运行日志</summary>

```text
80→20 次提交，两组慢端：12→7 / 18→18 ms
100 个 Sprite：600 索引，A/B/C 1/100/100
200 个 Sprite：1200 索引，A/B/C 1/200/200
双 Pass 偏移：12,12 B；空范围入口/绘制：1/0
提交/三角形/候选点次：1000/2000/64000 对 1/2/2073600
```

</details>

**日志读法：** 最后一行以 1000 个 8×8 的独立小图对照 1920×1080 的单次全屏绘制。前者虽然调用多，候选覆盖反而少。

模型只计算命令和工作量，未启动设备或测量 CPU、GPU。

## 为什么列表里一个红点也能影响整页？

按每个 Item 的 `Background、Icon、Label、RedDot` 顺序记录一帧。假设背景与图标共享纹理，文字换到字形页，红点再回普通页。

下一项可能接上红点，却无法跨过前一项文字。若背景、人物、伤害蒙层、前景相互覆盖，按纹理强行排序还会改变颜色。

只在无交叠且业务允许的区间重排，或合并固定装饰，再观察复用和遮挡是否正常。

<a name="practice"></a>

## 练习

1. **概念：** 从第 6 个索引开始画 12 项，步长改为 4，提交翻倍吗？
2. **应用：** 怎样说明 80 降到 20 确有价值？
3. **排错：** 红点上线后数字突增，先重做图集吗？

<details>
<summary>展开参考答案</summary>

1. 只改字节偏移到 24；范围长度与调用数并不自动增加。

2. 交出同设备、同画面下 CPU 与 GPU 时间、长帧、内存及视觉对照。即使锁在 30 FPS，节省 CPU 时间也可能有价值。

3. 先核定相机与统计范围，找到相邻提交，对照纹理、Pass、混合、模板、特殊组件和顺序。一次恢复一项，重测。

</details>

<a name="sources"></a>

## 源码定位

<details>
<summary>按讲解顺序查阅 · 11 处源码</summary>

**把“画 600 个索引”补成一份完整指令**

- RenderFlow.render　[render-flow.js:241](../../engine/2.4.15engine/cocos2d/core/renderer/render-flow.js#L241)
- ModelBatcher._flush　[model-batcher.js:135](../../engine/2.4.15engine/cocos2d/core/renderer/webgl/model-batcher.js#L135)
- 相机提取 View　[forward-renderer.js:57](../../engine/2.4.15engine/cocos2d/renderer/renderers/forward-renderer.js#L57)
- BaseRenderer._render　[base-renderer.js:157](../../engine/2.4.15engine/cocos2d/renderer/core/base-renderer.js#L157)
- 逐 Pass 准备几何　[base-renderer.js:316](../../engine/2.4.15engine/cocos2d/renderer/core/base-renderer.js#L316)
- 按宏选程序、绑定参数　[base-renderer.js:341](../../engine/2.4.15engine/cocos2d/renderer/core/base-renderer.js#L341)
- 剔除、混合与深度模板　[base-renderer.js:358](../../engine/2.4.15engine/cocos2d/renderer/core/base-renderer.js#L358)
- Device.draw　[device.js:1300](../../engine/2.4.15engine/cocos2d/renderer/gfx/device.js#L1300)
- 数量非零　[device.js:1365](../../engine/2.4.15engine/cocos2d/renderer/gfx/device.js#L1365)
- 空 IA　[model-batcher.js:42](../../engine/2.4.15engine/cocos2d/core/renderer/webgl/model-batcher.js#L42)

**提交完成不等于 GPU 完成**

- renderer.render　[index.js:126](../../engine/2.4.15engine/cocos2d/core/renderer/index.js#L126)

</details>

## 本课小结与验收

能给一条命令列出资源、状态和范围，也能给出高提交低覆盖、低提交高覆盖的反例。第 49 课把范围缩到相邻两个 Sprite，查清它们何时能合为一段。

---

[上一课：47 渲染状态](../s47_pixel_tests/README.md)　·　[下一课：49 相邻合批](../s49_mesh_batches/README.md)

[课程首页](../README.md)　·　[全部课次](../课程大纲.md)
