# 第 51 课｜Dynamic Atlas 如何降低 DrawCall

Creator 2.4.15 · WebGL · Stage04<br>
[LevelUp L051 原课](https://notes.yoyoufun.cn/002-cocos/进阶课程/04_Renderer/L051-DynamicAtlas如何降低DrawCall.html) · [3.8.7 同课](../../learn_3.8cocoscreator/s51_dynamic_atlas/README.md)

> **关键点**　动态合图会改变纹理页和采样区域。若中间仍穿插不兼容的提交，即使全部入页也未必减少绘制。

**本课目标：** 追踪零散图从第一次参与渲染、入页、重算 UV 到共享纹理的过程，验证减少 DrawCall 的条件，并比较首帧开销、稳定收益和退出成本。

[源码精读](#reading) · [实验结果](#lab) · [练习](#practice) · [源码定位](#sources)

## 商城有 50 张零散小图，打开 Dynamic Atlas 后 DrawCall 为什么几乎没降？

服务端配置只决定展示哪些商品，图标是本地的 50 张独立纹理。先问：它们是否真的进入共享页？如果是，再问：两枚图标之间是不是始终夹着文字、Mask 或不同材质？

第一个问题查帧的实际纹理，第二个查真实提交顺序。开关为真不能替代任何一项。

![零散纹理可以复制到同一图集页，精灵帧的 UV 随之改变；中途切换其他状态仍会拆批。](../../docs/cocos-creator-levelup/51.svg)

## 静态图集与动态图集，区别在何时付出成本

静态图集在构建前就能安排常用的同屏图标，页面和 UV 较稳定；动态页要等运行时知道实际使用集合，安排位置、复制图像并改写帧。

它更灵活，但有建页、首帧上传、空洞和回收成本。大背景、频繁更新的纹理、必须独立释放的图、特殊采样或已经有合适静态页的内容，未必值得再打一次。

## 两张 64×64 图片的 UV 去了哪里？

A、B 独立时都可以用整页 `[0,1]`。

以 2048² 空页、2 像素间距、未旋转完整帧为例，A、B 的横向起点分别是 2 和 68，归一化后为 `2/2048` 和 `68/2048`。

若子帧在 A 内起点为 4，还要把 4 加回去。画面不应变，但绑定对象和 UV 都变了。仍假设整图范围就是本图标的自定义程序，可能采到邻图。

1. **先证实开关。** CCGame 的 WebGL 初始化在管理器存在且不清理图像缓存的条件下默认启用。

   运行时看 `cc.dynamicAtlasManager.enabled`，不能用选项截图代替实际路径。

2. **看整张源纹理。** `CCTexture2D._checkPackable` 核对压缩、图像、宽高和配置。配置哈希涵盖过滤、寻址、格式、mip 等，与参考配置比较。

   它不是材质哈希。节点显示 64×64 不能让一张超限原图获得资格。

3. **找首次使用。** `Simple.updateRenderData` 进 `packToDynamicAtlas`，检查加载和既有打包状态。

   `manager` 再看开关和本页空间，普通编辑器分支不插入。

4. **从放置到绑定。** `Atlas.insertSpriteFrame` 在当前页按源纹理标识查位置，未命中才按整张源图排布。周边防渗色可能多次写入。

   帧保存旧纹理及坐标，改写纹理和矩形并重算 UV；组装器发现绑定变化后还要更新材质。

假定 A、B、C 原本各用一页，连续兼容，单相机、单匹配 Pass、缓冲充足。入页前各画一次，入同页后，新材质哈希与实际掩码都相同，才有机会通过普通分批判断。

若共用所有其他条件，原来的两处切换才可能消失。穿插文字、改混合、加模板或改变渲染目标都可能让命令数不降。合图没有减少图标本身的顶点或覆盖面积。

<a name="reading"></a>

### 源码精读：两张 64×64 小图从独立纹理变成同页，哪些值变了？

**1. 先排除根本不具备资格的输入**<br>
[CCTexture2D.js:950–965](../../engine/2.4.15engine/cocos2d/core/assets/CCTexture2D.js#L950-L965)

```js
_checkPackable () {
    let dynamicAtlas = cc.dynamicAtlasManager;
    if (!dynamicAtlas) return;

    if (this._isCompressed()) {
        this._packable = false;
        return;
    }

    let w = this.width, h = this.height;
    if (!this._image ||
        w > dynamicAtlas.maxFrameSize || h > dynamicAtlas.maxFrameSize ||
        this._getHash() !== dynamicAtlas.Atlas.DEFAULT_HASH) {
        this._packable = false;
        return;
    }
```

这里查整张 Texture2D。压缩纹理、缺图像、宽高超限或配置哈希和默认值不符，都会失去资格。把节点缩小到 64×64 并没有改掉源纹理的这些条件。

**2. 检查管理器到底有没有接收这张图**<br>
[manager.js:137–154](../../engine/2.4.15engine/cocos2d/core/renderer/utils/dynamic-atlas/manager.js#L137-L154)

```js
insertSpriteFrame (spriteFrame) {
    if (CC_EDITOR) return null;
    if (!_enabled || _atlasIndex === _maxAtlasCount ||
        !spriteFrame || spriteFrame._original) return null;

    if (!spriteFrame._texture.packable) return null;

    let atlas = _atlases[_atlasIndex];
    if (!atlas) {
        atlas = newAtlas();
    }

    let frame = atlas.insertSpriteFrame(spriteFrame);
    if (!frame && _atlasIndex !== _maxAtlasCount) {
        atlas = newAtlas();
        return atlas.insertSpriteFrame(spriteFrame);
    }
    return frame;
```

开关关闭、已经入页、不可打包都会提前返回。当前页放不下时才尝试新页。返回空值意味着这次没有可供切换的新坐标，不应先把全部 50 枚都算到同一页。

**3. 手算第二张图的横向起点**<br>
[atlas.js:81–95](../../engine/2.4.15engine/cocos2d/core/renderer/utils/dynamic-atlas/atlas.js#L81-L95)

```js
    sx += this._x;
    sy += this._y;

    this._x += width + space;

    this._dirty = true;
}

let frame = {
    x: sx,
    y: sy,
    texture: this._texture
}

this._innerSpriteFrames.push(spriteFrame);
```

帧原坐标上加的是当前页内偏移，写完后游标再前进源纹理宽度加间距。初值 2、宽 64、间隔 2，下一张起点就是 68。子帧若自带横向偏移 4，还要再加 4。

**4. 看精灵帧怎样切页而不改节点位置**<br>
[CCSpriteFrame.js:634–647](../../engine/2.4.15engine/cocos2d/core/assets/CCSpriteFrame.js#L634-L647)

```js
_setDynamicAtlasFrame: function (frame) {
    if (!frame) return;

    this._original = {
        _texture : this._texture,
        _x : this._rect.x,
        _y : this._rect.y
    }

    this._texture = frame.texture;
    this._rect.x = frame.x;
    this._rect.y = frame.y;
    this._calculateUV();
},
```

先留下旧纹理和矩形起点，再换成图集纹理、写入新坐标并重算 UV。新页宽 2048 时两张完整帧的起始 u 分别是 `2/2048` 与 `68/2048`。这里没有重排节点，交错的其他状态仍会打断批次。

## 工程实验：DynamicAtlasProbe 切换两组 30 张 PNG

通过编辑器导入 30 张独立的 64×64 PNG，不预先打静态图集。

`compatibleGroup` 放 30 个相邻的默认 Sprite；`interruptedGroup` 使用同样的图片，每项再插入独立字形页的 Label；另一轮换成 Mask。

把控制脚本放在两组之外，项目片段如下：

```ts
function showCompatible(plain: cc.Node, mixed: cc.Node, value: boolean) {
    plain.active = value;
    mixed.active = !value;
    cc.log(cc.dynamicAtlasManager.enabled, cc.dynamicAtlasManager.atlasCount);
}
```

先关合图并重启预览，分别记录两组；按本版项目配置或初始化方式打开，再从冷启动重做。记首个可见帧、稳定滚动帧、实际纹理身份、UV、页数、DrawCall 与纹理内存。

再逐项试超限图片、独立材质和不同访问顺序。保留实际采样要求，不能为了合图把像素风强改成模糊图。

<a name="lab"></a>

在本课目录运行[独立实验](src/main.ts)。用先后到达的图片模拟行式排布；只取默认尺寸和人为缩小的 200×200 页，未模拟驱动复制、模板额外几何和超出页数上限的情况。

```powershell
deno run src/main.ts
```

**模型结果**　同样 30 张图片，改变提交顺序

| 排列 | 关闭合图 | 开启合图 |
| --- | --- | --- |
| 连续提交 | 30 段 | 1 段 |
| 交错提交 | 60 段 | 60 段 |

<details>
<summary>展开完整运行日志</summary>

```text
商城 50 张：50→1 段，前两张 u=0.0009765625,0.033203125
30 张关闭→开启：连续 30→1，交错 60→60
超宽/中间点采样/缩小页：30/3/4 段
两轮共 30 次占位，页净载荷 16 MiB
```

</details>

**日志读法：** 交错组始终有 30 个图标加 30 段文字；第三行分别是全部宽 1024、只有第 15 张点采样、每页只容下 `3×3` 张。

最后一行同一集合连续使用两遍，当前页的相同纹理只占位一次，不能据此推断真实上传次数。

2048²、RGBA8 的一页基础级就是 16 MiB，即使有效区域只占很少一部分。

## 背包首次打开卡顿，后续却很流畅

比较启动时大量图片一起解码、上传、入页、刷新 RenderData 的时间线与稳定滚动。用静态页放常驻图标；动态组合只创建可见项，分帧预热必要图片。

若页面只停留很短，稳定帧收益未必抵得过首开等待。重复出入时另数原图、CPU 副本与动态页，一个仍活跃的帧可能令大页不能及时回收。

开关 setter 关闭时解除场景事件，并不会在这一行逐页还原。`reset` 与页面恢复才处理有效帧和页的回收。

再看一个边界：初值中页数限制为 5，但页满重试先比较零基索引是否不等于上限，再自增建页。当前索引 4 时仍可重试并到达 5。

不要把配置数字当作已分配页数或依赖这个边界。

<a name="practice"></a>

## 练习

1. **概念：** 什么时候能减少纹理造成的分段？
2. **应用：** 静态页、动态页、独立纹理分别适合什么？
3. **排错：** 开启后没降又出现彩边怎么办？

<details>
<summary>展开参考答案</summary>

1. 相邻对象最终绑定同页且其他状态兼容。仅仅开启管理器不够。
2. 固定同屏元素、运行期才组合的同类小图、大图或独立生命周期资源。用首次开销、更新粒度与驻留时间复核选择。
3. 先查实际入页与状态边界，再查线性过滤、留边、复制和缩放；对照关合图的一次干净启动。

</details>

<a name="sources"></a>

## 源码定位

<details>
<summary>按讲解顺序查阅 · 17 处源码</summary>

**两张 64×64 图片的 UV 去了哪里？**

- CCGame 的 WebGL 初始化　[CCGame.js:469](../../engine/2.4.15engine/cocos2d/core/CCGame.js#L469)
- CCTexture2D._checkPackable　[CCTexture2D.js:950](../../engine/2.4.15engine/cocos2d/core/assets/CCTexture2D.js#L950)
- 配置哈希　[CCTexture2D.js:1078](../../engine/2.4.15engine/cocos2d/core/assets/CCTexture2D.js#L1078)
- 参考配置　[atlas.js:25](../../engine/2.4.15engine/cocos2d/core/renderer/utils/dynamic-atlas/atlas.js#L25)
- Simple.updateRenderData　[simple.js:29](../../engine/2.4.15engine/cocos2d/core/renderer/webgl/assemblers/sprite/2d/simple.js#L29)
- packToDynamicAtlas　[assembler-2d.js:136](../../engine/2.4.15engine/cocos2d/core/renderer/assembler-2d.js#L136)
- manager　[manager.js:137](../../engine/2.4.15engine/cocos2d/core/renderer/utils/dynamic-atlas/manager.js#L137)
- Atlas.insertSpriteFrame　[atlas.js:28](../../engine/2.4.15engine/cocos2d/core/renderer/utils/dynamic-atlas/atlas.js#L28)
- 周边防渗色　[atlas.js:56](../../engine/2.4.15engine/cocos2d/core/renderer/utils/dynamic-atlas/atlas.js#L56)
- 帧保存旧纹理及坐标　[CCSpriteFrame.js:634](../../engine/2.4.15engine/cocos2d/core/assets/CCSpriteFrame.js#L634)
- 普通分批判断　[CCRenderComponent.js:245](../../engine/2.4.15engine/cocos2d/core/components/CCRenderComponent.js#L245)

**背包首次打开卡顿，后续却很流畅**

- 开关 setter　[manager.js:45](../../engine/2.4.15engine/cocos2d/core/renderer/utils/dynamic-atlas/manager.js#L45)
- reset　[manager.js:162](../../engine/2.4.15engine/cocos2d/core/renderer/utils/dynamic-atlas/manager.js#L162)
- 页面恢复　[atlas.js:117](../../engine/2.4.15engine/cocos2d/core/renderer/utils/dynamic-atlas/atlas.js#L117)
- 初值　[manager.js:6](../../engine/2.4.15engine/cocos2d/core/renderer/utils/dynamic-atlas/manager.js#L6)
- 页满重试　[manager.js:149](../../engine/2.4.15engine/cocos2d/core/renderer/utils/dynamic-atlas/manager.js#L149)
- 自增建页　[manager.js:13](../../engine/2.4.15engine/cocos2d/core/renderer/utils/dynamic-atlas/manager.js#L13)

</details>

## 本课小结与验收

用开关前后的两组记录解释一处真正消失的边界和一处仍然存在的边界，同时交代页内存与首开代价。第 52 课分开分析 Mask、Graphics、Spine 和粒子。

---

[上一课：50 拆批定位](../s50_batch_diagnosis/README.md)　·　[下一课：52 特殊渲染](../s52_special_renderers/README.md)

[课程首页](../README.md)　·　[全部课次](../课程大纲.md)
