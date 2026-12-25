# 第 51 课｜Dynamic Atlas 如何降低 DrawCall

Creator 3.8.7 · Web · Stage04<br>
[LevelUp L051 原课](https://notes.yoyoufun.cn/002-cocos/进阶课程/04_Renderer/L051-DynamicAtlas如何降低DrawCall.html) · [2.4.15 同课](../../learn_2.4cocoscreator/s51_dynamic_atlas/README.md)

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

1. **确认管理器。** `init` 按 `!macro.CLEANUP_IMAGE_CACHE` 初始化开关。项目探针看 `DynamicAtlasManager.instance`。

   不要仅凭声明中的默认值断言它正在运行。

2. **核对资格。** `SpriteFrame._checkPackable` 排除不合适的纹理、压缩格式、无图像和超限尺寸。帧宽高来自纹理，不能拿显示尺寸或 `rect` 代替。资格也可能来自反序列化。

3. **核对首次使用与采样器。** `Simple.updateRenderData` 会尝试合图。

   入口过滤不可用的帧；`insertSpriteFrame` 还明确检查缩小和放大都是 LINEAR、mip 过滤为 NONE。这不是旧版按纹理配置哈希筛选的做法。

4. **放置再改写。** `Atlas.insertSpriteFrame` 在当前页按源纹理标识查位置。未命中时按整张图的宽高分配，行尾不够就换行。防渗色操作可能复制多次。

   帧记录原纹理与原坐标，指向共享页后更新 UV。

假定 A、B、C 原本各用一页，连续兼容，单相机、单匹配 Pass、缓冲充足。

入页前各画一次，入同页后，RenderData 刷新纹理和数据哈希，还要在 `commitComp` 看缓冲、层、材质引用和模板阶段。

若共用所有其他条件，原来的两处切换才可能消失。穿插文字、改混合、加模板或改变渲染目标都可能让命令数不降。合图没有减少图标本身的顶点或覆盖面积。

<a name="reading"></a>

### 源码精读：两张 64×64 小图从独立纹理变成同页，哪些值变了？

**1. 先排除根本不具备资格的输入**<br>
[sprite-frame.ts:1175–1191](../../engine/3.8.7engine/cocos/2d/assets/sprite-frame.ts#L1175-L1191)

```ts
public _checkPackable (): void {
    const dynamicAtlas = dynamicAtlasManager;
    if (!dynamicAtlas) return;
    const texture = this._texture;

    if (!(texture instanceof Texture2D) || texture.isCompressed) {
        this._packable = false;
        return;
    }

    const w = this.width;
    const h = this.height;
    if (!texture.image
        || w > dynamicAtlas.maxFrameSize || h > dynamicAtlas.maxFrameSize) {
        this._packable = false;
        return;
    }
```

这里从 SpriteFrame 检查实际纹理类型、压缩、源图与宽高。不要把屏幕上的 64×64 当成源图宽高。通过这轮排除也不保证最终插入成功。

**2. 检查管理器到底有没有接收这张图**<br>
[atlas-manager.ts:188–210](../../engine/3.8.7engine/cocos/2d/utils/dynamic-atlas/atlas-manager.ts#L188-L210)

```ts
if (EDITOR_NOT_IN_PREVIEW) return null;
if (!this._enabled || this._atlasIndex >= this._maxAtlasCount
    || !spriteFrame || spriteFrame.original) return null;

if (!spriteFrame.packable) return null;

// hack for pixel game,should pack to different sampler atlas
const sampler = spriteFrame.texture.getSamplerInfo();
if (sampler.minFilter !== Filter.LINEAR || sampler.magFilter !== Filter.LINEAR || sampler.mipFilter !== Filter.NONE) {
    return null;
}

let atlas: Atlas | null = this._atlases[this._atlasIndex];
if (!atlas) {
    atlas = this.newAtlas();
}

const frame = atlas ? atlas.insertSpriteFrame(spriteFrame) : null;
if (!frame && this._atlasIndex < this._maxAtlasCount) {
    atlas = this.newAtlas();
    return atlas ? atlas.insertSpriteFrame(spriteFrame) : null;
}
return frame;
```

还要单独核对放大、缩小和 mip 过滤。把中间一枚改成点采样会在这里被拒绝。即使其他图都在同一页，这枚独立纹理仍可能把序列切成三段。

**3. 手算第二张图的横向起点**<br>
[atlas.ts:137–149](../../engine/3.8.7engine/cocos/2d/utils/dynamic-atlas/atlas.ts#L137-L149)

```ts
    sx += this._x;
    sy += this._y;

    this._x += width + space;
}

const frame = {
    x: sx,
    y: sy,
    texture: this._texture,
};

this._innerSpriteFrames.push(spriteFrame);
```

帧原坐标上加的是当前页内偏移，写完后游标再前进源纹理宽度加间距。初值 2、宽 64、间隔 2，下一张起点就是 68。子帧若自带横向偏移 4，还要再加 4。

**4. 看精灵帧怎样切页而不改节点位置**<br>
[sprite-frame.ts:1141–1154](../../engine/3.8.7engine/cocos/2d/assets/sprite-frame.ts#L1141-L1154)

```ts
public _setDynamicAtlasFrame (frame): void {
    if (!frame) return;

    this._original = {
        _texture: this._texture,
        _x: this._rect.x,
        _y: this._rect.y,
    };

    this._texture = frame.texture;
    this._rect.x = frame.x;
    this._rect.y = frame.y;
    this._calculateUV();
}
```

先留下旧纹理和矩形起点，再换成图集纹理、写入新坐标并重算 UV。新页宽 2048 时两张完整帧的起始 u 分别是 `2/2048` 与 `68/2048`。这里没有重排节点，交错的其他状态仍会打断批次。

## 工程实验：DynamicAtlasProbe 切换两组 30 张 PNG

通过编辑器导入 30 张独立的 64×64 PNG，不预先打静态图集。

`compatibleGroup` 放 30 个相邻的默认 Sprite；`interruptedGroup` 使用同样的图片，每项再插入独立字形页的 Label；另一轮换成 Mask。

把控制脚本放在两组之外，项目片段如下：

```ts
import { Node, DynamicAtlasManager } from 'cc';
function showCompatible(plain: Node, mixed: Node, value: boolean) {
    plain.active = value;
    mixed.active = !value;
    const atlas = DynamicAtlasManager.instance;
    console.log(atlas.enabled, atlas.atlasCount);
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

默认配置允许最多五页，不是启动时直接分配五页。`newAtlas` 先递增索引，小于限制才分配。页面 reset 会让仍有效的帧复原，销毁页再释放页纹理。

帧还保留原始信息，不能推断一合图就释放原纹理，也别永久缓存打包之后的 UV。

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
<summary>按讲解顺序查阅 · 14 处源码</summary>

**两张 64×64 图片的 UV 去了哪里？**

- init　[atlas-manager.ts:169](../../engine/3.8.7engine/cocos/2d/utils/dynamic-atlas/atlas-manager.ts#L169)
- SpriteFrame._checkPackable　[sprite-frame.ts:1175](../../engine/3.8.7engine/cocos/2d/assets/sprite-frame.ts#L1175)
- 帧宽高　[sprite-frame.ts:465](../../engine/3.8.7engine/cocos/2d/assets/sprite-frame.ts#L465)
- Simple.updateRenderData　[simple.ts:52](../../engine/3.8.7engine/cocos/2d/assembler/sprite/simple.ts#L52)
- 入口　[atlas-manager.ts:286](../../engine/3.8.7engine/cocos/2d/utils/dynamic-atlas/atlas-manager.ts#L286)
- insertSpriteFrame　[atlas-manager.ts:183](../../engine/3.8.7engine/cocos/2d/utils/dynamic-atlas/atlas-manager.ts#L183)
- Atlas.insertSpriteFrame　[atlas.ts:76](../../engine/3.8.7engine/cocos/2d/utils/dynamic-atlas/atlas.ts#L76)
- 防渗色操作　[atlas.ts:112](../../engine/3.8.7engine/cocos/2d/utils/dynamic-atlas/atlas.ts#L112)
- 帧记录原纹理与原坐标　[sprite-frame.ts:1141](../../engine/3.8.7engine/cocos/2d/assets/sprite-frame.ts#L1141)
- RenderData 刷新纹理和数据哈希　[render-data.ts:481](../../engine/3.8.7engine/cocos/2d/renderer/render-data.ts#L481)
- commitComp　[batcher-2d.ts:453](../../engine/3.8.7engine/cocos/2d/renderer/batcher-2d.ts#L453)

**背包首次打开卡顿，后续却很流畅**

- 默认配置　[atlas-manager.ts:51](../../engine/3.8.7engine/cocos/2d/utils/dynamic-atlas/atlas-manager.ts#L51)
- newAtlas　[atlas-manager.ts:153](../../engine/3.8.7engine/cocos/2d/utils/dynamic-atlas/atlas-manager.ts#L153)
- 页面 reset　[atlas.ts:197](../../engine/3.8.7engine/cocos/2d/utils/dynamic-atlas/atlas.ts#L197)

</details>

## 本课小结与验收

用开关前后的两组记录解释一处真正消失的边界和一处仍然存在的边界，同时交代页内存与首开代价。第 52 课分开分析 Mask、Graphics、Spine 和粒子。

---

[上一课：50 拆批定位](../s50_batch_breaks/README.md)　·　[下一课：52 特殊渲染](../s52_special_renderers/README.md)

[课程首页](../README.md)　·　[全部课次](../课程大纲.md)
