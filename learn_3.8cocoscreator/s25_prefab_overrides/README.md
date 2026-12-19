# 第 25 课｜同一个预制体嵌了两次，为什么只有右边显示双倍奖励？

> Creator 3.8.7 · Web ｜ 嵌套 Prefab、属性覆盖与对象引用 ｜ 进阶

公会悬赏榜顶端有一行推荐位 `FeaturedRow`。里面放了两份同一个 `Card` 预制体，两张卡都有同名的奖章组件。活动要求只把右边的文字改成“双倍”，并让榜单脚本的 `featured` 字段指向右边的奖章。前者是一个字符串，后者是一个能被脚本调用的组件对象。

先想一个看似省事的办法：在模板里找名为 `Badge` 的组件，把字改了。这样两边都会继承新默认值。换成保存“第二个孩子”呢？只要美术在左边插一个装饰节点，地址就变了。我们需要的线索是：**哪一次嵌入、其中哪个对象、它的哪个属性**。

## 从两张同号的奖章说起

打开 [PrefabInfo](../../engine/3.8.7engine/cocos/scene-graph/prefab/prefab-info.ts#L219)，分清 `asset`、`fileId` 与 `instance`。模板资源告诉你按什么创建；节点或组件在模板中的 `fileId` 区分模板内的对象；[PrefabInstance](../../engine/3.8.7engine/cocos/scene-graph/prefab/prefab-info.ts#L150)还有自己的 `fileId` 和实例差异记录。两份 Card 来自同一模板，内部奖章沿用同一个局部标识，单拿它无法区分左右。

[generateTargetMap](../../engine/3.8.7engine/cocos/scene-graph/prefab/utils.ts#L104) 从当前根建表。向下遇到**非本次根**的嵌套实例，就以它的实例 `fileId` 开一层子表；节点和组件分别用 `prefab.fileId` 和 `__prefab.fileId` 在当前层登记。于是，从推荐行的表出发可以这样读，短字只是示意，不是真实文件标识：

```text
localID = ["右", "章"]             在推荐行的表中定位组件
propertyPath = ["style", "caption"]  从组件出发定位要写的字段
value = "双倍"                        写入普通值
```

[getTarget](../../engine/3.8.7engine/cocos/scene-graph/prefab/utils.ts#L137) 逐段查表。如果起点已经是右卡自己的表，就不应再多走一段“右”。排错时先确认表的根，再比路径；不要把这串地址当场景文件里的 `__id__`，更不是按名字执行 `find`。

## 根已经在场景里，为什么还要展开？

场景中可以先有一个代表实例的根。[createNodeWithPrefab](../../engine/3.8.7engine/cocos/scene-graph/prefab/utils.ts#L42) 保留根的父级、标志和 UUID，把模板内容实例化到这个已有对象上，再恢复这些信息。这样，其他对象先前认得的根不必被悄悄换掉。

沿 [expandPrefabInstanceNode](../../engine/3.8.7engine/cocos/scene-graph/prefab/utils.ts#L380) 看尚未展开的实例：填充根，建目标表，挂入额外孩子，移除指定组件，挂入额外组件，最后应用属性覆盖并标记已展开。显式递归时先处理孩子，再应用父层差异；[常用的嵌套入口](../../engine/3.8.7engine/cocos/scene-graph/prefab/utils.ts#L410)则遍历已记录的实例根，不能笼统说每次都递归扫描全场景。

右卡文字走[属性覆盖](../../engine/3.8.7engine/cocos/scene-graph/prefab/utils.ts#L269)：先取对象，再拆出字段路径末段，走到属性拥有者后写值。找不到目标或中间对象会跳过；数组下标和 `ValueType` 另有处理。榜单的 `featured` 走[引用覆盖](../../engine/3.8.7engine/cocos/scene-graph/prefab/utils.ts#L317)：解析写入方，必要时通过 `sourceInfo` 定位；再从目标实例表中解析奖章，把**对象本身**写给来源字段。[Scene._load](../../engine/3.8.7engine/cocos/scene-graph/scene.ts#L181) 把这一步放在展开之后，此时才有相应的实例对象可指。

## 实验：命中也可能改错卡

在本课目录运行[独立实验](src/main.ts)：

```powershell
deno run src/main.ts
```

```text
右：命中 true 左=普通 右=双倍 推荐指向右=true
左：命中 true 左=双倍 右=普通 推荐指向右=true
旧：命中 false 左=普通 右=普通 推荐指向右=true
```

三轮只换属性覆盖地址的第一段。第二轮地址有效但定位错误，第三轮地址过期；推荐引用用独立的地址，因此一直指向右卡。模型从建好的两层表开始，只写固定的两段属性路径，不模拟编辑器保存和完整展开过程。

## Web 复验与练习

在测试工程的推荐行中嵌入两份相同卡片，只覆盖右侧文案；由外部组件绑定右侧奖章并保存。预览时在建表、属性写入和引用赋值处分别看 `localID`、`propertyPath` 和实际对象。若某处断点没命中，先检查保存产物到底把差异记在哪一层，以及是否已经在 [Prefab.onLoaded](../../engine/3.8.7engine/cocos/scene-graph/prefab/prefab.ts#L209) 处理过。

**练习：** 右卡文字已经是“双倍”，点推荐入口却跳到左卡。有人打算把属性覆盖再执行一次，能解决吗？先在实验里把 `resolve(targets, ['右', '章'])` 的首段改为“左”，但保持第一轮文案地址不变。两份文字仍然正确，推荐指向右的断言却会失败。重复写字符串修不了对象引用；应该沿来源字段和目标实例表去查。

还有一种更容易漏掉的情况：组件位置没换，只把 `style.caption` 改成 `appearance.caption`。这次查表仍能找到原组件，走旧的中间字段却可能找不到拥有者。记录“第一段失败的位置”比只报一句“覆盖无效”更有用。

**面试题：** 把右卡的奖章删掉，再加一个同名同类型组件，能保证旧覆盖仍生效吗？不能。若局部标识改变，名字相同也接不上原地址。应在编辑器重新检查覆盖和引用，而不是手改序列化文件去碰运气。

推荐行只需要在当前榜单里找到两张卡。若把奖章引用交给跨场景的公会服务，离开榜单后它是否还有效？下一课把对象查找换成对象寿命问题。

---

[课程首页](../README.md) · [全部课次](../课程大纲.md) · [上一课：24 实例化](../s24_prefab_clone/README.md) · [下一课：26 常驻根](../s26_persistent_roots/README.md)
