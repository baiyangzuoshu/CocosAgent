# 第 29 课｜编辑器导入系统与运行时资源系统的区别

Creator 2.4.15 · Web · Stage03<br>
[LevelUp L029 原课](https://notes.yoyoufun.cn/002-cocos/进阶课程/03_Runtime_Assets/L029-编辑器导入系统与运行时资源系统的区别.html) · [3.8.7 同课](../../learn_3.8cocoscreator/s29_asset_identity/README.md)

> **关键点**　编辑器能绑定图片，不保证运行时能按字符串找到它。分别核对导入身份、构建收集、包内路径和资源类型。

**本课目标：** 能为同一张图片找出导入身份、构建入口和运行时查询键。对静态绑定成功、动态加载失败的现象，先指出缺哪份证据，再选择修复位置。

[源码精读](#reading) · [实验结果](#lab) · [练习](#practice) · [源码定位](#sources)

## 资源管理器里能看到头像，为什么加载失败？

头像放在 `assets/game-data/avatars/player-01.png`。

在 Inspector 把它拖到 Sprite 上能显示，代码调用 `cc.resources.load('game-data/avatars/player-01.png', cc.SpriteFrame, done)` 却得到错误。

把磁盘绝对路径填进去有用吗？删除 `.meta` 让编辑器重新导入呢？先把这张照片从开发机追到玩家设备。

![静态绑定核对保存的引用；动态加载须确认 Bundle、子路径和目标类型。](../../docs/cocos-creator-levelup/29.svg)

## 一、谁在读源文件？

1. **编辑器导入。** AssetDB 发现新增或移动的资源，依据导入设置组织主资源、子资源、标识和依赖。源图供人修改，`.meta` 保存身份与配置，派生的导入数据供工具复用。

   缩略图出现，最多说明编辑器已经认识这张图。

2. **构建。** 以选定场景、静态依赖、`resources` 和自定义 Bundle 等入口收集内容，生成目标平台的索引与文件。

   没有进入任何入口的图不应当作已发布；被静态引用收集，也不保证在 `resources` 里有路径。物理文件名还可能因压缩、合包和版本发生变化。

3. **运行时。** Asset Manager 消费包配置与请求，恢复 Asset 对象交给组件。发布包不再请编辑器扫描开发机的 `assets/`。

   绝对路径和 `library/` 中的临时地址都不是资源协议。

只读核对工程版本、图片主 UUID、帧的独立 UUID 和原图引用，最后对照场景的 `_spriteFrame`。场景保存的是帧的身份。

这个例子证明身份关系，不证明 `game-data` 目录可动态寻址；[本版资源研究](../../docs/2.x/04-assets-and-loading.md)也将导入器与运行时分开。

替换原头像的内容应保留其 `.meta`，移动或重命名通过编辑器进行。新增另一张资源让编辑器生成新的身份。

删除旧 `.meta` 会冒丢失既有绑定的风险；手改 `library/`、`temp/` 或 `build/` 则会在下一次生成时失效。

## 二、一张 PNG 有几种用法？

Sprite 需要的是帧。纹理提供可采样的整页数据，帧另外记录取样矩形、旋转等信息；图集则可把多枚帧组织起来。

加载成 `cc.Texture2D` 并不会自动变成 `cc.SpriteFrame`。先在资源管理器确认图片的导入设置确实产生了帧。

固定头像可以在参与构建的场景或 Prefab 上直接绑定，保留原目录。

按角色 ID 选择的本地头像，可以通过编辑器将图移至 `assets/resources/avatars/player-01.png`，再用下面的相对键。

大量可单独更新的远程头像适合独立 Bundle，先取得包，再从那个包查询。

把所有图片都放进 `resources` 会扩大收集范围，把大量固定依赖变成要自己管理的字符串和回调。

```js
cc.resources.load('avatars/player-01', cc.SpriteFrame, (err, frame) => {
    if (err || !(frame instanceof cc.SpriteFrame)) {
        console.error('头像类型或路径错误', err);
        return;
    }
    console.log('取得头像帧', frame.name);
});
```

上面的打印只验证交付类型。实际赋给组件之前还要确认本次请求未过期，后两课继续做。

## 三、源码核对与版本边界

cc.resources 的 getter 查的是内建包。沿 `Bundle.load`、配置初始化找到 `_initPath`。同键可有多个候选，主项靠前、子项追加。

`getInfoWithPath` 有类型就筛选，未指定则取首项。`normalize` 只处理开头的斜线或点斜线，不替你去掉 `.png`。

在 PATH 分支检查 `item.bundle`、`path`、`type`。已加载的包查无匹配时可以在下载之前失败。

`getInfoWithPath` 命中只代表有索引，`Bundle.get` 还要查已加载对象。

本课用的是 2.4.15 的 Asset Manager，不把更早版本的加载器行为当成默认。

回到开头的请求：文件不在这个包的动态根目录下，使用的又是源文件名。先换入口，再对齐类型和逻辑键。

一次预览成功不能替代目标构建验证，预览资源服务、缓存、大小写与分发配置都可能不同。

<a name="reading"></a>

### 源码精读：头像路径是怎样变成帧的 UUID 的？

**1. 先试着把错误的键交给规范化函数**<br>
[helper.js:136–147](../../engine/2.4.15engine/cocos2d/core/asset-manager/helper.js#L136-L147)

```js
normalize: function (url) {
    if (url) {
        if (url.charCodeAt(0) === 46 && url.charCodeAt(1) === 47) {
            // strip './'
            url = url.slice(2);
        }
        else if (url.charCodeAt(0) === 47) {
            // strip '/'
            url = url.slice(1);
        }
    }
    return url;
```

这段只处理开头的 `./` 或 `/`。传入 `assets/resources/avatars/player-01.png`，它不会去掉工程目录和后缀。要查的是包内的 `avatars/player-01`。

**2. 路径先选候选列表，类型再选一项**<br>
[config.js:182–197](../../engine/2.4.15engine/cocos2d/core/asset-manager/config.js#L182-L197)

```js
path = normalize(path);
var items = this.paths.get(path);
if (items) {
    if (type) {
        for (var i = 0, l = items.length; i < l; i++) {
            var assetInfo = items[i];
            if (js.isChildClassOf(assetInfo.ctor, type)) {
                return assetInfo;
            }
        }
    }
    else {
        return items[0];
    }
}
return null;
```

先用 `avatars/player-01` 取候选，再检查构造类是否符合 `cc.SpriteFrame`。不传类型就取首项，并不保证首项是帧。候选不存在或没有匹配类型都返回 `null`。

**3. 检查当前 Bundle 到底提供了哪条记录**<br>
[urlTransformer.js:82–100](../../engine/2.4.15engine/cocos2d/core/asset-manager/urlTransformer.js#L82-L100)

```js
case RequestType.PATH:
    if (bundles.has(item.bundle)) {
        var config = bundles.get(item.bundle)._config;
        var info = config.getInfoWithPath(item.path, item.type);

        if (info && info.redirect) {
            if (!bundles.has(info.redirect)) throw new Error(`you need to load bundle ${info.redirect} first`);
            config = bundles.get(info.redirect)._config;
            info = config.getAssetInfo(info.uuid);
        }

        if (!info) {
            out.recycle();
            throw new Error(`Bundle ${item.bundle} doesn't contain ${item.path}`);
        }
        out.config = config;
        out.uuid = info.uuid;
        out.info = info;
    }
```

在已加载的包中，PATH 分支先查配置，有重定向还要找到目标包，再把最终的 `info.uuid` 写进请求。查不到会走报错路径。Inspector 的静态绑定可用，不等于 resources 包里也有这条路径。

## 四、ImportRuntimeLab：五次只改变一项

在独立 2.4.15 工程中用编辑器创建 `ImportRuntimeLab.fire`、`StaticSprite`、`DynamicSprite`。

将 `ResourceLoadProbe` 脚本挂到场景节点，绑定第二个 Sprite。

导入 `assets/resources/import-lab/sample-icon.png`，另保留开头那张目录外的头像。

- **A 组**　把目录外的头像帧直接绑到 StaticSprite。

  不调用动态加载时，静态字段能否还原。

- **B 组**　用 `import-lab/sample-icon` 请求 `cc.SpriteFrame`。

  记录类型，成功时交给 DynamicSprite。

- **C 组**　给正确键先加 `assets/resources/`，再只加 `resources/`，最后改用 `import-lab/sample-icon.png`。

  每次只保留一种错误，记录查表结果和回调错误。

- **D 组**　用 `import-lab/sample-icon` 请求 `cc.Texture2D`。

  类型不同，别把纹理直接交给 Sprite 的帧字段。

- **E 组**　先把静态节点也绑到样图，保存后经编辑器改名为 `sample-icon-v2.png`。

  重建后核对静态引用、旧路径、新路径以及帧的 UUID。

<a name="lab"></a>

在本课目录运行[独立实验](src/main.ts)：

```powershell
deno run src/main.ts
```

**模型结果**　保持图片身份，改变查询条件

| 条件 | 运行时结果 |
| --- | --- |
| 编辑器能绑定，未建立动态键 | 找不到 |
| 正确的帧键和类型 | `S@F` |
| 改名后查旧键 | 找不到 |
| 改名后查新键 | `S@F` |

<details>
<summary>展开完整运行日志</summary>

```text
头像 静态=A@F 动态=null
正确键 帧=S@F 纹理=S
错误键 null null null
改名后 旧键=null 新键=S@F 身份不变=true
```

</details>

**日志读法：** 模型给每张源图分配教学代号，再只为动态根内的项目建路径表。改名时保持子资源身份，总能用新键找到原帧。这里的 `null` 表示模型查表失败，不代表加载回调的全部参数。

程序没有运行真实导入器、构建器或浏览器。改名时若生成了新的帧身份，最后一行的断言会怎样变？

<a name="practice"></a>

## 五、工程排错与练习

**同名覆盖 `button-buy.png` 后部分界面还是旧图。** 先查源图是否确实更新、编辑器是否导入完毕、旧绑定的帧身份是否匹配；再查目标包及实际 URL，最后看 HTTP/CDN 返回了哪一版。

不要先删全项目 `.meta` 来“刷新”。

1. **概念：** 为什么非 `resources` 图片也能显示？
2. **应用：** 按钮固定背景、启动字体、20 个可选头像、数百兆活动内容，各用什么入口？

3. **排错：** 实际叫 `ui/Icon.png`，代码里的文件基名却是 `ui/icon`。Windows 预览似乎可用，目标包失败，先比什么？

4. **迁移：** 把所有旧 `loadRes` 换成 `resources.load` 就结束了吗？

<details>
<summary>展开参考答案</summary>

1. 构建可沿场景或模板的静态依赖收集图片；不需要另一个路径入口。
2. 前两项优先静态绑定，本地小集合按需求动态查询，大型活动按独立包交付。
3. 先逐字符比较大小写、包根、实际子资源键与类型，检查配置是否有记录，再看目标日志，不要假定预览总会忽略大小写。

4. 还要审查扩展名处理、回调参数、旧资源所有权和释放时机。若改名时身份也变了，模型中保留旧帧的判断不再成立，实际还应检查原有静态字段。

</details>

<a name="sources"></a>

## 源码定位

<details>
<summary>按讲解顺序查阅 · 12 处源码与工程样本</summary>

**一、谁在读源文件？**

- 工程版本　[project.json:4](../../2.4NewProject/project.json#L4)
- 图片主 UUID　[HelloWorld.png.meta:3](../../2.4NewProject/assets/Texture/HelloWorld.png.meta#L3)
- 帧的独立 UUID 和原图引用　[HelloWorld.png.meta:17](../../2.4NewProject/assets/Texture/HelloWorld.png.meta#L17)
- 场景的 `_spriteFrame`　[helloworld.fire:448](../../2.4NewProject/assets/Scene/helloworld.fire#L448)

**三、源码核对与版本边界**

- cc.resources 的 getter　[CCAssetManager.js:819](../../engine/2.4.15engine/cocos2d/core/asset-manager/CCAssetManager.js#L819)
- Bundle.load　[bundle.js:189](../../engine/2.4.15engine/cocos2d/core/asset-manager/bundle.js#L189)
- 配置初始化　[config.js:53](../../engine/2.4.15engine/cocos2d/core/asset-manager/config.js#L53)
- _initPath　[config.js:79](../../engine/2.4.15engine/cocos2d/core/asset-manager/config.js#L79)
- getInfoWithPath　[config.js:177](../../engine/2.4.15engine/cocos2d/core/asset-manager/config.js#L177)
- 只处理开头的斜线或点斜线　[helper.js:136](../../engine/2.4.15engine/cocos2d/core/asset-manager/helper.js#L136)
- PATH 分支　[urlTransformer.js:82](../../engine/2.4.15engine/cocos2d/core/asset-manager/urlTransformer.js#L82)
- Bundle.get　[bundle.js:248](../../engine/2.4.15engine/cocos2d/core/asset-manager/bundle.js#L248)

</details>

## 本课小结

编辑器给资源身份，构建决定收集与寻址范围，运行时按包和类型取对象。**下一课**把已经找对的键交给加载器，看一次调用要等哪些工作结束。

---

[上一课：28 触摸与遮挡](../s28_scroll_gesture/README.md)　·　[下一课：30 资源加载](../s30_asset_tasks/README.md)

[课程首页](../README.md)　·　[全部课次](../课程大纲.md)
