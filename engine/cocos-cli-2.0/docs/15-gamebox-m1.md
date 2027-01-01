# GameBox M1 · Bundle Builder

[总体架构设计](13-gamebox-architecture.md) · [M0 源码研究](14-gamebox-m0.md) · [构建器](../tools/bundle.cjs) · [模板回归](../tests/gamebox-bundle.mjs) · [磁盘产物验收摘要](../research/gamebox-m0/m1-baseline.json)

**一个游戏工程保留一个入口，构建时选择运行方式。** M1 实现 GB-03，在桌面 Web 上验证 GB-02 的按需加载。独立游戏自行启动 Cocos 2.4.15，分包把场景交给已经启动的宿主。两个目标可在同一工程并存，开发、编译和测试均无需打开 Creator。

## 1. 从工程到两种产物

在 `engine/cocos-cli-2.0` 目录执行。使用现有工程时，直接将 `$game` 设为 `examples/honey-guard` 或 `examples/car`，跳过创建。首次使用需准备 [CLI 工具与本地引擎](04-m1-typescript-cli.md)。

```powershell
$game = '.local/my-gamebox-game'
.\cocos.cmd create $game --template portrait
.\cocos.cmd doctor --project $game
.\cocos.cmd build web --project $game
.\cocos.cmd build bundle --project $game --json
```

| 项目 | `build web` | `build bundle` |
| --- | --- | --- |
| 开发者入口 | `src/main.ts` 或 `src/main.tsx` 二选一 | 同一份入口和业务源码 |
| 配置 | `cocos.json`，无需 `game.json` | `cocos.json` 校验引擎，`game.json` 声明身份和布局 |
| 输出 | `dist/web/`，含网页、引擎、`game.js`、资源及 `standalone.html` | `dist/bundle/`，含注册入口、原生配置、资产和文件清单 |
| 启动 | 打开单文件或用本机 HTTP 服务访问 `index.html` | 宿主注册接收器，按版本加载目录，逐次创建会话 |
| 可选模块 | 保留 `--module` 预览与独立构建 | 以完整游戏为单位，传入 `--module` 返回 `USAGE` |
| stdio MCP | `cocos_build_web` | `cocos_build_bundle`，使用 MCP 启动时绑定的工程 |

`.\cocos.cmd` 可替换为 `node tools/cli.cjs`。两个目标共享[命令注册](../tools/commands.cjs)、工程写锁、工作流检查和[分目录交付](../tools/build.cjs)。编译成功后在 `dist/` 内暂存，再切换对应目标目录。已有文件不属于本目标清单或内容被手改时，报 `OUTPUT_CONFLICT` 并保留现场。一个目标失败不会清理另一个目标。分包的 `--json` 回执包含 `output`、`game`、`modules`、`textures`、`files` 和清单自身的 `sha256`。`files` 计数包含清单。

## 2. 工程接入

### 2.1 最小 game.json

```json
{
  "schema": 1,
  "id": "my-game",
  "name": "我的游戏",
  "version": "1.0.0",
  "orientation": "portrait",
  "resolution": [750, 1334]
}
```

- `id` 最长 64 个字符，小写字母开头，允许小写字母、数字以及各段之间的单个短横线。引擎包名、`gamebox` 和 Windows 设备名等保留名见[描述校验](../tools/bundle.cjs)。新建工程根据目录名生成初值，接入前检查其唯一性。换目录时保留原 ID，避免改变资源身份和玩家存档分区。
- `name` 非空且最长 100 个字符。`version` 与可选 `minRuntimeVersion` 使用语义化版本。`resolution` 是两个 1 到 16384 的整数，顺序为宽、高。`portrait` 高不小于宽，`landscape` 宽不小于高。`cocos.json` 的 `viewport` 单独表示测试窗口。
- 可选 `category`、`tags`、`icon`、`cover`、`banner` 描述大厅展示。推荐将封面放在工程的 `art/` 下，例如 `art/cover.webp`。仅收录声明的本地 PNG、JPG 或 WebP 素材。路径按工程根解析，使用正斜线。缺图或越界直接失败。声明了展示图时，清单中的 `artwork` 给出实际相对路径。若复用游戏纹理，路径直接指向 `native/`。
- `dataProvider` 可选 `local`、`mock`、`remote`。`checkpoint`、`autoLogin`、`cache`、`preload`、`enabled`、`includeStyles` 必须为布尔值。未知字段会被拒绝。有关存档、自动登录、版本策略的开关是元数据，对应业务能力仍由游戏和宿主提供。
- `includeStyles: true` 从 `index.html` 提取无属性的内联 `<style>`，拒绝 `@import`、`url(...)`。宿主在创建实例时插入样式，离场时移除。建议把选择器限定在本游戏的面板内，避免修改公共菜单。脚本和 HTML 元素由游戏显式管理。

横竖屏配置可对照[蜜林守卫](../examples/honey-guard/game.json)和[谁是菜王](../examples/car/game.json)。不要在描述文件中填写账号、令牌或支付凭证。

### 2.2 已有工程适配

1. 使用 `cocos.json` 中 `"runtime": "builtin-web"` 的工程直接使用 CLI 的内置 Web 运行时。已有 `src/runtime/` 副本的工程，对照本版同模板新建工程，合并运行时和入口改动，保留项目定制。编译器会拒绝同时配置内置 Web 运行时和工程内运行时源码。
2. 横竖屏模板在入口调用 `@cocos/runtime/web` 的 `startViewGame` 或 `startWebGame`。入口同步提交一次挂载，异步准备放入 `mount`。独立模式由 [start.ts](../packages/runtime/web/start.ts) 启动引擎，分包模式调用宿主的 `ctx.start(options)`。自建场景参考[星潮灯塔入口](../templates/star-tide/src/main.ts)，从 `@cocos/runtime` 取 `isBundle` 和 `gameContext`，通过 `ctx.start({ launch })` 提交场景。
3. 从 `@cocos/runtime/web` 引入 `gameStorage`、`gameTimeout`、`clearGameTimeout` 和 `gameContext`。存档使用 `gameStorage()`，计时器交给会话，DOM 监听使用 `gameContext?.signal`，临时元素和其他独占资源使用 `gameContext?.defer` 清理。独立版继续使用浏览器服务。参考[面板生命周期](../examples/honey-guard/src/lodge.ts)和[延迟调用](../examples/car/src/FrameWork/Utils/DelayCall.ts)。
4. 目录资源走 [createResources](../packages/runtime/web/resources.ts)，合图索引走 [AssetPool](../packages/runtime/assets.ts)。额外的 DOM 图片从 `gameContext?.url(path)` 获取分包 URL，独立版保留原来的内嵌数据与相对路径。禁止子游戏再次调用 `cc.assetManager.init` 或 `cc.game.run`。编译器检查常见的直接调用，不能替代对全局副作用的审查。

### 2.3 编译器如何区分目标

[编译器](../tools/compiler.cjs) 对两个目标执行相同的 TypeScript 类型检查、TSX 转换、模块范围检查和发布裁剪。Rollup 加载已检查的 `src/runtime/game-context.ts` 时，Web 保留默认值，Bundle 将 `isBundle` 绑定到 `true`，将 `gameContext` 绑定到工厂参数。未使用的引擎启动分支被裁剪。构建过程无需复制游戏源码或按文本替换业务逻辑。

缺少支持分包的启动路径会触发 `BUNDLE_ENTRY` 或挂载错误，直接二次启动会触发 `BUNDLE_BOOT`。发布检查拒绝调试桥、开发热更新入口、内联源码映射和 M0 临时绑定。既有 Creator 迁移工程仍需逐项核查入口、单例、类注册、异步回调和资源归属。

## 3. 引擎可读的分包

```text
dist/bundle/
  manifest.json      交付校验、游戏元数据、编译模块和引擎要求
  index.js           只注册工厂，创建实例时才执行业务
  config.json        Cocos 识别的包名、类型、UUID 和路径表
  import/xx/         game 描述和 Texture2D 的编译数据
  native/xx/         对应的 PNG 或 JPG 原图
  assets/  public/   其余媒体、目录、数据和字体，按需存在
  art/               描述文件引用的大厅素材，按需存在
```

- `manifest.json` 的 `version` 表示 CLI 版本，`game.version` 表示游戏版本，`api: 1` 表示入口约定。`engine` 同时记录版本和引擎文件 SHA-256。`files` 逐文件记录字节数和 SHA-256，排除清单自身。部署时应从可信来源核对清单摘要，再核对实际文件及引擎摘要。
- `config.json` 使用 `name = game.id`、`debug = false` 和数字路径索引。本版分包独立，`deps` 为空。名称 `game` 对应 `cc.JsonAsset`，`image/<n>` 对应 `cc.Texture2D`。遵循 2.4.15 的[编译反序列化格式](../../2.4.15engine/cocos2d/core/platform/deserialize-compiled.ts)，每条导入数据有 11 个槽位。此格式只在本机锁定的引擎上验证。
- 资源 UUID 按游戏 ID 和原始路径派生，保持版本间同路径身份稳定。构建器检查包内重复，验收宿主检查跨包冲突。`game.json` 的内容随 `game` 资产读取，`asset.json.textures[原路径]` 返回 `{ name, native }`。`name` 用于 `bundle.load`，`native` 用于 DOM 图片。原图只保存一份。合图工程另含 `asset.json.index`。
- 媒体路径由会话解析，不能拼接大厅根目录。原生资产管理覆盖描述与已登记纹理。音频、字体和其他数据沿用 CLI 目录加载流程，分包不包含第二份引擎、启动页、离线单文件或实验宿主。

## 4. 宿主加载约定 v1

[验收宿主](../research/gamebox-m0/host.js) 实现了 [GameContext 最小接口](../packages/runtime/game-context.ts)。加载前设置 `globalThis.CocosGameBox.register`。下面是编译器生成的**注册形态**，实际业务代码由 Rollup 填入，不需要开发者手写。

```js
globalThis.CocosGameBox.register({
    api: 1, id: 'my-game', version: '1.0.0',
    create(ctx) {
        // 每次进入执行编译后的游戏入口，同步调用 ctx.start(...)
        if (!ctx.mounted) throw new Error('游戏入口没有同步提交挂载请求')
        return ctx.mounted
    }
})
```

1. 宿主先启动唯一引擎，核对可信分包。将 `dist/bundle/` 映射到如 `/1.0.0/my-game/` 的目录。以绝对 URL 调用 `cc.assetManager.loadBundle`，末段必须是游戏 ID。注册按 `id@version` 保存工厂，脚本成功时配置可能仍在加载。
2. 包加载成功后核对包名、工厂 API 和版本，再用 `bundle.load('game', cc.JsonAsset, callback)` 读取原生描述，校验 ID 与版本。为本次进入创建会话，提供资源、存档、声音、计时和清理方法。调用 `await definition.create(ctx)`，等待挂载完成。配置失败时只显示重试。
3. 离开时停止输入，切回大厅并等待旧场景销毁，清理会话注册的事件、计时器、音频和资源引用。最后 `bundle.releaseAll()`，再 `cc.assetManager.removeBundle(bundle)`。同 URL 再次加载会复用已执行的脚本，工厂须保留，旧会话应回收。
4. 2.4.15 按 URL 末段查找已载入的包。切换同名包的版本前先卸载旧实例与旧包，再更换版本目录。不要在同一地址覆盖已激活的版本。`GameContext` 是同页协作约定，只加载可信代码。完整生命周期、并发取消和异常恢复仍属于 M2。

## 5. 可复跑的验收

先在 CLI 根目录运行模板测试，再对两款游戏的实际交付目录做联合验收。浏览器测试使用本机现成的 Chromium 和本地回包。

```powershell
npm run test:bundle --offline
.\cocos.cmd agent verify --project examples/honey-guard --task web
.\cocos.cmd agent verify --project examples/car --task session
foreach ($game in 'examples/honey-guard','examples/car') {
    .\cocos.cmd build web --project $game
    .\cocos.cmd build bundle --project $game
}
node research/gamebox-m0/verify.mjs --dist --cycles 100
```

[模板测试](../tests/gamebox-bundle.mjs) 新建 `portrait`、`landscape`、`star-tide`，检查重复构建、跨游戏 UUID、清单、封面、入口、点击与重进，也覆盖类型错误、描述无效、二次启动、手改输出和 Web 兼容性。[MCP 测试](../tests/m9.cjs) 对照 CLI 返回的双构建结果。

[验收脚本](../research/gamebox-m0/verify.mjs) 省略 `--dist` 会调用编译器在内存构建。`--dist` 从磁盘读取四份产物，逐一核查文件集合、字节数和摘要。默认只测故障及三次游戏进入。加 `--cycles 100` 会再交替进入首屏、点击平台返回各 50 次。短测输出在 `.local/gamebox-m1/smoke/`，百次测试在 `.local/gamebox-m1/full/`。以本次退出码、`source` 和 `ok` 判断结果，成功写 `report.json`，运行期失败写 `failed.json`。保留六张过程截图，避免将登录页和原始回包写入证据。

### M1 实测记录（阶段基线）

本节对应当时的两款分包和研究宿主。正式大厅与五游戏的验证单列于 [GameBox M2–M9](16-gamebox-runtime.md)。后续更新代码会改变分包摘要。

本次为 Windows 桌面，CLI 0.12.0，Node.js 24.15.0，Chromium 159.0.8154.6，WebGL 使用 SwiftShader。引擎来自本地已构建的 `m0/dist/cocos2d-js.js`，版本 2.4.15。两款游戏均以 1.0.0 验证。独立模式各自通过 Canvas、WebGL 和断网单文件验收。原始引擎和两种入口摘要见 [M1 验收摘要](../research/gamebox-m0/m1-baseline.json)，另保留 [M0 历史回执](../research/gamebox-m0/baseline.json)。

| 游戏 | Web 文件数 | 分包文件数 | 编译模块数（分包） | 原生纹理 | 50 次首屏点击到就绪的中位数 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 蜜林守卫 | 153 | 230 | 21 | 84 | 576.5 ms |
| 谁是菜王 | 486 | 859 | 168 | 380 | 2506 ms |

- 先打开蜜林英雄面板，布防并迎战，切换到菜王，在本地回包下完成引导、四辆车发车和一次胜利结算。再进蜜林确认布防、85 金币与 18 体力保持，重开第一波未重复扣费。
- 加上 100 次首屏往返，共 103 次进入和返回。引擎初始化与运行各一次，始终使用同一画布和 WebGL 上下文。两个业务脚本各执行一次。首个配置请求注入一次 404，重试复用已注册工厂。同名缓存、卸载切换和过期回调使用独立的小包验证。
- 原生描述加载并释放 103 次，业务纹理加载并释放 23,748 次。HTTP 层有 23,851 次 `import/` 请求和 23,760 次 `native/` 请求。多出的 12 次图片请求来自英雄面板的 DOM 图片，按实际 URL 逐项复核。
- 每次返回大厅恢复 9 个场景节点，结束时包、资产、会话计时器和音频计数均为 0。垃圾回收采样时旧会话和旧场景均为 0，存活的 5 张 WebGL 纹理对应大厅文字。第 20 和第 100 次回收后 JS 堆分别约 17.62 和 17.27 MiB。上述测量无法推断真实设备显存与数小时运行表现。
- 首屏计时包含本机 HTTP、加载、渲染和测试等待。机器负载会拉长个别样本，最慢一次菜王约 28.5 秒。100 次循环没有重复完成 100 局。未联调真实账号或生产 SDK，未验证移动设备、小游戏或 Native 平台。M1 只验收编译和最小加载接口，正式运行时、大厅和版本管理分别验收。
