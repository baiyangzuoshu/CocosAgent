# 第 40 课｜Camera、可见性判断与渲染顺序

Creator 3.8.7 · Web · Stage04<br>
[LevelUp L040 原课](https://notes.yoyoufun.cn/002-cocos/进阶课程/04_Renderer/L040-Camera可见性判断与渲染顺序.html) · [2.4.15 同课](../../learn_2.4cocoscreator/s40_group_camera/README.md)

> **关键点**　节点在更新，不等于相机选中了它。还要核对可见层、视口和后续相机是否清掉了已经画出的内容。

**本课目标：** 在双相机场景中分开检查激活、可见范围、分组筛选、绘制顺序和最终写入，用对照判断屏外对象还有哪些成本。

[源码精读](#reading) · [实验结果](#lab) · [练习](#practice) · [源码定位](#sources)

## SkillCamera 已经启用，为什么预览特效只在编辑器里看得见？

战斗场景新加了技能预览镜头。`Effect` 节点在画面中央，激活着，SpriteFrame 和材质也都正常，Sprite 的颜色 alpha 是 255。

把场景编辑器里看到的内容当成运行相机的输出，容易漏掉一个关键条件：**这个 Sprite 在不在 SkillCamera 负责的范围内？**

![世界镜头和技能镜头的选层范围可以不同。技能仍在更新，不保证最后像素里有它。](../../docs/cocos-creator-levelup/40.svg)

## 镜头除了位置还决定什么？

相机确定观察变换、投影范围、输出目标和视口；还会过滤可见层，决定进入这个目标时是否清除颜色、深度或模板。给每一台镜头各留一行配置，不能把两台相机的条件混在一起。

1. `active` 只表示节点自己的开关。先看 `activeInHierarchy`，再看渲染组件是否实际启用。脚本在运行不代表有可用的几何和材质。

2. 计算世界位置、尺寸和缩放，投影到该镜头的视口。层筛选是另一道条件，不能因为点在中央就略过。

3. 即使符合提交条件，也可能被后续清屏、遮挡、深度或模板测试挡掉。若输出是 RenderTexture，还要查它在哪里被显示。

### 3.8.7 的 Layer 如何参与判断？

以普通 Web UI 为例，Canvas 启用时由 `RenderRoot2D` 登记渲染根。`Batcher2D.walk` 先核对激活与累计透明度。

能走到 `commitComp` 才有几何可交给相机。

迁移时不要把旧 `groupIndex` 当作 Layer，运行时只改父节点的 `layer` 也不会递归替孩子改值。批处理器读取组件节点的层，写入 `visFlags`。

带 UI 阶段的 WebPipeline 在 `_recordUI` 检查 `camera.visibility & batch.visFlags` 是否非零，并继续匹配 Pass 阶段。

假设 World 位 2、Skill 位 4，SkillCamera 仅接纳 2，就会漏掉特效。

这个按位与不等于对每个 UI 矩形做空间裁剪，也不同于 3D 模型的视锥测试。

同一镜头内先看兄弟次序与是否启用额外 2D 排序。相机间看 `Root._frameMoveEnd` 的 `priority` 升序，以及相机清屏、视口与输出目标。

旧版 `depth` 和节点 `zIndex` 不是这里的相机与 UI 次序接口。

## 多开一台相机能解决漏画吗？

同一对象被两个镜头接纳时，两次都可能提交，增加筛选、状态切换、绘制和目标写入。

两个半透明图元也不能为合批任意交换先后：在黑背景上按常见直通 alpha 混合，半透明红后叠半透明蓝得到 `(0.25,0,0.5)`，反过来红、蓝权重互换。

先说清要改的是相机顺序、同一相机内的对象顺序，还是对象自身的多个 Pass。

<a name="reading"></a>

### 源码精读：SkillCamera 的 visibility 在哪里真正筛掉一个 UI 批次？

**1. 看批处理器从哪个节点取层**<br>
[batcher-2d.ts:467–475](../../engine/3.8.7engine/cocos/2d/renderer/batcher-2d.ts#L467-L475)

```ts
this._currLayer = comp.node.layer;
if (frame) {
    if (DEBUG) {
        assert(frame.isValid, 'frame should not be invalid, it may have been released');
    }
    this._currTexture = frame.getGFXTexture();
    this._currSampler = frame.getGFXSampler();
    this._currTextureHash = frame.getHash();
    this._currSamplerHash = this._currSampler.hash;
```

提交这份数据时，`_currLayer` 取自渲染组件自己的节点。核对技能时应检查真正承载 Sprite 的节点，不能只看父节点名字或 Canvas 是否已经启用。

**2. 从节点的 layer 追到批次的 visFlags**<br>
[batcher-2d.ts:733–742](../../engine/3.8.7engine/cocos/2d/renderer/batcher-2d.ts#L733-L742)

```ts
curDrawBatch.visFlags = this._currLayer;
curDrawBatch.texture = this._currTexture;
curDrawBatch.sampler = this._currSampler;
curDrawBatch.inputAssembler = ia;
curDrawBatch.useLocalData = this._currTransform;
curDrawBatch.textureHash = this._currTextureHash;
curDrawBatch.samplerHash = this._currSamplerHash;
curDrawBatch.fillPasses(mat, depthStencil, dssHash, null);

this._batches.push(curDrawBatch);
```

这一批使用的可见位、纹理、采样器和输入装配器都被记到 DrawBatch。相机随后筛选的是这份批次记录，而不是逐个询问脚本有没有运行。

**3. 在执行器找到两个跳过条件**<br>
[executor.ts:1188–1207](../../engine/3.8.7engine/cocos/rendering/custom/executor.ts#L1188-L1207)

```ts
protected _recordUI (): void {
    const batches = this.camera!.scene!.batches;
    for (let i = 0; i < batches.length; i++) {
        const batch = batches[i];
        let visible = false;
        if (this.camera!.visibility & batch.visFlags) {
            visible = true;
        }

        if (!visible) continue;
        // shaders.length always equals actual used passes.length
        const count = batch.shaders.length;
        for (let j = 0; j < count; j++) {
            const pass = batch.passes[j];
            if (pass.phaseID !== this._currentQueue.phaseID) continue;
            const shader = batch.shaders[j];
            const ia: InputAssembler = batch.inputAssembler!;
            const ds = batch.descriptorSet!;
            recordCommand(context.commandBuffer, this._renderPass, pass, ds, shader, ia);
        }
```

相机可见位与批次没有交集，就连 Pass 循环也不进入。命中还需 Pass 的阶段匹配当前队列才会记录命令。脚本更新、层命中、命令记录是三件不同的事。

**4. 层命中后，再查多相机顺序**<br>
[root.ts:793–801](../../engine/3.8.7engine/cocos/root.ts#L793-L801)

```ts
if (this._pipeline && cameraList.length > 0) {
    director.emit(Director.EVENT_BEFORE_COMMIT);
    cameraList.sort((a: Camera, b: Camera): number => a.priority - b.priority);

    for (let i = 0; i < cameraList.length; ++i) {
        cameraList[i].geometryRenderer?.update();
    }
    director.emit(Director.EVENT_BEFORE_RENDER);
    this._pipeline.render(cameraList);
```

相机按 `priority` 升序交给渲染管线。若两台都选中技能，可能重复绘制；若世界相机后画，仍要查输出目标、视口和实际清屏设置，不能把最后没留色都归为层错误。

## CameraProbe：两台相机各负责一个 Layer

编辑器中建 `WorldCamera`、`SkillCamera`、各挂 Sprite 的 `WorldGroupNode` 和 `SkillGroupNode`，在 `Canvas` 下放 `StatusLabel` 单独显示结果。

将两枚 UI Sprite 置于有效的 Canvas 渲染根下，在编辑器分别指定 World、Skill 层。

让两个 Sprite 互不遮挡，先让前一台清颜色、后一台保留颜色，两台各自只接纳对应层。

```ts
const cameras = [this.worldCamera, this.skillCamera];
for (const cam of cameras) {
    console.log(cam.node.name, cam.enabledInHierarchy, cam.visibility, cam.priority, cam.clearFlags, cam.rect);
}
console.log(this.target.activeInHierarchy, this.target.layer);
```

只撤掉 SkillCamera 的 Skill 位，再恢复；接着分别调顺序、颜色清除、缩小技能视口。每轮只改一个条件。

下列模型把世界与特效记作 W、S，两者是同一目标中不同位置的贡献。清除按全目标处理，假定每个命中的对象只有一个有效 Pass。

<a name="lab"></a>

在本课目录运行[独立实验](src/main.ts)：

```powershell
deno run src/main.ts
```

**模型结果**　把相机命中和最终留色分开

| 条件 | 更新 | 命中相机 | 技能留色 |
| --- | --- | --- | --- |
| 各看一组 | 1 | 1 | 有 |
| 漏选技能 | 1 | 0 | 无 |
| 移出视口 | 1 | 1 | 无 |
| 停用技能 | 0 | 0 | 无 |
| 两机都看 | 1 | 2 | 有 |
| 后画清屏 | 1 | 1 | 无 |

<details>
<summary>展开完整运行日志</summary>

```text
各看一组 更新/命中/留色: 1/1/WS
漏选技能 更新/命中/留色: 1/0/W
移出视口 更新/命中/留色: 1/1/W
停用技能 更新/命中/留色: 0/0/W
两机都看技能 更新/命中/留色: 1/2/WSS
世界后画并清屏 更新/命中/留色: 1/1/W
```

</details>

**日志读法：** 命中只统计技能对象。第三行没有改相机，特效只是移出几何可见范围，因而仍能通过层检查；第四行是真正停用，更新也停止。

最后一行特效曾命中却被后画的 WorldCamera 清除。模型不模拟真实裁剪、场景清除范围或像素着色。

## 两个现场问题

- **屏外还是卡。** 只改掩码，再只停用渲染组件，最后停用相关动画与逻辑。比较 `update`、布局、变换和提交。

  大地图可以分区，长列表可虚拟化；停用会触发生命周期，不能一律销毁。

- **加小地图后主画面变黑。** 逐台禁用定位冲突，再恢复小地图，只去掉清色，核对目标、视口、实际清除范围和顺序。若仍异常，再查背景覆盖或模板，不能只改节点层级。

<a name="practice"></a>

## 练习

1. **概念：** 激活能证明最终可见吗？
2. **应用：** 让两台都看 Skill 是可靠修复吗？
3. **排错：** 相机不画了，脚本还在跑是否异常？

<details>
<summary>展开参考答案</summary>

1. 不能，还缺渲染状态、相机、视口和像素结果。
2. 只适合诊断，可能重复绘制。按职责恢复各自的可见范围。
3. 不异常。相机过滤与调度开关不是一回事。若层检查通过却没有结果，再从材质、Mask、后续清屏和目标平台的程序错误取证。

</details>

<a name="sources"></a>

## 源码定位

<details>
<summary>按讲解顺序查阅 · 11 处源码</summary>

**镜头除了位置还决定什么？**

- Canvas 启用　[canvas.ts:203](../../engine/3.8.7engine/cocos/2d/framework/canvas.ts#L203)
- RenderRoot2D　[render-root-2d.ts:44](../../engine/3.8.7engine/cocos/2d/framework/render-root-2d.ts#L44)
- Batcher2D.walk　[batcher-2d.ts:906](../../engine/3.8.7engine/cocos/2d/renderer/batcher-2d.ts#L906)
- layer　[node.ts:1965](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L1965)
- 批处理器　[batcher-2d.ts:467](../../engine/3.8.7engine/cocos/2d/renderer/batcher-2d.ts#L467)
- visFlags　[batcher-2d.ts:733](../../engine/3.8.7engine/cocos/2d/renderer/batcher-2d.ts#L733)
- _recordUI　[executor.ts:1188](../../engine/3.8.7engine/cocos/rendering/custom/executor.ts#L1188)
- 额外 2D 排序　[batcher-2d.ts:881](../../engine/3.8.7engine/cocos/2d/renderer/batcher-2d.ts#L881)
- Root._frameMoveEnd　[root.ts:790](../../engine/3.8.7engine/cocos/root.ts#L790)
- 清屏　[camera-component.ts:251](../../engine/3.8.7engine/cocos/misc/camera-component.ts#L251)
- 视口与输出目标　[camera-component.ts:473](../../engine/3.8.7engine/cocos/misc/camera-component.ts#L473)

</details>

## 本课小结

将“存在”“更新”“被镜头接纳”“最终看见”分列检查。下一课回到 Sprite，观察一次换帧怎样改变绘制数据。

---

[上一课：39 坐标空间](../s39_coordinate_spaces/README.md)　·　[下一课：41 精灵渲染数据](../s41_sprite_frame/README.md)

[课程首页](../README.md)　·　[全部课次](../课程大纲.md)
