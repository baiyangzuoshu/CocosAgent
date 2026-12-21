# 第 23 课｜UUID、.meta、AssetDB 和属性引用是什么关系

Creator 3.8.7 · Web · Stage03<br>
[LevelUp L023 原课](https://notes.yoyoufun.cn/002-cocos/进阶课程/03_Runtime_Assets/L023-UUID_meta_AssetDB和属性引用是什么关系.html) · [2.4.15 同课](../../learn_2.4cocoscreator/s23_frame_identity/README.md)

> **关键点**　文件路径用于定位，UUID 标识资源。保留元数据迁移和在原路径新建同名文件，得到的绑定结果可能不同。

**本课目标：** 用 `coin.png` 的移动事故区分路径、UUID、`.meta` 和 AssetDB，验证 Inspector 中被保存的是哪一份资源，掌握合并后恢复绑定的检查顺序。

[源码精读](#reading) · [实验结果](#lab) · [练习](#practice) · [源码定位](#sources)

## 1. 金币搬家没坏，同名图片放回来却丢了？

几十个商城 Prefab 引用 `assets/resources/ui/shop/coin.png`。

在编辑器里把它移到 `assets/resources/common/icons/coin.png`，预览仍有金币。

另一次合并，目录和文件名都对，却有一批 Missing SpriteFrame。若属性只记了路径，第一种情况应该更危险。为什么观察结果相反？

路径回答“去哪里找”，UUID 回答“保存时选中的是谁”。一张图可以在换路径时保持身份，也可以在路径没变时换了身份。

`resources` 下按路径请求的字符串仍要单独维护；静态绑定没丢，不能证明旧字符串仍在包索引里。

![移动保留元数据，旧绑定仍可找到原帧；同名重建会取得新的资源身份。](../../docs/cocos-creator-levelup/23.svg)

## 2. 编辑器怎样建立身份

`.meta` 和源资源一起管理，包含主项身份、导入器及导入设置，并可能记录纹理、精灵帧等子项。

AssetDB 在编辑器里协调源文件变动、识别类型、更新元数据、执行导入并维护资源之间的关系。复制一张图再连旧元数据一起复制，两个文件就可能声称同一身份。

编译脚本完成，并不代表这个导入过程也已完成。

先读 3.8.7 快照的 `default_btn_normal.png.meta`。

主项为 `image`，把完整 UUID 记为 A；纹理子项为 `A@6c48a`，精灵帧子项为 `A@f9941`。

对照 Button.prefab 的 Sprite 和普通、悬停状态：它们引用同一个帧键。迁移时不要照抄旧工程的键形状，更不要凭样本拼接后缀。

## 3. 绑定后，运行时怎样知道往哪一格写？

在 `ShopItemView` 上用 `coinFrame` 选择金币的 SpriteFrame。若只记一个 UUID，资源回来后仍不知道该填哪个组件的哪个属性。

需要把**依赖身份和写入位置**配对。

动态反序列化遇到 `__uuid__`，记下对象、属性、键和可选的预期类型。资源包装层按下标组装依赖并存入 `dependMap`。

`loadDepends` 组织子请求，成功时 `setProperties` 用完整键附加 `@import` 查结果并回填。

`@import` 是结果类别，不属于 `@f9941` 这样的子资源身份。缺失分支在特定条件下还能创建占位对象，因此非空不一定代表拿到原图。

这里跟到的是运行时还原路径，不能据此说 Web 包会打开工程的 `.meta` 或启动 AssetDB。

`library/`、`temp/` 和 `build/` 里的产物可能被重新生成，在里面修一份本地副本不能修复上游绑定。

<a name="reading"></a>

### 源码精读：移动 coin.png 后，谁把精灵帧写回 coinFrame？

**1. 记录资源身份，也记录写入位置**<br>
[deserialize-dynamic.ts:703–706](../../engine/3.8.7engine/cocos/serialization/deserialize-dynamic.ts#L703-L706)

```ts
const uuid = (serializedField as Partial<SerializedUUIDReference>).__uuid__;
if (uuid) {
    const expectedType = (serializedField as SerializedUUIDReference).__expectedType__;
    this.result.push(obj, propName, uuid, expectedType);
```

动态路径把拥有者、属性名、UUID 和预期类型一起登记。对照本题，`coinFrame` 需要的是帧子资源的完整键 `A@F`，不能只保留图片主键 A。

**2. 用同一个下标拼回依赖记录**<br>
[deserialize.ts:80–97](../../engine/3.8.7engine/cocos/asset/asset-manager/deserialize.ts#L80-L97)

```ts
const uuidList = tdInfo.uuidList! as string[];
const objList = tdInfo.uuidObjList!;
const propList = tdInfo.uuidPropList! as string[];
const typeList = (tdInfo.uuidTypeList || []);
const depends: IDependProp[] = [];

for (let i = 0; i < uuidList.length; i++) {
    const dependUuid = uuidList[i];
    depends[i] = {
        uuid: decodeUuid(dependUuid),
        owner: objList[i],
        prop: propList[i],
        type: js.getClassById(typeList[i]) as Constructor<Asset>,
    };
}

// non-native deps
dependMap.set(asset, depends);
```

解码 UUID 的同时取出同下标的拥有者、属性和类型，最后按资源存入 `dependMap`。搬家影响路径；替换图像内容却保留身份时，旧绑定仍可指向新内容。

**3. 区分找回原帧和只得到非空值**<br>
[utilities.ts:134–156](../../engine/3.8.7engine/cocos/asset/asset-manager/utilities.ts#L134-L156)

```ts
for (let i = 0, l = depends.length; i < l; i++) {
    const depend = depends[i];
    const dependAsset = assetsMap[`${depend.uuid}@import`];
    if (!dependAsset) {
        if (EDITOR) {
            if (!missingAssetReporter) {
                // eslint-disable-next-line new-cap
                missingAssetReporter = new EditorExtends.MissingReporter.object(asset);
            }
            missingAssetReporter.stashByOwner(depend.owner, depend.prop, EditorExtends.serialize.asAsset(depend.uuid));
        } else {
            errorID(16350, depend.uuid);
        }
        (cclegacy.assetManager as AssetManager).dispatchAssetMissing(asset, depend.owner, depend.prop, depend.uuid);
        if (depend.type && depend.type !== Asset) {
            // eslint-disable-next-line new-cap
            const placeHolder = new depend.type();
            placeHolder.initDefault(depend.uuid);
            depend.owner[depend.prop] = placeHolder;
        }
        missingAsset = true;
    } else {
        depend.owner[depend.prop] = dependAsset.addRef();
```

查找键是在完整 UUID 后再接 `@import`。成功时写入 `addRef()` 的结果；缺失时，若已知具体类型且不是 Asset 基类，仍可能创建默认占位对象。字段非空不能证明找回了原帧。

## 4. AssetIdentityLab：四种资源操作

在独立工程新建 `AssetIdentityLab`，导入 `coin.png`，把它的帧拖给 Sprite，保存后等导入完成。先记录源路径、主键、帧键和画面。

逐轮只改一个条件，等刷新完成后重开场景、预览并检查 Git 中源资源及元数据的变化。

- **在 Assets 面板移入 `common/icons` 或改名**　源文件和 `.meta` 一起移动；若帧键未变，Inspector 绑定仍在。另测旧动态路径。

- **在编辑器中复制成 `coin-copy.png`**　新副本有独立身份。给第二个 Sprite 绑定副本，后续改原图不应改副本。

- **保留原 `.meta`，同规格图片替换原文件内容**　不改变导入类型与子项时，原绑定显示新像素。若导入类型也改变，要重新核对帧键。

- **同名重建且身份变化**　用下方模型模拟，不删除真实 `.meta`。原字段仍认旧键，不会自动转向新资源。

<a name="lab"></a>

在本课目录运行[独立实验](src/main.ts)：

```powershell
deno run src/main.ts
```

**模型结果**　旧绑定显示什么

| 操作 | 查旧路径 | 旧绑定 |
| --- | --- | --- |
| 原图 | 找到 | 金 |
| 保留身份移动 | 找不到 | 金 |
| 移动后再复制 | 找不到 | 金 |
| 保留身份换内容 | 找不到 | 银 |
| 同名重建 | 找不到 | 缺失 |

<details>
<summary>展开完整运行日志</summary>

```text
原图 旧路径 true 绑定 A@F 金 独立副本 false
移动 旧路径 false 绑定 A@F 金 独立副本 false
复制 旧路径 false 绑定 A@F 金 独立副本 true
替换内容 旧路径 false 绑定 A@F 银 独立副本 true
同名重建 旧路径 false 绑定 A@F 缺失 独立副本 true
```

</details>

**日志读法：** 模型有一份路径表和一份按资源键组织的导入结果。`A@T`、`A@F` 仅表示该样本中不同的子项。每轮都从同一份已保存的帧键开始回填。

第二行故意让旧路径查不到，最后一行则让新路径仍在但原键消失。程序不运行导入器、下载器或真实缺件处理，`缺失` 指指定身份未命中。

## 5. 一次合并让几十个 Prefab 丢图

先暂停批量重绑，保留当前差异，找一份确实出现 Missing SpriteFrame 的模板，核对它要的是哪个子项。比较合并前两侧同图的元数据：文件是否成对移动？

子资源是否重建？两个不同文件是否复用了同一 UUID？找到本应延续的原资源，再决定是恢复配套源数据，还是确实要引入新资产并由编辑器重绑。

重新导入后抽查多个引用点和目标构建，避免只修好第一个可见图标。

<a name="practice"></a>

## 练习

1. **概念：** 为什么脚本的图标节点和它使用的图片不是同一种引用？
2. **应用：** 换 `icon.png` 内容应沿用原 `.meta` 吗？
3. **排错：** 同时出现 Duplicate UUID 和图片串用，先删掉新增的全部 `.meta` 吗？

<details>
<summary>展开参考答案</summary>

1. 前者能在当前对象图中定位，后者跨越资源边界，先找到依赖再写回。

2. 若要求沿用旧身份和导入设置，应保留。要做独立的 `icon-red.png` 则由编辑器分配新身份。

   移动 Prefab 用 Assets 面板，不以修改缓存或单独编译脚本代替导入验证。

3. 不。先按键找冲突的源文件，查历史确认哪份原本拥有它；保留应延续的配对，独立副本经编辑器获得新身份，并复核所有受影响的引用。

</details>

<a name="sources"></a>

## 源码定位

<details>
<summary>按讲解顺序查阅 · 9 处源码</summary>

**2. 编辑器怎样建立身份**

- default_btn_normal.png.meta　[default_btn_normal.png.meta:3](../../engine/3.8.7engine/editor/assets/default_ui/default_btn_normal.png.meta#L3)
- 纹理子项　[default_btn_normal.png.meta:11](../../engine/3.8.7engine/editor/assets/default_ui/default_btn_normal.png.meta#L11)
- 精灵帧子项　[default_btn_normal.png.meta:36](../../engine/3.8.7engine/editor/assets/default_ui/default_btn_normal.png.meta#L36)
- Button.prefab 的 Sprite　[Button.prefab:245](../../engine/3.8.7engine/editor/assets/default_prefab/ui/Button.prefab#L245)
- 普通、悬停状态　[Button.prefab:309](../../engine/3.8.7engine/editor/assets/default_prefab/ui/Button.prefab#L309)

**3. 绑定后，运行时怎样知道往哪一格写？**

- 动态反序列化　[deserialize-dynamic.ts:703](../../engine/3.8.7engine/cocos/serialization/deserialize-dynamic.ts#L703)
- 资源包装层　[deserialize.ts:80](../../engine/3.8.7engine/cocos/asset/asset-manager/deserialize.ts#L80)
- loadDepends　[load.ts:176](../../engine/3.8.7engine/cocos/asset/asset-manager/load.ts#L176)
- setProperties　[utilities.ts:129](../../engine/3.8.7engine/cocos/asset/asset-manager/utilities.ts#L129)

</details>

## 本课小结

一份绑定能否继续生效，取决于目标子资源还能否按旧身份解析。下一课让同一份 Prefab 生成大量子弹，检验资源共享与对象复制的边界。

---

[上一课：22 还原对象图](../s22_scene_deserialization/README.md)　·　[下一课：24 实例化](../s24_prefab_clone/README.md)

[课程首页](../README.md)　·　[全部课次](../课程大纲.md)
