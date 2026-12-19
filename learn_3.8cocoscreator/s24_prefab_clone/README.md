# 第 24 课｜实例化两张悬赏卡，为什么按钮各用各的，奖章却能共用？

> Creator 3.8.7 · Web ｜ instantiate、内部引用与资源共享 ｜ 进阶

公会悬赏榜有几十张结构相同的卡片。模板根上有一个脚本，`focus` 绑定子节点“领取”，按钮显示一枚金章。你用 `instantiate(cardPrefab)` 做了甲乙两张。点击甲，甲变成“已领取”，乙不能跟着变；可你又不想为每张卡各造一份金章图片。

如果有人说“深拷贝不就好了”，先请对方判断三个等式。假设两张卡都未重新绑定，`focus` 指向的就是第一个孩子，`frame` 表示该孩子 Sprite 正在使用的同一份精灵帧：

```text
甲.focus === 甲.children[0]     ?
甲.focus === 乙.focus           ?
甲.focus.frame === 乙.focus.frame ?
```

正确的组合是 **真、假、真**。一律共享和一律复制都答不对。我们要找的是引擎如何选择复制的范围，以及同一次复制中如何记住已处理的对象。

## 传给 instantiate 的到底是什么？

[Prefab](../../engine/3.8.7engine/cocos/scene-graph/prefab/prefab.ts#L75) 继承自 `Asset`，它的 `data` 指向模板根节点。看 [instantiate 的分派](../../engine/3.8.7engine/cocos/serialization/instantiate.ts#L125)：先检查对象是否实现专门的 `_instantiate`，再处理没有这项实现的资源。Prefab 能走自己的分支，所以传入一个资源，返回的却是节点。不要据此推断任意资源都能这样复制。

先沿 [Prefab._instantiate](../../engine/3.8.7engine/cocos/scene-graph/prefab/prefab.ts#L168) 的普通分支，进入 [Node._instantiate](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L1434)。没有现成副本时，它把自身既当复制对象，又当界定子树的根。复制结束后清空副本根的父指针并做批量初始化。这一步不会替你选择榜单上的挂载点。之后设置父节点时，还要按[节点自身和新父级的激活状态](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L1487)决定是否触发激活。

## 跟着第二次遇到的按钮走

[enumerateObject](../../engine/3.8.7engine/cocos/serialization/instantiate.ts#L217) 在复制字段前，先在源对象上临时记下 `_iN$t` 指向副本。对引擎类，[字段遍历](../../engine/3.8.7engine/cocos/serialization/instantiate.ts#L197)依据 `__values__`，不是无条件扫完脚本上每一个临时属性。

设第一个到达按钮的入口是子节点数组。引擎为它建副本并登记；当脚本的 `focus` 再遇到同一个源按钮时，直接用已有映射。反过来先处理 `focus`，结论一样。孩子的父指针也能沿映射回到新根。[本轮结束清理临时映射](../../engine/3.8.7engine/cocos/serialization/instantiate.ts#L186)，下一张卡不会复用上一张卡的按钮。这个内部字段不是供业务缓存实例的接口。

再看 [instantiateObj 的分流](../../engine/3.8.7engine/cocos/serialization/instantiate.ts#L256)。值类型可以复制，作为字段遇到的 `Asset` 直接返回原对象。拿普通节点作根时，[子树外引用](../../engine/3.8.7engine/cocos/serialization/instantiate.ts#L307)还有专门判断：一般不会顺着一个外部节点引用把整个大厅复制进来，挂载子节点等情况另算。

## 第三次会不会走另一条路？

同一 Prefab 从零开始、策略为 AUTO、[阈值保持默认 3](../../engine/3.8.7engine/cocos/scene-graph/prefab/prefab.ts#L82)，并且 `SUPPORT_JIT` 成立时，判断用的是“已有次数加一”，第三次就会选生成创建函数的分支。它先建副本，再交给模板根初始化；[生成代码也单独处理资源](../../engine/3.8.7engine/cocos/serialization/instantiate-jit.ts#L446)。不支持时不能仅凭次数推断走了这条路，更不能据此宣称第三次一定更快。

## 实验：把浅拷贝放到对照组

在本课目录运行[独立实验](src/main.ts)：

```powershell
deno run src/main.ts
```

```text
浅拷贝的按钮回指新根 false
卡内重定向 true 卡间独立 true 帧共享 true
甲/乙/模板 已领取 领取 领取
```

模型用每次新建的 `Map` 保存内部映射，只处理封闭的小树、回指和帧引用，不运行 JIT，也不模拟激活。只把构造副本时的 `source.frame` 改为 `source.frame && { ...source.frame }`。金章名字仍一样，但共享断言会失败。反过来若两次复制共用同一张不清空的映射表，第二次起点就会命中旧根。

## Web 复验与面试题

在测试工程用一个有 Sprite 子节点的卡片 Prefab，序列化绑定 `focus`。连续创建三份，挂载前比较各自的 `parent`、`activeInHierarchy`、字段与子节点身份；再挂到激活的列表下，记录 `onLoad`。若第三次普通克隆断点不再命中，先看策略、编译开关和实际次数。

**面试题：** 首次 `onLoad` 读不到任务号，是不是克隆漏了字段？先看两行代码的顺序。把卡片挂到激活的列表下，可能在设置父节点的过程中就触发了 `onLoad`。如果下一行才写入任务号，组件看到的当然还是模板默认值。把数据写入提前到挂载前，或者显式提供一个在数据齐备后调用的刷新方法，再复验。这里要求的是业务初始化顺序，不是复制更多字段。

若刚实例化时三个等式都正确，滚动复用后才出现串卡，应该换一个检查时刻：在每次绑定数据后重新记录卡片实例、任务号与回调捕获的任务号。若旧回调仍引用上一次任务，即使节点完全独立也可能领取错误。复制实验只能排除初始引用错误，不能证明后续绑定一直正确。

**练习：** 甲换成银章，乙一定会变吗？给甲的 Sprite 重新指定另一份 `spriteFrame` 只改了甲的字段；若改的是共享资源对象本身，两者读到的才可能一起变化。排查串卡先区分“改引用”和“改引用指向的对象”。

---

[课程首页](../README.md) · [全部课次](../课程大纲.md) · [上一课：23 资源身份](../s23_asset_identity/README.md) · [下一课：25 嵌套覆盖](../s25_prefab_overrides/README.md)
