# 第 44 课｜Material、Effect、Technique、Pass、Shader 的关系

> Creator 3.8.7 · Web · Stage04 ｜ [LevelUp L044 原课](https://notes.yoyoufun.cn/002-cocos/进阶课程/04_Renderer/L044-Material_Effect_Technique_Pass_Shader的关系.html) · [2.4.15 同课](../../learn_2.4cocoscreator/s44_material_variant/README.md)

**本课目标：** 从一次受击闪白追到参数所有者与实际 Pass，判断哪些变化适合顶点颜色、材质参数或不同的绘制方案，并预测合批边界。

## 明明只打中一个敌人，为什么 20 个敌人一起闪白？

战斗画面里有 20 个敌人，都使用同一张角色图和同一套材质。要求一人受击，只白 0.1 秒。有人把 `flashStrength` 从 0 调到 1，所有敌人同时亮了。先问一个可以验证的问题：这 20 个 Sprite 的着色输入，是从同一个可变值读取，还是各有独立覆盖？仅有相同的图片并不足以回答。这里的 `HitFlashEffect` 与 `flashStrength` 是假设项目已提供的自定义效果和参数，不是内建 Sprite 的属性。

## 一次绘制需要哪些东西？

上一课算出的顶点与 UV 解决几何和采样地址。还有实际纹理、变换、调色和闪白强度等数据，以及如何执行和写回的规则。按从底层计算往上选择的次序反查：

1. **Shader。** 顶点程序处理位置，片元程序可以按强度把采样值混向白色。查[内置 Sprite 的两段程序](../../engine/3.8.7engine/editor/assets/effects/for2d/builtin-sprite.effect#L22)可学习输入输出，但不要假定这个内置程序带有自定义闪白逻辑。
2. **Pass。** 查看[同一 Effect 的顶部](../../engine/3.8.7engine/editor/assets/effects/for2d/builtin-sprite.effect#L2)，除了选择 `vert` 和 `frag`，它还制定混合、深度与剔除规则。更改混合因子不是在改片元公式。
3. **Technique。** 每套方案可有若干 Pass。普通方案只画角色；描边方案可先画轮廓再画主体。看 [Material._createPasses](../../engine/3.8.7engine/cocos/asset/assets/material.ts#L423)，只遍历选中的方案，带 `switch` 且宏未启用的 Pass 会跳过。
4. **Effect。** [EffectAsset](../../engine/3.8.7engine/cocos/asset/assets/effect-asset.ts#L305)组织可用方案和 Shader 信息。[Pass 初始化](../../engine/3.8.7engine/cocos/render-scene/core/pass.ts#L216)取得实际需要的程序。方案写在资源里，不代表当前相机队列执行了它。
5. **Material。** 同一个 Effect 和 `enemy.png` 可以配成两份材质：`Normal` 的强度为 0，`Hit` 的强度为 1。[setProperty](../../engine/3.8.7engine/cocos/asset/assets/material.ts#L303)会按名称和 Pass 处理，必须先有对应[参数句柄](../../engine/3.8.7engine/cocos/asset/assets/material.ts#L479)。

## 3.8.7 中，读取材质也可能改变实验

在 [UIRenderer 的材质设置](../../engine/3.8.7engine/cocos/2d/framework/ui-renderer.ts#L531)确认自定义材质与槽号。`getSharedMaterial(0)` 取[共享槽](../../engine/3.8.7engine/cocos/misc/renderer.ts#L163)，若大家实际都用它，改共享材质就能复现全员闪白。先用 [getRenderMaterial(0)](../../engine/3.8.7engine/cocos/misc/renderer.ts#L249)比较实际引用，不要为了打印而访问 [material getter](../../engine/3.8.7engine/cocos/misc/renderer.ts#L100)，它可能触发实例化。

[getMaterialInstance(0)](../../engine/3.8.7engine/cocos/misc/renderer.ts#L196)为已有共享资源的槽惰性创建实例，重复获取会复用。[实例](../../engine/3.8.7engine/cocos/render-scene/core/material-instance.ts#L56)从父配置建立 PassInstance；若先改错了共享值，再创建实例，初始状态可能已经被污染。迁移旧脚本时，不要把取共享对象和取实例混成一个 `getMaterial` 习惯。

```ts
const local = this.enemy.getMaterialInstance(0);
if (!local) return;
local.setProperty('flashStrength', 1);
this.scheduleOnce(() => local.setProperty('flashStrength', 0), 0.1);
```

片段假定 `enemy` 是有有效自定义材质的 Sprite，观察期间不换槽、不复用、只命中一次。这里的 0.1 是调度时间，实际恢复要等调度推进；复用或连续受击要撤销旧计时并恢复正确对象。

## 隔离状态之后，为什么提交数可能增加？

普通 UI 的 [commitComp](../../engine/3.8.7engine/cocos/2d/renderer/batcher-2d.ts#L453) 会比较数据哈希、零哈希、材质引用和模板阶段等。即使把闪白值恢复为零，实例身份仍可能不同。不要拿一个参数相等推断它会重新合批。

如果乘色已经满足需求，可把颜色放进每对象顶点，不必逐个分配材质。但黑色采样乘白依旧是黑，不足以表达真正的闪白。需要混白时用独立强度，或按普通、受击两个同步状态复用有限的配置。额外轮廓、溶解等则可能需要修改 Effect 或新增 Pass，必须重新估算绘制和覆盖，不能破坏透明顺序换取少一次提交。

## Web 最小对照：30 个连续 Sprite

用编辑器在 Canvas 下建 30 个相同的 Sprite，连续排列，统一帧和测试材质，打开 Profiler。记录稳定总数；再改变一个已暴露参数，记下哪些 Sprite 同步变色。恢复基线后，只给中间一个对象配置独立状态，再把这个特殊对象移到末尾。保证图像不重叠、相机、缓冲、遮罩和其他状态固定。观察视觉、相邻批次与 DrawCall，统计面板自己的绘制不要算成目标的开销。不要直接编辑材质或资源序列化文件。

在本课目录运行[独立实验](src/main.ts)：

```powershell
deno run src/main.ts
```

```text
共享写入 0/99/100ms: 20,20,0
单独覆盖 0/99/100ms: 1,1,0
30个对象 基线/中间/末尾/中间恢复: 1,3,2,3
ABCD / ABDC: 3 / 2
方案: 主体 / 轮廓+主体
```

前两行是对同一需求的两种所有权模型：在 0、99、100 毫秒分别统计受影响数量，采用理想的 100 毫秒窗口，不模拟调度器。第一组写共享值，第二组先创建一个独立实例再写。后续按实际引用划分连续段，恢复参数不替你撤销实例。最后一行比较两套方案，假定所有列出的 Pass 都存在且匹配当前阶段；它不是实测提交记录。

## 常见故障与练习

- **概念：** 同一个 Shader 能否有不同混合状态？**答案：** 可以。程序计算与 Pass 状态是两层。材质不同也不必先怀疑着色算法。
- **应用：** 全部按钮切夜间色、单角色闪白、改变面板混合、加外轮廓、只换图片，各从哪改？**答案：** 依次考虑公共主题参数、对象级强度、Pass 状态、带额外 Pass 的方案、SpriteFrame 和纹理。都先确认影响范围。
- **排错：** A、B、D 正常，C 独立闪白，为什么 `A B C D` 与 `A B D C` 不同？**答案：** 假设 C 必然断开连续状态，前者普通段被截成两段，共三段；后者只切换一次，共两段。仍要核对实际纹理、宏、模板、顺序和设备结果。
- **参数已变，画面却不变或消失？** 查实际槽、属性名与类型、当前方案和宏；再查纹理、顶点位置、片元输出、混合与深度模板测试，最后看构建目标的编译日志。

**小结：** 先决定参数该由谁持有，再看当前方案里谁真正读取它。下一课进入两个 Shader 阶段，解释为什么四个顶点也可能让 GPU 忙不过来。

---

[课程首页](../README.md) · [全部课次](../课程大纲.md) · [上一课：43 文字刷新](../s43_label_cache/README.md) · [下一课：45 顶点和片元](../s45_sprite_shader/README.md)
