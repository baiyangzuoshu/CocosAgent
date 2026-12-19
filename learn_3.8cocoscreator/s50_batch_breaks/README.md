# 第 50 课｜只加了一行调试代码，为什么一批奖章变成了三批？

> Creator 3.8.7 · Web ｜ 定位第一处分批、材质实例与观察副作用

同一张图集、同一个 Effect，三枚奖章本来一批。为了确认第二枚是否用了正确材质，你在刷新逻辑里打印 `silver.getMaterialInstance(0)`。颜色没变，索引没变，下一次检查却多了两个批次。调试代码不是只读的吗？

这节课不靠经验列一张“不能合批清单”。目标是拿到一对相邻提交，指出具体是哪一项比较成立，再设计只改变这一项的反例。这里默认三枚都是正常可绘制的 Simple Sprite，所有缓冲和贴图都有效。

## 第一步：别让探针改变被测对象

打开 [Renderer.getMaterialInstance](../../engine/3.8.7engine/cocos/misc/renderer.ts#L196)。它先检查共享材质；有共享材质、还没有实例时，会创建 `MaterialInstance` 并调用 `setMaterialInstance`。这一步会通知组件材质已改动。[UIRenderer._onMaterialModified](../../engine/3.8.7engine/cocos/2d/framework/ui-renderer.ts#L644) 标记 `passDirty`，待 [RenderData 刷新](../../engine/3.8.7engine/cocos/2d/renderer/render-data.ts#L462)后，记录的是实际参与绘制的材质。已存在实例时再取一次不会一直创建新对象。

如果只是观察，使用下面这段 Creator 脚本。它假设三个变量都是已初始化的 Sprite，并且材质已就绪：

```ts
const a = gold.getRenderMaterial(0);
const b = silver.getRenderMaterial(0);
const c = bronze.getRenderMaterial(0);
console.log(a === b, b === c, a === c);
```

[getRenderMaterial](../../engine/3.8.7engine/cocos/misc/renderer.ts#L249) 优先返回已有实例，否则取共享资源。若结果是 `false, false, true`，说明第一和第三枚仍共用对象，中间那枚用了不同对象。只看名字、Effect、参数值，甚至只比较共享资源，都不能回答这个问题。

## 第二步：只抓第一对不连续的提交

在 [commitComp 的条件判断](../../engine/3.8.7engine/cocos/2d/renderer/batcher-2d.ts#L453)下断点，停在 `autoMergeBatches` 之前。此时 `this._currMaterial` 还是上一段状态，`mat` 是新来的数据。跨过去再看，旧状态就被覆盖了。首次建立状态不算从已有批次拆开，先确认上一段确实累积了索引。

记录提交序号、节点标识、新旧 `dataHash`、材质是否严格相等与模板阶段。如果哈希变了，再回到 [updateHash](../../engine/3.8.7engine/cocos/2d/renderer/render-data.ts#L455) 分解缓冲编号、层、纹理哈希。纹理哈希来自[纹理对象创建时的标识](../../engine/3.8.7engine/cocos/asset/assets/texture-base.ts#L160)，并非图片内容的指纹。两张像素一样的独立纹理仍可能分开。

不要直接把层级面板当成日志：有 2D 排序组件且启用相应分支时，[记录队列会按 priority 排序](../../engine/3.8.7engine/cocos/2d/renderer/batcher-2d.ts#L881)。也不要用 `_currComponent` 冒充上一枚图标，它可能是整段开头的组件。保留每次进入的名称和原始数值，才找得到真正的相邻对。

## 第三步：日志没有差异，为什么还是分开了？

沿调用栈往外退一层。假设两次普通精灵的提交之间还有一次图形组件提交，而探针只记了普通精灵，那么日志里的两个邻居并不是真正的邻居。[commitModel](../../engine/3.8.7engine/cocos/2d/renderer/batcher-2d.ts#L599) 在已有普通状态时会先把前面的数据收起来。等第二枚精灵到来，上一段已经结束，再比这两枚的材质当然找不到问题。

把断点改到批次收尾函数，记下每次调用的来源和最终有没有生成非空范围。若调用来自一棵界面根的结束位置，还要先确认两枚图标是否真的属于同一棵根。排查的顺序是先证明它们有机会在同一段里，再问状态为什么不匹配。

## 实验：每次只替换中间一枚

在本课目录运行[独立实验](src/main.ts)：

```powershell
deno run src/main.ts
```

数字表示相邻的提交序号，冒号之后是分批的原因：

```text
只调色：1 批；无断点
同名实例：3 批；1→2:material 2→3:material
另一纹理：3 批；1→2:texture 2→3:texture
另一层：3 批；1→2:layer 2→3:layer
另一缓冲：3 批；1→2:buffer 2→3:buffer
切换模板：3 批；1→2:stage 2→3:stage
两个差异：3 批；1→2:texture+material 2→3:texture+material
两个零哈希：2 批；1→2:zero
```

第一行只改顶点调色的输入，不改材质对象。第二行用字段完全相同的新对象，进入和离开它各有一次边界。倒数第二行故意同时改纹理与材质；只修一项，批次仍不会下降。最后一行是特殊分支：两个哈希虽然相等，但新值为零仍要求收尾。

模型用可读键代替实际哈希，逐项列出所有差异；源码的逻辑或会短路。这里假设缓存材质已同步、每段都有有效索引。`stage` 组只隔离比较项，不包含真实 Mask 额外的清理和进出栈操作。

## 如何证明是调试代码造成的？

从同一个干净场景分别启动两次，先只读实际材质，再只对中间图标调用一次实例获取接口，等渲染数据刷新后复查。不要在已运行的第二组上删掉日志就宣布回退失败，实例可能已经留在组件上。若基线本来就不同，查自定义材质及 [Blend 状态不匹配时的实例化](../../engine/3.8.7engine/cocos/2d/framework/ui-renderer.ts#L605)。

**面试追问：** 为了合批直接修改共享材质好吗？要看需求。只想改一枚却改了全榜，是错误的优化。可以用顶点色表达的差异不必改共享参数。

**练习：** 第二枚和第三枚同时改用同一个新材质对象，其他不变。参考答案：两批。若给它们各自复制一份相同字段的对象，仍然三批；决定结果的是相邻提交实际持有的引用。

---

[课程首页](../README.md) · [全部课次](../课程大纲.md) · [上一课：49 相邻合批](../s49_sprite_batching/README.md) · [下一课：51 动态合图](../s51_dynamic_atlas/README.md)
