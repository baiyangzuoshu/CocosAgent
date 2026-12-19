# 第 22 课｜场景文件里全是数字，谁把卡片和按钮接回去？

> Creator 3.8.7 · Web ｜ 场景、预制体与反序列化 ｜ 进阶

公会悬赏榜支持手柄操作。打开卡片，焦点应该落到“领取”按钮上。策划在编辑器里把同一个按钮拖给了 `claim` 和 `focus`；你保存场景，退出再打开，两个字段仍指向同一个对象。可文件里没有内存地址，更不可能把一个活着的按钮存到磁盘。

先猜两种还原方式。第一种把每个字段里的内容读一遍，各造一个按钮。第二种只造一个按钮，让两个字段去找它。两种做法打印出来的名字可以完全一样。**当你禁用 `claim` 时，`focus` 会不会跟着变？** 本课要在代码里找出决定答案的那一步。

## 在模板上做一道找路题

打开快照自带的 [scene-2d.scene](../../engine/3.8.7engine/editor/assets/default_file_content/scene/scene-2d.scene#L3)，从 0 开始给最外层数组编号，内嵌的向量和数组不要另算。先不搜索节点名，只跟 `__id__` 走：

```text
0  SceneAsset.scene       → 1  Scene
1  Scene._children[0]     → 2  Canvas 节点
2  Node._parent           → 1  Scene
2  Node._components[0]    → 5  UITransform
5  UITransform.node       → 2  Canvas 节点
```

对照 [第 5 项的 node 字段](../../engine/3.8.7engine/editor/assets/default_file_content/scene/scene-2d.scene#L171)。从场景看是父子树，把反向引用和组件算上就有环。文件本身没有循环嵌套，因为回去的路只存了数字。把这份文本交给 `JSON.parse`，拿到的是形如 `{ "__id__": 2 }` 的普通对象，不是能调用 `getComponent` 的节点。

换成 [Button.prefab](../../engine/3.8.7engine/editor/assets/default_prefab/ui/Button.prefab#L3)。这里第 0 项是 `cc.Prefab`，`data` 指向第 1 项的模板节点；上一份文件第 1 项却是场景。索引只在当前文档内有意义。**读出模板**与**按模板做出一张运行时卡片**也不是同一次操作。

## 还没填完字段，为什么就敢登记？

从 [deserialize](../../engine/3.8.7engine/cocos/serialization/deserialize.ts#L938) 进来。字符串先解析，随后看格式：未强制编译格式且数据不是编译格式时才走动态分支。另一支用 `parseInstances` 得到根索引，按需 `dereference`，再取结果。不要因为编辑器里的文件是可读文本，就认定 Web 构建必走下面这条路。

动态分支遇到顶层数组时[从第 0 项进入](../../engine/3.8.7engine/cocos/serialization/deserialize-dynamic.ts#L451)。以带类型标签的节点为例，[按类型查类并构造](../../engine/3.8.7engine/cocos/serialization/deserialize-dynamic.ts#L540)后，若有全局索引，先把新对象放入本次的 `deserializedList`，再让 `_deserializeInto` 填字段。接着看[对象字段赋值](../../engine/3.8.7engine/cocos/serialization/deserialize-dynamic.ts#L687)：读到数字索引，先查表；有就复用，没有才去对应记录递归创建。

现在追一次 `2 → 5 → 2`。填 Canvas 的组件时，Canvas 尚未填完，但已经登记；填组件的 `node` 时立刻能取回刚才那个 Canvas。若把登记移到递归之后，第二次回到 2 仍会查空。提前登记既防止重复创建，也给反向引用留了一条能走通的路。此时得到的对象可能还没填完，别在构造函数里据此读取整棵场景。

## 实验：同名的两个领取按钮

在本课目录运行[独立实验](src/main.ts)：

```powershell
deno run src/main.ts
```

```text
指向 3：构造 4，回指 true，同名 true，同对象 true
指向 4：构造 5，回指 true，同名 true，同对象 false
```

两轮只改变 `focus` 指向的记录。第一轮第 4 项不可达，模型没为它分配对象。第二轮多造了一个同名按钮，父级回指仍然正确，坏的是两个字段之间的共享关系。把比较条件换成名字，就会漏报第二轮的问题。模型只演示索引、递归与身份，不读取 Creator 文件，不模拟类注册、外部依赖或编译格式。

再试一个故障：在模型里把 `trial(4)` 改成 `trial(9)`。这次不是名字相同而指向不同，它根本取不到记录。模型会主动抛出“无效记录”的错误，方便和错误绑定区分。真实资源合并冲突后，不要手工改数组序号来消掉一条报错；一个记录可能被多处引用，改对一处也可能让别处静默指向了错误对象。应回到编辑器检查绑定及其引用来源。

## Web 复验与排错

在 3.8.7 测试场景的卡片组件上声明两个可序列化的 `Node` 字段，先绑定同一个子节点，保存后预览。在 `onLoad` 比较 `this.claim === this.focus`。再复制一个同名节点，只改第二个绑定。若动态分支断点没进，回入口看实际数据格式；若进入了但字段没值，先看类型解析和字段是否真的存入文件，不要先改执行顺序。

**面试题：** 两张卡的脚本都引用同一个工具提示节点，能靠分别复制两份节点数据保持这个关系吗？不能。两份内容在读取时会变成两个对象，改第一份文字不会同步到第二份。反序列化不光要恢复值，还要保留哪些引用原本就相等；用同一个索引指向同一条记录才表达了这个约束。

**练习：** 能从“组件已经有 `node`”推出“组件已经 `onLoad`”吗？不能。[Scene._load](../../engine/3.8.7engine/cocos/scene-graph/scene.ts#L175) 首次初始化还要展开嵌套实例、应用引用覆盖、批量处理节点；[场景激活](../../engine/3.8.7engine/cocos/scene-graph/scene.ts#L194)才交给激活器处理。恢复对象关系和进入生命周期回答的是两个问题。

**追问：** 按钮图片不在这份数组里，为什么还能恢复？回到对象字段分支，往下找 `__uuid__`。那里没有立即给字段赋上图片，只记下了谁在等它。

---

[课程首页](../README.md) · [全部课次](../课程大纲.md) · [上一课：21 倒计时复盘](../s21_loop_lab/README.md) · [下一课：23 资源身份](../s23_asset_identity/README.md)
