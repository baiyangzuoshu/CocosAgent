# 第 36 课｜阶段复习：从磁盘资源到运行时对象，再到安全释放

Creator 2.4.15 · Web · Stage03<br>
[LevelUp L036 原课](https://notes.yoyoufun.cn/002-cocos/进阶课程/03_Runtime_Assets/L036-Stage03阶段复习从磁盘资源到安全释放.html) · [3.8.7 同课](../../learn_3.8cocoscreator/s36_board_teardown/README.md)

> **复习要点**　用赛季编号和绑定代次拦下旧结果。关页撤销监听与动态图标，退出模块再归还它持有的模板。

**本课目标：** 把 L022–L035 串成一次可以重复验证的页面开关。

能从源图定位到运行时帧，从 Prefab 区分共享资源和实例状态，再用乱序回调、事件计数及引用余额证明退出正确。

[源码精读](#reading) · [实验结果](#lab) · [练习](#practice) · [源码定位](#sources)

## 阶段挑战：一次活动页从哪里来，又怎样才算真正关闭？

节日活动上线，`activity.prefab` 可以创建，横幅也在，奖励图标偶尔空白。离开再进，有时一按领取会响应两次。

旧活动的下载明明已经结束，内存里却同时留着两版图集。能否仅靠“多加载一次”解释这三件事？

先给出一条**完整数据流**：源图片和 Prefab 进入 AssetDB，导入设置确定子资源身份，场景与模板记录引用。构建按依赖和包入口产生目标配置与文件。

运行时取得 Bundle，按路径与类型加载 Asset，反序列化并回填依赖。

实例化后，Node 和 Component 在场景里激活、订阅事件、显示 SpriteFrame。

退出时停止输入并作废异步结果，撤销订阅、清掉显示，销毁或回收节点，持有者再归还资源。接下来每一步都要能指出具体检查对象。

## 一、Stage03 知识树

- **L022–L025 文件与实例**　区分 `.fire`、Prefab 描述、内部引用与外部 Asset。

  验证：两次实例化，比较两份 Label、背景帧及其身份。

- **L026–L028 生命周期与输入**　区分页面寿命、常驻订阅、节点传播、触摸命中。

  验证：记录监听对象与回调身份；分开测试节点通知和真实点击。

- **L029–L031 导入与交付**　区分导入标识、包内路径、请求代次。

  验证：保持身份改名，重排两个完成回调，再测试关闭。

- **L032–L035 依赖与退出**　区分帧和纹理、发布版本、业务持有与缓存。

  验证：核对静态依赖、动态图标和模板三份记录。

### 模板和运行中的界面，是同一份东西吗？

场景文件描述对象关系，不是运行中的场景树。`SeasonPanel.prefab` 也不是某一次打开生成的面板。

假设模板保存标题组件的内部引用和背景帧的外部引用：更改第一次打开时的标题，既不应改写模板的默认内容，也不应改第二个实例；但两份背景可以指向同一帧。身份和寿命都要分别验证。

**2.4.15 证据。** 在同版工程的图片元数据和场景字段核对外部帧身份，这只是同类对象的静态示例。

沿 `Bundle.load` 到 `loadDepends` 与 `setProperties` 追背景依赖，再读 `Prefab._instantiate`。

普通克隆路径遇到 Asset 直接引用，并不按实例复制整页像素。

### 活动入口已经成功，为什么显示依然可能出错？

远程活动先取得 Bundle 再请求模板，配置成功不代表图标文件存在。模板依赖随加载还原，按赛季动态选择的图标还有另一次交付。

预取完成、模板可用、节点激活、图标到达、画面提交都要分开。关闭页面不会自动撤回已经发出的网络请求，更不会替页面方法取消任意订阅。

对照层级激活判断、节点 on、`off` 和 `emit`。回调交付即使命中也能延后，不能只在发起时检查 `cc.isValid`。

节点的 `destroy`、入池和 `Asset.decRef` 不是同一个动作。

## 二、SeasonPanel 生命周期实验室

![每次打开更新面板请求号，每次换赛季更新绑定号。关闭之后要让旧回调失效。](../../docs/cocos-creator-levelup/36.svg)

在独立的 Creator 2.4.15 工程中，使用编辑器创建 `assets/resources/stage03-lab/`。

目录内放 `SeasonPanel.prefab`、`season-bg.png`、`reward-icon.png`。静态背景与动态奖励都按精灵帧导入。

用本地 `resources` 包排除网络，最后再考虑活动远程包。只通过编辑器移动资源并保存绑定，保留已有 `.meta`，不手改序列化文件或缓存。

1. 在模板根 `SeasonPanel` 上挂 `SeasonPanel.ts`。

   准备 `Background`、`Title`、`RewardIcon`、`ClaimButton`、`CloseButton`。

   Background 的 Sprite 静态绑定 `season-bg`，标题 Label 与奖励 Sprite 分别拖给 `titleLabel` 和 `rewardIcon`。

2. 场景里准备始终活动的控制节点，挂 `Stage03Lab.ts`，绑定 `container`。准备打开赛季 1、2、3 的入口及一个模块退出按钮。

   ClaimButton 只在本地发 `season-refresh`，不接真实发奖；CloseButton 通过面板公开的关闭回调通知控制器。

3. 用 Inspector 绑定业务字段，不在脚本里拼 UUID。

   本版按 2.4 组件脚本方式声明 `cc.Component`、`cc.Label`、`cc.Sprite` 与 `cc.Node` 等类型，使用项目的类注册与属性装饰器。

<a name="reading"></a>

### 源码精读：把 SeasonPanel 的关闭拆成四个可检查的动作

**1. 拦住已退出的实例**<br>
[CCObject.js:561–568](../../engine/2.4.15engine/cocos2d/core/platform/CCObject.js#L561-L568)

```js
cc.isValid = function (value, strictMode) {
    if (typeof value === 'object') {
        return !!value && !(value._objFlags & (strictMode ? (Destroyed | ToDestroy) : Destroyed));
    }
    else {
        return typeof value !== 'undefined';
    }
};
```

严格模式把 `ToDestroy` 和 `Destroyed` 都算作无效。但同一实例从赛季 2 切到 3 时，对象仍可有效。迟到的图标还要比较请求代次与当前面板，不能只查 `isValid`。

**2. 让同一条刷新消息只被处理一次**<br>
[CCNode.js:2099–2102](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L2099-L2102)

```js
else if (this._bubblingListeners) {
    this._bubblingListeners.off(type, callback, target);

    var hasListeners = this._bubblingListeners.hasEventListener(type);
```

移除 `season-refresh` 时要带回登记时的事件名、函数和目标。开关 5 次、每次只广播一次，得到 5 次刷新才符合预期。重新创建一个外形相同的闭包，不能代表旧的监听项。

**3. 如果改成入池，检查还有谁握着节点**<br>
[CCNodePool.js:121–134](../../engine/2.4.15engine/extensions/ccpool/CCNodePool.js#L121-L134)

```js
put: function (obj) {
    if (obj && this._pool.indexOf(obj) === -1) {
        // Remove from parent, but don't cleanup
        obj.removeFromParent(false);

        // Invoke pool handler
        var handler = this.poolHandlerComp ? obj.getComponent(this.poolHandlerComp) : null;
        if (handler && handler.unuse) {
            handler.unuse();
        }

        this._pool.push(obj);
    }
},
```

`put` 先把节点移出父级，按配置尝试调用 `unuse`，最后把它放进池数组。池还持有对象；若没有主动让旧请求失效，节点复用后仍可能接到旧赛季的结果。

**4. 归还图标和归还模板分两次验收**<br>
[CCAsset.js:311–315](../../engine/2.4.15engine/cocos2d/core/assets/CCAsset.js#L311-L315)

```js
decRef (autoRelease) {
    this._ref > 0 && this._ref--;
    autoRelease !== false && cc.assetManager._releaseManager.tryRelease(this);
    return this;
},
```

一次 `decRef` 只作用在接收调用的资源。关面板归还动态图标，模块仍可保留模板；模块退出再归还模板。日志里业务持有归零是所有权检查，不等于设备此时已回收全部存储。

### 面板：同一实例重新配置，也要使旧图标失效

以下为组件类内方法片段。`bindVersion` 和 `seasonId` 初值为 0，`heldIcon` 是可空 `cc.SpriteFrame`。

`requestClose` 是由控制器注入的函数。将两个按钮分别接到 `claim` 与 `close`，不要再注册第二套提交入口。

<details>
<summary>展开面板组件片段 · TypeScript（33 行）</summary>

```ts
onEnable() {
    this.node.on('season-refresh', this.refresh, this);
}
refresh() {
    console.log('refresh', this.seasonId);
}
claim() { this.node.emit('season-refresh'); }
close() { this.requestClose(); }
clearIcon() {
    const previous = this.heldIcon;
    this.heldIcon = null;
    if (cc.isValid(this.rewardIcon, true)) this.rewardIcon.spriteFrame = null;
    if (previous) previous.decRef();
}
configure(season: number) {
    const revision = ++this.bindVersion;
    this.seasonId = season;
    this.clearIcon();
    this.titleLabel.string = `Season ${season}`;
    cc.resources.load('stage03-lab/reward-icon', cc.SpriteFrame, (error, image) => {
        if (revision !== this.bindVersion || !cc.isValid(this, true)
            || !cc.isValid(this.node, true) || !cc.isValid(this.rewardIcon, true)) return;
        if (error || !image || !cc.isValid(image, true)) { console.error(error); return; }
        image.addRef();
        this.heldIcon = image;
        this.rewardIcon.spriteFrame = image;
    });
}
onDisable() {
    ++this.bindVersion;
    this.node.off('season-refresh', this.refresh, this);
    this.clearIcon();
}
```

</details>

本实验只给活动中的实例调用 `configure`，重新启用时也要重新配置。每次重新绑定先归还旧图，异步结果通过资格检查才取得一份持有；失败保持空图。

图标选用同一源文件，为了排错请打印发出时的赛季号和代次，不要只用截图判断是哪次结果。

### 控制器：替换旧实例与用户主动关闭是两个动作

`openVersion` 从 0 开始，`panel` 为可空 `cc.Node`，`heldPrefab` 为可空 `cc.Prefab`，使用上面的 `SeasonPanel` 组件类。

`openSeason` 由场景里的三个入口分别传入数字 1、2、3。本例只有一份固定模板；若切换包版本，不能复用旧版的模板所有权。

<details>
<summary>展开控制器片段 · TypeScript（36 行）</summary>

```ts
destroyCurrentPanel() {
    const current = this.panel;
    this.panel = null;
    if (current && cc.isValid(current, true)) current.destroy();
}
openSeason(id: number) {
    const request = ++this.openVersion;
    cc.resources.load('stage03-lab/SeasonPanel', cc.Prefab, (err, prefab) => {
        if (request !== this.openVersion || !cc.isValid(this, true)
            || !cc.isValid(this.node, true) || !cc.isValid(this.container, true)) return;
        if (err || !prefab || !cc.isValid(prefab, true)) { console.error(err); return; }
        if (!this.heldPrefab) {
            prefab.addRef();
            this.heldPrefab = prefab;
        }
        const next = cc.instantiate(this.heldPrefab);
        const view = next.getComponent(SeasonPanel);
        if (!view) { next.destroy(); console.error('缺少 SeasonPanel'); return; }
        this.destroyCurrentPanel();
        this.panel = next;
        view.requestClose = () => { if (this.panel === next) this.closePanel(); };
        this.container.addChild(next);
        view.configure(id);
    });
}
closePanel() {
    ++this.openVersion;
    this.destroyCurrentPanel();
}
releaseLab() {
    this.closePanel();
    const held = this.heldPrefab;
    this.heldPrefab = null;
    if (held) held.decRef();
}
onDestroy() { this.releaseLab(); }
```

</details>

**故意制造一次错误。** 在成功回调里把 `destroyCurrentPanel()` 换成 `closePanel()`，记录调用前后 `openVersion`。

当前请求刚通过检查，却被内部替换动作推进了版本。这段代码不一定马上显示错误，因为后面没有再次验票；若后续还有异步初始化，它就可能拒绝自己。

修复不是删掉用户关闭时的失效操作，而是让内部替换不碰外部请求身份。下一组模型在替换后立即断言这一点。

## 三、逐步验收与独立实验

- **打开赛季 1，先暂缓动态图标**。预期：标题已属于实例，背景来自模板，图标要等自己的回调。

- **重新配置后立即关闭，放行迟到图标**。预期：监听已解除，图标不能提交。

- **依次打开 2、3，先完成 3**。预期：过期的 2 不得替换 3；同一实例再次配置也不能接受旧绑定。

- **连续开关五次，每次只刷新一次**。预期：每次只响应一次，关后尝试刷新不能触发旧处理器。

- **关闭实例，再单独退出模块**。预期：先保留模板，最后控制器只归还一份，重复退出不多扣。

- **在编辑器把 `reward-icon` 改名为 `reward-icon-v2`，另试错误类型**。预期：旧字符串失效，新键应指向目标帧；用帧类型查询模板必须进入错误路径。

<a name="lab"></a>

在本课目录运行[独立实验](src/main.ts)：

```powershell
deno run src/main.ts
```

**模型结果**　切换、关闭与模块退出

| 操作 | 应看到的结果 |
| --- | --- |
| 3 先完成，2 迟到 | 保留赛季 3 |
| 关页后图标到达 | 拒绝旧结果 |
| 连续开关 5 次 | 共刷新 5 次 |
| 关闭实例 | 模板仍持有 1 份 |
| 退出模块 | 模板持有与缓存都归零 |

<details>
<summary>展开完整运行日志</summary>

```text
静态 Season 1 背景=BG@F 纹理=BG 动态帧=等待
首开=已交付 关闭后迟到=过期
3先2后 当前=Season 3 旧实例提交=false
开关5次 刷新=5 模板持有=1 图标持有=0
模块退出 模板持有=0 缓存=0
改名 旧键=null 新键=Icon@F 模板错类型=null
```

</details>

模型的 `build` 以虚拟源文件生成记录，`Bundle.load` 决定请求的路径、类型和静态背景。`BG@F` 等是教学代号，不能写回工程。

`openSeason` 返回一个可手动放行的模板回调，`configure` 返回图标回调，所以无须依赖网速。

每次都要确认组件字段随实例变化、背景仍共享、过期结果没有一瞬间改错。`collect` 只模拟没有其他使用者的无环缓存检查；清空模型缓存不代表驱动已归还显存。

没有启动编辑器、真实下载、渲染或触摸派发。

## 四、易错清单与工程诊断

- **标题字段为空**　先查脚本类型、字段重命名、模板绑定与实例。

  不要先做：反复请求同一个模板。

- **图标找不到**　先查包、子资源键、大小写、类型和导入结果。

  不要先做：手编 UUID 或改缓存。

- **一次操作响应两次**　先查局部事件、按钮配置、监听函数及注销目标。

  不要先做：仅加防抖隐藏重复入口。

- **旧图短暂闪现**　先查页面请求号、图标绑定号、清空旧图的时刻。

  不要先做：只查节点是否有效。

- **退出后黑图或内存持续上涨**　先查静态依赖、共享使用者、对象池、手动引用余额。

  不要先做：每个 Sprite 都去强制释放。

回到节日活动。本地实验都通过，远程仍黑图时，沿真实包配置检查奖励帧指向的纹理版本和最终 URL。

新配置先上线、某些边缘节点还拿不到新纹理，可能引发回退；若回退又把新旧图集都长期持有，内存也会升高。先核对配置与失败响应的时间，再查两版资源的所有者。

解决需要完整发布后才切入口、按版本隔离缓存和请求、退出时正确淘汰；这是要用证据检验的故障假设，不能从一张黑屏截图直接下结论。

<a name="practice"></a>

## 五、阶段练习与面试

1. **概念：** 场景文件和运行中 Scene 有什么区别？
2. **应用：** 一个 20 KB 模板为何可能带来很大峰值？
3. **迁移：** 移动被多个模板引用的图时为何保留 `.meta`？
4. **排错：** `isValid` 为真，为什么 2 的回调仍不能写 3？
5. **面试：** 商城的公共按钮静态绑定，商品图片动态加载，离开时谁该还什么？
6. **面试：** CDN 的配置返回 200，是否能保证页面可用？

<details>
<summary>展开参考答案</summary>

1. 前者是序列化描述；后者是加载还原、由引擎管理的对象树。两个 Prefab 实例各有自己的组件和状态，允许共享 Asset。

2. 依赖的大纹理、音频、字体与解码副本都另算。图集能减少切换，也可能因为一个小图就要保留整页。
3. 它含身份与导入设置，旧引用依赖具体子资源。通过编辑器操作并重验绑定，还要另查业务字符串。
4. 有效性只回答对象状态，不能回答这轮请求属于哪个赛季。
5. 商城归还自己取得的动态持有；共享服务和静态依赖按各自的生命周期处理。池里还有使用者时要先协调，不得把入池当作销毁。
6. 还要查下游依赖、类型、版本、实例化与业务初始化。即使页面可见，也要用事件与退出记录验收。

</details>

**阶段验收：** 提交静态与动态路径对照、一次正常与一次乱序的日志、五轮订阅和资源收支。再用一次真实点击检查是否被上层遮挡，区分“未命中”与“回调已过期”。

标清哪些是模型结果，哪些在你的 Web 构建里实测。

<a name="sources"></a>

## 源码定位

<details>
<summary>按讲解顺序查阅 · 16 处源码与工程样本</summary>

**一、Stage03 知识树**

- 同版工程的图片元数据　[HelloWorld.png.meta:17](../../2.4NewProject/assets/Texture/HelloWorld.png.meta#L17)
- 场景字段　[helloworld.fire:448](../../2.4NewProject/assets/Scene/helloworld.fire#L448)
- Bundle.load　[bundle.js:189](../../engine/2.4.15engine/cocos2d/core/asset-manager/bundle.js#L189)
- loadDepends　[load.js:159](../../engine/2.4.15engine/cocos2d/core/asset-manager/load.js#L159)
- setProperties　[utilities.js:193](../../engine/2.4.15engine/cocos2d/core/asset-manager/utilities.js#L193)
- Prefab._instantiate　[CCPrefab.js:167](../../engine/2.4.15engine/cocos2d/core/assets/CCPrefab.js#L167)
- 遇到 Asset 直接引用　[instantiate.js:227](../../engine/2.4.15engine/cocos2d/core/platform/instantiate.js#L227)
- 层级激活判断　[base-node.js:1148](../../engine/2.4.15engine/cocos2d/core/utils/base-node.js#L1148)
- 节点 on　[CCNode.js:1984](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L1984)
- off　[CCNode.js:2080](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L2080)
- emit　[CCNode.js:2240](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L2240)
- 回调交付　[utilities.js:336](../../engine/2.4.15engine/cocos2d/core/asset-manager/utilities.js#L336)
- cc.isValid　[CCObject.js:561](../../engine/2.4.15engine/cocos2d/core/platform/CCObject.js#L561)
- destroy　[base-node.js:1060](../../engine/2.4.15engine/cocos2d/core/utils/base-node.js#L1060)
- 入池　[CCNodePool.js:121](../../engine/2.4.15engine/extensions/ccpool/CCNodePool.js#L121)
- Asset.decRef　[CCAsset.js:311](../../engine/2.4.15engine/cocos2d/core/assets/CCAsset.js#L311)

</details>

## 本课小结

能解释资源怎样进入页面，也要解释谁让它继续存活、何时能安全退出。

**下一课**进入 Renderer，从 UI 组件拿到 SpriteFrame 之后继续追到屏幕。

---

[上一课：35 节点与资源释放](../s35_release_queues/README.md)　·　[下一课：37 渲染全程](../s37_render_flow/README.md)

[课程首页](../README.md)　·　[全部课次](../课程大纲.md)
