# 第 43 课｜Label 为什么通常比 Sprite 更复杂

Creator 2.4.15 · Web · Stage04<br>
[LevelUp L043 原课](https://notes.yoyoufun.cn/002-cocos/进阶课程/04_Renderer/L043-Label为什么通常比Sprite更复杂.html) · [3.8.7 同课](../../learn_3.8cocoscreator/s43_label_cache/README.md)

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

### 2.4.15：setter 进了多少次，组装器就画多少次吗？

看 `CCLabel.string`。新旧文字不同才调用 `setVertsDirty()`，条件外还会检查是否为空。

非空时 `markForRender` 会置渲染与更新位；相同的非空值也可能进入更新步骤。

但 `TTF.updateRenderData` 发现 `_vertsDirty` 为假可以早退。所以“出现在组装器入口”和“重绘了文字”不是同一个计数。

WebGL 组装器选择中，BitmapFont 对应位图字体；普通字体的 `CHAR` 走逐字路径，其他情况可走整段 TTF。

整段路径需要时会绘字与更新纹理，BITMAP 模式还可能尝试合图。逐字路径查字形定义与样式键。命中后仍要排版和更新几何，共享图集也不是无限容量。

<a name="reading"></a>

### 源码精读：整数只变了 200 次，为什么模型仍记了 12000 次申请？

**1. 看同值判断包住了哪一行**<br>
[CCLabel.js:212–221](../../engine/2.4.15engine/cocos2d/core/components/CCLabel.js#L212-L221)

```js
set (value) {
    let oldValue = this._string;
    this._string = '' + value;

    if (this.string !== oldValue) {
        this.setVertsDirty();
    }

    this._checkStringEmpty();
},
```

`setVertsDirty` 只在字符串变化时执行，但 `_checkStringEmpty` 在条件外。把相同的整数连续写两次，第二次也会走到末尾。

**2. 数字 0 算不算空？**<br>
[CCLabel.js:723–725](../../engine/2.4.15engine/cocos2d/core/components/CCLabel.js#L723-L725)

```js
_checkStringEmpty () {
    this.markForRender(!!this.string);
},
```

setter 已把数字变成字符串。字符串 `"0"` 仍为真，传给 `markForRender` 的是启用；只有真正的空字符串才走关闭方向。

**3. 申请数为什么不是绘字次数**<br>
[CCRenderComponent.js:138–147](../../engine/2.4.15engine/cocos2d/core/components/CCRenderComponent.js#L138-L147)

```js
markForRender (enable) {
    let flag = RenderFlow.FLAG_RENDER | RenderFlow.FLAG_UPDATE_RENDER_DATA;
    if (enable) {
        this.node._renderFlag |= flag;
        this.markForValidate();
    }
    else {
        this.node._renderFlag &= ~flag;
    }
},
```

非空时用按位或设置渲染和更新标志。对同一个位重复置位，不会自动排出同样多条绘制命令。模型的 12000 统计的是申请入口。

**4. 到 TTF 组装器还有一道判断**<br>
[ttf.js:100–109](../../engine/2.4.15engine/cocos2d/core/renderer/utils/label/ttf.js#L100-L109)

```js
updateRenderData (comp) {
    super.updateRenderData(comp);

    if (!comp._vertsDirty) return;

    this._updateProperties(comp);
    this._calculateLabelFont();
    this._updateLabelDimensions();
    this._updateTexture(comp);
    this._calDynamicAtlas(comp);
```

`_vertsDirty` 不成立就不会进入这里的字体计算、尺寸更新与纹理更新。按秒写值能省掉前面的重复入口，不能把节省的写入次数直接说成减少的纹理上传次数。

**5. 另看字符缓存未命中时多做了什么**<br>
[letter-font.js:236–247](../../engine/2.4.15engine/cocos2d/core/renderer/utils/label/letter-font.js#L236-L247)

```js
getLetterDefinitionForChar: function(char, labelInfo) {
    let hash = char.charCodeAt(0) + labelInfo.hash;
    let letter = this._fontDefDictionary._letterDefinitions[hash];
    if (!letter) {
        let temp = new LetterTexture(char, labelInfo);
        temp.updateRenderData();
        letter = this.insertLetterTexture(temp);
        temp.destroy();
    }

    return letter;
}
```

字符编码与样式哈希共同查表。未命中才生成并插入字形纹理。不断变化的小数可能反复用同一组数字；新字形少不代表字符串排版也只发生几次。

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

比例字体下字符前进宽度可能不同，字数并不能保证占位相同。查 Overflow.NONE 的段落测量和尺寸写回。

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
| 逐帧整数 | 12,000 | 12,000 | 200 |
| 按秒整数 | 200 | 200 | 200 |

<details>
<summary>展开完整运行日志</summary>

```text
静态: 写0 申请0 变化0 新字形键0
逐帧小数: 写12000 申请12000 变化12000 新字形键12
逐帧写整数: 写12000 申请12000 变化200 新字形键11
按秒写整数: 写200 申请200 变化200 新字形键11
内容宽20→32 固定占位32→32
```

</details>

**日志读法：** 实验用 60 Hz、两秒的 120 个样本。动态组起始为空，每次写后假定当帧消费。

第二列统计申请更新的简化次数，不是实际纹理上传；字形列仅计单一样式下出现过的不同字符。

额外把同一份整数文本每帧都写入，与按秒写对比：两条路径逐帧显示完全相同，本版同值仍可请求检查，但真正变化只有 200 次。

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
<summary>按讲解顺序查阅 · 11 处源码</summary>

**两个屏幕矩形，输入有什么不同？**

- CCLabel.string　[CCLabel.js:208](../../engine/2.4.15engine/cocos2d/core/components/CCLabel.js#L208)
- 检查是否为空　[CCLabel.js:723](../../engine/2.4.15engine/cocos2d/core/components/CCLabel.js#L723)
- markForRender　[CCRenderComponent.js:138](../../engine/2.4.15engine/cocos2d/core/components/CCRenderComponent.js#L138)
- TTF.updateRenderData　[ttf.js:100](../../engine/2.4.15engine/cocos2d/core/renderer/utils/label/ttf.js#L100)
- WebGL 组装器选择　[index.js:78](../../engine/2.4.15engine/cocos2d/core/renderer/webgl/assemblers/label/index.js#L78)
- 绘字与更新纹理　[ttf.js:323](../../engine/2.4.15engine/cocos2d/core/renderer/utils/label/ttf.js#L323)
- 字形定义　[letter-font.js:236](../../engine/2.4.15engine/cocos2d/core/renderer/utils/label/letter-font.js#L236)
- 样式键　[letter-font.js:250](../../engine/2.4.15engine/cocos2d/core/renderer/utils/label/letter-font.js#L250)
- 排版和更新几何　[bmfont.js:80](../../engine/2.4.15engine/cocos2d/core/renderer/utils/label/bmfont.js#L80)

**每帧算时间，不等于每帧都要写文本**

- Overflow.NONE 的段落测量　[ttf.js:509](../../engine/2.4.15engine/cocos2d/core/renderer/utils/label/ttf.js#L509)
- 尺寸写回　[ttf.js:112](../../engine/2.4.15engine/cocos2d/core/renderer/utils/label/ttf.js#L112)

</details>

## 本课小结

文本更新的代价由变化频率、字集、排版约束和缓存策略共同决定。下一课追踪 Sprite 或 Label 使用的材质参数究竟属于谁。

---

[上一课：42 几何组装](../s42_quad_buffer/README.md)　·　[下一课：44 材质与程序](../s44_material_variant/README.md)

[课程首页](../README.md)　·　[全部课次](../课程大纲.md)
