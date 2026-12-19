# 第 35 课｜引用计数归零、移出缓存和销毁，是同一时刻吗？

> Creator 3.8.7 · Web ｜ decRef、释放检查、强制释放与延迟销毁

榜单退出时，把自己持有的金币帧 `decRef()` 一次。日志显示引用已经归零，可下一行仍能在缓存中找到它。有人认为释放失败，加了一句 `assetManager.releaseAsset(frame)`。这次缓存立刻查不到了，但独立打开的奖励弹窗也跟着出问题。

先预测三种结果：归零后马上有新卡片接手，会不会保留？缓存刚移除时，普通 `isValid` 能不能还是 `true`？有正引用能不能挡住强制释放？本课只讨论普通、可释放、无环的导入资源，运行环境为非编辑器、非测试的 Web 构建。

## 第一只钟：谁还登记着持有？

把 [Asset.addRef / decRef](../../engine/3.8.7engine/cocos/asset/assets/asset.ts#L316) 连着读。增加是自增；减少时，当前大于零才减一。更容易漏看的是，后面的 `if (autoRelease)` 和前面的计数判断是**并列**的。默认调用会请求释放检查，不要求这次恰好从一减到零。`decRef(false)` 只是不因本次调用发起检查，不是永久保护，更不会撤销之前的排队。

计数没有减成负数，不能证明配对正确。假设榜单与弹窗各持一份，榜单误归还两次，数值从二变零，看起来很整齐，实际第二次消耗的是弹窗的保护。排错时给每份业务持有标注来源，而不是写循环把计数减到零。

## 第二只钟：何时决定移出缓存？

在 [ReleaseManager.tryRelease](../../engine/3.8.7engine/cocos/asset/asset-manager/release-manager.ts#L208)，非强制路径按 UUID 记入待处理表，用 [callInNextTick](../../engine/3.8.7engine/cocos/core/utils/misc.ts#L171) 安排 `_freeAssets`。在这两步之间，若新卡片合法取得同一对象并加了一份引用，检查时看到的是新的计数，排队时的零不是不可逆判决。

真正执行 [_free](../../engine/3.8.7engine/cocos/asset/asset-manager/release-manager.ts#L231) 时还会排除严格无效的对象和忽略名单。非强制路径遇到正引用会检查 [循环依赖](../../engine/3.8.7engine/cocos/asset/asset-manager/release-manager.ts#L97)，不能把它简写成“正数永远不释放”。通过检查后，先从 `assets` 中移除，再逐个递减缓存里对应的直接依赖，并在非编辑器环境递归尝试释放，最后对目标调用 `destroy()`、移除依赖记录。

[releaseAsset](../../engine/3.8.7engine/cocos/asset/asset-manager/asset-manager.ts#L754) 和 [Bundle.release](../../engine/3.8.7engine/cocos/asset/asset-manager/bundle.ts#L591) 走的是 `force=true`。这会直接进入 `_free` 并跳过目标的普通计数保护；递归检查依赖时传的仍是 `false`。不要把它当成“只归还我这一份”，也不要倒过来说它必定连所有共享依赖一起强制销毁。

## 第三只钟：对象何时真正失效？

[CCObject.destroy](../../engine/3.8.7engine/cocos/core/data/object.ts#L300) 标记 `ToDestroy` 并入队。[isValid](../../engine/3.8.7engine/cocos/core/data/object.ts#L651) 默认只看已销毁标志，严格模式还看待销毁标志。正常帧可在 [Director 的延迟销毁点](../../engine/3.8.7engine/cocos/game/director.ts#L790) 看到队列处理。此间不要继续使用或尝试救回已经待销毁的帧。子类也可能提前清理自己的数据；这条时序不代表 GPU、驱动与 JavaScript 垃圾回收同时归还内存。

把这三只钟放到一次真实排查里：你在同一段同步代码中先归还旧卡片的帧，再给新卡片使用。只要原对象仍严格有效、持有交接发生在释放检查前，检查有机会看到新引用。若在两句之间插入异步等待，期间可能已经检查并移出缓存。即使闭包里的变量没变，拿到的也可能是一个待销毁对象。可靠的交接方式是让旧持有覆盖到新持有建立，或在需要时重新加载有效资源，而不是猜一个足够短的延时。这里依赖的是所有权连续，不是运气好赶在某一帧之前。

## 实验：在两次检查之间接手

在本课目录运行[独立实验](src/main.ts)。每行四列依次是 `引用数/在缓存中/普通有效/严格有效`。

```powershell
deno run src/main.ts
```

```text
排队 0/true/true/true
接手后检查 1/true/true/true
移出缓存 0/false/true/false
销毁队列执行 0/false/false/false
强制释放 1/false/true/false
```

把首次 `icon.decRef()` 改为 `icon.decRef(false)`，接手后的第一轮检查不再有待办，但表面结果相同。再单独把末段调用 `shared.release(true)` 改为 `shared.release(false)`，旧断言会失败：这个例子没有排队，也不会强行移除目标。模型手动推进两种队列，只模拟单个对象，不实现循环判定、忽略名单和资源子类清理。模型禁止给已待销毁对象加引用，是业务保护，不是引擎 `addRef` 自带的检查。

## 复验与练习

在 3.8.7 Web 调试构建，用独立测试帧记录 `decRef`、`_free`、`_deferredDestroy` 三处的计数、表项及两种有效性。若归零后迟迟不退，先查有没有发起检查、是否被重新持有或被排除；若仍有引用却被移出，检查强制路径的调用栈。这里未运行编辑器，不能用模型推算真实回收毫秒数。

**面试追问：** 已经 `node.destroy()`，还需要归还手动持有的帧吗？需要。节点销毁负责节点生命周期，不能替业务判断哪份共享帧引用是谁申请的。若在回收时已经归还，销毁清理必须能重复调用而不再扣一次。**先终止使用，再只归还自己的份额，把释放判断交给合适的路径。**

---

[课程首页](../README.md) · [全部课次](../课程大纲.md) · [上一课：34 发布版本](../s34_bundle_version/README.md) · [下一课：36 安全退出](../s36_board_teardown/README.md)
