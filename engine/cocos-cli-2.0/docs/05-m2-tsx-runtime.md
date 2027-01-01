# M2 · TSX Runtime

[总体架构](01-architecture.md) · [M1 依赖与授权范围](04-m1-typescript-cli.md) · [示例 App.tsx](../templates/star-tide/src/App.tsx) · [运行时源码](../packages/runtime/index.ts)

**本地验收结论**　0.2.0 版本的新工程默认使用 TSX。函数组件可以实例化、定位、挂载和销毁，场景直接运行在 2.4.15 Web 引擎上。保留原来的五个命令，无需安装 React 或打开 Creator。

## 1. 运行和修改

在已有 M0 引擎和 M1 工具依赖的工作区，从 `engine/cocos-cli-2.0/` 执行。创建命令要求目标目录尚不存在。

```powershell
.\cocos.cmd create .local/my-tsx
.\cocos.cmd doctor --project .local/my-tsx
.\cocos.cmd dev --project .local/my-tsx --port 0
```

本机已有示例 `.local/star-tide-tsx`，可直接指定给 `--project`。打开终端输出的回环地址。编辑游戏的 `src/App.tsx`，把标题的 `text={game.title}` 改成 `text="我的灯塔"`，保存后页面自动重载。调试时可在浏览器控制台查看两个按钮实例。

```js
window.__COCOS_TSX__.tree().filter(item => item.type === 'Action')
```

按 Ctrl+C 停止预览，再构建和测试。双击生成的 `dist/web/standalone.html` 即可离线游玩。

```powershell
.\cocos.cmd build web --project .local/my-tsx
.\cocos.cmd test --project .local/my-tsx --json
```

## 2. 写一个可复用组件

下面的组件可放入示例的独立 `.tsx` 文件中。每次挂载都会创建自己的局部计数和 ref。把它引入 [App.tsx](../templates/star-tide/src/App.tsx) 的 Canvas 子树前，先为两个实例选择不同位置。

```tsx
import { Button, Label, createRef } from '@cocos/runtime'
import { images } from '../assets.config'

export function Counter({ x }: { x: number }) {
    const label = createRef()
    let count = 0
    function add() {
        const target = label.current?.getComponent(cc.Label)
        if (target) target.string = String(++count)
    }
    return (
        <Button id="Counter" x={x} size={[182, 66]} src={images.sea} onClick={add}>
            <Label id="Count" ref={label} text={count} />
        </Button>
    )
}
```

在同一父节点下加入 `<Counter key="left" x={-120} />` 和 `<Counter key="right" x={120} />`。两者的原生路径允许相同。使用 key 选择实例，再用 uid 取得本次挂载的原生节点。路径本身不保证唯一。

| 接口 | 行为 |
| --- | --- |
| `Scene`、`Canvas` | 创建场景和画布根，使用工程设计尺寸。WebGL 相机启用 opaque 和 transparent |
| `Node`、`Sprite`、`Label`、`Button` | 创建原生节点和对应组件。可使用坐标、尺寸、颜色、透明度等类型化属性。按钮事件由引擎派发 |
| 函数组件 | 每次挂载调用一次，返回一个原生根或最终返回原生根的函数组件。不会产生多余的包裹节点 |
| 子节点 | 支持嵌套、条件、数组和 Fragment。空值和布尔值不创建节点。同一列表的显式 key 不得重复，文字使用 Label |
| `createRef()` | 原生节点构造期间写入 `current`。初始子树的 ref 在挂载回调中可读，销毁后清空。一个 ref 同时只绑定一个节点 |
| `onMount(fn)` | 组件首次激活时传入根节点。可返回清理函数。失活后重新启用不会再次挂载 |
| `onUpdate(fn)` | 在引擎更新阶段接收 dt。失活期间跳过，恢复后继续，销毁后解绑 |
| `onDestroy(fn)` | 注销时执行清理。重复调用挂载句柄的 destroy 只清理一次 |
| `runtime.run(view, ready)` | 启动一个 Scene，等待新场景实际绘制后调用 ready。切换期间可读取 `runtime.launching` |
| `runtime.mount(view, parent)` | 动态挂载单根子树，返回含 node、disposed 和 destroy 的句柄。示例用它创建并回收飞星 |
| `runtime.instances.find(query)` | 可按 type、id、path、key 过滤，在 `runtime.instances.resolve(uid)` 取得原生节点。销毁的实例返回 null |

## 3. 从 TSX 到引擎

1. [新建工程](../tools/project.cjs) 把 [运行时模块](../packages/runtime/) 复制为游戏自己的 `src/runtime/`。[tsconfig.json](../templates/star-tide/tsconfig.json) 将 `@cocos/runtime` 及子路径映射到本地代码。已有工程不会因 CLI 更新被覆写。
2. [编译器](../tools/compiler.cjs) 接受唯一的 `src/main.ts` 或 `src/main.tsx`，用 TypeScript 自动 JSX 转换生成对 [jsx / jsxs](../packages/runtime/jsx-runtime.ts) 的调用，开发模式使用 [jsxDEV](../packages/runtime/jsx-dev-runtime.ts)。选项名 `react-jsx` 和 `react-jsxdev` 来自 TypeScript，实际导入的是本地模块。
3. [挂载器](../packages/runtime/index.ts) 按描述实例化函数组件，在未激活的节点树中准备属性、图片、材质、ref 和事件，再连接到活动层级。[组件类型](../packages/runtime/elements.ts) 与 [2.4.15 适配代码](../packages/runtime/cocos.ts) 分开。图片通过 [本地资源表](../templates/star-tide/assets.config.ts) 预加载，每个使用图片的实例额外持有一份 SpriteFrame，退出时归还。
4. [实例表](../packages/runtime/instances.ts) 为每次挂载分配新 uid，记录组件类型、逻辑 ID、原生路径与 key。预览时还记录 TSX 源文件、行、列和激活状态。函数组件记录调用处，原生组件记录标签位置。含 Source Map 的开发预览才提供全局查询，Web 构建和离线 HTML 不注入该入口。
5. [生命周期](../packages/runtime/hooks.ts) 按组件根收集回调。销毁时对子树执行清理，移除事件、更新回调、ref、索引和资源持有记录。构造期间遇到未就绪图片、同级重复 key 或重复使用 ref，会回滚已经构造的部分。

### 2.4.15 的两个实际问题

- [deprecated.js](../../2.4.15engine/cocos2d/deprecated.js#L480) 在非编辑器环境禁用了 Scene 的 addComponent 和 activeInHierarchy 等接口。首次实测直接向 Scene 添加生命周期组件会失败。当前普通节点使用原生组件，场景通过 [Director 切换顺序](../../2.4.15engine/cocos2d/core/CCDirector.js#L450) 激活和注销。
- [node-activator.js](../../2.4.15engine/cocos2d/core/node-activator.js#L343) 只向已经加载过的组件派发 onDestroy。一个从未激活的节点被原生代码销毁时，曾留下 ref。运行时只跟踪尚未首次激活的节点，在 [延迟销毁之后](../../2.4.15engine/cocos2d/core/CCDirector.js#L134) 检查失效项。集合清空后停止监听。

## 4. 复验与边界

在 CLI 根目录执行 `npm test --offline`。两套测试在独立临时工程运行，复用本机已有依赖和引擎。日志会给出报告目录。

| 证据 | 实测 |
| --- | --- |
| [M1 命令回归](../tests/m1.cjs) | 12 组通过，覆盖新建、诊断、预览重载、失败保留产物、独立目录构建、命令行测试 |
| [M2 专项验收](../tests/m2.cjs) | 14 组通过，覆盖类型诊断、两种入口、开发与构建差异、实例定位、构造失败回滚、销毁和 TSX 保存重载 |
| [生命周期测试组件](../tests/fixtures/runtime-probe.tsx) | 两个同路径实例分别点击，计数为 2 和 1。失活停止更新，恢复不重复挂载。显式销毁与原生销毁均只执行一次清理，旧 uid 失效，贴图帧引用回到初始值 |
| 反复切换 | Canvas 和 WebGL 各在飞星动画中途进入日志并返回三次。记录到 7 次场景挂载、6 次销毁，场上只保留最后一次进入的实例 |
| [游戏自带测试](../templates/star-tide/tests/play.mjs) | HTTP Canvas、HTTP WebGL、断网单文件都通过。操作页 100 → 110，未点击页 100，返回后再次点击到 120 |
| 画面对照 | 在本机同一视口下，M2 与 M0、M1 的日志场景截图逐像素一致。M2 对比 M1 的主场景初始和领取后画面，差异均限于摇动的帆船区域 |

本轮使用 Windows、Node.js 24.15.0、TypeScript 6.0.3、Rollup 4.60.2、Playwright 1.65.2 与无头 Chromium 159.0.8154.6，视口 960 × 640，WebGL 使用 SwiftShader。产物包含 13 个 TS / TSX 模块和 8 张 PNG。本地单文件为 5,544,499 字节。

**M2 当时的范围**　函数组件按挂载执行。key 标识同组实例，尚无列表差量更新。余额通过原生 Label 引用显式写入，Signal、computed 和自动绑定留给 M3。当前模板的绑定和列表实现见 [M3](06-m3-m6-runtime-gameplay.md)。预览保存后整页重载。未验证手机 GPU、小游戏、Native 或正式发布。沿用 M1 本地测试范围，未新增引擎授权或对外分发。
