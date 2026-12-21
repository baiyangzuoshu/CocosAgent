# 第 01 课｜为什么 Cocos Creator 开发者必须理解 C++

Creator 3.8.7 · Web 主线，Native 静态对照 · Stage01<br>
[LevelUp L001 原课](https://notes.yoyoufun.cn/002-cocos/进阶课程/01_Creator2x_Foundation/L001-为什么CocosCreator开发者必须理解C++.html) · [2.4.15 同课](../../learn_2.4cocoscreator/s01_frame_boundary/README.md)

> **关键点**　浏览器存储和原生文件系统是两条路径。先验证入口与目录，再用写入结果和读回值判断存档是否成功。

**本课目标：** 一份 TypeScript 写的存档功能，在浏览器能用，在手机原生包却保存失败。

沿着这一次调用找出开发者需要读懂哪一层 C++、应该在哪里停下，以及还缺哪份运行证据。

[源码精读](#reading) · [实验结果](#lab) · [练习](#practice) · [源码定位](#sources)

## 为什么写脚本还要学 C++

先把“存档”拆开。把分数加到游戏状态里、把状态转成字符串、把字符串交给存储接口、下一次启动能读回来，分别是四件事。前两步可以完全在脚本里完成。

后两步开始依赖运行环境，类型检查通过不能替你验证对应设备上的目录和权限。

日常开发不需要把业务重写成 C++，但要知道何时该继续跟脚本，何时要看原生参数、对象寿命和平台实现。

目录查询返回空字符串，与目录有效但写操作失败，应该在不同的代码处设断点。

## 同一份脚本，两个运行环境

![脚本分两条路径：Web 验证键值读回；原生包还要检查绑定、目录和写入。](../../docs/cocos-creator-levelup/01.svg)

**谁运行编译后的脚本**？

- 浏览器 Web：浏览器的 JavaScript 引擎。
- 原生 Native：宿主集成的 JavaScript 引擎。

**引擎接下来调用谁**？

- 浏览器 Web：脚本实现或浏览器提供的接口，如存储和 WebGL。
- 原生 Native：可以留在脚本层；需要原生能力时，经绑定连接 C++ 与平台服务。

**存档失败先确认什么**？

- 浏览器 Web：页面来源、实际使用的存储接口以及能否读回。
- 原生 Native：当前包有无入口、目标路径、文件操作结果和原生错误信息。

浏览器内部可能用 C++ 实现存储或图形接口，这与项目调用 Creator 的 JSB 是两回事。

也不能因为这是原生包，就认定 `node.x = 100` 必然对应一次跨语言调用。

## JSB 在中间做什么

JavaScript Binding 要把脚本可见的名字接到原生实现，转换参数和返回值。涉及对象时，还要维护脚本包装对象与原生实例的联系。

涉及异步回调时，再问结果如何回到脚本、原来的页面是否还有效。同步查询路径不等于异步保存，别把两者的返回时机混起来。

## 工程案例：Web 正常，Native 保存失败

把原讲的全局 `jsb.fileUtils` 问题移到 3.8.7，先找模块导出和 sys 的宿主信息。下面只判断入口和路径，不执行磁盘写入。

<details>
<summary>展开工程脚本 · TypeScript（10 行）</summary>

```ts
import { native, sys } from 'cc';

if (sys.isBrowser) {
    console.log('Web：核对存储和读回结果');
} else if (sys.isNative && typeof native.fileUtils?.getWritablePath === 'function') {
    const dir = native.fileUtils.getWritablePath();
    console.log('原生目录是否为空', !dir);
} else {
    console.log('当前运行环境没有这个文件入口');
}
```

</details>

Web 若用 `sys.localStorage`，在初始化里能看到探测和失败后的警告替代。它和原生路径查询不是同一种存储。

迁移时不要为了消除报错，给 Web 随意挂一个名叫 `jsb` 的空对象。

### 顺着 getWritablePath 读到 Android

1. 类型声明只说结果是字符串。找实际导出，`native.fileUtils` 来自 `globalJsb.fileUtils`。

   再看原生内置脚本，它在 `jsb.FileUtils` 存在时取单例。能写出这个类型，不保证每个环境都注入了实例。

2. C++ 的 FileUtils 把目录查询交给平台。

   读 Android 实现：已有 `_writablePath` 就先返回；否则通过 JNI 问 Java，非空结果补上 `/`，空结果仍为空。

3. 不要只看函数旁的缓存目录注释。跟 `JCLS_HELPER` 到 `CocosHelper.getWritablePath`，本快照该分支调用 `getFilesDir()`。

   这是所选平台的静态证据，不代表所有设备，也不等于已完成文件写入。

<a name="reading"></a>

### 源码精读：为什么两次没有调用 Java，结果却不同？

**1. 先看 `fileUtils` 实例从哪里来**<br>
[index.js:146–149](../../engine/3.8.7engine/platforms/native/builtin/index.js#L146-L149)

```js
if (typeof jsb.FileUtils !== 'undefined') {
    jsb.fileUtils = jsb.FileUtils.getInstance();
    delete jsb.FileUtils;
}
```

原生内置脚本先检查 `jsb.FileUtils`，再取单例保存在小写的 `jsb.fileUtils` 上。最后删去的是大写的类入口。检查实例时不要只找这个已经被删掉的名字；导出层把保存下来的实例交给 `native.fileUtils`。

**2. Android 先看已有路径，再决定是否调用 JNI**<br>
[FileUtils-android.cpp:220–234](../../engine/3.8.7engine/native/cocos/platform/android/FileUtils-android.cpp#L220-L234)

```cpp
ccstd::string FileUtilsAndroid::getWritablePath() const {
    if (!_writablePath.empty()) {
        return _writablePath;
    }
    // Fix for Nexus 10 (Android 4.2 multi-user environment)
    // the path is retrieved through Java Context.getCacheDir() method
    ccstd::string dir;
    ccstd::string tmp = JniHelper::callStaticStringMethod(JCLS_HELPER, "getWritablePath");

    if (tmp.length() > 0) {
        dir.append(tmp).append("/");
        return dir;
    }
    return "";
}
```

如果实例不存在，根本到不了这段 C++。有实例且 `_writablePath` 非空时，第一条 `return` 也会让 Java 调用次数保持为零。这就是实验中“无实例”和“已指定目录”的区别。

只有没指定路径才调用 Java。非空返回值会补上 `/`，空值仍返回空串。两条成功路径都还没有写文件。

**3. 跟到 Java，核对真正调用的目录接口**<br>
[CocosHelper.java:228–230](../../engine/3.8.7engine/native/cocos/platform/android/java/src/com/cocos/lib/CocosHelper.java#L228-L230)

```java
public static String getWritablePath() {
    return GlobalObject.getContext().getFilesDir().getAbsolutePath();
}
```

按 `JCLS_HELPER` 找到 `CocosHelper`，实际执行的是 `getFilesDir()`，不是上面注释中的 `getCacheDir()`。拿到绝对路径后仍应分别核对写入结果和读回值。

## 实验：有文件接口，就一定会走到 Java 吗？

<a name="lab"></a>

在本课目录运行[独立实验](src/main.ts)：

```powershell
deno run src/main.ts
```

**模型结果**　是否经过 Java

| 运行条件 | Java 调用 | 结果 |
| --- | --- | --- |
| 浏览器 | 0 | 走 Web 存储 |
| 缺少实例 | 0 | 缺少绑定 |
| 空路径 | 1 | 停止 |
| 非空路径 | 1 | 仍可写入失败 |
| 已指定目录 | 0 | 模拟写入成功 |

<details>
<summary>展开完整运行日志</summary>

```text
Web: 浏览器存储 / Java 0
无实例: 缺少绑定 / Java 0
空路径: 目录为空 / Java 1
有路径: 模拟写入失败 / Java 1
已指定目录: 模拟写入成功 / Java 0
```

</details>

实验对比了两种都没查 Java 的原生情形：没有文件实例与已有指定目录。后者甚至可以完成模拟写入。只统计 JNI 次数，不知道传入数据和结果，不能判断存档成功。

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
<summary>按讲解顺序查阅 · 10 处源码</summary>

**工程案例：Web 正常，Native 保存失败**

- 模块导出　[base.ts:59](../../engine/3.8.7engine/exports/base.ts#L59)
- sys 的宿主信息　[sys.ts:114](../../engine/3.8.7engine/cocos/core/platform/sys.ts#L114)
- 初始化　[sys.ts:314](../../engine/3.8.7engine/cocos/core/platform/sys.ts#L314)
- 类型声明　[index.ts:1176](../../engine/3.8.7engine/cocos/native-binding/index.ts#L1176)
- 实际导出　[impl.ts:149](../../engine/3.8.7engine/cocos/native-binding/impl.ts#L149)
- 原生内置脚本　[index.js:146](../../engine/3.8.7engine/platforms/native/builtin/index.js#L146)
- C++ 的 FileUtils　[FileUtils.h:356](../../engine/3.8.7engine/native/cocos/platform/FileUtils.h#L356)
- Android 实现　[FileUtils-android.cpp:220](../../engine/3.8.7engine/native/cocos/platform/android/FileUtils-android.cpp#L220)
- JCLS_HELPER　[FileUtils-android.cpp:45](../../engine/3.8.7engine/native/cocos/platform/android/FileUtils-android.cpp#L45)
- CocosHelper.getWritablePath　[CocosHelper.java:228](../../engine/3.8.7engine/native/cocos/platform/android/java/src/com/cocos/lib/CocosHelper.java#L228)

</details>

## 本课小结

读 C++ 的价值是能沿着一次真实调用继续追问，而不是给所有故障找同一个原因。

下一课从 `this.node.x = 100` 入手，辨认哪一步只改了脚本可见的数据，哪一步才与画面有关。

---

[下一课：02 位置赋值](../s02_position_write/README.md)

[课程首页](../README.md)　·　[全部课次](../课程大纲.md)
