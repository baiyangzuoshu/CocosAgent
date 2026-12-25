# 第 34 课｜Asset Bundle、远程资源、CDN 与版本管理

Creator 2.4.15 · Web · Stage03<br>
[LevelUp L034 原课](https://notes.yoyoufun.cn/002-cocos/进阶课程/03_Runtime_Assets/L034-AssetBundle远程资源CDN与版本管理.html) · [3.8.7 同课](../../learn_3.8cocoscreator/s34_bundle_version/README.md)

> **关键点**　发布新入口前先让依赖文件可取。老会话、CDN 和源站可能各自保留不同版本。

**本课目标：** 理解 Bundle 的组织边界，区分客户端、CDN 与源站的版本选择，能定位入口成功但依赖失败的原因，并提出可回滚的交付次序。

[源码精读](#reading) · [实验结果](#lab) · [练习](#practice) · [源码定位](#sources)

## `summer` 已经上传，为什么有的人还在看旧活动？

运营把夏日活动的新内容放到 CDN。清空缓存重测，开发机正常；有的玩家直接看到新页面，有的仍看见旧图，还有的能打开新版配置，随后图片却报 404。

先把三组现象分别记在纸上，不要把“清缓存”当作统一答案。

![先发布配置而依赖未齐，会在取文件时遇到 404；先准备依赖、核对版本再切入口。](../../docs/cocos-creator-levelup/34.svg)

## 一、Bundle 解决什么问题？

启动界面、登录和大厅必须随首包可用；夏日场景、图集、声音与配置只在活动期间需要。把后者组织到 `summer` 后，可以在进入时再取得配置，并以包内相对路径加载资源。

包描述一组依赖与加载入口，不承诺所有素材都打进同一个压缩文件，也不承诺拿到包对象时活动已经可玩。

对比两种需求：一张有明确地址的远程图片可查 `cc.assetManager.loadRemote`；包含脚本入口、模板和子依赖的活动则先取 Bundle，再请求内部资源。

网络断开、证书、跨域、边缘节点未同步、版本不匹配、缓存损坏和本地解码都能在不同阶段让后者失败。

## 二、先看版本选择，再看 CDN

把一次发布记成三种身份：业务模块叫 `summer`，构建选定入口版本 `v2`，文件实际还有各自的请求 URL。

发布清单应能核对根地址、客户端兼容范围、入口版本、依赖版本、文件大小和内容摘要。这是业务发布约定，不是声称引擎的配置已替你完成所有校验。

**2.4.15 Web 源码与边界。** `loadBundle` 先取地址末段并查同名包。

已命中则异步交回原对象，没有比较新 `version`；没命中才进入 `loadRemote`。创建包时还按配置的 `data.name` 检查。

默认 `downloadBundle` 会把普通包名整理到 `assets/包名`，符合地址条件的完整远程根地址则保留。此处示例选择传入完整的 `summer` 根地址。

入口按参数或构建版本请求 `config.v2.json` 和 `index.v2.js`。

再从 `Config._initVersion` 与 `combine` 看导入文件的 `ver` 与原始图片的 `nativeVer`；这两个后缀不必等于入口版本。

若文件被打进合包，还应改查合包地址。

下载器以下还有多层缓存。浏览器命中有效 HTTP 响应就不必访问 CDN；边缘节点命中也不必回源。如果同一个 URL 被覆盖，旧响应可能尚未过期。

适合长期缓存的内容使用不可变版本地址；负责选择版本的可变入口要明确重验证策略。下载缓存存在不等于已经反序列化、上传或实例化。

退出活动时应作废页面请求、解除监听和动态持有，再判断哪些共享资源还在使用。

<a name="reading"></a>

### 源码精读：入口写了 v2，旧会话为什么仍显示 v1？

**1. 先看请求有没有离开本地包表**<br>
[CCAssetManager.js:697–705](../../engine/2.4.15engine/cocos2d/core/asset-manager/CCAssetManager.js#L697-L705)

```js
let bundleName = cc.path.basename(nameOrUrl);

if (this.bundles.has(bundleName)) {
    return asyncify(onComplete)(null, this.getBundle(bundleName));
}

options.preset = options.preset || 'bundle';
options.ext = 'bundle';
this.loadRemote(nameOrUrl, options, onComplete);
```

先取末段 `bundleName` 再查已加载表。命中 summer 就把旧对象交回并返回，根本没有进入下面的下载逻辑。只改版本参数重试，不能证明访问过新版配置。

**2. 未命中时才选择入口地址**<br>
[downloader.js:79–85](../../engine/2.4.15engine/cocos2d/core/asset-manager/downloader.js#L79-L85)

```js
var downloadBundle = function (nameOrUrl, options, onComplete) {
    let bundleName = cc.path.basename(nameOrUrl);
    let url = nameOrUrl;
    if (!REGEX.test(url)) url = 'assets/' + bundleName;
    var version = options.version || downloader.bundleVers[bundleName];
    var count = 0;
    var config = `${url}/config.${version ? version + '.' : ''}json`;
```

普通包名拼到 `assets/`，实验的远程请求则传入完整包地址。显式 `options.version` 优先，其次才取包版本表。它决定配置文件名，例如 `config.v2.json`。

**3. 把失败的图片地址拆开**<br>
[urlTransformer.js:158–178](../../engine/2.4.15engine/cocos2d/core/asset-manager/urlTransformer.js#L158-L178)

```js
let uuid = item.uuid;

var ver = '';
if (item.info) {
    if (item.isNative) {
        ver = item.info.nativeVer ? ('.' + item.info.nativeVer) : '';
    }
    else {
        ver = item.info.ver ? ('.' + item.info.ver) : '';
    }
}

// ugly hack, WeChat does not support loading font likes 'myfont.dw213.ttf'. So append hash to directory
if (item.ext === '.ttf') {
    url = `${base}/${uuid.slice(0, 2)}/${uuid}${ver}/${item.options.__nativeName__}`;
}
else {
    url = `${base}/${uuid.slice(0, 2)}/${uuid}${ver}${item.ext}`;
}

item.url = url;
```

非字体的原始文件用 `nativeVer`，导入文件用 `ver`。代入示例 UUID `cd34`、原始版本 `t2` 和扩展名 `.png`，得到 `cd/cd34.t2.png`。若先切配置而图还没发布，入口成功后照样会 404。

## 三、BundleProbe：先在本地把两种失败分开

用 2.4.15 编辑器把测试目录配置为 `bundle-lab`，放入 `panel.prefab` 和它静态引用的一张图。启动场景不要直接引用模板。

在 `BundleProbe` 组件里绑定 `container`，让 `generation` 从 0 开始。打开方法的核心如下，关闭时先递增代次并清理当前实例与持有。

<details>
<summary>展开工程脚本 · JavaScript（12 行）</summary>

```js
const ticket = ++this.generation;
const current = () => ticket === this.generation && cc.isValid(this, true)
    && cc.isValid(this.node, true);
cc.assetManager.loadBundle('bundle-lab', (entryError, bundle) => {
    if (!current()) return;
    if (entryError || !bundle) { console.error('包入口', entryError); return; }
    bundle.load('panel', cc.Prefab, (assetError, prefab) => {
        if (!current() || !cc.isValid(this.container, true)) return;
        if (assetError || !prefab) { console.error('包内资源', assetError); return; }
        this.container.addChild(cc.instantiate(prefab));
    });
});
```

</details>

- **A，分层失败。** 先故意写错包名，再修正包名只写错 `panel` 路径。确认两个错误来自不同回调。若内部查询在发网络请求前失败，还要查类型和是否缺少重定向包。

- **B，取包后立刻关闭。** 两个异步出口都要验票，不能把关页等同于取消所有使用者的下载。

- **C，目标构建。** 在 Web 调试包中核对构建日志、包配置、真实入口文件与依赖响应。只通过源配置和重新构建修正，不就地改产物。

## 四、把发布顺序倒过来试一次

<a name="lab"></a>

在本课目录运行[独立实验](src/main.ts)。将一个版本缩为配置、脚本、导入描述和一张原图。先完整发布旧版并保留一个会话，再故意只准备新版前三件。

```powershell
deno run src/main.ts
```

**模型结果**　同一活动包的四种交付情况

| 条件 | 结果 |
| --- | --- |
| 旧会话仍有缓存 | 复用 v1 |
| 先切入口，文件未齐 | 请求返回 404 |
| 完整发布后再加载 | 取得 v2 |
| 保留旧文件并回滚 | 取得 v1 |

<details>
<summary>展开完整运行日志</summary>

```text
初始=取得 v1 老会话=复用 v1
入口先切 404 https://cdn.example.invalid/summer/native/cd/cd34.t2.png
完整发布=取得 v2 回滚=取得 v1
区分错误 入口失败 内部路径失败 页面已取消
CDN 固定键=v1 版本键=v2
```

</details>

**日志读法：** `cd34` 是教学缩写。模型以集合模拟文件和包对象，末行另设一个没有过期机制的键值缓存，不访问外部网络。

把 `publish(v2, 3)` 改为完整发布，新会话的缺件应消失，但老会话仍可能复用原对象。若旧依赖已删除，即使入口能回退，旧版也未必可用。

## 五、配置成功、图片 404 的故障记录

先核对客户端选中的清单、包名与配置响应，再沿配置找到真正失败的最终 URL。记录 HTTP 状态、缓存来源、文件内容标识、边缘节点请求标识和上传完成时间。

若入口切换早于贴图上线，就存在稳定失败的时间窗。对照组要使用新会话，并验证不同分发节点，而不是只在源站看目录。

稳妥的发布次序是先上传完整不可变版本，复核大小、内容与依赖可达性，再切换业务入口并监测错误率。保留旧版支持窗口，必要时退回旧入口。

使用可信 HTTPS 来源，限制下载大小、等待时间、缓存空间和重试次数；短暂网络错误可退避重试，稳定缺件要修发布，不能每帧重发。

<a name="practice"></a>

## 练习

1. **概念：** 入口返回成功能证明模板可用吗？
2. **应用：** 为什么版本入口最后切换？
3. **排错：** 禁用浏览器缓存后仍显示旧图怎么办？

<details>
<summary>展开参考答案</summary>

1. 不能，包内键、类型、重定向、依赖文件和解析都可能失败。
2. 它一旦可见，用户就可能马上请求任一依赖；先验证依赖可用才能消除混合版本窗口。

3. 先看进程内是否直接返回同名包，再查边缘响应、清单与实际文件。`removeBundle` 只处理包配置和登记，不能替你安全结束所有已加载对象的使用。

</details>

<a name="sources"></a>

## 源码定位

<details>
<summary>按讲解顺序查阅 · 10 处源码</summary>

**二、先看版本选择，再看 CDN**

- loadBundle　[CCAssetManager.js:694](../../engine/2.4.15engine/cocos2d/core/asset-manager/CCAssetManager.js#L694)
- loadRemote　[CCAssetManager.js:618](../../engine/2.4.15engine/cocos2d/core/asset-manager/CCAssetManager.js#L618)
- 创建包　[factory.js:69](../../engine/2.4.15engine/cocos2d/core/asset-manager/factory.js#L69)
- downloadBundle　[downloader.js:79](../../engine/2.4.15engine/cocos2d/core/asset-manager/downloader.js#L79)
- 地址条件　[downloader.js:18](../../engine/2.4.15engine/cocos2d/core/asset-manager/downloader.js#L18)
- Config._initVersion　[config.js:146](../../engine/2.4.15engine/cocos2d/core/asset-manager/config.js#L146)
- combine　[urlTransformer.js:143](../../engine/2.4.15engine/cocos2d/core/asset-manager/urlTransformer.js#L143)
- 打进合包　[pack-manager.js:191](../../engine/2.4.15engine/cocos2d/core/asset-manager/pack-manager.js#L191)

**三、BundleProbe：先在本地把两种失败分开**

- 是否缺少重定向包　[urlTransformer.js:87](../../engine/2.4.15engine/cocos2d/core/asset-manager/urlTransformer.js#L87)

**练习与参考答案**

- removeBundle　[CCAssetManager.js:424](../../engine/2.4.15engine/cocos2d/core/asset-manager/CCAssetManager.js#L424)

</details>

## 本课小结

分发内容、选择版本、运行时加载和归还资产是四项不同责任。

**下一课**关闭一个已有大量节点的页面，检验 `destroy()` 到底结束了哪一项。

---

[上一课：33 图集与帧](../s33_frame_coordinates/README.md)　·　[下一课：35 节点与资源释放](../s35_release_queues/README.md)

[课程首页](../README.md)　·　[全部课次](../课程大纲.md)
