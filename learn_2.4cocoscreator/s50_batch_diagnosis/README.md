# 第 50 课｜哪些状态变化会打断合批

Creator 2.4.15 · WebGL · Stage04<br>
[LevelUp L050 原课](https://notes.yoyoufun.cn/002-cocos/进阶课程/04_Renderer/L050-哪些状态变化会打断合批.html) · [3.8.7 同课](../../learn_3.8cocoscreator/s50_batch_breaks/README.md)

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

先看 `getMaterial` 和变体池。不同组件可能各持一个变体，而变体 UUID 仍指向底层资源。

普通 `_checkBacth` 比较 `getHash()` 和剔除掩码，**没有直接比较两个材质对象是否为同一个引用**。在已有判断处取局部值，别反复为检查而申请变体。

沿 `Material.getHash` 到 EffectVariant 的缓存和重算。Pass 序列化会纳入程序、宏、启用的状态与参数，纹理属性会写入底层纹理标识。

两个同状态变体可通过此关，两个同名资源却未必通过。只改顶点颜色不等于换一个 Pass。

`MeshBuffer.request` 切换缓冲也会要求收尾；模板状态可经单独模型设置。组号为 0 时还要查继承到的实际掩码。

两组都能被一台相机看到，不代表这两个掩码相等。

<a name="reading"></a>

### 源码精读：第 19 项到第 20 项，究竟哪份状态变了？

**1. 先找真正参与比较的材质值**<br>
[CCMaterial.js:376–378](../../engine/2.4.15engine/cocos2d/core/assets/material/CCMaterial.js#L376-L378)

```js
getHash () {
    return this._manualHash || (this._effect && this._effect.getHash());
},
```

`getHash()` 优先取有效的手动值，否则转到 Effect。这一步没有比较材质文件名。定位第一个隔断时，应该记下相邻两项的实际结果。

**2. 追进变体的哈希输入**<br>
[effect-variant.ts:69–85](../../engine/2.4.15engine/cocos2d/core/assets/material/effect-variant.ts#L69-L85)

```ts
getHash () {
    if (!this._dirty) return this._hash;
    this._dirty = false;

    let hash = '';
    hash += utils.serializePasses(this._passes);

    let effect = this._effect;
    if (effect) {
        hash += utils.serializePasses(effect.passes);
    }

    this._hash = murmurhash2(hash, 666);

    this.updateHash(this._hash);

    return this._hash;
```

未标脏就复用旧值，重新计算时既序列化变体自己的 Pass，也纳入关联 Effect 的 Pass。即便高亮只持续一帧，进入和退出这套状态仍分别形成边界。

**3. 把加法发光和普通透明分开**<br>
[utils.js:30–38](../../engine/2.4.15engine/cocos2d/core/assets/material/utils.js#L30-L38)

```js
function serializePass (pass, excludeProperties) {
    let str = pass._programName + pass._cullMode;
    if (pass._blend) {
        str += pass._blendEq + pass._blendAlphaEq + pass._blendSrc + pass._blendDst
            + pass._blendSrcAlpha + pass._blendDstAlpha + pass._blendColor;
    }
    if (pass._depthTest) {
        str += pass._depthWrite + pass._depthFunc;
    }
```

混合启用时，颜色、Alpha 的方程与因子都参与序列化。第 20 项单独改混合，前后普通项的状态即使相同，也不能越过中间项直接合在一起。模型因此是 19、1、20。

**4. 为什么一模一样的图也可能切开？**<br>
[utils.js:74–83](../../engine/2.4.15engine/cocos2d/core/assets/material/utils.js#L74-L83)

```js
    if (param.type === enums.PARAM_TEXTURE_2D || param.type === enums.PARAM_TEXTURE_CUBE) {
        hashArray[index] = prop._id;
    }
    else {
        hashArray[index] = prop.toString();
    }
    index++
}
hashArray.length = index;
return hashArray.join(';');
```

纹理类型使用底层对象的 `_id`，不是图像像素的比较结果。重复导入后要核对是否真的共用同一纹理。把特殊项移到端点只剩一次切换，前提是视觉与点击顺序允许。

**5. 材质相同就继续查缓冲**<br>
[mesh-buffer.js:185–193](../../engine/2.4.15engine/cocos2d/core/renderer/webgl/mesh-buffer.js#L185-L193)

```js
request (vertexCount, indiceCount) {
    if (this._batcher._buffer !== this) {
        this._batcher._flush();
        this._batcher._buffer = this;
    }

    this.requestStatic(vertexCount, indiceCount);
    return this._offsetInfo;
},
```

若正在写的缓冲并不是当前请求的缓冲，`request` 也会先结算。两项哈希相同只能排除一个原因，不能排除这里的切换。

## 高亮按钮和列表 Mask 应该怎样处理？

只在高亮期间使用独立程序；若效果能用顶点色表达，先试不改材质；也可以把光效独立放到允许的层。先证明图像等价，再数收益。

把 `普通 A、高亮 B、普通 C` 改成 `A、C、B` 会改变叠放的半透明内容，不能为了合批任意换序。

另一方面，给所有对象统一使用同一份自定义程序也不意味着一定拆批，关键在实际状态和提交路径。

## 工程实验：BatchBreakProbe 移动同一个隔断

创建 `Container`，放入 30 个连续的 `NormalSprite` 和 1 个 `SpecialSprite`。

Normal 共用图集与材质；Special 只换独立纹理或不同程序的材质。先排除 Layout、额外排序、合图和重叠。

以下片段使用 `setSiblingIndex`，索引从 0 开始。

```ts
function moveSpecial(container: cc.Node, special: cc.Node, index: number) {
    if (special.parent !== container) return;
    special.setSiblingIndex(Math.min(container.childrenCount - 1, Math.max(0, index)));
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

只把中间项换成同值的新材质对象，模型得到 1 段。

<details>
<summary>展开完整运行日志</summary>

```text
第 20 个按钮：19+1+20，首个边界 19→20
队首/居中/队尾/恢复/模板：2/3/2/1/3
颜色/纹理/同值新材质/加法/分组/缓冲：1/3/1/3/3/3
```

</details>

这里用可读字段模拟相容性，固定普通单 Pass、无哈希碰撞与额外排序。模板组只数普通内容在不同上下文的连续区间，不生成真实 Mask。

独立材质对象的有效程序和参数一样时，模型按同哈希处理。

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
<summary>按讲解顺序查阅 · 13 处源码</summary>

**六种打断，四层证据**

- getMaterial　[CCRenderComponent.js:160](../../engine/2.4.15engine/cocos2d/core/components/CCRenderComponent.js#L160)
- 变体池　[material-pool.js:17](../../engine/2.4.15engine/cocos2d/core/assets/material/material-pool.js#L17)
- 变体 UUID　[material-variant.ts:49](../../engine/2.4.15engine/cocos2d/core/assets/material/material-variant.ts#L49)
- _checkBacth　[CCRenderComponent.js:245](../../engine/2.4.15engine/cocos2d/core/components/CCRenderComponent.js#L245)
- Material.getHash　[CCMaterial.js:376](../../engine/2.4.15engine/cocos2d/core/assets/material/CCMaterial.js#L376)
- EffectVariant 的缓存和重算　[effect-variant.ts:69](../../engine/2.4.15engine/cocos2d/core/assets/material/effect-variant.ts#L69)
- Pass 序列化　[utils.js:30](../../engine/2.4.15engine/cocos2d/core/assets/material/utils.js#L30)
- 纹理属性　[utils.js:64](../../engine/2.4.15engine/cocos2d/core/assets/material/utils.js#L64)
- 顶点颜色　[assembler-2d.js:29](../../engine/2.4.15engine/cocos2d/core/renderer/assembler-2d.js#L29)
- MeshBuffer.request　[mesh-buffer.js:185](../../engine/2.4.15engine/cocos2d/core/renderer/webgl/mesh-buffer.js#L185)
- 模板状态　[mask-assembler.js:141](../../engine/2.4.15engine/cocos2d/core/renderer/webgl/assemblers/mask-assembler.js#L141)
- 继承到的实际掩码　[render-flow.js:104](../../engine/2.4.15engine/cocos2d/core/renderer/render-flow.js#L104)

**工程实验：BatchBreakProbe 移动同一个隔断**

- setSiblingIndex　[base-node.js:507](../../engine/2.4.15engine/cocos2d/core/utils/base-node.js#L507)

</details>

## 本课小结与验收

能用移动、二分与还原给出一条真实分批证据，而不是只指向一个材质名。第 51 课检查 Dynamic Atlas 到底能消除哪一种边界。

---

[上一课：49 相邻合批](../s49_mesh_batches/README.md)　·　[下一课：51 动态合图](../s51_dynamic_atlas/README.md)

[课程首页](../README.md)　·　[全部课次](../课程大纲.md)
