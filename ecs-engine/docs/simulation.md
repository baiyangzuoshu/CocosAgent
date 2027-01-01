# M7 动画、物理和音频

[开发计划](../开发计划.md) · [无窗口测试](../tests/simulation.test.js) · [浏览器探针](../tools/trace-simulation.js) · [实测记录](benchmarks/m7-simulation.json)

## 运行结果

Windows x64，Node.js 24.15.0，ECS 0.8.0，Chromium 159.0.8154.6。10 项模拟测试通过。浏览器使用 WebGL 1、SwiftShader 和 Web Audio。下表的显示频率是输入给 `advance` 的时间序列。实际显示器刷新率和真机性能未测。

| 对照项 | 结果 |
| --- | --- |
| [相同场景](../tests/fixtures/simulation.js)分别输入 30、60、120 Hz，持续 2 秒 | 三组均为 120 个模拟步。每组终点 (6, -3)，误差小于 0.00001。动画角度归零 |
| 循环动画 | 第 15 步开始每隔 15 步交替触发 half、end，共 8 次 |
| 接触 | 三组按步逐事件相等。地面进入 1 次、持续 87 次。传感器进入 1 次、持续 58 次、离开 1 次 |
| 父节点旋转 90°，缩放 (2, 3) | 浏览器中的刚体每 0.1 秒沿世界 X 移动 1，依次为 101、102、103。无窗口另测父级位移、镜像、斜切与多层动态刚体 |
| 浏览器首次交互 | 先创建 1 个 Voice，点击前没有实际音源。Playwright 点击后 AudioContext 进入 running，创建 1 个音源。并发上限为 1 时第二次播放返回 0 |
| 暂停 10 秒后恢复 | 暂停时仍在第 2 步，音源 0 个、游标 0.1 秒。恢复后到第 3 步，音源 1 个、游标 0.2 秒，仅有本步的 1 个动画事件 |
| 卸载并提交 | 旧场景的音源、Voice 和刚体均归零，未读旧事件清除。显式释放后缓冲数为 0 |

音频验证使用静音 AudioBuffer，覆盖真实浏览器节点和模拟进度，没有测扬声器输出、耳机或设备时延。[M0 历史配置复验](benchmarks/m7-diff.json)的 11 帧没有新增差异。未注册 HelloWorld 的历史差异仍有 19 个字段。这里的动画、物理、音频测试验证 ECS 自身的约定，未与 Creator 的 Box2D 做数值等价比较。

## 引擎写入顺序

[内置调度表](../src/systems.js)在 Update 内先执行输入与脚本更新、晚更新。Commit 处理结构命令。Animation 先写周期运动，再按照 [AnimationClip 和 Tween](../src/animation.js) 的顺序采样，最后推进音频。Layout 可以调整位置。Transform 和 Inheritance 生成世界空间数据。Collision 积分、检测、解算并回写，最终姿态供 Geometry 和后续绘制使用。

```js
import { AnimationClip, Local } from '../src/index.js';

const body = engine.node('Ball').setPosition(50, 200)
  .collider({ radius: 16 }).body({ vx: 30, restitution: 0.4 });
const icon = engine.node('Visual', body);
icon.play(new AnimationClip({
  duration: 1, loop: true,
  tracks: [{ field: 'angle', keys: [{ time: 0, value: 0 }, { time: 1, value: 360 }] }],
  events: [{ time: 0.5, name: 'half' }]
}));
icon.tween(Local, { sx: 1.2, sy: 1.2 }, 0.25, 'outQuad');
const events = engine.events.watch('animation');
engine.step(0.5);
console.log(events.read());
```

每节点各有一个 Animation 和 Tween 槽。轨道支持 Local、Rect、Sprite、Camera 的数值字段和 Style.opacity，缓动支持 linear、step、smooth、inQuad、outQuad。时间单位为秒。帧跨越多轮时按照时间分发事件，轮末先于下一轮起点。停用期间不推进。当前用代码创建轨道，不直接加载 Creator 的 .anim、骨骼动画或完整动作序列。静态参考为 [AnimationClip](../../engine/2.4.15engine/cocos2d/animation/animation-clip.js#L90) 和 [Tween](../../engine/2.4.15engine/cocos2d/actions/tween.js#L491)。

## 物理约定

- [Physics](../src/physics.js) 是 World 资源。Body 保存类型、质量、速度、重力比例和恢复系数。动态刚体初次取当前姿态，此后由物理世界维护位置与角度。脚本可改速度。需要直接驱动位置时用 kinematic。static 作为固定碰撞面。
- 回写沿父优先顺序执行。对世界坐标和方向应用父矩阵的逆变换，再扣除自身镜像和斜切引入的旋转。父变换不可逆时报错。参照 [Creator 固定步](../../engine/2.4.15engine/cocos2d/core/physics/CCPhysicsManager.js#L183)和[父级转换](../../engine/2.4.15engine/cocos2d/core/physics/CCPhysicsManager.js#L445)。
- [碰撞](../src/collision.js)用 `collider` 设置第一形状，用 `addCollider` 追加。每对形状各有进入、持续、离开状态，忽略同实体的形状组合。分组编号为 0–31，`engine.physics.setCollision(a, b, false)` 双向禁用，再检查两侧 layer、mask。普通 Creator 圆与矩形作为传感器导入，物理碰撞器按传感器标志选择响应。
- 可替换 `engine.physics.backend`。实现 step(bodies, dt, gravity)、resolve(a, b, contact)，可选 remove(id)、dispose()。默认是离散、单轮的法向冲量与穿透修正。没有摩擦、碰撞扭矩、多接触迭代、连续碰撞或关节，高速运动与堆叠存在局限。

## 音频资源

[AudioMixer](../src/audio.js)复用应用传入的 AudioBuffer。`engine.audio.register('hit', buffer)` 注册资源，`engine.audio.play('hit', { node, volume: 0.5 })` 返回播放实体。使用 `pause(id, true)`、`pause(id, false)`、`stop(id)` 控制单次播放，使用 `mix({ muted, volume, buses })` 调整总线。首次可信的按下或键盘事件由 `engine.input.bind()` 解锁，也可在用户手势中显式调用 `unlock()`。并发上限默认 16，超限拒绝新实例。节点回收释放绑定实例，无主实例由调用者停止。`release(key)` 停止相关实例并移除资源。参考 [Creator 暂停与恢复](../../engine/2.4.15engine/cocos2d/audio/CCAudioEngine.js#L352)和[并发策略](../../engine/2.4.15engine/cocos2d/audio/CCAudioEngine.js#L68)，本引擎使用自己的上限和拒绝策略。

在 `ecs-engine` 目录执行 `npm.cmd run test:simulation` 和 `npm.cmd run trace:simulation`。浏览器环境见 [README](../README.md)，输出到 `.m7/simulation.json`。
