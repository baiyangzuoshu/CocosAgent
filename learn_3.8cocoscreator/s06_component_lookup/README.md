# 第 06 课｜卡片上明明有金额 Label，为什么改动的是排名？

> Creator 3.8.7 · Web ｜ 组件装配、查找范围与明确引用

悬赏榜最早每张卡只有一个金额文本。你用 `card.getComponentInChildren(Label)` 更新奖励，运行几周都正常。美术加了排名角标，奖励就写进了排名。把角标的 `active` 关掉，错误仍在。先别猜缓存问题：旧代码到底承诺找“金额”，还是找“第一个 Label”？

## 把有歧义的查询放进一棵小树

```text
Card [Label:活动名]
├─ Decor (active=false)
│  └─ Rank [Label:排名]
├─ Amount [Label:金额]
└─ Claim [Button]
```

假设各 Label 已经挂载。先给三个调用写下答案，再去看源码。

| 查询 | 起点和停止条件 | 此例结果 |
| --- | --- | --- |
| `getComponent(Label)` | [本节点匹配](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L896)，取首个 | 活动名 |
| `getComponentInChildren(Label)` | [从 children 开始](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L975)，命中即停 | 排名 |
| `getComponentsInChildren(Label)` | [先收集自己，再递归孩子](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L1016) | 活动名、排名、金额 |

特别留意单数和复数的起点并不相同。跟进 [_findChildComponent](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L340)：轮到 Decor 时，先查 Decor 自己，再把它的后代查完，之后才可能轮到 Amount。**深度优先不保证最近的匹配先出现。** 匹配过程没有按 `activeInHierarchy` 过滤。组件能被找到与它能否进入 update 是两道题。

## 为什么 Claim 上还有一个没手动添加的组件？

换个方向读：查询是在现有组件列表里找，添加则可能改变列表结构。[Button 的依赖声明](../../engine/3.8.7engine/cocos/ui/button.ts#L175)要求 UITransform。`claim.addComponent(Button)` 进入 [Node 的依赖检查](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L1100)，同一节点已具备就复用，没有就递归添加，父节点上的 UITransform 不满足这个条件。

随后才是[构造、赋 node、加入列表、发事件、按层级状态激活](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L1126)。直接 `new` 一个组件实例不等于完成了这些动作。也不能因为 Scene 是一种 Node 就随意把脚本挂在 Scene 对象本身：[Scene.addComponent](../../engine/3.8.7engine/cocos/scene-graph/scene.ts#L125) 在此版明确报错，应使用普通场景节点。

## 修改需求表达，而不是调整层级碰运气

卡片的固定槽位适合显式绑定。将下面脚本挂在 Card，把 Amount 上的 Label 拖入属性栏，保存 Prefab。这里故意让缺失引用尽早报错，而不是查找另一个 Label 顶上。

```ts
import { _decorator, Component, Label } from 'cc';
const { ccclass, property } = _decorator;

@ccclass('RewardSlot')
export class RewardSlot extends Component {
    @property(Label) amount: Label | null = null;

    refresh(coins: number) {
        if (!this.amount) throw new Error('Card 缺少金额绑定');
        this.amount.string = String(coins);
    }
}
```

如果目标是“统一更换卡片里所有文本的字体”，复数查询反而合理。选 API 之前先把需求里的量词写出来：本节点一个、任意后代一个、整棵子树全部、还是指定业务对象。

## 实验：只交换前两个孩子

在本课目录运行[独立实验](src/main.ts)：

```powershell
deno run src/main.ts
```

```text
装配: UITransform,Button
原顺序: 活动名 排名 活动名,排名,金额 金额
交换后: 活动名 金额 活动名,金额,排名 金额
```

最后一列始终是显式保存的目标。模型只实现类型名称、简单依赖和查找顺序，不模拟装饰器、继承或反序列化。Web 复验时保留角标不活动，分别打印三种查询返回的 `node.name`，再交换顺序。若所有结果都是空，先确认脚本拿到的是 Card 实例而非模板或兄弟节点。

**练习：** 查找只在 `onLoad` 做一次并缓存，能修复这次错误吗？

**答案：** 只能减少查找次数。第一次已经选错，缓存就会稳定地指向排名。下一课即使找对了 Claim，还要检查同一个动作被接入业务多少次。

---

[课程首页](../README.md) · [全部课次](../课程大纲.md) · [上一课：05 换父](../s05_reparent/README.md) · [下一课：07 重复点击](../s07_claim_command/README.md)
