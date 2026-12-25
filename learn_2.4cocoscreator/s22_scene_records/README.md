# 第 22 课｜Scene 和 Prefab 的序列化数据如何还原成运行时对象

Creator 2.4.15 · Web · Stage03<br>
[LevelUp L022 原课](https://notes.yoyoufun.cn/002-cocos/进阶课程/03_Runtime_Assets/L022-Scene和Prefab序列化数据如何还原成运行时对象.html) · [3.8.7 同课](../../learn_3.8cocoscreator/s22_scene_deserialization/README.md)

> **关键点**　同一模板的两份实例各自恢复内部组件引用；它们可以共享图片资源，而不共享商品名称和脚本状态。

**本课目标：** 用商城商品 `ShopItem` 区分文件、资源和实例，追踪 Inspector 中三条组件引用的恢复过程，并检验“对象已创建”和“脚本已运行”是否同时成立。

[源码精读](#reading) · [实验结果](#lab) · [练习](#practice) · [源码定位](#sources)

## 1. 只拖过一次属性，为什么两份商品都有图标和价格？

在编辑器中为 `ShopItem` 添加四个孩子：`Icon` 上放 Sprite，`Name` 和 `Price` 各放一个 Label，`BuyButton` 上放 Button。

根脚本 `ShopItemView` 的 `icon`、`nameLabel` 和 `priceLabel` 分别绑定前三个组件。把整棵子树保存成 `ShopItem.prefab`。

下次打开商城，业务代码没有重新查找任何子节点，怎么就能让一份显示 Potion，另一份显示 Sword？

![两份独立的 ShopItem 有自己的脚本和 Label，却指向同一张图片。](../../docs/cocos-creator-levelup/22.svg)

先区分三样东西。磁盘上的 `.fire` 和 `.prefab` 保存结构化描述。加载得到的场景资源或模板资源有类型和字段。真正显示在商城中的两行，则各有节点、脚本和组件。

把一份模板加载两次和用同一模板做两个实例，不是同一个实验。

## 2. 保存的是值和连线，不是下次运行时的地址

序列化把可持久化的值、类型和关系写成记录。组件的 `node` 又指回所属节点，直接把引用展开成嵌套对象会遇到环。

同文件里的对象可以用记录号定位；图片等外部依赖要靠另一套资源身份。反序列化要构造相应类，再恢复普通字段与引用。

只执行 `JSON.parse` 得到的短记录不会自己获得 `getComponent` 方法。

本仓库有个可只读复核的例子。`helloworld.fire` 的第 0 项是 `cc.SceneAsset`，`scene.__id__` 为 1。

按**最外层数组从零计数**，节点 10 的组件指向 11，脚本 14 的 label 也指向 11，Label 的 node 又回到 10。三处不是三份 Label。

打开另一个文件 `label.prefab`，`data` 指向它自己的 1 号节点；跨文件不能沿用旧索引。

跟读未编译数据的外层循环：依序按类型查类、构造，再恢复字段。

遇到内部引用，14 指向 11 时可以直接写；10 指向 11 时目标还没建立，于是先登记拥有者、字段和目标下标，遍历后再回填。

构建分支采用编译格式，实例和引用表由另一实现解析，不能用编辑器文本猜测线上字节布局。

<a name="reading"></a>

### 源码精读：节点 10 和脚本 14 怎么拿到同一个 Label 11？

**1. 先给最外层的每条记录留位置**<br>
[deserialize-editor.js:155–171](../../engine/2.4.15engine/cocos2d/core/platform/deserialize-editor.js#L155-L171)

```js
prototype.deserialize = function (jsonObj) {
    if (Array.isArray(jsonObj)) {
        var jsonArray = jsonObj;
        var refCount = jsonArray.length;
        this.deserializedList.length = refCount;
        // deserialize
        for (var i = 0; i < refCount; i++) {
            if (jsonArray[i]) {
                if (CC_EDITOR || CC_TEST) {
                    this.deserializedList[i] = this._deserializeObject(jsonArray[i], this.deserializedList, '' + i);
                }
                else {
                    this.deserializedList[i] = this._deserializeObject(jsonArray[i]);
                }
            }
        }
        this.deserializedData = refCount > 0 ? this.deserializedList[0] : [];
```

这是未编译数据的读取路径。数组长度先决定 `deserializedList` 的长度，循环才逐个写入构造结果。处理 10 时虽然有下标 11，却不代表那里已经有对象。

**2. 遇到内部索引，能写就写，否则记下三件事**<br>
[deserialize-editor.js:296–304](../../engine/2.4.15engine/cocos2d/core/platform/deserialize-editor.js#L296-L304)

```js
var dObj = this.deserializedList[id];
if (dObj) {
    obj[propName] = dObj;
}
else {
    this._idList.push(id);
    this._idObjList.push(obj);
    this._idPropList.push(propName);
}
```

处理脚本 14 时，表中已经有 11，可以直接赋值。节点 10 较早遇到同一目标，就把 11、持有引用的对象和待写属性分别压入三个列表，三者用同一个位置配对。

**3. 沿登记记录回填，不再构造一份**<br>
[deserialize-editor.js:145–149](../../engine/2.4.15engine/cocos2d/core/platform/deserialize-editor.js#L145-L149)

```js
for (i = 0; i < idList.length; i++) {
    propName = idPropList[i];
    id = idList[i];
    idObjList[i][propName] = deserializedList[id];
}
```

左边是原来等着填值的对象和属性，右边是表中已经构造好的 11。因此两条引用相等。换到另一份 Prefab 数据，索引表换了；ShopItem 两次实例化还要分别重建各自的内部连线。

## 3. 从资源进入运行时的两条路径

- **场景**：从 `cc.director.loadScene` 进包管理器，`Bundle.loadScene` 用资源系统解析场景与依赖。

  成功时交付的是 `cc.SceneAsset`，由 `runSceneImmediate` 取出 `scene`，先批量初始化，交接后才激活场景树。

- **预制体**：`cc.Prefab.data` 指向可重复使用的模板节点。

  cc.instantiate 的分派交给 `Prefab._instantiate`，按模板克隆出一棵新的节点树。

  只加载 Prefab 不会把任何商品加到 Canvas 下。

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
    const row = cc.instantiate(this.shopItemPrefab);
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
顺序构造 7 回填 9
ShopItem-A -180 Potion 内部绑定 true/true/true
ShopItem-B 180 Sword 内部绑定 true/true/true
独立节点 true 独立脚本 true 共享帧 true
已激活 Potion
父级启用后 Potion,Sword
```

</details>

**日志读法：** 第一行有 9 条前向连线需要回填：模板到根一条，根到脚本及四个孩子五条，脚本再到三个组件三条；脚本回指根时根已存在。

模型把叶节点和其组件压成一项，另用一张映射表克隆模板；末两行只模拟第二轮的激活资格，不实现真实生命周期或从磁盘读取工程。

## 5. 出故障时，沿哪条线查？

若线上更新后出现 Missing Script，先核对类与资源包版本。

非编辑器资源反序列化传入 `safeFindClass`，查类失败会报告并返回 `MissingScript`。

检查脚本是否可编译、类型是否注册、脚本和 `.meta` 是否配套，再检查预制体是否保存了正确的脚本。不要手改文件中的类型或索引。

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
<summary>按讲解顺序查阅 · 21 处源码与工程样本</summary>

**2. 保存的是值和连线，不是下次运行时的地址**

- helloworld.fire　[helloworld.fire:3](../../2.4NewProject/assets/Scene/helloworld.fire#L3)
- 节点 10 的组件　[helloworld.fire:474](../../2.4NewProject/assets/Scene/helloworld.fire#L474)
- 脚本 14 的 label　[helloworld.fire:599](../../2.4NewProject/assets/Scene/helloworld.fire#L599)
- Label 的 node　[helloworld.fire:534](../../2.4NewProject/assets/Scene/helloworld.fire#L534)
- label.prefab　[label.prefab:7](../../2.4NewProject/assets/BundleMain/label.prefab#L7)
- 外层循环　[deserialize-editor.js:155](../../engine/2.4.15engine/cocos2d/core/platform/deserialize-editor.js#L155)
- 按类型查类、构造　[deserialize-editor.js:207](../../engine/2.4.15engine/cocos2d/core/platform/deserialize-editor.js#L207)
- 内部引用　[deserialize-editor.js:278](../../engine/2.4.15engine/cocos2d/core/platform/deserialize-editor.js#L278)
- 回填　[deserialize-editor.js:128](../../engine/2.4.15engine/cocos2d/core/platform/deserialize-editor.js#L128)
- 构建分支　[deserialize.js:14](../../engine/2.4.15engine/cocos2d/core/platform/deserialize.js#L14)
- 另一实现　[deserialize-compiled.ts:944](../../engine/2.4.15engine/cocos2d/core/platform/deserialize-compiled.ts#L944)

**3. 从资源进入运行时的两条路径**

- cc.director.loadScene　[CCDirector.js:502](../../engine/2.4.15engine/cocos2d/core/CCDirector.js#L502)
- Bundle.loadScene　[bundle.js:217](../../engine/2.4.15engine/cocos2d/core/asset-manager/bundle.js#L217)
- runSceneImmediate　[CCDirector.js:398](../../engine/2.4.15engine/cocos2d/core/CCDirector.js#L398)
- 批量初始化　[CCScene.js:62](../../engine/2.4.15engine/cocos2d/core/CCScene.js#L62)
- 激活场景树　[CCDirector.js:457](../../engine/2.4.15engine/cocos2d/core/CCDirector.js#L457)
- cc.instantiate 的分派　[instantiate.js:56](../../engine/2.4.15engine/cocos2d/core/platform/instantiate.js#L56)
- Prefab._instantiate　[CCPrefab.js:167](../../engine/2.4.15engine/cocos2d/core/assets/CCPrefab.js#L167)
- 挂接后检查层级活动　[base-node.js:1148](../../engine/2.4.15engine/cocos2d/core/utils/base-node.js#L1148)

**5. 出故障时，沿哪条线查？**

- 非编辑器资源反序列化　[deserialize.js:20](../../engine/2.4.15engine/cocos2d/core/asset-manager/deserialize.js#L20)
- safeFindClass　[missing-script.js:87](../../engine/2.4.15engine/cocos2d/core/components/missing-script.js#L87)

</details>

## 本课小结

内部关系要在本份实例中重建，外部依赖则可能共享。下一课追踪 `Icon` 使用的图片，弄清楚它移动目录后为什么仍能被找到。

---

[上一课：21 主循环复盘](../s21_countdown_lab/README.md)　·　[下一课：23 资源身份](../s23_frame_identity/README.md)

[课程首页](../README.md)　·　[全部课次](../课程大纲.md)
