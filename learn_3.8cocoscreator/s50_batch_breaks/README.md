# 第 50 课｜哪些状态变化会打断合批

Creator 3.8.7 · Web · Stage04<br>
[LevelUp L050 原课](https://notes.yoyoufun.cn/002-cocos/进阶课程/04_Renderer/L050-哪些状态变化会打断合批.html) · [2.4.15 同课](../../learn_2.4cocoscreator/s50_batch_diagnosis/README.md)

> **关键点**　特殊状态插在中间，进入和恢复各形成一道边界。找到第一对不兼容的提交，再验证把状态恢复后能否合并。

**本课目标：** 解释普通状态中插入一个特殊状态会新增几段；从资源、Render State、几何和上下文四方面找到真正的打断点，并用移动与还原验证。

[源码精读](#reading) · [实验结果](#lab) · [练习](#practice) · [源码定位](#sources)

## 列表第 20 个按钮加了发光材质，为什么前后都多出边界？

原先一整排按钮共用默认 UI 材质，第 20 个换成闪白程序。如果前 19 个已经形成一段，下一个图元要求另一套状态，Renderer 只能先收尾。

画完高亮项再遇到第 21 个，状态虽然恢复，原来的范围却已经封口。以 40 项为例，`19 + 1 + 20` 是三段，不是两种状态就一定两段。

![40 个按钮中高亮第 20 项，普通、高亮、普通三段的长度依次是 19、1、20。](../../docs/cocos-creator-levelup/50.svg)

## 六种打断，四层证据

1. **纹理。** 对比实际 Texture 与 Sampler；同页不同帧通常只换 UV，另一个纹理对象即使像素一样仍可能改绑定。

2. **程序与参数。** 材质名相同不能证明宏、Pass、参数布局和实际状态相同。它们与前项同属资源层。

3. **混合与深度。** 加法发光不能直接用普通 Alpha 的固定因子。连同 Depth、Cull、颜色写掩码一起在实际 Pass 核实。

4. **Mask 与 Stencil。** 进入时要写位、切到内容测试，退出还要恢复。它与上一项同属渲染状态，但会产生额外步骤。

5. **相机和层。** 视口、清除、目标、队列和透明前后关系构成上下文。另一台相机可能把同一段再画一次，而不是在原段中拆开一次。

6. **特殊组件和几何。** Graphics、Spine、Particle 的输入布局、数据来源或提交入口可能不同；即使材质不变，缓冲容量也可能迫使切换。

先确认日志没有改变对象。`getMaterialInstance` 在共享资源存在但实例尚未建立时会新建实例并通知组件。

`UIRenderer._onMaterialModified` 标记 Pass 需要更新，RenderData 刷新才取得新的材质。

只想观察就读 `getRenderMaterial`，它优先返回已有实例，否则取共享资源。

在 `commitComp` 收尾前记录新旧数据哈希、材质对象身份和模板阶段。即使数据哈希相等，新值为零也要求收尾。非零哈希由缓冲、层和纹理形成。

与旧版普通 Sprite 不同，**这里还直接比较材质引用**。改混合因子可能经 UIRenderer 的更新引入实例，单纯改顶点色则不一定。

`commitModel` 能让前面的普通范围提前结束。若启用了 2D 排序，还要看实际排序后的顺序。

仅记录 Sprite，可能会漏掉真正夹在它们之间的 Graphics。

<a name="reading"></a>

### 源码精读：顺着第 20 个按钮的材质变化找到两道边界

**1. 加法发光先改变了什么？**<br>
[ui-renderer.ts:605–616](../../engine/3.8.7engine/cocos/2d/framework/ui-renderer.ts#L605-L616)

```ts
public _updateBlendFunc (): void {
    // todo: Not only Pass[0].target[0]
    let target = this.getRenderMaterial(0)!.passes[0].blendState.targets[0];
    this._dstBlendFactorCache = target.blendDst;
    this._srcBlendFactorCache = target.blendSrc;
    if (this._dstBlendFactorCache !== this._dstBlendFactor || this._srcBlendFactorCache !== this._srcBlendFactor) {
        target = this.getMaterialInstance(0)!.passes[0].blendState.targets[0];
        target.blend = true;
        target.blendDstAlpha = BlendFactor.ONE_MINUS_SRC_ALPHA;
        target.blendDst = this._dstBlendFactor;
        target.blendSrc = this._srcBlendFactor;
        const targetPass = this.getMaterialInstance(0)!.passes[0];
```

先读当前渲染材质的混合因子。需要改变时才通过 `getMaterialInstance(0)` 取实例再改。即使图标纹理没变，当前材质对象也可能已经不同。

**2. 组件如何通知已有渲染数据？**<br>
[ui-renderer.ts:644–650](../../engine/3.8.7engine/cocos/2d/framework/ui-renderer.ts#L644-L650)

```ts
protected _onMaterialModified (idx: number, material: Material | null): void {
    if (this._renderData) {
        this._markForUpdateRenderData();
        this._renderData.passDirty = true;
    }
    super._onMaterialModified(idx, material);
}
```

有 RenderData 才会标记更新并置 `passDirty`。因此排查时除了比较编辑器里显示的共享资源，还要检查本次提交前渲染数据有没有重新取材质。

**3. 确认真正进入比较的引用**<br>
[render-data.ts:462–471](../../engine/3.8.7engine/cocos/2d/renderer/render-data.ts#L462-L471)

```ts
public updateRenderData (comp: UIRenderer, frame: SpriteFrame | TextureBase): void {
    if (this.passDirty) {
        this.material = comp.getRenderMaterial(0)!;
        this.passDirty = false;
        this.hashDirty = true;

        if (JSB && this._renderDrawInfo) {
            this._renderDrawInfo.setMaterial(this.material);
        }
    }
```

`passDirty` 为真时从第 0 槽取当前渲染材质，清除该标记并要求重算哈希。只恢复参数值，不一定让这里重新指回原来的共享材质。

**4. 分别代入第 20 项和第 21 项**<br>
[batcher-2d.ts:453–467](../../engine/3.8.7engine/cocos/2d/renderer/batcher-2d.ts#L453-L467)

```ts
if (this._currHash !== dataHash || dataHash === 0 || this._currMaterial !== mat
    || this._currDepthStencilStateStage !== depthStencilStateStage) {
    // Merge all previous data to a render batch, and update buffer for next render data
    this.autoMergeBatches(this._currComponent!);
    if (renderData && !renderData._isMeshBuffer) {
        this.updateBuffer(renderData.vertexFormat, bufferID);
    }

    this._currRenderData = renderData;
    this._currHash = renderData ? renderData.dataHash : 0;
    this._currComponent = comp;
    this._currTransform = transform;
    this._currMaterial = comp.getRenderMaterial(0)!;
    this._currDepthStencilStateStage = depthStencilStateStage;
    this._currLayer = comp.node.layer;
```

第 20 项从普通材质切到高亮，先结算 19 项，再把高亮记为当前材质。第 21 项换回普通材质又结算 1 项，最后剩 20 项。判断只对照当前段，不会回头搜索曾经出现过的相同材质。

**5. 确认你移动的真是提交顺序**<br>
[batcher-2d.ts:881–891](../../engine/3.8.7engine/cocos/2d/renderer/batcher-2d.ts#L881-L891)

```ts
private _flushRecordedUIRenderers (): void {
    if (!USE_SORTING_2D) return;
    const queue = this.getRecordedRendererInfoQueue();
    const length = queue.length;
    if (length === 0) return;

    queue.sort((a, b) => a.uiRenderer!.priority - b.uiRenderer!.priority);

    for (let i = 0; i < length; i++) {
        const info = queue[i];
        const render = info.uiRenderer;
```

启用额外 2D 排序时，记录队列还会按渲染器优先级排序。只有高亮确实到了提交队首或队尾，模型才会由三段变两段；不能只凭层级面板的位置下结论。

## 高亮按钮和列表 Mask 应该怎样处理？

只在高亮期间使用独立程序；若效果能用顶点色表达，先试不改材质；也可以把光效独立放到允许的层。先证明图像等价，再数收益。

把 `普通 A、高亮 B、普通 C` 改成 `A、C、B` 会改变叠放的半透明内容，不能为了合批任意换序。

另一方面，给所有对象统一使用同一份自定义程序也不意味着一定拆批，关键在实际状态和提交路径。

## 工程实验：BatchBreakProbe 移动同一个隔断

创建 `Container`，放入 30 个连续的 `NormalSprite` 和 1 个 `SpecialSprite`。

Normal 共用图集与材质；Special 只换独立纹理或不同程序的材质。先排除 Layout、额外排序、合图和重叠。

以下片段使用 `setSiblingIndex`，索引从 0 开始。

```ts
import { Node } from 'cc';
function moveSpecial(container: Node, special: Node, index: number) {
    if (special.parent !== container) return;
    special.setSiblingIndex(Math.min(container.children.length - 1, Math.max(0, index)));
}
```

分别传 0、15、30，记录实际顺序、首个边界和非空范围；再把特殊项放回中间，恢复材质与纹理。最后在原位置加 Mask 父节点，保证其他项的顺序不变。

此轮另列模板清理、形状绘制与恢复。每步只改变一项，记录帧耗时、截图和 DrawCall，不能用理论分段数代替全帧统计。

<a name="lab"></a>

在本课目录运行[独立实验](src/main.ts)。完整日志的第一行以 1 为起始序号，第二行模拟 31 项，第三行分别还原到居中基线再改一个条件。

```powershell
deno run src/main.ts
```

**模型结果**　30 个普通项和 1 个特殊项，改变特殊项的位置或状态

| 特殊项位置或状态 | 连续段数 |
| --- | --- |
| 队首 | 2 |
| 居中 | 3 |
| 队尾 | 2 |
| 恢复普通状态 | 1 |
| 居中改变模板上下文 | 3 |

只把中间项换成同值的新材质对象，模型得到 3 段。

<details>
<summary>展开完整运行日志</summary>

```text
第 20 个按钮：19+1+20，首个边界 19→20
队首/居中/队尾/恢复/模板：2/3/2/1/3
颜色/纹理/同值新材质/加法/分组/缓冲：1/3/3/3/3/3
```

</details>

这里用可读字段模拟相容性，固定普通单 Pass、无哈希碰撞与额外排序。模板组只数普通内容在不同上下文的连续区间，不生成真实 Mask。

相同字段的新实例仍是不同引用，因此第三组也有进入与离开两处边界。

## 故障：100 个 ScrollView Item 各有一个圆头像 Mask

先在可复现页面记录目标区域的提交。

临时禁用后一半，看异常边界还在不在，逐次缩小到一对邻居；若隐藏节点会触发布局或重新分配，就在固定帧的日志前缀上二分“是否已出现边界”。

这项条件一旦成立就不再变回去；“总段数恰好是二”不满足这一点。模型用这种方法找出第 20 项，找到以后仍要恢复现场、单独换回它再验证。

如果隔断来自每个头像的进出栈，尝试只保留可见项、用虚拟列表复用节点，或在裁剪边界等价时共用上层 Mask。

预裁圆形 Alpha 与专门的裁剪程序也是候选，但可能把成本换成透明角、纹理内存或额外采样。全关 Mask 只能诊断，不能交付一个越界的页面。

<a name="practice"></a>

## 练习

1. **概念：** 为什么特殊项从中间移到最后少一段？
2. **应用：** 把第 20、21 个都改成同一特殊状态，40 项会有几段？
3. **排错：** 恢复同一纹理仍没改善，是不是证明纹理无关？

<details>
<summary>展开参考答案</summary>

1. 最后不再需要恢复到普通状态，只有进入边界。
2. `19 + 2 + 19`，仍三段；前提是两个特殊项相互兼容。
3. 若还有材质或模板差异，另一条件足以保留两处边界。先重建单差异基线。

</details>

<a name="sources"></a>

## 源码定位

<details>
<summary>按讲解顺序查阅 · 10 处源码</summary>

**六种打断，四层证据**

- getMaterialInstance　[renderer.ts:196](../../engine/3.8.7engine/cocos/misc/renderer.ts#L196)
- UIRenderer._onMaterialModified　[ui-renderer.ts:644](../../engine/3.8.7engine/cocos/2d/framework/ui-renderer.ts#L644)
- RenderData 刷新　[render-data.ts:462](../../engine/3.8.7engine/cocos/2d/renderer/render-data.ts#L462)
- getRenderMaterial　[renderer.ts:249](../../engine/3.8.7engine/cocos/misc/renderer.ts#L249)
- commitComp　[batcher-2d.ts:453](../../engine/3.8.7engine/cocos/2d/renderer/batcher-2d.ts#L453)
- 缓冲、层和纹理　[render-data.ts:455](../../engine/3.8.7engine/cocos/2d/renderer/render-data.ts#L455)
- UIRenderer 的更新　[ui-renderer.ts:605](../../engine/3.8.7engine/cocos/2d/framework/ui-renderer.ts#L605)
- commitModel　[batcher-2d.ts:599](../../engine/3.8.7engine/cocos/2d/renderer/batcher-2d.ts#L599)
- 实际排序后的顺序　[batcher-2d.ts:881](../../engine/3.8.7engine/cocos/2d/renderer/batcher-2d.ts#L881)

**工程实验：BatchBreakProbe 移动同一个隔断**

- setSiblingIndex　[node.ts:655](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L655)

</details>

## 本课小结与验收

能用移动、二分与还原给出一条真实分批证据，而不是只指向一个材质名。第 51 课检查 Dynamic Atlas 到底能消除哪一种边界。

---

[上一课：49 相邻合批](../s49_sprite_batching/README.md)　·　[下一课：51 动态合图](../s51_dynamic_atlas/README.md)

[课程首页](../README.md)　·　[全部课次](../课程大纲.md)
