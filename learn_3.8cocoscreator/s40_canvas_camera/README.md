# 第 40 课｜按钮已经挂到 Canvas 下，为什么相机仍然看不到？

> Creator 3.8.7 · Web ｜ RenderRoot2D、Layer、Visibility、Priority ｜ 可见性排查

悬赏榜中弹出一个「领取」按钮，层级面板里它排在最后，节点和 Sprite 都已启用，世界坐标也在屏幕中央。把它的兄弟顺序再往后调，没有效果；临时把 UI 相机的可见层全选，它出现了。另一个同事说：「那就让两台相机都看所有层，绝不会漏。」先想想，这样可能让按钮被提交几次？

本课把问题拆成三关：节点是否进入了收集范围，批次是否对这台相机可见，最后写入的颜色有没有被覆盖。用普通 Web 路径、两个相机、同一个渲染场景和同一个窗口来讨论。

## 第一关：谁把这棵树交给批处理器？

[Canvas.onEnable](../../engine/3.8.7engine/cocos/2d/framework/canvas.ts#L203) 调用父类方法。[RenderRoot2D](../../engine/3.8.7engine/cocos/2d/framework/render-root-2d.ts#L44) 在启用时执行 `addScreen`，停用或销毁时移除。这里的 screen 是批处理器登记的渲染根，不是为这棵树专开一块显示屏。Canvas 还可在 [屏幕对齐逻辑](../../engine/3.8.7engine/cocos/2d/framework/canvas.ts#L223) 中调整所关联相机的正交高度和位置；这并不意味着其他相机就无法看见这个根下的内容。

[Batcher2D.walk](../../engine/3.8.7engine/cocos/2d/renderer/batcher-2d.ts#L906) 看激活状态、级联透明度和子节点顺序。普通分支里，即使按钮自己的颜色不透明，祖先令累计透明度接近零也可能挡住整段收集。先确认按钮能走到 `commitComp`，再讨论相机；如果没走到，调相机优先级没法补回缺失的数据。

## 第二关：看按钮自己的 Layer

[Node.layer 的 setter](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L1965) 更新本节点、通知自己的 UI 组件并发事件，这里没有递归把值传给所有子节点。运行时仅改弹窗父节点，不应假设按钮也改了层。编辑器可能另有批量操作，核对时直接读最终渲染节点。

[commitComp](../../engine/3.8.7engine/cocos/2d/renderer/batcher-2d.ts#L453) 在切换批次状态时记录组件节点的层，生成批次时写入 [visFlags](../../engine/3.8.7engine/cocos/2d/renderer/batcher-2d.ts#L733)。跟到 Web 自定义管线的 [_recordUI](../../engine/3.8.7engine/cocos/rendering/custom/executor.ts#L1188)，核心判断可以写成：

```ts
const eligible = (camera.visibility & batch.visFlags) !== 0;
```

两个掩码有重叠位即可，不要求完全相等。用教学位值举例：榜单层 `0010`，弹窗层 `0100`。相机只看 `0010` 时，按钮 `0100` 被跳过；改成 `0110`，两者都通过。通过后还有 Pass 的阶段匹配等条件，不能直接下结论说屏幕上已有按钮。这是 UI 批次路径，不是把 3D 模型裁剪代码照搬过来。

## 第三关：什么顺序，排的是谁？

普通树遍历中的兄弟顺序影响组件进入队列的先后，启用额外 2D 排序时还要看 [记录与排序](../../engine/3.8.7engine/cocos/2d/renderer/batcher-2d.ts#L881)。另一条线是 [Root._frameMoveEnd](../../engine/3.8.7engine/cocos/root.ts#L790)，把相机按 `priority` 从小到大排好再交给管线。后面的相机若在同一目标上清除颜色，前面已经画出的按钮仍可能消失。要核对目标、视口与清屏设置，不能拿兄弟顺序去解决跨相机清屏。

这三个旋钮在 [Camera 组件](../../engine/3.8.7engine/cocos/misc/camera-component.ts#L215) 上相邻，作用却互不替代。举个排查顺序：先只关掉后一台相机，若按钮恢复，说明原来那条 UI 路径至少能够单独工作；再恢复后一台相机，只去掉它的颜色清除。如果按钮仍消失，下一步检查后绘制的不透明背景是否覆盖了它。不能把「禁用第二台相机有效」直接解释成「只要关掉清屏就行」。

## 实验：消失和重复，哪一个是层的问题？

在本课目录运行[独立实验](src/main.ts)：

```powershell
deno run src/main.ts
```

```text
missing: buttonHits=0 target=world,board
fixed: buttonHits=1 target=world,board,button
twice: buttonHits=2 target=world,button,board,button
lateClear: buttonHits=1 target=world
```

先让 UI 相机漏掉弹窗层，`buttonHits=0`。只改可见掩码，得到 1。再让另一台相机也能看到弹窗，得到 2。最后让只画场景的相机排到 UI 后面并清颜色，按钮通过筛选 1 次，最终列表里却没有它。模型将窗口简化成保留绘制名称的列表，不模拟像素重叠、深度、混合或管线合并。

**Web 复验与练习。** 对同一按钮记录 `node.layer`、每台相机的 `visibility`、目标和优先级。一次只改一个掩码位，在 `_recordUI` 观察是哪台相机通过筛选；若使用另一条管线，先找对应 UI 阶段。不要长期保留全选作为修复。

**面试追问：为什么按钮能响应却不一定看得见？** 响应只能证明相应事件路径到达了业务代码，不能替代批次、相机和最终颜色的证据。按上面三关找最早丢失的位置，比在层级面板反复拖节点更有用。

---

[课程首页](../README.md) · [全部课次](../课程大纲.md) · [上一课：39 跨相机换算](../s39_coordinate_spaces/README.md) · [下一课：41 换帧尺寸](../s41_sprite_frame/README.md)
