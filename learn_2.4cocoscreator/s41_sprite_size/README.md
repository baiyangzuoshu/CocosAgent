# 第 41 课｜Sprite 从 SpriteFrame 到 RenderData 经历了什么

Creator 2.4.15 · Web · Stage04<br>
[LevelUp L041 原课](https://notes.yoyoufun.cn/002-cocos/进阶课程/04_Renderer/L041-Sprite从SpriteFrame到RenderData经历了什么.html) · [3.8.7 同课](../../learn_3.8cocoscreator/s41_sprite_frame/README.md)

> **关键点**　换图不仅可能改变 UV，还可能通过尺寸策略触发布局。要固定按钮位置，先固定图标的占位尺寸。

**本课目标：** 解释 SpriteFrame 怎样决定 Sprite 的采样区域和几何，区分尺寸策略、裁边、类型、渲染数据与批次的变化。

[源码精读](#reading) · [实验结果](#lab) · [练习](#practice) · [源码定位](#sources)

## 异步图标刚到，列表 Item 的按钮为什么跳了一下？

横向 Layout 里图标排在按钮之前。图片还没加载时用占位帧，回调只改了 `icon.spriteFrame`，新图标却把按钮带着一起移了。

两帧来源是同一张图集，而且原图画布都是 `100×100`。如果没有换纹理，是什么改变了布局？先记下图标的 `SizeMode`：它是 `TRIMMED`。

## 从图片区域到渲染组件

Texture 是被采样的像素资源。SpriteFrame 引用其中一个区域，并记录原始尺寸、裁后矩形、偏移、是否旋转以及九宫格边界等信息。

Sprite 把这些输入同当前尺寸、锚点、颜色、变换和材质组合起来。Renderer 需要可提交的几何与状态，而不是一张“图标”这个概念。

RenderData 是两者之间可以更新和复用的数据。

在非编辑器的 spriteFrame setter，同一帧引用会早退。

不同则到 `_applySpriteFrame`，纹理不同才经过这里的材质更新；已加载帧的尺寸应用独立进行，最后标脏顶点。

若帧没加载好，要另看监听与停绘，不能拿已就绪帧的结果解释所有异步过程。

只平移 `node.x` 时查世界顶点，调 `node.color` 看颜色写入。

换图才要从帧的 UV 计算追到 `Simple.updateRenderData`：尝试合图，若几何脏，写入四角 UV 和局部边界，再求世界顶点。索引在四边形初始化准备。

一次位置变化不要求重新生成整套数据。

## 同一个帧，为什么有四种画法？

从组装器工厂按类型追下去：Simple 用四角表示一个矩形；`Sliced` 用 16 点、54 索引连出九格；`Tiled` 按重复次数加上两侧边区组织网格；水平 Filled 调整边界与 UV，径向 Filled 则按角度生成三角形。

帧、尺寸、锚点、填充范围都可能触发更新，而不是每帧重建所有属性。

ScrollView 移动内容父级会影响子项的世界变换；若同时重新绑定每行、持续换图和改尺寸，测到的就不是单纯滚动成本。先让每项保持原帧做基线。

## 推导：画布相同，内容只有 60×80

占位图不裁边，正式图的可见内容位于原图正中，裁成 `60×80`。若图集宽 256，新帧从 x=64 开始、无旋转或翻转，U 区间为 `64/256` 到 `124/256`。

![原占位宽 100，裁边后可见内容宽 60。间距为 8，按钮左缘从 108 移到 68。](../../docs/cocos-creator-levelup/41.svg)

采样区与显示尺寸是不同的量。先比较四次单独操作：平移只动世界位置，调色主要改颜色，换同页帧会改 UV 且可能改尺寸，换异页帧还可能改变纹理绑定与合批。

保持材质、相机、遮罩与顺序不变再看结果。

<a name="reading"></a>

### 源码精读：同一纹理页内换帧，为什么按钮左缘会从 108 跳到 68？

**1. 找出不受换纹理条件控制的调用**<br>
[CCSprite.js:526–542](../../engine/2.4.15engine/cocos2d/core/components/CCSprite.js#L526-L542)

```js
let spriteFrame = this._spriteFrame;
const frameValid = spriteFrame && spriteFrame.isValid;
let newTexture = frameValid && spriteFrame.getTexture();

if (oldTexture !== newTexture) {
    this._updateMaterial();
}

if (newTexture && newTexture.loaded) {
    this._applySpriteSize();
}
else {
    this.disableRender();
    if (frameValid) {
        spriteFrame.once('load', this._applySpriteSize, this);
    }
}
```

比较纹理决定是否更新材质，应用尺寸却是另一个判断。新纹理已加载就立即计算尺寸，未就绪时先停绘，帧有效才登记一次加载回调。因此布局变化可能晚于最初的赋值。

**2. 用 100×100 和 60×80 分别走两个分支**<br>
[CCSprite.js:502–516](../../engine/2.4.15engine/cocos2d/core/components/CCSprite.js#L502-L516)

```js
_applySpriteSize () {
    if (!this.isValid || !this._spriteFrame || !this._spriteFrame.isValid) {
        return;
    }

    if (SizeMode.RAW === this._sizeMode) {
        var size = this._spriteFrame._originalSize;
        this.node.setContentSize(size);
    } else if (SizeMode.TRIMMED === this._sizeMode) {
        var rect = this._spriteFrame._rect;
        this.node.setContentSize(rect.width, rect.height);
    }

    this.setVertsDirty();
},
```

RAW 把原尺寸写给节点，TRIMMED 取裁剪矩形的宽高。CUSTOM 不进这两种尺寸写入，仍可要求重算顶点。想保住图标的固定占位，要区分节点尺寸和实际采样区域。

**3. 把孩子的尺寸变化接到父布局**<br>
[CCLayout.js:469–472](../../engine/2.4.15engine/cocos2d/core/components/CCLayout.js#L469-L472)

```js
child.on(NodeEvent.SIZE_CHANGED, this._doLayoutDirty, this);
child.on(NodeEvent.POSITION_CHANGED, this._doLayoutDirty, this);
child.on(NodeEvent.ANCHOR_CHANGED, this._doLayoutDirty, this);
child.on('active-in-hierarchy-changed', this._doLayoutDirty, this);
```

Layout 监听孩子的 `SIZE_CHANGED`。若横向布局按图标宽度再留 8 像素，宽度由 100 变 60，下一项起点就是 108 变 68。按钮没换图也能移动，原因是前一个占位变窄了。

## SpriteDataProbe：先固定帧，再单独改几何

用编辑器创建 `SimpleSprite`、`SlicedSprite`、`TiledSprite`、`FilledSprite`，使用同一张带明显边框的 SpriteFrame，通过编辑器配置九宫格。

四个节点均用 `CUSTOM`，初始 `200×100`。一次只切到 `320×160`，观察边角缩放和重复密度；复原后只调成红色，再单独改变水平填充的 `fillRange`。

比较静止组与连续改变进度的 CPU 工作。只用公开接口记录帧、纹理和尺寸，不手改资源文件或依赖私有渲染数组。

```ts
for (const icon of this.sprites) {
    const frame = icon.spriteFrame;
    console.log(icon.type, frame && frame.name, frame && frame.getTexture(), icon.node.getContentSize());
    icon.node.setContentSize(320, 160);
}
```

在另一轮用 `icon.node.color = cc.Color.RED`。

<a name="lab"></a>

在本课目录运行[独立实验](src/main.ts)：

```powershell
deno run src/main.ts
```

**模型结果**　图标尺寸与下一个按钮的位置

| 尺寸模式 | 图标尺寸 | 按钮左缘 |
| --- | --- | --- |
| RAW | 100 × 100 | 108 → 108 |
| TRIMMED | 60 × 80 | 108 → 68 |
| CUSTOM | 100 × 100 | 108 → 108 |

<details>
<summary>展开完整运行日志</summary>

```text
RAW: 100×100 按钮左缘108→108
TRIMMED: 60×80 按钮左缘108→68
CUSTOM: 100×100 按钮左缘108→108
同页true U=0.25..0.484375
200×100: Simple/Sliced/Tiled/Filled 4/6 16/54 112/168 4/6 半条宽100
320×160: Simple/Sliced/Tiled/Filled 4/6 16/54 200/300 4/6 半条宽160
```

</details>

**日志读法：** 前三组只切换列表 Item 的帧，假设左起排布、间隔 8、不缩放、不调整子项尺寸。

末两行是另一组独立的四类型试验：帧为 `60×80`，四边 inset 都是 10，中心块 `40×60`。

初始横向重复 `180/40=4.5`，纵向 `80/60`，加上边区共 7 列 4 行；放大后变成 10 列 5 行。

每格四个顶点、六个索引，水平 Filled 只展示左边一半。模型只计算边界和数量，没有加载图片或预测 DrawCall。

## 跳动与批次增加，是同一个原因吗？

`RAW` 取原图，`TRIMMED` 取裁后矩形，`CUSTOM` 保留已有尺寸。

这里 TRIMMED 的宽度由 100 缩到 60，Layout 监听尺寸，在 `AFTER_UPDATE` 有更新机会。固定容器只让外层 Layout 读取稳定尺寸。

别把 `sizeMode` 与 Simple 的 `trim` 混为一谈：对固定 `100×100`、居中锚点，计算边界时，开启 trim 可铺满节点，关闭则保留原画布里 60×80 的相对范围。

偏移不为零时，图案还可能在框内移动。

若装备列表原先共享一页，活动图标改用独立 PNG，批次可能因纹理交替而增加。先恢复原帧验证，再考虑按使用寿命组织图集、Bundle 或符合条件的动态合图。

若图案显示错误，查旋转、边框和填充；完全不显示则核对激活、组件、有效帧、材质和相机。

<a name="practice"></a>

## 练习

1. **概念：** 同一张纹理为何能显示不同图案？
2. **应用：** 换图后才切 CUSTOM，旧宽度会回来吗？
3. **排错：** 同页后仍拆批，应否继续打包？

<details>
<summary>展开参考答案</summary>

1. 不同帧指定了不同的采样区域，UV 不必相同。
2. 不会。先固定占位或显式恢复尺寸，再绑定新图。
3. 先看实际材质、渲染状态、遮罩和相邻提交顺序。一页纹理不是合批的充分条件。

</details>

<a name="sources"></a>

## 源码定位

<details>
<summary>按讲解顺序查阅 · 14 处源码</summary>

**从图片区域到渲染组件**

- spriteFrame setter　[CCSprite.js:195](../../engine/2.4.15engine/cocos2d/core/components/CCSprite.js#L195)
- _applySpriteFrame　[CCSprite.js:518](../../engine/2.4.15engine/cocos2d/core/components/CCSprite.js#L518)
- 尺寸应用　[CCSprite.js:502](../../engine/2.4.15engine/cocos2d/core/components/CCSprite.js#L502)
- 颜色写入　[assembler-2d.js:29](../../engine/2.4.15engine/cocos2d/core/renderer/assembler-2d.js#L29)
- 帧的 UV 计算　[CCSpriteFrame.js:662](../../engine/2.4.15engine/cocos2d/core/assets/CCSpriteFrame.js#L662)
- Simple.updateRenderData　[simple.js:29](../../engine/2.4.15engine/cocos2d/core/renderer/webgl/assemblers/sprite/2d/simple.js#L29)
- 四边形初始化　[assembler-2d.js:20](../../engine/2.4.15engine/cocos2d/core/renderer/assembler-2d.js#L20)

**同一个帧，为什么有四种画法？**

- 组装器工厂　[index.js:19](../../engine/2.4.15engine/cocos2d/core/renderer/webgl/assemblers/sprite/index.js#L19)
- Sliced　[sliced.js:137](../../engine/2.4.15engine/cocos2d/core/renderer/webgl/assemblers/sprite/2d/sliced.js#L137)
- Tiled　[tiled.js:75](../../engine/2.4.15engine/cocos2d/core/renderer/webgl/assemblers/sprite/2d/tiled.js#L75)
- 水平 Filled　[bar-filled.js:58](../../engine/2.4.15engine/cocos2d/core/renderer/webgl/assemblers/sprite/2d/bar-filled.js#L58)

**跳动与批次增加，是同一个原因吗？**

- Layout 监听尺寸　[CCLayout.js:469](../../engine/2.4.15engine/cocos2d/core/components/CCLayout.js#L469)
- AFTER_UPDATE　[CCLayout.js:445](../../engine/2.4.15engine/cocos2d/core/components/CCLayout.js#L445)
- 计算边界　[simple.js:52](../../engine/2.4.15engine/cocos2d/core/renderer/webgl/assemblers/sprite/2d/simple.js#L52)

</details>

## 本课小结

帧决定取样，Sprite 决定显示规则，组装器组织渲染数据。下一课从一个四边形出发，手算顶点、UV、颜色和索引。

---

[上一课：40 相机与可见性](../s40_group_camera/README.md)　·　[下一课：42 几何组装](../s42_quad_buffer/README.md)

[课程首页](../README.md)　·　[全部课次](../课程大纲.md)
