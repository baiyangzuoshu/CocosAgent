# 第 43 课｜Label 为什么通常比 Sprite 更复杂

Creator 3.8.7 · Web · Stage04<br>
[LevelUp L043 原课](https://notes.yoyoufun.cn/002-cocos/进阶课程/04_Renderer/L043-Label为什么通常比Sprite更复杂.html) · [2.4.15 同课](../../learn_2.4cocoscreator/s43_label_refresh/README.md)

> **关键点**　每帧计算时间，不必每帧改字。把写入次数、文字实际变化、字形复用和布局成本分开看。

**本课目标：** 把一次 Label 更新拆成文本输入、排版、字形、几何、布局与批次，比较静态、逐帧和按秒显示的成本来源。

[源码精读](#reading) · [实验结果](#lab) · [练习](#practice) · [源码定位](#sources)

## 活动页只有一个倒计时，为什么整个页面都跟着忙？

`remain` 每帧减去 dt，脚本又把 `remain.toFixed(2)` 写入 Label。玩家只需要知道还剩几秒，界面却持续显示小数。

即使只有一行字在变，字体测量、节点宽度和旁边的控件也可能在变。先把计算剩余时间和刷新显示分开。

![倒计时每帧都可以计算，但显示整秒时只有整数变化才需要写入。](../../docs/cocos-creator-levelup/43.svg)

## 两个屏幕矩形，输入有什么不同？

Simple Sprite 已有帧和纹理区域。Label 还要读取文本、字体、字号、行高、对齐、可用宽度和溢出规则。

先决定换行和每段文字的位置，再取得字形或绘制整段文字，组织顶点、UV、颜色与索引，最后才能与其他几何一起考虑材质、纹理和批次。

最终即使只剩一个矩形，准备这个矩形的工作也可能很重。

### 3.8.7：比较、排队与字形准备

`Label.string` 把空值规范成空串，比较后相同就返回，不要沿用旧版 `markForRender` 的判断。管理器还会对一轮处理中的同一组件去重。

若刚进入 setter 就返回，拼接与格式化的业务开销仍已发生。另一方面，尺寸和字体等变化也可能使几何失效，不能把文本不变理解成永不更新。

组装器选择：BitmapFont 优先走位图字体，普通字体在 `CHAR` 时走 letter，其他情况走 ttf。

整段路径由 `TTFUtils` 组织样式与测量，交给 `TextProcessing` 绘制与上传；逐字路径从 `LetterFont` 查到字符与样式键，即使字形命中也要按新内容排版。

<a name="reading"></a>

### 源码精读：12000 次写入为什么只剩 200 次更新申请？

**1. 同值直接返回**<br>
[label.ts:222–235](../../engine/3.8.7engine/cocos/2d/components/label.ts#L222-L235)

```ts
set string (value) {
    if (value === null || value === undefined) {
        value = '';
    } else {
        value = value.toString();
    }

    if (this._string === value) {
        return;
    }

    this._string = value;
    this._markForUpdateRenderData();
}
```

先统一成字符串再比较。上次是 `"9"`，本次传数字 9，转换后相等，不会调用 `_markForUpdateRenderData()`。所以逐帧写整数的申请次数跟实际变化次数一致。

**2. 不要把不同字体模式的成本加在一起**<br>
[index.ts:33–44](../../engine/3.8.7engine/cocos/2d/assembler/label/index.ts#L33-L44)

```ts
const labelAssembler: IAssemblerManager = {
    getAssembler (comp: Label): IAssembler {
        let assembler: IAssembler = ttf;

        if (comp.font instanceof BitmapFont) {
            assembler = bmfont;
        } else if (comp.cacheMode === CacheMode.CHAR) {
            assembler = letter;
        }

        return assembler;
    },
```

优先判断 BitmapFont，其次才看 CHAR，默认使用 TTF。测量倒计时前必须先确认自己在哪条路径，不能把整串绘制与字符缓存当成每次都会串行执行的两步。

**3. TTF 的输入不只是一张已有图片**<br>
[ttfUtils.ts:133–148](../../engine/3.8.7engine/cocos/2d/assembler/label/ttfUtils.ts#L133-L148)

```ts
processing.processingString(false, style, layout, outputLayoutData, comp.string);
processing.generateRenderInfo(
    false,
    style,
    layout,
    outputLayoutData,
    outputRenderData,
    comp.string,
    this.generateVertexData,
);

renderData.textureDirty = true;
this._calDynamicAtlas(comp, outputLayoutData);

comp.actualFontSize = style.actualFontSize;
trans.setContentSize(outputLayoutData.nodeContentSize);
```

`comp.string` 同时参与文字处理和生成渲染信息，随后还有纹理标记和尺寸写回。即使字符数相同，实际字宽改变也可能传到布局；固定占位可单独隔离这一影响。

**4. CHAR 的缓存查找以什么为键**<br>
[font-utils.ts:407–418](../../engine/3.8.7engine/cocos/2d/assembler/label/font-utils.ts#L407-L418)

```ts
public getLetterDefinitionForChar (char: string, labelInfo: ILabelInfo): FontLetterDefinition | null {
    const hash = getSymbolCodeAt(char, 0) + labelInfo.hash;
    let letter: FontLetterDefinition | null = this.fontDefDictionary.letterDefinitions[hash];
    if (!letter) {
        const temp = new LetterTexture(char, labelInfo);
        temp.updateRenderData();
        letter = this.insertLetterTexture(temp);
        temp.destroy();
    }

    return letter;
}
```

字符编码加样式哈希用于查表，只有缺少定义才生成并插入字形。模型小数模式有 12000 次变化却只有 12 个新字形键，两个数字统计的不是同一种工作。

## 每帧算时间，不等于每帧都要写文本

`CacheMode.BITMAP` 不等于换了一份 BitmapFont 资源。整段稳定标题、重复数字和不断出现新字符的聊天窗口，缓存命中率与内存代价不同。

字体、字号、颜色、描边都可能改变复用条件。不要在还没数过有效文本变化时就全局切换缓存策略。

若需求只显示整数秒，以下方法放在组件里，`shown` 初始为 `-1`，绑定新活动时也重置。若产品需要精确到百分之一秒，改成整秒显示就改变了需求，这不能算等价优化。

```ts
refresh(remaining: number) {
    const seconds = Math.ceil(Math.max(0, remaining));
    if (seconds === this.shown) return;
    this.shown = seconds;
    this.label.string = String(seconds);
}
```

### `1111` 变 `8888`，长度没变，是否需要测量？

比例字体下字符前进宽度可能不同，字数并不能保证占位相同。查 TextProcessing 的溢出策略和 Layout 对孩子尺寸的监听。

自动宽度可能引起邻居重排；固定宽度仍可能出现换行、缩小字号或高度变化。用固定外层容器隔离 Layout 时，也要验证完整文案有没有被裁掉。

## LabelCostProbe：把三种频率分别记下来

在 `Canvas` 下建 `StaticLabels`、`DynamicLabels` 和 `Control`。

前两组各放 100 个同字体、字号、材质的 Label，每轮只开一组。

静态组预热后不再写值；动态组先逐帧显示累计秒数的两位小数，再只在整数秒变化时显示整数，给每项追加序号。

Web 中先固定字体，再单独固定宽高观察父布局，比较首次和稳定阶段的 CPU、纹理、DrawCall 与帧时间。

<a name="lab"></a>

在本课目录运行[独立实验](src/main.ts)：

```powershell
deno run src/main.ts
```

**模型结果**　两秒内区分写入、更新申请和文字变化

| 模式 | 写入 | 申请 | 实际变化 |
| --- | --- | --- | --- |
| 静态 | 0 | 0 | 0 |
| 逐帧小数 | 12,000 | 12,000 | 12,000 |
| 逐帧整数 | 12,000 | 200 | 200 |
| 按秒整数 | 200 | 200 | 200 |

<details>
<summary>展开完整运行日志</summary>

```text
静态: 写0 申请0 变化0 新字形键0
逐帧小数: 写12000 申请12000 变化12000 新字形键12
逐帧写整数: 写12000 申请200 变化200 新字形键11
按秒写整数: 写200 申请200 变化200 新字形键11
内容宽20→32 固定占位32→32
```

</details>

**日志读法：** 实验用 60 Hz、两秒的 120 个样本。动态组起始为空，每次写后假定当帧消费。

第二列统计申请更新的简化次数，不是实际纹理上传；字形列仅计单一样式下出现过的不同字符。

额外把同一份整数文本每帧都写入，与按秒写对比：两条路径逐帧显示完全相同，本版 setter 早退使申请数相同，但前者仍然做了 12000 次赋值。

最后给 1 和 8 假设 5、8 单位宽度，验证固定外框能隔离尺寸差异。模型没有真实字形绘制、换行和 GPU 上传。

## 聊天频道越聊越慢

上千条消息同时驻留时，不能只数 Label。先把历史数据与可见节点分开，虚拟化滚动窗口，再逐次比较普通文字、不同汉字、富文本与表情。

分别记录活跃节点、首次字形出现的尖峰、字体纹理页和滚动布局。限制必要的样式组合，避免把整个字库无条件预热。若批次增加，找相邻图文的实际纹理、材质及顺序。

<a name="practice"></a>

## 练习

1. **概念：** 字形缓存全命中，文字更新就免费吗？
2. **应用：** 倒计时只显示整数，应该降低模拟频率还是显示频率？
3. **排错：** DrawCall 没动但整页重排怎么办？

<details>
<summary>展开参考答案</summary>

1. 字符串处理、排列、几何与布局仍可能执行。
2. 保留时间基准和计算，跨显示边界时才改文本。
3. 先冻结文本，再固定占位，检查尺寸、换行、Layout 和 Widget；首次出现某个字才抖动则重点查字形生成与上传。

</details>

<a name="sources"></a>

## 源码定位

<details>
<summary>按讲解顺序查阅 · 10 处源码</summary>

**两个屏幕矩形，输入有什么不同？**

- Label.string　[label.ts:222](../../engine/3.8.7engine/cocos/2d/components/label.ts#L222)
- 管理器　[ui-renderer-manager.ts:58](../../engine/3.8.7engine/cocos/2d/framework/ui-renderer-manager.ts#L58)
- 组装器选择　[index.ts:33](../../engine/3.8.7engine/cocos/2d/assembler/label/index.ts#L33)
- TTFUtils　[ttfUtils.ts:114](../../engine/3.8.7engine/cocos/2d/assembler/label/ttfUtils.ts#L114)
- TextProcessing　[text-processing.ts:527](../../engine/3.8.7engine/cocos/2d/assembler/label/text-processing.ts#L527)
- LetterFont　[letter-font.ts:36](../../engine/3.8.7engine/cocos/2d/assembler/label/letter-font.ts#L36)
- 字符与样式键　[font-utils.ts:407](../../engine/3.8.7engine/cocos/2d/assembler/label/font-utils.ts#L407)
- 按新内容排版　[bmfontUtils.ts:96](../../engine/3.8.7engine/cocos/2d/assembler/label/bmfontUtils.ts#L96)

**每帧算时间，不等于每帧都要写文本**

- TextProcessing 的溢出策略　[text-processing.ts:215](../../engine/3.8.7engine/cocos/2d/assembler/label/text-processing.ts#L215)
- Layout 对孩子尺寸的监听　[layout.ts:763](../../engine/3.8.7engine/cocos/ui/layout.ts#L763)

</details>

## 本课小结

文本更新的代价由变化频率、字集、排版约束和缓存策略共同决定。下一课追踪 Sprite 或 Label 使用的材质参数究竟属于谁。

---

[上一课：42 几何组装](../s42_sprite_assembler/README.md)　·　[下一课：44 材质与程序](../s44_material_instance/README.md)

[课程首页](../README.md)　·　[全部课次](../课程大纲.md)
