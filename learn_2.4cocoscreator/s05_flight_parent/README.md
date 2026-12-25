# 第 05 课｜Node 到底是什么，为什么它是 Creator 的核心

Creator 2.4.15 · Web · Stage01<br>
[LevelUp L005 原课](https://notes.yoyoufun.cn/002-cocos/进阶课程/01_Creator2x_Foundation/L005-Node到底是什么为什么它是Creator的核心.html) · [3.8.7 同课](../../learn_3.8cocoscreator/s05_reparent/README.md)

> **关键点**　节点组织空间、层级和活动状态。孩子是树上的另一个节点，组件是同一节点上可以装卸的能力。

**本课目标：** 在层级管理器选中 `StartButton`，检查器里还有 Sprite、Button、StartGameScript。哪一个才是按钮？

把图片组件移掉以后，什么还在？

[源码精读](#reading) · [实验结果](#lab) · [练习](#practice) · [源码定位](#sources)

## 先拆一个开始按钮

上两讲讨论了位置与父子变换。现在在主界面建一个普通 Node，命名为 `StartButton`，把它放在 `MainPanel` 下面。

先不挂渲染组件，改变它的 x，再给它加一个图标子节点。虽然父节点自己没有图案，图标已经能跟着它移动。

![StartButton 是节点，Icon、Text 和 RedPoint 是它的三个子节点。](../../docs/cocos-creator-levelup/05.svg)

- **StartButton**（树中的节点）：修改坐标、换父级、控制整组激活。
- **Sprite**（渲染组件）：换图片，不需要新建一个节点。
- **Button**（交互组件）：识别按压、取消和有效点击。
- **StartGameScript**（自定义组件）：解释一次有效点击要开始哪场游戏。
- **Icon、Text、RedPoint**（可以各自放置的子节点）：继承父级变换，也可有各自的组件和开关。

为什么不把位置放在 Sprite 上？想象移除背景图片后，文字、点击区域和红点还需要原来的父级坐标。若每种能力都保存一份父指针和姿态，移动按钮就得同步好几份状态。

Node 让它们共享一处位置和层级，不限制某个节点必须画什么。

## 五项职责，沿源码各找一处证据

1. **父子关系。** `BaseNode` 保存父指针与子数组。`setParent` 会维护两边的关系而不是复制一份对象。

   普通路径先加入新父，再从旧父移除；别在变化通知里假定两个数组已经同时完成更新。

2. **空间。** `cc.Node.x` 读写的是节点自己的位置。尺寸和锚点也在节点上。同一个本地值换到另一位父级下，世界结果可能不同。

3. **活动状态。** `active` 保存自身开关；`activeInHierarchy` 读的是实际层级结果。换父后引擎还会结合新父重新判断。

4. **组件挂载。** 节点有单独的组件数组。`addComponent` 构造实例、设置 `component.node`、加入列表，节点已在活动层级时还会激活它。

   不是把 Sprite 当成一个 child。

5. **事件。** `on` 提供监听入口。Button 启用时在自己的节点上登记触摸，停用时解除。节点反激活还会暂停该目标的事件管理。手动调用普通函数不在这条输入路径里。

在 `MainPanel` 的脚本里取对象：

```js
const start = this.node.getChildByName('StartButton');
if (start) cc.log(start.active, start.activeInHierarchy, start.getComponent(cc.Button));
```

## 关闭父节点，会改掉每个孩子自己的 active 吗？

让 StartButton 自身为真、RedPoint 自身为假。关闭 MainPanel 后，StartButton 仍愿意活动，但它到场景的活动路径断了。

正常渲染、Button 系统触摸和 StartGameScript 的逐帧更新都受影响。

恢复 MainPanel，StartButton 可以回来，原先关闭的 RedPoint 仍然关闭。若只是移除 Sprite，节点和其他组件不会因此自动销毁。

按钮是否还能点，另查尺寸、命中、可交互性和实际绑定。

<a name="reading"></a>

### 源码精读：在 MainPanel 上查按钮，究竟查哪张表？

**1. 换父时先改变谁**<br>
[base-node.js:348–360](../../engine/2.4.15engine/cocos2d/core/utils/base-node.js#L348-L360)

```js
this._parent = value || null; // 更新父引用；下方同步新旧父节点的子列表和层级状态。

this._onSetParent(value);

if (value) {
    if (CC_DEBUG && (value._objFlags & Deactivating)) {
        cc.errorID(3821);
    }
    eventManager._setDirtyForNode(this);
    value._children.push(this);
    value.emit && value.emit(CHILD_ADDED, this);
    value._renderFlag |= RenderFlow.FLAG_CHILDREN;
}
```

`this` 是被移动的 StartButton，`value` 是新父 MainPanel。先改 `_parent`，再把同一个节点放进新父的 `_children`。新父收到 `CHILD_ADDED` 时，下面的旧父移除逻辑还没运行。

**2. 把父指针和子数组重新对齐**<br>
[base-node.js:362–370](../../engine/2.4.15engine/cocos2d/core/utils/base-node.js#L362-L370)

```js
if (oldParent) {
    if (!(oldParent._objFlags & Destroying)) {
        var removeAt = oldParent._children.indexOf(this);
        if (CC_DEV && removeAt < 0) {
            return cc.errorID(1633);
        }
        oldParent._children.splice(removeAt, 1);
        oldParent.emit && oldParent.emit(CHILD_REMOVED, this);
        this._onHierarchyChanged(oldParent);
```

沿普通换父分支，用 `indexOf(this)` 查的是实例而非名字。旧数组删掉它并发出移除通知，才调用 `_onHierarchyChanged`。同名的另一个按钮不会被一起移走。

**3. 同一个节点，换个父级就可能停用**<br>
[base-node.js:1148–1152](../../engine/2.4.15engine/cocos2d/core/utils/base-node.js#L1148-L1152)

```js
var shouldActiveNow = this._active && !!(newParent && newParent._activeInHierarchy);
if (this._activeInHierarchy !== shouldActiveNow) {
    //激活节点
    cc.director._nodeActivator.activateNode(this, shouldActiveNow);
}
```

`shouldActiveNow` 同时读取自己的 `_active` 和新父的层级状态，只有结果改变才交给激活器。StartButton 自己开着，移到关闭的 MainPanel 下仍会停用。反过来，原来就关闭的 RedPoint 不会因换到活动父级而自动开启。

**4. 为什么实验会得到 6 次和 3 次比较？**<br>
[base-node.js:441–447](../../engine/2.4.15engine/cocos2d/core/utils/base-node.js#L441-L447)

```js
    var locChildren = this._children;
    for (var i = 0, len = locChildren.length; i < len; i++) {
        if (locChildren[i]._name === name)
            return locChildren[i];
    }
    return null;
},
```

循环只看 `this._children`，遇到第一个同名项就返回。MainPanel 能直接找到 StartButton，找 Icon 得从 StartButton 再查一层。实验把 Icon 放在三个孩子的末尾，每次都要比三次；缓存一次引用才省掉第二轮。

## 项目排错：空节点是不是免费的？

活动页在 `Content` 和 `Icon` 之间又包了几层空容器。没有自己的图元，不等于没有树维护、激活或变换成本。先问每层是否提供了独立的分组、坐标或开关。

再查 `getChildByName` 的循环：只比较直接孩子，找到第一个匹配就停。每帧从头查找一个固定图标是否必要？

固定结构可在编辑器绑定或初始化时缓存；重建节点后则需要更新引用。

<a name="lab"></a>

在本课目录运行[独立实验](src/main.ts)：

```powershell
deno run src/main.ts
```

**模型结果**　孩子自己的开关与实际活动

| 父级 | 按钮自身 | 按钮在树中 | 红点 |
| --- | --- | --- | --- |
| 关闭 | 开 | 停用 | 关 |
| 恢复 | 开 | 活动 | 关 |

<details>
<summary>展开完整运行日志</summary>

```text
MainPanel 关闭: 1,0,0
MainPanel 恢复: 1,1,0
两次查找 / 缓存一次: 6 / 3
```

</details>

**日志读法：** 前两行是 StartButton 本地开关、实际活动和 RedPoint 实际活动。第三行在三个孩子中把 Icon 放最后，比较两次现查与只查一次的名字比较数。

模型只验证稳定树状态和查询次数，不测性能。Web 中用面板外的脚本关闭和恢复父级，再记子级状态及回调次数，避免让已停用的脚本负责恢复自己。

<a name="practice"></a>

## 面试与练习

1. 为什么 StartButton 的名字里有 Button，却仍要查组件？
2. 能否用 `getChildByName('Sprite')` 找到背景？
3. 节点很多时是否一定多出同样数量的绘制？

<details>
<summary>展开参考答案</summary>

1. 名字是节点的业务标识，不保证挂有某个组件。
2. 查孩子和查同节点组件用的是两张表；除非另建了叫 Sprite 的子节点，前一种查找与图片组件无关。
3. 空容器也会有管理成本，但是否绘制取决于渲染能力和可见条件，不能按节点数计 DrawCall。

</details>

<a name="sources"></a>

## 源码定位

<details>
<summary>按讲解顺序查阅 · 14 处源码</summary>

**五项职责，沿源码各找一处证据**

- BaseNode　[base-node.js:118](../../engine/2.4.15engine/cocos2d/core/utils/base-node.js#L118)
- setParent　[base-node.js:335](../../engine/2.4.15engine/cocos2d/core/utils/base-node.js#L335)
- cc.Node.x　[CCNode.js:924](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L924)
- 锚点　[CCNode.js:2866](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L2866)
- active　[base-node.js:257](../../engine/2.4.15engine/cocos2d/core/utils/base-node.js#L257)
- activeInHierarchy　[base-node.js:280](../../engine/2.4.15engine/cocos2d/core/utils/base-node.js#L280)
- 结合新父重新判断　[base-node.js:1148](../../engine/2.4.15engine/cocos2d/core/utils/base-node.js#L1148)
- 组件数组　[base-node.js:130](../../engine/2.4.15engine/cocos2d/core/utils/base-node.js#L130)
- addComponent　[base-node.js:931](../../engine/2.4.15engine/cocos2d/core/utils/base-node.js#L931)
- on　[CCNode.js:1984](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L1984)
- 在自己的节点上登记触摸　[CCButton.js:614](../../engine/2.4.15engine/cocos2d/core/components/CCButton.js#L614)
- 解除　[CCButton.js:624](../../engine/2.4.15engine/cocos2d/core/components/CCButton.js#L624)
- 节点反激活　[CCNode.js:1718](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L1718)

**项目排错：空节点是不是免费的？**

- getChildByName　[base-node.js:435](../../engine/2.4.15engine/cocos2d/core/utils/base-node.js#L435)

</details>

## 本课小结

Node 把空间、树关系、活动资格和不同能力放在一起。下一课保留头像节点与点击，只让旋转脚本休息。

---

[上一课：04 Transform 分量](../s04_angle_anchor/README.md)　·　[下一课：06 组件与脚本](../s06_label_lookup/README.md)

[课程首页](../README.md)　·　[全部课次](../课程大纲.md)
