# 第 44 课｜Material、Effect、Technique、Pass、Shader 的关系

Creator 2.4.15 · Web · Stage04<br>
[LevelUp L044 原课](https://notes.yoyoufun.cn/002-cocos/进阶课程/04_Renderer/L044-Material_Effect_Technique_Pass_Shader的关系.html) · [3.8.7 同课](../../learn_3.8cocoscreator/s44_material_instance/README.md)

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

1. **Shader。** 顶点程序输出裁剪位置与插值输入；片元程序可把采样颜色向白色混合。沿 `ProgramLib.getProgram` 核对程序和宏，不要仅看材质名。

2. **Pass。** 选用程序，还要决定剔除、混合、深度和模板等状态。Pass 解析把配置组装起来，绘制处匹配 Uniform 和对应属性，再设置状态。

   改变混合因子未必需要改着色公式。

3. **Technique。** 一套可选的 Pass 组合。`Effect.switchTechnique` 只选一套。例如普通方案只画主体，描边方案可先画轮廓再画主体。

   还须在当前 View 的阶段被选中才会执行。

4. **Effect。** `EffectAsset` 保存方案及着色器信息，运行时 Effect 管理方案。资源中有两个 Technique，不代表两套一起执行。

5. **Material。** 为所选方案提供具体纹理、颜色和强度等参数。`Normal` 与 `Hit` 可用相同 Effect 和 `enemy.png`，但前者强度为 0，后者为 1。

   `setProperty` 不指定下标时会尝试各适用 Pass；设置数值不会自动启用一个编译宏。

## 2.4.15 的关键反例：共用资源不等于共用可写变体

检查 `RenderComponent._activateMaterial`、`getMaterial` 和 `MaterialPool.get`。

当前组件已拥有的变体可复用；无主变体可被认领；属于别人的变体通常回到基础材质，再为当前组件取得变体。变体的 UUID 可以相同，对象却不同。

`EffectVariant.init` 建立基于原型的 Pass 与属性表，首次覆盖属性才建立自己的记录。

若只是某个正常激活的 Sprite 调用 `getMaterial(0).setProperty(...)`，不能直接断定其余十九个会跟着变。

先在写入处确认是否误改了共享输入、公共控制器是否循环写了所有组件，以及是否存在已有覆盖。改基础资源后，已经覆盖的值也未必同步。

```ts
const local = this.enemy.getMaterial(0);
local.setProperty('flashStrength', 1);
this.scheduleOnce(() => local.setProperty('flashStrength', 0), 0.1);
```

片段假定 `enemy` 是一个有有效材质的 `cc.Sprite`，观察期间不换材质、不复用、只命中一次。

这里的 0.1 是调度时间，实际恢复要等调度推进；复用或连续受击要撤销旧计时并恢复正确对象。

## 隔离状态之后，为什么提交数可能增加？

普通 WebGL 路径的 `_checkBacth` 比较材质哈希和剔除掩码。变体哈希受 Pass、属性和宏影响。

两个变体引用不同不构成必然的拆批证据；反过来，即使来源相同，不同的闪白值也可能形成边界。

如果乘色已经满足需求，可把颜色放进每对象顶点，不必逐个分配材质。但黑色采样乘白依旧是黑，不足以表达真正的闪白。

需要混白时用独立强度，或按普通、受击两个同步状态复用有限的配置。

额外轮廓、溶解等则可能需要修改 Effect 或新增 Pass，必须重新估算绘制和覆盖，不能破坏透明顺序换取少一次提交。

<a name="reading"></a>

### 源码精读：闪白只改一只敌人，恢复后还能合回一批吗？

**1. 获取材质时也可能改变组件的槽**<br>
[CCRenderComponent.js:160–174](../../engine/2.4.15engine/cocos2d/core/components/CCRenderComponent.js#L160-L174)

```js
getMaterial (index) {
    if (index < 0 || index >= this._materials.length) {
        return null;
    }

    let material = this._materials[index];
    if (!material) return null;

    let instantiated = MaterialVariant.create(material, this);
    if (instantiated !== material) {
        this.setMaterial(index, instantiated);
    }

    return instantiated;
},
```

取得原材质后会请求当前组件的 MaterialVariant，若对象发生变化还会写回槽。直接修改大家共用的资源，与从被击中组件取出变体再改，是两条不同的路径。

**2. 未覆盖时为什么还能读到共享参数**<br>
[effect-variant.ts:47–55](../../engine/2.4.15engine/cocos2d/core/assets/material/effect-variant.ts#L47-L55)

```ts
if (effect) {
    let passes = effect.passes;
    let variantPasses = this._passes;
    variantPasses.length = 0;
    let stagePasses = this._stagePasses = {};
    for (let i = 0; i < passes.length; i++) {
        let variant = variantPasses[i] = Object.setPrototypeOf({}, passes[i]);
        variant._properties = Object.setPrototypeOf({}, passes[i]._properties);
        variant._defines = Object.setPrototypeOf({}, passes[i]._defines);
```

每个变体 Pass 的属性表和宏表都以原 Pass 的对应表为原型。没有自己的同名字段时仍能读到继承值；在共享源头改闪白，影响可能扩散到所有仍取该值的使用者。

**3. 第一次覆盖时检查的是自有属性**<br>
[effect-base.ts:46–56](../../engine/2.4.15engine/cocos2d/core/assets/material/effect-base.ts#L46-L56)

```ts
_setPassProperty (name, value, pass, directly) {
    let properties = pass._properties;

    if (!properties.hasOwnProperty(name)) {
        this._createPassProp(name, pass);
    }

    let prop = properties[name];
    if (!prop) {
        return false;
    }
```

`hasOwnProperty` 区分自己持有与从原型继承。没有自有项就先创建，再查实际属性。这是单独保存受击值与直接改共享值的区别。

**4. 恢复成相同颜色后再比较批次**<br>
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

本路径比较材质哈希和掩码，不是单看变体对象是否不同。若恢复后实际哈希也恢复、掩码和其他条件相同，中间的特殊项就不再触发这次切分。模型的 1、3、2、1 以这些前提为准。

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

另测 30 个对象。中间对象恢复原外观后，状态重新兼容，队列恢复为 1 段。

<details>
<summary>展开完整运行日志</summary>

```text
共享写入 0/99/100ms: 20,20,0
单独覆盖 0/99/100ms: 1,1,0
30个对象 基线/中间/末尾/中间恢复: 1,3,2,1
ABCD / ABDC: 3 / 2
方案: 主体 / 轮廓+主体
```

</details>

**日志读法：** 前两行是对同一需求的两种所有权模型：在 0、99、100 毫秒分别统计受影响数量，采用理想的 100 毫秒窗口，不模拟调度器。

第一组把所有未覆盖属性的读取都指向共同来源，第二组只给目标变体写覆盖。后续以强度表示简化的渲染状态键，不实现真实哈希；恢复相同状态后允许连续合并。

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
<summary>按讲解顺序查阅 · 17 处源码</summary>

**一次绘制需要哪些东西？**

- ProgramLib.getProgram　[program-lib.js:200](../../engine/2.4.15engine/cocos2d/renderer/core/program-lib.js#L200)
- Pass 解析　[effect-parser.ts:76](../../engine/2.4.15engine/cocos2d/core/assets/material/effect-parser.ts#L76)
- 绘制处　[base-renderer.js:348](../../engine/2.4.15engine/cocos2d/renderer/core/base-renderer.js#L348)
- Effect.switchTechnique　[effect.ts:34](../../engine/2.4.15engine/cocos2d/core/assets/material/effect.ts#L34)
- 当前 View 的阶段　[base-renderer.js:209](../../engine/2.4.15engine/cocos2d/renderer/core/base-renderer.js#L209)
- EffectAsset　[CCEffectAsset.js:18](../../engine/2.4.15engine/cocos2d/core/assets/material/CCEffectAsset.js#L18)
- setProperty　[CCMaterial.js:205](../../engine/2.4.15engine/cocos2d/core/assets/material/CCMaterial.js#L205)
- 编译宏　[pass.js:197](../../engine/2.4.15engine/cocos2d/renderer/core/pass.js#L197)

**2.4.15 的关键反例：共用资源不等于共用可写变体**

- RenderComponent._activateMaterial　[CCRenderComponent.js:215](../../engine/2.4.15engine/cocos2d/core/components/CCRenderComponent.js#L215)
- getMaterial　[CCRenderComponent.js:160](../../engine/2.4.15engine/cocos2d/core/components/CCRenderComponent.js#L160)
- MaterialPool.get　[material-pool.js:17](../../engine/2.4.15engine/cocos2d/core/assets/material/material-pool.js#L17)
- 变体的 UUID　[material-variant.ts:49](../../engine/2.4.15engine/cocos2d/core/assets/material/material-variant.ts#L49)
- EffectVariant.init　[effect-variant.ts:39](../../engine/2.4.15engine/cocos2d/core/assets/material/effect-variant.ts#L39)
- 首次覆盖属性　[effect-base.ts:46](../../engine/2.4.15engine/cocos2d/core/assets/material/effect-base.ts#L46)

**隔离状态之后，为什么提交数可能增加？**

- _checkBacth　[CCRenderComponent.js:245](../../engine/2.4.15engine/cocos2d/core/components/CCRenderComponent.js#L245)
- 变体哈希　[effect-variant.ts:69](../../engine/2.4.15engine/cocos2d/core/assets/material/effect-variant.ts#L69)
- Pass、属性和宏　[utils.js:30](../../engine/2.4.15engine/cocos2d/core/assets/material/utils.js#L30)

</details>

## 本课小结

先决定参数该由谁持有，再看当前方案里谁真正读取它。下一课进入两个 Shader 阶段，解释为什么四个顶点也可能让 GPU 忙不过来。

---

[上一课：43 文字刷新](../s43_label_refresh/README.md)　·　[下一课：45 顶点和片元](../s45_sprite_program/README.md)

[课程首页](../README.md)　·　[全部课次](../课程大纲.md)
