# 第 49 课｜两个 Sprite 在什么条件下可以合批

Creator 2.4.15 · WebGL · Stage04<br>
[LevelUp L049 原课](https://notes.yoyoufun.cn/002-cocos/进阶课程/04_Renderer/L049-两个Sprite在什么条件下可以合批.html) · [3.8.7 同课](../../learn_3.8cocoscreator/s49_sprite_batching/README.md)

> **关键点**　共用图集只解决了部分条件。先看两项是否相邻，再看材质、模板和缓冲能否继续追加。

**本课目标：** 从两个 Sprite 的实际提交顺序、状态和索引范围判断是否能合批，解释同图集为何不构成保证，并用单变量实验找到边界。

[源码精读](#reading) · [实验结果](#lab) · [练习](#practice) · [源码定位](#sources)

## 成就墙上 200 个图标都在同一图集，为什么仍画了几十次？

先展开一个成就项。图标后面有文字 Label，再后面是独立材质的进度圈 Ring。下一项又从 Icon 开始。

即使去掉所有图标名，只留下“图标页、文字页、进度圈程序”，连续区间还能合在一起吗？先从相邻两枚图标开始回答，不要拿 200 个节点直接推导 DrawCall。

![A 和 B 在同一图集。独立字形页的 Label 插在中间会切成三段，移到末尾可变为两段。](../../docs/cocos-creator-levelup/49.svg)

## 判断兼容：先看底层状态，再看能否连续追加

合批共享的是一段绘制需要的条件。两帧可以有不同 UV、变换和颜色，只要能写进各自顶点。

同页使它们有机会复用同一 Texture；但程序、Pass、采样规则、混合、深度、模板、层、顶点格式与缓冲都要能共用。相机、目标与排序还决定最终能否按预期呈现。

把这些列写成一份“批次指纹”用于排查，**不是说本版存在一个拼齐所有字段的哈希**。

限定 2.4.15 普通 WebGL Simple Sprite。`RenderFlow._render` 先调用源码中拼作 `_checkBacth` 的方法，再填缓冲。

直接判断比较材质哈希和剔除掩码，不是逐字段核对，也不是比较材质引用。Pass 的序列化将程序、相关状态、属性和宏纳入计算；再查是否有组件或缓冲切换主动收尾。

两个材质变体即使不是同一对象，仍可能处在相同状态。

## 画两个四边形：索引为什么要加 4？

在纸上令 A 的四个顶点按轮廓编号，三角形用 `0,1,2,0,2,3`。B 的顶点追加在后面，从 4 起算，索引变成 `4,5,6,4,6,7`。

总计 8 个顶点、12 个索引，可以放进一个范围。编号顺序不同，连三角形的方式也要相应改变。

本版四边形初始索引具体为 `0,1,2,1,3,2`，不是上面环绕编号的示意。

看 `Assembler2D.fillBuffers`：申请空间后重新取数组视图，复制顶点，再给局部索引加顶点基址。第二枚得到 `4,5,6,5,7,6`。

`ModelBatcher._flush` 按 `indiceOffset - indiceStart` 建立非空范围，`terminate` 收最后一段并上传。

每次进入收尾函数不一定产生模型。

把 A 和 B 中间插入一项不能共享状态的 Label。遍历从 A 切到文字时前段已封口；即使 B 又回到 A 的状态，也要重新开段。

这是按允许顺序不断追加与收尾的过程，不是把全场相同图片重新排序。

100 个静止对象与 100 个逐帧移动或修改 Filled 范围的对象，批次可能一样，CPU 生成数据和上传的代价却不同。

<a name="reading"></a>

### 源码精读：两张图能连着写，怎样知道这一批在哪里结束？

**1. 顺序是先检查、再写入**<br>
[render-flow.js:78–83](../../engine/2.4.15engine/cocos2d/core/renderer/render-flow.js#L78-L83)

```js
_proto._render = function (node) { // 渲染阶段由节点的渲染组件及其 assembler 填充批次缓冲区。
    let comp = node._renderComponent;
    comp._checkBacth(_batcher, node._cullingMask);
    comp._assembler.fillBuffers(comp, _batcher);
    this._next._func(node);
};
```

第二张图到达时先调用 `_checkBacth`，再执行自己的 `fillBuffers`。若检查触发结算，结束的是前一段，第二张图尚未写入。

**2. 同图集之外还要比较什么？**<br>
[CCRenderComponent.js:245–255](../../engine/2.4.15engine/cocos2d/core/components/CCRenderComponent.js#L245-L255)

```js
_checkBacth (renderer, cullingMask) {
    let material = this._materials[0];
    if ((material && material.getHash() !== renderer.material.getHash()) ||
        renderer.cullingMask !== cullingMask) {
        renderer._flush();

        renderer.node = material.getDefine('CC_USE_MODEL') ? this.node : renderer._dummyNode;
        renderer.material = material;
        renderer.cullingMask = cullingMask;
    }
}
```

这里直接比较材质哈希与裁剪掩码。相邻图标可以共享状态；若中间插入不相容的 Label，先从图标切到文字，再从文字切回图标，形成三段。

**3. 即使状态不变也可能用满缓冲**<br>
[mesh-buffer.js:140–150](../../engine/2.4.15engine/cocos2d/core/renderer/webgl/mesh-buffer.js#L140-L150)

```js
checkAndSwitchBuffer (vertexCount) {
    if (this.vertexOffset + vertexCount > 65535) {
        this.uploadData();
        this._batcher._flush();
        this.switchBuffer();
    }
},

requestStatic (vertexCount, indiceCount) {

    this.checkAndSwitchBuffer(vertexCount);
```

普通路径在追加顶点后会超过 65535 时上传、结算并切换。从空缓冲开始，16383 个四边形是 65532 点，再加 4 就超限。不能把这个阈值说成所有平台的固定批大小。

**4. 用游标差算本批范围**<br>
[model-batcher.js:135–151](../../engine/2.4.15engine/cocos2d/core/renderer/webgl/model-batcher.js#L135-L151)

```js
_flush () {
    let material = this.material,
        buffer = this._buffer,
        indiceCount = buffer.indiceOffset - buffer.indiceStart;
    if (!this.walking || !material || indiceCount <= 0) {
        return;
    }

    let effect = material.effect;
    if (!effect) return;

    // Generate ia
    let ia = this._iaPool.add();
    ia._vertexBuffer = buffer._vb;
    ia._indexBuffer = buffer._ib;
    ia._start = buffer.indiceStart;
    ia._count = indiceCount;
```

起点 0、两张图共写 12 个索引时，IA 的起点为 0、数量为 12。若没有新增索引，会提前返回。状态检查次数不等于实际生成的 Model 数。

**5. 没有下一张图时，谁负责最后一批？**<br>
[model-batcher.js:187–197](../../engine/2.4.15engine/cocos2d/core/renderer/webgl/model-batcher.js#L187-L197)

```js
terminate () {
    if (cc.dynamicAtlasManager && cc.dynamicAtlasManager.enabled) {
        cc.dynamicAtlasManager.update();
    }

    // flush current rest Model
    this._flush();

    for (let key in _buffers) {
        _buffers[key].uploadData();
    }
```

遍历结束后 `terminate` 仍会执行一次 `_flush`，再上传缓冲。因此 100 张完全相容的图即使中途一次都没断开，最后也不会漏掉那段 600 个索引。

## 工程实验：BatchingProbe 逐项破坏兼容条件

在编辑器中让 100 个 Simple Sprite 处于同一父级、相同颜色和默认材质，连续排列；先关动态合图、遮罩与额外排序。准备同一图集两帧和一张独立图。

项目片段假设所有引用已绑定：

```ts
function apply(items: cc.Sprite[], frames: cc.SpriteFrame[]) {
    cc.log('同页', frames[0].getTexture() === frames[1].getTexture());
    items.forEach((s, i) => { s.spriteFrame = frames[i % frames.length]; });
}
```

1. 先给全部对象同一帧，记实际帧耗时、DrawCall、纹理与材质；再交替给同页两帧，查 UV 与纹理身份。

2. 恢复基线，分别只给第 50 个换独立纹理、换另一种程序的材质、包一层 Mask。每轮恢复，记录前后两条边界。真实 Mask 要另计模板绘制。

3. 在第 50 与第 51 个之间插入一项带独立字形页的 Label，再移到队尾。比较遮挡、截图、提交序列和 CPU。不要在透明叠放受影响时保留重排。

<a name="lab"></a>

在本课目录运行[独立实验](src/main.ts)。完整日志的第二行依次为基线、同页不同帧、异页、特殊程序、模板上下文、切换缓冲、相同字段的新材质对象。

只模拟普通连续段，假定哈希非零且无碰撞；模板一组不构造真实遮罩。

```powershell
deno run src/main.ts
```

**模型结果**　100 个 Sprite，每次只改一项

| 提交条件 | 连续段数 |
| --- | --- |
| 基线或换同页帧 | 1 |
| 换页或特殊程序 | 3 |
| 模板变化或切缓冲 | 3 |
| 换同值新材质 | 1 |
| 独立 Label 从中间移到末尾 | 3 → 2 |

<details>
<summary>展开完整运行日志</summary>

```text
同缓冲两图：0,1,2,1,3,2,4,5,6,5,7,6；满缓冲可放 16383 个
100 个 Sprite：1 / 1 / 3 / 3 / 3 / 3 / 1
Label 居中 / 移到末尾：3 / 2
200 项：逐项 600 段，按层 3 段
```

</details>

**日志读法：** 末行是刻意取的极端：所有图标共用一组状态，全部文字共用第二组，所有进度圈共用第三组，三组彼此不兼容。逐项排列产生 `200 × 3` 段，按层连续只剩三段。

这不是对开头页面的跑分，真实字体页、相机、开关与缓冲都会改变数字。

## 状态没变也会拆开吗？

普通 MeshBuffer 在已用加申请顶点超过 65535 时上传、收尾并更换缓冲。

16383 个四边形用了 65532 点，再来 4 点就要换；仅 CPU 数组空间不够则可扩容，不必拆批。另有平台覆写分支，不要把 16383 当作全平台常数。

检查时把缓冲身份、顶点基址、索引起点和数量分栏，避免把项数看成字节偏移。

回到列表的 `Background、Icon、NameLabel、Badge`。先统一背景和图标可共用的图集，合并固定边框；高亮、裁剪等另做局部试验。

如果把所有背景搬到一个全局层会破坏 Item 复用、滚动裁剪和点击关系，不能为了少几次绘制就照做。

<a name="practice"></a>

## 练习

1. **概念：** 为什么要比较实际 Texture？
2. **应用：** 中间插入 Label 一定三段吗？
3. **排错：** 同页同材质还是分批？

<details>
<summary>展开参考答案</summary>

1. 不同帧名可能共享一页，视觉完全相同的两张图也可能是两个设备资源。
2. 只有它与前后都不兼容、两侧有内容且没有其他边界时才是三段。
3. 按条件记录实际 Pass、混合与模板、中间提交、几何格式及容量，再核对相机和目标。若重排后颜色不对，先恢复透明顺序。

</details>

<a name="sources"></a>

## 源码定位

<details>
<summary>按讲解顺序查阅 · 9 处源码</summary>

**判断兼容：先看底层状态，再看能否连续追加**

- RenderFlow._render　[render-flow.js:78](../../engine/2.4.15engine/cocos2d/core/renderer/render-flow.js#L78)
- 直接判断　[CCRenderComponent.js:245](../../engine/2.4.15engine/cocos2d/core/components/CCRenderComponent.js#L245)
- Pass 的序列化　[utils.js:30](../../engine/2.4.15engine/cocos2d/core/assets/material/utils.js#L30)

**画两个四边形：索引为什么要加 4？**

- 四边形初始索引　[render-data.js:57](../../engine/2.4.15engine/cocos2d/core/renderer/webgl/render-data.js#L57)
- Assembler2D.fillBuffers　[assembler-2d.js:100](../../engine/2.4.15engine/cocos2d/core/renderer/assembler-2d.js#L100)
- ModelBatcher._flush　[model-batcher.js:135](../../engine/2.4.15engine/cocos2d/core/renderer/webgl/model-batcher.js#L135)
- terminate　[model-batcher.js:187](../../engine/2.4.15engine/cocos2d/core/renderer/webgl/model-batcher.js#L187)

**状态没变也会拆开吗？**

- 普通 MeshBuffer　[mesh-buffer.js:140](../../engine/2.4.15engine/cocos2d/core/renderer/webgl/mesh-buffer.js#L140)
- 平台覆写分支　[mesh-buffer.js:269](../../engine/2.4.15engine/cocos2d/core/renderer/webgl/mesh-buffer.js#L269)

</details>

## 本课小结与验收

给出一对相邻提交，证明打破哪一项会产生首个边界，并验证恢复后边界消失。第 50 课把同一个特殊对象从头移到尾，定位是哪一次切换拆开了队列。

---

[上一课：48 绘制命令](../s48_webgl_draw/README.md)　·　[下一课：50 拆批定位](../s50_batch_diagnosis/README.md)

[课程首页](../README.md)　·　[全部课次](../课程大纲.md)
