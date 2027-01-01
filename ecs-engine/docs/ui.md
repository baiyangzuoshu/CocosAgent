# M6 输入分发和 UI

[开发计划](../开发计划.md) · [无窗口测试](../tests/ui.test.js) · [浏览器交互](../tools/trace-ui.js) · [实测数据](benchmarks/m6-ui.json)

## 验证

Windows x64、Node.js 24.15.0、ECS 0.7.0。88 个离线测试通过，其中输入与控件 6 项。Chromium 159 WebGL 1 / SwiftShader，画布 640×400、CSS 与设计分辨率 320×200。通过 Playwright 操作浏览器鼠标和输入框。

| 操作 | 实测 |
| --- | --- |
| 轻触 120 行列表里的第一个按钮 | 1 次点击，实际像素从红色变为蓝色 |
| 同一按钮向上拖动 32 个设计像素后松手 | 列表偏移约 32，产生 1 次取消，累计点击仍为 1 |
| 点击遮罩外 | 累计点击仍为 1 |
| 输入中英文 | 原生输入元素的文本写入 ECS 标签，实测为 `输入 ECS` |
| 120 行中英混排 | 初次排版 120 次，缓存 20 个字形，复用 1,790 次。只改颜色未增加排版和光栅化，改一行文字后两者各增加 1 |
| 销毁列表和输入框 | 字形、纹理、监听器、原生文本输入元素均归零 |

无窗口用例额外验证双指独立、捕获与冒泡、禁用和销毁、视口缩放与逆变换、按钮和滚动列表引用、网格、父级尺寸变化和字素换行。浏览器示例与 [M0 历史配置](benchmarks/m6-diff.json)已复验。设备触屏、手机软键盘和复杂文字塑形未验证。

## 接口与边界

```js
engine.setDesignResolution(960, 640, 'showAll');
engine.input.bind();
const view = engine.node('List').setSize(280, 240);
const content = engine.node('Rows', view).setSize(280, 600)
  .setAnchor(0.5, 1).setPosition(0, 120).layout({ direction: 'column', gap: 8 });
view.control('scroll', { content: content.id });
const button = engine.node('Button', content).setSize(280, 48).control('button');
const unsubscribe = button.on('click', event => console.log(event.local));
```

[输入层](../src/input.js)将指针和键盘事件放入下一模拟步。使用显示过的视图和场景顺序，经过画布 CSS 位置、视口、相机、节点逆变换与遮罩命中。`node.on` 支持 capture、target、bubble 三阶段和 stopPropagation、preventDefault。`engine.input.bind()` 返回解绑函数。停用时取消追踪，销毁时从路由移除。触摸和鼠标共用 Pointer Events。帧外检查器可以通过 `intercept` 接收事件。[示例](../demo/main.js)只保留场景选择和飞机控制语义。

`Control` 支持 button、scroll、toggle、slider、progress、edit。`setInteractable` 控制是否响应，`setValue` 更新检查状态、进度、文本或填充比例。滚动列表要求一个直接子节点充当内容，支持垂直拖动与范围截断。位移超过默认 7 个局部单位时取消子控件手势。参照 [Button 监听器](../../engine/2.4.15engine/cocos2d/core/components/CCButton.js#L615)与 [ScrollView 拖动取消](../../engine/2.4.15engine/cocos2d/core/components/CCScrollView.js#L961)。控件的美术状态、自动惯性和复杂嵌套滚动策略需由工程补充。

[布局](../src/ui.js)支持行、列、网格、锚点、边距和缩放。设计分辨率策略可选 showAll、stretch、fixedWidth、fixedHeight。文本内容和排版参数决定纹理键，颜色使用顶点色。设置 `wrap: 1`、`lineHeight` 或多行字符串时，可使用[字素缓存](../src/text.js)。`engine.text.loadFont(family, source)` 加载 FontFace，并只让关联字体重新绘制。默认单行标签仍使用整行 Canvas 2D。缓存覆盖字形复用和释放，没有完整的双向排版、连字和字体回退保证。

从 `ecs-engine` 运行 `npm.cmd test`、`npm.cmd run trace:ui` 和 `npm.cmd run test:web`。浏览器环境见 [README](../README.md)，输出 `.m6/ui.json`。
