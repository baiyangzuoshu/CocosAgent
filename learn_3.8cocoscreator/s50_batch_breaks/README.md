# 第 50 课｜哪些状态变化会打断合批

> Creator 3.8.7 · Web · Stage04 ｜ [LevelUp L050 原课](https://notes.yoyoufun.cn/002-cocos/进阶课程/04_Renderer/L050-哪些状态变化会打断合批.html) · [2.4.15 同课](../../learn_2.4cocoscreator/s50_batch_diagnosis/README.md)

**本课目标：** 解释普通状态中插入一个特殊状态会新增几段；从资源、Render State、几何和上下文四方面找到真正的打断点，并用移动与还原验证。

## 列表第 20 个按钮加了发光材质，为什么前后都多出边界？

原先一整排按钮共用默认 UI 材质，第 20 个换成闪白程序。如果前 19 个已经形成一段，下一个图元要求另一套状态，Renderer 只能先收尾。画完高亮项再遇到第 21 个，状态虽然恢复，原来的范围却已经封口。以 40 项为例，`19 + 1 + 20` 是三段，不是两种状态就一定两段。

## 六种打断，四层证据

1. **纹理。** 对比实际 Texture 与 Sampler；同页不同帧通常只换 UV，另一个纹理对象即使像素一样仍可能改绑定。
2. **程序与参数。** 材质名相同不能证明宏、Pass、参数布局和实际状态相同。它们与前项同属资源层。
3. **混合与深度。** 加法发光不能直接用普通 Alpha 的固定因子。连同 Depth、Cull、颜色写掩码一起在实际 Pass 核实。
4. **Mask 与 Stencil。** 进入时要写位、切到内容测试，退出还要恢复。它与上一项同属渲染状态，但会产生额外步骤。
5. **相机和层。** 视口、清除、目标、队列和透明前后关系构成上下文。另一台相机可能把同一段再画一次，而不是在原段中拆开一次。
6. **特殊组件和几何。** Graphics、Spine、Particle 的输入布局、数据来源或提交入口可能不同；即使材质不变，缓冲容量也可能迫使切换。

先确认日志没有改变对象。[getMaterialInstance](../../engine/3.8.7engine/cocos/misc/renderer.ts#L196)在共享资源存在但实例尚未建立时会新建实例并通知组件。[UIRenderer._onMaterialModified](../../engine/3.8.7engine/cocos/2d/framework/ui-renderer.ts#L644)标记 Pass 需要更新，[RenderData 刷新](../../engine/3.8.7engine/cocos/2d/renderer/render-data.ts#L462)才取得新的材质。只想观察就读 [getRenderMaterial](../../engine/3.8.7engine/cocos/misc/renderer.ts#L249)，它优先返回已有实例，否则取共享资源。

在 [commitComp](../../engine/3.8.7engine/cocos/2d/renderer/batcher-2d.ts#L453) 收尾前记录新旧数据哈希、材质对象身份和模板阶段。即使数据哈希相等，新值为零也要求收尾。非零哈希由[缓冲、层和纹理](../../engine/3.8.7engine/cocos/2d/renderer/render-data.ts#L455)形成。与旧版普通 Sprite 不同，**这里还直接比较材质引用**。改混合因子可能经 [UIRenderer 的更新](../../engine/3.8.7engine/cocos/2d/framework/ui-renderer.ts#L605)引入实例，单纯改顶点色则不一定。

[commitModel](../../engine/3.8.7engine/cocos/2d/renderer/batcher-2d.ts#L599)能让前面的普通范围提前结束。若启用了 2D 排序，还要看[实际排序后的顺序](../../engine/3.8.7engine/cocos/2d/renderer/batcher-2d.ts#L881)。仅记录 Sprite，可能会漏掉真正夹在它们之间的 Graphics。

## 高亮按钮和列表 Mask 应该怎样处理？

只在高亮期间使用独立程序；若效果能用顶点色表达，先试不改材质；也可以把光效独立放到允许的层。先证明图像等价，再数收益。把 `普通 A、高亮 B、普通 C` 改成 `A、C、B` 会改变叠放的半透明内容，不能为了合批任意换序。另一方面，给所有对象统一使用同一份自定义程序也不意味着一定拆批，关键在实际状态和提交路径。

## 工程实验：BatchBreakProbe 移动同一个隔断

创建 `Container`，放入 30 个连续的 `NormalSprite` 和 1 个 `SpecialSprite`。Normal 共用图集与材质；Special 只换独立纹理或不同程序的材质。先排除 Layout、额外排序、合图和重叠。以下片段使用 [setSiblingIndex](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L655)，索引从 0 开始。

```ts
import { Node } from 'cc';
function moveSpecial(container: Node, special: Node, index: number) {
    if (special.parent !== container) return;
    special.setSiblingIndex(Math.min(container.children.length - 1, Math.max(0, index)));
}
```

分别传 0、15、30，记录实际顺序、首个边界和非空范围；再把特殊项放回中间，恢复材质与纹理。最后在原位置加 Mask 父节点，保证其他项的顺序不变。此轮另列模板清理、形状绘制与恢复。每步只改变一项，记录帧耗时、截图和 DrawCall，不能用理论分段数代替全帧统计。

在本课目录运行[独立实验](src/main.ts)。第一行以 1 为起始序号，第二行模拟 31 项，第三行分别还原到居中基线再改一个条件。

```powershell
deno run src/main.ts
```

```text
第 20 个按钮：19+1+20，首个边界 19→20
队首/居中/队尾/恢复/模板：2/3/2/1/3
颜色/纹理/同值新材质/加法/分组/缓冲：1/3/3/3/3/3
```

这里用可读字段模拟相容性，固定普通单 Pass、无哈希碰撞与额外排序。模板组只数普通内容在不同上下文的连续区间，不生成真实 Mask。相同字段的新实例仍是不同引用，因此第三组也有进入与离开两处边界。

## 故障：100 个 ScrollView Item 各有一个圆头像 Mask

先在可复现页面记录目标区域的提交。临时禁用后一半，看异常边界还在不在，逐次缩小到一对邻居；若隐藏节点会触发布局或重新分配，就在固定帧的日志前缀上二分“是否已出现边界”。这项条件一旦成立就不再变回去；“总段数恰好是二”不满足这一点。模型用这种方法找出第 20 项，找到以后仍要恢复现场、单独换回它再验证。

如果隔断来自每个头像的进出栈，尝试只保留可见项、用虚拟列表复用节点，或在裁剪边界等价时共用上层 Mask。预裁圆形 Alpha 与专门的裁剪程序也是候选，但可能把成本换成透明角、纹理内存或额外采样。全关 Mask 只能诊断，不能交付一个越界的页面。

## 练习与答案

1. **概念：** 为什么特殊项从中间移到最后少一段？最后不再需要恢复到普通状态，只有进入边界。
2. **应用：** 把第 20、21 个都改成同一特殊状态，40 项会有几段？`19 + 2 + 19`，仍三段；前提是两个特殊项相互兼容。
3. **排错：** 恢复同一纹理仍没改善，是不是证明纹理无关？若还有材质或模板差异，另一条件足以保留两处边界。先重建单差异基线。

**小结与验收：** 能用移动、二分与还原给出一条真实分批证据，而不是只指向一个材质名。第 51 课检查 Dynamic Atlas 到底能消除哪一种边界。

---

[课程首页](../README.md) · [全部课次](../课程大纲.md) · [上一课：49 相邻合批](../s49_sprite_batching/README.md) · [下一课：51 动态合图](../s51_dynamic_atlas/README.md)
