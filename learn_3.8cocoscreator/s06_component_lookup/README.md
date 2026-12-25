# 第 06 课｜Component 是什么，为什么逻辑要挂在组件上

Creator 3.8.7 · Web · Stage01<br>
[LevelUp L006 原课](https://notes.yoyoufun.cn/002-cocos/进阶课程/01_Creator2x_Foundation/L006-Component是什么为什么逻辑要挂在组件上.html) · [2.4.15 同课](../../learn_2.4cocoscreator/s06_label_lookup/README.md)

> **关键点**　头像要继续显示、响应点击，就只停旋转脚本。禁用节点会同时影响这棵子树里的其他能力。

**本课目标：** `AvatarNode` 上的头像要继续显示，玩家也能点开详情，但现在不应旋转。该停整个节点，还是只停一个组件？为什么一个空 `update` 也值得检查？

[源码精读](#reading) · [实验结果](#lab) · [练习](#practice) · [源码定位](#sources)

## 为什么把逻辑挂在组件上

上节课的 `StartButton` 已经能随面板移动。现在给它一张图、一个 Button，再加一个 `StartGameScript`。

玩家按下时改变视觉状态、抬起时确认点击、最后请求进入游戏，是不同职责。按钮不需要知道业务场景叫什么。

把点击接到脚本，在它的 `onClickStart` 中发起场景请求即可。

```ts
import { _decorator, Component, director } from 'cc';

@_decorator.ccclass('StartGameScript')
export class StartGameScript extends Component {
    onClickStart() { director.loadScene('Game'); }
}
```

这不是要求所有业务都继承组件。价格计算只需要数据，可以写成普通函数。需要节点引用、参与启停和接收逐帧调用的那部分，才需要一个接入场景时序的实例。

只定义了一个类，或者自己调用一次方法，并不等于引擎已经在替它调度。

## 同样叫组件，各自拿什么做输入？

- **显示**　Sprite、Label、Graphics、RichText。输入：图片、字串、路径等内容。
- **交互**　Button、Toggle、ScrollView。输入：命中、按压、滑动和可交互状态。
- **排列**　Layout、Widget。输入：尺寸、子节点和对齐约束。
- **动画**　Animation、骨骼动画组件。输入：剪辑、轨道与播放时间。
- **业务**　StartGameScript、RotateScript。输入：游戏规则、用户命令或时间步长。

## 源码：一个实例怎样获得工作机会

1. `Component` 有 `node` 引用。用 `Node.addComponent` 添加时会先查同节点依赖，再关联、入列，并按条件激活。

   例如 Button 要求 UITransform，父节点上的那一份不能替代。

2. 在组件中调用 `this.getComponent`，实际把查询交回所属 Node。传 `Sprite` 是找本节点的组件，不是找名字叫 Sprite 的子节点。

3. `enabled` 控制单个组件，`enabledInHierarchy` 还要看节点当前是否在活动层级里。

4. update 是可选方法。`internalUpdate` 把方法交给组件调度器，它检查是否为函数，不检查里面有没有业务。空函数仍会进入逐帧调用。

<a name="reading"></a>

### 源码精读：只让 RotateScript 停下来

**1. 先找到调度的对象**<br>
[node.ts:1126–1138](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L1126-L1138)

```ts
const component = new constructor();
component.node = (this as unknown as Node); // TODO: HACK here
this._components.push(component);
if (EDITOR && EditorExtends.Node && EditorExtends.Component) {
    const node = EditorExtends.Node.getNode(this._id);
    if (node) {
        EditorExtends.Component.add(component._id, component);
    }
}
this.emit(NodeEventType.COMPONENT_ADDED, component);
if (this._activeInHierarchy) {
    (cclegacy.director as Director)._nodeActivator.activateComp(component);
}
```

新实例先绑定 AvatarNode 并加入 `_components`，随后才发出 `COMPONENT_ADDED`。注意这个事件在层级判断之前：能查到组件和它已经参加调度是两个不同的时点。

**2. 谁被传给 `disableComp`？**<br>
[component.ts:132–144](../../engine/3.8.7engine/cocos/scene-graph/component.ts#L132-L144)

```ts
set enabled (value) {
    if (this._enabled !== value) {
        this._enabled = value;
        if (this.node.activeInHierarchy) {
            const compScheduler = legacyCC.director._compScheduler;
            if (value) {
                compScheduler.enableComp(this);
            } else {
                compScheduler.disableComp(this);
            }
        }
    }
}
```

在活动头像上把旋转脚本的 `enabled` 从真改成假，传给调度器的 `this` 就是这一个脚本。它没有改 AvatarNode 的活动开关，也没有遍历同节点的 Button 与 Sprite。若父级已关闭，这次只会记住脚本自己的选择。

**3. 空函数为什么仍要登记？**<br>
[component-scheduler.ts:536–541](../../engine/3.8.7engine/cocos/scene-graph/component-scheduler.ts#L536-L541)

```ts
if (typeof comp.internalUpdate === 'function') {
    this.updateInvoker.add(comp);
}
if (typeof comp.internalLateUpdate === 'function') {
    this.lateUpdateInvoker.add(comp);
}
```

`internalUpdate` 暴露组件的更新方法给调度器。判断只问它是不是函数，不看函数体；`internalLateUpdate` 还有自己的队列。只写空的 `update` 仍会登记，完全不写则跳过。

**4. 从登记回到实验的三帧**<br>
[component-scheduler.ts:503–505](../../engine/3.8.7engine/cocos/scene-graph/component-scheduler.ts#L503-L505)

```ts
public updatePhase (dt: number): void {
    this.updateInvoker.invoke(dt);
}
```

`updatePhase` 把 `dt` 交给先前登记的调用器。三次各 0.1 秒，正常脚本累计转过 30°；空方法也占三个调用机会，但不写角度。这个次数对照不等于测出了三次调用的耗时。

## 工程案例：让 AvatarNode 可点但不再转动

固定一个活动头像，Sprite 和 Button 都启用，`RotateScript.update(dt)` 是唯一旋转来源。

![AvatarNode 保持活动，只停 RotateScript；Sprite 与 Button 仍可正常工作。](../../docs/cocos-creator-levelup/06.svg)

把 `avatar.active` 设为 false，三个能力一起退出，子节点也受到影响。

改成 `rotateScript.enabled = false`，只停止当前脚本，图片和按钮仍有工作资格。若只想禁点，应另查按钮的 `interactable`。

在编辑器中给头像脚本保存明确的 `RotateScript` 实例，分别测试上述两种操作。记录图片是否仍在、一次正常点击产生的日志和旋转方法调用数。

若脚本不再更新，图像却还在转，沿节点旋转写入的调用栈找另一条 Animation、Tween 或旋转中的父节点。不要继续禁用不相干的组件。

## 独立实验：没写更新和空更新相同吗？

<a name="lab"></a>

在本课目录运行[独立实验](src/main.ts)：

```powershell
deno run src/main.ts
```

**模型结果**　每组更新三帧

| 操作 | 可点击 | 调用次数 | 转角 |
| --- | --- | --- | --- |
| 正常 | 是 | 3 | 30° |
| 停节点 | 否 | 0 | 0° |
| 停脚本 | 是 | 0 | 0° |
| 空方法 | 是 | 3 | 0° |
| 无方法 | 是 | 0 | 0° |

<details>
<summary>展开完整运行日志</summary>

```text
正常: 显示1 点击1 调用3 转角30
停用节点: 显示0 点击0 调用0 转角0
停用脚本: 显示1 点击1 调用0 转角0
空方法: 显示1 点击1 调用3 转角0
没有方法: 显示1 点击1 调用0 转角0
```

</details>

**日志读法：** 每行都从 0° 开始。普通旋转速度为每秒 100°，三次各推进 0.1 秒。假设可见、命中、无拦截等其他条件始终满足，前两列只描述资格。

最后两行得到了相同的角度，却不是同一种调度成本；不能把次数直接换算成某台手机的毫秒数。

<a name="practice"></a>

## 面试与练习

1. `AvatarNode`、Sprite、Button、RotateScript 谁拥有位置？
2. 只想让旋转暂停，能否在 `update` 里每帧立刻 `return`？
3. 关父级后把组件勾回来能强制更新吗？

<details>
<summary>展开参考答案</summary>

1. 位置由节点统一持有。
2. 若没有其他必需行为，直接停 RotateScript 更贴合需求；提前返回已经发生了调用，停用还能让启停回调配对。
3. 组件开关不能让节点越过不活动的父级。若只靠事件就能完成工作，去掉不必要的 `update` 更直接。

</details>

<a name="sources"></a>

## 源码定位

<details>
<summary>按讲解顺序查阅 · 12 处源码</summary>

**源码：一个实例怎样获得工作机会**

- Component　[component.ts:58](../../engine/3.8.7engine/cocos/scene-graph/component.ts#L58)
- node　[component.ts:188](../../engine/3.8.7engine/cocos/scene-graph/component.ts#L188)
- Node.addComponent　[node.ts:1062](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L1062)
- 同节点依赖　[node.ts:1100](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L1100)
- 关联、入列，并按条件激活　[node.ts:1126](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L1126)
- Button 要求 UITransform　[button.ts:175](../../engine/3.8.7engine/cocos/ui/button.ts#L175)
- this.getComponent　[component.ts:288](../../engine/3.8.7engine/cocos/scene-graph/component.ts#L288)
- enabled　[component.ts:132](../../engine/3.8.7engine/cocos/scene-graph/component.ts#L132)
- enabledInHierarchy　[component.ts:156](../../engine/3.8.7engine/cocos/scene-graph/component.ts#L156)
- update 是可选方法　[component.ts:529](../../engine/3.8.7engine/cocos/scene-graph/component.ts#L529)
- 组件调度器　[component-scheduler.ts:536](../../engine/3.8.7engine/cocos/scene-graph/component-scheduler.ts#L536)
- 逐帧调用　[component-scheduler.ts:503](../../engine/3.8.7engine/cocos/scene-graph/component-scheduler.ts#L503)

</details>

## 本课小结

节点决定一组能力是否在场，组件决定哪一项能力工作。下一课把这些能力重新组合，解决商品项、红点和倒计时的复用问题。

---

[上一课：05 Node 的职责](../s05_reparent/README.md)　·　[下一课：07 组合设计](../s07_claim_command/README.md)

[课程首页](../README.md)　·　[全部课次](../课程大纲.md)
