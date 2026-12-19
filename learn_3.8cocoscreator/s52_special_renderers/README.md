# 第 52 课｜头像裁剪、进度环、骨骼和礼花，哪一个拖慢了榜单？

> Creator 3.8.7 · Web ｜ Mask、Graphics、Spine、ParticleSystem2D

策划把榜首卡片做成了动态名片：头像用圆形 Mask，进度环每帧描一遍，旁边站着 Spine 角色，领取时喷礼花。美术问，删掉哪一个最省？如果你只看层级面板，它们都只有一个节点；如果你只看 DrawCall，又会漏掉还没走到绘制的工作。

先给每种组件找一个可观察、可单独改变的量。不要把模板深度、三角形数、动画分段和粒子数加起来，给出一个没有单位的“性能分”。

## Mask：进入次数不等于最大深度

[Mask 选择承载组件](../../engine/3.8.7engine/cocos/2d/components/mask.ts#L374)：图片模板用 Sprite，其他类型走 Graphics；矩形和椭圆会根据尺寸、锚点等[重建轮廓并填充](../../engine/3.8.7engine/cocos/2d/components/mask.ts#L410)。因此换成图片模板能改变轮廓的生成方式，但并未消除模板阶段。

[Batcher2D._insertMaskBatch](../../engine/3.8.7engine/cocos/2d/renderer/batcher-2d.ts#L1034) 先收尾并重置状态，压栈，准备清模板模型的批次。遮罩形状写当前层的位，子内容测试有效位，离开子树时[再收尾并弹栈](../../engine/3.8.7engine/cocos/2d/renderer/batcher-2d.ts#L966)。两枚并排头像先后进入两次，最多同时占一层；列表裁剪里再套头像也是进入两次，峰值却是两层。不能用最大深度倒推一帧进入了几次，更不能凭节点数给所有项目指定固定的额外 DrawCall。

## Graphics：先问轮廓有没有重建

[Graphics.stroke](../../engine/3.8.7engine/cocos/2d/components/graphics.ts#L587) 和 [fill](../../engine/3.8.7engine/cocos/2d/components/graphics.ts#L604) 会标记需要上传并调用各自的 assembler。看 [Web 填充分支](../../engine/3.8.7engine/cocos/2d/assembler/graphics/webgl/graphics-assembler.ts#L336)：简单路径可固定第一个顶点，按扇形追加索引；复杂路径走 Earcut 三角化。描边还要处理线宽、连接和端点，不适合用圆环的控制点数量直接估算。

[Graphics._render](../../engine/3.8.7engine/cocos/2d/components/graphics.ts#L690) 在有需要时上传数据，再走 `commitModel`。保留已经画好的轮廓和每帧 `clear` 后重画，即使画面相同，前者也可能省下重复构网。先让进度不变，比较两种写法，再决定要不要改资源。

## Spine：一套骨骼可以提交多段

[动画推进](../../engine/3.8.7engine/cocos/spine/skeleton.ts#L1077) 有缓存与实时两条路，[取得网格与提交](../../engine/3.8.7engine/cocos/spine/skeleton.ts#L1163)也分开看。`_render` 遍历绘制列表，有纹理的段把索引起点、数量、纹理和材质交给 `commitMiddleware`。缓存动画可改变数据来源，并不能自动让不同材质的段合成一段。

[中间件合并判断](../../engine/3.8.7engine/cocos/2d/renderer/batcher-2d.ts#L546) 要求前后允许合并、同 MeshBuffer、同底层纹理、相同材质哈希、索引连续且同层。这里比较的是材质哈希，不是普通 Sprite 那一行对象比较。四段材质为 `A A B A` 时，即便其他条件满足，也只能把最前面的两段合起来。

## ParticleSystem2D：停发不等于模拟清零

[lateUpdate](../../engine/3.8.7engine/cocos/particle-2d/particle-system-2d.ts#L868) 在未结束时推进 [Simulator.step](../../engine/3.8.7engine/cocos/particle-2d/particle-simulator-2d.ts#L332)。先限制时间步长并判断发射，再按当前粒子数申请每粒四顶点、六索引。逐粒扣寿命；死亡时[交换移除并缩小数据范围](../../engine/3.8.7engine/cocos/particle-2d/particle-simulator-2d.ts#L460)。`stopSystem()` 关闭发射，旧粒子仍可消耗模拟时间。[是否可渲染和如何提交](../../engine/3.8.7engine/cocos/particle-2d/particle-system-2d.ts#L1227)另有条件，不能从存活数直接推导屏幕上还显示多少粒。

这里还有一个会影响复现实验的细节。两个设备同样经历一次很长的卡顿，并不代表模拟器会把整段时间用于扣减寿命。它会先截断过大的时间步长，[组装器初始化上限](../../engine/3.8.7engine/cocos/particle-2d/particle-system-2d-assembler.ts#L46)时用到了游戏帧间隔。对比时除了记现实经过的秒数，还应记录实际参与模拟的步长。

若礼花消失之后整张卡片也不见了，先检查组件挂在哪个节点。[模拟结束的处理](../../engine/3.8.7engine/cocos/particle-2d/particle-system-2d.ts#L1212)在满足自动移除条件时会销毁该节点，而不仅仅是把粒子数组清空。把一次性礼花放到独立子节点，才能让它的生命周期和长期复用的卡片分开。

## 实验：四个计数器，四种单位

在本课目录运行[独立实验](src/main.ts)：

```powershell
deno run src/main.ts
```

```text
Mask 进入数/最大深度：2/1，2/2
Graphics 三角形：6，30
Spine 关闭/开启合并后的段数：4，3
停发后检查数/剩余顶点/剩余索引：3/8/12，2/4/6，1/0/0
```

模型用成对符号表示遮罩进出，只计算 8 和 32 点凸多边形的扇形填充；骨骼段固定同层、同缓冲；粒子剩余寿命为 5、15、25 毫秒，每步扣 10 毫秒。它不运行动画库、模板测试或真实发射器，四行不能用来排名耗时。

**Web 复验。** 固定列表位置和动画时间段，每轮恢复基线，只取消一种工作：去掉一层裁剪、停止重复画环、固定骨骼姿态、取消本次礼花。分别记进入次数、构网调用、绘制段和活粒子数，再看 CPU 火焰图与相同画面区间的帧耗时。若停发的首帧仍慢，先验证旧粒子是否已经消失。

**面试追问：** 为什么图形提交数没变，动画仍可能优化成功？因为每帧生成数据的 CPU 工作可以减少。

**练习：** 把第三个骨骼段的材质哈希也设成 A，但让最后一段起点从 18 变为 20。参考答案：开启合并时仍有两段，末尾的索引缺口不能靠相同材质跨过去。

---

[课程首页](../README.md) · [全部课次](../课程大纲.md) · [上一课：51 动态合图](../s51_dynamic_atlas/README.md) · [下一课：53 透明覆盖](../s53_overdraw/README.md)
