# 第 37 课｜Cocos 2.x 渲染流程总览

Creator 2.4.15 · Web · Stage04<br>
[LevelUp L037 原课](https://notes.yoyoufun.cn/002-cocos/进阶课程/04_Renderer/L037-Cocos2x渲染流程总览.html) · [3.8.7 同课](../../learn_3.8cocoscreator/s37_ui_render_flow/README.md)

> **关键点**　从改文字到上屏，CPU 要准备数据、引擎要提交绘制、GPU 要处理像素。相同绘制次数不代表前面的工作相同。

**本课目标：** 从排行榜的 100 次文字赋值追到像素，分别找出 CPU 更新、绘制提交和 GPU 执行的证据。

[源码精读](#reading) · [实验结果](#lab) · [练习](#practice) · [源码定位](#sources)

## 只更新战力数字，为什么排行榜卡了一帧？

服务器推送了一批战力。排行榜已经打开，100 个 Item 的头像、排名和位置都没动，脚本只把每个 `player.power` 转成字符串交给 `powerLabel`。

这段循环很快结束，画面却顿了一下。要是把计时器只放在循环两端，漏掉了什么？

![排行榜写入战力数字后，先准备 UI 数据，再组织批次，最后经图形接口绘制。](../../docs/cocos-creator-levelup/37-24.svg)

先接上前三阶段：Node 和组件持有状态，帧循环决定消费时机，加载系统交付纹理、字体与帧。

现在再看一次绘制的五层工作：**场景状态 → 渲染组件 → 组装器与 RenderData → 批次和绘制 → GPU 与目标像素**。

若 UI 最终没有绘制，也不能据此抹掉前面已经做完的工作。

## 哪一层知道要画什么？

拿 `StartButton` 作对照。空节点可以移动，挂上 Button 可以负责交互，业务脚本决定何时开始游戏；这些都不能替 Sprite 指定采样区域。

Sprite 消费帧、尺寸、颜色等信息。Label 还要解释文字、样式和可用宽度。

对排行榜而言，改成更宽的数字可能先要求重新排版、产生新字形，再因尺寸改变触发父 Layout。一百次赋值不一定要做一百次这些工作，但下游不在业务循环中结束。

沿 `CCLabel.string` 查看：文本不同才调用 `setVertsDirty()`，后面的非空检查却不依赖这个差异。

`markForRender(true)` 会打开节点渲染与更新标记。

即使进了普通 Web 字体的 `TTF.updateRenderData`，仍有一次几何脏检查；真要重建才测量、绘制、写尺寸和顶点。

不要把 setter 次数当作重建次数。

## 数据为什么不是写一次就画一次？

沿 mainLoop 绘制入口进 `renderer.render` 和 `RenderFlow.render`。节点的标记决定本轮有哪些步骤。

同一位连设两次不代表要顺序消费两份中间结果。看更新、调色、填充，更新之后可以清掉更新位，填入本帧批次却仍要执行。

以 `Simple` 为例，组装器按需准备几何、UV 等数据；Renderer 需要顶点和索引，不需要 JavaScript 里的节点名。

`ModelBatcher._flush` 可以把相邻且状态兼容的几何组织成一个非空索引段，交给带 Effect 的 Model。

相机 View 检查掩码、选阶段和 Pass，最后看 `Device.draw` 有没有非零绘制。这里追踪 WebGL，不能据此推断 Canvas 后端或原生分支。

- **`node.x`**　检查局部位置与世界顶点。不需换纹理。
- **`node.color`**　检查节点调色标记与颜色槽。不一定复制材质。
- **`sprite.spriteFrame`**　检查帧、UV、尺寸及底层纹理。同页切图未必拆批。
- **`label.string`**　检查内容、字体缓存、排版、布局与几何。同值也不等于 setter 免费。

<a name="reading"></a>

### 源码精读：改了 100 行战力，哪些工作不会出现在 DrawCall 计数里？

**1. 先找到收集与绘制的分界**<br>
[render-flow.js:241–251](../../engine/2.4.15engine/cocos2d/core/renderer/render-flow.js#L241-L251)

```js
RenderFlow.render = function (rootNode, dt) {
    _batcher.reset();
    _batcher.walking = true;

    RenderFlow.visitRootNode(rootNode);

    _batcher.terminate();
    _batcher.walking = false;

    _forward.render(_batcher._renderScene, dt);
};
```

`visitRootNode` 在批处理器工作期间访问树，`terminate` 收尾之后才把渲染场景交给 `_forward`。所以同样一次提交，前面可能遍历了完全不同数量的脏组件。

**2. 进入一个需要更新数据的节点**<br>
[render-flow.js:52–57](../../engine/2.4.15engine/cocos2d/core/renderer/render-flow.js#L52-L57)

```js
_proto._updateRenderData = function (node) {
    let comp = node._renderComponent;
    comp._assembler.updateRenderData(comp);
    node._renderFlag &= ~UPDATE_RENDER_DATA;
    this._next._func(node);
};
```

RenderFlow 把组件交给它选中的组装器，返回后才清除本次更新位并继续下一步。这里调用的是 `updateRenderData`，不是 WebGL 的绘制命令。

**3. 把一个真正变字的 TTF Label 代进去**<br>
[ttf.js:100–116](../../engine/2.4.15engine/cocos2d/core/renderer/utils/label/ttf.js#L100-L116)

```js
updateRenderData (comp) {
    super.updateRenderData(comp);

    if (!comp._vertsDirty) return;

    this._updateProperties(comp);
    this._calculateLabelFont();
    this._updateLabelDimensions();
    this._updateTexture(comp);
    this._calDynamicAtlas(comp);

    comp._actualFontSize = _fontSize;
    comp.node.setContentSize(_nodeContentSize);

    this.updateVerts(comp);

    comp._vertsDirty = false;
```

如果 `_vertsDirty` 未置位会提前返回；置位时才计算字体、尺寸、纹理和顶点，最后清掉标志。100 行战力一起变化时，这些工作可以逐行发生，却不要求提交次数也增加 100。

**4. 看另一道工序：把数据放进批次**<br>
[render-flow.js:78–83](../../engine/2.4.15engine/cocos2d/core/renderer/render-flow.js#L78-L83)

```js
_proto._render = function (node) { // 渲染阶段由节点的渲染组件及其 assembler 填充批次缓冲区。
    let comp = node._renderComponent;
    comp._checkBacth(_batcher, node._cullingMask);
    comp._assembler.fillBuffers(comp, _batcher);
    this._next._func(node);
};
```

先比较本组件与当前批次的状态，再让组装器填缓冲。连续且状态相容的内容可能共用一次提交。诊断排行榜时，应分别统计文字变化、组装器更新与最终绘制。

## 提交了，还缺哪一步？

顶点程序先输出裁剪空间位置，三角形经光栅化产生候选片元。片元程序采样、计算颜色，测试和混合决定最终写进目标的值；后续绘制还可能覆盖它。

因而要分开量：CPU 准备数据看矩阵、文字、布局与几何调用栈；CPU 与驱动提交看缓冲、材质切换、DrawCall；GPU 执行另看覆盖、采样、带宽和设备计时。

提交函数返回并不证明屏幕已经更新。

## RenderFlowProbe：每次只动一种输入

在编辑器里给 `Canvas` 添加 `MoveGroup`、`ColorGroup`、`LabelGroup` 和组外的 `ControlPanel`。

前两组各放 100 个同图集 Sprite，末组放 100 个同样式 Label。

每轮只激活待测组，先记该组静止基线；在同一包、分辨率和设备各重复三次，记录 CPU Frame、DrawCall、帧时间与可用的 GPU 计时。

模式 1 用 `100 × sin(t)` 移父级，模式 2 把绿色和蓝色通道设为 `floor(127 × (1 + sin(t)))`，模式 3 逐帧显示累计时间，模式 4 仅在整数秒变化时写。

移动用 `moveGroup.x`，调色给每个 Sprite 所在节点整体赋 `cc.color(255, g, g)`。

<a name="lab"></a>

在本课目录运行[独立实验](src/main.ts)：

```powershell
deno run src/main.ts
```

**模型结果**　两秒内各绘制 120 次，比较每种操作的影响

| 模式 | 业务写入 | 变化项 | 次数 |
| --- | --- | --- | --- |
| 0 静态 | 0 | 无 | 0 |
| 1 移父级 | 120 | 受影响的图 | 11,900 |
| 2 调色 | 12,000 | 颜色 | 9,000 |
| 3 逐帧改字 | 12,000 | 文字 | 12,000 |
| 4 按秒改字 | 200 | 文字 | 200 |

<details>
<summary>展开完整运行日志</summary>

```text
0: 0 / 0 / 0 / 0 / 120
1: 120 / 11900 / 0 / 0 / 120
2: 12000 / 0 / 9000 / 0 / 120
3: 12000 / 0 / 0 / 12000 / 120
4: 200 / 0 / 0 / 200 / 120
```

</details>

**日志读法：** 实验用 `0 ≤ t < 2` 的 120 个等距样本，不计初始化。列依次是业务写入、受移动影响的 Sprite 次数、实际调色差异、文字差异和简化绘制次数。

计时组初始空串，调色组从白色开始。把同组的非空几何按一个 Model、一个 View 和一个 Pass 计。

这是故意固定提交条件的反例，不是对真实字体纹理、批次或帧耗时的预测。

## 战力滚动一秒，先改哪里？

如果 DrawCall 平稳但 CPU 上升，先冻结数字动画，保留相同的可见列表；再分别固定数字栏宽度、减少显示刷新、只刷新视口附近 Item，观察文字与布局调用。

插值仍可高频计算，动画结束立即停止无用更新。画面不变先核对写入、激活和相机；批次变化先比较边界两侧的纹理、材质与遮罩。

<a name="practice"></a>

## 练习

1. **概念：** 100 节点能推导出 100 次绘制吗？
2. **应用：** 同帧改位置、调色、换图，只查位置脏标记够吗？
3. **排错：** DrawCall 从 50 降到 10，帧时间没变怎么办？

<details>
<summary>展开参考答案</summary>

1. 空节点可以没有绘制，连续图元可能合批，多 Pass 或多镜头又可能重复绘制。
2. 不够，还要核对颜色、UV、尺寸和绑定的纹理。

3. 分三轮分别冻结文字与 Layout、缩小透明覆盖、预热纹理解码和上传。只在某一轮改善，就沿对应的时间线再验证，不凭次数给 GPU 定责。

</details>

<a name="sources"></a>

## 源码定位

<details>
<summary>按讲解顺序查阅 · 13 处源码</summary>

**哪一层知道要画什么？**

- CCLabel.string　[CCLabel.js:208](../../engine/2.4.15engine/cocos2d/core/components/CCLabel.js#L208)
- 非空检查　[CCLabel.js:723](../../engine/2.4.15engine/cocos2d/core/components/CCLabel.js#L723)
- 渲染与更新标记　[CCRenderComponent.js:138](../../engine/2.4.15engine/cocos2d/core/components/CCRenderComponent.js#L138)
- TTF.updateRenderData　[ttf.js:100](../../engine/2.4.15engine/cocos2d/core/renderer/utils/label/ttf.js#L100)

**数据为什么不是写一次就画一次？**

- mainLoop 绘制入口　[CCDirector.js:138](../../engine/2.4.15engine/cocos2d/core/CCDirector.js#L138)
- renderer.render　[index.js:126](../../engine/2.4.15engine/cocos2d/core/renderer/index.js#L126)
- RenderFlow.render　[render-flow.js:241](../../engine/2.4.15engine/cocos2d/core/renderer/render-flow.js#L241)
- 更新、调色、填充　[render-flow.js:52](../../engine/2.4.15engine/cocos2d/core/renderer/render-flow.js#L52)
- Simple　[simple.js:29](../../engine/2.4.15engine/cocos2d/core/renderer/webgl/assemblers/sprite/2d/simple.js#L29)
- ModelBatcher._flush　[model-batcher.js:135](../../engine/2.4.15engine/cocos2d/core/renderer/webgl/model-batcher.js#L135)
- 相机 View　[base-renderer.js:187](../../engine/2.4.15engine/cocos2d/renderer/core/base-renderer.js#L187)
- Device.draw　[device.js:1365](../../engine/2.4.15engine/cocos2d/renderer/gfx/device.js#L1365)
- 节点调色标记　[CCNode.js:1385](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L1385)

</details>

## 本课小结

先找谁使缓存失效，再查谁准备数据、谁提交、谁处理像素。下一课只动一个父节点，追踪 Transform Dirty 如何改变后代的世界矩阵。

---

[上一课：36 资源全程复盘](../s36_board_recycle/README.md)　·　[下一课：38 变换与顶点](../s38_world_vertices/README.md)

[课程首页](../README.md)　·　[全部课次](../课程大纲.md)
