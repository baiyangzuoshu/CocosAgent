# 第 55 课｜性能问题的四个维度：CPU、GPU、Memory、IO

Creator 3.8.7 · Web · Stage05<br>
[LevelUp L055 原课](https://notes.yoyoufun.cn/002-cocos/进阶课程/05_Performance/L055-性能问题的四个维度CPU_GPU_Memory_IO.html) · [2.4.15 同课](../../learn_2.4cocoscreator/s55_performance_lab/README.md)

> **关键点**　商城首开等了 800 ms，不一定有一帧执行了 800 ms。把文件等待、主线程工作、内存峰值和 GPU 负载分开测。

**本课目标：** 玩家说“商城很卡”，你会先改图片、删脚本，还是合批？把一次具体操作拆成 CPU、GPU、Memory 和 IO 四条线，给每种猜测安排一个能推翻它的实验。

[源码精读](#reading) · [实验结果](#lab) · [练习](#practice) · [源码定位](#sources)

## 先问：卡在哪一刻？

同一台手机上的四条反馈，可以对应四次完全不同的调查：

- **第一次点商城，停了约 800 ms。** 从点下入口到能操作首屏计时。期间如果加载动画仍流畅，那是等结果；如果动画也不动，先找有没有一条特别长的主线程任务。

  800 ms 的等待不一定是一帧用了 800 ms。

- **商品已经齐了，滚动却一直不流畅。** 固定滚动轨迹，看连续帧，而不是再量一遍下载时间。
- **来回开关，越用越慢。** 在每次退出的同一时刻比较存活对象和回收，不能拿第十次打开时的峰值与第一次关闭后的值比。

- **大图第一次出现时抖一下。** 先让它加载完成，延迟一会儿才显示。抖动跟着哪一步走？用这组对照分开交付、首次上传、程序准备与文字首次用字。

![一次商城首开包含资源等待、解码、实例化和首屏显示。滚动低帧要另测更新与像素；多轮退出要查持有。](../../docs/cocos-creator-levelup/55.svg)

先写下设备、系统、浏览器或原生包、构建模式、实际绘制尺寸、目标帧率、商品数量、冷热状态和操作步骤。

否则一条“优化后 60 FPS”既没交代优化了哪段时间，也无法让另一个人重做这次测量。

## 一、CPU：这一帧谁在忙？

更新价格、遍历商品、创建 Item、计算 Layout、准备顶点以及向图形接口提交命令，都需要 CPU。

假设列表有 100 个条目，价格没变，每帧仍逐项拼接文案、排序、请求排版。即使最后没有像素变化，前面的计算也已经付费。

在浏览器 Performance 里选一条长帧，从调用栈找耗时最多的函数，再把文案计算改成只在数据变化时触发。保持数据、显示结果和操作相同。

如果调用次数减少了，主线程长帧没变，继续查布局、引擎提交或阻塞，别把少掉的循环直接换算成帧率收益。

## 二、GPU：相同的一批，屏幕上要算多少次？

四张覆盖全屏的透明图可以共用材质，但大量位置仍会重复采样、混合和写回。把每层宽高各减半，几何覆盖变成原来的四分之一。再恢复原图，另做一组只改变实际渲染分辨率的对照。

用截帧确认提交、材质和目标尺寸，主线程记录与设备 GPU 时间分开看。

如果脚本耗时相近而帧间隔明显随覆盖面积变化，值得追查填充和带宽。它不直接证明某个 Shader 有问题。反过来，DrawCall 少了也不能证明像素工作量少了。参看[透明层实验](../s53_overdraw/README.md)。

## 三、Memory：高位稳定、持续增长、周期性尖峰

JS 堆保留着商品数据与回调，原生堆还可能包含音频、骨骼和解码中间数据，设备上另有纹理与缓冲。先分开统计，再查它们是否对应同一份存储。不要把相互包含的计数直接求和。

第一次打开涨、随后稳定，先查常驻缓存和对象池上限。每轮都多出一批本应退出的 Item，沿引用找还指向它的监听、闭包、池或资源持有者。

存活量能回落，但每隔几秒出现回收尖峰，则查临时数组和字符串的分配频率。

**隐藏节点、销毁节点、释放资源、垃圾回收不是一个操作。** 对照释放申请与[赛季面板退出](../s36_board_teardown/README.md)，按底层纹理去重。

## 四、IO：文件到了，为什么还不能操作？

按时间标出请求发起、关键响应结束、资源回调、第一批 Item 绑定、首次显示和首次可交互。

文件读取、网络下载和 Bundle 依赖决定等多久；解压、解码也在加载路径上，却可能消耗 CPU 和临时内存。对照 fetch 的缓存判断和后续解析。

浏览器缓存命中和引擎已有 SpriteFrame 是两种热态。并行请求要找阻塞首屏的依赖，不能把每个请求的持续时间相加。

## 五、回到商城首页的 800 ms

给这一次打开记录先后关系：取得图片数据，解码并得到可用的 SpriteFrame，实例化商品，写入图文，Layout 确定尺寸，首次使用纹理，绘制半透明 UI。

真实引擎可以交错这些工作；只有在时间线上前一段确实挡住后一段，才把它们连成一条关键路径。

- **最后一张关键图很晚才返回**　保持页面不变，预先备好这张图。

  反例：不再等它，首屏依然同样慢。

- **回调后主线程被大量构造和布局占用**　保持首屏不变，把屏外条目推迟创建。

  反例：目标长帧仍在，调用栈指向别处。

- **数据齐全仍在大面积透明区域掉帧**　固定脚本，减小实际覆盖。

  反例：像素工作量下降，帧间隔却不变。

- **退出后旧页面仍被常驻回调持有**　只修正订阅寿命。

  反例：页面引用消失，但仍有其他对象逐轮增长。

不要拿压图去修脚本遍历，或拿删除 `update` 去解决像素覆盖。盲目删节点还可能把成本移到下一次创建。

比较时同时记录打开延迟、帧间隔分布与最慢帧、内存峰值和退出后的存活量。

## 六、3.8.7 的 Renderer 从哪一刻开始计时？

包含 Profiler 模块的 Web 测试包可以从 `cc` 导入 `profiler`，调用 `profiler.showStats()`。

先看指标配置和 showStats 注册的事件，再对照 `Director.tick`。以下限定正常推进、有渲染管线和有效相机、统计组件已初始化的路径。

- **Game Logic**　beforeUpdate 起表，afterUpdate 收表。不只你的脚本，也不是主线程的全部工作。

- **Renderer**　beforeDraw 内起表，afterRender 收表。不是 GPU 独占执行时间。

- **Present**　`afterRender` 起表，AFTER_DRAW 回调收表。不等于用户已经看见像素。

- **Frame time**　从更新前起算，到 `afterPresent` 的测量点。不等于两次浏览器回调的间隔。

- **GFX Texture / Buffer Mem**　设备记录的字节数除以 1024²。不是整个进程内存或 JS 堆。

Root 提交路径中，`pipeline.render` 返回后发出 `AFTER_RENDER`，再调用 `device.present()`。

上述计时使用 `performance.now()`；`PerfCounter.end` 做的是时间戳相减。CPU 可能在提交、准备数据或等待，GPU 也可能异步工作。

仅凭 Renderer 高不能断定 Shader 慢，Renderer 低也不能排除 GPU 忙。

还有个算术陷阱：`AFTER_UPDATE` 与 `BEFORE_DRAW` 之间有销毁和系统后处理，三个分段之和不必等于整段。

统计也并非帧帧原样显示：窗口常量是 500 毫秒，FPS 以计数和实际经过时间估计，设备计数在间隔判断后读取。平均值、抽样值与某一帧的抓取结果不可互相替代。

<a name="reading"></a>

### 源码精读：商城页面的 Renderer 和 Present 在哪里分界？

**1. 先从冷开与热开的差别中排掉一种误判**<br>
[load.ts:104–118](../../engine/3.8.7engine/cocos/asset/asset-manager/load.ts#L104-L118)

```ts
function fetch (task, done): void {
    const item = task.output = task.input as RequestItem;
    const { options, isNative, uuid, file } = item;
    const { reloadAsset } = options;

    if (file || (!reloadAsset && !isNative && assets.has(uuid))) {
        done();
        return;
    }

    packManager.load(item, task.options, (err, data): void => {
        item.file = data;
        done(err);
    });
},
```

已持有 `file` 就结束取件；否则要同时满足未要求 `reloadAsset`、不是原生文件请求、UUID 已命中对象缓存。`done()` 交回管线，不负责实例化商城条目。即使跳过取件，仍要单独量首屏装配。

**2. 先在帧里划出没有归入这两个计时器的区间**<br>
[director.ts:788–801](../../engine/3.8.7engine/cocos/game/director.ts#L788-L801)

```ts
    this.emit(DirectorEvent.AFTER_UPDATE);
    // Destroy entities that have been removed recently
    CCObject._deferredDestroy();

    // Post update systems
    for (let i = 0; i < this._systems.length; ++i) {
        this._systems[i].postUpdate(dt);
    }
}

this.emit(DirectorEvent.BEFORE_DRAW);
uiRendererManager.updateAllDirtyRenderers();
this._root!.frameMove(dt);
this.emit(DirectorEvent.AFTER_DRAW);
```

普通帧发出 `AFTER_UPDATE` 后，先清理销毁队列并执行系统 `postUpdate`，然后才发 `BEFORE_DRAW`。实验中 105 到 107 ms 的两毫秒仍在整帧里，但既没有算进逻辑，也还没开始计 Renderer。

**3. 同一个时刻结束 render、启动 present**<br>
[profiler.ts:555–568](../../engine/3.8.7engine/cocos/profiler/profiler.ts#L555-L568)

```ts
    const now = performance.now();
    (this._profilerStats.render.counter as PerfCounter).start(now);
}

/** @mangle */
public afterRender (): void {
    const profilerStats = this._profilerStats;
    if (!profilerStats || !this._inited) {
        return;
    }
    const now = performance.now();
    (profilerStats.render.counter as PerfCounter).end(now);
    (profilerStats.present.counter as PerfCounter).start(now);
}
```

前两行是 `beforeDraw` 尾部。后面的 `afterRender` 先确认统计已经初始化，再用同一个 `now` 交接两个计数器。以 107 ms 起表、113 ms 交接，Renderer 得到 6 ms。

**4. 对照 Root 的真实提交顺序**<br>
[root.ts:800–803](../../engine/3.8.7engine/cocos/root.ts#L800-L803)

```ts
director.emit(Director.EVENT_BEFORE_RENDER);
this._pipeline.render(cameraList);
director.emit(Director.EVENT_AFTER_RENDER);
this._device.present();
```

`_pipeline.render` 返回后先通知 `AFTER_RENDER`，再执行 `present()`。因此前一段结束时，提交后的这一步还没开始，不能把两段当成同一项 GPU 测量。

**5. 显示值与逐帧计时不必同步**<br>
[profiler.ts:577–585](../../engine/3.8.7engine/cocos/profiler/profiler.ts#L577-L585)

```ts
const now = performance.now();
(profilerStats.frame.counter as PerfCounter).end(now);
(profilerStats.fps.counter as PerfCounter).frame(now);
(profilerStats.present.counter as PerfCounter).end(now);

if (now - this.lastTime < _average) {
    return;
}
this.lastTime = now;
```

`afterPresent` 在 `AFTER_DRAW` 回调中结束 `present`，115 减 113 得 2 ms。注意窗口判断在收表之后，后续设备计数却在它之后才读取。不能把面板每一个数字都对齐到同一次瞬时卡顿。

<a name="practice"></a>

## 七、练习

1. 主线程很忙还是设备画像素很忙，如何区分？
2. 为什么切换场景慢，既要看 IO 又要看 CPU？
3. 内存高就是泄漏吗？
4. 为什么写明设备与复现方式？

<details>
<summary>展开参考答案</summary>

1. 先测同一动作的主线程和可用的 GPU 时间，再单独改变逻辑量或像素量。两者可能重叠，不能把两个时长直接相加。没有 GPU 计时就报告支持或反对哪种解释。

2. 请求结束之后还有解析、创建、激活和布局；给请求与场景首帧分别打点。
3. 不是。找本应结束的对象和保留路径。即使总量看起来稳定，某个不应存在的引用也可能没有解除。

4. 同一操作换分辨率、数据量、温度、平台或缓存状态，限制因素就可能改变。对照前后每次只改一个条件，并复查画面、交互和下一次打开。

</details>

## 八、编辑器实验：PerformanceDimensionLab

在本版独立 Web 测试场景创建 `ControlPanel`，并列放一个初始关闭的 `OverdrawLayer`。层下放四张重叠的全屏半透明 Sprite，不挂输入组件。

另准备一张按 SpriteFrame 导入的 `assets/resources/perf-lab/large-image.png`，不要在首场景里静态引用这张待测图。

这里选择图片下的 `spriteFrame` 子资源，不能直接沿用 2.x 的图片查询键。

新建 `PerformanceDimensionLab.ts`，挂到一直活动的 ControlPanel，拖好层引用。

把五个按钮分别接到下面的两个切换、分配、清空和加载方法。**这是 Creator 工程代码，不能当作 Deno 文件运行。**

<details>
<summary>展开工程脚本 · TypeScript（49 行）</summary>

```ts
import { _decorator, Component, isValid, Node, resources, SpriteFrame } from 'cc';
const { ccclass, property } = _decorator;

@ccclass('PerformanceDimensionLab')
export class PerformanceDimensionLab extends Component {
    @property(Node) overdrawLayer: Node | null = null;
    private cpuEnabled = false;
    private checksum = 0;
    private retained: number[][] = [];
    private loading = false;

    toggleCpu() {
        this.cpuEnabled = !this.cpuEnabled;
        if (!this.cpuEnabled) console.log('末次计算', this.checksum);
    }

    update(dt: number) {
        if (!this.cpuEnabled) return;
        let total = 0;
        for (let i = 0; i < 200000; ++i) total += Math.sqrt(i + dt);
        this.checksum = total;
    }

    toggleGpu() {
        const layer = this.overdrawLayer;
        if (layer) layer.active = !layer.active;
    }

    allocateMemory() {
        if (this.retained.length) return;
        for (let i = 0; i < 2000; ++i) {
            this.retained.push(new Array<number>(100).fill(i));
        }
    }

    clearMemory() { this.retained.length = 0; }

    loadResource() {
        if (this.loading) return;
        this.loading = true;
        const begin = performance.now();
        resources.load('perf-lab/large-image/spriteFrame', SpriteFrame, (err, frame) => {
            if (!isValid(this, true)) return;
            this.loading = false;
            if (err || !frame) { console.warn('加载失败', err); return; }
            console.log('交付 SpriteFrame 耗时 ms', performance.now() - begin);
        });
    }
}
```

</details>

先记录全关的基线。每次只开一项，观察完关闭或重置后再做下一项。

- **CPU**：打开后每帧增加 20 万次计算。看稳定阶段的脚本调用栈，不要逐帧打印。弱设备先用更小次数，记录实际值。
- **GPU**：第一次激活也可能产生 CPU 工作；丢开切换帧，比较后续稳定帧。再保持四层不变，仅缩小绘制区域。

- **Memory**：一次保留 2,000 个长度为 100 的数组，再点不叠加。清空后比对堆快照的保留路径；解除引用不保证立刻执行 GC，也不表示纹理已释放。

- **IO**：等回调结束后再按一次加载。用 Network 判断是否有真实传输。

  这里只量到 SpriteFrame 交付，若要量首次显示，另做绑定到 Sprite 的对照，保留到首次绘制的时间。不要强制释放其他页面还在用的资源。

## 九、为什么图片更小，商城反而开得更慢？

假设同一张 `1024 × 1024` 图片换了文件编码，传输少花 90 ms，但该设备解码多用 120 ms。

二者在首屏关键路径上串行，其他条件不变，总时间**增加 30 ms**。

两次若最终都是 RGBA8、单层、无 mipmap，则基础级仍是 `1024 × 1024 × 4 = 4 MiB`。

文件变小没有改变这笔存储，解码中间数据与上传还可能同时存在。要把下载量、解码栈、首帧、峰值、设备格式支持和画质放回同一次比较。

### 独立实验：用相同条件重算商城首开

<a name="lab"></a>

在本课目录运行[独立实验](src/main.ts)：

```powershell
deno run src/main.ts
```

**模型结果**　首开时间是教学输入，不是设备跑分

| 条件 | 点击到可用 | 相对冷开 |
| --- | --- | --- |
| 普通冷开 | 800 ms | 基线 |
| 热开（只缩短等待） | 220 ms | 少 580 ms |
| 换编码后冷开 | 830 ms | 多 30 ms |

同一组帧内时间戳下，Renderer 为 6 ms，Present 为 2 ms，另有 2 ms 不在这些分段里。

<details>
<summary>展开完整运行日志</summary>

```text
CPU 计算次数: 0 / 200000 / 0
GPU 候选覆盖: 3686400 / 921600
Memory 保留元素: 0 / 200000 / 200000 / 0
IO 查询: perf-lab/large-image/spriteFrame 冷 800 热 220 ms
压图后: 首开 830 ms 基础纹理 4 MiB
面板: Logic 5 Renderer 6 Present 2 未覆盖 2 ms
```

</details>

**日志读法：** 前两项分别切换计算、缩小四层矩形。第三项连续尝试分配两次，再清空。

第四项以首次缺失和第二次命中为输入，假设从点击到发起耗时 20 ms，等待为 600 或 20 ms，随后固定用 120 ms 解码、60 ms 构建首屏。

这里只改变等待时间以隔离变量；真实热缓存还可能跳过解码。压图用另一份冷缓存做对照。

最后一行另取一帧：起点、更新后、绘制段起点、渲染后和绘制后分别为 100、105、107、113、115 ms。

`Renderer = 113 − 107`，`Present = 115 − 113`，而 105 到 107 之间的 2 ms 仍在整帧内。

不能套用 2.x 的 Renderer 起止位置。

**这些是可复算的输入，不是设备实测；独立实验不请求文件，也不运行图形接口。**

<a name="sources"></a>

## 源码定位

<details>
<summary>按讲解顺序查阅 · 18 处源码</summary>

**三、Memory：高位稳定、持续增长、周期性尖峰**

- 释放申请　[release-manager.ts:208](../../engine/3.8.7engine/cocos/asset/asset-manager/release-manager.ts#L208)

**四、IO：文件到了，为什么还不能操作？**

- fetch 的缓存判断　[load.ts:104](../../engine/3.8.7engine/cocos/asset/asset-manager/load.ts#L104)
- 后续解析　[load.ts:120](../../engine/3.8.7engine/cocos/asset/asset-manager/load.ts#L120)

**六、3.8.7 的 Renderer 从哪一刻开始计时？**

- Profiler 模块　[profiler.ts:1](../../engine/3.8.7engine/exports/profiler.ts#L1)
- profiler.showStats()　[profiler.ts:231](../../engine/3.8.7engine/cocos/profiler/profiler.ts#L231)
- 指标配置　[profiler.ts:73](../../engine/3.8.7engine/cocos/profiler/profiler.ts#L73)
- showStats 注册的事件　[profiler.ts:253](../../engine/3.8.7engine/cocos/profiler/profiler.ts#L253)
- Director.tick　[director.ts:767](../../engine/3.8.7engine/cocos/game/director.ts#L767)
- beforeUpdate 起表，afterUpdate 收表　[profiler.ts:481](../../engine/3.8.7engine/cocos/profiler/profiler.ts#L481)
- beforeDraw 内起表　[profiler.ts:555](../../engine/3.8.7engine/cocos/profiler/profiler.ts#L555)
- afterRender 收表　[profiler.ts:560](../../engine/3.8.7engine/cocos/profiler/profiler.ts#L560)
- AFTER_DRAW 回调收表　[profiler.ts:571](../../engine/3.8.7engine/cocos/profiler/profiler.ts#L571)
- 设备记录的字节数除以 1024²　[profiler.ts:590](../../engine/3.8.7engine/cocos/profiler/profiler.ts#L590)
- Root 提交路径　[root.ts:793](../../engine/3.8.7engine/cocos/root.ts#L793)
- PerfCounter.end　[perf-counter.ts:42](../../engine/3.8.7engine/cocos/profiler/perf-counter.ts#L42)
- 窗口常量是 500 毫秒　[profiler.ts:43](../../engine/3.8.7engine/cocos/profiler/profiler.ts#L43)
- FPS 以计数和实际经过时间估计　[perf-counter.ts:57](../../engine/3.8.7engine/cocos/profiler/perf-counter.ts#L57)
- 设备计数在间隔判断后读取　[profiler.ts:582](../../engine/3.8.7engine/cocos/profiler/profiler.ts#L582)

</details>

## 本课小结

一份可复查的结论要交代：谁在什么环境下做了什么、哪一段最慢、怎样单独改变它、复测改善多少、有没有把代价转移到内存或下一次操作。

原课程接下来讨论 FPS、帧时间、刷新率与帧预算；本地这一组到 L055 为止。

---

[上一课：54 渲染复盘](../s54_render_review/README.md)

[课程首页](../README.md)　·　[全部课次](../课程大纲.md)
