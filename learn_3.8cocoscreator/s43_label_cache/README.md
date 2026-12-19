# 第 43 课｜倒计时每帧赋值，Label 就会每帧重画文字吗？

> Creator 3.8.7 · Web ｜ Label、文本排版、字形缓存 ｜ 更新频率

公会悬赏榜里几十张卡都有倒计时。每一帧，脚本都算剩余时间、拼出 `00:02`，然后赋给 `label.string`。同事看到代码就说：「60 帧就是每秒上传 60 张文字纹理，全部换成 CHAR 就好。」另一个人说：「反正字符串大多没变，完全不用管。」两种说法都跳过了中间步骤。

给一次更新分四本账：业务格式化了几次，字符串真正变化了几次，排版做了几次，文字图像或字形又产生了多少次新数据。先固定系统字体、字号和内容框，不开自动布局，不主动强制刷新。

## 第一道拦截比缓存更早

[Label.string](../../engine/3.8.7engine/cocos/2d/components/label.ts#L222) 先把空值归成空串，其他输入转成字符串，再与旧值比较。相同就返回，不同才保存并标脏。连续 60 帧传入 `00:02`，若起初显示别的内容，只会由这条 setter 路径产生一次有效变化。但你在赋值前已经做掉的时间换算、补零和拼接不会被退还。

还要把「标脏次数」和「处理次数」分开。[UIRendererManager](../../engine/3.8.7engine/cocos/2d/framework/ui-renderer-manager.ts#L58) 对同一轮的组件去重；同时，字符串不变也不是永远免更新，尺寸、颜色、字体等输入仍可能触发工作。读 [Label.updateRenderData](../../engine/3.8.7engine/cocos/2d/components/label.ts#L961)，强制更新还有重选组装器和字体纹理的路径。不要为了立即取得宽度，就在每帧对整张榜单强制刷新。

## 同一个 Label，实际由谁组装？

先打开 [Label 组装器选择](../../engine/3.8.7engine/cocos/2d/assembler/label/index.ts#L33)。若字体是 `BitmapFont`，先选 `bmfont`；否则 `CHAR` 走 `letter`；剩余走 `ttf`。所以缓存选项 `BITMAP` 不等于换成了位图字体资源。

**整段文字路径。** [TTFUtils.updateRenderData](../../engine/3.8.7engine/cocos/2d/assembler/label/ttfUtils.ts#L114) 在几何脏时准备样式和布局，交给 `TextProcessing` 计算文本，再写回实际字号、节点尺寸和四个点。跟到 [文字绘制与上传](../../engine/3.8.7engine/cocos/2d/assembler/label/text-processing.ts#L527)，可以看到按行调用 `fillText`、有描边时调用 `strokeText`，并在画布尺寸有效等条件下上传。最后屏幕上可能只是[一个四边形](../../engine/3.8.7engine/cocos/2d/assembler/label/ttf.ts#L44)，不代表生成它的纹理没有成本。`BITMAP` 还会在满足条件时[尝试动态合图](../../engine/3.8.7engine/cocos/2d/assembler/label/ttfUtils.ts#L209)，不保证每个平台都成功。

**按字形复用。** [LetterFont](../../engine/3.8.7engine/cocos/2d/assembler/label/letter-font.ts#L36) 使用共享字形图集。[查字形](../../engine/3.8.7engine/cocos/2d/assembler/label/font-utils.ts#L407) 时把字符编码与样式标识组合，缺失才尝试生成并插入。看 [computeHash](../../engine/3.8.7engine/cocos/2d/assembler/label/font-utils.ts#L453)，字号、字体、颜色和部分描边信息都可能影响复用。两行相同的数字换了颜色，也可能需要不同字形。命中缓存仍要按本次字符串[排版并生成几何](../../engine/3.8.7engine/cocos/2d/assembler/label/bmfontUtils.ts#L96)，而且图集有容量限制。

## 为什么只少了一个数字，旁边的按钮也动了？

设剩余时间由 `100` 变成 `99`。沿整段文字路径进入 [溢出策略分支](../../engine/3.8.7engine/cocos/2d/assembler/label/text-processing.ts#L215)，`NONE` 会测量段落宽度，`SHRINK` 尝试缩小字号并计算换行，`RESIZE_HEIGHT` 则可能随换行改变高度。排版结果回写节点尺寸后，父布局可能再调整相邻控件。先在固定宽度的倒计时容器里测试，比较数值切换前后的实际字号、内容宽度和行数；若抖动跟着行数走，只改缓存方式很难解决占位问题。

## 实验：把秒和毫秒分开统计

在本课目录运行[独立实验](src/main.ts)：

```powershell
deno run src/main.ts
```

```text
seconds: formats=120 changes=2 glyphs=4
gated: formats=2 changes=2 glyphs=4
milliseconds: formats=120 changes=120 glyphs=11
recolor: formats=120 changes=2 glyphs=6
```

模拟两秒共 120 次采样。每帧格式化整秒，`formats=120 changes=2`；先比较显示秒数再格式化，得到 `2,2`，显示序列不变。切换到毫秒精度，字符串有效变化变成 120 次。最后只在第二秒换一种文字颜色，两个整秒字符串所需的简化字形键从 4 个变成 6 个。模型假定每帧最多写一次且缓存无限，只统计业务和键集合，不会排版、上传，也不能给出真实耗时。

**Web 复验与练习。** 固定行数，先比较两种整秒写法，再保持输出完全相同，只切换缓存方式。分别记录首次展示和稳定滚动时的脚本耗时、排版入口次数、纹理上传与占用。复用卡片时重置上次显示值，否则新任务恰好剩余同一秒数就可能漏刷新。

**面试追问：数字少就必选 CHAR 吗？** 先看变化频率与样式数量。稳定样式的高频数字值得测字形复用；几乎不变的标题则要比较整段纹理的生成次数、常驻占用和实际批次，不能仅凭字符数定方案。

---

[课程首页](../README.md) · [全部课次](../课程大纲.md) · [上一课：42 四边形组装](../s42_sprite_assembler/README.md) · [下一课：44 材质实例](../s44_material_instance/README.md)
