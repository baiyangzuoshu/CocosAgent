# M3–M6 · 从 Signal 到可回放的合成玩法

[总体架构](01-architecture.md) · [M2 实例与生命周期](05-m2-tsx-runtime.md) · [M7–M8 调试与测试](07-m7-m8-playtest.md)

以下命令从 CLI 根目录执行。`.local/game` 是示例目录，首次运行用 `.\cocos.cmd create .local/game` 创建。已有游戏请用自己的路径。使用 CLI 0.10.0、Node.js 22.16 以上和本地 2.4.15 Web 引擎。旧工程保存了创建时的运行时源码，CLI 升级不会改写旧工程。

## M3 · 只更新订阅属性

```tsx
import { Node, Label, Button, signal, computed } from '@cocos/runtime'

export function WalletPanel() {
    const gold = signal(100)
    const caption = computed(() => '星光 ' + gold.value)
    return (
        <Node>
            <Label text={caption} y={56} />
            <Button size={[180, 64]} onClick={() => { gold.value += 10 }}>
                <Label text="领取星光" />
            </Button>
        </Node>
    )
}
```

[Signal 实现](../packages/runtime/signals.ts) 用 `Object.is` 判断变化。`computed` 自动收集本次读取的依赖，分支切换后移除旧依赖，最后一个订阅者离开时断开上游。`subscribe(fn)` 只订阅后续变化，返回可重复调用的取消函数。`batch(fn)` 合并同步写入。模板中 [Wallet](../templates/star-tide/src/wallet.ts) 持有余额，[App](../templates/star-tide/src/App.tsx) 和日志直接绑定同一份值。

- `text={gold}` 持续更新，`text={gold.value}` 只取挂载时的值。可绑定字段由 [元素类型](../packages/runtime/elements.ts) 限定，包括坐标、缩放、角度、透明度、颜色、激活、文字、字体和按钮可用性。id、key、ref、尺寸、资源键和事件固定在挂载期。
- [适配器](../packages/runtime/cocos.ts) 在销毁和构造失败时解除订阅。失活保留绑定，恢复后无需重新注册。不要对同一属性同时启动 Tween 和 Signal 写入。
- 静态数组在创建时展开。需要重排时使用 [Keyed](../packages/runtime/keyed.ts)，向 `keys` 传入可观察的稳定键数组，传入 `runtime` 与 `item={key => <Label text={key} />}`。保留的 key 复用原生节点，增删只影响对应行。行内变化单独绑定 Signal。重复键报错。

[图传播用例](../tests/m3.cjs) 检查动态依赖、菱形依赖、批处理、取消和异常。[浏览器用例](../tests/m2.cjs) 在 Canvas、WebGL 中检查节点身份、列表顺序、两行共用一个上游订阅、销毁归零和三次跨场景领取。

## M4 · 一份索引，三种引用

```powershell
.\cocos.cmd asset analyze --project .local/game
.\cocos.cmd asset inspect --project .local/game --json
.\cocos.cmd asset atlas --project .local/game
.\cocos.cmd build web --project .local/game
```

[资源配置](../templates/star-tide/assets.config.ts) 的 `pipeline` 是静态 JSON 字面量。构建器读取 TS 语法树，不执行配置。`deps` 列出 PNG 静态导入方，`duplicate` 按内容分组，`unused` 标记缺少静态引用和动态待确认项，不自动删除。`atlas` 和 `analyze` 在内存中执行同一份导入规则。正式构建写出 `assets.json`、`catalog.js`、`asset-keys.d.ts` 和哈希命名的 PNG。

| 入口 | 实际行为 |
| --- | --- |
| `import star from './assets/star.png'` | 编译为逻辑键 `assets/star.png` |
| `"dynamic": { "icons": "assets" }` | 增加 `icons/star` 等不含扩展名的别名。可指定子目录 |
| `"remote": { "chart": { "source": "assets/paper.png", "url": "https://example.org/paper.png" } }` | 使用本地原件确定摘要和离线副本。在线时按内容从指定镜像下载，别名共用请求，服务端需允许跨源读取。仅支持 HTTPS 和本机回环 HTTP，拒绝重定向与内容不符 |
| `bundles`、`atlases` | 按分包组织文件，同包小图合并并在四边挤出一像素。镜像图片保留独立文件 |

[导入器](../tools/assets.cjs) 支持根 assets 与 `src/modules/<名称>/assets` 的 PNG。[合图器](../tools/png.cjs) 接受非交错 RGB/RGBA 8 位图片，图集限 2048×2048，保留原尺寸、区域、零偏移和未旋转标识。模板 8 张原图合成 5 张纹理。本地分包是目录和所有权组织，游戏首页仍预加载模板图片。

[AssetPool](../packages/runtime/assets.ts) 以原图摘要区分帧，按输出摘要共享纹理。`await pool.acquire(key, signal)` 返回 `{ frame, release }`，`await pool.group(keys, signal)` 返回整组释放函数。节点挂载再独立持有一份。取消只撤销当前使用方，其他调用方继续等待。加载和取消竞态由完成后的存活检查处理。手工构造的帧没有 AssetDB UUID，池在最后一个持有者离开时配对调用 [decRef(false)](../../2.4.15engine/cocos2d/core/assets/CCAsset.js#L311) 与销毁，避免依赖 [按 UUID 排队的自动释放](../../2.4.15engine/cocos2d/core/asset-manager/releaseManager.js#L224)。

[资源验收](../tests/m4.cjs) 比较两次重建清单、逐行核对图集和源像素，在真实浏览器验证并发请求、取消、故障重试与最后一份共享纹理释放。镜像仅使用回环 HTTP，未实测外网 CDN。

## M5 · 单模块预览与退出

```powershell
.\cocos.cmd dev --module merge --project .local/game --port 0
.\cocos.cmd module create --module bonus --project .local/game
.\cocos.cmd build web --module bonus --project .local/game
```

首条命令直接进入星光合成。关闭预览用 Ctrl+C。`module create` 由 [脚手架](../tools/module.cjs) 写入新模块的 Store、Service、视图、生命周期和公开入口，同步 [注册表](../templates/star-tide/src/modules/registry.ts)。示例 bonus 点击数字加一。同名目录拒绝覆盖。`--module` 选择首屏，使用真实本地钱包、资源池和引擎。默认主界面在 [App.tsx](../templates/star-tide/src/App.tsx) 中放置入口。

[ModuleSlot](../packages/runtime/modules.ts) 管理两个有效期。`onLoad` 申请模块资源，`onEnter` 挂载视图，`onExit` 清掉视图并保留已确认状态，`onUnload` 结束整个模块。`scope.defer` 逆序撤销，`scope.signal` 传给异步操作。加载失败回收全部初始化，进入失败可重试，重复进入报错，重复卸载安全。场景与视图共享一个运行时。

## M6 · 玩法与同输入回放

```powershell
.\cocos.cmd simulate --project .local/game --input tests/merge.json --json
.\cocos.cmd replay --project .local/game --input tests/merge.json --json
.\cocos.cmd test --project .local/game --case tests/board.json --renderer webgl
```

[规则](../templates/star-tide/src/modules/merge/gameplay/rules.ts) 只依赖 ES 标准库。相同等级升一级并补充一颗星光。非法位置、等级不同、已到上限时返回拒绝事件，保持棋盘、时钟和随机状态。[Service](../templates/star-tide/src/modules/merge/service.ts) 将点选和拖动转成指令，[Store](../templates/star-tide/src/modules/merge/store.ts) 保存状态与记录，[视图](../templates/star-tide/src/modules/merge/views/Board.tsx) 绑定显示。

[模拟器](../tools/simulate.cjs) 独立编译玩法目录，在 Node Worker 执行受信任的 `rules.ts` 的 `replay` 导出。Worker 限时 5 秒。静态检查禁止直接使用浏览器、引擎、时钟和环境随机数，不能当作不可信代码沙箱。版本、种子、初始棋盘、时钟和指令记录见 [合成输入](../templates/star-tide/tests/merge.json)。此例没有外部响应，`responses` 必须为空。把 `simulate --json` 的完整结果保存为项目内 JSON 后重放，可校验原始摘要。

[联合验收](../tests/m5-m6.cjs) 在两种渲染器各执行一次不匹配点选、一次有效点选、一次拖动。两端均得到棋盘 `[1, 2, 1, 3]`、亮度 12、时钟 2、随机状态 1956174090，以及同序的 5 个事件。模块连续进出三次，卸载释放 5 份模块持有记录，港口仍能领取至 110。验证范围限此规则与浏览器输入，未覆盖物理模拟或触屏设备。
