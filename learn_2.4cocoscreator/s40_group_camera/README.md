# 第 40 课｜Camera、可见性判断与渲染顺序

> Creator 2.4.15 · Web · Stage04 ｜ [LevelUp L040 原课](https://notes.yoyoufun.cn/002-cocos/进阶课程/04_Renderer/L040-Camera可见性判断与渲染顺序.html) · [3.8.7 同课](../../learn_3.8cocoscreator/s40_canvas_camera/README.md)

**本课目标：** 在双相机场景中分开检查激活、可见范围、分组筛选、绘制顺序和最终写入，用对照判断屏外对象还有哪些成本。

## SkillCamera 已经启用，为什么预览特效只在编辑器里看得见？

战斗场景新加了技能预览镜头。`Effect` 节点在画面中央，激活着，SpriteFrame 和材质也都正常，`node.opacity` 是 255。把场景编辑器里看到的内容当成运行相机的输出，容易漏掉一个关键条件：**这个 Sprite 在不在 SkillCamera 负责的范围内？**

## 镜头除了位置还决定什么？

相机确定观察变换、投影范围、输出目标和视口；还会过滤可见层，决定进入这个目标时是否清除颜色、深度或模板。给每一台镜头各留一行配置，不能把两台相机的条件混在一起。

1. `active` 只表示节点自己的开关。先看 `activeInHierarchy`，再看渲染组件是否实际启用。脚本在运行不代表有可用的几何和材质。
2. 计算世界位置、尺寸和缩放，投影到该镜头的视口。层筛选是另一道条件，不能因为点在中央就略过。
3. 即使符合提交条件，也可能被后续清屏、遮挡、深度或模板测试挡掉。若输出是 RenderTexture，还要查它在哪里被显示。

### 2.4.15 的 Group 如何参与判断？

从 [Node.groupIndex](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L873) 跟到[有效组号](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L663)。本地为 0 时，有父级就继续向上找；Inspector 显示的默认组不一定意味着掩码是 1。[RenderFlow 遍历](../../engine/2.4.15engine/cocos2d/core/renderer/render-flow.js#L101)也对 0 选择继承。假设 World 组号 1、Skill 组号 2，分别对应位 2、4；实际项目以编辑器配置为准。

[Model](../../engine/2.4.15engine/cocos2d/core/renderer/webgl/model-batcher.js#L157)记录本段掩码，到 [BaseRenderer](../../engine/2.4.15engine/cocos2d/renderer/core/base-renderer.js#L187) 与 View 掩码按位与。若 SkillCamera 只有位 2，特效需要位 4，交集为零。检查相机[实际掩码更新](../../engine/2.4.15engine/cocos2d/core/camera/CCCamera.js#L525)而非只看显示名。这里不是按每个 Sprite 的世界包围盒做屏幕相交测试，不能据此推出屏外 2D 对象自动消失或停止更新。

同相机内先看普通节点的 [zIndex](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L1528)、父子和兄弟次序，再看实际阶段与材质。不同相机按 [depth](../../engine/2.4.15engine/cocos2d/core/camera/CCCamera.js#L359) 交给底层优先级，[View 排序](../../engine/2.4.15engine/cocos2d/renderer/renderers/forward-renderer.js#L30)是小值在前。后续 View 的[目标和清除操作](../../engine/2.4.15engine/cocos2d/renderer/core/base-renderer.js#L161)能改变之前的结果。3D 透明项的[距离排序](../../engine/2.4.15engine/cocos2d/renderer/renderers/forward-renderer.js#L330)不能直接当成所有 2D 节点的顺序。

## 多开一台相机能解决漏画吗？

同一对象被两个镜头接纳时，两次都可能提交，增加筛选、状态切换、绘制和目标写入。两个半透明图元也不能为合批任意交换先后：在黑背景上按常见直通 alpha 混合，半透明红后叠半透明蓝得到 `(0.25,0,0.5)`，反过来红、蓝权重互换。先说清要改的是相机顺序、同一相机内的对象顺序，还是对象自身的多个 Pass。

## CameraProbe：两台相机各负责一个 Group

编辑器中建 `WorldCamera`、`SkillCamera`、各挂 Sprite 的 `WorldGroupNode` 和 `SkillGroupNode`，在 `Canvas` 下放 `StatusLabel` 单独显示结果。在项目设置配置两组，分别选择节点组别。让两个 Sprite 互不遮挡，先让前一台清颜色、后一台保留颜色，两台各自只接纳对应层。

```ts
const cameras = [this.worldCamera, this.skillCamera];
for (const cam of cameras) {
    console.log(cam.node.name, cam.enabledInHierarchy, cam.cullingMask, cam.depth, cam.clearFlags, cam.rect);
}
console.log(this.target.activeInHierarchy, this.target.group);
```

只撤掉 SkillCamera 的 Skill 位，再恢复；接着分别调顺序、颜色清除、缩小技能视口。每轮只改一个条件。下列模型把世界与特效记作 W、S，两者是同一目标中不同位置的贡献。清除按全目标处理，假定每个命中的对象只有一个有效 Pass。

在本课目录运行[独立实验](src/main.ts)：

```powershell
deno run src/main.ts
```

```text
各看一组 更新/命中/留色: 1/1/WS
漏选技能 更新/命中/留色: 1/0/W
移出视口 更新/命中/留色: 1/1/W
停用技能 更新/命中/留色: 0/0/W
两机都看技能 更新/命中/留色: 1/2/WSS
世界后画并清屏 更新/命中/留色: 1/1/W
```

命中只统计技能对象。第三行没有改相机，特效只是移出几何可见范围，因而仍能通过层检查；第四行是真正停用，更新也停止。最后一行特效曾命中却被后画的 WorldCamera 清除。模型不模拟真实裁剪、场景清除范围或像素着色。

## 两个现场问题

- **屏外还是卡。** 只改掩码，再只停用渲染组件，最后停用相关动画与逻辑。比较 `update`、布局、变换和提交。大地图可以分区，长列表可虚拟化；停用会触发生命周期，不能一律销毁。
- **加小地图后主画面变黑。** 逐台禁用定位冲突，再恢复小地图，只去掉清色，核对目标、视口、实际清除范围和顺序。若仍异常，再查背景覆盖或模板，不能只改节点层级。

## 练习与答案

- **概念：** 激活能证明最终可见吗？**答案：** 不能，还缺渲染状态、相机、视口和像素结果。
- **应用：** 让两台都看 Skill 是可靠修复吗？**答案：** 只适合诊断，可能重复绘制。按职责恢复各自的可见范围。
- **排错：** 相机不画了，脚本还在跑是否异常？**答案：** 不异常。相机过滤与调度开关不是一回事。若层检查通过却没有结果，再从材质、Mask、后续清屏和目标平台的程序错误取证。

**小结：** 将“存在”“更新”“被镜头接纳”“最终看见”分列检查。下一课回到 Sprite，观察一次换帧怎样改变绘制数据。

---

[课程首页](../README.md) · [全部课次](../课程大纲.md) · [上一课：39 坐标空间](../s39_camera_conversion/README.md) · [下一课：41 精灵渲染数据](../s41_sprite_size/README.md)
