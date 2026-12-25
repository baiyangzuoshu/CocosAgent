# 第 22 课｜Scene 和 Prefab 的序列化数据如何还原成运行时对象

Creator 3.8.7 · Web · Stage03<br>
[LevelUp L022 原课](https://notes.yoyoufun.cn/002-cocos/进阶课程/03_Runtime_Assets/L022-Scene和Prefab序列化数据如何还原成运行时对象.html) · [2.4.15 同课](../../learn_2.4cocoscreator/s22_scene_records/README.md)

> **关键点**　同一模板的两份实例各自恢复内部组件引用；它们可以共享图片资源，而不共享商品名称和脚本状态。

**本课目标：** 用商城商品 `ShopItem` 区分文件、资源和实例，追踪 Inspector 中三条组件引用的恢复过程，并检验“对象已创建”和“脚本已运行”是否同时成立。

[源码精读](#reading) · [实验结果](#lab) · [练习](#practice) · [源码定位](#sources)

## 1. 只拖过一次属性，为什么两份商品都有图标和价格？

在编辑器中为 `ShopItem` 添加四个孩子：`Icon` 上放 Sprite，`Name` 和 `Price` 各放一个 Label，`BuyButton` 上放 Button。

根脚本 `ShopItemView` 的 `icon`、`nameLabel` 和 `priceLabel` 分别绑定前三个组件。把整棵子树保存成 `ShopItem.prefab`。

下次打开商城，业务代码没有重新查找任何子节点，怎么就能让一份显示 Potion，另一份显示 Sword？

![两份独立的 ShopItem 有自己的脚本和 Label，却指向同一张图片。](../../docs/cocos-creator-levelup/22.svg)

先区分三样东西。磁盘上的 `.scene` 和 `.prefab` 保存结构化描述。加载得到的场景资源或模板资源有类型和字段。真正显示在商城中的两行，则各有节点、脚本和组件。

把一份模板加载两次和用同一模板做两个实例，不是同一个实验。

## 2. 保存的是值和连线，不是下次运行时的地址

序列化把可持久化的值、类型和关系写成记录。组件的 `node` 又指回所属节点，直接把引用展开成嵌套对象会遇到环。

同文件里的对象可以用记录号定位；图片等外部依赖要靠另一套资源身份。反序列化要构造相应类，再恢复普通字段与引用。

只执行 `JSON.parse` 得到的短记录不会自己获得 `getComponent` 方法。

在快照的 `scene-2d.scene` 中，从零数最外层记录：`SceneAsset` 的 `scene` 指向 1，场景首个孩子指向 2，2 的组件指向 5，第 5 项的 node 又指回 2。

换到 `Button.prefab`，第 0 项换成 `cc.Prefab`，`data` 指向本文件的 1 号节点。不能把两个文件中相同的编号当成同一实例。

从 `deserialize` 选动态分支：从根进入，按类型构造后立刻登记，再填属性。遇到内部索引时先查表，没有才递归构造。

因此走到 `2 → 5 → 2` 的最后一步时，即使 2 还没填完，也能认回它。若登记放在递归之后，回指就会重复构造。

编译格式采用单独的实例与引用解析流程，不能假设所有 Web 包都会命中动态分支。

<a name="reading"></a>

### 源码精读：从节点 2 走到组件 5，再回到 2，为什么不会无限递归？

**1. 动态分支先选根**<br>
[deserialize-dynamic.ts:451–457](../../engine/3.8.7engine/cocos/serialization/deserialize-dynamic.ts#L451-L457)

```ts
const serializedRootObject = Array.isArray(jsonObj) ? jsonObj[0] : jsonObj;

if (EDITOR || TEST) {
    this.deserializedData = this._deserializeObject(serializedRootObject, 0, this.deserializedList, `${0}`);
} else {
    this.deserializedData = this._deserializeObject(serializedRootObject, 0);
}
```

数组输入从第 0 项进入，而不是先把每一项依次构造完。`scene-2d.scene` 的根是 SceneAsset；换成 Button 模板，同一个 0 指的却是 Prefab。

**2. 在填充属性之前登记对象**<br>
[deserialize-dynamic.ts:551–563](../../engine/3.8.7engine/cocos/serialization/deserialize-dynamic.ts#L551-L563)

```ts
const createObject = (constructor: deserialize.SerializableClassConstructor): Record<string, unknown> => {
    // eslint-disable-next-line new-cap
    const obj = new constructor() as Record<string, unknown>;
    if (globalIndex >= 0) {
        this.deserializedList[globalIndex] = obj;
    }
    return obj;
};

if (!(EDITOR && js.isChildClassOf(klass, cclegacy.Component))) {
    const obj = createObject(klass);
    this._deserializeInto(value, obj, klass);
    return obj;
```

`createObject` 构造对象后立即按非负 `globalIndex` 登记。接着才由 `_deserializeInto` 填字段。节点 2 还没完成，表里就已经有可以被其他对象引用的 2。

**3. 把 2、5、2 依次代入查表**<br>
[deserialize-dynamic.ts:687–701](../../engine/3.8.7engine/cocos/serialization/deserialize-dynamic.ts#L687-L701)

```ts
const id = (serializedField as Partial<SerializedObjectReference>).__id__;
if (typeof id === 'number') {
    const field = this.deserializedList[id];
    if (field) {
        obj[propName] = field;
    } else {
        // TODO: assertion
        const source = (this._serializedData as SerializedObject[])[id];
        if (EDITOR || TEST) {
            obj[propName] = this._deserializeObject(source, id, obj, propName);
        } else {
            obj[propName] = this._deserializeObject(source, id, undefined, propName);
        }
        this._onDereferenced?.(this.deserializedList, id, obj, propName);
    }
```

从 2 找到尚未构造的 5，进入下半段递归；5 的 `node` 指回 2 时，命中已有对象，直接赋值。这个复用发生在本次还原的对象表里，不表示 Potion 与 Sword 共用一份脚本。

## 3. 从资源进入运行时的两条路径

- **场景**：`director.loadScene` 找到 Bundle，`Bundle.loadScene` 委托资源系统还原场景与依赖。

  `runSceneImmediate` 从 `SceneAsset` 取得 `Scene`；`Scene._load` 首次初始化先展开嵌套预制体并应用引用覆盖，之后才由 Director 激活新场景。

- **预制体**：`Prefab` 是 Asset 的子类，`data` 指向模板根。

  `instantiate` 遇到它会走 `Prefab._instantiate`，返回可挂载的节点而不是另一份模板资产。

  迁移到 3.8.7 时，`director`、`Prefab`、`instantiate` 都从 `cc` 模块导入。

`ShopItemView.icon` 应当指向**本次实例**的 Sprite，而 Sprite 持有的 SpriteFrame 可以来自同一份外部资源。

比较两个非空帧是否相等，不能替代比较两个组件是否独立。

挂接后检查层级活动，因此即使 `instantiate` 已返回，组件也不必完成 `onLoad`、`onEnable` 和 `start`。

先填商品数据再挂入，避免在父级赋值期间触发的回调读到旧值。

## 4. SerializationLab：验证两份商品

在独立工程新建 `SerializationLab` 场景。

只用编辑器保存预制体，在 Canvas 上的 `LabController` 中声明模板属性 `shopItemPrefab`，拖入资源。

下面是 `start` 内的项目片段，`ShopItemView` 为已导入的业务类，字段按前述类型声明并已绑定：

<details>
<summary>展开工程脚本 · TypeScript（10 行）</summary>

```ts
for (const [index, product] of ['Potion', 'Sword'].entries()) {
    const row = instantiate(this.shopItemPrefab);
    row.name = index === 0 ? 'ShopItem-A' : 'ShopItem-B';
    row.setPosition(index === 0 ? -180 : 180, 0);
    const view = row.getComponent(ShopItemView)!;
    view.nameLabel.string = product;
    console.log(row.name, row.activeInHierarchy, view.icon.node.parent === row,
        view.nameLabel.node.parent === row, view.priceLabel.node.parent === row);
    this.node.addChild(row);
}
```

</details>

首轮把两份都挂到活动 Canvas，观察两边文案并分别打印组件身份。第二轮让 B 先挂在一个未激活容器下，记录挂入前后、`onLoad`、`start`，然后启用容器。

预期 B 先有内部引用，稍后才进入加载阶段。还要逐项比对组件的具体节点名，两个 Label 同属一个父级也可能绑反。

<a name="lab"></a>

在本课目录运行[独立实验](src/main.ts)：

```powershell
deno run src/main.ts
```

**模型结果**　两份模板实例

| 实例 | 本地 x | 标题 | 初次激活 |
| --- | --- | --- | --- |
| A | −180 | Potion | 是 |
| B | 180 | Sword | 否 |

<details>
<summary>展开完整运行日志</summary>

```text
递归构造 7 复用 4
ShopItem-A -180 Potion 内部绑定 true/true/true
ShopItem-B 180 Sword 内部绑定 true/true/true
独立节点 true 独立脚本 true 共享帧 true
已激活 Potion
父级启用后 Potion,Sword
```

</details>

**日志读法：** 第一行的 4 次复用包括脚本回指根一次，以及后续沿子项再次遇到三个已创建的组件。这里先访问 `view` 再访问孩子；引用相等性比查表次数更重要。

模型把叶节点和其组件压成一项，另用一张映射表克隆模板；末两行只模拟第二轮的激活资格，不实现真实生命周期或从磁盘读取工程。

## 5. 出故障时，沿哪条线查？

若线上更新后出现 Missing Script，先核对类与资源包版本。

非编辑器资源反序列化传入 `safeFindClass`，查类失败会报告并返回 `undefined`；这条动态路径返回 null。

不要把编辑器里的占位脚本当成 Web 必然行为。检查脚本是否可编译、类型是否注册、脚本和 `.meta` 是否配套，再检查预制体是否保存了正确的脚本。

不要手改文件中的类型或索引。

<a name="practice"></a>

## 练习

1. **概念：** 资源已加载就有一行商品了吗？

2. **应用：** `Enemy` 有 `Body/Sprite` 和 `HpBar/ProgressBar`，创建 100 个会怎样？

3. **排错：** 预览时 `nameLabel` 为空怎么办？

<details>
<summary>展开参考答案</summary>

1. 加载的是模板；业务还要创建实例并挂入可激活的树。构造函数也不是读取所有 Inspector 字段的可靠时刻。

2. 100 份根、控制器、各自的 Body 和 HpBar；改一个进度不应改变另一个。相同纹理可共享，直接改共享材质则可能波及其他敌人。

3. 按顺序核对控制器绑定的 Prefab、运行时选中的包与版本、脚本是否挂在根上、字段是否仍参与序列化、Inspector 拖的是不是 Name 上的 Label、是否保存并重新导入，最后在挂入前与 `onLoad` 后各检查一次，排除业务代码清空了字段。

</details>

<a name="sources"></a>

## 源码定位

<details>
<summary>按讲解顺序查阅 · 19 处源码</summary>

**2. 保存的是值和连线，不是下次运行时的地址**

- scene-2d.scene　[scene-2d.scene:3](../../engine/3.8.7engine/editor/assets/default_file_content/scene/scene-2d.scene#L3)
- 第 5 项的 node　[scene-2d.scene:171](../../engine/3.8.7engine/editor/assets/default_file_content/scene/scene-2d.scene#L171)
- Button.prefab　[Button.prefab:3](../../engine/3.8.7engine/editor/assets/default_prefab/ui/Button.prefab#L3)
- deserialize　[deserialize.ts:938](../../engine/3.8.7engine/cocos/serialization/deserialize.ts#L938)
- 从根进入　[deserialize-dynamic.ts:451](../../engine/3.8.7engine/cocos/serialization/deserialize-dynamic.ts#L451)
- 按类型构造后立刻登记　[deserialize-dynamic.ts:540](../../engine/3.8.7engine/cocos/serialization/deserialize-dynamic.ts#L540)
- 内部索引　[deserialize-dynamic.ts:687](../../engine/3.8.7engine/cocos/serialization/deserialize-dynamic.ts#L687)

**3. 从资源进入运行时的两条路径**

- 找到 Bundle　[director.ts:525](../../engine/3.8.7engine/cocos/game/director.ts#L525)
- Bundle.loadScene　[bundle.ts:470](../../engine/3.8.7engine/cocos/asset/asset-manager/bundle.ts#L470)
- runSceneImmediate　[director.ts:399](../../engine/3.8.7engine/cocos/game/director.ts#L399)
- Scene._load　[scene.ts:175](../../engine/3.8.7engine/cocos/scene-graph/scene.ts#L175)
- 激活新场景　[director.ts:480](../../engine/3.8.7engine/cocos/game/director.ts#L480)
- Asset 的子类　[prefab.ts:75](../../engine/3.8.7engine/cocos/scene-graph/prefab/prefab.ts#L75)
- instantiate　[instantiate.ts:125](../../engine/3.8.7engine/cocos/serialization/instantiate.ts#L125)
- Prefab._instantiate　[prefab.ts:168](../../engine/3.8.7engine/cocos/scene-graph/prefab/prefab.ts#L168)
- 挂接后检查层级活动　[node.ts:1487](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L1487)

**5. 出故障时，沿哪条线查？**

- 非编辑器资源反序列化　[deserialize.ts:56](../../engine/3.8.7engine/cocos/asset/asset-manager/deserialize.ts#L56)
- safeFindClass　[missing-script.ts:53](../../engine/3.8.7engine/cocos/misc/missing-script.ts#L53)
- 动态路径返回 null　[deserialize-dynamic.ts:542](../../engine/3.8.7engine/cocos/serialization/deserialize-dynamic.ts#L542)

</details>

## 本课小结

内部关系要在本份实例中重建，外部依赖则可能共享。下一课追踪 `Icon` 使用的图片，弄清楚它移动目录后为什么仍能被找到。

---

[上一课：21 主循环复盘](../s21_loop_lab/README.md)　·　[下一课：23 资源身份](../s23_asset_identity/README.md)

[课程首页](../README.md)　·　[全部课次](../课程大纲.md)
