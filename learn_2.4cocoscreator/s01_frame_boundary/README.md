# 第 01 课｜为什么 Cocos Creator 开发者必须理解 C++

Creator 2.4.15 · Web 非编辑器运行时，JSB 静态对照 · Stage01<br>
[LevelUp L001 原课](https://notes.yoyoufun.cn/002-cocos/进阶课程/01_Creator2x_Foundation/L001-为什么CocosCreator开发者必须理解C++.html) · [3.8.7 同课](../../learn_3.8cocoscreator/s01_platform_boundary/README.md)

> **关键点**　浏览器存储和原生文件系统是两条路径。先验证入口与目录，再用写入结果和读回值判断存档是否成功。

**本课目标：** 一份 TypeScript 写的存档功能，在浏览器能用，在手机原生包却保存失败。

沿着这一次调用找出开发者需要读懂哪一层 C++、应该在哪里停下，以及还缺哪份运行证据。

[源码精读](#reading) · [实验结果](#lab) · [练习](#practice) · [源码定位](#sources)

## 为什么写脚本还要学 C++

先把“存档”拆开。把分数加到游戏状态里、把状态转成字符串、把字符串交给存储接口、下一次启动能读回来，分别是四件事。前两步可以完全在脚本里完成。

后两步开始依赖运行环境，类型检查通过不能替你验证对应设备上的目录和权限。

这也是读引擎的起点。日常开发不需要把业务重写成 C++；需要知道何时应该继续看脚本，何时必须跨过去看原生参数、对象寿命和平台实现。

例如一个目录查询返回空字符串，与目录有效但写操作返回失败，应当在不同的代码处设断点。

## 同一份脚本，两个运行环境

![脚本分两条路径：Web 验证键值读回；原生包还要检查绑定、目录和写入。](../../docs/cocos-creator-levelup/01.svg)

**谁运行编译后的脚本**？

- 浏览器 Web：浏览器的 JavaScript 引擎。
- 原生 Native：宿主集成的 JavaScript 引擎。

**引擎接下来调用谁**？

- 浏览器 Web：脚本实现或浏览器提供的接口，如存储和 WebGL。
- 原生 Native：也可留在脚本层；需要原生能力时，经绑定连接 C++ 与平台服务。

**存档失败先确认什么**？

- 浏览器 Web：页面来源、实际使用的存储接口以及能否读回。
- 原生 Native：当前包有无入口、目标路径、文件操作结果和原生错误信息。

浏览器内部可能用 C++ 实现存储或图形接口，这与项目调用 Creator 的 JSB 是两回事。

也不能因为这是一个原生包，就认定 `node.x = 100` 必然对应一次跨语言调用。

## JSB 在中间做什么

JavaScript Binding 要把脚本可见的名字接到原生实现，转换参数和返回值。涉及对象时，还要维护脚本包装对象与原生实例的联系。

涉及异步回调时，再问结果如何回到脚本、原来的页面是否还有效。同步查询路径不等于异步保存，别把两者的返回时机混起来。

## 工程案例：Web 正常，Native 保存失败

先排除“在浏览器里测原生接口”。在 2.4.15 构建宏里区分 `CC_JSB`、`CC_RUNTIME`；再读 `cc.sys.isNative` 与 `isBrowser`。

能访问 `window` 不足以认定是普通浏览器。下面是 Creator 里的**只读检查**，不写文件：

<details>
<summary>展开工程脚本 · JavaScript（9 行）</summary>

```js
if (cc.sys.isBrowser) {
    cc.log('Web：检查项目使用的存储接口');
} else if (cc.sys.isNative && typeof jsb !== 'undefined' && jsb.fileUtils
           && typeof jsb.fileUtils.getWritablePath === 'function') {
    const dir = jsb.fileUtils.getWritablePath();
    cc.log('原生目录是否为空', !dir);
} else {
    cc.log('检查当前宿主和绑定是否提供文件接口');
}
```

</details>

若 Web 走 `cc.sys.localStorage`，跟进存储探测：初始化会试写再删除一个测试键。异常时备用方法只警告，所以“属性存在，调用没抛错”还不是读回成功。

浏览器保存的是键值，也没有替原生磁盘做测试。

**2.4.15 的证据止于哪里？** 在本版 Game 可以直接看见脚本按宿主条件调用 `jsb` 的实例。这个例子只能说明怎样辨认边界。

当前快照没有给出完整的原生文件绑定与设备实现，不能拿另一个引擎版本的 C++ 函数当成本版调用栈。

真要定位保存失败，应在实际原生包确认 `jsb.fileUtils` 是否暴露、路径是否为空、目录是否可用，再核对写入结果、读回和平台日志。

<a name="reading"></a>

### 源码精读：存储接口存在，为什么仍可能什么都没存？

**1. 先判定宿主，再决定断点放在哪里**<br>
[CCSys.js:654–660](../../engine/2.4.15engine/cocos2d/core/platform/CCSys.js#L654-L660)

```js
sys.isNative = CC_JSB;

/**
 * Is web browser ?
 * @property {Boolean} isBrowser
 */
sys.isBrowser = typeof window === 'object' && typeof document === 'object' && !CC_JSB && !CC_RUNTIME;
```

`isNative` 直接取构建宏。`isBrowser` 不只找 `window` 和 `document`，还排除了 JSB 与 Runtime。原生适配层即使提供了类似浏览器的全局对象，也不会因此进入这个浏览器分支。

**2. 看 Web 存储探测失败后留下了什么**<br>
[CCSys.js:1009–1024](../../engine/2.4.15engine/cocos2d/core/platform/CCSys.js#L1009-L1024)

```js
try {
    var localStorage = sys.localStorage = win.localStorage;
    localStorage.setItem("storage", "");
    localStorage.removeItem("storage");
    localStorage = null;
} catch (e) {
    var warn = function () {
        cc.warnID(5200);
    };
    sys.localStorage = {
        getItem : warn,
        setItem : warn,
        removeItem : warn,
        clear : warn
    };
}
```

试写的键是 `storage`，随即删除。若取接口或试写抛错，`catch` 给四个方法都装上了 `warn`。这时调用 `setItem` 只会报警，紧接着调 `getItem` 也取不回分数。要核对实际读回的值，不能只看方法是否存在。

**3. 从一个真实的宿主调用识别绑定边界**<br>
[CCGame.js:250–254](../../engine/2.4.15engine/cocos2d/core/CCGame.js#L250-L254)

```js
if (CC_JSB || CC_RUNTIME) {
    jsb.setPreferredFramesPerSecond(frameRate);
    window.requestAnimFrame = window.requestAnimationFrame;
    window.cancelAnimFrame = window.cancelAnimationFrame;
}
```

这里设置的是目标帧率，不是写存档。只有宏条件成立，脚本才会调用宿主提供的 `jsb.setPreferredFramesPerSecond`。用同样的方法在原生包查 `jsb.fileUtils`：若实例缺失，连查询目录都还没发生。本版快照不能给出该文件接口背后的设备实现。

## 实验：找到第一次失败的位置

<a name="lab"></a>

在本课目录运行[独立实验](src/main.ts)：

```powershell
deno run src/main.ts
```

**模型结果**　路径查询次数

| 存档条件 | 路径查询 | 结果 |
| --- | --- | --- |
| Web 写入成功 | 0 | 读回成功 |
| Web 没有写入 | 0 | 读回失败 |
| 缺少绑定 | 0 | 无法取目录 |
| 目录为空 | 1 | 停止 |
| 非空目录 | 1 | 模拟写入失败 |
| 非空目录 | 1 | 模拟写入成功 |

<details>
<summary>展开完整运行日志</summary>

```text
Web 读回成功 / 0
Web 读回失败 / 0
未接入文件绑定 / 0
目录为空 / 1
模拟写入失败 / 1
模拟写入成功 / 1
```

</details>

**日志读法：** 斜线右侧是文件路径查询次数。前两组用内存键值表模拟浏览器，后四组按顺序增加已注册的入口、有效目录、写入成功三个条件。

第五行已经取得目录，继续调试“绑定为什么没注册”就找错了层次。

模型只模拟分支，不读写磁盘。实际复验时，在相同业务入口记录完整版本、平台、构建模式和输入，找到 Web、Native 第一次走不同代码的地方。

把文件操作的错误码和读回值与界面回调分开记录，别在日志里输出存档内容。

<a name="practice"></a>

## 误区、面试与练习

1. **概念：** 为什么不能把每个 Creator API 都算作一次 JSB？
2. **应用：** 一次存档包括生成数据、取目录、写入和刷新页面。哪一步开始需要原生平台证据？
3. **排错：** 原生包能读回新数据，页面却显示旧值。下一处该查哪里？若大量节点写入时变慢，又能不能直接归因于 JSB？

<details>
<summary>展开参考答案</summary>

1. 脚本可以自己完成计算，浏览器也有自己的接口；只有实际经过绑定的路径才有跨语言调用。
2. 当所选实现要求原生文件服务时，就要核对宿主实例与目录；拿到路径之后仍要验证权限、实际写入和读回。

3. 用请求和页面实例标识检查回调时机、线程交接与对象寿命。性能问题另录一条调用栈，先分开脚本循环、变换更新与渲染提交，再验证有没有参数转换和跨边界开销。

</details>

<a name="sources"></a>

## 源码定位

<details>
<summary>按讲解顺序查阅 · 6 处源码</summary>

**工程案例：Web 正常，Native 保存失败**

- 构建宏　[predefine.js:158](../../engine/2.4.15engine/predefine.js#L158)
- cc.sys.isNative　[CCSys.js:654](../../engine/2.4.15engine/cocos2d/core/platform/CCSys.js#L654)
- isBrowser　[CCSys.js:660](../../engine/2.4.15engine/cocos2d/core/platform/CCSys.js#L660)
- 存储探测　[CCSys.js:1010](../../engine/2.4.15engine/cocos2d/core/platform/CCSys.js#L1010)
- 备用方法　[CCSys.js:1018](../../engine/2.4.15engine/cocos2d/core/platform/CCSys.js#L1018)
- 本版 Game　[CCGame.js:250](../../engine/2.4.15engine/cocos2d/core/CCGame.js#L250)

</details>

## 本课小结

读 C++ 的价值是能沿着一次真实调用继续追问，而不是给所有故障找同一个原因。

下一课从 `this.node.x = 100` 入手，辨认哪一步只改了脚本可见的数据，哪一步才与画面有关。

---

[下一课：02 位置赋值](../s02_position_copy/README.md)

[课程首页](../README.md)　·　[全部课次](../课程大纲.md)
