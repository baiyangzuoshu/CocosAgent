# 第 03 课｜只拖动榜单，谁把新的世界坐标算给了奖章？

> Creator 3.8.7 · Web ｜ 失效向下传播，按读取需求补算

卡片跟着榜单滚动，领取特效每帧取 `Medal.worldPosition`。你在 `Medal.setPosition` 放了断点，滚动时一次也没停，奖章却一直在移动。还有个问题：一百张卡片都在榜单下面，只读其中一枚奖章，是否立刻重算一百张卡？

## 先画出数据依赖，再看函数名

暂时让每一级只有水平平移，别加旋转和缩放。括号里是相对于父级的 x，根上方视为恒等变换：

```text
Board (40)
├─ Card (12)
│  └─ Medal (3)
└─ Title (-6)
```

初始 Medal 世界 x 是 55，Title 是 34。现在先把 Board 改到 50，再改到 80。Card 和 Medal 保存的局部数值没动，但旧世界结果都不能直接用了。这正是父子层级有用的地方：拖一个面板，不必在业务里给每个子节点加位移。代价是引擎要维护哪些结果已经过期。

## 写入路径：传播的是失效信息

从 [setPosition](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L2435) 进入 [invalidateChildren](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L2279)。注意 `dirtyNodes[0] = this`，名字里虽有 Children，起点却是本人。循环检查有效性、是否跳过变换更新、已有标记是否足够，再设置位并压入孩子。它不是无条件对全部节点重写矩阵。

为什么给孩子的位还要并上 `POSITION`？设父节点只原地旋转，孩子离旋转中心 20。父原点没挪，孩子的世界位置却画了条弧。[TransformBit](../../engine/3.8.7engine/cocos/scene-graph/node-enum.ts#L41) 描述的是可能要更新的部分，不是“哪一行代码赋了 x”。

## 读取路径：先往上找，再往下算

[读世界位置](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L1740)会进入 [updateWorldTransform](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L2311)。盯住两段方向相反的循环：

1. 从 Medal 开始收集连续待更新的节点，顺序是 Medal、Card、Board。遇到已干净的祖先就能采用它的缓存，无需永远回到场景根。
2. [倒过来处理](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L2331)，先得到 Board 的 80，再得到 Card 的 92，最后得到 Medal 的 95。处理过的节点清掉 `_transformFlags`。Title 不在这条链上。

仅位置脏且没有旋转、缩放、错切类变化时，可用父矩阵变换局部点并更新平移列。其他情形要处理局部矩阵和父矩阵组合。这里的一维加法只是选择了容易手算的一种输入。

还有一组容易混淆的值：[hasChangedFlags](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L1999) 与全局版本关联，[帧尾](../../engine/3.8.7engine/cocos/game/director.ts#L803) 推进版本。它回答这段观察期里发生过什么，不等于“世界缓存现在还要不要算”。读到准确位置并不抹掉发生过变化的事实。

## 实验：先预热两条分支，再清空记录

在本课目录运行[独立实验](src/main.ts)：

```powershell
deno run src/main.ts
```

```text
首次读奖章: 95 Board/Card/Medal
再次读奖章: 95 -
随后读标题: 74 Title
```

短横线表示这次读取没有新增计算。模型区分传播与求值，但省略位掩码、帧版本、相机和绘制等其他读者。把读 Title 挪到最前面重新预测：它先消耗 Board 的更新，随后读 Medal 只需 Card 和 Medal。两条分支的最终坐标不变。

## Web 调试时，别让观察者抢跑

创建上述层级，固定 Board 上方的变换，在同一个同步函数里预热、写两次、依次读取。给源码倒序循环加条件断点，记录 `child.name`。不要在 Watch 中长期开着 `worldPosition`，它本身就会触发同步。若断点在预想读取之前命中，先看调用栈，找出先读的组件或渲染路径，而不是断定引擎立即更新了整棵树。

**练习：** 连续拖动十次，最后只读一次，是否说明成本等于一次普通赋值？

**答案：** 不等于。写本地值、传播检查、监听回调都可能发生多次；能合并的是没有被中间读者消费的部分求值。下一课让父级旋转，验证为什么不能再把坐标直接相加。

---

[课程首页](../README.md) · [全部课次](../课程大纲.md) · [上一课：02 位置赋值](../s02_position_write/README.md) · [下一课：04 SRT 与锚点](../s04_srt_anchor/README.md)
