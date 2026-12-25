# 第 10 课｜阶段复习：从 API 到引擎数据流

Creator 2.4.15 · Web / WebGL · Stage01<br>
[LevelUp L010 原课](https://notes.yoyoufun.cn/002-cocos/进阶课程/01_Creator2x_Foundation/L010-Stage01阶段复习从API到引擎数据流.html) · [3.8.7 同课](../../learn_3.8cocoscreator/s10_board_states/README.md)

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

**一、执行 `this.node.x = 100`。** 本版 Web 从 `Node.x` 写到 `_trs[0]`，经脏标记保留变换要求。

若没有更早的读取，`RenderFlow` 可在绘制遍历中同步变换。四边形由组装器处理，仍要通过相机与材质等条件才可能留下像素。不要把一次赋值叫作一次绘制。

**二、执行 `activityButton.active = false`。** 激活器递归让节点退出活动层级。RedPoint 本地状态没有因此被重写。

业务脚本获得停用机会，调度器暂停目标并撤销更新。再次激活时 `onEnable` 可以重来，已经完成的 `start` 不重来。

**三、只设置 `activityButton.getComponent(cc.Button).interactable = false`。** 先确保组件存在。

交互状态改变，不需要解除整棵树。正常的触摸结束处理会先检查资格，背景、其他脚本与红点仍可工作。

把 `node.opacity` 设成 0 不是同样的命令：命中测试不根据图像像素透明度放行。

**四、执行 `activityButton.destroy()`。** 外层节点方法消耗父方法的布尔结果而不返回它；活动节点先停用，普通未暂停帧在绘制前处理待销毁对象。

已经排队就不要再与下一次打开共用这个实例。

<a name="reading"></a>

### 源码精读：红点也消失了，还是只有按钮点不动？

**1. 只关交互：看 Button 自己改了什么**<br>
[CCButton.js:184–195](../../engine/2.4.15engine/cocos2d/core/components/CCButton.js#L184-L195)

```js
interactable: {
    default: true,
    tooltip: CC_DEV && 'i18n:COMPONENT.button.interactable',
    notify () {
        this._updateState();

        if (!this.interactable) {
            this._resetState();
        }
    },
    animatable: false
},
```

`interactable` 的通知函数先刷新状态；变为假还会调用 `_resetState`。这段没有改所属节点的活动开关。按钮外观可能变化，RedPoint 和同级业务脚本却不会因此一起停用。

**2. 关节点：先撤销本层调用资格**<br>
[node-activator.js:184–193](../../engine/2.4.15engine/cocos2d/core/node-activator.js#L184-L193)

```js
node._objFlags |= Deactivating;
node._activeInHierarchy = false;

// component maybe added during onEnable, and the onEnable of new component is already called
// so we should record the origin length
var originCount = node._components.length;
for (let c = 0; c < originCount; ++c) {
    let component = node._components[c];
    if (component._enabled) {
        cc.director._compScheduler.disableComp(component);
```

`_activeInHierarchy = false` 写的是活动结果。随后按原始组件数量逐个检查 `_enabled`，把启用的实例交给 `disableComp`。这里不是把每个组件的 `_enabled` 都改成假。

**3. 再看孩子：RedPoint 为什么一起退出？**<br>
[node-activator.js:202–213](../../engine/2.4.15engine/cocos2d/core/node-activator.js#L202-L213)

```js
for (let i = 0, len = node._children.length; i < len; ++i) {
    let child = node._children[i];
    if (child._activeInHierarchy) {
        this._deactivateNodeRecursively(child);

        if (node._activeInHierarchy) {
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
<summary>按讲解顺序查阅 · 12 处源码</summary>

**综合案例：ActivityButton**

- Node.x　[CCNode.js:928](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L928)
- 脏标记　[CCNode.js:3132](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L3132)
- RenderFlow　[render-flow.js:35](../../engine/2.4.15engine/cocos2d/core/renderer/render-flow.js#L35)
- 组装器　[assembler-2d.js:100](../../engine/2.4.15engine/cocos2d/core/renderer/assembler-2d.js#L100)
- 激活器　[node-activator.js:178](../../engine/2.4.15engine/cocos2d/core/node-activator.js#L178)
- 调度器　[component-scheduler.js:335](../../engine/2.4.15engine/cocos2d/core/component-scheduler.js#L335)
- start　[component-scheduler.js:422](../../engine/2.4.15engine/cocos2d/core/component-scheduler.js#L422)
- 交互状态　[CCButton.js:184](../../engine/2.4.15engine/cocos2d/core/components/CCButton.js#L184)
- 触摸结束处理　[CCButton.js:712](../../engine/2.4.15engine/cocos2d/core/components/CCButton.js#L712)
- 命中测试　[CCNode.js:2293](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L2293)
- 外层节点方法　[base-node.js:1060](../../engine/2.4.15engine/cocos2d/core/utils/base-node.js#L1060)
- 绘制前　[CCDirector.js:134](../../engine/2.4.15engine/cocos2d/core/CCDirector.js#L134)

</details>

## 本课小结

过关时交一份可核对的记录：一次位置写入到世界结果的计算，五组开关预测，实际回调顺序和一条能排除错误解释的对照。

Stage02 将从游戏启动开始，追问谁让已经具备资格的组件收到第一帧。

---

[上一课：09 启停和销毁](../s09_destroy_boundary/README.md)　·　[下一课：11 游戏启动](../s11_game_boot/README.md)

[课程首页](../README.md)　·　[全部课次](../课程大纲.md)
