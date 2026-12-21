# 第 13 课｜Director 是什么，为什么它是引擎调度中心

Creator 2.4.15 · Web · Stage02<br>
[LevelUp L013 原课](https://notes.yoyoufun.cn/002-cocos/进阶课程/02_Egine_Loop/L013-Director是什么为什么它是引擎调度中心.html) · [3.8.7 同课](../../learn_3.8cocoscreator/s13_system_order/README.md)

> **关键点**　`loadScene` 受理请求时，当前场景还可能是旧树。用成功回调确认接管，再检查新场景需要的数据是否就绪。

**本课目标：** 能解释谁跨帧保存当前 Scene、切换状态和暂停状态，区分点击、受理、激活与首帧，并选择恰当的排查入口。

[源码精读](#reading) · [实验结果](#lab) · [练习](#practice) · [源码定位](#sources)

点击 Start 按钮，`onClickStart` 只调用 `cc.director.loadScene('Battle')`。

为什么是 Director，而不是按钮或 Game 持有“现在运行的是哪个场景”这个答案？如果点击后立刻找 Battle 中的 Player，能相信找到的对象吗？

![点击后先受理请求，当前树仍可为原场景，加载完成后才接管并激活新树。](../../docs/cocos-creator-levelup/13.svg)

## 1. 从一帧走到下一帧，必须保留什么？

从 cc.director 单例回到构造函数，把字段分成三组：

- `_scene` 是当前运行的场景；`_loadingScene` 是加载中的名字。查 `getScene` 只能拿到前者，不是“最近请求的目标”。

- `_paused`、`_totalFrames`、`_lastUpdate`、`_deltaTime` 保存暂停、计数和时间信息。没有跨回调的状态，就无法判断下一次该推进多少时间。

- `_nodeActivator`、`_compScheduler`、`_scheduler` 负责激活、组件回调和普通时间任务。

  `init` 先建立 Scheduler 并按模块登记动作管理器，`sharedInit` 再装配组件调度和可选的动画管理器。管理器不用伪装成场景树子节点。

`cc.game` 负责游戏准备、外层预约和全局暂停。`cc.director` 在 `mainLoop` 中安排模块先后，在绘制入口把当前树交给 renderer。

谁能更新、哪条定时器到期仍由具体调度器处理。

## 2. 一次点击，到底完成了几步？

Button 负责把输入转成点击，脚本决定目标是 Battle，接下来才轮到 Director。`loadScene` 先检查是否忙、是否有包能找到目标。

受理后，`_loadingScene` 可以是 Battle，`_scene` 却仍是原场景。Bundle 的回调才处理失败或把结果送到 `runSceneImmediate`。

接管时，当前场景先置空，写入新树并激活后才调启动回调。

这解释了两个不同故障。请求被拒绝时，不该一直等待回调；已经受理但随后报错时，不能按成功路径访问 Player。

即使成功，`start` 与首个 `update` 还要等待组件阶段。业务状态放在明确的组件或服务里更容易按场景清理，不要借单例的寿命把每次切换都变成永久引用。

<a name="reading"></a>

### 源码精读：请求受理之后，哪一行才换掉当前场景？

**1. 先检查在途请求，再查场景所属的包**<br>
[CCDirector.js:502–512](../../engine/2.4.15engine/cocos2d/core/CCDirector.js#L502-L512)

```js
loadScene: function (sceneName, onLaunched, _onUnloaded) {
    if (this._loadingScene) {
        cc.warnID(1208, sceneName, this._loadingScene);
        return false;
    }
    var bundle = cc.assetManager.bundles.find(function (bundle) {
        return bundle.getSceneInfo(sceneName);
    });
    if (bundle) {
        this.emit(cc.Director.EVENT_BEFORE_SCENE_LOADING, sceneName);
        this._loadingScene = sceneName;
```

第一次找到目标场景时，记录的是 `_loadingScene`，不是 `_scene`。此时查询当前树仍能得到 DirectorLab。加载未完就再点一次，最前面的判断直接返回 `false`，不会再发一份请求。

**2. 区分函数返回值与回调结果**<br>
[CCDirector.js:513–527](../../engine/2.4.15engine/cocos2d/core/CCDirector.js#L513-L527)

```js
var self = this;
console.time('LoadScene ' + sceneName);
bundle.loadScene(sceneName, function (err, scene) {
    console.timeEnd('LoadScene ' + sceneName);
    self._loadingScene = '';
    if (err) {
        err = 'Failed to load scene: ' + err;
        cc.error(err);
        onLaunched && onLaunched(err);
    }
    else {
        self.runSceneImmediate(scene, _onUnloaded, onLaunched);
    }
});
return true;
```

末尾的 `true` 属于外层 `loadScene`。完成回调先清在途标记，失败时也能再试；错误同样会传给 `onLaunched`。只有无错误的分支调用 `runSceneImmediate`。

**3. 在成功回调里给当前树拍照**<br>
[CCDirector.js:453–466](../../engine/2.4.15engine/cocos2d/core/CCDirector.js#L453-L466)

```js
this._scene = scene;

CC_BUILD && CC_DEBUG && console.time('Activate');
//激活场景
scene._activate();
CC_BUILD && CC_DEBUG && console.timeEnd('Activate');

//start scene
cc.game.resume();

if (onLaunched) {
    onLaunched(null, scene);
}
this.emit(cc.Director.EVENT_AFTER_SCENE_LAUNCH, scene);
```

先把 `scene` 写入 `_scene`，再激活新树、恢复 Game，之后才通知成功并发送启动后事件。因此回调内能查到新树，但这段没有调用新组件的 `update`。

## 3. DirectorLab：给当前树拍三次快照

**Web 复验：** 建立 `DirectorLab`，另存为 `DirectorLabB`，都加入构建列表。

在两边各放一个普通根节点，挂探针，在 `onLoad`、`onEnable`、`start` 和首次 `update` 记下当前场景、节点身份和帧号。

在 A 侧按钮执行以下项目片段，刻意用同一个读取函数取三次值。

<details>
<summary>展开工程脚本 · JavaScript（11 行）</summary>

```js
function enterB() {
    const read = () => {
        const scene = cc.director.getScene();
        return scene ? scene.name : '(none)';
    };
    console.log('before', read());
    const accepted = cc.director.loadScene('DirectorLabB', error => {
        console.log(error ? 'failed' : 'callback', read());
    });
    console.log('after-request', accepted, read());
}
```

</details>

把读取点放在请求前、请求刚返回、成功或失败回调。前两次之间没有显式等待。

实验用手动交付把异步窗口固定下来，额外按一次按钮并让一个请求失败，记录在途名称与当前树是否分离。

末行以新场景的第一个观察帧为 0，不表示切场景会让 Director 的全局帧号归零。

<a name="lab"></a>

在本课目录运行[独立实验](src/main.ts)：

```powershell
deno run src/main.ts
```

**模型结果**　请求是否等于接管

| 观察点 | 当前场景 |
| --- | --- |
| 请求前 | DirectorLab |
| 请求已受理 | DirectorLab |
| 失败后 | DirectorLab |
| 启动前的清理窗口 | `null` |
| 新树加载、启用与成功回调 | DirectorLabB |

<details>
<summary>展开完整运行日志</summary>

```text
before 当前/在途: DirectorLab/-
after-request: true DirectorLab/DirectorLabB 连点: false
failed:DirectorLab 重试: true
before-launch:null onLoad:DirectorLabB onEnable:DirectorLabB callback:DirectorLabB
mainLoop: 帧0 start:DirectorLabB update:DirectorLabB
```

</details>

这是调用时序模型，第二次点击、完成和下一帧都由程序输入控制，不是网页实测。

`before-launch` 打印的是当前树，不是事件携带的目标；入口处已经拿到新场景对象，查询却可以为空。真实包还要分别检查索引、路径大小写、请求错误和组件是否活动。

<a name="practice"></a>

## 4. 概念、应用和诊断练习

1. 已有场景管理器，还要 Scene 吗？
2. 只有一个脚本没有更新，先重启主循环吗？
3. B 已运行，A 的按钮回调还在出现，说明切换失败吗？

<details>
<summary>展开参考答案</summary>

1. 要。Director 决定当前是哪棵树，Scene 承载具体节点与组件。它们的身份和寿命不同。

2. 先以同场景另一个脚本为参照。若它正常，查缺失者的 `enabled`、`activeInHierarchy`、登记与销毁状态；若全停，再查 `cc.game.isPaused()`、Director 状态和帧入口。

3. 先确认当前场景和实际触发对象，再查是否常驻、是否由事件总线持有旧函数、是否有仍在执行的独立定时任务。不能仅凭同名日志认定旧树还活着。

</details>

<a name="sources"></a>

## 源码定位

<details>
<summary>按讲解顺序查阅 · 11 处源码</summary>

**1. 从一帧走到下一帧，必须保留什么？**

- cc.director 单例　[CCDirector.js:1028](../../engine/2.4.15engine/cocos2d/core/CCDirector.js#L1028)
- 构造函数　[CCDirector.js:11](../../engine/2.4.15engine/cocos2d/core/CCDirector.js#L11)
- getScene　[CCDirector.js:642](../../engine/2.4.15engine/cocos2d/core/CCDirector.js#L642)
- init　[CCDirector.js:53](../../engine/2.4.15engine/cocos2d/core/CCDirector.js#L53)
- sharedInit　[CCDirector.js:149](../../engine/2.4.15engine/cocos2d/core/CCDirector.js#L149)
- mainLoop　[CCDirector.js:115](../../engine/2.4.15engine/cocos2d/core/CCDirector.js#L115)
- 绘制入口　[CCDirector.js:139](../../engine/2.4.15engine/cocos2d/core/CCDirector.js#L139)

**2. 一次点击，到底完成了几步？**

- loadScene　[CCDirector.js:502](../../engine/2.4.15engine/cocos2d/core/CCDirector.js#L502)
- Bundle 的回调　[CCDirector.js:515](../../engine/2.4.15engine/cocos2d/core/CCDirector.js#L515)
- 当前场景先置空　[CCDirector.js:441](../../engine/2.4.15engine/cocos2d/core/CCDirector.js#L441)
- 写入新树并激活　[CCDirector.js:453](../../engine/2.4.15engine/cocos2d/core/CCDirector.js#L453)

</details>

## 本课小结

Director 让模块按正确时点合作，不替业务保存所有数据。下一课把“新树接管”拆成资源、实例、生命周期与释放。

---

[上一课：12 一帧的顺序](../s12_director_loop/README.md)　·　[下一课：14 场景接管](../s14_scene_handoff/README.md)

[课程首页](../README.md)　·　[全部课次](../课程大纲.md)
