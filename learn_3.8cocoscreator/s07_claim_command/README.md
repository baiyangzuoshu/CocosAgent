# 第 07 课｜领取只按了一次，为什么业务入口进了两次？

> Creator 3.8.7 · Web ｜ Button、组件事件和节点事件

测试日志里同一个悬赏编号在几毫秒内提交两次。开发者给领取函数首行加了 `button.interactable = false`，结果还是两次。先别延长防抖时间。把“点一次”拆成三种计数：收到了几次抬起、Button 认可了几次点击、业务函数被调用几次？

## 从抬起断点往两边追

[Button 注册的事件](../../engine/3.8.7engine/cocos/ui/button.ts#L705) 包含开始、移动、结束和取消。先控制条件：一个活动节点、一个启用且可交互的按钮、在按钮内按下和抬起、没有滚动和遮挡。按下路径见 [_onTouchBegan](../../engine/3.8.7engine/cocos/ui/button.ts#L838)，它使这次手势有机会被识别为点击。抬起并不是无条件发命令。

在 [_onTouchEnded](../../engine/3.8.7engine/cocos/ui/button.ts#L888) 停住，沿源码读一遍：不可交互或未在层级中启用就返回；随后判断 `_pressed`。**进入同一段 if 之后，连续出现了两个调用。**

```ts
ComponentEventHandler.emitEvents(this.clickEvents, event);
this.node.emit(ButtonEventType.CLICK, this);
```

第一个遍历 Inspector 配置的 Click Events，从目标组件解析处理方法，可带自定义参数。继续读 [emitEvents](../../engine/3.8.7engine/cocos/scene-graph/component-event-handler.ts#L81) 和 [实例调用](../../engine/3.8.7engine/cocos/scene-graph/component-event-handler.ts#L156)。第二个在当前节点发出 `click`，参数是 Button 本身。项目脚本通过 [Button.EventType](../../engine/3.8.7engine/cocos/ui/button.ts#L534) 注册的节点监听可以走到这里。两条路径不要求业务函数签名相同，也不会替你按悬赏 ID 去重。

## 两个“关按钮”为什么得出相反结论？

[`interactable` 的 setter](../../engine/3.8.7engine/cocos/ui/button.ts#L228) 在关掉时会触发 [重置按压状态](../../engine/3.8.7engine/cocos/ui/button.ts#L682)。如果在按下和抬起**之间**关掉再恢复，原来的按压资格已经失去。若在 Inspector 回调**内部**才关掉，程序早已进入 `_pressed` 对应的代码块。只要监听仍在且回调正常返回，两行之间没有重新检查交互条件，节点监听照样能收到通知。

所以先选一个业务入口。下面是只用节点事件的写法片段，放在 Claim 上的组件中，同时移除 Inspector 里提交奖励的那一项：

```ts
onEnable() {
    this.node.on(Button.EventType.CLICK, this.claim, this);
}
onDisable() {
    this.node.off(Button.EventType.CLICK, this.claim, this);
}
```

若还需要点击音效，另一个入口可以只播声音。业务提交处还应按任务身份检查在途和已领取状态，服务端按业务键保证重复请求不重复结算。界面交互开关代替不了这些约束。

## 实验：一个手势，四组结果

在本课目录运行[独立实验](src/main.ts)：

```powershell
deno run src/main.ts
```

```text
双入口: 配置,节点 2
只用节点: 节点 1
中途重置: - 0
业务去重: 配置,节点 1
```

最后一列是模型实际接受的提交数，前面是入口记录。对比第一和第四行：去重后业务安全了，重复调用的接线问题仍在。模型从合法按下开始，不模拟完整事件传播、网络和真实发奖。

## Web 复验与练习

用两个不同的方法打印 `fromInspector` 与 `fromNode`，都只写测试计数，别连奖励接口。分别给触摸结束入口、两个方法、最终提交函数计数。抬起一次、入口各一次支持本课假设；若抬起一次却只有同一来源重复，检查重开时是否反复创建新闭包、销毁时是否解除的是同一函数。若根本没进入抬起分支，检查取消而非去重。

**练习：** 给触摸事件设置停止冒泡，能阻止这里第二行执行吗？

**答案：** 不能把传播控制当作 JavaScript 的 `return`。节点 `emit` 是 Button 主动执行的另一行代码，不是刚才那次触摸冒泡到了父节点。下一课再看为什么启停脚本时有些回调会重复，有些只运行一次。

---

[课程首页](../README.md) · [全部课次](../课程大纲.md) · [上一课：06 组件查找](../s06_component_lookup/README.md) · [下一课：08 激活与启停](../s08_activation_callbacks/README.md)
