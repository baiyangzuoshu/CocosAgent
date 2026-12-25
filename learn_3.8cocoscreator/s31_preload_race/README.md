# 第 31 课｜异步加载、预加载、进度和回调竞态

Creator 3.8.7 · Web · Stage03<br>
[LevelUp L031 原课](https://notes.yoyoufun.cn/002-cocos/进阶课程/03_Runtime_Assets/L031-异步加载预加载进度和回调竞态.html) · [2.4.15 同课](../../learn_2.4cocoscreator/s31_preload_ticket/README.md)

> **关键点**　进度达到 100% 时，仍要看预取的完成回调和错误。模板可用、页面装配和实际显示仍有各自的完成时刻。

**本课目标：** 清楚说明预加载提前的是哪段工作；能从进度回调读出计数而非剩余时间，在切换赛季、取消页面和部分请求失败时保护当前界面。

[源码精读](#reading) · [实验结果](#lab) · [练习](#practice) · [源码定位](#sources)

## 进度已经到 100%，为什么活动页还空了两秒？

玩家在大厅等活动页预加载。进度条满格，遮挡层立刻移除，却只看见底色。接着才有背景、按钮和标题。假如最后一份文件确实已到，这两秒花在了哪里？

先用四个时间点代替一句“加载完成”：预取结束、正式取得 Asset、Prefab 实例化并绑定、首次画出完整内容。

前三处可以在对应回调和挂载代码记录，第四处要另看实际渲染与画面。`scheduleOnce(..., 0)` 的日志只能说明调度器执行了回调。

## 一、预取和正式加载走的是两条管线

3.8.7 的 `Bundle.preload` 回调类型是 `RequestItem[]`。

`preloadAny` 走 `fetchPipeline`；对照管线定义，正式 `load` 共享寻址预处理，但后续负责依赖装配与对象初始化。不能拿预取回来的项直接实例化。

预取命中对象时临时保护对象、记录进度并结束该项，不再执行下面冷路径的依赖发现。冷请求要取文件，为了识别依赖，`DependUtil.parse` 也可能借助反序列化。

不要从旧项目封装名推测新版返回资源数组，也不要把预取解释成内部绝不解析。

预取适合路线明确、很快就会用到的资源。拿大厅空闲时间准备下一关，可能缩短点击后的等待；把所有低概率活动都提前请求，反而占用当前页面的带宽、并发和文件缓存。

对照两次相同条件的冷启动，除了点击到首帧，还要记录大厅何时可交互、预取是否在点击前结束、正式加载是否命中了相同的包、路径和类型。

## 二、怎样读 `finished / total`？

跟到 fetch 的初值、发现依赖后更新总数和子任务共享进度。分母是此时已知的工作项数，并非开始前已经确定的最终值。

把一个 8 KiB 模板和 16、64、2048 KiB 三张图片排在一起。处理完前三项时计数是 `3/4`，按示例文件量却只有 `88/2136`。

再加上解码与依赖装配，前一个数字既不是字节比例，也不能预测还要几秒。若先知道两个入口，处理第二个入口时才发现四项新依赖，进度还可能从 `1/2` 退回 `2/6`。

界面可以按“准备文件、构造、进入”分阶段，按测量结果加权，显示时限制倒退。诊断日志必须保留原始计数。

不能用定时器把卡住的任务推到 100%，更不能绕过完成回调的错误判断。

<a name="reading"></a>

### 源码精读：进度能到 4/4，为什么还没有可以挂载的模板？

**1. 先找任务被送到哪条管线**<br>
[asset-manager.ts:614–619](../../engine/3.8.7engine/cocos/asset/asset-manager/asset-manager.ts#L614-L619)

```ts
    const { options: opts, onProgress: onProg, onComplete: onComp } = parseParameters(options, onProgress, onComplete);
    opts.preset = opts.preset || 'preload';
    requests = Array.isArray(requests) ? requests.slice() : requests;
    const task = Task.create({ input: requests, onProgress: onProg, onComplete: asyncify(onComp), options: opts });
    fetchPipeline.async(task);
}
```

预取预设配合的是 `fetchPipeline`。这一步负责准备请求项，不会替 SeasonPanel 执行实例化和挂接。预取完成后仍要确认没有错误，再通过正式加载取得 Prefab。

**2. 单独跟一次缓存命中**<br>
[fetch.ts:48–57](../../engine/3.8.7engine/cocos/asset/asset-manager/fetch.ts#L48-L57)

```ts
if (!item.isNative && assets.has(item.uuid)) {
    const asset = assets.get(item.uuid);
    item.content = asset!.addRef();
    task.output.push(item);
    if (progress.canInvoke) {
        task.dispatch('progress', ++progress.finish, progress.total, item);
    }
    cb();
    return;
}
```

对象命中后写入 `item.content`、加入输出、报告进度，紧接着 `return`。这次没有走到后面的 `getDepends`，所以实验的缓存对照新增 0 项，不代表模板本来就没有依赖。

**3. 看清分母何时变大，分子何时加一**<br>
[fetch.ts:74–83](../../engine/3.8.7engine/cocos/asset/asset-manager/fetch.ts#L74-L83)

```ts
item.file = data;
task.output.push(item);
if (!item.isNative) {
    exclude[item.uuid] = true;
    getDepends(item.uuid, data, exclude, depends, item.config!);
    progress.total = total + depends.length;
}
if (progress.canInvoke) {
    task.dispatch('progress', ++progress.finish, progress.total, item);
}
```

收集依赖后才调整 `progress.total`，报告时增加的是已完成项数，不是字节数。8、16、64 KiB 三项完成就是 3/4，剩下那一项却有 2048 KiB。即便到 4/4，这个计数也没包含后续页面装配和首帧。

## 三、结果属于哪次请求？

用户刚请求赛季 12 的背景就切到赛季 13。13 命中缓存，12 后到。两个回调都能看到有效节点，错误出在提交资格：12 已经没有权利覆盖 13。

![请求赛季 12 后切换到 13，13 先交付，12 迟到后不能覆盖新页面。](../../docs/cocos-creator-levelup/31.svg)

每次切换生成新代次，关闭也推进代次。校验要覆盖进度、预取回调、正式加载回调和后续异步处理；过期的失败也不能把当前界面切成重试。

把以下逻辑放进 `PreloadProbe` 组件，`generation` 初始为 0，`label` 和 `container` 在编辑器绑定。

假定 `retry` 显示重试入口，关闭会使本轮代次失效。示例限定该轮只打开一次，关闭时还应清理旧实例与业务持有。

从 `cc` 模块导入 `resources`、`Prefab`、`isValid`、`instantiate`。

<details>
<summary>展开工程脚本 · TypeScript（15 行）</summary>

```ts
const id = ++this.generation;
const current = () => id === this.generation && isValid(this, true)
    && isValid(this.node, true);
const key = 'preload-lab/panel';
resources.preload(key, Prefab, (finished, total) => {
    if (current() && isValid(this.label, true)) this.label.string = `${finished}/${total}`;
}, (error) => {
    if (!current()) return;
    if (error) { this.retry(error); return; }
    resources.load(key, Prefab, (err, prefab) => {
        if (!current() || !isValid(this.container, true)) return;
        if (err || !isValid(prefab, true)) { this.retry(err); return; }
        this.container.addChild(instantiate(prefab));
    });
});
```

</details>

作废回调并不要求强行停止底层共享下载。合并相同请求时，每个调用者仍保留自己的代次。

若一个页面独立等待 A、B、C 三项，先明确哪些是必需项：缺关键背景则进入失败或重试，缺可选装饰就保留占位。三次回调都到达不代表三次都成功。

## 四、预加载实验与 Web 复验

用 3.8.7 编辑器在 `assets/resources/preload-lab/` 下准备三张不同尺寸的图片，以及引用它们的 `panel.prefab`。

创建场景、进度 Label 和容器，挂载上述脚本。按相同方式分别跑预加载与直接加载，再在预取中途和正式加载开始后各取消一次。

记录时间、`finished/total`、代次、挂载次数；不要手改生成文件。让测试数据源按 13、12 的顺序返回，验证标题与背景都只属于 13。

<a name="lab"></a>

在本课目录运行[独立实验](src/main.ts)：

```powershell
deno run src/main.ts
```

**模型结果**　进度到 100% 后还要多久

| 里程碑 | 距预取完成 |
| --- | --- |
| 预取完成 | 0 ms |
| 拿到模板 | 650 ms |
| 实例挂载 | 1,250 ms |
| 画面完整 | 2,000 ms |

另一组缓存命中实验中，没有发现新的依赖。

<details>
<summary>展开完整运行日志</summary>

```text
预加载 1/4 2/4 3/4 4/4 前三项=88/2136 KiB
缓存对照 preload-lab/panel 新发现依赖=0
相对毫秒 预取完成+0 取得模板+650 实例挂载+1250 完整画面+2000
13先12后 无保护=赛季12 有保护=赛季13 关页后=已取消
三项独立任务 正常 占位 重试
```

</details>

**日志读法：** 第一行假定根模板取回时发现三张未重复的图；第二行是另一组已有可用对象的命中，直接完成该项。第三行是构造的时间点，只为拆解两秒的可能去向，不是实测数据。

末行另取三个独立请求，依次让全部成功、仅小图失败、关键大图失败。模型没有模拟并发下载、编辑器或 GPU。

<a name="practice"></a>

## 练习

1. **概念：** 加载页等到预取成功才允许发起 `load`，有这个必要吗？
2. **应用：** 只用 `loading` 或赛季编号过滤旧请求行吗？
3. **排错：** 预取后仍慢，或者关闭后仍生成节点，先查哪里？

<details>
<summary>展开参考答案</summary>

1. 预取是优化，不是正式加载的前置许可。正式加载可以独立发起，真正的可用点要检查正式结果。

2. 新一轮也可能是 `loading`；若按 12、13、12 连续切换，旧 12 的编号又相同。用单调代次或唯一令牌区分。

3. 前者查文件是否在点击前可用，再分开计时解析、实例化、布局和渲染。后者逐个查异步出口是否在操作前验票，别只检查最外层回调。

</details>

<a name="sources"></a>

## 源码定位

<details>
<summary>按讲解顺序查阅 · 9 处源码</summary>

**一、预取和正式加载走的是两条管线**

- Bundle.preload　[bundle.ts:306](../../engine/3.8.7engine/cocos/asset/asset-manager/bundle.ts#L306)
- preloadAny　[asset-manager.ts:608](../../engine/3.8.7engine/cocos/asset/asset-manager/asset-manager.ts#L608)
- 管线定义　[asset-manager.ts:131](../../engine/3.8.7engine/cocos/asset/asset-manager/asset-manager.ts#L131)
- 依赖装配与对象初始化　[load.ts:176](../../engine/3.8.7engine/cocos/asset/asset-manager/load.ts#L176)
- 预取命中对象时　[fetch.ts:48](../../engine/3.8.7engine/cocos/asset/asset-manager/fetch.ts#L48)
- DependUtil.parse　[depend-util.ts:175](../../engine/3.8.7engine/cocos/asset/asset-manager/depend-util.ts#L175)

**二、怎样读 `finished / total`？**

- fetch 的初值　[fetch.ts:35](../../engine/3.8.7engine/cocos/asset/asset-manager/fetch.ts#L35)
- 发现依赖后更新总数　[fetch.ts:78](../../engine/3.8.7engine/cocos/asset/asset-manager/fetch.ts#L78)
- 子任务共享进度　[fetch.ts:93](../../engine/3.8.7engine/cocos/asset/asset-manager/fetch.ts#L93)

</details>

## 本课小结

进度属于任务，画面属于当前页面，两个完成条件不能互相替代。**下一课**讨论两个页面同时使用同一份图集时，资源究竟由谁持有。

---

[上一课：30 资源加载](../s30_load_pipeline/README.md)　·　[下一课：32 依赖与持有](../s32_asset_ownership/README.md)

[课程首页](../README.md)　·　[全部课次](../课程大纲.md)
