# 第 24 课｜instantiate 一个 Prefab 时发生了什么

Creator 2.4.15 · Web · Stage03<br>
[LevelUp L024 原课](https://notes.yoyoufun.cn/002-cocos/进阶课程/03_Runtime_Assets/L024-instantiate一个Prefab时发生了什么.html) · [3.8.7 同课](../../learn_3.8cocoscreator/s24_prefab_clone/README.md)

> **关键点**　克隆先重建内部引用，再由挂接和激活引入新工作。测 300 颗子弹时，别把首帧全部成本都归给复制。

**本课目标：** 验证 Bullet 内部引用重映射、外部资源共享和入场时机，设计一组能把 300 颗子弹的开销分开的实验，判断何时需要分帧或对象池。

[实验结果](#lab)　·　[练习](#practice)　·　[源码定位](#sources)

## 1. 一次生成 300 颗子弹，慢的到底是哪一步？

单发时看不出问题，密集弹幕却卡住了。先别把整帧耗时记在 `instantiate` 名下：对象要分配，字段要复制，入场要激活，拖尾可能在首次显示时才开始工作。

先从一份 `Bullet.prefab` 中的 `Trail/ParticleSystem`、`HitPoint` 和根脚本 `BulletController` 入手。

脚本里的 `trail`、`hitPoint` 都应指向本颗子弹内部。只复制根对象的话，第二颗会不会把第一颗的拖尾关掉？

![先测克隆，再看接入活动树引起的工作，最后单独观察首次绘制。](../../docs/cocos-creator-levelup/24.svg)

## 2. 为什么不是浅拷贝，也不是把所有对象都复制一遍？

`cc.Prefab` 虽是资源，但 `cc.instantiate` 遇到根对象自己的 `_instantiate` 会优先委托。

`Prefab._instantiate` 用 `data` 作为节点模板。沿普通分支进 `BaseNode._instantiate`，把同一个根既作为复制起点又作为子树边界。

`enumerateObject` 先让源对象的临时字段 `_iN$t` 指向副本，再按照 `__values__` 遍历类字段。

于是 `Trail` 组件第二次出现时，可以重用本轮已建的副本；控制器回指根时也不会再造一颗子弹。复制结束清掉临时映射，下一次创建从空映射开始。

遇到作为字段的 Asset 则直接共享；节点或组件还要看是否属于本次复制的子树。

`CC_SUPPORT_JIT` 成立且策略为 AUTO 时，参考默认阈值 3。同一资源从零开始计数，第三次可能切换到缓存的创建函数。

生成代码也保留资源引用，复用的不是前两颗子弹。

把结果分三栏检查：每颗子弹有自己的节点、脚本和目标点；多颗可以共享同一 SpriteFrame、纹理或音频资源；未完成的监听、定时器、碰撞状态与补间属于运行过程，不能指望重新读取模板或从池里取出对象时自动恢复。

给一个 Sprite 换帧和修改共享帧对象本身也有不同的影响范围。

## 3. 拿到实例后，何时才运行？

克隆根的父级被置空。`addChild` 再交给 `setParent`，层级变动会比较节点自身和新父级的活动状态。

若挂入活动树时已经满足条件，`onLoad`、`onEnable` 可能发生在挂载语句返回前。

要让 `onLoad` 看到目标，提前准备目标，或把真正发射放进单独的 `launch`，而不是赌下一行一定先执行。

`start`、第一次粒子更新和渲染提交也不能全部算成复制阶段。

300 颗必须同时参与判定时，不能为了帧率偷偷把战斗分成 15 帧。若允许分批显示，限制每次 20 颗可降低单批数量，代价是第一批和最后一批相隔 14 个推进间隔。

反复高频创建可以试预热有限数量的对象，比较常驻内存和首次预热开销；低频小批量通常先保留直接创建。若一颗也很贵，先简化子树、减少不需要的组件和每次启动的工作。

## 4. 编辑器实验：先做两颗，再扩大数量

用编辑器制作简化 Bullet：`Body` 挂 Sprite，`TargetPoint` 是另一个子节点。

在 `BulletController` 中绑定 `body` 和 `targetPoint`，记录 `onLoad`、`onEnable` 的时刻。

将模板交给生成器的 `bulletPrefab`。下列为 Web 测试片段，`bulletRoot` 已在活动场景，资源已到位。

<details>
<summary>展开工程脚本 · TypeScript（10 行）</summary>

```ts
const begin = performance.now();
const nodes = Array.from({ length: 2 }, () => cc.instantiate(this.bulletPrefab));
const created = performance.now();
const [a, b] = nodes.map(n => n.getComponent(BulletController)!);
const beforeJoin = performance.now();
for (const n of nodes) this.bulletRoot.addChild(n);
const joined = performance.now();
console.log(nodes[0] !== nodes[1], a !== b, a.targetPoint !== b.targetPoint,
    !!a.body.spriteFrame && a.body.spriteFrame === b.body.spriteFrame);
console.log('克隆区间', created - begin, '挂入区间', joined - beforeJoin);
```

</details>

先确保绑定非空，四项身份判断都应为真。用 10 颗简单、100 颗简单、100 颗带 Label、布局和粒子的复杂模板做对照。

把探针日志关掉再测，固定预热条件，并另录首次显示帧、分配量和垃圾回收。克隆区间含数组分配，挂入区间可能已包含激活回调，不要把同一段时间加两次。

## 5. 独立实验：批次峰值和复用后的过期回调

<a name="lab"></a>

在本课目录运行[独立实验](src/main.ts)：

```powershell
deno run src/main.ts
```

**模型结果**　同样生成 300 颗子弹

| 每帧上限 | 总帧数 | 单帧峰值 | 控制器总数 |
| --- | --- | --- | --- |
| 300 | 1 | 300 | 300 |
| 20 | 15 | 20 | 300 |

<details>
<summary>展开完整运行日志</summary>

```text
独立根/控制器/目标点 true/true/true 共享帧 true
单帧上限 300 帧数 1 峰值 300 控制器 300
单帧上限 20 帧数 15 峰值 20 控制器 300
reuse 展开参数 EnemyB 上次引爆 false
```

</details>

实验用映射表克隆简化对象图，实际构造 300 个不同的控制器；“帧数”是给定上限推演出的批次数，不是任何设备的帧耗时。

最后一组让从 `EnemyA` 改绑到 `EnemyB` 的子弹收到旧引爆请求，比较绑定编号后拒绝它。

**为什么有时一出池就爆炸？** `cc.NodePool.put` 先 `removeFromParent(false)`，找到指定池处理组件后才可能调用 `unuse`。

看 `get`，它取尾项并通过 `reuse.apply(handler, arguments)` 把调用参数展开。

此版本可以用 `reuse(target, sequence)` 接收这两个参数。只隐藏子弹不会清理旧目标、自动回收任务或碰撞状态。

回收时先使旧绑定失效，取消定时任务和监听、停止补间与粒子，再清空目标；取出后重新初始化再发射。编号检查只补救无法取消的迟到结果。

<a name="practice"></a>

## 6. 练习

1. **概念：** 为什么一个 `TargetPoint` 既要复制又要复用？

2. **应用：** 一帧增加 200 个伤害数字，每个有 6 个节点、4 个组件、2 个 Label 和一个粒子效果，帧时从 12 ms 升到 80 ms。如何解释这 68 ms？

3. **排错：** 敌人复用后还叫旧名字、旧补间仍在、点击两次、立刻回收，应该分别打四个补丁吗？

<details>
<summary>展开参考答案</summary>

1. 两次实例化各有一个副本，同一颗内部从脚本和孩子表两处访问却必须得到同一对象。

2. 先只创建不挂入，再挂到停用父级，随后集中激活；对比空业务回调、固定文字和布局、关闭粒子的独立组。

   沿时间线检查渲染和 GC，不能把总差直接除以 200 认定是单次克隆耗时。

3. 先查统一的离池与入池协议，逐一验证旧目标和任务清空、旧监听退订、补间停止，并让新的业务状态在重新启用前就绪。

</details>

<a name="sources"></a>

## 源码定位

<details>
<summary>按讲解顺序查阅 · 16 处源码</summary>

**2. 为什么不是浅拷贝，也不是把所有对象都复制一遍？**

- cc.instantiate　[instantiate.js:56](../../engine/2.4.15engine/cocos2d/core/platform/instantiate.js#L56)
- Prefab._instantiate　[CCPrefab.js:167](../../engine/2.4.15engine/cocos2d/core/assets/CCPrefab.js#L167)
- BaseNode._instantiate　[base-node.js:1155](../../engine/2.4.15engine/cocos2d/core/utils/base-node.js#L1155)
- enumerateObject　[instantiate.js:184](../../engine/2.4.15engine/cocos2d/core/platform/instantiate.js#L184)
- 按照 `__values__` 遍历类字段　[instantiate.js:163](../../engine/2.4.15engine/cocos2d/core/platform/instantiate.js#L163)
- 复制结束清掉临时映射　[instantiate.js:153](../../engine/2.4.15engine/cocos2d/core/platform/instantiate.js#L153)
- 作为字段的 Asset　[instantiate.js:227](../../engine/2.4.15engine/cocos2d/core/platform/instantiate.js#L227)
- 属于本次复制的子树　[instantiate.js:271](../../engine/2.4.15engine/cocos2d/core/platform/instantiate.js#L271)
- 默认阈值 3　[CCPrefab.js:133](../../engine/2.4.15engine/cocos2d/core/assets/CCPrefab.js#L133)
- 缓存的创建函数　[CCPrefab.js:148](../../engine/2.4.15engine/cocos2d/core/assets/CCPrefab.js#L148)
- 生成代码也保留资源引用　[instantiate-jit.js:508](../../engine/2.4.15engine/cocos2d/core/platform/instantiate-jit.js#L508)

**3. 拿到实例后，何时才运行？**

- 克隆根的父级被置空　[base-node.js:1178](../../engine/2.4.15engine/cocos2d/core/utils/base-node.js#L1178)
- addChild　[base-node.js:451](../../engine/2.4.15engine/cocos2d/core/utils/base-node.js#L451)
- 比较节点自身和新父级的活动状态　[base-node.js:1148](../../engine/2.4.15engine/cocos2d/core/utils/base-node.js#L1148)

**5. 独立实验：批次峰值和复用后的过期回调**

- cc.NodePool.put　[CCNodePool.js:121](../../engine/2.4.15engine/extensions/ccpool/CCNodePool.js#L121)
- get　[CCNodePool.js:147](../../engine/2.4.15engine/extensions/ccpool/CCNodePool.js#L147)

</details>

## 本课小结

创建副本、接入场景和复用旧对象是三种操作。下一课回到编辑器，查同一个按钮模板的多个实例为什么保留了不同属性。

---

[上一课：23 资源身份](../s23_frame_identity/README.md)　·　[下一课：25 预制体覆盖](../s25_prefab_sync/README.md)

[课程首页](../README.md)　·　[全部课次](../课程大纲.md)
