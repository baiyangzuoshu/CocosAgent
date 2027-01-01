# M4 资源与场景切换

[开发计划](../开发计划.md) · [资源测试](../tests/resources.test.js) · [共用场景](../tests/fixtures/switches.js) · [WebGL 记录](benchmarks/m4-switches.json)

## 运行结果

Windows x64、Node.js 24.15.0、ECS 0.5.0。无窗口和 Chromium 159 WebGL 1 / SwiftShader 分别运行一次完整序列。每次只创建一个 Engine。先加载 A，再注入缺失纹理、过期场景回传和未完成解码。切到 B 后让被取消的解码返回，再回到 A 完成预热。之后运行 100 轮 A → B → A，共 200 次成功切换。每次切换都检查数量、常驻归属、共享纹理身份和场景监听器触发次数。浏览器还读回 64×64 画布的左下和中心像素，分别验证独占背景和共享图案。

| 指标 | 预热后 | 第 100 轮后 | 清空常驻白名单并卸载 | dispose 后 |
| --- | --- | --- | --- | --- |
| 节点、纹理实体 | 5、2 | 5、2 | 0、0 | 0、0 |
| 纹理引用 | 4 | 4 | 0 | 0 |
| 资产缓存项、持有者、未完成任务 | 6、1、0 | 6、1、0 | 0、0、0 | 0、0、0 |
| 场景监听器、生命周期观察者 | 1、1 | 1、1 | 0、0 | 0、0 |
| GL 纹理、程序、缓冲区 | 2、1、2 | 2、1、2 | 0、1、2 | 0、0、0 |
| 纹理 RGBA8 估算 | 32 B | 32 B | 0 | 0 |

常驻白名单仅含持久 ID 为 `persistent` 的一个节点。两张 2×2 RGBA8 纹理各由一个 Sprite 和一个资源缓存项持有。GL 数量来自创建与删除调用配对，纹理尺寸估算不含驱动内存、缓冲区、对齐或压缩。整个流程共创建 204 个纹理句柄，逐轮存活数稳定。失败的加载保留旧场景，过期回传分别记录 `stale-scene` 和 `stale-request`。没有从这些数据推算设备性能或 JS 堆泄漏情况。

## 工程接口

```js
import { registerFrames } from '../src/index.js';

registerFrames(engine.assets, entries);
engine.assets.register({ uuid: 'start', kind: 'scene', path: 'start.fire',
  value: records, depends: spriteFrameUUIDs });
const ticket = engine.scenes.preload('start');
await ticket.ready;
const scene = engine.scenes.activate(ticket);
engine.stepOnce();
console.log(engine.assets.stats(), engine.scenes.stats());
engine.scenes.unload();
engine.stepOnce();
```

- [AssetGraph](../src/resources.js)按 UUID 注册项目定义。`depends` 包含直接依赖，子图和嵌套 Prefab 自动加入各自的上游图像或预制体。支持静态 `value` 与异步 `load({ signal, uuid, dependencies })`。`assets.bundle(name).load(path)` 和 `assets.acquire(uuid)` 返回独立持有凭据，等待 `ready` 或调用 `release()`。最后一个用户释放后撤销未完成任务，按依赖逆序释放。循环依赖在开始加载前报错。
- [SceneManager](../src/scenes.js)将预加载和激活分开。`scenes.load(uuid)` 合并两步，后发的切换会取消前一个待完成请求。`preload` 的返回值可以单独 `cancel()`。激活前完整构建节点、脚本及嵌套实例。准备失败则撤回新树，保留原有根和监听器。成功后迁移 `scenes.persist(node)` 标记的节点，清除 `scenes.listen` 登记的旧监听器，旧树在 Commit 释放。`scenes.deliver(node, promise, apply)` 在提交时复核场景实例、实体代际与当前归属。
- 实例描述为 `instances: [{ parent: 1, prefab: 'badge', overrides: [{ index: 1, field: '_name', value: 'A' }] }]`。嵌套时每个父索引只对应所在资产。覆盖仅写副本已有字段，禁止修改类型、归属、ID 和结构。可用 `scenes.instantiate(preloadedPrefab, { parent, overrides })` 独立创建实例。此接口采用项目清单描述，未实现编辑器 Prefab 同步或全部 Bundle 格式。
- `assets.describe(uuid)` 显示资源包、依赖与持有者。`assets.explainTexture(id)` 查询 [纹理](../src/assets.js)状态、仍引用它的实体、加载凭据和最近组装的视图批次。批次是提交记录，设备按 WebGL 自身的在途指令规则完成释放。`assets.drain()` 等待在途资源作业，之后执行模拟步消费消息和回收。

静态依据为 [Creator 2.4.15 加载入口](../../engine/2.4.15engine/cocos2d/core/asset-manager/CCAssetManager.js#L486)、[场景自动释放与常驻依赖](../../engine/2.4.15engine/cocos2d/core/asset-manager/releaseManager.js#L163)、[依赖释放](../../engine/2.4.15engine/cocos2d/core/asset-manager/releaseManager.js#L199)和 [Prefab 实例化](../../engine/2.4.15engine/cocos2d/core/assets/CCPrefab.js#L167)。本次 100 轮切换只在 ECS 上执行，M0 的双端 11 帧另行[复验](benchmarks/m4-diff.json)。

## 复跑

在 `ecs-engine` 目录执行 `npm.cmd test` 和 `npm.cmd run trace:switches`。前者含 8 项资源测试，使用真实工程数据验证预加载和覆盖，另用受控数据验证取消、失败重试、嵌套、回滚、迟到消息、反复切换和引擎释放。后者使用[本机浏览器环境](../README.md)，输出 `.m4/switches.json`，保留预热、第 1、25、50、75、100 轮和回收后的计数。
