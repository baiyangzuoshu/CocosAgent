# 第 03 课｜什么是 World Matrix

> Creator 3.8.7 · Web · Stage01 ｜ [LevelUp L003 原课](https://notes.yoyoufun.cn/002-cocos/进阶课程/01_Creator2x_Foundation/L003-什么是WorldMatrix.html) · [2.4.15 同课](../../learn_2.4cocoscreator/s03_world_matrix/README.md)

**本课目标：** 只移动父节点，子节点的 `x` 没改，为什么画面上的位置却变了？先算一个点，再把同一条规律用于整个面板，最后检查矩阵究竟在什么时候更新。

## 为什么还需要一个世界坐标？

上一课，`Icon.x` 只描述它和 `Panel` 的关系。现在先去掉缩放、旋转和布局。把 `Parent.x` 设为 100，`Child.x` 设为 50。子节点相对父原点向右 50，父原点离世界原点又有 100，所以子原点在世界 x=150。若父级向右再挪 10，子级的本地读数仍是 50。

假如把世界 x=150 直接写回 `Child.x` 呢？父级会再加一次 100，结果变成 250。这里已经有三个不同的问题：

| 问题 | 应该读什么 |
| --- | --- |
| 按钮离面板原点多远 | 相对于直接父级的 Local 坐标 |
| 按钮原点落在场景哪儿 | 沿父链组合后的 World 坐标 |
| 屏幕哪一处能看到它 | 还要经过相机、投影和视口转换的 Screen 坐标 |

## Matrix 为什么不只保存一个点

物体有宽度和方向。知道一个角落的位置，并不知道另一个角落在哪里。只看 XY 平面，可把一次仿射变换写成下面的计算。`(tx,ty)` 是局部原点的去向，`(a,b)` 和 `(c,d)` 是两根局部单位轴变换后的向量。

```text
x' = a × x + c × y + tx
y' = b × x + d × y + ty
```

**本地矩阵 L** 把点从节点空间送到父空间，**世界矩阵 W** 把点从节点空间送到世界空间。列向量写法下，`W子 = W父 × L子`。一组系数能重复用在四个顶点上。父级只有平移时可直接把坐标相加；轴的长度或方向改变，就不能再用这个捷径。

## 读 3.8.7：标记失效和乘矩阵是同一趟遍历吗？

先看 [Node.worldMatrix](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L1909)。访问属性会请求同步世界变换。[完整组合路径](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L2347)用 `Mat4.fromSRT` 组本地矩阵，再[乘父级矩阵](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L2361)。若只变了平移，[短路径](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L2339)直接变换局部位置并改写世界矩阵的平移列，不能因没命中完整矩阵乘法就推断位置没算。

给活动面板赋 `panel.x = 200`，经 [setPosition](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L2435) 到 [invalidateChildren](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L2279)。它从当前节点开始向下登记失效，跳过不符合更新条件或已有充分标志的分支。只转动父级也可能改变子原点的位置，所以不能把子级的位置标志解读成“有人直接写了它的 x”。

等到读 `button.worldPosition.x`，[世界位置入口](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L1740)请求 [updateWorldTransform](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L2311)。从目标向上收集连续待更新的祖先，遇到可复用的祖先结果就停，再[按相反的顺序计算](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L2331)。没读到的兄弟还可以等待。`hasChangedFlags` 另有[帧尾重置点](../../engine/3.8.7engine/cocos/game/director.ts#L803)，不等同于这个缓存是否已求值。

## 工程案例：移动 ActivityPanel 时，为什么只写一行也可能卡？

面板里有背景、标题、关闭按钮、奖励列表和特效。先固定相机，只把面板向右平移。业务只有一个写入者，但可见后代的世界顶点可能都变了。再滚动 ScrollView，只让内容节点移动；最后单独启用 Layout 或 Widget，观察它们是否又回写多个孩子的本地位置。分别数写入、矩阵重算和几何更新，别用节点个数直接推算耗时。

## 实验：Root、Panel、Button

按课后题设定 `Root.x = 0`、`Panel.x = 100`、`Button.x = 30`。额外放一个本地 x 为 0 的 `Title` 作为同级对照。先把两条分支读热，清空重算记录，再把 Panel 移到 200，先读两次 Button，最后才读 Title。

在本课目录运行[独立实验](src/main.ts)：

```powershell
deno run src/main.ts
```

```text
初始世界 x: 130
移动后待更新: 0111
Button: 230 / Panel,Button
Button: 230 / -
Title: 200 / Title
```

四位分别代表 Root、Panel、Button、Title 在移动后、第一次读取前的世界变换失效状态。Panel 和两个孩子都已失效，但首次读取 Button 不会顺带求出 Title。 斜线右边只列实际重算者。模型限定纯平移和显式读取，不模拟相机、渲染遍历或布局。

**Web 复验：** 禁止自动布局改变测试坐标，先记本地数值，然后在写入后、首次取世界位置时分别停住。调试器求值也会触发 getter；若“第一次”读取没有重算，先移除监视表达式重新试。

## 面试与练习

- 本地 x 是 30，父级从 100 移到 200。按钮两次世界 x 各是多少？本地 x 呢？
- 移动列表时每个 Item 的位置 setter 都没命中，能排除变换开销吗？
- 如果世界位置保持不变，画面上还有可能移动吗？

**参考答案：** 初始 `0 + 100 + 30 = 130`，移动后 `0 + 200 + 30 = 230`，孩子仍为 30。只动列表父级就能让后代失去旧的世界结果，不必逐个写入。相机或视口变化也会改变最终屏幕位置，不能拿屏幕截图倒推谁修改了本地字段。

## 本课小结

父子关系让局部数据可以保持稳定，世界结果则依赖整条变换链。下一课只增加一个条件：把 Panel 放大两倍，看为什么不能把刚才的 130 整体乘二。

---

[课程首页](../README.md) · [全部课次](../课程大纲.md) · [上一课：02 位置赋值](../s02_position_write/README.md) · [下一课：04 Transform 分量](../s04_srt_anchor/README.md)
