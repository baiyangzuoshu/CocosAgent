# 第 25 课｜Prefab 实例、属性覆盖与组件引用

Creator 2.4.15 · Web · Stage03<br>
[LevelUp L025 原课](https://notes.yoyoufun.cn/002-cocos/进阶课程/03_Runtime_Assets/L025-Prefab实例属性覆盖与组件引用.html) · [3.8.7 同课](../../learn_3.8cocoscreator/s25_prefab_overrides/README.md)

> **关键点**　本版同步会保留一组根字段，不能据此假定每个孩子的文字和颜色都会保留。

**本课目标：** 分析 `CommonButton` 三份实例的差异，区分应用、还原、解除关联与运行时赋值；验证内部组件绑定在模板变化后是否还可靠。

[源码精读](#reading) · [实验结果](#lab) · [练习](#practice) · [源码定位](#sources)

## 1. 买、卖、关闭三个按钮，为何没有一起变绿？

制作 `CommonButton`，包含 `Background/Sprite`、`Title/Label` 和 `CommonButtonView`。

模板大小 `240 × 80`，标题默认 `Button`，背景最初是蓝色。

在场景里放 `BuyButton`、`SellButton` 和 `CloseButton`，文字分别为“购买”“出售”“关闭”。

美术把公共背景换成绿色，购买变了，出售还是蓝的，关闭按钮的尺寸也和模板不一样。先查改的是模板还是场景中的一个实例。

![CommonButton 模板改绿后，逐个检查购买、出售、关闭三个实例。](../../docs/cocos-creator-levelup/25-24.svg)

## 2. 默认值和实例差异由谁合并？

Override 描述的是实例有意偏离默认值的部分。

假设三个标题都各自保留，仅 Sell 保留背景差异：理想的逐属性合并会保住这三个标题，Sell 以外都跟随模板变绿。

**这个推演有前提：编辑器确实保存了差异，且运行时按相应规则应用。**

先看 `PrefabInfo`：`root` 指实例根，`asset` 关联模板，`fileId` 标识模板内节点，根上的 `sync` 控制同步。

只读同版示例的场景记录，`asset` 的 UUID 对得上 `label.prefab.meta`，但 `sync` 是 false。

这说明“仍有关联”不能直接推导出本次加载会按模板重建。

`Scene._load` 触发批量初始化。遍历孩子时要允许子预制体同步，且 `prefabInfo.sync` 为真、根恰是这个孩子，才进入 `syncWithPrefab`。

它暂存根的名称、父级、身份、活动状态、位置等，以现有根为重定向目标做实例化，再写回保留字段。这里没有逐条保留每个子组件的文字和颜色。

所以三份实例不能直接套用“没覆盖就跟随”的公式。本课把 Buy 设成自动同步，Sell 和 Close 设成手动，Close 另有 64 的本地高度。

若 Buy 的标题只在场景子节点上改过，重建后它可能随模板恢复为 `Button`；若要保证标题长期反映业务，使用绑定接口再填入。

<a name="reading"></a>

### 源码精读：CommonButton 同步时，为什么能保住位置却丢掉购买文字？

**1. 先判断这个孩子到底同步不同步**<br>
[CCNode.js:1903–1911](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L1903-L1911)

```js
if (!dontSyncChildPrefab) {
    // sync child prefab
    let prefabInfo = child._prefab;
    if (prefabInfo && prefabInfo.sync && prefabInfo.root === child) {
        PrefabHelper.syncWithPrefab(child);
    }
    child._updateOrderOfArrival();
}
child._onBatchCreated(dontSyncChildPrefab);
```

外层允许同步、存在 Prefab 信息、`sync` 为真且当前孩子就是实例根，才进入同步。本题 Buy 满足条件，手动模式的 Sell 与 Close 不会仅因模板改绿就走这条路径。

**2. 区分根节点名称与子 Label 文案**<br>
[prefab-helper.js:69–81](../../engine/2.4.15engine/cocos2d/core/utils/prefab-helper.js#L69-L81)

```js
var _objFlags = node._objFlags;
var _parent = node._parent;
var _id = node._id;
var _name = node._name;
var _active = node._active;
var eulerAnglesX = node._eulerAngles.x;
var eulerAnglesY = node._eulerAngles.y;
var eulerAnglesZ = node._eulerAngles.z;
var _localZOrder = node._localZOrder;
var trs = node._trs;
var x = trs[0];
var y = trs[1];
var z = trs[2];
```

保存的是当前根的身份、父级、名称、活动状态、变换等。`_name` 是节点名，不是 Title 上的 `Label.string`。这份清单里也没有逐个记录孩子的颜色。

**3. 看重建的目标是谁**<br>
[prefab-helper.js:84–98](../../engine/2.4.15engine/cocos2d/core/utils/prefab-helper.js#L84-L98)

```js
cc.game._isCloning = true;
if (CC_SUPPORT_JIT) {
    _prefab.asset._doInstantiate(node);
}
else {
    // root in prefab asset is always synced
    var prefabRoot = _prefab.asset.data;

    // use node as the instantiated prefabRoot to make references to prefabRoot in prefab redirect to node
    prefabRoot._iN$t = node;

    // instantiate prefab and apply to node
    cc.instantiate._clone(prefabRoot, prefabRoot);
}
cc.game._isCloning = false;
```

支持 JIT 时直接把 `node` 交给创建函数；另一条路径通过 `_iN$t` 将模板根指向现有实例根。根仍是原来的对象，不代表孩子上的每个字段都保持旧值。

**4. 逐项对照恢复清单**<br>
[prefab-helper.js:101–111](../../engine/2.4.15engine/cocos2d/core/utils/prefab-helper.js#L101-L111)

```js
node._objFlags = _objFlags;
node._parent = _parent;
node._id = _id;
node._prefab = _prefab;
node._name = _name;
node._active = _active;
node._localZOrder = _localZOrder;
trs = node._trs;
trs[0] = x;
trs[1] = y;
trs[2] = z;
```

根的父级、ID、名称和位置被写回。于是 Buy 可以留在原位置，Title 却恢复为模板的 Button，背景也跟着变绿。不能从根字段的恢复推导出任意子组件都支持单独覆盖。

## 3. 保存到哪一端，是三个不同的选择

- **Apply** 从实例指向模板。只在确实应该推广时使用，否则活动页独有的字体、动画和尺寸可能蔓延到全项目。
- **Revert** 从模板恢复实例。检查是恢复一个字段还是整份内容，合法的本地差异也可能丢失。
- **Unlink** 让现有树不再跟随这份模板。它不是删除按钮，也不是每次遇到同步问题都应采用的修复。

这些词表示操作目的，实际按钮名称和粒度需在对应编辑器确认。预览中改 Label 是另一回事：那一行代码改了当前进程的组件，不会自动保存场景或资源。

## 4. 组件引用是可复用结构的一部分

把脚本的 `titleLabel` 与 `background` 分别绑到自己子树里的组件，不要指向某个特定商城场景的控制器。

让使用方把命令和展示数据传入 `bind(caption, onPress)`，重绑时替换旧回调。

运行时先核对两个引用都非空，再比较 `view.titleLabel === button.getChildByName('Title')!.getComponent(cc.Label)`。

两个按钮文字碰巧一样，不能证明连线正确。

把 `titleLabel` 重命名为 `captionLabel` 时，旧记录不会因为你理解这两个名字近似就自动迁移。

参考旧字段名读取分支涉及的 `formerlySerializedAs` 规则，检查项目采用的迁移方式。

它不能找回已删除的子组件，也不保证所有覆盖路径已更新；重开模板和引用它的场景逐一检查。版本合并时连同脚本、Prefab、场景和配套元数据一起检查，避免只接受外观变化。

## 5. PrefabOverrideLab：做四次受控操作

在独立工程里通过编辑器建立上述三份实例。在模板把底色改成绿，重开场景比较自动与手动两组。再按当前编辑器提供的粒度还原 Sell，记录是否连标题一起恢复。

将 Buy 的高度改到 100，确认是通用需求后把高度纳入模板；若只能整份应用，先清掉不应推广的特例。对照手动组是否需要主动更新。

最后一轮只在运行中把 Buy 的标题改成“运行时文字”。停止预览并重开，比较标题、底色和高度，再对一份试验副本测试解除关联。不要直接改内部 ID 或资源文件。

<a name="lab"></a>

在本课目录运行[独立实验](src/main.ts)：

```powershell
deno run src/main.ts
```

**模型结果**　只看模板改绿后的第一次结果

| 实例 | 标题 | 背景 | 高度 |
| --- | --- | --- | --- |
| 购买 | Button | 绿 | 80 |
| 出售 | 出售 | 蓝 | 80 |
| 关闭 | 关闭 | 蓝 | 64 |

<details>
<summary>展开完整运行日志</summary>

```text
改模板 Button/绿/80 出售/蓝/80 关闭/蓝/64
还原出售 Button/绿/80 Button/绿/80 关闭/蓝/64
应用高度 Button/绿/100 Button/绿/80 关闭/蓝/64
预览 运行时文字/绿/100 Button/绿/80 关闭/蓝/64
重开 Button/绿/100 Button/绿/80 关闭/蓝/64
```

</details>

**日志读法：** 模型在每次打开时只重建自动组，“还原出售”单独让 Sell 做一次整份恢复，仍保持手动模式。

`Button/绿/80` 是标题、背景和高度；这与只保留蓝色差异的逐属性方案不是同一行为。`view.titleLabel` 必须指向重建后本实例的新 Label。

这里模拟的是给定同步条件，不是编辑器菜单的实际执行记录。

<a name="practice"></a>

## 6. 练习

1. **概念：** 春节页应用特例后几十个按钮都改变了，应该逐个还原实例吗？
2. **设计：** 商城显示价格和购买，仓库显示数量和使用，奖励预览显示概率且无按钮。哪些内容适合共用模板？
3. **排错：** 宽度从 200 调到 260，20 份里只有 12 份变化。先比较什么？

<details>
<summary>展开参考答案</summary>

1. 先查模板差异。若公共默认值已被污染，应先找回正确的公共版本，再把节日变化留在活动实例或专用模板里。还原到错误模板只会扩大影响。

2. 图标、标题、通用排版可放公共模板；少量样式差异留在实例，价格、数量、概率及命令从业务注入。若无按钮页的布局和交互长期不同，拆成独立变体比保留大量例外更清楚。

3. 不要删除重建；先比较一份正常和一份异常的保存数据。

   检查关联是否仍在、实例根和同步模式、模板是否正确保存并完成导入、手动组是否已更新、组件字段和实际尺寸写入者，最后排除 Layout 或脚本进场后改写。

</details>

<a name="sources"></a>

## 源码定位

<details>
<summary>按讲解顺序查阅 · 10 处源码与工程样本</summary>

**2. 默认值和实例差异由谁合并？**

- PrefabInfo　[prefab-helper.js:27](../../engine/2.4.15engine/cocos2d/core/utils/prefab-helper.js#L27)
- 同版示例的场景记录　[helloworld.fire:564](../../2.4NewProject/assets/Scene/helloworld.fire#L564)
- label.prefab.meta　[label.prefab.meta:3](../../2.4NewProject/assets/BundleMain/label.prefab.meta#L3)
- Scene._load　[CCScene.js:62](../../engine/2.4.15engine/cocos2d/core/CCScene.js#L62)
- 遍历孩子时　[CCNode.js:1903](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L1903)
- syncWithPrefab　[prefab-helper.js:50](../../engine/2.4.15engine/cocos2d/core/utils/prefab-helper.js#L50)
- 暂存根的名称、父级、身份、活动状态、位置等　[prefab-helper.js:69](../../engine/2.4.15engine/cocos2d/core/utils/prefab-helper.js#L69)
- 现有根为重定向目标　[prefab-helper.js:85](../../engine/2.4.15engine/cocos2d/core/utils/prefab-helper.js#L85)
- 写回保留字段　[prefab-helper.js:101](../../engine/2.4.15engine/cocos2d/core/utils/prefab-helper.js#L101)

**4. 组件引用是可复用结构的一部分**

- 旧字段名读取分支　[deserialize-editor.js:465](../../engine/2.4.15engine/cocos2d/core/platform/deserialize-editor.js#L465)

</details>

## 本课小结

同步外观、恢复引用和注入运行数据是不同职责。下一课让场景切换，检验一份被服务持有的按钮引用还能用多久。

---

[上一课：24 实例化](../s24_instantiate_graph/README.md)　·　[下一课：26 常驻与退出](../s26_scene_subscriptions/README.md)

[课程首页](../README.md)　·　[全部课次](../课程大纲.md)
