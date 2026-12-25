# 第 33 课｜Texture、SpriteFrame、Atlas 为什么不是同一个对象

Creator 3.8.7 · Web · Stage03<br>
[LevelUp L033 原课](https://notes.yoyoufun.cn/002-cocos/进阶课程/03_Runtime_Assets/L033-Texture_SpriteFrame_Atlas为什么不是同一个对象.html) · [2.4.15 同课](../../learn_2.4cocoscreator/s33_frame_coordinates/README.md)

> **关键点**　图集负责查找，精灵帧描述区域，纹理保存像素。只显示一枚图标也可能需要保留整页纹理。

**本课目标：** 能按身份区分 Texture、SpriteFrame、Atlas 与 Sprite 组件，解释切换图标时改变了哪层引用，估算图集实际占用的基础像素量。

[源码精读](#reading) · [实验结果](#lab) · [练习](#practice) · [源码定位](#sources)

## 背包只显示 10 个图标，为什么 `items.plist` 的整页纹理还在？

背包有 100 个图标，打包到一张图集里。当前可见区域只有 10 个。把这些 Sprite 的帧字段全部清空，显存读数也没有立即下降。

先回答一个更小的问题：假如只显示其中 **1 个**，GPU 会只保留它对应的矩形吗？

![一页纹理被切成多个区域。图集可以按名字找到某一帧，精灵帧只引用其中一块。](../../docs/cocos-creator-levelup/33.svg)

## 一、从像素到组件，四个名字分别指谁？

1. **Texture。** 看纹理宽高、像素格式、采样设置和图形设备实际使用的图像。按整页创建时，纹理不会因为某个图标暂时离开可见区而变小。

2. **SpriteFrame。** 除了指向纹理，还描述矩形、裁剪前尺寸、偏移、打包旋转和切片边界。它可以只描述区域，不必再复制该区域全部像素。

3. **Atlas。** `items.plist` 描述图标的组织关系，实际像素另有纹理文件。运行时从 `SpriteAtlas` 按键取得帧。

   业务说“加载图集”时，要问拿到的是帧表、某一帧，还是底层贴图。

4. **Sprite。** 组件的 `spriteFrame` 字段选择要显示的帧。给选中按钮换帧，无需重建节点。只换一个组件的引用不等于修改共享帧本身；后者可能影响其他使用者。

**3.8.7 源码与迁移。** Texture2D 设置图像层参数时按图像处理尺寸与格式。

帧通过 rect 等描述保存区域；本版用 `frame.texture` 取 `TextureBase`，本例只看普通 `Texture2D`，不要照搬旧式 `frame.getTexture()`。

`SpriteAtlas.getSpriteFrame` 按键取已有帧；图集的 getTexture 仍只尝试从首个键取得纹理，不能证明所有帧都同页。

## 二、共享有什么收益，代价又在哪里？

100 个 Sprite 可以共用同一帧，也可以用 100 个不同的帧共用同一页。后一种情况下几何取样不同，纹理切换仍有机会减少。

图案改成另一页时反而可能引入新文件、解码、上传和分批。材质、混合、遮罩和绘制顺序仍能阻止合批，不能从“一张图集”推断“一次 DrawCall”。

设 `items` 的底图为 `2048 × 2048`、未压缩 RGBA8，磁盘 PNG 只有约 1.2 MB。

基础级仍是 `2048 × 2048 × 4 = 16,777,216` 字节，即 16 MiB。

完整 mip 链对这种正方形纹理大约再加三分之一；实际格式、对齐、CPU 解码副本和驱动开销另计。显示十个图标不能把 16 MiB 简单除以十。

全部撤下也要回到第 32 课，查其他页面、静态依赖和缓存是否仍需要这页。

## 三、TextureLayerProbe：从帧追纹理，再做合图对照

用 3.8.7 编辑器在 `assets/resources/texture-lab/` 导入 `icon-a.png`、`icon-b.png`，准备两个 Sprite。

将组件字段 `spriteA`、`spriteB` 绑定好。先静态显示不同图片，再让 `TextureLayerProbe` 动态加载一帧。

以下片段假定两个目标都有效且在本次实验中不切页；长期使用还要遵守上一课的持有约定。

在文件开头从 `cc` 模块导入 `resources`、`SpriteFrame`，以下放在组件方法内。

<details>
<summary>展开工程脚本 · TypeScript（9 行）</summary>

```ts
resources.load('texture-lab/icon-a/spriteFrame', SpriteFrame, (err, frame) => {
    if (err || !(frame instanceof SpriteFrame)) { console.error(err); return; }
    const texture = frame.texture;
    if (!texture) { console.error('纹理未就绪'); return; }
    console.log(frame.name, texture.name, texture.width, texture.height);
    this.spriteA.spriteFrame = frame;
    this.spriteB.spriteFrame = frame;
    console.log(this.spriteA.spriteFrame === this.spriteB.spriteFrame);
});
```

</details>

- **A，追身份。** 记录帧名、纹理名和尺寸。名称相似不能替代对象相等，检查两者类型和矩形。
- **B，共用帧。** 对比两处帧和纹理是否严格相同，再只给 A 换图。若只改引用，B 的选择应保持不变。

- **C，Auto Atlas。** 另用编辑器建立符合自动合图条件的测试目录，在目标 Web 构建中比较合图前后的真实页、矩形、DrawCall 与仅显示一帧时的页预算。

  不要把编辑器预览、构建最终合图和运行时动态合图混为一次操作；不手改 `.plist`、`.meta` 或构建产物。

<a name="reading"></a>

### 源码精读：同页换图标时，什么变了，什么没变？

**1. 按名字取得帧对象**<br>
[sprite-atlas.ts:84–93](../../engine/3.8.7engine/cocos/2d/assets/sprite-atlas.ts#L84-L93)

```ts
public getSpriteFrame (key: string): SpriteFrame | null {
    const sf = this.spriteFrames[key];
    if (!sf) {
        return null;
    }
    if (!sf.name) {
        sf.name = key;
    }
    return sf;
}
```

查的是图集已有的帧表。没找到就返回 `null`，找到则直接返回表里的对象。重复取同一枚图标不会在这里裁出一份新的像素存储。

**2. 从图集反向找到纹理**<br>
[sprite-atlas.ts:67–75](../../engine/3.8.7engine/cocos/2d/assets/sprite-atlas.ts#L67-L75)

```ts
public getTexture (): TextureBase | null {
    const keys = Object.keys(this.spriteFrames);
    if (keys.length > 0) {
        const spriteFrame = this.spriteFrames[keys[0]];
        return spriteFrame && spriteFrame.texture;
    } else {
        return null;
    }
}
```

这里实际取第一项的帧，再向它要纹理。对本题的单页图集，只剩一枚图标在显示，也可能仍引用整张 2048×2048 的页。多页或动态换页时要直接比较两枚帧各自的纹理。

**3. 区分整页尺寸和帧矩形**<br>
[sprite-frame.ts:1028–1039](../../engine/3.8.7engine/cocos/2d/assets/sprite-frame.ts#L1028-L1039)

```ts
const rect = self._rect;
const uv = self.uv;
const unbiasUV = self.unbiasUV;
const tex = self.texture;
const texw = tex.width;
const texh = tex.height;

if (self._rotated) {
    const l = texw === 0 ? 0 : rect.x / texw;
    const r = texw === 0 ? 1 : (rect.x + rect.height) / texw;
    const t = texh === 0 ? 0 : rect.y / texh;
    const b = texh === 0 ? 1 : (rect.y + rect.width) / texh;
```

`texw`、`texh` 来自纹理，`rect` 来自帧。若打包时发生旋转，横向边界就用 `rect.height`，纵向用 `rect.width`。两枚图标共享分母，不代表分子也相同。

**4. 用未旋转的两个矩形计算横向范围**<br>
[sprite-frame.ts:1085–1088](../../engine/3.8.7engine/cocos/2d/assets/sprite-frame.ts#L1085-L1088)

```ts
const l = texw === 0 ? 0 : rect.x / texw;
const r = texw === 0 ? 1 : (rect.x + rect.width) / texw;
const b = texh === 0 ? 1 : (rect.y + rect.height) / texh;
const t = texh === 0 ? 0 : rect.y / texh;
```

页宽 2048，帧宽 128。第一枚从 x = 0 开始，横向范围是 0 到 0.0625；第二枚从 128 开始，范围是 0.0625 到 0.125。换的是采样区域，不是把 16 MiB 的基础级存储切成 100 份按需分配。

## 四、矩形怎样变成 UV？

限制为未翻转、未旋转、没有额外偏移的帧。用左右边界分别除以纹理宽度，上下边界分别除以纹理高度。

例如左上角 `(128, 0)`、边长 128 的图标，横向区间为 `128/2048` 到 `256/2048`。

对照 `SpriteFrame._calculateUV` 中的旋转路径和未旋转写入顺序，旋转打包不仅改变宽高，还要重排角点。

动态合图切换也会改变当前取样区域，复验时先固定设置。

<a name="lab"></a>

在本课目录运行[独立实验](src/main.ts)：

```powershell
deno run src/main.ts
```

**模型结果**　按纹理页计算基础级占用

| 显示条件 | 纹理页数 | 基础级 |
| --- | --- | --- |
| 显示 10 枚 | 1 | 16 MiB |
| 只剩 1 枚 | 1 | 16 MiB |
| 再加另一页 | 2 | 32 MiB |

<details>
<summary>展开完整运行日志</summary>

```text
items.plist 帧数=100 显示=10 基础级=16 MiB
只留一个=16 MiB 另加一页=32 MiB
换前同帧=true 换后同帧=false 换后同页=true
两个矩形 UV 0,0,0.0625,0.0625 0.0625,0,0.125,0.0625
512×512=1 MiB
```

</details>

**日志读法：** 程序以 10 行、每行 10 个小图建立帧表，按纹理对象去重。UV 输出是归一化矩形边界，不是引擎完整的四顶点数组。

不同纹理对象假设有独立的存储；这是理论预算，不发 GPU 命令，也没有解析真实图集。

## 五、低端设备一开背包就退出

几张压缩 PNG 同时读取，解码后的像素与上传中的纹理可能短时并存。先看峰值发生在读取、解码还是上传，而非只看下载大小。

考虑按同屏时间和使用寿命拆页，把常驻小图和短时大图分开；再看更新频率、空白率、采样兼容性、设备最大纹理限制和压缩格式支持。分批加载能否降低峰值要在设备上复测。

<a name="practice"></a>

## 练习

1. **概念：** 20 枚帧等于 20 份像素吗？
2. **应用：** 一张 512×512 RGBA8 不开 mip 的基础级有多大？
3. **排错：** 合图后批次未降、边缘还串色，按哪个顺序查？

<details>
<summary>展开参考答案</summary>

1. 不一定，先比较底层纹理身份。若共用同一页，按页计一次。
2. `512 × 512 × 4 = 1,048,576` 字节，即 1 MiB。

3. 确认实际页与帧键，核对材质、遮罩和相邻提交；串色则查过滤、边距、缩放、压缩和旋转。若帧连纹理都取不到，先看加载错误、实际类型和初始化。

</details>

<a name="sources"></a>

## 源码定位

<details>
<summary>按讲解顺序查阅 · 9 处源码</summary>

**一、从像素到组件，四个名字分别指谁？**

- Texture2D 设置图像层参数　[texture-2d.ts:121](../../engine/3.8.7engine/cocos/asset/assets/texture-2d.ts#L121)
- rect 等描述　[sprite-frame.ts:357](../../engine/3.8.7engine/cocos/2d/assets/sprite-frame.ts#L357)
- frame.texture　[sprite-frame.ts:432](../../engine/3.8.7engine/cocos/2d/assets/sprite-frame.ts#L432)
- SpriteAtlas.getSpriteFrame　[sprite-atlas.ts:84](../../engine/3.8.7engine/cocos/2d/assets/sprite-atlas.ts#L84)
- 图集的 getTexture　[sprite-atlas.ts:67](../../engine/3.8.7engine/cocos/2d/assets/sprite-atlas.ts#L67)

**四、矩形怎样变成 UV？**

- SpriteFrame._calculateUV　[sprite-frame.ts:1025](../../engine/3.8.7engine/cocos/2d/assets/sprite-frame.ts#L1025)
- 旋转路径　[sprite-frame.ts:1035](../../engine/3.8.7engine/cocos/2d/assets/sprite-frame.ts#L1035)
- 未旋转写入顺序　[sprite-frame.ts:1116](../../engine/3.8.7engine/cocos/2d/assets/sprite-frame.ts#L1116)
- 动态合图切换　[sprite-frame.ts:1141](../../engine/3.8.7engine/cocos/2d/assets/sprite-frame.ts#L1141)

</details>

## 本课小结

帧选取一块，纹理承担整页，图集组织查找，Sprite 决定使用哪一帧。

**下一课**追同一组资源发布到远程后，包入口和图片版本如何保持一致。

---

[上一课：32 依赖与持有](../s32_asset_ownership/README.md)　·　[下一课：34 发布与回滚](../s34_bundle_version/README.md)

[课程首页](../README.md)　·　[全部课次](../课程大纲.md)
