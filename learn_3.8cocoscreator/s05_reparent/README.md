# 第 05 课｜Node 到底是什么，为什么它是 Creator 的核心

Creator 3.8.7 · Web · Stage01<br>
[LevelUp L005 原课](https://notes.yoyoufun.cn/002-cocos/进阶课程/01_Creator2x_Foundation/L005-Node到底是什么为什么它是Creator的核心.html) · [2.4.15 同课](../../learn_2.4cocoscreator/s05_flight_parent/README.md)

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

1. **父子关系。** Node 的父指针和孩子是树结构。`setParent` 维护兄弟索引及两端列表。

   `PARENT_CHANGED` 发出时 `_parent` 已换，但旧父移除和新父追加还在后面。

2. **空间。** `Node.position` 描述相对父级的位置。UI 矩形和锚点由 UITransform 管理，Node 不需要自己持有图片。

   默认换父保留本地变换；要求保持世界姿态还要检查矩阵是否可逆。

3. **活动状态。** `active` 保存自身开关；`activeInHierarchy` 是实际层级结果。换父后还要结合新父重新判断。

4. **组件挂载。** 组件数组与子节点数组不同。`addComponent` 把组件关联到自己，再发添加事件并按层级状态激活它。

   Button 还要求同节点的 UITransform。

5. **事件。** `Node.on` 提供监听入口，Button 会登记和解除节点触摸。输入识别与脚本直接调用方法不是同一条路径。

从 `cc` 导入 `Button` 后，在 MainPanel 的脚本里查看：

```ts
const start = this.node.getChildByName('StartButton');
if (start) console.log(start.active, start.activeInHierarchy, start.getComponent(Button));
```

## 关闭父节点，会改掉每个孩子自己的 active 吗？

让 StartButton 自身为真、RedPoint 自身为假。关闭 MainPanel 后，StartButton 仍愿意活动，但它到场景的活动路径断了。

正常渲染、Button 系统触摸和 StartGameScript 的逐帧更新都受影响。

恢复 MainPanel，StartButton 可以回来，原先关闭的 RedPoint 仍然关闭。若只是移除 Sprite，节点和其他组件不会因此自动销毁。

按钮是否还能点，另查尺寸、命中、可交互性和实际绑定。

<a name="reading"></a>

### 源码精读：在 MainPanel 上查按钮，究竟查哪张表？

**1. 换父时先改变谁**<br>
[node.ts:506–514](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L506-L514)

```ts
this._parent = newParent;
// Reset sibling index
this._siblingIndex = 0;

this._onSetParent(oldParent, keepWorldTransform);

if (this.emit) {
    this.emit(NodeEventType.PARENT_CHANGED, oldParent);
}
```

`this._parent` 已指向 MainPanel，`PARENT_CHANGED` 传出的却是 `oldParent`，方便监听者识别旧关系。发出事件时还没从旧父数组删除，也没追加到新父数组。

**2. 把父指针和子数组重新对齐**<br>
[node.ts:535–542](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L535-L542)

```ts
    newParent._children.push(this);
    this._siblingIndex = newParent._children.length - 1;
    if (newParent.emit) {
        newParent.emit(NodeEventType.CHILD_ADDED, this);
    }
}

this._onHierarchyChanged(oldParent);
```

旧父的移除分支处理完毕后，非空的新父把按钮加到末尾。`_siblingIndex` 同步为新数组的最后一个下标，然后才发出 `CHILD_ADDED` 并更新层级状态。

**3. 同一个节点，换个父级就可能停用**<br>
[node.ts:1487–1490](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L1487-L1490)

```ts
const shouldActiveNow = this._active && !!(newParent && newParent._activeInHierarchy);
if (this._activeInHierarchy !== shouldActiveNow) {
    (cclegacy.director as Director)._nodeActivator.activateNode(this, shouldActiveNow);
}
```

`shouldActiveNow` 同时读取自己的 `_active` 和新父的层级状态，只有结果改变才交给激活器。StartButton 自己开着，移到关闭的 MainPanel 下仍会停用。反过来，原来就关闭的 RedPoint 不会因换到活动父级而自动开启。

**4. 为什么实验会得到 6 次和 3 次比较？**<br>
[node.ts:582–589](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L582-L589)

```ts
    const locChildren = this._children;
    for (let i = 0, len = locChildren.length; i < len; i++) {
        if (locChildren[i]._name === name) {
            return locChildren[i] as Node;
        }
    }
    return null;
}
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

- Node 的父指针和孩子　[node.ts:373](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L373)
- setParent　[node.ts:492](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L492)
- Node.position　[node.ts:1679](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L1679)
- 锚点　[ui-transform.ts:151](../../engine/3.8.7engine/cocos/2d/framework/ui-transform.ts#L151)
- active　[node.ts:195](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L195)
- activeInHierarchy　[node.ts:223](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L223)
- 结合新父重新判断　[node.ts:1487](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L1487)
- 组件数组　[node.ts:388](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L388)
- addComponent　[node.ts:1126](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L1126)
- 要求同节点的 UITransform　[button.ts:175](../../engine/3.8.7engine/cocos/ui/button.ts#L175)
- Node.on　[node.ts:1240](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L1240)
- 登记　[button.ts:702](../../engine/3.8.7engine/cocos/ui/button.ts#L702)
- 解除　[button.ts:729](../../engine/3.8.7engine/cocos/ui/button.ts#L729)

**项目排错：空节点是不是免费的？**

- getChildByName　[node.ts:576](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L576)

</details>

## 本课小结

Node 把空间、树关系、活动资格和不同能力放在一起。下一课保留头像节点与点击，只让旋转脚本休息。

---

[上一课：04 Transform 分量](../s04_srt_anchor/README.md)　·　[下一课：06 组件与脚本](../s06_component_lookup/README.md)

[课程首页](../README.md)　·　[全部课次](../课程大纲.md)
