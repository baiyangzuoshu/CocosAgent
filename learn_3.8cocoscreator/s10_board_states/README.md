# 第 10 课｜阶段复习：从 API 到引擎数据流

Creator 3.8.7 · Web · Stage01<br>
[LevelUp L010 原课](https://notes.yoyoufun.cn/002-cocos/进阶课程/01_Creator2x_Foundation/L010-Stage01阶段复习从API到引擎数据流.html) · [2.4.15 同课](../../learn_2.4cocoscreator/s10_invisible_row/README.md)

> **复习要点**　复盘一只按钮时，分清谁保存状态、谁能收到回调、谁负责绘制。看不见、点不到和已销毁不是一回事。

**本课目标：** 不先翻 API 文档，解释四个动作：把节点移到 x=100、停掉某个脚本、让按钮不可操作、永久移除它。每次说出状态存在哪里、谁会读取、能否恢复。

[源码精读](#reading) · [实验结果](#lab) · [练习](#practice) · [源码定位](#sources)

## Stage01 知识树：从一次写入开始

- **L001 平台**　先看脚本、引擎、浏览器或原生绑定。这个包实际走哪一条实现？

- **L002–L004 坐标**　先看本地分量、脏标记和世界矩阵。谁写入，谁第一次要求世界结果？

- **L005–L007 结构**　先看Node、组件和事件接线。谁持有位置，谁画图，谁处理操作？

- **L008–L009 时间**　先看加载标志、启用状态、更新队列和销毁队列。这次有效、下次还能用、已经清理，是一回事吗？

先复算一次 `Root / Panel / Button`。

只有平移时，父级从 100 移到 200，Button 的本地 x 始终是 30，世界 x 却从 130 变到 230。

再把父级设回 100，水平比例改成 2，世界 x 变成 160。哪一次需要直接修改子节点的 x？一次都不需要。若再插入相机，不能把这三个数字直接当屏幕位置。

## 综合案例：ActivityButton

在编辑器用普通节点创建 `ActivityButton`。

它有背景 Sprite、Button 和 `ActivityButtonScript`，另有名为 `RedPoint` 的子节点。

它的脚本在 `onLoad` 保存引用，在 `onEnable` 订阅点击，在 `onDisable` 解除。用外部 Controls 操作，不要让被停用的对象负责恢复自己。

下面几种情形分别从初始状态做起。

**一、执行 `this.node.x = 100`。** 从 `Node.x` 进入 `setPosition`，写入 `_lpos` 并传播失效。

世界变换按需同步；Simple Sprite 会按变换版本和顶点脏位决定是否改写几何。之后还要满足相机、材质和提交条件才可能留下像素。写入不等于绘制。

**二、执行 `activityButton.active = false`。** 递归反激活让 RedPoint 一起退出活动层级，孩子的本地开关可以保持原样。

业务脚本获得停用机会，组件调度器暂停目标并撤销更新；重新入场可再次 `onEnable`，已经完成的 `start` 不重来。

**三、只设置 Button 的 `interactable = false`。** 用 `activityButton.getComponent(Button)` 取组件，先处理空值。

交互开关改变的是按钮响应，不必使整棵树退出。正常的触摸结束路径会检查资格，背景、其他脚本和红点仍可工作。

不要用 `UIOpacity` 代替禁交互，`UITransform.hitTest` 并不按图像像素透明度命中。

**四、执行 `activityButton.destroy()`。** 节点方法首次受理返回 `true` 并让节点退出活动层级；正常帧的清理在 `AFTER_UPDATE` 之后而非 `END_FRAME`。

受理不等于已清理，也不能让下一次打开复用该对象。

<a name="reading"></a>

### 源码精读：红点也消失了，还是只有按钮点不动？

**1. 只关交互：看 Button 自己改了什么**<br>
[button.ts:236–246](../../engine/3.8.7engine/cocos/ui/button.ts#L236-L246)

```ts
    if (this._interactable === value) {
        return;
    }

    this._interactable = value;
    this._updateState();

    if (!this._interactable) {
        this._resetState();
    }
}
```

相同值直接返回。真正从可交互变为不可交互时，按钮更新自己的状态并调用 `_resetState`，没有把持有它的节点移出活动树。红点仍能显示，倒计时仍能更新。

**2. 关节点：先撤销本层调用资格**<br>
[node-activator.ts:294–303](../../engine/3.8.7engine/cocos/scene-graph/node-activator.ts#L294-L303)

```ts
node._objFlags |= Deactivating;
node._setActiveInHierarchy(false);

// component maybe added during onEnable, and the onEnable of new component is already called
// so we should record the origin length
const originCount = node.components.length;
for (let c = 0; c < originCount; ++c) {
    const component = node.components[c];
    if (component._enabled) {
        legacyCC.director._compScheduler.disableComp(component);
```

`_setActiveInHierarchy(false)` 先切断当前节点的活动资格。随后按原始组件数量遍历，启用的组件才交给 `disableComp`。组件自己的启用选项仍能保留下来。

**3. 再看孩子：RedPoint 为什么一起退出？**<br>
[node-activator.ts:312–323](../../engine/3.8.7engine/cocos/scene-graph/node-activator.ts#L312-L323)

```ts
for (let i = 0, len = node.children.length; i < len; ++i) {
    const child = node.children[i];
    if (child.activeInHierarchy) {
        this._deactivateNodeRecursively(child);

        if (node.activeInHierarchy) {
            // reactivated from root
            node._objFlags &= ~Deactivating;
            return;
        }
    }
}
```

循环只向仍在活动层级中的孩子递归。初始打开的红点跟着退出，起初关闭的红点被跳过。每次返回还要防止回调中根节点已重新激活。用下面的 Panel 重做同一推演，别把子节点自身开关和层级结果写成同一列。

**动手复验：** 初始让 RedPoint 自己开着。收起整颗按钮，再从外部恢复，观察脚本是否重新订阅。下一轮只锁交互，检查红点、脚本和配置的点击入口。

最后再用新实例申请销毁，分别记录返回时和清理后的有效性。假设普通点击命中，未另接原始触摸事件。不要为了验证销毁去重新激活一个已经排队的对象。

<a name="practice"></a>

## 阶段综合练习：父级关着，孩子开着

在另一个测试区创建下面这棵树，展开文字树可查看方括号里的组件。Root 始终活动，Panel 一开始关闭，两个孩子自己都打开，脚本和按钮均已启用。先不运行，预测能否显示、点击、更新。

![Panel 关闭时 StartButton 和 TimeLabel 都退出活动层级；只停 CountDownScript 不会关掉文字。](../../docs/cocos-creator-levelup/10.svg)

<details>
<summary>展开节点树与所挂组件</summary>

```text
Root
└─ Panel
   ├─ StartButton [Sprite, Button, StartButtonScript]
   └─ TimeLabel [Label, CountDownScript]
```

</details>

1. Panel 关闭时，StartButton 的 `active` 和 `activeInHierarchy` 各是什么？两个脚本能否运行？

2. 打开 Panel 后，只让时间停止变化，仍显示原数字，该改哪个对象？
3. 恢复计时但暂时不允许点击开始按钮。若点一下仍有业务响应，首先检查什么？

<a name="lab"></a>

在本课目录运行[独立实验](src/main.ts)：

```powershell
deno run src/main.ts
```

**模型结果**　先看 ActivityButton，再看开始按钮能否点击、两个脚本能否更新

| 操作 | 红点 | 可点 | 可复用 |
| --- | --- | --- | --- |
| 收起 | 否 | 否 | 是 |
| 禁交互 | 是 | 否 | 是 |
| 申请销毁 | 否 | 否 | 否 |

| Panel | 可点 | 开始脚本 | 倒计时 |
| --- | --- | --- | --- |
| 关闭 | 否 | 否 | 否 |
| 打开 | 是 | 是 | 是 |
| 只停计时 | 是 | 是 | 否 |
| 只禁交互 | 否 | 是 | 是 |

<details>
<summary>展开完整运行日志</summary>

```text
Panel=100: 130
Panel=200: 230
Panel=100 scale=2: 160
ActivityButton 收起 / 禁交互 / 申请销毁: 001 / 101 / 000
父级关闭: 10000
父级打开: 11111
只停倒计时: 11110
只禁按钮交互: 11011
再次关闭: 10000
```

</details>

<details>
<summary>展开阶段练习答案与各列含义</summary>

完整日志第四行的三组结果对应 ActivityButton 的三次独立操作。每组依次表示红点在活动层级、可正常点击、实例可复用。收起和申请销毁的前两位相同，第三位不同。

后五行从左到右是 StartButton 自身活动、层级活动、能产生正常按钮点击、开始脚本能更新、倒计时能更新。

假设两个脚本都实现了 `update`，场景正常推进，尺寸、相机和命中都符合。父级关闭时孩子只保留第一位。

第二问停 CountDownScript，不关闭 TimeLabel。第三问只改 Button 的交互资格；若仍有业务响应，查是不是绕过了按钮的其他输入或直接调用。

模型演算的是资格，不替代实际点击和设备绘制。

</details>

## 现场排查与阶段错题

- **按钮点不了。** 在 Web 先记当前实例、父级与自身活动、Button 启用与交互，再查遮挡、命中、按下与取消，最后数配置事件和脚本监听。

  不能从一条缺失的业务日志直接断言输入系统坏了。

- **关面板后还有消息。** 检查是组件更新、独立服务、已发出的请求还是另一份实例。`active = false` 不会删除任意外部订阅。

- **移动一次就卡。** 分开记录写位置次数、世界变换消费范围和实际绘制。不要为了统计重算次数而在每次写入后强制读取世界位置。

## 面试速答与过关标准

1. Node 是什么？
2. Component 是什么？
3. Local 与 World 有什么区别？
4. DirtyFlag 为什么有用？
5. `active` 与 `activeInHierarchy` 何时不同？
6. `active` 和 `enabled` 改的是谁？
7. `active = false` 与 `destroy()` 能互换吗？
8. 空 `update` 为什么也有成本？

<details>
<summary>展开参考答案</summary>

1. 保存自己的变换、层级、活动状态和组件关联的场景对象。
2. 挂在节点上的一项能力。Sprite 提供显示，Button 处理交互，业务脚本解释这次点击。它们共享节点的位置。
3. 本地结果相对父级；世界结果还组合了祖先的变换。子节点本地没动，父级仍能移动它。
4. 先标记旧结果不再适用，允许多次写入后按需计算。中途主动读取最新结果，仍可能触发多次计算。
5. 孩子自己打开但父级关着，前者真、后者假。
6. 前者能让整棵子树退出活动层级，后者只改变指定组件的启用意愿。
7. 暂时收起保留实例，重新打开不重复已完成的 `start`；销毁开启不可复用的清理流程，资源寿命另算。
8. 方法存在就可能被登记和逐帧调用。没有逐帧任务的脚本可以不实现它。

</details>

<a name="sources"></a>

## 源码定位

<details>
<summary>按讲解顺序查阅 · 13 处源码</summary>

**综合案例：ActivityButton**

- Node.x　[node.ts:1699](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L1699)
- setPosition　[node.ts:2422](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L2422)
- 世界变换　[node.ts:2311](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L2311)
- Simple Sprite　[simple.ts:106](../../engine/3.8.7engine/cocos/2d/assembler/sprite/simple.ts#L106)
- 递归反激活　[node-activator.ts:288](../../engine/3.8.7engine/cocos/scene-graph/node-activator.ts#L288)
- 组件调度器　[component-scheduler.ts:407](../../engine/3.8.7engine/cocos/scene-graph/component-scheduler.ts#L407)
- start　[component-scheduler.ts:532](../../engine/3.8.7engine/cocos/scene-graph/component-scheduler.ts#L532)
- 交互开关　[button.ts:228](../../engine/3.8.7engine/cocos/ui/button.ts#L228)
- 触摸结束路径　[button.ts:888](../../engine/3.8.7engine/cocos/ui/button.ts#L888)
- UIOpacity　[ui-opacity.ts:63](../../engine/3.8.7engine/cocos/2d/components/ui-opacity.ts#L63)
- UITransform.hitTest　[ui-transform.ts:460](../../engine/3.8.7engine/cocos/2d/framework/ui-transform.ts#L460)
- 节点方法　[node.ts:1367](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L1367)
- 正常帧的清理　[director.ts:790](../../engine/3.8.7engine/cocos/game/director.ts#L790)

</details>

## 本课小结

过关时交一份可核对的记录：一次位置写入到世界结果的计算，五组开关预测，实际回调顺序和一条能排除错误解释的对照。

Stage02 将从游戏启动开始，追问谁让已经具备资格的组件收到第一帧。

---

[上一课：09 启停和销毁](../s09_deferred_destroy/README.md)　·　[下一课：11 游戏启动](../s11_pacer_startup/README.md)

[课程首页](../README.md)　·　[全部课次](../课程大纲.md)
