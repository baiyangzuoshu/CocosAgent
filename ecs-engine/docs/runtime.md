# M2 调度、时间与生命周期

[引擎架构与系统依赖图](architecture.md) · [开发计划](../开发计划.md) · [实现验收](../tests/runtime.test.js) · [三帧对照](benchmarks/m2-lifecycle.json) · [M0 复测](benchmarks/m2-diff.json)

## 验证结果

ECS 0.9.1 已再次与 Creator 2.4.15 Web 运行同一探针。[三帧记录](benchmarks/m8-lifecycle.json)中的事件顺序和有效性保持一致，[11 帧对照](benchmarks/m8-diff.json)相对历史基准无新增差异。下文保留 M2 最初验收时的版本和计数。

Windows x64、Node.js 24.15.0，ECS 0.3.0。16 项运行时测试加已有 42 项全部通过。Creator 2.4.15 Web 和 ECS 在 Chromium 159.0.8154.6、WebGL 1 / SwiftShader 上各执行三帧，用同一组回调记录更新、停用、销毁和绘制前后的状态。另各重跑 M0 的 11 帧，五精灵和层级样例没有差异，未注册脚本的 hello 保留原来的 19 处字段差异。浏览器示例、透明混合、上下文恢复通过。此结果没有覆盖 JSB、手机或第三方组件。

| 帧 | 两端都观察到的顺序 |
| --- | --- |
| 1 | 激活 A 时 onLoad → onEnable，随后 beforeUpdate → start → update → lateUpdate → afterUpdate → beforeDraw（A、B 有效）→ afterDraw |
| 2 | beforeUpdate → update 里请求销毁 A → onDisable（active 为假）→ 请求返回时 A 仍有效 → afterUpdate → onDestroy（A 仍有效），此处请求销毁 B → beforeDraw（仅 B 有效）→ afterDraw |
| 3 | beforeUpdate → afterUpdate → beforeDraw（A、B 均失效）→ afterDraw |

[浏览器探针](../tools/trace-lifecycle.js)在 Creator 端挂实际 cc.Component，在 ECS 端挂 [Lifecycle](../src/lifecycle.js) 观察者。两端每帧均捕获实际 drawElements。Creator 保留原场景，ECS 用一个白色四边形确认提交，因此每帧分别为 2 和 1 次绘制。这个探针只比较时序与有效性，画面和批次仍用 M0 的同场景测试对照。

静态依据为 [Director 主循环](../../engine/2.4.15engine/cocos2d/core/CCDirector.js#L106)、[组件调度](../../engine/2.4.15engine/cocos2d/core/component-scheduler.js#L451)、[节点激活](../../engine/2.4.15engine/cocos2d/core/node-activator.js#L219)、[请求销毁](../../engine/2.4.15engine/cocos2d/core/utils/base-node.js#L1060)、[子树释放](../../engine/2.4.15engine/cocos2d/core/utils/base-node.js#L1209)、[销毁队列快照](../../engine/2.4.15engine/cocos2d/core/platform/CCObject.js#L196)与[销毁回调](../../engine/2.4.15engine/cocos2d/core/platform/CCObject.js#L490)。ECS 另有主动固定步长、事件窗口和显式命令日志，属于本引擎的接口约定。

## 读写与执行计划

[17 个系统](../src/systems.js)用 `reads/writes` 声明阶段输入和唯一产出，`after/before` 增加有向边。外部阶段输入通过 `new Schedule({ external: ['token'] })` 声明。`access.read/write` 描述组件、共享资源和外部副作用，示例为 `component.Local.x`、`resource.tree`、`external.device.draw`。父路径覆盖下级字段。不同系统触及同一范围且至少一个写入时，必须有直接或间接的先后关系。模拟先于渲染。

[编译器](../src/schedule.js)检查缺失生产者、重复生产者、未知系统、环和未排序冲突，错误携带 `systems` 与 `fields`。`schedule.describe()` 可查看声明。`order` 保留一次显示内重复的系统名，`timings` 按系统累计耗时。单线程，声明由开发者维护，动态脚本的实际读写不会自动推断。

## 命令与同步点

```js
const { world, commands } = engine;
for (const id of world.query(Local)) {
  const child = commands.node('child', id);
  commands.set(child, Local, { x: 5 });
}
console.table(commands.pending);
engine.stepOnce();
console.log(engine.syncPoints);
```

[命令缓冲](../src/commands.js)绑定 World，`create` 创建裸实体，`node` 创建完整节点。返回的票据在提交前 id 为 0，可作命令目标或实体引用，提交成功后读实际 id。对已有字段的直接写立即可见。遍历时用命令增删成员，裸 World 的 `defer(fn)` 仅保留写入兼容性，回调录制期间看不到本次待提交的变化。

| 同步点 | 冲突、可见性与诊断 |
| --- | --- |
| Commit | 只处理入口快照。创建后同批销毁取消创建。显式销毁优先于该目标的写入。同一节点多次换父取最后一次，非法父节点与环丢弃。set/remove 按提交顺序执行，同值写入合并，移除不存在的成员丢弃。 |
| Commit 子树 | [场景适配](../src/scene-commands.js)保护必要组件和纹理引用。先换父，再按最终图以子节点优先、同级稳定顺序释放。重复销毁与父级覆盖的请求合并。onDestroy 中新发的命令进入下次提交。回调出错时仍回收其余节点及纹理，再上报错误。 |
| TextureUpload | [纹理](../src/assets.js)解码回调只投递结果。下个模拟步按句柄顺序交付本批消息，校验完整代际和加载状态，过期记录为 `stale-request`。显式 `textures.ready()` 是独立预加载同步点。 |

`engine.syncPoints` 以显示帧为单位列出模拟步号、系统和各项操作。`executed` 表示已执行，`merged` 表示合并，`dropped` 表示丢弃，`reason` 解释决定。每次提交后也可查 `commands.last`。命令缓冲逐条处理，不提供批次整体回滚。

## 时钟与事件

[FrameClock 与 Events](../src/timeline.js)由[主循环](../src/index.js)驱动。`advance(seconds)` 累积时间，默认每 1/60 秒模拟一次，每次显示最多 5 步。`clock.dropped` 记录被舍弃的完整步数，保留小数余量。`clock.frame/tick/submissions` 分别计显示、模拟与提交。无模拟步时仍可刷新层级、文字、视图并渲染一次，不执行更新、命令提交、碰撞和异步消息消费。

`pause()` 冻结模拟，`resume()` 不补暂停的时间。`stepOnce()` 在暂停时也能推进一个固定步。兼容入口 `step(dt = 0)` 明确执行一个模拟步并绘制，传 0 依然执行回调。`stop()` 停止浏览器帧循环。

`sendInput(value)` 克隆输入，下一步通过 `engine.inputs` 交付一次。长期读者使用 `engine.events.watch('input')`、`'contact'` 或 `'texture'`。每次 `read()` 返回 `{ missed, events }`，事件含通道内序号、模拟步号与独立数据副本。保留当前和上一步，可配置 `eventRetention`。读者互不影响，暂停不推进过期时间。`contacts.events` 只保留最近一次模拟的碰撞，零步显示会清空。

[运行时测试](../tests/runtime.test.js)在两个 World 重放同一输入，逐项比较系统、命令、碰撞事件和持久化状态。异步组合测试在父节点换父、子节点销毁后复用同一纹理槽位，再完成旧解码，验证新纹理和幸存节点的世界坐标都不变。

## 复跑

在 `ecs-engine` 目录运行。浏览器探针依赖 [M0 构建和环境](baseline.md)。输出写入 `.m0/`、`.m2/`，不会修改存档。

```powershell
npm.cmd test
npm.cmd run trace:lifecycle
npm.cmd run trace
npm.cmd run test:web
```
