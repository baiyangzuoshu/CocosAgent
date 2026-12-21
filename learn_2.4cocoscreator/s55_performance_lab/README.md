# 第 55 课｜性能问题的四个维度：CPU、GPU、Memory、IO

Creator 2.4.15 · WebGL · Stage05<br>
[LevelUp L055 原课](https://notes.yoyoufun.cn/002-cocos/进阶课程/05_Performance/L055-性能问题的四个维度CPU_GPU_Memory_IO.html) · [3.8.7 同课](../../learn_3.8cocoscreator/s55_performance_evidence/README.md)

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

**隐藏节点、销毁节点、释放资源、垃圾回收不是一个操作。** 从 Asset 的手动持有追到释放检查，按底层纹理去重。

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

## 六、2.4.15 的 Renderer 从哪一刻开始计时？

在 WebGL 调试包里可用 `cc.debug.setDisplayStats(true)` 打开统计。

入口会检查 profiler 是否存在以及是否是 Canvas 渲染。查看 CCProfiler 的指标表：帧率、Draw Call、帧耗时、游戏逻辑、渲染和模式。

这里没有单独列出 GPU 完成时间、JS 堆、纹理内存或网络等待。

接下来同时打开 showStats 的监听和非编辑器 mainLoop。先限定普通未暂停帧，没有切场景或清空 Director。

- `t0` · **`BEFORE_UPDATE`**　用 `cc.director._lastUpdate` 启动 frame、logic。

- `t1` · **`AFTER_UPDATE`**　取 `performance.now()` 结束 logic，启动 render。

- `t2` · **`AFTER_DRAW`**　取 `performance.now()` 结束 render、frame，读 drawCalls，累计 FPS。

第一处的时间值来自 `calculateDeltaTime`，不是在 `beforeUpdate` 内重新打的当前时间戳。第二处**不是** `BEFORE_DRAW`。

顺着 AFTER_UPDATE 后面的几行，看到了什么？`Obj._deferredDestroy()` 发生在事件返回之后、绘制之前。

于是本路径中，排在 profiler 的 `afterUpdate` 之后的监听、延迟清理、渲染遍历和提交都可能落入 `t2 - t1`。

一次递归销毁的 CPU 工作，完全可能体现在名叫 Renderer 的区间里。

`PerfCounter.end` 做的是两个时间戳相减。没有任何一步在这里读取设备的 GPU 计时。

暂停时更新事件可能不发，而绘制仍继续，不能拿这时的分段读数直接和正常帧相减。

### 为什么面板值和录制里的那一帧不完全一样？

`Counter.human` 按配置选择平均值或当前值。几个时间项配置了 500 毫秒窗口；`FPS` 按累计帧数和实际经过时间计算。

Draw Call 项没有相同的 average 配置。别把面板中同一行时刻看到的数字都当作同一条长帧的精确分解。

`renderer.render` 在渲染前重置设备绘制计数，有场景时在流程返回后读回结果。

WebGL `Device.draw` 在绘制数量非零的分支调用 `drawElements` 或 `drawArrays`，再加计数。

这个值既不是 Sprite 数，也不是耗时。甚至面板自己也会创建常驻节点、调试相机和 Label。做 A/B 实验要保持统计开关一致，再单独复测关掉面板的情形。

<a name="reading"></a>

### 源码精读：商城退出时的工作，为什么可能计入 Renderer？

**1. 先从冷开与热开的差别中排掉一种误判**<br>
[load.js:91–102](../../engine/2.4.15engine/cocos2d/core/asset-manager/load.js#L91-L102)

```js
function fetch (task, done) {
    var item = task.output = task.input;
    var { options, isNative, uuid, file } = item;
    var { reload } = options;

    if (file || (!reload && !isNative && assets.has(uuid))) return done();

    packManager.load(item, task.options, function (err, data) {
        item.file = data;
        done(err);
    });
},
```

已有 `file`，或未指定 `reload`、不是原生文件请求且 `assets` 命中 UUID，都能跳过下面的 `packManager.load`。这里的 `done()` 只结束取件步骤，不能据此判断页面已经可点。实验的 600 ms 和 20 ms 是两种等待输入，不是这个分支的保证值。

**2. 逻辑结束时立刻开始计渲染**<br>
[CCProfiler.js:105–114](../../engine/2.4.15engine/cocos2d/core/utils/profiler/CCProfiler.js#L105-L114)

```js
function afterUpdate () {
    let now = performance.now();
    if (cc.director.isPaused()) {
        _stats['frame']._counter.start(now);
    }
    else {
        _stats['logic']._counter.end(now);
    }
    _stats['render']._counter.start(now);
}
```

未暂停的普通帧里，同一个 `now` 既结束 `logic` 又启动 `render`。代入实验时间戳，105 ms 就已经开始计时，尽管绘制要到 107 ms 才开始。

**3. 把清理点放回事件之间**<br>
[CCDirector.js:131–142](../../engine/2.4.15engine/cocos2d/core/CCDirector.js#L131-L142)

```js
    this.emit(cc.Director.EVENT_AFTER_UPDATE, deltaTime);

    // Destroy entities that have been removed recently
    Obj._deferredDestroy();
}

// Render
this.emit(cc.Director.EVENT_BEFORE_DRAW, deltaTime);
renderer.render(this._scene, deltaTime);

// After draw
this.emit(cc.Director.EVENT_AFTER_DRAW, deltaTime);
```

调用 `Obj._deferredDestroy()` 时，统计监听器已经收到更新结束事件。若退出商城时同步清理许多孩子，这段 CPU 时间也能推高 Renderer。只盯住 `renderer.render` 会漏算它。

**4. 在绘制后核对终点**<br>
[CCProfiler.js:123–128](../../engine/2.4.15engine/cocos2d/core/utils/profiler/CCProfiler.js#L123-L128)

```js
function afterDraw () {
    let now = performance.now();
    _stats['render']._counter.end(now);
    _stats['draws']._counter.value = cc.renderer.drawCalls;
    _stats['frame']._counter.end(now);
    _stats['fps']._counter.frame(now);
```

`afterDraw` 用一次采样结束 `render` 和 `frame`，绘制次数另从 `cc.renderer.drawCalls` 取。115 减 105 得 10 ms，其中含绘制前的 2 ms。这个差值既不是 DrawCall 的个数，也不是 GPU 独占用时。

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

本版从 resources 包用无扩展名的图像路径与 `cc.SpriteFrame` 类型一起查询。

新建 `PerformanceDimensionLab.ts`，挂到一直活动的 ControlPanel，拖好层引用。

把五个按钮分别接到下面的两个切换、分配、清空和加载方法。**这是 Creator 工程代码，不能当作 Deno 文件运行。**

<details>
<summary>展开工程脚本 · TypeScript（48 行）</summary>

```ts
const { ccclass, property } = cc._decorator;

@ccclass
export default class PerformanceDimensionLab extends cc.Component {
    @property(cc.Node) overdrawLayer: cc.Node | null = null;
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
        cc.resources.load('perf-lab/large-image', cc.SpriteFrame, (err, frame) => {
            if (!cc.isValid(this, true)) return;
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

  这里只量到 SpriteFrame 交付，若要量首次显示，另做绑定到 Sprite 的对照，记录到首次绘制的时间。

  注意[本版普通图像的上传与加载事件](../s46_texture_budget/README.md)：调用图形接口可能早于资源回调，不能把回调后到首次绘制的整段时间当成纹理上传。不要强制释放其他页面还在用的资源。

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

同一组帧内时间戳下，Renderer 为 10 ms，其中 2 ms 发生在进入绘制之前。

<details>
<summary>展开完整运行日志</summary>

```text
CPU 计算次数: 0 / 200000 / 0
GPU 候选覆盖: 3686400 / 921600
Memory 保留元素: 0 / 200000 / 200000 / 0
IO 查询: perf-lab/large-image 冷 800 热 220 ms
压图后: 首开 830 ms 基础纹理 4 MiB
面板: Logic 5 Renderer 10（含绘制前 2）ms
```

</details>

**日志读法：** 前两项分别切换计算、缩小四层矩形。第三项连续尝试分配两次，再清空。

第四项以首次缺失和第二次命中为输入，假设从点击到发起耗时 20 ms，等待为 600 或 20 ms，随后固定用 120 ms 解码、60 ms 构建首屏。

这里只改变等待时间以隔离变量；真实热缓存还可能跳过解码。压图用另一份冷缓存做对照。

最后一行另取一帧：起点、更新后、绘制段起点、渲染后和绘制后分别为 100、105、107、113、115 ms。

`Renderer = 115 − 105`，包含实际进入绘制前的 2 ms，不要据此认定 GPU 忙了 10 ms。

**这些是可复算的输入，不是设备实测；独立实验不请求文件，也不运行图形接口。**

<a name="sources"></a>

## 源码定位

<details>
<summary>按讲解顺序查阅 · 19 处源码</summary>

**三、Memory：高位稳定、持续增长、周期性尖峰**

- Asset 的手动持有　[CCAsset.js:293](../../engine/2.4.15engine/cocos2d/core/assets/CCAsset.js#L293)
- 释放检查　[releaseManager.js:224](../../engine/2.4.15engine/cocos2d/core/asset-manager/releaseManager.js#L224)

**四、IO：文件到了，为什么还不能操作？**

- fetch 的缓存判断　[load.js:91](../../engine/2.4.15engine/cocos2d/core/asset-manager/load.js#L91)
- 后续解析　[load.js:104](../../engine/2.4.15engine/cocos2d/core/asset-manager/load.js#L104)

**六、2.4.15 的 Renderer 从哪一刻开始计时？**

- 入口　[CCDebug.js:365](../../engine/2.4.15engine/cocos2d/core/CCDebug.js#L365)
- CCProfiler 的指标表　[CCProfiler.js:41](../../engine/2.4.15engine/cocos2d/core/utils/profiler/CCProfiler.js#L41)
- showStats 的监听　[CCProfiler.js:164](../../engine/2.4.15engine/cocos2d/core/utils/profiler/CCProfiler.js#L164)
- 非编辑器 mainLoop　[CCDirector.js:104](../../engine/2.4.15engine/cocos2d/core/CCDirector.js#L104)
- BEFORE_UPDATE　[CCProfiler.js:97](../../engine/2.4.15engine/cocos2d/core/utils/profiler/CCProfiler.js#L97)
- AFTER_UPDATE　[CCProfiler.js:105](../../engine/2.4.15engine/cocos2d/core/utils/profiler/CCProfiler.js#L105)
- AFTER_DRAW　[CCProfiler.js:123](../../engine/2.4.15engine/cocos2d/core/utils/profiler/CCProfiler.js#L123)
- calculateDeltaTime　[CCDirector.js:202](../../engine/2.4.15engine/cocos2d/core/CCDirector.js#L202)
- AFTER_UPDATE 后面的几行　[CCDirector.js:131](../../engine/2.4.15engine/cocos2d/core/CCDirector.js#L131)
- PerfCounter.end　[perf-counter.js:22](../../engine/2.4.15engine/cocos2d/core/utils/profiler/perf-counter.js#L22)
- Counter.human　[counter.js:45](../../engine/2.4.15engine/cocos2d/core/utils/profiler/counter.js#L45)
- FPS　[perf-counter.js:37](../../engine/2.4.15engine/cocos2d/core/utils/profiler/perf-counter.js#L37)
- renderer.render　[index.js:126](../../engine/2.4.15engine/cocos2d/core/renderer/index.js#L126)
- Device.draw　[device.js:1365](../../engine/2.4.15engine/cocos2d/renderer/gfx/device.js#L1365)
- 面板自己　[CCProfiler.js:56](../../engine/2.4.15engine/cocos2d/core/utils/profiler/CCProfiler.js#L56)

</details>

## 本课小结

一份可复查的结论要交代：谁在什么环境下做了什么、哪一段最慢、怎样单独改变它、复测改善多少、有没有把代价转移到内存或下一次操作。

原课程接下来讨论 FPS、帧时间、刷新率与帧预算；本仓库收录的 LevelUp 主线到 L055 为止。

本地第 56 课接着追问：面板上的三次绘制，能否对应回节点树里的五个 Sprite？

---

[上一课：54 渲染复盘](../s54_claim_render_lab/README.md)　·　[下一课：56 节点树遍历与 Sprite 顺序提交（本地补充）](../s56_sprite_submission/README.md)

[课程首页](../README.md)　·　[全部课次](../课程大纲.md)
