# 第 17 课｜update、lateUpdate 与 executionOrder

Creator 2.4.15 · Web · Stage02<br>
[LevelUp L017 原课](https://notes.yoyoufun.cn/002-cocos/进阶课程/02_Egine_Loop/L017-update_lateUpdate与executionOrder.html) · [3.8.7 同课](../../learn_3.8cocoscreator/s17_execution_order/README.md)

> **关键点**　先确定谁最后写位置，再安排相机和 HUD 的读取。`executionOrder` 只能解决同一阶段内的次序问题。

**本课目标：** 用状态生产者和读取者的关系选择 `update`、`lateUpdate` 与 `executionOrder`，能重现相机落后一帧并排除多个写入者造成的抖动。

[源码精读](#reading) · [实验结果](#lab) · [练习](#practice) · [源码定位](#sources)

Player 在 `update` 中移动，Camera 需要跟随，HUD 又要显示角色位置。

三个脚本都写在 `update` 中，把 Camera 在层级面板里往下拖，问题似乎消失了。重新启用角色后，为什么又慢一步？

![Player 从 0 移到 10。若 Camera 先读就得到 0，晚读则得到 10。](../../docs/cocos-creator-levelup/17.svg)

## 1. 先列数据依赖，不要先调数字

角色负责产生当前位置，相机只读这个位置，再写自己的位置；HUD 可以读角色，或依赖相机算出的投影结果。假设 Player 每次 x 加 10，初值是 0。

若 Camera 先读，前两帧分别取到 0、10；实际角色位置已经是 10、20。即使没有掉帧也会形成固定偏差。

把主计算放在 `update`、依赖结果的同步放在 `lateUpdate`，能跨过两者之间已经完成的工作。

若 HUD 读的是相机结果，两者又都在晚更新，还得明确同一阶段谁先谁后。批量把所有方法都改成 `lateUpdate` 只会让依赖整体后移。

## 2. 执行次序只在所属队列内比较

在 `cc.Class` 的组件定义中写 `editor: { executionOrder: -10 }`。

从 CCClass 的配置说明查到 Component 的注册逻辑。默认是 0，数值小的组件在同一轮相应回调中先执行。它是类的特性，不是节点的显示顺序。

一次性调用器在本次调用前排序负组和正组，中间执行零组；逐帧调用器的非零组在登记时用 `sortedIndex` 找位置。执行时都按负、零、正分组。

`executionOrder` 可用于同一批 `onLoad`、`onEnable`、`start`、`update`、`lateUpdate`，不规定 `onDisable` 与 `onDestroy`。

Director 的调用位置还表明，组件更新和组件晚更新之间有普通 Scheduler，动作管理器和动画管理器可能在这里改位置。

即使 Camera 的次序是 +1000，它的 `update` 也不能排到这个阶段之后。

不要按节点树视觉顺序推断回调顺序。不同激活批次、帧中登记、同序项移除都可能影响观察结果。

即便排序正确，若角色脚本、动画和相机都写 Player 的同一属性，最后读到谁的结果仍取决于最后一次写入。

推荐先选一个位置生产者，必要时把动画的局部偏移放到独立子节点。

<a name="reading"></a>

### 源码精读：把 Player、Camera 和 HUD 放进实际的更新队列

**1. 先按组件类的次序分组**<br>
[component-scheduler.js:145–160](../../engine/2.4.15engine/cocos2d/core/component-scheduler.js#L145-L160)

```js
add (comp) {
    var order = comp.constructor._executionOrder;
    if (order === 0) {
        this._zero.array.push(comp);
    }
    else {
        var array = order < 0 ? this._neg.array : this._pos.array;
        var i = sortedIndex(array, comp);
        if (i < 0) {
            array.splice(~i, 0, comp);
        }
        else if (CC_DEV) {
            cc.error('component already added');
        }
    }
},
```

把 Player 设为 −10，它进入负组；零序组件直接追加；正值进入正组。非零组用 `sortedIndex` 定位，负返回值取反就是插入位置。这里没有读取节点的兄弟顺序。

**2. 同一个非零次序如何消除歧义**<br>
[component-scheduler.js:36–58](../../engine/2.4.15engine/cocos2d/core/component-scheduler.js#L36-L58)

```js
        var test = array[m];
        var testOrder = test.constructor._executionOrder;
        if (testOrder > order) {
            h = m - 1;
        }
        else if (testOrder < order) {
            l = m + 1;
        }
        else {
            var testId = test._id;
            if (testId > id) {
                h = m - 1;
            }
            else if (testId < id) {
                l = m + 1;
            }
            else {
                return m;
            }
        }
    }
    return ~l;
}
```

二分查找先比较类上的 `order`，相等才比较实例 `_id`。找到原项返回下标，未找到返回 `~l`，与上一段的 `~i` 正好配对。这个内部标识没有“先移动、后读取”的业务含义；两个脚本用相同数字，并没有表达谁依赖谁。

**3. 用一次移动 10 检查读取时刻**<br>
[component-scheduler.js:174–184](../../engine/2.4.15engine/cocos2d/core/component-scheduler.js#L174-L184)

```js
invoke (dt) {
    if (this._neg.array.length > 0) {
        this._invoke(this._neg, dt);
    }

    this._invoke(this._zero, dt);

    if (this._pos.array.length > 0) {
        this._invoke(this._pos, dt);
    }
},
```

同一轮先调用负组，再零组，最后正组。若起点是 0，Player 在负组加 10，随后同阶段的 Camera 与 HUD 就能读到 10。把 Camera 设为 +1000 也只会推迟本组调用，不会把它变成 `lateUpdate`。

## 3. Player、Camera、HUD 对照实验

**Web 复验：** 建三个同父节点，分别挂 `PlayerProbe`、`CameraProbe`、`HudProbe`。给后两者显式绑定同一个 Player。

Player 执行 `this.node.x += 10`；Camera 把 `this.player.x` 赋给自己的 x；HUD 读取 Player 和 Camera 的 x，三者都记录实例、帧号和阶段。

若只打印各自的 `this.node.x`，却从未绑定或同步目标，那三份日志并没有测量同一项依赖。

先不配执行次序，记录进入场景和重新启用的结果；然后把 Player 的次序设为 -10，Camera 保留 0，HUD 在 +10 的晚更新读数。

让一个后写者在两次组件阶段之间再加 2。最后把 Camera 的读取也移到晚更新。在独立实验中把第一组固定为相机先读，避免把某一次登记次序当成公共规则。

<a name="lab"></a>

在本课目录运行[独立实验](src/main.ts)：

```powershell
deno run src/main.ts
```

**模型结果**　首帧：相机读取角色位置，HUD 分别读取角色和相机

| 顺序 | 相机 | HUD 读<br>角色 | HUD 读<br>相机 |
| --- | --- | --- | --- |
| 相机先读 | 0 | 10 | 0 |
| 玩家先写 | 10 | 10 | 10 |
| 中途再写 | 10 | 12 | 10 |
| 相机晚读 | 12 | 12 | 12 |
| HUD 抢先 | 12 | 12 | 0 |

<details>
<summary>展开完整运行日志</summary>

```text
相机先读: 0/10/0 10/20/10
玩家先写: 10/10/10 20/20/20
中途再写: 10/12/10 22/24/22
相机晚读: 12/12/12 24/24/24
HUD 抢先: 12/12/0 24/24/12
```

</details>

**日志读法：** 每格依次是 Camera 读到的位置、HUD 读到的 Player 位置、HUD 读到的 Camera 位置。

第三组中 Player 的 `update` 已经先跑，Camera 却仍落后 2。末组保持相机晚读，但故意让 HUD 在相机之前进行晚更新。

模型只计算一个标量，后写者是受控输入，不模拟真实动画、物理或相机投影。

<a name="practice"></a>

## 4. 练习

1. **概念：** `lateUpdate` 是屏幕出现前的最后一步吗？
2. **应用：** 怎样避免 HUD 依赖整套脚本的全局排序？
3. **排错：** 角色被 UI 脚本“拉回”，先提高 UI 的次序吗？

<details>
<summary>展开参考答案</summary>

1. 不是，其后还有收尾、变换与绘制。它只说明处于哪个组件阶段。
2. 先让控制器算好位置快照，再显式同步角色、相机和界面，或仅为确有同阶段依赖的一对组件指定次序。

3. 先列出所有写入者，在同帧核对读写对象和坐标空间。去掉 UI 对角色的写入，再逐个恢复 Tween、动画和物理，找第一处偏差。

</details>

<a name="sources"></a>

## 源码定位

<details>
<summary>按讲解顺序查阅 · 6 处源码</summary>

**2. 执行次序只在所属队列内比较**

- CCClass 的配置说明　[CCClass.js:879](../../engine/2.4.15engine/cocos2d/core/platform/CCClass.js#L879)
- Component 的注册逻辑　[CCComponent.js:658](../../engine/2.4.15engine/cocos2d/core/components/CCComponent.js#L658)
- 一次性调用器　[component-scheduler.js:107](../../engine/2.4.15engine/cocos2d/core/component-scheduler.js#L107)
- 逐帧调用器　[component-scheduler.js:143](../../engine/2.4.15engine/cocos2d/core/component-scheduler.js#L143)
- sortedIndex　[component-scheduler.js:29](../../engine/2.4.15engine/cocos2d/core/component-scheduler.js#L29)
- Director 的调用位置　[CCDirector.js:123](../../engine/2.4.15engine/cocos2d/core/CCDirector.js#L123)

</details>

## 本课小结

先分阶段，再排同阶段的次序，最后确认数据只有一个明确来源。下一课在正在执行的队列里切换组件和节点开关。

---

[上一课：16 登记与移除](../s16_runtime_attach/README.md)　·　[下一课：18 帧中开关](../s18_disable_during_update/README.md)

[课程首页](../README.md)　·　[全部课次](../课程大纲.md)
