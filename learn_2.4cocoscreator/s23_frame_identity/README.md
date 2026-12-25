# 第 23 课｜UUID、.meta、AssetDB 和属性引用是什么关系

Creator 2.4.15 · Web · Stage03<br>
[LevelUp L023 原课](https://notes.yoyoufun.cn/002-cocos/进阶课程/03_Runtime_Assets/L023-UUID_meta_AssetDB和属性引用是什么关系.html) · [3.8.7 同课](../../learn_3.8cocoscreator/s23_asset_identity/README.md)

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

从同版工程 `HelloWorld.png.meta` 取一个可读样本。

顶层 `texture` 的 UUID 以 `6aa0aa6a` 开头，记作 T；子项 sprite-frame 的 UUID 以 `31bc895a` 开头，记作 F。

`rawTextureUuid` 从 F 指回 T。再查 helloworld.fire 的 Sprite：`_spriteFrame` 绑定的是 F。

这里的短名只为讲解，实际要比完整键。

## 3. 绑定后，运行时怎样知道往哪一格写？

在 `ShopItemView` 上用 `coinFrame` 选择金币的 SpriteFrame。若只记一个 UUID，资源回来后仍不知道该填哪个组件的哪个属性。

需要把**依赖身份和写入位置**配对。

在对象字段处理中，`__id__` 指向本表记录，`__uuid__` 才登记外部依赖。

看 AssetManager 的反序列化包装，UUID、拥有者、属性按同一个下标配成 `asset.__depends__` 中的一项。

`loadDepends` 组织依赖任务，成功后 `setProperties` 查找 `uuid + '@import'`，把取得的对象经 `addRef()` 写回 `owner[prop]`。

没有按同名 PNG 兜底的这一步。

这里跟到的是运行时还原路径，不能据此说 Web 包会打开工程的 `.meta` 或启动 AssetDB。

`library/`、`temp/` 和 `build/` 里的产物可能被重新生成，在里面修一份本地副本不能修复上游绑定。

<a name="reading"></a>

### 源码精读：移动 coin.png 后，谁把精灵帧写回 coinFrame？

**1. 记录资源身份，也记录写入位置**<br>
[deserialize-editor.js:278–285](../../engine/2.4.15engine/cocos2d/core/platform/deserialize-editor.js#L278-L285)

```js
prototype._deserializeObjField = function (obj, jsonObj, propName) {
    var id = jsonObj.__id__;
    if (id === undefined) {
        var uuid = jsonObj.__uuid__;
        if (uuid) {
            this.result.push(obj, propName, uuid);
            return true;
        }
```

没有内部 `__id__` 而存在 `__uuid__` 时，保存的是拥有者、属性名和资源键。对照本题就是 ShopItemView、`coinFrame` 和帧的 F；这里没有按文件名寻找金币。

**2. 用同一个下标拼回依赖记录**<br>
[deserialize.js:56–71](../../engine/2.4.15engine/cocos2d/core/asset-manager/deserialize.js#L56-L71)

```js
var uuidList = tdInfo.uuidList;
var objList = tdInfo.uuidObjList;
var propList = tdInfo.uuidPropList;
var depends = [];

for (var i = 0; i < uuidList.length; i++) {
    var dependUuid = uuidList[i];
    depends[i] = {
        uuid: helper.decodeUuid(dependUuid),
        owner: objList[i],
        prop: propList[i]
    };
}

// non-native deps
asset.__depends__ = depends;
```

`decodeUuid` 解出依赖键，`owner` 和 `prop` 确定写入地点。结果跟在资源的 `__depends__` 上。只要元数据保留了身份，移动目录不会让这份记录自动改去找同名副本。

**3. 区分找回原帧和只得到非空值**<br>
[utilities.js:199–215](../../engine/2.4.15engine/cocos2d/core/asset-manager/utilities.js#L199-L215)

```js
for (var i = 0, l = depends.length; i < l; i++) {
    var depend = depends[i];
    var dependAsset = assetsMap[depend.uuid + '@import'];
    if (!dependAsset) {
        if (CC_EDITOR) {
            !missingAssetReporter && (missingAssetReporter = new MissingObjectReporter(asset));
            missingAssetReporter.stashByOwner(depend.owner, depend.prop, Editor.serialize.asAsset(depend.uuid));
        }
        else {
            cc.error('The asset ' + depend.uuid + ' is missing!');
        }
        missingAsset = true;
    }
    else {
        depend.owner[depend.prop] = dependAsset.addRef();
    }
}
```

结果键是依赖 UUID 加 `@import`。命中才把加过引用的资源写回；缺失时走报告分支。原路径同名重建若换了 UUID，新图再像也不会命中 F。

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
原图 旧路径 true 绑定 F 金 独立副本 false
移动 旧路径 false 绑定 F 金 独立副本 false
复制 旧路径 false 绑定 F 金 独立副本 true
替换内容 旧路径 false 绑定 F 银 独立副本 true
同名重建 旧路径 false 绑定 F 缺失 独立副本 true
```

</details>

**日志读法：** 模型有一份路径表和一份按资源键组织的导入结果。T、F 模拟两个不同 UUID。每轮都从同一份已保存的帧键开始回填。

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
<summary>按讲解顺序查阅 · 8 处源码与工程样本</summary>

**2. 编辑器怎样建立身份**

- HelloWorld.png.meta　[HelloWorld.png.meta:3](../../2.4NewProject/assets/Texture/HelloWorld.png.meta#L3)
- 子项 sprite-frame　[HelloWorld.png.meta:15](../../2.4NewProject/assets/Texture/HelloWorld.png.meta#L15)
- rawTextureUuid　[HelloWorld.png.meta:19](../../2.4NewProject/assets/Texture/HelloWorld.png.meta#L19)
- helloworld.fire 的 Sprite　[helloworld.fire:434](../../2.4NewProject/assets/Scene/helloworld.fire#L434)

**3. 绑定后，运行时怎样知道往哪一格写？**

- 对象字段处理　[deserialize-editor.js:278](../../engine/2.4.15engine/cocos2d/core/platform/deserialize-editor.js#L278)
- AssetManager 的反序列化包装　[deserialize.js:56](../../engine/2.4.15engine/cocos2d/core/asset-manager/deserialize.js#L56)
- loadDepends　[load.js:159](../../engine/2.4.15engine/cocos2d/core/asset-manager/load.js#L159)
- setProperties　[utilities.js:193](../../engine/2.4.15engine/cocos2d/core/asset-manager/utilities.js#L193)

</details>

## 本课小结

一份绑定能否继续生效，取决于目标子资源还能否按旧身份解析。下一课让同一份 Prefab 生成大量子弹，检验资源共享与对象复制的边界。

---

[上一课：22 还原对象图](../s22_scene_records/README.md)　·　[下一课：24 实例化](../s24_instantiate_graph/README.md)

[课程首页](../README.md)　·　[全部课次](../课程大纲.md)
