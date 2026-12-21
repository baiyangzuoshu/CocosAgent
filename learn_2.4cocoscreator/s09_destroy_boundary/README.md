# 第 09 课｜active、enabled、destroy 的区别

Creator 2.4.15 · Web · Stage01<br>
[LevelUp L009 原课](https://notes.yoyoufun.cn/002-cocos/进阶课程/01_Creator2x_Foundation/L009-active_enabled_destroy的区别.html) · [3.8.7 同课](../../learn_3.8cocoscreator/s09_deferred_destroy/README.md)

> **关键点**　临时收起用 `active`，暂停某项能力用 `enabled`，只禁按钮交互用 `interactable`。实例不再复用才请求销毁。

**本课目标：** 活动面板需要四种操作：暂时收起、只停倒计时、保留关闭按钮但禁止点击、永久移除。`active`、`enabled` 与 `destroy()` 各能解决哪一种？

[源码精读](#reading) · [实验结果](#lab) · [练习](#practice) · [源码定位](#sources)

## 先指定对象，再选 API

假定 `ActivityPanel` 上有 `CountDownScript`，它的孩子包括 `CloseButton`、`RewardList` 和起初关闭的 `RedPoint`。

CloseButton 挂了 Sprite 与 Button。所有祖先开始时活动，普通更新帧未暂停。

- **稍后还要打开**：`panel.active = false`。保留整棵树及每个孩子自己的开关。

- **暂停数字刷新**：`timer.enabled = false`。保留节点、图片以及其他启用的组件。

- **按钮可见但不接受操作**：`button.interactable = false`。保留按钮的显示与禁用表现。

- **不再复用该页**：`panel.destroy()`。销毁后不应再当作可重新打开的实例。

## 为什么父级关掉，孩子的 active 还是真？

本地 `active` 表示该节点自己的意愿。对已在场景树中的普通节点，稳定状态下的 `activeInHierarchy` 还需要父节点在活动层级。

关闭 Panel 后，原来打开的 Button 和原来关闭的 RedPoint 都暂时不工作；恢复 Panel 后，Button 重现，RedPoint 依然保持关闭。

引擎没必要把所有孩子的本地值先覆盖一遍再想办法猜回来。

脚本另有 `enabled`。要在正常推进的帧参加 `update`，还得确实实现这个方法、进入调度队列、没有在轮到它之前被移出。

停用不会倒带已经执行的代码，也不会撤回独立服务发出的请求。

## 读 2.4.15：先停用，后清理

![正常活动的面板申请销毁后先停用，在清理点才会真正销毁。](../../docs/cocos-creator-levelup/09.svg)

1. 节点开关在父级活动时交给激活器。递归停用清理层级状态并停用相应组件。单改组件开关的作用范围更小；组件自身 destroy 也不会顺带销毁节点。

2. `cc.Object.destroy` 首次受理会标记 `ToDestroy` 并排队。

   注意返回到 `BaseNode.destroy` 后的行为：底层返回值被拿来决定是否设置 `active=false`，这个包装方法**没有返回该布尔值**。

   普通 `cc.Node` 的调用结果是 `undefined`，不能拿 `if (panel.destroy())` 当作业务清理条件。

3. `cc.isValid` 默认检查已销毁，严格模式还看待销毁。

   对象排队后，`cc.isValid(panel)` 仍可能为真，`cc.isValid(panel, true)` 已经为假。此时应停止交付新任务。

4. 正常 `mainLoop` 在 `AFTER_UPDATE` 之后、绘制之前处理延迟队列。切换场景另有处理点。清理父节点会直接级联到子节点和组件。销毁回调还要看加载完成标志。更多步骤见[配套精读](../../learn_cocoscreator/s02_node_destruction/README.md)。

<a name="reading"></a>

### 源码精读：把一次销毁拆成申请、停用、清理

**1. 先记录 ActivityPanel 已经排队**<br>
[CCObject.js:305–314](../../engine/2.4.15engine/cocos2d/core/platform/CCObject.js#L305-L314)

```js
prototype.destroy = function () {
    if (this._objFlags & Destroyed) {
        cc.warnID(5000);
        return false;
    }
    if (this._objFlags & ToDestroy) {
        return false;
    }
    this._objFlags |= ToDestroy;
    objectsToDestroy.push(this);
```

两个早退分别处理已销毁和已申请。第一次受理只给 `this` 加 `ToDestroy`，将这个对象放入 `objectsToDestroy`。这几行没有给 CloseButton 单独打上同一标志。

**2. 回到外层，谁拿到了受理结果？**<br>
[base-node.js:1060–1064](../../engine/2.4.15engine/cocos2d/core/utils/base-node.js#L1060-L1064)

```js
destroy () {
    if (cc.Object.prototype.destroy.call(this)) {
        this.active = false;
    }
},
```

`cc.Object` 给出的布尔值用作 `if` 条件。分支里关掉了节点，但整个方法没有 `return`，所以实验打印的是 `undefined`。用它判断是否该取消倒计时，会漏掉已经受理的申请。

**3. 把排队标志代入两种有效性检查**<br>
[CCObject.js:561–568](../../engine/2.4.15engine/cocos2d/core/platform/CCObject.js#L561-L568)

```js
cc.isValid = function (value, strictMode) {
    if (typeof value === 'object') {
        return !!value && !(value._objFlags & (strictMode ? (Destroyed | ToDestroy) : Destroyed));
    }
    else {
        return typeof value !== 'undefined';
    }
};
```

只看这里的对象分支。面板有 `ToDestroy` 而暂时没有 `Destroyed`，普通检查通过，严格检查不通过。孩子虽然退出活动层级，却还没有这两个标志，所以两种检查都能通过。这就读出了日志的 `10 11`。

**4. 什么时候真正调用清理？**<br>
[CCObject.js:196–203](../../engine/2.4.15engine/cocos2d/core/platform/CCObject.js#L196-L203)

```js
function deferredDestroy () {
    var deleteCount = objectsToDestroy.length;
    for (var i = 0; i < deleteCount; ++i) {
        var obj = objectsToDestroy[i];
        if (!(obj._objFlags & Destroyed)) {
            obj._destroyImmediate();
        }
    }
```

`deleteCount` 取的是进入清理点时的队列长度。循环跳过已经销毁的对象，对剩余对象调用 `_destroyImmediate()`。清理回调中新追加的队尾项不属于这一轮的初始范围。

**5. 孩子没有单独排队，为什么也会失效？**<br>
[base-node.js:1223–1234](../../engine/2.4.15engine/cocos2d/core/utils/base-node.js#L1223-L1234)

```js
var children = this._children;
for (i = 0, len = children.length; i < len; ++i) {
    // destroy immediate so its _onPreDestroy can be called
    children[i]._destroyImmediate();
}

// 销毁自己的组件组
for (i = 0, len = this._components.length; i < len; ++i) {
    var component = this._components[i];
    // destroy immediate so its _onPreDestroy can be called
    component._destroyImmediate();
}
```

父节点预销毁时直接遍历孩子和组件，逐个调用立即清理入口。CloseButton 因此跟随面板一起失效。只改 `active` 不会走这两段循环，这也是暂时收起的面板还能重开的原因。

## 真实项目怎么选

回到头像例子：`RotateScript.enabled = false` 方便稍后恢复旋转。

销毁这个组件后，Sprite 和 Button 仍可保留，但以后要重新装配脚本。若只禁止 Button 交互，也别忘了检查是否另外注册了原始触摸监听。

频繁开合的商城、背包和任务页可以先保留实例，关闭期间解除外部订阅。

滚动列表反复销毁、实例化会反复经历分配、激活和显示准备；改用对象池就要重置上次的数据与回调，另算空闲内存。一次性特效结束后不再使用才请求销毁。

以上都不能直接证明关联贴图已释放，资源问题留到第 35 课。

## 实验：孩子的开关与父级的有效性

<a name="lab"></a>

在本课目录运行[独立实验](src/main.ts)：

```powershell
deno run src/main.ts
```

**模型结果**　面板开关与销毁时点

| 操作 | 可点击 | 计时更新 | 红点 |
| --- | --- | --- | --- |
| 停计时 | 是 | 否 | 关 |
| 禁点击 | 否 | 是 | 关 |
| 关面板 | 否 | 否 | 关 |
| 重开 | 是 | 是 | 关 |

| 申请销毁后 | 普通有效 | 严格有效 |
| --- | --- | --- |
| 面板本身 | 是 | 否 |
| 关闭按钮 | 是 | 是 |
| 清理后两者 | 否 | 否 |

第一次请求销毁面板时，`destroy()` 返回 `undefined`。返回时面板已经停用，但还没有完成清理。

<details>
<summary>展开完整运行日志</summary>

```text
只停倒计时: 1,1,1,0,0
只禁止点击: 1,1,0,1,0
关闭面板: 1,0,0,0,0
重新打开: 1,1,1,1,0
销毁返回: undefined
申请后: 10 11
清理后: 00 00
```

</details>

**日志读法：** 前四行依次是 CloseButton 的自身活动、层级活动、可以点击、面板倒计时可以更新、RedPoint 在层级中活动。

比较最后一列：重开也不会替红点做一次 `active = true`。每次都控制其他条件。

最后两行先是 Panel 后是 CloseButton，每组两位是普通有效、严格有效。父级申请销毁时，孩子已经失活，但没有单独排队；等父级真正清理，它才一起失效。

模型只关心这次父子关系，未运行引擎、队列重入或垃圾回收。

**Web 复验：** 控制器必须放在被测面板外。先改开关，再在一次 `update` 内请求销毁，分别在调用返回、更新后事件与绘制前事件中记录有效性。

不要在销毁后继续调业务方法。如果结果没有进入清理阶段，先查暂停和请求究竟在本帧哪个时刻发出。

<a name="practice"></a>

## 练习

1. **概念：** 一次关面板会不会重置孩子开关？
2. **应用：** CloseButton 仍显示且倒计时单独暂停，应改谁？
3. **排错：** 复用列表项仍能收到上个任务的结果，严格有效性怎么没挡住？

<details>
<summary>展开参考答案</summary>

1. 不会。恢复后仍应按孩子本地意愿决定入场。
2. 禁止 Button 交互，禁用 CountDownScript，不必关闭整个面板。
3. 复用实例本来就可能有效，还要验证本次绑定编号和请求归属。

</details>

<a name="sources"></a>

## 源码定位

<details>
<summary>按讲解顺序查阅 · 12 处源码</summary>

**读 2.4.15：先停用，后清理**

- 节点开关　[base-node.js:257](../../engine/2.4.15engine/cocos2d/core/utils/base-node.js#L257)
- 递归停用　[node-activator.js:178](../../engine/2.4.15engine/cocos2d/core/node-activator.js#L178)
- 组件开关　[CCComponent.js:166](../../engine/2.4.15engine/cocos2d/core/components/CCComponent.js#L166)
- 组件自身 destroy　[CCComponent.js:488](../../engine/2.4.15engine/cocos2d/core/components/CCComponent.js#L488)
- cc.Object.destroy　[CCObject.js:305](../../engine/2.4.15engine/cocos2d/core/platform/CCObject.js#L305)
- BaseNode.destroy　[base-node.js:1060](../../engine/2.4.15engine/cocos2d/core/utils/base-node.js#L1060)
- cc.isValid　[CCObject.js:561](../../engine/2.4.15engine/cocos2d/core/platform/CCObject.js#L561)
- mainLoop　[CCDirector.js:131](../../engine/2.4.15engine/cocos2d/core/CCDirector.js#L131)
- 延迟队列　[CCObject.js:196](../../engine/2.4.15engine/cocos2d/core/platform/CCObject.js#L196)
- 处理点　[CCDirector.js:444](../../engine/2.4.15engine/cocos2d/core/CCDirector.js#L444)
- 直接级联到子节点和组件　[base-node.js:1223](../../engine/2.4.15engine/cocos2d/core/utils/base-node.js#L1223)
- 销毁回调　[node-activator.js:339](../../engine/2.4.15engine/cocos2d/core/node-activator.js#L339)

</details>

## 本课小结

关节点、停组件、禁交互和终止实例分别回答不同问题。下一讲把它们和位置写入、矩阵、生命周期一起放回一只活动按钮。

---

[上一课：08 生命周期](../s08_enable_lifetime/README.md)　·　[下一课：10 活动按钮复盘](../s10_invisible_row/README.md)

[课程首页](../README.md)　·　[全部课次](../课程大纲.md)
