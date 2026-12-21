# 第 25 课｜Prefab 实例、属性覆盖与组件引用

Creator 3.8.7 · Web · Stage03<br>
[LevelUp L025 原课](https://notes.yoyoufun.cn/002-cocos/进阶课程/03_Runtime_Assets/L025-Prefab实例属性覆盖与组件引用.html) · [2.4.15 同课](../../learn_2.4cocoscreator/s25_prefab_sync/README.md)

> **关键点**　模板默认值和实例差异分别保存。属性路径决定改哪个值，对象标识决定引用接到哪份实例。

**本课目标：** 分析 `CommonButton` 三份实例的差异，区分应用、还原、解除关联与运行时赋值；验证内部组件绑定在模板变化后是否还可靠。

[源码精读](#reading) · [实验结果](#lab) · [练习](#practice) · [源码定位](#sources)

## 1. 买、卖、关闭三个按钮，为何没有一起变绿？

制作 `CommonButton`，包含 `Background/Sprite`、`Title/Label` 和 `CommonButtonView`。

模板大小 `240 × 80`，标题默认 `Button`，背景最初是蓝色。

在场景里放 `BuyButton`、`SellButton` 和 `CloseButton`，文字分别为“购买”“出售”“关闭”。

美术把公共背景换成绿色，购买变了，出售还是蓝的，关闭按钮的尺寸也和模板不一样。先查改的是模板还是场景中的一个实例。

![CommonButton 模板改绿后，逐个检查购买、出售、关闭三个实例。](../../docs/cocos-creator-levelup/25-38.svg)

## 2. 默认值和实例差异由谁合并？

Override 描述的是实例有意偏离默认值的部分。

假设三个标题都各自保留，仅 Sell 保留背景差异：理想的逐属性合并会保住这三个标题，Sell 以外都跟随模板变绿。

**这个推演有前提：编辑器确实保存了差异，且运行时按相应规则应用。**

3.8.7 要沿实例差异表查，不用单个同步开关解释。看 `PrefabInfo` 的 `asset`、`fileId`、`instance`，再看 `PrefabInstance`。

每个实例有自己的差异记录。同一模板在不同位置的 `Title` 可以有相同的模板内标识，仍须定位到具体哪次实例化。

场景初始化先展开嵌套实例。`expandPrefabInstanceNode` 构造模板内容，生成目标表，按顺序处理新增节点、移除组件、新增组件，再应用属性覆盖。

建表时，嵌套实例可以有自己的子表；按 localID 查对象和按 propertyPath 找字段是两步。把 Sell 的底色改回蓝，只影响这次实例对应的背景字段。

**文案正确，为什么点击仍作用在另一份按钮上？** 数值覆盖不能替你修复组件绑定。场景展开后还要应用目标引用覆盖，它写入的是找到的对象本身，而不是某个属性值。

排错时分别核对写入方、目标所在实例及其局部标识。

<a name="reading"></a>

### 源码精读：为什么只有 Sell 保留蓝色，点击引用却还可能接错？

**1. 先定位这份实例中的对象**<br>
[utils.ts:265–278](../../engine/3.8.7engine/cocos/scene-graph/prefab/utils.ts#L265-L278)

```ts
for (let i = 0; i < propertyOverrides.length; i++) {
    const propOverride = propertyOverrides[i];
    if (propOverride && propOverride.targetInfo) {
        const targetInfo = propOverride.targetInfo;
        target = getTarget(targetInfo.localID, targetMap);
        if (!target) {
            // Can't find target
            continue;
        }

        let targetPropOwner: any = target;
        const propertyPath = propOverride.propertyPath.slice();
        if (propertyPath.length > 0) {
            const targetPropName = propertyPath.pop();
```

把 `localID` 交给这次展开的 `targetMap`。找不到对象就跳过这条差异；找到后才复制 `propertyPath` 并取出最后的属性名。相同模板标识不能代替实例上下文。

**2. 沿剩余路径找真正持有属性的对象**<br>
[utils.ts:283–293](../../engine/3.8.7engine/cocos/scene-graph/prefab/utils.ts#L283-L293)

```ts
for (let i = 0; i < propertyPath.length; i++) {
    const propName = propertyPath[i];
    targetPropOwner = targetPropOwner[propName];
    if (!targetPropOwner) {
        break;
    }
}

if (!targetPropOwner) {
    continue;
}
```

每一步都从上一步结果继续取字段。若模板改动后中间对象不再存在，这条覆盖就不能落到原位置。只检查末端名字是否还叫颜色，并不足以确认目标。

**3. 看颜色与普通字段怎样落值**<br>
[utils.ts:295–309](../../engine/3.8.7engine/cocos/scene-graph/prefab/utils.ts#L295-L309)

```ts
if (Array.isArray(targetPropOwner)) {
    // if set element of a array, the length of a array must has been defined.
    if (targetPropName === 'length') {
        targetPropOwner[targetPropName] = propOverride.value;
    } else {
        const index = Number.parseInt(targetPropName);
        if (Number.isInteger(index) && index < targetPropOwner.length) {
            targetPropOwner[targetPropName] = propOverride.value;
        }
    }
} else if (targetPropOwner[targetPropName] instanceof ValueType) {
    targetPropOwner[targetPropName].set(propOverride.value);
} else {
    targetPropOwner[targetPropName] = propOverride.value;
}
```

数组先检查长度或有效下标；值类型用原对象的 `set` 接收新值，其他普通字段直接赋值。Sell 有蓝色覆盖才会在模板绿的基础上改回蓝；Buy 没有这条覆盖，就沿用绿。

**4. 组件引用要查目标所属实例的表**<br>
[utils.ts:343–352](../../engine/3.8.7engine/cocos/scene-graph/prefab/utils.ts#L343-L352)

```ts
const targetAsNode = targetOverride.target as Node;
const targetInstance = targetAsNode?.prefab?.instance;
if (!targetInstance || !targetInstance.targetMap) {
    continue;
}
target = getTarget(targetInfo.localID, targetInstance.targetMap);
if (!target) {
    // Can't find target
    continue;
}
```

目标节点的 `prefab.instance` 提供另一份查找上下文。若误指向 Buy 的表，即使 Title 的局部标识一样，也可能取到 Buy 的组件。

**5. 最后写入的是对象本身**<br>
[utils.ts:362–375](../../engine/3.8.7engine/cocos/scene-graph/prefab/utils.ts#L362-L375)

```ts
    for (let i = 0; i < propertyPath.length; i++) {
        const propName = propertyPath[i];
        targetPropOwner = targetPropOwner[propName];
        if (!targetPropOwner) {
            break;
        }
    }

    if (!targetPropOwner) {
        continue;
    }

    targetPropOwner[targetPropName] = target;
}
```

沿来源一侧的字段路径找到持有者后，右侧用的是刚查出的 `target`，不是上一段属性差异里的 `value`。所以测试时要对比引用身份，不能只读按钮文案。

## 3. 保存到哪一端，是三个不同的选择

- **Apply** 从实例指向模板。只在确实应该推广时使用，否则活动页独有的字体、动画和尺寸可能蔓延到全项目。
- **Revert** 从模板恢复实例。检查是恢复一个字段还是整份内容，合法的本地差异也可能丢失。
- **Unlink** 让现有树不再跟随这份模板。它不是删除按钮，也不是每次遇到同步问题都应采用的修复。

这些词表示操作目的，实际按钮名称和粒度需在对应编辑器确认。预览中改 Label 是另一回事：那一行代码改了当前进程的组件，不会自动保存场景或资源。

## 4. 组件引用是可复用结构的一部分

把脚本的 `titleLabel` 与 `background` 分别绑到自己子树里的组件，不要指向某个特定商城场景的控制器。

让使用方把命令和展示数据传入 `bind(caption, onPress)`，重绑时替换旧回调。

运行时先核对两个引用都非空，再比较 `view.titleLabel === button.getChildByName('Title')!.getComponent(Label)`。

两个按钮文字碰巧一样，不能证明连线正确。

把 `titleLabel` 重命名为 `captionLabel` 时，旧记录不会因为你理解这两个名字近似就自动迁移。

参考动态读取旧字段名涉及的 `formerlySerializedAs` 规则，检查项目采用的迁移方式。

它不能找回已删除的子组件，也不保证所有覆盖路径已更新；重开模板和引用它的场景逐一检查。版本合并时连同脚本、Prefab、场景和配套元数据一起检查，避免只接受外观变化。

## 5. PrefabOverrideLab：做四次受控操作

在独立工程里通过编辑器建立上述三份实例。先确保 Sell 确实保存了蓝色差异。

若模板原来就是蓝色，重新点一次蓝色可能不会产生任何覆盖；可先把模板基线改为另一种颜色，再为 Sell 单独选蓝，确认差异。把模板背景改绿，再只还原 Sell 的颜色。

接着将 Buy 的高度改为 100，确认可以推广后将该变化应用到模板；核对 Close 的本地高度 64 是否保留。

最后一轮只在运行中把 Buy 的标题改成“运行时文字”。停止预览并重开，比较标题、底色和高度，再对一份试验副本测试解除关联。不要直接改内部 ID 或资源文件。

<a name="lab"></a>

在本课目录运行[独立实验](src/main.ts)：

```powershell
deno run src/main.ts
```

**模型结果**　只看模板改绿后的第一次结果

| 实例 | 标题 | 背景 | 高度 |
| --- | --- | --- | --- |
| 购买 | 购买 | 绿 | 80 |
| 出售 | 出售 | 蓝 | 80 |
| 关闭 | 关闭 | 绿 | 64 |

<details>
<summary>展开完整运行日志</summary>

```text
改模板 购买/绿/80 出售/蓝/80 关闭/绿/64
还原出售 购买/绿/80 出售/绿/80 关闭/绿/64
应用高度 购买/绿/100 出售/绿/100 关闭/绿/64
预览 运行时文字/绿/100 出售/绿/100 关闭/绿/64
重开 购买/绿/100 出售/绿/100 关闭/绿/64
```

</details>

模型每次展开都从新模板开始，按实例应用少量普通字段，`view.titleLabel` 简化为对本次实例属性对象的引用。

每组输出按 Buy、Sell、Close 排列，列内是标题、背景、高度。Sell 的蓝色被还原后重新跟随绿，Close 仍保留自己的高度。

模型不执行真实资源保存、复杂属性寻址、嵌套增删或编辑器 Undo。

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

   检查模板是否正确保存并完成导入、实例是否保持关联、8 份差异中是否有宽度覆盖、目标和属性路径是否仍有效，再比较激活前后尺寸，排除 Widget、Layout 或脚本再次写入。

</details>

<a name="sources"></a>

## 源码定位

<details>
<summary>按讲解顺序查阅 · 9 处源码</summary>

**2. 默认值和实例差异由谁合并？**

- PrefabInfo　[prefab-info.ts:219](../../engine/3.8.7engine/cocos/scene-graph/prefab/prefab-info.ts#L219)
- PrefabInstance　[prefab-info.ts:150](../../engine/3.8.7engine/cocos/scene-graph/prefab/prefab-info.ts#L150)
- 场景初始化　[scene.ts:181](../../engine/3.8.7engine/cocos/scene-graph/scene.ts#L181)
- expandPrefabInstanceNode　[utils.ts:380](../../engine/3.8.7engine/cocos/scene-graph/prefab/utils.ts#L380)
- 建表时　[utils.ts:104](../../engine/3.8.7engine/cocos/scene-graph/prefab/utils.ts#L104)
- 按 localID 查对象　[utils.ts:137](../../engine/3.8.7engine/cocos/scene-graph/prefab/utils.ts#L137)
- 按 propertyPath 找字段　[utils.ts:259](../../engine/3.8.7engine/cocos/scene-graph/prefab/utils.ts#L259)
- 应用目标引用覆盖　[utils.ts:317](../../engine/3.8.7engine/cocos/scene-graph/prefab/utils.ts#L317)

**4. 组件引用是可复用结构的一部分**

- 动态读取旧字段名　[deserialize-dynamic.ts:123](../../engine/3.8.7engine/cocos/serialization/deserialize-dynamic.ts#L123)

</details>

## 本课小结

同步外观、恢复引用和注入运行数据是不同职责。下一课让场景切换，检验一份被服务持有的按钮引用还能用多久。

---

[上一课：24 实例化](../s24_prefab_clone/README.md)　·　[下一课：26 常驻与退出](../s26_persistent_roots/README.md)

[课程首页](../README.md)　·　[全部课次](../课程大纲.md)
