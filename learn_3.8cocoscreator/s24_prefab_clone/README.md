# 第 24 课｜instantiate 一个 Prefab 时发生了什么

Creator 3.8.7 · Web · Stage03<br>
[LevelUp L024 原课](https://notes.yoyoufun.cn/002-cocos/进阶课程/03_Runtime_Assets/L024-instantiate一个Prefab时发生了什么.html) · [2.4.15 同课](../../learn_2.4cocoscreator/s24_instantiate_graph/README.md)

> **关键点**　克隆先重建内部引用，再由挂接和激活引入新工作。测 300 颗子弹时，别把首帧全部成本都归给复制。

**本课目标：** 验证 Bullet 内部引用重映射、外部资源共享和入场时机，设计一组能把 300 颗子弹的开销分开的实验，判断何时需要分帧或对象池。

[源码精读](#reading) · [实验结果](#lab) · [练习](#practice) · [源码定位](#sources)

## 1. 一次生成 300 颗子弹，慢的到底是哪一步？

单发时看不出问题，密集弹幕却卡住了。先别把整帧耗时记在 `instantiate` 名下：对象要分配，字段要复制，入场要激活，拖尾可能在首次显示时才开始工作。

先从一份 `Bullet.prefab` 中的 `Trail/ParticleSystem`、`HitPoint` 和根脚本 `BulletController` 入手。

脚本里的 `trail`、`hitPoint` 都应指向本颗子弹内部。只复制根对象的话，第二颗会不会把第一颗的拖尾关掉？

![先测克隆，再看接入活动树引起的工作，最后单独观察首次绘制。](../../docs/cocos-creator-levelup/24.svg)

## 2. 为什么不是浅拷贝，也不是把所有对象都复制一遍？

把原讲的入口换成从 `cc` 导入的 `instantiate`。

`Prefab` 本身是 `Asset`，但它有专门的 `_instantiate`，取 `data` 指向的节点模板产生一棵新树。

`Node._instantiate` 的普通分支将自身同时作为复制起点和范围。

枚举对象前先登记映射，再按 CCClass 序列化字段逐一处理。

孩子和脚本字段碰到同一个 `Trail`，通过临时 `_iN$t` 取回本轮同一份副本；控制器回指所属根也能闭合。本轮完成会清理映射，另一颗子弹不复用这一树。

再跟 `instantiateObj`：作为属性遇到的 Asset 直接共享，节点和组件还受子树边界约束。

不要只在普通克隆处打一次断点。`SUPPORT_JIT` 成立、同一模板从零计数且策略是 AUTO 时，默认阈值 3 令第三次就可能进入生成函数的路径。

生成代码仍区分资源。它重用的是创建方案，不是上次的实例，也不保证第三次一定更快。

把结果分三栏检查：每颗子弹有自己的节点、脚本和目标点；多颗可以共享同一 SpriteFrame、纹理或音频资源；未完成的监听、定时器、碰撞状态与补间属于运行过程，不能指望重新读取模板或从池里取出对象时自动恢复。

给一个 Sprite 换帧和修改共享帧对象本身也有不同的影响范围。

<a name="reading"></a>

### 源码精读：为什么两颗 Bullet 各有目标点，却能用同一张图？

**1. 先在模板入口分清两种创建路径**<br>
[prefab.ts:171–190](../../engine/3.8.7engine/cocos/scene-graph/prefab/prefab.ts#L171-L190)

```ts
if (SUPPORT_JIT) {
    if (this.optimizationPolicy === OptimizationPolicy.SINGLE_INSTANCE) {
        useJit = false;
    } else if (this.optimizationPolicy === OptimizationPolicy.MULTI_INSTANCE) {
        useJit = true;
    } else {
        // auto
        useJit = (this._instantiatedTimes + 1) >= Prefab.OptimizationPolicyThreshold;
    }
}
if (useJit) {
    // instantiate node
    node = this._doInstantiate();
    // initialize node
    this.data._instantiate(node);
} else {
    // instantiate node
    node = this.data._instantiate();
}
++this._instantiatedTimes;
```

在允许 JIT 且使用 AUTO 策略的前提下，按已经创建的次数加一与阈值比较。默认阈值是 3，第三颗就可能改走 `_doInstantiate`。下面几段跟的是普通克隆分支；只在这里面打断点，未必能数满 300 次。

**2. 通用克隆先建立本轮映射**<br>
[instantiate.ts:217–224](../../engine/3.8.7engine/cocos/serialization/instantiate.ts#L217-L224)

```ts
function enumerateObject (obj, clone, parent): void {
    // 目前使用“_iN$t”这个特殊字段来存实例化后的对象，这样做主要是为了防止循环引用
    // 注意，为了避免循环引用，所有新创建的实例，必须在赋值前被设为源对象的_iN$t
    js.value(obj as Record<string, any>, '_iN$t', clone, true);
    objsToClearTmpVar.push(obj);
    const klass: Constructor<unknown> = obj.constructor;
    if (isCCClassOrFastDefined(klass)) {
        enumerateCCClass(klass, obj, clone, parent);
```

枚举一个对象时，先把新对象暂存在原对象的 `_iN$t`，并登记到待清理列表，随后才递归读字段。这样控制器即使回指已访问的节点，也能找到本轮对应物。

**3. 沿控制器字段追到目标点**<br>
[instantiate.ts:197–214](../../engine/3.8.7engine/cocos/serialization/instantiate.ts#L197-L214)

```ts
function enumerateCCClass (klass, obj, clone, parent): void {
    const props = klass.__values__;

    for (let p = 0; p < props.length; p++) {
        const key = props[p];
        const value = obj[key];
        if (typeof value === 'object' && value) {
            const initValue = clone[key];
            if (initValue instanceof ValueType
                && initValue.constructor === value.constructor) {
                initValue.set(value as ValueType);
            } else {
                clone[key] = value._iN$t || instantiateObj(value as any[], parent);
            }
        } else {
            clone[key] = value;
        }
    }
```

`__values__` 决定要处理哪些字段。对普通对象引用，先尝试复用 `value._iN$t`，未命中才继续复制。子树和脚本两处都指向同一个目标点，结果也应汇到本颗子弹的同一份对象。

**4. 遇到资源就停止深入复制**<br>
[instantiate.ts:257–264](../../engine/3.8.7engine/cocos/serialization/instantiate.ts#L257-L264)

```ts
if (obj instanceof ValueType) {
    return obj.clone();
}
if (obj instanceof cclegacy.Asset) {
    // 所有资源直接引用，不需要拷贝
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return obj;
}
```

值类型可以克隆，Asset 则直接返回原对象。SpriteFrame 属于后一类。300 个控制器不要求 300 份帧资源，但每个节点的创建和激活成本仍在。

**5. 下一次实例化为什么不会串到上一颗**<br>
[instantiate.ts:186–192](../../engine/3.8.7engine/cocos/serialization/instantiate.ts#L186-L192)

```ts
for (let i = 0, len = objsToClearTmpVar.length; i < len; ++i) {
    objsToClearTmpVar[i]._iN$t = null;
}
objsToClearTmpVar.length = 0;

// eslint-disable-next-line @typescript-eslint/no-unsafe-return
return clone;
```

这一轮结束会逐个清除临时映射，再清空登记表。下一颗 Bullet 不能沿用前一颗的目标点。分到 15 帧每帧 20 颗改变的是峰值，不是总实例数。

**6. 改成从池中取出时，看清 reuse 的入参**<br>
[node-pool.ts:157–166](../../engine/3.8.7engine/extensions/ccpool/node-pool.ts#L157-L166)

```ts
const obj = this._pool[last];
this._pool.length = last;

// Invoke pool handler
// @ts-ignore
const handler = this.poolHandlerComp ? obj.getComponent(this.poolHandlerComp) : null;
if (handler && handler.reuse) {
    handler.reuse(arguments);
}
return obj;
```

这里直接调用 `reuse(arguments)`。处理函数收到的是一整个参数对象，原来的 EnemyB 在其中第 0 项。节点没有重新克隆，复用时还要主动清掉上轮的引爆状态。

## 3. 拿到实例后，何时才运行？

克隆时会清空根的父指针。`addChild` 调用 `setParent` 后要检查节点自身和父层级的活动状态。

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
const nodes = Array.from({ length: 2 }, () => instantiate(this.bulletPrefab));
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
reuse 单个 arguments EnemyB 上次引爆 false
```

</details>

实验用映射表克隆简化对象图，实际构造 300 个不同的控制器；“帧数”是给定上限推演出的批次数，不是任何设备的帧耗时。

最后一组让从 `EnemyA` 改绑到 `EnemyB` 的子弹收到旧引爆请求，比较绑定编号后拒绝它。

**为什么有时一出池就爆炸？** `NodePool.put` 先把节点移出父级，找到指定的池处理组件后才可能调用 `unuse`。

迁移时仔细看 `get`：这里是 `handler.reuse(arguments)`，把参数集合当作一个参数传递。

`pool.get(target, sequence)` 后按 `reuse(args)` 中的 `args[0]`、`args[1]` 理解这个快照，不要把首参本身当作目标节点。

只隐藏子弹不会清理旧目标、自动回收任务或碰撞状态。回收时先使旧绑定失效，取消定时任务和监听、停止补间与粒子，再清空目标；取出后重新初始化再发射。

编号检查只补救无法取消的迟到结果。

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

- instantiate　[instantiate.ts:125](../../engine/3.8.7engine/cocos/serialization/instantiate.ts#L125)
- Prefab　[prefab.ts:75](../../engine/3.8.7engine/cocos/scene-graph/prefab/prefab.ts#L75)
- _instantiate　[prefab.ts:168](../../engine/3.8.7engine/cocos/scene-graph/prefab/prefab.ts#L168)
- Node._instantiate　[node.ts:1434](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L1434)
- 枚举对象前先登记映射　[instantiate.ts:217](../../engine/3.8.7engine/cocos/serialization/instantiate.ts#L217)
- CCClass 序列化字段　[instantiate.ts:197](../../engine/3.8.7engine/cocos/serialization/instantiate.ts#L197)
- 本轮完成会清理映射　[instantiate.ts:186](../../engine/3.8.7engine/cocos/serialization/instantiate.ts#L186)
- instantiateObj　[instantiate.ts:256](../../engine/3.8.7engine/cocos/serialization/instantiate.ts#L256)
- 子树边界约束　[instantiate.ts:307](../../engine/3.8.7engine/cocos/serialization/instantiate.ts#L307)
- 默认阈值 3　[prefab.ts:82](../../engine/3.8.7engine/cocos/scene-graph/prefab/prefab.ts#L82)
- 生成代码仍区分资源　[instantiate-jit.ts:446](../../engine/3.8.7engine/cocos/serialization/instantiate-jit.ts#L446)

**3. 拿到实例后，何时才运行？**

- 克隆时会清空根的父指针　[node.ts:1434](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L1434)
- addChild　[node.ts:624](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L624)
- 检查节点自身和父层级的活动状态　[node.ts:1487](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L1487)

**5. 独立实验：批次峰值和复用后的过期回调**

- NodePool.put　[node-pool.ts:126](../../engine/3.8.7engine/extensions/ccpool/node-pool.ts#L126)
- get　[node-pool.ts:151](../../engine/3.8.7engine/extensions/ccpool/node-pool.ts#L151)

</details>

## 本课小结

创建副本、接入场景和复用旧对象是三种操作。下一课回到编辑器，查同一个按钮模板的多个实例为什么保留了不同属性。

---

[上一课：23 资源身份](../s23_asset_identity/README.md)　·　[下一课：25 预制体覆盖](../s25_prefab_overrides/README.md)

[课程首页](../README.md)　·　[全部课次](../课程大纲.md)
