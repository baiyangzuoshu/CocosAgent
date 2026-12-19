# 第 05 课｜把奖章移到特效层，怎样消掉起飞前的那一下跳动？

> Creator 3.8.7 · Web ｜ 换父、逆变换与层级事件

领取成功，卡片马上会被列表回收。奖章还要飞 0.4 秒，所以先把它移到列表外的 Overlay，再播放动画。录屏慢放时，第一帧它先往左跳，之后才平滑飞向页头。把动画时长改成两倍，跳跃距离完全不变。此时最有用的实验是**先去掉动画，只留换父**。

## 一条线上的两套尺子

暂时不用旋转，只看 x。旧父 Card 的世界原点为 120，每个局部单位对应世界 2 个单位；新父 Overlay 原点是 -20，比例为 0.5。Medal 的局部 x 为 15。

- 原位置：`120 + 2 × 15 = 150`。
- 直接保留局部值换父：`-20 + 0.5 × 15 = -12.5`。跳动发生在补间开始之前。
- 希望新世界值仍为 150，就反解 `-20 + 0.5 × x = 150`，得到新局部 x 为 340。

`340` 数字大得像算错了，实际上新坐标系一格只值半个单位。检查对错不应比较两次局部位置是否一样，而应代回各自父变换，比世界位置。

## 读 setParent 时，盯住旧世界结果在哪里保存

[Node.setParent](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L492) 第二个参数默认是 `false`。传 `true` 时先在旧层级上调用 `updateWorldTransform()`，再换 `_parent`。若顺序反过来，算出来的就不是离开前的姿态了。

进入 [_onSetParent](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L2073)。有新父时先刷新新父世界变换。常规可逆、无错切分支中，[求逆、相乘、分解](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L2111)做的是 `新局部矩阵 = 逆(新父世界矩阵) × 旧世界矩阵`，结果写回局部旋转、位置和缩放。没有新父时有直接采用世界分量的分支。最后让后续依赖失效。

```ts
const before = medal.getWorldPosition();
medal.setParent(overlay, true);
const after = medal.getWorldPosition();
console.log(before.x, after.x, medal.position.x, medal.activeInHierarchy);
```

这段代码应放在第一次补间写位置**之前**。如果还用 Card 坐标下保存的起点初始化补间，下一行又把刚算好的局部值覆盖回去了。目标点也应转到 Overlay 的坐标系，可从 [convertToNodeSpaceAR](../../engine/3.8.7engine/cocos/2d/framework/ui-transform.ts#L550) 找到相同的逆变换思路。

## 有哪些情况不能靠一个 true 解决？

[行列式接近零](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L2085) 时进入警告和另算分支，不能依赖不可逆的缩放来保持世界姿态。非均匀缩放叠加旋转可能产生无法用单组局部 SRT 精确表达的剪切。换相机后世界点一致也未必对应同一个屏幕像素。换到未激活的父级下，还可能从调度和显示路径中退出。

另一个陷阱是把 `PARENT_CHANGED` 当作整棵树已更新完毕。[事件发出时](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L513) `_parent` 已经更新，旧父移除和新父追加却还在后面。普通换父流程要检查两边 `children` 的最终内容，等 `setParent` 返回再读。

## 实验：只改变保留策略

在本课目录运行[独立实验](src/main.ts)：

```powershell
deno run src/main.ts
```

```text
出发: 150
沿用局部: 15 -12.5
保持世界: 340 150
零缩放: 无法反解
```

两列分别是新局部值和还原的世界值。模型对零缩放主动拒算，用来解释数学边界，不是引擎的警告实现。Web 复验时建同一相机下的两个活动父级，关闭布局与动画，每次从相同初始状态测一组。若 before、after 已接近，再看首次补间写入；若坐标正确却消失，查激活、层及遮罩。

**练习：** 新父只有平移 10，比例 1。能否把旧世界坐标直接赋给新局部位置？

**答案：** 不能，局部应为 `150 - 10 = 140`。直接赋 150 会多走 10。空间问题解决后，下一课再检查卡片脚本有没有找到真正要改的对象。

---

[课程首页](../README.md) · [全部课次](../课程大纲.md) · [上一课：04 SRT 与锚点](../s04_srt_anchor/README.md) · [下一课：06 组件查找](../s06_component_lookup/README.md)
