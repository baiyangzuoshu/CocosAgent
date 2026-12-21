# 第 44 课｜Material、Effect、Technique、Pass、Shader 的关系

Creator 3.8.7 · Web · Stage04<br>
[LevelUp L044 原课](https://notes.yoyoufun.cn/002-cocos/进阶课程/04_Renderer/L044-Material_Effect_Technique_Pass_Shader的关系.html) · [2.4.15 同课](../../learn_2.4cocoscreator/s44_material_variant/README.md)

> **关键点**　共享参数会影响所有使用者。为单个敌人隔离闪白效果后，再检查材质状态是否切开了原有批次。

**本课目标：** 从一次受击闪白追到参数所有者与实际 Pass，判断哪些变化适合顶点颜色、材质参数或不同的绘制方案，并预测合批边界。

[源码精读](#reading) · [实验结果](#lab) · [练习](#practice) · [源码定位](#sources)

## 明明只打中一个敌人，为什么 20 个敌人一起闪白？

战斗画面里有 20 个敌人，都使用同一张角色图和同一套材质。要求一人受击，只白 0.1 秒。有人把 `flashStrength` 从 0 调到 1，所有敌人同时亮了。

先问一个可以验证的问题：这 20 个 Sprite 的着色输入，是从同一个可变值读取，还是各有独立覆盖？仅有相同的图片并不足以回答。

这里的 `HitFlashEffect` 与 `flashStrength` 是假设项目已提供的自定义效果和参数，不是内建 Sprite 的属性。

![20 个敌人共用着色输入时，改共享参数会同时闪白；单独覆盖只影响一个。](../../docs/cocos-creator-levelup/44.svg)

## 一次绘制需要哪些东西？

上一课算出的顶点与 UV 解决几何和采样地址。还有实际纹理、变换、调色和闪白强度等数据，以及如何执行和写回的规则。按从底层计算往上选择的次序反查：

1. **Shader。** 顶点程序处理位置，片元程序可以按强度把采样值混向白色。查内置 Sprite 的两段程序可学习输入输出，但不要假定这个内置程序带有自定义闪白逻辑。

2. **Pass。** 查看同一 Effect 的顶部，除了选择 `vert` 和 `frag`，它还制定混合、深度与剔除规则。更改混合因子不是在改片元公式。

3. **Technique。** 每套方案可有若干 Pass。普通方案只画角色；描边方案可先画轮廓再画主体。

   看 `Material._createPasses`，只遍历选中的方案，带 `switch` 且宏未启用的 Pass 会跳过。

4. **Effect。** `EffectAsset` 组织可用方案和 Shader 信息。Pass 初始化取得实际需要的程序。方案写在资源里，不代表当前相机队列执行了它。

5. **Material。** 同一个 Effect 和 `enemy.png` 可以配成两份材质：`Normal` 的强度为 0，`Hit` 的强度为 1。

   `setProperty` 会按名称和 Pass 处理，必须先有对应参数句柄。

## 3.8.7 中，读取材质也可能改变实验

在 UIRenderer 的材质设置确认自定义材质与槽号。`getSharedMaterial(0)` 取共享槽，若大家实际都用它，改共享材质就能复现全员闪白。

先用 `getRenderMaterial(0)` 比较实际引用，不要为了打印而访问 material getter，它可能触发实例化。

`getMaterialInstance(0)` 为已有共享资源的槽惰性创建实例，重复获取会复用。

实例从父配置建立 PassInstance；若先改错了共享值，再创建实例，初始状态可能已经被污染。

迁移旧脚本时，不要把取共享对象和取实例混成一个 `getMaterial` 习惯。

```ts
const local = this.enemy.getMaterialInstance(0);
if (!local) return;
local.setProperty('flashStrength', 1);
this.scheduleOnce(() => local.setProperty('flashStrength', 0), 0.1);
```

片段假定 `enemy` 是有有效自定义材质的 Sprite，观察期间不换槽、不复用、只命中一次。

这里的 0.1 是调度时间，实际恢复要等调度推进；复用或连续受击要撤销旧计时并恢复正确对象。

## 隔离状态之后，为什么提交数可能增加？

普通 UI 的 `commitComp` 会比较数据哈希、零哈希、材质引用和模板阶段等。即使把闪白值恢复为零，实例身份仍可能不同。不要拿一个参数相等推断它会重新合批。

如果乘色已经满足需求，可把颜色放进每对象顶点，不必逐个分配材质。但黑色采样乘白依旧是黑，不足以表达真正的闪白。

需要混白时用独立强度，或按普通、受击两个同步状态复用有限的配置。

额外轮廓、溶解等则可能需要修改 Effect 或新增 Pass，必须重新估算绘制和覆盖，不能破坏透明顺序换取少一次提交。

<a name="reading"></a>

### 源码精读：恢复相同的闪白值，为什么模型仍有三批？

**1. 先做一次不创建实例的观察**<br>
[renderer.ts:249–251](../../engine/3.8.7engine/cocos/misc/renderer.ts#L249-L251)

```ts
public getRenderMaterial (index: number): Material | null {
    return this._materialInstances[index] || this._materials[index];
}
```

这里优先取已有实例，否则回退到共享槽。对照前后对象身份时，先用这条读取路径，避免观察本身改变实验。

**2. 再看 material 属性实际调用谁**<br>
[renderer.ts:100–102](../../engine/3.8.7engine/cocos/misc/renderer.ts#L100-L102)

```ts
get material (): Material | MaterialInstance | null {
    return this.getMaterialInstance(0);
}
```

这个 getter 转去请求第 0 槽的实例。只为打印名字而读取它，与上一段只查看当前渲染材料并不是同一个操作。

**3. 实例的 parent 和 owner 分别是谁**<br>
[renderer.ts:196–212](../../engine/3.8.7engine/cocos/misc/renderer.ts#L196-L212)

```ts
public getMaterialInstance (idx: number): MaterialInstance | null {
    const mat = this._materials[idx];
    if (!mat) {
        return null;
    }
    if (!this._materialInstances[idx]) {
        _matInsInfo.parent = this._materials[idx]!;
        _matInsInfo.owner = this;
        _matInsInfo.subModelIdx = idx;
        const instantiated = new MaterialInstance(_matInsInfo);
        _matInsInfo.parent = null!;
        _matInsInfo.owner = null!;
        _matInsInfo.subModelIdx = 0!;
        this.setMaterialInstance(instantiated, idx);
    }
    return this._materialInstances[idx];
}
```

有共享材质且实例槽为空时，以原材质为父、当前渲染器为拥有者创建实例并写回。对被击中敌人的实例改值，其他敌人仍可以用共享槽。

**4. 相同数值不能让两个引用相等**<br>
[batcher-2d.ts:453–459](../../engine/3.8.7engine/cocos/2d/renderer/batcher-2d.ts#L453-L459)

```ts
if (this._currHash !== dataHash || dataHash === 0 || this._currMaterial !== mat
    || this._currDepthStencilStateStage !== depthStencilStateStage) {
    // Merge all previous data to a render batch, and update buffer for next render data
    this.autoMergeBatches(this._currComponent!);
    if (renderData && !renderData._isMeshBuffer) {
        this.updateBuffer(renderData.vertexFormat, bufferID);
    }
```

`_currMaterial !== mat` 是独立的切分条件。中间那一只保留独立实例，即使参数已恢复，前后仍各有一道边界。要验证能否合回一批，应同时检查材质身份、数据哈希和模板阶段。

## Web 最小对照：30 个连续 Sprite

用编辑器在 Canvas 下建 30 个相同的 Sprite，连续排列，统一帧和测试材质，打开 Profiler。

记录稳定总数；再改变一个已暴露参数，记下哪些 Sprite 同步变色。恢复基线后，只给中间一个对象配置独立状态，再把这个特殊对象移到末尾。

保证图像不重叠、相机、缓冲、遮罩和其他状态固定。观察视觉、相邻批次与 DrawCall，统计面板自己的绘制不要算成目标的开销。不要直接编辑材质或资源序列化文件。

<a name="lab"></a>

在本课目录运行[独立实验](src/main.ts)：

```powershell
deno run src/main.ts
```

**模型结果**　20 个敌人中有几个闪白

| 写入方式 | 0 ms | 99 ms | 100 ms |
| --- | --- | --- | --- |
| 共享写入 | 20 | 20 | 0 |
| 单独覆盖 | 1 | 1 | 0 |

另测 30 个对象。中间对象恢复原外观后，独立材质仍将队列切成 3 段。

<details>
<summary>展开完整运行日志</summary>

```text
共享写入 0/99/100ms: 20,20,0
单独覆盖 0/99/100ms: 1,1,0
30个对象 基线/中间/末尾/中间恢复: 1,3,2,3
ABCD / ABDC: 3 / 2
方案: 主体 / 轮廓+主体
```

</details>

**日志读法：** 前两行是对同一需求的两种所有权模型：在 0、99、100 毫秒分别统计受影响数量，采用理想的 100 毫秒窗口，不模拟调度器。

第一组写共享值，第二组先创建一个独立实例再写。后续按实际引用划分连续段，恢复参数不替你撤销实例。

最后一行比较两套方案，假定所有列出的 Pass 都存在且匹配当前阶段；它不是实测提交记录。

<a name="practice"></a>

## 常见故障与练习

1. **概念：** 同一个 Shader 能否有不同混合状态？
2. **应用：** 全部按钮切夜间色、单角色闪白、改变面板混合、加外轮廓、只换图片，各从哪改？
3. **排错：** A、B、D 正常，C 独立闪白，为什么 `A B C D` 与 `A B D C` 不同？
4. 参数已变，画面却不变或消失？

<details>
<summary>展开参考答案</summary>

1. 可以。程序计算与 Pass 状态是两层。材质不同也不必先怀疑着色算法。

2. 依次考虑公共主题参数、对象级强度、Pass 状态、带额外 Pass 的方案、SpriteFrame 和纹理。都先确认影响范围。

3. 假设 C 必然断开连续状态，前者普通段被截成两段，共三段；后者只切换一次，共两段。仍要核对实际纹理、宏、模板、顺序和设备结果。

4. 查实际槽、属性名与类型、当前方案和宏；再查纹理、顶点位置、片元输出、混合与深度模板测试，最后看构建目标的编译日志。

</details>

<a name="sources"></a>

## 源码定位

<details>
<summary>按讲解顺序查阅 · 14 处源码</summary>

**一次绘制需要哪些东西？**

- 内置 Sprite 的两段程序　[builtin-sprite.effect:22](../../engine/3.8.7engine/editor/assets/effects/for2d/builtin-sprite.effect#L22)
- 同一 Effect 的顶部　[builtin-sprite.effect:2](../../engine/3.8.7engine/editor/assets/effects/for2d/builtin-sprite.effect#L2)
- Material._createPasses　[material.ts:423](../../engine/3.8.7engine/cocos/asset/assets/material.ts#L423)
- EffectAsset　[effect-asset.ts:305](../../engine/3.8.7engine/cocos/asset/assets/effect-asset.ts#L305)
- Pass 初始化　[pass.ts:216](../../engine/3.8.7engine/cocos/render-scene/core/pass.ts#L216)
- setProperty　[material.ts:303](../../engine/3.8.7engine/cocos/asset/assets/material.ts#L303)
- 参数句柄　[material.ts:479](../../engine/3.8.7engine/cocos/asset/assets/material.ts#L479)

**3.8.7 中，读取材质也可能改变实验**

- UIRenderer 的材质设置　[ui-renderer.ts:531](../../engine/3.8.7engine/cocos/2d/framework/ui-renderer.ts#L531)
- 共享槽　[renderer.ts:163](../../engine/3.8.7engine/cocos/misc/renderer.ts#L163)
- getRenderMaterial(0)　[renderer.ts:249](../../engine/3.8.7engine/cocos/misc/renderer.ts#L249)
- material getter　[renderer.ts:100](../../engine/3.8.7engine/cocos/misc/renderer.ts#L100)
- getMaterialInstance(0)　[renderer.ts:196](../../engine/3.8.7engine/cocos/misc/renderer.ts#L196)
- 实例　[material-instance.ts:56](../../engine/3.8.7engine/cocos/render-scene/core/material-instance.ts#L56)

**隔离状态之后，为什么提交数可能增加？**

- commitComp　[batcher-2d.ts:453](../../engine/3.8.7engine/cocos/2d/renderer/batcher-2d.ts#L453)

</details>

## 本课小结

先决定参数该由谁持有，再看当前方案里谁真正读取它。下一课进入两个 Shader 阶段，解释为什么四个顶点也可能让 GPU 忙不过来。

---

[上一课：43 文字刷新](../s43_label_cache/README.md)　·　[下一课：45 顶点和片元](../s45_sprite_shader/README.md)

[课程首页](../README.md)　·　[全部课次](../课程大纲.md)
