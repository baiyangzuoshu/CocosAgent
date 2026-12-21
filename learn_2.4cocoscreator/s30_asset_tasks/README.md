# 第 30 课｜resources.load / loadRes 背后的加载流程

Creator 2.4.15 · Web · Stage03<br>
[LevelUp L030 原课](https://notes.yoyoufun.cn/002-cocos/进阶课程/03_Runtime_Assets/L030-resources.load和loadRes背后的加载流程.html) · [3.8.7 同课](../../learn_3.8cocoscreator/s30_load_pipeline/README.md)

> **关键点**　资源请求返回、回调交付、列表项仍属于这次请求，是三个不同条件。复用时尤其要检查最后一项。

**本课目标：** 从 `cc.resources.load` 和兼容 `loadRes` 追到路径、依赖、缓存和回调。能判断一次加载何时可以使用、失败怎样退出、过期结果应该交给谁。

[源码精读](#reading) · [实验结果](#lab) · [练习](#practice) · [源码定位](#sources)

## 换装面板第一次打开，为何先出现 30 个空格？

点击换装后，脚本立即生成 30 个 Item，每个 Item 都请求自己的图标。第二次进入很快，第一次却要等；如果迅速关闭，还会报目标节点无效。

先别把三件事都归结为网速。**创建了多少 Item、发起了多少次逻辑请求、取了多少份文件、何时写回界面**是四组不同的数。

## 一、加载调用返回，不代表资源已经交付

先只留一个 Item。假设图片按精灵帧导入，在 `assets/resources/load-lab/` 中。预测 A、B、C 的顺序：

```js
console.log('A 提交');
cc.resources.load('load-lab/icon-a', cc.SpriteFrame, (err, frame) => {
    if (err) { console.error('失败', err); return; }
    console.log('B 交付', frame instanceof cc.SpriteFrame);
});
console.log('C 返回');
```

在本版正常成功路径上，先 A、C，再 B。不要在 C 处读取 B 才赋值的变量。即使封装为 Promise，也要在完成之后处理结果。

不需要等待所有图标才能显示面板骨架，可以先放占位图，让可见项优先。

## 二、两个入口在哪里汇合？

Creator 2.4.15 新代码从 `cc.resources.load` 进入。

维护老项目时先看 `cc.loader.loadRes`：拆分参数后，若 `cc.path.extname` 查到扩展名就剥掉，再调用 `cc.resources.load`。

例如 `load-lab/icon-a.png` 可能因这层处理命中，换入口仍传原串却会失败。连 `v1.2` 这样的键也要当心。

只在这条明确的委托路径上讨论共用机制，不外推到 2.4 以前的旧加载器或它的释放策略。

## 三、从一个请求追到依赖和回调

1. `Bundle.load` 设置 PATH、包名和类型，`loadAny` 创建 Task。沿普通管线看预处理，同步完成的是路径变换，不是读取整张图。

2. 单项 fetch 发现已有文件，或普通导入对象命中且不要求 reload，可跳过取件。

   其余经 `PackManager` 与 `Downloader` 查合包、文件缓存和同 ID 在途请求。

3. `parse` 区分原始文件、重复项与对象命中。普通冷请求解析后进入 `loadDepends`，依赖返回再回填、按条件调用资源 onLoad 并缓存。

   这个钩子不是 Item 组件的 `onLoad`。还有延后依赖未齐的分支，不能把所有命中都说成零工作。

4. `asyncify` 对 Asset 作临时保护，等普通 Web 的延后回调执行，先撤回临时引用再交付。它不承诺恰好经过一次 `update`。

因此一次求帧可能需要多份文件；反过来，相同文件可以有多位等待者。冷开时分别记录下载、解析和依赖完成；热开时再看对象是否严格相同。

既不能保证每次都新建 Asset，也不能保证重复调用一定只请求一次。合包、缓存配置、释放时机和实际请求键都会改变结果。

<a name="reading"></a>

### 源码精读：为什么只取了一份文件，第 7 个 Item 仍要防旧回调？

**1. 完成函数先被包装，再交给管线**<br>
[CCAssetManager.js:486–493](../../engine/2.4.15engine/cocos2d/core/asset-manager/CCAssetManager.js#L486-L493)

```js
loadAny (requests, options, onProgress, onComplete) {
    var { options, onProgress, onComplete } = parseParameters(options, onProgress, onComplete);

    options.preset = options.preset || 'default';
    requests = Array.isArray(requests) ? requests.concat() : requests;
    let task = new Task({input: requests, onProgress, onComplete: asyncify(onComplete), options});
    pipeline.async(task);
},
```

`onComplete` 经过 `asyncify` 才装入任务。调用端拿到控制权只说明任务已经提交，不等于这 30 个格子都已经收到了可显示的帧。

**2. 相同下载 ID 会合并哪一部分**<br>
[downloader.js:432–449](../../engine/2.4.15engine/cocos2d/core/asset-manager/downloader.js#L432-L449)

```js
let file, downloadCallbacks;
if (file = files.get(id)) {
    onComplete(null, file);
}
else if (downloadCallbacks = _downloading.get(id)) {
    downloadCallbacks.push(onComplete);
    for (let i = 0, l = _queue.length; i < l; i++) {
        var item = _queue[i];
        if (item.id === id) {
            var priority = options.priority || 0;
            if (item.priority < priority) {
                item.priority = priority;
                _queueDirty = true;
            }
            return;
        }
    }
}
```

有文件就直接交给这一层的完成函数；还在下载就把新的完成函数追加到等待列表。合并的是相同 ID 的取件工作，不是删掉其他格子的回调。这解释了实验的取件 1、交付 30。

**3. 缓存命中后仍有一次延后交付**<br>
[utilities.js:336–350](../../engine/2.4.15engine/cocos2d/core/asset-manager/utilities.js#L336-L350)

```js
asyncify (cb) {
    return function (p1, p2) {
        if (!cb) return;
        let refs = [];
        if (Array.isArray(p2)) {
            p2.forEach(x => x instanceof cc.Asset && refs.push(x.addRef()));
        } else {
            p2 instanceof cc.Asset && refs.push(p2.addRef());
        }
        callInNextTick(() => {
            refs.forEach(x => x.decRef(false));
            cb(p1, p2);
        });
    }
}
```

交付前先临时保护 Asset，延后执行时先 `decRef(false)`，再调原回调。这里没有 Item 编号或换装代次。第 7 项已从 A 换成 B 时，迟到的 A 即使加载成功，也必须在写 Sprite 前被业务代码拦下。

## 四、失败必须有出口，过期不能影响新页面

把一个槽位分成空闲、加载中、可用、失败、回收五种状态。新绑定先显示占位；只有本次请求有资格显示失败图或重试。路径或类型错误、构建未收录、远程依赖断开都可能使任务失败。

没有错误也要检查返回类型、接收者和当前绑定。不要在 `update` 里不停重发。

以列表中的 **Item#7** 为例：它先展示玩家 A，回收到池后改为玩家 B。B 先返回，A 最后到。节点依然有效，所以只查有效性会把 A 的头像贴在 B 的名字旁。

![换装第 7 项已从 A 转绑到 B，迟到的 A 应该被丢弃。](../../docs/cocos-creator-levelup/30.svg)

下列是组件方法片段，`revision` 从 0 开始，`icon` 为当前 Sprite；`showFallback`、`showFrame` 由项目实现，后者处理替换与持续持有。

`unuse` 和页面关闭也要递增 `revision` 并重置显示。

<details>
<summary>展开工程脚本 · JavaScript（10 行）</summary>

```js
const request = ++this.revision;
cc.resources.load(path, cc.SpriteFrame, (err, frame) => {
    if (request !== this.revision || !cc.isValid(this, true)
        || !cc.isValid(this.node, true) || !cc.isValid(this.icon, true)) return;
    if (err || !(frame instanceof cc.SpriteFrame) || !cc.isValid(frame, true)) {
        this.showFallback(err);
        return;
    }
    this.showFrame(frame);
});
```

</details>

同路径请求可以由列表服务合并，限制缓存大小；这与每个使用者各自检查请求身份并不冲突。不要让回收一个 Item 变成释放所有共享图标。

## 五、ResourceLoadLab：四组对照

在 2.4.15 编辑器中创建 `ResourceLoadLab.fire`，准备 `icon-a.png`、目标 Sprite、三个按钮和 `LoadFlowProbe` 脚本。

按钮分别调用正确加载、错误路径加载、作废当前请求。不要手改场景或元数据。

1. 打开 Web 调试构建，记录提交、同步返回和完成回调。测耗时时移除断点。
2. 第一次完成后再请求相同键和类型，比较两次对象、文件请求与回调耗时。再试两次连续提交，观察在途分支。
3. 把键改为 `load-lab/not-exists`。确认进入错误分支、显示占位或重试，而非永久停在加载中。
4. 提交后立即作废，等旧回调到达。记录代次，不允许写图。再让测试加载器按 B、A 顺序交付，复现复用错误。

<a name="lab"></a>

在本课目录运行[独立实验](src/main.ts)：

```powershell
deno run src/main.ts
```

**模型结果**　第 7 项会显示什么

| 条件 | 界面处理 |
| --- | --- |
| 路径不匹配 | 提供重试 |
| 页面取消 | 保留占位 |
| 转绑 B，B 先返回，A 后返回 | 保留 B |

<details>
<summary>展开完整运行日志</summary>

```text
冷开 提交 → 返回 → 回调 交付=30 取件=1 帧=1
热开 同对象=30 累计取件=1
Item#7 错键=重试 取消=占位 B先A后=B
旧入口点号键 load-lab/v1
```

</details>

刻意让 30 个 Item 共用一张图来检验上界反例。模型以一个键代表帧及其纹理的最小任务，手动推进交付队列，不仿真浏览器下载或引擎的全部任务分层。

最后的点号键用来检验兼容入口的参数处理。把第二轮的对象缓存去掉，热开必须再推进取件，原断言就不成立。

<a name="practice"></a>

## 练习

1. **概念：** 为什么一张帧会有额外工作？
2. **应用：** 分别请求 A、B、C，先回 C 是错误吗？
3. **排错：** 第二次仍慢或者没有回调，该先查什么？

<details>
<summary>展开参考答案</summary>

1. 它保存区域和引用，真正可采样的纹理可能还未取得或初始化。回调可用也不等于用户已经看见下一帧。
2. 不是。独立请求按各自缓存与依赖完成，需要固定展示顺序就按业务键放回原槽位。不要拿回调到达顺序当展示顺序。

3. 无日志先确认脚本和按钮接线、参数位置与错误出口；耗时高则比较 UUID、缓存、依赖、解析、赋值、首次绘制这几个点。

   若已赋值但仍空白，再核对节点激活、透明度、尺寸和遮挡。

</details>

<a name="sources"></a>

## 源码定位

<details>
<summary>按讲解顺序查阅 · 13 处源码</summary>

**二、两个入口在哪里汇合？**

- cc.loader.loadRes　[deprecated.js:233](../../engine/2.4.15engine/cocos2d/core/asset-manager/deprecated.js#L233)

**三、从一个请求追到依赖和回调**

- Bundle.load　[bundle.js:189](../../engine/2.4.15engine/cocos2d/core/asset-manager/bundle.js#L189)
- loadAny　[CCAssetManager.js:486](../../engine/2.4.15engine/cocos2d/core/asset-manager/CCAssetManager.js#L486)
- 普通管线　[CCAssetManager.js:78](../../engine/2.4.15engine/cocos2d/core/asset-manager/CCAssetManager.js#L78)
- 预处理　[preprocess.js:40](../../engine/2.4.15engine/cocos2d/core/asset-manager/preprocess.js#L40)
- 单项 fetch　[load.js:91](../../engine/2.4.15engine/cocos2d/core/asset-manager/load.js#L91)
- PackManager　[pack-manager.js:185](../../engine/2.4.15engine/cocos2d/core/asset-manager/pack-manager.js#L185)
- Downloader　[downloader.js:428](../../engine/2.4.15engine/cocos2d/core/asset-manager/downloader.js#L428)
- parse　[load.js:104](../../engine/2.4.15engine/cocos2d/core/asset-manager/load.js#L104)
- loadDepends　[load.js:159](../../engine/2.4.15engine/cocos2d/core/asset-manager/load.js#L159)
- 回填、按条件调用资源 onLoad 并缓存　[load.js:209](../../engine/2.4.15engine/cocos2d/core/asset-manager/load.js#L209)
- asyncify　[utilities.js:336](../../engine/2.4.15engine/cocos2d/core/asset-manager/utilities.js#L336)
- 普通 Web 的延后回调　[utils.js:76](../../engine/2.4.15engine/cocos2d/core/platform/utils.js#L76)

</details>

## 本课小结

资源交付与页面可用有不同的完成条件。**下一课**在加载前加入预取，判断进度条走满时还有哪些工作没做。

---

[上一课：29 导入与寻址](../s29_bundle_lookup/README.md)　·　[下一课：31 异步交付](../s31_preload_ticket/README.md)

[课程首页](../README.md)　·　[全部课次](../课程大纲.md)
