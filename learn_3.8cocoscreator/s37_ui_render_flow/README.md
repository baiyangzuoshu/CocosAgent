# 第 37 课｜悬赏卡这一帧没刷新，为什么还会被画出来？

> Creator 3.8.7 · Web ｜ Director、UIRendererManager、Root、Batcher2D ｜ 渲染入口

公会悬赏榜有两张卡。A 刚领完奖励，同一帧里先换成「结算中」，又换成「已领取」；B 从打开界面起就没变过。把断点打在 `UIRenderer.updateRenderer`，可能只停在 A 一次。那 B 靠什么留在画面里？是引擎把上一帧的屏幕存下来，又把 A 贴上去了吗？

先固定条件：普通 Web 预览，已完成首帧，两个 Sprite 都在同一个启用的 Canvas 下，材质与图片有效，没有遮罩、静态子树或额外排序。给自己出三道预测题：**本帧谁更新数据？谁提交几何？谁最终被相机画出？** 这三个问题要去不同的地方找证据。

## 先在帧循环里找到分界

打开 [Director.tick](../../engine/3.8.7engine/cocos/game/director.ts#L767)，先跳过脚本调度部分，找到 `BEFORE_DRAW`。其后的两行值得分开打断点：

```ts
uiRendererManager.updateAllDirtyRenderers();
this._root!.frameMove(dt);
```

第一行处理需要更新的 UI 组件，第二行推进整帧渲染。两行都在 `_paused` 的条件块之外，但仍受 `_invalid` 控制。所以暂停 Director 的逻辑更新，不能单凭这一点断定 UI 绘制也停了。反过来，进入 `BEFORE_DRAW` 也不代表屏幕一定刷新过。

## 第一行：处理「数据有变」的组件

[UIRenderer.onEnable](../../engine/3.8.7engine/cocos/2d/framework/ui-renderer.ts#L367) 注册组件并请求更新。换帧时，标脏操作会把已有渲染数据的 `vertDirty` 设为真，再通知管理器。看 [markDirtyRenderer](../../engine/3.8.7engine/cocos/2d/framework/ui-renderer-manager.ts#L58)：组件必须仍在册，并且它记录的版本不同于管理器当前版本，才会入队。

这就解释了 A 的两次赋值。两次 setter 都可能做工作，但同一轮处理之前，队列里通常只有一个 A。轮到 [updateRenderer](../../engine/3.8.7engine/cocos/2d/framework/ui-renderer.ts#L471)，组装器拿到的是当时的组件状态，再由组件判断 `_canRender()`，保存 `_renderFlag`。管理器处理完清空队列、版本递增。去重单位是**管理器的一轮**，不是永久忽略同一组件，更不是拦下第二次业务赋值。

再做一个反例：如果 A 的最后一次赋值是把帧清空呢？[基类检查](../../engine/3.8.7engine/cocos/2d/framework/ui-renderer.ts#L511) 要求有共享材质、组件启用且颜色透明度大于零；[Sprite 还要检查帧和纹理](../../engine/3.8.7engine/cocos/2d/components/sprite.ts#L584)。这时 A 更新过数据，却不会通过本次提交判断，正好与 B 相反。

## 第二行：重新收集本帧要画的内容

[Root 的普通帧路径](../../engine/3.8.7engine/cocos/root.ts#L756) 先移除场景旧批次，从窗口收集相机。管线存在且有相机时，才进入 2D 批处理器的更新和缓冲上传等步骤。注意顺序：前一行的脏队列处理并不以这里找到相机为前提。

[Batcher2D.update](../../engine/3.8.7engine/cocos/2d/renderer/batcher-2d.ts#L273) 遍历的是登记过的渲染根，而不是刚才的脏队列。[walk](../../engine/3.8.7engine/cocos/2d/renderer/batcher-2d.ts#L906) 沿节点树收集，受激活状态、级联透明度等条件限制。普通分支进入组件的 `fillBuffers` 时要看 `_renderFlag`。B 上一轮得到的可绘制状态仍然有效，就能继续提交。相邻组件有机会合成一个批次；批次进入场景后，还有相机可见性、Pass 等筛选。**两次组件提交既不等于两次绘图命令，也不证明两个像素都看得见。**

这里复用的是准备好的数据，而不是靠保留上一帧的屏幕截图。想验证两者的区别，可以让 A、B 的父节点一起移动：两张卡应该都能跟随，而 B 的图片仍不需要重新加载。

## 实验：排队一次，提交几次？

在本课目录运行[独立实验](src/main.ts)：

```powershell
deno run src/main.ts
```

```text
1: update=A,B submit=A,B A=可领取 B=可领取
2: update=A submit=A,B A=已领取 B=可领取
3: update=- submit=A,B A=已领取 B=可领取
4: update=B submit=- A=已领取 B=已过期
5: update=- submit=A,B A=已领取 B=已过期
6: update=A submit=B A= B=已过期
```

第一轮初始化。第二轮连续改 A 两次，只更新 A，提交仍是 A、B，A 的数据已是「已领取」。第三轮没人更新，仍提交两张卡。第四轮去掉所有相机再改 B，B 的数据更新了，提交列表却为空。恢复相机后不再标脏，两张卡又能提交。最后用空串模拟清空 A 的帧，更新的是 A，提交的却只有 B。

实验只模拟注册、去重、状态缓存和收集门槛；没有纹理、GPU 或真实指令，`submit` 数的是通过提交条件的组件。源码中上述 `Batcher2D.update` 在 JSB 分支直接返回，不应把实验当作原生执行记录。

**Web 复验与练习。** 等界面稳定后，在业务脚本的同一次 `update` 内连续替换 A 的两个有效 SpriteFrame。用节点名过滤断点，分别在 `updateRenderer` 与 [Sprite._render](../../engine/3.8.7engine/cocos/2d/components/sprite.ts#L580) 记帧号，再留一帧不操作。若 B 也更新，查布局是否改了尺寸，而不是先删掉更新逻辑。

**面试追问：清空脏队列能让界面不再消耗渲染时间吗？** 不能。它会丢失必要的数据更新，却不取消后面的遍历、批次构造与绘制。接下来把 B 的父节点挪动十个单位，看看连图片都没换时，究竟是哪一步改了顶点。

---

[课程首页](../README.md) · [全部课次](../课程大纲.md) · [上一课：36 安全退出](../s36_board_teardown/README.md) · [下一课：38 世界顶点](../s38_transform_vertices/README.md)
