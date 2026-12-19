# 第 12 课｜调用 director.pause 后，为什么榜单还能重绘？

> Creator 3.8.7 · Web ｜ 一次 tick 的边界、事件与清理点

打开悬赏详情时想冻结战斗。调用 `director.pause()` 后，怪物和倒计时都停了，但帧号增加，改动金额文本也能看到变化。另一个同事在暂停时销毁卡片，迟迟收不到 `onDestroy`。这三个现象能同时成立吗？

## 找大括号，不要只看事件名字

第 11 课已经进入 [Game 的常规回调](../../engine/3.8.7engine/cocos/game/game.ts#L1086)。这次只看已经收到一次 `dt` 的 [Director.tick](../../engine/3.8.7engine/cocos/game/director.ts#L767)，不把兼容入口 `mainLoop` 当作主体。用缩进标出条件，下面是阅读笔记，不是完整实现：

```text
若未被 invalid 挡住：
  BEGIN_FRAME，按环境调用输入分发入口
  若没有 paused：
    BEFORE_UPDATE，组件 start 阶段，组件 update
    各系统 update，组件 lateUpdate，AFTER_UPDATE
    延迟销毁，各系统 postUpdate
  BEFORE_DRAW，更新登记的 UI 渲染器，Root.frameMove，AFTER_DRAW
  推进节点变化版本、清理节点数组、更新可伸缩容器
  END_FRAME，然后累计帧数加一
```

[暂停](../../engine/3.8.7engine/cocos/game/director.ts#L333)改的是内层条件。已经在本次更新块内部才调用暂停，不会让 JavaScript 倒回去重新判断。本课对照都在进入 tick 前设置状态。对比 [stopAnimation](../../engine/3.8.7engine/cocos/game/director.ts#L743) 设置的 `_invalid`：它挡在最外层，本入口连 `BEGIN_FRAME` 也走不到。两者都不等于让浏览器停止发出原生事件。

## 三个容易读过头的地方

**看到输入入口，并不表示所有点击都在这里处理。** 查 [dispatchImmediately 的定义](../../engine/3.8.7engine/cocos/input/input.ts#L113) 和 [帧分发的早退](../../engine/3.8.7engine/cocos/input/input.ts#L506)。普通 Web 是立即派发路径，[鼠标和触摸分发](../../engine/3.8.7engine/cocos/input/input.ts#L489) 可直接进入事件系统。不能只凭 tick 中这一行断言所有 Web 点击必在 `BEFORE_UPDATE` 前一瞬发生。

**AFTER_UPDATE 还不是所有系统工作结束。** [事件之后](../../engine/3.8.7engine/cocos/game/director.ts#L788) 还有待销毁队列与 `postUpdate`。暂停跳过整块时，本轮这里不会清队列。注意这是一个清理点，不排除场景接管等其他清理路径。

**BEFORE_DRAW 也不是第一条 GPU 指令。** [UIRendererManager](../../engine/3.8.7engine/cocos/2d/framework/ui-renderer-manager.ts#L58) 用版本防止同一个有效渲染器重复登记，到绘制前遍历、更新并清空队列。之后才交给 [Root.frameMove](../../engine/3.8.7engine/cocos/root.ts#L468)。能走到这里并不保证有相机、批次或可见像素。

## 实验：暂停时连续写两次金额

在本课目录运行[独立实验](src/main.ts)：

```powershell
deno run src/main.ts
```

```text
暂停: 帧0 金额90 更新0 清理0 刷新1
停止: 无帧
恢复: 帧1 金额90 更新1 清理1 刷新1
```

模型在第一帧前登记两次同一文本的变更，同时积压一项独立清理请求。暂停时能消费刷新，不能消化这里的清理；停止时连统计帧都不存在；恢复时处理积压项。刷新数是累计值。模型用集合表示重复登记，省去输入、GPU 与真实对象生命周期。

## Web 复验：怎样保证探针属于同一帧？

在场景稳定后装一次性探针。外层监听等到下一次帧开始，再登记后面的事件，避免在某个 `update` 中途拼出跨帧的日志。

```ts
import { director, Director } from 'cc';

director.once(Director.EVENT_BEGIN_FRAME, () => {
    console.log('begin', director.getTotalFrames());
    for (const event of [Director.EVENT_AFTER_UPDATE, Director.EVENT_BEFORE_DRAW,
                         Director.EVENT_END_FRAME]) {
        director.once(event, () => console.log(event, director.getTotalFrames()));
    }
});
```

先正常跑一遍，再从外部调试控件暂停、恢复。暂停时没有触发的 `once` 仍可能等到恢复才执行，按帧号归组，不要把那一行误算进暂停帧。用 [END_FRAME 的发出位置](../../engine/3.8.7engine/cocos/game/director.ts#L806) 检查为何回调里计数尚未加一。

**练习：** 如果恢复按钮依赖一个组件在 `update` 里轮询标志，暂停后谁来恢复？

**答案：** 该轮询已经被暂停条件挡住。应保持一个实测可达的外部事件入口，或只暂停战斗子系统，别停掉负责恢复的逻辑。下一课把系统队列拆开，看看哪些工作属于整个游戏，哪些属于当前场景。

---

[课程首页](../README.md) · [全部课次](../课程大纲.md) · [上一课：11 启动节拍](../s11_pacer_startup/README.md) · [下一课：13 系统优先级](../s13_system_order/README.md)
