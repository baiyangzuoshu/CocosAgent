# 第 14 课｜loadScene 返回 true，为什么读到的还是大厅？

> Creator 3.8.7 · Web ｜ 场景请求、接管与首次可用画面

大厅点击“公会悬赏”后调用 `director.loadScene('Board')`，下一行马上从 `director.getScene()` 查找排行榜。冷启动时找不到，玩家再点一次又收到警告。有人建议延迟一帧再找。问题是：一帧之后，如果文件还在下载呢？

## 分清立即返回和稍后回调

从 [Director.loadScene](../../engine/3.8.7engine/cocos/game/director.ts#L525) 开始，先把所有 `return` 圈出来。已有 `_loadingScene` 时直接拒绝；在已登记的 Bundle 中找不到提供目标场景信息的对象，也返回 false。这两个分支不会替本次请求再安排一个成功回调。只在回调里关闭加载遮罩，会漏掉同步拒绝。

找到 Bundle 后发出 `BEFORE_SCENE_LOADING`，设置加载标志，调用 `bundle.loadScene`，返回 true 表示此请求被受理。[完成回调](../../engine/3.8.7engine/cocos/game/director.ts#L536)先清掉加载标志。失败把错误交给回调；成功才进入 `runSceneImmediate`。下面假定按钮已经完成了防重复处理，单独展示两类结果：

```ts
const accepted = director.loadScene('Board', (err, scene) => {
    if (err) {
        console.warn('受理后失败', err);
        return;
    }
    console.log('场景已接管', scene?.name);
});
if (!accepted) console.warn('本次请求未受理');
```

如果已有请求在途，第二次失败不应顺手撤掉第一次请求的遮罩。把界面状态与请求身份对应起来。成功回调也别继续操作已经随大厅销毁的按钮。

## 接管过程中，哪一刻能读到新树？

读 [runSceneImmediate](../../engine/3.8.7engine/cocos/game/director.ts#L394) 时同时记两列：函数手里的 `scene` 参数，和 `director.getScene()` 会返回的 `_scene`。

1. 取出实际 Scene，执行 [Scene._load](../../engine/3.8.7engine/cocos/scene-graph/scene.ts#L175)。首次处理会展开嵌套 Prefab、应用覆盖、做批量初始化；还会遍历设置节点场景归属。这时有新对象不代表它已成为当前场景。
2. [处理常驻根](../../engine/3.8.7engine/cocos/game/director.ts#L416)，必要时替换相同身份的节点。请求销毁旧场景，非 EDITOR 分支还会调用资源自动释放逻辑。
3. [当前场景置空并清理](../../engine/3.8.7engine/cocos/game/director.ts#L461)，随后运行相应回调并发 `BEFORE_SCENE_LAUNCH`。此时事件参数能拿到新场景，查询当前场景却可能得到空。
4. 写 `_scene`，执行 [Scene._activate](../../engine/3.8.7engine/cocos/scene-graph/scene.ts#L194)，重置累计时间，启动 Director 动画。成功回调先于 [AFTER_SCENE_LAUNCH](../../engine/3.8.7engine/cocos/game/director.ts#L493)。这不是“玩家已经看见一帧”的通知。

手里已有场景对象时还会遇到 [runScene](../../engine/3.8.7engine/cocos/game/director.ts#L506)，它用一次 `END_FRAME` 监听延后执行接管。不能因为名字相似，就把这层延迟加到 `loadScene` 成功回调的直接调用链里。

## 实验：手动决定请求何时完成

在本课目录运行[独立实验](src/main.ts)：

```powershell
deno run src/main.ts
```

```text
受理/连点: true false Lobby
失败: error:Lobby
重试: true
成功: prepare:Lobby before:null activate:Board callback:Board after:Board
未知场景: false
```

把异步完成抽成手动调用，才可以稳定地把第二次点击塞进等待窗口。模型不模拟资源释放或场景内容，冒号右边始终是当前场景。Web 复验时用两个已加入构建场景列表的场景，在常驻调试节点记录[三个场景事件](../../engine/3.8.7engine/cocos/game/director.ts#L198)、回调、Board 首次 `start` 与第一次绘制事件。分别记录参数和查询结果，慢网下再试连点。找不到场景先查构建列表和 Bundle 是否已加载。

**练习：** 进入 Board 后金额来自另一条异步请求，应该在哪个事件关闭“数据准备中”？

**答案：** 没有一个场景事件天然保证金额可用。等当前页面的数据请求成功并绑定，或明确进入错误状态。把场景可用、数据可用、首帧可见分开记录，延迟一帧不能替代这些条件。

---

[课程首页](../README.md) · [全部课次](../课程大纲.md) · [上一课：13 系统优先级](../s13_system_order/README.md) · [下一课：15 定时器](../s15_timer_first_tick/README.md)
