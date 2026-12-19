# 第 30 课｜第二次打开悬赏榜没发请求，为什么回调还没来？

> Creator 3.8.7 · Web ｜ resources.load、请求管线与缓存

你把 `BountyCard` 预制体移到 `assets/resources/cards/` 下，第一次开榜正常。第二次打开时，网络面板没有新请求，于是有人想把异步接口包装成同步取值。把下面三条日志排个序：

```ts
import { resources, Prefab } from 'cc';

console.log('A 开始');
resources.load('cards/BountyCard', Prefab, (err, asset) => {
    if (err) { console.error(err); return; }
    console.log('B 拿到资源', asset.name);
});
console.log('C 返回调用方');
```

在本课讨论的成功路径上，即便对象缓存命中，仍先看到 A、C，再看到 B。目标不是背这个顺序，而是找到两处彼此独立的判断：**是否还要做加载工作，何时才把结果交给调用者。**

## 一条请求，为什么要过三道门？

第一道门选身份。[Bundle.load](../../engine/3.8.7engine/cocos/asset/asset-manager/bundle.ts#L242) 把调用参数整理为路径请求，带上 `type`、包名和是否输出数组，交给 [loadAny](../../engine/3.8.7engine/cocos/asset/asset-manager/asset-manager.ts#L558)。普通管线只有 `preprocess` 和 `load` 两个大步骤。前者把寻址相关参数分给子任务，在 [transformPipeline.sync](../../engine/3.8.7engine/cocos/asset/asset-manager/preprocess.ts#L68) 得到请求项。这里的同步是指变换请求，例如从路径得到 UUID 与 URL，不是同步下载整个预制体。

第二道门决定要不要取文件。看 [loadOneAssetPipeline 的 fetch](../../engine/3.8.7engine/cocos/asset/asset-manager/load.ts#L104)：请求项已经有可用的 `file` 就跳过；否则，非原生文件请求、没要求 `reloadAsset`、并且 `assets` 里已有对应 UUID 的对象，三者同时满足也跳过。剩下的才进 [packManager.load](../../engine/3.8.7engine/cocos/asset/asset-manager/pack-manager.ts#L241)。有合并包时可能取整包再拆，没合并时交给下载器。下载器还会先看 [文件缓存和同 ID 的在途回调](../../engine/3.8.7engine/cocos/asset/asset-manager/downloader.ts#L401)。所以没有新增 HTTP 请求，原因不止一个。

第三道门才区分“有文件”和“有对象”。在 [parse](../../engine/3.8.7engine/cocos/asset/asset-manager/load.ts#L120) 中，原生文件按扩展名处理；普通导入资源还要检查本次加载上下文的重复 UUID、对象缓存。这里的 `__exclude__` 不是所有业务请求共用的一把全局锁。普通冷请求需要解析导入数据，进入 [loadDepends](../../engine/3.8.7engine/cocos/asset/asset-manager/load.ts#L176) 递归加载依赖、回填属性、按条件调用资源的 `onLoaded`，然后才考虑缓存。这不是组件的 `onLoad`，也不会帮你实例化卡片。

## 缓存里究竟放了什么？

打开 [shared.ts](../../engine/3.8.7engine/cocos/asset/asset-manager/shared.ts#L32)，能看到 `files`、`parsed`、`assets` 和 `bundles` 分开存放。普通 Web 构建的对象表使用 `Cache`，不要把 `EDITOR` 分支的弱缓存直接套到它上面。成功路径会移除相应的文件和解析中间结果；[cache](../../engine/3.8.7engine/cocos/asset/asset-manager/utilities.ts#L121) 还排除了场景、默认资源和关闭对象缓存的情况。浏览器自己的 HTTP 缓存另算。

回头看 `loadAny` 创建任务时包住完成回调的 [asyncify](../../engine/3.8.7engine/cocos/asset/asset-manager/utilities.ts#L315)：结果若是 Asset，会先临时持有，再通过 `callInNextTick` 安排交付，撤回临时引用后才调业务函数。命中对象只省去了工作，不会取消这个包装。它也不承诺恰好跨一帧，更不能在 `load` 的下一行读取回调才赋值的局部变量。

## 再问一步：哪个先完成，哪个就排前面吗？

一次传入 `[卡片, 弹窗]` 两条路径，假设弹窗早已缓存，卡片还需要下载。若按回调到达顺序直接往数组里塞，两个位置就会对调，后面依靠下标绑定的界面也会错位。去看 [gatherAsset](../../engine/3.8.7engine/cocos/asset/asset-manager/utilities.ts#L186)：普通加载最终按源请求项收集 `content`，而不是按每个子任务完成的先后排列。这里说的是**同一个数组请求**的结果，不表示独立发出的两次 `load` 会排队回调。要诊断顺序，先确认观察的是子任务进度、数组位置，还是两次独立调用。

## 实验：让网络和解析分别计数

在本课目录运行[独立实验](src/main.ts)。先猜第三次：弹窗已有文件，但没有对象，两个计数器哪个增加？

```powershell
deno run src/main.ts
```

```text
冷启动 卡片 #1 下载=1 解析=1
对象 卡片 #1 下载=1 解析=1
文件 弹窗 #2 下载=1 解析=2
冷启动 弹窗 #3 下载=2 解析=3
```

手动队列把“函数返回”和“结果交付”分开；序号代表新构造的对象。两次弹窗都不写对象表，文件又在第一次消费后移除，故第二次弹窗走冷路径。把第一次 `run("弹窗", false)` 的 `false` 改成 `true`，末行变成对象命中，原断言应失败。第二次的 `false` 在模型里只控制**新对象是否写入**，不禁止读取已有项。

模型省略真实调度、依赖图和浏览器缓存；下载计数是模拟取文件次数，不能用来预测线上流量。

## 断点、误判与练习

在 3.8.7 Web 调试构建，对同一预制体等第一次回调后再请求。依次在 `fetch`、`parse`、`asyncify` 的回调处记录 UUID、文件是否存在、对象是否命中及日志顺序。若第二次还解析，先确认是不是同一 UUID、缓存开关是否一致、期间有没有释放。若拿到预制体仍没画面，转查实例化与挂载，别反复重试下载。这里是断点方案，未做实际构建测量。

**面试追问：** 禁用浏览器缓存就能复现首次打开吗？不能。只要进程内对象表仍在，就可能根本不走浏览器。

**练习：** 连续加载两次返回同一对象，能说明两次都会得到一个独立的场景节点吗？不能。表里命中的是同一个资源对象；要两张卡片，需要分别实例化并安排父节点。**取文件、构造资源、交付回调和创建节点，各有自己的完成条件。**

---

[课程首页](../README.md) · [全部课次](../课程大纲.md) · [上一课：29 资源路径](../s29_asset_identity/README.md) · [下一课：31 预加载](../s31_preload_race/README.md)
