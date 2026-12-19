# 第 45 课｜开启灰度后，已领取的奖章为什么还带着橙色？

> Creator 3.8.7 · Web ｜ 内置 Sprite Effect、顶点与片元程序、插值 ｜ 逐行算颜色

领取成功后，策划要求把奖章置灰。脚本已经设置 `sprite.grayscale = true`，图案明暗也确实变了，但整枚奖章仍偏橙。关掉之前的高亮动画，颜色才恢复正常。要不要让美术再出一张灰度图？先回答一个更小的问题：内置着色器是把**采样结果**变灰，还是把**所有颜色相乘后的结果**变灰？

本课使用内置材质、普通 RGBA 图片和 Web 的 Simple Sprite，排除自定义材质、后处理、额外遮罩。要能从一个顶点属性追到一个片元的返回值，并说清它离屏幕最终像素还差什么。

## 先选对程序，再读算式

[Sprite.changeMaterialForDefine](../../engine/3.8.7engine/cocos/2d/components/sprite.ts#L539) 根据纹理格式和灰度状态选择内置材质类型。对照 [普通材质](../../engine/3.8.7engine/editor/assets/default_materials/ui-sprite-material.mtl#L10) 和 [灰度材质](../../engine/3.8.7engine/editor/assets/default_materials/ui-sprite-gray-material.mtl#L10)：两者使用同一个 Effect，均启用 `USE_TEXTURE`，这里的关键差别是 `IS_GRAY`。有自定义材质时必须回头查实际材质，不能假定仍执行这套代码。

打开 [builtin-sprite.effect](../../engine/3.8.7engine/editor/assets/effects/for2d/builtin-sprite.effect#L2)，先读顶部 `CCEffect`。它指定 `sprite-vs:vert` 与 `sprite-fs:frag`，还声明深度、混合、剔除等状态。下方的两个 `CCProgram` 才是本次要追的计算。`#if` 表示着色器变体的条件，不能把所有分支当成每个片元都顺序执行。

## 顶点程序：给出位置，也交出颜色和 UV

[vert](../../engine/3.8.7engine/editor/assets/effects/for2d/builtin-sprite.effect#L31) 接收位置、纹理坐标和颜色。`USE_LOCAL` 打开才乘 `cc_matWorld`；前面学过的 [Simple 组装器](../../engine/3.8.7engine/cocos/2d/assembler/sprite/simple.ts#L68) 已能在 CPU 端写入世界顶点，因此不能无条件再乘一次世界矩阵。普通分支用 `cc_matViewProj` 得到裁剪空间位置。若启用像素对齐，则先到观察空间，取整再投影；从渲染纹理采样时还有 UV 翻转处理。

程序将颜色和 UV 传给后续阶段。三角形覆盖的片元不只拿到某个角的值，还会用插值结果。举个三个裁剪空间 w 相同的例子：三个顶点 UV 为 `(0,1)`、`(1,1)`、`(0,0)`，某处权重为 `0.5、0.25、0.25`，插出 `(0.25,0.75)`。普通 Sprite 四角同色，插值后仍是同色；若自己写渐变顶点，就能观察到角与角之间的过渡。透视下 w 不相同，不能照搬这个屏幕线性加权模型。

## 片元程序：顺序决定颜色

沿 [frag](../../engine/3.8.7engine/editor/assets/effects/for2d/builtin-sprite.effect#L76) 读下来，初值是白色，启用纹理时通过 [采样函数](../../engine/3.8.7engine/editor/assets/chunks/builtin/internal/embedded-alpha.chunk#L3) 取得颜色。假设本次采样为 `(0.8,0.4,0.2,0.8)`，插值后的顶点色是 `(1,0.5,0.25,0.5)`。

```text
灰度亮度 = 0.2126×0.8 + 0.7152×0.4 + 0.0722×0.2 = 0.4706
灰度采样 = (0.4706, 0.4706, 0.4706, 0.8)
再乘颜色 = (0.4706, 0.2353, 0.11765, 0.4)
```

答案就在最后一步：灰度分支改的是采样 RGB，后面的 `o *= color` 又把它染了色。处理本例先检查高亮动画和卡片复用时有没有恢复中性顶点色，不必重做图片。

最后还调用 [ALPHA_TEST](../../engine/3.8.7engine/editor/assets/chunks/builtin/internal/alpha-test.chunk#L9)。只有对应宏启用时才按小于阈值丢弃；Effect 中声明默认阈值 0.5 不等于默认就丢弃所有半透明像素。即使返回了片元颜色，也还没算它和背景的混合。

## 用相反的顺序检验推论

如果先把原采样乘橙色，RGB 会变成 `(0.8,0.2,0.05)`；随后才按相同权重求灰度，三个通道都会是 `0.31673`。它和上面的结果不只是亮度不同，连有没有色相都不同。反过来，若顶点色本来就是纯白，两种顺序输出相同，光看截图根本无法判断先后。为了让实验有判别力，刻意选择三个通道不等的顶点色，并用同一张纹理中同一采样点比较。

## 实验：只改顶点色，再只改测试开关

在本课目录运行[独立实验](src/main.ts)：

```powershell
deno run src/main.ts
```

```text
uv=0.25,0.75
normal+tint: 0.8,0.2,0.05,0.4
tint+gray: 0.31673,0.31673,0.31673,0.4
gray+tint: 0.4706,0.2353,0.11765,0.4
gray+neutral: 0.4706,0.4706,0.4706,0.4
threshold=0.5: discard
threshold=0.4: 0.4706,0.2353,0.11765,0.4
```

预期 `uv=0.25,0.75`，`gray+tint` 得到上面的橙色结果，`tint+gray` 是反序对照，`gray+neutral` 三通道相等。保持原乘色，开启测试且阈值为 0.5 时丢弃，降到 0.4 时保留。模型给定采样值，用 CPU 模拟插值与片元公式，不运行 Shader 编译、真实采样或颜色混合。

**Web 复验与面试追问。** 保持图片和灰度开关不动，只把 Sprite 的 RGB 调为白色，保留原 alpha，并暂停写颜色的动画。若片元三通道相等，截图却仍偏色，能断定程序错了吗？不能。半透明灰色叠在彩色背景上也会偏色。换成中性背景，分别检查片元输出与混合结果，再判断问题属于哪个阶段。

---

[课程首页](../README.md) · [全部课次](../课程大纲.md) · [上一课：44 材质实例](../s44_material_instance/README.md) · [下一课：46 纹理预算](../s46_texture_sampler/README.md)
