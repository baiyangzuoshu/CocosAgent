# 第 44 课｜只给一张悬赏卡加高亮，为什么整页都亮了？

> Creator 3.8.7 · Web ｜ Material、MaterialInstance、Effect、Technique、Pass ｜ 参数归属

美术做了一份高亮材质，暴露浮点参数 `highlight`，0 表示普通，1 表示点亮。A、B 两张悬赏卡用了同一份自定义材质。你在 A 的点击回调里拿到 `getSharedMaterial(0)` 并把高亮设为 1，B 也亮了。更难解释的是，调试时只是打印了两张卡的 `material`，复现条件就变了。

本课先假定两张卡都没有材质实例，当前 Pass 确实使用这个**示例自定义参数**。内置 Sprite 材质没有名为 `highlight` 的通用开关。排查顺序是：先查谁持有这个值，再查哪个绘制程序会读它。

## 三种「拿材质」的不同后果

[UIRenderer.updateMaterial](../../engine/3.8.7engine/cocos/2d/framework/ui-renderer.ts#L531) 在配置自定义材质时，会把它放到共享槽 0。沿继承关系读 `Renderer` 的三个方法：

- [getSharedMaterial](../../engine/3.8.7engine/cocos/misc/renderer.ts#L163) 返回槽里的共享对象。若 A、B 的实际渲染材质都指向它，改这个对象当然会被两者看见。
- [getRenderMaterial](../../engine/3.8.7engine/cocos/misc/renderer.ts#L249) 有实例就返回实例，否则回退到共享对象。适合不主动创建实例地检查实际引用，**不保证拿到的是私有对象**。
- [getMaterialInstance](../../engine/3.8.7engine/cocos/misc/renderer.ts#L196) 没有共享材质时返回空；有共享材质又没有实例时才创建，记下所属组件和槽号。重复读取同一有效槽会复用。特别注意 [material getter](../../engine/3.8.7engine/cocos/misc/renderer.ts#L100) 正是调用这个方法，打印它并非纯观察。

```ts
import { Sprite } from 'cc';

function select(a: Sprite, b: Sprite) {
    const before = a.getRenderMaterial(0);
    console.log('共享实际材质', !!before && before === b.getRenderMaterial(0));
    a.getMaterialInstance(0)?.setProperty('highlight', 1);
}
```

[MaterialInstance 构造](../../engine/3.8.7engine/cocos/render-scene/core/material-instance.ts#L56) 从父材质复制配置，创建对应的 PassInstance。[Material.copy](../../engine/3.8.7engine/cocos/asset/assets/material.ts#L370) 仍引用同一个 Effect，并非把纹理、程序等资源全深拷贝一遍。反过来，如果先污染共享值，再创建实例，初始值也可能已经是 1。更换共享材质时还要注意旧实例会被清理，别把旧引用永久存在复用卡片上。

## 参数到底交给了谁？

可以把 [EffectAsset](../../engine/3.8.7engine/cocos/asset/assets/effect-asset.ts#L305) 看成一份绘制方案集合，含多个可选 Technique 和 Shader 信息。材质选定其中一套，并提供宏、状态与参数。[Material._createPasses](../../engine/3.8.7engine/cocos/asset/assets/material.ts#L423) 遍历所选 Technique 的 Pass 描述，带开关且未启用的会跳过。每个有效 Pass 有自己的程序与渲染状态，[初始化](../../engine/3.8.7engine/cocos/render-scene/core/pass.ts#L216) 时会尝试取得相应 Shader 变体。

[setProperty](../../engine/3.8.7engine/cocos/asset/assets/material.ts#L303) 未指定 Pass 索引时会尝试所有适用的 Pass，按参数句柄判断能否上传。改一个浮点值和切换编译宏不是一回事。若实例引用已经分开，画面仍完全没变，下一步检查当前 Technique、实际启用的 Pass、属性名和程序是否真的使用它，不要再复制一份材质碰运气。

把这条链反过来走也很有用。假设高亮方案原本有底图和外发光两个 Pass，第二个带开关。若开关未开启，运行时可能只建立底图那一个。即使材质文件里看得见发光配置，向不存在的第二个 Pass 写值也不会凭空产生绘制。先比较 `material.passes.length` 与当前方案，再下断点看 [属性上传入口](../../engine/3.8.7engine/cocos/asset/assets/material.ts#L479) 能否取得句柄。若所有尝试都失败，`setProperty` 会发出警告。诊断时用上面提到的实际渲染引用，不要为打印长度又额外创建实例。

## 实验：让一次读取改变结果

在本课目录运行[独立实验](src/main.ts)：

```powershell
deno run src/main.ts
```

```text
shared: A=1 B=1 owner=shared,shared
privateA: A=1 B=0 owner=instance,shared
readB: A=1 B=0 owner=shared,instance
```

三组各用一对全新的卡。改共享值，输出 `A=1 B=1`；只改 A 的实例，得到 `A=1 B=0`；先读 B 的 `material` 再改共享值，得到 `A=1 B=0`，但这次创建实例的是 B。模型只复制一个标量并比较对象身份，不编译 Shader，不模拟 GPU 上传。

**Web 复验与练习。** 使用确有对应属性的测试材质，先只记录 `getRenderMaterial(0)` 的引用相等性，再为 A 创建实例并重新比较。不要直接改项目公共内置材质。检查 [commitComp](../../engine/3.8.7engine/cocos/2d/renderer/batcher-2d.ts#L453) 的材质比较：即使参数值一样，不同实例也可能打断连续合批。

**面试追问：是不是每个按钮都应预先实例化？** 不必。如果需求只是统一图片乘色，优先验证 Sprite 自身的顶点颜色能否表达。只有确实需要单独控制材质参数的单元再隔离，复用回列表时恢复普通状态，并用真实批次验证代价。

---

[课程首页](../README.md) · [全部课次](../课程大纲.md) · [上一课：43 文字缓存](../s43_label_cache/README.md) · [下一课：45 片元颜色](../s45_sprite_shader/README.md)
